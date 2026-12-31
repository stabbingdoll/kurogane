import { getKanjiByChar } from '../data/kanjiCatalog';
import { getLexiconForKanji } from '../data/lexiconIndex';
import {
  HiraganaTargetKind,
  KanjiEntry,
  KanjiProgress,
  LexiconEntry,
  Mode1AnswerTrack,
  Mode1HiraganaTarget,
  Mode1Question,
  Mode1QuestionPromptType,
} from '../types/kanji';
import { cleanReading, katakanaToHiragana, readingStem } from '../utils/japanese';
import { classifyMeaningPos, POS_TAG_META } from './airi/airiTacticalEconomy';

export type KanjiFacetStatus =
  | 'unseen'
  | 'english_only'
  | 'hiragana_only'
  | 'partial_versions'
  | 'balanced';

export type KanjiBlindspotKind =
  | 'none'
  | 'english_only'
  | 'hiragana_only'
  | 'missing_other_readings'
  | 'missing_other_meanings'
  | 'missing_both_versions';

export interface KanjiFacetProfile {
  char: string;
  status: KanjiFacetStatus;
  blindspotKind: KanjiBlindspotKind;
  /** True whenever the user knows at least one version/side, yet is missing another version/side */
  hasVersionGap: boolean;
  /** True specifically when the user proved hiragana reading(s)/word(s) while missing English meaning(s) */
  hasTypedOrKnownHiraganaWithMeaningGap: boolean;
  /** Canonical meanings & per-meaning coverage */
  allMeanings: string[];
  knownMeanings: string[];
  missingMeanings: string[];
  missedMeanings: string[];
  /** Canonical hiragana readings (kun + on) & per-reading coverage */
  canonicalReadings: Mode1HiraganaTarget[];
  knownReadings: string[];
  missingReadings: string[];
  missedReadings: string[];
  knownKun: string[];
  missingKun: string[];
  knownOn: string[];
  missingOn: string[];
  /** Number of real lexicon words typed in Forge/Promotion */
  typedWordsCount: number;
  /** Real Japanese Hiragana vocabulary words mastered in Phase 4 Fluency */
  masteredHiraganaWords: string[];
  /** Progressive 4-stage Japanese immersion weaning phase (1=English Hook, 2=Meanings, 3=Hiragana Readings, 4=Hiragana Words) */
  immersionPhase: 1 | 2 | 3 | 4;
  immersionPhaseLabel: string;
  /** True when all English meanings are mastered while 0 Japanese hiragana readings are proved */
  isEnglishCrutchMaxed: boolean;
  /** 0..100 priority score for the "Version Blindspots" smart queue */
  blindspotPriorityScore: number;
  /** In Dual Immersion mode, recommends which track closes this kanji's active gap */
  recommendedTrack: Mode1QuestionPromptType;
  /** Concise UI badge (e.g., "1/3 かな · Missing 「すい」") */
  summaryBadge: string;
  /** Detailed human-readable explanation for Codex Dossier & AI.RI context */
  detailNote: string;
}

const PURE_HIRAGANA_RE = /^[ぁ-んー]+$/;

function normalizeKanaTile(raw: string): string {
  return katakanaToHiragana(cleanReading(raw))
    .replace(/[\s・.,/()（）「」]/g, '')
    .trim();
}

function isCleanHiragana(str: string): boolean {
  return str.length >= 1 && PURE_HIRAGANA_RE.test(str);
}

/**
 * Finds the best real Japanese lexicon word matching a specific reading of a kanji
 * so post-lock reveals & AI.RI hints show authentic context instead of bare labels.
 */
function findMatchingWordForReading(
  kanji: KanjiEntry,
  hira: string,
  stemHira: string,
  kind: 'kun' | 'on',
  lexicon: LexiconEntry[]
): {
  exactStandalone?: LexiconEntry;
  exampleWord?: string;
  exampleReading?: string;
  exampleEnglish?: string;
} {
  // 1. Check exact standalone kun word match in lexicon (e.g. 空 -> そら, 生きる -> いきる, 金 -> かね)
  let exactStandalone: LexiconEntry | undefined;
  if (kind === 'kun') {
    exactStandalone = lexicon.find((w) => {
      const wRead = normalizeKanaTile(w.reading);
      return wRead === hira && w.word.includes(kanji.char);
    });
  }

  // 2. Check curated kanji.examples first for clean pedagogical examples
  for (const ex of kanji.examples) {
    const exTarget = normalizeKanaTile(ex.targetPronunciation);
    const exFull = normalizeKanaTile(ex.reading);
    if (
      exTarget === hira ||
      (stemHira && exTarget === stemHira) ||
      exFull === hira ||
      (hira.length >= 2 && exFull.includes(hira))
    ) {
      return {
        exactStandalone,
        exampleWord: ex.word,
        exampleReading: ex.reading,
        exampleEnglish: ex.english,
      };
    }
  }

  // 3. Fall back to our 13,270-word indexed lexicon
  const lexMatch =
    exactStandalone ??
    lexicon.find((w) => {
      const wRead = normalizeKanaTile(w.reading);
      return wRead === hira || (hira.length >= 2 && wRead.includes(hira));
    }) ??
    lexicon.find((w) => {
      const wRead = normalizeKanaTile(w.reading);
      return stemHira.length >= 2 && wRead.includes(stemHira);
    });

  if (lexMatch) {
    return {
      exactStandalone,
      exampleWord: lexMatch.word,
      exampleReading: lexMatch.reading,
      exampleEnglish: lexMatch.meaning,
    };
  }

  return { exactStandalone };
}

/**
 * Extracts all canonical Hiragana readings (Kun'yomi standalone words + On'yomi readings)
 * for any of Kurogane's 2,227 kanji, enriched with exact meanings and example words.
 */
export function getCanonicalKanjiReadings(kanji: KanjiEntry): Mode1HiraganaTarget[] {
  const lexicon = getLexiconForKanji(kanji.char);
  const seen = new Set<string>();
  const out: Mode1HiraganaTarget[] = [];

  // 1. Kun'yomi first (native Japanese meaning-bearing words, e.g. そら, あく, いきる, うまれる, みず)
  for (let i = 0; i < kanji.kun.length; i++) {
    const raw = kanji.kun[i];
    if (!raw) continue;
    const hira = normalizeKanaTile(raw);
    if (!isCleanHiragana(hira) || seen.has(hira)) continue;
    seen.add(hira);

    const stem = normalizeKanaTile(readingStem(raw));
    const match = findMatchingWordForReading(kanji, hira, stem, 'kun', lexicon);
    // Never guess kun reading meaning by array index (`kanji.allMeanings[i]`): use verified word gloss first!
    const CURATED_KUN_GLOSSES: Record<string, string> = {
      '生:いきる': 'to live',
      '生:うまれる': 'to be born',
      '生:うむ': 'to give birth to',
      '生:なま': 'raw / fresh',
      '生:はえる': 'to grow / sprout',
      '回:まわる': 'to turn / go around',
      '回:まわす': 'to spin / pass around',
      '水:みず': 'water',
      '毎:ごと': 'every / each',
      '用:もち': 'to use / employ (用いる)',
      '用:もちいる': 'to use / employ',
    };
    const meaningGloss =
      CURATED_KUN_GLOSSES[`${kanji.char}:${hira}`] ??
      match.exactStandalone?.meaning ??
      kanji.meaning;

    out.push({
      hiragana: hira,
      canonicalKey: hira,
      kind: 'kun',
      annotatedReading: raw.includes('.') ? katakanaToHiragana(raw) : undefined,
      nativeWord: match.exactStandalone?.word,
      meaningGloss,
      exampleWord: match.exampleWord,
      exampleReading: match.exampleReading,
      exampleEnglish: match.exampleEnglish,
    });
  }

  // 2. On'yomi next (compound readings in hiragana, e.g. すい, きん, くう, せい)
  for (const raw of kanji.on) {
    if (!raw) continue;
    const hira = normalizeKanaTile(raw);
    if (!isCleanHiragana(hira) || seen.has(hira)) continue;
    seen.add(hira);

    const match = findMatchingWordForReading(kanji, hira, hira, 'on', lexicon);
    const meaningGloss = match.exampleEnglish
      ? `${kanji.meaning} (in ${match.exampleWord}: ${match.exampleEnglish})`
      : kanji.meaning;

    out.push({
      hiragana: hira,
      canonicalKey: hira,
      kind: 'on',
      meaningGloss,
      exampleWord: match.exampleWord,
      exampleReading: match.exampleReading,
      exampleEnglish: match.exampleEnglish,
    });
  }

  return out;
}

/**
 * Returns real Japanese Hiragana vocabulary words containing this kanji (from the 13,270-word lexicon),
 * used to enrich single-reading kanji (like 駅 -> えき, えきまえ; 電 -> でん, でんしゃ)
 * so every kanji can offer rich multi-answer Hiragana Select-All rounds!
 */
