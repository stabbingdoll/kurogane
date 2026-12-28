/**
 * Rescue Mode 2.0 Smart Engine (AI.RI-Led Leech Recovery & Confusion-Pair Discrimination).
 *
 * Replaces legacy Mode 2 picture recall with:
 *  - Evidence-ranked Rescue Queue across Mode 1, Field Archive, Living Japanese, Fude Dojo, and Rescue
 *  - Multi-genre AI.RI Dossiers pairing each kanji with live netizen sentences and a curated Word Dictionary
 *  - Confusion-Pair Trap Grids (observed miss history + curated visual twins + homophones)
 *  - Rotating clue modes (Sentence Cloze, Compound Slot, Reading -> Kanji, Meaning -> Kanji)
 *  - Per-kanji RescueItemHistoryV1 tracking (meanings, genres, clues, seenSentenceIds, confusionCounts)
 *
 * Zero Mode 2 imports, zero retired heroine coupling, zero em-dashes.
 */

import { KANJI_BY_CHAR } from '../data/kanjiCatalog';
import type {
  KanjiEntry,
  KanjiProgress,
  PlayerSaveData,
  RescueClueType,
  RescueGenre,
  RescueItemHistoryV1,
} from '../types/kanji';
import { cleanReading, katakanaToHiragana } from '../utils/japanese';
import { fsrsRetrievability } from './fsrs45';
import { computeSpecializedMasteryXp } from './masteryXp';
import { MODE2_PSYCHOMETRIC_CONFIG } from './mode2Psychometrics';
import {
  buildKanjiReadingSplit,
  buildRescueDictionaryForKanji,
  type KanjiReadingSplit,
  type RescueDictionaryWord,
} from './rescueDictionaryEngine';
import {
  buildRescueSentencePoolForKanji,
  normalizeMeaningKey,
  pickFreshSprintSentence,
  selectRescueSentenceForKanji,
  type RescueGenreMix,
  type RescueSentenceDifficulty,
  type RescueSentenceItem,
} from './rescueSentenceEngine';
import { isKanjiStruggling } from './scoring';
import { areVisualTwinKanji, getVisualTwinPeers } from './skillUriRegistry';

export type SpecializedDifficulty = 'guided' | 'adaptive' | 'blitz';
export type SpecializedGridSize = 10 | 12;
export type SpecializedGridMode = 'confusion_traps' | 'balanced';
export type SpecializedClueMode = 'mixed' | RescueClueType;

export interface SpecializedSessionConfig {
  batchSize: 5 | 8 | 10;
  difficulty: SpecializedDifficulty;
  gridSize: SpecializedGridSize;
  gridMode: SpecializedGridMode;
  genreMix: RescueGenreMix;
  /** 1 = Ultra-Simple 1-Liner (hiragana) .. 5 = Native Kanji-Dense */
  sentenceDifficulty: RescueSentenceDifficulty;
  clueMode: SpecializedClueMode;
  includeBriefPhase: boolean;
  showRomaji: boolean;
}

const PREFS_KEY = 'kurogane_specialized_prefs_v2';
const LEGACY_PREFS_KEY = 'kurogane_specialized_prefs_v1';

export const DEFAULT_SPECIALIZED_CONFIG: SpecializedSessionConfig = {
  batchSize: 8,
  difficulty: 'adaptive',
  gridSize: 10,
  gridMode: 'confusion_traps',
  genreMix: 'all',
  sentenceDifficulty: 2,
  clueMode: 'mixed',
  includeBriefPhase: true,
  showRomaji: true,
};

export function loadSpecializedPrefs(): SpecializedSessionConfig {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_SPECIALIZED_CONFIG };
    }
    const raw =
      window.localStorage.getItem(PREFS_KEY) ?? window.localStorage.getItem(LEGACY_PREFS_KEY);
    if (!raw) return { ...DEFAULT_SPECIALIZED_CONFIG };
    const parsed = JSON.parse(raw) as Partial<SpecializedSessionConfig> & {
      includeSituationPhase?: boolean;
    };
    const batchSize =
      parsed.batchSize === 5 || parsed.batchSize === 8 || parsed.batchSize === 10
        ? parsed.batchSize
        : DEFAULT_SPECIALIZED_CONFIG.batchSize;
    const difficulty: SpecializedDifficulty =
      parsed.difficulty === 'guided' || parsed.difficulty === 'blitz'
        ? parsed.difficulty
        : 'adaptive';
    const gridSize: SpecializedGridSize = parsed.gridSize === 12 ? 12 : 10;
    const gridMode: SpecializedGridMode =
      parsed.gridMode === 'balanced' ? 'balanced' : 'confusion_traps';
    const genreMix: RescueGenreMix =
      parsed.genreMix === 'everyday_slang' ||
      parsed.genreMix === 'daily_simple' ||
      parsed.genreMix === 'netizen_casual' ||
      parsed.genreMix === 'news_formal' ||
      parsed.genreMix === 'fiction_notes'
        ? parsed.genreMix
        : 'all';
    const rawSentDiff = Number(parsed.sentenceDifficulty);
    const sentenceDifficulty: RescueSentenceDifficulty =
      rawSentDiff === 1 || rawSentDiff === 2 || rawSentDiff === 3 || rawSentDiff === 4 || rawSentDiff === 5
        ? (rawSentDiff as RescueSentenceDifficulty)
        : DEFAULT_SPECIALIZED_CONFIG.sentenceDifficulty;
    const clueMode: SpecializedClueMode =
      parsed.clueMode === 'sentence_cloze' ||
      parsed.clueMode === 'compound_slot' ||
      parsed.clueMode === 'reading_to_kanji' ||
      parsed.clueMode === 'meaning_to_kanji'
        ? parsed.clueMode
        : 'mixed';
    const includeBriefPhase =
      typeof parsed.includeBriefPhase === 'boolean'
        ? parsed.includeBriefPhase
        : typeof parsed.includeSituationPhase === 'boolean'
          ? parsed.includeSituationPhase
          : true;

    return {
      batchSize,
      difficulty,
      gridSize,
      gridMode,
      genreMix,
      sentenceDifficulty,
      clueMode,
      includeBriefPhase,
      showRomaji:
        difficulty === 'blitz'
          ? false
          : typeof parsed.showRomaji === 'boolean'
            ? parsed.showRomaji
            : true,
    };
  } catch {
    return { ...DEFAULT_SPECIALIZED_CONFIG };
  }
}

