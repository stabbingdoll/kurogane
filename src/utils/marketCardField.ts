/**
 * KUROGANE · Market Card Bicubic Glow Field Renderer Utility
 *
 * Faithfully adapts the 18x8 Catmull-Rom bicubic glow field, 11-stop HSL color
 * ramp, left-edge rim light, multi-edge glass sheen, and micro-grain texture
 * from `market-card.txt` (Louis Studios) into a cached, zero-rAF texture
 * generator diversified across all 12 Kurogane Arena accent identities.
 */

type RGB = [number, number, number];

const CW = 499;
const CH = 203;
const GX = 18;
const GY = 8;

/** Hand-sculpted 18x8 scalar glow field from Market Card. */
const GLOW_T = [
  0.2, -0.052, -0.017, -0.038, 0.07, 0.249, 0.487, 0.647, 0.886, 1.019, 0.998, 1.008, 1.005, 1.004, 1.001, 1.002, 0.999, 0.999,
  0.012, 0.096, 0.12, 0.171, 0.243, 0.31, 0.573, 0.7, 0.85, 0.933, 0.948, 0.95, 0.957, 0.966, 0.979, 0.99, 0.996, 0.999,
  0.133, 0.126, 0.154, 0.171, 0.234, 0.261, 0.415, 0.619, 0.699, 0.772, 0.793, 0.81, 0.83, 0.865, 0.913, 0.949, 0.981, 0.997,
  0.072, 0.103, 0.128, 0.162, 0.212, 0.27, 0.357, 0.487, 0.576, 0.61, 0.619, 0.637, 0.672, 0.718, 0.79, 0.89, 0.947, 0.978,
  0.088, 0.089, 0.108, 0.136, 0.175, 0.218, 0.278, 0.35, 0.413, 0.461, 0.456, 0.495, 0.547, 0.612, 0.694, 0.815, 0.914, 0.98,
  0.098, 0.087, 0.097, 0.111, 0.133, 0.159, 0.188, 0.22, 0.254, 0.29, 0.325, 0.386, 0.498, 0.544, 0.668, 0.722, 0.787, 1.016,
  0.042, 0.076, 0.073, 0.075, 0.078, 0.086, 0.101, 0.149, 0.186, 0.23, 0.27, 0.439, 0.517, 0.567, 0.667, 0.726, 0.861, 1.032,
  0.12, -0.029, 0.017, -0.004, 0.004, 0, -0.008, -0.017, -0.013, 0.046, 0.121, 0.369, 0.442, 0.595, 0.659, 0.736, 0.809, 0.931,
];

/** 11-stop HSL ramp offsets [hueShiftDeg, satFactor, lightFactor] from Market Card. */
const RAMP: ReadonlyArray<readonly [number, number, number]> = [
  [-18.9, 1.328, 1.248],
  [-13.8, 1.357, 1.165],
  [-6.9, 1.315, 1.15],
  [-2.4, 1.27, 1.08],
  [0, 1.08, 0.98],
  [1.5, 0.93, 0.9],
  [3.5, 0.86, 0.8],
  [4, 0.751, 0.657],
  [5.3, 0.731, 0.478],
  [4.6, 0.624, 0.362],
  [8.6, 0.434, 0.279],
];

const RIM_GAIN = 0.28;
const RIM_W = 10;
const SHEEN_PAST = 0.45;
const SHEEN_TOP = 0.105;
const SHEEN_TOP_W = 31;
const SHEEN_BOT = 0.058;
const SHEEN_BOT_W = 12;
const SHEEN_RIGHT = 0.032;
const SHEEN_RIGHT_W = 16;

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

function parseHexColor(input: string, fallback: RGB): RGB {
  const s = (input || '').trim().toLowerCase();
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(s);
  if (!m) return fallback;
  const h = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1];
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  const R = r / 255;
  const G = g / 255;
  const B = b / 255;
  const mx = Math.max(R, G, B);
  const mn = Math.min(R, G, B);
  const l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn;
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h =
    mx === R
      ? (G - B) / d + (G < B ? 6 : 0)
      : mx === G
        ? (B - R) / d + 2
        : (R - G) / d + 4;
  return [h * 60, s, l];
}

