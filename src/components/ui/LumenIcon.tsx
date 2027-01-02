import React, { useEffect, useRef, useState } from 'react';
import type { AuraTierKey } from '../../engine/globalAuraConfigStore';
import {
  buildThermalLut,
  evalAetherSealShape,
  getAetherTierEvolutionProfile,
  getLumenSealStartingTime,
  getLumenStudioTierPreset,
} from '../../engine/lumenAlchemySeal';
import { getLumenTuning, subscribeLumenTuning } from '../../engine/profile2EffectsStore';
import {
  LUMEN_ALCHEMY_FRAG,
  LUMEN_ALCHEMY_VERT,
  LUMEN_DOWNSAMPLE_FRAG,
} from './lumenAlchemyShader';
import {
  computeSupernovaMagnitude,
  lumenSupernovaOverlay,
} from './LumenSupernovaOverlay';
export { computeSupernovaMagnitude };

// =============================================================================
// LUMEN CURRENCY ANIMATION SYSTEM — AETHER ALCHEMY SEALS
// Faithful T1–T5 sandbox seal shader, geometry and thermal palettes, rendered
// in a shared offscreen WebGL1 engine. Actual balance/price/reward transaction
// animations are retained; appearance tiers are strictly visual identities.
// =============================================================================

export type LumenIconVariant = 'balance' | 'price' | 'reward' | 'inline';
export type LumenBalanceAnchorId = 'hud' | 'shop' | 'setup';
export function resolveLumenSealTier(variant: LumenIconVariant, explicit?: AuraTierKey): AuraTierKey {
  return explicit ?? (variant === 'balance' ? 5 : variant === 'reward' ? 3 : variant === 'price' ? 1 : 2);
}

export interface LumenVariantProfile {
  baseSpeed: number;
  morphAmp: number;
  glowBoost: number;
  restraint: number;
  scale: number;
  cropInset: number;
}

export interface LumenIconProps {
  className?: string;
  /** Optional explicit square size in CSS px (otherwise inherits className width/height). */
  size?: number;
  /** Optional speed multiplier (1 = variant default). */
  speed?: number;
  /** Visual hierarchy role for this Lumen orb. */
  variant?: LumenIconVariant;
  /** Aether Alchemy appearance tier (visual only; never a currency multiplier). */
  sealTier?: AuraTierKey;
  /** True while the parent interactive button/pill is hovered or focused. */
  hovered?: boolean;
  /** Phase offset in seconds [0..12] so sibling orbs never loop in lockstep. */
  phaseOffset?: number;
  /** Registers a balance orb as a live anchor for spend/earn energy pulses. */
  balanceAnchorId?: LumenBalanceAnchorId;
  /** Optional accessible label when used standalone (defaults decorative aria-hidden). */
  label?: string;
  style?: React.CSSProperties;
}

const VARIANT_PROFILES: Record<
  LumenIconVariant,
  { idle: LumenVariantProfile; hover: LumenVariantProfile }
> = {
  balance: {
    idle: {
      baseSpeed: 0.78,
      morphAmp: 1.0,
      glowBoost: 0.48,
      restraint: 0.0,
      scale: 1.0,
      cropInset: 0.04,
    },
    hover: {
      baseSpeed: 0.96,
      morphAmp: 1.0,
      glowBoost: 0.68,
      restraint: 0.0,
      scale: 1.08,
      cropInset: 0.02,
    },
  },
  price: {
    idle: {
      baseSpeed: 0.28,
      morphAmp: 0.3,
      glowBoost: -0.08,
      restraint: 0.65,
      scale: 1.0,
      cropInset: 0.14,
    },
    hover: {
      baseSpeed: 0.96,
      morphAmp: 0.95,
      glowBoost: 0.68,
      restraint: 0.05,
      scale: 1.15,
      cropInset: 0.08,
    },
  },
  reward: {
    idle: {
      baseSpeed: 0.56,
      morphAmp: 0.68,
      glowBoost: 0.32,
      restraint: 0.18,
      scale: 1.0,
      cropInset: 0.1,
    },
    hover: {
      baseSpeed: 1.02,
      morphAmp: 0.96,
      glowBoost: 0.72,
      restraint: 0.02,
      scale: 1.14,
      cropInset: 0.06,
    },
  },
  inline: {
    idle: {
      baseSpeed: 0.46,
      morphAmp: 0.52,
      glowBoost: 0.12,
      restraint: 0.35,
      scale: 1.0,
      cropInset: 0.12,
    },
    hover: {
      baseSpeed: 0.88,
      morphAmp: 0.88,
      glowBoost: 0.52,
      restraint: 0.08,
      scale: 1.1,
      cropInset: 0.08,
    },
  },
};

