// =============================================================================
// KINTSUGI PORCELAIN FRACTURE RECONSTRUCTION SDF GENERATOR
// Models physical broken-and-reassembled ceramic slabs:
//   1. Boundary projection & multi-seam junction welding (incl. T-junction host splitting)
//   2. Brittle ceramic stepped angular facet subdivision (NO Brownian lightning)
//   3. Crisp mitered/beveled variable-width quad-strip seams (NO round noodle caps)
//   4. Angular polygonal chipped junctions & rim-impact V-notches (NO circular blobs)
//   5. One-sided angular glaze/porcelain edge-flake chips at sharp knees (NO botanical twigs)
// Output converts via the exact shared Felzenszwalb & Huttenlocher 2-pass EDT
// (`computeAlphaGridToSdf`, maxRangePx = 28.0) feeding REFLECTIVE_FONT_FRAG unchanged.
// =============================================================================

import type { KintsugiFracturePath } from '../engine/globalAuraConfigStore';
import { computeAlphaGridToSdf, type GlyphSdfData } from './glyphSdf';
import type { KintsugiPatternStyle } from './kintsugiPorcelainGraph';

const MAX_CACHE_ENTRIES = 48;
const kintsugiSdfCache = new Map<string, GlyphSdfData>();
let rasterCanvas: HTMLCanvasElement | null = null;

function mulberry32(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Pt {
  x: number;
  y: number;
}

interface WeldedPath {
  points: Pt[];
  widthScale: number;
  branchScale: number;
  seed: number;
  taper: 'end' | 'both' | 'none';
}

interface JunctionRay {
  ux: number;
  uy: number;
  width: number;
}

interface JunctionEntry {
  pt: Pt;
  rays: JunctionRay[];
  isBoundary: boolean;
}

function projectToSeg(p: Pt, a: Pt, b: Pt): { dist: number; proj: Pt; t: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-9) {
    return { dist: Math.hypot(p.x - a.x, p.y - a.y), proj: { x: a.x, y: a.y }, t: 0 };
  }
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  const proj = { x: a.x + dx * t, y: a.y + dy * t };
  return { dist: Math.hypot(p.x - proj.x, p.y - proj.y), proj, t };
}

function isNearBoundaryPx(pt: Pt, wBucket: number, hBucket: number, tolPx: number): boolean {
  return (
    pt.x <= tolPx ||
    pt.x >= wBucket - tolPx ||
    pt.y <= tolPx ||
    pt.y >= hBucket - tolPx
  );
}

/**
 * Extends an endpoint near the card border cleanly past the outer bezel so
 * porcelain seam mouths cut crisply across the rounded rim edge.
 */
function extendBoundaryEndpoint(
  pt: Pt,
  neighbor: Pt,
  wBucket: number,
  hBucket: number
): Pt {
  const edgeTol = Math.max(3, wBucket * 0.025);
  const margin = Math.max(6, wBucket * 0.036);
  const dx = pt.x - neighbor.x;
  const dy = pt.y - neighbor.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;

  const onL = pt.x <= edgeTol;
  const onR = pt.x >= wBucket - edgeTol;
  const onT = pt.y <= edgeTol;
  const onB = pt.y >= hBucket - edgeTol;
  if (!onL && !onR && !onT && !onB) return pt;

  let nx = pt.x;
  let ny = pt.y;
  if (onL) {
    nx = -margin;
    if (Math.abs(ux) > 0.25) ny = pt.y + (uy / Math.abs(ux)) * (pt.x + margin);
  } else if (onR) {
    nx = wBucket + margin;
    if (Math.abs(ux) > 0.25) ny = pt.y + (uy / Math.abs(ux)) * (wBucket + margin - pt.x);
  }
  if (onT) {
    ny = -margin;
    if (Math.abs(uy) > 0.25) nx = pt.x + (ux / Math.abs(uy)) * (pt.y + margin);
  } else if (onB) {
    ny = hBucket + margin;
    if (Math.abs(uy) > 0.25) nx = pt.x + (ux / Math.abs(uy)) * (hBucket + margin - pt.y);
  }
  return { x: nx, y: ny };
}

/**
 * Welds endpoints within `weldPx` onto shared vertices or interior segments of
 * other paths (splitting the host segment so T-junctions pin cleanly).
 */
function weldPorcelainGraph(
  rawPaths: ReadonlyArray<KintsugiFracturePath>,
  wBucket: number,
  hBucket: number
): WeldedPath[] {
  const s = wBucket / 320;
  const weldPx = 5.5 * s;

  const paths: WeldedPath[] = rawPaths
    .filter((p) => p.points.length >= 2)
    .map((p) => ({
      points: p.points.map(([x, y]) => ({ x: x * wBucket, y: y * hBucket })),
      widthScale: p.widthScale,
      branchScale: p.branchScale,
      seed: p.seed,
      taper: p.taper,
    }));

  // Pass A: Weld terminal endpoints onto existing vertices on other paths
  for (let pi = 0; pi < paths.length; pi++) {
    const pts = paths[pi].points;
    for (const endIdx of [0, pts.length - 1]) {
      const ep = pts[endIdx];
      let bestVert: Pt | null = null;
      let bestDist = weldPx;
      for (let pj = 0; pj < paths.length; pj++) {
        if (pj === pi) continue;
        for (const v of paths[pj].points) {
          const d = Math.hypot(ep.x - v.x, ep.y - v.y);
          if (d < bestDist) {
            bestDist = d;
            bestVert = v;
          }
        }
      }
      if (bestVert) {
        pts[endIdx] = { x: bestVert.x, y: bestVert.y };
      }
    }
  }

  // Pass B: Weld terminal endpoints onto interior segments of other paths & split host
  for (let pi = 0; pi < paths.length; pi++) {
    const pts = paths[pi].points;
    for (const endIdx of [0, pts.length - 1]) {
      const ep = pts[endIdx];
      let bestHost: { pj: number; si: number; proj: Pt; dist: number } | null = null;
      for (let pj = 0; pj < paths.length; pj++) {
        if (pj === pi) continue;
        const hPts = paths[pj].points;
        for (let si = 0; si < hPts.length - 1; si++) {
          const res = projectToSeg(ep, hPts[si], hPts[si + 1]);
          // Already exactly on a vertex (handled by Pass A)
          if (res.t <= 0.04 || res.t >= 0.96) continue;
          if (res.dist < weldPx && (!bestHost || res.dist < bestHost.dist)) {
            bestHost = { pj, si, proj: res.proj, dist: res.dist };
          }
        }
      }
      if (bestHost) {
        const jPt = { x: bestHost.proj.x, y: bestHost.proj.y };
        pts[endIdx] = { x: jPt.x, y: jPt.y };
        paths[bestHost.pj].points.splice(bestHost.si + 1, 0, jPt);
      }
    }
  }

  return paths;
}

