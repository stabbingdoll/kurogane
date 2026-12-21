import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Languages,
  Lightbulb,
  SkipForward,
  XCircle,
} from 'lucide-react';
import { KANJI_BY_STAGE, STAGE_METADATA } from '../data/kanjiCatalog';
import { buildMode25SentenceOptions, buildMode2KanjiOptions } from '../engine/scheduler';
import { evaluateMode2Score, ScoreEvaluation } from '../engine/scoring';
import {
  ContextSentence,
  KanjiEntry,
  KanjiProgress,
  RoundResultItem,
  StageNumber,
} from '../types/kanji';
import { JapaneseSentenceView } from './JapaneseSentenceView';
import { evaluateLiveKanjiAura2, loadAura2CardTuning } from '../engine/aura2Engine';
import { COGNITIVE_STATES } from '../engine/viterbiCognitiveEngine';
import { AuraEvolutionCard } from './ui/AuraEvolutionCard';

interface Mode2QueueItem {
  kanji: KanjiEntry;
  sentence: ContextSentence;
}

interface Mode2ArenaProps {
  stage: StageNumber;
  variant: 'mode2' | 'mode2_5';
  queue: Mode2QueueItem[];
  progressMap: Record<string, KanjiProgress>;
  onRecordAnswer: (params: {
    char: string;
    sentenceId: string;
    score: number;
    skipped: boolean;
    wrongAttempts: number;
    usedRomaji: boolean;
    usedHint: boolean;
  }) => void;
  onFinishSession: (results: RoundResultItem[]) => void;
  onExitToMenu: () => void;
}

