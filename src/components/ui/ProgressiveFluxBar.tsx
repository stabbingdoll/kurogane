import * as React from 'react';
import './livingUiPrimitives.css';

export interface ProgressiveFluxPhase {
  /** Progress threshold (0 to 100) at or past which `label` is displayed. */
  at: number;
  /** Phase label text (no em-dashes). */
  label: string;
}

export interface ProgressiveFluxBarProps {
  /** Controlled progress from 0 to 100 (e.g. Sentence Forge Drill X/5). */
  progress?: number;
  /** Alias for `progress` (0 to 100). */
  value?: number;
  /** Enables continuous luminous flux sweep (e.g. AI.RI Smart Grading evaluation). */
  indeterminate?: boolean;
  /** Optional phase labels shown across progress thresholds or cycled during indeterminate mode. */
  phases?: ProgressiveFluxPhase[];
  /** Explicit label override shown above the bar. */
  label?: string;
  /** Compact right-aligned metadata readout (e.g. "3/5" or "AI.RI"). */
  sublabel?: string;
  /** Show the phase/status label row above the bar. Default true. */
  showLabel?: boolean;
  /** Append numeric percentage readout when in controlled mode and no sublabel is set. */
  showPercent?: boolean;
  /** Bar thickness preset. Default "md". */
  size?: 'xs' | 'sm' | 'md' | 'lg';
  /** Luminous gradient palette. Default "flux" (cyan-to-violet). */
  tone?: 'flux' | 'emerald' | 'amber' | 'violet';
  /** Optional custom CSS background gradient override for the fill. */
  gradient?: string;
  /** Seconds per cycle when running uncontrolled or cycling indeterminate phases. Default 6. */
  duration?: number;
  /** Restart automatically when uncontrolled sweep reaches 100. Default true. */
  loop?: boolean;
  /** Fires once when progress reaches 100. */
  onComplete?: () => void;
  ariaLabel?: string;
  className?: string;
  barClassName?: string;
  labelClassName?: string;
  'data-testid'?: string;
}

const DEFAULT_PHASES: ProgressiveFluxPhase[] = [
  { at: 0, label: 'AI.RI is reading your phrasing' },
  { at: 28, label: 'Checking particles and word order' },
  { at: 62, label: 'Evaluating naturalness and tone' },
  { at: 88, label: 'Preparing tailored feedback' },
];

function pickPhaseLabel(pct: number, sortedPhases: ProgressiveFluxPhase[]): string {
  let active = sortedPhases[0]?.label ?? '';
  for (const phase of sortedPhases) {
    if (pct >= phase.at) active = phase.label;
  }
  return active;
}

export function ProgressiveFluxBar({
  progress,
  value,
  indeterminate = false,
  phases = DEFAULT_PHASES,
  label,
  sublabel,
  showLabel = true,
  showPercent = false,
  size = 'md',
  tone = 'flux',
  gradient,
  duration = 6,
  loop = true,
  onComplete,
  ariaLabel = 'Progress',
  className,
  barClassName,
  labelClassName,
  'data-testid': dataTestId,
}: ProgressiveFluxBarProps) {
  const controlledNum = typeof progress === 'number' ? progress : value;
  const isControlled = typeof controlledNum === 'number' && !indeterminate;

  const [internalPct, setInternalPct] = React.useState(0);
  const [indetPhaseIdx, setIndetPhaseIdx] = React.useState(0);

  const onCompleteRef = React.useRef(onComplete);
  React.useEffect(() => {
    onCompleteRef.current = onComplete;
  });
  const completedRef = React.useRef(false);

  const sortedPhases = React.useMemo(
    () => [...phases].sort((a, b) => a.at - b.at),
    [phases]
  );

  // Cycle phases calmly during indeterminate mode (e.g. AI.RI Smart Grading)
  React.useEffect(() => {
    if (!indeterminate || label || sortedPhases.length <= 1) return;
    setIndetPhaseIdx(0);
    const stepMs = Math.max(950, Math.round((duration * 1000) / sortedPhases.length));
    const timer = window.setInterval(() => {
      setIndetPhaseIdx((idx) => (idx + 1) % sortedPhases.length);
    }, stepMs);
    return () => window.clearInterval(timer);
  }, [indeterminate, label, duration, sortedPhases.length]);

  // Self-running sweep when neither controlled nor indeterminate
  React.useEffect(() => {
    if (isControlled || indeterminate) return;
    let raf = 0;
    let timer = 0;
    let start: number | null = null;
    const totalMs = Math.max(600, duration * 1000);

    const tick = (ts: number) => {
      if (start === null) start = ts;
      const pct = Math.min(100, ((ts - start) / totalMs) * 100);
      setInternalPct(pct);
      if (pct >= 100) {
        if (!completedRef.current) {
          completedRef.current = true;
          onCompleteRef.current?.();
        }
        if (loop) {
          start = null;
          completedRef.current = false;
          timer = window.setTimeout(() => {
            setInternalPct(0);
            raf = requestAnimationFrame(tick);
          }, 650);
        }
        return;
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [isControlled, indeterminate, duration, loop]);

  const raw = isControlled ? controlledNum : internalPct;
  const current = Number.isFinite(raw) ? Math.min(100, Math.max(0, raw)) : 0;
  const rounded = Math.round(current);

  React.useEffect(() => {
    if (!isControlled) return;
    if (current >= 100 && !completedRef.current) {
      completedRef.current = true;
      onCompleteRef.current?.();
    } else if (current < 100) {
      completedRef.current = false;
    }
  }, [isControlled, current]);

  const activeLabel =
    label ??
    (indeterminate
      ? sortedPhases[indetPhaseIdx]?.label ?? ''
      : pickPhaseLabel(current, sortedPhases));

  const rightText =
    sublabel ?? (showPercent && !indeterminate ? `${rounded}%` : undefined);

  return (
    <div
      className={`lui-scope lui-flux-root${className ? ` ${className}` : ''}`}
      data-size={size}
      data-tone={tone}
      data-testid={dataTestId}
    >
      {showLabel && (activeLabel || rightText) ? (
        <div className="lui-flux-header">
          <div className="lui-flux-label-slot">
            {activeLabel ? (
              <span
                key={activeLabel}
                className={`lui-flux-label${labelClassName ? ` ${labelClassName}` : ''}`}
              >
                {activeLabel}
              </span>
            ) : null}
          </div>
          {rightText ? <span className="lui-flux-sublabel">{rightText}</span> : null}
        </div>
      ) : null}

      <div
        className={`lui-flux-track${barClassName ? ` ${barClassName}` : ''}`}
        role="progressbar"
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={indeterminate ? undefined : rounded}
        aria-valuetext={
          indeterminate
            ? activeLabel || 'Evaluating'
            : activeLabel
              ? `${rounded}%: ${activeLabel}`
              : `${rounded}%`
        }
      >
        <div
          className={`lui-flux-fill${
            indeterminate ? ' lui-flux-fill--indeterminate' : ''
          }`}
          style={{
            width: indeterminate ? undefined : `${current}%`,
            background: gradient,
          }}
        >
          <span className="lui-flux-shimmer" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}

export default ProgressiveFluxBar;
