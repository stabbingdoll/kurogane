import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useColorMode } from '../../engine/colorMode';
import {
  type FlameTuningParams,
  getEffectiveFlameTuning,
  useProfile2Effects,
} from '../../engine/profile2EffectsStore';
import GlowingEffect from './GlowingEffect';

export type { FlameTuningParams };

function hexToRgbTuple(hex: string, fallback = '255, 170, 129'): string {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return Number.isNaN(r) ? fallback : `${r}, ${g}, ${b}`;
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return Number.isNaN(r) ? fallback : `${r}, ${g}, ${b}`;
  }
  return fallback;
}

export interface FlameButtonProps {
  text?: string;
  showArrow?: boolean;
  height?: number;
  textColor?: string;
  borderColor?: string;
  onClick?: () => void;
  className?: string;
  dataStart?: boolean;
  tuning?: FlameTuningParams;
  /** Unique Element Inspector target ID so this button can be selected & locked independently */
  targetId?: string;
  /** Human-readable Element Inspector label */
  targetLabel?: string;
}

/**
 * Cursor-tracking hover light button:
 * - Dark mode default: Original ayushmxxn warm light on a pure black button
 * - Light mode default: Crisp contrasting ceramic light button
 * - Smooth, guaranteed-zero-leftover CSS fade-out governed by `fadeDurationMs`
 */
