import { boundedStability, skillClock, facetRecall } from './retrieval';
import { KanjiProgress } from '../types/kanji';

/**
 * =============================================================================
 * KUROGANE KANJI — MODE 2.0 PSYCHOMETRIC, SPEED-PAR, LOSS & FSRS MATH ENGINE
 * =============================================================================
 *
 * Grounded in established cognitive science & psychometric models:
 * 1. Pretesting / Productive Failure (Kornell, Hays & Bjork, 2009):
 *    First retrieval attempt is mandatory before "I Don't Know" unlocks.
 * 2. Hick–Hyman Law + Visual Search (Hick 1952; Hyman 1953; Treisman/Wolfe):
 *    Expected par time T_par(n) scales with choice count n:
 *      T_par(n) = 1.2 + 0.45 * log2(n + 1) + 0.16 * n  (seconds)
 *    6 options -> ~3.4s | 12 options -> ~4.8s | 18 options -> ~6.0s
 * 3. Shannon Information Difficulty Multiplier:
 *    Scales XP with log2(n) / log2(6) relative entropy so denser grids reward
 *    lower blind-guessing odds (6 -> 1.00x, 12 -> 1.27x, 18 -> 1.43x).
 * 4. Beta–Binomial Bayesian Knowledge Estimate (Corbett & Anderson / BKT family):
 *    Neutral prior Beta(1.5, 1.5); updates alpha/beta per outcome to produce
 *    statistically honest recall probability p_hat = alpha / (alpha + beta)
 *    and 90% conservative lower bound p_low without 0/1 or 1/1 edge distortion.
 * 5. EWMA (lambda = 0.35) Power-Law Practice Tracking:
 *    Tracks recent misses/round and pace ratio so old mistakes fade as learners improve.
 * 6. FSRS-Inspired Memory Stability (S, days) & Difficulty (D in [1, 10]):
 *    Forgetting curve R(t) = (1 + t / (9 * S))^-1; losses trigger a real lapse.
 */

export const MODE2_PSYCHOMETRIC_CONFIG = {
  /** Maximum attempts allowed per Mode 2.0 sentence before auto-loss (3 misses = lost). */
  maxAttempts: 3,
  /** Base accuracy score by wrong attempt count: 0 -> 100, 1 -> 65, 2 -> 35, 3+/lost -> 0. */
  attemptBaseScores: [100, 65, 35] as const,
  /** Base penalty if a free hint was revealed before solving cleanly. */
  hintCleanPenalty: 8,
  /** Maximum speed bonus awarded ONLY on 1st-try hintless clean solves. */
  maxSpeedBonus: 20,
  /** Speed bonus tapers linearly to 0 at this multiple of T_par(n). */
  speedZeroMultiplier: 2.2,
  /** Hick–Hyman + visual search constants (in seconds). */
  parInterceptSec: 1.2,
  parHickCoeffSec: 0.45,
  parVisualScanSecPerOption: 0.16,
  /** Shannon entropy scaling weight for XP difficulty multiplier. */
  shannonXpWeight: 0.7,
  /** Neutral Beta–Binomial prior parameters Beta(alpha0, beta0). */
  priorAlpha: 1.5,
  priorBeta: 1.5,
  /** Evidence weights for Beta updates. */
  evidenceCleanFirstTry: { alpha: 1.0, beta: 0.0 },
  evidenceSecondTry: { alpha: 0.5, beta: 0.5 },
  evidenceThirdTry: { alpha: 0.3, beta: 0.7 },
  evidenceLoss: { alpha: 0.0, beta: 1.25 },
  /** EWMA smoothing factor (higher = faster response to recent improvement/lapses). */
  ewmaLambda: 0.35,
  /** FSRS initial memory stability (days) & difficulty (1..10). */
  initialStabilityDays: 1.0,
  initialDifficulty: 5.0,
  minStabilityDays: 0.25,
  maxStabilityDays: 365,
} as const;

export type Mode2RoundOutcomeKind =
  | 'flawless_fast'
  | 'flawless'
  | 'recovered'
  | 'lost_attempts'
  | 'lost_giveup';

