import * as React from 'react';
import './livingUiPrimitives.css';

export type ArtPreset = 'aurora' | 'ember' | 'dusk' | 'glacier' | 'verdant';

export type ArtRecipe = {
  style: 'marble' | 'streak';
  colors: string[];
  scale?: number;
  warp?: number;
  angle?: number;
  gloss?: number;
  veins?: number;
};

export type FolderArt = ArtPreset | ArtRecipe | 'none';

export type FolderFile = {
  id?: string;
  name: string;
  /** Optional Japanese subtitle line shown on the fanned dossier sheet. */
  jp?: string;
  /** Short metadata badge (e.g. "5/5" or "N5"). */
  meta?: string;
  /** Optional completion indicator dot. */
  status?: 'done' | 'active' | 'new';
  /** Procedural artwork preset/recipe for a visual sheet. */
  art?: ArtPreset | ArtRecipe;
  /** External/local image URL for a visual sheet. */
  image?: string;
  /** Optional link target when open. */
  href?: string;
};

export type FolderMenuItem = {
  label: string;
  onSelect?: () => void;
  danger?: boolean;
};

export type GlassFolderCardProps = {
  label?: string;
  /** Small uppercase tag above the folder title (e.g. "FOUNDATION"). */
  kicker?: string;
  /** Second line under the title. Defaults to item count. */
  meta?: string;
  /** Compact status pill on the upper-right of the front glass. */
  badge?: React.ReactNode;
  /** Optional 0 to 100 completion hairline along the bottom of the front glass. */
  progress?: number;
  /** Accent highlight color for active rim, kicker, and progress hairline. */
  accentColor?: string;
  /** Highlights the dossier as the active selection. */
  active?: boolean;
  /** Default is smoked dark obsidian glass ("dark"). */
  tone?: 'dark' | 'light';
  /** When true (default), adapts to Kurogane [data-theme="light"] automatically. */
  adaptTheme?: boolean;
  /** Back panel procedural artwork preset, custom recipe, or "none". */
  art?: FolderArt;
  /** Seed for the procedural domain-warped canvas art. */
  seed?: number;
  /** Optional custom image for the back panel instead of procedural art. */
  image?: string;
  /** Sheets tucked inside the folder pocket. */
  files?: FolderFile[];
  /** Action corner button: "none" (default for dossiers), "add", or "more". */
  action?: 'add' | 'more' | 'none';
  onAdd?: (files: FolderFile[]) => FolderFile | void;
  onFilesChange?: (files: FolderFile[]) => void;
  menu?: FolderMenuItem[];
  labelPlacement?: 'bottom-left' | 'top-left' | 'top-right';
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Fires when a fanned sheet is clicked while open. */
  onFileSelect?: (file: FolderFile, index: number) => void;
  /** Fires when the front glass panel is clicked (alongside toggling open state). */
  onPrimaryClick?: () => void;
  /** Explicit width in px. Omit to auto-fit the parent container width cleanly. */
  width?: number;
  /** Max width in px when auto-fitting parent container. Default 340. */
  maxWidth?: number;
  /** Compact density mode with tighter headroom for multi-folder shelves. */
  compact?: boolean;
  /** Optional per-folder multiplier for upward hover/open lift (defaults to --lj-folder-lift: 1.25). */
  liftScale?: number;
  appear?: boolean;
  appearDelay?: number;
  className?: string;
  style?: React.CSSProperties;
  'data-testid'?: string;
};

