/**
 * KUROGANE: Fude-Native Handwriting Recognition Engine (Betterment 2.0 #10)
 *
 * Recognizes whole-character structure, inter-stroke proportions, individual stroke identity,
 * direction, turning-angle topology, and stroke order while accommodating natural human
 * handwriting variations (jitter/wobble, size scaling, translation shift, mild slant, and
 * organic curve variation).
 *
 * Strictness Tiers (all 4 functionally distinct):
 *   - `guided`    : Full visual guide; gentle teaching tolerance + calligraphic auto-tidy on accept.
 *   - `ghost`     : Faint ghost outline; natural freedom + calligraphic auto-tidy on accept.
 *   - `start_dot` : Start dot anchor only; preserves raw user handwriting; balanced relational tolerance.
 *   - `blind`     : Pure independent recall; preserves raw user handwriting; evaluates whole-character
 *                   structure and proportions without demanding pixel-perfect template tracing.
 *
 * Hard Anti-Exploit Guards (enforced across ALL 4 tiers):
 *   - Half-drawn / truncated strokes (`too_short`) -> REJECTED.
 *   - Tiny taps / dots on non-dot strokes -> REJECTED.
 *   - Reversed / backwards stroke direction (`wrong_direction`) -> REJECTED.
 *   - Out-of-order strokes matching a later stroke (`wrong_order`) -> REJECTED.
 *   - Random / unrelated scribbles or off-axis lines (`off_path`) -> REJECTED.
 *
 * Pure TypeScript: zero CSS/DOM imports, zero em-dashes.
 */

import type {
  StrokeEvaluationResult,
  StrokeFiveMetrics,
  StrokePoint,
  StrokeStrictness,
} from './kanjiStrokeEngine';

const RESAMPLE_N = 32;
const DTW_BAND = 7;

export interface FudeCharacterFrame {
  scale: number;
  dx: number;
  dy: number;
  hasAnchor: boolean;
  refBoxCenter: StrokePoint;
  userBoxCenter: StrokePoint;
}

interface StrictnessProfile {
  /** Max allowed blended smoothed DTW distance (109-unit KanjiVG space) */
  maxBlendedDist: number;
  /** Max allowed mean DTW distance */
  maxMeanDist: number;
  /** Min length ratio (user / scaled ref) to block half-drawn strokes */
  minLenRatio: number;
  /** Max length ratio to block runaway scribbles */
  maxLenRatio: number;
  /** Min mean tangent direction cosine (forward alignment) */
  minMeanDirCos: number;
  /** Max start-point offset after character-frame alignment */
  maxStartDist: number;
  /** Max end-point offset after character-frame alignment */
  maxEndDist: number;
  /** Allowed uniform character scale range */
  scaleMin: number;
  scaleMax: number;
  /** Max character-level translation shift (109-unit space) */
  maxFrameShift: number;
  /** Min composite score (0..100) to accept */
  minCompositeScore: number;
  /** Order confusion dominance ratio (lower = stricter) */
  orderDominanceRatio: number;
  /** Whether accepted strokes may be visually auto-tidied (Owner Jan 1: Guided & Ghost ONLY) */
  autoTidyOnAccept: boolean;
  /** Reference pull blend weight for auto-tidy (0 = raw smoothed, 1 = pure reference) */
  autoTidyRefWeight: number;
}

export const FUDE_STRICTNESS_PROFILES: Record<StrokeStrictness, StrictnessProfile> = {
  guided: {
    maxBlendedDist: 16.0,
    maxMeanDist: 13.5,
    minLenRatio: 0.64,
    maxLenRatio: 1.65,
    minMeanDirCos: 0.38,
    maxStartDist: 24,
    maxEndDist: 26,
    scaleMin: 0.78,
    scaleMax: 1.24,
    maxFrameShift: 14,
    minCompositeScore: 56,
    orderDominanceRatio: 0.72,
    autoTidyOnAccept: true,
    autoTidyRefWeight: 0.68,
  },
  ghost: {
    maxBlendedDist: 16.4,
    maxMeanDist: 13.9,
    minLenRatio: 0.64,
    maxLenRatio: 1.68,
    minMeanDirCos: 0.37,
    maxStartDist: 25,
    maxEndDist: 28,
    scaleMin: 0.76,
    scaleMax: 1.26,
    maxFrameShift: 16,
    minCompositeScore: 56,
    orderDominanceRatio: 0.73,
    autoTidyOnAccept: true,
    autoTidyRefWeight: 0.54,
  },
  start_dot: {
    maxBlendedDist: 16.8,
    maxMeanDist: 14.2,
    minLenRatio: 0.64,
    maxLenRatio: 1.72,
    minMeanDirCos: 0.36,
    maxStartDist: 26,
    maxEndDist: 30,
    scaleMin: 0.74,
    scaleMax: 1.28,
    maxFrameShift: 18,
    minCompositeScore: 56,
    orderDominanceRatio: 0.74,
    autoTidyOnAccept: false,
    autoTidyRefWeight: 0,
  },
  blind: {
    maxBlendedDist: 17.6,
    maxMeanDist: 14.8,
    minLenRatio: 0.64,
    maxLenRatio: 1.75,
    minMeanDirCos: 0.35,
    maxStartDist: 29,
    maxEndDist: 32,
    scaleMin: 0.72,
    scaleMax: 1.30,
    maxFrameShift: 21,
    minCompositeScore: 56,
    orderDominanceRatio: 0.75,
    autoTidyOnAccept: false,
    autoTidyRefWeight: 0,
  },
};

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function dist(a: StrokePoint, b: StrokePoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function polylineLength(pts: StrokePoint[]): number {
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += dist(pts[i - 1], pts[i]);
  }
  return total;
}

