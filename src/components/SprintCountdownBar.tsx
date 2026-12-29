import React, { useEffect, useRef } from 'react';

interface SprintCountdownBarProps {
  /** Total duration in seconds for the active card */
  durationSec: number;
  /** Unique key per card so changing cards cleanly resets the countdown */
  cardKey: string;
  /** When true, freezes the bar visually without firing timeout */
  paused?: boolean;
  /** Fired exactly once when time hits 0 */
  onTimeout: () => void;
  /** Called synchronously when the parent wants to read elapsed ms on answer */
  elapsedRef: React.MutableRefObject<number>;
}

/**
 * Zero-rerender RAF countdown bar.
 * Mutates only direct DOM transform + textContent so the parent Sprint tree executes
 * ZERO timer-driven React re-renders per frame!
 */
export const SprintCountdownBar: React.FC<SprintCountdownBarProps> = React.memo(
  ({ durationSec, cardKey, paused = false, onTimeout, elapsedRef }) => {
    const currentCard = useRef<string | null>(null);
    const fillRef = useRef<HTMLDivElement | null>(null);
    const labelRef = useRef<HTMLSpanElement | null>(null);
    const onTimeoutRef = useRef(onTimeout);
    onTimeoutRef.current = onTimeout;

    useEffect(() => {
      const totalMs = Math.max(1000, durationSec * 1000);
      if (currentCard.current !== cardKey) {
        currentCard.current = cardKey;
        elapsedRef.current = 0;
      }
      const startMs = performance.now() - elapsedRef.current;
      let fired = false;
      let rafId = 0;

      const updateDom = (leftMs: number) => {
        const ratio = Math.max(0, Math.min(1, leftMs / totalMs));
        if (fillRef.current) {
          fillRef.current.style.transform = `scaleX(${ratio.toFixed(4)})`;
          fillRef.current.style.backgroundColor =
            ratio < 0.25 ? '#fb7185' : ratio < 0.5 ? '#f59e0b' : '#38bdf8';
        }
        if (labelRef.current) {
          labelRef.current.textContent = `${(leftMs / 1000).toFixed(1)}s`;
          labelRef.current.style.color =
            ratio < 0.25 ? '#fda4af' : ratio < 0.5 ? '#fde68a' : '#7dd3fc';
        }
      };

      if (paused) return;

      updateDom(totalMs - elapsedRef.current);
      const tick = (now: number) => {
        const elapsed = Math.max(elapsedRef.current, now - startMs);
        elapsedRef.current = elapsed;
        const left = Math.max(0, totalMs - elapsed);
        updateDom(left);
        if (left <= 0) {
          if (!fired) {
            fired = true;
            onTimeoutRef.current();
          }
          return;
        }
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(rafId);
    }, [durationSec, cardKey, paused, elapsedRef]);

    return (
      <div className="flex items-center gap-3 w-full">
        <div className="flex-1 h-2 rounded-full bg-white/[0.06] overflow-hidden">
          <div
            ref={fillRef}
            className="h-full origin-left bg-[#38bdf8]"
            style={{ transform: 'scaleX(1)', willChange: 'transform' }}
          />
        </div>
        <span
          ref={labelRef}
          className="text-xs font-mono font-semibold tabular-nums text-[#7dd3fc] w-11 text-right shrink-0"
        >
          {durationSec.toFixed(1)}s
        </span>
      </div>
    );
  }
);
SprintCountdownBar.displayName = 'SprintCountdownBar';
