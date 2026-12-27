/**
 * KUROGANE · Hybrid Logical Clock (HLC), Configurable Dawn Study-Day Math & Active Heartbeat
 *
 * Guarantees:
 *  - Lexicographically sortable fixed-width HLC strings across devices and clock skews.
 *  - Pure integer UTC calendar arithmetic for studyDay keys (100% immune to 23h/25h DST shifts).
 *  - Configurable 00:00-06:00 local rollover hour (default 04:00 AM Dawn).
 *  - Trans-Pacific / international timezone travel guard (|tzDelta| >= 180 min).
 *  - Foreground cognitive engagement heartbeat isolating active study time from idle open tabs.
 */

import type { ResponseModality, TimingProvenance } from '../types/lifelongProfile';

export const DEFAULT_ROLLOVER_HOUR = 4;
export const MIN_ROLLOVER_HOUR = 0;
export const MAX_ROLLOVER_HOUR = 6;

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;
export const EXTREME_CLOCK_SKEW_MS = DAY_MS;

export interface ParsedHlc {
  ms: number;
  counter: number;
  deviceId: string;
}

export interface AdvancedHlcResult {
  hlc: string;
  hlcMs: number;
  counter: number;
  /** Positive milliseconds by which physical wall clock lagged the prior HLC. */
  clockSkewMs: number;
  /** True if physical clock jumped backward by > 24h (e.g. broken OS/CMOS clock). */
  extremeBackwardSkew: boolean;
}

export function clampRolloverHour(hour?: number): number {
  if (typeof hour !== 'number' || !Number.isFinite(hour)) return DEFAULT_ROLLOVER_HOUR;
  const rounded = Math.round(hour);
  return Math.max(MIN_ROLLOVER_HOUR, Math.min(MAX_ROLLOVER_HOUR, rounded));
}