export const ART_PRESETS: Record<ArtPreset, ArtRecipe> = {
  aurora: {
    style: 'streak',
    colors: ['#060608', '#151519', '#2b2d36', '#52525b', '#7dd3fc', '#c4b5fd', '#e4e4e7'],
    scale: 0.72,
    warp: 1.55,
    angle: -0.62,
    gloss: 0.28,
    veins: 0.14,
  },
  ember: {
    style: 'marble',
    colors: ['#050506', '#141214', '#2a2220', '#4a1d17', '#b83227', '#ef6c35', '#f5b971'],
    scale: 0.62,
    warp: 3.2,
    angle: -0.5,
    gloss: 0.52,
    veins: 0.58,
  },
  dusk: {
    style: 'marble',
    colors: ['#060508', '#1c1524', '#3d2c52', '#261b26', '#7c3aed', '#c084fc', '#f5d0fe'],
    scale: 0.75,
    warp: 3.6,
    angle: 0.8,
    gloss: 0.48,
    veins: 0.5,
  },
  glacier: {
    style: 'streak',
    colors: ['#050507', '#131418', '#27272e', '#52525b', '#a1a1aa', '#e4e4e7'],
    scale: 0.7,
    warp: 1.6,
    angle: 0.35,
    gloss: 0.32,
    veins: 0.1,
  },
  verdant: {
    style: 'marble',
    colors: ['#050706', '#102119', '#1e4231', '#141815', '#10b981', '#6ee7b7', '#d1fae5'],
    scale: 0.7,
    warp: 3.4,
    angle: 2.1,
    gloss: 0.48,
    veins: 0.5,
  },
};