export function Mode2Arena({
  stage,
  variant,
  queue,
  progressMap,
  onRecordAnswer,
  onFinishSession,
  onExitToMenu,
}: Mode2ArenaProps) {
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<RoundResultItem[]>([]);

  // Per-round state
  const [showRomaji, setShowRomaji] = useState(false);
  const [usedRomaji, setUsedRomaji] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [shakeId, setShakeId] = useState<string | null>(null);
  const [resolved, setResolved] = useState<{
    evaluation: ScoreEvaluation;
    skipped: boolean;
  } | null>(null);

  const currentItem = queue[index];
  const stageMeta = STAGE_METADATA[stage];
  const stagePool = KANJI_BY_STAGE[stage];

  const kanjiOptions = useMemo(() => {
    if (!currentItem || variant !== 'mode2') return [];
    return buildMode2KanjiOptions(
      currentItem.kanji,
      stagePool,
      stageMeta.mode2OptionCount,
      progressMap
    );
  }, [currentItem, variant, stagePool, stageMeta.mode2OptionCount, progressMap]);

  const sentenceOptions = useMemo(() => {
    if (!currentItem || variant !== 'mode2_5') return [];
    return buildMode25SentenceOptions(
      currentItem.kanji,
      currentItem.sentence,
      stagePool,
      stageMeta.mode25SentenceCount
    );
  }, [currentItem, variant, stagePool, stageMeta.mode25SentenceCount]);

  const totalPoints = results.reduce((sum, r) => sum + r.score, 0);

  const resetRound = () => {
    setShowRomaji(false);
    setUsedRomaji(false);
    setShowHint(false);
    setWrongIds([]);
    setShakeId(null);
    setResolved(null);
  };

  const toggleRomaji = () => {
    setShowRomaji((prev) => {
      const next = !prev;
      if (next && !resolved) setUsedRomaji(true);
      return next;
    });
  };

  const finalizeRound = (wrongCount: number, skipped: boolean) => {
    const evaluation = evaluateMode2Score({
      wrongAttempts: wrongCount,
      usedHint: showHint,
      usedRomaji,
      skipped,
    });
    setResolved({ evaluation, skipped });

    onRecordAnswer({
      char: currentItem.kanji.char,
      sentenceId: currentItem.sentence.id,
      score: evaluation.score,
      skipped,
      wrongAttempts: wrongCount,
      usedRomaji,
      usedHint: showHint,
    });

    setResults((prev) => [
      ...prev,
      {
        kanji: currentItem.kanji,
        score: evaluation.score,
        maxScore: evaluation.maxScore,
        ratingLabel: evaluation.label,
        wrongAttempts: wrongCount,
        hintsUsed: showHint ? 1 : 0,
        skipped,
        detailNote: `${currentItem.sentence.featuredWord} · ${currentItem.sentence.featuredWordEnglish}`,
      },
    ]);
  };

  const handlePickKanji = (picked: KanjiEntry) => {
    if (resolved || wrongIds.includes(picked.char)) return;
    if (picked.char === currentItem.kanji.char) {
      finalizeRound(wrongIds.length, false);
    } else {
      const nextWrong = [...wrongIds, picked.char];
      setWrongIds(nextWrong);
      setShakeId(picked.char);
      window.setTimeout(() => setShakeId(null), 320);
      if (!showHint) setShowHint(true);
    }
  };

  const handlePickSentence = (picked: ContextSentence) => {
    if (resolved || wrongIds.includes(picked.id)) return;
    if (picked.id === currentItem.sentence.id) {
      finalizeRound(wrongIds.length, false);
    } else {
      const nextWrong = [...wrongIds, picked.id];
      setWrongIds(nextWrong);
      setShakeId(picked.id);
      window.setTimeout(() => setShakeId(null), 320);
      if (!showHint) setShowHint(true);
    }
  };

  const handleSkip = () => {
    if (resolved) return;
    finalizeRound(wrongIds.length, true);
  };

  const handleNext = () => {
    if (index + 1 >= queue.length) {
      onFinishSession(results);
    } else {
      setIndex((prev) => prev + 1);
      resetRound();
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (resolved && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        handleNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!currentItem) return null;

  const progressPct = ((index + (resolved ? 1 : 0)) / queue.length) * 100;
  const modeLabel = variant === 'mode2' ? 'Mode 2: Fill Sentence' : 'Mode 2.5: Match Sentence';

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 animate-fade-up">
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
          <span>{modeLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-white">
            {index + 1} / {queue.length}
          </span>
        </div>

        <div className="text-right font-mono tabular-nums text-sm text-[#d9a441] whitespace-nowrap shrink-0">
          {totalPoints} pts
        </div>
      </div>

      {/* Slim Progress Rail */}
      <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden mb-7">
        <div
          className="h-full rounded-full transition-all duration-300 ease-out"
          style={{
            width: `${progressPct}%`,
            background: `linear-gradient(90deg, ${stageMeta.accentHex}, #d9a441)`,
          }}
        />
      </div>

      {/* MODE 2: Sentence Presenter + 6-10 Kanji Tiles */}
      {variant === 'mode2' ? (
        <div className="space-y-6">
          <div className="squircle-panel p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div className="text-xs text-[#9aa5ba]">
                Complete the Japanese sentence by selecting the missing acquainted Kanji
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleRomaji}
                  aria-pressed={showRomaji}
                  className={`squircle-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium border whitespace-nowrap ${
                    showRomaji
                      ? 'bg-[#7e9bc8]/20 border-[#7e9bc8]/50 text-[#c9defa]'
                      : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/10 text-[#cfd6e3]'
                  }`}
                >
                  <Languages className="w-3.5 h-3.5" />
                  {showRomaji ? 'Romaji On' : 'Romaji'}
                </button>

                {!resolved && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowHint(true)}
                      disabled={showHint}
                      className="squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#d9a441] bg-[#d9a441]/10 hover:bg-[#d9a441]/18 disabled:opacity-35 border border-[#d9a441]/25 whitespace-nowrap"
                    >
                      <Lightbulb className="w-3.5 h-3.5" />
                      Hint ({showHint ? 1 : 0}/1)
                    </button>
                    <button
                      type="button"
                      onClick={handleSkip}
                      className="squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#a6b0c4] hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] whitespace-nowrap"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                      Skip
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="py-5 px-4 sm:px-6 rounded-[20px] bg-[#0e1118]/90 border border-white/[0.06]">
              <JapaneseSentenceView
                sentence={currentItem.sentence}
                showRomaji={showRomaji}
                revealedChar={resolved ? currentItem.kanji.char : null}
                size="lg"
              />
            </div>

            {showHint && !resolved && (
              <div className="mt-4 px-4 py-3 rounded-[16px] bg-[#d9a441]/[0.08] border border-[#d9a441]/25 text-sm text-[#ecd29b] flex items-start gap-2.5 animate-fade-up">
                <Lightbulb className="w-4 h-4 shrink-0 mt-0.5 text-[#d9a441]" />
                <span>{currentItem.sentence.hint}</span>
              </div>
            )}
          </div>

          {/* 6-10 Kanji Choice Grid */}
          <div className="squircle-panel p-5 sm:p-6">
            <div className="text-xs text-[#9aa5ba] mb-4">
              Choose the fitting Kanji ({kanjiOptions.length} options)
            </div>
            <div
              className={`grid gap-3 ${
                kanjiOptions.length <= 6
                  ? 'grid-cols-3'
                  : kanjiOptions.length <= 8
                    ? 'grid-cols-2 sm:grid-cols-4'
                    : 'grid-cols-2 sm:grid-cols-5'
              }`}
              role="group"
              aria-label="Kanji choices"
            >
              {kanjiOptions.map((opt) => {
                const isWrong = wrongIds.includes(opt.char);
                const isTarget = opt.char === currentItem.kanji.char;
                const isSolvedTarget = Boolean(resolved) && isTarget;
                const isShaking = shakeId === opt.char;

                let cls =
                  'bg-[#171b24] hover:bg-[#202736] border-white/[0.09] hover:border-white/25 text-white';
                if (isSolvedTarget) {
                  cls = 'bg-[#2ec486]/18 border-[#2ec486]/60 text-[#8ff2c6]';
                } else if (isWrong) {
                  cls = 'bg-[#f06464]/10 border-[#f06464]/35 text-[#e49696] opacity-45';
                } else if (resolved) {
                  cls = 'bg-[#12161f] border-white/[0.04] text-[#6d7688] opacity-45';
                }

                return (
                  <button
                    key={opt.char}
                    type="button"
                    disabled={Boolean(resolved) || isWrong}
                    onClick={() => handlePickKanji(opt)}
                    aria-label={`Select Kanji ${opt.char}`}
                    className={`squircle-btn h-20 sm:h-24 border flex flex-col items-center justify-center gap-1 cursor-pointer disabled:cursor-default ${cls} ${
                      isShaking ? 'animate-shake' : ''
                    }`}
                  >
                    <span className="font-[var(--font-kanji)] text-3xl sm:text-4xl leading-none" lang="ja">
                      {opt.char}
                    </span>
                    {resolved && isTarget && (
                      <span className="text-[11px] font-medium text-[#68e6b0]">{opt.meaning}</span>
                    )}
                    {isWrong && (
                      <span className="text-[10px] text-[#f06464]">Wrong</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* MODE 2.5: Live Aura 2.0 Kanji Presenter + 5-6 Japanese Sentences */
        (() => {
          const aura2 = evaluateLiveKanjiAura2(
            currentItem.kanji.char,
            progressMap[currentItem.kanji.char]
          );
          const vState = COGNITIVE_STATES[aura2.viterbi.currentState];
          return (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-4 squircle-panel bg-[#060609]/95 border border-white/[0.10] p-6 sm:p-7 flex flex-col items-center text-center">
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[10px] font-mono font-semibold mb-2"
                  style={{
                    borderColor: `${vState.accentHex}55`,
                    backgroundColor: `${vState.accentHex}16`,
                    color: vState.accentHex,
                  }}
                >
                  {vState.code} · {vState.name}
                </span>
                <div className="text-xs text-[#8f99ad] mb-3">Match this Kanji to its sentence</div>
                <div data-testid="mode25-kanji" className="my-1 select-none" lang="ja">
                  <AuraEvolutionCard
                    char={currentItem.kanji.char}
                    meaning={resolved ? currentItem.kanji.meaning : ''}
                    tiers={aura2.tiers}
                    tuning={loadAura2CardTuning()}
                    width={196}
                    height={244}
                  />
                </div>
                <div className="text-xs text-[#8f99ad] font-mono tabular-nums mt-3">
                  {currentItem.kanji.strokes} strokes · {currentItem.kanji.category}
                </div>

                <div className="mt-5 pt-4 border-t border-white/[0.07] w-full flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={toggleRomaji}
                    aria-pressed={showRomaji}
                    className={`squircle-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border whitespace-nowrap ${
                      showRomaji
                        ? 'bg-[#7e9bc8]/20 border-[#7e9bc8]/50 text-[#c9defa]'
                        : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/10 text-[#cfd6e3]'
                    }`}
                  >
                    <Languages className="w-3.5 h-3.5" />
                    {showRomaji ? 'Romaji On' : 'Romaji'}
                  </button>

                  {!resolved && (
                    <>
                      <button
                        type="button"
                        onClick={() => setShowHint(true)}
                        disabled={showHint}
                        className="squircle-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs text-[#d9a441] bg-[#d9a441]/10 hover:bg-[#d9a441]/18 disabled:opacity-35 border border-[#d9a441]/25 whitespace-nowrap"
                      >
                        <Lightbulb className="w-3.5 h-3.5" />
                        Hint ({showHint ? 1 : 0}/1)
                      </button>
                      <button
                        type="button"
                        onClick={handleSkip}
                        className="squircle-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs text-[#a6b0c4] hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] whitespace-nowrap"
                      >
                        <SkipForward className="w-3.5 h-3.5" />
                        Skip
                      </button>
                    </>
                  )}
                </div>

                {showHint && !resolved && (
                  <div className="mt-4 w-full text-left px-3.5 py-2.5 rounded-[14px] bg-[#d9a441]/[0.08] border border-[#d9a441]/25 text-xs text-[#ecd29b] leading-relaxed animate-fade-up">
                    {currentItem.sentence.hint}
                  </div>
                )}
              </div>

              <div className="lg:col-span-8 squircle-panel p-5 sm:p-6">
            <h2 className="font-[var(--font-display)] text-base font-medium text-[#e8ecf2] mb-4">
              Which Japanese sentence fits 「{currentItem.kanji.char}」?
            </h2>

            <div className="space-y-3" role="group" aria-label="Sentence choices">
              {sentenceOptions.map((sOpt) => {
                const isWrong = wrongIds.includes(sOpt.id);
                const isTarget = sOpt.id === currentItem.sentence.id;
                const isSolvedTarget = Boolean(resolved) && isTarget;
                const isShaking = shakeId === sOpt.id;

                let cls =
                  'bg-[#161a24] hover:bg-[#1e2432] border-white/[0.08] hover:border-white/22';
                if (isSolvedTarget) {
                  cls = 'bg-[#2ec486]/14 border-[#2ec486]/55';
                } else if (isWrong) {
                  cls = 'bg-[#f06464]/10 border-[#f06464]/35 opacity-55';
                } else if (resolved) {
                  cls = 'bg-[#12161f] border-white/[0.04] opacity-50';
                }

                return (
                  <button
                    key={sOpt.id}
                    type="button"
                    disabled={Boolean(resolved) || isWrong}
                    onClick={() => handlePickSentence(sOpt)}
                    className={`squircle-btn w-full p-4 border text-left flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default ${cls} ${
                      isShaking ? 'animate-shake' : ''
                    }`}
                  >
                    <JapaneseSentenceView
                      sentence={sOpt}
                      showRomaji={showRomaji}
                      revealedChar={isSolvedTarget ? currentItem.kanji.char : null}
                      size="sm"
                    />
                    {isSolvedTarget && (
                      <CheckCircle2 className="w-5 h-5 text-[#68e6b0] shrink-0" />
                    )}
                    {isWrong && (
                      <XCircle className="w-5 h-5 text-[#f06464] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
            </div>
          );
        })()
      )}

      {/* Completion Showcase: Completed Sentence + Full Hiragana + Full Romaji + English Translation */}
      {resolved && (
        <div className="mt-6 squircle-panel p-6 sm:p-7 animate-pop">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/[0.07]">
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

            <div className="text-xs text-[#9aa5ba]">
              Featured expression:{' '}
              <span className="text-white font-[var(--font-jp)] font-medium">
                {currentItem.sentence.featuredWord}
              </span>{' '}
              ({currentItem.sentence.featuredWordEnglish})
            </div>
          </div>

          <div className="py-5 space-y-3.5">
            <div>
              <div className="text-xs text-[#8994a9] mb-1">Complete Japanese Sentence</div>
              <div className="text-xl sm:text-2xl font-[var(--font-jp)] text-white leading-relaxed" lang="ja">
                {currentItem.sentence.fullJapanese}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="rounded-[16px] bg-[#11151e] border border-white/[0.06] p-3.5">
                <div className="text-xs text-[#8994a9] mb-1">Full Hiragana</div>
                <div className="text-sm sm:text-base font-[var(--font-jp)] text-[#dce4f2] leading-relaxed" lang="ja">
                  {currentItem.sentence.fullHiragana}
                </div>
              </div>
              <div className="rounded-[16px] bg-[#11151e] border border-white/[0.06] p-3.5">
                <div className="text-xs text-[#8994a9] mb-1">Full Romaji</div>
                <div className="text-sm font-mono text-[#9bb0d4] leading-relaxed">
                  {currentItem.sentence.fullRomaji}
                </div>
              </div>
            </div>

            <div className="rounded-[16px] bg-[#141925] border border-white/[0.07] px-4 py-3">
              <div className="text-xs text-[#8994a9] mb-0.5">English Translation</div>
              <div className="text-sm sm:text-base text-[#f0f4fa]">
                {currentItem.sentence.english}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleNext}
            className="squircle-btn w-full py-3.5 px-5 font-[var(--font-display)] font-semibold text-sm text-white bg-gradient-to-r from-[#d4473c] to-[#e05b46] hover:brightness-110 flex items-center justify-center gap-2 shadow-lg shadow-[#e05246]/20"
          >
            {index + 1 >= queue.length ? 'Finish Round & View Summary' : 'Next Sentence'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