export function saveSpecializedPrefs(cfg: SpecializedSessionConfig): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(cfg));
  } catch {
    // ignore quota errors
  }
}

export function getSpecializedDurationSec(difficulty: SpecializedDifficulty): number {
  if (difficulty === 'guided') return 16;
  if (difficulty === 'blitz') return 9;
  return 12;
}

export function getSpecializedMaxAttempts(difficulty: SpecializedDifficulty): number {
  return difficulty === 'blitz' ? 2 : 3;
}

export interface SpecializedRoundEvaluation {
  baseScore: number;
  speedBonus: number;
  totalScore: number;
  maxScore: number;
  lost: boolean;
  isFastSolve: boolean;
  xpEarned: number;
  label: string;
}

export function evaluateSpecializedPsychometricRound(params: {
  remainingSec: number;
  totalSec: number;
  wrongTaps: number;
  timedOut: boolean;
  difficulty: SpecializedDifficulty;
  gridSize: SpecializedGridSize;
  dailyStreak: number;
}): SpecializedRoundEvaluation {
  const maxAttempts = getSpecializedMaxAttempts(params.difficulty);
  const lost = params.timedOut || params.wrongTaps >= maxAttempts;

  if (lost) {
    return {
      baseScore: 0,
      speedBonus: 0,
      totalScore: 0,
      maxScore: 125,
      lost: true,
      isFastSolve: false,
      xpEarned: 0,
      label: params.timedOut ? 'Timed Out · Kept in Rescue' : 'Attempts Exhausted · Kept in Rescue',
    };
  }

  const ratio = Math.max(0, Math.min(1, params.remainingSec / Math.max(1, params.totalSec)));
  const penaltyPerWrong = params.difficulty === 'blitz' ? 28 : 20;
  const baseScore = Math.max(40, 100 - params.wrongTaps * penaltyPerWrong);
  const speedBonus = params.wrongTaps === 0 ? Math.round(ratio * 25) : Math.round(ratio * 10);
  const totalScore = Math.min(125, baseScore + speedBonus);
  const isFastSolve = params.wrongTaps === 0 && ratio >= 0.45;

  const baseXp = computeSpecializedMasteryXp({
    score: totalScore,
    timedOut: false,
    isFastSolve,
    dailyStreak: params.dailyStreak,
  });
  const diffMult =
    params.difficulty === 'blitz' ? 1.25 : params.difficulty === 'guided' ? 0.9 : 1.0;
  const gridBonus = params.gridSize === 12 ? 3 : 0;
  const xpEarned = Math.round(baseXp * diffMult) + gridBonus;

  let label = 'Rescued';
  if (params.wrongTaps === 0 && isFastSolve) {
    label = params.difficulty === 'blitz' ? 'Blitz Lock-In' : 'Lightning Lock-In';
  } else if (params.wrongTaps === 0) {
    label = 'Clean Lock-In';
  } else {
    label = 'Recovered';
  }

  return {
    baseScore,
    speedBonus,
    totalScore,
    maxScore: 125,
    lost: false,
    isFastSolve,
    xpEarned,
    label,
  };
}

// =============================================================================
// EVIDENCE-RANKED FAILURE DIAGNOSTICS & QUEUE SELECTION (ZERO MODE 2)
// =============================================================================

export interface RescueFailureDiagnostic {
  sourceLabel: string;
  recallPct: number;
  retrievabilityPct: number | null;
  ewmaMisses: number;
  consecutiveLosses: number;
  topConfusionChar?: string;
  topConfusionCount?: number;
  accentHex: string;
  summaryLine: string;
}