export function getKanjiHiraganaWordTargets(
  kanji: KanjiEntry,
  excludeHiragana: Set<string>,
  maxWords: number = 3
): Mode1HiraganaTarget[] {
  const lexicon = getLexiconForKanji(kanji.char);
  const out: Mode1HiraganaTarget[] = [];
  const seen = new Set<string>(excludeHiragana);

  // Prefer crisp, everyday 2–5 mora words (avoid giant 7+ mora sentences/phrases)
  const candidates: Array<{
    word: string;
    reading: string;
    meaning: string;
    priority: number;
  }> = [];

  // Curated kanji examples first (highest pedagogical quality)
  for (const ex of kanji.examples) {
    const hira = normalizeKanaTile(ex.reading);
    if (isCleanHiragana(hira) && hira.length >= 2 && hira.length <= 6 && !seen.has(hira)) {
      candidates.push({
        word: ex.word,
        reading: hira,
        meaning: ex.english,
        priority: ex.word.length === 2 ? 100 : 88,
      });
    }
  }

  // Verified lexicon entries next (prefer Daily domain & concise 2-kanji compounds)
  for (const entry of lexicon) {
    const hira = normalizeKanaTile(entry.reading);
    if (!isCleanHiragana(hira) || hira.length < 2 || hira.length > 6 || seen.has(hira)) continue;
    // Skip single-char identical gloss already covered by kun/on
    if (entry.word === kanji.char) continue;
    const domainBonus = entry.domain === 'daily' ? 20 : entry.domain === 'anime' ? 10 : 6;
    const lengthBonus = entry.word.length === 2 ? 18 : entry.word.length === 3 ? 10 : 2;
    candidates.push({
      word: entry.word,
      reading: hira,
      meaning: entry.meaning,
      priority: 50 + domainBonus + lengthBonus,
    });
  }

  candidates.sort((a, b) => b.priority - a.priority || a.reading.length - b.reading.length);

  for (const cand of candidates) {
    if (out.length >= maxWords) break;
    if (seen.has(cand.reading)) continue;
    seen.add(cand.reading);
    out.push({
      hiragana: cand.reading,
      canonicalKey: cand.reading,
      kind: 'word',
      nativeWord: cand.word,
      meaningGloss: cand.meaning,
      exampleWord: cand.word,
      exampleReading: cand.reading,
      exampleEnglish: cand.meaning,
    });
  }

  return out;
}

/**
 * Evaluates a learner's granular Reading-vs-Meaning & Multi-Version coverage for a single Kanji.
 * Explicitly detects when a learner only knows 1 version of a kanji (e.g., can type/match
 * one hiragana reading or knows one English meaning, while missing the other reading(s) or meaning(s)).
 */
export function evaluateKanjiFacetProfile(
  kanji: KanjiEntry,
  progress?: KanjiProgress
): KanjiFacetProfile {
  const allMeanings =
    kanji.allMeanings.length > 0
      ? kanji.allMeanings
      : [kanji.meaning, ...kanji.altMeanings].filter(Boolean);
  const canonicalReadings = getCanonicalKanjiReadings(kanji);

  // Deduplicate known English meanings against the kanji's actual meaning spectrum
  const masteredMeaningSet = new Set(
    (progress?.masteredMeanings ?? []).map((m) => m.toLowerCase().trim())
  );
  const missedMeaningSet = new Set(
    (progress?.missedMeanings ?? []).map((m) => m.toLowerCase().trim())
  );

  const knownMeanings = allMeanings.filter((m) => masteredMeaningSet.has(m.toLowerCase().trim()));
  const missingMeanings = allMeanings.filter((m) => !masteredMeaningSet.has(m.toLowerCase().trim()));
  const missedMeanings = allMeanings.filter(
    (m) =>
      missedMeaningSet.has(m.toLowerCase().trim()) &&
      !masteredMeaningSet.has(m.toLowerCase().trim())
  );

  // Unify Hiragana readings proved via Mode 1 Hiragana Track OR typed in Golden Forge / Mode 2 Gate!
  const knownReadingSet = new Set<string>();
  for (const r of progress?.masteredReadings ?? []) {
    const clean = normalizeKanaTile(r);
    if (clean) knownReadingSet.add(clean);
  }
  for (const r of progress?.typedReadings ?? []) {
    const clean = normalizeKanaTile(r);
    if (clean) knownReadingSet.add(clean);
  }
  const missedReadingSet = new Set<string>(
    (progress?.missedReadings ?? []).map((r) => normalizeKanaTile(r)).filter(Boolean)
  );

  const isReadingKnown = (target: Mode1HiraganaTarget): boolean => {
    if (knownReadingSet.has(target.hiragana)) return true;
    // Also credit if the player typed the kun stem (e.g. "あ" or "あが" vs "あがる")
    if (target.annotatedReading) {
      const stem = normalizeKanaTile(readingStem(target.annotatedReading));
      if (stem && knownReadingSet.has(stem)) return true;
    }
    return false;
  };

  const knownReadingTargets = canonicalReadings.filter(isReadingKnown);
  const missingReadingTargets = canonicalReadings.filter((t) => !isReadingKnown(t));
  const knownReadings = knownReadingTargets.map((t) => t.hiragana);
  const missingReadings = missingReadingTargets.map((t) => t.hiragana);
  const missedReadings = missingReadingTargets
    .filter((t) => missedReadingSet.has(t.hiragana))
    .map((t) => t.hiragana);

  const knownKun = knownReadingTargets.filter((t) => t.kind === 'kun').map((t) => t.hiragana);
  const missingKun = missingReadingTargets.filter((t) => t.kind === 'kun').map((t) => t.hiragana);
  const knownOn = knownReadingTargets.filter((t) => t.kind === 'on').map((t) => t.hiragana);
  const missingOn = missingReadingTargets.filter((t) => t.kind === 'on').map((t) => t.hiragana);

  const typedWordsCount =
    (progress?.typedWordIds?.length ?? 0) + (progress?.livingVocabIndependent ?? 0);
  const masteredHiraganaWords = progress?.masteredHiraganaWords ?? [];
  const hasAnyReadingOrWordKnowledge =
    knownReadings.length > 0 || typedWordsCount > 0 || masteredHiraganaWords.length > 0;
  const hasAnyMeaningKnowledge = knownMeanings.length > 0;
  const isEnglishCrutchMaxed =
    allMeanings.length > 0 && missingMeanings.length === 0 && !hasAnyReadingOrWordKnowledge;

  let immersionPhase: 1 | 2 | 3 | 4 = 1;
  let immersionPhaseLabel = 'Phase 1 · English Hook';
  if (!hasAnyMeaningKnowledge && !hasAnyReadingOrWordKnowledge) {
    immersionPhase = 1;
    immersionPhaseLabel = 'Phase 1 · English Hook';
  } else if (missingMeanings.length > 0 && knownMeanings.length < allMeanings.length && !hasAnyReadingOrWordKnowledge) {
    immersionPhase = 2;
    immersionPhaseLabel = 'Phase 2 · Meaning Spectrum';
  } else if (missingReadings.length > 0) {
    immersionPhase = 3;
    immersionPhaseLabel = 'Phase 3 · Hiragana Readings';
  } else {
    immersionPhase = 4;
    immersionPhaseLabel = 'Phase 4 · Hiragana Words';
  }
  const hasSeenBefore =
    (progress?.seenCount ?? 0) > 0 ||
    (progress?.readingSeenCount ?? 0) > 0 ||
    (progress?.mode2Attempts ?? 0) > 0 ||
    (progress?.livingRoutesCompleted ?? 0) > 0 ||
    (progress?.livingImmersionReads ?? 0) > 0 ||
    hasAnyReadingOrWordKnowledge ||
    hasAnyMeaningKnowledge;

  const hasTypedOrKnownHiraganaWithMeaningGap =
    hasAnyReadingOrWordKnowledge && missingMeanings.length > 0;

  let status: KanjiFacetStatus = 'unseen';
  let blindspotKind: KanjiBlindspotKind = 'none';

  if (!hasSeenBefore || (!hasAnyMeaningKnowledge && !hasAnyReadingOrWordKnowledge)) {
    status = 'unseen';
    blindspotKind = 'none';
  } else if (hasAnyMeaningKnowledge && !hasAnyReadingOrWordKnowledge) {
    status = 'english_only';
    blindspotKind = 'english_only';
  } else if (!hasAnyMeaningKnowledge && hasAnyReadingOrWordKnowledge) {
    status = 'hiragana_only';
    blindspotKind = 'hiragana_only';
  } else if (missingReadings.length > 0 && missingMeanings.length > 0) {
    status = 'partial_versions';
    blindspotKind = 'missing_both_versions';
  } else if (missingReadings.length > 0) {
    status = 'partial_versions';
    blindspotKind = 'missing_other_readings';
  } else if (missingMeanings.length > 0) {
    status = 'partial_versions';
    blindspotKind = 'missing_other_meanings';
  } else {
    status = 'balanced';
    blindspotKind = 'none';
  }

  const hasVersionGap = blindspotKind !== 'none';

  // Compute smart priority score (0..100) for "Version Blindspots" queue
  let blindspotPriorityScore = 0;
  if (hasVersionGap) {
    if (blindspotKind === 'hiragana_only') blindspotPriorityScore = 82;
    else if (blindspotKind === 'missing_both_versions') blindspotPriorityScore = 76;
    else if (blindspotKind === 'missing_other_readings') blindspotPriorityScore = 74;
    else if (blindspotKind === 'missing_other_meanings') blindspotPriorityScore = 72;
    else if (blindspotKind === 'english_only') blindspotPriorityScore = 66;

    // Explicit recent misses on a specific version shoot straight to the top!
    if (missedReadings.length > 0) blindspotPriorityScore += 16;
    if (missedMeanings.length > 0) blindspotPriorityScore += 14;
    // Kun-vs-On split gap (e.g., knows Kun みず, missing On すい) is a classic JLPT blindspot
    if ((knownKun.length > 0 && missingOn.length > 0) || (knownOn.length > 0 && missingKun.length > 0)) {
      blindspotPriorityScore += 8;
    }
    blindspotPriorityScore = Math.min(100, blindspotPriorityScore);
  }

  // Dual Immersion (Adaptive Weaning) track recommendation:
  // Unseen kanji starts in English Hook (Phase 1), then automatically shifts to Hiragana Readings (Phase 3)
  // once core English is known, and graduates into Hiragana Words (Phase 4) once all Kun/On are proved!
  let recommendedTrack: Mode1QuestionPromptType = 'english';
  if (blindspotKind === 'english_only' || blindspotKind === 'missing_other_readings') {
    recommendedTrack = 'hiragana';
  } else if (blindspotKind === 'hiragana_only' || blindspotKind === 'missing_other_meanings') {
    recommendedTrack = 'english';
  } else if (blindspotKind === 'missing_both_versions') {
    const mRatio = knownMeanings.length / Math.max(1, allMeanings.length);
    const rRatio = knownReadings.length / Math.max(1, canonicalReadings.length);
    recommendedTrack = rRatio <= mRatio ? 'hiragana' : 'english';
  } else if (status === 'balanced') {
    recommendedTrack =
      masteredHiraganaWords.length < 2
        ? 'hiragana'
        : (progress?.readingSeenCount ?? 0) <=
            Math.max(1, (progress?.seenCount ?? 0) - (progress?.readingSeenCount ?? 0))
          ? 'hiragana'
          : 'english';
  } else {
    recommendedTrack = 'english';
  }

  // Build crisp badge & plain-language diagnostic note (zero em-dashes!)
  let summaryBadge = 'Unseen';
  let detailNote = 'Not yet proved in English meanings or Japanese hiragana readings.';

  if (blindspotKind === 'english_only') {
    summaryBadge = `English Only · 0/${canonicalReadings.length} かな`;
    detailNote = `You know ${knownMeanings.length}/${allMeanings.length} English meaning${knownMeanings.length === 1 ? '' : 's'} ("${knownMeanings.slice(0, 2).join('", "')}"), but none of its Japanese hiragana readings yet.`;
  } else if (blindspotKind === 'hiragana_only') {
    const knownLabel =
      knownReadings.length > 0
        ? `「${knownReadings.slice(0, 2).join('・')}」`
        : `${typedWordsCount} typed word${typedWordsCount === 1 ? '' : 's'}`;
    summaryBadge = `Hiragana Only · 0/${allMeanings.length} Meanings`;
    detailNote = `You proved ${knownLabel} in Japanese, but have not yet verified its English meanings (${allMeanings.length} total).`;
  } else if (blindspotKind === 'missing_other_readings') {
    const firstMissing = missingReadings[0];
    summaryBadge = `${knownReadings.length}/${canonicalReadings.length} かな · Missing 「${firstMissing}」`;
    if (knownKun.length > 0 && missingOn.length > 0) {
      detailNote = `You know kun'yomi 「${knownKun[0]}」, but are still missing on'yomi 「${missingOn.join('・')}」.`;
    } else if (knownOn.length > 0 && missingKun.length > 0) {
      detailNote = `You know on'yomi 「${knownOn[0]}」, but are still missing kun'yomi 「${missingKun.join('・')}」.`;
    } else {
      detailNote = `You know 「${knownReadings.join('・')}」, while ${missingReadings.length} other reading${missingReadings.length === 1 ? '' : 's'} remain unverified.`;
    }
  } else if (blindspotKind === 'missing_other_meanings') {
    summaryBadge = `${knownMeanings.length}/${allMeanings.length} Meanings · Gap`;
    detailNote = `You locked "${knownMeanings.slice(0, 2).join('", "')}", while ${missingMeanings.length} other meaning nuance${missingMeanings.length === 1 ? '' : 's'} remain unverified.`;
  } else if (blindspotKind === 'missing_both_versions') {
    summaryBadge = `${knownReadings.length}/${canonicalReadings.length} かな · ${knownMeanings.length}/${allMeanings.length} En`;
    detailNote = `Partial coverage on both sides: ${knownReadings.length}/${canonicalReadings.length} hiragana versions and ${knownMeanings.length}/${allMeanings.length} meanings proved so far.`;
  } else if (status === 'balanced') {
    summaryBadge = `Balanced · ${knownReadings.length}/${canonicalReadings.length} かな`;
    detailNote = `All ${allMeanings.length} meanings and ${canonicalReadings.length} Japanese hiragana versions verified.`;
  }

  return {
    char: kanji.char,
    status,
    blindspotKind,
    hasVersionGap,
    hasTypedOrKnownHiraganaWithMeaningGap,
    allMeanings,
    knownMeanings,
    missingMeanings,
    missedMeanings,
    canonicalReadings,
    knownReadings,
    missingReadings,
    missedReadings,
    knownKun,
    missingKun,
    knownOn,
    missingOn,
    typedWordsCount,
    masteredHiraganaWords,
    immersionPhase,
    immersionPhaseLabel,
    isEnglishCrutchMaxed,
    blindspotPriorityScore,
    recommendedTrack,
    summaryBadge,
    detailNote,
  };
}