export function FlameButton({
  text = 'START MODE 1',
  showArrow = true,
  height = 44,
  textColor,
  borderColor,
  onClick,
  className = '',
  dataStart = false,
  tuning: tuningProp,
  targetId,
  targetLabel,
}: FlameButtonProps) {
  const { resolvedTheme } = useColorMode();
  const { state } = useProfile2Effects();
  const resolvedStoreFlame = getEffectiveFlameTuning(state, resolvedTheme, targetId);
  const tuning = tuningProp ?? resolvedStoreFlame.tuning;
  const isLight = resolvedTheme === 'light';

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [mousePos, setMousePos] = useState<{ x: number; y: number } | null>(null);
  const [boxSize, setBoxSize] = useState({ w: 0, h: 0 });
  const [isHovered, setIsHovered] = useState(false);

  const measure = () => {
    if (wrapperRef.current) {
      const r = wrapperRef.current.getBoundingClientRect();
      setBoxSize({ w: r.width, h: r.height });
    }
  };

  useEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!wrapperRef.current) return;
    const rect = wrapperRef.current.getBoundingClientRect();
    setBoxSize({ w: rect.width, h: rect.height });
    setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  const handleLeave = () => {
    setIsHovered(false);
  };

  const activeX = mousePos?.x ?? boxSize.w / 2;
  const activeY = mousePos?.y ?? boxSize.h / 2;
  const ratioX = boxSize.w ? Math.max(0, Math.min(1, activeX / boxSize.w)) : 0.5;
  const isRight = ratioX >= 0.5;
  const edgeFactor = Math.pow(Math.min(1, Math.abs(ratioX - 0.5) * 2), 1.6);
  const computedEdgeOpacity =
    tuning.enabled && isHovered
      ? Math.min(1, Math.max(0.28, edgeFactor) * tuning.edgeOpacity)
      : 0;
  const computedInnerOpacity = tuning.enabled && isHovered ? tuning.innerOpacity : 0;

  const edgeAnchorPct = isRight ? 88 : 12;
  const coreRgb = hexToRgbTuple(tuning.coreColor, '255, 255, 245');
  const midRgb = hexToRgbTuple(tuning.midColor, '255, 170, 129');
  const outerRgb = hexToRgbTuple(tuning.outerColor, '255, 218, 159');
  const bleedRgb = hexToRgbTuple(tuning.edgeBleedColor, '255, 136, 48');

  const resolvedTextColor = textColor ?? tuning.textColor;
  const idleBorder =
    borderColor ?? (isLight ? 'rgba(15, 23, 42, 0.16)' : 'rgba(255, 255, 255, 0.16)');
  const fadeMs = Math.max(60, tuning.fadeDurationMs);

  return (
    <div
      ref={wrapperRef}
      onPointerMove={handlePointerMove}
      onPointerEnter={(e) => {
        measure();
        const rect = e.currentTarget.getBoundingClientRect();
        setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
        setIsHovered(true);
      }}
      onPointerLeave={handleLeave}
      onPointerCancel={handleLeave}
      onMouseLeave={handleLeave}
      className={`relative inline-block select-none isolate shrink-0 ${className}`}
    >
      {/* Outer Bleeding Edge Glow (Smooth CSS fade-out, ZERO stuck leftover glow!) */}
      {tuning.enabled && (
        <div
          aria-hidden="true"
          className="absolute pointer-events-none z-0"
          style={{
            inset: '-6px',
            borderRadius: 9999,
            background: `radial-gradient(ellipse 46% 88% at ${edgeAnchorPct}% 50%,
              rgba(${outerRgb}, 0.95) 0%,
              rgba(${bleedRgb}, 0.92) 32%,
              rgba(${midRgb}, 0.48) 56%,
              rgba(${bleedRgb}, 0.12) 74%,
              transparent 86%)`,
            filter: `blur(${Math.max(2, tuning.blurPx + 2)}px) saturate(1.35)`,
            opacity: computedEdgeOpacity,
            transition: `opacity ${isHovered ? 120 : fadeMs}ms ease-out`,
          }}
        />
      )}

      <button
        type="button"
        data-start={dataStart ? 'true' : undefined}
        data-testid="flame-button-demo"
        data-keep-dark="true"
        data-keep-white="true"
        onClick={onClick}
        onBlur={handleLeave}
        style={{
          height: `${height}px`,
          border: `1px solid ${tuning.enabled && isHovered ? `rgba(${outerRgb}, 0.52)` : idleBorder}`,
          borderRadius: 9999,
          outline: 'none',
          WebkitTapHighlightColor: 'transparent',
          background: tuning.buttonBg,
          boxShadow: isLight
            ? '0 8px 20px -8px rgba(15, 23, 42, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.16)'
            : 'inset 0 1px 0 rgba(255, 255, 255, 0.12)',
          transition: `border-color ${fadeMs}ms ease-out, transform 150ms ease`,
        }}
        className="flex w-full items-center justify-center relative z-10 overflow-hidden uppercase font-bold text-xs cursor-pointer gap-2 px-7 focus:outline-none focus-visible:outline-none focus:ring-0 focus-visible:ring-0 appearance-none active:scale-[0.97]"
      >
        {/* Inner Dual Cursor-Following Light Cores */}
        {targetId && (
          <GlowingEffect
            targetId={targetId}
            targetLabel={targetLabel ?? text}
            targetKind="flame"
          />
        )}
        {tuning.enabled && (
          <div
            aria-hidden="true"
            className="absolute inset-0 m-0 -z-10"
            style={{
              width: '100%',
              height: '100%',
              pointerEvents: 'none',
              opacity: computedInnerOpacity,
              transition: `opacity ${isHovered ? 110 : fadeMs}ms ease-out`,
            }}
          >
            <div
              className="absolute rounded-full"
              style={{
                width: tuning.coreSize,
                height: tuning.coreSize,
                left: activeX - tuning.coreSize / 2,
                top: activeY - tuning.coreSize / 2,
                background: `radial-gradient(50% 50% at 50% 50%, rgba(${coreRgb}, 0.98) 3.5%, rgba(${midRgb}, 0.96) 26.5%, rgba(${outerRgb}, 0.82) 37.5%, rgba(${midRgb}, 0.5) 49%, rgba(${bleedRgb}, 0) 92.5%)`,
              }}
            />
            <div
              className="absolute rounded-full"
              style={{
                width: tuning.haloWidth,
                height: tuning.haloHeight,
                left: activeX - tuning.haloWidth / 2,
                top: activeY - tuning.haloHeight / 2,
                filter: `blur(${tuning.blurPx}px)`,
                background: `radial-gradient(43.3% 44.23% at 50% 49.51%, rgba(${coreRgb}, 0.85) 29%, rgba(${outerRgb}, 0.65) 48.5%, rgba(${midRgb}, 0.35) 60.71%, rgba(0, 0, 0, 0) 100%)`,
              }}
            />
          </div>
        )}

        <span
          data-keep-white="true"
          style={{
            color: resolvedTextColor,
            textShadow: '0 1px 4px rgba(0,0,0,0.85)',
          }}
          className="text-xs sm:text-sm font-semibold tracking-wider whitespace-nowrap"
        >
          {text}
        </span>
        {showArrow && (
          <ArrowRight
            className="w-3.5 h-3.5 shrink-0"
            style={{
              color: resolvedTextColor,
              filter: 'drop-shadow(0 1px 3px rgba(0,0,0,0.85))',
            }}
            strokeWidth={2.5}
          />
        )}
      </button>
    </div>
  );
}

