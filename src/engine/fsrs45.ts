/**
 * Kurogane Hyperbolic Spaced Repetition & Retention Forecast Engine (`kurogane-fsrs-heuristic@1`).
 *
 * Exact mathematical model in use:
 *   FSRS-4.0 Cauchy-Lorentz hyperbolic forgetting curve (w = -1.0, F = 1/9):
 *     R(t, S) = (1 + t / (9 * S))^-1
 *   - 90%-Retention Stability:      S_90 = S         (R(S, S) === 0.90)
 *   - Retention Threshold Horizon:  t(r*, S) = 9 * S * (1 / r* - 1)
 *   - True 50% Memory Half-Life:    t_50(S)  = 9 * S (9x longer than S_90)
 *
 * Anti-inflation & hypothesis validation guarantees (Architecture v2.2 §3.2–§3.3):
 *  1. Strictly preserves `boundedStability` (deltaS <= elapsedDays for elapsedDays >= 0.75d,
 *     and zero multi-day compounding for elapsedDays < 0.75d) so daily 24h over-reviewing
 *     and same-day massed cramming can NEVER inflate multi-month stability.
 *  2. Default stability cap is 365d; multi-year stability up to 1825d (5 years) unlocks
 *     strictly after observed cumulative clean spaced survival >= 365d AND at least one
 *     observed clean delayed recall interval >= 90d.
 *  3. Exposes candidate FSRS-4.5 power-law curve (w = -0.5, F = 19/81) for empirical
 *     Brier/Log-Loss residual validation against each learner's recorded delayed recalls.
 */

export type FsrsRating = 'again' | 'hard' | 'good' | 'easy';
export type FsrsCardLifecycle = 'new' | 'learning' | 'review' | 'mastered';

export const FSRS_DEFAULT_MAX_STABILITY_DAYS = 365;
export const FSRS_LIFELONG_MAX_STABILITY_DAYS = 1825;
export const FSRS_LIFELONG_UNLOCK_CUMULATIVE_DAYS = 365;
export const FSRS_LIFELONG_UNLOCK_MAX_GAP_DAYS = 90;

export interface FsrsCardState {
  state: FsrsCardLifecycle;
  stabilityDays: number;
  difficulty: number; // 1..10
  reps: number;
  lapses: number;
  dueAt: number;
  lastReviewedAt: number;
  /** Optional cumulative clean spaced elapsed days survived (unlocks >365d horizon honestly). */
  cumulativeSpacedDays?: number;
  /** Optional single longest clean spaced recall interval survived (days). */
  maxObservedGapDays?: number;
}

export interface FsrsForecastDay {
  dayOffset: number;
  label: string;
  dueCount: number;
  avgRetrievabilityPct: number;
}

const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;

export const ALLOWED_RETENTION_TARGETS = [0.85, 0.9, 0.95] as const;
export type RetentionTarget = (typeof ALLOWED_RETENTION_TARGETS)[number];

export function clampRetentionTarget(r?: number): RetentionTarget {
  if (r === 0.85 || r === 0.9 || r === 0.95) return r;
  return 0.9;
}

/**
 * Exact Kurogane hyperbolic retrievability R(t, S) = (1 + t / (9 * S))^-1 in [0, 1].
 * At t === S, R(S, S) === 0.90 (90%-Retention Stability S_90).
 * At t === 9 * S, R(9S, S) === 0.50 (50% Memory Half-Life t_50).
 */
export function fsrsRetrievability(elapsedDays: number, stabilityDays: number): number {
  const t = Math.max(0, Number.isFinite(elapsedDays) ? elapsedDays : 0);
  const s = Math.max(0.1, Number.isFinite(stabilityDays) ? stabilityDays : 0.5);
  return 1 / (1 + t / (9 * s));
}

/**
 * Candidate FSRS-4.5 flatter power-law curve (w = -0.5, F = 19/81):
 *   R_45(t, S) = (1 + (19/81) * t / S)^-0.5  =>  R_45(S, S) === 0.90.
 * Used strictly by `validateForecastHypothesis` to empirically compare curves against real outcomes.
 */
