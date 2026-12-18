import {
  GameMode,
  KanjiProgress,
  PlayerSaveData,
  SessionRecord,
  StageNumber,
} from '../types/kanji';

export const STORAGE_KEY = 'kurogane_kanji_save_v1';

export function createEmptySaveData(): PlayerSaveData {
  return {
    version: 2,
    progress: {},
    sessions: [],
    totalSessionsCompleted: 0,
    lastPlayedStage: 1,
  };
}

export function createEmptyKanjiProgress(char: string): KanjiProgress {
  return {
    char,
    seenCount: 0,
    correctCount: 0,
    wrongCount: 0,
    skipCount: 0,
    hintUsedCount: 0,
    totalScore: 0,
    bestScore: 0,
    recentScores: [],
    streak: 0,
    lastSeenAt: 0,
    mode2Attempts: 0,
    mode2Correct: 0,
    mode2TotalScore: 0,
    mode2BestScore: 0,
    solvedSentenceIds: [],
    mode3Attempts: 0,
    mode3BestScore: 0,
    mastered: false,
    masteredAt: null,
    consecutiveFailures: 0,
    historicalStrugglePeak: 0,
    specializedCompletions: 0,
    fastSolveCount: 0,
    noAidCleanCount: 0,
    lastStruggleClearedAt: 0,
  };
}

/**
 * Safely upgrades any older v1 localStorage KanjiProgress record with new
 * struggle-pattern & aura fields without losing prior player data.
 */
export function normalizeKanjiProgress(char: string, raw?: Partial<KanjiProgress>): KanjiProgress {
  const base = createEmptyKanjiProgress(char);
  if (!raw || typeof raw !== 'object') return base;
  const wrongCount = typeof raw.wrongCount === 'number' ? raw.wrongCount : 0;
  const skipCount = typeof raw.skipCount === 'number' ? raw.skipCount : 0;
  const inferredPeak =
    typeof raw.historicalStrugglePeak === 'number'
      ? raw.historicalStrugglePeak
      : Math.min(5, Math.floor((wrongCount + skipCount) / 2));

  return {
    ...base,
    ...raw,
    char,
    recentScores: Array.isArray(raw.recentScores) ? raw.recentScores : [],
    solvedSentenceIds: Array.isArray(raw.solvedSentenceIds) ? raw.solvedSentenceIds : [],
    consecutiveFailures: typeof raw.consecutiveFailures === 'number' ? raw.consecutiveFailures : 0,
    historicalStrugglePeak: inferredPeak,
    specializedCompletions:
      typeof raw.specializedCompletions === 'number' ? raw.specializedCompletions : 0,
    fastSolveCount: typeof raw.fastSolveCount === 'number' ? raw.fastSolveCount : 0,
    noAidCleanCount: typeof raw.noAidCleanCount === 'number' ? raw.noAidCleanCount : 0,
    lastStruggleClearedAt:
      typeof raw.lastStruggleClearedAt === 'number' ? raw.lastStruggleClearedAt : 0,
  };
}

export function normalizePlayerSave(parsed: Partial<PlayerSaveData> | null | undefined): PlayerSaveData {
  if (!parsed || typeof parsed !== 'object') return createEmptySaveData();
  const normalizedProgress: Record<string, KanjiProgress> = {};
  if (parsed.progress && typeof parsed.progress === 'object') {
    for (const [char, entry] of Object.entries(parsed.progress)) {
      normalizedProgress[char] = normalizeKanjiProgress(char, entry);
    }
  }
  return {
    version: 2,
    progress: normalizedProgress,
    sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    totalSessionsCompleted:
      typeof parsed.totalSessionsCompleted === 'number' ? parsed.totalSessionsCompleted : 0,
    lastPlayedStage:
      parsed.lastPlayedStage === 1 ||
      parsed.lastPlayedStage === 2 ||
      parsed.lastPlayedStage === 3 ||
      parsed.lastPlayedStage === 4
        ? parsed.lastPlayedStage
        : 1,
  };
}