/**
 * Resolves the prompt type ('english' | 'hiragana') for a specific card given the session's track.
 */
export function resolveCardPromptType(params: {
  track: Mode1AnswerTrack;
  kanji: KanjiEntry;
  progress?: KanjiProgress;
  questionIndex: number;
}): Mode1QuestionPromptType {
  if (params.track === 'english') return 'english';
  if (params.track === 'hiragana') return 'hiragana';
  // Dual Immersion (Adaptive Weaning): always follows the kanji's progressive 4-stage weaning phase!
  const facet = evaluateKanjiFacetProfile(params.kanji, params.progress);
  return facet.recommendedTrack;
}

function localShuffle<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Builds a 100% collision-free Kanji -> Japanese Hiragana question (single OR Select-All multiples!).
 *
 * - Draws from the kanji's Kun'yomi standalone words + On'yomi readings (e.g. 空 -> そら, あく, くう).
 * - For single-reading kanji (e.g. 駅 -> えき, 電 -> でん), seamlessly enriches Select-All rounds
 *   with verified Hiragana vocabulary words from our 13,270-word lexicon (e.g. えきまえ, でんしゃ).
 * - Guarantees ZERO reading collisions: every normalized kun, kun-stem, on, and lexicon-word reading
 *   of the target kanji is forbidden from ever appearing as a wrong distractor tile!
 * - Smartly pairs known + missing versions when a single-version blindspot exists!
 */
