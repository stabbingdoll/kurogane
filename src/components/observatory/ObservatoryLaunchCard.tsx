import React, { useMemo, useState } from 'react';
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
import type { HeatmapTimeRange } from '../../engine/hourlyHeatmapEngine';
import { evaluateDailyRituals } from '../../engine/ritualEngine';
import { computeMasteryPortfolio } from '../../engine/portfolioEngine';
import { ProgressiveFluxBar } from '../ui/ProgressiveFluxBar';
import { KuroBadge } from '../ui/TierBadge';
import { HourlyStudyHeatmap, type HeatmapViewMode } from './HourlyStudyHeatmap';
import type { ObservatoryMainTab } from './ObservatoryStudio';

interface ObservatoryLaunchCardProps {
  save: PlayerSaveData;
  ledgerEvents?: readonly LedgerEventV2[];
  onOpenObservatory: (tab?: ObservatoryMainTab) => void;
  onOpenWeeklyReport?: () => void;
  onLaunchTarget?: (target: ActiveLaunchTarget) => void;
}

/**
 * Compact Main-Page Activity Dashboard (2D Square / 3D Skyline Heatmap + Daily EXP & Weekly Meter).
 * Renders side-by-side (~65% left / ~35% right) in flat 2D mode so the 12-arena grid starts high
 * above the fold, and smoothly expands the 3D Skyline to full showcase width when toggled to 3D.
 */
