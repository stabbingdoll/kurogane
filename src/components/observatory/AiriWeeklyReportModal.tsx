import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Compass,
  Flame,
  Search,
  Sparkles,
  TrendingUp,
  Volume2,
  X,
} from 'lucide-react';
import { getAiriSpriteUrl } from '../../engine/airiFormula';
import { loadAura2CardTuning } from '../../engine/aura2Engine';
import { playSound } from '../../engine/soundEngine';
import {
  buildAiriWeeklyLearningReport,
  type WeeklyItemReliabilityStatus,
} from '../../engine/weeklyReportEngine';
import type { PlayerSaveData } from '../../types/kanji';
import type { ActiveLaunchTarget, LedgerEventV2 } from '../../types/lifelongProfile';
import {
  isJapaneseSpeechSupported,
  speakAiriVoice,
  speakJapanese,
} from '../../utils/japaneseSpeech';
import { AuraEvolutionCard } from '../ui/AuraEvolutionCard';
import { ProgressiveFluxBar } from '../ui/ProgressiveFluxBar';

interface AiriWeeklyReportModalProps {
  save: PlayerSaveData;
  ledgerEvents?: readonly LedgerEventV2[];
  onClose: () => void;
  onLaunchTarget: (target: ActiveLaunchTarget) => void;
}

type ReportAct = 'overview' | 'kanji' | 'words' | 'focus';

const ACT_ORDER: ReportAct[] = ['overview', 'kanji', 'words', 'focus'];

const STATUS_STYLE: Record<
  WeeklyItemReliabilityStatus,
  { badge: string; border: string; bar: string }
> = {
  breakthrough: {
    badge: 'bg-emerald-500/18 border-emerald-400/45 text-emerald-200',
    border: 'border-emerald-500/30',
    bar: '#34d399',
  },
  reliable: {
    badge: 'bg-sky-500/18 border-sky-400/45 text-sky-200',
    border: 'border-sky-500/25',
    bar: '#38bdf8',
  },
  developing: {
    badge: 'bg-amber-500/16 border-amber-400/40 text-amber-200',
    border: 'border-amber-500/25',
    bar: '#f59e0b',
  },
  needs_focus: {
    badge: 'bg-rose-500/18 border-rose-400/45 text-rose-200',
    border: 'border-rose-500/35',
    bar: '#fb7185',
  },
  exposure_only: {
    badge: 'bg-slate-500/18 border-slate-400/35 text-slate-200',
    border: 'border-white/[0.10]',
    bar: '#94a3b8',
  },
};

/**
 * Betterment 2.0 #13: AI.RI-Hosted Cinematic Weekly Learning Report.
 * Multi-act animated presentation reviewing EVERY kanji (with live Aura cards) and EVERY word
 * practiced over the past 7 study days, strictly grounded in recorded ledger evidence.
 * Always open with zero prerequisites.
 */
