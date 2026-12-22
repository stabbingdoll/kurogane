import { BETA_MODE2_CARDS } from '../../data/betaMode2Mock';
import { getKanjiByChar } from '../../data/kanjiCatalog';
import { getVisualTwins } from '../../data/kanjiStructureGraph';
import {
  AiriKanjiEncounterRecord,
  AiriLearnerStyle,
  AiriMemoryProfile,
  AiriUserBehaviorProfile,
  GameMode,
  HeroineId,
  KanjiEntry,
  KanjiProgress,
  Mode2WordMemory,
  SessionRecord,
} from '../../types/kanji';
import { evaluateLiveKanjiAura2 } from '../aura2Engine';
import { evaluateMode1KanjiPsychometrics } from '../mode1SmartEngine';

export interface SharedCastCompanionInfo {
  id: HeroineId;
  name: string;
  jpName: string;
  role: string;
}

export const SHARED_CAST_COMPANIONS: Record<HeroineId, SharedCastCompanionInfo> = {
  kuroha: {
    id: 'kuroha',
    name: 'Kuroha',
    jpName: 'クロハ',
    role: 'after-school rival',
  },
  shiori: {
    id: 'shiori',
    name: 'Shiori',
    jpName: '栞',
    role: 'quiet literature archivist',
  },
  hina: {
    id: 'hina',
    name: 'Hina',
    jpName: 'ヒナ',
    role: 'warm daily-life guide',
  },
};

export interface SharedCastEncounter {
  heroineId: HeroineId;
  heroineName: string;
  heroineJp: string;
  words: Array<{
    word: string;
    reading: string;
    meaning: string;
    correctCount: number;
    wrongCount: number;
    cleanSolves: number;
    lastPlayedAt: number;
  }>;
  practicedViaProgressOnly: boolean;
  lastSeenAt: number;
  overallClean: boolean;
}

export interface KanjiEncounterMemory {
  hasAnyHistory: boolean;
  mode1SeenCount: number;
  mode1CorrectCount: number;
  mode1MissCount: number;
  mode1SkipCount: number;
  lastSeenAt: number;
  daysSinceLastSeen: number | null;
  lastOutcome: AiriKanjiEncounterRecord['lastOutcome'] | null;
  lastMode: GameMode | null;
  sharedCastEncounters: SharedCastEncounter[];
  topSharedCast: SharedCastEncounter | null;
  pastConfusions: Array<{ confusedWith: string; count: number }>;
  appearedInRecentSession: boolean;
}

export interface KanjiReadinessPrediction {
  predictedOutcome:
    | 'likely_known'
    | 'decay_risk'
    | 'confusion_risk'
    | 'likely_struggle'
    | 'unseen_stretch'
    | 'unseen_accessible';
  struggleProbability: number;
  familiarityScore: number;
  topConfusionTwins: KanjiEntry[];
  recommendedStrategy:
    | 'quiet_check'
    | 'memory_bridge'
    | 'anti_impulse_guard'
    | 'deep_scaffold'
    | 'multi_meaning_map'
    | 'shared_cast_link';
  summaryReason: string;
}

export function createDefaultBehaviorProfile(): AiriUserBehaviorProfile {
  return {
    totalCardsAnswered: 0,
    totalCorrectFirstTry: 0,
    totalWrongClicks: 0,
    totalSkips: 0,
    totalPartialCredits: 0,
    totalMultiMeaningRounds: 0,
    totalMultiMeaningPerfect: 0,
    avgResponseMs: 0,
    recoveryAfterMissCount: 0,
    impulsivenessIndex: 0.15,
    deliberationIndex: 0.4,
    hintRelianceIndex: 0.2,
    recoveryGritIndex: 0.65,
    dominantStyle: 'fresh_observer',
    updatedAt: 0,
  };
}

