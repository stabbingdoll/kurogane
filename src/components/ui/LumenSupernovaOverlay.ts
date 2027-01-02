// =============================================================================
// POINT 01 — LUMEN SUPERNOVA PURCHASE BURST ENGINE
// High-DPI, frame-time driven pressurized liquid swell + miniature supernova
// detonation anchored directly to the purchased hint button's Proto-Aether seal.
//
// Design contracts:
//  - Zero extra WebGL contexts: captures a crisp high-res snapshot directly from
//    the single shared Proto-Aether WebGL2 engine (never upscales a 24px bitmap).
//  - Strictly scales magnitude, radius, filaments, particles, bloom, and tempo
//    monotonically with ACTUAL Lumen cost (amount): 6 > 4 > 3 > 2 > 1.
//    Equal costs produce matching intensity.
//  - Never fires on free (amount <= 0), cancelled, or failed transactions.
//  - Rapid, crisp ~420-580ms envelope; supports concurrent rapid clicks on one
//    shared fixed overlay canvas; cleans up automatically with zero DOM leaks.
// =============================================================================

import type { AuraTierKey } from '../../engine/globalAuraConfigStore';
import {
  buildThermalLut,
  getAetherTierEvolutionProfile,
  getLumenStudioTierPreset,
} from '../../engine/lumenAlchemySeal';

export interface SupernovaMagnitudeProfile {
  cost: number;
  /** Peak pressurized swell multiplier before rupture (1.38 .. 2.15). */
  swellScale: number;
  /** Maximum shockwave radius in CSS px (36 .. 96). */
  blastRadiusPx: number;
  /** Total burst duration in ms (420 .. 580). */
  durationMs: number;
  /** Swell phase fraction of duration (0.31 .. 0.36). */
  swellFraction: number;
  /** Number of tapered radial plasma filaments (8 .. 22). */
  filamentCount: number;
  /** Number of crisp micro-ember sparks (14 .. 38). */
  emberCount: number;
  /** Peak core flash alpha / bloom intensity (0.72 .. 1.0). */
  flashIntensity: number;
  /** Outer ring stroke thickness in CSS px (1.6 .. 3.4). */
  ringWidthPx: number;
  /** Secondary dispersion shockwave presence (cost >= 3). */
  hasSecondaryWave: boolean;
}

/**
 * Pure monotonic cost-scaling curve for paid Lumen hint bursts.
 * Strictly maps actual Lumen spent (`amount`) to physical burst energy so
 * higher-cost hints (e.g., 6 Lumen Gemini) feel unmistakably grander than
 * 2-3 Lumen clues, while equal-cost hints (e.g., two 4-Lumen hints) match.
 */
export function computeSupernovaMagnitude(amount: number): SupernovaMagnitudeProfile | null {
  if (!Number.isFinite(amount) || amount <= 0) return null;
  // Normalize cost cleanly across 1..8+ Lumen with smooth concave saturation
  const clamped = Math.max(1, Math.min(12, amount));
  const energy = Math.min(1, Math.pow((clamped - 1) / 5.5, 0.86));

  return {
    cost: clamped,
    swellScale: Number((1.48 + energy * 0.96).toFixed(3)),
    blastRadiusPx: Math.round(46 + energy * 72),
    durationMs: Math.round(430 + energy * 140),
    swellFraction: Number((0.32 + energy * 0.05).toFixed(3)),
    filamentCount: Math.round(10 + energy * 16),
    emberCount: Math.round(18 + energy * 28),
    flashIntensity: Number((0.84 + energy * 0.16).toFixed(3)),
    ringWidthPx: Number((2.0 + energy * 2.2).toFixed(2)),
    hasSecondaryWave: clamped >= 3,
  };
}

interface SupernovaSpark {
  angle: number;
  speed: number;
  size: number;
  drag: number;
  color: string;
  trailLen: number;
  phaseOffset: number;
}

interface SupernovaFilament {
  angle: number;
  lengthMult: number;
  widthPx: number;
  curve: number;
  color: string;
}

