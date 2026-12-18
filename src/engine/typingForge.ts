import { getLexiconForKanji } from '../data/lexiconIndex';
import { KanjiEntry, KanjiProgress, LexiconEntry } from '../types/kanji';
import {
  cleanReading,
  containsKanji,
  containsLatin,
  isPureKana,
  kanaToRomaji,
  katakanaToHiragana,
  levenshteinDistance,
  readingStem,
  romajiToHiragana,
  stripRomajiMacrons,
} from '../utils/japanese';
import { getMode1Average } from './scoring';

export const FORGE_MAX_READINGS = 2;
export const FORGE_MAX_WORDS = 2;

export type ForgeScriptTier = 'kanji_native' | 'kana_native' | 'romaji_exact' | 'fuzzy_close';

export interface ForgePredictionInput {
  kanji: KanjiEntry;
  progress?: KanjiProgress;
  wrongAttempts: number;
  hintsUsed: number;
  usedIDontKnow: boolean;
  skipped: boolean;
  roundCounter: number;
  triggersInThisRound: number;
  cardIndexInRound: number;
  totalCardsInRound: number;
  nowMs?: number;
}

export interface ForgePredictionResult {
  shouldTrigger: boolean;
  readinessScore: number;
  reason: string;
}

/**
 * Predictive algorithm deciding whether the Golden Typing Bar ("Active Recall Forge")
 * should activate after a Mode 1 card.
 *
 * Rules:
 * 1. ONLY triggers on zero-hint, first-guess correct solves.
 * 2. Caps at 2–4 events per round (never tedious, never spammy).
 * 3. Enforces per-kanji anti-farming cooldown (min 2 rounds & 3 min gap).
 * 4. Scores learner readiness based on kanji familiarity, accuracy, and undiscovered
 *    lexical potential so players see the glittering golden bar precisely when they
 *    are likely to produce readings or real Japanese words.
 */
export function predictGoldenForgeTrigger(input: ForgePredictionInput): ForgePredictionResult {
  const now = input.nowMs ?? Date.now();

  // Strict Gate 1: Zero hints, first guess right, not skipped
  if (input.skipped || input.wrongAttempts > 0 || input.hintsUsed > 0 || input.usedIDontKnow) {
    return { shouldTrigger: false, readinessScore: 0, reason: 'Requires zero-hint first-guess solve' };
  }

  // Strict Gate 2: Per-round pacing budget (target 2-4 per 10-card round)
  const maxPerRound = Math.min(4, Math.max(2, Math.round(input.totalCardsInRound * 0.36)));
  if (input.triggersInThisRound >= maxPerRound) {
    return { shouldTrigger: false, readinessScore: 0, reason: 'Round Forge quota reached' };
  }

  // Strict Gate 3: Anti-farming per-kanji cooldown
  const p = input.progress;
  if (p && p.forgeTriggerCount > 0) {
    const roundsSinceLast = input.roundCounter - p.lastForgeRound;
    const msSinceLast = now - p.lastForgeAt;
    if (roundsSinceLast < 2 && msSinceLast < 180_000) {
      return { shouldTrigger: false, readinessScore: 0, reason: 'Anti-farming kanji cooldown active' };
    }
  }

  // Ensure the kanji has valid readings or cross-indexed words
  const lexiconWords = getLexiconForKanji(input.kanji.char);
  const validReadings = getAcceptedKanjiReadings(input.kanji);
  if (lexiconWords.length === 0 && validReadings.length === 0) {
    return { shouldTrigger: false, readinessScore: 0, reason: 'No lexicon targets available' };
  }

  // Compute Readiness Score (0..100)
  let readiness = 24;
  if (p) {
    const avg = getMode1Average(p);
    if (p.correctCount >= 1) readiness += 18;
    if (p.correctCount >= 2) readiness += 16;
    if (p.streak >= 2) readiness += 12;
    if (avg >= 82) readiness += 12;
    if (p.mode2Correct >= 1) readiness += 10;

    // Novelty bias: prefer kanji that still have undiscovered words/readings
    const untypedWords = lexiconWords.filter((w) => !p.typedWordIds.includes(w.id)).length;
    const untypedReadings = validReadings.filter((r) => !p.typedReadings.includes(r)).length;
    if (untypedWords >= 2) readiness += 12;
    else if (untypedWords === 0 && untypedReadings === 0) readiness -= 28; // heavily discourage farming maxed kanji
  } else {
    // Familiar high-frequency Stage 1/2 kanji can still invite an early Forge moment
    if (input.kanji.stage === 1 && input.kanji.freqRank <= 120) readiness += 28;
    else if (input.kanji.stage === 1) readiness += 18;
    else if (input.kanji.stage === 2) readiness += 12;
  }

  // Gentle pacing curve: keep 2-4 triggers smoothly spaced across the round
  const cardsRemaining = Math.max(1, input.totalCardsInRound - input.cardIndexInRound);
  const minTarget = Math.min(2, input.totalCardsInRound);
  const neededForMin = Math.max(0, minTarget - input.triggersInThisRound);
  if (neededForMin > 0 && cardsRemaining <= neededForMin + 2) {
    readiness += 26;
  }

  // Spread triggers slightly so they don't always clump on cards 0 and 1 back-to-back
  const deterministicJitter = ((input.kanji.id * 17 + input.roundCounter * 31 + input.cardIndexInRound * 13) % 19) - 9;
  const finalScore = Math.max(0, Math.min(100, Math.round(readiness + deterministicJitter)));

  // Threshold scales up slightly after 2 triggers so 3rd/4th triggers feel earned
  const threshold = input.triggersInThisRound === 0 ? 48 : input.triggersInThisRound === 1 ? 56 : 68;
  const shouldTrigger = finalScore >= threshold;

  return {
    shouldTrigger,
    readinessScore: finalScore,
    reason: shouldTrigger ? 'High active-recall readiness predicted' : 'Below readiness threshold this card',
  };
}

