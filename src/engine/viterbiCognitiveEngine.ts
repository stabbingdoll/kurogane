// =============================================================================
// KUROGANE KANJI — VITERBI HMM COGNITIVE MASTERY DECODER (COUPLED WITH FSRS)
// =============================================================================
//
// Mathematical Architecture:
//   1. Discrete 6-State Hidden Markov Model (HMM):
//        S = { 0: Unseen, 1: Fragile/Lapsed, 2: Recognition,
//              3: Fluent Recall, 4: Deep Consolidation, 5: Sovereign Mastery }
//   2. Time-Inhomogeneous Continuous-Time Forgetting-Coupled Transition Matrix:
//        A_t(i -> j | dt, S_fsrs, mode) = normalize( F(dt, S_fsrs) * L(mode, dt) )
//      where F(dt, S) derives directly from FSRS power-law retrievability:
//        R(dt, S) = (1 + dt / (9 * S))^-1,  hazard f = 1 - R(dt, S).
//      - Long gaps without review pull latent state downward naturally.
//      - Spaced retrieval (Bjork desirable difficulty) increases upward lift
//        compared to massed same-minute cramming.
//   3. Multi-Channel Psychometric Emission Likelihood B(s, O_t):
//        log B(s, O_t) = log P(outcome | s, K, hint)      [Guess-corrected IRT/BKT]
//                      + log P(paceRatio | s, outcome)    [Hick-Hyman log-normal RT]
//                      + log P(entropy | s, outcome)      [Shannon log2(K) evidence]
//                      + log P(production | s, mode)      [Active recall / Kiwami lift]
//   4. Exact Log-Space Viterbi Decoding (MAP optimal latent state trajectory q*):
//        log delta_t(j) = max_i [ log delta_{t-1}(i) + log A_t(i,j) ] + log B(j, O_t)
//        psi_t(j)       = argmax_i [ log delta_{t-1}(i) + log A_t(i,j) ]
//      Zero floating-point underflow even over hundreds of historical reviews.
//   5. Exact Log-Space Forward Filtering (log-sum-exp) + Shannon State Entropy:
//        alpha_t(s) = P(S_t = s | O_{1:t})
//        H(S_t)     = -sum_s alpha_t(s) * log2(alpha_t(s))
//      Plus current-time forgetting projection to `nowMs`.
//   6. Cognitive Diagnostics:
//        - Lucky-guess resistance (single slow low-K hit cannot jump S0 -> S4)
//        - Slip vs. Genuine Lapse separation (1 miss at S5 = slip; 2-3 misses = lapse)
//        - Comeback / Kintsugi Redemption detection (Viterbi drop <= S1 -> climb >= S3)
// =============================================================================

import { boundedStability } from './retrieval';
import { computeFsrsRetrievability, MODE2_PSYCHOMETRIC_CONFIG } from './mode2Psychometrics';
import type { ResponseModality } from '../types/lifelongProfile';

export type CognitiveStateId = 0 | 1 | 2 | 3 | 4 | 5;

export const COGNITIVE_STATE_COUNT = 6 as const;

export interface CognitiveStateMeta {
  id: CognitiveStateId;
  code: string;
  name: string;
  jpName: string;
  accentHex: string;
  description: string;
  /** Latent mastery competence theta_s in (0, 1) */
  competenceTheta: number;
  /** Careless slip rate sigma_s when truly in state s */
  slipRate: number;
  /** Expected Hick-Hyman log-pace mean (paceRatio = elapsedMs / parMs) */
  expectedPaceRatio: number;
  /** Log-pace standard deviation */
  paceLogSigma: number;
}

export const COGNITIVE_STATES: readonly CognitiveStateMeta[] = [
  {
    id: 0,
    code: 'S0',
    name: 'Unseen Vessel',
    jpName: '未見',
    accentHex: '#71717a',
    description: 'No neural trace yet; correct answers occur only near chance rate 1/K.',
    competenceTheta: 0.02,
    slipRate: 0.0,
    expectedPaceRatio: 2.15,
    paceLogSigma: 0.55,
  },
  {
    id: 1,
    code: 'S1',
    name: 'Fragile Trace',
    jpName: '微痕',
    accentHex: '#f43f5e',
    description: 'Weak or lapsed memory; high miss velocity, slow recall, hint-reliant.',
    competenceTheta: 0.24,
    slipRate: 0.12,
    expectedPaceRatio: 1.65,
    paceLogSigma: 0.48,
  },
  {
    id: 2,
    code: 'S2',
    name: 'Recognition',
    jpName: '認知',
    accentHex: '#f59e0b',
    description: 'Passive recognition emerging; handles standard choices with effort.',
    competenceTheta: 0.56,
    slipRate: 0.1,
    expectedPaceRatio: 1.24,
    paceLogSigma: 0.42,
  },
  {
    id: 3,
    code: 'S3',
    name: 'Fluent Recall',
    jpName: '習熟',
    accentHex: '#38bdf8',
    description: 'Reliable first-try recall near Hick–Hyman speed par across contexts.',
    competenceTheta: 0.8,
    slipRate: 0.075,
    expectedPaceRatio: 0.94,
    paceLogSigma: 0.36,
  },
  {
    id: 4,
    code: 'S4',
    name: 'Deep Consolidation',
    jpName: '定着',
    accentHex: '#a855f7',
    description: 'Resilient memory across dense Shannon grids, active typing, and spacing.',
    competenceTheta: 0.925,
    slipRate: 0.055,
    expectedPaceRatio: 0.76,
    paceLogSigma: 0.32,
  },
  {
    id: 5,
    code: 'S5',
    name: 'Sovereign Mastery',
    jpName: '極致',
    accentHex: '#fbbf24',
    description: 'Automaticized rapid recall under pressure, zero aids, and multi-week decay.',
    competenceTheta: 0.975,
    slipRate: 0.04,
    expectedPaceRatio: 0.62,
    paceLogSigma: 0.3,
  },
] as const;