export const AiriWeeklyReportModal: React.FC<AiriWeeklyReportModalProps> = ({
  save,
  ledgerEvents = [],
  onClose,
  onLaunchTarget,
}) => {
  const report = useMemo(
    () => buildAiriWeeklyLearningReport(save, ledgerEvents),
    [save, ledgerEvents]
  );
  const cardTuning = useMemo(() => loadAura2CardTuning(), []);

  const [act, setAct] = useState<ReportAct>('overview');
  const [kanjiFilter, setKanjiFilter] = useState<'all' | WeeklyItemReliabilityStatus>('all');
  const [kanjiQuery, setKanjiQuery] = useState('');
  const [wordFilter, setWordFilter] = useState<'all' | WeeklyItemReliabilityStatus>('all');
  const [wordQuery, setWordQuery] = useState('');
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        playSound('modalClose');
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const actIdx = ACT_ORDER.indexOf(act);
  const goPrevAct = () => {
    if (actIdx > 0) {
      playSound('uiClick');
      setAct(ACT_ORDER[actIdx - 1]);
    }
  };
  const goNextAct = () => {
    if (actIdx < ACT_ORDER.length - 1) {
      playSound('uiClick');
      setAct(ACT_ORDER[actIdx + 1]);
    }
  };

  const filteredKanji = useMemo(() => {
    const q = kanjiQuery.trim().toLowerCase();
    return report.kanjiReviews.filter((item) => {
      if (kanjiFilter !== 'all' && item.status !== kanjiFilter) return false;
      if (!q) return true;
      return (
        item.char.includes(q) ||
        item.meaning.toLowerCase().includes(q) ||
        item.primaryReading.includes(q) ||
        item.airiComment.toLowerCase().includes(q)
      );
    });
  }, [report.kanjiReviews, kanjiFilter, kanjiQuery]);

  const filteredWords = useMemo(() => {
    const q = wordQuery.trim().toLowerCase();
    return report.wordReviews.filter((item) => {
      if (wordFilter !== 'all' && item.status !== wordFilter) return false;
      if (!q) return true;
      return (
        item.surface.includes(q) ||
        item.reading.includes(q) ||
        item.meaning.toLowerCase().includes(q)
      );
    });
  }, [report.wordReviews, wordFilter, wordQuery]);

  const airiOutfit = save.airiMemory?.preferredOutfit ?? 'tactical_operator';
  const airiSprite = getAiriSpriteUrl(airiOutfit, report.airiMood);
  const maxDayPrompts = Math.max(
    6,
    ...report.dailySeries.map((d) => Math.max(d.promptsTotal, d.cleanCount + d.assistedCount + d.failedCount))
  );
  const activeDayDetail =
    hoveredDayIdx !== null ? report.dailySeries[hoveredDayIdx] : report.dailySeries[report.dailySeries.length - 1];

  const handleLaunch = (target: ActiveLaunchTarget) => {
    playSound('uiClick');
    onClose();
    onLaunchTarget(target);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AI.RI Weekly Learning Report"
      data-testid="airi-weekly-report-modal"
      className="fixed inset-0 z-[120] flex items-center justify-center p-2 sm:p-5 bg-black/82 backdrop-blur-xl animate-fade-in"
      onClick={() => {
        playSound('modalClose');
        onClose();
      }}
    >
      <div
        className="relative w-full max-w-6xl max-h-[92vh] rounded-[24px] bg-gradient-to-b from-[#0b0e18] via-[#070910] to-[#05060a] border border-[#7dd3fc]/28 shadow-[0_32px_120px_-24px_rgba(56,189,248,0.35)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Ambient Top Aurora Edge */}
        <div
          aria-hidden="true"
          className="h-[3px] w-full bg-gradient-to-r from-[#38bdf8] via-[#c084fc] to-[#f5d076] shrink-0"
        />

        {/* Cinematic Stage Header */}
        <header className="px-4 sm:px-6 py-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3 shrink-0 bg-[#080b13]/90">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative w-11 h-11 rounded-2xl overflow-hidden border border-[#7dd3fc]/40 bg-[#0d1322] shrink-0">
              <img
                src={airiSprite}
                alt="AI.RI Shirokami"
                className="w-full h-full object-cover object-top scale-110"
              />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-[0.16em] text-[#7dd3fc] font-semibold">
                  <Sparkles className="w-3 h-3 text-[#f5d076]" />
                  AI.RI Weekly Learning Report · 週間報告
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-white/[0.06] border border-white/[0.1] text-[#cbd5e1]">
                  {report.weekRangeLabel}
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-bold text-white truncate">
                Your 7-Day Japanese Journey with AI.RI
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isJapaneseSpeechSupported() && (
              <button
                type="button"
                data-testid="weekly-report-voice-btn"
                onClick={() =>
                  speakAiriVoice(report.airiJpOpening, {
                    emotion: report.airiMood === 'gentle_care' ? 'whisper' : 'normal',
                    voisonaPresetId: report.baseBriefing.voisonaPresetId,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#38bdf8]/14 hover:bg-[#38bdf8]/24 border border-[#38bdf8]/35 text-xs font-semibold text-[#bae6fd] cursor-pointer transition-colors"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Hear AI.RI</span>
              </button>
            )}
            <button
              type="button"
              data-testid="weekly-report-close-btn"
              onClick={() => {
                playSound('modalClose');
                onClose();
              }}
              aria-label="Close Weekly Report"
              className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.12] text-[#cbd5e1] hover:text-white cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* 4-Act Cinematic Navigation Bar */}
        <nav
          aria-label="Weekly report chapters"
          className="px-4 sm:px-6 py-2.5 border-b border-white/[0.07] bg-[#06080f] flex items-center gap-2 overflow-x-auto shrink-0"
        >
          {[
            { id: 'overview' as const, label: '1. Weekly Pulse', icon: Activity },
            {
              id: 'kanji' as const,
              label: `2. Kanji Showcase (${report.kanjiReviews.length})`,
              icon: Sparkles,
            },
            {
              id: 'words' as const,
              label: `3. Words & Vocab (${report.wordReviews.length})`,
              icon: BookOpen,
            },
            { id: 'focus' as const, label: '4. Strengths & Next Focus', icon: Compass },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = act === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`weekly-report-act-${tab.id}`}
                onClick={() => {
                  playSound('uiClick');
                  setAct(tab.id);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition-all cursor-pointer ${
                  active
                    ? 'bg-white text-black border-white shadow-lg shadow-white/10'
                    : 'bg-white/[0.04] hover:bg-white/[0.09] text-[#cbd5e1] border-white/[0.09]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Scrollable Stage Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
          {/* =============================================================== */}
          {/* ACT 1: WEEKLY OVERVIEW, AI.RI BRIEFING & 7-DAY PULSE GRAPH      */}
          {/* =============================================================== */}
          {act === 'overview' && (
            <div data-testid="weekly-report-overview-panel" className="space-y-5 animate-fade-up">
              {/* AI.RI Host Opening Stage */}
              <div className="rounded-2xl bg-gradient-to-br from-[#0e1526] via-[#0a0f1c] to-[#0b0915] border border-[#38bdf8]/30 p-4 sm:p-5 flex flex-col md:flex-row items-start md:items-center gap-4">
                <div className="relative w-24 h-28 sm:w-28 sm:h-32 rounded-2xl overflow-hidden border border-[#7dd3fc]/35 bg-[#070a12] shrink-0 shadow-lg shadow-[#38bdf8]/15">
                  <img
                    src={airiSprite}
                    alt="AI.RI Host"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="font-[var(--font-jp)] text-sm sm:text-base font-medium text-[#bae6fd] leading-relaxed" lang="ja">
                    「{report.airiJpOpening}」
                  </div>
                  <p className="text-xs sm:text-sm text-[#e2e8f0] leading-relaxed">
                    {report.airiEnSummary}
                  </p>
                  <p
                    data-testid="weekly-report-trend-note"
                    className="text-[11px] font-mono text-[#7dd3fc]/90"
                  >
                    {report.airiHonestyNote}
                  </p>
                </div>
              </div>

              {/* 4 Headline KPI Tiles */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-2xl bg-[#090c14] border border-emerald-500/25 p-4 space-y-1">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Verified Clean Recalls
                  </div>
                  <div className="text-2xl sm:text-3xl font-mono font-bold text-white tabular-nums">
                    {report.headlineStats.cleanRecalls}
                  </div>
                  <div className="text-[11px] text-[#94a3b8]">
                    {report.headlineStats.cleanAccuracyPct}% clean · {report.headlineStats.assistedOrRecovered} assisted · {report.headlineStats.misses} missed
                  </div>
                </div>

                <div className="rounded-2xl bg-[#090c14] border border-[#38bdf8]/25 p-4 space-y-1">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#7dd3fc] flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    Study Rhythm
                  </div>
                  <div className="text-2xl sm:text-3xl font-mono font-bold text-white tabular-nums">
                    {report.headlineStats.activeDays}/7{' '}
                    <span className="text-sm font-normal text-[#94a3b8]">days</span>
                  </div>
                  <div className="text-[11px] text-[#94a3b8]">
                    {report.headlineStats.engagedMinutes} engaged min · {report.headlineStats.dailyGoalsCompleted}/{report.headlineStats.dailyGoalsTarget} daily goals hit
                  </div>
                </div>

                <div className="rounded-2xl bg-[#090c14] border border-[#f5d076]/25 p-4 space-y-1">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#fde68a] flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5" />
                    Weekly EXP Meter
                  </div>
                  <div className="text-2xl sm:text-3xl font-mono font-bold text-[#f5d076] tabular-nums">
                    {report.headlineStats.weeklyPct}%
                  </div>
                  <div className="text-[11px] text-[#94a3b8]">
                    {report.headlineStats.dailyGoalsCompleted}/{report.headlineStats.dailyGoalsTarget} dailies · {report.headlineStats.weeklyExp} / {report.headlineStats.weeklyExpTarget} EXP
                  </div>
                </div>

                <div className="rounded-2xl bg-[#090c14] border border-purple-500/25 p-4 space-y-1">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5" />
                    Lexical Reach
                  </div>
                  <div className="text-2xl sm:text-3xl font-mono font-bold text-white tabular-nums">
                    {report.headlineStats.kanjiPracticedCount}{' '}
                    <span className="text-sm font-normal text-[#94a3b8]">kanji</span>
                  </div>
                  <div className="text-[11px] text-[#94a3b8]">
                    + {report.headlineStats.wordsPracticedCount} Japanese words · {report.headlineStats.delayedRecallsPassed} delayed recalls
                  </div>
                </div>
              </div>

              {/* Interactive 7-Day Activity & Accuracy Graph */}
              <div className="rounded-2xl bg-[#080b12] border border-white/[0.09] p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-[#7dd3fc]">
                      7-Day Study Volume &amp; Clean Accuracy
                    </div>
                    <div className="text-xs text-[#94a3b8] mt-0.5">
                      Hover or inspect any day to view verified cleans, assisted retries, misses, and Daily EXP.
                    </div>
                  </div>
                  {activeDayDetail && (
                    <div className="px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/[0.09] text-[11px] font-mono text-[#e2e8f0]">
                      <strong className="text-white">{activeDayDetail.shortLabel}</strong> ({activeDayDetail.day.slice(5)}):{' '}
                      <span className="text-emerald-300">{activeDayDetail.cleanCount} clean</span> ·{' '}
                      <span className="text-amber-300">{activeDayDetail.assistedCount} assisted</span> ·{' '}
                      <span className="text-rose-300">{activeDayDetail.failedCount} missed</span> ·{' '}
                      <span className="text-[#7dd3fc]">{activeDayDetail.dailyExp} EXP</span>
                    </div>
                  )}
                </div>

                <div className="w-full overflow-x-auto">
                  <svg
                    viewBox="0 0 700 190"
                    className="w-full min-w-[460px] h-44"
                    role="img"
                    aria-label="7-day activity and accuracy graph"
                  >
                    {/* Subtle horizontal guide lines */}
                    {[0, 0.5, 1].map((frac, idx) => (
                      <line
                        key={idx}
                        x1={32}
                        x2={680}
                        y1={148 - frac * 116}
                        y2={148 - frac * 116}
                        stroke="rgba(255,255,255,0.07)"
                        strokeDasharray="3 4"
                      />
                    ))}

                    {/* Stacked bars per day */}
                    {report.dailySeries.map((pt, i) => {
                      const cx = 78 + i * 90;
                      const barW = 34;
                      const totalH = (pt.promptsTotal / maxDayPrompts) * 112;
                      const cleanH = (pt.cleanCount / maxDayPrompts) * 112;
                      const assistH = (pt.assistedCount / maxDayPrompts) * 112;
                      const failH = Math.max(0, totalH - cleanH - assistH);
                      const isHovered = hoveredDayIdx === i;

                      return (
                        <g
                          key={pt.day}
                          onMouseEnter={() => setHoveredDayIdx(i)}
                          onMouseLeave={() => setHoveredDayIdx(null)}
                          className="cursor-pointer"
                        >
                          <rect
                            x={cx - 32}
                            y={18}
                            width={64}
                            height={155}
                            rx={10}
                            fill={isHovered ? 'rgba(56,189,248,0.08)' : 'transparent'}
                          />
                          {/* Clean segment */}
                          {cleanH > 0 && (
                            <rect
                              x={cx - barW / 2}
                              y={148 - cleanH}
                              width={barW}
                              height={Math.max(3, cleanH)}
                              rx={4}
                              fill="#34d399"
                              fillOpacity={0.85}
                            />
                          )}
                          {/* Assisted segment */}
                          {assistH > 0 && (
                            <rect
                              x={cx - barW / 2}
                              y={148 - cleanH - assistH}
                              width={barW}
                              height={Math.max(2, assistH)}
                              rx={3}
                              fill="#f59e0b"
                              fillOpacity={0.78}
                            />
                          )}
                          {/* Missed segment */}
                          {failH > 0 && (
                            <rect
                              x={cx - barW / 2}
                              y={148 - cleanH - assistH - failH}
                              width={barW}
                              height={Math.max(2, failH)}
                              rx={3}
                              fill="#fb7185"
                              fillOpacity={0.78}
                            />
                          )}
                          {/* Empty day baseline dot */}
                          {pt.promptsTotal === 0 && (
                            <rect
                              x={cx - barW / 2}
                              y={144}
                              width={barW}
                              height={4}
                              rx={2}
                              fill="rgba(255,255,255,0.12)"
                            />
                          )}
                          {/* Daily goal star badge */}
                          {pt.goalComplete && (
                            <circle cx={cx} cy={22} r={4} fill="#f5d076" />
                          )}
                          <text
                            x={cx}
                            y={166}
                            textAnchor="middle"
                            fill={isHovered ? '#ffffff' : '#94a3b8'}
                            fontSize="11"
                            fontFamily="ui-monospace, monospace"
                          >
                            {pt.shortLabel}
                          </text>
                          <text
                            x={cx}
                            y={180}
                            textAnchor="middle"
                            fill="#64748b"
                            fontSize="9.5"
                            fontFamily="ui-monospace, monospace"
                          >
                            {pt.dailyExp}e
                          </text>
                        </g>
                      );
                    })}

                    {/* Clean accuracy polyline overlay */}
                    {(() => {
                      const activePts = report.dailySeries
                        .map((pt, i) =>
                          pt.promptsTotal > 0
                            ? { x: 78 + i * 90, y: 148 - (pt.accuracyPct / 100) * 112, acc: pt.accuracyPct }
                            : null
                        )
                        .filter((p): p is { x: number; y: number; acc: number } => Boolean(p));
                      if (activePts.length === 0) return null;
                      const pathD = activePts
                        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
                        .join(' ');
                      return (
                        <g>
                          {activePts.length >= 2 && (
                            <path
                              d={pathD}
                              fill="none"
                              stroke="#7dd3fc"
                              strokeWidth={2.2}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          )}
                          {activePts.map((p, idx) => (
                            <circle
                              key={idx}
                              cx={p.x}
                              cy={p.y}
                              r={4}
                              fill="#0b1220"
                              stroke="#7dd3fc"
                              strokeWidth={2}
                            />
                          ))}
                        </g>
                      );
                    })()}
                  </svg>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-[10.5px] font-mono text-[#94a3b8]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400" /> Clean Recall
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" /> Assisted / Recovered
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-rose-400" /> Missed
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full border-2 border-[#7dd3fc]" /> Clean Accuracy %
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#f5d076]" /> 100% Daily Goal Hit
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* ACT 2: EVERY PRACTICED KANJI SHOWCASE (WITH LIVE AURA CARDS!)   */}
          {/* =============================================================== */}
          {act === 'kanji' && (
            <div data-testid="weekly-report-kanji-panel" className="space-y-4 animate-fade-up">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ['all', `All (${report.kanjiReviews.length})`],
                      [
                        'breakthrough',
                        `Breakthrough (${report.kanjiReviews.filter((k) => k.status === 'breakthrough').length})`,
                      ],
                      [
                        'reliable',
                        `Reliable (${report.kanjiReviews.filter((k) => k.status === 'reliable').length})`,
                      ],
                      [
                        'needs_focus',
                        `Needs Focus (${report.kanjiReviews.filter((k) => k.status === 'needs_focus').length})`,
                      ],
                      [
                        'exposure_only',
                        `Guided / Exposure (${report.kanjiReviews.filter((k) => k.status === 'exposure_only').length})`,
                      ],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setKanjiFilter(key)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border cursor-pointer transition-colors ${
                        kanjiFilter === key
                          ? 'bg-white text-black border-white font-semibold'
                          : 'bg-white/[0.04] hover:bg-white/[0.09] text-[#cbd5e1] border-white/[0.09]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-56">
                  <Search className="w-3.5 h-3.5 text-[#7c879c] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={kanjiQuery}
                    onChange={(e) => setKanjiQuery(e.target.value)}
                    placeholder="Filter kanji or meaning..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-black/50 border border-white/[0.12] focus:border-[#38bdf8]/60 focus:outline-none text-xs text-white placeholder:text-[#64748b]"
                  />
                </div>
              </div>

              {filteredKanji.length === 0 ? (
                <div className="rounded-2xl bg-[#090c14] border border-white/[0.09] p-8 text-center space-y-3">
                  <p className="text-sm text-[#cbd5e1]">
                    {report.kanjiReviews.length === 0
                      ? 'No kanji practiced in the last 7 days yet. Complete a Mode 1 or Fude session and every kanji will appear here with its live Aura card and AI.RI review.'
                      : 'No kanji match your active filter.'}
                  </p>
                  {report.kanjiReviews.length === 0 && (
                    <button
                      type="button"
                      onClick={() => handleLaunch({ kind: 'mode1', stage: save.lastPlayedStage })}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-black text-xs font-bold cursor-pointer"
                    >
                      <span>Start Mode 1 Session</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                  {filteredKanji.map((item) => {
                    const st = STATUS_STYLE[item.status];
                    return (
                      <article
                        key={item.char}
                        data-testid={`weekly-kanji-review-${item.char}`}
                        className={`rounded-2xl bg-[#080b13] border ${st.border} p-3.5 flex items-start gap-3.5`}
                      >
                        <div className="shrink-0">
                          <AuraEvolutionCard
                            char={item.char}
                            meaning={item.meaning}
                            reading={item.primaryReading}
                            tiers={item.auraTiers}
                            tuning={cardTuning}
                            width={108}
                            height={138}
                            compact
                          />
                        </div>

                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <div className="flex items-baseline gap-2 min-w-0">
                              <span className="text-base font-bold text-white truncate">
                                {item.meaning}
                              </span>
                              {item.primaryReading && (
                                <span
                                  className="text-xs font-[var(--font-jp)] text-[#9bb0d4]"
                                  lang="ja"
                                >
                                  {item.primaryReading}
                                </span>
                              )}
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-mono border shrink-0 ${st.badge}`}
                            >
                              {item.statusLabel}
                            </span>
                          </div>

                          {/* Recorded Stats Pills */}
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                            <span className="px-2 py-0.5 rounded bg-emerald-500/12 text-emerald-300">
                              {item.cleanCount} clean
                            </span>
                            {item.assistedCount > 0 && (
                              <span className="px-2 py-0.5 rounded bg-amber-500/12 text-amber-200">
                                {item.assistedCount} assisted
                              </span>
                            )}
                            {item.failedCount > 0 && (
                              <span className="px-2 py-0.5 rounded bg-rose-500/12 text-rose-200">
                                {item.failedCount} missed
                              </span>
                            )}
                            {item.studiosTouched.map((studio) => (
                              <span
                                key={studio}
                                className="px-1.5 py-0.5 rounded bg-white/[0.05] text-[#94a3b8]"
                              >
                                {studio}
                              </span>
                            ))}
                          </div>

                          {/* AI.RI Individual Kanji Comment */}
                          <p
                            data-testid={`weekly-kanji-comment-${item.char}`}
                            className="text-xs text-[#d6dfec] leading-relaxed"
                          >
                            {item.airiComment}
                          </p>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <div className="flex flex-wrap gap-1">
                              {item.improvedDetails.slice(0, 2).map((d) => (
                                <span
                                  key={d}
                                  className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300"
                                >
                                  {d}
                                </span>
                              ))}
                              {item.struggledDetails.slice(0, 2).map((d) => (
                                <span
                                  key={d}
                                  className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-200"
                                >
                                  {d}
                                </span>
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleLaunch(item.recommendedLaunch)}
                              className="text-[10.5px] font-mono text-[#7dd3fc] hover:text-white cursor-pointer shrink-0"
                            >
                              Practice →
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* =============================================================== */}
          {/* ACT 3: EVERY PRACTICED WORD & EXPRESSION SHOWCASE               */}
          {/* =============================================================== */}
          {act === 'words' && (
            <div data-testid="weekly-report-words-panel" className="space-y-4 animate-fade-up">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ['all', `All (${report.wordReviews.length})`],
                      [
                        'breakthrough',
                        `Strong (${report.wordReviews.filter((w) => w.status === 'breakthrough').length})`,
                      ],
                      [
                        'reliable',
                        `Reliable (${report.wordReviews.filter((w) => w.status === 'reliable').length})`,
                      ],
                      [
                        'needs_focus',
                        `Needs Focus (${report.wordReviews.filter((w) => w.status === 'needs_focus').length})`,
                      ],
                      [
                        'exposure_only',
                        `Exposure / Saved (${report.wordReviews.filter((w) => w.status === 'exposure_only').length})`,
                      ],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setWordFilter(key)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border cursor-pointer transition-colors ${
                        wordFilter === key
                          ? 'bg-white text-black border-white font-semibold'
                          : 'bg-white/[0.04] hover:bg-white/[0.09] text-[#cbd5e1] border-white/[0.09]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-56">
                  <Search className="w-3.5 h-3.5 text-[#7c879c] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={wordQuery}
                    onChange={(e) => setWordQuery(e.target.value)}
                    placeholder="Filter Japanese word..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-black/50 border border-white/[0.12] focus:border-[#38bdf8]/60 focus:outline-none text-xs text-white placeholder:text-[#64748b]"
                  />
                </div>
              </div>

              {filteredWords.length === 0 ? (
                <div className="rounded-2xl bg-[#090c14] border border-white/[0.09] p-8 text-center space-y-3">
                  <p className="text-sm text-[#cbd5e1]">
                    {report.wordReviews.length === 0
                      ? 'No Japanese vocabulary words recorded this week yet. Practice words in Typing Bar 2.0, Living Japanese, or Field Archive to see every word reviewed here.'
                      : 'No words match your active filter.'}
                  </p>
                  {report.wordReviews.length === 0 && (
                    <button
                      type="button"
                      onClick={() => handleLaunch({ kind: 'living' })}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-black text-xs font-bold cursor-pointer"
                    >
                      <span>Open Living Japanese</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredWords.map((w) => {
                    const st = STATUS_STYLE[w.status];
                    return (
                      <article
                        key={w.id}
                        data-testid={`weekly-word-review-${w.surface}`}
                        className={`rounded-2xl bg-[#080b13] border ${st.border} p-4 space-y-2`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-baseline gap-2 min-w-0">
                            <span
                              className="text-lg font-[var(--font-jp)] font-bold text-white"
                              lang="ja"
                            >
                              {w.surface}
                            </span>
                            {w.reading && (
                              <span
                                className="text-xs font-[var(--font-jp)] text-[#7dd3fc]"
                                lang="ja"
                              >
                                ({w.reading})
                              </span>
                            )}
                            {w.senseLabel && (
                              <span className="px-1.5 py-0.5 rounded bg-[#38bdf8]/15 border border-[#38bdf8]/30 text-[10px] font-mono text-[#bae6fd]">
                                {w.senseLabel}
                              </span>
                            )}
                            {isJapaneseSpeechSupported() && (
                              <button
                                type="button"
                                onClick={() =>
                                  speakJapanese(w.reading || w.surface, {
                                    voisonaPresetId: 'dictionary_crisp',
                                    speechKind: 'isolated_vocab',
                                  })
                                }
                                title={`Pronounce ${w.surface}`}
                                className="p-1 rounded hover:bg-white/10 text-[#7dd3fc] cursor-pointer"
                              >
                                <Volume2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-mono border shrink-0 ${st.badge}`}
                          >
                            {w.statusLabel}
                          </span>
                        </div>

                        <div className="text-xs font-medium text-[#cbd5e1]">{w.meaning}</div>

                        <ProgressiveFluxBar
                          value={w.status === 'exposure_only' ? 18 : w.accuracyPct}
                          showLabel={false}
                          size="xs"
                          tone={
                            w.status === 'breakthrough' || w.status === 'reliable'
                              ? 'emerald'
                              : w.status === 'needs_focus'
                                ? 'amber'
                                : 'flux'
                          }
                        />

                        <p
                          data-testid={`weekly-word-comment-${w.surface}`}
                          className="text-xs text-[#b4bfd2] leading-relaxed"
                        >
                          {w.airiComment}
                        </p>

                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-[#8d98ad]">
                          <span className="text-emerald-300">{w.cleanCount} clean</span>
                          <span>·</span>
                          <span className="text-rose-300">{w.failedCount} missed</span>
                          {w.sources.map((s) => (
                            <span
                              key={s}
                              className="px-1.5 py-0.5 rounded bg-white/[0.05] text-[#94a3b8]"
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* =============================================================== */}
          {/* ACT 4: STRENGTHS, STRUGGLES & ACTIONABLE NEXT FOCUS             */}
          {/* =============================================================== */}
          {act === 'focus' && (
            <div data-testid="weekly-report-focus-panel" className="space-y-5 animate-fade-up">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* What Became More Reliable */}
                <div className="rounded-2xl bg-[#07110d] border border-emerald-500/28 p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.14em] text-emerald-300 font-semibold">
                    <Award className="w-4 h-4" />
                    <span>What Became More Reliable</span>
                  </div>
                  {report.strengths.length > 0 ? (
                    <div className="space-y-2.5">
                      {report.strengths.map((s) => (
                        <div
                          key={s.id}
                          className="rounded-xl bg-black/35 border border-emerald-500/20 p-3 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-white">{s.title}</span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/18 text-emerald-200 shrink-0">
                              {s.metricBadge}
                            </span>
                          </div>
                          <p className="text-xs text-[#cbd5e1] leading-relaxed">{s.detail}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[#94a3b8]">
                      Complete a few clean unaided recalls this week and AI.RI will highlight your strongest breakthroughs here.
                    </p>
                  )}
                </div>

                {/* What Still Caused Friction */}
                <div className="rounded-2xl bg-[#13080c] border border-rose-500/28 p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.14em] text-rose-300 font-semibold">
                    <Flame className="w-4 h-4" />
                    <span>Friction Points to Stabilize</span>
                  </div>
                  {report.struggles.length > 0 ? (
                    <div className="space-y-2.5">
                      {report.struggles.map((s) => (
                        <div
                          key={s.id}
                          className="rounded-xl bg-black/35 border border-rose-500/20 p-3 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-white">{s.title}</span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-rose-500/18 text-rose-200 shrink-0">
                              {s.metricBadge}
                            </span>
                          </div>
                          <p className="text-xs text-[#cbd5e1] leading-relaxed">{s.detail}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[#94a3b8]">
                      No major friction spikes logged this week. Maintain light spaced reviews to keep recall effortless.
                    </p>
                  )}
                </div>
              </div>

              {/* Next Week Focus Recommendations */}
              <div className="space-y-2.5">
                <div className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-[#7dd3fc]">
                  AI.RI Next-Week Focus Plan
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {report.nextSteps.map((step) => (
                    <div
                      key={step.id}
                      className="rounded-2xl bg-[#080b13] border border-white/[0.10] p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <h3 className="text-sm font-bold text-white leading-snug">{step.title}</h3>
                        <p className="text-xs text-[#94a3b8] leading-relaxed">{step.reason}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleLaunch(step.launchTarget)}
                        className="w-full inline-flex items-center justify-between px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.14] text-xs font-semibold text-white cursor-pointer transition-colors"
                      >
                        <span style={{ color: step.accentHex }}>{step.actionLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Act Controls */}
        <footer className="px-4 sm:px-6 py-3 border-t border-white/[0.08] bg-[#06080f] flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            disabled={actIdx === 0}
            onClick={goPrevAct}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.12] disabled:opacity-35 border border-white/[0.12] text-xs font-semibold text-white cursor-pointer disabled:cursor-not-allowed"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Previous Act</span>
          </button>

          <span className="text-[11px] font-mono text-[#7c879c]">
            Act {actIdx + 1} of {ACT_ORDER.length}
          </span>

          {actIdx < ACT_ORDER.length - 1 ? (
            <button
              type="button"
              data-testid="weekly-report-next-act-btn"
              onClick={goNextAct}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-[#e2e8f0] text-black text-xs font-bold cursor-pointer"
            >
              <span>Next Act</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                playSound('modalClose');
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-[#041410] text-xs font-bold cursor-pointer"
            >
              <span>Done Reviewing</span>
              <CheckCircle2 className="w-3.5 h-3.5" />
            </button>
          )}
        </footer>
      </div>
    </div>
  );
};
