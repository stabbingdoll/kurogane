import React, { useEffect, useRef } from 'react';
import { useColorMode } from '../../engine/colorMode';
import {
  getEffectiveSpotlightTuning,
  SPOTLIGHT_COLOR_PRESETS,
  type SpotlightCardTuning,
  useProfile2Effects,
} from '../../engine/profile2EffectsStore';

// =============================================================================
// SPOTLIGHT CARD EFFECT (adapted from 21st.dev @jahed/spotlight-card)
// Fixed for transformed/glass/scrollable UI elements: uses element-local pointer
// coordinates (--sp-x / --sp-y) + viewport hue sweep (--sp-xp) via a single
// shared passive RAF listener, plus proper cross-browser border masking so
// dynamic HSL colors display vividly on every card and button.
// =============================================================================

type TrackedSpotlightNode = {
  el: HTMLDivElement;
  hostEl: HTMLElement | null;
  alwaysLit: boolean;
  proximityPx: number;
  hasInteracted: boolean;
};

const trackedSpotNodes = new Set<TrackedSpotlightNode>();
let spotListenerBound = false;
let spotRaf = 0;
let spotPtrX = -9999;
let spotPtrY = -9999;
let spotPtrActive = false;

const SPOTLIGHT_STYLE_ID = 'kurogane-spotlight-card-overlay-css';

const SPOTLIGHT_OVERLAY_CSS = `
[data-kg-spot-host="true"] {
  isolation: isolate;
}
:where([data-kg-spot-host="true"] > :not(.kg-spot-outer-layer):not(.kg-spot-bg-layer):not(.kg-spot-border-layer):not(.kurogane-glow-wrap):not([aria-hidden="true"])) {
  position: relative;
  z-index: 2;
}
.kg-spot-outer-layer {
  --sp-hue: calc(var(--sp-base, 220) + ((var(--sp-xp, 0.5) - 0.5) * var(--sp-spread, 28)));
  --sp-sat: calc(var(--sp-saturation, 100) * 1%);
  --sp-lit: calc(var(--sp-lightness, 62) * 1%);
  --sp-size: calc(var(--sp-spotlight-size, 220) * 1px);
  pointer-events: none;
  position: absolute;
  inset: -4px;
  margin: 0 !important;
  border-radius: inherit;
  z-index: -1;
  overflow: visible;
  transition: opacity var(--sp-fade-ms, 220ms) ease-out;
}
.kg-spot-outer-layer[data-spot-active="true"] {
  transition: opacity 110ms ease-out;
}
.kg-spot-bg-layer {
  --sp-hue: calc(var(--sp-base, 220) + ((var(--sp-xp, 0.5) - 0.5) * var(--sp-spread, 28)));
  --sp-sat: calc(var(--sp-saturation, 100) * 1%);
  --sp-lit: calc(var(--sp-lightness, 62) * 1%);
  --sp-size: calc(var(--sp-spotlight-size, 220) * 1px);
  pointer-events: none;
  position: absolute;
  inset: 0;
  margin: 0 !important;
  border-radius: inherit;
  z-index: 0;
  overflow: hidden;
  transition: opacity var(--sp-fade-ms, 220ms) ease-out;
}
.kg-spot-bg-layer[data-spot-active="true"] {
  transition: opacity 110ms ease-out;
}
.kg-spot-border-layer {
  --sp-hue: calc(var(--sp-base, 220) + ((var(--sp-xp, 0.5) - 0.5) * var(--sp-spread, 28)));
  --sp-sat: calc(var(--sp-saturation, 100) * 1%);
  --sp-lit: calc(var(--sp-lightness, 62) * 1%);
  --sp-size: calc(var(--sp-spotlight-size, 220) * 1px);
  --sp-bw: calc(var(--sp-border-width, 2) * 1px);
  pointer-events: none;
  position: absolute;
  inset: 0;
  margin: 0 !important;
  border-radius: inherit;
  z-index: 20;
  overflow: visible;
  transition: opacity var(--sp-fade-ms, 220ms) ease-out;
}
.kg-spot-border-layer[data-spot-active="true"] {
  transition: opacity 110ms ease-out;
}
.kg-spot-surface {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  overflow: hidden;
  background-image: radial-gradient(
    var(--sp-size) var(--sp-size) at var(--sp-x, 50%) var(--sp-y, 50%),
    hsl(var(--sp-hue) var(--sp-sat) var(--sp-lit) / var(--sp-bg-opacity, 0.16)),
    transparent 74%
  );
}
.kg-spot-border-color,
.kg-spot-border-light {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  padding: var(--sp-bw);
  -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
  mask-composite: exclude;
}
.kg-spot-border-color {
  background-image: radial-gradient(
    calc(var(--sp-size) * 0.85) calc(var(--sp-size) * 0.85) at var(--sp-x, 50%) var(--sp-y, 50%),
    hsl(var(--sp-hue) var(--sp-sat) var(--sp-lit) / var(--sp-border-opacity, 1)),
    transparent 82%
  );
  filter: brightness(1.45) saturate(1.2);
}
.kg-spot-border-light {
  background-image: radial-gradient(
    calc(var(--sp-size) * 0.48) calc(var(--sp-size) * 0.48) at var(--sp-x, 50%) var(--sp-y, 50%),
    hsl(0 0% 100% / var(--sp-light-opacity, 0.72)),
    transparent 78%
  );
}
.kg-spot-outer {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  opacity: var(--sp-outer-opacity, 0.65);
  background-image: radial-gradient(
    calc(var(--sp-size) * 0.72) calc(var(--sp-size) * 0.72) at var(--sp-x, 50%) var(--sp-y, 50%),
    hsl(var(--sp-hue) var(--sp-sat) var(--sp-lit) / 0.55),
    transparent 76%
  );
  filter: blur(12px);
}
`;