export function hexToRgb(hex: string): [number, number, number] {
  let h = hex.trim().replace(/^#/, '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = /^[0-9a-f]{6}$/i.test(h) ? parseInt(h, 16) : 0x808080;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function makeFbm(seed: number): (x: number, y: number, octaves: number) => number {
  const r = rng(seed);
  const perm = new Uint8Array(512);
  const grad = new Float32Array(512);
  const p: number[] = [];
  for (let i = 0; i < 256; i++) p.push(i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    const t = p[i];
    p[i] = p[j];
    p[j] = t;
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  for (let i = 0; i < 256; i++) {
    const a = r() * Math.PI * 2;
    grad[i * 2] = Math.cos(a);
    grad[i * 2 + 1] = Math.sin(a);
  }
  const noise = (x: number, y: number): number => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const X = xi & 255;
    const Y = yi & 255;
    const h00 = perm[X + perm[Y]] * 2;
    const h10 = perm[X + 1 + perm[Y]] * 2;
    const h01 = perm[X + perm[Y + 1]] * 2;
    const h11 = perm[X + 1 + perm[Y + 1]] * 2;
    const d00 = grad[h00] * xf + grad[h00 + 1] * yf;
    const d10 = grad[h10] * (xf - 1) + grad[h10 + 1] * yf;
    const d01 = grad[h01] * xf + grad[h01 + 1] * (yf - 1);
    const d11 = grad[h11] * (xf - 1) + grad[h11 + 1] * (yf - 1);
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
    const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    return d00 + u * (d10 - d00) + v * (d01 - d00 + u * (d11 - d01 - d10 + d00));
  };
  return (x, y, octaves) => {
    let sum = 0;
    let amp = 0.5;
    for (let i = 0; i < octaves; i++) {
      sum += amp * noise(x, y);
      const nx = 1.6 * x + 1.2 * y + 7.1;
      y = -1.2 * x + 1.6 * y + 3.3;
      x = nx;
      amp *= 0.5;
    }
    return sum;
  };
}

export type ArtJob = {
  width: number;
  height: number;
  pixels: Uint8ClampedArray;
  step: (rows: number) => boolean;
};

export function createArtJob(width: number, height: number, recipe: ArtRecipe, seed: number): ArtJob {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const colors = recipe.colors.length >= 2 ? recipe.colors : ['#111111', '#eeeeee'];
  const stops = colors.map((c, i) => ({ t: i / (colors.length - 1), c: hexToRgb(c) }));
  const scale = recipe.scale ?? 0.7;
  const warp = recipe.warp ?? 3;
  const gloss = recipe.gloss ?? 0.4;
  const veins = recipe.veins ?? 0;
  const streak = recipe.style === 'streak';
  const fbm = makeFbm(seed * 977 + 13);
  const r = rng(seed + 1);
  const ox = r() * 50;
  const oy = r() * 50;
  const angle = (recipe.angle ?? 0) + (r() - 0.5) * 0.5;
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const m = Math.min(w, h);
  const gw = Math.ceil(w / 2) + 3;
  const gh = Math.ceil(h / 2) + 3;
  const G = new Float32Array(gw * gh);
  const GQ = new Float32Array(gw * gh);
  const F = new Float32Array(w * h);
  const Q = new Float32Array(w * h);
  const pixels = new Uint8ClampedArray(w * h * 4);
  let row = 0;

  const field = (gy: number) => {
    for (let gx = 0; gx < gw; gx++) {
      const u = ((gx - 1) * 2 - w / 2) / m;
      const v = ((gy - 1) * 2 - h / 2) / m;
      let px = (u * ca - v * sa) * scale;
      let py = (u * sa + v * ca) * scale;
      if (streak) {
        px *= 0.14;
        py *= 2.2;
      }
      px += ox;
      py += oy;
      const qx = fbm(px, py, 3);
      const qy = fbm(px + 5.2, py + 1.3, 3);
      const rx = fbm(px + warp * qx + 1.7, py + warp * qy + 9.2, 3);
      const ry = fbm(px + warp * qx + 8.3, py + warp * qy + 2.8, 3);
      G[gy * gw + gx] = fbm(px + warp * rx, py + warp * ry, 4);
      GQ[gy * gw + gx] = Math.sqrt(qx * qx + qy * qy);
    }
  };

  const upsample = () => {
    const cr = (a: number, b: number, c: number, d: number) => (-a + 9 * b + 9 * c - d) / 16;
    const T = new Float32Array(w * gh);
    for (let gy = 0; gy < gh; gy++) {
      const rOff = gy * gw;
      for (let x = 0; x < w; x++) {
        const c = (x >> 1) + 1;
        T[gy * w + x] =
          x & 1 ? cr(G[rOff + c - 1], G[rOff + c], G[rOff + c + 1], G[rOff + c + 2]) : G[rOff + c];
      }
    }
    for (let y = 0; y < h; y++) {
      const c = (y >> 1) + 1;
      for (let x = 0; x < w; x++) {
        F[y * w + x] =
          y & 1
            ? cr(T[(c - 1) * w + x], T[c * w + x], T[(c + 1) * w + x], T[(c + 2) * w + x])
            : T[c * w + x];
        const gx = (x >> 1) + 1;
        const q0 = GQ[c * gw + gx];
        const qx = x & 1 ? (q0 + GQ[c * gw + gx + 1]) / 2 : q0;
        const q1 =
          y & 1
            ? x & 1
              ? (GQ[(c + 1) * gw + gx] + GQ[(c + 1) * gw + gx + 1]) / 2
              : GQ[(c + 1) * gw + gx]
            : qx;
        Q[y * w + x] = (qx + q1) / 2;
      }
    }
  };

  const colorize = () => {
    const sample: number[] = [];
    const stride = Math.max(1, Math.floor(F.length / 4096));
    for (let i = 0; i < F.length; i += stride) sample.push(F[i]);
    sample.sort((a, b) => a - b);
    const lo = sample[Math.floor(sample.length * 0.02)] ?? 0;
    const hi = sample[Math.floor(sample.length * 0.98)] ?? 1;
    const k = 1 / (hi - lo || 1);
    const lx = -0.55;
    const ly = -0.65;
    const lz = 0.52;
    const slope = k * m * 0.012;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        let t = (F[i] - lo) * k;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        let j = 1;
        while (j < stops.length - 1 && stops[j].t < t) j++;
        const a = stops[j - 1];
        const b = stops[j];
        let f = (t - a.t) / (b.t - a.t || 1);
        f = f < 0 ? 0 : f > 1 ? 1 : f;
        f = f * f * (3 - 2 * f);
        const gx = (F[x < w - 1 ? i + 1 : i] - F[x > 0 ? i - 1 : i]) * slope;
        const gy = (F[y < h - 1 ? i + w : i] - F[y > 0 ? i - w : i]) * slope;
        const nd = (-gx * lx - gy * ly + lz) / Math.sqrt(gx * gx + gy * gy + 1);
        const spec = Math.pow(nd > 0 ? nd : 0, 24) * gloss * 255;
        const silk = 1 + 0.035 * Math.sin(t * 150 + Q[i] * 24);
        const vein = veins * Math.max(0, 1 - Math.abs(Q[i] - 0.42) * 14) * 0.6;
        const lit = (0.82 + 0.28 * nd) * silk * (1 - vein);
        pixels[i * 4] = (a.c[0] + (b.c[0] - a.c[0]) * f) * lit + spec;
        pixels[i * 4 + 1] = (a.c[1] + (b.c[1] - a.c[1]) * f) * lit + spec;
        pixels[i * 4 + 2] = (a.c[2] + (b.c[2] - a.c[2]) * f) * lit + spec;
        pixels[i * 4 + 3] = 255;
      }
    }
  };

  const step = (rows: number): boolean => {
    if (row >= gh) return true;
    const end = Math.min(gh, row + Math.max(1, rows));
    while (row < end) field(row++);
    if (row < gh) return false;
    upsample();
    colorize();
    return true;
  };

  return { width: w, height: h, pixels, step };
}

