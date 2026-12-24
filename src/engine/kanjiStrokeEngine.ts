/**
 * KUROGANE KANJIVG STROKE-ORDER & GEOMETRIC VERIFICATION ENGINE
 *
 * Powered by authentic Japanese MEXT schoolbook stroke paths from KanjiVG (CC BY-SA 3.0),
 * covering all 2,227 Kurogane kanji in a 109x109 normalized coordinate space.
 *
 * Features:
 * - Pure TypeScript SVG path Bezier sampler (works identically in browser & Node tests)
 * - 32-point arc-length resampling
 * - Multi-signal geometric grading: direction cosine, start/end anchors, centroid shape,
 *   length ratio, tiny-dot (ten) tolerance, backwards-stroke detection, and out-of-order detection!
 */

export interface StrokePoint {
  x: number;
  y: number;
}

export type StrokeStrictness = 'guided' | 'ghost' | 'start_dot' | 'blind';

export type StrokeEvalStatus =
  | 'accepted'
  | 'backwards'
  | 'wrong_order'
  | 'too_short'
  | 'wrong_shape';

export interface StrokeEvaluationResult {
  accepted: boolean;
  status: StrokeEvalStatus;
  /** 0..100 geometric accuracy score (0 when rejected) */
  accuracy: number;
  /** Expected 1-based stroke number */
  expectedStrokeNum: number;
  /** If out of order, the 1-based stroke number the user actually drew */
  matchedLaterStrokeNum?: number;
  /** Crisp, immediate coaching feedback */
  feedback: string;
}

export const KANJIVG_VIEWBOX_SIZE = 109;

// =============================================================================
// 0. PERSISTENT STROKE GUIDE VISIBILITY PREFERENCE (REMEMBERED ACROSS CARDS/RUNS)
// =============================================================================

export const STROKE_GUIDE_PREF_STORAGE_KEY = 'kurogane_stroke_guide_visible_v1';
export const STROKE_GUIDE_CHANGE_EVENT = 'kurogane-stroke-guide-pref-change';

/**
 * Loads the user's explicit stroke guide preference:
 * - `false` = user toggled Guide OFF (stays off across kanji, reps, modes & reloads until toggled ON)
 * - `true`  = user explicitly toggled Guide ON
 * - `null`  = user has never explicitly toggled it (use default for active strictness)
 */
export function loadStrokeGuidePreference(): boolean | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STROKE_GUIDE_PREF_STORAGE_KEY);
    if (raw === '0' || raw === 'false') return false;
    if (raw === '1' || raw === 'true') return true;
  } catch {
    // Ignore storage access restrictions
  }
  return null;
}

export function saveStrokeGuidePreference(visible: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STROKE_GUIDE_PREF_STORAGE_KEY, visible ? '1' : '0');
    window.dispatchEvent(
      new CustomEvent<boolean>(STROKE_GUIDE_CHANGE_EVENT, { detail: visible })
    );
  } catch {
    // Ignore storage quota/privacy errors
  }
}

/**
 * Resolves initial guide visibility cleanly:
 * - Blind Kanken Exam (`examMode: true`) ALWAYS hides guides without overwriting saved drill prefs.
 * - If the user explicitly toggled Guide OFF or ON (`savedPref !== null`), honor it persistently!
 * - Otherwise default to visible for `guided` / `ghost`, hidden for `start_dot` / `blind`.
 */
export function resolveInitialGuideVisibility(params: {
  examMode: boolean;
  strictness: StrokeStrictness;
  savedPref: boolean | null;
}): boolean {
  if (params.examMode) return false;
  if (params.savedPref !== null) return params.savedPref;
  return params.strictness === 'guided' || params.strictness === 'ghost';
}

/**
 * Computes exact Mode 1 Trace-to-Recharge Lumen milestones from the kanji's real stroke count.
 * - Kanji with 1..6 strokes: complete all strokes -> +4 Lumen (never asks for 2 strokes on a 1-stroke kanji!).
 * - Kanji with 7+ strokes: hitting ~60% unlocks an optional manual "+4 ◆ Claim Now" button without yanking the pad,
 *   while finishing the full kanji automatically awards +5 ◆ Full Trace Bonus!
 */