/**
 * Extracts all canonical normalized hiragana readings (both full kun+okurigana, kun stem,
 * and on'yomi in hiragana) accepted for a kanji in the Golden Typing Bar.
 */
export function getAcceptedKanjiReadings(kanji: KanjiEntry): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const push = (raw: string) => {
    const h = katakanaToHiragana(cleanReading(raw)).trim();
    if (h && !seen.has(h)) {
      seen.add(h);
      out.push(h);
    }
  };

  for (const k of kanji.kun) {
    push(k);
    const stem = readingStem(k);
    if (stem && stem !== k) push(stem);
  }
  for (const o of kanji.on) {
    push(o);
  }
  return out;
}

export interface ForgeAcceptedEntry {
  kind: 'reading' | 'word';
  /** Canonical key used for persistence (hiragana reading or lexicon word id) */
  canonicalId: string;
  /** Display label shown in the golden chip */
  displayText: string;
  /** Reading in hiragana */
  reading: string;
  /** English meaning (for words) */
  meaning?: string;
  scriptTier: ForgeScriptTier;
  isFirstDiscovery: boolean;
  fuzzyCorrection?: string;
  xpAwarded: number;
}

export interface ForgeEvaluationResult {
  accepted: boolean;
  errorReason?: string;
  entry?: ForgeAcceptedEntry;
}

function normalizeForComparison(raw: string): {
  trimmed: string;
  asHiragana: string;
  asRomajiTight: string;
  hasKanji: boolean;
  pureKana: boolean;
  hasLatin: boolean;
} {
  const trimmed = raw.normalize('NFKC').trim();
  const hasKanji = containsKanji(trimmed);
  const hasLatin = containsLatin(trimmed);
  const pureKana = isPureKana(trimmed);
  const asHiragana = hasLatin
    ? romajiToHiragana(trimmed)
    : katakanaToHiragana(trimmed).replace(/[\s・.]/g, '');
  const asRomajiTight = stripRomajiMacrons(
    hasLatin ? trimmed : kanaToRomaji(asHiragana),
    true
  );
  return { trimmed, asHiragana, asRomajiTight, hasKanji, pureKana, hasLatin };
}