function hslToRgb(h: number, s: number, l: number): RGB {
  const hh = ((h % 360) + 360) % 360;
  const ss = clamp01(s);
  const ll = clamp01(l);
  const c = (1 - Math.abs(2 * ll - 1)) * ss;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = ll - c / 2;
  const [r, g, b] =
    hh < 60
      ? [c, x, 0]
      : hh < 120
        ? [x, c, 0]
        : hh < 180
          ? [0, c, x]
          : hh < 240
            ? [0, x, c]
            : hh < 300
              ? [x, 0, c]
              : [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

function mixRgb(a: RGB, b: RGB, t: number): RGB {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function relativeLuminance([r, g, b]: RGB): number {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

function crWeights(t: number, out: Float32Array, o: number) {
  const t2 = t * t;
  const t3 = t2 * t;
  out[o] = -0.5 * t3 + t2 - 0.5 * t;
  out[o + 1] = 1.5 * t3 - 2.5 * t2 + 1;
  out[o + 2] = -1.5 * t3 + 2 * t2 + 0.5 * t;
  out[o + 3] = 0.5 * t3 - 0.5 * t2;
}

const fieldTextureCache = new Map<string, string>();
let cachedGrainUrl: string | null = null;

/**
 * Generates and caches the exact Market Card bicubic gradient field texture
 * for a given Arena accent hex color, calibrated by perceptual luminance so
 * bright hues (yellow, lime, cyan, emerald) remain rich and preserve crisp
 * white text contrast on the left while melting into `#0f1117` obsidian on the right.
 */
export function getMarketFieldDataUrl(accentHex: string, cardHex = '#0f1117'): string {
  const key = `${accentHex.toLowerCase()}|${cardHex.toLowerCase()}`;
  const hit = fieldTextureCache.get(key);
  if (hit !== undefined) return hit;
  if (typeof document === 'undefined') return '';

  try {
    const w = 220;
    const h = 90;
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const ctx = cv.getContext('2d');
    if (!ctx) return '';

    const accentRgb = parseHexColor(accentHex, [67, 88, 226]);
    const cardRgb = parseHexColor(cardHex, [15, 17, 23]);
    const [hue, sat, rawLight] = rgbToHsl(accentRgb);

    // Calibrate base lightness by perceptual luminance of the hue so yellow/lime/cyan
    // keep the exact velvety Market Card gradient without washing out white typography.
    const hueLuma = relativeLuminance(hslToRgb(hue, Math.min(1, sat), 0.5));
    const baseLight = clamp(
      rawLight * (0.98 - Math.max(0, hueLuma - 0.34) * 0.42),
      0.38,
      0.54
    );
    const baseSat = clamp(sat * 0.94, 0.58, 0.98);

    const stops = RAMP.map(([dh, ks, kl]) =>
      hslToRgb(hue + dh, clamp01(baseSat * ks), clamp(baseLight * kl, 0.08, 0.72))
    );

    const N = 512;
    const lut = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const f = (i / (N - 1)) * (stops.length - 1);
      const j = Math.min(stops.length - 2, Math.floor(f));
      const c = mixRgb(stops[j], stops[j + 1], f - j);
      lut[i * 3] = c[0];
      lut[i * 3 + 1] = c[1];
      lut[i * 3 + 2] = c[2];
    }

    const surf = new Float32Array(h * 3);
    const sheen = new Float32Array(h);
    for (let y = 0; y < h; y++) {
      const cy = ((y + 0.5) / h) * CH;
      const a =
        SHEEN_TOP * Math.exp(-cy / SHEEN_TOP_W) +
        SHEEN_BOT * Math.exp(-(CH - cy) / SHEEN_BOT_W);
      for (let k = 0; k < 3; k++) {
        surf[y * 3 + k] = cardRgb[k] + (255 - cardRgb[k]) * a;
      }
      sheen[y] = SHEEN_PAST * SHEEN_TOP * Math.exp(-cy / SHEEN_TOP_W);
    }

    // Position the bicubic light horizon near 86% of card width (mirroring the Market Card hero composition)
    const mx = CW * 0.88;
    const wx = new Float32Array(w * 4);
    const ix = new Int32Array(w);
    const colRight = new Float32Array(w);
    const colRim = new Float32Array(w);
    for (let x = 0; x < w; x++) {
      const cx = ((x + 0.5) / w) * CW;
      const gx = clamp(cx / Math.max(mx, 1), 0, 1) * (GX - 1);
      const i = Math.min(GX - 2, Math.floor(gx));
      ix[x] = i;
      crWeights(gx - i, wx, x * 4);
      colRight[x] = SHEEN_RIGHT * Math.exp(-(CW - cx) / SHEEN_RIGHT_W);
      colRim[x] = Math.exp(-cx / RIM_W);
    }

    const rimStop = stops[0];
    const rimGain = RIM_GAIN * (1 - Math.max(0, hueLuma - 0.45) * 0.45);
    const rimAdd: RGB = [rimStop[0] * rimGain, rimStop[1] * rimGain, rimStop[2] * rimGain];

    const img = ctx.createImageData(w, h);
    const d = img.data;
    const wy = new Float32Array(4);
    let seed = 2654435761 >>> 0;

    for (let y = 0; y < h; y++) {
      const gy = ((y + 0.5) / h) * (GY - 1);
      const j = Math.min(GY - 2, Math.floor(gy));
      crWeights(gy - j, wy, 0);
      const rows = [Math.max(0, j - 1), j, j + 1, Math.min(GY - 1, j + 2)];
      const sr = surf[y * 3];
      const sg = surf[y * 3 + 1];
      const sb = surf[y * 3 + 2];
      const sh = sheen[y];

      for (let x = 0; x < w; x++) {
        const i = ix[x];
        const c0 = Math.max(0, i - 1);
        const c1 = i;
        const c2 = i + 1;
        const c3 = Math.min(GX - 1, i + 2);
        const o = x * 4;
        let t = 0;
        for (let b = 0; b < 4; b++) {
          const rIdx = rows[b] * GX;
          t +=
            wy[b] *
            (wx[o] * GLOW_T[rIdx + c0] +
              wx[o + 1] * GLOW_T[rIdx + c1] +
              wx[o + 2] * GLOW_T[rIdx + c2] +
              wx[o + 3] * GLOW_T[rIdx + c3]);
        }

        const right = colRight[x];
        const s0 = sr + (255 - sr) * right;
        const s1 = sg + (255 - sg) * right;
        const s2 = sb + (255 - sb) * right;

        const px0 = (x / w) * CW;
        const px1 = ((x + 1) / w) * CW;
        const cov = clamp01((mx - px0) / (px1 - px0));

        let r = s0;
        let g = s1;
        let bl = s2;
        if (cov > 0) {
          const tt = clamp01(t);
          let pr: number;
          let pg: number;
          let pb: number;
          if (tt < 0.9) {
            const k = Math.round((tt / 0.9) * 511) * 3;
            pr = lut[k];
            pg = lut[k + 1];
            pb = lut[k + 2];
            pr += (255 - pr) * sh;
            pg += (255 - pg) * sh;
            pb += (255 - pb) * sh;
          } else {
            const f = (tt - 0.9) / 0.1;
            const k = 511 * 3;
            const sf = sh * (1 - f);
            pr = lut[k] + (255 - lut[k]) * sf;
            pg = lut[k + 1] + (255 - lut[k + 1]) * sf;
            pb = lut[k + 2] + (255 - lut[k + 2]) * sf;
            pr += (s0 - pr) * f;
            pg += (s1 - pg) * f;
            pb += (s2 - pb) * f;
          }
          const e = colRim[x];
          pr += rimAdd[0] * e;
          pg += rimAdd[1] * e;
          pb += rimAdd[2] * e;
          r = s0 + (pr - s0) * cov;
          g = s1 + (pg - s1) * cov;
          bl = s2 + (pb - s2) * cov;
        }

        seed = (seed * 1664525 + 1013904223) >>> 0;
        const noise = (seed / 4294967296 - 0.5) * 1.1;
        const idx = (y * w + x) * 4;
        d[idx] = clamp(r + noise, 0, 255);
        d[idx + 1] = clamp(g + noise, 0, 255);
        d[idx + 2] = clamp(bl + noise, 0, 255);
        d[idx + 3] = 255;
      }
    }

    ctx.putImageData(img, 0, 0);
    const url = cv.toDataURL('image/png');
    fieldTextureCache.set(key, url);
    return url;
  } catch {
    return '';
  }
}

/** Cached micro-grain overlay identical to Market Card's `grain()` texture. */
export function getMarketGrainDataUrl(): string {
  if (cachedGrainUrl !== null) return cachedGrainUrl;
  cachedGrainUrl = '';
  if (typeof document === 'undefined') return '';
  try {
    const cv = document.createElement('canvas');
    cv.width = 160;
    cv.height = 160;
    const g = cv.getContext('2d');
    if (g) {
      const im = g.createImageData(160, 160);
      let s = 1234567;
      for (let i = 0; i < im.data.length; i += 4) {
        s = (s * 1664525 + 1013904223) >>> 0;
        const v = s >>> 24;
        im.data[i] = v;
        im.data[i + 1] = v;
        im.data[i + 2] = v;
        im.data[i + 3] = 255;
      }
      g.putImageData(im, 0, 0);
      cachedGrainUrl = cv.toDataURL();
    }
  } catch {
    cachedGrainUrl = '';
  }
  return cachedGrainUrl;
}
