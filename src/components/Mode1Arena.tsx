import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Brain,
  Check,
  CheckCircle2,
  Flame,
  Gauge,
  Heart,
  HelpCircle,
  Lock,
  PenTool,
  RefreshCw,
  Save,
  Shield,
  ShieldAlert,
  Sparkles,
  Timer,
  Volume2,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  buildPersonalizedWordStory,
  describeExactActiveMeaning,
} from '../data/airiKanjiPersonaDb';
import {
  ALL_KANJI,
  getKanjiByStageAndAct,
  KANJI_BY_STAGE,
  STAGE_METADATA,
  STAGE_ORDER,
} from '../data/kanjiCatalog';
import { getUnifiedReadings } from '../data/sentenceEngine';
import {
  AIRI_OUTFITS,
  type AiriCardContext,
  type AiriSpeechPacket,
  assessUserKanjiKnowledge,
  buildAiriGroundTruthContext,
  buildSpoilerFilter,
  enforceAiriVoice,
  getAiriSpriteUrl,
  synthesizeAiriCardGreeting,
  synthesizeAiriCoachingStep,
  synthesizeAiriForgeReaction,
  synthesizeAiriHesitationNudge,
  synthesizeAiriPartialChoiceReaction,
  synthesizeAiriResolveReaction,
  synthesizeAiriSelectiveElimination,
  synthesizeAiriSessionStart,
  synthesizeAiriWrongReaction,
} from '../engine/airiFormula';
import {
  type AiriEngineMeta,
  type AiriThinkingLevel,
  type AiriThinkingState,
  DEFAULT_AIRI_GEMINI_MODEL,
  formatAiriModelLabel,
} from '../engine/airi/airiModelMeta';
import {
  AIRI_SHOP_ACTIONS,
  type AdaptiveSessionBudget,
  type AiriPointContext,
  type AiriShopActionId,
  CRUCIBLE_BADGES,
  type CrucibleBadgeId,
  LUMEN_CURRENCY_NAME,
  LUMEN_CURRENCY_SYMBOL,
  POS_TAG_META,
  SURVIVAL_MAX_LIVES,
  SURVIVAL_STARTING_LIVES,
  SURVIVAL_STREAK_FOR_HEART_RECOVERY,
  buildAiriPointAwarenessRemark,
  classifyAiriPointPlaystyle,
  classifyMeaningPos,
  computeAdaptiveSessionBudget,
  computeCardSolvePointReward,
  computePartialLockPointReward,
  computePushYourLuckMultiplier,
  computeWrongChoicePointPenalty,
  evaluateCrucibleBadges,
  summarizeTargetPosTags,
} from '../engine/airi/airiTacticalEconomy';
import {
  type Aura2KanjiEvaluation,
  type Aura2UpgradeEvent,
  detectAura2Upgrade,
  evaluateLiveKanjiAura2,
  loadAura2CardTuning,
} from '../engine/aura2Engine';
import { CONDENSED_ESSENCES, getMaxTier } from '../engine/auraEssencePrototype';
import { COGNITIVE_STATES } from '../engine/viterbiCognitiveEngine';
import {
  analyzeHiraganaTargetUsage,
  buildBroadHiraganaHook,
  buildEnglishRemainingUsageNote,
  buildMaskedCompoundClue,
  buildPhoneticShapeClue,
  countVersionBlindspots,
  evaluateKanjiFacetProfile,
  resolveCardPromptType,
} from '../engine/kanjiFacetTracker';
import {
  buildKanjiNuanceGuide,
} from '../engine/kanjiNuanceEngine';
import {
  buildNuanceGeminiRequestPayload,
  buildTestedAnswerIdentities,
  loadSavedGeminiNuance,
  removeSavedGeminiNuance,
  requestGeminiNuanceExplanation,
  saveApprovedGeminiNuance,
  type GeminiNuanceExplanationV1,
} from '../engine/nuanceGeminiEngine';
import {
  useDisplayPrefs,
} from '../engine/displayPrefs';
import { useColorMode } from '../engine/colorMode';
import { computeMode1MasteryXp } from '../engine/masteryXp';
import {
  buildMode1SmartQueue,
  buildRecommendedMode1Preset,
  computeMode1ChoiceMultiplier,
  computeMode1ParMs,
  evaluateMode1KanjiPsychometrics,
  evaluateMode1PsychometricRound,
  getMode1MaxAttempts,
  loadMode1SessionPrefs,
  MODE1_ROUND_OPTIONS,
  Mode1ChoiceDensity,
  Mode1FocusMode,
  Mode1PsychometricEvaluation,
  Mode1SessionConfig,
  Mode1SessionDifficulty,
  resolveMode1ChoiceCount,
  saveMode1SessionPrefs,
} from '../engine/mode1SmartEngine';
import { buildMode1Question } from '../engine/scheduler';
import { isKanjiAcquainted } from '../engine/scoring';
import {
  playAuraUnlockSound,
  playBonusSound,
  playLoseStreakSound,
  playSound,
  playWinStreakSound,
} from '../engine/soundEngine';
import { ForgeAcceptedEntry, predictGoldenForgeTrigger } from '../engine/typingForge';
import {
  AiriMemoryProfile,
  AiriOutfitId,
  KanjiEntry,
  KanjiProgress,
  MasteryXpBreakdown,
  Mode1AnswerTrack,
  Mode2WordMemory,
  PlayerSaveData,
  RoundResultItem,
  SavedAiriNote,
  SessionRecord,
  StageNumber,
} from '../types/kanji';
import { kanaToRomaji } from '../utils/japanese';
import { isJapaneseSpeechSupported, speakAiriVoice, speakJapanese } from '../utils/japaneseSpeech';
import { useLeaveExercise } from './ui/LeaveExerciseDialog';
import {
  AIRI_AURA_EVOLVED_LINES,
  AIRI_CRUCIBLE_HEART_CRACKED_LINES,
  AIRI_CRUCIBLE_HEART_RECOVERED_LINES,
  AIRI_CRUCIBLE_LAST_HEART_LINES,
  AIRI_HESITATION_LINES,
  AIRI_HINT_DEEP_READY_LINES,
  AIRI_HINT_EXHAUSTED_LINES,
  AIRI_KANJI_MASTERED_LINES,
  AIRI_LAST_ATTEMPT_LINES,
  AIRI_SESSION_OPEN_CRUCIBLE,
  AIRI_SESSION_OPEN_LATE_NIGHT,
  AIRI_SESSION_OPEN_MORNING,
  AIRI_SESSION_OPEN_STANDARD,
  AIRI_TRACE_COMPLETE_LINES,
  pickFreshAiriVoiceLine,
} from '../engine/airiLivingVoices';
import {
  buildAiriChoiceSpokenLine,
  buildAiriForgeSpokenLine,
  buildAiriGiveUpSpokenLine,
  buildAiriSpecialCardOpenVoiceLine,
  getPrimarySpokenJapaneseReading,
  pickAiriShopBuyVoiceLine,
  sanitizeJpLeadForSpeech,
} from '../engine/airiVoiceDirector';
import { GoldenTypingBar } from './GoldenTypingBar';
import {
  computeMode1SessionStakes,
  resolveMode1RoundEvidenceWeight,
  type SessionStakesProfile,
} from '../engine/lumenStakesEngine';
import {
  buildReadingMatchedExamples,
  computeTypingParMs,
  planMode1QuestionFormat,
  planMode1SessionFormats,
  type PlannedMode1Round,
} from '../engine/mode1ActiveRecall';

function createMode1SeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashMode1PreviewSeed(parts: Array<string | number | boolean>): number {
  let h = 2166136261;
  for (const p of parts) {
    const s = String(p);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
  }
  return h >>> 0;
}
import type { Mode1ActiveRecallTarget } from '../types/kanji';
import { Mode1KanaPanel } from './Mode1KanaPanel';
import {
  AiriBoughtHintsTray,
  AiriCompanion,
  type AiriBoughtHintEntry,
} from './ui/AiriCompanion';
import { AiriPostCardAsk } from './ui/AiriPostCardAsk';
import { InteractiveLexiconToken } from './ui/LexiconWordPopover';
import { AuraEvolutionCard } from './ui/AuraEvolutionCard';
import { FlameButton, FlameInteractiveTile } from './ui/FlameButton';
import GlowingEffect from './ui/GlowingEffect';
import {
  emitLumenEarn,
  emitLumenSpend,
  LumenCounter,
  LumenIcon,
} from './ui/LumenIcon';
import { StrokePracticePad } from './StrokePracticePad';
import { computeLumenTraceTarget } from '../engine/kanjiStrokeEngine';
import { areVisualTwinKanji } from '../engine/skillUriRegistry';

interface Mode1ArenaProps {
  stage: StageNumber;
  queue: KanjiEntry[];
  progressMap: Record<string, KanjiProgress>;
  dailyStreak: number;
  roundCounter: number;
  /** Opens pre-game customizer by default; set 'playing' for ?autostart=1 or Follow-Up Drills */
  initialPhase?: 'setup' | 'playing';
  /** Point 07: Optional initial Mode 1 script track ('kanji' | 'hiragana' | 'katakana') */
  initialScript?: 'kanji' | 'hiragana' | 'katakana';
  /** Point 06: Optional initial difficulty preset (e.g. 'discovery') */
  initialDifficulty?: Mode1SessionDifficulty;
  /** Point 07: Independent Hiragana & Katakana mastery state */
  kanaProgress?: PlayerSaveData['kanaProgress'];
  onRecordKanaOutcome?: (params: {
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
  }) => void;
  /** Optional launch straight into Iron Crucible Survival Lives Mode */
  initialSurvivalMode?: boolean;
  /** Persisted Crucible Badges & Survival clear counters for Setup showcase */
  unlockedCrucibleBadges?: string[];
  survivalClears?: number;
  mode2WordMemory?: Record<string, Mode2WordMemory>;
  fieldArchive?: PlayerSaveData['fieldArchive'];
  living?: PlayerSaveData['living'];
  livingFocusChars?: string[];
  airiMemory?: AiriMemoryProfile;
  savedAiriNotes?: SavedAiriNote[];
  recentSessions?: SessionRecord[];
  sessionCount?: number;
  onSelectAiriOutfit?: (outfit: AiriOutfitId) => void;
  onToggleSaveNote?: (
    note: Omit<SavedAiriNote, 'id' | 'savedAt'> & { id?: string }
  ) => void;
  onRecordAiriTelemetry?: (patch: {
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
  }) => void;
  onOpenSessionHistory?: () => void;
  onInspectStageKanji?: (stage: StageNumber) => void;
  onChangeStage?: (stage: StageNumber) => void;
  onRecordAnswer: (params: {
    char: string;
    score: number;
    wrongAttempts: number;
    hintsUsed: number;
    skipped: boolean;
    lost?: boolean;
    gaveUp?: boolean;
    paceRatio?: number;
    elapsedMs: number;
    choiceCount?: number;
    isHardCrucible?: boolean;
    hasConfuserOnBoard?: boolean;
    xpEarned: number;
    testedMeanings: string[];
    promptType?: 'english' | 'hiragana';
    lockedCorrectTargets?: string[];
    missedTargets?: string[];
    masteredHiraganaWordKeys?: string[];
    studied?: boolean;
    difficulty?: Mode1SessionDifficulty;
    isSurvivalMode?: boolean;
    evidenceWeight?: number;
    attemptId?: string;
  }) => void;
  onForgeTriggered: (char: string) => void;
  onForgeEntry: (params: {
    char: string;
    kind: 'reading' | 'word';
    canonicalId: string;
    xpAwarded: number;
    isPerfectScript: boolean;
    elapsedMs?: number;
    isFuzzyOrAssisted?: boolean;
  }) => void;
  /** K1: Records one authoritative round-first Active Recall typing attempt. */
  onActiveRecallOutcome?: (params: {
    target: Mode1ActiveRecallTarget;
    clean: boolean;
    gaveUp?: boolean;
    hadTypoBeforeSuccess?: boolean;
    wrongAttempts: number;
    elapsedMs: number;
    difficulty?: Mode1SessionDifficulty;
    isSurvivalMode?: boolean;
    evidenceWeight?: number;
    resolvedTargetId?: string;
    resolvedForm?: string;
    resolvedKind?: 'reading' | 'word' | 'meaning';
    bonusAwarded?: boolean;
    attemptId?: string;
  }) => void;
  onRecordWritingOutcome?: (params: {
    char: string;
    avgAccuracy: number;
    mistakes: number;
    strictness: 'guided' | 'ghost' | 'start_dot' | 'blind';
    xpEarned: number;
    isClean: boolean;
    sessionKind?: 'practice_drill' | 'blind_exam';
    examPromptType?: 'meaning' | 'hiragana';
    examPassed?: boolean;
  }) => void;
  onFinishSession: (
    results: RoundResultItem[],
    activeStage?: StageNumber,
    meta?: {
      durationSec: number;
      hintsUsed: number;
      fastSlips: number;
      partialCreditCount: number;
      survivalMode?: boolean;
      survivalCleared?: boolean;
      survivalLivesLeft?: number;
      survivalMaxLives?: number;
      crucibleBadgesEarned?: CrucibleBadgeId[];
    },
    returnToSetup?: boolean
  ) => void;
  onBack: () => void;
  onExitToMenu: () => void;
}