function isExactReadingMatch(
  inputHira: string,
  inputRom: string,
  targetHira: string
): boolean {
  if (!inputHira && !inputRom) return false;
  if (inputHira === targetHira) return true;
  const targetRomExpand = stripRomajiMacrons(kanaToRomaji(targetHira), true);
  const targetRomShort = stripRomajiMacrons(kanaToRomaji(targetHira), false);
  if (inputRom && (inputRom === targetRomExpand || inputRom === targetRomShort)) return true;
  // Also tolerate ou <-> oo long vowel variations in hiragana/romaji
  if (inputHira.replace(/おお/g, 'おう') === targetHira.replace(/おお/g, 'おう')) return true;
  return false;
}

function getFuzzyDistance(
  inputHira: string,
  inputRom: string,
  targetHira: string
): number {
  const targetRom = stripRomajiMacrons(kanaToRomaji(targetHira), true);
  const dHira = inputHira ? levenshteinDistance(inputHira, targetHira) : 99;
  const dRom = inputRom ? levenshteinDistance(inputRom, targetRom) : 99;
  return Math.min(dHira, dRom);
}

/**
 * Evaluates a single player submission in the Golden Typing Bar.
 * Supports:
 * - Romaji, Hiragana, Katakana, or Full Kanji + Hiragana
 * - Up to 2 common readings AND up to 2 distinct lexicon words containing the kanji
 * - Perfect spelling + native Japanese script multipliers
 * - Forgiving fuzzy match (1-2 edits) with reduced bonus + exact-spelling coaching
 * - First-Time Discovery bonus vs. ~40% Repeat Memory bonus (anti-farming)
 */