/** Pure helper returning the calibrated motion & luminosity profile for a variant. */
export function resolveLumenVariantProfile(
  variant: LumenIconVariant,
  hovered = false
): LumenVariantProfile {
  const entry = VARIANT_PROFILES[variant] ?? VARIANT_PROFILES.inline;
  return hovered ? { ...entry.hover } : { ...entry.idle };
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function blendVariantProfile(
  variant: LumenIconVariant,
  hoverMix: number
): LumenVariantProfile {
  const pair = VARIANT_PROFILES[variant] ?? VARIANT_PROFILES.inline;
  const k = Math.max(0, Math.min(1, hoverMix));
  return {
    baseSpeed: lerpNum(pair.idle.baseSpeed, pair.hover.baseSpeed, k),
    morphAmp: lerpNum(pair.idle.morphAmp, pair.hover.morphAmp, k),
    glowBoost: lerpNum(pair.idle.glowBoost, pair.hover.glowBoost, k),
    restraint: lerpNum(pair.idle.restraint, pair.hover.restraint, k),
    scale: lerpNum(pair.idle.scale, pair.hover.scale, k),
    cropInset: lerpNum(pair.idle.cropInset, pair.hover.cropInset, k),
  };
}

// Shape keyframes over one 12 s loop.
// n: superellipse exponent (0.6 star, 1 diamond, 2 circle, 3+ squircle)
// rot: rotation, lobe: 4-fold notch depth, wob: organic ripple, s: scale
type Key = { t: number; n: number; rot: number; lobe: number; wob: number; s: number };
const SHAPE_LOOP = 12;
const KEYS: Key[] = [
  { t: 0.0, n: 0.6, rot: 0.0, lobe: 0.0, wob: 0.0, s: 1.0 },
  { t: 2.4, n: 0.66, rot: 0.0, lobe: 0.0, wob: 0.0, s: 1.02 },
  { t: 3.1, n: 1.2, rot: 0.0, lobe: 0.0, wob: 0.0, s: 0.94 },
  { t: 3.7, n: 2.0, rot: 0.0, lobe: 0.0, wob: 0.0, s: 0.9 },
  { t: 4.7, n: 2.0, rot: 0.0, lobe: 0.0, wob: 0.0, s: 0.95 },
  { t: 5.8, n: 3.3, rot: 0.15, lobe: 0.0, wob: 0.01, s: 0.86 },
  { t: 6.8, n: 3.0, rot: 0.62, lobe: 0.0, wob: 0.0, s: 0.87 },
  { t: 7.6, n: 3.4, rot: 0.2, lobe: 0.0, wob: 0.0, s: 0.86 },
  { t: 8.4, n: 3.0, rot: 0.0, lobe: -0.14, wob: 0.0, s: 0.93 },
  { t: 9.3, n: 2.5, rot: -0.15, lobe: -0.05, wob: 0.075, s: 0.92 },
  { t: 10.1, n: 2.0, rot: -0.1, lobe: 0.0, wob: 0.03, s: 0.94 },
  { t: 10.7, n: 2.0, rot: 0.0, lobe: 0.0, wob: 0.0, s: 0.93 },
  { t: 11.35, n: 1.25, rot: 0.0, lobe: 0.0, wob: 0.0, s: 0.95 },
  { t: 12.0, n: 0.6, rot: 0.0, lobe: 0.0, wob: 0.0, s: 1.0 },
];

// Cyclic Catmull-Rom through the keys: velocity never drops to zero at a key,
// so the outline keeps gliding instead of settling and restarting.
export function sampleLumenOrbShapeAt(time: number) {
  const loop = KEYS.slice(0, -1);
  const n = loop.length;
  const t = ((time % SHAPE_LOOP) + SHAPE_LOOP) % SHAPE_LOOP;
  let i = 0;
  while (i < n - 1 && loop[i + 1].t <= t) i++;
  const t1 = loop[i].t;
  const t2 = i + 1 < n ? loop[i + 1].t : SHAPE_LOOP;
  const u = (t - t1) / (t2 - t1);
  const k = (j: number) => loop[((j % n) + n) % n];
  const [a, b, c, d] = [k(i - 1), k(i), k(i + 1), k(i + 2)];
  const cr = (p0: number, p1: number, p2: number, p3: number) =>
    0.5 *
    (2 * p1 +
      (p2 - p0) * u +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u +
      (3 * p1 - p0 - 3 * p2 + p3) * u * u * u);
  const pick = (f: (x: Key) => number) => cr(f(a), f(b), f(c), f(d));
  return {
    // Exponent moves in log space so star -> diamond -> circle reads evenly.
    n: Math.max(0.55, Math.exp(pick((x) => Math.log(x.n)))),
    rot: pick((x) => x.rot),
    lobe: Math.min(0, pick((x) => x.lobe)),
    wob: Math.max(0, pick((x) => x.wob)),
    s: pick((x) => x.s),
  };
}

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FALLBACK_STYLE_ID = 'kurogane-lumen-orb-loader-keyframes';
const SUPERSAMPLE_HW_PX = 512;
const SUPERSAMPLE_ULTRA_PX = 1024;
const SUPERSAMPLE_SW_PX = 256;
const SPEND_PULSE_DURATION_MS = 460;
const EARN_PULSE_DURATION_MS = 760;

function ensureMotionStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(FALLBACK_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = FALLBACK_STYLE_ID;
  style.textContent = `
@keyframes kurogane-orb-loader-heat{from{background-position:0 0}to{background-position:0 100%}}
@keyframes kurogane-lumen-earn-ring{0%{transform:translate(-50%,-50%) scale(0.68);opacity:0.92}100%{transform:translate(-50%,-50%) scale(2.15);opacity:0}}
@keyframes kurogane-lumen-spend-ring{0%{transform:translate(-50%,-50%) scale(0.42);opacity:0.95}100%{transform:translate(-50%,-50%) scale(1.9);opacity:0}}
`;
  document.head.appendChild(style);
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

interface LumenOrbSubscriber {
  host: HTMLSpanElement;
  canvas: HTMLCanvasElement;
  ctx2d: CanvasRenderingContext2D;
  speedMult: number;
  variant: LumenIconVariant;
  sealTier: AuraTierKey;
  hovered: boolean;
  phaseOffset: number;
  visible: boolean;
  cssSize: number;
  // Live mutable animation state (zero React re-renders per frame!)
  hoverMix: number;
  phase: number;
  pulseActive: 'none' | 'earn' | 'spend';
  pulseStartTs: number;
  lastCssScale: number;
  lastCssOpacity: number;
  lastCssFilter: string;
  balanceAnchorId?: LumenBalanceAnchorId;
}

const balanceAnchors = new Map<LumenBalanceAnchorId, Set<HTMLSpanElement>>();

function registerBalanceAnchor(id: LumenBalanceAnchorId, el: HTMLSpanElement) {
  let bucket = balanceAnchors.get(id);
  if (!bucket) {
    bucket = new Set();
    balanceAnchors.set(id, bucket);
  }
  bucket.add(el);
}

function unregisterBalanceAnchor(id: LumenBalanceAnchorId, el: HTMLSpanElement) {
  const bucket = balanceAnchors.get(id);
  if (!bucket) return;
  bucket.delete(el);
  if (bucket.size === 0) balanceAnchors.delete(id);
}

function isRectVisibleInViewport(rect: DOMRect): boolean {
  if (rect.width <= 0 || rect.height <= 0) return false;
  return (
    rect.bottom > 0 &&
    rect.right > 0 &&
    rect.top < window.innerHeight &&
    rect.left < window.innerWidth
  );
}

function pickBalanceAnchorElement(preferred?: LumenBalanceAnchorId): HTMLSpanElement | null {
  const candidates: LumenBalanceAnchorId[] = preferred
    ? [preferred, 'shop', 'hud', 'setup']
    : ['shop', 'hud', 'setup'];
  for (const id of candidates) {
    const bucket = balanceAnchors.get(id);
    if (!bucket) continue;
    for (const el of bucket) {
      if (!el.isConnected) continue;
      if (isRectVisibleInViewport(el.getBoundingClientRect())) {
        return el;
      }
    }
  }
  return null;
}

function spawnRingAt(x: number, y: number, sizePx: number, kind: 'earn' | 'spend') {
  const lt = getLumenTuning();
  if (typeof document === 'undefined' || !lt.showRingOverlays || (!lt.alwaysAnimate && prefersReducedMotion())) return;
  ensureMotionStyles();
  const ring = document.createElement('div');
  ring.setAttribute('aria-hidden', 'true');
  ring.dataset.testid = kind === 'earn' ? 'lumen-earn-ring' : 'lumen-spend-ring';
  const color =
    kind === 'earn'
      ? 'rgba(253, 224, 71, 0.92)'
      : 'rgba(125, 211, 252, 0.9)';
  const shadow =
    kind === 'earn'
      ? '0 0 18px rgba(253, 224, 71, 0.72), inset 0 0 10px rgba(254, 249, 195, 0.5)'
      : '0 0 14px rgba(56, 189, 248, 0.65)';
  const duration = kind === 'earn' ? 620 : 420;
  ring.style.cssText = `
    position: fixed;
    left: ${x.toFixed(1)}px;
    top: ${y.toFixed(1)}px;
    width: ${Math.max(18, sizePx).toFixed(1)}px;
    height: ${Math.max(18, sizePx).toFixed(1)}px;
    border-radius: 9999px;
    border: 2px solid ${color};
    box-shadow: ${shadow};
    pointer-events: none;
    z-index: 9998;
    animation: ${
      kind === 'earn' ? 'kurogane-lumen-earn-ring' : 'kurogane-lumen-spend-ring'
    } ${duration}ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
  `;
  document.body.appendChild(ring);
  window.setTimeout(() => ring.remove(), duration + 80);
}

/** Fires a curved thermal energy pulse overlay from the balance orb to the purchased hint orb. */
function spawnSpendEnergyArc(fromEl: HTMLElement, toEl: HTMLElement) {
  const lt = getLumenTuning();
  if (typeof document === 'undefined' || !lt.showRingOverlays || (!lt.alwaysAnimate && prefersReducedMotion())) return;
  ensureMotionStyles();
  const r1 = fromEl.getBoundingClientRect();
  const innerOrb = toEl.querySelector<HTMLElement>('[data-testid="lumen-orb-icon"]');
  const r2 = (innerOrb ?? toEl).getBoundingClientRect();
  if (r1.width <= 0 || r2.width <= 0) return;

  const sx = r1.left + r1.width / 2;
  const sy = r1.top + r1.height / 2;
  const ex = r2.left + r2.width / 2;
  const ey = r2.top + r2.height / 2;
  const dx = ex - sx;
  const dy = ey - sy;
  const dist = Math.hypot(dx, dy);
  if (dist < 6) {
    spawnRingAt(ex, ey, Math.max(18, r2.width), 'spend');
    return;
  }

  // Gentle organic arc perpendicular to the chord
  const arcOffset = Math.min(44, Math.max(18, dist * 0.24));
  const nx = -dy / dist;
  const ny = dx / dist;
  const sign = ny < 0 ? 1 : -1;
  const cx = (sx + ex) * 0.5 + nx * arcOffset * sign;
  const cy = (sy + ey) * 0.5 + ny * arcOffset * sign;

  const layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  layer.dataset.testid = 'lumen-spend-pulse';
  layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:9999;overflow:visible;';

  const svgNs = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNs, 'svg');
  svg.setAttribute('width', String(window.innerWidth));
  svg.setAttribute('height', String(window.innerHeight));
  svg.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none;';

  const defs = document.createElementNS(svgNs, 'defs');
  const gradId = `lumen-arc-${Date.now()}-${Math.floor(Math.random() * 9999)}`;
  const grad = document.createElementNS(svgNs, 'linearGradient');
  grad.setAttribute('id', gradId);
  grad.setAttribute('gradientUnits', 'userSpaceOnUse');
  grad.setAttribute('x1', String(sx));
  grad.setAttribute('y1', String(sy));
  grad.setAttribute('x2', String(ex));
  grad.setAttribute('y2', String(ey));

  const stops: Array<[string, string]> = [
    ['0%', '#7dd3fc'],
    ['38%', '#fde68a'],
    ['76%', '#ff6b35'],
    ['100%', '#ffffff'],
  ];
  for (const [offset, color] of stops) {
    const st = document.createElementNS(svgNs, 'stop');
    st.setAttribute('offset', offset);
    st.setAttribute('stop-color', color);
    grad.appendChild(st);
  }
  defs.appendChild(grad);
  svg.appendChild(defs);

  const path = document.createElementNS(svgNs, 'path');
  path.setAttribute('d', `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`);
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', `url(#${gradId})`);
  path.setAttribute('stroke-width', '2.6');
  path.setAttribute('stroke-linecap', 'round');
  path.style.filter = 'drop-shadow(0 0 6px rgba(255, 162, 64, 0.85))';
  svg.appendChild(path);

  layer.appendChild(svg);

  const pathLen = Math.max(1, path.getTotalLength());
  path.style.strokeDasharray = `${pathLen}`;
  path.style.strokeDashoffset = `${pathLen}`;

  const spark = document.createElement('div');
  spark.style.cssText = `
    position: fixed;
    left: ${sx.toFixed(1)}px;
    top: ${sy.toFixed(1)}px;
    width: 11px;
    height: 11px;
    border-radius: 9999px;
    transform: translate(-50%, -50%);
    background: radial-gradient(circle, #ffffff 0%, #fde68a 42%, #ff5a26 78%, rgba(73,73,254,0) 100%);
    box-shadow: 0 0 14px 4px rgba(255, 148, 56, 0.85), 0 0 24px 6px rgba(105, 110, 255, 0.45);
    pointer-events: none;
  `;
  layer.appendChild(spark);
  document.body.appendChild(layer);

  const travelMs = 420;
  const fadeMs = 180;
  const startTs = performance.now();
  let impactFired = false;

  const step = (now: number) => {
    const elapsed = now - startTs;
    const rawT = Math.min(1, elapsed / travelMs);
    const eased = 1 - Math.pow(1 - rawT, 3);
    const inv = 1 - eased;
    const x = inv * inv * sx + 2 * inv * eased * cx + eased * eased * ex;
    const y = inv * inv * sy + 2 * inv * eased * cy + eased * eased * ey;

    spark.style.left = `${x.toFixed(1)}px`;
    spark.style.top = `${y.toFixed(1)}px`;
    const headScale = 1.0 + Math.sin(rawT * Math.PI) * 0.45;
    spark.style.transform = `translate(-50%, -50%) scale(${headScale.toFixed(2)})`;

    path.style.strokeDashoffset = `${(pathLen * (1 - eased)).toFixed(1)}`;
    if (elapsed > travelMs) {
      const fadeT = Math.min(1, (elapsed - travelMs) / fadeMs);
      const op = String((1 - fadeT).toFixed(3));
      path.style.opacity = op;
      spark.style.opacity = op;
    }

    if (rawT >= 0.88 && !impactFired) {
      impactFired = true;
      spawnRingAt(ex, ey, Math.max(18, r2.width), 'spend');
    }

    if (elapsed < travelMs + fadeMs) {
      requestAnimationFrame(step);
    } else {
      layer.remove();
    }
  };
  requestAnimationFrame(step);
}

class SharedLumenOrbEngine {
  private offscreen: HTMLCanvasElement | null = null;
  private gl: WebGL2RenderingContext | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private sealProg: WebGLProgram | null = null;
  private downProg: WebGLProgram | null = null;
  private ssFbo: WebGLFramebuffer | null = null;
  private ssTex: WebGLTexture | null = null;
  private ssPx = SUPERSAMPLE_HW_PX;
  private sealUniforms: Record<string, WebGLUniformLocation | null> = {};
  private downUniforms: Record<string, WebGLUniformLocation | null> = {};
  private tierTextures = new Map<AuraTierKey, WebGLTexture>();
  private tierThermalCeil = new Map<AuraTierKey, number>();
  private isSoftwareGl = false;
  private failed = false;
  private initialized = false;
  private lastNow = 0;
  private raf = 0;
  private subscribers = new Set<LumenOrbSubscriber>();
  private reduceMotion = false;
  private motionListenerAttached = false;
  private tuningUnsub: (() => void) | null = null;

  private attachMotionListener() {
    if (this.motionListenerAttached || typeof window === 'undefined' || !window.matchMedia) return;
    this.motionListenerAttached = true;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.reduceMotion = mq.matches;
    mq.addEventListener?.('change', (ev) => {
      this.reduceMotion = ev.matches;
    });
  }

  private attachTuningListener() {
    if (this.tuningUnsub) return;
    this.tuningUnsub = subscribeLumenTuning(() => {
      this.wake();
    });
  }

  private initGl(): boolean {
    if (this.initialized) return !this.failed;
    this.initialized = true;
    this.attachMotionListener();
    if (typeof document === 'undefined') {
      this.failed = true;
      return false;
    }

    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', {
      premultipliedAlpha: true,
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    if (!gl) {
      this.failed = true;
      return false;
    }

    try {
      const rendererStr = String(gl.getParameter(gl.RENDERER) || '');
      if (/swiftshader|llvmpipe|software/i.test(rendererStr)) {
        this.isSoftwareGl = true;
      }
    } catch {
      // ignore renderer string read errors
    }

    this.ssPx = this.isSoftwareGl ? SUPERSAMPLE_SW_PX : SUPERSAMPLE_HW_PX;
    canvas.width = this.ssPx;
    canvas.height = this.ssPx;

    const compile = (type: number, src: string): WebGLShader | null => {
      const s = gl.createShader(type);
      if (!s) return null;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.error('[LumenIcon/WebGL2] shader error:', gl.getShaderInfoLog(s));
        gl.deleteShader(s);
        return null;
      }
      return s;
    };

    const buildProg = (vsSrc: string, fsSrc: string): WebGLProgram | null => {
      const vs = compile(gl.VERTEX_SHADER, vsSrc);
      const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
      if (!vs || !fs) {
        if (vs) gl.deleteShader(vs);
        if (fs) gl.deleteShader(fs);
        return null;
      }
      const prog = gl.createProgram();
      if (!prog) {
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        return null;
      }
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        console.error('[LumenIcon/WebGL2] link error:', gl.getProgramInfoLog(prog));
        gl.deleteProgram(prog);
        return null;
      }
      return prog;
    };

    const sealProg = buildProg(LUMEN_ALCHEMY_VERT, LUMEN_ALCHEMY_FRAG);
    const downProg = buildProg(LUMEN_ALCHEMY_VERT, LUMEN_DOWNSAMPLE_FRAG);
    if (!sealProg || !downProg) {
      if (sealProg) gl.deleteProgram(sealProg);
      if (downProg) gl.deleteProgram(downProg);
      this.failed = true;
      return false;
    }

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    // Supersampled offscreen RGBA8 render target with full mipmap pyramid for
    // faithful downsampling of hairline rings and sparks down to 14px-34px UI icons.
    const ssTex = gl.createTexture();
    const ssFbo = gl.createFramebuffer();
    if (!ssTex || !ssFbo) {
      this.failed = true;
      return false;
    }
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, ssTex);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      this.ssPx,
      this.ssPx,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      null
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    gl.bindFramebuffer(gl.FRAMEBUFFER, ssFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ssTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    // Cache all 5 authoritative Studio thermal LUTs once (zero per-frame uploads).
    gl.activeTexture(gl.TEXTURE0);
    for (const tier of [1, 2, 3, 4, 5] as const) {
      const tex = gl.createTexture();
      if (!tex) {
        this.failed = true;
        return false;
      }
      const profile = getAetherTierEvolutionProfile(tier);
      const preset = getLumenStudioTierPreset(tier);
      const effThermalCeil = Math.max(
        0.18,
        Math.min(1.0, profile.thermalHeatCeiling * preset.thermalRange)
      );
      this.tierThermalCeil.set(tier, effThermalCeil);
      const lut = buildThermalLut(effThermalCeil, preset.tintColor, preset.tintStrength, 256);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, lut);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.tierTextures.set(tier, tex);
    }

    for (const name of [
      'uRes', 'uTime', 'uIntensity', 'uSealRadius', 'uShapeN', 'uShapeRot',
      'uClover', 'uRipple', 'uShapeScale', 'uCyclePhase', 'uHeatFront',
      'uThermalCeil', 'uCoronaStrength', 'uHasAstralRing', 'uHasSovereignHalo',
      'uHasUnderlying', 'uPointer', 'uSweepAge', 'uThermalLut',
    ]) {
      this.sealUniforms[name] = gl.getUniformLocation(sealProg, name);
    }
    this.downUniforms = {
      uSource: gl.getUniformLocation(downProg, 'uSource'),
      uDstRes: gl.getUniformLocation(downProg, 'uDstRes'),
      uLod: gl.getUniformLocation(downProg, 'uLod'),
      uSharpness: gl.getUniformLocation(downProg, 'uSharpness'),
      uPostGain: gl.getUniformLocation(downProg, 'uPostGain'),
    };

    gl.useProgram(sealProg);
    gl.uniform1i(this.sealUniforms.uThermalLut, 0);
    gl.useProgram(downProg);
    gl.uniform1i(this.downUniforms.uSource, 1);

    canvas.addEventListener('webglcontextlost', (ev) => {
      ev.preventDefault();
      this.failed = true;
    });

    this.offscreen = canvas;
    this.gl = gl;
    this.vao = vao;
    this.sealProg = sealProg;
    this.downProg = downProg;
    this.ssFbo = ssFbo;
    this.ssTex = ssTex;
    this.lastNow = performance.now();
    return true;
  }

  public getSupersampleSize(): number {
    return this.ssPx;
  }

  /**
   * Renders a crisp high-resolution snapshot (256x256px) of the authentic Studio
   * Proto-Aether WebGL2 seal for the Point 01 Supernova swell & detonation overlay.
   * Reuses the single shared WebGL2 context (zero extra GPU contexts, zero stretched bitmaps).
   */
  public captureHighResSealSnapshot(
    tier: AuraTierKey,
    targetEl?: HTMLElement | null,
    snapshotPx = 256
  ): HTMLCanvasElement | null {
    if (!this.initGl()) return null;
    const gl = this.gl;
    if (!gl || !this.sealProg || !this.downProg || !this.ssFbo || !this.ssTex || !this.offscreen || gl.isContextLost()) {
      return null;
    }

    // Grab the exact live animation phase from the matching subscriber if mounted
    let livePhase = getLumenSealStartingTime(tier);
    if (targetEl) {
      for (const sub of this.subscribers) {
        if (sub.host === targetEl || targetEl.contains(sub.host)) {
          livePhase = sub.phase + sub.phaseOffset;
          break;
        }
      }
    }

    const lt = getLumenTuning();
    const tierProfile = getAetherTierEvolutionProfile(tier);
    const preset = getLumenStudioTierPreset(tier);
    const shape = evalAetherSealShape(livePhase, tier, 1.0);
    const effThermalCeil = this.tierThermalCeil.get(tier) ?? profileThermalFallback(tier);
    const u = this.sealUniforms;
    const dstPx = Math.max(128, Math.min(this.ssPx, snapshotPx));
    const sealScaleMult = Math.max(0.5, Math.min(2.0, lt.sealScale ?? 1.0));
    const requestedIntensity = Math.min(2.5, preset.intensity * Math.max(0.4, Math.min(3.0, lt.intensity ?? 1.0)) * 1.25);

    gl.bindVertexArray(this.vao);
    gl.disable(gl.BLEND);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.ssFbo);
    gl.viewport(0, 0, this.ssPx, this.ssPx);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.sealProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tierTextures.get(tier) ?? null);

    gl.uniform2f(u.uRes, this.ssPx, this.ssPx);
    gl.uniform1f(u.uTime, livePhase);
    gl.uniform1f(u.uIntensity, requestedIntensity);
    gl.uniform1f(u.uSealRadius, tierProfile.sealRadius * preset.sealScale * sealScaleMult);
    gl.uniform1f(u.uShapeN, shape.n);
    gl.uniform1f(u.uShapeRot, shape.rot);
    gl.uniform1f(u.uClover, shape.clover);
    gl.uniform1f(u.uRipple, shape.ripple);
    gl.uniform1f(u.uShapeScale, shape.scale);
    gl.uniform1f(u.uCyclePhase, shape.cyclePhase);
    gl.uniform1f(u.uHeatFront, shape.heatFront);
    gl.uniform1f(u.uThermalCeil, effThermalCeil);
    gl.uniform1f(u.uCoronaStrength, tierProfile.coronaStrength * Math.max(0.4, Math.min(3.0, lt.coronaStrength ?? 1.0)) * 1.15);
    gl.uniform1f(u.uHasAstralRing, tierProfile.hasAstralRing ? 1.0 : 0.0);
    gl.uniform1f(u.uHasSovereignHalo, tierProfile.hasSovereignHalo ? 1.0 : 0.0);
    gl.uniform1f(u.uHasUnderlying, 0.0);
    gl.uniform2f(u.uPointer, 0.0, 0.0);
    gl.uniform1f(u.uSweepAge, 0.08);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.ssTex);
    gl.generateMipmap(gl.TEXTURE_2D);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, dstPx, dstPx);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.downProg);
    const sharpness = Math.max(0.0, Math.min(1.0, lt.sharpness ?? 0.65));
    const lod = Math.max(0.0, Math.log2(this.ssPx / dstPx) - (0.95 + sharpness * 0.55));
    gl.uniform2f(this.downUniforms.uDstRes, dstPx, dstPx);
    gl.uniform1f(this.downUniforms.uLod, lod);
    gl.uniform1f(this.downUniforms.uSharpness, sharpness);
    gl.uniform1f(this.downUniforms.uPostGain, 1.12);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    const out = document.createElement('canvas');
    out.width = dstPx;
    out.height = dstPx;
    const ctx2d = out.getContext('2d');
    if (!ctx2d) return null;
    ctx2d.imageSmoothingEnabled = true;
    ctx2d.imageSmoothingQuality = 'high';
    ctx2d.drawImage(this.offscreen, 0, this.ssPx - dstPx, dstPx, dstPx, 0, 0, dstPx, dstPx);
    return out;
  }

  private ensureSupersampleResolution(aaScale: number) {
    if (!this.gl || !this.offscreen || !this.ssTex || this.isSoftwareGl) return;
    const wantPx = aaScale >= 3.5 ? SUPERSAMPLE_ULTRA_PX : SUPERSAMPLE_HW_PX;
    if (wantPx === this.ssPx) return;
    this.ssPx = wantPx;
    this.offscreen.width = wantPx;
    this.offscreen.height = wantPx;
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.ssTex);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      wantPx,
      wantPx,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      null
    );
  }

  public isAvailable(): boolean {
    return this.initGl();
  }

  public subscribe(sub: LumenOrbSubscriber): () => void {
    this.attachTuningListener();
    this.subscribers.add(sub);
    this.ensureLoop();
    return () => {
      this.subscribers.delete(sub);
      if (this.subscribers.size === 0 && this.raf) {
        cancelAnimationFrame(this.raf);
        this.raf = 0;
      }
    };
  }

  public triggerTransactionPulse(kind: 'earn' | 'spend') {
    const now = performance.now();
    for (const sub of this.subscribers) {
      if (sub.variant !== 'balance') continue;
      sub.pulseActive = kind;
      sub.pulseStartTs = now;
      sub.host.dataset.lumenLastTx = `${kind}:${Math.round(now)}`;
      sub.host.dataset.lumenPulse = kind;
      if (kind === 'earn' && sub.visible) {
        const rect = sub.host.getBoundingClientRect();
        if (isRectVisibleInViewport(rect)) {
          spawnRingAt(
            rect.left + rect.width / 2,
            rect.top + rect.height / 2,
            Math.max(22, rect.width),
            'earn'
          );
        }
      }
    }
    this.wake();
  }

  public wake() {
    this.ensureLoop();
  }

  private ensureLoop() {
    if (this.raf || this.failed || !this.gl) return;
    const always = getLumenTuning().alwaysAnimate;
    let anyActive = false;
    for (const sub of this.subscribers) {
      if (sub.host.isConnected && (sub.visible || always)) {
        anyActive = true;
        break;
      }
    }
    if (!anyActive) return;
    this.lastNow = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  private renderSubPass(sub: LumenOrbSubscriber, dt: number, now: number) {
    const gl = this.gl;
    if (!gl || !this.sealProg || !this.downProg || !this.ssFbo || !this.ssTex || gl.isContextLost()) {
      return;
    }

    const lt = getLumenTuning();
    const targetHover = lt.hoverBoost && sub.hovered ? 1 : 0;
    if (!lt.hoverBoost) {
      sub.hoverMix = 0;
    } else {
      const smoothRate = 1 - Math.exp(-dt * 9.0);
      sub.hoverMix += (targetHover - sub.hoverMix) * smoothRate;
      if (Math.abs(targetHover - sub.hoverMix) < 0.002) sub.hoverMix = targetHover;
    }

    const prof = blendVariantProfile(sub.variant, sub.hoverMix);
    const tier = sub.sealTier;
    const tierProfile = getAetherTierEvolutionProfile(tier);
    const preset = getLumenStudioTierPreset(tier);

    // At default priceRestraint=0, price icons run at exact Studio speed (1.0x).
    const restraint = Math.max(0, Math.min(1, lt.priceRestraint ?? 0));
    const roleBaseSpeed =
      sub.variant === 'price'
        ? lerpNum(preset.speed, 0.28, restraint)
        : preset.speed;
    const motionFactor = lt.alwaysAnimate || !this.reduceMotion ? 1.0 : 0.25;
    const effSpeed =
      roleBaseSpeed *
      Math.max(0.05, sub.speedMult) *
      Math.max(0.1, Math.min(8.0, lt.speed ?? 1.0)) *
      motionFactor;
    sub.phase += dt * effSpeed;

    // Evaluate active transaction energy pulse (-1 spend recoil .. +1 earn bloom)
    let pulseScale = 1;
    let pulseFilter = '';
    if (sub.pulseActive !== 'none') {
      const duration =
        sub.pulseActive === 'earn' ? EARN_PULSE_DURATION_MS : SPEND_PULSE_DURATION_MS;
      const elapsed = now - sub.pulseStartTs;
      if (elapsed >= duration) {
        sub.pulseActive = 'none';
        sub.host.dataset.lumenPulse = 'idle';
      } else {
        const u = Math.max(0, Math.min(1, elapsed / duration));
        if (sub.pulseActive === 'earn') {
          const env = Math.sin(Math.min(1, u / 0.22) * Math.PI * 0.5) * Math.pow(1 - u, 1.65);
          pulseScale = 1 + env * 0.26;
          pulseFilter = `brightness(${(1 + env * 0.55).toFixed(2)}) drop-shadow(0 0 ${(env * 12).toFixed(1)}px rgba(254, 240, 138, ${(env * 0.85).toFixed(2)}))`;
        } else {
          const env = Math.sin(u * Math.PI) * Math.pow(1 - u, 0.8);
          pulseScale = 1 - env * 0.19;
          pulseFilter = `brightness(${(1 + env * 0.25).toFixed(2)}) drop-shadow(0 0 ${(env * 8).toFixed(1)}px rgba(56, 189, 248, ${(env * 0.72).toFixed(2)}))`;
        }
      }
    }

    const roleScale =
      sub.variant === 'balance'
        ? Math.max(0.5, Math.min(3.5, lt.balanceScale ?? 1.0))
        : sub.variant === 'price'
          ? Math.max(0.5, Math.min(3.5, lt.priceScale ?? 1.0))
          : 1.0;
    const totalScale = prof.scale * roleScale * pulseScale;
    if (Math.abs(totalScale - sub.lastCssScale) > 0.004) {
      sub.lastCssScale = totalScale;
      sub.canvas.style.transform = `scale(${totalScale.toFixed(3)})`;
    }

    if (pulseFilter !== sub.lastCssFilter) {
      sub.lastCssFilter = pulseFilter;
      sub.canvas.style.filter = pulseFilter;
    }

    const targetOpacity = Math.max(0.0, Math.min(1.0, lt.opacity ?? 1.0));
    if (Math.abs(targetOpacity - sub.lastCssOpacity) > 0.004) {
      sub.lastCssOpacity = targetOpacity;
      sub.canvas.style.opacity = targetOpacity.toFixed(3);
      sub.host.dataset.lumenOpacity = targetOpacity.toFixed(2);
    }

    const aaMult = Math.max(1.0, Math.min(4.0, lt.aaScale ?? 3.0));
    const sharpness = Math.max(0.0, Math.min(1.0, lt.sharpness ?? 0.65));
    const sealScaleMult = Math.max(0.5, Math.min(2.0, lt.sealScale ?? 1.0));
    this.ensureSupersampleResolution(aaMult);

    // Dynamically resize each icon's backing canvas to match CSS size * DPR * scale * AA
    // so scaling up to 180%-350% NEVER stretches a tiny 24x24 bitmap!
    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 3);
    const desiredBacking = Math.max(
      48,
      Math.min(this.ssPx, Math.ceil(sub.cssSize * dpr * roleScale * aaMult))
    );
    if (sub.canvas.width !== desiredBacking || sub.canvas.height !== desiredBacking) {
      sub.canvas.width = desiredBacking;
      sub.canvas.height = desiredBacking;
    }

    sub.host.dataset.lumenAlwaysAnimate = lt.alwaysAnimate ? 'true' : 'false';
    sub.host.dataset.lumenSsPx = String(this.ssPx);
    sub.host.dataset.lumenAa = aaMult.toFixed(2);
    sub.host.dataset.lumenBackingPx = String(desiredBacking);

    const w = sub.canvas.width;
    const h = sub.canvas.height;
    if (w <= 0 || h <= 0 || !this.offscreen) return;
    const dstPx = Math.max(32, Math.min(this.ssPx, Math.max(w, h)));

    const t = sub.phase + sub.phaseOffset;
    const shape = evalAetherSealShape(t, tier, 1.0);
    const effThermalCeil = this.tierThermalCeil.get(tier) ?? profileThermalFallback(tier);
    const pulseAge = sub.pulseActive === 'none' ? 99 : (now - sub.pulseStartTs) / 1000;
    const u = this.sealUniforms;

    const requestedIntensity =
      preset.intensity *
      Math.max(0.2, Math.min(4.0, lt.intensity ?? 1.0)) *
      (1 + 0.14 * sub.hoverMix);
    const sealIntensity = Math.min(2.5, requestedIntensity);
    const postGain = requestedIntensity > 2.5 ? requestedIntensity / 2.5 : 1.0;

    gl.bindVertexArray(this.vao);
    gl.disable(gl.BLEND);

    // STAGE 1: Verbatim Studio #version 300 es SEAL_FRAG_SRC at full supersampled resolution
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.ssFbo);
    gl.viewport(0, 0, this.ssPx, this.ssPx);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.sealProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tierTextures.get(tier) ?? null);

    gl.uniform2f(u.uRes, this.ssPx, this.ssPx);
    gl.uniform1f(u.uTime, t);
    gl.uniform1f(u.uIntensity, sealIntensity);
    gl.uniform1f(u.uSealRadius, tierProfile.sealRadius * preset.sealScale * sealScaleMult);
    gl.uniform1f(u.uShapeN, shape.n);
    gl.uniform1f(u.uShapeRot, shape.rot);
    gl.uniform1f(u.uClover, shape.clover);
    gl.uniform1f(u.uRipple, shape.ripple);
    gl.uniform1f(u.uShapeScale, shape.scale);
    gl.uniform1f(u.uCyclePhase, shape.cyclePhase);
    gl.uniform1f(u.uHeatFront, shape.heatFront);
    gl.uniform1f(u.uThermalCeil, effThermalCeil);
    gl.uniform1f(
      u.uCoronaStrength,
      tierProfile.coronaStrength * Math.max(0.0, Math.min(4.0, lt.coronaStrength ?? 1.0))
    );
    gl.uniform1f(u.uHasAstralRing, tierProfile.hasAstralRing ? 1.0 : 0.0);
    gl.uniform1f(u.uHasSovereignHalo, tierProfile.hasSovereignHalo ? 1.0 : 0.0);
    gl.uniform1f(u.uHasUnderlying, 0.0);
    gl.uniform2f(u.uPointer, sub.hoverMix * 0.13, -sub.hoverMix * 0.10);
    gl.uniform1f(u.uSweepAge, pulseAge);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // STAGE 2: Hardware mipmap pyramid + 4x4 rotated-grid AA downsample with sharpness control
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.ssTex);
    gl.generateMipmap(gl.TEXTURE_2D);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, dstPx, dstPx);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.downProg);
    const lod = Math.max(0.0, Math.log2(this.ssPx / dstPx) - (0.95 + sharpness * 0.55));
    gl.uniform2f(this.downUniforms.uDstRes, dstPx, dstPx);
    gl.uniform1f(this.downUniforms.uLod, lod);
    gl.uniform1f(this.downUniforms.uSharpness, sharpness);
    gl.uniform1f(this.downUniforms.uPostGain, postGain);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // High-quality premultiplied copy into the supersampled backing canvas
    sub.ctx2d.clearRect(0, 0, w, h);
    sub.ctx2d.imageSmoothingEnabled = true;
    sub.ctx2d.imageSmoothingQuality = 'high';
    sub.ctx2d.drawImage(this.offscreen, 0, this.ssPx - dstPx, dstPx, dstPx, 0, 0, w, h);
  }

  private tick = (now: number) => {
    this.raf = 0;
    if (this.failed || !this.gl || !this.offscreen) return;

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastNow) / 1000));
    this.lastNow = now;
    const always = getLumenTuning().alwaysAnimate;

    let anyActive = false;
    for (const sub of this.subscribers) {
      if (!sub.host.isConnected || (!sub.visible && !always)) continue;
      anyActive = true;
      this.renderSubPass(sub, dt, now);
    }

    if (anyActive) {
      this.raf = requestAnimationFrame(this.tick);
    }
  };
}

