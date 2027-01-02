import React, { useMemo } from 'react';
import { Activity, ArrowUpRight, Award, Flame, Sparkles } from 'lucide-react';
import { useColorMode } from '../../engine/colorMode';
import { MasteryTelemetrySnapshot } from '../../engine/masteryRanks';
import { computeHeritageCrestArchive, computeMasteryPortfolio } from '../../engine/portfolioEngine';
import { evaluateDailyRituals } from '../../engine/ritualEngine';
import type { PlayerSaveData } from '../../types/kanji';
import type { LedgerEventV2 } from '../../types/lifelongProfile';
import type { ObservatoryMainTab } from '../observatory/ObservatoryStudio';
import GlowingEffect from './GlowingEffect';
import { MasteryRankCrest } from './MasteryRankCrest';

export type TelemetryModalTab = 'ranks' | 'kanji' | 'lexicon' | 'kiwami';

interface Profile2TelemetryStripProps {
  snapshot: MasteryTelemetrySnapshot;
  dailyStreak: number;
  onOpenTab: (tab: TelemetryModalTab) => void;
  save?: PlayerSaveData;
  ledgerEvents?: readonly LedgerEventV2[];
  onOpenObservatory?: (tab?: ObservatoryMainTab) => void;
}

const GRADE_STYLE: Record<string, { dark: string; light: string }> = {
  S: {
    dark: 'bg-[#f5d076]/20 border-[#f5d076]/50 text-[#fef08a]',
    light: 'bg-amber-100 border-amber-300 text-amber-900',
  },
  A: {
    dark: 'bg-[#34d399]/18 border-[#34d399]/45 text-[#6ee7b7]',
    light: 'bg-emerald-100 border-emerald-300 text-emerald-900',
  },
  B: {
    dark: 'bg-[#38bdf8]/18 border-[#38bdf8]/45 text-[#7dd3fc]',
    light: 'bg-sky-100 border-sky-300 text-sky-900',
  },
  C: {
    dark: 'bg-[#a78bfa]/18 border-[#a78bfa]/45 text-[#c4b5fd]',
    light: 'bg-violet-100 border-violet-300 text-violet-900',
  },
  D: {
    dark: 'bg-[#fb923c]/18 border-[#fb923c]/45 text-[#fdba74]',
    light: 'bg-orange-100 border-orange-300 text-orange-900',
  },
  F: {
    dark: 'bg-[#f43f5e]/18 border-[#f43f5e]/45 text-[#fda4af]',
    light: 'bg-rose-100 border-rose-300 text-rose-900',
  },
};

/**
 * Redesigned Cyberpunk Telemetry Command Strip for Profile 2:
 * 4 clickable, high-contrast interactive cards (Mastery Rank, Kanji Atlas,
 * Lexicon & Auras, Kiwami Seals) that harmonize with the Neon Top Banner
 * in both Dark & Light modes while preserving GlowingEffect inspector IDs.
 */