export interface Mode2RoundEvaluation {
  baseScore: number; // 0..100 (0 on loss)
  speedBonus: number; // 0..20 (ONLY on 1st-try hintless clean solve)
  totalScore: number; // baseScore + speedBonus (0 on loss)
  maxBaseScore: number; // 100
  parMs: number;
  paceRatio: number; // elapsedMs / parMs
  choiceDifficultyMultiplier: number; // 1.00 (6) -> 1.27 (12) -> 1.43 (18)
  lost: boolean;
  gaveUp: boolean;
  outcomeKind: Mode2RoundOutcomeKind;
  ratingLabel: string;
}

export type KanjiPsychometricStatus =
  | 'unassessed'
  | 'failing'
  | 'shaky'
  | 'learning'
  | 'solid';

export interface KanjiPsychometricSummary {
  status: KanjiPsychometricStatus;
  statusLabel: string;
  accentHex: string;
  /** Posterior recall probability p_hat = alpha / (alpha + beta) in [0, 1]. */
  posteriorRecall: number;
  /** Posterior recall as 0..100 integer percentage. */
  recallPct: number;
  /** Conservative 90% lower bound on recall probability. */
  conservativeLowerBound: number;
  /** Beta parameters after prior + observed evidence. */
  alpha: number;
  beta: number;
  effectiveSamples: number;
  /** Total Mode 2.0 attempts and explicit losses. */
  attempts: number;
  lossCount: number;
  lossRatePct: number;
  consecutiveLosses: number;
  firstTryAccuracyPct: number;
  /** EWMA recent average misses per round (0..3). */
  ewmaMisses: number;
  /** EWMA pace ratio vs. choice-adjusted par (1.0 = exact par, <1.0 = faster). */
  ewmaPaceRatio: number;
  /** FSRS-inspired memory stability (days), difficulty (1..10), and current retrievability (0..1). */
  stabilityDays: number;
  difficulty: number;
  retrievability: number;
  /** Human-readable concise diagnostic badge text. */
  summaryLine: string;
}

/**
 * Hick–Hyman + Visual Search expected fast-recognition par time in milliseconds.
 * 6 choices -> ~3.42s | 12 choices -> ~4.79s | 18 choices -> ~5.99s
 */
export function computeChoiceParMs(optionCount: number): number {
  const n = Math.max(2, Math.min(36, Math.round(optionCount || 12)));
  const sec =
    MODE2_PSYCHOMETRIC_CONFIG.parInterceptSec +
    MODE2_PSYCHOMETRIC_CONFIG.parHickCoeffSec * Math.log2(n + 1) +
    MODE2_PSYCHOMETRIC_CONFIG.parVisualScanSecPerOption * n;
  return Math.round(sec * 1000);
}

/**
 * Shannon information difficulty multiplier relative to the legacy 6-choice baseline:
 * M(n) = 1 + 0.70 * max(0, log2(n) / log2(6) - 1)
 * 6 choices -> 1.00x | 12 choices -> 1.27x | 18 choices -> 1.43x
 */
export function computeChoiceDifficultyMultiplier(optionCount: number): number {
  const n = Math.max(6, Math.min(36, Math.round(optionCount || 6)));
  const entropyRatio = Math.log2(n) / Math.log2(6);
  const raw = 1 + MODE2_PSYCHOMETRIC_CONFIG.shannonXpWeight * Math.max(0, entropyRatio - 1);
  return Number(Math.max(1.0, Math.min(1.65, raw)).toFixed(2));
}

/**
 * Computes the speed bonus (0..20) for a 1st-try hintless clean solve,
 * leveled fairly against T_par(optionCount).
 */
export function computeChoiceAdjustedSpeedBonus(elapsedMs: number, optionCount: number): number {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return 0;
  const parMs = computeChoiceParMs(optionCount);
  const zeroMs = parMs * MODE2_PSYCHOMETRIC_CONFIG.speedZeroMultiplier;
  if (elapsedMs <= parMs) return MODE2_PSYCHOMETRIC_CONFIG.maxSpeedBonus;
  if (elapsedMs >= zeroMs) return 0;
  const ratio = (zeroMs - elapsedMs) / Math.max(1, zeroMs - parMs);
  return Math.round(MODE2_PSYCHOMETRIC_CONFIG.maxSpeedBonus * Math.max(0, Math.min(1, ratio)));
}

