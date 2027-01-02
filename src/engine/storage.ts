import {
  AiriChatTurnRecordV1,
  AiriConfusionRecord,
  AiriConversationAssessmentSummaryV1,
  AiriConversationReportV1,
  AiriDebriefSnapshot,
  AiriKanjiEncounterRecord,
  AiriMemoryProfile,
  AiriOutfitId,
  AiriSessionKanjiHighlight,
  AiriTurnAssessmentV1,
  GameMode,
  KanaItemProgress,
  KanaProgressStateV1,
  KanjiProgress,
  Mode1ActiveRecallTarget,
  Mode1TargetHistoryEntry,
  Mode2AttemptSnapshot,
  Mode2WordMemory,
  PlayerSaveData,
  RescueClueType,
  RescueGenre,
  SavedAiriNote,
  SessionRecord,
  StageNumber,
} from '../types/kanji';
import { KANA_REPEAT_WINDOW_MS, recordKanaRoundOutcome } from './mode1KanaEngine';
import { kanaUri } from './skillUriRegistry';
import { KANJI_BY_CHAR } from '../data/kanjiCatalog';
import {
  classifyRescueConfusionKind,
  normalizeRescueHistoryMap,
  updateRescueItemHistory,
} from './specializedSmartEngine';
import {
  normalizeRescueSentenceCollection,
} from './rescueCollectionEngine';
import type { ConstituentKanjiReading, RescueBlitzFormat } from '../types/rescueWorkshop';
import {
  createDefaultBehaviorProfile,
  normalizeBehaviorProfile,
  normalizeLivingMemorySummary,
  updateBehaviorProfileFromCard,
} from './airi/airiMemoryProfile';
import { getActiveAuraConfig } from './auraConfig';
import { MODE2_BALANCE_CONFIG } from './balanceConfig';
import {
  computeMode2MasteryXp,
  computeMode3MasteryXp,
  computeNextDailyStreak,
  computeRebalancedMode2Xp,
  computeSpecializedMasteryXp,
  getLocalDateKey,
} from './masteryXp';
import { applyRankXpBonus } from './masteryRanks';
import { newCareer, observe, restoreCareer } from './masteryCareer';
import {
  computeMode2AdaptiveProfile,
  computeMode2PromotionStatus,
  validateMode2PromotionSubmission,
} from './mode2AdaptiveEngine';
import {
  evaluateMode25RoundPerformance,
  evaluateMode2RoundPerformance,
  MODE2_PSYCHOMETRIC_CONFIG,
  updateKanjiPsychometrics,
} from './mode2Psychometrics';
import { updateMode1KanjiPsychometrics } from './mode1SmartEngine';
import { recordClock } from './retrieval';
import { resolveEvidenceQualityWeight } from './lumenStakesEngine';
import {
  buildKanjiAssociationTargets,
  computeTypingParMs,
  normKana,
  normMeaning,
} from './mode1ActiveRecall';
import { restoreFieldArchive } from './fieldArchiveEngine';
import { restoreLiving } from './livingJapanese';
import { decodeKanjiViterbi, type CognitiveObservation } from './viterbiCognitiveEngine';
import {
  CURRENT_SAVE_VERSION,
  MIN_COMPATIBLE_READER_VERSION,
  type ProfileProtectionReason,
} from '../types/lifelongProfile';
import {
  attachLedgerDrafts,
  attachOverflowAiriNotes,
  backfillLedgerFromLegacySaveV5,
  createEmptyLedgerState,
  createInitialProfileMeta,
  getAttachedOverflowAiriNotes,
  normalizeLedgerState,
  normalizeProfileMeta,
  partitionHotAndOverflowAiriNotes,
} from './learningLedger';
import { computeEngagedActiveMs } from './hlcClock';
import { fsrsRetrievability } from './fsrs45';
import { areVisualTwinKanji, kanjiUri, readingUri, wordUri } from './skillUriRegistry';
import { classifyRescueAttempt } from './rescueAttempt';
import {
  ensureBootstrappedAura3,
  normalizeAura3Evidence,
  recordAura3ForgeEvidence,
  recordAura3FudeEvidence,
  recordAura3KiwamiEvidence,
  recordAura3Mode1Evidence,
  recordAura3RescueEvidence,
  syncAura3PeakTiers,
} from './aura3Evidence';
import { evaluateLiveKanjiAura3 } from './aura2Engine';
import type { KanjiAura3EvidenceV1 } from '../types/aura3';

function getAura3Base(
  char: string,
  progress: KanjiProgress | undefined,
  nowMs: number
): KanjiAura3EvidenceV1 {
  // Never re-run legacy backfill over an already-initialized live Aura 3.0 record!
  if (progress?.aura3) {
    return normalizeAura3Evidence(progress.aura3);
  }
  return ensureBootstrappedAura3(char, progress, nowMs);
}

function finalizeAura3(
  char: string,
  progress: KanjiProgress,
  nextEvidence: KanjiAura3EvidenceV1,
  nowMs: number
): KanjiAura3EvidenceV1 {
  const tempProg: KanjiProgress = { ...progress, aura3: nextEvidence };
  const evaluated = evaluateLiveKanjiAura3(char, tempProg, nowMs);
  return syncAura3PeakTiers(nextEvidence, evaluated.tiers, nowMs);
}

/** Losslessly strips default zero/empty/false/schema leaves from aura3 for compact localStorage packing. */
function compactAura3(val: unknown): unknown {
  if (val === null || val === undefined || val === 0 || val === '' || val === false) {
    return undefined;
  }
  if (Array.isArray(val)) {
    return val.length > 0 ? val : undefined;
  }
  if (typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (k === 'schema') continue;
      const cv = compactAura3(v);
      if (cv !== undefined) out[k] = cv;
    }
    return Object.keys(out).length > 0 ? out : undefined;
  }
  return val;
}

export const STORAGE_KEY = 'kurogane_kanji_save_v1';
const MAX_VITERBI_HISTORY = 32;

const KNOWN_SAVE_KEYS = new Set<string>([
  'version',
  'minCompatibleReaderVersion',
  'profileMeta',
  'ledger',
  'rituals',
  'waymarks',
  'observatory',
  'unknownExtensions',
  'living',
  'fieldArchive',
  'lumenWallet',
  'kanaProgress',
  'airiConversations',
  'rescueHistory',
  'rescueSentences',
  'career',
  'progress',
  'packedProgress',
  'sessions',
  'totalSessionsCompleted',
  'lastPlayedStage',
  'totalXp',
  'dailyStreak',
  'lastActiveDate',
  'discoveredWordIds',
  'roundCounter',
  'mode2WordMemory',
  'airiMemory',
  'crucibleBadges',
  'survivalRuns',
  'survivalClears',
  'savedAiriNotes',
]);

const KNOWN_KANJI_PROGRESS_KEYS = new Set<string>([
  'char',
  'seenCount',
  'correctCount',
  'wrongCount',
  'skipCount',
  'hintUsedCount',
  'totalScore',
  'bestScore',
  'recentScores',
  'streak',
  'lastSeenAt',
  'mode2Attempts',
  'mode2Correct',
  'mode2TotalScore',
  'mode2BestScore',
  'solvedSentenceIds',
  'mode3Attempts',
  'mode3BestScore',
  'mastered',
  'masteredAt',
  'consecutiveFailures',
  'historicalStrugglePeak',
  'specializedCompletions',
  'fastSolveCount',
  'noAidCleanCount',
  'lastStruggleClearedAt',
  'kanjiXp',
  'masteredMeanings',
  'typedReadings',
  'typedWordIds',
  'forgeTriggerCount',
  'forgePerfectEntries',
  'lastForgeRound',
  'lastForgeAt',
  'sameDayRepeatCount',
  'sameDayRepeatDate',
  'mode2AdaptiveTier',
  'mode2RecentHistory',
  'mode2MasteryStage',
  'mode2StageXp',
  'mode2PromotionUnlocked',
  'mode2LastPromotionAt',
  'mode2LossCount',
  'mode2GiveUpCount',
  'mode2ConsecutiveLosses',
  'mode2FirstTryCorrect',
  'mode2BetaAlpha',
  'mode2BetaBeta',
  'mode2EwmaMisses',
  'mode2EwmaPaceRatio',
  'retrievalV1',
  'mode2FsrsStabilityDays',
  'mode2FsrsDifficulty',
  'mode2LastLossAt',
  'mode1LossCount',
  'mode1GiveUpCount',
  'mode1ConsecutiveLosses',
  'mode1FirstTryCorrect',
  'mode1BetaAlpha',
  'mode1BetaBeta',
  'mode1EwmaMisses',
  'mode1EwmaPaceRatio',
  'mode1FsrsStabilityDays',
  'mode1FsrsDifficulty',
  'mode1LastLossAt',
  'viterbiHistory',
  'missedMeanings',
  'masteredReadings',
  'missedReadings',
  'masteredHiraganaWords',
  'readingSeenCount',
  'readingCorrectCount',
  'readingWrongCount',
  'writingSeenCount',
  'writingDrillReps',
  'writingCleanSolves',
  'writingBlindSolves',
  'writingBlindExamAttempts',
  'writingBlindExamPasses',
  'writingBlindFlawlessPasses',
  'writingBlindMeaningPasses',
  'writingBlindKanaPasses',
  'writingBlindBestAccuracy',
  'writingBestAccuracy',
  'writingMistakeCount',
  'writingLastAt',
  'livingRoutesCompleted',
  'livingImmersionReads',
  'livingVocabIndependent',
  'targetHistory',
  'aura3',
  'lastExposedByFacet',
  'unknownExtensions',
]);

export function createEmptyKanaProgressState(): KanaProgressStateV1 {
  return {
    schema: 1,
    hiragana: {},
    katakana: {},
    sentencesCompleted: 0,
    sessionsCompleted: 0,
    lastPracticedAt: 0,
  };
}

export function normalizeKanaProgressState(
  raw?: Partial<KanaProgressStateV1> | null
): KanaProgressStateV1 {
  if (!raw || typeof raw !== 'object') return createEmptyKanaProgressState();
  const normBucket = (
    src: Record<string, KanaItemProgress> | undefined,
    script: 'hiragana' | 'katakana'
  ): Record<string, KanaItemProgress> => {
    const out: Record<string, KanaItemProgress> = {};
    if (!src || typeof src !== 'object') return out;
    for (const [sym, item] of Object.entries(src)) {
      if (!item || typeof item !== 'object' || !sym) continue;
      const confusedWith: Record<string, number> = {};
      if (item.confusedWith && typeof item.confusedWith === 'object') {
        for (const [k, v] of Object.entries(item.confusedWith)) {
          if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
            confusedWith[k] = Math.floor(v);
          }
        }
      }
      out[sym] = {
        symbol: typeof item.symbol === 'string' && item.symbol ? item.symbol : sym,
        script,
        seenCount: Math.max(0, Math.floor(Number(item.seenCount) || 0)),
        correctCount: Math.max(0, Math.floor(Number(item.correctCount) || 0)),
        wrongCount: Math.max(0, Math.floor(Number(item.wrongCount) || 0)),
        cleanCount: Math.max(0, Math.floor(Number(item.cleanCount) || 0)),
        typedCleanCount: Math.max(0, Math.floor(Number(item.typedCleanCount) || 0)),
        streak: Math.max(0, Math.floor(Number(item.streak) || 0)),
        lastSeenAt: typeof item.lastSeenAt === 'number' && Number.isFinite(item.lastSeenAt) ? item.lastSeenAt : 0,
        ...(typeof item.lastCleanAt === 'number' && Number.isFinite(item.lastCleanAt) && item.lastCleanAt > 0
          ? { lastCleanAt: item.lastCleanAt }
          : {}),
        ...(Object.keys(confusedWith).length > 0 ? { confusedWith } : {}),
      };
    }
    return out;
  };
  const solvedSentenceIds = Array.isArray(raw.solvedSentenceIds)
    ? Array.from(
        new Set(
          raw.solvedSentenceIds.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        )
      )
    : [];
  const recentAttemptIds = Array.isArray(raw.recentAttemptIds)
    ? Array.from(
        new Set(
          raw.recentAttemptIds.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        )
      ).slice(-120)
    : [];
  return {
    schema: 1,
    hiragana: normBucket(raw.hiragana, 'hiragana'),
    katakana: normBucket(raw.katakana, 'katakana'),
    sentencesCompleted: Math.max(0, Math.floor(Number(raw.sentencesCompleted) || 0)),
    sessionsCompleted: Math.max(0, Math.floor(Number(raw.sessionsCompleted) || 0)),
    lastPracticedAt:
      typeof raw.lastPracticedAt === 'number' && Number.isFinite(raw.lastPracticedAt)
        ? raw.lastPracticedAt
        : 0,
    ...(solvedSentenceIds.length ? { solvedSentenceIds } : {}),
    ...(recentAttemptIds.length ? { recentAttemptIds } : {}),
  };
}

const VALID_AIRI_CONTRIBUTION_CATEGORIES: ReadonlySet<string> = new Set([
  'meaningful_independent',
  'assisted',
  'partial_learning',
  'no_demonstrated_skill',
]);

const VALID_AIRI_DEMONSTRATED_LEVELS: ReadonlySet<string> = new Set([
  'none',
  'scaffolded',
  'basic_production',
  'sustained_transfer',
]);

function normalizeAiriTurnAssessment(raw: unknown): AiriTurnAssessmentV1 | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<AiriTurnAssessmentV1>;
  if (
    typeof obj.turnId !== 'string' ||
    !obj.turnId.trim() ||
    typeof obj.quotedUserText !== 'string' ||
    !VALID_AIRI_CONTRIBUTION_CATEGORIES.has(String(obj.category))
  ) {
    return null;
  }
  return {
    turnId: obj.turnId.trim(),
    quotedUserText: obj.quotedUserText,
    category: obj.category as AiriTurnAssessmentV1['category'],
    meaningful: Boolean(obj.meaningful),
    contextuallyAppropriate: Boolean(obj.contextuallyAppropriate),
    assisted: Boolean(obj.assisted),
    ...(typeof obj.demonstratesTransfer === 'boolean'
      ? { demonstratesTransfer: obj.demonstratesTransfer }
      : {}),
    reasonEn: typeof obj.reasonEn === 'string' ? obj.reasonEn : '',
  };
}

function normalizeAiriAssessmentSummary(
  raw: unknown
): AiriConversationAssessmentSummaryV1 | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Partial<AiriConversationAssessmentSummaryV1>;
  const turnAssessments = Array.isArray(obj.turnAssessments)
    ? obj.turnAssessments
        .map(normalizeAiriTurnAssessment)
        .filter((x): x is AiriTurnAssessmentV1 => Boolean(x))
    : [];
  const demonstratedLevel = VALID_AIRI_DEMONSTRATED_LEVELS.has(String(obj.demonstratedLevel))
    ? (obj.demonstratedLevel as AiriConversationAssessmentSummaryV1['demonstratedLevel'])
    : 'none';
  const earnedTier =
    obj.earnedTier === 'E1_SCAFFOLDED' ||
    obj.earnedTier === 'E3_PRODUCTION' ||
    obj.earnedTier === 'E5_FAR_TRANSFER' ||
    obj.earnedTier === 'none'
      ? obj.earnedTier
      : 'none';
  const earnedOutcome =
    obj.earnedOutcome === 'clean' ||
    obj.earnedOutcome === 'assisted' ||
    obj.earnedOutcome === 'recovered' ||
    obj.earnedOutcome === 'none'
      ? obj.earnedOutcome
      : 'none';
  return {
    turnAssessments,
    independentMeaningfulCount: Math.max(0, Math.floor(Number(obj.independentMeaningfulCount) || 0)),
    assistedMeaningfulCount: Math.max(0, Math.floor(Number(obj.assistedMeaningfulCount) || 0)),
    partialLearningCount: Math.max(0, Math.floor(Number(obj.partialLearningCount) || 0)),
    noSkillCount: Math.max(0, Math.floor(Number(obj.noSkillCount) || 0)),
    demonstratedLevel,
    earnedTier,
    earnedOutcome,
    earnedXp: Math.max(0, Math.floor(Number(obj.earnedXp) || 0)),
  };
}

export function normalizeAiriConversations(
  raw?: unknown
): AiriConversationReportV1[] {
  if (!Array.isArray(raw)) return [];
  const valid: AiriConversationReportV1[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<AiriConversationReportV1>;
    if (typeof rec.id !== 'string' || !rec.id || typeof rec.overallSummaryEn !== 'string') continue;
    valid.push({
      id: rec.id,
      createdAt: typeof rec.createdAt === 'number' && Number.isFinite(rec.createdAt) ? rec.createdAt : Date.now(),
      mode: rec.mode === 'goal' ? 'goal' : 'free',
      level: rec.level === 'intermediate' || rec.level === 'natural' ? rec.level : 'beginner',
      ...(typeof rec.goalTitle === 'string' ? { goalTitle: rec.goalTitle } : {}),
      ...(typeof rec.goalDescription === 'string' ? { goalDescription: rec.goalDescription } : {}),
      ...(rec.goalStatus ? { goalStatus: rec.goalStatus } : {}),
      ...(typeof rec.goalSummaryEn === 'string' ? { goalSummaryEn: rec.goalSummaryEn } : {}),
      ...(rec.analysisStatus === 'completed' ||
      rec.analysisStatus === 'unavailable' ||
      rec.analysisStatus === 'empty'
        ? { analysisStatus: rec.analysisStatus }
        : {}),
      ...(typeof rec.analysisError === 'string' ? { analysisError: rec.analysisError } : {}),
      userTurnCount: Math.max(0, Math.floor(Number(rec.userTurnCount) || 0)),
      ...(typeof rec.validJapaneseTurnCount === 'number'
        ? { validJapaneseTurnCount: Math.max(0, Math.floor(rec.validJapaneseTurnCount)) }
        : {}),
      ...(typeof rec.assistedTurnsCount === 'number'
        ? { assistedTurnsCount: Math.max(0, Math.floor(rec.assistedTurnsCount)) }
        : {}),
      ...(typeof rec.rewardCommitted === 'boolean' ? { rewardCommitted: rec.rewardCommitted } : {}),
      ...(Array.isArray(rec.turnAssessments)
        ? {
            turnAssessments: rec.turnAssessments
              .map(normalizeAiriTurnAssessment)
              .filter((x): x is AiriTurnAssessmentV1 => Boolean(x)),
          }
        : {}),
      ...(rec.assessmentSummary
        ? { assessmentSummary: normalizeAiriAssessmentSummary(rec.assessmentSummary) }
        : {}),
      totalTurnCount: Math.max(0, Math.floor(Number(rec.totalTurnCount) || 0)),
      provider: rec.provider === 'gemini' ? 'gemini' : 'offline_fallback',
      ...(typeof rec.modelLabel === 'string' ? { modelLabel: rec.modelLabel } : {}),
      overallSummaryEn: rec.overallSummaryEn,
      airiClosingJp: typeof rec.airiClosingJp === 'string' ? rec.airiClosingJp : '',
      airiClosingEn: typeof rec.airiClosingEn === 'string' ? rec.airiClosingEn : '',
      quotedStrengths: Array.isArray(rec.quotedStrengths) ? rec.quotedStrengths : [],
      corrections: Array.isArray(rec.corrections) ? rec.corrections : [],
      naturalAlternatives: Array.isArray(rec.naturalAlternatives) ? rec.naturalAlternatives : [],
      vocabularyObserved: Array.isArray(rec.vocabularyObserved)
        ? rec.vocabularyObserved.filter((v): v is string => typeof v === 'string')
        : [],
      nextFocusEn: typeof rec.nextFocusEn === 'string' ? rec.nextFocusEn : '',
      // Preserve complete session transcripts without silent turn truncation
      transcript: Array.isArray(rec.transcript)
        ? rec.transcript
            .filter(
              (t): t is AiriChatTurnRecordV1 =>
                Boolean(
                  t &&
                    typeof t === 'object' &&
                    typeof (t as { textJp?: unknown }).textJp === 'string'
                )
            )
            .map((t) => {
              const normAssessment = normalizeAiriTurnAssessment(t.turnAssessment);
              return {
                id: typeof t.id === 'string' && t.id ? t.id : `turn_${Date.now()}`,
                role: t.role === 'user' ? 'user' : 'airi',
                textJp: t.textJp,
                ...(typeof t.textEn === 'string' ? { textEn: t.textEn } : {}),
                ts: typeof t.ts === 'number' && Number.isFinite(t.ts) ? t.ts : Date.now(),
                ...(typeof t.assisted === 'boolean' ? { assisted: t.assisted } : {}),
                ...(normAssessment ? { turnAssessment: normAssessment } : {}),
              };
            })
        : [],
    });
  }
  return valid
    .sort((a, b) => (b.createdAt !== a.createdAt ? b.createdAt - a.createdAt : a.id.localeCompare(b.id)))
    .slice(0, 100);
}

function extractUnknownFields(
  obj: Record<string, unknown>,
  knownKeys: ReadonlySet<string>,
  existingBag?: Record<string, unknown>
): Record<string, unknown> | undefined {
  const bag: Record<string, unknown> = existingBag && typeof existingBag === 'object' ? { ...existingBag } : {};
  let hasAny = Object.keys(bag).length > 0;
  for (const [k, v] of Object.entries(obj)) {
    if (!knownKeys.has(k) && v !== undefined) {
      bag[k] = v;
      hasAny = true;
    }
  }
  return hasAny ? bag : undefined;
}

function appendViterbiObs(
  prev: KanjiProgress,
  obs: CognitiveObservation
): NonNullable<KanjiProgress['viterbiHistory']> {
  const existing = Array.isArray(prev.viterbiHistory) ? prev.viterbiHistory : [];
  const compact: CognitiveObservation = {
    timestamp: obs.timestamp,
    mode: obs.mode,
    correct: obs.correct,
    wrongAttempts: obs.wrongAttempts,
    lost: obs.lost,
    ...(obs.gaveUp ? { gaveUp: true } : {}),
    usedHint: obs.usedHint,
    paceRatio: Number(Math.max(0.2, Math.min(4.0, obs.paceRatio || 1.0)).toFixed(2)),
    choiceCount: obs.choiceCount,
    ...(obs.isHardCrucible ? { isHardCrucible: true } : {}),
    ...(typeof obs.stabilityDaysSnapshot === 'number'
      ? { stabilityDaysSnapshot: Number(obs.stabilityDaysSnapshot.toFixed(2)) }
      : {}),
  };
  if (existing.length < MAX_VITERBI_HISTORY) return [...existing, compact];
  const { checkpoint } = decodeKanjiViterbi([existing[0]], { nowMs: existing[0].timestamp });
  return [{ ...existing[1], boundary: checkpoint }, ...existing.slice(2), compact];
}

const VALID_AIRI_OUTFITS: ReadonlySet<string> = new Set([
  'tactical_operator',
  'casual_tech',
  'white_dress',
  'cyber_academy',
  'midnight_lounge',
  'shrine_cyber',
  'stargazer_coat',
]);

export function createDefaultAiriMemory(): AiriMemoryProfile {
  return {
    preferredOutfit: 'tactical_operator',
    totalHintsGiven: 0,
    totalFastSlips: 0,
    totalHesitations: 0,
    lateNightSessions: 0,
    bestCleanStreak: 0,
    recentPhrases: [],
    recurringConfusions: [],
    lastGreetingAt: 0,
    behaviorProfile: createDefaultBehaviorProfile(),
    kanjiEncounters: {},
  };
}