function ensureSpotlightOverlayCss() {
  if (typeof document === 'undefined') return;
  let style = document.getElementById(SPOTLIGHT_STYLE_ID) as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement('style');
    style.id = SPOTLIGHT_STYLE_ID;
    document.head.appendChild(style);
  }
  if (style.textContent !== SPOTLIGHT_OVERLAY_CSS) {
    style.textContent = SPOTLIGHT_OVERLAY_CSS;
  }
}

function setNodeActive(el: HTMLDivElement, active: boolean) {
  el.dataset.spotActive = active ? 'true' : 'false';
  el.style.opacity = active ? '1' : '0';
}

function flushSpotPointer() {
  spotRaf = 0;
  const vw = typeof window !== 'undefined' && window.innerWidth > 0 ? window.innerWidth : 1;
  const xp = Math.max(0, Math.min(1, spotPtrX / vw));

  trackedSpotNodes.forEach((entry) => {
    const { el, hostEl, alwaysLit } = entry;
    const rect = (hostEl ?? el).getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) {
      setNodeActive(el, false);
      return;
    }

    if (!spotPtrActive) {
      if (alwaysLit) {
        if (!entry.hasInteracted) {
          el.style.setProperty('--sp-x', `${(rect.width * 0.68).toFixed(1)}px`);
          el.style.setProperty('--sp-y', `${(rect.height * 0.36).toFixed(1)}px`);
          el.style.setProperty('--sp-xp', '0.5');
        }
        setNodeActive(el, true);
      } else {
        setNodeActive(el, false);
      }
      return;
    }

    const lx = spotPtrX - rect.left;
    const ly = spotPtrY - rect.top;
    const inside = lx >= 0 && lx <= rect.width && ly >= 0 && ly <= rect.height;

    if (!inside) {
      if (alwaysLit) {
        if (!entry.hasInteracted) {
          el.style.setProperty('--sp-x', `${(rect.width * 0.68).toFixed(1)}px`);
          el.style.setProperty('--sp-y', `${(rect.height * 0.36).toFixed(1)}px`);
          el.style.setProperty('--sp-xp', xp.toFixed(3));
        }
        setNodeActive(el, true);
      } else {
        // Strictly outside the panel -> fade both glow & border smoothly to 0 opacity in place.
        setNodeActive(el, false);
      }
      return;
    }

    entry.hasInteracted = true;
    el.style.setProperty('--sp-x', `${lx.toFixed(1)}px`);
    el.style.setProperty('--sp-y', `${ly.toFixed(1)}px`);
    el.style.setProperty('--sp-xp', xp.toFixed(3));
    setNodeActive(el, true);
  });
}

