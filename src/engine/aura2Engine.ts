// =============================================================================
// KUROGANE KANJI — AURA 2.0 VERTICAL PRESTIGE ENGINE (VITERBI × FSRS BACKBONE)
// =============================================================================
//
// Maps real cognitive telemetry (Viterbi HMM latent state q_T*, posterior E[S],
// Shannon entropy H(S), FSRS stability S & retrievability R, Beta-Binomial recall,
// Hick-Hyman speed par, Shannon choice bits, Active Production, and Kintsugi
// comeback trajectories) into all 10 Cosmic Auras across 5 Vertical Prestige Ranks.
//
// Strictly additive & non-destructive: does NOT alter src/engine/auras.ts or
// src/engine/storage.ts until explicit production cutover is approved.
// =============================================================================

import { getKanjiByChar } from '../data/kanjiCatalog';
import { KanjiProgress } from '../types/kanji';
import { cleanReading, katakanaToHiragana, readingStem } from '../utils/japanese';
import {
  type AuraPrestigeRank,
  CONDENSED_ESSENCE_ORDER,
  CONDENSED_ESSENCES,
  createEmptyTierMap,
  DEFAULT_PROTOTYPE_TUNING,
  type EssenceId,
  type EssenceTierMap,
  type EvolutionTier,
  type PrototypeCardTuning,
  resolveDominantStackColors,
} from './auraEssencePrototype';
import {
  BAKED_AURA2_CARD_TUNING,
  UI_STYLE_DEFAULTS_REVISION,
} from '../config/uiStyleDefaults';
import { MODE2_PSYCHOMETRIC_CONFIG } from './mode2Psychometrics';
import {
  type CognitiveObservation,
  type CognitiveStateId,
  decodeKanjiViterbi,
  type ViterbiDecodeResult,
} from './viterbiCognitiveEngine';

export interface Aura2ClassSpec {
  id: EssenceId;
  rank: AuraPrestigeRank;
  layerChannel: string;
  mathematicalDriver: string;
  antiCheatGuard: string;
  tierMilestones: [string, string, string, string, string];
  prestigeWeightPerTier: number;
}

export const AURA2_CLASS_SPECS: Record<EssenceId, Aura2ClassSpec> = {
  // RANK I — BASE COLOR CANVAS
  starlight: {
    id: 'starlight',
    rank: 1,
    layerChannel: 'BASE COLOR CANVAS',
    mathematicalDriver: 'Viterbi State q* × Mode 1 Beta–Binomial Recall × FSRS Stability S',
    antiCheatGuard: 'Single lucky guesses cannot reach S2+; T5 requires low state entropy H <= 1.15 bits.',
    tierMilestones: [
      'First verified recognition (E[S] >= 0.85)',
      'Viterbi S2 · Recall >= 58% · FSRS S >= 1.2d',
      'Viterbi S3 · Recall >= 72% · FSRS S >= 3.0d',
      'Viterbi S4 · Recall >= 84% · FSRS S >= 7.5d',
      'Viterbi S5 · Recall >= 90% · FSRS S >= 18d · H <= 1.15b',
    ],
    prestigeWeightPerTier: 10,
  },
  sakura: {
    id: 'sakura',
    rank: 1,
    layerChannel: 'BASE COLOR CANVAS',
    mathematicalDriver: 'Mode 2.0 / 2.5 Context Fluency Index × Contextual Beta–Binomial Posterior',
    antiCheatGuard: 'Requires real sentence/word solves across Mode 2.0 & 2.5 gated by posterior accuracy.',
    tierMilestones: [
      'First contextual sentence or word solve (CFI >= 1.0)',
      'CFI >= 3.5 · Mode 2 Recall >= 55%',
      'CFI >= 7.5 · Mode 2 Recall >= 68%',
      'CFI >= 13.0 · Mode 2 Recall >= 80%',
      'CFI >= 20.0 · Mode 2 Recall >= 88% · Viterbi >= S4',
    ],
    prestigeWeightPerTier: 10,
  },
  aurora: {
    id: 'aurora',
    rank: 1,
    layerChannel: 'BASE COLOR CANVAS',
    mathematicalDriver: 'Hick–Hyman Speed Par Ratio (rtMs / parMs) × Fast Clean Count',
    antiCheatGuard: 'Fast wrong guesses are excluded; T3–T5 require Viterbi >= S3–S5 confirmation.',
    tierMilestones: [
      '1 clean solve at/under Hick–Hyman par (pace <= 1.00×)',
      '3 fast clean solves · EWMA pace <= 1.05×',
      '6 fast clean solves · EWMA pace <= 0.90× · Viterbi >= S3',
      '10 fast clean solves · EWMA pace <= 0.76× · Viterbi >= S4',
      '16 fast clean solves · EWMA pace <= 0.64× · Viterbi S5',
    ],
    prestigeWeightPerTier: 10,
  },

  // RANK II — LIGHT & FLARE LAYER
  solaris: {
    id: 'solaris',
    rank: 2,
    layerChannel: 'LIGHT & FLARE LAYER',
    mathematicalDriver: 'Consecutive Error-Free Streak × Viterbi Persistence (Low EWMA Misses)',
    antiCheatGuard: 'Lapses break momentum; careless S5 single slips do not erase historical competence.',
    tierMilestones: [
      '2 consecutive clean solves',
      '4 consecutive clean solves',
      '7 consecutive clean solves · Viterbi >= S3',
      '11 consecutive clean solves · Viterbi >= S4',
      '16 consecutive clean solves · Viterbi S5 · EWMA misses <= 0.15',
    ],
    prestigeWeightPerTier: 18,
  },
  redshift: {
    id: 'redshift',
    rank: 2,
    layerChannel: 'LIGHT & FLARE LAYER',
    mathematicalDriver: 'Shannon High-Entropy Solves (K >= 12, log2(K) >= 3.58b) × Hard Crucible Multiplier',
    antiCheatGuard: 'Only hintless clean solves under dense choice grids (12/16+) or Hard Crucible count.',
    tierMilestones: [
      '1 clean high-entropy (12+ choices) or Hard Crucible solve',
      'High-Entropy Index HE >= 3.8',
      'HE >= 7.5 · Viterbi >= S3',
      'HE >= 13.0 · Viterbi >= S4',
      'HE >= 20.0 · Viterbi S5',
    ],
    prestigeWeightPerTier: 18,
  },
  tsukiyomi: {
    id: 'tsukiyomi',
    rank: 2,
    layerChannel: 'LIGHT & FLARE LAYER',
    mathematicalDriver: 'Japanese Hiragana Reading Coverage (Kun & On Mastery Ratio) × Pure かな Solves',
    antiCheatGuard: 'English-only recognition can never awaken Tsukiyomi; requires verified Japanese hiragana readings.',
    tierMilestones: [
      'First Japanese hiragana reading proved cleanly (かな Track or Forge)',
      '>= 50% of canonical Kun/On readings proved (or 2+ かな solves)',
      '100% of canonical Kun & On readings proved (Zero Reading Blindspots)',
      'All readings + >= 1 Hiragana word mastered · Viterbi >= S3',
      'All readings + >= 2 Hiragana words mastered · Viterbi >= S4 (Lunar Apex)',
    ],
    prestigeWeightPerTier: 20,
  },

  // RANK III — PHYSICAL SUBSTRATE
  mercury: {
    id: 'mercury',
    rank: 3,
    layerChannel: 'PHYSICAL SUBSTRATE',
    mathematicalDriver: 'Active Recall Production Index (Golden Forge + Type-Bar Trials, g ~= 0.015)',
    antiCheatGuard: 'Multiple-choice recognition alone can never unlock Mercury; requires typed production.',
    tierMilestones: [
      'First clean Golden Forge / Type-Bar active production (PI >= 1.5)',
      'PI >= 4.5 (multiple readings/words forged)',
      'PI >= 9.0 · Viterbi >= S3',
      'PI >= 15.0 · Viterbi >= S4',
      'PI >= 24.0 · Viterbi S5 (Mirror-Chrome Forged Mastery)',
    ],
    prestigeWeightPerTier: 30,
  },
  eclipse: {
    id: 'eclipse',
    rank: 3,
    layerChannel: 'PHYSICAL SUBSTRATE',
    mathematicalDriver: 'Viterbi-Decoded Comeback Trajectory (Struggle/Lapse -> Specialized Rescue -> Climb)',
    antiCheatGuard: 'Strictly requires genuine historical struggle/lapse; honors Kanji repaired in gold.',
    tierMilestones: [
      'Genuine struggle + 1 Specialized Rescue or Mode 2 Redemption',
      'Redemption Index RI >= 4.2 · Viterbi >= S2',
      'RI >= 7.5 · Viterbi >= S3 (Comeback Verified)',
      'RI >= 11.5 · Viterbi >= S4 · Zero active failure streak',
      'RI >= 16.5 · Viterbi S5 · 24K Kintsugi Sovereign Triumph',
    ],
    prestigeWeightPerTier: 30,
  },
  sumi: {
    id: 'sumi',
    rank: 3,
    layerChannel: 'PHYSICAL SUBSTRATE',
    mathematicalDriver: 'Blind Kanken Exam Graduation 「墨流検定」 (Meaning-Only & Hiragana-Only Memory Recall)',
    antiCheatGuard: 'Practice drills with guides NEVER awaken Sumi Aura; strictly requires passing totally blind exams with 3-strike limit.',
    tierMilestones: [
      'Graduate 1 Blind Kanken Exam (Meaning-only or Hiragana-only, zero guides)',
      '2 Blind Exam passes (>= 80% acc) or 1 Flawless (0-miss, >= 86%) Blind pass',
      'Dual-Prompt Graduation (both Meaning & Hiragana blind) or 3 Blind passes (>= 84%)',
      '3+ Blind passes · >= 1 Flawless · >= 88% blind acc · Viterbi >= S3',
      '5+ Blind passes · Meaning & Hiragana · 2+ Flawless · >= 92% acc · Viterbi >= S4',
    ],
    prestigeWeightPerTier: 32,
  },

  // RANK IV — OPTICAL DISTORTION
  quasar: {
    id: 'quasar',
    rank: 4,
    layerChannel: 'OPTICAL DISTORTION',
    mathematicalDriver: 'Cross-Modal Zero-Aid Purity (Mode 1 ∩ Mode 2/2.5) × Low Viterbi State Entropy',
    antiCheatGuard: 'T3+ requires verified clean mastery across BOTH Mode 1 AND Mode 2/2.5 with zero hints.',
    tierMilestones: [
      '2 zero-aid hintless clean solves (or clean across both modes)',
      'Cross-Modal Purity CMP >= 5.0 · Viterbi >= S2',
      'CMP >= 10.0 · Both Mode 1 & Mode 2 mastered · Viterbi >= S3',
      'CMP >= 17.0 · Viterbi >= S4 · State Entropy H <= 1.35b',
      'CMP >= 26.0 · Viterbi S5 · State Entropy H <= 1.05b',
    ],
    prestigeWeightPerTier: 46,
  },
  singularity: {
    id: 'singularity',
    rank: 4,
    layerChannel: 'OPTICAL DISTORTION',
    mathematicalDriver: 'Long-Horizon FSRS Spaced Retention (Multi-Day Decay Defeated) × Bishoujo World Depth',
    antiCheatGuard: 'Massed same-day cramming cannot unlock T3–T5; real multi-day spacing is required.',
    tierMilestones: [
      'FSRS Stability >= 3d or 1 verified spaced review (dt >= 0.75d)',
      'FSRS Stability >= 7d or dt >= 3d · Viterbi >= S3',
      'FSRS Stability >= 15d & spaced gap >= 5d · Viterbi >= S3',
      'FSRS Stability >= 35d & spaced gap >= 10d · Viterbi >= S4',
      'FSRS Stability >= 75d & spaced gap >= 21d · Viterbi S5',
    ],
    prestigeWeightPerTier: 46,
  },
  kotodama: {
    id: 'kotodama',
    rank: 4,
    layerChannel: 'OPTICAL DISTORTION',
    mathematicalDriver: 'Zero-English-Crutch Immersion: Full Meaning Spectrum ∩ All Kun/On Readings ∩ Real Japanese Words',
    antiCheatGuard: 'Impossible via English alone; requires balanced meanings, 100% Hiragana readings, and real Japanese vocabulary fluency.',
    tierMilestones: [
      'All meanings & all Kun/On readings proved (Balanced Coverage)',
      'Balanced + >= 1 Japanese word mastered (かな or Mode 2) + 2+ かな clears',
      'Balanced + >= 2 Japanese words + zero unrecovered reading misses · Viterbi >= S3',
      'Balanced + >= 3 Japanese words · Viterbi >= S4',
      'Native Immersion Sovereign: Viterbi S5 + >= 4 Japanese words + Mode 2 context',
    ],
    prestigeWeightPerTier: 48,
  },

  // RANK V — SECRET-RARE HOLO FOIL
  celestial: {
    id: 'celestial',
    rank: 5,
    layerChannel: 'SECRET-RARE HOLO FOIL',
    mathematicalDriver: 'Mode 3 Kiwami Mastery Seal 「極」 × Viterbi Sovereign S5 × Multi-Rank Synthesis',
    antiCheatGuard: 'Endgame synthesis: T5 Pokémon Secret-Rare Holo requires Kiwami + S5 + Ranks I–IV all >= T3.',
    tierMilestones: [
      'Clear Mode 3 Kiwami Trial (score >= 75) · Viterbi >= S3',
      'Master Kiwami (>= 85) · Viterbi >= S4 · >= 2 other Ranks active',
      'Master Kiwami (>= 90) · Viterbi >= S4 · >= 3 other Ranks >= T2',
      'Master Kiwami (>= 95) · Viterbi S5 · >= 3 other Ranks >= T3',
      'Master Kiwami (>= 96) · Viterbi S5 · H <= 1.05b · All 4 lower Ranks >= T3',
    ],
    prestigeWeightPerTier: 75,
  },
};

