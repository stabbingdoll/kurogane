import React, { useCallback, useMemo } from 'react';
import {
  AlertCircle,
  Bell,
  CalendarClock,
  ChevronRight,
  Database,
  FileText,
  Lock,
  Sprout,
} from 'lucide-react';
import type {
  HubArenaCardModel,
  HubNotificationTone,
} from '../../engine/hubArenaIntelligence';
import {
  getMarketFieldDataUrl,
  getMarketGrainDataUrl,
} from '../../utils/marketCardField';
import { KuroBadge, type KuroBadgeTone } from './TierBadge';
import './arenaShowcaseCard.css';

export interface ArenaShowcaseCardProps {
  card: HubArenaCardModel;
  onLaunch: () => void;
}

function hexToRgbTriplet(hex: string): string {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
      return `${r}, ${g}, ${b}`;
    }
  }
  return '67, 88, 226';
}

const BADGE_STYLE_BY_TONE: Record<
  HubNotificationTone,
  { badgeTone: KuroBadgeTone; iconColor: string }
> = {
  due: { badgeTone: 'amber', iconColor: 'text-[#fde68a]' },
  struggling: { badgeTone: 'crimson', iconColor: 'text-[#fda4af]' },
  new: { badgeTone: 'emerald', iconColor: 'text-[#6ee7b7]' },
  report: { badgeTone: 'ultra', iconColor: 'text-[#f0abfc]' },
  archive_due: { badgeTone: 'blue', iconColor: 'text-[#93c5fd]' },
};

function renderSemanticBadgeIcon(cardId: HubArenaCardModel['id'], tone: HubNotificationTone) {
  const cls = `w-3 h-3 shrink-0 ${BADGE_STYLE_BY_TONE[tone].iconColor}`;
  if (tone === 'struggling') return <AlertCircle className={cls} aria-hidden="true" />;
  if (tone === 'new') return <Sprout className={cls} aria-hidden="true" />;
  if (tone === 'report') return <FileText className={cls} aria-hidden="true" />;
  if (tone === 'archive_due') return <Database className={cls} aria-hidden="true" />;
  if (cardId === 'particle_grammar' || cardId === 'living_japanese') {
    return <CalendarClock className={cls} aria-hidden="true" />;
  }
  return <Bell className={cls} aria-hidden="true" />;
}

/** Crisp scalable vector speech-bubble emblem for Talking with AI.RI. */
const AiriSpeechEmblem: React.FC = () => (
  <svg
    viewBox="0 0 56 56"
    className="w-[46px] h-[46px] transition-transform duration-200 group-hover:scale-105 shrink-0"
    style={{ filter: 'drop-shadow(0 2px 12px rgba(0, 0, 0, 0.34))' }}
    aria-hidden="true"
  >
    <path
      d="M28 10C16.95 10 8 17.61 8 27c0 4.65 2.22 8.86 5.8 11.92L11.5 46l8.36-3.18A22.7 22.7 0 0 0 28 44c11.05 0 20-7.61 20-17S39.05 10 28 10Z"
      fill="rgba(255, 255, 255, 0.14)"
      stroke="#ffffff"
      strokeWidth="2.8"
      strokeLinejoin="round"
    />
    <circle cx="20.5" cy="27" r="2.35" fill="#ffffff" />
    <circle cx="28" cy="27" r="2.35" fill="#ffffff" />
    <circle cx="35.5" cy="27" r="2.35" fill="#ffffff" />
  </svg>
);

/**
 * Kurogane Interactive Arena Card — repurposed Market Card visual engine.
 * Combines Louis Studios' bicubic scalar glow field (diversified across all 12
 * Arena accent hues), fine film grain, and crisp inner rim with Kurogane's
 * full-card `<button>` launch surface, real progress visuals, and independent
 * semantic notification badges.
 */
