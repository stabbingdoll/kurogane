/**
 * KUROGANE · 2D Square & 3D Isometric Skyline Study Activity Heatmap Engine
 *
 * Pure TypeScript module (zero CSS/DOM imports; Node ESM testable).
 * Powers three real-data time ranges in ONE unified grid & 3D skyline model:
 *  - 'weekly':  7 recent local days (rows) x 24 local hours (cols), strictly
 *               from timestamped `LedgerEventV2` entries (never fabricated
 *               from daily aggregates; flags missing hourly timestamps).
 *  - 'monthly': trailing 30 local days aligned to calendar week columns x 7
 *               weekday rows, merging deduplicated raw events with daily rollups
 *               without double-counting.
 *  - 'yearly':  trailing 365 local days (53 week columns x 7 weekday rows),
 *               matching Contribution Skyline's full-year calendar and stats.
 *
 * Also exports pure 3D isometric camera, projection, wave-rise, and streak math
 * adapted directly from Contribution Skyline (`heatmap.txt`) so both 2D flat
 * 1:1 squares and 3D Skyline morph smoothly inside a single canvas scene.
 */

import type {
  DailyLedgerRollupV2,
  KuroganeArenaId,
  LedgerEventV2,
} from '../types/lifelongProfile';
import { getLocalTzOffsetMin } from './hlcClock';
import {
  computeLedgerEventDailyExpSubunits,
  isDeprecatedLegacyArena,
} from './learningLedger';

const MINUTE_MS = 60_000;
export const HEATMAP_DAY_MS = 86_400_000;

/** Preserved Kurogane navy-to-luminous-cyan 5-stop intensity palette. */
export const HOURLY_HEATMAP_PALETTE: readonly [string, string, string, string, string] = [
  '#131b2b',
  '#123a6b',
  '#1964b8',
  '#29a4f7',
  '#56e8ff',
] as const;

export const HOURLY_HEATMAP_AXIS_TICKS: readonly { hour: number; label: string }[] = [
  { hour: 0, label: '12AM' },
  { hour: 6, label: '6AM' },
  { hour: 12, label: '12PM' },
  { hour: 18, label: '6PM' },
] as const;

export type HeatmapTimeRange = 'weekly' | 'monthly' | 'yearly';

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const ARENA_DISPLAY_LABELS: Record<string, string> = {
  mode1_forge: 'Kanji Forge',
  mode1_golden_recall: 'Kanji Recall Typing',
  mode1_kana: 'Kana Practice',
  mode3_kiwami: 'Kiwami Synthesis',
  mode4_fude: 'Fude Calligraphy',
  specialized_rescue: 'AI.RI Rescue',
  living_route: 'Living Japanese',
  living_vocab: 'Sense & Vocab',
  living_grammar: 'Grammar & Particles',
  living_immersion: 'Immersion Reading',
  field_archive: 'Field Archive',
  talking_airi: 'Talking with AI.RI',
  new_sekai: 'New Sekai',
};

export interface HourlyArenaBreakdown {
  arenaId: string;
  label: string;
  count: number;
}

export interface HourlyHeatmapCell {
  dayKey: string;
  dateLabel: string;
  hour: number;
  hourLabel: string;
  hourWindowLabel: string;
  count: number;
  cleanCount: number;
  expEarned: number;
  level: 0 | 1 | 2 | 3 | 4;
  byArena: HourlyArenaBreakdown[];
}

export interface HourlyHeatmapRow {
  dayKey: string;
  dateLabel: string;
  label: string;
  isToday: boolean;
  totalEvents: number;
  totalExpEarned: number;
  activeHours: number;
  /** True when dailyRollups has recorded/backfilled totals for this day, but no raw timestamped events exist. */
  missingHourlyTimestamps: boolean;
  dailyAggregatePrompts: number;
  cells: HourlyHeatmapCell[];
}

export interface HourlyStudyHeatmapModel {
  rows: HourlyHeatmapRow[];
  daysCount: number;
  maxHourCount: number;
  busyThreshold: number;
  totalEvents: number;
  activeHoursCount: number;
  hasAnyMissingHourlyData: boolean;
}

