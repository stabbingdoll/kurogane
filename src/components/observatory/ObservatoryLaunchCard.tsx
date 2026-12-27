import React, { useMemo } from 'react';
import { Activity, ArrowRight, Award, Calendar, CheckCircle2, Sparkles } from 'lucide-react';
import type { PlayerSaveData } from '../../types/kanji';
import type { ActiveLaunchTarget, LedgerEventV2 } from '../../types/lifelongProfile';
import { evaluateDailyRituals } from '../../engine/ritualEngine';
import { computeMasteryPortfolio } from '../../engine/portfolioEngine';
import { ProgressiveFluxBar } from '../ui/ProgressiveFluxBar';
import { SpotlightGlowCard } from '../ui/SpotlightGlowCard';
import type { ObservatoryMainTab } from './ObservatoryStudio';

interface ObservatoryLaunchCardProps {
  save: PlayerSaveData;
  ledgerEvents?: readonly LedgerEventV2[];
  onOpenObservatory: (tab?: ObservatoryMainTab) => void;
  onLaunchTarget: (target: ActiveLaunchTarget) => void;
}

/**
 * Primary Hub Intelligence Observatory & Daily Rituals Command Deck.
 * Replaces legacy XP PromotionStudio bars with capability-first rituals,
 * Rest Seals, Waymark notifications, and 1-click access to all 8 Studios.
 */
export const ObservatoryLaunchCard: React.FC<ObservatoryLaunchCardProps> = ({
  save,
  ledgerEvents = [],
  onOpenObservatory,
  onLaunchTarget,
}) => {
  const rituals = useMemo(() => evaluateDailyRituals(save, ledgerEvents), [save, ledgerEvents]);
  const portfolio = useMemo(() => computeMasteryPortfolio(save, ledgerEvents), [save, ledgerEvents]);

  return (
    <SpotlightGlowCard
      glowColor="blue"
      intensity="subtle"
      padding="md"
      className="mb-4"
      data-testid="observatory-hub-command-deck"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-white/[0.08]">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.15em] text-[#7dd3fc] font-semibold">
              <Activity className="w-3.5 h-3.5" />
              Intelligence Observatory · 観測所
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-white/[0.05] border border-white/[0.1] text-[#cbd5e1]">
              {rituals.daySealed ? 'Day Sealed ✓' : `${rituals.completedCount}/3 Daily Seal`}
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
            AI.RI Daily Commissions &amp; 8-Studio Learning Intelligence
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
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
            <Sparkles className="w-3.5 h-3.5" />
            Open Observatory
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Compact 4-Commission Adaptive Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-3.5">
        {rituals.commissions.map((c) => {
          const pct = Math.min(100, Math.round((c.current / Math.max(1, c.target)) * 100));
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onLaunchTarget(c.launchTarget)}
              className={`rounded-xl border p-3 text-left flex flex-col justify-between gap-2 cursor-pointer transition-colors ${
                c.completed
                  ? 'bg-emerald-500/[0.07] border-emerald-500/35'
                  : 'bg-[#08080c] hover:bg-[#0e1017] border-white/[0.08] hover:border-white/[0.2]'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-semibold text-white truncate">
                  <span className="font-[var(--font-jp)] mr-1" style={{ color: c.accentHex }} lang="ja">
                    {c.jpLabel}
                  </span>
                  {c.title}
                </span>
                <span className="font-mono text-[10px] shrink-0" style={{ color: c.completed ? '#34d399' : c.accentHex }}>
                  {c.completed ? <CheckCircle2 className="w-3.5 h-3.5" /> : `${c.current}/${c.target}`}
                </span>
              </div>
              <ProgressiveFluxBar
                value={pct}
                showLabel={false}
                size="xs"
                tone={c.completed ? 'emerald' : 'flux'}
              />
              <div className="text-[10px] font-mono text-[#8f99ad] truncate">{c.launchLabel} →</div>
            </button>
          );
        })}
      </div>
    </SpotlightGlowCard>
  );
};
