import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  buildStudyHeatmapRangeModel,
  HOURLY_HEATMAP_PALETTE,
  skylineBarHeight,
  skylineCamera,
  skylineEaseInOutCubic,
  skylineLerp,
  skylineProject,
  skylineRiseAt,
  skylineSmoothstep,
  SKYLINE_ELEV_3D,
  SKYLINE_ELEV_RANGE,
  SKYLINE_YAW_3D,
  SKYLINE_YAW_RANGE,
  type HeatmapTimeRange,
  type SkylineCamera,
} from '../../engine/hourlyHeatmapEngine';
import type { DailyLedgerRollupV2, LedgerEventV2 } from '../../types/lifelongProfile';

export type HeatmapViewMode = '2d' | '3d';

export interface HourlyStudyHeatmapProps {
  ledgerEvents?: readonly LedgerEventV2[];
  dailyRollups?: Record<string, DailyLedgerRollupV2>;
  nowMs?: number;
  view?: HeatmapViewMode;
  onViewChange?: (view: HeatmapViewMode) => void;
  range?: HeatmapTimeRange;
  onRangeChange?: (range: HeatmapTimeRange) => void;
}

type RGB = readonly [number, number, number];

function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '').trim();
  return [
    parseInt(clean.slice(0, 2), 16) || 0,
    parseInt(clean.slice(2, 4), 16) || 0,
    parseInt(clean.slice(4, 6), 16) || 0,
  ] as const;
}

const PALETTE_RGB: readonly RGB[] = HOURLY_HEATMAP_PALETTE.map(hexToRgb);
const ACCENT_HEX = HOURLY_HEATMAP_PALETTE[4];
const LEGEND_NAMES = ['No activity', 'Light', 'Moderate', 'Heavy', 'Heaviest'] as const;

