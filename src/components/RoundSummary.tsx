import { ArrowLeft, Award, Flame, RotateCcw, Sparkles } from 'lucide-react';
import { STAGE_METADATA } from '../data/kanjiCatalog';
import { evaluateKanjiAuras } from '../engine/auras';
import {
  isKanjiAcquainted,
  isKanjiMode3Eligible,
  SPECIALIZED_UNLOCK_THRESHOLD,
} from '../engine/scoring';
import { GameMode, KanjiProgress, RoundResultItem, StageNumber } from '../types/kanji';
import { KanjiAuraFrame } from './KanjiAuraFrame';

interface RoundSummaryProps {
  stage: StageNumber;
  mode: GameMode;
  results: RoundResultItem[];
  progressMap: Record<string, KanjiProgress>;
  strugglingCount?: number;
  onStartSpecialized?: () => void;
  onPlayAgain: () => void;
  onReturnToMenu: () => void;
  onInspectKanji: (char: string) => void;
}

const MODE_TITLES: Record<GameMode, string> = {
  mode1: 'Mode 1 · Meaning Recognition',
  mode2: 'Mode 2 · Sentence Fill 「　」',
  mode2_5: 'Mode 2.5 · Match Kanji to Sentence',
  mode3: 'Mode 3 · Kiwami Mastery Trial',
  specialized: 'Specialized Lesson · Visual Sprint',
};