export function buildMode1HiraganaQuestion(params: {
  target: KanjiEntry;
  stagePool: KanjiEntry[];
  allPool: KanjiEntry[];
  choiceCount: number;
  progress?: KanjiProgress;
  questionIndex: number;
  forceVariant?: 'single' | 'select-all';
  rng?: () => number;
}): Mode1Question {
  const rng = params.rng ?? Math.random;
  const canonicalReadings = getCanonicalKanjiReadings(params.target);
  const facet = evaluateKanjiFacetProfile(params.target, params.progress);

  // Build forbidden set of EVERY valid hiragana reading or word reading belonging to target kanji
  const forbidden = new Set<string>();
  for (const r of canonicalReadings) {
    forbidden.add(r.hiragana);
    if (r.annotatedReading) {
      const stem = normalizeKanaTile(readingStem(r.annotatedReading));
      if (stem) forbidden.add(stem);
    }
  }
  for (const rawKun of params.target.kun) {
    const full = normalizeKanaTile(rawKun);
    const stem = normalizeKanaTile(readingStem(rawKun));
    if (full) forbidden.add(full);
    if (stem) forbidden.add(stem);
  }
  for (const rawOn of params.target.on) {
    const full = normalizeKanaTile(rawOn);
    if (full) forbidden.add(full);
  }
  for (const w of getLexiconForKanji(params.target.char)) {
    const wRead = normalizeKanaTile(w.reading);
    if (wRead) forbidden.add(wRead);
  }

  // Enrich with verified Hiragana words when:
  // (A) Single-reading kanji (< 2 canonical readings, e.g. 駅 -> えき, えきまえ), OR
  // (B) Phase 4 Graduation: ALL canonical Kun/On readings are ALREADY mastered -> graduate into
  //     matching real Japanese Hiragana vocabulary words from our 13,270-word lexicon!
  const allCanonicalMastered =
    canonicalReadings.length > 0 && facet.missingReadings.length === 0;
  const wordCandidates = getKanjiHiraganaWordTargets(
    params.target,
    new Set(canonicalReadings.map((r) => r.hiragana)),
    4
  );
  const masteredWordSet = new Set(facet.masteredHiraganaWords);
  const unmasteredWords = wordCandidates.filter((w) => !masteredWordSet.has(w.hiragana));
  const extraWordTargets =
    canonicalReadings.length < 2
      ? wordCandidates.slice(0, 2)
      : allCanonicalMastered && wordCandidates.length >= 2
        ? (unmasteredWords.length >= 2 ? unmasteredWords : wordCandidates).slice(0, 3)
        : [];
  const shouldGraduateToWords =
    allCanonicalMastered &&
    extraWordTargets.length >= 2 &&
    (params.questionIndex % 2 === 0 || unmasteredWords.length > 0);

  const allTargetsPool: Mode1HiraganaTarget[] = shouldGraduateToWords
    ? extraWordTargets
    : [...canonicalReadings, ...extraWordTargets];
  const canSelectAll = allTargetsPool.length >= 2;
  const shouldSelectAll =
    canSelectAll &&
    (params.forceVariant === 'select-all' ||
      (params.forceVariant !== 'single' &&
        (params.questionIndex % 3 !== 0 ||
          facet.blindspotKind === 'missing_other_readings' ||
          shouldGraduateToWords ||
          rng() < 0.58)));

  let chosenTargets: Mode1HiraganaTarget[] = [];

  if (shouldGraduateToWords) {
    chosenTargets = shouldSelectAll
      ? extraWordTargets.slice(0, Math.min(2, extraWordTargets.length))
      : [extraWordTargets[0]];
  } else if (shouldSelectAll) {
    const desiredCount =
      allTargetsPool.length >= 3 && params.choiceCount >= 8 && rng() < 0.48 ? 3 : 2;

    // Prioritize: (1) explicitly missed readings, (2) missing/untested readings, (3) 1 known anchor reading to bridge!
    const missedSet = new Set(facet.missedReadings);
    const missingSet = new Set(facet.missingReadings);
    const knownSet = new Set(facet.knownReadings);

    const missedPool = localShuffle(
      canonicalReadings.filter((t) => missedSet.has(t.hiragana)),
      rng
    );
    const missingPool = localShuffle(
      canonicalReadings.filter((t) => missingSet.has(t.hiragana) && !missedSet.has(t.hiragana)),
      rng
    );
    const knownPool = localShuffle(
      canonicalReadings.filter((t) => knownSet.has(t.hiragana)),
      rng
    );

    const picked: Mode1HiraganaTarget[] = [];
    const pickedKeys = new Set<string>();
    const addTarget = (t: Mode1HiraganaTarget) => {
      if (!pickedKeys.has(t.hiragana) && picked.length < desiredCount) {
        pickedKeys.add(t.hiragana);
        picked.push(t);
      }
    };

    // Always put missed/missing readings first; if user knows 1 reading & misses 1, pair both!
    for (const t of missedPool) addTarget(t);
    for (const t of missingPool) {
      if (picked.length < Math.max(1, desiredCount - (knownPool.length > 0 ? 1 : 0))) {
        addTarget(t);
      }
    }
    if (knownPool.length > 0 && picked.length < desiredCount) {
      addTarget(knownPool[0]);
    }
    // Fill remaining slots from remaining canonical readings, then extra lexicon words
    for (const t of [...missingPool, ...knownPool, ...extraWordTargets]) {
      addTarget(t);
    }

    chosenTargets = picked.length >= 2 ? picked : allTargetsPool.slice(0, Math.min(2, allTargetsPool.length));
  } else {
    // Single-target Hiragana card: prioritize missed -> missing -> rotate canonical readings!
    const missedPool = canonicalReadings.filter((t) => facet.missedReadings.includes(t.hiragana));
    const missingPool = canonicalReadings.filter((t) => facet.missingReadings.includes(t.hiragana));
    const pickFrom =
      missedPool.length > 0
        ? missedPool
        : missingPool.length > 0
          ? missingPool
          : canonicalReadings.length > 0
            ? canonicalReadings
            : allTargetsPool;
    const single = pickFrom[Math.floor(rng() * pickFrom.length)] ?? allTargetsPool[0];
    chosenTargets = single ? [single] : [];
  }

  const metaMap: Record<string, Mode1HiraganaTarget> = {};
  for (const t of chosenTargets) {
    metaMap[t.hiragana] = t;
    forbidden.add(t.hiragana);
  }

  const neededDistractors = Math.max(3, params.choiceCount - chosenTargets.length);
  const hasWordTarget = chosenTargets.some((t) => t.kind === 'word');
  const hasBareTarget = chosenTargets.some((t) => t.kind !== 'word');

  // Collect collision-free hiragana distractors matching the target shape band
  const distractorTargets: Mode1HiraganaTarget[] = [];
  const usedDistractorHira = new Set<string>(forbidden);

  const stageCandidates = localShuffle(
    params.stagePool.filter((k) => k.char !== params.target.char),
    rng
  );
  const fallbackCandidates = localShuffle(
    params.allPool.filter((k) => k.char !== params.target.char),
    rng
  );

  // If the board includes a lexicon word target (e.g. でんしゃ), mix in ~35% real hiragana words
  // from other kanji so word length doesn't give away the answer!
  const desiredWordDistractors = hasWordTarget
    ? hasBareTarget
      ? Math.max(2, Math.round(neededDistractors * 0.4))
      : neededDistractors
    : 0;

  let addedWordDistractors = 0;
  if (desiredWordDistractors > 0) {
    for (const cand of [...stageCandidates, ...fallbackCandidates]) {
      if (addedWordDistractors >= desiredWordDistractors) break;
      const candWords = getKanjiHiraganaWordTargets(cand, usedDistractorHira, 2);
      for (const w of candWords) {
        if (addedWordDistractors >= desiredWordDistractors) break;
        if (w.nativeWord?.includes(params.target.char)) continue;
        if (usedDistractorHira.has(w.hiragana)) continue;
        usedDistractorHira.add(w.hiragana);
        distractorTargets.push(w);
        addedWordDistractors++;
      }
    }
  }

  // Fill remaining distractors from other kanji's canonical kun/on readings (same stage first!)
  const pickFromKanjiList = (list: KanjiEntry[]) => {
    for (const cand of list) {
      if (distractorTargets.length >= neededDistractors) break;
      const candReads = localShuffle(getCanonicalKanjiReadings(cand), rng);
      for (const r of candReads) {
        if (distractorTargets.length >= neededDistractors) break;
        if (usedDistractorHira.has(r.hiragana)) continue;
        // Skip ultra-rare 1-char ambiguous distractors if board targets are multi-char, occasionally allow for realism
        usedDistractorHira.add(r.hiragana);
        distractorTargets.push(r);
        break; // max 1 reading per distractor kanji for diversity
      }
    }
  };

  pickFromKanjiList(stageCandidates);
  if (distractorTargets.length < neededDistractors) {
    pickFromKanjiList(fallbackCandidates);
  }

  for (const d of distractorTargets) {
    metaMap[d.hiragana] = d;
  }

  const targetStrings = chosenTargets.map((t) => t.hiragana);
  const allChoices = localShuffle(
    [...targetStrings, ...distractorTargets.map((d) => d.hiragana)],
    rng
  );

  return {
    kanji: params.target,
    variant: targetStrings.length >= 2 ? 'select-all' : 'single',
    promptType: 'hiragana',
    targetMeanings: targetStrings,
    choices: allChoices,
    hiraganaChoiceMeta: metaMap,
  };
}

/**
 * Counts how many kanji in a pool currently have an active Single-Version / Reading-vs-Meaning blindspot.
 */
export function countVersionBlindspots(
  kanjiPool: KanjiEntry[],
  progressMap: Record<string, KanjiProgress>
): {
  totalGaps: number;
  englishOnly: number;
  hiraganaOnly: number;
  partialVersions: number;
  balanced: number;
} {
  let totalGaps = 0;
  let englishOnly = 0;
  let hiraganaOnly = 0;
  let partialVersions = 0;
  let balanced = 0;

  for (const k of kanjiPool) {
    const p = progressMap[k.char];
    if (!p) continue;
    const facet = evaluateKanjiFacetProfile(k, p);
    if (facet.hasVersionGap) totalGaps++;
    if (facet.status === 'english_only') englishOnly++;
    else if (facet.status === 'hiragana_only') hiraganaOnly++;
    else if (facet.status === 'partial_versions') partialVersions++;
    else if (facet.status === 'balanced') balanced++;
  }

  return { totalGaps, englishOnly, hiraganaOnly, partialVersions, balanced };
}

// =============================================================================
// SMART HIRAGANA MEANING, MASKED COMPOUND & PHONETIC DEDUCTION SYSTEM
// Zero distractor garbage — teaches the target kanji's real Japanese versions!
// =============================================================================

const HIRAGANA_ROW_MAP: Array<{ chars: string; rowLabel: string }> = [
  { chars: 'あいうえおぁぃぅぇぉ', rowLabel: 'a-row (あ行, pure vowel)' },
  { chars: 'かきくけこ', rowLabel: 'k-row (か行)' },
  { chars: 'がぎぐげご', rowLabel: 'g-row (が行, voiced)' },
  { chars: 'さしすせそ', rowLabel: 's-row (さ行)' },
  { chars: 'ざじずぜぞ', rowLabel: 'z/j-row (ざ行, voiced)' },
  { chars: 'たちつてとっ', rowLabel: 't/ch-row (た行)' },
  { chars: 'だぢづでど', rowLabel: 'd-row (だ行, voiced)' },
  { chars: 'なにぬねの', rowLabel: 'n-row (な行)' },
  { chars: 'はひふへほ', rowLabel: 'h/f-row (は行)' },
  { chars: 'ばびぶべぼ', rowLabel: 'b-row (ば行, voiced)' },
  { chars: 'ぱぴぷぺぽ', rowLabel: 'p-row (ぱ行)' },
  { chars: 'まみむめも', rowLabel: 'm-row (ま行)' },
  { chars: 'やゆよゃゅょ', rowLabel: 'y-row (や行)' },
  { chars: 'らりるれろ', rowLabel: 'r-row (ら行)' },
  { chars: 'わをん', rowLabel: 'w-row (わ行)' },
];

const VOWEL_ENDING_MAP: Array<{ chars: string; vowel: string }> = [
  { chars: 'あかがさざただなはばぱまやらわゃぁ', vowel: '-a' },
  { chars: 'いきぎしじちぢにひびぴみりぃ', vowel: '-i' },
  { chars: 'うくぐすずつづぬふぶぷむゆるゅぅ', vowel: '-u' },
  { chars: 'えけげせぜてでねへべぺめれぇ', vowel: '-e' },
  { chars: 'おこごそぞとどのほぼぽもよろょぉ', vowel: '-o' },
  { chars: 'ん', vowel: '-n' },
  { chars: 'ー', vowel: 'long vowel' },
];