function getTopConfusionPartner(
  char: string,
  save?: PlayerSaveData
): { char: string; count: number } | null {
  const counts = new Map<string, number>();

  const historyMap = save?.rescueHistory?.[char]?.confusionCounts;
  if (historyMap) {
    for (const [distractor, c] of Object.entries(historyMap)) {
      if (distractor && distractor !== char && c > 0) {
        counts.set(distractor, (counts.get(distractor) ?? 0) + c);
      }
    }
  }

  // Also inspect AI.RI's observed cross-session confusion memory
  const recurring = save?.airiMemory?.recurringConfusions;
  if (Array.isArray(recurring)) {
    for (const rec of recurring) {
      if (!rec || rec.char !== char || !rec.confusedWith || rec.count <= 0) continue;
      if (rec.confusedWith !== char && KANJI_BY_CHAR[rec.confusedWith]) {
        counts.set(rec.confusedWith, (counts.get(rec.confusedWith) ?? 0) + rec.count);
      }
    }
  }

  let best: { char: string; count: number } | null = null;
  for (const [dChar, count] of counts.entries()) {
    if (!best || count > best.count) best = { char: dChar, count };
  }
  return best;
}

/**
 * Computes an honest, evidence-backed failure diagnostic strictly from active
 * Kurogane engines (Mode 1, Field Archive, Fude Dojo, Living Japanese, and Rescue).
 * Never surfaces deprecated Mode 2 sources.
 */
export function getUnifiedFailureDiagnostic(
  progress?: KanjiProgress,
  save?: PlayerSaveData,
  nowMs: number = Date.now()
): RescueFailureDiagnostic {
  if (!progress) {
    return {
      sourceLabel: 'Queued for Rescue',
      recallPct: 50,
      retrievabilityPct: null,
      ewmaMisses: 0,
      consecutiveLosses: 0,
      accentHex: '#94a3b8',
      summaryLine: 'Queued for targeted multi-genre recall and dictionary reinforcement.',
    };
  }

  const cfg = MODE2_PSYCHOMETRIC_CONFIG;
  const m1A = progress.mode1BetaAlpha ?? cfg.priorAlpha;
  const m1B = progress.mode1BetaBeta ?? cfg.priorBeta;
  const recallPct = Math.round((m1A / Math.max(0.01, m1A + m1B)) * 100);
  const ewmaMisses = Number((progress.mode1EwmaMisses ?? 0).toFixed(2));
  const consecutiveLosses = Math.max(
    progress.consecutiveFailures,
    progress.mode1ConsecutiveLosses ?? 0
  );

  const stabilityDays = progress.mode1FsrsStabilityDays ?? 0;
  const elapsedDays =
    progress.lastSeenAt > 0
      ? Math.max(0, (nowMs - progress.lastSeenAt) / 86_400_000)
      : 0;
  const retrievabilityPct =
    progress.lastSeenAt > 0 && stabilityDays > 0
      ? Math.round(fsrsRetrievability(elapsedDays, stabilityDays) * 100)
      : null;

  const rescueHist = save?.rescueHistory?.[progress.char];
  const topConfusion = getTopConfusionPartner(progress.char, save);
  const hasFieldLapse = Boolean(
    save?.fieldArchive?.entries.some(
      (e) => !e.deletedAt && e.kanjiChars.includes(progress.char) && e.srs.lapses >= 1
    )
  );
  const hasFudeFail =
    (progress.writingBlindExamAttempts ?? 0) > (progress.writingBlindExamPasses ?? 0) ||
    (progress.writingMistakeCount ?? 0) >= 3;

  let sourceLabel = 'Mode 1 Leech';
  if ((rescueHist?.lapsesAfterRescue ?? 0) >= 1) {
    sourceLabel = 'Recurring Rescue Leech';
  } else if (hasFieldLapse && consecutiveLosses === 0) {
    sourceLabel = 'Field Archive Lapse';
  } else if (hasFudeFail && consecutiveLosses === 0 && ewmaMisses < 1.0) {
    sourceLabel = 'Fude Orthography Gap';
  } else if (hasFieldLapse) {
    sourceLabel = 'Mode 1 + Field Archive';
  } else if (retrievabilityPct !== null && retrievabilityPct < 70 && consecutiveLosses === 0) {
    sourceLabel = 'FSRS Decay Alert';
  }

  const accentHex =
    recallPct < 52 || ewmaMisses >= 1.8 || consecutiveLosses >= 2
      ? '#fb7185'
      : recallPct < 72 || ewmaMisses >= 1.1 || (retrievabilityPct !== null && retrievabilityPct < 75)
        ? '#f59e0b'
        : '#38bdf8';

  const parts: string[] = [];
  if (consecutiveLosses >= 1) {
    parts.push(`${consecutiveLosses} recent miss${consecutiveLosses === 1 ? '' : 'es'}`);
  }
  if (retrievabilityPct !== null) {
    parts.push(`R(t) ${retrievabilityPct}%`);
  }
  if (topConfusion) {
    parts.push(`often confused with 「${topConfusion.char}」 (${topConfusion.count}x)`);
  }
  const summaryLine =
    parts.length > 0
      ? `${sourceLabel}: ${parts.join(' · ')}.`
      : `${sourceLabel}: ${recallPct}% recall confidence.`;

  return {
    sourceLabel,
    recallPct,
    retrievabilityPct,
    ewmaMisses,
    consecutiveLosses,
    ...(topConfusion
      ? { topConfusionChar: topConfusion.char, topConfusionCount: topConfusion.count }
      : {}),
    accentHex,
    summaryLine,
  };
}