export interface BuildHourlyHeatmapOptions {
  ledgerEvents?: readonly LedgerEventV2[] | null;
  dailyRollups?: Record<string, DailyLedgerRollupV2> | null;
  nowMs?: number;
  daysCount?: number;
  /** Optional explicit timezone offset in minutes east of UTC (e.g. -300 for EST, +540 for JST). Defaults to local OS offset. */
  tzOffsetMin?: number;
}

export interface StudySkylineCell {
  index: number;
  col: number;
  row: number;
  dayKey: string;
  dateLabel: string;
  /** Calendar day of month (1..31), useful for Monthly 7-column calendar rendering */
  dayOfMonth?: number;
  /** Present in weekly hourly mode */
  hour?: number;
  hourLabel?: string;
  hourWindowLabel?: string;
  count: number;
  expEarned: number;
  level: 0 | 1 | 2 | 3 | 4;
  isToday: boolean;
  missingHourlyTimestamps?: boolean;
  dailyAggregatePrompts?: number;
  byArena: HourlyArenaBreakdown[];
}

export interface StudySkylineColLabel {
  col: number;
  label: string;
}

export interface StudySkylineRowLabel {
  row: number;
  label: string;
  isToday?: boolean;
  missingHourlyTimestamps?: boolean;
}

export interface StudyHeatmapStreak {
  days: number;
  startKey: string | null;
  endKey: string | null;
  rangeLabel: string;
}

export interface StudyHeatmapRangeStats {
  totalLabel: string;
  total: number;
  rangeText: string;
  busiestLabel: string;
  busiestCount: number;
  busiestSub: string;
  longestStreak: StudyHeatmapStreak;
  currentStreak: StudyHeatmapStreak;
  activeCells: number;
}

export interface StudyHeatmapRangeModel {
  range: HeatmapTimeRange;
  cols: number;
  rows: number;
  cells: StudySkylineCell[];
  colLabels: StudySkylineColLabel[];
  rowLabels: StudySkylineRowLabel[];
  maxCount: number;
  busyThreshold: number;
  todayRowIndex: number | null;
  hasAnyMissingHourlyData: boolean;
  stats: StudyHeatmapRangeStats;
}

export function formatHourShort(hour: number): string {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (h === 0) return '12AM';
  if (h < 12) return `${h}AM`;
  if (h === 12) return '12PM';
  return `${h - 12}PM`;
}

export function formatHourWindow(hour: number): string {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  const next = (h + 1) % 24;
  const fmt = (x: number) => {
    if (x === 0) return '12:00 AM';
    if (x < 12) return `${x}:00 AM`;
    if (x === 12) return '12:00 PM';
    return `${x - 12}:00 PM`;
  };
  return `${fmt(h)} - ${fmt(next)}`;
}

export function formatArenaDisplayLabel(arena: KuroganeArenaId | string): string {
  return ARENA_DISPLAY_LABELS[arena] ?? arena.replace(/^ext:/, '').replace(/_/g, ' ');
}

function formatDayKeyShort(dayKey: string, withYear = false): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayKey);
  if (!m) return dayKey;
  const year = Number(m[1]);
  const monthIdx = Number(m[2]) - 1;
  const day = Number(m[3]);
  const base = `${MONTH_SHORT[monthIdx] ?? m[2]} ${day}`;
  return withYear ? `${base}, ${year}` : base;
}

function formatDayRange(startKey: string | null, endKey: string | null, withYear = false): string {
  if (!startKey || !endKey) return '-';
  if (startKey === endKey) return formatDayKeyShort(startKey, withYear);
  return `${formatDayKeyShort(startKey, withYear)} - ${formatDayKeyShort(endKey, withYear)}`;
}

