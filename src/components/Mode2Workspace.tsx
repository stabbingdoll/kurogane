import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Brain,
  CheckCircle2,
  Compass,
  Eye,
  Flame,
  Gauge,
  Languages,
  Layers,
  Lightbulb,
  Lock,
  Play,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  SplitSquareHorizontal,
  Timer,
  Trophy,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  BETA_MODE2_CARDS,
  BetaMode2Card,
  BetaSceneKey,
  BetaSentenceToken,
  BetaTone,
  CHIBI_STREAK_TARGET,
  ChibiMood,
  extractRealKnownKanji,
  findAtomicBlankCompoundIndices,
  resolveBetaTokenDisplay,
  resolveChibiMood,
  SameKanjiStreak,
  sanitizeRomajiDisplay,
  updateSameKanjiStreak,
} from '../data/betaMode2Mock';
import {
  ALL_STARTER_WORDS,
  buildCharacterWordMode2Card,
  CHARACTER_WORD_BANKS,
  CharacterWordEntry,
  STARTER_CHARACTER_WORLDS,
} from '../data/characterWorlds/characterWorlds';
import {
  buildR2SceneUrl,
  fetchR2LiveManifest,
  loadCachedR2LiveKeys,
  saveCachedR2LiveKeys,
  uploadLocalScenesToR2ViaApi,
} from '../data/characterWorlds/r2Scenes';
import {
  DEFAULT_SCENE_FALLBACK_GRADIENT,
  getSceneAsset,
  SCENE_IMAGE_MAP,
} from '../data/characterWorlds/sceneAssetRegistry';
import { CharacterSceneSpec, StarterCharacterId } from '../data/characterWorlds/sceneManifest';
import {
  type Aura2UpgradeEvent,
  detectAura2Upgrade,
  evaluateLiveKanjiAura2,
  loadAura2CardTuning,
} from '../engine/aura2Engine';
import { CONDENSED_ESSENCES, getMaxTier } from '../engine/auraEssencePrototype';
import { COGNITIVE_STATES } from '../engine/viterbiCognitiveEngine';
import {
  buildMode2StudyActionPlan,
  computeMode2AdaptiveProfile,
  computeMode2PromotionStatus,
} from '../engine/mode2AdaptiveEngine';
import { accountLevel, careerStatus } from '../engine/masteryCareer';
import {
  computeChoiceDifficultyMultiplier,
  computeChoiceParMs,
  evaluateKanjiPsychometrics,
  evaluateMode2RoundPerformance,
  MODE2_PSYCHOMETRIC_CONFIG,
} from '../engine/mode2Psychometrics';
import { ALL_KANJI, STAGE_METADATA, STAGE_ORDER } from '../data/kanjiCatalog';
import {
  buildJoyoWordEntriesForKanji,
  buildMode2CuratedSessionQueue,
  buildMode2FullJoyoQueue,
  buildMode2KnowledgeNote,
  buildPersonalityWholeWordHint,
  buildRandomizedMode2Choices,
  computeMode2SessionGrade,
  DEFAULT_MODE2_SESSION_CONFIG,
  getEligibleMode25Memories,
  getKanjiVisualStatus,
  getSmartOrderedCuratedCards,
  hasTypedWordInMode1Forge,
  Mode2HeroineFilter,
  Mode2OptionCount,
  Mode2SessionConfig,
  Mode2SessionDifficulty,
  Mode2SessionRoundResult,
  resolveCardCharacterId,
  resolveWordHintEligibility,
  sortHeroineWords,
} from '../engine/mode2SmartEngine';
import {
  applyMode25ReverseOutcome,
  applyMode2PromotionGateResult,
  applyMode2WordMissReenable,
  applyMode2WordOutcome,
} from '../engine/storage';
import {
  playAuraUnlockSound,
  playBonusSound,
  playGradeSound,
  playLoseStreakSound,
  playSound,
  playWinStreakSound,
} from '../engine/soundEngine';
import { PlayerSaveData, StageNumber } from '../types/kanji';
import { kanaToRomaji } from '../utils/japanese';
import { CharacterWorldsFoundation, R2SyncUiState } from './CharacterWorldsFoundation';
import { AuraEvolutionCard } from './ui/AuraEvolutionCard';
import { ChibiOverrideBubble, ChibiSkin, KurohaChibiMascot } from './KurohaChibiMascot';
import { Mode25IntegratedPanel } from './Mode25IntegratedPanel';
import { Mode2PromotionGateModal } from './Mode2PromotionGateModal';
import { Mode2StudyPlanDrawer } from './Mode2StudyPlanDrawer';
import { FlameInteractiveTile } from './ui/FlameButton';
import GlowingEffect from './ui/GlowingEffect';
import { LiquidButton } from './ui/LiquidButton';

export type Mode2WorkspaceTab = 'worlds' | 'play' | 'mode25';
type Mode2PlayPhase = 'setup' | 'playing' | 'summary';

const MODE2_SESSION_PREFS_KEY = 'kurogane_mode2_session_prefs_v1';
const MODE2_ROUND_OPTIONS = [5, 8, 10, 15, 20] as const;

function loadMode2SessionPrefs(): Mode2SessionConfig {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return DEFAULT_MODE2_SESSION_CONFIG;
    }
    const raw = window.localStorage.getItem(MODE2_SESSION_PREFS_KEY);
    if (!raw) return DEFAULT_MODE2_SESSION_CONFIG;
    const parsed = JSON.parse(raw) as Partial<Mode2SessionConfig>;
    const allowedRounds = new Set<number>(MODE2_ROUND_OPTIONS);
    const roundCount = allowedRounds.has(Number(parsed.roundCount))
      ? Number(parsed.roundCount)
      : DEFAULT_MODE2_SESSION_CONFIG.roundCount;
    const difficulty: Mode2SessionDifficulty =
      parsed.difficulty === 'guided' || parsed.difficulty === 'adaptive' || parsed.difficulty === 'hard'
        ? parsed.difficulty
        : DEFAULT_MODE2_SESSION_CONFIG.difficulty;
    const optionCount: Mode2OptionCount = parsed.optionCount === 18 ? 18 : 12;
    const heroineFilter: Mode2HeroineFilter =
      parsed.heroineFilter === 'kuroha' ||
      parsed.heroineFilter === 'hina' ||
      parsed.heroineFilter === 'shiori' ||
      parsed.heroineFilter === 'full_joyo'
        ? parsed.heroineFilter
        : 'all';
    const rawStage = Number(parsed.joyoStageFilter ?? 0);
    const joyoStageFilter: StageNumber | 0 =
      rawStage >= 1 && rawStage <= 7 ? (rawStage as StageNumber) : 0;
    const tone: BetaTone = parsed.tone === 'polite' ? 'polite' : 'casual';
    return {
      roundCount,
      difficulty,
      optionCount,
      heroineFilter,
      joyoStageFilter,
      tone,
      autoHiragana: Boolean(parsed.autoHiragana),
      smartChunking: Boolean(parsed.smartChunking),
      showRomaji: typeof parsed.showRomaji === 'boolean' ? parsed.showRomaji : true,
    };
  } catch {
    return DEFAULT_MODE2_SESSION_CONFIG;
  }
}

function saveMode2SessionPrefs(cfg: Mode2SessionConfig): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(MODE2_SESSION_PREFS_KEY, JSON.stringify(cfg));
    }
  } catch {
    // Ignore storage errors gracefully
  }
}

interface Mode2SolveFeedback {
  baseScore: number;
  speedBonus: number;
  score: number;
  xpEarned: number;
  lost: boolean;
  gaveUp: boolean;
  stageXpCapped: boolean;
  enhancedBonus: boolean;
  choiceMultiplier: number;
  elapsedMs: number;
  parMs: number;
  paceRatio: number;
  ratingLabel: string;
  wasClean: boolean;
  wasDrillReplay: boolean;
}

interface Mode2WorkspaceProps {
  save: PlayerSaveData;
  promotion?: React.ReactNode;
  initialTab?: Mode2WorkspaceTab;
  initialFocusKanjiChar?: string | null;
  onRecordMode2Outcome: (params: Parameters<typeof applyMode2WordOutcome>[1]) => void;
  onRecordMode2Miss: (wordKey: string) => void;
  onRecordMode25Outcome: (params: Parameters<typeof applyMode25ReverseOutcome>[1]) => void;
  onRecordMode2PromotionGate: (params: Parameters<typeof applyMode2PromotionGateResult>[1]) => void;
  onCompleteMode2Session?: (params: {
    rounds: number;
    averageScore: number;
    perfectCount: number;
    totalPoints: number;
    xpEarned: number;
    lostCount?: number;
    grade?: string;
    avgMisses?: number;
  }) => void;
  onCompleteMode25Session?: (params: {
    rounds: number;
    averageScore: number;
    perfectCount: number;
    totalPoints: number;
    xpEarned: number;
    lostCount?: number;
    grade?: string;
    avgMisses?: number;
  }) => void;
  onExit: () => void;
}

/**
 * Production Mode 2.0 & Mode 2.5 Mainframe Workspace:
 * - Saves live into PlayerSaveData alongside Mode 1 progress
 * - Full Native Kanji & Romaji ON by default; always synced to live save
 * - Silent Adaptive Analytics (Enhanced No-Aid +50% XP, Speed Calibration, Struggling Coaching & Study Plan)
 * - Type-Bar Promotion Gate for Mode 2 Mastery Stages & Mode-2-Exclusive Aura tiers II–V
 * - Integrated Mode 2.5 Reverse Synthesis with cross-mode Mode 2.0 handoff
 */