export function normalizeAiriMemory(
  raw?: Partial<AiriMemoryProfile> | null
): AiriMemoryProfile {
  const base = createDefaultAiriMemory();
  if (!raw || typeof raw !== 'object') return base;
  const preferredOutfit =
    typeof raw.preferredOutfit === 'string' && VALID_AIRI_OUTFITS.has(raw.preferredOutfit)
      ? (raw.preferredOutfit as AiriOutfitId)
      : base.preferredOutfit;
  const recentPhrases = Array.isArray(raw.recentPhrases)
    ? raw.recentPhrases.filter((p): p is string => typeof p === 'string').slice(-16)
    : [];
  const recurringConfusions = Array.isArray(raw.recurringConfusions)
    ? raw.recurringConfusions
        .filter(
          (c) =>
            c &&
            typeof c === 'object' &&
            typeof c.char === 'string' &&
            typeof c.confusedWith === 'string'
        )
        .map((c) => ({
          char: c.char,
          confusedWith: c.confusedWith,
          count: typeof c.count === 'number' && c.count > 0 ? c.count : 1,
          lastAt: typeof c.lastAt === 'number' ? c.lastAt : 0,
        }))
        .slice(0, 24)
    : [];

  const kanjiEncounters: Record<string, AiriKanjiEncounterRecord> = {};
  if (raw.kanjiEncounters && typeof raw.kanjiEncounters === 'object') {
    for (const [ch, rec] of Object.entries(raw.kanjiEncounters)) {
      if (!rec || typeof rec !== 'object' || typeof rec.char !== 'string') continue;
      kanjiEncounters[ch] = {
        char: rec.char,
        seenCount: typeof rec.seenCount === 'number' ? Math.max(0, rec.seenCount) : 1,
        lastSeenAt: typeof rec.lastSeenAt === 'number' ? rec.lastSeenAt : 0,
        lastMode: rec.lastMode ?? 'mode1',
        lastOutcome: rec.lastOutcome ?? 'clean',
        ...(rec.lastHeroine ? { lastHeroine: rec.lastHeroine } : {}),
        missCount: typeof rec.missCount === 'number' ? Math.max(0, rec.missCount) : 0,
        skipCount: typeof rec.skipCount === 'number' ? Math.max(0, rec.skipCount) : 0,
      };
    }
  }

  const livingSummary = normalizeLivingMemorySummary(raw.livingSummary);

  return {
    preferredOutfit,
    totalHintsGiven: typeof raw.totalHintsGiven === 'number' ? Math.max(0, raw.totalHintsGiven) : 0,
    totalFastSlips: typeof raw.totalFastSlips === 'number' ? Math.max(0, raw.totalFastSlips) : 0,
    totalHesitations:
      typeof raw.totalHesitations === 'number' ? Math.max(0, raw.totalHesitations) : 0,
    lateNightSessions:
      typeof raw.lateNightSessions === 'number' ? Math.max(0, raw.lateNightSessions) : 0,
    bestCleanStreak: typeof raw.bestCleanStreak === 'number' ? Math.max(0, raw.bestCleanStreak) : 0,
    recentPhrases,
    recurringConfusions,
    lastGreetingAt: typeof raw.lastGreetingAt === 'number' ? raw.lastGreetingAt : 0,
    behaviorProfile: normalizeBehaviorProfile(raw.behaviorProfile),
    kanjiEncounters,
    ...(livingSummary ? { livingSummary } : {}),
  };
}

export function createEmptySaveData(): PlayerSaveData {
  return {
    version: CURRENT_SAVE_VERSION,
    minCompatibleReaderVersion: MIN_COMPATIBLE_READER_VERSION,
    profileMeta: createInitialProfileMeta(),
    ledger: createEmptyLedgerState(),
    career: newCareer(),
    progress: {},
    sessions: [],
    totalSessionsCompleted: 0,
    lastPlayedStage: 1,
    totalXp: 0,
    dailyStreak: 0,
    lastActiveDate: '',
    discoveredWordIds: [],
    roundCounter: 0,
    mode2WordMemory: {},
    airiMemory: createDefaultAiriMemory(),
    crucibleBadges: [],
    survivalRuns: 0,
    survivalClears: 0,
    savedAiriNotes: [],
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
    mode2AcquaintedWords: [],
    mode2MasteredWords: [],
    mode2HeroinesPracticed: [],
    mode2HeroinesImproved: [],
    mode2RegistersSolved: [],
    mode2HintlessFirstSolves: 0,
    mode2RedemptionSolves: 0,
    mode2FastFlowSolves: 0,
    mode25Attempts: 0,
    mode25CleanSolves: 0,
    mode2PillarsMastered: [],
    mode2TotalResponseMs: 0,
    mode2TimedSolves: 0,
    mode2WrongAttempts: 0,
    mode2HintsUsed: 0,
    mode2FailedAfterHintCount: 0,
    mode2ConsecutiveClean: 0,
    mode2ConsecutiveFailures: 0,
    mode2AvgResponseMs: null,
    mode2RecentHistory: [],
    mode2MasteryStage: 0,
    mode2StageXp: 0,
    mode2PromotionReady: false,
    mode2PromotionTestsPassed: 0,
    mode2DynamicAidActive: false,
    mode2SameDayRepeatCount: 0,
    mode2LastRepeatDate: '',
    mode2LossCount: 0,
    mode2GiveUpCount: 0,
    mode2ConsecutiveLosses: 0,
    mode2FirstTryCorrect: 0,
    mode2BetaAlpha: MODE2_PSYCHOMETRIC_CONFIG.priorAlpha,
    mode2BetaBeta: MODE2_PSYCHOMETRIC_CONFIG.priorBeta,
    mode2EwmaMisses: 0,
    mode2EwmaPaceRatio: 1.0,
    mode2FsrsStabilityDays: MODE2_PSYCHOMETRIC_CONFIG.initialStabilityDays,
    mode2FsrsDifficulty: MODE2_PSYCHOMETRIC_CONFIG.initialDifficulty,
    mode2LastLossAt: 0,
    mode1LossCount: 0,
    mode1GiveUpCount: 0,
    mode1ConsecutiveLosses: 0,
    mode1FirstTryCorrect: 0,
    mode1BetaAlpha: MODE2_PSYCHOMETRIC_CONFIG.priorAlpha,
    mode1BetaBeta: MODE2_PSYCHOMETRIC_CONFIG.priorBeta,
    mode1EwmaMisses: 0,
    mode1EwmaPaceRatio: 1.0,
    mode1FsrsStabilityDays: MODE2_PSYCHOMETRIC_CONFIG.initialStabilityDays,
    mode1FsrsDifficulty: MODE2_PSYCHOMETRIC_CONFIG.initialDifficulty,
    mode1LastLossAt: 0,
    viterbiHistory: [],
    missedMeanings: [],
    masteredReadings: [],
    missedReadings: [],
    masteredHiraganaWords: [],
    readingSeenCount: 0,
    readingCorrectCount: 0,
    readingWrongCount: 0,
    writingSeenCount: 0,
    writingDrillReps: 0,
    writingCleanSolves: 0,
    writingBlindSolves: 0,
    writingBlindExamAttempts: 0,
    writingBlindExamPasses: 0,
    writingBlindFlawlessPasses: 0,
    writingBlindMeaningPasses: 0,
    writingBlindKanaPasses: 0,
    writingBlindBestAccuracy: 0,
    writingBestAccuracy: 0,
    writingMistakeCount: 0,
    writingLastAt: 0,
    livingRoutesCompleted: 0,
    livingImmersionReads: 0,
    livingVocabIndependent: 0,
  };
}

/**
 * Safely upgrades any older v1 or v2 localStorage KanjiProgress record to v3
 * without losing a single historical stat.
 */
function sanitizeClocks(raw: Partial<KanjiProgress>): KanjiProgress['retrievalV1'] {
  const clocks: KanjiProgress['retrievalV1'] = {};
  for (const key of ['meaning','reading','context','reverse','listening'] as const) {
    const c = raw.retrievalV1?.[key];
    if (c && Number.isFinite(c.tested) && Number.isFinite(c.seen) && c.seen >= c.tested &&
        c.tested >= 0 && Number.isFinite(c.stability) && c.stability > 0 && c.stability <= 1825) clocks[key] = c;
  }
  if (Object.keys(clocks).length) return clocks;
  // Freeze the legacy Mode 1 timestamp before any later, unrelated exposure.
  if (raw.lastSeenAt && raw.seenCount) clocks.meaning = {
    seen: raw.lastSeenAt, tested: 0, stability: raw.mode1FsrsStabilityDays || 1 };
  // Preserve legacy Mode 2 context timestamp strictly with tested=0 only when mode2Attempts existed
  if (raw.lastSeenAt && raw.mode2Attempts) clocks.context = {
    seen: raw.lastSeenAt, tested: 0, stability: raw.mode2FsrsStabilityDays || 1 };
  return Object.keys(clocks).length ? clocks : undefined;
}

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
    mode2CleanReps: Number.isSafeInteger(raw.mode2CleanReps) && raw.mode2CleanReps! > 0 ? raw.mode2CleanReps : 0,
    retrievalV1: sanitizeClocks(raw),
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
    mode2AcquaintedWords: Array.isArray(raw.mode2AcquaintedWords) ? raw.mode2AcquaintedWords : [],
    mode2MasteredWords: Array.isArray(raw.mode2MasteredWords) ? raw.mode2MasteredWords : [],
    mode2HeroinesPracticed: Array.isArray(raw.mode2HeroinesPracticed) ? raw.mode2HeroinesPracticed : [],
    mode2HeroinesImproved: Array.isArray(raw.mode2HeroinesImproved) ? raw.mode2HeroinesImproved : [],
    mode2RegistersSolved: Array.isArray(raw.mode2RegistersSolved) ? raw.mode2RegistersSolved : [],
    mode2HintlessFirstSolves: typeof raw.mode2HintlessFirstSolves === 'number' ? raw.mode2HintlessFirstSolves : 0,
    mode2RedemptionSolves: typeof raw.mode2RedemptionSolves === 'number' ? raw.mode2RedemptionSolves : 0,
    mode2FastFlowSolves: typeof raw.mode2FastFlowSolves === 'number' ? raw.mode2FastFlowSolves : 0,
    mode25Attempts: typeof raw.mode25Attempts === 'number' ? raw.mode25Attempts : 0,
    mode25CleanSolves: typeof raw.mode25CleanSolves === 'number' ? raw.mode25CleanSolves : 0,
    mode2PillarsMastered: Array.isArray(raw.mode2PillarsMastered) ? raw.mode2PillarsMastered : [],
    mode2TotalResponseMs: typeof raw.mode2TotalResponseMs === 'number' ? raw.mode2TotalResponseMs : 0,
    mode2TimedSolves: typeof raw.mode2TimedSolves === 'number' ? raw.mode2TimedSolves : 0,
    mode2WrongAttempts: typeof raw.mode2WrongAttempts === 'number' ? raw.mode2WrongAttempts : 0,
    mode2HintsUsed: typeof raw.mode2HintsUsed === 'number' ? raw.mode2HintsUsed : 0,
    mode2FailedAfterHintCount:
      typeof raw.mode2FailedAfterHintCount === 'number' ? raw.mode2FailedAfterHintCount : 0,
    mode2ConsecutiveClean:
      typeof raw.mode2ConsecutiveClean === 'number' ? raw.mode2ConsecutiveClean : 0,
    mode2ConsecutiveFailures:
      typeof raw.mode2ConsecutiveFailures === 'number' ? raw.mode2ConsecutiveFailures : 0,
    mode2AvgResponseMs:
      typeof raw.mode2AvgResponseMs === 'number' && raw.mode2AvgResponseMs > 0
        ? raw.mode2AvgResponseMs
        : null,
    mode2RecentHistory: Array.isArray(raw.mode2RecentHistory) ? raw.mode2RecentHistory.slice(-8) : [],
    mode2MasteryStage: typeof raw.mode2MasteryStage === 'number' ? raw.mode2MasteryStage : 0,
    mode2StageXp: typeof raw.mode2StageXp === 'number' ? raw.mode2StageXp : 0,
    mode2PromotionReady: Boolean(raw.mode2PromotionReady),
    mode2PromotionTestsPassed:
      typeof raw.mode2PromotionTestsPassed === 'number' ? raw.mode2PromotionTestsPassed : 0,
    mode2DynamicAidActive: Boolean(raw.mode2DynamicAidActive),
    mode2SameDayRepeatCount:
      typeof raw.mode2SameDayRepeatCount === 'number' ? raw.mode2SameDayRepeatCount : 0,
    mode2LastRepeatDate: typeof raw.mode2LastRepeatDate === 'string' ? raw.mode2LastRepeatDate : '',
    mode2LossCount: typeof raw.mode2LossCount === 'number' ? raw.mode2LossCount : 0,
    mode2GiveUpCount: typeof raw.mode2GiveUpCount === 'number' ? raw.mode2GiveUpCount : 0,
    mode2ConsecutiveLosses:
      typeof raw.mode2ConsecutiveLosses === 'number' ? raw.mode2ConsecutiveLosses : 0,
    mode2FirstTryCorrect:
      typeof raw.mode2FirstTryCorrect === 'number' ? raw.mode2FirstTryCorrect : 0,
    mode2BetaAlpha:
      typeof raw.mode2BetaAlpha === 'number' && raw.mode2BetaAlpha > 0
        ? raw.mode2BetaAlpha
        : MODE2_PSYCHOMETRIC_CONFIG.priorAlpha,
    mode2BetaBeta:
      typeof raw.mode2BetaBeta === 'number' && raw.mode2BetaBeta > 0
        ? raw.mode2BetaBeta
        : MODE2_PSYCHOMETRIC_CONFIG.priorBeta,
    mode2EwmaMisses: typeof raw.mode2EwmaMisses === 'number' ? raw.mode2EwmaMisses : 0,
    mode2EwmaPaceRatio:
      typeof raw.mode2EwmaPaceRatio === 'number' && raw.mode2EwmaPaceRatio > 0
        ? raw.mode2EwmaPaceRatio
        : 1.0,
    mode2FsrsStabilityDays:
      typeof raw.mode2FsrsStabilityDays === 'number' && raw.mode2FsrsStabilityDays > 0
        ? raw.mode2FsrsStabilityDays
        : MODE2_PSYCHOMETRIC_CONFIG.initialStabilityDays,
    mode2FsrsDifficulty:
      typeof raw.mode2FsrsDifficulty === 'number' && raw.mode2FsrsDifficulty > 0
        ? raw.mode2FsrsDifficulty
        : MODE2_PSYCHOMETRIC_CONFIG.initialDifficulty,
    mode2LastLossAt: typeof raw.mode2LastLossAt === 'number' ? raw.mode2LastLossAt : 0,
    mode1LossCount: typeof raw.mode1LossCount === 'number' ? raw.mode1LossCount : 0,
    mode1GiveUpCount: typeof raw.mode1GiveUpCount === 'number' ? raw.mode1GiveUpCount : 0,
    mode1ConsecutiveLosses:
      typeof raw.mode1ConsecutiveLosses === 'number' ? raw.mode1ConsecutiveLosses : 0,
    mode1FirstTryCorrect:
      typeof raw.mode1FirstTryCorrect === 'number' ? raw.mode1FirstTryCorrect : 0,
    mode1BetaAlpha:
      typeof raw.mode1BetaAlpha === 'number' && raw.mode1BetaAlpha > 0
        ? raw.mode1BetaAlpha
        : MODE2_PSYCHOMETRIC_CONFIG.priorAlpha,
    mode1BetaBeta:
      typeof raw.mode1BetaBeta === 'number' && raw.mode1BetaBeta > 0
        ? raw.mode1BetaBeta
        : MODE2_PSYCHOMETRIC_CONFIG.priorBeta,
    mode1EwmaMisses: typeof raw.mode1EwmaMisses === 'number' ? raw.mode1EwmaMisses : 0,
    mode1EwmaPaceRatio:
      typeof raw.mode1EwmaPaceRatio === 'number' && raw.mode1EwmaPaceRatio > 0
        ? raw.mode1EwmaPaceRatio
        : 1.0,
    mode1FsrsStabilityDays:
      typeof raw.mode1FsrsStabilityDays === 'number' && raw.mode1FsrsStabilityDays > 0
        ? raw.mode1FsrsStabilityDays
        : MODE2_PSYCHOMETRIC_CONFIG.initialStabilityDays,
    mode1FsrsDifficulty:
      typeof raw.mode1FsrsDifficulty === 'number' && raw.mode1FsrsDifficulty > 0
        ? raw.mode1FsrsDifficulty
        : MODE2_PSYCHOMETRIC_CONFIG.initialDifficulty,
    mode1LastLossAt: typeof raw.mode1LastLossAt === 'number' ? raw.mode1LastLossAt : 0,
    viterbiHistory: Array.isArray(raw.viterbiHistory)
      ? raw.viterbiHistory.slice(-MAX_VITERBI_HISTORY)
      : [],
    missedMeanings: Array.isArray(raw.missedMeanings) ? raw.missedMeanings : [],
    masteredReadings: Array.isArray(raw.masteredReadings)
      ? raw.masteredReadings
      : Array.isArray(raw.typedReadings)
        ? [...raw.typedReadings]
        : [],
    missedReadings: Array.isArray(raw.missedReadings) ? raw.missedReadings : [],
    masteredHiraganaWords: Array.isArray(raw.masteredHiraganaWords)
      ? raw.masteredHiraganaWords
      : [],
    readingSeenCount: typeof raw.readingSeenCount === 'number' ? raw.readingSeenCount : 0,
    readingCorrectCount: typeof raw.readingCorrectCount === 'number' ? raw.readingCorrectCount : 0,
    readingWrongCount: typeof raw.readingWrongCount === 'number' ? raw.readingWrongCount : 0,
    writingSeenCount: typeof raw.writingSeenCount === 'number' ? Math.max(0, raw.writingSeenCount) : 0,
    writingDrillReps: typeof raw.writingDrillReps === 'number' ? Math.max(0, raw.writingDrillReps) : 0,
    writingCleanSolves: typeof raw.writingCleanSolves === 'number' ? Math.max(0, raw.writingCleanSolves) : 0,
    writingBlindSolves: typeof raw.writingBlindSolves === 'number' ? Math.max(0, raw.writingBlindSolves) : 0,
    writingBlindExamAttempts:
      typeof raw.writingBlindExamAttempts === 'number' ? Math.max(0, raw.writingBlindExamAttempts) : 0,
    writingBlindExamPasses:
      typeof raw.writingBlindExamPasses === 'number' ? Math.max(0, raw.writingBlindExamPasses) : 0,
    writingBlindFlawlessPasses:
      typeof raw.writingBlindFlawlessPasses === 'number' ? Math.max(0, raw.writingBlindFlawlessPasses) : 0,
    writingBlindMeaningPasses:
      typeof raw.writingBlindMeaningPasses === 'number' ? Math.max(0, raw.writingBlindMeaningPasses) : 0,
    writingBlindKanaPasses:
      typeof raw.writingBlindKanaPasses === 'number' ? Math.max(0, raw.writingBlindKanaPasses) : 0,
    writingBlindBestAccuracy:
      typeof raw.writingBlindBestAccuracy === 'number'
        ? Math.max(0, Math.min(100, Math.round(raw.writingBlindBestAccuracy)))
        : 0,
    writingBestAccuracy:
      typeof raw.writingBestAccuracy === 'number'
        ? Math.max(0, Math.min(100, Math.round(raw.writingBestAccuracy)))
        : 0,
    writingMistakeCount:
      typeof raw.writingMistakeCount === 'number' ? Math.max(0, raw.writingMistakeCount) : 0,
    writingLastAt: typeof raw.writingLastAt === 'number' ? Math.max(0, raw.writingLastAt) : 0,
    livingRoutesCompleted:
      typeof raw.livingRoutesCompleted === 'number' ? Math.max(0, raw.livingRoutesCompleted) : 0,
    livingImmersionReads:
      typeof raw.livingImmersionReads === 'number' ? Math.max(0, raw.livingImmersionReads) : 0,
    livingVocabIndependent:
      typeof raw.livingVocabIndependent === 'number' ? Math.max(0, raw.livingVocabIndependent) : 0,
    ...(raw.aura3 && typeof raw.aura3 === 'object'
      ? { aura3: normalizeAura3Evidence(raw.aura3) }
      : {}),
    ...(raw.targetHistory && typeof raw.targetHistory === 'object'
      ? {
          targetHistory: (() => {
            const out: Record<string, Mode1TargetHistoryEntry> = {};
            for (const [k, v] of Object.entries(raw.targetHistory)) {
              if (!v || typeof v !== 'object') continue;
              const entry = v as Partial<Mode1TargetHistoryEntry>;
              const kind =
                entry.kind === 'meaning' || entry.kind === 'reading' || entry.kind === 'word'
                  ? entry.kind
                  : 'meaning';
              out[k] = {
                targetId: typeof entry.targetId === 'string' && entry.targetId ? entry.targetId : k,
                kind,
                attempts: typeof entry.attempts === 'number' && entry.attempts >= 0 ? Math.floor(entry.attempts) : 0,
                recognitionPasses:
                  typeof entry.recognitionPasses === 'number' && entry.recognitionPasses >= 0
                    ? Math.floor(entry.recognitionPasses)
                    : 0,
                independentRecallPasses:
                  typeof entry.independentRecallPasses === 'number' && entry.independentRecallPasses >= 0
                    ? Math.floor(entry.independentRecallPasses)
                    : 0,
                misses: typeof entry.misses === 'number' && entry.misses >= 0 ? Math.floor(entry.misses) : 0,
                lastSeenAt: typeof entry.lastSeenAt === 'number' && entry.lastSeenAt >= 0 ? entry.lastSeenAt : 0,
                lastCleanAt: typeof entry.lastCleanAt === 'number' && entry.lastCleanAt >= 0 ? entry.lastCleanAt : 0,
                ...(typeof entry.ewmaPaceRatio === 'number' && Number.isFinite(entry.ewmaPaceRatio) && entry.ewmaPaceRatio > 0
                  ? { ewmaPaceRatio: entry.ewmaPaceRatio }
                  : {}),
              };
            }
            return out;
          })(),
        }
      : {}),
    ...(raw.lastExposedByFacet && typeof raw.lastExposedByFacet === 'object'
      ? { lastExposedByFacet: { ...raw.lastExposedByFacet } }
      : {}),
    ...(() => {
      const ext = extractUnknownFields(
        raw as Record<string, unknown>,
        KNOWN_KANJI_PROGRESS_KEYS,
        raw.unknownExtensions
      );
      return ext ? { unknownExtensions: ext } : {};
    })(),
  };
}