export interface FlameInteractiveTileProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Enable cursor light effect (disable when resolved/wrong/correct so semantic state shines) */
  flameEnabled?: boolean;
  /** Full 2D (up/down + left/right) tracking for larger square/tall buttons like Mode 2 Kanji tiles */
  track2D?: boolean;
  /** Render as a sleek full-rounded pill matching Start Mode 1 FlameButton */
  pill?: boolean;
  /** Outer wrapper className (e.g., width/height grid fit) */
  wrapperClassName?: string;
  /** Optional Element Inspector ID so lesson choice tiles can be picked & customized directly */
  targetId?: string;
  targetLabel?: string;
  children: React.ReactNode;
}

/**
 * 2D Hover-Light Interactive Option Tile for Mode 1 meaning choices & Mode 2 large Kanji tiles.
 * Automatically synced to the active Light/Dark theme's Hover Light Tuner + guaranteed clean fade-out.
 */
export function FlameInteractiveTile({
  flameEnabled = true,
  track2D = true,
  pill = false,
  wrapperClassName = 'w-full',
  targetId,
  targetLabel,
  className = '',
  disabled,
  style,
  children,
  onClick,
  ...rest
}: FlameInteractiveTileProps) {
  const { resolvedTheme } = useColorMode();
  const { state } = useProfile2Effects();
  const tuning = getEffectiveFlameTuning(state, resolvedTheme, targetId).tuning;
  const isLight = resolvedTheme === 'light';

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [mousePos, setMousePos] = useState<{ x: number; y: number } | null>(null);
  const [boxSize, setBoxSize] = useState({ w: 0, h: 0 });
  const [isHovered, setIsHovered] = useState(false);

  const canFlame = flameEnabled && tuning.enabled && !disabled;

  useEffect(() => {
    if (!canFlame && isHovered) {
      setIsHovered(false);
    }
  }, [canFlame, isHovered]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canFlame || !wrapperRef.current) return;
    const rect = wrapperRef.current.getBoundingClientRect();
    setBoxSize({ w: rect.width, h: rect.height });
    setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  const handleLeave = () => {
    setIsHovered(false);
  };

  const activeX = mousePos?.x ?? boxSize.w / 2;
  const activeY = mousePos?.y ?? boxSize.h / 2;
  const ratioX = boxSize.w ? Math.max(0, Math.min(1, activeX / boxSize.w)) : 0.5;
  const ratioY = boxSize.h ? Math.max(0, Math.min(1, activeY / boxSize.h)) : 0.5;

  const distX = Math.abs(ratioX - 0.5) * 2;
  const distY = track2D ? Math.abs(ratioY - 0.5) * 2 : 0;
  const edgeProximity = Math.pow(Math.min(1, Math.max(distX, distY)), pill ? 1.6 : 1.35);
  const computedEdgeOpacity =
    canFlame && isHovered
      ? Math.min(1, Math.max(pill ? 0.28 : 0.22, edgeProximity) * tuning.edgeOpacity)
      : 0;
  const computedInnerOpacity = canFlame && isHovered ? tuning.innerOpacity : 0;

  const isRight = ratioX >= 0.5;
  const anchorX = pill ? (isRight ? 88 : 12) : Math.round(12 + ratioX * 76);
  const anchorY = pill ? 50 : track2D ? Math.round(12 + ratioY * 76) : 50;

  const coreRgb = hexToRgbTuple(tuning.coreColor, '255, 255, 245');
  const midRgb = hexToRgbTuple(tuning.midColor, '255, 170, 129');
  const outerRgb = hexToRgbTuple(tuning.outerColor, '255, 218, 159');
  const bleedRgb = hexToRgbTuple(tuning.edgeBleedColor, '255, 136, 48');

  const coreSize = tuning.coreSize;
  const haloW = pill ? tuning.haloWidth : track2D ? Math.round(tuning.haloWidth * 0.8) : tuning.haloWidth;
  const haloH = pill ? tuning.haloHeight : track2D ? Math.round(tuning.haloHeight * 1.25) : tuning.haloHeight;
  const fadeMs = Math.max(60, tuning.fadeDurationMs);
  const cornerRadius = pill ? 9999 : 16;
  const idleBorder = isLight ? 'rgba(15, 23, 42, 0.16)' : 'rgba(255, 255, 255, 0.16)';

  return (
    <div
      ref={wrapperRef}
      onPointerMove={handlePointerMove}
      onPointerEnter={(e) => {
        if (!canFlame) return;
        const rect = e.currentTarget.getBoundingClientRect();
        setBoxSize({ w: rect.width, h: rect.height });
        setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
        setIsHovered(true);
      }}
      onPointerLeave={handleLeave}
      onPointerCancel={handleLeave}
      onMouseLeave={handleLeave}
      className={`relative isolate ${wrapperClassName}`}
    >
      {/* Outer Bleeding Edge Glow — matches Start Mode 1 FlameButton boldness & cleanly fades to 0 */}
      {canFlame && (
        <div
          aria-hidden="true"
          className="absolute pointer-events-none z-0"
          style={{
            inset: pill ? '-6px' : '-5px',
            borderRadius: cornerRadius,
            background: `radial-gradient(ellipse ${pill ? '46% 88%' : track2D ? '62% 62%' : '46% 86%'} at ${anchorX}% ${anchorY}%,
              rgba(${outerRgb}, 0.95) 0%,
              rgba(${bleedRgb}, 0.92) 32%,
              rgba(${midRgb}, 0.48) 56%,
              rgba(${bleedRgb}, 0.12) 74%,
              transparent 86%)`,
            filter: `blur(${Math.max(2, tuning.blurPx + 2)}px) saturate(1.35)`,
            opacity: computedEdgeOpacity,
            transition: `opacity ${isHovered ? 110 : fadeMs}ms ease-out`,
          }}
        />
      )}

      <button
        type="button"
        data-pill={pill ? 'true' : undefined}
        data-squircle-choice={!pill ? 'true' : undefined}
        data-keep-dark={canFlame ? 'true' : undefined}
        data-keep-white={canFlame ? 'true' : undefined}
        disabled={disabled}
        onClick={onClick}
        onBlur={handleLeave}
        style={{
          ...style,
          borderRadius: cornerRadius,
          ...(canFlame
            ? {
                background: tuning.buttonBg,
                border: `1px solid ${isHovered ? `rgba(${outerRgb}, 0.52)` : idleBorder}`,
                boxShadow: isLight
                  ? '0 8px 20px -8px rgba(15, 23, 42, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.16)'
                  : 'inset 0 1px 0 rgba(255, 255, 255, 0.12)',
                transition: `border-color ${fadeMs}ms ease-out, transform 150ms ease`,
              }
            : undefined),
        }}
        className={`relative z-10 overflow-hidden active:scale-[0.97] ${className}`}
        {...rest}
      >
        {/* Inner Cursor-Following Light Cores (tracks BOTH X & Y smoothly just like Start Mode 1!) */}
        {targetId && (
          <GlowingEffect
            targetId={targetId}
            targetLabel={targetLabel ?? 'Choice Tile'}
            targetKind="flame"
          />
        )}
        {canFlame && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0"
            style={{
              opacity: computedInnerOpacity,
              transition: `opacity ${isHovered ? 110 : fadeMs}ms ease-out`,
            }}
          >
            <span
              className="absolute rounded-full"
              style={{
                width: coreSize,
                height: coreSize,
                left: activeX - coreSize / 2,
                top: activeY - coreSize / 2,
                background: `radial-gradient(50% 50% at 50% 50%, rgba(${coreRgb}, 0.98) 3.5%, rgba(${midRgb}, 0.96) 26.5%, rgba(${outerRgb}, 0.82) 37.5%, rgba(${midRgb}, 0.5) 49%, rgba(${bleedRgb}, 0) 92.5%)`,
              }}
            />
            <span
              className="absolute rounded-full"
              style={{
                width: haloW,
                height: haloH,
                left: activeX - haloW / 2,
                top: activeY - haloH / 2,
                filter: `blur(${tuning.blurPx}px)`,
                background: `radial-gradient(43.3% 44.23% at 50% 49.51%, rgba(${coreRgb}, 0.85) 29%, rgba(${outerRgb}, 0.65) 48.5%, rgba(${midRgb}, 0.35) 60.71%, rgba(0, 0, 0, 0) 100%)`,
              }}
            />
          </span>
        )}

        {/* Foreground Content */}
        <span
          data-keep-white={canFlame ? 'true' : undefined}
          style={
            canFlame
              ? {
                  color: tuning.textColor,
                  textShadow: '0 1px 4px rgba(0,0,0,0.85)',
                }
              : undefined
          }
          className={`relative z-10 w-full h-full flex ${
            pill
              ? 'items-center justify-center gap-2'
              : track2D
                ? 'flex-col items-center justify-center gap-0.5'
                : 'items-center justify-between gap-2.5'
          }`}
        >
          {children}
        </span>
      </button>
    </div>
  );
}