interface ActiveSupernovaBurst {
  id: number;
  x: number;
  y: number;
  baseSizePx: number;
  startTs: number;
  profile: SupernovaMagnitudeProfile;
  tier: AuraTierKey;
  snapshotCanvas: HTMLCanvasElement | null;
  sourceIconEl: HTMLElement | null;
  restoredIconOpacity: boolean;
  palette: {
    core: string;
    hot: string;
    mid: string;
    outer: string;
  };
  sparks: SupernovaSpark[];
  filaments: SupernovaFilament[];
}

function sampleLutCss(lut: Uint8Array, u: number, alpha = 1): string {
  const idx = Math.max(0, Math.min(255, Math.round(u * 255))) * 4;
  const r = lut[idx] ?? 255;
  const g = lut[idx + 1] ?? 220;
  const b = lut[idx + 2] ?? 180;
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

function buildTierBurstPalette(tier: AuraTierKey) {
  const evo = getAetherTierEvolutionProfile(tier);
  const preset = getLumenStudioTierPreset(tier);
  const ceil = Math.max(0.24, Math.min(1.0, evo.thermalHeatCeiling * preset.thermalRange));
  const lut = buildThermalLut(ceil, preset.tintColor, preset.tintStrength, 256);
  return {
    core: '#ffffff',
    hot: sampleLutCss(lut, 0.92, 1),
    mid: sampleLutCss(lut, 0.58, 1),
    outer: sampleLutCss(lut, 0.24, 1),
  };
}

function seededUnit(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

class LumenSupernovaOverlayEngine {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private bursts: ActiveSupernovaBurst[] = [];
  private raf = 0;
  private nextId = 1;
  private totalSpawns = 0;
  private dpr = 0;
  private cssW = 0;
  private cssH = 0;
  private resizeBound = false;
  private lastTickTs = 0;
  private frameDeltasMs: number[] = [];

  private onResize = () => {
    this.syncViewportSize(true);
  };

  private ensureCanvas(): boolean {
    if (typeof document === 'undefined' || typeof window === 'undefined') return false;
    let newlyCreated = false;
    if (!this.canvas || !this.canvas.isConnected) {
      const c = document.createElement('canvas');
      c.setAttribute('aria-hidden', 'true');
      c.dataset.testid = 'lumen-supernova-overlay';
      c.style.cssText =
        'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483640;overflow:visible;';
      document.body.appendChild(c);
      this.canvas = c;
      this.ctx = c.getContext('2d', { alpha: true });
      newlyCreated = true;
    }
    if (!this.resizeBound) {
      this.resizeBound = true;
      window.addEventListener('resize', this.onResize, { passive: true });
    }
    // CRITICAL FIX (Section B): ALWAYS force backing dimensions & DPR transform on newly created canvases!
    this.syncViewportSize(newlyCreated);
    return Boolean(this.ctx);
  }

  private syncViewportSize(force = false) {
    if (!this.canvas || !this.ctx || typeof window === 'undefined') return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const expectedW = Math.round(w * dpr);
    const expectedH = Math.round(h * dpr);
    if (
      force ||
      this.dpr !== dpr ||
      this.cssW !== w ||
      this.cssH !== h ||
      this.canvas.width !== expectedW ||
      this.canvas.height !== expectedH
    ) {
      this.dpr = dpr;
      this.cssW = w;
      this.cssH = h;
      this.canvas.width = expectedW;
      this.canvas.height = expectedH;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.canvas.dataset.backingWidth = String(expectedW);
      this.canvas.dataset.backingHeight = String(expectedH);
      this.canvas.dataset.dpr = String(dpr);
    }
  }

  private teardownIfIdle() {
    if (this.bursts.length > 0) return;
    if (this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
    if (this.frameDeltasMs.length > 0 && typeof document !== 'undefined') {
      const sorted = [...this.frameDeltasMs].sort((a, b) => a - b);
      const medianMs = sorted[Math.floor(sorted.length / 2)] || 16.7;
      const avgMs = sorted.reduce((s, v) => s + v, 0) / sorted.length;
      document.documentElement.dataset.lumenSupernovaLastMetrics = JSON.stringify({
        totalSpawns: this.totalSpawns,
        frames: sorted.length,
        medianFrameMs: Number(medianMs.toFixed(2)),
        avgFrameMs: Number(avgMs.toFixed(2)),
        estimatedFps: Number((1000 / Math.max(1, medianMs)).toFixed(1)),
        backingWidth: this.canvas?.width ?? 0,
        backingHeight: this.canvas?.height ?? 0,
        dpr: this.dpr,
      });
      this.frameDeltasMs = [];
    }
    if (this.canvas) {
      this.canvas.remove();
      this.canvas = null;
      this.ctx = null;
    }
    // Reset cached dimensions so the next created canvas is ALWAYS freshly sized & transformed!
    this.dpr = 0;
    this.cssW = 0;
    this.cssH = 0;
    this.lastTickTs = 0;
    if (this.resizeBound && typeof window !== 'undefined') {
      window.removeEventListener('resize', this.onResize);
      this.resizeBound = false;
    }
  }

  public spawn(opts: {
    amount: number;
    targetEl: HTMLElement;
    sealTier: AuraTierKey;
    snapshotCanvas?: HTMLCanvasElement | null;
    reducedMotion?: boolean;
  }): boolean {
    const profile = computeSupernovaMagnitude(opts.amount);
    if (!profile) return false;
    if (!opts.targetEl || !opts.targetEl.isConnected) return false;

    const iconEl =
      opts.targetEl.matches('[data-testid="lumen-orb-icon"]')
        ? opts.targetEl
        : opts.targetEl.querySelector<HTMLElement>('[data-testid="lumen-orb-icon"]');
    const anchorEl = iconEl ?? opts.targetEl;
    const rect = anchorEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;

    if (!this.ensureCanvas()) return false;

    const id = this.nextId++;
    this.totalSpawns += 1;
    const x = rect.left + rect.width * 0.5;
    const y = rect.top + rect.height * 0.5;
    const baseSizePx = Math.max(24, Math.min(48, Math.max(rect.width, rect.height)));
    const palette = buildTierBurstPalette(opts.sealTier);

    const effectiveProfile: SupernovaMagnitudeProfile = opts.reducedMotion
      ? {
          ...profile,
          durationMs: 260,
          swellScale: 1.24,
          filamentCount: 0,
          emberCount: 6,
          blastRadiusPx: Math.round(profile.blastRadiusPx * 0.65),
        }
      : profile;

    const sparks: SupernovaSpark[] = [];
    for (let i = 0; i < effectiveProfile.emberCount; i++) {
      const sBase = id * 97 + i * 17;
      const angle = (i / Math.max(1, effectiveProfile.emberCount)) * Math.PI * 2 + (seededUnit(sBase) - 0.5) * 0.42;
      const speed = effectiveProfile.blastRadiusPx * (0.72 + seededUnit(sBase + 3) * 0.88);
      const size = 1.2 + seededUnit(sBase + 7) * (1.5 + (effectiveProfile.cost / 6) * 1.1);
      const colorRoll = seededUnit(sBase + 11);
      const color =
        colorRoll < 0.28
          ? palette.core
          : colorRoll < 0.62
            ? palette.hot
            : colorRoll < 0.88
              ? palette.mid
              : palette.outer;
      sparks.push({
        angle,
        speed,
        size,
        drag: 2.2 + seededUnit(sBase + 13) * 1.8,
        color,
        trailLen: 5 + seededUnit(sBase + 19) * 11,
        phaseOffset: seededUnit(sBase + 23) * Math.PI * 2,
      });
    }

    const filaments: SupernovaFilament[] = [];
    for (let i = 0; i < effectiveProfile.filamentCount; i++) {
      const sBase = id * 131 + i * 29;
      const angle =
        (i / Math.max(1, effectiveProfile.filamentCount)) * Math.PI * 2 +
        (seededUnit(sBase + 2) - 0.5) * 0.22;
      filaments.push({
        angle,
        lengthMult: 0.58 + seededUnit(sBase + 5) * 0.56,
        widthPx: 1.0 + seededUnit(sBase + 9) * 1.4,
        curve: (seededUnit(sBase + 14) - 0.5) * 0.34,
        color: i % 2 === 0 ? palette.hot : palette.mid,
      });
    }

    // Briefly conceal the small static icon inside the button during peak swell/burst
    // so the high-DPI seal seamlessly takes over and visually explodes in place.
    if (iconEl) {
      iconEl.style.transition = 'opacity 90ms ease-out';
      iconEl.style.opacity = '0.08';
    }

    if (this.canvas) {
      this.canvas.dataset.lastBurstCost = String(effectiveProfile.cost);
      this.canvas.dataset.lastBurstRadius = String(effectiveProfile.blastRadiusPx);
      this.canvas.dataset.lastBurstTier = String(opts.sealTier);
      this.canvas.dataset.totalSpawns = String(this.totalSpawns);
    }

    this.bursts.push({
      id,
      x,
      y,
      baseSizePx,
      startTs: performance.now(),
      profile: effectiveProfile,
      tier: opts.sealTier,
      snapshotCanvas: opts.snapshotCanvas ?? null,
      sourceIconEl: iconEl,
      restoredIconOpacity: false,
      palette,
      sparks,
      filaments,
    });

    if (!this.raf) {
      this.lastTickTs = performance.now();
      this.raf = requestAnimationFrame(this.tick);
    }
    return true;
  }

  private drawBurst(ctx: CanvasRenderingContext2D, burst: ActiveSupernovaBurst, now: number): boolean {
    const elapsed = Math.max(0, now - burst.startTs);
    const { profile, x, y, baseSizePx, palette } = burst;
    const u = Math.min(1, elapsed / profile.durationMs);

    // Restore underlying icon smoothly once detonation passes midpoint
    if (u >= 0.58 && !burst.restoredIconOpacity) {
      burst.restoredIconOpacity = true;
      if (burst.sourceIconEl && burst.sourceIconEl.isConnected) {
        burst.sourceIconEl.style.transition = 'opacity 220ms ease-out';
        burst.sourceIconEl.style.opacity = '';
      }
    }

    if (u >= 1) {
      if (!burst.restoredIconOpacity && burst.sourceIconEl && burst.sourceIconEl.isConnected) {
        burst.sourceIconEl.style.opacity = '';
      }
      return false;
    }

    const split = profile.swellFraction;
    ctx.save();
    ctx.translate(x, y);

    if (u < split) {
      // =========================================================================
      // PHASE 1: PRESSURIZED LIQUID BUBBLE SWELL (Organic harmonic inflation)
      // =========================================================================
      const p = u / split; // 0 .. 1
      // Smooth elastic pressure buildup with slight overshoot right before rupture
      const easePressure = 1 - Math.pow(1 - p, 2.4);
      const scale = 1.0 + (profile.swellScale - 1.0) * easePressure;
      // Organic pressurized liquid wobble (fast anisotropic bubble vibration)
      const wobbleAmp = 0.045 + 0.095 * p;
      const stretchX = scale * (1 + Math.sin(p * Math.PI * 3.5) * wobbleAmp);
      const stretchY = scale * (1 - Math.sin(p * Math.PI * 3.5) * wobbleAmp * 0.85);
      const drawPx = baseSizePx * 1.15;

      // Pressurized luminous containment aura (vivid & clearly legible on dark and light UI)
      const auraR = drawPx * scale * 1.12;
      const auraGrad = ctx.createRadialGradient(0, 0, drawPx * 0.08, 0, 0, auraR);
      auraGrad.addColorStop(0, palette.core);
      auraGrad.addColorStop(0.35, palette.hot);
      auraGrad.addColorStop(0.72, palette.mid);
      auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.45 + 0.5 * p;
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(0, 0, auraR, 0, Math.PI * 2);
      ctx.fill();

      // Authentic high-res Proto-Aether WebGL2 seal rendered crisply while swelling
      if (burst.snapshotCanvas) {
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1.0;
        ctx.scale(stretchX, stretchY);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(
          burst.snapshotCanvas,
          -drawPx * 0.52,
          -drawPx * 0.52,
          drawPx * 1.04,
          drawPx * 1.04
        );
        ctx.restore();
      }

      // Glossy pressurized liquid-bubble membrane + specular crescent highlight
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = p > 0.62 ? palette.core : palette.hot;
      ctx.lineWidth = 1.6 + p * 1.8;
      ctx.globalAlpha = 0.55 + p * 0.45;
      ctx.beginPath();
      ctx.ellipse(
        0,
        0,
        drawPx * 0.46 * stretchX,
        drawPx * 0.46 * stretchY,
        p * 0.45,
        0,
        Math.PI * 2
      );
      ctx.stroke();

      // Specular liquid bubble highlight arc (upper-left sheen)
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1.4 + p * 0.9;
      ctx.globalAlpha = 0.42 + p * 0.48;
      ctx.beginPath();
      ctx.ellipse(
        0,
        0,
        drawPx * 0.36 * stretchX,
        drawPx * 0.36 * stretchY,
        0,
        -Math.PI * 0.85,
        -Math.PI * 0.32
      );
      ctx.stroke();

      // Incandescent core pressure buildup right before burst
      if (p > 0.38) {
        const coreP = (p - 0.38) / 0.62;
        const coreR = drawPx * (0.18 + coreP * 0.42) * scale;
        const coreGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, coreR);
        coreGrad.addColorStop(0, 'rgba(255,255,255,1)');
        coreGrad.addColorStop(0.48, palette.hot);
        coreGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.globalAlpha = Math.min(1, coreP * 1.0);
        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(0, 0, coreR, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // =========================================================================
      // PHASE 2: MINIATURE SUPERNOVA DETONATION (Rapid crisp dissipation)
      // =========================================================================
      const q = (u - split) / (1 - split); // 0 .. 1
      const blastEase = 1 - Math.pow(1 - q, 3.2);
      const fadeOut = Math.pow(1 - q, 1.55);

      ctx.globalCompositeOperation = 'lighter';

      // 1. Brief dissolving seal echo during first 22% of blast
      if (burst.snapshotCanvas && q < 0.24) {
        const echoT = q / 0.24;
        const echoScale = profile.swellScale * (1 + echoT * 0.62);
        const drawPx = baseSizePx * 1.15 * echoScale;
        ctx.save();
        ctx.globalAlpha = (1 - echoT) * 0.72;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(burst.snapshotCanvas, -drawPx * 0.5, -drawPx * 0.5, drawPx, drawPx);
        ctx.restore();
      }

      // 2. Incandescent Supernova Core Flash
      if (q < 0.52) {
        const flashT = q / 0.52;
        const flashR = baseSizePx * (0.62 + blastEase * 1.15) * (0.8 + profile.cost * 0.08);
        const flashAlpha = Math.pow(1 - flashT, 1.9) * profile.flashIntensity;
        const flashGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, flashR);
        flashGrad.addColorStop(0, 'rgba(255,255,255,1)');
        flashGrad.addColorStop(0.28, palette.hot);
        flashGrad.addColorStop(0.62, palette.mid);
        flashGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = flashAlpha;
        ctx.fillStyle = flashGrad;
        ctx.beginPath();
        ctx.arc(0, 0, flashR, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Primary Thermal Shockwave Ring (with subtle outer chromatic fringe)
      const ringR = baseSizePx * 0.42 + profile.blastRadiusPx * blastEase;
      ctx.globalAlpha = fadeOut * 0.92;
      ctx.strokeStyle = palette.outer;
      ctx.lineWidth = Math.max(0.7, profile.ringWidthPx * (1.55 - q * 0.9));
      ctx.beginPath();
      ctx.arc(0, 0, ringR + 1.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = fadeOut * 0.98;
      ctx.strokeStyle = q < 0.25 ? palette.core : palette.hot;
      ctx.lineWidth = Math.max(0.6, profile.ringWidthPx * (1.0 - q * 0.68));
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();

      // 4. Secondary Harmonic Dispersion Ring for higher-cost hints (3+ Lumen)
      if (profile.hasSecondaryWave && q > 0.06) {
        const q2 = Math.min(1, (q - 0.06) / 0.94);
        const ring2R = baseSizePx * 0.34 + profile.blastRadiusPx * 0.78 * (1 - Math.pow(1 - q2, 2.5));
        ctx.globalAlpha = Math.pow(1 - q2, 1.65) * 0.72;
        ctx.strokeStyle = palette.mid;
        ctx.lineWidth = Math.max(0.5, profile.ringWidthPx * 0.62 * (1 - q2 * 0.5));
        ctx.beginPath();
        ctx.arc(0, 0, ring2R, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 5. Tapered Radial Supernova Plasma Filaments
      const filEase = 1 - Math.pow(1 - q, 2.8);
      for (const fil of burst.filaments) {
        const innerR = baseSizePx * 0.16 + profile.blastRadiusPx * 0.28 * Math.pow(q, 1.15);
        const outerR = innerR + profile.blastRadiusPx * fil.lengthMult * filEase * (1 - q * 0.38);
        if (outerR <= innerR + 1.5) continue;
        const midR = (innerR + outerR) * 0.55;
        const sx = Math.cos(fil.angle) * innerR;
        const sy = Math.sin(fil.angle) * innerR;
        const cx = Math.cos(fil.angle + fil.curve) * midR;
        const cy = Math.sin(fil.angle + fil.curve) * midR;
        const ex = Math.cos(fil.angle) * outerR;
        const ey = Math.sin(fil.angle) * outerR;

        ctx.globalAlpha = Math.pow(1 - q, 1.45) * 0.85;
        ctx.strokeStyle = q < 0.22 ? palette.core : fil.color;
        ctx.lineWidth = Math.max(0.5, fil.widthPx * (1 - q * 0.65));
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(cx, cy, ex, ey);
        ctx.stroke();
      }

      // 6. Luminous Supernova Micro-Ember Sparks with Drag & Twinkle
      for (const sp of burst.sparks) {
        const dist = sp.speed * (1 - Math.exp(-sp.drag * q)) / (1 - Math.exp(-sp.drag));
        const px = Math.cos(sp.angle) * dist;
        const py = Math.sin(sp.angle) * dist;
        const trailFactor = Math.max(0, 1 - q * 1.15);
        const tx = px - Math.cos(sp.angle) * sp.trailLen * trailFactor;
        const ty = py - Math.sin(sp.angle) * sp.trailLen * trailFactor;
        const twinkle = 0.72 + 0.28 * Math.sin(q * 24 + sp.phaseOffset);
        const alpha = Math.pow(1 - q, 1.35) * twinkle;

        ctx.globalAlpha = alpha * 0.75;
        ctx.strokeStyle = sp.color;
        ctx.lineWidth = Math.max(0.6, sp.size * 0.72 * (1 - q * 0.5));
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(px, py);
        ctx.stroke();

        ctx.globalAlpha = alpha;
        ctx.fillStyle = q < 0.35 ? palette.core : sp.color;
        ctx.beginPath();
        ctx.arc(px, py, Math.max(0.5, sp.size * (1 - q * 0.55)), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
    return true;
  }

  private tick = (now: number) => {
    this.raf = 0;
    if (!this.ctx || !this.canvas) return;
    // Guarantee backing resolution stays aligned with viewport/DPR even on zoom or mid-burst resize
    this.syncViewportSize(false);
    if (this.lastTickTs > 0) {
      const dt = now - this.lastTickTs;
      if (dt > 0 && dt < 250) {
        this.frameDeltasMs.push(dt);
      }
    }
    this.lastTickTs = now;
    this.ctx.clearRect(0, 0, this.cssW, this.cssH);

    const remaining: ActiveSupernovaBurst[] = [];
    for (const burst of this.bursts) {
      if (this.drawBurst(this.ctx, burst, now)) {
        remaining.push(burst);
      }
    }
    this.bursts = remaining;

    if (this.bursts.length > 0) {
      this.raf = requestAnimationFrame(this.tick);
    } else {
      this.teardownIfIdle();
    }
  };
}

export const lumenSupernovaOverlay = new LumenSupernovaOverlayEngine();
