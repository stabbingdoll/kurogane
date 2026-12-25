import { requirements, trialSize } from '../../engine/masteryCareer';
import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Check,
  Compass,
  Flame,
  Layers,
  Lock,
  Play,
  Sparkles,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { ALL_KANJI } from '../../data/kanjiCatalog';
import { useColorMode } from '../../engine/colorMode';
import {
  deriveSessionGrade,
  MASTERY_RANK_PROFILES,
  MasteryRankProfile,
  MasteryTelemetrySnapshot,
} from '../../engine/masteryRanks';
import { GameMode, StageNumber } from '../../types/kanji';
import { MasteryRankCrest } from './MasteryRankCrest';
import { TelemetryModalTab } from './Profile2TelemetryStrip';

interface TelemetryCommandModalProps {
  initialTab: TelemetryModalTab;
  snapshot: MasteryTelemetrySnapshot;
  dailyStreak: number;
  selectedStage: StageNumber;
  onClose: () => void;
  onOpenCodex: (focusChar?: string | null, initialTab?: 'kanji' | 'lexicon') => void;
  onOpenAuraShowcase: () => void;
  onSelectStage: (stage: StageNumber) => void;
  onStartMode3?: (stage: StageNumber) => void;
  onPreviewRankUp: (fromProfile: MasteryRankProfile, toProfile: MasteryRankProfile) => void;
}

const MODE_LABELS: Record<GameMode, string> = {
  mode1: 'Mode 1 · Forge',
  mode2: 'Mode 2.0 · Story',
  mode2_5: 'Mode 2.5 · Reverse',
  mode3: 'Mode 3 · Kiwami',
  fude_dojo: 'Mode 4 · Fude Dojo',
  specialized: 'Rescue Sprint',
};

function formatRelativeTime(timestamp: number): string {
  const diffMin = Math.max(0, Math.round((Date.now() - timestamp) / 60000));
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.round(diffHr / 24);
  return `${diffDay}d ago`;
}

/**
 * Interactive 4-Tab Kurogane Telemetry & Mastery Command Modal:
 * Opens when clicking any of the 4 cards in the top telemetry strip, surfacing
 * real progression, active Rank Perks, 12-Rank Cyberpunk Ascension Ladder,
 * Stage/Struggle analytics, Unified Lexicon & 17 Auras, and Kiwami Readiness + Session Grades.
 */
