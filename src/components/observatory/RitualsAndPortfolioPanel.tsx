import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
  Shield,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type { PlayerSaveData } from '../../types/kanji';
import type {
  ActiveLaunchTarget,
  AnalystFocusPacket,
  LedgerEventV2,
  RitualWorkloadTier,
} from '../../types/lifelongProfile';
import type { ObservatoryFullSnapshot } from '../../engine/observatoryAnalytics';
import {
  applyRestSealToDay,
  buildJourneyCalendarMonth,
  buildWeeklySynthesisDeck,
  recordWeeklySynthesisCompletion,
  setRitualWorkloadTier,
  WORKLOAD_TARGETS,
  type JourneyCalendarCell,
} from '../../engine/ritualEngine';
import {
  claimCapabilityWaymark,
  setEquippedHeritageCrestRank,
} from '../../engine/portfolioEngine';
import { playSound } from '../../engine/soundEngine';
import { speakAiriVoice } from '../../utils/japaneseSpeech';
import { MasteryRankCrest } from '../ui/MasteryRankCrest';
import { ProgressiveFluxBar } from '../ui/ProgressiveFluxBar';
import { SpotlightGlowCard } from '../ui/SpotlightGlowCard';
import { DualPolygonRadarSvg } from './ObservatoryCharts';

interface PanelProps {
  save: PlayerSaveData;
  events: readonly LedgerEventV2[];
  snapshot: ObservatoryFullSnapshot;
  onUpdateSave: (updater: (prev: PlayerSaveData) => PlayerSaveData) => void;
  onFocus: (packet: AnalystFocusPacket) => void;
  onLaunch: (target: ActiveLaunchTarget) => void;
}