export type CognitiveEventMode =
  | 'mode1'
  | 'mode2'
  | 'mode25'
  | 'rescue'
  | 'typebar'
  | 'kiwami'
  | 'writing'
  | 'living'
  | 'listening';

/** Forward and Viterbi boundary messages for the compacted observation prefix. */
interface Checkpoint {
  version: 1;
  alpha: number[];
  delta: number[];
  timestamp: number;
  loss: boolean;
  difficulty: number;
  stability: number;
  spaced: number;
  gap: number;
  run: number;
  setbacks: number;
  count: number;
  peak: CognitiveStateId;
  low?: CognitiveStateId;
}

function readBoundary(c?: Checkpoint) {
  if (c?.version === 1 && [c.alpha, c.delta].every(row =>
    Array.isArray(row) && row.length === 6 && row.every(Number.isFinite)) &&
    [c.timestamp, c.difficulty, c.stability, c.spaced, c.gap, c.run, c.setbacks, c.count, c.peak]
      .every(n => Number.isFinite(n) && n >= 0) && c.stability > 0) return c;
}

export interface CognitiveObservation {
  boundary?: Checkpoint;
  /** Epoch milliseconds of event */
  timestamp: number;
  mode: CognitiveEventMode;
  /** True if the learner completed the item without losing/giving up */
  correct: boolean;
  /** Number of wrong taps/submissions prior to completion (0 = clean first try) */
  wrongAttempts: number;
  /** Exhausted attempt cap or gave up */
  lost: boolean;
  gaveUp?: boolean;
  usedHint: boolean;
  /** Hick-Hyman normalized latency = elapsedMs / parMs (<1.0 = faster than par) */
  paceRatio: number;
  /** Number of choices K (use 0 or >=24 for open-ended typebar/kiwami production) */
  choiceCount: number;
  /** Exact response modality for combinatorial guessing floors (v2.2 §3.3). */
  responseModality?: ResponseModality;
  /** Number of required correct selections m for select_all_k_m tasks. */
  targetSelectionCount?: number;
  /** True if passive exposure (E0) — strictly zero upward competence promotion. */
  isPassiveExposure?: boolean;
  /** True if solved under Hard Crucible / zero-aid high stakes */
  isHardCrucible?: boolean;
  /** Optional FSRS stability S (days) recorded at review time */
  stabilityDaysSnapshot?: number;
  /** Optional explicit elapsed days since previous review (overrides timestamp delta) */
  elapsedDays?: number;
}

export interface ViterbiStepTrace {
  stepIndex: number;
  observation: CognitiveObservation;
  elapsedDays: number;
  fsrsRetrievability: number;
  fsrsStabilityDays: number;
  decodedState: CognitiveStateId;
  posteriorProbs: [number, number, number, number, number, number];
  expectedMastery: number;
  stepLogLikelihood: number;
  entropyBits: number;
}

export interface ViterbiDecodeResult {
  checkpoint?: Checkpoint;
  /** Most-likely current cognitive state q_T* (MAP Viterbi state at last observation) */
  currentState: CognitiveStateId;
  /** Time-decayed projected state at `nowMs` accounting for FSRS forgetting since last review */
  projectedCurrentState: CognitiveStateId;
  /** Full optimal hidden state path q_1* ... q_T* reconstructed via Viterbi backpointers */
  viterbiPath: CognitiveStateId[];
  /** Filtered posterior distribution P(S_T = s | O_{1:T}) summing to 1.0 */
  posteriorProbs: [number, number, number, number, number, number];
  /** Current-time forgetting-projected posterior P(S_now = s | O_{1:T}, dt_now) */
  projectedPosteriorProbs: [number, number, number, number, number, number];
  /** Posterior expected mastery E[S_T] in [0, 5] */
  expectedMastery: number;
  /** Forgetting-projected expected mastery E[S_now] in [0, 5] */
  projectedExpectedMastery: number;
  /** Shannon entropy H(S_T | O_{1:T}) in bits [0, log2(6) ~= 2.585]; lower = higher certainty */
  stateEntropyBits: number;
  /** Normalized certainty = 1 - H / log2(6) in [0, 1] */
  confidenceScore: number;
  /** Total Viterbi MAP log-probability of the optimal path */
  viterbiLogProb: number;
  /** Total Forward marginal log-likelihood log P(O_{1:T}) */
  marginalLogLikelihood: number;
  /** Coupled FSRS stability S (days) & difficulty D (1..10) after processing observations */
  coupledFsrsStabilityDays: number;
  coupledFsrsDifficulty: number;
  /** Current FSRS retrievability R(dt_now, S) in [0, 1] */
  currentRetrievability: number;
  /** Peak Viterbi state ever reached in trajectory */
  peakStateReached: CognitiveStateId;
  /** True if latest event was a miss/loss yet Viterbi held q_T* >= 3 (careless slip, not lapse!) */
  slipDetected: boolean;
  /** True if Viterbi path dropped from a higher state to <= S2 due to repeated misses or decay */
  lapseDetected: boolean;
  /** True if Kanji genuinely struggled (viterbi hit <= S1 or >=2 losses/rescues) */
  hadGenuineStruggle: boolean;
  /** True if Kanji experienced struggle/lapse and subsequently climbed back to >= S3 */
  comebackDetected: boolean;
  /** Net recovery climb (currentState - lowestStruggleStateAfterSeen), 0 if no comeback */
  comebackMagnitude: number;
  /** Maximum verified spaced-review gap passed cleanly (days) */
  maxCleanSpacedGapDays: number;
  /** Number of verified clean spaced reviews (elapsedDays >= 0.75d) */
  cleanSpacedReviewCount: number;
  /** Trailing consecutive clean observations without wrong attempts or loss */
  trailingCleanRun: number;
  /** Total observations decoded */
  observationCount: number;
  /** Optional per-step trace (included when includeTrace = true) */
  trace?: ViterbiStepTrace[];
}