function resamplePolyline(pts: StrokePoint[], count: number): StrokePoint[] {
  if (pts.length === 0) return [];
  if (pts.length === 1) return Array.from({ length: count }, () => ({ ...pts[0] }));
  const totalLen = polylineLength(pts);
  if (totalLen < 1e-4) return Array.from({ length: count }, () => ({ ...pts[0] }));

  const out: StrokePoint[] = [{ ...pts[0] }];
  const step = totalLen / (count - 1);
  let accum = 0;
  let segIdx = 0;
  let cur = pts[0];

  for (let k = 1; k < count - 1; k++) {
    const target = k * step;
    while (segIdx < pts.length - 1) {
      const next = pts[segIdx + 1];
      const segLen = dist(cur, next);
      if (accum + segLen >= target) {
        const remain = target - accum;
        const t = segLen > 1e-6 ? remain / segLen : 0;
        const interp = { x: cur.x + (next.x - cur.x) * t, y: cur.y + (next.y - cur.y) * t };
        out.push(interp);
        cur = interp;
        accum = target;
        break;
      }
      accum += segLen;
      segIdx++;
      cur = next;
    }
    if (out.length <= k) out.push({ ...pts[pts.length - 1] });
  }
  out.push({ ...pts[pts.length - 1] });
  return out;
}

/**
 * Corner-preserving calligraphic denoiser.
 * Strips hand/mouse micro-wobble (1 to 3 KanjiVG units) while pinning endpoints and
 * genuine structural corners (> ~42 degrees turn, such as 折れ L-turns and はね hooks)
 * so intentional stroke topology is preserved faithfully.
 */
export function smoothStrokePreservingCorners(pts: StrokePoint[], passes: number = 2): StrokePoint[] {
  if (pts.length <= 3) return pts.map((p) => ({ ...p }));
  let current = resamplePolyline(pts, Math.max(16, Math.min(44, pts.length)));

  for (let pass = 0; pass < passes; pass++) {
    const n = current.length;
    const corners = new Uint8Array(n);
    corners[0] = 1;
    corners[n - 1] = 1;

    // Detect structural corners using a 2-step stride to ignore 1-step jitter
    const stride = Math.max(2, Math.floor(n / 12));
    for (let i = stride; i < n - stride; i++) {
      const v1x = current[i].x - current[i - stride].x;
      const v1y = current[i].y - current[i - stride].y;
      const v2x = current[i + stride].x - current[i].x;
      const v2y = current[i + stride].y - current[i].y;
      const l1 = Math.hypot(v1x, v1y);
      const l2 = Math.hypot(v2x, v2y);
      if (l1 > 1.2 && l2 > 1.2) {
        const cos = (v1x * v2x + v1y * v2y) / (l1 * l2);
        if (cos < 0.72) {
          corners[i] = 1;
        }
      }
    }

    const next: StrokePoint[] = [{ ...current[0] }];
    for (let i = 1; i < n - 1; i++) {
      if (corners[i]) {
        // Gentle anchor preservation on true corners
        next.push({
          x: current[i - 1].x * 0.1 + current[i].x * 0.8 + current[i + 1].x * 0.1,
          y: current[i - 1].y * 0.1 + current[i].y * 0.8 + current[i + 1].y * 0.1,
        });
      } else {
        // Gaussian-like 3-tap smoothing along straight/curved runs
        next.push({
          x: current[i - 1].x * 0.25 + current[i].x * 0.5 + current[i + 1].x * 0.25,
          y: current[i - 1].y * 0.25 + current[i].y * 0.5 + current[i + 1].y * 0.25,
        });
      }
    }
    next.push({ ...current[n - 1] });
    current = next;
  }

  return current;
}