export interface FlameHoverCardProps {
  targetId: string;
  targetLabel: string;
  className?: string;
  children: React.ReactNode;
}

/**
 * Interactive 2D Mouse-Following Hover-Light Container for Feature Cards (Mode 1, Mode 2.0, Mode 2.5, Mode 3).
 * Connects directly to profile2EffectsStore so BOTH Glow Border AND Hover Light can be tuned
 * and individually locked per card via the Dev UI Editor!
 */
export function FlameHoverCard({
  targetId,
  targetLabel,
  className = '',
  children,
}: FlameHoverCardProps) {
  const { resolvedTheme } = useColorMode();
  const { state } = useProfile2Effects();
  const tuning = getEffectiveFlameTuning(state, resolvedTheme, targetId).tuning;
  const isLight = resolvedTheme === 'light';

  const cardRef = useRef<HTMLDivElement | null>(null);
  const [mousePos, setMousePos] = useState<{ x: number; y: number } | null>(null);
  const [boxSize, setBoxSize] = useState({ w: 0, h: 0 });
  const [isHovered, setIsHovered] = useState(false);

  const canFlame = tuning.enabled;
  const activeX = mousePos?.x ?? boxSize.w / 2;
  const activeY = mousePos?.y ?? boxSize.h / 2;
  const coreRgb = hexToRgbTuple(tuning.coreColor, '255, 255, 245');
  const midRgb = hexToRgbTuple(tuning.midColor, '255, 170, 129');
  const outerRgb = hexToRgbTuple(tuning.outerColor, '255, 218, 159');
  const fadeMs = Math.max(60, tuning.fadeDurationMs);
  const cardLightOpacity =
    canFlame && isHovered
      ? Math.min(0.45, Math.max(0.14, tuning.innerOpacity * (isLight ? 0.28 : 0.34)))
      : 0;

  return (
    <div
      ref={cardRef}
      onPointerEnter={(e) => {
        if (!canFlame) return;
        const rect = e.currentTarget.getBoundingClientRect();
        setBoxSize({ w: rect.width, h: rect.height });
        setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
        setIsHovered(true);
      }}
      onPointerMove={(e) => {
        if (!canFlame || !cardRef.current) return;
        const rect = cardRef.current.getBoundingClientRect();
        setBoxSize({ w: rect.width, h: rect.height });
        setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      }}
      onPointerLeave={() => setIsHovered(false)}
      onPointerCancel={() => setIsHovered(false)}
      className={`relative overflow-visible ${className}`}
    >
      <GlowingEffect targetId={targetId} targetLabel={targetLabel} />

      {/* 2D Cursor-Following Ambient Card Spotlight (clipped cleanly inside rounded card) */}
      {canFlame && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] z-0"
          style={{
            opacity: cardLightOpacity,
            transition: `opacity ${isHovered ? 120 : fadeMs}ms ease-out`,
          }}
        >
          <div
            className="absolute rounded-full"
            style={{
              left: activeX,
              top: activeY,
              width: Math.max(220, tuning.haloWidth * 1.4),
              height: Math.max(220, tuning.haloHeight * 2.1),
              transform: 'translate(-50%, -50%)',
              background: `radial-gradient(circle, rgba(${coreRgb}, 0.55) 0%, rgba(${midRgb}, 0.42) 34%, rgba(${outerRgb}, 0.16) 62%, transparent 78%)`,
              filter: `blur(${Math.max(18, tuning.blurPx * 3)}px)`,
            }}
          />
        </div>
      )}

      <div className="relative z-10 flex flex-col justify-between gap-3.5 h-full">
        {children}
      </div>
    </div>
  );
}