const LOG_EPS = Math.log(1e-6);
const MAX_ENTROPY_BITS = Math.log2(COGNITIVE_STATE_COUNT);
const MS_PER_DAY = 86_400_000;

/** Numerically stable log-sum-exp over a fixed 6-element vector. */
function logSumExp6(vals: readonly number[]): number {
  let maxV = -Infinity;
  for (let i = 0; i < 6; i++) {
    if (vals[i] > maxV) maxV = vals[i];
  }
  if (!Number.isFinite(maxV)) return -Infinity;
  let sum = 0;
  for (let i = 0; i < 6; i++) {
    sum += Math.exp(vals[i] - maxV);
  }
  return maxV + Math.log(sum);
}

/** Converts unnormalized log-probabilities into a normalized 6-state simplex. */
function normalizeLogProbs6(logP: readonly number[]): [number, number, number, number, number, number] {
  const lse = logSumExp6(logP);
  if (!Number.isFinite(lse)) {
    return [1, 0, 0, 0, 0, 0];
  }
  const out: [number, number, number, number, number, number] = [0, 0, 0, 0, 0, 0];
  let sum = 0;
  for (let i = 0; i < 6; i++) {
    const p = Math.exp(logP[i] - lse);
    out[i] = p;
    sum += p;
  }
  if (sum > 0) {
    for (let i = 0; i < 6; i++) out[i] /= sum;
  }
  return out;
}

/** Shannon entropy H(p) = -sum p_i log2(p_i) in bits. */
export function computeShannonEntropyBits(probs: readonly number[]): number {
  let h = 0;
  for (let i = 0; i < probs.length; i++) {
    const p = probs[i];
    if (p > 1e-12) {
      h -= p * Math.log2(p);
    }
  }
  return Number(Math.max(0, Math.min(MAX_ENTROPY_BITS, h)).toFixed(4));
}

function computeExpectedState(probs: readonly number[]): number {
  let e = 0;
  for (let i = 0; i < 6; i++) e += i * probs[i];
  return Number(e.toFixed(3));
}

function argMax6(vals: readonly number[]): CognitiveStateId {
  let bestIdx = 0;
  let bestVal = vals[0];
  for (let i = 1; i < 6; i++) {
    if (vals[i] > bestVal) {
      bestVal = vals[i];
      bestIdx = i;
    }
  }
  return bestIdx as CognitiveStateId;
}

/**
 * Initial prior log-distribution pi before the first observation:
 * Strongly concentrated on S0 (Unseen), with a small tail on S1/S2 for prior Japanese knowledge.
 */
const INITIAL_LOG_PRIOR: readonly number[] = [
  Math.log(0.84),
  Math.log(0.1),
  Math.log(0.04),
  Math.log(0.014),
  Math.log(0.0045),
  Math.log(0.0015),
];

/**
 * Builds the 6x6 FSRS Forgetting Kernel F(dt, S).
 * R(dt, S) = (1 + dt / (9 * S))^-1 -> hazard f = 1 - R.
 * S0 stays S0; states S1..S5 drift downward smoothly as f increases (never reverting to S0).
 */
export function buildForgettingMatrix(elapsedDays: number, stabilityDays: number): number[][] {
  const safeDt = Math.max(0, elapsedDays);
  const R = computeFsrsRetrievability(safeDt, stabilityDays);
  const f = Math.max(0, Math.min(0.95, 1 - R));

  const F: number[][] = Array.from({ length: 6 }, () => [0, 0, 0, 0, 0, 0]);
  F[0][0] = 1.0;

  for (let i = 1; i < 6; i++) {
    if (i === 1) {
      F[1][1] = 1.0;
      continue;
    }
    // High mastery states decay slightly slower than fragile states (consolidation resilience)
    const resistance = i >= 4 ? 0.78 : i === 3 ? 0.88 : 1.0;
    const effF = Math.min(0.92, f * resistance);

    const drop1 = effF * 0.68;
    const drop2 = i >= 3 ? effF * effF * 0.28 : 0;
    const stay = Math.max(0.05, 1 - drop1 - drop2);

    F[i][i] = stay;
    F[i][i - 1] += drop1;
    if (drop2 > 0) {
      F[i][Math.max(1, i - 2)] += drop2;
    }

    // Normalize row strictly to 1.0
    const rowSum = F[i].reduce((acc, v) => acc + v, 0);
    for (let j = 0; j < 6; j++) F[i][j] /= rowSum;
  }

  return F;
}

/**
 * Builds the 6x6 Learning & Consolidation Transition Matrix L(mode, dt, prevCorrect).
 * Incorporates Bjork spaced-practice lift: spaced reviews after >= 6h produce higher
 * upward consolidation probabilities than rapid massed cramming!
 */
