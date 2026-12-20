import React from 'react';

export type LiquidGlassTint =
  | 'clear'
  | 'amethyst'
  | 'iris'
  | 'orchid'
  | 'dusk'
  | 'moonstone';

export interface LiquidButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  tint?: LiquidGlassTint;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  children: React.ReactNode;
}

const TINT_STYLES: Record<
  LiquidGlassTint,
  {
    tintBg: string;
    hoverGlow: string;
    textClass: string;
  }
> = {
  clear: {
    tintBg: 'rgba(255, 255, 255, 0.03)',
    hoverGlow: 'rgba(255, 255, 255, 0.16)',
    textClass: 'text-white',
  },
  amethyst: {
    tintBg:
      'linear-gradient(135deg, rgba(168, 85, 247, 0.18) 0%, rgba(124, 58, 237, 0.10) 55%, rgba(192, 132, 252, 0.15) 100%)',
    hoverGlow: 'rgba(168, 85, 247, 0.34)',
    textClass: 'text-[#faf5ff]',
  },
  iris: {
    tintBg:
      'linear-gradient(135deg, rgba(129, 140, 248, 0.18) 0%, rgba(99, 102, 241, 0.10) 55%, rgba(167, 139, 250, 0.15) 100%)',
    hoverGlow: 'rgba(129, 140, 248, 0.34)',
    textClass: 'text-[#eef2ff]',
  },
  orchid: {
    tintBg:
      'linear-gradient(135deg, rgba(192, 132, 252, 0.18) 0%, rgba(168, 85, 247, 0.10) 55%, rgba(232, 121, 249, 0.14) 100%)',
    hoverGlow: 'rgba(192, 132, 252, 0.34)',
    textClass: 'text-[#fdf4ff]',
  },
  dusk: {
    tintBg:
      'linear-gradient(135deg, rgba(139, 92, 246, 0.14) 0%, rgba(88, 28, 135, 0.10) 55%, rgba(245, 208, 118, 0.10) 100%)',
    hoverGlow: 'rgba(167, 139, 250, 0.28)',
    textClass: 'text-[#f5f3ff]',
  },
  moonstone: {
    tintBg:
      'linear-gradient(135deg, rgba(255, 255, 255, 0.06) 0%, rgba(196, 181, 253, 0.08) 100%)',
    hoverGlow: 'rgba(221, 214, 254, 0.24)',
    textClass: 'text-[#f5f3ff]',
  },
};

const SIZE_CLASSES: Record<NonNullable<LiquidButtonProps['size']>, string> = {
  sm: 'h-9 px-4 text-xs gap-1.5',
  md: 'h-11 px-5 text-sm gap-2',
  lg: 'h-12 px-6 text-sm gap-2',
  xl: 'h-14 px-8 text-base gap-2.5',
};

/**
 * Mount once near the root of the app so every LiquidButton shares the exact
 * SVG optical displacement filter without duplicate DOM IDs.
 */
export function LiquidGlassFilterDefs() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none fixed h-0 w-0 opacity-0"
      width="0"
      height="0"
    >
      <defs>
        <filter
          id="container-glass"
          x="0%"
          y="0%"
          width="100%"
          height="100%"
          colorInterpolationFilters="sRGB"
        >
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.05 0.05"
            numOctaves="1"
            seed="1"
            result="turbulence"
          />
          <feGaussianBlur
            in="turbulence"
            stdDeviation="2"
            result="blurredNoise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="blurredNoise"
            scale="70"
            xChannelSelector="R"
            yChannelSelector="B"
            result="displaced"
          />
          <feGaussianBlur
            in="displaced"
            stdDeviation="4"
            result="finalBlur"
          />
          <feComposite in="finalBlur" in2="finalBlur" operator="over" />
        </filter>
      </defs>
    </svg>
  );
}

/**
 * Authentic 21st.dev-style Liquid Glass Button with SVG feDisplacementMap
 * optical refraction, multi-layer specular edge rims, subtle purple tints,
 * and smooth elastic hover/press motion.
 */
export function LiquidButton({
  tint = 'clear',
  size = 'lg',
  className = '',
  disabled = false,
  type = 'button',
  children,
  style,
  ...rest
}: LiquidButtonProps) {
  const palette = TINT_STYLES[tint];

  return (
    <button
      type={type}
      disabled={disabled}
      style={
        {
          '--lg-hover-glow': palette.hoverGlow,
          ...style,
        } as React.CSSProperties
      }
      className={`liquid-21st-btn group relative isolate inline-flex items-center justify-center rounded-full font-semibold whitespace-nowrap select-none outline-none cursor-pointer transition-all duration-300 ease-out hover:scale-[1.03] active:scale-[0.95] disabled:pointer-events-none disabled:opacity-45 disabled:hover:scale-100 ${SIZE_CLASSES[size]} ${palette.textClass} ${className}`}
      {...rest}
    >
      {/* Layer 1: Optical SVG Refraction Backdrop (feTurbulence + feDisplacementMap) */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-20 overflow-hidden rounded-full"
        style={{
          backdropFilter: 'url("#container-glass") blur(6px) saturate(160%)',
          WebkitBackdropFilter: 'blur(14px) saturate(165%)',
        }}
      />

      {/* Layer 2: Subtle Translucent Purple Tint Veil */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 rounded-full transition-opacity duration-300 group-hover:opacity-125"
        style={{ background: palette.tintBg }}
      />

      {/* Layer 3: Multi-Layer Optical Specular Glass Rim (21st.dev Dark-Mode Glass Shadows) */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 rounded-full transition-all duration-300 shadow-[0_0_8px_rgba(0,0,0,0.08),0_2px_8px_rgba(0,0,0,0.24),inset_3px_3px_0.5px_-3.5px_rgba(255,255,255,0.12),inset_-3px_-3px_0.5px_-3.5px_rgba(255,255,255,0.82),inset_1px_1px_1px_-0.5px_rgba(255,255,255,0.58),inset_-1px_-1px_1px_-0.5px_rgba(255,255,255,0.52),inset_0_0_6px_6px_rgba(255,255,255,0.10),inset_0_0_2px_2px_rgba(255,255,255,0.06),0_0_14px_rgba(0,0,0,0.22)] group-hover:shadow-[0_0_18px_var(--lg-hover-glow),0_4px_14px_rgba(0,0,0,0.32),inset_3px_3px_0.5px_-3.5px_rgba(255,255,255,0.22),inset_-3px_-3px_0.5px_-3.5px_rgba(255,255,255,0.92),inset_1px_1px_1px_-0.5px_rgba(255,255,255,0.72),inset_-1px_-1px_1px_-0.5px_rgba(255,255,255,0.65),inset_0_0_8px_6px_rgba(255,255,255,0.14),inset_0_0_2px_2px_rgba(255,255,255,0.08)] group-active:shadow-[0_0_10px_var(--lg-hover-glow),inset_3px_3px_1px_-2px_rgba(255,255,255,0.55),inset_-2px_-2px_1px_-2px_rgba(255,255,255,0.35),inset_0_0_10px_4px_rgba(255,255,255,0.16)]"
      />

      {/* Layer 4: Foreground Content */}
      <span className="pointer-events-none relative z-10 inline-flex items-center justify-center gap-2 drop-shadow-[0_1px_2px_rgba(0,0,0,0.55)]">
        {children}
      </span>
    </button>
  );
}
