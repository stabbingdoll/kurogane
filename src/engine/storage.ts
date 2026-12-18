import {
  GameMode,
  KanjiProgress,
  PlayerSaveData,
  SessionRecord,
  StageNumber,
} from '../types/kanji';
import {
  computeMode2MasteryXp,
  computeMode3MasteryXp,
  computeNextDailyStreak,
  computeSpecializedMasteryXp,
  getLocalDateKey,
} from './masteryXp';

export const STORAGE_KEY = 'kurogane_kanji_save_v1';

export function createEmptySaveData(): PlayerSaveData {
  return {
    version: 3,
    progress: {},
    sessions: [],
    totalSessionsCompleted: 0,
    lastPlayedStage: 1,
    totalXp: 0,
    dailyStreak: 0,
    lastActiveDate: '',
    discoveredWordIds: [],
    roundCounter: 0,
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
    kanjiXp: 0,
    masteredMeanings: [],
    typedReadings: [],
    typedWordIds: [],
    forgeTriggerCount: 0,
    forgePerfectEntries: 0,
    lastForgeRound: -10,
    lastForgeAt: 0,
    sameDayRepeatCount: 0,
    lastRepeatDate: '',
  };
}

/**
 * Safely upgrades any older v1 or v2 localStorage KanjiProgress record to v3
 * without losing a single historical stat.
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
    kanjiXp: typeof raw.kanjiXp === 'number' ? raw.kanjiXp : Math.round((raw.correctCount ?? 0) * 18),
    masteredMeanings: Array.isArray(raw.masteredMeanings) ? raw.masteredMeanings : [],
    typedReadings: Array.isArray(raw.typedReadings) ? raw.typedReadings : [],
    typedWordIds: Array.isArray(raw.typedWordIds) ? raw.typedWordIds : [],
    forgeTriggerCount: typeof raw.forgeTriggerCount === 'number' ? raw.forgeTriggerCount : 0,
    forgePerfectEntries: typeof raw.forgePerfectEntries === 'number' ? raw.forgePerfectEntries : 0,
    lastForgeRound: typeof raw.lastForgeRound === 'number' ? raw.lastForgeRound : -10,
    lastForgeAt: typeof raw.lastForgeAt === 'number' ? raw.lastForgeAt : 0,
    sameDayRepeatCount: typeof raw.sameDayRepeatCount === 'number' ? raw.sameDayRepeatCount : 0,
    lastRepeatDate: typeof raw.lastRepeatDate === 'string' ? raw.lastRepeatDate : '',
  };
}

export function normalizePlayerSave(parsed: Partial<PlayerSaveData> | null | undefined): PlayerSaveData {
  if (!parsed || typeof parsed !== 'object') return createEmptySaveData();
  const normalizedProgress: Record<string, KanjiProgress> = {};
  let inferredXp = 0;
  const discoveredSet = new Set<string>(
    Array.isArray(parsed.discoveredWordIds) ? parsed.discoveredWordIds : []
  );

  if (parsed.progress && typeof parsed.progress === 'object') {
    for (const [char, entry] of Object.entries(parsed.progress)) {
      const norm = normalizeKanjiProgress(char, entry);
      normalizedProgress[char] = norm;
      inferredXp += norm.kanjiXp;
      for (const wid of norm.typedWordIds) discoveredSet.add(wid);
    }
  }

  return {
    version: 3,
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
    totalXp: typeof parsed.totalXp === 'number' ? parsed.totalXp : inferredXp,
    dailyStreak: typeof parsed.dailyStreak === 'number' ? parsed.dailyStreak : 0,
    lastActiveDate: typeof parsed.lastActiveDate === 'string' ? parsed.lastActiveDate : '',
    discoveredWordIds: Array.from(discoveredSet),
    roundCounter:
      typeof parsed.roundCounter === 'number'
        ? parsed.roundCounter
        : typeof parsed.totalSessionsCompleted === 'number'
          ? parsed.totalSessionsCompleted
          : 0,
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
    xpEarned?: number;
    testedMeanings?: string[];
    nowMs?: number;
  }
): PlayerSaveData {
  const now = params.nowMs ?? Date.now();
  const today = getLocalDateKey(now);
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

  // Track mastered meaning nuances when solved cleanly
  const masteredMeanings = [...prev.masteredMeanings];
  if (solved && params.wrongAttempts === 0 && params.testedMeanings) {
    const existingLower = new Set(masteredMeanings.map((m) => m.toLowerCase()));
    for (const m of params.testedMeanings) {
      if (!existingLower.has(m.toLowerCase())) {
        existingLower.add(m.toLowerCase());
        masteredMeanings.push(m);
      }
    }
  }

  const sameDayRepeatCount =
    solved && prev.lastRepeatDate === today ? prev.sameDayRepeatCount + 1 : solved ? 1 : prev.sameDayRepeatCount;

  const xpDelta = Math.max(0, Math.round(params.xpEarned ?? 0));
  const { dailyStreak, activeDate } = computeNextDailyStreak(
    save.lastActiveDate,
    save.dailyStreak,
    now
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
    kanjiXp: prev.kanjiXp + xpDelta,
    masteredMeanings,
    sameDayRepeatCount,
    lastRepeatDate: solved ? today : prev.lastRepeatDate,
  };

  return {
    ...save,
    totalXp: save.totalXp + xpDelta,
    dailyStreak,
    lastActiveDate: activeDate,
    progress: {
      ...save.progress,
      [params.char]: updated,
    },
  };
}

/**
 * Records an individual accepted reading or vocabulary word inside the Golden Typing Bar
 * ("Active Recall Forge"), awarding Mastery XP, logging global discovered Lexicon IDs,
 * and fueling the 9th Scribe's Gilt evolution aura immediately.
 */