/**
 * Evaluates a single Mode 2.0 round's score, choice-leveled speed bonus,
 * pace ratio, and loss state. Losses strictly yield 0 points.
 */
export function evaluateMode2RoundPerformance(params: {
  wrongAttempts: number;
  lost: boolean;
  gaveUp?: boolean;
  usedHint: boolean;
  optionCount: number;
  elapsedMs: number;
}): Mode2RoundEvaluation {
  const optionCount = Math.max(6, Math.round(params.optionCount || 12));
  const parMs = computeChoiceParMs(optionCount);
  const safeElapsed = Math.max(300, Math.min(60000, Math.round(params.elapsedMs || parMs)));
  const paceRatio = Number((safeElapsed / Math.max(1, parMs)).toFixed(2));
  const choiceDifficultyMultiplier = computeChoiceDifficultyMultiplier(optionCount);

  if (params.lost || params.gaveUp || params.wrongAttempts >= MODE2_PSYCHOMETRIC_CONFIG.maxAttempts) {
    const gaveUp = Boolean(params.gaveUp);
    return {
      baseScore: 0,
      speedBonus: 0,
      totalScore: 0,
      maxBaseScore: 100,
      parMs,
      paceRatio,
      choiceDifficultyMultiplier,
      lost: true,
      gaveUp,
      outcomeKind: gaveUp ? 'lost_giveup' : 'lost_attempts',
      ratingLabel: gaveUp ? 'Lost · Gave Up' : 'Lost · 3 Misses',
    };
  }

  const misses = Math.max(0, Math.min(MODE2_PSYCHOMETRIC_CONFIG.attemptBaseScores.length - 1, params.wrongAttempts));
  let baseScore: number = MODE2_PSYCHOMETRIC_CONFIG.attemptBaseScores[misses];
  if (misses === 0 && params.usedHint) {
    baseScore = Math.max(60, baseScore - MODE2_PSYCHOMETRIC_CONFIG.hintCleanPenalty);
  }

  const speedBonus =
    misses === 0 && !params.usedHint
      ? computeChoiceAdjustedSpeedBonus(safeElapsed, optionCount)
      : 0;

  let outcomeKind: Mode2RoundOutcomeKind = 'recovered';
  let ratingLabel = misses === 1 ? 'Recovered (2nd Try)' : 'Clutch Save (3rd Try)';
  if (misses === 0) {
    if (speedBonus >= 14) {
      outcomeKind = 'flawless_fast';
      ratingLabel = 'Lightning Flawless';
    } else {
      outcomeKind = 'flawless';
      ratingLabel = params.usedHint ? 'Guided Clean' : 'Clean First Try';
    }
  }

  return {
    baseScore,
    speedBonus,
    totalScore: baseScore + speedBonus,
    maxBaseScore: 100,
    parMs,
    paceRatio,
    choiceDifficultyMultiplier,
    lost: false,
    gaveUp: false,
    outcomeKind,
    ratingLabel,
  };
}

/**
 * Mode 2.5 Reverse Match expected sentence-reading par time in milliseconds.
 * Scanning full Japanese sentences scales linearly per candidate sentence:
 * 4 sentences -> 7.0s par | 6 sentences -> 9.3s par
 */
export function computeMode25SentenceParMs(sentenceCount: number): number {
  const m = Math.max(2, Math.min(8, Math.round(sentenceCount || 4)));
  return Math.round((2.4 + 1.15 * m) * 1000);
}

/**
 * Mode 2.5 Shannon information difficulty multiplier relative to 4-sentence standard:
 * 4 sentences -> 1.00x | 6 sentences -> 1.28x
 */
export function computeMode25DifficultyMultiplier(sentenceCount: number): number {
  const m = Math.max(4, Math.min(8, Math.round(sentenceCount || 4)));
  const entropyRatio = Math.log2(m) / Math.log2(4);
  const raw = 1 + 0.96 * Math.max(0, entropyRatio - 1);
  return Number(Math.max(1.0, Math.min(1.5, raw)).toFixed(2));
}

