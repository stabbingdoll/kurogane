import { useCallback, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  PenTool,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { KANJI_BY_STAGE, STAGE_METADATA } from '../data/kanjiCatalog';
import { buildMode3Trial } from '../engine/scheduler';
import { evaluateMode3Score, Mode3Evaluation } from '../engine/scoring';
import { playSound } from '../engine/soundEngine';
import { KanjiEntry, KanjiProgress, RoundResultItem, StageNumber } from '../types/kanji';
import { kanaToRomaji } from '../utils/japanese';
import { KanjiAuraFrame, LivingKanjiGlyph } from './KanjiAuraFrame';
import { StrokePracticePad } from './StrokePracticePad';

interface Mode3ArenaProps {
  stage: StageNumber;
  queue: KanjiEntry[];
  progressMap: Record<string, KanjiProgress>;
  onRecordMastery: (params: {
    char: string;
    score: number;
    masteryEarned: boolean;
  }) => void;
  onFinishSession: (results: RoundResultItem[]) => void;
  onExitToMenu: () => void;
}

type TrialPhase = 'reading' | 'stroke' | 'synthesis' | 'result';

/**
 * Mode 3: Kiwami Mastery Trial (極・習得)
 * 3-Phase Mastery Gauntlet testing:
 * 1. Reading Shift — switch accurately between distinct pronunciations in real Japanese sentences
 * 2. Stroke Craft — draw the kanji cleanly matching its true stroke count
 * 3. Zero-Aid Synthesis — rapid no-romaji, no-hint contextual nuance verification
 */
export function Mode3Arena({
  stage,
  queue,
  progressMap,
  onRecordMastery,
  onFinishSession,
  onExitToMenu,
}: Mode3ArenaProps) {
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<RoundResultItem[]>([]);

  // Per-kanji trial phases
  const [phase, setPhase] = useState<TrialPhase>('reading');
  const [readingIdx, setReadingIdx] = useState(0);
  const [readingWrongIds, setReadingWrongIds] = useState<string[]>([]);
  const [readingFirstTryCount, setReadingFirstTryCount] = useState(0);
  const [readingTotalMistakes, setReadingTotalMistakes] = useState(0);

  const [strokeStats, setStrokeStats] = useState<{ strokeCount: number; usedGhost: boolean }>({
    strokeCount: 0,
    usedGhost: false,
  });

  const [synthesisWrongIdx, setSynthesisWrongIdx] = useState<number[]>([]);
  const [evaluation, setEvaluation] = useState<Mode3Evaluation | null>(null);

  const currentKanji = queue[index];
  const stageMeta = STAGE_METADATA[stage];
  const stagePool = KANJI_BY_STAGE[stage];

  const trial = useMemo(() => {
    if (!currentKanji) return null;
    return buildMode3Trial(currentKanji, stagePool);
  }, [currentKanji, stagePool]);

  const handleStrokeStatsChange = useCallback(
    (stats: { strokeCount: number; usedGhost: boolean }) => {
      setStrokeStats(stats);
    },
    []
  );

  const resetTrial = () => {
    setPhase('reading');
    setReadingIdx(0);
    setReadingWrongIds([]);
    setReadingFirstTryCount(0);
    setReadingTotalMistakes(0);
    setStrokeStats({ strokeCount: 0, usedGhost: false });
    setSynthesisWrongIdx([]);
    setEvaluation(null);
  };

  if (!currentKanji || !trial) return null;

  const activeReadingPrompt = trial.readingPrompts[readingIdx];

  const clearActiveFocus = () => {
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const handleSelectReading = (option: string) => {
    if (readingWrongIds.includes(option)) return;
    if (option === activeReadingPrompt.correctReading) {
      const wasFirstTry = readingWrongIds.length === 0;
      playSound(wasFirstTry ? 'perfect' : 'correct');
      const nextFirstTry = readingFirstTryCount + (wasFirstTry ? 1 : 0);
      setReadingFirstTryCount(nextFirstTry);
      setReadingWrongIds([]);
      clearActiveFocus();

      if (readingIdx + 1 < trial.readingPrompts.length) {
        setReadingIdx((prev) => prev + 1);
      } else {
        setPhase('stroke');
      }
    } else {
      playSound('wrong');
      setReadingWrongIds((prev) => [...prev, option]);
      setReadingTotalMistakes((prev) => prev + 1);
    }
  };

  const handleConfirmStrokes = () => {
    clearActiveFocus();
    setPhase('synthesis');
  };

  const handleSelectSynthesis = (choiceIdx: number, isCorrect: boolean) => {
    if (synthesisWrongIdx.includes(choiceIdx)) return;
    if (isCorrect) {
      const synthesisFirstTry = synthesisWrongIdx.length === 0;
      const strokeDelta = Math.abs(strokeStats.strokeCount - currentKanji.strokes);
      const evalResult = evaluateMode3Score({
        readingFirstTryCount,
        totalReadingPrompts: trial.readingPrompts.length,
        readingMistakes: readingTotalMistakes,
        strokeDelta,
        usedGhostGuide: strokeStats.usedGhost,
        synthesisCorrect: synthesisFirstTry,
      });

      clearActiveFocus();
      setEvaluation(evalResult);
      setPhase('result');
      playSound(evalResult.masteryEarned ? 'kiwamiSealUnlock' : 'roundLost');

      onRecordMastery({
        char: currentKanji.char,
        score: evalResult.score,
        masteryEarned: evalResult.masteryEarned,
      });

      setResults((prev) => [
        ...prev,
        {
          kanji: currentKanji,
          score: evalResult.score,
          maxScore: evalResult.maxScore,
          ratingLabel: evalResult.label,
          wrongAttempts: readingTotalMistakes + synthesisWrongIdx.length,
          hintsUsed: strokeStats.usedGhost ? 1 : 0,
          skipped: false,
          detailNote: evalResult.masteryEarned ? 'Kiwami Seal 「極」 Earned' : 'Score ≥85 required for Seal',
        },
      ]);
    } else {
      playSound('wrong');
      setSynthesisWrongIdx((prev) => [...prev, choiceIdx]);
    }
  };

  const handleNextKanji = () => {
    clearActiveFocus();
    if (index + 1 >= queue.length) {
      onFinishSession(results);
    } else {
      setIndex((prev) => prev + 1);
      resetTrial();
    }
  };

  const phases: Array<{ id: TrialPhase; label: string; shortLabel: string }> = [
    { id: 'reading', label: '1. Reading Shift', shortLabel: '1. Reading' },
    { id: 'stroke', label: '2. Stroke Craft', shortLabel: '2. Strokes' },
    { id: 'synthesis', label: '3. Zero-Aid Synthesis', shortLabel: '3. Synthesis' },
  ];

  const currentPhaseRank =
    phase === 'reading' ? 0 : phase === 'stroke' ? 1 : phase === 'synthesis' ? 2 : 3;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 animate-fade-up">
      {/* Top HUD */}
      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 sm:gap-4 mb-5">
        <button
          type="button"
          onClick={onExitToMenu}
          className="squircle-btn inline-flex items-center gap-2 px-3 sm:px-3.5 py-2 text-xs sm:text-sm text-[#c5cedf] hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          Main Menu
        </button>

        <div className="order-3 sm:order-2 w-full sm:w-auto min-w-0 flex items-center justify-center gap-2 sm:gap-3 text-xs sm:text-sm text-[#9aa5ba]">
          <span className="font-medium text-[#d9a441] truncate">{stageMeta.title}</span>
          <span aria-hidden="true" className="hidden sm:inline shrink-0">·</span>
          <span className="hidden sm:inline shrink-0">Mode 3: Kiwami Mastery</span>
          <span aria-hidden="true" className="shrink-0">·</span>
          <span className="font-mono tabular-nums text-white whitespace-nowrap shrink-0">
            Trial {index + 1} / {queue.length}
          </span>
        </div>

        <div className="order-2 sm:order-3 font-mono text-xs text-[#d9a441] whitespace-nowrap shrink-0">
          極・MASTER
        </div>
      </div>

      {/* 3-Phase Step Rail */}
      <div className="grid grid-cols-3 gap-2 sm:gap-2.5 mb-7">
        {phases.map((p, idx) => {
          const isActive = idx === currentPhaseRank;
          const isDone = idx < currentPhaseRank;
          return (
            <div
              key={p.id}
              className={`rounded-[14px] px-2.5 sm:px-3.5 py-2.5 border text-[11px] sm:text-xs font-medium flex items-center justify-between gap-1 transition-colors min-w-0 ${
                isActive
                  ? 'bg-[#d9a441]/14 border-[#d9a441]/50 text-[#f2cf7c]'
                  : isDone
                    ? 'bg-[#2ec486]/10 border-[#2ec486]/30 text-[#7cebb9]'
                    : 'bg-white/[0.03] border-white/[0.07] text-[#7c869b]'
              }`}
            >
              <span className="sm:hidden truncate">{p.shortLabel}</span>
              <span className="hidden sm:inline truncate">{p.label}</span>
              {isDone && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
            </div>
          );
        })}
      </div>

      {/* PHASE 1: READING SHIFT */}
      {phase === 'reading' && activeReadingPrompt && (
        <div className="squircle-panel p-6 sm:p-8 animate-fade-up">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="font-[var(--font-display)] text-xl font-semibold text-white">
                Pronunciation Shift ({readingIdx + 1} / {trial.readingPrompts.length})
              </h2>
              <p className="text-xs text-[#9aa5ba] mt-1">
                Identify the exact hiragana reading of 「{currentKanji.char}」 inside this Japanese sentence
              </p>
            </div>
            <div className="font-[var(--font-kanji)] text-4xl text-[#d9a441]" lang="ja">
              {currentKanji.char}
            </div>
          </div>

          <div className="p-5 sm:p-6 rounded-[20px] bg-[#0e1118] border border-white/[0.07] mb-6">
            <div className="text-2xl sm:text-3xl font-[var(--font-jp)] text-white leading-relaxed" lang="ja">
              {activeReadingPrompt.sentence.fullJapanese.split(currentKanji.char).map((part, pIdx, arr) => (
                <span key={pIdx}>
                  {part}
                  {pIdx < arr.length - 1 && (
                    <span className="mx-0.5 px-1.5 py-0.5 rounded-lg bg-[#d9a441]/20 border border-[#d9a441]/50 text-[#f5d280] font-[var(--font-kanji)]">
                      {currentKanji.char}
                    </span>
                  )}
                </span>
              ))}
            </div>
            <div className="text-xs text-[#8f99ad] mt-3">
              Context clue: {activeReadingPrompt.sentence.featuredWord} · &ldquo;
              {activeReadingPrompt.sentence.featuredWordEnglish}&rdquo;
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3" role="group" aria-label="Pronunciation choices">
            {activeReadingPrompt.options.map((opt) => {
              const isWrong = readingWrongIds.includes(opt);
              return (
                <button
                  key={`${phase}-${index}-${readingIdx}-${opt}`}
                  type="button"
                  disabled={isWrong}
                  onClick={() => handleSelectReading(opt)}
                  className={`squircle-btn min-h-[60px] px-4 py-3 border text-center flex flex-col items-center justify-center gap-0.5 cursor-pointer disabled:cursor-default ${
                    isWrong
                      ? 'bg-[#f06464]/10 border-[#f06464]/35 text-[#e49696] opacity-50'
                      : 'bg-[#171b24] hover:bg-[#202736] border-white/[0.09] hover:border-[#d9a441]/45 text-white'
                  }`}
                >
                  <span className="text-xl font-[var(--font-jp)] font-medium" lang="ja">
                    {opt}
                  </span>
                  <span className="text-xs font-mono text-[#8d98ad]">
                    {isWrong ? 'Incorrect' : kanaToRomaji(opt)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* PHASE 2: STROKE CRAFT */}
      {phase === 'stroke' && (
        <div className="squircle-panel p-6 sm:p-8 animate-fade-up">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-[var(--font-display)] text-xl font-semibold text-white flex items-center gap-2">
                <PenTool className="w-5 h-5 text-[#d9a441]" />
                Stroke Craft Calibration
              </h2>
              <p className="text-xs sm:text-sm text-[#9aa5ba] mt-1">
                Draw 「<span className="text-white font-[var(--font-jp)]">{currentKanji.char}</span>」 ({currentKanji.meaning}) in{' '}
                <span className="font-mono text-white">{currentKanji.strokes}</span> strokes. Toggle guide only if needed (-4 pts).
              </p>
            </div>
          </div>

          <div className="flex flex-col items-center">
            <StrokePracticePad
              kanjiChar={currentKanji.char}
              targetStrokes={currentKanji.strokes}
              initialShowGhost={false}
              onStrokeStatsChange={handleStrokeStatsChange}
            />

            <button
              type="button"
              onClick={handleConfirmStrokes}
              disabled={strokeStats.strokeCount === 0}
              className="squircle-btn mt-6 px-8 py-3.5 font-[var(--font-display)] font-semibold text-sm text-[#0c0e14] bg-gradient-to-r from-[#d9a441] to-[#ebc06a] hover:brightness-105 disabled:opacity-35 inline-flex items-center gap-2"
            >
              Lock Strokes &amp; Continue
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* PHASE 3: ZERO-AID SYNTHESIS */}
      {phase === 'synthesis' && (
        <div className="squircle-panel p-6 sm:p-8 animate-fade-up">
          <div className="flex items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="font-[var(--font-display)] text-xl font-semibold text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#d9a441]" />
                Zero-Aid Nuance Synthesis
              </h2>
              <p className="text-xs text-[#9aa5ba] mt-1">
                No romaji, no hints — verify the exact meaning of 「{currentKanji.char}」 in this full Japanese sentence
              </p>
            </div>
          </div>

          <div className="p-5 sm:p-6 rounded-[20px] bg-[#0e1118] border border-white/[0.07] mb-6">
            <div className="text-2xl sm:text-3xl font-[var(--font-jp)] text-white leading-relaxed" lang="ja">
              {trial.synthesisSentence.fullJapanese}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            {trial.synthesisChoices.map((choice, cIdx) => {
              const isWrong = synthesisWrongIdx.includes(cIdx);
              return (
                <button
                  key={`${phase}-${index}-${cIdx}-${choice.label}`}
                  type="button"
                  disabled={isWrong}
                  onClick={() => handleSelectSynthesis(cIdx, choice.isCorrect)}
                  className={`squircle-btn min-h-[54px] px-4 py-3 border text-left flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default ${
                    isWrong
                      ? 'bg-[#f06464]/10 border-[#f06464]/35 text-[#e49696] opacity-55'
                      : 'bg-[#171b24] hover:bg-[#202736] border-white/[0.09] hover:border-[#d9a441]/45 text-[#eef2f8]'
                  }`}
                >
                  <span className="text-sm sm:text-base font-medium">{choice.label}</span>
                  {isWrong && <XCircle className="w-4 h-4 text-[#f06464] shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* RESULT PHASE: KIWAMI SEAL */}
      {phase === 'result' && evaluation && (
        <div className="squircle-panel p-6 sm:p-8 animate-pop text-center">
          <div className="inline-flex flex-col items-center mb-5">
            <KanjiAuraFrame
              progress={progressMap[currentKanji.char]}
              size="md"
              interactiveBadge
              className={`min-w-[230px] min-h-[168px] px-6 pt-12 pb-5 rounded-[26px] flex flex-col items-center justify-center border-2 mb-3 ${
                evaluation.masteryEarned
                  ? 'bg-[#d9a441]/15 border-[#d9a441] text-[#f4cf7a] shadow-[0_0_36px_rgba(217,164,65,0.22)]'
                  : 'bg-white/[0.04] border-white/15 text-[#9aa5ba]'
              }`}
            >
              <LivingKanjiGlyph
                char={currentKanji.char}
                progress={progressMap[currentKanji.char]}
                className="font-[var(--font-kanji)] text-5xl leading-none"
              />
            </KanjiAuraFrame>
            <div className="flex items-center gap-2 text-lg font-[var(--font-display)] font-semibold text-white">
              {evaluation.masteryEarned && <Award className="w-5 h-5 text-[#d9a441]" />}
              <span>{evaluation.label}</span>
              <span aria-hidden="true" className="text-[#6d7688]">·</span>
              <span className="font-mono tabular-nums text-[#d9a441]">{evaluation.score} / 100</span>
            </div>
            <p className="text-sm text-[#9aa5ba] mt-1">
              {evaluation.masteryEarned
                ? `Kiwami Seal 「極」 permanently stamped for 「${currentKanji.char}」 (${currentKanji.meaning}).`
                : 'Score 85 or higher across all three phases to earn the Kiwami Seal.'}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 max-w-lg mx-auto mb-6">
            <div className="rounded-[16px] bg-[#11151e] border border-white/[0.06] p-3.5">
              <div className="text-xs text-[#8994a9]">Readings</div>
              <div className="font-mono tabular-nums text-lg font-semibold text-white mt-1">
                {evaluation.readingPoints} / 50
              </div>
            </div>
            <div className="rounded-[16px] bg-[#11151e] border border-white/[0.06] p-3.5">
              <div className="text-xs text-[#8994a9]">Stroke Craft</div>
              <div className="font-mono tabular-nums text-lg font-semibold text-white mt-1">
                {evaluation.strokePoints} / 20
              </div>
            </div>
            <div className="rounded-[16px] bg-[#11151e] border border-white/[0.06] p-3.5">
              <div className="text-xs text-[#8994a9]">Synthesis</div>
              <div className="font-mono tabular-nums text-lg font-semibold text-white mt-1">
                {evaluation.synthesisPoints} / 30
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleNextKanji}
            className="squircle-btn px-8 py-3.5 font-[var(--font-display)] font-semibold text-sm text-[#0c0e14] bg-gradient-to-r from-[#d9a441] to-[#ebc06a] hover:brightness-105 inline-flex items-center gap-2"
          >
            {index + 1 >= queue.length ? 'Complete Mastery Session' : 'Next Mastery Kanji'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
