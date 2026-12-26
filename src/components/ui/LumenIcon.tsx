import { useId } from 'react';

interface LumenIconProps {
  className?: string;
}

/**
 * Custom faceted crystalline prism emblem for Lumen (◆) — AI.RI's tactical hint currency.
 * Styled in cool ice-cyan & astral violet so it is unmistakably distinct from gold Mastery XP
 * and blue Score pts at every size.
 */
export function LumenIcon({ className = 'w-3.5 h-3.5' }: LumenIconProps) {
  const uid = useId().replace(/:/g, '');
  const gradMain = `lumen-grad-${uid}`;
  const gradFacet = `lumen-facet-${uid}`;

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`${className} shrink-0 drop-shadow-[0_0_5px_rgba(56,189,248,0.55)]`}
    >
      <defs>
        <linearGradient id={gradMain} x1="4" y1="2" x2="20" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#e0f2fe" />
          <stop offset="48%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#818cf8" />
        </linearGradient>
        <linearGradient id={gradFacet} x1="12" y1="2" x2="12" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
          <stop offset="55%" stopColor="#7dd3fc" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#312e81" stopOpacity="0.45" />
        </linearGradient>
      </defs>
      {/* Outer faceted 4-point prism diamond */}
      <path
        d="M12 1.8L20.4 12L12 22.2L3.6 12L12 1.8Z"
        fill={`url(#${gradMain})`}
        stroke="#bae6fd"
        strokeWidth="1.15"
        strokeLinejoin="round"
      />
      {/* Upper bright crystal crown facet */}
      <path
        d="M12 1.8L16.4 12L12 9.2L7.6 12L12 1.8Z"
        fill={`url(#${gradFacet})`}
      />
      {/* Inner core star spark */}
      <path
        d="M12 7.2L13.6 12L12 16.8L10.4 12L12 7.2Z"
        fill="#f0f9ff"
        fillOpacity="0.9"
      />
    </svg>
  );
}
