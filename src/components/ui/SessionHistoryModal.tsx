import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Flame,
  History,
  Lightbulb,
  Sparkles,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { STAGE_METADATA } from '../../data/kanjiCatalog';
import { IMMERSION_SNIPPETS } from '../../data/livingImmersionData';
import { allRoutes as livingRoutes } from '../../data/livingPlans';
import { labels as livingStepLabels } from '../../engine/livingJapanese';
import { wordBank as livingWordBank } from '../../engine/livingIndex';
import {
  AIRI_MOOD_META,
  AIRI_OUTFITS,
  getAiriSpriteUrl,
} from '../../engine/airiFormula';
import { AIRI_HISTORY_OPEN_LINES, pickFreshAiriVoiceLine } from '../../engine/airiLivingVoices';
import { useColorMode } from '../../engine/colorMode';
import { getLivingOverviewStats } from '../../engine/livingBridge';
import { speakAiriVoice } from '../../utils/japaneseSpeech';
import { playSound } from '../../engine/soundEngine';
import { GameMode, PlayerSaveData, SessionRecord } from '../../types/kanji';

interface SessionHistoryModalProps {
  save: PlayerSaveData;
  onClose: () => void;
  onInspectKanji?: (char: string) => void;
}

type ModeFilter = 'all' | 'living' | GameMode;

const MODE_LABELS: Record<GameMode, { label: string; color: string }> = {
  mode1: { label: 'Mode 1 · Kanji Forge', color: '#38bdf8' },
  mode2: { label: 'Mode 2 · Story Fill', color: '#f472b6' },
  mode2_5: { label: 'Mode 2.5 · Reverse', color: '#a855f7' },
  specialized: { label: 'Specialized Rescue', color: '#f59e0b' },
  mode3: { label: 'Mode 3 · Kiwami', color: '#f5d076' },
  fude_dojo: { label: 'Mode 4 · Fude Dojo', color: '#e63946' },
};

function gradeAccent(grade?: string): string {
  if (!grade) return '#9aa5ba';
  if (grade === 'S+' || grade === 'S') return '#f5d076';
  if (grade === 'A') return '#68e6b0';
  if (grade === 'B') return '#38bdf8';
  if (grade === 'C') return '#c084fc';
  return '#fb7185';
}