function onGlobalSpotMove(e: PointerEvent) {
  spotPtrX = e.clientX;
  spotPtrY = e.clientY;
  spotPtrActive = true;
  if (!spotRaf) spotRaf = requestAnimationFrame(flushSpotPointer);
}

function onGlobalSpotOut(e: PointerEvent) {
  if (!e.relatedTarget) {
    spotPtrActive = false;
    if (!spotRaf) spotRaf = requestAnimationFrame(flushSpotPointer);
  }
}

function onGlobalSpotLeave() {
  spotPtrActive = false;
  if (!spotRaf) spotRaf = requestAnimationFrame(flushSpotPointer);
}

function registerSpotNode(entry: TrackedSpotlightNode) {
  ensureSpotlightOverlayCss();
  trackedSpotNodes.add(entry);
  if (!spotListenerBound && typeof window !== 'undefined') {
    spotListenerBound = true;
    window.addEventListener('pointermove', onGlobalSpotMove, { passive: true });
    window.addEventListener('pointerout', onGlobalSpotOut, { passive: true });
    window.addEventListener('blur', onGlobalSpotLeave);
    document.addEventListener('pointerleave', onGlobalSpotLeave);
  }
  if (!spotRaf) spotRaf = requestAnimationFrame(flushSpotPointer);
}

function unregisterSpotNode(entry: TrackedSpotlightNode) {
  trackedSpotNodes.delete(entry);
  if (trackedSpotNodes.size === 0 && spotListenerBound && typeof window !== 'undefined') {
    spotListenerBound = false;
    window.removeEventListener('pointermove', onGlobalSpotMove);
    window.removeEventListener('pointerout', onGlobalSpotOut);
    window.removeEventListener('blur', onGlobalSpotLeave);
    document.removeEventListener('pointerleave', onGlobalSpotLeave);
    if (spotRaf) {
      cancelAnimationFrame(spotRaf);
      spotRaf = 0;
    }
  }
}

export interface SpotlightEffectOverlayProps {
  targetId?: string;
  tuning?: SpotlightCardTuning;
}

const PROTECTED_FROM_GLOBAL_SPOTLIGHT = new Set([
  'mode1-airi-companion',
  'mode1-airi-speech-bubble',
  'mode1-kanji-monolith',
  'mode1-choice-btn',
  'mode1-idk-btn',
  'mode1-practice-writing-btn',
  'airi-tactical-shop',
  'airi-study-first-btn',
  'airi-trace-charge-btn',
  'btn-start-mode1',
  'btn-play-mode2',
  'btn-play-mode25',
  'btn-launch-mode1-custom',
]);

function isProtectedFromGlobalSpotlight(targetId?: string): boolean {
  if (!targetId) return false;
  return (
    PROTECTED_FROM_GLOBAL_SPOTLIGHT.has(targetId) ||
    targetId.startsWith('airi-shop-') ||
    targetId.startsWith('btn-')
  );
}

/**
 * Renders the 21st.dev @jahed Spotlight Card surface + colored border spotlight +
 * white specular rim + outer glow onto ANY positioned container or button.
 * Surface glow sits strictly behind content (z-0); only the hollow 2px border mask sits at z-20.
 * Protected surfaces (AI.RI, Aura/kanji cards, buttons) ignore global Spotlight unless explicitly locked.
 */