export const ObservatoryLaunchCard: React.FC<ObservatoryLaunchCardProps> = ({
  save,
  ledgerEvents = [],
  onOpenObservatory,
  onOpenWeeklyReport,
}) => {
  const rituals = useMemo(() => evaluateDailyRituals(save, ledgerEvents), [save, ledgerEvents]);
  const portfolio = useMemo(() => computeMasteryPortfolio(save, ledgerEvents), [save, ledgerEvents]);
  const [heatmapView, setHeatmapView] = useState<HeatmapViewMode>('2d');
  const [heatmapRange, setHeatmapRange] = useState<HeatmapTimeRange>('weekly');
  const expandedShowcase = heatmapView === '3d';

  return (
    <section
      data-testid="observatory-hub-command-deck"
      aria-label="Daily Study Pulse and Weekly Activity Dashboard"
      className="relative mb-5 rounded-[18px] bg-[#0a0c13]/92 border border-white/[0.11] shadow-[0_14px_38px_-22px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-md overflow-hidden"
    >
      {/* Subtle Ambient Corner Wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(480px 180px at 8% 0%, rgba(56, 189, 248, 0.08), transparent 72%), radial-gradient(360px 160px at 92% 0%, rgba(168, 85, 247, 0.06), transparent 72%)',
        }}
      />

      {/* Slim Unified Top Control Bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2.5 px-4 sm:px-5 py-2.5 border-b border-white/[0.07]">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 text-[10.5px] font-mono uppercase tracking-[0.15em] text-[#7dd3fc] font-semibold">
            <Activity className="w-3.5 h-3.5 shrink-0" />
            <span>Activity Feed · 学習進捗</span>
          </span>

          <KuroBadge
            size="xs"
            tone={rituals.dailyGoalComplete ? 'emerald' : rituals.dailyExpPct > 0 ? 'blue' : 'slate'}
            data-testid="hub-daily-exp-status-pill"
            contentClassName="font-mono tabular-nums"
          >
            {rituals.dailyGoalComplete
              ? 'Daily Goal Complete ✓'
              : `${rituals.dailyExpPct}% Daily Goal`}
          </KuroBadge>

          <KuroBadge size="xs" tone="ultra" contentClassName="font-mono tabular-nums">
            休 {rituals.restSeals}/3 Seals
          </KuroBadge>

          {portfolio.unclaimedWaymarksCount > 0 && (
            <KuroBadge
              as="button"
              size="xs"
              tone="emerald"
              onClick={() => onOpenObservatory('portfolio')}
              icon={<Award className="w-3 h-3 shrink-0" />}
              contentClassName="font-mono"
            >
              {portfolio.unclaimedWaymarksCount} Waymark Ready
            </KuroBadge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
          {onOpenWeeklyReport && (
            <button
              type="button"
              data-testid="hub-open-weekly-report-btn"
              onClick={onOpenWeeklyReport}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-gradient-to-r from-[#38bdf8]/16 via-[#a855f7]/16 to-[#f5d076]/14 hover:brightness-125 border border-[#7dd3fc]/38 text-[11.5px] font-semibold text-white cursor-pointer transition-all"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#f5d076]" />
              <span>AI.RI Weekly Report</span>
            </button>
          )}
          <button
            type="button"
            data-testid="hub-open-calendar-btn"
            onClick={() => onOpenObservatory('calendar')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[10px] bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.11] text-[11.5px] font-medium text-[#e2e8f0] cursor-pointer transition-colors"
          >
            <Calendar className="w-3.5 h-3.5 text-[#7dd3fc]" />
            <span>Calendar</span>
          </button>
          <button
            type="button"
            data-testid="hub-open-observatory-btn"
            onClick={() => onOpenObservatory('pulse')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[10px] bg-white hover:bg-[#e2e8f0] text-[#05070c] text-[11.5px] font-bold cursor-pointer transition-colors"
          >
            <span>Observatory</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Responsive Body: Stable Side-by-Side (65%/35%) across Weekly, Monthly & Yearly in 2D; Full Showcase in 3D Skyline */}
      <div
        className={`relative z-10 grid grid-cols-1 gap-4 px-4 sm:px-5 py-3.5 ${
          expandedShowcase ? '' : 'lg:grid-cols-[minmax(0,1.72fr)_minmax(290px,1fr)] lg:gap-5'
        }`}
      >
        {/* HEATMAP (2D True Squares + 3D Skyline Morph) */}
        <div
          className={`min-w-0 ${
            expandedShowcase ? '' : 'lg:border-r lg:border-white/[0.07] lg:pr-5'
          }`}
        >
          <HourlyStudyHeatmap
            ledgerEvents={ledgerEvents}
            dailyRollups={save.ledger?.rollups}
            view={heatmapView}
            onViewChange={setHeatmapView}
            range={heatmapRange}
            onRangeChange={setHeatmapRange}
          />
        </div>

        {/* DAILY EXP GOAL & WEEKLY METER (stacked in right column in compact mode, clean 2-col row below when expanded for 3D/Yearly) */}
        <div
          className={
            expandedShowcase
              ? 'grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-white/[0.07] items-center'
              : 'flex flex-col justify-center gap-4 min-w-0'
          }
        >
          {/* Compact Daily EXP Goal */}
          <div data-testid="hub-daily-exp-meter" className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Zap className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
                <span className="text-[11px] font-mono uppercase tracking-[0.13em] text-[#bae6fd] font-semibold truncate">
                  Daily EXP Goal
                </span>
              </div>
              <div className="flex items-baseline gap-1.5 font-mono tabular-nums shrink-0">
                <span
                  className={`text-sm font-bold ${
                    rituals.dailyGoalComplete ? 'text-emerald-300' : 'text-white'
                  }`}
                >
                  {rituals.dailyExp}
                </span>
                <span className="text-[11px] text-[#8994a9]">/ {rituals.dailyExpTarget} EXP</span>
                <KuroBadge
                  size="xs"
                  tone={rituals.dailyGoalComplete ? 'emerald' : 'cyan'}
                  className="ml-0.5"
                  contentClassName="font-bold font-mono tabular-nums"
                >
                  {rituals.dailyExpPct}%
                </KuroBadge>
              </div>
            </div>

            <ProgressiveFluxBar
              value={rituals.dailyExpPct}
              showLabel={false}
              size="sm"
              tone={rituals.dailyGoalComplete ? 'emerald' : 'flux'}
            />
          </div>

          {!expandedShowcase && <div className="h-px bg-white/[0.06]" aria-hidden="true" />}

          {/* Compact Weekly Consistency Meter + 7 Weekday Chips */}
          <div data-testid="hub-weekly-meter" className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Flame className="w-3.5 h-3.5 text-[#f5d076] shrink-0" />
                <span className="text-[11px] font-mono uppercase tracking-[0.13em] text-[#fde68a] font-semibold truncate">
                  Weekly Meter
                </span>
                {rituals.weeklyGoalComplete && (
                  <KuroBadge
                    size="xs"
                    tone="emerald"
                    data-testid="hub-weekly-complete-badge"
                    contentClassName="font-mono font-semibold"
                  >
                    5/5 ✓
                  </KuroBadge>
                )}
              </div>
              <div className="font-mono text-[11px] tabular-nums text-[#cbd5e1] shrink-0">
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

            {/* 7-Day Weekday Chips (Mon - Sun) */}
            <div className="grid grid-cols-7 gap-1 pt-0.5">
              {rituals.weekDaysBreakdown.map((d) => (
                <div
                  key={d.day}
                  title={`${d.shortLabel} (${d.day}): ${d.dailyExp} EXP (${d.dailyExpPct}%)`}
                  className={`rounded-[8px] px-0.5 py-1 text-center border transition-colors ${
                    d.goalComplete
                      ? 'bg-emerald-500/16 border-emerald-400/42 text-emerald-200'
                      : d.active
                        ? 'bg-[#38bdf8]/12 border-[#38bdf8]/35 text-[#bae6fd]'
                        : d.hasRestSeal
                          ? 'bg-purple-500/14 border-purple-400/35 text-purple-200'
                          : d.isToday
                            ? 'bg-white/[0.06] border-white/25 text-white'
                            : 'bg-white/[0.02] border-white/[0.07] text-[#64748b]'
                  }`}
                >
                  <div className="text-[9.5px] font-mono leading-none">{d.shortLabel}</div>
                  <div className="mt-1 flex items-center justify-center h-3">
                    {d.goalComplete ? (
                      <CheckCircle2 className="w-3 h-3 text-emerald-300" />
                    ) : d.hasRestSeal ? (
                      <span className="text-[9.5px] font-[var(--font-jp)] leading-none">休</span>
                    ) : d.active ? (
                      <span className="text-[9px] font-mono font-bold leading-none tabular-nums">
                        {d.dailyExpPct}%
                      </span>
                    ) : (
                      <span className="w-1 h-1 rounded-full bg-white/18" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