export const Profile2TelemetryStrip: React.FC<Profile2TelemetryStripProps> = ({
  snapshot,
  dailyStreak,
  onOpenTab,
  save,
  ledgerEvents = [],
  onOpenObservatory,
}) => {
  const { resolvedTheme } = useColorMode();
  const isLight = resolvedTheme === 'light';

  const { rankProfile } = snapshot;
  const rankAccent = isLight ? rankProfile.lightAccentHex : rankProfile.accentHex;
  const portfolio = useMemo(() => (save ? computeMasteryPortfolio(save, ledgerEvents) : null), [save, ledgerEvents]);
  const rituals = useMemo(() => (save ? evaluateDailyRituals(save, ledgerEvents) : null), [save, ledgerEvents]);
  const heritage = useMemo(() => (save ? computeHeritageCrestArchive(save) : null), [save]);

  const claimedWaymarks = portfolio?.claimedWaymarksCount ?? 0;
  const totalWaymarks = portfolio?.waymarks.length ?? 15;
  const unclaimedWaymarks = portfolio?.unclaimedWaymarksCount ?? 0;
  const avgFacetReadiness = portfolio
    ? Math.round(
        portfolio.facets.reduce((sum, f) => sum + f.estimatedReadiness, 0) /
          Math.max(1, portfolio.facets.length)
      )
    : 0;
  const portfolioFillPct =
    claimedWaymarks > 0
      ? Math.round((claimedWaymarks / Math.max(1, totalWaymarks)) * 100)
      : avgFacetReadiness;
  const activeCadenceDays = rituals?.cadenceStreakDays ?? dailyStreak;
  const restSeals = rituals?.restSeals ?? 0;
  const equippedCrestProfile = heritage
    ? heritage.legacyProfiles.find((p) => p.rankNumber === heritage.equippedCrestRank) ??
      heritage.earnedProfiles[heritage.earnedProfiles.length - 1]
    : null;

  // Dual-ring SVG metrics for Kanji Atlas card
  const ringR1 = 18;
  const ringC1 = 2 * Math.PI * ringR1;
  const seenRatio = Math.min(1, snapshot.seenCount / Math.max(1, snapshot.totalCatalog));
  const seenDash = Math.max(snapshot.seenCount > 0 ? 4 : 0, ringC1 * seenRatio);

  const ringR2 = 13;
  const ringC2 = 2 * Math.PI * ringR2;
  const acqRatio = Math.min(1, snapshot.acquaintedCount / Math.max(1, snapshot.totalCatalog));
  const acqDash = Math.max(snapshot.acquaintedCount > 0 ? 3.5 : 0, ringC2 * acqRatio);

  // Kiwami readiness ring metrics
  const kiwamiR = 17;
  const kiwamiC = 2 * Math.PI * kiwamiR;
  const kiwamiFillRatio =
    snapshot.masteredCount > 0
      ? 1
      : Math.min(1, snapshot.topReadinessPct / 100);
  const kiwamiDash = Math.max(kiwamiFillRatio > 0 ? 4 : 0, kiwamiC * kiwamiFillRatio);

  // 12-segment plasma bar calculation for Capability Portfolio
  const totalSegments = 12;
  const exactFilledSegments = (portfolioFillPct / 100) * totalSegments;

  return (
    <section
      data-testid="profile2-telemetry-strip"
      aria-label="Mastery portfolio and training telemetry"
      className="grid grid-cols-1 lg:grid-cols-12 gap-3 my-5"
    >
      {/* ================================================================= */}
      {/* CARD 1: CAPABILITY PORTFOLIO & HERITAGE CREST (Zero Visible XP)   */}
      {/* ================================================================= */}
      <button
        type="button"
        data-testid="mastery-rank-card"
        onClick={() => (onOpenObservatory ? onOpenObservatory('portfolio') : onOpenTab('ranks'))}
        className="group relative lg:col-span-5 squircle-card squircle-card-interactive px-4 py-3.5 text-left flex flex-col justify-between gap-3 cursor-pointer overflow-visible"
      >
        <GlowingEffect targetId="mastery-rank" targetLabel="Mastery Portfolio" />

        {/* Subtle Accent Hairline */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-4 right-4 h-[1.5px] opacity-75 group-hover:opacity-100 transition-opacity"
          style={{
            background: `linear-gradient(90deg, transparent, ${rankAccent}, ${rankProfile.secondaryHex}, transparent)`,
          }}
        />

        {/* Upper Row: Frozen Heritage Crest + Capability Portfolio + Waymarks/Cadence */}
        <div className="relative z-10 flex items-center gap-3.5">
          <MasteryRankCrest profile={rankProfile} size="md" />

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className="text-[10px] font-mono uppercase tracking-[0.14em] font-semibold inline-flex items-center gap-1"
                style={{ color: rankAccent }}
              >
                <Activity className="w-2.5 h-2.5" />
                Mastery Portfolio
              </span>
              <span
                className={`inline-flex items-center gap-1 px-1.5 py-[1px] rounded-full text-[9px] font-mono font-semibold border ${
                  isLight
                    ? 'bg-slate-100 border-slate-200 text-slate-700'
                    : 'bg-white/[0.06] border-white/[0.12] text-[#e4e4e7]'
                }`}
              >
                <Award className="w-2.5 h-2.5" style={{ color: rankAccent }} />
                {equippedCrestProfile?.japaneseTitle ?? rankProfile.japaneseTitle}
              </span>
            </div>

            <div className="flex items-baseline gap-2 mt-0.5 min-w-0">
              <span
                className={`font-[var(--font-display)] text-base sm:text-lg font-bold tracking-tight truncate ${
                  isLight ? 'text-slate-900' : 'text-white'
                }`}
              >
                7-Facet Capability
              </span>
              <span
                className={`font-[var(--font-jp)] text-[11px] shrink-0 px-1.5 py-[1px] rounded border ${
                  isLight
                    ? 'bg-slate-50 border-slate-200 text-slate-600'
                    : 'bg-white/[0.04] border-white/[0.09] text-[#a1a1aa]'
                }`}
                lang="ja"
              >
                道標
              </span>
            </div>
          </div>

          <div className="text-right shrink-0 flex flex-col items-end">
            <div className="inline-flex items-center gap-1">
              <span
                className={`font-mono tabular-nums text-sm sm:text-base font-bold ${
                  unclaimedWaymarks > 0
                    ? isLight
                      ? 'text-emerald-700'
                      : 'text-[#34d399]'
                    : isLight
                      ? 'text-amber-600'
                      : 'text-[#f5d076]'
                }`}
              >
                {claimedWaymarks}/{totalWaymarks}
                <span className="text-[10px] font-semibold ml-1 opacity-85">Waymarks</span>
              </span>
              <ArrowUpRight
                className={`w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                  isLight ? 'text-slate-400 group-hover:text-slate-900' : 'text-[#71717a] group-hover:text-white'
                }`}
              />
            </div>

            <div
              className={`mt-0.5 inline-flex items-center gap-1 text-[10px] font-mono tabular-nums ${
                activeCadenceDays >= 2
                  ? isLight
                    ? 'text-orange-600 font-semibold'
                    : 'text-[#fb923c]'
                  : isLight
                    ? 'text-slate-500'
                    : 'text-[#8d98ad]'
              }`}
            >
              <Flame className="w-2.5 h-2.5" />
              <span>{activeCadenceDays > 0 ? `${activeCadenceDays}d cadence` : 'Ready'}</span>
              <span className="opacity-80">· 休 {restSeals}</span>
            </div>
          </div>
        </div>

        {/* Lower Row: 12-Segment Capability Portfolio Plasma Bar */}
        <div className="relative z-10 space-y-1.5">
          <div className="grid grid-cols-12 gap-1 h-2">
            {Array.from({ length: totalSegments }, (_, i) => {
              const segFill = Math.max(0, Math.min(1, exactFilledSegments - i));
              const showSpark = i === 0 && portfolioFillPct > 0 && segFill < 0.25;
              const widthPct = showSpark ? 28 : Math.round(segFill * 100);
              return (
                <div
                  key={i}
                  className={`h-full rounded-[2px] overflow-hidden ${
                    isLight ? 'bg-slate-200/85' : 'bg-white/[0.08]'
                  }`}
                >
                  {widthPct > 0 && (
                    <div
                      className="h-full rounded-[2px] transition-all duration-500"
                      style={{
                        width: `${widthPct}%`,
                        background: `linear-gradient(90deg, ${rankAccent}, ${rankProfile.secondaryHex})`,
                        boxShadow: !isLight ? `0 0 8px ${rankAccent}99` : undefined,
                      }}
                    />
                  )}
                </div>
              );
            })}
          </div>

          <div
            className={`flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums ${
              isLight ? 'text-slate-500' : 'text-[#8d98ad]'
            }`}
          >
            <span className="truncate">
              {rituals ? (
                rituals.dailyGoalComplete ? (
                  <span className="font-semibold text-[#34d399]">
                    Daily EXP 100% ✓ · Wk {rituals.weeklyPct}%
                  </span>
                ) : (
                  <>
                    <span className="font-semibold" style={{ color: rankAccent }}>
                      Daily {rituals.dailyExpPct}%
                    </span>{' '}
                    · Wk {rituals.weeklyPct}%
                  </>
                )
              ) : (
                <>7-Facet Portfolio · Heritage Preserved</>
              )}
            </span>
            <span className="shrink-0">
              {unclaimedWaymarks > 0
                ? `${unclaimedWaymarks} Waymark ready`
                : 'Open Observatory →'}
            </span>
          </div>
        </div>
      </button>

      {/* ================================================================= */}
      {/* CARDS 2–4: KANJI ATLAS · LEXICON & AURAS · KIWAMI SEALS           */}
      {/* ================================================================= */}
      <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* CARD 2: KANJI SEEN / ACQUIRED (Clickable -> Kanji Telemetry) */}
        <button
          type="button"
          data-testid="telemetry-kanji-card"
          onClick={() => onOpenTab('kanji')}
          className="group relative squircle-card squircle-card-interactive px-3.5 py-3.5 text-left flex flex-col justify-between gap-2.5 cursor-pointer"
        >
          <GlowingEffect targetId="stat-seen" targetLabel="Kanji Seen / Acq" />

          <div className="relative z-10 flex items-center justify-between gap-1">
            <div className="inline-flex items-center gap-1.5">
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{
                  backgroundColor: isLight ? '#059669' : '#34d399',
                  boxShadow: !isLight ? '0 0 8px #34d399' : undefined,
                }}
              />
              <span
                className={`text-[10px] font-mono uppercase tracking-[0.13em] font-semibold ${
                  isLight ? 'text-slate-600' : 'text-[#a1a1aa]'
                }`}
              >
                Kanji Atlas
              </span>
            </div>
            <ArrowUpRight
              className={`w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                isLight ? 'text-slate-400 group-hover:text-slate-900' : 'text-[#71717a] group-hover:text-white'
              }`}
            />
          </div>

          {/* Dual-Ring Gauge + Crisp Stat */}
          <div className="relative z-10 flex items-center gap-3">
            <div className="relative w-11 h-11 shrink-0 flex items-center justify-center">
              <svg width="44" height="44" viewBox="0 0 44 44" className="-rotate-90">
                <circle
                  cx="22"
                  cy="22"
                  r={ringR1}
                  fill="none"
                  stroke={isLight ? 'rgba(15,23,42,0.10)' : 'rgba(255,255,255,0.08)'}
                  strokeWidth="3"
                />
                <circle
                  cx="22"
                  cy="22"
                  r={ringR1}
                  fill="none"
                  stroke={isLight ? '#0284c7' : '#38bdf8'}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray={`${seenDash} ${ringC1}`}
                />
                <circle
                  cx="22"
                  cy="22"
                  r={ringR2}
                  fill="none"
                  stroke={isLight ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.06)'}
                  strokeWidth="2.5"
                />
                <circle
                  cx="22"
                  cy="22"
                  r={ringR2}
                  fill="none"
                  stroke={isLight ? '#059669' : '#34d399'}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray={`${acqDash} ${ringC2}`}
                />
              </svg>
              <span
                className={`absolute font-[var(--font-jp)] text-[11px] font-bold ${
                  isLight ? 'text-slate-700' : 'text-[#e4e4e7]'
                }`}
                lang="ja"
              >
                漢
              </span>
            </div>

            <div className="min-w-0">
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span
                  className={`font-mono tabular-nums text-xl font-bold leading-none ${
                    isLight ? 'text-slate-900' : 'text-white'
                  }`}
                >
                  {snapshot.seenCount.toLocaleString()}
                </span>
                <span
                  className={`inline-flex items-center px-1.5 py-[1px] rounded text-[10px] font-mono font-semibold ${
                    isLight
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-[#34d399]/14 text-[#68e6b0] border border-[#34d399]/30'
                  }`}
                >
                  {snapshot.acquaintedCount} acq
                </span>
              </div>
              <div
                className={`text-[10px] font-mono tabular-nums mt-1 ${
                  isLight ? 'text-slate-500' : 'text-[#8994a9]'
                }`}
              >
                of {snapshot.totalCatalog.toLocaleString()} · {snapshot.seenPct}%
              </div>
            </div>
          </div>

          {/* 7-Stage Mini Telemetry Sparkline (6 Official Jōyō + ★ Frontier) */}
          <div className="relative z-10 grid grid-cols-7 gap-1 pt-0.5">
            {snapshot.stageRows.map((row) => (
              <div key={row.stage} className="space-y-0.5">
                <div
                  className={`h-1 rounded-full overflow-hidden ${
                    isLight ? 'bg-slate-200/80' : 'bg-white/[0.08]'
                  }`}
                >
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(row.seenPct, row.seen > 0 ? 12 : 0)}%`,
                      backgroundColor: row.accentHex,
                    }}
                  />
                </div>
                <div
                  className={`text-[8px] font-mono text-center ${
                    isLight ? 'text-slate-400' : 'text-[#71717a]'
                  }`}
                >
                  {['I', 'II', 'III', 'IV', 'V', 'VI', '★'][row.stage - 1]}
                </div>
              </div>
            ))}
          </div>
        </button>

        {/* CARD 3: LEXICON & LIVING AURAS (Clickable -> Lexicon & Auras Telemetry) */}
        <button
          type="button"
          data-testid="telemetry-lexicon-card"
          onClick={() => onOpenTab('lexicon')}
          className="group relative squircle-card squircle-card-interactive px-3.5 py-3.5 text-left flex flex-col justify-between gap-2.5 cursor-pointer"
        >
          <GlowingEffect targetId="stat-lexicon" targetLabel="Lexicon & Auras" />

          <div className="relative z-10 flex items-center justify-between gap-1">
            <div className="inline-flex items-center gap-1.5">
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{
                  backgroundColor: isLight ? '#7c3aed' : '#c084fc',
                  boxShadow: !isLight ? '0 0 8px #c084fc' : undefined,
                }}
              />
              <span
                className={`text-[10px] font-mono uppercase tracking-[0.13em] font-semibold ${
                  isLight ? 'text-slate-600' : 'text-[#a1a1aa]'
                }`}
              >
                Lexicon &amp; Auras
              </span>
            </div>
            <ArrowUpRight
              className={`w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                isLight ? 'text-slate-400 group-hover:text-slate-900' : 'text-[#71717a] group-hover:text-white'
              }`}
            />
          </div>

          <div className="relative z-10 space-y-1">
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <span
                className={`font-mono tabular-nums text-xl font-bold leading-none ${
                  isLight ? 'text-sky-700' : 'text-[#9ad8ff]'
                }`}
              >
                {snapshot.unifiedWordsLearned.toLocaleString()}
              </span>
              <span
                className={`text-[10px] font-mono ${
                  isLight ? 'text-slate-500' : 'text-[#788296]'
                }`}
              >
                {snapshot.mode2SolvedWordCount > 0 && snapshot.forgedLexiconCount === 0
                  ? 'story words'
                  : `/ ${snapshot.lexiconTotal.toLocaleString()}`}
              </span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={`inline-flex items-center gap-1 px-1.5 py-[1px] rounded text-[10px] font-mono font-semibold ${
                  isLight
                    ? 'bg-purple-50 text-purple-700 border border-purple-200'
                    : 'bg-[#a855f7]/16 text-[#d8b4fe] border border-[#c084fc]/30'
                }`}
              >
                <Sparkles className="w-2.5 h-2.5" />
                {snapshot.evolvedKanjiCount} auras
              </span>
              <span
                className={`text-[10px] font-mono tabular-nums ${
                  isLight ? 'text-slate-500' : 'text-[#8994a9]'
                }`}
              >
                {snapshot.unlockedAuraCount}/{snapshot.totalAuraTypes} types
              </span>
            </div>
          </div>

          {/* Living Aura Spectrum Orbs */}
          <div className="relative z-10 flex items-center gap-1 pt-0.5 min-h-[16px]">
            {snapshot.activeAuraRows.length > 0 ? (
              <>
                {snapshot.activeAuraRows.slice(0, 8).map((row) => (
                  <span
                    key={row.type}
                    title={`${row.label} (${row.count} kanji)`}
                    className="w-2.5 h-2.5 rounded-full border border-white/25 transition-transform group-hover:scale-110"
                    style={{
                      backgroundColor: row.accentHex,
                      boxShadow: !isLight ? `0 0 7px ${row.accentHex}` : undefined,
                    }}
                  />
                ))}
                {snapshot.activeAuraRows.length > 8 && (
                  <span className="text-[9px] font-mono text-[#a1a1aa] ml-0.5">
                    +{snapshot.activeAuraRows.length - 8}
                  </span>
                )}
              </>
            ) : (
              <span
                className={`text-[10px] font-mono ${
                  isLight ? 'text-slate-400' : 'text-[#71717a]'
                }`}
              >
                Inspect 17 aura paths →
              </span>
            )}
          </div>
        </button>

        {/* CARD 4: KIWAMI SEALS 「極」 & SESSIONS (Clickable -> Kiwami & Sessions Telemetry) */}
        <button
          type="button"
          data-testid="telemetry-kiwami-card"
          onClick={() => onOpenTab('kiwami')}
          className="group relative squircle-card squircle-card-interactive px-3.5 py-3.5 text-left flex flex-col justify-between gap-2.5 cursor-pointer"
        >
          <GlowingEffect targetId="stat-kiwami" targetLabel="Kiwami Seals" />

          <div className="relative z-10 flex items-center justify-between gap-1">
            <div className="inline-flex items-center gap-1.5">
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{
                  backgroundColor: isLight ? '#d97706' : '#f5d076',
                  boxShadow: !isLight ? '0 0 8px #f5d076' : undefined,
                }}
              />
              <span
                className={`text-[10px] font-mono uppercase tracking-[0.13em] font-semibold ${
                  isLight ? 'text-slate-600' : 'text-[#a1a1aa]'
                }`}
              >
                Kiwami 「極」
              </span>
            </div>
            <ArrowUpRight
              className={`w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                isLight ? 'text-slate-400 group-hover:text-slate-900' : 'text-[#71717a] group-hover:text-white'
              }`}
            />
          </div>

          {/* Kiwami Medallion Ring + Count + Readiness */}
          <div className="relative z-10 flex items-center gap-3">
            <div className="relative w-11 h-11 shrink-0 flex items-center justify-center">
              <svg width="44" height="44" viewBox="0 0 44 44" className="-rotate-90">
                <circle
                  cx="22"
                  cy="22"
                  r={kiwamiR}
                  fill="none"
                  stroke={isLight ? 'rgba(15,23,42,0.10)' : 'rgba(255,255,255,0.08)'}
                  strokeWidth="3"
                />
                <circle
                  cx="22"
                  cy="22"
                  r={kiwamiR}
                  fill="none"
                  stroke={isLight ? '#d97706' : '#f3cf7c'}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray={`${kiwamiDash} ${kiwamiC}`}
                />
              </svg>
              <span
                className={`absolute font-[var(--font-jp)] text-xs font-bold ${
                  snapshot.masteredCount > 0 || snapshot.kiwamiReadyCount > 0
                    ? isLight
                      ? 'text-amber-600'
                      : 'text-[#f3cf7c]'
                    : isLight
                      ? 'text-slate-600'
                      : 'text-[#a1a1aa]'
                }`}
                lang="ja"
              >
                極
              </span>
            </div>

            <div className="min-w-0">
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span
                  className={`font-mono tabular-nums text-xl font-bold leading-none ${
                    isLight ? 'text-amber-600' : 'text-[#f3cf7c]'
                  }`}
                >
                  {snapshot.masteredCount}
                </span>
                <span
                  className={`inline-flex items-center px-1.5 py-[1px] rounded text-[10px] font-mono font-semibold ${
                    snapshot.kiwamiReadyCount > 0
                      ? isLight
                        ? 'bg-amber-100 text-amber-800 border border-amber-300'
                        : 'bg-[#f5d076]/20 text-[#fef08a] border border-[#f5d076]/45'
                      : isLight
                        ? 'bg-slate-100 text-slate-600 border border-slate-200'
                        : 'bg-white/[0.06] text-[#a1a1aa] border border-white/[0.10]'
                  }`}
                >
                  {snapshot.kiwamiReadyCount > 0
                    ? `${snapshot.kiwamiReadyCount} ready`
                    : `${snapshot.topReadinessPct}% peak`}
                </span>
              </div>
              <div
                className={`text-[10px] font-mono tabular-nums mt-1 ${
                  isLight ? 'text-slate-500' : 'text-[#8994a9]'
                }`}
              >
                {snapshot.totalSessions} session{snapshot.totalSessions === 1 ? '' : 's'} logged
              </div>
            </div>
          </div>

          {/* Recent Session S-F Grade Strip */}
          <div className="relative z-10 flex items-center justify-between gap-1 pt-0.5 min-h-[16px]">
            {snapshot.recentGrades.length > 0 ? (
              <div className="flex items-center gap-1">
                {snapshot.recentGrades.map((grade, idx) => {
                  const palette = GRADE_STYLE[grade] ?? GRADE_STYLE.C;
                  return (
                    <span
                      key={idx}
                      className={`px-1.5 py-[1px] rounded text-[9px] font-mono font-bold border ${
                        isLight ? palette.light : palette.dark
                      }`}
                    >
                      {grade}
                    </span>
                  );
                })}
              </div>
            ) : (
              <span
                className={`text-[10px] font-mono ${
                  isLight ? 'text-slate-400' : 'text-[#71717a]'
                }`}
              >
                View readiness &amp; logs →
              </span>
            )}
          </div>
        </button>
      </div>
    </section>
  );
};