function classifyKanaRow(ch: string): string {
  for (const row of HIRAGANA_ROW_MAP) {
    if (row.chars.includes(ch)) return row.rowLabel;
  }
  return 'hiragana';
}

function classifyKanaVowel(ch: string): string {
  for (const v of VOWEL_ENDING_MAP) {
    if (v.chars.includes(ch)) return v.vowel;
  }
  return '';
}

/**
 * Strips clunky "(in 昼夜逆転: ...)" parentheticals from a meaning gloss so hints stay crisp & natural.
 */
export function cleanGlossForHint(gloss: string | undefined, fallback: string): string {
  if (!gloss) return fallback;
  const stripped = gloss.replace(/\s*\(in\s+[^)]*\)\s*/gi, '').trim();
  return stripped || fallback;
}

/**
 * Builds a spoiler-safe Masked Compound Sound Bridge (Cloze Phonological Retrieval!).
 * Supports escalating `passIndex` (0 -> primary bridge, 1 -> kanji component breakdown or 2nd distinct word,
 * 2+ -> sharp onset/ending boundary) so repeat buys on the same target NEVER duplicate an earlier hint!
 */
export function buildMaskedCompoundClue(
  kanji: KanjiEntry,
  target: Mode1HiraganaTarget,
  hasLeak?: (text: string) => boolean,
  passIndex = 0
): string {
  const hira = target.hiragana;
  const moraText = `${hira.length}-hiragana`;
  const cleanGloss = cleanGlossForHint(target.meaningGloss, kanji.meaning);
  const firstCh = hira[0] ?? '';
  const lastCh = hira[hira.length - 1] ?? '';
  const rowLabel = classifyKanaRow(firstCh);
  const vowelEnd = classifyKanaVowel(lastCh);

  // Helper to build a cloze-masked compound line from any example word + reading
  const buildClozeFromExample = (exWord: string, exReadRaw: string, exEn: string): string | null => {
    const exRead = normalizeKanaTile(exReadRaw);
    if (!exWord || !exRead || !exEn || exRead === hira) return null;
    const stem = target.annotatedReading ? normalizeKanaTile(readingStem(target.annotatedReading)) : '';
    let masked = '';
    if (exRead.includes(hira)) {
      const idx = exRead.indexOf(hira);
      const before = exRead.slice(0, idx);
      const after = exRead.slice(idx + hira.length);
      masked = `${before ? `${before} + ` : ''}[ ? ]${after ? ` + ${after}` : ''}`;
    } else if (stem.length >= 1 && exRead.includes(stem)) {
      const idx = exRead.indexOf(stem);
      const before = exRead.slice(0, idx);
      const after = exRead.slice(idx + stem.length);
      masked = `${before ? `${before} + ` : ''}[ ? ]${after ? ` + ${after}` : ''}`;
    }
    if (masked) {
      const candidate =
        target.kind === 'on'
          ? `Think of the everyday word 「${exWord}」 ("${exEn}"): it sounds like 「${masked}」. Which ${moraText} compound reading of 「${kanji.char}」 fits the [ ? ] slot?`
          : `Think of 「${exWord}」 ("${exEn}"): 「${masked}」. Which native ${moraText} reading of 「${kanji.char}」 ("${cleanGloss}") belongs in the [ ? ] slot?`;
      if (!hasLeak || !hasLeak(candidate)) return candidate;
    }
    const wordOnly = `Recall the everyday Japanese word 「${exWord}」 ("${exEn}"). Sound out the ${moraText} piece that 「${kanji.char}」 contributes there.`;
    if (!hasLeak || !hasLeak(wordOnly)) return wordOnly;
    return null;
  };

  // Pass 2+: Sharp onset + closing boundary anchor (never prints the full target string!)
  if (passIndex >= 2) {
    if (hira.length >= 4) {
      const onset = hira.slice(0, 2);
      const candidate = `Narrow it by sound boundaries: this ${moraText} answer for "${cleanGloss}" starts with 「${onset}…」 and closes on 「…${lastCh}」.`;
      if (!hasLeak || !hasLeak(candidate)) return candidate;
    }
    if (hira.length >= 2) {
      const endCue = vowelEnd ? ` and finishes on a "${vowelEnd}" sound` : '';
      const candidate = `Focus on its edges: this ${moraText} reading for "${cleanGloss}" opens in the ${rowLabel} with 「${firstCh}…」${endCue}.`;
      if (!hasLeak || !hasLeak(candidate)) return candidate;
    }
    return `Pin it down: a single-mora sound in the ${rowLabel}${vowelEnd ? ` ("${vowelEnd}" vowel)` : ''} used for "${cleanGloss}".`;
  }

  // Pass 1: Deeper angle — split compound word into individual kanji meanings, OR pull a 2nd distinct example word!
  if (passIndex === 1) {
    if (target.kind === 'word' && target.nativeWord) {
      const kanjiChars = Array.from(target.nativeWord).filter((c) => /[\u4e00-\u9faf]/.test(c));
      if (kanjiChars.length >= 2) {
        const pieces = kanjiChars.map((ch) => {
          const info = ch === kanji.char ? kanji : getKanjiByChar(ch);
          return info ? `「${ch}」 ("${info.meaning}")` : `「${ch}」`;
        });
        const onsetCue =
          hira.length >= 4 ? ` opening with 「${firstCh}…」 (${rowLabel})` : ` opening in the ${rowLabel}`;
        const splitLine = `Split 「${target.nativeWord}」 into its kanji pieces: ${pieces.join(' + ')}. Blend their spoken readings into one ${moraText} word${onsetCue}.`;
        if (!hasLeak || !hasLeak(splitLine)) return splitLine;
      }
      const endCue = vowelEnd ? ` and closes on a "${vowelEnd}" sound` : '';
      const wordAnchor = `Sound out 「${target.nativeWord}」 ("${cleanGloss}") aloud: ${moraText}, opening in the ${rowLabel}${endCue}.`;
      if (!hasLeak || !hasLeak(wordAnchor)) return wordAnchor;
    }

    // Try a SECOND distinct example word from kanji.examples or lexicon that wasn't used on Pass 0!
    const lexEntries = getLexiconForKanji(kanji.char);
    const altPool: Array<{ word: string; reading: string; english: string }> = [
      ...kanji.examples.map((e) => ({ word: e.word, reading: e.reading, english: e.english })),
      ...lexEntries.map((e) => ({ word: e.word, reading: e.reading, english: e.meaning })),
    ];
    for (const alt of altPool) {
      if (alt.word === target.exampleWord) continue;
      const altRead = normalizeKanaTile(alt.reading);
      const stem = target.annotatedReading ? normalizeKanaTile(readingStem(target.annotatedReading)) : '';
      const matchesTarget =
        altRead.includes(hira) || (stem.length >= 1 && altRead.includes(stem));
      if (!matchesTarget) continue;
      const altClue = buildClozeFromExample(alt.word, alt.reading, alt.english);
      if (altClue) return altClue;
    }

    // Fallback Pass 1 when only 1 example word exists: distinct usage + phonetic anchor
    const endCue = vowelEnd ? ` and ends on a "${vowelEnd}" sound` : '';
    const roleDesc =
      target.kind === 'kun'
        ? 'standalone native Japanese reading'
        : target.kind === 'on'
          ? 'Sino-Japanese compound reading'
          : 'full vocabulary word';
    return `Say the ${roleDesc} for "${cleanGloss}" aloud: ${moraText}, starting in the ${rowLabel}${endCue}.`;
  }

  // Pass 0: Primary Word Bridge
  if (target.kind === 'word') {
    const wordNote = target.nativeWord ? ` written 「${target.nativeWord}」` : '';
    return `Look for the ${moraText} Japanese word${wordNote} meaning "${cleanGloss}", built around 「${kanji.char}」 ("${kanji.meaning}").`;
  }

  if (target.exampleWord && target.exampleReading && target.exampleEnglish) {
    const primaryCloze = buildClozeFromExample(
      target.exampleWord,
      target.exampleReading,
      target.exampleEnglish
    );
    if (primaryCloze) return primaryCloze;
  }

  if (target.kind === 'kun') {
    return `Say the standalone native Japanese word for "${cleanGloss}" quietly to yourself (${moraText}).`;
  }
  return `Think of how 「${kanji.char}」 ("${kanji.meaning}") sounds inside a 2-kanji Japanese compound (${moraText}).`;
}

/**
 * Builds a 100% spoiler-safe Phonetic Sound Shape clue (First-Mora / Row + Ending + Length)
 * with escalating `passIndex` (0 -> row + ending, 1 -> tighter boundary onset/end, 2+ -> phonetic texture)
 * so repeat buys NEVER duplicate an earlier Sound Shape card!
 */
