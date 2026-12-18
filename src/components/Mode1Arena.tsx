import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  Lightbulb,
  PenTool,
  SkipForward,
  XCircle,
} from 'lucide-react';
import { ALL_KANJI, KANJI_BY_STAGE, STAGE_METADATA } from '../data/kanjiCatalog';
import { buildMode1Hints, getUnifiedReadings } from '../data/sentenceEngine';
import { buildMode1Choices } from '../engine/scheduler';
import { evaluateMode1Score, ScoreEvaluation } from '../engine/scoring';
import { KanjiEntry, KanjiProgress, RoundResultItem, StageNumber } from '../types/kanji';
import { kanaToRomaji } from '../utils/japanese';
import { KanjiAuraFrame } from './KanjiAuraFrame';
import { StrokePracticePad } from './StrokePracticePad';

interface Mode1ArenaProps {
  stage: StageNumber;
  queue: KanjiEntry[];
  progressMap: Record<string, KanjiProgress>;
  onRecordAnswer: (params: {
    char: string;
    score: number;
    wrongAttempts: number;
    hintsUsed: number;
    skipped: boolean;
    elapsedMs: number;
  }) => void;
  onFinishSession: (results: RoundResultItem[]) => void;
  onExitToMenu: () => void;
}

export function Mode1Arena({
  stage,
  queue,
  progressMap,
  onRecordAnswer,
  onFinishSession,
  onExitToMenu,
}: Mode1ArenaProps) {
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<RoundResultItem[]>([]);

  // Per-question state
  const [wrongChoices, setWrongChoices] = useState<string[]>([]);
  const [hintsRevealed, setHintsRevealed] = useState<number>(0); // 0, 1, or 2
  const [usedIDontKnow, setUsedIDontKnow] = useState(false);
  const [showIDontKnowPrompt, setShowIDontKnowPrompt] = useState(false);
  const [lastWrongShake, setLastWrongShake] = useState<string | null>(null);
  const [resolved, setResolved] = useState<{
    evaluation: ScoreEvaluation;
    skipped: boolean;
  } | null>(null);
  const [showWritingPad, setShowWritingPad] = useState(false);

  const questionStartRef = useRef<number>(Date.now());

  const currentKanji = queue[index];
  const stageMeta = STAGE_METADATA[stage];
  const stagePool = KANJI_BY_STAGE[stage];

  const choices = useMemo(() => {
    if (!currentKanji) return [];
    return buildMode1Choices(currentKanji, stagePool, ALL_KANJI, stageMeta.mode1ChoiceCount);
  }, [currentKanji, stagePool, stageMeta.mode1ChoiceCount]);

  const hints = useMemo(() => {
    if (!currentKanji) return ['', ''] as [string, string];
    return buildMode1Hints(currentKanji);
  }, [currentKanji]);

  const unifiedReadings = useMemo(() => {
    if (!currentKanji) return [];
    return getUnifiedReadings(currentKanji, 5);
  }, [currentKanji]);

  const totalPoints = results.reduce((sum, r) => sum + r.score, 0);

  const resetQuestionState = () => {
    setWrongChoices([]);
    setHintsRevealed(0);
    setUsedIDontKnow(false);
    setShowIDontKnowPrompt(false);
    setLastWrongShake(null);
    setResolved(null);
    setShowWritingPad(false);
    questionStartRef.current = Date.now();
  };

  const finalizeQuestion = (params: {
    wrongAttempts: number;
    hintsUsed: number;
    idontKnow: boolean;
    skipped: boolean;
  }) => {
    const elapsedMs = Math.max(0, Date.now() - questionStartRef.current);
    const evaluation = evaluateMode1Score({
      wrongAttempts: params.wrongAttempts,
      hintsUsed: params.hintsUsed,
      usedIDontKnow: params.idontKnow,
      skipped: params.skipped,
    });

    setResolved({ evaluation, skipped: params.skipped });
    setShowIDontKnowPrompt(false);

    onRecordAnswer({
      char: currentKanji.char,
      score: evaluation.score,
      wrongAttempts: params.wrongAttempts,
      hintsUsed: params.hintsUsed,
      skipped: params.skipped,
      elapsedMs,
    });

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
      },
    ]);
  };

  const handleSelectChoice = (choice: string) => {
    if (resolved || wrongChoices.includes(choice)) return;
    setShowIDontKnowPrompt(false);

    if (choice === currentKanji.meaning) {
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
      wrongAttempts: wrongChoices.length,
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
      wrongAttempts: wrongChoices.length,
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

  // Keyboard shortcuts: 1-9 and 0 (for 10th choice) to answer, Enter to advance
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (resolved) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleNext();
        }
        return;
      }
      if (e.key >= '1' && e.key <= '9') {
        const idx = Number(e.key) - 1;
        if (choices[idx]) {
          handleSelectChoice(choices[idx]);
        }
      } else if (e.key === '0' && choices[9]) {
        handleSelectChoice(choices[9]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!currentKanji) return null;

  const progressPct = ((index + (resolved ? 1 : 0)) / queue.length) * 100;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 animate-fade-up">
      {/* Compact Session HUD */}
      <div className="flex items-center justify-between gap-4 mb-5">
        <button
          type="button"
          onClick={onExitToMenu}
          className="squircle-btn inline-flex items-center gap-2 px-3.5 py-2 text-sm text-[#c5cedf] hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          Main Menu
        </button>

        <div className="flex items-center gap-3 text-xs sm:text-sm text-[#9aa5ba] whitespace-nowrap">
          <span className="font-medium text-[#e5eaf4]">{stageMeta.title}</span>
          <span aria-hidden="true">·</span>
          <span>Mode 1: Meaning ({choices.length} choices)</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-white">
            {index + 1} / {queue.length}
          </span>
        </div>

        <div className="text-right font-mono tabular-nums text-sm text-[#d9a441] whitespace-nowrap shrink-0">
          {totalPoints} pts
        </div>
      </div>

      {/* Slim Metallic Progress Rail */}
      <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden mb-7">
        <div
          className="h-full rounded-full transition-all duration-300 ease-out"
          style={{
            width: `${progressPct}%`,
            background: `linear-gradient(90deg, ${stageMeta.accentHex}, #d9a441)`,
          }}
        />
      </div>

      {/* Primary Arena Split: Living Kanji Monolith + Hints (Left) & Scaled Choice Deck + Feedback (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Kanji Monolith with Live Evolution Auras & Badges + Hints */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <KanjiAuraFrame
            progress={progressMap[currentKanji.char]}
            size="lg"
            interactiveBadge
            className="kanji-monolith p-6 sm:p-7 flex flex-col items-center text-center"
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
              className="font-[var(--font-kanji)] text-[108px] sm:text-[128px] leading-none text-white select-none my-3 tracking-tight"
              lang="ja"
            >
              {currentKanji.char}
            </div>

            <div className="text-xs text-[#7c869b] mt-1">
              Rank #{currentKanji.freqRank} of 1,000
            </div>
          </KanjiAuraFrame>

          {hintsRevealed > 0 && (
            <div className="squircle-card p-5 space-y-3 animate-fade-up">
              <div className="flex items-center justify-between text-xs text-[#d9a441]">
                <span className="font-medium flex items-center gap-1.5">
                  <Lightbulb className="w-3.5 h-3.5" />
                  Guided Hints ({hintsRevealed} / 2)
                </span>
                {wrongChoices.length > 0 && !resolved && (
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

        {/* Right: Scaled 6/8/9/10 Multiple Choice Answers + Instant Feedback */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          <div className="squircle-panel p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <h2 className="font-[var(--font-display)] text-base sm:text-lg font-medium text-[#e8ecf2]">
                Select the meaning of this Kanji
              </h2>
              <span className="text-xs font-mono tabular-nums text-[#8d98ad]">
                {choices.length} options
              </span>
            </div>

            <div
              className="grid grid-cols-1 sm:grid-cols-2 gap-2"
              role="group"
              aria-label="Meaning choices"
            >
              {choices.map((choice, cIdx) => {
                const isWrong = wrongChoices.includes(choice);
                const isCorrectTarget = choice === currentKanji.meaning;
                const showAsCorrect = Boolean(resolved) && isCorrectTarget;
                const isShaking = lastWrongShake === choice;
                const keyHint = cIdx === 9 ? '0' : String(cIdx + 1);

                let stateClasses =
                  'bg-[#171b24] hover:bg-[#1f2533] border-white/[0.08] hover:border-white/20 text-[#eef2f8]';
                if (showAsCorrect) {
                  stateClasses = 'bg-[#2ec486]/15 border-[#2ec486]/55 text-[#8ff2c6]';
                } else if (isWrong) {
                  stateClasses = 'bg-[#f06464]/10 border-[#f06464]/35 text-[#e49696] opacity-60';
                } else if (resolved) {
                  stateClasses = 'bg-[#131720] border-white/[0.04] text-[#6d7688] opacity-55';
                }

                return (
                  <button
                    key={choice}
                    type="button"
                    disabled={Boolean(resolved) || isWrong}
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
                    {isWrong && (
                      <XCircle className="w-4 h-4 text-[#f06464] shrink-0" aria-label="Incorrect" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Secondary Assist Controls (I Don't Know, Hint, Skip) */}
            {!resolved && (
              <div className="mt-4 pt-4 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={handleIDontKnowClick}
                  className="squircle-btn inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#222836] hover:bg-[#2a3142] border border-white/10 text-[#e4eaf5] whitespace-nowrap"
                >
                  <HelpCircle className="w-4 h-4 text-[#d9a441]" />
                  I Don&apos;t Know
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDirectHint}
                    disabled={hintsRevealed >= 2}
                    className="squircle-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-sm text-[#d9a441] bg-[#d9a441]/10 hover:bg-[#d9a441]/18 disabled:opacity-35 border border-[#d9a441]/25 whitespace-nowrap"
                  >
                    <Lightbulb className="w-4 h-4" />
                    Hint ({hintsRevealed}/2)
                  </button>

                  <button
                    type="button"
                    onClick={handleSkip}
                    className="squircle-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-sm text-[#a6b0c4] hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] whitespace-nowrap"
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
                      className="squircle-btn inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#d9a441] text-[#0c0e14] hover:bg-[#e5b355] whitespace-nowrap"
                    >
                      <Lightbulb className="w-4 h-4" />
                      Show Hint {hintsRevealed + 1}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleMoveOnNoHint}
                    className="squircle-btn inline-flex items-center gap-1.5 px-4 py-2 text-sm text-[#c7d0e0] bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 whitespace-nowrap"
                  >
                    No Hint, Move On
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Instant Feedback & Clean Unified Reading Breakdown (No Kun'yomi / On'yomi labels) */}
          {resolved && (
            <div className="squircle-panel p-5 animate-pop">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-white/[0.07]">
                <div>
                  <div className="flex items-center gap-2">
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
                    <span className="font-mono tabular-nums text-base font-semibold text-white">
                      +{resolved.evaluation.score} pts
                    </span>
                  </div>
                  <p className="text-sm text-[#b4bfd2] mt-0.5">
                    Meaning:{' '}
                    <span className="text-white font-medium capitalize">
                      {currentKanji.meaning}
                      {currentKanji.altMeanings.length > 0
                        ? `, ${currentKanji.altMeanings.join(', ')}`
                        : ''}
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowWritingPad((v) => !v)}
                  className="squircle-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#d5dce8] bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 whitespace-nowrap"
                >
                  <PenTool className="w-3.5 h-3.5" />
                  {showWritingPad ? 'Hide Stroke Pad' : 'Practice Writing'}
                </button>
              </div>

              {/* Clean Unified Readings (Kun'yomi / On'yomi headers removed) */}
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
                onClick={handleNext}
                className="squircle-btn w-full py-3 px-5 font-[var(--font-display)] font-semibold text-sm text-white bg-gradient-to-r from-[#d4473c] to-[#e05b46] hover:brightness-110 flex items-center justify-center gap-2 shadow-lg shadow-[#e05246]/20"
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
