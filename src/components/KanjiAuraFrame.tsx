import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { AURA_META, evaluateKanjiAuras, getKanjiGlyphFxSpec } from '../engine/auras';
import { ActiveAura, KanjiAuraProfile, KanjiProgress } from '../types/kanji';

interface KanjiAuraFrameProps {
  progress?: KanjiProgress;
  size?: 'sm' | 'md' | 'lg';
  interactiveBadge?: boolean;
  showBadge?: boolean;
  className?: string;
  children: React.ReactNode;
}

/**
 * Reusable Living Kanji Evolution Aura wrapper.
 * Renders up to 8 overlapping story-driven visual aura layers (Tiers I..V),
 * fusion resonance accents, and an optional interactive "Why It's Evolving" badge & popover.
 */
export function KanjiAuraFrame({
  progress,
  size = 'lg',
  interactiveBadge = false,
  showBadge = true,
  className = '',
  children,
}: KanjiAuraFrameProps) {
  const profile = useMemo(() => evaluateKanjiAuras(progress), [progress]);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const frameRef = useRef<HTMLDivElement | null>(null);

  // Close popover cleanly on outside click or Escape
  useEffect(() => {
    if (!popoverOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (frameRef.current && !frameRef.current.contains(e.target as Node)) {
        setPopoverOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPopoverOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [popoverOpen]);

  const byType = useMemo(() => {
    const map = new Map<ActiveAura['type'], ActiveAura>();
    for (const a of profile.auras) map.set(a.type, a);
    return map;
  }, [profile.auras]);

  const sparkle = byType.get('sparkle');
  const crystal = byType.get('crystal');
  const flame = byType.get('flame');
  const tempered = byType.get('tempered');
  const reflex = byType.get('reflex');
  const blossom = byType.get('blossom');
  const eclipse = byType.get('eclipse');
  const kiwami = byType.get('kiwami');
  const scribe = byType.get('scribe');

  const primary = profile.primaryAura;
  const secondary = profile.auras[1] ?? null;

  // Dynamic border & ambient aura box-shadow scaled smoothly across Tiers I..V
  const frameStyle = useMemo<React.CSSProperties>(() => {
    if (!primary) return {};
    const t = profile.highestTier;
    const pHex = profile.fusion?.primaryHex ?? primary.accentHex;
    const sHex = profile.fusion?.secondaryHex ?? secondary?.accentHex ?? primary.secondaryHex;

    const borderAlpha = t >= 5 ? '99' : t === 4 ? '78' : t === 3 ? '5c' : t === 2 ? '42' : '2c';
    const glowSpread = size === 'lg' ? 14 + t * 8 : size === 'md' ? 8 + t * 4 : 4 + t * 2;
    const glowOpacity = t >= 5 ? '3b' : t === 4 ? '2d' : t === 3 ? '21' : t === 2 ? '16' : '0e';

    return {
      borderColor: `${pHex}${borderAlpha}`,
      boxShadow:
        profile.auras.length >= 2 && t >= 2
          ? `0 0 ${glowSpread}px -4px ${pHex}${glowOpacity}, inset 0 0 ${Math.round(glowSpread * 0.7)}px -6px ${sHex}${glowOpacity}`
          : `0 0 ${glowSpread}px -4px ${pHex}${glowOpacity}, inset 0 1px 0 ${pHex}33`,
    };
  }, [primary, secondary, profile.fusion, profile.highestTier, profile.auras.length, size]);

  const isCompact = size === 'sm';
  const isMedium = size === 'md';

  return (
    <div
      ref={frameRef}
      data-aura-evolved={profile.isEvolved ? 'true' : 'false'}
      data-aura-tier={profile.highestTier}
      style={frameStyle}
      className={`relative ${className}`}
    >
      {/* Clipped Visual Aura Canvas (strictly pointer-events-none so text/clicks stay crisp) */}
      {profile.isEvolved && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] z-0"
        >
          {/* Ambient Back-Halo */}
          {primary && (
            <div
              className={profile.highestTier >= 3 ? 'aura-breathe absolute inset-0' : 'absolute inset-0'}
              style={{
                background:
                  profile.auras.length >= 2
                    ? `radial-gradient(circle at 30% 20%, ${(profile.fusion?.primaryHex ?? primary.accentHex)}${
                        profile.highestTier >= 4 ? '26' : '16'
                      }, transparent 60%), radial-gradient(circle at 75% 85%, ${(
                        profile.fusion?.secondaryHex ??
                        secondary?.accentHex ??
                        primary.secondaryHex
                      )}${profile.highestTier >= 4 ? '22' : '12'}, transparent 58%)`
                    : `radial-gradient(circle at 50% 42%, ${primary.accentHex}${
                        profile.highestTier >= 5
                          ? '2b'
                          : profile.highestTier >= 4
                            ? '20'
                            : profile.highestTier >= 3
                              ? '17'
                              : '10'
                      }, transparent 68%)`,
              }}
            />
          )}

          {/* 1. OBSIDIAN ECLIPSE: Deep Indigo Rotating Lunar Corona */}
          {eclipse && (
            <svg
              viewBox="0 0 120 120"
              className="absolute inset-0 w-full h-full opacity-90"
              preserveAspectRatio="xMidYMid slice"
            >
              <circle
                cx="60"
                cy="60"
                r={isCompact ? 38 : 44}
                fill="none"
                stroke={eclipse.accentHex}
                strokeWidth={eclipse.tier >= 4 ? 1.8 : 1.1}
                strokeOpacity={0.18 + eclipse.tier * 0.1}
                strokeDasharray={eclipse.tier >= 3 ? '12 6 3 6' : '8 10'}
                className={eclipse.tier >= 2 ? 'aura-orbit-slow' : ''}
              />
              {eclipse.tier >= 4 && (
                <circle
                  cx="60"
                  cy="60"
                  r={isCompact ? 30 : 35}
                  fill="none"
                  stroke={eclipse.secondaryHex}
                  strokeWidth="0.9"
                  strokeOpacity="0.32"
                />
              )}
            </svg>
          )}

          {/* 2. CRYSTALLINE GROWTH: Faceted Amethyst-Quartz Corner Prisms & Lattice */}
          {crystal && (
            <>
              <svg
                viewBox="0 0 120 120"
                className="absolute inset-0 w-full h-full"
                preserveAspectRatio="none"
              >
                <polygon
                  points="0,0 26,0 12,18 0,26"
                  fill={crystal.accentHex}
                  fillOpacity={0.08 + crystal.tier * 0.04}
                />
                <polygon
                  points="120,120 94,120 108,102 120,94"
                  fill={crystal.secondaryHex}
                  fillOpacity={0.07 + crystal.tier * 0.04}
                />
                {crystal.tier >= 3 && (
                  <>
                    <polygon
                      points="120,0 98,0 112,16 120,24"
                      fill="none"
                      stroke={crystal.accentHex}
                      strokeOpacity={0.22 + crystal.tier * 0.07}
                      strokeWidth="0.9"
                    />
                    <polygon
                      points="0,120 22,120 8,104 0,96"
                      fill="none"
                      stroke={crystal.secondaryHex}
                      strokeOpacity={0.2 + crystal.tier * 0.07}
                      strokeWidth="0.9"
                    />
                  </>
                )}
                {crystal.tier >= 4 && !isCompact && (
                  <polygon
                    points="60,8 108,36 108,84 60,112 12,84 12,36"
                    fill="none"
                    stroke={crystal.accentHex}
                    strokeOpacity={crystal.tier === 5 ? 0.32 : 0.18}
                    strokeWidth="0.8"
                  />
                )}
              </svg>
              {crystal.tier >= 2 && (
                <div
                  className="aura-crystal-sheen absolute -inset-y-6 left-1/3 w-12"
                  style={{
                    background: `linear-gradient(90deg, transparent, ${crystal.secondaryHex}28, transparent)`,
                  }}
                />
              )}
            </>
          )}

          {/* 3. TEMPERED GOLD: Kintsugi Gold Seam Lines & Sweeping Metallic Sheen */}
          {tempered && (
            <>
              <svg
                viewBox="0 0 120 120"
                className="absolute inset-0 w-full h-full"
                preserveAspectRatio="none"
              >
                <path
                  d="M0 92 L24 76 L34 82 L58 64"
                  fill="none"
                  stroke={tempered.accentHex}
                  strokeWidth={tempered.tier >= 4 ? 1.4 : 0.9}
                  strokeOpacity={0.25 + tempered.tier * 0.1}
                />
                {tempered.tier >= 3 && (
                  <path
                    d="M120 28 L94 44 L86 38 L66 52"
                    fill="none"
                    stroke={tempered.secondaryHex}
                    strokeWidth={tempered.tier >= 5 ? 1.4 : 0.9}
                    strokeOpacity={0.22 + tempered.tier * 0.09}
                  />
                )}
              </svg>
              {tempered.tier >= 2 && (
                <div
                  className="aura-gold-sweep absolute inset-y-0 w-10"
                  style={{
                    background: `linear-gradient(90deg, transparent, ${tempered.secondaryHex}26, transparent)`,
                  }}
                />
              )}
            </>
          )}

          {/* 4. KIWAMI CROWN: Imperial Engraved Crest Frame */}
          {kiwami && (
            <svg
              viewBox="0 0 120 120"
              className="absolute inset-0 w-full h-full"
              preserveAspectRatio="none"
            >
              <rect
                x="5"
                y="5"
                width="110"
                height="110"
                rx="16"
                fill="none"
                stroke={kiwami.accentHex}
                strokeWidth={kiwami.tier >= 5 ? 1.4 : 0.9}
                strokeOpacity={0.22 + kiwami.tier * 0.08}
                strokeDasharray={kiwami.tier >= 5 ? undefined : '16 8'}
              />
            </svg>
          )}

          {/* 5. ASCENDANT FLAME: Rising Embers & Sculpted Phoenix Blaze */}
          {flame && (
            <div className="absolute inset-0">
              <div
                className="absolute inset-x-0 bottom-0"
                style={{
                  height: `${24 + flame.tier * 10}%`,
                  background: `linear-gradient(to top, ${flame.accentHex}${
                    flame.tier >= 5 ? '42' : flame.tier >= 4 ? '30' : flame.tier >= 3 ? '24' : '18'
                  }, transparent)`,
                }}
              />
              {Array.from({
                length: isCompact ? Math.min(3, flame.tier) : isMedium ? flame.tier + 1 : flame.tier * 2 + 1,
              }).map((_, i, arr) => {
                const leftPct = 10 + ((i + 0.5) / arr.length) * 80;
                const dotSize = flame.tier >= 4 && i % 2 === 0 ? 5 : 3.5;
                return (
                  <span
                    key={i}
                    className="aura-flame-rise absolute rounded-full"
                    style={{
                      left: `${leftPct}%`,
                      bottom: `${4 + (i % 3) * 7}%`,
                      width: `${dotSize}px`,
                      height: `${dotSize * 1.6}px`,
                      background:
                        i % 2 === 0
                          ? `linear-gradient(to top, ${flame.accentHex}, ${flame.secondaryHex})`
                          : flame.secondaryHex,
                      animationDelay: `${(i * 0.34).toFixed(2)}s`,
                      animationDuration: `${(1.8 + (i % 3) * 0.45).toFixed(2)}s`,
                    }}
                  />
                );
              })}
            </div>
          )}

          {/* 6. STARLIGHT SPARKLE: Evolving 4-Point Diamond Stars & Constellation */}
          {sparkle && (
            <div className="absolute inset-0">
              {[
                { top: '14%', left: '16%', s: 11, delay: '0s', minTier: 1 },
                { top: '20%', left: '82%', s: 9, delay: '0.7s', minTier: 1 },
                { top: '76%', left: '18%', s: 10, delay: '1.2s', minTier: 2 },
                { top: '72%', left: '84%', s: 12, delay: '0.4s', minTier: 2 },
                { top: '44%', left: '10%', s: 9, delay: '1.6s', minTier: 3 },
                { top: '46%', left: '90%', s: 11, delay: '0.9s', minTier: 3 },
                { top: '12%', left: '50%', s: 13, delay: '0.2s', minTier: 4 },
                { top: '86%', left: '52%', s: 11, delay: '1.1s', minTier: 4 },
                { top: '30%', left: '28%', s: 8, delay: '1.8s', minTier: 5 },
                { top: '30%', left: '72%', s: 9, delay: '0.5s', minTier: 5 },
              ]
                .filter((st) => st.minTier <= sparkle.tier)
                .slice(0, isCompact ? Math.min(4, sparkle.tier + 1) : isMedium ? sparkle.tier + 2 : 10)
                .map((st, idx) => (
                  <svg
                    key={idx}
                    viewBox="0 0 24 24"
                    className="aura-twinkle absolute"
                    style={{
                      top: st.top,
                      left: st.left,
                      width: `${isCompact ? Math.max(7, st.s - 3) : st.s}px`,
                      height: `${isCompact ? Math.max(7, st.s - 3) : st.s}px`,
                      animationDelay: st.delay,
                      marginLeft: '-5px',
                      marginTop: '-5px',
                    }}
                  >
                    <path
                      d="M12 1 L14.4 9.6 L23 12 L14.4 14.4 L12 23 L9.6 14.4 L1 12 L9.6 9.6 Z"
                      fill={idx % 2 === 0 ? sparkle.accentHex : sparkle.secondaryHex}
                    />
                  </svg>
                ))}
            </div>
          )}

          {/* 7. ARC REFLEX: Electric Cyan Corner Lightning Sparks */}
          {reflex && (
            <svg
              viewBox="0 0 120 120"
              className="aura-reflex-flicker absolute inset-0 w-full h-full"
              preserveAspectRatio="none"
            >
              <path
                d="M10 26 L18 18 L15 12 L25 6"
                fill="none"
                stroke={reflex.accentHex}
                strokeWidth={reflex.tier >= 4 ? 1.8 : 1.2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {reflex.tier >= 2 && (
                <path
                  d="M110 94 L102 102 L105 108 L95 114"
                  fill="none"
                  stroke={reflex.secondaryHex}
                  strokeWidth={reflex.tier >= 4 ? 1.8 : 1.2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {reflex.tier >= 4 && !isCompact && (
                <path
                  d="M106 16 L98 22 L103 28 L92 34"
                  fill="none"
                  stroke={reflex.accentHex}
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              )}
            </svg>
          )}

          {/* 8. INK BLOSSOM: Drifting Sakura-Crimson Petals */}
          {blossom && (
            <div className="absolute inset-0">
              {Array.from({
                length: isCompact ? Math.min(2, blossom.tier) : Math.min(6, blossom.tier + 1),
              }).map((_, i) => (
                <span
                  key={i}
                  className="aura-petal-drift absolute rounded-tl-full rounded-br-full"
                  style={{
                    top: `${10 + i * 13}%`,
                    right: `${8 + (i % 3) * 18}%`,
                    width: isCompact ? '5px' : '7px',
                    height: isCompact ? '8px' : '11px',
                    background: `linear-gradient(135deg, ${blossom.secondaryHex}, ${blossom.accentHex})`,
                    animationDelay: `${(i * 0.72).toFixed(2)}s`,
                    animationDuration: `${(3.8 + (i % 3) * 0.6).toFixed(2)}s`,
                  }}
                />
              ))}
            </div>
          )}

          {/* 9. SCRIBE'S GILT: Calligraphy Gold-Leaf Brush Arcs & Champagne Dust */}
          {scribe && (
            <>
              <svg
                viewBox="0 0 120 120"
                className="absolute inset-0 w-full h-full"
                preserveAspectRatio="none"
              >
                <path
                  d="M12 18 Q60 4 108 18"
                  fill="none"
                  stroke={scribe.accentHex}
                  strokeWidth={scribe.tier >= 4 ? 1.5 : 1.0}
                  strokeOpacity={0.28 + scribe.tier * 0.11}
                  strokeLinecap="round"
                />
                <path
                  d="M12 102 Q60 116 108 102"
                  fill="none"
                  stroke={scribe.secondaryHex}
                  strokeWidth={scribe.tier >= 4 ? 1.4 : 0.9}
                  strokeOpacity={0.24 + scribe.tier * 0.1}
                  strokeLinecap="round"
                />
                {scribe.tier >= 3 && !isCompact && (
                  <path
                    d="M16 104 C28 74, 92 46, 104 16"
                    fill="none"
                    stroke={scribe.accentHex}
                    strokeWidth="0.9"
                    strokeOpacity={0.18 + scribe.tier * 0.06}
                    strokeDasharray="6 6"
                  />
                )}
              </svg>
              {scribe.tier >= 2 && (
                <div
                  className="aura-gold-sweep absolute inset-y-0 w-12"
                  style={{
                    background: `linear-gradient(90deg, transparent, ${scribe.accentHex}34, transparent)`,
                    animationDuration: scribe.tier >= 4 ? '3.1s' : '4.2s',
                  }}
                />
              )}
              {!isCompact &&
                Array.from({ length: Math.min(6, scribe.tier + 1) }).map((_, i) => (
                  <span
                    key={`scribe-leaf-${i}`}
                    className="aura-twinkle absolute rounded-full"
                    style={{
                      top: `${16 + ((i * 19) % 68)}%`,
                      left: `${12 + ((i * 23) % 76)}%`,
                      width: scribe.tier >= 4 && i % 2 === 0 ? '4px' : '3px',
                      height: scribe.tier >= 4 && i % 2 === 0 ? '4px' : '3px',
                      backgroundColor: i % 2 === 0 ? scribe.accentHex : scribe.secondaryHex,
                      animationDelay: `${(i * 0.48).toFixed(2)}s`,
                    }}
                  />
                ))}
            </>
          )}

          {/* APEX FUSION OVERDRIVE RING */}
          {profile.fusion &&
            (profile.fusion.id === 'gilded_sovereign' ||
              profile.fusion.id === 'grand_manuscript' ||
              profile.fusion.id === 'celestial_convergence') && (
              <svg
                viewBox="0 0 120 120"
                className="absolute inset-0 w-full h-full opacity-95"
                preserveAspectRatio="xMidYMid slice"
              >
                <circle
                  cx="60"
                  cy="60"
                  r={isCompact ? 46 : 51}
                  fill="none"
                  stroke={profile.fusion.primaryHex}
                  strokeWidth={isCompact ? 1.1 : 1.5}
                  strokeOpacity="0.45"
                  strokeDasharray="18 7 4 7"
                  className="aura-orbit-slow"
                />
              </svg>
            )}
        </div>
      )}

      {/* Main Content (Always crisp above aura layers) */}
      <div
        className={`relative z-10 w-full h-full flex flex-col items-center justify-center ${
          showBadge && interactiveBadge && profile.isEvolved ? 'pt-7' : ''
        }`}
      >
        {children}
      </div>

      {/* Evolution Badge ("Why It's Evolving") */}
      {showBadge && profile.isEvolved && primary && (
        <>
          {interactiveBadge ? (
            <div className={`absolute top-3 right-3 ${popoverOpen ? 'z-50' : 'z-20'}`}>
              <button
                type="button"
                data-testid="evolution-badge"
                aria-expanded={popoverOpen}
                aria-label={`Evolution aura: ${profile.badgeTitle}. Click to inspect why this kanji evolved.`}
                onClick={(e) => {
                  e.stopPropagation();
                  setPopoverOpen((prev) => !prev);
                }}
                className="squircle-btn inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium border bg-[#0e121b]/90 hover:bg-[#171d2c] text-white shadow-md cursor-pointer whitespace-nowrap"
                style={{
                  borderColor: `${profile.fusion?.primaryHex ?? primary.accentHex}66`,
                }}
              >
                <span
                  style={{ color: profile.fusion?.primaryHex ?? primary.accentHex }}
                  className="text-xs leading-none"
                >
                  {profile.badgeSymbol}
                </span>
                <span className="truncate max-w-[140px]">{profile.badgeTitle}</span>
                {profile.auras.length > 1 && (
                  <span className="font-mono text-[10px] text-[#9aa5ba]">
                    +{profile.auras.length - 1}
                  </span>
                )}
              </button>

              {/* Interactive Evolution Story Popover */}
              {popoverOpen && (
                <div
                  role="dialog"
                  data-testid="evolution-popover"
                  aria-label="Kanji Evolution Breakdown"
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 top-full mt-2 w-72 sm:w-80 rounded-[20px] bg-[#0e121c] border border-white/15 p-4 text-left shadow-2xl shadow-black/90 z-50"
                >
                  <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                        <Sparkles
                          className="w-3.5 h-3.5 shrink-0"
                          style={{ color: profile.fusion?.primaryHex ?? primary.accentHex }}
                        />
                        <span>
                          {profile.fusion ? `Fusion · ${profile.fusion.title}` : 'Kanji Evolution'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#9aa5ba] mt-0.5 leading-snug">
                        {profile.fusion
                          ? profile.fusion.subtitle
                          : `${profile.auras.length} active aura reflecting your learning history`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPopoverOpen(false)}
                      aria-label="Close evolution breakdown"
                      className="p-1 rounded-lg text-[#8d98ad] hover:text-white hover:bg-white/10"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="mt-3 space-y-2.5 max-h-64 overflow-y-auto pr-0.5">
                    {profile.auras.map((aura) => (
                      <div
                        key={aura.type}
                        className="rounded-[14px] bg-[#161b28] border border-white/[0.06] p-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                            <span style={{ color: aura.accentHex }}>
                              {AURA_META[aura.type].symbol}
                            </span>
                            {aura.label}
                          </span>
                          <span
                            className="font-mono text-[10px] font-semibold"
                            style={{ color: aura.secondaryHex }}
                          >
                            {aura.tierName} · {aura.romanTier}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#c5cedf] mt-1 leading-snug">
                          {aura.reason}
                        </p>
                        <div className="mt-2 h-1 w-full rounded-full bg-white/[0.08] overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${aura.progressPct}%`,
                              background: `linear-gradient(90deg, ${aura.accentHex}, ${aura.secondaryHex})`,
                            }}
                          />
                        </div>
                        {aura.nextTierHint && (
                          <div className="text-[10px] text-[#8d98ad] mt-1">
                            Next: {aura.nextTierHint}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Non-nested visual emblem for clickable tiles (Codex grid, Round Summary) */
            <span
              title={`${profile.badgeTitle} — ${primary.reason}`}
              className={`pointer-events-none absolute z-20 inline-flex items-center gap-1 font-mono leading-none ${
                isCompact
                  ? 'top-1.5 right-1.5 text-[10px] px-1.5 py-0.5 rounded-md bg-[#0b0e15]/85 border'
                  : 'top-2 right-2 text-[10px] px-2 py-0.5 rounded-lg bg-[#0b0e15]/85 border'
              }`}
              style={{
                borderColor: `${profile.fusion?.primaryHex ?? primary.accentHex}55`,
                color: profile.fusion?.primaryHex ?? primary.secondaryHex,
              }}
            >
              <span>{profile.badgeSymbol}</span>
              {!isCompact && <span>{profile.badgeTitle}</span>}
              {isCompact && <span>{primary.romanTier}</span>}
            </span>
          )}
        </>
      )}
    </div>
  );
}

interface LivingKanjiGlyphProps {
  char: string;
  progress?: KanjiProgress;
  profile?: KanjiAuraProfile;
  justEvolved?: boolean;
  className?: string;
}

/**
 * Renders the kanji character itself with Living Kanji Glyph Typography FX:
 * neon outer blooms, archetype-specific animated stroke gradients,
 * named Fusion overdrive palettes, and an evolution surge animation.
 */
export function LivingKanjiGlyph({
  char,
  progress,
  profile: explicitProfile,
  justEvolved = false,
  className = '',
}: LivingKanjiGlyphProps) {
  const computedProfile = useMemo(
    () => explicitProfile ?? evaluateKanjiAuras(progress),
    [explicitProfile, progress]
  );
  const spec = useMemo(() => getKanjiGlyphFxSpec(computedProfile), [computedProfile]);

  const inlineStyle = useMemo(
    () =>
      ({
        '--glyph-c1': spec.primaryHex,
        '--glyph-c2': spec.secondaryHex,
      }) as React.CSSProperties,
    [spec.primaryHex, spec.secondaryHex]
  );

  return (
    <span
      data-testid="living-kanji-glyph"
      data-glyph-tier={spec.tier}
      data-glyph-fx={spec.archetypeKey}
      style={inlineStyle}
      className={`${spec.className} ${justEvolved ? 'living-kanji-glyph--surge' : ''} ${className}`}
    >
      {char}
    </span>
  );
}