// =============================================================================
// 1. DAILY & WEEKLY RITUALS + PLAYABLE WEEKLY SYNTHESIS VIGNETTE
// =============================================================================
export const DailyRitualsDeck: React.FC<PanelProps> = ({
  save,
  snapshot,
  onUpdateSave,
  onFocus,
  onLaunch,
}) => {
  const r = snapshot.rituals;
  const [synthOpen, setSynthOpen] = useState(false);
  const [synthIdx, setSynthIdx] = useState(0);
  const [synthCorrect, setSynthCorrect] = useState(0);
  const [synthPicked, setSynthPicked] = useState<string | null>(null);
  const [synthFinished, setSynthFinished] = useState(false);

  const synthDeck = useMemo(() => buildWeeklySynthesisDeck(save), [save]);
  const curCard = synthDeck[synthIdx];

  const handleAnswerSynth = (choice: string) => {
    if (synthPicked || !curCard) return;
    setSynthPicked(choice);
    const ok = choice === curCard.correctChoice;
    playSound(ok ? 'learned' : 'wrong');
    if (ok) setSynthCorrect((c) => c + 1);
  };

  const handleAdvanceSynth = () => {
    if (synthIdx + 1 >= synthDeck.length) {
      const res = recordWeeklySynthesisCompletion(save, {
        passedCount: synthCorrect,
        totalCount: synthDeck.length,
      });
      onUpdateSave(() => res.save);
      speakAiriVoice(res.record.airiLineJp, {
        emotion: res.record.scorePct >= 75 ? 'happy' : 'normal',
        voisonaPresetId: res.record.scorePct >= 90 ? 'rare_praise' : 'calm_correct',
      });
      setSynthFinished(true);
    } else {
      setSynthIdx((i) => i + 1);
      setSynthPicked(null);
    }
  };

  return (
    <div className="space-y-4" data-testid="observatory-rituals-deck">
      {/* Top Status & Workload Selector */}
      <SpotlightGlowCard glowColor="emerald" intensity="subtle" padding="md">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#6ee7b7]">
              Daily Rituals · Study Day {r.studyDay} (Rollover {String(r.rolloverHour).padStart(2, '0')}:00)
            </div>
            <h2 className="text-lg font-bold">
              {r.dailyGoalComplete
                ? `Daily EXP Goal Complete · ${r.dailyExp}/${r.dailyExpTarget} EXP (100%)`
                : `Daily EXP Meter · ${r.dailyExp}/${r.dailyExpTarget} EXP (${r.dailyExpPct}%)`}
            </h2>
            <p className="text-xs obs-muted">
              Fill your Daily EXP meter with any mix of activities you choose. Harder challenges advance it faster; every session is logged unconditionally.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['light', 'standard', 'deep'] as RitualWorkloadTier[]).map((tier) => (
              <button
                key={tier}
                type="button"
                data-testid={`workload-tier-${tier}`}
                onClick={() => onUpdateSave((prev) => setRitualWorkloadTier(prev, tier))}
                className={`obs-pill-tab !text-[11px] ${r.workloadTier === tier ? 'is-active' : ''}`}
              >
                {WORKLOAD_TARGETS[tier].label} ({WORKLOAD_TARGETS[tier].estMinutes})
              </button>
            ))}
          </div>
        </div>

        {/* Daily & Weekly EXP Progress Bars */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4 pt-4 border-t border-white/[0.08]">
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono uppercase text-[10.5px] text-[#7dd3fc]">
                Daily EXP ({r.dailyExp}/{r.dailyExpTarget})
              </span>
              <span className="font-mono font-bold text-white">{r.dailyExpPct}%</span>
            </div>
            <ProgressiveFluxBar
              value={r.dailyExpPct}
              showLabel={false}
              size="sm"
              tone={r.dailyGoalComplete ? 'emerald' : 'flux'}
            />
          </div>
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono uppercase text-[10.5px] text-[#fde68a]">
                Weekly Meter ({r.weeklyDailyGoalsCompleted}/{r.weeklyDailyGoalsTarget} Dailies · {r.weeklyExp}/{r.weeklyExpTarget} capped EXP)
              </span>
              <span className="font-mono font-bold text-[#f5d076]">
                {r.weeklyPct}%{r.weeklyGoalComplete ? ' ✓' : ''}
              </span>
            </div>
            <ProgressiveFluxBar
              value={r.weeklyPct}
              showLabel={false}
              size="sm"
              tone={r.weeklyGoalComplete ? 'emerald' : 'amber'}
            />
          </div>
        </div>

        {/* Cadence, Rest Seals & 4-Day Weekly Synthesis Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4 pt-4 border-t border-white/[0.08]">
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-3">
            <div className="text-[10px] font-mono uppercase obs-muted">Forgiving Cadence</div>
            <div className="text-xl font-mono font-bold text-[#38bdf8] mt-0.5">
              {r.cadenceStreakDays}d · {r.weekActiveDays}/4 wk days
            </div>
            <div className="text-[11px] obs-muted mt-0.5">
              Today: {r.todayActiveSec < 60 ? r.todayActiveSec + 's' : Math.round(r.todayActiveSec / 60) + 'm'} · {r.todayPrompts} {r.todayPrompts === 1 ? 'prompt' : 'prompts'}
            </div>
          </div>

          <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-3 flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-mono uppercase obs-muted">Rest Seals (休息の印)</div>
              <div className="text-xl font-mono font-bold text-[#c084fc] mt-0.5">
                {r.restSeals} / {r.maxRestSeals}
              </div>
              <div className="text-[11px] obs-muted mt-0.5">Earned every 4-active-day week</div>
            </div>
            {r.missedYesterdayCanSeal && (
              <button
                type="button"
                data-testid="spend-rest-seal-btn"
                onClick={() => onUpdateSave((prev) => applyRestSealToDay(prev, r.missedYesterdayCanSeal!))}
                className="obs-pill-tab is-active !text-[11px]"
              >
                Seal {r.missedYesterdayCanSeal.slice(5)}
              </button>
            )}
          </div>

          <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-3 flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-mono uppercase obs-muted">Weekly Synthesis ({r.weekKey})</div>
              <div className="text-sm font-bold mt-0.5">
                {r.weeklySynthesisCompleted
                  ? 'Verified Complete ✓'
                  : r.weeklySynthesisUnlocked
                    ? 'Unlocked · Ready'
                    : `${r.weekActiveDays}/4 Active Days`}
              </div>
              <div className="text-[10px] obs-muted mt-0.5">Reports are always open</div>
            </div>
            <button
              type="button"
              data-testid="open-weekly-synthesis-btn"
              disabled={!r.weeklySynthesisUnlocked}
              onClick={() => {
                setSynthIdx(0);
                setSynthCorrect(0);
                setSynthPicked(null);
                setSynthFinished(false);
                setSynthOpen(true);
              }}
              className={`obs-pill-tab !text-[11px] ${
                r.weeklySynthesisUnlocked ? 'is-active' : 'opacity-45 !cursor-not-allowed'
              }`}
            >
              {r.weeklySynthesisUnlocked ? (
                <>
                  <Sparkles className="w-3 h-3" /> {r.weeklySynthesisCompleted ? 'Replay' : 'Begin'}
                </>
              ) : (
                <>
                  <Lock className="w-3 h-3" /> Locked
                </>
              )}
            </button>
          </div>
        </div>
      </SpotlightGlowCard>

      {/* Flexible Difficulty-Weighted Activity Options (replaces fixed checklist) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {r.activityOptions.map((opt) => (
          <div
            key={opt.id}
            data-testid={`ritual-activity-card-${opt.id}`}
            onClick={() =>
              onFocus({
                focusId: `opt_${opt.id}`,
                studio: 'pulse',
                title: `Activity Option · ${opt.title}`,
                summaryMetrics: {
                  Difficulty: opt.difficulty,
                  Reward: opt.expRateLabel,
                  DailyProgress: `${r.dailyExpPct}%`,
                },
                sampleSize: r.todayPrompts,
                provenance: 'recorded',
                confidenceNote: opt.paceNote,
                recommendedAction: {
                  label: opt.launchLabel,
                  reason: opt.description,
                  target: opt.launchTarget,
                },
              })
            }
            className="obs-card is-clickable flex flex-col justify-between gap-3"
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                  <span
                    className="font-[var(--font-jp)] px-1.5 py-0.5 rounded bg-white/[0.06]"
                    style={{ color: opt.accentHex }}
                    lang="ja"
                  >
                    {opt.jpLabel}
                  </span>
                  {opt.title}
                </span>
                <span className="font-mono text-[10.5px] font-bold" style={{ color: opt.accentHex }}>
                  {opt.expRateLabel}
                </span>
              </div>
              <p className="text-xs obs-muted leading-relaxed">{opt.description}</p>
              <div className="text-[10.5px] font-mono text-[#7dd3fc]">
                {opt.difficulty} · {opt.paceNote}
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onLaunch(opt.launchTarget);
              }}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.1] text-xs font-semibold cursor-pointer"
            >
              <span>{opt.launchLabel}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Interactive 4-Day Weekly Synthesis Vignette Modal */}
      {synthOpen && curCard && (
        <div className="obs-slideover-backdrop !items-center !justify-center p-4" onClick={() => setSynthOpen(false)}>
          <div
            className="w-full max-w-lg rounded-2xl bg-[#07070a] border border-white/[0.14] p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
            data-testid="weekly-synthesis-modal"
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-widest text-[#7dd3fc]">
                  AI.RI Weekly Synthesis Vignette · {r.weekKey}
                </div>
                <h3 className="text-base font-bold mt-0.5">
                  {synthFinished ? 'Synthesis Archived' : `${curCard.promptLabel} (${synthIdx + 1}/${synthDeck.length})`}
                </h3>
              </div>
              <button type="button" onClick={() => setSynthOpen(false)} className="obs-pill-tab !text-xs">
                Close
              </button>
            </div>

            {synthFinished ? (
              <div className="space-y-3 py-3 text-center">
                <div className="text-3xl font-mono font-bold text-[#34d399]">
                  {synthCorrect} / {synthDeck.length} Verified
                </div>
                <p className="text-xs obs-muted">
                  AI.RI recorded this Weekly Synthesis inside your permanent Breakthrough Memories.
                </p>
                <button type="button" onClick={() => setSynthOpen(false)} className="obs-pill-tab is-active">
                  Return to Observatory
                </button>
              </div>
            ) : (
              <>
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-5 text-center space-y-1.5">
                  <div className="font-[var(--font-jp)] text-3xl font-bold" lang="ja">
                    {curCard.japanese}
                  </div>
                  <div className="text-xs obs-muted">{curCard.hint}</div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {curCard.choices.map((ch) => {
                    const isCorrect = ch === curCard.correctChoice;
                    const picked = synthPicked === ch;
                    return (
                      <button
                        key={ch}
                        type="button"
                        disabled={Boolean(synthPicked)}
                        onClick={() => handleAnswerSynth(ch)}
                        className={`px-3 py-3 rounded-xl border text-xs font-medium text-left cursor-pointer transition-colors ${
                          synthPicked
                            ? isCorrect
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100'
                              : picked
                                ? 'bg-rose-500/20 border-rose-400 text-rose-100'
                                : 'bg-white/[0.02] border-white/[0.06] opacity-50'
                            : 'bg-white/[0.04] hover:bg-white/[0.1] border-white/[0.12]'
                        }`}
                      >
                        {ch}
                      </button>
                    );
                  })}
                </div>
                {synthPicked && (
                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/[0.08]">
                    <p className="text-xs obs-muted">{curCard.explanationEn}</p>
                    <button type="button" onClick={handleAdvanceSynth} className="obs-pill-tab is-active shrink-0">
                      {synthIdx + 1 >= synthDeck.length ? 'Finish Synthesis' : 'Next'} <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// =============================================================================
// 2. INTERACTIVE LIVING JOURNEY CALENDAR
// =============================================================================
export const JourneyCalendarView: React.FC<PanelProps> = ({
  save,
  snapshot,
  onUpdateSave,
  onFocus,
}) => {
  const [monthKey, setMonthKey] = useState(() => snapshot.studyDay.slice(0, 7));
  const [selectedDay, setSelectedDay] = useState<string>(snapshot.studyDay);

  const cal = useMemo(() => buildJourneyCalendarMonth(save, monthKey), [save, monthKey]);
  const activeCell: JourneyCalendarCell | undefined =
    cal.cells.find((c) => c.day === selectedDay) ?? cal.cells.find((c) => c.isToday);

  const shiftMonth = (delta: number) => {
    const [y, m] = monthKey.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
    setMonthKey(`${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`);
  };

  return (
    <div className="space-y-4" data-testid="observatory-journey-calendar">
      <div className="obs-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#7dd3fc] flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" /> Living Journey Calendar · Rollover {String(snapshot.rituals.rolloverHour).padStart(2, '0')}:00
            </div>
            <h2 className="text-lg font-bold mt-0.5">{cal.label}</h2>
          </div>

          <div className="flex items-center gap-2">
            <button type="button" onClick={() => shiftMonth(-1)} className="obs-pill-tab !p-1.5" aria-label="Previous month">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => setMonthKey(snapshot.studyDay.slice(0, 7))} className="obs-pill-tab !text-xs">
              Today
            </button>
            <button type="button" onClick={() => shiftMonth(1)} className="obs-pill-tab !p-1.5" aria-label="Next month">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Monthly Totals */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono">
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-2.5">
            <div className="text-[10px] obs-muted">ACTIVE DAYS</div>
            <div className="text-lg font-bold text-[#38bdf8]">{cal.activeDaysCount}</div>
          </div>
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-2.5">
            <div className="text-[10px] obs-muted">SEALED (3/4+)</div>
            <div className="text-lg font-bold text-[#34d399]">{cal.sealedDaysCount}</div>
          </div>
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-2.5">
            <div className="text-[10px] obs-muted">ENGAGED TIME</div>
            <div className="text-lg font-bold">{Math.round(cal.totalActiveSec / 60)}m</div>
          </div>
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-2.5">
            <div className="text-[10px] obs-muted">PROMPTS</div>
            <div className="text-lg font-bold">{cal.totalPrompts}</div>
          </div>
        </div>

        {/* Weekday Headers */}
        <div className="obs-cal-grid text-center text-[10px] font-mono obs-muted">
          {['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].map((d) => (
            <div key={d}>{d}</div>
          ))}
        </div>

        {/* 42-Cell Calendar Grid */}
        <div className="obs-cal-grid">
          {cal.cells.map((cell) => (
            <button
              key={cell.day}
              type="button"
              data-testid={`cal-day-${cell.day}`}
              onClick={() => {
                setSelectedDay(cell.day);
                onFocus({
                  focusId: `cal_${cell.day}`,
                  studio: 'calendar',
                  title: `Study Day ${cell.day}`,
                  summaryMetrics: {
                    Prompts: cell.promptsTotal,
                    EngagedMin: Math.round(cell.activeSec / 60),
                    Clean: cell.cleanCount,
                    Status: cell.sealed ? 'Sealed' : cell.hasRestSeal ? 'Rest Seal' : cell.promptsTotal > 0 ? 'Active' : 'Quiet',
                  },
                  sampleSize: cell.promptsTotal,
                  provenance: cell.provenance === 'backfilled_estimate' ? 'backfilled_estimate' : cell.provenance === 'mixed' ? 'mixed' : 'recorded',
                });
              }}
              className={`obs-cal-cell density-${cell.densityLevel} ${!cell.inCurrentMonth ? 'is-out' : ''} ${
                cell.isToday ? 'is-today' : ''
              } ${selectedDay === cell.day ? 'is-selected' : ''} ${cell.hasRestSeal ? 'is-rest' : ''} ${
                cell.provenance === 'backfilled_estimate' ? 'is-backfill' : ''
              }`}
            >
              <div className="flex items-center justify-between w-full text-[10px] font-mono">
                <span className="font-bold">{cell.dayOfMonth}</span>
                {cell.sealed && <span className="text-[#34d399]" title="Day Sealed">印</span>}
              </div>
              <div className="flex items-center justify-between w-full mt-1">
                <span className="font-[var(--font-jp)] text-[10px] text-[#7dd3fc]" lang="ja">
                  {cell.glyphs.join('')}
                </span>
                {cell.promptsTotal > 0 && (
                  <span className="text-[9px] font-mono obs-muted">{cell.promptsTotal}</span>
                )}
              </div>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[10px] font-mono obs-muted pt-1">
          <span>金 Mode 1 Forge</span>
          <span>墨 Fude 筆</span>
          <span>話 Living</span>
          <span>採 Field Archive</span>
          <span>極 Kiwami</span>
          <span>休 Rest Seal</span>
          <span>Hatched = Legacy Backfill</span>
        </div>
      </div>

      {/* Clicked Day Forensic Breakdown */}
      {activeCell && (
        <div className="obs-card space-y-2.5" data-testid="calendar-day-detail">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-mono uppercase obs-muted">Day Forensic Log · {activeCell.provenance}</div>
              <h3 className="text-sm font-bold">{activeCell.day}</h3>
            </div>
            {!activeCell.isFuture &&
              activeCell.promptsTotal === 0 &&
              !activeCell.hasRestSeal &&
              snapshot.rituals.restSeals > 0 && (
                <button
                  type="button"
                  onClick={() => onUpdateSave((prev) => applyRestSealToDay(prev, activeCell.day))}
                  className="obs-pill-tab is-active !text-[11px]"
                >
                  Apply Rest Seal ({snapshot.rituals.restSeals} left)
                </button>
              )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
            <div className="rounded-lg bg-white/[0.03] p-2.5">Engaged: <strong>{Math.round(activeCell.activeSec / 60)}m</strong></div>
            <div className="rounded-lg bg-white/[0.03] p-2.5">Prompts: <strong>{activeCell.promptsTotal}</strong></div>
            <div className="rounded-lg bg-white/[0.03] p-2.5 text-emerald-300">Clean: <strong>{activeCell.cleanCount}</strong></div>
            <div className="rounded-lg bg-white/[0.03] p-2.5 text-rose-300">Misses: <strong>{activeCell.failedCount}</strong></div>
          </div>
        </div>
      )}
    </div>
  );
};

// =============================================================================
// 3. SEVEN-FACET MASTERY PORTFOLIO & CAPABILITY WAYMARKS (道標)
// =============================================================================
export const PortfolioAndWaymarksView: React.FC<PanelProps> = ({
  save,
  events,
  snapshot,
  onUpdateSave,
  onFocus,
  onLaunch,
}) => {
  const [ceremonyWaymarkId, setCeremonyWaymarkId] = useState<string | null>(null);
  const p = snapshot.portfolio;
  const ceremonyWm = p.waymarks.find((w) => w.id === ceremonyWaymarkId);

  const handleClaim = (waymarkId: string) => {
    const res = claimCapabilityWaymark(save, waymarkId, events);
    if (!res.claimed) return;
    onUpdateSave(() => res.save);
    playSound('learned');
    speakAiriVoice(res.claimed.airiMemoryJp, { emotion: 'happy', voisonaPresetId: 'rare_praise', force: true });
    setCeremonyWaymarkId(waymarkId);
  };

  return (
    <div className="space-y-5" data-testid="observatory-portfolio-view">
      {/* Seven-Facet Portfolio Overview */}
      <div className="obs-card grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
        <div className="md:col-span-5">
          <DualPolygonRadarSvg
            facets={p.facets}
            onSelectFacet={(f) => {
              const entry = p.facets.find((x) => x.facet === f)!;
              onFocus({
                focusId: `port_${f}`,
                studio: 'portfolio',
                title: `${entry.meta.label} · ${entry.tierLabel}`,
                summaryMetrics: {
                  DemonstratedReach: entry.demonstratedReach,
                  EstimatedReadiness: entry.estimatedReadiness,
                  NextGoal: entry.nextTierGoal ?? 'Apex',
                },
                sampleSize: entry.sampleCount,
                provenance: 'recorded',
                confidenceNote: entry.meta.description,
              });
            }}
          />
        </div>
        <div className="md:col-span-7 space-y-2.5">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#7dd3fc]">
              Seven-Facet Mastery Portfolio · Capability-First Progression
            </div>
            <h2 className="text-lg font-bold mt-0.5">
              Demonstrated Japanese Capabilities &amp; Real-World Milestones
            </h2>
          </div>
          {p.facets.map((f) => (
            <div key={f.facet} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium flex items-center gap-1.5">
                  <span className="font-[var(--font-jp)] font-bold" style={{ color: f.meta.accentHex }} lang="ja">
                    {f.meta.kanji}
                  </span>
                  {f.meta.label}
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.06] obs-muted">
                    {f.tierLabel}
                  </span>
                </span>
                <span className="font-mono text-[11px]">
                  <strong>{f.demonstratedReach}</strong> reach · {f.estimatedReadiness} ready
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${Math.max(4, f.progressToNextPct)}%`, backgroundColor: f.meta.accentHex }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Capability Waymarks (道標) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold">Capability Waymarks (道標)</h3>
            <p className="text-xs obs-muted">
              {p.claimedWaymarksCount}/{p.waymarks.length} claimed · Each Waymark mints a permanent AI.RI Breakthrough Memory
            </p>
          </div>
          {p.unclaimedWaymarksCount > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-emerald-500/18 border border-emerald-500/40 text-xs font-mono text-emerald-200">
              {p.unclaimedWaymarksCount} Ready to Claim
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {p.waymarks.map((w) => {
            const pct = Math.min(100, Math.round((w.current / Math.max(1, w.goal)) * 100));
            return (
              <div
                key={w.id}
                data-testid={`waymark-${w.id}`}
                onClick={() =>
                  onFocus({
                    focusId: `waymark_${w.id}`,
                    studio: 'portfolio',
                    title: `Waymark · ${w.title}`,
                    summaryMetrics: { Progress: `${w.current}/${w.goal}`, Status: w.claimed ? 'Claimed' : w.unlocked ? 'Ready' : 'In Progress' },
                    sampleSize: w.current,
                    provenance: 'recorded',
                    confidenceNote: w.requirementText,
                    recommendedAction: { label: 'Train This Capability', reason: w.requirementText, target: w.launchTarget },
                  })
                }
                className={`obs-card is-clickable space-y-2.5 ${
                  w.claimed
                    ? 'border-emerald-500/35'
                    : w.unlocked
                      ? 'border-amber-400/55 bg-amber-500/[0.05]'
                      : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-mono uppercase" style={{ color: w.accentHex }}>
                      {w.jpTitle} · {w.facet}
                    </div>
                    <h4 className="text-sm font-bold">{w.title}</h4>
                  </div>
                  <span className="font-mono text-xs font-bold">
                    {w.claimed ? <Check className="w-4 h-4 text-emerald-400" /> : `${Math.min(w.current, w.goal)}/${w.goal}`}
                  </span>
                </div>
                <p className="text-xs obs-muted">{w.requirementText}</p>
                <ProgressiveFluxBar
                  value={pct}
                  showLabel={false}
                  size="xs"
                  tone={w.claimed ? 'emerald' : w.unlocked ? 'amber' : 'flux'}
                />
                <div className="flex items-center justify-between pt-1">
                  {w.unlocked && !w.claimed ? (
                    <button
                      type="button"
                      data-testid={`claim-waymark-${w.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleClaim(w.id);
                      }}
                      className="obs-pill-tab is-active !text-[11px]"
                    >
                      <Award className="w-3.5 h-3.5" /> Claim Waymark Ceremony
                    </button>
                  ) : w.claimed ? (
                    <button
                      type="button"
                      data-sfx="custom"
                      onClick={(e) => {
                        e.stopPropagation();
                        speakAiriVoice(w.airiMemoryJp, { emotion: 'happy', voisonaPresetId: 'rare_praise', force: true });
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-mono text-[#7dd3fc] hover:underline cursor-pointer"
                    >
                      <Volume2 className="w-3 h-3" /> Replay AI.RI Memory
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onLaunch(w.launchTarget);
                      }}
                      className="text-[11px] font-mono obs-muted hover:text-white cursor-pointer"
                    >
                      Train capability →
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Waymark Claim Ceremony Modal */}
      {ceremonyWm && (
        <div className="obs-slideover-backdrop !items-center !justify-center p-4" onClick={() => setCeremonyWaymarkId(null)}>
          <div
            className="w-full max-w-md rounded-2xl bg-[#07070a] border border-amber-400/50 p-6 text-center space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-amber-300">
              Capability Waymark Sealed · {ceremonyWm.jpTitle}
            </div>
            <h3 className="text-2xl font-bold">{ceremonyWm.title}</h3>
            <p className="font-[var(--font-jp)] text-sm text-[#7dd3fc]" lang="ja">
              {ceremonyWm.airiMemoryJp}
            </p>
            <p className="text-xs obs-muted">{ceremonyWm.airiMemoryEn}</p>
            <button type="button" onClick={() => setCeremonyWaymarkId(null)} className="obs-pill-tab is-active">
              Preserve in AI.RI Memories
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// =============================================================================
// 4. FROZEN HERITAGE CRESTS VAULT (伝承の紋章 — RANKS I-XII PRESERVED)
// =============================================================================
export const HeritageCrestsVaultView: React.FC<PanelProps> = ({
  snapshot,
  onUpdateSave,
}) => {
  const h = snapshot.portfolio.heritage;
  return (
    <div className="space-y-4" data-testid="observatory-heritage-view">
      <div className="obs-card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#f5d076] flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5" /> Frozen Commemorative Archive · 伝承の紋章
            </div>
            <h2 className="text-lg font-bold mt-0.5">Heritage Crests &amp; Preserved Honors</h2>
            <p className="text-xs obs-muted mt-0.5">
              Heritage Crests commemorate earlier ranks. Earned honors, titles, Auras, and memories remain intact forever while forward progression celebrates demonstrated Japanese capabilities.
            </p>
          </div>
          <div className="text-right font-mono text-xs">
            <div className="text-[#f5d076] font-bold">Frozen at Rank {h.frozenAtRank} / 12</div>
            <div className="obs-muted text-[10px]">Archived Legacy Ledger: {h.preservedLegacyXp.toLocaleString()}</div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 pt-2">
          {h.earnedProfiles.map((prof) => {
            const equipped = prof.rankNumber === h.equippedCrestRank;
            return (
              <button
                key={prof.rankNumber}
                type="button"
                onClick={() => onUpdateSave((prev) => setEquippedHeritageCrestRank(prev, prof.rankNumber))}
                className={`rounded-xl border p-3 flex flex-col items-center text-center gap-2 cursor-pointer transition-colors ${
                  equipped
                    ? 'bg-amber-500/12 border-amber-400/60'
                    : 'bg-white/[0.03] border-white/[0.08] hover:border-white/[0.2]'
                }`}
              >
                <MasteryRankCrest profile={prof} size="sm" />
                <div>
                  <div className="text-xs font-bold">{prof.title}</div>
                  <div className="font-[var(--font-jp)] text-[10px] obs-muted" lang="ja">{prof.japaneseTitle}</div>
                  {equipped && <div className="text-[9px] font-mono text-amber-300 mt-0.5">EQUIPPED CREST</div>}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Preserved Titles */}
      <div className="obs-card space-y-2.5">
        <h3 className="text-sm font-bold">Preserved Titles &amp; Commemorative Honors</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {h.preservedTitles.map((t) => (
            <div
              key={t.id}
              className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs ${
                t.earned
                  ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
                  : 'bg-white/[0.02] border-white/[0.07] obs-muted'
              }`}
            >
              <span className="font-semibold">{t.label}</span>
              <span className="font-mono text-[10px]">{t.detail}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