export function fanSlot(index: number, count: number): number {
  return count <= 1 ? 0 : (index / (count - 1)) * 2 - 1;
}

const recipeOf = (art: ArtPreset | ArtRecipe): ArtRecipe =>
  typeof art === 'string' ? ART_PRESETS[art] : art;

type Painted = HTMLCanvasElement;
const artCache = new Map<string, Promise<Painted>>();
const queue: { job: ArtJob; priority: number; done: (c: Painted) => void }[] = [];
let pumping = false;

function pump() {
  if (pumping) return;
  pumping = true;
  const tick = () => {
    const until = performance.now() + 7;
    while (queue.length && performance.now() < until) {
      const head = queue[0];
      if (head.job.step(4)) {
        queue.shift();
        const c = document.createElement('canvas');
        c.width = head.job.width;
        c.height = head.job.height;
        const ctx = c.getContext('2d');
        if (ctx) {
          const img = ctx.createImageData(c.width, c.height);
          img.data.set(head.job.pixels);
          ctx.putImageData(img, 0, 0);
        }
        head.done(c);
      }
    }
    if (queue.length) requestAnimationFrame(tick);
    else pumping = false;
  };
  requestAnimationFrame(tick);
}

function paint(
  recipe: ArtRecipe,
  seed: number,
  w: number,
  h: number,
  priority: number
): Promise<Painted> {
  const key = JSON.stringify([recipe, seed, w, h]);
  let p = artCache.get(key);
  if (!p) {
    p = new Promise<Painted>((done) => {
      let at = queue.length;
      while (at > 1 && queue[at - 1].priority > priority) at--;
      queue.splice(at, 0, { job: createArtJob(w, h, recipe, seed), priority, done });
      pump();
    });
    artCache.set(key, p);
  }
  return p;
}

function ArtCanvas({
  art,
  seed,
  w,
  h,
  density,
  priority,
  className,
}: {
  art: ArtPreset | ArtRecipe;
  seed: number;
  w: number;
  h: number;
  density: number;
  priority: number;
  className?: string;
}) {
  const ref = React.useRef<HTMLCanvasElement | null>(null);
  const [ready, setReady] = React.useState(false);
  const recipe = recipeOf(art);
  const key = JSON.stringify(recipe);
  const pw = Math.max(48, Math.round(w * density));
  const ph = Math.max(48, Math.round(h * density));

  React.useEffect(() => {
    let live = true;
    setReady(false);
    paint(JSON.parse(key) as ArtRecipe, seed, pw, ph, priority).then((src) => {
      const c = ref.current;
      if (!live || !c) return;
      c.width = src.width;
      c.height = src.height;
      c.getContext('2d')?.drawImage(src, 0, 0);
      setReady(true);
    });
    return () => {
      live = false;
    };
  }, [key, seed, pw, ph, priority]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={className}
      data-ready={ready || undefined}
      style={{ width: w, height: h, maxWidth: 'none' }}
    />
  );
}

const W = 340;
const H = 272;
const HEADROOM = 84;
const HEADROOM_COMPACT = 68;
const FRONT_TOP = 74;
const FRONT_H = H - FRONT_TOP;
const SHEET_W = 272;
const SHEET_H = 184;

const BACK_PATH =
  'M0 56A22 22 0 0 1 22 34L146 34C170 34 172 0 198 0L318 0A22 22 0 0 1 340 22L340 250A22 22 0 0 1 318 272L22 272A22 22 0 0 1 0 250Z';