export const SpotlightEffectOverlay: React.FC<SpotlightEffectOverlayProps> = ({
  targetId,
  tuning: tuningProp,
}) => {
  const { resolvedTheme } = useColorMode();
  const { state } = useProfile2Effects();
  const resolved = getEffectiveSpotlightTuning(state, resolvedTheme, targetId);
  const tuning = tuningProp ?? resolved.tuning;
  const blockedByProtection =
    !tuningProp && !resolved.isLocked && isProtectedFromGlobalSpotlight(targetId);
  const activeEnabled = tuning.enabled && !blockedByProtection;
  const alwaysLit = Boolean(tuning.alwaysLit);
  const outerRef = useRef<HTMLDivElement | null>(null);
  const bgRef = useRef<HTMLDivElement | null>(null);
  const borderRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!activeEnabled) return;
    const outerEl = outerRef.current;
    const bgEl = bgRef.current;
    const borderEl = borderRef.current;
    const host = bgEl?.parentElement;
    if (host) {
      host.dataset.kgSpotHost = 'true';
    }
    const entries: TrackedSpotlightNode[] = [];
    const prox = Math.max(48, tuning.spotlightSize * 0.45);
    for (const node of [outerEl, bgEl, borderEl]) {
      if (!node) continue;
      const e: TrackedSpotlightNode = {
        el: node,
        hostEl: host ?? null,
        alwaysLit,
        proximityPx: prox,
        hasInteracted: false,
      };
      entries.push(e);
      registerSpotNode(e);
    }
    return () => {
      for (const e of entries) unregisterSpotNode(e);
      if (host && !host.querySelector('.kg-spot-bg-layer')) {
        delete host.dataset.kgSpotHost;
      }
    };
  }, [activeEnabled, alwaysLit, tuning.spotlightSize]);

  if (!activeEnabled) return null;

  const fadeOutMs = Math.max(0, Math.min(2000, Math.round(tuning.fadeOutMs ?? 220)));

  const sharedVars = {
    opacity: alwaysLit ? 1 : 0,
    '--sp-fade-ms': `${fadeOutMs}ms`,
    '--sp-base': tuning.baseHue,
    '--sp-spread': tuning.hueSpread,
    '--sp-saturation': tuning.saturation,
    '--sp-lightness': tuning.lightness,
    '--sp-spotlight-size': tuning.spotlightSize,
    '--sp-border-width': tuning.borderWidth,
    '--sp-border-opacity': tuning.borderSpotOpacity,
    '--sp-light-opacity': tuning.borderLightOpacity,
    '--sp-bg-opacity': tuning.bgSpotOpacity,
    '--sp-outer-opacity': tuning.outerOpacity,
  } as React.CSSProperties;

  return (
    <>
      <div
        ref={outerRef}
        aria-hidden="true"
        data-spot-active={alwaysLit ? 'true' : 'false'}
        className="kg-spot-outer-layer"
        style={sharedVars}
      >
        <div className="kg-spot-outer" />
      </div>
      <div
        ref={bgRef}
        aria-hidden="true"
        data-spot-active={alwaysLit ? 'true' : 'false'}
        className="kg-spot-bg-layer"
        style={sharedVars}
      >
        <div className="kg-spot-surface" />
      </div>
      <div
        ref={borderRef}
        aria-hidden="true"
        data-testid={targetId ? `spotlight-overlay-${targetId}` : 'spotlight-overlay'}
        data-spot-active={alwaysLit ? 'true' : 'false'}
        className="kg-spot-border-layer"
        style={sharedVars}
      >
        <div className="kg-spot-border-color" />
        <div className="kg-spot-border-light" />
      </div>
    </>
  );
};

export interface SpotlightCardProps {
  children?: React.ReactNode;
  className?: string;
  glowColor?: 'blue' | 'purple' | 'green' | 'red' | 'orange';
  tuning?: SpotlightCardTuning;
  style?: React.CSSProperties;
}

/**
 * Standalone Spotlight Card component (used in UI Editor live preview & reusable anywhere).
 */
export const SpotlightCard: React.FC<SpotlightCardProps> = ({
  children,
  className = '',
  glowColor = 'blue',
  tuning,
  style,
}) => {
  const preset = SPOTLIGHT_COLOR_PRESETS[glowColor];
  const effectiveTuning: SpotlightCardTuning = tuning ?? {
    enabled: true,
    alwaysLit: true,
    preset: glowColor,
    baseHue: preset.baseHue,
    hueSpread: preset.hueSpread,
    saturation: preset.saturation,
    lightness: preset.lightness,
    spotlightSize: 200,
    borderWidth: 2,
    borderSpotOpacity: 1,
    borderLightOpacity: 0.78,
    bgSpotOpacity: 0.18,
    outerOpacity: 0.7,
    fadeOutMs: 220,
  };

  return (
    <div
      style={style}
      className={`relative rounded-[14px] border border-white/[0.10] bg-[#0b0e16]/85 backdrop-blur-[6px] shadow-[0_1rem_2rem_-1rem_black] ${className}`}
    >
      <SpotlightEffectOverlay tuning={effectiveTuning} />
      <div className="relative z-10">{children}</div>
    </div>
  );
};

export default SpotlightCard;