export function recordMode1KanaAttempt(
  save: PlayerSaveData,
  params: {
    script: 'hiragana' | 'katakana';
    symbol?: string;
    isSentence?: boolean;
    sentenceId?: string;
    supportedPreview?: boolean;
    correct: boolean;
    clean: boolean;
    wasTyped?: boolean;
    confusedWithSymbol?: string;
    sessionComplete?: boolean;
    attemptId?: string;
    nowMs?: number;
  }
): PlayerSaveData {
  const now = params.nowMs ?? Date.now();
  const baseKana = normalizeKanaProgressState(save.kanaProgress);
  const cleanAttemptId = params.attemptId?.trim() || undefined;
  if (cleanAttemptId && baseKana.recentAttemptIds?.includes(cleanAttemptId)) {
    return save;
  }

  const prevItem = params.symbol ? baseKana[params.script]?.[params.symbol] : undefined;
  const isImmediateRepeat = Boolean(
    !params.sessionComplete &&
      !params.isSentence &&
      prevItem?.lastCleanAt &&
      now >= prevItem.lastCleanAt &&
      now - prevItem.lastCleanAt < KANA_REPEAT_WINDOW_MS
  );
  const cleanSentenceId = params.sentenceId?.trim() || '';
  const isRepeatedSentence = Boolean(
    params.isSentence &&
      cleanSentenceId &&
      baseKana.solvedSentenceIds?.includes(cleanSentenceId)
  );
  const isPracticeOrExposure = Boolean(
    params.supportedPreview || isImmediateRepeat || isRepeatedSentence
  );

  const nextKana = params.sessionComplete
    ? {
        ...baseKana,
        sessionsCompleted: baseKana.sessionsCompleted + 1,
        lastPracticedAt: now,
      }
    : recordKanaRoundOutcome(baseKana, {
        script: params.script,
        symbol: params.symbol,
        isSentence: params.isSentence,
        sentenceId: cleanSentenceId || undefined,
        supportedPreview: params.supportedPreview,
        correct: params.correct,
        clean: params.clean,
        wasTyped: params.wasTyped,
        confusedWithSymbol: params.confusedWithSymbol,
        attemptId: cleanAttemptId,
        nowMs: now,
      });

  const xpGain =
    params.sessionComplete || isPracticeOrExposure
      ? 0
      : params.correct
        ? params.clean
          ? 14
          : 8
        : 2;
  const { dailyStreak, activeDate } = computeNextDailyStreak(save.lastActiveDate, save.dailyStreak, now);
  const nextSave: PlayerSaveData = {
    ...save,
    kanaProgress: nextKana,
    totalXp: save.totalXp + xpGain,
    ...(xpGain > 0 ? { dailyStreak, lastActiveDate: activeDate } : {}),
  };

  if (!params.sessionComplete) {
    const uri = kanaUri(
      params.script,
      params.isSentence
        ? cleanSentenceId
          ? `sent:${cleanSentenceId}`
          : 'sentence'
        : params.symbol || 'item'
    );
    const ledgerTier = isPracticeOrExposure
      ? 'E0_EXPOSURE'
      : params.correct && !params.clean
        ? 'E1_SCAFFOLDED'
        : params.wasTyped || params.isSentence
          ? 'E3_PRODUCTION'
          : 'E2_RECOGNITION';
    const ledgerOutcome = isPracticeOrExposure
      ? 'exposed'
      : params.correct
        ? params.clean
          ? 'clean'
          : 'recovered'
        : 'failed';
    attachLedgerDrafts(nextSave, [{
      sessionId: `m1_kana_${params.script}_${Math.floor(now / 600000)}`,
      attemptIndexInSession: 0,
      attemptNumberOnItem: (prevItem?.seenCount ?? 0) + 1,
      ts: now,
      arena: 'mode1_kana',
      contentRevision: 1,
      modality: params.wasTyped ? 'typed_kana' : params.isSentence ? 'kumi_tiles' : 'mcq_k',
      tier: ledgerTier,
      outcome: ledgerOutcome,
      wrongAttempts: params.correct ? (params.clean ? 0 : 1) : 2,
      aidsUsed: params.supportedPreview ? ['preview'] : [],
      primaryUri: uri,
      facets: [{ facet: params.isSentence ? 'grammar' : 'reading', uri, weight: 1 }],
      activeMs: 4200,
      elapsedMs: 4500,
      timingProvenance: 'measured_fg',
      ...(cleanAttemptId ? { dedupNonce: cleanAttemptId } : {}),
    }]);
  }

  return nextSave;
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

  const mode2WordMemory: Record<string, Mode2WordMemory> = {};
  if (parsed.mode2WordMemory && typeof parsed.mode2WordMemory === 'object') {
    for (const [key, mem] of Object.entries(parsed.mode2WordMemory)) {
      if (mem && typeof mem === 'object' && typeof mem.word === 'string') {
        mode2WordMemory[key] = {
          wordKey: key,
          word: mem.word,
          reading: typeof mem.reading === 'string' ? mem.reading : '',
          meaning: typeof mem.meaning === 'string' ? mem.meaning : '',
          targetChar: typeof mem.targetChar === 'string' ? mem.targetChar : '',
          characterId:
            mem.characterId === 'kuroha' || mem.characterId === 'hina' ? mem.characterId : 'shiori',
          pillar: typeof mem.pillar === 'string' ? mem.pillar : 'general',
          attempts: typeof mem.attempts === 'number' ? mem.attempts : 0,
          correctCount: typeof mem.correctCount === 'number' ? mem.correctCount : 0,
          cleanSolves: typeof mem.cleanSolves === 'number' ? mem.cleanSolves : 0,
          wrongCount: typeof mem.wrongCount === 'number' ? mem.wrongCount : 0,
          lossCount: typeof mem.lossCount === 'number' ? mem.lossCount : 0,
          hintUsedCount: typeof mem.hintUsedCount === 'number' ? mem.hintUsedCount : 0,
          hintState:
            mem.hintState === 'graduated_locked' || mem.hintState === 'reenabled_after_miss'
              ? mem.hintState
              : 'unlocked_free',
          fastestMs: typeof mem.fastestMs === 'number' ? mem.fastestMs : null,
          lastPlayedAt: typeof mem.lastPlayedAt === 'number' ? mem.lastPlayedAt : 0,
          registersSolved: Array.isArray(mem.registersSolved) ? mem.registersSolved : [],
          earnedForMode25: Boolean(mem.earnedForMode25),
          sourceCardId: typeof mem.sourceCardId === 'string' ? mem.sourceCardId : undefined,
        };
      }
    }
  }

  const rawVersion = typeof parsed.version === 'number' && Number.isFinite(parsed.version) ? parsed.version : 0;
  const preservedVersion = Math.max(CURRENT_SAVE_VERSION, rawVersion);
  const minReader =
    typeof parsed.minCompatibleReaderVersion === 'number' && Number.isFinite(parsed.minCompatibleReaderVersion)
      ? Math.max(MIN_COMPATIBLE_READER_VERSION, parsed.minCompatibleReaderVersion)
      : MIN_COMPATIBLE_READER_VERSION;
  const restoredCareer = restoreCareer(
    parsed.career,
    typeof parsed.totalXp === 'number' ? parsed.totalXp : inferredXp
  );
  const nowMs = Date.now();
  const isLegacyMigration = rawVersion > 0 && rawVersion < CURRENT_SAVE_VERSION;
  const unknownExtensions = extractUnknownFields(
    parsed as Record<string, unknown>,
    KNOWN_SAVE_KEYS,
    parsed.unknownExtensions
  );
  const restoredNotes = Array.isArray(parsed.savedAiriNotes)
    ? parsed.savedAiriNotes.filter(
        (n): n is SavedAiriNote =>
          Boolean(
            n &&
              typeof n === 'object' &&
              typeof n.id === 'string' &&
              typeof n.char === 'string' &&
              typeof n.text === 'string'
          )
      )
    : [];

  const profileMeta = normalizeProfileMeta(parsed.profileMeta, {
    nowMs,
    ...(isLegacyMigration
      ? {
          migratedFromVersion: rawVersion,
          heritageSnapshot: {
            highestLegacyRank: restoredCareer.legacy,
            highestCareerRank: restoredCareer.rank,
            capturedAt: nowMs,
          },
        }
      : {}),
  });

  const baseSave: PlayerSaveData = {
    version: preservedVersion,
    minCompatibleReaderVersion: minReader,
    profileMeta,
    living: restoreLiving(parsed.living),
    fieldArchive: restoreFieldArchive(parsed.fieldArchive),
    ...(parsed.kanaProgress ? { kanaProgress: normalizeKanaProgressState(parsed.kanaProgress) } : {}),
    ...(Array.isArray(parsed.airiConversations) && parsed.airiConversations.length > 0
      ? { airiConversations: normalizeAiriConversations(parsed.airiConversations) }
      : {}),
    ...(parsed.rescueHistory
      ? { rescueHistory: normalizeRescueHistoryMap(parsed.rescueHistory) }
      : {}),
    ...(parsed.rescueSentences
      ? { rescueSentences: normalizeRescueSentenceCollection(parsed.rescueSentences) }
      : {}),
    career: restoredCareer,
    progress: normalizedProgress,
    sessions: Array.isArray(parsed.sessions) ? parsed.sessions.slice(0, 120) : [],
    totalSessionsCompleted:
      typeof parsed.totalSessionsCompleted === 'number' ? parsed.totalSessionsCompleted : 0,
    lastPlayedStage:
      parsed.lastPlayedStage === 1 ||
      parsed.lastPlayedStage === 2 ||
      parsed.lastPlayedStage === 3 ||
      parsed.lastPlayedStage === 4 ||
      parsed.lastPlayedStage === 5 ||
      parsed.lastPlayedStage === 6 ||
      parsed.lastPlayedStage === 7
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
    mode2WordMemory,
    airiMemory: normalizeAiriMemory(parsed.airiMemory),
    crucibleBadges: Array.isArray(parsed.crucibleBadges)
      ? Array.from(new Set(parsed.crucibleBadges.filter((b): b is string => typeof b === 'string')))
      : [],
    survivalRuns: typeof parsed.survivalRuns === 'number' ? parsed.survivalRuns : 0,
    survivalClears: typeof parsed.survivalClears === 'number' ? parsed.survivalClears : 0,
    savedAiriNotes: restoredNotes,
    ...(parsed.rituals && typeof parsed.rituals === 'object' && parsed.rituals.schema === 1
      ? {
          rituals: {
            schema: 1 as const,
            workloadTier:
              parsed.rituals.workloadTier === 'light' || parsed.rituals.workloadTier === 'deep'
                ? parsed.rituals.workloadTier
                : 'standard',
            restSeals: Math.max(0, Math.min(3, Math.floor(Number(parsed.rituals.restSeals) || 0))),
            restSealDays: Array.isArray(parsed.rituals.restSealDays)
              ? Array.from(new Set(parsed.rituals.restSealDays.filter((d): d is string => typeof d === 'string'))).sort()
              : [],
            restSealAwardedWeeks: Array.isArray(parsed.rituals.restSealAwardedWeeks)
              ? Array.from(new Set(parsed.rituals.restSealAwardedWeeks.filter((w): w is string => typeof w === 'string'))).sort()
              : [],
            sealedDays: Array.isArray(parsed.rituals.sealedDays)
              ? Array.from(new Set(parsed.rituals.sealedDays.filter((d): d is string => typeof d === 'string'))).sort()
              : [],
            dailyHistory:
              parsed.rituals.dailyHistory && typeof parsed.rituals.dailyHistory === 'object'
                ? { ...parsed.rituals.dailyHistory }
                : {},
            weeklySynthesis:
              parsed.rituals.weeklySynthesis && typeof parsed.rituals.weeklySynthesis === 'object'
                ? { ...parsed.rituals.weeklySynthesis }
                : {},
          },
        }
      : {}),
    ...(parsed.waymarks && typeof parsed.waymarks === 'object' && parsed.waymarks.schema === 1
      ? {
          waymarks: {
            schema: 1 as const,
            claimed:
              parsed.waymarks.claimed && typeof parsed.waymarks.claimed === 'object'
                ? { ...parsed.waymarks.claimed }
                : {},
            breakthroughMemories: Array.isArray(parsed.waymarks.breakthroughMemories)
              ? parsed.waymarks.breakthroughMemories
              : [],
            ...(typeof parsed.waymarks.equippedHeritageCrestRank === 'number'
              ? { equippedHeritageCrestRank: parsed.waymarks.equippedHeritageCrestRank }
              : {}),
          },
        }
      : {}),
    ...(parsed.observatory && typeof parsed.observatory === 'object' && parsed.observatory.schema === 1
      ? {
          observatory: {
            schema: 1 as const,
            pinnedMetrics: Array.isArray(parsed.observatory.pinnedMetrics)
              ? parsed.observatory.pinnedMetrics.filter((m): m is string => typeof m === 'string')
              : [],
            defaultHorizon:
              parsed.observatory.defaultHorizon === '7D' ||
              parsed.observatory.defaultHorizon === '30D' ||
              parsed.observatory.defaultHorizon === '90D' ||
              parsed.observatory.defaultHorizon === '1Y' ||
              parsed.observatory.defaultHorizon === 'ALL'
                ? parsed.observatory.defaultHorizon
                : '30D',
            stabilityAxisMode:
              parsed.observatory.stabilityAxisMode === 'half_life_50' ? 'half_life_50' : 's90',
          },
        }
      : {}),
    ...(unknownExtensions ? { unknownExtensions } : {}),
  };

  baseSave.ledger = parsed.ledger
    ? normalizeLedgerState(parsed.ledger)
    : isLegacyMigration
      ? backfillLedgerFromLegacySaveV5(baseSave, profileMeta.rolloverHour, nowMs)
      : createEmptyLedgerState();

  return baseSave;
}

// Local saves can contain 2,227 full progress objects and up to 32 observations
// apiece. Store repeated field names once. Portable JSON exports stay unchanged.
type PackedRow = unknown[];
type ObservationPattern = Omit<CognitiveObservation, 'timestamp' | 'paceRatio' | 'stabilityDaysSnapshot' | 'boundary'>;
interface PackedProgress {
  fields: string[];
  rows: Record<string, PackedRow>;
  // Absent in the original packed saves, which used field/value rows for every observation.
  patterns?: ObservationPattern[];
  // Optional key table for lossless compact Aura 3.0 packing (keeps 2,227 kanji < 5 MB).
  aura3Keys?: string[];
  aura3Pools?: Record<string, unknown>[];
  words?: Record<string, PackedRow>;
}

// Compact tuple codec for multi-year DailyLedgerRollupV2 persistence in localStorage
// Compresses 1,825 active days (5 full years) from ~643 KB verbose JSON down to ~185 KB!
type PackedRollupTuple = [
  0 | 1 | 2, // provenance: 0=recorded, 1=backfilled_estimate, 2=mixed
  number, // activeSec
  number, // sessionsCount
  number, // promptsTotal
  number, // arenasMask
  [number, number, number, number, number, number], // byTier
  [number, number, number, number], // outcomes
  [number, number, number, number, number, number, number], // facetCleanCounts
  [number, number, number, number], // delayedRecalls
  [number, number, number, number], // delayedAttempts
  Record<string, unknown>?, // optional extras (brier, kintsugi, fude, topTraps, activeSecByArena)
];

function packLedgerRollups(
  rollups: Record<string, import('../types/lifelongProfile').DailyLedgerRollupV2>
): Record<string, PackedRollupTuple> {
  const out: Record<string, PackedRollupTuple> = {};
  for (const [day, r] of Object.entries(rollups)) {
    const provCode: 0 | 1 | 2 =
      r.provenance === 'backfilled_estimate' ? 1 : r.provenance === 'mixed' ? 2 : 0;
    const fc = r.facetCleanCounts;
    const extras: Record<string, unknown> = {};
    if (r.activeSecByArena && Object.keys(r.activeSecByArena).length) extras.a = r.activeSecByArena;
    if (r.brierCount) {
      extras.bs = r.brierSumSq;
      extras.bb = r.brierBiasSum;
      extras.bc = r.brierCount;
    }
    if (r.kintsugiRecoveries) extras.kr = r.kintsugiRecoveries;
    if (r.fudeBlindGraduations) extras.fg = r.fudeBlindGraduations;
    if (r.topTraps?.length) extras.tt = r.topTraps;
    if (typeof r.dayResidualSum === 'number') extras.dr = r.dayResidualSum;
    const tuple: PackedRollupTuple = [
      provCode,
      r.activeSec,
      r.sessionsCount,
      r.promptsTotal,
      r.arenasMask,
      r.byTier,
      r.outcomes,
      [
        fc.orthography,
        fc.reading,
        fc.vocabulary,
        fc.grammar,
        fc.comprehension,
        fc.transfer,
        fc.retention,
      ],
      r.delayedRecalls,
      r.delayedAttempts,
    ];
    if (Object.keys(extras).length > 0) tuple.push(extras);
    out[day] = tuple;
  }
  return out;
}

function unpackLedgerRollups(
  packed: Record<string, PackedRollupTuple>
): Record<string, import('../types/lifelongProfile').DailyLedgerRollupV2> {
  const out: Record<string, import('../types/lifelongProfile').DailyLedgerRollupV2> = {};
  for (const [day, t] of Object.entries(packed)) {
    if (!Array.isArray(t) || t.length < 10) continue;
    const [provCode, activeSec, sessionsCount, promptsTotal, arenasMask, byTier, outcomes, fc, delayedRecalls, delayedAttempts, extras] = t;
    const provenance: 'recorded' | 'backfilled_estimate' | 'mixed' =
      provCode === 1 ? 'backfilled_estimate' : provCode === 2 ? 'mixed' : 'recorded';
    out[day] = {
      day,
      provenance,
      activeSec,
      sessionsCount,
      promptsTotal,
      arenasMask,
      byTier,
      outcomes,
      facetCleanCounts: {
        orthography: fc[0] ?? 0,
        reading: fc[1] ?? 0,
        vocabulary: fc[2] ?? 0,
        grammar: fc[3] ?? 0,
        comprehension: fc[4] ?? 0,
        transfer: fc[5] ?? 0,
        retention: fc[6] ?? 0,
      },
      delayedRecalls,
      delayedAttempts,
      ...(extras?.a ? { activeSecByArena: extras.a as Record<string, number> } : {}),
      ...(typeof extras?.bc === 'number'
        ? {
            brierSumSq: extras.bs as number,
            brierBiasSum: extras.bb as number,
            brierCount: extras.bc as number,
          }
        : {}),
      ...(typeof extras?.kr === 'number' ? { kintsugiRecoveries: extras.kr } : {}),
      ...(typeof extras?.fg === 'number' ? { fudeBlindGraduations: extras.fg } : {}),
      ...(Array.isArray(extras?.tt) ? { topTraps: extras.tt as string[] } : {}),
      ...(typeof extras?.dr === 'number' ? { dayResidualSum: extras.dr } : {}),
    };
  }
  return out;
}

export function encodeLocalSave(data: PlayerSaveData): string {
  // Re-emit forward-compatible unknownExtensions at top-level so future readers see native keys
  const { unknownExtensions, ...coreData } = data;
  // Compact-pack multi-year ledger rollups whenever > 30 active days exist (5-year ledger < 220 KB!)
  const rollupCount = Object.keys(coreData.ledger?.rollups ?? {}).length;
  const packedLedger =
    coreData.ledger && rollupCount > 30
      ? { ...coreData.ledger, rollups: undefined, packedRollups: packLedgerRollups(coreData.ledger.rollups) }
      : coreData.ledger;
  const serializable: Record<string, unknown> = {
    ...(unknownExtensions ?? {}),
    ...coreData,
    ...(packedLedger !== undefined ? { ledger: packedLedger } : {}),
  };
  if (Object.keys(data.progress).length < 300) return JSON.stringify(serializable);
  const fields: string[] = [];
  const ids = new Map<string, number>();
  const rows: Record<string, PackedRow> = {};
  const patterns: ObservationPattern[] = [];
  const patternIds = new Map<string, number>();
  const aura3Keys: string[] = [];
  const aura3KeyIds = new Map<string, number>();
  const aura3InternKey = (k: string): string => {
    let idx = aura3KeyIds.get(k);
    if (idx === undefined) {
      idx = aura3Keys.push(k) - 1;
      aura3KeyIds.set(k, idx);
    }
    return idx.toString(36);
  };
  const aura3SubIds = new Map<string, number>();
  const aura3SubList: unknown[] = [];
  const packAura3Value = (val: unknown, baseTs: number): unknown => {
    if (typeof val === 'number') {
      if (baseTs > 0 && val >= 1_500_000_000_000) {
        return val - baseTs;
      }
      return val;
    }
    if (typeof val === 'string') {
      // Short string keys (e.g. dates, common glosses) intern into aura3Keys via prefix marker '^'
      if (val.length >= 4) {
        return '^' + aura3InternKey(val);
      }
      return val;
    }
    if (Array.isArray(val)) {
      return val.map((item) => packAura3Value(item, baseTs));
    }
    if (val && typeof val === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        out[aura3InternKey(k)] = packAura3Value(v, baseTs);
      }
      return out;
    }
    return val;
  };
  void aura3SubIds;
  void aura3SubList;
  const packAura3 = (raw: unknown): PackedRow | undefined => {
    const compacted = compactAura3(raw) as Record<string, unknown> | undefined;
    if (!compacted) return undefined;
    const baseTs =
      typeof compacted.firstVerifiedCleanAt === 'number' && compacted.firstVerifiedCleanAt > 0
        ? compacted.firstVerifiedCleanAt
        : 0;
    const body = packAura3Value(compacted, baseTs);
    return [baseTs, body];
  };
  // Many cards share a mode, choice count and outcome. Keep all distinct timestamps,
  // pace, stability and posterior values verbatim and intern only the repeated fields.
  function packObservation({timestamp,paceRatio,stabilityDaysSnapshot,boundary,...pattern}:CognitiveObservation) {
    const key = JSON.stringify(pattern);
    if (!patternIds.has(key)) patternIds.set(key, patterns.push(pattern)-1);
    const values: PackedRow = [patternIds.get(key), timestamp, paceRatio, stabilityDaysSnapshot ?? null];
    if (boundary) values.push(boundary);
    return values;
  }
  const packTargetHistory = (raw: unknown): PackedRow | undefined => {
    if (!raw || typeof raw !== 'object') return undefined;
    const entries = Object.entries(raw as Record<string, Mode1TargetHistoryEntry>);
    if (entries.length === 0) return undefined;
    const tuples: PackedRow = [];
    for (const [key, e] of entries) {
      if (!e || typeof e !== 'object') continue;
      const kindCode = e.kind === 'reading' ? 1 : e.kind === 'word' ? 2 : 0;
      const t: PackedRow = [
        key,
        kindCode,
        e.attempts || 0,
        e.recognitionPasses || 0,
        e.independentRecallPasses || 0,
        e.misses || 0,
        e.lastSeenAt || 0,
        e.lastCleanAt || 0,
      ];
      if (typeof e.ewmaPaceRatio === 'number' && e.ewmaPaceRatio > 0) {
        t.push(e.ewmaPaceRatio);
      }
      tuples.push(t);
    }
    return tuples.length > 0 ? tuples : undefined;
  };
  function pack(item: object, defaults: object = {}): PackedRow {
    const row: PackedRow = [];
    for (const [key, value] of Object.entries(item)) {
      const initial = (defaults as Record<string, unknown>)[key];
      if (value === undefined || value === initial ||
        (Array.isArray(value) && !value.length && Array.isArray(initial) && !initial.length)) continue;
      if (key === 'aura3') {
        const packedA3 = packAura3(value);
        if (!packedA3) continue;
        if (!ids.has(key)) ids.set(key, fields.push(key) - 1);
        row.push(ids.get(key), packedA3);
        continue;
      }
      if (key === 'targetHistory') {
        const packedTh = packTargetHistory(value);
        if (!packedTh) continue;
        if (!ids.has(key)) ids.set(key, fields.push(key) - 1);
        row.push(ids.get(key), packedTh);
        continue;
      }
      if (!ids.has(key)) ids.set(key, fields.push(key) - 1);
      row.push(ids.get(key), key === 'viterbiHistory' ? value.map(packObservation) : value);
    }
    return row;
  }
  for (const [char, p] of Object.entries(data.progress)) {
    const { unknownExtensions: kExt, ...kCore } = p;
    rows[char] = pack({ ...(kExt ?? {}), ...kCore }, createEmptyKanjiProgress(char));
  }
  const words = Object.create(null) as Record<string,PackedRow>;
  for (const [key, memory] of Object.entries(data.mode2WordMemory ?? {})) words[key] = pack(memory,{wordKey:key});
  return JSON.stringify({
    ...serializable,
    progress: undefined,
    mode2WordMemory: undefined,
    packedProgress: {
      fields,
      rows,
      patterns,
      ...(aura3Keys.length > 0 ? { aura3Keys } : {}),
      words,
    },
  });
}

export class SaveVersionIncompatibleError extends Error {
  readonly code = 'NEWER_VERSION' as const;
  readonly minReaderVersion: number;
  constructor(minReaderVersion: number) {
    super(`Save requires newer Kurogane reader version (${minReaderVersion})`);
    this.minReaderVersion = minReaderVersion;
  }
}

