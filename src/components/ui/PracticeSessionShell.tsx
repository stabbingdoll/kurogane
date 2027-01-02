import React from 'react';
import { ArrowLeft, Flame, Globe2, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { LumenCounter, LumenIcon } from './LumenIcon';

export interface PracticeSessionHeaderProps {
  title: string;
  jpTitle: string;
  accentHex?: string;
  lumenBalance?: number;
  onBack: () => void;
  backLabel?: string;
  /** Optional active-round progress indicators */
  roundIndex?: number;
  roundTotal?: number;
  score?: number;
  streak?: number;
  /** Default-ON contextual English support toggle (withheld only in explicit JP-only challenges) */
  showEnglish?: boolean;
  onToggleEnglish?: () => void;
  englishLockedNotice?: string;
  rightSlot?: React.ReactNode;
}

export function PracticeSessionHeader({
  title,
  jpTitle,
  accentHex = '#38bdf8',
  lumenBalance,
  onBack,
  backLabel = 'Hub',
  roundIndex,
  roundTotal,
  score,
  streak,
  showEnglish,
  onToggleEnglish,
  englishLockedNotice,
  rightSlot,
}: PracticeSessionHeaderProps) {
  const hasProgress = typeof roundIndex === 'number' && typeof roundTotal === 'number' && roundTotal > 0;
  const pct = hasProgress ? Math.min(100, Math.round(((roundIndex + 1) / roundTotal) * 100)) : 0;

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#050506]/92 backdrop-blur-md">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            data-testid="practice-back-btn"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[9px] border border-white/[0.10] bg-white/[0.04] hover:bg-white/[0.09] text-xs font-medium text-[#b4bfd2] hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{backLabel}</span>
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="inline-block w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: accentHex, boxShadow: `0 0 10px ${accentHex}` }}
              />
              <h1 className="text-sm sm:text-base font-bold text-white truncate">{title}</h1>
              <span
                className="hidden sm:inline text-xs font-[var(--font-jp)] text-[#8f99ad]"
                lang="ja"
              >
                {jpTitle}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasProgress && (
            <span
              data-testid="practice-round-counter"
              className="px-2.5 py-1 rounded-full border border-white/[0.10] bg-white/[0.03] font-mono text-[11px] text-[#dce3f0]"
            >
              Round {Math.min(roundIndex + 1, roundTotal)} / {roundTotal}
            </span>
          )}

          {typeof score === 'number' && (
            <span
              data-testid="practice-score-pill"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-white/[0.10] bg-white/[0.03] font-mono text-[11px] text-[#fef08a]"
            >
              <Trophy className="w-3 h-3 text-[#f5d076]" />
              {score} pts
            </span>
          )}

          {typeof streak === 'number' && streak > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-amber-400/35 bg-amber-500/12 font-mono text-[11px] text-amber-200">
              <Flame className="w-3 h-3 text-amber-300" />
              {streak}x
            </span>
          )}

          {typeof showEnglish === 'boolean' && onToggleEnglish && (
            <button
              type="button"
              data-testid="practice-en-toggle"
              aria-pressed={showEnglish}
              disabled={Boolean(englishLockedNotice)}
              title={englishLockedNotice || 'Toggle default contextual English translation & explanations'}
              onClick={onToggleEnglish}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-mono text-[10.5px] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-default ${
                englishLockedNotice
                  ? 'border-amber-400/40 bg-amber-500/12 text-amber-200'
                  : showEnglish
                    ? 'border-[#38bdf8]/45 bg-[#38bdf8]/14 text-[#bae6fd]'
                    : 'border-white/[0.12] bg-white/[0.04] text-[#9aa5ba] hover:text-white'
              }`}
            >
              <Globe2 className="w-3 h-3" />
              <span>{englishLockedNotice ? 'JP-Only Round' : showEnglish ? 'EN Support: ON' : 'JP-Only: ON'}</span>
            </button>
          )}

          {typeof lumenBalance === 'number' && (
            <div
              data-testid="practice-lumen-wallet"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[#38bdf8]/30 bg-[#0b1220]/90"
              title="Session Lumen Balance (resets each session)"
            >
              <LumenIcon variant="balance" sealTier={5} size={18} balanceAnchorId="hud" />
              <LumenCounter value={lumenBalance} className="font-mono text-xs font-bold text-white" />
            </div>
          )}

          {rightSlot}
        </div>
      </div>

      {hasProgress && (
        <div className="h-[3px] w-full bg-white/[0.06] overflow-hidden">
          <div
            className="h-full transition-all duration-300"
            style={{
              width: `${pct}%`,
              background: `linear-gradient(90deg, ${accentHex}, #e0f2fe)`,
            }}
          />
        </div>
      )}
    </header>
  );
}

