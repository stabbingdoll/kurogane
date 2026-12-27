import * as React from 'react';
import './livingUiPrimitives.css';

export interface PeakMasterySeries {
  data: number[];
  labels?: string[];
  value?: number;
  valueSuffix?: string;
  caption?: string;
}

export interface PeakMasteryChartProps {
  /** Mastery series values, oldest to newest. Changing it morphs the spline smoothly. */
  data?: number[];
  /** Point labels shown in the hover readout pill (one per point). */
  labels?: string[];
  /** Optional map of period IDs to Japanese mastery series for zero-boilerplate tab switching. */
  seriesByPeriod?: Record<string, PeakMasterySeries>;
  /** Headline telemetry figure (counts up smoothly). */
  value?: number;
  /** Suffix drawn after the headline figure (e.g. "%" or " pts"). */
  valueSuffix?: string;
  /** Decimal places for the headline figure. */
  decimals?: number;
  /** Metric title above the headline figure. */
  title?: string;
  /** Caption below the headline figure. */
  caption?: string;
  /** Top-left telemetry badge text (e.g. "FSRS retention"). */
  updatedText?: string;
  /** Trend arrow beside the headline value. */
  trend?: 'up' | 'down' | 'none';
  /** Selectable period tabs rendered in the top-right pill strip. */
  periods?: string[];
  /** Controlled active period. */
  period?: string;
  /** Uncontrolled initial period. */
  defaultPeriod?: string;
  /** Called when the learner switches period tabs. */
  onPeriodChange?: (period: string) => void;
  /** Accent color (canvas glow field, grid, spline, and peak dot hue-shift smoothly). */
  accent?: string;
  /** Card aspect ratio preset: "balanced" (540x548) or "portrait" (540x660). Default "balanced". */
  aspect?: 'balanced' | 'portrait';
  /** Explicit width in px. Omit to auto-fit parent container up to `maxWidth`. */
  width?: number;
  /** Maximum responsive width when `width` is omitted. Default 430. */
  maxWidth?: number;
  /** Formats the hover readout pill value. */
  formatValue?: (value: number) => string;
  className?: string;
  style?: React.CSSProperties;
  'data-testid'?: string;
}

const CW = 540;
const CR = 34;
const BASE_ACCENT = '#7dd3fc';
const PITCH_BG = '#070709';
const BREATH_GAIN = 0.35;
const GRAIN = 1.15;

const PLOT_X0 = 24;
const PLOT_X1 = 516;
const LINE_W = 5.4;
const LINE_FALLOFF = 136;
const LINE_POWER = 1.38;
const LINE_CENTER = 8;
const DOT_R = 10.5;
const DOT_DX = 3;
const DOT_DY = 1;
const GRID_DX = 42;
const GRID_DY = 40;
const GRID_COLOR = '#ffffff';
const GRID_ALPHA = 0.095;

const T_GRID = 0.8;
const T_DRAW0 = 0.2;
const T_DRAW = 1.75;
const T_NUM0 = 0.7;
const T_NUM = 1.35;
const T_ARROW = 2.05;
const T_REST = 2.7;
const T_MORPH = 0.65;

const DEFAULT_PERIOD_SERIES: Record<string, PeakMasterySeries> = {
  '7D': {
    data: [62, 66, 70, 74, 78, 82, 86],
    labels: ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5', 'Day 6', 'Today'],
    value: 86,
    caption: '7-day FSRS recall stability',
  },
  '30D': {
    data: [44, 48, 52, 55, 61, 65, 69, 73, 76, 81, 84, 88],
    labels: Array.from({ length: 12 }, (_, i) => `Session ${i + 1}`),
    value: 88,
    caption: '30-day Living Japanese recall',
  },
  All: {
    data: [25, 38, 49, 58, 67, 74, 82, 91],
    labels: ['Tier 1', 'Tier 2', 'Tier 3', 'Tier 4', 'Tier 5', 'Tier 6', 'Tier 7', 'Current'],
    value: 91,
    caption: 'Cumulative Living mastery',
  },
};

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
const easeInOut = (x: number) => {
  const t = clamp01(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
const backOut = (x: number) => {
  const t = clamp01(x);
  const c = 1.8;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};

function erf(x: number) {
  const s = x < 0 ? -1 : 1;
  const a = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * a);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t +
      0.254829592) *
      t *
      Math.exp(-a * a);
  return s * y;
}
const phi = (x: number) => 0.5 * (1 + erf(x / Math.SQRT2));

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rgbOf(color: string): [number, number, number] {
  const c = color.trim();
  const hex = /^#([0-9a-f]{6}|[0-9a-f]{3})(?![0-9a-f])/i.exec(c);
  if (hex) {
    const h =
      hex[1].length === 3
        ? hex[1]
            .split('')
            .map((d) => d + d)
            .join('')
        : hex[1];
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
    ];
  }
  const m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(c);
  return m ? [+m[1], +m[2], +m[3]] : [0, 0, 0];
}