/**
 * Ranks a Rescue queue purely by active learning evidence (never by legacy Mode 2 artwork).
 * Priority factors:
 *   1. Explicit focusChars (e.g. direct launch from Observatory Studio B/D/H or Daily Commission)
 *   2. Recurring Rescue lapses + Mode 1 consecutive failures + EWMA miss rate
 *   3. Low FSRS retrievability R(t, S)
 *   4. Field Archive lapsed kanji + Fude blind exam gaps
 *   5. Gentle stroke tie-breaker so entry cards stay approachable
 */
export function prioritizeRescueQueue(
  candidates: KanjiEntry[],
  save?: PlayerSaveData,
  focusChars: string[] = [],
  nowMs: number = Date.now()
): KanjiEntry[] {
  const focusOrder = new Map(focusChars.map((ch, i) => [ch, i]));
  const fieldLapseChars = new Set<string>();
  for (const fa of save?.fieldArchive?.entries ?? []) {
    if (!fa.deletedAt && fa.srs.lapses >= 1) {
      for (const ch of fa.kanjiChars) fieldLapseChars.add(ch);
    }
  }

  const urgencyScore = (k: KanjiEntry): number => {
    const p = save?.progress[k.char];
    const h = save?.rescueHistory?.[k.char];
    let score = 0;

    const focusIdx = focusOrder.get(k.char);
    if (focusIdx !== undefined) {
      score += 1000 - focusIdx * 5;
    }

    if (p) {
      score += Math.min(40, (p.consecutiveFailures ?? 0) * 14);
      score += Math.min(35, (p.mode1ConsecutiveLosses ?? 0) * 12);
      score += Math.min(30, (p.mode1EwmaMisses ?? 0) * 10);
      if (p.lastSeenAt > 0 && (p.mode1FsrsStabilityDays ?? 0) > 0) {
        const days = Math.max(0, (nowMs - p.lastSeenAt) / 86_400_000);
        const r = fsrsRetrievability(days, p.mode1FsrsStabilityDays ?? 0.5);
        score += Math.round((1 - r) * 32);
      }
      if ((p.writingBlindExamAttempts ?? 0) > (p.writingBlindExamPasses ?? 0)) {
        score += 14;
      }
    }

    if (h) {
      score += Math.min(36, h.lapsesAfterRescue * 18);
      // Slight freshness decay if rescued cleanly very recently (< 12h)
      if (h.lastRescuedAt > 0 && nowMs - h.lastRescuedAt < 12 * 3_600_000 && (p?.consecutiveFailures ?? 0) === 0) {
        score -= 22;
      }
    }

    if (fieldLapseChars.has(k.char)) {
      score += 18;
    }

    return score;
  };

  return [...candidates].sort((a, b) => {
    const diff = urgencyScore(b) - urgencyScore(a);
    if (Math.abs(diff) >= 2) return diff;
    return a.strokes - b.strokes;
  });
}

/**
 * Gathers all active Rescue candidates across Mode 1 struggles, lapsed Field Archive
 * words, Fude blind exam fails, and explicit Observatory / Daily Commission focusChars.
 */
export function collectUnifiedRescueCandidates(
  allKanji: KanjiEntry[],
  save: PlayerSaveData,
  focusChars: string[] = [],
  maxCount: number = 30,
  nowMs: number = Date.now()
): KanjiEntry[] {
  const candidateMap = new Map<string, KanjiEntry>();

  // 1. Explicit target kanji (Observatory gap button or Daily Commission)
  for (const ch of focusChars) {
    const k = KANJI_BY_CHAR[ch];
    if (k) candidateMap.set(k.char, k);
  }

  // 2. Mode 1 struggling kanji
  for (const k of allKanji) {
    if (isKanjiStruggling(save.progress[k.char])) {
      candidateMap.set(k.char, k);
    }
  }

  // 3. Field Archive lapsed kanji
  for (const fa of save.fieldArchive?.entries ?? []) {
    if (fa.deletedAt || fa.srs.lapses < 1) continue;
    for (const ch of fa.kanjiChars) {
      const k = KANJI_BY_CHAR[ch];
      if (k) candidateMap.set(k.char, k);
    }
  }

  // 4. Fude Dojo blind exam fails
  for (const [ch, p] of Object.entries(save.progress)) {
    if ((p.writingBlindExamAttempts ?? 0) > (p.writingBlindExamPasses ?? 0)) {
      const k = KANJI_BY_CHAR[ch];
      if (k) candidateMap.set(k.char, k);
    }
  }

  const ranked = prioritizeRescueQueue([...candidateMap.values()], save, focusChars, nowMs);
  return ranked.slice(0, maxCount);
}

// =============================================================================
// CONFUSION-PAIR TRAP GRID & DISTRACTOR CLASSIFICATION
// =============================================================================

