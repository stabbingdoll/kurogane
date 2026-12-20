import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  HelpCircle,
  Lightbulb,
  PenTool,
  SkipForward,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { ALL_KANJI, KANJI_BY_STAGE, STAGE_METADATA } from '../data/kanjiCatalog';
import { buildMode1Hints, getUnifiedReadings } from '../data/sentenceEngine';
import {
  AuraEvolutionEvent,
  detectAuraEvolution,
  evaluateKanjiAuras,
} from '../engine/auras';
import { computeMode1MasteryXp } from '../engine/masteryXp';
import { buildMode1Question } from '../engine/scheduler';
import { evaluateMode1Score, ScoreEvaluation } from '../engine/scoring';
import { ForgeAcceptedEntry, predictGoldenForgeTrigger } from '../engine/typingForge';
import {
  KanjiAuraProfile,
  KanjiEntry,
  KanjiProgress,
  MasteryXpBreakdown,
  RoundResultItem,
  StageNumber,
} from '../types/kanji';
import { kanaToRomaji } from '../utils/japanese';
import { GoldenTypingBar } from './GoldenTypingBar';
import { Mode1HeroineSidebar } from './HeroineAvatarBadge';
import { KanjiAuraFrame, LivingKanjiGlyph } from './KanjiAuraFrame';
import { StrokePracticePad } from './StrokePracticePad';