export function decodeLocalSave(raw: string, requireProgress = false): PlayerSaveData {
  const parsed = JSON.parse(raw) as Partial<PlayerSaveData> & {
    packedProgress?: PackedProgress;
    ledger?: Partial<NonNullable<PlayerSaveData['ledger']>> & {
      packedRollups?: Record<string, PackedRollupTuple>;
    };
  };
  if (parsed?.ledger?.packedRollups && typeof parsed.ledger.packedRollups === 'object') {
    parsed.ledger = {
      ...parsed.ledger,
      rollups: unpackLedgerRollups(parsed.ledger.packedRollups),
    };
    delete parsed.ledger.packedRollups;
  }
  if (requireProgress) {
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Unsupported or damaged save');
    }
    // Check explicit minCompatibleReaderVersion first so additive future schemas (e.g. v7 New Sekai
    // with minCompatibleReaderVersion: 6) load cleanly while breaking schemas quarantine safely!
    const effectiveMinReader =
      typeof parsed.minCompatibleReaderVersion === 'number'
        ? parsed.minCompatibleReaderVersion
        : typeof parsed.version === 'number' && parsed.version > CURRENT_SAVE_VERSION
          ? parsed.version
          : 0;
    if (effectiveMinReader > CURRENT_SAVE_VERSION) {
      throw new SaveVersionIncompatibleError(effectiveMinReader);
    }
    if (
      (parsed.living != null && parsed.living.version !== 1) ||
      (!parsed.packedProgress &&
        (!parsed.progress || typeof parsed.progress !== 'object' || Array.isArray(parsed.progress)))
    ) {
      throw new Error('Unsupported or damaged save');
    }
  }
  if (parsed?.packedProgress) {
    const { fields, rows, patterns, aura3Keys, words } = parsed.packedProgress;
    if (patterns !== undefined && !Array.isArray(patterns)) throw new Error('Invalid observation table');
    if (aura3Keys !== undefined && !Array.isArray(aura3Keys)) throw new Error('Invalid aura3 key table');
    const AURA3_TS_KEYS = new Set([
      'firstVerifiedCleanAt',
      'lastVerifiedCleanAt',
      'firstCleanAt',
      'lastCleanAt',
      'firstPassAt',
      'lastPassAt',
      'firstDelayedAt',
      'lastDelayedAt',
      'lastTestedAt',
      'firstFastAt',
      'lastFastAt',
      'struggleFirstAt',
      'postStruggleFirstRecoveryAt',
      'postStruggleLastRecoveryAt',
    ]);
    const unpackAura3Value = (val: unknown, baseTs: number, parentKey: string): unknown => {
      if (typeof val === 'number') {
        if (
          baseTs > 0 &&
          (AURA3_TS_KEYS.has(parentKey) ||
            parentKey === 'peakEarnedAt' ||
            parentKey === 'tierHistory' ||
            /^[1-5]$/.test(parentKey))
        ) {
          return val < 1_500_000_000_000 ? baseTs + val : val;
        }
        return val;
      }
      if (typeof val === 'string' && val.startsWith('^') && aura3Keys) {
        const idx = parseInt(val.slice(1), 36);
        return Number.isSafeInteger(idx) && typeof aura3Keys[idx] === 'string'
          ? aura3Keys[idx]
          : val;
      }
      if (Array.isArray(val)) {
        return val.map((item) => unpackAura3Value(item, baseTs, parentKey));
      }
      if (val && typeof val === 'object' && aura3Keys) {
        const out: Record<string, unknown> = {};
        for (const [k36, v] of Object.entries(val as Record<string, unknown>)) {
          const idx = parseInt(k36, 36);
          const realKey = Number.isSafeInteger(idx) && typeof aura3Keys[idx] === 'string' ? aura3Keys[idx] : k36;
          const nextParent =
            parentKey === 'peakEarnedAt' || parentKey === 'tierHistory' ? parentKey : realKey;
          out[realKey] = unpackAura3Value(v, baseTs, nextParent);
        }
        return out;
      }
      return val;
    };
    const unpackAura3 = (raw: unknown): unknown => {
      if (!aura3Keys || !Array.isArray(raw) || raw.length !== 2) return raw;
      const [baseTs, body] = raw;
      if (typeof baseTs !== 'number' || !Number.isFinite(baseTs)) return raw;
      return unpackAura3Value(body, baseTs, '');
    };
    function unpackObservation(row:PackedRow) {
      if (!patterns) return unpack(row);
      if (!Array.isArray(row) || (row.length !== 4 && row.length !== 5)) throw new Error('Incomplete observation');
      const [id,timestamp,paceRatio,stabilityDaysSnapshot,boundary] = row;
      if (!Number.isSafeInteger(id) || !patterns[id as number] || !Number.isFinite(timestamp) || !Number.isFinite(paceRatio))
        throw new Error('Damaged observation');
      return { ...patterns[id as number], timestamp, paceRatio,
        ...(stabilityDaysSnapshot == null ? {} : {stabilityDaysSnapshot}),
        ...(boundary ? {boundary} : {}) };
    }
    if (!Array.isArray(fields) || !rows || typeof rows !== 'object' || Array.isArray(rows)) throw new Error('Invalid progress table');
    const unpackTargetHistory = (raw: unknown): unknown => {
      if (!Array.isArray(raw)) return raw;
      const out: Record<string, Mode1TargetHistoryEntry> = {};
      for (const tup of raw) {
        if (!Array.isArray(tup) || tup.length < 8) continue;
        const [id, kindCode, attempts, rec, ind, misses, lastSeenAt, lastCleanAt, ewma] = tup;
        if (typeof id !== 'string' || !id) continue;
        out[id] = {
          targetId: id,
          kind: kindCode === 1 ? 'reading' : kindCode === 2 ? 'word' : 'meaning',
          attempts: typeof attempts === 'number' ? attempts : 0,
          recognitionPasses: typeof rec === 'number' ? rec : 0,
          independentRecallPasses: typeof ind === 'number' ? ind : 0,
          misses: typeof misses === 'number' ? misses : 0,
          lastSeenAt: typeof lastSeenAt === 'number' ? lastSeenAt : 0,
          lastCleanAt: typeof lastCleanAt === 'number' ? lastCleanAt : 0,
          ...(typeof ewma === 'number' && ewma > 0 ? { ewmaPaceRatio: ewma } : {}),
        };
      }
      return out;
    };
    function unpack(row: PackedRow): Record<string, unknown> {
      if (!Array.isArray(row) || row.length % 2) throw new Error('Incomplete progress row');
      const item: Record<string, unknown> = Object.create(null);
      for (let i = 0; i < row.length; i += 2) {
        const key = fields[row[i] as number];
        if (typeof key !== 'string') throw new Error('Unknown progress field');
        const value = row[i + 1];
        item[key] =
          key === 'viterbiHistory'
            ? (value as PackedRow[]).map(unpackObservation)
            : key === 'aura3'
              ? unpackAura3(value)
              : key === 'targetHistory'
                ? unpackTargetHistory(value)
                : value;
      }
      return { ...item };
    }
    if (words !== undefined) {
      if (!words || typeof words !== 'object' || Array.isArray(words)) throw new Error('Invalid word table');
      parsed.mode2WordMemory = Object.fromEntries(Object.entries(words).map(([key,row]) =>
        [key, { ...unpack(row), wordKey:key } as Mode2WordMemory]));
    }
    parsed.progress = {};
    for (const [char, row] of Object.entries(rows)) {
      parsed.progress[char] = { ...createEmptyKanjiProgress(char), ...unpack(row) };
    }
  }
  const save = normalizePlayerSave(parsed);
  if (requireProgress && parsed.living && !save.living) throw new Error('Invalid practice record');
  return save;
}

// A failed load must never autosave a fresh profile over the original bytes.
export function readPlayerSave(read = () => window.localStorage.getItem(STORAGE_KEY)): {
  save: PlayerSaveData;
  protectedSave: boolean;
  protectedReason: ProfileProtectionReason;
  rawBytes?: string;
} {
  let raw: string | null = null;
  try {
    raw = read();
    return {
      save: raw === null ? createEmptySaveData() : decodeLocalSave(raw, true),
      protectedSave: false,
      protectedReason: null,
      ...(raw !== null ? { rawBytes: raw } : {}),
    };
  } catch (err) {
    const protectedReason: ProfileProtectionReason =
      err instanceof SaveVersionIncompatibleError ? 'newer_version' : 'corrupt';
    return {
      save: createEmptySaveData(),
      protectedSave: true,
      protectedReason,
      ...(raw !== null ? { rawBytes: raw } : {}),
    };
  }
}

export function loadPlayerSave(): PlayerSaveData {
  return readPlayerSave().save;
}

export function savePlayerSave(data: PlayerSaveData): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(STORAGE_KEY, encodeLocalSave(data));
    return true;
  } catch {
    return false;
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
    lost?: boolean;
    gaveUp?: boolean;
    paceRatio?: number;
    elapsedMs?: number;
    choiceCount?: number;
    isHardCrucible?: boolean;
    hasConfuserOnBoard?: boolean;
    xpEarned?: number;
    testedMeanings?: string[];
    promptType?: 'english' | 'hiragana';
    lockedCorrectTargets?: string[];
    missedTargets?: string[];
    masteredHiraganaWordKeys?: string[];
    studied?: boolean;
    difficulty?: 'discovery' | 'guided' | 'adaptive' | 'hard';
    isSurvivalMode?: boolean;
    evidenceWeight?: number;
    attemptId?: string;
    nowMs?: number;
  }
): PlayerSaveData {
  const now = params.nowMs ?? Date.now();
  const today = getLocalDateKey(now);
  const prev = normalizeKanjiProgress(params.char, save.progress[params.char]);
  if (params.attemptId && prev.aura3?.recentAttemptIds?.includes(params.attemptId)) {
    return save;
  }
  const isLost = Boolean(params.lost || params.gaveUp || params.skipped);
  const isGaveUp = Boolean(params.gaveUp || params.skipped);
  const solved = !isLost;
  const nextRecent = [...prev.recentScores, params.score].slice(-5);

  const isStruggleEvent = isLost || params.wrongAttempts >= 2 || params.score < 55;
  const isCleanSolve = solved && params.wrongAttempts === 0 && params.score >= 80;
  const isNoAidClean = solved && params.wrongAttempts === 0 && params.hintsUsed === 0 &&
    !params.studied && !params.missedTargets?.length && params.lockedCorrectTargets?.length !== 0 && params.score > 0;
  const qualified = isNoAidClean && !!(params.lockedCorrectTargets ?? params.testedMeanings)?.length;
  const isFastSnap =
    isNoAidClean &&
    ((typeof params.paceRatio === 'number' && params.paceRatio <= 1.0) ||
      (typeof params.elapsedMs === 'number' && params.elapsedMs > 0 && params.elapsedMs <= 2600));

  const nextConsecutiveFailures = isStruggleEvent
    ? prev.consecutiveFailures + 1
    : isCleanSolve
      ? 0
      : prev.consecutiveFailures;

  const nextHistoricalPeak = Math.max(
    prev.historicalStrugglePeak,
    nextConsecutiveFailures,
    params.wrongAttempts >= 2 || isLost ? Math.max(prev.historicalStrugglePeak, 2) : 0
  );

  // Track mastered & missed facets individually (both English meanings AND Hiragana readings/words!)
  const isHiraganaPrompt = params.promptType === 'hiragana';
  const masteredMeanings = [...prev.masteredMeanings];
  let missedMeanings = [...(prev.missedMeanings ?? [])];
  const masteredReadings = [...(prev.masteredReadings ?? [])];
  let missedReadings = [...(prev.missedReadings ?? [])];
  const masteredHiraganaWords = [...(prev.masteredHiraganaWords ?? [])];

  const lockedList =
    params.lockedCorrectTargets && params.lockedCorrectTargets.length > 0
      ? params.lockedCorrectTargets
      : solved && params.wrongAttempts === 0
        ? (params.testedMeanings ?? [])
        : [];
  const missedList =
    params.missedTargets && params.missedTargets.length > 0
      ? params.missedTargets
      : isLost
        ? (params.testedMeanings ?? [])
        : [];

  // Keep the explicit subtargets a learner locked on an unaided partial board.
  // Help or a corrected full answer must not retire a blindspot.
  const canLock = isNoAidClean || (solved && !params.studied && params.hintsUsed === 0 &&
    !!params.missedTargets?.length && !!params.lockedCorrectTargets?.length);
  if (isHiraganaPrompt) {
    // Credit each cleanly locked hiragana reading/word.
    const existingRead = new Set(masteredReadings.map((r) => r.trim()));
    if (canLock) {
      for (const r of lockedList) {
        const clean = r.trim();
        if (clean && !existingRead.has(clean)) {
          existingRead.add(clean);
          masteredReadings.push(clean);
        }
        missedReadings = missedReadings.filter((m) => m.trim() !== clean);
      }
      if (params.masteredHiraganaWordKeys && params.masteredHiraganaWordKeys.length > 0) {
        const existingWords = new Set(masteredHiraganaWords);
        for (const w of params.masteredHiraganaWordKeys) {
          const cleanW = w.trim();
          if (cleanW && !existingWords.has(cleanW)) {
            existingWords.add(cleanW);
            masteredHiraganaWords.push(cleanW);
          }
        }
      }
    }
    // Log specifically missed/unlocked readings so Version Blindspot Tracker catches them!
    if (missedList.length > 0) {
      const existingMiss = new Set(missedReadings.map((m) => m.trim()));
      for (const r of missedList) {
        const clean = r.trim();
        if (clean && !existingMiss.has(clean)) {
          existingMiss.add(clean);
          missedReadings.push(clean);
        }
      }
    }
  } else {
    // English meanings: credit cleanly locked meanings (even on partial multi-meaning rounds!)
    const existingLower = new Set(masteredMeanings.map((m) => m.toLowerCase().trim()));
    if (canLock) {
      for (const m of lockedList) {
        const key = m.toLowerCase().trim();
        if (key && !existingLower.has(key)) {
          existingLower.add(key);
          masteredMeanings.push(m);
        }
        missedMeanings = missedMeanings.filter((mm) => mm.toLowerCase().trim() !== key);
      }
    }
    // Log specifically missed/unlocked meanings so partial-meaning blindspots are tracked!
    if (missedList.length > 0) {
      const existingMissLower = new Set(missedMeanings.map((mm) => mm.toLowerCase().trim()));
      for (const m of missedList) {
        const key = m.toLowerCase().trim();
        if (key && !existingMissLower.has(key)) {
          existingMissLower.add(key);
          missedMeanings.push(m);
        }
      }
    }
  }

  const sameDayRepeatCount =
    solved && prev.lastRepeatDate === today ? prev.sameDayRepeatCount + 1 : solved ? 1 : prev.sameDayRepeatCount;

  const xpDelta = isLost
    ? 0
    : applyRankXpBonus(
        Math.max(0, Math.round(params.xpEarned ?? 0)),
        save,
        'mode1'
      );
  const { dailyStreak, activeDate } = computeNextDailyStreak(
    save.lastActiveDate,
    save.dailyStreak,
    now
  );

  const facet = isHiraganaPrompt ? 'reading' : 'meaning';
  const isDiscoveryMode = params.difficulty === 'discovery';
  const psychoNext = updateMode1KanjiPsychometrics({
    nowMs: now, facet,
    prev,
    wrongAttempts: isDiscoveryMode && isLost && prev.seenCount <= 1 ? 0 : params.wrongAttempts,
    lost: isDiscoveryMode && prev.seenCount <= 1 ? false : isLost,
    gaveUp: isDiscoveryMode && prev.seenCount <= 1 ? false : isGaveUp,
    hintsUsed: isNoAidClean ? 0 : Math.max(1, params.hintsUsed),
    paceRatio: params.paceRatio ?? 1.0,
  });

  const mode1PrevClock = prev.retrievalV1?.[facet];
  const mode1ElapsedDays =
    mode1PrevClock?.tested && now >= mode1PrevClock.tested
      ? (now - mode1PrevClock.tested) / 86_400_000
      : undefined;
  const resolvedMode1Weight =
    typeof params.evidenceWeight === 'number' && Number.isFinite(params.evidenceWeight)
      ? params.evidenceWeight
      : resolveEvidenceQualityWeight({
          mode: 'mode1',
          difficulty: params.difficulty ?? (params.isHardCrucible ? 'hard' : 'adaptive'),
          choiceCount: params.choiceCount ?? 8,
          isSurvivalMode: params.isSurvivalMode,
          isSelectAll: (params.lockedCorrectTargets?.length ?? 0) >= 2,
          isIndependent: isNoAidClean,
          isAssisted: params.hintsUsed > 0 || Boolean(params.studied),
        }).weight;

  const mode1BaseAura3 = getAura3Base(params.char, prev, now);
  const mode1Ev = params.studied
    ? prev.aura3
    : recordAura3Mode1Evidence(mode1BaseAura3, {
        timestamp: now,
        promptType: isHiraganaPrompt ? 'hiragana' : 'english',
        clean: isNoAidClean,
        usedHint: params.hintsUsed > 0,
        lost: isLost,
        wrongAttempts: params.wrongAttempts,
        choiceCount: params.choiceCount ?? 8,
        isHardCrucible: Boolean(params.isHardCrucible),
        isConfuserTrap: Boolean(params.hasConfuserOnBoard),
        paceRatio: params.paceRatio,
        testedKeys: canLock ? lockedList : undefined,
        vocabWordKey:
          isHiraganaPrompt && params.masteredHiraganaWordKeys?.length
            ? params.masteredHiraganaWordKeys[0]
            : undefined,
        elapsedDays: mode1ElapsedDays,
        evidenceWeight: resolvedMode1Weight,
        attemptId: params.attemptId,
      });

  // Update target-specific recognition history (`recognitionPasses` / `misses` / `lastSeenAt` / `lastCleanAt`).
  // Strictly increments `recognitionPasses` (NEVER `independentRecallPasses`!) so MCQ recognition is
  // never conflated with independent active recall production.
  const nextTargetHistory: Record<string, Mode1TargetHistoryEntry> = {
    ...(prev.targetHistory ?? {}),
  };
  if (!params.studied) {
    const kanjiEntry = KANJI_BY_CHAR[params.char];
    const knownTargets = kanjiEntry ? buildKanjiAssociationTargets(kanjiEntry) : [];
    const resolveTargetMeta = (
      rawKey: string
    ): { targetId: string; kind: 'meaning' | 'reading' | 'word' } | null => {
      if (isHiraganaPrompt) {
        const cleanK = normKana(rawKey);
        if (!cleanK) return null;
        const readingMatch = knownTargets.find(
          (t) => t.kind === 'reading' && normKana(t.expectedCanonical) === cleanK
        );
        if (readingMatch) return { targetId: readingMatch.targetId, kind: 'reading' };
        const wordMatch = knownTargets.find(
          (t) =>
            t.kind === 'word' &&
            (t.expectedCanonical === rawKey.trim() || normKana(t.exampleReading ?? '') === cleanK)
        );
        if (wordMatch) return { targetId: wordMatch.targetId, kind: 'word' };
        return { targetId: `${params.char}:reading:${cleanK}`, kind: 'reading' };
      }
      const cleanM = normMeaning(rawKey);
      if (!cleanM) return null;
      return { targetId: `${params.char}:meaning:${cleanM}`, kind: 'meaning' };
    };

    const bumpTargetHistory = (
      meta: { targetId: string; kind: 'meaning' | 'reading' | 'word' },
      wasCleanRecognition: boolean,
      wasMissed: boolean
    ) => {
      const existing: Mode1TargetHistoryEntry = nextTargetHistory[meta.targetId] ?? {
        targetId: meta.targetId,
        kind: meta.kind,
        attempts: 0,
        recognitionPasses: 0,
        independentRecallPasses: 0,
        misses: 0,
        lastSeenAt: 0,
        lastCleanAt: 0,
      };
      const paceSample =
        typeof params.paceRatio === 'number' && params.paceRatio > 0
          ? Number(Math.max(0.35, Math.min(3.0, params.paceRatio)).toFixed(2))
          : undefined;
      nextTargetHistory[meta.targetId] = {
        ...existing,
        attempts: existing.attempts + 1,
        recognitionPasses: existing.recognitionPasses + (wasCleanRecognition ? 1 : 0),
        misses: existing.misses + (wasMissed ? 1 : 0),
        lastSeenAt: now,
        lastCleanAt: wasCleanRecognition ? now : existing.lastCleanAt,
        ewmaPaceRatio:
          paceSample !== undefined
            ? existing.ewmaPaceRatio && existing.ewmaPaceRatio > 0
              ? Number((existing.ewmaPaceRatio * 0.65 + paceSample * 0.35).toFixed(2))
              : paceSample
            : existing.ewmaPaceRatio,
      };
    };

    const touchedTargetIds = new Set<string>();
    if (canLock) {
      for (const rawKey of lockedList) {
        const meta = resolveTargetMeta(rawKey);
        if (!meta || touchedTargetIds.has(meta.targetId)) continue;
        touchedTargetIds.add(meta.targetId);
        bumpTargetHistory(meta, true, false);
      }
      if (isHiraganaPrompt && params.masteredHiraganaWordKeys) {
        for (const wKey of params.masteredHiraganaWordKeys) {
          const wordMeta = knownTargets.find(
            (t) =>
              t.kind === 'word' &&
              (t.expectedCanonical === wKey.trim() || normKana(t.exampleReading ?? '') === normKana(wKey))
          );
          if (wordMeta && !touchedTargetIds.has(wordMeta.targetId)) {
            touchedTargetIds.add(wordMeta.targetId);
            bumpTargetHistory({ targetId: wordMeta.targetId, kind: 'word' }, true, false);
          }
        }
      }
    }
    for (const rawKey of missedList) {
      const meta = resolveTargetMeta(rawKey);
      if (!meta || touchedTargetIds.has(meta.targetId)) continue;
      touchedTargetIds.add(meta.targetId);
      bumpTargetHistory(meta, false, true);
    }
  }

  const updated: KanjiProgress = {
    ...prev,
    seenCount: prev.seenCount + 1,
    correctCount: prev.correctCount + (solved ? 1 : 0),
    wrongCount: prev.wrongCount + params.wrongAttempts,
    skipCount: prev.skipCount + (isGaveUp ? 1 : 0),
    hintUsedCount: prev.hintUsedCount + params.hintsUsed,
    totalScore: prev.totalScore + params.score,
    bestScore: Math.max(prev.bestScore, params.score),
    recentScores: nextRecent,
    streak: isNoAidClean ? prev.streak + 1 : 0,
    lastSeenAt: now,
    consecutiveFailures: nextConsecutiveFailures,
    historicalStrugglePeak: nextHistoricalPeak,
    noAidCleanCount: prev.noAidCleanCount + (isNoAidClean ? 1 : 0),
    fastSolveCount: prev.fastSolveCount + (isFastSnap ? 1 : 0),
    kanjiXp: prev.kanjiXp + xpDelta,
    masteredMeanings,
    missedMeanings,
    masteredReadings,
    missedReadings,
    masteredHiraganaWords,
    targetHistory: nextTargetHistory,
    readingSeenCount: (prev.readingSeenCount ?? 0) + (isHiraganaPrompt ? 1 : 0),
    readingCorrectCount: (prev.readingCorrectCount ?? 0) + (isHiraganaPrompt && solved ? 1 : 0),
    readingWrongCount:
      (prev.readingWrongCount ?? 0) + (isHiraganaPrompt ? params.wrongAttempts : 0),
    sameDayRepeatCount,
    lastRepeatDate: solved ? today : prev.lastRepeatDate,
    mode1LossCount: (prev.mode1LossCount ?? 0) + (isLost ? 1 : 0),
    mode1GiveUpCount: (prev.mode1GiveUpCount ?? 0) + (isGaveUp ? 1 : 0),
    mode1ConsecutiveLosses: isLost ? (prev.mode1ConsecutiveLosses ?? 0) + 1 : 0,
    mode1FirstTryCorrect: (prev.mode1FirstTryCorrect ?? 0) + (isNoAidClean ? 1 : 0),
    mode1BetaAlpha: psychoNext.alpha,
    mode1BetaBeta: psychoNext.beta,
    mode1EwmaMisses: psychoNext.ewmaMisses,
    mode1EwmaPaceRatio: psychoNext.ewmaPaceRatio,
    retrievalV1: recordClock(prev, facet, now, psychoNext.stabilityDays, isNoAidClean),
    mode1FsrsStabilityDays: psychoNext.stabilityDays,
    mode1FsrsDifficulty: psychoNext.difficulty,
    mode1LastLossAt: isLost ? now : prev.mode1LastLossAt ?? 0,
    viterbiHistory: appendViterbiObs(prev, {
      timestamp: now,
      mode: 'mode1',
      correct: solved,
      wrongAttempts: params.wrongAttempts,
      lost: isLost,
      gaveUp: isGaveUp,
      usedHint: params.hintsUsed > 0 || (solved && !isNoAidClean && params.wrongAttempts === 0),
      paceRatio: params.paceRatio ?? 1.0,
      choiceCount: params.choiceCount ?? 8,
      isHardCrucible: params.isHardCrucible,
      stabilityDaysSnapshot: prev.retrievalV1?.[facet]?.stability ?? MODE2_PSYCHOMETRIC_CONFIG.initialStabilityDays,
    }),
  };
  if (mode1Ev) {
    updated.aura3 = finalizeAura3(params.char, updated, mode1Ev, now);
  }

  const nextSave: PlayerSaveData = {
    ...save,
    career: observe(save, params.char, now, {
      meaning: qualified && !isHiraganaPrompt,
      reading: qualified && isHiraganaPrompt,
      miss: isLost || params.wrongAttempts > 0,
    }),
    totalXp: save.totalXp + xpDelta,
    dailyStreak,
    lastActiveDate: activeDate,
    progress: {
      ...save.progress,
      [params.char]: updated,
    },
  };

  // Phase 0 LedgerEventDraft emission (facet-isolated: English meaning vs Hiragana reading)
  const prevClock = prev.retrievalV1?.[facet];
  const prevStability = prevClock?.stability ?? prev.mode1FsrsStabilityDays ?? 1.0;
  const elapsedDaysLast =
    prevClock?.tested && now >= prevClock.tested
      ? Number(((now - prevClock.tested) / 86_400_000).toFixed(4))
      : undefined;
  const priorR =
    typeof elapsedDaysLast === 'number'
      ? Number(fsrsRetrievability(elapsedDaysLast, prevStability).toFixed(4))
      : undefined;
  const isSelectAll = (params.lockedCorrectTargets?.length ?? 0) >= 2 || (params.testedMeanings?.length ?? 0) >= 2;
  const modality = params.studied
    ? 'passive_inspect'
    : isSelectAll
      ? 'select_all_k_m'
      : 'mcq_k';
  const engaged = computeEngagedActiveMs({
    rawElapsedMs: params.elapsedMs ?? 4000,
    modality,
  });
  const isDelayed = typeof elapsedDaysLast === 'number' && elapsedDaysLast >= 0.75;
  const tier = params.studied
    ? 'E0_EXPOSURE'
    : params.hintsUsed > 0
      ? 'E1_SCAFFOLDED'
      : isDelayed && !params.skipped
        ? 'E4_DELAYED_RECALL'
        : 'E2_RECOGNITION';
  const ledgerOutcome = params.studied
    ? 'exposed'
    : isLost || params.skipped
      ? 'failed'
      : params.hintsUsed > 0
        ? 'assisted'
        : params.wrongAttempts > 0
          ? 'recovered'
          : 'clean';
  const targetFacet = isHiraganaPrompt ? 'reading' : 'vocabulary';
  const primary = kanjiUri(params.char);
  const readingUris = isHiraganaPrompt
    ? (params.lockedCorrectTargets ?? []).map((r) => readingUri(params.char, 'kun', r))
    : [];
  const firstMissed = params.missedTargets?.[0];
  const twinConfused =
    firstMissed && firstMissed.length === 1 && areVisualTwinKanji(params.char, firstMissed)
      ? kanjiUri(firstMissed)
      : undefined;

  return attachLedgerDrafts(nextSave, {
    sessionId: `m1_${Math.floor(now / 1_800_000)}`,
    attemptIndexInSession: 1,
    attemptNumberOnItem: updated.seenCount,
    ts: now,
    arena: 'mode1_forge',
    contentRevision: 1,
    modality,
    choiceSpace: {
      k: params.choiceCount ?? 8,
      ...(isSelectAll ? { m: Math.max(2, params.testedMeanings?.length ?? 2) } : {}),
    },
    tier,
    outcome: ledgerOutcome,
    fsrsRating: isLost ? 'again' : params.wrongAttempts > 0 || params.hintsUsed > 0 ? 'hard' : 'good',
    wrongAttempts: params.wrongAttempts,
    aidsUsed: [
      ...(params.hintsUsed > 0 ? ['shop_hint'] : []),
      ...(params.studied ? ['study_first'] : []),
    ],
    primaryUri: primary,
    skillUris: [primary, ...readingUris, ...(twinConfused ? [twinConfused] : [])],
    facets: [
      {
        facet: targetFacet,
        uri: primary,
        elapsedDaysSinceLastTest: elapsedDaysLast,
        priorPredictedR: priorR,
        stabilityBefore: prevStability,
        stabilityAfter: psychoNext.stabilityDays,
      },
      ...(isDelayed
        ? [
            {
              facet: 'retention' as const,
              uri: primary,
              elapsedDaysSinceLastTest: elapsedDaysLast,
              priorPredictedR: priorR,
              stabilityBefore: prevStability,
              stabilityAfter: psychoNext.stabilityDays,
            },
          ]
        : []),
    ],
    activeMs: engaged.activeMs,
    elapsedMs: params.elapsedMs ?? 4000,
    timingProvenance: engaged.timingProvenance,
    ...(twinConfused
      ? { errorDiagnostics: { chosenDistractorUri: twinConfused, confusionKind: 'visual_twin' } }
      : {}),
  });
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
    /** Actual elapsed typing time in ms (never fabricates 4200ms when provided). */
    elapsedMs?: number;
    /** True when the entry required fuzzy correction / suggestion confirmation. */
    isFuzzyOrAssisted?: boolean;
    attemptId?: string;
    nowMs?: number;
  }
): PlayerSaveData {
  const now = params.nowMs ?? Date.now();
  const prev = normalizeKanjiProgress(params.char, save.progress[params.char]);
  const isCleanExact = params.isPerfectScript && !params.isFuzzyOrAssisted;
  const realElapsedMs =
    typeof params.elapsedMs === 'number' && Number.isFinite(params.elapsedMs) && params.elapsedMs > 0
      ? Math.round(params.elapsedMs)
      : 4200;

  // §K: Fuzzy/assisted entries NEVER mark readings or unrelated words as mastered/typed!
  const typedReadings =
    isCleanExact && params.kind === 'reading' && !prev.typedReadings.includes(params.canonicalId)
      ? [...prev.typedReadings, params.canonicalId]
      : prev.typedReadings;

  const masteredReadings =
    isCleanExact && params.kind === 'reading' && !(prev.masteredReadings ?? []).includes(params.canonicalId)
      ? [...(prev.masteredReadings ?? []), params.canonicalId]
      : (prev.masteredReadings ?? []);

  const missedReadings =
    isCleanExact && params.kind === 'reading'
      ? (prev.missedReadings ?? []).filter((r) => r.trim() !== params.canonicalId.trim())
      : (prev.missedReadings ?? []);

  const typedWordIds =
    isCleanExact && params.kind === 'word' && !prev.typedWordIds.includes(params.canonicalId)
      ? [...prev.typedWordIds, params.canonicalId]
      : prev.typedWordIds;

  const discoveredWordIds =
    isCleanExact && params.kind === 'word' && !save.discoveredWordIds.includes(params.canonicalId)
      ? [...save.discoveredWordIds, params.canonicalId]
      : save.discoveredWordIds;

  const xpDelta = applyRankXpBonus(
    Math.max(0, Math.round(params.xpAwarded)),
    save,
    'forge'
  );
  const { dailyStreak, activeDate } = computeNextDailyStreak(
    save.lastActiveDate,
    save.dailyStreak,
    now
  );

  const forgeW = resolveEvidenceQualityWeight({
    mode: 'mode1_typing',
    isIndependent: isCleanExact,
    isAssisted: !isCleanExact,
  });

  const forgeEv = recordAura3ForgeEvidence(getAura3Base(params.char, prev, now), {
    timestamp: now,
    clean: isCleanExact,
    targetKey: params.canonicalId,
    readingKey: params.kind === 'reading' ? params.canonicalId : undefined,
    wordKey: params.kind === 'word' ? params.canonicalId : undefined,
    paceRatio: isCleanExact ? 0.78 : 1.05,
    evidenceWeight: forgeW.weight,
    attemptId: params.attemptId,
  });

  const updated: KanjiProgress = {
    ...prev,
    kanjiXp: prev.kanjiXp + xpDelta,
    typedReadings,
    typedWordIds,
    masteredReadings,
    missedReadings,
    forgePerfectEntries: prev.forgePerfectEntries + (isCleanExact ? 1 : 0),
    lastForgeRound: save.roundCounter,
    lastForgeAt: now,
    viterbiHistory: appendViterbiObs(prev, {
      timestamp: now,
      mode: 'typebar',
      correct: isCleanExact,
      wrongAttempts: isCleanExact ? 0 : 1,
      lost: false,
      usedHint: !isCleanExact,
      paceRatio: isCleanExact ? 0.78 : 1.05,
      choiceCount: 64,
      stabilityDaysSnapshot: prev.mode1FsrsStabilityDays,
    }),
  };
  updated.aura3 = finalizeAura3(params.char, updated, forgeEv, now);

  const nextSave: PlayerSaveData = {
    ...save,
    career: observe(save, params.char, now, { production: isCleanExact }),
    totalXp: save.totalXp + xpDelta,
    dailyStreak,
    lastActiveDate: activeDate,
    discoveredWordIds,
    progress: {
      ...save.progress,
      [params.char]: updated,
    },
  };
  const engaged = computeEngagedActiveMs({ rawElapsedMs: realElapsedMs, modality: 'typed_kana' });
  const primary = params.kind === 'word' && params.canonicalId ? wordUri(params.canonicalId) : kanjiUri(params.char);
  return attachLedgerDrafts(nextSave, {
    sessionId: `forge_${Math.floor(now / 1_800_000)}`,
    attemptIndexInSession: 1,
    attemptNumberOnItem: updated.forgePerfectEntries + 1,
    ts: now,
    arena: 'mode1_golden_recall',
    contentRevision: 1,
    modality: 'typed_kana',
    tier: isCleanExact ? 'E3_PRODUCTION' : 'E1_SCAFFOLDED',
    outcome: isCleanExact ? 'clean' : 'recovered',
    wrongAttempts: isCleanExact ? 0 : 1,
    aidsUsed: isCleanExact ? [] : ['fuzzy_suggestion'],
    primaryUri: primary,
    skillUris: [primary, kanjiUri(params.char)],
    facets: [
      { facet: params.kind === 'reading' ? 'reading' : 'vocabulary', uri: primary },
    ],
    activeMs: engaged.activeMs,
    elapsedMs: realElapsedMs,
    timingProvenance: engaged.timingProvenance,
  });
}

