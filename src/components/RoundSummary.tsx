import { useEffect } from 'react';
import { ArrowLeft, Award, Flame, RotateCcw, Sparkles, Zap } from 'lucide-react';
import { STAGE_METADATA } from '../data/kanjiCatalog';
import { evaluateKanjiAuras } from '../engine/auras';
import { getMasteryRank } from '../engine/masteryXp';
import { computeMode1SessionGrade } from '../engine/mode1SmartEngine';
import { playGradeSound } from '../engine/soundEngine';
import {
  isKanjiAcquainted,
  isKanjiMode3Eligible,
  SPECIALIZED_UNLOCK_THRESHOLD,
} from '../engine/scoring';
import { GameMode, KanjiProgress, RoundResultItem, StageNumber } from '../types/kanji';
import { KanjiAuraFrame, LivingKanjiGlyph } from './KanjiAuraFrame';

interface RoundSummaryProps {
  stage: StageNumber;
  mode: GameMode;
  results: RoundResultItem[];
  progressMap: Record<string, KanjiProgress>;
  totalXp: number;
  dailyStreak: number;
  strugglingCount?: number;
  onStartSpecialized?: () => void;
  onPlayAgain: () => void;
  onReturnToMenu: () => void;
  onInspectKanji: (char: string) => void;
}