export interface FlameHoverOverlayProps {
  targetId: string;
  disabled?: boolean;
  /** When true (e.g. hint buttons), stays dormant until explicitly enabled/locked in the UI Editor Hover tab. */
  optInOnly?: boolean;
}

/**
 * Drop-in cursor-tracking Hover Light overlay that attaches directly to any parent <button>
 * without breaking `overflow-visible` (e.g. free-floating Lumen icons on hint buttons).
 */
export function FlameHoverOverlay({
  targetId,
  disabled = false,
  optInOnly = false,
}: FlameHoverOverlayProps) {
  const { resolvedTheme } = useColorMode();
  const { state, runtime } = useProfile2Effects();
  const { tuning, isLocked } = getEffectiveFlameTuning(state, resolvedTheme, targetId);
  const anchorRef = useRef<HTMLSpanElement | null>(null);
  const [mousePos, setMousePos] = useState<{ x: number; y: number } | null>(null);
  const [boxSize, setBoxSize] = useState({ w: 0, h: 0 });
  const [isHovered, setIsHovered] = useState(false);

  const canFlame = !disabled && tuning.enabled && (!optInOnly || isLocked);
  const isEditingInHoverTab = Boolean(
    canFlame &&
      runtime.editorOpen &&
      runtime.editorTab === 'flame' &&
      (runtime.selectedBoxId === targetId || runtime.selectedBoxIds.includes(targetId))
  );

  useEffect(() => {
    const host = anchorRef.current?.parentElement;
    if (!host || !canFlame) {
      setIsHovered(false);
      return;
    }
    const syncPos = (e: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      setBoxSize({ w: rect.width, h: rect.height });
      setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    };
    const onEnter = (e: PointerEvent) => {
      syncPos(e);
      setIsHovered(true);
    };
    const onMove = (e: PointerEvent) => {
      syncPos(e);
    };
    const onLeave = () => {
      setIsHovered(false);
    };
    host.addEventListener('pointerenter', onEnter);
    host.addEventListener('pointermove', onMove);
    host.addEventListener('pointerleave', onLeave);
    host.addEventListener('pointercancel', onLeave);
    return () => {
      host.removeEventListener('pointerenter', onEnter);
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerleave', onLeave);
      host.removeEventListener('pointercancel', onLeave);
    };
  }, [canFlame]);

  if (!canFlame) {
    return <span ref={anchorRef} aria-hidden="true" style={{ display: 'none' }} />;
  }

  const lit = isHovered || isEditingInHoverTab;
  const activeX = mousePos?.x ?? (boxSize.w > 0 ? boxSize.w * 0.58 : 96);
  const activeY = mousePos?.y ?? (boxSize.h > 0 ? boxSize.h * 0.5 : 20);
  const ratioX = boxSize.w ? Math.max(0, Math.min(1, activeX / boxSize.w)) : 0.58;
  const edgeFactor = Math.pow(Math.min(1, Math.abs(ratioX - 0.5) * 2), 1.45);
  const computedEdgeOpacity = lit
    ? Math.min(1, Math.max(0.28, edgeFactor) * tuning.edgeOpacity)
    : 0;
  const computedInnerOpacity = lit ? tuning.innerOpacity : 0;
  const anchorX = Math.round(14 + ratioX * 72);

  const coreRgb = hexToRgbTuple(tuning.coreColor, '255, 255, 245');
  const midRgb = hexToRgbTuple(tuning.midColor, '255, 170, 129');
  const outerRgb = hexToRgbTuple(tuning.outerColor, '255, 218, 159');
  const bleedRgb = hexToRgbTuple(tuning.edgeBleedColor, '255, 136, 48');
  const fadeMs = Math.max(60, tuning.fadeDurationMs);

  return (
    <>
      <span ref={anchorRef} aria-hidden="true" style={{ display: 'none' }} />
      {/* Outer bleeding halo */}
      <span
        aria-hidden="true"
        data-testid={`flame-hover-overlay-${targetId}`}
        className="pointer-events-none absolute rounded-[inherit] -z-10"
        style={{
          inset: '-5px',
          background: `radial-gradient(ellipse 52% 86% at ${anchorX}% 50%,
            rgba(${outerRgb}, 0.92) 0%,
            rgba(${bleedRgb}, 0.85) 34%,
            rgba(${midRgb}, 0.44) 58%,
            rgba(${bleedRgb}, 0.1) 76%,
            transparent 88%)`,
          filter: `blur(${Math.max(2, tuning.blurPx + 2)}px) saturate(1.3)`,
          opacity: computedEdgeOpacity,
          transition: `opacity ${lit ? 110 : fadeMs}ms ease-out`,
        }}
      />
      {/* Inner cursor-tracking cores clipped cleanly inside button radius */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden z-0"
        style={{
          opacity: computedInnerOpacity,
          transition: `opacity ${lit ? 110 : fadeMs}ms ease-out`,
        }}
      >
        <span
          className="absolute rounded-full"
          style={{
            width: tuning.coreSize,
            height: tuning.coreSize,
            left: activeX - tuning.coreSize / 2,
            top: activeY - tuning.coreSize / 2,
            background: `radial-gradient(50% 50% at 50% 50%, rgba(${coreRgb}, 0.95) 3.5%, rgba(${midRgb}, 0.9) 26.5%, rgba(${outerRgb}, 0.78) 37.5%, rgba(${midRgb}, 0.45) 49%, rgba(${bleedRgb}, 0) 92.5%)`,
          }}
        />
        <span
          className="absolute rounded-full"
          style={{
            width: tuning.haloWidth,
            height: tuning.haloHeight,
            left: activeX - tuning.haloWidth / 2,
            top: activeY - tuning.haloHeight / 2,
            filter: `blur(${tuning.blurPx}px)`,
            background: `radial-gradient(43.3% 44.23% at 50% 49.51%, rgba(${coreRgb}, 0.82) 29%, rgba(${outerRgb}, 0.62) 48.5%, rgba(${midRgb}, 0.32) 60.71%, rgba(0, 0, 0, 0) 100%)`,
          }}
        />
      </span>
    </>
  );
}
