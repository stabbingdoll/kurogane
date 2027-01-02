import React from 'react';

export type BadgeTier = 'free' | 'pro' | 'ultra';
export type KuroBadgeTone =
  | BadgeTier
  | 'emerald'
  | 'blue'
  | 'purple'
  | 'cyan'
  | 'crimson'
  | 'rose'
  | 'amber'
  | 'gold'
  | 'orange'
  | 'slate'
  | 'neutral';

export type KuroBadgeSize = 'xs' | 'sm' | 'md' | 'lg';

type CommonBadgeProps = {
  tone?: KuroBadgeTone;
  /** Optional alias matching badges.txt API */
  tier?: BadgeTier;
  /** Dynamic custom hex accent (switches badge to derived color-mix luminous theme) */
  accentHex?: string;
  size?: KuroBadgeSize;
  label?: React.ReactNode;
  icon?: React.ReactNode;
  isActive?: boolean;
  className?: string;
  innerClassName?: string;
  contentClassName?: string;
  title?: string;
  lang?: string;
  role?: React.AriaRole;
  'data-testid'?: string;
  'aria-label'?: string;
  'aria-live'?: 'off' | 'polite' | 'assertive';
  'aria-pressed'?: boolean;
  children?: React.ReactNode;
  style?: React.CSSProperties;
  disabled?: boolean;
  onClick?: React.MouseEventHandler<HTMLElement>;
  as?: 'span' | 'button';
} & Record<`data-${string}`, string | number | boolean | undefined>;

/**
 * Kurogane Luminous Pill Badge (adapted directly from badges.txt TierBadge).
 * Pure React + CSS implementation with zero framer-motion dependency.
 * Renders as `<span>` by default so it stays valid inside `<button>` cards;
 * switches to `<button type="button">` when `as="button"` or `onClick` is passed.
 */
export const KuroBadge: React.FC<CommonBadgeProps> = ({
  tone,
  tier,
  accentHex,
  size = 'sm',
  label,
  icon,
  isActive = false,
  className = '',
  innerClassName = '',
  contentClassName = '',
  children,
  style,
  as,
  onClick,
  disabled,
  ...rest
}) => {
  const resolvedTone: KuroBadgeTone = tone ?? tier ?? 'pro';
  const useCustom = Boolean(accentHex && accentHex.trim());
  const toneClass = useCustom ? 'kuro-badge--custom' : `kuro-badge--${resolvedTone}`;
  const isButton = as === 'button' || (as !== 'span' && Boolean(onClick));

  const mergedStyle: React.CSSProperties = useCustom
    ? ({ '--kb-accent': accentHex, ...style } as React.CSSProperties)
    : (style ?? {});

  const content = (
    <span className={`kuro-badge-inner ${innerClassName}`}>
      <span className="kuro-badge-vignette" aria-hidden="true" />
      <span className="kuro-badge-mask" aria-hidden="true" />
      <span className="kuro-badge-glow" aria-hidden="true" />
      <span className="kuro-badge-core" aria-hidden="true" />
      {isActive && <span className="kuro-badge-active-ring" aria-hidden="true" />}
      <span className={`kuro-badge-content ${contentClassName}`}>
        {icon}
        {children ?? label ?? (tier ? tier.charAt(0).toUpperCase() + tier.slice(1) : null)}
      </span>
    </span>
  );

  if (isButton) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={onClick as React.MouseEventHandler<HTMLButtonElement>}
        style={mergedStyle}
        className={`kuro-badge kuro-badge--${size} ${toneClass} ${className}`}
        {...rest}
      >
        {content}
      </button>
    );
  }

  return (
    <span
      style={mergedStyle}
      className={`kuro-badge kuro-badge--${size} ${toneClass} ${className}`}
      {...rest}
    >
      {content}
    </span>
  );
};

// Compatibility exports matching badges.txt
export const TierBadge = KuroBadge;
export const FreeBadge: React.FC<Omit<CommonBadgeProps, 'tier' | 'tone'>> = (props) => (
  <KuroBadge tone="free" {...props} />
);
export const ProBadge: React.FC<Omit<CommonBadgeProps, 'tier' | 'tone'>> = (props) => (
  <KuroBadge tone="pro" {...props} />
);
export const UltraBadge: React.FC<Omit<CommonBadgeProps, 'tier' | 'tone'>> = (props) => (
  <KuroBadge tone="ultra" {...props} />
);

export default KuroBadge;