export function Mode1Arena({
  stage,
  queue: initialQueue,
  progressMap,
  dailyStreak,
  roundCounter,
  initialPhase = 'setup',
  initialScript = 'kanji',
  initialDifficulty,
  kanaProgress,
  onRecordKanaOutcome,
  initialSurvivalMode = false,
  unlockedCrucibleBadges = [],
  survivalClears = 0,
  mode2WordMemory,
  fieldArchive,
  living,
  livingFocusChars,
  airiMemory,
  savedAiriNotes = [],
  recentSessions,
  sessionCount = 0,
  onSelectAiriOutfit,
  onToggleSaveNote,
  onRecordAiriTelemetry,
  onOpenSessionHistory,
  onInspectStageKanji,
  onChangeStage,
  onRecordAnswer,
  onForgeTriggered,
  onForgeEntry,
  onActiveRecallOutcome,
  onRecordWritingOutcome,
  onFinishSession,
  onBack,
  onExitToMenu,
}: Mode1ArenaProps) {
  const { resolvedTheme } = useColorMode();
  const isLight = resolvedTheme === 'light';
  const displayPrefs = useDisplayPrefs();
  const answerScale = displayPrefs.mode1AnswerScale;
  const scaledTileMinHeight = Math.round(46 * Math.max(1, 0.4 + answerScale * 0.6));

  // Customizable Pre-Game Session Configuration (persisted locally)
  const [phase, setPhase] = useState<'setup' | 'playing'>(initialPhase);
  const [selectedScript, setSelectedScript] = useState<'kanji' | 'hiragana' | 'katakana'>(initialScript);
  const [startedFromSetup, setStartedFromSetup] = useState(initialPhase === 'setup');
  const [activeStage, setActiveStage] = useState<StageNumber>(stage);
  const [activeAct, setActiveAct] = useState<0 | 1 | 2 | 3 | 4>(0);
  const [config, setConfig] = useState<Mode1SessionConfig>(() => {
    const base = loadMode1SessionPrefs();
    return initialDifficulty ? { ...base, difficulty: initialDifficulty } : base;
  });
  const [activeQueue, setActiveQueue] = useState<KanjiEntry[]>(initialQueue);

  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<RoundResultItem[]>([]);
  const [liveCombo, setLiveCombo] = useState(0);

  // Per-question state (strict 1-choice-at-a-time answering!)
  const [wrongChoices, setWrongChoices] = useState<string[]>([]);
  const [lockedCorrectMulti, setLockedCorrectMulti] = useState<string[]>([]);
  const [hintsRevealed, setHintsRevealed] = useState<number>(0); // 0..4
  const [usedIDontKnow, setUsedIDontKnow] = useState(false);
  const [showIDontKnowPrompt, setShowIDontKnowPrompt] = useState(false);
  const [openRecallOutcomeNote, setOpenRecallOutcomeNote] = useState<{
    resolvedTargetId?: string;
    resolvedForm: string;
    resolvedKind?: 'reading' | 'word' | 'meaning';
    resolvedGloss?: string;
    bonusAwarded: boolean;
    bonusPoints: number;
    coachingTip?: string;
  } | null>(null);
  // Section 01: Optional Post-Round Gemini Usage & Nuance state (zero auto-fetch, explicit Save-to-cache)
  const [geminiNuanceResult, setGeminiNuanceResult] = useState<GeminiNuanceExplanationV1 | null>(null);
  const [geminiNuanceSaved, setGeminiNuanceSaved] = useState(false);
  const [geminiNuanceLoading, setGeminiNuanceLoading] = useState(false);
  const [geminiNuanceError, setGeminiNuanceError] = useState<string | null>(null);
  const geminiNuanceAbortRef = useRef<AbortController | null>(null);
  const geminiNuanceReqIdRef = useRef(0);
  const [lastWrongShake, setLastWrongShake] = useState<string | null>(null);
  const [cardHadFastSlip, setCardHadFastSlip] = useState(false);
  const [resolved, setResolved] = useState<{
    evaluation: Mode1PsychometricEvaluation;
    xpBreakdown: MasteryXpBreakdown;
    skipped: boolean;
    newlyAcquainted: boolean;
  } | null>(null);
  const [showWritingPad, setShowWritingPad] = useState(false);

  // Interactive Pedagogy Sparks (Study-First Mini-Lesson & Trace-to-Recharge Lumen!)
  const [studyFirstOpen, setStudyFirstOpen] = useState(false);
  const [studiedInSessionChars, setStudiedInSessionChars] = useState<string[]>([]);
  const [traceChargeOpen, setTraceChargeOpen] = useState(false);
  const [traceChargedOnCard, setTraceChargedOnCard] = useState(false);
  const traceChargedOnCardRef = useRef(false);
  const traceAutoCloseTimerRef = useRef<number | null>(null);
  const [traceProgress, setTraceProgress] = useState<{
    strokeCount: number;
    totalStrokes: number;
    avgAccuracy: number;
    isComplete: boolean;
  }>({ strokeCount: 0, totalStrokes: 1, avgAccuracy: 0, isComplete: false });
  const [traceRewardBanner, setTraceRewardBanner] = useState<{
    amount: number;
    label: string;
  } | null>(null);
  const [customOptionsExpanded, setCustomOptionsExpanded] = useState(true);

  // Golden Active Recall Forge state
  const [forgeActive, setForgeActive] = useState(false);
  const [forgeSessionXp, setForgeSessionXp] = useState(0);
  const [forgeTriggersInRound, setForgeTriggersInRound] = useState(0);

  // Live Viterbi × Aura 2.0 Evolution Surge state
  const [evolutionEvent, setEvolutionEvent] = useState<Aura2UpgradeEvent | null>(null);
  const [cardBurstKey, setCardBurstKey] = useState(0);
  const prevAura2Ref = useRef<Aura2KanjiEvaluation | null>(null);
  const cardTuning = useMemo(() => loadAura2CardTuning(), []);

  // Project AI.RI Live Companion, Tactical Insight Economy & Iron Crucible Survival Mode state
  const [localAiriOutfit, setLocalAiriOutfit] = useState<AiriOutfitId>(
    airiMemory?.preferredOutfit ?? 'tactical_operator'
  );
  const activeAiriOutfit = airiMemory?.preferredOutfit ?? localAiriOutfit;
  const [airiSpeech, setAiriSpeech] = useState<AiriSpeechPacket | null>(null);
  const [airiThinking, setAiriThinking] = useState<AiriThinkingState | null>(null);
  const [airiNonce, setAiriNonce] = useState(0);
  const [boughtHints, setBoughtHints] = useState<AiriBoughtHintEntry[]>([]);
  const [actionUseCounts, setActionUseCounts] = useState<Partial<Record<AiriShopActionId, number>>>({});
  const [autoDecoyBonusUsed, setAutoDecoyBonusUsed] = useState(false);
  const [deepGeminiLoading, setDeepGeminiLoading] = useState(false);
  const [airiEliminatedChoices, setAiriEliminatedChoices] = useState<string[]>([]);

  // Iron Crucible Survival Lives Mode state
  const [isSurvivalMode, setIsSurvivalMode] = useState<boolean>(initialSurvivalMode);
  const [survivalLives, setSurvivalLives] = useState<number>(SURVIVAL_STARTING_LIVES);
  const [survivalLivesLostTotal, setSurvivalLivesLostTotal] = useState<number>(0);
  const [survivalHeartsRecovered, setSurvivalHeartsRecovered] = useState<number>(0);
  const [survivalCleanStreak, setSurvivalCleanStreak] = useState<number>(0);
  const [survivalFallen, setSurvivalFallen] = useState<boolean>(false);
  const [heartPulseNotice, setHeartPulseNotice] = useState<{
    delta: number;
    label: string;
    key: number;
  } | null>(null);

  // Adaptive Tactical Lumen (◆) Economy state (seeded from queue mastery + pre-game options!)
  const [sessionBudget, setSessionBudget] = useState<AdaptiveSessionBudget>(() => {
    const prefs = loadMode1SessionPrefs();
    return computeAdaptiveSessionBudget(initialQueue, progressMap, initialSurvivalMode, {
      difficulty: prefs.difficulty,
      choiceCount: resolveMode1ChoiceCount(stage, prefs.choiceDensity),
      stage,
      selectAllEnabled: prefs.selectAllEnabled,
      answerTrack: prefs.answerTrack,
    });
  });
  const [insightPoints, setInsightPoints] = useState<number>(() => sessionBudget.startingPoints);
  const sessionMaxBankRef = useRef<number>(
    sessionBudget.shopLocked ? 0 : sessionBudget.maxBankCap
  );
  sessionMaxBankRef.current = sessionBudget.shopLocked ? 0 : sessionBudget.maxBankCap;
  const [pointDeltaBanner, setPointDeltaBanner] = useState<{
    delta: number;
    label: string;
    key: number;
  } | null>(null);
  const [hintlessStreak, setHintlessStreak] = useState<number>(0);
  const [spentThisSession, setSpentThisSession] = useState<number>(0);
  const [spentOnCard, setSpentOnCard] = useState<number>(0);
  const insightPointsRef = useRef<number>(insightPoints);
  insightPointsRef.current = insightPoints;
  const hintlessStreakRef = useRef<number>(0);
  hintlessStreakRef.current = hintlessStreak;
  const spentThisSessionRef = useRef<number>(0);
  spentThisSessionRef.current = spentThisSession;
  const spentOnCardRef = useRef<number>(0);
  spentOnCardRef.current = spentOnCard;
  const totalHintsBoughtSessionRef = useRef<number>(0);
  const survivalLivesRef = useRef<number>(SURVIVAL_STARTING_LIVES);
  survivalLivesRef.current = survivalLives;
  const survivalLivesLostRef = useRef<number>(0);
  survivalLivesLostRef.current = survivalLivesLostTotal;
  const survivalHeartsRecoveredRef = useRef<number>(0);
  survivalHeartsRecoveredRef.current = survivalHeartsRecovered;
  const boughtHintsRef = useRef<AiriBoughtHintEntry[]>(boughtHints);
  boughtHintsRef.current = boughtHints;

  const [airiEngineMeta, setAiriEngineMeta] = useState<AiriEngineMeta>(() => ({
    serverConfigured: false,
    serverStatus: 'checking',
    mode: 'offline',
    primaryModel: '',
    activeModel: '',
    thinkingLevel: 'MEDIUM',
    fallbackModels: [],
    usedFallbackModel: false,
    reason: 'checking_server',
  }));

  const sessionStartRef = useRef<number>(Date.now());
  const sessionFastSlipsRef = useRef<number>(0);
  const lastActivityRef = useRef<number>(Date.now());
  const hesitationFiredRef = useRef<boolean>(false);
  const hesitationTimerRef = useRef<number | null>(null);
  const hesitationDueAt = useRef(0);
  const pausedHesitationMs = useRef<number | null>(null);
  const deepGeminiLoadingRef = useRef<boolean>(false);
  const deepGeminiPendingCostRef = useRef<number>(0);
  const hintAbortRef = useRef<AbortController | null>(null);
  const airiReqSeqRef = useRef<number>(0);
  const airiEngineMetaRef = useRef<AiriEngineMeta>(airiEngineMeta);
  airiEngineMetaRef.current = airiEngineMeta;
  const currentCardKeyRef = useRef<string>('');
  const questionStartRef = useRef<number>(Date.now());
  const { requestLeave, leavePending, leaveDialog } = useLeaveExercise(phase === 'playing', (pausedMs) => {
    sessionStartRef.current += pausedMs;
    questionStartRef.current += pausedMs;
    lastActivityRef.current += pausedMs;
  });

  function leaveRound(action: () => void, destination: string) {
    pausedHesitationMs.current = hesitationTimerRef.current === null
      ? null
      : Math.max(0, hesitationDueAt.current - Date.now());
    clearHesitationTimer();
    requestLeave(action, destination);
  }
  const questionFinalized = useRef(false);
  const lossStreakRef = useRef<number>(0);
  const progressMapRef = useRef(progressMap);
  progressMapRef.current = progressMap;
  const airiMemoryRef = useRef(airiMemory);
  airiMemoryRef.current = airiMemory;

  const adjustInsightPoints = (
    delta: number,
    label: string,
    fx?: { targetEl?: HTMLElement | null; sourceId?: 'shop' | 'hud'; suppressBurst?: boolean }
  ) => {
    if (delta === 0) return;
    if (config.difficulty === 'hard' || sessionBudget.shopLocked) return;
    const cap = sessionMaxBankRef.current;
    if (cap <= 0) return;
    const prevVal = insightPointsRef.current;
    const nextVal = Math.max(0, Math.min(cap, prevVal + delta));
    const realizedDelta = nextVal - prevVal;
    insightPointsRef.current = nextVal;
    setInsightPoints(nextVal);
    if (realizedDelta !== 0) {
      setPointDeltaBanner({ delta: realizedDelta, label, key: Date.now() + Math.random() });
    }
    if (fx?.suppressBurst) return;
    if (realizedDelta > 0) {
      emitLumenEarn({ amount: realizedDelta });
    } else if (realizedDelta < 0) {
      emitLumenSpend({
        amount: -realizedDelta,
        targetEl: fx?.targetEl ?? null,
        sourceId: fx?.sourceId ?? 'hud',
      });
    }
  };

  const buildPointContext = (overrides?: Partial<AiriPointContext>): AiriPointContext => {
    const curPts = overrides?.currentPoints ?? insightPointsRef.current;
    const hStreak = overrides?.hintlessStreak ?? hintlessStreakRef.current;
    const spentSess = overrides?.spentThisSession ?? spentThisSessionRef.current;
    const spentCard = overrides?.spentOnCard ?? spentOnCardRef.current;
    const cardsPlayed = overrides?.cardsPlayed ?? results.length;
    const startingPoints = overrides?.startingPoints ?? sessionBudget.startingPoints;
    const momentumMult = computePushYourLuckMultiplier(hStreak);
    const playstyle = classifyAiriPointPlaystyle({
      currentPoints: curPts,
      startingPoints,
      spentThisSession: spentSess,
      hintlessStreak: hStreak,
      cardsPlayed,
    });
    return {
      currentPoints: curPts,
      startingPoints,
      spentOnCard: spentCard,
      spentThisSession: spentSess,
      momentumMult,
      hintlessStreak: hStreak,
      cardsPlayed,
      playstyle,
      ...overrides,
    };
  };

  const clearHesitationTimer = () => {
    if (hesitationTimerRef.current !== null) {
      window.clearTimeout(hesitationTimerRef.current);
      hesitationTimerRef.current = null;
    }
  };

  const syncAiriEngineMeta = (patch: Partial<AiriEngineMeta>) => {
    const nextMeta: AiriEngineMeta = {
      ...airiEngineMetaRef.current,
      ...patch,
    };
    airiEngineMetaRef.current = nextMeta;
    setAiriEngineMeta(nextMeta);
    if (typeof window !== 'undefined') {
      (window as unknown as Record<string, unknown>).__AIRI_ENGINE_STATUS__ = nextMeta;
    }
  };

  const cancelInFlightGeminiHint = (opts?: {
    refundIfPending?: boolean;
    reasonLabel?: string;
  }) => {
    const wasLoading = deepGeminiLoadingRef.current;
    if (hintAbortRef.current) {
      hintAbortRef.current.abort();
      hintAbortRef.current = null;
    }
    if (wasLoading) {
      airiReqSeqRef.current += 1;
      deepGeminiLoadingRef.current = false;
      setDeepGeminiLoading(false);
      setAiriThinking(null);
      const pendingCost = deepGeminiPendingCostRef.current;
      deepGeminiPendingCostRef.current = 0;
      if (opts?.refundIfPending && pendingCost > 0) {
        spentThisSessionRef.current = Math.max(0, spentThisSessionRef.current - pendingCost);
        setSpentThisSession(spentThisSessionRef.current);
        spentOnCardRef.current = Math.max(0, spentOnCardRef.current - pendingCost);
        setSpentOnCard(spentOnCardRef.current);
        adjustInsightPoints(pendingCost, opts.reasonLabel ?? 'Cancelled', { suppressBurst: true });
      }
    }
  };

  // Probe server-side Gemini availability once on mount (for Upgraded Deep Gemini Hints + Ask-AI.RI!)
  useEffect(() => {
    let active = true;
    fetch('/api/airi/status')
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            configured?: boolean;
            model?: string;
            effectiveModel?: string;
            effectiveThinkingLevel?: string;
            primaryBypassed?: boolean;
            cooldowns?: Array<{ model: string; reason: string; remainingSec: number }>;
            thinkingLevel?: string;
            fallbackModels?: string[];
            reason?: string;
          } | null
        ) => {
          if (!active) return;
          const configured = Boolean(data?.configured);
          const primaryModel = data?.model || DEFAULT_AIRI_GEMINI_MODEL;
          const activeModel = data?.effectiveModel || primaryModel;
          const rawLvl = (
            data?.effectiveThinkingLevel ||
            data?.thinkingLevel ||
            'MEDIUM'
          ).toUpperCase();
          const thinkingLevel: AiriThinkingLevel =
            rawLvl === 'HIGH' || rawLvl === 'MEDIUM' || rawLvl === 'LOW' || rawLvl === 'NONE'
              ? (rawLvl as AiriThinkingLevel)
              : 'MEDIUM';
          syncAiriEngineMeta({
            serverConfigured: configured,
            serverStatus: configured ? 'ready' : 'unavailable',
            mode: 'offline',
            primaryModel,
            activeModel,
            thinkingLevel,
            fallbackModels: Array.isArray(data?.fallbackModels) ? data.fallbackModels : [],
            usedFallbackModel: Boolean(data?.primaryBypassed) || activeModel !== primaryModel,
            cooldowns: Array.isArray(data?.cooldowns) ? data.cooldowns : [],
            reason: data?.reason || (configured ? 'configured' : 'missing_api_key'),
          });
        }
      )
      .catch(() => {
        if (!active) return;
        syncAiriEngineMeta({
          serverConfigured: false,
          serverStatus: 'unavailable',
          mode: 'offline',
          primaryModel: DEFAULT_AIRI_GEMINI_MODEL,
          activeModel: DEFAULT_AIRI_GEMINI_MODEL,
          thinkingLevel: 'MEDIUM',
          fallbackModels: [],
          usedFallbackModel: false,
          cooldowns: [],
          reason: 'server_unreachable',
        });
      });
    return () => {
      active = false;
      clearHesitationTimer();
      if (traceAutoCloseTimerRef.current !== null) {
        window.clearTimeout(traceAutoCloseTimerRef.current);
        traceAutoCloseTimerRef.current = null;
      }
      hintAbortRef.current?.abort();
    };
  }, []);

  const handleSelectAiriOutfit = (next: AiriOutfitId) => {
    setLocalAiriOutfit(next);
    onSelectAiriOutfit?.(next);
  };

  const stageMeta = STAGE_METADATA[activeStage];
  const fullStagePool = KANJI_BY_STAGE[activeStage];
  const stagePool = useMemo(
    () => getKanjiByStageAndAct(activeStage, activeAct),
    [activeStage, activeAct]
  );
  const effectiveChoiceCount = resolveMode1ChoiceCount(activeStage, config.choiceDensity);
  const maxAttempts = getMode1MaxAttempts(config.difficulty);
  const parMs = computeMode1ParMs(effectiveChoiceCount);
  const choiceMult = computeMode1ChoiceMultiplier(effectiveChoiceCount, stageMeta.mode1ChoiceCount);

  // Deterministic pre-session queue + planned round formats + unified Stakes Profile
  // Locked at launch so Setup Preview and Realized Gameplay agree 1-for-1!
  const previewNowRef = useRef<number>(Date.now());
  const setupPreviewBundle = useMemo(() => {
    const seed = hashMode1PreviewSeed([
      activeStage,
      activeAct,
      roundCounter,
      config.roundCount,
      config.difficulty,
      config.choiceDensity,
      config.focusMode,
      config.answerTrack,
      config.selectAllEnabled,
      isSurvivalMode,
    ]);
    const seededRng = createMode1SeededRng(seed);
    const sampleQueue = buildMode1SmartQueue(
      stagePool,
      progressMap,
      config,
      previewNowRef.current,
      seededRng,
      livingFocusChars
    );
    const plannedRounds = planMode1SessionFormats({
      queue: sampleQueue,
      progressMap,
      answerTrack: config.answerTrack,
      difficulty: config.difficulty,
      selectAllEnabled: config.selectAllEnabled,
      choiceCount: effectiveChoiceCount,
      nowMs: previewNowRef.current,
    });
    const stakes = computeMode1SessionStakes({
      queue: sampleQueue,
      progressMap,
      difficulty: config.difficulty,
      choiceCount: effectiveChoiceCount,
      stage: activeStage,
      selectAllEnabled: config.selectAllEnabled,
      answerTrack: config.answerTrack,
      isSurvivalMode,
      plannedFormats: plannedRounds.map((r) => ({
        promptType: r.promptType,
        format: r.format,
        targetKey: r.activeRecallTarget?.targetId,
      })),
      nowMs: previewNowRef.current,
    });
    return { queue: sampleQueue, plannedRounds, stakes };
  }, [stagePool, progressMap, config, isSurvivalMode, effectiveChoiceCount, activeStage, activeAct, roundCounter, livingFocusChars]);

  const setupPreviewStakes: SessionStakesProfile = setupPreviewBundle.stakes;
  const setupPreviewBudget = setupPreviewStakes.budget;
  const [lockedPlannedRounds, setLockedPlannedRounds] = useState<PlannedMode1Round[]>([]);
  const [lockedSessionStakes, setLockedSessionStakes] = useState<SessionStakesProfile | null>(null);
  const activeRecallCountRef = useRef<number>(0);

  // Smart Guided Setup Recommendation ("Recommended For You") computed from real user history!
  const recommendedPlan = useMemo(
    () => buildRecommendedMode1Preset(stagePool, progressMap, activeStage),
    [stagePool, progressMap, activeStage]
  );

  // Stage psychometric + Version Blindspot preview stats for Setup Screen
  const setupStats = useMemo(() => {
    let seen = 0;
    let weak = 0;
    let due = 0;
    const now = Date.now();
    for (const k of stagePool) {
      const p = progressMap[k.char];
      if (!p || (p.seenCount === 0 && (p.readingSeenCount ?? 0) === 0)) continue;
      seen++;
      const diag = evaluateMode1KanjiPsychometrics(p, now);
      if (diag.status === 'failing' || diag.status === 'shaky') weak++;
      if (diag.retrievability < 0.88) due++;
    }
    const gapCounts = countVersionBlindspots(stagePool, progressMap);
    return {
      total: stagePool.length,
      seen,
      unseen: Math.max(0, stagePool.length - seen),
      weak,
      due,
      versionGaps: gapCounts.totalGaps,
    };
  }, [stagePool, progressMap]);

  const updateConfig = (patch: Partial<Mode1SessionConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      saveMode1SessionPrefs(next);
      return next;
    });
  };

  const launchWithConfig = (launchCfg: Mode1SessionConfig, launchSurvival: boolean) => {
    playSound('stageSelect');
    const launchChoiceCount = resolveMode1ChoiceCount(activeStage, launchCfg.choiceDensity);
    const launchNow = Date.now();
    const matchesCurrentPreview =
      launchSurvival === isSurvivalMode &&
      launchCfg.roundCount === config.roundCount &&
      launchCfg.difficulty === config.difficulty &&
      launchCfg.choiceDensity === config.choiceDensity &&
      launchCfg.focusMode === config.focusMode &&
      launchCfg.answerTrack === config.answerTrack &&
      launchCfg.selectAllEnabled === config.selectAllEnabled;

    const smartQueue = matchesCurrentPreview
      ? setupPreviewBundle.queue
      : buildMode1SmartQueue(
          stagePool,
          progressMap,
          launchCfg,
          launchNow,
          createMode1SeededRng(
            hashMode1PreviewSeed([
              activeStage,
              activeAct,
              roundCounter,
              launchCfg.roundCount,
              launchCfg.difficulty,
              launchCfg.choiceDensity,
              launchCfg.focusMode,
              launchCfg.answerTrack,
              launchCfg.selectAllEnabled,
              launchSurvival,
            ])
          ),
          livingFocusChars
        );
    const plannedRounds = matchesCurrentPreview
      ? setupPreviewBundle.plannedRounds
      : planMode1SessionFormats({
          queue: smartQueue,
          progressMap,
          answerTrack: launchCfg.answerTrack,
          difficulty: launchCfg.difficulty,
          selectAllEnabled: launchCfg.selectAllEnabled,
          choiceCount: launchChoiceCount,
          nowMs: launchNow,
        });
    const stakes = matchesCurrentPreview
      ? setupPreviewBundle.stakes
      : computeMode1SessionStakes({
          queue: smartQueue,
          progressMap,
          difficulty: launchCfg.difficulty,
          choiceCount: launchChoiceCount,
          stage: activeStage,
          selectAllEnabled: launchCfg.selectAllEnabled,
          answerTrack: launchCfg.answerTrack,
          isSurvivalMode: launchSurvival,
          plannedFormats: plannedRounds.map((r) => ({
            promptType: r.promptType,
            format: r.format,
            targetKey: r.activeRecallTarget?.targetId,
          })),
          nowMs: launchNow,
        });
    const budget = stakes.budget;
    setConfig(launchCfg);
    saveMode1SessionPrefs(launchCfg);
    setIsSurvivalMode(launchSurvival);
    setActiveQueue(smartQueue);
    setLockedPlannedRounds(plannedRounds);
    setLockedSessionStakes(stakes);
    activeRecallCountRef.current = 0;
    setSessionBudget(budget);
    const sessionCap = budget.shopLocked ? 0 : budget.maxBankCap;
    const sessionStart = budget.shopLocked ? 0 : budget.startingPoints;
    sessionMaxBankRef.current = sessionCap;
    insightPointsRef.current = sessionStart;
    setInsightPoints(sessionStart);
    hintlessStreakRef.current = 0;
    setHintlessStreak(0);
    spentThisSessionRef.current = 0;
    setSpentThisSession(0);
    spentOnCardRef.current = 0;
    setSpentOnCard(0);
    setPointDeltaBanner(null);
    totalHintsBoughtSessionRef.current = 0;
    setStudiedInSessionChars([]);
    setStudyFirstOpen(false);
    setTraceChargeOpen(false);
    setTraceChargedOnCard(false);
    traceChargedOnCardRef.current = false;
    setTraceRewardBanner(null);
    setTraceProgress({ strokeCount: 0, totalStrokes: 1, avgAccuracy: 0, isComplete: false });
    if (traceAutoCloseTimerRef.current !== null) {
      window.clearTimeout(traceAutoCloseTimerRef.current);
      traceAutoCloseTimerRef.current = null;
    }
    setSurvivalLives(SURVIVAL_STARTING_LIVES);
    survivalLivesRef.current = SURVIVAL_STARTING_LIVES;
    setSurvivalLivesLostTotal(0);
    survivalLivesLostRef.current = 0;
    setSurvivalHeartsRecovered(0);
    survivalHeartsRecoveredRef.current = 0;
    setSurvivalCleanStreak(0);
    setSurvivalFallen(false);
    setHeartPulseNotice(null);
    setIndex(0);
    setResults([]);
    setLiveCombo(0);
    setForgeTriggersInRound(0);
    sessionStartRef.current = Date.now();
    sessionFastSlipsRef.current = 0;
    resetQuestionState();
    setPhase('playing');
  };

  const launchCustomizedSession = () => {
    launchWithConfig(config, isSurvivalMode);
  };

  const currentKanji = activeQueue[index];
  currentCardKeyRef.current = `${index}:${currentKanji?.char ?? ''}`;
  const currentProgress = currentKanji ? progressMap[currentKanji.char] : undefined;
  const currentDiag = useMemo(
    () => evaluateMode1KanjiPsychometrics(currentProgress),
    [currentProgress]
  );
  const currentAura2 = useMemo(
    () => (currentKanji ? evaluateLiveKanjiAura2(currentKanji.char, currentProgress) : null),
    [currentKanji, currentProgress]
  );

  // Freeze each card's question on card index so options never shift on resolve.
  // Uses the locked pre-session plan (so Setup Preview & realized session formats agree 1-for-1!)
  const question = useMemo(() => {
    if (phase !== 'playing' || !currentKanji) return null;
    const progressSnap = progressMapRef.current[currentKanji.char];
    const lockedSlot =
      lockedPlannedRounds[index]?.char === currentKanji.char
        ? lockedPlannedRounds[index]
        : undefined;
    const promptType =
      lockedSlot?.promptType ??
      resolveCardPromptType({
        track: config.answerTrack,
        kanji: currentKanji,
        progress: progressSnap,
        questionIndex: index,
      });
    const planned = lockedSlot
      ? {
          variant: lockedSlot.variant,
          activeRecallTarget: lockedSlot.activeRecallTarget,
        }
      : planMode1QuestionFormat({
          kanji: currentKanji,
          progress: progressSnap,
          promptType,
          answerTrack: config.answerTrack,
          difficulty: config.difficulty,
          selectAllEnabled: config.selectAllEnabled,
          questionIndex: index,
          totalRounds: activeQueue.length,
          activeRecallCountSoFar: activeRecallCountRef.current,
          choiceCount: effectiveChoiceCount,
        });
    if (planned.variant === 'active-recall' && planned.activeRecallTarget) {
      if (!lockedSlot) activeRecallCountRef.current += 1;
      const attemptId = `m1_ar_${currentKanji.char}_${index}_${roundCounter}`;
      return {
        kanji: currentKanji,
        variant: 'active-recall' as const,
        promptType,
        targetMeanings: [planned.activeRecallTarget.expectedCanonical],
        choices: [],
        activeRecallTarget: planned.activeRecallTarget,
        attemptId,
      };
    }
    const forceVariant = !config.selectAllEnabled
      ? ('single' as const)
      : planned.variant === 'select-all'
        ? ('select-all' as const)
        : ('single' as const);
    return {
      ...buildMode1Question({
        target: currentKanji,
        stagePool,
        allPool: ALL_KANJI,
        choiceCount: effectiveChoiceCount,
        progress: progressSnap,
        questionIndex: index,
        forceVariant,
        promptType,
      }),
      attemptId: `m1_mcq_${currentKanji.char}_${index}_${roundCounter}`,
    };
  }, [
    phase,
    currentKanji,
    index,
    activeQueue.length,
    lockedPlannedRounds,
    roundCounter,
    stagePool,
    effectiveChoiceCount,
    config.selectAllEnabled,
    config.difficulty,
    config.answerTrack,
  ]);

  // Capture baseline Viterbi × Aura 2.0 evaluation on card entry, and detect live evolutions
  useEffect(() => {
    if (phase !== 'playing' || !currentKanji) return;
    const prevProg = progressMapRef.current[currentKanji.char];
    prevAura2Ref.current = evaluateLiveKanjiAura2(currentKanji.char, prevProg);
    setEvolutionEvent(null);
    if (!prevProg || prevProg.seenCount === 0) {
      playSound('kanjiFirstSeen');
    }
  }, [phase, currentKanji, index]);

  useEffect(() => {
    if (phase !== 'playing' || !currentKanji || !prevAura2Ref.current || !currentAura2) return;
    const upgrade = detectAura2Upgrade(prevAura2Ref.current, currentAura2);
    if (upgrade) {
      setEvolutionEvent(upgrade);
      setCardBurstKey((k) => k + 1);
      prevAura2Ref.current = currentAura2;
      playAuraUnlockSound(upgrade.isRare);

      // NEVER overwrite AI.RI's specialized end-of-card reaction with mechanical tier spam!
      // Only weave a quiet, in-character closing note if a notable tier (T2+ or Rare) unlocked.
      const newTier = upgrade.newTier ?? 1;
      if (upgrade.isRare || newTier >= 2) {
        const auraLine = pickFreshAiriVoiceLine('aura_evolved', AIRI_AURA_EVOLVED_LINES);
        speakAiriVoice(auraLine.text, {
          emotion: auraLine.emotion,
          voisonaPresetId: auraLine.voisonaPresetId,
        });
        const isRareTier = Boolean(upgrade.isRare || newTier >= 4);
        const milestoneNote = isRareTier
          ? `Your recall also pushed 「${currentKanji.char}」 into a rare high-tier aura state. That kind of stability lasts.`
          : `「${currentKanji.char}」 settled deeper into your memory curve after that solve.`;
        setAiriSpeech((prev) => {
          if (!prev || deepGeminiLoadingRef.current) return prev;
          if (prev.enBody.includes('memory curve') || prev.enBody.includes('high-tier aura')) {
            return prev;
          }
          return {
            ...prev,
            mood: isRareTier ? 'sparkle_surge' : prev.mood,
            enBody: `${prev.enBody} ${milestoneNote}`,
          };
        });
      }
    }
  }, [phase, currentKanji, currentAura2]);

  const choices = question?.choices ?? [];
  const isActiveRecallRound =
    question?.variant === 'active-recall' && Boolean(question?.activeRecallTarget);
  const activeParMs =
    isActiveRecallRound && question?.activeRecallTarget
      ? computeTypingParMs(question.activeRecallTarget)
      : parMs;
  const isSelectAll = question?.variant === 'select-all';
  const isHiraganaPrompt = question?.promptType === 'hiragana';
  const hiraganaChoiceMeta = question?.hiraganaChoiceMeta;
  const targetMeanings = question?.targetMeanings ?? (currentKanji ? [currentKanji.meaning] : []);
  const sessionEarlierChars = useMemo(() => results.map((r) => r.kanji.char), [results]);
  const currentFacet = useMemo(
    () => (currentKanji ? evaluateKanjiFacetProfile(currentKanji, currentProgress) : null),
    [currentKanji, currentProgress]
  );
  const currentKnowledge = useMemo(
    () =>
      currentKanji
        ? assessUserKanjiKnowledge(
            currentKanji,
            currentProgress,
            targetMeanings,
            lockedCorrectMulti,
            mode2WordMemory
          )
        : null,
    [currentKanji, currentProgress, targetMeanings, lockedCorrectMulti, mode2WordMemory]
  );

  const unifiedReadings = useMemo(() => {
    if (!currentKanji) return [];
    return getUnifiedReadings(currentKanji, 5);
  }, [currentKanji]);

  const currentNuanceGuide = useMemo(
    () => (currentKanji ? buildKanjiNuanceGuide(currentKanji) : null),
    [currentKanji]
  );

  // Section 01: Canonical post-round Usage & Nuance request payload & opt-in cache lookup
  const geminiNuanceRequestPayload = useMemo(() => {
    if (!currentKanji || !question || !resolved) return null;
    const isOpenRecallRound = Boolean(question.variant === 'active-recall' && question.activeRecallTarget?.openRecallMode);
    const promptKind: 'english' | 'hiragana' | 'open_recall' = isOpenRecallRound
      ? 'open_recall'
      : question.promptType === 'hiragana'
        ? 'hiragana'
        : 'english';
    const testedAnswers = buildTestedAnswerIdentities({
      kanji: currentKanji,
      promptType: promptKind,
      targetAnswers: question.targetMeanings,
      resolvedOpenRecall: isOpenRecallRound && openRecallOutcomeNote
        ? {
            targetId: openRecallOutcomeNote.resolvedTargetId,
            form: openRecallOutcomeNote.resolvedForm,
            kind: openRecallOutcomeNote.resolvedKind,
            gloss: openRecallOutcomeNote.resolvedGloss,
          }
        : undefined,
    });
    return buildNuanceGeminiRequestPayload({
      kanji: currentKanji,
      promptType: promptKind,
      answers: testedAnswers,
      focusForm: isOpenRecallRound ? openRecallOutcomeNote?.resolvedForm : undefined,
    });
  }, [currentKanji, question, resolved, openRecallOutcomeNote]);

  // Load saved opt-in cache cleanly when round resolves; abort & discard any in-flight request on round change
  useEffect(() => {
    geminiNuanceAbortRef.current?.abort();
    geminiNuanceAbortRef.current = null;
    geminiNuanceReqIdRef.current += 1;
    setGeminiNuanceLoading(false);
    setGeminiNuanceError(null);
    if (!geminiNuanceRequestPayload) {
      setGeminiNuanceResult(null);
      setGeminiNuanceSaved(false);
      return;
    }
    const cached = loadSavedGeminiNuance(geminiNuanceRequestPayload.cacheKey);
    if (cached) {
      setGeminiNuanceResult(cached);
      setGeminiNuanceSaved(true);
    } else {
      setGeminiNuanceResult(null);
      setGeminiNuanceSaved(false);
    }
    return () => {
      geminiNuanceAbortRef.current?.abort();
      geminiNuanceAbortRef.current = null;
    };
  }, [geminiNuanceRequestPayload?.cacheKey]);

  const handleRequestGeminiNuance = async () => {
    if (!geminiNuanceRequestPayload) return;
    geminiNuanceAbortRef.current?.abort();
    const controller = new AbortController();
    geminiNuanceAbortRef.current = controller;
    const reqId = ++geminiNuanceReqIdRef.current;
    const expectedKey = geminiNuanceRequestPayload.cacheKey;

    setGeminiNuanceLoading(true);
    setGeminiNuanceError(null);
    playSound('uiClick');

    const res = await requestGeminiNuanceExplanation({
      payload: geminiNuanceRequestPayload,
      signal: controller.signal,
    });

    // Guard against stale delayed responses after changing rounds!
    if (reqId !== geminiNuanceReqIdRef.current || controller.signal.aborted) {
      return;
    }
    setGeminiNuanceLoading(false);
    if (!res.ok || !res.explanation) {
      if (!res.aborted) {
        setGeminiNuanceError(res.error ?? 'Could not reach Gemini right now. Standard explanation remains intact.');
      }
      return;
    }
    if (res.explanation.cacheKey !== expectedKey) return;
    // Keep result ephemeral until learner explicitly clicks Save!
    setGeminiNuanceResult(res.explanation);
    setGeminiNuanceSaved(false);
  };

  const handleSaveGeminiNuance = () => {
    if (!geminiNuanceResult) return;
    saveApprovedGeminiNuance(geminiNuanceResult);
    setGeminiNuanceSaved(true);
    playSound('learned');
  };

  const handleUnsaveGeminiNuance = () => {
    if (!geminiNuanceRequestPayload) return;
    removeSavedGeminiNuance(geminiNuanceRequestPayload.cacheKey);
    setGeminiNuanceSaved(false);
    playSound('uiClick');
  };

  // Escape key returns safely from the "I don't know / Skip" confirmation prompt
  useEffect(() => {
    if (!showIDontKnowPrompt || resolved) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        playSound('uiClick');
        setShowIDontKnowPrompt(false);
        setUsedIDontKnow(false);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [showIDontKnowPrompt, resolved]);

  const totalSessionXp = results.reduce((sum, r) => sum + (r.xpEarned ?? 0), 0);
  const totalSessionPoints = results.reduce((sum, r) => sum + r.score, 0);
  const wrongAttemptCount = wrongChoices.length;
  const attemptsLeft = Math.max(0, maxAttempts - wrongAttemptCount);
  const hasAttemptedOnce = wrongAttemptCount > 0 || lockedCorrectMulti.length > 0;
  const hintsAllowed = config.difficulty !== 'hard';
  const effectiveHintsAllowed = hintsAllowed && !isActiveRecallRound;
  const giveUpUnlocked = config.difficulty === 'guided' || hasAttemptedOnce;
  const activeWrongRemainingCount = choices.filter(
    (c) =>
      !targetMeanings.includes(c) &&
      !wrongChoices.includes(c) &&
      !airiEliminatedChoices.includes(c)
  ).length;
  const canEliminateNoise = !resolved && effectiveHintsAllowed && activeWrongRemainingCount >= 1;
  const isUnseenCard = !currentProgress || currentProgress.seenCount === 0;
  const isFirstHiraganaCard = isHiraganaPrompt && (currentProgress?.readingSeenCount ?? 0) === 0;
  const freeFirstClueAvailable =
    !resolved &&
    effectiveHintsAllowed &&
    (isUnseenCard || isFirstHiraganaCard) &&
    (actionUseCounts.sense_map ?? 0) === 0;
  const canStudyFirst =
    !resolved &&
    effectiveHintsAllowed &&
    !isSurvivalMode &&
    Boolean(currentKanji) &&
    !studiedInSessionChars.includes(currentKanji.char) &&
    (isUnseenCard || isFirstHiraganaCard || insightPoints <= 6);
  const canTraceCharge = !resolved && effectiveHintsAllowed && !traceChargedOnCard && Boolean(currentKanji);

  const buildAiriContext = (overrides?: Partial<AiriCardContext>): AiriCardContext | null => {
    if (!currentKanji) return null;
    return {
      kanji: currentKanji,
      progress: progressMapRef.current[currentKanji.char],
      promptType: question?.promptType ?? 'english',
      questionVariant: question?.variant,
      activeRecallTarget: question?.activeRecallTarget,
      shopLocked: !effectiveHintsAllowed,
      hiraganaChoiceMeta: question?.hiraganaChoiceMeta,
      choices,
      targetMeanings,
      wrongChoices,
      lockedCorrectMulti,
      airiEliminatedChoices,
      isSelectAll,
      hintsRevealed,
      attemptsLeft,
      maxAttempts,
      liveCombo,
      lossStreak: lossStreakRef.current,
      sessionEarlierChars,
      mode2WordMemory,
      airiMemory: airiMemoryRef.current,
      recentSessions,
      cardIndex: index,
      totalCards: activeQueue.length,
      ...overrides,
    };
  };

  /**
   * Instant 0ms Offline Speech Commit (used by DEFAULT for ALL normal turns,
   * choices, partial locks, resolves, session start, and hesitation!).
   * Live Gemini is reserved strictly for the Upgraded Deep Gemini Hint & Ask-AI.RI!
   */
  const commitOfflineSpeech = (
    speech: AiriSpeechPacket,
    onCommitted?: (finalSpeech: AiriSpeechPacket) => void,
    opts?: { preserveDeepThinking?: boolean }
  ) => {
    if (!(opts?.preserveDeepThinking && deepGeminiLoadingRef.current)) {
      setAiriThinking(null);
    }
    setAiriSpeech(speech);
    setAiriNonce((n) => n + 1);
    onCommitted?.(speech);
  };

  // Fire AI.RI's Session Start (Card 0) or Card Opening (Card 1+) whenever a card enters — instant offline!
  useEffect(() => {
    if (phase !== 'playing' || !currentKanji || !question) return;
    clearHesitationTimer();
    cancelInFlightGeminiHint({ refundIfPending: false });
    const cardIsActiveRecall = question.variant === 'active-recall' && Boolean(question.activeRecallTarget);
    const ctx: AiriCardContext = {
      kanji: currentKanji,
      progress: progressMapRef.current[currentKanji.char],
      promptType: question.promptType ?? 'english',
      questionVariant: question.variant,
      activeRecallTarget: question.activeRecallTarget,
      shopLocked: !hintsAllowed || cardIsActiveRecall,
      hiraganaChoiceMeta: question.hiraganaChoiceMeta,
      choices: question.choices,
      targetMeanings: question.targetMeanings,
      wrongChoices: [],
      lockedCorrectMulti: [],
      airiEliminatedChoices: [],
      isSelectAll: question.variant === 'select-all',
      hintsRevealed: 0,
      attemptsLeft: maxAttempts,
      maxAttempts,
      liveCombo,
      lossStreak: lossStreakRef.current,
      sessionEarlierChars: results.map((r) => r.kanji.char),
      mode2WordMemory,
      airiMemory: airiMemoryRef.current,
      recentSessions,
      cardIndex: index,
      totalCards: activeQueue.length,
    };
    let opening =
      index === 0
        ? synthesizeAiriSessionStart({
            ctx,
            stage: activeStage,
            difficulty: config.difficulty,
            roundCount: activeQueue.length,
            recentSessions,
          })
        : synthesizeAiriCardGreeting(ctx);
    if (isSurvivalMode && index === 0) {
      opening = {
        ...opening,
        mood: 'crucible_stance',
        tag: `Iron Crucible · ${SURVIVAL_STARTING_LIVES} Lives`,
        enBody: `Iron Crucible active with ${SURVIVAL_STARTING_LIVES} hearts and ${insightPointsRef.current} ${LUMEN_CURRENCY_NAME} (${sessionBudget.calibrationLabel}). Every wrong tap cracks a heart; four clean solves mend one back. ${opening.enBody}`,
      };
    } else if (index > 0 && !cardIsActiveRecall && hintsAllowed) {
      const pointRemark = buildAiriPointAwarenessRemark(buildPointContext(), 'card_open');
      if (pointRemark) {
        opening = {
          ...opening,
          enBody: `${opening.enBody} ${pointRemark}`,
        };
      }
    }
    spentOnCardRef.current = 0;
    setSpentOnCard(0);
    setBoughtHints([]);
    setActionUseCounts({});
    setAutoDecoyBonusUsed(false);
    deepGeminiLoadingRef.current = false;
    deepGeminiPendingCostRef.current = 0;
    setDeepGeminiLoading(false);
    setAiriEliminatedChoices([]);
    lastActivityRef.current = Date.now();
    hesitationFiredRef.current = false;

    commitOfflineSpeech(opening);
    if (index === 0) {
      const hour = new Date().getHours();
      const openLine = isSurvivalMode
        ? pickFreshAiriVoiceLine('session_open_crucible', AIRI_SESSION_OPEN_CRUCIBLE)
        : hour >= 23 || hour < 5
          ? pickFreshAiriVoiceLine('session_open_night', AIRI_SESSION_OPEN_LATE_NIGHT)
          : hour >= 5 && hour < 10
            ? pickFreshAiriVoiceLine('session_open_morning', AIRI_SESSION_OPEN_MORNING)
            : pickFreshAiriVoiceLine('session_open_std', AIRI_SESSION_OPEN_STANDARD);
      speakAiriVoice(openLine.text, {
        emotion: openLine.emotion,
        voisonaPresetId: openLine.voisonaPresetId,
      });
    } else {
      const progSnap = progressMapRef.current[currentKanji.char];
      const isLeechCard =
        Boolean(progSnap) &&
        (progSnap?.wrongCount ?? 0) >= 2 &&
        (progSnap?.wrongCount ?? 0) >= (progSnap?.correctCount ?? 0);
      const hasSharedCastCard = Boolean(
        mode2WordMemory &&
          Object.values(mode2WordMemory).some(
            (m) => (m.targetChar === currentKanji.char || m.word.includes(currentKanji.char)) && m.attempts > 0
          )
      );
      const specialOpen = buildAiriSpecialCardOpenVoiceLine({
        isFinalCard: index === activeQueue.length - 1 && activeQueue.length >= 3,
        isLeech: isLeechCard,
        hasSharedCast: hasSharedCastCard,
        isCrucible: isSurvivalMode,
      });
      if (specialOpen) {
        speakAiriVoice(specialOpen.text, {
          emotion: specialOpen.emotion,
          voisonaPresetId: specialOpen.voisonaPresetId,
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, currentKanji?.char, index, question]);

  // Gentle ONE-TIME hesitation check ONLY when user hasn't bought a hint, clicked, or opened Deep Gemini!
  useEffect(() => {
    clearHesitationTimer();
    if (leavePending) return;
    const remaining = pausedHesitationMs.current ?? 14000;
    pausedHesitationMs.current = null;
    if (
      phase !== 'playing' ||
      resolved ||
      !currentKanji ||
      !question ||
      hintsRevealed > 0 ||
      boughtHints.length > 0 ||
      wrongAttemptCount > 0 ||
      lockedCorrectMulti.length > 0 ||
      deepGeminiLoading ||
      deepGeminiLoadingRef.current ||
      Boolean(airiThinking?.active) ||
      studyFirstOpen ||
      traceChargeOpen ||
      showIDontKnowPrompt ||
      hesitationFiredRef.current
    ) {
      return;
    }
    const armedCardKey = currentCardKeyRef.current;
    const armedReqSeq = airiReqSeqRef.current;
    hesitationDueAt.current = Date.now() + remaining;
    hesitationTimerRef.current = window.setTimeout(() => {
      hesitationTimerRef.current = null;
      if (
        hesitationFiredRef.current ||
        deepGeminiLoadingRef.current ||
        boughtHintsRef.current.length > 0 ||
        currentCardKeyRef.current !== armedCardKey ||
        airiReqSeqRef.current !== armedReqSeq
      ) {
        return;
      }
      hesitationFiredRef.current = true;
      const ctx = buildAiriContext();
      if (!ctx) return;
      const nudge = synthesizeAiriHesitationNudge(ctx);
      commitOfflineSpeech(nudge, (finalSpeech) => {
        onRecordAiriTelemetry?.({ hesitationsDelta: 1, phraseUsed: finalSpeech.jpLead });
      });
      const nudgeLine = pickFreshAiriVoiceLine('hesitation', AIRI_HESITATION_LINES);
      speakAiriVoice(nudgeLine.text, {
        emotion: nudgeLine.emotion,
        voisonaPresetId: nudgeLine.voisonaPresetId,
      });
    }, remaining);
    return () => clearHesitationTimer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    leavePending,
    phase,
    resolved,
    currentKanji?.char,
    index,
    hintsRevealed,
    boughtHints.length,
    wrongAttemptCount,
    lockedCorrectMulti.length,
    deepGeminiLoading,
    airiThinking?.active,
    studyFirstOpen,
    traceChargeOpen,
    showIDontKnowPrompt,
  ]);

  /**
   * 3rd-Hint Auto-Elimination Bonus:
   * When the learner buys their 3rd hint on a card (and hasn't already cleared noise),
   * AI.RI automatically strips 1 to 2 wrong decoys for free and logs why they do not fit.
   */
  const maybeApplyThirdHintAutoDecoyBonus = (
    nextBoughtCount: number,
    actionJustBought: AiriShopActionId,
    currentElims: string[]
  ) => {
    if (
      nextBoughtCount < 3 ||
      autoDecoyBonusUsed ||
      actionJustBought === 'rule_out' ||
      !currentKanji
    ) {
      return null;
    }
    const remainingWrong = choices.filter(
      (c) => !targetMeanings.includes(c) && !wrongChoices.includes(c) && !currentElims.includes(c)
    );
    if (remainingWrong.length < 2) return null;

    const ctx = buildAiriContext({ airiEliminatedChoices: currentElims });
    if (!ctx) return null;
    const autoElim = synthesizeAiriSelectiveElimination(ctx, remainingWrong.length >= 3 ? 2 : 1);
    if (!autoElim || autoElim.eliminatedChoices.length === 0) return null;

    setAutoDecoyBonusUsed(true);
    const updatedElims = Array.from(new Set([...currentElims, ...autoElim.eliminatedChoices]));
    setAiriEliminatedChoices(updatedElims);

    const bonusEntry: AiriBoughtHintEntry = {
      id: `auto_elim_${Date.now()}`,
      badgeLabel: `3rd-Hint Auto-Clear (${autoElim.eliminatedChoices.length} decoys)`,
      text: autoElim.speech.enBody,
      speech: autoElim.speech,
      isBonusAutoElim: true,
    };
    setBoughtHints((prev) => [...prev, bonusEntry]);
    return bonusEntry;
  };

  /**
   * Reusable Tactical Lumen (◆) Shop Handler:
   * ALL 5 hints are reusable across multi-meaning rounds & repeat passes!
   * - Sense Map cycles updated remaining targets & per-slot POS details
   * - Scene Clue cycles across each remaining unchosen meaning (or escalates Steps 3->4 on single targets)
   * - Word Link cycles through distinct verified Japanese compounds (excluding already-shown words)
   * - Cut 2 Decoys stays reusable as long as wrong decoys remain on the board
   * - Upgraded Gemini Hint stays reusable, forwarding prior hints + remaining targets for fresh angles
   */
  const handleBuyShopAction = (actionId: AiriShopActionId, triggerEl?: HTMLElement | null) => {
    if (resolved || !effectiveHintsAllowed || !currentKanji) return;
    const spec = AIRI_SHOP_ACTIONS[actionId];
    const prevUses = actionUseCounts[actionId] ?? 0;
    const isFreeFirst = actionId === 'sense_map' && freeFirstClueAvailable && prevUses === 0;
    const effectiveCost = isFreeFirst
      ? 0
      : isHiraganaPrompt && actionId === 'word_sound'
        ? 3
        : spec.cost;
    if (insightPointsRef.current < effectiveCost) return;
    if (actionId === 'rule_out' && !canEliminateNoise) return;
    if (actionId === 'deep_gemini' && (deepGeminiLoading || deepGeminiLoadingRef.current)) return;

    playSound('hint');
    clearHesitationTimer();
    hesitationFiredRef.current = true;
    lastActivityRef.current = Date.now();
    setShowIDontKnowPrompt(false);

    // Quick, living anime-style voice comment when buying any hint (never reads the full English paragraph!)
    const shopVoice = pickAiriShopBuyVoiceLine(actionId, index + prevUses + 1);
    speakAiriVoice(shopVoice.text, {
      emotion: shopVoice.emotion,
      voisonaPresetId: shopVoice.voisonaPresetId,
    });

    // Helper: fire the supernova burst ONLY after final paid hint delivery is confirmed,
    // scaled strictly to the actual final net Lumen cost (never on FREE, exhausted, cancelled, or pending!)
    const fireConfirmedHintBurst = (paidAmount: number, sealTierOverride?: 1 | 2 | 3 | 4 | 5) => {
      if (paidAmount <= 0) return;
      emitLumenSpend({
        amount: paidAmount,
        targetEl: triggerEl ?? null,
        sourceId: 'shop',
        sealTier: sealTierOverride,
      });
    };

    const nextUses = prevUses + 1;
    const nextHintsCount = hintsRevealed + 1;
    setHintsRevealed(nextHintsCount);
    totalHintsBoughtSessionRef.current += 1;
    setActionUseCounts((prev) => ({ ...prev, [actionId]: nextUses }));
    if (effectiveCost > 0) {
      spentThisSessionRef.current += effectiveCost;
      setSpentThisSession(spentThisSessionRef.current);
      spentOnCardRef.current += effectiveCost;
      setSpentOnCard(spentOnCardRef.current);
      // Reserve balance silently first; supernova burst fires ONLY on confirmed paid delivery!
      adjustInsightPoints(-effectiveCost, spec.shortLabel, {
        targetEl: triggerEl ?? null,
        sourceId: 'shop',
        suppressBurst: true,
      });
    }

    const ctx = buildAiriContext({ hintsRevealed: nextHintsCount });
    if (!ctx) return;

    const gt = buildAiriGroundTruthContext({
      kanji: currentKanji,
      progress: progressMapRef.current[currentKanji.char],
      promptType: question?.promptType ?? 'english',
      hiraganaChoiceMeta: question?.hiraganaChoiceMeta,
      choices,
      targetMeanings,
      lockedCorrectMulti,
      wrongChoices,
      eliminatedChoices: airiEliminatedChoices,
      hintsRevealed: nextHintsCount,
      attemptsLeft,
      maxAttempts,
      liveCombo,
      lossStreak: lossStreakRef.current,
      sessionEarlierChars,
      mode2WordMemory,
      airiMemory: airiMemoryRef.current,
      recentSessions,
      cardIndex: index,
      totalCards: activeQueue.length,
    });
    const remainingList = gt.remainingTargets.length > 0 ? gt.remainingTargets : targetMeanings;
    const spoiler = buildSpoilerFilter(
      currentKanji,
      remainingList,
      gt.lockedTargets,
      question?.promptType ?? 'english'
    );

    // Anti-duplicate helpers: track exact hint texts AND per-target pass counts so repeat buys
    // ALWAYS escalate to a genuinely new angle — or auto-refund with zero duplicate cards!
    const normalizeHintKey = (txt: string) => txt.replace(/\s+/g, ' ').trim().toLowerCase();
    const existingHintKeys = new Set(
      boughtHintsRef.current.map((h) => normalizeHintKey(h.text))
    );
    const pickLeastHintedTarget = (forActionId: AiriShopActionId) => {
      const counts = new Map<string, number>();
      for (const t of remainingList) counts.set(t, 0);
      for (const h of boughtHintsRef.current) {
        if (h.actionId === forActionId && h.focusTarget && counts.has(h.focusTarget)) {
          counts.set(h.focusTarget, (counts.get(h.focusTarget) ?? 0) + 1);
        }
      }
      let bestIdx = 0;
      let bestCount = counts.get(remainingList[0]) ?? 0;
      for (let i = 1; i < remainingList.length; i++) {
        const c = counts.get(remainingList[i]) ?? 0;
        if (c < bestCount) {
          bestIdx = i;
          bestCount = c;
        }
      }
      return {
        focusTarget: remainingList[bestIdx],
        targetIdx: bestIdx,
        targetPassIndex: bestCount,
      };
    };

    const refundExhaustedHint = (suggestion: string) => {
      // Undo charges cleanly so the player NEVER loses Lumen for an already-exhausted angle!
      setHintsRevealed(hintsRevealed);
      totalHintsBoughtSessionRef.current = Math.max(0, totalHintsBoughtSessionRef.current - 1);
      setActionUseCounts((prev) => ({ ...prev, [actionId]: prevUses }));
      if (effectiveCost > 0) {
        spentThisSessionRef.current = Math.max(0, spentThisSessionRef.current - effectiveCost);
        setSpentThisSession(spentThisSessionRef.current);
        spentOnCardRef.current = Math.max(0, spentOnCardRef.current - effectiveCost);
        setSpentOnCard(spentOnCardRef.current);
        adjustInsightPoints(effectiveCost, 'Refund', { suppressBurst: true });
      }
      const exhaustedSpeech: AiriSpeechPacket = {
        mood: 'curious_tilt',
        archetype: 'origami',
        tag: effectiveCost > 0 ? 'All Angles Given · Refunded' : 'All Angles Given',
        contextClass: 'steady_climb',
        jpLead: '……もう出し切ったよ。',
        enBody: `I already shared every distinct angle for this clue on the remaining answer.${effectiveCost > 0 ? ` Refunded ${effectiveCost} ${LUMEN_CURRENCY_NAME}.` : ''} Try ${suggestion} instead.`,
      };
      commitOfflineSpeech(exhaustedSpeech);
      const exhLine = pickFreshAiriVoiceLine('hint_exhausted', AIRI_HINT_EXHAUSTED_LINES);
      speakAiriVoice(exhLine.text, {
        emotion: exhLine.emotion,
        voisonaPresetId: exhLine.voisonaPresetId,
      });
    };

    // 1. Sense Map & Part-of-Speech (or Broad Meaning & Missing-Version Hook on Hiragana boards!)
    if (actionId === 'sense_map') {
      const remCount = remainingList.length;
      if (isHiraganaPrompt) {
        const metaMap = hiraganaChoiceMeta ?? {};
        let fullText = '';
        for (let pass = 0; pass <= 2; pass++) {
          const candidate =
            pass === 0
              ? buildBroadHiraganaHook({
                  kanji: currentKanji,
                  facet: gt.facetProfile,
                  lockedTargets: gt.lockedTargets,
                  remainingTargets: remainingList,
                  metaMap,
                  hasLeak: spoiler.hasLeak,
                  passIndex: 0,
                })
              : pass === 1
                ? buildBroadHiraganaHook({
                    kanji: currentKanji,
                    facet: gt.facetProfile,
                    lockedTargets: gt.lockedTargets,
                    remainingTargets: remainingList,
                    metaMap,
                    hasLeak: spoiler.hasLeak,
                    passIndex: 1,
                  })
                : remainingList
                    .map((t, idx) => {
                      const m = metaMap[t];
                      const clue = m
                        ? buildMaskedCompoundClue(currentKanji, m, spoiler.hasLeak, 1)
                        : `${t.length} hiragana characters`;
                      return remainingList.length > 1 ? `Missing #${idx + 1}: ${clue}` : clue;
                    })
                    .join(' ');
          if (!existingHintKeys.has(normalizeHintKey(candidate))) {
            fullText = candidate;
            break;
          }
        }
        if (!fullText) {
          refundExhaustedHint('Word Bridge, Sound Shape, Cut 2 Decoys, or Upgraded Gemini');
          return;
        }
        const speech: AiriSpeechPacket = {
          mood: 'explain_holo',
          archetype: 'mashiro',
          tag: isFreeFirst
            ? 'Meaning Hook (FREE)'
            : nextUses > 1
              ? `Meaning Hook #${nextUses}`
              : `Meaning Hook · ${remCount} Left`,
          contextClass: remCount > 1 ? 'select_all_remaining' : 'steady_climb',
          jpLead: nextUses > 1 ? '……読みの構造を分解する。' : '……形と意味を繋げて。',
          enBody: fullText,
        };
        const entry: AiriBoughtHintEntry = {
          id: `sense_map_${nextUses}_${Date.now()}`,
          actionId: 'sense_map',
          badgeLabel: isFreeFirst
            ? 'Meaning Hook (FREE)'
            : nextUses > 1
              ? `Meaning Hook #${nextUses}`
              : 'Meaning Hook',
          text: fullText,
          speech,
          costPaid: effectiveCost,
        };
        const nextCount = boughtHintsRef.current.length + 1;
        fireConfirmedHintBurst(effectiveCost, 1);
        setBoughtHints((prev) => [...prev, entry]);
        commitOfflineSpeech(speech, (s) =>
          onRecordAiriTelemetry?.({ hintsDelta: 1, phraseUsed: s.jpLead })
        );
        maybeApplyThirdHintAutoDecoyBonus(nextCount, 'sense_map', airiEliminatedChoices);
        return;
      }

      const posInfo = summarizeTargetPosTags(remainingList, currentKanji);
      let fullText = '';

      const sensePass0 = (() => {
        const usageNote = remainingList[0]
          ? buildEnglishRemainingUsageNote({
              kanji: currentKanji,
              focusMeaning: remainingList[0],
              lockedMeanings: lockedCorrectMulti,
              hasLeak: spoiler.hasLeak,
            }).summarySentence
          : posInfo.summaryLine;
        const multiPrefix =
          remCount > 1
            ? gt.targetRelation === 'close_nuances'
              ? `${remCount} close nuances left. `
              : `${remCount} meanings left. `
            : '';
        const trapLine = gt.liveBoardTrap
          ? ` Avoid 「${gt.liveBoardTrap.twinChar}」 ("${gt.liveBoardTrap.distractorChoice}").`
          : '';
        return `${multiPrefix}${usageNote}${trapLine}`;
      })();

      const sensePass1 = (() => {
        const perSlot =
          remCount > 1
            ? remainingList
                .map((m, idx) => `#${idx + 1}: ${POS_TAG_META[classifyMeaningPos(m, currentKanji)].shortLabel}`)
                .join(' · ')
            : `Word class: ${POS_TAG_META[classifyMeaningPos(remainingList[0], currentKanji)].shortLabel}`;
        const trapDetail = gt.liveBoardTrap
          ? ` Watch look-alike 「${gt.liveBoardTrap.twinChar}」.`
          : ` Domain: ${currentKanji.category} (${currentKanji.jlpt}).`;
        return `${perSlot}.${trapDetail}`;
      })();

      const sensePass2 = `Reading anchor: 「${gt.spokenKana}」 (${gt.spokenRomaji}) · ${currentKanji.category}.`;

      for (const candidate of [sensePass0, sensePass1, sensePass2]) {
        if (!existingHintKeys.has(normalizeHintKey(candidate))) {
          fullText = candidate;
          break;
        }
      }
      if (!fullText) {
        refundExhaustedHint('Scene Clue, Word Link, Cut 2 Decoys, or Upgraded Gemini');
        return;
      }

      const speech: AiriSpeechPacket = {
        mood: 'explain_holo',
        archetype: 'origami',
        tag:
          nextUses > 1
            ? `Sense Map #${nextUses} · ${remCount} Left`
            : `Sense Map · ${remCount} Left`,
        contextClass: remCount > 1 ? 'select_all_remaining' : 'steady_climb',
        jpLead: nextUses > 1 ? '……さらに分解する。' : '……構造を確認。',
        enBody: fullText,
      };
      const entry: AiriBoughtHintEntry = {
        id: `sense_map_${nextUses}_${Date.now()}`,
        actionId: 'sense_map',
        badgeLabel: isFreeFirst
          ? 'Sense Map (FREE)'
          : nextUses > 1
            ? `Sense Map #${nextUses}`
            : 'Sense Map & POS',
        text: fullText,
        speech,
        posTags: posInfo.tags,
        costPaid: effectiveCost,
      };
      const nextCount = boughtHintsRef.current.length + 1;
      fireConfirmedHintBurst(effectiveCost, 1);
      setBoughtHints((prev) => [...prev, entry]);
      commitOfflineSpeech(speech, (s) =>
        onRecordAiriTelemetry?.({ hintsDelta: 1, phraseUsed: s.jpLead })
      );
      maybeApplyThirdHintAutoDecoyBonus(nextCount, 'sense_map', airiEliminatedChoices);
      return;
    }

    // 2. Scene Clue (English) OR Masked Compound Word Bridge (Hiragana!) — targets least-hinted slot & escalates passes!
    if (actionId === 'scene_clue') {
      const { focusTarget, targetIdx, targetPassIndex } = pickLeastHintedTarget('scene_clue');

      if (isHiraganaPrompt) {
        const targetMeta = hiraganaChoiceMeta?.[focusTarget];
        let bridgeText = '';
        let resolvedPass = targetPassIndex;
        if (targetMeta) {
          for (let pass = targetPassIndex; pass <= 2; pass++) {
            const candidate = buildMaskedCompoundClue(
              currentKanji,
              targetMeta,
              spoiler.hasLeak,
              pass
            );
            if (!existingHintKeys.has(normalizeHintKey(candidate))) {
              bridgeText = candidate;
              resolvedPass = pass;
              break;
            }
          }
        } else {
          const fallback = synthesizeAiriCoachingStep(ctx, 2).hintText;
          if (!existingHintKeys.has(normalizeHintKey(fallback))) {
            bridgeText = fallback;
          }
        }
        if (!bridgeText) {
          refundExhaustedHint('Sound Shape, Cut 2 Decoys, or Upgraded Gemini');
          return;
        }
        const badgeLabel =
          remainingList.length > 1
            ? resolvedPass > 0
              ? `Word Bridge (${targetIdx + 1}/${remainingList.length} · Deeper)`
              : `Word Bridge (${targetIdx + 1}/${remainingList.length})`
            : resolvedPass >= 2
              ? 'Word Bridge · Sound Edges'
              : resolvedPass === 1
                ? targetMeta?.kind === 'word'
                  ? 'Word Bridge · Kanji Split'
                  : 'Word Bridge · 2nd Word'
                : 'Word Bridge';
        const speech: AiriSpeechPacket = {
          mood: 'explain_holo',
          archetype: 'origami',
          tag: badgeLabel,
          contextClass: remainingList.length > 1 ? 'select_all_remaining' : 'steady_climb',
          jpLead:
            resolvedPass >= 1
              ? '……別の角度で分解するね。'
              : targetIdx === 0
                ? '……言葉で聴いて。'
                : '……もう一つの言葉。',
          enBody: bridgeText,
        };
        const entry: AiriBoughtHintEntry = {
          id: `scene_clue_${nextUses}_${Date.now()}`,
          actionId: 'scene_clue',
          focusTarget,
          badgeLabel,
          text: bridgeText,
          speech,
          costPaid: effectiveCost,
        };
        const nextCount = boughtHintsRef.current.length + 1;
        fireConfirmedHintBurst(effectiveCost, 2);
        setBoughtHints((prev) => [...prev, entry]);
        commitOfflineSpeech(speech, (s) =>
          onRecordAiriTelemetry?.({ hintsDelta: 1, phraseUsed: s.jpLead })
        );
        maybeApplyThirdHintAutoDecoyBonus(nextCount, 'scene_clue', airiEliminatedChoices);
        return;
      }

      const focusPos = [classifyMeaningPos(focusTarget, currentKanji)];

      let clueText = '';
      let speech: AiriSpeechPacket | null = null;
      let badgeLabel = 'Scene Clue';

      if (remainingList.length > 1 && targetPassIndex === 0) {
        // Multi-meaning board: illuminate a distinct unhinted remaining meaning first!
        const desc = describeExactActiveMeaning(
          currentKanji,
          focusTarget,
          spoiler.hasLeak,
          index + nextUses * 7
        );
        const validated = enforceAiriVoice(
          {
            jpLead: targetIdx === 0 ? '……形、よく見て。' : '……もう一つの意味。',
            enBody: desc.text,
            tag: `Scene · Sense ${targetIdx + 1}/${remainingList.length}`,
          },
          { allowSpoilers: false, spoilerFilter: spoiler, fallbackEnBody: desc.text }
        );
        if (!existingHintKeys.has(normalizeHintKey(validated.enBody))) {
          clueText = validated.enBody;
          badgeLabel = `Scene · Sense ${targetIdx + 1}/${remainingList.length}`;
          speech = {
            mood: 'explain_holo',
            archetype: 'mashiro',
            tag: badgeLabel,
            contextClass: 'select_all_remaining',
            jpLead: validated.jpLead,
            enBody: validated.enBody,
          };
        }
      }

      if (!clueText) {
        const candidateSteps: Array<{ step: 1 | 3 | 4; label: string }> = [
          { step: 1, label: 'Scene Clue' },
          { step: 3, label: 'Scene · Deeper Contrast' },
          { step: 4, label: 'Scene · Final Focus' },
        ];
        for (const item of candidateSteps) {
          const res = synthesizeAiriCoachingStep(ctx, item.step);
          if (!existingHintKeys.has(normalizeHintKey(res.hintText))) {
            clueText = res.hintText;
            speech = res.speech;
            badgeLabel = item.label;
            break;
          }
        }
      }

      if (!clueText || !speech) {
        refundExhaustedHint('Word Link, Cut 2 Decoys, or Upgraded Gemini');
        return;
      }

      const entry: AiriBoughtHintEntry = {
        id: `scene_clue_${nextUses}_${Date.now()}`,
        actionId: 'scene_clue',
        focusTarget,
        badgeLabel,
        text: clueText,
        speech,
        posTags: focusPos,
        costPaid: effectiveCost,
        compoundChip: speech.compoundChip,
      };
      const nextCount = boughtHintsRef.current.length + 1;
      fireConfirmedHintBurst(effectiveCost, 2);
      setBoughtHints((prev) => [...prev, entry]);
      commitOfflineSpeech(speech, (s) =>
        onRecordAiriTelemetry?.({ hintsDelta: 1, phraseUsed: s.jpLead })
      );
      maybeApplyThirdHintAutoDecoyBonus(nextCount, 'scene_clue', airiEliminatedChoices);
      return;
    }

    // 3. Word Link (English) OR Phonetic Sound Shape (Hiragana) — escalates across passes, zero repeats!
    if (actionId === 'word_sound') {
      const { focusTarget, targetIdx, targetPassIndex } = pickLeastHintedTarget('word_sound');

      if (isHiraganaPrompt) {
        const targetMeta = hiraganaChoiceMeta?.[focusTarget];
        let shapeText = '';
        let resolvedPass = targetPassIndex;
        if (targetMeta) {
          for (let pass = targetPassIndex; pass <= 2; pass++) {
            const candidate = buildPhoneticShapeClue(
              currentKanji,
              targetMeta,
              spoiler.hasLeak,
              pass
            );
            if (!existingHintKeys.has(normalizeHintKey(candidate))) {
              shapeText = candidate;
              resolvedPass = pass;
              break;
            }
          }
        } else {
          const fallback = synthesizeAiriCoachingStep(ctx, 3).hintText;
          if (!existingHintKeys.has(normalizeHintKey(fallback))) {
            shapeText = fallback;
          }
        }
        if (!shapeText) {
          refundExhaustedHint('Word Bridge, Cut 2 Decoys, or Upgraded Gemini');
          return;
        }
        const badgeLabel =
          remainingList.length > 1
            ? resolvedPass > 0
              ? `Sound Shape (${targetIdx + 1}/${remainingList.length} · Deeper)`
              : `Sound Shape (${targetIdx + 1}/${remainingList.length})`
            : resolvedPass >= 2
              ? 'Sound Shape · Texture'
              : resolvedPass === 1
                ? 'Sound Shape · Edges'
                : 'Sound Shape';
        const speech: AiriSpeechPacket = {
          mood: 'explain_holo',
          archetype: 'mashiro',
          tag: badgeLabel,
          contextClass: remainingList.length > 1 ? 'select_all_remaining' : 'steady_climb',
          jpLead: resolvedPass >= 1 ? '……もう少し輪郭を絞るね。' : '……音の輪郭。',
          enBody: shapeText,
        };
        const entry: AiriBoughtHintEntry = {
          id: `word_sound_${nextUses}_${Date.now()}`,
          actionId: 'word_sound',
          focusTarget,
          badgeLabel,
          text: shapeText,
          speech,
          costPaid: effectiveCost,
        };
        const nextCount = boughtHintsRef.current.length + 1;
        fireConfirmedHintBurst(effectiveCost, 3);
        setBoughtHints((prev) => [...prev, entry]);
        commitOfflineSpeech(speech, (s) =>
          onRecordAiriTelemetry?.({ hintsDelta: 1, phraseUsed: s.jpLead })
        );
        maybeApplyThirdHintAutoDecoyBonus(nextCount, 'word_sound', airiEliminatedChoices);
        return;
      }

      const lastUsedWord = [...boughtHintsRef.current]
        .reverse()
        .find((h) => h.actionId === 'word_sound' && h.compoundChip?.word)
        ?.compoundChip?.word;

      let clueText = '';
      let speech: AiriSpeechPacket | null = null;
      let compoundChip: { word: string; reading: string } | undefined;

      if (prevUses === 0) {
        const res = synthesizeAiriCoachingStep(ctx, 2);
        if (!existingHintKeys.has(normalizeHintKey(res.hintText))) {
          clueText = res.hintText;
          speech = res.speech;
          compoundChip = res.speech.compoundChip;
        }
      }
      if (!clueText) {
        for (let attempt = 0; attempt < 3; attempt++) {
          const story = buildPersonalizedWordStory({
            kanji: currentKanji,
            mode2WordMemory,
            seed: index + (nextUses + attempt) * 11,
            hasLeak: spoiler.hasLeak,
            spokenKana: gt.spokenKana,
            spokenRomaji: gt.spokenRomaji,
            targetMeaning: focusTarget,
            sharedCast: gt.encounter.topSharedCast,
            excludeWord: lastUsedWord,
          });
          const validated = enforceAiriVoice(
            {
              jpLead: story.mentionedHeroine ? '……別の記憶もある。' : '……別の言葉で繋ぐ。',
              enBody: story.text,
              tag: `Word Link #${nextUses}`,
            },
            { allowSpoilers: false, spoilerFilter: spoiler, fallbackEnBody: story.text }
          );
          if (!existingHintKeys.has(normalizeHintKey(validated.enBody))) {
            clueText = validated.enBody;
            compoundChip = story.compoundChip;
            speech = {
              mood: story.mentionedHeroine ? 'shared_memory' : 'explain_holo',
              archetype: 'kanade',
              tag: `Word Link #${nextUses}`,
              contextClass: 'steady_climb',
              jpLead: validated.jpLead,
              enBody: validated.enBody,
              compoundChip,
            };
            break;
          }
        }
      }

      if (!clueText || !speech) {
        refundExhaustedHint('Scene Clue, Cut 2 Decoys, or Upgraded Gemini');
        return;
      }

      const entry: AiriBoughtHintEntry = {
        id: `word_sound_${nextUses}_${Date.now()}`,
        actionId: 'word_sound',
        focusTarget,
        badgeLabel: nextUses > 1 ? `Word Link #${nextUses}` : 'Word & Sound',
        text: clueText,
        speech,
        costPaid: effectiveCost,
        compoundChip,
      };
      const nextCount = boughtHintsRef.current.length + 1;
      fireConfirmedHintBurst(effectiveCost, 3);
      setBoughtHints((prev) => [...prev, entry]);
      commitOfflineSpeech(speech, (s) =>
        onRecordAiriTelemetry?.({ hintsDelta: 1, phraseUsed: s.jpLead })
      );
      maybeApplyThirdHintAutoDecoyBonus(nextCount, 'word_sound', airiEliminatedChoices);
      return;
    }

    // 4. Cut 2 Decoys (4 ◆, reusable while wrong decoys remain!)
    if (actionId === 'rule_out') {
      const elimCount = Math.min(2, activeWrongRemainingCount);
      const elim = synthesizeAiriSelectiveElimination(ctx, elimCount);
      if (!elim || elim.eliminatedChoices.length === 0) {
        adjustInsightPoints(spec.cost, 'Refund', { suppressBurst: true });
        spentThisSessionRef.current = Math.max(0, spentThisSessionRef.current - spec.cost);
        setSpentThisSession(spentThisSessionRef.current);
        spentOnCardRef.current = Math.max(0, spentOnCardRef.current - spec.cost);
        setSpentOnCard(spentOnCardRef.current);
        setActionUseCounts((prev) => ({ ...prev, rule_out: prevUses }));
        return;
      }
      fireConfirmedHintBurst(effectiveCost, 4);
      const nextEliminated = Array.from(
        new Set([...airiEliminatedChoices, ...elim.eliminatedChoices])
      );
      setAiriEliminatedChoices(nextEliminated);
      const entry: AiriBoughtHintEntry = {
        id: `rule_out_${nextUses}_${Date.now()}`,
        actionId: 'rule_out',
        badgeLabel: `Cut ${elim.eliminatedChoices.length} Decoy${elim.eliminatedChoices.length === 1 ? '' : 's'}`,
        text: elim.speech.enBody,
        speech: elim.speech,
        costPaid: spec.cost,
      };
      setBoughtHints((prev) => [...prev, entry]);
      commitOfflineSpeech(elim.speech, (s) =>
        onRecordAiriTelemetry?.({ hintsDelta: 1, phraseUsed: s.jpLead })
      );
      return;
    }

    // 5. ✦ Upgraded Deep-Thinking Gemini Hint (6 ◆, reusable — multi-meaning & multi-pass aware!)
    if (actionId === 'deep_gemini') {
      const cardKeyAtRequest = currentCardKeyRef.current;
      const activeSeq = ++airiReqSeqRef.current;
      hintAbortRef.current?.abort();
      const controller = new AbortController();
      hintAbortRef.current = controller;

      const offlineFallbackStep = synthesizeAiriCoachingStep(ctx, prevUses === 0 ? 3 : 4);
      const posInfo = summarizeTargetPosTags(remainingList, currentKanji);
      const livePointCtx = buildPointContext();
      const buyDeepRemark = buildAiriPointAwarenessRemark(livePointCtx, 'buy_deep');

      const liveMeta = airiEngineMetaRef.current;
      const activeModelLabel = formatAiriModelLabel(
        liveMeta.activeModel || liveMeta.primaryModel || DEFAULT_AIRI_GEMINI_MODEL
      );
      const activeLvlSuffix =
        liveMeta.thinkingLevel && liveMeta.thinkingLevel !== 'NONE'
          ? ` · ${liveMeta.thinkingLevel}`
          : '';

      deepGeminiLoadingRef.current = true;
      deepGeminiPendingCostRef.current = effectiveCost;
      setDeepGeminiLoading(true);
      setAiriThinking({
        active: true,
        event: 'deep_gemini_hint',
        bubbleJp: '……深く解析中',
        leadJp: '……少し待って。',
        tag:
          nextUses > 1
            ? `Upgraded Gemini #${nextUses} · ${activeModelLabel}${activeLvlSuffix}`
            : `Upgraded Gemini · ${activeModelLabel}${activeLvlSuffix}`,
        cueEn:
          buyDeepRemark ||
          'Composing a clear, unforgettable mental picture in AI.RI voice.',
      });

      const topCast = gt.encounter.topSharedCast;
      const topCastWord = topCast?.words[0];
      const repeatFocusNote =
        prevUses > 0
          ? ` This is Deep Hint #${nextUses} on this card (${remainingList.length} remaining target${remainingList.length === 1 ? '' : 's'}). Do NOT repeat earlier hints; illuminate an unaddressed remaining meaning or give a completely fresh vivid mental picture.`
          : '';

      fetch('/api/airi/respond', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          event: 'deep_gemini_hint',
          deepThinking: true,
          promptType: question?.promptType ?? 'english',
          char: currentKanji.char,
          jlpt: currentKanji.jlpt,
          category: currentKanji.category,
          facetBlindspotSummary: currentFacet?.hasVersionGap ? currentFacet.detailNote : undefined,
          hiraganaTargetDetails: isHiraganaPrompt
            ? remainingList.map((t) => {
                const m = hiraganaChoiceMeta?.[t];
                const profile = m
                  ? analyzeHiraganaTargetUsage({
                      kanji: currentKanji,
                      target: m,
                      lockedTargets: gt.lockedTargets,
                      metaMap: hiraganaChoiceMeta ?? {},
                      hasLeak: spoiler.hasLeak,
                    })
                  : null;
                return {
                  kind: m?.kind ?? 'kun',
                  moraCount: t.length,
                  meaningGloss: m?.meaningGloss ?? currentKanji.meaning,
                  exampleWord: m?.exampleWord,
                  exampleEnglish: m?.exampleEnglish,
                  formSummary: profile?.formSummary,
                  wordClass: profile?.wordClassLabel,
                  commonality: profile?.commonalityLabel,
                  relativeToLocked: profile?.relativeToLockedNote,
                  averageSpeakerNote: profile?.averageSpeakerNote,
                };
              })
            : undefined,
          remainingTargetUsage: !isHiraganaPrompt
            ? remainingList.slice(0, 3).map((m) =>
                buildEnglishRemainingUsageNote({
                  kanji: currentKanji,
                  focusMeaning: m,
                  lockedMeanings: gt.lockedTargets,
                  hasLeak: spoiler.hasLeak,
                })
              )
            : undefined,
          sessionProgress: `Card ${index + 1} of ${activeQueue.length}${isSurvivalMode ? ` (Iron Crucible Survival · ${survivalLivesRef.current} hearts left)` : ''}`,
          kanjiReadings: {
            spokenKana: gt.spokenKana,
            spokenRomaji: gt.spokenRomaji,
            kun: currentKanji.kun.slice(0, 3),
            on: currentKanji.on.slice(0, 3),
          },
          exampleWords: gt.compoundLinks.slice(0, 4).map((l) => ({
            word: l.word,
            reading: l.reading,
            meaning: l.meaning,
            source: l.source,
          })),
          activeTargets: gt.activeTargets,
          lockedTargets: gt.lockedTargets,
          remainingTargets: remainingList,
          targetRelation: gt.targetRelation,
          activeWrongPool: gt.activeWrongPool.slice(0, 8),
          liveBoardTrap: gt.liveBoardTrap ?? undefined,
          sharedCastDetail: topCast
            ? {
                heroineName: topCast.heroineName,
                word: topCastWord?.word ?? '',
                reading: topCastWord?.reading ?? '',
                wasClean: topCast.overallClean,
                stumbled: !topCast.overallClean,
              }
            : undefined,
          livingEncounter: gt.encounter.livingEncounter ?? undefined,
          attemptsLeft: gt.attemptsLeft,
          isLastAttempt: gt.attemptsLeft === 1,
          hintsRevealed: nextHintsCount,
          coachingFocus: `6-Lumen Upgraded Deep Hint (${posInfo.summaryLine}): Deliver an unforgettable, lived, intuitive scene or analogy in AI.RI's natural kuudere voice that makes this kanji click effortlessly. NEVER narrate the quiz board or say "distractors", NEVER drop unexplained Japanese kanji without (hiragana, English gloss), NEVER end with "Take your time.", and NEVER leak any forbidden answer word.${repeatFocusNote}`,
          priorHintsGiven: boughtHintsRef.current.map((h) => h.text).slice(-4),
          pointEconomy: {
            currentPoints: livePointCtx.currentPoints,
            startingPoints: livePointCtx.startingPoints,
            spentThisSession: livePointCtx.spentThisSession,
            momentumMult: livePointCtx.momentumMult,
            hintlessStreak: livePointCtx.hintlessStreak,
            playstyle: livePointCtx.playstyle,
          },
          behaviorSummary: {
            dominantStyle: gt.behavior.dominantStyle,
            impulsiveness: gt.behavior.impulsivenessIndex,
            hintReliance: gt.behavior.hintRelianceIndex,
            recoveryGrit: gt.behavior.recoveryGritIndex,
            liveCombo: gt.liveCombo,
            lossStreak: gt.lossStreak,
            isLateNight: gt.isLateNight,
            seenCount: gt.encounter.mode1SeenCount,
            missCount: gt.encounter.mode1MissCount,
            readinessTier: gt.readiness.predictedOutcome,
          },
          // Allow 0ms server cache on first pass for identical (char, targets, script);
          // repeat Deep Hints on the same card always bypass cache for a fresh angle!
          skipCache: prevUses > 0,
          allowSpoilers: false,
          forbidden: isHiraganaPrompt
            ? Array.from(new Set(remainingList))
            : Array.from(new Set([currentKanji.meaning, ...remainingList])),
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then(
          (
            data: {
              ok?: boolean;
              fallback?: boolean;
              cached?: boolean;
              model?: string;
              primaryModel?: string;
              effectiveNextModel?: string;
              cooldowns?: Array<{ model: string; reason: string; remainingSec: number }>;
              thinkingLevel?: string;
              usedFallbackModel?: boolean;
              fallbackReason?: string;
              latencyMs?: number;
              jpLead?: string;
              enBody?: string;
            } | null
          ) => {
            if (activeSeq !== airiReqSeqRef.current || currentCardKeyRef.current !== cardKeyAtRequest) {
              return;
            }
            if (hintAbortRef.current === controller) {
              hintAbortRef.current = null;
            }
            deepGeminiLoadingRef.current = false;
            deepGeminiPendingCostRef.current = 0;
            setDeepGeminiLoading(false);
            setAiriThinking(null);

            if (data) {
              const nextActive =
                data.effectiveNextModel || data.model || airiEngineMetaRef.current.activeModel;
              const rawLvl = (data.thinkingLevel || airiEngineMetaRef.current.thinkingLevel || 'MEDIUM').toUpperCase();
              const parsedLvl: AiriThinkingLevel =
                rawLvl === 'HIGH' || rawLvl === 'MEDIUM' || rawLvl === 'LOW' || rawLvl === 'NONE'
                  ? (rawLvl as AiriThinkingLevel)
                  : 'MEDIUM';
              syncAiriEngineMeta({
                activeModel: nextActive,
                thinkingLevel: parsedLvl,
                usedFallbackModel:
                  Boolean(data.usedFallbackModel) ||
                  nextActive !== (data.primaryModel || airiEngineMetaRef.current.primaryModel),
                cooldowns: Array.isArray(data.cooldowns)
                  ? data.cooldowns
                  : airiEngineMetaRef.current.cooldowns,
                lastLatencyMs: typeof data.latencyMs === 'number' ? data.latencyMs : undefined,
                cached: Boolean(data.cached),
                reason: data.fallbackReason || (data.ok ? 'live_ok' : 'fallback_offline'),
              });
            }

            const nextCount = boughtHintsRef.current.length + 1;
            if (data && data.ok && !data.fallback && data.enBody) {
              const validated = enforceAiriVoice(
                {
                  jpLead: data.jpLead || '……深く整理した。',
                  enBody: data.enBody,
                  tag: '✦ Upgraded Gemini Hint',
                },
                {
                  allowSpoilers: false,
                  spoilerFilter: spoiler,
                  fallbackEnBody: offlineFallbackStep.hintText,
                }
              );
              const modelNice = formatAiriModelLabel(data.model);
              const lvl =
                data.thinkingLevel && data.thinkingLevel !== 'NONE'
                  ? ` · ${data.thinkingLevel}`
                  : '';
              const liveSpeech: AiriSpeechPacket = {
                ...offlineFallbackStep.speech,
                mood: 'explain_holo',
                tag: `✦ ${modelNice}${lvl}`,
                jpLead: validated.jpLead,
                enBody: validated.enBody,
              };
              const entry: AiriBoughtHintEntry = {
                id: `deep_gemini_${nextUses}_${Date.now()}`,
                actionId: 'deep_gemini',
                badgeLabel: nextUses > 1 ? `✦ Upgraded Gemini #${nextUses}` : '✦ Upgraded Gemini',
                text: validated.enBody,
                speech: liveSpeech,
                posTags: posInfo.tags,
                costPaid: spec.cost,
                isGeminiDeep: true,
                modelLabel: `${modelNice}${lvl}`,
                compoundChip: offlineFallbackStep.speech.compoundChip,
              };
              fireConfirmedHintBurst(effectiveCost, 5);
              setBoughtHints((prev) => [...prev, entry]);
              commitOfflineSpeech(liveSpeech, (s) =>
                onRecordAiriTelemetry?.({ hintsDelta: 1, phraseUsed: s.jpLead })
              );
              const deepReadyLine = pickFreshAiriVoiceLine('deep_ready', AIRI_HINT_DEEP_READY_LINES);
              speakAiriVoice(deepReadyLine.text, {
                emotion: deepReadyLine.emotion,
                voisonaPresetId: deepReadyLine.voisonaPresetId,
              });
              maybeApplyThirdHintAutoDecoyBonus(nextCount, 'deep_gemini', airiEliminatedChoices);
            } else {
              const netFallbackCost = Math.max(0, effectiveCost - 3);
              spentThisSessionRef.current = Math.max(0, spentThisSessionRef.current - 3);
              setSpentThisSession(spentThisSessionRef.current);
              spentOnCardRef.current = Math.max(0, spentOnCardRef.current - 3);
              setSpentOnCard(spentOnCardRef.current);
              adjustInsightPoints(3, 'Deep Refund', { suppressBurst: true });
              // Section B: burst scales strictly to actual final net paid cost (3 Lumen), never speculative 6!
              fireConfirmedHintBurst(netFallbackCost, 3);
              const fallbackSpeech: AiriSpeechPacket = {
                ...offlineFallbackStep.speech,
                tag: 'Board Contrast (3◆ refunded)',
                enBody: offlineFallbackStep.hintText,
              };
              const entry: AiriBoughtHintEntry = {
                id: `deep_gemini_fb_${nextUses}_${Date.now()}`,
                actionId: 'deep_gemini',
                badgeLabel: 'Board Contrast (Offline)',
                text: offlineFallbackStep.hintText,
                speech: fallbackSpeech,
                posTags: posInfo.tags,
                costPaid: netFallbackCost,
              };
              setBoughtHints((prev) => [...prev, entry]);
              commitOfflineSpeech(fallbackSpeech, (s) =>
                onRecordAiriTelemetry?.({ hintsDelta: 1, phraseUsed: s.jpLead })
              );
              maybeApplyThirdHintAutoDecoyBonus(nextCount, 'deep_gemini', airiEliminatedChoices);
            }
          }
        )
        .catch((err: unknown) => {
          if (
            activeSeq !== airiReqSeqRef.current ||
            currentCardKeyRef.current !== cardKeyAtRequest ||
            (err instanceof Error && err.name === 'AbortError')
          ) {
            return;
          }
          if (hintAbortRef.current === controller) {
            hintAbortRef.current = null;
          }
          deepGeminiLoadingRef.current = false;
          deepGeminiPendingCostRef.current = 0;
          setDeepGeminiLoading(false);
          setAiriThinking(null);
          const netErrCost = Math.max(0, effectiveCost - 3);
          spentThisSessionRef.current = Math.max(0, spentThisSessionRef.current - 3);
          setSpentThisSession(spentThisSessionRef.current);
          spentOnCardRef.current = Math.max(0, spentOnCardRef.current - 3);
          setSpentOnCard(spentOnCardRef.current);
          adjustInsightPoints(3, 'Deep Refund', { suppressBurst: true });
          fireConfirmedHintBurst(netErrCost, 3);
          const entry: AiriBoughtHintEntry = {
            id: `deep_gemini_err_${nextUses}_${Date.now()}`,
            actionId: 'deep_gemini',
            badgeLabel: 'Board Contrast (Offline)',
            text: offlineFallbackStep.hintText,
            speech: offlineFallbackStep.speech,
            posTags: posInfo.tags,
            costPaid: netErrCost,
          };
          setBoughtHints((prev) => [...prev, entry]);
          commitOfflineSpeech(offlineFallbackStep.speech);
        });
    }
  };

  const resetQuestionState = () => {
    clearHesitationTimer();
    cancelInFlightGeminiHint({ refundIfPending: false });
    airiReqSeqRef.current += 1;
    setAiriSpeech(null);
    setAiriThinking(null);
    deepGeminiLoadingRef.current = false;
    deepGeminiPendingCostRef.current = 0;
    setDeepGeminiLoading(false);
    setWrongChoices([]);
    setLockedCorrectMulti([]);
    setHintsRevealed(0);
    setBoughtHints([]);
    setActionUseCounts({});
    setAutoDecoyBonusUsed(false);
    setAiriEliminatedChoices([]);
    setUsedIDontKnow(false);
    setShowIDontKnowPrompt(false);
    setOpenRecallOutcomeNote(null);
    setLastWrongShake(null);
    setCardHadFastSlip(false);
    setResolved(null);
    questionFinalized.current = false;
    setShowWritingPad(false);
    setStudyFirstOpen(false);
    setTraceChargeOpen(false);
    setTraceChargedOnCard(false);
    traceChargedOnCardRef.current = false;
    setTraceRewardBanner(null);
    setTraceProgress({ strokeCount: 0, totalStrokes: 1, avgAccuracy: 0, isComplete: false });
    if (traceAutoCloseTimerRef.current !== null) {
      window.clearTimeout(traceAutoCloseTimerRef.current);
      traceAutoCloseTimerRef.current = null;
    }
    setForgeActive(false);
    setForgeSessionXp(0);
    setEvolutionEvent(null);
    questionStartRef.current = Date.now();
    lastActivityRef.current = Date.now();
    hesitationFiredRef.current = false;
  };

  const finalizeQuestion = (params: {
    wrongAttempts: number;
    hintsUsed: number;
    idontKnow: boolean;
    lost: boolean;
    gaveUp: boolean;
    partialMatchedMeanings?: string[];
    elapsedMsOverride?: number;
    parMsOverride?: number;
    diversityBonusPoints?: number;
  }) => {
    if (!currentKanji || !question || questionFinalized.current) return;
    // Multiple controls can submit before React renders the resolved state.
    questionFinalized.current = true;
    clearHesitationTimer();
    hesitationFiredRef.current = true;
    cancelInFlightGeminiHint({ refundIfPending: true, reasonLabel: 'Hint Refund' });

    const elapsedMs =
      typeof params.elapsedMsOverride === 'number' && params.elapsedMsOverride > 0
        ? Math.max(350, Math.round(params.elapsedMsOverride))
        : Math.max(350, Date.now() - questionStartRef.current);
    const prevProgress = progressMap[currentKanji.char];
    const wasAcquainted = isKanjiAcquainted(prevProgress);

    const matchedMeanings = params.partialMatchedMeanings ?? [];
    const isPartialCandidate =
      question.variant === 'select-all' &&
      targetMeanings.length > 1 &&
      matchedMeanings.length > 0 &&
      matchedMeanings.length < targetMeanings.length;

    const isStudiedCard = studiedInSessionChars.includes(currentKanji.char);

    const evaluation = evaluateMode1PsychometricRound({
      wrongAttempts: params.wrongAttempts,
      hintsUsed: params.hintsUsed,
      lost: params.lost,
      gaveUp: params.gaveUp,
      elapsedMs,
      choiceCount: effectiveChoiceCount,
      baselineChoiceCount: stageMeta.mode1ChoiceCount,
      difficulty: config.difficulty,
      studied: isStudiedCard,
      partialMatchedCount: isPartialCandidate ? matchedMeanings.length : undefined,
      totalTargetCount: isPartialCandidate ? targetMeanings.length : undefined,
      parMsOverride: params.parMsOverride,
    });
    const diversityBonusPts =
      !evaluation.lost && !isStudiedCard && typeof params.diversityBonusPoints === 'number' && params.diversityBonusPoints > 0
        ? params.diversityBonusPoints
        : 0;
    if (diversityBonusPts > 0) {
      evaluation.totalScore += diversityBonusPts;
    }

    const isPartialCredit = Boolean(evaluation.partialCredit);
    const testedForXp = isPartialCredit ? matchedMeanings : question.targetMeanings;

    const cardPromptType = question.promptType ?? 'english';
    const baseXpBreakdown = computeMode1MasteryXp({
      score: evaluation.baseScore,
      wrongAttempts: isPartialCredit ? Math.max(1, params.wrongAttempts) : params.wrongAttempts,
      hintsUsed: params.hintsUsed,
      skipped: evaluation.lost,
      variant: isPartialCredit ? 'single' : question.variant,
      promptType: cardPromptType,
      kanjiChar: currentKanji.char,
      testedMeanings: testedForXp,
      prevProgress,
      dailyStreak: Math.max(1, dailyStreak),
      studied: isStudiedCard,
      difficulty: config.difficulty,
    });

    // Apply Shannon Choice Density, Difficulty & Iron Crucible Survival (×1.45) scaling cleanly
    const survivalXpMult = isSurvivalMode ? 1.45 : 1;
    const scaledMult = evaluation.choiceMultiplier * evaluation.difficultyMultiplier * survivalXpMult;
    const speedXpBonus =
      !isPartialCredit && evaluation.speedBonus >= 12
        ? 8
        : !isPartialCredit && evaluation.speedBonus >= 6
          ? 4
          : 0;
    const partialXpFactor = isPartialCredit
      ? Math.max(0.32, (evaluation.partialRatio ?? 0.5) * 0.78)
      : 1;
    const scaledTotalXp = evaluation.lost
      ? 0
      : Math.max(1, Math.round(baseXpBreakdown.totalXp * scaledMult * partialXpFactor) + speedXpBonus + diversityBonusPts);

    const notes = [...baseXpBreakdown.notes];
    if (diversityBonusPts > 0) {
      notes.push(`Meaning-Diversity Bonus +${diversityBonusPts} pts`);
    }
    if (isPartialCredit) {
      notes.splice(
        0,
        notes.length,
        `Matched ${matchedMeanings.length}/${targetMeanings.length} meanings — partial recall credit (${Math.round((evaluation.partialRatio ?? 0.5) * 100)}%)`
      );
      if (effectiveChoiceCount > stageMeta.mode1ChoiceCount) {
        notes.push(`${effectiveChoiceCount}-choice density ×${evaluation.choiceMultiplier.toFixed(2)}`);
      }
    } else if (!evaluation.lost) {
      if (evaluation.speedBonus > 0) {
        notes.push(`Speed Par +${evaluation.speedBonus} pts (${(elapsedMs / 1000).toFixed(1)}s)`);
      }
      if (evaluation.choiceMultiplier > 1) {
        notes.push(`${effectiveChoiceCount}-choice density ×${evaluation.choiceMultiplier.toFixed(2)}`);
      }
      if (config.difficulty === 'hard') {
        notes.push('Hard Crucible');
      }
      if (isSurvivalMode) {
        notes.push('Iron Crucible Survival');
      }
    } else {
      notes.splice(
        0,
        notes.length,
        evaluation.gaveUp
          ? 'Gave up after attempting — 0 pts (FSRS lapse logged)'
          : `All ${maxAttempts} attempts used — 0 pts (FSRS lapse logged)`
      );
    }

    const xpBreakdown: MasteryXpBreakdown = {
      ...baseXpBreakdown,
      totalXp: scaledTotalXp,
      notes,
    };

    const newlyAcquainted =
      !evaluation.lost && !isStudiedCard && !wasAcquainted && (prevProgress?.correctCount ?? 0) + 1 >= 2;
    const newlyMastered =
      !evaluation.lost &&
      !isPartialCredit &&
      !isStudiedCard &&
      config.difficulty !== 'discovery' &&
      (prevProgress?.correctCount ?? 0) < 5 &&
      (prevProgress?.correctCount ?? 0) + 1 >= 5 &&
      evaluation.totalScore >= 90;

    const wasSlumpingBefore = lossStreakRef.current >= 2;
    const nextComboForAiri =
      evaluation.lost || isPartialCredit || isStudiedCard
        ? 0
        : params.wrongAttempts === 0
          ? liveCombo + 1
          : 0;

    // Dynamic MiSide × Frutiger Aero acoustic choreography!
    if (evaluation.lost) {
      setLiveCombo(0);
      lossStreakRef.current += 1;
      if (lossStreakRef.current >= 2) {
        playLoseStreakSound(lossStreakRef.current);
      } else {
        playSound('roundLost');
      }
    } else if (isPartialCredit) {
      setLiveCombo(0);
      lossStreakRef.current = 0;
      playSound('correct', { combo: 0 });
    } else {
      const wasSlumping = lossStreakRef.current >= 2;
      lossStreakRef.current = 0;
      const isCleanPerfect = params.wrongAttempts === 0 && params.hintsUsed === 0 && !isStudiedCard;
      const nextCombo = isStudiedCard
        ? liveCombo
        : params.wrongAttempts === 0
          ? liveCombo + 1
          : 0;
      setLiveCombo(nextCombo);

      // Compute evolving bonus points magnitude (Tier 1 -> Tier 5 Jackpot)
      const stackedBonusPts =
        evaluation.speedBonus +
        (question.variant === 'select-all' ? 28 : 0) +
        (config.difficulty === 'hard' ? 35 : 0) +
        Math.round(Math.max(0, evaluation.choiceMultiplier - 1) * 90) +
        Math.max(0, nextCombo - 1) * 14;

      if (isCleanPerfect) {
        playSound('perfect', { combo: nextCombo });
      } else {
        playSound('correct', { combo: nextCombo });
      }

      if (wasSlumping) {
        window.setTimeout(() => playSound('streakComeback'), 175);
      } else if (nextCombo >= 3 && (nextCombo === 3 || nextCombo === 5 || nextCombo === 8 || nextCombo >= 12)) {
        window.setTimeout(() => playWinStreakSound(nextCombo), 195);
      } else if (
        stackedBonusPts >= 10 &&
        (evaluation.speedBonus > 0 ||
          question.variant === 'select-all' ||
          config.difficulty === 'hard' ||
          nextCombo >= 2)
      ) {
        window.setTimeout(() => playBonusSound(stackedBonusPts, nextCombo), 165);
      }

      if (newlyMastered) {
        window.setTimeout(() => playSound('kanjiMastered'), 340);
        const masterLine = pickFreshAiriVoiceLine('kanji_mastered', AIRI_KANJI_MASTERED_LINES);
        window.setTimeout(() => {
          speakAiriVoice(masterLine.text, {
            emotion: masterLine.emotion,
            voisonaPresetId: masterLine.voisonaPresetId,
          });
        }, 1200);
      } else if (newlyAcquainted) {
        window.setTimeout(() => playSound('kanjiAcquainted'), 310);
      } else if (baseXpBreakdown.noveltyXp > 0) {
        window.setTimeout(() => playSound('nuanceUnlock'), 290);
      } else if (
        isCleanPerfect &&
        prevAura2Ref.current &&
        prevAura2Ref.current.activeAuraCount > 0
      ) {
        window.setTimeout(() => playSound('auraTrigger'), 290);
      }
    }

    setResolved({
      evaluation,
      xpBreakdown,
      skipped: evaluation.lost,
      newlyAcquainted,
    });
    setShowIDontKnowPrompt(false);

    const recordedWrongAttempts = isPartialCredit
      ? Math.max(1, params.wrongAttempts)
      : params.wrongAttempts;

    const lockedTargetsFinal = evaluation.lost
      ? []
      : isPartialCredit
        ? matchedMeanings
        : question.targetMeanings;
    const missedTargetsFinal = evaluation.lost
      ? question.targetMeanings
      : isPartialCredit
        ? question.targetMeanings.filter((t) => !matchedMeanings.includes(t))
        : [];

    const masteredHiraganaWordKeys =
      cardPromptType === 'hiragana' && !evaluation.lost
        ? lockedTargetsFinal.filter((t) => question.hiraganaChoiceMeta?.[t]?.kind === 'word')
        : [];

    const hasConfuserOnBoard =
      cardPromptType === 'english' &&
      question.choices.some((choice) => {
        if (question.targetMeanings.includes(choice)) return false;
        return ALL_KANJI.some(
          (cand) =>
            cand.char !== currentKanji.char &&
            cand.allMeanings.some((m) => m.toLowerCase() === choice.toLowerCase()) &&
            areVisualTwinKanji(currentKanji.char, cand.char)
        );
      });

    // K1: active-recall rounds already persist one authoritative Aura 3.0 + Ledger event via onActiveRecallOutcome!
    if (question.variant !== 'active-recall') {
      const roundFormat = question.variant === 'select-all' ? 'select-all' : 'single';
      const lockedRoundWeight =
        lockedSessionStakes?.roundWeights?.[index] ??
        resolveMode1RoundEvidenceWeight({
          difficulty: config.difficulty,
          choiceCount: effectiveChoiceCount,
          isSurvivalMode,
          answerTrack: config.answerTrack,
          format: roundFormat,
        });
      onRecordAnswer({
        char: currentKanji.char,
        score: evaluation.totalScore,
        wrongAttempts: recordedWrongAttempts,
        hintsUsed: params.hintsUsed,
        skipped: evaluation.lost,
        lost: evaluation.lost,
        gaveUp: evaluation.lost && evaluation.gaveUp,
        paceRatio: evaluation.paceRatio,
        elapsedMs,
        choiceCount: effectiveChoiceCount,
        isHardCrucible: config.difficulty === 'hard',
        hasConfuserOnBoard,
        xpEarned: xpBreakdown.totalXp,
        testedMeanings: testedForXp,
        promptType: cardPromptType,
        lockedCorrectTargets: lockedTargetsFinal,
        missedTargets: missedTargetsFinal,
        masteredHiraganaWordKeys,
        studied: studiedInSessionChars.includes(currentKanji.char),
        difficulty: config.difficulty,
        isSurvivalMode,
        evidenceWeight: lockedRoundWeight,
        attemptId: question.attemptId,
      });
    }

    // K1: Round-first Active Recall consumes its own round (zero post-finalize bonus Forge popup!).
    // Legacy bonus Forge only runs if explicitly NOT in active-recall mode (kept disabled on active-recall).
    const forgePrediction = { shouldTrigger: false };

    // Push-Your-Luck Adaptive Solve Payout & Momentum Tracking:
    // - Clean hintless solve advances Momentum (1.0x -> 2.0x)
    // - Clean solve WITH bought hints preserves existing Momentum (buying insurance!)
    // - Wrong attempts / loss reset Momentum back to 0 (1.0x), while 2nd-try recovery gets a Grit Rebate!
    const isEarlyOrShaky =
      !prevProgress ||
      prevProgress.seenCount <= 1 ||
      currentDiag.status === 'failing' ||
      currentDiag.status === 'shaky';
    const assistedPractice = params.hintsUsed > 0 || studiedInSessionChars.includes(currentKanji.char);
    const nextHintlessStreak =
      evaluation.lost || isPartialCredit || params.wrongAttempts > 0
        ? 0
        : !assistedPractice
          ? hintlessStreakRef.current + 1
          : hintlessStreakRef.current;
    hintlessStreakRef.current = nextHintlessStreak;
    setHintlessStreak(nextHintlessStreak);

    const solveReward = computeCardSolvePointReward({
      wrongAttempts: params.wrongAttempts,
      hintsUsed: params.hintsUsed,
      isMultiMeaning: question.variant === 'select-all',
      lockedCount: matchedMeanings.length > 0 ? matchedMeanings.length : targetMeanings.length,
      totalTargets: targetMeanings.length,
      lost: evaluation.lost,
      partialCredit: isPartialCredit,
      nextCombo: nextComboForAiri,
      hintlessStreak: nextHintlessStreak,
      choiceCount: effectiveChoiceCount,
      paceRatio: evaluation.paceRatio,
      isEarlyOrShaky,
      isHiraganaPrompt: cardPromptType === 'hiragana',
      currentPoints: insightPointsRef.current,
      studied: isStudiedCard,
      difficulty: config.difficulty,
    });
    if (solveReward.earned > 0) {
      adjustInsightPoints(solveReward.earned, solveReward.label.replace(/^\+\d+\s*/, '') || 'Solve');
    }

    // Iron Crucible Survival Lives Mode: heart recovery (+1 on 4 clean solves) & give-up heart crack!
    let survivalHeartNote = '';
    if (isSurvivalMode) {
      if (evaluation.lost && params.gaveUp) {
        const extraCrack = Math.max(1, 2 - params.wrongAttempts);
        const nextLives = Math.max(0, survivalLivesRef.current - extraCrack);
        survivalLivesRef.current = nextLives;
        setSurvivalLives(nextLives);
        survivalLivesLostRef.current += extraCrack;
        setSurvivalLivesLostTotal(survivalLivesLostRef.current);
        setSurvivalCleanStreak(0);
        setHeartPulseNotice({
          delta: -extraCrack,
          label: nextLives <= 0 ? 'Crucible Fallen' : `-${extraCrack} ♥`,
          key: Date.now(),
        });
        if (nextLives <= 0) {
          setSurvivalFallen(true);
          survivalHeartNote = ' Your final heart broke. The Iron Crucible run ends here.';
        }
      } else if (!evaluation.lost && !isPartialCredit && params.wrongAttempts === 0) {
        const nextClean = survivalCleanStreak + 1;
        if (
          nextClean >= SURVIVAL_STREAK_FOR_HEART_RECOVERY &&
          survivalLivesRef.current < SURVIVAL_MAX_LIVES
        ) {
          const restored = Math.min(SURVIVAL_MAX_LIVES, survivalLivesRef.current + 1);
          survivalLivesRef.current = restored;
          setSurvivalLives(restored);
          survivalHeartsRecoveredRef.current += 1;
          setSurvivalHeartsRecovered(survivalHeartsRecoveredRef.current);
          setSurvivalCleanStreak(0);
          setHeartPulseNotice({ delta: 1, label: '+1 ♥ Mended!', key: Date.now() });
          window.setTimeout(() => playSound('streakComeback'), 220);
          const mendLine = pickFreshAiriVoiceLine(
            'crucible_mend',
            AIRI_CRUCIBLE_HEART_RECOVERED_LINES
          );
          window.setTimeout(() => {
            speakAiriVoice(mendLine.text, {
              emotion: mendLine.emotion,
              voisonaPresetId: mendLine.voisonaPresetId,
            });
          }, 1500);
          survivalHeartNote = ` Four clean solves in a row mended 1 heart (${restored}/${SURVIVAL_MAX_LIVES} ♥).`;
        } else {
          setSurvivalCleanStreak(nextClean);
        }
      } else if (evaluation.lost || params.wrongAttempts > 0) {
        setSurvivalCleanStreak(0);
      }
    }

    // Instant Offline AI.RI End-of-Card Reaction (NO Gemini call on after-choosing!)
    const resolveAiriCtx = buildAiriContext({
      hintsRevealed: params.hintsUsed,
      lockedCorrectMulti: matchedMeanings.length > 0 ? matchedMeanings : lockedCorrectMulti,
    });
    if (resolveAiriCtx) {
      const baseResolveSpeech = synthesizeAiriResolveReaction(resolveAiriCtx, {
        lost: evaluation.lost,
        gaveUp: evaluation.gaveUp,
        partialCredit: isPartialCredit,
        matchedCount: isPartialCredit ? matchedMeanings.length : undefined,
        matchedMeanings: isPartialCredit ? matchedMeanings : undefined,
        wrongAttempts: params.wrongAttempts,
        wrongClickedList: wrongChoices,
        hintsUsed: params.hintsUsed,
        speedBonus: evaluation.speedBonus,
        elapsedMs,
        nextCombo: nextComboForAiri,
        wasSlumping: wasSlumpingBefore,
        isHardDifficulty: config.difficulty === 'hard',
        forgeOpened: forgePrediction.shouldTrigger,
      });
      const resolvePointRemark = hintsAllowed
        ? buildAiriPointAwarenessRemark(
            buildPointContext({ hintlessStreak: nextHintlessStreak }),
            'card_resolved',
            {
              wasBoldRecall: solveReward.wasBoldRecall,
              wasGritRecovery: solveReward.wasGritRecovery,
              lost: evaluation.lost,
            }
          )
        : null;
      const extraClosing = [
        survivalHeartNote.trim(),
        !survivalHeartNote ? resolvePointRemark : null,
      ]
        .filter(Boolean)
        .join(' ');
      const resolveSpeech: AiriSpeechPacket = extraClosing
        ? {
            ...baseResolveSpeech,
            mood: survivalLivesRef.current <= 0 ? 'solemn_vow' : baseResolveSpeech.mood,
            enBody: `${baseResolveSpeech.enBody} ${extraClosing}`,
          }
        : baseResolveSpeech;
      commitOfflineSpeech(resolveSpeech, (finalSpeech) => {
        onRecordAiriTelemetry?.({
          cleanStreak: nextComboForAiri,
          phraseUsed: finalSpeech.jpLead,
          cardBehaviorObs: {
            char: currentKanji.char,
            elapsedMs,
            wrongClicks: params.wrongAttempts,
            hintsUsed: params.hintsUsed,
            fastSlipOccurred: cardHadFastSlip,
            lost: evaluation.lost,
            skipped: evaluation.gaveUp,
            partialCredit: isPartialCredit,
            isMultiMeaning: question.variant === 'select-all',
          },
        });
      });
    }

    if (forgePrediction.shouldTrigger && (!isSurvivalMode || survivalLivesRef.current > 0)) {
      setForgeActive(true);
      setForgeTriggersInRound((c) => c + 1);
      onForgeTriggered(currentKanji.char);
      window.setTimeout(() => playSound('forgeOpen'), 420);
    }

    setResults((prev) => [
      ...prev,
      {
        kanji: currentKanji,
        score: evaluation.totalScore,
        maxScore: evaluation.maxScore,
        ratingLabel: evaluation.label,
        wrongAttempts: params.wrongAttempts,
        hintsUsed: params.hintsUsed,
        skipped: evaluation.lost,
        lost: evaluation.lost,
        gaveUp: evaluation.gaveUp,
        speedBonus: evaluation.speedBonus,
        paceRatio: evaluation.paceRatio,
        xpEarned: xpBreakdown.totalXp,
        xpBreakdown,
        questionVariant: question.variant,
        promptType: cardPromptType,
        testedMeanings: cardPromptType === 'english' ? question.targetMeanings : undefined,
        testedReadings: cardPromptType === 'hiragana' ? question.targetMeanings : undefined,
        forgeXpEarned: question.variant === 'active-recall' && !evaluation.lost ? xpBreakdown.totalXp : 0,
        forgeEntriesCount: question.variant === 'active-recall' && !evaluation.lost ? 1 : 0,
      },
    ]);
  };

  const handleForgeAccepted = (entry: ForgeAcceptedEntry, elapsedMs?: number) => {
    if (!currentKanji) return;
    onForgeEntry({
      char: currentKanji.char,
      kind: entry.kind,
      canonicalId: entry.canonicalId,
      xpAwarded: entry.xpAwarded,
      isPerfectScript: entry.scriptTier !== 'fuzzy_close',
      elapsedMs,
      isFuzzyOrAssisted: entry.scriptTier === 'fuzzy_close',
    });

    setForgeSessionXp((prev) => prev + entry.xpAwarded);
    const forgeSpeech = synthesizeAiriForgeReaction(currentKanji, entry.displayText);
    commitOfflineSpeech(forgeSpeech);
    const forgeSpoken = buildAiriForgeSpokenLine(entry.displayText, index + forgeSessionXp);
    speakAiriVoice(forgeSpoken.text, {
      emotion: forgeSpoken.emotion,
      voisonaPresetId: forgeSpoken.voisonaPresetId,
    });
    setResults((prev) => {
      if (prev.length === 0) return prev;
      const next = [...prev];
      const last = next[next.length - 1];
      const nextBreakdown = last.xpBreakdown
        ? {
            ...last.xpBreakdown,
            forgeXp: last.xpBreakdown.forgeXp + entry.xpAwarded,
            totalXp: last.xpBreakdown.totalXp + entry.xpAwarded,
          }
        : undefined;
      next[next.length - 1] = {
        ...last,
        xpEarned: (last.xpEarned ?? 0) + entry.xpAwarded,
        forgeXpEarned: (last.forgeXpEarned ?? 0) + entry.xpAwarded,
        forgeEntriesCount: (last.forgeEntriesCount ?? 0) + 1,
        xpBreakdown: nextBreakdown,
      };
      return next;
    });
  };

  /**
   * Strict Single-Choice-at-a-Time Handler (for BOTH single-target and multi-meaning boards!).
   * Every single click immediately evaluates that 1 choice and triggers an instant 0ms offline AI.RI reaction.
   */
  const handleSelectChoice = (choice: string) => {
    if (
      resolved ||
      wrongChoices.includes(choice) ||
      airiEliminatedChoices.includes(choice) ||
      lockedCorrectMulti.includes(choice)
    ) {
      return;
    }
    clearHesitationTimer();
    hesitationFiredRef.current = true;
    // If the user chooses an answer while a Deep Hint is still loading, cancel the stale request
    // & refund its Lumen so a late Gemini response NEVER superimposes over AI.RI's answer reaction!
    cancelInFlightGeminiHint({ refundIfPending: true, reasonLabel: 'Hint Refund' });
    setShowIDontKnowPrompt(false);

    // 1. Valid meaning clicked!
    if (targetMeanings.includes(choice)) {
      const nextLocked = [...lockedCorrectMulti, choice];
      setLockedCorrectMulti(nextLocked);

      // All valid meanings found -> speak REAL Japanese reading (suppressed on active-recall rounds so zero leakage!)
      if (nextLocked.length >= targetMeanings.length) {
        const nextCombo = wrongChoices.length === 0 ? liveCombo + 1 : 0;
        const isComeback = lossStreakRef.current >= 2;
        const spoken = buildAiriChoiceSpokenLine({
          choice,
          currentKanji,
          outcome: 'correct',
          nextCombo,
          isComeback,
          seed: index + liveCombo,
          suppressReading: question?.variant === 'active-recall',
        });
        speakAiriVoice(spoken.text, {
          emotion: spoken.emotion,
          voisonaPresetId: spoken.voisonaPresetId,
        });
        finalizeQuestion({
          wrongAttempts: wrongChoices.length,
          hintsUsed: hintsRevealed,
          idontKnow: usedIDontKnow,
          lost: false,
          gaveUp: false,
          partialMatchedMeanings: nextLocked,
        });
        return;
      }

      // Multi-meaning board still has 1+ valid meanings remaining -> speak ONLY the locked reading on Hiragana boards!
      playSound('choiceSelect');
      const partialSpoken = buildAiriChoiceSpokenLine({
        choice,
        currentKanji,
        outcome: 'partial',
        seed: index + nextLocked.length,
        lockedReadingOnly: question?.promptType === 'hiragana' ? choice : undefined,
      });
      speakAiriVoice(partialSpoken.text, {
        emotion: partialSpoken.emotion,
        voisonaPresetId: partialSpoken.voisonaPresetId,
      });
      lastActivityRef.current = Date.now();
      hesitationFiredRef.current = true;
      const partialPts = computePartialLockPointReward(nextLocked.length, targetMeanings.length);
      if (partialPts > 0) {
        adjustInsightPoints(partialPts, `${nextLocked.length}/${targetMeanings.length} Lock`);
      }

      const partialCtx = buildAiriContext({ lockedCorrectMulti: nextLocked });
      if (partialCtx) {
        const partialSpeech = synthesizeAiriPartialChoiceReaction(partialCtx, choice);
        commitOfflineSpeech(partialSpeech, (finalSpeech) => {
          onRecordAiriTelemetry?.({ phraseUsed: finalSpeech.jpLead });
        });
      }
      return;
    }

    // 2. Wrong distractor clicked!
    const nextWrong = [...wrongChoices, choice];
    setWrongChoices(nextWrong);
    setLastWrongShake(choice);
    window.setTimeout(() => setLastWrongShake(null), 320);

    // Deduct smart adaptive Push-Your-Luck risk stake (forgiving on unseen/shaky/dense, sharper on mastered!)
    hintlessStreakRef.current = 0;
    setHintlessStreak(0);
    const penaltyInfo = computeWrongChoicePointPenalty(currentProgress, isSurvivalMode, {
      choiceCount: effectiveChoiceCount,
      difficulty: config.difficulty,
      wrongAttemptIndex: wrongChoices.length,
      currentPoints: insightPointsRef.current,
      isFirstHiraganaEncounter: isFirstHiraganaCard,
    });
    if (penaltyInfo.penalty > 0) {
      adjustInsightPoints(-penaltyInfo.penalty, 'Miss');
    }

    // Iron Crucible Survival Mode: crack 1 heart immediately on wrong click!
    let heartDepleted = false;
    if (isSurvivalMode) {
      const nextLives = Math.max(0, survivalLivesRef.current - 1);
      survivalLivesRef.current = nextLives;
      setSurvivalLives(nextLives);
      survivalLivesLostRef.current += 1;
      setSurvivalLivesLostTotal(survivalLivesLostRef.current);
      setSurvivalCleanStreak(0);
      setHeartPulseNotice({
        delta: -1,
        label: nextLives <= 0 ? '0 ♥ Fallen' : '-1 ♥',
        key: Date.now(),
      });
      if (nextLives <= 0) {
        heartDepleted = true;
        setSurvivalFallen(true);
      }
    }

    const elapsedSinceCardMs = Date.now() - questionStartRef.current;
    const wasFastSlip = elapsedSinceCardMs < 1300 && wrongChoices.length === 0;
    if (wasFastSlip) {
      sessionFastSlipsRef.current += 1;
      setCardHadFastSlip(true);
    }

    // Speak the REAL Japanese reading of the clicked wrong choice (or last-attempt warning!)
    const isFinalLoss = heartDepleted || nextWrong.length >= maxAttempts;
    const isNowLastAttempt = !isFinalLoss && maxAttempts - nextWrong.length === 1;
    const wrongSpoken = buildAiriChoiceSpokenLine({
      choice,
      currentKanji,
      outcome: 'wrong',
      wasFastSlip,
      isFinalLoss,
      seed: index + nextWrong.length,
    });
    speakAiriVoice(wrongSpoken.text, {
      emotion: wrongSpoken.emotion,
      voisonaPresetId: wrongSpoken.voisonaPresetId,
    });
    if (isSurvivalMode && !heartDepleted) {
      const heartPool =
        survivalLivesRef.current === 1
          ? AIRI_CRUCIBLE_LAST_HEART_LINES
          : AIRI_CRUCIBLE_HEART_CRACKED_LINES;
      const heartLine = pickFreshAiriVoiceLine(
        survivalLivesRef.current === 1 ? 'crucible_last' : 'crucible_crack',
        heartPool
      );
      window.setTimeout(() => {
        speakAiriVoice(heartLine.text, {
          emotion: heartLine.emotion,
          voisonaPresetId: heartLine.voisonaPresetId,
        });
      }, 2200);
    } else if (isNowLastAttempt && maxAttempts >= 2) {
      const lastLine = pickFreshAiriVoiceLine('last_attempt', AIRI_LAST_ATTEMPT_LINES);
      window.setTimeout(() => {
        speakAiriVoice(lastLine.text, {
          emotion: lastLine.emotion,
          voisonaPresetId: lastLine.voisonaPresetId,
        });
      }, 2400);
    }

    if (isFinalLoss) {
      // Honest Partial Credit if user already locked 1+ valid meanings on a multi-meaning board (unless hearts depleted)!
      finalizeQuestion({
        wrongAttempts: nextWrong.length,
        hintsUsed: hintsRevealed,
        idontKnow: usedIDontKnow,
        lost: heartDepleted || lockedCorrectMulti.length === 0,
        gaveUp: false,
        partialMatchedMeanings:
          !heartDepleted && lockedCorrectMulti.length > 0 ? lockedCorrectMulti : undefined,
      });
      return;
    }

    playSound('wrong');
    lastActivityRef.current = Date.now();
    hesitationFiredRef.current = true;

    const nextAttemptsLeft = Math.max(0, maxAttempts - nextWrong.length);

    // On severe struggle (down to final attempt on a crowded board with hints allowed),
    // selectively clear 1 noisy decoy so the board breathes while keeping pedagogical focus.
    let updatedEliminated = airiEliminatedChoices;
    const remainingWrongNow = choices.filter(
      (c) =>
        !targetMeanings.includes(c) &&
        !nextWrong.includes(c) &&
        !airiEliminatedChoices.includes(c)
    );
    if (
      nextAttemptsLeft === 1 &&
      hintsAllowed &&
      remainingWrongNow.length >= 4 &&
      airiEliminatedChoices.length === 0
    ) {
      const prelimCtx = buildAiriContext({
        wrongChoices: nextWrong,
        attemptsLeft: nextAttemptsLeft,
      });
      if (prelimCtx) {
        const autoElim = synthesizeAiriSelectiveElimination(prelimCtx, 1);
        if (autoElim && autoElim.eliminatedChoices.length > 0) {
          updatedEliminated = Array.from(
            new Set([...airiEliminatedChoices, ...autoElim.eliminatedChoices])
          );
          setAiriEliminatedChoices(updatedEliminated);
        }
      }
    }

    const wrongCtx = buildAiriContext({
      wrongChoices: nextWrong,
      airiEliminatedChoices: updatedEliminated,
      attemptsLeft: nextAttemptsLeft,
    });
    if (wrongCtx) {
      const baseReaction = synthesizeAiriWrongReaction(wrongCtx, {
        clickedChoice: choice,
        elapsedSinceCardMs,
        wasFastSlip,
      });
      const wrongPointRemark = buildAiriPointAwarenessRemark(buildPointContext(), 'wrong_choice');
      const reaction: AiriSpeechPacket = wrongPointRemark
        ? { ...baseReaction, enBody: `${baseReaction.enBody} ${wrongPointRemark}` }
        : baseReaction;
      commitOfflineSpeech(reaction, (finalSpeech) => {
        onRecordAiriTelemetry?.({
          fastSlipsDelta: wasFastSlip ? 1 : 0,
          phraseUsed: finalSpeech.jpLead,
          confusionPair: { char: currentKanji.char, confusedWith: choice },
        });
      });
    }
  };

  const handleIDontKnowClick = () => {
    if (resolved || !giveUpUnlocked) return;
    clearHesitationTimer();
    hesitationFiredRef.current = true;
    playSound('uiClick');
    setUsedIDontKnow(true);
    setShowIDontKnowPrompt(true);
  };

  const handleTakeHintFromPrompt = () => {
    setShowIDontKnowPrompt(false);
    const nextAction: AiriShopActionId | undefined = (
      ['sense_map', 'scene_clue', 'word_sound', 'rule_out', 'deep_gemini'] as AiriShopActionId[]
    ).find(
      (id) =>
        insightPointsRef.current >= AIRI_SHOP_ACTIONS[id].cost &&
        (id !== 'rule_out' || canEliminateNoise)
    );
    if (hintsAllowed && nextAction) {
      handleBuyShopAction(nextAction);
    }
  };

  const handleGiveUpLoss = () => {
    const hasPartialLocks = isSelectAll && lockedCorrectMulti.length > 0;
    if (currentKanji) {
      const giveUpSpoken = buildAiriGiveUpSpokenLine(currentKanji, index);
      speakAiriVoice(giveUpSpoken.text, {
        emotion: giveUpSpoken.emotion,
        voisonaPresetId: giveUpSpoken.voisonaPresetId,
      });
    }
    finalizeQuestion({
      wrongAttempts: wrongAttemptCount,
      hintsUsed: hintsRevealed,
      idontKnow: true,
      lost: !hasPartialLocks,
      gaveUp: true,
      partialMatchedMeanings: hasPartialLocks ? lockedCorrectMulti : undefined,
    });
  };

  /**
   * Study First & Re-Queue (Section E):
   * Research-backed Pre-Study + Lagged Retrieval Practice!
   * Lets learners genuinely study an unseen/unfamiliar kanji without harsh penalties and
   * re-inserts the exact kanji 3 cards ahead to verify real memory retention.
   * Supported study reveals NEVER inflate Lumen above independent recall:
   * - Discovery awards 0 ◆ (clean Discovery recall awards +1 ◆)
   * - Guided/Adaptive awards at most +1 ◆ on the first study reveal of the session only (0 ◆ thereafter)
   */
  const handleCompleteStudyFirstAndRequeue = () => {
    if (!currentKanji || resolved) return;
    clearHesitationTimer();
    hesitationFiredRef.current = true;
    cancelInFlightGeminiHint({ refundIfPending: true, reasonLabel: 'Hint Refund' });
    playSound('bonus');
    const studyReading = getPrimarySpokenJapaneseReading(currentKanji);
    speakAiriVoice(`${studyReading}。記録したよ。あとで、もう一回確認するね。`, {
      emotion: 'normal',
      voisonaPresetId: 'dictionary_crisp',
    });
    const firstStudyThisSession = studiedInSessionChars.length === 0;
    setStudiedInSessionChars((prev) =>
      prev.includes(currentKanji.char) ? prev : [...prev, currentKanji.char]
    );
    // Strict Section E balance: 0 Lumen on Discovery reveals; at most +1 once per Guided/Adaptive session
    if (config.difficulty !== 'discovery' && firstStudyThisSession) {
      adjustInsightPoints(1, 'Study Spark');
    }

    // Insert this exact kanji 3 cards ahead (or at the end if < 3 cards remain)
    const nextQueue = [...activeQueue];
    const insertAt = Math.min(nextQueue.length, index + 4);
    nextQueue.splice(insertAt, 0, currentKanji);
    setActiveQueue(nextQueue);
    setStudyFirstOpen(false);
    setIndex((prev) => prev + 1);
    resetQuestionState();
  };

  /**
   * Kinesthetic Trace-to-Recharge (+4 ◆ / +5 ◆ Full Trace on 7+ stroke kanji):
   * Uses real KanjiVG stroke counts, NEVER yanks the canvas out mid-stroke, and shows a
   * smooth completion confirmation banner before collapsing cleanly back to the board!
   */
  const awardTraceChargeLumen = (amount: number, label: string, fullComplete: boolean) => {
    if (!currentKanji || traceChargedOnCardRef.current || resolved) return;
    clearHesitationTimer();
    hesitationFiredRef.current = true;
    traceChargedOnCardRef.current = true;
    setTraceChargedOnCard(true);
    setTraceRewardBanner({ amount, label });
    playSound('forgeAccept');
    const traceLine = pickFreshAiriVoiceLine('trace_complete', AIRI_TRACE_COMPLETE_LINES);
    speakAiriVoice(traceLine.text, {
      emotion: traceLine.emotion,
      voisonaPresetId: traceLine.voisonaPresetId,
    });
    adjustInsightPoints(amount, label);
    commitOfflineSpeech(
      {
        mood: 'quiet_approve',
        archetype: 'mashiro',
        jpLead: '……手でも覚えたね。',
        enBody: fullComplete
          ? `Full stroke trace verified for 「${currentKanji.char}」 (+${amount} ${LUMEN_CURRENCY_NAME}). Your hand holds the exact order now. Put that clarity to work on the board.`
          : `Verified stroke trace logged for 「${currentKanji.char}」 (+${amount} ${LUMEN_CURRENCY_NAME}). Your hand locked the opening frame. Use that clarity on the board.`,
        tag: `+${amount} ◆ ${label}`,
        contextClass: 'steady_climb',
        earnedSmile: false,
      },
      undefined,
      { preserveDeepThinking: true }
    );
    if (traceAutoCloseTimerRef.current !== null) {
      window.clearTimeout(traceAutoCloseTimerRef.current);
    }
    traceAutoCloseTimerRef.current = window.setTimeout(() => {
      traceAutoCloseTimerRef.current = null;
      setTraceChargeOpen(false);
    }, 1500);
  };

  const handleTraceSparkStrokeChange = (stats: {
    strokeCount: number;
    totalStrokes: number;
    usedGhost: boolean;
    avgAccuracy?: number;
    mistakes?: number;
    isComplete?: boolean;
  }) => {
    if (!currentKanji || resolved) return;
    const total = Math.max(1, stats.totalStrokes || currentKanji.strokes);
    setTraceProgress((prev) => {
      if (
        prev.strokeCount === stats.strokeCount &&
        prev.totalStrokes === total &&
        prev.isComplete === Boolean(stats.isComplete) &&
        prev.avgAccuracy === (stats.avgAccuracy ?? 0)
      ) {
        return prev;
      }
      return {
        strokeCount: stats.strokeCount,
        totalStrokes: total,
        avgAccuracy: stats.avgAccuracy ?? 0,
        isComplete: Boolean(stats.isComplete),
      };
    });

    if (stats.isComplete && !traceChargedOnCardRef.current) {
      const target = computeLumenTraceTarget(total);
      awardTraceChargeLumen(
        target.fullRewardLumen,
        target.fullRewardLumen > 4 ? 'Full Trace Bonus' : 'Trace Charge',
        true
      );
    }
  };

  const handleNext = () => {
    playSound('uiClick');
    if (typeof window !== 'undefined' && window.scrollY > 80) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    const isEndOfRun = survivalFallen || index + 1 >= activeQueue.length;
    if (isEndOfRun) {
      const durationSec = Math.max(1, Math.round((Date.now() - sessionStartRef.current) / 1000));
      const hintsUsed = results.reduce((sum, r) => sum + r.hintsUsed, 0);
      const partialCreditCount = results.filter(
        (r) => !r.lost && r.questionVariant === 'select-all' && r.ratingLabel.includes('Partial')
      ).length;
      const survivalCleared = isSurvivalMode && !survivalFallen && survivalLivesRef.current > 0;
      const earnedBadges = isSurvivalMode
        ? evaluateCrucibleBadges({
            survived: survivalCleared,
            livesRemaining: survivalLivesRef.current,
            livesLostTotal: survivalLivesLostRef.current,
            heartsRecovered: survivalHeartsRecoveredRef.current,
            totalHintsBought: totalHintsBoughtSessionRef.current,
            choiceCount: effectiveChoiceCount,
            cardsCompleted: results.length,
          })
        : [];
      if (startedFromSetup) setPhase('setup');
      onFinishSession(results, activeStage, {
        durationSec,
        hintsUsed,
        fastSlips: sessionFastSlipsRef.current,
        partialCreditCount,
        ...(isSurvivalMode
          ? {
              survivalMode: true,
              survivalCleared,
              survivalLivesLeft: survivalLivesRef.current,
              survivalMaxLives: SURVIVAL_MAX_LIVES,
              crucibleBadgesEarned: earnedBadges,
            }
          : {}),
      }, startedFromSetup);
    } else {
      setIndex((prev) => prev + 1);
      resetQuestionState();
    }
  };

  // Keyboard shortcuts during play
  useEffect(() => {
    if (phase !== 'playing' || leavePending) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || (e.target instanceof Element && e.target.closest('[aria-modal="true"], dialog'))) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (resolved) {
        if (e.target instanceof HTMLButtonElement) return;
        if (!forgeActive && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          handleNext();
        }
        return;
      }
      if (e.key >= '1' && e.key <= '9') {
        const idx = Number(e.key) - 1;
        if (choices[idx]) {
          e.preventDefault();
          handleSelectChoice(choices[idx]);
        }
      } else if (e.key === '0' && choices[9]) {
        e.preventDefault();
        handleSelectChoice(choices[9]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // =========================================================================
  // PHASE 1: CUSTOMIZABLE PRE-GAME SESSION SETUP (Matches Mode 2.0 & 2.5!)
  // =========================================================================
  if (phase === 'setup') {
    const focusOptions: Array<{
      id: Mode1FocusMode;
      label: string;
      desc: string;
      badge: string;
    }> = [
      {
        id: 'smart_fsrs',
        label: 'Smart Adaptive (FSRS)',
        desc:
          livingFocusChars && livingFocusChars.length > 0
            ? `Blends due reviews, shaky kanji, 35% fresh discoveries & prioritizes ${livingFocusChars.length} Living focus kanji.`
            : 'Blends due spaced reviews, shaky kanji & 35% fresh discoveries.',
        badge:
          livingFocusChars && livingFocusChars.length > 0
            ? `${setupStats.due} due · ${livingFocusChars.length} Living`
            : `${setupStats.due} due`,
      },
      {
        id: 'weak_rescue',
        label: 'Weak & Failing Drill',
        desc: 'Targets lowest Bayesian recall & highest miss-rate kanji first.',
        badge: `${setupStats.weak} flagged`,
      },
      {
        id: 'version_gaps',
        label: 'Version Blindspots',
        desc: 'Drills kanji where you know 1 version (reading or meaning) and miss the other.',
        badge: `${setupStats.versionGaps} gaps`,
      },
      {
        id: 'new_discovery',
        label: 'New Discovery Push',
        desc: 'Prioritizes unseen kanji to expand your Kanji Atlas rapidly.',
        badge: `${setupStats.unseen} unseen`,
      },
      {
        id: 'review_spaced',
        label: 'Spaced Retention',
        desc: 'Reinforces seen kanji to stretch FSRS memory stability (days).',
        badge: `${setupStats.seen} seen`,
      },
    ];

    const diffOptions: Array<{
      id: Mode1SessionDifficulty;
      label: string;
      sub: string;
      accent: string;
    }> = [
      {
        id: 'discovery',
        label: 'Discovery · Learn First',
        sub: '4 attempts · Study First upfront · 0 ◆ penalty · Lower rewards',
        accent: '#67e8f9',
      },
      {
        id: 'guided',
        label: 'Guided',
        sub: '3 attempts · Hints & Give Up anytime',
        accent: '#34d399',
      },
      {
        id: 'adaptive',
        label: 'Adaptive Smart',
        sub: '3 attempts · Try once before Give Up · Speed Par',
        accent: '#38bdf8',
      },
      {
        id: 'hard',
        label: 'Hard Crucible',
        sub: '2 attempts max · Hints locked · Highest Aura weight',
        accent: '#fb7185',
      },
    ];

    const densityOptions: Array<{
      id: Mode1ChoiceDensity;
      label: string;
      count: number;
      mult: number;
    }> = [
      {
        id: 'stage',
        label: `Default (${stageMeta.mode1ChoiceCount})`,
        count: stageMeta.mode1ChoiceCount,
        mult: 1.0,
      },
      {
        id: 12,
        label: '12 Choices',
        count: 12,
        mult: computeMode1ChoiceMultiplier(12, stageMeta.mode1ChoiceCount),
      },
      {
        id: 16,
        label: '16 Choices',
        count: 16,
        mult: computeMode1ChoiceMultiplier(16, stageMeta.mode1ChoiceCount),
      },
    ];

    return (
      <div
        data-testid="mode1-setup-screen"
        className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 animate-fade-up space-y-5"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={onBack} className="squircle-btn inline-flex items-center gap-2 border border-white/[0.08] bg-white/[0.04] px-3 py-2 text-xs text-[#c5cedf] hover:text-white cursor-pointer">
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <button type="button" onClick={onExitToMenu} className="squircle-btn border border-white/[0.08] bg-white/[0.04] px-3 py-2 text-xs text-[#c5cedf] hover:text-white cursor-pointer">
              Exit to Hub
            </button>
          </div>

          <div className="inline-flex items-center gap-2 text-xs font-mono text-[#9aa5ba]">
            <Brain className="w-4 h-4 text-[#38bdf8]" />
            <span>FSRS · Bayesian Recall · Hick–Hyman Speed Par</span>
          </div>
        </div>

        <div className="relative squircle-panel p-5 sm:p-7 space-y-6">
          <GlowingEffect targetId="mode1-setup-panel" targetLabel="Mode 1 · Pre-Game Setup" />

          {/* Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-white/[0.08]">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.16em] text-[#e05246]">
                <Flame className="w-3.5 h-3.5" />
                Mode 1 · Adaptive Kanji Forge
              </div>
              <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl font-bold text-white mt-1">
                Customize Your Forge Session
              </h1>
              <p className="text-xs sm:text-sm text-[#9aa5ba] mt-1">
                Configure rounds, psychometric difficulty, option density, and FSRS learning focus before stepping in.
              </p>
            </div>

            <div className="rounded-[10px] border border-white/[0.10] bg-black/50 px-3.5 py-2.5 text-right font-mono text-xs">
              <div className="text-[#8994a9]">Speed Par</div>
              <div className="text-white font-bold mt-0.5">
                {(parMs / 1000).toFixed(1)}s per answer
              </div>
            </div>
          </div>

          {/* Point 07: Top-Level Mode 1 Script Selector (Kanji | Hiragana | Katakana) */}
          <div
            data-testid="mode1-script-selector"
            className="grid grid-cols-3 gap-2 rounded-[13px] border border-white/[0.10] bg-black/45 p-1.5"
          >
            {(
              [
                { id: 'kanji', label: 'Kanji Forge', jp: '漢字', sub: '2,227 Joyo + Auras' },
                { id: 'hiragana', label: 'Hiragana', jp: 'ひらがな', sub: '104 kana + sentences' },
                { id: 'katakana', label: 'Katakana', jp: 'カタカナ', sub: '118 kana + loanwords' },
              ] as const
            ).map((sc) => {
              const active = selectedScript === sc.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  data-testid={`mode1-script-${sc.id}`}
                  aria-pressed={active}
                  onClick={() => {
                    playSound('uiClick');
                    setSelectedScript(sc.id);
                  }}
                  className={`rounded-[10px] px-3 py-2.5 text-left border transition-all cursor-pointer ${
                    active
                      ? sc.id === 'katakana'
                        ? 'bg-[#f472b6]/18 border-[#f472b6]/60 text-white'
                        : 'bg-[#38bdf8]/18 border-[#38bdf8]/60 text-white'
                      : 'bg-transparent border-transparent text-[#9aa5ba] hover:bg-white/[0.04] hover:text-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs sm:text-sm font-bold">{sc.label}</span>
                    <span className="font-[var(--font-jp)] text-xs opacity-85">{sc.jp}</span>
                  </div>
                  <div className="text-[10px] font-mono opacity-75 mt-0.5 truncate">{sc.sub}</div>
                </button>
              );
            })}
          </div>

          {selectedScript !== 'kanji' ? (
            <Mode1KanaPanel
              script={selectedScript}
              kanaProgress={kanaProgress}
              onRecordKanaOutcome={(p) => onRecordKanaOutcome?.(p)}
              onExitToHub={onExitToMenu}
            />
          ) : (
          <>
          {/* RECOMMENDED FOR YOU — Smart Guided Setup Advisor (1-Click Launch or Apply!) */}
          <div
            data-testid="mode1-recommended-card"
            className="rounded-[14px] border p-4 sm:p-5 bg-gradient-to-br from-[#0c1424]/95 via-[#0a0f1c]/95 to-[#101224]/95 space-y-3.5"
            style={{ borderColor: `${recommendedPlan.accentHex}55` }}
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <img
                  src={getAiriSpriteUrl(activeAiriOutfit, 'explain_holo')}
                  alt="AI.RI Recommendation"
                  className="w-12 h-12 object-contain shrink-0 rounded-lg bg-white/[0.03] border border-white/[0.08] p-0.5"
                />
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider border"
                      style={{
                        color: recommendedPlan.accentHex,
                        borderColor: `${recommendedPlan.accentHex}60`,
                        backgroundColor: `${recommendedPlan.accentHex}18`,
                      }}
                    >
                      <Sparkles className="w-2.5 h-2.5" />
                      Recommended For You
                    </span>
                    <span className="text-[10.5px] font-mono text-[#9aa5ba]">
                      {recommendedPlan.badgeText}
                    </span>
                  </div>
                  <h2 className="font-[var(--font-display)] text-base sm:text-lg font-bold text-white leading-snug">
                    {recommendedPlan.headline}
                  </h2>
                  <p className="text-xs text-[#b8c4d9] leading-relaxed">
                    {recommendedPlan.rationale}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap sm:flex-col items-stretch gap-2 shrink-0">
                <button
                  type="button"
                  data-testid="mode1-quick-launch-recommended"
                  data-sfx="custom"
                  data-keep-white="true"
                  onClick={() =>
                    launchWithConfig(recommendedPlan.config, recommendedPlan.isSurvivalRecommended)
                  }
                  style={{
                    background: 'linear-gradient(90deg, #38bdf8 0%, #67e8f9 55%, #68e6b0 100%)',
                    color: '#041019',
                  }}
                  className="rounded-[10px] px-4 py-2 font-[var(--font-display)] font-bold text-xs inline-flex items-center justify-center gap-1.5 hover:brightness-110 active:scale-[0.98] whitespace-nowrap cursor-pointer shadow-[0_0_20px_-6px_rgba(56,189,248,0.65)]"
                >
                  <span>Quick Launch Recommended</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  data-testid="mode1-apply-recommended"
                  data-sfx="custom"
                  onClick={() => {
                    playSound('uiClick');
                    updateConfig(recommendedPlan.config);
                    setIsSurvivalMode(recommendedPlan.isSurvivalRecommended);
                  }}
                  className="rounded-[10px] px-3 py-1.5 text-[11px] font-medium text-[#cfd6e3] hover:text-white bg-white/[0.05] hover:bg-white/[0.10] border border-white/[0.10] whitespace-nowrap cursor-pointer"
                >
                  Apply to Customizer
                </button>
              </div>
            </div>

            {/* 3 Clean 1-Click Quick-Play Presets */}
            <div className="pt-2.5 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#7c869b] mr-1">
                  Quick Presets:
                </span>
                <button
                  type="button"
                  data-testid="mode1-preset-immersion"
                  data-sfx="custom"
                  onClick={() => {
                    playSound('uiClick');
                    updateConfig({
                      roundCount: 10,
                      difficulty: 'adaptive',
                      choiceDensity: 'stage',
                      focusMode: 'version_gaps',
                      selectAllEnabled: true,
                      answerTrack: 'hiragana',
                      showKanaKindTags: false,
                    });
                    setIsSurvivalMode(false);
                  }}
                  className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#f472b6]/12 hover:bg-[#f472b6]/22 border border-[#f472b6]/35 text-[#fbcfe8] cursor-pointer transition-colors"
                >
                  Pure かな Immersion
                </button>
                <button
                  type="button"
                  data-testid="mode1-preset-discovery"
                  data-sfx="custom"
                  onClick={() => {
                    playSound('uiClick');
                    updateConfig({
                      roundCount: 8,
                      difficulty: 'discovery',
                      choiceDensity: 'stage',
                      focusMode: 'new_discovery',
                      selectAllEnabled: false,
                      answerTrack: 'english',
                      showKanaKindTags: false,
                    });
                    setIsSurvivalMode(false);
                  }}
                  className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#67e8f9]/14 hover:bg-[#67e8f9]/24 border border-[#67e8f9]/45 text-[#cffafe] cursor-pointer transition-colors"
                >
                  Discovery · Learn First
                </button>
                <button
                  type="button"
                  data-testid="mode1-preset-new-kanji"
                  data-sfx="custom"
                  onClick={() => {
                    playSound('uiClick');
                    updateConfig({
                      roundCount: 8,
                      difficulty: 'guided',
                      choiceDensity: 'stage',
                      focusMode: 'new_discovery',
                      selectAllEnabled: true,
                      answerTrack: 'dual',
                      showKanaKindTags: false,
                    });
                    setIsSurvivalMode(false);
                  }}
                  className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#34d399]/12 hover:bg-[#34d399]/22 border border-[#34d399]/35 text-[#a7f3d0] cursor-pointer transition-colors"
                >
                  Learn New Kanji (Gentle)
                </button>
                <button
                  type="button"
                  data-testid="mode1-preset-adaptive"
                  data-sfx="custom"
                  onClick={() => {
                    playSound('uiClick');
                    updateConfig({
                      roundCount: 10,
                      difficulty: 'adaptive',
                      choiceDensity: 'stage',
                      focusMode: 'smart_fsrs',
                      selectAllEnabled: true,
                      answerTrack: 'dual',
                      showKanaKindTags: false,
                    });
                    setIsSurvivalMode(false);
                  }}
                  className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#38bdf8]/12 hover:bg-[#38bdf8]/22 border border-[#38bdf8]/35 text-[#bae6fd] cursor-pointer transition-colors"
                >
                  Adaptive English → かな
                </button>
              </div>
              <button
                type="button"
                data-testid="mode1-toggle-customizer"
                onClick={() => setCustomOptionsExpanded((v) => !v)}
                className="text-[11px] font-mono text-[#9aa5ba] hover:text-white cursor-pointer"
              >
                {customOptionsExpanded ? 'Hide Advanced Options ▲' : 'Customize Manually ▼'}
              </button>
            </div>
          </div>

          {/* 1. Stage Selector (6 Balanced Jōyō Stages × 356 + ★ Frontier 91) + Act Sub-Chapters */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
                1. Difficulty Stage ({stagePool.length} Kanji · {setupStats.seen} seen
                {activeAct > 0 ? ` · Act ${activeAct} of ${stageMeta.actCount}` : ''})
              </div>
              {onInspectStageKanji && (
                <button
                  type="button"
                  data-testid="mode1-browse-stage-kanji-btn"
                  onClick={() => onInspectStageKanji(activeStage)}
                  className="text-[11px] font-mono text-[#7dd3fc] hover:text-white hover:underline cursor-pointer"
                >
                  View {stageMeta.title.split(' · ')[0]} Kanji List ({fullStagePool.length}) ↗
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {STAGE_ORDER.map((st) => {
                const meta = STAGE_METADATA[st];
                const active = activeStage === st;
                const count = KANJI_BY_STAGE[st].length;
                return (
                  <button
                    key={st}
                    type="button"
                    data-sfx="custom"
                    data-testid={`mode1-setup-stage-${st}`}
                    onClick={() => {
                      playSound('uiClick');
                      setActiveStage(st);
                      setActiveAct(0);
                      onChangeStage?.(st);
                    }}
                    className={`rounded-[8px] border px-2.5 py-2 text-left transition-all cursor-pointer ${
                      active
                        ? isLight
                          ? 'bg-sky-50 border-sky-400 text-slate-900 font-semibold'
                          : 'bg-white/[0.11] border-white/40 text-white font-semibold'
                        : meta.isFrontier
                          ? 'bg-[#f472b6]/[0.05] hover:bg-[#f472b6]/[0.11] border-[#f472b6]/25 text-[#f9a8d4]'
                          : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/[0.08] text-[#a1a1aa]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold truncate">{meta.title.split(' · ')[0]}</span>
                      <span className="text-[9.5px] font-mono opacity-65 shrink-0">{count}</span>
                    </div>
                    <div className="text-[10px] font-mono opacity-75 truncate">{meta.title.split(' · ')[1]}</div>
                  </button>
                );
              })}
            </div>

            {/* Sub-Chapter Act Focus (4 × 89 kanji in Stages I–VI; 2 Acts in ★ Frontier) */}
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-[10.5px] font-mono text-[#7c869b] mr-1">Sub-Chapter:</span>
              {Array.from(
                { length: stageMeta.actCount + 1 },
                (_, idx) => idx as 0 | 1 | 2 | 3 | 4
              ).map((act) => {
                const actCount = getKanjiByStageAndAct(activeStage, act).length;
                const active = activeAct === act;
                return (
                  <button
                    key={act}
                    type="button"
                    data-sfx="custom"
                    data-testid={`mode1-setup-act-${act}`}
                    onClick={() => {
                      playSound('uiClick');
                      setActiveAct(act);
                    }}
                    className={`px-2.5 py-1 rounded-full text-[10.5px] font-mono border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#38bdf8]/20 border-[#38bdf8]/60 text-white font-semibold'
                        : 'bg-white/[0.02] border-white/[0.08] text-[#8994a9] hover:text-white'
                    }`}
                  >
                    {act === 0 ? `All (${actCount})` : `Act ${act} (${actCount})`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 1B. Answer Script Track Switcher (English Meanings | Japanese Hiragana | Dual Immersion Mix) */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
                Answer Script Track (Kanji → English vs. Japanese かな)
              </span>
              {(config.answerTrack === 'hiragana' || config.answerTrack === 'dual') && (
                <label className="inline-flex items-center gap-2 text-xs text-[#cfd6e3] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    data-testid="mode1-toggle-kana-kind-tags"
                    checked={config.showKanaKindTags}
                    onChange={(e) => {
                      playSound('uiClick');
                      updateConfig({ showKanaKindTags: e.target.checked });
                    }}
                    className="accent-[#38bdf8] rounded cursor-pointer"
                  />
                  <span>Show Kun / On / Word tags during round</span>
                </label>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(
                [
                  {
                    id: 'english' as Mode1AnswerTrack,
                    label: 'English Meanings',
                    jp: '英語意味',
                    desc: 'Classic Kanji → English sense matching (single & multi-meaning).',
                    accent: '#38bdf8',
                  },
                  {
                    id: 'hiragana' as Mode1AnswerTrack,
                    label: 'Hiragana Readings & Words',
                    jp: 'かな・読み',
                    desc: "Match Kanji to pure Japanese hiragana (kun'yomi, on'yomi & real words).",
                    accent: '#f472b6',
                  },
                  {
                    id: 'dual' as Mode1AnswerTrack,
                    label: 'Adaptive Immersion (Default)',
                    jp: '英＋かな',
                    desc: 'Starts with English hooks, automatically shifts into pure かな readings & words.',
                    accent: '#f5d076',
                  },
                ] as const
              ).map((tr) => {
                const active = config.answerTrack === tr.id;
                return (
                  <button
                    key={tr.id}
                    type="button"
                    data-sfx="custom"
                    data-testid={`mode1-track-${tr.id}`}
                    onClick={() => {
                      playSound('uiClick');
                      updateConfig({ answerTrack: tr.id });
                    }}
                    className={`rounded-[10px] border p-3 text-left cursor-pointer transition-all ${
                      active
                        ? isLight
                          ? 'bg-slate-50 shadow-sm'
                          : 'bg-white/[0.09]'
                        : 'bg-white/[0.02] hover:bg-white/[0.06] border-white/[0.08]'
                    }`}
                    style={active ? { borderColor: tr.accent } : undefined}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-xs font-bold"
                        style={{ color: active ? tr.accent : undefined }}
                      >
                        {tr.label}
                      </span>
                      <span
                        className="text-[10px] font-[var(--font-jp)] opacity-75 shrink-0"
                        lang="ja"
                      >
                        {tr.jp}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#9aa5ba] mt-1 leading-snug">{tr.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Advanced Custom Controls (Collapsible, Zero Truncated Cards!) */}
          {customOptionsExpanded && (
            <>
          {/* 2. Rounds & 3. Choice Density */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
                2. Session Length (Rounds)
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {MODE1_ROUND_OPTIONS.map((n) => {
                  const active = config.roundCount === n;
                  return (
                    <button
                      key={n}
                      type="button"
                      data-sfx="custom"
                      onClick={() => {
                        playSound('uiClick');
                        updateConfig({ roundCount: n });
                      }}
                      className={`py-2 rounded-[8px] border text-xs font-mono font-semibold cursor-pointer transition-colors ${
                        active
                          ? isLight
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-black border-white'
                          : 'bg-white/[0.03] hover:bg-white/[0.08] border-white/[0.09] text-[#cfd6e3]'
                      }`}
                      data-keep-white={active && isLight ? 'true' : undefined}
                    >
                      {n}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
                3. Choice Density
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {densityOptions.map((opt) => {
                  const active = config.choiceDensity === opt.id;
                  return (
                    <button
                      key={String(opt.id)}
                      type="button"
                      data-sfx="custom"
                      onClick={() => {
                        playSound('uiClick');
                        updateConfig({ choiceDensity: opt.id });
                      }}
                      className={`px-2.5 py-2 rounded-[8px] border text-left cursor-pointer transition-colors ${
                        active
                          ? isLight
                            ? 'bg-sky-50 border-sky-400 text-slate-900'
                            : 'bg-[#38bdf8]/16 border-[#38bdf8]/55 text-white'
                          : 'bg-white/[0.03] hover:bg-white/[0.08] border-white/[0.09] text-[#a1a1aa]'
                      }`}
                    >
                      <div className="text-xs font-semibold truncate">{opt.label}</div>
                      <div className="text-[10px] font-mono opacity-80">
                        {opt.count - 1} other choices
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 4. Difficulty & Attempt / Pretesting Rules */}
          <div className="space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
              4. Difficulty &amp; Psychometric Attempt Rules
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {diffOptions.map((d) => {
                const active = config.difficulty === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    data-sfx="custom"
                    onClick={() => {
                      playSound('uiClick');
                      updateConfig({ difficulty: d.id });
                    }}
                    className={`rounded-[8px] border p-3 text-left cursor-pointer transition-all ${
                      active
                        ? isLight
                          ? 'bg-slate-50 shadow-sm'
                          : 'bg-white/[0.08]'
                        : 'bg-white/[0.02] hover:bg-white/[0.06] border-white/[0.08]'
                    }`}
                    style={active ? { borderColor: d.accent } : undefined}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold" style={{ color: active ? d.accent : undefined }}>
                        {d.label}
                      </span>
                      {active && <Check className="w-3.5 h-3.5" style={{ color: d.accent }} />}
                    </div>
                    <p className="text-[11px] text-[#9aa5ba] mt-1 leading-snug">{d.sub}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 5. Smart FSRS Learning Focus */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
                5. Smart Learning Queue Strategy
              </span>
              <label className="inline-flex items-center gap-2 text-xs text-[#cfd6e3] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={config.selectAllEnabled}
                  onChange={(e) => {
                    playSound('uiClick');
                    updateConfig({ selectAllEnabled: e.target.checked });
                  }}
                  className="accent-[#f5d076] rounded cursor-pointer"
                />
                <span>Select-All Multi-Meaning Rounds</span>
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {focusOptions.map((f) => {
                const active = config.focusMode === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    data-sfx="custom"
                    onClick={() => {
                      playSound('uiClick');
                      updateConfig({ focusMode: f.id });
                    }}
                    className={`rounded-[8px] border p-3 text-left cursor-pointer transition-all ${
                      active
                        ? isLight
                          ? 'bg-sky-50 border-sky-400'
                          : 'bg-[#0284c7]/16 border-[#38bdf8]/55'
                        : 'bg-white/[0.02] hover:bg-white/[0.06] border-white/[0.08]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs font-semibold truncate">{f.label}</span>
                      <span className="text-[10px] font-mono text-[#38bdf8] shrink-0">{f.badge}</span>
                    </div>
                    <p className="text-[11px] text-[#9aa5ba] mt-1 leading-snug">{f.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 6. Session Mode: Standard Forge vs. Iron Crucible Survival Lives Mode */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
                6. Session Format &amp; Adaptive {LUMEN_CURRENCY_NAME} Reserve
              </span>
              <span
                data-testid="setup-adaptive-budget-pill"
                className="inline-flex items-center gap-1.5 pl-1.5 pr-2.5 py-0.5 rounded-full text-[10px] font-mono bg-[#38bdf8]/12 border border-[#38bdf8]/40 text-[#bae6fd]"
              >
                <LumenIcon variant="balance" balanceAnchorId="setup" size={20} />
                <span>
                  <LumenCounter value={setupPreviewBudget.startingPoints} className="font-bold text-[#e0f2fe]" /> {LUMEN_CURRENCY_NAME} · {setupPreviewBudget.calibrationLabel}
                </span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                data-testid="setup-mode-standard"
                data-sfx="custom"
                onClick={() => {
                  playSound('uiClick');
                  setIsSurvivalMode(false);
                }}
                className={`rounded-[10px] border p-3.5 text-left cursor-pointer transition-all ${
                  !isSurvivalMode
                    ? isLight
                      ? 'bg-sky-50 border-sky-400 shadow-sm'
                      : 'bg-[#38bdf8]/14 border-[#38bdf8]/55'
                    : 'bg-white/[0.02] hover:bg-white/[0.06] border-white/[0.08]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
                    <Shield className="w-3.5 h-3.5 text-[#38bdf8]" />
                    Standard Adaptive Forge
                  </span>
                  {!isSurvivalMode && <Check className="w-3.5 h-3.5 text-[#38bdf8]" />}
                </div>
                <p className="text-[11px] text-[#9aa5ba] mt-1 leading-snug">
                  Complete every card with adaptive {LUMEN_CURRENCY_NAME} ({LUMEN_CURRENCY_SYMBOL}), Push-Your-Luck streaks, reusable clues, and optional Upgraded Deep Gemini hints.
                </p>
              </button>

              <button
                type="button"
                data-testid="setup-mode-survival"
                data-sfx="custom"
                onClick={() => {
                  playSound('uiClick');
                  setIsSurvivalMode(true);
                }}
                className={`rounded-[10px] border p-3.5 text-left cursor-pointer transition-all ${
                  isSurvivalMode
                    ? 'bg-[#fb7185]/14 border-[#fb7185]/65 shadow-[0_0_20px_-10px_rgba(251,113,133,0.65)]'
                    : 'bg-white/[0.02] hover:bg-white/[0.06] border-white/[0.08]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#fda4af]">
                    <Heart className="w-3.5 h-3.5 fill-current text-[#fb7185]" />
                    Iron Crucible Survival ({SURVIVAL_STARTING_LIVES} ♥)
                  </span>
                  {isSurvivalMode && <Check className="w-3.5 h-3.5 text-[#fb7185]" />}
                </div>
                <p className="text-[11px] text-[#cbd5e1] mt-1 leading-snug">
                  Wrong taps crack 1 ♥; 0 ♥ ends the run immediately. Four clean solves mend +1 ♥. Unlock 6 exclusive Crucible Badges.
                </p>
              </button>
            </div>

            {/* Unified Pre-Session Stakes & Difficulty Preview (§E) */}
            <div
              data-testid="mode1-stakes-preview"
              className="rounded-[12px] bg-[#07090f] border border-[#38bdf8]/30 px-4 py-3 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-[0.12em]">
                <span className="text-[#7dd3fc] font-semibold">
                  Stakes Preview · {setupPreviewStakes.stakesBand.toUpperCase()}
                </span>
                <span className="text-[#fde68a]">
                  Aura Evidence {setupPreviewStakes.stakesMultiplier.toFixed(2)}×
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="rounded-[10px] bg-black/50 border border-white/[0.07] px-3 py-2">
                  <div className="text-[10px] font-mono uppercase text-[#8f99ad]">Expected Difficulty</div>
                  <div className="text-sm font-semibold text-white mt-0.5 capitalize">
                    {setupPreviewStakes.expectedDifficultyBand}
                  </div>
                  <div className="text-[11px] text-[#9aa5ba] tabular-nums">
                    Est. {Math.round(setupPreviewStakes.expectedAccuracyPct)}% ({setupPreviewStakes.expectedAccuracyRange[0]}–{setupPreviewStakes.expectedAccuracyRange[1]}%) · {setupPreviewStakes.confidenceLabel}
                  </div>
                </div>
                <div className="rounded-[10px] bg-black/50 border border-white/[0.07] px-3 py-2">
                  <div className="text-[10px] font-mono uppercase text-[#8f99ad]">Lumen Rating</div>
                  <div className="text-sm font-semibold text-[#bae6fd] mt-0.5 capitalize">
                    {setupPreviewStakes.lumenRatingBand} pressure
                  </div>
                  <div className="text-[11px] text-[#9aa5ba] tabular-nums">
                    {setupPreviewBudget.shopLocked
                      ? 'Hint Shop locked (Hard)'
                      : `${setupPreviewBudget.startingPoints} start · ${setupPreviewBudget.maxBankCap} cap`}
                  </div>
                </div>
                <div className="rounded-[10px] bg-black/50 border border-white/[0.07] px-3 py-2">
                  <div className="text-[10px] font-mono uppercase text-[#8f99ad]">Aura Potential</div>
                  <div className="text-sm font-semibold text-[#f5d076] mt-0.5">
                    {setupPreviewStakes.auraPotentialSummary.label}
                  </div>
                  <div className="text-[11px] text-[#9aa5ba]">
                    {setupPreviewStakes.auraPotentialSummary.rateLabel}
                  </div>
                </div>
              </div>
              <div className="text-[11px] text-[#a5b0c4] space-y-1">
                <div>
                  <strong className="text-[#7dd3fc]">Calibration ({setupPreviewBudget.factorSummary}):</strong>{' '}
                  {setupPreviewBudget.calibrationNote}
                </div>
                {setupPreviewStakes.factorBullets[2] && (
                  <div data-testid="setup-planned-formats-line" className="text-[#f5d076] font-mono text-[10.5px]">
                    Planned formats: {setupPreviewStakes.factorBullets[2]}
                  </div>
                )}
              </div>
            </div>

            {/* Adaptive Lumen Calibration Explanation + Unlocked Crucible Badges Strip */}
            <div className="rounded-[10px] bg-black/40 border border-white/[0.08] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-[#a5b0c4]">
                Locked on launch: settings &amp; stakes govern rewards for this entire session.
              </span>
              {unlockedCrucibleBadges.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-mono text-[#fda4af]">
                    {survivalClears} clear{survivalClears === 1 ? '' : 's'} ·
                  </span>
                  {unlockedCrucibleBadges.slice(0, 4).map((bId) => {
                    const meta = CRUCIBLE_BADGES[bId as CrucibleBadgeId];
                    if (!meta) return null;
                    return (
                      <span
                        key={bId}
                        title={meta.description}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-mono border"
                        style={{
                          borderColor: `${meta.accentHex}55`,
                          backgroundColor: `${meta.accentHex}16`,
                          color: meta.accentHex,
                        }}
                      >
                        <Award className="w-2.5 h-2.5" />
                        {meta.name}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
            </>
          )}

          {/* Launch Bar */}
          <div className="pt-3 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={getAiriSpriteUrl(
                  activeAiriOutfit,
                  isSurvivalMode ? 'crucible_stance' : 'idle_deadpan'
                )}
                alt={`AI.RI (${AIRI_OUTFITS[activeAiriOutfit].name})`}
                className="w-12 h-12 object-contain shrink-0 airi-anim-idle"
              />
              <div className="text-xs font-mono text-[#9aa5ba] space-y-0.5 min-w-0">
                <div className="truncate">
                  <strong className="text-white">{stageMeta.title}</strong> ·{' '}
                  <span className="text-[#f9a8d4]">
                    {config.answerTrack === 'hiragana'
                      ? 'Hiragana かな'
                      : config.answerTrack === 'dual'
                        ? 'Dual 英＋かな'
                        : 'English'}
                  </span>{' '}
                  · {config.roundCount} rounds ·{' '}
                  {effectiveChoiceCount} choices ·{' '}
                  <span className="inline-flex items-center gap-1 text-[#bae6fd] align-baseline">
                    <LumenIcon variant="inline" size={14} phaseOffset={2.4} />
                    <LumenCounter value={setupPreviewBudget.startingPoints} /> {LUMEN_CURRENCY_NAME}
                  </span>
                  {isSurvivalMode && <span className="text-[#fb7185]"> · {SURVIVAL_STARTING_LIVES} ♥ Lives</span>}
                </div>
                <div className="text-[11px] text-[#7dd3fc] truncate">
                  AI.RI ({AIRI_OUTFITS[activeAiriOutfit].shortName}) · Instant offline reactions + Upgraded Deep Gemini hints &amp; Q&amp;A
                </div>
              </div>
            </div>

            <FlameButton
              text={
                isSurvivalMode
                  ? `Enter Crucible (${config.roundCount} · ${SURVIVAL_STARTING_LIVES} ♥)`
                  : `Launch ${config.roundCount} Rounds`
              }
              dataStart
              targetId="btn-launch-mode1-custom"
              targetLabel="Launch Mode 1 Button"
              onClick={launchCustomizedSession}
            />
          </div>
          </>
          )}
        </div>
      </div>
    );
  }

  if (!currentKanji || !question) return null;

  const progressPct = ((index + (resolved ? 1 : 0)) / activeQueue.length) * 100;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 sm:py-4 animate-fade-up">
      {leaveDialog}
      {/* Compact Gamified Psychometric Session HUD */}
      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-3 gap-y-2 mb-2.5 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => leaveRound(() => {
              if (startedFromSetup) setPhase('setup');
              else onBack();
            }, startedFromSetup ? 'Forge Setup' : 'the previous screen')}
            className="squircle-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm text-[#c5cedf] hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          {!startedFromSetup && (
            <button type="button" onClick={() => leaveRound(() => {
              setPhase('setup');
              setStartedFromSetup(true);
            }, 'Forge Setup')} className="squircle-btn border border-white/[0.08] bg-white/[0.04] px-2.5 py-2 text-xs text-[#c5cedf] hover:text-white cursor-pointer">
              Forge Setup
            </button>
          )}
          <button
            type="button"
            onClick={() => leaveRound(onExitToMenu, 'the Hub')}
            className="squircle-btn inline-flex items-center gap-1.5 px-2.5 py-2 text-xs text-[#a1a1aa] hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] whitespace-nowrap cursor-pointer"
          >
            Exit to Hub
          </button>
        </div>

        <div className="order-3 sm:order-2 w-full sm:w-auto flex items-center justify-between sm:justify-center gap-2 text-xs sm:text-sm text-[#9aa5ba] min-w-0 flex-wrap">
          <span className="font-medium text-[#e5eaf4] truncate">{stageMeta.title}</span>
          {isHiraganaPrompt && (
            <span
              data-testid="mode1-hiragana-active-badge"
              className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-[#f472b6]/16 border border-[#f472b6]/45 text-[#f9a8d4] shrink-0"
            >
              かな Readings
            </span>
          )}
          <span aria-hidden="true" className="hidden sm:inline shrink-0">·</span>
          <span className="font-mono tabular-nums text-white whitespace-nowrap shrink-0">
            {index + 1} / {activeQueue.length}
          </span>
          {/* Iron Crucible Survival Hearts HUD */}
          {isSurvivalMode && (
            <span
              data-testid="survival-hearts-hud"
              title={`Iron Crucible Survival: ${survivalLives}/${SURVIVAL_MAX_LIVES} hearts remaining (4 clean solves restores +1 ♥)`}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-[#fb7185]/45 bg-[#fb7185]/12"
            >
              {Array.from({ length: SURVIVAL_MAX_LIVES }, (_, i) => {
                const alive = i < survivalLives;
                return (
                  <Heart
                    key={i}
                    className={`w-3.5 h-3.5 transition-all ${
                      alive
                        ? 'fill-[#fb7185] text-[#fb7185] drop-shadow-[0_0_5px_rgba(251,113,133,0.75)]'
                        : 'text-[#fb7185]/25 scale-90'
                    }`}
                  />
                );
              })}
              {heartPulseNotice && (
                <span
                  key={heartPulseNotice.key}
                  className={`ml-1 text-[10px] font-mono font-bold animate-pop ${
                    heartPulseNotice.delta > 0 ? 'text-[#6ee7b7]' : 'text-[#fda4af]'
                  }`}
                >
                  {heartPulseNotice.label}
                </span>
              )}
            </span>
          )}
          {/* Live Attempts Remaining Pips */}
          <span
            title={`${attemptsLeft} of ${maxAttempts} attempts remaining`}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-white/[0.10] bg-white/[0.03]"
          >
            {Array.from({ length: maxAttempts }, (_, i) => {
              const alive = i < attemptsLeft;
              return (
                <span
                  key={i}
                  className={`w-2 h-2 rounded-full transition-all ${
                    alive
                      ? 'bg-[#34d399] shadow-[0_0_6px_#34d399]'
                      : 'bg-[#f43f5e]/45 scale-75'
                  }`}
                />
              );
            })}
          </span>
          {liveCombo >= 2 && (
            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#f97316]/18 border border-[#f97316]/40 text-[#fb923c]">
              <Flame className="w-3 h-3" />
              {liveCombo}×
            </span>
          )}
        </div>

        <div
          data-testid="session-xp-hud"
          className="order-2 sm:order-3 flex items-center gap-2 font-mono tabular-nums text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0"
        >
          <span
            data-testid="hud-insight-points"
            title={`${LUMEN_CURRENCY_NAME} (${LUMEN_CURRENCY_SYMBOL}) — spendable hint currency (${sessionBudget.calibrationLabel})`}
            className="inline-flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-full bg-[#38bdf8]/12 border border-[#38bdf8]/45 text-[#bae6fd] text-xs shadow-[0_0_16px_-4px_rgba(56,189,248,0.55)]"
          >
            <LumenIcon variant="balance" balanceAnchorId="hud" size={22} />
            <LumenCounter value={insightPoints} className="font-bold text-[#e0f2fe] text-[13px]" />
            <span className="text-[10px] font-normal text-[#7dd3fc]">{LUMEN_CURRENCY_NAME}</span>
          </span>
          <span className="text-[#9ad8ff]">{totalSessionPoints} pts</span>
        </div>
      </div>

      {/* Slim Metallic / Neon Progress Rail */}
      <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden mb-3.5">
        <div
          className="h-full rounded-full transition-all duration-300 ease-out"
          style={{
            width: `${progressPct}%`,
            background: isSurvivalMode
              ? 'linear-gradient(90deg, #fb7185, #f59e0b, #f472b6)'
              : 'linear-gradient(90deg, #38bdf8, #a855f7, #f472b6)',
            boxShadow: isSurvivalMode
              ? '0 0 12px rgba(251, 113, 133, 0.6)'
              : '0 0 12px rgba(168, 85, 247, 0.55)',
          }}
        />
      </div>

      {/* FRONT-STAGE GOLDEN ACTIVE RECALL FORGE (Promoted right to the top/front when all answers resolve so it is NEVER missed!) */}
      {resolved && forgeActive && (
        <div
          data-testid="front-stage-typing-forge"
          className="mb-4 animate-pop"
        >
          <GoldenTypingBar
            kanji={currentKanji}
            progress={currentProgress}
            dailyStreak={Math.max(1, dailyStreak)}
            onEntryAccepted={handleForgeAccepted}
            onDone={() => setForgeActive(false)}
          />
        </div>
      )}

      {/* Primary Arena Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Live Evolving Viterbi × Aura 2.0 Kanji Card + Next Kanji + Lightning Recall Breakdown */}
        <div className="lg:col-span-5 min-w-0 flex flex-col gap-3">
          <div className="relative w-full squircle-panel p-4 sm:p-5 flex flex-col items-center text-center bg-[#060609]/95 border border-white/[0.10]">
            <GlowingEffect targetId="mode1-kanji-monolith" targetLabel="Mode 1 · Kanji Card" />

            {/* Top Meta + Live Viterbi × FSRS Pill */}
            <div className="flex flex-wrap items-center justify-center gap-1.5 mb-2">
              {currentAura2 && (
                <div
                  data-testid="mode1-viterbi-pill"
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[10px] font-mono font-semibold"
                  style={{
                    borderColor: `${COGNITIVE_STATES[currentAura2.viterbi.currentState].accentHex}55`,
                    backgroundColor: `${COGNITIVE_STATES[currentAura2.viterbi.currentState].accentHex}16`,
                    color: COGNITIVE_STATES[currentAura2.viterbi.currentState].accentHex,
                  }}
                >
                  <Brain className="w-3 h-3" />
                  <span>
                    {COGNITIVE_STATES[currentAura2.viterbi.currentState].code} ·{' '}
                    {COGNITIVE_STATES[currentAura2.viterbi.currentState].name}
                  </span>
                </div>
              )}
              <div
                data-testid="mode1-psychometric-pill"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-mono font-semibold"
                style={{
                  borderColor: `${currentDiag.accentHex}55`,
                  backgroundColor: `${currentDiag.accentHex}14`,
                  color: currentDiag.accentHex,
                }}
              >
                <Gauge className="w-3 h-3" />
                <span>{currentDiag.summaryLine}</span>
              </div>
            </div>

            <div className="text-[11px] text-[#8f99ad] mb-2 flex items-center gap-2">
              <span>{currentKanji.category}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{currentKanji.strokes} strokes</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{currentKanji.jlpt}</span>
            </div>

            {/* LIVE EVOLVING AURA 2.0 CARD (Hollow T0 when unseen -> Full Evolving Auras as learned!) */}
            <div data-testid="active-kanji" lang="ja" className="my-0.5 flex justify-center">
              {currentAura2 && (
                <AuraEvolutionCard
                  char={currentKanji.char}
                  meaning={resolved ? currentKanji.meaning : ''}
                  reading={resolved ? unifiedReadings[0] || '' : ''}
                  tiers={currentAura2.tiers}
                  tuning={cardTuning}
                  upgradeBurstKey={cardBurstKey}
                  width={268}
                  height={334}
                />
              )}
            </div>

            {/* Live Aura Stack + Speed Par Footer */}
            <div className="text-[11px] text-[#7c869b] mt-2 flex items-center gap-2 flex-wrap justify-center">
              <span>Rank #{currentKanji.freqRank}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-mono" data-testid="mode1-par-display">
                <Timer className="w-3 h-3" />
                Par {(activeParMs / 1000).toFixed(1)}s
              </span>
              {currentAura2 && currentAura2.activeAuraCount > 0 ? (
                <span className="font-mono text-[#cbd5e1]">
                  · T{getMaxTier(currentAura2.tiers)} ({currentAura2.activeAuraCount} Aura
                  {currentAura2.activeAuraCount === 1 ? '' : 's'})
                </span>
              ) : (
                <span className="font-mono text-[#7c869b]">· T0 Hollow Vessel</span>
              )}
            </div>

            {/* Active Aura Chips (compact, non-cluttering) */}
            {currentAura2 && currentAura2.activeAuraCount > 0 && (
              <div className="mt-2 flex flex-wrap items-center justify-center gap-1">
                {Object.entries(currentAura2.tiers)
                  .filter(([, lvl]) => lvl > 0)
                  .sort((a, b) => b[1] - a[1])
                  .slice(0, 4)
                  .map(([id, lvl]) => {
                    const def = CONDENSED_ESSENCES[id as keyof typeof CONDENSED_ESSENCES];
                    return (
                      <span
                        key={id}
                        className="px-2 py-0.5 rounded-full border text-[10px] font-mono"
                        style={{
                          borderColor: `${def.primaryHex}55`,
                          background: `${def.primaryHex}16`,
                          color: def.secondaryHex,
                        }}
                      >
                        {def.name.replace(' · 極', '')} T{lvl}
                      </span>
                    );
                  })}
              </div>
            )}

            {/* Live Mid-Session Aura 2.0 Evolution Surge Callout */}
            {evolutionEvent && (
              <div
                data-testid="evolution-surge-banner"
                className="mt-3 w-full rounded-[12px] bg-[#07070b]/95 border px-3 py-2 text-left animate-spring-reward"
                style={{ borderColor: `${evolutionEvent.accentHex}77` }}
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: evolutionEvent.accentHex }} />
                  <span>{evolutionEvent.headline}</span>
                </div>
                <p className="text-[11px] text-[#aeb8cc] mt-0.5 leading-snug">
                  {evolutionEvent.detail}
                </p>
              </div>
            )}

            {/* Instant Zero-Scroll Next Kanji CTA right underneath the Kanji Card */}
            {resolved && (
              <button
                type="button"
                data-testid="next-kanji-card-btn"
                data-sfx="custom"
                onClick={handleNext}
                data-keep-white="true"
                style={{
                  background: 'linear-gradient(90deg, #38bdf8 0%, #67e8f9 52%, #68e6b0 100%)',
                  color: '#041019',
                  boxShadow: '0 0 26px -6px rgba(56, 189, 248, 0.75)',
                }}
                className="relative mt-3 w-full rounded-[14px] py-2.5 px-4 font-[var(--font-display)] font-bold text-sm hover:brightness-110 active:scale-[0.98] flex items-center justify-center gap-2 transition-all cursor-pointer animate-pop border border-[#a5f3fc]/60"
              >
                <span>
                  {survivalFallen
                    ? 'Crucible Fallen · View Report'
                    : index + 1 >= activeQueue.length
                      ? 'Finish Session & View Report'
                      : forgeActive
                        ? 'Skip Forge · Next Kanji'
                        : 'Next Kanji'}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" />
                {!forgeActive && (
                  <kbd className="hidden sm:inline-block ml-1 px-1.5 py-0.5 rounded bg-black/15 text-[10px] font-mono uppercase tracking-wider text-[#041019]">
                    Enter
                  </kbd>
                )}
              </button>
            )}
          </div>

          {resolved && (
            <div
              data-testid="mode1-result-card-panel"
              className="relative squircle-panel p-4 animate-pop space-y-2.5 bg-[#060609]/95 border border-white/[0.10]"
            >
              <GlowingEffect targetId="mode1-result-card" targetLabel="Mode 1 · Result Card" />
              <div className="flex flex-wrap items-start justify-between gap-2 pb-2.5 border-b border-white/[0.07]">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      data-testid="mode1-result-label"
                      className={`font-[var(--font-display)] text-base font-semibold ${
                        resolved.evaluation.lost
                          ? 'text-[#fb7185]'
                          : resolved.evaluation.partialCredit
                            ? 'text-[#fbbf24]'
                            : resolved.evaluation.tier === 'perfect'
                              ? 'text-[#68e6b0]'
                              : 'text-[#e5b355]'
                      }`}
                    >
                      {resolved.evaluation.label}
                    </span>
                    <span aria-hidden="true" className="text-[#6d7688]">·</span>
                    <span
                      data-testid="mode1-result-pts"
                      className="font-mono tabular-nums text-xs font-semibold text-[#9ad8ff]"
                    >
                      {resolved.evaluation.totalScore} pts
                    </span>
                    {resolved.evaluation.speedBonus > 0 && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#38bdf8]/16 border border-[#38bdf8]/40 text-[#7dd3fc]">
                        <Zap className="w-2.5 h-2.5" />
                        +{resolved.evaluation.speedBonus}
                      </span>
                    )}
                    {resolved.newlyAcquainted && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#34d399]/18 border border-[#34d399]/40 text-[#68e6b0]">
                        <Sparkles className="w-2.5 h-2.5" />
                        Acquainted!
                      </span>
                    )}
                  </div>

                  {resolved.xpBreakdown.notes.length > 0 && (
                    <div className="text-[11px] text-[#98a4ba] mt-0.5 leading-snug break-words">
                      {resolved.xpBreakdown.notes.join(' · ')}
                    </div>
                  )}

                  {!resolved.evaluation.lost && !studiedInSessionChars.includes(currentKanji.char) && (
                    <div className="flex flex-wrap items-center gap-1 mt-1" data-testid="mode1-aura-contribution">
                      {question?.variant === 'active-recall' && (
                        <span className="px-1.5 py-0.5 rounded bg-[#f5d076]/16 border border-[#f5d076]/40 text-[9.5px] font-mono text-[#fef3c7]">
                          Mercury · Recall
                        </span>
                      )}
                      {question?.promptType === 'hiragana' ? (
                        <span className="px-1.5 py-0.5 rounded bg-[#a78bfa]/14 border border-[#a78bfa]/35 text-[9.5px] font-mono text-[#ddd6fe]">
                          Tsukiyomi · Reading
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded bg-[#38bdf8]/14 border border-[#38bdf8]/35 text-[9.5px] font-mono text-[#bae6fd]">
                          Starlight · Meaning
                        </span>
                      )}
                      {(config.difficulty === 'hard' || effectiveChoiceCount >= 12) && (
                        <span className="px-1.5 py-0.5 rounded bg-[#fb7185]/14 border border-[#fb7185]/35 text-[9.5px] font-mono text-[#fecdd3]">
                          Redshift · {config.difficulty === 'hard' ? 'Crucible' : 'Confuser'}
                        </span>
                      )}
                      {resolved.evaluation.paceRatio !== undefined && resolved.evaluation.paceRatio <= 1.0 && wrongChoices.length === 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-[#34d399]/14 border border-[#34d399]/35 text-[9.5px] font-mono text-[#a7f3d0]">
                          Aurora · Pace
                        </span>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    <span className="text-xs text-[#b4bfd2] break-words">
                      Full Meanings:{' '}
                      <span className="text-white font-medium capitalize">
                        {currentKanji.allMeanings.join(', ')}
                      </span>
                    </span>
                    {currentFacet && (
                      <span
                        data-testid="mode1-version-coverage-pill"
                        title={currentFacet.detailNote}
                        className={`px-2 py-0.5 rounded-full text-[9.5px] font-mono border ${
                          currentFacet.status === 'balanced'
                            ? 'bg-[#2ec486]/14 border-[#2ec486]/45 text-[#68e6b0]'
                            : currentFacet.hasVersionGap
                              ? 'bg-[#f59e0b]/14 border-[#f59e0b]/45 text-[#fde68a]'
                              : 'bg-white/[0.04] border-white/[0.10] text-[#9aa5ba]'
                        }`}
                      >
                        {currentFacet.summaryBadge}
                      </span>
                    )}
                    {summarizeTargetPosTags(currentKanji.allMeanings.slice(0, 4), currentKanji).tags.map(
                      (tag) => {
                        const meta = POS_TAG_META[tag];
                        return (
                          <span
                            key={tag}
                            className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-mono font-semibold border ${meta.bgClass} ${meta.borderClass}`}
                            style={{ color: meta.colorHex }}
                          >
                            {meta.tag}
                          </span>
                        );
                      }
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowWritingPad((v) => !v)}
                  className="relative squircle-btn shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-[#d5dce8] bg-white/[0.05] hover:bg-white/[0.1] border border-white/12 whitespace-nowrap cursor-pointer"
                >
                  <GlowingEffect targetId="mode1-practice-writing-btn" targetLabel="Mode 1 · Practice Writing" />
                  <PenTool className="w-3 h-3" />
                  {showWritingPad ? 'Hide Pad' : 'Write'}
                </button>
              </div>

              {isHiraganaPrompt && (
                <div
                  data-testid="mode1-hiragana-revealed-breakdown"
                  className="rounded-[12px] bg-[#0a0d16] border border-[#f472b6]/25 px-3 py-2 space-y-1.5"
                >
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#f9a8d4]">
                    Tested Japanese Versions ({targetMeanings.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {targetMeanings.map((t) => {
                      const meta = hiraganaChoiceMeta?.[t];
                      const wasLocked = lockedCorrectMulti.includes(t) || (!resolved.evaluation.lost && !resolved.evaluation.partialCredit);
                      return (
                        <span
                          key={t}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs ${
                            wasLocked
                              ? 'bg-[#2ec486]/12 border-[#2ec486]/40 text-[#d1fae5]'
                              : 'bg-[#f59e0b]/12 border-[#f59e0b]/40 text-[#fef3c7]'
                          }`}
                        >
                          <span className="font-[var(--font-jp)] font-semibold text-sm" lang="ja">
                            {meta?.annotatedReading ?? t}
                          </span>
                          {meta?.nativeWord && meta.kind === 'word' && (
                            <span className="font-[var(--font-jp)] text-[11px] opacity-80" lang="ja">
                              ({meta.nativeWord})
                            </span>
                          )}
                          <span className="text-[9.5px] font-mono uppercase px-1 rounded bg-white/[0.08]">
                            {meta?.kind ?? 'kana'}
                          </span>
                          {meta?.meaningGloss && (
                            <span className="text-[11px] text-[#cbd5e1]">{meta.meaningGloss}</span>
                          )}
                          {isJapaneseSpeechSupported() && (
                            <button
                              type="button"
                              onClick={() =>
                                speakJapanese(t, {
                                  voisonaPresetId: 'dictionary_crisp',
                                  speechKind: 'isolated_vocab',
                                })
                              }
                              title={`Pronounce ${t}`}
                              className="p-0.5 rounded hover:bg-white/10 text-[#7dd3fc] cursor-pointer"
                            >
                              <Volume2 className="w-3 h-3" />
                            </button>
                          )}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Betterment 2.0 #01: Contextual Meaning & Nuance Guide beneath EVERY completed round */}
              {currentNuanceGuide && (
                <div
                  data-testid="mode1-kanji-nuance-card"
                  className="rounded-[14px] bg-gradient-to-br from-[#0b101b] via-[#090c14] to-[#0a0b10] border border-[#38bdf8]/28 px-3.5 py-3 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[10.5px] font-mono uppercase tracking-[0.14em] text-[#7dd3fc]">
                      <BookOpen className="w-3.5 h-3.5 shrink-0" />
                      <span>Usage &amp; Nuance</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[9.5px] font-mono bg-[#38bdf8]/12 border border-[#38bdf8]/30 text-[#bae6fd]">
                      {currentNuanceGuide.usageModeTag}
                    </span>
                  </div>
                  <div className="text-xs sm:text-[13px] font-semibold text-white leading-snug">
                    {currentNuanceGuide.headline}
                  </div>
                  <p className="text-xs text-[#cbd5e1] leading-relaxed">
                    {currentNuanceGuide.teacherNote}
                  </p>
                  {currentNuanceGuide.cautionNote && (
                    <div
                      data-testid="mode1-kanji-nuance-caution"
                      className="rounded-[10px] bg-[#f59e0b]/[0.08] border border-[#f59e0b]/28 px-2.5 py-1.5 text-[11px] text-[#fde68a] leading-relaxed"
                    >
                      <span className="font-mono uppercase text-[9.5px] tracking-wider text-[#fbbf24] mr-1.5">
                        Note:
                      </span>
                      {currentNuanceGuide.cautionNote}
                    </div>
                  )}

                  {/* Section 01: Optional Gemini-Enhanced Teacher Nuance (Zero auto-call; opt-in Save to Cache) */}
                  {geminiNuanceRequestPayload && (
                    <div
                      data-testid="mode1-gemini-nuance-section"
                      className="pt-2 border-t border-white/[0.08] space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          {!geminiNuanceResult && !geminiNuanceLoading && (
                            <button
                              type="button"
                              data-testid="nuance-gemini-trigger-btn"
                              onClick={handleRequestGeminiNuance}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-[#38bdf8]/18 via-[#818cf8]/18 to-[#c084fc]/18 hover:brightness-125 border border-[#7dd3fc]/38 text-[11px] font-semibold text-white cursor-pointer transition-all"
                            >
                              <Sparkles className="w-3.5 h-3.5 text-[#7dd3fc]" />
                              <span>Deepen with Gemini Teacher</span>
                            </button>
                          )}
                          {geminiNuanceLoading && (
                            <div
                              data-testid="nuance-gemini-loading"
                              className="inline-flex items-center gap-2 text-[11px] font-mono text-[#7dd3fc]"
                            >
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              <span>Asking Japanese teacher...</span>
                              <button
                                type="button"
                                onClick={() => {
                                  geminiNuanceAbortRef.current?.abort();
                                  setGeminiNuanceLoading(false);
                                }}
                                className="px-2 py-0.5 rounded bg-white/[0.07] hover:bg-white/[0.14] text-[#cbd5e1] text-[10px] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                          {geminiNuanceResult && (
                            <span
                              data-testid="nuance-gemini-status-badge"
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                                geminiNuanceSaved
                                  ? 'bg-emerald-500/16 border-emerald-400/40 text-emerald-200'
                                  : 'bg-purple-500/16 border-purple-400/35 text-purple-200'
                              }`}
                            >
                              <Sparkles className="w-3 h-3" />
                              <span>{geminiNuanceSaved ? 'Saved Gemini Nuance (Cached)' : 'Gemini Teacher · Unsaved'}</span>
                            </span>
                          )}
                        </div>

                        {geminiNuanceResult && !geminiNuanceLoading && (
                          <div className="flex items-center gap-1.5">
                            {!geminiNuanceSaved ? (
                              <button
                                type="button"
                                data-testid="nuance-gemini-save-btn"
                                onClick={handleSaveGeminiNuance}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-[10.5px] font-semibold text-emerald-100 cursor-pointer"
                              >
                                <Save className="w-3 h-3" />
                                <span>Save for Reuse</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                data-testid="nuance-gemini-unsave-btn"
                                onClick={handleUnsaveGeminiNuance}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.12] text-[10px] font-mono text-[#94a3b8] hover:text-white cursor-pointer"
                              >
                                Remove Saved
                              </button>
                            )}
                            <button
                              type="button"
                              data-testid="nuance-gemini-regen-btn"
                              onClick={handleRequestGeminiNuance}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-[10px] font-mono text-[#cbd5e1] cursor-pointer"
                              title="Generate a fresh explanation without overwriting saved cache until you save"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>Regenerate</span>
                            </button>
                          </div>
                        )}
                      </div>

                      {geminiNuanceError && (
                        <div
                          data-testid="nuance-gemini-error"
                          className="rounded-xl bg-rose-500/[0.09] border border-rose-400/30 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-rose-200"
                        >
                          <span>{geminiNuanceError}</span>
                          <button
                            type="button"
                            data-testid="nuance-gemini-retry-btn"
                            onClick={handleRequestGeminiNuance}
                            className="px-2.5 py-0.5 rounded bg-rose-500/25 hover:bg-rose-500/35 border border-rose-400/40 text-white text-[10.5px] font-semibold cursor-pointer"
                          >
                            Retry
                          </button>
                        </div>
                      )}

                      {geminiNuanceResult && (
                        <div
                          data-testid="nuance-gemini-body"
                          className="rounded-xl bg-[#070a14]/90 border border-[#818cf8]/28 p-3 space-y-2.5"
                        >
                          <p className="text-xs text-[#e2e8f0] leading-relaxed">
                            {geminiNuanceResult.intro}
                          </p>
                          {geminiNuanceResult.usageInRealLife && (
                            <p className="text-[11.5px] text-[#b8c4d9] leading-relaxed">
                              {geminiNuanceResult.usageInRealLife}
                            </p>
                          )}

                          <div className="space-y-2">
                            {geminiNuanceResult.answerSections.map((sec) => {
                              const wasMatched =
                                !resolved.evaluation.lost &&
                                (lockedCorrectMulti.includes(sec.label) ||
                                  openRecallOutcomeNote?.resolvedForm === sec.label ||
                                  (!resolved.evaluation.partialCredit && question?.variant === 'single'));
                              const wasMissed =
                                question?.variant !== 'active-recall' &&
                                (resolved.evaluation.lost ||
                                  (resolved.evaluation.partialCredit && !lockedCorrectMulti.includes(sec.label)));
                              return (
                                <div
                                  key={sec.answerId}
                                  data-testid={`nuance-gemini-answer-${sec.answerId}`}
                                  className="rounded-lg bg-white/[0.03] border border-white/[0.08] px-3 py-2 space-y-1.5"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span
                                        className="text-xs font-bold text-white"
                                        style={{ fontFamily: 'var(--font-jp)' }}
                                      >
                                        {sec.label}
                                      </span>
                                      <span className="px-1.5 py-0.2 rounded bg-sky-500/15 border border-sky-400/30 text-[9.5px] font-mono text-sky-200">
                                        {sec.commonnessLabel}
                                      </span>
                                      <span className="text-[10px] text-[#94a3b8]">
                                        {sec.register}
                                      </span>
                                    </div>
                                    {wasMissed ? (
                                      <span className="px-1.5 py-0.2 rounded-full bg-amber-500/15 border border-amber-400/35 text-[9.5px] font-mono text-amber-200">
                                        Missed this round
                                      </span>
                                    ) : wasMatched ? (
                                      <span className="px-1.5 py-0.2 rounded-full bg-emerald-500/14 border border-emerald-400/30 text-[9.5px] font-mono text-emerald-200">
                                        Matched
                                      </span>
                                    ) : null}
                                  </div>
                                  <p className="text-[11.5px] text-[#cbd5e1] leading-relaxed">
                                    {sec.explanation}
                                  </p>
                                  {sec.examples.length > 0 && (
                                    <div className="space-y-1 pt-0.5">
                                      {sec.examples.map((ex, i) => (
                                        <div
                                          key={`${sec.answerId}-ex-${i}`}
                                          className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[11px] bg-black/40 rounded px-2 py-1"
                                        >
                                          <span
                                            className="font-semibold text-white"
                                            style={{ fontFamily: 'var(--font-jp)' }}
                                            lang="ja"
                                          >
                                            {ex.japanese}
                                          </span>
                                          <span className="font-mono text-[10px] text-[#7dd3fc]">
                                            ({ex.reading})
                                          </span>
                                          <span className="text-[#cbd5e1]">{ex.english}</span>
                                          {ex.contextNote && (
                                            <span className="text-[10px] text-[#8d98ad]">
                                              · {ex.contextNote}
                                            </span>
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          {geminiNuanceResult.comparisonNote && (
                            <div
                              data-testid="nuance-gemini-comparison"
                              className="rounded-lg bg-[#818cf8]/[0.08] border border-[#818cf8]/28 px-3 py-2 text-[11.5px] text-[#e0e7ff] leading-relaxed"
                            >
                              <span className="font-mono uppercase text-[9.5px] tracking-wider text-[#a5b4fc] mr-1.5">
                                How They Compare:
                              </span>
                              {geminiNuanceResult.comparisonNote}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {!forgeActive && (
                <>
                  {/* Betterment 2.0 #08: Clear, Color-Coded Kun'yomi vs On'yomi Breakdown */}
                  {currentNuanceGuide && (
                    <div
                      data-testid="mode1-onkun-clarity-panel"
                      className="space-y-2.5"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {/* Kun'yomi (Native Japanese) */}
                        <div
                          data-testid="mode1-kun-group"
                          className="rounded-[13px] bg-[#070b14] border border-[#38bdf8]/24 p-2.5 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.12em] text-[#7dd3fc]">
                              <span className="px-1.5 py-0.5 rounded bg-[#38bdf8]/15 border border-[#38bdf8]/35 text-[#bae6fd] font-[var(--font-jp)]">
                                訓読み
                              </span>
                              <span>Kun&apos;yomi · Native</span>
                            </span>
                            <span className="text-[9.5px] font-mono text-[#64748b]">
                              {currentNuanceGuide.kunReadings.length}
                            </span>
                          </div>
                          {currentNuanceGuide.kunReadings.length > 0 ? (
                            <div className="space-y-1.5">
                              {currentNuanceGuide.kunReadings.slice(0, 4).map((item) => {
                                const isTested =
                                  isHiraganaPrompt && targetMeanings.includes(item.reading);
                                const isMissed =
                                  isTested &&
                                  (resolved.evaluation.partialCredit || resolved.evaluation.lost) &&
                                  !lockedCorrectMulti.includes(item.reading);
                                const isLocked =
                                  isTested && !isMissed;
                                return (
                                  <div
                                    key={`kun-${item.reading}`}
                                    data-rare={item.isRareOrHyogai ? 'true' : 'false'}
                                    className={`rounded-[10px] px-2.5 py-1.5 border text-xs transition-colors ${
                                      isMissed
                                        ? 'bg-[#f59e0b]/10 border-[#f59e0b]/45'
                                        : isLocked
                                          ? 'bg-[#2ec486]/10 border-[#2ec486]/40'
                                          : item.isRareOrHyogai
                                            ? 'bg-white/[0.02] border-dashed border-white/[0.12] opacity-80'
                                            : 'bg-[#38bdf8]/[0.06] border-[#38bdf8]/22'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex flex-wrap items-baseline gap-1.5 min-w-0">
                                        <span
                                          className="font-[var(--font-jp)] text-sm font-semibold text-white"
                                          lang="ja"
                                        >
                                          {item.annotatedReading}
                                        </span>
                                        <span className="text-[10.5px] font-mono text-[#94a3b8]">
                                          {item.romaji}
                                        </span>
                                        <span
                                          className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded ${
                                            item.isRareOrHyogai
                                              ? 'bg-white/[0.06] text-[#94a3b8]'
                                              : 'bg-[#38bdf8]/15 text-[#7dd3fc]'
                                          }`}
                                        >
                                          {item.usageBadge}
                                        </span>
                                        {isMissed && (
                                          <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#f59e0b]/20 text-[#fde68a]">
                                            Missed
                                          </span>
                                        )}
                                        {isLocked && (
                                          <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#2ec486]/20 text-[#6ee7b7]">
                                            Tested
                                          </span>
                                        )}
                                      </div>
                                      {isJapaneseSpeechSupported() && !item.isRareOrHyogai && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            speakJapanese(item.reading, {
                                              voisonaPresetId: 'dictionary_crisp',
                                              speechKind: 'isolated_vocab',
                                            })
                                          }
                                          title={`Listen to ${item.reading}`}
                                          className="p-1 rounded hover:bg-white/10 text-[#7dd3fc] cursor-pointer shrink-0"
                                        >
                                          <Volume2 className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                    <div className="text-[11px] text-[#b4bfd2] mt-0.5 leading-snug">
                                      {item.meaningGloss}
                                    </div>
                                    {item.example && (
                                      <div className="text-[10.5px] text-[#89a0c4] mt-0.5 font-[var(--font-jp)]" lang="ja">
                                        {item.example.word} ({item.example.reading}) ·{' '}
                                        <span className="font-sans text-[#94a3b8]">
                                          {item.example.english}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <p className="text-[11px] text-[#7c869b] italic">
                              No everyday standalone kun&apos;yomi; learn through on&apos;yomi compounds.
                            </p>
                          )}
                        </div>

                        {/* On'yomi (Sino-Japanese Compounds) */}
                        <div
                          data-testid="mode1-on-group"
                          className="rounded-[13px] bg-[#0b0815] border border-[#a855f7]/24 p-2.5 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.12em] text-[#d8b4fe]">
                              <span className="px-1.5 py-0.5 rounded bg-[#a855f7]/16 border border-[#a855f7]/35 text-[#e9d5ff] font-[var(--font-jp)]">
                                音読み
                              </span>
                              <span>On&apos;yomi · Compounds</span>
                            </span>
                            <span className="text-[9.5px] font-mono text-[#64748b]">
                              {currentNuanceGuide.onReadings.length}
                            </span>
                          </div>
                          {currentNuanceGuide.onReadings.length > 0 ? (
                            <div className="space-y-1.5">
                              {currentNuanceGuide.onReadings.slice(0, 4).map((item) => {
                                const isTested =
                                  isHiraganaPrompt && targetMeanings.includes(item.reading);
                                const isMissed =
                                  isTested &&
                                  (resolved.evaluation.partialCredit || resolved.evaluation.lost) &&
                                  !lockedCorrectMulti.includes(item.reading);
                                const isLocked =
                                  isTested && !isMissed;
                                return (
                                  <div
                                    key={`on-${item.reading}`}
                                    className={`rounded-[10px] px-2.5 py-1.5 border text-xs transition-colors ${
                                      isMissed
                                        ? 'bg-[#f59e0b]/10 border-[#f59e0b]/45'
                                        : isLocked
                                          ? 'bg-[#2ec486]/10 border-[#2ec486]/40'
                                          : 'bg-[#a855f7]/[0.06] border-[#a855f7]/22'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex flex-wrap items-baseline gap-1.5 min-w-0">
                                        <span
                                          className="font-[var(--font-jp)] text-sm font-semibold text-white"
                                          lang="ja"
                                        >
                                          {item.annotatedReading}
                                        </span>
                                        <span className="text-[10.5px] font-mono text-[#94a3b8]">
                                          {item.romaji}
                                        </span>
                                        <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#a855f7]/16 text-[#d8b4fe]">
                                          {item.usageBadge}
                                        </span>
                                        {isMissed && (
                                          <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#f59e0b]/20 text-[#fde68a]">
                                            Missed
                                          </span>
                                        )}
                                        {isLocked && (
                                          <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#2ec486]/20 text-[#6ee7b7]">
                                            Tested
                                          </span>
                                        )}
                                      </div>
                                      {isJapaneseSpeechSupported() && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            speakJapanese(item.reading, {
                                              voisonaPresetId: 'dictionary_crisp',
                                              speechKind: 'isolated_vocab',
                                            })
                                          }
                                          title={`Listen to ${item.reading}`}
                                          className="p-1 rounded hover:bg-white/10 text-[#d8b4fe] cursor-pointer shrink-0"
                                        >
                                          <Volume2 className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                    <div className="text-[11px] text-[#b4bfd2] mt-0.5 leading-snug">
                                      {item.meaningGloss}
                                    </div>
                                    {item.example && (
                                      <div className="text-[10.5px] text-[#c4b5fd] mt-0.5 font-[var(--font-jp)]" lang="ja">
                                        {item.example.word} ({item.example.reading}) ·{' '}
                                        <span className="font-sans text-[#94a3b8]">
                                          {item.example.english}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <p className="text-[11px] text-[#7c869b] italic">
                              Uses native kun&apos;yomi readings rather than Sino-Japanese on&apos;yomi.
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  <div
                    data-testid="mode1-reading-matched-examples"
                    className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                  >
                    {buildReadingMatchedExamples({
                      kanji: currentKanji,
                      missedTargets: isHiraganaPrompt
                        ? targetMeanings.filter((t) => !lockedCorrectMulti.includes(t) && (resolved.evaluation.partialCredit || resolved.evaluation.lost))
                        : undefined,
                      lockedTargets: isHiraganaPrompt ? lockedCorrectMulti : undefined,
                      save: {
                        fieldArchive,
                        living,
                      },
                      maxCount: 4,
                    }).map((ex, eIdx) => (
                      <div
                        key={`${ex.word}-${eIdx}`}
                        className={`relative min-w-0 rounded-[12px] bg-[#07070b] border px-3 py-2 text-xs ${
                          ex.source === 'missed'
                            ? 'border-[#f59e0b]/45'
                            : ex.source === 'locked'
                              ? 'border-[#34d399]/35'
                              : 'border-white/[0.08]'
                        }`}
                      >
                        <GlowingEffect targetId="mode1-example-word" targetLabel="Mode 1 · Example Word" />
                        <div className="flex items-center justify-between gap-2 mb-0.5">
                          <span
                            className={`text-[9.5px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded ${
                              ex.source === 'missed'
                                ? 'bg-[#f59e0b]/20 text-[#fde68a]'
                                : ex.source === 'locked'
                                  ? 'bg-[#34d399]/18 text-[#6ee7b7]'
                                  : 'bg-white/[0.06] text-[#9aa5ba]'
                            }`}
                          >
                            {ex.tagLabel}
                          </span>
                          {ex.targetPronunciation && (
                            <span className="text-[10px] font-mono text-[#7dd3fc]" lang="ja">
                              「{ex.targetPronunciation}」
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                          <span className="inline-flex items-center gap-1.5 text-sm font-[var(--font-jp)] font-semibold text-white" lang="ja">
                            <InteractiveLexiconToken
                              surface={ex.word}
                              reading={ex.reading}
                              save={{
                                version: 1,
                                progress: progressMap,
                                sessions: [],
                                totalSessionsCompleted: 0,
                                lastPlayedStage: stage,
                                totalXp: 0,
                                dailyStreak,
                                lastActiveDate: '',
                                discoveredWordIds: [],
                                roundCounter,
                              }}
                              className="inline-flex items-center gap-1.5 rounded px-1 -mx-1 hover:bg-[#38bdf8]/15 transition-colors cursor-pointer text-white"
                            >
                              <span>{ex.word}</span>
                              {isJapaneseSpeechSupported() && (
                                <Volume2 className="w-3 h-3 text-[#7dd3fc]/80" />
                              )}
                            </InteractiveLexiconToken>
                          </span>
                          <span className="text-[11px] text-[#9bb0d4] font-[var(--font-jp)] break-all" lang="ja">
                            {ex.reading}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#8d98ad] mt-0.5 break-words">{ex.english}</div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {showWritingPad && (
                <div className="pt-3 border-t border-white/[0.07] flex justify-center">
                  <StrokePracticePad
                    kanjiChar={currentKanji.char}
                    targetStrokes={currentKanji.strokes}
                    showAuraHalo={(currentAura2?.tiers.sumi ?? 0) > 0}
                    auraAccentHex={
                      currentAura2?.dominantAuraId
                        ? CONDENSED_ESSENCES[currentAura2.dominantAuraId].primaryHex
                        : '#e63946'
                    }
                    auraSecondaryHex={
                      currentAura2?.dominantAuraId
                        ? CONDENSED_ESSENCES[currentAura2.dominantAuraId].secondaryHex
                        : '#f5efe6'
                    }
                    auraTier={currentAura2 ? getMaxTier(currentAura2.tiers) : 0}
                    onComplete={(summary) => {
                      onRecordWritingOutcome?.({
                        char: summary.kanjiChar,
                        avgAccuracy: summary.avgAccuracy,
                        mistakes: summary.mistakes,
                        strictness: summary.strictness,
                        xpEarned: Math.max(12, Math.round(14 + summary.strokeCount * 0.8)),
                        isClean: summary.mistakes === 0 && summary.avgAccuracy >= 76,
                        sessionKind: 'practice_drill',
                      });
                    }}
                    compact
                  />
                </div>
              )}

              {/* Interactive Post-Card Ask-AI.RI (Gemini Deep Q&A with Full Live Round Context & Save Favorite!) */}
              <div className="pt-1">
                <AiriPostCardAsk
                  kanji={currentKanji}
                  progress={currentProgress}
                  mode2WordMemory={mode2WordMemory}
                  pointEconomy={buildPointContext()}
                  savedNotes={savedAiriNotes}
                  onToggleSaveNote={onToggleSaveNote}
                  compact
                  roundSummary={{
                    mode: isSurvivalMode ? 'Mode 1 Iron Crucible Survival' : 'Mode 1 Kanji Forge',
                    outcomeLabel: resolved.evaluation.label,
                    wrongChoices,
                    hintsUsed: hintsRevealed,
                    survivalMode: isSurvivalMode,
                    livesLeft: isSurvivalMode ? survivalLives : undefined,
                  }}
                />
              </div>
            </div>
          )}

          {/* ALL BOUGHT TACTICAL HINTS — Directly below Kanji Card during play, and cleanly below the Result Card once resolved! */}
          <AiriBoughtHintsTray
            entries={boughtHints}
            deepGeminiLoading={deepGeminiLoading}
            deepModelLabel={`${formatAiriModelLabel(airiEngineMeta.activeModel || airiEngineMeta.primaryModel)}${
              airiEngineMeta.thinkingLevel && airiEngineMeta.thinkingLevel !== 'NONE'
                ? ` · ${airiEngineMeta.thinkingLevel}`
                : ''
            }`}
            onCancelDeepGemini={() => {
              playSound('uiClick');
              cancelInFlightGeminiHint({ refundIfPending: true, reasonLabel: 'Cancelled' });
            }}
            kanjiChar={currentKanji.char}
            kanjiMeaning={currentKanji.meaning}
            savedNotes={savedAiriNotes}
            onToggleSaveNote={onToggleSaveNote}
            onRecallEntry={(entry) => {
              if (!entry.speech) return;
              playSound('uiClick');
              commitOfflineSpeech(entry.speech, undefined, { preserveDeepThinking: true });
            }}
          />
        </div>

        {/* Right: Scaled Choices + Live AI.RI Companion + Golden Forge */}
        <div className="lg:col-span-7 min-w-0 flex flex-col gap-3">
          <div
            className={`relative squircle-panel p-4 sm:p-5 ${
              isSelectAll && !resolved ? 'border-[#f5d076]/40' : ''
            }`}
          >
            <GlowingEffect targetId="mode1-choices-panel" targetLabel="Mode 1 · Choices Panel" />
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
              <div>
                {isActiveRecallRound ? (
                  <>
                    <div
                      data-testid="active-recall-header-badge"
                      className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#f5d076] mb-0.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {question?.activeRecallTarget?.openRecallMode
                          ? 'Typing Bar 2.0 · Open Japanese Recall'
                          : 'Active Recall · Independent Typing'}
                      </span>
                    </div>
                    <h2 className="font-[var(--font-display)] text-base sm:text-lg font-medium text-white">
                      {question?.activeRecallTarget?.openRecallMode
                        ? `Type any valid Japanese reading or word for 「${currentKanji.char}」`
                        : question?.activeRecallTarget?.kind === 'word'
                          ? `Type the Japanese word using 「${currentKanji.char}」 from memory`
                          : `Type the Japanese reading of 「${currentKanji.char}」 from memory`}
                    </h2>
                  </>
                ) : isSelectAll ? (
                  <>
                    <div
                      data-testid="select-all-badge"
                      className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#f5d076] mb-0.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {isHiraganaPrompt
                          ? 'Select-All Japanese Readings & Words'
                        : 'Select-All Meanings'}
                      </span>
                    </div>
                    <h2 className="font-[var(--font-display)] text-base sm:text-lg font-medium text-white">
                      {isHiraganaPrompt
                        ? `Find all ${targetMeanings.length} Japanese readings / words of 「${currentKanji.char}」 (one choice at a time)`
                        : `Find all ${targetMeanings.length} valid meanings of 「${currentKanji.char}」 (one choice at a time)`}
                    </h2>
                  </>
                ) : (
                  <h2 className="font-[var(--font-display)] text-base sm:text-lg font-medium text-[#e8ecf2]">
                    {isHiraganaPrompt
                      ? `Select the Japanese hiragana reading of 「${currentKanji.char}」`
                      : 'Select a valid meaning of this Kanji'}
                  </h2>
                )}
              </div>

              {isSelectAll && (
                <span
                  data-testid="multi-meaning-progress"
                  className="text-xs font-mono tabular-nums text-[#8d98ad] shrink-0"
                >
                  {resolved
                    ? `${resolved.evaluation.partialCredit ? resolved.evaluation.matchedCount ?? lockedCorrectMulti.length : resolved.evaluation.lost ? 0 : targetMeanings.length}/${targetMeanings.length} matched`
                    : `${lockedCorrectMulti.length}/${targetMeanings.length} found`}
                </span>
              )}
            </div>

            {/* Point 06: Discovery · Learn First prompt banner on unfamiliar/weak kanji */}
            {!resolved &&
              config.difficulty === 'discovery' &&
              !studyFirstOpen &&
              !studiedInSessionChars.includes(currentKanji.char) &&
              (!currentProgress ||
                currentProgress.seenCount <= 1 ||
                currentDiag.status === 'failing' ||
                currentDiag.status === 'shaky') && (
                <div
                  data-testid="mode1-discovery-banner"
                  className="mb-3.5 rounded-[13px] border border-[#67e8f9]/40 bg-[#081620]/90 px-3.5 py-3 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0 flex-1">
                    <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-[#67e8f9]">
                      <BookOpen className="w-3 h-3" />
                      <span>Discovery · Unfamiliar Kanji (0 ◆ Miss Penalty)</span>
                    </div>
                    <p className="text-xs text-[#cbd5e1]">
                      Haven&apos;t met 「{currentKanji.char}」 yet? Preview its core meaning &amp; reading first, then re-test it cleanly in 3 cards.
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="mode1-discovery-study-first-btn"
                    onClick={() => {
                      playSound('uiClick');
                      setStudyFirstOpen(true);
                    }}
                    className="px-3.5 py-2 rounded-[9px] text-xs font-bold bg-[#67e8f9] text-[#04141c] hover:brightness-110 cursor-pointer shrink-0"
                  >
                    Learn First &amp; Re-Queue
                  </button>
                </div>
              )}

            {question?.variant === 'active-recall' && question.activeRecallTarget && resolved ? (
              <div
                data-testid="active-recall-resolved-summary"
                className="rounded-[16px] bg-[#0a0c13] border border-[#f5d076]/30 p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-[0.12em] text-[#f5d076]">
                  <span>
                    {question.activeRecallTarget.openRecallMode
                      ? 'Open Japanese Recall'
                      : question.activeRecallTarget.kind === 'word'
                        ? 'Tested Word'
                        : question.activeRecallTarget.readingKind === 'on'
                          ? "Tested On'yomi"
                          : "Tested Kun'yomi"}
                  </span>
                  <div className="flex items-center gap-2">
                    {openRecallOutcomeNote?.bonusAwarded && (
                      <span
                        data-testid="open-recall-bonus-earned-badge"
                        className="px-2 py-0.5 rounded-full bg-[#f5d076]/20 border border-[#f5d076]/45 text-[#fde68a] font-semibold"
                      >
                        Diversity Bonus +{openRecallOutcomeNote.bonusPoints} pts
                      </span>
                    )}
                    <span className="text-[#94a3b8]">
                      Typing Par {(activeParMs / 1000).toFixed(1)}s
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span
                    className="text-xl font-semibold text-white"
                    style={{ fontFamily: 'var(--font-jp)' }}
                  >
                    {openRecallOutcomeNote?.resolvedForm ??
                      lockedCorrectMulti[0] ??
                      question.activeRecallTarget.expectedCanonical}
                  </span>
                  {question.activeRecallTarget.exampleWord && !question.activeRecallTarget.openRecallMode && (
                    <span
                      className="text-sm text-[#cbd5e1]"
                      style={{ fontFamily: 'var(--font-jp)' }}
                      lang="ja"
                    >
                      ({question.activeRecallTarget.exampleWord}
                      {question.activeRecallTarget.exampleReading
                        ? ` · ${question.activeRecallTarget.exampleReading}`
                        : ''}
                      )
                    </span>
                  )}
                  <span className="text-xs text-[#94a3b8]">
                    {openRecallOutcomeNote?.resolvedGloss ?? question.activeRecallTarget.meaningGloss}
                  </span>
                </div>
                {openRecallOutcomeNote?.coachingTip && (
                  <p className="text-xs text-[#fde68a]/90 leading-snug">
                    {openRecallOutcomeNote.coachingTip}
                  </p>
                )}
              </div>
            ) : question?.variant === 'active-recall' && question.activeRecallTarget && !resolved ? (
              <GoldenTypingBar
                mode="active_recall"
                kanji={currentKanji}
                progress={currentProgress}
                dailyStreak={Math.max(1, dailyStreak)}
                activeRecallTarget={question.activeRecallTarget}
                onActiveRecallComplete={(outcome) => {
                  const lockedTypingWeight =
                    lockedSessionStakes?.roundWeights?.[index] ??
                    resolveMode1RoundEvidenceWeight({
                      difficulty: config.difficulty,
                      choiceCount: effectiveChoiceCount,
                      isSurvivalMode,
                      answerTrack: config.answerTrack,
                      format: 'active_recall',
                    });
                  const isClean =
                    outcome.clean &&
                    !outcome.gaveUp &&
                    !outcome.hadTypoBeforeSuccess &&
                    outcome.wrongAttempts === 0;
                  const resolvedForm =
                    outcome.evalResult?.resolvedForm ??
                    outcome.evalResult?.matchedForm ??
                    question.activeRecallTarget!.expectedCanonical;
                  const bonusAwarded = Boolean(isClean && outcome.evalResult?.bonusAwarded);
                  const bonusPts = bonusAwarded ? (outcome.evalResult?.bonusPoints ?? 20) : 0;
                  setOpenRecallOutcomeNote(
                    outcome.clean
                      ? {
                          resolvedTargetId: outcome.evalResult?.resolvedTargetId,
                          resolvedForm,
                          resolvedKind: outcome.evalResult?.resolvedKind,
                          resolvedGloss: outcome.evalResult?.resolvedGloss,
                          bonusAwarded,
                          bonusPoints: bonusPts,
                          coachingTip: outcome.evalResult?.coachingTip,
                        }
                      : null
                  );
                  onActiveRecallOutcome?.({
                    target: question.activeRecallTarget!,
                    clean: outcome.clean,
                    gaveUp: outcome.gaveUp,
                    hadTypoBeforeSuccess: outcome.hadTypoBeforeSuccess,
                    wrongAttempts: outcome.wrongAttempts,
                    elapsedMs: outcome.elapsedMs,
                    difficulty: config.difficulty,
                    isSurvivalMode,
                    evidenceWeight: lockedTypingWeight,
                    resolvedTargetId: outcome.evalResult?.resolvedTargetId,
                    resolvedForm,
                    resolvedKind: outcome.evalResult?.resolvedKind,
                    bonusAwarded,
                    attemptId: question.attemptId,
                  });
                  const parTarget = computeTypingParMs(question.activeRecallTarget!);
                  setLockedCorrectMulti(outcome.clean ? [resolvedForm] : []);
                  finalizeQuestion({
                    wrongAttempts: outcome.wrongAttempts,
                    hintsUsed: outcome.hadTypoBeforeSuccess ? 1 : 0,
                    idontKnow: outcome.gaveUp,
                    lost: !outcome.clean || outcome.gaveUp,
                    gaveUp: outcome.gaveUp,
                    partialMatchedMeanings: outcome.clean ? [resolvedForm] : [],
                    elapsedMsOverride: outcome.elapsedMs,
                    parMsOverride: parTarget,
                    diversityBonusPoints: bonusPts,
                  });
                  if (isClean && outcome.elapsedMs <= parTarget) {
                    playSound('perfect');
                  }
                }}
              />
            ) : (
            <div
              className={`grid grid-cols-1 ${
                choices.length >= 16 ? 'sm:grid-cols-2 xl:grid-cols-3' : 'sm:grid-cols-2'
              } gap-2.5`}
              role="group"
              aria-label={isSelectAll ? 'Select all matching meanings' : 'Meaning choices'}
            >
              {choices.map((choice) => {
                const isWrong = wrongChoices.includes(choice);
                const isAiriRuledOut = !isWrong && airiEliminatedChoices.includes(choice);
                const isTarget = targetMeanings.includes(choice);
                const isLockedRight = lockedCorrectMulti.includes(choice);
                const wasMissedTarget =
                  Boolean(resolved) &&
                  isTarget &&
                  isSelectAll &&
                  (resolved?.evaluation.partialCredit || resolved?.evaluation.lost) &&
                  !isLockedRight;
                const showAsCorrect =
                  isLockedRight || (Boolean(resolved) && isTarget && !wasMissedTarget);
                const isShaking = lastWrongShake === choice;

                let stateClasses = '';
                if (showAsCorrect) {
                  stateClasses = 'bg-[#2ec486]/15 border-[#2ec486]/55 text-[#8ff2c6]';
                } else if (wasMissedTarget) {
                  stateClasses =
                    'bg-[#f59e0b]/12 border-[#f59e0b]/55 border-dashed text-[#fde68a]';
                } else if (isWrong) {
                  stateClasses = 'bg-[#f06464]/10 border-[#f06464]/35 text-[#e49696] opacity-65';
                } else if (isAiriRuledOut) {
                  stateClasses =
                    'bg-[#080b12] border-[#38bdf8]/20 border-dashed text-[#64748b] line-through opacity-45';
                } else if (resolved) {
                  stateClasses = 'bg-[#07070b] border-white/[0.06] text-[#6d7688] opacity-55';
                }

                const isDisabled = Boolean(resolved) || isWrong || isAiriRuledOut || isLockedRight;
                const enableFlame = !isDisabled && !showAsCorrect;

                return (
                  <FlameInteractiveTile
                    key={choice}
                    flameEnabled={enableFlame}
                    pill
                    track2D={false}
                    data-sfx="custom"
                    targetId="mode1-choice-btn"
                    targetLabel="Mode 1 · Meaning Button"
                    disabled={isDisabled}
                    aria-pressed={isSelectAll ? isLockedRight : undefined}
                    data-choice-target={isTarget ? 'true' : 'false'}
                    data-airi-ruled-out={isAiriRuledOut ? 'true' : undefined}
                    onClick={() => handleSelectChoice(choice)}
                    style={{ minHeight: `${scaledTileMinHeight}px` }}
                    className={`w-full min-w-0 px-3.5 py-2.5 border text-center cursor-pointer disabled:cursor-default ${stateClasses} ${
                      isShaking ? 'animate-shake' : ''
                    }`}
                  >
                    <div className="flex flex-col items-center justify-center min-w-0">
                      <div className="flex items-center justify-center gap-1.5">
                        <span
                          lang={isHiraganaPrompt ? 'ja' : undefined}
                          style={{
                            fontSize: isHiraganaPrompt
                              ? `${(18 * answerScale).toFixed(1)}px`
                              : `${(13 * answerScale).toFixed(1)}px`,
                          }}
                          className={
                            isHiraganaPrompt
                              ? 'font-[var(--font-jp)] font-medium tracking-wide leading-snug break-words'
                              : 'font-semibold uppercase tracking-wide leading-snug break-words'
                          }
                        >
                          {choice}
                        </span>
                        {isHiraganaPrompt &&
                          hiraganaChoiceMeta?.[choice] &&
                          (config.showKanaKindTags || showAsCorrect || wasMissedTarget || Boolean(resolved)) && (
                            <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-white/[0.08] text-[#cbd5e1] shrink-0">
                              {hiraganaChoiceMeta[choice].kind === 'word'
                                ? hiraganaChoiceMeta[choice].nativeWord &&
                                  (showAsCorrect || wasMissedTarget || Boolean(resolved))
                                  ? hiraganaChoiceMeta[choice].nativeWord
                                  : '語'
                                : hiraganaChoiceMeta[choice].kind}
                            </span>
                          )}
                      </div>
                      {isHiraganaPrompt &&
                        hiraganaChoiceMeta?.[choice]?.meaningGloss &&
                        (showAsCorrect || wasMissedTarget) && (
                          <span className="text-[10.5px] font-normal text-[#cbd5e1]/90 leading-tight mt-0.5 truncate max-w-full">
                            {hiraganaChoiceMeta[choice].meaningGloss}
                          </span>
                        )}
                    </div>

                    {showAsCorrect && (
                      <CheckCircle2 className="w-4 h-4 text-[#68e6b0] shrink-0" aria-label="Correct" />
                    )}
                    {wasMissedTarget && (
                      <span className="text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#f59e0b]/20 text-[#fcd34d] shrink-0">
                        Missed
                      </span>
                    )}
                    {isWrong && (
                      <XCircle className="w-4 h-4 text-[#f06464] shrink-0" aria-label="Incorrect" />
                    )}
                    {isAiriRuledOut && !resolved && (
                      <span className="text-[9px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#38bdf8]/10 text-[#7dd3fc]/70 no-underline shrink-0">
                        AI.RI ✕
                      </span>
                    )}
                  </FlameInteractiveTile>
                );
              })}
            </div>
            )}

            {/* Live Single-Choice Status Strip for Multi-Meaning Rounds (Zero Multi-Select!) */}
            {isSelectAll && !resolved && (
              <div
                data-testid="multi-meaning-single-flow-note"
                className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#a5b0c4]"
              >
                <span>
                  {lockedCorrectMulti.length > 0
                    ? `${lockedCorrectMulti.length} of ${targetMeanings.length} locked. Pick the remaining ${targetMeanings.length - lockedCorrectMulti.length}, one click at a time.`
                    : isHiraganaPrompt
                      ? `Click 1 hiragana reading or word at a time. Each valid match locks and reveals its meaning immediately.`
                      : `Click 1 meaning at a time. Each valid answer locks immediately and AI.RI reacts to every choice.`}
                </span>
              </div>
            )}

            {/* Instant Zero-Scroll Verdict Bar right inside the Choices Panel (primary Next Kanji button lives on the left beneath the kanji card) */}
            {resolved && (
              <div
                data-testid="mode1-inline-next-bar"
                className="mt-4 pt-4 border-t border-white/[0.09] flex flex-wrap items-center justify-between gap-3 animate-pop"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm min-w-0">
                  <span
                    className={`font-[var(--font-display)] font-bold ${
                      resolved.evaluation.lost
                        ? 'text-[#fb7185]'
                        : resolved.evaluation.partialCredit
                          ? 'text-[#fbbf24]'
                          : resolved.evaluation.tier === 'perfect'
                            ? 'text-[#68e6b0]'
                            : 'text-[#e5b355]'
                    }`}
                  >
                    {resolved.evaluation.label}
                  </span>
                  <span aria-hidden="true" className="text-[#6d7688]">·</span>
                  <span className="font-mono tabular-nums font-semibold text-[#9ad8ff]">
                    {resolved.evaluation.totalScore} pts
                  </span>
                </div>
              </div>
            )}

            {/* Psychometric Pretesting Assist Bar (Hidden on Active Recall typing since GoldenTypingBar owns Check / I don't know) */}
            {!resolved && !isActiveRecallRound && (
              <div className="mt-4 pt-4 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-2.5">
                {giveUpUnlocked ? (
                  <button
                    type="button"
                    data-testid="mode1-idk-btn"
                    data-sfx="custom"
                    onClick={handleIDontKnowClick}
                    className={`relative squircle-btn inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium border whitespace-nowrap cursor-pointer ${
                      isSelectAll && lockedCorrectMulti.length > 0
                        ? 'bg-[#f59e0b]/12 hover:bg-[#f59e0b]/20 border-[#f59e0b]/35 text-[#fde68a]'
                        : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/12 text-[#e4eaf5]'
                    }`}
                  >
                    <GlowingEffect targetId="mode1-idk-btn" targetLabel="Mode 1 · I Don't Know" />
                    <HelpCircle
                      className={`w-4 h-4 ${
                        isSelectAll && lockedCorrectMulti.length > 0
                          ? 'text-[#fbbf24]'
                          : 'text-[#fb7185]'
                      }`}
                    />
                    {isSelectAll && lockedCorrectMulti.length > 0
                      ? `Finish Partial (${lockedCorrectMulti.length}/${targetMeanings.length})`
                      : isSurvivalMode
                        ? "I Don't Know (-2 ♥)"
                        : "I Don't Know (0 pts)"}
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[#8d98ad]">
                    <ShieldAlert className="w-3.5 h-3.5 text-[#38bdf8]" />
                    <span>Make 1 retrieval attempt to unlock Give Up</span>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  {effectiveHintsAllowed ? (
                    <span className="inline-flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-full text-[11px] font-mono bg-[#38bdf8]/10 border border-[#38bdf8]/35 text-[#bae6fd]">
                      <LumenIcon variant="inline" size={16} phaseOffset={4.2} />
                      <span>
                        <LumenCounter value={insightPoints} className="font-bold text-[#e0f2fe]" /> {LUMEN_CURRENCY_NAME} ready in AI.RI Shop ↓
                      </span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-mono border border-[#fb7185]/35 bg-[#fb7185]/10 text-[#fda4af]">
                      <Lock className="w-3 h-3" />
                      Hard Mode · Shop Locked
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* INTERACTIVE PEDAGOGY PANEL 1: STUDY FIRST & RE-QUEUE (+4 ◆) */}
            {studyFirstOpen && !resolved && (
              <div
                data-testid="mode1-study-first-panel"
                className="mt-4 p-4 rounded-[16px] bg-[#07111a] border border-[#34d399]/45 space-y-3 animate-pop"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#6ee7b7] font-bold">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      Study First · Lagged Retrieval
                      {config.difficulty !== 'discovery' && studiedInSessionChars.length === 0
                        ? ` (+1 ${LUMEN_CURRENCY_NAME})`
                        : ' (No Penalty)'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStudyFirstOpen(false)}
                    className="text-[11px] font-mono text-[#8f99ad] hover:text-white cursor-pointer"
                  >
                    Back to Guessing ✕
                  </button>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="text-[#cbd5e1]">
                    Meanings:{' '}
                    <span className="text-white font-semibold capitalize">
                      {currentKanji.allMeanings.join(', ')}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[#9aa5ba]">Readings:</span>
                    {currentFacet?.canonicalReadings.map((r) => (
                      <button
                        key={`${r.kind}-${r.hiragana}`}
                        type="button"
                        onClick={() => speakJapanese(r.hiragana)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-[#e2e8f0] font-[var(--font-jp)] cursor-pointer"
                        lang="ja"
                      >
                        <span>{r.annotatedReading ?? r.hiragana}</span>
                        <span className="text-[9px] font-mono uppercase text-[#7dd3fc]">{r.kind}</span>
                        {isJapaneseSpeechSupported() && <Volume2 className="w-2.5 h-2.5 text-[#7dd3fc]" />}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {currentKanji.examples.map((ex, eIdx) => (
                    <div
                      key={eIdx}
                      className="rounded-[10px] bg-black/40 border border-white/[0.08] px-3 py-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-[var(--font-jp)] text-sm font-semibold text-white" lang="ja">
                          {ex.word}
                        </span>
                        <button
                          type="button"
                          onClick={() => speakJapanese(ex.reading)}
                          className="inline-flex items-center gap-1 font-[var(--font-jp)] text-[11px] text-[#7dd3fc] hover:text-white cursor-pointer"
                          lang="ja"
                        >
                          <span>{ex.reading}</span>
                          {isJapaneseSpeechSupported() && <Volume2 className="w-3 h-3" />}
                        </button>
                      </div>
                      <div className="text-[11px] text-[#9aa5ba] mt-0.5">{ex.english}</div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-[#9aa5ba]">
                    No penalty or lapse logged — 「{currentKanji.char}」 returns in 3 cards to prove real recall.
                  </span>
                  <button
                    type="button"
                    data-testid="mode1-confirm-study-first"
                    data-sfx="custom"
                    onClick={handleCompleteStudyFirstAndRequeue}
                    className="squircle-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#34d399] text-[#052e16] hover:brightness-110 whitespace-nowrap cursor-pointer"
                  >
                    <span>
                      Got It · Re-Queue in 3 Cards
                      {config.difficulty !== 'discovery' && studiedInSessionChars.length === 0 ? ' (+1 ◆)' : ''}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* INTERACTIVE PEDAGOGY PANEL 2: KINESTHETIC TRACE-TO-RECHARGE (+4 ◆ / +5 ◆ FULL TRACE) */}
            {traceChargeOpen && !resolved && (() => {
              const liveTotal = Math.max(1, traceProgress.totalStrokes || currentKanji.strokes);
              const tracePlan = computeLumenTraceTarget(liveTotal);
              const pct = Math.min(100, Math.round((traceProgress.strokeCount / tracePlan.totalStrokes) * 100));
              const earlyClaimReady =
                !traceChargedOnCard &&
                tracePlan.earlyClaimStrokes !== null &&
                traceProgress.strokeCount >= tracePlan.earlyClaimStrokes;
              return (
                <div
                  data-testid="mode1-trace-charge-panel"
                  className="mt-4 p-4 rounded-[16px] bg-[#120f08] border border-[#f5d076]/45 space-y-3 animate-pop"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        data-testid="mode1-trace-charge-heading"
                        className="text-xs font-mono font-bold text-[#fde68a]"
                      >
                        ✎ Trace 「{currentKanji.char}」 ({traceProgress.strokeCount}/{tracePlan.totalStrokes} strokes) → +{tracePlan.fullRewardLumen} {LUMEN_CURRENCY_NAME}
                      </span>
                      {earlyClaimReady && (
                        <button
                          type="button"
                          data-testid="mode1-trace-early-claim"
                          onClick={() =>
                            awardTraceChargeLumen(
                              tracePlan.earlyRewardLumen,
                              'Trace Charge',
                              false
                            )
                          }
                          className="px-2.5 py-1 rounded-full text-[10.5px] font-mono font-bold bg-[#f5d076] text-[#1a1304] hover:brightness-110 transition-all cursor-pointer animate-pop"
                        >
                          Claim +{tracePlan.earlyRewardLumen} ◆ Now (or finish for +{tracePlan.fullRewardLumen} ◆)
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (traceAutoCloseTimerRef.current !== null) {
                          window.clearTimeout(traceAutoCloseTimerRef.current);
                          traceAutoCloseTimerRef.current = null;
                        }
                        setTraceChargeOpen(false);
                      }}
                      className="text-[11px] font-mono text-[#a89a7a] hover:text-white cursor-pointer"
                    >
                      Close ✕
                    </button>
                  </div>

                  {/* Live Stroke Progress Bar */}
                  <div className="space-y-1">
                    <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                      <div
                        data-testid="mode1-trace-progress-bar"
                        className="h-full rounded-full transition-all duration-200"
                        style={{
                          width: `${traceChargedOnCard ? 100 : pct}%`,
                          background: traceChargedOnCard
                            ? 'linear-gradient(90deg, #34d399, #6ee7b7)'
                            : 'linear-gradient(90deg, #f59e0b, #fde68a)',
                        }}
                      />
                    </div>
                    {tracePlan.earlyClaimStrokes !== null && !traceChargedOnCard && !earlyClaimReady && (
                      <div className="text-[10.5px] font-mono text-[#c4b48e]">
                        Hit {tracePlan.earlyClaimStrokes} strokes to unlock early +{tracePlan.earlyRewardLumen} ◆ claim, or complete all {tracePlan.totalStrokes} strokes for +{tracePlan.fullRewardLumen} ◆.
                      </div>
                    )}
                  </div>

                  {traceRewardBanner && (
                    <div
                      data-testid="mode1-trace-reward-banner"
                      className="rounded-[12px] px-3.5 py-2.5 bg-[#052e16]/85 border border-[#34d399]/55 flex flex-wrap items-center justify-between gap-2 text-xs animate-pop"
                    >
                      <span className="inline-flex items-center gap-1.5 font-bold text-[#6ee7b7]">
                        <span>✓ +{traceRewardBanner.amount}</span>
                        <LumenIcon variant="reward" size={15} phaseOffset={3.1} />
                        <span>{LUMEN_CURRENCY_NAME} Recharged ({traceRewardBanner.label})</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (traceAutoCloseTimerRef.current !== null) {
                            window.clearTimeout(traceAutoCloseTimerRef.current);
                            traceAutoCloseTimerRef.current = null;
                          }
                          setTraceChargeOpen(false);
                        }}
                        className="px-2.5 py-1 rounded-[8px] bg-[#34d399]/20 hover:bg-[#34d399]/30 border border-[#34d399]/45 text-[#d1fae5] font-mono text-[11px] font-semibold cursor-pointer"
                      >
                        Back to Board
                      </button>
                    </div>
                  )}

                  <div className="flex justify-center">
                    <StrokePracticePad
                      kanjiChar={currentKanji.char}
                      targetStrokes={currentKanji.strokes}
                      disabled={traceChargedOnCard}
                      showAuraHalo={(currentAura2?.tiers.sumi ?? 0) > 0}
                      auraAccentHex={
                        currentAura2?.dominantAuraId
                          ? CONDENSED_ESSENCES[currentAura2.dominantAuraId].primaryHex
                          : '#f5d076'
                      }
                      auraSecondaryHex={
                        currentAura2?.dominantAuraId
                          ? CONDENSED_ESSENCES[currentAura2.dominantAuraId].secondaryHex
                          : '#f5efe6'
                      }
                      auraTier={currentAura2 ? getMaxTier(currentAura2.tiers) : 0}
                      onStrokeStatsChange={handleTraceSparkStrokeChange}
                      onComplete={(summary) => {
                        const target = computeLumenTraceTarget(summary.strokeCount);
                        if (!traceChargedOnCardRef.current) {
                          awardTraceChargeLumen(
                            target.fullRewardLumen,
                            target.fullRewardLumen > 4 ? 'Full Trace Bonus' : 'Trace Charge',
                            true
                          );
                        }
                        onRecordWritingOutcome?.({
                          char: summary.kanjiChar,
                          avgAccuracy: summary.avgAccuracy,
                          mistakes: summary.mistakes,
                          strictness: summary.strictness,
                          xpEarned: 16,
                          isClean: summary.mistakes === 0 && summary.avgAccuracy >= 76,
                          sessionKind: 'practice_drill',
                        });
                      }}
                      compact
                    />
                  </div>
                </div>
              );
            })()}

            {/* Betterment 2.0 #11: Polished Skip / I Don't Know Confirmation Drawer */}
            {showIDontKnowPrompt && !resolved && (
              <div
                role="dialog"
                aria-label="Confirm reveal or return to round"
                data-testid="mode1-idk-confirm-panel"
                className={`mt-4 rounded-[18px] bg-gradient-to-b from-[#0d1018] to-[#08090e] border shadow-xl shadow-black/50 p-4 sm:p-5 space-y-3.5 animate-pop ${
                  isSelectAll && lockedCorrectMulti.length > 0
                    ? 'border-[#f59e0b]/45'
                    : 'border-[#fb7185]/40'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center justify-center w-6 h-6 rounded-full border ${
                        isSelectAll && lockedCorrectMulti.length > 0
                          ? 'bg-[#f59e0b]/15 border-[#f59e0b]/40 text-[#fbbf24]'
                          : 'bg-[#f43f5e]/15 border-[#fb7185]/40 text-[#fda4af]'
                      }`}
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-xs font-mono uppercase tracking-[0.14em] text-white font-semibold">
                      {isSelectAll && lockedCorrectMulti.length > 0
                        ? 'Confirm Partial Credit'
                        : 'Confirm Skip & Reveal'}
                    </span>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono border ${
                      isSelectAll && lockedCorrectMulti.length > 0
                        ? 'bg-[#f59e0b]/12 border-[#f59e0b]/35 text-[#fde68a]'
                        : 'bg-[#f43f5e]/12 border-[#fb7185]/35 text-[#fda4af]'
                    }`}
                  >
                    {isSelectAll && lockedCorrectMulti.length > 0
                      ? `${lockedCorrectMulti.length}/${targetMeanings.length} Locked · Partial Credit`
                      : 'Logs as Loss · 0 pts'}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-[#d4dce8] leading-relaxed">
                  {isSelectAll && lockedCorrectMulti.length > 0
                    ? `You already locked ${lockedCorrectMulti.length} of ${targetMeanings.length} ${isHiraganaPrompt ? 'Japanese readings' : 'meanings'}. Return to finish the rest, use an AI.RI clue, or reveal the remaining answers for Partial Credit.`
                    : hintsAllowed && insightPoints >= 2
                      ? `Returning to the round costs nothing. You can also spend ${LUMEN_CURRENCY_NAME} on an AI.RI clue, or confirm below to reveal the answer as a Loss (0 pts).`
                      : `Returning to the round keeps your current progress intact. Confirm below only if you want to skip this kanji and reveal the answer (0 pts).`}
                </p>

                <div className="pt-1 flex flex-wrap items-center justify-between gap-2.5 border-t border-white/[0.07]">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="mode1-idk-return-btn"
                      data-sfx="custom"
                      onClick={() => {
                        playSound('uiClick');
                        setShowIDontKnowPrompt(false);
                        setUsedIDontKnow(false);
                      }}
                      className="squircle-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-white/[0.09] hover:bg-white/[0.16] border border-white/20 whitespace-nowrap cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Return to Round</span>
                      <span className="ml-1 text-[10px] font-mono text-[#94a3b8]">Esc</span>
                    </button>

                    {hintsAllowed && insightPoints >= 2 && (
                      <button
                        type="button"
                        data-sfx="custom"
                        onClick={handleTakeHintFromPrompt}
                        className="squircle-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold bg-[#38bdf8]/18 hover:bg-[#38bdf8]/28 text-[#bae6fd] border border-[#38bdf8]/40 whitespace-nowrap cursor-pointer"
                      >
                        <LumenIcon variant="inline" size={15} phaseOffset={5.1} />
                        <span>Use AI.RI Clue</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    data-testid="mode1-confirm-giveup-btn"
                    data-sfx="custom"
                    onClick={handleGiveUpLoss}
                    className={`squircle-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold border whitespace-nowrap cursor-pointer ${
                      isSelectAll && lockedCorrectMulti.length > 0
                        ? 'text-[#fef3c7] bg-[#d97706]/25 hover:bg-[#d97706]/40 border-[#f59e0b]/55'
                        : 'text-[#ffe4e6] bg-[#e11d48]/25 hover:bg-[#e11d48]/40 border-[#fb7185]/55'
                    }`}
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>
                      {isSelectAll && lockedCorrectMulti.length > 0
                        ? `Confirm Partial (${lockedCorrectMulti.length}/${targetMeanings.length})`
                        : 'Confirm Reveal (0 pts)'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* LIVE PROJECT AI.RI 3.0 — INSTANT OFFLINE DEFAULT + DYNAMIC TACTICAL INSIGHT SHOP & UPGRADED GEMINI */}
          {(airiSpeech || airiThinking?.active) && (
            <AiriCompanion
              outfit={activeAiriOutfit}
              onSelectOutfit={handleSelectAiriOutfit}
              speech={airiSpeech}
              thinking={airiThinking}
              reactionNonce={airiNonce}
              knowledgeBadge={currentKnowledge?.knowledgeBadge}
              hintsAllowed={effectiveHintsAllowed}
              activeRecallMode={isActiveRecallRound}
              attemptsLeft={attemptsLeft}
              hasAttemptedOnce={hasAttemptedOnce}
              resolved={Boolean(resolved)}
              sessionCount={sessionCount}
              onOpenSessionHistory={onOpenSessionHistory}
              engineMeta={airiEngineMeta}
              shopMode
              hideInlineNotes
              insightPoints={insightPoints}
              pointDeltaBanner={pointDeltaBanner}
              actionUseCounts={actionUseCounts}
              onBuyShopAction={handleBuyShopAction}
              canRuleOutDecoys={canEliminateNoise}
              deepGeminiAvailable={airiEngineMeta.serverConfigured}
              deepGeminiLoading={deepGeminiLoading}
              boughtHintsCountOnCard={boughtHints.length}
              autoDecoyBonusUsed={autoDecoyBonusUsed}
              isHiraganaPrompt={isHiraganaPrompt}
              freeFirstClueAvailable={freeFirstClueAvailable}
              canStudyFirst={canStudyFirst}
              studyFirstRewardAmount={
                config.difficulty === 'discovery' || studiedInSessionChars.length > 0 ? 0 : 1
              }
              onOpenStudyFirst={() => {
                playSound('uiClick');
                setTraceChargeOpen(false);
                setStudyFirstOpen((v) => !v);
              }}
              canTraceCharge={canTraceCharge}
              traceChargeOpen={traceChargeOpen}
              onToggleTraceCharge={() => {
                playSound('uiClick');
                setStudyFirstOpen(false);
                setTraceChargeOpen((v) => !v);
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