export function computeLumenTraceTarget(totalStrokes: number): {
  totalStrokes: number;
  earlyClaimStrokes: number | null;
  fullRewardLumen: number;
  earlyRewardLumen: number;
} {
  const safeTotal = Math.max(1, Math.round(totalStrokes));
  if (safeTotal <= 6) {
    return {
      totalStrokes: safeTotal,
      earlyClaimStrokes: null,
      fullRewardLumen: 4,
      earlyRewardLumen: 4,
    };
  }
  return {
    totalStrokes: safeTotal,
    earlyClaimStrokes: Math.min(safeTotal - 1, Math.max(4, Math.ceil(safeTotal * 0.6))),
    fullRewardLumen: 5,
    earlyRewardLumen: 4,
  };
}

// =============================================================================
// 1. LAZY CACHED KANJIVG STROKE DATASET LOADER (0 KB INITIAL BUNDLE OVERHEAD!)
// =============================================================================

let cachedStrokeMap: Record<string, string[]> | null = null;
let inflightLoad: Promise<Record<string, string[]>> | null = null;

export function getCachedKanjiVgMap(): Record<string, string[]> | null {
  return cachedStrokeMap;
}

export function getCachedKanjiStrokes(char: string): string[] | null {
  return cachedStrokeMap?.[char] ?? null;
}

export function setKanjiVgMapForTests(map: Record<string, string[]>): void {
  cachedStrokeMap = map;
}

