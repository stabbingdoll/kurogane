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
    version: 1,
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
    if (!parsed || typeof parsed !== 'object') return createEmptySaveData();
    return {
      version: 1,
      progress: parsed.progress && typeof parsed.progress === 'object' ? parsed.progress : {},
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
    nowMs?: number;
  }
): PlayerSaveData {
  const now = params.nowMs ?? Date.now();
  const prev = save.progress[params.char] ?? createEmptyKanjiProgress(params.char);
  const solved = !params.skipped;
  const nextRecent = [...prev.recentScores, params.score].slice(-5);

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
    nowMs?: number;
  }
): PlayerSaveData {
  const now = params.nowMs ?? Date.now();
  const prev = save.progress[params.char] ?? createEmptyKanjiProgress(params.char);
  const solved = !params.skipped;
  const solvedIds =
    solved && !prev.solvedSentenceIds.includes(params.sentenceId)
      ? [...prev.solvedSentenceIds, params.sentenceId]
      : prev.solvedSentenceIds;

  const updated: KanjiProgress = {
    ...prev,
    mode2Attempts: prev.mode2Attempts + 1,
    mode2Correct: prev.mode2Correct + (solved ? 1 : 0),
    mode2TotalScore: prev.mode2TotalScore + params.score,
    mode2BestScore: Math.max(prev.mode2BestScore, params.score),
    solvedSentenceIds: solvedIds,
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
  const prev = save.progress[params.char] ?? createEmptyKanjiProgress(params.char);
  const isMastered = prev.mastered || params.masteryEarned;

  const updated: KanjiProgress = {
    ...prev,
    mode3Attempts: prev.mode3Attempts + 1,
    mode3BestScore: Math.max(prev.mode3BestScore, params.score),
    mastered: isMastered,
    masteredAt: isMastered ? prev.masteredAt ?? now : null,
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
