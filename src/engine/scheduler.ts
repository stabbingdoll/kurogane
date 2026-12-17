import { buildContextSentence } from '../data/sentenceEngine';
import { ContextSentence, KanjiEntry, KanjiProgress } from '../types/kanji';
import { cleanReading, katakanaToHiragana } from '../utils/japanese';
import { getMode1Average, isKanjiAcquainted, isKanjiMode3Eligible } from './scoring';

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
 * Higher score => scheduled sooner.
 *
 * Factors:
 * 1. Score Deficit: Lower historical & recent scores boost priority strongly.
 * 2. Failure & Skip Pressure: High miss ratio and skips push kanji back into focus.
 * 3. Forgetting Curve (Ebbinghaus decay): Longer time since last review boosts priority.
 * 4. Streak & Mastery Damping: Mastered or high-streak kanji cool down naturally.
 */
export function computeAdaptivePriority(
  progress: KanjiProgress | undefined,
  nowMs: number
): number {
  if (!progress || progress.seenCount === 0) {
    // Unseen kanji sit at a balanced baseline priority
    return 52;
  }

  const avgScore = getMode1Average(progress);
  const recentAvg =
    progress.recentScores.length > 0
      ? progress.recentScores.reduce((sum, v) => sum + v, 0) / progress.recentScores.length
      : avgScore;

  // 1. Score deficit (0..50)
  const scoreDeficit = ((100 - (avgScore * 0.4 + recentAvg * 0.6)) / 100) * 50;

  // 2. Failure + skip + hint pressure (0..35)
  const struggleRatio =
    (progress.wrongCount * 1.15 + progress.skipCount * 1.5 + progress.hintUsedCount * 0.35) /
    Math.max(1, progress.seenCount);
  const struggleWeight = Math.min(35, struggleRatio * 24);

  // 3. Forgetting curve decay based on elapsed hours (0..28)
  const elapsedHours = Math.max(0, (nowMs - progress.lastSeenAt) / (1000 * 60 * 60));
  const decayWeight = Math.min(28, Math.log1p(elapsedHours / 3) * 11);

  // 4. Low-exposure consolidation bonus (encourage getting seen kanji to >= 2 correct for Mode 2!)
  const consolidationBonus = progress.correctCount === 1 ? 14 : progress.correctCount === 0 ? 18 : 0;

  // 5. Mastery & streak damping
  const streakDamping = Math.min(24, progress.streak * 4.5);
  const masteryDamping = progress.mastered ? 32 : 0;

  // Slight recency cooldown if seen within the last 2 minutes and answered well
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
 * Selects the optimal round queue for Mode 1:
 * - For brand-new players (0 seen in stage): selects random kanji cleanly.
 * - For returning players: blends high-priority adaptive reviews (~65%) with
 *   fresh unseen kanji discovery (~35%) so learners steadily conquer all 1,000 kanji
 *   while drilling weak points.
 */
export function selectMode1RoundQueue(
  stageKanji: KanjiEntry[],
  progressMap: Record<string, KanjiProgress>,
  roundCount: number,
  nowMs: number = Date.now(),
  rng: () => number = Math.random
): KanjiEntry[] {
  const count = Math.min(roundCount, stageKanji.length);
  const seenList: Array<{ kanji: KanjiEntry; priority: number }> = [];
  const unseenList: KanjiEntry[] = [];

  for (const k of stageKanji) {
    const p = progressMap[k.char];
    if (p && p.seenCount > 0) {
      // Tiny jitter so ties don't lock into identical ordering
      const jitter = (rng() - 0.5) * 4;
      seenList.push({ kanji: k, priority: computeAdaptivePriority(p, nowMs) + jitter });
    } else {
      unseenList.push(k);
    }
  }

  // Brand-new player in this stage -> pure random selection
  if (seenList.length === 0) {
    return shuffleArray(unseenList, rng).slice(0, count);
  }

  // Sort seen kanji by descending adaptive priority
  seenList.sort((a, b) => b.priority - a.priority);

  // Target ~65% adaptive review, ~35% fresh discovery (clamped to available counts)
  const desiredNew = unseenList.length > 0 ? Math.max(2, Math.round(count * 0.35)) : 0;
  const actualNew = Math.min(desiredNew, unseenList.length);
  const actualReview = Math.min(count - actualNew, seenList.length);
  const remainingFill = count - actualNew - actualReview;

  const pickedReviews = seenList.slice(0, actualReview).map((x) => x.kanji);
  const shuffledUnseen = shuffleArray(unseenList, rng);
  const pickedNew = shuffledUnseen.slice(0, actualNew + remainingFill);

  return shuffleArray([...pickedReviews, ...pickedNew], rng);
}

/**
 * Builds 5 multiple-choice English meaning options for Mode 1.
 * Guarantees 1 exact target meaning + 4 distinct non-overlapping distractors.
 */
export function buildMode1Choices(
  target: KanjiEntry,
  stagePool: KanjiEntry[],
  allPool: KanjiEntry[],
  rng: () => number = Math.random
): string[] {
  const usedNormalized = new Set<string>([
    target.meaning.toLowerCase(),
    ...target.altMeanings.map((m) => m.toLowerCase()),
  ]);

  const distractors: string[] = [];
  const candidates = shuffleArray(
    stagePool.filter((k) => k.char !== target.char),
    rng
  );

  for (const cand of candidates) {
    const norm = cand.meaning.toLowerCase();
    if (!usedNormalized.has(norm)) {
      usedNormalized.add(norm);
      distractors.push(cand.meaning);
      if (distractors.length === 4) break;
    }
  }

  if (distractors.length < 4) {
    for (const cand of shuffleArray(allPool, rng)) {
      const norm = cand.meaning.toLowerCase();
      if (cand.char !== target.char && !usedNormalized.has(norm)) {
        usedNormalized.add(norm);
        distractors.push(cand.meaning);
        if (distractors.length === 4) break;
      }
    }
  }

  return shuffleArray([target.meaning, ...distractors], rng);
}

/**
 * Selects eligible Acquainted kanji (correctCount >= 2) for Mode 2 & Mode 2.5,
 * prioritizing kanji with fewer solved sentences or lower Mode 2 scores.
 */
export function selectMode2Queue(
  stageKanji: KanjiEntry[],
  progressMap: Record<string, KanjiProgress>,
  roundCount: number,
  rng: () => number = Math.random
): Array<{ kanji: KanjiEntry; sentence: ContextSentence }> {
  const acquainted = stageKanji.filter((k) => isKanjiAcquainted(progressMap[k.char]));
  if (acquainted.length === 0) return [];

  // Score each acquainted kanji for Mode 2 priority (unsolved sentence variants first!)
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

  // If the user has fewer acquainted kanji than roundCount, also add their alternate sentence variant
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
  // Mix acquainted kanji first so options feel authentically challenging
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
 * Builds 5-6 Japanese sentence options for Mode 2.5 (Kanji Presented -> Pick Matching Sentence).
 * Only ONE sentence belongs to the target kanji; distractors belong to other kanji in the stage.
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
  // Prioritize unmastered eligible kanji first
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
 * Constructs a rich 3-phase Mode 3 Mastery Trial for a single kanji:
 * - Phase A (Reading Shift): Tests distinct pronunciations across 2 real Japanese sentences
 * - Phase B (Stroke Precision): Interactive stroke writing pad validating stroke count
 * - Phase C (Zero-Aid Nuance Synthesis): Rapid no-romaji meaning/usage verification
 */
export function buildMode3Trial(
  kanji: KanjiEntry,
  stagePool: KanjiEntry[],
  rng: () => number = Math.random
): Mode3TrialData {
  const s0 = buildContextSentence(kanji, 0);
  const s1 = buildContextSentence(kanji, 1);

  const buildReadingOptions = (correct: string): string[] => {
    const pool = new Set<string>([correct]);
    // Include the kanji's own OTHER readings as authentic reading-shift distractors!
    for (const k of kanji.kun) {
      const c = katakanaToHiragana(cleanReading(k));
      if (c && c !== correct) pool.add(c);
    }
    for (const o of kanji.on) {
      const c = katakanaToHiragana(cleanReading(o));
      if (c && c !== correct) pool.add(c);
    }
    // Fill remaining up to 4 from neighboring kanji readings
    for (const other of shuffleArray(stagePool, rng)) {
      if (pool.size >= 4) break;
      const cand =
        other.examples[0].targetPronunciation ||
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
      options: buildReadingOptions(s0.targetReading),
    },
    {
      id: `${kanji.char}_r1`,
      sentence: s1,
      correctReading: s1.targetReading,
      options: buildReadingOptions(s1.targetReading),
    },
  ];

  // Phase C: Zero-Aid Nuance Synthesis (match the exact Japanese usage & meaning without romaji)
  const synthesisSentence = rng() > 0.5 ? s0 : s1;
  const wrongMeanings = shuffleArray(
    stagePool.filter((k) => k.char !== kanji.char && k.meaning !== kanji.meaning),
    rng
  )
    .slice(0, 3)
    .map((k) => ({
      label: `"${k.examples[0].english}" (${k.meaning})`,
      isCorrect: false,
    }));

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