/**
 * Brittle ceramic stepped facet subdivision between two pinned vertices.
 * Irregular long/medium straight facets (12..34px at 320w) with crisp angular
 * kinks — NO high-frequency Brownian lightning!
 */
function subdivideCeramicSegment(
  a: Pt,
  b: Pt,
  angularity: number,
  scaleFactor: number,
  rand: () => number
): Pt[] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  const minFacet = 12 * scaleFactor;
  const maxFacet = 34 * scaleFactor;
  if (len < minFacet * 1.45 || angularity < 0.02) return [a, b];

  const nx = -dy / len;
  const ny = dx / len;

  // Generate irregular monotonically spaced facet breakpoints [0..1]
  const ts: number[] = [];
  let cursor = minFacet + rand() * (maxFacet - minFacet) * 0.65;
  while (cursor < len - minFacet * 0.72) {
    ts.push(cursor / len);
    cursor += minFacet + rand() * (maxFacet - minFacet);
  }
  if (ts.length === 0) return [a, b];

  const out: Pt[] = [a];
  let prevSign = rand() > 0.5 ? 1 : -1;
  for (let i = 0; i < ts.length; i++) {
    const t = ts[i];
    // Linear ramp pins strictly to 0 at endpoints so junctions stay razor-aligned
    const env = Math.min(1, Math.min(t, 1 - t) * 3.2);
    // Slight angular step alternating or drifting organically
    prevSign = rand() > 0.35 ? -prevSign : prevSign;
    const kinkMag = (0.35 + rand() * 0.72) * angularity * (6.2 * scaleFactor) * env;
    out.push({
      x: a.x + dx * t + nx * prevSign * kinkMag,
      y: a.y + dy * t + ny * prevSign * kinkMag,
    });
  }
  out.push(b);
  return out;
}

function buildCeramicPolyline(
  pointsPx: Pt[],
  angularity: number,
  scaleFactor: number,
  seed: number
): { samples: Pt[]; arcLengths: number[]; totalLen: number } {
  const rand = mulberry32(seed);
  const samples: Pt[] = [];

  for (let i = 0; i < pointsPx.length - 1; i++) {
    const seg = subdivideCeramicSegment(
      pointsPx[i],
      pointsPx[i + 1],
      angularity,
      scaleFactor,
      rand
    );
    if (i === 0) samples.push(seg[0]);
    for (let j = 1; j < seg.length; j++) samples.push(seg[j]);
  }

  const arcLengths: number[] = [0];
  let totalLen = 0;
  for (let i = 1; i < samples.length; i++) {
    totalLen += Math.hypot(samples[i].x - samples[i - 1].x, samples[i].y - samples[i - 1].y);
    arcLengths.push(totalLen);
  }
  return { samples, arcLengths, totalLen: Math.max(1, totalLen) };
}

/**
 * Fills a crisp mitered/beveled variable-width ceramic seam polygon
 * (miterLimit = 2.8) with flat shard-edge joints — NO round noodle endcaps!
 */
function fillMiteredSeamStrip(
  ctx: CanvasRenderingContext2D,
  samples: Pt[],
  arcLengths: number[],
  totalLen: number,
  baseWidthPx: number,
  taper: 'end' | 'both' | 'none',
  rand: () => number
): number[] {
  const n = samples.length;
  if (n < 2) return [];

  const widths: number[] = new Array(n);
  const turnAngles: number[] = new Array(n).fill(0);

  for (let i = 0; i < n; i++) {
    const u = arcLengths[i] / totalLen;
    let tMult = 1.0;
    if (taper === 'end') {
      tMult = 1.0 - Math.pow(u, 1.45) * 0.72;
    } else if (taper === 'both') {
      const bell = Math.sin(u * Math.PI);
      tMult = 0.28 + Math.pow(Math.max(0, bell), 0.72) * 0.78;
    }
    // Natural brittle-gap variation per facet (0.84..1.18x)
    let facetVar = 0.84 + rand() * 0.34;
    if (i > 0 && i < n - 1) {
      const ax = samples[i].x - samples[i - 1].x;
      const ay = samples[i].y - samples[i - 1].y;
      const bx = samples[i + 1].x - samples[i].x;
      const by = samples[i + 1].y - samples[i].y;
      const al = Math.hypot(ax, ay) || 1;
      const bl = Math.hypot(bx, by) || 1;
      const dot = Math.max(-1, Math.min(1, (ax * bx + ay * by) / (al * bl)));
      const deg = (Math.acos(dot) * 180) / Math.PI;
      turnAngles[i] = deg;
      // Slightly wider (+18%) right at sharp cleavage knees
      if (deg > 8) {
        facetVar *= 1.0 + Math.min(0.18, (deg - 8) / 80);
      }
    }
    widths[i] = Math.max(0.95, baseWidthPx * tMult * facetVar);
  }

  const MITER_LIMIT = 2.8;
  const leftSide: Pt[] = [];
  const rightSide: Pt[] = [];

  for (let i = 0; i < n; i++) {
    const hw = widths[i] * 0.5;
    let tx = 0;
    let ty = 0;
    if (i === 0) {
      const dx = samples[1].x - samples[0].x;
      const dy = samples[1].y - samples[0].y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      leftSide.push({ x: samples[i].x + nx * hw, y: samples[i].y + ny * hw });
      rightSide.push({ x: samples[i].x - nx * hw, y: samples[i].y - ny * hw });
      continue;
    }
    if (i === n - 1) {
      const dx = samples[n - 1].x - samples[n - 2].x;
      const dy = samples[n - 1].y - samples[n - 2].y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      leftSide.push({ x: samples[i].x + nx * hw, y: samples[i].y + ny * hw });
      rightSide.push({ x: samples[i].x - nx * hw, y: samples[i].y - ny * hw });
      continue;
    }

    const d1x = samples[i].x - samples[i - 1].x;
    const d1y = samples[i].y - samples[i - 1].y;
    const l1 = Math.hypot(d1x, d1y) || 1;
    const n1x = -d1y / l1;
    const n1y = d1x / l1;

    const d2x = samples[i + 1].x - samples[i].x;
    const d2y = samples[i + 1].y - samples[i].y;
    const l2 = Math.hypot(d2x, d2y) || 1;
    const n2x = -d2y / l2;
    const n2y = d2x / l2;

    tx = n1x + n2x;
    ty = n1y + n2y;
    const tLen = Math.hypot(tx, ty);
    if (tLen < 1e-4) {
      leftSide.push({ x: samples[i].x + n1x * hw, y: samples[i].y + n1y * hw });
      rightSide.push({ x: samples[i].x - n1x * hw, y: samples[i].y - n1y * hw });
      continue;
    }
    const mx = tx / tLen;
    const my = ty / tLen;
    const denom = Math.max(0.25, mx * n1x + my * n1y);
    const miterScale = Math.min(MITER_LIMIT, 1 / denom);
    const dist = hw * miterScale;

    // If corner is very sharp, bevel cleanly with 2 points on outer edge
    if (miterScale >= MITER_LIMIT - 0.01) {
      leftSide.push({ x: samples[i].x + n1x * hw, y: samples[i].y + n1y * hw });
      leftSide.push({ x: samples[i].x + n2x * hw, y: samples[i].y + n2y * hw });
      rightSide.push({ x: samples[i].x - n1x * hw, y: samples[i].y - n1y * hw });
      rightSide.push({ x: samples[i].x - n2x * hw, y: samples[i].y - n2y * hw });
    } else {
      leftSide.push({ x: samples[i].x + mx * dist, y: samples[i].y + my * dist });
      rightSide.push({ x: samples[i].x - mx * dist, y: samples[i].y - my * dist });
    }
  }

  ctx.beginPath();
  ctx.moveTo(leftSide[0].x, leftSide[0].y);
  for (let i = 1; i < leftSide.length; i++) ctx.lineTo(leftSide[i].x, leftSide[i].y);
  for (let i = rightSide.length - 1; i >= 0; i--) ctx.lineTo(rightSide[i].x, rightSide[i].y);
  ctx.closePath();
  ctx.fill();

  return turnAngles;
}

