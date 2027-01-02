import React, { useEffect, useRef, useState } from 'react';
import {
  boostSaturation,
  buildPerTierStudioGrid,
  CONDENSED_ESSENCE_ORDER,
  CONDENSED_ESSENCES,
  type EssenceId,
  type EssenceTierMap,
  EVOLUTION_TIERS,
  type EvolutionTier,
  getActiveEssences,
  getMaxTier,
  hexToRgb,
  hslToRgb,
  mixRgb,
  type PrototypeCardTuning,
  resolveDominantStackColors,
  type RGB,
  rgbToHex,
} from '../../engine/auraEssencePrototype';
import type { Aura3ReadinessState } from '../../types/aura3';
import {
  buildAuraMeshTintOverrides,
  type AuraTierKey,
  createDefaultAetherShaderParams,
  createDefaultKintsugiShaderParams,
  createDefaultMercuryFontParams,
  DEFAULT_MERCURY_SHADER_PARAMS,
  getDefaultKintsugiPaths,
  type GlobalAuraConfig,
  type MercuryFontParams,
  resolveAuraCompositePlan,
  useGlobalAuraConfig,
} from '../../engine/globalAuraConfigStore';
import { hexToNormalizedRgb } from '../../engine/solarisFlareStore';
import { AetherCrystalCanvas } from './AetherCrystalCanvas';
import { KintsugiGoldCanvas } from './KintsugiGoldCanvas';
import { CANVAS_PAD as WEBGL_CANVAS_PAD, MercuryReflectivePlateCanvas } from './MercuryReflectivePlateCanvas';
import { SingularityBlackHoleCanvas } from './SingularityBlackHoleCanvas';
import { SolarFlareRimCanvas } from './SolarFlareRimCanvas';
import { type WarpCard } from './WarpCarousel';
import './aura3CardStyles.css';

// =============================================================================
// B-SPLINE MESH RASTERIZER + 3D WARP CONVERTER
// =============================================================================

function bspline(t: number, out: number[]) {
  const it = 1 - t;
  out[0] = (it * it * it) / 6;
  out[1] = (3 * t * t * t - 6 * t * t + 4) / 6;
  out[2] = (-3 * t * t * t + 3 * t * t + 3 * t + 1) / 6;
  out[3] = (t * t * t) / 6;
}