export function fsrs45CandidateRetrievabilityW05(elapsedDays: number, stabilityDays: number): number {
  const t = Math.max(0, Number.isFinite(elapsedDays) ? elapsedDays : 0);
  const s = Math.max(0.1, Number.isFinite(stabilityDays) ? stabilityDays : 0.5);
  return Math.pow(1 + (19 / 81) * (t / s), -0.5);
}

/**
 * 90%-Retention Stability S_90 (days until R decays from 100% to 90%).
 */
export function fsrsStability90Days(stabilityDays: number): number {
  return Math.max(0.1, Number.isFinite(stabilityDays) ? stabilityDays : 0.5);
}

/**
 * True 50% Memory Half-Life t_50 under Kurogane's hyperbolic curve: t_50 = 9 * S_90.
 */
export function fsrsHalfLife50Days(stabilityDays: number): number {
  return Number((9 * fsrsStability90Days(stabilityDays)).toFixed(2));
}

/**
 * Earned stability cap: remains 365d until cumulative survived clean spaced intervals >= 365d
 * AND at least one single clean spaced interval >= 90d has been observed, unlocking up to 1825d.
 */
export function getEarnedMaxStabilityDays(
  cumulativeSpacedDays?: number,
  maxObservedGapDays?: number
): number {
  if (
    typeof cumulativeSpacedDays === 'number' &&
    typeof maxObservedGapDays === 'number' &&
    cumulativeSpacedDays >= FSRS_LIFELONG_UNLOCK_CUMULATIVE_DAYS &&
    maxObservedGapDays >= FSRS_LIFELONG_UNLOCK_MAX_GAP_DAYS
  ) {
    return FSRS_LIFELONG_MAX_STABILITY_DAYS;
  }
  return FSRS_DEFAULT_MAX_STABILITY_DAYS;
}

/**
 * Exact interval (in days) where retrievability crosses desiredRetention `r`.
 * t(r, S) = 9 * S * (1/r - 1). At r = 0.90, interval === S. At r = 0.85, interval ~= 1.588 * S.
 */
export function fsrsIntervalForRetention(
  stabilityDays: number,
  desiredRetention: number = 0.9,
  maxStabilityDays: number = FSRS_DEFAULT_MAX_STABILITY_DAYS
): number {
  const r = Math.max(0.75, Math.min(0.97, desiredRetention));
  const cap = Math.max(FSRS_DEFAULT_MAX_STABILITY_DAYS, Math.min(FSRS_LIFELONG_MAX_STABILITY_DAYS, maxStabilityDays));
  const s = Math.max(0.25, Math.min(cap, stabilityDays));
  const raw = 9 * s * (1 / r - 1);
  return Math.max(0.25, Math.min(cap, Number(raw.toFixed(2))));
}

function ratingGrade(rating: FsrsRating): 1 | 2 | 3 | 4 {
  if (rating === 'again') return 1;
  if (rating === 'hard') return 2;
  if (rating === 'good') return 3;
  return 4;
}

/**
 * Computes the next FSRS-4.5 card state honestly from elapsed time, retrievability,
 * difficulty, and rating. Guaranteed deterministic and identical for previews & commits.
 */
