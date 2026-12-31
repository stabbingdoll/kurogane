import { getLexiconForKanji } from '../data/lexiconIndex';
import {
  buildContextSentence,
  buildContextSentenceForExample,
  deriveTargetPronunciation,
  getUnifiedReadings,
  tokenizeWordWithBlank,
} from '../data/sentenceEngine';
import {
  ContextSentence,
  KanjiEntry,
  KanjiProgress,
  KanjiWordExample,
  Mode1Question,
  Mode1QuestionPromptType,
} from '../types/kanji';
import { cleanReading, katakanaToHiragana } from '../utils/japanese';
import { isDistractorTooCloseToTargets } from './airi/airiSemantics';
import { buildMode1HiraganaQuestion } from './kanjiFacetTracker';
import {
  computeStruggleIndex,
  getMode1Average,
  isKanjiAcquainted,
  isKanjiMode3Eligible,
  isKanjiStruggling,
} from './scoring';

/**
 * Deterministic-capable Fisher-Yates shuffle (accepts optional rng for testing).
 */
export function shuffleArray<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Computes an adaptive learning priority score for a single Kanji in Mode 1.
 */
export function computeAdaptivePriority(
  progress: KanjiProgress | undefined,
  nowMs: number
): number {
  if (!progress || progress.seenCount === 0) {
    return 52;
  }

  const avgScore = getMode1Average(progress);
  const recentAvg =
    progress.recentScores.length > 0
      ? progress.recentScores.reduce((sum, v) => sum + v, 0) / progress.recentScores.length
      : avgScore;

  const scoreDeficit = ((100 - (avgScore * 0.4 + recentAvg * 0.6)) / 100) * 50;
  const struggleRatio =
    (progress.wrongCount * 1.15 + progress.skipCount * 1.5 + progress.hintUsedCount * 0.35) /
    Math.max(1, progress.seenCount);
  const struggleWeight = Math.min(35, struggleRatio * 24) + progress.consecutiveFailures * 6;

  const elapsedHours = Math.max(0, (nowMs - progress.lastSeenAt) / (1000 * 60 * 60));
  const decayWeight = Math.min(28, Math.log1p(elapsedHours / 3) * 11);
  const consolidationBonus = progress.correctCount === 1 ? 14 : progress.correctCount === 0 ? 18 : 0;

  const streakDamping = Math.min(24, progress.streak * 4.5);
  const masteryDamping = progress.mastered ? 32 : 0;
  const recentCooldown = elapsedHours < 0.03 && recentAvg >= 80 ? 22 : 0;

  const raw =
    30 +
    scoreDeficit +
    struggleWeight +
    decayWeight +
    consolidationBonus -
    streakDamping -
    masteryDamping -
    recentCooldown;

  return Math.max(4, Math.round(raw * 10) / 10);
}

/**
 * Selects the optimal round queue for Mode 1.
 */
export function selectMode1RoundQueue(
  stageKanji: KanjiEntry[],
  progressMap: Record<string, KanjiProgress>,
  roundCount: number,
  nowMs: number = Date.now(),
  rng: () => number = Math.random,
  livingFocusChars?: Iterable<string>
): KanjiEntry[] {
  const count = Math.min(roundCount, stageKanji.length);
  const focusSet = livingFocusChars ? new Set(livingFocusChars) : null;
  const seenList: Array<{ kanji: KanjiEntry; priority: number }> = [];
  const unseenFocusList: KanjiEntry[] = [];
  const unseenOtherList: KanjiEntry[] = [];

  for (const k of stageKanji) {
    const p = progressMap[k.char];
    const inFocus = Boolean(focusSet?.has(k.char));
    if (p && p.seenCount > 0) {
      const jitter = (rng() - 0.5) * 4;
      const focusBoost = inFocus ? 22 : 0;
      seenList.push({
        kanji: k,
        priority: computeAdaptivePriority(p, nowMs) + focusBoost + jitter,
      });
    } else if (inFocus) {
      unseenFocusList.push(k);
    } else {
      unseenOtherList.push(k);
    }
  }

  const unseenList = [...shuffleArray(unseenFocusList, rng), ...shuffleArray(unseenOtherList, rng)];

  if (seenList.length === 0) {
    return unseenList.slice(0, count);
  }

  seenList.sort((a, b) => b.priority - a.priority);

  const desiredNew = unseenList.length > 0 ? Math.max(2, Math.round(count * 0.35)) : 0;
  const actualNew = Math.min(desiredNew, unseenList.length);
  const actualReview = Math.min(count - actualNew, seenList.length);
  const remainingFill = count - actualNew - actualReview;

  const pickedReviews = seenList.slice(0, actualReview).map((x) => x.kanji);
  const pickedNew = unseenList.slice(0, actualNew + remainingFill);

  return shuffleArray([...pickedReviews, ...pickedNew], rng);
}