const rgba = (color: string, a: number) =>
  `rgba(${rgbOf(color).join(',')},${a.toFixed(4)})`;

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): string {
  const k = clamp01(t);
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * k)},${Math.round(
    a[1] + (b[1] - a[1]) * k
  )},${Math.round(a[2] + (b[2] - a[2]) * k)})`;
}

function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

const fieldCache = new Map<string, { rest: HTMLCanvasElement; lift: HTMLCanvasElement }>();

/**
 * True Pitch-Black Obsidian Canvas Field (#070709 base with fine mineral grain
 * and restrained obsidian-silver rim depth (ZERO navy/blue canvas wash).
 */
function buildField(px: number, hn: number, rn: number, seed: number, accentHex: string) {
  const cacheKey = `${px}:${hn.toFixed(3)}:${seed}:${accentHex}`;
  const cached = fieldCache.get(cacheKey);
  if (cached) return cached;

  const w = Math.round(px);
  const h = Math.round(px * hn);
  const rest = makeCanvas(w, h);
  const lift = makeCanvas(w, h);
  const c1 = rest.getContext('2d')!;
  const c2 = lift.getContext('2d')!;
  const i1 = c1.createImageData(w, h);
  const i2 = c2.createImageData(w, h);
  const d1 = i1.data;
  const d2 = i2.data;
  const rand = rng(seed);
  const base = rgbOf(PITCH_BG);
  const acc = rgbOf(accentHex);

  const sdf = (u: number, v: number) => {
    const qx = Math.abs(u - 0.5) - (0.5 - rn);
    const qy = Math.abs(v - hn / 2) - (hn / 2 - rn);
    const ox = Math.max(qx, 0);
    const oy = Math.max(qy, 0);
    return Math.sqrt(ox * ox + oy * oy) + Math.min(Math.max(qx, qy), 0) - rn;
  };

  for (let j = 0; j < h; j++) {
    const v = (j + 0.5) / w;
    const vn = (j + 0.5) / h;
    for (let i = 0; i < w; i++) {
      const u = (i + 0.5) / w;
      // Subtle top-center charcoal architectural sheen (pure neutral obsidian)
      const topSheen = Math.exp(
        -0.5 * (Math.pow((u - 0.5) / 0.52, 2) + Math.pow((vn - 0.08) / 0.34, 2))
      );
      let r = base[0] + topSheen * 7.5;
      let g = base[1] + topSheen * 7.5;
      let b = base[2] + topSheen * 8.0;

      // Subtle dark obsidian bottom rim with restrained accent breath
      const vs = v + 0.045 * hn;
      const dx = Math.min(u, 1 - u);
      const dy = Math.min(vs, hn - vs);
      const edgeDist = Math.min(dx, dy);
      const rim = Math.max(0, 1 - phi((edgeDist - 0.008) / 0.026));
      const innerRim = Math.max(0, 1 - phi((-sdf(u, v) - 0.004) / 0.014));
      const bottomMask = smooth((vn - 0.55) / 0.45);
      const rimMix = rim * bottomMask * 0.095 + innerRim * 0.03;

      r += rimMix * (acc[0] - r);
      g += rimMix * (acc[1] - g);
      b += rimMix * (acc[2] - b);

      const liftMix = Math.min(0.22, rimMix * (1 + BREATH_GAIN * 1.4));
      const r2 = r + liftMix * (acc[0] - r);
      const g2 = g + liftMix * (acc[1] - g);
      const b2 = b + liftMix * (acc[2] - b);

      const n = (rand() + rand() + rand() - 1.5) * 2 * GRAIN;
      const p = (j * w + i) * 4;
      d1[p] = Math.max(0, Math.min(255, r + n));
      d1[p + 1] = Math.max(0, Math.min(255, g + n));
      d1[p + 2] = Math.max(0, Math.min(255, b + n));
      d1[p + 3] = 255;
      d2[p] = Math.max(0, Math.min(255, r2 + n));
      d2[p + 1] = Math.max(0, Math.min(255, g2 + n));
      d2[p + 2] = Math.max(0, Math.min(255, b2 + n));
      d2[p + 3] = 255;
    }
  }
  c1.putImageData(i1, 0, 0);
  c2.putImageData(i2, 0, 0);
  const out = { rest, lift };
  fieldCache.set(cacheKey, out);
  return out;
}

function buildGrid(px: number, ch: number) {
  const hn = ch / CW;
  const w = Math.round(px);
  const h = Math.round(px * hn);
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d')!;
  const s = px / CW;
  ctx.scale(s, s);
  ctx.strokeStyle = GRID_COLOR;
  ctx.lineWidth = 1;
  ctx.beginPath();
  const topY = Math.round(ch * 0.34);
  for (let k = -6; k <= 6; k++) {
    const x = CW / 2 + GRID_DX * k;
    ctx.moveTo(x, topY);
    ctx.lineTo(x, ch);
  }
  const y0 = Math.round(ch * 0.68);
  for (let k = -6; k <= 6; k++) {
    const y = y0 + GRID_DY * k;
    if (y < topY || y > ch) continue;
    ctx.moveTo(0, y);
    ctx.lineTo(CW, y);
  }
  ctx.stroke();

  const mw = 64;
  const mh = Math.round(64 * hn);
  const m = makeCanvas(mw, mh);
  const mc = m.getContext('2d')!;
  const img = mc.createImageData(mw, mh);
  for (let j = 0; j < mh; j++) {
    const y = ((j + 0.5) / mh) * ch;
    const my = smooth((y - ch * 0.45) / (ch * 0.32));
    for (let i = 0; i < mw; i++) {
      const x = ((i + 0.5) / mw) * CW;
      const mx = Math.exp(-0.5 * Math.pow((x - CW / 2) / 110, 2));
      img.data[(j * mw + i) * 4 + 3] = Math.round(255 * GRID_ALPHA * mx * my);
    }
  }
  mc.putImageData(img, 0, 0);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(m, 0, 0, w, h);
  return c;
}

type Curve = { ys: Float32Array; peakX: number; lo: number; hi: number; n: number };

/** Monotone cubic Steffen spline so peaks never overshoot the plotted values. */
function buildCurve(data: number[], plotTop: number, plotBottom: number): Curve {
  const clean = data.filter((v) => Number.isFinite(v));
  const vals =
    clean.length >= 2 ? clean : clean.length === 1 ? [clean[0], clean[0]] : [0, 0];
  const n = vals.length;
  let lo = Infinity;
  let hi = -Infinity;
  let pk = 0;
  for (let i = 0; i < n; i++) {
    if (vals[i] < lo) lo = vals[i];
    if (vals[i] >= hi) {
      hi = vals[i];
      pk = i;
    }
  }
  const span = hi - lo || 1;
  const yv = vals.map((v) =>
    hi === lo
      ? (plotTop + plotBottom) / 2
      : plotTop + (1 - (v - lo) / span) * (plotBottom - plotTop)
  );
  const h = (PLOT_X1 - PLOT_X0) / (n - 1);
  const sl: number[] = [];
  for (let i = 0; i < n - 1; i++) sl.push((yv[i + 1] - yv[i]) / h);
  const m: number[] = [sl[0]];
  for (let i = 1; i < n - 1; i++) {
    const a = sl[i - 1];
    const b = sl[i];
    m.push(
      (Math.sign(a) + Math.sign(b)) *
        Math.min(Math.abs(a), Math.abs(b), 0.25 * Math.abs(a + b))
    );
  }
  m.push(sl[n - 2]);
  const ys = new Float32Array(CW + 1);
  for (let x = 0; x <= CW; x++) {
    let y: number;
    if (x <= PLOT_X0) y = yv[0] + (x - PLOT_X0) * m[0];
    else if (x >= PLOT_X1) y = yv[n - 1] + (x - PLOT_X1) * m[n - 1];
    else {
      const t = (x - PLOT_X0) / h;
      const i = Math.min(n - 2, Math.floor(t));
      const f = t - i;
      const f2 = f * f;
      const f3 = f2 * f;
      y =
        (2 * f3 - 3 * f2 + 1) * yv[i] +
        (f3 - 2 * f2 + f) * h * m[i] +
        (-2 * f3 + 3 * f2) * yv[i + 1] +
        (f3 - f2) * h * m[i + 1];
    }
    ys[x] = y;
  }
  return { ys, peakX: PLOT_X0 + pk * h, lo, hi, n };
}

function curveY(ys: Float32Array, x: number) {
  const xc = Math.max(0, Math.min(CW, x));
  const i = Math.min(CW - 1, Math.floor(xc));
  const f = xc - i;
  return ys[i] * (1 - f) + ys[i + 1] * f;
}

const lineAlpha = (d: number) =>
  Math.exp(-Math.pow(Math.abs(d) / LINE_FALLOFF, LINE_POWER));

function inverseEase(target: number) {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 20; i++) {
    const m = (lo + hi) / 2;
    if (easeInOut(m) < target) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

function frameAt(t: number) {
  return {
    grid: smooth(t / T_GRID),
    draw: easeInOut((t - T_DRAW0) / T_DRAW),
    dotS: backOut((t - T_DRAW0) / 0.38),
    dotA: smooth((t - T_DRAW0) / 0.18),
    num: easeOut((t - T_NUM0) / T_NUM),
    numA: smooth((t - T_NUM0) / 0.42),
    numY: 1 - easeOut((t - T_NUM0) / 0.65),
    arrow: backOut((t - T_ARROW) / 0.42),
    arrowA: smooth((t - T_ARROW) / 0.18),
    breath: t > T_REST ? 0.58 * Math.pow(Math.sin((Math.PI * (t - T_REST)) / 6.8), 2) : 0,
  };
}

export function PeakMasteryChart({
  data,
  labels,
  seriesByPeriod,
  value,
  valueSuffix = '%',
  decimals = 0,
  title = 'Mastery trajectory',
  caption,
  updatedText = 'FSRS telemetry',
  trend = 'up',
  periods: periodsProp,
  period,
  defaultPeriod,
  onPeriodChange,
  accent = BASE_ACCENT,
  aspect = 'balanced',
  width: widthProp,
  maxWidth = 430,
  formatValue,
  className,
  style,
  'data-testid': dataTestId,
}: PeakMasteryChartProps) {
  const periodKeys = React.useMemo(() => {
    if (periodsProp && periodsProp.length > 0) return periodsProp;
    if (seriesByPeriod) return Object.keys(seriesByPeriod);
    return Object.keys(DEFAULT_PERIOD_SERIES);
  }, [periodsProp, seriesByPeriod]);

  const [innerPeriod, setInnerPeriod] = React.useState(
    defaultPeriod ?? periodKeys[0] ?? '30D'
  );
  const currentPeriod = period ?? innerPeriod;

  const activeEntry =
    seriesByPeriod?.[currentPeriod] ??
    DEFAULT_PERIOD_SERIES[currentPeriod] ??
    DEFAULT_PERIOD_SERIES['30D'];

  const series = data ?? activeEntry?.data ?? [0, 0];
  const pointLabels = labels ?? activeEntry?.labels;
  const resolvedValue =
    value ?? activeEntry?.value ?? (series.length > 0 ? series[series.length - 1] : 0);
  const resolvedSuffix = activeEntry?.valueSuffix ?? valueSuffix;
  const resolvedCaption =
    caption ?? activeEntry?.caption ?? 'Active recall retention';

  const ch = aspect === 'portrait' ? 660 : 548;
  const hn = ch / CW;
  const rn = CR / CW;
  const plotTop = aspect === 'portrait' ? 148 : 114;
  const plotBottom = aspect === 'portrait' ? 356 : 292;

  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const cardRef = React.useRef<HTMLDivElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const digitsRef = React.useRef<HTMLSpanElement | null>(null);
  const numRef = React.useRef<HTMLDivElement | null>(null);
  const arrowRef = React.useRef<SVGSVGElement | null>(null);
  const readRef = React.useRef<HTMLDivElement | null>(null);
  const readValRef = React.useRef<HTMLSpanElement | null>(null);
  const readLabRef = React.useRef<HTMLSpanElement | null>(null);

  const [measuredWidth, setMeasuredWidth] = React.useState<number>(widthProp ?? maxWidth);

  React.useEffect(() => {
    if (widthProp !== undefined) {
      setMeasuredWidth(widthProp);
      return;
    }
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const w = el.clientWidth;
      if (w > 0) setMeasuredWidth(Math.max(240, Math.min(maxWidth, Math.floor(w))));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [widthProp, maxWidth]);

  const width = widthProp ?? measuredWidth;
  const u = width / CW;

  const live = React.useRef({
    curve: buildCurve(series, plotTop, plotBottom),
    from: null as Curve | null,
    morph: 1,
    labels: pointLabels,
    value: resolvedValue,
    shownValue: 0,
    valueFrom: 0,
    valueT: 1,
    hover: null as number | null,
    hoverX: 0,
    hoverMix: 0,
    fmt: formatValue,
    suffix: resolvedSuffix,
    decimals,
    plotTop,
    plotBottom,
    kick: () => {},
  });
  live.current.labels = pointLabels;
  live.current.fmt = formatValue;
  live.current.suffix = resolvedSuffix;
  live.current.decimals = decimals;
  live.current.plotTop = plotTop;
  live.current.plotBottom = plotBottom;

  const seriesKey = `${series.join(',')}|${plotTop}|${plotBottom}`;
  const latestSeries = React.useRef(series);
  latestSeries.current = series;
  const firstData = React.useRef(true);
  React.useEffect(() => {
    if (firstData.current) {
      firstData.current = false;
      return;
    }
    const L = live.current;
    const next = buildCurve(latestSeries.current, plotTop, plotBottom);
    const t = easeInOut(L.morph);
    if (L.from && L.morph < 1) {
      const ys = new Float32Array(CW + 1);
      for (let x = 0; x <= CW; x++) {
        ys[x] = L.from.ys[x] + (L.curve.ys[x] - L.from.ys[x]) * t;
      }
      L.from = {
        ...L.curve,
        ys,
        peakX: L.from.peakX + (L.curve.peakX - L.from.peakX) * t,
      };
    } else {
      L.from = L.curve;
    }
    L.curve = next;
    L.morph = 0;
    L.kick();
  }, [seriesKey, plotTop, plotBottom]);

  React.useEffect(() => {
    const L = live.current;
    if (L.value === resolvedValue) return;
    L.valueFrom = L.shownValue;
    L.value = resolvedValue;
    L.valueT = 0;
    L.kick();
  }, [resolvedValue]);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    const card = cardRef.current;
    if (!canvas || !card) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const L = live.current;
    const reduce =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));

    canvas.width = Math.ceil(CW * u * dpr);
    canvas.height = Math.ceil(ch * u * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${width * hn}px`;

    const fieldPx = Math.min(320, Math.max(200, Math.round(width * 0.85)));
    const { rest: field, lift: bright } = buildField(fieldPx, hn, rn, 11, accent);
    const grid = buildGrid(Math.min(480, Math.round(width * dpr)), ch);
    const tLand = (frac: number) => T_DRAW0 + T_DRAW * inverseEase(frac);
    const accRgb = rgbOf(accent);
    const dotTop = mixRgb(accRgb, [18, 18, 22], 0.16);
    const dotMid = mixRgb(accRgb, [255, 255, 255], 0.28);
    const dotBottom = mixRgb(accRgb, [255, 255, 255], 0.72);

    let clock = reduce ? T_REST + 0.01 : 0;
    let started = reduce;
    let visible = true;
    let raf = 0;
    let last = performance.now();

    const roundRect = () => {
      ctx.beginPath();
      ctx.moveTo(CR, 0);
      ctx.arcTo(CW, 0, CW, ch, CR);
      ctx.arcTo(CW, ch, 0, ch, CR);
      ctx.arcTo(0, ch, 0, 0, CR);
      ctx.arcTo(0, 0, CW, 0, CR);
      ctx.closePath();
    };

    const draw = (dt: number) => {
      const hovering = L.hover !== null;
      if (started && !reduce) {
        if (!(hovering && clock >= T_REST)) clock += dt;
      }
      const F = started ? frameAt(clock) : frameAt(0);
      if (reduce) F.breath = 0;

      if (L.morph < 1) L.morph = reduce ? 1 : Math.min(1, L.morph + dt / T_MORPH);
      const mk = easeInOut(L.morph);
      const C = L.curve;
      const ys = L.from && L.morph < 1 ? new Float32Array(CW + 1) : C.ys;
      if (ys !== C.ys && L.from) {
        for (let x = 0; x <= CW; x++) {
          ys[x] = L.from.ys[x] + (C.ys[x] - L.from.ys[x]) * mk;
        }
      }
      const peakX =
        L.from && L.morph < 1 ? L.from.peakX + (C.peakX - L.from.peakX) * mk : C.peakX;
      const lo = L.from && L.morph < 1 ? L.from.lo + (C.lo - L.from.lo) * mk : C.lo;
      const hi = L.from && L.morph < 1 ? L.from.hi + (C.hi - L.from.hi) * mk : C.hi;

      const landed = clock >= tLand((peakX + DOT_DX) / CW) && F.dotA > 0.99;
      const wantHover = hovering && (landed || reduce);
      if (L.hover !== null) {
        L.hoverX = reduce
          ? L.hover
          : L.hoverX + (L.hover - L.hoverX) * (1 - Math.exp(-dt * 14));
      }
      L.hoverMix = reduce
        ? wantHover
          ? 1
          : 0
        : L.hoverMix + ((wantHover ? 1 : 0) - L.hoverMix) * (1 - Math.exp(-dt * 10));

      if (L.valueT < 1) L.valueT = reduce ? 1 : Math.min(1, L.valueT + dt / 0.85);
      const target = L.valueFrom + (L.value - L.valueFrom) * easeOut(L.valueT);
      const shown = target * F.num;
      L.shownValue = shown;

      if (digitsRef.current) {
        const txt = shown.toLocaleString('en-US', {
          minimumFractionDigits: L.decimals,
          maximumFractionDigits: L.decimals,
        });
        if (digitsRef.current.textContent !== txt) digitsRef.current.textContent = txt;
      }
      if (numRef.current) {
        numRef.current.style.opacity = String(F.numA);
        numRef.current.style.transform = `translateY(${(F.numY * 5 * u).toFixed(2)}px)`;
      }
      if (arrowRef.current) {
        arrowRef.current.style.opacity = String(F.arrowA);
        arrowRef.current.style.transform = `scale(${Math.max(0, F.arrow).toFixed(3)})`;
      }

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const s = dpr * u;
      ctx.setTransform(s, 0, 0, s, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.save();
      roundRect();
      ctx.clip();
      ctx.drawImage(field, 0, 0, CW, ch);
      if (F.breath > 0.001) {
        ctx.globalAlpha = F.breath;
        ctx.drawImage(bright, 0, 0, CW, ch);
      }
      if (F.grid > 0.001) {
        ctx.globalAlpha = F.grid;
        ctx.drawImage(grid, 0, 0, CW, ch);
      }
      ctx.globalAlpha = 1;

      const x1 = F.draw * CW;
      if (x1 > 0.5) {
        // Subtle soft area fill strictly beneath the spline fading smoothly into pitch black
        const areaGrad = ctx.createLinearGradient(0, L.plotTop, 0, L.plotBottom + 56);
        areaGrad.addColorStop(0, rgba(accent, 0.14));
        areaGrad.addColorStop(0.65, rgba(accent, 0.035));
        areaGrad.addColorStop(1, rgba(accent, 0));
        ctx.fillStyle = areaGrad;
        ctx.beginPath();
        ctx.moveTo(0, L.plotBottom + 56);
        ctx.lineTo(0, curveY(ys, 0));
        for (let x = 1; x < x1; x++) ctx.lineTo(x, ys[x]);
        ctx.lineTo(x1, curveY(ys, x1));
        ctx.lineTo(x1, L.plotBottom + 56);
        ctx.closePath();
        ctx.fill();

        const g = ctx.createLinearGradient(0, 0, CW, 0);
        const head = 0.95 * (1 - smooth((F.draw - 0.8) / 0.2));
        for (let i = 0; i <= 54; i++) {
          const x = (i / 54) * CW;
          let a = lineAlpha(x - peakX - LINE_CENTER);
          if (head > 0.001 && x <= x1 + 10) {
            a = Math.max(a, head * Math.exp(-Math.max(0, x1 - x) / 70));
          }
          g.addColorStop(i / 54, rgba(accent, Math.max(0.24, a)));
        }
        ctx.strokeStyle = g;
        ctx.lineWidth = LINE_W;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(0, curveY(ys, 0));
        for (let x = 1; x < x1; x++) ctx.lineTo(x, ys[x]);
        ctx.lineTo(x1, curveY(ys, x1));
        ctx.stroke();
      }

      if (F.dotA > 0.001) {
        const restX = Math.min(PLOT_X1, peakX + DOT_DX);
        const baseX = Math.min(x1, restX);
        const dx = baseX + (L.hoverX - baseX) * L.hoverMix;
        const dy = curveY(ys, dx) + DOT_DY * (1 - L.hoverMix) * clamp01(baseX / (restX || 1));
        const sinceLand = clock - tLand(restX / CW);
        const pulse = sinceLand > 0 && sinceLand < 1.05 && !reduce ? sinceLand / 1.05 : -1;

        ctx.globalAlpha = F.dotA;
        ctx.translate(dx, dy);
        ctx.scale(F.dotS, F.dotS);
        const boost = pulse >= 0 ? Math.sin(Math.PI * Math.min(1, pulse * 1.6)) : 0;

        const hg = ctx.createRadialGradient(0, 0, 0, 0, 0, 30);
        const ha = (a: number) => rgba(accent, Math.min(1, a * (1 + 0.85 * boost)));
        hg.addColorStop(0, ha(0.46));
        hg.addColorStop(0.48, ha(0.32));
        hg.addColorStop(0.76, ha(0.11));
        hg.addColorStop(1, ha(0));
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.arc(0, 0, 30, 0, Math.PI * 2);
        ctx.fill();

        if (pulse >= 0) {
          const r = DOT_R + 24 * easeOut(pulse);
          ctx.strokeStyle = rgba(accent, 0.48 * (1 - pulse) * (1 - pulse));
          ctx.lineWidth = 2 * (1 - pulse) + 0.6;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.stroke();
        }

        const bg = ctx.createLinearGradient(0, -DOT_R, 0, DOT_R);
        bg.addColorStop(0, dotTop);
        bg.addColorStop(0.45, dotMid);
        bg.addColorStop(1, dotBottom);
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(0, 0, DOT_R, 0, Math.PI * 2);
        ctx.fill();
        ctx.setTransform(s, 0, 0, s, 0, 0);
        ctx.globalAlpha = 1;

        const rd = readRef.current;
        if (rd) {
          rd.style.opacity = L.hoverMix.toFixed(3);
          const clampedX = Math.max(66, Math.min(CW - 66, dx));
          rd.style.transform = `translate(${(clampedX * u).toFixed(1)}px, ${(
            Math.max(72, dy - 22) * u
          ).toFixed(1)}px) translate(-50%, -100%) scale(${(0.92 + 0.08 * L.hoverMix).toFixed(
            3
          )})`;
          if (L.hoverMix > 0.01) {
            const v =
              hi === lo
                ? hi
                : lo + ((L.plotBottom - curveY(ys, dx)) / (L.plotBottom - L.plotTop)) * (hi - lo);
            const txt = L.fmt
              ? L.fmt(v)
              : `${v.toLocaleString('en-US', {
                  minimumFractionDigits: L.decimals,
                  maximumFractionDigits: L.decimals,
                })}${L.suffix}`;
            if (readValRef.current && readValRef.current.textContent !== txt) {
              readValRef.current.textContent = txt;
            }
            const idx = Math.round(
              ((Math.max(PLOT_X0, Math.min(PLOT_X1, dx)) - PLOT_X0) / (PLOT_X1 - PLOT_X0)) *
                (C.n - 1)
            );
            const lab = L.labels?.[idx] ?? '';
            if (readLabRef.current && readLabRef.current.textContent !== lab) {
              readLabRef.current.textContent = lab;
            }
            if (readLabRef.current) readLabRef.current.style.display = lab ? '' : 'none';
          }
        }
      }
      ctx.restore();
    };

    const busy = () => {
      if (!started) return false;
      if (reduce) {
        return L.morph < 1 || Math.abs(L.hoverMix - (L.hover !== null ? 1 : 0)) > 0.001;
      }
      return true;
    };

    const tick = () => {
      raf = 0;
      const now = performance.now();
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      draw(dt);
      if (visible && !document.hidden && busy()) raf = requestAnimationFrame(tick);
    };

    const kick = () => {
      if (!raf && visible && !document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    L.kick = kick;
    draw(0);

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) {
        started = true;
        kick();
      } else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    });
    io.observe(card);

    const onVis = () => {
      if (!document.hidden) kick();
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      if (raf) cancelAnimationFrame(raf);
      L.kick = () => {};
    };
  }, [width, u, ch, hn, rn, accent]);

  const choosePeriod = (p: string) => {
    if (p === currentPeriod) return;
    if (period === undefined) setInnerPeriod(p);
    onPeriodChange?.(p);
  };

  const onMove = (e: React.PointerEvent) => {
    const r = cardRef.current?.getBoundingClientRect();
    if (!r || !r.width) return;
    const x = ((e.clientX - r.left) / r.width) * CW;
    const L = live.current;
    const nx = Math.max(PLOT_X0, Math.min(PLOT_X1, x));
    if (L.hover === null && L.hoverMix < 0.02) L.hoverX = nx;
    L.hover = nx;
    L.kick();
  };

  const onLeave = () => {
    live.current.hover = null;
    live.current.kick();
  };

  const px = (n: number) => `${(n * u).toFixed(2)}px`;
  const minPx = (n: number, floor: number) => `${Math.max(floor, n * u).toFixed(2)}px`;
  const trendColor = trend === 'down' ? '#fb7185' : '#6ee7b7';
  const finalDigits = resolvedValue.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  const footerTop = aspect === 'portrait' ? 426 : 336;

  return (
    <div
      ref={rootRef}
      className={`lui-scope lui-peak-root${className ? ` ${className}` : ''}`}
      style={style}
      data-testid={dataTestId}
    >
      <div
        ref={cardRef}
        className="lui-scope lui-peak-card"
        style={{
          width,
          height: width * hn,
          ['--lui-peak-r' as string]: px(CR),
        }}
      >
        <canvas
          ref={canvasRef}
          className="lui-peak-canvas"
          aria-hidden="true"
        />

        <div
          className="lui-peak-hover-zone"
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={onLeave}
          onPointerCancel={onLeave}
          style={{ top: px(78), height: px(plotBottom - 54) }}
          role="img"
          aria-label={`${title}: ${finalDigits}${resolvedSuffix}`}
        />

        <div
          className="lui-peak-topbar"
          style={{ padding: `${minPx(24, 14)} ${minPx(26, 16)} 0` }}
        >
          <span className="lui-peak-updated" style={{ fontSize: minPx(16, 11) }}>
            {updatedText}
          </span>

          {periodKeys.length > 0 ? (
            <div className="lui-peak-tabs" role="tablist" aria-label="Mastery period">
              {periodKeys.map((p) => (
                <button
                  key={p}
                  type="button"
                  role="tab"
                  aria-selected={p === currentPeriod}
                  className="lui-peak-tab"
                  onClick={() => choosePeriod(p)}
                  style={{
                    fontSize: minPx(14.5, 11),
                    padding: `${minPx(5, 4)} ${minPx(12, 9)}`,
                  }}
                >
                  {p}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div
          ref={readRef}
          className="lui-peak-readout"
          aria-hidden="true"
          style={{ padding: `${minPx(6, 5)} ${minPx(11, 9)}` }}
        >
          <span
            ref={readValRef}
            className="lui-peak-readout-val"
            style={{ fontSize: minPx(17, 13) }}
          />
          <span
            ref={readLabRef}
            className="lui-peak-readout-lab"
            style={{ fontSize: minPx(13.5, 11) }}
          />
        </div>

        <div className="lui-peak-footer" style={{ top: px(footerTop), gap: minPx(6, 4) }}>
          <div className="lui-peak-title" style={{ fontSize: minPx(20, 13) }}>
            {title}
          </div>
          <div ref={numRef} className="lui-peak-value-row" style={{ opacity: 0 }}>
            <span className="lui-peak-value" style={{ fontSize: minPx(82, 42) }}>
              <span style={{ visibility: 'hidden' }}>{finalDigits}</span>
              <span ref={digitsRef} style={{ position: 'absolute', right: 0, top: 0 }}>
                {finalDigits}
              </span>
            </span>
            {resolvedSuffix ? (
              <span
                className="lui-peak-suffix"
                style={{ fontSize: minPx(46, 24), marginLeft: px(3) }}
              >
                {resolvedSuffix}
              </span>
            ) : null}
            {trend !== 'none' ? (
              <svg
                ref={arrowRef}
                viewBox="0 0 10 10"
                aria-hidden="true"
                style={{
                  marginLeft: px(8),
                  width: minPx(15, 11),
                  height: minPx(15, 11),
                  alignSelf: 'center',
                  opacity: 0,
                  rotate: trend === 'down' ? '90deg' : undefined,
                }}
              >
                <path
                  d="M1.2 8.8 L8.6 1.4 M2.8 1.2 L8.8 1.2 L8.8 7.2"
                  fill="none"
                  stroke={trendColor}
                  strokeWidth={1.6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            ) : null}
          </div>
          <div className="lui-peak-caption" style={{ fontSize: minPx(15, 11.5) }}>
            {resolvedCaption}
          </div>
        </div>
      </div>
    </div>
  );
}

export default PeakMasteryChart;