function profileThermalFallback(tier: AuraTierKey): number {
  const profile = getAetherTierEvolutionProfile(tier);
  const preset = getLumenStudioTierPreset(tier);
  return Math.max(0.18, Math.min(1.0, profile.thermalHeatCeiling * preset.thermalRange));
}

const sharedOrbEngine = new SharedLumenOrbEngine();

/**
 * Triggers Point 01's pressurized liquid-bubble swell + cost-scaled miniature
 * supernova detonation directly on the purchased hint's authentic Proto-Aether
 * seal, plus a brief balance recoil pulse on visible balance orbs.
 * Strictly gated to actual paid transactions (amount > 0).
 */
export function emitLumenSpend(opts: {
  amount: number;
  targetEl?: HTMLElement | null;
  sourceId?: LumenBalanceAnchorId;
  sealTier?: AuraTierKey;
}) {
  if (!Number.isFinite(opts.amount) || opts.amount <= 0) return;
  sharedOrbEngine.triggerTransactionPulse('spend');

  const targetEl = opts.targetEl;
  if (targetEl && targetEl.isConnected) {
    const orbEl = targetEl.matches('[data-testid="lumen-orb-icon"]')
      ? targetEl
      : targetEl.querySelector<HTMLElement>('[data-testid="lumen-orb-icon"]');
    const rawTierAttr = Number(orbEl?.dataset?.lumenSealTier);
    const resolvedTier: AuraTierKey =
      opts.sealTier ??
      (rawTierAttr >= 1 && rawTierAttr <= 5
        ? (rawTierAttr as AuraTierKey)
        : opts.amount >= 6
          ? 5
          : opts.amount >= 4
            ? 4
            : opts.amount >= 3
              ? 3
              : opts.amount >= 2
                ? 2
                : 1);

    const snapshot = sharedOrbEngine.captureHighResSealSnapshot(resolvedTier, orbEl ?? targetEl, 256);
    const lt = getLumenTuning();
    const reduced = !lt.alwaysAnimate && prefersReducedMotion();
    lumenSupernovaOverlay.spawn({
      amount: opts.amount,
      targetEl: orbEl ?? targetEl,
      sealTier: resolvedTier,
      snapshotCanvas: snapshot,
      reducedMotion: reduced,
    });
  } else {
    const fromEl = pickBalanceAnchorElement(opts.sourceId);
    if (fromEl && opts.targetEl && opts.targetEl.isConnected) {
      spawnSpendEnergyArc(fromEl, opts.targetEl);
    }
  }
}