/**
 * Helper collecting distractor glosses that never collide with any valid meaning of target.
 */
function pickSafeDistractors(
  target: KanjiEntry,
  stagePool: KanjiEntry[],
  allPool: KanjiEntry[],
  neededCount: number,
  rng: () => number
): string[] {
  const targetAll =
    target.allMeanings.length > 0 ? target.allMeanings : [target.meaning, ...target.altMeanings];
  const forbidden = new Set<string>(targetAll.map((m) => m.toLowerCase()));

  const isSafeGloss = (gloss: string): boolean => {
    const lower = gloss.toLowerCase();
    if (forbidden.has(lower)) return false;
    if (isDistractorTooCloseToTargets(gloss, targetAll)) return false;
    return true;
  };

  const distractors: string[] = [];
  const sameCategory = shuffleArray(
    stagePool.filter((k) => k.char !== target.char && k.category === target.category),
    rng
  );
  const otherStage = shuffleArray(
    stagePool.filter((k) => k.char !== target.char && k.category !== target.category),
    rng
  );

  const pickGloss = (cand: KanjiEntry): string => {
    const pool = cand.allMeanings.length > 0 ? cand.allMeanings : [cand.meaning];
    return pool[Math.floor(rng() * pool.length)] ?? cand.meaning;
  };

  const catQuota = Math.max(2, Math.floor(neededCount * 0.45));
  for (const cand of sameCategory) {
    const g = pickGloss(cand);
    if (isSafeGloss(g)) {
      forbidden.add(g.toLowerCase());
      distractors.push(g);
      if (distractors.length >= catQuota) break;
    }
  }

  for (const cand of [...otherStage, ...sameCategory]) {
    if (distractors.length >= neededCount) break;
    const g = pickGloss(cand);
    if (isSafeGloss(g)) {
      forbidden.add(g.toLowerCase());
      distractors.push(g);
    }
  }

  if (distractors.length < neededCount) {
    for (const cand of shuffleArray(allPool, rng)) {
      if (distractors.length >= neededCount) break;
      if (cand.char === target.char) continue;
      const g = cand.meaning;
      if (!forbidden.has(g.toLowerCase())) {
        forbidden.add(g.toLowerCase());
        distractors.push(g);
      }
    }
  }

  return distractors;
}

/**
 * Builds difficulty-scaled multiple-choice English meaning options for Mode 1
 * (Stage 1: 6, Stage 2: 8, Stage 3: 9, Stage 4: 10).
 */
export function buildMode1Choices(
  target: KanjiEntry,
  stagePool: KanjiEntry[],
  allPool: KanjiEntry[],
  choiceCount: number = 6,
  rng: () => number = Math.random
): string[] {
  const neededDistractors = Math.max(4, choiceCount - 1);
  const distractors = pickSafeDistractors(target, stagePool, allPool, neededDistractors, rng);
  return shuffleArray([target.meaning, ...distractors], rng);
}

/**
 * Builds a rich Mode 1 Question featuring BOTH:
 * - Rotating single-sense meanings (preferring under-practiced nuances from allMeanings[])
 * - Periodic "Select All" multi-meaning bonus cards (2–3 valid meanings hidden in the grid)
 */