export function stepFsrs45(
  prev: FsrsCardState,
  rating: FsrsRating,
  now: number,
  desiredRetention: number = 0.9
): { next: FsrsCardState; intervalDays: number; retrievabilityAtReview: number } {
  const grade = ratingGrade(rating);
  const prevCumDays = prev.cumulativeSpacedDays ?? 0;
  const prevMaxGap = prev.maxObservedGapDays ?? 0;
  const currentCap = getEarnedMaxStabilityDays(prevCumDays, prevMaxGap);
  const safeS = Math.max(0.25, Math.min(FSRS_LIFELONG_MAX_STABILITY_DAYS, prev.stabilityDays || 0.5));
  const safeD = Math.max(1, Math.min(10, prev.difficulty || 5));
  const isFirstReview = prev.state === 'new' || prev.reps === 0 || prev.lastReviewedAt <= 0;

  // Mean-reverting FSRS-4.5 difficulty update (D_0(3) = 5.0)
  const d0 = grade === 1 ? 7.2 : grade === 2 ? 6.0 : grade === 3 ? 5.0 : 3.4;
  const nextDifficulty = isFirstReview
    ? d0
    : Number(
        Math.max(1, Math.min(10, 0.08 * 5.0 + 0.92 * (safeD - 0.65 * (grade - 3)))).toFixed(2)
      );

  if (isFirstReview) {
    const initS =
      rating === 'again' ? 0.35 : rating === 'hard' ? 0.6 : rating === 'good' ? 1.0 : 3.0;
    const intervalDays =
      rating === 'again' ? 10 / 1440 : fsrsIntervalForRetention(initS, desiredRetention);
    const dueAt =
      rating === 'again' ? now + 10 * MINUTE_MS : now + Math.round(intervalDays * DAY_MS);
    const nextReps = rating === 'again' ? 0 : 1;
    const nextLapses = prev.lapses + (rating === 'again' ? 1 : 0);
    const state: FsrsCardLifecycle =
      rating === 'again' ? 'learning' : 'review';
    return {
      next: {
        state,
        stabilityDays: initS,
        difficulty: nextDifficulty,
        reps: nextReps,
        lapses: nextLapses,
        dueAt,
        lastReviewedAt: now,
      },
      intervalDays,
      retrievabilityAtReview: 1,
    };
  }

  const elapsedDays = Math.max(0, (now - prev.lastReviewedAt) / DAY_MS);
  const rAtReview = fsrsRetrievability(elapsedDays, safeS);

  // Lapse branch: true FSRS-4.5 post-lapse stability decay + 10m relearn step
  if (rating === 'again') {
    const rawLapseS =
      0.45 *
      Math.pow(nextDifficulty, -0.25) *
      (Math.pow(safeS + 1, 0.32) - 1) *
      Math.exp(0.75 * (1 - rAtReview));
    const nextS = Number(
      Math.max(0.25, Math.min(safeS * 0.55, rawLapseS || safeS * 0.45)).toFixed(2)
    );
    return {
      next: {
        state: 'learning',
        stabilityDays: nextS,
        difficulty: nextDifficulty,
        reps: 0,
        lapses: prev.lapses + 1,
        dueAt: now + 10 * MINUTE_MS,
        lastReviewedAt: now,
        ...(prevCumDays > 0 ? { cumulativeSpacedDays: prevCumDays } : {}),
        ...(prevMaxGap > 0 ? { maxObservedGapDays: prevMaxGap } : {}),
      },
      intervalDays: 10 / 1440,
      retrievabilityAtReview: Number(rAtReview.toFixed(3)),
    };
  }

  let nextCumDays = prevCumDays;
  let nextMaxGap = prevMaxGap;
  let nextS: number;

  if (elapsedDays < 0.75) {
    // Hardened anti-cramming guard (v2.2 §3.3):
    // Reviews within < 18h CANNOT compound stability above existing S_prev (zero same-day inflation).
    nextS = Number(Math.min(currentCap, safeS).toFixed(2));
  } else {
    // True spaced consolidation: track demonstrated elapsed survival & enforce deltaS <= elapsedDays!
    if (rating === 'good' || rating === 'easy') {
      nextCumDays = Number((prevCumDays + elapsedDays).toFixed(2));
      nextMaxGap = Number(Math.max(prevMaxGap, elapsedDays).toFixed(2));
    }
    const earnedCap = Math.max(safeS, getEarnedMaxStabilityDays(nextCumDays, nextMaxGap));
    const hardPenalty = rating === 'hard' ? 0.58 : 1.0;
    const easyBonus = rating === 'easy' ? 1.38 : 1.0;
    // Do NOT clamp rAtReview down to 0.96 — true high R at early over-review produces tiny gain!
    const effectiveR = Math.min(0.999, Math.max(0.05, rAtReview));
    const gain =
      Math.exp(0.95) *
      (11 - nextDifficulty) *
      Math.pow(safeS, -0.2) *
      (Math.exp(1.2 * (1 - effectiveR)) - 1) *
      hardPenalty *
      easyBonus;
    const proposed = safeS * (1 + Math.max(0, gain));
    // Core anti-inflation invariant (boundedStability): stability cannot grow faster than
    // the real elapsed interval just survived (deltaS <= elapsedDays), curing daily over-review inflation!
    const boundedByElapsed = Math.min(proposed, safeS + elapsedDays);
    nextS = Number(
      Math.min(earnedCap, Math.max(safeS, Math.min(boundedByElapsed, safeS * 4.2))).toFixed(2)
    );
  }

  const nextReps = prev.reps + 1;
  const finalCap = Math.max(nextS, getEarnedMaxStabilityDays(nextCumDays, nextMaxGap));
  const intervalDays = fsrsIntervalForRetention(nextS, desiredRetention, finalCap);
  const dueAt = now + Math.round(intervalDays * DAY_MS);
  const state: FsrsCardLifecycle =
    nextReps >= 3 && nextS >= 10 ? 'mastered' : 'review';

  return {
    next: {
      state,
      stabilityDays: nextS,
      difficulty: nextDifficulty,
      reps: nextReps,
      lapses: prev.lapses,
      dueAt,
      lastReviewedAt: now,
      ...(nextCumDays > 0 ? { cumulativeSpacedDays: nextCumDays } : {}),
      ...(nextMaxGap > 0 ? { maxObservedGapDays: nextMaxGap } : {}),
    },
    intervalDays,
    retrievabilityAtReview: Number(rAtReview.toFixed(3)),
  };
}

