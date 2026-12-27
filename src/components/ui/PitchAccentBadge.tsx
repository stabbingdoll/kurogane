import { useMemo } from 'react';
import { lookupTokyoPitchAccent, type PitchAccentInfo } from '../../engine/pitchAccent';

interface PitchAccentBadgeProps {
  word: string;
  reading?: string;
  compact?: boolean;
  className?: string;
}

/**
 * Minimal, razor-sharp SVG Tokyo Pitch-Accent Curve (高低アクセント).
 * Shows exact High/Low contour across every mora, crimson downstep drop marker,
 * following particle height (hollow ring), and canonical accent tag ([0] 平板 etc.).
 */
export function PitchAccentBadge({
  word,
  reading,
  compact = false,
  className = '',
}: PitchAccentBadgeProps) {
  const info: PitchAccentInfo | null = useMemo(
    () => lookupTokyoPitchAccent(word, reading),
    [word, reading]
  );

  if (!info || info.morae.length === 0) return null;

  const stepX = compact ? 15 : 18;
  const padX = 10;
  const highY = compact ? 6 : 7;
  const lowY = compact ? 17 : 20;
  const totalNodes = info.morae.length + 1; // +1 for trailing particle preview
  const svgW = padX * 2 + Math.max(1, totalNodes - 1) * stepX;
  const svgH = compact ? 32 : 38;

  const points: Array<{ x: number; y: number; high: boolean; isDrop: boolean; isParticle: boolean; label: string }> =
    info.morae.map((m, i) => ({
      x: padX + i * stepX,
      y: info.levels[i] ? highY : lowY,
      high: info.levels[i],
      isDrop: info.downstep === i + 1,
      isParticle: false,
      label: m,
    }));

  points.push({
    x: padX + info.morae.length * stepX,
    y: info.particleHigh ? highY : lowY,
    high: info.particleHigh,
    isDrop: false,
    isParticle: true,
    label: 'が',
  });

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <span
      data-testid="pitch-accent-badge"
      data-pattern={info.pattern}
      className={`kurogane-pitch-badge ${compact ? 'is-compact' : ''} ${className}`.trim()}
      title={`Tokyo Pitch Accent [${info.downstep}] ${info.patternJp} (${info.patternEn})`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: compact ? 6 : 8,
        padding: compact ? '2px 7px' : '4px 9px',
        borderRadius: 10,
        border: '1px solid rgba(56, 189, 248, 0.28)',
        background: 'rgba(15, 23, 42, 0.45)',
        verticalAlign: 'middle',
      }}
    >
      <svg
        width={svgW}
        height={svgH}
        viewBox={`0 0 ${svgW} ${svgH}`}
        aria-label={`Pitch curve ${info.patternJp} [${info.downstep}]`}
        style={{ overflow: 'visible', flexShrink: 0 }}
      >
        <polyline
          fill="none"
          stroke="#38bdf8"
          strokeWidth={1.7}
          strokeLinecap="round"
          strokeLinejoin="round"
          points={polylinePoints}
        />
        {points.map((p, idx) => (
          <g key={idx}>
            {p.isParticle ? (
              <circle
                cx={p.x}
                cy={p.y}
                r={compact ? 2.4 : 2.8}
                fill="none"
                stroke="#94a3b8"
                strokeWidth={1.4}
                strokeDasharray="1.5 1.2"
              />
            ) : (
              <circle
                cx={p.x}
                cy={p.y}
                r={p.isDrop ? (compact ? 3.2 : 3.6) : compact ? 2.5 : 2.9}
                fill={p.isDrop ? '#fb7185' : p.high ? '#38bdf8' : '#94a3b8'}
              />
            )}
            <text
              x={p.x}
              y={svgH - 2}
              textAnchor="middle"
              fontSize={compact ? 8.5 : 9.5}
              fill={p.isParticle ? 'rgba(148,163,184,0.68)' : 'currentColor'}
              style={{ fontFamily: 'var(--font-jp, sans-serif)' }}
            >
              {p.label}
            </text>
          </g>
        ))}
      </svg>
      <span
        style={{
          fontSize: compact ? 10 : 11,
          fontFamily: 'ui-monospace, monospace',
          fontWeight: 700,
          whiteSpace: 'nowrap',
          color: info.pattern === 'heiban' ? '#34d399' : '#38bdf8',
        }}
      >
        [{info.downstep}] <span lang="ja">{info.patternJp}</span>
      </span>
    </span>
  );
}