export function buildMode1Question(params: {
  target: KanjiEntry;
  stagePool: KanjiEntry[];
  allPool: KanjiEntry[];
  choiceCount: number;
  progress?: KanjiProgress;
  questionIndex: number;
  forceVariant?: 'single' | 'select-all';
  promptType?: Mode1QuestionPromptType;
  rng?: () => number;
}): Mode1Question {
  if (params.promptType === 'hiragana') {
    return buildMode1HiraganaQuestion(params);
  }
  const rng = params.rng ?? Math.random;
  const meaningsPool =
    params.target.allMeanings.length > 0
      ? params.target.allMeanings
      : [params.target.meaning, ...params.target.altMeanings];

  const canSelectAll = meaningsPool.length >= 2;
  const shouldSelectAll =
    canSelectAll &&
    (params.forceVariant === 'select-all' ||
      (params.forceVariant !== 'single' &&
        params.questionIndex > 0 &&
        (params.questionIndex % 5 === 3 || rng() < 0.14)));

  if (shouldSelectAll) {
    // Deduplicate redundant slash-compound duplicates (e.g. "heart / spirit" when "spirit" is already in the pool)
    const dedupedPool: string[] = [];
    for (const candidate of shuffleArray(meaningsPool, rng)) {
      const candParts = candidate
        .toLowerCase()
        .split(/[/,]/)
        .map((p) => p.trim())
        .filter(Boolean);
      const overlapsExisting = dedupedPool.some((picked) => {
        const pickedParts = picked
          .toLowerCase()
          .split(/[/,]/)
          .map((p) => p.trim())
          .filter(Boolean);
        return candParts.some((cp) => pickedParts.includes(cp));
      });
      if (!overlapsExisting) {
        dedupedPool.push(candidate);
      }
    }
    const usablePool = dedupedPool.length >= 2 ? dedupedPool : shuffleArray(meaningsPool, rng);
    const desiredCorrect =
      usablePool.length >= 3 && params.choiceCount >= 8 && rng() < 0.45 ? 3 : 2;
    const pickedTargets = usablePool.slice(0, desiredCorrect);
    const neededDistractors = Math.max(3, params.choiceCount - pickedTargets.length);
    const distractors = pickSafeDistractors(
      params.target,
      params.stagePool,
      params.allPool,
      neededDistractors,
      rng
    );

    return {
      kanji: params.target,
      variant: 'select-all',
      promptType: 'english',
      targetMeanings: pickedTargets,
      choices: shuffleArray([...pickedTargets, ...distractors], rng),
    };
  }

  // Rotating Single-Sense Mode: prioritize missed meanings first, then unmastered nuances!
  const masteredSet = new Set(
    (params.progress?.masteredMeanings ?? []).map((m) => m.toLowerCase())
  );
  const missedSet = new Set(
    (params.progress?.missedMeanings ?? []).map((m) => m.toLowerCase())
  );
  const missedUnmastered = meaningsPool.filter(
    (m) => missedSet.has(m.toLowerCase()) && !masteredSet.has(m.toLowerCase())
  );
  const unmastered = meaningsPool.filter((m) => !masteredSet.has(m.toLowerCase()));
  let chosenMeaning: string;

  if (!params.progress || params.progress.seenCount === 0) {
    // First exposure can show primary or occasionally a vivid secondary sense
    chosenMeaning = meaningsPool.length >= 2 && rng() < 0.35 ? meaningsPool[1] : meaningsPool[0];
  } else if (missedUnmastered.length > 0) {
    chosenMeaning = missedUnmastered[Math.floor(rng() * missedUnmastered.length)];
  } else if (unmastered.length > 0) {
    chosenMeaning = unmastered[Math.floor(rng() * unmastered.length)];
  } else {
    chosenMeaning = meaningsPool[Math.floor(rng() * meaningsPool.length)];
  }

  const neededDistractors = Math.max(4, params.choiceCount - 1);
  const distractors = pickSafeDistractors(
    params.target,
    params.stagePool,
    params.allPool,
    neededDistractors,
    rng
  );

  return {
    kanji: params.target,
    variant: 'single',
    promptType: 'english',
    targetMeanings: [chosenMeaning],
    choices: shuffleArray([chosenMeaning, ...distractors], rng),
  };
}

/**
 * Returns all kanji currently flagged as repeatedly struggling across all 1,000 kanji.
 */
export function getStrugglingKanji(
  allKanji: KanjiEntry[],
  progressMap: Record<string, KanjiProgress>
): KanjiEntry[] {
  return allKanji.filter((k) => isKanjiStruggling(progressMap[k.char]));
}

