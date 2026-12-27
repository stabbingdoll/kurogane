import * as React from 'react';
import './livingUiPrimitives.css';

export type SpotlightGlowColor =
  | 'blue'
  | 'purple'
  | 'green'
  | 'red'
  | 'orange'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'silver'
  | 'accent';

export interface SpotlightGlowCardProps
  extends Omit<React.HTMLAttributes<HTMLElement>, 'color'> {
  children: React.ReactNode;
  glowColor?: SpotlightGlowColor;
  intensity?: 'subtle' | 'medium' | 'vivid';
  padding?: 'none' | 'sm' | 'md' | 'lg';
  radius?: number | string;
  /** Optional explicit id for the Living UI Editor Element Inspector. */
  spotlightId?: string;
  /** Optional human-readable label shown in the Element Inspector tooltip. */
  spotlightLabel?: string;
  /** Enables pointer-tracking glow. Default true. */
  interactive?: boolean;
  /** Semantic wrapper tag. Default "div". */
  as?: 'div' | 'section' | 'article';
  className?: string;
  bodyClassName?: string;
  style?: React.CSSProperties;
}

// Single shared passive pointer tracker across all mounted SpotlightGlowCard instances
type TrackerEntry = { el: HTMLElement };
const trackedCards = new Set<TrackerEntry>();
let listenerAttached = false;
let pointerRaf = 0;
let lastPointerX = -9999;
let lastPointerY = -9999;
let pointerActive = false;

function flushSpotlightCoords() {
  pointerRaf = 0;
  const vw = typeof window !== 'undefined' && window.innerWidth > 0 ? window.innerWidth : 1;
  const vh = typeof window !== 'undefined' && window.innerHeight > 0 ? window.innerHeight : 1;
  const xp = Math.max(0, Math.min(1, lastPointerX / vw));
  const yp = Math.max(0, Math.min(1, lastPointerY / vh));

  trackedCards.forEach(({ el }) => {
    if (!pointerActive) {
      el.style.setProperty('--lui-sa', '0');
      return;
    }
    const r = el.getBoundingClientRect();
    const x = lastPointerX - r.left;
    const y = lastPointerY - r.top;
    // Proximity falloff so neighboring cards softly respond as pointer approaches
    const dx = Math.max(0, Math.max(-x, x - r.width));
    const dy = Math.max(0, Math.max(-y, y - r.height));
    const dist = Math.hypot(dx, dy);
    const proximity = Math.max(0, 1 - dist / 240);
    if (proximity <= 0.005) {
      el.style.setProperty('--lui-sa', '0');
      return;
    }
    el.style.setProperty('--lui-sx', `${x.toFixed(1)}px`);
    el.style.setProperty('--lui-sy', `${y.toFixed(1)}px`);
    el.style.setProperty('--lui-xp', xp.toFixed(3));
    el.style.setProperty('--lui-yp', yp.toFixed(3));
    el.style.setProperty('--lui-sa', proximity.toFixed(3));
  });
}

function handleGlobalPointerMove(e: PointerEvent) {
  if (e.pointerType === 'touch') return;
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
  pointerActive = true;
  if (!pointerRaf) pointerRaf = requestAnimationFrame(flushSpotlightCoords);
}

function handleGlobalPointerLeave() {
  pointerActive = false;
  if (!pointerRaf) pointerRaf = requestAnimationFrame(flushSpotlightCoords);
}

function registerSpotlightCard(entry: TrackerEntry) {
  trackedCards.add(entry);
  if (!listenerAttached && typeof window !== 'undefined') {
    listenerAttached = true;
    window.addEventListener('pointermove', handleGlobalPointerMove, { passive: true });
    document.addEventListener('pointerleave', handleGlobalPointerLeave);
  }
}

function unregisterSpotlightCard(entry: TrackerEntry) {
  trackedCards.delete(entry);
  if (trackedCards.size === 0 && listenerAttached && typeof window !== 'undefined') {
    listenerAttached = false;
    window.removeEventListener('pointermove', handleGlobalPointerMove);
    document.removeEventListener('pointerleave', handleGlobalPointerLeave);
    if (pointerRaf) {
      cancelAnimationFrame(pointerRaf);
      pointerRaf = 0;
    }
  }
}

function deriveSpotlightLabel(
  explicitLabel?: string,
  ariaLabel?: string,
  testId?: string
): string {
  if (explicitLabel && explicitLabel.trim()) return explicitLabel.trim();
  if (ariaLabel && ariaLabel.trim()) return ariaLabel.trim();
  if (testId && testId.trim()) {
    return testId
      .replace(/^(living|sg|grammar|immersion|journal)-/i, '')
      .replace(/[-_]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return 'Spotlight Card';
}

let autoSeq = 0;

export function SpotlightGlowCard({
  children,
  glowColor = 'accent',
  intensity = 'subtle',
  padding = 'md',
  radius,
  spotlightId,
  spotlightLabel,
  interactive = true,
  as = 'div',
  className,
  bodyClassName,
  style,
  ...rest
}: SpotlightGlowCardProps) {
  const cardRef = React.useRef<HTMLElement | null>(null);
  const testId = (rest as Record<string, unknown>)['data-testid'];
  const fallbackIdRef = React.useRef<string>('');
  if (!fallbackIdRef.current) {
    if (spotlightId) {
      fallbackIdRef.current = spotlightId;
    } else if (typeof testId === 'string' && testId.trim()) {
      fallbackIdRef.current = `spot-${testId.trim()}`;
    } else {
      autoSeq += 1;
      fallbackIdRef.current = `spot-card-${autoSeq}`;
    }
  }
  const resolvedId = spotlightId || fallbackIdRef.current;
  const resolvedLabel = deriveSpotlightLabel(
    spotlightLabel,
    rest['aria-label'],
    typeof testId === 'string' ? testId : undefined
  );

  React.useEffect(() => {
    if (!interactive) return;
    const el = cardRef.current;
    if (!el) return;
    const reduce =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;

    const entry: TrackerEntry = { el };
    registerSpotlightCard(entry);
    return () => {
      unregisterSpotlightCard(entry);
      el.style.setProperty('--lui-sa', '0');
    };
  }, [interactive]);

  const radiusVal =
    radius === undefined
      ? undefined
      : typeof radius === 'number'
        ? `${radius}px`
        : radius;
  const mergedStyle: React.CSSProperties = {
    ...(radiusVal ? { ['--lui-spot-radius' as string]: radiusVal } : undefined),
    ...style,
  };

  const Tag = as as React.ElementType;

  return (
    <Tag
      ref={cardRef}
      className={`lui-scope lui-spot-card${className ? ` ${className}` : ''}`}
      data-glow-color={glowColor}
      data-intensity={intensity}
      data-pad={padding}
      data-spotlight-box-id={resolvedId}
      data-spotlight-box-label={resolvedLabel}
      style={mergedStyle}
      {...rest}
    >
      <div className="lui-spot-layers" aria-hidden="true">
        <div className="lui-spot-outer" />
        <div className="lui-spot-surface" />
        <div className="lui-spot-border" />
        <div className="lui-spot-border-light" />
      </div>
      <div className={`lui-spot-body${bodyClassName ? ` ${bodyClassName}` : ''}`}>
        {children}
      </div>
    </Tag>
  );
}

export default SpotlightGlowCard;