export function normalizeBehaviorProfile(
  raw?: Partial<AiriUserBehaviorProfile> | null
): AiriUserBehaviorProfile {
  const base = createDefaultBehaviorProfile();
  if (!raw || typeof raw !== 'object') return base;
  const clamp01 = (v: unknown, fb: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fb;
  const nonNeg = (v: unknown, fb = 0) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.round(v)) : fb;

  const validStyles: ReadonlySet<string> = new Set([
    'fresh_observer',
    'calm_precision',
    'impulsive_sprinter',
    'careful_analyst',
    'persistent_climber',
  ]);
  const dominantStyle =
    typeof raw.dominantStyle === 'string' && validStyles.has(raw.dominantStyle)
      ? (raw.dominantStyle as AiriLearnerStyle)
      : base.dominantStyle;

  return {
    totalCardsAnswered: nonNeg(raw.totalCardsAnswered),
    totalCorrectFirstTry: nonNeg(raw.totalCorrectFirstTry),
    totalWrongClicks: nonNeg(raw.totalWrongClicks),
    totalSkips: nonNeg(raw.totalSkips),
    totalPartialCredits: nonNeg(raw.totalPartialCredits),
    totalMultiMeaningRounds: nonNeg(raw.totalMultiMeaningRounds),
    totalMultiMeaningPerfect: nonNeg(raw.totalMultiMeaningPerfect),
    avgResponseMs: nonNeg(raw.avgResponseMs),
    recoveryAfterMissCount: nonNeg(raw.recoveryAfterMissCount),
    impulsivenessIndex: clamp01(raw.impulsivenessIndex, base.impulsivenessIndex),
    deliberationIndex: clamp01(raw.deliberationIndex, base.deliberationIndex),
    hintRelianceIndex: clamp01(raw.hintRelianceIndex, base.hintRelianceIndex),
    recoveryGritIndex: clamp01(raw.recoveryGritIndex, base.recoveryGritIndex),
    dominantStyle,
    updatedAt: nonNeg(raw.updatedAt),
  };
}

export function classifyLearnerStyle(profile: AiriUserBehaviorProfile): AiriLearnerStyle {
  if (profile.totalCardsAnswered < 4) return 'fresh_observer';
  const firstTryRate =
    profile.totalCardsAnswered > 0
      ? profile.totalCorrectFirstTry / profile.totalCardsAnswered
      : 0;
  if (profile.impulsivenessIndex >= 0.42) return 'impulsive_sprinter';
  if (firstTryRate >= 0.78 && profile.impulsivenessIndex < 0.3) return 'calm_precision';
  if (profile.deliberationIndex >= 0.58 || profile.hintRelianceIndex >= 0.45) {
    return 'careful_analyst';
  }
  return 'persistent_climber';
}

export function updateBehaviorProfileFromCard(
  prevRaw: AiriUserBehaviorProfile | undefined,
  obs: {
    elapsedMs: number;
    wrongClicks: number;
    hintsUsed: number;
    fastSlipOccurred: boolean;
    lost: boolean;
    skipped: boolean;
    partialCredit: boolean;
    isMultiMeaning: boolean;
    nowMs?: number;
  }
): AiriUserBehaviorProfile {
  const prev = normalizeBehaviorProfile(prevRaw);
  const now = obs.nowMs ?? Date.now();
  const n = prev.totalCardsAnswered + 1;
  const clampedMs = Math.max(400, Math.min(45000, Math.round(obs.elapsedMs || 4000)));
  const avgResponseMs =
    prev.avgResponseMs <= 0
      ? clampedMs
      : Math.round(prev.avgResponseMs * 0.8 + clampedMs * 0.2);

  const firstTryClean = !obs.lost && !obs.skipped && !obs.partialCredit && obs.wrongClicks === 0;
  const recovered = !obs.lost && !obs.skipped && obs.wrongClicks > 0;

  const alpha = 0.22;
  const impulseSignal = obs.fastSlipOccurred
    ? 1
    : obs.wrongClicks > 0 && clampedMs < 2400
      ? 0.75
      : 0;
  const deliberationSignal = clampedMs >= 6500 ? 1 : clampedMs >= 4200 ? 0.55 : 0.15;
  const hintSignal = obs.hintsUsed > 0 ? Math.min(1, 0.55 + obs.hintsUsed * 0.15) : 0;

  let recoveryGritIndex = prev.recoveryGritIndex;
  if (obs.wrongClicks > 0 || obs.skipped || obs.lost) {
    const gritObs = recovered ? 1 : obs.partialCredit ? 0.65 : 0;
    recoveryGritIndex = Number((prev.recoveryGritIndex * 0.75 + gritObs * 0.25).toFixed(3));
  }

  const next: AiriUserBehaviorProfile = {
    totalCardsAnswered: n,
    totalCorrectFirstTry: prev.totalCorrectFirstTry + (firstTryClean ? 1 : 0),
    totalWrongClicks: prev.totalWrongClicks + Math.max(0, obs.wrongClicks),
    totalSkips: prev.totalSkips + (obs.skipped ? 1 : 0),
    totalPartialCredits: prev.totalPartialCredits + (obs.partialCredit ? 1 : 0),
    totalMultiMeaningRounds: prev.totalMultiMeaningRounds + (obs.isMultiMeaning ? 1 : 0),
    totalMultiMeaningPerfect:
      prev.totalMultiMeaningPerfect + (obs.isMultiMeaning && firstTryClean ? 1 : 0),
    avgResponseMs,
    recoveryAfterMissCount: prev.recoveryAfterMissCount + (recovered ? 1 : 0),
    impulsivenessIndex: Number(
      (prev.impulsivenessIndex * (1 - alpha) + impulseSignal * alpha).toFixed(3)
    ),
    deliberationIndex: Number(
      (prev.deliberationIndex * (1 - alpha) + deliberationSignal * alpha).toFixed(3)
    ),
    hintRelianceIndex: Number(
      (prev.hintRelianceIndex * (1 - alpha) + hintSignal * alpha).toFixed(3)
    ),
    recoveryGritIndex,
    dominantStyle: 'fresh_observer',
    updatedAt: now,
  };
  next.dominantStyle = classifyLearnerStyle(next);
  return next;
}