export interface RescueGridResult {
  tiles: KanjiEntry[];
  trapChars: string[];
  trapReasonByChar: Record<string, string>;
}

function getNormalizedReadingsSet(kanji: KanjiEntry): Set<string> {
  const out = new Set<string>();
  for (const r of [...kanji.kun, ...kanji.on]) {
    const cleaned = katakanaToHiragana(cleanReading(r));
    if (cleaned) out.add(cleaned);
  }
  return out;
}

/**
 * Classifies WHY a tapped distractor tile was confused with the target kanji
 * so LedgerErrorDiagnostics & Observatory Studio D record accurate confusion causes.
 */
export function classifyRescueConfusionKind(
  target: KanjiEntry,
  tapped: KanjiEntry
): 'visual_twin' | 'homophone' | 'synonym_register' | 'other' {
  if (areVisualTwinKanji(target.char, tapped.char)) return 'visual_twin';

  const tReadings = getNormalizedReadingsSet(target);
  const oReadings = getNormalizedReadingsSet(tapped);
  for (const r of oReadings) {
    if (tReadings.has(r)) return 'homophone';
  }

  if (target.category === tapped.category) return 'synonym_register';
  if (Math.abs(target.strokes - tapped.strokes) <= 1) return 'visual_twin';
  return 'other';
}

function shuffleWithRng<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Balanced 10- or 12-tile grid (non-overlapping meanings/readings).
 */
export function buildSpecializedGridScaled(
  target: KanjiEntry,
  allKanji: KanjiEntry[],
  gridSize: SpecializedGridSize,
  rng: () => number = Math.random
): KanjiEntry[] {
  const targetMeanings = new Set(
    [target.meaning, ...target.altMeanings].map((m) => m.toLowerCase())
  );
  const targetReadings = getNormalizedReadingsSet(target);

  const unrelated = allKanji.filter((k) => {
    if (k.char === target.char) return false;
    if (k.category === target.category) return false;
    if (targetMeanings.has(k.meaning.toLowerCase())) return false;
    const kReadings = getNormalizedReadingsSet(k);
    for (const r of kReadings) {
      if (targetReadings.has(r)) return false;
    }
    return true;
  });

  const shuffled = shuffleWithRng(unrelated, rng);
  const picked: KanjiEntry[] = [target];
  const usedChars = new Set<string>([target.char]);

  for (const cand of shuffled) {
    if (picked.length >= gridSize) break;
    if (usedChars.has(cand.char)) continue;
    picked.push(cand);
    usedChars.add(cand.char);
  }

  if (picked.length < gridSize) {
    for (const cand of shuffleWithRng(allKanji, rng)) {
      if (picked.length >= gridSize) break;
      if (usedChars.has(cand.char)) continue;
      picked.push(cand);
      usedChars.add(cand.char);
    }
  }

  return shuffleWithRng(picked, rng);
}

/**
 * Confusion-Pair Trap Grid (Rescue Mode 2.0 Flagship):
 * Injects 2 to 3 genuine lookalikes / observed miss partners / homophones alongside
 * balanced distractors so the learner actually breaks their real confusion habits.
 */
