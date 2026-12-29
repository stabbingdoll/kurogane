import * as React from 'react';
import {
  KUMI_CATEGORY_META,
  KUMI_CATEGORY_ORDER,
  type KumiCategory,
} from '../../engine/kumiClassifier';
import './livingUiPrimitives.css';

/* ============================================================================
   Shared lightweight hooks (zero external animation dependencies)
   ============================================================================ */

function useMounted(): boolean {
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return mounted;
}

/* ============================================================================
   1. SegmentedPillTabs
   ============================================================================ */

export interface SegmentedPillTabItem<T extends string = string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
  disabled?: boolean;
  testId?: string;
}

export interface SegmentedPillTabsProps<T extends string = string> {
  items: ReadonlyArray<SegmentedPillTabItem<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  size?: 'sm' | 'md';
  variant?: 'glass' | 'ink' | 'subtle';
  fullWidth?: boolean;
  className?: string;
  'data-testid'?: string;
}

export function SegmentedPillTabs<T extends string = string>({
  items,
  value,
  onChange,
  ariaLabel = 'Section navigation',
  size = 'md',
  variant = 'glass',
  fullWidth = false,
  className,
  'data-testid': dataTestId,
}: SegmentedPillTabsProps<T>) {
  const trackRef = React.useRef<HTMLDivElement | null>(null);
  const btnRefs = React.useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = React.useState<{
    left: number;
    width: number;
    ready: boolean;
  }>({ left: 0, width: 0, ready: false });

  const measure = React.useCallback(() => {
    const btn = btnRefs.current[value];
    if (!btn) {
      setIndicator((prev) => ({ ...prev, ready: false }));
      return;
    }
    setIndicator({
      left: btn.offsetLeft,
      width: btn.offsetWidth,
      ready: btn.offsetWidth > 0,
    });
  }, [value]);

  React.useLayoutEffect(() => {
    measure();
  }, [measure, items]);

  React.useEffect(() => {
    const track = trackRef.current;
    if (!track || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(track);
    return () => ro.disconnect();
  }, [measure]);

  const activeIdx = Math.max(
    0,
    items.findIndex((it) => it.id === value)
  );

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (
      e.key !== 'ArrowRight' &&
      e.key !== 'ArrowLeft' &&
      e.key !== 'Home' &&
      e.key !== 'End'
    ) {
      return;
    }
    const enabled = items.filter((it) => !it.disabled);
    if (enabled.length === 0) return;
    e.preventDefault();
    const curEnabledIdx = Math.max(
      0,
      enabled.findIndex((it) => it.id === value)
    );
    let nextIdx = curEnabledIdx;
    if (e.key === 'ArrowRight') nextIdx = (curEnabledIdx + 1) % enabled.length;
    else if (e.key === 'ArrowLeft')
      nextIdx = (curEnabledIdx - 1 + enabled.length) % enabled.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = enabled.length - 1;
    const nextItem = enabled[nextIdx];
    if (!nextItem) return;
    onChange(nextItem.id);
    btnRefs.current[nextItem.id]?.focus();
  };

  return (
    <div
      className={`lui-scope lui-pill-tabs${className ? ` ${className}` : ''}`}
      data-size={size}
      data-variant={variant}
      data-full={fullWidth ? 'true' : undefined}
      data-testid={dataTestId}
    >
      <div
        ref={trackRef}
        className="lui-pill-track"
        role="tablist"
        aria-label={ariaLabel}
        onKeyDown={onKeyDown}
      >
        <span
          aria-hidden="true"
          className="lui-pill-indicator"
          style={{
            transform: `translateX(${indicator.left}px)`,
            width: `${indicator.width}px`,
            opacity: indicator.ready ? 1 : 0,
          }}
        />
        {items.map((item, idx) => {
          const isSelected = item.id === value;
          return (
            <button
              key={item.id}
              ref={(el) => {
                btnRefs.current[item.id] = el;
              }}
              type="button"
              role="tab"
              aria-selected={isSelected}
              tabIndex={isSelected || idx === activeIdx ? 0 : -1}
              disabled={item.disabled}
              data-testid={item.testId}
              className="lui-pill-btn"
              onClick={() => onChange(item.id)}
            >
              {item.icon ? <span aria-hidden="true">{item.icon}</span> : null}
              <span>{item.label}</span>
              {item.badge !== undefined && item.badge !== null ? (
                <span className="lui-pill-badge">{item.badge}</span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ============================================================================
   2. OdometerCounter
   ============================================================================ */

export interface OdometerCounterProps {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  locale?: string;
  className?: string;
  ariaLabel?: string;
}

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function OdometerCounter({
  value,
  decimals = 0,
  prefix = '',
  suffix = '',
  locale = 'en-US',
  className,
  ariaLabel,
}: OdometerCounterProps) {
  const safeValue = Number.isFinite(value) ? value : 0;
  const formatted = React.useMemo(
    () =>
      safeValue.toLocaleString(locale, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }),
    [safeValue, locale, decimals]
  );

  const chars = [...formatted];

  return (
    <span
      className={`lui-scope lui-odo${className ? ` ${className}` : ''}`}
      aria-label={ariaLabel ?? `${prefix}${formatted}${suffix}`}
    >
      <span className="lui-sr-only">
        {prefix}
        {formatted}
        {suffix}
      </span>
      <span aria-hidden="true" className="lui-odo">
        {prefix ? <span className="lui-odo-sep">{prefix}</span> : null}
        {chars.map((ch, i) =>
          /\d/.test(ch) ? (
            <span key={`d-${chars.length - i}`} className="lui-odo-col">
              <span
                className="lui-odo-strip"
                style={{ transform: `translateY(-${Number(ch) * 1.15}em)` }}
              >
                {DIGITS.map((d) => (
                  <span key={d} className="lui-odo-digit">
                    {d}
                  </span>
                ))}
              </span>
            </span>
          ) : (
            <span key={`s-${chars.length - i}-${ch}`} className="lui-odo-sep">
              {ch}
            </span>
          )
        )}
        {suffix ? <span className="lui-odo-sep">{suffix}</span> : null}
      </span>
    </span>
  );
}

/* ============================================================================
   3. DailyCadenceStrip (30-Day Interactive Study Cadence)
   ============================================================================ */

export interface DailyCadencePoint {
  dateLabel: string;
  count: number;
  minutes?: number;
  accuracy?: number;
}

export interface DailyCadenceStripProps {
  days: ReadonlyArray<DailyCadencePoint>;
  title?: string;
  subtitle?: string;
  kicker?: string;
  headlineValue?: number;
  headlineSuffix?: string;
  deltaText?: string;
  unitLabel?: string;
  accentColor?: string;
  mutedColor?: string;
  className?: string;
  'data-testid'?: string;
}

export function DailyCadenceStrip({
  days,
  title = '30-Day Study Cadence',
  subtitle = 'Daily Japanese recall sessions and forged sentences',
  kicker = 'CADENCE',
  headlineValue,
  headlineSuffix = ' reps',
  deltaText,
  unitLabel = 'reps',
  accentColor = 'var(--lj-accent, #7dd3fc)',
  mutedColor = 'rgba(255, 255, 255, 0.14)',
  className,
  'data-testid': dataTestId,
}: DailyCadenceStripProps) {
  const mounted = useMounted();
  const [hoverIdx, setHoverIdx] = React.useState<number | null>(null);

  const safeDays = days.length > 0 ? days : [{ dateLabel: 'Today', count: 0 }];
  const maxCount = Math.max(...safeDays.map((d) => Math.max(0, d.count)), 1);
  const totalReps = safeDays.reduce((sum, d) => sum + Math.max(0, d.count), 0);
  const activeDays = safeDays.filter((d) => d.count > 0).length;
  const shownHeadline = headlineValue ?? totalReps;
  const hovered = hoverIdx !== null ? safeDays[hoverIdx] : null;

  return (
    <section
      className={`lui-scope lui-bento-card${className ? ` ${className}` : ''}`}
      data-testid={dataTestId}
      aria-label={title}
    >
      <div className="lui-cadence-top">
        <div>
          {kicker ? <div className="lui-bento-kicker">{kicker}</div> : null}
          <h3 className="lui-bento-title">{title}</h3>
          {subtitle ? <p className="lui-bento-subtitle">{subtitle}</p> : null}
        </div>
        <div className="lui-cadence-metric">
          <div className="lui-cadence-val">
            <OdometerCounter value={shownHeadline} suffix={headlineSuffix} />
          </div>
          <div className="lui-cadence-delta">
            {deltaText ?? `${activeDays}/${safeDays.length} active days`}
          </div>
        </div>
      </div>

      <div
        className="lui-cadence-bars"
        onPointerLeave={() => setHoverIdx(null)}
        role="group"
        aria-label={`${title} daily bars`}
      >
        {safeDays.map((day, i) => {
          const val = Math.max(0, day.count);
          const pctHeight = val > 0 ? 18 + (val / maxCount) * 82 : 10;
          const isHot = hoverIdx === i;
          const opacity =
            hoverIdx === null
              ? val > 0
                ? 0.45 + (val / maxCount) * 0.55
                : 0.4
              : isHot
                ? 1
                : 0.25;
          return (
            <button
              key={`${day.dateLabel}-${i}`}
              type="button"
              className="lui-cadence-bar"
              onPointerEnter={() => setHoverIdx(i)}
              onFocus={() => setHoverIdx(i)}
              onBlur={() => setHoverIdx(null)}
              aria-label={`${day.dateLabel}: ${val} ${unitLabel}${
                day.accuracy !== undefined ? `, ${Math.round(day.accuracy)}% accuracy` : ''
              }`}
            >
              <span
                className="lui-cadence-bar-fill"
                style={{
                  height: mounted ? `${pctHeight}%` : '6%',
                  background: val > 0 ? accentColor : mutedColor,
                  opacity,
                  boxShadow:
                    isHot && val > 0
                      ? `0 0 14px color-mix(in srgb, ${accentColor} 65%, transparent)`
                      : undefined,
                  transitionDelay: mounted ? '0ms' : `${Math.min(i, 30) * 16}ms`,
                }}
              />
            </button>
          );
        })}
      </div>

      <div className="lui-cadence-foot">
        <span>{safeDays[0]?.dateLabel}</span>
        <span className="lui-cadence-live" aria-live="polite">
          {hovered
            ? `${hovered.dateLabel} · ${hovered.count} ${unitLabel}${
                hovered.minutes ? ` · ${hovered.minutes}m` : ''
              }${hovered.accuracy !== undefined ? ` · ${Math.round(hovered.accuracy)}%` : ''}`
            : `${activeDays} active days in window`}
        </span>
        <span>{safeDays[safeDays.length - 1]?.dateLabel}</span>
      </div>
    </section>
  );
}

/* ============================================================================
   4. RetentionSemicircleGauge (FSRS Retention & Readiness Arc Gauge)
   ============================================================================ */

export interface RetentionGaugeMode {
  id: string;
  label: string;
  value: number;
  footnote?: string;
}

export interface RetentionSemicircleGaugeProps {
  /** Percentage from 0 to 100. */
  value: number;
  title?: string;
  subtitle?: string;
  kicker?: string;
  statusLabel?: string;
  footnote?: string;
  modes?: ReadonlyArray<RetentionGaugeMode>;
  activeModeId?: string;
  onModeChange?: (id: string) => void;
  accentColor?: string;
  accentColorEnd?: string;
  className?: string;
  'data-testid'?: string;
}

const GAUGE_TICKS = 25;
const GAUGE_R = 76;
const GAUGE_CX = 104;
const GAUGE_CY = 98;
const GAUGE_ARC = `M ${GAUGE_CX - GAUGE_R} ${GAUGE_CY} A ${GAUGE_R} ${GAUGE_R} 0 0 1 ${
  GAUGE_CX + GAUGE_R
} ${GAUGE_CY}`;
const GAUGE_LEN = Math.PI * GAUGE_R;
const GAUGE_TICK_LINES = Array.from({ length: GAUGE_TICKS }, (_, i) => {
  const a = Math.PI - (i / (GAUGE_TICKS - 1)) * Math.PI;
  const r1 = GAUGE_R + 11;
  const r2 = i % 4 === 0 ? GAUGE_R + 19 : GAUGE_R + 15;
  return {
    x1: GAUGE_CX + r1 * Math.cos(a),
    y1: GAUGE_CY - r1 * Math.sin(a),
    x2: GAUGE_CX + r2 * Math.cos(a),
    y2: GAUGE_CY - r2 * Math.sin(a),
  };
});

export function RetentionSemicircleGauge({
  value,
  title = 'Recall Readiness',
  subtitle = 'FSRS memory stability across Living routes',
  kicker = 'RETENTION',
  statusLabel,
  footnote,
  modes,
  activeModeId,
  onModeChange,
  accentColor = 'var(--lj-accent, #7dd3fc)',
  accentColorEnd = 'var(--lj-accent-2, #a78bfa)',
  className,
  'data-testid': dataTestId,
}: RetentionSemicircleGaugeProps) {
  const uid = React.useId().replace(/:/g, '');
  const mounted = useMounted();
  const [innerMode, setInnerMode] = React.useState(modes?.[0]?.id ?? '');
  const currentModeId = activeModeId ?? innerMode;
  const currentMode = modes?.find((m) => m.id === currentModeId);

  const rawValue = currentMode ? currentMode.value : value;
  const clamped = Number.isFinite(rawValue) ? Math.max(0, Math.min(100, rawValue)) : 0;
  const ratio = mounted ? clamped / 100 : 0;
  const litTicks = Math.round(ratio * (GAUGE_TICKS - 1));
  const angleRad = Math.PI - ratio * Math.PI;
  const knobX = GAUGE_CX + GAUGE_R * Math.cos(angleRad);
  const knobY = GAUGE_CY - GAUGE_R * Math.sin(angleRad);

  const computedStatus =
    statusLabel ??
    (clamped >= 85 ? 'Strong' : clamped >= 65 ? 'Steady' : clamped > 0 ? 'Building' : 'No score');
  const shownFootnote = currentMode?.footnote ?? footnote;

  const selectMode = (id: string) => {
    if (activeModeId === undefined) setInnerMode(id);
    onModeChange?.(id);
  };

  return (
    <section
      className={`lui-scope lui-bento-card${className ? ` ${className}` : ''}`}
      data-testid={dataTestId}
      aria-label={title}
    >
      <div className="lui-bento-head">
        <div>
          {kicker ? <div className="lui-bento-kicker">{kicker}</div> : null}
          <h3 className="lui-bento-title">{title}</h3>
          {subtitle ? <p className="lui-bento-subtitle">{subtitle}</p> : null}
        </div>
        <span className="lui-gauge-status">{computedStatus}</span>
      </div>

      <div className="lui-gauge-body">
        <div className="lui-gauge-svg-wrap">
          <svg
            viewBox="0 0 208 112"
            width="100%"
            style={{ width: '100%', height: 'auto', display: 'block' }}
            role="img"
            aria-label={`${title}: ${Math.round(clamped)}%`}
          >
            <defs>
              <linearGradient id={`lui-g-${uid}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor={accentColor} />
                <stop offset="100%" stopColor={accentColorEnd} />
              </linearGradient>
            </defs>
            <g aria-hidden="true">
              {GAUGE_TICK_LINES.map((tk, i) => (
                <line
                  key={i}
                  x1={tk.x1}
                  y1={tk.y1}
                  x2={tk.x2}
                  y2={tk.y2}
                  stroke={accentColor}
                  strokeWidth={1.8}
                  strokeLinecap="round"
                  style={{
                    opacity: clamped > 0 && i <= litTicks ? 0.85 : 0.16,
                    transition: 'opacity 320ms ease',
                  }}
                />
              ))}
            </g>
            <path
              d={GAUGE_ARC}
              fill="none"
              stroke="var(--lui-well)"
              strokeWidth={13}
              strokeLinecap="round"
            />
            <path
              d={GAUGE_ARC}
              fill="none"
              stroke={`url(#lui-g-${uid})`}
              strokeWidth={13}
              strokeLinecap="round"
              strokeDasharray={GAUGE_LEN}
              style={{
                strokeDashoffset: GAUGE_LEN * (1 - ratio),
                transition: 'stroke-dashoffset 880ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            />
            <circle
              cx={knobX}
              cy={knobY}
              r={8}
              fill="var(--lui-surface-solid)"
              stroke={accentColor}
              strokeWidth={2.8}
              style={{ transition: 'cx 880ms cubic-bezier(0.22, 1, 0.36, 1), cy 880ms cubic-bezier(0.22, 1, 0.36, 1)' }}
            />
            <circle cx={knobX} cy={knobY} r={3.2} fill={accentColor} />
          </svg>

          <div className="lui-gauge-center">
            <div className="lui-gauge-val">
              <OdometerCounter value={Math.round(clamped)} suffix="%" />
            </div>
          </div>
        </div>

        {shownFootnote ? <div className="lui-gauge-footnote">{shownFootnote}</div> : null}

        {modes && modes.length > 0 ? (
          <div className="lui-gauge-modes" role="group" aria-label={`${title} scope`}>
            {modes.map((m) => (
              <button
                key={m.id}
                type="button"
                className="lui-gauge-mode-btn"
                aria-pressed={m.id === currentModeId}
                onClick={() => selectMode(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}

/* ============================================================================
   5. GrammarAllocationBar (12 Japanese Grammatical Classes)
   ============================================================================ */

export interface GrammarAllocationEntry {
  category: KumiCategory;
  count: number;
  mastered?: number;
  label?: string;
  jp?: string;
  color?: string;
}

export interface GrammarAllocationBarProps {
  items: ReadonlyArray<GrammarAllocationEntry>;
  title?: string;
  subtitle?: string;
  kicker?: string;
  totalLabel?: string;
  /** When true, lists all 12 grammatical classes in the legend even if count is 0. Default true. */
  showZeroCategories?: boolean;
  selectedCategory?: KumiCategory | null;
  onSelectCategory?: (category: KumiCategory) => void;
  className?: string;
  'data-testid'?: string;
}

export function GrammarAllocationBar({
  items,
  title = '12-Class Grammar Coverage',
  subtitle = 'Distribution across Kurogane Japanese word classes',
  kicker = 'TAXONOMY',
  totalLabel = 'words tracked',
  showZeroCategories = true,
  selectedCategory = null,
  onSelectCategory,
  className,
  'data-testid': dataTestId,
}: GrammarAllocationBarProps) {
  const mounted = useMounted();
  const [hoverCat, setHoverCat] = React.useState<KumiCategory | null>(null);

  const normalized = React.useMemo(() => {
    const byCat = new Map<KumiCategory, GrammarAllocationEntry>();
    for (const entry of items) {
      byCat.set(entry.category, entry);
    }
    return KUMI_CATEGORY_ORDER.map((cat) => {
      const meta = KUMI_CATEGORY_META[cat];
      const existing = byCat.get(cat);
      return {
        category: cat,
        count: Math.max(0, existing?.count ?? 0),
        mastered: existing?.mastered,
        label: existing?.label ?? meta.shortTitle,
        jp: existing?.jp ?? meta.jp,
        color: existing?.color ?? meta.dotColor,
      };
    });
  }, [items]);

  const activeSegments = normalized.filter((e) => e.count > 0);
  const legendEntries = showZeroCategories ? normalized : activeSegments;
  const total = activeSegments.reduce((sum, e) => sum + e.count, 0);
  const focusedCat = hoverCat ?? selectedCategory;

  return (
    <section
      className={`lui-scope lui-bento-card${className ? ` ${className}` : ''}`}
      data-testid={dataTestId}
      aria-label={title}
    >
      <div className="lui-bento-head">
        <div>
          {kicker ? <div className="lui-bento-kicker">{kicker}</div> : null}
          <h3 className="lui-bento-title">{title}</h3>
          {subtitle ? <p className="lui-bento-subtitle">{subtitle}</p> : null}
        </div>
        <div className="lui-alloc-summary">
          <OdometerCounter value={total} />
          <span className="lui-alloc-unit">{totalLabel}</span>
        </div>
      </div>

      {total > 0 ? (
        <div
          className="lui-alloc-bar"
          onPointerLeave={() => setHoverCat(null)}
          role="group"
          aria-label="Grammatical class proportions"
        >
          {activeSegments.map((seg, i) => {
            const pct = (seg.count / total) * 100;
            const isDimmed = focusedCat !== null && focusedCat !== seg.category;
            return (
              <button
                key={seg.category}
                type="button"
                className="lui-alloc-seg"
                onPointerEnter={() => setHoverCat(seg.category)}
                onFocus={() => setHoverCat(seg.category)}
                onBlur={() => setHoverCat(null)}
                onClick={() => onSelectCategory?.(seg.category)}
                aria-label={`${seg.label} (${seg.jp}): ${seg.count} (${pct.toFixed(1)}%)`}
                style={{
                  flexBasis: mounted ? `${pct}%` : `${100 / activeSegments.length}%`,
                  background: seg.color,
                  opacity: isDimmed ? 0.26 : 1,
                  boxShadow:
                    focusedCat === seg.category
                      ? `0 0 14px color-mix(in srgb, ${seg.color} 68%, transparent)`
                      : undefined,
                  transitionDelay: mounted ? '0ms' : `${80 + i * 35}ms`,
                }}
              />
            );
          })}
        </div>
      ) : (
        <div className="lui-alloc-empty">
          Complete Living Japanese routes to populate your 12-class grammar balance.
        </div>
      )}

      <ul className="lui-alloc-legend">
        {legendEntries.map((entry) => {
          const pct = total > 0 ? (entry.count / total) * 100 : 0;
          const isActive = focusedCat === entry.category;
          const isDimmed = focusedCat !== null && focusedCat !== entry.category;
          return (
            <li key={entry.category}>
              <button
                type="button"
                className="lui-alloc-item"
                data-active={isActive ? 'true' : undefined}
                onPointerEnter={() => setHoverCat(entry.category)}
                onPointerLeave={() => setHoverCat(null)}
                onFocus={() => setHoverCat(entry.category)}
                onBlur={() => setHoverCat(null)}
                onClick={() => onSelectCategory?.(entry.category)}
                style={{ opacity: isDimmed ? 0.42 : 1 }}
              >
                <span className="lui-alloc-left">
                  <span
                    className="lui-alloc-dot"
                    style={{ background: entry.color }}
                    aria-hidden="true"
                  />
                  <span className="lui-alloc-name">{entry.label}</span>
                  <span className="lui-alloc-jp" lang="ja">
                    {entry.jp}
                  </span>
                </span>
                <span className="lui-alloc-pct">
                  {entry.count}
                  {total > 0 ? ` · ${pct.toFixed(0)}%` : ''}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ============================================================================
   6. StudyHeatmap (Compact 7-Day x N-Week Dark Luminous Activity Grid)
   ============================================================================ */

export interface StudyHeatmapCell {
  date?: string;
  label?: string;
  count: number;
  level?: 0 | 1 | 2 | 3 | 4;
}

export interface StudyHeatmapProps {
  /** Chronological cells (oldest to newest), arranged in 7-day columns (Mon to Sun). */
  cells: ReadonlyArray<StudyHeatmapCell>;
  /** Number of week columns to display (auto-derived from `cells.length` if omitted). */
  weeks?: number;
  title?: string;
  subtitle?: string;
  kicker?: string;
  unitLabel?: string;
  accent?: 'cyan' | 'violet' | 'emerald';
  className?: string;
  'data-testid'?: string;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function StudyHeatmap({
  cells,
  weeks,
  title = 'Study Activity Heatmap',
  subtitle = 'Daily Japanese review intensity across recent weeks',
  kicker = 'ACTIVITY',
  unitLabel = 'reviews',
  accent = 'cyan',
  className,
  'data-testid': dataTestId,
}: StudyHeatmapProps) {
  const [hoverIdx, setHoverIdx] = React.useState<number | null>(null);

  const weekCount = Math.max(
    4,
    Math.min(20, weeks ?? Math.max(8, Math.ceil(cells.length / 7)))
  );
  const totalSlots = weekCount * 7;

  const padded = React.useMemo<StudyHeatmapCell[]>(() => {
    if (cells.length >= totalSlots) return cells.slice(-totalSlots);
    const padLen = totalSlots - cells.length;
    const empty: StudyHeatmapCell[] = Array.from({ length: padLen }, () => ({
      count: 0,
      level: 0,
    }));
    return [...empty, ...cells];
  }, [cells, totalSlots]);

  const maxCount = Math.max(...padded.map((c) => Math.max(0, c.count)), 1);
  const totalSessions = padded.reduce((sum, c) => sum + Math.max(0, c.count), 0);

  const levelOf = (cell: StudyHeatmapCell): 0 | 1 | 2 | 3 | 4 => {
    if (cell.level !== undefined) return cell.level;
    if (cell.count <= 0) return 0;
    const scaled = Math.ceil((cell.count / maxCount) * 4);
    return Math.max(1, Math.min(4, scaled)) as 1 | 2 | 3 | 4;
  };

  const hovered = hoverIdx !== null ? padded[hoverIdx] : null;

  return (
    <section
      className={`lui-scope lui-bento-card${className ? ` ${className}` : ''}`}
      data-testid={dataTestId}
      aria-label={title}
    >
      <div className="lui-heat-wrap" data-accent={accent}>
        <div className="lui-bento-head">
          <div>
            {kicker ? <div className="lui-bento-kicker">{kicker}</div> : null}
            <h3 className="lui-bento-title">{title}</h3>
            {subtitle ? <p className="lui-bento-subtitle">{subtitle}</p> : null}
          </div>
          <div className="lui-heat-legend" aria-hidden="true">
            <span>Less</span>
            {[0, 1, 2, 3, 4].map((lvl) => (
              <span
                key={lvl}
                className="lui-heat-legend-swatch"
                style={{ background: `var(--lui-h${lvl})` }}
              />
            ))}
            <span>More</span>
          </div>
        </div>

        <div
          className="lui-heat-grid"
          onPointerLeave={() => setHoverIdx(null)}
        >
          <div className="lui-heat-days" aria-hidden="true">
            {WEEKDAYS.map((day, idx) => (
              <span key={day} className="lui-heat-day-label">
                {idx % 2 === 0 ? day : ''}
              </span>
            ))}
          </div>

          <div
            className="lui-heat-cols"
            role="grid"
            aria-label={`${title}, ${weekCount} weeks`}
          >
            {padded.map((cell, i) => {
              const lvl = levelOf(cell);
              const dayName = WEEKDAYS[i % 7];
              const tipLabel =
                cell.label ??
                (cell.date
                  ? `${cell.date} (${dayName})`
                  : `Week ${Math.floor(i / 7) + 1} · ${dayName}`);
              return (
                <button
                  key={`${cell.date ?? i}-${i}`}
                  type="button"
                  className="lui-heat-cell"
                  onPointerEnter={() => setHoverIdx(i)}
                  onFocus={() => setHoverIdx(i)}
                  onBlur={() => setHoverIdx(null)}
                  aria-label={`${tipLabel}: ${cell.count} ${unitLabel}`}
                  style={{
                    background: `var(--lui-h${lvl})`,
                    boxShadow:
                      lvl === 4
                        ? '0 0 10px color-mix(in srgb, var(--lui-h4) 48%, transparent)'
                        : undefined,
                  }}
                />
              );
            })}
          </div>
        </div>

        <div className="lui-heat-foot">
          <span className="lui-heat-tip" aria-live="polite">
            {hovered
              ? `${hovered.count} ${unitLabel} · ${
                  hovered.label ?? hovered.date ?? WEEKDAYS[(hoverIdx ?? 0) % 7]
                }`
              : `${totalSessions} total ${unitLabel} (${weekCount}w)`}
          </span>
          <span>Hover any day</span>
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
   7. MasteryRing (Compact Pitch-Black Radial Mastery Indicator)
   ============================================================================ */

export interface MasteryRingProps {
  /** Completion percentage from 0 to 100. */
  value: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  sublabel?: string;
  accentColor?: string;
  className?: string;
  'data-testid'?: string;
}

export function MasteryRing({
  value,
  size = 64,
  strokeWidth = 5,
  label,
  sublabel,
  accentColor = 'var(--lj-accent, #7dd3fc)',
  className,
  'data-testid': dataTestId,
}: MasteryRingProps) {
  const mounted = useMounted();
  const clamped = Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;
  const r = Math.max(8, (size - strokeWidth) / 2);
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - (mounted ? clamped / 100 : 0));

  return (
    <div
      className={`lui-scope lui-ring-wrap${className ? ` ${className}` : ''}`}
      data-testid={dataTestId}
    >
      <div className="lui-ring-svg-box" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--lui-well)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={accentColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={offset}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            style={{ transition: 'stroke-dashoffset 760ms cubic-bezier(0.22, 1, 0.36, 1)' }}
          />
        </svg>
        <span className="lui-ring-pct">{Math.round(clamped)}%</span>
      </div>
      {(label || sublabel) && (
        <div className="lui-ring-meta">
          {label ? <strong className="lui-ring-label">{label}</strong> : null}
          {sublabel ? <span className="lui-ring-sub">{sublabel}</span> : null}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   8. FannedDeckCards (Interactive Pitch-Black Stacked Study Deck)
   ============================================================================ */

export interface FannedDeckCardItem {
  id: string;
  kicker?: string;
  title: string;
  jp?: string;
  meta?: string;
  accent?: string;
}

export interface FannedDeckCardsProps {
  cards: ReadonlyArray<FannedDeckCardItem>;
  title?: string;
  onSelectCard?: (card: FannedDeckCardItem) => void;
  className?: string;
  'data-testid'?: string;
}

export function FannedDeckCards({
  cards,
  title = 'Pinned Study Cards',
  onSelectCard,
  className,
  'data-testid': dataTestId,
}: FannedDeckCardsProps) {
  const [order, setOrder] = React.useState<string[]>(() => cards.map((c) => c.id));
  const idsSig = cards.map((c) => c.id).join('|');
  React.useEffect(() => {
    setOrder(cards.map((c) => c.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsSig]);

  if (cards.length === 0) return null;
  const frontId = order[order.length - 1];
  const frontCard = cards.find((c) => c.id === frontId) ?? cards[cards.length - 1];

  return (
    <section
      className={`lui-scope lui-bento-card lui-deck-card${className ? ` ${className}` : ''}`}
      data-testid={dataTestId}
      aria-label={title}
    >
      <div className="lui-bento-head">
        <div>
          <div className="lui-bento-kicker">DECK STACK</div>
          <h3 className="lui-bento-title">{title}</h3>
        </div>
        <span className="lui-gauge-status">{cards.length} cards</span>
      </div>

      <div className="lui-deck-stage" style={{ minHeight: 118 + Math.max(0, order.length - 1) * 26 }}>
        {order.map((id, pos) => {
          const item = cards.find((c) => c.id === id);
          if (!item) return null;
          const fromFront = order.length - 1 - pos;
          const isFront = fromFront === 0;
          return (
            <button
              key={item.id}
              type="button"
              className="lui-deck-item"
              data-front={isFront ? 'true' : undefined}
              style={{
                top: pos * 26,
                zIndex: pos + 1,
                transform: `scale(${1 - fromFront * 0.04})`,
                ['--deck-accent' as string]: item.accent ?? 'var(--lj-accent, #7dd3fc)',
              }}
              onClick={() => {
                if (isFront) {
                  onSelectCard?.(item);
                } else {
                  setOrder((prev) => [...prev.filter((x) => x !== item.id), item.id]);
                }
              }}
            >
              <span className="lui-deck-item-top">
                <span className="lui-deck-item-kicker">{item.kicker ?? 'KUROGANE'}</span>
                {item.meta ? <span className="lui-deck-item-meta">{item.meta}</span> : null}
              </span>
              <strong className="lui-deck-item-title">{item.title}</strong>
              {item.jp ? (
                <span className="lui-deck-item-jp" lang="ja">
                  {item.jp}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {frontCard && (
        <div className="lui-deck-foot">
          <span>Active: {frontCard.title}</span>
          <span>Click any card to bring forward</span>
        </div>
      )}
    </section>
  );
}