const MODE_TITLES: Record<GameMode, string> = {
  mode1: 'Mode 1 · Meaning & Active Recall Forge',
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
  totalXp,
  dailyStreak,
  strugglingCount = 0,
  onStartSpecialized,
  onPlayAgain,
  onReturnToMenu,
  onInspectKanji,
}: RoundSummaryProps) {
  const stageMeta = STAGE_METADATA[stage];
  const isSpecialized = mode === 'specialized';
  const maxPerCard = isSpecialized ? 125 : 100;
  const totalPoints = results.reduce((sum, r) => sum + r.score, 0);
  const avgScore = results.length > 0 ? Math.round(totalPoints / results.length) : 0;
  const perfectCount = results.filter((r) => !r.lost && r.score >= (isSpecialized ? 100 : 95)).length;

  // Aggregate Mastery XP ledger
  const roundXpTotal = results.reduce((sum, r) => sum + (r.xpEarned ?? 0), 0);
  const recognitionXp = results.reduce((sum, r) => sum + (r.xpBreakdown?.recognitionXp ?? 0), 0);
  const noveltyAndMultiXp = results.reduce(
    (sum, r) => sum + (r.xpBreakdown?.noveltyXp ?? 0) + (r.xpBreakdown?.selectAllXp ?? 0),
    0
  );
  const forgeXp = results.reduce(
    (sum, r) => sum + (r.forgeXpEarned ?? r.xpBreakdown?.forgeXp ?? 0),
    0
  );
  const spacedAndStreakXp = results.reduce(
    (sum, r) => sum + (r.xpBreakdown?.spacedBonusXp ?? 0) + (r.xpBreakdown?.streakBonusXp ?? 0),
    0
  );
  const forgeEntriesTotal = results.reduce((sum, r) => sum + (r.forgeEntriesCount ?? 0), 0);

  const rankInfo = getMasteryRank(totalXp);
  const gradeReport = computeMode1SessionGrade(results);

  useEffect(() => {
    playGradeSound(gradeReport.grade);
  }, [gradeReport.grade]);

  const acquaintedNow = results.filter((r) => isKanjiAcquainted(progressMap[r.kanji.char])).length;
  const mode3ReadyNow = results.filter((r) => isKanjiMode3Eligible(progressMap[r.kanji.char])).length;
  const showSpecializedBanner =
    !isSpecialized && strugglingCount >= SPECIALIZED_UNLOCK_THRESHOLD && Boolean(onStartSpecialized);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10 animate-fade-up">
      <div className="squircle-panel p-6 sm:p-8">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-white/[0.08]">
          <div className="flex items-center gap-4">
            <div
              data-testid="session-grade-badge"
              className="w-16 h-16 rounded-[12px] border flex flex-col items-center justify-center shrink-0 shadow-lg"
              style={{
                borderColor: `${gradeReport.accentHex}70`,
                background: `radial-gradient(circle at 30% 25%, ${gradeReport.accentHex}28, rgba(8,10,16,0.92))`,
              }}
            >
              <span
                className="font-mono text-3xl font-black leading-none"
                style={{ color: gradeReport.accentHex }}
              >
                {gradeReport.grade}
              </span>
              <span className="text-[9px] font-mono uppercase tracking-wider text-[#a1a1aa] mt-0.5">
                Grade
              </span>
            </div>

            <div>
              <div className="text-xs text-[#9aa5ba] flex items-center gap-2 mb-1">
                <span>{isSpecialized ? 'Adaptive Rescue' : stageMeta.title}</span>
                <span aria-hidden="true">·</span>
                <span>{MODE_TITLES[mode]}</span>
              </div>
              <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl font-semibold text-white">
                {isSpecialized ? 'Specialized Lesson Complete' : gradeReport.gradeLabel}
              </h1>
              <div className="text-xs font-mono text-[#8d98ad] mt-1 flex flex-wrap items-center gap-2">
                <span>{gradeReport.avgMisses.toFixed(2)} avg misses/round</span>
                {gradeReport.lostCount > 0 && (
                  <span className="text-[#fb7185]">· {gradeReport.lostCount} lost</span>
                )}
                {gradeReport.speedBonusTotal > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-[#7dd3fc]">
                    · <Zap className="w-3 h-3" />+{gradeReport.speedBonusTotal} Speed pts
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onReturnToMenu}
              className="squircle-btn inline-flex items-center gap-2 px-4 py-2.5 text-sm text-[#cfd6e3] hover:text-white bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Stage Hub
            </button>
            {(!isSpecialized || strugglingCount > 0) && (
              <button
                type="button"
                onClick={onPlayAgain}
                data-start="true"
                className="squircle-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-[#d4473c] to-[#e05b46] hover:brightness-110 shadow-lg shadow-[#e05246]/20 whitespace-nowrap cursor-pointer"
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
            <div className="text-xs text-[#8994a9]">Mastery XP Earned</div>
            <div className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#f5d076] mt-1">
              +{roundXpTotal > 0 ? roundXpTotal : totalPoints}
            </div>
          </div>

          <div className="rounded-[18px] bg-[#11151e] border border-white/[0.06] p-4">
            <div className="text-xs text-[#8994a9]">Average Accuracy</div>
            <div className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-white mt-1">
              {avgScore}
              <span className="text-sm text-[#7f899e] font-normal"> / {maxPerCard}</span>
            </div>
          </div>

          <div className="rounded-[18px] bg-[#11151e] border border-white/[0.06] p-4">
            <div className="text-xs text-[#8994a9]">
              {isSpecialized ? 'Rapid Locks' : 'Flawless Cards'}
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

        {/* Mastery XP Ledger & Rank Progression */}
        <div
          data-testid="mastery-xp-ledger"
          className="mb-6 rounded-[20px] bg-[#11151f] border border-[#f5d076]/25 p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[11px] uppercase tracking-[0.14em] text-[#f5d076] font-semibold">
                Mastery Rank · {rankInfo.title} ({rankInfo.japaneseTitle})
              </div>
              <div className="text-xs text-[#98a3b8] mt-0.5 font-mono tabular-nums">
                {rankInfo.currentXp.toLocaleString()} / {rankInfo.nextRankXp.toLocaleString()} XP ·{' '}
                {Math.max(1, dailyStreak)}-day streak
              </div>
            </div>
            <div className="font-mono tabular-nums text-sm font-semibold text-white">
              {rankInfo.progressPct}%
            </div>
          </div>

          <div className="h-2 w-full rounded-full bg-white/[0.07] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.max(rankInfo.progressPct, rankInfo.currentXp > 0 ? 4 : 0)}%`,
                background: `linear-gradient(90deg, ${rankInfo.accentHex}, #f5d076)`,
              }}
            />
          </div>

          {mode === 'mode1' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-white/[0.06] text-xs">
              <div>
                <div className="text-[#8994a9]">Recognition</div>
                <div className="font-mono tabular-nums text-white font-semibold mt-0.5">
                  +{recognitionXp} XP
                </div>
              </div>
              <div>
                <div className="text-[#8994a9]">Novelty &amp; Select-All</div>
                <div className="font-mono tabular-nums text-[#68e6b0] font-semibold mt-0.5">
                  +{noveltyAndMultiXp} XP
                </div>
              </div>
              <div>
                <div className="text-[#8994a9]">Golden Forge ({forgeEntriesTotal})</div>
                <div className="font-mono tabular-nums text-[#f5d076] font-semibold mt-0.5">
                  +{forgeXp} XP
                </div>
              </div>
              <div>
                <div className="text-[#8994a9]">Spaced &amp; Streak</div>
                <div className="font-mono tabular-nums text-[#9ad8ff] font-semibold mt-0.5">
                  +{spacedAndStreakXp} XP
                </div>
              </div>
            </div>
          )}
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
              className="squircle-btn px-4 py-2 text-xs font-semibold text-[#0c0e14] bg-gradient-to-r from-[#f59e0b] to-[#fde047] hover:brightness-105 whitespace-nowrap shrink-0 cursor-pointer"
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

        {/* Per-Kanji Breakdown with Living Kanji Glyph Typography FX */}
        <div>
          <h2 className="font-[var(--font-display)] text-base font-medium text-[#dce3f0] mb-3">
            Round Breakdown (click any kanji to inspect living auras, lexicon words &amp; stroke pad)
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
                      <LivingKanjiGlyph
                        char={item.kanji.char}
                        progress={p}
                        className="font-[var(--font-kanji)] text-2xl leading-none"
                      />
                    </KanjiAuraFrame>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-medium text-white capitalize truncate">
                          {item.testedMeanings && item.testedMeanings.length > 0
                            ? item.testedMeanings.join(' / ')
                            : item.kanji.meaning}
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
                          `${item.ratingLabel}${
                            item.questionVariant === 'select-all' ? ' · Select-All' : ''
                          }${
                            (item.forgeEntriesCount ?? 0) > 0
                              ? ` · Forge ${item.forgeEntriesCount}×`
                              : ''
                          }`}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div
                      className={`font-mono tabular-nums text-sm font-semibold ${
                        (item.xpEarned ?? item.score) >= 60
                          ? 'text-[#f5d076]'
                          : item.score >= (isSpecialized ? 120 : 95)
                            ? 'text-[#68e6b0]'
                            : item.score >= 60
                              ? 'text-[#e5b355]'
                              : item.score === 0
                                ? 'text-[#8994a9]'
                                : 'text-[#f06464]'
                      }`}
                    >
                      {typeof item.xpEarned === 'number' ? `+${item.xpEarned} XP` : `+${item.score}`}
                    </div>
                    {typeof item.xpEarned === 'number' && (
                      <div className="font-mono text-[10px] text-[#7c869b] tabular-nums">
                        {item.score}/100
                      </div>
                    )}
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