export function formatHlc(ms: number, counter: number, deviceId: string): string {
  const safeMs = Math.max(0, Math.floor(Number.isFinite(ms) ? ms : 0));
  const safeCounter = Math.max(0, Math.min(99_999, Math.floor(Number.isFinite(counter) ? counter : 0)));
  const safeDev = (deviceId || 'dev_local').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${String(safeMs).padStart(15, '0')}:${String(safeCounter).padStart(5, '0')}:${safeDev}`;
}

export function parseHlc(hlc?: string | null): ParsedHlc | null {
  if (!hlc || typeof hlc !== 'string') return null;
  const firstColon = hlc.indexOf(':');
  if (firstColon <= 0) return null;
  const secondColon = hlc.indexOf(':', firstColon + 1);
  if (secondColon <= firstColon + 1) return null;
  const ms = Number(hlc.slice(0, firstColon));
  const counter = Number(hlc.slice(firstColon + 1, secondColon));
  const deviceId = hlc.slice(secondColon + 1);
  if (!Number.isFinite(ms) || !Number.isFinite(counter) || !deviceId) return null;
  return { ms, counter, deviceId };
}

export function compareHlc(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

/**
 * Advances the Hybrid Logical Clock monotonically even when wall-clock time regresses
 * after cross-device sync or NTP drift.
 */
export function advanceHlc(
  wallNowMs: number,
  prevHlc: string | null | undefined,
  deviceId: string
): AdvancedHlcResult {
  const safeWall = Number.isFinite(wallNowMs) && wallNowMs > 0 ? Math.floor(wallNowMs) : Date.now();
  const prev = parseHlc(prevHlc);
  if (!prev) {
    return {
      hlc: formatHlc(safeWall, 0, deviceId),
      hlcMs: safeWall,
      counter: 0,
      clockSkewMs: 0,
      extremeBackwardSkew: false,
    };
  }

  if (safeWall > prev.ms) {
    return {
      hlc: formatHlc(safeWall, 0, deviceId),
      hlcMs: safeWall,
      counter: 0,
      clockSkewMs: 0,
      extremeBackwardSkew: false,
    };
  }

  const clockSkewMs = Math.max(0, prev.ms - safeWall);
  const nextCounter = prev.counter + 1;
  return {
    hlc: formatHlc(prev.ms, nextCounter, deviceId),
    hlcMs: prev.ms,
    counter: nextCounter,
    clockSkewMs,
    extremeBackwardSkew: clockSkewMs > EXTREME_CLOCK_SKEW_MS,
  };
}

/**
 * Returns local timezone offset in minutes east of UTC (e.g. +540 JST, -300 EST).
 */
export function getLocalTzOffsetMin(utcMs: number = Date.now()): number {
  return -new Date(utcMs).getTimezoneOffset();
}

/**
 * Formats a UTC millisecond timestamp into YYYY-MM-DD using pure UTC calendar fields.
 */
function formatUtcDateKey(shiftedUtcMs: number): string {
  const d = new Date(shiftedUtcMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Computes Kurogane's studyDay key ('YYYY-MM-DD') using the configured Dawn rollover hour.
 * Example (rolloverHour = 4):
 *   2026-03-14 23:45 -> '2026-03-14'
 *   2026-03-15 02:30 -> '2026-03-14' (still the same late-night study day!)
 *   2026-03-15 04:00 -> '2026-03-15'
 */
export function computeStudyDayKey(
  utcMs: number,
  tzOffsetMin: number = getLocalTzOffsetMin(utcMs),
  rolloverHour: number = DEFAULT_ROLLOVER_HOUR
): string {
  const safeRoll = clampRolloverHour(rolloverHour);
  const shifted = utcMs + (tzOffsetMin - safeRoll * 60) * MINUTE_MS;
  return formatUtcDateKey(shifted);
}

/**
 * Extracts 'YYYY-MM' from a 'YYYY-MM-DD' studyDay key.
 */
export function studyDayToMonthKey(studyDay: string): string {
  return studyDay.slice(0, 7);
}

function parseStudyDayUtcMs(dayKey: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayKey);
  if (!m) return NaN;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

/**
 * Adds integer calendar days to a YYYY-MM-DD key using pure UTC arithmetic (100% DST-immune).
 */
export function addStudyDays(dayKey: string, deltaDays: number): string {
  const base = parseStudyDayUtcMs(dayKey);
  if (!Number.isFinite(base)) return dayKey;
  return formatUtcDateKey(base + Math.round(deltaDays) * DAY_MS);
}

/**
 * Exact signed calendar day difference (dayB - dayA) using pure UTC arithmetic.
 */
export function diffStudyDays(dayA: string, dayB: string): number {
  const a = parseStudyDayUtcMs(dayA);
  const b = parseStudyDayUtcMs(dayB);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.round((b - a) / DAY_MS);
}

/**
 * Evaluates calendar continuity across international flights (|tzDelta| >= 180 min).
 * Checks day gap in both departure and arrival offsets so crossing the International Date Line
 * never falsely fractures continuity.
 */
export function computeTravelSafeStudyDayGap(params: {
  prevTs: number;
  prevTzMin: number;
  nextTs: number;
  nextTzMin: number;
  rolloverHour?: number;
}): { gapDays: number; travelGuardApplied: boolean; prevDay: string; nextDay: string } {
  const roll = clampRolloverHour(params.rolloverHour);
  const prevDay = computeStudyDayKey(params.prevTs, params.prevTzMin, roll);
  const nextDay = computeStudyDayKey(params.nextTs, params.nextTzMin, roll);
  const directGap = Math.max(0, diffStudyDays(prevDay, nextDay));

  if (Math.abs(params.nextTzMin - params.prevTzMin) < 180) {
    return { gapDays: directGap, travelGuardApplied: false, prevDay, nextDay };
  }

  // Evaluate elapsed study days in both the departure timezone and arrival timezone
  const nextInPrevTz = computeStudyDayKey(params.nextTs, params.prevTzMin, roll);
  const prevInNextTz = computeStudyDayKey(params.prevTs, params.nextTzMin, roll);
  const gapInDeparture = Math.max(0, diffStudyDays(prevDay, nextInPrevTz));
  const gapInArrival = Math.max(0, diffStudyDays(prevInNextTz, nextDay));
  const bestGap = Math.min(directGap, gapInDeparture, gapInArrival);

  return {
    gapDays: bestGap,
    travelGuardApplied: bestGap < directGap,
    prevDay,
    nextDay,
  };
}

/**
 * Modality-calibrated engagement ceiling (ms) per single interaction so idle open tabs
 * never distort active study-time velocity.
 */
export function getModalityActiveCapMs(modality: ResponseModality): number {
  switch (modality) {
    case 'passive_inspect':
      return 20_000;
    case 'mcq_binary':
    case 'mcq_3':
    case 'mcq_k':
    case 'select_all_k_m':
    case 'self_graded_fsrs':
      return 25_000;
    case 'typed_kana':
    case 'typed_kanji_jp':
      return 45_000;
    case 'kumi_tiles':
    case 'slot_sandbox':
    case 'handwriting_svg':
    case 'free_response':
      return 75_000;
    default:
      return 30_000;
  }
}

export function computeEngagedActiveMs(params: {
  rawElapsedMs: number;
  modality: ResponseModality;
  wasBackgrounded?: boolean;
  hiddenDurationMs?: number;
  clockSkewAdjusted?: boolean;
}): { activeMs: number; timingProvenance: TimingProvenance } {
  const safeRaw = Math.max(0, Number.isFinite(params.rawElapsedMs) ? Math.round(params.rawElapsedMs) : 0);
  const capMs = getModalityActiveCapMs(params.modality);

  if (params.clockSkewAdjusted) {
    return {
      activeMs: Math.min(safeRaw, capMs),
      timingProvenance: 'clock_skew_adjusted',
    };
  }

  if (params.wasBackgrounded || (params.hiddenDurationMs ?? 0) > 0) {
    const fgMs = Math.max(0, safeRaw - Math.max(0, Math.round(params.hiddenDurationMs ?? safeRaw)));
    return {
      activeMs: Math.min(fgMs, capMs),
      timingProvenance: 'focus_interrupted',
    };
  }

  if (safeRaw > capMs) {
    return {
      activeMs: capMs,
      timingProvenance: 'clamped_cap',
    };
  }

  return {
    activeMs: safeRaw,
    timingProvenance: 'measured_fg',
  };
}

/**
 * Stateful foreground engagement heartbeat for interactive prompts.
 * Excludes backgrounded/hidden tab periods cleanly from activeMs.
 */
export class ActiveStudyHeartbeat {
  private startedAt: number;
  private hiddenSince: number | null = null;
  private accumulatedHiddenMs = 0;
  private interrupted = false;

  constructor(nowMs: number = Date.now()) {
    this.startedAt = nowMs;
  }

  reset(nowMs: number = Date.now()): void {
    this.startedAt = nowMs;
    this.hiddenSince = null;
    this.accumulatedHiddenMs = 0;
    this.interrupted = false;
  }

  onHiddenOrBlur(nowMs: number = Date.now()): void {
    if (this.hiddenSince === null) {
      this.hiddenSince = nowMs;
      this.interrupted = true;
    }
  }

  onVisibleOrFocus(nowMs: number = Date.now()): void {
    if (this.hiddenSince !== null) {
      this.accumulatedHiddenMs += Math.max(0, nowMs - this.hiddenSince);
      this.hiddenSince = null;
    }
  }

  snapshot(modality: ResponseModality, nowMs: number = Date.now()): {
    elapsedMs: number;
    activeMs: number;
    timingProvenance: TimingProvenance;
  } {
    const ongoingHidden = this.hiddenSince !== null ? Math.max(0, nowMs - this.hiddenSince) : 0;
    const totalHidden = this.accumulatedHiddenMs + ongoingHidden;
    const rawElapsedMs = Math.max(0, Math.round(nowMs - this.startedAt));
    const { activeMs, timingProvenance } = computeEngagedActiveMs({
      rawElapsedMs,
      modality,
      wasBackgrounded: this.interrupted || ongoingHidden > 0,
      hiddenDurationMs: totalHidden,
    });
    return { elapsedMs: rawElapsedMs, activeMs, timingProvenance };
  }
}
