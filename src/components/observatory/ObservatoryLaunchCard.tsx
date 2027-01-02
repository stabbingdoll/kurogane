import React, { useMemo } from 'react';
import {
  Activity,
  ArrowRight,
  Award,
  Calendar,
  CheckCircle2,
  Flame,
  Sparkles,
  Zap,
} from 'lucide-react';
import type { PlayerSaveData } from '../../types/kanji';
import type { ActiveLaunchTarget, LedgerEventV2 } from '../../types/lifelongProfile';
import { evaluateDailyRituals, WORKLOAD_TARGETS } from '../../engine/ritualEngine';
import { computeMasteryPortfolio } from '../../engine/portfolioEngine';
import { ProgressiveFluxBar } from '../ui/ProgressiveFluxBar';
import { SpotlightGlowCard } from '../ui/SpotlightGlowCard';
import type { ObservatoryMainTab } from './ObservatoryStudio';

interface ObservatoryLaunchCardProps {
  save: PlayerSaveData;
  ledgerEvents?: readonly LedgerEventV2[];
  onOpenObservatory: (tab?: ObservatoryMainTab) => void;
  onOpenWeeklyReport?: () => void;
  onLaunchTarget?: (target: ActiveLaunchTarget) => void;
}

/**
 * Main-Page Live Study Pulse & Activity Feed.
 * Presents the unified Daily EXP Meter (~15-20 min goal), 7-day Weekly Consistency
 * Meter, live today contributions, and 1-click access to AI.RI's Weekly Report,
 * Calendar, and Observatory without duplicating game-mode launch buttons.
 */
