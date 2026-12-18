import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Flame,
  Languages,
  Sparkles,
  Timer,
  Zap,
} from 'lucide-react';
import { ALL_KANJI } from '../data/kanjiCatalog';
import { buildSimpleSpecializedSentence, getUnifiedReadings } from '../data/sentenceEngine';
import { buildSpecializedKanjiGrid } from '../engine/scheduler';
import { evaluateSpecializedScore, SpecializedEvaluation } from '../engine/scoring';
import { KanjiEntry, KanjiProgress, RoundResultItem } from '../types/kanji';
import { kanaToRomaji } from '../utils/japanese';
import { JapaneseSentenceView } from './JapaneseSentenceView';
import { KanjiAuraFrame, LivingKanjiGlyph } from './KanjiAuraFrame';
import { KanjiVisualScene } from './KanjiVisualScene';

interface SpecializedLessonArenaProps {
  queue: KanjiEntry[];
  progressMap: Record<string, KanjiProgress>;
  onRecordSprintOutcome: (params: {
    char: string;
    score: number;
    wrongTaps: number;
    isFastSolve: boolean;
    timedOut: boolean;
  }) => void;
  onFinishSession: (results: RoundResultItem[]) => void;
  onExitToMenu: () => void;
}

const SPRINT_DURATION_SECONDS = 12;

interface RippleBurst {
  id: number;
  char: string;
  xPct: number;
  yPct: number;
  isSuccess: boolean;
}

/**
 * Specialized Lesson (2-Phase Didactic Rescue Stage):
 * - Phase 1 (Visual Correlation): Calm, animated offline vector scenes & memory hooks
 *   for each repeatedly missed kanji.
 * - Phase 2 (Timed 10-Kanji Simple Sentence Sprint): Build simple Japanese sentences
 *   against a 12s countdown timer choosing from 1 target + 9 completely unrelated kanji,
 *   with ultra-satisfying tactile tap ripples, spring pop, and speed-bonus rewards.
 */