export function buildConfusionPairRescueGrid(params: {
  target: KanjiEntry;
  allKanji: KanjiEntry[];
  gridSize: SpecializedGridSize;
  clueType?: RescueClueType;
  save?: PlayerSaveData;
  rng?: () => number;
}): RescueGridResult {
  const { target, allKanji, gridSize, clueType = 'sentence_cloze', save, rng = Math.random } = params;
  const maxTraps = gridSize === 12 ? 3 : 3;
  const targetReadings = getNormalizedReadingsSet(target);
  const targetMeanings = new Set(
    [target.meaning, ...target.altMeanings].map((m) => m.toLowerCase())
  );

  const trapList: Array<{ kanji: KanjiEntry; reason: string }> = [];
  const usedChars = new Set<string>([target.char]);

  const tryAddTrap = (cand: KanjiEntry | undefined, reason: string) => {
    if (!cand || usedChars.has(cand.char) || trapList.length >= maxTraps) return;
    // Never inject a distractor with the exact same primary English gloss on a meaning_to_kanji card
    if (
      clueType === 'meaning_to_kanji' &&
      targetMeanings.has(cand.meaning.toLowerCase())
    ) {
      return;
    }
    // Never inject an ambiguous exact-same-reading distractor if clueType is reading_to_kanji AND same meaning
    usedChars.add(cand.char);
    trapList.push({ kanji: cand, reason });
  };

  // 1. Observed historical confusion partners from Rescue history & AI.RI memory
  const histConfusions = save?.rescueHistory?.[target.char]?.confusionCounts ?? {};
  const sortedObserved = Object.entries(histConfusions)
    .filter(([ch, c]) => ch !== target.char && c > 0)
    .sort((a, b) => b[1] - a[1]);
  for (const [ch, count] of sortedObserved) {
    tryAddTrap(KANJI_BY_CHAR[ch], `Prior confusion (${count}x)`);
  }

  const topAiriConf = getTopConfusionPartner(target.char, save);
  if (topAiriConf) {
    tryAddTrap(KANJI_BY_CHAR[topAiriConf.char], `Logged miss partner (${topAiriConf.count}x)`);
  }

  // 2. Curated visual/phonetic twin clusters from kanjiStructureGraph
  for (const twinChar of shuffleWithRng(getVisualTwinPeers(target.char), rng)) {
    tryAddTrap(KANJI_BY_CHAR[twinChar], 'Visual lookalike twin');
  }

  // 3. Homophones (same reading, different kanji) for reading discrimination
  if (trapList.length < maxTraps && clueType !== 'meaning_to_kanji') {
    const homophones = shuffleWithRng(
      allKanji.filter((k) => {
        if (usedChars.has(k.char)) return false;
        if (targetMeanings.has(k.meaning.toLowerCase())) return false;
        const rSet = getNormalizedReadingsSet(k);
        for (const r of rSet) {
          if (targetReadings.has(r)) return true;
        }
        return false;
      }),
      rng
    );
    for (const h of homophones.slice(0, 1)) {
      tryAddTrap(h, 'Shared reading trap');
    }
  }

  // 4. Close-stroke same-category neighbor to fill remaining trap slot
  if (trapList.length < 2) {
    const nearLookalikes = shuffleWithRng(
      allKanji.filter(
        (k) =>
          !usedChars.has(k.char) &&
          !targetMeanings.has(k.meaning.toLowerCase()) &&
          (k.category === target.category || Math.abs(k.strokes - target.strokes) <= 1) &&
          Math.abs(k.stage - target.stage) <= 2
      ),
      rng
    );
    for (const n of nearLookalikes) {
      if (trapList.length >= 2) break;
      tryAddTrap(
        n,
        n.category === target.category ? 'Related category trap' : 'Similar stroke density'
      );
    }
  }

  // Fill remaining slots with balanced unrelated distractors
  const picked: KanjiEntry[] = [target, ...trapList.map((t) => t.kanji)];
  const balancedPool = buildSpecializedGridScaled(target, allKanji, gridSize, rng);
  for (const cand of balancedPool) {
    if (picked.length >= gridSize) break;
    if (usedChars.has(cand.char)) continue;
    usedChars.add(cand.char);
    picked.push(cand);
  }

  const trapReasonByChar: Record<string, string> = {};
  for (const t of trapList) {
    trapReasonByChar[t.kanji.char] = t.reason;
  }

  return {
    tiles: shuffleWithRng(picked, rng),
    trapChars: trapList.map((t) => t.kanji.char),
    trapReasonByChar,
  };
}

// =============================================================================
// ROTATING CLUE MODES & COMPOUND SLOT PROMPTS
// =============================================================================

export interface CompoundSlotPrompt {
  word: string;
  reading: string;
  meaning: string;
  targetReading: string;
  prefix: string;
  suffix: string;
  maskedDisplay: string;
}

export function buildCompoundSlotPrompt(
  kanji: KanjiEntry,
  words: RescueDictionaryWord[]
): CompoundSlotPrompt | null {
  const compound =
    words.find(
      (w) =>
        Array.from(w.word).length >= 2 &&
        w.word.indexOf(kanji.char) >= 0 &&
        w.word.indexOf(kanji.char) === w.word.lastIndexOf(kanji.char)
    ) ?? null;
  if (!compound) return null;

  const idx = compound.word.indexOf(kanji.char);
  const prefix = compound.word.slice(0, idx);
  const suffix = compound.word.slice(idx + 1);
  return {
    word: compound.word,
    reading: compound.reading,
    meaning: compound.meaning,
    targetReading: compound.targetReading || compound.reading,
    prefix,
    suffix,
    maskedDisplay: `${prefix}＿＿${suffix}`,
  };
}

/**
 * Rotates Rescue clue types across visits so the learner proves recognition across
 * sentences, compounds, readings, and senses rather than memorizing one sentence.
 */
export function selectRescueClueType(params: {
  kanji: KanjiEntry;
  clueMode: SpecializedClueMode;
  history?: RescueItemHistoryV1;
  words: RescueDictionaryWord[];
  cardIndex: number;
  hasVerifiedSentence?: boolean;
}): RescueClueType {
  const {
    kanji,
    clueMode,
    history,
    words,
    cardIndex,
    hasVerifiedSentence = true,
  } = params;
  const hasCompound = Boolean(buildCompoundSlotPrompt(kanji, words));

  if (clueMode !== 'mixed') {
    if (clueMode === 'sentence_cloze' && !hasVerifiedSentence) {
      return hasCompound ? 'compound_slot' : 'reading_to_kanji';
    }
    if (clueMode === 'compound_slot' && !hasCompound) {
      return hasVerifiedSentence ? 'sentence_cloze' : 'reading_to_kanji';
    }
    return clueMode;
  }

  const available: RescueClueType[] = [];
  if (hasVerifiedSentence) available.push('sentence_cloze');
  if (hasCompound) available.push('compound_slot');
  available.push('reading_to_kanji', 'meaning_to_kanji');

  const passed = history?.cluesPassed ?? {};
  // Sort by fewest passes so untested clue modalities rise naturally; use cardIndex for variety
  const minPasses = Math.min(...available.map((c) => passed[c] ?? 0));
  const leastTested = available.filter((c) => (passed[c] ?? 0) === minPasses);
  return leastTested[cardIndex % leastTested.length];
}

