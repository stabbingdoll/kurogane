"use client";

import React, { memo, useCallback, useEffect, useRef } from 'react';
import { useColorMode } from '../../engine/colorMode';
import {
  getEffectiveGlowTuning,
  type GlowingEffectTuning,
  registerGlowBox,
  unregisterGlowBox,
  useProfile2Effects,
} from '../../engine/profile2EffectsStore';
import { SpotlightEffectOverlay } from './SpotlightCard';

export type { GlowingEffectTuning };

/** Fast cubic-bezier [0.16, 1, 0.3, 1] ease-out curve */
function easeOutExpoish(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return 1 - Math.pow(1 - t, 4);
}

export interface GlowingEffectProps {
  /** Unique box identifier enabling DevTools-style Element Inspector click-to-pick & lock-in */
  targetId?: string;
  /** Human-readable name shown in the Element Inspector & UI Editor dropdown */
  targetLabel?: string;
  /** Preferred tuner tab when clicked via Element Inspector ('glow' or 'flame') */
  targetKind?: 'glow' | 'flame';
  blur?: number;
  inactiveZone?: number;
  proximity?: number;
  spread?: number;
  variant?: 'default' | 'white';
  glow?: boolean;
  className?: string;
  disabled?: boolean;
  movementDuration?: number;
  borderWidth?: number;
  colors?: [string, string, string, string];
  tuning?: GlowingEffectTuning;
}