export interface Aura2MetricEvaluation {
  id: EssenceId;
  rank: AuraPrestigeRank;
  tier: EvolutionTier;
  /** Normalized progress score 0..100 across the Aura's full 5-tier ladder */
  overallPct: number;
  /** Progress percentage 0..100 toward the NEXT tier (100 if already T5) */
  nextTierProgressPct: number;
  /** Concise mathematical diagnostic summary */
  formulaSummary: string;
  /** Exact requirement for the next tier (or Sovereign status at T5) */
  nextRequirement: string;
}

export interface Aura2KanjiEvaluation {
  char: string;
  tiers: EssenceTierMap;
  details: Record<EssenceId, Aura2MetricEvaluation>;
  viterbi: ViterbiDecodeResult;
  prestigeScore: number;
  highestRank: AuraPrestigeRank | 0;
  activeAuraCount: number;
  activeRankCount: number;
  dominantAuraId: EssenceId | null;
  recommendedAction: string;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function ratioPct(value: number, floor: number, ceil: number): number {
  if (ceil <= floor) return value >= ceil ? 100 : 0;
  return Math.round(clamp01((value - floor) / (ceil - floor)) * 100);
}

function nextMilestoneText(id: EssenceId, tier: EvolutionTier, apexText: string): string {
  if (tier >= 5) return apexText;
  const milestones: readonly string[] = AURA2_CLASS_SPECS[id].tierMilestones;
  return milestones[tier] ?? apexText;
}

/**
 * Legacy Migration Bridge:
 * Synthesizes an unbiased chronological `CognitiveObservation[]` stream from a legacy
 * `KanjiProgress` record (`kurogane_kanji_save_v1`) that predates per-event Viterbi logs.
 * Ensures zero player progress loss when cutting over from legacy `auras.ts`.
 */
export function synthesizeObservationsFromLegacyProgress(
  p: KanjiProgress,
  nowMs: number = Date.now()
): CognitiveObservation[] {
  const obs: CognitiveObservation[] = [];
  const totalSeen = Math.max(
    0,
    (p.seenCount || 0) +
      (p.mode2Attempts || 0) +
      (p.mode25Attempts || 0) +
      (p.mode3Attempts || 0) +
      (p.writingSeenCount || 0)
  );
  if (totalSeen === 0) return obs;

  const endTs = p.lastSeenAt && p.lastSeenAt > 0 ? Math.min(nowMs, p.lastSeenAt) : nowMs;
  const maxStab = Math.max(
    p.mode1FsrsStabilityDays || MODE2_PSYCHOMETRIC_CONFIG.initialStabilityDays,
    p.mode2FsrsStabilityDays || MODE2_PSYCHOMETRIC_CONFIG.initialStabilityDays
  );

  // Build representative synthetic events capped at 24 points so decoding is instant & smooth
  const m1Total = Math.min(10, Math.max(0, p.seenCount || 0));
  const m1Wrong = Math.min(m1Total, Math.max(0, p.mode1LossCount || Math.floor((p.wrongCount || 0) / 2)));
  const m1Clean = Math.max(0, m1Total - m1Wrong);
  const m1Pace = p.mode1EwmaPaceRatio && p.mode1EwmaPaceRatio > 0 ? p.mode1EwmaPaceRatio : 1.0;

  const m2Hist = Array.isArray(p.mode2RecentHistory) ? p.mode2RecentHistory : [];
  const m2ExtraClean = Math.min(6, Math.max(0, (p.mode2Correct || 0) - m2Hist.filter((h) => h.clean).length));

  const totalEvents =
    m1Wrong +
    (p.specializedCompletions > 0 ? Math.min(2, p.specializedCompletions) : 0) +
    m1Clean +
    m2ExtraClean +
    m2Hist.length +
    Math.min(3, (p.forgePerfectEntries || 0) + (p.mode2PromotionTestsPassed || 0)) +
    Math.min(3, p.writingCleanSolves || 0) +
    (p.mastered || (p.mode3BestScore || 0) >= 75 ? 1 : 0);

  // Spread events across a realistic span proportional to FSRS stability
  const spanDays = Math.min(60, Math.max(0.2, maxStab * 0.85));
  const startTs = endTs - spanDays * 86_400_000;
  let cursor = 0;
  const nextTs = () => {
    const frac = totalEvents <= 1 ? 1 : cursor / Math.max(1, totalEvents - 1);
    cursor += 1;
    return Math.round(startTs + frac * (endTs - startTs));
  };

  // 1. Early struggles (if historical struggle existed) -> preserves authentic Eclipse comeback!
  for (let i = 0; i < m1Wrong; i++) {
    obs.push({
      timestamp: nextTs(),
      mode: 'mode1',
      correct: false,
      wrongAttempts: 3,
      lost: true,
      usedHint: false,
      paceRatio: Math.max(1.35, m1Pace * 1.3),
      choiceCount: 8,
    });
  }

  // 2. Specialized Rescue repairs
  const rescueCount = Math.min(2, p.specializedCompletions || 0);
  for (let i = 0; i < rescueCount; i++) {
    obs.push({
      timestamp: nextTs(),
      mode: 'rescue',
      correct: true,
      wrongAttempts: 0,
      lost: false,
      usedHint: false,
      paceRatio: 0.95,
      choiceCount: 6,
    });
  }

  // 3. Mode 1 clean solves
  for (let i = 0; i < m1Clean; i++) {
    obs.push({
      timestamp: nextTs(),
      mode: 'mode1',
      correct: true,
      wrongAttempts: 0,
      lost: false,
      usedHint: i === 0 && (p.hintUsedCount || 0) > 0,
      paceRatio: m1Pace,
      choiceCount: 8,
    });
  }

  // 4. Mode 2 earlier solves + exact recent Mode 2 snapshots
  const m2Pace = p.mode2EwmaPaceRatio && p.mode2EwmaPaceRatio > 0 ? p.mode2EwmaPaceRatio : 1.0;
  for (let i = 0; i < m2ExtraClean; i++) {
    obs.push({
      timestamp: nextTs(),
      mode: 'mode2',
      correct: true,
      wrongAttempts: 0,
      lost: false,
      usedHint: false,
      paceRatio: m2Pace,
      choiceCount: 12,
    });
  }
  for (const snap of m2Hist) {
    obs.push({
      timestamp: snap.timestamp || nextTs(),
      mode: snap.mode === 'mode2_5' ? 'mode25' : 'mode2',
      correct: !snap.lost && !snap.gaveUp,
      wrongAttempts: snap.wrongCount || 0,
      lost: Boolean(snap.lost),
      gaveUp: Boolean(snap.gaveUp),
      usedHint: Boolean(snap.usedHint),
      paceRatio: snap.paceRatio || m2Pace,
      choiceCount: snap.optionCount || (snap.mode === 'mode2_5' ? 4 : 12),
    });
  }

  // 5. Active Recall Production (Forge / Promotion Type-Bar)
  const forgeEvents = Math.min(3, (p.forgePerfectEntries || 0) + (p.mode2PromotionTestsPassed || 0));
  for (let i = 0; i < forgeEvents; i++) {
    obs.push({
      timestamp: nextTs(),
      mode: 'typebar',
      correct: true,
      wrongAttempts: 0,
      lost: false,
      usedHint: false,
      paceRatio: 0.85,
      choiceCount: 64,
    });
  }

  // 5B. Verified KanjiVG Calligraphy Writing
  const writingEvents = Math.min(3, p.writingCleanSolves || 0);
  for (let i = 0; i < writingEvents; i++) {
    obs.push({
      timestamp: p.writingLastAt || nextTs(),
      mode: 'writing',
      correct: true,
      wrongAttempts: 0,
      lost: false,
      usedHint: i === 0 && (p.writingBlindSolves || 0) === 0,
      paceRatio: (p.writingBlindSolves || 0) > 0 ? 0.8 : 0.94,
      choiceCount: 64,
      isHardCrucible: (p.writingBlindSolves || 0) > 0,
    });
  }

  // 6. Mode 3 Kiwami Mastery Seal
  if (p.mastered || (p.mode3BestScore || 0) >= 75) {
    obs.push({
      timestamp: p.masteredAt || nextTs(),
      mode: 'kiwami',
      correct: true,
      wrongAttempts: 0,
      lost: false,
      usedHint: false,
      paceRatio: 0.72,
      choiceCount: 64,
      isHardCrucible: true,
    });
  }

  return obs.sort((a, b) => a.timestamp - b.timestamp);
}

/**
 * Computes the complete Aura 2.0 5-Rank / 10-Aura mathematical evaluation for a Kanji.
 * Accepts either a real `KanjiProgress` record, a live `observations` stream, or both!
 */
export function evaluateKanjiAura2(params: {
  char: string;
  progress?: KanjiProgress;
  observations?: readonly CognitiveObservation[];
  nowMs?: number;
  includeTrace?: boolean;
}): Aura2KanjiEvaluation {
  const nowMs = params.nowMs ?? Date.now();
  const p = params.progress;

  // Build canonical observation history: explicit stream if given, else bootstrap from legacy progress
  const obsList: readonly CognitiveObservation[] =
    params.observations && params.observations.length > 0
      ? params.observations
      : p
        ? synthesizeObservationsFromLegacyProgress(p, nowMs)
        : [];

  const viterbi = decodeKanjiViterbi(obsList, {
    nowMs,
    // Live replay must start with the same prior used by the rolling checkpoint.
    // Only the simulated legacy stream needs an estimate from aggregated progress.
    initialStabilityDays: p && !params.observations?.length
      ? Math.max(
          MODE2_PSYCHOMETRIC_CONFIG.initialStabilityDays,
          Math.min(p.mode1FsrsStabilityDays || 1, p.mode2FsrsStabilityDays || 1)
        )
      : MODE2_PSYCHOMETRIC_CONFIG.initialStabilityDays,
    includeTrace: params.includeTrace,
  });

  // Aggregate behavioral evidence from BOTH live observations and legacy progress counts
  let obsMode1Clean = 0;
  let obsMode1Attempts = 0;
  let obsMode2Clean = 0;
  let obsMode2Attempts = 0;
  let obsMode25Clean = 0;
  let obsLivingClean = 0;
  let obsLivingAttempts = 0;
  let obsFastClean = 0;
  let obsPaceSum = 0;
  let obsPaceCount = 0;
  let obsHighEntropyScore = 0;
  let obsTypebarClean = 0;
  let obsWritingClean = 0;
  let obsRescueClean = 0;
  let obsNoAidClean = 0;
  let obsKiwamiClean = 0;
  let obsLosses = 0;
  let obsConsecutiveClean = 0;
  let obsBestCleanStreak = 0;
  let obsTrailingFailures = 0;

  for (const o of obsList) {
    const isClean = !o.usedHint && o.correct && !o.lost && !o.gaveUp && o.wrongAttempts === 0;
    const isHit = isClean;

    if (o.mode === 'mode1') {
      obsMode1Attempts++;
      if (isHit) obsMode1Clean++;
    } else if (o.mode === 'mode2') {
      obsMode2Attempts++;
      if (isHit) obsMode2Clean++;
    } else if (o.mode === 'mode25') {
      obsMode2Attempts++;
      if (isClean) obsMode25Clean++;
    } else if (o.mode === 'typebar' && isClean) {
      obsTypebarClean++;
    } else if (o.mode === 'writing' && isClean) {
      obsWritingClean++;
    } else if (o.mode === 'rescue' && isHit) {
      obsRescueClean++;
    } else if (o.mode === 'kiwami' && isHit) {
      obsKiwamiClean++;
    } else if (o.mode === 'living') {
      obsLivingAttempts++;
      if (isClean) obsLivingClean++;
    }

    if (o.lost || o.gaveUp || !o.correct) {
      obsLosses++;
      obsConsecutiveClean = 0;
      obsTrailingFailures++;
    } else {
      obsTrailingFailures = 0;
      if (isClean) {
        obsConsecutiveClean++;
        if (obsConsecutiveClean > obsBestCleanStreak) obsBestCleanStreak = obsConsecutiveClean;
      } else {
        obsConsecutiveClean = 0;
      }
    }

    if (isClean && !o.usedHint) {
      obsNoAidClean++;
      const pace = Number.isFinite(o.paceRatio) && o.paceRatio > 0 ? o.paceRatio : 1.0;
      obsPaceSum += pace;
      obsPaceCount++;
      if (pace <= 1.02) obsFastClean++;

      // High-entropy Shannon / Hard Crucible evidence
      const isDense = o.choiceCount >= 12 || Boolean(o.isHardCrucible);
      if (isDense && o.mode !== 'typebar') {
        const k = Math.max(6, Math.min(24, o.choiceCount || 12));
        const shannonMult = Math.log2(k) / Math.log2(6);
        const crucibleMult = o.isHardCrucible ? 1.55 : 1.0;
        obsHighEntropyScore += shannonMult * crucibleMult;
      } else if (o.isHardCrucible) {
        obsHighEntropyScore += 1.65;
      }
    }
  }

  // Unified psychometric metrics (seamless blend of live Viterbi observations + saved counters)
  const qStar: CognitiveStateId = viterbi.currentState;
  const eMastery = viterbi.expectedMastery;
  const entropyH = viterbi.stateEntropyBits;

  const betaAlpha1 =
    p && typeof p.mode1BetaAlpha === 'number'
      ? p.mode1BetaAlpha
      : MODE2_PSYCHOMETRIC_CONFIG.priorAlpha +
        obsMode1Clean +
        (obsTypebarClean + obsKiwamiClean) * 0.65;
  const betaBeta1 =
    p && typeof p.mode1BetaBeta === 'number'
      ? p.mode1BetaBeta
      : MODE2_PSYCHOMETRIC_CONFIG.priorBeta + Math.max(0, obsMode1Attempts - obsMode1Clean) * 1.25;
  const pHat1 = betaAlpha1 / Math.max(1e-6, betaAlpha1 + betaBeta1);

  const betaAlpha2 =
    p && typeof p.mode2BetaAlpha === 'number'
      ? p.mode2BetaAlpha
      : MODE2_PSYCHOMETRIC_CONFIG.priorAlpha + obsMode2Clean + obsMode25Clean;
  const betaBeta2 =
    p && typeof p.mode2BetaBeta === 'number'
      ? p.mode2BetaBeta
      : MODE2_PSYCHOMETRIC_CONFIG.priorBeta +
        Math.max(0, obsMode2Attempts - (obsMode2Clean + obsMode25Clean)) * 1.25;
  const pHat2 = betaAlpha2 / Math.max(1e-6, betaAlpha2 + betaBeta2);

  const stability1 = Math.max(
    viterbi.coupledFsrsStabilityDays,
    p?.mode1FsrsStabilityDays ?? MODE2_PSYCHOMETRIC_CONFIG.initialStabilityDays
  );
  const stabilityMax = Math.max(
    viterbi.coupledFsrsStabilityDays,
    p?.mode1FsrsStabilityDays ?? 1,
    p?.mode2FsrsStabilityDays ?? 1
  );

  const m1EwmaMisses = p?.mode1EwmaMisses ?? 0;
  const m2EwmaMisses = p?.mode2EwmaMisses ?? m1EwmaMisses;
  const ewmaMisses = p
    ? Math.min(m1EwmaMisses, (p.mode2Attempts ?? 0) > 0 ? m2EwmaMisses : m1EwmaMisses)
    : obsList.length > 0
      ? obsLosses / obsList.length
      : 0;

  const avgObsPace = obsPaceCount > 0 ? obsPaceSum / obsPaceCount : 1.25;
  const ewmaPace = p
    ? Math.min(
        p.mode1EwmaPaceRatio || 1.25,
        (p.mode2TimedSolves ?? 0) > 0 ? p.mode2EwmaPaceRatio || 1.25 : 99
      )
    : avgObsPace;

  const tiers = createEmptyTierMap();
  const details = {} as Record<EssenceId, Aura2MetricEvaluation>;

  // Hard anti-bug guard: total genuine correct solves across all modes.
  // A Kanji with 0 real correct solves (only losses / give-ups / misses) MUST remain
  // Tier 0 Hollow Vessel with ZERO Auras!
  const totalRealCorrect = Math.max(
    (p?.correctCount ?? 0) +
      (p?.mode2Correct ?? 0) +
      (p?.specializedCompletions ?? 0) +
      (p?.forgePerfectEntries ?? 0) +
      (p?.mode2PromotionTestsPassed ?? 0) +
      (p?.writingCleanSolves ?? 0) +
      (p?.livingRoutesCompleted ?? 0) +
      (p?.livingImmersionReads ?? 0) +
      (p?.livingVocabIndependent ?? 0),
    obsMode1Clean +
      obsMode2Clean +
      obsMode25Clean +
      obsLivingClean +
      obsTypebarClean +
      obsWritingClean +
      obsRescueClean +
      obsKiwamiClean
  );

  // =========================================================================
  // 1. RANK I · STARLIGHT (Viterbi Core State × Mode 1 Recall × FSRS Stability)
  // =========================================================================
  {
    const m1Hits = Math.max(
      p?.correctCount ?? 0,
      obsMode1Clean + obsTypebarClean + obsKiwamiClean
    );
    let t: EvolutionTier = 0;
    if (totalRealCorrect >= 1 && m1Hits >= 1 && (eMastery >= 0.85 || qStar >= 1)) t = 1;
    if (t >= 1 && qStar >= 2 && pHat1 >= 0.56 && stability1 >= 1.2) t = 2;
    if (t >= 2 && qStar >= 3 && pHat1 >= 0.7 && stability1 >= 3.0) t = 3;
    if (t >= 3 && qStar >= 4 && pHat1 >= 0.82 && stability1 >= 7.5) t = 4;
    if (t >= 4 && qStar >= 5 && pHat1 >= 0.88 && stability1 >= 18.0 && entropyH <= 1.25) t = 5;

    const nextPct =
      t === 5
        ? 100
        : t === 0
          ? ratioPct(eMastery, 0, 0.85)
          : t === 1
            ? Math.round((ratioPct(eMastery, 0.85, 2.0) + ratioPct(stability1, 0.5, 1.2)) / 2)
            : t === 2
              ? Math.round((ratioPct(eMastery, 2.0, 3.0) + ratioPct(stability1, 1.2, 3.0)) / 2)
              : t === 3
                ? Math.round((ratioPct(eMastery, 3.0, 4.0) + ratioPct(stability1, 3.0, 7.5)) / 2)
                : Math.round((ratioPct(eMastery, 4.0, 4.75) + ratioPct(stability1, 7.5, 18.0)) / 2);

    tiers.starlight = t;
    details.starlight = {
      id: 'starlight',
      rank: 1,
      tier: t,
      overallPct: Math.min(100, t * 20 + Math.round(nextPct * 0.2)),
      nextTierProgressPct: nextPct,
      formulaSummary: `Viterbi S${qStar} (E=${eMastery.toFixed(2)}) · Recall ${Math.round(pHat1 * 100)}% · FSRS S=${stability1.toFixed(1)}d`,
      nextRequirement: nextMilestoneText('starlight', t, 'Sovereign Starlight Apex Reached'),
    };
  }

  // =========================================================================
  // 2. RANK I · SAKURA (Mode 2.0 + 2.5 + Living Production Context Fluency Index)
  // =========================================================================
  {
    const acquainted = Math.max(p?.mode2AcquaintedWords?.length ?? 0, obsMode2Clean);
    const masteredWords = p?.mode2MasteredWords?.length ?? 0;
    const m25Clean = Math.max(p?.mode25CleanSolves ?? 0, obsMode25Clean);
    const sentences = p?.solvedSentenceIds?.length ?? 0;
    const livingRoutes = p?.livingRoutesCompleted ?? 0;
    const livingImmersion = p?.livingImmersionReads ?? 0;
    const livingVocab = p?.livingVocabIndependent ?? 0;
    const activeTypedWords = (p?.typedWordIds?.length ?? 0) + (p?.masteredHiraganaWords?.length ?? 0);
    const livingCleanTotal = Math.max(livingRoutes + livingImmersion + livingVocab, obsLivingClean);
    const livingMisses = Math.max(0, obsLivingAttempts - obsLivingClean);
    const livingCfi = livingRoutes * 1.35 + livingImmersion * 0.9 + livingVocab * 1.4 + activeTypedWords * 0.85;
    const cfi = acquainted * 1.1 + masteredWords * 2.2 + m25Clean * 1.5 + sentences * 0.8 + livingCfi;

    // Unified contextual posterior blending Mode 2 Beta-Binomial with independent Living production
    const contextAlpha = betaAlpha2 + livingCleanTotal * 1.25;
    const contextBeta = betaBeta2 + livingMisses * 1.15;
    const pHatContext = Math.max(pHat2, contextAlpha / Math.max(1e-6, contextAlpha + contextBeta));

    let t: EvolutionTier = 0;
    if (cfi >= 1.0) t = 1;
    if (t >= 1 && cfi >= 3.5 && (pHatContext >= 0.55 || livingRoutes >= 2 || livingImmersion >= 2)) t = 2;
    if (t >= 2 && cfi >= 7.5 && (pHatContext >= 0.68 || livingRoutes >= 4)) t = 3;
    if (t >= 3 && cfi >= 13.0 && pHatContext >= 0.78) t = 4;
    if (t >= 4 && cfi >= 20.0 && pHatContext >= 0.86 && qStar >= 4) t = 5;

    const targets = [1.0, 3.5, 7.5, 13.0, 20.0];
    const nextPct =
      t === 5 ? 100 : ratioPct(cfi, t === 0 ? 0 : targets[t - 1], targets[t]);

    tiers.sakura = t;
    details.sakura = {
      id: 'sakura',
      rank: 1,
      tier: t,
      overallPct: Math.min(100, t * 20 + Math.round(nextPct * 0.2)),
      nextTierProgressPct: nextPct,
      formulaSummary: `CFI=${cfi.toFixed(1)} · Context Recall ${Math.round(pHatContext * 100)}% · 2.5 Clean=${m25Clean}${livingRoutes + livingImmersion > 0 ? ` · Living=${livingRoutes}r/${livingImmersion}i` : ''}`,
      nextRequirement: nextMilestoneText('sakura', t, 'Sovereign Sakura Apex Reached'),
    };
  }

  // =========================================================================
  // 3. RANK I · AURORA (Hick–Hyman Speed Reflex gated by Viterbi State)
  // =========================================================================
  {
    const fastSolves = Math.max((p?.fastSolveCount ?? 0) + (p?.mode2FastFlowSolves ?? 0), obsFastClean);
    let t: EvolutionTier = 0;
    if (fastSolves >= 1 && qStar >= 1) t = 1;
    if (t >= 1 && fastSolves >= 3 && ewmaPace <= 1.05 && qStar >= 2) t = 2;
    if (t >= 2 && fastSolves >= 6 && ewmaPace <= 0.92 && qStar >= 3) t = 3;
    if (t >= 3 && fastSolves >= 10 && ewmaPace <= 0.78 && qStar >= 4) t = 4;
    if (t >= 4 && fastSolves >= 16 && ewmaPace <= 0.66 && qStar >= 5) t = 5;

    const counts = [1, 3, 6, 10, 16];
    const nextPct = t === 5 ? 100 : ratioPct(fastSolves, t === 0 ? 0 : counts[t - 1], counts[t]);

    tiers.aurora = t;
    details.aurora = {
      id: 'aurora',
      rank: 1,
      tier: t,
      overallPct: Math.min(100, t * 20 + Math.round(nextPct * 0.2)),
      nextTierProgressPct: nextPct,
      formulaSummary: `Fast Solves=${fastSolves} · Pace=${ewmaPace.toFixed(2)}× par · Viterbi S${qStar}`,
      nextRequirement: nextMilestoneText('aurora', t, 'Sovereign Aurora Apex Reached'),
    };
  }

  // =========================================================================
  // 4. RANK II · SOLARIS (Sustained Clean Streak & Momentum)
  // =========================================================================
  {
    const streak = Math.max(
      params.observations?.length ? 0 : p?.streak ?? 0,
      params.observations?.length ? 0 : p?.mode2ConsecutiveClean ?? 0,
      viterbi.trailingCleanRun,
      obsBestCleanStreak
    );
    let t: EvolutionTier = 0;
    if (streak >= 2) t = 1;
    if (t >= 1 && streak >= 4 && qStar >= 2) t = 2;
    if (t >= 2 && streak >= 7 && qStar >= 3) t = 3;
    if (t >= 3 && streak >= 11 && qStar >= 4) t = 4;
    if (t >= 4 && streak >= 16 && qStar >= 5 && ewmaMisses <= 0.18) t = 5;

    const targets = [2, 4, 7, 11, 16];
    const nextPct = t === 5 ? 100 : ratioPct(streak, t === 0 ? 0 : targets[t - 1], targets[t]);

    tiers.solaris = t;
    details.solaris = {
      id: 'solaris',
      rank: 2,
      tier: t,
      overallPct: Math.min(100, t * 20 + Math.round(nextPct * 0.2)),
      nextTierProgressPct: nextPct,
      formulaSummary: `Clean Streak=${streak} · Trailing=${viterbi.trailingCleanRun} · Miss EWMA=${ewmaMisses.toFixed(2)}`,
      nextRequirement: nextMilestoneText('solaris', t, 'Sovereign Solaris Apex Reached'),
    };
  }

  // =========================================================================
  // 5. RANK II · REDSHIFT (Shannon High-Entropy & Hard Crucible Mastery)
  // =========================================================================
  {
    const legacyHeProxy = p ? (p.mode1FirstTryCorrect || 0) * 0.35 + (p.mode2FirstTryCorrect || 0) * 0.45 : 0;
    const heScore = Math.max(obsHighEntropyScore, legacyHeProxy);

    let t: EvolutionTier = 0;
    if (heScore >= 1.3) t = 1;
    if (t >= 1 && heScore >= 3.8 && qStar >= 2) t = 2;
    if (t >= 2 && heScore >= 7.5 && qStar >= 3) t = 3;
    if (t >= 3 && heScore >= 13.0 && qStar >= 4) t = 4;
    if (t >= 4 && heScore >= 20.0 && qStar >= 5) t = 5;

    const targets = [1.3, 3.8, 7.5, 13.0, 20.0];
    const nextPct = t === 5 ? 100 : ratioPct(heScore, t === 0 ? 0 : targets[t - 1], targets[t]);

    tiers.redshift = t;
    details.redshift = {
      id: 'redshift',
      rank: 2,
      tier: t,
      overallPct: Math.min(100, t * 20 + Math.round(nextPct * 0.2)),
      nextTierProgressPct: nextPct,
      formulaSummary: `High-Entropy Score=${heScore.toFixed(1)} · Viterbi S${qStar}`,
      nextRequirement: nextMilestoneText('redshift', t, 'Sovereign Redshift Apex Reached'),
    };
  }

  // =========================================================================
  // 5B. RANK II · TSUKIYOMI 「月読」 (Pure Japanese Hiragana Reading Mastery)
  // =========================================================================
  const catalogEntry = getKanjiByChar(params.char);
  const canonicalKanaSet = new Set<string>();
  const canonicalKanaStems = new Map<string, string>();
  if (catalogEntry) {
    for (const raw of catalogEntry.kun) {
      const full = katakanaToHiragana(cleanReading(raw)).replace(/[\s・.,/()（）「」]/g, '').trim();
      const stem = katakanaToHiragana(cleanReading(readingStem(raw))).replace(/[\s・.,/()（）「」]/g, '').trim();
      if (full) {
        canonicalKanaSet.add(full);
        if (stem) canonicalKanaStems.set(full, stem);
      }
    }
    for (const raw of catalogEntry.on) {
      const full = katakanaToHiragana(cleanReading(raw)).replace(/[\s・.,/()（）「」]/g, '').trim();
      if (full) canonicalKanaSet.add(full);
    }
  }
  const knownKanaSet = new Set<string>();
  for (const r of [...(p?.masteredReadings ?? []), ...(p?.typedReadings ?? [])]) {
    const clean = katakanaToHiragana(cleanReading(r)).replace(/[\s・.,/()（）「」]/g, '').trim();
    if (clean) knownKanaSet.add(clean);
  }
  const canonicalTotal = Math.max(1, canonicalKanaSet.size);
  let canonicalProved = 0;
  for (const r of canonicalKanaSet) {
    const stem = canonicalKanaStems.get(r);
    if (knownKanaSet.has(r) || (stem && knownKanaSet.has(stem))) {
      canonicalProved++;
    }
  }
  const readingCoverageRatio = canonicalProved / canonicalTotal;
  const readingSolves = p?.readingCorrectCount ?? 0;
  const masteredKanaWords = p?.masteredHiraganaWords?.length ?? 0;
  const totalJapaneseWords =
    masteredKanaWords +
    (p?.typedWordIds?.length ?? 0) +
    (p?.mode2MasteredWords?.length ?? 0) +
    (p?.mode2AcquaintedWords?.length ?? 0);

  {
    const allReadingsProved = canonicalProved >= canonicalTotal && knownKanaSet.size > 0;
    let t: EvolutionTier = 0;
    if (canonicalProved >= 1 || readingSolves >= 1) t = 1;
    if (t >= 1 && (readingCoverageRatio >= 0.5 || readingSolves >= 2) && canonicalProved >= 1) t = 2;
    if (t >= 2 && allReadingsProved) t = 3;
    if (t >= 3 && allReadingsProved && masteredKanaWords + (p?.typedWordIds?.length ?? 0) >= 1 && qStar >= 3) t = 4;
    if (t >= 4 && allReadingsProved && masteredKanaWords + (p?.typedWordIds?.length ?? 0) >= 2 && qStar >= 4) t = 5;

    const nextPct =
      t === 5
        ? 100
        : t === 0
          ? 0
          : t === 1
            ? Math.round(Math.min(1, readingCoverageRatio / 0.5) * 100)
            : t === 2
              ? Math.round(readingCoverageRatio * 100)
              : t === 3
                ? Math.min(95, Math.round((masteredKanaWords > 0 ? 60 : 20) + ratioPct(eMastery, 0, 3) * 0.4))
                : Math.min(95, Math.round(((masteredKanaWords + (p?.typedWordIds?.length ?? 0)) / 2) * 60 + ratioPct(eMastery, 3, 4) * 0.4));

    tiers.tsukiyomi = t;
    details.tsukiyomi = {
      id: 'tsukiyomi',
      rank: 2,
      tier: t,
      overallPct: Math.min(100, t * 20 + Math.round(nextPct * 0.2)),
      nextTierProgressPct: nextPct,
      formulaSummary: `かな Readings ${canonicalProved}/${canonicalTotal} · かな Words=${masteredKanaWords} · Solves=${readingSolves}`,
      nextRequirement: nextMilestoneText('tsukiyomi', t, 'Sovereign Tsukiyomi 「月読」 Reading Apex Reached'),
    };
  }

  // =========================================================================
  // 6. RANK III · MERCURY (Active Production: Golden Forge & Type-Bar)
  // =========================================================================
  {
    const prodIndex =
      (p?.forgePerfectEntries ?? 0) * 1.5 +
      // Mode 1 can lock masteredReadings by recognition alone. Preserve
      // the original combined 1.2 + 0.9 weight only for a produced reading.
      new Set(p?.typedReadings ?? []).size * 2.1 +
      (p?.typedWordIds.length ?? 0) * 1.6 +
      obsTypebarClean * 2.2;

    let t: EvolutionTier = 0;
    if (prodIndex >= 1.5) t = 1;
    if (t >= 1 && prodIndex >= 4.5 && qStar >= 2) t = 2;
    if (t >= 2 && prodIndex >= 9.0 && qStar >= 3) t = 3;
    if (t >= 3 && prodIndex >= 15.0 && qStar >= 4) t = 4;
    if (t >= 4 && prodIndex >= 24.0 && qStar >= 5) t = 5;

    const targets = [1.5, 4.5, 9.0, 15.0, 24.0];
    const nextPct = t === 5 ? 100 : ratioPct(prodIndex, t === 0 ? 0 : targets[t - 1], targets[t]);

    tiers.mercury = t;
    details.mercury = {
      id: 'mercury',
      rank: 3,
      tier: t,
      overallPct: Math.min(100, t * 20 + Math.round(nextPct * 0.2)),
      nextTierProgressPct: nextPct,
      formulaSummary: `Production Index=${prodIndex.toFixed(1)} · Type-Bar Clears=${obsTypebarClean + (p?.forgePerfectEntries ?? 0)}`,
      nextRequirement: nextMilestoneText('mercury', t, 'Sovereign Mercury Liquid Chrome Reached'),
    };
  }

  // =========================================================================
  // 7. RANK III · ECLIPSE (Viterbi-Decoded Kintsugi Comeback & Rescue)
  // =========================================================================
  {
    const hadRealStruggle =
      viterbi.hadGenuineStruggle ||
      (p?.historicalStrugglePeak ?? 0) >= 1 ||
      (p?.specializedCompletions ?? 0) >= 1 ||
      (p?.mode2RedemptionSolves ?? 0) >= 1;

    const rescues = Math.max(p?.specializedCompletions ?? 0, obsRescueClean);
    const redemptions = p?.mode2RedemptionSolves ?? 0;
    const activeFailStreak = Math.max(p?.consecutiveFailures ?? 0, obsTrailingFailures);
    const ri =
      rescues * 2.5 +
      redemptions * 2.0 +
      viterbi.comebackMagnitude * 2.2 +
      (viterbi.comebackDetected ? 1.5 : 0);

    let t: EvolutionTier = 0;
    if (hadRealStruggle && ri >= 1.8) t = 1;
    if (t >= 1 && ri >= 4.2 && qStar >= 2) t = 2;
    if (t >= 2 && ri >= 7.5 && qStar >= 3) t = 3;
    if (t >= 3 && ri >= 11.5 && qStar >= 4 && activeFailStreak === 0) t = 4;
    if (t >= 4 && ri >= 16.5 && qStar >= 5 && activeFailStreak === 0) t = 5;

    const targets = [1.8, 4.2, 7.5, 11.5, 16.5];
    const nextPct = !hadRealStruggle
      ? 0
      : t === 5
        ? 100
        : ratioPct(ri, t === 0 ? 0 : targets[t - 1], targets[t]);

    tiers.eclipse = t;
    details.eclipse = {
      id: 'eclipse',
      rank: 3,
      tier: t,
      overallPct: Math.min(100, t * 20 + Math.round(nextPct * 0.2)),
      nextTierProgressPct: nextPct,
      formulaSummary: hadRealStruggle
        ? `Redemption RI=${ri.toFixed(1)} · Rescues=${rescues} · Viterbi Comeback=+${viterbi.comebackMagnitude}`
        : 'No crack to gild yet — unlocks when you rescue & conquer a struggling Kanji',
      nextRequirement: nextMilestoneText('eclipse', t, 'Sovereign 24K Eclipse Kintsugi Reached'),
    };
  }

  // =========================================================================
  // 7B. RANK III · SUMI 「墨流」 (Strictly Blind Kanken Exam Graduation Only!)
  // Practice drills with guides NEVER awaken Sumi; only memorized blind passes!
  // =========================================================================
  {
    const drillReps = p?.writingDrillReps ?? 0;
    const examPasses = p?.writingBlindExamPasses ?? 0;
    const flawlessPasses = p?.writingBlindFlawlessPasses ?? 0;
    const meaningPasses = p?.writingBlindMeaningPasses ?? 0;
    const kanaPasses = p?.writingBlindKanaPasses ?? 0;
    const dualPromptMastered = meaningPasses >= 1 && kanaPasses >= 1;
    const blindBestAcc = p?.writingBlindBestAccuracy ?? 0;

    let t: EvolutionTier = 0;
    if (examPasses >= 1) t = 1;
    if (t >= 1 && ((examPasses >= 2 && blindBestAcc >= 80) || (flawlessPasses >= 1 && blindBestAcc >= 86))) t = 2;
    if (t >= 2 && (dualPromptMastered || (examPasses >= 3 && blindBestAcc >= 84))) t = 3;
    if (t >= 3 && examPasses >= 3 && flawlessPasses >= 1 && blindBestAcc >= 88 && qStar >= 3) t = 4;
    if (
      t >= 4 &&
      examPasses >= 5 &&
      dualPromptMastered &&
      flawlessPasses >= 2 &&
      blindBestAcc >= 92 &&
      qStar >= 4
    ) {
      t = 5;
    }

    const nextPct =
      t === 5
        ? 100
        : t === 0
          ? Math.min(85, Math.round((Math.min(3, drillReps) / 3) * 85))
          : t === 1
            ? Math.round(ratioPct(examPasses, 1, 2) * 0.6 + ratioPct(blindBestAcc, 70, 80) * 0.4)
            : t === 2
              ? Math.round((dualPromptMastered ? 100 : (meaningPasses > 0 || kanaPasses > 0 ? 50 : 0)) * 0.55 + ratioPct(examPasses, 1, 3) * 0.45)
              : t === 3
                ? Math.round(ratioPct(flawlessPasses, 0, 1) * 0.5 + ratioPct(blindBestAcc, 80, 88) * 0.5)
                : Math.round(ratioPct(examPasses, 3, 5) * 0.55 + ratioPct(flawlessPasses, 1, 2) * 0.45);

    tiers.sumi = t;
    details.sumi = {
      id: 'sumi',
      rank: 3,
      tier: t,
      overallPct: Math.min(100, t * 20 + Math.round(nextPct * 0.2)),
      nextTierProgressPct: nextPct,
      formulaSummary:
        examPasses > 0
          ? `Blind Graduations=${examPasses} (Meaning ${meaningPasses} · かな ${kanaPasses}) · Flawless=${flawlessPasses} · Best=${blindBestAcc}%`
          : drillReps >= 3
            ? `Exam Ready (${drillReps} drill reps) — pass Blind Kanken Exam 「墨流検定」 to awaken Sumi!`
            : `Drilled ${drillReps}/3 reps — practice in Fude Drill, then graduate in Blind Exam`,
      nextRequirement: nextMilestoneText('sumi', t, 'Sovereign Sumi 「墨流」 Master Brush Reached'),
    };
  }

  // =========================================================================
  // 8. RANK IV · QUASAR (Zero-Aid Cross-Modal Convergence × Low Entropy)
  // =========================================================================
  {
    const m1Pure = Math.max(p?.mode1FirstTryCorrect ?? 0, obsMode1Clean);
    const activeCrossModalPure =
      (p?.livingRoutesCompleted ?? 0) +
      (p?.livingImmersionReads ?? 0) +
      (p?.livingVocabIndependent ?? 0) +
      (p?.writingBlindExamPasses ?? 0) +
      (p?.forgePerfectEntries ?? 0);
    const m2Pure = Math.max(
      p?.mode2FirstTryCorrect ?? 0,
      obsMode2Clean + obsMode25Clean,
      activeCrossModalPure
    );
    const noAid = Math.max(p?.noAidCleanCount ?? 0, obsNoAidClean);
    const hintlessFirst = (p?.mode2HintlessFirstSolves ?? 0) + activeCrossModalPure;
    const registers = p?.mode2RegistersSolved?.length ?? 0;
    const bothModes = m1Pure >= 1 && m2Pure >= 1;
    const cmp = Math.min(m1Pure, m2Pure) * 2.2 + noAid * 0.75 + hintlessFirst * 1.3 + registers * 1.5;

    let t: EvolutionTier = 0;
    if (noAid >= 2 || bothModes) t = 1;
    if (t >= 1 && cmp >= 5.0 && qStar >= 2) t = 2;
    if (t >= 2 && cmp >= 10.0 && bothModes && qStar >= 3) t = 3;
    if (t >= 3 && cmp >= 17.0 && bothModes && qStar >= 4 && entropyH <= 1.35) t = 4;
    if (t >= 4 && cmp >= 26.0 && bothModes && qStar >= 5 && entropyH <= 1.05) t = 5;

    const targets = [2.0, 5.0, 10.0, 17.0, 26.0];
    const nextPct = t === 5 ? 100 : ratioPct(cmp, t === 0 ? 0 : targets[t - 1], targets[t]);

    tiers.quasar = t;
    details.quasar = {
      id: 'quasar',
      rank: 4,
      tier: t,
      overallPct: Math.min(100, t * 20 + Math.round(nextPct * 0.2)),
      nextTierProgressPct: nextPct,
      formulaSummary: `CMP=${cmp.toFixed(1)} · M1∩M2=${bothModes ? 'YES' : 'NO'} · Entropy H=${entropyH.toFixed(2)}b`,
      nextRequirement: nextMilestoneText('quasar', t, 'Sovereign Quasar RGB Convergence Reached'),
    };
  }

  // =========================================================================
  // 9. RANK IV · SINGULARITY (Long-Horizon Spaced FSRS Retention Resilience)
  // =========================================================================
  {
    const maxGap = viterbi.maxCleanSpacedGapDays;
    const heroinesImproved = p?.mode2HeroinesImproved?.length ?? 0;
    const spacedBonus = maxGap + heroinesImproved * 2.0;

    let t: EvolutionTier = 0;
    if (totalRealCorrect >= 1 && viterbi.cleanSpacedReviewCount >= 1) t = 1;
    if (t >= 1 && (stabilityMax >= 7.0 || maxGap >= 3.0) && qStar >= 3) t = 2;
    if (t >= 2 && stabilityMax >= 15.0 && spacedBonus >= 5.0 && qStar >= 3) t = 3;
    if (t >= 3 && stabilityMax >= 35.0 && spacedBonus >= 10.0 && qStar >= 4) t = 4;
    if (t >= 4 && stabilityMax >= 75.0 && spacedBonus >= 21.0 && qStar >= 5 && !viterbi.lapseDetected) t = 5;

    const stabTargets = [3.0, 7.0, 15.0, 35.0, 75.0];
    const nextPct =
      t === 5 ? 100 : ratioPct(stabilityMax, t === 0 ? 0 : stabTargets[t - 1], stabTargets[t]);

    tiers.singularity = t;
    details.singularity = {
      id: 'singularity',
      rank: 4,
      tier: t,
      overallPct: Math.min(100, t * 20 + Math.round(nextPct * 0.2)),
      nextTierProgressPct: nextPct,
      formulaSummary: `FSRS S=${stabilityMax.toFixed(1)}d · Max Spaced Gap=${maxGap.toFixed(1)}d · R=${Math.round(viterbi.currentRetrievability * 100)}%`,
      nextRequirement: nextMilestoneText('singularity', t, 'Sovereign Event-Horizon Singularity Reached'),
    };
  }

  // =========================================================================
  // 9B. RANK IV · KOTODAMA 「言霊」 (Zero-English-Crutch Native Immersion!)
  // =========================================================================
  {
    const totalMeanings = Math.max(1, catalogEntry?.allMeanings.length ?? 1);
    const knownMeaningsCount = p?.masteredMeanings?.length ?? 0;
    const allMeaningsProved = knownMeaningsCount >= totalMeanings;
    const allReadingsProved = canonicalProved >= canonicalTotal && knownKanaSet.size > 0;
    const hasUnresolvedReadingMiss = (p?.missedReadings?.length ?? 0) > 0;
    const livingContextSolves = (p?.livingRoutesCompleted ?? 0) + (p?.livingImmersionReads ?? 0);
    const hasMode2Context =
      (p?.mode2Correct ?? 0) >= 1 ||
      (p?.mode2AcquaintedWords?.length ?? 0) >= 1 ||
      livingContextSolves >= 1;
    const balancedCore = allMeaningsProved && allReadingsProved;
    const livingWordBonus = p?.livingVocabIndependent ?? 0;
    const totalWordsWithLiving = totalJapaneseWords + livingWordBonus;

    let t: EvolutionTier = 0;
    if (balancedCore && (readingSolves >= 1 || (p?.typedReadings?.length ?? 0) >= 1 || livingContextSolves >= 1)) t = 1;
    if (t >= 1 && totalWordsWithLiving >= 1 && (readingSolves >= 2 || masteredKanaWords >= 1 || livingContextSolves >= 1)) t = 2;
    if (t >= 2 && totalWordsWithLiving >= 2 && !hasUnresolvedReadingMiss && qStar >= 3) t = 3;
    if (t >= 3 && totalWordsWithLiving >= 3 && !hasUnresolvedReadingMiss && qStar >= 4) t = 4;
    if (t >= 4 && totalWordsWithLiving >= 4 && hasMode2Context && !hasUnresolvedReadingMiss && qStar >= 5) t = 5;

    const coverageBlend =
      (Math.min(1, knownMeaningsCount / totalMeanings) * 0.45 +
        Math.min(1, readingCoverageRatio) * 0.55) *
      100;
    const nextPct =
      t === 5
        ? 100
        : t === 0
          ? Math.round(coverageBlend * 0.92)
          : Math.min(95, Math.round((totalWordsWithLiving / (t + 1)) * 70 + ratioPct(eMastery, t, t + 1) * 0.3));

    tiers.kotodama = t;
    details.kotodama = {
      id: 'kotodama',
      rank: 4,
      tier: t,
      overallPct: Math.min(100, t * 20 + Math.round(nextPct * 0.2)),
      nextTierProgressPct: nextPct,
      formulaSummary: `Balanced=${balancedCore ? 'YES' : 'NO'} · かな ${canonicalProved}/${canonicalTotal} · JP Words=${totalWordsWithLiving}${livingContextSolves > 0 ? ` · Living=${livingContextSolves}` : ''}`,
      nextRequirement: nextMilestoneText('kotodama', t, 'Sovereign Kotodama 「言霊」 Native Immersion Reached'),
    };
  }

  // =========================================================================
  // 10. RANK V · CELESTIAL · 極 (Mode 3 Kiwami + Multi-Rank Synthesis!)
  // =========================================================================
  {
    const rankMax = {
      1: Math.max(tiers.starlight, tiers.sakura, tiers.aurora),
      2: Math.max(tiers.solaris, tiers.redshift, tiers.tsukiyomi),
      3: Math.max(tiers.mercury, tiers.eclipse, tiers.sumi),
      4: Math.max(tiers.quasar, tiers.singularity, tiers.kotodama),
    };
    const lowerRanksActive = [rankMax[1], rankMax[2], rankMax[3], rankMax[4]].filter((v) => v >= 1).length;
    const lowerRanksT2 = [rankMax[1], rankMax[2], rankMax[3], rankMax[4]].filter((v) => v >= 2).length;
    const lowerRanksT3 = [rankMax[1], rankMax[2], rankMax[3], rankMax[4]].filter((v) => v >= 3).length;

    const kiwamiScore = Math.max(
      p?.mode3BestScore ?? 0,
      p?.mastered ? 90 : 0,
      obsKiwamiClean >= 3 ? 98 : obsKiwamiClean === 2 ? 93 : obsKiwamiClean === 1 ? 86 : 0
    );
    const hasKiwamiClear = kiwamiScore >= 75 || obsKiwamiClean >= 1 || Boolean(p?.mastered);

    let t: EvolutionTier = 0;
    if (hasKiwamiClear && qStar >= 3) t = 1;
    if (t >= 1 && kiwamiScore >= 85 && qStar >= 4 && lowerRanksActive >= 2) t = 2;
    if (t >= 2 && kiwamiScore >= 90 && qStar >= 4 && lowerRanksT2 >= 3) t = 3;
    if (t >= 3 && kiwamiScore >= 95 && qStar >= 5 && lowerRanksT3 >= 3) t = 4;
    if (t >= 4 && kiwamiScore >= 96 && qStar >= 5 && entropyH <= 1.15 && lowerRanksT3 >= 4) t = 5;

    const nextPct =
      t === 5
        ? 100
        : !hasKiwamiClear
          ? Math.round((lowerRanksT2 / 4) * 50)
          : t === 1
            ? Math.round((Math.min(1, lowerRanksActive / 2) * 50 + ratioPct(eMastery, 3, 4) * 0.5))
            : t === 2
              ? Math.round((Math.min(1, lowerRanksT2 / 3) * 60 + ratioPct(kiwamiScore, 85, 90) * 0.4))
              : t === 3
                ? Math.round((Math.min(1, lowerRanksT3 / 3) * 60 + ratioPct(eMastery, 4, 4.8) * 0.4))
                : Math.round((Math.min(1, lowerRanksT3 / 4) * 70 + ratioPct(kiwamiScore, 95, 96) * 0.3));

    tiers.celestial = t;
    details.celestial = {
      id: 'celestial',
      rank: 5,
      tier: t,
      overallPct: Math.min(100, t * 20 + Math.round(nextPct * 0.2)),
      nextTierProgressPct: nextPct,
      formulaSummary: `Kiwami=${kiwamiScore} · Viterbi S${qStar} · Ranks >= T3: ${lowerRanksT3}/4`,
      nextRequirement: nextMilestoneText('celestial', t, 'Sovereign Celestial Pokémon Secret-Rare 「極」 Complete'),
    };
  }

  // Compute vertical prestige score, rank coverage, dominant aura & smart guidance
  let prestigeScore = 0;
  let highestRank: AuraPrestigeRank | 0 = 0;
  let activeAuraCount = 0;
  const activeRankSet = new Set<AuraPrestigeRank>();

  for (const id of CONDENSED_ESSENCE_ORDER) {
    const lvl = tiers[id];
    if (lvl > 0) {
      activeAuraCount++;
      const r = CONDENSED_ESSENCES[id].rank;
      activeRankSet.add(r);
      if (r > highestRank) highestRank = r;
      prestigeScore += lvl * AURA2_CLASS_SPECS[id].prestigeWeightPerTier;
    }
  }

  const dom = resolveDominantStackColors(tiers);

  let recommendedAction = 'Begin with Mode 1 Meaning Challenge to ignite Rank I Starlight.';
  if (viterbi.lapseDetected) {
    recommendedAction =
      'Viterbi detected a genuine memory lapse — run Specialized Situational Rescue to repair it and forge Rank III Eclipse (24K Kintsugi)!';
  } else if (viterbi.slipDetected) {
    recommendedAction =
      'Single careless slip detected — Viterbi preserved your mastery; 1 clean review restores peak confidence.';
  } else if (qStar === 0) {
    recommendedAction = 'Empty Vessel (S0) — complete your first Mode 1 or Mode 2 encounter to spark Tier 1.';
  } else if (tiers.tsukiyomi === 0 && (p?.masteredMeanings?.length ?? 0) >= 1) {
    recommendedAction =
      'English meaning proved, 0 Japanese readings verified — switch to Hiragana / Adaptive Immersion to awaken Rank II Tsukiyomi 「月読」!';
  } else if (tiers.tsukiyomi >= 1 && tiers.tsukiyomi < 3) {
    recommendedAction =
      'Close the remaining Kun/On reading blindspot in Hiragana Track to reach Tsukiyomi T3 and unlock Rank IV Kotodama 「言霊」!';
  } else if (tiers.mercury === 0 && qStar >= 2) {
    recommendedAction =
      'Solid recognition! Enter the Golden Active Recall Forge / Type-Bar to unlock Rank III Mercury Liquid Chrome.';
  } else if (tiers.celestial === 0 && qStar >= 4) {
    recommendedAction =
      'Deep mastery confirmed! Challenge Mode 3 Kiwami 「極」 to unlock Rank V Celestial Pokémon Secret-Rare Holo.';
  } else if (viterbi.currentRetrievability > 0 && viterbi.currentRetrievability < 0.85) {
    recommendedAction =
      'Optimal FSRS spaced-review window open — passing now boosts stability & Rank IV Singularity!';
  } else if (tiers.celestial > 0 && tiers.celestial < 5) {
    recommendedAction =
      'Elevate Ranks I–IV to T3+ while maintaining Viterbi S5 to reach Celestial T5 Secret-Rare Apex.';
  } else if (tiers.celestial === 5) {
    recommendedAction =
      'Sovereign Celestial 「極」 Apex achieved — periodic spaced reviews keep FSRS retrievability locked near 100%.';
  }

  return {
    char: params.char,
    tiers,
    details,
    viterbi,
    prestigeScore,
    highestRank,
    activeAuraCount,
    activeRankCount: activeRankSet.size,
    dominantAuraId: dom.dominantId,
    recommendedAction,
  };
}

export interface Aura2UpgradeEvent {
  headline: string;
  detail: string;
  accentHex: string;
  secondaryHex: string;
  auraId?: EssenceId;
  newTier?: EvolutionTier;
  isRare: boolean;
}

const AURA2_TUNING_KEY = 'kurogane_aura_prototype_v4';
const AURA2_TUNING_REV_KEY = 'kurogane_aura_prototype_rev_v1';

/** Loads the user's persisted Aura 2.0 visual tuning (auto-adopting newly baked default revisions). */
export function loadAura2CardTuning(): PrototypeCardTuning {
  const base: PrototypeCardTuning = {
    ...DEFAULT_PROTOTYPE_TUNING,
    ...(BAKED_AURA2_CARD_TUNING ?? {}),
  };
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return base;
    }
    const savedRev = Number(window.localStorage.getItem(AURA2_TUNING_REV_KEY) ?? '0') || 0;
    if (BAKED_AURA2_CARD_TUNING && UI_STYLE_DEFAULTS_REVISION > savedRev) {
      window.localStorage.setItem(AURA2_TUNING_REV_KEY, String(UI_STYLE_DEFAULTS_REVISION));
      window.localStorage.setItem(AURA2_TUNING_KEY, JSON.stringify(base));
      return base;
    }
    const raw = window.localStorage.getItem(AURA2_TUNING_KEY);
    if (!raw) return base;
    return { ...base, ...(JSON.parse(raw) as Partial<PrototypeCardTuning>) };
  } catch {
    return base;
  }
}