export function buildTransitionMatrix(params: {
  elapsedDays: number;
  stabilityDays: number;
  mode: CognitiveEventMode;
  prevWasLoss?: boolean;
}): number[][] {
  const { elapsedDays, stabilityDays, mode, prevWasLoss = false } = params;

  // Desirable-difficulty spacing lift:
  //   massed (<15 min)  -> 0.72x upward transition
  //   short  (15m..6h)  -> 0.95x
  //   spaced (6h..7d)   -> 1.18x .. 1.42x
  //   long   (>7d)      -> 1.48x (passing after long delay proves strong consolidation!)
  const dt = Math.max(0, elapsedDays);
  const spacingLift =
    dt < 0.01
      ? 0.72
      : dt < 0.25
        ? 0.95
        : dt < 1.0
          ? 1.18
          : dt < 7.0
            ? 1.34
            : 1.48;

  // Mode pedagogical depth multiplier (active production, calligraphy & Kiwami lift higher than passive recognition)
  const modeLift =
    mode === 'kiwami'
      ? 1.38
      : mode === 'writing'
        ? 1.32
        : mode === 'typebar'
          ? 1.28
          : mode === 'rescue'
            ? 1.22
            : mode === 'living'
            ? 1.18
            : mode === 'listening'
              ? 1.16
              : mode === 'mode2' || mode === 'mode25'
                ? 1.12
                : 1.0;

  const lift = Math.min(1.85, spacingLift * modeLift);
  const F = buildForgettingMatrix(dt, stabilityDays);

  // Base step transition matrix before forgetting composition:
  // Each row i specifies transition probabilities [stay, +1, +2, -1]
  const L: number[][] = Array.from({ length: 6 }, () => [0, 0, 0, 0, 0, 0]);

  for (let i = 0; i < 6; i++) {
    if (i === 0) {
      // First exposure can transition S0 -> S1 (normal exposure) or S2 (prior familiarity), tiny S3 jump
      L[0][0] = 0.04;
      L[0][1] = 0.62;
      L[0][2] = 0.27;
      L[0][3] = 0.06;
      L[0][4] = 0.009;
      L[0][5] = 0.001;
    } else if (i === 1) {
      const up1 = Math.min(0.48, 0.31 * lift);
      const up2 = Math.min(0.14, 0.06 * lift);
      L[1][1] = Math.max(0.35, 1 - up1 - up2);
      L[1][2] = up1;
      L[1][3] = up2;
    } else if (i === 2) {
      const up1 = Math.min(0.44, 0.28 * lift);
      const up2 = Math.min(0.1, 0.04 * lift);
      const down1 = prevWasLoss ? 0.28 : 0.1;
      L[2][1] = down1;
      L[2][2] = Math.max(0.3, 1 - up1 - up2 - down1);
      L[2][3] = up1;
      L[2][4] = up2;
    } else if (i === 3) {
      const up1 = Math.min(0.4, 0.24 * lift);
      const up2 = Math.min(0.08, 0.03 * lift);
      const down1 = prevWasLoss ? 0.24 : 0.08;
      const down2 = prevWasLoss ? 0.09 : 0.02;
      L[3][1] = down2;
      L[3][2] = down1;
      L[3][3] = Math.max(0.32, 1 - up1 - up2 - down1 - down2);
      L[3][4] = up1;
      L[3][5] = up2;
    } else if (i === 4) {
      const up1 = Math.min(0.36, 0.2 * lift);
      const down1 = prevWasLoss ? 0.22 : 0.07;
      const down2 = prevWasLoss ? 0.09 : 0.02;
      L[4][2] = down2;
      L[4][3] = down1;
      L[4][4] = Math.max(0.35, 1 - up1 - down1 - down2);
      L[4][5] = up1;
    } else {
      // S5 Sovereign Mastery: high persistence; single careless slip shouldn't auto-demote
      const down1 = prevWasLoss ? 0.2 : 0.045;
      const down2 = prevWasLoss ? 0.07 : 0.01;
      L[5][3] = down2;
      L[5][4] = down1;
      L[5][5] = Math.max(0.65, 1 - down1 - down2);
    }
  }

  // Compose A = F * L (apply forgetting decay during elapsed interval dt, then learning transition)
  const A: number[][] = Array.from({ length: 6 }, () => [0, 0, 0, 0, 0, 0]);
  const floor = 1e-5;
  for (let i = 0; i < 6; i++) {
    let rowSum = 0;
    for (let j = 0; j < 6; j++) {
      let acc = 0;
      for (let k = 0; k < 6; k++) {
        acc += F[i][k] * L[k][j];
      }
      const val = Math.max(floor, acc);
      A[i][j] = val;
      rowSum += val;
    }
    for (let j = 0; j < 6; j++) A[i][j] /= rowSum;
  }

  return A;
}

function binomialCoeff(n: number, k: number): number {
  if (k <= 0 || k >= n) return 1;
  const r = Math.min(k, n - k);
  let num = 1;
  let den = 1;
  for (let i = 1; i <= r; i++) {
    num *= n - r + i;
    den *= i;
  }
  return Math.max(1, Math.round(num / den));
}

/**
 * Exact modality-aware guessing floor g(modality, K, m) and open-production flag (v2.2 §3.3).
 * Prevents 2-choice Living `listen` (g = 0.50) and 3-choice `immersion` (g = 0.333)
 * from receiving K=64 open-production Viterbi credit.
 */
export function resolveObservationGuessingModel(obs: CognitiveObservation): {
  isOpenProduction: boolean;
  safeK: number;
  guessFloor: number;
} {
  if (obs.responseModality) {
    switch (obs.responseModality) {
      case 'passive_inspect':
        return { isOpenProduction: false, safeK: 1, guessFloor: 1.0 };
      case 'mcq_binary':
        return { isOpenProduction: false, safeK: 2, guessFloor: 0.5 };
      case 'mcq_3':
        return { isOpenProduction: false, safeK: 3, guessFloor: 1 / 3 };
      case 'mcq_k': {
        const k = Math.max(2, Math.min(32, obs.choiceCount || 6));
        return { isOpenProduction: false, safeK: k, guessFloor: 1 / k };
      }
      case 'select_all_k_m': {
        const k = Math.max(4, Math.min(20, obs.choiceCount || 8));
        const m = Math.max(2, Math.min(k - 1, obs.targetSelectionCount || 2));
        const combos = binomialCoeff(k, m);
        return { isOpenProduction: false, safeK: combos, guessFloor: Math.max(0.01, 1 / combos) };
      }
      case 'kumi_tiles':
      case 'slot_sandbox': {
        const k = Math.max(6, obs.choiceCount || 12);
        return { isOpenProduction: true, safeK: Math.max(24, k * 2), guessFloor: 0.02 };
      }
      case 'typed_kana':
      case 'typed_kanji_jp':
      case 'handwriting_svg':
      case 'free_response':
        return { isOpenProduction: true, safeK: 64, guessFloor: 0.005 };
      case 'self_graded_fsrs':
        return { isOpenProduction: true, safeK: 32, guessFloor: 0.02 };
    }
  }

  // Backward-compatible fallback when responseModality is omitted:
  // If Living observation explicitly carries choiceCount 2 (listen) or 3 (immersion), honor MCQ!
  if ((obs.mode === 'living' || obs.mode === 'listening') && (obs.choiceCount === 2 || obs.choiceCount === 3)) {
    return {
      isOpenProduction: false,
      safeK: obs.choiceCount,
      guessFloor: 1 / obs.choiceCount,
    };
  }

  const isOpenProduction =
    obs.mode === 'typebar' ||
    obs.mode === 'kiwami' ||
    obs.mode === 'writing' ||
    obs.mode === 'living' ||
    obs.mode === 'listening';
  const safeK = isOpenProduction ? 64 : Math.max(2, Math.min(32, obs.choiceCount || 6));
  const guessFloor = isOpenProduction ? 0.015 : Math.min(0.5, 1 / safeK);
  return { isOpenProduction, safeK, guessFloor };
}