/**
 * Orders struggling kanji for the Specialized Lesson using an optimal confidence-and-peak
 * learning curve:
 * 1. Picks up to maxCount (default 8) highest-severity struggling kanji.
 * 2. Opens with a slightly lower-stroke character for immediate momentum.
 * 3. Places the highest-struggle characters in the middle peak.
 * 4. Minimizes consecutive identical categories so visual correlation stays fresh.
 */
export function selectSpecializedLessonQueue(
  allKanji: KanjiEntry[],
  progressMap: Record<string, KanjiProgress>,
  maxCount: number = 8
): KanjiEntry[] {
  const flagged = getStrugglingKanji(allKanji, progressMap);
  if (flagged.length === 0) return [];

  const scored = flagged
    .map((kanji) => ({
      kanji,
      severity: computeStruggleIndex(progressMap[kanji.char]),
      strokes: kanji.strokes,
    }))
    .sort((a, b) => b.severity - a.severity || a.strokes - b.strokes)
    .slice(0, maxCount);

  if (scored.length <= 2) {
    return scored.map((s) => s.kanji);
  }

  // Pick a friendly opener (lowest strokes among top candidates) to build immediate flow
  const openerIdx = scored.reduce(
    (bestIdx, item, idx, arr) => (item.strokes < arr[bestIdx].strokes ? idx : bestIdx),
    0
  );
  const opener = scored.splice(openerIdx, 1)[0];

  // Remaining items sorted descending by severity, then greedily interleaved to avoid same category adjacent
  const ordered: typeof scored = [opener];
  const pool = [...scored];

  while (pool.length > 0) {
    const lastCat = ordered[ordered.length - 1].kanji.category;
    const diffIdx = pool.findIndex((item) => item.kanji.category !== lastCat);
    const nextIdx = diffIdx >= 0 ? diffIdx : 0;
    ordered.push(pool.splice(nextIdx, 1)[0]);
  }

  return ordered.map((item) => item.kanji);
}

/**
 * Builds the 10-kanji grid for the Specialized Lesson timed sprint:
 * 1 featured target kanji + 9 TOTALLY UNRELATED kanji (different category,
 * non-overlapping meaning words, and distinct primary reading).
 */
export function buildSpecializedKanjiGrid(
  target: KanjiEntry,
  allKanji: KanjiEntry[],
  rng: () => number = Math.random
): KanjiEntry[] {
  const targetWords = new Set(
    [target.meaning, ...target.altMeanings]
      .join(' ')
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter((w) => w.length > 2)
  );
  const targetReadings = new Set(
    [...target.kun, ...target.on].map((r) => katakanaToHiragana(cleanReading(r)))
  );

  const unrelatedPool = shuffleArray(
    allKanji.filter((k) => {
      if (k.char === target.char) return false;
      if (k.category === target.category) return false;
      const candWords = [k.meaning, ...k.altMeanings]
        .join(' ')
        .toLowerCase()
        .split(/[^a-z]+/);
      if (candWords.some((w) => targetWords.has(w))) return false;
      const candReadings = [...k.kun, ...k.on].map((r) => katakanaToHiragana(cleanReading(r)));
      if (candReadings.some((r) => r && targetReadings.has(r))) return false;
      return true;
    }),
    rng
  );

  // Spread unrelated picks across distinct categories for clean visual variety
  const chosen: KanjiEntry[] = [];
  const usedChars = new Set<string>([target.char]);
  const usedCategories = new Map<string, number>();

  for (const cand of unrelatedPool) {
    if (chosen.length >= 9) break;
    const catCount = usedCategories.get(cand.category) ?? 0;
    if (catCount < 2) {
      chosen.push(cand);
      usedChars.add(cand.char);
      usedCategories.set(cand.category, catCount + 1);
    }
  }

  if (chosen.length < 9) {
    for (const cand of shuffleArray(allKanji, rng)) {
      if (chosen.length >= 9) break;
      if (!usedChars.has(cand.char)) {
        chosen.push(cand);
        usedChars.add(cand.char);
      }
    }
  }

  return shuffleArray([target, ...chosen], rng);
}

/**
 * Selects eligible Acquainted kanji (correctCount >= 2) for Mode 2 & Mode 2.5.
 */