/**
 * Draws an angular polygonal *makie* chipped-porcelain pocket at welded T/Y/X
 * junctions (ZERO circles!). Walks asymmetrically along each outgoing ray and
 * bevels across acute/right shard corners (`gapAngle < 165 deg`).
 */
function fillAngularJunctionChip(
  ctx: CanvasRenderingContext2D,
  j: JunctionEntry,
  chippedAmt: number,
  seed: number
): void {
  if (j.rays.length < 3 || chippedAmt <= 0.03) return;
  const rand = mulberry32(seed);

  const sorted = j.rays
    .map((r) => ({ ...r, ang: Math.atan2(r.uy, r.ux) }))
    .sort((a, b) => a.ang - b.ang);

  const poly: Pt[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const cur = sorted[i];
    const nxt = sorted[(i + 1) % sorted.length];

    const reach = cur.width * (0.85 + 1.45 * chippedAmt * (0.55 + rand() * 0.7));
    poly.push({
      x: j.pt.x + cur.ux * reach,
      y: j.pt.y + cur.uy * reach,
    });

    let gap = nxt.ang - cur.ang;
    if (gap <= 0) gap += Math.PI * 2;
    const gapDeg = (gap * 180) / Math.PI;
    if (gapDeg < 165) {
      // Crisp beveled chip chord across the acute/right porcelain corner
      const midAng = cur.ang + gap * (0.44 + rand() * 0.12);
      const avgW = (cur.width + nxt.width) * 0.5;
      const cornerReach =
        avgW * (0.58 + 0.56 * chippedAmt * (0.7 + rand() * 0.5)) /
        Math.max(0.52, Math.cos(gap * 0.5));
      const clampedReach = Math.min(avgW * (1.2 + chippedAmt * 1.45), cornerReach);
      poly.push({
        x: j.pt.x + Math.cos(midAng) * clampedReach,
        y: j.pt.y + Math.sin(midAng) * clampedReach,
      });
    } else {
      // Slight inward pinch on wide reflex face so junction never bulges round
      const midAng = cur.ang + gap * 0.5;
      const baseR = cur.width * 0.48;
      poly.push({
        x: j.pt.x + Math.cos(midAng) * baseR,
        y: j.pt.y + Math.sin(midAng) * baseR,
      });
    }
  }

  if (poly.length >= 3) {
    ctx.beginPath();
    ctx.moveTo(poly[0].x, poly[0].y);
    for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i].x, poly[i].y);
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * Draws an asymmetric triangular rim-impact V-notch chip where a porcelain
 * fracture breaks out to the outer card edge.
 */
function fillBoundaryRimNotch(
  ctx: CanvasRenderingContext2D,
  origPt: Pt,
  inwardTarget: Pt,
  baseWidthPx: number,
  chippedAmt: number,
  wBucket: number,
  hBucket: number,
  scaleFactor: number,
  seed: number
): void {
  if (chippedAmt <= 0.03) return;
  const rand = mulberry32(seed);
  const edgeTol = Math.max(3, wBucket * 0.025);

  const dx = inwardTarget.x - origPt.x;
  const dy = inwardTarget.y - origPt.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;

  // Tangent along the nearest card border
  let tx = 0;
  let ty = 1;
  if (origPt.y <= edgeTol || origPt.y >= hBucket - edgeTol) {
    tx = 1;
    ty = 0;
  }

  const halfSpanA = baseWidthPx * (0.75 + chippedAmt * 0.55) * (0.85 + rand() * 0.4);
  const halfSpanB = baseWidthPx * (0.65 + chippedAmt * 0.45) * (0.8 + rand() * 0.4);
  const depth = Math.min(
    len * 0.65,
    (5.0 + rand() * 6.0) * scaleFactor * (0.55 + chippedAmt * 0.55)
  );
  // Push rim side slightly past border for clean bezel clip
  const outX = -ux * (4 * scaleFactor);
  const outY = -uy * (4 * scaleFactor);

  const p1 = { x: origPt.x + outX + tx * halfSpanA, y: origPt.y + outY + ty * halfSpanA };
  const p2 = { x: origPt.x + outX - tx * halfSpanB, y: origPt.y + outY - ty * halfSpanB };
  const tip = { x: origPt.x + ux * depth, y: origPt.y + uy * depth };

  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y);
  ctx.lineTo(tip.x, tip.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.closePath();
  ctx.fill();
}

/**
 * Fills one-sided 4-vertex angular glaze/porcelain edge-flake chip pockets
 * hugging one wall of the seam at sharp knees — ZERO protruding twigs!
 */