/**
 * Intensifies visible balance orbs with a luminous golden-lavender bloom when
 * the player earns Lumen.
 */
export function emitLumenEarn(opts: { amount: number }) {
  if (opts.amount <= 0) return;
  sharedOrbEngine.triggerTransactionPulse('earn');
}

/**
 * Responsive thermal-camera Lumen currency emblem.
 * Preserves the exact Orb Loader aesthetic with calibrated hierarchy across
 * living balance orbs, restrained hover-reactive price orbs, and reward sparks.
 */
export function LumenIcon({
  className = 'w-4 h-4',
  size,
  speed = 1,
  variant = 'inline',
  sealTier,
  hovered = false,
  phaseOffset = 0,
  balanceAnchorId,
  label,
  style,
}: LumenIconProps) {
  const hostRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const subRef = useRef<LumenOrbSubscriber | null>(null);
  const [fallback, setFallback] = useState(false);
  const actualTier = resolveLumenSealTier(variant, sealTier);

  // Sync dynamic props straight onto the mutable subscriber (zero teardown / re-render overhead!)
  useEffect(() => {
    const sub = subRef.current;
    if (!sub) return;
    sub.variant = variant;
    sub.sealTier = actualTier;
    sub.hovered = hovered;
    sub.speedMult = speed;
    sub.phaseOffset = getLumenStudioTierPreset(actualTier).phaseOffset + phaseOffset;
    sharedOrbEngine.wake();
  }, [variant, actualTier, hovered, speed, phaseOffset]);

  // Register live balance anchor for spend/earn energy pulses
  useEffect(() => {
    const host = hostRef.current;
    if (!host || !balanceAnchorId) return;
    registerBalanceAnchor(balanceAnchorId, host);
    return () => unregisterBalanceAnchor(balanceAnchorId, host);
  }, [balanceAnchorId]);

  useEffect(() => {
    ensureMotionStyles();
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;

    if (!sharedOrbEngine.isAvailable()) {
      setFallback(true);
      return;
    }

    const ctx2d = canvas.getContext('2d');
    if (!ctx2d) {
      setFallback(true);
      return;
    }

    const resolveCssSize = (): number => {
      if (typeof size === 'number' && Number.isFinite(size) && size > 0) return size;
      const rect = host.getBoundingClientRect();
      const measured = Math.max(rect.width, rect.height);
      return measured > 0 ? measured : 16;
    };

    const syncBackingSize = (target: LumenOrbSubscriber) => {
      const cssSz = resolveCssSize();
      target.cssSize = cssSz;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const px = Math.max(
        16,
        Math.min(sharedOrbEngine.getSupersampleSize(), Math.round(cssSz * dpr))
      );
      if (canvas.width !== px || canvas.height !== px) {
        canvas.width = px;
        canvas.height = px;
      }
    };

    const sub: LumenOrbSubscriber = {
      host,
      canvas,
      ctx2d,
      speedMult: speed,
      variant,
      sealTier: actualTier,
      hovered,
      phaseOffset: getLumenStudioTierPreset(actualTier).phaseOffset + phaseOffset,
      visible: true,
      cssSize: resolveCssSize(),
      hoverMix: hovered ? 1 : 0,
      phase: 0,
      pulseActive: 'none',
      pulseStartTs: 0,
      lastCssScale: 1,
      lastCssOpacity: -1,
      lastCssFilter: '',
      balanceAnchorId,
    };
    subRef.current = sub;
    syncBackingSize(sub);

    const unsubscribe = sharedOrbEngine.subscribe(sub);

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(([entry]) => {
        sub.visible = Boolean(entry?.isIntersecting);
        if (sub.visible) sharedOrbEngine.wake();
      });
      io.observe(host);
    }

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => syncBackingSize(sub));
      ro.observe(host);
    }

    return () => {
      subRef.current = null;
      unsubscribe();
      io?.disconnect();
      ro?.disconnect();
    };
  }, [size]);

  const explicitStyle: React.CSSProperties = {
    ...(typeof size === 'number' ? { width: size, height: size } : {}),
    ...style,
  };

  const fallbackDur = (3 / Math.max(resolveLumenVariantProfile(variant, hovered).baseSpeed * speed, 0.15)).toFixed(2);

  return (
    <span
      ref={hostRef}
      data-testid="lumen-orb-icon"
      data-lumen-engine={fallback ? 'css-fallback' : 'webgl2-studio-ss'}
      data-lumen-seal-tier={actualTier}
      data-lumen-variant={variant}
      data-lumen-hovered={hovered ? 'true' : 'false'}
      data-lumen-pulse="idle"
      data-lumen-anchor={balanceAnchorId}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`inline-flex items-center justify-center relative shrink-0 align-middle select-none overflow-visible ${
        typeof size === 'number' ? '' : className
      }`}
      style={explicitStyle}
    >
      {fallback ? (
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: variant === 'balance' ? '8%' : '16%',
            borderRadius: actualTier <= 2 ? '18%' : actualTier === 3 ? '34%' : '50%',
            clipPath: actualTier === 1 ? 'polygon(50% 0, 64% 36%, 100% 50%, 64% 64%, 50% 100%, 36% 64%, 0 50%, 36% 36%)' : actualTier === 2 ? 'polygon(50% 0, 100% 50%, 50% 100%, 0 50%)' : undefined,
            border: actualTier >= 4 ? '1px solid #d8d5ff' : undefined,
            background: actualTier === 1
              ? 'linear-gradient(180deg, #92b8ff, #304bd2, #7653c8)'
              : actualTier === 2
                ? 'linear-gradient(180deg, #9c78f3, #dc3756, #4e37b5)'
                : 'linear-gradient(180deg, #ff6b24, #ffd345, #ffffff, #4949fe, #170816)',
            backgroundSize: '100% 400%',
            boxShadow: hovered
              ? '0 0 0 1px #ff7733, 0 0 14px 3px #fde68a99'
              : '0 0 0 1px #ff3a0a, 0 0 8px 1px #5557ff77',
            transition: 'transform 180ms ease, box-shadow 180ms ease',
            transform: hovered ? 'scale(1.12)' : 'scale(1)',
            animation: `kurogane-orb-loader-heat ${fallbackDur}s linear infinite`,
          }}
        />
      ) : (
        <canvas
          ref={canvasRef}
          style={{
            width: '100%',
            height: '100%',
            display: 'block',
            pointerEvents: 'none',
            transformOrigin: 'center center',
            willChange: 'transform',
          }}
        />
      )}
    </span>
  );
}