const GlowingEffect = memo(
  ({
    targetId,
    targetLabel,
    targetKind = 'glow',
    blur = 0,
    inactiveZone = 0.01,
    proximity = 64,
    spread = 40,
    variant = 'default',
    glow = false,
    className = '',
    movementDuration = 1.4,
    borderWidth = 2,
    disabled = false,
    colors,
    tuning: tuningProp,
  }: GlowingEffectProps) => {
    const { resolvedTheme } = useColorMode();
    const { state, runtime } = useProfile2Effects();

    const anchorRef = useRef<HTMLSpanElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const lastPosition = useRef({ x: 0, y: 0 });
    const moveFrameRef = useRef<number>(0);
    const angleAnimFrameRef = useRef<number>(0);

    // Stamp `data-glow-box-id` & `data-glow-box-label` onto the actual host box element
    // so the global capture-phase Element Inspector can hit-test ANY nested box cleanly!
    useEffect(() => {
      if (!targetId) return;
      const label = targetLabel ?? targetId;
      registerGlowBox(targetId, label);

      const host = anchorRef.current?.parentElement;
      if (host) {
        host.dataset.glowBoxId = targetId;
        host.dataset.glowBoxLabel = label;
        host.dataset.glowBoxKind = targetKind;
      }

      return () => {
        unregisterGlowBox(targetId);
        if (host && host.dataset.glowBoxId === targetId) {
          delete host.dataset.glowBoxId;
          delete host.dataset.glowBoxLabel;
          delete host.dataset.glowBoxKind;
        }
      };
    }, [targetId, targetLabel, targetKind]);

    const storeResolved = getEffectiveGlowTuning(state, resolvedTheme, targetId);
    const activeTuning = tuningProp ?? storeResolved.tuning;
    const isSelectedInEditor = Boolean(
      targetId &&
        runtime.editorOpen &&
        runtime.editorTab === 'glow' &&
        (runtime.selectedBoxId === targetId || runtime.selectedBoxIds.includes(targetId))
    );

    const resolvedBlur = activeTuning ? activeTuning.blur : blur;
    const resolvedInactiveZone = activeTuning ? activeTuning.inactiveZone : inactiveZone;
    const resolvedProximity = activeTuning ? activeTuning.proximity : proximity;
    const resolvedSpread = activeTuning ? activeTuning.spread : spread;
    const resolvedVariant = activeTuning ? activeTuning.variant : variant;
    // Keep selected box lit while tuning its custom colors/sliders
    const resolvedGlow = (activeTuning ? activeTuning.glow : glow) || isSelectedInEditor;
    const resolvedDuration = activeTuning ? activeTuning.movementDuration : movementDuration;
    const resolvedBorderWidth = activeTuning ? activeTuning.borderWidth : borderWidth;
    const resolvedDisabled = activeTuning ? !activeTuning.enabled : disabled;
    const [c1, c2, c3, c4] = activeTuning
      ? [activeTuning.color1, activeTuning.color2, activeTuning.color3, activeTuning.color4]
      : (colors ?? ['#dd7bbb', '#d79f1e', '#5a922c', '#4c7894']);

    const handleMove = useCallback(
      (e?: MouseEvent | { x: number; y: number }) => {
        if (!containerRef.current) return;

        if (moveFrameRef.current) {
          cancelAnimationFrame(moveFrameRef.current);
        }

        moveFrameRef.current = requestAnimationFrame(() => {
          const element = containerRef.current;
          if (!element) return;

          const { left, top, width, height } = element.getBoundingClientRect();
          const mouseX = e?.x ?? lastPosition.current.x;
          const mouseY = e?.y ?? lastPosition.current.y;

          if (e) {
            lastPosition.current = { x: mouseX, y: mouseY };
          }

          const center = [left + width * 0.5, top + height * 0.5];
          const distanceFromCenter = Math.hypot(mouseX - center[0], mouseY - center[1]);
          const inactiveRadius = 0.5 * Math.min(width, height) * resolvedInactiveZone;

          if (distanceFromCenter < inactiveRadius) {
            element.style.setProperty('--active', resolvedGlow ? '1' : '0');
            return;
          }

          const isActive =
            mouseX > left - resolvedProximity &&
            mouseX < left + width + resolvedProximity &&
            mouseY > top - resolvedProximity &&
            mouseY < top + height + resolvedProximity;

          element.style.setProperty('--active', isActive || resolvedGlow ? '1' : '0');

          if (!isActive) return;

          const currentAngle = parseFloat(element.style.getPropertyValue('--start')) || 0;
          const targetAngle =
            (180 * Math.atan2(mouseY - center[1], mouseX - center[0])) / Math.PI + 90;

          const angleDiff = ((targetAngle - currentAngle + 180) % 360) - 180;
          const newAngle = currentAngle + angleDiff;

          if (angleAnimFrameRef.current) {
            cancelAnimationFrame(angleAnimFrameRef.current);
          }

          const durationMs = Math.max(40, resolvedDuration * 1000);
          const startTime = performance.now();

          const step = (now: number) => {
            const elapsed = now - startTime;
            const progress = Math.min(1, elapsed / durationMs);
            const eased = easeOutExpoish(progress);
            const value = currentAngle + (newAngle - currentAngle) * eased;
            element.style.setProperty('--start', String(value));
            if (progress < 1) {
              angleAnimFrameRef.current = requestAnimationFrame(step);
            } else {
              angleAnimFrameRef.current = 0;
            }
          };

          angleAnimFrameRef.current = requestAnimationFrame(step);
        });
      },
      [resolvedInactiveZone, resolvedProximity, resolvedDuration, resolvedGlow]
    );

    useEffect(() => {
      if (resolvedDisabled) return;

      const handleScroll = () => handleMove();
      const handlePointerMove = (e: PointerEvent) => handleMove(e);

      window.addEventListener('scroll', handleScroll, { passive: true });
      document.body.addEventListener('pointermove', handlePointerMove, { passive: true });

      return () => {
        if (moveFrameRef.current) cancelAnimationFrame(moveFrameRef.current);
        if (angleAnimFrameRef.current) cancelAnimationFrame(angleAnimFrameRef.current);
        window.removeEventListener('scroll', handleScroll);
        document.body.removeEventListener('pointermove', handlePointerMove);
      };
    }, [handleMove, resolvedDisabled]);

    const whiteStroke =
      resolvedTheme === 'light'
        ? `repeating-conic-gradient(
            from 236.84deg at 50% 50%,
            #0f172a,
            rgba(15,23,42,0.22) calc(25% / var(--repeating-conic-gradient-times))
          )`
        : `repeating-conic-gradient(
            from 236.84deg at 50% 50%,
            #ffffff,
            rgba(255,255,255,0.22) calc(25% / var(--repeating-conic-gradient-times))
          )`;

    const gradientValue =
      resolvedVariant === 'white'
        ? whiteStroke
        : `radial-gradient(circle, ${c1} 10%, ${c1}00 20%),
          radial-gradient(circle at 40% 40%, ${c2} 5%, ${c2}00 15%),
          radial-gradient(circle at 60% 60%, ${c3} 10%, ${c3}00 20%),
          radial-gradient(circle at 40% 60%, ${c4} 10%, ${c4}00 20%),
          repeating-conic-gradient(
            from 236.84deg at 50% 50%,
            ${c1} 0%,
            ${c2} calc(25% / var(--repeating-conic-gradient-times)),
            ${c3} calc(50% / var(--repeating-conic-gradient-times)),
            ${c4} calc(75% / var(--repeating-conic-gradient-times)),
            ${c1} calc(100% / var(--repeating-conic-gradient-times))
          )`;

    return (
      <>
        <span ref={anchorRef} aria-hidden="true" style={{ display: 'none' }} />
        {targetId && <SpotlightEffectOverlay targetId={targetId} />}
        {!resolvedDisabled && (
          <div
            ref={containerRef}
            aria-hidden="true"
            style={
              {
                '--blur': `${resolvedBlur}px`,
                '--spread': resolvedSpread,
                '--start': isSelectedInEditor ? '45' : '0',
                '--active': resolvedGlow ? '1' : '0',
                '--glowingeffect-border-width': `${resolvedBorderWidth}px`,
                '--repeating-conic-gradient-times': '5',
                '--gradient': gradientValue,
                filter: resolvedBlur > 0 ? `blur(${resolvedBlur}px)` : undefined,
              } as React.CSSProperties
            }
            className={`kurogane-glow-wrap pointer-events-none absolute inset-0 z-20 rounded-[inherit] opacity-100 transition-opacity ${className}`}
          >
            <div className="kurogane-glow-ring rounded-[inherit]" />
          </div>
        )}
      </>
    );
  }
);

GlowingEffect.displayName = 'GlowingEffect';

export { GlowingEffect };

export default GlowingEffect;