/**
 * Attempt cap for Mode 2.5 scaled to sentence count so learners can never brute-force
 * down to a free guess: 4 sentences -> 2 attempts (1 miss max) | 6 sentences -> 3 attempts (2 misses max).
 */
export function getMode25MaxAttempts(sentenceCount: number): number {
  return sentenceCount >= 6 ? 3 : 2;
}

/**
 * Evaluates a Mode 2.5 Reverse Match round's score, sentence-par speed bonus,
 * choice multiplier, and strict 0-pt loss state.
 */
export function evaluateMode25RoundPerformance(params: {
  wrongAttempts: number;
  lost: boolean;
  gaveUp?: boolean;
  hintsUsed: number;
  sentenceCount: number;
  elapsedMs: number;
}): Mode2RoundEvaluation {
  const sentenceCount = Math.max(4, Math.round(params.sentenceCount || 4));
  const maxAttempts = getMode25MaxAttempts(sentenceCount);
  const parMs = computeMode25SentenceParMs(sentenceCount);
  const safeElapsed = Math.max(400, Math.min(60000, Math.round(params.elapsedMs || parMs)));
  const paceRatio = Number((safeElapsed / Math.max(1, parMs)).toFixed(2));
  const choiceDifficultyMultiplier = computeMode25DifficultyMultiplier(sentenceCount);

  if (params.lost || params.gaveUp || params.wrongAttempts >= maxAttempts) {
    const gaveUp = Boolean(params.gaveUp);
    return {
      baseScore: 0,
      speedBonus: 0,
      totalScore: 0,
      maxBaseScore: 100,
      parMs,
      paceRatio,
      choiceDifficultyMultiplier,
      lost: true,
      gaveUp,
      outcomeKind: gaveUp ? 'lost_giveup' : 'lost_attempts',
      ratingLabel: gaveUp ? 'Lost · Gave Up' : `Lost · ${maxAttempts} Misses`,
    };
  }

  const misses = Math.max(0, params.wrongAttempts);
  let baseScore =
    maxAttempts === 2
      ? misses === 0
        ? 100
        : 60
      : misses === 0
        ? 100
        : misses === 1
          ? 65
          : 35;

  if (misses === 0 && params.hintsUsed > 0) {
    baseScore = Math.max(60, baseScore - (params.hintsUsed >= 2 ? 15 : 8));
  }

  let speedBonus = 0;
  if (misses === 0 && params.hintsUsed === 0) {
    const zeroMs = parMs * MODE2_PSYCHOMETRIC_CONFIG.speedZeroMultiplier;
    if (safeElapsed <= parMs) {
      speedBonus = MODE2_PSYCHOMETRIC_CONFIG.maxSpeedBonus;
    } else if (safeElapsed < zeroMs) {
      const ratio = (zeroMs - safeElapsed) / Math.max(1, zeroMs - parMs);
      speedBonus = Math.round(MODE2_PSYCHOMETRIC_CONFIG.maxSpeedBonus * Math.max(0, Math.min(1, ratio)));
    }
  }

  let outcomeKind: Mode2RoundOutcomeKind = 'recovered';
  let ratingLabel = misses === 1 ? 'Recovered (2nd Try)' : 'Clutch Save (3rd Try)';
  if (misses === 0) {
    if (speedBonus >= 14) {
      outcomeKind = 'flawless_fast';
      ratingLabel = 'Lightning Reverse';
    } else {
      outcomeKind = 'flawless';
      ratingLabel = params.hintsUsed > 0 ? 'Guided Reverse' : 'Clean First Try';
    }
  }

  return {
    baseScore,
    speedBonus,
    totalScore: baseScore + speedBonus,
    maxBaseScore: 100,
    parMs,
    paceRatio,
    choiceDifficultyMultiplier,
    lost: false,
    gaveUp: false,
    outcomeKind,
    ratingLabel,
  };
}

/**
 * FSRS power-law forgetting curve: R(t) = (1 + t / (9 * S))^-1
 * where t is elapsed days since last review and S is memory stability in days.
 */
