import { KanjiProgress } from '../types/kanji';

export const SPECIALIZED_UNLOCK_THRESHOLD = 5;

export interface Mode1ScoreInput {
  wrongAttempts: number;
  hintsUsed: number;
  usedIDontKnow: boolean;
  skipped: boolean;
}

export interface ScoreEvaluation {
  score: number;
  maxScore: number;
  label: string;
  tier: 'perfect' | 'great' | 'good' | 'recover' | 'skipped';
}

/**
 * Creative non-rigid scoring formula for Mode 1 (Meaning Recognition).
 */
export function evaluateMode1Score(input: Mode1ScoreInput): ScoreEvaluation {
  if (input.skipped) {
    return {
      score: 0,
      maxScore: 100,
      label: 'Moved On',
      tier: 'skipped',
    };
  }

  if (input.wrongAttempts === 0 && input.hintsUsed === 0 && !input.usedIDontKnow) {
    return {
      score: 100,
      maxScore: 100,
      label: 'Flawless',
      tier: 'perfect',
    };
  }

  if (input.wrongAttempts === 0 && input.usedIDontKnow && input.hintsUsed === 1) {
    return {
      score: 82,
      maxScore: 100,
      label: 'Sharp Insight',
      tier: 'great',
    };
  }

  const wrongPenalty = input.wrongAttempts * 18 + Math.max(0, input.wrongAttempts - 1) * 4;
  const hintPenalty = input.hintsUsed * 12;
  const uncertaintyPenalty = input.usedIDontKnow ? 6 : 0;
  const raw = Math.round(100 - wrongPenalty - hintPenalty - uncertaintyPenalty);
  const score = Math.max(15, Math.min(92, raw));

  if (score >= 75) {
    return { score, maxScore: 100, label: 'Sharp Insight', tier: 'great' };
  }
  if (score >= 55) {
    return { score, maxScore: 100, label: 'Guided Recall', tier: 'good' };
  }
  return { score, maxScore: 100, label: 'Persistent', tier: 'recover' };
}

export interface Mode2ScoreInput {
  wrongAttempts: number;
  usedHint: boolean;
  usedRomaji: boolean;
  skipped: boolean;
}

/**
 * Creative scoring formula for Mode 2 (Fill Kanji) & Mode 2.5 (Kanji -> Sentence).
 */
export function evaluateMode2Score(input: Mode2ScoreInput): ScoreEvaluation {
  if (input.skipped) {
    return { score: 0, maxScore: 100, label: 'Skipped', tier: 'skipped' };
  }

  if (input.wrongAttempts === 0 && !input.usedHint && !input.usedRomaji) {
    return { score: 100, maxScore: 100, label: 'Native Flow', tier: 'perfect' };
  }

  if (input.wrongAttempts === 0 && !input.usedHint && input.usedRomaji) {
    return { score: 92, maxScore: 100, label: 'Clear Context', tier: 'great' };
  }

  const penalty =
    input.wrongAttempts * 22 +
    (input.usedHint ? 20 : 0) +
    (input.usedRomaji ? 5 : 0);

  const score = Math.max(15, Math.min(95, 100 - penalty));

  if (score >= 75) {
    return { score, maxScore: 100, label: 'Contextual Match', tier: 'great' };
  }
  if (score >= 50) {
    return { score, maxScore: 100, label: 'Worked Out', tier: 'good' };
  }
  return { score, maxScore: 100, label: 'Steady Recovery', tier: 'recover' };
}

export interface SpecializedScoreInput {
  remainingSeconds: number;
  totalSeconds: number;
  wrongTaps: number;
  timedOut: boolean;
}

export interface SpecializedEvaluation extends ScoreEvaluation {
  speedBonus: number;
  remainingRatio: number;
  isFastSolve: boolean;
}

/**
 * Warm, rewarding speed-based scoring for the Specialized Lesson Timed Sprint.
 * More time remaining => higher score (100 base + up to +60 speed bonus).
 */