export const ArenaShowcaseCard: React.FC<ArenaShowcaseCardProps> = ({
  card,
  onLaunch,
}) => {
  const accentRgb = hexToRgbTriplet(card.accentHex);
  const clampedPct = Math.max(0, Math.min(100, card.progressPct));
  const clampedExposurePct =
    typeof card.exposurePct === 'number'
      ? Math.max(clampedPct, Math.min(100, card.exposurePct))
      : clampedPct;

  const fieldUrl = useMemo(() => getMarketFieldDataUrl(card.accentHex), [card.accentHex]);
  const grainUrl = useMemo(() => getMarketGrainDataUrl(), []);

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    e.currentTarget.style.setProperty('--mx', `${xPct.toFixed(1)}%`);
    e.currentTarget.style.setProperty('--my', `${yPct.toFixed(1)}%`);
  }, []);

  const badgeStyle = card.badge ? BADGE_STYLE_BY_TONE[card.badge.tone] : null;

  return (
    <button
      type="button"
      data-testid={card.testId}
      data-arena-id={card.id}
      data-accent-hex={card.accentHex}
      data-ui-target={card.targetId}
      data-ui-label={card.title}
      data-sfx="custom"
      disabled={Boolean(card.locked)}
      title={card.detailTooltip}
      aria-label={`${card.title} (${card.jpLabel}) - ${card.subtitle}. ${card.metricText}${
        card.badge ? `. ${card.badge.label}` : ''
      }${card.lockedReason ? `. ${card.lockedReason}` : ''}`}
      onClick={() => {
        if (!card.locked) onLaunch();
      }}
      onMouseMove={handleMouseMove}
      className="group kuro-arena-card cursor-pointer"
      style={
        {
          '--arena-accent': card.accentHex,
          '--arena-rgb': accentRgb,
        } as React.CSSProperties
      }
    >
      {/* 1. Market Card Authentic Bicubic Scalar Glow Field */}
      <span
        className="kuro-arena-market-field"
        aria-hidden="true"
        style={
          fieldUrl
            ? { backgroundImage: `url(${fieldUrl})` }
            : {
                backgroundImage: `radial-gradient(230px 175px at 14% 52%, rgba(${accentRgb}, 0.72) 0%, rgba(${accentRgb}, 0.28) 46%, #0f1117 84%)`,
              }
        }
      />

      {/* 2. Fine Film Grain + Subtle Readability Scrim + Hover Sheen */}
      {grainUrl ? (
        <span
          className="kuro-arena-grain"
          aria-hidden="true"
          style={{ backgroundImage: `url(${grainUrl})` }}
        />
      ) : null}
      <span className="kuro-arena-readability-scrim" aria-hidden="true" />
      <span className="kuro-arena-sheen" aria-hidden="true" />

      {/* 3. Crisp Foreground Content (Real DOM Typography & Vector Emblem) */}
      <div className="relative z-[4] flex-1 min-w-0 flex flex-col justify-between gap-2">
        {/* Top Row: Editorial Arena Title (left) + Semantic Notification Badge (right) */}
        <div className="flex items-start justify-between gap-2 min-w-0">
          <div className="min-w-0">
            <h3
              className="font-[var(--font-display)] text-[14.5px] sm:text-[15px] font-semibold text-white/95 tracking-[-0.015em] leading-tight truncate"
              style={{ textShadow: '0 1px 10px rgba(0, 0, 0, 0.42)' }}
            >
              {card.title}
            </h3>
          </div>

          {card.badge && badgeStyle && (
            <KuroBadge
              as="span"
              size="sm"
              tone={badgeStyle.badgeTone}
              data-testid={`arena-badge-${card.id}`}
              data-badge-tone={card.badge.tone}
              title={card.badge.title}
              icon={renderSemanticBadgeIcon(card.id, card.badge.tone)}
              contentClassName="font-medium leading-none tabular-nums"
            >
              {card.badge.label}
            </KuroBadge>
          )}
        </div>

        {/* Centerpiece Row: Large Crisp Japanese Emblem + Concise Activity Line */}
        <div className="flex items-center gap-3.5 min-w-0">
          {card.glyphKind === 'speech_bubble' ? (
            <AiriSpeechEmblem />
          ) : (
            <span
              className="kuro-arena-glyph-crisp font-[var(--font-jp)] shrink-0"
              aria-hidden="true"
              lang="ja"
            >
              {card.glyph}
            </span>
          )}

          <div className="min-w-0 flex-1 pr-2">
            <p
              className="text-[12px] text-white/80 leading-snug line-clamp-2"
              style={{ textShadow: '0 1px 8px rgba(0, 0, 0, 0.5)' }}
            >
              {card.subtitle}
            </p>
          </div>
        </div>

        {/* Bottom Row: Real Progress Indicator + Numeric Metric + Unboxed Chevron */}
        <div className="flex items-center gap-2.5 pt-0.5">
          <div className="flex-1 min-w-0">
            {card.progressKind === 'bar' && (
              <div
                className="relative h-[4.5px] w-full rounded-full bg-white/[0.2] overflow-hidden backdrop-blur-[2px]"
                aria-hidden="true"
              >
                {clampedExposurePct > clampedPct && (
                  <div
                    className="absolute inset-y-0 left-0 rounded-full bg-white/40 transition-all duration-300"
                    style={{
                      width: `${Math.max(4, clampedExposurePct)}%`,
                    }}
                  />
                )}
                {clampedPct > 0 && (
                  <div
                    className="kuro-arena-progress-fill relative h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(6, clampedPct)}%`,
                    }}
                  />
                )}
              </div>
            )}

            {card.progressKind === 'segments' && (
              <div className="flex items-center gap-[3.5px]" aria-hidden="true">
                {Array.from({ length: card.segmentCount ?? 8 }, (_, idx) => {
                  const active = idx < (card.filledSegments ?? 0);
                  return (
                    <span
                      key={idx}
                      className="h-[4.5px] flex-1 rounded-full transition-colors"
                      style={
                        active
                          ? {
                              backgroundColor: '#ffffff',
                              boxShadow: '0 0 8px rgba(255, 255, 255, 0.65)',
                            }
                          : { backgroundColor: 'rgba(255, 255, 255, 0.22)' }
                      }
                    />
                  );
                })}
              </div>
            )}

            {card.progressKind === 'dots' && (
              <div className="flex items-center gap-[4.5px]" aria-hidden="true">
                {Array.from({ length: card.segmentCount ?? 10 }, (_, idx) => {
                  const active = idx < (card.filledSegments ?? 0);
                  return (
                    <span
                      key={idx}
                      className="w-[6px] h-[6px] rounded-full transition-colors shrink-0"
                      style={
                        active
                          ? {
                              backgroundColor: '#ffffff',
                              boxShadow: '0 0 7px rgba(255, 255, 255, 0.72)',
                            }
                          : { backgroundColor: 'rgba(255, 255, 255, 0.24)' }
                      }
                    />
                  );
                })}
              </div>
            )}
          </div>

          <div className="ml-auto flex items-center gap-1.5 shrink-0">
            <span
              data-testid={`arena-metric-${card.id}`}
              className="text-[12px] font-mono font-medium tabular-nums text-white/92 whitespace-nowrap"
              style={{ textShadow: '0 1px 8px rgba(0, 0, 0, 0.6)' }}
            >
              {card.metricText}
            </span>
            {card.locked ? (
              <Lock className="w-3.5 h-3.5 text-white/55 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronRight
                className="w-4 h-4 text-white/75 group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0"
                aria-hidden="true"
              />
            )}
          </div>
        </div>
      </div>

      {/* 4. Market Card Authentic Glass Perimeter Rim */}
      <span className="kuro-arena-rim" aria-hidden="true" />
    </button>
  );
};
