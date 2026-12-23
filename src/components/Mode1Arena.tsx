import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  Check,
  CheckCircle2,
  Flame,
  Gauge,
  HelpCircle,
  Lightbulb,
  Lock,
  PenTool,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Timer,
  XCircle,
  Zap,
} from 'lucide-react';
import { ALL_KANJI, KANJI_BY_STAGE, STAGE_METADATA } from '../data/kanjiCatalog';
import { getUnifiedReadings } from '../data/sentenceEngine';
import {
  AIRI_MAX_COACHING_STEPS,
  AIRI_OUTFITS,
  type AiriCardContext,
  type AiriCoachingStepNumber,
  type AiriSpeechPacket,
  assessUserKanjiKnowledge,
  buildAiriGroundTruthContext,
  buildSpoilerFilter,
  enforceAiriVoice,
  getAiriSpriteUrl,
  getNextCoachingPromptLabel,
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
  type AiriResponseMode,
  type AiriThinkingLevel,
  type AiriThinkingState,
  DEFAULT_AIRI_GEMINI_MODEL,
  loadAiriResponseMode,
  saveAiriResponseMode,
} from '../engine/airi/airiModelMeta';
import {
  type Aura2KanjiEvaluation,
  type Aura2UpgradeEvent,
  detectAura2Upgrade,
  evaluateLiveKanjiAura2,
  loadAura2CardTuning,
} from '../engine/aura2Engine';
import { CONDENSED_ESSENCES, getMaxTier } from '../engine/auraEssencePrototype';
import { COGNITIVE_STATES } from '../engine/viterbiCognitiveEngine';
import { useColorMode } from '../engine/colorMode';
import { computeMode1MasteryXp } from '../engine/masteryXp';
import {
  buildMode1SmartQueue,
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
  Mode2WordMemory,
  RoundResultItem,
  SessionRecord,
  StageNumber,
} from '../types/kanji';
import { kanaToRomaji } from '../utils/japanese';
import { GoldenTypingBar } from './GoldenTypingBar';
import { AiriCompanion, type AiriCoachingNoteItem } from './ui/AiriCompanion';
import { AuraEvolutionCard } from './ui/AuraEvolutionCard';
import { FlameButton, FlameInteractiveTile } from './ui/FlameButton';
import GlowingEffect from './ui/GlowingEffect';
import { StrokePracticePad } from './StrokePracticePad';

interface Mode1ArenaProps {
  stage: StageNumber;
  queue: KanjiEntry[];
  progressMap: Record<string, KanjiProgress>;
  dailyStreak: number;
  roundCounter: number;
  /** Opens pre-game customizer by default; set 'playing' for ?autostart=1 or Play Again */
  initialPhase?: 'setup' | 'playing';
  mode2WordMemory?: Record<string, Mode2WordMemory>;
  airiMemory?: AiriMemoryProfile;
  recentSessions?: SessionRecord[];
  sessionCount?: number;
  onSelectAiriOutfit?: (outfit: AiriOutfitId) => void;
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
    xpEarned: number;
    testedMeanings: string[];
  }) => void;
  onForgeTriggered: (char: string) => void;
  onForgeEntry: (params: {
    char: string;
    kind: 'reading' | 'word';
    canonicalId: string;
    xpAwarded: number;
    isPerfectScript: boolean;
  }) => void;
  onFinishSession: (
    results: RoundResultItem[],
    activeStage?: StageNumber,
    meta?: {
      durationSec: number;
      hintsUsed: number;
      fastSlips: number;
      partialCreditCount: number;
    }
  ) => void;
  onExitToMenu: () => void;
}