export function evaluateSpecializedScore(input: SpecializedScoreInput): SpecializedEvaluation {
  const ratio =
    input.totalSeconds > 0
      ? Math.max(0, Math.min(1, input.remainingSeconds / input.totalSeconds))
      : 0;

  if (input.timedOut) {
    return {
      score: 45,
      maxScore: 160,
      speedBonus: 0,
      remainingRatio: 0,
      isFastSolve: false,
      label: 'Locked In',
      tier: 'good',
    };
  }

  const speedBonus = Math.round(ratio * 60);
  const wrongDeduction = input.wrongTaps * 12;
  const score = Math.max(55, Math.min(160, 100 + speedBonus - wrongDeduction));
  const isFastSolve = input.wrongTaps === 0 && ratio >= 0.58;

  if (input.wrongTaps === 0 && ratio >= 0.72) {
    return {
      score,
      maxScore: 160,
      speedBonus,
      remainingRatio: ratio,
      isFastSolve: true,
      label: 'Lightning Lock!',
      tier: 'perfect',
    };
  }
  if (input.wrongTaps === 0 && ratio >= 0.45) {
    return {
      score,
      maxScore: 160,
      speedBonus,
      remainingRatio: ratio,
      isFastSolve,
      label: 'Swift Spark!',
      tier: 'perfect',
    };
  }
  if (input.wrongTaps === 0) {
    return {
      score,
      maxScore: 160,
      speedBonus,
      remainingRatio: ratio,
      isFastSolve: false,
      label: 'Smooth Match',
      tier: 'great',
    };
  }
  return {
    score,
    maxScore: 160,
    speedBonus: Math.max(0, speedBonus - wrongDeduction),
    remainingRatio: ratio,
    isFastSolve: false,
    label: 'Nice Recovery',
    tier: 'good',
  };
}

export interface Mode3ScoreInput {
  readingFirstTryCount: number;
  totalReadingPrompts: number;
  readingMistakes: number;
  strokeDelta: number;
  usedGhostGuide: boolean;
  synthesisCorrect: boolean;
}

export interface Mode3Evaluation extends ScoreEvaluation {
  readingPoints: number;
  strokePoints: number;
  synthesisPoints: number;
  masteryEarned: boolean;
}

/**
 * Mode 3 (Kiwami Mastery Trial) scoring formula.
 */
export function evaluateMode3Score(input: Mode3ScoreInput): Mode3Evaluation {
  const readingRatio =
    input.totalReadingPrompts > 0
      ? input.readingFirstTryCount / input.totalReadingPrompts
      : 1;
  const readingRaw = Math.round(50 * readingRatio - input.readingMistakes * 7);
  const readingPoints = Math.max(10, Math.min(50, readingRaw));

  const synthesisPoints = input.synthesisCorrect ? 30 : 12;

  let strokePoints = 20;
  if (input.strokeDelta === 0) {
    strokePoints = input.usedGhostGuide ? 16 : 20;
  } else if (input.strokeDelta === 1) {
    strokePoints = input.usedGhostGuide ? 12 : 15;
  } else if (input.strokeDelta === 2) {
    strokePoints = 10;
  } else {
    strokePoints = 5;
  }

  const score = Math.max(0, Math.min(100, readingPoints + synthesisPoints + strokePoints));
  const masteryEarned = score >= 85 && input.strokeDelta === 0 && !input.usedGhostGuide &&
    input.totalReadingPrompts > 0 && readingPoints >= 35 && input.synthesisCorrect;

  let label = 'Training Ongoing';
  let tier: ScoreEvaluation['tier'] = 'good';
  if (masteryEarned && score >= 95) {
    label = 'Kiwami Master';
    tier = 'perfect';
  } else if (masteryEarned) {
    label = 'Seal Earned';
    tier = 'great';
  } else if (score < 60) {
    label = 'Needs Forge';
    tier = 'recover';
  }

  return {
    score,
    maxScore: 100,
    label,
    tier,
    readingPoints,
    strokePoints,
    synthesisPoints,
    masteryEarned,
  };
}

/** Average Mode 1 score for a kanji progress record. */
export function getMode1Average(p?: KanjiProgress): number {
  if (!p || p.seenCount === 0) return 0;
  return Math.round(p.totalScore / p.seenCount);
}

/** Average Mode 2/2.5 score for a kanji progress record. */
export function getMode2Average(p?: KanjiProgress): number {
  if (!p || p.mode2Attempts === 0) return 0;
  return Math.round(p.mode2TotalScore / p.mode2Attempts);
}

/** Active Mode 1 severity for progress-only callers, including the legacy
 * scheduler entry point. Shared failure streaks can contain retired rounds. */
export function computeStruggleIndex(p?: KanjiProgress): number {
  if (!p || !isKanjiStruggling(p)) return 0;
  const latest = getLatestMode1Observation(p);
  const totalConsecFail = Math.max(p.mode1ConsecutiveLosses ?? 0, latest?.lost ? 1 : 0);
  const recentAvg = p.recentScores.length
    ? p.recentScores.reduce((s, v) => s + v, 0) / p.recentScores.length
    : getMode1Average(p);
  const alpha = p.mode1BetaAlpha ?? 1.5;
  const recall = alpha / Math.max(0.001, alpha + (p.mode1BetaBeta ?? 1.5));
  const consecutiveWeight = totalConsecFail * 26;
  const bayesianDeficit = Math.max(0, (0.68 - recall) * 78);
  const ewmaWeight = Math.min(34, (p.mode1EwmaMisses ?? 0) * 18);
  const lossWeight = Math.min(28, (p.mode1LossCount ?? 0) * 11);
  const scoreDeficit = Math.max(0, (70 - recentAvg) * 0.45);
  const recoveryRelief = p.streak * 14 + (p.specializedCompletions > 0 && totalConsecFail === 0 ? 12 : 0);

  const raw =
    consecutiveWeight + bayesianDeficit + ewmaWeight + lossWeight + scoreDeficit - recoveryRelief;
  return Math.max(0, Math.min(100, Math.round(raw)));
}