export function buildPhoneticShapeClue(
  kanji: KanjiEntry,
  target: Mode1HiraganaTarget,
  hasLeak?: (text: string) => boolean,
  passIndex = 0
): string {
  const hira = target.hiragana;
  const len = hira.length;
  const firstCh = hira[0] ?? '';
  const lastCh = hira[len - 1] ?? '';
  const rowLabel = classifyKanaRow(firstCh);
  const vowelEnd = classifyKanaVowel(lastCh);
  const cleanGloss = cleanGlossForHint(target.meaningGloss, kanji.meaning);
  const kindDesc =
    target.kind === 'kun'
      ? "native kun'yomi"
      : target.kind === 'on'
        ? "compound on'yomi"
        : 'Japanese vocabulary word';

  const hasSmallGlide = /[ゃゅょ]/.test(hira);
  const hasDoubleConsonant = hira.includes('っ');
  const hasVoiced = /[がぎぐげござじずぜぞだぢづでどばびぶべぼ]/.test(hira);
  const hasSemiVoiced = /[ぱぴぷぺぽ]/.test(hira);
  const hasNasalN = hira.includes('ん');

  // Pass 2+: Phonetic texture profile (glide / dakuten / sokuon / nasal markers)
  if (passIndex >= 2) {
    const traits: string[] = [];
    if (hasSmallGlide) traits.push('contains a blended glide (ゃ/ゅ/ょ)');
    if (hasDoubleConsonant) traits.push('includes a crisp small pause (っ)');
    if (hasVoiced) traits.push('uses at least one voiced dakuten sound (゛)');
    if (hasSemiVoiced) traits.push('uses a p-row handakuten sound (゜)');
    if (hasNasalN) traits.push('carries a nasal 「ん」');
    if (traits.length === 0) traits.push('uses clean, unvoiced plain kana with no dakuten or small glides');
    const candidate = `Sound texture for "${cleanGloss}" (${len} hiragana): ${traits.join(', ')}.`;
    if (!hasLeak || !hasLeak(candidate)) return candidate;
  }

  // Pass 1: Tighter boundary anchor (onset + closing mora without revealing middle!)
  if (passIndex === 1) {
    if (len >= 4) {
      const onset = hira.slice(0, 2);
      const candidate = `Tighter outline for "${cleanGloss}" (${len} hiragana): begins with 「${onset}…」 and lands on 「…${lastCh}」.`;
      if (!hasLeak || !hasLeak(candidate)) return candidate;
    } else if (len === 3) {
      const candidate = `Tighter outline for "${cleanGloss}" (3 hiragana): opens on 「${firstCh}…」 and finishes with 「…${lastCh}」.`;
      if (!hasLeak || !hasLeak(candidate)) return candidate;
    } else if (len === 2) {
      const voiceNote = hasVoiced ? 'with a voiced sound' : 'with unvoiced sounds';
      const candidate = `Tighter outline for "${cleanGloss}" (2 hiragana): starts with 「${firstCh}…」 ${voiceNote} and ends on a "${vowelEnd || 'clean'}" vowel.`;
      if (!hasLeak || !hasLeak(candidate)) return candidate;
    } else {
      const voiceNote = hasVoiced ? 'voiced (dakuten)' : 'unvoiced';
      return `Tighter outline for "${cleanGloss}" (1 hiragana): ${voiceNote} character in the ${rowLabel}.`;
    }
  }

  // Pass 0: Primary Sound Shape
  let shape = '';
  if (len >= 3) {
    const isVerbEnd =
      target.kind === 'kun' &&
      Boolean(target.annotatedReading?.includes('.')) &&
      /[うくぐすつぬぶむる]$/.test(lastCh);
    const isAdjEnd =
      target.kind === 'kun' && Boolean(target.annotatedReading?.includes('.')) && lastCh === 'い';
    const isLongVowel = lastCh === 'う' || lastCh === 'ー';
    const endCue = isVerbEnd
      ? `and closes like a dictionary verb in 「…${lastCh}」`
      : isAdjEnd
        ? 'and ends with an i-adjective 「…い」'
        : isLongVowel
          ? 'and stretches into a long vowel ending'
          : vowelEnd
            ? `and ends on an "${vowelEnd}" sound`
            : '';
    shape = `${len} hiragana (${kindDesc} for "${cleanGloss}"): starts with 「${firstCh}…」 (${rowLabel}) ${endCue}.`.replace(
      /\s+\./g,
      '.'
    );
  } else if (len === 2) {
    const endCue = vowelEnd ? ` and finishes on an "${vowelEnd}" sound` : '';
    shape = `2 hiragana (${kindDesc} for "${cleanGloss}"): opens in the ${rowLabel}${endCue}.`;
  } else {
    const vowelNote = vowelEnd ? ` with an "${vowelEnd}" vowel` : '';
    shape = `1 single hiragana character (${kindDesc} for "${cleanGloss}"): sits in the ${rowLabel}${vowelNote}.`;
  }

  if (hasLeak && hasLeak(shape)) {
    return `${len} hiragana (${kindDesc} for "${cleanGloss}"): opens in the ${rowLabel}.`;
  }
  return shape;
}

export type TargetFormCategory =
  | 'multi_kanji_compound'
  | 'mixed_compound_word'
  | 'standalone_kun_reading'
  | 'compound_on_reading';

export type TargetCommonalityTier =
  | 'everyday_common'
  | 'standard_situational'
  | 'less_common_narrow';

export interface KanjiTargetUsageProfile {
  target: string;
  formCategory: TargetFormCategory;
  /** Human-readable form label (e.g., "2-kanji compound noun", "standalone non-compound verb", "bound compound reading (on'yomi)") */
  formSummary: string;
  commonalityTier: TargetCommonalityTier;
  commonalityScore: number;
  /** Plain-language frequency summary (e.g., "very common in everyday speech", "less common than the primary reading") */
  commonalityLabel: string;
  /** Grammatical classification (e.g., "Noun (place / district)", "Verb (action)", "Adjective (quality)") */
  wordClassLabel: string;
  /** Number of verified lexicon words for this kanji using this reading/sense */
  matchingCompoundCount: number;
  /** Partner kanji context for compound words (e.g., `pairs 「町」 with 「下」 ("below / lower")`) */
  partnerBreakdown?: string;
  /** What an average Japanese speaker actually uses this side of the kanji for */
  averageSpeakerNote: string;
  /** Comparison against already-locked tile(s) when present */
  relativeToLockedNote?: string;
}

const PLACE_GLOSS_RE =
  /\b(town|downtown|city|district|street|road|station|village|ward|block|quarter|park|shop|store|room|hall|house|building|school|market|bridge|port|harbor|bay|island|mountain|river|valley|forest|field|garden|shrine|temple|gate|exit|entrance|neighborhood|area|zone|region|capital|prefecture)\b/i;
const PERSON_GLOSS_RE =
  /\b(person|people|man|woman|child|friend|teacher|student|doctor|worker|chief|leader|king|master|guest|customer|clerk|neighbor|family|parent|mother|father|brother|sister|citizen|resident|speaker|author|player|member)\b/i;
const TIME_GLOSS_RE =
  /\b(time|hour|day|night|morning|evening|week|month|year|season|spring|summer|autumn|winter|century|era|moment|future|past|today|tomorrow|yesterday|schedule|period)\b/i;

function refineWordClassLabel(
  meaningGloss: string,
  kanji: KanjiEntry,
  kind?: HiraganaTargetKind,
  annotatedReading?: string
): string {
  const pos = classifyMeaningPos(meaningGloss, kanji);
  if (kind === 'kun' && annotatedReading?.includes('.')) {
    const clean = normalizeKanaTile(annotatedReading);
    if (clean.endsWith('い')) return 'i-Adjective · quality / state';
    if (/[うくぐすつぬぶむる]$/.test(clean)) return 'Action Verb · standalone Japanese';
  }
  if (pos === 'Noun') {
    if (PLACE_GLOSS_RE.test(meaningGloss)) return 'Noun · place / area';
    if (PERSON_GLOSS_RE.test(meaningGloss)) return 'Noun · person / role';
    if (TIME_GLOSS_RE.test(meaningGloss)) return 'Noun · time / span';
    return 'Noun · concrete term';
  }
  return POS_TAG_META[pos].shortLabel.replace(' (', ' · ').replace(/\)$/, '');
}

function describeDomainContext(domain?: LexiconEntry['domain'], category?: string): string {
  switch (domain) {
    case 'daily':
      return 'everyday conversation, neighborhood signs, and daily routines';
    case 'anime':
      return 'spoken dialogue, stories, and modern casual conversation';
    case 'shinto':
      return 'traditional Japanese culture, shrines, history, and formal literature';
    default: {
      const cat = (category || 'daily Japanese').toLowerCase();
      return `${cat} contexts and standard spoken Japanese`;
    }
  }
}