export function applyForgeEntryOutcome(
  save: PlayerSaveData,
  params: {
    char: string;
    kind: 'reading' | 'word';
    canonicalId: string;
    xpAwarded: number;
    isPerfectScript: boolean;
    nowMs?: number;
  }
): PlayerSaveData {
  const now = params.nowMs ?? Date.now();
  const prev = normalizeKanjiProgress(params.char, save.progress[params.char]);

  const typedReadings =
    params.kind === 'reading' && !prev.typedReadings.includes(params.canonicalId)
      ? [...prev.typedReadings, params.canonicalId]
      : prev.typedReadings;

  const typedWordIds =
    params.kind === 'word' && !prev.typedWordIds.includes(params.canonicalId)
      ? [...prev.typedWordIds, params.canonicalId]
      : prev.typedWordIds;

  const discoveredWordIds =
    params.kind === 'word' && !save.discoveredWordIds.includes(params.canonicalId)
      ? [...save.discoveredWordIds, params.canonicalId]
      : save.discoveredWordIds;

  const xpDelta = Math.max(0, Math.round(params.xpAwarded));
  const { dailyStreak, activeDate } = computeNextDailyStreak(
    save.lastActiveDate,
    save.dailyStreak,
    now
  );

  const updated: KanjiProgress = {
    ...prev,
    kanjiXp: prev.kanjiXp + xpDelta,
    typedReadings,
    typedWordIds,
    forgePerfectEntries: prev.forgePerfectEntries + (params.isPerfectScript ? 1 : 0),
    lastForgeRound: save.roundCounter,
    lastForgeAt: now,
  };

  return {
    ...save,
    totalXp: save.totalXp + xpDelta,
    dailyStreak,
    lastActiveDate: activeDate,
    discoveredWordIds,
    progress: {
      ...save.progress,
      [params.char]: updated,
    },
  };
}

/** Marks a Golden Typing Bar event as triggered for anti-farming cooldown tracking. */
export function applyForgeTriggered(
  save: PlayerSaveData,
  char: string,
  nowMs: number = Date.now()
): PlayerSaveData {
  const prev = normalizeKanjiProgress(char, save.progress[char]);
  const updated: KanjiProgress = {
    ...prev,
    forgeTriggerCount: prev.forgeTriggerCount + 1,
    lastForgeRound: save.roundCounter,
    lastForgeAt: nowMs,
  };
  return {
    ...save,
    progress: {
      ...save.progress,
      [char]: updated,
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
  const isNewSentence = solved && !prev.solvedSentenceIds.includes(params.sentenceId);
  const solvedIds = isNewSentence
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

  const { dailyStreak, activeDate } = computeNextDailyStreak(
    save.lastActiveDate,
    save.dailyStreak,
    now
  );
  const xpDelta = computeMode2MasteryXp({
    score: params.score,
    skipped: params.skipped,
    isNewSentence,
    usedRomaji: Boolean(params.usedRomaji),
    dailyStreak,
  });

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
    kanjiXp: prev.kanjiXp + xpDelta,
  };

  return {
    ...save,
    totalXp: save.totalXp + xpDelta,
    dailyStreak,
    lastActiveDate: activeDate,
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

  const redeemed = !params.timedOut;
  const { dailyStreak, activeDate } = computeNextDailyStreak(
    save.lastActiveDate,
    save.dailyStreak,
    now
  );
  const xpDelta = computeSpecializedMasteryXp({
    score: params.score,
    timedOut: params.timedOut,
    isFastSolve: params.isFastSolve,
    dailyStreak,
  });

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
    kanjiXp: prev.kanjiXp + xpDelta,
  };

  return {
    ...save,
    totalXp: save.totalXp + xpDelta,
    dailyStreak,
    lastActiveDate: activeDate,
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
  const firstTimeMastered = !prev.mastered && params.masteryEarned;
  const isMastered = prev.mastered || params.masteryEarned;

  const { dailyStreak, activeDate } = computeNextDailyStreak(
    save.lastActiveDate,
    save.dailyStreak,
    now
  );
  const xpDelta = computeMode3MasteryXp({
    score: params.score,
    masteryEarned: params.masteryEarned,
    firstTimeMastered,
    dailyStreak,
  });

  const updated: KanjiProgress = {
    ...prev,
    mode3Attempts: prev.mode3Attempts + 1,
    mode3BestScore: Math.max(prev.mode3BestScore, params.score),
    mastered: isMastered,
    masteredAt: isMastered ? prev.masteredAt ?? now : null,
    consecutiveFailures: params.masteryEarned ? 0 : prev.consecutiveFailures,
    lastSeenAt: now,
    kanjiXp: prev.kanjiXp + xpDelta,
  };

  return {
    ...save,
    totalXp: save.totalXp + xpDelta,
    dailyStreak,
    lastActiveDate: activeDate,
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
    xpEarned?: number;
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
    xpEarned: params.xpEarned,
  };

  return {
    ...save,
    lastPlayedStage: params.stage,
    totalSessionsCompleted: save.totalSessionsCompleted + 1,
    roundCounter: save.roundCounter + 1,
    sessions: [record, ...save.sessions].slice(0, 40),
  };
}