export function Mode1Arena({
  stage,
  queue: initialQueue,
  progressMap,
  dailyStreak,
  roundCounter,
  initialPhase = 'setup',
  mode2WordMemory,
  airiMemory,
  recentSessions,
  sessionCount = 0,
  onSelectAiriOutfit,
  onRecordAiriTelemetry,
  onOpenSessionHistory,
  onChangeStage,
  onRecordAnswer,
  onForgeTriggered,
  onForgeEntry,
  onFinishSession,
  onExitToMenu,
}: Mode1ArenaProps) {
  const { resolvedTheme } = useColorMode();
  const isLight = resolvedTheme === 'light';

  // Customizable Pre-Game Session Configuration (persisted locally)
  const [phase, setPhase] = useState<'setup' | 'playing'>(initialPhase);
  const [activeStage, setActiveStage] = useState<StageNumber>(stage);
  const [config, setConfig] = useState<Mode1SessionConfig>(() => loadMode1SessionPrefs());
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
  const [lastWrongShake, setLastWrongShake] = useState<string | null>(null);
  const [cardHadFastSlip, setCardHadFastSlip] = useState(false);
  const [resolved, setResolved] = useState<{
    evaluation: Mode1PsychometricEvaluation;
    xpBreakdown: MasteryXpBreakdown;
    skipped: boolean;
    newlyAcquainted: boolean;
  } | null>(null);
  const [showWritingPad, setShowWritingPad] = useState(false);

  // Golden Active Recall Forge state
  const [forgeActive, setForgeActive] = useState(false);
  const [forgeSessionXp, setForgeSessionXp] = useState(0);
  const [forgeTriggersInRound, setForgeTriggersInRound] = useState(0);

  // Live Viterbi × Aura 2.0 Evolution Surge state
  const [evolutionEvent, setEvolutionEvent] = useState<Aura2UpgradeEvent | null>(null);
  const [cardBurstKey, setCardBurstKey] = useState(0);
  const prevAura2Ref = useRef<Aura2KanjiEvaluation | null>(null);
  const cardTuning = useMemo(() => loadAura2CardTuning(), []);

  // Project Ai.ri Live Companion & Telemetry state (Gemini-Only Default + Toggleable Offline Mode)
  const [localAiriOutfit, setLocalAiriOutfit] = useState<AiriOutfitId>(
    airiMemory?.preferredOutfit ?? 'tactical_operator'
  );
  const activeAiriOutfit = airiMemory?.preferredOutfit ?? localAiriOutfit;
  const [airiSpeech, setAiriSpeech] = useState<AiriSpeechPacket | null>(null);
  const [airiThinking, setAiriThinking] = useState<AiriThinkingState | null>(null);
  const [airiNonce, setAiriNonce] = useState(0);
  const [coachingNotes, setCoachingNotes] = useState<AiriCoachingNoteItem[]>([]);
  const [airiEliminatedChoices, setAiriEliminatedChoices] = useState<string[]>([]);
  const [airiResponseMode, setAiriResponseMode] = useState<AiriResponseMode>(() =>
    loadAiriResponseMode()
  );
  const [airiEngineMeta, setAiriEngineMeta] = useState<AiriEngineMeta>(() => ({
    serverConfigured: false,
    serverStatus: 'checking',
    mode: loadAiriResponseMode(),
    primaryModel: '',
    activeModel: '',
    thinkingLevel: 'LOW',
    fallbackModels: [],
    usedFallbackModel: false,
    reason: 'checking_server',
  }));

  const sessionStartRef = useRef<number>(Date.now());
  const sessionFastSlipsRef = useRef<number>(0);
  const lastActivityRef = useRef<number>(Date.now());
  const hesitationFiredRef = useRef<boolean>(false);
  const hintAbortRef = useRef<AbortController | null>(null);
  const airiReqSeqRef = useRef<number>(0);
  const airiResponseModeRef = useRef<AiriResponseMode>(airiResponseMode);
  airiResponseModeRef.current = airiResponseMode;
  const airiEngineMetaRef = useRef<AiriEngineMeta>(airiEngineMeta);
  airiEngineMetaRef.current = airiEngineMeta;
  const airiThinkingRef = useRef<AiriThinkingState | null>(airiThinking);
  airiThinkingRef.current = airiThinking;
  const coachingNotesRef = useRef<AiriCoachingNoteItem[]>(coachingNotes);
  coachingNotesRef.current = coachingNotes;
  const pendingTurnRef = useRef<{
    commitOffline: () => void;
    dispatchGemini: (skipCache?: boolean) => void;
  } | null>(null);
  const lastTurnRef = useRef<{
    cardKey: string;
    commitOffline: () => void;
    dispatchGemini: (skipCache?: boolean) => void;
    thinkingState: AiriThinkingState;
  } | null>(null);
  const pendingAuraMilestoneRef = useRef<{
    char: string;
    note: string;
    isRare: boolean;
  } | null>(null);
  const currentCardKeyRef = useRef<string>('');
  const questionStartRef = useRef<number>(Date.now());
  const lossStreakRef = useRef<number>(0);
  const progressMapRef = useRef(progressMap);
  progressMapRef.current = progressMap;
  const airiMemoryRef = useRef(airiMemory);
  airiMemoryRef.current = airiMemory;

  // Probe server-side Gemini availability once on mount (single source of truth; NEVER exposes API keys!)
  useEffect(() => {
    let active = true;
    fetch('/api/airi/status')
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            configured?: boolean;
            model?: string;
            thinkingLevel?: string;
            fallbackModels?: string[];
            reason?: string;
          } | null
        ) => {
          if (!active) return;
          const configured = Boolean(data?.configured);
          const primaryModel = data?.model || DEFAULT_AIRI_GEMINI_MODEL;
          const rawLvl = (data?.thinkingLevel || 'LOW').toUpperCase();
          const thinkingLevel: AiriThinkingLevel =
            rawLvl === 'HIGH' || rawLvl === 'MEDIUM' || rawLvl === 'LOW' || rawLvl === 'NONE'
              ? (rawLvl as AiriThinkingLevel)
              : 'LOW';
          const effectiveMode: AiriResponseMode =
            configured && airiResponseModeRef.current === 'gemini' ? 'gemini' : 'offline';
          const nextMeta: AiriEngineMeta = {
            serverConfigured: configured,
            serverStatus: configured ? 'ready' : 'unavailable',
            mode: effectiveMode,
            primaryModel,
            activeModel: primaryModel,
            thinkingLevel,
            fallbackModels: Array.isArray(data?.fallbackModels) ? data.fallbackModels : [],
            usedFallbackModel: false,
            reason: data?.reason || (configured ? 'configured' : 'missing_api_key'),
          };
          airiEngineMetaRef.current = nextMeta;
          setAiriEngineMeta(nextMeta);
          if (typeof window !== 'undefined') {
            (window as unknown as Record<string, unknown>).__AIRI_ENGINE_STATUS__ = nextMeta;
          }
          // Flush any Card 0 turn that waited for status probe (zero mid-read offline flash!)
          if (pendingTurnRef.current) {
            const pending = pendingTurnRef.current;
            if (configured && airiResponseModeRef.current === 'gemini') {
              pending.dispatchGemini();
            } else {
              pending.commitOffline();
            }
          }
        }
      )
      .catch(() => {
        if (!active) return;
        const nextMeta: AiriEngineMeta = {
          serverConfigured: false,
          serverStatus: 'unavailable',
          mode: 'offline',
          primaryModel: DEFAULT_AIRI_GEMINI_MODEL,
          activeModel: DEFAULT_AIRI_GEMINI_MODEL,
          thinkingLevel: 'LOW',
          fallbackModels: [],
          usedFallbackModel: false,
          reason: 'server_unreachable',
        };
        airiEngineMetaRef.current = nextMeta;
        setAiriEngineMeta(nextMeta);
        if (pendingTurnRef.current) {
          pendingTurnRef.current.commitOffline();
        }
      });
    return () => {
      active = false;
      hintAbortRef.current?.abort();
    };
  }, []);

  const handleToggleAiriResponseMode = () => {
    const meta = airiEngineMetaRef.current;
    if (!meta.serverConfigured) return;
    const nextMode: AiriResponseMode = airiResponseModeRef.current === 'gemini' ? 'offline' : 'gemini';
    saveAiriResponseMode(nextMode);
    airiResponseModeRef.current = nextMode;
    setAiriResponseMode(nextMode);
    const updatedMeta: AiriEngineMeta = {
      ...meta,
      mode: nextMode,
      usedFallbackModel: false,
      activeModel: meta.primaryModel,
      reason: nextMode === 'offline' ? 'user_offline_toggle' : 'configured',
    };
    airiEngineMetaRef.current = updatedMeta;
    setAiriEngineMeta(updatedMeta);
    if (typeof window !== 'undefined') {
      (window as unknown as Record<string, unknown>).__AIRI_ENGINE_STATUS__ = updatedMeta;
    }

    // Immediately re-render the current turn in the newly chosen mode so users see the live contrast right away!
    hintAbortRef.current?.abort();
    airiReqSeqRef.current += 1;
    const pending = pendingTurnRef.current;
    pendingTurnRef.current = null;

    if (nextMode === 'offline') {
      setAiriThinking(null);
      if (pending) {
        pending.commitOffline();
      } else if (
        lastTurnRef.current &&
        lastTurnRef.current.cardKey === currentCardKeyRef.current
      ) {
        lastTurnRef.current.commitOffline();
      }
      return;
    }

    // Switched Offline -> Live Gemini: immediately compose a fresh live Gemini reply for the current turn!
    if (
      lastTurnRef.current &&
      lastTurnRef.current.cardKey === currentCardKeyRef.current
    ) {
      const last = lastTurnRef.current;
      pendingTurnRef.current = {
        commitOffline: last.commitOffline,
        dispatchGemini: last.dispatchGemini,
      };
      setAiriThinking(last.thinkingState);
      last.dispatchGemini(true);
    }
  };

  const handleSelectAiriOutfit = (next: AiriOutfitId) => {
    setLocalAiriOutfit(next);
    onSelectAiriOutfit?.(next);
  };

  const stageMeta = STAGE_METADATA[activeStage];
  const stagePool = KANJI_BY_STAGE[activeStage];
  const effectiveChoiceCount = resolveMode1ChoiceCount(activeStage, config.choiceDensity);
  const maxAttempts = getMode1MaxAttempts(config.difficulty);
  const parMs = computeMode1ParMs(effectiveChoiceCount);
  const choiceMult = computeMode1ChoiceMultiplier(effectiveChoiceCount, stageMeta.mode1ChoiceCount);

  // Stage psychometric preview stats for Setup Screen
  const setupStats = useMemo(() => {
    let seen = 0;
    let weak = 0;
    let due = 0;
    const now = Date.now();
    for (const k of stagePool) {
      const p = progressMap[k.char];
      if (!p || p.seenCount === 0) continue;
      seen++;
      const diag = evaluateMode1KanjiPsychometrics(p, now);
      if (diag.status === 'failing' || diag.status === 'shaky') weak++;
      if (diag.retrievability < 0.88) due++;
    }
    return {
      total: stagePool.length,
      seen,
      unseen: Math.max(0, stagePool.length - seen),
      weak,
      due,
    };
  }, [stagePool, progressMap]);

  const updateConfig = (patch: Partial<Mode1SessionConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      saveMode1SessionPrefs(next);
      return next;
    });
  };

  const launchCustomizedSession = () => {
    playSound('stageSelect');
    const smartQueue = buildMode1SmartQueue(stagePool, progressMap, config);
    setActiveQueue(smartQueue);
    setIndex(0);
    setResults([]);
    setLiveCombo(0);
    setForgeTriggersInRound(0);
    sessionStartRef.current = Date.now();
    sessionFastSlipsRef.current = 0;
    resetQuestionState();
    setPhase('playing');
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

  // Freeze each card's question on card index so options never shift on resolve
  const question = useMemo(() => {
    if (phase !== 'playing' || !currentKanji) return null;
    const forceVariant = !config.selectAllEnabled
      ? ('single' as const)
      : config.difficulty === 'hard' && index % 3 === 1
        ? ('select-all' as const)
        : undefined;
    return buildMode1Question({
      target: currentKanji,
      stagePool,
      allPool: ALL_KANJI,
      choiceCount: effectiveChoiceCount,
      progress: progressMapRef.current[currentKanji.char],
      questionIndex: index,
      forceVariant,
    });
  }, [
    phase,
    currentKanji,
    index,
    stagePool,
    effectiveChoiceCount,
    config.selectAllEnabled,
    config.difficulty,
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

      // NEVER overwrite Ai.ri's specialized end-of-card reaction with mechanical tier spam!
      // Only weave a quiet, in-character closing note if a notable tier (T2+ or Rare) unlocked.
      const newTier = upgrade.newTier ?? 1;
      if (upgrade.isRare || newTier >= 2) {
        const isRareTier = Boolean(upgrade.isRare || newTier >= 4);
        const milestoneNote = isRareTier
          ? `Your recall also pushed 「${currentKanji.char}」 into a rare high-tier aura state. That kind of stability lasts.`
          : `「${currentKanji.char}」 settled deeper into your memory curve after that solve.`;
        if (airiThinkingRef.current?.active) {
          // Live Gemini is still composing the end-of-round remark; store cleanly to weave on commit
          pendingAuraMilestoneRef.current = {
            char: currentKanji.char,
            note: milestoneNote,
            isRare: isRareTier,
          };
        } else {
          setAiriSpeech((prev) => {
            if (!prev) return prev;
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
    }
  }, [phase, currentKanji, currentAura2]);

  const choices = question?.choices ?? [];
  const isSelectAll = question?.variant === 'select-all';
  const targetMeanings = question?.targetMeanings ?? (currentKanji ? [currentKanji.meaning] : []);
  const sessionEarlierChars = useMemo(() => results.map((r) => r.kanji.char), [results]);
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

  const totalSessionXp = results.reduce((sum, r) => sum + (r.xpEarned ?? 0), 0);
  const totalSessionPoints = results.reduce((sum, r) => sum + r.score, 0);
  const wrongAttemptCount = wrongChoices.length;
  const attemptsLeft = Math.max(0, maxAttempts - wrongAttemptCount);
  const hasAttemptedOnce = wrongAttemptCount > 0 || lockedCorrectMulti.length > 0;
  const hintsAllowed = config.difficulty !== 'hard';
  const giveUpUnlocked = config.difficulty === 'guided' || hasAttemptedOnce;
  const activeWrongRemainingCount = choices.filter(
    (c) =>
      !targetMeanings.includes(c) &&
      !wrongChoices.includes(c) &&
      !airiEliminatedChoices.includes(c)
  ).length;
  const canEliminateNoise =
    !resolved && hintsAllowed && activeWrongRemainingCount >= 2 && airiEliminatedChoices.length < 4;

  const buildAiriContext = (overrides?: Partial<AiriCardContext>): AiriCardContext | null => {
    if (!currentKanji) return null;
    return {
      kanji: currentKanji,
      progress: progressMapRef.current[currentKanji.char],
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

  // Builds calm, composed, deadpan thinking cues while Gemini generates (ZERO em-dashes!)
  const buildAiriThinkingState = (
    event: string,
    opts?: {
      isLastAttempt?: boolean;
      coachingStepMeta?: { step: AiriCoachingStepNumber; shortLabel: string };
    }
  ): AiriThinkingState => {
    if (event.startsWith('coaching_step_') && opts?.coachingStepMeta) {
      return {
        active: true,
        event,
        bubbleJp: '……整理中',
        leadJp: '……少し待って。',
        tag: `Preparing Clue ${opts.coachingStepMeta.step}`,
        cueEn: 'Composing a deductive clue for the remaining meaning.',
        pendingStep: opts.coachingStepMeta.step,
        pendingStepLabel: opts.coachingStepMeta.shortLabel,
      };
    }
    if (event === 'session_start') {
      return {
        active: true,
        event,
        bubbleJp: '……解析中',
        leadJp: '……接続を確認。',
        tag: 'Reading Session',
        cueEn: 'Checking your recall curve and the opening board.',
      };
    }
    if (event === 'card_open') {
      return {
        active: true,
        event,
        bubbleJp: '……観察中',
        leadJp: '……確認中。',
        tag: 'Reading Board',
        cueEn: 'Scanning this kanji against your history and live choices.',
      };
    }
    if (event === 'partial_correct_choice') {
      return {
        active: true,
        event,
        bubbleJp: '……確認中',
        leadJp: '……了解。',
        tag: 'Checking Next Sense',
        cueEn: 'Locking that answer and preparing the cue for what remains.',
      };
    }
    if (event === 'wrong_choice' || event === 'wrong_last_attempt') {
      return {
        active: true,
        event,
        bubbleJp: '……照合中',
        leadJp: '……確認中。',
        tag: opts?.isLastAttempt ? 'Final Attempt' : 'Checking Choice',
        cueEn: 'Comparing that choice against the kanji on this board.',
      };
    }
    if (event === 'selective_eliminate') {
      return {
        active: true,
        event,
        bubbleJp: '……除外中',
        leadJp: '……整理中。',
        tag: 'Filtering Noise',
        cueEn: 'Clearing the decoys and noting why they do not belong.',
      };
    }
    if (event === 'hesitation_nudge') {
      return {
        active: true,
        event,
        bubbleJp: '……待機中',
        leadJp: '……静かに。',
        tag: 'Checking In',
        cueEn: 'Reviewing the board with you.',
      };
    }
    if (event === 'forge_accept') {
      return {
        active: true,
        event,
        bubbleJp: '……記録中',
        leadJp: '……確認済み。',
        tag: 'Logging Recall',
        cueEn: 'Logging that active reading.',
      };
    }
    return {
      active: true,
      event,
      bubbleJp: '……記録中',
      leadJp: '……記録を整理中。',
      tag: 'Logging Round',
      cueEn: 'Writing a closing note on how this card went.',
    };
  };

  /**
   * Unified Ai.ri Turn Dispatcher:
   * - When Gemini is configured & enabled (default): enters calm Thinking state and shows ONLY Gemini's response
   *   once ready — NEVER flashing offline text first and overwriting mid-read!
   * - Falls back to the offline compositional engine ONLY if Gemini is unconfigured, toggled to Offline,
   *   rate-limited, times out, or errors.
   */
  const dispatchAiriTurn = (params: {
    event: string;
    ctx: AiriCardContext;
    baseSpeech: AiriSpeechPacket;
    clickedChoice?: string;
    eliminatedNow?: string[];
    wasFastSlip?: boolean;
    elapsedMs?: number;
    allowSpoilers?: boolean;
    isLastAttempt?: boolean;
    roundOutcome?: {
      lost: boolean;
      gaveUp: boolean;
      partialCredit: boolean;
      wrongAttempts: number;
      hintsUsed: number;
      speedBonus: number;
      wasSlumping: boolean;
      forgeOpened: boolean;
    };
    forgeDisplayText?: string;
    coachingStepMeta?: {
      step: AiriCoachingStepNumber;
      shortLabel: string;
      hintText: string;
    };
    onCommitted?: (finalSpeech: AiriSpeechPacket) => void;
  }) => {
    hintAbortRef.current?.abort();
    airiReqSeqRef.current += 1;
    const cardKeyAtRequest = `${params.ctx.cardIndex}:${params.ctx.kanji.char}`;

    const applyPendingAuraMilestone = (speech: AiriSpeechPacket): AiriSpeechPacket => {
      const pendingAura = pendingAuraMilestoneRef.current;
      if (
        !pendingAura ||
        pendingAura.char !== params.ctx.kanji.char ||
        (!params.event.startsWith('card_resolved') && params.event !== 'card_lost_or_skipped')
      ) {
        return speech;
      }
      pendingAuraMilestoneRef.current = null;
      if (
        speech.enBody.includes('memory curve') ||
        speech.enBody.includes('high-tier aura') ||
        speech.enBody.toLowerCase().includes('aura')
      ) {
        return {
          ...speech,
          mood: pendingAura.isRare ? 'sparkle_surge' : speech.mood,
        };
      }
      return {
        ...speech,
        mood: pendingAura.isRare ? 'sparkle_surge' : speech.mood,
        enBody: `${speech.enBody} ${pendingAura.note}`,
      };
    };

    const commitFinal = (finalSpeechRaw: AiriSpeechPacket, finalHintText?: string) => {
      if (currentCardKeyRef.current !== cardKeyAtRequest) return;
      const finalSpeech = applyPendingAuraMilestone(finalSpeechRaw);
      pendingTurnRef.current = null;
      setAiriThinking(null);
      setAiriSpeech(finalSpeech);
      setAiriNonce((n) => n + 1);
      if (params.coachingStepMeta) {
        const step = params.coachingStepMeta.step;
        const noteItem: AiriCoachingNoteItem = {
          step,
          shortLabel: params.coachingStepMeta.shortLabel,
          hintText: finalHintText ?? finalSpeech.enBody,
          speech: finalSpeech,
        };
        setCoachingNotes((prev) => {
          const filtered = prev.filter((n) => n.step !== step);
          return [...filtered, noteItem].sort((a, b) => a.step - b.step);
        });
      }
      params.onCommitted?.(finalSpeech);
    };

    const commitOffline = () => {
      commitFinal(params.baseSpeech, params.coachingStepMeta?.hintText);
    };

    const thinkingState = buildAiriThinkingState(params.event, {
      isLastAttempt: params.isLastAttempt,
      coachingStepMeta: params.coachingStepMeta,
    });

    const coachingFocus =
      params.event === 'coaching_step_1'
        ? 'Step 1 (Vivid Scene Deduction): Paint a concrete real-world image, physical contrast, or pointed question leading to the remaining target meaning(s) without using any forbidden word.'
        : params.event === 'coaching_step_2'
          ? 'Step 2 (Spoken Word & Sound Anchor): Anchor the kanji in a real everyday Japanese compound word and spoken reading from exampleWords/kanjiReadings (mention sharedCastDetail if present), without spoiling the target English word.'
          : params.event === 'coaching_step_3'
            ? 'Step 3 (Live Board Contrast): Contrast the real remaining target sense against 1 or 2 actual decoy tiles sitting in activeWrongPool (or liveBoardTrap if present) on THIS exact board, without leaking the target word.'
            : params.event === 'coaching_step_4'
              ? 'Step 4 (Final Stand Narrowing): Give a razor-sharp final deductive cue that narrows the exact remaining meaning down calmly with zero spoilers.'
              : undefined;

    const dispatchGemini = (skipCache = false) => {
      const activeSeq = ++airiReqSeqRef.current;
      if (currentCardKeyRef.current !== cardKeyAtRequest) return;
      hintAbortRef.current?.abort();
      const controller = new AbortController();
      hintAbortRef.current = controller;

      const gt = buildAiriGroundTruthContext({
        kanji: params.ctx.kanji,
        progress: params.ctx.progress,
        choices: params.ctx.choices,
        targetMeanings: params.ctx.targetMeanings,
        lockedCorrectMulti: params.ctx.lockedCorrectMulti,
        wrongChoices: params.ctx.wrongChoices,
        eliminatedChoices: params.ctx.airiEliminatedChoices ?? [],
        hintsRevealed: params.ctx.hintsRevealed,
        attemptsLeft: params.ctx.attemptsLeft,
        maxAttempts: params.ctx.maxAttempts,
        liveCombo: params.ctx.liveCombo,
        lossStreak: params.ctx.lossStreak,
        sessionEarlierChars: params.ctx.sessionEarlierChars,
        mode2WordMemory: params.ctx.mode2WordMemory,
        airiMemory: params.ctx.airiMemory,
        recentSessions: params.ctx.recentSessions,
        cardIndex: params.ctx.cardIndex,
        totalCards: params.ctx.totalCards ?? activeQueue.length,
      });
      const spoiler = buildSpoilerFilter(
        params.ctx.kanji,
        gt.remainingTargets.length > 0 ? gt.remainingTargets : gt.activeTargets,
        gt.lockedTargets
      );

      const clickedInfoRaw = params.clickedChoice
        ? gt.distractorLookup[params.clickedChoice]
        : undefined;
      const clickedChoiceInfo = clickedInfoRaw
        ? {
            choice: clickedInfoRaw.choice,
            ownerKanji: clickedInfoRaw.ownerKanji?.char,
            isVisualTwinTrap: clickedInfoRaw.isVisualTwinTrap,
            whyNotReason: clickedInfoRaw.whyNotReason,
          }
        : undefined;

      const topCast = gt.encounter.topSharedCast;
      const topCastWord = topCast?.words[0];
      const sharedCastDetail = topCast
        ? {
            heroineName: topCast.heroineName,
            word: topCastWord?.word ?? '',
            reading: topCastWord?.reading ?? '',
            daysAgo:
              topCast.lastSeenAt > 0
                ? Math.max(0, Math.round((Date.now() - topCast.lastSeenAt) / 86_400_000))
                : undefined,
            wasClean: topCast.overallClean,
            stumbled: !topCast.overallClean,
          }
        : undefined;

      const priorHintsGiven = params.coachingStepMeta
        ? coachingNotesRef.current
            .filter((n) => n.step < params.coachingStepMeta!.step)
            .map((n) => n.hintText)
        : [];

      const pendingAuraForPrompt =
        pendingAuraMilestoneRef.current?.char === params.ctx.kanji.char
          ? pendingAuraMilestoneRef.current.note
          : undefined;

      fetch('/api/airi/respond', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          event: params.event,
          char: params.ctx.kanji.char,
          jlpt: params.ctx.kanji.jlpt,
          category: params.ctx.kanji.category,
          sessionProgress: `Card ${params.ctx.cardIndex + 1} of ${params.ctx.totalCards ?? activeQueue.length}`,
          kanjiReadings: {
            spokenKana: gt.spokenKana,
            spokenRomaji: gt.spokenRomaji,
            kun: params.ctx.kanji.kun.slice(0, 3),
            on: params.ctx.kanji.on.slice(0, 3),
          },
          exampleWords: gt.compoundLinks.slice(0, 4).map((l) => ({
            word: l.word,
            reading: l.reading,
            meaning: l.meaning,
            source: l.source,
          })),
          activeTargets: gt.activeTargets,
          lockedTargets: gt.lockedTargets,
          remainingTargets: gt.remainingTargets,
          targetRelation: gt.targetRelation,
          activeWrongPool: gt.activeWrongPool.slice(0, 8),
          clickedChoice: params.clickedChoice,
          clickedChoiceInfo,
          eliminatedNow: params.eliminatedNow,
          liveBoardTrap: gt.liveBoardTrap ?? undefined,
          sharedCastDetail,
          attemptsLeft: gt.attemptsLeft,
          isLastAttempt: Boolean(params.isLastAttempt ?? gt.attemptsLeft === 1),
          hintsRevealed: gt.hintsRevealed,
          coachingFocus,
          priorHintsGiven,
          behaviorSummary: {
            dominantStyle: gt.behavior.dominantStyle,
            impulsiveness: gt.behavior.impulsivenessIndex,
            hintReliance: gt.behavior.hintRelianceIndex,
            recoveryGrit: gt.behavior.recoveryGritIndex,
            liveCombo: gt.liveCombo,
            lossStreak: gt.lossStreak,
            isLateNight: gt.isLateNight,
            wasFastSlip: Boolean(params.wasFastSlip),
            elapsedMs: params.elapsedMs,
            seenCount: gt.encounter.mode1SeenCount,
            missCount: gt.encounter.mode1MissCount,
            isLeech: gt.encounter.mode1MissCount >= 2 && gt.encounter.mode1MissCount >= gt.encounter.mode1CorrectCount,
            daysSinceLastSeen: gt.encounter.daysSinceLastSeen ?? undefined,
            pastConfusions: gt.encounter.pastConfusions.map((c) => c.confusedWith),
            readinessTier: gt.readiness.predictedOutcome,
          },
          roundOutcome: params.roundOutcome,
          auraMilestone: pendingAuraForPrompt,
          forgeDisplayText: params.forgeDisplayText,
          baseEnBody: params.baseSpeech.enBody,
          skipCache,
          allowSpoilers: Boolean(params.allowSpoilers),
          forbidden: params.allowSpoilers
            ? []
            : Array.from(new Set([params.ctx.kanji.meaning, ...gt.remainingTargets])),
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
              thinkingLevel?: string;
              usedFallbackModel?: boolean;
              fallbackReason?: string;
              latencyMs?: number;
              reason?: string;
              jpLead?: string;
              enBody?: string;
              nextTileText?: string;
            } | null
          ) => {
            if (activeSeq !== airiReqSeqRef.current || currentCardKeyRef.current !== cardKeyAtRequest) {
              return;
            }
            const curMeta = airiEngineMetaRef.current;
            if (!data || data.fallback || !data.ok || !data.enBody) {
              const missingKey = data?.reason === 'missing_api_key';
              const nextMeta: AiriEngineMeta = {
                ...curMeta,
                serverConfigured: missingKey ? false : curMeta.serverConfigured,
                serverStatus: missingKey ? 'unavailable' : curMeta.serverStatus,
                mode: missingKey ? 'offline' : curMeta.mode,
                usedFallbackModel: false,
                reason: data?.reason || 'fallback_offline',
              };
              airiEngineMetaRef.current = nextMeta;
              setAiriEngineMeta(nextMeta);
              if (typeof window !== 'undefined') {
                (window as unknown as Record<string, unknown>).__AIRI_ENGINE_STATUS__ = nextMeta;
              }
              commitOffline();
              return;
            }

            const validated = enforceAiriVoice(
              {
                jpLead: data.jpLead || params.baseSpeech.jpLead,
                enBody: data.enBody,
                tag: params.baseSpeech.tag,
              },
              {
                allowSpoilers: Boolean(params.allowSpoilers),
                spoilerFilter: spoiler,
                fallbackEnBody: params.baseSpeech.enBody,
              }
            );

            let nextTileCue = params.baseSpeech.nextTileCue;
            if (nextTileCue && data.nextTileText) {
              const validatedTile = enforceAiriVoice(
                {
                  jpLead: validated.jpLead,
                  enBody: data.nextTileText,
                  tag: nextTileCue.label,
                },
                {
                  allowSpoilers: false,
                  spoilerFilter: spoiler,
                  fallbackEnBody: nextTileCue.text,
                }
              );
              nextTileCue = {
                ...nextTileCue,
                text: validatedTile.enBody,
              };
            }

            const rawLvl = (data.thinkingLevel || curMeta.thinkingLevel || 'LOW').toUpperCase();
            const thinkingLevel: AiriThinkingLevel =
              rawLvl === 'HIGH' || rawLvl === 'MEDIUM' || rawLvl === 'LOW' || rawLvl === 'NONE'
                ? (rawLvl as AiriThinkingLevel)
                : curMeta.thinkingLevel;

            const liveMeta: AiriEngineMeta = {
              ...curMeta,
              serverConfigured: true,
              serverStatus: 'ready',
              mode: 'gemini',
              primaryModel: data.primaryModel || curMeta.primaryModel || DEFAULT_AIRI_GEMINI_MODEL,
              activeModel: data.model || curMeta.primaryModel || DEFAULT_AIRI_GEMINI_MODEL,
              thinkingLevel,
              usedFallbackModel: Boolean(data.usedFallbackModel),
              lastLatencyMs: typeof data.latencyMs === 'number' ? data.latencyMs : undefined,
              cached: Boolean(data.cached),
              reason: data.usedFallbackModel
                ? data.fallbackReason || 'fallback_model'
                : data.cached
                  ? 'live_cached'
                  : 'live_response',
            };
            airiEngineMetaRef.current = liveMeta;
            setAiriEngineMeta(liveMeta);
            if (typeof window !== 'undefined') {
              (window as unknown as Record<string, unknown>).__AIRI_ENGINE_STATUS__ = liveMeta;
            }

            const liveSpeech: AiriSpeechPacket = {
              ...params.baseSpeech,
              jpLead: validated.jpLead,
              enBody: validated.enBody,
              nextTileCue,
            };
            commitFinal(liveSpeech, validated.enBody);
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
          const curMeta = airiEngineMetaRef.current;
          const nextMeta: AiriEngineMeta = {
            ...curMeta,
            reason: 'network_fallback_offline',
          };
          airiEngineMetaRef.current = nextMeta;
          setAiriEngineMeta(nextMeta);
          commitOffline();
        });
    };

    lastTurnRef.current = {
      cardKey: cardKeyAtRequest,
      commitOffline,
      dispatchGemini,
      thinkingState,
    };

    const meta = airiEngineMetaRef.current;
    const wantsGemini = airiResponseModeRef.current === 'gemini';

    // Explicit Offline Mode OR confirmed no API key -> instant 0ms offline engine
    if (!wantsGemini || meta.serverStatus === 'unavailable' || (meta.serverStatus === 'ready' && !meta.serverConfigured)) {
      commitOffline();
      return;
    }

    // Gemini Mode Active (either ready OR waiting ~15ms for initial /api/airi/status probe)
    // Show composed Thinking state immediately — NEVER flash offline text first!
    pendingTurnRef.current = { commitOffline, dispatchGemini };
    setAiriThinking(thinkingState);

    if (meta.serverStatus === 'ready' && meta.serverConfigured) {
      dispatchGemini(false);
    }
  };

  // Fire Ai.ri's Session Start (Card 0) or Card Opening (Card 1+) whenever a card enters
  useEffect(() => {
    if (phase !== 'playing' || !currentKanji || !question) return;
    const ctx: AiriCardContext = {
      kanji: currentKanji,
      progress: progressMapRef.current[currentKanji.char],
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
    const opening =
      index === 0
        ? synthesizeAiriSessionStart({
            ctx,
            stage: activeStage,
            difficulty: config.difficulty,
            roundCount: activeQueue.length,
            recentSessions,
          })
        : synthesizeAiriCardGreeting(ctx);
    setCoachingNotes([]);
    setAiriEliminatedChoices([]);
    pendingAuraMilestoneRef.current = null;
    lastActivityRef.current = Date.now();
    hesitationFiredRef.current = false;

    dispatchAiriTurn({
      event: index === 0 ? 'session_start' : 'card_open',
      ctx,
      baseSpeech: opening,
      allowSpoilers: false,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, currentKanji?.char, index, question]);

  // Gentle ONE-TIME hesitation check ONLY when user hasn't opened any hint or clicked yet.
  useEffect(() => {
    if (
      phase !== 'playing' ||
      resolved ||
      !currentKanji ||
      !question ||
      hintsRevealed > 0 ||
      wrongAttemptCount > 0 ||
      lockedCorrectMulti.length > 0 ||
      hesitationFiredRef.current
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (hesitationFiredRef.current || airiThinkingRef.current?.active) return;
      hesitationFiredRef.current = true;
      const ctx = buildAiriContext();
      if (!ctx) return;
      const nudge = synthesizeAiriHesitationNudge(ctx);
      dispatchAiriTurn({
        event: 'hesitation_nudge',
        ctx,
        baseSpeech: nudge,
        elapsedMs: Date.now() - questionStartRef.current,
        allowSpoilers: false,
        onCommitted: (finalSpeech) => {
          onRecordAiriTelemetry?.({ hesitationsDelta: 1, phraseUsed: finalSpeech.jpLead });
        },
      });
    }, 14000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    phase,
    resolved,
    currentKanji?.char,
    index,
    hintsRevealed,
    wrongAttemptCount,
    lockedCorrectMulti.length,
  ]);

  const triggerAiriHint = (
    overrideCtx?: Partial<AiriCardContext>,
    updateBubble = true
  ) => {
    if (!hintsAllowed || !currentKanji) return;
    if (airiThinkingRef.current?.active && airiThinkingRef.current?.pendingStep) return;
    const nextStepNum = Math.min(AIRI_MAX_COACHING_STEPS, hintsRevealed + 1);
    if (nextStepNum <= hintsRevealed) return;
    const step = nextStepNum as AiriCoachingStepNumber;
    const ctx = buildAiriContext({ hintsRevealed: step, ...overrideCtx });
    if (!ctx) return;

    const result = synthesizeAiriCoachingStep(ctx, step);
    setHintsRevealed(step);
    hesitationFiredRef.current = true;
    lastActivityRef.current = Date.now();

    if (updateBubble) {
      dispatchAiriTurn({
        event: `coaching_step_${step}`,
        ctx,
        baseSpeech: result.speech,
        allowSpoilers: false,
        coachingStepMeta: {
          step: result.step,
          shortLabel: result.shortLabel,
          hintText: result.hintText,
        },
        onCommitted: (finalSpeech) => {
          onRecordAiriTelemetry?.({ hintsDelta: 1, phraseUsed: finalSpeech.jpLead });
        },
      });
    } else {
      const noteItem: AiriCoachingNoteItem = {
        step: result.step,
        shortLabel: result.shortLabel,
        hintText: result.hintText,
        speech: result.speech,
      };
      setCoachingNotes((prev) => {
        const filtered = prev.filter((n) => n.step !== step);
        return [...filtered, noteItem].sort((a, b) => a.step - b.step);
      });
      onRecordAiriTelemetry?.({ hintsDelta: 1, phraseUsed: result.speech.jpLead });
    }
  };

  const handleEliminateNoise = () => {
    if (!canEliminateNoise || !currentKanji) return;
    const ctx = buildAiriContext();
    if (!ctx) return;
    const elim = synthesizeAiriSelectiveElimination(ctx, 2);
    if (!elim || elim.eliminatedChoices.length === 0) return;

    playSound('uiClick');
    hesitationFiredRef.current = true;
    lastActivityRef.current = Date.now();
    const nextEliminated = Array.from(
      new Set([...airiEliminatedChoices, ...elim.eliminatedChoices])
    );
    setAiriEliminatedChoices(nextEliminated);

    const updatedCtx = buildAiriContext({ airiEliminatedChoices: nextEliminated }) ?? ctx;
    dispatchAiriTurn({
      event: 'selective_eliminate',
      ctx: updatedCtx,
      baseSpeech: elim.speech,
      eliminatedNow: elim.eliminatedChoices,
      allowSpoilers: false,
      onCommitted: (finalSpeech) => {
        onRecordAiriTelemetry?.({ hintsDelta: 1, phraseUsed: finalSpeech.jpLead });
      },
    });
  };

  const resetQuestionState = () => {
    hintAbortRef.current?.abort();
    airiReqSeqRef.current += 1;
    pendingTurnRef.current = null;
    lastTurnRef.current = null;
    pendingAuraMilestoneRef.current = null;
    setAiriSpeech(null);
    if (
      airiResponseModeRef.current === 'gemini' &&
      airiEngineMetaRef.current.serverConfigured
    ) {
      setAiriThinking(buildAiriThinkingState('card_open'));
    } else {
      setAiriThinking(null);
    }
    setWrongChoices([]);
    setLockedCorrectMulti([]);
    setHintsRevealed(0);
    setCoachingNotes([]);
    setAiriEliminatedChoices([]);
    setUsedIDontKnow(false);
    setShowIDontKnowPrompt(false);
    setLastWrongShake(null);
    setCardHadFastSlip(false);
    setResolved(null);
    setShowWritingPad(false);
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
  }) => {
    if (!currentKanji || !question) return;

    const elapsedMs = Math.max(350, Date.now() - questionStartRef.current);
    const prevProgress = progressMap[currentKanji.char];
    const wasAcquainted = isKanjiAcquainted(prevProgress);

    const matchedMeanings = params.partialMatchedMeanings ?? [];
    const isPartialCandidate =
      question.variant === 'select-all' &&
      targetMeanings.length > 1 &&
      matchedMeanings.length > 0 &&
      matchedMeanings.length < targetMeanings.length;

    const evaluation = evaluateMode1PsychometricRound({
      wrongAttempts: params.wrongAttempts,
      hintsUsed: params.hintsUsed,
      lost: params.lost,
      gaveUp: params.gaveUp,
      elapsedMs,
      choiceCount: effectiveChoiceCount,
      baselineChoiceCount: stageMeta.mode1ChoiceCount,
      difficulty: config.difficulty,
      partialMatchedCount: isPartialCandidate ? matchedMeanings.length : undefined,
      totalTargetCount: isPartialCandidate ? targetMeanings.length : undefined,
    });

    const isPartialCredit = Boolean(evaluation.partialCredit);
    const testedForXp = isPartialCredit ? matchedMeanings : question.targetMeanings;

    const baseXpBreakdown = computeMode1MasteryXp({
      score: evaluation.baseScore,
      wrongAttempts: isPartialCredit ? Math.max(1, params.wrongAttempts) : params.wrongAttempts,
      hintsUsed: params.hintsUsed,
      skipped: evaluation.lost,
      variant: isPartialCredit ? 'single' : question.variant,
      testedMeanings: testedForXp,
      prevProgress,
      dailyStreak: Math.max(1, dailyStreak),
    });

    // Apply Shannon Choice Density & Difficulty scaling cleanly (strictly 0 on loss, proportional on partial!)
    const scaledMult = evaluation.choiceMultiplier * evaluation.difficultyMultiplier;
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
      : Math.max(1, Math.round(baseXpBreakdown.totalXp * scaledMult * partialXpFactor) + speedXpBonus);

    const notes = [...baseXpBreakdown.notes];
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
        notes.push('Hard Crucible +35% XP');
      }
    } else {
      notes.splice(
        0,
        notes.length,
        evaluation.gaveUp
          ? 'Gave up after attempting — 0 pts · 0 XP (FSRS lapse logged)'
          : `All ${maxAttempts} attempts used — 0 pts · 0 XP (FSRS lapse logged)`
      );
    }

    const xpBreakdown: MasteryXpBreakdown = {
      ...baseXpBreakdown,
      totalXp: scaledTotalXp,
      notes,
    };

    const newlyAcquainted =
      !evaluation.lost && !wasAcquainted && (prevProgress?.correctCount ?? 0) + 1 >= 2;
    const newlyMastered =
      !evaluation.lost &&
      !isPartialCredit &&
      (prevProgress?.correctCount ?? 0) < 5 &&
      (prevProgress?.correctCount ?? 0) + 1 >= 5 &&
      evaluation.totalScore >= 90;

    const wasSlumpingBefore = lossStreakRef.current >= 2;
    const nextComboForAiri =
      evaluation.lost || isPartialCredit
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
      const isCleanPerfect = params.wrongAttempts === 0 && params.hintsUsed === 0;
      const nextCombo = params.wrongAttempts === 0 ? liveCombo + 1 : 0;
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
      xpEarned: xpBreakdown.totalXp,
      testedMeanings: testedForXp,
    });

    // Golden Active Recall Forge triggers on clean zero-hint first-guess solves
    const forgePrediction = predictGoldenForgeTrigger({
      kanji: currentKanji,
      progress: prevProgress,
      wrongAttempts: recordedWrongAttempts,
      hintsUsed: params.hintsUsed,
      usedIDontKnow: params.idontKnow || isPartialCredit,
      skipped: evaluation.lost || isPartialCredit,
      roundCounter,
      triggersInThisRound: forgeTriggersInRound,
      cardIndexInRound: index,
      totalCardsInRound: activeQueue.length,
    });

    // Live Ai.ri Specialized End-of-Card Reaction (NEVER stomped over by Forge or Aura T1, ZERO offline flash!)
    const resolveAiriCtx = buildAiriContext({
      hintsRevealed: params.hintsUsed,
      lockedCorrectMulti: matchedMeanings.length > 0 ? matchedMeanings : lockedCorrectMulti,
    });
    if (resolveAiriCtx) {
      const resolveSpeech = synthesizeAiriResolveReaction(resolveAiriCtx, {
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
      dispatchAiriTurn({
        event: evaluation.lost
          ? 'card_lost_or_skipped'
          : isPartialCredit
            ? 'card_resolved_partial'
            : 'card_resolved_clean',
        ctx: resolveAiriCtx,
        baseSpeech: resolveSpeech,
        elapsedMs,
        allowSpoilers: true,
        roundOutcome: {
          lost: evaluation.lost,
          gaveUp: evaluation.gaveUp,
          partialCredit: isPartialCredit,
          wrongAttempts: params.wrongAttempts,
          hintsUsed: params.hintsUsed,
          speedBonus: evaluation.speedBonus,
          wasSlumping: wasSlumpingBefore,
          forgeOpened: forgePrediction.shouldTrigger,
        },
        onCommitted: (finalSpeech) => {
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
        },
      });
    }

    if (forgePrediction.shouldTrigger) {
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
        testedMeanings: question.targetMeanings,
        forgeXpEarned: 0,
        forgeEntriesCount: 0,
      },
    ]);
  };

  const handleForgeAccepted = (entry: ForgeAcceptedEntry) => {
    if (!currentKanji) return;
    onForgeEntry({
      char: currentKanji.char,
      kind: entry.kind,
      canonicalId: entry.canonicalId,
      xpAwarded: entry.xpAwarded,
      isPerfectScript: entry.scriptTier !== 'fuzzy_close',
    });

    setForgeSessionXp((prev) => prev + entry.xpAwarded);
    const forgeSpeech = synthesizeAiriForgeReaction(currentKanji, entry.displayText);
    const forgeCtx = buildAiriContext();
    if (forgeCtx) {
      dispatchAiriTurn({
        event: 'forge_accept',
        ctx: forgeCtx,
        baseSpeech: forgeSpeech,
        forgeDisplayText: entry.displayText,
        allowSpoilers: true,
      });
    } else {
      setAiriSpeech(forgeSpeech);
      setAiriNonce((n) => n + 1);
    }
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
   * Every single click immediately evaluates that 1 choice and triggers an immediate specific Ai.ri reaction.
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
    setShowIDontKnowPrompt(false);

    // 1. Valid meaning clicked!
    if (targetMeanings.includes(choice)) {
      const nextLocked = [...lockedCorrectMulti, choice];
      setLockedCorrectMulti(nextLocked);

      // All valid meanings found -> resolve cleanly!
      if (nextLocked.length >= targetMeanings.length) {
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

      // Multi-meaning board still has 1+ valid meanings remaining -> lock green & react immediately!
      playSound('choiceSelect');
      lastActivityRef.current = Date.now();
      hesitationFiredRef.current = true;

      const partialCtx = buildAiriContext({ lockedCorrectMulti: nextLocked });
      if (partialCtx) {
        const partialSpeech = synthesizeAiriPartialChoiceReaction(partialCtx, choice);
        dispatchAiriTurn({
          event: 'partial_correct_choice',
          ctx: partialCtx,
          baseSpeech: partialSpeech,
          clickedChoice: choice,
          elapsedMs: Date.now() - questionStartRef.current,
          allowSpoilers: false,
          onCommitted: (finalSpeech) => {
            onRecordAiriTelemetry?.({ phraseUsed: finalSpeech.jpLead });
          },
        });
      }
      return;
    }

    // 2. Wrong distractor clicked!
    const nextWrong = [...wrongChoices, choice];
    setWrongChoices(nextWrong);
    setLastWrongShake(choice);
    window.setTimeout(() => setLastWrongShake(null), 320);

    const elapsedSinceCardMs = Date.now() - questionStartRef.current;
    const wasFastSlip = elapsedSinceCardMs < 1300 && wrongChoices.length === 0;
    if (wasFastSlip) {
      sessionFastSlipsRef.current += 1;
      setCardHadFastSlip(true);
    }

    if (nextWrong.length >= maxAttempts) {
      // Honest Partial Credit if user already locked 1+ valid meanings on a multi-meaning board!
      finalizeQuestion({
        wrongAttempts: nextWrong.length,
        hintsUsed: hintsRevealed,
        idontKnow: usedIDontKnow,
        lost: lockedCorrectMulti.length === 0,
        gaveUp: false,
        partialMatchedMeanings: lockedCorrectMulti.length > 0 ? lockedCorrectMulti : undefined,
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
      const reaction = synthesizeAiriWrongReaction(wrongCtx, {
        clickedChoice: choice,
        elapsedSinceCardMs,
        wasFastSlip,
      });
      dispatchAiriTurn({
        event: nextAttemptsLeft === 1 ? 'wrong_last_attempt' : 'wrong_choice',
        ctx: wrongCtx,
        baseSpeech: reaction,
        clickedChoice: choice,
        wasFastSlip,
        elapsedMs: elapsedSinceCardMs,
        isLastAttempt: nextAttemptsLeft === 1,
        allowSpoilers: false,
        onCommitted: (finalSpeech) => {
          onRecordAiriTelemetry?.({
            fastSlipsDelta: wasFastSlip ? 1 : 0,
            phraseUsed: finalSpeech.jpLead,
            confusionPair: { char: currentKanji.char, confusedWith: choice },
          });
        },
      });
    }
  };

  const handleIDontKnowClick = () => {
    if (resolved || !giveUpUnlocked) return;
    playSound('uiClick');
    setUsedIDontKnow(true);
    setShowIDontKnowPrompt(true);
  };

  const handleTakeHintFromPrompt = () => {
    setShowIDontKnowPrompt(false);
    if (hintsAllowed && hintsRevealed < AIRI_MAX_COACHING_STEPS) {
      playSound('hint');
      triggerAiriHint(undefined, true);
    }
  };

  const handleGiveUpLoss = () => {
    const hasPartialLocks = isSelectAll && lockedCorrectMulti.length > 0;
    finalizeQuestion({
      wrongAttempts: wrongAttemptCount,
      hintsUsed: hintsRevealed,
      idontKnow: true,
      lost: !hasPartialLocks,
      gaveUp: true,
      partialMatchedMeanings: hasPartialLocks ? lockedCorrectMulti : undefined,
    });
  };

  const handleDirectHint = () => {
    if (resolved || !hintsAllowed || hintsRevealed >= AIRI_MAX_COACHING_STEPS) return;
    playSound('hint');
    setShowIDontKnowPrompt(false);
    triggerAiriHint(undefined, true);
  };

  const handleNext = () => {
    playSound('uiClick');
    if (typeof window !== 'undefined' && window.scrollY > 80) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (index + 1 >= activeQueue.length) {
      const durationSec = Math.max(1, Math.round((Date.now() - sessionStartRef.current) / 1000));
      const hintsUsed = results.reduce((sum, r) => sum + r.hintsUsed, 0);
      const partialCreditCount = results.filter(
        (r) => !r.lost && r.questionVariant === 'select-all' && r.ratingLabel.includes('Partial')
      ).length;
      onFinishSession(results, activeStage, {
        durationSec,
        hintsUsed,
        fastSlips: sessionFastSlipsRef.current,
        partialCreditCount,
      });
    } else {
      setIndex((prev) => prev + 1);
      resetQuestionState();
    }
  };

  // Keyboard shortcuts during play
  useEffect(() => {
    if (phase !== 'playing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (resolved) {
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
        desc: 'Blends due spaced reviews, shaky kanji & 35% fresh discoveries.',
        badge: `${setupStats.due} due`,
      },
      {
        id: 'weak_rescue',
        label: 'Weak & Failing Drill',
        desc: 'Targets lowest Bayesian recall & highest miss-rate kanji first.',
        badge: `${setupStats.weak} flagged`,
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
        label: 'Hard Crucible (+35% XP)',
        sub: '2 attempts max · Hints locked · More Select-All',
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
        label: `Stage Default (${stageMeta.mode1ChoiceCount})`,
        count: stageMeta.mode1ChoiceCount,
        mult: 1.0,
      },
      {
        id: 12,
        label: 'Expanded (12)',
        count: 12,
        mult: computeMode1ChoiceMultiplier(12, stageMeta.mode1ChoiceCount),
      },
      {
        id: 16,
        label: 'Master Grid (16)',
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
          <button
            type="button"
            onClick={() => {
              playSound('modalClose');
              onExitToMenu();
            }}
            className="squircle-btn inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm text-[#c5cedf] hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Main Menu
          </button>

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
              <div className="text-[#8994a9]">Speed Par · Multiplier</div>
              <div className="text-white font-bold mt-0.5">
                {(parMs / 1000).toFixed(1)}s par ·{' '}
                <span className="text-[#f5d076]">
                  ×{(choiceMult * (config.difficulty === 'hard' ? 1.35 : config.difficulty === 'guided' ? 0.92 : 1)).toFixed(2)} XP
                </span>
              </div>
            </div>
          </div>

          {/* 1. Stage Selector */}
          <div className="space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
              1. Difficulty Stage ({stagePool.length} Kanji · {setupStats.seen} seen)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {([1, 2, 3, 4, 5] as StageNumber[]).map((st) => {
                const meta = STAGE_METADATA[st];
                const active = activeStage === st;
                return (
                  <button
                    key={st}
                    type="button"
                    data-sfx="custom"
                    onClick={() => {
                      playSound('uiClick');
                      setActiveStage(st);
                      onChangeStage?.(st);
                    }}
                    className={`rounded-[8px] border px-3 py-2 text-left transition-all cursor-pointer ${
                      active
                        ? isLight
                          ? 'bg-sky-50 border-sky-400 text-slate-900 font-semibold'
                          : 'bg-white/[0.10] border-white/35 text-white font-semibold'
                        : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/[0.08] text-[#a1a1aa]'
                    }`}
                  >
                    <div className="text-xs font-semibold truncate">{meta.title.split(' · ')[0]}</div>
                    <div className="text-[10px] font-mono opacity-75 truncate">{meta.title.split(' · ')[1]}</div>
                  </button>
                );
              })}
            </div>
          </div>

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
                3. Choice Density (Shannon XP Scaling)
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
                        {opt.mult > 1 ? `×${opt.mult.toFixed(2)} XP` : '1.00× base'}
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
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

          {/* Launch Bar */}
          <div className="pt-3 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={getAiriSpriteUrl(activeAiriOutfit, 'idle_deadpan')}
                alt={`Ai.ri (${AIRI_OUTFITS[activeAiriOutfit].name})`}
                className="w-12 h-12 object-contain shrink-0 airi-anim-idle"
              />
              <div className="text-xs font-mono text-[#9aa5ba] space-y-0.5 min-w-0">
                <div className="truncate">
                  <strong className="text-white">{stageMeta.title}</strong> · {config.roundCount} rounds ·{' '}
                  {effectiveChoiceCount} choices · {maxAttempts} attempts/card
                </div>
                <div className="text-[11px] text-[#7dd3fc] truncate">
                  Ai.ri ({AIRI_OUTFITS[activeAiriOutfit].shortName}) online · Live compound hints, trap alerts &amp; session archive
                </div>
              </div>
            </div>

            <FlameButton
              text={`Launch ${config.roundCount} Rounds`}
              dataStart
              targetId="btn-launch-mode1-custom"
              targetLabel="Launch Mode 1 Button"
              onClick={launchCustomizedSession}
            />
          </div>
        </div>
      </div>
    );
  }

  if (!currentKanji || !question) return null;

  const progressPct = ((index + (resolved ? 1 : 0)) / activeQueue.length) * 100;
  const resolvedTotalXp = (resolved?.xpBreakdown.totalXp ?? 0) + forgeSessionXp;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 sm:py-4 animate-fade-up">
      {/* Compact Gamified Psychometric Session HUD */}
      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-3 gap-y-2 mb-2.5 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              playSound('modalClose');
              onExitToMenu();
            }}
            className="squircle-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm text-[#c5cedf] hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Main Menu
          </button>
          <button
            type="button"
            onClick={() => {
              playSound('uiClick');
              setPhase('setup');
            }}
            title="Adjust Mode 1 session settings"
            className="squircle-btn inline-flex items-center gap-1.5 px-2.5 py-2 text-xs text-[#a1a1aa] hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] whitespace-nowrap cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Setup
          </button>
        </div>

        <div className="order-3 sm:order-2 w-full sm:w-auto flex items-center justify-between sm:justify-center gap-2.5 text-xs sm:text-sm text-[#9aa5ba] min-w-0">
          <span className="font-medium text-[#e5eaf4] truncate">{stageMeta.title}</span>
          <span aria-hidden="true" className="hidden sm:inline shrink-0">·</span>
          <span className="font-mono tabular-nums text-white whitespace-nowrap shrink-0">
            {index + 1} / {activeQueue.length}
          </span>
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
          className="order-2 sm:order-3 flex items-center gap-2.5 font-mono tabular-nums text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0"
        >
          <span className="text-[#9ad8ff]">{totalSessionPoints} pts</span>
          <span className="text-[#f5d076]">+{totalSessionXp} XP</span>
        </div>
      </div>

      {/* Slim Metallic / Neon Progress Rail */}
      <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden mb-4">
        <div
          className="h-full rounded-full transition-all duration-300 ease-out"
          style={{
            width: `${progressPct}%`,
            background: `linear-gradient(90deg, #38bdf8, #a855f7, #f472b6)`,
            boxShadow: '0 0 12px rgba(168, 85, 247, 0.55)',
          }}
        />
      </div>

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
                  width={220}
                  height={274}
                />
              )}
            </div>

            {/* Live Aura Stack + Speed Par Footer */}
            <div className="text-[11px] text-[#7c869b] mt-2 flex items-center gap-2 flex-wrap justify-center">
              <span>Rank #{currentKanji.freqRank}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-mono">
                <Timer className="w-3 h-3" />
                Par {(parMs / 1000).toFixed(1)}s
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
                  {index + 1 >= activeQueue.length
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

          {/* Instant Psychometric Feedback, Points, XP & Reading Breakdown (Seamlessly nestled directly under the Kanji Card & Next Kanji!) */}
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
                    <span
                      data-testid="mode1-result-xp"
                      className="font-mono tabular-nums text-sm font-semibold text-[#f5d076]"
                    >
                      +{resolvedTotalXp} XP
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
                    {forgeSessionXp > 0 && (
                      <span className="font-mono text-[11px] text-[#fde68a]">
                        (+{forgeSessionXp} Forge)
                      </span>
                    )}
                  </div>

                  {resolved.xpBreakdown.notes.length > 0 && (
                    <div className="text-[11px] text-[#98a4ba] mt-0.5 leading-snug break-words">
                      {resolved.xpBreakdown.notes.join(' · ')}
                    </div>
                  )}

                  <p className="text-xs text-[#b4bfd2] mt-1 break-words">
                    Full Meanings:{' '}
                    <span className="text-white font-medium capitalize">
                      {currentKanji.allMeanings.join(', ')}
                    </span>
                  </p>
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

              {!forgeActive && (
                <>
                  <div className="text-xs">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[#8994a9] mb-0.5">
                      Common Readings
                    </div>
                    <div className="text-[#eef2f8] font-[var(--font-jp)] leading-snug break-words" lang="ja">
                      {unifiedReadings.length > 0
                        ? unifiedReadings.map((r) => `${r} (${kanaToRomaji(r)})`).join(' · ')
                        : '—'}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {currentKanji.examples.map((ex, eIdx) => (
                      <div
                        key={eIdx}
                        className="relative min-w-0 rounded-[12px] bg-[#07070b] border border-white/[0.08] px-3 py-2 text-xs"
                      >
                        <GlowingEffect targetId="mode1-example-word" targetLabel="Mode 1 · Example Word" />
                        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                          <span className="text-sm font-[var(--font-jp)] font-semibold text-white" lang="ja">
                            {ex.word}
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
                    compact
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Scaled Choices + Live Ai.ri Companion + Golden Forge */}
        <div className="lg:col-span-7 min-w-0 flex flex-col gap-3">
          <div
            className={`relative squircle-panel p-4 sm:p-5 ${
              isSelectAll && !resolved ? 'border-[#f5d076]/40' : ''
            }`}
          >
            <GlowingEffect targetId="mode1-choices-panel" targetLabel="Mode 1 · Choices Panel" />
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
              <div>
                {isSelectAll ? (
                  <>
                    <div
                      data-testid="select-all-badge"
                      className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#f5d076] mb-0.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Select-All Multi-Meaning Bonus (+48 XP)</span>
                    </div>
                    <h2 className="font-[var(--font-display)] text-base sm:text-lg font-medium text-white">
                      Find all {targetMeanings.length} valid meanings of 「{currentKanji.char}」 (one choice at a time)
                    </h2>
                  </>
                ) : (
                  <h2 className="font-[var(--font-display)] text-base sm:text-lg font-medium text-[#e8ecf2]">
                    Select a valid meaning of this Kanji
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
                    className={`w-full min-w-0 min-h-[46px] px-3.5 py-2.5 border text-center cursor-pointer disabled:cursor-default ${stateClasses} ${
                      isShaking ? 'animate-shake' : ''
                    }`}
                  >
                    <span className="text-xs sm:text-[13px] font-semibold uppercase tracking-wide leading-snug break-words">
                      {choice}
                    </span>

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
                        Ai.ri ✕
                      </span>
                    )}
                  </FlameInteractiveTile>
                );
              })}
            </div>

            {/* Live Single-Choice Status Strip for Multi-Meaning Rounds (Zero Multi-Select!) */}
            {isSelectAll && !resolved && (
              <div
                data-testid="multi-meaning-single-flow-note"
                className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#a5b0c4]"
              >
                <span>
                  {lockedCorrectMulti.length > 0
                    ? `${lockedCorrectMulti.length} of ${targetMeanings.length} locked. Pick the remaining ${targetMeanings.length - lockedCorrectMulti.length}, one click at a time.`
                    : `Click 1 meaning at a time. Each valid answer locks immediately and Ai.ri reacts to every choice.`}
                </span>
              </div>
            )}

            {/* Instant Zero-Scroll Verdict + Next Kanji Bar right inside the Choices Panel */}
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
                  <span className="font-mono tabular-nums font-semibold text-[#f5d076]">
                    +{resolvedTotalXp} XP
                  </span>
                </div>

                <button
                  type="button"
                  data-testid="next-kanji-btn"
                  data-sfx="custom"
                  onClick={handleNext}
                  data-keep-white="true"
                  style={{
                    background: 'linear-gradient(90deg, #38bdf8 0%, #67e8f9 52%, #68e6b0 100%)',
                    color: '#041019',
                    boxShadow: '0 0 22px -6px rgba(56, 189, 248, 0.72)',
                  }}
                  className="relative rounded-[14px] inline-flex items-center gap-2 px-5 py-2.5 font-[var(--font-display)] font-bold text-xs sm:text-sm hover:brightness-110 active:scale-[0.98] whitespace-nowrap cursor-pointer transition-all border border-[#a5f3fc]/60"
                >
                  <GlowingEffect targetId="mode1-next-btn" targetLabel="Mode 1 · Next Kanji Button" />
                  <span>
                    {index + 1 >= activeQueue.length
                      ? 'Finish & View Report'
                      : 'Next Kanji'}
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              </div>
            )}

            {/* Psychometric Pretesting Assist Bar (Mandatory First Try Before Give Up!) */}
            {!resolved && (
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
                      : "I Don't Know (0 pts)"}
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[#8d98ad]">
                    <ShieldAlert className="w-3.5 h-3.5 text-[#38bdf8]" />
                    <span>Make 1 retrieval attempt to unlock Give Up</span>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  {hintsAllowed ? (
                    <button
                      type="button"
                      data-sfx="custom"
                      onClick={handleDirectHint}
                      disabled={
                        hintsRevealed >= AIRI_MAX_COACHING_STEPS ||
                        Boolean(airiThinking?.active && airiThinking?.pendingStep)
                      }
                      className="relative squircle-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm text-[#7dd3fc] bg-[#38bdf8]/10 hover:bg-[#38bdf8]/18 disabled:opacity-35 border border-[#38bdf8]/30 whitespace-nowrap cursor-pointer"
                    >
                      <GlowingEffect targetId="mode1-hint-btn" targetLabel="Mode 1 · Hint Button" />
                      <Lightbulb className="w-4 h-4" />
                      Ai.ri Coach ({hintsRevealed}/{AIRI_MAX_COACHING_STEPS})
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-mono border border-[#fb7185]/35 bg-[#fb7185]/10 text-[#fda4af]">
                      <Lock className="w-3 h-3" />
                      Hard Mode · Hints Locked
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* "I Don't Know" / Partial Credit Interactive Confirmation Prompt */}
            {showIDontKnowPrompt && !resolved && (
              <div
                className={`mt-4 p-4 rounded-[18px] bg-[#0a0a0f] border animate-pop ${
                  isSelectAll && lockedCorrectMulti.length > 0
                    ? 'border-[#f59e0b]/40'
                    : 'border-[#fb7185]/35'
                }`}
              >
                <p className="text-sm text-[#e8ecf2] font-medium mb-3">
                  {isSelectAll && lockedCorrectMulti.length > 0
                    ? `You already nailed ${lockedCorrectMulti.length} of ${targetMeanings.length} meanings! Ask Ai.ri to coach the rest, or claim proportional Partial Credit now?`
                    : hintsAllowed && hintsRevealed < AIRI_MAX_COACHING_STEPS
                      ? 'Ask Ai.ri for another coaching step to keep trying, or reveal the answer as a Loss (0 pts · 0 XP)?'
                      : 'Reveal the correct meaning and log this round as a Loss (0 pts · 0 XP)?'}
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  {hintsAllowed && hintsRevealed < AIRI_MAX_COACHING_STEPS && (
                    <button
                      type="button"
                      data-sfx="custom"
                      onClick={handleTakeHintFromPrompt}
                      className="squircle-btn inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#38bdf8] text-[#061018] hover:brightness-110 whitespace-nowrap cursor-pointer"
                    >
                      <Lightbulb className="w-4 h-4" />
                      {getNextCoachingPromptLabel(
                        hintsRevealed,
                        isSelectAll,
                        lockedCorrectMulti.length,
                        targetMeanings.length,
                        attemptsLeft
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="mode1-confirm-giveup-btn"
                    data-sfx="custom"
                    onClick={handleGiveUpLoss}
                    className={`squircle-btn inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium border whitespace-nowrap cursor-pointer ${
                      isSelectAll && lockedCorrectMulti.length > 0
                        ? 'text-[#fde68a] bg-[#f59e0b]/15 hover:bg-[#f59e0b]/25 border-[#f59e0b]/40'
                        : 'text-[#fda4af] bg-[#f43f5e]/15 hover:bg-[#f43f5e]/25 border-[#f43f5e]/35'
                    }`}
                  >
                    {isSelectAll && lockedCorrectMulti.length > 0
                      ? `Claim Partial Credit (${lockedCorrectMulti.length}/${targetMeanings.length})`
                      : 'Reveal Answer (0 pts)'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* LIVE PROJECT AI.RI 2.0 CONVERSATIONAL COMPANION & 4-STEP PERSONALIZED COACHING */}
          {(airiSpeech || airiThinking?.active) && (
            <AiriCompanion
              outfit={activeAiriOutfit}
              onSelectOutfit={handleSelectAiriOutfit}
              speech={airiSpeech}
              thinking={airiThinking}
              reactionNonce={airiNonce}
              coachingNotes={coachingNotes}
              knowledgeBadge={currentKnowledge?.knowledgeBadge}
              nextPromptLabel={getNextCoachingPromptLabel(
                hintsRevealed,
                isSelectAll,
                lockedCorrectMulti.length,
                targetMeanings.length,
                attemptsLeft
              )}
              maxHints={AIRI_MAX_COACHING_STEPS}
              hintsAllowed={hintsAllowed}
              canRequestHint={!resolved && hintsAllowed && hintsRevealed < AIRI_MAX_COACHING_STEPS}
              onRequestHint={handleDirectHint}
              canEliminateNoise={canEliminateNoise}
              onEliminateNoise={handleEliminateNoise}
              eliminatedCount={airiEliminatedChoices.length}
              onRecallNote={(note) => {
                hintAbortRef.current?.abort();
                airiReqSeqRef.current += 1;
                pendingTurnRef.current = null;
                setAiriThinking(null);
                setAiriSpeech(note.speech);
                setAiriNonce((n) => n + 1);
              }}
              attemptsLeft={attemptsLeft}
              hasAttemptedOnce={hasAttemptedOnce}
              resolved={Boolean(resolved)}
              sessionCount={sessionCount}
              onOpenSessionHistory={onOpenSessionHistory}
              engineMeta={airiEngineMeta}
              responseMode={airiResponseMode}
              onToggleResponseMode={handleToggleAiriResponseMode}
            />
          )}

          {/* GOLDEN ACTIVE RECALL FORGE */}
          {resolved && forgeActive && (
            <GoldenTypingBar
              kanji={currentKanji}
              progress={currentProgress}
              dailyStreak={Math.max(1, dailyStreak)}
              onEntryAccepted={handleForgeAccepted}
              onDone={() => setForgeActive(false)}
            />
          )}
        </div>
      </div>
    </div>
  );
}