export function formatFsrsIntervalLabel(intervalDays: number): string {
  if (intervalDays <= 0.02) return '10m';
  if (intervalDays < 1) return `${Math.max(1, Math.round(intervalDays * 24))}h`;
  return `${Math.min(FSRS_LIFELONG_MAX_STABILITY_DAYS, Math.round(intervalDays))}d`;
}

/**
 * Generates a 7-day Retention & Due Workload Forecast across all cards in a deck.
 */
export function computeRetentionForecast(
  cards: Array<{ srs: FsrsCardState }>,
  now: number = Date.now(),
  days: number = 7
): FsrsForecastDay[] {
  const out: FsrsForecastDay[] = [];
  for (let d = 0; d < days; d++) {
    const dayStart = now + d * DAY_MS;
    const dayEnd = dayStart + DAY_MS;
    let dueCount = 0;
    let retSum = 0;
    let tracked = 0;

    for (const c of cards) {
      if (d === 0) {
        if (c.srs.state === 'new' || c.srs.dueAt <= dayEnd) dueCount++;
      } else if (c.srs.state !== 'new' && c.srs.dueAt > dayStart && c.srs.dueAt <= dayEnd) {
        dueCount++;
      }
      if (c.srs.state !== 'new' && c.srs.lastReviewedAt > 0) {
        const elapsed = Math.max(0, (dayStart - c.srs.lastReviewedAt) / DAY_MS);
        retSum += fsrsRetrievability(elapsed, c.srs.stabilityDays);
        tracked++;
      }
    }

    const dt = new Date(dayStart);
    const label =
      d === 0
        ? 'Today'
        : d === 1
          ? 'Tmrw'
          : dt.toLocaleDateString(undefined, { weekday: 'short' });

    out.push({
      dayOffset: d,
      label,
      dueCount,
      avgRetrievabilityPct: tracked > 0 ? Math.round((retSum / tracked) * 100) : 100,
    });
  }
  return out;
}