export const ObservatoryLaunchCard: React.FC<ObservatoryLaunchCardProps> = ({
  save,
  ledgerEvents = [],
  onOpenObservatory,
  onOpenWeeklyReport,
}) => {
  const rituals = useMemo(() => evaluateDailyRituals(save, ledgerEvents), [save, ledgerEvents]);
  const portfolio = useMemo(() => computeMasteryPortfolio(save, ledgerEvents), [save, ledgerEvents]);
  const tierMeta = WORKLOAD_TARGETS[rituals.workloadTier];

  return (
    <SpotlightGlowCard
      glowColor={rituals.dailyGoalComplete ? 'emerald' : 'blue'}
      intensity="subtle"
      padding="md"
      className="mb-4"
      data-testid="observatory-hub-command-deck"
    >
      {/* Top Header + Quick Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-white/[0.08]">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.15em] text-[#7dd3fc] font-semibold">
              <Activity className="w-3.5 h-3.5" />
              Activity Feed · 学習進捗
            </span>
            <span
              data-testid="hub-daily-exp-status-pill"
              className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                rituals.dailyGoalComplete
                  ? 'bg-emerald-500/18 border-emerald-400/45 text-emerald-200'
                  : 'bg-white/[0.05] border-white/[0.1] text-[#cbd5e1]'
              }`}
            >
              {rituals.dailyGoalComplete
                ? 'Daily Goal Complete ✓'
                : `${rituals.dailyExpPct}% Daily Goal`}
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-purple-500/14 border border-purple-500/35 text-purple-200">
              休 {rituals.restSeals}/3 Seals
            </span>
            {portfolio.unclaimedWaymarksCount > 0 && (
              <button
                type="button"
                onClick={() => onOpenObservatory('portfolio')}
                className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/18 border border-emerald-500/45 text-emerald-200 cursor-pointer"
              >
                <Award className="w-3 h-3 inline mr-1" />
                {portfolio.unclaimedWaymarksCount} Waymark Ready
              </button>
            )}
          </div>
          <h2 className="text-base sm:text-lg font-bold text-white mt-1">
            Daily Study Pulse &amp; Live Activity Feed
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenWeeklyReport && (
            <button
              type="button"
              data-testid="hub-open-weekly-report-btn"
              onClick={onOpenWeeklyReport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#38bdf8]/20 via-[#a855f7]/20 to-[#f5d076]/20 hover:brightness-125 border border-[#7dd3fc]/40 text-xs font-semibold text-white cursor-pointer transition-all"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#f5d076]" />
              <span>AI.RI Weekly Report</span>
            </button>
          )}
          <button
            type="button"
            data-testid="hub-open-calendar-btn"
            onClick={() => onOpenObservatory('calendar')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.12] text-xs font-semibold text-[#e2e8f0] cursor-pointer transition-colors"
          >
            <Calendar className="w-3.5 h-3.5 text-[#7dd3fc]" />
            Calendar
          </button>
          <button
            type="button"
            data-testid="hub-open-observatory-btn"
            onClick={() => onOpenObservatory('pulse')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-[#e2e8f0] text-black text-xs font-bold cursor-pointer transition-colors"
          >
            <span>Observatory</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Dual Hero Meters: Daily EXP Meter + Weekly Consistency Meter */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 pt-3.5">
        {/* Daily EXP Meter */}
        <div
          data-testid="hub-daily-exp-meter"
          className="lg:col-span-7 rounded-2xl bg-[#070910] border border-white/[0.09] p-4 space-y-2.5"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-[#38bdf8]" />
              <span className="text-xs font-mono uppercase tracking-[0.14em] text-[#bae6fd] font-semibold">
                Daily EXP Goal
              </span>
              <span className="text-[10.5px] font-mono text-[#7c879c]">
                ({tierMeta.label} · ~{tierMeta.estMinutes})
              </span>
            </div>
            <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
              <span
                className={`text-lg font-bold ${
                  rituals.dailyGoalComplete ? 'text-emerald-300' : 'text-white'
                }`}
              >
                {rituals.dailyExp}
              </span>
              <span className="text-xs text-[#8994a9]">/ {rituals.dailyExpTarget} EXP</span>
              <span
                className={`ml-1 px-1.5 py-0.5 rounded text-[10.5px] font-bold ${
                  rituals.dailyGoalComplete
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-[#38bdf8]/15 text-[#7dd3fc]'
                }`}
              >
                {rituals.dailyExpPct}%
              </span>
            </div>
          </div>

          <ProgressiveFluxBar
            value={rituals.dailyExpPct}
            showLabel={false}
            size="md"
            tone={rituals.dailyGoalComplete ? 'emerald' : 'flux'}
          />

          {/* Live Today's Contributions Feed */}
          {rituals.todayActivityFeed.length > 0 ? (
            <div
              data-testid="hub-today-contributions"
              className="flex flex-wrap items-center justify-between gap-2 pt-1"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#7c879c] mr-0.5">
                  Today:
                </span>
                {rituals.todayActivityFeed.slice(0, 6).map((item) => (
                  <span
                    key={item.id}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-[10.5px] text-[#e2e8f0]"
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.accentHex }}
                    />
                    <span>{item.label}</span>
                    <span className="font-mono text-[#7dd3fc] font-semibold">
                      +{item.expEarned}
                    </span>
                  </span>
                ))}
              </div>
              <span className="text-[10.5px] font-mono text-[#7c879c] tabular-nums">
                {rituals.weeklyExp} / {rituals.weeklyExpTarget} Weekly EXP · {rituals.weekActiveDays}d active
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <p className="text-[11px] text-[#8d98ad]">
                Play any interactive mode below to fill your Daily EXP meter. Harder challenges fill it faster.
              </p>
              <span className="text-[10.5px] font-mono text-[#7c879c] tabular-nums">
                {rituals.weeklyExp} / {rituals.weeklyExpTarget} Weekly EXP · {rituals.weekActiveDays}d active
              </span>
            </div>
          )}
        </div>

        {/* Weekly Consistency Meter */}
        <div
          data-testid="hub-weekly-meter"
          className="lg:col-span-5 rounded-2xl bg-[#070910] border border-white/[0.09] p-4 flex flex-col justify-between gap-2.5"
        >
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-[#f5d076]" />
                <span className="text-xs font-mono uppercase tracking-[0.14em] text-[#fde68a] font-semibold">
                  Weekly Meter
                </span>
                {rituals.weeklyGoalComplete && (
                  <span
                    data-testid="hub-weekly-complete-badge"
                    className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-[9.5px] font-mono text-emerald-200 font-semibold"
                  >
                    5/5 Complete ✓
                  </span>
                )}
              </div>
              <div className="font-mono text-xs tabular-nums text-[#cbd5e1]">
                <strong className="text-white">{rituals.weeklyDailyGoalsCompleted}</strong>/
                {rituals.weeklyDailyGoalsTarget} dailies ·{' '}
                <strong className="text-[#f5d076]">{rituals.weeklyPct}%</strong>
              </div>
            </div>

            <ProgressiveFluxBar
              value={rituals.weeklyPct}
              showLabel={false}
              size="sm"
              tone={rituals.weeklyGoalComplete ? 'emerald' : 'amber'}
            />
          </div>

          {/* 7-Day Monday-Sunday Visual Rhythm Strip */}
          <div className="grid grid-cols-7 gap-1.5 pt-1">
            {rituals.weekDaysBreakdown.map((d) => (
              <div
                key={d.day}
                title={`${d.shortLabel} (${d.day}): ${d.dailyExp} EXP (${d.dailyExpPct}%)`}
                className={`rounded-lg px-1 py-1.5 text-center border transition-colors ${
                  d.goalComplete
                    ? 'bg-emerald-500/18 border-emerald-400/45 text-emerald-200'
                    : d.active
                      ? 'bg-[#38bdf8]/12 border-[#38bdf8]/35 text-[#bae6fd]'
                      : d.hasRestSeal
                        ? 'bg-purple-500/14 border-purple-400/35 text-purple-200'
                        : d.isToday
                          ? 'bg-white/[0.05] border-white/25 text-white'
                          : 'bg-white/[0.02] border-white/[0.06] text-[#64748b]'
                }`}
              >
                <div className="text-[9.5px] font-mono leading-none">{d.shortLabel}</div>
                <div className="mt-1 flex items-center justify-center h-3.5">
                  {d.goalComplete ? (
                    <CheckCircle2 className="w-3 h-3 text-emerald-300" />
                  ) : d.hasRestSeal ? (
                    <span className="text-[9.5px] font-[var(--font-jp)]">休</span>
                  ) : d.active ? (
                    <span className="text-[9px] font-mono font-bold">{d.dailyExpPct}%</span>
                  ) : (
                    <span className="w-1.5 h-1.5 rounded-full bg-white/15" />
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </SpotlightGlowCard>
  );
};