/**
 * Multi-Channel Psychometric Emission Log-Likelihood: log B(s, O_t).
 * Combines:
 *   1. Modality-exact guess-corrected IRT/BKT accuracy emission
 *   2. Hick-Hyman log-normal reaction-time density
 *   3. Shannon entropy / Hard Crucible difficulty likelihood
 *   4. Active Production (Type-Bar / Kiwami / Open Output) low-guess precision bonus
 */
export function computeEmissionLogLikelihood(
  stateId: CognitiveStateId,
  obs: CognitiveObservation
): number {
  if (obs.isPassiveExposure || obs.responseModality === 'passive_inspect') {
    // Passive exposure (E0) provides zero discriminatory competence evidence
    return 0;
  }

  const meta = COGNITIVE_STATES[stateId];
  const theta = meta.competenceTheta;
  const slip = meta.slipRate;

  // 1. Modality-exact chance floor g(modality, K, m)
  const { isOpenProduction, safeK, guessFloor } = resolveObservationGuessingModel(obs);

  // Hints inflate effective success probability especially for fragile states
  const hintLift = obs.usedHint ? (1 - theta) * 0.34 : 0;
  const effTheta = Math.min(0.99, theta + hintLift);

  // Probability of first-try clean solve vs. recovered vs. loss
  const pClean = Math.max(0.005, Math.min(0.992, effTheta * (1 - slip) + (1 - effTheta) * guessFloor));
  const pLoss = Math.max(
    0.004,
    Math.min(0.98, (1 - effTheta) * (1 - guessFloor * 1.45) + effTheta * slip * 0.45)
  );
  const pRecover = Math.max(0.01, 1 - pClean - pLoss);

  let outcomeProb: number;
  if (obs.lost || obs.gaveUp || !obs.correct) {
    // Explicit give-up is even stronger negative evidence against S4/S5 than a careless miss
    const giveUpFactor = obs.gaveUp ? (stateId >= 4 ? 0.52 : 1.15) : 1.0;
    outcomeProb = Math.max(0.002, pLoss * giveUpFactor);
  } else if (obs.wrongAttempts === 0) {
    // Hint-used clean solve provides weaker upward evidence for S4/S5 than unassisted clean solve
    const hintDiscount = obs.usedHint && stateId >= 4 ? 0.62 : 1.0;
    outcomeProb = Math.max(0.004, pClean * hintDiscount);
  } else if (obs.wrongAttempts === 1) {
    outcomeProb = Math.max(0.006, pRecover * 0.68);
  } else {
    outcomeProb = Math.max(0.005, pRecover * 0.32);
  }

  let logLik = Math.log(outcomeProb);

  // 2. Hick-Hyman Log-Normal Reaction Time Emission (weighted gently so RT informs without overriding accuracy)
  const clampedPace = Math.max(0.28, Math.min(3.5, Number.isFinite(obs.paceRatio) && obs.paceRatio > 0 ? obs.paceRatio : 1.0));
  if (obs.correct && !obs.lost) {
    const logPace = Math.log(clampedPace);
    const mu = Math.log(meta.expectedPaceRatio);
    const sigma = meta.paceLogSigma;
    const z = (logPace - mu) / sigma;
    // Gaussian log-density scaled by 0.42 weight so speed sharpens S2 vs S3 vs S5 cleanly
    const rtLogLik = -0.5 * z * z - Math.log(sigma);
    logLik += 0.42 * Math.max(-4.5, Math.min(1.5, rtLogLik));

    // Anti-spam guard: ultra-fast wrong-free guess on low-K multiple choice cannot masquerade as S5 alone,
    // while genuinely slow (>1.8x par) clean answers gently penalize S5 (automaticity requires fluency)
    if (clampedPace > 1.75 && stateId >= 4) {
      logLik -= (clampedPace - 1.75) * 0.55;
    }
  } else {
    // Losses/misses happen faster when guessing randomly at S0/S1 or slowly when struggling
    if (stateId >= 4) {
      logLik -= 0.18;
    }
  }

  // 3. Shannon High-Entropy & Hard Crucible Channel
  if (obs.correct && !obs.lost && obs.wrongAttempts === 0 && !obs.usedHint) {
    const shannonBits = Math.log2(safeK);
    if (shannonBits >= 3.55 || obs.isHardCrucible) {
      // High information density (12+ choices, Hard Crucible, or Type-Bar) favors higher latent states
      const bonusByState = [-0.55, -0.35, -0.05, 0.2, 0.4, 0.52];
      const crucibleScale = obs.isHardCrucible ? 1.25 : 1.0;
      logLik += bonusByState[stateId] * crucibleScale;
    }
  }

  // 4. Active Production / Kiwami Channel (recall from scratch vs passive recognition)
  if (isOpenProduction && !obs.usedHint && obs.correct && !obs.lost && obs.wrongAttempts === 0) {
    const prodByState = [-0.9, -0.55, -0.1, 0.3, 0.55, 0.72];
    logLik += prodByState[stateId];
  }

  return Math.max(-18, logLik);
}