export const TelemetryCommandModal: React.FC<TelemetryCommandModalProps> = ({
  initialTab,
  snapshot,
  dailyStreak,
  selectedStage,
  onClose,
  onOpenCodex,
  onOpenAuraShowcase,
  onSelectStage,
  onStartMode3,
  onPreviewRankUp,
}) => {
  const { resolvedTheme } = useColorMode();
  const isLight = resolvedTheme === 'light';
  const [tab, setTab] = useState<TelemetryModalTab>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const { rankInfo, rankProfile, nextRankProfile } = snapshot;
  const rankAccent = isLight ? rankProfile.lightAccentHex : rankProfile.accentHex;

  const panelSurface = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-[#08080c] border-white/[0.14] text-white';
  const subCardSurface = isLight
    ? 'bg-slate-50/90 border-slate-200/90'
    : 'bg-white/[0.03] border-white/[0.09]';
  const mutedText = isLight ? 'text-slate-500' : 'text-[#a1a1aa]';
  const dividerBorder = isLight ? 'border-slate-200' : 'border-white/[0.08]';

  return (
    <div
      data-testid="telemetry-command-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Kurogane Mastery and Telemetry Command Center"
      onClick={onClose}
      className={`fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-5 overflow-y-auto backdrop-blur-md ${
        isLight ? 'bg-slate-950/40' : 'bg-black/80'
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-5xl max-h-[90vh] rounded-[12px] border flex flex-col overflow-hidden shadow-2xl animate-pop ${panelSurface}`}
      >
        {/* Top Neon Accent Line */}
        <div
          className="pointer-events-none h-[2px] w-full shrink-0"
          style={{
            background: `linear-gradient(90deg, transparent, ${rankAccent}, ${rankProfile.secondaryHex}, transparent)`,
          }}
        />

        {/* Modal Header + 4-Tab Bar */}
        <div className={`px-5 py-4 border-b ${dividerBorder} flex flex-wrap items-center justify-between gap-3 shrink-0`}>
          <div className="flex items-center gap-3 min-w-0">
            <MasteryRankCrest profile={rankProfile} size="sm" animated={false} />
            <div className="min-w-0">
              <div className="text-[10px] font-mono uppercase tracking-[0.18em]" style={{ color: rankAccent }}>
                Kurogane Neural Telemetry · Rank {String(rankProfile.rankNumber).padStart(2, '0')}
              </div>
              <h2 className="font-[var(--font-display)] text-lg sm:text-xl font-bold tracking-tight truncate">
                {tab === 'ranks' && 'Mastery Ranks & Active Perks'}
                {tab === 'kanji' && 'Kanji Atlas & Struggle Telemetry'}
                {tab === 'lexicon' && 'Lexicon Discovery & 10 Cosmic Auras (Aura 2.0)'}
                {tab === 'kiwami' && 'Kiwami Seals 「極」 & Session History'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div
              role="tablist"
              aria-label="Telemetry sections"
              className={`inline-flex items-center gap-1 p-1 rounded-[10px] border text-xs ${
                isLight ? 'bg-slate-100 border-slate-200' : 'bg-black border-white/[0.10]'
              }`}
            >
              {(
                [
                  { id: 'ranks', label: 'Ranks', Icon: Trophy },
                  { id: 'kanji', label: 'Kanji', Icon: BookOpen },
                  { id: 'lexicon', label: 'Lexicon & Auras', Icon: Sparkles },
                  { id: 'kiwami', label: 'Kiwami & Logs', Icon: Award },
                ] as const
              ).map((t) => {
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-testid={`telemetry-tab-${t.id}`}
                    data-keep-white={active && isLight ? 'true' : undefined}
                    onClick={() => setTab(t.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[7px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? isLight
                          ? 'bg-slate-900 text-white font-semibold'
                          : 'bg-white text-black font-semibold'
                        : isLight
                          ? 'text-slate-600 hover:text-slate-900'
                          : 'text-[#a1a1aa] hover:text-white'
                    }`}
                  >
                    <t.Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close telemetry command center"
              className={`p-2 rounded-[8px] border cursor-pointer transition-colors ${
                isLight
                  ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
                  : 'bg-white/[0.05] hover:bg-white/[0.12] border-white/[0.10] text-[#cfd6e3]'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {/* =============================================================== */}
          {/* TAB 1: MASTERY RANKS, ACTIVE PERKS & 12-TIER CYBER LADDER       */}
          {/* =============================================================== */}
          {tab === 'ranks' && (
            <>
              {/* Hero Active Rank Banner */}
              <div
                className={`relative rounded-[10px] border p-5 overflow-hidden ${subCardSurface}`}
                style={{ borderColor: `${rankAccent}44` }}
              >
                <div
                  className="pointer-events-none absolute -right-16 -top-16 w-64 h-64 rounded-full blur-3xl opacity-20"
                  style={{ background: `radial-gradient(circle, ${rankAccent}, transparent 70%)` }}
                />

                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
                  <div className="flex items-center gap-4">
                    <MasteryRankCrest profile={rankProfile} size="lg" animated />
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className="text-[10px] font-mono uppercase tracking-[0.18em] font-bold px-2 py-0.5 rounded-full border"
                          style={{
                            borderColor: `${rankAccent}55`,
                            color: rankAccent,
                            backgroundColor: `${rankAccent}18`,
                          }}
                        >
                          {rankProfile.tierBand} · Rank {rankProfile.rankNumber}/12
                        </span>
                        <span className={`font-[var(--font-jp)] text-xs font-semibold ${mutedText}`} lang="ja">
                          {rankProfile.japaneseTitle}
                        </span>
                      </div>
                      <h3 className="font-[var(--font-display)] text-2xl font-bold tracking-tight">
                        {rankProfile.title}
                      </h3>
                      <p className={`text-xs max-w-md leading-relaxed ${mutedText}`}>
                        {rankProfile.loreNote}
                      </p>
                      <div className="pt-1 flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-mono font-semibold border"
                          style={{
                            borderColor: `${rankAccent}55`,
                            color: rankAccent,
                            backgroundColor: `${rankAccent}16`,
                          }}
                        >
                          <Zap className="w-3.5 h-3.5" />
                          {rankProfile.perkTitle}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-mono text-[11px] border ${
                            isLight
                              ? 'bg-orange-50 border-orange-200 text-orange-700'
                              : 'bg-orange-500/12 border-orange-400/30 text-orange-300'
                          }`}
                        >
                          <Flame className="w-3 h-3" />
                          {dailyStreak > 0 ? `${dailyStreak}d Streak` : 'Day 1'}
                          {snapshot.streakBonusPct > 0 ? ` (+${snapshot.streakBonusPct}% XP)` : ''}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: XP & Preview Rank-Up FX */}
                  <div className="flex flex-col sm:items-end justify-between gap-3 shrink-0">
                    <div className="sm:text-right">
                      <div className={`font-mono tabular-nums text-2xl font-bold ${isLight ? 'text-amber-600' : 'text-[#f5d076]'}`}>
                        {rankInfo.currentXp.toLocaleString()} XP
                      </div>
                      <div className={`text-xs font-mono tabular-nums ${mutedText}`}>
                        {nextRankProfile
                          ? `LV ${snapshot.career.level} · ${rankInfo.progressPct}% to ${nextRankProfile.title}`
                          : 'Maximum Rank Achieved'}
                      </div>
                    </div>

                    <button
                      type="button"
                      data-testid="preview-rank-up-fx-btn"
                      onClick={() => {
                        const prev = MASTERY_RANK_PROFILES[Math.max(0, rankProfile.rankIndex - 1)];
                        const target = nextRankProfile ?? rankProfile;
                        onPreviewRankUp(nextRankProfile ? rankProfile : prev, target);
                      }}
                      data-keep-dark="true"
                      data-keep-white="true"
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold text-white cursor-pointer transition-transform active:scale-[0.98]"
                      style={{
                        background: `linear-gradient(90deg, ${rankAccent}, ${rankProfile.secondaryHex})`,
                        boxShadow: `0 6px 20px -6px ${rankAccent}88`,
                      }}
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      Preview Level-Up FX
                    </button>
                  </div>
                </div>

                {/* Progress Bar inside Hero */}
                <div className="relative z-10 mt-4 pt-3 border-t border-white/[0.08] space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                    <span>
                      Persistent perks · strongest per mode · +{Math.round((snapshot.rankMultiplier - 1) * 100)}% global ·{' '}
                      <strong style={{ color: rankAccent }}>{rankProfile.perkSummary}</strong>
                    </span>
                    <span style={{ color: rankAccent }} className="font-bold">
                      {rankInfo.progressPct}%
                    </span>
                  </div>
                  <div className={`h-2 w-full rounded-full overflow-hidden ${isLight ? 'bg-slate-200' : 'bg-white/[0.08]'}`}>
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${rankInfo.progressPct}%`,
                        background: `linear-gradient(90deg, ${rankAccent}, ${rankProfile.secondaryHex})`,
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* How Everything Feeds Your Mastery Rank (4-Mode Live Synergy Matrix) */}
              <div className="space-y-2">
                <div className={`text-[10px] font-mono uppercase tracking-[0.16em] ${mutedText}`}>
                  Live Mastery Synergy · How Every System Fuels Your Rank
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className={`rounded-[8px] border p-3.5 space-y-1.5 ${subCardSurface}`}>
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="inline-flex items-center gap-1.5">
                        <Flame className="w-3.5 h-3.5 text-[#e05246]" />
                        Mode 1 Forge
                      </span>
                      <span className="font-mono text-[11px] text-[#68e6b0]">
                        {snapshot.avgMode1Accuracy}% avg
                      </span>
                    </div>
                    <div className={`text-[11px] font-mono space-y-0.5 ${mutedText}`}>
                      <div>{snapshot.seenCount} seen · {snapshot.acquaintedCount} acquainted</div>
                      <div>{snapshot.fastSnapSolves} snap solves · {snapshot.forgeEntriesTotal} forged</div>
                    </div>
                  </div>

                  <div className={`rounded-[8px] border p-3.5 space-y-1.5 ${subCardSurface}`}>
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="inline-flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-[#38bdf8]" />
                        Mode 2 &amp; 2.5
                      </span>
                      <span className="font-mono text-[11px] text-[#38bdf8]">
                        {snapshot.mode2SolvedWordCount} words
                      </span>
                    </div>
                    <div className={`text-[11px] font-mono space-y-0.5 ${mutedText}`}>
                      <div>
                        Bayesian recall:{' '}
                        {snapshot.avgBayesianRecallPct > 0 ? `${snapshot.avgBayesianRecallPct}%` : '—'}
                      </div>
                      <div>
                        FSRS stability:{' '}
                        {snapshot.avgFsrsStabilityDays > 0 ? `${snapshot.avgFsrsStabilityDays}d` : '—'} ·{' '}
                        {snapshot.earnedMode25Count} M2.5
                      </div>
                    </div>
                  </div>

                  <div className={`rounded-[8px] border p-3.5 space-y-1.5 ${subCardSurface}`}>
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#c084fc]" />
                        Auras &amp; Lexicon
                      </span>
                      <span className="font-mono text-[11px] text-[#c084fc]">
                        {snapshot.unlockedAuraCount}/{snapshot.totalAuraTypes}
                      </span>
                    </div>
                    <div className={`text-[11px] font-mono space-y-0.5 ${mutedText}`}>
                      <div>{snapshot.evolvedKanjiCount} evolved · {snapshot.fusionKanjiCount} fusions</div>
                      <div>{snapshot.forgedLexiconCount} / {snapshot.lexiconTotal.toLocaleString()} manuscript</div>
                    </div>
                  </div>

                  <div className={`rounded-[8px] border p-3.5 space-y-1.5 ${subCardSurface}`}>
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="inline-flex items-center gap-1.5">
                        <Award className="w-3.5 h-3.5 text-[#f5d076]" />
                        Kiwami Crucible
                      </span>
                      <span className="font-mono text-[11px] text-[#f5d076]">
                        {snapshot.masteredCount} sealed
                      </span>
                    </div>
                    <div className={`text-[11px] font-mono space-y-0.5 ${mutedText}`}>
                      <div>{snapshot.kiwamiReadyCount} ready · {snapshot.topReadinessPct}% peak</div>
                      <div>{snapshot.zeroAidCleanSolves} zero-aid · {snapshot.totalSessions} sessions</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Complete 12-Rank Cyberpunk Ascension Ladder */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-[10px] font-mono uppercase tracking-[0.16em] ${mutedText}`}>
                    12-Rank Cyberpunk Forging Ladder · Click Any Rank to Preview Promotion FX
                  </span>
                  <span className={`text-[10px] font-mono ${mutedText}`}>
                    Unlocked: {rankProfile.rankNumber} / 12
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {MASTERY_RANK_PROFILES.map((tier) => {
                    const isCurrent = tier.rankIndex === rankProfile.rankIndex;
                    const isUnlocked = tier.rankIndex <= rankProfile.rankIndex;
                    const goals = requirements(tier.rankNumber);
                    const tierColor = isLight ? tier.lightAccentHex : tier.accentHex;

                    return (
                      <button
                        key={tier.rankNumber}
                        type="button"
                        onClick={() => {
                          const from =
                            MASTERY_RANK_PROFILES[Math.max(0, tier.rankIndex - 1)];
                          onPreviewRankUp(from, tier);
                        }}
                        className={`group relative rounded-[8px] border p-3 text-left flex items-center gap-3 cursor-pointer transition-all ${
                          isCurrent
                            ? isLight
                              ? 'bg-slate-50 shadow-sm'
                              : 'bg-white/[0.06]'
                            : isUnlocked
                              ? subCardSurface
                              : isLight
                                ? 'bg-slate-50/40 border-slate-200/70 opacity-75 hover:opacity-100'
                                : 'bg-white/[0.015] border-white/[0.06] opacity-70 hover:opacity-100'
                        }`}
                        style={
                          isCurrent
                            ? {
                                borderColor: `${tierColor}99`,
                                boxShadow: !isLight ? `0 0 24px -10px ${tierColor}88` : undefined,
                              }
                            : undefined
                        }
                      >
                        <MasteryRankCrest
                          profile={tier}
                          size="xs"
                          locked={!isUnlocked}
                          animated={isCurrent}
                        />

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-baseline gap-1.5 min-w-0">
                              <span className="font-mono text-[10px] font-bold" style={{ color: isUnlocked ? tierColor : undefined }}>
                                {String(tier.rankNumber).padStart(2, '0')}
                              </span>
                              <span className="text-xs font-semibold truncate">{tier.title}</span>
                              <span className={`font-[var(--font-jp)] text-[10px] shrink-0 ${mutedText}`} lang="ja">
                                {tier.japaneseTitle}
                              </span>
                            </div>

                            {isCurrent ? (
                              <span
                                className="px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase shrink-0"
                                style={{
                                  backgroundColor: `${tierColor}22`,
                                  color: tierColor,
                                }}
                              >
                                Current
                              </span>
                            ) : isUnlocked ? (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-mono text-[#34d399] shrink-0">
                                <Check className="w-3 h-3" />
                                Earned
                              </span>
                            ) : (
                              <span className={`inline-flex items-center gap-1 text-[10px] font-mono shrink-0 ${mutedText}`}>
                                <Lock className="w-2.5 h-2.5" />
                                {goals[0]?.goal} {tier.rankNumber === 2 ? 'session' : 'verified'}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-2 mt-1">
                            <span
                              className="text-[10px] font-mono truncate"
                              style={{ color: isUnlocked ? tierColor : undefined }}
                            >
                              {tier.perkTitle}
                            </span>
                            <span className={`text-[9px] font-mono shrink-0 opacity-0 group-hover:opacity-100 transition-opacity ${mutedText}`}>
                              Preview FX ↗
                            </span>
                          </div>
                          <div className={`text-[11px] leading-relaxed mt-1 ${mutedText}`}>
                            {goals.map(g => `${g.label} ${Math.min(g.goal, snapshot.career.counts[g.key])}/${g.goal}`).join(' · ')}
                            {trialSize(tier.rankNumber) > 0 && ' · Promotion trial'}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* =============================================================== */}
          {/* TAB 2: KANJI ATLAS, STAGE BREAKDOWN & STRUGGLE RADAR            */}
          {/* =============================================================== */}
          {tab === 'kanji' && (
            <>
              {/* Top Summary Counters */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Kanji Seen', value: snapshot.seenCount, sub: `of ${snapshot.totalCatalog.toLocaleString()}`, color: isLight ? '#0284c7' : '#38bdf8' },
                  { label: 'Acquainted', value: snapshot.acquaintedCount, sub: 'Mode 2/2.5 synced', color: isLight ? '#059669' : '#68e6b0' },
                  { label: 'Need Focus', value: snapshot.strugglingCount, sub: 'Smart struggle tracker', color: isLight ? '#e11d48' : '#fb7185' },
                  { label: 'Avg Accuracy', value: `${snapshot.avgMode1Accuracy}%`, sub: `${snapshot.fastSnapSolves} snap solves`, color: isLight ? '#d97706' : '#f5d076' },
                ].map((stat) => (
                  <div key={stat.label} className={`rounded-[8px] border p-3.5 ${subCardSurface}`}>
                    <div className={`text-[10px] font-mono uppercase tracking-wider ${mutedText}`}>
                      {stat.label}
                    </div>
                    <div className="font-mono tabular-nums text-2xl font-bold mt-1" style={{ color: stat.color }}>
                      {stat.value}
                    </div>
                    <div className={`text-[11px] font-mono mt-0.5 ${mutedText}`}>{stat.sub}</div>
                  </div>
                ))}
              </div>

              {/* 5-Stage Progress Breakdown (Click any stage to switch Hub directly to it!) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-[10px] font-mono uppercase tracking-[0.16em] ${mutedText}`}>
                    Stage I–VI + ★ Frontier Coverage · Click a Stage to Train It
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenCodex(null, 'kanji');
                    }}
                    className="text-xs font-semibold text-[#38bdf8] hover:underline cursor-pointer"
                  >
                    Open Full {ALL_KANJI.length.toLocaleString()} Kanji Atlas ↗
                  </button>
                </div>

                <div className="space-y-2">
                  {snapshot.stageRows.map((row) => {
                    const isActive = row.stage === selectedStage;
                    return (
                      <button
                        key={row.stage}
                        type="button"
                        onClick={() => {
                          onSelectStage(row.stage);
                          onClose();
                        }}
                        className={`w-full rounded-[8px] border p-3 text-left transition-colors cursor-pointer ${
                          isActive
                            ? isLight
                              ? 'bg-sky-50/70 border-sky-300'
                              : 'bg-white/[0.06] border-white/25'
                            : `${subCardSurface} hover:border-white/20`
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex items-baseline gap-2">
                            <span className="font-semibold">{row.title}</span>
                            <span className={`font-[var(--font-jp)] text-[11px] ${mutedText}`} lang="ja">
                              {row.japaneseTitle}
                            </span>
                            {isActive && (
                              <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#38bdf8]/20 text-[#38bdf8]">
                                Active
                              </span>
                            )}
                          </div>
                          <div className={`font-mono text-[11px] tabular-nums ${mutedText}`}>
                            {row.seen} seen · <span className="text-[#34d399]">{row.acquainted} acq</span> ·{' '}
                            <span className="text-[#f5d076]">{row.mastered} 極</span> / {row.total}
                          </div>
                        </div>
                        <div className={`mt-2 h-1.5 w-full rounded-full overflow-hidden ${isLight ? 'bg-slate-200' : 'bg-white/[0.08]'}`}>
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${Math.max(row.seenPct, row.seen > 0 ? 3 : 0)}%`,
                              backgroundColor: row.accentHex,
                            }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Struggle / Focus Radar + Recent Studied Kanji */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className={`rounded-[8px] border p-4 space-y-2.5 ${subCardSurface}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                      <AlertTriangle className="w-3.5 h-3.5 text-[#fb7185]" />
                      Struggle &amp; Miss Radar
                    </span>
                    <span className={`text-[10px] font-mono ${mutedText}`}>
                      Click kanji to inspect
                    </span>
                  </div>
                  {snapshot.strugglingKanji.length > 0 ? (
                    <div className="grid grid-cols-2 gap-2">
                      {snapshot.strugglingKanji.slice(0, 8).map((item) => (
                        <button
                          key={item.entry.char}
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenCodex(item.entry.char, 'kanji');
                          }}
                          className={`flex items-center gap-2.5 p-2 rounded-[6px] border text-left cursor-pointer transition-colors ${
                            isLight
                              ? 'bg-white hover:bg-rose-50 border-slate-200'
                              : 'bg-black/60 hover:bg-white/[0.07] border-white/[0.09]'
                          }`}
                        >
                          <span className="font-[var(--font-kanji)] text-xl font-bold w-7 text-center" lang="ja">
                            {item.entry.char}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-semibold capitalize truncate">
                              {item.entry.meaning}
                            </div>
                            <div className="text-[10px] font-mono text-[#fb7185]">
                              {item.mode1Avg}% · {item.progress.mode2LossCount ?? 0} M2 loss
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className={`text-xs leading-relaxed ${mutedText}`}>
                      No struggling kanji flagged yet — your recall is running clean! Repeated misses in Mode 1 or Mode 2 appear here automatically.
                    </p>
                  )}
                </div>

                <div className={`rounded-[8px] border p-4 space-y-2.5 ${subCardSurface}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                      <Compass className="w-3.5 h-3.5 text-[#38bdf8]" />
                      Recently Forged Kanji
                    </span>
                    <span className={`text-[10px] font-mono ${mutedText}`}>
                      {snapshot.recentKanji.length} recent
                    </span>
                  </div>
                  {snapshot.recentKanji.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {snapshot.recentKanji.map((item) => (
                        <button
                          key={item.entry.char}
                          type="button"
                          title={`${item.entry.char} (${item.entry.meaning}) · ${item.mode1Avg}% M1 · ${item.auraCount} auras`}
                          onClick={() => {
                            onClose();
                            onOpenCodex(item.entry.char, 'kanji');
                          }}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] border cursor-pointer transition-colors ${
                            isLight
                              ? 'bg-white hover:bg-sky-50 border-slate-200'
                              : 'bg-black/60 hover:bg-white/[0.08] border-white/[0.10]'
                          }`}
                          style={
                            item.primaryAura
                              ? { borderColor: `${item.primaryAura.accentHex}66` }
                              : undefined
                          }
                        >
                          <span className="font-[var(--font-kanji)] text-base font-bold" lang="ja">
                            {item.entry.char}
                          </span>
                          <span className={`text-[10px] font-mono ${mutedText}`}>
                            {item.mode1Avg > 0 ? `${item.mode1Avg}%` : 'M2'}
                          </span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className={`text-xs leading-relaxed ${mutedText}`}>
                      Start a Mode 1 or Mode 2 round to see your live kanji telemetry populate here.
                    </p>
                  )}
                </div>
              </div>
            </>
          )}

          {/* =============================================================== */}
          {/* TAB 3: LEXICON DISCOVERY & 17 LIVING GLYPH AURAS                */}
          {/* =============================================================== */}
          {tab === 'lexicon' && (
            <>
              {/* Unified Word Discovery + Bishoujo Worlds Breakdown */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className={`rounded-[8px] border p-4 space-y-3 ${subCardSurface}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold inline-flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-[#38bdf8]" />
                      Manuscript Lexicon ({snapshot.lexiconTotal.toLocaleString()})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenCodex(null, 'lexicon');
                      }}
                      className="text-[11px] font-semibold text-[#38bdf8] hover:underline cursor-pointer"
                    >
                      Browse Lexicon ↗
                    </button>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className={`font-mono tabular-nums text-2xl font-bold ${isLight ? 'text-sky-700' : 'text-[#9ad8ff]'}`}>
                      {snapshot.forgedLexiconCount.toLocaleString()}
                    </span>
                    <span className={`text-xs font-mono ${mutedText}`}>
                      forged via Golden Typing Bar
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[11px] font-mono">
                    <div className={`rounded-[6px] border p-2 ${isLight ? 'bg-white border-slate-200' : 'bg-black/50 border-white/[0.08]'}`}>
                      <div className={mutedText}>Daily</div>
                      <div className="font-bold text-sm mt-0.5">{snapshot.lexiconByDomain.daily}</div>
                    </div>
                    <div className={`rounded-[6px] border p-2 ${isLight ? 'bg-white border-slate-200' : 'bg-black/50 border-white/[0.08]'}`}>
                      <div className={mutedText}>Shinto</div>
                      <div className="font-bold text-sm mt-0.5 text-[#f5d076]">{snapshot.lexiconByDomain.shinto}</div>
                    </div>
                    <div className={`rounded-[6px] border p-2 ${isLight ? 'bg-white border-slate-200' : 'bg-black/50 border-white/[0.08]'}`}>
                      <div className={mutedText}>Anime</div>
                      <div className="font-bold text-sm mt-0.5 text-[#f472b6]">{snapshot.lexiconByDomain.anime}</div>
                    </div>
                  </div>
                </div>

                <div className={`rounded-[8px] border p-4 space-y-3 ${subCardSurface}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold inline-flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-[#c084fc]" />
                      Mode 2 Bishoujo Story Words
                    </span>
                    <span className={`text-[11px] font-mono ${mutedText}`}>
                      {snapshot.earnedMode25Count} M2.5 ready
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className={`font-mono tabular-nums text-2xl font-bold ${isLight ? 'text-purple-700' : 'text-[#d8b4fe]'}`}>
                      {snapshot.mode2SolvedWordCount.toLocaleString()}
                    </span>
                    <span className={`text-xs font-mono ${mutedText}`}>
                      solved in living stories
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[11px] font-mono">
                    {[
                      { id: 'kuroha' as const, name: 'Kuroha', color: '#fb7185' },
                      { id: 'hina' as const, name: 'Hina', color: '#fbbf24' },
                      { id: 'shiori' as const, name: 'Shiori', color: '#38bdf8' },
                    ].map((g) => (
                      <div
                        key={g.id}
                        className={`rounded-[6px] border p-2 ${isLight ? 'bg-white border-slate-200' : 'bg-black/50 border-white/[0.08]'}`}
                      >
                        <div className={mutedText}>{g.name}</div>
                        <div className="font-bold text-sm mt-0.5" style={{ color: g.color }}>
                          {snapshot.mode2ByHeroine[g.id]}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Awakened Living Glyph Auras Matrix */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`text-[10px] font-mono uppercase tracking-[0.16em] ${mutedText}`}>
                    Awakened Living Glyph Auras · {snapshot.unlockedAuraCount}/{snapshot.totalAuraTypes} Types ({snapshot.evolvedKanjiCount} Evolved Kanji)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAuraShowcase();
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#c084fc] hover:underline cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Open Full Aura Showcase ↗
                  </button>
                </div>

                {snapshot.activeAuraRows.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {snapshot.activeAuraRows.map((row) => (
                      <div
                        key={row.type}
                        className={`rounded-[8px] border p-3 space-y-2 ${subCardSurface}`}
                        style={{ borderColor: `${row.accentHex}44` }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-6 h-6 rounded-full inline-flex items-center justify-center text-xs font-bold shrink-0"
                              style={{
                                backgroundColor: `${row.accentHex}22`,
                                color: row.accentHex,
                                border: `1px solid ${row.accentHex}55`,
                              }}
                            >
                              {row.symbol}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate">{row.label}</div>
                              <div className={`text-[10px] font-[var(--font-jp)] ${mutedText}`} lang="ja">
                                {row.jpLabel}
                              </div>
                            </div>
                          </div>
                          <span className="font-mono text-xs font-bold shrink-0" style={{ color: row.accentHex }}>
                            {row.count}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {row.topChars.map((ch) => (
                            <button
                              key={ch}
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenCodex(ch, 'kanji');
                              }}
                              className={`px-1.5 py-0.5 rounded text-xs font-[var(--font-kanji)] border cursor-pointer transition-colors ${
                                isLight
                                  ? 'bg-white hover:bg-slate-100 border-slate-200'
                                  : 'bg-black/60 hover:bg-white/12 border-white/12'
                              }`}
                              lang="ja"
                            >
                              {ch}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className={`rounded-[8px] border p-4 text-xs ${subCardSurface} ${mutedText}`}>
                    No auras awakened yet — build clean streaks in Mode 1, use the Golden Typing Forge, or solve Mode 2 stories to awaken up to 17 overlapping Living Auras!
                  </div>
                )}

                {snapshot.lockedAuraRows.length > 0 && (
                  <div className="pt-1">
                    <div className={`text-[10px] font-mono uppercase tracking-wider mb-1.5 ${mutedText}`}>
                      Still To Discover ({snapshot.lockedAuraRows.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {snapshot.lockedAuraRows.map((row) => (
                        <span
                          key={row.type}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-mono border ${
                            isLight
                              ? 'bg-slate-50 border-slate-200 text-slate-500'
                              : 'bg-white/[0.03] border-white/[0.08] text-[#8994a9]'
                          }`}
                        >
                          <span style={{ color: row.accentHex }}>{row.symbol}</span>
                          {row.label}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {/* =============================================================== */}
          {/* TAB 4: KIWAMI SEALS 「極」 READINESS & SESSION LOGS             */}
          {/* =============================================================== */}
          {tab === 'kiwami' && (
            <>
              {/* Kiwami Readiness Queue */}
              <div className={`rounded-[8px] border p-4 space-y-3 ${subCardSurface}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#f3cf7c]">
                      <Award className="w-4 h-4" />
                      <span>Kiwami Mastery Crucible 「極」</span>
                    </div>
                    <p className={`text-[11px] mt-0.5 ${mutedText}`}>
                      Unlock a Kanji&apos;s Kiwami Trial by reaching ≥85% avg (3× right) in Mode 1 AND ≥80% across 2 sentences in Mode 2.
                    </p>
                  </div>

                  {snapshot.kiwamiReadyCount > 0 && onStartMode3 && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onStartMode3(snapshot.kiwamiReadyKanji[0]?.entry.stage ?? selectedStage);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-gradient-to-r from-[#c49234] to-[#e0b254] text-[#0c0e14] cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      Enter Kiwami Trial ({snapshot.kiwamiReadyCount})
                    </button>
                  )}
                </div>

                {snapshot.closestToKiwami.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {snapshot.closestToKiwami.map((item) => (
                      <button
                        key={item.entry.char}
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenCodex(item.entry.char, 'kanji');
                        }}
                        className={`flex items-center gap-3 p-2.5 rounded-[6px] border text-left cursor-pointer transition-colors ${
                          isLight
                            ? 'bg-white hover:bg-amber-50 border-slate-200'
                            : 'bg-black/60 hover:bg-white/[0.07] border-white/[0.09]'
                        }`}
                      >
                        <span className="font-[var(--font-kanji)] text-2xl font-bold w-8 text-center" lang="ja">
                          {item.entry.char}
                        </span>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold capitalize truncate">{item.entry.meaning}</span>
                            <span className="font-mono text-[11px] font-bold text-[#f3cf7c]">
                              {item.readinessPct}%
                            </span>
                          </div>
                          <div className={`h-1.5 w-full rounded-full overflow-hidden ${isLight ? 'bg-slate-200' : 'bg-white/[0.08]'}`}>
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#c49234] to-[#fef08a]"
                              style={{ width: `${item.readinessPct}%` }}
                            />
                          </div>
                          <div className={`text-[10px] font-mono ${mutedText}`}>
                            M1: {item.mode1Avg}% ({item.progress.correctCount}/3) · M2:{' '}
                            {item.mode2Avg}% ({item.progress.solvedSentenceIds.length}/2)
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className={`text-xs ${mutedText}`}>
                    Practice kanji in both Mode 1 and Mode 2 to watch their Kiwami readiness meters charge up here.
                  </p>
                )}
              </div>

              {/* Recent Logged Sessions History */}
              <div className="space-y-2">
                <div className={`text-[10px] font-mono uppercase tracking-[0.16em] ${mutedText}`}>
                  Recent Training Sessions ({snapshot.totalSessions} Total Logged)
                </div>

                {snapshot.recentSessions.length > 0 ? (
                  <div className="space-y-1.5">
                    {snapshot.recentSessions.map((sess) => {
                      const grade = sess.grade || deriveSessionGrade(sess.averageScore);
                      return (
                        <div
                          key={sess.id}
                          className={`rounded-[8px] border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs ${subCardSurface}`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`w-7 h-7 rounded-[6px] border inline-flex items-center justify-center font-mono font-bold text-sm shrink-0 ${
                                grade === 'S'
                                  ? 'bg-[#f5d076]/20 border-[#f5d076]/50 text-[#f5d076]'
                                  : grade === 'A'
                                    ? 'bg-[#34d399]/18 border-[#34d399]/45 text-[#34d399]'
                                    : grade === 'B'
                                      ? 'bg-[#38bdf8]/18 border-[#38bdf8]/45 text-[#38bdf8]'
                                      : 'bg-white/[0.06] border-white/[0.12] text-[#a1a1aa]'
                              }`}
                            >
                              {grade}
                            </span>
                            <div className="min-w-0">
                              <div className="font-semibold">
                                {MODE_LABELS[sess.mode] ?? sess.mode} · Stage{' '}
                                {['I', 'II', 'III', 'IV', 'V'][sess.stage - 1]}
                              </div>
                              <div className={`text-[10px] font-mono ${mutedText}`}>
                                {sess.rounds} rounds · {sess.perfectCount} perfect
                                {typeof sess.lostCount === 'number' && sess.lostCount > 0
                                  ? ` · ${sess.lostCount} lost`
                                  : ''}{' '}
                                · {formatRelativeTime(sess.timestamp)}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 font-mono tabular-nums text-[11px] shrink-0">
                            <span>{sess.averageScore}% avg</span>
                            {typeof sess.xpEarned === 'number' && sess.xpEarned > 0 && (
                              <span className="text-[#f5d076] font-semibold">+{sess.xpEarned} XP</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className={`rounded-[8px] border p-4 text-xs ${subCardSurface} ${mutedText}`}>
                    Finish any Mode 1, Mode 2.0, Mode 2.5, or Kiwami Trial session to record your S–F grade report here.
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