function boundingBox(strokes: StrokePoint[][]): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  cx: number;
  cy: number;
  span: number;
} {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const s of strokes) {
    for (const p of s) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
  }
  if (!Number.isFinite(minX)) {
    return { minX: 0, maxX: 109, minY: 0, maxY: 109, cx: 54.5, cy: 54.5, span: 70 };
  }
  const w = Math.max(1, maxX - minX);
  const h = Math.max(1, maxY - minY);
  return {
    minX,
    maxX,
    minY,
    maxY,
    cx: (minX + maxX) * 0.5,
    cy: (minY + maxY) * 0.5,
    span: Math.hypot(w, h),
  };
}

/**
 * Estimates the learner's progressive personal character frame (uniform scale + translation)
 * from already-accepted prior strokes (or softly from the current stroke on Stroke 0 in
 * low-guide modes). Strictly clamped so tiny dots or wildly displaced strokes cannot cheat!
 */
export function estimateFudeCharacterFrame(params: {
  allRefStrokes: StrokePoint[][];
  priorAcceptedStrokes: StrokePoint[][];
  currentUserSmoothed: StrokePoint[];
  expectedIndex: number;
  profile: StrictnessProfile;
}): FudeCharacterFrame {
  const { allRefStrokes, priorAcceptedStrokes, currentUserSmoothed, expectedIndex, profile } = params;
  const fullRefBox = boundingBox(allRefStrokes);

  // Case 1: We have >= 1 prior accepted stroke -> lock scale & translation from cumulative history!
  // IMPORTANT: Measure uniform character scale from INTER-STROKE CENTROID SPREAD when >= 2 strokes exist,
  // so truncated/half-drawn strokes (whose centroids remain at 100% span while lengths collapse to 50%)
  // can NEVER trick the frame into shrinking scale to rescue half-strokes!
  const usableCount = Math.min(priorAcceptedStrokes.length, expectedIndex);
  if (usableCount >= 1) {
    const refPrior = allRefStrokes.slice(0, usableCount);
    const userPrior = priorAcceptedStrokes.slice(0, usableCount);
    const rBox = boundingBox(refPrior);
    const uBox = boundingBox(userPrior);

    let refTotalLen = 0;
    let userTotalLen = 0;
    for (let i = 0; i < usableCount; i++) {
      refTotalLen += polylineLength(refPrior[i]);
      userTotalLen += polylineLength(userPrior[i]);
    }
    const lenRatio = refTotalLen > 6 ? userTotalLen / refTotalLen : 1;

    // Pairwise centroid-distance ratio across prior strokes (invariant to truncated stroke tails!)
    let centroidScale = 1;
    let hasCentroidSpread = false;
    if (usableCount >= 2) {
      const refMids = refPrior.map((s) => s[Math.floor(s.length / 2)]);
      const userMids = userPrior.map((s) => s[Math.floor(s.length / 2)]);
      let rPairSum = 0;
      let uPairSum = 0;
      for (let i = 0; i < usableCount; i++) {
        for (let j = i + 1; j < usableCount; j++) {
          rPairSum += dist(refMids[i], refMids[j]);
          uPairSum += dist(userMids[i], userMids[j]);
        }
      }
      if (rPairSum > 14) {
        centroidScale = uPairSum / rPairSum;
        hasCentroidSpread = true;
      }
    }

    // If inter-stroke spacing says the character is full-sized (e.g. centroidScale ~= 1.0) while
    // stroke lengths are tiny (e.g. 0.50 on half-strokes), trust centroidScale (NOT truncated lengths)!
    const rawScale = hasCentroidSpread
      ? centroidScale
      : lenRatio >= 0.72 && lenRatio <= 1.30
        ? lenRatio * 0.65 + (rBox.span > 12 ? uBox.span / rBox.span : lenRatio) * 0.35
        : 1;
    const confidence = Math.min(1, usableCount / 3);
    const scale = clamp(1 + (rawScale - 1) * (0.68 + 0.32 * confidence), profile.scaleMin, profile.scaleMax);

    // Compute translation around fullRefBox center: uPos ~= fullCenter + (rPos - fullCenter) * scale + delta
    const predictedUCx = fullRefBox.cx + (rBox.cx - fullRefBox.cx) * scale;
    const predictedUCy = fullRefBox.cy + (rBox.cy - fullRefBox.cy) * scale;
    const dx = clamp(uBox.cx - predictedUCx, -profile.maxFrameShift, profile.maxFrameShift);
    const dy = clamp(uBox.cy - predictedUCy, -profile.maxFrameShift, profile.maxFrameShift);

    return {
      scale,
      dx,
      dy,
      hasAnchor: true,
      refBoxCenter: { x: fullRefBox.cx, y: fullRefBox.cy },
      userBoxCenter: { x: fullRefBox.cx + dx, y: fullRefBox.cy + dy },
    };
  }

  // Case 2: Stroke 0 (no prior anchor yet). Allow gentle conservative framing for natural
  // start-size / start-position variation (especially in Ghost / Start-Dot / Blind) without
  // letting a half-drawn stroke scale itself up to pass!
  const ref0 = allRefStrokes[expectedIndex] ?? [];
  const r0Box = boundingBox([ref0]);
  const u0Box = boundingBox([currentUserSmoothed]);
  const r0Len = polylineLength(ref0);
  const u0Len = polylineLength(currentUserSmoothed);

  // ONLY allow gentle scale adjustment on Stroke 0 when user length is ALREADY plausible (>= 0.72 ref)
  // so half-drawn strokes (0.5x) NEVER get rescued by scaling!
  let scale0 = 1;
  if (r0Len >= 14 && u0Len / r0Len >= 0.74 && u0Len / r0Len <= 1.28) {
    scale0 = clamp(1 + (u0Len / r0Len - 1) * 0.55, Math.max(0.82, profile.scaleMin), Math.min(1.18, profile.scaleMax));
  }

  // Allow modest initial offset shift bounded strictly by profile.maxFrameShift * 0.65
  const shiftCap = profile.maxFrameShift * 0.65;
  const predCx = fullRefBox.cx + (r0Box.cx - fullRefBox.cx) * scale0;
  const predCy = fullRefBox.cy + (r0Box.cy - fullRefBox.cy) * scale0;
  const dx0 = clamp(u0Box.cx - predCx, -shiftCap, shiftCap);
  const dy0 = clamp(u0Box.cy - predCy, -shiftCap, shiftCap);

  return {
    scale: scale0,
    dx: dx0,
    dy: dy0,
    hasAnchor: false,
    refBoxCenter: { x: fullRefBox.cx, y: fullRefBox.cy },
    userBoxCenter: { x: fullRefBox.cx + dx0, y: fullRefBox.cy + dy0 },
  };
}