export function formatRelativeRecency(timestamp: number, nowMs = Date.now()): string {
  if (!timestamp || timestamp <= 0) return 'earlier';
  const diffMs = Math.max(0, nowMs - timestamp);
  const mins = Math.floor(diffMs / 60000);
  if (mins < 8) return 'just minutes ago';
  if (mins < 60) return `${mins} minutes ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 20) return 'earlier today';
  const days = Math.floor(hours / 24);
  if (days <= 1) return 'yesterday';
  if (days <= 6) return `${days} days ago`;
  return `${days} days back`;
}

/**
 * Resolves exact past encounters with the other companions (Kuroha, Shiori, Hina)
 * from live Mode 2 word memory, KanjiProgress heroine records, and Mode 2 story cards.
 */
export function resolveSharedCastEncounters(
  kanji: KanjiEntry,
  progress: KanjiProgress | undefined,
  mode2WordMemory?: Record<string, Mode2WordMemory>
): SharedCastEncounter[] {
  const byHeroine = new Map<HeroineId, SharedCastEncounter>();

  const ensureEntry = (id: HeroineId, practisedOnly: boolean): SharedCastEncounter => {
    const existing = byHeroine.get(id);
    if (existing) return existing;
    const meta = SHARED_CAST_COMPANIONS[id];
    const created: SharedCastEncounter = {
      heroineId: id,
      heroineName: meta.name,
      heroineJp: meta.jpName,
      words: [],
      practicedViaProgressOnly: practisedOnly,
      lastSeenAt: 0,
      overallClean: true,
    };
    byHeroine.set(id, created);
    return created;
  };

  // 1. Live Mode 2 word memory (most detailed ground truth!)
  if (mode2WordMemory) {
    for (const mem of Object.values(mode2WordMemory)) {
      if (!mem || !mem.word) continue;
      if (mem.targetChar !== kanji.char && !mem.word.includes(kanji.char)) continue;
      if (mem.attempts <= 0 && mem.correctCount <= 0) continue;
      const hId = mem.characterId;
      if (hId !== 'kuroha' && hId !== 'shiori' && hId !== 'hina') continue;
      const entry = ensureEntry(hId, false);
      entry.practicedViaProgressOnly = false;
      entry.words.push({
        word: mem.word,
        reading: mem.reading,
        meaning: mem.meaning,
        correctCount: mem.correctCount,
        wrongCount: mem.wrongCount,
        cleanSolves: mem.cleanSolves,
        lastPlayedAt: mem.lastPlayedAt,
      });
      if (mem.lastPlayedAt > entry.lastSeenAt) {
        entry.lastSeenAt = mem.lastPlayedAt;
      }
      if (mem.wrongCount > mem.correctCount) {
        entry.overallClean = false;
      }
    }
  }

  // 2. KanjiProgress.mode2HeroinesPracticed (catches Mode 2 sessions even before v4 word memory)
  const practicedHeroines = progress?.mode2HeroinesPracticed ?? [];
  for (const rawId of practicedHeroines) {
    const id = rawId.toLowerCase().trim() as HeroineId;
    if (id !== 'kuroha' && id !== 'shiori' && id !== 'hina') continue;
    const entry = ensureEntry(id, true);
    if (entry.words.length === 0) {
      // Check if a curated Beta Mode 2 card connects this heroine to this kanji
      const matchingCard = BETA_MODE2_CARDS.find(
        (c) =>
          c.targetChar === kanji.char &&
          c.speakerName.toLowerCase().includes(SHARED_CAST_COMPANIONS[id].name.toLowerCase())
      );
      if (matchingCard) {
        entry.words.push({
          word: matchingCard.featuredWord,
          reading: matchingCard.featuredWordReading,
          meaning: kanji.meaning,
          correctCount: Math.max(1, progress?.mode2Correct ?? 1),
          wrongCount: progress?.mode2WrongAttempts ?? 0,
          cleanSolves: progress?.mode2HintlessFirstSolves ?? 0,
          lastPlayedAt: progress?.lastSeenAt ?? 0,
        });
        entry.practicedViaProgressOnly = false;
      }
    }
    if (!entry.lastSeenAt && progress?.lastSeenAt) {
      entry.lastSeenAt = progress.lastSeenAt;
    }
  }

  const list = Array.from(byHeroine.values());
  for (const item of list) {
    item.words.sort((a, b) => b.lastPlayedAt - a.lastPlayedAt || b.cleanSolves - a.cleanSolves);
  }
  list.sort((a, b) => b.lastSeenAt - a.lastSeenAt || b.words.length - a.words.length);
  return list;
}

/**
 * Resolves full cross-session encounter memory for one kanji.
 */
export function resolveKanjiEncounterMemory(
  kanji: KanjiEntry,
  progress: KanjiProgress | undefined,
  airiMemory: AiriMemoryProfile | undefined,
  mode2WordMemory?: Record<string, Mode2WordMemory>,
  recentSessions?: SessionRecord[],
  nowMs = Date.now()
): KanjiEncounterMemory {
  const sharedCastEncounters = resolveSharedCastEncounters(kanji, progress, mode2WordMemory);
  const storedRecord = airiMemory?.kanjiEncounters?.[kanji.char];

  const mode1SeenCount = progress?.seenCount ?? 0;
  const mode1CorrectCount = progress?.correctCount ?? 0;
  const mode1MissCount = (progress?.wrongCount ?? 0) + (progress?.mode1LossCount ?? 0);
  const mode1SkipCount = (progress?.skipCount ?? 0) + (progress?.mode1GiveUpCount ?? 0);

  const latestTimestamps = [
    progress?.lastSeenAt ?? 0,
    storedRecord?.lastSeenAt ?? 0,
    ...sharedCastEncounters.map((s) => s.lastSeenAt),
  ].filter((t) => t > 0);
  const lastSeenAt = latestTimestamps.length > 0 ? Math.max(...latestTimestamps) : 0;
  const daysSinceLastSeen =
    lastSeenAt > 0 ? Math.floor(Math.max(0, nowMs - lastSeenAt) / 86400000) : null;

  const pastConfusions = (airiMemory?.recurringConfusions ?? [])
    .filter((c) => c.char === kanji.char)
    .map((c) => ({ confusedWith: c.confusedWith, count: c.count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);

  const appearedInRecentSession = Boolean(
    recentSessions?.slice(0, 3).some((s) => s.kanjiHighlights?.some((h) => h.char === kanji.char))
  );

  const hasAnyHistory =
    mode1SeenCount > 0 ||
    (progress?.mode2Attempts ?? 0) > 0 ||
    sharedCastEncounters.length > 0 ||
    Boolean(storedRecord);

  return {
    hasAnyHistory,
    mode1SeenCount,
    mode1CorrectCount,
    mode1MissCount,
    mode1SkipCount,
    lastSeenAt,
    daysSinceLastSeen,
    lastOutcome: storedRecord?.lastOutcome ?? null,
    lastMode: storedRecord?.lastMode ?? null,
    sharedCastEncounters,
    topSharedCast: sharedCastEncounters[0] ?? null,
    pastConfusions,
    appearedInRecentSession,
  };
}

/**
 * Predicts learner readiness, struggle probability, and optimal coaching strategy
 * for a given kanji using Viterbi HMM, FSRS retrievability, encounter history,
 * visual twins, and the evolving user behavior profile.
 */
export function predictKanjiReadiness(params: {
  kanji: KanjiEntry;
  progress: KanjiProgress | undefined;
  encounter: KanjiEncounterMemory;
  behavior: AiriUserBehaviorProfile;
  targetCount: number;
  nowMs?: number;
}): KanjiReadinessPrediction {
  const { kanji, progress, encounter, behavior, targetCount } = params;
  const now = params.nowMs ?? Date.now();
  const isHardKanji = kanji.jlpt === 'N1' || kanji.jlpt === 'N2' || kanji.stage >= 3;
  const diag = evaluateMode1KanjiPsychometrics(progress, now);
  const viterbi = evaluateLiveKanjiAura2(kanji.char, progress, now).viterbi;

  const topConfusionTwins = getVisualTwins(kanji.char)
    .map((c) => getKanjiByChar(c))
    .filter((e): e is KanjiEntry => Boolean(e))
    .slice(0, 3);

  // Unseen kanji prediction
  if (!encounter.hasAnyHistory) {
    const baseProb = isHardKanji ? 0.68 : 0.38;
    const adjusted = Math.min(
      0.92,
      baseProb + (targetCount > 1 ? 0.12 : 0) + behavior.impulsivenessIndex * 0.12
    );
    return {
      predictedOutcome: isHardKanji ? 'unseen_stretch' : 'unseen_accessible',
      struggleProbability: Number(adjusted.toFixed(2)),
      familiarityScore: 0,
      topConfusionTwins,
      recommendedStrategy: isHardKanji
        ? 'deep_scaffold'
        : targetCount > 1
          ? 'multi_meaning_map'
          : behavior.impulsivenessIndex >= 0.42
            ? 'anti_impulse_guard'
            : 'quiet_check',
      summaryReason: isHardKanji
        ? `First contact on a ${kanji.jlpt} frame; concrete imagery first.`
        : 'First encounter with this kanji.',
    };
  }

  const hasConfusionHistory = encounter.pastConfusions.length > 0;
  const isFailing =
    diag.status === 'failing' ||
    viterbi.currentState === 1 ||
    (progress?.mode1ConsecutiveLosses ?? 0) >= 2 ||
    encounter.lastOutcome === 'lost' ||
    encounter.lastOutcome === 'skipped';

  const isDecaying =
    (encounter.daysSinceLastSeen ?? 0) >= 3 && diag.retrievability < 0.78;

  if (isFailing) {
    return {
      predictedOutcome: 'likely_struggle',
      struggleProbability: Number(Math.min(0.95, 0.74 + behavior.impulsivenessIndex * 0.15).toFixed(2)),
      familiarityScore: Number((diag.retrievability * 0.45).toFixed(2)),
      topConfusionTwins,
      recommendedStrategy: 'deep_scaffold',
      summaryReason: 'Prior misses logged on this kanji; patient meaning grounding needed.',
    };
  }

  if (hasConfusionHistory) {
    return {
      predictedOutcome: 'confusion_risk',
      struggleProbability: 0.64,
      familiarityScore: Number((diag.retrievability * 0.65).toFixed(2)),
      topConfusionTwins,
      recommendedStrategy: 'memory_bridge',
      summaryReason: `Previously confused with "${encounter.pastConfusions[0].confusedWith}".`,
    };
  }

  if (encounter.topSharedCast && encounter.mode1SeenCount === 0) {
    return {
      predictedOutcome: 'unseen_accessible',
      struggleProbability: 0.36,
      familiarityScore: 0.45,
      topConfusionTwins,
      recommendedStrategy: 'shared_cast_link',
      summaryReason: `Already encountered with ${encounter.topSharedCast.heroineName} in Mode 2.`,
    };
  }

  if (isDecaying) {
    return {
      predictedOutcome: 'decay_risk',
      struggleProbability: Number(Math.max(0.35, 1 - diag.retrievability).toFixed(2)),
      familiarityScore: Number(diag.retrievability.toFixed(2)),
      topConfusionTwins,
      recommendedStrategy: 'memory_bridge',
      summaryReason: `${encounter.daysSinceLastSeen} days since last review; retrieval trace has cooled.`,
    };
  }

  const familiarityScore = Number(
    Math.min(1, diag.retrievability * 0.6 + Math.min(1, encounter.mode1CorrectCount / 5) * 0.4).toFixed(2)
  );
  return {
    predictedOutcome: 'likely_known',
    struggleProbability: Number(
      Math.max(0.08, (1 - familiarityScore) * 0.6 + (targetCount > 1 ? 0.14 : 0)).toFixed(2)
    ),
    familiarityScore,
    topConfusionTwins,
    recommendedStrategy:
      targetCount > 1
        ? 'multi_meaning_map'
        : behavior.impulsivenessIndex >= 0.42
          ? 'anti_impulse_guard'
          : 'quiet_check',
    summaryReason: 'Stable recall profile; verify nuance cleanly.',
  };
}