export async function loadKanjiVgStrokeMap(): Promise<Record<string, string[]>> {
  if (cachedStrokeMap) return cachedStrokeMap;
  if (inflightLoad) return inflightLoad;

  inflightLoad = fetch('/data/kanjivg-strokes.json')
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status} loading kanjivg-strokes.json`);
      return res.json() as Promise<Record<string, string[]>>;
    })
    .then((data) => {
      cachedStrokeMap = data;
      return data;
    })
    .catch((err) => {
      inflightLoad = null;
      throw err;
    });

  return inflightLoad;
}

// =============================================================================
// 2. PURE TYPESCRIPT SVG PATH PARSER & CUBIC/QUADRATIC BEZIER SAMPLER
// =============================================================================

const TOKEN_RE = /[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g;

function evalCubic(
  p0: StrokePoint,
  p1: StrokePoint,
  p2: StrokePoint,
  p3: StrokePoint,
  t: number
): StrokePoint {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return {
    x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
    y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
  };
}

function evalQuadratic(
  p0: StrokePoint,
  p1: StrokePoint,
  p2: StrokePoint,
  t: number
): StrokePoint {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
}

/**
 * Parses any KanjiVG SVG path `d` string into a dense raw polyline in 109x109 space.
 */
export function parseSvgPathToPolyline(d: string, stepsPerCurve = 12): StrokePoint[] {
  const tokens = d.match(TOKEN_RE);
  if (!tokens || tokens.length === 0) return [];

  const pts: StrokePoint[] = [];
  let i = 0;
  let cmd = '';
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let lastCtrlX = 0;
  let lastCtrlY = 0;
  let lastCmd = '';

  const isCmd = (tok: string) => /^[a-zA-Z]$/.test(tok);
  const nextNum = (): number => {
    const val = parseFloat(tokens[i++] ?? '0');
    return Number.isFinite(val) ? val : 0;
  };
  const pushPt = (x: number, y: number) => {
    const prev = pts[pts.length - 1];
    if (!prev || Math.hypot(x - prev.x, y - prev.y) > 0.05) {
      pts.push({ x, y });
    }
  };

  while (i < tokens.length) {
    if (isCmd(tokens[i])) {
      cmd = tokens[i++];
    } else if (cmd === 'M') {
      cmd = 'L';
    } else if (cmd === 'm') {
      cmd = 'l';
    }

    switch (cmd) {
      case 'M': {
        cx = nextNum();
        cy = nextNum();
        sx = cx;
        sy = cy;
        pushPt(cx, cy);
        lastCmd = cmd;
        break;
      }
      case 'm': {
        cx += nextNum();
        cy += nextNum();
        sx = cx;
        sy = cy;
        pushPt(cx, cy);
        lastCmd = cmd;
        break;
      }
      case 'L': {
        const nx = nextNum();
        const ny = nextNum();
        pushPt(nx, ny);
        cx = nx;
        cy = ny;
        lastCmd = cmd;
        break;
      }
      case 'l': {
        const nx = cx + nextNum();
        const ny = cy + nextNum();
        pushPt(nx, ny);
        cx = nx;
        cy = ny;
        lastCmd = cmd;
        break;
      }
      case 'H': {
        cx = nextNum();
        pushPt(cx, cy);
        lastCmd = cmd;
        break;
      }
      case 'h': {
        cx += nextNum();
        pushPt(cx, cy);
        lastCmd = cmd;
        break;
      }
      case 'V': {
        cy = nextNum();
        pushPt(cx, cy);
        lastCmd = cmd;
        break;
      }
      case 'v': {
        cy += nextNum();
        pushPt(cx, cy);
        lastCmd = cmd;
        break;
      }
      case 'C': {
        const x1 = nextNum();
        const y1 = nextNum();
        const x2 = nextNum();
        const y2 = nextNum();
        const x3 = nextNum();
        const y3 = nextNum();
        const p0 = { x: cx, y: cy };
        const p1 = { x: x1, y: y1 };
        const p2 = { x: x2, y: y2 };
        const p3 = { x: x3, y: y3 };
        for (let s = 1; s <= stepsPerCurve; s++) {
          const p = evalCubic(p0, p1, p2, p3, s / stepsPerCurve);
          pushPt(p.x, p.y);
        }
        lastCtrlX = x2;
        lastCtrlY = y2;
        cx = x3;
        cy = y3;
        lastCmd = cmd;
        break;
      }
      case 'c': {
        const x1 = cx + nextNum();
        const y1 = cy + nextNum();
        const x2 = cx + nextNum();
        const y2 = cy + nextNum();
        const x3 = cx + nextNum();
        const y3 = cy + nextNum();
        const p0 = { x: cx, y: cy };
        const p1 = { x: x1, y: y1 };
        const p2 = { x: x2, y: y2 };
        const p3 = { x: x3, y: y3 };
        for (let s = 1; s <= stepsPerCurve; s++) {
          const p = evalCubic(p0, p1, p2, p3, s / stepsPerCurve);
          pushPt(p.x, p.y);
        }
        lastCtrlX = x2;
        lastCtrlY = y2;
        cx = x3;
        cy = y3;
        lastCmd = cmd;
        break;
      }
      case 'S':
      case 's': {
        const isRel = cmd === 's';
        const reflX =
          lastCmd === 'C' || lastCmd === 'c' || lastCmd === 'S' || lastCmd === 's'
            ? 2 * cx - lastCtrlX
            : cx;
        const reflY =
          lastCmd === 'C' || lastCmd === 'c' || lastCmd === 'S' || lastCmd === 's'
            ? 2 * cy - lastCtrlY
            : cy;
        const x2 = (isRel ? cx : 0) + nextNum();
        const y2 = (isRel ? cy : 0) + nextNum();
        const x3 = (isRel ? cx : 0) + nextNum();
        const y3 = (isRel ? cy : 0) + nextNum();
        const p0 = { x: cx, y: cy };
        const p1 = { x: reflX, y: reflY };
        const p2 = { x: x2, y: y2 };
        const p3 = { x: x3, y: y3 };
        for (let s = 1; s <= stepsPerCurve; s++) {
          const p = evalCubic(p0, p1, p2, p3, s / stepsPerCurve);
          pushPt(p.x, p.y);
        }
        lastCtrlX = x2;
        lastCtrlY = y2;
        cx = x3;
        cy = y3;
        lastCmd = cmd;
        break;
      }
      case 'Q':
      case 'q': {
        const isRel = cmd === 'q';
        const x1 = (isRel ? cx : 0) + nextNum();
        const y1 = (isRel ? cy : 0) + nextNum();
        const x2 = (isRel ? cx : 0) + nextNum();
        const y2 = (isRel ? cy : 0) + nextNum();
        const p0 = { x: cx, y: cy };
        const p1 = { x: x1, y: y1 };
        const p2 = { x: x2, y: y2 };
        for (let s = 1; s <= stepsPerCurve; s++) {
          const p = evalQuadratic(p0, p1, p2, s / stepsPerCurve);
          pushPt(p.x, p.y);
        }
        lastCtrlX = x1;
        lastCtrlY = y1;
        cx = x2;
        cy = y2;
        lastCmd = cmd;
        break;
      }
      case 'Z':
      case 'z': {
        pushPt(sx, sy);
        cx = sx;
        cy = sy;
        lastCmd = cmd;
        break;
      }
      default: {
        // Safely skip unknown command tokens
        i++;
        break;
      }
    }
  }

  return pts;
}

export function polylineLength(pts: StrokePoint[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  return len;
}

/**
 * Resamples any polyline into `count` strictly equidistant points along arc length.
 */
export function resamplePolyline(pts: StrokePoint[], count = 32): StrokePoint[] {
  if (pts.length === 0) return [];
  if (pts.length === 1) return Array.from({ length: count }, () => ({ ...pts[0] }));

  const totalLen = polylineLength(pts);
  if (totalLen < 0.001) {
    return Array.from({ length: count }, () => ({ ...pts[0] }));
  }

  const out: StrokePoint[] = [{ ...pts[0] }];
  const step = totalLen / (count - 1);
  let targetDist = step;
  let accum = 0;
  let idx = 1;

  while (out.length < count && idx < pts.length) {
    const a = pts[idx - 1];
    const b = pts[idx];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    if (accum + segLen >= targetDist && segLen > 0.0001) {
      const ratio = (targetDist - accum) / segLen;
      out.push({
        x: a.x + (b.x - a.x) * ratio,
        y: a.y + (b.y - a.y) * ratio,
      });
      targetDist += step;
    } else {
      accum += segLen;
      idx++;
    }
  }

  while (out.length < count) {
    out.push({ ...pts[pts.length - 1] });
  }
  return out;
}

const sampledPathCache = new Map<string, StrokePoint[]>();

export function sampleKanjiVgStroke(d: string, count = 32): StrokePoint[] {
  const key = `${count}:${d}`;
  const hit = sampledPathCache.get(key);
  if (hit) return hit;
  const raw = parseSvgPathToPolyline(d, 12);
  const resampled = resamplePolyline(raw, count);
  if (sampledPathCache.size < 12000) {
    sampledPathCache.set(key, resampled);
  }
  return resampled;
}

function computeCentroid(pts: StrokePoint[]): StrokePoint {
  let sx = 0;
  let sy = 0;
  for (const p of pts) {
    sx += p.x;
    sy += p.y;
  }
  const n = Math.max(1, pts.length);
  return { x: sx / n, y: sy / n };
}

function meanPointDistance(a: StrokePoint[], b: StrokePoint[]): number {
  const n = Math.min(a.length, b.length);
  if (n === 0) return 999;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    sum += Math.hypot(a[i].x - b[i].x, a[i].y - b[i].y);
  }
  return sum / n;
}

function centroidAlignedDistance(a: StrokePoint[], b: StrokePoint[]): number {
  const ca = computeCentroid(a);
  const cb = computeCentroid(b);
  const dx = cb.x - ca.x;
  const dy = cb.y - ca.y;
  const n = Math.min(a.length, b.length);
  if (n === 0) return 999;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    sum += Math.hypot(a[i].x + dx - b[i].x, a[i].y + dy - b[i].y);
  }
  return sum / n;
}

function segmentDirectionAlignment(a: StrokePoint[], b: StrokePoint[]): {
  overallCos: number;
  quarterAvgCos: number;
} {
  const n = Math.min(a.length, b.length);
  if (n < 2) return { overallCos: 1, quarterAvgCos: 1 };

  const cosBetween = (ax: number, ay: number, bx: number, by: number): number => {
    const la = Math.hypot(ax, ay);
    const lb = Math.hypot(bx, by);
    if (la < 0.5 || lb < 0.5) return 0;
    return (ax * bx + ay * by) / (la * lb);
  };

  const overallCos = cosBetween(
    a[n - 1].x - a[0].x,
    a[n - 1].y - a[0].y,
    b[n - 1].x - b[0].x,
    b[n - 1].y - b[0].y
  );

  // Quarter-segment alignment accurately catches hooks (hane) and corners (ore) like 口 or 乙!
  const chunks = 4;
  let sum = 0;
  let valid = 0;
  for (let c = 0; c < chunks; c++) {
    const i0 = Math.floor((c / chunks) * (n - 1));
    const i1 = Math.floor(((c + 1) / chunks) * (n - 1));
    if (i1 <= i0) continue;
    sum += cosBetween(
      a[i1].x - a[i0].x,
      a[i1].y - a[i0].y,
      b[i1].x - b[i0].x,
      b[i1].y - b[i0].y
    );
    valid++;
  }

  return {
    overallCos,
    quarterAvgCos: valid > 0 ? sum / valid : overallCos,
  };
}

interface SingleStrokeFit {
  passed: boolean;
  isBackwards: boolean;
  isTooShort: boolean;
  accuracy: number;
  blendedDist: number;
}

function scoreSingleStrokeFit(
  userResampled: StrokePoint[],
  userLen: number,
  refResampled: StrokePoint[],
  refLen: number,
  strictness: StrokeStrictness
): SingleStrokeFit {
  const isBlind = strictness === 'blind' || strictness === 'start_dot';
  const isGuided = strictness === 'guided';

  // Tiny dot (ten 丶) handling — e.g. 水, 火, 心, 主, 玉
  if (refLen < 14) {
    const cUser = computeCentroid(userResampled);
    const cRef = computeCentroid(refResampled);
    const cDist = Math.hypot(cUser.x - cRef.x, cUser.y - cRef.y);
    const maxCDist = isBlind ? 29 : isGuided ? 23 : 25;
    const maxLen = Math.max(30, refLen * 3.1);
    const passed = cDist <= maxCDist && userLen <= maxLen;
    const accuracy = passed ? Math.max(68, Math.min(100, Math.round(100 - cDist * 1.15))) : 0;
    return {
      passed,
      isBackwards: false,
      isTooShort: false,
      accuracy,
      blendedDist: cDist,
    };
  }

  // Reject tiny accidental clicks on real strokes (slightly gentler on short strokes)
  const minLenRatio = refLen < 22 ? 0.3 : isBlind ? 0.33 : 0.36;
  if (userLen < Math.max(6, refLen * minLenRatio)) {
    return {
      passed: false,
      isBackwards: false,
      isTooShort: true,
      accuracy: 0,
      blendedDist: 999,
    };
  }

  // Reject giant wild scribbles
  const maxLenRatio = isBlind ? 2.4 : 2.25;
  if (userLen > refLen * maxLenRatio) {
    return {
      passed: false,
      isBackwards: false,
      isTooShort: false,
      accuracy: 0,
      blendedDist: 999,
    };
  }

  const fwdDist = meanPointDistance(userResampled, refResampled);
  const revRef = [...refResampled].reverse();
  const revDist = meanPointDistance(userResampled, revRef);
  const shapeDist = centroidAlignedDistance(userResampled, refResampled);
  const revShapeDist = centroidAlignedDistance(userResampled, revRef);
  const { overallCos, quarterAvgCos } = segmentDirectionAlignment(userResampled, refResampled);

  // Start & end anchor check
  const n = userResampled.length;
  const startDist = Math.hypot(
    userResampled[0].x - refResampled[0].x,
    userResampled[0].y - refResampled[0].y
  );
  const endDist = Math.hypot(
    userResampled[n - 1].x - refResampled[n - 1].x,
    userResampled[n - 1].y - refResampled[n - 1].y
  );

  // Detect backwards stroke clearly!
  const clearlyBackwards =
    (quarterAvgCos < -0.25 && revShapeDist < shapeDist * 0.85) ||
    (overallCos < -0.45 && revDist < fwdDist * 0.82);

  if (clearlyBackwards) {
    // Only report "backwards" if the reversed stroke would actually have been close!
    const revBlended = isBlind ? revDist * 0.5 + revShapeDist * 0.5 : revDist * 0.72 + revShapeDist * 0.28;
    if (revBlended <= (isBlind ? 26 : 21)) {
      return {
        passed: false,
        isBackwards: true,
        isTooShort: false,
        accuracy: 0,
        blendedDist: fwdDist,
      };
    }
  }

  // Blend absolute grid accuracy + centroid-aligned curve shape
  const blendedDist = isBlind
    ? fwdDist * 0.52 + shapeDist * 0.48
    : isGuided
      ? fwdDist * 0.64 + shapeDist * 0.36
      : fwdDist * 0.6 + shapeDist * 0.4;

  const maxBlended = isBlind ? 24.0 : isGuided ? 22.8 : 23.0;
  const maxAnchor = isBlind ? 35 : isGuided ? 33 : 33;
  const minQuarterCos = isBlind ? 0.25 : 0.24;

  const passed =
    blendedDist <= maxBlended &&
    startDist <= maxAnchor &&
    endDist <= maxAnchor &&
    quarterAvgCos >= minQuarterCos;

  const rawAcc = 100 - blendedDist * 1.45 - Math.max(0, 0.9 - quarterAvgCos) * 28;
  const accuracy = passed ? Math.max(62, Math.min(100, Math.round(rawAcc))) : 0;

  return {
    passed,
    isBackwards: false,
    isTooShort: false,
    accuracy,
    blendedDist,
  };
}

/**
 * Evaluates a user's drawn stroke (in 109x109 KanjiVG coordinates) against the kanji's
 * authentic Japanese stroke order! Catches backwards strokes AND out-of-order strokes cleanly.
 */
export function evaluateDrawnStroke(params: {
  userPoints: StrokePoint[];
  kanjiPaths: string[];
  expectedIndex: number;
  strictness?: StrokeStrictness;
}): StrokeEvaluationResult {
  const { userPoints, kanjiPaths, expectedIndex, strictness = 'guided' } = params;
  const expectedStrokeNum = expectedIndex + 1;
  const expectedPath = kanjiPaths[expectedIndex];

  if (!expectedPath || userPoints.length === 0) {
    return {
      accepted: false,
      status: 'too_short',
      accuracy: 0,
      expectedStrokeNum,
      feedback: `Draw stroke #${expectedStrokeNum}.`,
    };
  }

  const userResampled = resamplePolyline(userPoints, 32);
  const userLen = polylineLength(userPoints);
  const refResampled = sampleKanjiVgStroke(expectedPath, 32);
  const refLen = polylineLength(refResampled);

  const primaryFit = scoreSingleStrokeFit(
    userResampled,
    userLen,
    refResampled,
    refLen,
    strictness
  );

  if (primaryFit.passed) {
    const praise =
      primaryFit.accuracy >= 92
        ? `Stroke #${expectedStrokeNum} locked (${primaryFit.accuracy}%)`
        : `Stroke #${expectedStrokeNum} clean (${primaryFit.accuracy}%)`;
    return {
      accepted: true,
      status: 'accepted',
      accuracy: primaryFit.accuracy,
      expectedStrokeNum,
      feedback: praise,
    };
  }

  if (primaryFit.isBackwards) {
    return {
      accepted: false,
      status: 'backwards',
      accuracy: 0,
      expectedStrokeNum,
      feedback: `Backwards direction on stroke #${expectedStrokeNum}. Follow the glowing guide from its start point.`,
    };
  }

  // Check if the user accurately drew a LATER stroke out of order!
  let bestLaterIdx = -1;
  let bestLaterDist = Infinity;
  for (let j = expectedIndex + 1; j < kanjiPaths.length; j++) {
    const laterRef = sampleKanjiVgStroke(kanjiPaths[j], 32);
    const laterLen = polylineLength(laterRef);
    const laterFit = scoreSingleStrokeFit(userResampled, userLen, laterRef, laterLen, 'ghost');
    if (laterFit.passed && laterFit.blendedDist < bestLaterDist) {
      bestLaterDist = laterFit.blendedDist;
      bestLaterIdx = j;
    }
  }

  if (bestLaterIdx >= 0) {
    return {
      accepted: false,
      status: 'wrong_order',
      accuracy: 0,
      expectedStrokeNum,
      matchedLaterStrokeNum: bestLaterIdx + 1,
      feedback: `Out of order: that was stroke #${bestLaterIdx + 1}. Draw stroke #${expectedStrokeNum} first.`,
    };
  }

  if (primaryFit.isTooShort) {
    return {
      accepted: false,
      status: 'too_short',
      accuracy: 0,
      expectedStrokeNum,
      feedback: `Stroke #${expectedStrokeNum} was too short. Pull cleanly along the full stroke path.`,
    };
  }

  return {
    accepted: false,
    status: 'wrong_shape',
    accuracy: 0,
    expectedStrokeNum,
    feedback: `Stroke #${expectedStrokeNum} missed the target path. Watch the guide pulse and try again.`,
  };
}