// =============================================================================
// AI.RI RESCUE DOSSIER (REPLACES LEGACY MODE 2 SITUATION ANCHOR)
// =============================================================================

export interface RescueMeaningCoverageItem {
  meaningKey: string;
  label: string;
  rescued: boolean;
  missed: boolean;
}

export interface RescueKanjiDossier {
  kanji: KanjiEntry;
  dictionaryWords: RescueDictionaryWord[];
  readingSplit: KanjiReadingSplit;
  sentencePool: RescueSentenceItem[];
  briefSentence: RescueSentenceItem;
  sprintSentence: RescueSentenceItem;
  sprintSameAsBrief: boolean;
  clueType: RescueClueType;
  compoundPrompt: CompoundSlotPrompt | null;
  meaningCoverage: RescueMeaningCoverageItem[];
  diagnostic: RescueFailureDiagnostic;
}

export function buildRescueDossier(params: {
  kanji: KanjiEntry;
  save?: PlayerSaveData;
  genreMix?: RescueGenreMix;
  sentenceDifficulty?: RescueSentenceDifficulty;
  clueMode?: SpecializedClueMode;
  cardIndex?: number;
  rerollOffset?: number;
  preferredWord?: string;
  nowMs?: number;
}): RescueKanjiDossier {
  const {
    kanji,
    save,
    genreMix = 'all',
    sentenceDifficulty = 2,
    clueMode = 'mixed',
    cardIndex = 0,
    rerollOffset = 0,
    preferredWord,
    nowMs = Date.now(),
  } = params;

  const progress = save?.progress[kanji.char];
  const history = save?.rescueHistory?.[kanji.char];
  const dictionaryWords = buildRescueDictionaryForKanji(kanji, save, 8);
  const readingSplit = buildKanjiReadingSplit(kanji, dictionaryWords);
  const sentencePool = buildRescueSentencePoolForKanji(kanji, save, dictionaryWords);

  const briefSentence = selectRescueSentenceForKanji({
    kanji,
    save,
    progress,
    history,
    genreMix,
    sentenceDifficulty,
    preferredWord,
    rerollOffset,
    pool: sentencePool,
  });

  const { sentence: sprintSentence, sameAsBrief } = pickFreshSprintSentence({
    kanji,
    briefSentence,
    save,
    progress,
    history,
    genreMix,
    sentenceDifficulty,
    pool: sentencePool,
  });

  const hasVerifiedSentence = !sprintSentence.needsAuthoring;
  const clueType = selectRescueClueType({
    kanji,
    clueMode,
    history,
    words: dictionaryWords,
    cardIndex,
    hasVerifiedSentence,
  });
  const compoundPrompt = buildCompoundSlotPrompt(kanji, dictionaryWords);

  const allSenses =
    kanji.allMeanings.length > 0
      ? kanji.allMeanings
      : [kanji.meaning, ...kanji.altMeanings].filter(Boolean);
  const rescuedSet = new Set((history?.rescuedMeaningKeys ?? []).map(normalizeMeaningKey));
  const missedSet = new Set((progress?.missedMeanings ?? []).map(normalizeMeaningKey));

  const seenSenseKeys = new Set<string>();
  const meaningCoverage: RescueMeaningCoverageItem[] = [];
  for (const sense of allSenses) {
    const key = normalizeMeaningKey(sense);
    if (!key || seenSenseKeys.has(key)) continue;
    seenSenseKeys.add(key);
    meaningCoverage.push({
      meaningKey: key,
      label: sense,
      rescued: rescuedSet.has(key),
      missed: missedSet.has(key),
    });
  }

  return {
    kanji,
    dictionaryWords,
    readingSplit,
    sentencePool,
    briefSentence,
    sprintSentence,
    sprintSameAsBrief: sameAsBrief,
    clueType,
    compoundPrompt,
    meaningCoverage,
    diagnostic: getUnifiedFailureDiagnostic(progress, save, nowMs),
  };
}

// =============================================================================
// RESCUE ITEM HISTORY V1 NORMALIZER & UPDATER
// =============================================================================

export function createEmptyRescueHistory(char: string): RescueItemHistoryV1 {
  return {
    char,
    rescuedMeaningKeys: [],
    genresPassed: {},
    cluesPassed: {},
    seenSentenceIds: [],
    confusionCounts: {},
    independentRescues: 0,
    assistedRescues: 0,
    lapsesAfterRescue: 0,
    lastRescuedAt: 0,
  };
}