export function Mode2Workspace({
  save,
  promotion,
  initialTab = 'worlds',
  initialFocusKanjiChar = null,
  onRecordMode2Outcome,
  onRecordMode2Miss,
  onRecordMode25Outcome,
  onRecordMode2PromotionGate,
  onCompleteMode2Session,
  onCompleteMode25Session,
  onExit,
}: Mode2WorkspaceProps) {
  const [activeTab, setActiveTab] = useState<Mode2WorkspaceTab>(initialTab);
  const [sessionConfig, setSessionConfig] = useState<Mode2SessionConfig>(() =>
    loadMode2SessionPrefs()
  );
  const [playPhase, setPlayPhase] = useState<Mode2PlayPhase>('setup');
  const [curatedOrder, setCuratedOrder] = useState<BetaMode2Card[]>(() =>
    buildMode2CuratedSessionQueue(save, loadMode2SessionPrefs().roundCount, loadMode2SessionPrefs().heroineFilter)
  );
  const [cardIndex, setCardIndex] = useState(0);
  const [dynamicQueue, setDynamicQueue] = useState<CharacterWordEntry[] | null>(null);
  const [dynamicIndex, setDynamicIndex] = useState(0);
  const [sessionOriginLabel, setSessionOriginLabel] = useState<string>('Custom Living Context');

  // Contained session grading & live XP telemetry
  const [sessionResults, setSessionResults] = useState<Mode2SessionRoundResult[]>([]);
  const [lastSolveFeedback, setLastSolveFeedback] = useState<Mode2SolveFeedback | null>(null);
  const [sessionStartXp, setSessionStartXp] = useState<number>(save.totalXp);
  const [sessionNonce, setSessionNonce] = useState(0);
  const [drillNonce, setDrillNonce] = useState(0);
  const [drillingCurrentCard, setDrillingCurrentCard] = useState(false);

  // Live learner reading settings (initialized from persisted session config)
  const [autoHiragana, setAutoHiragana] = useState(() => loadMode2SessionPrefs().autoHiragana);
  const [tone, setTone] = useState<BetaTone>(() => loadMode2SessionPrefs().tone);
  const [smartChunking, setSmartChunking] = useState(() => loadMode2SessionPrefs().smartChunking);
  const [showRomaji, setShowRomaji] = useState(() => loadMode2SessionPrefs().showRomaji);

  const updateSessionConfig = (patch: Partial<Mode2SessionConfig>) => {
    setSessionConfig((prev) => {
      const next = { ...prev, ...patch };
      saveMode2SessionPrefs(next);
      return next;
    });
    if (typeof patch.autoHiragana === 'boolean') setAutoHiragana(patch.autoHiragana);
    if (patch.tone) setTone(patch.tone);
    if (typeof patch.smartChunking === 'boolean') setSmartChunking(patch.smartChunking);
    if (typeof patch.showRomaji === 'boolean') setShowRomaji(patch.showRomaji);
  };

  // Per-card interaction state
  const [wrongChars, setWrongChars] = useState<string[]>([]);
  const [shakeChar, setShakeChar] = useState<string | null>(null);
  const [solved, setSolved] = useState(false);
  const [roundLost, setRoundLost] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [justBrightened, setJustBrightened] = useState(false);
  const [cardBurstKey, setCardBurstKey] = useState(0);
  const [evolutionBanner, setEvolutionBanner] = useState<Aura2UpgradeEvent | null>(null);
  const cardTuning = useMemo(() => loadAura2CardTuning(), []);
  const [peekedToken, setPeekedToken] = useState<BetaSentenceToken | null>(null);
  const [imgError, setImgError] = useState<Record<string, boolean>>({});
  const [r2ImgError, setR2ImgError] = useState<Record<string, boolean>>({});
  const [r2LiveKeys, setR2LiveKeys] = useState<Set<string>>(() => loadCachedR2LiveKeys());
  const [r2SyncState, setR2SyncState] = useState<R2SyncUiState>({
    syncing: false,
    message: null,
    isError: false,
  });
  const [forcedR2OverrideUrl, setForcedR2OverrideUrl] = useState<string | null>(null);
  const cardStartedAtRef = useRef<number>(Date.now());

  // Chibi mascot reactive state + dynamic wrong-pulse controller (wrong ALWAYS overrides active hint)
  const [chibiSkin, setChibiSkin] = useState<ChibiSkin>('kuroha');
  const [sameKanjiStreak, setSameKanjiStreak] = useState<SameKanjiStreak | null>(null);
  const [manualChibiMood, setManualChibiMood] = useState<ChibiMood | null>(null);
  const [wrongPulseActive, setWrongPulseActive] = useState(false);
  const [chibiReactionNonce, setChibiReactionNonce] = useState(0);
  const wrongPulseTimerRef = useRef<number | null>(null);

  // Adaptive coaching, dynamic aid, Study Plan drawer & Promotion Gate modal state
  const [dynamicAidPref, setDynamicAidPref] = useState(true);
  const [studyPlanOpen, setStudyPlanOpen] = useState(false);
  const [dismissedCoachCardId, setDismissedCoachCardId] = useState<string | null>(null);
  const [promotionModalChar, setPromotionModalChar] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (wrongPulseTimerRef.current !== null) {
        window.clearTimeout(wrongPulseTimerRef.current);
      }
    };
  }, []);

  const earnedMode25Count = useMemo(() => getEligibleMode25Memories(save).length, [save]);
  const knownKanji = useMemo(() => extractRealKnownKanji(save.progress), [save.progress]);
  const { rankInfo: liveRankInfo, level } = useMemo(() => careerStatus(save), [save]);
  const startLevel = accountLevel(sessionStartXp);

  const activeTotalRounds = dynamicQueue ? dynamicQueue.length : curatedOrder.length;
  const activeRoundIndex = dynamicQueue ? dynamicIndex : cardIndex;

  const activeDynamicWord =
    dynamicQueue && dynamicQueue[dynamicIndex] ? dynamicQueue[dynamicIndex] : null;

  const previewTargetChar = activeDynamicWord
    ? activeDynamicWord.kanjiChars[0] ?? activeDynamicWord.word[0]
    : (curatedOrder[cardIndex] ?? BETA_MODE2_CARDS[0]).targetChar;

  const adaptiveProfile = useMemo(
    () => computeMode2AdaptiveProfile(save.progress[previewTargetChar]),
    [save.progress, previewTargetChar]
  );

  const card: BetaMode2Card = useMemo(() => {
    if (activeDynamicWord) {
      const tierForBuild: 1 | 2 =
        sessionConfig.difficulty === 'hard'
          ? 2
          : sessionConfig.difficulty === 'guided'
            ? 1
            : adaptiveProfile.sentenceTier;
      const built = buildCharacterWordMode2Card(
        activeDynamicWord,
        dynamicIndex + 1 + sessionNonce * 13,
        r2LiveKeys,
        tierForBuild
      );
      return forcedR2OverrideUrl ? { ...built, r2ImageUrl: forcedR2OverrideUrl } : built;
    }
    return curatedOrder[cardIndex] ?? BETA_MODE2_CARDS[0];
  }, [
    activeDynamicWord,
    dynamicIndex,
    curatedOrder,
    cardIndex,
    r2LiveKeys,
    forcedR2OverrideUrl,
    adaptiveProfile.sentenceTier,
    sessionConfig.difficulty,
    sessionNonce,
  ]);
  const variant = card.variants[tone];
  const cardCharacterId = useMemo(() => resolveCardCharacterId(card), [card]);

  // Properly randomized & expanded kanji choices (12 = 2× or 18 = 3×) via Fisher-Yates every round/drill
  const randomizedChoices = useMemo(
    () => buildRandomizedMode2Choices(card, sessionConfig.optionCount),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [card, sessionConfig.optionCount, sessionNonce, activeRoundIndex, drillNonce]
  );

  // Keep chibi skin naturally synced to the active heroine when moving cards
  useEffect(() => {
    setChibiSkin(cardCharacterId);
    cardStartedAtRef.current = Date.now();
  }, [card.id, cardCharacterId, activeRoundIndex, drillNonce]);

  const knowledgeNote = useMemo(() => buildMode2KnowledgeNote(card, save), [card, save]);
  const hintEligibility = useMemo(() => resolveWordHintEligibility(card, save), [card, save]);
  const promoStatus = useMemo(
    () => computeMode2PromotionStatus(save.progress[card.targetChar]),
    [save.progress, card.targetChar]
  );
  const studyPlan = useMemo(
    () => buildMode2StudyActionPlan(save, card.targetChar),
    [save, card.targetChar]
  );
  const personalityHint = useMemo(
    () => buildPersonalityWholeWordHint(card, cardCharacterId),
    [card, cardCharacterId]
  );
  const targetVisualStatus = useMemo(
    () => getKanjiVisualStatus(card.targetChar, save),
    [card.targetChar, save]
  );
  const targetAura2 = useMemo(
    () => evaluateLiveKanjiAura2(card.targetChar, save.progress[card.targetChar]),
    [card.targetChar, save.progress]
  );
  const targetAura2Accent = useMemo(() => {
    if (targetAura2.dominantAuraId) {
      return CONDENSED_ESSENCES[targetAura2.dominantAuraId].primaryHex;
    }
    return targetVisualStatus.accentHex;
  }, [targetAura2, targetVisualStatus.accentHex]);
  const targetViterbiState = COGNITIVE_STATES[targetAura2.viterbi.currentState];
  const targetPsychometrics = useMemo(
    () => evaluateKanjiPsychometrics(save.progress[card.targetChar]),
    [save.progress, card.targetChar]
  );
  const roundEnded = solved || roundLost;
  const maxAttempts = MODE2_PSYCHOMETRIC_CONFIG.maxAttempts;
  const attemptsRemaining = Math.max(0, maxAttempts - wrongChars.length);
  const activeParMs = useMemo(
    () => computeChoiceParMs(randomizedChoices.length),
    [randomizedChoices.length]
  );
  const activeChoiceMultiplier = useMemo(
    () => computeChoiceDifficultyMultiplier(randomizedChoices.length),
    [randomizedChoices.length]
  );

  // Ready promotion trials across the user's save (surfaced on setup & summary)
  const readyPromotionChars = useMemo(() => {
    const out: string[] = [];
    for (const [ch, prog] of Object.entries(save.progress)) {
      if (computeMode2PromotionStatus(prog).promotionReady) {
        out.push(ch);
      }
    }
    return out;
  }, [save.progress]);

  // Heroine curated scene counts for setup selector
  const curatedCountByHeroine = useMemo(() => {
    const counts: Record<Mode2HeroineFilter, number> = {
      all: BETA_MODE2_CARDS.length,
      kuroha: 0,
      hina: 0,
      shiori: 0,
      full_joyo: ALL_KANJI.length,
    };
    for (const c of BETA_MODE2_CARDS) {
      counts[resolveCardCharacterId(c)] += 1;
    }
    return counts;
  }, []);

  // Difficulty & Adaptive aid enforcement:
  // - Hard mode forces Zero-Aid Enhanced Challenge on every round (+50% Bonus XP on clean solves)
  // - Adaptive mode lets silent analytics trigger Enhanced Challenge or Recovery Dynamic Aid automatically
  // - Guided mode keeps aids unlocked so learners can study at a relaxed pace
  const isManualHardMode = sessionConfig.difficulty === 'hard';
  const isAdaptiveEnhanced =
    sessionConfig.difficulty === 'adaptive' && adaptiveProfile.isEnhancedChallenge;
  const isEnhancedLocked = (isManualHardMode || isAdaptiveEnhanced) && !roundEnded;
  const effectiveAutoHiragana = isEnhancedLocked ? false : autoHiragana;
  const effectiveShowRomaji = isEnhancedLocked
    ? false
    : sessionConfig.difficulty === 'adaptive' && dynamicAidPref && adaptiveProfile.isStruggling
      ? true
      : showRomaji;
  const effectiveCanUseHint = isEnhancedLocked
    ? false
    : sessionConfig.difficulty === 'guided'
      ? true
      : (dynamicAidPref && adaptiveProfile.isStruggling) || hintEligibility.canUseHint;
  const showCoachingCard =
    !roundEnded &&
    !isManualHardMode &&
    dismissedCoachCardId !== card.id &&
    (adaptiveProfile.isStruggling || wrongChars.length >= 2);

  // Live session stats derived from sessionResults
  const sessionGrade = useMemo(
    () => computeMode2SessionGrade(sessionResults),
    [sessionResults]
  );
  const currentSessionStreak = useMemo(() => {
    let s = 0;
    for (let i = sessionResults.length - 1; i >= 0; i--) {
      if (!sessionResults[i].lost && sessionResults[i].wrongAttempts === 0) s += 1;
      else break;
    }
    return s;
  }, [sessionResults]);

  const sceneAsset = getSceneAsset(card.sceneKey);
  const activeR2Url =
    card.r2ImageUrl && !r2ImgError[card.r2ImageUrl] ? card.r2ImageUrl : null;
  const activeArtworkSrc = activeR2Url ?? sceneAsset?.image ?? null;
  const hasSceneArtwork = Boolean(activeArtworkSrc);

  const liveChibiMood: ChibiMood = useMemo(() => {
    return resolveChibiMood({
      solved,
      wrongCount: wrongChars.length,
      targetChar: card.targetChar,
      sameKanjiStreak,
      showHint: showHint && !isEnhancedLocked,
      hintMode: 'explain',
      wrongPulseActive,
    });
  }, [
    showHint,
    isEnhancedLocked,
    solved,
    wrongChars.length,
    card.targetChar,
    sameKanjiStreak,
    wrongPulseActive,
  ]);

  const activeChibiMood: ChibiMood = manualChibiMood ?? liveChibiMood;

  const chibiOverrideBubble: ChibiOverrideBubble | null = useMemo(() => {
    // On a round loss, offer a supportive comeback line in the heroine's voice
    if (roundLost && manualChibiMood === null) {
      if (cardCharacterId === 'kuroha') {
        return {
          jp: `大丈夫ですわ。答えは「${card.targetChar}」——次で必ず取り返しましょう♪`,
          en: `Do not be discouraged — the answer was 「${card.targetChar}」 (${card.featuredWord}). Let us reclaim it cleanly next round.`,
          tag: 'Round Lost · 0 pts · Hint Restored',
        };
      }
      if (cardCharacterId === 'hina') {
        return {
          jp: `どんまいどんまい！正解は「${card.targetChar}」だよ〜次は絶対いけるって！`,
          en: `No worries! It was 「${card.targetChar}」 (${card.featuredWord}) — we logged it so you can crush the rematch!`,
          tag: 'Round Lost · 0 pts · Hint Restored',
        };
      }
      return {
        jp: `え、えっと…正解は「${card.targetChar}」。失敗データは記憶定着の起爆剤だから、次で回収しよう…！`,
        en: `U-um, it was 「${card.targetChar}」 (${card.featuredWord}). A logged lapse sharpens next recall — we'll get the comeback.`,
        tag: 'Round Lost · 0 pts · Hint Restored',
      };
    }
    // Never mask a wrong-answer reaction bubble with an active hint bubble
    if (wrongPulseActive) return null;
    if (showHint && !roundEnded && !isEnhancedLocked && manualChibiMood === null) {
      return {
        jp: personalityHint.jpIntro,
        en: personalityHint.clueEn,
        tag: `${personalityHint.slangTag} · 0 pt deduction`,
      };
    }
    return null;
  }, [
    roundLost,
    roundEnded,
    cardCharacterId,
    card.targetChar,
    card.featuredWord,
    wrongPulseActive,
    showHint,
    isEnhancedLocked,
    manualChibiMood,
    personalityHint,
  ]);

  const atomicCompoundIndices = useMemo(
    () => findAtomicBlankCompoundIndices(variant.tokens, card.featuredWord),
    [variant.tokens, card.featuredWord]
  );

  const isVerifiedForgedWord = useMemo(
    () => hasTypedWordInMode1Forge(card.featuredWord, card.targetChar, save),
    [card.featuredWord, card.targetChar, save]
  );

  const softenedCount = useMemo(() => {
    return variant.tokens.filter((t, idx) => {
      const res = resolveBetaTokenDisplay(
        t,
        knownKanji,
        effectiveAutoHiragana,
        null,
        atomicCompoundIndices.has(idx)
      );
      return res.softenedFromKanji;
    }).length;
  }, [variant.tokens, knownKanji, effectiveAutoHiragana, atomicCompoundIndices]);

  const resetCardState = (isDrill = false) => {
    if (wrongPulseTimerRef.current !== null) {
      window.clearTimeout(wrongPulseTimerRef.current);
      wrongPulseTimerRef.current = null;
    }
    setWrongChars([]);
    setShakeChar(null);
    setWrongPulseActive(false);
    setSolved(false);
    setRoundLost(false);
    setShowHint(false);
    setJustBrightened(false);
    setEvolutionBanner(null);
    setLastSolveFeedback(null);
    setPeekedToken(null);
    setManualChibiMood(null);
    setDrillingCurrentCard(isDrill);
    if (isDrill) {
      setDrillNonce((n) => n + 1);
    }
    cardStartedAtRef.current = Date.now();
  };

  const beginFreshSessionTracking = (originLabel: string) => {
    setSessionOriginLabel(originLabel);
    setSessionResults([]);
    setLastSolveFeedback(null);
    setSameKanjiStreak(null);
    setSessionStartXp(save.totalXp);
    setSessionNonce((n) => n + 1);
    setDrillNonce(0);
    setDrillingCurrentCard(false);
    setPlayPhase('playing');
    resetCardState(false);
  };

  const startConfiguredSession = (overrideConfig?: Mode2SessionConfig) => {
    const cfg = overrideConfig ?? sessionConfig;
    const diffLabel =
      cfg.difficulty === 'hard'
        ? 'Hard · Zero Aids'
        : cfg.difficulty === 'guided'
          ? 'Guided'
          : 'Adaptive';

    if (cfg.heroineFilter === 'full_joyo') {
      const stageFilter = cfg.joyoStageFilter ?? 0;
      const joyoQueue = buildMode2FullJoyoQueue(save, cfg.roundCount, stageFilter);
      if (joyoQueue.length > 0) {
        const stageTag =
          stageFilter !== 0
            ? STAGE_METADATA[stageFilter].title.split(' · ')[0]
            : `All ${ALL_KANJI.length.toLocaleString()} Jōyō`;
        setDynamicQueue(joyoQueue);
        setDynamicIndex(0);
        setForcedR2OverrideUrl(null);
        setChibiSkin(joyoQueue[0].characterId);
        beginFreshSessionTracking(`Full Jōyō (${stageTag}) · ${diffLabel}`);
        setActiveTab('play');
        return;
      }
    }

    const queue = buildMode2CuratedSessionQueue(save, cfg.roundCount, cfg.heroineFilter);
    const safeQueue =
      queue.length > 0 ? queue : getSmartOrderedCuratedCards(save).slice(0, cfg.roundCount);
    setDynamicQueue(null);
    setDynamicIndex(0);
    setCuratedOrder(safeQueue);
    setCardIndex(0);
    setForcedR2OverrideUrl(null);
    if (safeQueue[0]) {
      setChibiSkin(resolveCardCharacterId(safeQueue[0]));
    }
    const heroineLabel =
      cfg.heroineFilter === 'all' || cfg.heroineFilter === 'full_joyo'
        ? 'All Bishoujo'
        : STARTER_CHARACTER_WORLDS[cfg.heroineFilter].name;
    beginFreshSessionTracking(`${heroineLabel} · ${diffLabel}`);
    setActiveTab('play');
  };

  const startContainedDynamicSession = (
    words: CharacterWordEntry[],
    originLabel: string,
    forcedR2Url: string | null = null
  ) => {
    if (words.length === 0) return;
    const capped = words.slice(0, Math.max(1, sessionConfig.roundCount));
    setDynamicQueue(capped);
    setDynamicIndex(0);
    setForcedR2OverrideUrl(forcedR2Url);
    setChibiSkin(capped[0].characterId);
    beginFreshSessionTracking(originLabel);
    setActiveTab('play');
  };

  const finishActiveSession = (finalResults: Mode2SessionRoundResult[]) => {
    const summary = computeMode2SessionGrade(finalResults);
    setPlayPhase('summary');
    playGradeSound(summary.grade);
    if (onCompleteMode2Session && finalResults.length > 0) {
      onCompleteMode2Session({
        rounds: summary.totalRounds,
        averageScore: summary.averageScore,
        perfectCount: summary.cleanCount,
        totalPoints: summary.totalPoints,
        xpEarned: summary.totalXpEarned,
        lostCount: summary.lostCount,
        grade: summary.grade,
        avgMisses: summary.avgMissesPerRound,
      });
    }
  };

  // Auto-sync live Cloudflare R2 scenes silently once on mount
  useEffect(() => {
    let active = true;
    void fetchR2LiveManifest().then((result) => {
      if (!active || !result.ok) return;
      const nextSet = new Set(result.keys);
      setR2LiveKeys(nextSet);
      saveCachedR2LiveKeys(nextSet);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSyncR2 = async () => {
    setR2SyncState({ syncing: true, message: null, isError: false });
    const result = await fetchR2LiveManifest();
    if (result.ok) {
      const nextSet = new Set(result.keys);
      setR2LiveKeys(nextSet);
      saveCachedR2LiveKeys(nextSet);
      setR2ImgError({});
      setR2SyncState({
        syncing: false,
        message:
          result.keys.length > 0
            ? `Synced ${result.keys.length} live scene(s) from Cloudflare R2.`
            : 'Connected to scenes/manifest.json on R2 (0 scenes listed yet).',
        isError: false,
      });
    } else {
      setR2SyncState({
        syncing: false,
        message: result.error || 'Unable to sync scenes/manifest.json from R2.',
        isError: true,
      });
    }
  };

  const handleUploadLocalToR2 = async (scope: 'all' | StarterCharacterId = 'all') => {
    setR2SyncState({
      syncing: true,
      message: 'Uploading local pixel art to Cloudflare R2…',
      isError: false,
    });
    const result = await uploadLocalScenesToR2ViaApi(scope);
    if (result.ok) {
      const nextSet = new Set(result.manifestKeys);
      setR2LiveKeys(nextSet);
      saveCachedR2LiveKeys(nextSet);
      setR2ImgError({});
      setR2SyncState({
        syncing: false,
        message: `Uploaded ${result.uploadedCount} scene(s) to R2 (${result.manifestKeys.length} live in manifest${result.publicCdnReachable ? ' · CDN verified' : ''}).`,
        isError: false,
      });
    } else {
      setR2SyncState({
        syncing: false,
        message: result.error || 'Unable to upload local scenes to R2.',
        isError: true,
      });
    }
  };

  const handlePlayWordInMode2 = (word: CharacterWordEntry, queue: CharacterWordEntry[]) => {
    const startIdx = Math.max(
      0,
      queue.findIndex((item) => item.id === word.id)
    );
    const rotated = [...queue.slice(startIdx), ...queue.slice(0, startIdx)];
    const heroine = STARTER_CHARACTER_WORLDS[word.characterId].name;
    startContainedDynamicSession(rotated, `${heroine} Word Session`);
  };

  const handlePlayHeroineDeck = (characterId: StarterCharacterId) => {
    // Smart Prioritization: words with kanji the player already knows come FIRST
    const bank = sortHeroineWords(CHARACTER_WORD_BANKS[characterId], 'smart_priority', save);
    const heroine = STARTER_CHARACTER_WORLDS[characterId].name;
    startContainedDynamicSession(bank, `${heroine} Smart Deck`);
  };

  const handlePreviewGeneratedScene = (
    sceneKey: BetaSceneKey,
    characterId: StarterCharacterId
  ) => {
    const allSmart = getSmartOrderedCuratedCards(save);
    const curatedMatch = allSmart.find((c) => c.sceneKey === sceneKey);
    if (curatedMatch) {
      const rest = allSmart.filter(
        (c) => c.id !== curatedMatch.id && resolveCardCharacterId(c) === characterId
      );
      const sessionCards = [curatedMatch, ...rest].slice(0, sessionConfig.roundCount);
      setDynamicQueue(null);
      setDynamicIndex(0);
      setCuratedOrder(sessionCards);
      setCardIndex(0);
      setForcedR2OverrideUrl(null);
      setChibiSkin(characterId);
      beginFreshSessionTracking(`${STARTER_CHARACTER_WORLDS[characterId].name} Scene Session`);
      setActiveTab('play');
      return;
    }
    handlePlayHeroineDeck(characterId);
  };

  const handlePreviewR2Scene = (scene: CharacterSceneSpec) => {
    const bank = CHARACTER_WORD_BANKS[scene.characterId];
    const pillarWords = bank.filter((w) => w.pillar === scene.pillar);
    const queue = sortHeroineWords(
      pillarWords.length > 0 ? pillarWords : bank,
      'smart_priority',
      save
    );
    const heroine = STARTER_CHARACTER_WORLDS[scene.characterId].name;
    startContainedDynamicSession(
      queue,
      `${heroine} · ${scene.title}`,
      buildR2SceneUrl(scene.r2ObjectKey)
    );
  };

  const handleReviewKanjiInMode2 = (kanjiChar: string) => {
    const joyoEntries = buildJoyoWordEntriesForKanji(kanjiChar, 3);
    if (joyoEntries.length > 0) {
      startContainedDynamicSession(joyoEntries, `Kanji Focus 「${kanjiChar}」`);
      return;
    }
    const allSmart = getSmartOrderedCuratedCards(save);
    const matched = allSmart.find((c) => c.targetChar === kanjiChar);
    if (matched) {
      const rest = allSmart.filter((c) => c.id !== matched.id);
      setDynamicQueue(null);
      setDynamicIndex(0);
      setCuratedOrder([matched, ...rest].slice(0, sessionConfig.roundCount));
      setCardIndex(0);
      setForcedR2OverrideUrl(null);
      setChibiSkin(resolveCardCharacterId(matched));
      beginFreshSessionTracking(`Kanji Focus 「${kanjiChar}」`);
    }
    setActiveTab('play');
  };

  // Auto-launch targeted Mode 2 practice when invoked directly from the Kanji Codex for ANY kanji
  const appliedInitialFocusRef = useRef<string | null>(null);
  useEffect(() => {
    if (!initialFocusKanjiChar || appliedInitialFocusRef.current === initialFocusKanjiChar) return;
    appliedInitialFocusRef.current = initialFocusKanjiChar;
    handleReviewKanjiInMode2(initialFocusKanjiChar);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFocusKanjiChar]);

  const handleStartRecoverySet = (kanjiChars: string[]) => {
    const targetSet = new Set(kanjiChars);
    const matches = ALL_STARTER_WORDS.filter((w) =>
      w.kanjiChars.some((ch) => targetSet.has(ch))
    );
    setStudyPlanOpen(false);
    if (matches.length > 0) {
      const ordered = sortHeroineWords(matches, 'smart_priority', save).slice(
        0,
        Math.min(12, sessionConfig.roundCount)
      );
      startContainedDynamicSession(ordered, 'Adaptive Recovery Set');
      return;
    }
    const synthesized = kanjiChars.flatMap((ch) => buildJoyoWordEntriesForKanji(ch, 1));
    if (synthesized.length > 0) {
      startContainedDynamicSession(synthesized.slice(0, 12), 'Adaptive Recovery Set');
    }
  };

  const handleRematchLostKanji = (lostChars: string[]) => {
    if (lostChars.length === 0) return;
    const targetSet = new Set(lostChars);
    const curatedMatches = getSmartOrderedCuratedCards(save).filter((c) =>
      targetSet.has(c.targetChar)
    );
    if (curatedMatches.length === lostChars.length) {
      setDynamicQueue(null);
      setDynamicIndex(0);
      setCuratedOrder(curatedMatches);
      setCardIndex(0);
      setForcedR2OverrideUrl(null);
      setChibiSkin(resolveCardCharacterId(curatedMatches[0]));
      beginFreshSessionTracking(`Lost Kanji Rematch (${curatedMatches.length})`);
      setActiveTab('play');
      return;
    }
    const synthesized = lostChars.flatMap((ch) => buildJoyoWordEntriesForKanji(ch, 1));
    if (synthesized.length > 0) {
      startContainedDynamicSession(synthesized, `Lost Kanji Rematch (${lostChars.length})`);
      return;
    }
    handleStartRecoverySet(lostChars);
  };

  const finalizeMode2Round = (params: {
    wrongCount: number;
    lost: boolean;
    gaveUp: boolean;
  }) => {
    if (wrongPulseTimerRef.current !== null) {
      window.clearTimeout(wrongPulseTimerRef.current);
      wrongPulseTimerRef.current = null;
    }
    setWrongPulseActive(false);

    const elapsedMs = Math.max(400, Date.now() - cardStartedAtRef.current);
    const optionCount = randomizedChoices.length;
    const usedHintThisRound = showHint && !isEnhancedLocked;
    const perf = evaluateMode2RoundPerformance({
      wrongAttempts: params.wrongCount,
      lost: params.lost,
      gaveUp: params.gaveUp,
      usedHint: usedHintThisRound,
      optionCount,
      elapsedMs,
    });

    const beforeAura2 = evaluateLiveKanjiAura2(card.targetChar, save.progress[card.targetChar]);
    const wordKey = `${cardCharacterId}:${card.featuredWord}`;
    const outcomeParams = {
      wordKey,
      targetChar: card.targetChar,
      characterId: cardCharacterId,
      word: card.featuredWord,
      reading: card.featuredWordReading,
      meaning: card.featuredWordMeaning,
      pillar: activeDynamicWord?.pillar ?? card.sceneKey ?? 'context',
      register: tone,
      wrongAttempts: params.wrongCount,
      usedHint: usedHintThisRound,
      usedRomaji: effectiveShowRomaji,
      elapsedMs,
      sourceCardId: card.id,
      enhancedChallenge: isEnhancedLocked,
      lost: perf.lost,
      gaveUp: perf.gaveUp,
      optionCount,
    };

    const projected = applyMode2WordOutcome(save, outcomeParams);
    const afterAura2 = evaluateLiveKanjiAura2(card.targetChar, projected.progress[card.targetChar]);
    const ev = perf.lost ? null : detectAura2Upgrade(beforeAura2, afterAura2);
    const xpDelta = perf.lost ? 0 : Math.max(0, projected.totalXp - save.totalXp);
    const projectedPromo = computeMode2PromotionStatus(projected.progress[card.targetChar]);
    const enhancedBonus = !perf.lost && isEnhancedLocked && params.wrongCount === 0;

    if (perf.lost) {
      const priorLosses = sessionResults.slice(-2).filter((r) => r.lost).length + 1;
      if (priorLosses >= 2) {
        playLoseStreakSound(priorLosses);
      } else {
        playSound('roundLost');
      }
      setRoundLost(true);
      setSolved(false);
      setSameKanjiStreak(null);
      setJustBrightened(false);
    } else {
      // Compute consecutive win/loss streak context from session results
      let consecutiveWins = 1;
      for (let i = sessionResults.length - 1; i >= 0; i--) {
        if (!sessionResults[i].lost && sessionResults[i].wrongAttempts === 0) consecutiveWins++;
        else break;
      }
      let priorLosses = 0;
      for (let i = sessionResults.length - 1; i >= 0; i--) {
        if (sessionResults[i].lost) priorLosses++;
        else break;
      }
      const nextStreakCount = sameKanjiStreak ? sameKanjiStreak.count + 1 : consecutiveWins;
      const isCleanPerfect = params.wrongCount === 0 && !usedHintThisRound;
      const stackedBonusPts =
        perf.speedBonus +
        (enhancedBonus ? 40 : 0) +
        Math.round(Math.max(0, perf.choiceDifficultyMultiplier - 1) * 85) +
        Math.max(0, consecutiveWins - 1) * 14;

      if (isCleanPerfect) {
        playSound('perfect', { combo: nextStreakCount });
      } else {
        playSound('correct', { combo: nextStreakCount });
      }

      if (priorLosses >= 2) {
        window.setTimeout(() => playSound('streakComeback'), 175);
      } else if (
        consecutiveWins >= 3 &&
        (consecutiveWins === 3 || consecutiveWins === 5 || consecutiveWins === 8 || consecutiveWins >= 12)
      ) {
        window.setTimeout(() => playWinStreakSound(consecutiveWins), 195);
      } else if (stackedBonusPts >= 10 && (perf.speedBonus > 0 || enhancedBonus || consecutiveWins >= 2)) {
        window.setTimeout(() => playBonusSound(stackedBonusPts, nextStreakCount), 165);
      }

      if (ev) {
        setCardBurstKey((k) => k + 1);
        window.setTimeout(() => playAuraUnlockSound(ev.isRare), 300);
      } else if (isCleanPerfect && afterAura2.activeAuraCount > 0) {
        window.setTimeout(() => playSound('auraTrigger'), 300);
      }
      setSolved(true);
      setRoundLost(false);
      setJustBrightened(true);
      setSameKanjiStreak((prev) =>
        updateSameKanjiStreak(prev, card.targetChar, params.wrongCount === 0)
      );
      window.setTimeout(() => setJustBrightened(false), 950);
    }

    setEvolutionBanner(ev);
    setLastSolveFeedback({
      baseScore: perf.baseScore,
      speedBonus: perf.speedBonus,
      score: perf.totalScore,
      xpEarned: xpDelta,
      lost: perf.lost,
      gaveUp: perf.gaveUp,
      stageXpCapped: !perf.lost && xpDelta === 0 && projectedPromo.xpCapped,
      enhancedBonus,
      choiceMultiplier: perf.choiceDifficultyMultiplier,
      elapsedMs,
      parMs: perf.parMs,
      paceRatio: perf.paceRatio,
      ratingLabel: perf.ratingLabel,
      wasClean: !perf.lost && params.wrongCount === 0,
      wasDrillReplay: drillingCurrentCard,
    });

    if (!drillingCurrentCard) {
      const entry: Mode2SessionRoundResult = {
        cardId: card.id,
        targetChar: card.targetChar,
        featuredWord: card.featuredWord,
        reading: card.featuredWordReading,
        meaning: card.featuredWordMeaning,
        characterId: cardCharacterId,
        baseScore: perf.baseScore,
        speedBonus: perf.speedBonus,
        score: perf.totalScore,
        xpEarned: xpDelta,
        wrongAttempts: params.wrongCount,
        lost: perf.lost,
        gaveUp: perf.gaveUp,
        usedHint: usedHintThisRound,
        usedRomaji: effectiveShowRomaji,
        enhancedChallenge: isEnhancedLocked,
        optionCount,
        parMs: perf.parMs,
        paceRatio: perf.paceRatio,
        elapsedMs,
        ratingLabel: perf.ratingLabel,
        auraEvolvedLabel: ev ? `✦ ${ev.headline}` : null,
      };
      setSessionResults((prev) => [...prev, entry]);
    }

    onRecordMode2Outcome(outcomeParams);
  };

  const handleGiveUp = () => {
    // Pretesting effect: "I Don't Know" is strictly gated behind >= 1 real retrieval attempt!
    if (roundEnded || wrongChars.length < 1) return;
    setManualChibiMood(null);
    finalizeMode2Round({
      wrongCount: wrongChars.length,
      lost: true,
      gaveUp: true,
    });
  };

  const handlePickChoice = (char: string) => {
    if (roundEnded || wrongChars.includes(char)) return;
    setManualChibiMood(null);
    if (char === card.targetChar) {
      finalizeMode2Round({
        wrongCount: wrongChars.length,
        lost: false,
        gaveUp: false,
      });
    } else {
      const nextWrong = [...wrongChars, char];
      setSameKanjiStreak(null);
      setWrongChars(nextWrong);
      setShakeChar(char);
      window.setTimeout(() => setShakeChar(null), 320);

      // 3rd wrong attempt -> Round Lost (0 pts, 0 XP)
      if (nextWrong.length >= maxAttempts) {
        finalizeMode2Round({
          wrongCount: nextWrong.length,
          lost: true,
          gaveUp: false,
        });
        return;
      }

      playSound('wrong');
      // Force dynamic wrong-answer chibi reaction (even after opening a hint or on consecutive misses)
      setWrongPulseActive(true);
      setChibiReactionNonce((n) => n + 1);
      if (wrongPulseTimerRef.current !== null) {
        window.clearTimeout(wrongPulseTimerRef.current);
      }
      wrongPulseTimerRef.current = window.setTimeout(() => {
        setWrongPulseActive(false);
        wrongPulseTimerRef.current = null;
      }, 1800);
      // Immediately re-enable hint if this word had previously graduated to locked
      onRecordMode2Miss(`${cardCharacterId}:${card.featuredWord}`);
    }
  };

  const handleNext = () => {
    setForcedR2OverrideUrl(null);
    if (dynamicQueue) {
      if (dynamicIndex + 1 >= dynamicQueue.length) {
        finishActiveSession(sessionResults);
      } else {
        setDynamicIndex((i) => i + 1);
        resetCardState(false);
      }
      return;
    }
    if (cardIndex + 1 >= curatedOrder.length) {
      finishActiveSession(sessionResults);
    } else {
      setCardIndex((i) => i + 1);
      resetCardState(false);
    }
  };

  const handleReplaySameSession = () => {
    if (dynamicQueue) {
      const reshuffled = [...dynamicQueue];
      for (let i = reshuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [reshuffled[i], reshuffled[j]] = [reshuffled[j], reshuffled[i]];
      }
      startContainedDynamicSession(reshuffled, sessionOriginLabel);
    } else {
      startConfiguredSession();
    }
  };

  // Keyboard Enter / Space to advance smoothly once resolved (won or lost)
  useEffect(() => {
    if (activeTab !== 'play' || playPhase !== 'playing' || !roundEnded || promotionModalChar || studyPlanOpen) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Group tokens by phrase chunk when Smart Chunking is toggled on (preserving flat token index)
  const tokenChunks = useMemo(() => {
    const groups: Array<Array<{ tok: BetaSentenceToken; flatIdx: number }>> = [];
    variant.tokens.forEach((tok, flatIdx) => {
      const prevGroup = groups[groups.length - 1];
      if (!prevGroup || prevGroup[0].tok.chunk !== tok.chunk) {
        groups.push([{ tok, flatIdx }]);
      } else {
        prevGroup.push({ tok, flatIdx });
      }
    });
    return groups;
  }, [variant.tokens]);

  return (
    <div
      data-testid="mode2-workspace"
      className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-7 animate-fade-up"
    >
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-3 pb-4 border-b border-white/[0.08] min-w-0">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <button
            type="button"
            data-testid="mode2-exit-btn"
            onClick={onExit}
            className="squircle-btn inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-2 text-xs sm:text-sm text-[#c5cedf] hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Main Menu</span>
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <Layers className="w-4 h-4 text-[#ba9cff] shrink-0" />
              <h1 className="font-[var(--font-display)] text-sm sm:text-lg font-semibold text-white leading-snug truncate">
                Living Bishoujo Worlds &amp; Context
              </h1>
            </div>
            <p className="text-[11px] sm:text-xs text-[#8f99ad] leading-snug line-clamp-2 sm:line-clamp-none">
              Synced live with Kanji Forge · Story Context Sessions &amp; Reverse Recall
            </p>
          </div>
        </div>

        {/* Mode Switcher: Bishoujo Worlds | Story Context | Reverse Recall */}
        <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 rounded-full bg-white/[0.04] backdrop-blur-xl border border-white/[0.10] w-full sm:w-auto shrink-0">
          <button
            type="button"
            data-testid="mode2-tab-worlds"
            aria-label={`Bishoujo Worlds · ${ALL_STARTER_WORDS.length.toLocaleString()} Words`}
            onClick={() => setActiveTab('worlds')}
            className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 text-[11px] sm:text-xs rounded-full transition-all whitespace-nowrap cursor-pointer min-w-0 ${
              activeTab === 'worlds'
                ? 'bg-[#712fff]/40 text-white border border-[#cfb8ff]/45 font-semibold shadow-[inset_0_0_10px_rgba(207,184,255,0.22)]'
                : 'text-[#8994a9] hover:text-white hover:bg-white/[0.05] border border-transparent'
            }`}
          >
            <Compass className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden truncate">Bishoujo</span>
            <span className="hidden sm:inline">{`Bishoujo Worlds · ${ALL_STARTER_WORDS.length.toLocaleString()} Words`}</span>
          </button>
          <button
            type="button"
            data-testid="mode2-tab-play"
            aria-label={
              playPhase === 'playing'
                ? `Story Context (${activeRoundIndex + 1}/${activeTotalRounds})`
                : `Story Context (${sessionConfig.roundCount} rounds)`
            }
            onClick={() => setActiveTab('play')}
            className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 text-[11px] sm:text-xs rounded-full transition-all whitespace-nowrap cursor-pointer min-w-0 ${
              activeTab === 'play'
                ? 'bg-[#712fff]/40 text-white border border-[#cfb8ff]/45 font-semibold shadow-[inset_0_0_10px_rgba(207,184,255,0.22)]'
                : 'text-[#8994a9] hover:text-white hover:bg-white/[0.05] border border-transparent'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden truncate">
              {playPhase === 'playing'
                ? `Story (${activeRoundIndex + 1}/${activeTotalRounds})`
                : 'Story'}
            </span>
            <span className="hidden sm:inline">
              {playPhase === 'playing'
                ? `Story Context · Round ${activeRoundIndex + 1}/${activeTotalRounds}`
                : `Story Context (${sessionConfig.roundCount})`}
            </span>
          </button>
          <button
            type="button"
            data-testid="mode2-tab-mode25"
            aria-label={`Reverse Recall (${earnedMode25Count})`}
            onClick={() => setActiveTab('mode25')}
            className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 text-[11px] sm:text-xs rounded-full transition-all whitespace-nowrap cursor-pointer min-w-0 ${
              activeTab === 'mode25'
                ? 'bg-[#712fff]/40 text-white border border-[#cfb8ff]/45 font-semibold shadow-[inset_0_0_10px_rgba(207,184,255,0.22)]'
                : 'text-[#8994a9] hover:text-white hover:bg-white/[0.05] border border-transparent'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden truncate">{`Reverse (${earnedMode25Count})`}</span>
            <span className="hidden sm:inline">{`Reverse Recall (${earnedMode25Count})`}</span>
          </button>
        </div>
      </div>

      {/* TAB 1: HEROINE WORLDS FOUNDATION */}
      {activeTab === 'worlds' ? (
        <CharacterWorldsFoundation
          save={save}
          sceneImageMap={SCENE_IMAGE_MAP}
          r2LiveKeys={r2LiveKeys}
          r2SyncState={r2SyncState}
          onSyncR2={handleSyncR2}
          onUploadLocalToR2={handleUploadLocalToR2}
          onPlayWordInMode2={handlePlayWordInMode2}
          onPlayHeroineDeck={handlePlayHeroineDeck}
          onPreviewGeneratedScene={handlePreviewGeneratedScene}
          onPreviewR2Scene={handlePreviewR2Scene}
          onOpenPromotionTrial={(ch) => setPromotionModalChar(ch)}
        />
      ) : activeTab === 'mode25' ? (
        /* TAB 3: INTEGRATED MODE 2.5 REVERSE SYNTHESIS */
        <Mode25IntegratedPanel
          save={save}
          promotion={promotion}
          r2LiveKeys={r2LiveKeys}
          onRecordMode25Outcome={onRecordMode25Outcome}
          onCompleteMode25Session={onCompleteMode25Session}
          onJumpToMode2={() => setActiveTab('play')}
          onReviewKanjiInMode2={handleReviewKanjiInMode2}
          onExit={onExit}
        />
      ) : (
        <>
          {/* PHASE 1: CUSTOMIZABLE MODE 2.0 SESSION SETUP */}
          {playPhase === 'setup' ? (
            <div
              data-testid="mode2-session-setup"
              className="mt-5 space-y-5 animate-fade-up"
            >
              {/* Live Profile & Mastery Rank Banner */}
              <div className="rounded-[18px] bg-[#121620]/95 border border-white/[0.08] px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-[10px] bg-[#0c1018] border border-white/[0.08]">
                    <Trophy className="w-3.5 h-3.5 text-[#f5d076]" />
                    <span className="text-xs font-semibold" style={{ color: liveRankInfo.accentHex }}>
                      LV {level} · Rank {liveRankInfo.rankIndex + 1}/12 · {liveRankInfo.title}
                    </span>
                    <span className="font-mono text-xs text-[#f5d076] tabular-nums">
                      {liveRankInfo.currentXp.toLocaleString()} XP
                    </span>
                  </div>
                  <span className="text-xs text-[#9aa5ba]">
                    <span className="font-mono text-[#68e6b0] tabular-nums font-medium">
                      {knownKanji.size.toLocaleString()}
                    </span>{' '}
                    known kanji synced ·{' '}
                    <span className="font-mono text-[#7dd3fc] tabular-nums font-medium">
                      {earnedMode25Count}
                    </span>{' '}
                    Mode 2.5 cards earned
                  </span>
                </div>

                {readyPromotionChars.length > 0 && (
                  <button
                    type="button"
                    data-testid="mode2-setup-promotion-btn"
                    onClick={() => setPromotionModalChar(readyPromotionChars[0])}
                    className="squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0e1017] bg-[#f5d076] hover:brightness-105 cursor-pointer"
                  >
                    <Award className="w-3.5 h-3.5" />
                    Promotion Trial Ready ({readyPromotionChars.slice(0, 3).join('・')})
                  </button>
                )}
              </div>

              {/* Main Customization Panel */}
              <div className="relative squircle-panel p-5 sm:p-7 space-y-6 border border-white/[0.11]">
                <GlowingEffect targetId="mode2-setup-panel" targetLabel="Mode 2 · Setup Panel" />
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-white/[0.08]">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#a5b4fc]">
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>Story Context · Contained Graded Session</span>
                    </div>
                    <h2 className="font-[var(--font-display)] text-xl sm:text-2xl font-semibold text-white">
                      Configure Your Story Context Run
                    </h2>
                    <p className="text-xs sm:text-sm text-[#9aa5ba] max-w-2xl leading-relaxed">
                      Pick your round count, difficulty, Bishoujo focus, and randomized option grid. Every sentence tracks live points, Mastery XP, streaks, and finishes with a graded session report.
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-[10px] bg-[#141a27] border border-[#f5d076]/30 text-[11px] font-mono text-[#f5d076]">
                    Fisher-Yates Shuffled · {sessionConfig.optionCount} Choices/Round
                  </span>
                </div>

                {/* Row 1: Round Length + Answer Options */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-white">Sentences / Rounds</span>
                      <span className="font-mono text-[#7dd3fc] tabular-nums">
                        {sessionConfig.roundCount} sentences
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-2" role="group" aria-label="Session round count">
                      {MODE2_ROUND_OPTIONS.map((count) => {
                        const active = sessionConfig.roundCount === count;
                        return (
                          <button
                            key={count}
                            type="button"
                            data-testid={`mode2-setup-rounds-${count}`}
                            aria-pressed={active}
                            onClick={() => updateSessionConfig({ roundCount: count })}
                            className={`squircle-btn py-2.5 text-sm font-mono tabular-nums border transition-all cursor-pointer ${
                              active
                                ? 'bg-[#f5d076]/22 border-[#f5d076]/65 text-[#fef3c7] font-semibold'
                                : 'bg-[#121620] border-white/[0.08] text-[#9aa5ba] hover:text-white hover:border-white/20'
                            }`}
                          >
                            {count}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[11px] text-[#8994a9]">
                      Smart priority pulls Mode-1-known kanji first and grades your run at Round {sessionConfig.roundCount}.
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-white">Kanji Answer Choices</span>
                      <span className="font-mono text-[#68e6b0] tabular-nums">
                        {sessionConfig.optionCount === 12 ? '2× Expanded' : '3× Hardcore'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5" role="group" aria-label="Kanji answer option count">
                      {([12, 18] as Mode2OptionCount[]).map((optCount) => {
                        const active = sessionConfig.optionCount === optCount;
                        const parSec = (computeChoiceParMs(optCount) / 1000).toFixed(1);
                        const mult = computeChoiceDifficultyMultiplier(optCount).toFixed(2);
                        return (
                          <button
                            key={optCount}
                            type="button"
                            data-testid={`mode2-setup-options-${optCount}`}
                            aria-pressed={active}
                            onClick={() => updateSessionConfig({ optionCount: optCount })}
                            className={`squircle-btn p-3 text-left border transition-all cursor-pointer ${
                              active
                                ? 'bg-[#2ec486]/18 border-[#2ec486]/60 text-white'
                                : 'bg-[#121620] border-white/[0.08] text-[#9aa5ba] hover:text-white hover:border-white/20'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-sm font-semibold tabular-nums">
                                {optCount} Kanji
                              </span>
                              <span className="text-[10px] font-mono text-[#68e6b0]">
                                ×{mult} XP · {parSec}s par
                              </span>
                            </div>
                            <div className="text-[11px] text-[#9aa5ba] mt-0.5">
                              {optCount === 12
                                ? 'Balanced 2×6 randomized · 3 attempts/round'
                                : 'Dense 3×6 challenge · higher XP & speed par'}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Row 2: Difficulty Preset Cards */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-white">Difficulty &amp; Adaptive Engine</span>
                    <span className="text-[11px] text-[#8994a9]">
                      Silent speed/accuracy telemetry stays active across all modes
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3" role="group" aria-label="Mode 2 difficulty preset">
                    {[
                      {
                        id: 'guided' as Mode2SessionDifficulty,
                        title: 'Guided Study',
                        badge: 'Relaxed Aids',
                        accent: '#68e6b0',
                        desc: 'Free word hints & Romaji stay unlocked on every round — ideal for learning new kanji in context.',
                      },
                      {
                        id: 'adaptive' as Mode2SessionDifficulty,
                        title: 'Adaptive Smart',
                        badge: 'Auto-Scaling',
                        accent: '#7dd3fc',
                        desc: 'Dynamically scales from N5/N4 baseline to Enhanced Zero-Aid (+50% XP) or Recovery Coaching.',
                      },
                      {
                        id: 'hard' as Mode2SessionDifficulty,
                        title: 'Hard · Zero Aids',
                        badge: '+50% Bonus XP',
                        accent: '#f5d076',
                        desc: 'Locks Romaji, Auto-Hiragana, and Hints OFF from Round 1 for maximum Mastery XP on clean solves.',
                      },
                    ].map((preset) => {
                      const active = sessionConfig.difficulty === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          data-testid={`mode2-setup-diff-${preset.id}`}
                          aria-pressed={active}
                          onClick={() => updateSessionConfig({ difficulty: preset.id })}
                          style={
                            active
                              ? {
                                  borderColor: `${preset.accent}95`,
                                  backgroundColor: `${preset.accent}16`,
                                }
                              : undefined
                          }
                          className={`squircle-btn p-4 text-left border transition-all cursor-pointer space-y-1.5 ${
                            active
                              ? 'text-white'
                              : 'bg-[#121620] border-white/[0.08] text-[#b4bfd2] hover:border-white/20 hover:text-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-white">{preset.title}</span>
                            <span
                              className="text-[10px] font-mono px-2 py-0.5 rounded-full border"
                              style={{
                                color: preset.accent,
                                borderColor: `${preset.accent}55`,
                                backgroundColor: `${preset.accent}18`,
                              }}
                            >
                              {preset.badge}
                            </span>
                          </div>
                          <p className="text-xs text-[#9aa5ba] leading-relaxed">{preset.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Row 3: Heroine Focus + Reading Preferences */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-1">
                  <div className="space-y-2.5">
                    <span className="text-xs font-semibold text-white block">Bishoujo World &amp; Full Jōyō Focus</span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="group" aria-label="Bishoujo focus">
                      {(
                        [
                          { id: 'all', label: 'All Mix', sub: `${curatedCountByHeroine.all} scenes`, accent: '#f5d076' },
                          { id: 'kuroha', label: 'クロハ', sub: `${curatedCountByHeroine.kuroha} scenes`, accent: '#f43f5e' },
                          { id: 'hina', label: '陽菜', sub: `${curatedCountByHeroine.hina} scenes`, accent: '#fb923c' },
                          { id: 'shiori', label: '栞', sub: `${curatedCountByHeroine.shiori} scenes`, accent: '#a78bfa' },
                          { id: 'full_joyo', label: 'Full Jōyō · All Kanji Context', sub: `${curatedCountByHeroine.full_joyo.toLocaleString()} kanji · Synced with Mode 1`, accent: '#38bdf8' },
                        ] as Array<{ id: Mode2HeroineFilter; label: string; sub: string; accent: string }>
                      ).map((h) => {
                        const active = sessionConfig.heroineFilter === h.id;
                        const isFullJoyo = h.id === 'full_joyo';
                        return (
                          <button
                            key={h.id}
                            type="button"
                            data-testid={`mode2-setup-heroine-${h.id}`}
                            aria-pressed={active}
                            onClick={() => updateSessionConfig({ heroineFilter: h.id })}
                            style={
                              active
                                ? {
                                    borderColor: `${h.accent}90`,
                                    backgroundColor: `${h.accent}1c`,
                                  }
                                : undefined
                            }
                            className={`squircle-btn px-3 py-2 text-left border transition-all cursor-pointer ${
                              isFullJoyo ? 'col-span-2 sm:col-span-4 flex items-center justify-between gap-2' : ''
                            } ${
                              active
                                ? 'text-white'
                                : 'bg-[#121620] border-white/[0.08] text-[#9aa5ba] hover:text-white hover:border-white/20'
                            }`}
                          >
                            <div className="text-xs font-semibold font-[var(--font-jp)] whitespace-nowrap" style={{ color: active ? '#fff' : h.accent }}>
                              {h.label}
                            </div>
                            <div className="text-[10px] font-mono text-[#8994a9] whitespace-nowrap">{h.sub}</div>
                          </button>
                        );
                      })}
                    </div>
                    {sessionConfig.heroineFilter === 'full_joyo' && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="text-[10.5px] font-mono text-[#7dd3fc] mr-1">Stage pool:</span>
                        {([0, ...STAGE_ORDER] as Array<StageNumber | 0>).map((st) => {
                          const active = (sessionConfig.joyoStageFilter ?? 0) === st;
                          return (
                            <button
                              key={st}
                              type="button"
                              data-testid={`mode2-joyo-stage-${st}`}
                              onClick={() => updateSessionConfig({ joyoStageFilter: st })}
                              className={`px-2 py-0.5 rounded-full text-[10.5px] font-mono border transition cursor-pointer ${
                                active
                                  ? 'bg-[#38bdf8]/20 border-[#38bdf8]/65 text-white font-semibold'
                                  : 'bg-[#0e121b] border-white/[0.08] text-[#8994a9] hover:text-white'
                              }`}
                            >
                              {st === 0
                                ? 'All Stages'
                                : STAGE_METADATA[st].isFrontier
                                  ? '★ Frontier'
                                  : `Stage ${st}`}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    <span className="text-xs font-semibold text-white block">Default Reading Aids</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-1 p-0.5 rounded-[10px] bg-[#0b0e15] border border-white/[0.08]">
                        <button
                          type="button"
                          onClick={() => updateSessionConfig({ tone: 'casual' })}
                          className={`px-2.5 py-1.5 text-xs rounded-[8px] cursor-pointer ${
                            sessionConfig.tone === 'casual'
                              ? 'bg-[#f5d076]/22 text-[#fef3c7] font-medium'
                              : 'text-[#8994a9] hover:text-white'
                          }`}
                        >
                          Casual
                        </button>
                        <button
                          type="button"
                          onClick={() => updateSessionConfig({ tone: 'polite' })}
                          className={`px-2.5 py-1.5 text-xs rounded-[8px] cursor-pointer ${
                            sessionConfig.tone === 'polite'
                              ? 'bg-[#7e9bc8]/22 text-[#d4e5ff] font-medium'
                              : 'text-[#8994a9] hover:text-white'
                          }`}
                        >
                          Polite
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={sessionConfig.difficulty === 'hard'}
                        onClick={() =>
                          updateSessionConfig({ autoHiragana: !sessionConfig.autoHiragana })
                        }
                        className={`squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border ${
                          sessionConfig.difficulty === 'hard'
                            ? 'bg-white/[0.03] border-white/[0.07] text-[#6d7688] opacity-60 cursor-not-allowed'
                            : sessionConfig.autoHiragana
                              ? 'bg-[#2ec486]/18 border-[#2ec486]/50 text-[#9bf0c9] cursor-pointer'
                              : 'bg-[#121620] border-white/[0.08] text-[#b4bfd2] hover:text-white cursor-pointer'
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        {sessionConfig.difficulty === 'hard'
                          ? 'Full Native (Hard)'
                          : sessionConfig.autoHiragana
                            ? 'Auto Hiragana (i+1)'
                            : 'Full Native Kanji'}
                      </button>

                      <button
                        type="button"
                        disabled={sessionConfig.difficulty === 'hard'}
                        onClick={() =>
                          updateSessionConfig({ showRomaji: !sessionConfig.showRomaji })
                        }
                        className={`squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border ${
                          sessionConfig.difficulty === 'hard'
                            ? 'bg-white/[0.03] border-white/[0.07] text-[#6d7688] opacity-60 cursor-not-allowed'
                            : sessionConfig.showRomaji
                              ? 'bg-[#7e9bc8]/25 border-[#7e9bc8]/55 text-[#d4e5ff] cursor-pointer'
                              : 'bg-[#121620] border-white/[0.08] text-[#b4bfd2] hover:text-white cursor-pointer'
                        }`}
                      >
                        <Languages className="w-3.5 h-3.5" />
                        {sessionConfig.difficulty === 'hard'
                          ? 'Romaji Locked Off'
                          : `Romaji ${sessionConfig.showRomaji ? 'On' : 'Off'}`}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          updateSessionConfig({ smartChunking: !sessionConfig.smartChunking })
                        }
                        className={`squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border cursor-pointer ${
                          sessionConfig.smartChunking
                            ? 'bg-[#b794f4]/18 border-[#b794f4]/50 text-[#e4d4ff]'
                            : 'bg-[#121620] border-white/[0.08] text-[#b4bfd2] hover:text-white'
                        }`}
                      >
                        <SplitSquareHorizontal className="w-3.5 h-3.5" />
                        Chunking {sessionConfig.smartChunking ? 'On' : 'Off'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Primary Launch Row */}
                <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-[#9aa5ba] space-y-0.5">
                    <div className="text-white font-medium">
                      Ready: {sessionConfig.roundCount} sentences · {sessionConfig.optionCount} randomized kanji/round ·{' '}
                      <span className="text-[#f5d076]">
                        {sessionConfig.difficulty === 'hard'
                          ? 'Hard (+50% Bonus XP)'
                          : sessionConfig.difficulty === 'guided'
                            ? 'Guided Study'
                            : 'Adaptive Smart'}
                      </span>
                    </div>
                    <div>
                      Tracks live points, Mastery XP, Stage XP caps, and Reverse Recall unlocks.
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <LiquidButton
                      tint="moonstone"
                      size="md"
                      onClick={() => setActiveTab('worlds')}
                    >
                      <Compass className="w-4 h-4 text-[#f5d076]" />
                      <span>Bishoujo Worlds</span>
                    </LiquidButton>
                    <LiquidButton
                      tint="iris"
                      size="lg"
                      data-testid="mode2-start-session-btn"
                      onClick={() => startConfiguredSession()}
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Start Story Context ({sessionConfig.roundCount})</span>
                    </LiquidButton>
                  </div>
                </div>
              </div>
            </div>
          ) : playPhase === 'summary' ? (
            /* PHASE 3: GRADED MODE 2.0 SESSION COMPLETE SUMMARY */
            (() => {
              const leveledUp = level > startLevel;
              const sessionPromoReadyChars = Array.from(
                new Set(
                  sessionResults
                    .map((r) => r.targetChar)
                    .filter((ch) => computeMode2PromotionStatus(save.progress[ch]).promotionReady)
                )
              );
              return (
                <div
                  data-testid="mode2-session-summary"
                  className="relative mt-6 squircle-panel p-6 sm:p-8 space-y-6 animate-pop border border-white/[0.12]"
                >
                  <GlowingEffect targetId="mode2-summary-panel" targetLabel="Mode 2 · Session Report" />
                  {/* Top Grade Banner */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/[0.08]">
                    <div className="flex items-center gap-4">
                      <div
                        data-testid="mode2-summary-grade"
                        className="w-16 h-16 sm:w-20 sm:h-20 rounded-[18px] border-2 flex flex-col items-center justify-center shrink-0"
                        style={{
                          borderColor: `${sessionGrade.accentHex}99`,
                          background: `radial-gradient(circle at 50% 30%, ${sessionGrade.accentHex}2a, rgba(14,17,24,0.95) 85%)`,
                        }}
                      >
                        <span
                          className="font-[var(--font-display)] text-3xl sm:text-4xl font-bold leading-none"
                          style={{ color: sessionGrade.accentHex }}
                        >
                          {sessionGrade.grade}
                        </span>
                        <span className="text-[10px] font-mono text-[#9aa5ba] mt-0.5">GRADE</span>
                      </div>
                      <div className="space-y-1">
                        <div className="text-xs font-mono text-[#f5d076] tabular-nums">
                          Mode 2.0 Session Graded · {sessionOriginLabel} · {sessionGrade.totalRounds} Rounds
                        </div>
                        <h2 className="font-[var(--font-display)] text-2xl sm:text-3xl font-semibold text-white">
                          {sessionGrade.title}
                        </h2>
                        <p className="text-xs sm:text-sm text-[#9aa5ba]">
                          All points, Mastery XP, adaptive telemetry, and Mode 2.5 unlocks saved to your live profile.
                        </p>
                      </div>
                    </div>

                    {leveledUp && (
                      <div className="px-4 py-2.5 rounded-[14px] bg-[#f5d076]/15 border border-[#f5d076]/55 text-xs space-y-0.5">
                        <div className="font-mono font-semibold text-[#f5d076] uppercase tracking-wider">
                          Level up · {startLevel} → {level}
                        </div>
                        <div className="text-white font-semibold">
                          Rank {liveRankInfo.rankIndex + 1} · {liveRankInfo.title} ({liveRankInfo.japaneseTitle})
                        </div>
                      </div>
                    )}
                  </div>

                  {promotion}
                  {/* 4 Key Stat Cards (Obsidian Noir) */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="rounded-[14px] bg-[#07070b] border border-white/[0.09] p-4 space-y-1">
                      <div className="text-[11px] uppercase tracking-wider text-[#8994a9]">Session Score</div>
                      <div className="font-mono text-2xl font-semibold text-[#f5d076] tabular-nums">
                        {sessionGrade.totalPoints}{' '}
                        <span className="text-xs text-[#8994a9] font-normal">/ {sessionGrade.maxPoints}</span>
                      </div>
                      <div className="text-xs text-[#9aa5ba] font-mono tabular-nums">
                        {sessionGrade.averageScore}% base avg
                        {sessionGrade.totalSpeedBonus > 0 ? ` · +${sessionGrade.totalSpeedBonus} speed` : ''}
                      </div>
                    </div>

                    <div className="rounded-[14px] bg-[#07070b] border border-white/[0.09] p-4 space-y-1.5">
                      <div className="text-[11px] uppercase tracking-wider text-[#8994a9]">Mastery XP Earned</div>
                      <div className="font-mono text-2xl font-semibold text-[#68e6b0] tabular-nums">
                        +{sessionGrade.totalXpEarned} XP
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[10px] font-mono text-[#9aa5ba] tabular-nums">
                          <span style={{ color: liveRankInfo.accentHex }}>{liveRankInfo.title}</span>
                          <span>{liveRankInfo.currentXp.toLocaleString()} XP</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${liveRankInfo.progressPct}%`,
                              backgroundColor: liveRankInfo.accentHex,
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="rounded-[14px] bg-[#07070b] border border-white/[0.09] p-4 space-y-1">
                      <div className="text-[11px] uppercase tracking-wider text-[#8994a9]">Accuracy &amp; Losses</div>
                      <div className="font-mono text-2xl font-semibold text-[#7dd3fc] tabular-nums flex items-baseline gap-2">
                        <span>{sessionGrade.cleanCount}/{sessionGrade.totalRounds}</span>
                        {sessionGrade.lostCount > 0 && (
                          <span data-testid="mode2-summary-lost-count" className="text-sm text-[#f06464]">
                            ({sessionGrade.lostCount} lost)
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#9aa5ba] font-mono tabular-nums">
                        {sessionGrade.accuracyPct}% 1st-try · Best streak {sessionGrade.bestStreak}
                      </div>
                    </div>

                    <div className="rounded-[14px] bg-[#07070b] border border-white/[0.09] p-4 space-y-1">
                      <div className="text-[11px] uppercase tracking-wider text-[#8994a9]">Psychometric Pace</div>
                      <div className="font-mono text-2xl font-semibold text-[#22d3ee] tabular-nums">
                        {sessionGrade.avgMissesPerRound.toFixed(1)}{' '}
                        <span className="text-xs text-[#8994a9] font-normal">avg misses</span>
                      </div>
                      <div className="text-xs text-[#9aa5ba] font-mono tabular-nums">
                        {sessionGrade.avgPaceRatio.toFixed(2)}× grid par · {earnedMode25Count} Mode 2.5
                      </div>
                    </div>
                  </div>

                  {/* Lost Kanji Rematch Alert */}
                  {sessionGrade.lostKanjiChars.length > 0 && (
                    <div
                      data-testid="mode2-summary-lost-banner"
                      className="rounded-[16px] bg-[#1f1215] border border-[#f06464]/45 p-4 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="text-xs font-semibold text-[#f87171] flex items-center gap-1.5">
                          <XCircle className="w-4 h-4" />
                          {sessionGrade.lostCount} Round{sessionGrade.lostCount === 1 ? '' : 's'} Lost (0 pts · 0 XP) — Lapses Logged
                        </div>
                        <p className="text-xs text-[#e2b6bc]">
                          Lost kanji were dropped in FSRS memory stability, excluded from Mode 2.5 until solved cleanly, and had Free Hints restored:{' '}
                          <span className="font-[var(--font-kanji)] text-white font-semibold" lang="ja">
                            {sessionGrade.lostKanjiChars.join('・')}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        data-testid="mode2-rematch-lost-btn"
                        onClick={() => handleRematchLostKanji(sessionGrade.lostKanjiChars)}
                        className="squircle-btn px-4 py-2 text-xs font-semibold text-white bg-[#e05246] hover:brightness-110 cursor-pointer whitespace-nowrap"
                      >
                        Rematch Lost Kanji ({sessionGrade.lostKanjiChars.length})
                      </button>
                    </div>
                  )}

                  {/* Promotion Trials Unlocked Banner */}
                  {sessionPromoReadyChars.length > 0 && (
                    <div className="rounded-[16px] bg-[#1a1812] border border-[#f5d076]/40 p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="text-xs font-semibold text-[#f5d076] flex items-center gap-1.5">
                          <Award className="w-4 h-4" />
                          Type-Bar Promotion Trial Ready!
                        </div>
                        <p className="text-xs text-[#d6c9a8]">
                          Kanji capped their Mode 2 Stage XP — pass the zero-hint Type-Bar Trial for +25 XP burst &amp; gated Aura tiers:
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {sessionPromoReadyChars.map((ch) => (
                          <button
                            key={ch}
                            type="button"
                            onClick={() => setPromotionModalChar(ch)}
                            className="squircle-btn px-3 py-1.5 text-xs font-semibold text-[#0e1017] bg-[#f5d076] hover:brightness-105 cursor-pointer"
                          >
                            Trial 「{ch}」
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Round-by-Round Graded Recap */}
                  {sessionResults.length > 0 && (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between text-xs text-[#9aa5ba]">
                        <span className="font-semibold text-white">Round-by-Round Breakdown</span>
                        <span className="font-mono tabular-nums">{sessionResults.length} sentences</span>
                      </div>
                      <div className="divide-y divide-white/[0.06] rounded-[14px] bg-[#07070b] border border-white/[0.09] max-h-80 overflow-y-auto">
                        {sessionResults.map((res, idx) => {
                          const world = STARTER_CHARACTER_WORLDS[res.characterId];
                          const kPsycho = evaluateKanjiPsychometrics(save.progress[res.targetChar]);
                          const kAura2 = evaluateLiveKanjiAura2(res.targetChar, save.progress[res.targetChar]);
                          const kVState = COGNITIVE_STATES[kAura2.viterbi.currentState];
                          const kDom = kAura2.dominantAuraId ? CONDENSED_ESSENCES[kAura2.dominantAuraId] : null;
                          return (
                            <div
                              key={`${res.cardId}-${idx}`}
                              className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span className="font-mono text-[#6d7688] w-5 tabular-nums">
                                  {idx + 1}.
                                </span>
                                <div className="shrink-0">
                                  <AuraEvolutionCard
                                    char={res.targetChar}
                                    tiers={kAura2.tiers}
                                    tuning={cardTuning}
                                    width={42}
                                    height={52}
                                  />
                                </div>
                                <div className="min-w-0">
                                  <div className="text-white font-medium flex flex-wrap items-center gap-1.5">
                                    <span>
                                      <span className="font-[var(--font-jp)]" lang="ja">
                                        {res.featuredWord}
                                      </span>{' '}
                                      <span className="text-[#8fa4c6] font-[var(--font-jp)]" lang="ja">
                                        ({res.reading})
                                      </span>{' '}
                                      — {res.meaning}
                                    </span>
                                    <span
                                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-mono border shrink-0"
                                      style={{
                                        color: kVState.accentHex,
                                        borderColor: `${kVState.accentHex}55`,
                                        backgroundColor: `${kVState.accentHex}16`,
                                      }}
                                    >
                                      <Brain className="w-2.5 h-2.5" />
                                      {kVState.code}
                                    </span>
                                    {kAura2.activeAuraCount > 0 && kDom ? (
                                      <span
                                        className="px-1.5 py-0.5 rounded-full text-[10px] font-mono border shrink-0"
                                        style={{
                                          color: kDom.secondaryHex,
                                          borderColor: `${kDom.primaryHex}55`,
                                          backgroundColor: `${kDom.primaryHex}18`,
                                        }}
                                      >
                                        {kDom.name} T{getMaxTier(kAura2.tiers)}
                                        {kAura2.activeAuraCount > 1 ? ` +${kAura2.activeAuraCount - 1}` : ''}
                                      </span>
                                    ) : (
                                      <span className="text-[10px] font-mono text-[#7c869b]">T0 Hollow</span>
                                    )}
                                    <span
                                      className="px-1.5 py-0.5 rounded text-[10px] font-mono border shrink-0"
                                      style={{
                                        color: kPsycho.accentHex,
                                        borderColor: `${kPsycho.accentHex}55`,
                                        backgroundColor: `${kPsycho.accentHex}16`,
                                      }}
                                    >
                                      {kPsycho.recallPct}%
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-[#8994a9] flex flex-wrap items-center gap-2">
                                    <span style={{ color: world.accentHex }}>{world.name}</span>
                                    <span>·</span>
                                    <span className={res.lost ? 'text-[#f87171] font-medium' : undefined}>
                                      {res.ratingLabel}
                                    </span>
                                    <span>·</span>
                                    <span className="font-mono tabular-nums">
                                      {(res.elapsedMs / 1000).toFixed(1)}s ({res.paceRatio.toFixed(2)}× par)
                                    </span>
                                    {res.auraEvolvedLabel && (
                                      <span className="text-[#c4b5fd]">{res.auraEvolvedLabel}</span>
                                    )}
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-2.5 font-mono tabular-nums shrink-0">
                                {res.lost ? (
                                  <>
                                    <span className="text-[#f06464] font-semibold">0 pts</span>
                                    <span className="text-[#7c869b]">0 XP</span>
                                  </>
                                ) : (
                                  <>
                                    <span
                                      className={
                                        res.baseScore >= 95
                                          ? 'text-[#f5d076] font-semibold'
                                          : res.baseScore >= 65
                                            ? 'text-[#68e6b0]'
                                            : 'text-[#fb923c]'
                                      }
                                    >
                                      +{res.baseScore}
                                      {res.speedBonus > 0 ? `+${res.speedBonus}⚡` : ''} pts
                                    </span>
                                    <span className="text-[#68e6b0]">+{res.xpEarned} XP</span>
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Summary Action Buttons */}
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="button"
                      data-testid="mode2-summary-replay-btn"
                      onClick={handleReplaySameSession}
                      className="squircle-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0e1017] bg-gradient-to-r from-[#f5d076] to-[#e5b64c] hover:brightness-105 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Play Another Session ({sessionConfig.roundCount})
                    </button>
                    <button
                      type="button"
                      data-testid="mode2-summary-configure-btn"
                      onClick={() => setPlayPhase('setup')}
                      className="squircle-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 cursor-pointer"
                    >
                      <SlidersHorizontal className="w-4 h-4 text-[#7dd3fc]" />
                      Customize Session
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('mode25')}
                      className="squircle-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0e1017] bg-gradient-to-r from-[#22d3ee] to-[#68e6b0] hover:brightness-105 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" />
                      Try Mode 2.5 Reverse ({earnedMode25Count})
                    </button>
                    <button
                      type="button"
                      onClick={onExit}
                      className="squircle-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#c5cedf] hover:text-white bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      Main Menu
                    </button>
                  </div>
                </div>
              );
            })()
          ) : (
            /* PHASE 2: ACTIVE CONTAINED MODE 2.0 SESSION WITH LIVE HUD */
            <>
              {/* Live Session Score, XP, Streak & Progress HUD */}
              <div
                data-testid="mode2-session-hud"
                className="mt-4 rounded-[18px] bg-[#10141f] border border-white/[0.1] px-4 py-3 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-white tabular-nums">
                      Round {activeRoundIndex + 1} / {activeTotalRounds}
                    </span>
                    <span aria-hidden="true" className="text-white/25">
                      ·
                    </span>
                    <span className="text-[#b4bfd2]">{sessionOriginLabel}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                        sessionConfig.difficulty === 'hard'
                          ? 'bg-[#f5d076]/15 border-[#f5d076]/45 text-[#f5d076]'
                          : sessionConfig.difficulty === 'guided'
                            ? 'bg-[#68e6b0]/14 border-[#68e6b0]/40 text-[#9bf0c9]'
                            : 'bg-[#7dd3fc]/14 border-[#7dd3fc]/40 text-[#bae6fd]'
                      }`}
                    >
                      {sessionConfig.difficulty === 'hard'
                        ? 'Hard · +50% XP'
                        : sessionConfig.difficulty === 'guided'
                          ? 'Guided'
                          : 'Adaptive'}
                    </span>
                  </div>

                  {/* Live Points, Session XP, Streak & Global Rank */}
                  <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono tabular-nums">
                    <span
                      data-testid="mode2-hud-points"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-[#1a1711] border border-[#f5d076]/35 text-[#f5d076] font-semibold"
                    >
                      <Trophy className="w-3.5 h-3.5" />
                      {sessionGrade.totalPoints} pts
                    </span>
                    <span
                      data-testid="mode2-hud-xp"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-[#101e19] border border-[#68e6b0]/35 text-[#68e6b0] font-semibold"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      +{sessionGrade.totalXpEarned} XP
                    </span>
                    {sessionGrade.lostCount > 0 && (
                      <span
                        data-testid="mode2-hud-lost"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-[#241216] border border-[#f06464]/45 text-[#f87171] font-semibold"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Lost {sessionGrade.lostCount}
                      </span>
                    )}
                    {currentSessionStreak >= 1 && (
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-[8px] bg-[#211512] border border-[#fb923c]/40 text-[#fb923c]">
                        <Flame className="w-3.5 h-3.5" />
                        {currentSessionStreak}
                      </span>
                    )}
                    <span
                      className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-[#9aa5ba]"
                      title={`Rank ${liveRankInfo.rankIndex + 1}/12 · ${liveRankInfo.title}`}
                    >
                      <span style={{ color: liveRankInfo.accentHex }}>{liveRankInfo.title}</span>
                      <span>({liveRankInfo.currentXp.toLocaleString()} XP)</span>
                    </span>
                    <button
                      type="button"
                      data-testid="mode2-reconfigure-btn"
                      onClick={() => setPlayPhase('setup')}
                      className="squircle-btn inline-flex items-center gap-1 px-2.5 py-1 font-sans text-xs text-[#c5cedf] hover:text-white bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3 h-3" />
                      Setup
                    </button>
                  </div>
                </div>

                {/* Progress Bar + Per-Round Status Dots */}
                <div className="space-y-1.5">
                  <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300 ease-out"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(
                            ((activeRoundIndex + (roundEnded ? 1 : 0)) / Math.max(1, activeTotalRounds)) *
                              100
                          )
                        )}%`,
                        background: 'linear-gradient(90deg, #7dd3fc, #f5d076)',
                      }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8994a9]">
                    <div className="flex items-center gap-1 flex-wrap" aria-label="Round progress indicators">
                      {Array.from({ length: activeTotalRounds }).map((_, idx) => {
                        const res = sessionResults[idx];
                        const isCurrent = idx === activeRoundIndex;
                        let dotCls = 'bg-white/15';
                        if (res) {
                          dotCls = res.lost
                            ? 'bg-[#f06464]'
                            : res.wrongAttempts === 0
                              ? 'bg-[#68e6b0]'
                              : 'bg-[#fb923c]';
                        } else if (isCurrent) {
                          dotCls = 'bg-[#f5d076] ring-2 ring-[#f5d076]/40';
                        }
                        return (
                          <span
                            key={`dot-${idx}`}
                            className={`h-2 rounded-full transition-all ${
                              isCurrent ? 'w-5' : 'w-2'
                            } ${dotCls}`}
                          />
                        );
                      })}
                    </div>
                    <span className="font-mono tabular-nums">
                      {sessionResults.length > 0
                        ? `${sessionGrade.accuracyPct}% 1st-try · ${sessionGrade.avgMissesPerRound.toFixed(1)} avg misses · ${sessionGrade.averageScore}% base`
                        : `${randomizedChoices.length} shuffled · ${(activeParMs / 1000).toFixed(1)}s par · ×${activeChoiceMultiplier.toFixed(2)} XP`}
                    </span>
                  </div>
                </div>
              </div>

              {/* Live Learner Reading Controls Strip */}
              <div
                aria-label="Mode 2 reading controls"
                className="mt-3 rounded-[16px] bg-[#121620]/90 border border-white/[0.08] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#9aa5ba]">
                  <span>
                    <span className="font-mono text-[#68e6b0] tabular-nums font-medium">
                      {knownKanji.size.toLocaleString()}
                    </span>{' '}
                    known kanji synced
                  </span>

                  {studyPlan.weaknesses.length > 0 && (
                    <>
                      <span aria-hidden="true" className="text-white/25">
                        ·
                      </span>
                      <button
                        type="button"
                        data-testid="mode2-toolbar-study-plan-btn"
                        onClick={() => setStudyPlanOpen(true)}
                        className="text-[#fb923c] hover:text-[#fdba74] underline cursor-pointer"
                      >
                        Study Plan ({studyPlan.weaknesses.length})
                      </button>
                    </>
                  )}
                </div>

                {/* Core Toggles: Progressive Kanji, Tone, Smart Chunking */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="mode2-toggle-progressive"
                    disabled={isEnhancedLocked}
                    aria-pressed={effectiveAutoHiragana}
                    onClick={() => {
                      updateSessionConfig({ autoHiragana: !autoHiragana });
                      setPeekedToken(null);
                    }}
                    className={`squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border whitespace-nowrap ${
                      isEnhancedLocked
                        ? 'bg-white/[0.03] border-white/[0.07] text-[#7c869b] opacity-65 cursor-not-allowed'
                        : effectiveAutoHiragana
                          ? 'bg-[#2ec486]/16 border-[#2ec486]/45 text-[#9bf0c9] cursor-pointer'
                          : 'bg-white/[0.04] border-white/10 text-[#b4bfd2] hover:text-white cursor-pointer'
                    }`}
                  >
                    {isEnhancedLocked ? <Lock className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {isEnhancedLocked
                      ? 'Full Native (Locked)'
                      : effectiveAutoHiragana
                        ? 'Auto Hiragana (i+1)'
                        : 'Full Native Kanji'}
                  </button>

                  <div className="flex items-center gap-1 p-0.5 rounded-[10px] bg-[#0b0e15] border border-white/[0.07]">
                    <button
                      type="button"
                      data-testid="mode2-tone-casual"
                      onClick={() => {
                        updateSessionConfig({ tone: 'casual' });
                        setPeekedToken(null);
                      }}
                      className={`px-2.5 py-1 text-xs rounded-[8px] transition-colors whitespace-nowrap cursor-pointer ${
                        tone === 'casual'
                          ? 'bg-[#f5d076]/22 text-[#fef3c7] font-medium'
                          : 'text-[#8994a9] hover:text-white'
                      }`}
                    >
                      Casual / Social
                    </button>
                    <button
                      type="button"
                      data-testid="mode2-tone-polite"
                      onClick={() => {
                        updateSessionConfig({ tone: 'polite' });
                        setPeekedToken(null);
                      }}
                      className={`px-2.5 py-1 text-xs rounded-[8px] transition-colors whitespace-nowrap cursor-pointer ${
                        tone === 'polite'
                          ? 'bg-[#7e9bc8]/22 text-[#d4e5ff] font-medium'
                          : 'text-[#8994a9] hover:text-white'
                      }`}
                    >
                      Polite
                    </button>
                  </div>

                  <button
                    type="button"
                    data-testid="mode2-toggle-chunking"
                    aria-pressed={smartChunking}
                    onClick={() => updateSessionConfig({ smartChunking: !smartChunking })}
                    className={`squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border whitespace-nowrap cursor-pointer ${
                      smartChunking
                        ? 'bg-[#b794f4]/18 border-[#b794f4]/45 text-[#e4d4ff]'
                        : 'bg-white/[0.04] border-white/10 text-[#b4bfd2] hover:text-white'
                    }`}
                  >
                    <SplitSquareHorizontal className="w-3.5 h-3.5" />
                    Chunking {smartChunking ? 'On' : 'Off'}
                  </button>
                </div>
              </div>

              {/* ACTIVE VISUAL NOVEL SCENE + FRAMELESS FLOATING CHIBI MASCOT */}
              <div className="mt-4 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_220px] gap-5 items-start">
              <div className="space-y-4 sm:space-y-5 min-w-0">
                {/* Compact Mobile Chibi Banner (visible < lg right above the sentence card) */}
                <KurohaChibiMascot
                  layout="mobile-banner"
                  skin={chibiSkin}
                  mood={activeChibiMood}
                  isManualOverride={manualChibiMood !== null}
                  sameKanjiStreak={sameKanjiStreak}
                  overrideBubble={chibiOverrideBubble}
                  reactionNonce={chibiReactionNonce}
                  onSelectSkin={setChibiSkin}
                  onSelectManualMood={(m) => setManualChibiMood(m)}
                  onResetAuto={() => setManualChibiMood(null)}
                />

                {/* Unobstructed Scene Card + Sentence Bar Below Image */}
                <div className="relative squircle-panel overflow-hidden border border-white/[0.12]">
                  <GlowingEffect targetId="mode2-scene-panel" targetLabel="Mode 2 · Story Card" />
                  {/* Slim Scene Header Bar ABOVE Image (zero overlap on artwork) */}
                  <div className="px-4 sm:px-5 py-2.5 bg-[#0f131d] border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#edf1f8]">
                      <span className="font-medium">{card.sceneLabel}</span>
                      <span aria-hidden="true" className="text-white/30">
                        ·
                      </span>
                      <span style={{ color: card.speakerAccent }} className="font-medium">
                        {hasSceneArtwork
                          ? card.artStyle
                          : cardCharacterId === 'kuroha'
                            ? 'Stationery Note'
                            : cardCharacterId === 'hina'
                              ? 'Group Chat'
                              : 'Midnight Log'}
                      </span>
                      {effectiveAutoHiragana && softenedCount > 0 && (
                        <>
                          <span aria-hidden="true" className="text-white/30">
                            ·
                          </span>
                          <span className="text-[#9bf0c9]">{softenedCount} softened</span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isEnhancedLocked}
                        onClick={() => updateSessionConfig({ showRomaji: !showRomaji })}
                        aria-pressed={effectiveShowRomaji}
                        title={
                          isEnhancedLocked
                            ? 'Enhanced Difficulty active — Romaji is locked off for +50% Bonus XP'
                            : undefined
                        }
                        className={`squircle-btn inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium border whitespace-nowrap ${
                          isEnhancedLocked
                            ? 'bg-white/[0.03] border-white/[0.08] text-[#7c869b] opacity-65 cursor-not-allowed'
                            : effectiveShowRomaji
                              ? 'bg-[#7e9bc8]/30 border-[#7e9bc8]/60 text-white cursor-pointer'
                              : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/12 text-[#dce3f0] cursor-pointer'
                        }`}
                      >
                        {isEnhancedLocked ? (
                          <Lock className="w-3.5 h-3.5" />
                        ) : (
                          <Languages className="w-3.5 h-3.5" />
                        )}
                        {isEnhancedLocked
                          ? 'No Romaji'
                          : `Romaji ${effectiveShowRomaji ? 'On' : 'Off'}`}
                      </button>

                      {!roundEnded && (
                        <button
                          type="button"
                          data-testid="mode2-word-hint-btn"
                          disabled={!effectiveCanUseHint}
                          title={
                            isEnhancedLocked
                              ? 'Enhanced Difficulty active — Hints disabled for +50% Bonus XP'
                              : hintEligibility.helperText
                          }
                          data-sfx="custom"
                          onClick={() => {
                            if (!showHint) playSound('hint');
                            else playSound('uiClick');
                            setManualChibiMood(null);
                            setShowHint((v) => !v);
                          }}
                          className={`squircle-btn inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium border whitespace-nowrap ${
                            !effectiveCanUseHint
                              ? 'bg-white/[0.03] border-white/[0.08] text-[#7c869b] opacity-65 cursor-not-allowed'
                              : showHint
                                ? 'bg-[#f5d076]/22 border-[#f5d076]/60 text-[#fef3c7] cursor-pointer'
                                : 'bg-white/[0.04] hover:bg-white/[0.09] border-[#f5d076]/45 text-[#f5d076] cursor-pointer'
                          }`}
                        >
                          {effectiveCanUseHint ? (
                            <Lightbulb className="w-3.5 h-3.5" />
                          ) : (
                            <Lock className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {isEnhancedLocked
                              ? 'Enhanced · No Aids'
                              : dynamicAidPref && adaptiveProfile.isStruggling && !hintEligibility.canUseHint
                                ? 'Recovery Hint'
                                : hintEligibility.label}
                          </span>
                        </button>
                      )}

                      {/* Gated "I Don't Know" button — strictly appears ONLY after >= 1 genuine attempt */}
                      {!roundEnded && wrongChars.length >= 1 && (
                        <button
                          type="button"
                          data-testid="mode2-give-up-btn"
                          onClick={handleGiveUp}
                          title="Forfeit this round (0 pts, 0 XP) and reveal the answer to learn it"
                          className="squircle-btn inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium border border-[#f06464]/50 bg-[#f06464]/12 hover:bg-[#f06464]/22 text-[#fca5a5] hover:text-white whitespace-nowrap cursor-pointer animate-fade-up"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>I Don&apos;t Know (0 pts)</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Adaptive Engine Status Strip (Enhanced Difficulty / Speed Calibration / Struggling Coaching Card) */}
                  {isEnhancedLocked && (
                    <div
                      data-testid="mode2-enhanced-difficulty-banner"
                      className="px-4 sm:px-5 py-2 bg-[#11192a] border-b border-[#38bdf8]/35 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 text-[#bae6fd]">
                        <ShieldAlert className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
                        <span className="font-semibold text-white">Enhanced Difficulty</span>
                        <span aria-hidden="true" className="text-white/25">
                          ·
                        </span>
                        <span>Zero aids active (no romaji or hints) · Clean solve awards +50% Bonus XP</span>
                      </div>
                      <span className="font-mono text-[11px] text-[#38bdf8] tabular-nums">
                        Mastery {adaptiveProfile.masteryScore}/100
                      </span>
                    </div>
                  )}

                  {!isEnhancedLocked &&
                    sessionConfig.difficulty === 'adaptive' &&
                    adaptiveProfile.needsSpeedCalibration &&
                    (adaptiveProfile.avgResponseMs ?? 0) > activeParMs &&
                    !roundEnded && (
                    <div
                      data-testid="mode2-speed-calibration-strip"
                      className="px-4 sm:px-5 py-2 bg-[#101622] border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs text-[#c5cedf]"
                    >
                      <div className="flex items-center gap-2">
                        <Gauge className="w-3.5 h-3.5 text-[#7dd3fc] shrink-0" />
                        <span>
                          Steady Mastery · Average recall is{' '}
                          <span className="font-mono text-white tabular-nums">
                            {((adaptiveProfile.avgResponseMs ?? 0) / 1000).toFixed(1)}s
                          </span>{' '}
                          — bring pace under {(activeParMs / 1000).toFixed(1)}s par for {randomizedChoices.length} choices
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-[#7dd3fc] tabular-nums">
                        Tier {adaptiveProfile.sentenceTier}
                      </span>
                    </div>
                  )}

                  {showCoachingCard && (
                    <div
                      data-testid="mode2-struggling-coach-card"
                      className="px-4 sm:px-5 py-2.5 bg-[#1b1414] border-b border-[#fb923c]/35 flex flex-wrap items-center justify-between gap-3 text-xs animate-fade-up"
                    >
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <AlertTriangle className="w-4 h-4 text-[#fb923c] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="font-semibold text-white">
                            Need a quick breather on 「{card.targetChar}」?
                          </div>
                          <div className="text-[#d9c4b5] leading-snug">
                            Adaptive analytics spotted hesitation or repeat misses. Dynamic aid is{' '}
                            {dynamicAidPref ? 'active' : 'paused'} — inspect your personalized Study Action Plan.
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          data-testid="mode2-open-study-plan-btn"
                          onClick={() => setStudyPlanOpen(true)}
                          className="squircle-btn px-3 py-1.5 text-xs font-semibold text-[#0e1017] bg-[#fb923c] hover:brightness-105 cursor-pointer whitespace-nowrap"
                        >
                          Open Study Plan
                        </button>
                        <button
                          type="button"
                          aria-label="Dismiss coaching card"
                          onClick={() => setDismissedCoachCardId(card.id)}
                          className="p-1 text-[#9aa5ba] hover:text-white cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* 100% Uncovered 16:9 Scene Artwork — ONLY shown when a visually verified picture card matches */}
                  {hasSceneArtwork && activeArtworkSrc ? (
                    <div
                      data-testid="mode2-scene-artwork"
                      data-r2-active={activeR2Url ? 'true' : 'false'}
                      className="relative aspect-video w-full overflow-hidden"
                      style={{
                        background: sceneAsset?.fallbackGradient ?? DEFAULT_SCENE_FALLBACK_GRADIENT,
                      }}
                    >
                      {(activeR2Url || (card.sceneKey && !imgError[card.sceneKey])) && (
                        <img
                          src={activeArtworkSrc}
                          alt={`${card.speakerName} in ${card.sceneLabel} (${card.artStyle})`}
                          referrerPolicy="no-referrer"
                          onError={() => {
                            if (activeR2Url) {
                              setR2ImgError((prev) => ({ ...prev, [activeR2Url]: true }));
                            } else if (card.sceneKey) {
                              const key = card.sceneKey;
                              setImgError((prev) => ({ ...prev, [key]: true }));
                            }
                          }}
                          className={`w-full h-full object-cover transition-transform duration-700 ease-out ${
                            solved ? 'scale-[1.015]' : 'scale-100'
                          }`}
                        />
                      )}
                    </div>
                  ) : (
                    <div
                      data-testid="mode2-pictureless-banner"
                      className={`px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 ${
                        cardCharacterId === 'kuroha'
                          ? 'bg-gradient-to-r from-[#21151a] via-[#16121a] to-[#0f1119]'
                          : cardCharacterId === 'hina'
                            ? 'bg-gradient-to-r from-[#211814] via-[#17131a] to-[#0f121a]'
                            : 'bg-gradient-to-r from-[#151426] via-[#111320] to-[#0d1019]'
                      }`}
                      style={{ borderLeft: `3px solid ${card.speakerAccent}` }}
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.14em]">
                          <span style={{ color: card.speakerAccent }} className="font-semibold">
                            {cardCharacterId === 'kuroha'
                              ? 'Correspondence Note'
                              : cardCharacterId === 'hina'
                                ? 'Group Chat'
                                : 'Midnight Log'}
                          </span>
                          <span aria-hidden="true" className="text-white/25">
                            ·
                          </span>
                          <span className="font-[var(--font-jp)] text-[#a5b0c7] tracking-normal normal-case" lang="ja">
                            {cardCharacterId === 'kuroha'
                              ? '手紙メモ'
                              : cardCharacterId === 'hina'
                                ? 'メッセージ · 既読'
                                : '深夜メモ'}
                          </span>
                        </div>
                        <p className="text-xs text-[#cfd8e9]">
                          {cardCharacterId === 'kuroha'
                            ? 'Jotted in fountain pen from Kuroha’s stationery desk — read the line closely.'
                            : cardCharacterId === 'hina'
                              ? 'Quick ping from Hina’s phone — catch the word from her tone.'
                              : 'Margin note from Shiori’s late-night notebook — trace the context.'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 text-right">
                        <span
                          className="text-xs font-[var(--font-jp)] opacity-80"
                          style={{ color: card.speakerAccent }}
                          lang="ja"
                        >
                          {card.speakerJp}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Sentence Dialogue Interface cleanly BELOW the image */}
                  <div
                    data-testid="mode2-sentence-panel"
                    className="bg-[#0d1018] border-t border-white/[0.09] px-4 sm:px-6 py-4 space-y-2.5"
                  >
                    {/* Speaker Nameplate + Provenance Hook (never spoils target kanji before solve) */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className="font-[var(--font-jp)] font-semibold tracking-wide"
                          style={{ color: card.speakerAccent }}
                          lang="ja"
                        >
                          {card.speakerJp}
                        </span>
                        <span aria-hidden="true" className="text-white/30">
                          ·
                        </span>
                        <span className="font-medium text-white">{card.speakerName}</span>
                        <span aria-hidden="true" className="text-white/30">
                          ·
                        </span>
                        <span className="text-[#b5bfd4]">
                          {tone === 'casual' ? 'Casual / Social' : 'Polite'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 min-w-0">
                        {isVerifiedForgedWord ? (
                          <Sparkles className="w-3.5 h-3.5 text-[#f5d076] shrink-0" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#68e6b0] shrink-0" />
                        )}
                        <span
                          className={
                            isVerifiedForgedWord
                              ? 'text-[#f5d076] font-medium'
                              : 'text-[#a8e6cf] font-medium'
                          }
                        >
                          {!roundEnded
                            ? isVerifiedForgedWord
                              ? 'Forged Word Hook (Golden Typing Bar)'
                              : card.forgedHookDemo
                                ? 'Mode 1 Kanji Sync · Practice in living context'
                                : card.hookBannerText
                                    .replaceAll(card.featuredWord, '「　」')
                                    .replaceAll(card.targetChar, '　')
                            : isVerifiedForgedWord
                              ? `Built from your Forged Word 「${card.featuredWord}」 (verified in Golden Typing Bar)`
                              : card.forgedHookDemo
                                ? `Context mastery for 「${card.featuredWord}」 · synced with Mode 1`
                                : card.hookBannerText}
                        </span>
                      </div>
                    </div>

                    {/* Smart Contextual Knowledge Note (Hidden during Enhanced No-Aid Challenges) */}
                    {!roundEnded &&
                      !isEnhancedLocked &&
                      !knowledgeNote.retired &&
                      (knowledgeNote.showAutomatically || showHint) && (
                        <div
                          data-testid="mode2-knowledge-note"
                          className="rounded-[12px] bg-[#121724] border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs animate-fade-up"
                          style={{ borderColor: `${knowledgeNote.accentHex}40` }}
                        >
                          <div className="min-w-0">
                            <span className="font-semibold" style={{ color: knowledgeNote.accentHex }}>
                              {knowledgeNote.headline}
                            </span>
                            <span className="text-[#b4bfd2] ml-2">{knowledgeNote.detail}</span>
                          </div>
                          <span className="font-mono text-[10px] text-[#8994a9] shrink-0">
                            {hintEligibility.helperText}
                          </span>
                        </div>
                      )}

                    {/* Interactive Japanese Sentence with Full Native Kanji, Romaji, Chunking, & Tap-to-Peek */}
                    <div
                      data-testid="mode2-sentence-display"
                      lang="ja"
                      className="flex flex-wrap items-start gap-y-2 leading-tight text-2xl sm:text-3xl font-[var(--font-jp)] text-white"
                    >
                      {tokenChunks.map((group, gIdx) => (
                        <span
                          key={`chunk-${gIdx}`}
                          className={`inline-flex flex-wrap items-start transition-all ${
                            smartChunking && gIdx > 0 ? 'ml-3 sm:ml-4' : ''
                          }`}
                        >
                          {group.map(({ tok, flatIdx }, tIdx) => {
                            const isAtomicPartner = atomicCompoundIndices.has(flatIdx) && !tok.isBlank;
                            const resolved = resolveBetaTokenDisplay(
                              tok,
                              knownKanji,
                              effectiveAutoHiragana,
                              roundEnded ? card.targetChar : null,
                              isAtomicPartner
                            );
                            const cleanRomaji = sanitizeRomajiDisplay(tok.romaji);
                            const isPeeked = peekedToken === tok;

                            if (tok.isPunct) {
                              return (
                                <span
                                  key={`${gIdx}-${tIdx}`}
                                  className="inline-flex flex-col items-center py-0.5 text-white/80"
                                >
                                  <span>{tok.kanjiForm}</span>
                                  {effectiveShowRomaji && (
                                    <span
                                      aria-hidden="true"
                                      className="text-[11px] font-mono mt-0.5 leading-none select-none opacity-0"
                                    >
                                      &nbsp;
                                    </span>
                                  )}
                                </span>
                              );
                            }

                            if (tok.isBlank) {
                              return (
                                <span
                                  key={`${gIdx}-${tIdx}`}
                                  data-testid="mode2-blank-slot"
                                  style={
                                    solved
                                      ? {
                                          borderColor: `${targetAura2Accent}99`,
                                          backgroundColor: `${targetAura2Accent}22`,
                                          boxShadow: `0 0 22px -4px ${targetAura2Accent}66`,
                                        }
                                      : roundLost
                                        ? {
                                            borderColor: '#f06464cc',
                                            backgroundColor: 'rgba(240, 100, 100, 0.16)',
                                            boxShadow: '0 0 18px -4px rgba(240, 100, 100, 0.5)',
                                          }
                                        : undefined
                                  }
                                  className={`inline-flex flex-col items-center mx-1 px-2.5 py-0.5 rounded-[12px] border font-[var(--font-kanji)] transition-all ${
                                    solved
                                      ? justBrightened
                                        ? 'kanji-brighten-burst text-white'
                                        : 'text-white'
                                      : roundLost
                                        ? 'text-[#fecaca]'
                                        : 'bg-[#07070b]/90 border-[#f5d076]/55 text-[#f5d076]'
                                  }`}
                                >
                                  {solved ? (
                                    <span
                                      className="font-[var(--font-kanji)] font-semibold leading-none"
                                      style={{
                                        color: '#ffffff',
                                        textShadow: `0 0 14px ${targetAura2Accent}cc`,
                                      }}
                                    >
                                      {card.targetChar}
                                    </span>
                                  ) : (
                                    <span>{resolved.text}</span>
                                  )}
                                  {effectiveShowRomaji && (
                                    <span
                                      data-testid="mode2-blank-romaji"
                                      className={`text-[11px] font-mono mt-0.5 leading-none ${
                                        roundLost ? 'text-[#fca5a5]' : 'text-[#f5d076]/85'
                                      }`}
                                    >
                                      {roundEnded ? cleanRomaji : '···'}
                                    </span>
                                  )}
                                </span>
                              );
                            }

                            return (
                              <button
                                key={`${gIdx}-${tIdx}`}
                                type="button"
                                data-mode2-token={tok.kanjiForm}
                                onClick={() =>
                                  setPeekedToken((prev) => (prev === tok ? null : tok))
                                }
                                title={`Tap to peek: ${tok.kanjiForm}`}
                                className={`inline-flex flex-col items-center rounded-[8px] px-0.5 py-0.5 transition-colors cursor-pointer ${
                                  isPeeked
                                    ? 'bg-[#f5d076]/22 text-[#fef3c7]'
                                    : smartChunking && tok.isParticle
                                      ? 'text-[#c4b5fd] bg-[#b794f4]/14 px-1 mx-0.5'
                                      : resolved.softenedFromKanji
                                        ? 'text-[#d8f3e5] underline decoration-dotted decoration-[#68e6b0]/55 underline-offset-4 hover:bg-white/10'
                                        : 'text-white hover:bg-white/10'
                                }`}
                              >
                                {resolved.furigana ? (
                                  <ruby>
                                    {resolved.text}
                                    <rt className="text-[10px] text-[#9bf0c9] font-normal">
                                      {resolved.furigana}
                                    </rt>
                                  </ruby>
                                ) : (
                                  <span>{resolved.text}</span>
                                )}
                                {effectiveShowRomaji && (
                                  <span className="text-[11px] font-mono text-[#a9bad6] mt-0.5 leading-none">
                                    {cleanRomaji || '\u00A0'}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </span>
                      ))}
                    </div>

                    <div className="text-[11px] text-[#9aa5ba]">
                      Tap any word in the sentence to peek at its meaning or casual contraction.
                    </div>
                  </div>

                  {/* Tap-to-Peek Inline Gloss Drawer */}
                  {peekedToken && (
                    <div
                      data-testid="mode2-peek-gloss"
                      className="px-4 sm:px-6 py-3 bg-[#151a26] border-t border-[#f5d076]/25 flex flex-wrap items-center justify-between gap-3 animate-fade-up"
                    >
                      <div className="flex flex-wrap items-baseline gap-2.5 text-sm">
                        <span className="font-[var(--font-jp)] text-base font-semibold text-[#fef3c7]" lang="ja">
                          {peekedToken.kanjiForm}
                        </span>
                        {peekedToken.kanjiForm !== peekedToken.hiragana && (
                          <span className="font-[var(--font-jp)] text-xs text-[#9bb0d4]" lang="ja">
                            {peekedToken.hiragana}
                          </span>
                        )}
                        <span className="font-mono text-xs text-[#8994a9]">{peekedToken.romaji}</span>
                        <span aria-hidden="true" className="text-white/20">
                          ·
                        </span>
                        <span className="text-white font-medium">
                          {!roundEnded
                            ? peekedToken.gloss
                                .replaceAll(card.featuredWord, '「　」')
                                .replaceAll(card.targetChar, '　')
                            : peekedToken.gloss}
                        </span>
                        {peekedToken.casualNote && (
                          <>
                            <span aria-hidden="true" className="text-white/20">
                              ·
                            </span>
                            <span className="text-xs text-[#f5d076]">{peekedToken.casualNote}</span>
                          </>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setPeekedToken(null)}
                        aria-label="Close word gloss"
                        className="p-1 text-[#8994a9] hover:text-white cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  {/* Whole-Word Personality Hint Banner (Synced with Explaining Chibi) */}
                  {showHint && !roundEnded && !isEnhancedLocked && (
                    <div
                      data-testid="mode2-whole-word-hint-box"
                      className="px-4 sm:px-6 py-3 bg-[#1a1812] border-t border-[#f5d076]/25 text-xs sm:text-sm text-[#ecd29b] flex items-start gap-2.5 animate-fade-up"
                    >
                      <Lightbulb className="w-4 h-4 text-[#f5d076] shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <div className="text-[11px] font-mono text-[#f5d076]">
                          {personalityHint.slangTag} · 0 pt deduction
                        </div>
                        <div className="text-[#fef3c7] leading-snug">{personalityHint.clueEn}</div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Expanded & Randomized Kanji Choice Tiles (12 = 2× or 18 = 3×) + 3-Attempt Spark Rail */}
                <div className="squircle-panel p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <div className="flex flex-wrap items-center gap-2.5 text-xs">
                      <span className="text-[#9aa5ba]">
                        Choose the missing Kanji for 「{card.featuredWord.replace(card.targetChar, '　')}」
                      </span>
                      {/* 3-Attempt Forge Sparks Indicator */}
                      <span
                        data-testid="mode2-attempts-indicator"
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-mono text-[11px] border ${
                          roundLost
                            ? 'bg-[#f06464]/16 border-[#f06464]/50 text-[#fca5a5]'
                            : attemptsRemaining === 1
                              ? 'bg-[#fb923c]/16 border-[#fb923c]/50 text-[#fdba74]'
                              : 'bg-[#121620] border-white/10 text-[#dce3f0]'
                        }`}
                      >
                        <span className="tracking-widest" aria-hidden="true">
                          {Array.from({ length: maxAttempts }).map((_, i) => (
                            <span
                              key={i}
                              className={
                                i < attemptsRemaining && !roundLost
                                  ? attemptsRemaining === 1
                                    ? 'text-[#fb923c]'
                                    : 'text-[#f5d076]'
                                  : 'text-white/20'
                              }
                            >
                              ♦
                            </span>
                          ))}
                        </span>
                        <span>
                          {roundLost
                            ? 'Lost (0/3)'
                            : attemptsRemaining === 1
                              ? 'Last Try!'
                              : `${attemptsRemaining}/${maxAttempts} tries`}
                        </span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono tabular-nums text-[#7c869b]">
                      <span
                        className="inline-flex items-center gap-1 text-[#9aa5ba]"
                        title="Hick-Hyman grid-adjusted speed par and Shannon XP multiplier"
                      >
                        <Timer className="w-3 h-3 text-[#7dd3fc]" />
                        {(activeParMs / 1000).toFixed(1)}s par · ×{activeChoiceMultiplier.toFixed(2)}
                      </span>
                      {targetPsychometrics.attempts > 0 && (
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] border"
                          style={{
                            color: targetPsychometrics.accentHex,
                            borderColor: `${targetPsychometrics.accentHex}55`,
                            backgroundColor: `${targetPsychometrics.accentHex}16`,
                          }}
                        >
                          {targetPsychometrics.statusLabel} · {targetPsychometrics.recallPct}%
                        </span>
                      )}
                      {promoStatus.promotionReady && (
                        <button
                          type="button"
                          data-testid="mode2-inline-promotion-btn"
                          onClick={() => setPromotionModalChar(card.targetChar)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] font-sans text-xs font-semibold text-[#0e1017] bg-[#f5d076] hover:brightness-105 cursor-pointer"
                        >
                          <Award className="w-3.5 h-3.5" />
                          Take Promotion Trial
                        </button>
                      )}
                    </div>
                  </div>

                  <div
                    data-testid="mode2-choices-grid"
                    className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5"
                    role="group"
                    aria-label="Mode 2 kanji choices"
                  >
                    {randomizedChoices.map((opt, idx) => {
                      const isWrong = wrongChars.includes(opt.char);
                      const isTarget = opt.char === card.targetChar;
                      const isSolvedTarget = solved && isTarget;
                      const isLostTarget = roundLost && isTarget;
                      const isShaking = shakeChar === opt.char;
                      const optStatus = getKanjiVisualStatus(opt.char, save);

                      let cls =
                        'bg-[#171b24] hover:bg-[#222938] border-white/[0.09] hover:border-white/25 text-white';
                      if (isSolvedTarget) {
                        cls = 'text-white';
                      } else if (isLostTarget) {
                        cls = 'bg-[#f06464]/18 border-[#f06464]/80 text-[#fef2f2] ring-2 ring-[#f06464]/45';
                      } else if (isWrong) {
                        cls = 'bg-[#f06464]/10 border-[#f06464]/35 text-[#e49696] opacity-45';
                      } else if (roundEnded) {
                        cls = 'bg-[#12161f] border-white/[0.04] text-[#6d7688] opacity-40';
                      }

                      const isDisabled = roundEnded || isWrong;
                      const enableFlame = !isDisabled && !isSolvedTarget && !isLostTarget;

                      const optAura2 = isSolvedTarget
                        ? evaluateLiveKanjiAura2(opt.char, save.progress[opt.char])
                        : null;
                      const optDom =
                        optAura2 && optAura2.dominantAuraId
                          ? CONDENSED_ESSENCES[optAura2.dominantAuraId]
                          : null;
                      const solvedAccent = optDom?.primaryHex ?? targetAura2Accent;

                      return (
                        <FlameInteractiveTile
                          key={opt.char}
                          flameEnabled={enableFlame}
                          track2D
                          targetId="mode2-choice-btn"
                          targetLabel="Mode 2 · Kanji Choice"
                          data-testid={`mode2-choice-${opt.char}`}
                          data-sfx="custom"
                          data-choice-index={idx}
                          disabled={isDisabled}
                          onClick={() => handlePickChoice(opt.char)}
                          style={
                            isSolvedTarget
                              ? {
                                  borderColor: `${solvedAccent}bb`,
                                  background: `radial-gradient(circle at 50% 35%, ${solvedAccent}2e, rgba(7,7,11,0.96) 85%)`,
                                  boxShadow: `0 0 26px -4px ${solvedAccent}75`,
                                }
                              : undefined
                          }
                          className={`squircle-btn w-full h-19 sm:h-21 border cursor-pointer disabled:cursor-default ${cls} ${
                            isShaking ? 'animate-shake' : ''
                          } ${isSolvedTarget && justBrightened ? 'kanji-brighten-burst' : ''}`}
                        >
                          <span className="absolute top-1 left-1.5 text-[9px] font-mono text-white/25 tabular-nums select-none">
                            {idx + 1}
                          </span>
                          <span
                            className="font-[var(--font-kanji)] text-2xl sm:text-3xl leading-none"
                            style={
                              isSolvedTarget
                                ? {
                                    color: '#ffffff',
                                    textShadow: `0 0 14px ${solvedAccent}cc`,
                                  }
                                : undefined
                            }
                            lang="ja"
                          >
                            {opt.char}
                          </span>
                          {isSolvedTarget && (
                            <span
                              className="text-[10px] font-mono font-medium truncate max-w-[92%]"
                              style={{ color: optDom?.secondaryHex ?? solvedAccent }}
                            >
                              {optAura2 && optAura2.activeAuraCount > 0 && optDom
                                ? `${optDom.name} T${getMaxTier(optAura2.tiers)}`
                                : opt.meaning}
                            </span>
                          )}
                          {isLostTarget && (
                            <span className="text-[10px] font-semibold text-[#fca5a5] truncate max-w-[92%]">
                              Answer · {opt.meaning}
                            </span>
                          )}
                          {isWrong && <span className="text-[10px] text-[#f06464]">Miss</span>}
                        </FlameInteractiveTile>
                      );
                    })}
                  </div>
                </div>

                {/* Post-Round Outcome Reveal (Aura 2.0 Evolving Card + Viterbi HMM + Points/XP) */}
                {roundEnded && (
                  <div
                    data-testid="mode2-solve-reveal"
                    data-round-outcome={roundLost ? 'lost' : 'won'}
                    className={`relative squircle-panel p-5 sm:p-6 space-y-4 animate-pop bg-[#060609]/95 ${
                      roundLost ? 'border-[#f06464]/50' : 'border-white/[0.14]'
                    }`}
                  >
                    <GlowingEffect targetId="mode2-reveal-panel" targetLabel="Mode 2 · Outcome Card" />

                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
                      <div
                        className={`flex items-center gap-2 font-semibold ${
                          roundLost ? 'text-[#f87171]' : 'text-[#68e6b0]'
                        }`}
                      >
                        {roundLost ? (
                          <XCircle className="w-5 h-5 shrink-0" />
                        ) : (
                          <CheckCircle2 className="w-5 h-5 shrink-0" />
                        )}
                        <span>
                          {card.featuredWord} ({card.featuredWordReading} · {kanaToRomaji(card.featuredWordReading)}) — {card.featuredWordMeaning}
                        </span>
                      </div>

                      {/* Visible Points, Speed Bonus, XP & Loss Feedback Badges */}
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
                        {lastSolveFeedback?.lost ? (
                          <>
                            <span
                              data-testid="mode2-solve-points-badge"
                              className="px-2.5 py-1 rounded-[8px] bg-[#f06464]/18 border border-[#f06464]/55 text-[#fca5a5] font-semibold"
                            >
                              {lastSolveFeedback.ratingLabel} · 0 pts
                            </span>
                            <span
                              data-testid="mode2-solve-xp-badge"
                              className="px-2.5 py-1 rounded-[8px] bg-white/[0.04] border border-white/10 text-[#9aa5ba] font-semibold"
                            >
                              0 XP
                            </span>
                          </>
                        ) : (
                          <>
                            {lastSolveFeedback && !lastSolveFeedback.wasDrillReplay && (
                              <span
                                data-testid="mode2-solve-points-badge"
                                className="px-2.5 py-1 rounded-[8px] bg-[#f5d076]/16 border border-[#f5d076]/45 text-[#f5d076] font-semibold"
                              >
                                +{lastSolveFeedback.baseScore} pts
                              </span>
                            )}
                            {lastSolveFeedback && !lastSolveFeedback.wasDrillReplay && lastSolveFeedback.speedBonus > 0 && (
                              <span
                                data-testid="mode2-solve-speed-badge"
                                title={`${(lastSolveFeedback.elapsedMs / 1000).toFixed(1)}s vs ${(lastSolveFeedback.parMs / 1000).toFixed(1)}s par`}
                                className="px-2.5 py-1 rounded-[8px] bg-[#38bdf8]/16 border border-[#38bdf8]/45 text-[#7dd3fc] font-semibold"
                              >
                                +{lastSolveFeedback.speedBonus} Speed ({(lastSolveFeedback.elapsedMs / 1000).toFixed(1)}s)
                              </span>
                            )}
                            {lastSolveFeedback && (
                              <span
                                data-testid="mode2-solve-xp-badge"
                                className={`px-2.5 py-1 rounded-[8px] border font-semibold ${
                                  lastSolveFeedback.stageXpCapped
                                    ? 'bg-[#f5d076]/14 border-[#f5d076]/45 text-[#fef3c7]'
                                    : 'bg-[#2ec486]/16 border-[#2ec486]/45 text-[#68e6b0]'
                                }`}
                              >
                                {lastSolveFeedback.stageXpCapped
                                  ? 'Stage XP Capped · Promotion Ready'
                                  : `+${lastSolveFeedback.xpEarned} XP${lastSolveFeedback.enhancedBonus ? ' · Hard +50%' : ''}${lastSolveFeedback.choiceMultiplier > 1 ? ` · ×${lastSolveFeedback.choiceMultiplier.toFixed(2)}` : ''}`}
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {/* Live Aura 2.0 Evolving Card + Viterbi HMM Telemetry + Sentence Breakdown */}
                    <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
                      <div
                        data-testid="mode2-aura2-card"
                        className="flex flex-col items-center gap-1.5 shrink-0"
                      >
                        <AuraEvolutionCard
                          char={card.targetChar}
                          meaning={card.featuredWordMeaning}
                          reading={card.featuredWordReading}
                          tiers={targetAura2.tiers}
                          tuning={cardTuning}
                          upgradeBurstKey={cardBurstKey}
                          width={136}
                          height={170}
                        />
                        <div className="flex flex-wrap items-center justify-center gap-1 text-[10px] font-mono">
                          <span
                            data-testid="mode2-viterbi-pill"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-semibold"
                            style={{
                              borderColor: `${targetViterbiState.accentHex}55`,
                              backgroundColor: `${targetViterbiState.accentHex}16`,
                              color: targetViterbiState.accentHex,
                            }}
                          >
                            <Brain className="w-2.5 h-2.5" />
                            {targetViterbiState.code} · {targetViterbiState.name}
                          </span>
                        </div>
                        <div className="text-[10px] font-mono text-[#9aa5ba]">
                          {targetAura2.activeAuraCount > 0 && targetAura2.dominantAuraId ? (
                            <span
                              style={{
                                color: CONDENSED_ESSENCES[targetAura2.dominantAuraId].secondaryHex,
                              }}
                            >
                              {CONDENSED_ESSENCES[targetAura2.dominantAuraId].name} T
                              {getMaxTier(targetAura2.tiers)}
                              {targetAura2.activeAuraCount > 1
                                ? ` +${targetAura2.activeAuraCount - 1}`
                                : ''}
                            </span>
                          ) : (
                            <span>T0 Hollow Vessel</span>
                          )}
                        </div>
                      </div>

                      <div className="flex-1 min-w-0 w-full space-y-3">
                        {/* Kanji Viterbi × Bayesian Status + Mode 2 Stage XP Bar */}
                        <div className="rounded-[12px] bg-[#07070b] border border-white/[0.09] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                          <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                            <span
                              data-testid="mode2-kanji-psycho-badge"
                              className="px-2 py-0.5 rounded-full font-mono text-[11px] font-semibold border whitespace-nowrap"
                              style={{
                                color: targetPsychometrics.accentHex,
                                borderColor: `${targetPsychometrics.accentHex}55`,
                                backgroundColor: `${targetPsychometrics.accentHex}18`,
                              }}
                            >
                              {targetPsychometrics.summaryLine}
                            </span>
                            <span className="font-mono text-[11px] text-[#9aa5ba] tabular-nums whitespace-nowrap">
                              Stage {promoStatus.currentStage} ({promoStatus.stageXp}/{promoStatus.stageXpCap} XP) · S={targetPsychometrics.stabilityDays}d
                            </span>
                          </div>
                          {promoStatus.promotionReady ? (
                            <button
                              type="button"
                              onClick={() => setPromotionModalChar(card.targetChar)}
                              className="px-2.5 py-1 rounded-[8px] font-semibold text-[#0e1017] bg-[#f5d076] hover:brightness-105 cursor-pointer whitespace-nowrap"
                            >
                              Take Type-Bar Promotion Trial
                            </button>
                          ) : roundLost ? (
                            <span className="text-[11px] text-[#fca5a5]">
                              Lapse recorded · Free Hint restored
                            </span>
                          ) : (
                            <span className="text-[11px] text-[#8994a9]">
                              {lastSolveFeedback?.ratingLabel}
                            </span>
                          )}
                        </div>

                        {evolutionBanner && (
                          <div
                            data-testid="mode2-aura-evolution-banner"
                            className="rounded-[12px] px-3.5 py-2.5 bg-[#07070b] border flex items-center gap-2.5 animate-pop"
                            style={{ borderColor: `${evolutionBanner.accentHex}75` }}
                          >
                            <Sparkles
                              className="w-4 h-4 shrink-0"
                              style={{ color: evolutionBanner.accentHex }}
                            />
                            <div className="min-w-0 text-xs">
                              <div className="font-semibold text-white">{evolutionBanner.headline}</div>
                              <div className="text-[#b4bfd2] mt-0.5">{evolutionBanner.detail}</div>
                            </div>
                          </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
                          <div className="space-y-1">
                            <div className="text-xs text-[#8994a9]">Full Native Japanese</div>
                            <div className="text-base sm:text-lg font-[var(--font-jp)] text-white" lang="ja">
                              {variant.fullNative}
                            </div>
                            <div className="text-xs font-[var(--font-jp)] text-[#9bb0d4]" lang="ja">
                              {variant.fullHiragana}
                            </div>
                          </div>

                          <div className="space-y-1">
                            <div className="text-xs text-[#8994a9]">Natural Meaning &amp; Note</div>
                            <div className="text-sm text-[#f0f4fa] font-medium">
                              {variant.english}
                            </div>
                            <div className="text-xs text-[#c7b88d] leading-relaxed">
                              {variant.nuanceNote}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        data-testid="mode2-drill-same-kanji"
                        onClick={() => resetCardState(true)}
                        className="relative squircle-btn py-3 px-4 text-sm font-medium text-[#e2e8f0] bg-white/[0.05] hover:bg-white/[0.11] border border-white/12 inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                      >
                        <GlowingEffect targetId="mode2-drill-btn" targetLabel="Mode 2 · Drill Again" />
                        <RotateCcw className="w-4 h-4 text-[#f5d076]" />
                        <span>
                          Drill 「{card.targetChar}」 Again (
                          {sameKanjiStreak && sameKanjiStreak.char === card.targetChar
                            ? Math.min(sameKanjiStreak.count, CHIBI_STREAK_TARGET)
                            : 0}
                          /{CHIBI_STREAK_TARGET})
                        </span>
                      </button>

                      <button
                        type="button"
                        data-testid="mode2-next-scene"
                        onClick={handleNext}
                        className="relative squircle-btn flex-1 py-3 px-5 text-sm font-semibold text-white bg-white/[0.10] hover:bg-white/[0.18] border border-white/25 hover:border-white/40 inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
                      >
                        <GlowingEffect targetId="mode2-next-btn" targetLabel="Mode 2 · Next Sentence" />
                        <span>
                          {activeRoundIndex + 1 >= activeTotalRounds
                            ? 'View Graded Session Summary'
                            : `Next Sentence (${activeRoundIndex + 2} / ${activeTotalRounds})`}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Frameless Floating Chibi Companion Mascot (Desktop sidebar) */}
              <div className="hidden lg:block">
                <KurohaChibiMascot
                  skin={chibiSkin}
                  mood={activeChibiMood}
                  isManualOverride={manualChibiMood !== null}
                  sameKanjiStreak={sameKanjiStreak}
                  overrideBubble={chibiOverrideBubble}
                  reactionNonce={chibiReactionNonce}
                  onSelectSkin={setChibiSkin}
                  onSelectManualMood={(m) => setManualChibiMood(m)}
                  onResetAuto={() => setManualChibiMood(null)}
                />
              </div>
            </div>
            </>
          )}
        </>
      )}

      {/* Type-Bar Promotion Gate Modal */}
      {promotionModalChar && (
        <Mode2PromotionGateModal
          targetChar={promotionModalChar}
          save={save}
          onComplete={(params) => {
            onRecordMode2PromotionGate(params);
          }}
          onClose={() => setPromotionModalChar(null)}
        />
      )}

      {/* Adaptive Struggling Detection Study Action Plan Drawer */}
      {studyPlanOpen && (
        <Mode2StudyPlanDrawer
          plan={studyPlan}
          dynamicAidPreference={dynamicAidPref}
          onToggleDynamicAid={setDynamicAidPref}
          onStartRecoverySet={handleStartRecoverySet}
          onClose={() => setStudyPlanOpen(false)}
        />
      )}
    </div>
  );
}