const rgbStr = (r: number, g: number, b: number) =>
  `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;

const pointInQuad = (p: Float32Array, o: number, x: number, y: number): boolean => {
  let sign = 0;
  for (let k = 0; k < 4; k++) {
    const ax = p[o + k * 2];
    const ay = p[o + k * 2 + 1];
    const bx = p[o + ((k + 1) % 4) * 2];
    const by = p[o + ((k + 1) % 4) * 2 + 1];
    const cross = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    if (Math.abs(cross) < 1e-9) continue;
    const s = cross > 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return sign !== 0;
};

const quadPath = (ctx: CanvasRenderingContext2D, p: Float32Array, o: number, r: number) => {
  if (r < 0.3) {
    ctx.moveTo(p[o], p[o + 1]);
    ctx.lineTo(p[o + 2], p[o + 3]);
    ctx.lineTo(p[o + 4], p[o + 5]);
    ctx.lineTo(p[o + 6], p[o + 7]);
    ctx.closePath();
    return;
  }
  ctx.moveTo((p[o + 6] + p[o]) / 2, (p[o + 7] + p[o + 1]) / 2);
  for (let k = 0; k < 4; k++) {
    const b = (k + 1) % 4;
    ctx.arcTo(p[o + k * 2], p[o + k * 2 + 1], p[o + b * 2], p[o + b * 2 + 1], r);
  }
  ctx.closePath();
};

const GridIcon: React.FC = () => (
  <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
    <rect x="1.5" y="1.5" width="5.5" height="5.5" rx="1" fill="currentColor" />
    <rect x="9" y="1.5" width="5.5" height="5.5" rx="1" fill="currentColor" />
    <rect x="1.5" y="9" width="5.5" height="5.5" rx="1" fill="currentColor" />
    <rect x="9" y="9" width="5.5" height="5.5" rx="1" fill="currentColor" />
  </svg>
);

const CubeIcon: React.FC = () => (
  <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
    <path
      d="M8 1.2 14.2 4.6v6.8L8 14.8 1.8 11.4V4.6Z"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <path
      d="M1.8 4.6 8 8l6.2-3.4M8 8v6.8"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
  </svg>
);

const CornerStat: React.FC<{
  label: string;
  value: string;
  unit: string;
  sub: string;
  align: 'start' | 'end';
  size: number;
}> = ({ label, value, unit, sub, align, size }) => (
  <div
    className="grid grid-cols-[auto_auto] items-end gap-x-2"
    style={{ justifyContent: align }}
  >
    {align === 'end' ? (
      <>
        <div className="text-right text-[11.5px] leading-tight text-[#8d99ae]">{label}</div>
        <div />
      </>
    ) : (
      <div className="col-span-2 text-[11.5px] leading-tight text-[#8d99ae]">{label}</div>
    )}
    <div
      className="text-right font-semibold tabular-nums leading-[0.95] tracking-[-0.025em]"
      style={{
        color: ACCENT_HEX,
        fontSize: size,
        textShadow: '0 0 18px rgba(86, 232, 255, 0.32)',
      }}
    >
      {value}
    </div>
    <div className="pb-[0.12em] leading-tight">
      <div className="text-[13px] text-white/95 font-medium">{unit}</div>
      <div className="whitespace-nowrap text-[11px] text-[#8d99ae]">{sub}</div>
    </div>
  </div>
);

const RANGE_TABS: readonly { id: HeatmapTimeRange; label: string }[] = [
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly' },
];

/**
 * Unified 2D Square-Cell & 3D Isometric Skyline Study Activity Heatmap.
 * Built directly on Contribution Skyline's single-canvas orthographic camera
 * and wave-rise morph engine, ensuring mathematically exact 1:1 squares in 2D
 * and interactive orbitable 3D pillars in 3D across Weekly, Monthly, and Yearly
 * real-ledger ranges while preserving Kurogane's navy-to-luminous-cyan palette.
 */
export const HourlyStudyHeatmap: React.FC<HourlyStudyHeatmapProps> = ({
  ledgerEvents = [],
  dailyRollups,
  nowMs,
  view: viewProp,
  onViewChange,
  range: rangeProp,
  onRangeChange,
}) => {
  const [innerView, setInnerView] = useState<HeatmapViewMode>('2d');
  const [innerRange, setInnerRange] = useState<HeatmapTimeRange>('weekly');
  const view = viewProp ?? innerView;
  const range = rangeProp ?? innerRange;

  const setView = (next: HeatmapViewMode) => {
    if (viewProp === undefined) setInnerView(next);
    onViewChange?.(next);
  };

  const setRange = (next: HeatmapTimeRange) => {
    if (rangeProp === undefined) setInnerRange(next);
    onRangeChange?.(next);
  };

  const model = useMemo(
    () =>
      buildStudyHeatmapRangeModel({
        range,
        ledgerEvents,
        dailyRollups,
        nowMs,
      }),
    [range, ledgerEvents, dailyRollups, nowMs]
  );

  const [stageWidth, setStageWidth] = useState(0);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [legendLevel, setLegendLevel] = useState(-1);
  const [announce, setAnnounce] = useState('');

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<{
    kick: () => void;
    load: () => void;
    tipWidth: (w: number) => void;
  } | null>(null);

  const nf = useMemo(() => new Intl.NumberFormat('en-US'), []);

  const describeCell = (idx: number) => {
    const c = model.cells[idx];
    if (!c) return '';
    const when = c.hourWindowLabel ? `${c.dateLabel}, ${c.hourWindowLabel}` : c.dateLabel;
    if (c.count > 0) {
      const arenas = c.byArena.length
        ? ` (${c.byArena.map((a) => `${a.label} ${a.count}`).join(', ')})`
        : '';
      return `${nf.format(c.count)} ${c.count === 1 ? 'activity' : 'activities'} on ${when}${arenas}`;
    }
    if (c.missingHourlyTimestamps) {
      return `Hourly timestamps unavailable on ${when} (${c.dailyAggregatePrompts ?? 0} daily prompts logged)`;
    }
    return `No study activity on ${when}`;
  };

  const cfgRef = useRef({
    model,
    target: view === '3d' ? 1 : 0,
    legendLevel,
    setActiveIdx,
    setStageWidth,
    setAnnounce,
    describeCell,
  });
  cfgRef.current = {
    model,
    target: view === '3d' ? 1 : 0,
    legendLevel,
    setActiveIdx,
    setStageWidth,
    setAnnounce,
    describeCell,
  };

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    const tip = tipRef.current;
    if (!stage || !canvas || !tip) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduceMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reduced = reduceMq.matches;

    let t = cfgRef.current.target;
    let target = cfgRef.current.target;
    let yaw = 0;
    let elev = 0;
    let yawGoal = 0;
    let elevGoal = 0;

    let W = 0;
    let H2 = 186;
    let H3 = 320;
    let Hmax = 320;
    let lastH = -1;
    let dpr = 1;
    let gutter = 42;

    let n = 0;
    let cols = 24;
    let rows = 7;
    let colArr = new Float32Array(0);
    let rowArr = new Float32Array(0);
    let lvArr = new Uint8Array(0);
    let hgtArr = new Float32Array(0);
    let zArr = new Float32Array(0);
    let hoverArr = new Float32Array(0);
    let dimArr = new Float32Array(0);
    let polys = new Float32Array(0);
    let faces = new Uint8Array(0);
    let order: number[] = [];

    let hovered = -1;
    let pinned = -1;
    let active = -1;
    let tipW = 0;
    let raf = 0;
    let last = 0;

    const DURATION_MS = 1050;
    const FONT = '500 10.5px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

    const load = () => {
      const m = cfgRef.current.model;
      n = m.cells.length;
      cols = Math.max(1, m.cols);
      rows = Math.max(1, m.rows);
      colArr = new Float32Array(n);
      rowArr = new Float32Array(n);
      lvArr = new Uint8Array(n);
      hgtArr = new Float32Array(n);
      zArr = new Float32Array(n);
      hoverArr = new Float32Array(n);
      dimArr = new Float32Array(n);
      polys = new Float32Array(n * 24);
      faces = new Uint8Array(n);
      order = Array.from({ length: n }, (_, i) => i);

      const heightScale = m.range === 'monthly' ? 0.72 : m.range === 'weekly' ? 0.88 : 1.05;
      for (let i = 0; i < n; i++) {
        const c = m.cells[i];
        colArr[i] = c.col;
        rowArr[i] = c.row;
        lvArr[i] = c.level;
        hgtArr[i] = skylineBarHeight(c.count, m.maxCount, heightScale);
      }
      hovered = -1;
      pinned = -1;
      if (active !== -1) {
        active = -1;
        cfgRef.current.setActiveIdx(-1);
      }
    };

    const extent = (cam: SkylineCamera, e: number, full: boolean) => {
      const w = skylineLerp(0.76, 0.88, e);
      const off = (1 - w) / 2;
      let minx = Infinity;
      let maxx = -Infinity;
      let miny = Infinity;
      let maxy = -Infinity;
      const add = (x: number, y: number, z: number) => {
        const p = skylineProject(cam, x, y, z);
        if (p[0] < minx) minx = p[0];
        if (p[0] > maxx) maxx = p[0];
        if (p[1] < miny) miny = p[1];
        if (p[1] > maxy) maxy = p[1];
      };
      for (let i = 0; i < n; i++) {
        const x0 = colArr[i] + off;
        const y0 = rowArr[i] + off;
        const z = full ? hgtArr[i] * e : zArr[i];
        add(x0, y0, z);
        add(x0 + w, y0, z);
        add(x0, y0 + w, z);
        add(x0 + w, y0 + w, 0);
        add(x0, y0 + w, 0);
        add(x0 + w, y0, 0);
      }
      add(0, rows + 1.35 * e, 0);
      add(cols, rows + 1.35 * e, 0);
      return { minx, maxx, miny, maxy };
    };

    const relayout = () => {
      const w = Math.round(stage.clientWidth);
      if (!w || !n) return;
      const m = cfgRef.current.model;
      W = w;
      gutter =
        m.range === 'weekly'
          ? W < 420
            ? 56
            : 72
          : m.range === 'monthly'
            ? W < 420
              ? 36
              : 46
            : W < 420
              ? 0
              : 28;
      dpr = Math.min(2, window.devicePixelRatio || 1);

      // Shared responsive 2D viewport height identical across Weekly, Monthly, and Yearly
      // so switching ranges never shifts the Arena grid below.
      H2 = W >= 520 ? 186 : 168;

      const b3 = extent(skylineCamera(1), 1, true);
      const bw3 = Math.max(1e-6, b3.maxx - b3.minx);
      const bh3 = Math.max(1e-6, b3.maxy - b3.miny);
      const natural3 = (bh3 / bw3) * (W - 44) + 44;
      const min3 = W >= 640 ? 290 : 230;
      const max3 = m.range === 'monthly' ? 350 : 410;
      H3 = Math.max(min3, Math.min(max3, Math.max(natural3, min3)));

      Hmax = Math.ceil(Math.max(H2, H3));
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(Hmax * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${Hmax}px`;
      lastH = -1;
      cfgRef.current.setStageWidth(W);
      draw();
    };

    const draw = () => {
      if (!W || !n) return;
      const m = cfgRef.current.model;
      const e = skylineEaseInOutCubic(t);
      const cam = skylineCamera(e, yaw, elev);
      const Hc = skylineLerp(H2, H3, e);
      if (Math.abs(Hc - lastH) > 0.25) {
        stage.style.height = `${Hc.toFixed(1)}px`;
        lastH = Hc;
      }

      for (let i = 0; i < n; i++) {
        zArr[i] = skylineRiseAt(t, colArr[i], cols, rowArr[i], rows) * hgtArr[i];
      }

      const b = extent(cam, e, false);
      const pad = skylineLerp(4, 22, e);
      const left = pad + gutter * (1 - e);
      const top = pad + 18 * (1 - e);
      // Reserve right-side summary panel in 2D Monthly view and bottom summary strip in 2D Yearly view
      const monthlyRightReserve =
        m.range === 'monthly' && W >= 440 ? Math.min(276, Math.round(W * 0.48)) * (1 - e) : 0;
      const yearlyBottomReserve = m.range === 'yearly' && W >= 380 ? 64 * (1 - e) : 0;
      const aw = Math.max(10, W - left - pad - monthlyRightReserve);
      const ah = Math.max(10, Hc - top - pad - yearlyBottomReserve);
      const bw = Math.max(1e-6, b.maxx - b.minx);
      const bh = Math.max(1e-6, b.maxy - b.miny);
      const sRaw = Math.min(aw / bw, ah / bh);
      // Maximize usable width/height in 2D while keeping Monthly cells crisp and proportionate
      const s = e < 0.01 && m.range === 'monthly' ? Math.min(sRaw, 31) : sRaw;
      const ox = left + (aw - bw * s) / 2 - b.minx * s;
      const oy = top + (ah - bh * s) / 2 - b.miny * s;
      const { cs, sn, se, ce } = cam;
      const px = (x: number, y: number) => ox + (x * cs - y * sn) * s;
      const py = (x: number, y: number, z: number) => oy + ((x * sn + y * cs) * se - z * ce) * s;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, Hmax);

      const a2 = 1 - skylineSmoothstep(0, 0.38, e);

      // Painter's depth sort (back-to-front)
      order.sort(
        (a, c) =>
          (colArr[a] + 0.5) * sn +
          (rowArr[a] + 0.5) * cs -
          ((colArr[c] + 0.5) * sn + (rowArr[c] + 0.5) * cs)
      );

      const w = skylineLerp(0.76, 0.88, e);
      const off = (1 - w) / 2;
      const radius = skylineLerp(0.2, 0.035, e) * s;
      const lift = 0.65 * e;
      const emptyRgb = PALETTE_RGB[0];

      for (let k = 0; k < n; k++) {
        const i = order[k];
        const x0 = colArr[i] + off;
        const y0 = rowArr[i] + off;
        const x1 = x0 + w;
        const y1 = y0 + w;
        const z = zArr[i] + hoverArr[i] * lift;
        const o = i * 24;

        // Top face (exact 1:1 square at e=0!)
        polys[o] = px(x0, y0);
        polys[o + 1] = py(x0, y0, z);
        polys[o + 2] = px(x1, y0);
        polys[o + 3] = py(x1, y0, z);
        polys[o + 4] = px(x1, y1);
        polys[o + 5] = py(x1, y1, z);
        polys[o + 6] = px(x0, y1);
        polys[o + 7] = py(x0, y1, z);

        // +y face (left side in 3D)
        polys[o + 8] = px(x0, y1);
        polys[o + 9] = py(x0, y1, 0);
        polys[o + 10] = px(x1, y1);
        polys[o + 11] = py(x1, y1, 0);
        polys[o + 12] = polys[o + 4];
        polys[o + 13] = polys[o + 5];
        polys[o + 14] = polys[o + 6];
        polys[o + 15] = polys[o + 7];

        // +x face (right side in 3D)
        polys[o + 16] = px(x1, y0);
        polys[o + 17] = py(x1, y0, 0);
        polys[o + 18] = polys[o + 10];
        polys[o + 19] = polys[o + 11];
        polys[o + 20] = polys[o + 4];
        polys[o + 21] = polys[o + 5];
        polys[o + 22] = polys[o + 2];
        polys[o + 23] = polys[o + 3];

        const tall = z * ce * s;
        let f = 0;
        if (tall > 0.35 && w * cs * s > 0.35) f |= 1;
        if (tall > 0.35 && w * sn * s > 0.35) f |= 2;
        faces[i] = f;

        const lvl = lvArr[i];
        const baseRgb = PALETTE_RGB[lvl] ?? emptyRgb;
        let r = baseRgb[0];
        let g = baseRgb[1];
        let bl = baseRgb[2];

        const dimVal = dimArr[i];
        if (dimVal > 0.002) {
          r += (emptyRgb[0] - r) * 0.78 * dimVal;
          g += (emptyRgb[1] - g) * 0.78 * dimVal;
          bl += (emptyRgb[2] - bl) * 0.78 * dimVal;
        }
        const hv = hoverArr[i];
        if (hv > 0.002) {
          const boost = 0.24 * hv;
          r += (255 - r) * boost;
          g += (255 - g) * boost;
          bl += (255 - bl) * boost;
        }

        if (f & 1) {
          ctx.beginPath();
          quadPath(ctx, polys, o + 8, 0);
          ctx.fillStyle = rgbStr(r * 0.82, g * 0.82, bl * 0.82);
          ctx.fill();
        }
        if (f & 2) {
          ctx.beginPath();
          quadPath(ctx, polys, o + 16, 0);
          ctx.fillStyle = rgbStr(r * 0.64, g * 0.64, bl * 0.64);
          ctx.fill();
        }

        ctx.beginPath();
        quadPath(ctx, polys, o, radius);
        ctx.fillStyle = rgbStr(r, g, bl);
        if (lvl >= 3 && dimVal < 0.3) {
          ctx.save();
          ctx.shadowColor = lvl === 4 ? 'rgba(86, 232, 255, 0.48)' : 'rgba(41, 164, 247, 0.35)';
          ctx.shadowBlur = lvl === 4 ? 7 : 4;
          ctx.fill();
          ctx.restore();
        } else {
          ctx.fill();
        }

        if (a2 > 0.05) {
          ctx.strokeStyle = `rgba(255, 255, 255, ${(0.065 * a2).toFixed(3)})`;
          ctx.lineWidth = 0.75;
          ctx.stroke();

          // Render crisp day-of-month numerals inside spacious Monthly 7-column calendar cells
          if (m.range === 'monthly' && s >= 20 && m.cells[i]?.dayOfMonth !== undefined) {
            const cx = (polys[o] + polys[o + 4]) * 0.5;
            const cy = (polys[o + 1] + polys[o + 5]) * 0.5;
            ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle =
              lvl >= 3
                ? `rgba(5, 8, 16, ${(0.92 * a2).toFixed(3)})`
                : `rgba(186, 200, 224, ${(0.55 * a2).toFixed(3)})`;
            ctx.fillText(String(m.cells[i].dayOfMonth), cx, cy + 0.5);
          }
        }
        if (hv > 0.02) {
          ctx.strokeStyle = `rgba(255, 255, 255, ${(0.92 * hv).toFixed(3)})`;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }

      // Labels: crisp top & left in 2D, sweeping along front edge in 3D
      const a3 = skylineSmoothstep(0.6, 1, e);
      if (a2 > 0.005) {
        ctx.font = FONT;
        ctx.fillStyle = `rgba(140, 152, 174, ${a2.toFixed(3)})`;
        ctx.textAlign = m.range === 'monthly' ? 'center' : 'left';
        ctx.textBaseline = 'bottom';
        let edge = -Infinity;
        for (const cl of m.colLabels) {
          const x =
            m.range === 'monthly'
              ? px(cl.col + 0.5, -0.2)
              : px(cl.col + off, -0.2);
          const tw = ctx.measureText(cl.label).width;
          const leftBound = m.range === 'monthly' ? x - tw / 2 : x;
          if (leftBound < edge || leftBound + tw > W - 2) continue;
          ctx.fillText(cl.label, x, py(cl.col + off, -0.2, 0) - 3);
          edge = leftBound + tw + (m.range === 'yearly' ? 4 : 6);
        }
        if (gutter > 0) {
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          for (const rl of m.rowLabels) {
            ctx.font = FONT;
            ctx.fillStyle = `rgba(140, 152, 174, ${a2.toFixed(3)})`;
            const rx = px(0, rl.row + 0.5) - 9;
            const ry = py(0, rl.row + 0.5, 0);
            ctx.fillText(rl.label, rx, ry);
            if (rl.missingHourlyTimestamps) {
              const tw = ctx.measureText(rl.label).width;
              ctx.beginPath();
              ctx.arc(rx - tw - 5.5, ry, 2.2, 0, Math.PI * 2);
              ctx.fillStyle = `rgba(251, 191, 36, ${(0.88 * a2).toFixed(3)})`;
              ctx.fill();
            }
          }
        }
      }
      if (a3 > 0.005) {
        ctx.font = FONT;
        ctx.fillStyle = `rgba(148, 163, 184, ${a3.toFixed(3)})`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        let edge = -Infinity;
        for (const cl of m.colLabels) {
          const x = px(cl.col + 0.4, rows + 0.35);
          const tw = ctx.measureText(cl.label).width;
          if (x < edge || x + tw > W - 2) continue;
          ctx.fillText(cl.label, x, py(cl.col + 0.4, rows + 0.35, 0) + 3);
          edge = x + tw + 10;
        }
      }

      // Floating tooltip anchored cleanly to the active square or 3D pillar top
      if (active >= 0 && active < n) {
        const i = active;
        const z = zArr[i] + hoverArr[i] * lift;
        const tx = px(colArr[i] + 0.5, rowArr[i] + 0.5);
        const ty = Math.min(
          py(colArr[i] + off, rowArr[i] + off, z),
          py(colArr[i] + off + w, rowArr[i] + off, z),
          py(colArr[i] + off, rowArr[i] + off + w, z)
        );
        const half = tipW / 2;
        const cx = Math.min(W - half - 4, Math.max(half + 4, tx));
        const clampedTop = Math.max(36, ty - 8);
        tip.style.transform = `translate(${(cx - half).toFixed(1)}px, ${clampedTop.toFixed(1)}px) translateY(-100%)`;
        tip.style.setProperty('--arrow', `${(tx - cx + half).toFixed(1)}px`);
      }
    };

    const tick = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      let moving = false;

      if (t !== target) {
        const step = reduced ? 1 : (dt * 1000) / DURATION_MS;
        t = target > t ? Math.min(target, t + step) : Math.max(target, t - step);
        moving = true;
      }

      const ko = reduced ? 1 : 1 - Math.exp(-dt * 12);
      yaw += (yawGoal - yaw) * ko;
      elev += (elevGoal - elev) * ko;
      if (Math.abs(yawGoal - yaw) > 1e-4 || Math.abs(elevGoal - elev) > 1e-4) {
        moving = true;
      } else {
        yaw = yawGoal;
        elev = elevGoal;
      }

      const kh = reduced ? 1 : 1 - Math.exp(-dt * 16);
      const kd = reduced ? 1 : 1 - Math.exp(-dt * 10);
      const leg = cfgRef.current.legendLevel;
      for (let i = 0; i < n; i++) {
        const hg = i === active ? 1 : 0;
        const dg = leg >= 0 && lvArr[i] !== leg ? 1 : 0;
        const h = hoverArr[i];
        const d = dimArr[i];
        if (h !== hg) {
          hoverArr[i] = Math.abs(hg - h) < 0.003 ? hg : h + (hg - h) * kh;
          moving = true;
        }
        if (d !== dg) {
          dimArr[i] = Math.abs(dg - d) < 0.003 ? dg : d + (dg - d) * kd;
          moving = true;
        }
      }

      draw();
      if (moving) raf = requestAnimationFrame(tick);
    };

    const kick = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };

    const refreshActive = () => {
      const next = hovered >= 0 ? hovered : pinned;
      if (next === active) return;
      active = next;
      cfgRef.current.setActiveIdx(next);
      kick();
    };

    const hit = (x: number, y: number): number => {
      for (let k = n - 1; k >= 0; k--) {
        const i = order[k];
        const o = i * 24;
        if (pointInQuad(polys, o, x, y)) return i;
        if (faces[i] & 1 && pointInQuad(polys, o + 8, x, y)) return i;
        if (faces[i] & 2 && pointInQuad(polys, o + 16, x, y)) return i;
      }
      return -1;
    };

    const localPt = (ev: PointerEvent | MouseEvent) => {
      const r = canvas.getBoundingClientRect();
      return [ev.clientX - r.left, ev.clientY - r.top] as const;
    };

    let drag: {
      id: number;
      x: number;
      y: number;
      yaw: number;
      elev: number;
      moved: boolean;
      orbit: boolean;
      mouse: boolean;
    } | null = null;

    const onDown = (ev: PointerEvent) => {
      if (ev.button !== 0) return;
      const can = target === 1;
      drag = {
        id: ev.pointerId,
        x: ev.clientX,
        y: ev.clientY,
        yaw: yawGoal,
        elev: elevGoal,
        moved: false,
        orbit: can,
        mouse: ev.pointerType === 'mouse',
      };
      if (can) {
        try {
          canvas.setPointerCapture(ev.pointerId);
        } catch {
          // Pointer capture is optional
        }
      }
    };

    const onMove = (ev: PointerEvent) => {
      if (drag && drag.orbit && ev.pointerId === drag.id) {
        const dx = ev.clientX - drag.x;
        const dy = ev.clientY - drag.y;
        if (drag.moved || Math.hypot(dx, dy) > 4) {
          drag.moved = true;
          yawGoal = Math.min(
            SKYLINE_YAW_RANGE[1] - SKYLINE_YAW_3D,
            Math.max(SKYLINE_YAW_RANGE[0] - SKYLINE_YAW_3D, drag.yaw + dx * 0.006)
          );
          if (drag.mouse) {
            elevGoal = Math.min(
              SKYLINE_ELEV_RANGE[1] - SKYLINE_ELEV_3D,
              Math.max(SKYLINE_ELEV_RANGE[0] - SKYLINE_ELEV_3D, drag.elev + dy * 0.004)
            );
          }
          canvas.style.cursor = 'grabbing';
          hovered = -1;
          refreshActive();
          kick();
          return;
        }
      }
      if (ev.pointerType !== 'mouse') return;
      const [x, y] = localPt(ev);
      const i = hit(x, y);
      if (i !== hovered) {
        hovered = i;
        refreshActive();
      }
      canvas.style.cursor = target === 1 ? 'grab' : i >= 0 ? 'pointer' : 'default';
    };

    const onUp = (ev: PointerEvent) => {
      if (!drag || ev.pointerId !== drag.id) return;
      const wasMoved = drag.moved;
      drag = null;
      if (canvas.hasPointerCapture(ev.pointerId)) {
        canvas.releasePointerCapture(ev.pointerId);
      }
      canvas.style.cursor = target === 1 ? 'grab' : 'default';
      if (wasMoved) return;
      const [x, y] = localPt(ev);
      const i = hit(x, y);
      pinned = i === pinned ? -1 : i;
      if (ev.pointerType !== 'mouse') hovered = -1;
      refreshActive();
      if (i >= 0) {
        cfgRef.current.setAnnounce(cfgRef.current.describeCell(i));
      }
    };

    const onCancel = () => {
      drag = null;
    };

    const onLeave = () => {
      if (drag) return;
      hovered = -1;
      refreshActive();
    };

    const onDblClick = () => {
      yawGoal = 0;
      elevGoal = 0;
      kick();
    };

    const onKeyDown = (ev: KeyboardEvent) => {
      const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'Escape'];
      if (!keys.includes(ev.key) || !n) return;
      ev.preventDefault();
      if (ev.key === 'Escape') {
        pinned = -1;
        hovered = -1;
        refreshActive();
        return;
      }
      const m = cfgRef.current.model;
      let i = pinned >= 0 ? pinned : active >= 0 ? active : n - 1;
      if (pinned >= 0 || active >= 0) {
        const cur = m.cells[i];
        let nextCol = cur.col;
        let nextRow = cur.row;
        if (ev.key === 'ArrowLeft') nextCol = Math.max(0, nextCol - 1);
        if (ev.key === 'ArrowRight') nextCol = Math.min(cols - 1, nextCol + 1);
        if (ev.key === 'ArrowUp') nextRow = Math.max(0, nextRow - 1);
        if (ev.key === 'ArrowDown') nextRow = Math.min(rows - 1, nextRow + 1);
        if (ev.key === 'Home') {
          i = 0;
        } else if (ev.key === 'End') {
          i = n - 1;
        } else {
          const found = m.cells.findIndex((c) => c.col === nextCol && c.row === nextRow);
          if (found >= 0) i = found;
        }
      }
      i = Math.max(0, Math.min(n - 1, i));
      pinned = i;
      hovered = -1;
      refreshActive();
      cfgRef.current.setAnnounce(cfgRef.current.describeCell(i));
    };

    const onBlur = () => {
      pinned = -1;
      refreshActive();
    };

    const syncTarget = () => {
      const goal = cfgRef.current.target;
      if (goal !== target) {
        target = goal;
        if (goal === 0) {
          yawGoal = 0;
          elevGoal = 0;
        }
        canvas.style.cursor = target === 1 ? 'grab' : 'default';
        kick();
      }
    };

    load();
    relayout();

    const ro = new ResizeObserver(() => {
      if (Math.round(stage.clientWidth) !== W) relayout();
    });
    ro.observe(stage);

    const onReduce = () => {
      reduced = reduceMq.matches;
      kick();
    };
    reduceMq.addEventListener('change', onReduce);

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onCancel);
    canvas.addEventListener('pointerleave', onLeave);
    canvas.addEventListener('dblclick', onDblClick);
    canvas.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('blur', onBlur);

    engineRef.current = {
      kick: () => {
        syncTarget();
        kick();
      },
      load: () => {
        load();
        relayout();
        kick();
      },
      tipWidth: (w: number) => {
        tipW = w;
        draw();
      },
    };

    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      reduceMq.removeEventListener('change', onReduce);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onCancel);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('dblclick', onDblClick);
      canvas.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('blur', onBlur);
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.kick();
  }, [view, legendLevel]);

  useEffect(() => {
    engineRef.current?.load();
  }, [model]);

  useLayoutEffect(() => {
    const tip = tipRef.current;
    if (tip && activeIdx >= 0) {
      engineRef.current?.tipWidth(tip.offsetWidth);
    }
  }, [activeIdx, model]);

  const is3d = view === '3d';
  const show3dCorners = is3d && stageWidth >= 520;
  const bigStatSize = Math.round(Math.max(26, Math.min(46, stageWidth * 0.048)));
  const activeCell = activeIdx >= 0 ? model.cells[activeIdx] ?? null : null;
  const { stats } = model;

  return (
    <div
      data-testid="hub-hourly-heatmap"
      data-heatmap-view={view}
      data-heatmap-range={range}
      className="flex flex-col justify-between gap-2 min-w-0"
    >
      {/* Top Controls Row: Title + Range Switcher (Weekly / Monthly / Yearly) + 2D/3D Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-baseline gap-2 min-w-0">
          <h2 className="text-[14.5px] sm:text-[15.5px] font-semibold text-white tracking-[-0.015em] leading-none">
            Daily Study Pulse
          </h2>
          <span className="h-3.5 w-px bg-white/15 shrink-0" aria-hidden="true" />
          <span className="text-[11.5px] text-[#8d99ae] leading-none tabular-nums">
            <strong className="text-[#e2e8f0] font-semibold">{nf.format(stats.total)}</strong>{' '}
            {stats.total === 1 ? 'activity' : 'activities'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Weekly / Monthly / Yearly Range Switcher */}
          <div
            role="group"
            aria-label="Heatmap time range"
            className="inline-flex items-center rounded-[9px] bg-[#070910] border border-white/[0.1] p-0.5"
          >
            {RANGE_TABS.map((tab) => {
              const selected = range === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`heatmap-range-${tab.id}`}
                  aria-pressed={selected}
                  onClick={() => setRange(tab.id)}
                  className={`px-2.5 py-1 rounded-[7px] text-[11px] font-medium transition-all cursor-pointer ${
                    selected
                      ? 'bg-[#1964b8]/35 text-[#7dd3fc] border border-[#29a4f7]/45 shadow-[0_0_10px_-3px_rgba(41,164,247,0.55)]'
                      : 'text-[#8d99ae] hover:text-white border border-transparent'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* 2D Square Grid <-> 3D Isometric Skyline Toggle */}
          <div
            role="group"
            aria-label="Heatmap projection view"
            className="relative inline-flex items-center rounded-[9px] bg-[#070910] border border-white/[0.12] p-0.5"
          >
            <span
              aria-hidden="true"
              className="absolute top-0.5 bottom-0.5 left-0.5 w-7 rounded-[7px] bg-white transition-transform duration-300 motion-reduce:transition-none"
              style={{
                transform: is3d ? 'translateX(100%)' : 'translateX(0)',
              }}
            />
            <button
              type="button"
              data-testid="heatmap-view-2d"
              aria-pressed={!is3d}
              aria-label="2D square heatmap"
              title="2D square heatmap"
              onClick={() => setView('2d')}
              className={`relative z-10 grid h-[24px] w-7 place-items-center rounded-[7px] transition-colors cursor-pointer ${
                !is3d ? 'text-[#05070c]' : 'text-[#8d99ae] hover:text-white'
              }`}
            >
              <GridIcon />
            </button>
            <button
              type="button"
              data-testid="heatmap-view-3d"
              aria-pressed={is3d}
              aria-label="3D Skyline view"
              title="3D Skyline view"
              onClick={() => setView('3d')}
              className={`relative z-10 grid h-[24px] w-7 place-items-center rounded-[7px] transition-colors cursor-pointer ${
                is3d ? 'text-[#05070c]' : 'text-[#8d99ae] hover:text-white'
              }`}
            >
              <CubeIcon />
            </button>
          </div>
        </div>
      </div>

      {/* Unified 2D Square / 3D Skyline Interactive Canvas Stage */}
      <div className="relative rounded-[12px] bg-[#06080f]/85 border border-white/[0.07] px-2.5 pt-2 pb-1.5">
        <div
          ref={stageRef}
          data-testid="heatmap-canvas-stage"
          className="relative w-full overflow-hidden rounded-[8px]"
          style={{ height: 186 }}
        >
          <canvas
            ref={canvasRef}
            data-testid="heatmap-skyline-canvas"
            tabIndex={0}
            role="img"
            aria-label={`${stats.total} activities in ${range} ${is3d ? '3D skyline' : '2D square heatmap'}. Use arrow keys to inspect individual cells.`}
            className="absolute top-0 left-0 block outline-none focus-visible:ring-1 focus-visible:ring-[#56e8ff]/80 rounded-[6px]"
            style={{ touchAction: is3d ? 'pan-y' : 'auto' }}
          />

          {/* Monthly 2D Summary Stats Grid (neatly aligned beside the 7-column calendar) */}
          {!is3d && range === 'monthly' && stageWidth >= 440 && (
            <div
              data-testid="heatmap-monthly-stats"
              className="pointer-events-none absolute top-2 right-1.5 bottom-2 flex flex-col justify-center pl-3.5 border-l border-white/[0.08]"
              style={{ width: Math.min(268, Math.round(stageWidth * 0.46)) }}
            >
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-[9px] bg-white/[0.03] border border-white/[0.07] px-2.5 py-2">
                  <div className="text-[9.5px] font-mono uppercase tracking-wider text-[#7c889e]">
                    {stats.totalLabel}
                  </div>
                  <div className="mt-0.5 text-base font-bold tabular-nums text-[#56e8ff] leading-tight">
                    {nf.format(stats.total)}
                  </div>
                  <div className="text-[10px] text-[#8d99ae] truncate">{stats.rangeText}</div>
                </div>
                <div className="rounded-[9px] bg-white/[0.03] border border-white/[0.07] px-2.5 py-2">
                  <div className="text-[9.5px] font-mono uppercase tracking-wider text-[#7c889e]">
                    {stats.busiestLabel}
                  </div>
                  <div className="mt-0.5 text-base font-bold tabular-nums text-white leading-tight">
                    {nf.format(stats.busiestCount)}
                  </div>
                  <div className="text-[10px] text-[#8d99ae] truncate">{stats.busiestSub}</div>
                </div>
                <div className="rounded-[9px] bg-white/[0.03] border border-white/[0.07] px-2.5 py-2">
                  <div className="text-[9.5px] font-mono uppercase tracking-wider text-[#7c889e]">
                    Active days
                  </div>
                  <div className="mt-0.5 text-sm font-bold tabular-nums text-[#bae6fd] leading-tight">
                    {stats.activeCells} <span className="text-[10.5px] font-normal text-[#8d99ae]">/ 30</span>
                  </div>
                </div>
                <div className="rounded-[9px] bg-white/[0.03] border border-white/[0.07] px-2.5 py-2">
                  <div className="text-[9.5px] font-mono uppercase tracking-wider text-[#7c889e]">
                    Streak
                  </div>
                  <div className="mt-0.5 text-sm font-bold tabular-nums text-[#7dd3fc] leading-tight">
                    {stats.currentStreak.days}d{' '}
                    <span className="text-[10px] font-normal text-[#8d99ae]">
                      (best {stats.longestStreak.days}d)
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Yearly 2D Compact Summary Strip (aligned below the 53-week grid inside the shared stage height) */}
          {!is3d && range === 'yearly' && stageWidth >= 380 && (
            <div
              data-testid="heatmap-yearly-stats"
              className="pointer-events-none absolute left-1 right-1 bottom-1 grid grid-cols-4 gap-2 pt-2 border-t border-white/[0.06]"
            >
              <div className="min-w-0">
                <div className="text-[9.5px] font-mono uppercase tracking-wider text-[#7c889e]">
                  {stats.totalLabel}
                </div>
                <div className="text-sm font-bold tabular-nums text-[#56e8ff] leading-tight">
                  {nf.format(stats.total)}{' '}
                  <span className="text-[10px] font-normal text-[#94a3b8]">
                    {stats.total === 1 ? 'act' : 'acts'}
                  </span>
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[9.5px] font-mono uppercase tracking-wider text-[#7c889e]">
                  {stats.busiestLabel}
                </div>
                <div className="text-sm font-bold tabular-nums text-white leading-tight truncate">
                  {nf.format(stats.busiestCount)}{' '}
                  <span className="text-[10px] font-normal text-[#94a3b8]">({stats.busiestSub})</span>
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[9.5px] font-mono uppercase tracking-wider text-[#7c889e]">
                  Longest streak
                </div>
                <div className="text-sm font-bold tabular-nums text-[#bae6fd] leading-tight">
                  {stats.longestStreak.days} {stats.longestStreak.days === 1 ? 'day' : 'days'}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[9.5px] font-mono uppercase tracking-wider text-[#7c889e]">
                  Current streak
                </div>
                <div className="text-sm font-bold tabular-nums text-[#7dd3fc] leading-tight">
                  {stats.currentStreak.days} {stats.currentStreak.days === 1 ? 'day' : 'days'}
                </div>
              </div>
            </div>
          )}

          {/* 3D Skyline Corner Stats Overlay (faithful to Contribution Skyline 3D reference in cyan!) */}
          {show3dCorners && (
            <>
              <div
                aria-hidden={!is3d}
                className="pointer-events-none absolute top-2 right-2.5 flex flex-col items-end gap-4 transition-opacity duration-500"
                style={{ opacity: is3d ? 1 : 0 }}
              >
                <CornerStat
                  label={stats.totalLabel}
                  value={nf.format(stats.total)}
                  unit={stats.total === 1 ? 'activity' : 'activities'}
                  sub={stats.rangeText}
                  align="end"
                  size={bigStatSize}
                />
                <CornerStat
                  label={stats.busiestLabel}
                  value={nf.format(stats.busiestCount)}
                  unit={stats.busiestCount === 1 ? 'activity' : 'activities'}
                  sub={stats.busiestSub}
                  align="end"
                  size={bigStatSize}
                />
              </div>

              <div
                aria-hidden={!is3d}
                className="pointer-events-none absolute bottom-2 left-2.5 flex flex-col items-start gap-4 transition-opacity duration-500"
                style={{ opacity: is3d ? 1 : 0 }}
              >
                <CornerStat
                  label="Longest streak"
                  value={nf.format(stats.longestStreak.days)}
                  unit={stats.longestStreak.days === 1 ? 'day' : 'days'}
                  sub={stats.longestStreak.rangeLabel}
                  align="start"
                  size={bigStatSize}
                />
                <CornerStat
                  label="Current streak"
                  value={nf.format(stats.currentStreak.days)}
                  unit={stats.currentStreak.days === 1 ? 'day' : 'days'}
                  sub={stats.currentStreak.rangeLabel}
                  align="start"
                  size={bigStatSize}
                />
              </div>
            </>
          )}
        </div>

        {/* Floating Interactive Tooltip */}
        <div
          ref={tipRef}
          role="tooltip"
          aria-hidden={!activeCell}
          className="pointer-events-none absolute top-2 left-2.5 z-20 whitespace-nowrap rounded-[7px] bg-[#0e1422]/96 border border-[#29a4f7]/45 px-2.5 py-1.5 text-[11px] leading-tight text-white shadow-[0_8px_24px_rgba(0,0,0,0.7)] transition-opacity duration-120"
          style={{ opacity: activeCell ? 1 : 0 }}
        >
          {activeCell ? (
            <div className="flex items-center gap-1.5">
              <strong className="text-[#56e8ff] font-semibold tabular-nums">
                {activeCell.count > 0
                  ? `${nf.format(activeCell.count)} ${activeCell.count === 1 ? 'activity' : 'activities'}`
                  : activeCell.missingHourlyTimestamps
                    ? 'No hourly timestamps'
                    : 'No activity'}
              </strong>
              <span className="text-white/30">·</span>
              <span className="text-[#cbd5e1]">
                {activeCell.isToday ? 'Today' : activeCell.dateLabel}
                {activeCell.hourLabel ? ` ${activeCell.hourLabel}` : ''}
              </span>
            </div>
          ) : (
            '\u00a0'
          )}
          <span
            aria-hidden="true"
            className="absolute top-full h-0 w-0"
            style={{
              left: 'var(--arrow, 50%)',
              marginLeft: -5,
              borderLeft: '5px solid transparent',
              borderRight: '5px solid transparent',
              borderTop: '5px solid rgba(41, 164, 247, 0.55)',
            }}
          />
        </div>

        {/* Bottom Inspection Readout + Interactive Less -> More Square Legend */}
        <div
          data-testid="heatmap-inspection-readout"
          aria-live="polite"
          className="mt-1.5 pt-1.5 border-t border-white/[0.05] flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-[#8d99ae]"
        >
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            {activeCell ? (
              <>
                <span className="font-semibold text-white">
                  {activeCell.isToday ? `Today (${activeCell.dateLabel})` : activeCell.dateLabel}
                </span>
                {activeCell.hourWindowLabel && (
                  <>
                    <span className="text-white/25">·</span>
                    <span className="font-mono text-[#bae6fd]">{activeCell.hourWindowLabel}</span>
                  </>
                )}
                <span className="text-white/25">·</span>
                {activeCell.count > 0 ? (
                  <span className="text-[#56e8ff] font-medium tabular-nums">
                    {activeCell.count} {activeCell.count === 1 ? 'activity' : 'activities'}
                    {activeCell.expEarned > 0 ? ` (+${activeCell.expEarned} EXP)` : ''}
                  </span>
                ) : activeCell.missingHourlyTimestamps ? (
                  <span className="text-amber-300/90">
                    Hourly timestamps unavailable ({activeCell.dailyAggregatePrompts ?? 0} daily prompts logged)
                  </span>
                ) : (
                  <span className="text-[#6f7b91]">No activity recorded</span>
                )}
                {activeCell.byArena.slice(0, 2).map((a) => (
                  <span
                    key={a.arenaId}
                    className="px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/[0.08] font-mono text-[10px] text-[#cbd5e1] tabular-nums"
                  >
                    {a.label} · {a.count}
                  </span>
                ))}
              </>
            ) : is3d ? (
              <span>Drag to orbit · double-click to reset · hover any pillar</span>
            ) : model.hasAnyMissingHourlyData && stats.total === 0 ? (
              <span className="text-amber-300/85">
                Daily totals exist on amber-marked days without hourly timestamps.
              </span>
            ) : (
              <span>
                {stats.rangeText} · Hover or arrow-key any square to inspect
              </span>
            )}
          </div>

          <div
            className="flex items-center gap-1.5 select-none shrink-0"
            aria-label="Activity intensity legend"
            onMouseLeave={() => setLegendLevel(-1)}
          >
            <span className="text-[10.5px]">Less</span>
            <div className="flex items-center gap-1">
              {HOURLY_HEATMAP_PALETTE.map((hex, lvl) => {
                const isolated = legendLevel >= 0 && legendLevel !== lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    aria-label={`Highlight ${LEGEND_NAMES[lvl].toLowerCase()} level`}
                    aria-pressed={legendLevel === lvl}
                    title={LEGEND_NAMES[lvl]}
                    onMouseEnter={() => setLegendLevel(lvl)}
                    onFocus={() => setLegendLevel(lvl)}
                    onBlur={() => setLegendLevel(-1)}
                    onClick={() => setLegendLevel((prev) => (prev === lvl ? -1 : lvl))}
                    className="w-[10px] h-[10px] rounded-[2px] transition-all cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-[#56e8ff]"
                    style={{
                      backgroundColor: hex,
                      opacity: isolated ? 0.25 : 1,
                      boxShadow: lvl >= 3 ? `0 0 6px ${hex}66` : 'inset 0 0 0 0.5px rgba(255,255,255,0.12)',
                    }}
                  />
                );
              })}
            </div>
            <span className="text-[10.5px]">More</span>
          </div>
        </div>
      </div>

      <p aria-live="polite" className="sr-only">
        {announce}
      </p>
    </div>
  );
};