interface Mode1ArenaProps {
  stage: StageNumber;
  queue: KanjiEntry[];
  progressMap: Record<string, KanjiProgress>;
  dailyStreak: number;
  roundCounter: number;
  onRecordAnswer: (params: {
    char: string;
    score: number;
    wrongAttempts: number;
    hintsUsed: number;
    skipped: boolean;
    elapsedMs: number;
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
  onFinishSession: (results: RoundResultItem[]) => void;
  onExitToMenu: () => void;
}

export function Mode1Arena({
  stage,
  queue,
  progressMap,
  dailyStreak,
  roundCounter,
  onRecordAnswer,
  onForgeTriggered,
  onForgeEntry,
  onFinishSession,
  onExitToMenu,
}: Mode1ArenaProps) {
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<RoundResultItem[]>([]);

  // Per-question state
  const [wrongChoices, setWrongChoices] = useState<string[]>([]);
  const [selectedMulti, setSelectedMulti] = useState<string[]>([]);
  const [lockedCorrectMulti, setLockedCorrectMulti] = useState<string[]>([]);
  const [multiWrongSubmits, setMultiWrongSubmits] = useState(0);
  const [hintsRevealed, setHintsRevealed] = useState<number>(0); // 0, 1, or 2
  const [usedIDontKnow, setUsedIDontKnow] = useState(false);
  const [showIDontKnowPrompt, setShowIDontKnowPrompt] = useState(false);
  const [lastWrongShake, setLastWrongShake] = useState<string | null>(null);
  const [resolved, setResolved] = useState<{
    evaluation: ScoreEvaluation;
    xpBreakdown: MasteryXpBreakdown;
    skipped: boolean;
  } | null>(null);
  const [showWritingPad, setShowWritingPad] = useState(false);

  // Golden Active Recall Forge state
  const [forgeActive, setForgeActive] = useState(false);
  const [forgeSessionXp, setForgeSessionXp] = useState(0);
  const [forgeTriggersInRound, setForgeTriggersInRound] = useState(0);

  // Live Aura Evolution Surge state
  const [evolutionEvent, setEvolutionEvent] = useState<AuraEvolutionEvent | null>(null);
  const prevAuraProfileRef = useRef<KanjiAuraProfile | null>(null);

  const questionStartRef = useRef<number>(Date.now());
  const progressMapRef = useRef(progressMap);
  progressMapRef.current = progressMap;

  const currentKanji = queue[index];
  const stageMeta = STAGE_METADATA[stage];
  const stagePool = KANJI_BY_STAGE[stage];
  const currentProgress = currentKanji ? progressMap[currentKanji.char] : undefined;

  // Freeze each card's question (rotating meaning or Select-All bonus) on card index so options never shift on resolve
  const question = useMemo(() => {
    if (!currentKanji) return null;
    return buildMode1Question({
      target: currentKanji,
      stagePool,
      allPool: ALL_KANJI,
      choiceCount: stageMeta.mode1ChoiceCount,
      progress: progressMapRef.current[currentKanji.char],
      questionIndex: index,
    });
  }, [currentKanji, index, stagePool, stageMeta.mode1ChoiceCount]);

  // Capture baseline aura profile when entering a new card, and detect live upgrades when progress changes
  useEffect(() => {
    if (!currentKanji) return;
    prevAuraProfileRef.current = evaluateKanjiAuras(progressMapRef.current[currentKanji.char]);
    setEvolutionEvent(null);
  }, [currentKanji, index]);

  useEffect(() => {
    if (!currentKanji || !prevAuraProfileRef.current) return;
    const latest = evaluateKanjiAuras(currentProgress);
    const upgrade = detectAuraEvolution(prevAuraProfileRef.current, latest);
    if (upgrade) {
      setEvolutionEvent(upgrade);
      prevAuraProfileRef.current = latest;
    }
  }, [currentKanji, currentProgress]);

  const choices = question?.choices ?? [];
  const isSelectAll = question?.variant === 'select-all';
  const targetMeanings = question?.targetMeanings ?? (currentKanji ? [currentKanji.meaning] : []);

  const hints = useMemo(() => {
    if (!currentKanji) return ['', ''] as [string, string];
    return buildMode1Hints(currentKanji, targetMeanings);
  }, [currentKanji, targetMeanings]);

  const unifiedReadings = useMemo(() => {
    if (!currentKanji) return [];
    return getUnifiedReadings(currentKanji, 5);
  }, [currentKanji]);

  const totalSessionXp = results.reduce((sum, r) => sum + (r.xpEarned ?? 0), 0);

  const resetQuestionState = () => {
    setWrongChoices([]);
    setSelectedMulti([]);
    setLockedCorrectMulti([]);
    setMultiWrongSubmits(0);
    setHintsRevealed(0);
    setUsedIDontKnow(false);
    setShowIDontKnowPrompt(false);
    setLastWrongShake(null);
    setResolved(null);
    setShowWritingPad(false);
    setForgeActive(false);
    setForgeSessionXp(0);
    setEvolutionEvent(null);
    questionStartRef.current = Date.now();
  };

  const finalizeQuestion = (params: {
    wrongAttempts: number;
    hintsUsed: number;
    idontKnow: boolean;
    skipped: boolean;
  }) => {
    if (!currentKanji || !question) return;

    const elapsedMs = Math.max(0, Date.now() - questionStartRef.current);
    const prevProgress = progressMap[currentKanji.char];
    const evaluation = evaluateMode1Score({
      wrongAttempts: params.wrongAttempts,
      hintsUsed: params.hintsUsed,
      usedIDontKnow: params.idontKnow,
      skipped: params.skipped,
    });

    const xpBreakdown = computeMode1MasteryXp({
      score: evaluation.score,
      wrongAttempts: params.wrongAttempts,
      hintsUsed: params.hintsUsed,
      skipped: params.skipped,
      variant: question.variant,
      testedMeanings: question.targetMeanings,
      prevProgress,
      dailyStreak: Math.max(1, dailyStreak),
    });

    setResolved({ evaluation, xpBreakdown, skipped: params.skipped });
    setShowIDontKnowPrompt(false);

    onRecordAnswer({
      char: currentKanji.char,
      score: evaluation.score,
      wrongAttempts: params.wrongAttempts,
      hintsUsed: params.hintsUsed,
      skipped: params.skipped,
      elapsedMs,
      xpEarned: xpBreakdown.totalXp,
      testedMeanings: question.targetMeanings,
    });

    // Check if the Golden Active Recall Forge triggers on zero-hint, first-guess solves
    const forgePrediction = predictGoldenForgeTrigger({
      kanji: currentKanji,
      progress: prevProgress,
      wrongAttempts: params.wrongAttempts,
      hintsUsed: params.hintsUsed,
      usedIDontKnow: params.idontKnow,
      skipped: params.skipped,
      roundCounter,
      triggersInThisRound: forgeTriggersInRound,
      cardIndexInRound: index,
      totalCardsInRound: queue.length,
    });

    if (forgePrediction.shouldTrigger) {
      setForgeActive(true);
      setForgeTriggersInRound((c) => c + 1);
      onForgeTriggered(currentKanji.char);
    }

    setResults((prev) => [
      ...prev,
      {
        kanji: currentKanji,
        score: evaluation.score,
        maxScore: evaluation.maxScore,
        ratingLabel: evaluation.label,
        wrongAttempts: params.wrongAttempts,
        hintsUsed: params.hintsUsed,
        skipped: params.skipped,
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

  const handleSelectChoice = (choice: string) => {
    if (resolved || wrongChoices.includes(choice)) return;
    setShowIDontKnowPrompt(false);

    if (isSelectAll) {
      if (lockedCorrectMulti.includes(choice)) return;
      setSelectedMulti((prev) =>
        prev.includes(choice) ? prev.filter((c) => c !== choice) : [...prev, choice]
      );
      return;
    }

    if (targetMeanings.includes(choice)) {
      finalizeQuestion({
        wrongAttempts: wrongChoices.length,
        hintsUsed: hintsRevealed,
        idontKnow: usedIDontKnow,
        skipped: false,
      });
    } else {
      const nextWrong = [...wrongChoices, choice];
      setWrongChoices(nextWrong);
      setLastWrongShake(choice);
      window.setTimeout(() => setLastWrongShake(null), 320);

      if (hintsRevealed < 2) {
        setHintsRevealed((prev) => Math.min(2, prev + 1));
      }
    }
  };

  const handleConfirmSelectAll = () => {
    if (resolved || !isSelectAll) return;
    const chosenSet = new Set([...lockedCorrectMulti, ...selectedMulti]);
    if (chosenSet.size === 0) return;

    const targetSet = new Set(targetMeanings);
    const newlyWrong = Array.from(chosenSet).filter((c) => !targetSet.has(c));
    const newlyRight = Array.from(chosenSet).filter((c) => targetSet.has(c));
    const allTargetsFound = targetMeanings.every((m) => chosenSet.has(m));

    if (allTargetsFound && newlyWrong.length === 0) {
      finalizeQuestion({
        wrongAttempts: multiWrongSubmits,
        hintsUsed: hintsRevealed,
        idontKnow: usedIDontKnow,
        skipped: false,
      });
      return;
    }

    // Lock in any correct selections, eliminate wrong picks, and reveal a hint
    setMultiWrongSubmits((prev) => prev + 1);
    if (newlyWrong.length > 0) {
      setWrongChoices((prev) => Array.from(new Set([...prev, ...newlyWrong])));
      setLastWrongShake(newlyWrong[0]);
      window.setTimeout(() => setLastWrongShake(null), 320);
    }
    setLockedCorrectMulti(newlyRight);
    setSelectedMulti([]);
    if (hintsRevealed < 2) {
      setHintsRevealed((prev) => Math.min(2, prev + 1));
    }
  };

  const handleIDontKnowClick = () => {
    if (resolved) return;
    setUsedIDontKnow(true);
    setShowIDontKnowPrompt(true);
  };

  const handleTakeHintFromPrompt = () => {
    setShowIDontKnowPrompt(false);
    if (hintsRevealed < 2) {
      setHintsRevealed((prev) => Math.min(2, prev + 1));
    }
  };

  const handleMoveOnNoHint = () => {
    finalizeQuestion({
      wrongAttempts: isSelectAll ? multiWrongSubmits : wrongChoices.length,
      hintsUsed: hintsRevealed,
      idontKnow: true,
      skipped: true,
    });
  };

  const handleDirectHint = () => {
    if (resolved || hintsRevealed >= 2) return;
    setShowIDontKnowPrompt(false);
    setHintsRevealed((prev) => Math.min(2, prev + 1));
  };

  const handleSkip = () => {
    if (resolved) return;
    finalizeQuestion({
      wrongAttempts: isSelectAll ? multiWrongSubmits : wrongChoices.length,
      hintsUsed: hintsRevealed,
      idontKnow: usedIDontKnow,
      skipped: true,
    });
  };

  const handleNext = () => {
    if (index + 1 >= queue.length) {
      onFinishSession(results);
    } else {
      setIndex((prev) => prev + 1);
      resetQuestionState();
    }
  };

  // Keyboard shortcuts: 1-9 and 0 (for 10th choice), Enter to confirm Select-All or advance (disabled while typing in Golden Forge)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (resolved) {
        if (!forgeActive && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          handleNext();
        }
        return;
      }
      if (isSelectAll && e.key === 'Enter' && selectedMulti.length + lockedCorrectMulti.length > 0) {
        e.preventDefault();
        handleConfirmSelectAll();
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

  if (!currentKanji || !question) return null;

  const progressPct = ((index + (resolved ? 1 : 0)) / queue.length) * 100;
  const activeMultiCount = lockedCorrectMulti.length + selectedMulti.length;
  const resolvedTotalXp = (resolved?.xpBreakdown.totalXp ?? 0) + forgeSessionXp;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 animate-fade-up">
      {/* Compact Session HUD */}
      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-3 gap-y-2 mb-5 min-w-0">
        <button
          type="button"
          onClick={onExitToMenu}
          className="squircle-btn inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-2 text-xs sm:text-sm text-[#c5cedf] hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Main Menu
        </button>

        <div className="order-3 sm:order-2 w-full sm:w-auto flex items-center justify-between sm:justify-center gap-2 sm:gap-3 text-xs sm:text-sm text-[#9aa5ba] min-w-0">
          <span className="font-medium text-[#e5eaf4] truncate">{stageMeta.title}</span>
          <span aria-hidden="true" className="hidden sm:inline shrink-0">·</span>
          <span className="hidden sm:inline whitespace-nowrap">
            Kanji Forge · {isSelectAll ? 'Select-All Bonus' : `${choices.length} Options`}
          </span>
          <span aria-hidden="true" className="hidden sm:inline shrink-0">
            ·
          </span>
          <span className="font-mono tabular-nums text-white whitespace-nowrap shrink-0">
            {index + 1} / {queue.length}
          </span>
        </div>

        <div
          data-testid="session-xp-hud"
          className="order-2 sm:order-3 text-right font-mono tabular-nums text-sm text-[#f5d076] font-semibold whitespace-nowrap shrink-0"
        >
          +{totalSessionXp} XP
        </div>
      </div>

      {/* Slim Metallic / Cosmic Progress Rail */}
      <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden mb-7">
        <div
          className="h-full rounded-full transition-all duration-300 ease-out"
          style={{
            width: `${progressPct}%`,
            background: `linear-gradient(90deg, #712fff, #ba9cff, #e59cff)`,
            boxShadow: '0 0 12px rgba(186, 156, 255, 0.55)',
          }}
        />
      </div>

      {/* Primary Arena Split: Living Kanji Monolith + Hints (Left) & Scaled Choice Deck + Forge + Feedback (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Heroine Path Badges + Kanji Monolith with Live Evolution Auras & Living Glyph FX */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="flex flex-col lg:flex-row items-center lg:items-start gap-3">
            <Mode1HeroineSidebar char={currentKanji.char} />

            <KanjiAuraFrame
              progress={currentProgress}
              size="lg"
              interactiveBadge
              className="flex-1 w-full kanji-monolith p-6 sm:p-7 flex flex-col items-center text-center"
            >
              <div className="text-xs text-[#8f99ad] mb-2 flex items-center gap-2 pt-3">
                <span>{currentKanji.category}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{currentKanji.strokes} strokes</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{currentKanji.jlpt}</span>
              </div>

              <div
                data-testid="active-kanji"
                className="font-[var(--font-kanji)] text-[108px] sm:text-[128px] leading-none select-none my-3 tracking-tight"
                lang="ja"
              >
                <LivingKanjiGlyph
                  char={currentKanji.char}
                  progress={currentProgress}
                  justEvolved={Boolean(evolutionEvent)}
                />
              </div>

              <div className="text-xs text-[#7c869b] mt-1">
                Rank #{currentKanji.freqRank} of {ALL_KANJI.length.toLocaleString()}
                {currentProgress && currentProgress.kanjiXp > 0 && (
                  <span className="ml-2 font-mono tabular-nums text-[#b6c0d4]">
                    · {currentProgress.kanjiXp} Kanji XP
                  </span>
                )}
              </div>

              {/* Live Mid-Session Evolution Callout */}
              {evolutionEvent && (
                <div
                  data-testid="evolution-surge-banner"
                  className="mt-3 w-full rounded-[14px] bg-[#0e121c]/90 border px-3 py-2 text-left animate-spring-reward"
                  style={{ borderColor: `${evolutionEvent.accentHex}66` }}
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                    <span style={{ color: evolutionEvent.accentHex }}>{evolutionEvent.symbol}</span>
                    <span>{evolutionEvent.headline}</span>
                  </div>
                  <p className="text-[11px] text-[#aeb8cc] mt-0.5 leading-snug">
                    {evolutionEvent.detail}
                  </p>
                </div>
              )}
            </KanjiAuraFrame>
          </div>

          {hintsRevealed > 0 && (
            <div className="squircle-card p-5 space-y-3 animate-fade-up">
              <div className="flex items-center justify-between text-xs text-[#d9a441]">
                <span className="font-medium flex items-center gap-1.5">
                  <Lightbulb className="w-3.5 h-3.5" />
                  Guided Hints ({hintsRevealed} / 2)
                </span>
                {(wrongChoices.length > 0 || multiWrongSubmits > 0) && !resolved && (
                  <span className="text-[#9aa5ba]">Keep trying or skip</span>
                )}
              </div>

              <div className="space-y-2.5 text-sm leading-relaxed text-[#d7dfec]">
                <p>
                  <span className="font-mono text-xs text-[#d9a441] mr-2">01. </span>
                  {hints[0]}
                </p>
                {hintsRevealed >= 2 && (
                  <p className="pt-2 border-t border-white/[0.06]">
                    <span className="font-mono text-xs text-[#d9a441] mr-2">02. </span>
                    {hints[1]}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right: Diverse Rotating / Select-All Choices + Golden Active Recall Forge + Breakdown */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          <div
            className={`squircle-panel p-5 sm:p-6 ${
              isSelectAll && !resolved ? 'border-[#f5d076]/40' : ''
            }`}
          >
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
                      Select all {targetMeanings.length} valid meanings of 「{currentKanji.char}」
                    </h2>
                  </>
                ) : (
                  <h2 className="font-[var(--font-display)] text-base sm:text-lg font-medium text-[#e8ecf2]">
                    Select a valid meaning of this Kanji
                  </h2>
                )}
              </div>

              <span className="text-xs font-mono tabular-nums text-[#8d98ad]">
                {isSelectAll
                  ? `${activeMultiCount}/${targetMeanings.length} picked`
                  : `${choices.length} options`}
              </span>
            </div>

            <div
              className="grid grid-cols-1 sm:grid-cols-2 gap-2"
              role="group"
              aria-label={isSelectAll ? 'Select all matching meanings' : 'Meaning choices'}
            >
              {choices.map((choice, cIdx) => {
                const isWrong = wrongChoices.includes(choice);
                const isTarget = targetMeanings.includes(choice);
                const isLockedRight = lockedCorrectMulti.includes(choice);
                const isPicked = selectedMulti.includes(choice);
                const showAsCorrect = (Boolean(resolved) && isTarget) || isLockedRight;
                const isShaking = lastWrongShake === choice;
                const keyHint = cIdx === 9 ? '0' : String(cIdx + 1);

                let stateClasses =
                  'bg-[#171b24] hover:bg-[#1f2533] border-white/[0.08] hover:border-white/20 text-[#eef2f8]';
                if (showAsCorrect) {
                  stateClasses = 'bg-[#2ec486]/15 border-[#2ec486]/55 text-[#8ff2c6]';
                } else if (isPicked) {
                  stateClasses = 'bg-[#f5d076]/16 border-[#f5d076]/70 text-[#fef3c7]';
                } else if (isWrong) {
                  stateClasses = 'bg-[#f06464]/10 border-[#f06464]/35 text-[#e49696] opacity-60';
                } else if (resolved) {
                  stateClasses = 'bg-[#131720] border-white/[0.04] text-[#6d7688] opacity-55';
                }

                return (
                  <button
                    key={choice}
                    type="button"
                    disabled={Boolean(resolved) || isWrong || isLockedRight}
                    aria-pressed={isSelectAll ? isPicked || isLockedRight : undefined}
                    data-choice-target={isTarget ? 'true' : 'false'}
                    onClick={() => handleSelectChoice(choice)}
                    className={`squircle-btn w-full min-h-[44px] px-3.5 py-2.5 border text-left flex items-center justify-between gap-2.5 cursor-pointer disabled:cursor-default ${stateClasses} ${
                      isShaking ? 'animate-shake' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono text-xs tabular-nums text-[#7b859a] w-4 shrink-0">
                        {keyHint}
                      </span>
                      <span className="text-sm sm:text-[15px] font-medium capitalize truncate">
                        {choice}
                      </span>
                    </div>

                    {showAsCorrect && (
                      <CheckCircle2 className="w-4 h-4 text-[#68e6b0] shrink-0" aria-label="Correct" />
                    )}
                    {!showAsCorrect && isPicked && (
                      <Check className="w-4 h-4 text-[#f5d076] shrink-0" aria-label="Selected" />
                    )}
                    {isWrong && (
                      <XCircle className="w-4 h-4 text-[#f06464] shrink-0" aria-label="Incorrect" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Confirm Selection CTA for Select-All Multi-Meaning Bonus */}
            {isSelectAll && !resolved && (
              <div className="mt-3.5 flex items-center justify-between gap-3">
                <span className="text-xs text-[#a5b0c4]">
                  Toggle all {targetMeanings.length} meanings, then confirm.
                </span>
                <button
                  type="button"
                  data-testid="confirm-select-all"
                  disabled={activeMultiCount === 0}
                  onClick={handleConfirmSelectAll}
                  className="squircle-btn inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#171207] bg-gradient-to-r from-[#f5d076] to-[#e5b64c] hover:brightness-105 disabled:opacity-35 cursor-pointer whitespace-nowrap"
                >
                  <Check className="w-4 h-4" />
                  Confirm Selection ({activeMultiCount}/{targetMeanings.length})
                </button>
              </div>
            )}

            {/* Secondary Assist Controls (I Don't Know, Hint, Skip) */}
            {!resolved && (
              <div className="mt-4 pt-4 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={handleIDontKnowClick}
                  className="squircle-btn inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#222836] hover:bg-[#2a3142] border border-white/10 text-[#e4eaf5] whitespace-nowrap cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4 text-[#d9a441]" />
                  I Don&apos;t Know
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDirectHint}
                    disabled={hintsRevealed >= 2}
                    className="squircle-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-sm text-[#d9a441] bg-[#d9a441]/10 hover:bg-[#d9a441]/18 disabled:opacity-35 border border-[#d9a441]/25 whitespace-nowrap cursor-pointer"
                  >
                    <Lightbulb className="w-4 h-4" />
                    Hint ({hintsRevealed}/2)
                  </button>

                  <button
                    type="button"
                    onClick={handleSkip}
                    className="squircle-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-sm text-[#a6b0c4] hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] whitespace-nowrap cursor-pointer"
                  >
                    <SkipForward className="w-4 h-4" />
                    Skip
                  </button>
                </div>
              </div>
            )}

            {/* "I Don't Know" Interactive Prompt */}
            {showIDontKnowPrompt && !resolved && (
              <div className="mt-4 p-4 rounded-[18px] bg-[#141822] border border-[#d9a441]/30 animate-pop">
                <p className="text-sm text-[#e8ecf2] font-medium mb-3">
                  {hintsRevealed < 2
                    ? 'Would you like a creative hint based on its meaning and hiragana reading?'
                    : 'Both hints are already visible. You can keep guessing or reveal the answer and move on.'}
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  {hintsRevealed < 2 && (
                    <button
                      type="button"
                      onClick={handleTakeHintFromPrompt}
                      className="squircle-btn inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#d9a441] text-[#0c0e14] hover:bg-[#e5b355] whitespace-nowrap cursor-pointer"
                    >
                      <Lightbulb className="w-4 h-4" />
                      Show Hint {hintsRevealed + 1}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleMoveOnNoHint}
                    className="squircle-btn inline-flex items-center gap-1.5 px-4 py-2 text-sm text-[#c7d0e0] bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 whitespace-nowrap cursor-pointer"
                  >
                    No Hint, Move On
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* GOLDEN ACTIVE RECALL FORGE (Appears selectively on zero-hint first-guess solves!) */}
          {resolved && forgeActive && (
            <GoldenTypingBar
              kanji={currentKanji}
              progress={currentProgress}
              dailyStreak={Math.max(1, dailyStreak)}
              onEntryAccepted={handleForgeAccepted}
              onDone={() => setForgeActive(false)}
            />
          )}

          {/* Instant Feedback, Mastery XP Breakdown & Clean Unified Reading Breakdown (No Kun'yomi / On'yomi labels) */}
          {resolved && (
            <div className="squircle-panel p-5 animate-pop">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-white/[0.07]">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`font-[var(--font-display)] text-lg font-semibold ${
                        resolved.evaluation.tier === 'perfect'
                          ? 'text-[#68e6b0]'
                          : resolved.evaluation.tier === 'skipped'
                            ? 'text-[#9aa5ba]'
                            : 'text-[#e5b355]'
                      }`}
                    >
                      {resolved.evaluation.label}
                    </span>
                    <span aria-hidden="true" className="text-[#6d7688]">·</span>
                    <span className="font-mono tabular-nums text-base font-semibold text-[#f5d076]">
                      +{resolvedTotalXp} XP
                    </span>
                    {forgeSessionXp > 0 && (
                      <span className="font-mono text-xs text-[#fde68a]">
                        (incl. +{forgeSessionXp} Forge)
                      </span>
                    )}
                  </div>

                  {/* Transparent XP Novelty / Decay Notes */}
                  {resolved.xpBreakdown.notes.length > 0 && (
                    <div className="text-xs text-[#98a4ba] mt-0.5">
                      {resolved.xpBreakdown.notes.join(' · ')}
                    </div>
                  )}

                  <p className="text-sm text-[#b4bfd2] mt-1.5">
                    Full Meanings:{' '}
                    <span className="text-white font-medium capitalize">
                      {currentKanji.allMeanings.join(', ')}
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowWritingPad((v) => !v)}
                  className="squircle-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#d5dce8] bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 whitespace-nowrap cursor-pointer"
                >
                  <PenTool className="w-3.5 h-3.5" />
                  {showWritingPad ? 'Hide Stroke Pad' : 'Practice Writing'}
                </button>
              </div>

              {/* Clean Unified Readings (Kun'yomi / On'yomi headers removed; hidden while Forge is active so active recall isn't spoiled!) */}
              {!forgeActive && (
                <>
                  <div className="py-3 text-sm">
                    <div className="text-xs text-[#8994a9] mb-1">Common Readings</div>
                    <div className="text-[#eef2f8] font-[var(--font-jp)] leading-relaxed" lang="ja">
                      {unifiedReadings.length > 0
                        ? unifiedReadings.map((r) => `${r} (${kanaToRomaji(r)})`).join(' · ')
                        : '—'}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pb-4">
                    {currentKanji.examples.map((ex, eIdx) => (
                      <div
                        key={eIdx}
                        className="rounded-[14px] bg-[#11151e] border border-white/[0.06] px-3.5 py-2 text-xs"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-base font-[var(--font-jp)] text-white" lang="ja">
                            {ex.word}
                          </span>
                          <span className="text-[#9bb0d4] font-[var(--font-jp)]" lang="ja">
                            {ex.reading}
                          </span>
                        </div>
                        <div className="text-[#8d98ad] mt-0.5">{ex.english}</div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {showWritingPad && (
                <div className="py-4 border-t border-white/[0.07] flex justify-center">
                  <StrokePracticePad
                    kanjiChar={currentKanji.char}
                    targetStrokes={currentKanji.strokes}
                    compact
                  />
                </div>
              )}

              <button
                type="button"
                data-testid="next-kanji-btn"
                onClick={handleNext}
                className="squircle-btn w-full py-3 px-5 font-[var(--font-display)] font-semibold text-sm text-white bg-gradient-to-r from-[#d4473c] to-[#e05b46] hover:brightness-110 flex items-center justify-center gap-2 shadow-lg shadow-[#e05246]/20 cursor-pointer"
              >
                {index + 1 >= queue.length ? 'Finish Round & View Summary' : 'Next Kanji'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