const FRONT_PATH =
  'M0 22A22 22 0 0 1 22 0L118 0C144 0 146 32 172 32L318 32A22 22 0 0 1 340 54L340 ' +
  (FRONT_H - 22) +
  'A22 22 0 0 1 318 ' +
  FRONT_H +
  'L22 ' +
  FRONT_H +
  'A22 22 0 0 1 0 ' +
  (FRONT_H - 22) +
  'Z';

const MAX_VISIBLE = 4;

const DEFAULT_FILES: FolderFile[] = [
  { name: 'Greeting & Name', jp: 'はじめまして', meta: 'Foundation', art: 'aurora' },
  { name: 'Asking Prices', jp: 'いくらですか', meta: 'Daily', art: 'dusk' },
  { name: 'Polite Requests', jp: 'お願いします', meta: 'Core' },
];

export function GlassFolderCard({
  label = 'Living Dossier',
  kicker,
  meta,
  badge,
  progress,
  accentColor,
  active = false,
  tone = 'dark',
  adaptTheme = true,
  art = 'aurora',
  seed = 3,
  image,
  files: filesProp = DEFAULT_FILES,
  action = 'none',
  onAdd,
  onFilesChange,
  menu = [],
  labelPlacement = 'bottom-left',
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  onFileSelect,
  onPrimaryClick,
  width: widthProp,
  maxWidth = 340,
  compact = false,
  liftScale,
  appear = true,
  appearDelay = 0,
  className,
  style,
  'data-testid': dataTestId,
}: GlassFolderCardProps) {
  const uid = React.useId().replace(/:/g, '');
  const outerRef = React.useRef<HTMLDivElement | null>(null);
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const filesRef = React.useRef<HTMLDivElement | null>(null);
  const hitRef = React.useRef<HTMLButtonElement | null>(null);
  const keyRef = React.useRef<HTMLButtonElement | null>(null);
  const menuRef = React.useRef<HTMLDivElement | null>(null);

  const [measuredWidth, setMeasuredWidth] = React.useState<number>(widthProp ?? maxWidth);
  const [files, setFiles] = React.useState<FolderFile[]>(filesProp);
  const ids = React.useRef<number[]>(filesProp.map((_, i) => i));
  const nextId = React.useRef<number>(filesProp.length);
  const [dropped, setDropped] = React.useState<number | null>(null);
  const [bump, setBump] = React.useState(0);

  // Sync sheets only when parent route content actually changes (avoids churn on inline arrays)
  const filesSig = filesProp
    .map(
      (f, i) =>
        `${f.id ?? i}|${f.name}|${f.jp ?? ''}|${f.meta ?? ''}|${f.status ?? ''}|${
          typeof f.art === 'string' ? f.art : ''
        }|${f.image ?? ''}`
    )
    .join(';;');
  const latestFilesProp = React.useRef(filesProp);
  latestFilesProp.current = filesProp;
  const firstFilesSync = React.useRef(true);
  React.useEffect(() => {
    if (firstFilesSync.current) {
      firstFilesSync.current = false;
      return;
    }
    const nextProp = latestFilesProp.current;
    setFiles(nextProp);
    ids.current = nextProp.map((f, i) => (f.id ? hashString(f.id) : i));
    nextId.current = nextProp.length + 1;
  }, [filesSig]);

  // Responsive container-fit measurement when fixed `width` is omitted
  React.useEffect(() => {
    if (widthProp !== undefined) {
      setMeasuredWidth(widthProp);
      return;
    }
    const el = outerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setMeasuredWidth(Math.max(200, Math.min(maxWidth, Math.floor(w))));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [widthProp, maxWidth]);

  const width = widthProp ?? measuredWidth;

  const [openState, setOpenState] = React.useState(defaultOpen);
  const open = openProp ?? openState;
  const setOpen = React.useCallback(
    (next: boolean) => {
      if (openProp === undefined) setOpenState(next);
      onOpenChange?.(next);
    },
    [openProp, onOpenChange]
  );
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [entered, setEntered] = React.useState(!appear);

  const k = width / W;
  const density =
    Math.min(1.4, Math.max(0.85, typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1)) *
    k;

  React.useEffect(() => {
    if (!appear) {
      setEntered(true);
      return;
    }
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setEntered(true);
      return;
    }
    let t = 0;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        t = window.setTimeout(() => setEntered(true), appearDelay);
      },
      { threshold: 0.1 }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      window.clearTimeout(t);
    };
  }, [appear, appearDelay]);

  React.useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    let raf = 0;
    let px = 0;
    let py = 0;
    const write = () => {
      raf = 0;
      el.style.setProperty('--gf-px', px.toFixed(3));
      el.style.setProperty('--gf-py', py.toFixed(3));
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      px = ((e.clientX - r.left) / r.width) * 2 - 1;
      py = ((e.clientY - r.top) / r.height) * 2 - 1;
      if (!raf) raf = requestAnimationFrame(write);
    };
    const leave = () => {
      px = 0;
      py = 0;
      if (!raf) raf = requestAnimationFrame(write);
    };
    el.addEventListener('pointermove', move, { passive: true });
    el.addEventListener('pointerleave', leave);
    return () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
      cancelAnimationFrame(raf);
    };
  }, []);

  React.useEffect(() => {
    filesRef.current?.toggleAttribute('inert', !open);
  }, [open]);

  React.useEffect(() => {
    if (!open && !menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (menuOpen) {
        setMenuOpen(false);
        keyRef.current?.focus();
      } else {
        setOpen(false);
        hitRef.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (menuOpen && !menuRef.current?.contains(t) && !keyRef.current?.contains(t)) {
        setMenuOpen(false);
      }
      if (open && !menuOpen && !rootRef.current?.contains(t)) {
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [open, menuOpen, setOpen]);

  React.useEffect(() => {
    if (menuOpen) menuRef.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus();
  }, [menuOpen]);

  const addFile = () => {
    const made = onAdd?.(files);
    const file: FolderFile = made || { name: 'Route ' + (files.length + 1), meta: 'Ready' };
    const next = [...files, file];
    const id = nextId.current++;
    ids.current = [...ids.current, id];
    setFiles(next);
    setDropped(id);
    setBump((b) => b + 1);
    onFilesChange?.(next);
  };

  const menuItems: FolderMenuItem[] = [
    { label: open ? 'Close dossier' : 'Open dossier', onSelect: () => setOpen(!open) },
    ...menu,
  ];

  const onMenuKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? []);
    const at = items.indexOf(document.activeElement as HTMLElement);
    const go = (i: number) => {
      e.preventDefault();
      items[(i + items.length) % items.length]?.focus();
    };
    if (e.key === 'ArrowDown') go(at + 1);
    else if (e.key === 'ArrowUp') go(at - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(items.length - 1);
    else if (e.key === 'Tab') setMenuOpen(false);
  };

  const start = Math.max(0, files.length - MAX_VISIBLE);
  const visible = files.slice(start);
  const count = files.length;
  const metaLine = meta ?? `${count} ${count === 1 ? 'route' : 'routes'}`;
  const clampedProgress =
    typeof progress === 'number' && Number.isFinite(progress)
      ? Math.max(0, Math.min(100, progress))
      : null;

  const headroom = compact ? HEADROOM_COMPACT : HEADROOM;
  const folderStyle: React.CSSProperties = {
    width,
    height: (H + headroom) * k,
    ...(accentColor ? ({ '--gf-accent': accentColor } as React.CSSProperties) : undefined),
    ...(typeof liftScale === 'number' && Number.isFinite(liftScale)
      ? ({ '--gf-lift-scale': String(liftScale) } as React.CSSProperties)
      : undefined),
    ...style,
  };

  const folderNode = (
    <div
      ref={rootRef}
      className={`lui-scope lui-gf-root${className ? ` ${className}` : ''}`}
      data-tone={tone}
      data-adapt-theme={adaptTheme && tone === 'dark' ? 'true' : undefined}
      data-active={active ? 'true' : undefined}
      data-compact={compact ? 'true' : undefined}
      data-open={open || undefined}
      data-entered={entered || undefined}
      data-place={labelPlacement}
      data-testid={dataTestId}
      style={folderStyle}
    >
      <div
        className="lui-gf-stage"
        style={{ transform: `translateY(${headroom * k}px) scale(${k})` }}
      >
        <div className="lui-gf-tilt">
          <div className="lui-gf-shadow" aria-hidden="true" />

          <div
            className="lui-gf-back"
            style={{ clipPath: `path('${BACK_PATH}')` }}
            aria-hidden="true"
          >
            {image ? (
              <img
                className="lui-gf-art"
                src={image}
                alt=""
                width={W + 24}
                height={H + 24}
                draggable={false}
              />
            ) : art !== 'none' ? (
              <ArtCanvas
                className="lui-gf-art"
                art={art}
                seed={seed}
                w={W + 24}
                h={H + 24}
                density={density}
                priority={0}
              />
            ) : null}
            <div className="lui-gf-back-sheen" />
          </div>
          <svg
            className="lui-gf-rim lui-gf-back-rim"
            viewBox={`0 0 ${W} ${H}`}
            aria-hidden="true"
          >
            <path d={BACK_PATH} />
          </svg>

          <div
            key={bump}
            className={`lui-gf-front${bump ? ' lui-gf-front--bump' : ''}`}
            style={{ clipPath: `path('${FRONT_PATH}')` }}
          >
            <div className="lui-gf-tint" aria-hidden="true" />
            <div className="lui-gf-spec" aria-hidden="true" />
            <svg
              className="lui-gf-rim lui-gf-front-rim"
              viewBox={`0 0 ${W} ${FRONT_H}`}
              aria-hidden="true"
            >
              <defs>
                <linearGradient id={`lui-gf-rim-${uid}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor={accentColor ?? '#ffffff'} stopOpacity="0.92" />
                  <stop offset="0.35" stopColor="#ffffff" stopOpacity="0.32" />
                  <stop offset="1" stopColor="#ffffff" stopOpacity="0.1" />
                </linearGradient>
              </defs>
              <path d={FRONT_PATH} stroke={`url(#lui-gf-rim-${uid})`} />
            </svg>
            <button
              ref={hitRef}
              type="button"
              className="lui-gf-hit"
              aria-expanded={open}
              aria-label={`${open ? 'Close' : 'Open'} ${label}, ${metaLine}`}
              onClick={() => {
                setMenuOpen(false);
                setOpen(!open);
                onPrimaryClick?.();
              }}
            />
            {badge ? <span className="lui-gf-badge">{badge}</span> : null}
            <div className="lui-gf-label">
              {kicker ? <span className="lui-gf-kicker">{kicker}</span> : null}
              <span className="lui-gf-title">{label}</span>
              <span className="lui-gf-meta" key={metaLine}>
                {metaLine}
              </span>
            </div>
            {clampedProgress !== null ? (
              <div className="lui-gf-progress" aria-hidden="true">
                <span
                  className="lui-gf-progress-fill"
                  style={{ width: `${clampedProgress}%` }}
                />
              </div>
            ) : null}
          </div>

          <div
            ref={filesRef}
            className="lui-gf-files"
            role="list"
            aria-label={`${label} routes`}
          >
            {visible.map((file, v) => {
              const id = ids.current[start + v] ?? start + v;
              const slot = fanSlot(v, visible.length);
              const jitter = rng(hashString(file.name) + id);
              const picture = Boolean(file.art || file.image);
              const inner = (
                <>
                  {picture ? (
                    file.image ? (
                      <img
                        className="lui-gf-sheet-art"
                        src={file.image}
                        alt=""
                        width={SHEET_W}
                        height={SHEET_H}
                        draggable={false}
                      />
                    ) : (
                      <ArtCanvas
                        className="lui-gf-sheet-art"
                        art={file.art as ArtPreset | ArtRecipe}
                        seed={hashString(file.name) % 997}
                        w={SHEET_W}
                        h={SHEET_H}
                        density={Math.min(density, 1.15)}
                        priority={1}
                      />
                    )
                  ) : (
                    <span className="lui-gf-lines" aria-hidden="true">
                      <i style={{ width: '84%' }} />
                      <i style={{ width: '92%' }} />
                      <i style={{ width: '62%' }} />
                      <i style={{ width: '78%' }} />
                    </span>
                  )}
                  <span className="lui-gf-sheet-head">
                    <span className="lui-gf-sheet-name">
                      {file.status ? (
                        <span
                          className="lui-gf-sheet-status"
                          data-status={file.status}
                          aria-hidden="true"
                        />
                      ) : null}
                      {file.name}
                    </span>
                    {file.meta ? <span className="lui-gf-sheet-meta">{file.meta}</span> : null}
                  </span>
                  {file.jp ? (
                    <span className="lui-gf-sheet-jp" lang="ja">
                      {file.jp}
                    </span>
                  ) : null}
                </>
              );

              const sheetClass =
                'lui-gf-sheet' +
                (picture ? ' lui-gf-sheet--art' : '') +
                (id === dropped ? ' lui-gf-sheet--drop' : '');

              const sheetStyle = {
                '--gf-slot': slot,
                '--gf-depth': visible.length - 1 - v,
                '--gf-jx': `${((jitter() - 0.5) * 10).toFixed(2)}px`,
                '--gf-jr': `${((jitter() - 0.5) * 3.2).toFixed(2)}deg`,
                zIndex: v + 1,
              } as React.CSSProperties;

              return (
                <div key={`${id}-${v}`} role="listitem" className="lui-gf-sheet-slot">
                  {file.href ? (
                    <a
                      className={sheetClass}
                      style={sheetStyle}
                      href={file.href}
                      onAnimationEnd={id === dropped ? () => setDropped(null) : undefined}
                      onClick={() => onFileSelect?.(file, start + v)}
                    >
                      {inner}
                    </a>
                  ) : (
                    <button
                      type="button"
                      className={sheetClass}
                      style={sheetStyle}
                      onAnimationEnd={id === dropped ? () => setDropped(null) : undefined}
                      onClick={() => onFileSelect?.(file, start + v)}
                    >
                      {inner}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {action !== 'none' ? (
            <button
              ref={keyRef}
              type="button"
              className={`lui-gf-key lui-gf-key--${action}`}
              aria-label={
                action === 'add' ? `Add item to ${label}` : `More options for ${label}`
              }
              aria-haspopup={action === 'more' ? 'menu' : undefined}
              aria-expanded={action === 'more' ? menuOpen : undefined}
              aria-controls={action === 'more' ? `lui-gf-menu-${uid}` : undefined}
              onClick={() => (action === 'add' ? addFile() : setMenuOpen((m) => !m))}
            >
              {action === 'add' ? (
                <svg
                  key={bump}
                  className="lui-gf-glyph lui-gf-glyph--plus"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path d="M12 4.5v15M4.5 12h15" />
                </svg>
              ) : (
                <svg
                  className="lui-gf-glyph lui-gf-glyph--more"
                  viewBox="0 0 30 12"
                  aria-hidden="true"
                >
                  <rect x="1" y="1.5" width="8" height="9" rx="3.4" />
                  <rect x="11" y="1.5" width="8" height="9" rx="3.4" />
                  <rect x="21" y="1.5" width="8" height="9" rx="3.4" />
                </svg>
              )}
            </button>
          ) : null}

          {action === 'more' ? (
            <div
              ref={menuRef}
              id={`lui-gf-menu-${uid}`}
              role="menu"
              aria-label={`${label} options`}
              className="lui-gf-menu"
              data-open={menuOpen || undefined}
              onKeyDown={onMenuKey}
            >
              {menuItems.map((item, i) => (
                <button
                  key={`${item.label}-${i}`}
                  type="button"
                  role="menuitem"
                  tabIndex={menuOpen ? -1 : undefined}
                  disabled={!menuOpen}
                  className={`lui-gf-menu-item${
                    item.danger ? ' lui-gf-menu-item--danger' : ''
                  }`}
                  onClick={() => {
                    setMenuOpen(false);
                    keyRef.current?.focus();
                    item.onSelect?.();
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );

  if (widthProp !== undefined) return folderNode;

  return (
    <div ref={outerRef} className="lui-gf-outer">
      {folderNode}
    </div>
  );
}

export const GlassFolder = GlassFolderCard;
export default GlassFolderCard;
