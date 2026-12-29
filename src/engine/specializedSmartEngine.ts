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
import type {
  ConstituentKanjiReading,
  RescueBlitzFormat,
  RescuePracticeConfig,
  RescueSentenceRecipe,
  SavedRescueSentenceV1,
} from '../types/rescueWorkshop';
import { cleanReading, containsKanji, katakanaToHiragana, romajiToHiragana } from '../utils/japanese';
import { buildDistractorReadingsForSentence } from './rescueWorkshopEngine';
import { findTargetVocabSpanInSentence } from './rescueCollectionEngine';
import { fsrsRetrievability } from './fsrs45';
import { computeSpecializedMasteryXp } from './masteryXp';
import { MODE2_PSYCHOMETRIC_CONFIG } from './mode2Psychometrics';
import {
  analyzeCompoundConstituentReadings,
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
import { getLatestMode1Observation, isKanjiStruggling, SPECIALIZED_UNLOCK_THRESHOLD } from './scoring';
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
  const reasons = save ? getRescueCandidateReasons(progress.char, save) : [];
  const consecutiveLosses = reasons.includes('mode1') ? progress.mode1ConsecutiveLosses ?? 0 : 0;
  const retrievability = getMode1Retrievability(progress, nowMs);
  const retrievabilityPct = retrievability === null ? null : Math.round(retrievability * 100);
  const topConfusion = getTopConfusionPartner(progress.char, save);
  const sourceLabel = reasons.map((reason) => RESCUE_CANDIDATE_REASON_LABELS[reason]).join(' · ') || 'Workshop practice';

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
  const summaryLine = parts.length > 0 ? `${sourceLabel}: ${parts.join(' · ')}.` : `${sourceLabel}.`;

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

export type RescueCandidateReason = 'mode1' | 'field_archive' | 'fude' | 'focus';

export const RESCUE_CANDIDATE_REASON_LABELS: Record<RescueCandidateReason, string> = {
  mode1: 'Forge recall gap',
  field_archive: 'Field Archive lapse',
  fude: 'Fude blind exam gap',
  focus: 'Focused review',
};

function getActiveFieldLapseChars(save?: PlayerSaveData): Set<string> {
  const chars = new Set<string>();
  for (const entry of save?.fieldArchive?.entries ?? []) {
    // FSRS keeps lifetime lapses even after a successful relearning review.
    if (!entry.deletedAt && entry.srs.state === 'learning' && entry.srs.reps === 0 && entry.srs.lapses > 0) {
      for (const char of entry.kanjiChars) chars.add(char);
    }
  }
  return chars;
}

function hasActiveBlindWritingGap(p?: KanjiProgress): boolean {
  const history = p?.viterbiHistory ?? [];
  for (let i = history.length - 1; i >= 0; i--) {
    const observation = history[i];
    if (observation.mode === 'writing' && observation.isHardCrucible && !observation.usedHint) {
      return observation.lost || !observation.correct;
    }
  }
  // With no retained blind result, only a never-passed blind exam establishes a gap.
  return (p?.writingBlindExamAttempts ?? 0) > 0 && (p?.writingBlindExamPasses ?? 0) === 0;
}

function classifyRescueCandidate(
  progress: KanjiProgress | undefined,
  fieldLapse: boolean,
  focused: boolean
): RescueCandidateReason[] {
  const reasons: RescueCandidateReason[] = [];
  if (focused) reasons.push('focus');
  if (isKanjiStruggling(progress)) reasons.push('mode1');
  if (fieldLapse) reasons.push('field_archive');
  if (hasActiveBlindWritingGap(progress)) reasons.push('fude');
  return reasons;
}

export function getRescueCandidateReasons(
  char: string,
  save: PlayerSaveData,
  focusChars: readonly string[] = []
): RescueCandidateReason[] {
  return classifyRescueCandidate(save.progress[char], getActiveFieldLapseChars(save).has(char), focusChars.includes(char));
}

function getMode1Retrievability(p: KanjiProgress | undefined, nowMs: number): number | null {
  const testedAt = getLatestMode1Observation(p)?.timestamp ?? 0;
  const stability = p?.mode1FsrsStabilityDays ?? 0;
  return testedAt > 0 && stability > 0
    ? fsrsRetrievability(Math.max(0, (nowMs - testedAt) / 86_400_000), stability)
    : null;
}

/** Rank admitted kanji by explicit focus, active gaps, and verified Mode 1 decay. */
export function prioritizeRescueQueue(
  candidates: KanjiEntry[],
  save?: PlayerSaveData,
  focusChars: readonly string[] = [],
  nowMs: number = Date.now()
): KanjiEntry[] {
  const focusOrder = new Map(focusChars.map((ch, i) => [ch, i]));
  const fieldLapseChars = getActiveFieldLapseChars(save);
  return candidates
    .map((kanji) => {
      const p = save?.progress[kanji.char];
      const focusIndex = focusOrder.get(kanji.char);
      const reasons = classifyRescueCandidate(p, fieldLapseChars.has(kanji.char), focusIndex !== undefined);
      const mode1 = reasons.includes('mode1')
        ? Math.min(35, (p?.mode1ConsecutiveLosses ?? 0) * 12) + Math.min(30, (p?.mode1EwmaMisses ?? 0) * 10)
        : 0;
      const field = reasons.includes('field_archive') ? 18 : 0;
      const fude = reasons.includes('fude') ? 14 : 0;
      const decay = Math.round((1 - (getMode1Retrievability(p, nowMs) ?? 1)) * 32);
      return { kanji, focus: focusIndex ?? Number.MAX_SAFE_INTEGER, score: mode1 + field + fude + decay };
    })
    .sort((a, b) => a.focus - b.focus || b.score - a.score || a.kanji.strokes - b.kanji.strokes)
    .map(({ kanji }) => kanji);
}

/**
 * Gathers all active Rescue candidates across Mode 1 struggles, lapsed Field Archive
 * words, Fude blind exam fails, and explicit Observatory / Daily Commission focusChars.
 */
export function collectUnifiedRescueCandidates(
  allKanji: KanjiEntry[],
  save: PlayerSaveData,
  focusChars: readonly string[] = [],
  maxCount: number = 30,
  nowMs: number = Date.now()
): KanjiEntry[] {
  const focusedChars = new Set(focusChars);
  const fieldLapseChars = getActiveFieldLapseChars(save);
  const candidates = new Map<string, KanjiEntry>();
  for (const kanji of allKanji) {
    if (classifyRescueCandidate(save.progress[kanji.char], fieldLapseChars.has(kanji.char), focusedChars.has(kanji.char)).length) {
      candidates.set(kanji.char, kanji);
    }
  }
  for (const char of focusedChars) {
    if (!candidates.has(char) && Object.hasOwn(KANJI_BY_CHAR, char)) candidates.set(char, KANJI_BY_CHAR[char]);
  }
  return prioritizeRescueQueue([...candidates.values()], save, [...focusedChars], nowMs).slice(0, maxCount);
}

export function getRescueWorkshopAvailability(allKanji: KanjiEntry[], save: PlayerSaveData) {
  const active = collectUnifiedRescueCandidates(allKanji, save, [], Infinity);
  const savedCount = (save.rescueSentences?.items ?? []).filter((item) => !item.deletedAt).length;
  return {
    active,
    savedCount,
    unlocked: active.length >= SPECIALIZED_UNLOCK_THRESHOLD || savedCount > 0,
  };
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
      ...(Array.isArray(e.independentlyRecalledSentenceIds)
        ? {
            independentlyRecalledSentenceIds: Array.from(
              new Set(
                e.independentlyRecalledSentenceIds.filter(
                  (s): s is string => typeof s === 'string' && Boolean(s)
                )
              )
            ).slice(-80),
          }
        : {}),
      ...(Array.isArray(e.transferWordsPassed)
        ? {
            transferWordsPassed: Array.from(
              new Set(
                e.transferWordsPassed.filter((s): s is string => typeof s === 'string' && Boolean(s))
              )
            ).slice(-40),
          }
        : {}),
      ...(typeof e.readingChallengesPassed === 'number' && Number.isFinite(e.readingChallengesPassed)
        ? { readingChallengesPassed: Math.max(0, Math.floor(e.readingChallengesPassed)) }
        : {}),
      ...(typeof e.readingChallengesFailed === 'number' && Number.isFinite(e.readingChallengesFailed)
        ? { readingChallengesFailed: Math.max(0, Math.floor(e.readingChallengesFailed)) }
        : {}),
      ...(typeof e.recoveredRescues === 'number' && Number.isFinite(e.recoveredRescues)
        ? { recoveredRescues: Math.max(0, Math.floor(e.recoveredRescues)) }
        : {}),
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
    clean?: boolean;
    genre?: RescueGenre;
    clueType?: RescueClueType;
    meaningKey?: string;
    sentenceIdsSeen?: string[];
    confusedChars?: string[];
    blitzFormat?: RescueBlitzFormat;
    sentenceId?: string;
    vocabSurface?: string;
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
  const recalledSentenceSet = new Set(base.independentlyRecalledSentenceIds ?? []);
  const transferWordSet = new Set(base.transferWordsPassed ?? []);
  let readingChallengesPassed = base.readingChallengesPassed ?? 0;
  let readingChallengesFailed = base.readingChallengesFailed ?? 0;
  let recoveredRescues = base.recoveredRescues ?? 0;

  let independentRescues = base.independentRescues;
  let assistedRescues = base.assistedRescues;
  let lapsesAfterRescue = base.lapsesAfterRescue;
  let lastRescuedAt = base.lastRescuedAt;

  // Backward-compatible default: when caller omits `clean`, treat `independent` as clean.
  const isCleanPass = params.clean !== undefined ? params.clean : params.independent;

  if (params.redeemed) {
    if (params.independent && isCleanPass) {
      independentRescues += 1;
      if (params.genre) {
        genresPassed[params.genre] = (genresPassed[params.genre] ?? 0) + 1;
      }
      if (params.clueType) {
        cluesPassed[params.clueType] = (cluesPassed[params.clueType] ?? 0) + 1;
      }
      if (params.meaningKey && params.blitzFormat !== 'reading_challenge') {
        rescuedMeaningSet.add(normalizeMeaningKey(params.meaningKey));
      }
      if (
        params.sentenceId &&
        (params.blitzFormat === 'format1_cloze' ||
          params.blitzFormat === 'format2_transfer' ||
          !params.blitzFormat)
      ) {
        recalledSentenceSet.add(params.sentenceId);
      }
      if (params.blitzFormat === 'format2_transfer' && params.vocabSurface) {
        transferWordSet.add(params.vocabSurface);
      }
      if (params.blitzFormat === 'reading_challenge') {
        readingChallengesPassed += 1;
      }
    } else if (params.independent && !isCleanPass) {
      // Wrong-then-right recovered pass: record separately, NEVER inflate independent mastery/unlocks!
      recoveredRescues += 1;
    } else {
      assistedRescues += 1;
    }
    lastRescuedAt = params.nowMs;
  } else {
    if (base.independentRescues > 0 || base.assistedRescues > 0) {
      lapsesAfterRescue += 1;
    }
    if (params.blitzFormat === 'reading_challenge') {
      readingChallengesFailed += 1;
    }
  }

  return {
    char: params.char,
    rescuedMeaningKeys: Array.from(rescuedMeaningSet),
    genresPassed,
    cluesPassed,
    seenSentenceIds,
    ...(recalledSentenceSet.size > 0
      ? { independentlyRecalledSentenceIds: Array.from(recalledSentenceSet).slice(-80) }
      : {}),
    ...(transferWordSet.size > 0
      ? { transferWordsPassed: Array.from(transferWordSet).slice(-40) }
      : {}),
    ...(readingChallengesPassed > 0 ? { readingChallengesPassed } : {}),
    ...(readingChallengesFailed > 0 ? { readingChallengesFailed } : {}),
    ...(recoveredRescues > 0 ? { recoveredRescues } : {}),
    confusionCounts,
    independentRescues,
    assistedRescues,
    lapsesAfterRescue,
    lastRescuedAt,
    ...(params.genre ? { lastSentenceGenre: params.genre } : base.lastSentenceGenre ? { lastSentenceGenre: base.lastSentenceGenre } : {}),
  };
}

// =============================================================================
// RESCUE WORKSHOP BLITZ ROUND BUILDER (FORMAT 1 / FORMAT 2 / READING CHALLENGE)
// =============================================================================

export interface WorkshopBlitzTile {
  id: string;
  label: string;
  isCorrect: boolean;
  /** Non-empty only for kanji cloze/transfer tiles */
  kanjiChar?: string;
  sublabel?: string;
  trapReason?: string;
}

export interface WorkshopBlitzRound {
  id: string;
  format: RescueBlitzFormat;
  sentence: SavedRescueSentenceV1;
  lockedRecipe: RescueSentenceRecipe;
  /** Target kanji blanked in Format 1/2, or null for kana-only items */
  targetKanji: string | null;
  isKanaOnly: boolean;
  vocabSurface: string;
  correctAnswer: string;
  /** Sentence split into prefix + blank/highlight + suffix for crisp uniform rendering */
  promptPrefix: string;
  promptTarget: string;
  promptSuffix: string;
  tiles: WorkshopBlitzTile[];
  constituentReadings: ConstituentKanjiReading[];
}

function deterministicShuffle<T>(arr: T[], seed: number): T[] {
  const out = [...arr];
  let s = seed | 0;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) | 0;
    const j = Math.abs(s) % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const KANA_DISTRACTOR_POOL: readonly string[] = [
  'ちょっと', 'やっぱり', 'さっそく', 'ちゃんと', 'なかなか', 'とりあえず',
  'ゆっくり', 'はっきり', 'ちょうど', 'ぴったり', 'すっきり', 'うっかり',
  'わざわざ', 'せっかく', 'いきなり', 'ようやく', 'もちろん', 'たぶん',
];

// Match the actual highlighted conjugation. Keep the dictionary reading
// unchanged for word identity and for the verified individual kanji split.
export function readingForSpan(sentence: SavedRescueSentenceV1, spanText: string): string {
  const dictionary = katakanaToHiragana(sentence.vocabReading);
  const word = sentence.vocabSurface;
  if (spanText === word) return dictionary;
  if (sentence.isKanaOnly) return katakanaToHiragana(spanText);
  const ending = word.match(/[ぁ-ゖ]+$/u)?.[0];
  if (!ending || !dictionary.endsWith(ending)) return dictionary;
  const stem = word.slice(0, -ending.length);
  if (!spanText.startsWith(stem)) return dictionary;
  const suffix = spanText.slice(stem.length);
  // 来る changes the sound of its kanji as well as the written ending.
  if (word === '来る' && dictionary === 'くる') {
    const kana = katakanaToHiragana(sentence.fullHiragana);
    const initial = ['き','こ','く'].find(k => kana.includes(k + suffix));
    if (initial) return initial + suffix;
  }
  return dictionary.slice(0, -ending.length) + suffix;
}

/**
 * Builds a single uniform Blitz round strictly from a saved personal sentence and locked recipe.
 * - `format1_cloze`: Uniform timed cloze (target kanji blanked inside sentence, 10 or 12 tiles).
 * - `format2_transfer`: Contextual transfer cloze using a DIFFERENT word containing targetKanji.
 * - `reading_challenge`: Contextual furigana selection (vocabSurface shown, reading blanked).
 */
export function buildWorkshopBlitzRound(params: {
  format: RescueBlitzFormat;
  sentence: SavedRescueSentenceV1;
  lockedRecipe: RescueSentenceRecipe;
  gridSize?: 10 | 12;
  allKanjiPool?: KanjiEntry[];
  seed?: number;
}): WorkshopBlitzRound {
  const { format, sentence, lockedRecipe } = params;
  const gridSize = params.gridSize === 12 ? 12 : 10;
  const seed = params.seed ?? 42;
  const jp = sentence.sentenceJp;
  const vocab = sentence.vocabSurface;

  if (format === 'reading_challenge') {
    const span = findTargetVocabSpanInSentence(
      jp,
      vocab,
      sentence.targetKanji,
      sentence.isKanaOnly
    );
    const promptPrefix = span ? jp.slice(0, span.start) : '';
    const promptTarget = span ? span.matchedText : vocab;
    const promptSuffix = span ? jp.slice(span.end) : '';
    const correctReading = readingForSpan(sentence, promptTarget);
    const distractors = buildDistractorReadingsForSentence({
      vocabSurface: promptTarget,
      vocabReading: correctReading,
      existing: sentence.distractorReadings,
    });
    const rawTiles: WorkshopBlitzTile[] = [
      { id: `rc-ok-${correctReading}`, label: correctReading, isCorrect: true },
      ...distractors.slice(0, 7).map((d, i) => ({
        id: `rc-d-${i}-${d}`,
        label: d,
        isCorrect: false,
      })),
    ];
    return {
      id: `wb-${format}-${sentence.id}`,
      format,
      sentence,
      lockedRecipe: { ...lockedRecipe },
      targetKanji: sentence.targetKanji,
      isKanaOnly: sentence.isKanaOnly,
      vocabSurface: vocab,
      correctAnswer: correctReading,
      promptPrefix,
      promptTarget,
      promptSuffix,
      tiles: deterministicShuffle(rawTiles, seed + sentence.id.length),
      constituentReadings: analyzeCompoundConstituentReadings(vocab, sentence.vocabReading),
    };
  }

  // Format 1 Cloze & Format 2 Transfer Cloze (blank out exact targetKanji or kana-only vocab)
  if (sentence.isKanaOnly || (!lockedRecipe.targetKanji && !sentence.targetKanji) || !containsKanji(vocab)) {
    const span = findTargetVocabSpanInSentence(jp, vocab, null, true);
    const promptPrefix = span ? jp.slice(0, span.start) : '';
    const promptTarget = span ? span.matchedText : vocab;
    const promptSuffix = span ? jp.slice(span.end) : '';
    const distractors = KANA_DISTRACTOR_POOL.filter((w) => w !== promptTarget && w !== vocab).slice(0, gridSize - 1);
    const rawTiles: WorkshopBlitzTile[] = [
      { id: `kana-ok-${vocab}`, label: promptTarget, isCorrect: true },
      ...distractors.map((w, i) => ({ id: `kana-d-${i}-${w}`, label: w, isCorrect: false })),
    ];
    return {
      id: `wb-${format}-${sentence.id}`,
      format,
      sentence,
      lockedRecipe: { ...lockedRecipe },
      targetKanji: null,
      isKanaOnly: true,
      vocabSurface: vocab,
      correctAnswer: promptTarget,
      promptPrefix,
      promptTarget,
      promptSuffix,
      tiles: deterministicShuffle(rawTiles, seed + vocab.length),
      constituentReadings: [],
    };
  }

  // CRITICAL INTEGRITY: Format 2 MUST assess lockedRecipe.targetKanji INSIDE vocabSurface (never 駅 when testing 待!)
  const targetChar =
    format === 'format2_transfer'
      ? lockedRecipe.targetKanji ?? sentence.targetKanji!
      : sentence.targetKanji ?? lockedRecipe.targetKanji!;
  if (!vocab.includes(targetChar)) {
    throw new Error(
      `Transfer target integrity violation: vocabulary 「${vocab}」 does not contain target kanji 「${targetChar}」.`
    );
  }
  const targetEntry = KANJI_BY_CHAR[targetChar];
  // Locate targetChar strictly inside the matched vocab span (supporting inflected forms like 待って!)
  const span = findTargetVocabSpanInSentence(jp, vocab, targetChar, false);
  if (!span) {
    throw new Error(
      `Playability violation: sentence 「${jp}」 does not contain playable vocabulary 「${vocab}」 for 「${targetChar}」.`
    );
  }
  const charInSpanIdx = span.matchedText.indexOf(targetChar);
  const blankIdx = span.start + charInSpanIdx;

  const promptPrefix = jp.slice(0, blankIdx);
  const promptTarget = targetChar;
  const promptSuffix = jp.slice(blankIdx + targetChar.length);

  let gridTiles: KanjiEntry[] = [];
  let trapReasons: Record<string, string> = {};
  if (targetEntry) {
    const grid = buildConfusionPairRescueGrid({
      target: targetEntry,
      gridSize,
      allKanji: params.allKanjiPool ?? Object.values(KANJI_BY_CHAR),
      clueType: format === 'format2_transfer' ? 'transfer_cloze' : 'sentence_cloze',
    });
    gridTiles = grid.tiles;
    trapReasons = grid.trapReasonByChar;
  }

  const tiles: WorkshopBlitzTile[] = gridTiles.map((k) => ({
    id: `k-${k.char}`,
    label: k.char,
    kanjiChar: k.char,
    isCorrect: k.char === targetChar,
    ...(trapReasons[k.char] ? { trapReason: trapReasons[k.char] } : {}),
  }));

  return {
    id: `wb-${format}-${sentence.id}`,
    format,
    sentence,
    lockedRecipe: { ...lockedRecipe },
    targetKanji: targetChar,
    isKanaOnly: false,
    vocabSurface: vocab,
    correctAnswer: targetChar,
    promptPrefix,
    promptTarget,
    promptSuffix,
    tiles,
    constituentReadings: sentence.constituentReadings,
  };
}

export type WorkshopAiriEvent =
  | 'workshop_open'
  | 'generated'
  | 'refined_simpler'
  | 'refined_harder'
  | 'saved'
  | 'feedback_saved'
  | 'recipe_locked'
  | 'format1_start'
  | 'format2_start'
  | 'reading_start'
  | 'correct_fast'
  | 'correct'
  | 'wrong'
  | 'timeout';

const WORKSHOP_AIRI_LINES: Record<WorkshopAiriEvent, readonly string[]> = {
  workshop_open: [
    '「練習したい単語と難易度を選んで。そこから始めよう。」',
    '「準備完了。欲しい文を、自分で組もう。」',
  ],
  generated: [
    '「生成完了。……響きと意味、確かめて。」',
    '「新しい一文、用意した。次はどうする？」',
  ],
  refined_simpler: [
    '「少し軽くした。……条件はそのまま。」',
    '「文法を整理した。読みやすくなったはず。」',
  ],
  refined_harder: [
    '「密度を上げた。……試してみる？」',
    '「もう一段、深くした。条件は固定のまま。」',
  ],
  saved: [
    '「記録済み。……保存だけでは、習得扱いじゃないよ。」',
    '「保管した。本番の想起で、証明して。」',
  ],
  feedback_saved: [
    '「評価、受け取った。次回の調整に参考にする。」',
    '「記録した。……難易度設定は、君の選択が優先。」',
  ],
  recipe_locked: [
    '「条件固定。……途中で逃げ道はないよ。」',
    '「レシピ確定。集中して。」',
  ],
  format1_start: [
    '「形式一。……穴埋めに、迷わず答えて。」',
    '「開始。空欄に入る一字を見抜いて。」',
  ],
  format2_start: [
    '「形式二。……別の語彙でも、同じ漢字を捉えて。」',
    '「応用転移。文脈が変わっても、見失わないで。」',
  ],
  reading_start: [
    '「読み挑戦。……文脈に合った仮名を選んで。」',
    '「漢字は出ている。正しい音だけ、引き出して。」',
  ],
  correct_fast: [
    '「速い。……計算通り。」',
    '「即答。いい反応。」',
    '「正確、かつ迅速。」',
  ],
  correct: [
    '「正解。次。」',
    '「よし、通った。」',
    '「的確。その調子。」',
  ],
  wrong: [
    '「違う。……もう一度。」',
    '「外したね。形と文脈、見て。」',
    '「惜しい。落ち着いて。」',
  ],
  timeout: [
    '「時間切れ。……次は迷わず。」',
    '「遅れた。記録したよ。」',
  ],
};

export function getWorkshopAiriLine(event: WorkshopAiriEvent, seed: number = 0): string {
  const pool = WORKSHOP_AIRI_LINES[event];
  return pool[Math.abs(seed) % pool.length];
}

// =============================================================================
// UNTIMED PRE-BLITZ PRACTICE MODE ENGINE (ZERO LEARNING-ENGINE CREDIT)
// =============================================================================

export interface PracticeDrillCard {
  id: string;
  sentence: SavedRescueSentenceV1;
  targetKanji: string | null;
  vocabSurface: string;
  matchedSpanText: string;
  promptPrefix: string;
  /** Visible text inside the blank slot BEFORE answering (empty when blanked) */
  promptBlankDisplay: string;
  promptSuffix: string;
  expectedAnswer: string;
  acceptedTypedAnswers: string[];
  tiles: WorkshopBlitzTile[];
  constituentReadings: ConstituentKanjiReading[];
  config: RescuePracticeConfig;
  effectiveBlankScope: RescuePracticeConfig['blankScope'];
}

/**
 * Deterministic shuffle + greedy largest-remaining-bucket ordering so the exact
 * same `vocabSurface` NEVER appears back-to-back when >= 2 distinct words exist.
 * The same `targetKanji` MAY appear consecutively across different words.
 */
export function orderPracticeSentencesNoConsecutiveWord(
  sentences: SavedRescueSentenceV1[],
  seed: number = 17
): SavedRescueSentenceV1[] {
  if (sentences.length <= 1) return [...sentences];
  const buckets = new Map<string, SavedRescueSentenceV1[]>();
  for (const s of deterministicShuffle(sentences, seed)) {
    const key = s.vocabSurface.trim() || s.id;
    const list = buckets.get(key);
    if (list) list.push(s);
    else buckets.set(key, [s]);
  }
  const hasMultipleWords = buckets.size >= 2;
  const out: SavedRescueSentenceV1[] = [];
  let prevWord = '';
  let prevId = '';
  let s = seed | 0;
  const nextRand = () => {
    s = (s * 1664525 + 1013904223) | 0;
    return Math.abs(s);
  };

  while (out.length < sentences.length) {
    const availableKeys = Array.from(buckets.entries())
      .filter(([, list]) => list.length > 0)
      .map(([key, list]) => ({ key, list, count: list.length }));
    if (availableKeys.length === 0) break;

    let pool = hasMultipleWords
      ? availableKeys.filter((b) => b.key !== prevWord)
      : availableKeys;
    if (pool.length === 0) pool = availableKeys;

    // Pick from the largest remaining buckets to maximize anti-repeat feasibility
    const maxCount = Math.max(...pool.map((b) => b.count));
    const topBuckets = pool.filter((b) => b.count === maxCount);
    const chosen = topBuckets[nextRand() % topBuckets.length];

    // Also avoid back-to-back identical sentence id within the bucket when possible
    let pickIdx = 0;
    if (chosen.list.length > 1 && chosen.list[0].id === prevId) {
      pickIdx = 1;
    }
    const [item] = chosen.list.splice(pickIdx, 1);
    out.push(item);
    prevWord = chosen.key;
    prevId = item.id;
  }

  return out;
}

const FALLBACK_FULL_WORD_DISTRACTORS: readonly string[] = [
  '時間', '予定', '約束', '確認', '連絡', '準備', '変更', '到着', '出発', '相談',
  '説明', '注意', '期待', '招待', '待機', '質問', '理解', '方法', '場所', '言葉',
];

function buildFullWordDistractors(
  vocab: string,
  targetKanji: string | null,
  seed: number
): string[] {
  const out: string[] = [];
  const seen = new Set<string>([vocab]);
  const push = (w: string) => {
    const clean = w.trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    out.push(clean);
  };

  if (targetKanji && KANJI_BY_CHAR[targetKanji]) {
    const dict = buildRescueDictionaryForKanji(KANJI_BY_CHAR[targetKanji], undefined, 8);
    for (const d of dict) push(d.word);
  }
  for (const w of deterministicShuffle([...FALLBACK_FULL_WORD_DISTRACTORS], seed)) {
    if (out.length >= 7) break;
    push(w);
  }
  return out.slice(0, 7);
}

/**
 * Builds an untimed Practice Mode drill deck honoring script (kanji/kana),
 * input mode (select/type), blank scope (kanji_only/full_word), and reading highlight toggle.
 * Never mutates saves or learning engines.
 */
export function buildPracticeDrillDeck(params: {
  sentences: SavedRescueSentenceV1[];
  config: RescuePracticeConfig;
  allKanjiPool?: KanjiEntry[];
  seed?: number;
  preserveOrder?: boolean;
}): PracticeDrillCard[] {
  const { config } = params;
  const seed = params.seed ?? 31;
  const ordered = params.preserveOrder ? params.sentences : orderPracticeSentencesNoConsecutiveWord(params.sentences, seed);
  const allKanji = params.allKanjiPool ?? Object.values(KANJI_BY_CHAR);

  return ordered.map((sentence, idx) => {
    const jp = sentence.sentenceJp;
    const vocab = sentence.vocabSurface;
    const targetChar = sentence.isKanaOnly ? null : sentence.targetKanji;
    const constituentReadings = analyzeCompoundConstituentReadings(vocab, sentence.vocabReading);
    const targetReading = constituentReadings.find((reading) =>
      reading.char === targetChar && reading.verifiedInWord && !reading.isWholeWordIrregular
    );
    const span = findTargetVocabSpanInSentence(jp, vocab, targetChar, sentence.isKanaOnly);
    const spanStart = span ? span.start : 0;
    const spanEnd = span ? span.end : vocab.length;
    const matchedSpanText = span ? span.matchedText : vocab;

    // When a kana answer has no verified constituent split, test the whole word.
    const effectiveBlankScope: RescuePracticeConfig['blankScope'] =
      !targetChar || (config.answerScript === 'kana' && !targetReading) ? 'full_word' : config.blankScope;

    if (config.answerScript === 'kanji' && effectiveBlankScope === 'kanji_only' && targetChar) {
      const charOffset = matchedSpanText.indexOf(targetChar);
      const blankIdx = charOffset >= 0 ? spanStart + charOffset : jp.indexOf(targetChar);
      const promptPrefix = blankIdx >= 0 ? jp.slice(0, blankIdx) : '';
      const promptSuffix = blankIdx >= 0 ? jp.slice(blankIdx + targetChar.length) : '';
      const targetEntry = KANJI_BY_CHAR[targetChar];
      let tiles: WorkshopBlitzTile[] = [{ id: `pk-${targetChar}`, label: targetChar, kanjiChar: targetChar, isCorrect: true }];
      if (targetEntry) {
        const grid = buildConfusionPairRescueGrid({
          target: targetEntry,
          allKanji,
          gridSize: 10,
          clueType: 'sentence_cloze',
        });
        tiles = grid.tiles.map((k) => ({
          id: `pk-${k.char}`,
          label: k.char,
          kanjiChar: k.char,
          isCorrect: k.char === targetChar,
        }));
      }
      return {
        id: `pr-${idx}-${sentence.id}`,
        sentence,
        targetKanji: targetChar,
        vocabSurface: vocab,
        matchedSpanText,
        promptPrefix,
        promptBlankDisplay: '',
        promptSuffix,
        expectedAnswer: targetChar,
        acceptedTypedAnswers: [targetChar],
        tiles,
        constituentReadings,
        config,
        effectiveBlankScope,
      };
    }

    if (config.answerScript === 'kanji' && effectiveBlankScope === 'full_word') {
      const promptPrefix = span ? jp.slice(0, spanStart) : '';
      const promptSuffix = span ? jp.slice(spanEnd) : '';
      const distractors = buildFullWordDistractors(vocab, targetChar, seed + idx * 17);
      const rawTiles: WorkshopBlitzTile[] = [
        { id: `pfw-ok-${matchedSpanText}`, label: matchedSpanText, isCorrect: true },
        ...distractors.slice(0, 7).map((w, i) => ({
          id: `pfw-d-${i}-${w}`,
          label: w,
          isCorrect: false,
        })),
      ];
      return {
        id: `pr-${idx}-${sentence.id}`,
        sentence,
        targetKanji: targetChar,
        vocabSurface: vocab,
        matchedSpanText,
        promptPrefix,
        promptBlankDisplay: '',
        promptSuffix,
        expectedAnswer: matchedSpanText,
        acceptedTypedAnswers: Array.from(new Set([matchedSpanText, vocab])),
        tiles: deterministicShuffle(rawTiles, seed + idx * 23),
        constituentReadings,
        config,
        effectiveBlankScope,
      };
    }

    if (config.answerScript === 'kana' && effectiveBlankScope === 'kanji_only' && targetChar && targetReading) {
      const expectedReading = katakanaToHiragana(targetReading.reading);
      const charOffset = matchedSpanText.indexOf(targetChar);
      const highlightIdx = charOffset >= 0 ? spanStart + charOffset : jp.indexOf(targetChar);
      const promptPrefix = highlightIdx >= 0 ? jp.slice(0, highlightIdx) : '';
      const promptSuffix = highlightIdx >= 0 ? jp.slice(highlightIdx + targetChar.length) : '';
      const distractors = buildDistractorReadingsForSentence({
        vocabSurface: targetChar,
        vocabReading: expectedReading,
        existing: sentence.distractorReadings,
      });
      const rawTiles: WorkshopBlitzTile[] = [
        { id: `pkk-ok-${expectedReading}`, label: expectedReading, isCorrect: true },
        ...distractors.slice(0, 7).map((d, i) => ({
          id: `pkk-d-${i}-${d}`,
          label: d,
          isCorrect: false,
        })),
      ];
      return {
        id: `pr-${idx}-${sentence.id}`,
        sentence,
        targetKanji: targetChar,
        vocabSurface: vocab,
        matchedSpanText,
        promptPrefix,
        promptBlankDisplay: targetChar,
        promptSuffix,
        expectedAnswer: expectedReading,
        acceptedTypedAnswers: [expectedReading],
        tiles: deterministicShuffle(rawTiles, seed + idx * 29),
        constituentReadings,
        config,
        effectiveBlankScope,
      };
    }

    // kana + full_word
    const expectedReading = readingForSpan(sentence, matchedSpanText);
    const distractors = buildDistractorReadingsForSentence({
      vocabSurface: matchedSpanText,
      vocabReading: expectedReading,
      existing: sentence.distractorReadings,
    });
    const rawTiles: WorkshopBlitzTile[] = [
      { id: `pkf-ok-${expectedReading}`, label: expectedReading, isCorrect: true },
      ...distractors.slice(0, 7).map((d, i) => ({
        id: `pkf-d-${i}-${d}`,
        label: d,
        isCorrect: false,
      })),
    ];
    return {
      id: `pr-${idx}-${sentence.id}`,
      sentence,
      targetKanji: targetChar,
      vocabSurface: vocab,
      matchedSpanText,
      promptPrefix: span ? jp.slice(0, spanStart) : '',
      promptBlankDisplay: sentence.isKanaOnly ? '＿＿' : matchedSpanText,
      promptSuffix: span ? jp.slice(spanEnd) : '',
      expectedAnswer: expectedReading,
      acceptedTypedAnswers: [expectedReading],
      tiles: deterministicShuffle(rawTiles, seed + idx * 31),
      constituentReadings,
      config,
      effectiveBlankScope: 'full_word',
    };
  });
}

/**
 * Evaluates typed answers in Practice Mode.
 * For `kana` mode, accepts hiragana, katakana, or ASCII romaji seamlessly.
 */
export function evaluatePracticeTypedAnswer(
  rawInput: string,
  card: Pick<PracticeDrillCard, 'acceptedTypedAnswers' | 'config'>
): boolean {
  const trimmed = rawInput.trim();
  if (!trimmed) return false;
  if (card.config.answerScript === 'kana') {
    const asHira = katakanaToHiragana(trimmed.replace(/\s+/g, ''));
    const asRomajiHira = /^[A-Za-z\s'-]+$/.test(trimmed)
      ? katakanaToHiragana(romajiToHiragana(trimmed.toLowerCase().replace(/\s+/g, '')))
      : '';
    return card.acceptedTypedAnswers.some((ans) => {
      const normAns = katakanaToHiragana(ans.trim());
      return asHira === normAns || (Boolean(asRomajiHira) && asRomajiHira === normAns);
    });
  }
  const clean = trimmed.replace(/\s+/g, '');
  return card.acceptedTypedAnswers.some((ans) => clean === ans.trim());
}