export function getLatestMode1Observation(p?: KanjiProgress) {
  const history = p?.viterbiHistory ?? [];
  for (let i = history.length - 1; i >= 0; i--) {
    const observation = history[i];
    if (observation.mode === 'mode1' && !observation.isPassiveExposure) return observation;
  }
  return undefined;
}

/** Current recall difficulty for Rescue admission, based on active Mode 1 evidence. */
export function isKanjiStruggling(p?: KanjiProgress): boolean {
  if (!p || p.seenCount === 0) return false;

  // lastSeenAt and consecutiveFailures also include legacy story rounds.
  const latest = getLatestMode1Observation(p);
  const clearedAt = p.lastStruggleClearedAt;
  const lastMode1At = latest?.timestamp ?? p.mode1LastLossAt ?? 0;
  if (clearedAt > 0 && lastMode1At <= clearedAt) return false;

  if (latest?.lost || latest?.gaveUp || (latest?.wrongAttempts ?? 0) >= 2) return true;
  if (!latest && (p.mode1ConsecutiveLosses ?? 0) >= 1) return true;
  if (p.streak >= 2) return false;

  const m1Alpha = p.mode1BetaAlpha ?? 1.5;
  const m1Beta = p.mode1BetaBeta ?? 1.5;
  const m1Recall = m1Alpha / Math.max(0.001, m1Alpha + m1Beta);
  if (p.seenCount >= 2 && (m1Recall < 0.48 || (p.mode1EwmaMisses ?? 0) >= 1.35)) return true;

  // Early profiles can have Mode 1 misses without per-round observations.
  const recentScores = p.recentScores.slice(-2);
  return !latest && (
    (p.skipCount >= 2 && p.correctCount < 2) ||
    (p.wrongCount >= 3 && recentScores.length === 2 && recentScores.every((score) => score < 62))
  );
}

/** Prerequisite for Mode 2 & 2.5: answered correctly at least 2 times in Mode 1. */
export function isKanjiAcquainted(p?: KanjiProgress): boolean {
  return Boolean(p && p.correctCount >= 2);
}

/** Active AI.RI-led contextual & production evidence count (decoupled from deprecated Legacy Mode 2). */
export function getActiveContextualEvidenceCount(p?: KanjiProgress): number {
  if (!p) return 0;
  return (
    (p.livingRoutesCompleted ?? 0) +
    (p.livingImmersionReads ?? 0) +
    (p.livingVocabIndependent ?? 0) +
    (p.typedWordIds?.length ?? 0) +
    (p.masteredHiraganaWords?.length ?? 0) +
    (p.writingBlindExamPasses ?? 0)
  );
}

/**
 * Prerequisite for Mode 3 (Kiwami Mastery Trial).
 * Decoupled from deprecated Legacy Mode 2: requires strong Mode 1 mastery (>= 3 correct, >= 85% avg)
 * PLUS either >= 2 active AI.RI-led contextual/production units (Living Japanese, Field Archive,
 * Hiragana/Forge words, or Blind Fude) OR preserved historical Mode 2 qualification on veteran saves.
 */
export function isKanjiMode3Eligible(p?: KanjiProgress): boolean {
  if (!p) return false;
  const m1Avg = getMode1Average(p);
  if (p.correctCount < 3 || m1Avg < 85) return false;

  // Active AI.RI-led contextual & production path (no deprecated Mode 2 play required!)
  if (getActiveContextualEvidenceCount(p) >= 2) return true;

  // Preserved historical compatibility for veteran saves that already qualified via Legacy Mode 2
  const m2Avg = getMode2Average(p);
  return p.mode2Correct >= 2 && m2Avg >= 80 && p.solvedSentenceIds.length >= 2;
}

/** Calculates a 0-100 readiness bar toward unlocking Mode 3 for a single kanji. */
export function getMode3ReadinessPercent(p?: KanjiProgress): number {
  if (!p) return 0;
  const m1Progress = Math.min(1, p.correctCount / 3) * 0.25 + Math.min(1, getMode1Average(p) / 85) * 0.25;
  const activeContextProgress = Math.min(1, getActiveContextualEvidenceCount(p) / 2) * 0.5;
  const legacyM2Progress =
    Math.min(1, p.solvedSentenceIds.length / 2) * 0.25 + Math.min(1, getMode2Average(p) / 80) * 0.25;
  return Math.round((m1Progress + Math.max(activeContextProgress, legacyM2Progress)) * 100);
}