function scoreHiraganaTargetCommonality(
  kanji: KanjiEntry,
  target: Mode1HiraganaTarget,
  lexicon: LexiconEntry[]
): {
  score: number;
  tier: TargetCommonalityTier;
  matchedLex?: LexiconEntry;
  compoundCount: number;
} {
  const hira = target.hiragana;
  const stem = target.annotatedReading ? normalizeKanaTile(readingStem(target.annotatedReading)) : '';

  const matchedLex =
    (target.nativeWord
      ? lexicon.find((w) => w.word === target.nativeWord)
      : undefined) ??
    lexicon.find((w) => normalizeKanaTile(w.reading) === hira);

  const matchingCompounds = lexicon.filter((w) => {
    if (w.word.length < 2) return false;
    const wRead = normalizeKanaTile(w.reading);
    return wRead === hira || wRead.includes(hira) || (stem.length >= 2 && wRead.includes(stem));
  });

  const inCuratedExamples = kanji.examples.some(
    (ex) =>
      normalizeKanaTile(ex.reading) === hira ||
      (target.nativeWord && ex.word === target.nativeWord) ||
      normalizeKanaTile(ex.targetPronunciation) === hira
  );

  let score = 46;
  if (inCuratedExamples) score += 26;
  if (matchedLex?.domain === 'daily') score += 22;
  else if (matchedLex?.domain === 'anime') score += 14;
  else if (matchedLex?.domain === 'shinto') score += 6;

  if (target.kind === 'kun') {
    const kunIdx = kanji.kun.findIndex((k) => normalizeKanaTile(k) === hira);
    if (kunIdx === 0) score += 24;
    else if (kunIdx === 1) score += 8;
    else if (kunIdx >= 2) score -= 12;
  } else if (target.kind === 'on') {
    const onIdx = kanji.on.findIndex((o) => normalizeKanaTile(o) === hira);
    if (onIdx === 0) score += 18;
    else if (onIdx >= 2) score -= 10;
    if (matchingCompounds.length >= 5) score += 16;
    else if (matchingCompounds.length >= 2) score += 8;
    else if (matchingCompounds.length === 0) score -= 14;
  } else if (target.kind === 'word') {
    const nativeLen = target.nativeWord?.length ?? 2;
    if (nativeLen === 2) score += 14;
    else if (nativeLen >= 4) score -= 8;
    if (kanji.freqRank <= 600) score += 10;
  }

  if (kanji.jlpt === 'N5' || kanji.jlpt === 'N4') score += 6;
  else if (kanji.jlpt === 'N1') score -= 8;

  score = Math.max(10, Math.min(100, score));
  const tier: TargetCommonalityTier =
    score >= 74
      ? 'everyday_common'
      : score >= 52
        ? 'standard_situational'
        : 'less_common_narrow';

  return { score, tier, matchedLex, compoundCount: matchingCompounds.length };
}

function buildPartnerKanjiBreakdown(
  nativeWord: string,
  targetKanji: KanjiEntry,
  hasLeak?: (text: string) => boolean
): string | undefined {
  const otherKanji = Array.from(nativeWord).filter(
    (ch) => ch !== targetKanji.char && /[\u4e00-\u9faf\u3400-\u4dbf]/.test(ch)
  );
  if (otherKanji.length === 0) return undefined;

  const partnerNotes: string[] = [];
  for (const ch of otherKanji.slice(0, 2)) {
    const info = getKanjiByChar(ch);
    if (info) {
      const piece = `「${ch}」 ("${info.meaning}")`;
      if (!hasLeak || !hasLeak(piece)) {
        partnerNotes.push(piece);
      }
    }
  }
  if (partnerNotes.length === 0) return undefined;
  return `pairs 「${targetKanji.char}」 with ${partnerNotes.join(' + ')}`;
}

/**
 * Produces a rich, learner-first usage & classification profile for any Hiragana board target
 * (compound vs. non-compound, commonality vs. locked answer, POS, and average Japanese speaker usage).
 */
export function analyzeHiraganaTargetUsage(params: {
  kanji: KanjiEntry;
  target: Mode1HiraganaTarget;
  lockedTargets?: string[];
  metaMap?: Record<string, Mode1HiraganaTarget>;
  hasLeak?: (text: string) => boolean;
}): KanjiTargetUsageProfile {
  const { kanji, target, lockedTargets = [], metaMap = {}, hasLeak } = params;
  const lexicon = getLexiconForKanji(kanji.char);
  const cleanGloss = cleanGlossForHint(target.meaningGloss, kanji.meaning);
  const wordClassLabel = refineWordClassLabel(
    cleanGloss,
    kanji,
    target.kind,
    target.annotatedReading
  );
  const { score, tier, matchedLex, compoundCount } = scoreHiraganaTargetCommonality(
    kanji,
    target,
    lexicon
  );

  let formCategory: TargetFormCategory = 'standalone_kun_reading';
  let formSummary = 'standalone non-compound reading';
  let partnerBreakdown: string | undefined;

  if (target.kind === 'word') {
    const native = target.nativeWord ?? '';
    const kanjiCount = Array.from(native).filter((c) => /[\u4e00-\u9faf\u3400-\u4dbf]/.test(c)).length;
    if (kanjiCount >= 2 && kanjiCount === native.length) {
      formCategory = 'multi_kanji_compound';
      formSummary = `${kanjiCount}-kanji compound word (熟語)`;
    } else {
      formCategory = 'mixed_compound_word';
      formSummary = 'compound Japanese word';
    }
    if (native) {
      partnerBreakdown = buildPartnerKanjiBreakdown(native, kanji, hasLeak);
    }
  } else if (target.kind === 'on') {
    formCategory = 'compound_on_reading';
    formSummary = "compound reading (on'yomi, normally paired inside compounds rather than spoken alone)";
  } else {
    formCategory = 'standalone_kun_reading';
    const isOkuri = Boolean(target.annotatedReading?.includes('.'));
    formSummary = isOkuri
      ? "non-compound native reading (kun'yomi word with okurigana)"
      : "standalone non-compound native reading (kun'yomi)";
  }

  const commonalityLabel =
    tier === 'everyday_common'
      ? 'very common in everyday Japanese'
      : tier === 'standard_situational'
        ? 'familiar standard Japanese used in specific contexts'
        : 'less common and narrower in daily speech than the core reading';

  const domainCtx = describeDomainContext(matchedLex?.domain, kanji.category);
  let averageSpeakerNote = '';
  if (formCategory === 'multi_kanji_compound' || formCategory === 'mixed_compound_word') {
    averageSpeakerNote =
      tier === 'everyday_common'
        ? `An average Japanese speaker recognizes and uses this compound immediately in ${domainCtx} when talking about "${cleanGloss}".`
        : tier === 'standard_situational'
          ? `An average Japanese speaker knows this compound well and reaches for it in ${domainCtx} specifically to express "${cleanGloss}".`
          : `An average Japanese speaker understands this compound, though it appears more selectively in ${domainCtx} for "${cleanGloss}".`;
  } else if (formCategory === 'compound_on_reading') {
    const countPhrase =
      compoundCount >= 4
        ? `across ${compoundCount} compounds`
        : compoundCount >= 1
          ? `inside a smaller set of compounds`
          : 'in specialized compounds';
    const exSafe =
      target.exampleWord &&
      target.exampleEnglish &&
      (!hasLeak || !hasLeak(`「${target.exampleWord}」 ("${target.exampleEnglish}")`))
        ? ` such as 「${target.exampleWord}」 ("${target.exampleEnglish}")`
        : '';
    averageSpeakerNote =
      tier === 'everyday_common'
        ? `Instead of saying it alone, an average Japanese speaker uses this side of 「${kanji.char}」 ${countPhrase}${exSafe} whenever building compact two-kanji words.`
        : `An average Japanese speaker rarely says this reading standalone; it surfaces ${countPhrase}${exSafe} mostly in more formal or specific compound vocabulary.`;
  } else {
    averageSpeakerNote =
      tier === 'everyday_common'
        ? `This is the direct everyday native word an average Japanese speaker says aloud in ${domainCtx} for "${cleanGloss}".`
        : tier === 'standard_situational'
          ? `An average Japanese speaker uses this standalone native reading for "${cleanGloss}" in ${domainCtx}, rather than inside Sino-Japanese compounds.`
          : `This is a less-used non-compound native reading; an average Japanese speaker uses it only in narrower expressions for "${cleanGloss}", reaching for compounds more often.`;
  }

  let relativeToLockedNote: string | undefined;
  if (lockedTargets.length > 0) {
    const lockedFirst = lockedTargets[0];
    const lockedMeta = metaMap[lockedFirst];
    if (lockedMeta) {
      const lockedScore = scoreHiraganaTargetCommonality(kanji, lockedMeta, lexicon).score;
      const lockedIsCompound = lockedMeta.kind === 'word' || lockedMeta.kind === 'on';
      const targetIsCompound = target.kind === 'word' || target.kind === 'on';
      const delta = score - lockedScore;

      if (lockedIsCompound && !targetIsCompound) {
        relativeToLockedNote =
          delta >= -8
            ? `Unlike the compound 「${lockedFirst}」 you locked, this remaining answer is a standalone non-compound reading.`
            : `Unlike 「${lockedFirst}」, this remaining answer is a less commonly used non-compound native reading.`;
      } else if (!lockedIsCompound && targetIsCompound) {
        relativeToLockedNote =
          delta >= -5
            ? `Unlike the standalone reading 「${lockedFirst}」 you locked, this remaining one comes from compounds and is widely heard in daily Japanese.`
            : `Unlike the everyday standalone 「${lockedFirst}」 you locked, this remaining compound side is used more selectively.`;
      } else if (delta >= 8) {
        relativeToLockedNote = `Compared with 「${lockedFirst}」, this remaining one is actually even more common in everyday speech.`;
      } else if (delta <= -10) {
        relativeToLockedNote = `Compared with 「${lockedFirst}」, this remaining one is less frequently used in casual talk.`;
      } else {
        relativeToLockedNote = `It sits at roughly the same everyday familiarity level as 「${lockedFirst}」, covering a different angle of 「${kanji.char}」.`;
      }
    }
  }

  return {
    target: target.hiragana,
    formCategory,
    formSummary,
    commonalityTier: tier,
    commonalityScore: score,
    commonalityLabel,
    wordClassLabel,
    matchingCompoundCount: compoundCount,
    partnerBreakdown,
    averageSpeakerNote,
    relativeToLockedNote,
  };
}

/**
 * Produces a spoiler-safe usage & classification profile for a remaining ENGLISH meaning
 * on Mode 1 English boards (teaches compound vs. standalone reading, commonality vs. locked sense,
 * POS classification, and what an average Japanese speaker uses that side of the kanji for).
 */
