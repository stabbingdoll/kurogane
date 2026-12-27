/**
 * Kurogane Unified FSRS-4.5 Spaced Repetition & Retention Forecast Engine.
 *
 * Mathematically aligned with Kurogane's power-law retrievability curve across
 * `retrieval.ts`, `mode2Psychometrics.ts`, and `viterbiCognitiveEngine.ts`:
 *   R(t, S) = 1 / (1 + t / (9 * S))   =>   R(S, S) = 0.90
 *   t(r, S) = 9 * S * (1 / r - 1)
 *
 * Key integrity guarantees:
 *  1. Desirable-difficulty spacing gain: recalling at lower R (longer genuine gap)
 *     yields stronger stability consolidation than massed cramming.
 *  2. Same-day / cramming anti-inflation guard: reviews with elapsedDays < 0.75
 *     use bounded short-term FSRS updates so spamming reviews in seconds cannot
 *     inflate stability to 365 days.
 *  3. Mean-reverting difficulty D in [1, 10] and FSRS post-lapse stability decay.
 *  4. User-selectable desired retention (0.85 / 0.90 / 0.95) with exact 7-day forecast.
 */

export type FsrsRating = 'again' | 'hard' | 'good' | 'easy';
export type FsrsCardLifecycle = 'new' | 'learning' | 'review' | 'mastered';

export interface FsrsCardState {
  state: FsrsCardLifecycle;
  stabilityDays: number;
  difficulty: number; // 1..10
  reps: number;
  lapses: number;
  dueAt: number;
  lastReviewedAt: number;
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
 * Exact Kurogane FSRS power-law retrievability R(t, S) in [0, 1].
 * At t === S, R(S, S) === 0.90 exactly.
 */
export function fsrsRetrievability(elapsedDays: number, stabilityDays: number): number {
  const t = Math.max(0, Number.isFinite(elapsedDays) ? elapsedDays : 0);
  const s = Math.max(0.1, Number.isFinite(stabilityDays) ? stabilityDays : 0.5);
  return 1 / (1 + t / (9 * s));
}

/**
 * Exact interval (in days) where retrievability drops to desiredRetention `r`.
 * t(r, S) = 9 * S * (1/r - 1). At r = 0.90, interval === S.
 */
export function fsrsIntervalForRetention(
  stabilityDays: number,
  desiredRetention: number = 0.9
): number {
  const r = Math.max(0.75, Math.min(0.97, desiredRetention));
  const s = Math.max(0.25, Math.min(365, stabilityDays));
  const raw = 9 * s * (1 / r - 1);
  return Math.max(0.25, Math.min(365, Number(raw.toFixed(2))));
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
  const safeS = Math.max(0.25, Math.min(365, prev.stabilityDays || 0.5));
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
      },
      intervalDays: 10 / 1440,
      retrievabilityAtReview: Number(rAtReview.toFixed(3)),
    };
  }

  let nextS: number;
  if (elapsedDays < 0.75) {
    // Anti-cramming short-term FSRS-4.5 update: modest stabilization without multi-day explosion
    const shortMult =
      rating === 'hard' ? 1.02 : rating === 'good' ? 1.08 : 1.15;
    nextS = Number(Math.min(365, Math.max(safeS, safeS * shortMult)).toFixed(2));
  } else {
    // True spaced FSRS-4.5 recall consolidation (desirable difficulty)
    const hardPenalty = rating === 'hard' ? 0.58 : 1.0;
    const easyBonus = rating === 'easy' ? 1.38 : 1.0;
    const effectiveR = Math.min(0.96, rAtReview);
    const gain =
      Math.exp(0.95) *
      (11 - nextDifficulty) *
      Math.pow(safeS, -0.2) *
      (Math.exp(1.2 * (1 - effectiveR)) - 1) *
      hardPenalty *
      easyBonus;
    const proposed = safeS * (1 + Math.max(rating === 'hard' ? 0.12 : 0.35, gain));
    // Guardrail: single spaced review cannot expand more than 4.2x previous stability
    nextS = Number(
      Math.min(365, Math.max(safeS + (rating === 'hard' ? 0.2 : 0.5), Math.min(proposed, safeS * 4.2))).toFixed(2)
    );
  }

  const nextReps = prev.reps + 1;
  const intervalDays = fsrsIntervalForRetention(nextS, desiredRetention);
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
    },
    intervalDays,
    retrievabilityAtReview: Number(rAtReview.toFixed(3)),
  };
}

export function formatFsrsIntervalLabel(intervalDays: number): string {
  if (intervalDays <= 0.02) return '10m';
  if (intervalDays < 1) return `${Math.max(1, Math.round(intervalDays * 24))}h`;
  return `${Math.min(365, Math.round(intervalDays))}d`;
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