/** Projects a user stroke BACK into canonical KanjiVG [0..109] reference coordinates via inverse frame. */
function projectUserToCanonical(pts: StrokePoint[], frame: FudeCharacterFrame): StrokePoint[] {
  const invScale = 1 / Math.max(0.5, frame.scale);
  const cx = frame.refBoxCenter.x;
  const cy = frame.refBoxCenter.y;
  return pts.map((p) => ({
    x: cx + (p.x - cx - frame.dx) * invScale,
    y: cy + (p.y - cy - frame.dy) * invScale,
  }));
}

/** Projects canonical reference stroke FORWARD into the learner's personal frame (for auto-tidy!). */
function projectCanonicalToUserFrame(pts: StrokePoint[], frame: FudeCharacterFrame): StrokePoint[] {
  const cx = frame.refBoxCenter.x;
  const cy = frame.refBoxCenter.y;
  return pts.map((p) => ({
    x: clamp(cx + (p.x - cx) * frame.scale + frame.dx, 1, 108),
    y: clamp(cy + (p.y - cy) * frame.scale + frame.dy, 1, 108),
  }));
}

function bandedDtw(a: StrokePoint[], b: StrokePoint[], band: number): { meanDist: number; p85Dist: number; maxDist: number } {
  const n = a.length;
  const m = b.length;
  const INF = 1e9;
  const dp = Array.from({ length: n }, () => new Float64Array(m).fill(INF));
  const prevI = Array.from({ length: n }, () => new Int16Array(m).fill(-1));
  const prevJ = Array.from({ length: n }, () => new Int16Array(m).fill(-1));

  dp[0][0] = dist(a[0], b[0]);
  for (let i = 0; i < n; i++) {
    const jStart = Math.max(0, i - band);
    const jEnd = Math.min(m - 1, i + band);
    for (let j = jStart; j <= jEnd; j++) {
      if (i === 0 && j === 0) continue;
      const d = dist(a[i], b[j]);
      let best = INF;
      let bi = -1;
      let bj = -1;
      if (i > 0 && dp[i - 1][j] < best) {
        best = dp[i - 1][j];
        bi = i - 1;
        bj = j;
      }
      if (j > 0 && dp[i][j - 1] < best) {
        best = dp[i][j - 1];
        bi = i;
        bj = j - 1;
      }
      if (i > 0 && j > 0 && dp[i - 1][j - 1] < best) {
        best = dp[i - 1][j - 1];
        bi = i - 1;
        bj = j - 1;
      }
      dp[i][j] = best + d;
      prevI[i][j] = bi;
      prevJ[i][j] = bj;
    }
  }

  const pairDists: number[] = [];
  let ci = n - 1;
  let cj = m - 1;
  while (ci >= 0 && cj >= 0) {
    pairDists.push(dist(a[ci], b[cj]));
    const pi = prevI[ci][cj];
    const pj = prevJ[ci][cj];
    if (pi < 0 || pj < 0) break;
    ci = pi;
    cj = pj;
  }
  pairDists.sort((x, y) => x - y);
  const sum = pairDists.reduce((acc, v) => acc + v, 0);
  const meanDist = pairDists.length > 0 ? sum / pairDists.length : 109;
  const p85Idx = Math.min(pairDists.length - 1, Math.floor(pairDists.length * 0.85));
  const p85Dist = pairDists.length > 0 ? pairDists[p85Idx] : 109;
  const maxDist = pairDists.length > 0 ? pairDists[pairDists.length - 1] : 109;
  return { meanDist, p85Dist, maxDist };
}

