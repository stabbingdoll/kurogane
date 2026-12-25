import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  CheckCircle2,
  Flame,
  Languages,
  Layers,
  Lightbulb,
  Lock,
  Play,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Timer,
  Trophy,
  XCircle,
  Zap,
} from 'lucide-react';
import { resolveChibiMood, sanitizeRomajiDisplay } from '../data/betaMode2Mock';
import { STARTER_CHARACTER_WORLDS } from '../data/characterWorlds/characterWorlds';
import {
  type Aura2UpgradeEvent,
  detectAura2Upgrade,
  evaluateLiveKanjiAura2,
  loadAura2CardTuning,
} from '../engine/aura2Engine';
import { CONDENSED_ESSENCES, getMaxTier } from '../engine/auraEssencePrototype';
import { COGNITIVE_STATES } from '../engine/viterbiCognitiveEngine';
import { accountLevel, careerStatus } from '../engine/masteryCareer';
import {
  computeMode25DifficultyMultiplier,
  computeMode25SentenceParMs,
  evaluateKanjiPsychometrics,
  evaluateMode25RoundPerformance,
  getMode25MaxAttempts,
} from '../engine/mode2Psychometrics';
import {
  buildMode25ContainedQueue,
  buildMode25HistoryHint1,
  buildMode25Round,
  buildPersonalityWholeWordHint,
  computeKanjiUnderstanding,
  computeMode2SessionGrade,
  getEligibleMode25Memories,
  Mode25RoundPayload,
  Mode25SentenceOption,
  Mode2HeroineFilter,
  Mode2SessionDifficulty,
  Mode2SessionRoundResult,
} from '../engine/mode2SmartEngine';
import { applyMode25ReverseOutcome } from '../engine/storage';
import {
  playAuraUnlockSound,
  playBonusSound,
  playGradeSound,
  playLoseStreakSound,
  playSound,
  playWinStreakSound,
} from '../engine/soundEngine';
import { Mode2WordMemory, PlayerSaveData } from '../types/kanji';
import { ChibiOverrideBubble, KurohaChibiMascot } from './KurohaChibiMascot';
import { AuraEvolutionCard } from './ui/AuraEvolutionCard';
import GlowingEffect from './ui/GlowingEffect';
import { LiquidButton } from './ui/LiquidButton';

type Mode25PlayPhase = 'setup' | 'playing' | 'summary';
type Mode25SentenceCount = 4 | 6;

interface Mode25SessionConfig {
  roundCount: number;
  difficulty: Mode2SessionDifficulty;
  sentenceCount: Mode25SentenceCount;
  bishoujoFilter: Mode2HeroineFilter;
  showRomaji: boolean;
}

interface Mode25RoundFeedback {
  baseScore: number;
  speedBonus: number;
  score: number;
  xpEarned: number;
  lost: boolean;
  gaveUp: boolean;
  enhancedBonus: boolean;
  choiceMultiplier: number;
  elapsedMs: number;
  parMs: number;
  paceRatio: number;
  ratingLabel: string;
}

const MODE25_PREFS_KEY = 'kurogane_mode25_session_prefs_v1';
const MODE25_ROUND_OPTIONS = [5, 8, 10, 15, 20] as const;

const DEFAULT_MODE25_CONFIG: Mode25SessionConfig = {
  roundCount: 8,
  difficulty: 'adaptive',
  sentenceCount: 4,
  bishoujoFilter: 'all',
  showRomaji: true,
};

function loadMode25Prefs(): Mode25SessionConfig {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return DEFAULT_MODE25_CONFIG;
    const raw = window.localStorage.getItem(MODE25_PREFS_KEY);
    if (!raw) return DEFAULT_MODE25_CONFIG;
    const parsed = JSON.parse(raw) as Partial<Mode25SessionConfig>;
    const roundNum = Number(parsed.roundCount);
    const roundCount = Number.isFinite(roundNum) && roundNum >= 1 && roundNum <= 25 ? Math.round(roundNum) : 8;
    const difficulty: Mode2SessionDifficulty =
      parsed.difficulty === 'guided' || parsed.difficulty === 'adaptive' || parsed.difficulty === 'hard'
        ? parsed.difficulty
        : 'adaptive';
    const sentenceCount: Mode25SentenceCount = parsed.sentenceCount === 6 ? 6 : 4;
    const bishoujoFilter: Mode2HeroineFilter =
      parsed.bishoujoFilter === 'kuroha' ||
      parsed.bishoujoFilter === 'hina' ||
      parsed.bishoujoFilter === 'shiori'
        ? parsed.bishoujoFilter
        : 'all';
    return {
      roundCount,
      difficulty,
      sentenceCount,
      bishoujoFilter,
      showRomaji: typeof parsed.showRomaji === 'boolean' ? parsed.showRomaji : true,
    };
  } catch {
    return DEFAULT_MODE25_CONFIG;
  }
}

function saveMode25Prefs(cfg: Mode25SessionConfig): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(MODE25_PREFS_KEY, JSON.stringify(cfg));
    }
  } catch {
    // Ignore storage errors gracefully
  }
}

interface Mode25IntegratedPanelProps {
  save: PlayerSaveData;
  promotion?: React.ReactNode;
  r2LiveKeys: Set<string>;
  onRecordMode25Outcome: (params: Parameters<typeof applyMode25ReverseOutcome>[1]) => void;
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
  onJumpToMode2: () => void;
  onReviewKanjiInMode2?: (targetChar: string) => void;
  onExit?: () => void;
}

/**
 * Upgraded Mode 2.5 Reverse Synthesis Arena:
 * - Contained, customizable sessions (Setup -> Playing -> Graded S-F Summary)
 * - Identical psychometric foundation as Mode 2.0:
 *   * Pretesting gate: Attempt 1 mandatory before "I Don't Know (0 pts)" unlocks
 *   * Scaled attempt cap (4 sentences -> 2 tries; 6 sentences -> 3 tries) with strict 0 pts / 0 XP loss
 *   * Sentence-reading Hick-Hyman speed par + Shannon XP multiplier + Hard Zero-Aid (+50% XP)
 *   * Live Beta-Binomial Bayesian recall, EWMA misses/pace, and FSRS memory stability/lapses
 *   * 2-stage Bishoujo summon hints (きらきら telemetry entrance -> slang whole-word clue)
 */