export function loadPlayerSave(): PlayerSaveData {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createEmptySaveData();
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptySaveData();
    const parsed = JSON.parse(raw) as Partial<PlayerSaveData>;
    return normalizePlayerSave(parsed);
  } catch {
    return createEmptySaveData();
  }
}

export function savePlayerSave(data: PlayerSaveData): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function applyMode1Outcome(
  save: PlayerSaveData,
  params: {
    char: string;
    score: number;
    wrongAttempts: number;
    hintsUsed: number;
    skipped: boolean;
    elapsedMs?: number;
    nowMs?: number;
  }
): PlayerSaveData {
  const now = params.nowMs ?? Date.now();
  const prev = normalizeKanjiProgress(params.char, save.progress[params.char]);
  const solved = !params.skipped;
  const nextRecent = [...prev.recentScores, params.score].slice(-5);

  const isStruggleEvent = params.skipped || params.wrongAttempts >= 2 || params.score < 55;
  const isCleanSolve = solved && params.wrongAttempts === 0 && params.score >= 80;
  const isNoAidClean = solved && params.wrongAttempts === 0 && params.hintsUsed === 0;
  const isFastSnap =
    isNoAidClean && typeof params.elapsedMs === 'number' && params.elapsedMs > 0 && params.elapsedMs <= 2600;

  const nextConsecutiveFailures = isStruggleEvent
    ? prev.consecutiveFailures + 1
    : isCleanSolve
      ? 0
      : prev.consecutiveFailures;

  const nextHistoricalPeak = Math.max(
    prev.historicalStrugglePeak,
    nextConsecutiveFailures,
    params.wrongAttempts >= 2 ? Math.max(prev.historicalStrugglePeak, 2) : 0
  );

  const updated: KanjiProgress = {
    ...prev,
    seenCount: prev.seenCount + 1,
    correctCount: prev.correctCount + (solved ? 1 : 0),
    wrongCount: prev.wrongCount + params.wrongAttempts,
    skipCount: prev.skipCount + (params.skipped ? 1 : 0),
    hintUsedCount: prev.hintUsedCount + params.hintsUsed,
    totalScore: prev.totalScore + params.score,
    bestScore: Math.max(prev.bestScore, params.score),
    recentScores: nextRecent,
    streak: solved && params.wrongAttempts === 0 ? prev.streak + 1 : 0,
    lastSeenAt: now,
    consecutiveFailures: nextConsecutiveFailures,
    historicalStrugglePeak: nextHistoricalPeak,
    noAidCleanCount: prev.noAidCleanCount + (isNoAidClean ? 1 : 0),
    fastSolveCount: prev.fastSolveCount + (isFastSnap ? 1 : 0),
  };

  return {
    ...save,
    progress: {
      ...save.progress,
      [params.char]: updated,
    },
  };
}

export function applyMode2Outcome(
  save: PlayerSaveData,
  params: {
    char: string;
    sentenceId: string;
    score: number;
    skipped: boolean;
    wrongAttempts?: number;
    usedRomaji?: boolean;
    usedHint?: boolean;
    nowMs?: number;
  }
): PlayerSaveData {
  const now = params.nowMs ?? Date.now();
  const prev = normalizeKanjiProgress(params.char, save.progress[params.char]);
  const solved = !params.skipped;
  const wrongs = params.wrongAttempts ?? 0;
  const solvedIds =
    solved && !prev.solvedSentenceIds.includes(params.sentenceId)
      ? [...prev.solvedSentenceIds, params.sentenceId]
      : prev.solvedSentenceIds;

  const isStruggleEvent = params.skipped || wrongs >= 2 || params.score < 50;
  const isNoAidClean =
    solved && wrongs === 0 && !params.usedRomaji && !params.usedHint;

  const nextConsecutiveFailures = isStruggleEvent
    ? prev.consecutiveFailures + 1
    : solved && wrongs === 0
      ? 0
      : prev.consecutiveFailures;

  const updated: KanjiProgress = {
    ...prev,
    mode2Attempts: prev.mode2Attempts + 1,
    mode2Correct: prev.mode2Correct + (solved ? 1 : 0),
    mode2TotalScore: prev.mode2TotalScore + params.score,
    mode2BestScore: Math.max(prev.mode2BestScore, params.score),
    solvedSentenceIds: solvedIds,
    lastSeenAt: now,
    consecutiveFailures: nextConsecutiveFailures,
    historicalStrugglePeak: Math.max(prev.historicalStrugglePeak, nextConsecutiveFailures),
    noAidCleanCount: prev.noAidCleanCount + (isNoAidClean ? 1 : 0),
  };

  return {
    ...save,
    progress: {
      ...save.progress,
      [params.char]: updated,
    },
  };
}

