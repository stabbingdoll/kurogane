import * as React from 'react';
import './livingUiPrimitives.css';

export interface FluxVolumeSliderProps {
  label: string;
  sublabel?: string;
  /** Value from min to max. */
  value: number;
  min?: number;
  max?: number;
  step?: number;
  /** Optional unity marker position (e.g. 100 for 100% volume). Omit to hide tick. */
  unityMark?: number;
  /** Optional custom value formatter for the glowing pill readout. Defaults to `${Math.round(val)}%`. */
  formatValue?: (val: number) => string;
  /** Show the "BOOST" badge when value > unityMark (for audio gain). Default true when unityMark === 100. */
  showBoostBadge?: boolean;
  /** Show min / unity / max scale row below bar. Default true. */
  showScale?: boolean;
  /** Optional bar height (`xs` = 12px, `sm` = 15px, `md` = 20px). Default `md`. */
  size?: 'xs' | 'sm' | 'md';
  /** Optional readout element data-testid. */
  readoutTestId?: string;
  /** Optional custom gradient end colors matching loading_bar.txt --flux-from / --flux-to */
  fluxFrom?: string;
  fluxTo?: string;
  muted?: boolean;
  onChange: (next: number) => void;
  onDoubleClickReset?: () => void;
  'data-testid'?: string;
}

/**
 * Draggable Progressive Flux Loading Bar Slider (adapted from 21st.dev loading_bar.txt).
 * Features the signature vivid blue -> cyan glow gradient, white top-edge highlight,
 * continuous animated screen-blend sheen glide, smooth pointer scrubbing, and
 * full keyboard accessibility (0% to 200% volume range).
 */
function stepDecimals(step: number): number {
  const s = String(step);
  const idx = s.indexOf('.');
  return idx === -1 ? 0 : s.length - idx - 1;
}

export function FluxVolumeSlider({
  label,
  sublabel,
  value,
  min = 0,
  max = 200,
  step = 1,
  unityMark,
  formatValue,
  showBoostBadge = false,
  showScale = true,
  size = 'md',
  readoutTestId,
  fluxFrom,
  fluxTo,
  muted = false,
  onChange,
  onDoubleClickReset,
  'data-testid': testId,
}: FluxVolumeSliderProps) {
  const trackRef = React.useRef<HTMLDivElement | null>(null);
  const draggingRef = React.useRef(false);
  const [dragging, setDragging] = React.useState(false);

  const decimals = React.useMemo(() => stepDecimals(step), [step]);
  const safeVal = Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : min;
  const pct = max > min ? ((safeVal - min) / (max - min)) * 100 : 0;
  const unityPct =
    unityMark !== undefined && max > min && unityMark > min && unityMark < max
      ? ((unityMark - min) / (max - min)) * 100
      : null;

  const updateFromClientX = React.useCallback(
    (clientX: number) => {
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const raw = min + ratio * (max - min);
      const snapped = min + Math.round((raw - min) / step) * step;
      const fixed = Number(snapped.toFixed(Math.max(0, decimals)));
      const clamped = Math.max(min, Math.min(max, fixed));
      onChange(clamped);
    },
    [decimals, max, min, onChange, step]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClientX(e.clientX);
    e.preventDefault();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const mult = e.shiftKey ? 5 : 1;
    const delta = step * mult;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      onChange(Math.min(max, Number((safeVal + delta).toFixed(decimals))));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      onChange(Math.max(min, Number((safeVal - delta).toFixed(decimals))));
    } else if (e.key === 'Home') {
      e.preventDefault();
      onChange(min);
    } else if (e.key === 'End') {
      e.preventDefault();
      onChange(max);
    }
  };

  const styleVars: React.CSSProperties = {
    ...(fluxFrom ? { ['--flux-from' as string]: fluxFrom } : undefined),
    ...(fluxTo ? { ['--flux-to' as string]: fluxTo } : undefined),
  };

  const displayStr = formatValue ? formatValue(safeVal) : `${Math.round(safeVal)}%`;
  const isBoosted = showBoostBadge && unityMark !== undefined && safeVal > unityMark && !muted;
  const resetTarget = unityMark ?? safeVal;

  return (
    <div className="lui-fvs-root" data-size={size} style={styleVars}>
      <div className="lui-fvs-head">
        <span className="lui-fvs-label-wrap">
          <strong className="lui-fvs-label">{label}</strong>
          {sublabel && <span className="lui-fvs-sub">{sublabel}</span>}
        </span>
        <button
          type="button"
          className="lui-fvs-readout"
          data-testid={readoutTestId}
          data-boost={isBoosted ? 'true' : undefined}
          data-muted={muted || safeVal === 0 ? 'true' : undefined}
          title={onDoubleClickReset ? 'Click to reset' : undefined}
          onClick={() => {
            if (onDoubleClickReset) onDoubleClickReset();
            else if (unityMark !== undefined) onChange(resetTarget);
          }}
        >
          {muted ? 'MUTED' : displayStr}
          {isBoosted && <span className="lui-fvs-boost-tag">BOOST</span>}
        </button>
      </div>

      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={safeVal}
        aria-valuetext={displayStr}
        data-testid={testId}
        data-dragging={dragging ? 'true' : undefined}
        data-muted={muted ? 'true' : undefined}
        className="lui-fvs-track"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={() => {
          if (onDoubleClickReset) onDoubleClickReset();
          else if (unityMark !== undefined) onChange(unityMark);
        }}
        onKeyDown={handleKeyDown}
      >
        {unityPct !== null && (
          <span
            aria-hidden="true"
            className="lui-fvs-unity-tick"
            style={{ left: `${unityPct}%` }}
          />
        )}

        <div
          className="lui-fvs-fill"
          style={{ width: `${muted ? 0 : pct}%` }}
        >
          <span aria-hidden="true" className="lui-fvs-sheen" />
          <span aria-hidden="true" className="lui-fvs-knob" />
        </div>
      </div>

      {showScale && (
        <div className="lui-fvs-scale" aria-hidden="true">
          <span>{formatValue ? formatValue(min) : `${min}%`}</span>
          {unityMark !== undefined && unityMark > min && unityMark < max && (
            <span>{formatValue ? formatValue(unityMark) : `${unityMark}%`}</span>
          )}
          <span>{formatValue ? formatValue(max) : `${max}%`}</span>
        </div>
      )}
    </div>
  );
}

export default FluxVolumeSlider;