/**
 * Updates coupled FSRS memory stability S (days) and difficulty D (1..10) for a single observation.
 */
function stepCoupledFsrs(
  prevS: number,
  prevD: number,
  obs: CognitiveObservation,
  elapsedDays: number
): { stabilityDays: number; difficulty: number } {
  const cfg = MODE2_PSYCHOMETRIC_CONFIG;
  const R = computeFsrsRetrievability(elapsedDays, prevS);
  const spacingMultiplier = 1 + Math.min(1.35, (1 - R) * 1.65);

  let nextS = prevS;
  let nextD = prevD;

  if (obs.lost || obs.gaveUp || !obs.correct) {
    nextS = Math.max(cfg.minStabilityDays, prevS * 0.35);
    nextD = Math.min(10, prevD + 1.35);
  } else if (obs.wrongAttempts === 0 && !obs.usedHint) {
    const fast = obs.paceRatio <= 1.15;
    const modeBoost =
      obs.mode === 'kiwami'
        ? 1.25
        : obs.mode === 'writing'
          ? 1.22
          : obs.mode === 'typebar'
            ? 1.18
            : obs.mode === 'living' || obs.mode === 'listening'
              ? 1.12
              : 1.0;
    const baseGrowth = fast ? 2.0 + 0.45 * (1 - prevD / 12) : 1.58 + 0.25 * (1 - prevD / 12);
    nextS = Math.min(cfg.maxStabilityDays, prevS * baseGrowth * spacingMultiplier * modeBoost);
    nextD = Math.max(1, prevD - (fast ? 0.38 : 0.16));
  } else if (obs.wrongAttempts === 0 && obs.usedHint) {
    nextS = prevS;
    nextD = Math.min(10, prevD + 0.12);
  } else if (obs.wrongAttempts === 1) {
    nextS = Math.max(cfg.minStabilityDays, prevS * 0.86);
    nextD = Math.min(10, prevD + 0.45);
  } else {
    nextS = Math.max(cfg.minStabilityDays, prevS * 0.65);
    nextD = Math.min(10, prevD + 0.85);
  }

  return {
    stabilityDays: Number(boundedStability(prevS, nextS, elapsedDays, !obs.usedHint).toFixed(3)),
    difficulty: Number(nextD.toFixed(2)),
  };
}

/**
 * Projects a posterior distribution forward across `elapsedDays` using FSRS forgetting matrix F(dt, S).
 */
export function projectPosteriorWithForgetting(
  posterior: readonly [number, number, number, number, number, number],
  elapsedDays: number,
  stabilityDays: number
): [number, number, number, number, number, number] {
  if (elapsedDays <= 0.001) {
    return [...posterior] as [number, number, number, number, number, number];
  }
  const F = buildForgettingMatrix(elapsedDays, stabilityDays);
  const out: [number, number, number, number, number, number] = [0, 0, 0, 0, 0, 0];
  let sum = 0;
  for (let j = 0; j < 6; j++) {
    let acc = 0;
    for (let i = 0; i < 6; i++) {
      acc += posterior[i] * F[i][j];
    }
    out[j] = acc;
    sum += acc;
  }
  if (sum > 0) {
    for (let j = 0; j < 6; j++) out[j] /= sum;
  }
  return out;
}

/**
 * Runs exact log-space Viterbi Decoding + Forward Posterior Filtering over a Kanji's
 * chronological observation history, coupled directly with FSRS memory decay.
 */