export interface PracticeEndReportItem {
  id: string;
  promptJp: string;
  answerJp: string;
  english: string;
  outcome: 'clean' | 'assisted' | 'recovered' | 'practice' | 'missed';
  note?: string;
}

export interface PracticeEndReportProps {
  title: string;
  subtitle: string;
  accentHex?: string;
  totalRounds: number;
  cleanCount: number;
  recoveredCount: number;
  practiceCount?: number;
  missedCount: number;
  totalScore: number;
  lumenEarned: number;
  lumenSpent: number;
  airiSummaryJp: string;
  airiSummaryEn: string;
  items: PracticeEndReportItem[];
  onPlayAgain: () => void;
  onPracticeMissed?: () => void;
  onReturnHub: () => void;
  extraAction?: React.ReactNode;
}

export function PracticeEndReport({
  title,
  subtitle,
  accentHex = '#38bdf8',
  totalRounds,
  cleanCount,
  recoveredCount,
  practiceCount,
  missedCount,
  totalScore,
  lumenEarned,
  lumenSpent,
  airiSummaryJp,
  airiSummaryEn,
  items,
  onPlayAgain,
  onPracticeMissed,
  onReturnHub,
  extraAction,
}: PracticeEndReportProps) {
  const resolvedPracticeCount =
    typeof practiceCount === 'number'
      ? practiceCount
      : items.filter((item) => item.outcome === 'practice').length;
  const accuracyPct =
    totalRounds > 0
      ? Math.round(((cleanCount + recoveredCount + resolvedPracticeCount) / totalRounds) * 100)
      : 0;
  const cleanPct = totalRounds > 0 ? Math.round((cleanCount / totalRounds) * 100) : 0;

  return (
    <div
      data-testid="practice-end-report"
      className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6 animate-fade-up"
    >
      <div className="rounded-[20px] border border-white/[0.10] bg-[#0a0c12]/95 p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider border"
              style={{
                color: accentHex,
                borderColor: `${accentHex}55`,
                backgroundColor: `${accentHex}16`,
              }}
            >
              <Sparkles className="w-3 h-3" />
              Session Complete
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">{title}</h2>
            <p className="text-sm text-[#9aa5ba]">{subtitle}</p>
          </div>
          <div className="text-right">
            <div className="font-mono text-3xl font-bold text-white">{totalScore}</div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#7c869b]">
              Session Points
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-[12px] border border-white/[0.08] bg-white/[0.025] p-3.5">
            <div className="text-[10px] font-mono uppercase text-[#7c869b]">Accuracy</div>
            <div className="mt-1 text-xl font-bold text-white">{accuracyPct}%</div>
            <div className="text-[11px] text-[#9aa5ba]">
              {cleanCount} clean ({cleanPct}%)
            </div>
          </div>
          <div className="rounded-[12px] border border-white/[0.08] bg-white/[0.025] p-3.5">
            <div className="text-[10px] font-mono uppercase text-[#7c869b]">Recovered</div>
            <div
              data-testid="practice-report-recovered-count"
              className="mt-1 text-xl font-bold text-amber-300"
            >
              {recoveredCount}
            </div>
            <div className="text-[11px] text-[#9aa5ba]">
              {resolvedPracticeCount > 0 ? (
                <span data-testid="practice-report-practice-count">
                  {resolvedPracticeCount} practice repeat · {missedCount} missed
                </span>
              ) : (
                `${missedCount} missed`
              )}
            </div>
          </div>
          <div className="rounded-[12px] border border-white/[0.08] bg-white/[0.025] p-3.5">
            <div className="text-[10px] font-mono uppercase text-[#7c869b]">Lumen Earned</div>
            <div className="mt-1 flex items-center gap-1.5 text-xl font-bold text-emerald-300">
              <span>+{lumenEarned}</span>
              <LumenIcon variant="reward" sealTier={3} size={18} />
            </div>
            <div className="text-[11px] text-[#9aa5ba]">Spent: {lumenSpent}</div>
          </div>
          <div className="rounded-[12px] border border-white/[0.08] bg-white/[0.025] p-3.5">
            <div className="text-[10px] font-mono uppercase text-[#7c869b]">Rounds Logged</div>
            <div className="mt-1 text-xl font-bold text-[#7dd3fc]">{totalRounds}</div>
            <div className="text-[11px] text-[#9aa5ba]">Saved to Learning Ledger</div>
          </div>
        </div>

        {/* AI.RI Post-Session Summary */}
        <div className="rounded-[14px] border border-[#38bdf8]/28 bg-[#0c1424]/75 p-4 space-y-1.5">
          <div className="text-[10px] font-mono uppercase tracking-wider text-[#7dd3fc]">
            AI.RI Debrief
          </div>
          <p className="text-sm font-[var(--font-jp)] text-white" lang="ja">
            {airiSummaryJp}
          </p>
          <p className="text-xs leading-relaxed text-[#cbd5e1]">{airiSummaryEn}</p>
        </div>

        {/* Itemized Review */}
        {items.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-xs font-mono uppercase tracking-wider text-[#8f99ad]">
              Round-by-Round Breakdown ({items.length})
            </h3>
            <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="rounded-[11px] border border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-[var(--font-jp)] text-sm font-semibold text-white" lang="ja">
                        {item.promptJp}
                      </span>
                      <span className="text-[#64748b]">→</span>
                      <span className="font-[var(--font-jp)] text-sm text-[#7dd3fc]" lang="ja">
                        {item.answerJp}
                      </span>
                    </div>
                    <div className="text-xs text-[#9aa5ba]">{item.english}</div>
                    {item.note && <div className="text-[11px] text-[#7c869b]">{item.note}</div>}
                  </div>
                  <span
                    data-testid="practice-report-item-outcome"
                    data-outcome={item.outcome}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono uppercase font-semibold border shrink-0 ${
                      item.outcome === 'clean'
                        ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                        : item.outcome === 'practice'
                          ? 'bg-sky-500/15 border-sky-400/35 text-sky-200'
                          : item.outcome === 'recovered' || item.outcome === 'assisted'
                            ? 'bg-amber-500/15 border-amber-400/35 text-amber-200'
                            : 'bg-rose-500/15 border-rose-400/35 text-rose-300'
                    }`}
                  >
                    {item.outcome === 'practice' ? 'practice repeat' : item.outcome}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.08]">
          <button
            type="button"
            data-testid="practice-report-hub-btn"
            onClick={onReturnHub}
            className="px-4 py-2.5 rounded-[11px] border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.09] text-sm font-medium text-[#dce3f0] cursor-pointer"
          >
            Return to Hub
          </button>
          <div className="flex flex-wrap items-center gap-2.5">
            {extraAction}
            {missedCount > 0 && onPracticeMissed && (
              <button
                type="button"
                data-testid="practice-report-missed-btn"
                onClick={onPracticeMissed}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[11px] border border-amber-400/45 bg-amber-500/15 hover:bg-amber-500/25 text-sm font-semibold text-amber-100 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Drill {missedCount} Missed
              </button>
            )}
            <button
              type="button"
              data-testid="practice-report-again-btn"
              onClick={onPlayAgain}
              className="px-5 py-2.5 rounded-[11px] font-semibold text-sm text-[#041019] bg-gradient-to-r from-[#38bdf8] to-[#7dd3fc] hover:brightness-110 transition-all cursor-pointer"
            >
              Play New Session
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