/**
 * K1: Records one authoritative round-first Mode 1 Active Recall typing attempt.
 * Consumes one ordinary round, tracks target-specific history, uses typing-specific par,
 * and logs exactly ONE Aura 3.0 + Ledger event (zero post-choice duplication!).
 */
export function applyActiveRecallOutcome(
  save: PlayerSaveData,
  params: {
    target: Mode1ActiveRecallTarget;
    clean: boolean;
    gaveUp?: boolean;
    hadTypoBeforeSuccess?: boolean;
    wrongAttempts: number;
    elapsedMs: number;
    difficulty?: 'discovery' | 'guided' | 'adaptive' | 'hard';
    isSurvivalMode?: boolean;
    /** Optional locked session stakes evidence weight (synced to Setup Preview!). */
    evidenceWeight?: number;
    /** Authoritative resolved target ID actually answered (e.g. "生:kun:いきる" or "生:word:生活"). */
    resolvedTargetId?: string;
    /** Authoritative canonical form actually answered (preserves typed sense identity!). */
    resolvedForm?: string;
    /** Authoritative association kind actually submitted by the learner (open recall). */
    resolvedKind?: 'reading' | 'word' | 'meaning';
    /** True when the learner unambiguously hit the optional Meaning-Diversity Bonus. */
    bonusAwarded?: boolean;
    attemptId?: string;
    nowMs?: number;
  }
): PlayerSaveData {
  const now = params.nowMs ?? Date.now();
  const { target } = params;
  const prev = normalizeKanjiProgress(target.kanjiChar, save.progress[target.kanjiChar]);

  // Strict idempotency guard: replaying the exact same attemptId must never double XP,
  // targetHistory counts, FSRS updates, Mercury evidence, or ledger events!
  if (params.attemptId && prev.aura3?.recentAttemptIds?.includes(params.attemptId)) {
    return save;
  }

  const parMs = computeTypingParMs(target);
  const realElapsed = Math.max(400, Math.min(120_000, Math.round(params.elapsedMs || parMs)));
  const paceRatio = Number(Math.max(0.35, Math.min(3.0, realElapsed / parMs)).toFixed(2));
  const isCleanIndependent = Boolean(
    params.clean && !params.gaveUp && !params.hadTypoBeforeSuccess && params.wrongAttempts === 0
  );
  const isRecovered = Boolean(params.clean && !isCleanIndependent);
  const isLost = Boolean(!params.clean || params.gaveUp);

  const effectiveTargetId =
    params.clean && params.resolvedTargetId ? params.resolvedTargetId : target.targetId;
  const effectiveForm =
    params.clean && params.resolvedForm ? params.resolvedForm : target.expectedCanonical;
  const effectiveKind =
    params.clean && params.resolvedKind ? params.resolvedKind : target.kind;

  const facet: 'reading' | 'meaning' = effectiveKind === 'meaning' ? 'meaning' : 'reading';
  const prevClock = prev.retrievalV1?.[facet];
  const elapsedDays =
    prevClock?.tested && now >= prevClock.tested
      ? (now - prevClock.tested) / 86_400_000
      : undefined;

  const psychoNext = updateMode1KanjiPsychometrics({
    nowMs: now,
    facet,
    prev,
    wrongAttempts: params.wrongAttempts,
    lost: isLost,
    gaveUp: Boolean(params.gaveUp),
    hintsUsed: isRecovered ? 1 : 0,
    paceRatio,
  });

  const prevHist = prev.targetHistory ?? {};
  const prevEntry: Mode1TargetHistoryEntry = prevHist[effectiveTargetId] ?? {
    targetId: effectiveTargetId,
    kind: effectiveKind,
    attempts: 0,
    recognitionPasses: 0,
    independentRecallPasses: 0,
    misses: 0,
    lastSeenAt: 0,
    lastCleanAt: 0,
  };
  const nextEntry: Mode1TargetHistoryEntry = {
    ...prevEntry,
    attempts: prevEntry.attempts + 1,
    independentRecallPasses: prevEntry.independentRecallPasses + (isCleanIndependent ? 1 : 0),
    misses: prevEntry.misses + (!params.clean || params.wrongAttempts > 0 ? 1 : 0),
    lastSeenAt: now,
    lastCleanAt: isCleanIndependent ? now : prevEntry.lastCleanAt,
    ewmaPaceRatio:
      prevEntry.ewmaPaceRatio && prevEntry.ewmaPaceRatio > 0
        ? Number((prevEntry.ewmaPaceRatio * 0.65 + paceRatio * 0.35).toFixed(2))
        : paceRatio,
  };

  const fallbackW = resolveEvidenceQualityWeight({
    mode: 'mode1_typing',
    difficulty: params.difficulty ?? 'adaptive',
    isSurvivalMode: params.isSurvivalMode,
    isIndependent: isCleanIndependent,
    isAssisted: isRecovered,
  });
  const effectiveWeight = isCleanIndependent
    ? typeof params.evidenceWeight === 'number' && Number.isFinite(params.evidenceWeight)
      ? params.evidenceWeight
      : fallbackW.weight
    : 0;

  const baseAura = getAura3Base(target.kanjiChar, prev, now);
  const nextAuraEv = isCleanIndependent
    ? recordAura3ForgeEvidence(baseAura, {
        timestamp: now,
        clean: true,
        targetKey: effectiveTargetId,
        readingKey: effectiveKind === 'reading' ? effectiveForm : undefined,
        wordKey: effectiveKind === 'word' ? effectiveForm : undefined,
        paceRatio,
        elapsedDays,
        evidenceWeight: effectiveWeight,
        attemptId: params.attemptId,
      })
    : recordAura3Mode1Evidence(baseAura, {
        timestamp: now,
        promptType: effectiveKind === 'meaning' ? 'english' : 'hiragana',
        clean: false,
        usedHint: isRecovered,
        lost: isLost,
        wrongAttempts: Math.max(params.wrongAttempts, params.clean ? 0 : 1),
        choiceCount: 64,
        paceRatio,
        elapsedDays,
        evidenceWeight: 0,
        attemptId: params.attemptId,
      });

  const typedReadings =
    isCleanIndependent && effectiveKind === 'reading' && !prev.typedReadings.includes(effectiveForm)
      ? [...prev.typedReadings, effectiveForm]
      : prev.typedReadings;
  const masteredReadings =
    isCleanIndependent && effectiveKind === 'reading' && !(prev.masteredReadings ?? []).includes(effectiveForm)
      ? [...(prev.masteredReadings ?? []), effectiveForm]
      : (prev.masteredReadings ?? []);
  const typedWordIds =
    isCleanIndependent && effectiveKind === 'word' && !prev.typedWordIds.includes(effectiveForm)
      ? [...prev.typedWordIds, effectiveForm]
      : prev.typedWordIds;
  const masteredHiraganaWords =
    isCleanIndependent && effectiveKind === 'word' && !(prev.masteredHiraganaWords ?? []).includes(effectiveForm)
      ? [...(prev.masteredHiraganaWords ?? []), effectiveForm]
      : (prev.masteredHiraganaWords ?? []);
  const masteredMeaningsLower = new Set(prev.masteredMeanings.map((m) => m.toLowerCase().trim()));
  const masteredMeanings =
    isCleanIndependent &&
    effectiveKind === 'meaning' &&
    !masteredMeaningsLower.has(effectiveForm.toLowerCase().trim())
      ? [...prev.masteredMeanings, effectiveForm]
      : prev.masteredMeanings;

  const diversityBonusXp = isCleanIndependent && params.bonusAwarded ? 20 : 0;
  const xpDelta = isCleanIndependent
    ? applyRankXpBonus(Math.round(80 * effectiveWeight) + diversityBonusXp, save, 'forge')
    : isRecovered
      ? applyRankXpBonus(20, save, 'forge')
      : 0;
  const { dailyStreak, activeDate } = computeNextDailyStreak(save.lastActiveDate, save.dailyStreak, now);

  const updated: KanjiProgress = {
    ...prev,
    seenCount: prev.seenCount + 1,
    correctCount: prev.correctCount + (isCleanIndependent ? 1 : 0),
    wrongCount: prev.wrongCount + params.wrongAttempts,
    skipCount: prev.skipCount + (params.gaveUp ? 1 : 0),
    readingSeenCount: (prev.readingSeenCount ?? 0) + (facet === 'reading' ? 1 : 0),
    readingCorrectCount: (prev.readingCorrectCount ?? 0) + (facet === 'reading' && isCleanIndependent ? 1 : 0),
    readingWrongCount: (prev.readingWrongCount ?? 0) + (facet === 'reading' ? params.wrongAttempts : 0),
    lastSeenAt: now,
    kanjiXp: prev.kanjiXp + xpDelta,
    typedReadings,
    typedWordIds,
    masteredReadings,
    masteredHiraganaWords,
    masteredMeanings,
    forgePerfectEntries: prev.forgePerfectEntries + (isCleanIndependent ? 1 : 0),
    targetHistory: { ...prevHist, [effectiveTargetId]: nextEntry },
    mode1BetaAlpha: psychoNext.alpha,
    mode1BetaBeta: psychoNext.beta,
    mode1EwmaMisses: psychoNext.ewmaMisses,
    mode1EwmaPaceRatio: psychoNext.ewmaPaceRatio,
    retrievalV1: recordClock(prev, facet, now, psychoNext.stabilityDays, isCleanIndependent),
    mode1FsrsStabilityDays: psychoNext.stabilityDays,
    mode1FsrsDifficulty: psychoNext.difficulty,
    viterbiHistory: appendViterbiObs(prev, {
      timestamp: now,
      mode: 'typebar',
      correct: params.clean,
      wrongAttempts: params.wrongAttempts,
      lost: isLost,
      usedHint: isRecovered,
      paceRatio,
      choiceCount: 64,
      stabilityDaysSnapshot: prevClock?.stability ?? prev.mode1FsrsStabilityDays,
    }),
  };
  updated.aura3 = finalizeAura3(target.kanjiChar, updated, nextAuraEv, now);

  const nextSave: PlayerSaveData = {
    ...save,
    career: observe(save, target.kanjiChar, now, { production: isCleanIndependent, miss: !params.clean }),
    totalXp: save.totalXp + xpDelta,
    dailyStreak,
    lastActiveDate: activeDate,
    progress: { ...save.progress, [target.kanjiChar]: updated },
  };
  const engaged = computeEngagedActiveMs({ rawElapsedMs: realElapsed, modality: 'typed_kana' });
  const primary = kanjiUri(target.kanjiChar);
  const demonstratedWordUri =
    effectiveKind === 'word' && effectiveForm && effectiveForm !== target.kanjiChar
      ? wordUri(effectiveForm)
      : null;
  const skillUris = demonstratedWordUri ? [primary, demonstratedWordUri] : [primary];
  const facets: Array<{ facet: 'vocabulary' | 'reading'; uri: string }> = [
    {
      facet: effectiveKind === 'meaning' ? 'vocabulary' : 'reading',
      uri: primary,
    },
  ];
  if (demonstratedWordUri) {
    facets.push({ facet: 'vocabulary', uri: demonstratedWordUri });
  }
  return attachLedgerDrafts(nextSave, {
    sessionId: `m1_recall_${Math.floor(now / 1_800_000)}`,
    attemptIndexInSession: 1,
    attemptNumberOnItem: nextEntry.attempts,
    ts: now,
    arena: 'mode1_golden_recall',
    contentRevision: 1,
    modality: 'typed_kana',
    tier: isCleanIndependent ? 'E3_PRODUCTION' : isRecovered ? 'E1_SCAFFOLDED' : 'E2_RECOGNITION',
    outcome: isCleanIndependent ? 'clean' : isRecovered ? 'recovered' : 'failed',
    wrongAttempts: params.wrongAttempts,
    aidsUsed: isRecovered ? ['typo_suggestion'] : [],
    primaryUri: primary,
    skillUris,
    facets,
    activeMs: engaged.activeMs,
    elapsedMs: realElapsed,
    parMs,
    timingProvenance: engaged.timingProvenance,
  });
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
  const xpDelta = applyRankXpBonus(
    computeMode2MasteryXp({
      score: params.score,
      skipped: params.skipped,
      isNewSentence,
      usedRomaji: Boolean(params.usedRomaji),
      dailyStreak,
    }),
    save,
    'mode2'
  );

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
    viterbiHistory: appendViterbiObs(prev, {
      timestamp: now,
      mode: 'mode2',
      correct: solved,
      wrongAttempts: wrongs,
      lost: params.skipped,
      gaveUp: params.skipped,
      usedHint: Boolean(params.usedHint || params.usedRomaji),
      paceRatio: 1.0,
      choiceCount: 12,
      stabilityDaysSnapshot: prev.mode2FsrsStabilityDays,
    }),
  };

  return {
    ...save,
    career: observe(save, params.char, now, { context: isNoAidClean && params.score > 0, miss: !solved || wrongs > 0 }),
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
    lost?: boolean;
    xpEarned?: number;
    nowMs?: number;
    genre?: RescueGenre;
    clueType?: RescueClueType;
    meaningKey?: string;
    featuredWord?: string;
    sentenceIdsSeen?: string[];
    confusedChars?: string[];
    sameSessionBrief?: boolean;
    elapsedMs?: number;
    gridSize?: number;
    blitzFormat?: RescueBlitzFormat;
    sentenceId?: string;
    vocabSurface?: string;
    isKanaOnly?: boolean;
    constituentReadings?: ConstituentKanjiReading[];
    difficultyLevel?: number;
    hasConfuserOnBoard?: boolean;
    typedInput?: boolean;
    audioFirst?: boolean;
    englishHidden?: boolean;
    testsStandaloneMeaning?: boolean;
  }
): PlayerSaveData {
  const now = params.nowMs ?? Date.now();
  const { outcome } = classifyRescueAttempt({
    isCorrect: !params.lost && params.score > 0, wrongTaps: params.wrongTaps,
    timedOut: params.timedOut, sameSessionBrief: params.sameSessionBrief,
  });
  const isLost = outcome === 'failed';
  const redeemed = !isLost;
  const isSameSessionAssisted = outcome === 'assisted';
  const isCleanIndependent = outcome === 'clean';
  const isRecoveredPass = outcome === 'recovered';
  const blitzFormat: RescueBlitzFormat | undefined = params.blitzFormat;
  const isReadingChallenge = blitzFormat === 'reading_challenge';
  const isTransferFormat = blitzFormat === 'format2_transfer';
  const source = params.sentenceId && save.rescueSentences?.items.find(item =>
    item.id === params.sentenceId && !item.deletedAt && item.vocabSurface === params.vocabSurface);
  const sourceDetails = source ? {
    sentenceId: source.id, vocabReading: source.vocabReading,
    meaningKey: source.meaningKey, featuredWord: source.vocabSurface,
  } : {};

  const { dailyStreak, activeDate } = computeNextDailyStreak(
    save.lastActiveDate,
    save.dailyStreak,
    now
  );

  const rawXp = isLost
    ? 0
    : typeof params.xpEarned === 'number'
      ? Math.max(0, Math.round(params.xpEarned))
      : computeSpecializedMasteryXp({
          score: params.score,
          timedOut: false,
          isFastSolve: params.isFastSolve,
          dailyStreak,
        });
  const xpDelta = isLost ? 0 : applyRankXpBonus(rawXp, save, 'specialized');

  // Helper: update recallStats strictly distinguishing clean first-attempt vs recovered wrong-then-right!
  const updateSavedSentenceRecall = (baseSave: PlayerSaveData): PlayerSaveData => {
    if (!params.sentenceId || !baseSave.rescueSentences || isSameSessionAssisted) {
      return baseSave;
    }
    const items = baseSave.rescueSentences.items;
    const idx = items.findIndex((it) => it.id === params.sentenceId && !it.deletedAt);
    if (idx < 0) return baseSave;
    const cur = items[idx];
    // Transfer can blank a different constituent of the same saved word.
    // Keep that evidence in the tested target's history and ledger only.
    if (isTransferFormat && cur.targetKanji !== params.char) return baseSave;
    const rs = { ...cur.recallStats };
    if (isRecoveredPass) {
      rs.recoveredPasses = (rs.recoveredPasses ?? 0) + 1;
    } else if (isReadingChallenge) {
      if (isCleanIndependent) rs.readingPasses += 1;
      else rs.readingFails += 1;
    } else if (isTransferFormat) {
      if (isCleanIndependent) rs.transferPasses += 1;
      else rs.transferFails += 1;
    } else {
      if (isCleanIndependent) rs.clozePasses += 1;
      else rs.clozeFails += 1;
    }
    if (isCleanIndependent) {
      rs.lastIndependentlyRecalledAt = now;
    }
    const nextItems = [...items];
    nextItems[idx] = { ...cur, recallStats: rs, updatedAt: now };
    return {
      ...baseSave,
      rescueSentences: { schema: 1, items: nextItems },
    };
  };

  // KANA-ONLY VOCABULARY: record word-level ledger evidence + sentence recallStats
  // without inventing a fake kanji entry inside save.progress!
  if (params.isKanaOnly && params.vocabSurface) {
    const rawElapsedMs =
      typeof params.elapsedMs === 'number' && Number.isFinite(params.elapsedMs) && params.elapsedMs > 0
        ? Math.round(params.elapsedMs)
        : 3200;
    const engaged = computeEngagedActiveMs({ rawElapsedMs, modality: 'mcq_k' });
    const wUri = wordUri(params.vocabSurface);
    let kanaSave = updateSavedSentenceRecall({
      ...save,
      totalXp: save.totalXp + xpDelta,
      dailyStreak,
      lastActiveDate: activeDate,
    });
    return attachLedgerDrafts(kanaSave, {
      sessionId: `rescue_${Math.floor(now / 1_800_000)}`,
      attemptIndexInSession: 1,
      attemptNumberOnItem: 1,
      ts: now,
      arena: 'specialized_rescue',
      contentRevision: 3,
      modality: 'mcq_k',
      choiceSpace: { k: params.gridSize ?? 10 },
      tier: isSameSessionAssisted ? 'E1_SCAFFOLDED' : 'E2_RECOGNITION',
      outcome,
      fsrsRating: isLost ? 'again' : isSameSessionAssisted || isRecoveredPass ? 'hard' : 'good',
      wrongAttempts: params.wrongTaps,
      aidsUsed: isSameSessionAssisted ? ['same_session_brief'] : [],
      primaryUri: wUri,
      facets: [{ facet: isReadingChallenge ? 'reading' : 'vocabulary', uri: wUri }],
      rescueDiagnostics: {
        ...(params.genre ? { genre: params.genre } : {}),
        clueType: isReadingChallenge ? 'reading_challenge' : 'sentence_cloze',
        ...sourceDetails,
      },
      activeMs: engaged.activeMs,
      elapsedMs: rawElapsedMs,
      timingProvenance: engaged.timingProvenance,
    });
  }

  const prev = normalizeKanjiProgress(params.char, save.progress[params.char]);
  const normalizedRecentScore = isLost ? 0 : Math.min(100, Math.round((params.score / 125) * 100));
  const nextRecent = [...prev.recentScores, normalizedRecentScore].slice(-5);

  // Synchronize redemption or lapse strictly into active Mode 1 Bayesian/EWMA/FSRS memory
  // (Legacy Mode 2 archival metrics are preserved untouched per CP-0.9).
  // STRICT FACET SEPARATION:
  //   - Reading Challenge assesses contextual READING only (never inflates meaning FSRS/Beta!).
  //   - Format 1 Cloze credits ONLY the blanked target kanji's recognition/meaning facet.
  //   - Format 2 Transfer credits transfer/context clock without duplicating meaning credit.
  const cfg = MODE2_PSYCHOMETRIC_CONFIG;
  const prevM1A = prev.mode1BetaAlpha ?? cfg.priorAlpha;
  const prevM1B = prev.mode1BetaBeta ?? cfg.priorBeta;
  const prevM1S = prev.mode1FsrsStabilityDays ?? cfg.initialStabilityDays;

  const cleanRescue = isCleanIndependent;
  const m1AlphaNext = isReadingChallenge
    ? prevM1A
    : Number(
        (
          prevM1A +
          (cleanRescue ? 1.65 : isRecoveredPass ? 0.35 : isSameSessionAssisted ? 0.35 : 0)
        ).toFixed(3)
      );
  const m1BetaNext = isReadingChallenge
    ? prevM1B
    : Number(
        (isLost
          ? prevM1B + 0.9
          : cleanRescue
            ? Math.max(cfg.priorBeta * 0.85, prevM1B * 0.72)
            : isRecoveredPass
              ? Number((prevM1B + 0.15).toFixed(3))
              : Math.max(cfg.priorBeta * 0.95, prevM1B * 0.94)
        ).toFixed(3)
      );

  const m1EwmaNext = isReadingChallenge
    ? prev.mode1EwmaMisses ?? 0
    : Number(
        (isLost
          ? (prev.mode1EwmaMisses ?? 0) * (1 - cfg.ewmaLambda) + 2.5 * cfg.ewmaLambda
          : cleanRescue
            ? Math.min(0.85, (prev.mode1EwmaMisses ?? 0) * 0.42)
            : isRecoveredPass
              ? Math.min(1.4, (prev.mode1EwmaMisses ?? 0) * 0.86 + params.wrongTaps * 0.12)
              : Math.min(1.4, (prev.mode1EwmaMisses ?? 0) * 0.88)
        ).toFixed(3)
      );

  // Update Rescue Mode 2.0 persistent history (genres, clues, meanings, seenSentenceIds, confusionCounts)
  const effectiveClueType: RescueClueType | undefined =
    params.clueType ??
    (blitzFormat === 'format2_transfer'
      ? 'transfer_cloze'
      : blitzFormat === 'reading_challenge'
        ? 'reading_challenge'
        : blitzFormat === 'format1_cloze'
          ? 'sentence_cloze'
          : undefined);

  const nextRescueItem = updateRescueItemHistory(save.rescueHistory?.[params.char], {
    char: params.char,
    redeemed,
    independent: !isSameSessionAssisted && redeemed,
    clean: isCleanIndependent,
    genre: params.genre,
    clueType: effectiveClueType,
    meaningKey: isReadingChallenge || isTransferFormat ? undefined : params.meaningKey,
    sentenceIdsSeen: params.sentenceIdsSeen,
    confusedChars: params.confusedChars,
    blitzFormat,
    sentenceId: params.sentenceId,
    vocabSurface: params.vocabSurface,
    nowMs: now,
  });

  // Fold observed sprint confusions into AI.RI recurringConfusions for Studio D + live coaching
  const baseAiri = normalizeAiriMemory(save.airiMemory);
  let nextConfusions: AiriConfusionRecord[] = baseAiri.recurringConfusions;
  const uniqueConfused = Array.from(
    new Set((params.confusedChars ?? []).filter((ch) => ch && ch !== params.char))
  );
  if (uniqueConfused.length > 0) {
    const confCopy = [...baseAiri.recurringConfusions];
    for (const dChar of uniqueConfused) {
      const idx = confCopy.findIndex((c) => c.char === params.char && c.confusedWith === dChar);
      if (idx >= 0) {
        confCopy[idx] = {
          ...confCopy[idx],
          count: confCopy[idx].count + 1,
          lastAt: now,
        };
      } else {
        confCopy.push({ char: params.char, confusedWith: dChar, count: 1, lastAt: now });
      }
    }
    nextConfusions = confCopy.slice(-80);
  }
  // A single choice tests recognition, never production. Keep the reading clock
  // isolated from meaning stability, general lastSeenAt, recovery and writing.
  const nextProgressMap = { ...save.progress };
  const ledgerFacets: Array<{ facet: 'reading' | 'transfer' | 'retention'; uri: string }> = [];
  let primary = kanjiUri(params.char);
  let recordKanjiHistory = true;
  if (isReadingChallenge) {
    const parts = params.constituentReadings ?? [];
    const whole = parts.find(c => c.isWholeWordIrregular && c.reading);
    const surface = params.vocabSurface || params.featuredWord || whole?.char;
    const assessed = new Set<string>();
    const uris = new Set<string>();
    if (!whole) {
      for (const part of parts) {
        if (!part.verifiedInWord || !part.reading || !KANJI_BY_CHAR[part.char] ||
            !(surface ? surface.includes(part.char) : part.char === params.char)) continue;
        const kind = part.readingType === 'on' || part.readingType === 'kun' ? part.readingType : 'word';
        uris.add(readingUri(part.char, kind, part.reading));
        if (assessed.has(part.char)) continue;
        assessed.add(part.char);
        // A miss on the whole word cannot diagnose an individual constituent.
        if (!isCleanIndependent && part.char !== params.char) continue;
        const before = normalizeKanjiProgress(part.char, save.progress[part.char]);
        const prevReadClock = before.retrievalV1?.reading;
        const readElapsedDays =
          prevReadClock?.tested && now >= prevReadClock.tested
            ? (now - prevReadClock.tested) / 86_400_000
            : undefined;
        const partBaseEv = getAura3Base(part.char, before, now);
        const partCtxId = params.sentenceId ?? (source ? source.id : undefined);
        const partIsNovelContext = Boolean(partCtxId && !partBaseEv.context.contextIds.includes(partCtxId));
        const partIsNovelWord = Boolean(surface && !partBaseEv.reading.vocabWordKeys.includes(surface));
        const partEv = recordAura3RescueEvidence(partBaseEv, {
          timestamp: now,
          clean: isCleanIndependent,
          usedHint: isSameSessionAssisted,
          lost: isLost,
          wrongAttempts: params.wrongTaps,
          contextId: partCtxId,
          wordKey: surface,
          senseKey: params.meaningKey,
          readingTestedKeys: [part.reading],
          isHardReading: true,
          isConfuserTrap: Boolean(params.hasConfuserOnBoard),
          isUnfamiliar: partIsNovelWord || partIsNovelContext,
          isJpOnly: Boolean(params.englishHidden),
          paceRatio: params.isFastSolve ? 0.75 : isLost ? 1.85 : 1.05,
          elapsedDays: readElapsedDays,
          hadPriorStruggle:
            (before.mode1LossCount ?? 0) >= 1 ||
            (before.wrongCount ?? 0) >= 2 ||
            (before.consecutiveFailures ?? 0) >= 2 ||
            (before.historicalStrugglePeak ?? 0) >= 2 ||
            (before.aura3?.eclipse.verifiedStruggleOrigin ?? false),
        });
        const nextPart: KanjiProgress = {
          ...before,
          readingSeenCount: (before.readingSeenCount ?? 0) + 1,
          readingCorrectCount: (before.readingCorrectCount ?? 0) + Number(isCleanIndependent),
          readingWrongCount: (before.readingWrongCount ?? 0) + Number(isLost),
          ...(isCleanIndependent ? {
            retrievalV1: recordClock(before, 'reading', now, before.retrievalV1?.reading?.stability ?? cfg.initialStabilityDays, true),
          } : {}),
        };
        nextPart.aura3 = finalizeAura3(part.char, nextPart, partEv, now);
        nextProgressMap[part.char] = nextPart;
      }
    }
    recordKanjiHistory = assessed.has(params.char);
    if (!recordKanjiHistory && surface) primary = wordUri(surface);
    if (!uris.size) uris.add(whole && surface ? readingUri(surface, 'word', whole.reading) : primary);
    for (const uri of uris) ledgerFacets.push({ facet: 'reading', uri });
  } else if (isTransferFormat) {
    ledgerFacets.push({ facet: 'transfer', uri: primary });
    const prevCtxClock = prev.retrievalV1?.context;
    const ctxElapsedDays =
      prevCtxClock?.tested && now >= prevCtxClock.tested
        ? (now - prevCtxClock.tested) / 86_400_000
        : undefined;
    const transferBaseEv = getAura3Base(params.char, prev, now);
    const transferCtxId = params.sentenceId ?? (source ? source.id : undefined);
    const transferWordKey = params.vocabSurface ?? params.featuredWord;
    const transferIsNovelContext = Boolean(
      transferCtxId && !transferBaseEv.context.contextIds.includes(transferCtxId)
    );
    const transferIsNovelWord = Boolean(
      transferWordKey && !transferBaseEv.context.wordKeys.includes(transferWordKey)
    );
    const transferEv = recordAura3RescueEvidence(transferBaseEv, {
      timestamp: now,
      clean: isCleanIndependent,
      usedHint: isSameSessionAssisted,
      lost: isLost,
      wrongAttempts: params.wrongTaps,
      contextId: transferCtxId,
      wordKey: transferWordKey,
      senseKey: params.meaningKey,
      isConfuserTrap: Boolean(params.hasConfuserOnBoard),
      isUnfamiliar: transferIsNovelWord || transferIsNovelContext,
      isJpOnly: Boolean(params.englishHidden),
      typedTargetKey: params.typedInput ? (params.vocabSurface ?? params.char) : undefined,
      audioFirstLevel: params.audioFirst
        ? (params.difficultyLevel ?? 1) >= 3
          ? 'rich_speech'
          : 'unfamiliar_sentence'
        : undefined,
      audioFirstHeard: Boolean(params.audioFirst),
      audioFirstTranscriptHidden: Boolean(params.audioFirst),
      paceRatio: params.isFastSolve ? 0.75 : isLost ? 1.85 : 1.05,
      elapsedDays: ctxElapsedDays,
      hadPriorStruggle:
        (prev.mode1LossCount ?? 0) >= 1 ||
        (prev.wrongCount ?? 0) >= 2 ||
        (prev.consecutiveFailures ?? 0) >= 2 ||
        (prev.historicalStrugglePeak ?? 0) >= 2 ||
        (prev.aura3?.eclipse.verifiedStruggleOrigin ?? false),
    });
    const nextTransfer: KanjiProgress = {
      ...prev,
      ...(isCleanIndependent ? {
        retrievalV1: recordClock(prev, 'context', now, prev.retrievalV1?.context?.stability ?? cfg.initialStabilityDays, true),
      } : {}),
    };
    nextTransfer.aura3 = finalizeAura3(params.char, nextTransfer, transferEv, now);
    nextProgressMap[params.char] = nextTransfer;
  } else {
    const prevMeanClock = prev.retrievalV1?.meaning;
    const meanElapsedDays =
      prevMeanClock?.tested && now >= prevMeanClock.tested
        ? (now - prevMeanClock.tested) / 86_400_000
        : undefined;
    const hasGenuinePriorStruggle =
      (prev.mode1LossCount ?? 0) >= 1 ||
      (prev.wrongCount ?? 0) >= 2 ||
      (prev.consecutiveFailures ?? 0) >= 2 ||
      (prev.historicalStrugglePeak ?? 0) >= 2 ||
      (prev.aura3?.eclipse.verifiedStruggleOrigin ?? false);
    const nextHistoricalPeak =
      isLost || params.wrongTaps >= 2
        ? Math.max(prev.historicalStrugglePeak, prev.consecutiveFailures + Number(isLost), 2)
        : prev.historicalStrugglePeak;
    const rescueBaseEv = getAura3Base(params.char, prev, now);
    const rescueEv = recordAura3RescueEvidence(rescueBaseEv, {
      timestamp: now,
      clean: isCleanIndependent,
      usedHint: isSameSessionAssisted,
      lost: isLost,
      wrongAttempts: params.wrongTaps,
      contextId: params.sentenceId ?? (source ? source.id : undefined),
      wordKey: params.vocabSurface ?? params.featuredWord,
      senseKey: params.meaningKey,
      meaningTestedKeys:
        params.testsStandaloneMeaning && params.meaningKey ? [params.meaningKey] : undefined,
      isConfuserTrap: Boolean(params.hasConfuserOnBoard),
      isUnfamiliar: false,
      isJpOnly: Boolean(params.englishHidden),
      typedTargetKey: params.typedInput ? (params.vocabSurface ?? params.char) : undefined,
      audioFirstLevel: params.audioFirst
        ? (params.difficultyLevel ?? 1) >= 3
          ? 'rich_speech'
          : 'unfamiliar_sentence'
        : undefined,
      audioFirstHeard: Boolean(params.audioFirst),
      audioFirstTranscriptHidden: Boolean(params.audioFirst),
      paceRatio: params.isFastSolve ? 0.75 : isLost ? 1.85 : 1.05,
      elapsedDays: meanElapsedDays,
      hadPriorStruggle: hasGenuinePriorStruggle,
    });
    const updated: KanjiProgress = {
      ...prev,
      seenCount: Math.max(1, prev.seenCount),
      correctCount: prev.correctCount + (isCleanIndependent ? 1 : 0),
      recentScores: nextRecent,
      streak: cleanRescue ? Math.max(2, prev.streak + 1) : isLost ? 0 : prev.streak,
      consecutiveFailures: isCleanIndependent ? 0 : prev.consecutiveFailures + Number(isLost),
      historicalStrugglePeak: nextHistoricalPeak,
      specializedCompletions: prev.specializedCompletions + Number(isCleanIndependent),
      fastSolveCount: prev.fastSolveCount + Number(isCleanIndependent && params.isFastSolve),
      lastStruggleClearedAt: isCleanIndependent ? now : prev.lastStruggleClearedAt,
      lastSeenAt: now,
      kanjiXp: prev.kanjiXp + xpDelta,
      mode1ConsecutiveLosses: isCleanIndependent ? 0 : (prev.mode1ConsecutiveLosses ?? 0) + Number(isLost),
      mode1BetaAlpha: m1AlphaNext,
      mode1BetaBeta: m1BetaNext,
      mode1EwmaMisses: m1EwmaNext,
      ...(cleanRescue ? { retrievalV1: recordClock(prev, 'meaning', now, prevM1S, true) } : {}),
      viterbiHistory: appendViterbiObs(prev, {
        timestamp: now,
        mode: 'rescue',
        responseModality: params.typedInput ? 'typed_kanji_jp' : 'mcq_k',
        correct: redeemed,
        wrongAttempts: params.wrongTaps,
        lost: isLost,
        gaveUp: params.timedOut,
        usedHint: isSameSessionAssisted,
        paceRatio: params.isFastSolve ? 0.75 : isLost ? 1.85 : 1.05,
        choiceCount: params.gridSize ?? 10,
        stabilityDaysSnapshot: prevM1S,
      }),
    };
    updated.aura3 = finalizeAura3(params.char, updated, rescueEv, now);
    nextProgressMap[params.char] = updated;
    ledgerFacets.push({ facet: 'retention', uri: primary });
  }

  const nextSave: PlayerSaveData = updateSavedSentenceRecall({
    ...save,
    career: isReadingChallenge ? save.career : observe(save, params.char, now, { miss: isLost, ...(isTransferFormat ? { context: cleanRescue } : {}) }),
    totalXp: save.totalXp + xpDelta,
    dailyStreak,
    lastActiveDate: activeDate,
    airiMemory:
      nextConfusions === baseAiri.recurringConfusions
        ? save.airiMemory
        : { ...baseAiri, recurringConfusions: nextConfusions },
    ...(recordKanjiHistory ? {
      rescueHistory: { ...save.rescueHistory, [params.char]: nextRescueItem },
    } : {}),
    progress: nextProgressMap,
  });

  const rawElapsedMs =
    typeof params.elapsedMs === 'number' && Number.isFinite(params.elapsedMs) && params.elapsedMs > 0
      ? Math.round(params.elapsedMs)
      : 3600;
  const engaged = computeEngagedActiveMs({
    rawElapsedMs,
    modality: 'mcq_k',
  });
  const primaryConfused = uniqueConfused[0];
  const targetEntry = KANJI_BY_CHAR[params.char];
  const confusedEntry = primaryConfused ? KANJI_BY_CHAR[primaryConfused] : undefined;
  const confusionKind =
    targetEntry && confusedEntry
      ? classifyRescueConfusionKind(targetEntry, confusedEntry)
      : primaryConfused
        ? areVisualTwinKanji(params.char, primaryConfused)
          ? 'visual_twin'
          : 'other'
        : undefined;

  return attachLedgerDrafts(nextSave, {
    sessionId: `rescue_${Math.floor(now / 1_800_000)}`,
    attemptIndexInSession: 1,
    attemptNumberOnItem: prev.specializedCompletions + 1,
    ts: now,
    arena: 'specialized_rescue',
    contentRevision: 3,
    modality: 'mcq_k',
    choiceSpace: { k: params.gridSize ?? 10 },
    tier: isSameSessionAssisted ? 'E1_SCAFFOLDED' : 'E2_RECOGNITION',
    outcome,
    fsrsRating: isLost ? 'again' : isSameSessionAssisted || isRecoveredPass ? 'hard' : 'good',
    wrongAttempts: params.wrongTaps,
    aidsUsed: isSameSessionAssisted ? ['same_session_brief'] : [],
    primaryUri: primary,
    facets: ledgerFacets,
    activeMs: engaged.activeMs,
    elapsedMs: rawElapsedMs,
    timingProvenance: engaged.timingProvenance,
    ...(primaryConfused && confusionKind
      ? {
          errorDiagnostics: {
            chosenDistractorUri: kanjiUri(primaryConfused),
            confusionKind,
            trapTag: effectiveClueType ?? 'sentence_cloze',
          },
        }
      : {}),
    ...(params.genre || effectiveClueType
      ? {
          rescueDiagnostics: {
            ...sourceDetails,
            ...(params.genre ? { genre: params.genre } : {}),
            clueType: effectiveClueType ?? 'sentence_cloze',
            ...(isSameSessionAssisted ? { sameSessionBrief: true } : {}),
            ...(params.meaningKey ? { meaningKey: params.meaningKey } : {}),
            ...(params.featuredWord || params.vocabSurface
              ? { featuredWord: params.vocabSurface ?? params.featuredWord }
              : {}),
          },
        }
      : {}),
  });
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
  const xpDelta = applyRankXpBonus(
    computeMode3MasteryXp({
      score: params.score,
      masteryEarned: params.masteryEarned,
      firstTimeMastered,
      dailyStreak,
    }),
    save,
    'mode3'
  );

  const kiwamiEv = recordAura3KiwamiEvidence(getAura3Base(params.char, prev, now), {
    timestamp: now,
    score: params.score,
    passed: params.masteryEarned,
    mastered: isMastered,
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
    viterbiHistory: appendViterbiObs(prev, {
      timestamp: now,
      mode: 'kiwami',
      correct: params.masteryEarned,
      wrongAttempts: params.masteryEarned ? 0 : 2,
      lost: !params.masteryEarned,
      usedHint: false,
      paceRatio: params.score >= 92 ? 0.65 : 0.9,
      choiceCount: 64,
      isHardCrucible: true,
      stabilityDaysSnapshot: Math.max(
        prev.retrievalV1?.meaning?.stability ?? 0,
        prev.retrievalV1?.reading?.stability ?? 0,
        prev.mode1FsrsStabilityDays ?? 1
      ),
    }),
  };
  updated.aura3 = finalizeAura3(params.char, updated, kiwamiEv, now);

  const nextSave: PlayerSaveData = {
    ...save,
    career: observe(save, params.char, now, { seal: firstTimeMastered }),
    totalXp: save.totalXp + xpDelta,
    dailyStreak,
    lastActiveDate: activeDate,
    progress: {
      ...save.progress,
      [params.char]: updated,
    },
  };
  const engaged = computeEngagedActiveMs({ rawElapsedMs: 9000, modality: 'typed_kanji_jp' });
  const primary = kanjiUri(params.char);
  return attachLedgerDrafts(nextSave, {
    sessionId: `kiwami_${Math.floor(now / 1_800_000)}`,
    attemptIndexInSession: 1,
    attemptNumberOnItem: updated.mode3Attempts,
    ts: now,
    arena: 'mode3_kiwami',
    contentRevision: 1,
    modality: 'typed_kanji_jp',
    tier: params.masteryEarned ? 'E5_FAR_TRANSFER' : 'E3_PRODUCTION',
    outcome: params.masteryEarned ? 'clean' : 'failed',
    fsrsRating: params.masteryEarned ? 'good' : 'again',
    wrongAttempts: params.masteryEarned ? 0 : 2,
    aidsUsed: [],
    primaryUri: primary,
    facets: [
      { facet: 'transfer', uri: primary },
      { facet: 'retention', uri: primary },
    ],
    activeMs: engaged.activeMs,
    elapsedMs: 9000,
    timingProvenance: engaged.timingProvenance,
  });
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
    lostCount?: number;
    grade?: string;
    avgMisses?: number;
    durationSec?: number;
    hintsUsed?: number;
    fastSlips?: number;
    partialCreditCount?: number;
    kanjiHighlights?: AiriSessionKanjiHighlight[];
    airiDebrief?: AiriDebriefSnapshot;
    survivalMode?: boolean;
    survivalCleared?: boolean;
    survivalLivesLeft?: number;
    survivalMaxLives?: number;
    crucibleBadgesEarned?: string[];
    nowMs?: number;
  }
): PlayerSaveData {
  const now = params.nowMs ?? Date.now();
  const hour = new Date(now).getHours();
  const isLateNight = hour >= 23 || hour < 5;
  const prevAiri = normalizeAiriMemory(save.airiMemory);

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
    lostCount: params.lostCount,
    grade: params.grade,
    avgMisses: params.avgMisses,
    ...(typeof params.durationSec === 'number' ? { durationSec: Math.max(1, Math.round(params.durationSec)) } : {}),
    ...(typeof params.hintsUsed === 'number' ? { hintsUsed: params.hintsUsed } : {}),
    ...(typeof params.fastSlips === 'number' ? { fastSlips: params.fastSlips } : {}),
    ...(typeof params.partialCreditCount === 'number' ? { partialCreditCount: params.partialCreditCount } : {}),
    ...(Array.isArray(params.kanjiHighlights) && params.kanjiHighlights.length > 0
      ? { kanjiHighlights: params.kanjiHighlights.slice(0, 20) }
      : {}),
    ...(params.airiDebrief ? { airiDebrief: params.airiDebrief } : {}),
    ...(params.survivalMode ? { survivalMode: true } : {}),
    ...(typeof params.survivalCleared === 'boolean' ? { survivalCleared: params.survivalCleared } : {}),
    ...(typeof params.survivalLivesLeft === 'number' ? { survivalLivesLeft: params.survivalLivesLeft } : {}),
    ...(typeof params.survivalMaxLives === 'number' ? { survivalMaxLives: params.survivalMaxLives } : {}),
    ...(Array.isArray(params.crucibleBadgesEarned) && params.crucibleBadgesEarned.length > 0
      ? { crucibleBadgesEarned: params.crucibleBadgesEarned }
      : {}),
  };

  const mergedBadges = Array.from(
    new Set([...(save.crucibleBadges ?? []), ...(params.crucibleBadgesEarned ?? [])])
  );

  return {
    ...save,
    career: params.rounds > 0 && params.totalPoints > 0
      ? { ...(save.career ?? newCareer()), session: true } : save.career,
    lastPlayedStage: params.stage,
    totalSessionsCompleted: save.totalSessionsCompleted + 1,
    roundCounter: save.roundCounter + 1,
    sessions: [record, ...save.sessions].slice(0, 120),
    crucibleBadges: mergedBadges,
    survivalRuns: (save.survivalRuns ?? 0) + (params.survivalMode ? 1 : 0),
    survivalClears:
      (save.survivalClears ?? 0) + (params.survivalMode && params.survivalCleared ? 1 : 0),
    airiMemory: {
      ...prevAiri,
      lateNightSessions: prevAiri.lateNightSessions + (isLateNight ? 1 : 0),
    },
  };
}

