import type { KanjiEntry, RoundResultItem, SessionResultItem } from '../types/kanji';

/** One classification for Rescue grading, session results and AI.RI's post-card context. */
export function classifyRescueAttempt(attempt: {
  isCorrect: boolean;
  wrongTaps: number;
  timedOut: boolean;
  sameSessionBrief?: boolean;
}) {
  if (attempt.timedOut) return { outcome: 'failed', label: 'Timed Out' } as const;
  if (!attempt.isCorrect) return { outcome: 'failed', label: 'Missed' } as const;
  if (attempt.sameSessionBrief) return { outcome: 'assisted', label: 'Assisted' } as const;
  if (attempt.wrongTaps > 0) return { outcome: 'recovered', label: 'Recovered' } as const;
  return { outcome: 'clean', label: 'Independent Pass' } as const;
}

/** A timeout is a failed timed assessment, never a skipped or redeemed card. */
export function rescueRoundResult(
  kanji: KanjiEntry,
  attempt: Parameters<typeof classifyRescueAttempt>[0] & { points: number }
): RoundResultItem {
  return { kanji, ...resultFields(attempt) };
}

export function rescueKanaResult(
  surface: string, meaning: string, attempt: Parameters<typeof rescueRoundResult>[1]
): SessionResultItem {
  return { kanaWord: { surface, meaning }, ...resultFields(attempt) };
}

function resultFields(attempt: Parameters<typeof rescueRoundResult>[1]) {
  const result = classifyRescueAttempt(attempt);
  return {
    score: attempt.points,
    maxScore: 125,
    ratingLabel: result.label,
    wrongAttempts: attempt.wrongTaps,
    hintsUsed: Number(!!attempt.sameSessionBrief),
    lost: result.outcome === 'failed',
    skipped: false,
  };
}