function utcMsToDayKey(utcMs: number): string {
  const d = new Date(utcMs);
  return `${String(d.getUTCFullYear()).padStart(4, '0')}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

/**
 * Pure UTC-shifted calendar extraction so local day & hour boundaries are exact
 * and testable across midnight and any timezone offset.
 */
function extractLocalCalendarParts(
  utcMs: number,
  explicitTzOffsetMin?: number
): { dayKey: string; hour: number; weekday: number; dateLabel: string } {
  const tzMin =
    typeof explicitTzOffsetMin === 'number' && Number.isFinite(explicitTzOffsetMin)
      ? Math.round(explicitTzOffsetMin)
      : getLocalTzOffsetMin(utcMs);
  const shifted = new Date(utcMs + tzMin * MINUTE_MS);
  const y = shifted.getUTCFullYear();
  const m = shifted.getUTCMonth();
  const d = shifted.getUTCDate();
  const hour = shifted.getUTCHours();
  const weekday = shifted.getUTCDay();
  const dayKey = `${String(y).padStart(4, '0')}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const dateLabel = `${WEEKDAY_SHORT[weekday]}, ${MONTH_SHORT[m]} ${d}`;
  return { dayKey, hour, weekday, dateLabel };
}

/**
 * Quantile level binning adapted from Contribution Skyline (`heatmap.txt`):
 * 0 for empty, 1..4 split by quarters of the 95th-percentile busy threshold.
 */
export function computeHourlyIntensityLevel(count: number, busy: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  const ref = Math.max(4, busy);
  const ratio = count / ref;
  if (ratio < 0.25) return 1;
  if (ratio < 0.52) return 2;
  if (ratio < 0.8) return 3;
  return 4;
}

