import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Compass,
  Eye,
  Gauge,
  Languages,
  Layers,
  Lightbulb,
  Lock,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  SplitSquareHorizontal,
  X,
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
  AuraEvolutionEvent,
  detectAuraEvolution,
  evaluateKanjiAuras,
} from '../engine/auras';
import {
  buildMode2StudyActionPlan,
  computeMode2AdaptiveProfile,
  computeMode2PromotionStatus,
} from '../engine/mode2AdaptiveEngine';
import {
  buildMode2KnowledgeNote,
  buildPersonalityWholeWordHint,
  getEligibleMode25Memories,
  getKanjiVisualStatus,
  getSmartOrderedCuratedCards,
  hasTypedWordInMode1Forge,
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
import { PlayerSaveData } from '../types/kanji';
import { kanaToRomaji } from '../utils/japanese';
import { CharacterWorldsFoundation, R2SyncUiState } from './CharacterWorldsFoundation';
import { LivingKanjiGlyph } from './KanjiAuraFrame';
import { ChibiOverrideBubble, ChibiSkin, KurohaChibiMascot } from './KurohaChibiMascot';
import { Mode25IntegratedPanel } from './Mode25IntegratedPanel';
import { Mode2PromotionGateModal } from './Mode2PromotionGateModal';
import { Mode2StudyPlanDrawer } from './Mode2StudyPlanDrawer';

export type Mode2WorkspaceTab = 'worlds' | 'play' | 'mode25';

interface Mode2WorkspaceProps {
  save: PlayerSaveData;
  initialTab?: Mode2WorkspaceTab;
  onRecordMode2Outcome: (params: Parameters<typeof applyMode2WordOutcome>[1]) => void;
  onRecordMode2Miss: (wordKey: string) => void;
  onRecordMode25Outcome: (params: Parameters<typeof applyMode25ReverseOutcome>[1]) => void;
  onRecordMode2PromotionGate: (params: Parameters<typeof applyMode2PromotionGateResult>[1]) => void;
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
  initialTab = 'worlds',
  onRecordMode2Outcome,
  onRecordMode2Miss,
  onRecordMode25Outcome,
  onRecordMode2PromotionGate,
  onExit,
}: Mode2WorkspaceProps) {
  const [activeTab, setActiveTab] = useState<Mode2WorkspaceTab>(initialTab);
  const [curatedOrder, setCuratedOrder] = useState<BetaMode2Card[]>(() =>
    getSmartOrderedCuratedCards(save)
  );
  const [cardIndex, setCardIndex] = useState(0);
  const [dynamicQueue, setDynamicQueue] = useState<CharacterWordEntry[] | null>(null);
  const [dynamicIndex, setDynamicIndex] = useState(0);
  const [finished, setFinished] = useState(false);

  // Live learner reading settings: Full Native Kanji ON (autoHiragana = false), Romaji ON by default
  const [autoHiragana, setAutoHiragana] = useState(false);
  const [tone, setTone] = useState<BetaTone>('casual');
  const [smartChunking, setSmartChunking] = useState(false);
  const [showRomaji, setShowRomaji] = useState(true);

  // Per-card interaction state
  const [wrongChars, setWrongChars] = useState<string[]>([]);
  const [shakeChar, setShakeChar] = useState<string | null>(null);
  const [solved, setSolved] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [justBrightened, setJustBrightened] = useState(false);
  const [evolutionBanner, setEvolutionBanner] = useState<AuraEvolutionEvent | null>(null);
  const [peekedToken, setPeekedToken] = useState<BetaSentenceToken | null>(null);
  const [solvedIds, setSolvedIds] = useState<string[]>([]);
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
  const [chibiSkin, setChibiSkin] = useState<ChibiSkin>('shiori');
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
      const built = buildCharacterWordMode2Card(
        activeDynamicWord,
        dynamicIndex + 1,
        r2LiveKeys,
        adaptiveProfile.sentenceTier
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
  ]);
  const variant = card.variants[tone];
  const cardCharacterId = useMemo(() => resolveCardCharacterId(card), [card]);

  // Keep chibi skin naturally synced to the active heroine when moving cards
  useEffect(() => {
    setChibiSkin(cardCharacterId);
    cardStartedAtRef.current = Date.now();
  }, [card.id, cardCharacterId]);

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

  // Adaptive aid enforcement:
  // - Enhanced Difficulty locks aids (no romaji, no hints) during active challenge for +50% bonus XP
  // - Struggling dynamic aid keeps romaji on and unlocks hints to support recovery
  const isEnhancedLocked = adaptiveProfile.isEnhancedChallenge && !solved;
  const effectiveShowRomaji = isEnhancedLocked
    ? false
    : dynamicAidPref && adaptiveProfile.isStruggling
      ? true
      : showRomaji;
  const effectiveCanUseHint = isEnhancedLocked
    ? false
    : (dynamicAidPref && adaptiveProfile.isStruggling) || hintEligibility.canUseHint;
  const showCoachingCard =
    !solved &&
    dismissedCoachCardId !== card.id &&
    (adaptiveProfile.isStruggling || wrongChars.length >= 2);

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
    // Never mask a wrong-answer reaction bubble with an active hint bubble
    if (wrongPulseActive) return null;
    if (showHint && !solved && !isEnhancedLocked && manualChibiMood === null) {
      return {
        jp: personalityHint.jpIntro,
        en: personalityHint.clueEn,
        tag: `${personalityHint.slangTag} · 0 pt deduction`,
      };
    }
    return null;
  }, [wrongPulseActive, showHint, solved, isEnhancedLocked, manualChibiMood, personalityHint]);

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
        autoHiragana,
        null,
        atomicCompoundIndices.has(idx)
      );
      return res.softenedFromKanji;
    }).length;
  }, [variant.tokens, knownKanji, autoHiragana, atomicCompoundIndices]);

  const resetCardState = () => {
    if (wrongPulseTimerRef.current !== null) {
      window.clearTimeout(wrongPulseTimerRef.current);
      wrongPulseTimerRef.current = null;
    }
    setWrongChars([]);
    setShakeChar(null);
    setWrongPulseActive(false);
    setSolved(false);
    setShowHint(false);
    setJustBrightened(false);
    setEvolutionBanner(null);
    setPeekedToken(null);
    setManualChibiMood(null);
    cardStartedAtRef.current = Date.now();
  };

  const jumpToCard = (nextIdx: number) => {
    setDynamicQueue(null);
    setForcedR2OverrideUrl(null);
    setFinished(false);
    setCardIndex(Math.max(0, Math.min(curatedOrder.length - 1, nextIdx)));
    resetCardState();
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
    setDynamicQueue(queue);
    setDynamicIndex(startIdx);
    setForcedR2OverrideUrl(null);
    setChibiSkin(word.characterId);
    setFinished(false);
    resetCardState();
    setActiveTab('play');
  };

  const handlePlayHeroineDeck = (characterId: StarterCharacterId) => {
    // Smart Prioritization: words with kanji the player already knows come FIRST
    const bank = sortHeroineWords(CHARACTER_WORD_BANKS[characterId], 'smart_priority', save);
    setDynamicQueue(bank);
    setDynamicIndex(0);
    setForcedR2OverrideUrl(null);
    setChibiSkin(characterId);
    setFinished(false);
    resetCardState();
    setActiveTab('play');
  };

  const handlePreviewGeneratedScene = (
    sceneKey: BetaSceneKey,
    characterId: StarterCharacterId
  ) => {
    const curatedIdx = curatedOrder.findIndex((c) => c.sceneKey === sceneKey);
    setChibiSkin(characterId);
    if (curatedIdx >= 0) {
      jumpToCard(curatedIdx);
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
    setDynamicQueue(queue);
    setDynamicIndex(0);
    setForcedR2OverrideUrl(buildR2SceneUrl(scene.r2ObjectKey));
    setChibiSkin(scene.characterId);
    setFinished(false);
    resetCardState();
    setActiveTab('play');
  };

  const handleReviewKanjiInMode2 = (kanjiChar: string) => {
    const matching = ALL_STARTER_WORDS.filter((w) => w.kanjiChars.includes(kanjiChar));
    if (matching.length > 0) {
      const sorted = sortHeroineWords(matching, 'smart_priority', save);
      setDynamicQueue(sorted);
      setDynamicIndex(0);
      setForcedR2OverrideUrl(null);
      setChibiSkin(sorted[0].characterId);
      setFinished(false);
      resetCardState();
      setActiveTab('play');
      return;
    }
    const curatedIdx = curatedOrder.findIndex((c) => c.targetChar === kanjiChar);
    if (curatedIdx >= 0) {
      jumpToCard(curatedIdx);
    }
    setActiveTab('play');
  };

  const handleStartRecoverySet = (kanjiChars: string[]) => {
    const targetSet = new Set(kanjiChars);
    const matches = ALL_STARTER_WORDS.filter((w) =>
      w.kanjiChars.some((ch) => targetSet.has(ch))
    );
    setStudyPlanOpen(false);
    if (matches.length > 0) {
      const ordered = sortHeroineWords(matches, 'smart_priority', save).slice(0, 12);
      setDynamicQueue(ordered);
      setDynamicIndex(0);
      setForcedR2OverrideUrl(null);
      setChibiSkin(ordered[0].characterId);
      setFinished(false);
      resetCardState();
      setActiveTab('play');
    }
  };

  const handlePickChoice = (char: string) => {
    if (solved || wrongChars.includes(char)) return;
    setManualChibiMood(null);
    if (char === card.targetChar) {
      if (wrongPulseTimerRef.current !== null) {
        window.clearTimeout(wrongPulseTimerRef.current);
        wrongPulseTimerRef.current = null;
      }
      setWrongPulseActive(false);
      const elapsedMs = Math.max(400, Date.now() - cardStartedAtRef.current);
      const beforeAura = evaluateKanjiAuras(save.progress[card.targetChar]);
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
        wrongAttempts: wrongChars.length,
        usedHint: showHint && !isEnhancedLocked,
        usedRomaji: effectiveShowRomaji,
        elapsedMs,
        sourceCardId: card.id,
        enhancedChallenge: isEnhancedLocked,
      };
      const projected = applyMode2WordOutcome(save, outcomeParams);
      const afterAura = evaluateKanjiAuras(projected.progress[card.targetChar]);
      const ev = detectAuraEvolution(beforeAura, afterAura);

      setSolved(true);
      setJustBrightened(true);
      setEvolutionBanner(ev);
      setSolvedIds((prev) => (prev.includes(card.id) ? prev : [...prev, card.id]));
      setSameKanjiStreak((prev) =>
        updateSameKanjiStreak(prev, card.targetChar, wrongChars.length === 0)
      );
      onRecordMode2Outcome(outcomeParams);
      window.setTimeout(() => setJustBrightened(false), 950);
    } else {
      setSameKanjiStreak(null);
      setWrongChars((prev) => [...prev, char]);
      setShakeChar(char);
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
      window.setTimeout(() => setShakeChar(null), 320);
    }
  };

  const handleNext = () => {
    setForcedR2OverrideUrl(null);
    if (dynamicQueue) {
      if (dynamicIndex + 1 >= dynamicQueue.length) {
        setFinished(true);
      } else {
        setDynamicIndex((i) => i + 1);
        resetCardState();
      }
      return;
    }
    if (cardIndex + 1 >= curatedOrder.length) {
      setFinished(true);
    } else {
      jumpToCard(cardIndex + 1);
    }
  };

  const handleRestart = () => {
    setSolvedIds([]);
    setSameKanjiStreak(null);
    if (dynamicQueue) {
      setFinished(false);
      setDynamicIndex(0);
      resetCardState();
    } else {
      setCuratedOrder(getSmartOrderedCuratedCards(save));
      jumpToCard(0);
    }
  };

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
              <Layers className="w-4 h-4 text-[#7dd3fc] shrink-0" />
              <h1 className="font-[var(--font-display)] text-sm sm:text-lg font-semibold text-white leading-snug truncate">
                Mode 2 · Living Worlds &amp; Context
              </h1>
            </div>
            <p className="text-[11px] sm:text-xs text-[#8f99ad] leading-snug line-clamp-2 sm:line-clamp-none">
              Synced live with your Mode 1 profile · Adaptive Context Sentences &amp; Mode 2.5 Reverse Synthesis
            </p>
          </div>
        </div>

        {/* Mode Switcher: Heroine Worlds | Mode 2.0 Context | Mode 2.5 Reverse */}
        <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 rounded-[12px] bg-[#0d1017] border border-white/[0.08] w-full sm:w-auto shrink-0">
          <button
            type="button"
            data-testid="mode2-tab-worlds"
            aria-label={`Worlds · ${ALL_STARTER_WORDS.length.toLocaleString()} Words`}
            onClick={() => setActiveTab('worlds')}
            className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs rounded-[8px] transition-colors whitespace-nowrap cursor-pointer min-w-0 ${
              activeTab === 'worlds'
                ? 'bg-[#f5d076]/22 text-[#fef3c7] font-semibold'
                : 'text-[#8994a9] hover:text-white hover:bg-white/[0.05]'
            }`}
          >
            <Compass className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden truncate">Worlds</span>
            <span className="hidden sm:inline">{`Worlds · ${ALL_STARTER_WORDS.length.toLocaleString()} Words`}</span>
          </button>
          <button
            type="button"
            data-testid="mode2-tab-play"
            aria-label={`Mode 2.0 Context (${dynamicQueue ? `${dynamicIndex + 1}/${dynamicQueue.length}` : curatedOrder.length})`}
            onClick={() => setActiveTab('play')}
            className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs rounded-[8px] transition-colors whitespace-nowrap cursor-pointer min-w-0 ${
              activeTab === 'play'
                ? 'bg-[#f5d076]/22 text-[#fef3c7] font-semibold'
                : 'text-[#8994a9] hover:text-white hover:bg-white/[0.05]'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden truncate">2.0 Context</span>
            <span className="hidden sm:inline">{`Mode 2.0 · Context (${dynamicQueue ? `${dynamicIndex + 1}/${dynamicQueue.length}` : curatedOrder.length})`}</span>
          </button>
          <button
            type="button"
            data-testid="mode2-tab-mode25"
            aria-label={`Mode 2.5 Reverse (${earnedMode25Count})`}
            onClick={() => setActiveTab('mode25')}
            className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs rounded-[8px] transition-colors whitespace-nowrap cursor-pointer min-w-0 ${
              activeTab === 'mode25'
                ? 'bg-[#22d3ee]/22 text-[#cffafe] font-semibold'
                : 'text-[#8994a9] hover:text-white hover:bg-white/[0.05]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden truncate">{`2.5 (${earnedMode25Count})`}</span>
            <span className="hidden sm:inline">{`Mode 2.5 · Reverse (${earnedMode25Count})`}</span>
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
          r2LiveKeys={r2LiveKeys}
          onRecordMode25Outcome={onRecordMode25Outcome}
          onJumpToMode2={() => setActiveTab('play')}
          onReviewKanjiInMode2={handleReviewKanjiInMode2}
        />
      ) : (
        <>
          {/* Live Learner Reading Controls Strip */}
          {!finished && (
            <div
              aria-label="Mode 2 reading controls"
              className="mt-4 rounded-[18px] bg-[#121620]/90 border border-white/[0.08] px-4 py-3 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#9aa5ba]">
                {activeDynamicWord && dynamicQueue ? (
                  <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-[10px] bg-[#141926] border border-[#f5d076]/35 text-xs">
                    <span className="text-[#fef3c7] font-medium">
                      {STARTER_CHARACTER_WORLDS[activeDynamicWord.characterId].name} Word Bank ·{' '}
                      <span className="font-mono tabular-nums">
                        {dynamicIndex + 1}/{dynamicQueue.length}
                      </span>
                    </span>
                    <button
                      type="button"
                      data-testid="mode2-return-worlds"
                      onClick={() => setActiveTab('worlds')}
                      className="text-[#9bb0d4] hover:text-white underline cursor-pointer"
                    >
                      Worlds
                    </button>
                    <span aria-hidden="true" className="text-white/25">
                      ·
                    </span>
                    <button
                      type="button"
                      onClick={() => jumpToCard(0)}
                      className="text-[#9aa5ba] hover:text-white cursor-pointer"
                    >
                      Featured
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1 p-0.5 rounded-[10px] bg-[#0b0e15] border border-white/[0.07]">
                    {curatedOrder.slice(0, 10).map((c, idx) => {
                      const isCurrent = !finished && idx === cardIndex;
                      const isDone = solvedIds.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => jumpToCard(idx)}
                          aria-label={`Scene ${idx + 1}: ${c.sceneLabel}`}
                          className={`px-2 py-1 text-xs font-mono tabular-nums rounded-[7px] transition-colors cursor-pointer ${
                            isCurrent
                              ? 'bg-[#f5d076]/22 text-[#fef3c7] font-semibold'
                              : isDone
                                ? 'text-[#68e6b0] hover:bg-white/[0.06]'
                                : 'text-[#8994a9] hover:text-white hover:bg-white/[0.05]'
                          }`}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>
                )}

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
                  aria-pressed={autoHiragana}
                  onClick={() => {
                    setAutoHiragana((v) => !v);
                    setPeekedToken(null);
                  }}
                  className={`squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border whitespace-nowrap cursor-pointer ${
                    autoHiragana
                      ? 'bg-[#2ec486]/16 border-[#2ec486]/45 text-[#9bf0c9]'
                      : 'bg-white/[0.04] border-white/10 text-[#b4bfd2] hover:text-white'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  {autoHiragana ? 'Auto Hiragana (i+1)' : 'Full Native Kanji'}
                </button>

                <div className="flex items-center gap-1 p-0.5 rounded-[10px] bg-[#0b0e15] border border-white/[0.07]">
                  <button
                    type="button"
                    data-testid="mode2-tone-casual"
                    onClick={() => {
                      setTone('casual');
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
                      setTone('polite');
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
                  onClick={() => setSmartChunking((v) => !v)}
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
          )}

          {/* SESSION COMPLETE SUMMARY */}
          {finished ? (
            <div className="mt-6 squircle-panel p-6 sm:p-8 space-y-6 animate-pop">
              <div className="space-y-1.5">
                <div className="text-xs font-mono text-[#f5d076] tabular-nums">
                  Mode 2.0 Session Complete · {solvedIds.length}/
                  {dynamicQueue ? dynamicQueue.length : curatedOrder.length} scenes solved
                </div>
                <h2 className="font-[var(--font-display)] text-2xl font-semibold text-white">
                  Mode 2 Progress Saved to Your Live Profile
                </h2>
                <p className="text-sm text-[#9aa5ba] max-w-2xl leading-relaxed">
                  Your Mode-2-Exclusive Auras, adaptive analytics, and earned Mode 2.5 Reverse Match sentences are saved directly alongside your Mode 1 kanji progress.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <div className="rounded-[16px] bg-[#121620] border border-white/[0.07] p-4 space-y-1">
                  <div className="font-semibold text-white">Living Heroine Worlds</div>
                  <p className="text-[#9aa5ba] leading-relaxed">
                    Bundled offline scenes starring Shiori, Hina, and Kuroha with strict visual-sentence matching.
                  </p>
                </div>
                <div className="rounded-[16px] bg-[#121620] border border-white/[0.07] p-4 space-y-1">
                  <div className="font-semibold text-[#7dd3fc]">8 Mode-2-Exclusive Living Auras</div>
                  <p className="text-[#9aa5ba] leading-relaxed">
                    Glasscraft, Black Hole, Mirror Register, Phantom Sight, Phoenix Context, Velvet Cadence, Resonance Echo, and Worldweaver.
                  </p>
                </div>
                <div className="rounded-[16px] bg-[#121620] border border-white/[0.07] p-4 space-y-1">
                  <div className="font-semibold text-[#22d3ee]">Mode 2.5 Reverse Synthesis Ready</div>
                  <p className="text-[#9aa5ba] leading-relaxed">
                    {earnedMode25Count} earned sentence{earnedMode25Count === 1 ? '' : 's'} ready in the integrated Mode 2.5 tab.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleRestart}
                  className="squircle-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0e1017] bg-gradient-to-r from-[#f5d076] to-[#e5b64c] hover:brightness-105 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Replay Deck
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
                  className="squircle-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to Main Menu
                </button>
              </div>
            </div>
          ) : (
            /* ACTIVE VISUAL NOVEL SCENE + FRAMELESS FLOATING CHIBI MASCOT */
            <div className="mt-5 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_220px] gap-5 items-start">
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
                <div className="squircle-panel overflow-hidden border border-white/[0.12]">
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
                      {autoHiragana && softenedCount > 0 && (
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
                        onClick={() => setShowRomaji((v) => !v)}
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

                      {!solved && (
                        <button
                          type="button"
                          data-testid="mode2-word-hint-btn"
                          disabled={!effectiveCanUseHint}
                          title={
                            isEnhancedLocked
                              ? 'Enhanced Difficulty active — Hints disabled for +50% Bonus XP'
                              : hintEligibility.helperText
                          }
                          onClick={() => {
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

                  {!isEnhancedLocked && adaptiveProfile.needsSpeedCalibration && !solved && (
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
                          — bring pace under 4.2s to unlock Enhanced Difficulty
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
                          {!solved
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
                    {!solved &&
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
                              autoHiragana,
                              solved ? card.targetChar : null,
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
                                          borderColor: `${targetVisualStatus.accentHex}99`,
                                          backgroundColor: `${targetVisualStatus.accentHex}22`,
                                          boxShadow: `0 0 22px -4px ${targetVisualStatus.accentHex}66`,
                                        }
                                      : undefined
                                  }
                                  className={`inline-flex flex-col items-center mx-1 px-2.5 py-0.5 rounded-[12px] border font-[var(--font-kanji)] transition-all ${
                                    solved
                                      ? justBrightened
                                        ? 'kanji-brighten-burst text-white'
                                        : 'text-white'
                                      : 'bg-[#0c0f16]/85 border-[#f5d076]/55 text-[#f5d076]'
                                  }`}
                                >
                                  {solved ? (
                                    <LivingKanjiGlyph
                                      char={card.targetChar}
                                      progress={save.progress[card.targetChar]}
                                      justEvolved={justBrightened}
                                      className="font-[var(--font-kanji)] leading-none"
                                    />
                                  ) : (
                                    <span>{resolved.text}</span>
                                  )}
                                  {effectiveShowRomaji && (
                                    <span
                                      data-testid="mode2-blank-romaji"
                                      className="text-[11px] font-mono text-[#f5d076]/85 mt-0.5 leading-none"
                                    >
                                      {solved ? cleanRomaji : '···'}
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
                          {!solved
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
                  {showHint && !solved && !isEnhancedLocked && (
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

                {/* 6 Kanji Choice Tiles with Live Brighten-Up Aura Celebration */}
                <div className="squircle-panel p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <span className="text-xs text-[#9aa5ba]">
                      Choose the missing Kanji for 「{card.featuredWord.replace(card.targetChar, '　')}」
                    </span>
                    <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-[#7c869b]">
                      <span className="text-[#c5cedf]">
                        Stage {promoStatus.currentStage} · {promoStatus.stageXp}/{promoStatus.stageXpCap} XP
                      </span>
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
                      <span>
                        {dynamicQueue
                          ? `Word ${dynamicIndex + 1} / ${dynamicQueue.length}`
                          : `Scene ${cardIndex + 1} / ${curatedOrder.length}`}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5" role="group" aria-label="Mode 2 kanji choices">
                    {card.choices.map((opt) => {
                      const isWrong = wrongChars.includes(opt.char);
                      const isTarget = opt.char === card.targetChar;
                      const isSolvedTarget = solved && isTarget;
                      const isShaking = shakeChar === opt.char;
                      const optStatus = getKanjiVisualStatus(opt.char, save);

                      let cls =
                        'bg-[#171b24] hover:bg-[#222938] border-white/[0.09] hover:border-white/25 text-white';
                      if (isSolvedTarget) {
                        cls = 'text-white';
                      } else if (isWrong) {
                        cls = 'bg-[#f06464]/10 border-[#f06464]/35 text-[#e49696] opacity-45';
                      } else if (solved) {
                        cls = 'bg-[#12161f] border-white/[0.04] text-[#6d7688] opacity-45';
                      }

                      return (
                        <button
                          key={opt.char}
                          type="button"
                          data-testid={`mode2-choice-${opt.char}`}
                          disabled={solved || isWrong}
                          onClick={() => handlePickChoice(opt.char)}
                          style={
                            isSolvedTarget
                              ? {
                                  borderColor: `${optStatus.accentHex}bb`,
                                  background: `radial-gradient(circle at 50% 35%, ${optStatus.accentHex}30, rgba(16,22,34,0.95) 85%)`,
                                  boxShadow: `0 0 26px -4px ${optStatus.accentHex}75`,
                                }
                              : undefined
                          }
                          className={`squircle-btn h-22 sm:h-24 border flex flex-col items-center justify-center gap-1 cursor-pointer disabled:cursor-default relative overflow-hidden ${cls} ${
                            isShaking ? 'animate-shake' : ''
                          } ${isSolvedTarget && justBrightened ? 'kanji-brighten-burst' : ''}`}
                        >
                          {isSolvedTarget ? (
                            <LivingKanjiGlyph
                              char={opt.char}
                              progress={save.progress[opt.char]}
                              justEvolved={justBrightened}
                              className="font-[var(--font-kanji)] text-3xl leading-none"
                            />
                          ) : (
                            <span className="font-[var(--font-kanji)] text-3xl leading-none" lang="ja">
                              {opt.char}
                            </span>
                          )}
                          {isSolvedTarget && (
                            <span
                              className="text-[10px] font-medium truncate max-w-[92%]"
                              style={{ color: optStatus.accentHex }}
                            >
                              {optStatus.auraProfile.isEvolved
                                ? `${optStatus.auraProfile.badgeSymbol} ${optStatus.auraProfile.badgeTitle}`
                                : opt.meaning}
                            </span>
                          )}
                          {isWrong && <span className="text-[10px] text-[#f06464]">Try again</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Post-Solve Natural Meaning, Live Aura Evolution Banner & Nuance Reveal */}
                {solved && (
                  <div
                    data-testid="mode2-solve-reveal"
                    className="squircle-panel p-5 sm:p-6 border-[#2ec486]/35 space-y-4 animate-pop"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
                      <div className="flex items-center gap-2 text-[#68e6b0] font-semibold">
                        <CheckCircle2 className="w-5 h-5" />
                        <span>
                          {card.featuredWord} ({card.featuredWordReading} · {kanaToRomaji(card.featuredWordReading)}) — {card.featuredWordMeaning}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs font-mono text-[#9aa5ba]">
                        <span style={{ color: targetVisualStatus.accentHex }}>
                          {targetVisualStatus.statusLabel}
                        </span>
                        <span aria-hidden="true" className="text-white/25">
                          ·
                        </span>
                        <span>
                          {wrongChars.length === 0
                            ? showHint
                              ? 'Solved with Free Hint'
                              : 'Clean first guess'
                            : `${wrongChars.length} miss(es)`}
                        </span>
                      </div>
                    </div>

                    {evolutionBanner && (
                      <div
                        data-testid="mode2-aura-evolution-banner"
                        className="rounded-[14px] px-4 py-3 bg-[#111928] border flex items-center gap-3 animate-pop"
                        style={{ borderColor: `${evolutionBanner.accentHex}75` }}
                      >
                        <span
                          className="text-lg leading-none shrink-0"
                          style={{ color: evolutionBanner.accentHex }}
                        >
                          {evolutionBanner.symbol}
                        </span>
                        <div className="min-w-0 text-xs">
                          <div className="font-semibold text-white">{evolutionBanner.headline}</div>
                          <div className="text-[#b4bfd2] mt-0.5">{evolutionBanner.detail}</div>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <div className="text-xs text-[#8994a9]">Full Native Japanese</div>
                        <div className="text-lg sm:text-xl font-[var(--font-jp)] text-white" lang="ja">
                          {variant.fullNative}
                        </div>
                        <div className="text-xs font-[var(--font-jp)] text-[#9bb0d4]" lang="ja">
                          {variant.fullHiragana}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="text-xs text-[#8994a9]">Natural Meaning &amp; Note</div>
                        <div className="text-sm sm:text-base text-[#f0f4fa] font-medium">
                          {variant.english}
                        </div>
                        <div className="text-xs text-[#c7b88d] leading-relaxed">
                          {variant.nuanceNote}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                      <button
                        type="button"
                        data-testid="mode2-drill-same-kanji"
                        onClick={resetCardState}
                        className="squircle-btn py-3 px-4 text-sm font-medium text-[#e2e8f0] bg-white/[0.05] hover:bg-white/[0.11] border border-white/12 inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                      >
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
                        className="squircle-btn flex-1 py-3 px-5 text-sm font-semibold text-[#0e1017] bg-gradient-to-r from-[#f5d076] to-[#e5b64c] hover:brightness-105 inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <span>
                          {dynamicQueue
                            ? dynamicIndex + 1 >= dynamicQueue.length
                              ? 'Finish Word Deck'
                              : `Next Word (${dynamicIndex + 2} / ${dynamicQueue.length})`
                            : cardIndex + 1 >= curatedOrder.length
                              ? 'Finish Mode 2 Deck'
                              : `Next Scene (${cardIndex + 2} / ${curatedOrder.length})`}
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