export function setAiriPreferredOutfit(
  save: PlayerSaveData,
  outfit: AiriOutfitId
): PlayerSaveData {
  const prev = normalizeAiriMemory(save.airiMemory);
  if (prev.preferredOutfit === outfit) return save;
  return {
    ...save,
    airiMemory: {
      ...prev,
      preferredOutfit: outfit,
    },
  };
}

/**
 * Toggles a favorite AI.RI Deep Hint or Ask-AI.RI reply inside PlayerSaveData.savedAiriNotes
 * so learners can revisit standout explanations directly in the Kanji Codex & Lexicon.
 */
export function toggleSavedAiriNote(
  save: PlayerSaveData,
  note: Omit<SavedAiriNote, 'id' | 'savedAt'> & { id?: string; savedAt?: number }
): PlayerSaveData {
  const existing = Array.isArray(save.savedAiriNotes) ? save.savedAiriNotes : [];
  const normText = note.text.trim();
  const matchIdx = existing.findIndex(
    (item) =>
      (note.id && item.id === note.id) ||
      (item.char === note.char && item.text.trim() === normText)
  );
  if (matchIdx >= 0) {
    return {
      ...save,
      savedAiriNotes: existing.filter((_, i) => i !== matchIdx),
    };
  }
  const created: SavedAiriNote = {
    id: note.id || `note_${note.char}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    char: note.char,
    meaning: note.meaning,
    kind: note.kind,
    jpLead: note.jpLead,
    text: normText,
    ...(note.questionAsked ? { questionAsked: note.questionAsked } : {}),
    ...(note.modelLabel ? { modelLabel: note.modelLabel } : {}),
    ...(note.routeId ? { routeId: note.routeId } : {}),
    ...(note.sourceLabel ? { sourceLabel: note.sourceLabel } : {}),
    savedAt: note.savedAt ?? Date.now(),
  };
  const priorOverflow = getAttachedOverflowAiriNotes(save);
  const allNotes = [created, ...existing, ...priorOverflow];
  const deduped = Array.from(new Map(allNotes.map((n) => [n.id, n])).values());
  const { hot, overflow } = partitionHotAndOverflowAiriNotes(deduped);
  const nextSave: PlayerSaveData = {
    ...save,
    // Keep hot notes in PlayerSaveData while archiving overflow uncapped in IndexedDB
    savedAiriNotes: overflow.length > 0 ? hot : deduped,
  };
  return overflow.length > 0 ? attachOverflowAiriNotes(nextSave, overflow) : nextSave;
}

export function removeSavedAiriNote(save: PlayerSaveData, noteId: string): PlayerSaveData {
  const existing = Array.isArray(save.savedAiriNotes) ? save.savedAiriNotes : [];
  return {
    ...save,
    savedAiriNotes: existing.filter((n) => n.id !== noteId),
  };
}

export function applyAiriMemoryUpdate(
  save: PlayerSaveData,
  patch: {
    hintsDelta?: number;
    fastSlipsDelta?: number;
    hesitationsDelta?: number;
    cleanStreak?: number;
    phraseUsed?: string;
    confusionPair?: { char: string; confusedWith: string };
    cardBehaviorObs?: {
      char: string;
      elapsedMs: number;
      wrongClicks: number;
      hintsUsed: number;
      fastSlipOccurred: boolean;
      lost: boolean;
      skipped: boolean;
      partialCredit: boolean;
      isMultiMeaning: boolean;
    };
    nowMs?: number;
  }
): PlayerSaveData {
  const now = patch.nowMs ?? Date.now();
  const prev = normalizeAiriMemory(save.airiMemory);

  let nextPhrases = prev.recentPhrases;
  if (patch.phraseUsed) {
    nextPhrases = [...prev.recentPhrases.filter((p) => p !== patch.phraseUsed), patch.phraseUsed].slice(-16);
  }

  let nextConfusions = prev.recurringConfusions;
  if (patch.confusionPair && patch.confusionPair.char && patch.confusionPair.confusedWith) {
    const { char, confusedWith } = patch.confusionPair;
    const idx = prev.recurringConfusions.findIndex(
      (c) => c.char === char && c.confusedWith.toLowerCase() === confusedWith.toLowerCase()
    );
    if (idx >= 0) {
      nextConfusions = prev.recurringConfusions.map((c, i) =>
        i === idx ? { ...c, count: c.count + 1, lastAt: now } : c
      );
    } else {
      nextConfusions = [{ char, confusedWith, count: 1, lastAt: now }, ...prev.recurringConfusions]
        .sort((a, b) => b.count - a.count || b.lastAt - a.lastAt)
        .slice(0, 24);
    }
  }

  let nextBehavior = prev.behaviorProfile;
  let nextEncounters = prev.kanjiEncounters ?? {};
  if (patch.cardBehaviorObs) {
    const obs = patch.cardBehaviorObs;
    nextBehavior = updateBehaviorProfileFromCard(prev.behaviorProfile, {
      ...obs,
      nowMs: now,
    });
    const prevRec = nextEncounters[obs.char];
    const outcome: AiriKanjiEncounterRecord['lastOutcome'] = obs.skipped
      ? 'skipped'
      : obs.lost
        ? 'lost'
        : obs.partialCredit
          ? 'partial'
          : obs.wrongClicks > 0
            ? 'recovered'
            : 'clean';
    nextEncounters = {
      ...nextEncounters,
      [obs.char]: {
        char: obs.char,
        seenCount: (prevRec?.seenCount ?? 0) + 1,
        lastSeenAt: now,
        lastMode: 'mode1',
        lastOutcome: outcome,
        ...(prevRec?.lastHeroine ? { lastHeroine: prevRec.lastHeroine } : {}),
        missCount: (prevRec?.missCount ?? 0) + obs.wrongClicks,
        skipCount: (prevRec?.skipCount ?? 0) + (obs.skipped ? 1 : 0),
      },
    };
  }

  return {
    ...save,
    airiMemory: {
      ...prev,
      totalHintsGiven: prev.totalHintsGiven + Math.max(0, patch.hintsDelta ?? 0),
      totalFastSlips: prev.totalFastSlips + Math.max(0, patch.fastSlipsDelta ?? 0),
      totalHesitations: prev.totalHesitations + Math.max(0, patch.hesitationsDelta ?? 0),
      bestCleanStreak: Math.max(prev.bestCleanStreak, patch.cleanStreak ?? 0),
      recentPhrases: nextPhrases,
      recurringConfusions: nextConfusions,
      lastGreetingAt: now,
      behaviorProfile: nextBehavior,
      kanjiEncounters: nextEncounters,
    },
  };
}

function addUnique<T>(list: T[] | undefined, item: T): T[] {
  const base = Array.isArray(list) ? list : [];
  return base.includes(item) ? base : [...base, item];
}

function updateRollingResponseMs(prevAvg: number | null | undefined, elapsedMs: number): number | null {
  if (!elapsedMs || elapsedMs <= 0) return prevAvg ?? null;
  const clamped = Math.max(400, Math.min(30000, Math.round(elapsedMs)));
  if (prevAvg == null || prevAvg <= 0) return clamped;
  return Math.round(prevAvg * 0.65 + clamped * 0.35);
}

/**
 * Records a Mode 2 Heroine VN card outcome directly into the live PlayerSaveData:
 * - Updates silent behavioral analytics (hidden response timer, wrong/hint counts, post-hint fails, rolling history)
 * - Enforces heavily rebalanced Mode 2 XP with global grind modifier + hard stage XP cap (NO instant auto-leveling)
 * - Flags mode2PromotionReady when cap + clean reps + distinct words are reached (unlocked via Type-Bar Trial)
 * - Updates adaptive free-hint lock/re-enable state machine per exact word and fuels Mode-2-exclusive Auras
 */
export function applyMode2WordOutcome(
  save: PlayerSaveData,
  params: {
    wordKey: string;
    word: string;
    reading: string;
    meaning: string;
    targetChar: string;
    characterId: 'shiori' | 'kuroha' | 'hina';
    pillar: string;
    register: 'casual' | 'polite';
    wrongAttempts: number;
    usedHint: boolean;
    usedRomaji: boolean;
    elapsedMs: number;
    enhancedChallenge?: boolean;
    sourceCardId?: string;
    lost?: boolean;
    gaveUp?: boolean;
    optionCount?: number;
    nowMs?: number;
  }
): PlayerSaveData {
  const now = params.nowMs ?? Date.now();
  const today = getLocalDateKey(now);
  const cfg = getActiveAuraConfig();
  const prevKanji = normalizeKanjiProgress(params.targetChar, save.progress[params.targetChar]);
  const prevMem = save.mode2WordMemory?.[params.wordKey];

  const isLost = Boolean(params.lost || params.gaveUp);
  const isGaveUp = Boolean(params.gaveUp);
  const optionCount = params.optionCount ?? 6;
  const evalPerf = evaluateMode2RoundPerformance({
    wrongAttempts: params.wrongAttempts,
    lost: isLost,
    gaveUp: isGaveUp,
    usedHint: params.usedHint,
    optionCount,
    elapsedMs: params.elapsedMs,
  });

  const isBrandNewWord = !prevMem || prevMem.attempts === 0;
  const isCleanSolve = !isLost && params.wrongAttempts === 0;
  const isHintlessClean = isCleanSolve && !params.usedHint && !params.usedRomaji;
  const isFastFlow = isHintlessClean && evalPerf.paceRatio <= 1.2;
  const failedAfterHint = params.usedHint && (params.wrongAttempts > 0 || isLost);
  const wasPreviouslyMissed =
    (prevMem?.wrongCount ?? 0) > 0 ||
    (prevMem?.lossCount ?? 0) > 0 ||
    prevMem?.hintState === 'reenabled_after_miss' ||
    (prevKanji.mode2LossCount ?? 0) > 0;

  // Adaptive Free-Hint State Machine:
  // Losses ALWAYS restore free hints so the learner gets guidance next time!
  let nextHintState = prevMem?.hintState ?? 'unlocked_free';
  if (isLost) {
    nextHintState = 'reenabled_after_miss';
  } else if (isHintlessClean) {
    nextHintState = 'graduated_locked';
  } else if (params.wrongAttempts > 0 && prevMem?.hintState === 'graduated_locked') {
    nextHintState = 'reenabled_after_miss';
  } else if (params.wrongAttempts > 0 && nextHintState === 'graduated_locked') {
    nextHintState = 'reenabled_after_miss';
  }

  const nextCleanSolves = (prevMem?.cleanSolves ?? 0) + (isHintlessClean ? 1 : 0);
  const nextCorrectCount = (prevMem?.correctCount ?? 0) + (isLost ? 0 : 1);
  const nextAttempts = (prevMem?.attempts ?? 0) + 1;
  const nextWrongCount = (prevMem?.wrongCount ?? 0) + params.wrongAttempts;
  const nextWordLosses = (prevMem?.lossCount ?? 0) + (isLost ? 1 : 0);
  const nextRegisters = isLost
    ? prevMem?.registersSolved ?? []
    : addUnique(prevMem?.registersSolved, params.register);

  const wordAccuracy = nextAttempts > 0 ? nextCorrectCount / nextAttempts : 0;
  // A lost round NEVER unlocks Mode 2.5 (preserves previously earned status if already unlocked)
  const earnedForMode25 = isLost
    ? Boolean(prevMem?.earnedForMode25)
    : Boolean(prevMem?.earnedForMode25) || isCleanSolve || wordAccuracy >= 0.65;

  const updatedMem: Mode2WordMemory = {
    wordKey: params.wordKey,
    word: params.word,
    reading: params.reading,
    meaning: params.meaning,
    targetChar: params.targetChar,
    characterId: params.characterId,
    pillar: params.pillar,
    attempts: nextAttempts,
    correctCount: nextCorrectCount,
    cleanSolves: nextCleanSolves,
    wrongCount: nextWrongCount,
    lossCount: nextWordLosses,
    hintUsedCount: (prevMem?.hintUsedCount ?? 0) + (params.usedHint ? 1 : 0),
    hintState: nextHintState,
    fastestMs:
      !isLost && params.elapsedMs > 0
        ? prevMem?.fastestMs != null
          ? Math.min(prevMem.fastestMs, params.elapsedMs)
          : params.elapsedMs
        : prevMem?.fastestMs ?? null,
    lastPlayedAt: now,
    registersSolved: nextRegisters,
    earnedForMode25,
    sourceCardId: params.sourceCardId ?? prevMem?.sourceCardId,
  };

  const score = evalPerf.baseScore;
  const isWordMastered = !isLost && (nextCleanSolves >= 2 || isHintlessClean);

  const nextAcquaintedWords = isLost
    ? prevKanji.mode2AcquaintedWords ?? []
    : addUnique(prevKanji.mode2AcquaintedWords, params.word);
  const nextMasteredWords = isWordMastered
    ? addUnique(prevKanji.mode2MasteredWords, params.word)
    : prevKanji.mode2MasteredWords ?? [];
  const nextHeroinesPracticed = addUnique(prevKanji.mode2HeroinesPracticed, params.characterId);
  const nextHeroinesImproved = isHintlessClean
    ? addUnique(prevKanji.mode2HeroinesImproved, params.characterId)
    : prevKanji.mode2HeroinesImproved ?? [];
  const nextKanjiRegisters = isHintlessClean
    ? addUnique(prevKanji.mode2RegistersSolved, params.register)
    : prevKanji.mode2RegistersSolved ?? [];
  const nextPillarsMastered = isWordMastered
    ? addUnique(prevKanji.mode2PillarsMastered, `${params.characterId}:${params.pillar}`)
    : prevKanji.mode2PillarsMastered ?? [];

  const sentenceId = params.sourceCardId ?? params.wordKey;
  const isNewSentence = !prevKanji.solvedSentenceIds.includes(sentenceId);
  const nextSolvedSentenceIds = isLost
    ? prevKanji.solvedSentenceIds
    : addUnique(prevKanji.solvedSentenceIds, sentenceId);

  const { dailyStreak, activeDate } = computeNextDailyStreak(
    save.lastActiveDate,
    save.dailyStreak,
    now
  );

  // Check if this card ran in Enhanced Difficulty zero-aid mode
  const adaptiveBefore = computeMode2AdaptiveProfile(prevKanji);
  const isEnhancedNoAidClean =
    !isLost &&
    Boolean(params.enhancedChallenge || adaptiveBefore.isEnhancedChallenge) &&
    isHintlessClean &&
    !params.usedRomaji;

  const sameDayRepeats =
    prevKanji.mode2LastRepeatDate === today ? (prevKanji.mode2SameDayRepeatCount ?? 0) : 0;

  const xpResult = computeRebalancedMode2Xp({
    isNewSentence,
    wrongAttempts: params.wrongAttempts,
    usedHint: params.usedHint,
    usedRomaji: params.usedRomaji,
    sameDayRepeats: isNewSentence ? 0 : sameDayRepeats,
    isEnhancedNoAidClean,
    choiceDifficultyMultiplier: evalPerf.choiceDifficultyMultiplier,
    globalPointModifier: cfg.globalMode2PointModifier,
    lost: isLost,
  });

  // Enforce Hard Stage XP Cap — NO automatic level-ups until passing Type-Bar Promotion Trial!
  // Losses strictly yield 0 XP.
  const promoBefore = computeMode2PromotionStatus(prevKanji, cfg);
  const prevStageXp = prevKanji.mode2StageXp ?? 0;
  const nextStageXp = isLost
    ? prevStageXp
    : promoBefore.currentStage >= 5
      ? promoBefore.stageXpCap
      : Math.min(promoBefore.stageXpCap, prevStageXp + xpResult.totalXp);
  const appliedXpDelta = isLost
    ? 0
    : promoBefore.currentStage >= 5
      ? xpResult.totalXp
      : Math.max(0, nextStageXp - prevStageXp);

  // Psychometric Beta–Binomial + EWMA + FSRS update
  const psychoNext = updateKanjiPsychometrics({
    facet: 'context', nowMs: now,
    prev: prevKanji,
    wrongAttempts: params.wrongAttempts,
    lost: isLost,
    gaveUp: isGaveUp,
    usedHint: params.usedHint || params.usedRomaji,
    paceRatio: evalPerf.paceRatio,
  });

  // Silent Behavioral Tracking Updates
  const snapshot: Mode2AttemptSnapshot = {
    clean: isHintlessClean,
    wrongCount: params.wrongAttempts,
    usedHint: params.usedHint || params.usedRomaji,
    elapsedMs: Math.max(400, Math.min(30000, Math.round(params.elapsedMs || 0))),
    timestamp: now,
    mode: 'mode2',
    lost: isLost,
    gaveUp: isGaveUp,
    optionCount,
    paceRatio: evalPerf.paceRatio,
  };
  const nextHistory = [...(prevKanji.mode2RecentHistory ?? []), snapshot].slice(-8);
  const nextAvgResponseMs = isLost
    ? prevKanji.mode2AvgResponseMs ?? null
    : updateRollingResponseMs(prevKanji.mode2AvgResponseMs, params.elapsedMs);

  const nextConsecutiveClean = isHintlessClean ? (prevKanji.mode2ConsecutiveClean ?? 0) + 1 : 0;
  const nextConsecutiveFailures = isCleanSolve
    ? 0
    : (prevKanji.mode2ConsecutiveFailures ?? 0) + (isLost ? 2 : 1);
  const nextConsecutiveLosses = isLost ? (prevKanji.mode2ConsecutiveLosses ?? 0) + 1 : 0;
  const nextFailedAfterHint = failedAfterHint
    ? (prevKanji.mode2FailedAfterHintCount ?? 0) + 1
    : isHintlessClean && nextConsecutiveClean >= 2
      ? Math.max(0, (prevKanji.mode2FailedAfterHintCount ?? 0) - 1)
      : prevKanji.mode2FailedAfterHintCount ?? 0;

  // Feed global struggle peak on Mode 2 losses so Phoenix Context & Ascendant Flame redemption auras trigger!
  const nextGlobalConsecutiveFailures = isLost
    ? prevKanji.consecutiveFailures + 1
    : isCleanSolve
      ? 0
      : prevKanji.consecutiveFailures;
  const nextGlobalStrugglePeak = Math.max(
    prevKanji.historicalStrugglePeak,
    nextGlobalConsecutiveFailures,
    isLost ? 2 : 0
  );

  const draftKanji: KanjiProgress = {
    ...prevKanji,
    retrievalV1: recordClock(prevKanji, 'context', now, psychoNext.stabilityDays, isHintlessClean),
    mode2CleanReps: (prevKanji.mode2CleanReps ?? 0) + (isHintlessClean ? 1 : 0),
    mode2Attempts: prevKanji.mode2Attempts + 1,
    mode2Correct: prevKanji.mode2Correct + (isLost ? 0 : 1),
    mode2TotalScore: prevKanji.mode2TotalScore + score,
    mode2BestScore: Math.max(prevKanji.mode2BestScore, score),
    solvedSentenceIds: nextSolvedSentenceIds,
    lastSeenAt: now,
    consecutiveFailures: nextGlobalConsecutiveFailures,
    historicalStrugglePeak: nextGlobalStrugglePeak,
    noAidCleanCount:
      prevKanji.noAidCleanCount + (isHintlessClean ? 1 : 0),
    kanjiXp: prevKanji.kanjiXp + appliedXpDelta,
    mode2AcquaintedWords: nextAcquaintedWords,
    mode2MasteredWords: nextMasteredWords,
    mode2HeroinesPracticed: nextHeroinesPracticed,
    mode2HeroinesImproved: nextHeroinesImproved,
    mode2RegistersSolved: nextKanjiRegisters,
    mode2HintlessFirstSolves:
      (prevKanji.mode2HintlessFirstSolves ?? 0) + (isBrandNewWord && isHintlessClean ? 1 : 0),
    mode2RedemptionSolves:
      (prevKanji.mode2RedemptionSolves ?? 0) + (wasPreviouslyMissed && isHintlessClean ? 1 : 0),
    mode2FastFlowSolves: (prevKanji.mode2FastFlowSolves ?? 0) + (isFastFlow ? 1 : 0),
    mode2PillarsMastered: nextPillarsMastered,
    mode2TotalResponseMs:
      (prevKanji.mode2TotalResponseMs ?? 0) +
      (!isLost && params.elapsedMs > 0 ? Math.min(30000, params.elapsedMs) : 0),
    mode2TimedSolves: (prevKanji.mode2TimedSolves ?? 0) + (!isLost && params.elapsedMs > 0 ? 1 : 0),
    mode2WrongAttempts: (prevKanji.mode2WrongAttempts ?? 0) + params.wrongAttempts,
    mode2HintsUsed: (prevKanji.mode2HintsUsed ?? 0) + (params.usedHint ? 1 : 0),
    mode2FailedAfterHintCount: nextFailedAfterHint,
    mode2ConsecutiveClean: nextConsecutiveClean,
    mode2ConsecutiveFailures: nextConsecutiveFailures,
    mode2AvgResponseMs: nextAvgResponseMs,
    mode2RecentHistory: nextHistory,
    mode2StageXp: nextStageXp,
    mode2SameDayRepeatCount: isLost
      ? prevKanji.mode2SameDayRepeatCount ?? 0
      : prevKanji.mode2LastRepeatDate === today
        ? sameDayRepeats + 1
        : 1,
    mode2LastRepeatDate: isLost ? prevKanji.mode2LastRepeatDate ?? '' : today,
    mode2LossCount: (prevKanji.mode2LossCount ?? 0) + (isLost ? 1 : 0),
    mode2GiveUpCount: (prevKanji.mode2GiveUpCount ?? 0) + (isGaveUp ? 1 : 0),
    mode2ConsecutiveLosses: nextConsecutiveLosses,
    mode2FirstTryCorrect: (prevKanji.mode2FirstTryCorrect ?? 0) + (isHintlessClean ? 1 : 0),
    mode2BetaAlpha: psychoNext.alpha,
    mode2BetaBeta: psychoNext.beta,
    mode2EwmaMisses: psychoNext.ewmaMisses,
    mode2EwmaPaceRatio: psychoNext.ewmaPaceRatio,
    mode2FsrsStabilityDays: psychoNext.stabilityDays,
    mode2FsrsDifficulty: psychoNext.difficulty,
    mode2LastLossAt: isLost ? now : prevKanji.mode2LastLossAt ?? 0,
    viterbiHistory: appendViterbiObs(prevKanji, {
      timestamp: now,
      mode: 'mode2',
      correct: !isLost,
      wrongAttempts: params.wrongAttempts,
      lost: isLost,
      gaveUp: isGaveUp,
      usedHint: params.usedHint || params.usedRomaji,
      paceRatio: evalPerf.paceRatio,
      choiceCount: optionCount,
      isHardCrucible: optionCount >= 16,
      stabilityDaysSnapshot: prevKanji.retrievalV1?.context?.stability ?? MODE2_PSYCHOMETRIC_CONFIG.initialStabilityDays,
    }),
  };

  const promoAfter = computeMode2PromotionStatus(draftKanji, cfg);
  const adaptiveAfter = computeMode2AdaptiveProfile(draftKanji);
  const updatedKanji: KanjiProgress = {
    ...draftKanji,
    mode2PromotionReady: promoAfter.promotionReady,
    mode2DynamicAidActive: adaptiveAfter.isStruggling,
  };

  const rankedGlobalXpDelta = applyRankXpBonus(appliedXpDelta, save, 'mode2');

  return {
    ...save,
    career: observe(save, params.targetChar, now, { context: isHintlessClean, miss: !isCleanSolve }),
    totalXp: save.totalXp + rankedGlobalXpDelta,
    dailyStreak,
    lastActiveDate: activeDate,
    progress: {
      ...save.progress,
      [params.targetChar]: updatedKanji,
    },
    mode2WordMemory: {
      ...(save.mode2WordMemory ?? {}),
      [params.wordKey]: updatedMem,
    },
  };
}

/** Backward-compatible alias for Mode 2 word outcome recording. */
export const applyBetaMode2WordOutcome = applyMode2WordOutcome;

/**
 * Records a wrong tap on a Mode 2 graduated word immediately so hints re-enable on the spot.
 */
export function applyMode2WordMissReenable(
  save: PlayerSaveData,
  wordKey: string
): PlayerSaveData {
  const prevMem = save.mode2WordMemory?.[wordKey];
  if (!prevMem || prevMem.hintState !== 'graduated_locked') return save;
  return {
    ...save,
    mode2WordMemory: {
      ...(save.mode2WordMemory ?? {}),
      [wordKey]: {
        ...prevMem,
        wrongCount: prevMem.wrongCount + 1,
        hintState: 'reenabled_after_miss',
      },
    },
  };
}

/**
 * Records a Mode 2.0 Type-Bar Mastery Gate verification trial outcome:
 * - Pass: advances mode2MasteryStage (unlocking higher Mode 2 aura tiers & next XP bucket),
 *   grants a +25 XP promotion burst, and logs verified reading/word into live progress.
 * - Fail: preserves XP at cap cleanly so learner can retry after another practice rep.
 */
export function applyMode2PromotionGateResult(
  save: PlayerSaveData,
  params: {
    targetChar: string;
    passed: boolean;
    typedReading?: string;
    typedWord?: string;
    nowMs?: number;
  }
): PlayerSaveData {
  const now = params.nowMs ?? Date.now();
  const prevKanji = normalizeKanjiProgress(params.targetChar, save.progress[params.targetChar]);

  if (!params.passed) {
    return {
      ...save,
      career: observe(save, params.targetChar, now, { miss: true }),
      progress: {
        ...save.progress,
        [params.targetChar]: {
          ...prevKanji,
          lastSeenAt: now,
        },
      },
    };
  }

  // A stale modal, an old ready flag or replayed callback cannot bypass the live gate.
  if (!computeMode2PromotionStatus(prevKanji, getActiveAuraConfig()).promotionReady ||
      !params.typedReading?.trim() || !params.typedWord?.trim()) return save;
  const practicedWords = Object.values(save.mode2WordMemory ?? {}).filter(m => m.targetChar === params.targetChar);
  if (!practicedWords.length || !validateMode2PromotionSubmission({
    targetChar: params.targetChar, readingInput: params.typedReading, wordInput: params.typedWord, practicedWords,
  }).passed) return save;
  const nextStage = Math.min(5, (prevKanji.mode2MasteryStage ?? 0) + 1);
  const promotionBurstXp = MODE2_BALANCE_CONFIG.promotionTrialBurstXp;
  const nextTypedReadings = params.typedReading
    ? addUnique(prevKanji.typedReadings, params.typedReading)
    : prevKanji.typedReadings;
  const nextMasteredReadings = params.typedReading
    ? addUnique(prevKanji.masteredReadings ?? [], params.typedReading)
    : (prevKanji.masteredReadings ?? []);
  const nextMissedReadings = params.typedReading
    ? (prevKanji.missedReadings ?? []).filter((r) => r.trim() !== params.typedReading?.trim())
    : (prevKanji.missedReadings ?? []);
  const nextTypedWords = params.typedWord
    ? addUnique(prevKanji.typedWordIds, params.typedWord)
    : prevKanji.typedWordIds;

  const updatedKanji: KanjiProgress = {
    ...prevKanji,
    mode2MasteryStage: nextStage,
    mode2StageXp: nextStage >= 5 ? prevKanji.mode2StageXp ?? 0 : promotionBurstXp,
    mode2PromotionReady: false,
    mode2PromotionTestsPassed: (prevKanji.mode2PromotionTestsPassed ?? 0) + 1,
    kanjiXp: prevKanji.kanjiXp + promotionBurstXp,
    typedReadings: nextTypedReadings,
    masteredReadings: nextMasteredReadings,
    missedReadings: nextMissedReadings,
    typedWordIds: nextTypedWords,
    lastSeenAt: now,
    viterbiHistory: appendViterbiObs(prevKanji, {
      timestamp: now,
      mode: 'typebar',
      correct: true,
      wrongAttempts: 0,
      lost: false,
      usedHint: false,
      paceRatio: 0.78,
      choiceCount: 64,
      stabilityDaysSnapshot: prevKanji.mode2FsrsStabilityDays,
    }),
  };

  return {
    ...save,
    career: observe(save, params.targetChar, now, { production: !!(params.typedReading || params.typedWord) }),
    totalXp: save.totalXp + promotionBurstXp,
    progress: {
      ...save.progress,
      [params.targetChar]: updatedKanji,
    },
  };
}

/**
 * Records a merged Mode 2.5 Reverse Match outcome directly into live PlayerSaveData,
 * feeding the shared Mode 2 adaptive analytics engine, rebalanced XP cap, and Resonance Echo Aura.
 */
export function applyMode25ReverseOutcome(
  save: PlayerSaveData,
  params: {
    wordKey: string;
    targetChar: string;
    wrongAttempts: number;
    hintsUsed: number;
    elapsedMs: number;
    lost?: boolean;
    gaveUp?: boolean;
    sentenceCount?: number;
    enhancedChallenge?: boolean;
    nowMs?: number;
  }
): PlayerSaveData {
  const now = params.nowMs ?? Date.now();
  const today = getLocalDateKey(now);
  const cfg = getActiveAuraConfig();
  const prevKanji = normalizeKanjiProgress(params.targetChar, save.progress[params.targetChar]);
  const prevMem = save.mode2WordMemory?.[params.wordKey];

  const isLost = Boolean(params.lost || params.gaveUp);
  const isGaveUp = Boolean(params.gaveUp);
  const sentenceCount = params.sentenceCount ?? 4;
  const evalPerf = evaluateMode25RoundPerformance({
    wrongAttempts: params.wrongAttempts,
    lost: isLost,
    gaveUp: isGaveUp,
    hintsUsed: params.hintsUsed,
    sentenceCount,
    elapsedMs: params.elapsedMs,
  });

  const isClean = !isLost && params.wrongAttempts === 0 && params.hintsUsed === 0;
  const usedHint = params.hintsUsed > 0;
  const failedAfterHint = usedHint && (params.wrongAttempts > 0 || isLost);

  const { dailyStreak, activeDate } = computeNextDailyStreak(
    save.lastActiveDate,
    save.dailyStreak,
    now
  );

  const sameDayRepeats =
    prevKanji.mode2LastRepeatDate === today ? (prevKanji.mode2SameDayRepeatCount ?? 0) : 0;

  const xpResult = computeRebalancedMode2Xp({
    isNewSentence: false,
    wrongAttempts: params.wrongAttempts,
    usedHint,
    usedRomaji: false,
    sameDayRepeats,
    isEnhancedNoAidClean:
      !isLost && Boolean(params.enhancedChallenge || (isClean && !usedHint)) && isClean && !usedHint,
    choiceDifficultyMultiplier: evalPerf.choiceDifficultyMultiplier,
    globalPointModifier: cfg.globalMode2PointModifier,
    lost: isLost,
  });

  const promoBefore = computeMode2PromotionStatus(prevKanji, cfg);
  const prevStageXp = prevKanji.mode2StageXp ?? 0;
  const nextStageXp = isLost
    ? prevStageXp
    : promoBefore.currentStage >= 5
      ? promoBefore.stageXpCap
      : Math.min(promoBefore.stageXpCap, prevStageXp + xpResult.totalXp);
  const appliedXpDelta = isLost
    ? 0
    : promoBefore.currentStage >= 5
      ? xpResult.totalXp
      : Math.max(0, nextStageXp - prevStageXp);

  const psychoNext = updateKanjiPsychometrics({
    facet: 'reverse', nowMs: now,
    prev: prevKanji,
    wrongAttempts: params.wrongAttempts,
    lost: isLost,
    gaveUp: isGaveUp,
    usedHint,
    paceRatio: evalPerf.paceRatio,
  });

  const snapshot: Mode2AttemptSnapshot = {
    clean: isClean,
    wrongCount: params.wrongAttempts,
    usedHint,
    elapsedMs: Math.max(400, Math.min(30000, Math.round(params.elapsedMs || 0))),
    timestamp: now,
    mode: 'mode2_5',
    lost: isLost,
    gaveUp: isGaveUp,
    optionCount: sentenceCount,
    paceRatio: evalPerf.paceRatio,
  };
  const nextHistory = [...(prevKanji.mode2RecentHistory ?? []), snapshot].slice(-8);
  const nextAvgResponseMs = isLost
    ? prevKanji.mode2AvgResponseMs ?? null
    : updateRollingResponseMs(prevKanji.mode2AvgResponseMs, params.elapsedMs);
  const nextConsecutiveClean = isClean ? (prevKanji.mode2ConsecutiveClean ?? 0) + 1 : 0;
  const nextConsecutiveFailures = isClean
    ? 0
    : (prevKanji.mode2ConsecutiveFailures ?? 0) + (isLost ? 2 : 1);
  const nextConsecutiveLosses = isLost ? (prevKanji.mode2ConsecutiveLosses ?? 0) + 1 : 0;
  const nextFailedAfterHint = failedAfterHint
    ? (prevKanji.mode2FailedAfterHintCount ?? 0) + 1
    : isClean && !usedHint && nextConsecutiveClean >= 2
      ? Math.max(0, (prevKanji.mode2FailedAfterHintCount ?? 0) - 1)
      : prevKanji.mode2FailedAfterHintCount ?? 0;

  const nextGlobalConsecutiveFailures = isLost
    ? prevKanji.consecutiveFailures + 1
    : isClean
      ? 0
      : prevKanji.consecutiveFailures;
  const nextGlobalStrugglePeak = Math.max(
    prevKanji.historicalStrugglePeak,
    nextGlobalConsecutiveFailures,
    isLost ? 2 : 0
  );

  const draftKanji: KanjiProgress = {
    ...prevKanji,
    retrievalV1: recordClock(prevKanji, 'reverse', now, psychoNext.stabilityDays, isClean),
    mode25Attempts: (prevKanji.mode25Attempts ?? 0) + 1,
    mode25CleanSolves: (prevKanji.mode25CleanSolves ?? 0) + (isClean ? 1 : 0),
    consecutiveFailures: nextGlobalConsecutiveFailures,
    historicalStrugglePeak: nextGlobalStrugglePeak,
    mode2TotalResponseMs:
      (prevKanji.mode2TotalResponseMs ?? 0) +
      (!isLost && params.elapsedMs > 0 ? Math.min(30000, params.elapsedMs) : 0),
    mode2TimedSolves: (prevKanji.mode2TimedSolves ?? 0) + (!isLost && params.elapsedMs > 0 ? 1 : 0),
    mode2WrongAttempts: (prevKanji.mode2WrongAttempts ?? 0) + params.wrongAttempts,
    mode2HintsUsed: (prevKanji.mode2HintsUsed ?? 0) + (usedHint ? 1 : 0),
    mode2FailedAfterHintCount: nextFailedAfterHint,
    mode2ConsecutiveClean: nextConsecutiveClean,
    mode2ConsecutiveFailures: nextConsecutiveFailures,
    mode2AvgResponseMs: nextAvgResponseMs,
    mode2RecentHistory: nextHistory,
    mode2StageXp: nextStageXp,
    mode2SameDayRepeatCount: isLost
      ? prevKanji.mode2SameDayRepeatCount ?? 0
      : prevKanji.mode2LastRepeatDate === today
        ? sameDayRepeats + 1
        : 1,
    mode2LastRepeatDate: isLost ? prevKanji.mode2LastRepeatDate ?? '' : today,
    lastSeenAt: now,
    kanjiXp: prevKanji.kanjiXp + appliedXpDelta,
    mode2LossCount: (prevKanji.mode2LossCount ?? 0) + (isLost ? 1 : 0),
    mode2GiveUpCount: (prevKanji.mode2GiveUpCount ?? 0) + (isGaveUp ? 1 : 0),
    mode2ConsecutiveLosses: nextConsecutiveLosses,
    mode2FirstTryCorrect: (prevKanji.mode2FirstTryCorrect ?? 0) + (isClean ? 1 : 0),
    mode2BetaAlpha: psychoNext.alpha,
    mode2BetaBeta: psychoNext.beta,
    mode2EwmaMisses: psychoNext.ewmaMisses,
    mode2EwmaPaceRatio: psychoNext.ewmaPaceRatio,
    mode2FsrsStabilityDays: psychoNext.stabilityDays,
    mode2FsrsDifficulty: psychoNext.difficulty,
    mode2LastLossAt: isLost ? now : prevKanji.mode2LastLossAt ?? 0,
    viterbiHistory: appendViterbiObs(prevKanji, {
      timestamp: now,
      mode: 'mode25',
      correct: !isLost,
      wrongAttempts: params.wrongAttempts,
      lost: isLost,
      gaveUp: isGaveUp,
      usedHint,
      paceRatio: evalPerf.paceRatio,
      choiceCount: sentenceCount,
      isHardCrucible: Boolean(params.enhancedChallenge),
      stabilityDaysSnapshot: prevKanji.retrievalV1?.reverse?.stability ?? MODE2_PSYCHOMETRIC_CONFIG.initialStabilityDays,
    }),
  };

  const promoAfter = computeMode2PromotionStatus(draftKanji, cfg);
  const adaptiveAfter = computeMode2AdaptiveProfile(draftKanji);
  const updatedKanji: KanjiProgress = {
    ...draftKanji,
    mode2PromotionReady: promoAfter.promotionReady,
    mode2DynamicAidActive: adaptiveAfter.isStruggling,
  };

  const nextWordMemory = { ...(save.mode2WordMemory ?? {}) };
  if (prevMem) {
    nextWordMemory[params.wordKey] = {
      ...prevMem,
      attempts: prevMem.attempts + 1,
      correctCount: prevMem.correctCount + (isLost ? 0 : 1),
      cleanSolves: prevMem.cleanSolves + (isClean ? 1 : 0),
      wrongCount: prevMem.wrongCount + params.wrongAttempts,
      lossCount: (prevMem.lossCount ?? 0) + (isLost ? 1 : 0),
      hintUsedCount: prevMem.hintUsedCount + params.hintsUsed,
      hintState: isLost ? 'reenabled_after_miss' : prevMem.hintState,
      fastestMs:
        !isLost && params.elapsedMs > 0
          ? prevMem.fastestMs != null
            ? Math.min(prevMem.fastestMs, params.elapsedMs)
            : params.elapsedMs
          : prevMem.fastestMs,
      lastPlayedAt: now,
    };
  }

  const rankedGlobalXpDelta = applyRankXpBonus(appliedXpDelta, save, 'mode25');

  return {
    ...save,
    career: observe(save, params.targetChar, now, { context: isClean && !usedHint, miss: isLost || params.wrongAttempts > 0 }),
    totalXp: save.totalXp + rankedGlobalXpDelta,
    dailyStreak,
    lastActiveDate: activeDate,
    progress: {
      ...save.progress,
      [params.targetChar]: updatedKanji,
    },
    mode2WordMemory: nextWordMemory,
  };
}

/**
 * Records a KanjiVG calligraphy outcome:
 * - 'practice_drill': Repetitive Japanese-style workbook grind (Guided / Ghost / Start-Dot).
 *   Builds `writingDrillReps` & Exam Readiness, awards Practice XP, NEVER awakens Sumi Aura!
 * - 'blind_exam': Totally Blind Kanken Graduation Exam (Meaning-only or Hiragana-only, zero guides,
 *   3-strike limit). Passing graduates the kanji and awakens/evolves Rank III Sumi 「墨流」 Aura!
 */
export function applyWritingDojoOutcome(
  save: PlayerSaveData,
  params: {
    char: string;
    avgAccuracy: number;
    mistakes: number;
    strictness: 'guided' | 'ghost' | 'start_dot' | 'blind';
    xpEarned: number;
    isClean: boolean;
    skipped?: boolean;
    /** Defaults to 'practice_drill' so non-exam traces NEVER awaken Sumi Aura by accident */
    sessionKind?: 'practice_drill' | 'blind_exam';
    examPromptType?: 'meaning' | 'hiragana';
    examPassed?: boolean;
    totalStrokes?: number;
    strokeErrorCounts?: {
      backwards?: number;
      wrongOrder?: number;
      wrongShape?: number;
      failedIndices?: number[];
    };
    nowMs?: number;
  }
): PlayerSaveData {
  const now = params.nowMs ?? Date.now();
  const prev = normalizeKanjiProgress(params.char, save.progress[params.char]);
  if (params.skipped) {
    // A displayed card is exposure only. No stroke attempt, FSRS rating or Sumi credit.
    const uri = kanjiUri(params.char);
    return attachLedgerDrafts({ ...save }, {
      sessionId: `fude_${Math.floor(now / 1_800_000)}`,
      attemptIndexInSession: 1,
      attemptNumberOnItem: (prev.writingSeenCount ?? 0) + 1,
      ts: now, arena: 'mode4_fude', contentRevision: 1, modality: 'handwriting_svg',
      tier: 'E0_EXPOSURE', outcome: 'exposed', wrongAttempts: 0, aidsUsed: ['skipped'],
      primaryUri: uri, facets: [{ facet: 'orthography', uri }],
      activeMs: 0, elapsedMs: 0, timingProvenance: 'focus_interrupted',
    });
  }
  const cleanAccuracy = Math.max(0, Math.min(100, Math.round(params.avgAccuracy)));
  const safeMistakes = Math.max(0, Math.round(params.mistakes));
  const sessionKind = params.sessionKind ?? 'practice_drill';
  const isBlindExam = sessionKind === 'blind_exam' && params.strictness === 'blind';
  const passedBlindExam = Boolean(
    isBlindExam &&
      (params.examPassed !== undefined ? params.examPassed : safeMistakes <= 2 && cleanAccuracy >= 72)
  );
  const failedBlindExam = isBlindExam && !passedBlindExam;
  const isCleanSolve = !failedBlindExam && Boolean(params.isClean || (safeMistakes === 0 && cleanAccuracy >= 76));
  const isFlawlessBlindExam = passedBlindExam && safeMistakes === 0 && cleanAccuracy >= 88;
  const usedGuide = !isBlindExam;

  const { dailyStreak, activeDate } = computeNextDailyStreak(
    save.lastActiveDate,
    save.dailyStreak,
    now
  );

  const xpDelta = failedBlindExam
    ? 0
    : applyRankXpBonus(Math.max(0, Math.round(params.xpEarned)), save, 'fude');

  const fudeEv = recordAura3FudeEvidence(getAura3Base(params.char, prev, now), {
    timestamp: now,
    isBlindExam: isBlindExam && params.strictness === 'blind',
    passed: passedBlindExam,
    flawless: isFlawlessBlindExam,
    promptKind: params.examPromptType === 'hiragana' ? 'kana' : params.examPromptType === 'meaning' ? 'meaning' : undefined,
    accuracyPct: cleanAccuracy,
    evidenceWeight: isBlindExam && passedBlindExam ? (isFlawlessBlindExam ? 1.55 : 1.35) : 0,
    attemptId: `fude:${params.char}:${now}`,
  });

  const updated: KanjiProgress = {
    ...prev,
    writingSeenCount: (prev.writingSeenCount ?? 0) + 1,
    writingDrillReps: (prev.writingDrillReps ?? 0) + (isBlindExam ? 0 : 1),
    writingCleanSolves: (prev.writingCleanSolves ?? 0) + (isCleanSolve ? 1 : 0),
    writingBlindSolves: (prev.writingBlindSolves ?? 0) + (passedBlindExam ? 1 : 0),
    writingBlindExamAttempts: (prev.writingBlindExamAttempts ?? 0) + (isBlindExam ? 1 : 0),
    writingBlindExamPasses: (prev.writingBlindExamPasses ?? 0) + (passedBlindExam ? 1 : 0),
    writingBlindFlawlessPasses:
      (prev.writingBlindFlawlessPasses ?? 0) + (isFlawlessBlindExam ? 1 : 0),
    writingBlindMeaningPasses:
      (prev.writingBlindMeaningPasses ?? 0) +
      (passedBlindExam && params.examPromptType === 'meaning' ? 1 : 0),
    writingBlindKanaPasses:
      (prev.writingBlindKanaPasses ?? 0) +
      (passedBlindExam && params.examPromptType === 'hiragana' ? 1 : 0),
    writingBlindBestAccuracy: passedBlindExam
      ? Math.max(prev.writingBlindBestAccuracy ?? 0, cleanAccuracy)
      : prev.writingBlindBestAccuracy ?? 0,
    writingBestAccuracy: failedBlindExam
      ? prev.writingBestAccuracy ?? 0
      : Math.max(prev.writingBestAccuracy ?? 0, cleanAccuracy),
    writingMistakeCount: (prev.writingMistakeCount ?? 0) + safeMistakes,
    writingLastAt: now,
    kanjiXp: prev.kanjiXp + xpDelta,
    lastSeenAt: now,
    viterbiHistory: appendViterbiObs(prev, {
      timestamp: now,
      mode: 'writing',
      correct: !failedBlindExam,
      wrongAttempts: Math.min(3, safeMistakes),
      lost: failedBlindExam,
      usedHint: usedGuide,
      paceRatio: isFlawlessBlindExam ? 0.74 : passedBlindExam ? 0.86 : isCleanSolve ? 1.0 : 1.25,
      choiceCount: 64,
      isHardCrucible: isBlindExam,
      stabilityDaysSnapshot: prev.mode1FsrsStabilityDays,
    }),
  };
  if (isBlindExam && params.strictness === 'blind') {
    updated.aura3 = finalizeAura3(params.char, updated, fudeEv, now);
  }

  const nextSave: PlayerSaveData = {
    ...save,
    career: observe(save, params.char, now, { production: isFlawlessBlindExam, miss: failedBlindExam }),
    totalXp: save.totalXp + xpDelta,
    dailyStreak,
    lastActiveDate: activeDate,
    progress: {
      ...save.progress,
      [params.char]: updated,
    },
  };
  const engaged = computeEngagedActiveMs({ rawElapsedMs: 12_000, modality: 'handwriting_svg' });
  const primary = kanjiUri(params.char);
  return attachLedgerDrafts(nextSave, {
    sessionId: `fude_${Math.floor(now / 1_800_000)}`,
    attemptIndexInSession: 1,
    attemptNumberOnItem: updated.writingSeenCount ?? 1,
    ts: now,
    arena: 'mode4_fude',
    contentRevision: 1,
    modality: 'handwriting_svg',
    tier: usedGuide ? 'E1_SCAFFOLDED' : passedBlindExam ? 'E4_DELAYED_RECALL' : 'E3_PRODUCTION',
    outcome: failedBlindExam ? 'failed' : usedGuide ? 'assisted' : safeMistakes > 0 ? 'recovered' : 'clean',
    fsrsRating: failedBlindExam ? 'again' : safeMistakes > 0 ? 'hard' : 'good',
    wrongAttempts: safeMistakes,
    aidsUsed: usedGuide ? ['stroke_guide'] : [],
    primaryUri: primary,
    facets: [{ facet: 'orthography', uri: primary }],
    activeMs: engaged.activeMs,
    elapsedMs: 12_000,
    timingProvenance: engaged.timingProvenance,
    strokeDiagnostics: {
      strictness: params.strictness,
      totalStrokes: params.totalStrokes ?? 1,
      failedStrokeIndices: params.strokeErrorCounts?.failedIndices ?? [],
      backwardsCount: params.strokeErrorCounts?.backwards ?? 0,
      wrongOrderCount: params.strokeErrorCounts?.wrongOrder ?? 0,
      wrongShapeCount: params.strokeErrorCounts?.wrongShape ?? safeMistakes,
      meanGeometricAccuracy: cleanAccuracy,
    },
  });
}
