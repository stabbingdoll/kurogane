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
import { type WarpCard } from './WarpCarousel';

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

/** Converts a per-aura tier map into a WarpCarousel card. */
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
    if (previewTier !== undefined) {
      if (previewTier === 0) scaled[id] = 0;
      else if (activeIds.length > 0) scaled[id] = tiers[id] > 0 ? Math.min(previewTier, tiers[id]) : 0;
      else scaled[id] = id === 'redshift' ? previewTier : 0;
    } else {
      scaled[id] = tiers[id];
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
    effectiveMap[id] = Math.round(scaled[id]) as EvolutionTier;
  }
  const cols = resolveDominantStackColors(effectiveMap);
  const accentRgb = hexToRgb(cols.primaryHex);
  const secRgb = hexToRgb(cols.secondaryHex);

  const isUnknown = maxLvl === 0;
  const neonLevels = [0, 0.18, 0.48, 0.92, 1.32, 1.75];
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
// REAL-TIME 3D-TILT & PHYSICAL-MATERIAL AURA 2.0 CARD RENDERER
// Distinct Rendering Pipelines per Prestige Rank:
//   RANK I   · Starlight (Cobalt Starfield) · Sakura (Petals) · Aurora (Swaying Curtains + Dial)
//   RANK II  · Solaris (Fiery Corona Waves) · Redshift (Anamorphic Cinema Lens Flare)
//   RANK III · Mercury (REAL Cursor-Reactive Brushed Metallic Chrome & Specular Bevel!)
//              Eclipse (Matte Black Obsidian + 24K Molten Gold Kintsugi Veins + Annular Ring!)
//   RANK IV  · Quasar (True RGB Chromatic Aberration Glitch) · Singularity (Accretion Black Hole)
//   RANK V   · Celestial · 極 (Tilt-Reactive 3D Holographic Rainbow Foil + Spectral Neon Kanji!)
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
  onClick?: () => void;
}

const KANJI_STACK =
  '"Noto Serif JP", "Yu Mincho", "Hiragino Mincho ProN", "Noto Sans JP", "Yu Gothic", Meiryo, serif';
const UI_STACK =
  '"Inter", "SF Pro Display", -apple-system, BlinkMacSystemFont, system-ui, sans-serif';

function copyTierLevels(t: EssenceTierMap): Record<EssenceId, number> {
  const out = {} as Record<EssenceId, number>;
  for (const id of CONDENSED_ESSENCE_ORDER) out[id] = t[id];
  return out;
}

// Pre-generate brushed titanium anisotropic grain pattern once (for realistic physical Mercury metal!)
let brushedGrainCanvas: HTMLCanvasElement | null = null;
function getBrushedMetalCanvas(): HTMLCanvasElement {
  if (brushedGrainCanvas) return brushedGrainCanvas;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const cx = c.getContext('2d')!;
  for (let y = 0; y < 256; y++) {
    const streak = 0.04 + Math.random() * 0.14;
    cx.fillStyle = y % 2 === 0 ? `rgba(255,255,255,${streak.toFixed(3)})` : `rgba(0,0,0,${(streak * 0.85).toFixed(3)})`;
    cx.fillRect(0, y, 256, 1);
  }
  brushedGrainCanvas = c;
  return c;
}

// Pre-generate Japanese Pokémon Secret-Rare / Tera-ex etched topographic & diagonal holo foil texture!
let pokemonHoloTextureCanvas: HTMLCanvasElement | null = null;
function getPokemonHoloTextureCanvas(): HTMLCanvasElement {
  if (pokemonHoloTextureCanvas) return pokemonHoloTextureCanvas;
  const w = 256;
  const h = 320;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const cx = c.getContext('2d')!;

  // 1. Diagonal micro-diffraction foil grating lines (Japanese V / Full-Art sheen ribs)
  cx.save();
  cx.strokeStyle = 'rgba(255,255,255,0.20)';
  cx.lineWidth = 1;
  for (let d = -h; d < w + h; d += 4) {
    cx.beginPath();
    cx.moveTo(d, 0);
    cx.lineTo(d - h * 0.72, h);
    cx.stroke();
  }
  cx.restore();

  // 2. Concentric Secret-Rare guilloché / topographic embossed fingerprint ridges!
  cx.save();
  const ox = w * 0.5;
  const oy = h * 0.51;
  for (let r = 10; r < 230; r += 4.5) {
    cx.strokeStyle = r % 9 < 4.5 ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.18)';
    cx.lineWidth = 1.05;
    cx.beginPath();
    for (let step = 0; step <= 72; step++) {
      const ang = (step / 72) * Math.PI * 2;
      const ripple = Math.sin(ang * 6 + r * 0.07) * 4.5 + Math.cos(ang * 3 - r * 0.05) * 3.2;
      const px = ox + Math.cos(ang) * (r + ripple);
      const py = oy + Math.sin(ang) * (r * 1.16 + ripple);
      if (step === 0) cx.moveTo(px, py);
      else cx.lineTo(px, py);
    }
    cx.closePath();
    cx.stroke();
  }
  cx.restore();

  // 3. Embedded holographic micro-glitter diamond dust
  let s = 48271;
  const nextRand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 420; i++) {
    const gx = nextRand() * w;
    const gy = nextRand() * h;
    const gs = 0.6 + nextRand() * 1.3;
    const ga = 0.16 + nextRand() * 0.42;
    cx.fillStyle = `rgba(255,255,255,${ga.toFixed(3)})`;
    cx.fillRect(gx, gy, gs, gs);
  }

  pokemonHoloTextureCanvas = c;
  return c;
}