function fillInlineEdgeFlakeChips(
  ctx: CanvasRenderingContext2D,
  samples: Pt[],
  turnAngles: number[],
  baseWidthPx: number,
  effChipAmt: number,
  scaleFactor: number,
  seed: number
): void {
  if (effChipAmt <= 0.04 || samples.length < 3) return;
  const rand = mulberry32(seed);

  const candidates: Array<{ idx: number; deg: number }> = [];
  for (let i = 1; i < samples.length - 1; i++) {
    if (turnAngles[i] > 7) {
      candidates.push({ idx: i, deg: turnAngles[i] });
    }
  }
  candidates.sort((a, b) => b.deg - a.deg);

  const maxChips = Math.min(candidates.length, Math.max(1, Math.round(effChipAmt * 2.2)));
  for (let c = 0; c < maxChips; c++) {
    const i = candidates[c].idx;
    const prev = samples[i - 1];
    const cur = samples[i];
    const nxt = samples[i + 1];

    const d1x = cur.x - prev.x;
    const d1y = cur.y - prev.y;
    const l1 = Math.hypot(d1x, d1y) || 1;
    const d2x = nxt.x - cur.x;
    const d2y = nxt.y - cur.y;
    const l2 = Math.hypot(d2x, d2y) || 1;

    const u1x = d1x / l1;
    const u1y = d1y / l1;
    const u2x = d2x / l2;
    const u2y = d2y / l2;

    // Average tangent along the seam & outward normal to ONE shard wall
    let tx = u1x + u2x;
    let ty = u1y + u2y;
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl;
    ty /= tl;

    const side = (c + seed) % 2 === 0 ? 1 : -1;
    const nx = -ty * side;
    const ny = tx * side;

    const spanBack = Math.min(l1 * 0.42, (3.4 + rand() * 4.4) * scaleFactor);
    const spanFwd = Math.min(l2 * 0.45, (3.8 + rand() * 5.0) * scaleFactor);
    const depth = (1.6 + rand() * 3.0) * scaleFactor * Math.min(1.5, 0.55 + effChipAmt * 0.65);

    const a = { x: cur.x - u1x * spanBack, y: cur.y - u1y * spanBack };
    const d = { x: cur.x + u2x * spanFwd, y: cur.y + u2y * spanFwd };
    const peakOff = baseWidthPx * 0.4 + depth;
    const b = {
      x: cur.x - tx * (spanBack * 0.28) + nx * (peakOff * (0.82 + rand() * 0.25)),
      y: cur.y - ty * (spanBack * 0.28) + ny * (peakOff * (0.82 + rand() * 0.25)),
    };
    const e = {
      x: cur.x + tx * (spanFwd * 0.34) + nx * (peakOff * (0.58 + rand() * 0.32)),
      y: cur.y + ty * (spanFwd * 0.34) + ny * (peakOff * (0.58 + rand() * 0.32)),
    };

    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(e.x, e.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fill();
  }
}

// =============================================================================
// RAGGED-WALL STONEWARE & BRAIDED-FOIL RASTERIZER (v4)
// Used for 'obsidian_rivers', 'impact_nexus', 'tectonic_rift', 'shattered_lacquer'.
// Models genuine broken stone/ceramic walls:
//   - Organic Catmull-Rom flowing spine + 3-octave ridged fracture wobble
//   - Independent left/right ragged chipped wall profiles (swell/pinch + serration)
//   - Seamless molten-gold delta flares at multi-way welded junctions
//   - Trapped dark ceramic micro-islands carved via `destination-out` BEFORE EDT
//     so REFLECTIVE_FONT_FRAG renders true 3D metallic bevels around each island!
//   - Scattered angular micro-fleck gold chips near impact nexuses & deltas
// =============================================================================

function hash1(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/** Smooth 1D value noise in [-1..1] for organic wall swells & rock cleavage. */
function noise1(x: number, seed: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  const a = hash1(i * 1.37 + seed * 17.3) * 2 - 1;
  const b = hash1((i + 1) * 1.37 + seed * 17.3) * 2 - 1;
  return a + (b - a) * u;
}

/** 3-octave ridged/angular noise in [-1..1] producing crisp basalt cleavage steps. */
function ridgedRockNoise(x: number, seed: number): number {
  const n1 = 1 - Math.abs(noise1(x * 1.0, seed));
  const n2 = 1 - Math.abs(noise1(x * 2.13 + 7.1, seed + 13));
  const n3 = 1 - Math.abs(noise1(x * 4.47 + 19.3, seed + 29));
  const v = (n1 * 0.52 + n2 * 0.31 + n3 * 0.17) * 2 - 1;
  // Slightly sharpen peaks so edges read like chipped stone, not smooth waves
  return Math.sign(v) * Math.pow(Math.abs(v), 0.78);
}

/** Evaluates a tension-controlled Catmull-Rom spline segment. */
function catmullPoint(p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number, tension: number): Pt {
  const t2 = t * t;
  const t3 = t2 * t;
  const m1x = (p2.x - p0.x) * tension;
  const m1y = (p2.y - p0.y) * tension;
  const m2x = (p3.x - p1.x) * tension;
  const m2y = (p3.y - p1.y) * tension;
  const h00 = 2 * t3 - 3 * t2 + 1;
  const h10 = t3 - 2 * t2 + t;
  const h01 = -2 * t3 + 3 * t2;
  const h11 = t3 - t2;
  return {
    x: h00 * p1.x + h10 * m1x + h01 * p2.x + h11 * m2x,
    y: h00 * p1.y + h10 * m1y + h01 * p2.y + h11 * m2y,
  };
}

/**
 * Samples a welded geological spine densely (~2.2px step at 384w) with smooth
 * Catmull-Rom curvature plus 3-octave ridged/angular rock displacement pinned
 * strictly to 0 at every original welded junction vertex.
 */
function buildOrganicGeologicalSpine(
  pointsPx: Pt[],
  style: KintsugiPatternStyle,
  angularity: number,
  scaleFactor: number,
  seed: number,
  isHairline: boolean
): { samples: Pt[]; arcLengths: number[]; totalLen: number; pinnedDists: number[] } {
  const tension =
    style === 'shattered_lacquer'
      ? 0.48
      : style === 'obsidian_rivers'
        ? 0.42
        : style === 'tectonic_rift'
          ? 0.28
          : 0.2;
  const stepPx = Math.max(1.8, 2.3 * scaleFactor);
  const wobbleAmp =
    (style === 'shattered_lacquer' ? 4.2 : style === 'impact_nexus' ? 8.2 : 7.0) *
    angularity *
    scaleFactor *
    (isHairline ? 0.58 : 1.0);

  const samples: Pt[] = [];
  const arcLengths: number[] = [];
  const pinnedDists: number[] = [0];
  let totalLen = 0;

  for (let i = 0; i < pointsPx.length - 1; i++) {
    const p0 = pointsPx[Math.max(0, i - 1)];
    const p1 = pointsPx[i];
    const p2 = pointsPx[i + 1];
    const p3 = pointsPx[Math.min(pointsPx.length - 1, i + 2)];
    const chordLen = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const nSteps = Math.max(3, Math.ceil(chordLen / stepPx));

    for (let s = i === 0 ? 0 : 1; s <= nSteps; s++) {
      const t = s / nSteps;
      const base = catmullPoint(p0, p1, p2, p3, t, tension);
      // Tangent for perpendicular fracture wobble
      const eps = 0.04;
      const qA = catmullPoint(p0, p1, p2, p3, Math.max(0, t - eps), tension);
      const qB = catmullPoint(p0, p1, p2, p3, Math.min(1, t + eps), tension);
      const tx = qB.x - qA.x;
      const ty = qB.y - qA.y;
      const tl = Math.hypot(tx, ty) || 1;
      const nx = -ty / tl;
      const ny = tx / tl;

      // Pin strictly to zero at segment endpoints so welded junctions stay locked!
      const pinEnv = Math.sin(t * Math.PI);
      const u = totalLen / Math.max(1, 32 * scaleFactor) + i * 2.7;
      const disp =
        pinEnv *
        wobbleAmp *
        (noise1(u * 1.15, seed) * 0.55 + ridgedRockNoise(u * 2.35, seed + 41) * 0.55);

      const pt = { x: base.x + nx * disp, y: base.y + ny * disp };
      if (samples.length > 0) {
        totalLen += Math.hypot(pt.x - samples[samples.length - 1].x, pt.y - samples[samples.length - 1].y);
      }
      samples.push(pt);
      arcLengths.push(totalLen);
    }
    pinnedDists.push(totalLen);
  }

  return { samples, arcLengths, totalLen: Math.max(1, totalLen), pinnedDists };
}

/**
 * Fills a single organic stoneware fault ribbon with INDEPENDENT left/right
 * ragged chipped rock walls, dramatic swell/pinch variance, and seamless
 * molten-gold delta flares at multi-way junctions.
 */
function fillRaggedStonewareRibbon(
  ctx: CanvasRenderingContext2D,
  samples: Pt[],
  arcLengths: number[],
  totalLen: number,
  baseWidthPx: number,
  taper: 'end' | 'both' | 'none',
  style: KintsugiPatternStyle,
  angularity: number,
  junctionPools: number,
  isHairline: boolean,
  startDegree: number,
  endDegree: number,
  scaleFactor: number,
  seed: number
): { leftWall: Pt[]; rightWall: Pt[]; widths: number[] } {
  const n = samples.length;
  if (n < 2) return { leftWall: [], rightWall: [], widths: [] };

  const leftWall: Pt[] = [];
  const rightWall: Pt[] = [];
  const widths: number[] = new Array(n);
  const flareDist = (26 + 18 * junctionPools) * scaleFactor;
  const swellFreq = style === 'obsidian_rivers' ? 0.022 : 0.028;
  const serrateFreq = style === 'impact_nexus' ? 0.17 : 0.14;
  const serrateAmt = isHairline
    ? 0.22 + angularity * 0.28
    : 0.34 + angularity * 0.44;

  for (let i = 0; i < n; i++) {
    const s = arcLengths[i];
    const u = s / totalLen;

    let tMult = 1.0;
    if (taper === 'end') {
      // Hairline crazes fade elegantly to razor points
      tMult = Math.max(0.14, 1.0 - Math.pow(u, 1.25) * 0.86);
    } else if (taper === 'both') {
      const bell = Math.sin(u * Math.PI);
      tMult = 0.24 + Math.pow(Math.max(0, bell), 0.72) * 0.84;
    }

    // Slow dramatic geological swell/pinch along the river run (0.46x .. 1.65x)
    const slowSwell = isHairline
      ? 0.72 + (noise1((s * swellFreq * 1.4) / scaleFactor, seed + 5) * 0.5 + 0.5) * 0.56
      : 0.46 + (noise1((s * swellFreq) / scaleFactor, seed + 5) * 0.5 + 0.5) * 1.18;

    // Seamless molten-gold delta flare near 3+ way welded junctions
    let deltaFlare = 1.0;
    if (startDegree >= 3) {
      deltaFlare += 1.05 * junctionPools * Math.exp(-s / flareDist);
    }
    if (endDegree >= 3 && taper !== 'end') {
      deltaFlare += 1.05 * junctionPools * Math.exp(-(totalLen - s) / flareDist);
    }

    // Independent left & right chipped rock wall serrations!
    const nL = ridgedRockNoise(s * serrateFreq / scaleFactor, seed + 17);
    const nR = ridgedRockNoise(s * serrateFreq / scaleFactor + 3.1, seed + 73);
    // Occasional sharp wall bite/chip notch on one side
    const chipL = hash1(Math.floor((s / (7.5 * scaleFactor)) + seed * 3)) > 0.87 ? 1.38 : 1.0;
    const chipR = hash1(Math.floor((s / (7.5 * scaleFactor)) + seed * 7 + 11)) > 0.87 ? 1.38 : 1.0;

    const minHalf = isHairline ? 0.34 * scaleFactor : 0.62 * scaleFactor;
    const coreHalf = baseWidthPx * 0.5 * tMult * slowSwell * deltaFlare;

    const hwL = Math.max(minHalf, coreHalf * (1 + nL * serrateAmt) * chipL);
    const hwR = Math.max(minHalf, coreHalf * (1 + nR * serrateAmt) * chipR);
    widths[i] = hwL + hwR;

    const prev = samples[Math.max(0, i - 1)];
    const next = samples[Math.min(n - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;

    leftWall.push({ x: samples[i].x + nx * hwL, y: samples[i].y + ny * hwL });
    rightWall.push({ x: samples[i].x - nx * hwR, y: samples[i].y - ny * hwR });
  }

  ctx.beginPath();
  ctx.moveTo(leftWall[0].x, leftWall[0].y);
  for (let i = 1; i < leftWall.length; i++) ctx.lineTo(leftWall[i].x, leftWall[i].y);
  for (let i = rightWall.length - 1; i >= 0; i--) ctx.lineTo(rightWall[i].x, rightWall[i].y);
  ctx.closePath();
  ctx.fill();

  return { leftWall, rightWall, widths };
}

/**
 * Carves crisp 4-5-vertex angular trapped dark ceramic micro-islands inside
 * thick molten-gold junction deltas or wide river swells using `destination-out`
 * BEFORE calling `computeAlphaGridToSdf()`! The untouched REFLECTIVE_FONT_FRAG
 * shader automatically renders genuine 3D metallic bevel walls around each island.
 */
function carveTrappedCeramicIsland(
  ctx: CanvasRenderingContext2D,
  center: Pt,
  radiusX: number,
  radiusY: number,
  angle: number,
  seed: number
): void {
  const rand = mulberry32(seed);
  const sides = rand() > 0.45 ? 5 : 4;
  const pts: Pt[] = [];
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + (rand() - 0.5) * 0.42;
    const rx = radiusX * (0.72 + rand() * 0.48);
    const ry = radiusY * (0.72 + rand() * 0.48);
    const lx = Math.cos(a) * rx;
    const ly = Math.sin(a) * ry;
    pts.push({
      x: center.x + lx * ca - ly * sa,
      y: center.y + lx * sa + ly * ca,
    });
  }
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000000';
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Scatters tiny sharp angular micro-fleck metallic chips near impact nexuses
 * and wide fault zones (echoing Ref Image 2's tiny scattered rose-gold flecks).
 */
function fillMicroFleckChips(
  ctx: CanvasRenderingContext2D,
  anchor: Pt,
  count: number,
  spreadPx: number,
  scaleFactor: number,
  wBucket: number,
  hBucket: number,
  seed: number
): void {
  const rand = mulberry32(seed);
  for (let i = 0; i < count; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = (14 + rand() * spreadPx) * scaleFactor;
    const fx = anchor.x + Math.cos(ang) * dist;
    const fy = anchor.y + Math.sin(ang) * dist;
    if (fx < 8 || fx > wBucket - 8 || fy < 8 || fy > hBucket - 8) continue;
    const size = (1.6 + rand() * 2.8) * scaleFactor;
    const rot = rand() * Math.PI * 2;
    const sides = rand() > 0.5 ? 4 : 3;
    ctx.beginPath();
    for (let v = 0; v < sides; v++) {
      const va = rot + (v / sides) * Math.PI * 2 + (rand() - 0.5) * 0.5;
      const r = size * (0.65 + rand() * 0.65) * (v === 0 ? 1.4 : 0.85);
      const px = fx + Math.cos(va) * r;
      const py = fy + Math.sin(va) * r;
      if (v === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
}

function hashKeyForPaths(
  patternStyle: KintsugiPatternStyle,
  paths: ReadonlyArray<KintsugiFracturePath>,
  wBucket: number,
  hBucket: number,
  cardWidth: number,
  seamWidth: number,
  branching: number,
  jaggedness: number,
  junctionPools: number
): string {
  const pathSig = paths
    .map(
      (p) =>
        `${p.seed}:${p.widthScale.toFixed(2)}:${p.branchScale.toFixed(2)}:${p.taper}:${p.points
          .map(([x, y]) => `${x.toFixed(3)},${y.toFixed(3)}`)
          .join(';')}`
    )
    .join('|');
  return `v4|${patternStyle}|${wBucket}x${hBucket}|${cardWidth}|${seamWidth.toFixed(2)}|${branching.toFixed(2)}|${jaggedness.toFixed(2)}|${junctionPools.toFixed(2)}|${pathSig}`;
}

/**
 * Builds (or returns cached) an exact subpixel Euclidean SDF for a Kintsugi
 * fracture pattern in logical card pixels (negative inside gold mortar, 0 on
 * wall contour, positive outside on dark ceramic face).
 * - `'porcelain_shards'` executes the exact preserved v3 mitered quad-strip path.
 * - All other styles execute the v4 high-res ragged-wall stoneware rasterizer.
 */
export function getKintsugiFractureSdf(params: {
  patternStyle?: KintsugiPatternStyle;
  paths: ReadonlyArray<KintsugiFracturePath>;
  cardWidth: number;
  cardHeight: number;
  seamWidth: number;
  branching: number; // edgeChips intensity (0..1.5)
  jaggedness: number; // angularity intensity (0..1.0)
  junctionPools: number; // chippedJunctions / delta flare intensity (0..1.5)
}): GlyphSdfData {
  const {
    patternStyle = 'obsidian_rivers',
    paths,
    cardWidth,
    cardHeight,
    seamWidth,
    branching,
    jaggedness,
    junctionPools,
  } = params;

  const isPorcelain = patternStyle === 'porcelain_shards';
  const wBucket = isPorcelain
    ? cardWidth >= 180
      ? 320
      : 160
    : cardWidth >= 180
      ? 384
      : 176;
  const hBucket = Math.max(64, Math.round((wBucket * cardHeight) / Math.max(1, cardWidth)));
  const maxRangePx = 28.0;

  const key = hashKeyForPaths(
    patternStyle,
    paths,
    wBucket,
    hBucket,
    cardWidth,
    seamWidth,
    branching,
    jaggedness,
    junctionPools
  );
  const hit = kintsugiSdfCache.get(key);
  if (hit) return hit;

  if (!rasterCanvas) {
    rasterCanvas = document.createElement('canvas');
  }
  rasterCanvas.width = wBucket;
  rasterCanvas.height = hBucket;
  const ctx = rasterCanvas.getContext('2d', { willReadFrequently: true });

  if (!ctx || paths.length === 0) {
    const total = wBucket * hBucket;
    const distances = new Float32Array(total);
    const u8Fallback = new Uint8Array(total);
    distances.fill(maxRangePx);
    u8Fallback.fill(255);
    return { width: wBucket, height: hBucket, distances, u8Fallback, maxRangePx };
  }

  ctx.clearRect(0, 0, wBucket, hBucket);
  ctx.fillStyle = '#ffffff';

  const pxScale = wBucket / Math.max(1, cardWidth);
  const scaleFactor = wBucket / 320;
  const compactScale = cardWidth < 160 ? 0.85 : 1.0;
  const effSeamWidth = seamWidth * compactScale;
  const edgeTol = Math.max(3, wBucket * 0.025);

  // 1. Weld endpoints onto shared vertices & T-junctions (splitting host segments!)
  const welded = weldPorcelainGraph(paths, wBucket, hBucket);

  // =========================================================================
  // v4 RAGGED-WALL STONEWARE & BRAIDED-FOIL PATH
  // =========================================================================
  if (!isPorcelain) {
    // Count vertex degrees so welded multi-way junctions flare naturally into molten deltas
    const degMap = new Map<string, number>();
    const bumpDeg = (pt: Pt) => {
      const k = `${Math.round(pt.x / 5)}_${Math.round(pt.y / 5)}`;
      degMap.set(k, (degMap.get(k) ?? 0) + 1);
    };
    const getDeg = (pt: Pt) => degMap.get(`${Math.round(pt.x / 5)}_${Math.round(pt.y / 5)}`) ?? 1;

    const junctionMap = new Map<string, JunctionEntry>();
    const registerRay = (pt: Pt, target: Pt, width: number, isBoundary: boolean) => {
      const qKey = `${Math.round(pt.x / 5)}_${Math.round(pt.y / 5)}`;
      const dx = target.x - pt.x;
      const dy = target.y - pt.y;
      const len = Math.hypot(dx, dy);
      if (len < 1e-3) return;
      const ray: JunctionRay = { ux: dx / len, uy: dy / len, width };
      const existing = junctionMap.get(qKey);
      if (existing) {
        existing.rays.push(ray);
        existing.isBoundary = existing.isBoundary || isBoundary;
      } else {
        junctionMap.set(qKey, { pt: { x: pt.x, y: pt.y }, rays: [ray], isBoundary });
      }
    };

    for (const p of welded) {
      if (p.points.length < 2) continue;
      bumpDeg(p.points[0]);
      bumpDeg(p.points[p.points.length - 1]);
      for (let i = 1; i < p.points.length - 1; i++) {
        degMap.set(
          `${Math.round(p.points[i].x / 5)}_${Math.round(p.points[i].y / 5)}`,
          (degMap.get(`${Math.round(p.points[i].x / 5)}_${Math.round(p.points[i].y / 5)}`) ?? 0) + 2
        );
      }
    }

    const islandSpots: Array<{ pt: Pt; r: number; ang: number; seed: number }> = [];

    for (let pi = 0; pi < welded.length; pi++) {
      const p = welded[pi];
      if (p.points.length < 2) continue;
      const isHairline = p.widthScale < 0.55;
      const baseW = isHairline
        ? Math.max(cardWidth < 160 ? 0.65 : 0.85, Math.min(2.1 * scaleFactor, effSeamWidth * p.widthScale * pxScale * 0.92))
        : Math.max(cardWidth < 160 ? 1.1 : 1.55, effSeamWidth * p.widthScale * pxScale);

      const origFirst = p.points[0];
      const origLast = p.points[p.points.length - 1];
      const firstOnEdge = isNearBoundaryPx(origFirst, wBucket, hBucket, edgeTol);
      const lastOnEdge = isNearBoundaryPx(origLast, wBucket, hBucket, edgeTol);

      const spine = buildOrganicGeologicalSpine(
        p.points,
        patternStyle,
        jaggedness,
        scaleFactor,
        p.seed * 89 + pi * 17,
        isHairline
      );

      // Register rays at welded vertices for smooth molten delta fill
      const nSub = spine.samples.length;
      if (nSub >= 2) {
        registerRay(origFirst, spine.samples[Math.min(2, nSub - 1)], baseW, firstOnEdge);
        registerRay(origLast, spine.samples[Math.max(0, nSub - 3)], baseW, lastOnEdge);
      }

      const drawSamples = spine.samples.slice();
      if (firstOnEdge && nSub >= 2) {
        drawSamples[0] = extendBoundaryEndpoint(origFirst, spine.samples[Math.min(3, nSub - 1)], wBucket, hBucket);
      }
      if (lastOnEdge && nSub >= 2) {
        drawSamples[nSub - 1] = extendBoundaryEndpoint(origLast, spine.samples[Math.max(0, nSub - 4)], wBucket, hBucket);
      }

      const res = fillRaggedStonewareRibbon(
        ctx,
        drawSamples,
        spine.arcLengths,
        spine.totalLen,
        baseW,
        p.taper,
        patternStyle,
        jaggedness,
        junctionPools,
        isHairline,
        getDeg(origFirst),
        getDeg(origLast),
        scaleFactor,
        p.seed * 151 + pi * 23
      );

      // Collect wide river swells as candidate locations for trapped dark stone islands
      if (
        !isHairline &&
        p.widthScale >= 1.38 &&
        junctionPools > 0.35 &&
        patternStyle !== 'shattered_lacquer' &&
        res.widths.length > 24
      ) {
        let bestIdx = -1;
        let bestW = 0;
        for (let i = 10; i < res.widths.length - 10; i++) {
          if (res.widths[i] > bestW) {
            bestW = res.widths[i];
            bestIdx = i;
          }
        }
        const minWForIsland = 7.4 * scaleFactor;
        if (bestIdx > 0 && bestW >= minWForIsland) {
          const prev = drawSamples[bestIdx - 1];
          const next = drawSamples[bestIdx + 1];
          islandSpots.push({
            pt: drawSamples[bestIdx],
            r: Math.min(bestW * 0.24, 3.6 * scaleFactor),
            ang: Math.atan2(next.y - prev.y, next.x - prev.x),
            seed: p.seed * 419 + pi * 31,
          });
        }
      }

      // Rim-impact asymmetric V-notch chips where major faults break out to outer bezel
      if (!isHairline) {
        if (firstOnEdge && nSub >= 2) {
          fillBoundaryRimNotch(
            ctx,
            origFirst,
            spine.samples[Math.min(3, nSub - 1)],
            baseW,
            junctionPools,
            wBucket,
            hBucket,
            scaleFactor,
            p.seed * 617 + 11
          );
        }
        if (lastOnEdge && nSub >= 2) {
          fillBoundaryRimNotch(
            ctx,
            origLast,
            spine.samples[Math.max(0, nSub - 4)],
            baseW,
            junctionPools,
            wBucket,
            hBucket,
            scaleFactor,
            p.seed * 617 + 23
          );
        }
      }
    }

    // Fill organic molten-gold junction deltas at multi-way hubs & record trapped island hubs
    let jSeed = 1409;
    const microAnchors: Pt[] = [];
    for (const entry of junctionMap.values()) {
      if (entry.rays.length >= 3) {
        fillAngularJunctionChip(ctx, entry, junctionPools * 1.15, jSeed);
        if (entry.rays.length >= 4) {
          microAnchors.push(entry.pt);
        }
        if (
          junctionPools > 0.28 &&
          patternStyle !== 'shattered_lacquer' &&
          entry.rays.length >= 3
        ) {
          const avgW =
            entry.rays.reduce((acc, r) => acc + r.width, 0) / entry.rays.length;
          if (avgW >= 3.2 * scaleFactor) {
            islandSpots.push({
              pt: entry.pt,
              r: Math.min(avgW * (patternStyle === 'impact_nexus' ? 0.56 : 0.44), 4.8 * scaleFactor),
              ang: (jSeed % 180) * (Math.PI / 180),
              seed: jSeed + 57,
            });
          }
        }
      }
      jSeed += 43;
    }

    // Carve trapped dark ceramic micro-islands BEFORE EDT so REFLECTIVE_FONT_FRAG
    // wraps real 3D reflective gold bevel walls around every dark island!
    const maxIslands = patternStyle === 'impact_nexus' ? 6 : 4;
    for (let i = 0; i < Math.min(maxIslands, islandSpots.length); i++) {
      const spot = islandSpots[i];
      carveTrappedCeramicIsland(
        ctx,
        spot.pt,
        spot.r * 1.18,
        spot.r * 0.62,
        spot.ang,
        spot.seed
      );
    }

    // Subtle scattered angular micro-fleck metallic chips (echoing Ref Image 2)
    const effEdgeChips = Math.max(0, Math.min(1.5, branching));
    if (effEdgeChips > 0.18) {
      const fleckCount =
        patternStyle === 'impact_nexus'
          ? Math.round(effEdgeChips * 6)
          : patternStyle === 'obsidian_rivers'
            ? Math.round(effEdgeChips * 2.5)
            : Math.round(effEdgeChips * 1.8);
      if (fleckCount > 0) {
        const anchors =
          microAnchors.length > 0
            ? microAnchors
            : [
                { x: wBucket * 0.72, y: hBucket * 0.24 },
                { x: wBucket * 0.25, y: hBucket * 0.72 },
              ];
        for (let ai = 0; ai < Math.min(2, anchors.length); ai++) {
          fillMicroFleckChips(
            ctx,
            anchors[ai],
            Math.max(1, Math.round(fleckCount / Math.min(2, anchors.length))),
            patternStyle === 'impact_nexus' ? 74 : 52,
            scaleFactor,
            wBucket,
            hBucket,
            8087 + ai * 97 + paths.length * 19
          );
        }
      }
    }

    const img = ctx.getImageData(0, 0, wBucket, hBucket).data;
    const entry = computeAlphaGridToSdf(img, wBucket, hBucket, cardWidth, maxRangePx);

    if (kintsugiSdfCache.size >= MAX_CACHE_ENTRIES) {
      const firstKey = kintsugiSdfCache.keys().next().value;
      if (firstKey !== undefined) kintsugiSdfCache.delete(firstKey);
    }
    kintsugiSdfCache.set(key, entry);
    return entry;
  }

  // =========================================================================
  // PRESERVED v3 PORCELAIN SHARDS PATH (100% UNCHANGED)
  // =========================================================================

  // 2. Collect outgoing rays per welded junction BEFORE extending boundary mouths
  const junctionMap = new Map<string, JunctionEntry>();
  const registerRay = (pt: Pt, target: Pt, width: number, isBoundary: boolean) => {
    const qKey = `${Math.round(pt.x / 4)}_${Math.round(pt.y / 4)}`;
    const dx = target.x - pt.x;
    const dy = target.y - pt.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-3) return;
    const ray: JunctionRay = { ux: dx / len, uy: dy / len, width };
    const existing = junctionMap.get(qKey);
    if (existing) {
      existing.rays.push(ray);
      existing.isBoundary = existing.isBoundary || isBoundary;
    } else {
      junctionMap.set(qKey, { pt: { x: pt.x, y: pt.y }, rays: [ray], isBoundary });
    }
  };

  // 3. Rasterize crisp mitered brittle seams, edge-flake chips & rim V-notches
  for (let pi = 0; pi < welded.length; pi++) {
    const p = welded[pi];
    if (p.points.length < 2) continue;

    const baseW = Math.max(
      cardWidth < 160 ? 0.85 : 1.15,
      effSeamWidth * p.widthScale * pxScale
    );

    // Keep original interior coordinates for exact junction ray registration
    const origFirst = p.points[0];
    const origLast = p.points[p.points.length - 1];
    const firstOnEdge = isNearBoundaryPx(origFirst, wBucket, hBucket, edgeTol);
    const lastOnEdge = isNearBoundaryPx(origLast, wBucket, hBucket, edgeTol);

    // Subdivide brittle facets between pinned vertices FIRST so outgoing rays match real facets
    const sub = buildCeramicPolyline(p.points, jaggedness, scaleFactor, p.seed * 97 + pi * 13);

    // Register outgoing rays at every original welded junction vertex
    const nSub = sub.samples.length;
    if (nSub >= 2) {
      // Find closest subdivided sample for each original vertex so ray directions reflect facet angle
      for (let vi = 0; vi < p.points.length; vi++) {
        const vp = p.points[vi];
        const onEdge = isNearBoundaryPx(vp, wBucket, hBucket, edgeTol);
        if (vi === 0) {
          registerRay(vp, sub.samples[1], baseW, onEdge);
        } else if (vi === p.points.length - 1) {
          registerRay(vp, sub.samples[nSub - 2], baseW, onEdge);
        } else {
          // Interior vertex (possibly a split T-junction host!): find nearest sample index
          let bestIdx = 0;
          let bestD = Infinity;
          for (let si = 1; si < nSub - 1; si++) {
            const d = Math.hypot(sub.samples[si].x - vp.x, sub.samples[si].y - vp.y);
            if (d < bestD) {
              bestD = d;
              bestIdx = si;
            }
          }
          if (bestIdx > 0 && bestIdx < nSub - 1) {
            registerRay(vp, sub.samples[bestIdx - 1], baseW, onEdge);
            registerRay(vp, sub.samples[bestIdx + 1], baseW, onEdge);
          }
        }
      }
    }

    // Extend card-boundary endpoints cleanly past the outer bezel edge
    const drawSamples = sub.samples.slice();
    if (firstOnEdge && nSub >= 2) {
      drawSamples[0] = extendBoundaryEndpoint(origFirst, sub.samples[1], wBucket, hBucket);
    }
    if (lastOnEdge && nSub >= 2) {
      drawSamples[nSub - 1] = extendBoundaryEndpoint(origLast, sub.samples[nSub - 2], wBucket, hBucket);
    }

    const widthRand = mulberry32(p.seed * 193 + 7);
    const turnAngles = fillMiteredSeamStrip(
      ctx,
      drawSamples,
      sub.arcLengths,
      sub.totalLen,
      baseW,
      p.taper,
      widthRand
    );

    // Inline one-sided angular porcelain edge-flake chips at sharp knees (NO twigs!)
    const effChipAmt = Math.max(0, Math.min(2.0, branching * p.branchScale));
    fillInlineEdgeFlakeChips(
      ctx,
      sub.samples,
      turnAngles,
      baseW,
      effChipAmt,
      scaleFactor,
      p.seed * 409 + pi * 29
    );

    // Rim-impact asymmetric V-notch chips where cracks break out to card border
    if (firstOnEdge && nSub >= 2) {
      fillBoundaryRimNotch(
        ctx,
        origFirst,
        sub.samples[1],
        baseW,
        junctionPools,
        wBucket,
        hBucket,
        scaleFactor,
        p.seed * 617 + 11
      );
    }
    if (lastOnEdge && nSub >= 2) {
      fillBoundaryRimNotch(
        ctx,
        origLast,
        sub.samples[nSub - 2],
        baseW,
        junctionPools,
        wBucket,
        hBucket,
        scaleFactor,
        p.seed * 617 + 23
      );
    }
  }

  // 4. Fill sharp angular polygonal chipped pockets at all 3+ ray junctions (ZERO circles!)
  let jSeed = 1009;
  for (const entry of junctionMap.values()) {
    if (entry.rays.length >= 3) {
      fillAngularJunctionChip(ctx, entry, junctionPools, jSeed);
    }
    jSeed += 37;
  }

  const img = ctx.getImageData(0, 0, wBucket, hBucket).data;
  const entry = computeAlphaGridToSdf(img, wBucket, hBucket, cardWidth, maxRangePx);

  if (kintsugiSdfCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = kintsugiSdfCache.keys().next().value;
    if (firstKey !== undefined) kintsugiSdfCache.delete(firstKey);
  }
  kintsugiSdfCache.set(key, entry);
  return entry;
}