export function evaluateForgeSubmission(params: {
  rawInput: string;
  kanji: KanjiEntry;
  progress?: KanjiProgress;
  sessionReadings: string[];
  sessionWordIds: string[];
  dailyStreak?: number;
}): ForgeEvaluationResult {
  const norm = normalizeForComparison(params.rawInput);
  if (!norm.trimmed) {
    return { accepted: false, errorReason: 'Type a reading or a Japanese word containing this kanji.' };
  }

  const readingsFull = params.sessionReadings.length >= FORGE_MAX_READINGS;
  const wordsFull = params.sessionWordIds.length >= FORGE_MAX_WORDS;
  if (readingsFull && wordsFull) {
    return { accepted: false, errorReason: 'All 4 Forge slots are already filled!' };
  }

  const prevReadings = new Set(params.progress?.typedReadings ?? []);
  const prevWordIds = new Set(params.progress?.typedWordIds ?? []);
  const sessionReadingSet = new Set(params.sessionReadings);
  const sessionWordSet = new Set(params.sessionWordIds);

  const lexiconWords = getLexiconForKanji(params.kanji.char);
  const acceptedReadings = getAcceptedKanjiReadings(params.kanji);
  const totalSlotsFilledBefore = params.sessionReadings.length + params.sessionWordIds.length;
  const comboMultiplier =
    totalSlotsFilledBefore === 0
      ? 1.0
      : totalSlotsFilledBefore === 1
        ? 1.1
        : totalSlotsFilledBefore === 2
          ? 1.22
          : 1.35;
  const streakMultiplier =
    (params.dailyStreak ?? 1) >= 2
      ? 1 + Math.min(0.25, ((params.dailyStreak ?? 1) - 1) * 0.04)
      : 1;

  const computePayout = (
    kind: 'reading' | 'word',
    scriptTier: ForgeScriptTier,
    isFirstDiscovery: boolean
  ): number => {
    const base = kind === 'word' ? 115 : 55;
    const scriptMult =
      scriptTier === 'kanji_native'
        ? 1.6
        : scriptTier === 'kana_native'
          ? 1.35
          : scriptTier === 'romaji_exact'
            ? 1.0
            : 0.6;
    const noveltyMult = isFirstDiscovery ? 1.0 : 0.4;
    return Math.max(12, Math.round(base * scriptMult * noveltyMult * comboMultiplier * streakMultiplier));
  };

  // --- PRIORITY 1: Exact Native Kanji Word Match (highest reward!) ---
  if (norm.hasKanji) {
    if (!norm.trimmed.includes(params.kanji.char)) {
      return {
        accepted: false,
        errorReason: `Include the featured kanji 「${params.kanji.char}」 when writing in kanji, or type in hiragana/romaji.`,
      };
    }

    const exactWord = lexiconWords.find(
      (w) => w.word === norm.trimmed || katakanaToHiragana(w.word) === katakanaToHiragana(norm.trimmed)
    );
    if (exactWord) {
      if (sessionWordSet.has(exactWord.id)) {
        return { accepted: false, errorReason: `「${exactWord.word}」 is already logged this round — try another word!` };
      }
      if (wordsFull) {
        return { accepted: false, errorReason: 'Both word slots are filled! Try typing a reading or press Done.' };
      }
      const isFirst = !prevWordIds.has(exactWord.id);
      return {
        accepted: true,
        entry: {
          kind: 'word',
          canonicalId: exactWord.id,
          displayText: exactWord.word,
          reading: exactWord.reading,
          meaning: exactWord.meaning,
          scriptTier: 'kanji_native',
          isFirstDiscovery: isFirst,
          xpAwarded: computePayout('word', 'kanji_native', isFirst),
        },
      };
    }

    // Check close kanji/okurigana typo against lexicon words containing this kanji
    let bestFuzzyKanji: { entry: LexiconEntry; dist: number } | null = null;
    for (const w of lexiconWords) {
      if (sessionWordSet.has(w.id)) continue;
      const d = levenshteinDistance(norm.trimmed, w.word);
      if (d === 1 && w.word.length >= 2) {
        if (!bestFuzzyKanji || d < bestFuzzyKanji.dist) {
          bestFuzzyKanji = { entry: w, dist: d };
        }
      }
    }
    if (bestFuzzyKanji && !wordsFull) {
      const isFirst = !prevWordIds.has(bestFuzzyKanji.entry.id);
      return {
        accepted: true,
        entry: {
          kind: 'word',
          canonicalId: bestFuzzyKanji.entry.id,
          displayText: bestFuzzyKanji.entry.word,
          reading: bestFuzzyKanji.entry.reading,
          meaning: bestFuzzyKanji.entry.meaning,
          scriptTier: 'fuzzy_close',
          isFirstDiscovery: isFirst,
          fuzzyCorrection: bestFuzzyKanji.entry.word,
          xpAwarded: computePayout('word', 'fuzzy_close', isFirst),
        },
      };
    }

    return {
      accepted: false,
      errorReason: `「${norm.trimmed}」 wasn't found in the 5,000+ lexicon for 「${params.kanji.char}」. Try another compound or reading!`,
    };
  }

  // --- PRIORITY 2: Exact Multi-Character Word Match in Kana / Romaji (prefer words over bare readings when distinct) ---
  const matchingWordsExact = lexiconWords.filter((w) =>
    isExactReadingMatch(norm.asHiragana, norm.asRomajiTight, w.reading)
  );
  const matchingReadingExact = acceptedReadings.find((r) =>
    isExactReadingMatch(norm.asHiragana, norm.asRomajiTight, r)
  );

  // Decide whether input is a compound word or a bare reading:
  // If it matches a multi-kanji or okurigana lexicon word AND doesn't clash with an unfilled bare reading (or readings are full), credit as a word!
  const nonBareWord = matchingWordsExact.find(
    (w) => (w.word.length >= 2 || w.kanjiChars.length >= 2) && !sessionWordSet.has(w.id)
  );

  if (nonBareWord && (!matchingReadingExact || readingsFull || nonBareWord.word.length >= 2)) {
    // Special care: if it matches BOTH a bare reading (e.g. "みず") AND a single-kanji word ("水"), treat as reading first unless reading slot is full
    const isSingleCharWord = nonBareWord.word === params.kanji.char;
    if (!isSingleCharWord || readingsFull) {
      if (wordsFull) {
        if (!matchingReadingExact) {
          return { accepted: false, errorReason: 'Both word slots are filled! Try typing a reading or press Done.' };
        }
      } else {
        const scriptTier: ForgeScriptTier = norm.pureKana ? 'kana_native' : 'romaji_exact';
        const isFirst = !prevWordIds.has(nonBareWord.id);
        return {
          accepted: true,
          entry: {
            kind: 'word',
            canonicalId: nonBareWord.id,
            displayText: nonBareWord.word,
            reading: nonBareWord.reading,
            meaning: nonBareWord.meaning,
            scriptTier,
            isFirstDiscovery: isFirst,
            xpAwarded: computePayout('word', scriptTier, isFirst),
          },
        };
      }
    }
  }

  // --- PRIORITY 3: Exact Reading Match ---
  if (matchingReadingExact) {
    if (sessionReadingSet.has(matchingReadingExact)) {
      return {
        accepted: false,
        errorReason: `Reading 「${matchingReadingExact}」 is already logged this round — try a different reading or a compound word!`,
      };
    }
    if (readingsFull) {
      return {
        accepted: false,
        errorReason: 'Both reading slots are filled! Try typing a compound word containing this kanji.',
      };
    }
    const scriptTier: ForgeScriptTier = norm.pureKana ? 'kana_native' : 'romaji_exact';
    const isFirst = !prevReadings.has(matchingReadingExact);
    return {
      accepted: true,
      entry: {
        kind: 'reading',
        canonicalId: matchingReadingExact,
        displayText: matchingReadingExact,
        reading: matchingReadingExact,
        scriptTier,
        isFirstDiscovery: isFirst,
        xpAwarded: computePayout('reading', scriptTier, isFirst),
      },
    };
  }

  // Also check if all matchingWordsExact were already logged this session
  if (matchingWordsExact.length > 0) {
    return {
      accepted: false,
      errorReason: `「${matchingWordsExact[0].word}」 is already logged this round — try a different word!`,
    };
  }

  // --- PRIORITY 4: Forgiving Fuzzy Match (close spelling within 1-2 edits for partial bonus!) ---
  if (!wordsFull) {
    let bestWordFuzzy: { entry: LexiconEntry; dist: number } | null = null;
    for (const w of lexiconWords) {
      if (sessionWordSet.has(w.id) || w.reading.length < 3) continue;
      const maxAllowed = w.reading.length >= 5 ? 2 : 1;
      const dist = getFuzzyDistance(norm.asHiragana, norm.asRomajiTight, w.reading);
      if (dist >= 1 && dist <= maxAllowed) {
        if (!bestWordFuzzy || dist < bestWordFuzzy.dist) {
          bestWordFuzzy = { entry: w, dist };
        }
      }
    }
    if (bestWordFuzzy) {
      const isFirst = !prevWordIds.has(bestWordFuzzy.entry.id);
      return {
        accepted: true,
        entry: {
          kind: 'word',
          canonicalId: bestWordFuzzy.entry.id,
          displayText: bestWordFuzzy.entry.word,
          reading: bestWordFuzzy.entry.reading,
          meaning: bestWordFuzzy.entry.meaning,
          scriptTier: 'fuzzy_close',
          isFirstDiscovery: isFirst,
          fuzzyCorrection: `${bestWordFuzzy.entry.reading} (${kanaToRomaji(bestWordFuzzy.entry.reading)})`,
          xpAwarded: computePayout('word', 'fuzzy_close', isFirst),
        },
      };
    }
  }

  if (!readingsFull) {
    let bestReadingFuzzy: { reading: string; dist: number } | null = null;
    for (const r of acceptedReadings) {
      if (sessionReadingSet.has(r) || r.length < 2) continue;
      const maxAllowed = r.length >= 4 ? 2 : 1;
      const dist = getFuzzyDistance(norm.asHiragana, norm.asRomajiTight, r);
      if (dist >= 1 && dist <= maxAllowed) {
        if (!bestReadingFuzzy || dist < bestReadingFuzzy.dist) {
          bestReadingFuzzy = { reading: r, dist };
        }
      }
    }
    if (bestReadingFuzzy) {
      const isFirst = !prevReadings.has(bestReadingFuzzy.reading);
      return {
        accepted: true,
        entry: {
          kind: 'reading',
          canonicalId: bestReadingFuzzy.reading,
          displayText: bestReadingFuzzy.reading,
          reading: bestReadingFuzzy.reading,
          scriptTier: 'fuzzy_close',
          isFirstDiscovery: isFirst,
          fuzzyCorrection: `${bestReadingFuzzy.reading} (${kanaToRomaji(bestReadingFuzzy.reading)})`,
          xpAwarded: computePayout('reading', 'fuzzy_close', isFirst),
        },
      };
    }
  }

  return {
    accepted: false,
    errorReason: `Not a recognized reading or compound for 「${params.kanji.char}」 — try another word or click Done.`,
  };
}
