import { KanjiProgress } from '../types/kanji';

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
 * - Flawless (100): 0 wrong, 0 hints, didn't click "I don't know".
 * - Sharp (80): Clicked "I don't know" -> took 1 hint -> solved cleanly.
 * - Guided (65–72): 1 wrong guess or 2 hints before solving.
 * - Persistent (15–55): Multiple wrong guesses, smoothly decaying so persistence is rewarded.
 * - Skipped / Moved On (0): Clean reset for spaced repetition without harsh negative points.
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

  // Smooth diminishing penalty for wrong tries & hints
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
 * Using Romaji is a gentle learning aid (-5 pts), using the 1 Hint is -20 pts,
 * and each wrong attempt is -22 pts (minimum 15 pts if solved).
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

export interface Mode3ScoreInput {
  /** Number of reading shift prompts solved on first try (out of totalReadingPrompts) */
  readingFirstTryCount: number;
  totalReadingPrompts: number;
  readingMistakes: number;
  /** Difference between drawn strokes and target kanji stroke count */
  strokeDelta: number;
  usedGhostGuide: boolean;
  /** Whether the zero-aid nuance synthesis check was answered right on first try */
  synthesisCorrect: boolean;
}

export interface Mode3Evaluation extends ScoreEvaluation {
  readingPoints: number;
  strokePoints: number;
  synthesisPoints: number;
  masteryEarned: boolean;
}

/**
 * Mode 3 (Kiwami Mastery Trial) scoring formula:
 * - Reading Shift (Pronunciations across sentences): 50 pts
 * - Zero-Aid Nuance Synthesis: 30 pts
 * - Stroke Precision Fidelity: 20 pts
 * Achieving >= 85 pts earns the Kanji Mastery Seal (極).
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
  const masteryEarned = score >= 85;

  let label = 'Training Ongoing';
  let tier: ScoreEvaluation['tier'] = 'good';
  if (score >= 95) {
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

/**
 * Prerequisite for Mode 2 & 2.5:
 * Player must have answered the kanji correctly at least 2 times in Mode 1.
 */
export function isKanjiAcquainted(p?: KanjiProgress): boolean {
  return Boolean(p && p.correctCount >= 2);
}

/**
 * Prerequisite for Mode 3 (Mastery Trial):
 * Player must score very high in Mode 1 (>= 85 avg, >= 3 correct) AND
 * demonstrate mastery across Mode 2/2.5 sentences (>= 2 solved distinct sentences, >= 80 avg).
 */
export function isKanjiMode3Eligible(p?: KanjiProgress): boolean {
  if (!p) return false;
  const m1Avg = getMode1Average(p);
  const m2Avg = getMode2Average(p);
  return (
    p.correctCount >= 3 &&
    m1Avg >= 85 &&
    p.mode2Correct >= 2 &&
    m2Avg >= 80 &&
    p.solvedSentenceIds.length >= 2
  );
}

/** Calculates a 0-100 readiness bar toward unlocking Mode 3 for a single kanji. */
export function getMode3ReadinessPercent(p?: KanjiProgress): number {
  if (!p) return 0;
  const m1Progress = Math.min(1, p.correctCount / 3) * 0.25 + Math.min(1, getMode1Average(p) / 85) * 0.25;
  const m2Progress =
    Math.min(1, p.solvedSentenceIds.length / 2) * 0.25 + Math.min(1, getMode2Average(p) / 80) * 0.25;
  return Math.round((m1Progress + m2Progress) * 100);
}