export function RoundSummary({
  stage,
  mode,
  results,
  progressMap,
  strugglingCount = 0,
  onStartSpecialized,
  onPlayAgain,
  onReturnToMenu,
  onInspectKanji,
}: RoundSummaryProps) {
  const stageMeta = STAGE_METADATA[stage];
  const isSpecialized = mode === 'specialized';
  const maxPerCard = isSpecialized ? 160 : 100;
  const totalPoints = results.reduce((sum, r) => sum + r.score, 0);
  const avgScore = results.length > 0 ? Math.round(totalPoints / results.length) : 0;
  const perfectCount = results.filter((r) => r.score >= (isSpecialized ? 120 : 95)).length;

  const acquaintedNow = results.filter((r) => isKanjiAcquainted(progressMap[r.kanji.char])).length;
  const mode3ReadyNow = results.filter((r) => isKanjiMode3Eligible(progressMap[r.kanji.char])).length;
  const showSpecializedBanner =
    !isSpecialized && strugglingCount >= SPECIALIZED_UNLOCK_THRESHOLD && Boolean(onStartSpecialized);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10 animate-fade-up">
      <div className="squircle-panel p-6 sm:p-8">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-white/[0.08]">
          <div>
            <div className="text-xs text-[#9aa5ba] flex items-center gap-2 mb-1.5">
              <span>{isSpecialized ? 'Adaptive Rescue' : stageMeta.title}</span>
              <span aria-hidden="true">·</span>
              <span>{MODE_TITLES[mode]}</span>
            </div>
            <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl font-semibold text-white">
              {isSpecialized ? 'Specialized Lesson Complete' : 'Session Complete'}
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onReturnToMenu}
              className="squircle-btn inline-flex items-center gap-2 px-4 py-2.5 text-sm text-[#cfd6e3] hover:text-white bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" />
              Stage Hub
            </button>
            {(!isSpecialized || strugglingCount > 0) && (
              <button
                type="button"
                onClick={onPlayAgain}
                data-start="true"
                className="squircle-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-[#d4473c] to-[#e05b46] hover:brightness-110 shadow-lg shadow-[#e05246]/20 whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                {isSpecialized ? 'Next Rescue Batch' : 'Play Again'}
              </button>
            )}
          </div>
        </div>

        {/* Key Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 py-6">
          <div className="rounded-[18px] bg-[#11151e] border border-white/[0.06] p-4">
            <div className="text-xs text-[#8994a9]">Average Score</div>
            <div className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-white mt-1">
              {avgScore}
              <span className="text-sm text-[#7f899e] font-normal"> / {maxPerCard}</span>
            </div>
          </div>

          <div className="rounded-[18px] bg-[#11151e] border border-white/[0.06] p-4">
            <div className="text-xs text-[#8994a9]">Total Points</div>
            <div className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#d9a441] mt-1">
              {totalPoints}
            </div>
          </div>

          <div className="rounded-[18px] bg-[#11151e] border border-white/[0.06] p-4">
            <div className="text-xs text-[#8994a9]">
              {isSpecialized ? 'Rapid Locks' : 'Flawless Rounds'}
            </div>
            <div className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#68e6b0] mt-1">
              {perfectCount}
              <span className="text-sm text-[#7f899e] font-normal"> / {results.length}</span>
            </div>
          </div>

          <div className="rounded-[18px] bg-[#11151e] border border-white/[0.06] p-4">
            <div className="text-xs text-[#8994a9]">Acquainted in Set</div>
            <div className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#9bb0d4] mt-1">
              {acquaintedNow}
              <span className="text-sm text-[#7f899e] font-normal"> / {results.length}</span>
            </div>
          </div>
        </div>

        {/* Specialized Lesson Unlocked Callout */}
        {showSpecializedBanner && (
          <div className="mb-5 rounded-[18px] bg-gradient-to-r from-[#f97316]/14 via-[#eab308]/10 to-transparent border border-[#f59e0b]/40 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-sm text-[#fde68a]">
              <Flame className="w-4 h-4 shrink-0 text-[#fb923c]" />
              <span>
                Specialized Lesson unlocked: {strugglingCount} tricky kanji are ready for visual correlation &amp; a timed 10-kanji sentence sprint.
              </span>
            </div>
            <button
              type="button"
              onClick={onStartSpecialized}
              className="squircle-btn px-4 py-2 text-xs font-semibold text-[#0c0e14] bg-gradient-to-r from-[#f59e0b] to-[#fde047] hover:brightness-105 whitespace-nowrap shrink-0"
            >
              Launch Specialized Lesson
            </button>
          </div>
        )}

        {mode3ReadyNow > 0 && mode !== 'mode3' && (
          <div className="mb-6 rounded-[18px] bg-[#d9a441]/[0.09] border border-[#d9a441]/30 px-4 py-3.5 flex items-center gap-3 text-sm text-[#f2d085]">
            <Sparkles className="w-4 h-4 shrink-0 text-[#d9a441]" />
            <span>
              {mode3ReadyNow} kanji from this round now meet the high-score threshold for Mode 3 Kiwami Mastery!
            </span>
          </div>
        )}

        {/* Per-Kanji Breakdown */}
        <div>
          <h2 className="font-[var(--font-display)] text-base font-medium text-[#dce3f0] mb-3">
            Round Breakdown (click any kanji to inspect evolution auras &amp; practice strokes)
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {results.map((item, idx) => {
              const p = progressMap[item.kanji.char];
              const auraProfile = evaluateKanjiAuras(p);
              const isMastered = p?.mastered;
              return (
                <button
                  key={`${item.kanji.char}_${idx}`}
                  type="button"
                  onClick={() => onInspectKanji(item.kanji.char)}
                  className="squircle-card squircle-card-interactive p-3.5 text-left flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <KanjiAuraFrame
                      progress={p}
                      size="sm"
                      showBadge={false}
                      className="w-12 h-12 rounded-[14px] bg-[#0e1118] border border-white/[0.08] flex items-center justify-center shrink-0"
                    >
                      <span className="font-[var(--font-kanji)] text-2xl text-white leading-none" lang="ja">
                        {item.kanji.char}
                      </span>
                    </KanjiAuraFrame>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-medium text-white capitalize truncate">
                          {item.kanji.meaning}
                        </span>
                        {isMastered && <Award className="w-3.5 h-3.5 text-[#d9a441] shrink-0" />}
                        {auraProfile.isEvolved && (
                          <span
                            className="text-[11px] font-mono truncate"
                            style={{
                              color:
                                auraProfile.fusion?.primaryHex ??
                                auraProfile.primaryAura?.secondaryHex ??
                                '#9ad8ff',
                            }}
                          >
                            {auraProfile.badgeSymbol} {auraProfile.badgeTitle}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#8d98ad] truncate">
                        {item.detailNote ??
                          `${item.ratingLabel} · ${item.kanji.strokes} strokes${
                            item.hintsUsed > 0 ? ` · ${item.hintsUsed} hint` : ''
                          }`}
                      </div>
                    </div>
                  </div>

                  <div
                    className={`font-mono tabular-nums text-sm font-semibold shrink-0 ${
                      item.score >= (isSpecialized ? 120 : 95)
                        ? 'text-[#68e6b0]'
                        : item.score >= 60
                          ? 'text-[#e5b355]'
                          : item.score === 0
                            ? 'text-[#8994a9]'
                            : 'text-[#f06464]'
                    }`}
                  >
                    +{item.score}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