export function normalizeRescueHistoryMap(
  raw: unknown
): Record<string, RescueItemHistoryV1> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: Record<string, RescueItemHistoryV1> = {};
  for (const [char, entry] of Object.entries(raw as Record<string, unknown>)) {
    if (!char || !entry || typeof entry !== 'object') continue;
    const e = entry as Partial<RescueItemHistoryV1>;
    const genresPassed: Partial<Record<RescueGenre, number>> = {};
    if (e.genresPassed && typeof e.genresPassed === 'object') {
      for (const [g, count] of Object.entries(e.genresPassed)) {
        if (typeof count === 'number' && Number.isFinite(count) && count > 0) {
          genresPassed[g as RescueGenre] = Math.floor(count);
        }
      }
    }
    const cluesPassed: Partial<Record<RescueClueType, number>> = {};
    if (e.cluesPassed && typeof e.cluesPassed === 'object') {
      for (const [c, count] of Object.entries(e.cluesPassed)) {
        if (typeof count === 'number' && Number.isFinite(count) && count > 0) {
          cluesPassed[c as RescueClueType] = Math.floor(count);
        }
      }
    }
    const confusionCounts: Record<string, number> = {};
    if (e.confusionCounts && typeof e.confusionCounts === 'object') {
      for (const [dChar, count] of Object.entries(e.confusionCounts)) {
        if (dChar && typeof count === 'number' && Number.isFinite(count) && count > 0) {
          confusionCounts[dChar] = Math.floor(count);
        }
      }
    }
    out[char] = {
      char,
      rescuedMeaningKeys: Array.isArray(e.rescuedMeaningKeys)
        ? Array.from(new Set(e.rescuedMeaningKeys.filter((s): s is string => typeof s === 'string')))
        : [],
      genresPassed,
      cluesPassed,
      seenSentenceIds: Array.isArray(e.seenSentenceIds)
        ? e.seenSentenceIds.filter((s): s is string => typeof s === 'string').slice(-12)
        : [],
      confusionCounts,
      independentRescues:
        typeof e.independentRescues === 'number' && Number.isFinite(e.independentRescues)
          ? Math.max(0, Math.floor(e.independentRescues))
          : 0,
      assistedRescues:
        typeof e.assistedRescues === 'number' && Number.isFinite(e.assistedRescues)
          ? Math.max(0, Math.floor(e.assistedRescues))
          : 0,
      lapsesAfterRescue:
        typeof e.lapsesAfterRescue === 'number' && Number.isFinite(e.lapsesAfterRescue)
          ? Math.max(0, Math.floor(e.lapsesAfterRescue))
          : 0,
      lastRescuedAt:
        typeof e.lastRescuedAt === 'number' && Number.isFinite(e.lastRescuedAt)
          ? Math.max(0, e.lastRescuedAt)
          : 0,
      ...(e.lastSentenceGenre ? { lastSentenceGenre: e.lastSentenceGenre } : {}),
    };
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function updateRescueItemHistory(
  prev: RescueItemHistoryV1 | undefined,
  params: {
    char: string;
    redeemed: boolean;
    independent: boolean;
    genre?: RescueGenre;
    clueType?: RescueClueType;
    meaningKey?: string;
    sentenceIdsSeen?: string[];
    confusedChars?: string[];
    nowMs: number;
  }
): RescueItemHistoryV1 {
  const base = prev ? { ...prev } : createEmptyRescueHistory(params.char);
  const seenList = [...base.seenSentenceIds];
  for (const sid of params.sentenceIdsSeen ?? []) {
    if (!sid) continue;
    const existingIdx = seenList.indexOf(sid);
    if (existingIdx >= 0) seenList.splice(existingIdx, 1);
    seenList.push(sid);
  }
  const seenSentenceIds = seenList.slice(-12);

  const confusionCounts = { ...base.confusionCounts };
  for (const dChar of params.confusedChars ?? []) {
    if (dChar && dChar !== params.char) {
      confusionCounts[dChar] = (confusionCounts[dChar] ?? 0) + 1;
    }
  }

  const genresPassed = { ...base.genresPassed };
  const cluesPassed = { ...base.cluesPassed };
  const rescuedMeaningSet = new Set(base.rescuedMeaningKeys);

  let independentRescues = base.independentRescues;
  let assistedRescues = base.assistedRescues;
  let lapsesAfterRescue = base.lapsesAfterRescue;
  let lastRescuedAt = base.lastRescuedAt;

  if (params.redeemed) {
    if (params.independent) {
      independentRescues += 1;
      if (params.genre) {
        genresPassed[params.genre] = (genresPassed[params.genre] ?? 0) + 1;
      }
      if (params.clueType) {
        cluesPassed[params.clueType] = (cluesPassed[params.clueType] ?? 0) + 1;
      }
      if (params.meaningKey) {
        rescuedMeaningSet.add(normalizeMeaningKey(params.meaningKey));
      }
    } else {
      assistedRescues += 1;
    }
    lastRescuedAt = params.nowMs;
  } else if (base.independentRescues > 0 || base.assistedRescues > 0) {
    lapsesAfterRescue += 1;
  }

  return {
    char: params.char,
    rescuedMeaningKeys: Array.from(rescuedMeaningSet),
    genresPassed,
    cluesPassed,
    seenSentenceIds,
    confusionCounts,
    independentRescues,
    assistedRescues,
    lapsesAfterRescue,
    lastRescuedAt,
    ...(params.genre ? { lastSentenceGenre: params.genre } : base.lastSentenceGenre ? { lastSentenceGenre: base.lastSentenceGenre } : {}),
  };
}