export function computeFsrsRetrievability(elapsedDays: number, stabilityDays: number): number {
  const safeDays = Math.max(0, elapsedDays);
  const safeS = Math.max(MODE2_PSYCHOMETRIC_CONFIG.minStabilityDays, stabilityDays);
  return Number((1 / (1 + safeDays / (9 * safeS))).toFixed(3));
}

export interface KanjiPsychometricUpdateResult {
  alpha: number;
  beta: number;
  ewmaMisses: number;
  ewmaPaceRatio: number;
  stabilityDays: number;
  difficulty: number;
}

/**
 * Computes updated Beta–Binomial (alpha, beta), EWMA misses & pace ratio,
 * and FSRS memory stability & difficulty after a Mode 2.0 round.
 */
export function updateKanjiPsychometrics(params: {
  facet?: 'context' | 'reverse';
  nowMs?: number;
  prev?: KanjiProgress;
  wrongAttempts: number;
  lost: boolean;
  gaveUp?: boolean;
  usedHint: boolean;
  paceRatio: number;
}): KanjiPsychometricUpdateResult {
  const cfg = MODE2_PSYCHOMETRIC_CONFIG;
  const p = params.prev;

  // Initialize smoothly from prior or legacy counts if first v6 update
  const prevAlpha =
    typeof p?.mode2BetaAlpha === 'number' && p.mode2BetaAlpha > 0
      ? p.mode2BetaAlpha
      : cfg.priorAlpha + Math.min(8, (p?.mode2Correct ?? 0) * 0.75);
  const prevBeta =
    typeof p?.mode2BetaBeta === 'number' && p.mode2BetaBeta > 0
      ? p.mode2BetaBeta
      : cfg.priorBeta + Math.min(8, (p?.mode2WrongAttempts ?? 0) * 0.45 + (p?.mode2LossCount ?? 0) * 1.25);

  let dAlpha = 0;
  let dBeta = 0;
  if (params.lost || params.gaveUp) {
    dAlpha = cfg.evidenceLoss.alpha;
    dBeta = cfg.evidenceLoss.beta;
  } else if (params.wrongAttempts === 0) {
    dAlpha = params.usedHint ? 0.75 : cfg.evidenceCleanFirstTry.alpha;
    dBeta = params.usedHint ? 0.25 : cfg.evidenceCleanFirstTry.beta;
  } else if (params.wrongAttempts === 1) {
    dAlpha = cfg.evidenceSecondTry.alpha;
    dBeta = cfg.evidenceSecondTry.beta;
  } else {
    dAlpha = cfg.evidenceThirdTry.alpha;
    dBeta = cfg.evidenceThirdTry.beta;
  }

  const alpha = Number((prevAlpha + dAlpha).toFixed(3));
  const beta = Number((prevBeta + dBeta).toFixed(3));

  // Effective miss count for EWMA (giving up counts at least 2 misses; 3-miss loss counts 3)
  const observedMisses = params.lost
    ? params.gaveUp
      ? Math.max(2, Math.min(cfg.maxAttempts, params.wrongAttempts + 1))
      : cfg.maxAttempts
    : Math.max(0, Math.min(cfg.maxAttempts, params.wrongAttempts));

  const hasPrevEwma = typeof p?.mode2EwmaMisses === 'number' && (p?.mode2Attempts ?? 0) > 0;
  const ewmaMisses = Number(
    (hasPrevEwma
      ? (p!.mode2EwmaMisses as number) * (1 - cfg.ewmaLambda) + observedMisses * cfg.ewmaLambda
      : observedMisses
    ).toFixed(3)
  );

  const clampedPace = Math.max(0.2, Math.min(4.0, params.paceRatio || 1.0));
  const hasPrevPace = typeof p?.mode2EwmaPaceRatio === 'number' && (p?.mode2Attempts ?? 0) > 0;
  const ewmaPaceRatio = Number(
    (hasPrevPace
      ? (p!.mode2EwmaPaceRatio as number) * (1 - cfg.ewmaLambda) + clampedPace * cfg.ewmaLambda
      : clampedPace
    ).toFixed(3)
  );

  // FSRS-inspired Stability S (days) and Difficulty D (1..10)
  const clock = skillClock(p, params.facet ?? 'context');
  const prevS = clock?.stability ?? (p?.retrievalV1 ? cfg.initialStabilityDays :
    p?.mode2FsrsStabilityDays || cfg.initialStabilityDays);
  const prevD =
    typeof p?.mode2FsrsDifficulty === 'number' && p.mode2FsrsDifficulty > 0
      ? p.mode2FsrsDifficulty
      : cfg.initialDifficulty;

  let nextS = prevS;
  let nextD = prevD;

  if (params.lost || params.gaveUp) {
    // Formal lapse: sharp stability drop and difficulty increase
    nextS = Math.max(cfg.minStabilityDays, prevS * 0.35);
    nextD = Math.min(10, prevD + 1.4);
  } else if (params.wrongAttempts === 0 && !params.usedHint) {
    if (clampedPace <= 1.2) {
      // Fast independent recall
      nextS = Math.min(cfg.maxStabilityDays, prevS * (2.0 + 0.5 * (1 - prevD / 12)));
      nextD = Math.max(1, prevD - 0.55);
    } else {
      // Accurate thoughtful recall
      nextS = Math.min(cfg.maxStabilityDays, prevS * (1.55 + 0.35 * (1 - prevD / 12)));
      nextD = Math.max(1, prevD - 0.3);
    }
  } else {
    // Recovered or hinted practice does not extend stability.
    nextS = prevS;
    nextD = Math.min(10, prevD + (params.wrongAttempts > 0 ? 0.35 : 0.1));
  }

  return {
    alpha,
    beta,
    ewmaMisses,
    ewmaPaceRatio,
    stabilityDays: Number(boundedStability(prevS, nextS,
      clock?.tested ? ((params.nowMs ?? Date.now()) - clock.seen) / 86_400_000 : 0,
      params.wrongAttempts === 0 && !params.usedHint).toFixed(2)),
    difficulty: Number(nextD.toFixed(2)),
  };
}