/** Crisp 4-point holographic starburst glint (✦) */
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

  // Outer prismatic halo
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 1.45);
  halo.addColorStop(0, '#ffffff');
  halo.addColorStop(0.32, color);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.45, 0, Math.PI * 2);
  ctx.fill();

  // 4-point diamond flare cross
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
  onClick,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const meshCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [tiltTransform, setTiltTransform] = useState<string>('perspective(900px) rotateX(0deg) rotateY(0deg)');

  // Pointer normalized (-1..1) for real physical specular reflection & holographic rainbow angle!
  const pointerRef = useRef({ tx: 0, ty: 0, curX: 0, curY: 0, active: false });

  const animRef = useRef({
    currentTiers: copyTierLevels(tiers),
    fromTiers: copyTierLevels(tiers),
    targetTiers: copyTierLevels(tiers),
    transitionStart: 0,
    burstAt: 0,
    phase: Math.random() * 6,
    sparks: [] as SparkParticle[],
  });

  const propsRef = useRef({ char, meaning, reading, tiers, tuning, width, height, compact });
  propsRef.current = { char, meaning, reading, tiers, tuning, width, height, compact };

  const tierSignature = CONDENSED_ESSENCE_ORDER.map((id) => tiers[id]).join(',');

  useEffect(() => {
    const a = animRef.current;
    const now = performance.now();
    let anyUpgraded = upgradeBurstKey > 0;
    const upgradedColors: string[] = [];

    for (const id of CONDENSED_ESSENCE_ORDER) {
      if (tiers[id] > a.targetTiers[id]) {
        anyUpgraded = true;
        upgradedColors.push(CONDENSED_ESSENCES[id].primaryHex, CONDENSED_ESSENCES[id].secondaryHex);
      }
      a.fromTiers[id] = a.currentTiers[id];
      a.targetTiers[id] = tiers[id];
    }
    a.transitionStart = now;

    const maxT = getMaxTier(tiers);
    if (!compact && anyUpgraded && maxT > 0) {
      a.burstAt = now;
      const active = getActiveEssences(tiers);
      const palette =
        upgradedColors.length > 0
          ? upgradedColors
          : active.map((x) => CONDENSED_ESSENCES[x.id].primaryHex);
      const count = 20 + maxT * 7 + active.length * 2;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const speed = 1.4 + Math.random() * (2.6 + maxT * 0.5);
        a.sparks.push({
          x: width / 2 + (Math.random() - 0.5) * 20,
          y: height / 2 + (Math.random() - 0.5) * 20,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.7,
          size: 1.3 + Math.random() * 2.4,
          life: 0,
          maxLife: 440 + Math.random() * 520,
          color: i % 4 === 0 ? '#ffffff' : palette[i % palette.length],
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tierSignature, upgradeBurstKey, width, height, compact]);

  // 60fps Physical Material & Optical Shader Canvas Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!meshCanvasRef.current) {
      const mc = document.createElement('canvas');
      mc.width = compact ? 48 : 96;
      mc.height = compact ? 60 : 120;
      meshCanvasRef.current = mc;
    }
    const meshCv = meshCanvasRef.current;
    const meshCtx = meshCv.getContext('2d')!;
    const grainCv = getBrushedMetalCanvas();
    const holoTexCv = getPokemonHoloTextureCanvas();

    let raf = 0;
    let lastTs = performance.now();
    let disposed = false;

    const renderFrame = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.max(0, Math.min(50, now - lastTs));
      lastTs = now;

      try {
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

        // Smooth physical pointer light vector (falls back to gentle breathing idle angle!)
        const idleX = Math.sin(a.phase * 0.75) * 0.55;
        const idleY = Math.cos(a.phase * 0.55) * 0.35;
        const goalX = ptr.active ? ptr.tx : idleX;
        const goalY = ptr.active ? ptr.ty : idleY;
        ptr.curX += (goalX - ptr.curX) * 0.12;
        ptr.curY += (goalY - ptr.curY) * 0.12;

        // Smoothly interpolate EACH Aura's individual tier independently
        const elapsed = Math.max(0, now - a.transitionStart);
        const tEase =
          a.transitionStart > 0 && elapsed < 740
            ? 1 - Math.pow(1 - Math.max(0, Math.min(1, elapsed / 740)), 3)
            : 1;

        let maxLvl = 0;
        let activeCount = 0;
        for (const id of CONDENSED_ESSENCE_ORDER) {
          a.currentTiers[id] = a.fromTiers[id] + (a.targetTiers[id] - a.fromTiers[id]) * tEase;
          if (a.currentTiers[id] > maxLvl) maxLvl = a.currentTiers[id];
          if (a.currentTiers[id] > 0.05) activeCount++;
        }

        a.phase += (dt / 1000) * 0.72 * p.tuning.breathSpeed;
        const tl = a.currentTiers;
        const domCols = resolveDominantStackColors(p.tiers);
        const accentRgb = hexToRgb(domCols.primaryHex);
        const secRgb = hexToRgb(domCols.secondaryHex);
        const radius = p.compact ? 10 : 14;
        const cx = p.width / 2;
        const cy = p.height * 0.51;

        // ---------------------------------------------------------------------
        // LAYER 1: HIGH-CONTRAST 42-COLOR STUDIO B-SPLINE CANVAS SPLASH
        // ---------------------------------------------------------------------
        const grid = buildPerTierStudioGrid({
          tierLevels: tl,
          vibrancy: p.tuning.vibrancy,
          blendSpread: p.tuning.blendSpread,
          phase: a.phase,
        });
        paintBSplineMeshToCtx(meshCtx, meshCv.width, meshCv.height, grid);

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, p.width, p.height);

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(0, 0, p.width, p.height, radius);
        ctx.clip();

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(meshCv, 0, 0, p.width, p.height);

        // ---------------------------------------------------------------------
        // LAYER 2A: RANK III PHYSICAL METALLIC SURFACE — MERCURY (LIQUID CHROME!)
        // Real cursor-reactive anisotropic brushed metal + sweeping specular bands!
        // ---------------------------------------------------------------------
        if (tl.mercury >= 0.8 && p.tuning.metallicReflection > 0.04) {
          const mAmt = Math.min(1, (tl.mercury - 0.5) / 3.8) * p.tuning.metallicReflection;

          // Anisotropic horizontal brushed titanium micro-grain
          ctx.save();
          ctx.globalCompositeOperation = 'overlay';
          ctx.globalAlpha = Math.min(0.45, 0.34 * mAmt);
          ctx.drawImage(grainCv, 0, 0, p.width, p.height);
          ctx.restore();

          // Real specular light sweep driven by physical card tilt / mouse position!
          const lightAngle = 0.52 + ptr.curX * 0.35;
          const bandOffset = (ptr.curX * 0.55 + ptr.curY * 0.35) * p.width;
          const x0 = cx - Math.cos(lightAngle) * p.width * 0.9 + bandOffset;
          const y0 = cy - Math.sin(lightAngle) * p.height * 0.9;
          const x1 = cx + Math.cos(lightAngle) * p.width * 0.9 + bandOffset;
          const y1 = cy + Math.sin(lightAngle) * p.height * 0.9;

          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          const metalGrad = ctx.createLinearGradient(x0, y0, x1, y1);
          metalGrad.addColorStop(0.0, 'rgba(180,200,225,0)');
          metalGrad.addColorStop(0.28, `rgba(148,163,184,${(0.14 * mAmt).toFixed(3)})`);
          metalGrad.addColorStop(0.43, `rgba(226,232,240,${(0.32 * mAmt).toFixed(3)})`);
          metalGrad.addColorStop(0.50, `rgba(255,255,255,${Math.min(0.88, 0.62 * mAmt).toFixed(3)})`);
          metalGrad.addColorStop(0.56, `rgba(203,213,225,${(0.26 * mAmt).toFixed(3)})`);
          metalGrad.addColorStop(0.72, `rgba(148,163,184,${(0.12 * mAmt).toFixed(3)})`);
          metalGrad.addColorStop(1.0, 'rgba(180,200,225,0)');
          ctx.fillStyle = metalGrad;
          ctx.fillRect(0, 0, p.width, p.height);

          // Secondary sharp chrome glint specular hotspot reacting to mouse (curX, curY)
          const hx = cx + ptr.curX * p.width * 0.36;
          const hy = cy + ptr.curY * p.height * 0.36;
          const hr = p.width * 0.52;
          const spec = ctx.createRadialGradient(hx, hy, 0, hx, hy, hr);
          spec.addColorStop(0, `rgba(255,255,255,${Math.min(0.6, 0.36 * mAmt).toFixed(3)})`);
          spec.addColorStop(0.45, `rgba(203,213,225,${(0.14 * mAmt).toFixed(3)})`);
          spec.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = spec;
          ctx.fillRect(0, 0, p.width, p.height);
          ctx.restore();

          // Machined beveled inner metallic frame (T3+)
          if (tl.mercury >= 2.5 && !p.compact) {
            const bAmt = Math.min(0.85, ((tl.mercury - 2.2) / 2.5) * 0.68 * mAmt);
            const bev = ctx.createLinearGradient(0, 0, p.width, p.height);
            bev.addColorStop(0, `rgba(255,255,255,${bAmt.toFixed(3)})`);
            bev.addColorStop(0.5, `rgba(148,163,184,${(bAmt * 0.35).toFixed(3)})`);
            bev.addColorStop(1, `rgba(255,255,255,${(bAmt * 0.9).toFixed(3)})`);
            ctx.save();
            ctx.strokeStyle = bev;
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.roundRect(7, 7, p.width - 14, p.height - 14, 9);
            ctx.stroke();
            ctx.restore();
          }
        }

        // ---------------------------------------------------------------------
        // LAYER 2B: RANK V POKÉMON SECRET-RARE HOLOGRAPHIC FOIL — CELESTIAL · 極!
        // Etched SR topographic ridges + multi-band diagonal rainbow diffraction +
        // counter-tilt Fresnel prism sheen + Tera crystal shards + 4-pt ✦ glints!
        // ---------------------------------------------------------------------
        const rainbowHue = (a.phase * 64 * p.tuning.rainbowSpeed + ptr.curX * 110 + ptr.curY * 60) % 360;
        const rb1 = hslToRgb(rainbowHue, 1.0, 0.64);
        const rb2 = hslToRgb(rainbowHue + 95, 1.0, 0.66);
        const rb3 = hslToRgb(rainbowHue + 195, 1.0, 0.64);
        const rb4 = hslToRgb(rainbowHue + 285, 1.0, 0.66);

        if (tl.celestial >= 0.8 && p.tuning.metallicReflection > 0.04) {
          const hAmt = Math.min(1.25, ((tl.celestial - 0.5) / 3.6) * p.tuning.metallicReflection);
          const tiltShift = (ptr.curX * 0.72 + ptr.curY * 0.42) * p.width;

          // 1. Etched Japanese Secret-Rare topographic / diagonal foil ridges
          ctx.save();
          ctx.globalCompositeOperation = 'overlay';
          ctx.globalAlpha = Math.min(0.68, 0.46 * hAmt);
          ctx.drawImage(holoTexCv, 0, 0, p.width, p.height);
          ctx.restore();

          // 2. Primary Pokémon V-Card Multi-Band Diagonal Rainbow Diffraction Sweep (-38 deg)
          ctx.save();
          ctx.globalCompositeOperation = 'color-dodge';
          const beam1 = ctx.createLinearGradient(
            -p.width * 0.45 + tiltShift,
            -p.height * 0.15,
            p.width * 1.45 + tiltShift,
            p.height * 1.15
          );
          beam1.addColorStop(0.0, 'rgba(0,0,0,0)');
          beam1.addColorStop(0.14, `rgba(${Math.round(rb1[0])},${Math.round(rb1[1])},${Math.round(rb1[2])},${(0.42 * hAmt).toFixed(3)})`);
          beam1.addColorStop(0.28, `rgba(${Math.round(rb2[0])},${Math.round(rb2[1])},${Math.round(rb2[2])},${(0.54 * hAmt).toFixed(3)})`);
          beam1.addColorStop(0.40, `rgba(255,255,255,${Math.min(0.82, 0.48 * hAmt).toFixed(3)})`);
          beam1.addColorStop(0.52, `rgba(${Math.round(rb3[0])},${Math.round(rb3[1])},${Math.round(rb3[2])},${(0.58 * hAmt).toFixed(3)})`);
          beam1.addColorStop(0.68, `rgba(${Math.round(rb4[0])},${Math.round(rb4[1])},${Math.round(rb4[2])},${(0.50 * hAmt).toFixed(3)})`);
          beam1.addColorStop(0.82, `rgba(${Math.round(rb1[0])},${Math.round(rb1[1])},${Math.round(rb1[2])},${(0.36 * hAmt).toFixed(3)})`);
          beam1.addColorStop(1.0, 'rgba(0,0,0,0)');
          ctx.fillStyle = beam1;
          ctx.fillRect(0, 0, p.width, p.height);

          // 3. Vivid Screen Hologram Parallel Stripes (high-contrast Pokémon prism bands!)
          ctx.globalCompositeOperation = 'screen';
          const beam2 = ctx.createLinearGradient(
            p.width * 0.15 - tiltShift * 0.85,
            0,
            p.width * 0.95 - tiltShift * 0.85,
            p.height
          );
          beam2.addColorStop(0.0, 'rgba(0,0,0,0)');
          beam2.addColorStop(0.22, `rgba(0,245,255,${(0.24 * hAmt).toFixed(3)})`);
          beam2.addColorStop(0.36, `rgba(255,43,214,${(0.28 * hAmt).toFixed(3)})`);
          beam2.addColorStop(0.49, `rgba(255,236,77,${(0.30 * hAmt).toFixed(3)})`);
          beam2.addColorStop(0.62, `rgba(46,255,155,${(0.26 * hAmt).toFixed(3)})`);
          beam2.addColorStop(0.76, `rgba(139,92,246,${(0.24 * hAmt).toFixed(3)})`);
          beam2.addColorStop(1.0, 'rgba(0,0,0,0)');
          ctx.fillStyle = beam2;
          ctx.fillRect(0, 0, p.width, p.height);

          // 4. Sharp Diagonal Specular Light Streaks (glinting like tilted laminated foil!)
          for (let s = 0; s < 3; s++) {
            const bandCenter = ((0.18 + s * 0.34 + ptr.curX * 0.36 + Math.sin(a.phase * 0.5 + s) * 0.08 + 2) % 1.4) - 0.2;
            const bx = bandCenter * p.width;
            const bw = p.width * (s === 1 ? 0.26 : 0.15);
            const sg = ctx.createLinearGradient(bx - bw, 0, bx + bw, p.height * 0.72);
            const col = s === 0 ? rb1 : s === 1 ? rb2 : rb3;
            sg.addColorStop(0, 'rgba(0,0,0,0)');
            sg.addColorStop(0.42, `rgba(${Math.round(col[0])},${Math.round(col[1])},${Math.round(col[2])},${(0.26 * hAmt).toFixed(3)})`);
            sg.addColorStop(0.5, `rgba(255,255,255,${(0.42 * hAmt).toFixed(3)})`);
            sg.addColorStop(0.58, `rgba(${Math.round(col[0])},${Math.round(col[1])},${Math.round(col[2])},${(0.22 * hAmt).toFixed(3)})`);
            sg.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = sg;
            ctx.fillRect(0, 0, p.width, p.height);
          }
          ctx.restore();

          // 5. Tera-Crystal Faceted Prismatic Corner Shards (T2.2+, inspired by Tera ex cards!)
          if (tl.celestial >= 2.0 && !p.compact) {
            const shardAmt = Math.min(1, (tl.celestial - 1.8) / 2.4) * hAmt;
            const facets: Array<{ pts: Array<[number, number]>; col: RGB }> = [
              { pts: [[10, 10], [66, 10], [28, 52]], col: rb1 },
              { pts: [[66, 10], [104, 10], [56, 38], [28, 52]], col: rb2 },
              { pts: [[10, 10], [28, 52], [10, 88]], col: rb3 },
              { pts: [[p.width - 10, 10], [p.width - 74, 10], [p.width - 34, 48]], col: rb2 },
              { pts: [[p.width - 10, 10], [p.width - 34, 48], [p.width - 10, 84]], col: rb4 },
              { pts: [[10, p.height - 10], [72, p.height - 10], [34, p.height - 52]], col: rb3 },
              { pts: [[10, p.height - 10], [34, p.height - 52], [10, p.height - 92]], col: rb1 },
              { pts: [[p.width - 10, p.height - 10], [p.width - 78, p.height - 10], [p.width - 36, p.height - 54]], col: rb4 },
              { pts: [[p.width - 10, p.height - 10], [p.width - 36, p.height - 54], [p.width - 10, p.height - 96]], col: rb2 },
            ];
            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            for (let fi = 0; fi < facets.length; fi++) {
              const f = facets[fi];
              const tiltFlash = 0.45 + 0.55 * Math.abs(Math.sin(ptr.curX * 2.6 + ptr.curY * 1.9 + fi * 0.9 + a.phase * 0.8));
              ctx.beginPath();
              f.pts.forEach(([px, py], idx) => {
                if (idx === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
              });
              ctx.closePath();
              ctx.fillStyle = `rgba(${Math.round(f.col[0])},${Math.round(f.col[1])},${Math.round(f.col[2])},${(0.24 * shardAmt * tiltFlash).toFixed(3)})`;
              ctx.fill();
              ctx.strokeStyle = `rgba(255,255,255,${(0.46 * shardAmt * tiltFlash).toFixed(3)})`;
              ctx.lineWidth = 0.85;
              ctx.stroke();
            }
            ctx.restore();
          }
        }

        // ---------------------------------------------------------------------
        // LAYER 2C: RANK I AURORA — SWAYING VERTICAL NORTHERN LIGHTS CURTAINS + DIAL
        // ---------------------------------------------------------------------
        if (tl.aurora >= 1.3 && p.tuning.foilAndMotes > 0.04) {
          const aAmt = Math.min(1, (tl.aurora - 1.0) / 3.0) * p.tuning.foilAndMotes;
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          const ribbons = p.compact ? 4 : 7;
          for (let i = 0; i < ribbons; i++) {
            const rx = ((i + 0.5) / ribbons) * p.width + Math.sin(a.phase * 0.8 + i * 1.4) * (p.width * 0.08);
            const rw = p.width * (0.14 + 0.06 * Math.sin(a.phase + i));
            const topY = p.height * (0.04 + 0.08 * Math.sin(a.phase * 0.6 + i * 2));
            const botY = p.height * (0.72 + 0.15 * Math.cos(a.phase * 0.5 + i));
            const rg = ctx.createLinearGradient(rx, topY, rx, botY);
            rg.addColorStop(0, 'rgba(16, 185, 129, 0)');
            rg.addColorStop(0.45, `rgba(45, 212, 191, ${(0.18 * aAmt).toFixed(3)})`);
            rg.addColorStop(0.75, `rgba(110, 231, 183, ${(0.22 * aAmt).toFixed(3)})`);
            rg.addColorStop(1, 'rgba(16, 185, 129, 0)');
            ctx.fillStyle = rg;
            ctx.fillRect(rx - rw * 0.5, topY, rw, botY - topY);
          }
          ctx.restore();

          // Precision rotating cyber-dial ticks (T2.5+)
          if (tl.aurora >= 2.3) {
            const rAmt = Math.min(1, (tl.aurora - 2.1) / 2.2) * p.tuning.foilAndMotes;
            const ticks = p.compact ? 52 : 112;
            const rBase = p.width * 0.315;
            ctx.save();
            for (let i = 0; i < ticks; i++) {
              const ang = (i / ticks) * Math.PI * 2 + a.phase * 0.14;
              const wave = Math.abs(Math.sin(i * 5.7 + a.phase * 1.1));
              const len = (p.compact ? 3 : 5) + wave * (p.compact ? 2.5 : 5.5);
              const topBias = 0.35 + 0.65 * Math.abs(Math.sin(ang + 0.6));
              ctx.strokeStyle = `rgba(153, 246, 228, ${(0.48 * topBias * Math.min(1, rAmt)).toFixed(3)})`;
              ctx.lineWidth = p.compact ? 0.75 : 1.1;
              ctx.beginPath();
              ctx.moveTo(cx + Math.cos(ang) * rBase, cy + Math.sin(ang) * rBase);
              ctx.lineTo(cx + Math.cos(ang) * (rBase + len), cy + Math.sin(ang) * (rBase + len));
              ctx.stroke();
            }
            ctx.restore();
          }
        }

        // ---------------------------------------------------------------------
        // LAYER 2C-2: RANK II TSUKIYOMI 「月読」 — LUNAR CRESCENT + ACOUSTIC RIPPLES
        // Shimmering indigo-silver crescent arc & radiating Japanese reading ripples!
        // ---------------------------------------------------------------------
        if (tl.tsukiyomi >= 0.85 && p.tuning.foilAndMotes > 0.04) {
          const tAmt = Math.min(1, (tl.tsukiyomi - 0.6) / 3.4) * p.tuning.foilAndMotes;
          const moonX = cx + ptr.curX * p.width * 0.08;
          const moonY = cy + ptr.curY * p.height * 0.06;

          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          // 2-3 pulsing acoustic sound-wave rings expanding softly behind the Kanji
          const waveCount = p.compact ? 2 : 3;
          for (let wi = 0; wi < waveCount; wi++) {
            const frac = ((a.phase * 0.24 + wi / waveCount) % 1);
            const r = p.width * (0.16 + frac * 0.34);
            const alpha = (1 - frac) * 0.42 * tAmt;
            ctx.strokeStyle =
              wi % 2 === 0
                ? `rgba(165, 243, 252, ${alpha.toFixed(3)})`
                : `rgba(129, 140, 248, ${alpha.toFixed(3)})`;
            ctx.lineWidth = p.compact ? 0.9 : 1.5;
            ctx.beginPath();
            ctx.arc(moonX, moonY, r, 0, Math.PI * 2);
            ctx.stroke();
          }

          // Luminous silver-indigo crescent arc framing the upper-right horizon (T2+)
          if (tl.tsukiyomi >= 1.8) {
            const arcR = p.width * 0.35;
            const arcAmt = Math.min(1, (tl.tsukiyomi - 1.5) / 2.5) * tAmt;
            ctx.strokeStyle = `rgba(224, 231, 255, ${(0.72 * arcAmt).toFixed(3)})`;
            ctx.lineWidth = p.compact ? 1.4 : 2.4;
            ctx.shadowColor = '#818cf8';
            ctx.shadowBlur = p.compact ? 6 : 14;
            ctx.beginPath();
            ctx.arc(moonX, moonY, arcR, -Math.PI * 0.68 + ptr.curX * 0.18, Math.PI * 0.18 + ptr.curX * 0.18);
            ctx.stroke();
          }
          ctx.restore();
        }

        // ---------------------------------------------------------------------
        // LAYER 2C-3: RANK IV KOTODAMA 「言霊」 — OPALESCENT PEARL SHEEN + SPIRIT MOTES
        // Mother-of-pearl jade-ivory refraction celebrating zero-English-crutch mastery!
        // ---------------------------------------------------------------------
        if (tl.kotodama >= 0.85 && p.tuning.metallicReflection > 0.04) {
          const kAmt = Math.min(1.15, ((tl.kotodama - 0.5) / 3.5) * p.tuning.metallicReflection);
          const shift = (ptr.curX * 0.6 + ptr.curY * 0.35) * p.width;

          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          // Mother-of-pearl diagonal opalescent light ribbon (jade -> ivory -> warm gold pearl)
          const pearlGrad = ctx.createLinearGradient(
            -p.width * 0.25 + shift,
            0,
            p.width * 1.15 + shift,
            p.height
          );
          pearlGrad.addColorStop(0.0, 'rgba(0,0,0,0)');
          pearlGrad.addColorStop(0.28, `rgba(45, 212, 191, ${(0.24 * kAmt).toFixed(3)})`);
          pearlGrad.addColorStop(0.46, `rgba(254, 249, 195, ${(0.36 * kAmt).toFixed(3)})`);
          pearlGrad.addColorStop(0.54, `rgba(255, 255, 255, ${(0.44 * kAmt).toFixed(3)})`);
          pearlGrad.addColorStop(0.68, `rgba(94, 234, 212, ${(0.26 * kAmt).toFixed(3)})`);
          pearlGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
          ctx.fillStyle = pearlGrad;
          ctx.fillRect(0, 0, p.width, p.height);

          // Delicate ascending spirit motes (言霊 embers)
          if (p.tuning.foilAndMotes > 0.05) {
            const moteCount = Math.round((p.compact ? 5 : 14) * p.tuning.foilAndMotes * Math.min(1, kAmt));
            for (let i = 0; i < moteCount; i++) {
              const s = i * 29.3;
              const mx = ((Math.sin(s + a.phase * 0.45) * 0.5 + 0.5) * 0.82 + 0.09) * p.width;
              const my = ((1 - ((a.phase * (0.14 + (i % 3) * 0.04) + i * 0.19) % 1)) * 0.88 + 0.06) * p.height;
              const pulse = 0.4 + 0.6 * Math.sin(a.phase * 2.8 + s);
              const r = Math.max(0.5, (p.compact ? 1.0 : 1.8) * pulse);
              ctx.fillStyle =
                i % 2 === 0
                  ? `rgba(254, 249, 195, ${(0.85 * pulse * Math.min(1, kAmt)).toFixed(3)})`
                  : `rgba(94, 234, 212, ${(0.82 * pulse * Math.min(1, kAmt)).toFixed(3)})`;
              ctx.shadowColor = '#2dd4bf';
              ctx.shadowBlur = p.compact ? 4 : 9;
              ctx.beginPath();
              ctx.arc(mx, my, r, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.restore();
        }

        // ---------------------------------------------------------------------
        // LAYER 2D: RANK III ECLIPSE — PITCH-BLACK OBSIDIAN + 24K GOLD VEINS & RING!
        // ---------------------------------------------------------------------
        if (tl.eclipse >= 1.2) {
          const eAmt = Math.min(1, (tl.eclipse - 1.0) / 3.0);
          // Annular solar eclipse golden corona ring behind Kanji
          if (tl.eclipse >= 2.0) {
            const ringStr = Math.min(1, (tl.eclipse - 1.8) / 2.4) * p.tuning.metallicReflection;
            const ecR = p.width * 0.285;
            ctx.save();
            // Dark occluded moon core
            const coreG = ctx.createRadialGradient(cx, cy, 0, cx, cy, ecR * 1.02);
            coreG.addColorStop(0, `rgba(3, 3, 5, ${(0.78 * eAmt).toFixed(3)})`);
            coreG.addColorStop(0.86, `rgba(6, 5, 4, ${(0.55 * eAmt).toFixed(3)})`);
            coreG.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = coreG;
            ctx.beginPath();
            ctx.arc(cx, cy, ecR * 1.02, 0, Math.PI * 2);
            ctx.fill();

            // Blazing 24K annular gold rim
            ctx.strokeStyle = `rgba(254, 240, 138, ${(0.82 * Math.min(1, ringStr)).toFixed(3)})`;
            ctx.lineWidth = p.compact ? 1.4 : 2.3;
            ctx.shadowColor = '#f59e0b';
            ctx.shadowBlur = p.compact ? 6 : 16;
            ctx.beginPath();
            ctx.arc(cx, cy, ecR, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          // Molten 24K gold kintsugi repair veins reacting to tilt gleam!
          if (tl.eclipse >= 1.8 && p.tuning.metallicReflection > 0.05) {
            const glint = 0.65 + 0.35 * Math.cos(ptr.curX * 2.2 + a.phase);
            ctx.save();
            ctx.strokeStyle = `rgba(253, 224, 71, ${(0.62 * eAmt * glint).toFixed(3)})`;
            ctx.lineWidth = p.compact ? 0.9 : 1.4;
            ctx.shadowColor = '#f59e0b';
            ctx.shadowBlur = p.compact ? 4 : 10;
            ctx.beginPath();
            ctx.moveTo(p.width * 0.06, p.height * 0.86);
            ctx.lineTo(p.width * 0.29, p.height * 0.69);
            ctx.lineTo(p.width * 0.41, p.height * 0.59);
            ctx.moveTo(p.width * 0.29, p.height * 0.69);
            ctx.lineTo(p.width * 0.43, p.height * 0.92);
            ctx.moveTo(p.width * 0.94, p.height * 0.16);
            ctx.lineTo(p.width * 0.71, p.height * 0.33);
            ctx.lineTo(p.width * 0.60, p.height * 0.43);
            ctx.stroke();
            ctx.restore();
          }

          // Rising golden ember sparks
          if (p.tuning.foilAndMotes > 0.05) {
            const count = Math.round((p.compact ? 5 : 14) * p.tuning.foilAndMotes * eAmt);
            for (let i = 0; i < count; i++) {
              const seed = i * 43.17;
              const mx = ((Math.sin(seed + a.phase * 0.5) * 0.5 + 0.5) * 0.84 + 0.08) * p.width;
              const my = ((1 - ((a.phase * (0.16 + (i % 4) * 0.04) + i * 0.17) % 1)) * 0.9 + 0.05) * p.height;
              const pulse = 0.45 + 0.55 * Math.sin(a.phase * 3.1 + seed);
              const r = Math.max(0.4, (p.compact ? 0.85 : 1.55) * (0.5 + 0.5 * pulse));
              ctx.save();
              ctx.fillStyle = `rgba(254, 240, 138, ${(0.85 * pulse * eAmt).toFixed(3)})`;
              ctx.shadowColor = '#f59e0b';
              ctx.shadowBlur = p.compact ? 4 : 8;
              ctx.beginPath();
              ctx.arc(mx, my, r, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          }
        }

        // ---------------------------------------------------------------------
        // LAYER 2D-2: RANK III SUMI 「墨流」 — SUMI-E INK WASH + VERMILION HANKO SEAL!
        // Translucent charcoal-washi calligraphy brush sweep & illuminated hanko stamp!
        // ---------------------------------------------------------------------
        if (tl.sumi >= 0.85) {
          const sumiAmt = Math.min(1.1, (tl.sumi - 0.55) / 3.4);
          const sweepShift = (ptr.curX * 0.35 + ptr.curY * 0.2) * p.width;

          // 1. Diagonal Japanese Sumi-e ink-wash & warm washi mist ribbons
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          const inkWave = ctx.createLinearGradient(
            -p.width * 0.15 + sweepShift,
            p.height * 0.12,
            p.width * 1.05 + sweepShift,
            p.height * 0.86
          );
          inkWave.addColorStop(0.0, 'rgba(0,0,0,0)');
          inkWave.addColorStop(0.28, `rgba(245, 239, 230, ${(0.11 * sumiAmt).toFixed(3)})`);
          inkWave.addColorStop(0.48, `rgba(230, 57, 70, ${(0.22 * sumiAmt).toFixed(3)})`);
          inkWave.addColorStop(0.64, `rgba(245, 239, 230, ${(0.16 * sumiAmt).toFixed(3)})`);
          inkWave.addColorStop(1.0, 'rgba(0,0,0,0)');
          ctx.fillStyle = inkWave;
          ctx.fillRect(0, 0, p.width, p.height);

          // 2. Curved calligraphic brush arc framing the kanji
          if (tl.sumi >= 1.4) {
            const brushAmt = Math.min(1, (tl.sumi - 1.2) / 2.6) * sumiAmt;
            ctx.strokeStyle = `rgba(245, 239, 230, ${(0.34 * brushAmt).toFixed(3)})`;
            ctx.lineWidth = p.compact ? 1.5 : 3.0;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(cx, cy, p.width * 0.365, Math.PI * 0.65 + ptr.curX * 0.12, Math.PI * 1.72 + ptr.curX * 0.12);
            ctx.stroke();

            ctx.strokeStyle = `rgba(230, 57, 70, ${(0.52 * brushAmt).toFixed(3)})`;
            ctx.lineWidth = p.compact ? 1.0 : 1.7;
            ctx.shadowColor = '#e63946';
            ctx.shadowBlur = p.compact ? 4 : 10;
            ctx.beginPath();
            ctx.arc(cx, cy, p.width * 0.39, -Math.PI * 0.25 + ptr.curY * 0.1, Math.PI * 0.36 + ptr.curY * 0.1);
            ctx.stroke();
          }
          ctx.restore();

          // 3. Traditional Vermilion Square Hanko Stamp 「墨」 in bottom-right corner (T2+)
          if (tl.sumi >= 1.8 && !p.compact) {
            const hankoAmt = Math.min(1, (tl.sumi - 1.5) / 2.2);
            const hSize = Math.round(p.width * 0.105);
            const hx = p.width - hSize - 14;
            const hy = p.height - hSize - 16;
            ctx.save();
            ctx.globalAlpha = 0.88 * hankoAmt;
            ctx.fillStyle = 'rgba(201, 42, 42, 0.24)';
            ctx.strokeStyle = `rgba(239, 68, 68, ${(0.88 * hankoAmt).toFixed(3)})`;
            ctx.lineWidth = 1.6;
            ctx.shadowColor = '#dc2626';
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.roundRect(hx, hy, hSize, hSize, 3.5);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#fecaca';
            ctx.font = `700 ${Math.round(hSize * 0.64)}px ${KANJI_STACK}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('墨', hx + hSize / 2, hy + hSize / 2 + 0.5);
            ctx.restore();
          }

          // 4. Floating sumi-vermilion ink droplets (T2.5+)
          if (tl.sumi >= 2.2 && p.tuning.foilAndMotes > 0.05) {
            const count = Math.round((p.compact ? 4 : 11) * p.tuning.foilAndMotes * Math.min(1, sumiAmt));
            for (let i = 0; i < count; i++) {
              const seed = i * 53.9;
              const mx = ((Math.sin(seed + a.phase * 0.35) * 0.5 + 0.5) * 0.84 + 0.08) * p.width;
              const my = (((a.phase * (0.1 + (i % 3) * 0.03) + i * 0.21) % 1) * 0.88 + 0.06) * p.height;
              const pulse = 0.4 + 0.6 * Math.sin(a.phase * 2.3 + seed);
              const r = Math.max(0.5, (p.compact ? 0.9 : 1.7) * pulse);
              ctx.save();
              ctx.fillStyle =
                i % 3 === 0
                  ? `rgba(239, 68, 68, ${(0.82 * pulse).toFixed(3)})`
                  : `rgba(245, 239, 230, ${(0.64 * pulse).toFixed(3)})`;
              ctx.beginPath();
              ctx.arc(mx, my, r, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          }
        }

        // ---------------------------------------------------------------------
        // LAYER 2E: RANK IV SINGULARITY — BLACK HOLE EVENT HORIZON + ACCRETION DISK
        // ---------------------------------------------------------------------
        if (tl.singularity > 0.25) {
          const sStr = Math.min(1, tl.singularity / 3.8);
          if (p.tuning.voidContrast > 0.02) {
            const vg = ctx.createRadialGradient(cx, cy, p.width * 0.04, cx, cy, p.width * 0.54);
            const va = Math.min(0.86, (0.34 + p.tuning.voidContrast * 0.54) * sStr);
            vg.addColorStop(0, `rgba(1, 0, 4, ${va.toFixed(3)})`);
            vg.addColorStop(0.55, `rgba(12, 3, 28, ${(va * 0.46).toFixed(3)})`);
            vg.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = vg;
            ctx.fillRect(0, 0, p.width, p.height);
          }
          if (tl.singularity >= 2.0) {
            const rAmt = Math.min(1, (tl.singularity - 1.8) / 2.4);
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(-0.22 + ptr.curX * 0.14);
            ctx.scale(1, 0.31);
            const accR = p.width * 0.44;
            const ringGrad = ctx.createLinearGradient(-accR, 0, accR, 0);
            ringGrad.addColorStop(0, 'rgba(168,85,247,0)');
            ringGrad.addColorStop(0.28, `rgba(192,132,252,${(0.75 * rAmt).toFixed(3)})`);
            ringGrad.addColorStop(0.5, `rgba(251,191,36,${(0.9 * rAmt).toFixed(3)})`);
            ringGrad.addColorStop(0.72, `rgba(192,132,252,${(0.75 * rAmt).toFixed(3)})`);
            ringGrad.addColorStop(1, 'rgba(168,85,247,0)');
            ctx.strokeStyle = ringGrad;
            ctx.lineWidth = p.compact ? 2.2 : 4.5;
            ctx.shadowColor = '#c084fc';
            ctx.shadowBlur = p.compact ? 6 : 18;
            ctx.beginPath();
            ctx.arc(0, 0, accR, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }

        // ---------------------------------------------------------------------
        // LAYER 2F: RANK II SOLARIS — FIERY SOLAR CORONA WAVES
        // ---------------------------------------------------------------------
        if (tl.solaris >= 1.5 && p.tuning.lensFlareIntensity > 0.04) {
          const sAmt = Math.min(1, (tl.solaris - 1.2) / 3.0) * p.tuning.lensFlareIntensity;
          for (let w = 0; w < 3; w++) {
            const prog = (a.phase * 0.36 + w * 0.33) % 1;
            const rr = Math.max(2, prog * p.width * 0.64);
            const alpha = Math.sin(prog * Math.PI) * 0.4 * sAmt;
            if (alpha > 0.01) {
              ctx.save();
              ctx.strokeStyle = `rgba(255, 138, 60, ${Math.min(0.88, alpha).toFixed(3)})`;
              ctx.lineWidth = Math.max(0.6, (1 - prog) * (p.compact ? 1.6 : 3.4));
              ctx.shadowColor = '#f97316';
              ctx.shadowBlur = p.compact ? 5 : 15;
              ctx.beginPath();
              ctx.arc(cx, cy, rr, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }
          }
        }

        // ---------------------------------------------------------------------
        // LAYER 2G: RANK I STARLIGHT & SAKURA PARTICLES
        // ---------------------------------------------------------------------
        if (tl.starlight >= 1.2 && p.tuning.foilAndMotes > 0.05) {
          const sAmt = Math.min(1, (tl.starlight - 1.0) / 2.6) * p.tuning.foilAndMotes;
          const count = Math.round((p.compact ? 6 : 16) * sAmt);
          for (let i = 0; i < count; i++) {
            const seed = i * 91.7;
            const sx = ((Math.sin(seed * 1.3) * 0.5 + 0.5) * 0.88 + 0.06) * p.width;
            const sy = ((Math.cos(seed * 0.9) * 0.5 + 0.5) * 0.88 + 0.06) * p.height;
            const tw = Math.pow(Math.sin(a.phase * 2.6 + seed) * 0.5 + 0.5, 2.2);
            const r = Math.max(0.4, (p.compact ? 0.7 : 1.3) * (0.4 + tw * 0.95));
            ctx.fillStyle = `rgba(212, 255, 255, ${(0.85 * tw * Math.min(1, sAmt)).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(sx, sy, r, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        if (tl.sakura >= 1.3 && p.tuning.foilAndMotes > 0.05) {
          const bAmt = Math.min(1, (tl.sakura - 1.1) / 2.6) * p.tuning.foilAndMotes;
          const count = Math.round((p.compact ? 4 : 11) * bAmt);
          for (let i = 0; i < count; i++) {
            const seed = i * 61.3;
            const tFlow = (a.phase * (0.11 + (i % 3) * 0.03) + i * 0.23) % 1;
            const px = ((tFlow * 0.95 + Math.sin(seed + a.phase * 0.7) * 0.08 + 1) % 1) * p.width;
            const py = ((tFlow * 0.85 + (i % 5) * 0.18) % 1) * p.height;
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(a.phase * 0.65 + seed);
            ctx.fillStyle = `rgba(253, 210, 245, ${(0.48 * Math.min(1, bAmt)).toFixed(3)})`;
            ctx.beginPath();
            ctx.ellipse(0, 0, p.compact ? 2.3 : 4.6, p.compact ? 1.1 : 2.2, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }

        // Subtle Quasar crosshair + faint echo watermark glyph (like Screenshot #1!)
        if (!p.compact && tl.quasar >= 2.8) {
          const qAmt = Math.min(1, (tl.quasar - 2.6) / 2.0);
          ctx.save();
          ctx.fillStyle = `rgba(255, 255, 255, ${(0.16 * qAmt).toFixed(3)})`;
          ctx.fillRect(cx - 0.4, p.height * 0.2, 0.8, p.height * 0.6);
          ctx.fillRect(p.width * 0.12, cy - 0.4, p.width * 0.76, 0.8);
          ctx.font = `600 ${p.width * 0.34}px ${KANJI_STACK}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = `rgba(255, 255, 255, ${(0.075 * qAmt).toFixed(3)})`;
          ctx.fillText(p.char || '鉄', cx, cy - p.height * 0.13);
          ctx.restore();
        }

        // Optional minimal info text
        if (!p.tuning.minimalCard && !p.compact) {
          const rounded = Math.round(maxLvl) as EvolutionTier;
          const tierObj = EVOLUTION_TIERS[rounded] ?? EVOLUTION_TIERS[0];
          ctx.font = `500 10px ${UI_STACK}`;
          ctx.fillStyle = maxLvl < 0.5 ? 'rgba(255,255,255,0.42)' : 'rgba(255,255,255,0.85)';
          ctx.fillText(`PEAK T${rounded} · ${tierObj.name.toUpperCase()}`, 18, 28);
          if (p.meaning) {
            ctx.font = `400 11px ${UI_STACK}`;
            ctx.fillStyle = maxLvl < 0.5 ? 'rgba(255,255,255,0.34)' : 'rgba(255,255,255,0.75)';
            ctx.fillText(p.meaning.slice(0, 26), 18, 44);
          }
          const activeLabels = getActiveEssences(p.tiers)
            .sort((x, y) => y.tier - x.tier)
            .slice(0, 3)
            .map((x) => `${CONDENSED_ESSENCES[x.id].name} T${x.tier}`)
            .join(' · ');
          ctx.font = `400 10.5px ${UI_STACK}`;
          ctx.fillStyle = maxLvl < 0.5 ? 'rgba(255,255,255,0.34)' : 'rgba(255,255,255,0.82)';
          ctx.fillText(p.reading ? `${p.reading} · ${activeLabels || 'Unforged'}` : activeLabels || 'Unforged', 18, p.height - 20);
        }

        // ---------------------------------------------------------------------
        // LAYER 3: KANJI TYPOGRAPHY (HOLLOW -> CHROME EMBOSSED -> CHROMATIC -> RAINBOW NEON!)
        // ---------------------------------------------------------------------
        const glyph = p.char || '鉄';
        const glyphLen = Array.from(glyph).length;
        const fontSize = glyphLen >= 2 ? p.width * 0.34 : p.width * 0.45;
        ctx.save();
        ctx.font = `600 ${fontSize}px ${KANJI_STACK}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const hollowAlpha = activeCount === 0 ? 1 : Math.max(0, 1 - maxLvl * 1.25);
        const fillAlpha = activeCount === 0 ? 0 : Math.min(1, maxLvl * 1.25);
        const blurScale = p.compact ? 0.48 : 1;

        const rawNeon =
          maxLvl <= 0.4
            ? 0
            : maxLvl < 2
              ? ((maxLvl - 0.4) / 1.6) * 0.38
              : maxLvl < 3
                ? 0.38 + (maxLvl - 2) * 0.48
                : maxLvl < 4
                  ? 0.86 + (maxLvl - 3) * 0.46
                  : 1.32 + (maxLvl - 4) * 0.52;
        const neon = rawNeon * p.tuning.neonGlow;

        // 3A. QUASAR — TRUE RGB CHROMATIC ABERRATION SPLIT!
        if (fillAlpha > 0.1 && tl.quasar >= 1.8 && p.tuning.chromaticAberration > 0.05) {
          const cStr = Math.min(1, (tl.quasar - 1.5) / 2.8) * p.tuning.chromaticAberration;
          const jitter = 1 + 0.38 * Math.sin(a.phase * 4.2) + 0.18 * Math.sin(a.phase * 11.7);
          const offX = (p.compact ? 1.8 : 4.4) * cStr * jitter;
          const offY = (p.compact ? 0.6 : 1.4) * cStr * Math.cos(a.phase * 3.1);

          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          ctx.globalAlpha = fillAlpha * Math.min(0.88, 0.62 * cStr);
          ctx.fillStyle = '#00f5ff';
          ctx.shadowColor = '#00f5ff';
          ctx.shadowBlur = 10 * blurScale;
          ctx.fillText(glyph, cx - offX, cy - offY);

          ctx.globalAlpha = fillAlpha * Math.min(0.88, 0.65 * cStr);
          ctx.fillStyle = '#ff2a85';
          ctx.shadowColor = '#ff2a85';
          ctx.shadowBlur = 10 * blurScale;
          ctx.fillText(glyph, cx + offX, cy + offY);
          ctx.restore();
        }

        const hasRainbowNeon = tl.celestial >= 1.5;
        const isPureMercury = tl.mercury >= 2.2 && tl.mercury >= maxLvl - 0.5 && !hasRainbowNeon;

        if (fillAlpha > 0.01) {
          // Physical engraved drop shadow when Mercury metallic card leads!
          if (isPureMercury) {
            ctx.save();
            ctx.globalAlpha = fillAlpha * 0.72;
            ctx.fillStyle = '#02040a';
            ctx.fillText(glyph, cx + 1.5 * blurScale, cy + 2.2 * blurScale);
            ctx.restore();
          }

          if (hasRainbowNeon && neon > 0.08) {
            const pAmt = Math.min(1, (tl.celestial - 1.2) / 2.6);
            ctx.save();
            ctx.globalAlpha = fillAlpha * pAmt;
            ctx.shadowColor = rgbToHex(rb1);
            ctx.shadowBlur = (22 + neon * 34) * blurScale;
            ctx.fillStyle = rgbToHex(rb1);
            ctx.fillText(glyph, cx - 1.6 * blurScale, cy);
            ctx.shadowColor = rgbToHex(rb2);
            ctx.shadowBlur = (16 + neon * 26) * blurScale;
            ctx.fillStyle = rgbToHex(rb2);
            ctx.fillText(glyph, cx + 1.6 * blurScale, cy);
            ctx.restore();
          } else if (neon > 0.08) {
            ctx.save();
            ctx.globalAlpha = fillAlpha;
            ctx.shadowColor = `rgba(${accentRgb[0]},${accentRgb[1]},${accentRgb[2]},${Math.min(1, 0.62 + neon * 0.35).toFixed(3)})`;
            ctx.shadowBlur = (16 + neon * 34) * blurScale;
            ctx.fillStyle = `rgba(${accentRgb[0]},${accentRgb[1]},${accentRgb[2]},${Math.min(0.92, 0.28 + neon * 0.36).toFixed(3)})`;
            ctx.fillText(glyph, cx, cy);
            ctx.restore();
          }

          if (neon > 0.65) {
            ctx.save();
            ctx.globalAlpha = fillAlpha * Math.min(1, (neon - 0.6) * 1.25);
            ctx.shadowColor = hasRainbowNeon ? rgbToHex(rb3) : `rgba(${secRgb[0]},${secRgb[1]},${secRgb[2]},0.98)`;
            ctx.shadowBlur = (8 + neon * 14) * blurScale;
            ctx.fillStyle = '#ffffff';
            ctx.fillText(glyph, cx, cy);
            ctx.restore();
          }

          // Main Kanji Ink Fill (Embossed Liquid Chrome | Rainbow Spectral | Aura Neon Gradient)
          ctx.save();
          ctx.globalAlpha = fillAlpha;
          const kGrad = ctx.createLinearGradient(
            cx - fontSize * 0.48 + ptr.curX * 26,
            cy - fontSize * 0.45,
            cx + fontSize * 0.48 + ptr.curX * 26,
            cy + fontSize * 0.45
          );
          if (hasRainbowNeon && tl.celestial >= 1.8) {
            // Stamped holographic rainbow chrome Kanji fill (gliding with tilt!)
            kGrad.addColorStop(0.0, rgbToHex(mixRgb([255, 255, 255], rb1, 0.72)));
            kGrad.addColorStop(0.28, '#ffffff');
            kGrad.addColorStop(0.52, rgbToHex(mixRgb([255, 255, 255], rb2, 0.68)));
            kGrad.addColorStop(0.76, rgbToHex(mixRgb([255, 255, 255], rb3, 0.72)));
            kGrad.addColorStop(1.0, rgbToHex(mixRgb([255, 255, 255], rb4, 0.76)));
          } else if (isPureMercury) {
            // Liquid chrome mirror reflection across the Kanji strokes!
            kGrad.addColorStop(0.0, '#94a3b8');
            kGrad.addColorStop(0.32, '#f8fafc');
            kGrad.addColorStop(0.50, '#ffffff');
            kGrad.addColorStop(0.68, '#cbd5e1');
            kGrad.addColorStop(1.0, '#64748b');
          } else {
            const tintMix = Math.min(0.68, Math.max(0, (maxLvl - 1.1) * 0.17));
            kGrad.addColorStop(0, rgbToHex(mixRgb([255, 255, 255], secRgb, tintMix * 0.72)));
            kGrad.addColorStop(1, rgbToHex(mixRgb([240, 244, 250], accentRgb, tintMix)));
          }
          ctx.shadowColor =
            neon > 0.05
              ? hasRainbowNeon
                ? rgbToHex(rb2)
                : `rgba(${secRgb[0]},${secRgb[1]},${secRgb[2]},${Math.min(0.95, 0.35 + neon * 0.42).toFixed(3)})`
              : 'transparent';
          ctx.shadowBlur = neon > 0.05 ? (6 + neon * 10) * blurScale : 0;
          ctx.fillStyle = kGrad;
          ctx.fillText(glyph, cx, cy);
          if (hasRainbowNeon && tl.celestial >= 2.0 && !p.compact) {
            ctx.shadowBlur = 0;
            ctx.lineWidth = 1.0;
            ctx.strokeStyle = 'rgba(255,255,255,0.72)';
            ctx.strokeText(glyph, cx, cy);
          }
          ctx.restore();
        }

        // Tier 0 Empty Hollow White Contour Kanji!
        if (hollowAlpha > 0.01) {
          ctx.save();
          ctx.globalAlpha = hollowAlpha * 0.88;
          ctx.lineJoin = 'round';
          ctx.lineWidth = p.tuning.hollowStroke * (p.compact ? 0.75 : 1);
          ctx.strokeStyle = '#ffffff';
          ctx.strokeText(glyph, cx, cy);
          ctx.restore();
        }
        ctx.restore();

        // ---------------------------------------------------------------------
        // LAYER 4: FOREGROUND ANAMORPHIC CINEMA LENS FLARE (REDSHIFT!)
        // ---------------------------------------------------------------------
        if (tl.redshift >= 1.8 && p.tuning.lensFlareIntensity > 0.05) {
          const fStr = Math.min(1, (tl.redshift - 1.6) / 2.6) * p.tuning.lensFlareIntensity;
          const fx = cx + ptr.curX * p.width * 0.22;
          const fy = cy - p.height * 0.13 + ptr.curY * p.height * 0.12;

          ctx.save();
          ctx.globalCompositeOperation = 'screen';

          const streakW = p.width * (0.98 + fStr * 0.25);
          const streakH = Math.max(2, (p.compact ? 4 : 9.5) * fStr);
          const streakGrad = ctx.createLinearGradient(fx - streakW * 0.5, fy, fx + streakW * 0.5, fy);
          streakGrad.addColorStop(0, 'rgba(0,0,0,0)');
          streakGrad.addColorStop(0.32, `rgba(255, 86, 140, ${(0.36 * fStr).toFixed(3)})`);
          streakGrad.addColorStop(0.5, `rgba(255, 255, 255, ${Math.min(0.95, 0.7 * fStr).toFixed(3)})`);
          streakGrad.addColorStop(0.68, `rgba(255, 86, 140, ${(0.36 * fStr).toFixed(3)})`);
          streakGrad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = streakGrad;
          ctx.beginPath();
          ctx.ellipse(fx, fy, streakW * 0.5, streakH * 0.5, 0, 0, Math.PI * 2);
          ctx.fill();

          const starR = Math.max(2, (p.compact ? 12 : 28) * fStr);
          const sg = ctx.createRadialGradient(fx, fy, 0, fx, fy, starR);
          sg.addColorStop(0, `rgba(255,255,255,${Math.min(0.95, 0.85 * fStr).toFixed(3)})`);
          sg.addColorStop(0.35, `rgba(244,63,94,${(0.48 * fStr).toFixed(3)})`);
          sg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(fx, fy, starR, 0, Math.PI * 2);
          ctx.fill();

          const gx2 = p.width - fx;
          const gy2 = p.height - fy;
          const ghostR = Math.max(2, (p.compact ? 6 : 16) * fStr);
          ctx.strokeStyle = `rgba(255, 130, 175, ${(0.35 * fStr).toFixed(3)})`;
          ctx.lineWidth = p.compact ? 0.8 : 1.5;
          ctx.beginPath();
          ctx.arc(gx2, gy2, ghostR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // ---------------------------------------------------------------------
        // LAYER 4B: CELESTIAL POKÉMON SECRET-RARE 4-POINT HOLO GLITTER STARS (✦)
        // + SCULPTED METALLIC-RAINBOW OUTER BORDER FRAME (like Japanese Holo Cards!)
        // ---------------------------------------------------------------------
        if (tl.celestial >= 1.2 && p.tuning.metallicReflection > 0.04) {
          const hAmt = Math.min(1.2, ((tl.celestial - 0.8) / 3.2) * p.tuning.metallicReflection);

          // Twinkling 4-point diamond holo starbursts that flare as the light beam sweeps!
          const starCount = p.compact ? 7 : 22;
          const beamNorm = 0.5 + ptr.curX * 0.42;
          for (let i = 0; i < starCount; i++) {
            const sx = ((Math.sin(i * 127.1 + 19.3) * 0.5 + 0.5) * 0.82 + 0.09) * p.width;
            const sy = ((Math.cos(i * 311.7 + 7.1) * 0.5 + 0.5) * 0.82 + 0.09) * p.height;
            const diagPos = (sx / p.width) * 0.72 + (sy / p.height) * 0.28;
            const beamProximity = Math.exp(-Math.pow((diagPos - beamNorm) * 4.2, 2));
            const twinkle = Math.pow(Math.sin(a.phase * 3.1 + i * 2.13) * 0.5 + 0.5, 2.0);
            const intensity = Math.min(1, (0.22 * twinkle + 0.88 * beamProximity * (0.45 + 0.55 * twinkle)) * hAmt);
            const starSize = (p.compact ? 4.5 : 8.5 + (i % 3) * 4.2) * (0.55 + 0.65 * beamProximity);
            const starCol = rgbToHex(hslToRgb(rainbowHue + i * 37, 1.0, 0.72));
            drawHoloStarGlint(ctx, sx, sy, starSize, starCol, intensity);
          }

          // Sculpted Japanese Pokémon Holo Silver-Rainbow Outer Frame (T2+)
          if (tl.celestial >= 1.6) {
            const frameAmt = Math.min(1, (tl.celestial - 1.4) / 2.2) * Math.min(1.15, p.tuning.metallicReflection);
            const borderW = p.compact ? 3.5 : 8.5;
            const shiftF = (ptr.curX * 0.8 + ptr.curY * 0.45) * p.width;

            ctx.save();
            // Metallic-rainbow beveled perimeter stroke (drawn inside clipped card!)
            const frameGrad = ctx.createLinearGradient(
              -p.width * 0.3 + shiftF,
              0,
              p.width * 1.3 + shiftF,
              p.height
            );
            frameGrad.addColorStop(0.0, `rgba(226,232,240,${(0.92 * frameAmt).toFixed(3)})`);
            frameGrad.addColorStop(0.16, `rgba(${Math.round(rb1[0])},${Math.round(rb1[1])},${Math.round(rb1[2])},${(0.95 * frameAmt).toFixed(3)})`);
            frameGrad.addColorStop(0.34, `rgba(${Math.round(rb2[0])},${Math.round(rb2[1])},${Math.round(rb2[2])},${(0.96 * frameAmt).toFixed(3)})`);
            frameGrad.addColorStop(0.50, `rgba(255,255,255,${(0.98 * frameAmt).toFixed(3)})`);
            frameGrad.addColorStop(0.66, `rgba(${Math.round(rb3[0])},${Math.round(rb3[1])},${Math.round(rb3[2])},${(0.96 * frameAmt).toFixed(3)})`);
            frameGrad.addColorStop(0.84, `rgba(${Math.round(rb4[0])},${Math.round(rb4[1])},${Math.round(rb4[2])},${(0.95 * frameAmt).toFixed(3)})`);
            frameGrad.addColorStop(1.0, `rgba(203,213,225,${(0.92 * frameAmt).toFixed(3)})`);

            ctx.strokeStyle = frameGrad;
            ctx.lineWidth = borderW * 2;
            ctx.beginPath();
            ctx.roundRect(0, 0, p.width, p.height, radius);
            ctx.stroke();

            // Crisp machined inner dark+light bezel separating the holo frame from the Kanji window!
            if (!p.compact) {
              ctx.strokeStyle = `rgba(6, 6, 12, ${(0.72 * frameAmt).toFixed(3)})`;
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.roundRect(borderW, borderW, p.width - borderW * 2, p.height - borderW * 2, Math.max(4, radius - 5));
              ctx.stroke();

              ctx.strokeStyle = `rgba(255, 255, 255, ${(0.78 * frameAmt).toFixed(3)})`;
              ctx.lineWidth = 0.85;
              ctx.beginPath();
              ctx.roundRect(borderW + 1.2, borderW + 1.2, p.width - (borderW + 1.2) * 2, p.height - (borderW + 1.2) * 2, Math.max(4, radius - 6));
              ctx.stroke();
            }
            ctx.restore();
          }
        }

        // CELESTIAL 「極」 Sovereign Holo Crest (top-right inside frame at T2.5+)
        if (tl.celestial >= 2.2 && !p.compact) {
          const kAlpha = Math.min(0.98, (tl.celestial - 2.0) / 2.0);
          ctx.save();
          ctx.font = `700 13px ${KANJI_STACK}`;
          ctx.textAlign = 'right';
          ctx.textBaseline = 'top';
          ctx.shadowColor = rgbToHex(rb1);
          ctx.shadowBlur = 14;
          ctx.fillStyle = `rgba(255, 255, 255, ${kAlpha.toFixed(3)})`;
          ctx.fillText('極', p.width - 17, 15);
          ctx.restore();
        }

        // LIVE UPGRADE SHOCKWAVE + SPARKS
        const burstAge = now - a.burstAt;
        if (!p.compact && a.burstAt > 0 && burstAge >= 0 && burstAge < 850) {
          const u = Math.max(0, Math.min(1, burstAge / 850));
          const easeOut = 1 - Math.pow(1 - u, 3);
          const ringR = Math.max(0.5, easeOut * p.width * 0.92);
          ctx.save();
          ctx.strokeStyle = `rgba(${secRgb[0]},${secRgb[1]},${secRgb[2]},${((1 - u) * 0.92).toFixed(3)})`;
          ctx.lineWidth = Math.max(0.5, (1 - u) * 5 + 1);
          ctx.shadowColor = domCols.primaryHex;
          ctx.shadowBlur = 18;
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
            const sparkR = Math.max(0.35, sp.size * (0.4 + 0.6 * alpha));
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.fillStyle = sp.color;
            ctx.shadowColor = sp.color;
            ctx.shadowBlur = 8;
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, sparkR, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            alive.push(sp);
          }
          a.sparks = alive;
        }

        ctx.restore(); // end card clip

        // ---------------------------------------------------------------------
        // OUTER PHYSICAL CONTOUR / CHROME RIM / RAINBOW PRISM RIM
        // ---------------------------------------------------------------------
        const contourAlpha =
          maxLvl < 0.3
            ? 0.28 * p.tuning.contourOpacity
            : Math.min(0.96, (0.28 + maxLvl * 0.13) * p.tuning.contourOpacity);

        ctx.save();
        if (tl.celestial >= 2.8) {
          const rimGrad = ctx.createLinearGradient(0, 0, p.width, p.height);
          rimGrad.addColorStop(0, `rgba(${Math.round(rb1[0])},${Math.round(rb1[1])},${Math.round(rb1[2])},${contourAlpha.toFixed(3)})`);
          rimGrad.addColorStop(0.5, `rgba(${Math.round(rb2[0])},${Math.round(rb2[1])},${Math.round(rb2[2])},${contourAlpha.toFixed(3)})`);
          rimGrad.addColorStop(1, `rgba(${Math.round(rb3[0])},${Math.round(rb3[1])},${Math.round(rb3[2])},${contourAlpha.toFixed(3)})`);
          ctx.strokeStyle = rimGrad;
          ctx.lineWidth = p.compact ? 1.5 : 2.1;
        } else if (tl.mercury >= 2.2) {
          // Physical mirror-chrome edge catching directional light!
          const mx = cx + ptr.curX * p.width * 0.5;
          const rimGrad = ctx.createLinearGradient(mx - p.width * 0.5, 0, mx + p.width * 0.5, p.height);
          rimGrad.addColorStop(0, `rgba(100,116,139,${(contourAlpha * 0.7).toFixed(3)})`);
          rimGrad.addColorStop(0.5, `rgba(255,255,255,${contourAlpha.toFixed(3)})`);
          rimGrad.addColorStop(1, `rgba(148,163,184,${(contourAlpha * 0.75).toFixed(3)})`);
          ctx.strokeStyle = rimGrad;
          ctx.lineWidth = p.compact ? 1.4 : 1.9;
        } else if (activeCount >= 2 && maxLvl >= 1.5) {
          const rimGrad = ctx.createLinearGradient(0, 0, p.width, p.height);
          rimGrad.addColorStop(0, `rgba(${accentRgb[0]},${accentRgb[1]},${accentRgb[2]},${contourAlpha.toFixed(3)})`);
          rimGrad.addColorStop(1, `rgba(${secRgb[0]},${secRgb[1]},${secRgb[2]},${contourAlpha.toFixed(3)})`);
          ctx.strokeStyle = rimGrad;
          ctx.lineWidth = p.compact ? 1.2 : 1.5;
        } else {
          const borderRgb =
            activeCount === 0
              ? ([255, 255, 255] as RGB)
              : mixRgb([255, 255, 255], accentRgb, Math.min(1, maxLvl * 0.38));
          ctx.strokeStyle = `rgba(${Math.round(borderRgb[0])},${Math.round(borderRgb[1])},${Math.round(borderRgb[2])},${contourAlpha.toFixed(3)})`;
          ctx.lineWidth = maxLvl >= 4 ? 1.55 : 1.15;
        }
        ctx.beginPath();
        ctx.roundRect(0.75, 0.75, p.width - 1.5, p.height - 1.5, radius - 0.5);
        ctx.stroke();
        ctx.restore();
      } finally {
        if (!disposed) {
          raf = requestAnimationFrame(renderFrame);
        }
      }
    };

    raf = requestAnimationFrame(renderFrame);
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
    };
  }, [compact]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (compact) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1; // -1..1
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1; // -1..1
    pointerRef.current.tx = Math.max(-1, Math.min(1, nx));
    pointerRef.current.ty = Math.max(-1, Math.min(1, ny));
    pointerRef.current.active = true;
    if (tuning.tilt3D) {
      const rotY = nx * 11;
      const rotX = -ny * 10;
      setTiltTransform(`perspective(900px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) scale(1.02)`);
    }
  };

  const handlePointerLeave = () => {
    pointerRef.current.active = false;
    pointerRef.current.tx = 0;
    pointerRef.current.ty = 0;
    setTiltTransform('perspective(900px) rotateX(0deg) rotateY(0deg) scale(1)');
  };

  const maxT = getMaxTier(tiers);
  const cols = resolveDominantStackColors(tiers);
  const outerGlowStrength = maxT === 0 ? 0 : Math.min(1, (maxT / 5) * tuning.vibrancy);

  return (
    <div
      onClick={onClick}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative inline-block select-none cursor-pointer"
      style={{
        width,
        height,
        borderRadius: compact ? 10 : 14,
        transform: compact ? undefined : tiltTransform,
        transition: pointerRef.current.active
          ? 'transform 90ms ease-out'
          : 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
        willChange: 'transform',
        boxShadow:
          outerGlowStrength <= 0.01
            ? '0 10px 30px -10px rgba(0, 0, 0, 0.7)'
            : `0 0 ${(compact ? 10 : 20) + maxT * (compact ? 6 : 15)}px -5px ${cols.glowHex}${Math.round(
                outerGlowStrength * (compact ? 120 : 165)
              )
                .toString(16)
                .padStart(2, '0')}, 0 18px 44px -12px rgba(0,0,0,0.85)`,
      }}
    >
      <canvas
        ref={canvasRef}
        style={{ width, height, display: 'block', borderRadius: compact ? 10 : 14 }}
      />
    </div>
  );
};