export function buildHourlyStudyHeatmap(
  options: BuildHourlyHeatmapOptions
): HourlyStudyHeatmapModel {
  const nowMs =
    typeof options.nowMs === 'number' && Number.isFinite(options.nowMs)
      ? options.nowMs
      : Date.now();
  const daysCount = Math.max(1, Math.min(14, Math.floor(options.daysCount ?? 5)));
  const explicitTz = options.tzOffsetMin;

  const todayParts = extractLocalCalendarParts(nowMs, explicitTz);
  const todayMidnightUtc = Date.parse(`${todayParts.dayKey}T00:00:00.000Z`);
  const dayList: Array<{ dayKey: string; label: string; dateLabel: string; isToday: boolean }> = [];
  const dayIndexByKey = new Map<string, number>();

  for (let offset = daysCount - 1; offset >= 0; offset--) {
    const dayUtc = new Date(todayMidnightUtc - offset * HEATMAP_DAY_MS);
    const y = dayUtc.getUTCFullYear();
    const m = dayUtc.getUTCMonth();
    const d = dayUtc.getUTCDate();
    const wd = dayUtc.getUTCDay();
    const dayKey = `${String(y).padStart(4, '0')}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const isToday = offset === 0;
    const label = isToday ? 'Today' : WEEKDAY_SHORT[wd];
    const dateLabel = `${WEEKDAY_SHORT[wd]}, ${MONTH_SHORT[m]} ${d}`;
    dayIndexByKey.set(dayKey, dayList.length);
    dayList.push({ dayKey, label, dateLabel, isToday });
  }

  interface MutableBucket {
    count: number;
    cleanCount: number;
    expSubunits: number;
    arenaCounts: Map<string, number>;
  }

  const grid: MutableBucket[][] = dayList.map(() =>
    Array.from({ length: 24 }, () => ({
      count: 0,
      cleanCount: 0,
      expSubunits: 0,
      arenaCounts: new Map<string, number>(),
    }))
  );

  const seenUids = new Set<string>();
  const seenNonces = new Set<string>();
  const events = options.ledgerEvents ?? [];

  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    if (!ev || !Number.isFinite(ev.ts) || ev.ts <= 0) continue;
    if (isDeprecatedLegacyArena(ev.arena)) continue;
    if (ev.eventUid) {
      if (seenUids.has(ev.eventUid)) continue;
      seenUids.add(ev.eventUid);
    }
    if (ev.dedupNonce) {
      if (seenNonces.has(ev.dedupNonce)) continue;
      seenNonces.add(ev.dedupNonce);
    }

    const parts = extractLocalCalendarParts(ev.ts, explicitTz);
    const rowIdx = dayIndexByKey.get(parts.dayKey);
    if (rowIdx === undefined) continue;
    const bucket = grid[rowIdx][parts.hour];
    bucket.count += 1;
    if (ev.outcome === 'clean' || ev.outcome === 'recovered') {
      bucket.cleanCount += 1;
    }
    bucket.expSubunits += computeLedgerEventDailyExpSubunits(ev);
    const arenaKey = ev.arena || 'mode1_forge';
    bucket.arenaCounts.set(arenaKey, (bucket.arenaCounts.get(arenaKey) ?? 0) + 1);
  }

  const nonZeroCounts: number[] = [];
  let maxHourCount = 0;
  for (let r = 0; r < grid.length; r++) {
    for (let h = 0; h < 24; h++) {
      const c = grid[r][h].count;
      if (c > 0) {
        nonZeroCounts.push(c);
        if (c > maxHourCount) maxHourCount = c;
      }
    }
  }
  nonZeroCounts.sort((a, b) => a - b);
  const busyThreshold = nonZeroCounts.length
    ? Math.max(
        4,
        nonZeroCounts[Math.min(nonZeroCounts.length - 1, Math.floor(nonZeroCounts.length * 0.95))]
      )
    : 8;

  const rollups = options.dailyRollups ?? {};
  let totalEvents = 0;
  let activeHoursCount = 0;
  let hasAnyMissingHourlyData = false;

  const rows: HourlyHeatmapRow[] = dayList.map((dayInfo, r) => {
    let rowTotalEvents = 0;
    let rowExpSubunits = 0;
    let rowActiveHours = 0;

    const cells: HourlyHeatmapCell[] = grid[r].map((bucket, hour) => {
      rowTotalEvents += bucket.count;
      rowExpSubunits += bucket.expSubunits;
      if (bucket.count > 0) {
        rowActiveHours += 1;
        activeHoursCount += 1;
      }
      const byArena: HourlyArenaBreakdown[] = Array.from(bucket.arenaCounts.entries())
        .map(([arenaId, count]) => ({
          arenaId,
          label: formatArenaDisplayLabel(arenaId),
          count,
        }))
        .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

      return {
        dayKey: dayInfo.dayKey,
        dateLabel: dayInfo.dateLabel,
        hour,
        hourLabel: formatHourShort(hour),
        hourWindowLabel: formatHourWindow(hour),
        count: bucket.count,
        cleanCount: bucket.cleanCount,
        expEarned: Math.round(bucket.expSubunits / 100),
        level: computeHourlyIntensityLevel(bucket.count, busyThreshold),
        byArena,
      };
    });

    totalEvents += rowTotalEvents;

    const rollup = rollups[dayInfo.dayKey];
    const dailyAggregatePrompts = rollup?.promptsTotal ?? 0;
    const rollupHasActivity =
      dailyAggregatePrompts > 0 || (rollup?.dailyExpSubunits ?? 0) > 0;
    const missingHourlyTimestamps = rowTotalEvents === 0 && rollupHasActivity;
    if (missingHourlyTimestamps) {
      hasAnyMissingHourlyData = true;
    }

    return {
      dayKey: dayInfo.dayKey,
      dateLabel: dayInfo.dateLabel,
      label: dayInfo.label,
      isToday: dayInfo.isToday,
      totalEvents: rowTotalEvents,
      totalExpEarned: Math.round(rowExpSubunits / 100),
      activeHours: rowActiveHours,
      missingHourlyTimestamps,
      dailyAggregatePrompts,
      cells,
    };
  });

  return {
    rows,
    daysCount,
    maxHourCount,
    busyThreshold,
    totalEvents,
    activeHoursCount,
    hasAnyMissingHourlyData,
  };
}

/**
 * Computes longest and current consecutive active-day streaks across an ordered
 * list of `{ dayKey, count }` calendar days (matching Contribution Skyline semantics:
 * current streak ends today, or yesterday if today is still 0).
 */
export function computeDailyStreaks(
  orderedDays: ReadonlyArray<{ dayKey: string; count: number }>
): { longest: StudyHeatmapStreak; current: StudyHeatmapStreak } {
  let run = 0;
  let runStart: string | null = null;
  let bestDays = 0;
  let bestStart: string | null = null;
  let bestEnd: string | null = null;

  for (let i = 0; i < orderedDays.length; i++) {
    const item = orderedDays[i];
    if (item.count > 0) {
      if (run === 0) runStart = item.dayKey;
      run += 1;
      if (run > bestDays) {
        bestDays = run;
        bestStart = runStart;
        bestEnd = item.dayKey;
      }
    } else {
      run = 0;
    }
  }

  let j = orderedDays.length - 1;
  if (j >= 0 && orderedDays[j].count === 0) j -= 1;
  const endAt = j;
  while (j >= 0 && orderedDays[j].count > 0) j -= 1;
  const curDays = endAt - j;
  const curStart = curDays > 0 ? orderedDays[j + 1].dayKey : null;
  const curEnd = curDays > 0 ? orderedDays[endAt].dayKey : null;

  return {
    longest: {
      days: bestDays,
      startKey: bestStart,
      endKey: bestEnd,
      rangeLabel: formatDayRange(bestStart, bestEnd, false),
    },
    current: {
      days: curDays > 0 ? curDays : 0,
      startKey: curStart,
      endKey: curEnd,
      rangeLabel: formatDayRange(curStart, curEnd, false),
    },
  };
}

/**
 * Builds the unified 2D square & 3D Skyline model for Weekly (7d x 24h),
 * Monthly (last ~30-35d in calendar weeks x 7 weekdays), or Yearly (last 365d
 * in 53 week columns x 7 weekday rows). Never invents demo activity.
 */
export function buildStudyHeatmapRangeModel(options: {
  range: HeatmapTimeRange;
  ledgerEvents?: readonly LedgerEventV2[] | null;
  dailyRollups?: Record<string, DailyLedgerRollupV2> | null;
  nowMs?: number;
  tzOffsetMin?: number;
}): StudyHeatmapRangeModel {
  const nowMs =
    typeof options.nowMs === 'number' && Number.isFinite(options.nowMs)
      ? options.nowMs
      : Date.now();
  const explicitTz = options.tzOffsetMin;
  const rollups = options.dailyRollups ?? {};

  // Deduplicated daily aggregation from real ledger events + real daily rollups (used for Monthly, Yearly & Weekly streaks)
  const rawDayCounts = new Map<
    string,
    { count: number; expSubunits: number; arenas: Map<string, number> }
  >();
  const seenUids = new Set<string>();
  const seenNonces = new Set<string>();
  const events = options.ledgerEvents ?? [];

  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    if (!ev || !Number.isFinite(ev.ts) || ev.ts <= 0) continue;
    if (isDeprecatedLegacyArena(ev.arena)) continue;
    if (ev.eventUid) {
      if (seenUids.has(ev.eventUid)) continue;
      seenUids.add(ev.eventUid);
    }
    if (ev.dedupNonce) {
      if (seenNonces.has(ev.dedupNonce)) continue;
      seenNonces.add(ev.dedupNonce);
    }
    const parts = extractLocalCalendarParts(ev.ts, explicitTz);
    let rec = rawDayCounts.get(parts.dayKey);
    if (!rec) {
      rec = { count: 0, expSubunits: 0, arenas: new Map<string, number>() };
      rawDayCounts.set(parts.dayKey, rec);
    }
    rec.count += 1;
    rec.expSubunits += computeLedgerEventDailyExpSubunits(ev);
    const arenaKey = ev.arena || 'mode1_forge';
    rec.arenas.set(arenaKey, (rec.arenas.get(arenaKey) ?? 0) + 1);
  }

  const getDailySnapshot = (
    dayKey: string
  ): { count: number; expEarned: number; byArena: HourlyArenaBreakdown[] } => {
    const raw = rawDayCounts.get(dayKey);
    const rollup = rollups[dayKey];
    const rawCount = raw?.count ?? 0;
    const rollupCount = rollup?.promptsTotal ?? 0;
    const count = Math.max(rawCount, rollupCount);
    const rawExp = Math.round((raw?.expSubunits ?? 0) / 100);
    const rollupExp = Math.round((rollup?.dailyExpSubunits ?? 0) / 100);
    const expEarned = Math.max(rawExp, rollupExp);
    const byArena: HourlyArenaBreakdown[] = raw
      ? Array.from(raw.arenas.entries())
          .map(([arenaId, c]) => ({
            arenaId,
            label: formatArenaDisplayLabel(arenaId),
            count: c,
          }))
          .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
      : [];
    return { count, expEarned, byArena };
  };

  if (options.range === 'weekly') {
    const hourly = buildHourlyStudyHeatmap({
      ledgerEvents: options.ledgerEvents,
      dailyRollups: options.dailyRollups,
      nowMs,
      daysCount: 7,
      tzOffsetMin: explicitTz,
    });

    const cells: StudySkylineCell[] = [];
    let bestHourCount = 0;
    let bestHourSub = '-';

    hourly.rows.forEach((row, rowIdx) => {
      row.cells.forEach((cell) => {
        if (cell.count > bestHourCount) {
          bestHourCount = cell.count;
          bestHourSub = `${row.isToday ? 'Today' : row.label} ${cell.hourLabel}`;
        }
        cells.push({
          index: cells.length,
          col: cell.hour,
          row: rowIdx,
          dayKey: row.dayKey,
          dateLabel: row.dateLabel,
          hour: cell.hour,
          hourLabel: cell.hourLabel,
          hourWindowLabel: cell.hourWindowLabel,
          count: cell.count,
          expEarned: cell.expEarned,
          level: cell.level,
          isToday: row.isToday,
          missingHourlyTimestamps: row.missingHourlyTimestamps,
          dailyAggregatePrompts: row.dailyAggregatePrompts,
          byArena: cell.byArena,
        });
      });
    });

    const streaks = computeDailyStreaks(
      hourly.rows.map((r) => ({
        dayKey: r.dayKey,
        count: Math.max(r.totalEvents, r.dailyAggregatePrompts),
      }))
    );

    const firstKey = hourly.rows[0]?.dayKey ?? null;
    const lastKey = hourly.rows[hourly.rows.length - 1]?.dayKey ?? null;

    return {
      range: 'weekly',
      cols: 24,
      rows: hourly.rows.length,
      cells,
      colLabels: HOURLY_HEATMAP_AXIS_TICKS.map((t) => ({ col: t.hour, label: t.label })),
      rowLabels: hourly.rows.map((r, idx) => ({
        row: idx,
        label: r.dateLabel.replace(', ', ' '),
        isToday: false,
        missingHourlyTimestamps: r.missingHourlyTimestamps,
      })),
      maxCount: hourly.maxHourCount,
      busyThreshold: hourly.busyThreshold,
      todayRowIndex: null,
      hasAnyMissingHourlyData: hourly.hasAnyMissingHourlyData,
      stats: {
        totalLabel: '7-day total',
        total: hourly.totalEvents,
        rangeText: formatDayRange(firstKey, lastKey, true),
        busiestLabel: 'Busiest hour',
        busiestCount: bestHourCount,
        busiestSub: bestHourSub,
        longestStreak: streaks.longest,
        currentStreak: streaks.current,
        activeCells: hourly.activeHoursCount,
      },
    };
  }

  // Monthly: trailing 30 days aligned to Sunday week start -> 7-column calendar
  // Yearly: full current calendar year (Jan 1..Dec 31, e.g. Jan 1, 2027 - Dec 31, 2027)
  const todayParts = extractLocalCalendarParts(nowMs, explicitTz);
  const endUtc = Date.parse(`${todayParts.dayKey}T00:00:00.000Z`);
  const isMonthly = options.range === 'monthly';
  const currentYear = Number(todayParts.dayKey.slice(0, 4));

  const rawDays: Array<{
    dayKey: string;
    dateLabel: string;
    dayOfMonth: number;
    week: number;
    day: number;
    count: number;
    expEarned: number;
    byArena: HourlyArenaBreakdown[];
    isToday: boolean;
  }> = [];

  if (isMonthly) {
    let startUtc = endUtc - 29 * HEATMAP_DAY_MS;
    const startDow = new Date(startUtc).getUTCDay(); // 0 = Sun
    startUtc -= startDow * HEATMAP_DAY_MS;
    for (let ms = startUtc, i = 0; ms <= endUtc; ms += HEATMAP_DAY_MS, i++) {
      const d = new Date(ms);
      const dayKey = utcMsToDayKey(ms);
      const wd = d.getUTCDay();
      const dayOfMonth = d.getUTCDate();
      const dateLabel = `${WEEKDAY_SHORT[wd]}, ${MONTH_SHORT[d.getUTCMonth()]} ${dayOfMonth}`;
      const snap = getDailySnapshot(dayKey);
      rawDays.push({
        dayKey,
        dateLabel,
        dayOfMonth,
        week: Math.floor(i / 7),
        day: i % 7,
        count: snap.count,
        expEarned: snap.expEarned,
        byArena: snap.byArena,
        isToday: dayKey === todayParts.dayKey,
      });
    }
  } else {
    const jan1Utc = Date.UTC(currentYear, 0, 1);
    const dec31Utc = Date.UTC(currentYear, 11, 31);
    const jan1Dow = new Date(jan1Utc).getUTCDay(); // 0 = Sun
    const gridOriginUtc = jan1Utc - jan1Dow * HEATMAP_DAY_MS;

    for (let ms = jan1Utc; ms <= dec31Utc; ms += HEATMAP_DAY_MS) {
      const d = new Date(ms);
      const dayKey = utcMsToDayKey(ms);
      const wd = d.getUTCDay();
      const dayOfMonth = d.getUTCDate();
      const dateLabel = `${WEEKDAY_SHORT[wd]}, ${MONTH_SHORT[d.getUTCMonth()]} ${dayOfMonth}`;
      const snap = getDailySnapshot(dayKey);
      const offsetDays = Math.round((ms - gridOriginUtc) / HEATMAP_DAY_MS);
      rawDays.push({
        dayKey,
        dateLabel,
        dayOfMonth,
        week: Math.floor(offsetDays / 7),
        day: wd,
        count: snap.count,
        expEarned: snap.expEarned,
        byArena: snap.byArena,
        isToday: dayKey === todayParts.dayKey,
      });
    }
  }

  const nonZero = rawDays
    .map((d) => d.count)
    .filter((c) => c > 0)
    .sort((a, b) => a - b);
  const busyThreshold = nonZero.length
    ? Math.max(4, nonZero[Math.floor(0.95 * (nonZero.length - 1))])
    : 8;
  const maxCount = nonZero.length ? nonZero[nonZero.length - 1] : 0;

  let total = 0;
  let activeCells = 0;
  let busiestCount = 0;
  let busiestKey: string | null = null;

  const cells: StudySkylineCell[] = rawDays.map((d, index) => {
    total += d.count;
    if (d.count > 0) activeCells += 1;
    if (d.count > busiestCount) {
      busiestCount = d.count;
      busiestKey = d.dayKey;
    }
    return {
      index,
      // Monthly uses a readable 7-column calendar (col = Sun..Sat, row = week);
      // Yearly uses the full calendar year (Jan 1 - Dec 31) week columns x 7 weekday rows.
      col: isMonthly ? d.day : d.week,
      row: isMonthly ? d.week : d.day,
      dayKey: d.dayKey,
      dateLabel: d.dateLabel,
      dayOfMonth: d.dayOfMonth,
      count: d.count,
      expEarned: d.expEarned,
      level: computeHourlyIntensityLevel(d.count, busyThreshold),
      isToday: d.isToday,
      byArena: d.byArena,
    };
  });

  const weeks = rawDays.length ? rawDays[rawDays.length - 1].week + 1 : 0;
  const colLabels: StudySkylineColLabel[] = [];
  const rowLabels: StudySkylineRowLabel[] = [];

  if (options.range === 'yearly') {
    const firstWeekOfMonth = new Map<number, number>();
    for (const d of rawDays) {
      const monthNum = Number(d.dayKey.slice(5, 7));
      if (!firstWeekOfMonth.has(monthNum)) {
        firstWeekOfMonth.set(monthNum, d.week);
      }
    }
    for (let m = 1; m <= 12; m++) {
      const w = firstWeekOfMonth.get(m);
      if (w !== undefined) {
        colLabels.push({ col: w, label: MONTH_SHORT[m - 1] ?? '' });
      }
    }
    rowLabels.push(
      { row: 1, label: 'Mon' },
      { row: 3, label: 'Wed' },
      { row: 5, label: 'Fri' }
    );
  } else {
    // Monthly 7-column calendar: Sun..Sat headers across top, week-start dates down left
    for (let wd = 0; wd < 7; wd++) {
      colLabels.push({ col: wd, label: WEEKDAY_SHORT[wd] });
    }
    for (let w = 0; w < weeks; w++) {
      const c = rawDays[w * 7];
      if (!c) break;
      rowLabels.push({ row: w, label: formatDayKeyShort(c.dayKey, false) });
    }
  }

  // Evaluate streaks only up through Today so future calendar days in Yearly view never zero out current streak
  const streakDays = isMonthly
    ? rawDays
    : rawDays.filter((d) => d.dayKey <= todayParts.dayKey);
  const streaks = computeDailyStreaks(
    streakDays.map((d) => ({ dayKey: d.dayKey, count: d.count }))
  );
  const firstKey = rawDays[0]?.dayKey ?? null;
  const lastKey = rawDays[rawDays.length - 1]?.dayKey ?? null;

  return {
    range: options.range,
    cols: isMonthly ? 7 : weeks,
    rows: isMonthly ? weeks : 7,
    cells,
    colLabels,
    rowLabels,
    maxCount,
    busyThreshold,
    todayRowIndex: null,
    hasAnyMissingHourlyData: false,
    stats: {
      totalLabel: options.range === 'monthly' ? '30-day total' : `${currentYear} total`,
      total,
      rangeText: formatDayRange(firstKey, lastKey, true),
      busiestLabel: 'Busiest day',
      busiestCount,
      busiestSub: busiestKey ? formatDayKeyShort(busiestKey, false) : '-',
      longestStreak: streaks.longest,
      currentStreak: streaks.current,
      activeCells,
    },
  };
}

// =============================================================================
// PURE 3D SKYLINE CAMERA, WAVE MORPH & PROJECTION MATH (FROM heatmap.txt)
// =============================================================================

export const SKYLINE_WAVE = 0.42;
export const SKYLINE_YAW_3D = Math.PI / 4;
export const SKYLINE_ELEV_3D = (34 * Math.PI) / 180;
export const SKYLINE_YAW_RANGE: readonly [number, number] = [
  (8 * Math.PI) / 180,
  (82 * Math.PI) / 180,
] as const;
export const SKYLINE_ELEV_RANGE: readonly [number, number] = [
  (18 * Math.PI) / 180,
  (62 * Math.PI) / 180,
] as const;

export interface SkylineCamera {
  cs: number;
  sn: number;
  se: number;
  ce: number;
}

export const skylineClamp01 = (v: number): number => (v > 0 ? (v < 1 ? v : 1) : 0);
export const skylineLerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const skylineEaseInOutCubic = (x: number): number => {
  const t = skylineClamp01(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
export const skylineEaseOutCubic = (x: number): number => 1 - Math.pow(1 - skylineClamp01(x), 3);
export const skylineSmoothstep = (a: number, b: number, x: number): number => {
  const t = skylineClamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function skylineBarHeight(count: number, max: number, scale = 1): number {
  return count > 0 && max > 0 ? 0.4 + Math.pow(count / max, 0.85) * 7.2 * scale : 0.2;
}

export function skylineRiseAt(
  t: number,
  col: number,
  cols: number,
  row: number,
  rows: number
): number {
  const colFrac = cols > 1 ? col / (cols - 1) : 0;
  const rowFrac = rows > 1 ? row / (rows - 1) : 0;
  const delay = colFrac * 0.36 + rowFrac * 0.06;
  return skylineEaseOutCubic((t - delay) / (1 - SKYLINE_WAVE));
}

export function skylineCamera(e: number, dYaw = 0, dElev = 0): SkylineCamera {
  const yaw = Math.min(SKYLINE_YAW_RANGE[1], Math.max(0, skylineLerp(0, SKYLINE_YAW_3D + dYaw, e)));
  const elev = skylineLerp(
    Math.PI / 2,
    Math.min(SKYLINE_ELEV_RANGE[1], Math.max(SKYLINE_ELEV_RANGE[0], SKYLINE_ELEV_3D + dElev)),
    e
  );
  return {
    cs: Math.cos(yaw),
    sn: Math.sin(yaw),
    se: Math.sin(elev),
    ce: Math.cos(elev),
  };
}

export function skylineProject(
  cam: SkylineCamera,
  x: number,
  y: number,
  z: number
): [number, number] {
  return [x * cam.cs - y * cam.sn, (x * cam.sn + y * cam.cs) * cam.se - z * cam.ce];
}