/**
 * Produces the complete Bayesian + EWMA + FSRS diagnostic profile for any kanji.
 */
export function evaluateKanjiPsychometrics(
  progress?: KanjiProgress,
  nowMs: number = Date.now()
): KanjiPsychometricSummary {
  const cfg = MODE2_PSYCHOMETRIC_CONFIG;
  const attempts = progress?.mode2Attempts ?? 0;

  if (!progress || attempts === 0) {
    return {
      status: 'unassessed',
      statusLabel: 'New',
      accentHex: '#94a3b8',
      posteriorRecall: 0.5,
      recallPct: 50,
      conservativeLowerBound: 0.18,
      alpha: cfg.priorAlpha,
      beta: cfg.priorBeta,
      effectiveSamples: 0,
      attempts: 0,
      lossCount: 0,
      lossRatePct: 0,
      consecutiveLosses: 0,
      firstTryAccuracyPct: 0,
      ewmaMisses: 0,
      ewmaPaceRatio: 1.0,
      stabilityDays: cfg.initialStabilityDays,
      difficulty: cfg.initialDifficulty,
      retrievability: 1.0,
      summaryLine: 'Not yet tested in Mode 2.0',
    };
  }

  const lossCount = progress.mode2LossCount ?? 0;
  const consecutiveLosses = progress.mode2ConsecutiveLosses ?? 0;
  const lossRatePct = Math.round((lossCount / Math.max(1, attempts)) * 100);

  const alpha =
    typeof progress.mode2BetaAlpha === 'number' && progress.mode2BetaAlpha > 0
      ? progress.mode2BetaAlpha
      : cfg.priorAlpha + Math.min(8, progress.mode2Correct * 0.75);
  const beta =
    typeof progress.mode2BetaBeta === 'number' && progress.mode2BetaBeta > 0
      ? progress.mode2BetaBeta
      : cfg.priorBeta + Math.min(8, (progress.mode2WrongAttempts ?? 0) * 0.45 + lossCount * 1.25);

  const totalMass = alpha + beta;
  const posteriorRecall = alpha / Math.max(0.001, totalMass);
  const recallPct = Math.round(posteriorRecall * 100);
  const variance = (alpha * beta) / (totalMass * totalMass * (totalMass + 1));
  const conservativeLowerBound = Number(
    Math.max(0, posteriorRecall - 1.28 * Math.sqrt(Math.max(0, variance))).toFixed(3)
  );
  const effectiveSamples = Number(
    Math.max(0, totalMass - (cfg.priorAlpha + cfg.priorBeta)).toFixed(2)
  );

  const firstTryCorrect =
    typeof progress.mode2FirstTryCorrect === 'number'
      ? progress.mode2FirstTryCorrect
      : Math.max(0, progress.mode2Correct - (progress.mode2WrongAttempts ?? 0));
  const firstTryAccuracyPct = Math.round(
    (Math.max(0, Math.min(attempts, firstTryCorrect)) / Math.max(1, attempts)) * 100
  );

  const ewmaMisses =
    typeof progress.mode2EwmaMisses === 'number'
      ? Number(progress.mode2EwmaMisses.toFixed(2))
      : Number(((progress.mode2WrongAttempts ?? 0) / Math.max(1, attempts)).toFixed(2));
  const ewmaPaceRatio =
    typeof progress.mode2EwmaPaceRatio === 'number'
      ? Number(progress.mode2EwmaPaceRatio.toFixed(2))
      : 1.0;

  const stabilityDays =
    typeof progress.mode2FsrsStabilityDays === 'number' && progress.mode2FsrsStabilityDays > 0
      ? progress.mode2FsrsStabilityDays
      : cfg.initialStabilityDays;
  const difficulty =
    typeof progress.mode2FsrsDifficulty === 'number' && progress.mode2FsrsDifficulty > 0
      ? progress.mode2FsrsDifficulty
      : cfg.initialDifficulty;
  const retrievability = facetRecall(progress, ['context', 'reverse'], nowMs, stabilityDays);

  let status: KanjiPsychometricStatus = 'learning';
  let statusLabel = 'Learning';
  let accentHex = '#7dd3fc';

  if (
    consecutiveLosses >= 2 ||
    (lossCount >= 2 && posteriorRecall < 0.52) ||
    (attempts >= 2 && posteriorRecall < 0.42)
  ) {
    status = 'failing';
    statusLabel = 'Failing';
    accentHex = '#f06464';
  } else if (
    consecutiveLosses >= 1 ||
    (lossCount >= 1 && posteriorRecall < 0.74) ||
    posteriorRecall < 0.68 ||
    ewmaMisses >= 1.0
  ) {
    status = 'shaky';
    statusLabel = 'Shaky';
    accentHex = '#fb923c';
  } else if (
    (posteriorRecall >= 0.85 && effectiveSamples >= 3.5 && lossCount === 0) ||
    (conservativeLowerBound >= 0.72 && effectiveSamples >= 4.5)
  ) {
    status = 'solid';
    statusLabel = 'Solid';
    accentHex = '#68e6b0';
  }

  const missesText = `${ewmaMisses.toFixed(1)} avg misses`;
  const lossText = lossCount > 0 ? ` · ${lossCount} loss${lossCount === 1 ? '' : 'es'}` : '';
  const summaryLine =
    status === 'failing'
      ? `Failing · ${recallPct}% recall${lossText} · ${missesText}`
      : status === 'shaky'
        ? `Shaky · ${recallPct}% recall${lossText} · ${missesText}`
        : status === 'solid'
          ? `Solid · ${recallPct}% recall · ${ewmaPaceRatio.toFixed(2)}× par`
          : `Learning · ${recallPct}% recall · ${missesText}`;

  return {
    status,
    statusLabel,
    accentHex,
    posteriorRecall: Number(posteriorRecall.toFixed(3)),
    recallPct,
    conservativeLowerBound,
    alpha,
    beta,
    effectiveSamples,
    attempts,
    lossCount,
    lossRatePct,
    consecutiveLosses,
    firstTryAccuracyPct,
    ewmaMisses,
    ewmaPaceRatio,
    stabilityDays,
    difficulty,
    retrievability,
    summaryLine,
  };
}