export function syncAura2TuningRevisionAfterBake(revision: number): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(AURA2_TUNING_REV_KEY, String(revision));
    }
  } catch {
    // ignore
  }
}

/**
 * Primary Live App Entrypoint:
 * Evaluates a Kanji using its persisted `viterbiHistory` (if recorded) or seamlessly
 * synthesizes legacy priors from `KanjiProgress` so existing players keep 100% of progress.
 */
export function evaluateLiveKanjiAura2(
  char: string,
  progress?: KanjiProgress,
  nowMs: number = Date.now()
): Aura2KanjiEvaluation {
  const hasRealLog = Boolean(progress?.viterbiHistory && progress.viterbiHistory.length > 0);
  return evaluateKanjiAura2({
    char,
    progress,
    observations: hasRealLog ? progress!.viterbiHistory : undefined,
    nowMs,
  });
}

/** Detects newly unlocked Auras, tier-ups, or Viterbi cognitive state promotions between rounds. */
export function detectAura2Upgrade(
  prev: Aura2KanjiEvaluation,
  next: Aura2KanjiEvaluation
): Aura2UpgradeEvent | null {
  let bestAura: EssenceId | null = null;
  let bestRank = 0;
  let bestTier: EvolutionTier = 0;

  for (const id of CONDENSED_ESSENCE_ORDER) {
    const oldT = prev.tiers[id];
    const newT = next.tiers[id];
    if (newT > oldT) {
      const rank = CONDENSED_ESSENCES[id].rank;
      if (rank > bestRank || (rank === bestRank && newT > bestTier)) {
        bestAura = id;
        bestRank = rank;
        bestTier = newT;
      }
    }
  }

  if (bestAura) {
    const def = CONDENSED_ESSENCES[bestAura];
    const wasNew = prev.tiers[bestAura] === 0;
    return {
      headline: wasNew
        ? `${def.name} Awakened · T${bestTier}`
        : `${def.name} Evolved → T${bestTier}`,
      detail: `${def.signatureFxName} · Viterbi S${next.viterbi.currentState} · Prestige ${next.prestigeScore}`,
      accentHex: def.primaryHex,
      secondaryHex: def.secondaryHex,
      auraId: bestAura,
      newTier: bestTier,
      isRare: bestRank >= 3 || bestTier >= 4,
    };
  }

  // Only celebrate genuine upward cognitive mastery ascensions (S2+ with real recall, never S0->S1 loss!)
  if (
    next.viterbi.currentState > prev.viterbi.currentState &&
    next.viterbi.currentState >= 2 &&
    !next.viterbi.lapseDetected &&
    next.activeAuraCount > 0
  ) {
    const s = next.viterbi.currentState;
    return {
      headline: `Viterbi Cognitive Ascension → S${s}`,
      detail: `Posterior E[S]=${next.viterbi.expectedMastery.toFixed(2)} · FSRS Stability ${next.viterbi.coupledFsrsStabilityDays.toFixed(1)}d`,
      accentHex: s >= 5 ? '#fbbf24' : s >= 4 ? '#a855f7' : '#38bdf8',
      secondaryHex: '#ffffff',
      isRare: s >= 4,
    };
  }

  return null;
}