export function selectMode2Queue(
  stageKanji: KanjiEntry[],
  progressMap: Record<string, KanjiProgress>,
  roundCount: number,
  rng: () => number = Math.random
): Array<{ kanji: KanjiEntry; sentence: ContextSentence }> {
  const acquainted = stageKanji.filter((k) => isKanjiAcquainted(progressMap[k.char]));
  if (acquainted.length === 0) return [];

  const ranked = acquainted
    .map((k) => {
      const p = progressMap[k.char];
      const s0 = buildContextSentence(k, 0);
      const s1 = buildContextSentence(k, 1);
      const solvedSet = new Set(p?.solvedSentenceIds ?? []);
      const variant: 0 | 1 = !solvedSet.has(s0.id) ? 0 : !solvedSet.has(s1.id) ? 1 : rng() > 0.5 ? 0 : 1;
      const unsolvedBonus = (solvedSet.has(s0.id) ? 0 : 15) + (solvedSet.has(s1.id) ? 0 : 15);
      const m2Deficit =
        p && p.mode2Attempts > 0 ? Math.max(0, 100 - p.mode2TotalScore / p.mode2Attempts) : 60;
      const priority = unsolvedBonus + m2Deficit + rng() * 10;
      return {
        kanji: k,
        sentence: variant === 0 ? s0 : s1,
        altSentence: variant === 0 ? s1 : s0,
        priority,
      };
    })
    .sort((a, b) => b.priority - a.priority);

  const result: Array<{ kanji: KanjiEntry; sentence: ContextSentence }> = [];
  for (const item of ranked) {
    if (result.length >= roundCount) break;
    result.push({ kanji: item.kanji, sentence: item.sentence });
  }

  if (result.length < roundCount) {
    for (const item of ranked) {
      if (result.length >= roundCount) break;
      result.push({ kanji: item.kanji, sentence: item.altSentence });
    }
  }

  return shuffleArray(result, rng);
}

/**
 * Builds 6-10 Kanji choices for Mode 2 (Fill the Kanji in Japanese Sentence).
 */
export function buildMode2KanjiOptions(
  target: KanjiEntry,
  stagePool: KanjiEntry[],
  optionCount: number,
  progressMap: Record<string, KanjiProgress>,
  rng: () => number = Math.random
): KanjiEntry[] {
  const others = stagePool.filter((k) => k.char !== target.char);
  const acquaintedOthers = shuffleArray(
    others.filter((k) => isKanjiAcquainted(progressMap[k.char])),
    rng
  );
  const restOthers = shuffleArray(
    others.filter((k) => !isKanjiAcquainted(progressMap[k.char])),
    rng
  );

  const distractors = [...acquaintedOthers, ...restOthers].slice(0, Math.max(4, optionCount - 1));
  return shuffleArray([target, ...distractors], rng);
}

/**
 * Builds 5-6 Japanese sentence options for Mode 2.5.
 */
export function buildMode25SentenceOptions(
  target: KanjiEntry,
  targetSentence: ContextSentence,
  stagePool: KanjiEntry[],
  optionCount: number,
  rng: () => number = Math.random
): ContextSentence[] {
  const others = shuffleArray(
    stagePool.filter((k) => k.char !== target.char),
    rng
  );

  const distractorSentences: ContextSentence[] = [];
  const seenFullJp = new Set<string>([targetSentence.fullJapanese]);

  for (const other of others) {
    const variant: 0 | 1 = rng() > 0.5 ? 0 : 1;
    const s = buildContextSentence(other, variant);
    if (!seenFullJp.has(s.fullJapanese) && !s.fullJapanese.includes(target.char)) {
      seenFullJp.add(s.fullJapanese);
      distractorSentences.push(s);
      if (distractorSentences.length >= optionCount - 1) break;
    }
  }

  return shuffleArray([targetSentence, ...distractorSentences], rng);
}

export interface Mode3ReadingPrompt {
  id: string;
  sentence: ContextSentence;
  correctReading: string;
  options: string[];
}

export interface Mode3TrialData {
  kanji: KanjiEntry;
  readingPrompts: Mode3ReadingPrompt[];
  synthesisSentence: ContextSentence;
  synthesisChoices: Array<{ label: string; isCorrect: boolean }>;
}

/**
 * Selects eligible Kanji for Mode 3 (Kiwami Mastery Trial).
 */