function directionAlignment(user: StrokePoint[], ref: StrokePoint[]): {
  meanCos: number;
  globalCos: number;
  turnCorrelation: number;
} {
  const n = Math.min(user.length, ref.length);
  if (n < 3) return { meanCos: 1, globalCos: 1, turnCorrelation: 1 };

  // Global heading cosine (start -> end)
  const uxG = user[n - 1].x - user[0].x;
  const uyG = user[n - 1].y - user[0].y;
  const rxG = ref[n - 1].x - ref[0].x;
  const ryG = ref[n - 1].y - ref[0].y;
  const ulG = Math.hypot(uxG, uyG);
  const rlG = Math.hypot(rxG, ryG);
  const globalCos = ulG > 2.5 && rlG > 2.5 ? (uxG * rxG + uyG * ryG) / (ulG * rlG) : 0.7;

  // Stride-4 local tangent direction cosine (resilient against wobble, sharp against wrong turns!)
  const step = 4;
  let cosSum = 0;
  let cosWeight = 0;
  const uAngles: number[] = [];
  const rAngles: number[] = [];

  for (let i = 0; i < n - step; i += 2) {
    const ux = user[i + step].x - user[i].x;
    const uy = user[i + step].y - user[i].y;
    const rx = ref[i + step].x - ref[i].x;
    const ry = ref[i + step].y - ref[i].y;
    const ul = Math.hypot(ux, uy);
    const rl = Math.hypot(rx, ry);
    if (ul > 0.6 && rl > 0.6) {
      const c = (ux * rx + uy * ry) / (ul * rl);
      cosSum += c * rl;
      cosWeight += rl;
      uAngles.push(Math.atan2(uy, ux));
      rAngles.push(Math.atan2(ry, rx));
    }
  }
  const meanCos = cosWeight > 0 ? cosSum / cosWeight : globalCos;

  // Compare cumulative turning profile (distinguishes straight lines from L-turns & curves!)
  let turnDiffSum = 0;
  let turnCount = 0;
  for (let k = 1; k < Math.min(uAngles.length, rAngles.length); k++) {
    let du = uAngles[k] - uAngles[k - 1];
    let dr = rAngles[k] - rAngles[k - 1];
    while (du > Math.PI) du -= Math.PI * 2;
    while (du < -Math.PI) du += Math.PI * 2;
    while (dr > Math.PI) dr -= Math.PI * 2;
    while (dr < -Math.PI) dr += Math.PI * 2;
    turnDiffSum += Math.abs(du - dr);
    turnCount += 1;
  }
  const avgTurnDiff = turnCount > 0 ? turnDiffSum / turnCount : 0;
  const turnCorrelation = clamp(1 - avgTurnDiff / 1.15, 0, 1);

  return { meanCos, globalCos, turnCorrelation };
}

/**
 * Produces a smooth calligraphic tidied stroke for Guided & Ghost modes ONLY
 * (Owner Jan 1 clarification: Guided & Ghost may tidy accepted strokes; Blind keeps raw ink!).
 */
function buildTidiedStroke(
  smoothedUser: StrokePoint[],
  refStroke: StrokePoint[],
  frame: FudeCharacterFrame,
  refWeight: number
): StrokePoint[] {
  const userN = resamplePolyline(smoothedUser, RESAMPLE_N);
  const framedRef = resamplePolyline(projectCanonicalToUserFrame(refStroke, frame), RESAMPLE_N);
  const w = clamp(refWeight, 0.25, 0.85);
  return userN.map((u, i) => ({
    x: u.x * (1 - w) + framedRef[i].x * w,
    y: u.y * (1 - w) + framedRef[i].y * w,
  }));
}

function maxSignedSagitta(pts: StrokePoint[]): number {
  if (pts.length < 3) return 0;
  const x0 = pts[0].x;
  const y0 = pts[0].y;
  const dx = pts[pts.length - 1].x - x0;
  const dy = pts[pts.length - 1].y - y0;
  const chord = Math.hypot(dx, dy);
  if (chord < 2) return 0;
  let best = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const s = ((pts[i].x - x0) * dy - (pts[i].y - y0) * dx) / chord;
    if (Math.abs(s) > Math.abs(best)) best = s;
  }
  return best;
}