export function decodeKanjiViterbi(
  observations: readonly CognitiveObservation[],
  options?: {
    nowMs?: number;
    initialStabilityDays?: number;
    initialDifficulty?: number;
    includeTrace?: boolean;
  }
): ViterbiDecodeResult {
  const nowMs = options?.nowMs ?? Date.now();
  const includeTrace = Boolean(options?.includeTrace);
  const initS = options?.initialStabilityDays ?? MODE2_PSYCHOMETRIC_CONFIG.initialStabilityDays;
  const initD = options?.initialDifficulty ?? MODE2_PSYCHOMETRIC_CONFIG.initialDifficulty;

  // Empty history -> exact S0 Unseen Vessel prior
  if (!observations || observations.length === 0) {
    const priorProbs = normalizeLogProbs6(INITIAL_LOG_PRIOR);
    const entropy = computeShannonEntropyBits(priorProbs);
    return {
      currentState: 0,
      projectedCurrentState: 0,
      viterbiPath: [],
      posteriorProbs: priorProbs,
      projectedPosteriorProbs: priorProbs,
      expectedMastery: computeExpectedState(priorProbs),
      projectedExpectedMastery: computeExpectedState(priorProbs),
      stateEntropyBits: entropy,
      confidenceScore: Number((1 - entropy / MAX_ENTROPY_BITS).toFixed(3)),
      viterbiLogProb: 0,
      marginalLogLikelihood: 0,
      coupledFsrsStabilityDays: initS,
      coupledFsrsDifficulty: initD,
      currentRetrievability: 0,
      peakStateReached: 0,
      slipDetected: false,
      lapseDetected: false,
      hadGenuineStruggle: false,
      comebackDetected: false,
      comebackMagnitude: 0,
      maxCleanSpacedGapDays: 0,
      cleanSpacedReviewCount: 0,
      trailingCleanRun: 0,
      observationCount: 0,
      trace: includeTrace ? [] : undefined,
    };
  }

  const T = observations.length;
  const backpointers: CognitiveStateId[][] = new Array(T);
  const start = readBoundary(observations[0].boundary);
  let prevDelta = start?.delta ?? new Array<number>(6);
  let prevAlpha = start?.alpha ?? new Array<number>(6);
  let curS = start?.stability ?? initS;
  let curD = start?.difficulty ?? initD;
  let prevTimestamp = start?.timestamp ?? observations[0].timestamp;
  let prevWasLoss = start?.loss ?? false;
  let maxCleanSpacedGapDays = start?.gap ?? 0;
  let cleanSpacedReviewCount = start?.spaced ?? 0;
  let trailingCleanRun = start?.run ?? 0;
  let lossOrRescueCount = start?.setbacks ?? 0;

  const stepSnapshots: Array<{
    obs: CognitiveObservation;
    elapsedDays: number;
    fsrsR: number;
    fsrsS: number;
    posteriors: [number, number, number, number, number, number];
    expected: number;
    stepLL: number;
    entropy: number;
  }> = [];

  for (let t = 0; t < T; t++) {
    const obs = observations[t];
    const dtDays =
      typeof obs.elapsedDays === 'number' && Number.isFinite(obs.elapsedDays)
        ? Math.max(0, obs.elapsedDays)
        : t === 0 && !start
          ? 0
          : Math.max(0, (obs.timestamp - prevTimestamp) / MS_PER_DAY);

    const effectiveS =
      typeof obs.stabilityDaysSnapshot === 'number' && obs.stabilityDaysSnapshot > 0
        ? obs.stabilityDaysSnapshot
        : curS;

    const fsrsR = t === 0 && !start ? 1.0 : computeFsrsRetrievability(dtDays, effectiveS);

    const isClean =
      !obs.isPassiveExposure &&
      obs.responseModality !== 'passive_inspect' &&
      obs.correct &&
      !obs.lost &&
      !obs.gaveUp &&
      !obs.usedHint &&
      obs.wrongAttempts === 0;
    const isAssistedOrExposure =
      Boolean(obs.isPassiveExposure) ||
      obs.responseModality === 'passive_inspect' ||
      (obs.usedHint && obs.correct && !obs.lost && !obs.gaveUp);
    const spaced = isClean && (t > 0 || !!start) && dtDays >= 0.75;
    // Consolidation requires spacing. Fluency can emerge in a single sitting.
    // Assisted (E1) & passive exposure (E0) events can NEVER promote decoded competence upward!
    const prevMapState: CognitiveStateId =
      t === 0 && !start ? 0 : argMax6(prevDelta);
    const baseCeiling = Math.min(5, 3 + cleanSpacedReviewCount + Number(spaced));
    const ceiling = isAssistedOrExposure ? Math.min(baseCeiling, prevMapState) : baseCeiling;
    // Pre-compute emission log-likelihoods for all 6 states
    const emitLog = new Array<number>(6);
    for (let j = 0; j < 6; j++) {
      emitLog[j] = j > ceiling ? -1e6 : computeEmissionLogLikelihood(j as CognitiveStateId, obs);
    }

    const currDelta = new Array<number>(6);
    const currAlpha = new Array<number>(6);
    const psiRow = new Array<CognitiveStateId>(6) as CognitiveStateId[];

    if (t === 0 && !start) {
      // Transition from initial prior (S0-heavy) into first observed state
      const A0 = buildTransitionMatrix({
        elapsedDays: 0,
        stabilityDays: effectiveS,
        mode: obs.mode,
        prevWasLoss: false,
      });
      for (let j = 0; j < 6; j++) {
        let bestScore = -Infinity;
        let bestPrev: CognitiveStateId = 0;
        const alphaTerms = new Array<number>(6);
        for (let i = 0; i < 6; i++) {
          const logTrans = Math.log(Math.max(1e-6, A0[i][j]));
          const cand = INITIAL_LOG_PRIOR[i] + logTrans;
          if (cand > bestScore) {
            bestScore = cand;
            bestPrev = i as CognitiveStateId;
          }
          alphaTerms[i] = INITIAL_LOG_PRIOR[i] + logTrans;
        }
        currDelta[j] = bestScore + emitLog[j];
        psiRow[j] = bestPrev;
        currAlpha[j] = logSumExp6(alphaTerms) + emitLog[j];
      }
    } else {
      const At = buildTransitionMatrix({
        elapsedDays: dtDays,
        stabilityDays: effectiveS,
        mode: obs.mode,
        prevWasLoss,
      });
      for (let j = 0; j < 6; j++) {
        let bestScore = -Infinity;
        let bestPrev: CognitiveStateId = 0;
        const alphaTerms = new Array<number>(6);
        for (let i = 0; i < 6; i++) {
          const logTrans = Math.log(Math.max(1e-6, At[i][j]));
          const cand = prevDelta[i] + logTrans;
          if (cand > bestScore) {
            bestScore = cand;
            bestPrev = i as CognitiveStateId;
          }
          alphaTerms[i] = prevAlpha[i] + logTrans;
        }
        currDelta[j] = bestScore + emitLog[j];
        psiRow[j] = bestPrev;
        currAlpha[j] = logSumExp6(alphaTerms) + emitLog[j];
      }
    }

    backpointers[t] = psiRow;
    const prevMargLL = t === 0 && !start ? 0 : logSumExp6(prevAlpha);
    const currMargLL = logSumExp6(currAlpha);
    const stepLL = currMargLL - prevMargLL;

    prevDelta = currDelta;
    prevAlpha = currAlpha;

    // Update FSRS coupled stability & behavioral trackers
    const fsrsNext = stepCoupledFsrs(effectiveS, curD, obs, dtDays);
    curS = fsrsNext.stabilityDays;
    curD = fsrsNext.difficulty;
    prevTimestamp = obs.timestamp;
    prevWasLoss = Boolean(obs.lost || obs.gaveUp || !obs.correct);

    if (isClean) {
      trailingCleanRun += 1;
      if (spaced) {
        cleanSpacedReviewCount += 1;
        if (dtDays > maxCleanSpacedGapDays) maxCleanSpacedGapDays = dtDays;
      }
    } else {
      trailingCleanRun = 0;
    }

    if (obs.lost || obs.gaveUp || !obs.correct || obs.mode === 'rescue') {
      lossOrRescueCount += 1;
    }

    if (includeTrace) {
      const post = normalizeLogProbs6(currAlpha);
      stepSnapshots.push({
        obs,
        elapsedDays: Number(dtDays.toFixed(3)),
        fsrsR,
        fsrsS: curS,
        posteriors: post,
        expected: computeExpectedState(post),
        stepLL: Number(stepLL.toFixed(4)),
        entropy: computeShannonEntropyBits(post),
      });
    }
  }

  // Exact Viterbi Backtrace: recover optimal MAP state trajectory q_1* ... q_T*
  const viterbiPath: CognitiveStateId[] = new Array(T);
  const finalState = argMax6(prevDelta);
  viterbiPath[T - 1] = finalState;
  for (let t = T - 2; t >= 0; t--) {
    viterbiPath[t] = backpointers[t + 1][viterbiPath[t + 1]];
  }

  const posteriorProbs = normalizeLogProbs6(prevAlpha);
  const expectedMastery = computeExpectedState(posteriorProbs);
  const stateEntropyBits = computeShannonEntropyBits(posteriorProbs);
  const confidenceScore = Number(Math.max(0, Math.min(1, 1 - stateEntropyBits / MAX_ENTROPY_BITS)).toFixed(3));

  // Project forward to `nowMs` using FSRS forgetting since last review
  const lastTs = observations[T - 1].timestamp;
  const elapsedSinceLastDays = Math.max(0, (nowMs - lastTs) / MS_PER_DAY);
  const currentRetrievability = computeFsrsRetrievability(elapsedSinceLastDays, curS);
  const projectedPosteriorProbs = projectPosteriorWithForgetting(
    posteriorProbs,
    elapsedSinceLastDays,
    curS
  );
  const projectedExpectedMastery = computeExpectedState(projectedPosteriorProbs);
  const projectedCurrentState = argMax6(projectedPosteriorProbs);

  // Trajectory diagnostics: peak, slip vs lapse, and Kintsugi comeback!
  let peakStateReached: CognitiveStateId = start?.peak ?? 0;
  let lowestStruggleState: CognitiveStateId = start?.low ?? 5;
  let lowestStruggleIndex = -1;
  let hitLowState = start?.low !== undefined;

  for (let t = 0; t < T; t++) {
    const s = viterbiPath[t];
    if (s > peakStateReached) peakStateReached = s;
    if (s <= 1 || observations[t].lost || observations[t].mode === 'rescue') {
      hitLowState = true;
      if (s <= lowestStruggleState) {
        lowestStruggleState = s;
        lowestStruggleIndex = t;
      }
    }
  }

  const lastObs = observations[T - 1];
  const lastWasMissOrLoss = Boolean(lastObs.lost || lastObs.gaveUp || !lastObs.correct || lastObs.wrongAttempts >= 2);
  const slipDetected = lastWasMissOrLoss && finalState >= 3;
  const lapseDetected = peakStateReached >= 3 && finalState <= 2 && peakStateReached - finalState >= 1;
  const hadGenuineStruggle = hitLowState || lossOrRescueCount >= 2;

  // Comeback = experienced genuine struggle/low state earlier AND subsequently climbed to >= S3
  const climbedAfterStruggle =
    hadGenuineStruggle &&
    (lowestStruggleIndex >= 0 || start?.low !== undefined) &&
    lowestStruggleIndex < T - 1 &&
    finalState >= 3;
  const comebackMagnitude = climbedAfterStruggle
    ? Math.max(0, finalState - Math.min(2, lowestStruggleState))
    : 0;
  const comebackDetected = climbedAfterStruggle && comebackMagnitude >= 2;

  const trace: ViterbiStepTrace[] | undefined = includeTrace
    ? stepSnapshots.map((snap, idx) => ({
        stepIndex: idx,
        observation: snap.obs,
        elapsedDays: snap.elapsedDays,
        fsrsRetrievability: snap.fsrsR,
        fsrsStabilityDays: snap.fsrsS,
        decodedState: viterbiPath[idx],
        posteriorProbs: snap.posteriors,
        expectedMastery: snap.expected,
        stepLogLikelihood: snap.stepLL,
        entropyBits: snap.entropy,
      }))
    : undefined;

  return {
    checkpoint: {
      version: 1, alpha: prevAlpha, delta: prevDelta, timestamp: prevTimestamp,
      loss: prevWasLoss, difficulty: curD, stability: curS, spaced: cleanSpacedReviewCount,
      gap: maxCleanSpacedGapDays, run: trailingCleanRun, setbacks: lossOrRescueCount,
      count: T + (start?.count ?? 0), peak: peakStateReached,
      low: hitLowState ? lowestStruggleState : undefined,
    },
    currentState: finalState,
    projectedCurrentState,
    viterbiPath,
    posteriorProbs,
    projectedPosteriorProbs,
    expectedMastery,
    projectedExpectedMastery,
    stateEntropyBits,
    confidenceScore,
    viterbiLogProb: Number(Math.max(LOG_EPS * (T + (start?.count ?? 0)), prevDelta[finalState]).toFixed(4)),
    marginalLogLikelihood: Number(logSumExp6(prevAlpha).toFixed(4)),
    coupledFsrsStabilityDays: curS,
    coupledFsrsDifficulty: curD,
    currentRetrievability,
    peakStateReached,
    slipDetected,
    lapseDetected,
    hadGenuineStruggle,
    comebackDetected,
    comebackMagnitude,
    maxCleanSpacedGapDays: Number(maxCleanSpacedGapDays.toFixed(2)),
    cleanSpacedReviewCount,
    trailingCleanRun,
    observationCount: T + (start?.count ?? 0),
    trace,
  };
}