export function SpecializedLessonArena({
  queue,
  progressMap,
  onRecordSprintOutcome,
  onFinishSession,
  onExitToMenu,
}: SpecializedLessonArenaProps) {
  const [phase, setPhase] = useState<'correlate' | 'sprint'>('correlate');
  const [correlateIdx, setCorrelateIdx] = useState(0);

  // Sprint state
  const [sprintIdx, setSprintIdx] = useState(0);
  const [remainingSec, setRemainingSec] = useState<number>(SPRINT_DURATION_SECONDS);
  const [wrongChars, setWrongChars] = useState<string[]>([]);
  const [shakeChar, setShakeChar] = useState<string | null>(null);
  const [ripple, setRipple] = useState<RippleBurst | null>(null);
  const [showRomaji, setShowRomaji] = useState(true);
  const [combo, setCombo] = useState(0);
  const [results, setResults] = useState<RoundResultItem[]>([]);
  const [resolved, setResolved] = useState<{
    evaluation: SpecializedEvaluation;
    timedOut: boolean;
  } | null>(null);

  const rippleSeq = useRef(0);
  const deadlineRef = useRef<number>(Date.now() + SPRINT_DURATION_SECONDS * 1000);
  const resolvedRef = useRef(false);

  const activeCorrelateKanji = queue[correlateIdx];
  const activeSprintKanji = queue[sprintIdx];

  const sprintSentence = useMemo(() => {
    if (!activeSprintKanji) return null;
    return buildSimpleSpecializedSentence(activeSprintKanji);
  }, [activeSprintKanji]);

  const sprintGrid = useMemo(() => {
    if (!activeSprintKanji) return [];
    return buildSpecializedKanjiGrid(activeSprintKanji, ALL_KANJI);
  }, [activeSprintKanji]);

  const totalPoints = results.reduce((sum, r) => sum + r.score, 0);

  const finalizeSprintCard = useCallback(
    (params: { remSec: number; wrongs: number; timedOut: boolean }) => {
      if (resolvedRef.current || !activeSprintKanji || !sprintSentence) return;
      resolvedRef.current = true;

      const evaluation = evaluateSpecializedScore({
        remainingSeconds: params.remSec,
        totalSeconds: SPRINT_DURATION_SECONDS,
        wrongTaps: params.wrongs,
        timedOut: params.timedOut,
      });

      setResolved({ evaluation, timedOut: params.timedOut });
      setCombo((prev) => (!params.timedOut && params.wrongs === 0 ? prev + 1 : 0));

      onRecordSprintOutcome({
        char: activeSprintKanji.char,
        score: evaluation.score,
        wrongTaps: params.wrongs,
        isFastSolve: evaluation.isFastSolve,
        timedOut: params.timedOut,
      });

      setResults((prev) => [
        ...prev,
        {
          kanji: activeSprintKanji,
          score: evaluation.score,
          maxScore: evaluation.maxScore,
          ratingLabel: evaluation.label,
          wrongAttempts: params.wrongs,
          hintsUsed: 0,
          skipped: false,
          detailNote: params.timedOut
            ? `${sprintSentence.featuredWord} · Correlation reinforced`
            : `${evaluation.label} (+${evaluation.speedBonus} speed bonus)`,
        },
      ]);
    },
    [activeSprintKanji, sprintSentence, onRecordSprintOutcome]
  );

  // Start / reset countdown timer on each sprint card
  useEffect(() => {
    if (phase !== 'sprint' || !activeSprintKanji) return;
    resolvedRef.current = false;
    setWrongChars([]);
    setShakeChar(null);
    setResolved(null);
    setRemainingSec(SPRINT_DURATION_SECONDS);
    deadlineRef.current = Date.now() + SPRINT_DURATION_SECONDS * 1000;

    const timerId = window.setInterval(() => {
      if (resolvedRef.current) return;
      const left = Math.max(0, (deadlineRef.current - Date.now()) / 1000);
      setRemainingSec(left);
      if (left <= 0) {
        window.clearInterval(timerId);
        finalizeSprintCard({ remSec: 0, wrongs: 0, timedOut: true });
      }
    }, 50);

    return () => window.clearInterval(timerId);
  }, [phase, sprintIdx, activeSprintKanji, finalizeSprintCard]);

  const handleTapTile = (kanji: KanjiEntry, e: React.MouseEvent<HTMLButtonElement>) => {
    if (resolved || wrongChars.includes(kanji.char) || !activeSprintKanji) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.max(10, Math.min(90, ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100));
    const yPct = Math.max(10, Math.min(90, ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100));
    const isCorrect = kanji.char === activeSprintKanji.char;

    rippleSeq.current += 1;
    setRipple({
      id: rippleSeq.current,
      char: kanji.char,
      xPct,
      yPct,
      isSuccess: isCorrect,
    });

    if (isCorrect) {
      const left = Math.max(0, (deadlineRef.current - Date.now()) / 1000);
      setRemainingSec(left);
      finalizeSprintCard({
        remSec: left,
        wrongs: wrongChars.length,
        timedOut: false,
      });
    } else {
      setWrongChars((prev) => [...prev, kanji.char]);
      setShakeChar(kanji.char);
      window.setTimeout(() => setShakeChar(null), 300);
    }
  };

  const handleNextSprintCard = useCallback(() => {
    if (sprintIdx + 1 >= queue.length) {
      onFinishSession(results);
    } else {
      setSprintIdx((prev) => prev + 1);
    }
  }, [sprintIdx, queue.length, onFinishSession, results]);

  // Keyboard support for advancing smoothly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      if (phase === 'correlate') {
        e.preventDefault();
        if (correlateIdx + 1 < queue.length) {
          setCorrelateIdx((prev) => prev + 1);
        } else {
          setPhase('sprint');
        }
      } else if (resolved) {
        e.preventDefault();
        handleNextSprintCard();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, correlateIdx, queue.length, resolved, handleNextSprintCard]);

  if (queue.length === 0) return null;

  const timerPct = Math.max(0, Math.min(100, (remainingSec / SPRINT_DURATION_SECONDS) * 100));
  const timerColor =
    timerPct > 55 ? '#2ec486' : timerPct > 25 ? '#eab308' : '#f06464';

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 animate-fade-up">
      {/* Top Session HUD */}
      <div className="flex items-center justify-between gap-4 mb-5">
        <button
          type="button"
          onClick={onExitToMenu}
          className="squircle-btn inline-flex items-center gap-2 px-3.5 py-2 text-sm text-[#c5cedf] hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          Main Menu
        </button>

        <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[#9aa5ba] whitespace-nowrap">
          <span className="font-medium text-[#fbbf24]">Specialized Lesson</span>
          <span aria-hidden="true">·</span>
          <span>{phase === 'correlate' ? 'Phase 1: Visual Memory' : 'Phase 2: Sentence Sprint'}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-white">
            {(phase === 'correlate' ? correlateIdx : sprintIdx) + 1} / {queue.length}
          </span>
        </div>

        <div className="font-mono tabular-nums text-sm text-[#fbbf24] whitespace-nowrap shrink-0">
          {phase === 'sprint' ? `${totalPoints} pts` : `${queue.length} focus`}
        </div>
      </div>

      {/* Phase Progress Stepper */}
      <div className="grid grid-cols-2 gap-2.5 mb-6">
        <div
          className={`rounded-[14px] px-4 py-2.5 border text-xs font-medium flex items-center justify-between ${
            phase === 'correlate'
              ? 'bg-[#eab308]/14 border-[#eab308]/45 text-[#fde68a]'
              : 'bg-[#2ec486]/10 border-[#2ec486]/35 text-[#8ff2c6]'
          }`}
        >
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            1. Visual Correlation
          </span>
          <span className="font-mono tabular-nums">
            {phase === 'correlate' ? `${correlateIdx + 1}/${queue.length}` : 'Done'}
          </span>
        </div>
        <div
          className={`rounded-[14px] px-4 py-2.5 border text-xs font-medium flex items-center justify-between ${
            phase === 'sprint'
              ? 'bg-[#2ec486]/14 border-[#2ec486]/50 text-[#8ff2c6]'
              : 'bg-white/[0.03] border-white/[0.07] text-[#7c869b]'
          }`}
        >
          <span className="flex items-center gap-1.5">
            <Timer className="w-3.5 h-3.5" />
            2. Timed Sentence Sprint
          </span>
          <span className="font-mono tabular-nums">
            {phase === 'sprint' ? `${sprintIdx + 1}/${queue.length}` : '10-Kanji Grid'}
          </span>
        </div>
      </div>

      {/* PHASE 1: VISUAL CORRELATION SHOWCASE */}
      {phase === 'correlate' && activeCorrelateKanji && (
        <div className="squircle-panel p-6 sm:p-7 animate-fade-up">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h1 className="font-[var(--font-display)] text-xl sm:text-2xl font-semibold text-white">
                Lock In the Visual Memory
              </h1>
              <p className="text-xs sm:text-sm text-[#9aa5ba] mt-0.5">
                Connect the animated image, meaning, and spoken word before the timed sentence sprint begins.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPhase('sprint')}
              className="squircle-btn px-3.5 py-2 text-xs font-medium text-[#fde68a] bg-[#eab308]/12 hover:bg-[#eab308]/20 border border-[#eab308]/30 whitespace-nowrap"
            >
              Jump to Sprint
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Left: Featured Kanji Monolith */}
            <div className="lg:col-span-5 flex flex-col">
              <KanjiAuraFrame
                progress={progressMap[activeCorrelateKanji.char]}
                size="lg"
                interactiveBadge
                className="kanji-monolith p-6 flex-1 flex flex-col items-center justify-center text-center"
              >
                <div className="text-xs text-[#8f99ad] mb-2">
                  {activeCorrelateKanji.category} · {activeCorrelateKanji.jlpt}
                </div>
                <div
                  data-testid="specialized-correlate-kanji"
                  className="font-[var(--font-kanji)] text-[110px] leading-none my-2 select-none"
                  lang="ja"
                >
                  <LivingKanjiGlyph
                    char={activeCorrelateKanji.char}
                    progress={progressMap[activeCorrelateKanji.char]}
                  />
                </div>
                <div className="font-[var(--font-display)] text-2xl font-semibold text-[#fde68a] capitalize mt-2">
                  {activeCorrelateKanji.meaning}
                </div>
                {activeCorrelateKanji.altMeanings.length > 0 && (
                  <div className="text-xs text-[#9aa5ba] mt-0.5">
                    Also: {activeCorrelateKanji.altMeanings.join(', ')}
                  </div>
                )}
              </KanjiAuraFrame>
            </div>

            {/* Right: Animated Offline Vector Scene + Unified Readings & Expression */}
            <div className="lg:col-span-7 flex flex-col justify-between gap-4">
              <KanjiVisualScene kanji={activeCorrelateKanji} />

              <div className="rounded-[18px] bg-[#11151e] border border-white/[0.07] p-4 space-y-3">
                <div>
                  <div className="text-xs text-[#8994a9] mb-1">Natural Readings</div>
                  <div className="text-sm font-[var(--font-jp)] text-[#eef2f8]" lang="ja">
                    {getUnifiedReadings(activeCorrelateKanji, 4)
                      .map((r) => `${r} (${kanaToRomaji(r)})`)
                      .join(' · ')}
                  </div>
                </div>

                <div className="pt-2.5 border-t border-white/[0.06] flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-[#8994a9]">Key Word in Next Sprint</div>
                    <div className="text-lg font-[var(--font-jp)] text-white mt-0.5" lang="ja">
                      {activeCorrelateKanji.examples[0].word}{' '}
                      <span className="text-sm text-[#9bb0d4]">
                        ({activeCorrelateKanji.examples[0].reading})
                      </span>
                    </div>
                  </div>
                  <div className="text-right text-sm font-medium text-[#8ff2c6]">
                    &ldquo;{activeCorrelateKanji.examples[0].english}&rdquo;
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Correlation Navigation */}
          <div className="mt-6 pt-4 border-t border-white/[0.07] flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={correlateIdx === 0}
              onClick={() => setCorrelateIdx((prev) => Math.max(0, prev - 1))}
              className="squircle-btn px-4 py-2.5 text-sm text-[#cfd6e3] bg-white/[0.05] hover:bg-white/[0.1] disabled:opacity-30 border border-white/10 whitespace-nowrap"
            >
              Previous
            </button>

            <div className="flex items-center gap-1.5" aria-hidden="true">
              {queue.map((k, i) => (
                <span
                  key={k.char}
                  className={`h-1.5 rounded-full transition-all ${
                    i === correlateIdx
                      ? 'w-6 bg-[#eab308]'
                      : i < correlateIdx
                        ? 'w-2 bg-[#2ec486]'
                        : 'w-2 bg-white/15'
                  }`}
                />
              ))}
            </div>

            {correlateIdx + 1 < queue.length ? (
              <button
                type="button"
                onClick={() => setCorrelateIdx((prev) => prev + 1)}
                className="squircle-btn px-5 py-2.5 text-sm font-semibold text-[#0c0e14] bg-gradient-to-r from-[#eab308] to-[#facc15] hover:brightness-105 inline-flex items-center gap-2 whitespace-nowrap"
              >
                Next Visual
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                data-testid="start-sprint-btn"
                onClick={() => setPhase('sprint')}
                className="squircle-btn px-6 py-2.5 text-sm font-semibold text-[#0c0e14] bg-gradient-to-r from-[#2ec486] to-[#68e6b0] hover:brightness-105 shadow-lg shadow-[#2ec486]/25 inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Zap className="w-4 h-4 fill-current" />
                Start Sentence Sprint
              </button>
            )}
          </div>
        </div>
      )}

      {/* PHASE 2: TIMED 10-KANJI SIMPLE SENTENCE SPRINT */}
      {phase === 'sprint' && activeSprintKanji && sprintSentence && (
        <div className="space-y-5 animate-fade-up">
          {/* Sentence & Countdown Panel */}
          <div className="squircle-panel p-5 sm:p-7 relative overflow-hidden">
            {/* Floating Speed Bonus Celebration Toast */}
            {resolved && !resolved.timedOut && (
              <div
                key={`bonus_${sprintIdx}`}
                className="animate-float-bonus pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[14px] bg-[#0e1f19]/95 border border-[#2ec486]/60 text-sm font-mono font-semibold text-[#8ff2c6] shadow-lg"
              >
                <Zap className="w-4 h-4 fill-current text-[#68e6b0]" />
                +{resolved.evaluation.score} pts · {resolved.evaluation.label}
              </div>
            )}

            {/* Header Row: Prompt + Combo + Timer */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <span className="text-xs sm:text-sm text-[#9aa5ba]">
                  Find the Kanji for{' '}
                  <span className="text-white font-semibold capitalize">
                    &ldquo;{activeSprintKanji.meaning}&rdquo;
                  </span>{' '}
                  to complete the sentence
                </span>
                {combo >= 2 && (
                  <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-[#fbbf24]">
                    <Flame className="w-3.5 h-3.5" />
                    {combo}× Flow
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowRomaji((v) => !v)}
                  aria-pressed={showRomaji}
                  className={`squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border whitespace-nowrap ${
                    showRomaji
                      ? 'bg-[#7e9bc8]/20 border-[#7e9bc8]/45 text-[#c9defa]'
                      : 'bg-white/[0.05] border-white/10 text-[#b4bfd2]'
                  }`}
                >
                  <Languages className="w-3.5 h-3.5" />
                  Romaji {showRomaji ? 'On' : 'Off'}
                </button>

                <div
                  data-testid="sprint-timer"
                  className="font-mono tabular-nums text-sm font-semibold flex items-center gap-1.5 px-3 py-1 rounded-[12px] bg-[#0e1118] border border-white/10"
                  style={{ color: timerColor }}
                >
                  <Timer className="w-3.5 h-3.5" />
                  {remainingSec.toFixed(1)}s
                </div>
              </div>
            </div>

            {/* Smooth Countdown Bar */}
            <div className="h-2 w-full rounded-full bg-white/[0.06] overflow-hidden mb-5">
              <div
                className="h-full rounded-full transition-[width] duration-75 ease-linear"
                style={{
                  width: `${timerPct}%`,
                  background: `linear-gradient(90deg, ${timerColor}, #fde047)`,
                }}
              />
            </div>

            {/* Simple Japanese Sentence Box */}
            <div
              className={`py-5 px-5 rounded-[20px] border transition-colors ${
                resolved && !resolved.timedOut
                  ? 'bg-[#2ec486]/[0.08] border-[#2ec486]/45 animate-spring-reward'
                  : 'bg-[#0e1118]/90 border-white/[0.07]'
              }`}
            >
              <JapaneseSentenceView
                sentence={sprintSentence}
                showRomaji={showRomaji}
                revealedChar={resolved ? activeSprintKanji.char : null}
                size="lg"
              />
              <div className="mt-3 pt-2.5 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#c5cedf]">{sprintSentence.english}</span>
                {wrongChars.length > 0 && !resolved && (
                  <span className="text-[#fde68a]">
                    Hint: {sprintSentence.hint}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 10-Kanji Tactile Grid (1 Target + 9 Totally Unrelated Kanji) */}
          <div className="squircle-panel p-5 sm:p-6">
            <div className="flex items-center justify-between text-xs text-[#9aa5ba] mb-3.5">
              <span>Tap the matching Kanji fast for a bigger speed bonus (10 tiles)</span>
              <span className="font-mono tabular-nums text-[#8ff2c6]">
                Max +{Math.round(100 + (remainingSec / SPRINT_DURATION_SECONDS) * 60)} pts
              </span>
            </div>

            <div
              className="grid grid-cols-2 sm:grid-cols-5 gap-3"
              role="group"
              aria-label="Specialized lesson kanji grid"
            >
              {sprintGrid.map((opt) => {
                const isWrong = wrongChars.includes(opt.char);
                const isTarget = opt.char === activeSprintKanji.char;
                const isSolvedTarget = Boolean(resolved) && isTarget;
                const isShaking = shakeChar === opt.char;
                const activeRipple = ripple?.char === opt.char ? ripple : null;

                let cls =
                  'bg-[#171c27] hover:bg-[#222a3a] border-white/[0.1] hover:border-[#2ec486]/45 text-white hover:-translate-y-0.5 hover:shadow-lg hover:shadow-[#2ec486]/10';
                if (isSolvedTarget) {
                  cls =
                    'bg-[#2ec486]/22 border-[#2ec486]/75 text-[#a7f3d0] shadow-lg shadow-[#2ec486]/25 animate-spring-reward';
                } else if (isWrong) {
                  cls = 'bg-[#1a1620] border-[#f06464]/25 text-[#9ca3af] opacity-38';
                } else if (resolved) {
                  cls = 'bg-[#12161f] border-white/[0.04] text-[#6d7688] opacity-40';
                }

                return (
                  <button
                    key={opt.char}
                    type="button"
                    disabled={Boolean(resolved) || isWrong}
                    onClick={(e) => handleTapTile(opt, e)}
                    aria-label={`Select Kanji ${opt.char}`}
                    data-target={isTarget ? 'true' : 'false'}
                    className={`squircle-btn relative overflow-hidden h-20 sm:h-24 border flex flex-col items-center justify-center gap-1 cursor-pointer disabled:cursor-default ${cls} ${
                      isShaking ? 'animate-shake' : ''
                    }`}
                  >
                    {/* Tactile Radial Burst Ripple */}
                    {activeRipple && (
                      <span
                        key={activeRipple.id}
                        aria-hidden="true"
                        className="animate-tap-ripple pointer-events-none absolute w-16 h-16 rounded-full"
                        style={{
                          left: `${activeRipple.xPct}%`,
                          top: `${activeRipple.yPct}%`,
                          marginLeft: '-32px',
                          marginTop: '-32px',
                          background: activeRipple.isSuccess
                            ? 'radial-gradient(circle, rgba(104,230,176,0.75) 0%, rgba(250,204,21,0.3) 55%, transparent 75%)'
                            : 'radial-gradient(circle, rgba(240,100,100,0.45) 0%, transparent 70%)',
                        }}
                      />
                    )}

                    <span
                      className="relative z-10 font-[var(--font-kanji)] text-3xl sm:text-4xl leading-none"
                      lang="ja"
                    >
                      {opt.char}
                    </span>
                    {isSolvedTarget && (
                      <span className="relative z-10 text-[11px] font-medium text-[#8ff2c6] capitalize">
                        {opt.meaning}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Warm Completion Bar & Next CTA */}
          {resolved && (
            <div className="squircle-panel p-5 animate-pop flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-[var(--font-display)] text-lg font-semibold text-[#8ff2c6]">
                    {resolved.evaluation.label}
                  </span>
                  <span aria-hidden="true" className="text-[#6d7688]">·</span>
                  <span className="font-mono tabular-nums text-base font-semibold text-[#fde047]">
                    +{resolved.evaluation.score} pts
                  </span>
                </div>
                <div className="text-sm font-[var(--font-jp)] text-white mt-1" lang="ja">
                  {sprintSentence.fullJapanese}{' '}
                  <span className="text-xs text-[#9bb0d4] ml-1.5">
                    ({sprintSentence.fullHiragana})
                  </span>
                </div>
                <div className="text-xs text-[#9aa5ba] mt-0.5">
                  {sprintSentence.english} · Struggle streak cleared!
                </div>
              </div>

              <button
                type="button"
                onClick={handleNextSprintCard}
                className="squircle-btn px-6 py-3 font-[var(--font-display)] font-semibold text-sm text-[#0c0e14] bg-gradient-to-r from-[#2ec486] to-[#68e6b0] hover:brightness-105 inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
              >
                {sprintIdx + 1 >= queue.length ? 'Finish Specialized Lesson' : 'Next Sentence'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