export function buildEnglishRemainingUsageNote(params: {
  kanji: KanjiEntry;
  focusMeaning: string;
  lockedMeanings?: string[];
  hasLeak?: (text: string) => boolean;
}): {
  wordClassLabel: string;
  formSummary: string;
  commonalityLabel: string;
  summarySentence: string;
} {
  const { kanji, focusMeaning, lockedMeanings = [], hasLeak } = params;
  const lexicon = getLexiconForKanji(kanji.char);
  const wordClassLabel = refineWordClassLabel(focusMeaning, kanji);
  const lowerFocus = focusMeaning.toLowerCase().trim();
  const focusWords = lowerFocus.split(/[^a-z]+/).filter((w) => w.length >= 3);

  const matchingExamples = kanji.examples.filter((ex) =>
    focusWords.some((tok) => ex.english.toLowerCase().includes(tok))
  );
  const matchingLex = lexicon.filter((w) =>
    focusWords.some((tok) => w.meaning.toLowerCase().includes(tok))
  );

  const hasCompoundEvidence =
    matchingExamples.some((ex) => ex.word.length >= 2) ||
    matchingLex.some((w) => w.word.length >= 2);
  const hasStandaloneEvidence =
    matchingLex.some((w) => w.word === kanji.char || (w.word.includes(kanji.char) && /^[\u4e00-\u9faf][ぁ-ん]+$/.test(w.word))) ||
    kanji.kun.length > 0;

  const isPrimaryMeaning =
    kanji.meaning.toLowerCase().trim() === lowerFocus ||
    kanji.allMeanings[0]?.toLowerCase().trim() === lowerFocus;

  const dailyMatches = matchingLex.filter((w) => w.domain === 'daily').length;
  const totalMatches = matchingLex.length + matchingExamples.length;

  let formSummary = 'both standalone words and compounds';
  if (hasCompoundEvidence && (!hasStandaloneEvidence || !isPrimaryMeaning)) {
    formSummary = 'compound words (熟語) more than standalone speech';
  } else if (hasStandaloneEvidence && !hasCompoundEvidence) {
    formSummary = 'standalone non-compound native words';
  }

  let commonalityLabel = 'common in everyday Japanese';
  if (isPrimaryMeaning || dailyMatches >= 2 || totalMatches >= 4) {
    commonalityLabel = 'very common in everyday Japanese';
  } else if (totalMatches >= 1) {
    commonalityLabel = 'familiar in standard compounds, though narrower than the core sense';
  } else {
    commonalityLabel = 'a secondary / less common side of this kanji compared with its main everyday sense';
  }

  const lockedCompare =
    lockedMeanings.length > 0
      ? isPrimaryMeaning
        ? `Compared with "${lockedMeanings[0]}", this is actually the main everyday side of 「${kanji.char}」.`
        : totalMatches >= 2
          ? `Compared with "${lockedMeanings[0]}", an average Japanese speaker still meets this sense regularly inside ${formSummary}.`
          : `Compared with "${lockedMeanings[0]}", this is a less-used side of 「${kanji.char}」 that appears mainly in ${formSummary}.`
      : `An average Japanese speaker uses this side of 「${kanji.char}」 mainly through ${formSummary}.`;

  const domainCtx = describeDomainContext(matchingLex[0]?.domain, kanji.category);
  const rawSummary = `Classification: ${wordClassLabel} (${commonalityLabel}). ${lockedCompare} In daily life, native speakers reach for this side in ${domainCtx}.`;
  const safeSummary =
    hasLeak && hasLeak(rawSummary)
      ? `Classification: ${wordClassLabel} (${commonalityLabel}). Native speakers encounter this side of 「${kanji.char}」 mostly through ${formSummary}.`
      : rawSummary;

  return {
    wordClassLabel,
    formSummary,
    commonalityLabel,
    summarySentence: safeSummary,
  };
}

/**
 * Builds a comprehensive, human-centered Broad Understanding Hook for a Hiragana board:
 * explains what the kanji means overall, acknowledges what version(s) the user already knows/locked,
 * and teaches compound vs. non-compound status, commonality vs. locked tile, word class (POS),
 * and what an average Japanese speaker actually uses each remaining version for!
 * Supports `passIndex >= 1` for a distinct length/row/register breakdown so repeat clicks never copy Pass 0!
 */
export function buildBroadHiraganaHook(params: {
  kanji: KanjiEntry;
  facet: KanjiFacetProfile;
  lockedTargets: string[];
  remainingTargets: string[];
  metaMap: Record<string, Mode1HiraganaTarget>;
  hasLeak?: (text: string) => boolean;
  passIndex?: number;
}): string {
  const { kanji, facet, lockedTargets, remainingTargets, metaMap, hasLeak, passIndex = 0 } = params;
  // Deduplicate redundant compound glosses like ["heart", "spirit", "heart / spirit"] -> "heart, spirit"
  const dedupedMeanings: string[] = [];
  const seenTokens = new Set<string>();
  for (const raw of kanji.allMeanings) {
    const clean = raw.trim();
    if (!clean) continue;
    const parts = clean
      .toLowerCase()
      .split(/\s*\/\s*/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length > 0 && parts.every((p) => seenTokens.has(p))) continue;
    for (const p of parts) seenTokens.add(p);
    dedupedMeanings.push(clean);
    if (dedupedMeanings.length >= 3) break;
  }
  const meaningsPreview = dedupedMeanings.join(', ') || kanji.meaning;

  if (passIndex >= 1) {
    const breakdowns = remainingTargets.slice(0, 3).map((t, idx) => {
      const m = metaMap[t];
      const profile = m
        ? analyzeHiraganaTargetUsage({ kanji, target: m, lockedTargets, metaMap, hasLeak })
        : null;
      const rowLabel = classifyKanaRow(t[0] ?? '');
      const slot = remainingTargets.length > 1 ? `Target #${idx + 1}: ` : '';
      const formTag = profile ? `${profile.formSummary} · ${profile.wordClassLabel}` : `${t.length} hiragana`;
      const partnerPart = profile?.partnerBreakdown ? ` (${profile.partnerBreakdown})` : '';
      return `${slot}${t.length} hiragana · ${formTag}${partnerPart} · opens in ${rowLabel}`;
    });
    const combined = `Reading anatomy for 「${kanji.char}」 (${meaningsPreview}): ${breakdowns.join('; ')}.`;
    if (!hasLeak || !hasLeak(combined)) return combined;
  }

  const parts: string[] = [];

  if (lockedTargets.length > 0) {
    const lockedLabels = lockedTargets.map((t) => {
      const m = metaMap[t];
      const g = cleanGlossForHint(m?.meaningGloss, kanji.meaning);
      return `「${t}」 ("${g}")`;
    });
    parts.push(`You already locked ${lockedLabels.join(' and ')} for 「${kanji.char}」 (${meaningsPreview}).`);
  } else if (facet.knownMeanings.length > 0 && facet.knownReadings.length === 0) {
    parts.push(
      `You already know 「${kanji.char}」 means "${facet.knownMeanings[0]}" in English; now connect it to its spoken Japanese version${remainingTargets.length === 1 ? '' : 's'}.`
    );
  } else {
    parts.push(`「${kanji.char}」 carries the meaning: ${meaningsPreview}.`);
  }

  const describeRichTarget = (t: string, compact: boolean): string => {
    const m = metaMap[t];
    const g = cleanGlossForHint(m?.meaningGloss, kanji.meaning);
    const len = t.length;
    if (!m) return `a ${len}-hiragana reading tied to "${kanji.meaning}"`;

    const profile = analyzeHiraganaTargetUsage({
      kanji,
      target: m,
      lockedTargets,
      metaMap,
      hasLeak,
    });

    if (compact) {
      const partnerPart = profile.partnerBreakdown ? `, ${profile.partnerBreakdown}` : '';
      return `${profile.formSummary} (${profile.wordClassLabel}, ${profile.commonalityLabel}, ${len} hiragana) for "${g}"${partnerPart}`;
    }

    const segments: string[] = [];
    const partnerPart = profile.partnerBreakdown ? ` that ${profile.partnerBreakdown}` : '';
    const senseClause =
      profile.formCategory === 'compound_on_reading'
        ? `carrying the core sense "${g}"`
        : `meaning "${g}"`;
    segments.push(
      `The remaining tile is a ${profile.formSummary}${partnerPart} (${profile.wordClassLabel}; ${len} hiragana) ${senseClause}.`
    );
    if (profile.relativeToLockedNote) {
      segments.push(profile.relativeToLockedNote);
    } else {
      segments.push(`Usage frequency: ${profile.commonalityLabel}.`);
    }
    segments.push(profile.averageSpeakerNote);
    return segments.join(' ');
  };

  if (remainingTargets.length === 1) {
    parts.push(describeRichTarget(remainingTargets[0], false));
  } else if (remainingTargets.length >= 2) {
    const described = remainingTargets
      .slice(0, 3)
      .map((t, idx) => `Missing #${idx + 1}: ${describeRichTarget(t, true)}`);
    parts.push(`Still open on this board: ${described.join('; ')}.`);
    const firstMeta = metaMap[remainingTargets[0]];
    if (firstMeta) {
      const firstProfile = analyzeHiraganaTargetUsage({
        kanji,
        target: firstMeta,
        lockedTargets,
        metaMap,
        hasLeak,
      });
      parts.push(firstProfile.averageSpeakerNote);
    }
  }

  const combined = parts.join(' ');
  if (hasLeak && hasLeak(combined)) {
    return `「${kanji.char}」 expresses "${meaningsPreview}". Look for the Japanese reading that fits how you say "${kanji.meaning}" aloud.`;
  }
  return combined;
}