export function Mode25IntegratedPanel({
  save,
  promotion,
  r2LiveKeys,
  onRecordMode25Outcome,
  onCompleteMode25Session,
  onJumpToMode2,
  onReviewKanjiInMode2,
  onExit,
}: Mode25IntegratedPanelProps) {
  const earnedMemories = useMemo(() => getEligibleMode25Memories(save), [save]);
  const { rankInfo: liveRankInfo, level } = useMemo(() => careerStatus(save), [save]);

  const [config, setConfig] = useState<Mode25SessionConfig>(() => loadMode25Prefs());
  const [playPhase, setPlayPhase] = useState<Mode25PlayPhase>('setup');
  const [sessionQueue, setSessionQueue] = useState<Mode2WordMemory[]>([]);
  const [roundIndex, setRoundIndex] = useState(0);
  const [activeRound, setActiveRound] = useState<Mode25RoundPayload | null>(null);
  const [sessionOriginLabel, setSessionOriginLabel] = useState<string>('Reverse Synthesis');
  const [sessionResults, setSessionResults] = useState<Mode2SessionRoundResult[]>([]);
  const [sessionStartXp, setSessionStartXp] = useState<number>(save.totalXp);
  const [lastFeedback, setLastFeedback] = useState<Mode25RoundFeedback | null>(null);

  const seedRef = useRef<number>(101);
  const [showRomaji, setShowRomaji] = useState<boolean>(() => loadMode25Prefs().showRomaji);
  const [hintStage, setHintStage] = useState<0 | 1 | 2>(0);
  const [wrongOptionIds, setWrongOptionIds] = useState<string[]>([]);
  const [shakeId, setShakeId] = useState<string | null>(null);
  const [wrongPulseActive, setWrongPulseActive] = useState(false);
  const [chibiReactionNonce, setChibiReactionNonce] = useState(0);
  const wrongPulseTimerRef = useRef<number | null>(null);
  const [solved, setSolved] = useState(false);
  const [roundLost, setRoundLost] = useState(false);
  const [justBrightened, setJustBrightened] = useState(false);
  const [cardBurstKey, setCardBurstKey] = useState(0);
  const [evolutionBanner, setEvolutionBanner] = useState<Aura2UpgradeEvent | null>(null);
  const cardTuning = useMemo(() => loadAura2CardTuning(), []);
  const roundStartedAtRef = useRef<number>(Date.now());

  const updateConfig = (patch: Partial<Mode25SessionConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      saveMode25Prefs(next);
      return next;
    });
    if (typeof patch.showRomaji === 'boolean') setShowRomaji(patch.showRomaji);
  };

  useEffect(() => {
    return () => {
      if (wrongPulseTimerRef.current !== null) {
        window.clearTimeout(wrongPulseTimerRef.current);
      }
    };
  }, []);

  const earnedCountByBishoujo = useMemo(() => {
    const counts: Record<Mode2HeroineFilter, number> = {
      all: earnedMemories.length,
      kuroha: 0,
      hina: 0,
      shiori: 0,
      full_joyo: earnedMemories.length,
    };
    for (const m of earnedMemories) {
      counts[m.characterId] += 1;
    }
    return counts;
  }, [earnedMemories]);

  // If the saved Bishoujo filter currently has 0 earned sentences, fall back cleanly to 'all'
  const effectiveBishoujoFilter: Mode2HeroineFilter =
    earnedCountByBishoujo[config.bishoujoFilter] > 0 ? config.bishoujoFilter : 'all';

  const sessionGrade = useMemo(() => computeMode2SessionGrade(sessionResults), [sessionResults]);
  const startLevel = accountLevel(sessionStartXp);
  const currentSessionStreak = useMemo(() => {
    let s = 0;
    for (let i = sessionResults.length - 1; i >= 0; i--) {
      if (!sessionResults[i].lost && sessionResults[i].wrongAttempts === 0) s += 1;
      else break;
    }
    return s;
  }, [sessionResults]);

  const activeMemory = activeRound?.targetMemory ?? null;
  const targetChar = activeMemory?.targetChar ?? '';
  const targetProgress = targetChar ? save.progress[targetChar] : undefined;
  const ownerCharacterId = activeMemory?.characterId ?? 'shiori';
  const targetPsychometrics = useMemo(
    () => evaluateKanjiPsychometrics(targetProgress),
    [targetProgress]
  );

  const roundEnded = solved || roundLost;
  const isManualHardMode = config.difficulty === 'hard';
  const isEnhancedLocked = isManualHardMode && !roundEnded;
  const effectiveShowRomaji = isEnhancedLocked ? false : showRomaji;
  const activeSentenceCount = activeRound?.options.length ?? config.sentenceCount;
  const maxAttempts = getMode25MaxAttempts(activeSentenceCount);
  const attemptsRemaining = Math.max(0, maxAttempts - wrongOptionIds.length);
  const activeParMs = computeMode25SentenceParMs(activeSentenceCount);
  const activeChoiceMultiplier = computeMode25DifficultyMultiplier(activeSentenceCount);

  // Snapshot Hint 1 & Hint 2 cleanly against the frozen round's memory & card
  const hint1Data = useMemo(() => {
    if (!activeMemory) return null;
    return buildMode25HistoryHint1(
      activeMemory,
      targetProgress,
      ownerCharacterId,
      activeRound?.targetCard
    );
  }, [activeMemory, targetProgress, ownerCharacterId, activeRound]);

  const hint2Data = useMemo(() => {
    if (!activeRound) return null;
    return buildPersonalityWholeWordHint(activeRound.targetCard, ownerCharacterId);
  }, [activeRound, ownerCharacterId]);

  const resetRoundInteraction = () => {
    if (wrongPulseTimerRef.current !== null) {
      window.clearTimeout(wrongPulseTimerRef.current);
      wrongPulseTimerRef.current = null;
    }
    setHintStage(0);
    setWrongOptionIds([]);
    setShakeId(null);
    setWrongPulseActive(false);
    setSolved(false);
    setRoundLost(false);
    setJustBrightened(false);
    setEvolutionBanner(null);
    setLastFeedback(null);
    roundStartedAtRef.current = Date.now();
  };

  const launchSessionWithQueue = (
    queue: Mode2WordMemory[],
    originLabel: string,
    sentenceCount: Mode25SentenceCount = config.sentenceCount
  ) => {
    if (queue.length === 0) return;
    const nextSeed = seedRef.current++;
    const firstRound = buildMode25Round(
      queue[0],
      earnedMemories,
      nextSeed,
      r2LiveKeys,
      sentenceCount,
      Math.random
    );
    setSessionQueue(queue);
    setRoundIndex(0);
    setActiveRound(firstRound);
    setSessionOriginLabel(originLabel);
    setSessionResults([]);
    setSessionStartXp(save.totalXp);
    resetRoundInteraction();
    setPlayPhase('playing');
  };

  const handleStartConfiguredSession = (overrideRoundCount?: number) => {
    const targetRounds = overrideRoundCount ?? config.roundCount;
    const queue = buildMode25ContainedQueue(save, targetRounds, effectiveBishoujoFilter, Math.random);
    if (queue.length === 0) return;
    const girlLabel =
      effectiveBishoujoFilter === 'all' || effectiveBishoujoFilter === 'full_joyo'
        ? 'All Earned Sentences'
        : STARTER_CHARACTER_WORLDS[effectiveBishoujoFilter].name;
    const diffLabel =
      config.difficulty === 'hard'
        ? 'Hard · Zero Aids'
        : config.difficulty === 'guided'
          ? 'Guided'
          : 'Adaptive';
    launchSessionWithQueue(queue, `${girlLabel} · ${diffLabel}`, config.sentenceCount);
  };

  const handleRematchLostSentences = (lostKanjiChars: string[]) => {
    const lostSet = new Set(lostKanjiChars);
    const matches = earnedMemories.filter((m) => lostSet.has(m.targetChar));
    if (matches.length === 0) {
      handleStartConfiguredSession();
      return;
    }
    launchSessionWithQueue(matches, `Lost Reverse Rematch (${matches.length})`, config.sentenceCount);
  };

  const finishSession = (finalResults: Mode2SessionRoundResult[]) => {
    const summary = computeMode2SessionGrade(finalResults);
    setPlayPhase('summary');
    playGradeSound(summary.grade);
    if (onCompleteMode25Session && finalResults.length > 0) {
      onCompleteMode25Session({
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

  const handleNextRound = () => {
    if (roundIndex + 1 >= sessionQueue.length) {
      finishSession(sessionResults);
      return;
    }
    const nextIdx = roundIndex + 1;
    const nextMem = sessionQueue[nextIdx];
    const nextSeed = seedRef.current++;
    setRoundIndex(nextIdx);
    setActiveRound(
      buildMode25Round(
        nextMem,
        earnedMemories,
        nextSeed,
        r2LiveKeys,
        config.sentenceCount,
        Math.random
      )
    );
    resetRoundInteraction();
  };

  // Keyboard Enter / Space to advance smoothly once resolved (won or lost)
  useEffect(() => {
    if (playPhase !== 'playing' || !roundEnded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleNextRound();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // EMPTY STATE: No Mode 2.0 sentences earned yet
  if (earnedMemories.length === 0) {
    return (
      <div
        data-testid="mode25-empty-state"
        className="mt-5 squircle-panel p-8 sm:p-10 text-center space-y-4 border border-white/[0.10]"
      >
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#22d3ee]/15 border border-[#22d3ee]/35 text-[#22d3ee] mx-auto">
          <Sparkles className="w-6 h-6" />
        </div>
        <div className="space-y-1.5 max-w-lg mx-auto">
          <div className="text-xs font-mono uppercase tracking-widest text-[#22d3ee]">
            Mode 2.5 · Smart Reverse Synthesis
          </div>
          <h2 className="font-[var(--font-display)] text-xl sm:text-2xl font-semibold text-white">
            Solve Sentences in Mode 2.0 to Unlock Mode 2.5
          </h2>
          <p className="text-sm text-[#9aa5ba] leading-relaxed">
            Mode 2.5 only pulls sentences you have guessed correctly with solid understanding in
            Mode 2.0. Solve your first sentence to start pairing standalone kanji back to their
            earned bishoujo scenes and awaken the{' '}
            <span className="text-[#22d3ee] font-medium">Resonance Echo</span> aura!
          </p>
        </div>
        <button
          type="button"
          data-testid="mode25-jump-to-mode2"
          onClick={onJumpToMode2}
          className="squircle-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0e1017] bg-gradient-to-r from-[#f5d076] to-[#e5b64c] hover:brightness-105 cursor-pointer"
        >
          <span>Play Mode 2.0 Sentences</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  // PHASE 1: CUSTOMIZABLE MODE 2.5 SESSION SETUP
  if (playPhase === 'setup') {
    const availForFilter = earnedCountByBishoujo[effectiveBishoujoFilter];
    return (
      <div data-testid="mode25-session-setup" className="mt-5 space-y-5 animate-fade-up">
        {/* Live Profile & Pool Banner */}
        <div className="rounded-[18px] bg-[#121620]/95 border border-white/[0.08] px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-[10px] bg-[#0c1018] border border-white/[0.08]">
              <Trophy className="w-3.5 h-3.5 text-[#22d3ee]" />
              <span className="text-xs font-semibold" style={{ color: liveRankInfo.accentHex }}>
                LV {level} · Rank {liveRankInfo.rankIndex + 1}/12 · {liveRankInfo.title}
              </span>
              <span className="font-mono text-xs text-[#f5d076] tabular-nums">
                {liveRankInfo.currentXp.toLocaleString()} XP
              </span>
            </div>
            <span className="text-xs text-[#9aa5ba]">
              <span className="font-mono text-[#22d3ee] tabular-nums font-medium">
                {earnedMemories.length}
              </span>{' '}
              earned Mode 2.0 sentence{earnedMemories.length === 1 ? '' : 's'} unlocked for Reverse Match
            </span>
          </div>

          <button
            type="button"
            onClick={onJumpToMode2}
            className="liquid-glass-btn liquid-glass-moonstone inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5 text-[#a5b4fc]" />
            <span>Earn More in Story Context</span>
          </button>
        </div>

        {/* Main Reverse Recall Customization Panel */}
        <div className="squircle-panel p-5 sm:p-7 space-y-6 border border-[#c084fc]/28">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-white/[0.08]">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#d8b4fe]">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Reverse Recall · Contained Reverse Synthesis</span>
              </div>
              <h2 className="font-[var(--font-display)] text-xl sm:text-2xl font-semibold text-white">
                Configure Your Reverse Recall Session
              </h2>
              <p className="text-xs sm:text-sm text-[#9aa5ba] max-w-2xl leading-relaxed">
                Pair standalone kanji back to your earned bishoujo sentences. Uses the same psychometric grading (S–F), strict 0-pt loss cap, sentence-reading speed par, and FSRS lapse tracking as Story Context.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-[10px] bg-[#1e142e] border border-[#c084fc]/35 text-[11px] font-mono text-[#d8b4fe]">
              {config.sentenceCount} Sentences · {getMode25MaxAttempts(config.sentenceCount)} Tries/Round
            </span>
          </div>

          {/* Row 1: Rounds + Candidate Sentence Count */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">Reverse Rounds</span>
                <span className="font-mono text-[#22d3ee] tabular-nums">
                  {config.roundCount} rounds ({availForFilter} unique earned)
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1.5" role="group" aria-label="Mode 2.5 round count">
                {MODE25_ROUND_OPTIONS.map((count) => {
                  const active = config.roundCount === count;
                  return (
                    <button
                      key={count}
                      type="button"
                      data-testid={`mode25-setup-rounds-${count}`}
                      aria-pressed={active}
                      onClick={() => updateConfig({ roundCount: count })}
                      className={`squircle-btn py-2.5 text-xs sm:text-sm font-mono tabular-nums border transition-all cursor-pointer ${
                        active
                          ? 'bg-[#22d3ee]/22 border-[#22d3ee]/65 text-[#cffafe] font-semibold'
                          : 'bg-[#121620] border-white/[0.08] text-[#9aa5ba] hover:text-white hover:border-white/20'
                      }`}
                    >
                      {count}
                    </button>
                  );
                })}
                <button
                  type="button"
                  data-testid="mode25-setup-rounds-all"
                  aria-pressed={config.roundCount === availForFilter}
                  onClick={() => updateConfig({ roundCount: Math.max(1, Math.min(25, availForFilter)) })}
                  className={`squircle-btn py-2.5 text-[11px] font-mono tabular-nums border transition-all cursor-pointer ${
                    config.roundCount === availForFilter
                      ? 'bg-[#68e6b0]/20 border-[#68e6b0]/60 text-[#d1fae5] font-semibold'
                      : 'bg-[#121620] border-white/[0.08] text-[#9aa5ba] hover:text-white hover:border-white/20'
                  }`}
                >
                  All ({Math.min(25, availForFilter)})
                </button>
              </div>
              <p className="text-[11px] text-[#8994a9]">
                Prioritizes failing/shaky kanji first and cycles without immediate repeats when rounds exceed unique earned cards.
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">Candidate Sentences / Round</span>
                <span className="font-mono text-[#68e6b0] tabular-nums">
                  {config.sentenceCount === 4 ? 'Standard (2 tries)' : 'Hardcore (3 tries)'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5" role="group" aria-label="Candidate sentence count">
                {([4, 6] as Mode25SentenceCount[]).map((sCount) => {
                  const active = config.sentenceCount === sCount;
                  const parSec = (computeMode25SentenceParMs(sCount) / 1000).toFixed(1);
                  const mult = computeMode25DifficultyMultiplier(sCount).toFixed(2);
                  const tries = getMode25MaxAttempts(sCount);
                  return (
                    <button
                      key={sCount}
                      type="button"
                      data-testid={`mode25-setup-options-${sCount}`}
                      aria-pressed={active}
                      onClick={() => updateConfig({ sentenceCount: sCount })}
                      className={`squircle-btn p-3 text-left border transition-all cursor-pointer ${
                        active
                          ? 'bg-[#22d3ee]/16 border-[#22d3ee]/60 text-white'
                          : 'bg-[#121620] border-white/[0.08] text-[#9aa5ba] hover:text-white hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-sm font-semibold tabular-nums">
                          {sCount} Sentences
                        </span>
                        <span className="text-[10px] font-mono text-[#68e6b0]">
                          ×{mult} XP · {parSec}s par
                        </span>
                      </div>
                      <div className="text-[11px] text-[#9aa5ba] mt-0.5">
                        {tries} tries/round · Give Up unlocks after 1st miss
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Row 2: Difficulty Presets */}
          <div className="space-y-2.5">
            <span className="text-xs font-semibold text-white block">Difficulty &amp; Companion Hints</span>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3" role="group" aria-label="Mode 2.5 difficulty preset">
              {[
                {
                  id: 'guided' as Mode2SessionDifficulty,
                  title: 'Guided Reverse',
                  badge: '2-Stage Summon',
                  accent: '#68e6b0',
                  desc: 'Romaji on and 2-stage Bishoujo summon hints unlocked anytime for chill review.',
                },
                {
                  id: 'adaptive' as Mode2SessionDifficulty,
                  title: 'Adaptive Smart',
                  badge: 'Balanced Telemetry',
                  accent: '#22d3ee',
                  desc: 'Full Bayesian + FSRS tracking with Bishoujo summon hints ready if you get stuck.',
                },
                {
                  id: 'hard' as Mode2SessionDifficulty,
                  title: 'Hard · Zero Aids',
                  badge: '+50% Bonus XP',
                  accent: '#f5d076',
                  desc: 'Locks Romaji and Bishoujo Hints OFF from Round 1 for maximum Resonance Echo & Mastery XP.',
                },
              ].map((preset) => {
                const active = config.difficulty === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    data-testid={`mode25-setup-diff-${preset.id}`}
                    aria-pressed={active}
                    onClick={() => updateConfig({ difficulty: preset.id })}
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

          {/* Row 3: Bishoujo Focus + Romaji Toggle */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="space-y-2.5">
              <span className="text-xs font-semibold text-white block">Bishoujo (美少女) Pool Focus</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    { id: 'all', label: 'All Mix', accent: '#22d3ee' },
                    { id: 'kuroha', label: 'クロハ', accent: '#f43f5e' },
                    { id: 'hina', label: '陽菜', accent: '#fb923c' },
                    { id: 'shiori', label: '栞', accent: '#a78bfa' },
                  ] as Array<{ id: Mode2HeroineFilter; label: string; accent: string }>
                ).map((b) => {
                  const count = earnedCountByBishoujo[b.id];
                  const active = effectiveBishoujoFilter === b.id;
                  const disabled = count === 0;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      data-testid={`mode25-setup-bishoujo-${b.id}`}
                      disabled={disabled}
                      aria-pressed={active}
                      onClick={() => updateConfig({ bishoujoFilter: b.id })}
                      style={
                        active
                          ? {
                              borderColor: `${b.accent}90`,
                              backgroundColor: `${b.accent}1c`,
                            }
                          : undefined
                      }
                      className={`squircle-btn px-3 py-2 text-left border transition-all ${
                        disabled
                          ? 'bg-[#0f131c] border-white/[0.05] text-[#5c6578] opacity-50 cursor-not-allowed'
                          : active
                            ? 'text-white cursor-pointer'
                            : 'bg-[#121620] border-white/[0.08] text-[#9aa5ba] hover:text-white hover:border-white/20 cursor-pointer'
                      }`}
                    >
                      <div
                        className="text-xs font-semibold font-[var(--font-jp)]"
                        style={{ color: disabled ? '#6d7688' : active ? '#fff' : b.accent }}
                      >
                        {b.label}
                      </div>
                      <div className="text-[10px] font-mono text-[#8994a9]">{count} earned</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5">
              <span className="text-xs font-semibold text-white block">Reading Display</span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={config.difficulty === 'hard'}
                  onClick={() => updateConfig({ showRomaji: !config.showRomaji })}
                  className={`squircle-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border ${
                    config.difficulty === 'hard'
                      ? 'bg-white/[0.03] border-white/[0.07] text-[#6d7688] opacity-60 cursor-not-allowed'
                      : config.showRomaji
                        ? 'bg-[#7e9bc8]/25 border-[#7e9bc8]/55 text-[#d4e5ff] cursor-pointer'
                        : 'bg-[#121620] border-white/[0.08] text-[#b4bfd2] hover:text-white cursor-pointer'
                  }`}
                >
                  <Languages className="w-3.5 h-3.5" />
                  {config.difficulty === 'hard'
                    ? 'Romaji Locked Off (Hard)'
                    : `Romaji ${config.showRomaji ? 'On' : 'Off'}`}
                </button>
              </div>
            </div>
          </div>

          {/* Primary Launch Row */}
          <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#9aa5ba] space-y-0.5">
              <div className="text-white font-medium">
                Ready: {config.roundCount} reverse rounds · {config.sentenceCount} sentences/round ·{' '}
                <span className="text-[#22d3ee]">
                  {config.difficulty === 'hard'
                    ? 'Hard (+50% Bonus XP)'
                    : config.difficulty === 'guided'
                      ? 'Guided Reverse'
                      : 'Adaptive Smart'}
                </span>
              </div>
              <div>
                Graded S–F at completion · Attempt 1 mandatory · Losses record 0 pts / 0 XP &amp; FSRS lapse.
              </div>
            </div>

            <LiquidButton
              tint="orchid"
              size="lg"
              data-testid="mode25-start-session-btn"
              onClick={() => handleStartConfiguredSession()}
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Start Reverse Recall ({config.roundCount})</span>
            </LiquidButton>
          </div>
        </div>
      </div>
    );
  }

  // PHASE 3: GRADED MODE 2.5 SESSION SUMMARY (S-F)
  if (playPhase === 'summary') {
    const leveledUp = level > startLevel;
    return (
      <div
        data-testid="mode25-session-summary"
        className="mt-6 squircle-panel p-6 sm:p-8 space-y-6 animate-pop border border-[#22d3ee]/25"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/[0.08]">
          <div className="flex items-center gap-4">
            <div
              data-testid="mode25-summary-grade"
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
              <div className="text-xs font-mono text-[#d8b4fe] tabular-nums">
                Reverse Recall Graded · {sessionOriginLabel} · {sessionGrade.totalRounds} Rounds
              </div>
              <h2 className="font-[var(--font-display)] text-2xl sm:text-3xl font-semibold text-white">
                {sessionGrade.title}
              </h2>
              <p className="text-xs sm:text-sm text-[#9aa5ba]">
                Reverse synthesis accuracy, Resonance Echo aura progress, and FSRS stability saved to your profile.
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
        {/* 4 Stat Cards (Obsidian Noir) */}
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
              <span>
                {sessionGrade.cleanCount}/{sessionGrade.totalRounds}
              </span>
              {sessionGrade.lostCount > 0 && (
                <span data-testid="mode25-summary-lost-count" className="text-sm text-[#f06464]">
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
              {sessionGrade.avgPaceRatio.toFixed(2)}× par · {sessionGrade.aurasEvolvedCount} aura
              {sessionGrade.aurasEvolvedCount === 1 ? '' : 's'}
            </div>
          </div>
        </div>

        {/* Lost Sentences Rematch Alert */}
        {sessionGrade.lostKanjiChars.length > 0 && (
          <div
            data-testid="mode25-summary-lost-banner"
            className="rounded-[16px] bg-[#1f1215] border border-[#f06464]/45 p-4 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="space-y-1">
              <div className="text-xs font-semibold text-[#f87171] flex items-center gap-1.5">
                <XCircle className="w-4 h-4" />
                {sessionGrade.lostCount} Reverse Round{sessionGrade.lostCount === 1 ? '' : 's'} Lost (0 pts · 0 XP)
              </div>
              <p className="text-xs text-[#e2b6bc]">
                FSRS lapses logged for:{' '}
                <span className="font-[var(--font-kanji)] text-white font-semibold" lang="ja">
                  {sessionGrade.lostKanjiChars.join('・')}
                </span>
              </p>
            </div>
            <button
              type="button"
              data-testid="mode25-rematch-lost-btn"
              onClick={() => handleRematchLostSentences(sessionGrade.lostKanjiChars)}
              className="squircle-btn px-4 py-2 text-xs font-semibold text-white bg-[#e05246] hover:brightness-110 cursor-pointer whitespace-nowrap"
            >
              Rematch Lost Kanji ({sessionGrade.lostKanjiChars.length})
            </button>
          </div>
        )}

        {/* Round-by-Round Graded Recap */}
        {sessionResults.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs text-[#9aa5ba]">
              <span className="font-semibold text-white">Round-by-Round Breakdown</span>
              <span className="font-mono tabular-nums">{sessionResults.length} matches</span>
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
                      <span className="font-mono text-[#6d7688] w-5 tabular-nums">{idx + 1}.</span>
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
                                : res.baseScore >= 60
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
            data-testid="mode25-summary-replay-btn"
            onClick={() => handleStartConfiguredSession()}
            className="squircle-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0e1017] bg-gradient-to-r from-[#22d3ee] to-[#68e6b0] hover:brightness-105 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Play Another Session ({config.roundCount})
          </button>
          <button
            type="button"
            data-testid="mode25-summary-configure-btn"
            onClick={() => setPlayPhase('setup')}
            className="squircle-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#22d3ee]" />
            Customize Session
          </button>
          <button
            type="button"
            onClick={onJumpToMode2}
            className="squircle-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#fef3c7] bg-[#f5d076]/14 hover:bg-[#f5d076]/24 border border-[#f5d076]/40 cursor-pointer"
          >
            <Layers className="w-4 h-4 text-[#f5d076]" />
            Go to Mode 2.0
          </button>
          {onExit && (
            <button
              type="button"
              onClick={onExit}
              className="squircle-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#c5cedf] hover:text-white bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Main Menu
            </button>
          )}
        </div>
      </div>
    );
  }

  // Guard fallback if somehow playing without activeRound
  if (!activeMemory || !activeRound || !hint1Data || !hint2Data) {
    return null;
  }

  const round = activeRound;
  const understanding = computeKanjiUnderstanding(targetProgress);

  const handleRequestHint = () => {
    if (isEnhancedLocked || roundEnded) return;
    playSound('hint');
    setHintStage((prev) => (prev === 0 ? 1 : 2));
  };

  const finalizeReverseRound = (params: {
    wrongCount: number;
    lost: boolean;
    gaveUp: boolean;
  }) => {
    if (wrongPulseTimerRef.current !== null) {
      window.clearTimeout(wrongPulseTimerRef.current);
      wrongPulseTimerRef.current = null;
    }
    setWrongPulseActive(false);

    const elapsedMs = Math.max(400, Date.now() - roundStartedAtRef.current);
    const effectiveHints = isEnhancedLocked ? 0 : hintStage;
    const perf = evaluateMode25RoundPerformance({
      wrongAttempts: params.wrongCount,
      lost: params.lost,
      gaveUp: params.gaveUp,
      hintsUsed: effectiveHints,
      sentenceCount: activeSentenceCount,
      elapsedMs,
    });

    const beforeAura2 = evaluateLiveKanjiAura2(targetChar, targetProgress);
    const outcomeParams = {
      targetChar,
      wordKey: activeMemory.wordKey,
      wrongAttempts: params.wrongCount,
      hintsUsed: effectiveHints,
      elapsedMs,
      lost: perf.lost,
      gaveUp: perf.gaveUp,
      sentenceCount: activeSentenceCount,
      enhancedChallenge: isEnhancedLocked,
    };
    const projected = applyMode25ReverseOutcome(save, outcomeParams);
    const afterAura2 = evaluateLiveKanjiAura2(targetChar, projected.progress[targetChar]);
    const ev = perf.lost ? null : detectAura2Upgrade(beforeAura2, afterAura2);
    const xpDelta = perf.lost ? 0 : Math.max(0, projected.totalXp - save.totalXp);
    const enhancedBonus = !perf.lost && isEnhancedLocked && params.wrongCount === 0;

    if (perf.lost) {
      let priorLosses = 1;
      for (let i = sessionResults.length - 1; i >= 0; i--) {
        if (sessionResults[i].lost) priorLosses++;
        else break;
      }
      if (priorLosses >= 2) {
        playLoseStreakSound(priorLosses);
      } else {
        playSound('roundLost');
      }
      setRoundLost(true);
      setSolved(false);
      setJustBrightened(false);
      // Summon the bishoujo companion on a loss to deliver her supportive comeback line
      if (hintStage === 0) setHintStage(1);
    } else {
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
      const isCleanPerfect = params.wrongCount === 0 && effectiveHints === 0;
      const stackedBonusPts =
        perf.speedBonus +
        (enhancedBonus ? 40 : 0) +
        Math.round(Math.max(0, perf.choiceDifficultyMultiplier - 1) * 85) +
        Math.max(0, consecutiveWins - 1) * 14;

      if (isCleanPerfect) {
        playSound('perfect', { combo: consecutiveWins });
      } else {
        playSound('correct', { combo: consecutiveWins });
      }

      if (priorLosses >= 2) {
        window.setTimeout(() => playSound('streakComeback'), 175);
      } else if (
        consecutiveWins >= 3 &&
        (consecutiveWins === 3 || consecutiveWins === 5 || consecutiveWins === 8 || consecutiveWins >= 12)
      ) {
        window.setTimeout(() => playWinStreakSound(consecutiveWins), 195);
      } else if (stackedBonusPts >= 10 && (perf.speedBonus > 0 || enhancedBonus || consecutiveWins >= 2)) {
        window.setTimeout(() => playBonusSound(stackedBonusPts, consecutiveWins), 165);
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
      window.setTimeout(() => setJustBrightened(false), 950);
    }

    setEvolutionBanner(ev);
    setLastFeedback({
      baseScore: perf.baseScore,
      speedBonus: perf.speedBonus,
      score: perf.totalScore,
      xpEarned: xpDelta,
      lost: perf.lost,
      gaveUp: perf.gaveUp,
      enhancedBonus,
      choiceMultiplier: perf.choiceDifficultyMultiplier,
      elapsedMs,
      parMs: perf.parMs,
      paceRatio: perf.paceRatio,
      ratingLabel: perf.ratingLabel,
    });

    const entry: Mode2SessionRoundResult = {
      cardId: activeRound.targetCard.id,
      targetChar,
      featuredWord: activeMemory.word,
      reading: activeMemory.reading,
      meaning: activeMemory.meaning,
      characterId: ownerCharacterId,
      baseScore: perf.baseScore,
      speedBonus: perf.speedBonus,
      score: perf.totalScore,
      xpEarned: xpDelta,
      wrongAttempts: params.wrongCount,
      lost: perf.lost,
      gaveUp: perf.gaveUp,
      usedHint: effectiveHints > 0,
      usedRomaji: effectiveShowRomaji,
      enhancedChallenge: isEnhancedLocked,
      optionCount: activeSentenceCount,
      parMs: perf.parMs,
      paceRatio: perf.paceRatio,
      elapsedMs,
      ratingLabel: perf.ratingLabel,
      auraEvolvedLabel: ev ? `✦ ${ev.headline}` : null,
    };
    setSessionResults((prev) => [...prev, entry]);
    onRecordMode25Outcome(outcomeParams);
  };

  const handleGiveUp = () => {
    // Pretesting gate: strictly unlocked after >= 1 genuine attempt
    if (roundEnded || wrongOptionIds.length < 1) return;
    finalizeReverseRound({
      wrongCount: wrongOptionIds.length,
      lost: true,
      gaveUp: true,
    });
  };

  const handlePickOption = (opt: Mode25SentenceOption) => {
    if (roundEnded || wrongOptionIds.includes(opt.id)) return;
    if (opt.isTarget) {
      finalizeReverseRound({
        wrongCount: wrongOptionIds.length,
        lost: false,
        gaveUp: false,
      });
    } else {
      const nextWrong = [...wrongOptionIds, opt.id];
      setWrongOptionIds(nextWrong);
      setShakeId(opt.id);
      window.setTimeout(() => setShakeId(null), 320);

      if (nextWrong.length >= maxAttempts) {
        finalizeReverseRound({
          wrongCount: nextWrong.length,
          lost: true,
          gaveUp: false,
        });
        return;
      }

      playSound('wrong');
      setWrongPulseActive(true);
      setChibiReactionNonce((n) => n + 1);
      if (wrongPulseTimerRef.current !== null) {
        window.clearTimeout(wrongPulseTimerRef.current);
      }
      wrongPulseTimerRef.current = window.setTimeout(() => {
        setWrongPulseActive(false);
        wrongPulseTimerRef.current = null;
      }, 1800);
    }
  };

  const liveMode25ChibiMood = resolveChibiMood({
    solved,
    wrongCount: wrongOptionIds.length,
    targetChar,
    sameKanjiStreak: null,
    showHint: !roundLost && hintStage > 0,
    hintMode: hintStage === 1 ? 'kirakira' : 'explain',
    wrongPulseActive,
  });

  const activeBubble: ChibiOverrideBubble | null = roundLost
    ? ownerCharacterId === 'kuroha'
      ? {
          jp: `お気になさらず。「${activeMemory.word}」の文ですわ——次で取り返しましょう♪`,
          en: `Do not fret — 「${targetChar}」 belonged to 「${activeMemory.word}」 (${activeMemory.meaning}). We'll reclaim it cleanly next round.`,
          tag: 'Round Lost · 0 pts · FSRS Lapse',
        }
      : ownerCharacterId === 'hina'
        ? {
            jp: `どんまい！「${activeMemory.word}」の文だったよ〜次リベンジしよっ！`,
            en: `No worries! 「${targetChar}」 matched 「${activeMemory.word}」 (${activeMemory.meaning}) — crush it on the rematch!`,
            tag: 'Round Lost · 0 pts · FSRS Lapse',
          }
        : {
            jp: `えっと…正解は「${activeMemory.word}」。失敗ログは定着効率を上げるから大丈夫…！`,
            en: `U-um, it belonged to 「${activeMemory.word}」 (${activeMemory.meaning}). Logging the lapse sharpens your next recall.`,
            tag: 'Round Lost · 0 pts · FSRS Lapse',
          }
    : solved || wrongPulseActive
      ? null
      : hintStage === 1
        ? {
            jp: hint1Data.jpLine,
            en: hint1Data.enLine,
            tag: hint1Data.statPill,
          }
        : hintStage === 2
          ? {
              jp: hint2Data.jpIntro,
              en: hint2Data.clueEn,
              tag: `${hint2Data.slangTag} · Hint 2/2`,
            }
          : null;

  return (
    <div data-testid="mode25-integrated-panel" className="mt-4 space-y-4">
      {/* LIVE SESSION HUD (Matching Mode 2.0) */}
      <div
        data-testid="mode25-session-hud"
        className="rounded-[18px] bg-[#10141f] border border-[#22d3ee]/22 px-4 py-3 space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-mono font-semibold text-white tabular-nums">
              Round {roundIndex + 1} / {sessionQueue.length}
            </span>
            <span aria-hidden="true" className="text-white/25">
              ·
            </span>
            <span className="text-[#b4bfd2]">{sessionOriginLabel}</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                config.difficulty === 'hard'
                  ? 'bg-[#f5d076]/15 border-[#f5d076]/45 text-[#f5d076]'
                  : config.difficulty === 'guided'
                    ? 'bg-[#68e6b0]/14 border-[#68e6b0]/40 text-[#9bf0c9]'
                    : 'bg-[#22d3ee]/14 border-[#22d3ee]/40 text-[#cffafe]'
              }`}
            >
              {config.difficulty === 'hard'
                ? 'Hard · +50% XP'
                : config.difficulty === 'guided'
                  ? 'Guided'
                  : 'Adaptive'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono tabular-nums">
            <span
              data-testid="mode25-hud-points"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-[#1a1711] border border-[#f5d076]/35 text-[#f5d076] font-semibold"
            >
              <Trophy className="w-3.5 h-3.5" />
              {sessionGrade.totalPoints} pts
            </span>
            <span
              data-testid="mode25-hud-xp"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-[#101e19] border border-[#68e6b0]/35 text-[#68e6b0] font-semibold"
            >
              <Zap className="w-3.5 h-3.5" />
              +{sessionGrade.totalXpEarned} XP
            </span>
            {sessionGrade.lostCount > 0 && (
              <span
                data-testid="mode25-hud-lost"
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
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-[#9aa5ba]">
              <span style={{ color: liveRankInfo.accentHex }}>{liveRankInfo.title}</span>
              <span>({liveRankInfo.currentXp.toLocaleString()} XP)</span>
            </span>
            <button
              type="button"
              data-testid="mode25-reconfigure-btn"
              onClick={() => setPlayPhase('setup')}
              className="squircle-btn inline-flex items-center gap-1 px-2.5 py-1 font-sans text-xs text-[#c5cedf] hover:text-white bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 cursor-pointer"
            >
              <SlidersHorizontal className="w-3 h-3" />
              Setup
            </button>
          </div>
        </div>

        {/* Progress Bar + 3-Color Round Dots */}
        <div className="space-y-1.5">
          <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300 ease-out"
              style={{
                width: `${Math.min(
                  100,
                  Math.round(((roundIndex + (roundEnded ? 1 : 0)) / Math.max(1, sessionQueue.length)) * 100)
                )}%`,
                background: 'linear-gradient(90deg, #22d3ee, #68e6b0)',
              }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8994a9]">
            <div className="flex items-center gap-1 flex-wrap" aria-label="Mode 2.5 round progress">
              {Array.from({ length: sessionQueue.length }).map((_, idx) => {
                const res = sessionResults[idx];
                const isCurrent = idx === roundIndex;
                let dotCls = 'bg-white/15';
                if (res) {
                  dotCls = res.lost
                    ? 'bg-[#f06464]'
                    : res.wrongAttempts === 0
                      ? 'bg-[#68e6b0]'
                      : 'bg-[#fb923c]';
                } else if (isCurrent) {
                  dotCls = 'bg-[#22d3ee] ring-2 ring-[#22d3ee]/40';
                }
                return (
                  <span
                    key={`m25-dot-${idx}`}
                    className={`h-2 rounded-full transition-all ${isCurrent ? 'w-5' : 'w-2'} ${dotCls}`}
                  />
                );
              })}
            </div>
            <span className="font-mono tabular-nums">
              {sessionResults.length > 0
                ? `${sessionGrade.accuracyPct}% 1st-try · ${sessionGrade.avgMissesPerRound.toFixed(1)} avg misses · ${sessionGrade.averageScore}% base`
                : `${activeSentenceCount} sentences · ${(activeParMs / 1000).toFixed(1)}s par · ×${activeChoiceMultiplier.toFixed(2)} XP`}
            </span>
          </div>
        </div>
      </div>

      {/* Main Arena + Bishoujo Summon Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_235px] gap-5 items-start">
        <div className="space-y-4 min-w-0">
          {/* Compact Mobile Chibi Banner when summoned */}
          {(hintStage > 0 || roundLost) && (
            <KurohaChibiMascot
              layout="mobile-banner"
              skin={ownerCharacterId}
              mood={liveMode25ChibiMood}
              isManualOverride={false}
              sameKanjiStreak={null}
              overrideBubble={activeBubble}
              reactionNonce={chibiReactionNonce}
              compactControls
              onSelectManualMood={() => {}}
              onResetAuto={() => {}}
            />
          )}

          {/* Top Monolith & Smart Understanding Card */}
          <div className="squircle-panel p-5 sm:p-6 border border-white/[0.11] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#c5cedf]">
                <span className="font-mono text-[#22d3ee] font-semibold">MODE 2.5 · REVERSE</span>
                {/* Attempts Indicator */}
                <span
                  data-testid="mode25-attempts-indicator"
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
                              : 'text-[#22d3ee]'
                            : 'text-white/20'
                        }
                      >
                        ♦
                      </span>
                    ))}
                  </span>
                  <span>
                    {roundLost
                      ? `Lost (0/${maxAttempts})`
                      : attemptsRemaining === 1
                        ? 'Last Try!'
                        : `${attemptsRemaining}/${maxAttempts} tries`}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#8994a9]">
                  <Timer className="w-3 h-3 text-[#22d3ee]" />
                  {(activeParMs / 1000).toFixed(1)}s par
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isEnhancedLocked}
                  onClick={() => updateConfig({ showRomaji: !showRomaji })}
                  aria-pressed={effectiveShowRomaji}
                  className={`squircle-btn inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium border whitespace-nowrap ${
                    isEnhancedLocked
                      ? 'bg-white/[0.03] border-white/[0.08] text-[#7c869b] opacity-65 cursor-not-allowed'
                      : effectiveShowRomaji
                        ? 'bg-[#7e9bc8]/30 border-[#7e9bc8]/60 text-white cursor-pointer'
                        : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/12 text-[#dce3f0] cursor-pointer'
                  }`}
                >
                  {isEnhancedLocked ? <Lock className="w-3.5 h-3.5" /> : <Languages className="w-3.5 h-3.5" />}
                  {isEnhancedLocked ? 'No Romaji' : `Romaji ${effectiveShowRomaji ? 'On' : 'Off'}`}
                </button>

                {!roundEnded && (
                  <button
                    type="button"
                    data-testid="mode25-hint-btn"
                    disabled={isEnhancedLocked || hintStage >= 2}
                    onClick={handleRequestHint}
                    className={`squircle-btn inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold border whitespace-nowrap ${
                      isEnhancedLocked
                        ? 'bg-white/[0.03] border-white/[0.08] text-[#7c869b] opacity-65 cursor-not-allowed'
                        : 'bg-gradient-to-r from-[#f472b6]/20 to-[#f5d076]/20 hover:from-[#f472b6]/32 hover:to-[#f5d076]/32 border-[#f5d076]/55 text-[#fef3c7] disabled:opacity-45 cursor-pointer disabled:cursor-default'
                    }`}
                  >
                    {isEnhancedLocked ? (
                      <Lock className="w-3.5 h-3.5" />
                    ) : (
                      <Lightbulb className="w-3.5 h-3.5 text-[#f5d076]" />
                    )}
                    {isEnhancedLocked
                      ? 'Hard · No Aids'
                      : hintStage === 0
                        ? 'Hint 1/2 · Summon Bishoujo ✨'
                        : hintStage === 1
                          ? 'Hint 2/2 · Whole-Word Slang Clue'
                          : 'All 2 Hints Active'}
                  </button>
                )}

                {/* Gated "I Don't Know (0 pts)" — strictly unlocks ONLY after >= 1 genuine attempt */}
                {!roundEnded && wrongOptionIds.length >= 1 && (
                  <button
                    type="button"
                    data-testid="mode25-give-up-btn"
                    onClick={handleGiveUp}
                    className="squircle-btn inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium border border-[#f06464]/50 bg-[#f06464]/12 hover:bg-[#f06464]/22 text-[#fca5a5] hover:text-white whitespace-nowrap cursor-pointer animate-fade-up"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>I Don&apos;t Know (0 pts)</span>
                  </button>
                )}
              </div>
            </div>

            {isEnhancedLocked && (
              <div
                data-testid="mode25-hard-banner"
                className="rounded-[12px] px-3.5 py-2 bg-[#11192a] border border-[#f5d076]/35 flex flex-wrap items-center justify-between gap-2 text-xs text-[#fde68a]"
              >
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-3.5 h-3.5 text-[#f5d076] shrink-0" />
                  <span className="font-semibold text-white">Hard Mode Active</span>
                  <span className="text-white/25">·</span>
                  <span>No Romaji or Bishoujo Hints · Clean 1st-try solve awards +50% Bonus XP</span>
                </div>
              </div>
            )}

            {/* Centerpiece Live Aura 2.0 Kanji Card + Viterbi HMM Telemetry */}
            {(() => {
              const targetAura2 = evaluateLiveKanjiAura2(targetChar, targetProgress);
              const vState = COGNITIVE_STATES[targetAura2.viterbi.currentState];
              const domEssence = targetAura2.dominantAuraId
                ? CONDENSED_ESSENCES[targetAura2.dominantAuraId]
                : null;
              return (
                <div className="flex flex-col sm:flex-row items-center gap-5">
                  <div
                    data-testid="mode25-aura2-card"
                    className={`shrink-0 ${justBrightened ? 'kanji-brighten-burst' : ''}`}
                  >
                    <AuraEvolutionCard
                      char={targetChar}
                      meaning={roundEnded ? activeMemory.meaning : ''}
                      reading={roundEnded ? activeMemory.reading : ''}
                      tiers={targetAura2.tiers}
                      tuning={cardTuning}
                      upgradeBurstKey={cardBurstKey}
                      width={168}
                      height={210}
                    />
                  </div>

                  <div className="flex-1 min-w-0 space-y-2 text-center sm:text-left">
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
                      <span
                        data-testid="mode25-viterbi-pill"
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-mono font-semibold"
                        style={{
                          borderColor: `${vState.accentHex}55`,
                          backgroundColor: `${vState.accentHex}16`,
                          color: vState.accentHex,
                        }}
                      >
                        <Brain className="w-3 h-3" />
                        {vState.code} · {vState.name}
                      </span>
                      {targetAura2.activeAuraCount > 0 && domEssence ? (
                        <span
                          className="px-2 py-0.5 rounded-full border text-[10px] font-mono font-semibold"
                          style={{
                            borderColor: `${domEssence.primaryHex}55`,
                            backgroundColor: `${domEssence.primaryHex}18`,
                            color: domEssence.secondaryHex,
                          }}
                        >
                          {domEssence.name} T{getMaxTier(targetAura2.tiers)}
                          {targetAura2.activeAuraCount > 1
                            ? ` +${targetAura2.activeAuraCount - 1}`
                            : ''}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full border border-white/12 bg-white/[0.04] text-[10px] font-mono text-[#8d98ad]">
                          T0 Hollow Vessel
                        </span>
                      )}
                    </div>

                    <div className="text-xs font-mono uppercase tracking-wider text-[#9bb0d4]">
                      Match this Kanji back to its earned Mode 2.0 sentence
                    </div>
                    <h3 className="font-[var(--font-display)] text-lg sm:text-xl font-semibold text-white">
                      Which sentence belongs with 「
                      <span className="font-[var(--font-kanji)] text-[#f5d076]" lang="ja">
                        {targetChar}
                      </span>
                      」?
                    </h3>
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs text-[#9aa5ba] font-mono tabular-nums">
                      <span className="text-[#22d3ee]">
                        Understanding Lv.{understanding.level}/10 ({understanding.label})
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
                          {targetPsychometrics.statusLabel} · {targetPsychometrics.recallPct}% · S=
                          {targetPsychometrics.stabilityDays}d
                        </span>
                      )}
                    </div>

                    {evolutionBanner && (
                      <div
                        data-testid="mode25-evolution-banner"
                        className="mt-2 rounded-[12px] px-3 py-2 bg-[#07070b] border text-xs flex items-center gap-2 animate-pop"
                        style={{ borderColor: `${evolutionBanner.accentHex}70` }}
                      >
                        <Sparkles
                          className="w-4 h-4 shrink-0"
                          style={{ color: evolutionBanner.accentHex }}
                        />
                        <div className="min-w-0">
                          <span className="font-semibold text-white">{evolutionBanner.headline}</span>
                          <span className="text-[#9aa5ba] ml-2">{evolutionBanner.detail}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Candidate Sentences (4 or 6) */}
          <div
            data-testid="mode25-options-list"
            className="grid grid-cols-1 gap-2.5"
            role="group"
            aria-label="Mode 2.5 candidate sentences"
          >
            {round.options.map((opt, idx) => {
              const isWrong = wrongOptionIds.includes(opt.id);
              const isSolvedTarget = solved && opt.isTarget;
              const isLostTarget = roundLost && opt.isTarget;
              const isShaking = shakeId === opt.id;
              const v = opt.card.variants.casual;
              const maskedTokens = v.tokens;

              let cardCls =
                'bg-[#131824] hover:bg-[#1a2132] border-white/[0.09] hover:border-white/25';
              if (isSolvedTarget) {
                cardCls =
                  'bg-[#122622] border-[#68e6b0]/70 shadow-[0_0_24px_-8px_rgba(104,230,176,0.4)]';
              } else if (isLostTarget) {
                cardCls = 'bg-[#261318] border-[#f06464]/75 ring-2 ring-[#f06464]/35';
              } else if (isWrong) {
                cardCls = 'bg-[#261419] border-[#f06464]/45 opacity-50';
              } else if (roundEnded) {
                cardCls = 'bg-[#0e121a] border-white/[0.05] opacity-45';
              }

              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`mode25-option-${idx}`}
                  data-sfx="custom"
                  data-is-target={opt.isTarget ? 'true' : 'false'}
                  disabled={roundEnded || isWrong}
                  onClick={() => handlePickOption(opt)}
                  className={`squircle-btn w-full text-left p-4 border transition-all cursor-pointer disabled:cursor-default ${cardCls} ${
                    isShaking ? 'animate-shake' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div
                        className="flex flex-wrap items-start gap-x-0.5 gap-y-1 text-lg sm:text-xl font-[var(--font-jp)] text-white leading-snug"
                        lang="ja"
                      >
                        {maskedTokens.map((tok, tIdx) => {
                          const cleanRomaji = sanitizeRomajiDisplay(tok.romaji);
                          if (tok.isPunct) {
                            return (
                              <span key={tIdx} className="inline-flex flex-col items-center py-0.5 text-white/80">
                                <span>{tok.kanjiForm}</span>
                                {effectiveShowRomaji && (
                                  <span
                                    aria-hidden="true"
                                    className="text-[10px] font-mono leading-none mt-0.5 select-none opacity-0"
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
                                key={tIdx}
                                className={`inline-flex flex-col items-center mx-1 px-2 py-0.5 rounded-[8px] border font-[var(--font-kanji)] ${
                                  isSolvedTarget
                                    ? 'bg-[#2ec486]/25 border-[#68e6b0]/70 text-[#a7f3d0]'
                                    : isLostTarget
                                      ? 'bg-[#f06464]/25 border-[#f06464]/75 text-[#fecaca]'
                                      : 'bg-[#0b0e15] border-[#f5d076]/50 text-[#f5d076]'
                                }`}
                              >
                                <span>{isSolvedTarget || isLostTarget ? opt.targetChar : '　'}</span>
                                {effectiveShowRomaji && (
                                  <span className="text-[10px] font-mono text-[#f5d076]/80 leading-none mt-0.5">
                                    {roundEnded ? cleanRomaji : '···'}
                                  </span>
                                )}
                              </span>
                            );
                          }
                          return (
                            <span key={tIdx} className="inline-flex flex-col items-center py-0.5">
                              <span>{tok.kanjiForm}</span>
                              {effectiveShowRomaji && (
                                <span className="text-[10px] font-mono text-[#8fa2c2] leading-none mt-0.5">
                                  {cleanRomaji || '\u00A0'}
                                </span>
                              )}
                            </span>
                          );
                        })}
                      </div>

                      {roundEnded && (
                        <div className="text-xs text-[#c5cedf] pt-1">
                          <span style={{ color: opt.characterAccent }} className="font-semibold">
                            {opt.characterName}
                          </span>
                          <span className="text-white/30 mx-1.5">·</span>
                          <span className="text-[#f5d076] font-[var(--font-jp)]" lang="ja">
                            {opt.word} ({opt.reading})
                          </span>
                          <span className="text-white/30 mx-1.5">—</span>
                          <span>{v.english}</span>
                        </div>
                      )}
                    </div>

                    <span className="font-mono text-xs text-[#7c869b] shrink-0 pt-1">
                      {isSolvedTarget ? (
                        <CheckCircle2 className="w-5 h-5 text-[#68e6b0]" />
                      ) : isLostTarget ? (
                        <span className="text-[#fca5a5] font-semibold">Answer</span>
                      ) : isWrong ? (
                        <span className="text-[#f06464]">Miss</span>
                      ) : (
                        `0${idx + 1}`
                      )}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Post-Round Outcome Banner (Win OR Loss) + Next Round / View Grade CTA */}
          {roundEnded && (
            <div
              data-testid="mode25-round-reveal"
              data-round-outcome={roundLost ? 'lost' : 'won'}
              className={`relative squircle-panel p-4 sm:p-5 space-y-3 animate-fade-up bg-[#060609]/95 ${
                roundLost ? 'border-[#f06464]/50' : 'border-white/[0.14]'
              }`}
            >
              <GlowingEffect targetId="mode25-reveal-panel" targetLabel="Mode 2.5 · Outcome Card" />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  data-testid="mode25-solved-summary"
                  className={`text-xs font-medium ${roundLost ? 'text-[#fca5a5]' : 'text-[#9bf0c9]'}`}
                >
                  {roundLost ? (
                    <>
                      Round Lost — 「{targetChar}」 belonged to{' '}
                      <strong className="text-white font-[var(--font-jp)]" lang="ja">
                        {activeMemory.word}
                      </strong>{' '}
                      ({activeMemory.meaning}).
                    </>
                  ) : wrongOptionIds.length === 0 && hintStage === 0 ? (
                    <>
                      Paired 「{targetChar}」 cleanly into{' '}
                      <strong className="text-white font-[var(--font-jp)]" lang="ja">
                        {activeMemory.word}
                      </strong>{' '}
                      ({activeMemory.meaning})!
                    </>
                  ) : wrongOptionIds.length > 0 && hintStage > 0 ? (
                    <>
                      Paired 「{targetChar}」 into{' '}
                      <strong className="text-white font-[var(--font-jp)]" lang="ja">
                        {activeMemory.word}
                      </strong>{' '}
                      ({activeMemory.meaning}) after retry &amp; hints.
                    </>
                  ) : hintStage > 0 ? (
                    <>
                      Paired 「{targetChar}」 into{' '}
                      <strong className="text-white font-[var(--font-jp)]" lang="ja">
                        {activeMemory.word}
                      </strong>{' '}
                      ({activeMemory.meaning}) (with hints).
                    </>
                  ) : (
                    <>
                      Paired 「{targetChar}」 into{' '}
                      <strong className="text-white font-[var(--font-jp)]" lang="ja">
                        {activeMemory.word}
                      </strong>{' '}
                      ({activeMemory.meaning}) after retry.
                    </>
                  )}
                </div>

                {/* Visible Points, Speed Bonus, XP & Bayesian Status */}
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
                  {lastFeedback?.lost ? (
                    <>
                      <span
                        data-testid="mode25-solve-points-badge"
                        className="px-2.5 py-1 rounded-[8px] bg-[#f06464]/18 border border-[#f06464]/55 text-[#fca5a5] font-semibold"
                      >
                        {lastFeedback.ratingLabel} · 0 pts
                      </span>
                      <span
                        data-testid="mode25-solve-xp-badge"
                        className="px-2.5 py-1 rounded-[8px] bg-white/[0.04] border border-white/10 text-[#9aa5ba] font-semibold"
                      >
                        0 XP
                      </span>
                    </>
                  ) : (
                    lastFeedback && (
                      <>
                        <span
                          data-testid="mode25-solve-points-badge"
                          className="px-2.5 py-1 rounded-[8px] bg-[#f5d076]/16 border border-[#f5d076]/45 text-[#f5d076] font-semibold"
                        >
                          +{lastFeedback.baseScore} pts
                        </span>
                        {lastFeedback.speedBonus > 0 && (
                          <span
                            data-testid="mode25-solve-speed-badge"
                            className="px-2.5 py-1 rounded-[8px] bg-[#38bdf8]/16 border border-[#38bdf8]/45 text-[#7dd3fc] font-semibold"
                          >
                            +{lastFeedback.speedBonus} Speed ({(lastFeedback.elapsedMs / 1000).toFixed(1)}s)
                          </span>
                        )}
                        <span
                          data-testid="mode25-solve-xp-badge"
                          className="px-2.5 py-1 rounded-[8px] bg-[#2ec486]/16 border border-[#2ec486]/45 text-[#68e6b0] font-semibold"
                        >
                          +{lastFeedback.xpEarned} XP
                          {lastFeedback.enhancedBonus ? ' · Hard +50%' : ''}
                          {lastFeedback.choiceMultiplier > 1
                            ? ` · ×${lastFeedback.choiceMultiplier.toFixed(2)}`
                            : ''}
                        </span>
                      </>
                    )
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.07]">
                <span
                  data-testid="mode25-kanji-psycho-badge"
                  className="px-2 py-0.5 rounded-full font-mono text-[11px] font-semibold border"
                  style={{
                    color: targetPsychometrics.accentHex,
                    borderColor: `${targetPsychometrics.accentHex}55`,
                    backgroundColor: `${targetPsychometrics.accentHex}18`,
                  }}
                >
                  {targetPsychometrics.summaryLine}
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  {(wrongOptionIds.length > 0 || roundLost) && onReviewKanjiInMode2 && (
                    <button
                      type="button"
                      data-testid="mode25-review-in-mode2-btn"
                      onClick={() => onReviewKanjiInMode2(targetChar)}
                      className="squircle-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#fef3c7] bg-[#f5d076]/14 hover:bg-[#f5d076]/24 border border-[#f5d076]/40 cursor-pointer"
                    >
                      <span>Review 「{targetChar}」 in Mode 2.0</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleNextRound}
                    data-testid="mode25-next-btn"
                    className="relative squircle-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-white/[0.10] hover:bg-white/[0.18] border border-white/25 hover:border-white/40 transition-all cursor-pointer"
                  >
                    <GlowingEffect targetId="mode25-next-btn" targetLabel="Mode 2.5 · Next Match" />
                    <span>
                      {roundIndex + 1 >= sessionQueue.length
                        ? 'View Graded Session Summary'
                        : `Next Match (${roundIndex + 2} / ${sessionQueue.length})`}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Bishoujo Companion Hidden Until Hint Summoned or Loss Comeback */}
        <div className="hidden lg:flex flex-col items-center">
          {hintStage === 0 && !roundLost ? (
            <div
              data-testid="mode25-chibi-hidden"
              className="w-full max-w-[220px] rounded-[20px] border border-dashed border-white/[0.12] bg-[#0e121c]/70 p-5 text-center space-y-3 lg:sticky lg:top-20"
            >
              <div className="w-12 h-12 mx-auto rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-[#f5d076]/75">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="text-xs font-semibold text-white">Bishoujo Standing By</div>
                <p className="text-[11px] text-[#8994a9] leading-relaxed">
                  {isEnhancedLocked ? (
                    <>Hard Mode locks companion summons off until you clear the round.</>
                  ) : (
                    <>
                      No bishoujo is shown at first in Mode 2.5. Tap{' '}
                      <strong className="text-[#f5d076]">Hint 1/2</strong> to summon the girl behind
                      the right sentence!
                    </>
                  )}
                </p>
              </div>
              {!roundEnded && !isEnhancedLocked && (
                <button
                  type="button"
                  onClick={handleRequestHint}
                  className="squircle-btn w-full py-2 px-3 text-xs font-semibold text-[#fef3c7] bg-[#f472b6]/18 hover:bg-[#f472b6]/30 border border-[#f472b6]/40 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Lightbulb className="w-3.5 h-3.5 text-[#f5d076]" />
                  Summon Hint ✨
                </button>
              )}
              {solved && (
                <button
                  type="button"
                  onClick={() => setHintStage(1)}
                  className="squircle-btn w-full py-1.5 px-3 text-xs text-[#9bb0d4] hover:text-white bg-white/[0.04] border border-white/10 inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  See Bishoujo Telemetry
                </button>
              )}
            </div>
          ) : (
            <div data-testid="mode25-chibi-summoned" className="w-full flex flex-col items-center">
              <KurohaChibiMascot
                skin={ownerCharacterId}
                mood={liveMode25ChibiMood}
                isManualOverride={false}
                sameKanjiStreak={null}
                overrideBubble={activeBubble}
                reactionNonce={chibiReactionNonce}
                compactControls
                onSelectManualMood={() => {}}
                onResetAuto={() => {}}
              />
              {hintStage === 1 && !roundEnded && !isEnhancedLocked && (
                <button
                  type="button"
                  data-testid="mode25-hint2-btn"
                  onClick={() => setHintStage(2)}
                  className="mt-3 squircle-btn px-3.5 py-1.5 text-xs font-semibold text-[#fef3c7] bg-[#f5d076]/18 hover:bg-[#f5d076]/30 border border-[#f5d076]/45 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Lightbulb className="w-3.5 h-3.5 text-[#f5d076]" />
                  Ask Hint 2/2 · Slang Clue
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