export interface BatchAura2BenchmarkSummary {
  totalKanjiEvaluated: number;
  elapsedMs: number;
  avgMicrosPerKanji: number;
  stateDistribution: [number, number, number, number, number, number];
  totalPrestigeScore: number;
  celestialCount: number;
  mercuryCount: number;
  eclipseCount: number;
}

/**
 * Evaluates an entire Codex progress map in one pass and reports exact runtime telemetry
 * (verifies smooth 1,410-Kanji scalability before production cutover).
 */
export function computeBatchAura2Summary(
  progressMap: Record<string, KanjiProgress>,
  nowMs: number = Date.now()
): BatchAura2BenchmarkSummary {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const dist: [number, number, number, number, number, number] = [0, 0, 0, 0, 0, 0];
  let totalPrestigeScore = 0;
  let celestialCount = 0;
  let mercuryCount = 0;
  let eclipseCount = 0;

  const keys = Object.keys(progressMap);
  for (let i = 0; i < keys.length; i++) {
    const ch = keys[i];
    const evalRes = evaluateKanjiAura2({ char: ch, progress: progressMap[ch], nowMs });
    dist[evalRes.viterbi.currentState] += 1;
    totalPrestigeScore += evalRes.prestigeScore;
    if (evalRes.tiers.celestial > 0) celestialCount++;
    if (evalRes.tiers.mercury > 0) mercuryCount++;
    if (evalRes.tiers.eclipse > 0) eclipseCount++;
  }

  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const elapsedMs = Number(Math.max(0.01, t1 - t0).toFixed(2));
  const avgMicrosPerKanji =
    keys.length > 0 ? Number(((elapsedMs * 1000) / keys.length).toFixed(2)) : 0;

  return {
    totalKanjiEvaluated: keys.length,
    elapsedMs,
    avgMicrosPerKanji,
    stateDistribution: dist,
    totalPrestigeScore,
    celestialCount,
    mercuryCount,
    eclipseCount,
  };
}