function paintBSplineMeshToCtx(ctx: CanvasRenderingContext2D, w: number, h: number, grid: RGB[]) {
  const img = ctx.createImageData(w, h);
  const d = img.data;
  const wx = new Float32Array(w * 4);
  const ix = new Int32Array(w * 4);
  const tmp = [0, 0, 0, 0];
  for (let x = 0; x < w; x++) {
    const u = ((x + 0.5) / w) * 5;
    const i = Math.floor(u);
    bspline(u - i, tmp);
    for (let k = 0; k < 4; k++) {
      wx[x * 4 + k] = tmp[k];
      ix[x * 4 + k] = Math.min(5, Math.max(0, i - 1 + k));
    }
  }
  const row = new Float32Array(6 * 3);
  let seed = 987651;
  for (let y = 0; y < h; y++) {
    const v = ((y + 0.5) / h) * 6;
    const j = Math.floor(v);
    bspline(v - j, tmp);
    row.fill(0);
    for (let k = 0; k < 4; k++) {
      const jj = Math.min(6, Math.max(0, j - 1 + k));
      const wy = tmp[k];
      for (let i = 0; i < 6; i++) {
        const c = grid[jj * 6 + i];
        row[i * 3] += c[0] * wy;
        row[i * 3 + 1] += c[1] * wy;
        row[i * 3 + 2] += c[2] * wy;
      }
    }
    for (let x = 0; x < w; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let k = 0; k < 4; k++) {
        const wgt = wx[x * 4 + k];
        const i3 = ix[x * 4 + k] * 3;
        r += row[i3] * wgt;
        g += row[i3 + 1] * wgt;
        b += row[i3 + 2] * wgt;
      }
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      const grain = (seed / 0x7fffffff - 0.5) * 1.7;
      const o = (y * w + x) * 4;
      d[o] = r + grain;
      d[o + 1] = g + grain;
      d[o + 2] = b + grain;
      d[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

/** Converts a per-aura tier map into a WarpCarousel card (supports all 14 Auras including hibiki). */
export function buildPerTierWarpCard(params: {
  char: string;
  meaning?: string;
  reading?: string;
  tiers: EssenceTierMap;
  previewTier?: EvolutionTier;
  tuning: PrototypeCardTuning;
}): WarpCard {
  const { char, meaning = '', reading = '', tiers, previewTier, tuning } = params;
  const scaled: Record<EssenceId, number> = {} as Record<EssenceId, number>;
  const activeIds = getActiveEssences(tiers);

  for (const id of CONDENSED_ESSENCE_ORDER) {
    const val = tiers[id] ?? 0;
    if (previewTier !== undefined) {
      if (previewTier === 0) scaled[id] = 0;
      else if (activeIds.length > 0) scaled[id] = val > 0 ? Math.min(previewTier, val) : 0;
      else scaled[id] = id === 'redshift' ? previewTier : 0;
    } else {
      scaled[id] = val;
    }
  }

  const maxLvl = Math.max(0, ...Object.values(scaled)) as EvolutionTier;
  const grid = buildPerTierStudioGrid({
    tierLevels: scaled,
    vibrancy: tuning.vibrancy,
    blendSpread: tuning.blendSpread,
    phase: maxLvl * 0.8,
  });
  const mesh = grid.map(rgbToHex);

  const effectiveMap = {} as EssenceTierMap;
  for (const id of CONDENSED_ESSENCE_ORDER) {
    effectiveMap[id] = Math.round(scaled[id] ?? 0) as EvolutionTier;
  }
  const cols = resolveDominantStackColors(effectiveMap);
  const accentRgb = hexToRgb(cols.primaryHex);
  const secRgb = hexToRgb(cols.secondaryHex);

  const isUnknown = maxLvl === 0;
  const neonLevels = [0, 0.16, 0.44, 0.86, 1.24, 1.62];
  const neonIntensity = isUnknown ? 0 : neonLevels[maxLvl] * tuning.neonGlow;

  const contourAlpha = isUnknown
    ? 0.28 * tuning.contourOpacity
    : Math.max(0.08, (0.28 + maxLvl * 0.11) * tuning.contourOpacity);
  const contourColor = isUnknown
    ? `rgba(255, 255, 255, ${contourAlpha.toFixed(3)})`
    : `rgba(${accentRgb[0]}, ${accentRgb[1]}, ${accentRgb[2]}, ${Math.min(0.88, contourAlpha).toFixed(3)})`;

  const tierMeta = EVOLUTION_TIERS[maxLvl];

  return {
    title: tuning.minimalCard ? '' : `Tier ${maxLvl} · ${tierMeta.name}\n${meaning}`,
    value: char,
    unit: tuning.minimalCard ? undefined : effectiveMap.celestial >= 4 ? '極' : undefined,
    footer: tuning.minimalCard ? undefined : reading || tierMeta.jpName,
    mesh,
    numeral: isUnknown
      ? ['#ffffff', '#d4d4d8']
      : [
          rgbToHex(mixRgb([255, 255, 255], secRgb, 0.35)),
          rgbToHex(boostSaturation(accentRgb, 1.12)),
        ],
    accent: cols.primaryHex,
    glow: isUnknown ? '#181822' : cols.glowHex,
    detail: 'none',
    hollowValue: isUnknown,
    hollowStrokeWidth: tuning.hollowStroke,
    neonIntensity,
    contourColor,
  };
}

// =============================================================================
// REAL-TIME 3D-TILT & PHYSICAL-MATERIAL AURA 3.0 CARD RENDERER
// 14 Distinct Artifact Material Pipelines across 5 Evolution Stages (T0..T5):
//   RANK I   · Starlight (Cobalt Constellation) · Sakura (Layered Petals) · Aurora (Filaments + Dial)
//   RANK II  · Solaris (Plasma Corona Arcs) · Redshift (Anamorphic Lens) · Tsukiyomi (Lunar Enamel)
//              Hibiki (Cymatic Nodal Rings + Live Aqua-Gold Waveform)
//   RANK III · Mercury (Liquid Chrome + Engraved Specular) · Eclipse (Obsidian Kintsugi Gold Repair)
//              Sumi (Washi Paper + Brush Wash + Vermilion Hanko)
//   RANK IV  · Quasar (Prism Facets + RGB Split + Beams) · Singularity (Void + Tilted Accretion Vortex)
//              Aether (WebGL2 Crystalline Depth Refraction & Dispersion)
//   RANK V   · Celestial (Luxury Black Stock + Diffraction Foil + Prismatic Bezel + Crest)
// =============================================================================

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

export type AuraCardDetailLevel = 'badge' | 'compact' | 'gallery' | 'inspect';

export interface AuraEvolutionCardProps {
  char: string;
  meaning?: string;
  reading?: string;
  tiers: EssenceTierMap;
  tuning: PrototypeCardTuning;
  upgradeBurstKey?: number;
  width?: number;
  height?: number;
  compact?: boolean;
  readinessState?: Aura3ReadinessState;
  detailLevel?: AuraCardDetailLevel;
  audioActive?: boolean;
  /** Suppresses the global saved VGPU flare rim (used inside studio draft previews). */
  suppressSolarisRim?: boolean;
  /** Optional draft global Aura config preview (used inside the Aura & Flare Studio). */
  overrideGlobalAuraConfig?: GlobalAuraConfig;
  /** Bypasses the global WebGL2 context pool cap for Singularity black hole previews. */
  bypassBhPoolLimit?: boolean;
  /** Bypasses the global WebGL2 context pool cap for Mercury reflective plate previews. */
  bypassMercuryPoolLimit?: boolean;
  /** Bypasses the global WebGL2 context pool cap for Aether crystalline refraction previews. */
  bypassAetherPoolLimit?: boolean;
  /** Bypasses the global WebGL2 context pool cap for Eclipse Kintsugi reflective gold previews. */
  bypassKintsugiPoolLimit?: boolean;
  /** Bypasses the global WebGL2 context pool cap for Solaris VGPU flare rim previews. */
  bypassSolarisPoolLimit?: boolean;
  /** Optional external pointer ref (used by StudioPreviewCard when wrapping with pointerEvents: none). */
  externalPointerRef?: React.MutableRefObject<{ x: number; y: number; active: boolean }>;
  onClick?: () => void;
}

const KANJI_STACK =
  '"Shippori Mincho", "Noto Serif JP", "Yu Mincho", "Hiragino Mincho ProN", "Noto Sans JP", serif';
const UI_STACK =
  '"JetBrains Mono", "Inter", "SF Pro Display", -apple-system, BlinkMacSystemFont, sans-serif';

function copyTierLevels(t: EssenceTierMap): Record<EssenceId, number> {
  const out = {} as Record<EssenceId, number>;
  for (const id of CONDENSED_ESSENCE_ORDER) out[id] = t[id] ?? 0;
  return out;
}

function deterministicRand(seed: number): () => number {
  let s = Math.max(1, Math.floor(seed * 1000) % 2147483647);
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// -----------------------------------------------------------------------------
// CACHED PROCEDURAL MATERIAL TEXTURES (created once across the entire app)
// -----------------------------------------------------------------------------

let obsidianGrainCanvas: HTMLCanvasElement | null = null;
function getObsidianGrainCanvas(): HTMLCanvasElement {
  if (obsidianGrainCanvas) return obsidianGrainCanvas;
  const c = document.createElement('canvas');
  c.width = 180;
  c.height = 220;
  const cx = c.getContext('2d')!;
  const rand = deterministicRand(91.2);
  // Ultra-fine dark mineral micro-grain etching
  for (let i = 0; i < 1600; i++) {
    const gx = rand() * 180;
    const gy = rand() * 220;
    const bright = rand() > 0.5;
    const alpha = 0.018 + rand() * 0.036;
    cx.fillStyle = bright ? `rgba(255,255,255,${alpha.toFixed(3)})` : `rgba(0,0,0,${(alpha * 1.4).toFixed(3)})`;
    cx.fillRect(gx, gy, rand() > 0.8 ? 1.5 : 1, 1);
  }
  // Subtle diagonal etched stone hairlines
  cx.strokeStyle = 'rgba(255,255,255,0.025)';
  cx.lineWidth = 0.6;
  for (let d = -220; d < 400; d += 18) {
    cx.beginPath();
    cx.moveTo(d, 0);
    cx.lineTo(d - 120, 220);
    cx.stroke();
  }
  obsidianGrainCanvas = c;
  return c;
}

let washiPaperCanvas: HTMLCanvasElement | null = null;
function getWashiPaperCanvas(): HTMLCanvasElement {
  if (washiPaperCanvas) return washiPaperCanvas;
  const w = 220;
  const h = 280;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const cx = c.getContext('2d')!;
  const rand = deterministicRand(551.8);

  // Subtle tooth speckling
  for (let i = 0; i < 1400; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const a = 0.02 + rand() * 0.05;
    cx.fillStyle = rand() > 0.45 ? `rgba(245,239,230,${a.toFixed(3)})` : `rgba(10,8,8,${(a * 1.8).toFixed(3)})`;
    cx.fillRect(x, y, 1 + rand() * 1.2, 1);
  }
  // Fine organic mulberry fibers
  for (let i = 0; i < 120; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 8 + rand() * 24;
    const ang = rand() * Math.PI * 2;
    const curve = (rand() - 0.5) * 6;
    cx.strokeStyle = `rgba(245,239,230,${(0.03 + rand() * 0.065).toFixed(3)})`;
    cx.lineWidth = 0.5 + rand() * 0.5;
    cx.beginPath();
    cx.moveTo(x, y);
    cx.quadraticCurveTo(
      x + Math.cos(ang) * len * 0.5 + curve,
      y + Math.sin(ang) * len * 0.5 - curve,
      x + Math.cos(ang) * len,
      y + Math.sin(ang) * len
    );
    cx.stroke();
  }
  washiPaperCanvas = c;
  return c;
}

let celestialHoloCanvas: HTMLCanvasElement | null = null;
function getCelestialHoloTextureCanvas(): HTMLCanvasElement {
  if (celestialHoloCanvas) return celestialHoloCanvas;
  const w = 256;
  const h = 320;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const cx = c.getContext('2d')!;

  // Fine diagonal diffraction grating ribs
  cx.save();
  cx.strokeStyle = 'rgba(255,255,255,0.18)';
  cx.lineWidth = 0.9;
  for (let d = -h; d < w + h; d += 4.5) {
    cx.beginPath();
    cx.moveTo(d, 0);
    cx.lineTo(d - h * 0.72, h);
    cx.stroke();
  }
  cx.restore();

  // Concentric engraved guilloche topographic ridges
  cx.save();
  const ox = w * 0.5;
  const oy = h * 0.51;
  for (let r = 14; r < 230; r += 5) {
    cx.strokeStyle = r % 10 < 5 ? 'rgba(255,255,255,0.19)' : 'rgba(0,0,0,0.18)';
    cx.lineWidth = 1.0;
    cx.beginPath();
    for (let step = 0; step <= 64; step++) {
      const ang = (step / 64) * Math.PI * 2;
      const ripple = Math.sin(ang * 6 + r * 0.065) * 4.2 + Math.cos(ang * 3 - r * 0.048) * 2.8;
      const px = ox + Math.cos(ang) * (r + ripple);
      const py = oy + Math.sin(ang) * (r * 1.15 + ripple);
      if (step === 0) cx.moveTo(px, py);
      else cx.lineTo(px, py);
    }
    cx.closePath();
    cx.stroke();
  }
  cx.restore();

  // Embedded micro-diffraction diamond dust
  const rand = deterministicRand(482.71);
  for (let i = 0; i < 360; i++) {
    const gx = rand() * w;
    const gy = rand() * h;
    const gs = 0.6 + rand() * 1.25;
    const ga = 0.14 + rand() * 0.4;
    cx.fillStyle = `rgba(255,255,255,${ga.toFixed(3)})`;
    cx.fillRect(gx, gy, gs, gs);
  }

  celestialHoloCanvas = c;
  return c;
}

/** Crisp 4-point holographic starburst glint */
function drawHoloStarGlint(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  alpha: number
) {
  if (alpha <= 0.02 || radius <= 0.5) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = Math.min(1, alpha);

  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 1.45);
  halo.addColorStop(0, '#ffffff');
  halo.addColorStop(0.32, color);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -radius);
  ctx.quadraticCurveTo(radius * 0.12, -radius * 0.12, radius, 0);
  ctx.quadraticCurveTo(radius * 0.12, radius * 0.12, 0, radius);
  ctx.quadraticCurveTo(-radius * 0.12, radius * 0.12, -radius, 0);
  ctx.quadraticCurveTo(-radius * 0.12, -radius * 0.12, 0, -radius);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Authentic notched 5-point-inspired translucent sakura petal silhouette */
function drawSakuraPetal(
  ctx: CanvasRenderingContext2D,
  size: number,
  fill: string,
  stroke?: string
) {
  ctx.beginPath();
  ctx.moveTo(0, size * 0.85);
  ctx.bezierCurveTo(-size * 0.95, size * 0.25, -size * 0.85, -size * 0.85, -size * 0.18, -size * 0.92);
  ctx.lineTo(0, -size * 0.62);
  ctx.lineTo(size * 0.18, -size * 0.92);
  ctx.bezierCurveTo(size * 0.85, -size * 0.85, size * 0.95, size * 0.25, 0, size * 0.85);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 0.6;
    ctx.stroke();
  }
}

/** Corner etched registration brackets for luxury artifact framing (T4/T5, non-generic!) */
function drawCornerEtchBrackets(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  inset: number,
  len: number,
  color: string,
  lineWidth: number
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'square';
  // Top-left
  ctx.beginPath();
  ctx.moveTo(inset, inset + len);
  ctx.lineTo(inset, inset);
  ctx.lineTo(inset + len, inset);
  // Top-right
  ctx.moveTo(w - inset - len, inset);
  ctx.lineTo(w - inset, inset);
  ctx.lineTo(w - inset, inset + len);
  // Bottom-right
  ctx.moveTo(w - inset, h - inset - len);
  ctx.lineTo(w - inset, h - inset);
  ctx.lineTo(w - inset - len, h - inset);
  // Bottom-left
  ctx.moveTo(inset + len, h - inset);
  ctx.lineTo(inset, h - inset);
  ctx.lineTo(inset, h - inset - len);
  ctx.stroke();
  ctx.restore();
}

export const AuraEvolutionCard: React.FC<AuraEvolutionCardProps> = ({
  char,
  meaning = '',
  reading = '',
  tiers,
  tuning,
  upgradeBurstKey = 0,
  width = 286,
  height = 358,
  compact = false,
  readinessState,
  detailLevel,
  audioActive = false,
  suppressSolarisRim = false,
  overrideGlobalAuraConfig,
  bypassBhPoolLimit = false,
  bypassMercuryPoolLimit = false,
  bypassAetherPoolLimit = false,
  bypassKintsugiPoolLimit = false,
  bypassSolarisPoolLimit = false,
  externalPointerRef,
  onClick,
}) => {
  const effectiveDetail: AuraCardDetailLevel = detailLevel ?? (compact ? 'compact' : 'gallery');
  const isCompactRender = compact || effectiveDetail === 'badge' || effectiveDetail === 'compact';
  const isBadge = effectiveDetail === 'badge';
  const isInspect = effectiveDetail === 'inspect';
  const liveGlobalAuraCfg = useGlobalAuraConfig();
  const gCfg = overrideGlobalAuraConfig ?? liveGlobalAuraCfg;
  const effectiveTuning = gCfg.applyGlobally ? gCfg.globalTuning : tuning;
  const globalTiltDeg =
    effectiveTuning.tilt3D ? (gCfg.applyGlobally ? gCfg.tiltStrengthDeg : 10) : 0;
  const [bhLive, setBhLive] = useState(false);
  const [mercLive, setMercLive] = useState(false);
  const [aetherLive, setAetherLive] = useState(false);
  const [kintsugiLive, setKintsugiLive] = useState(false);
  const flarePointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: -0.2,
    active: false,
  });
  const activePointerRef = externalPointerRef ?? flarePointerRef;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const midMotifCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const upperMotifCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const singularityElRef = useRef<HTMLCanvasElement | null>(null);
  const kintsugiElRef = useRef<HTMLCanvasElement | null>(null);
  const mercuryElRef = useRef<HTMLCanvasElement | null>(null);
  const meshCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const glyphCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const meshVersionRef = useRef<number>(0);
  const [tiltTransform, setTiltTransform] = useState<string>('perspective(900px) rotateX(0deg) rotateY(0deg)');
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const wakeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  const pointerRef = useRef({ tx: 0, ty: 0, curX: 0, curY: 0, active: false });

  const animRef = useRef({
    currentTiers: copyTierLevels(tiers),
    fromTiers: copyTierLevels(tiers),
    targetTiers: copyTierLevels(tiers),
    transitionStart: 0,
    burstAt: 0,
    phase: 0.85,
    sparks: [] as SparkParticle[],
    audioBoost: 0,
  });

  const propsRef = useRef({
    char,
    meaning,
    reading,
    tiers,
    tuning: effectiveTuning,
    gCfg,
    width,
    height,
    compact: isCompactRender,
    detailLevel: effectiveDetail,
    isBadge,
    isInspect,
    audioActive,
    reducedMotion,
    readinessState,
    bhLive,
    mercLive,
    aetherLive,
    kintsugiLive,
    externalPointerRef,
  });
  propsRef.current = {
    char,
    meaning,
    reading,
    tiers,
    tuning: effectiveTuning,
    gCfg,
    width,
    height,
    compact: isCompactRender,
    detailLevel: effectiveDetail,
    isBadge,
    isInspect,
    audioActive,
    reducedMotion,
    readinessState,
    bhLive,
    mercLive,
    aetherLive,
    kintsugiLive,
    externalPointerRef,
  };

  // Wake canvas immediately whenever admin global presets, draft overrides, or WebGL2 readiness change
  useEffect(() => {
    wakeRef.current?.();
  }, [gCfg, effectiveTuning, bhLive, mercLive, aetherLive, kintsugiLive]);

  const tierSignature = CONDENSED_ESSENCE_ORDER.map((id) => tiers[id] ?? 0).join(',');

  useEffect(() => {
    const a = animRef.current;
    const now = performance.now();
    let anyUpgraded = upgradeBurstKey > 0;
    const upgradedColors: string[] = [];

    for (const id of CONDENSED_ESSENCE_ORDER) {
      const nextVal = tiers[id] ?? 0;
      if (nextVal > a.targetTiers[id]) {
        anyUpgraded = true;
        upgradedColors.push(CONDENSED_ESSENCES[id].primaryHex, CONDENSED_ESSENCES[id].secondaryHex);
      }
      a.fromTiers[id] = reducedMotion ? nextVal : a.currentTiers[id];
      a.targetTiers[id] = nextVal;
      if (reducedMotion) a.currentTiers[id] = nextVal;
    }
    a.transitionStart = reducedMotion ? 0 : now;

    const maxT = getMaxTier(tiers);
    if (!isCompactRender && !reducedMotion && anyUpgraded && maxT > 0) {
      a.burstAt = now;
      const active = getActiveEssences(tiers);
      const palette =
        upgradedColors.length > 0
          ? upgradedColors
          : active.map((x) => CONDENSED_ESSENCES[x.id].primaryHex);
      const count = 18 + maxT * 6 + active.length * 2;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const speed = 1.4 + Math.random() * (2.5 + maxT * 0.45);
        a.sparks.push({
          x: width / 2 + (Math.random() - 0.5) * 18,
          y: height / 2 + (Math.random() - 0.5) * 18,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.65,
          size: 1.2 + Math.random() * 2.2,
          life: 0,
          maxLife: 420 + Math.random() * 480,
          color: i % 4 === 0 ? '#ffffff' : palette[i % palette.length],
        });
      }
    }
    wakeRef.current?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tierSignature, upgradeBurstKey, width, height, isCompactRender, reducedMotion]);

  // Wake canvas whenever audioActive, char, meaning, reading, width, height, or reducedMotion updates
  useEffect(() => {
    wakeRef.current?.();
  }, [audioActive, char, meaning, reading, width, height, reducedMotion, effectiveDetail, tuning, readinessState]);

  // Performance-tuned Physical Material & Optical Shader Canvas Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const baseCtx = canvas.getContext('2d');
    if (!baseCtx) return;
    let ctx: CanvasRenderingContext2D = baseCtx;

    if (!meshCanvasRef.current) {
      const mc = document.createElement('canvas');
      mc.width = isCompactRender ? 44 : 88;
      mc.height = isCompactRender ? 56 : 112;
      meshCanvasRef.current = mc;
    }
    const meshCv = meshCanvasRef.current;
    const meshCtx = meshCv.getContext('2d')!;
    const obsidianCv = getObsidianGrainCanvas();
    const washiCv = getWashiPaperCanvas();
    const holoTexCv = getCelestialHoloTextureCanvas();

    let raf = 0;
    let lastTs = performance.now();
    let disposed = false;

    const needsContinuousLoop = (now: number): boolean => {
      const p = propsRef.current;
      const a = animRef.current;
      const ptr = pointerRef.current;
      if (p.reducedMotion) {
        // Still allow gentle convergence if pointer moved once
        return Math.abs(ptr.curX - ptr.tx) > 0.008 || Math.abs(ptr.curY - ptr.ty) > 0.008;
      }
      if (p.isInspect) return true;
      if (ptr.active) return true;
      if (p.audioActive && a.currentTiers.hibiki > 0.2) return true;
      if (a.transitionStart > 0 && now - a.transitionStart < 780) return true;
      if (a.burstAt > 0 && now - a.burstAt < 900) return true;
      if (a.sparks.length > 0) return true;
      if (Math.abs(ptr.curX - ptr.tx) > 0.008 || Math.abs(ptr.curY - ptr.ty) > 0.008) return true;
      if (a.audioBoost > 0.02) return true;
      return false;
    };

    const renderFrame = () => {
      raf = 0;
      if (disposed) return;
      const now = performance.now();
      const dt = Math.max(0, Math.min(50, now - lastTs));
      lastTs = now;

      try {
        ctx = baseCtx;
        const p = propsRef.current;
        const a = animRef.current;
        const ptr = pointerRef.current;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const cw = Math.round(p.width * dpr);
        const ch = Math.round(p.height * dpr);
        if (canvas.width !== cw || canvas.height !== ch) {
          canvas.width = cw;
          canvas.height = ch;
        }

        // Smooth physical pointer light vector (also honors external Studio pointer ref!)
        const extPtr = p.externalPointerRef?.current;
        const ptrIsActive = Boolean(extPtr?.active || ptr.active);
        const targetPtrX = extPtr?.active ? extPtr.x : ptr.tx;
        const targetPtrY = extPtr?.active ? extPtr.y : ptr.ty;
        const idleX = p.reducedMotion ? 0.22 : Math.sin(a.phase * 0.7) * 0.52;
        const idleY = p.reducedMotion ? -0.18 : Math.cos(a.phase * 0.52) * 0.34;
        const goalX = ptrIsActive ? targetPtrX : p.isInspect ? idleX : 0.18;
        const goalY = ptrIsActive ? targetPtrY : p.isInspect ? idleY : -0.16;
        const lerp = p.reducedMotion ? 0.35 : 0.13;
        ptr.curX += (goalX - ptr.curX) * lerp;
        ptr.curY += (goalY - ptr.curY) * lerp;

        // Smooth live audio boost for Hibiki
        const targetAudioBoost = p.audioActive ? 1 : 0;
        a.audioBoost += (targetAudioBoost - a.audioBoost) * 0.14;

        // Smoothly interpolate EACH Aura's individual tier independently
        const elapsed = Math.max(0, now - a.transitionStart);
        const tEase =
          !p.reducedMotion && a.transitionStart > 0 && elapsed < 720
            ? 1 - Math.pow(1 - Math.max(0, Math.min(1, elapsed / 720)), 3)
            : 1;

        let maxLvl = 0;
        let activeCount = 0;
        for (const id of CONDENSED_ESSENCE_ORDER) {
          a.currentTiers[id] = a.fromTiers[id] + (a.targetTiers[id] - a.fromTiers[id]) * tEase;
          if (a.currentTiers[id] > maxLvl) maxLvl = a.currentTiers[id];
          if (a.currentTiers[id] > 0.05) activeCount++;
        }

        const tlRaw = a.currentTiers;
        const gc = p.gCfg;
        const disabledIds: Partial<Record<EssenceId, boolean>> = {};
        const tl: Record<EssenceId, number> = { ...tlRaw };
        let domSpeedMult = 1.0;
        let domFxIntensity = 1.0;
        let maxActiveWeight = -1;
        let topTintHex: string | null = null;
        let topTintStrength = 0;

        const isKintsugiMode =
          gc.applyGlobally && gc.eclipseVisualVariant === 'kintsugi';
        const hasOtherColorAuraInFrame = CONDENSED_ESSENCE_ORDER.some(
          (id) =>
            id !== 'solaris' &&
            id !== 'mercury' &&
            id !== 'kotodama' &&
            !(isKintsugiMode && id === 'eclipse') &&
            (tlRaw[id] ?? 0) >= 0.25 &&
            (!gc.applyGlobally || gc.auras[id]?.enabled)
        );
        if (gc.applyGlobally) {
          for (const id of CONDENSED_ESSENCE_ORDER) {
            const aCfg = gc.auras[id];
            if (!aCfg) continue;
            if (!aCfg.enabled) {
              disabledIds[id] = true;
              tl[id] = 0;
              continue;
            }
            const tVal = tlRaw[id] ?? 0;
            if (
              tVal >= 0.25 &&
              id !== 'solaris' &&
              !(id === 'mercury' && hasOtherColorAuraInFrame) &&
              !(id === 'kotodama' && hasOtherColorAuraInFrame) &&
              !(id === 'eclipse' && isKintsugiMode && hasOtherColorAuraInFrame)
            ) {
              const tKey = Math.min(5, Math.max(1, Math.round(tVal))) as AuraTierKey;
              const tCfg = aCfg.tiers[tKey];
              if (tVal > maxActiveWeight) {
                maxActiveWeight = tVal;
                domSpeedMult = tCfg.speed;
                domFxIntensity = tCfg.intensity;
                if (tCfg.colorTintStrength > 0.01) {
                  topTintHex = tCfg.hex;
                  topTintStrength = tCfg.colorTintStrength;
                }
              }
            }
          }
        }
        const meshDisabledIds: Partial<Record<EssenceId, boolean>> = isKintsugiMode
          ? { ...disabledIds, eclipse: true }
          : disabledIds;

        if (!p.reducedMotion && (p.isInspect || ptr.active || p.audioActive)) {
          const boostSpeed = 1 + (p.audioActive && tl.hibiki > 0.2 ? 0.85 : 0);
          a.phase += (dt / 1000) * 0.7 * p.tuning.breathSpeed * domSpeedMult * boostSpeed;
        }

        const domCols = resolveDominantStackColors(p.tiers);
        const accentRgb = topTintHex
          ? mixRgb(hexToRgb(domCols.primaryHex), hexToRgb(topTintHex), topTintStrength)
          : hexToRgb(domCols.primaryHex);
        const secRgb = topTintHex
          ? mixRgb(hexToRgb(domCols.secondaryHex), hexToRgb(topTintHex), topTintStrength * 0.65)
          : hexToRgb(domCols.secondaryHex);
        const mercRadiusOv =
          !p.isBadge &&
          p.gCfg.applyGlobally &&
          p.tiers.mercury >= 1 &&
          p.gCfg.auras.mercury.enabled
            ? p.gCfg.auras.mercury.tiers[
                Math.min(5, Math.max(1, Math.round(p.tiers.mercury))) as AuraTierKey
              ].mercury?.radiusPx
            : undefined;
        const radius = p.isBadge
          ? 8
          : typeof mercRadiusOv === 'number'
            ? p.compact
              ? Math.round(Math.max(0, Math.min(48, mercRadiusOv)) * (p.width / 264))
              : Math.max(0, Math.min(48, mercRadiusOv))
            : p.compact
              ? 11
              : 14;
        const cx = p.width / 2;
        const cy = p.height * 0.505;
        const hasVisibleMeshAura = CONDENSED_ESSENCE_ORDER.some(
          (id) =>
            id !== 'solaris' &&
            id !== 'mercury' &&
            id !== 'kotodama' &&
            !(isKintsugiMode && id === 'eclipse') &&
            (tl[id] ?? 0) >= 0.15
        );
        const isUnknown = maxLvl < 0.15 || !hasVisibleMeshAura;

        // ---------------------------------------------------------------------
        // LAYER 1: BASE STOCK (Obsidian T0 or 42-color B-spline studio canvas)
        // ---------------------------------------------------------------------
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, p.width, p.height);

        ctx.save();
        ctx.beginPath();
        // Inset by 0.5px when Mercury WebGL2 is live so the Canvas2D base never peeks outside
        // Mercury's supersampled SDF anti-aliased rounded bevel edge.
        if (p.mercLive && tl.mercury >= 1 && !p.isBadge) {
          ctx.roundRect(0.6, 0.6, p.width - 1.2, p.height - 1.2, Math.max(0, radius - 0.6));
        } else {
          ctx.roundRect(0, 0, p.width, p.height, radius);
        }
        ctx.clip();

        if (isUnknown) {
          // T0 Unknown (or Solaris-only obsidian base): Pitch-black luxury stock
          const obsGrad = ctx.createLinearGradient(0, 0, p.width, p.height);
          obsGrad.addColorStop(0, '#09090d');
          obsGrad.addColorStop(0.5, '#050506');
          obsGrad.addColorStop(1, '#08080b');
          ctx.fillStyle = obsGrad;
          ctx.fillRect(0, 0, p.width, p.height);
          ctx.save();
          ctx.globalAlpha = 0.72;
          ctx.drawImage(obsidianCv, 0, 0, p.width, p.height);
          ctx.restore();
          if (!p.isBadge && maxLvl < 0.15) {
            drawCornerEtchBrackets(ctx, p.width, p.height, p.compact ? 7 : 14, p.compact ? 6 : 12, 'rgba(255,255,255,0.12)', 0.75);
          }
        } else {
          // Scale vibrancy gently with saved per-Aura FX intensity
          const intScale = Math.max(0.2, Math.min(1.8, 0.4 + domFxIntensity * 0.6));
          const stageVib = p.tuning.vibrancy * intScale * (0.68 + Math.min(1, maxLvl / 4.2) * 0.38);
          const colorTintOverrides = buildAuraMeshTintOverrides(gc, tl);
          const grid = buildPerTierStudioGrid({
            tierLevels: tl,
            vibrancy: stageVib,
            blendSpread: p.tuning.blendSpread,
            phase: a.phase,
            colorTintOverrides,
            disabledIds: meshDisabledIds,
          });
          paintBSplineMeshToCtx(meshCtx, meshCv.width, meshCv.height, grid);
          meshVersionRef.current += 1;
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(meshCv, 0, 0, p.width, p.height);
          // Subtle grounding obsidian vignette so kanji always stays razor-legible
          const vig = ctx.createRadialGradient(cx, cy, p.width * 0.16, cx, cy, p.width * 0.85);
          vig.addColorStop(0, 'rgba(0,0,0,0)');
          vig.addColorStop(1, 'rgba(3,3,6,0.34)');
          ctx.fillStyle = vig;
          ctx.fillRect(0, 0, p.width, p.height);

          // Optional custom color-wheel atmospheric wash for non-mesh accent harmonies
          if (topTintHex && topTintStrength > 0.05) {
            ctx.save();
            ctx.globalCompositeOperation = 'color';
            ctx.globalAlpha = Math.min(0.65, topTintStrength * 0.55);
            ctx.fillStyle = topTintHex;
            ctx.fillRect(0, 0, p.width, p.height);
            ctx.restore();
          }
        }

        // Resolve normalized back-to-front Aura compositing plan for this frame
        const frameEnabledMap: Partial<Record<EssenceId, boolean>> = {};
        for (const id of CONDENSED_ESSENCE_ORDER) {
          frameEnabledMap[id] = !gc.applyGlobally || Boolean(gc.auras[id]?.enabled);
        }
        const framePlan = resolveAuraCompositePlan({
          layerOrder: gc.applyGlobally ? gc.layerOrder : undefined,
          activeTiers: tl,
          enabledMap: frameEnabledMap,
          mercuryMaterialMode: gc.mercuryMaterialMode ?? 'anodized',
          eclipseVisualVariant: gc.eclipseVisualVariant ?? 'classic',
          liveWebgl: {
            singularity: p.bhLive,
            mercury: p.mercLive,
            kotodama: p.aetherLive,
            kintsugi: p.kintsugiLive,
          },
        });

        const prepOverlayCanvas = (
          cv: HTMLCanvasElement | null,
          active: boolean
        ): CanvasRenderingContext2D | null => {
          if (!cv) return null;
          if (!active) {
            const c = cv.getContext('2d');
            if (c) {
              c.setTransform(1, 0, 0, 1, 0, 0);
              c.clearRect(0, 0, cv.width, cv.height);
            }
            return null;
          }
          if (cv.width !== cw || cv.height !== ch) {
            cv.width = cw;
            cv.height = ch;
          }
          const c = cv.getContext('2d');
          if (!c) return null;
          c.setTransform(dpr, 0, 0, dpr, 0, 0);
          c.clearRect(0, 0, p.width, p.height);
          c.save();
          c.beginPath();
          c.roundRect(0, 0, p.width, p.height, radius);
          c.clip();
          return c;
        };

        const midCtx = prepOverlayCanvas(
          midMotifCanvasRef.current,
          framePlan.canvas2dMidAuras.length > 0
        );
        const upperCtx = prepOverlayCanvas(
          upperMotifCanvasRef.current,
          framePlan.canvas2dFrontAuras.length > 0
        );

        const rainbowHue = (a.phase * 58 * p.tuning.rainbowSpeed + ptr.curX * 105 + ptr.curY * 55) % 360;
        const rb1 = hslToRgb(rainbowHue, 0.96, 0.65);
        const rb2 = hslToRgb(rainbowHue + 95, 0.96, 0.67);
        const rb3 = hslToRgb(rainbowHue + 195, 0.96, 0.65);
        const rb4 = hslToRgb(rainbowHue + 285, 0.96, 0.67);

        const motifBuckets: Array<[CanvasRenderingContext2D, EssenceId[]]> = [];
        if (framePlan.canvas2dBackAuras.length > 0) {
          motifBuckets.push([baseCtx, framePlan.canvas2dBackAuras]);
        }
        if (midCtx && framePlan.canvas2dMidAuras.length > 0) {
          motifBuckets.push([midCtx, framePlan.canvas2dMidAuras]);
        } else if (!midCtx && framePlan.canvas2dMidAuras.length > 0) {
          motifBuckets.push([baseCtx, framePlan.canvas2dMidAuras]);
        }
        if (upperCtx && framePlan.canvas2dFrontAuras.length > 0) {
          motifBuckets.push([upperCtx, framePlan.canvas2dFrontAuras]);
        } else if (!upperCtx && framePlan.canvas2dFrontAuras.length > 0) {
          motifBuckets.push([baseCtx, framePlan.canvas2dFrontAuras]);
        }

        for (const [bucketCtx, bucketIds] of motifBuckets) {
          ctx = bucketCtx;
          // Apply per-Aura FX intensity cleanly to Layer 2 signature motifs
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, domFxIntensity));

          for (const passAuraId of bucketIds) {

        // ---------------------------------------------------------------------
        // LAYER 2A: RANK I · STARLIGHT (Deep Cobalt, Dust, T3+ Constellation!)
        // ---------------------------------------------------------------------
        if (passAuraId === 'starlight' && tl.starlight >= 0.7 && p.tuning.foilAndMotes > 0.04) {
          const sTier = tl.starlight;
          const sAmt = Math.min(1, (sTier - 0.5) / 3.4) * p.tuning.foilAndMotes;

          // Soft cosmic dust patch behind the kanji (T2+)
          if (sTier >= 1.6) {
            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            const dust = ctx.createRadialGradient(cx + ptr.curX * 14, cy - p.height * 0.05, 0, cx, cy, p.width * 0.48);
            dust.addColorStop(0, `rgba(125, 211, 252, ${(0.16 * sAmt).toFixed(3)})`);
            dust.addColorStop(0.45, `rgba(37, 99, 235, ${(0.11 * sAmt).toFixed(3)})`);
            dust.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = dust;
            ctx.fillRect(0, 0, p.width, p.height);
            ctx.restore();
          }

          // Pinpoint sharp stars (T1 wakes a restrained few; T3+ rich starfield)
          const starCount = p.isBadge ? 4 : Math.round((4 + sTier * 4.5) * (p.compact ? 0.55 : 1) * p.tuning.foilAndMotes);
          const nodes: Array<[number, number]> = [];
          const rand = deterministicRand(42.7);
          for (let i = 0; i < starCount; i++) {
            const sx = (0.08 + rand() * 0.84) * p.width;
            const sy = (0.08 + rand() * 0.84) * p.height;
            if (i < 7) nodes.push([sx, sy]);
            const tw = p.reducedMotion ? 0.85 : Math.pow(Math.sin(a.phase * 2.2 + i * 1.9) * 0.5 + 0.5, 2);
            const r = Math.max(0.45, (p.compact ? 0.65 : 1.05) * (0.5 + tw * 0.75) * (i % 6 === 0 ? 1.4 : 1));
            ctx.fillStyle = `rgba(218, 248, 255, ${((0.36 + tw * 0.62) * Math.min(1, sAmt + 0.18)).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(sx, sy, r, 0, Math.PI * 2);
            ctx.fill();
            if (!p.compact && i % 5 === 0 && sTier >= 3.0) {
              drawHoloStarGlint(ctx, sx, sy, 5.5, '#7dd3fc', 0.42 * tw);
            }
          }

          // T3+ Constellation lines linking primary stars!
          if (sTier >= 2.6 && nodes.length >= 4 && !p.isBadge) {
            const cAlpha = Math.min(0.44, ((sTier - 2.4) / 2.2) * 0.4);
            ctx.save();
            ctx.strokeStyle = `rgba(186, 230, 253, ${cAlpha.toFixed(3)})`;
            ctx.lineWidth = p.compact ? 0.6 : 0.9;
            ctx.setLineDash(p.compact ? [] : [2.5, 3]);
            ctx.beginPath();
            for (let i = 0; i < nodes.length - 1; i++) {
              ctx.moveTo(nodes[i][0], nodes[i][1]);
              ctx.lineTo(nodes[i + 1][0], nodes[i + 1][1]);
            }
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
          }

          // T5 Celestial astrolabe meridian arc
          if (sTier >= 4.5 && !p.compact) {
            ctx.save();
            ctx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.arc(cx, cy, p.width * 0.39, -Math.PI * 0.85, Math.PI * 0.12);
            ctx.stroke();
            ctx.restore();
          }
        }

        // ---------------------------------------------------------------------
        // LAYER 2B: RANK I · SAKURA (Layered Notched Petals + T4+ Blossom Crest)
        // ---------------------------------------------------------------------
        if (passAuraId === 'sakura' && tl.sakura >= 0.7 && p.tuning.foilAndMotes > 0.04) {
          const bTier = tl.sakura;
          const bAmt = Math.min(1, (bTier - 0.5) / 3.4) * p.tuning.foilAndMotes;

          // T4+ Luminous geometric 5-petal blossom crest watermark behind kanji
          if (bTier >= 3.5 && !p.isBadge) {
            const crestAmt = Math.min(0.28, ((bTier - 3.3) / 1.7) * 0.26);
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(a.phase * 0.06);
            ctx.globalCompositeOperation = 'screen';
            for (let k = 0; k < 5; k++) {
              ctx.save();
              ctx.rotate((k * Math.PI * 2) / 5);
              ctx.translate(0, -p.width * 0.24);
              drawSakuraPetal(
                ctx,
                p.width * 0.145,
                `rgba(249, 168, 212, ${(crestAmt * 0.45).toFixed(3)})`,
                `rgba(253, 242, 248, ${(crestAmt * 1.1).toFixed(3)})`
              );
              ctx.restore();
            }
            ctx.restore();
          }

          // Slow drifting rose bokeh (T2+)
          if (bTier >= 1.8 && !p.compact) {
            const bokeh = 5;
            for (let i = 0; i < bokeh; i++) {
              const bx = ((i * 0.23 + 0.12) % 1) * p.width;
              const by = ((Math.sin(i * 4.1 + a.phase * 0.18) * 0.5 + 0.5) * 0.8 + 0.1) * p.height;
              const br = p.width * (0.09 + (i % 3) * 0.045);
              const bg = ctx.createRadialGradient(bx, by, 0, bx, by, br);
              bg.addColorStop(0, `rgba(244, 114, 182, ${(0.09 * bAmt).toFixed(3)})`);
              bg.addColorStop(1, 'rgba(0,0,0,0)');
              ctx.fillStyle = bg;
              ctx.beginPath();
              ctx.arc(bx, by, br, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Translucent notched sakura petals
          const petalCount = p.isBadge ? 2 : Math.round((2 + bTier * 2.1) * (p.compact ? 0.6 : 1) * p.tuning.foilAndMotes);
          for (let i = 0; i < petalCount; i++) {
            const seed = i * 61.3;
            const tFlow = (a.phase * (0.095 + (i % 3) * 0.028) + i * 0.21) % 1;
            const px = ((tFlow * 0.92 + Math.sin(seed + a.phase * 0.6) * 0.09 + 1) % 1) * p.width;
            const py = ((tFlow * 0.88 + (i % 5) * 0.19) % 1) * p.height;
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(a.phase * 0.55 + seed);
            drawSakuraPetal(
              ctx,
              (p.compact ? 3.2 : 6.0) * (0.75 + (i % 3) * 0.2),
              `rgba(251, 207, 232, ${(0.34 + 0.28 * Math.min(1, bAmt)).toFixed(3)})`,
              bTier >= 3 ? 'rgba(253, 242, 248, 0.35)' : undefined
            );
            ctx.restore();
          }
        }

        // ---------------------------------------------------------------------
        // LAYER 2C: RANK I · AURORA (Flowing Curtains, Vertical Filaments & Dial)
        // ---------------------------------------------------------------------
        if (passAuraId === 'aurora' && tl.aurora >= 0.7 && p.tuning.foilAndMotes > 0.04) {
          const aTier = tl.aurora;
          const aAmt = Math.min(1, (aTier - 0.5) / 3.4) * p.tuning.foilAndMotes;
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          const ribbons = p.isBadge ? 2 : p.compact ? 4 : Math.round(3 + aTier * 1.4);
          for (let i = 0; i < ribbons; i++) {
            const rx = ((i + 0.5) / ribbons) * p.width + Math.sin(a.phase * 0.7 + i * 1.35) * (p.width * 0.07);
            const rw = p.width * (0.09 + 0.045 * Math.sin(a.phase + i));
            const topY = p.height * (0.03 + 0.09 * Math.sin(a.phase * 0.55 + i * 1.8));
            const botY = p.height * (0.68 + 0.16 * Math.cos(a.phase * 0.45 + i));
            const rg = ctx.createLinearGradient(rx, topY, rx, botY);
            rg.addColorStop(0, 'rgba(16, 185, 129, 0)');
            rg.addColorStop(0.38, `rgba(45, 212, 191, ${(0.17 * aAmt).toFixed(3)})`);
            rg.addColorStop(0.68, `rgba(110, 231, 183, ${(0.22 * aAmt).toFixed(3)})`);
            rg.addColorStop(1, 'rgba(16, 185, 129, 0)');
            ctx.fillStyle = rg;
            ctx.fillRect(rx - rw * 0.5, topY, rw, botY - topY);

            // Delicate vertical northern-light filament lines (T2+)
            if (aTier >= 1.8 && !p.isBadge) {
              ctx.strokeStyle = `rgba(153, 246, 228, ${(0.18 * aAmt).toFixed(3)})`;
              ctx.lineWidth = 0.7;
              ctx.beginPath();
              ctx.moveTo(rx, topY + 8);
              ctx.lineTo(rx + Math.sin(a.phase * 0.8 + i) * 3, botY - 8);
              ctx.stroke();
            }
          }
          ctx.restore();

          // T3+ Sweeping Cyan Precision Dial Ticks
          if (aTier >= 2.5 && !p.isBadge) {
            const rAmt = Math.min(1, (aTier - 2.3) / 2.2) * p.tuning.foilAndMotes;
            const ticks = p.compact ? 48 : 96;
            const rBase = p.width * 0.325;
            ctx.save();
            for (let i = 0; i < ticks; i++) {
              const ang = (i / ticks) * Math.PI * 2 + a.phase * 0.14;
              const isMajor = i % 8 === 0;
              const len = isMajor ? (p.compact ? 4.5 : 8.5) : (p.compact ? 2.2 : 4.2);
              const sweep = 0.3 + 0.7 * Math.pow(Math.abs(Math.sin(ang + 0.55 - a.phase * 0.25)), 1.4);
              ctx.strokeStyle = isMajor
                ? `rgba(204, 251, 241, ${(0.62 * sweep * rAmt).toFixed(3)})`
                : `rgba(94, 234, 212, ${(0.38 * sweep * rAmt).toFixed(3)})`;
              ctx.lineWidth = isMajor ? 1.25 : 0.75;
              ctx.beginPath();
              ctx.moveTo(cx + Math.cos(ang) * rBase, cy + Math.sin(ang) * rBase);
              ctx.lineTo(cx + Math.cos(ang) * (rBase + len), cy + Math.sin(ang) * (rBase + len));
              ctx.stroke();
            }
            ctx.restore();
          }
        }

        // Solaris legacy Canvas2D orange glow & elliptical corona arcs retired completely.
        // Solaris now renders exclusively via the global VGPU Flare Rim shader overlay.

        // ---------------------------------------------------------------------
        // LAYER 2E: RANK II · TSUKIYOMI (Pure Lunar Indigo Enamel Crescent + Mist)
        // Strictly lunar & reading motifs (zero audio waves, distinct from Hibiki!)
        // ---------------------------------------------------------------------
        if (passAuraId === 'tsukiyomi' && tl.tsukiyomi >= 0.7 && p.tuning.foilAndMotes > 0.04) {
          const tTier = tl.tsukiyomi;
          const tAmt = Math.min(1, (tTier - 0.5) / 3.4) * p.tuning.foilAndMotes;
          const mx = cx + ptr.curX * p.width * 0.06;
          const my = cy - p.height * 0.02 + ptr.curY * p.height * 0.04;

          // Silver lunar mist grazing the horizon (T2+)
          if (tTier >= 1.6 && !p.isBadge) {
            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            const mist = ctx.createLinearGradient(0, p.height * 0.62, p.width, p.height * 0.94);
            mist.addColorStop(0, 'rgba(199, 210, 254, 0)');
            mist.addColorStop(0.5, `rgba(199, 210, 254, ${(0.18 * tAmt).toFixed(3)})`);
            mist.addColorStop(1, 'rgba(129, 140, 248, 0)');
            ctx.fillStyle = mist;
            ctx.fillRect(0, p.height * 0.55, p.width, p.height * 0.45);
            ctx.restore();
          }

          // True geometric luminous indigo-silver crescent arc (upper-right moon silhouette)
          ctx.save();
          const moonR = p.width * 0.34;
          ctx.globalCompositeOperation = 'screen';
          ctx.strokeStyle = `rgba(224, 231, 255, ${(0.72 * Math.min(1, tAmt + 0.14)).toFixed(3)})`;
          ctx.lineWidth = p.compact ? 1.5 : 2.6;
          ctx.shadowColor = '#818cf8';
          ctx.shadowBlur = p.compact ? 5 : 14;
          ctx.beginPath();
          ctx.arc(mx, my, moonR, -Math.PI * 0.72 + ptr.curX * 0.1, Math.PI * 0.16 + ptr.curX * 0.1);
          ctx.stroke();

          // T3+ engraved inner reading arcs (fine dashed enamel ticks)
          if (tTier >= 2.6 && !p.isBadge) {
            ctx.shadowBlur = 0;
            ctx.strokeStyle = `rgba(165, 243, 252, ${(0.36 * tAmt).toFixed(3)})`;
            ctx.lineWidth = 0.85;
            ctx.setLineDash([4, 6]);
            ctx.beginPath();
            ctx.arc(mx, my, moonR * 1.12, Math.PI * 0.55, Math.PI * 1.25);
            ctx.stroke();
            ctx.setLineDash([]);
          }
          ctx.restore();

          // Subtle small crescent moon emblem near top-left for T4+
          if (tTier >= 3.5 && !p.compact) {
            ctx.save();
            ctx.translate(p.width - 24, 24);
            ctx.fillStyle = 'rgba(224, 231, 255, 0.8)';
            ctx.beginPath();
            ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#0e1133';
            ctx.beginPath();
            ctx.arc(2.6, -1.6, 5.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }

        // ---------------------------------------------------------------------
        // LAYER 2F: RANK II · HIBIKI 「響」 (Cymatic Nodal Rings + Waveform Ribbon)
        // Aqua-gold acoustic resonance (#06b6d4 + #fde68a). audioActive wakes live!
        // ---------------------------------------------------------------------
        if (passAuraId === 'hibiki' && tl.hibiki >= 0.65 && p.tuning.foilAndMotes > 0.04) {
          const hTier = tl.hibiki;
          const hAmt = Math.min(1.15, (hTier - 0.4) / 3.4) * p.tuning.foilAndMotes;
          const liveBoost = a.audioBoost;
          const waveSpeed = a.phase * (1.8 + liveBoost * 3.4);

          ctx.save();
          ctx.globalCompositeOperation = 'screen';

          // 1. Cymatic standing-wave nodal rings: r(theta) = r0 + sin(6*theta + phase)
          const ringCount = p.isBadge ? 1 : hTier >= 3.2 ? 3 : hTier >= 1.8 ? 2 : 1;
          for (let ri = 0; ri < ringCount; ri++) {
            const baseR = p.width * (0.28 + ri * 0.068);
            const amp = p.width * (0.018 + liveBoost * 0.022 + ri * 0.004) * Math.min(1, hTier / 3);
            const lobes = ri % 2 === 0 ? 6 : 8;
            const steps = p.compact ? 48 : 84;
            ctx.beginPath();
            for (let s = 0; s <= steps; s++) {
              const ang = (s / steps) * Math.PI * 2;
              const mod = Math.sin(lobes * ang + waveSpeed * (ri % 2 === 0 ? 0.55 : -0.45) + ri * 1.1);
              const r = baseR + mod * amp;
              const px = cx + Math.cos(ang) * r;
              const py = cy + Math.sin(ang) * r;
              if (s === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.closePath();
            if (ri === 1) {
              ctx.strokeStyle = `rgba(253, 230, 138, ${Math.min(0.85, (0.42 + liveBoost * 0.34) * hAmt).toFixed(3)})`;
            } else {
              ctx.strokeStyle = `rgba(34, 211, 238, ${Math.min(0.9, (0.46 + liveBoost * 0.36) * hAmt).toFixed(3)})`;
            }
            ctx.lineWidth = p.compact ? 0.9 : ri === 0 ? 1.55 : 1.15;
            ctx.shadowColor = ri === 1 ? '#fde68a' : '#06b6d4';
            ctx.shadowBlur = p.compact ? 4 : 10 + liveBoost * 8;
            ctx.stroke();
          }

          // 2. Horizontal Aqua-Gold Live Waveform Ribbon (T1 faint, T2+ crisp, live audioActive pulses!)
          const wy = p.height * 0.78;
          const margin = p.width * (p.compact ? 0.1 : 0.12);
          const spanW = p.width - margin * 2;
          const wfAmp = p.height * (0.016 + hTier * 0.0055 + liveBoost * 0.032);
          const segs = p.compact ? 28 : 56;
          const wfGrad = ctx.createLinearGradient(margin, wy, margin + spanW, wy);
          wfGrad.addColorStop(0, 'rgba(6, 182, 212, 0)');
          wfGrad.addColorStop(0.22, `rgba(34, 211, 238, ${Math.min(0.95, 0.56 + liveBoost * 0.38).toFixed(3)})`);
          wfGrad.addColorStop(0.5, `rgba(253, 230, 138, ${Math.min(1, 0.72 + liveBoost * 0.28).toFixed(3)})`);
          wfGrad.addColorStop(0.78, `rgba(34, 211, 238, ${Math.min(0.95, 0.56 + liveBoost * 0.38).toFixed(3)})`);
          wfGrad.addColorStop(1, 'rgba(6, 182, 212, 0)');

          ctx.shadowColor = liveBoost > 0.2 ? '#fde68a' : '#06b6d4';
          ctx.shadowBlur = p.compact ? 3 : 8 + liveBoost * 10;
          ctx.strokeStyle = wfGrad;
          ctx.lineWidth = p.compact ? 1.15 : 1.7 + liveBoost * 0.8;
          ctx.beginPath();
          for (let i = 0; i <= segs; i++) {
            const u = i / segs;
            const env = Math.sin(u * Math.PI); // Smooth tapered ends
            const sig =
              Math.sin(u * Math.PI * 6 - waveSpeed * 1.6) * 0.65 +
              Math.sin(u * Math.PI * 13 + waveSpeed * 2.1) * 0.35;
            const x = margin + u * spanW;
            const y = wy + sig * env * wfAmp;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();

          // Secondary whisper harmonic counter-wave (T3+ or when audioActive)
          if ((hTier >= 2.8 || liveBoost > 0.15) && !p.isBadge) {
            ctx.strokeStyle = `rgba(253, 230, 138, ${Math.min(0.65, 0.24 + liveBoost * 0.35).toFixed(3)})`;
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            for (let i = 0; i <= segs; i++) {
              const u = i / segs;
              const env = Math.sin(u * Math.PI);
              const sig = Math.cos(u * Math.PI * 8 + waveSpeed * 1.2) * 0.7;
              const x = margin + u * spanW;
              const y = wy + sig * env * wfAmp * 0.62;
              if (i === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.stroke();
          }

          // 3. Champagne-gold harmonic overtone glints at nodal antinodes (T2+)
          if (hTier >= 1.8 && !p.isBadge) {
            const glints = 6;
            const glintR = p.width * 0.28;
            for (let i = 0; i < glints; i++) {
              const ang = (i / glints) * Math.PI * 2 + waveSpeed * 0.14;
              const gx = cx + Math.cos(ang) * glintR;
              const gy = cy + Math.sin(ang) * glintR;
              const pulse = 0.45 + 0.55 * Math.sin(waveSpeed * 1.4 + i * 1.05);
              ctx.fillStyle = `rgba(254, 243, 199, ${Math.min(0.95, (0.5 + liveBoost * 0.45) * pulse).toFixed(3)})`;
              ctx.beginPath();
              ctx.arc(gx, gy, (p.compact ? 1.0 : 1.75) * (0.7 + 0.5 * pulse), 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.restore();

          // Subtle T4+ etched audio emblem seal in top-right
          if (hTier >= 3.8 && !p.compact) {
            ctx.save();
            ctx.font = `600 11px ${KANJI_STACK}`;
            ctx.textAlign = 'right';
            ctx.textBaseline = 'top';
            ctx.fillStyle = 'rgba(253, 230, 138, 0.78)';
            ctx.fillText('響', p.width - 16, 15);
            ctx.restore();
          }
        }

        // LAYER 2G (old Canvas2D Mercury brushed-chrome overlay) removed completely;
        // Mercury renders exclusively via the WebGL2 Reflective Metal Plate shader.

        // ---------------------------------------------------------------------
        // LAYER 2H: RANK III · ECLIPSE (Cracked Obsidian + Progressive Kintsugi)
        // Distinct material fracture & 24K repair story (NOT a black hole!)
        // When eclipseVisualVariant === 'kintsugi' and WebGL2 KintsugiGoldCanvas
        // is live, skip Canvas2D glow seams so pure physical inlaid gold shines.
        // ---------------------------------------------------------------------
        if (passAuraId === 'eclipse' && tl.eclipse >= 0.7 && !(isKintsugiMode && p.kintsugiLive)) {
          const eTier = tl.eclipse;
          const eAmt = Math.min(1, (eTier - 0.5) / 3.4);

          // Matte mineral obsidian grain
          ctx.save();
          ctx.globalAlpha = 0.6;
          ctx.drawImage(obsidianCv, 0, 0, p.width, p.height);
          ctx.restore();

          // Restrained annular corona rim (T3+)
          if (eTier >= 2.4) {
            const ringStr = Math.min(1, (eTier - 2.2) / 2.2) * p.tuning.metallicReflection;
            const ecR = p.width * 0.295;
            ctx.save();
            const coreG = ctx.createRadialGradient(cx, cy, 0, cx, cy, ecR * 1.02);
            coreG.addColorStop(0, `rgba(3, 3, 5, ${(0.68 * eAmt).toFixed(3)})`);
            coreG.addColorStop(0.85, `rgba(7, 5, 4, ${(0.46 * eAmt).toFixed(3)})`);
            coreG.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = coreG;
            ctx.beginPath();
            ctx.arc(cx, cy, ecR * 1.02, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = `rgba(254, 240, 138, ${(0.76 * Math.min(1, ringStr)).toFixed(3)})`;
            ctx.lineWidth = p.compact ? 1.2 : 2.1;
            ctx.shadowColor = '#f59e0b';
            ctx.shadowBlur = p.compact ? 5 : 14;
            ctx.beginPath();
            ctx.arc(cx, cy, ecR, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          // Progressive 24K molten-gold Kintsugi seams (T1 hairline -> T5 full mended story)
          const glint = 0.64 + 0.36 * Math.cos(ptr.curX * 2.4 + a.phase * 0.8);
          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.strokeStyle = `rgba(253, 224, 71, ${(Math.min(0.95, 0.38 + eTier * 0.12) * glint).toFixed(3)})`;
          ctx.lineWidth = p.compact ? 0.75 + eTier * 0.12 : 0.95 + eTier * 0.28;
          ctx.shadowColor = '#d97706';
          ctx.shadowBlur = p.compact ? 3 : 8 + eTier * 1.6;

          ctx.beginPath();
          // Primary seam (T1+)
          ctx.moveTo(p.width * 0.05, p.height * 0.86);
          ctx.lineTo(p.width * 0.24, p.height * 0.73);
          ctx.lineTo(p.width * 0.34, p.height * 0.66);
          // Secondary seam (T2+)
          if (eTier >= 1.6) {
            ctx.moveTo(p.width * 0.95, p.height * 0.16);
            ctx.lineTo(p.width * 0.74, p.height * 0.31);
            ctx.lineTo(p.width * 0.63, p.height * 0.39);
            ctx.moveTo(p.width * 0.24, p.height * 0.73);
            ctx.lineTo(p.width * 0.37, p.height * 0.92);
          }
          // Third mended fork (T3+)
          if (eTier >= 2.6) {
            ctx.moveTo(p.width * 0.74, p.height * 0.31);
            ctx.lineTo(p.width * 0.88, p.height * 0.52);
            ctx.moveTo(p.width * 0.09, p.height * 0.24);
            ctx.lineTo(p.width * 0.28, p.height * 0.34);
          }
          // Sovereign full kintsugi web (T4+)
          if (eTier >= 3.6) {
            ctx.moveTo(p.width * 0.64, p.height * 0.68);
            ctx.lineTo(p.width * 0.79, p.height * 0.82);
            ctx.lineTo(p.width * 0.94, p.height * 0.76);
            ctx.moveTo(p.width * 0.34, p.height * 0.66);
            ctx.lineTo(p.width * 0.44, p.height * 0.57);
          }
          ctx.stroke();
          ctx.restore();

          // Subtle rising gold embers (T2+)
          if (eTier >= 1.8 && p.tuning.foilAndMotes > 0.05 && !p.isBadge) {
            const count = Math.round((p.compact ? 4 : 10) * p.tuning.foilAndMotes * eAmt);
            for (let i = 0; i < count; i++) {
              const seed = i * 43.17;
              const mx = ((Math.sin(seed + a.phase * 0.45) * 0.5 + 0.5) * 0.82 + 0.09) * p.width;
              const my = ((1 - ((a.phase * (0.14 + (i % 3) * 0.04) + i * 0.19) % 1)) * 0.86 + 0.07) * p.height;
              const pulse = 0.4 + 0.6 * Math.sin(a.phase * 2.8 + seed);
              ctx.fillStyle = `rgba(254, 240, 138, ${(0.78 * pulse * eAmt).toFixed(3)})`;
              ctx.beginPath();
              ctx.arc(mx, my, p.compact ? 0.8 : 1.4, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        // ---------------------------------------------------------------------
        // LAYER 2I: RANK III · SUMI 「墨流」 (Washi Grain + Brush + Vermilion Hanko)
        // Tactile pigment & paper depth, strictly NOT neon!
        // ---------------------------------------------------------------------
        if (passAuraId === 'sumi' && tl.sumi >= 0.7) {
          const sTier = tl.sumi;
          const sumiAmt = Math.min(1, (sTier - 0.5) / 3.4);

          // 1. Tactile washi rice-paper texture overlay
          ctx.save();
          ctx.globalAlpha = 0.42 + sumiAmt * 0.36;
          ctx.drawImage(washiCv, 0, 0, p.width, p.height);
          ctx.restore();

          // 2. Soft sumi-e ink bleed wash halo behind the kanji
          if (sTier >= 1.4) {
            ctx.save();
            const bleed = ctx.createRadialGradient(cx, cy, p.width * 0.08, cx, cy, p.width * 0.48);
            bleed.addColorStop(0, `rgba(245, 239, 230, ${(0.09 * sumiAmt).toFixed(3)})`);
            bleed.addColorStop(0.55, `rgba(40, 32, 30, ${(0.22 * sumiAmt).toFixed(3)})`);
            bleed.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = bleed;
            ctx.fillRect(0, 0, p.width, p.height);
            ctx.restore();
          }

          // 3. Tapered enso calligraphy brushstroke sweep (T2+)
          if (sTier >= 1.5 && !p.isBadge) {
            const brushAmt = Math.min(1, (sTier - 1.3) / 2.6);
            ctx.save();
            ctx.lineCap = 'round';
            const arcs = p.compact ? 1 : 2;
            for (let ai = 0; ai < arcs; ai++) {
              ctx.strokeStyle =
                ai === 0
                  ? `rgba(245, 239, 230, ${(0.28 * brushAmt).toFixed(3)})`
                  : `rgba(185, 48, 44, ${(0.42 * brushAmt).toFixed(3)})`;
              ctx.lineWidth = ai === 0 ? (p.compact ? 2.0 : 4.2) : (p.compact ? 1.0 : 2.0);
              ctx.beginPath();
              ctx.arc(
                cx,
                cy,
                p.width * (ai === 0 ? 0.365 : 0.395),
                ai === 0 ? Math.PI * 0.62 + ptr.curX * 0.08 : -Math.PI * 0.28 + ptr.curY * 0.08,
                ai === 0 ? Math.PI * 1.72 + ptr.curX * 0.08 : Math.PI * 0.32 + ptr.curY * 0.08
              );
              ctx.stroke();
            }
            ctx.restore();
          }

          // 4. Tactile matte Vermilion square Hanko stamp 「墨」 (T2+, zero neon glow!)
          if (sTier >= 1.8 && !p.isBadge) {
            const hSize = Math.round(p.width * (p.compact ? 0.145 : 0.11));
            const hx = p.width - hSize - (p.compact ? 8 : 15);
            const hy = p.height - hSize - (p.compact ? 8 : 16);
            const hAlpha = Math.min(0.92, (sTier - 1.5) / 2.0);
            ctx.save();
            ctx.globalAlpha = hAlpha;
            ctx.fillStyle = 'rgba(176, 38, 36, 0.34)';
            ctx.strokeStyle = 'rgba(212, 62, 56, 0.88)';
            ctx.lineWidth = p.compact ? 1.1 : 1.5;
            ctx.beginPath();
            ctx.roundRect(hx, hy, hSize, hSize, 3);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#f5ded8';
            ctx.font = `700 ${Math.round(hSize * 0.64)}px ${KANJI_STACK}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('墨', hx + hSize / 2, hy + hSize / 2 + 0.5);
            ctx.restore();
          }
        }

        // ---------------------------------------------------------------------
        // LAYER 2J: RANK IV · QUASAR (Optical Prism Facets + Converging Beams)
        // ---------------------------------------------------------------------
        if (passAuraId === 'quasar' && tl.quasar >= 0.7) {
          const qTier = tl.quasar;
          const qAmt = Math.min(1, (qTier - 0.5) / 3.4);

          // Segmented ultraviolet prism facets (T2+)
          if (qTier >= 1.6 && !p.isBadge) {
            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            const shift = ptr.curX * 14;
            const facets: Array<Array<[number, number]>> = [
              [[0, 0], [p.width * 0.42 + shift, 0], [p.width * 0.14, p.height * 0.3]],
              [[p.width, p.height], [p.width * 0.58 - shift, p.height], [p.width * 0.86, p.height * 0.7]],
            ];
            for (let fi = 0; fi < facets.length; fi++) {
              const pts = facets[fi];
              ctx.beginPath();
              pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
              ctx.closePath();
              ctx.fillStyle =
                fi === 0
                  ? `rgba(168, 85, 247, ${(0.12 * qAmt).toFixed(3)})`
                  : `rgba(56, 189, 248, ${(0.10 * qAmt).toFixed(3)})`;
              ctx.fill();
              ctx.strokeStyle = `rgba(226, 163, 255, ${(0.28 * qAmt).toFixed(3)})`;
              ctx.lineWidth = 0.75;
              ctx.stroke();
            }
            ctx.restore();
          }

          // T3+ Converging skill-channel beams + telemetry crosshair
          if (qTier >= 2.6 && !p.isBadge) {
            const bAmt = Math.min(1, (qTier - 2.4) / 2.2);
            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            ctx.fillStyle = `rgba(255, 255, 255, ${(0.14 * bAmt).toFixed(3)})`;
            ctx.fillRect(cx - 0.4, p.height * 0.18, 0.8, p.height * 0.64);
            ctx.fillRect(p.width * 0.12, cy - 0.4, p.width * 0.76, 0.8);

            const channels = 6;
            for (let i = 0; i < channels; i++) {
              const ang = (i / channels) * Math.PI * 2 + a.phase * 0.08;
              const ox = cx + Math.cos(ang) * p.width * 0.56;
              const oy = cy + Math.sin(ang) * p.height * 0.48;
              const beam = ctx.createLinearGradient(ox, oy, cx, cy);
              beam.addColorStop(0, i % 2 === 0 ? 'rgba(0,245,255,0)' : 'rgba(232,121,249,0)');
              beam.addColorStop(0.7, i % 2 === 0 ? `rgba(0,245,255,${(0.24 * bAmt).toFixed(3)})` : `rgba(232,121,249,${(0.26 * bAmt).toFixed(3)})`);
              beam.addColorStop(1, 'rgba(255,255,255,0)');
              ctx.strokeStyle = beam;
              ctx.lineWidth = p.compact ? 0.65 : 1.1;
              ctx.beginPath();
              ctx.moveTo(ox, oy);
              ctx.lineTo(cx, cy);
              ctx.stroke();
            }
            ctx.restore();
          }
        }

        // ---------------------------------------------------------------------
        // LAYER 2K: RANK IV · SINGULARITY (Event Horizon + Tilted Accretion Vortex)
        // Canvas2D fallback only runs when the real WebGL2 black hole shader is unavailable.
        // ---------------------------------------------------------------------
        if (passAuraId === 'singularity' && tl.singularity >= 0.6 && !p.bhLive) {
          const sTier = tl.singularity;
          const sStr = Math.min(1, sTier / 3.8);

          if (p.tuning.voidContrast > 0.02) {
            const vg = ctx.createRadialGradient(cx, cy, p.width * 0.03, cx, cy, p.width * 0.52);
            const va = Math.min(0.88, (0.36 + p.tuning.voidContrast * 0.5) * sStr);
            vg.addColorStop(0, `rgba(1, 0, 4, ${va.toFixed(3)})`);
            vg.addColorStop(0.54, `rgba(16, 4, 34, ${(va * 0.45).toFixed(3)})`);
            vg.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = vg;
            ctx.fillRect(0, 0, p.width, p.height);
          }

          // Spiraling dust vortex pulled toward event horizon (T2+)
          if (sTier >= 1.6 && !p.isBadge && p.tuning.foilAndMotes > 0.05) {
            const vortexCount = p.compact ? 8 : 20;
            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            for (let i = 0; i < vortexCount; i++) {
              const prog = (a.phase * 0.22 + i / vortexCount) % 1;
              const dist = p.width * (0.48 - prog * 0.34);
              const ang = prog * Math.PI * 3.4 + i * 1.7;
              const vx = cx + Math.cos(ang) * dist;
              const vy = cy + Math.sin(ang) * dist * 0.42;
              const alpha = Math.sin(prog * Math.PI) * 0.65 * sStr;
              ctx.fillStyle = i % 3 === 0
                ? `rgba(251, 191, 36, ${alpha.toFixed(3)})`
                : `rgba(192, 132, 252, ${alpha.toFixed(3)})`;
              ctx.beginPath();
              ctx.arc(vx, vy, (p.compact ? 0.8 : 1.35) * (1 - prog * 0.4), 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }

          // Asymmetrical tilted violet-gold accretion arc (T2+)
          if (sTier >= 1.8) {
            const rAmt = Math.min(1, (sTier - 1.6) / 2.4);
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(-0.24 + ptr.curX * 0.14);
            ctx.scale(1, 0.31);
            const accR = p.width * 0.44;
            const ringGrad = ctx.createLinearGradient(-accR, 0, accR, 0);
            ringGrad.addColorStop(0.0, 'rgba(168,85,247,0.1)');
            ringGrad.addColorStop(0.24, `rgba(192,132,252,${(0.55 * rAmt).toFixed(3)})`);
            ringGrad.addColorStop(0.62, `rgba(251,191,36,${(0.95 * rAmt).toFixed(3)})`);
            ringGrad.addColorStop(0.84, `rgba(232,121,249,${(0.62 * rAmt).toFixed(3)})`);
            ringGrad.addColorStop(1.0, 'rgba(168,85,247,0)');
            ctx.strokeStyle = ringGrad;
            ctx.lineWidth = p.compact ? 2.2 : 4.6;
            ctx.shadowColor = '#c084fc';
            ctx.shadowBlur = p.compact ? 6 : 16;
            ctx.beginPath();
            ctx.arc(0, 0, accR, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }

        // ---------------------------------------------------------------------
        // LAYER 2L: RANK IV · AETHER (Crystalline Depth — WebGL2 primary!)
        // Deprecated old Kotodama pearl gradient & spirit motes completely.
        // Lightweight Canvas2D crystal-facet fallback renders ONLY when WebGL2
        // is unavailable (e.g. tiny badge or saturated context pool).
        // ---------------------------------------------------------------------
        if (passAuraId === 'kotodama' && tl.kotodama >= 0.7 && !p.aetherLive) {
          const aTier = tl.kotodama;
          const aAmt = Math.min(1, (aTier - 0.5) / 3.5);
          const px = ptr.curX * p.width * 0.04;
          const py = ptr.curY * p.height * 0.04;
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          const shards: Array<Array<[number, number]>> = [
            [
              [p.width * 0.72 + px, p.height * 0.12 + py],
              [p.width * 0.88 + px, p.height * 0.22 + py],
              [p.width * 0.78 + px, p.height * 0.37 + py],
              [p.width * 0.64 + px, p.height * 0.26 + py],
            ],
            [
              [p.width * 0.14 - px, p.height * 0.62 - py],
              [p.width * 0.28 - px, p.height * 0.72 - py],
              [p.width * 0.20 - px, p.height * 0.86 - py],
              [p.width * 0.08 - px, p.height * 0.74 - py],
            ],
          ];
          for (const pts of shards) {
            ctx.beginPath();
            pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
            ctx.closePath();
            ctx.fillStyle = `rgba(186, 230, 253, ${(0.08 * aAmt).toFixed(3)})`;
            ctx.fill();
            ctx.strokeStyle = `rgba(224, 242, 254, ${(0.52 * aAmt).toFixed(3)})`;
            ctx.lineWidth = p.compact ? 0.7 : 1.0;
            ctx.stroke();
          }
          ctx.restore();
        }

        // ---------------------------------------------------------------------
        // LAYER 2M: RANK V · CELESTIAL 「極」 (Luxury Stock + Diffraction Foil)
        // ---------------------------------------------------------------------
        if (passAuraId === 'celestial' && tl.celestial >= 0.7 && p.tuning.metallicReflection > 0.04) {
          const cTier = tl.celestial;
          const hAmt = Math.min(1.15, ((cTier - 0.5) / 3.6) * p.tuning.metallicReflection);
          const tiltShift = (ptr.curX * 0.72 + ptr.curY * 0.42) * p.width;

          // Deepen obsidian luxury stock subtly behind diffraction foil
          ctx.save();
          ctx.fillStyle = 'rgba(4, 4, 8, 0.36)';
          ctx.fillRect(0, 0, p.width, p.height);
          ctx.restore();

          // Etched guilloche diffraction ridges
          ctx.save();
          ctx.globalCompositeOperation = 'overlay';
          ctx.globalAlpha = Math.min(0.62, 0.42 * hAmt);
          ctx.drawImage(holoTexCv, 0, 0, p.width, p.height);
          ctx.restore();

          // Multi-band diagonal rainbow diffraction sweep
          ctx.save();
          ctx.globalCompositeOperation = 'color-dodge';
          const beam = ctx.createLinearGradient(
            -p.width * 0.42 + tiltShift,
            -p.height * 0.14,
            p.width * 1.42 + tiltShift,
            p.height * 1.14
          );
          beam.addColorStop(0.0, 'rgba(0,0,0,0)');
          beam.addColorStop(0.18, `rgba(${Math.round(rb1[0])},${Math.round(rb1[1])},${Math.round(rb1[2])},${(0.4 * hAmt).toFixed(3)})`);
          beam.addColorStop(0.36, `rgba(${Math.round(rb2[0])},${Math.round(rb2[1])},${Math.round(rb2[2])},${(0.5 * hAmt).toFixed(3)})`);
          beam.addColorStop(0.5, `rgba(255,255,255,${Math.min(0.76, 0.44 * hAmt).toFixed(3)})`);
          beam.addColorStop(0.65, `rgba(${Math.round(rb3[0])},${Math.round(rb3[1])},${Math.round(rb3[2])},${(0.52 * hAmt).toFixed(3)})`);
          beam.addColorStop(0.82, `rgba(${Math.round(rb4[0])},${Math.round(rb4[1])},${Math.round(rb4[2])},${(0.42 * hAmt).toFixed(3)})`);
          beam.addColorStop(1.0, 'rgba(0,0,0,0)');
          ctx.fillStyle = beam;
          ctx.fillRect(0, 0, p.width, p.height);
          ctx.restore();

          // Prismatic corner crystal facets (T3+)
          if (cTier >= 2.6 && !p.isBadge && !p.compact) {
            const shardAmt = Math.min(1, (cTier - 2.4) / 2.2) * hAmt;
            const facets: Array<{ pts: Array<[number, number]>; col: RGB }> = [
              { pts: [[10, 10], [64, 10], [26, 48]], col: rb1 },
              { pts: [[p.width - 10, 10], [p.width - 68, 10], [p.width - 30, 48]], col: rb2 },
              { pts: [[10, p.height - 10], [68, p.height - 10], [30, p.height - 50]], col: rb3 },
              { pts: [[p.width - 10, p.height - 10], [p.width - 70, p.height - 10], [p.width - 32, p.height - 52]], col: rb4 },
            ];
            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            facets.forEach((f, fi) => {
              const flash = 0.4 + 0.6 * Math.abs(Math.sin(ptr.curX * 2.5 + ptr.curY * 1.8 + fi * 1.1 + a.phase * 0.7));
              ctx.beginPath();
              f.pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
              ctx.closePath();
              ctx.fillStyle = `rgba(${Math.round(f.col[0])},${Math.round(f.col[1])},${Math.round(f.col[2])},${(0.22 * shardAmt * flash).toFixed(3)})`;
              ctx.fill();
              ctx.strokeStyle = `rgba(255,255,255,${(0.42 * shardAmt * flash).toFixed(3)})`;
              ctx.lineWidth = 0.85;
              ctx.stroke();
            });
            ctx.restore();
          }
        }

        // LAYER 2M-2: RANK II · REDSHIFT ANAMORPHIC FLARE (when ranked behind front/kanji)
        if (
          passAuraId === 'redshift' &&
          bucketCtx !== upperCtx &&
          tl.redshift >= 1.1 &&
          p.tuning.lensFlareIntensity > 0.05
        ) {
          const rTier = tl.redshift;
          const fStr = Math.min(1, (rTier - 0.9) / 3.0) * p.tuning.lensFlareIntensity;
          const fx = cx + ptr.curX * p.width * 0.2;
          const fy = cy - p.height * 0.13 + ptr.curY * p.height * 0.1;
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          const streakW = p.width * (0.94 + fStr * 0.22);
          const streakH = Math.max(1.5, (p.compact ? 2.6 : 6.2) * fStr);
          const streakGrad = ctx.createLinearGradient(fx - streakW * 0.5, fy, fx + streakW * 0.5, fy);
          streakGrad.addColorStop(0, 'rgba(0,0,0,0)');
          streakGrad.addColorStop(0.32, `rgba(255, 86, 140, ${(0.34 * fStr).toFixed(3)})`);
          streakGrad.addColorStop(0.5, `rgba(255, 255, 255, ${Math.min(0.95, 0.74 * fStr).toFixed(3)})`);
          streakGrad.addColorStop(0.68, `rgba(255, 86, 140, ${(0.34 * fStr).toFixed(3)})`);
          streakGrad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = streakGrad;
          ctx.beginPath();
          ctx.ellipse(fx, fy, streakW * 0.5, streakH * 0.5, 0, 0, Math.PI * 2);
          ctx.fill();
          const starR = Math.max(2, (p.compact ? 10 : 24) * fStr);
          const sg = ctx.createRadialGradient(fx, fy, 0, fx, fy, starR);
          sg.addColorStop(0, `rgba(255,255,255,${Math.min(0.95, 0.85 * fStr).toFixed(3)})`);
          sg.addColorStop(0.35, `rgba(244,63,94,${(0.45 * fStr).toFixed(3)})`);
          sg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(fx, fy, starR, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
          } // end passAuraId loop
          ctx.restore(); // close per-Aura FX intensity scope for this bucket
        } // end motifBuckets loop

        if (midCtx) midCtx.restore();
        if (upperCtx) upperCtx.restore();
        ctx = baseCtx;

        // ---------------------------------------------------------------------
        // LAYER 2N: T4+ DIRECTIONAL SPECULAR TILT-LIGHT (Grain Light Card!)
        // ---------------------------------------------------------------------
        if (maxLvl >= 3.5 && !p.isBadge) {
          const sAmt = Math.min(0.32, ((maxLvl - 3.3) / 1.7) * 0.24);
          const lx = cx + ptr.curX * p.width * 0.55;
          const ly = cy + ptr.curY * p.height * 0.55;
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          const tiltLight = ctx.createRadialGradient(lx, ly, 0, lx, ly, p.width * 0.72);
          tiltLight.addColorStop(0, `rgba(255, 255, 255, ${sAmt.toFixed(3)})`);
          tiltLight.addColorStop(0.45, `rgba(${accentRgb[0]}, ${accentRgb[1]}, ${accentRgb[2]}, ${(sAmt * 0.45).toFixed(3)})`);
          tiltLight.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = tiltLight;
          ctx.fillRect(0, 0, p.width, p.height);
          ctx.restore();
        }

        // Optional minimal metadata text (when minimalCard is false)
        if (!p.tuning.minimalCard && !p.compact) {
          const rounded = Math.round(maxLvl) as EvolutionTier;
          const tierObj = EVOLUTION_TIERS[rounded] ?? EVOLUTION_TIERS[0];
          ctx.font = `500 9.5px ${UI_STACK}`;
          ctx.fillStyle = isUnknown ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.82)';
          ctx.fillText(`T${rounded} · ${tierObj.name.toUpperCase()}`, 18, 26);
          if (p.meaning) {
            ctx.font = `400 10.5px ${UI_STACK}`;
            ctx.fillStyle = isUnknown ? 'rgba(255,255,255,0.34)' : 'rgba(255,255,255,0.72)';
            ctx.fillText(p.meaning.slice(0, 26), 18, 41);
          }
          const activeLabels = getActiveEssences(p.tiers)
            .sort((x, y) => y.tier - x.tier)
            .slice(0, 2)
            .map((x) => `${CONDENSED_ESSENCES[x.id].name} T${x.tier}`)
            .join(' · ');
          ctx.font = `400 9.5px ${UI_STACK}`;
          ctx.fillStyle = isUnknown ? 'rgba(255,255,255,0.32)' : 'rgba(255,255,255,0.76)';
          ctx.fillText(p.reading ? `${p.reading} · ${activeLabels || 'Unearned'}` : activeLabels || 'Unearned', 18, p.height - 18);
        }

        // Redirect Layer 3 (exact kanji + ALL stacked Aura font effects) and Layer 4 onto
        // the transparent foreground canvas (zIndex: 50) whenever ANY WebGL2 layer or ordered
        // mid/upper motif canvas sits above Layer 1 so kanji stays 100% razor-legible!
        const useFgLayer = Boolean(
          fgCanvasRef.current &&
            ((p.bhLive && tl.singularity >= 0.6) ||
              (p.aetherLive && tl.kotodama >= 0.7) ||
              (isKintsugiMode && p.kintsugiLive && tl.eclipse >= 0.7) ||
              (p.mercLive && tl.mercury >= 0.7) ||
              framePlan.canvas2dMidAuras.length > 0 ||
              framePlan.canvas2dFrontAuras.length > 0)
        );
        if (useFgLayer && fgCanvasRef.current) {
          const fgCv = fgCanvasRef.current;
          if (fgCv.width !== cw || fgCv.height !== ch) {
            fgCv.width = cw;
            fgCv.height = ch;
          }
          const fgCtx = fgCv.getContext('2d');
          if (fgCtx) {
            // Release background clip before switching contexts
            ctx.restore();
            fgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
            fgCtx.clearRect(0, 0, p.width, p.height);
            fgCtx.save();
            fgCtx.beginPath();
            fgCtx.roundRect(0, 0, p.width, p.height, radius);
            fgCtx.clip();
            ctx = fgCtx;
          }
        } else if (fgCanvasRef.current) {
          const fgCv = fgCanvasRef.current;
          const fgCtx = fgCv.getContext('2d');
          if (fgCtx) {
            fgCtx.setTransform(1, 0, 0, 1, 0, 0);
            fgCtx.clearRect(0, 0, fgCv.width, fgCv.height);
          }
        }

        // ---------------------------------------------------------------------
        // LAYER 3: KANJI TYPOGRAPHY (CRISP READABLE AT EVERY STAGE T0..T5!)
        // ---------------------------------------------------------------------
        const glyph = p.char || '極';
        const glyphLen = Array.from(glyph).length;
        const fontSize = glyphLen >= 2 ? p.width * 0.34 : p.width * 0.45;
        ctx.save();
        ctx.font = `600 ${fontSize}px ${KANJI_STACK}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const hollowAlpha = activeCount === 0 ? 1 : Math.max(0, 1 - maxLvl * 1.25);
        const fillAlpha = activeCount === 0 ? 0 : Math.min(1, maxLvl * 1.25);
        const blurScale = p.compact ? 0.44 : 1;

        const rawNeon =
          maxLvl <= 0.4
            ? 0
            : maxLvl < 2
              ? ((maxLvl - 0.4) / 1.6) * 0.32
              : maxLvl < 3
                ? 0.32 + (maxLvl - 2) * 0.42
                : maxLvl < 4
                  ? 0.74 + (maxLvl - 3) * 0.44
                  : 1.18 + (maxLvl - 4) * 0.48;
        const neon = rawNeon * p.tuning.neonGlow;

        // Quasar RGB chromatic aberration split
        if (fillAlpha > 0.1 && tl.quasar >= 1.6 && p.tuning.chromaticAberration > 0.05) {
          const cStr = Math.min(1, (tl.quasar - 1.4) / 2.8) * p.tuning.chromaticAberration;
          const jitter = p.reducedMotion ? 1 : 1 + 0.34 * Math.sin(a.phase * 4.0) + 0.16 * Math.sin(a.phase * 11.2);
          const offX = (p.compact ? 1.5 : 3.8) * cStr * jitter;
          const offY = (p.compact ? 0.5 : 1.2) * cStr * Math.cos(a.phase * 3.0);
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          ctx.globalAlpha = fillAlpha * Math.min(0.84, 0.58 * cStr);
          ctx.fillStyle = '#00f5ff';
          ctx.shadowColor = '#00f5ff';
          ctx.shadowBlur = 8 * blurScale;
          ctx.fillText(glyph, cx - offX, cy - offY);
          ctx.fillStyle = '#ff2a85';
          ctx.shadowColor = '#ff2a85';
          ctx.fillText(glyph, cx + offX, cy + offY);
          ctx.restore();
        }

        const hasRainbowNeon = tl.celestial >= 1.5;
        const isMercuryFontTierActive =
          tl.mercury >= 0.7 && (!gc.applyGlobally || gc.auras.mercury.enabled);
        const mFontTierKey = Math.min(5, Math.max(1, Math.round(tl.mercury || 1))) as AuraTierKey;
        const mFontCfg: MercuryFontParams | null = isMercuryFontTierActive
          ? gc.applyGlobally
            ? (gc.auras.mercury.tiers[mFontTierKey].mercuryFont ??
              createDefaultMercuryFontParams(mFontTierKey))
            : createDefaultMercuryFontParams(mFontTierKey)
          : null;
        const useMetallicKanjiFont = Boolean(
          mFontCfg && mFontCfg.enabled && mFontCfg.intensity > 0.01
        );
        const isPureSumi = tl.sumi >= 2.0 && tl.sumi >= maxLvl - 0.5 && !hasRainbowNeon;

        if (fillAlpha > 0.01) {
          if (useMetallicKanjiFont && mFontCfg) {
            // =================================================================
            // MERCURY METALLIC KANJI FONT (Independent from Plate & Bevel!)
            // Full slider parity: Intensity, Metalness, Roughness, Blur,
            // Grayscale, Warp, Warp Scale, Bevel, Shine, Glare, Antialiasing,
            // Ambient Drift Speed, Shadow Depth, and Independent Metal Tint.
            // =================================================================
            const mf = mFontCfg;
            const lumScale = Math.max(0, Math.min(3.0, mf.intensity));
            const metal = Math.max(0, Math.min(1, mf.metalness));
            const rough = Math.max(0, Math.min(1, mf.roughness));
            const gray = Math.max(0, Math.min(1, mf.grayscale ?? 0));
            const blurPx = Math.max(0, Math.min(40, mf.blurStrength ?? 6));
            const warpAmt = Math.max(0, Math.min(2.0, mf.warp ?? 0));
            const warpSc = Math.max(0.2, Math.min(4.0, mf.warpScale ?? 1.8));
            const aaMult = Math.max(0.5, Math.min(4.0, mf.antialiasing ?? 2.0));
            const fSpeed = Math.max(0, Math.min(3.0, mf.speed ?? 1.0));
            const bevPx = (mf.bevel / 16) * (p.compact ? 2.2 : 4.8);
            const tintRgb = hexToRgb(mf.tintHex);
            const tStr = Math.max(0, Math.min(1, mf.tintStrength));
            const auraBlend = Math.max(0, Math.min(1, mf.auraBlend ?? 0.75));
            const hasSolarisOnlyFuse =
              !hasRainbowNeon &&
              !hasVisibleMeshAura &&
              tl.solaris >= 1 &&
              (!gc.applyGlobally || gc.auras.solaris.enabled);
            const solarisFuseRgb: RGB = hasSolarisOnlyFuse
              ? hexToRgb(
                  gc.auras.solaris.tiers[
                    Math.min(5, Math.max(1, Math.round(tl.solaris))) as AuraTierKey
                  ].hex
                )
              : accentRgb;
            const hasAuraColorToFuse =
              hasRainbowNeon || hasVisibleMeshAura || hasSolarisOnlyFuse;
            const effAuraBlend = hasAuraColorToFuse ? auraBlend : 0;
            const fontPhase = a.phase * fSpeed;

            const tintMix = (base: RGB): string => {
              const tinted: RGB = [
                Math.min(255, Math.round(base[0] * (0.28 + (tintRgb[0] / 255) * 0.92))),
                Math.min(255, Math.round(base[1] * (0.28 + (tintRgb[1] / 255) * 0.92))),
                Math.min(255, Math.round(base[2] * (0.28 + (tintRgb[2] / 255) * 0.92))),
              ];
              let m = mixRgb(base, tinted, tStr);
              // When Aura Blend > 0 and stacked with other Auras, shift metallic tone smoothly toward active Aura hues
              if (effAuraBlend > 0.01) {
                const fusionTint = hasRainbowNeon
                  ? mixRgb(rb1, rb2, 0.5)
                  : hasSolarisOnlyFuse
                    ? solarisFuseRgb
                    : mixRgb(secRgb, accentRgb, 0.55);
                const auraTinted: RGB = [
                  Math.min(255, Math.round(m[0] * (0.36 + (fusionTint[0] / 255) * 0.92))),
                  Math.min(255, Math.round(m[1] * (0.36 + (fusionTint[1] / 255) * 0.92))),
                  Math.min(255, Math.round(m[2] * (0.36 + (fusionTint[2] / 255) * 0.92))),
                ];
                m = mixRgb(m, auraTinted, effAuraBlend * 0.72);
              }
              const luma = 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2];
              const desat: RGB = [
                m[0] + (luma - m[0]) * gray,
                m[1] + (luma - m[1]) * gray,
                m[2] + (luma - m[2]) * gray,
              ];
              const gain = Math.min(1.65, 0.45 + lumScale * 0.55);
              return `rgb(${Math.min(255, Math.round(desat[0] * gain))},${Math.min(
                255,
                Math.round(desat[1] * gain)
              )},${Math.min(255, Math.round(desat[2] * gain))})`;
            };

            // 1. Restrained stacked-Aura back glow (always renders behind kanji — including behind zIndex:4 WebGL2 kanji!)
            if (!isPureSumi && neon > 0.1) {
              if (hasRainbowNeon && effAuraBlend > 0.05) {
                const pAmt = Math.min(1, (tl.celestial - 1.2) / 2.6) * (0.45 + effAuraBlend * 0.55);
                ctx.save();
                ctx.globalAlpha = fillAlpha * pAmt * 0.82;
                ctx.shadowColor = rgbToHex(rb1);
                ctx.shadowBlur = (16 + neon * 26) * blurScale;
                ctx.fillStyle = rgbToHex(rb1);
                ctx.fillText(glyph, cx - 1.4 * blurScale, cy);
                ctx.shadowColor = rgbToHex(rb2);
                ctx.fillStyle = rgbToHex(rb2);
                ctx.fillText(glyph, cx + 1.4 * blurScale, cy);
                ctx.restore();
              } else if (hasVisibleMeshAura) {
                ctx.save();
                ctx.globalAlpha = fillAlpha * (0.45 + effAuraBlend * 0.45);
                ctx.shadowColor = `rgba(${accentRgb[0]},${accentRgb[1]},${accentRgb[2]},${Math.min(0.92, 0.44 + neon * 0.3).toFixed(3)})`;
                ctx.shadowBlur = (12 + neon * 24) * blurScale;
                ctx.fillStyle = `rgba(${accentRgb[0]},${accentRgb[1]},${accentRgb[2]},0.24)`;
                ctx.fillText(glyph, cx, cy);
                ctx.restore();
              }
            }

            // When Mercury's unified WebGL2 engine is live AND mounted, Pass 1 of
            // MercuryReflectivePlateCanvas renders the metallic kanji + 3D SDF bevel
            // normals + 3D studio reflection + physical SDF drop shadow at zIndex: 4!
            // Keep the Canvas2D block ONLY as a graceful fallback if WebGL2 is unavailable
            // or during brief T1->T0 unmount lerp transitions.
            const useWebglKanjiFont =
              p.mercLive &&
              !p.isBadge &&
              (p.tiers.mercury ?? 0) >= 1 &&
              (!gc.applyGlobally || gc.auras.mercury.enabled);
            if (!useWebglKanjiFont) {
              // 2. Sculpted 3D engraved drop shadow opposite pointer light (fallback only)
              if (mf.shadowDepth > 0.02) {
                const shX = (1.5 - ptr.curX * 1.8) * mf.shadowDepth * blurScale;
                const shY = (2.4 - ptr.curY * 1.6) * mf.shadowDepth * blurScale;
                ctx.save();
                ctx.globalAlpha = fillAlpha * Math.min(0.88, 0.48 + mf.shadowDepth * 0.22);
                ctx.fillStyle = '#020206';
                ctx.shadowColor = 'rgba(0,0,0,0.88)';
                ctx.shadowBlur = (5 + mf.shadowDepth * 6) * blurScale;
                ctx.fillText(glyph, cx + shX, cy + shY);
                ctx.restore();
              }

              // 3. 3D Embossed Chisel Bevel (fallback only)
              if (bevPx > 0.12) {
                const lx = (ptr.curX * 0.65 - 0.55) * bevPx;
                const ly = (ptr.curY * 0.65 - 0.65) * bevPx;
                const bevFeather = aaMult > 1.2 ? (aaMult - 1.0) * 0.55 * blurScale : 0;
                ctx.save();
                if (bevFeather > 0.05 && 'filter' in ctx) {
                  ctx.filter = `blur(${bevFeather.toFixed(2)}px)`;
                }
                ctx.globalAlpha = fillAlpha * Math.min(0.9, 0.55 + metal * 0.35);
                ctx.fillStyle = tintMix([22, 26, 36]);
                ctx.fillText(glyph, cx - lx * 0.9, cy - ly * 0.9);
                ctx.globalAlpha = fillAlpha * Math.min(0.96, (0.48 + metal * 0.48) * Math.min(1.35, lumScale));
                ctx.fillStyle = tintMix([248, 251, 255]);
                ctx.fillText(glyph, cx + lx * 0.72, cy + ly * 0.72);
                ctx.restore();
              }

              // 4. Offscreen masked liquid-chrome / brushed-metal interior (fallback only)
              if (!glyphCanvasRef.current) {
                glyphCanvasRef.current = document.createElement('canvas');
              }
              const gCv = glyphCanvasRef.current;
              if (gCv.width !== cw || gCv.height !== ch) {
                gCv.width = cw;
                gCv.height = ch;
              }
              const gCtx = gCv.getContext('2d');
              if (gCtx) {
                gCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
                gCtx.clearRect(0, 0, p.width, p.height);
                gCtx.font = `600 ${fontSize}px ${KANJI_STACK}`;
                gCtx.textAlign = 'center';
                gCtx.textBaseline = 'middle';

                gCtx.globalCompositeOperation = 'source-over';
                gCtx.fillStyle = '#ffffff';
                gCtx.fillText(glyph, cx, cy);

                gCtx.globalCompositeOperation = 'source-atop';

                gCtx.save();
                const reflBlurPx = (blurPx / 40) * (p.compact ? 6.5 : 14.0);
                if (reflBlurPx > 0.15 && 'filter' in gCtx) {
                  gCtx.filter = `blur(${reflBlurPx.toFixed(2)}px)`;
                }

                const shiftX = ptr.curX * fontSize * 0.34;
                const shiftY = ptr.curY * fontSize * 0.24;
                const baseGrad = gCtx.createLinearGradient(
                  cx - fontSize * 0.42 + shiftX,
                  cy - fontSize * 0.56 + shiftY,
                  cx + fontSize * 0.42 + shiftX,
                  cy + fontSize * 0.56 + shiftY
                );
                const darkTrough = Math.round(218 - metal * 168 * (1 - rough * 0.25));
                const midTone = Math.round(224 - metal * 74);
                const skyPeak = Math.min(242, Math.round(234 + metal * 8));
                const bounceTone = Math.round(214 - metal * 60);

                baseGrad.addColorStop(0.0, tintMix([midTone, midTone + 6, Math.min(255, midTone + 14)]));
                baseGrad.addColorStop(0.26, tintMix([skyPeak, skyPeak, Math.min(255, skyPeak + 8)]));
                baseGrad.addColorStop(0.47, tintMix([darkTrough, darkTrough + 6, darkTrough + 16]));
                baseGrad.addColorStop(0.57, tintMix([Math.min(255, darkTrough + 36), Math.min(255, darkTrough + 44), Math.min(255, darkTrough + 58)]));
                baseGrad.addColorStop(0.76, tintMix([skyPeak, skyPeak, Math.min(255, skyPeak + 8)]));
                baseGrad.addColorStop(1.0, tintMix([bounceTone, bounceTone + 6, Math.min(255, bounceTone + 12)]));
                gCtx.fillStyle = baseGrad;
                gCtx.fillRect(0, 0, p.width, p.height);

                if (effAuraBlend > 0.01 && gray < 0.99) {
                  const blendStrength = effAuraBlend * (1 - gray);
                  gCtx.save();
                  if (hasRainbowNeon) {
                    gCtx.globalCompositeOperation = 'source-atop';
                    const rbGrad = gCtx.createLinearGradient(
                      cx - fontSize * 0.55 + ptr.curX * 26,
                      cy - fontSize * 0.5,
                      cx + fontSize * 0.55 + ptr.curX * 26,
                      cy + fontSize * 0.5
                    );
                    rbGrad.addColorStop(0.0, rgbToHex(rb1));
                    rbGrad.addColorStop(0.5, rgbToHex(rb2));
                    rbGrad.addColorStop(1.0, rgbToHex(rb3));
                    gCtx.globalAlpha = Math.min(0.88, blendStrength * 0.78);
                    gCtx.fillStyle = rbGrad;
                    gCtx.fillRect(0, 0, p.width, p.height);

                    gCtx.globalCompositeOperation = 'hard-light';
                    gCtx.globalAlpha = Math.min(0.55, blendStrength * 0.42);
                    gCtx.fillStyle = baseGrad;
                    gCtx.fillRect(0, 0, p.width, p.height);
                  } else if (hasSolarisOnlyFuse) {
                    const sGrad = gCtx.createLinearGradient(
                      cx - fontSize * 0.45 + ptr.curX * 22,
                      cy - fontSize * 0.45,
                      cx + fontSize * 0.45 + ptr.curX * 22,
                      cy + fontSize * 0.45
                    );
                    sGrad.addColorStop(0.0, rgbToHex(mixRgb([255, 255, 255], solarisFuseRgb, 0.8)));
                    sGrad.addColorStop(0.5, rgbToHex(solarisFuseRgb));
                    sGrad.addColorStop(1.0, rgbToHex(mixRgb([120, 60, 20], solarisFuseRgb, 0.72)));
                    gCtx.globalCompositeOperation = 'multiply';
                    gCtx.globalAlpha = Math.min(0.92, blendStrength * 0.82);
                    gCtx.fillStyle = sGrad;
                    gCtx.fillRect(0, 0, p.width, p.height);

                    gCtx.globalCompositeOperation = 'source-atop';
                    gCtx.globalAlpha = Math.min(0.55, blendStrength * 0.45);
                    gCtx.fillStyle = sGrad;
                    gCtx.fillRect(0, 0, p.width, p.height);
                  } else if (hasVisibleMeshAura && meshCv.width > 0 && meshCv.height > 0) {
                    gCtx.globalCompositeOperation = 'source-atop';
                    gCtx.globalAlpha = Math.min(0.84, blendStrength * 0.68);
                    gCtx.drawImage(meshCv, 0, 0, p.width, p.height);

                    const auraGrad = gCtx.createLinearGradient(
                      cx - fontSize * 0.45 + ptr.curX * 22,
                      cy - fontSize * 0.45,
                      cx + fontSize * 0.45 + ptr.curX * 22,
                      cy + fontSize * 0.45
                    );
                    auraGrad.addColorStop(0, rgbToHex(mixRgb([255, 255, 255], secRgb, 0.85)));
                    auraGrad.addColorStop(1, rgbToHex(mixRgb([255, 255, 255], accentRgb, 0.92)));
                    gCtx.globalCompositeOperation = 'multiply';
                    gCtx.globalAlpha = Math.min(0.82, blendStrength * 0.68);
                    gCtx.fillStyle = auraGrad;
                    gCtx.fillRect(0, 0, p.width, p.height);

                    gCtx.globalCompositeOperation = 'hard-light';
                    gCtx.globalAlpha = Math.min(0.45, blendStrength * 0.36);
                    gCtx.fillStyle = baseGrad;
                    gCtx.fillRect(0, 0, p.width, p.height);
                  }

                  if ('filter' in gCtx) gCtx.filter = 'none';
                  gCtx.globalCompositeOperation = 'destination-in';
                  gCtx.globalAlpha = 1;
                  gCtx.fillStyle = '#ffffff';
                  gCtx.fillText(glyph, cx, cy);
                  gCtx.restore();
                }

                if (warpAmt > 0.03) {
                  const bands = Math.max(2, Math.min(7, Math.round(6 / warpSc)));
                  const amp = fontSize * 0.095 * warpAmt;
                  const yMin = cy - fontSize * 0.62;
                  const yMax = cy + fontSize * 0.62;
                  const bandSpan = (yMax - yMin) / bands;
                  gCtx.save();
                  gCtx.globalCompositeOperation = 'source-atop';
                  for (let b = 0; b < bands; b++) {
                    const by = yMin + (b + 0.5) * bandSpan;
                    const ph = fontPhase * 0.9 + b * 1.45 + ptr.curX * 1.6;
                    gCtx.beginPath();
                    const xStart = cx - fontSize * 0.65;
                    const xEnd = cx + fontSize * 0.65;
                    const segs = 10;
                    for (let s = 0; s <= segs; s++) {
                      const t = s / segs;
                      const px = xStart + (xEnd - xStart) * t;
                      const wy =
                        by +
                        Math.sin(t * Math.PI * (1.8 / Math.max(0.45, warpSc * 0.65)) + ph) * amp * 0.6 +
                        Math.cos(t * Math.PI * 2.4 - ph * 0.7) * amp * 0.3;
                      if (s === 0) gCtx.moveTo(px, wy);
                      else gCtx.lineTo(px, wy);
                    }
                    const wAlpha = Math.min(0.48, 0.14 + warpAmt * 0.16) * (0.35 + metal * 0.65);
                    gCtx.lineWidth = Math.max(2, bandSpan * (0.28 + blurPx * 0.008));
                    gCtx.lineCap = 'round';
                    gCtx.strokeStyle =
                      b % 2 === 0
                        ? `rgba(255,255,255,${wAlpha.toFixed(3)})`
                        : `rgba(8,10,18,${(wAlpha * 0.9).toFixed(3)})`;
                    gCtx.stroke();
                  }
                  gCtx.restore();
                }

                if (rough > 0.04) {
                  gCtx.save();
                  const stepY = p.compact ? 2.2 : 1.5;
                  const yStart = Math.max(0, Math.floor(cy - fontSize * 0.62));
                  const yEnd = Math.min(p.height, Math.ceil(cy + fontSize * 0.62));
                  for (let y = yStart; y < yEnd; y += stepY) {
                    const n = Math.sin(y * 12.9898 + 4.1414) * 43758.5453;
                    const f = n - Math.floor(n);
                    const aLine = (0.04 + f * 0.2) * rough * (0.35 + metal * 0.65);
                    gCtx.fillStyle =
                      f > 0.5
                        ? `rgba(255,255,255,${aLine.toFixed(3)})`
                        : `rgba(8,10,16,${(aLine * 1.15).toFixed(3)})`;
                    gCtx.fillRect(cx - fontSize * 0.68, y, fontSize * 1.36, 0.9);
                  }
                  gCtx.restore();
                }

                if (mf.shine > 0.02) {
                  const sweepShift = (ptr.curX * 0.58 + Math.sin(fontPhase * 0.65) * 0.28) * fontSize;
                  const bandHalf = fontSize * (0.14 + rough * 0.28);
                  const shGrad = gCtx.createLinearGradient(
                    cx + sweepShift - bandHalf,
                    cy - fontSize * 0.55,
                    cx + sweepShift + bandHalf,
                    cy + fontSize * 0.55
                  );
                  const shAlpha = Math.min(0.95, mf.shine * 0.38 * (0.35 + metal * 0.65) * Math.min(1.8, lumScale));
                  shGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
                  shGrad.addColorStop(0.42, `rgba(255,255,255,${(shAlpha * 0.52).toFixed(3)})`);
                  shGrad.addColorStop(0.5, `rgba(255,255,255,${shAlpha.toFixed(3)})`);
                  shGrad.addColorStop(0.58, `rgba(255,255,255,${(shAlpha * 0.52).toFixed(3)})`);
                  shGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
                  gCtx.fillStyle = shGrad;
                  gCtx.fillRect(0, 0, p.width, p.height);
                }

                if (mf.glare > 0.02) {
                  const gx = cx + ptr.curX * fontSize * 0.42;
                  const gy = cy + ptr.curY * fontSize * 0.42;
                  const gr = fontSize * (0.28 + rough * 0.34);
                  const gGrad = gCtx.createRadialGradient(gx, gy, 0, gx, gy, gr);
                  const glAlpha = Math.min(0.96, mf.glare * 0.78 * (0.3 + metal * 0.7) * Math.min(1.8, lumScale));
                  gGrad.addColorStop(0.0, `rgba(255,255,255,${glAlpha.toFixed(3)})`);
                  gGrad.addColorStop(0.45, `rgba(226,232,240,${(glAlpha * 0.34).toFixed(3)})`);
                  gGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
                  gCtx.fillStyle = gGrad;
                  gCtx.fillRect(0, 0, p.width, p.height);
                }

                gCtx.restore();
                gCtx.globalCompositeOperation = 'source-over';

                ctx.save();
                ctx.globalAlpha = fillAlpha;
                ctx.drawImage(gCv, 0, 0, p.width, p.height);

                if (mf.bevel > 0.25 && !p.isBadge) {
                  const rimFeather = (aaMult - 0.5) * 0.22 * blurScale;
                  if (rimFeather > 0.08 && 'filter' in ctx) {
                    ctx.filter = `blur(${rimFeather.toFixed(2)}px)`;
                  }
                  ctx.lineWidth = (p.compact ? 0.45 : 0.75) + (mf.bevel / 16) * (p.compact ? 0.55 : 1.05);
                  ctx.strokeStyle = `rgba(255,255,255,${Math.min(0.82, (0.18 + (mf.bevel / 16) * 0.52) * (0.35 + metal * 0.65)).toFixed(3)})`;
                  ctx.strokeText(glyph, cx, cy);
                }
                ctx.restore();
              }
            }
          } else {
            // Subtle physical engraved drop shadow for Sumi, Eclipse & T4+
            if (isPureSumi || maxLvl >= 3.5) {
              ctx.save();
              ctx.globalAlpha = fillAlpha * 0.68;
              ctx.fillStyle = '#020205';
              ctx.fillText(glyph, cx + 1.4 * blurScale, cy + 2.0 * blurScale);
              ctx.restore();
            }

            // Restrained back glow (kept off Sumi so it stays tactile ink!)
            if (!isPureSumi && neon > 0.1) {
              if (hasRainbowNeon) {
                const pAmt = Math.min(1, (tl.celestial - 1.2) / 2.6);
                ctx.save();
                ctx.globalAlpha = fillAlpha * pAmt * 0.85;
                ctx.shadowColor = rgbToHex(rb1);
                ctx.shadowBlur = (18 + neon * 28) * blurScale;
                ctx.fillStyle = rgbToHex(rb1);
                ctx.fillText(glyph, cx - 1.4 * blurScale, cy);
                ctx.shadowColor = rgbToHex(rb2);
                ctx.fillStyle = rgbToHex(rb2);
                ctx.fillText(glyph, cx + 1.4 * blurScale, cy);
                ctx.restore();
              } else {
                ctx.save();
                ctx.globalAlpha = fillAlpha;
                ctx.shadowColor = `rgba(${accentRgb[0]},${accentRgb[1]},${accentRgb[2]},${Math.min(0.95, 0.54 + neon * 0.32).toFixed(3)})`;
                ctx.shadowBlur = (14 + neon * 26) * blurScale;
                ctx.fillStyle = `rgba(${accentRgb[0]},${accentRgb[1]},${accentRgb[2]},${Math.min(0.84, 0.24 + neon * 0.3).toFixed(3)})`;
                ctx.fillText(glyph, cx, cy);
                ctx.restore();
              }
            }

            // Main crisp glyph fill
            ctx.save();
            ctx.globalAlpha = fillAlpha;
            const kGrad = ctx.createLinearGradient(
              cx - fontSize * 0.45 + ptr.curX * 22,
              cy - fontSize * 0.45,
              cx + fontSize * 0.45 + ptr.curX * 22,
              cy + fontSize * 0.45
            );
            if (hasRainbowNeon && tl.celestial >= 1.8) {
              kGrad.addColorStop(0.0, rgbToHex(mixRgb([255, 255, 255], rb1, 0.68)));
              kGrad.addColorStop(0.32, '#ffffff');
              kGrad.addColorStop(0.6, rgbToHex(mixRgb([255, 255, 255], rb2, 0.64)));
              kGrad.addColorStop(1.0, rgbToHex(mixRgb([255, 255, 255], rb3, 0.72)));
            } else if (isPureSumi) {
              kGrad.addColorStop(0.0, '#faf5ee');
              kGrad.addColorStop(1.0, '#e3d6c8');
            } else if (maxLvl < 1.5) {
              // T1 Flicker: warm ivory ink fill
              kGrad.addColorStop(0.0, '#fffdf9');
              kGrad.addColorStop(1.0, '#e6e2da');
            } else {
              const tintMix = Math.min(0.56, Math.max(0, (maxLvl - 1.3) * 0.14));
              kGrad.addColorStop(0, rgbToHex(mixRgb([255, 255, 255], secRgb, tintMix * 0.65)));
              kGrad.addColorStop(1, rgbToHex(mixRgb([244, 246, 252], accentRgb, tintMix)));
            }
            ctx.fillStyle = kGrad;
            ctx.fillText(glyph, cx, cy);

            // T4+ engraved kanji edge specular catch (Grain Light Card!)
            if (maxLvl >= 3.5 && !p.compact) {
              ctx.shadowBlur = 0;
              ctx.lineWidth = isPureSumi ? 0.6 : 0.9;
              ctx.strokeStyle = hasRainbowNeon
                ? 'rgba(255,255,255,0.72)'
                : `rgba(255,255,255,${(0.28 + Math.abs(ptr.curX) * 0.34).toFixed(3)})`;
              ctx.strokeText(glyph, cx, cy);
            }
            ctx.restore();
          }
        }

        // T0 Unknown: Crisp hollow white hairline contour kanji
        if (hollowAlpha > 0.01) {
          ctx.save();
          ctx.globalAlpha = hollowAlpha * 0.85;
          ctx.lineJoin = 'round';
          ctx.lineWidth = p.tuning.hollowStroke * (p.isBadge ? 0.6 : p.compact ? 0.72 : 0.9);
          ctx.strokeStyle = 'rgba(255,255,255,0.78)';
          ctx.strokeText(glyph, cx, cy);
          ctx.restore();
        }
        ctx.restore();

        // ---------------------------------------------------------------------
        // LAYER 4A: REDSHIFT ANAMORPHIC CINEMA LENS FLARE + OPTICAL GHOSTS
        // (Renders over kanji when Redshift sits in front bucket; skipped if already drawn behind!)
        // ---------------------------------------------------------------------
        if (
          tl.redshift >= 1.1 &&
          p.tuning.lensFlareIntensity > 0.05 &&
          (framePlan.canvas2dFrontAuras.includes('redshift') ||
            (!framePlan.canvas2dBackAuras.includes('redshift') &&
              !framePlan.canvas2dMidAuras.includes('redshift')))
        ) {
          const rTier = tl.redshift;
          const fStr = Math.min(1, (rTier - 0.9) / 3.0) * p.tuning.lensFlareIntensity;
          const fx = cx + ptr.curX * p.width * 0.2;
          const fy = cy - p.height * 0.13 + ptr.curY * p.height * 0.1;

          ctx.save();
          ctx.globalCompositeOperation = 'screen';

          const streakW = p.width * (0.94 + fStr * 0.22);
          const streakH = Math.max(1.5, (p.compact ? 2.6 : 6.2) * fStr);
          const streakGrad = ctx.createLinearGradient(fx - streakW * 0.5, fy, fx + streakW * 0.5, fy);
          streakGrad.addColorStop(0, 'rgba(0,0,0,0)');
          streakGrad.addColorStop(0.32, `rgba(255, 86, 140, ${(0.34 * fStr).toFixed(3)})`);
          streakGrad.addColorStop(0.5, `rgba(255, 255, 255, ${Math.min(0.95, 0.74 * fStr).toFixed(3)})`);
          streakGrad.addColorStop(0.68, `rgba(255, 86, 140, ${(0.34 * fStr).toFixed(3)})`);
          streakGrad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = streakGrad;
          ctx.beginPath();
          ctx.ellipse(fx, fy, streakW * 0.5, streakH * 0.5, 0, 0, Math.PI * 2);
          ctx.fill();

          // Hot ruby starburst focal point
          const starR = Math.max(2, (p.compact ? 10 : 24) * fStr);
          const sg = ctx.createRadialGradient(fx, fy, 0, fx, fy, starR);
          sg.addColorStop(0, `rgba(255,255,255,${Math.min(0.95, 0.85 * fStr).toFixed(3)})`);
          sg.addColorStop(0.35, `rgba(244,63,94,${(0.45 * fStr).toFixed(3)})`);
          sg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(fx, fy, starR, 0, Math.PI * 2);
          ctx.fill();

          // Angled refractive optical ghost rings (T3+)
          if (rTier >= 2.4 && !p.isBadge) {
            const gx2 = p.width - fx;
            const gy2 = p.height - fy;
            ctx.strokeStyle = `rgba(255, 130, 175, ${(0.32 * fStr).toFixed(3)})`;
            ctx.lineWidth = p.compact ? 0.8 : 1.3;
            ctx.beginPath();
            ctx.arc(gx2, gy2, p.compact ? 5.5 : 14, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = `rgba(251, 113, 133, ${(0.24 * fStr).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc((cx + gx2) * 0.5, (cy + gy2) * 0.5, p.compact ? 3 : 8, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        }

        // ---------------------------------------------------------------------
        // LAYER 4B: CELESTIAL 4-POINT GLINTS + ENGRAVED PRISMATIC BEZEL
        // ---------------------------------------------------------------------
        if (tl.celestial >= 1.2 && p.tuning.metallicReflection > 0.04) {
          const cTier = tl.celestial;
          const hAmt = Math.min(1.15, ((cTier - 0.8) / 3.2) * p.tuning.metallicReflection);
          const starCount = p.isBadge ? 3 : p.compact ? 6 : 18;
          const beamNorm = 0.5 + ptr.curX * 0.42;
          for (let i = 0; i < starCount; i++) {
            const sx = ((Math.sin(i * 127.1 + 19.3) * 0.5 + 0.5) * 0.82 + 0.09) * p.width;
            const sy = ((Math.cos(i * 311.7 + 7.1) * 0.5 + 0.5) * 0.82 + 0.09) * p.height;
            const diagPos = (sx / p.width) * 0.72 + (sy / p.height) * 0.28;
            const prox = Math.exp(-Math.pow((diagPos - beamNorm) * 4.2, 2));
            const twinkle = p.reducedMotion ? 0.75 : Math.pow(Math.sin(a.phase * 2.9 + i * 2.1) * 0.5 + 0.5, 2);
            const intensity = Math.min(1, (0.2 * twinkle + 0.82 * prox * (0.45 + 0.55 * twinkle)) * hAmt);
            const starSize = (p.compact ? 4 : 7.5 + (i % 3) * 3.8) * (0.55 + 0.6 * prox);
            drawHoloStarGlint(ctx, sx, sy, starSize, rgbToHex(hslToRgb(rainbowHue + i * 37, 1, 0.72)), intensity);
          }

          if (cTier >= 1.8) {
            const frameAmt = Math.min(1, (cTier - 1.6) / 2.2) * Math.min(1.08, p.tuning.metallicReflection);
            const borderW = p.isBadge ? 2 : p.compact ? 3 : 7;
            const shiftF = (ptr.curX * 0.75 + ptr.curY * 0.4) * p.width;
            ctx.save();
            const frameGrad = ctx.createLinearGradient(-p.width * 0.3 + shiftF, 0, p.width * 1.3 + shiftF, p.height);
            frameGrad.addColorStop(0.0, `rgba(226,232,240,${(0.86 * frameAmt).toFixed(3)})`);
            frameGrad.addColorStop(0.22, `rgba(${Math.round(rb1[0])},${Math.round(rb1[1])},${Math.round(rb1[2])},${(0.88 * frameAmt).toFixed(3)})`);
            frameGrad.addColorStop(0.5, `rgba(255,255,255,${(0.95 * frameAmt).toFixed(3)})`);
            frameGrad.addColorStop(0.76, `rgba(${Math.round(rb3[0])},${Math.round(rb3[1])},${Math.round(rb3[2])},${(0.88 * frameAmt).toFixed(3)})`);
            frameGrad.addColorStop(1.0, `rgba(203,213,225,${(0.86 * frameAmt).toFixed(3)})`);
            ctx.strokeStyle = frameGrad;
            ctx.lineWidth = borderW * 2;
            ctx.beginPath();
            ctx.roundRect(0, 0, p.width, p.height, radius);
            ctx.stroke();

            if (!p.compact) {
              ctx.strokeStyle = `rgba(6, 6, 12, ${(0.72 * frameAmt).toFixed(3)})`;
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              ctx.roundRect(borderW, borderW, p.width - borderW * 2, p.height - borderW * 2, Math.max(0, radius - 5));
              ctx.stroke();
            }
            ctx.restore();
          }

          if (cTier >= 2.2 && !p.compact) {
            ctx.save();
            ctx.font = `700 13px ${KANJI_STACK}`;
            ctx.textAlign = 'right';
            ctx.textBaseline = 'top';
            ctx.shadowColor = rgbToHex(rb1);
            ctx.shadowBlur = 12;
            ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.96, (cTier - 2.0) / 2.0).toFixed(3)})`;
            ctx.fillText('極', p.width - 16, 14);
            ctx.restore();
          }
        }

        // ---------------------------------------------------------------------
        // LAYER 4C: T5 APEX CEREMONIAL REGISTRATION CREST (restrained trophy detail!)
        // ---------------------------------------------------------------------
        if (maxLvl >= 4.75 && !p.isBadge && !p.compact) {
          const crestColor =
            tl.celestial >= 4.75
              ? `rgba(253, 224, 71, 0.72)`
              : `rgba(${accentRgb[0]}, ${accentRgb[1]}, ${accentRgb[2]}, 0.62)`;
          drawCornerEtchBrackets(ctx, p.width, p.height, 12, 16, crestColor, 1.15);
          // Restrained year-long sovereign hairline top crest diamond
          ctx.save();
          ctx.fillStyle = '#fef3c7';
          ctx.translate(cx, 13);
          ctx.rotate(Math.PI / 4);
          ctx.fillRect(-2.6, -2.6, 5.2, 5.2);
          ctx.restore();
        } else if (maxLvl >= 3.8 && !p.isBadge && !p.compact) {
          drawCornerEtchBrackets(ctx, p.width, p.height, 13, 10, `rgba(255,255,255,0.28)`, 0.85);
        }

        // Upgrade shockwave + sparks
        const burstAge = now - a.burstAt;
        if (!p.compact && a.burstAt > 0 && burstAge >= 0 && burstAge < 850) {
          const u = Math.max(0, Math.min(1, burstAge / 850));
          const easeOut = 1 - Math.pow(1 - u, 3);
          const ringR = Math.max(0.5, easeOut * p.width * 0.92);
          ctx.save();
          ctx.strokeStyle = `rgba(${secRgb[0]},${secRgb[1]},${secRgb[2]},${((1 - u) * 0.88).toFixed(3)})`;
          ctx.lineWidth = Math.max(0.5, (1 - u) * 4.5 + 1);
          ctx.shadowColor = domCols.primaryHex;
          ctx.shadowBlur = 16;
          ctx.beginPath();
          ctx.arc(p.width / 2, p.height / 2, ringR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        if (!p.compact && a.sparks.length > 0) {
          const alive: SparkParticle[] = [];
          for (const sp of a.sparks) {
            sp.life += dt;
            if (sp.life >= sp.maxLife) continue;
            sp.x += sp.vx * (dt / 16.7);
            sp.y += sp.vy * (dt / 16.7);
            sp.vx *= 0.96;
            sp.vy = sp.vy * 0.96 - 0.025;
            const alpha = Math.max(0, Math.min(1, 1 - sp.life / sp.maxLife));
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.fillStyle = sp.color;
            ctx.shadowColor = sp.color;
            ctx.shadowBlur = 7;
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, Math.max(0.35, sp.size * (0.4 + 0.6 * alpha)), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            alive.push(sp);
          }
          a.sparks = alive;
        }

        ctx.restore(); // end card clip

        // ---------------------------------------------------------------------
        // OUTER MATERIAL CONTOUR (Tailored per Aura, NEVER generic glowing border!)
        // ---------------------------------------------------------------------
        const contourAlpha =
          isUnknown
            ? 0.2 * p.tuning.contourOpacity
            : Math.min(0.92, (0.24 + maxLvl * 0.115) * p.tuning.contourOpacity);

        ctx.save();
        if (tl.celestial >= 2.8) {
          const rimGrad = ctx.createLinearGradient(0, 0, p.width, p.height);
          rimGrad.addColorStop(0, `rgba(${Math.round(rb1[0])},${Math.round(rb1[1])},${Math.round(rb1[2])},${contourAlpha.toFixed(3)})`);
          rimGrad.addColorStop(0.5, `rgba(${Math.round(rb2[0])},${Math.round(rb2[1])},${Math.round(rb2[2])},${contourAlpha.toFixed(3)})`);
          rimGrad.addColorStop(1, `rgba(${Math.round(rb3[0])},${Math.round(rb3[1])},${Math.round(rb3[2])},${contourAlpha.toFixed(3)})`);
          ctx.strokeStyle = rimGrad;
          ctx.lineWidth = p.compact ? 1.4 : 1.9;
        } else if (tl.mercury >= 1 && !hasVisibleMeshAura && p.mercLive) {
          // Mercury's sculpted WebGL2 chamfer bevel owns the metallic rim cleanly
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
          ctx.lineWidth = 0.8;
        } else if (tl.sumi >= 1.8 && tl.sumi >= maxLvl - 0.5) {
          // Restrained matte washi/obsidian edge (zero neon!)
          ctx.strokeStyle = `rgba(245, 239, 230, ${(0.22 + maxLvl * 0.05).toFixed(3)})`;
          ctx.lineWidth = 1.1;
        } else if (activeCount >= 2 && maxLvl >= 1.5) {
          const rimGrad = ctx.createLinearGradient(0, 0, p.width, p.height);
          rimGrad.addColorStop(0, `rgba(${accentRgb[0]},${accentRgb[1]},${accentRgb[2]},${contourAlpha.toFixed(3)})`);
          rimGrad.addColorStop(1, `rgba(${secRgb[0]},${secRgb[1]},${secRgb[2]},${contourAlpha.toFixed(3)})`);
          ctx.strokeStyle = rimGrad;
          ctx.lineWidth = p.compact ? 1.1 : 1.4;
        } else {
          const borderRgb =
            activeCount === 0
              ? ([255, 255, 255] as RGB)
              : mixRgb([255, 255, 255], accentRgb, Math.min(0.85, maxLvl * 0.24));
          ctx.strokeStyle = `rgba(${Math.round(borderRgb[0])},${Math.round(borderRgb[1])},${Math.round(borderRgb[2])},${contourAlpha.toFixed(3)})`;
          ctx.lineWidth = maxLvl >= 4 ? 1.35 : 1.05;
        }
        const skipCanvasBorderForMercury = p.mercLive && tl.mercury >= 1 && !p.isBadge;
        if (!skipCanvasBorderForMercury) {
          ctx.beginPath();
          ctx.roundRect(0.65, 0.65, p.width - 1.3, p.height - 1.3, Math.max(0, radius - 0.5));
          ctx.stroke();
        }
        ctx.restore();
      } finally {
        if (!disposed && needsContinuousLoop(now)) {
          raf = requestAnimationFrame(renderFrame);
        }
      }
    };

    const scheduleFrame = () => {
      if (disposed || raf !== 0) return;
      lastTs = performance.now();
      raf = requestAnimationFrame(renderFrame);
    };

    wakeRef.current = scheduleFrame;
    scheduleFrame();

    return () => {
      disposed = true;
      wakeRef.current = null;
      if (raf !== 0) cancelAnimationFrame(raf);
    };
  }, [isCompactRender]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isBadge) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    pointerRef.current.tx = Math.max(-1, Math.min(1, nx));
    pointerRef.current.ty = Math.max(-1, Math.min(1, ny));
    pointerRef.current.active = true;
    flarePointerRef.current.x = pointerRef.current.tx;
    flarePointerRef.current.y = pointerRef.current.ty;
    flarePointerRef.current.active = true;
    wakeRef.current?.();
    if (!reducedMotion && !isCompactRender && globalTiltDeg > 0.01) {
      const rotY = nx * globalTiltDeg;
      const rotX = -ny * globalTiltDeg;
      setTiltTransform(`perspective(900px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) scale(${isInspect ? '1.02' : '1.015'})`);
    } else if (globalTiltDeg <= 0.01) {
      setTiltTransform('perspective(900px) rotateX(0deg) rotateY(0deg) scale(1)');
    }
  };

  const handlePointerEnter = () => {
    if (isBadge) return;
    pointerRef.current.active = true;
    flarePointerRef.current.active = true;
    wakeRef.current?.();
  };

  const handlePointerLeave = () => {
    pointerRef.current.active = false;
    pointerRef.current.tx = 0;
    pointerRef.current.ty = 0;
    flarePointerRef.current.active = false;
    flarePointerRef.current.x = 0;
    flarePointerRef.current.y = -0.2;
    wakeRef.current?.();
    setTiltTransform('perspective(900px) rotateX(0deg) rotateY(0deg) scale(1)');
  };

  const maxT = getMaxTier(tiers);
  const cols = resolveDominantStackColors(tiers);
  const mercuryRadiusOverride =
    !isBadge &&
    gCfg.applyGlobally &&
    tiers.mercury >= 1 &&
    gCfg.auras.mercury.enabled
      ? gCfg.auras.mercury.tiers[
          Math.min(5, Math.max(1, Math.round(tiers.mercury))) as AuraTierKey
        ].mercury?.radiusPx
      : undefined;
  const radius = isBadge
    ? 8
    : typeof mercuryRadiusOverride === 'number'
      ? isCompactRender
        ? Math.round(Math.max(0, Math.min(48, mercuryRadiusOverride)) * (width / 264))
        : Math.max(0, Math.min(48, mercuryRadiusOverride))
      : isCompactRender
        ? 11
        : 14;
  const isSumiDominant = tiers.sumi >= 2 && tiers.sumi >= maxT;
  const isSolarisDominant = tiers.solaris >= 1 && cols.dominantId === 'solaris';
  const isMercuryDominant = tiers.mercury >= 1 && cols.dominantId === 'mercury';
  const isAetherDominant = tiers.kotodama >= 1 && cols.dominantId === 'kotodama';
  const isKintsugiActive =
    !isBadge &&
    gCfg.applyGlobally &&
    gCfg.eclipseVisualVariant === 'kintsugi' &&
    tiers.eclipse >= 1 &&
    gCfg.auras.eclipse.enabled;
  const isKintsugiDominant = isKintsugiActive && cols.dominantId === 'eclipse';
  const outerGlowStrength =
    maxT === 0 ||
    isSumiDominant ||
    isSolarisDominant ||
    isMercuryDominant ||
    isAetherDominant ||
    isKintsugiDominant
      ? 0
      : Math.min(0.85, (maxT / 5) * tuning.vibrancy * (isInspect ? 0.92 : 0.45));

  const showReadiness = readinessState && readinessState !== 'unearned' && maxT > 0;
  const showReadinessLabel = showReadiness && isInspect;
  const readinessLabel =
    readinessState === 'sharp' ? 'Sharp' : readinessState === 'fading' ? 'Fading' : 'Rusty';

  const enabledMapForPlan: Partial<Record<EssenceId, boolean>> = {};
  for (const id of CONDENSED_ESSENCE_ORDER) {
    enabledMapForPlan[id] = !gCfg.applyGlobally || Boolean(gCfg.auras[id]?.enabled);
  }
  const compositePlan = resolveAuraCompositePlan({
    layerOrder: gCfg.applyGlobally ? gCfg.layerOrder : undefined,
    activeTiers: tiers,
    enabledMap: enabledMapForPlan,
    mercuryMaterialMode: gCfg.mercuryMaterialMode ?? 'anodized',
    eclipseVisualVariant: gCfg.eclipseVisualVariant ?? 'classic',
    liveWebgl: {
      singularity: bhLive,
      mercury: mercLive,
      kotodama: aetherLive,
      kintsugi: kintsugiLive,
    },
  });
  const layerOrderSignature = `${compositePlan.activeOrder.join(',')}|${compositePlan.aetherLowerWebglAuras.join(',')}|${compositePlan.aetherSamplesMidMotifs ? 1 : 0}|${bhLive ? 1 : 0}${mercLive ? 1 : 0}${kintsugiLive ? 1 : 0}`;
  const aetherLowerSources: Array<{ ref: React.RefObject<HTMLCanvasElement | null>; padPx?: number }> = [];
  if (tiers.kotodama >= 1) {
    const midInserted = { done: false };
    for (const lowerId of compositePlan.aetherLowerWebglAuras) {
      if (lowerId === 'mercury') {
        aetherLowerSources.push({ ref: mercuryElRef, padPx: WEBGL_CANVAS_PAD });
        if (compositePlan.aetherSamplesMidMotifs && !midInserted.done) {
          aetherLowerSources.push({ ref: midMotifCanvasRef, padPx: 0 });
          midInserted.done = true;
        }
      } else if (lowerId === 'singularity') {
        aetherLowerSources.push({ ref: singularityElRef, padPx: 0 });
      } else if (lowerId === 'eclipse') {
        aetherLowerSources.push({ ref: kintsugiElRef, padPx: WEBGL_CANVAS_PAD });
      }
    }
    if (compositePlan.aetherSamplesMidMotifs && !midInserted.done) {
      aetherLowerSources.push({ ref: midMotifCanvasRef, padPx: 0 });
    }
  }
  const mountFgCanvas =
    !isBadge &&
    ((tiers.singularity >= 1 && (!gCfg.applyGlobally || gCfg.auras.singularity.enabled)) ||
      (tiers.kotodama >= 1 && (!gCfg.applyGlobally || gCfg.auras.kotodama.enabled)) ||
      isKintsugiActive ||
      (tiers.mercury >= 1 && (!gCfg.applyGlobally || gCfg.auras.mercury.enabled)) ||
      compositePlan.canvas2dMidAuras.length > 0 ||
      compositePlan.canvas2dFrontAuras.length > 0);

  return (
    <div
      onClick={onClick}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      data-detail={effectiveDetail}
      data-tier={maxT}
      data-readiness={readinessState ?? (maxT > 0 ? 'sharp' : 'unearned')}
      data-layer-order={compositePlan.activeOrder.join(',')}
      className={`aura3-card-shell ${onClick ? 'cursor-pointer' : ''}`}
      style={{
        width,
        height,
        borderRadius: radius,
        transform: isCompactRender || reducedMotion ? undefined : tiltTransform,
        transition: pointerRef.current.active
          ? 'transform 90ms ease-out'
          : 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
        willChange: isInspect ? 'transform' : undefined,
        boxShadow:
          outerGlowStrength <= 0.02
            ? '0 10px 28px -12px rgba(0, 0, 0, 0.8)'
            : `0 0 ${(isCompactRender ? 8 : 16) + maxT * (isCompactRender ? 3 : 9)}px -6px ${cols.glowHex}${Math.round(
                outerGlowStrength * (isCompactRender ? 80 : 120)
              )
                .toString(16)
                .padStart(2, '0')}, 0 18px 42px -14px rgba(0,0,0,0.88)`,
      }}
    >
      <canvas
        ref={canvasRef}
        className="aura3-card-canvas"
        style={{ width, height, borderRadius: radius, zIndex: 1 }}
      />

      {/* Mid-stack Canvas2D Aura motifs (above lower WebGL2 layers, below Aether) */}
      {!isBadge && compositePlan.canvas2dMidAuras.length > 0 && (
        <canvas
          ref={midMotifCanvasRef}
          aria-hidden="true"
          data-aura-layer={`canvas2d-mid:${compositePlan.canvas2dMidAuras.join(',')}`}
          data-layer-z={compositePlan.midMotifZIndex}
          style={{
            position: 'absolute',
            inset: 0,
            width,
            height,
            borderRadius: radius,
            pointerEvents: 'none',
            zIndex: compositePlan.midMotifZIndex,
          }}
        />
      )}

      {/* Upper-stack Canvas2D Aura motifs (ranked above lower WebGL2 surfaces) */}
      {!isBadge && compositePlan.canvas2dFrontAuras.length > 0 && (
        <canvas
          ref={upperMotifCanvasRef}
          aria-hidden="true"
          data-aura-layer={`canvas2d-front:${compositePlan.canvas2dFrontAuras.join(',')}`}
          data-layer-z={compositePlan.upperMotifZIndex}
          style={{
            position: 'absolute',
            inset: 0,
            width,
            height,
            borderRadius: radius,
            pointerEvents: 'none',
            zIndex: compositePlan.upperMotifZIndex,
          }}
        />
      )}

      {/* Real VGPU `optimized-black-hole` WebGL2 gravitational-lensing shader for Singularity */}
      {!isBadge &&
        tiers.singularity >= 1 &&
        (!gCfg.applyGlobally || gCfg.auras.singularity.enabled) &&
        (() => {
          const sKey = Math.min(5, Math.max(1, Math.round(tiers.singularity))) as AuraTierKey;
          const sCfg = gCfg.auras.singularity.tiers[sKey];
          const hasOtherAura = CONDENSED_ESSENCE_ORDER.some(
            (id) =>
              id !== 'singularity' &&
              id !== 'solaris' &&
              (tiers[id] ?? 0) >= 1 &&
              (!gCfg.applyGlobally || gCfg.auras[id].enabled)
          );
          return (
            <>
              <SingularityBlackHoleCanvas
                width={width}
                height={height}
                borderRadius={radius}
                tier={sKey}
                intensity={gCfg.applyGlobally ? sCfg.intensity : 1.0}
                spread={gCfg.applyGlobally ? sCfg.spread : 1.0}
                speed={gCfg.applyGlobally ? sCfg.speed : 1.0}
                density={gCfg.applyGlobally ? (sCfg.singularity?.density ?? 1.0) : 1.0}
                turbulence={gCfg.applyGlobally ? (sCfg.singularity?.turbulence ?? 1.0) : 1.0}
                doppler={gCfg.applyGlobally ? (sCfg.singularity?.doppler ?? 1.0) : 1.0}
                starBrightness={gCfg.applyGlobally ? (sCfg.singularity?.starBrightness ?? 1.0) : 1.0}
                cameraRollDeg={gCfg.applyGlobally ? (sCfg.singularity?.cameraRollDeg ?? -15) : -15}
                cameraPitchDeg={gCfg.applyGlobally ? (sCfg.singularity?.cameraPitchDeg ?? 9) : 9}
                cameraZoom={gCfg.applyGlobally ? (sCfg.singularity?.cameraZoom ?? 1.0) : 1.0}
                tintColor={hexToNormalizedRgb(sCfg.hex)}
                tintStrength={gCfg.applyGlobally ? sCfg.colorTintStrength : 0.0}
                opaque={!hasOtherAura}
                pointerRef={activePointerRef}
                compact={isCompactRender}
                bypassPoolLimit={bypassBhPoolLimit}
                zIndex={compositePlan.zIndexByAura.singularity}
                canvasElRef={singularityElRef}
                onAvailabilityChange={setBhLive}
              />
            </>
          );
        })()}

      {/* Unified WebGL2 Metallic Engine for Mercury (Plate + Bevel + Kanji Font in ONE context!) */}
      {!isBadge &&
        tiers.mercury >= 1 &&
        (!gCfg.applyGlobally || gCfg.auras.mercury.enabled) &&
        (() => {
          const mKey = Math.min(5, Math.max(1, Math.round(tiers.mercury))) as AuraTierKey;
          const mCfg = gCfg.auras.mercury.tiers[mKey];
          const mp = mCfg.mercury ?? DEFAULT_MERCURY_SHADER_PARAMS;
          const mFont = gCfg.applyGlobally
            ? (mCfg.mercuryFont ?? createDefaultMercuryFontParams(mKey))
            : createDefaultMercuryFontParams(mKey);
          const hasOtherNonSolarisAura = CONDENSED_ESSENCE_ORDER.some(
            (id) =>
              id !== 'mercury' &&
              id !== 'solaris' &&
              (tiers[id] ?? 0) >= 1 &&
              (!gCfg.applyGlobally || gCfg.auras[id].enabled)
          );
          const hasSolarisOnlyFuse =
            !hasOtherNonSolarisAura &&
            (tiers.celestial ?? 0) < 1.5 &&
            (tiers.solaris ?? 0) >= 1 &&
            (!gCfg.applyGlobally || gCfg.auras.solaris.enabled);
          const solarisFuseColor = hasSolarisOnlyFuse
            ? hexToNormalizedRgb(
                gCfg.auras.solaris.tiers[
                  Math.min(5, Math.max(1, Math.round(tiers.solaris))) as AuraTierKey
                ].hex
              )
            : null;
          // Resolve non-Mercury stack palette so dark-center Auras (Starlight/Singularity/Eclipse)
          // still infuse vivid metallic hues into the WebGL2 Kanji Font!
          const nonMercuryCols = hasOtherNonSolarisAura
            ? resolveDominantStackColors({ ...tiers, mercury: 0 })
            : cols;
          const rawTintRgb = hexToNormalizedRgb(mCfg.hex);
          const tintAmt = gCfg.applyGlobally ? mCfg.colorTintStrength : 0;
          const blendedTint: [number, number, number] = [
            1 + (rawTintRgb[0] - 1) * tintAmt,
            1 + (rawTintRgb[1] - 1) * tintAmt,
            1 + (rawTintRgb[2] - 1) * tintAmt,
          ];
          return (
            <MercuryReflectivePlateCanvas
              width={width}
              height={height}
              borderRadius={radius}
              tier={mKey}
              char={char}
              fontParams={mFont}
              celestialTier={tiers.celestial ?? 0}
              rainbowSpeed={tuning.rainbowSpeed}
              solarisFuseColor={solarisFuseColor}
              accentColor={hexToNormalizedRgb(nonMercuryCols.primaryHex)}
              secondaryColor={hexToNormalizedRgb(nonMercuryCols.secondaryHex)}
              materialMode={gCfg.mercuryMaterialMode ?? 'anodized'}
              baseColorCanvasRef={meshCanvasRef}
              baseColorVersionRef={meshVersionRef}
              hasBaseColor={hasOtherNonSolarisAura}
              intensity={gCfg.applyGlobally ? mCfg.intensity : 1.0}
              speed={gCfg.applyGlobally ? mCfg.speed : 1.0}
              tintColor={blendedTint}
              metalness={mp.metalness}
              roughness={mp.roughness}
              blurStrength={mp.blurStrength}
              grayscale={mp.grayscale}
              warp={mp.warp}
              warpScale={mp.warpScale}
              shine={mp.shine}
              bevel={mp.bevel}
              glare={mp.glare}
              antialiasing={mp.antialiasing}
              tiltStrengthDeg={globalTiltDeg}
              stacked={hasOtherNonSolarisAura}
              pointerRef={activePointerRef}
              compact={isCompactRender}
              bypassPoolLimit={bypassMercuryPoolLimit}
              plateZIndex={compositePlan.mercuryPlateZIndex}
              fontZIndex={compositePlan.mercuryFontZIndex}
              plateCanvasElRef={mercuryElRef}
              onAvailabilityChange={setMercLive}
            />
          );
        })()}

      {/* Aether — Crystalline Depth (WebGL2 Maxime Heckel Optical Refraction & 6-Band Dispersion) */}
      {!isBadge &&
        tiers.kotodama >= 1 &&
        (!gCfg.applyGlobally || gCfg.auras.kotodama.enabled) &&
        (() => {
          const aKey = Math.min(5, Math.max(1, Math.round(tiers.kotodama))) as AuraTierKey;
          const aCfg = gCfg.auras.kotodama.tiers[aKey];
          const ap = gCfg.applyGlobally
            ? (aCfg.aether ?? createDefaultAetherShaderParams(aKey))
            : createDefaultAetherShaderParams(aKey);
          const hasVisibleBaseMesh = CONDENSED_ESSENCE_ORDER.some(
            (id) =>
              id !== 'kotodama' &&
              id !== 'solaris' &&
              id !== 'mercury' &&
              !(isKintsugiActive && id === 'eclipse') &&
              (tiers[id] ?? 0) >= 1 &&
              (!gCfg.applyGlobally || gCfg.auras[id].enabled)
          );
          const hasUnderlyingAura =
            hasVisibleBaseMesh ||
            aetherLowerSources.length > 0;
          return (
            <AetherCrystalCanvas
              width={width}
              height={height}
              borderRadius={radius}
              tier={aKey}
              sourceCanvasRef={canvasRef}
              extraLowerSources={aetherLowerSources}
              layerSignature={layerOrderSignature}
              zIndex={compositePlan.zIndexByAura.kotodama}
              hasUnderlyingAura={hasUnderlyingAura}
              intensity={gCfg.applyGlobally ? aCfg.intensity : 1.0}
              speed={gCfg.applyGlobally ? aCfg.speed : 1.0}
              tintColor={hexToNormalizedRgb(aCfg.hex)}
              tintStrength={gCfg.applyGlobally ? aCfg.colorTintStrength : 0.0}
              facetDepth={ap.facetDepth}
              refraction={ap.refraction}
              dispersion={ap.dispersion}
              crystalClarity={ap.crystalClarity}
              edgeGleam={ap.edgeGleam}
              parallax={ap.parallax}
              customShards={ap.customShards}
              customFlares={ap.customFlares}
              tiltStrengthDeg={globalTiltDeg}
              pointerRef={activePointerRef}
              compact={isCompactRender}
              bypassPoolLimit={bypassAetherPoolLimit}
              onAvailabilityChange={setAetherLive}
            />
          );
        })()}

      {/* Eclipse Alternative: Reflective Gold Kintsugi (reuses exact Mercury ReflectiveCard pipeline) */}
      {isKintsugiActive &&
        (() => {
          const eKey = Math.min(5, Math.max(1, Math.round(tiers.eclipse))) as AuraTierKey;
          const eCfg = gCfg.auras.eclipse.tiers[eKey];
          const kp = eCfg.kintsugi ?? createDefaultKintsugiShaderParams(eKey);
          const kPaths = kp.customPaths ?? getDefaultKintsugiPaths(kp.patternStyle, eKey);
          const hasOtherNonSolarisAura = CONDENSED_ESSENCE_ORDER.some(
            (id) =>
              id !== 'eclipse' &&
              id !== 'solaris' &&
              (tiers[id] ?? 0) >= 1 &&
              (!gCfg.applyGlobally || gCfg.auras[id].enabled)
          );
          const hasSolarisOnlyFuse =
            !hasOtherNonSolarisAura &&
            (tiers.celestial ?? 0) < 1.5 &&
            (tiers.solaris ?? 0) >= 1 &&
            (!gCfg.applyGlobally || gCfg.auras.solaris.enabled);
          const solarisFuseColor = hasSolarisOnlyFuse
            ? hexToNormalizedRgb(
                gCfg.auras.solaris.tiers[
                  Math.min(5, Math.max(1, Math.round(tiers.solaris))) as AuraTierKey
                ].hex
              )
            : null;
          const nonEclipseCols = hasOtherNonSolarisAura
            ? resolveDominantStackColors({ ...tiers, eclipse: 0 })
            : cols;
          return (
            <KintsugiGoldCanvas
              width={width}
              height={height}
              borderRadius={radius}
              tier={eKey}
              patternStyle={kp.patternStyle}
              paths={kPaths}
              seamWidth={kp.seamWidth}
              branching={kp.branching}
              jaggedness={kp.jaggedness}
              junctionPools={kp.junctionPools}
              reflectiveTheme={kp.reflectiveTheme}
              tintHex={kp.tintHex}
              tintStrength={kp.tintStrength}
              intensity={kp.intensity}
              metalness={kp.metalness}
              roughness={kp.roughness}
              blurStrength={kp.blurStrength}
              grayscale={kp.grayscale}
              shine={kp.shine}
              warp={kp.warp}
              warpScale={kp.warpScale}
              bevel={kp.bevel}
              glare={kp.glare}
              antialiasing={kp.antialiasing}
              auraBlend={kp.auraBlend}
              shadowDepth={kp.shadowDepth}
              speed={kp.speed}
              celestialTier={tiers.celestial ?? 0}
              rainbowSpeed={tuning.rainbowSpeed}
              solarisFuseColor={solarisFuseColor}
              accentColor={hexToNormalizedRgb(nonEclipseCols.primaryHex)}
              secondaryColor={hexToNormalizedRgb(nonEclipseCols.secondaryHex)}
              baseColorCanvasRef={meshCanvasRef}
              baseColorVersionRef={meshVersionRef}
              hasBaseColor={hasOtherNonSolarisAura}
              tiltStrengthDeg={globalTiltDeg}
              pointerRef={activePointerRef}
              compact={isCompactRender}
              bypassPoolLimit={bypassKintsugiPoolLimit}
              zIndex={compositePlan.zIndexByAura.eclipse}
              canvasElRef={kintsugiElRef}
              onAvailabilityChange={setKintsugiLive}
            />
          );
        })()}

      {/* Foreground Layer 3/4 canvas renders exact kanji + ALL stacked Aura font effects
          cleanly IN FRONT of every surface Aura layer with zero doubling! */}
      {mountFgCanvas && (
        <canvas
          ref={fgCanvasRef}
          aria-hidden="true"
          data-aura-layer="kanji-foreground"
          data-layer-z={compositePlan.kanjiZIndex}
          style={{
            position: 'absolute',
            inset: 0,
            width,
            height,
            borderRadius: radius,
            pointerEvents: 'none',
            zIndex: compositePlan.kanjiZIndex,
          }}
        />
      )}

      {/* Global VGPU Flare Rim: Solaris primary effect + optional on ANY of the other 13 Auras */}
      {!suppressSolarisRim &&
        !isBadge &&
        gCfg.applyGlobally &&
        (() => {
          let chosenAuraId: EssenceId | null = null;
          let chosenTier: AuraTierKey | null = null;
          let chosenPreset = null;
          let bestRim = 0.01;
          for (const id of CONDENSED_ESSENCE_ORDER) {
            const rawTier = tiers[id] ?? 0;
            if (rawTier < 1) continue;
            const aCfg = gCfg.auras[id];
            if (!aCfg?.enabled) continue;
            const tKey = Math.min(5, Math.max(1, Math.round(rawTier))) as AuraTierKey;
            const preset = aCfg.tiers[tKey];
            const rimVal = id === 'solaris' ? preset.intensity : preset.rimIntensity;
            // Solaris takes precedence when tied; otherwise pick strongest active flare rim
            if (rimVal > bestRim || (id === 'solaris' && rimVal >= bestRim && rimVal > 0.01)) {
              bestRim = rimVal;
              chosenAuraId = id;
              chosenTier = tKey;
              chosenPreset = preset;
            }
          }
          if (!chosenAuraId || !chosenTier || !chosenPreset || bestRim <= 0.01) return null;
          return (
            <SolarFlareRimCanvas
              width={width}
              height={height}
              borderRadius={radius}
              tier={chosenTier}
              intensity={bestRim}
              spread={chosenPreset.spread}
              speed={chosenPreset.speed}
              centerClear={chosenPreset.centerClear}
              flareColor={hexToNormalizedRgb(chosenPreset.hex)}
              fallbackHex={chosenPreset.hex}
              pointerRef={activePointerRef}
              compact={isCompactRender}
              bleed={isCompactRender ? 18 : 112}
              bypassPoolLimit={bypassSolarisPoolLimit}
              zIndex={compositePlan.zIndexByAura[chosenAuraId]}
            />
          );
        })()}

      {/* Restrained corner patina strictly for fading/rusty states (never hides earned art!) */}
      {showReadiness && readinessState === 'fading' && (
        <span className="aura3-patina-corner aura3-patina-corner--fading" aria-hidden="true" />
      )}
      {showReadiness && readinessState === 'rusty' && (
        <span className="aura3-patina-corner aura3-patina-corner--rusty" aria-hidden="true" />
      )}

      {/* Dignified readiness micro-indicator */}
      {showReadiness && (
        <span
          className={`aura3-readiness-pip ${
            showReadinessLabel ? 'aura3-readiness-pip--label' : 'aura3-readiness-pip--dot'
          } aura3-readiness-${readinessState}`}
          title={`Present recall readiness: ${readinessLabel}`}
          aria-label={`Readiness ${readinessLabel}`}
        >
          {showReadinessLabel ? readinessLabel : null}
        </span>
      )}
    </div>
  );
};