export interface LumenCounterProps {
  value: number;
  className?: string;
  suffix?: string;
}

/**
 * Smoothly rolls displayed Lumen integers up/down on transactions with a brief
 * luminous tint lift on earn (warm gold) or spend (soft coral-amber), settling
 * cleanly once the transition completes.
 */
export function LumenCounter({ value, className = '', suffix }: LumenCounterProps) {
  const [displayValue, setDisplayValue] = useState<number>(value);
  const [tone, setTone] = useState<'idle' | 'earn' | 'spend'>('idle');
  const prevValueRef = useRef<number>(value);
  const rafRef = useRef<number>(0);
  const toneTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const fromVal = prevValueRef.current;
    const toVal = value;
    prevValueRef.current = toVal;

    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (toneTimerRef.current !== null) {
      window.clearTimeout(toneTimerRef.current);
      toneTimerRef.current = null;
    }

    const delta = toVal - fromVal;
    if (delta === 0) {
      setDisplayValue(toVal);
      return;
    }

    if (Math.abs(delta) > 50 || prefersReducedMotion()) {
      setDisplayValue(toVal);
      setTone('idle');
      return;
    }

    const txTone: 'earn' | 'spend' = delta > 0 ? 'earn' : 'spend';
    setTone(txTone);

    const durationMs = 420;
    const startTs = performance.now();

    const step = (now: number) => {
      const t = Math.min(1, (now - startTs) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(fromVal + delta * eased);
      setDisplayValue(next);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = 0;
        setDisplayValue(toVal);
      }
    };
    rafRef.current = requestAnimationFrame(step);

    toneTimerRef.current = window.setTimeout(() => {
      toneTimerRef.current = null;
      setTone('idle');
    }, 520);

    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      if (toneTimerRef.current !== null) {
        window.clearTimeout(toneTimerRef.current);
        toneTimerRef.current = null;
      }
    };
  }, [value]);

  const toneStyle: React.CSSProperties =
    tone === 'earn'
      ? {
          color: '#fef08a',
          textShadow: '0 0 10px rgba(253, 224, 71, 0.72)',
          transition: 'color 180ms ease, text-shadow 220ms ease',
        }
      : tone === 'spend'
        ? {
            color: '#bae6fd',
            textShadow: '0 0 8px rgba(56, 189, 248, 0.6)',
            transition: 'color 180ms ease, text-shadow 220ms ease',
          }
        : {
            transition: 'color 360ms ease, text-shadow 360ms ease',
          };

  return (
    <span
      data-testid="lumen-counter"
      data-lumen-counter-tone={tone}
      className={`tabular-nums ${className}`}
      style={toneStyle}
    >
      {displayValue}
      {suffix ?? ''}
    </span>
  );
}
