import React, { useId } from 'react';
import { useColorMode } from '../../engine/colorMode';
import { MasteryRankProfile } from '../../engine/masteryRanks';

interface MasteryRankCrestProps {
  profile: MasteryRankProfile;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  locked?: boolean;
  animated?: boolean;
  className?: string;
}

const SIZE_MAP: Record<NonNullable<MasteryRankCrestProps['size']>, { px: number; fontPx: number }> = {
  xs: { px: 34, fontPx: 14 },
  sm: { px: 46, fontPx: 18 },
  md: { px: 58, fontPx: 22 },
  lg: { px: 88, fontPx: 34 },
  xl: { px: 132, fontPx: 50 },
};

function buildPolygonPoints(sides: number, cx: number, cy: number, r: number, rotDeg = -90): string {
  const pts: string[] = [];
  for (let i = 0; i < sides; i++) {
    const angle = ((rotDeg + (360 / sides) * i) * Math.PI) / 180;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    pts.push(`${x.toFixed(2)},${y.toFixed(2)}`);
  }
  return pts.join(' ');
}

function buildStarPolygonPoints(
  points: number,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number
): string {
  const pts: string[] = [];
  const total = points * 2;
  for (let i = 0; i < total; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = ((-90 + (360 / total) * i) * Math.PI) / 180;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    pts.push(`${x.toFixed(2)},${y.toFixed(2)}`);
  }
  return pts.join(' ');
}

/**
 * Procedural Cyberpunk Forged Rank Insignia:
 * Visually evolves from a Raw Steel 4-point diamond (Rank 1) up through Cyber Circuit
 * hex/octa grids into a multi-ring Celestial Apex starburst crown (Rank 12).
 */