/**
 * Fude-Native 6-Signal Stroke Recognizer.
 * Evaluates a drawn stroke against the kanji's full structural context, honoring all 4
 * distinct strictness tiers (`guided`, `ghost`, `start_dot`, `blind`) and generating
 * `tidiedPoints` ONLY for `guided` and `ghost`.
 */
export function evaluateFudeNativeStroke(params: {
  userPoints: StrokePoint[];
  allRefStrokes: StrokePoint[][];
  expectedIndex: number;
  strictness: StrokeStrictness;
  priorAcceptedStrokes?: readonly StrokePoint[][];
}): StrokeEvaluationResult {
  const { userPoints, allRefStrokes, expectedIndex, strictness, priorAcceptedStrokes = [] } = params;
  const expectedStrokeNum = expectedIndex + 1;
  const profile = FUDE_STRICTNESS_PROFILES[strictness] ?? FUDE_STRICTNESS_PROFILES.guided;
  const targetRefRaw = allRefStrokes[expectedIndex];

  if (!targetRefRaw || targetRefRaw.length === 0) {
    return {
      accepted: false,
      accuracy: 0,
      status: 'wrong_shape',
      expectedStrokeNum,
      feedback: `No reference stroke available for stroke #${expectedStrokeNum}.`,
    };
  }

  const refSampled = resamplePolyline(targetRefRaw, RESAMPLE_N);
  const refLen = polylineLength(refSampled);
  const rawUserLen = polylineLength(userPoints);

  // 1. Hard guard against tiny taps / micro-dots
  const minRawLen = refLen < 12 ? Math.max(2.6, refLen * 0.42) : Math.max(5.5, refLen * 0.34);
  if (userPoints.length < 2 || rawUserLen < minRawLen) {
    return {
      accepted: false,
      accuracy: 0,
      status: 'too_short',
      expectedStrokeNum,
      feedback: `Stroke #${expectedStrokeNum} is too short. Draw the full stroke smoothly.`,
    };
  }

  // 2. Corner-preserving denoising (strips hand/mouse wobble while preserving 折れ corners & はね hooks!)
  const smoothedUser = smoothStrokePreservingCorners(userPoints, 2);
  const smoothedUserLen = polylineLength(smoothedUser);

  // 3. Progressive whole-character framing (captures learner's natural size & position shift!)
  const frame = estimateFudeCharacterFrame({
    allRefStrokes,
    priorAcceptedStrokes: priorAcceptedStrokes as StrokePoint[][],
    currentUserSmoothed: smoothedUser,
    expectedIndex,
    profile,
  });

  // Project smoothed stroke into canonical [0..109] reference space using the learner's frame
  const canonicalUser = resamplePolyline(projectUserToCanonical(smoothedUser, frame), RESAMPLE_N);
  const canonicalUserLen = polylineLength(canonicalUser);

  // Also keep unshifted raw-resampled stroke for Stroke 0 out-of-order detection
  const rawSmoothedN = resamplePolyline(smoothedUser, RESAMPLE_N);

  // 4. Hard completeness guard (strictly rejects half-drawn strokes!)
  const rawLenRatio = refLen > 1e-4 ? smoothedUserLen / refLen : 1;
  const framedLenRatio = refLen > 1e-4 ? canonicalUserLen / refLen : 1;
  const effectiveLenRatio = frame.hasAnchor ? framedLenRatio : Math.min(rawLenRatio, framedLenRatio);
  const isShortDotStroke = refLen < 14;
  const minAllowedLen = isShortDotStroke ? Math.max(0.46, profile.minLenRatio - 0.12) : profile.minLenRatio;

  if (effectiveLenRatio < minAllowedLen || rawLenRatio < minAllowedLen * profile.scaleMin) {
    return {
      accepted: false,
      accuracy: 0,
      status: 'too_short',
      expectedStrokeNum,
      feedback: `Stroke #${expectedStrokeNum} stopped early. Carry it cleanly to the end.`,
    };
  }
  if (effectiveLenRatio > profile.maxLenRatio && canonicalUserLen - refLen > 18) {
    return {
      accepted: false,
      accuracy: 0,
      status: 'wrong_shape',
      expectedStrokeNum,
      feedback: `Stroke #${expectedStrokeNum} ran too far past the expected length.`,
    };
  }

  // 5. Banded DTW shape distance (forward vs reversed) & directional alignment
  const fwdDtw = bandedDtw(canonicalUser, refSampled, DTW_BAND);
  const revUser = [...canonicalUser].reverse();
  const revDtw = bandedDtw(revUser, refSampled, DTW_BAND);
  const dir = directionAlignment(canonicalUser, refSampled);

  // 6. Order confusion discriminator against ALL remaining later strokes!
  // Checked BEFORE backwards rejection so drawing a perpendicular later stroke
  // (e.g. horizontal stroke #4 when vertical stroke #1 is expected) reports `wrong_order`!
  const targetBlendedFramed = fwdDtw.meanDist * 0.65 + fwdDtw.p85Dist * 0.35;
  const rawTargetDtw = frame.hasAnchor ? fwdDtw : bandedDtw(rawSmoothedN, refSampled, DTW_BAND);
  const targetBlendedForOrder = frame.hasAnchor
    ? targetBlendedFramed
    : rawTargetDtw.meanDist * 0.65 + rawTargetDtw.p85Dist * 0.35;

  let bestOtherIdx = -1;
  let bestOtherBlended = Infinity;
  let bestOtherDir = -1;

  for (let idx = expectedIndex + 1; idx < allRefStrokes.length; idx++) {
    const otherRef = resamplePolyline(allRefStrokes[idx], RESAMPLE_N);
    const otherLen = polylineLength(otherRef);
    const probeUser = frame.hasAnchor ? canonicalUser : rawSmoothedN;
    const probeLen = frame.hasAnchor ? canonicalUserLen : smoothedUserLen;
    const otherRatio = otherLen > 1 ? probeLen / otherLen : 1;
    if (otherRatio < 0.55 || otherRatio > 1.75) continue;
    const otherDtw = bandedDtw(probeUser, otherRef, DTW_BAND);
    const otherBlended = otherDtw.meanDist * 0.65 + otherDtw.p85Dist * 0.35;
    const otherDir = directionAlignment(probeUser, otherRef).meanCos;
    if (otherBlended < bestOtherBlended && otherDir >= 0.42) {
      bestOtherBlended = otherBlended;
      bestOtherIdx = idx;
      bestOtherDir = otherDir;
    }
  }

  if (
    bestOtherIdx >= 0 &&
    bestOtherBlended < profile.maxBlendedDist * 0.92 &&
    bestOtherBlended < targetBlendedForOrder * profile.orderDominanceRatio &&
    bestOtherDir >= dir.meanCos - 0.14 &&
    targetBlendedForOrder - bestOtherBlended >= 3.6
  ) {
    return {
      accepted: false,
      accuracy: 0,
      status: 'wrong_order',
      expectedStrokeNum,
      matchedLaterStrokeNum: bestOtherIdx + 1,
      feedback: `Out of order: that was stroke #${bestOtherIdx + 1}. Draw stroke #${expectedStrokeNum} first.`,
    };
  }

  // Strict backwards / wrong-direction rejection!
  const clearlyReversed =
    dir.meanCos < 0.08 ||
    (revDtw.meanDist < fwdDtw.meanDist * 0.80 && dir.meanCos < 0.36) ||
    (refLen >= 16 && dir.globalCos < -0.20 && dir.meanCos < 0.25);

  if (clearlyReversed) {
    return {
      accepted: false,
      accuracy: 0,
      status: 'backwards',
      expectedStrokeNum,
      feedback: `Backwards direction on stroke #${expectedStrokeNum}. Start from the opposite end.`,
    };
  }

  // 7. Bend / corner anti-cheat (prevent a flat straight diagonal from passing a sharp 折れ L-stroke!)
  const refChord = dist(refSampled[0], refSampled[RESAMPLE_N - 1]);
  const refChordRatio = refLen > 1 ? refChord / refLen : 1;
  const refSag = Math.abs(maxSignedSagitta(refSampled));
  const userSag = Math.abs(maxSignedSagitta(canonicalUser));
  const flattenedCorner = refChordRatio < 0.80 && refSag >= 7.5 && userSag < refSag * 0.28;

  // 8. Endpoint anchors & relative placement scoring
  const startDist = dist(canonicalUser[0], refSampled[0]);
  const endDist = dist(canonicalUser[RESAMPLE_N - 1], refSampled[RESAMPLE_N - 1]);
  const userMid = canonicalUser[Math.floor(RESAMPLE_N / 2)];
  const refMid = refSampled[Math.floor(RESAMPLE_N / 2)];
  const midDist = dist(userMid, refMid);

  let relationalScore = 100;
  if (priorAcceptedStrokes.length > 0 && expectedIndex > 0) {
    const refPrev = allRefStrokes[expectedIndex - 1];
    const userPrev = priorAcceptedStrokes[Math.min(priorAcceptedStrokes.length - 1, expectedIndex - 1)];
    if (refPrev && userPrev && refPrev.length > 0 && userPrev.length > 0) {
      const rPrevMid = refPrev[Math.floor(refPrev.length / 2)];
      const uPrevMid = userPrev[Math.floor(userPrev.length / 2)];
      const rVecX = refMid.x - rPrevMid.x;
      const rVecY = refMid.y - rPrevMid.y;
      const uVecX = (smoothedUser[Math.floor(smoothedUser.length / 2)].x - uPrevMid.x) / frame.scale;
      const uVecY = (smoothedUser[Math.floor(smoothedUser.length / 2)].y - uPrevMid.y) / frame.scale;
      const relErr = Math.hypot(uVecX - rVecX, uVecY - rVecY);
      relationalScore = clamp(100 - Math.max(0, relErr - 5) * 2.1, 25, 100);
    }
  }

  // 9. Compute 5 clear diagnostic metrics (0..100) for Fude feedback & Sumi mastery
  const coverageMetric = Math.round(
    clamp(100 - Math.abs(1 - effectiveLenRatio) * 105, 0, 100)
  );
  const shapeMetric = Math.round(
    clamp(
      (100 - Math.max(0, targetBlendedFramed - 1.8) * 3.8) * 0.72 +
        clamp((dir.meanCos - 0.1) / 0.88, 0, 1) * 100 * 0.18 +
        dir.turnCorrelation * 100 * 0.10,
      0,
      100
    )
  );
  const placementMetric = Math.round(
    clamp(
      (100 - Math.max(0, (startDist * 0.42 + endDist * 0.38 + midDist * 0.20) - 2.6) * 2.9) * 0.65 +
        relationalScore * 0.35,
      0,
      100
    )
  );
  const proportionsMetric = Math.round(
    clamp(
      (100 - Math.abs(1 - frame.scale) * 85) * 0.55 +
        (100 - Math.abs(1 - effectiveLenRatio) * 85) * 0.45,
      0,
      100
    )
  );
  const orderMetric = 100;

  const fiveMetrics: StrokeFiveMetrics = {
    coverage: coverageMetric,
    shape: shapeMetric,
    placement: placementMetric,
    proportions: proportionsMetric,
    order: orderMetric,
  };

  const compositeAccuracy = Math.round(
    clamp(
      shapeMetric * 0.42 +
        placementMetric * 0.24 +
        coverageMetric * 0.18 +
        proportionsMetric * 0.16,
      0,
      100
    )
  );

  // 10. Decision gates (tolerant to natural human variation, firm against genuine errors!)
  const dirOk = isShortDotStroke
    ? dir.meanCos >= Math.max(0.15, profile.minMeanDirCos - 0.18)
    : dir.meanCos >= profile.minMeanDirCos;
  const distOk = targetBlendedFramed <= profile.maxBlendedDist && fwdDtw.meanDist <= profile.maxMeanDist;
  const anchorsOk =
    startDist <= profile.maxStartDist * (isShortDotStroke ? 1.15 : 1) &&
    endDist <= profile.maxEndDist * (isShortDotStroke ? 1.15 : 1);
  const scoreOk = compositeAccuracy >= profile.minCompositeScore;

  const accepted = !flattenedCorner && dirOk && distOk && anchorsOk && scoreOk;

  if (!accepted) {
    if (!dirOk) {
      return {
        accepted: false,
        accuracy: 0,
        status: 'backwards',
        expectedStrokeNum,
        feedback: `Stroke #${expectedStrokeNum} drifted off direction. Follow the stroke flow smoothly.`,
        fiveMetrics,
      };
    }
    return {
      accepted: false,
      accuracy: 0,
      status: 'wrong_shape',
      expectedStrokeNum,
      feedback: flattenedCorner
        ? `Stroke #${expectedStrokeNum} needs its distinct corner turn rather than a straight line.`
        : startDist > profile.maxStartDist
          ? `Start stroke #${expectedStrokeNum} a little closer to where it begins.`
          : `Stroke #${expectedStrokeNum} missed the target shape or placement. Try once more.`,
      fiveMetrics,
    };
  }

  // Owner Jan 1 clarification: auto-tidy accepted strokes ONLY in Guided & Ghost modes;
  // Blind & Start-Dot preserve the learner's exact actual drawn handwriting!
  const tidiedPoints = profile.autoTidyOnAccept
    ? buildTidiedStroke(smoothedUser, targetRefRaw, frame, profile.autoTidyRefWeight)
    : undefined;

  return {
    accepted: true,
    accuracy: compositeAccuracy,
    status: 'accepted',
    expectedStrokeNum,
    feedback:
      compositeAccuracy >= 88
        ? `Stroke #${expectedStrokeNum} clean (${compositeAccuracy}%)`
        : compositeAccuracy >= 74
          ? `Stroke #${expectedStrokeNum} locked (${compositeAccuracy}%)`
          : `Stroke #${expectedStrokeNum} recognized (${compositeAccuracy}%)`,
    fiveMetrics,
    tidiedPoints,
  };
}
