// =============================================================================
// SUBPIXEL EUCLIDEAN SIGNED DISTANCE FIELD (SDF) GENERATOR FOR KANJI GLYPHS
// Uses the exact linear-time Felzenszwalb & Huttenlocher (2012) 2-pass squared
// Euclidean Distance Transform (same foundation as Mapbox TinySDF) so Mercury's
// WebGL2 material shader can calculate genuine smooth 3D bevel surface normals,
// analytic fwidth(d) anti-aliasing at up to 4x DPR, and physical engraved drop
// shadows directly on any kanji glyph.
// =============================================================================

const INF = 1e20;
const KANJI_FONT_STACK =
  '"Shippori Mincho", "Noto Serif JP", "Yu Mincho", "Hiragino Mincho ProN", "Noto Sans JP", serif';

export interface GlyphSdfData {
  width: number;
  height: number;
  /** Signed distance in logical card pixels (negative inside strokes, 0 on edge, positive outside). */
  distances: Float32Array;
  /** Fallback 8-bit normalized SDF for GPUs without R16F upload support (0.5 = edge, max range = +/-24px). */
  u8Fallback: Uint8Array;
  maxRangePx: number;
}

const MAX_CACHE_ENTRIES = 64;
const sdfCache = new Map<string, GlyphSdfData>();

// Reusable 1D EDT scratch buffers (resized lazily, zero GC churn)
let scratchF = new Float64Array(512);
let scratchV = new Int32Array(512);
let scratchZ = new Float64Array(513);

function ensureScratch(len: number) {
  if (scratchF.length < len) {
    scratchF = new Float64Array(len);
    scratchV = new Int32Array(len);
    scratchZ = new Float64Array(len + 1);
  }
}

/** 1D squared Euclidean distance transform in O(n) time (Felzenszwalb & Huttenlocher). */
function edt1d(
  grid: Float64Array,
  offset: number,
  stride: number,
  length: number
): void {
  ensureScratch(length);
  const f = scratchF;
  const v = scratchV;
  const z = scratchZ;

  for (let i = 0; i < length; i++) {
    f[i] = grid[offset + i * stride];
  }

  v[0] = 0;
  z[0] = -INF;
  z[1] = INF;

  let k = 0;
  for (let q = 1; q < length; q++) {
    const fq = f[q];
    let s = (fq + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = (fq + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = INF;
  }

  k = 0;
  for (let q = 0; q < length; q++) {
    while (z[k + 1] < q) k++;
    const r = q - v[k];
    grid[offset + q * stride] = r * r + f[v[k]];
  }
}

function edt2d(grid: Float64Array, width: number, height: number): void {
  for (let x = 0; x < width; x++) edt1d(grid, x, width, height);
  for (let y = 0; y < height; y++) edt1d(grid, y * width, 1, width);
}

/**
 * Converts any RGBA alpha buffer (`alphaData`) into a subpixel Euclidean SDF
 * in logical card pixels (negative inside mask, 0 on contour, positive outside).
 * Shared by Mercury's kanji stroke SDF and Eclipse Kintsugi's fracture SDF.
 */
export function computeAlphaGridToSdf(
  alphaData: Uint8ClampedArray,
  width: number,
  height: number,
  cardWidth: number,
  maxRangePx = 28.0
): GlyphSdfData {
  const total = width * height;
  const distances = new Float32Array(total);
  const u8Fallback = new Uint8Array(total);
  const gridOuter = new Float64Array(total);
  const gridInner = new Float64Array(total);

  // Subpixel initialization along anti-aliased alpha ramp (exact TinySDF contour precision)
  for (let i = 0; i < total; i++) {
    const a = alphaData[i * 4 + 3] / 255;
    if (a >= 1) {
      gridOuter[i] = 0;
      gridInner[i] = INF;
    } else if (a <= 0) {
      gridOuter[i] = INF;
      gridInner[i] = 0;
    } else {
      const d = 0.5 - a;
      gridOuter[i] = d > 0 ? d * d : 0;
      gridInner[i] = d < 0 ? d * d : 0;
    }
  }

  edt2d(gridOuter, width, height);
  edt2d(gridInner, width, height);

  // Convert SDF-grid pixels into logical card pixels so Bevel (px) & AA match the card bezel 1:1!
  const pxScale = cardWidth / Math.max(1, width);
  for (let i = 0; i < total; i++) {
    const dGrid = Math.sqrt(gridOuter[i]) - Math.sqrt(gridInner[i]);
    const dCardPx = dGrid * pxScale;
    distances[i] = dCardPx;
    const norm = Math.max(0, Math.min(1, (dCardPx / maxRangePx) * 0.5 + 0.5));
    u8Fallback[i] = Math.round(norm * 255);
  }

  return {
    width,
    height,
    distances,
    u8Fallback,
    maxRangePx,
  };
}

let rasterCanvas: HTMLCanvasElement | null = null;

/**
 * Generates (or returns cached) an exact subpixel Euclidean SDF for `char`
 * matching `AuraEvolutionCard`'s exact glyph placement & typography proportions.
 */
export function getGlyphSdf(
  char: string,
  cardWidth: number,
  cardHeight: number,
  fontEpoch = 0
): GlyphSdfData {
  const glyph = char || '極';
  // Quantize aspect ratio slightly so Hero (264x348) and Compact (96x128) share high-res SDF cleanly
  const aspectKey = Math.round((cardWidth / Math.max(1, cardHeight)) * 100);
  const wBucket = cardWidth >= 180 ? 256 : 160;
  const hBucket = Math.max(64, Math.round((wBucket * cardHeight) / Math.max(1, cardWidth)));
  const cacheKey = `${glyph}|${aspectKey}|${wBucket}x${hBucket}|${cardWidth}x${cardHeight}|${fontEpoch}`;

  const hit = sdfCache.get(cacheKey);
  if (hit) return hit;

  if (!rasterCanvas) {
    rasterCanvas = document.createElement('canvas');
  }
  rasterCanvas.width = wBucket;
  rasterCanvas.height = hBucket;
  const ctx = rasterCanvas.getContext('2d', { willReadFrequently: true });

  const total = wBucket * hBucket;
  const maxRangePx = 28.0;

  if (!ctx) {
    const distances = new Float32Array(total);
    const u8Fallback = new Uint8Array(total);
    distances.fill(maxRangePx);
    u8Fallback.fill(255);
    return { width: wBucket, height: hBucket, distances, u8Fallback, maxRangePx };
  }

  ctx.clearRect(0, 0, wBucket, hBucket);
  const glyphLen = Array.from(glyph).length;
  const fontSize = glyphLen >= 2 ? wBucket * 0.34 : wBucket * 0.45;
  ctx.font = `600 ${fontSize}px ${KANJI_FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(glyph, wBucket * 0.5, hBucket * 0.505);

  const img = ctx.getImageData(0, 0, wBucket, hBucket).data;
  const entry = computeAlphaGridToSdf(img, wBucket, hBucket, cardWidth, maxRangePx);

  if (sdfCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = sdfCache.keys().next().value;
    if (firstKey !== undefined) sdfCache.delete(firstKey);
  }
  sdfCache.set(cacheKey, entry);
  return entry;
}