function formatDuration(sec?: number): string {
  if (!sec || sec <= 0) return '—';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

function formatTimestamp(ts: number): string {
  try {
    const d = new Date(ts);
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function SessionHistoryModal({
  save,
  onClose,
  onInspectKanji,
}: SessionHistoryModalProps) {
  const { resolvedTheme } = useColorMode();
  const isLight = resolvedTheme === 'light';
  const livingStats = useMemo(() => getLivingOverviewStats(save), [save]);
  const [filter, setFilter] = useState<ModeFilter>(() =>
    (save.sessions ?? []).length === 0 && (save.living?.history.length ?? 0) > 0 ? 'living' : 'all'
  );

  useEffect(() => {
    const line = pickFreshAiriVoiceLine('history_open', AIRI_HISTORY_OPEN_LINES);
    const timer = window.setTimeout(() => {
      speakAiriVoice(line.text, {
        emotion: line.emotion,
        voisonaPresetId: line.voisonaPresetId,
      });
    }, 220);
    return () => window.clearTimeout(timer);
  }, []);

  const airiMemory = save.airiMemory;
  const preferredOutfit = airiMemory?.preferredOutfit ?? 'tactical_operator';
  const sessions = save.sessions ?? [];
  const hasLivingTelemetry =
    livingStats.routesStarted > 0 ||
    livingStats.immersionRead > 0 ||
    livingStats.vocabAttempted > 0 ||
    (airiMemory?.livingSummary?.sessionsCompleted ?? 0) > 0;

  const filteredSessions = useMemo(() => {
    if (filter === 'all') return sessions;
    return sessions.filter((s) => s.mode === filter);
  }, [sessions, filter]);

  const overview = useMemo(() => {
    const total = sessions.length;
    const avgScore =
      total > 0 ? Math.round(sessions.reduce((sum, s) => sum + s.averageScore, 0) / total) : 0;
    const totalRounds = sessions.reduce((sum, s) => sum + s.rounds, 0);
    const totalXp = sessions.reduce((sum, s) => sum + (s.xpEarned ?? 0), 0);
    const sGrades = sessions.filter((s) => s.grade === 'S+' || s.grade === 'S').length;
    return { total, avgScore, totalRounds, totalXp, sGrades };
  }, [sessions]);

  const airiArchiveSummary = useMemo(() => {
    if (sessions.length === 0 && !hasLivingTelemetry) {
      return {
        mood: 'idle_deadpan' as const,
        jp: '「記録待機中。」',
        en: 'No sessions archived yet. Finish a Mode 1, Mode 2, Rescue, or Living Studio run and I will log every grade, slip, and breakthrough here.',
      };
    }
    if (sessions.length === 0 && hasLivingTelemetry) {
      return {
        mood: 'quiet_approve' as const,
        jp: '「実践記録を確認。」',
        en: `Living Studio active: ${livingStats.routesCompleted}/${livingStats.totalRoutes} routes completed, ${livingStats.immersionRead} i+1 immersion reads, and ${livingStats.independentSteps} unaided steps recorded.${livingStats.topWeaknesses[0] ? ` Keep an eye on ${livingStats.topWeaknesses[0].label}.` : ''}`,
      };
    }
    const latest = sessions[0];
    const livingNote = hasLivingTelemetry
      ? ` Living Studio: ${livingStats.routesCompleted}/${livingStats.totalRoutes} routes · ${livingStats.immersionRead} i+1 reads.`
      : '';
    if (latest.airiDebrief) {
      return {
        mood: latest.airiDebrief.mood,
        jp: latest.airiDebrief.jpLead,
        en: `Latest set (${MODE_LABELS[latest.mode].label}): ${latest.airiDebrief.enBody}${livingNote}`,
      };
    }
    return {
      mood: 'idle_deadpan' as const,
      jp: overview.avgScore >= 85 ? '「記録照合済み。」' : '「観測継続中。」',
      en: `${overview.total} sessions archived (${overview.avgScore} avg pts across ${overview.totalRounds} cards).${livingNote} I am tracking your pace, hints, and recurring slips automatically.`,
    };
  }, [sessions, overview, hasLivingTelemetry, livingStats]);

  return (
    <div
      data-testid="session-history-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Session History & AI.RI Archive"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-fade-up"
      onClick={onClose}
    >
      <div
        className={`relative w-full max-w-4xl max-h-[88vh] flex flex-col rounded-[20px] border overflow-hidden shadow-2xl ${
          isLight
            ? 'bg-white border-slate-200 text-slate-900'
            : 'bg-[#06070c] border-white/[0.14] text-white'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Cyan-Violet Hairline */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-6 right-6 h-[1.5px]"
          style={{
            background: 'linear-gradient(90deg, transparent, #38bdf8, #a855f7, transparent)',
          }}
        />

        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-[10px] bg-[#38bdf8]/15 border border-[#38bdf8]/40 flex items-center justify-center shrink-0">
              <History className="w-4 h-4 text-[#38bdf8]" />
            </div>
            <div className="min-w-0">
              <h2 className="font-[var(--font-display)] text-lg font-bold truncate">
                Session History &amp; AI.RI Telemetry Archive
              </h2>
              <p className="text-xs text-[#8f99ad] truncate">
                Cross-session grades, debrief remarks, and Living Studio logs ({sessions.length} runs
                {livingStats.recentEvents.length > 0 ? ` · ${livingStats.recentEvents.length} Living events` : ''})
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="close-session-history-btn"
            aria-label="Close Session History"
            onClick={() => {
              playSound('modalClose');
              onClose();
            }}
            className="p-2 rounded-[10px] bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.10] text-[#cfd6e3] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* AI.RI Cross-Session Analyst Banner */}
          <div className="rounded-[16px] border border-[#38bdf8]/25 bg-[#090d16]/90 p-4 flex flex-col sm:flex-row items-center sm:items-start gap-4">
            <div
              className="relative shrink-0 flex items-center justify-center transition-[width,height] duration-200"
              style={{
                width: 'clamp(92px, calc(6.75rem * var(--kurogane-chibi-scale, 1)), 176px)',
                height: 'clamp(92px, calc(6.75rem * var(--kurogane-chibi-scale, 1)), 176px)',
              }}
            >
              <div
                aria-hidden="true"
                className="absolute inset-1 rounded-full blur-lg"
                style={{ background: AIRI_MOOD_META[airiArchiveSummary.mood].auraColor }}
              />
              <img
                src={getAiriSpriteUrl(preferredOutfit, airiArchiveSummary.mood)}
                alt={`AI.RI (${AIRI_OUTFITS[preferredOutfit].name})`}
                className={`relative z-10 w-full h-full object-contain ${AIRI_MOOD_META[airiArchiveSummary.mood].animClass}`}
              />
            </div>

            <div className="min-w-0 flex-1 space-y-1.5 text-center sm:text-left">
              <div className="flex flex-wrap items-center justify-center sm:justify-between gap-2">
                <span className="font-[var(--font-jp)] text-xs font-semibold text-[#7dd3fc]" lang="ja">
                  白神 アイリ · {airiArchiveSummary.jp}
                </span>
                <span className="text-[10px] font-mono text-[#8994a9]">
                  Best Clean Streak: {airiMemory?.bestCleanStreak ?? 0}× · Fast Slips: {airiMemory?.totalFastSlips ?? 0} · Hints: {airiMemory?.totalHintsGiven ?? 0}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#dce3f0] leading-relaxed">
                {airiArchiveSummary.en}
              </p>

              {/* Top Recurring Confusions (if observed) */}
              {airiMemory && airiMemory.recurringConfusions.length > 0 && (
                <div className="pt-1 flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#fbbf24]">
                    Watched Traps:
                  </span>
                  {airiMemory.recurringConfusions.slice(0, 5).map((c) => (
                    <button
                      key={`${c.char}_${c.confusedWith}`}
                      type="button"
                      onClick={() => onInspectKanji?.(c.char)}
                      className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-[#f59e0b]/12 border border-[#f59e0b]/35 text-[#fde68a] hover:bg-[#f59e0b]/22 cursor-pointer"
                    >
                      「{c.char}」 ≠ {c.confusedWith} ({c.count}×)
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Lifetime KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-[12px] border border-white/[0.08] bg-[#08090f] p-3">
              <div className="text-[11px] text-[#8994a9]">Archived Runs</div>
              <div className="font-mono text-xl font-bold text-white mt-0.5">{overview.total}</div>
            </div>
            <div className="rounded-[12px] border border-white/[0.08] bg-[#08090f] p-3">
              <div className="text-[11px] text-[#8994a9]">Avg Session Score</div>
              <div className="font-mono text-xl font-bold text-[#68e6b0] mt-0.5">
                {overview.avgScore} pts
              </div>
            </div>
            <div className="rounded-[12px] border border-white/[0.08] bg-[#08090f] p-3">
              <div className="text-[11px] text-[#8994a9]">S / S+ Ranks</div>
              <div className="font-mono text-xl font-bold text-[#f5d076] mt-0.5">
                {overview.sGrades}
              </div>
            </div>
            <div className="rounded-[12px] border border-white/[0.08] bg-[#08090f] p-3">
              <div className="text-[11px] text-[#8994a9]">Logged XP</div>
              <div className="font-mono text-xl font-bold text-[#7dd3fc] mt-0.5">
                +{(overview.totalXp + livingStats.totalLivingXp).toLocaleString()}
              </div>
            </div>
          </div>

          {/* Living Japanese Telemetry Snapshot */}
          {hasLivingTelemetry && (
            <div
              data-testid="session-history-living-telemetry"
              className={`rounded-[14px] border p-3.5 space-y-2 ${
                isLight
                  ? 'border-[#059669]/30 bg-[#ecfdf5]'
                  : 'border-[#34d399]/25 bg-[#071110]/90'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`text-xs font-semibold ${
                    isLight ? 'text-[#065f46]' : 'text-[#a7f3d0]'
                  }`}
                >
                  Living Japanese Studio Telemetry
                </span>
                <span
                  className={`text-[10.5px] font-mono tabular-nums ${
                    isLight ? 'text-[#047857]' : 'text-[#6ee7b7]'
                  }`}
                >
                  +{livingStats.totalLivingXp} practice XP
                </span>
              </div>
              <div
                className={`flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono ${
                  isLight ? 'text-[#064e3b]' : 'text-[#d1fae5]'
                }`}
              >
                <span>
                  {livingStats.routesCompleted}/{livingStats.totalRoutes} routes
                </span>
                <span>
                  {livingStats.immersionRead}/{livingStats.immersionTotal} i+1 read
                </span>
                <span>{livingStats.independentSteps} unaided steps</span>
                <span>{livingStats.vocabIndependent} unaided vocab</span>
                {livingStats.dueReturns > 0 && (
                  <span className={isLight ? 'text-[#b45309]' : 'text-[#fde68a]'}>
                    {livingStats.dueReturns} recall due
                  </span>
                )}
              </div>
              {livingStats.topWeaknesses.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span
                    className={`text-[10px] font-mono uppercase tracking-wider ${
                      isLight ? 'text-[#b45309]' : 'text-[#fbbf24]'
                    }`}
                  >
                    Active Grammar Traps:
                  </span>
                  {livingStats.topWeaknesses.map((w) => (
                    <span
                      key={w.tag}
                      className={`px-2 py-0.5 rounded-full text-[10.5px] font-mono border ${
                        isLight
                          ? 'bg-[#fef3c7] border-[#d97706]/35 text-[#92400e]'
                          : 'bg-[#f59e0b]/12 border-[#f59e0b]/35 text-[#fde68a]'
                      }`}
                    >
                      {w.label} ({w.misses - w.recoveries}×)
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Mode Filter Bar */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `Arena Runs (${sessions.length})` },
                { id: 'living', label: `Living (${livingStats.recentEvents.length})` },
                { id: 'mode1', label: 'Mode 1' },
                { id: 'mode2', label: 'Mode 2' },
                { id: 'mode2_5', label: 'Mode 2.5' },
                { id: 'specialized', label: 'Rescue' },
                { id: 'mode3', label: 'Kiwami' },
              ] as Array<{ id: ModeFilter; label: string }>
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`session-history-tab-${tab.id}`}
                  data-sfx="custom"
                  onClick={() => {
                    playSound('uiClick');
                    setFilter(tab.id);
                  }}
                  className={`px-3 py-1.5 rounded-[8px] text-xs font-mono border transition-colors cursor-pointer ${
                    active
                      ? tab.id === 'living'
                        ? 'bg-[#34d399]/20 border-[#34d399]/55 text-white font-semibold'
                        : 'bg-[#38bdf8]/20 border-[#38bdf8]/55 text-white font-semibold'
                      : 'bg-white/[0.03] hover:bg-white/[0.08] border-white/[0.09] text-[#9aa5ba]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Living Japanese Chronological Evidence Timeline OR Session Cards List */}
          {filter === 'living' ? (
            livingStats.recentEvents.length === 0 ? (
              <div className="rounded-[14px] border border-dashed border-white/[0.12] p-8 text-center text-sm text-[#8f99ad]">
                No Living Japanese studio events logged yet. Complete a conversation step, delayed recall, or i+1 immersion read to see it here.
              </div>
            ) : (
              <div className="space-y-2.5" data-testid="session-history-living-list">
                {livingStats.recentEvents.map((ev) => {
                  const isImm = ev.activity === 'immersion';
                  const isVocab = ev.activity === 'vocab';
                  const routeId = !isImm && !isVocab ? ev.itemId.split('/')[0] : '';
                  const routeObj = routeId ? livingRoutes.find((r) => r.id === routeId) : undefined;
                  const snId = isImm ? ev.itemId.replace(/\/immersion$/, '') : '';
                  const snippetObj = snId ? IMMERSION_SNIPPETS.find((s) => s.id === snId) : undefined;
                  const vocabObj = isVocab ? livingWordBank.get(ev.itemId) : undefined;
                  const title =
                    ev.activity === 'immersion'
                      ? `i+1 Immersion · ${snippetObj?.title ?? snId}`
                      : ev.activity === 'vocab'
                        ? `Word Recall · ${vocabObj?.word ?? ev.itemId}`
                        : `${routeObj?.title ?? routeId} · ${livingStepLabels[ev.activity]}`;
                  const outcomeColor =
                    ev.outcome === 'independent'
                      ? '#34d399'
                      : ev.outcome === 'assisted' || ev.outcome === 'recovered'
                        ? '#38bdf8'
                        : ev.outcome === 'studied'
                          ? '#c084fc'
                          : '#fb7185';
                  return (
                    <article
                      key={ev.id}
                      data-testid="session-history-living-item"
                      className="rounded-[13px] border border-white/[0.09] bg-[#080d0d] px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase"
                            style={{
                              color: outcomeColor,
                              backgroundColor: `${outcomeColor}18`,
                              border: `1px solid ${outcomeColor}44`,
                            }}
                          >
                            {ev.outcome}
                          </span>
                          <span className="text-sm font-semibold text-white truncate">{title}</span>
                        </div>
                        <div className="text-[11px] font-mono text-[#8994a9] flex flex-wrap items-center gap-2">
                          <span>{formatTimestamp(ev.timestamp)}</span>
                          <span>· Try {ev.attemptCount}</span>
                          {ev.elapsedMs > 0 && <span>· {formatDuration(Math.round(ev.elapsedMs / 1000))}</span>}
                          {ev.aids.length > 0 && <span>· aids: {ev.aids.join(', ')}</span>}
                        </div>
                      </div>
                      <span className="text-xs font-mono font-semibold text-[#6ee7b7] shrink-0">
                        +{ev.xp} XP
                      </span>
                    </article>
                  );
                })}
              </div>
            )
          ) : filteredSessions.length === 0 ? (
            <div className="rounded-[14px] border border-dashed border-white/[0.12] p-8 text-center text-sm text-[#8f99ad]">
              No completed runs recorded under this filter yet.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredSessions.map((session: SessionRecord) => {
                const modeInfo = MODE_LABELS[session.mode];
                const stageMeta = STAGE_METADATA[session.stage];
                const gColor = gradeAccent(session.grade);
                const debrief = session.airiDebrief;
                const debriefOutfit = debrief?.outfitId ?? preferredOutfit;

                return (
                  <article
                    key={session.id}
                    data-testid="session-history-item"
                    className="rounded-[14px] border border-white/[0.09] bg-[#080a10] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-11 h-11 rounded-[10px] border flex items-center justify-center font-mono text-lg font-black shrink-0"
                          style={{
                            borderColor: `${gColor}55`,
                            backgroundColor: `${gColor}16`,
                            color: gColor,
                          }}
                        >
                          {session.grade ?? '—'}
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className="text-xs font-semibold"
                              style={{ color: modeInfo.color }}
                            >
                              {modeInfo.label}
                            </span>
                            <span className="text-[11px] font-mono text-[#8994a9]">
                              · {stageMeta.title.split(' · ')[0]}
                            </span>
                            <span className="text-[11px] font-mono text-[#7c869b]">
                              · {formatTimestamp(session.timestamp)}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2.5 mt-1 text-xs font-mono text-[#cfd6e3]">
                            <span>{session.averageScore} avg pts</span>
                            <span className="text-[#68e6b0]">
                              {session.perfectCount}/{session.rounds} flawless
                            </span>
                            {typeof session.xpEarned === 'number' && session.xpEarned > 0 && (
                              <span className="text-[#f5d076]">+{session.xpEarned} XP</span>
                            )}
                            {typeof session.durationSec === 'number' && (
                              <span className="inline-flex items-center gap-1 text-[#8994a9]">
                                <Clock className="w-3 h-3" />
                                {formatDuration(session.durationSec)}
                              </span>
                            )}
                            {typeof session.hintsUsed === 'number' && session.hintsUsed > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-[#7dd3fc]">
                                <Lightbulb className="w-3 h-3" />
                                {session.hintsUsed}
                              </span>
                            )}
                            {typeof session.fastSlips === 'number' && session.fastSlips > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-[#fda4af]">
                                <Zap className="w-3 h-3" />
                                {session.fastSlips} slip{session.fastSlips === 1 ? '' : 's'}
                              </span>
                            )}
                            {(session.lostCount ?? 0) > 0 && (
                              <span className="text-[#fb7185]">{session.lostCount} lost</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Saved AI.RI Debrief Remark */}
                    {debrief && (
                      <div className="rounded-[11px] border border-[#38bdf8]/20 bg-[#0b101b]/85 px-3 py-2.5 flex items-center gap-3">
                        <img
                          src={getAiriSpriteUrl(debriefOutfit, debrief.mood)}
                          alt="AI.RI debrief"
                          className="w-11 h-11 object-contain shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className="font-[var(--font-jp)] text-xs font-semibold"
                              style={{ color: AIRI_MOOD_META[debrief.mood].accentHex }}
                              lang="ja"
                            >
                              {debrief.jpLead}
                            </span>
                            {debrief.tag && (
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-white/[0.06] text-[#9aa5ba]">
                                {debrief.tag}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#cfd6e3] mt-0.5 leading-snug">
                            {debrief.enBody}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Clickable Kanji Highlights */}
                    {session.kanjiHighlights && session.kanjiHighlights.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {session.kanjiHighlights.map((h, i) => {
                          const isClean = !h.lost && h.wrongAttempts === 0;
                          return (
                            <button
                              key={`${h.char}_${i}`}
                              type="button"
                              title={`Inspect 「${h.char}」 (${h.meaning}) — ${h.score} pts`}
                              onClick={() => onInspectKanji?.(h.char)}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[7px] border text-xs cursor-pointer transition-colors ${
                                h.lost
                                  ? 'bg-[#f43f5e]/12 border-[#f43f5e]/35 text-[#fda4af] hover:bg-[#f43f5e]/22'
                                  : isClean
                                    ? 'bg-[#2ec486]/12 border-[#2ec486]/35 text-[#8ff2c6] hover:bg-[#2ec486]/22'
                                    : 'bg-[#f59e0b]/12 border-[#f59e0b]/35 text-[#fde68a] hover:bg-[#f59e0b]/22'
                              }`}
                            >
                              <span className="font-[var(--font-kanji)] font-semibold" lang="ja">
                                {h.char}
                              </span>
                              <span className="text-[10px] opacity-85">{h.meaning}</span>
                              {h.lost ? (
                                <XCircle className="w-2.5 h-2.5" />
                              ) : isClean ? (
                                <CheckCircle2 className="w-2.5 h-2.5" />
                              ) : (
                                <Flame className="w-2.5 h-2.5" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-white/[0.08] flex items-center justify-between text-xs text-[#8994a9] shrink-0">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#38bdf8]" />
            Click any highlighted kanji chip to open its Aura 2.0 &amp; Lexicon profile
          </span>
          <button
            type="button"
            onClick={() => {
              playSound('modalClose');
              onClose();
            }}
            className="squircle-btn px-4 py-1.5 text-xs font-semibold bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-white cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