export const MasteryRankCrest: React.FC<MasteryRankCrestProps> = ({
  profile,
  size = 'md',
  locked = false,
  animated = true,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const { resolvedTheme } = useColorMode();
  const isLight = resolvedTheme === 'light';
  const { px, fontPx } = SIZE_MAP[size];

  const primary = locked
    ? isLight
      ? '#94a3b8'
      : '#52525b'
    : isLight
      ? profile.lightAccentHex
      : profile.accentHex;
  const secondary = locked
    ? isLight
      ? '#cbd5e1'
      : '#3f3f46'
    : profile.secondaryHex;

  const isApexStar = profile.rankNumber >= 9;
  const polyOuter = isApexStar
    ? buildStarPolygonPoints(
        Math.min(12, Math.max(6, Math.round(profile.crestSides / 1.5))),
        50,
        50,
        36,
        29
      )
    : buildPolygonPoints(profile.crestSides, 50, 50, 34, profile.crestSides === 4 ? -90 : -90);
  const polyInner = buildPolygonPoints(Math.min(8, profile.crestSides), 50, 50, 26, -90);

  const tickCount = profile.rankNumber >= 10 ? 12 : profile.rankNumber >= 5 ? 8 : 4;
  const ticks = Array.from({ length: tickCount }, (_, i) => {
    const deg = (360 / tickCount) * i;
    const rad = ((deg - 90) * Math.PI) / 180;
    const x1 = 50 + Math.cos(rad) * 41;
    const y1 = 50 + Math.sin(rad) * 41;
    const x2 = 50 + Math.cos(rad) * 46;
    const y2 = 50 + Math.sin(rad) * 46;
    return { x1, y1, x2, y2 };
  });

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
      style={{ width: px, height: px }}
      aria-hidden="true"
    >
      {/* Ambient Neon Aura Halo */}
      {!locked && (
        <span
          className="pointer-events-none absolute inset-1 rounded-full transition-opacity duration-300"
          style={{
            background: `radial-gradient(circle, ${primary}${isLight ? '28' : '44'} 0%, transparent 72%)`,
            filter: `blur(${size === 'xl' ? 14 : size === 'lg' ? 10 : 6}px)`,
          }}
        />
      )}

      <svg
        width={px}
        height={px}
        viewBox="0 0 100 100"
        fill="none"
        className="relative z-10 overflow-visible"
      >
        <defs>
          <linearGradient id={`grad-${uid}`} x1="10" y1="10" x2="90" y2="90" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={primary} />
            <stop offset="100%" stopColor={secondary} />
          </linearGradient>
          <radialGradient id={`core-${uid}`} cx="50%" cy="45%" r="55%">
            <stop
              offset="0%"
              stopColor={isLight ? '#ffffff' : primary}
              stopOpacity={locked ? 0.08 : isLight ? 0.96 : 0.24}
            />
            <stop
              offset="100%"
              stopColor={isLight ? '#f8fafc' : '#050508'}
              stopOpacity={isLight ? 0.94 : 0.96}
            />
          </radialGradient>
        </defs>

        {/* Outer Rotating Orbital Cyber Ring (Ranks 3+) */}
        {profile.ringCount >= 2 && (
          <g
            style={
              animated && !locked
                ? {
                    transformOrigin: '50px 50px',
                    animation: 'kuroganeCrestSpin 22s linear infinite',
                  }
                : undefined
            }
          >
            <circle
              cx="50"
              cy="50"
              r="46"
              stroke={`url(#grad-${uid})`}
              strokeWidth="1.2"
              strokeOpacity={locked ? 0.25 : 0.55}
              strokeDasharray={profile.rankNumber >= 8 ? '12 6 3 6' : '16 10'}
            />
          </g>
        )}

        {/* Counter-Rotating Inner Harmonic Ring (Ranks 8+) */}
        {profile.ringCount >= 3 && (
          <g
            style={
              animated && !locked
                ? {
                    transformOrigin: '50px 50px',
                    animation: 'kuroganeCrestSpinReverse 15s linear infinite',
                  }
                : undefined
            }
          >
            <circle
              cx="50"
              cy="50"
              r="41.5"
              stroke={secondary}
              strokeWidth="1"
              strokeOpacity={locked ? 0.18 : 0.65}
              strokeDasharray="4 8"
            />
          </g>
        )}

        {/* Precision Perimeter Ticks */}
        {ticks.map((t, idx) => (
          <line
            key={idx}
            x1={t.x1}
            y1={t.y1}
            x2={t.x2}
            y2={t.y2}
            stroke={primary}
            strokeWidth={idx % 2 === 0 ? '1.6' : '1'}
            strokeOpacity={locked ? 0.25 : 0.72}
            strokeLinecap="round"
          />
        ))}

        {/* Primary Geometric Crest Plate */}
        <polygon
          points={polyOuter}
          fill={`url(#core-${uid})`}
          stroke={`url(#grad-${uid})`}
          strokeWidth={size === 'xs' ? '2.4' : '2'}
          strokeLinejoin="round"
          strokeOpacity={locked ? 0.35 : 0.95}
        />

        {/* Inner Architectural Wireframe */}
        <polygon
          points={polyInner}
          fill="none"
          stroke={primary}
          strokeWidth="0.9"
          strokeOpacity={locked ? 0.16 : 0.38}
        />

        {/* Center Rank Kanji Glyph */}
        <text
          x="50"
          y="51"
          textAnchor="middle"
          dominantBaseline="central"
          fill={locked ? (isLight ? '#94a3b8' : '#71717a') : isLight ? '#0f172a' : '#ffffff'}
          fontSize={fontPx * (100 / px)}
          fontWeight="700"
          fontFamily="Shippori Mincho, Noto Serif JP, Noto Sans JP, serif"
          style={
            !locked && !isLight
              ? { filter: `drop-shadow(0 0 6px ${primary})` }
              : undefined
          }
        >
          {profile.crestGlyph}
        </text>
      </svg>

      {/* Rank Number Micro-Badge on md/lg/xl */}
      {(size === 'md' || size === 'lg' || size === 'xl') && (
        <span
          data-keep-dark={!isLight ? 'true' : undefined}
          data-keep-white={!isLight ? 'true' : undefined}
          className={`absolute -bottom-1 left-1/2 -translate-x-1/2 z-20 px-1.5 py-[1px] rounded-full font-mono font-bold tracking-wider border ${
            size === 'xl' ? 'text-[11px] px-2.5 py-0.5' : 'text-[9px]'
          } ${
            isLight
              ? 'bg-white text-slate-900 border-slate-300 shadow-sm'
              : 'bg-[#07070b] text-white border-white/25 shadow-md'
          }`}
          style={!locked ? { borderColor: `${primary}88`, color: isLight ? primary : '#ffffff' } : undefined}
        >
          R{String(profile.rankNumber).padStart(2, '0')}
        </span>
      )}
    </div>
  );
};