export function applySpecializedOutcome(
  save: PlayerSaveData,
  params: {
    char: string;
    score: number;
    wrongTaps: number;
    isFastSolve: boolean;
    timedOut: boolean;
    nowMs?: number;
  }
): PlayerSaveData {
  const now = params.nowMs ?? Date.now();
  const prev = normalizeKanjiProgress(params.char, save.progress[params.char]);
  const normalizedRecentScore = Math.min(100, Math.round((params.score / 160) * 100));
  const nextRecent = [...prev.recentScores, normalizedRecentScore].slice(-5);

  // Specialized lesson clears active consecutive failures when completed cleanly or after correlation
  const redeemed = !params.timedOut;
  const updated: KanjiProgress = {
    ...prev,
    seenCount: Math.max(1, prev.seenCount),
    correctCount: prev.correctCount + (redeemed ? 1 : 0),
    recentScores: nextRecent,
    streak: redeemed && params.wrongTaps === 0 ? prev.streak + 1 : prev.streak,
    consecutiveFailures: redeemed ? 0 : Math.max(1, prev.consecutiveFailures - 1),
    historicalStrugglePeak: Math.max(prev.historicalStrugglePeak, 2),
    specializedCompletions: prev.specializedCompletions + (redeemed ? 1 : 0),
    fastSolveCount: prev.fastSolveCount + (params.isFastSolve ? 1 : 0),
    lastStruggleClearedAt: redeemed ? now : prev.lastStruggleClearedAt,
    lastSeenAt: now,
  };

  return {
    ...save,
    progress: {
      ...save.progress,
      [params.char]: updated,
    },
  };
}

export function applyMode3Outcome(
  save: PlayerSaveData,
  params: {
    char: string;
    score: number;
    masteryEarned: boolean;
    nowMs?: number;
  }
): PlayerSaveData {
  const now = params.nowMs ?? Date.now();
  const prev = normalizeKanjiProgress(params.char, save.progress[params.char]);
  const isMastered = prev.mastered || params.masteryEarned;

  const updated: KanjiProgress = {
    ...prev,
    mode3Attempts: prev.mode3Attempts + 1,
    mode3BestScore: Math.max(prev.mode3BestScore, params.score),
    mastered: isMastered,
    masteredAt: isMastered ? prev.masteredAt ?? now : null,
    consecutiveFailures: params.masteryEarned ? 0 : prev.consecutiveFailures,
    lastSeenAt: now,
  };

  return {
    ...save,
    progress: {
      ...save.progress,
      [params.char]: updated,
    },
  };
}

export function applySessionCompletion(
  save: PlayerSaveData,
  params: {
    stage: StageNumber;
    mode: GameMode;
    rounds: number;
    averageScore: number;
    perfectCount: number;
    totalPoints: number;
    nowMs?: number;
  }
): PlayerSaveData {
  const now = params.nowMs ?? Date.now();
  const record: SessionRecord = {
    id: `${params.stage}_${params.mode}_${now}`,
    timestamp: now,
    stage: params.stage,
    mode: params.mode,
    rounds: params.rounds,
    averageScore: params.averageScore,
    perfectCount: params.perfectCount,
    totalPoints: params.totalPoints,
  };

  return {
    ...save,
    lastPlayedStage: params.stage,
    totalSessionsCompleted: save.totalSessionsCompleted + 1,
    sessions: [record, ...save.sessions].slice(0, 40),
  };
}
