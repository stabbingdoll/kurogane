import { useEffect } from 'react';
import { ArrowRight, CheckCircle2, Compass, ShieldCheck, TrendingUp, X } from 'lucide-react';
import { Mode2StudyActionPlan } from '../engine/mode2AdaptiveEngine';

interface Mode2StudyPlanDrawerProps {
  plan: Mode2StudyActionPlan;
  dynamicAidPreference: boolean;
  onToggleDynamicAid: (enabled: boolean) => void;
  onStartRecoverySet: (kanjiChars: string[]) => void;
  onClose: () => void;
}

export function Mode2StudyPlanDrawer({
  plan,
  dynamicAidPreference,
  onToggleDynamicAid,
  onStartRecoverySet,
  onClose,
}: Mode2StudyPlanDrawerProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mode 2 Personalized Study Action Plan"
      data-testid="mode2-study-plan-drawer"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex justify-end"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl h-full bg-[#0f131d] border-l border-white/[0.12] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Drawer Header */}
        <div className="px-6 py-4 bg-[#0c1018] border-b border-white/[0.08] flex items-center justify-between gap-4 shrink-0">
          <div className="space-y-0.5 min-w-0">
            <div className="text-xs font-medium text-[#fb923c]">
              Adaptive Study Action Plan · Mode 2 Analytics
            </div>
            <h2 className="font-[var(--font-display)] text-lg font-semibold text-white truncate">
              {plan.headline}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Study Action Plan"
            className="p-2 rounded-[10px] text-[#9aa5ba] hover:text-white hover:bg-white/[0.08] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <p className="text-sm text-[#c5cedf] leading-relaxed">{plan.supportiveNote}</p>

          {/* Dynamic Aid Control Row */}
          <div className="p-4 rounded-[14px] bg-[#141926] border border-white/[0.09] flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5 max-w-md">
              <div className="text-sm font-medium text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#34d399]" />
                <span>Targeted Dynamic Aid on Follow-Up Rounds</span>
              </div>
              <p className="text-xs text-[#9aa5ba]">
                Automatically serves short N5/N4 baseline lines, keeps Romaji visible, and unlocks
                extra context clues for flagged kanji until recall stabilizes.
              </p>
            </div>
            <button
              type="button"
              data-testid="study-plan-dynamic-aid-toggle"
              aria-pressed={dynamicAidPreference}
              onClick={() => onToggleDynamicAid(!dynamicAidPreference)}
              className={`px-3.5 py-2 rounded-[10px] text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                dynamicAidPreference
                  ? 'bg-[#34d399]/18 border-[#34d399]/55 text-[#a7f3d0]'
                  : 'bg-white/[0.05] border-white/[0.12] text-[#c5cedf] hover:text-white'
              }`}
            >
              {dynamicAidPreference ? 'Dynamic Aid Active' : 'Enable Dynamic Aid'}
            </button>
          </div>

          {/* Two-Column Strengths vs Weaknesses Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Weaknesses Column */}
            <section className="space-y-3">
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-2">
                <h3 className="text-sm font-semibold text-white">Priority Review Targets</h3>
                <span className="text-xs font-mono tabular-nums text-[#fb923c]">
                  {plan.weaknesses.length} flagged
                </span>
              </div>

              {plan.weaknesses.length === 0 ? (
                <p className="text-xs text-[#8f9ab2] py-3">
                  No struggling kanji right now — every tracked character is holding steady.
                </p>
              ) : (
                <div className="divide-y divide-white/[0.07]">
                  {plan.weaknesses.map((item) => (
                    <div key={item.char} className="py-3 space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0 flex-wrap">
                          <span
                            className="font-[var(--font-kanji)] text-xl font-semibold text-white"
                            lang="ja"
                          >
                            {item.char}
                          </span>
                          <span className="text-xs font-medium text-[#fb923c] truncate">
                            {item.meaning}
                          </span>
                          <span
                            className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold border shrink-0"
                            style={{
                              color: item.statusAccentHex,
                              borderColor: `${item.statusAccentHex}55`,
                              backgroundColor: `${item.statusAccentHex}18`,
                            }}
                          >
                            {item.statusLabel} · {item.recallPct}%
                          </span>
                        </div>
                        <span className="text-[11px] font-mono tabular-nums text-[#9aa5ba] shrink-0">
                          {item.lossCount > 0 ? `${item.lossCount} loss · ` : ''}
                          {item.avgMisses.toFixed(1)} avg miss · S={item.stabilityDays}d
                        </span>
                      </div>
                      {item.readings.length > 0 && (
                        <div className="text-[11px] text-[#9aa5ba] font-[var(--font-jp)]" lang="ja">
                          Readings: {item.readings.join('・')}
                          {item.sampleWords.length > 0
                            ? ` · Words: ${item.sampleWords.join(', ')}`
                            : ''}
                        </div>
                      )}
                      <p className="text-xs text-[#c5cedf] leading-relaxed">{item.recommendation}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Strengths Column */}
            <section className="space-y-3">
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-2">
                <h3 className="text-sm font-semibold text-white">Current Strengths</h3>
                <span className="text-xs font-mono tabular-nums text-[#34d399]">
                  {plan.strengths.length} strong
                </span>
              </div>

              {plan.strengths.length === 0 ? (
                <p className="text-xs text-[#8f9ab2] py-3">
                  Complete a few clean Mode 2 rounds to highlight your strongest kanji here.
                </p>
              ) : (
                <div className="divide-y divide-white/[0.07]">
                  {plan.strengths.map((item) => (
                    <div key={item.char} className="py-3 space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0 flex-wrap">
                          <span
                            className="font-[var(--font-kanji)] text-xl font-semibold text-white"
                            lang="ja"
                          >
                            {item.char}
                          </span>
                          <span className="text-xs font-medium text-[#34d399] truncate">
                            {item.meaning}
                          </span>
                          <span
                            className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold border shrink-0"
                            style={{
                              color: item.statusAccentHex,
                              borderColor: `${item.statusAccentHex}55`,
                              backgroundColor: `${item.statusAccentHex}18`,
                            }}
                          >
                            {item.statusLabel} · {item.recallPct}%
                          </span>
                        </div>
                        <span className="text-[11px] font-mono tabular-nums text-[#9aa5ba] shrink-0">
                          {item.paceRatio.toFixed(2)}× par · S={item.stabilityDays}d
                        </span>
                      </div>
                      <p className="text-xs text-[#a5b0c7] leading-relaxed flex items-start gap-1.5">
                        <TrendingUp className="w-3.5 h-3.5 text-[#34d399] shrink-0 mt-0.5" />
                        <span>{item.recommendation}</span>
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="px-6 py-4 bg-[#0c1018] border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-[#8f9ab2] flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5 text-[#7dd3fc]" />
            <span>Analytics run silently in the background across Mode 2.0 & 2.5</span>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-[10px] text-xs font-medium text-[#c5cedf] hover:text-white bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] cursor-pointer whitespace-nowrap"
            >
              Close
            </button>
            {plan.recommendedKanji.length > 0 && (
              <button
                type="button"
                data-testid="study-plan-start-recovery-btn"
                onClick={() => {
                  onStartRecoverySet(plan.recommendedKanji);
                  onClose();
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] text-xs font-semibold text-[#0d1018] bg-[#f5d076] hover:brightness-105 cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Practice Recovery Set ({plan.recommendedKanji.length})</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