export function selectMode3Queue(
  stageKanji: KanjiEntry[],
  progressMap: Record<string, KanjiProgress>,
  maxCount: number = 5,
  rng: () => number = Math.random
): KanjiEntry[] {
  const eligible = stageKanji.filter((k) => isKanjiMode3Eligible(progressMap[k.char]));
  const unmastered = shuffleArray(
    eligible.filter((k) => !progressMap[k.char]?.mastered),
    rng
  );
  const mastered = shuffleArray(
    eligible.filter((k) => progressMap[k.char]?.mastered),
    rng
  );
  return [...unmastered, ...mastered].slice(0, maxCount);
}

/**
 * Constructs a 3-phase Mode 3 Mastery Trial for a single kanji:
 * - Phase 1 Q1 & Q2 test 2 distinct pronunciations (whenever the kanji has >1 reading) across 2 distinct sentence frames.
 * - Phase 3 (Zero-Aid Synthesis) draws a fresh 3rd compound & frame not shown in Phase 1, with thematically related distractors.
 */
export function buildMode3Trial(
  kanji: KanjiEntry,
  stagePool: KanjiEntry[],
  rng: () => number = Math.random
): Mode3TrialData {
  // Gather candidate compounds: primary examples first, then authentic lexicon entries
  const seenWords = new Set<string>();
  const candidates: Array<{ example: KanjiWordExample; resolvedReading: string }> = [];

  const pushCandidate = (example: KanjiWordExample) => {
    const cleanWord = example.word.trim();
    if (!cleanWord || seenWords.has(cleanWord) || !cleanWord.includes(kanji.char)) return;
    // Skip words that repeat the target kanji twice so blanking stays unambiguous
    if (cleanWord.indexOf(kanji.char) !== cleanWord.lastIndexOf(kanji.char)) return;
    seenWords.add(cleanWord);
    const { targetReading } = tokenizeWordWithBlank(kanji.char, example);
    const resolved = katakanaToHiragana(cleanReading(targetReading || example.targetPronunciation));
    if (!resolved) return;
    candidates.push({
      example: {
        ...example,
        targetPronunciation: resolved,
      },
      resolvedReading: resolved,
    });
  };

  for (const ex of kanji.examples) {
    pushCandidate(ex);
  }

  const lexiconWords = getLexiconForKanji(kanji.char);
  for (const lex of lexiconWords) {
    if (lex.word.length < 2 || lex.word.length > 4) continue;
    const derived = deriveTargetPronunciation(kanji, lex.word, lex.reading);
    if (!derived) continue;
    const isKun = kanji.kun.some((k) => cleanReading(katakanaToHiragana(k)) === derived);
    pushCandidate({
      word: lex.word,
      reading: katakanaToHiragana(lex.reading),
      english: lex.meaning.split(/[;/]/)[0].trim(),
      readingType: isKun ? 'kun' : 'on',
      targetPronunciation: derived,
    });
  }

  const primary = candidates[0] ?? {
    example: kanji.examples[0],
    resolvedReading: katakanaToHiragana(cleanReading(kanji.examples[0].targetPronunciation)),
  };

  const s0Meta = buildContextSentenceForExample(kanji, primary.example, {
    variantTag: 'm3q1',
    seedOffset: 0,
  });

  // Phase 1 Q2: require distinct reading whenever the kanji has >1 reading AND a distinct compound exists
  const unifiedReadings = getUnifiedReadings(kanji, 4);
  const distinctReadingCandidate =
    unifiedReadings.length > 1
      ? candidates.find(
          (c) =>
            c.example.word !== primary.example.word &&
            c.resolvedReading !== s0Meta.targetReading &&
            c.resolvedReading.length > 0
        )
      : undefined;

  const secondary =
    distinctReadingCandidate ??
    candidates.find((c) => c.example.word !== primary.example.word) ??
    primary;

  const s1Meta = buildContextSentenceForExample(kanji, secondary.example, {
    variantTag: 'm3q2',
    excludeFrameSuffixes: [s0Meta.frameSuffix],
    seedOffset: 3,
  });

  // Phase 3: strictly prefer a 3rd distinct word never shown in Phase 1 + distinct sentence frame
  const usedPhase1Words = new Set([primary.example.word, secondary.example.word]);
  const thirdCandidate =
    candidates.find((c) => !usedPhase1Words.has(c.example.word)) ??
    (rng() > 0.5 ? secondary : primary);

  const synthMeta = buildContextSentenceForExample(kanji, thirdCandidate.example, {
    variantTag: 'm3synth',
    excludeFrameSuffixes: [s0Meta.frameSuffix, s1Meta.frameSuffix],
    seedOffset: 5,
  });

  const stripMeta = ({ frameSuffix: _f, ...sentence }: typeof s0Meta): ContextSentence => sentence;
  const s0 = stripMeta(s0Meta);
  const s1 = stripMeta(s1Meta);
  const synthesisSentence = stripMeta(synthMeta);

  const buildReadingOptions = (correct: string, otherPromptReading?: string): string[] => {
    const pool = new Set<string>([correct]);
    if (otherPromptReading && otherPromptReading !== correct) {
      pool.add(otherPromptReading);
    }
    for (const k of kanji.kun) {
      const c = katakanaToHiragana(cleanReading(k));
      if (c && c !== correct) pool.add(c);
    }
    for (const o of kanji.on) {
      const c = katakanaToHiragana(cleanReading(o));
      if (c && c !== correct) pool.add(c);
    }
    for (const other of shuffleArray(stagePool, rng)) {
      if (pool.size >= 4) break;
      const cand =
        katakanaToHiragana(cleanReading(other.examples[0].targetPronunciation)) ||
        katakanaToHiragana(cleanReading(other.on[0] ?? other.kun[0] ?? ''));
      if (cand && cand !== correct) pool.add(cand);
    }
    return shuffleArray(Array.from(pool).slice(0, 4), rng);
  };

  const readingPrompts: Mode3ReadingPrompt[] = [
    {
      id: `${kanji.char}_r0`,
      sentence: s0,
      correctReading: s0.targetReading,
      options: buildReadingOptions(s0.targetReading, s1.targetReading),
    },
    {
      id: `${kanji.char}_r1`,
      sentence: s1,
      correctReading: s1.targetReading,
      options: buildReadingOptions(s1.targetReading, s0.targetReading),
    },
  ];

  // Phase 3 distractors: prioritize same-category kanji, then same JLPT, then remaining stagePool
  const targetMeaningsLower = new Set(kanji.allMeanings.map((m) => m.toLowerCase().trim()));
  targetMeaningsLower.add(kanji.meaning.toLowerCase().trim());

  const validDistractorPool = stagePool.filter(
    (k) =>
      k.char !== kanji.char &&
      !targetMeaningsLower.has(k.meaning.toLowerCase().trim()) &&
      k.examples[0].english.toLowerCase().trim() !==
        synthesisSentence.featuredWordEnglish.toLowerCase().trim()
  );

  const sameCategory = shuffleArray(
    validDistractorPool.filter((k) => k.category === kanji.category),
    rng
  );
  const sameJlptOtherCat = shuffleArray(
    validDistractorPool.filter((k) => k.category !== kanji.category && k.jlpt === kanji.jlpt),
    rng
  );
  const otherPool = shuffleArray(
    validDistractorPool.filter((k) => k.category !== kanji.category && k.jlpt !== kanji.jlpt),
    rng
  );

  const orderedDistractors = [...sameCategory, ...sameJlptOtherCat, ...otherPool];
  const seenLabels = new Set<string>([
    `"${synthesisSentence.featuredWordEnglish}" (${kanji.meaning})`.toLowerCase(),
  ]);
  const wrongMeanings: Array<{ label: string; isCorrect: boolean }> = [];

  for (const k of orderedDistractors) {
    if (wrongMeanings.length >= 3) break;
    const label = `"${k.examples[0].english}" (${k.meaning})`;
    if (seenLabels.has(label.toLowerCase())) continue;
    seenLabels.add(label.toLowerCase());
    wrongMeanings.push({ label, isCorrect: false });
  }

  const synthesisChoices = shuffleArray(
    [
      {
        label: `"${synthesisSentence.featuredWordEnglish}" (${kanji.meaning})`,
        isCorrect: true,
      },
      ...wrongMeanings,
    ],
    rng
  );

  return {
    kanji,
    readingPrompts,
    synthesisSentence,
    synthesisChoices,
  };
}
