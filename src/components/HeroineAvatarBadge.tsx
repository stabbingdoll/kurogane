import { useState } from 'react';
import { R2_CDN_BASE_URL } from '../data/characterWorlds/sceneManifest';
import { HeroineId } from '../types/kanji';

const kurohaAvatarImg = `${R2_CDN_BASE_URL}/chibis/chibi_cel_kuroha_doya.png`;
const hinaAvatarImg = `${R2_CDN_BASE_URL}/chibis/chibi_cel_hina_hype.png`;
const shioriAvatarImg = `${R2_CDN_BASE_URL}/chibis/chibi_cel_shiori_doya.png`;
import { getHeroinesForKanji } from '../data/lexiconIndex';

export interface HeroineAvatarConfig {
  id: HeroineId;
  name: string;
  jpName: string;
  ringHex: string;
  glowRgba: string;
  bgGradient: string;
  image: string;
  /** Fine-tuned crop positioning so each chibi's face fills the circular medallion cleanly */
  imgClass: string;
}

export const HEROINE_AVATAR_META: Record<HeroineId, HeroineAvatarConfig> = {
  kuroha: {
    id: 'kuroha',
    name: 'Kuroha',
    jpName: 'クロハ',
    ringHex: '#f43f5e',
    glowRgba: 'rgba(244, 63, 94, 0.42)',
    bgGradient: 'linear-gradient(145deg, #331320, #160c13)',
    image: kurohaAvatarImg,
    imgClass: 'w-full h-full object-cover object-top scale-[1.85] translate-y-[22%]',
  },
  hina: {
    id: 'hina',
    name: 'Hina',
    jpName: 'ヒナ',
    ringHex: '#fb923c',
    glowRgba: 'rgba(251, 146, 60, 0.42)',
    bgGradient: 'linear-gradient(145deg, #331d10, #17100c)',
    image: hinaAvatarImg,
    imgClass: 'w-full h-full object-cover object-top scale-[1.85] translate-y-[22%]',
  },
  shiori: {
    id: 'shiori',
    name: 'Shiori',
    jpName: 'シオリ',
    ringHex: '#a78bfa',
    glowRgba: 'rgba(167, 139, 250, 0.42)',
    bgGradient: 'linear-gradient(145deg, #24193d, #120e1e)',
    image: shioriAvatarImg,
    imgClass: 'w-full h-full object-cover object-top scale-[1.85] translate-y-[22%]',
  },
};

export function HeroineCircleAvatar({
  heroineId,
  size = 'sm',
  title,
}: {
  heroineId: HeroineId;
  size?: 'xs' | 'sm' | 'md';
  title?: string;
}) {
  const meta = HEROINE_AVATAR_META[heroineId];
  const sizeCls =
    size === 'xs'
      ? 'w-5 h-5 border-[1.5px]'
      : size === 'sm'
        ? 'w-6 h-6 border-2'
        : 'w-8 h-8 border-2';

  return (
    <span
      title={title ?? `${meta.name} (${meta.jpName})`}
      style={{
        borderColor: meta.ringHex,
        background: meta.bgGradient,
        boxShadow: `0 0 10px -2px ${meta.glowRgba}`,
      }}
      className={`inline-flex items-center justify-center rounded-full overflow-hidden shrink-0 select-none ${sizeCls}`}
    >
      <img
        src={meta.image}
        alt={meta.name}
        draggable={false}
        className={meta.imgClass}
      />
    </span>
  );
}

/**
 * Compact heroine path label rendered ABOVE words in Kanji lookup / Codex / Lexicon.
 * Displays each heroine's unique circular icon avatar (and subtle name hint on hover).
 */
export function HeroineWordLabelRow({
  heroines,
  compact = false,
}: {
  heroines?: HeroineId[];
  compact?: boolean;
}) {
  if (!heroines || heroines.length === 0) return null;

  const names = heroines.map((id) => HEROINE_AVATAR_META[id].name);
  const labelTooltip = `Appears in ${names.join(' & ')}'s path`;

  return (
    <div
      data-testid="heroine-word-label"
      title={labelTooltip}
      aria-label={labelTooltip}
      className={`inline-flex items-center gap-1.5 ${compact ? 'mb-1' : 'mb-1.5'}`}
    >
      <span className="inline-flex items-center -space-x-1">
        {heroines.map((id) => (
          <HeroineCircleAvatar
            key={id}
            heroineId={id}
            size={compact ? 'xs' : 'sm'}
            title={`Used in ${HEROINE_AVATAR_META[id].name}'s path`}
          />
        ))}
      </span>
      <span className="text-[10px] font-medium tracking-wide text-[#aeb8cc] truncate">
        {names.join(' · ')}
      </span>
    </div>
  );
}

/**
 * Vertical circular heroine avatar column positioned along the left edge of the Mode 1 Kanji card.
 * Hovering or focusing any heroine medallion reveals:
 *   "This kanji appears in words used by: [Name]"
 */
export function Mode1HeroineSidebar({ char }: { char: string }) {
  const entries = getHeroinesForKanji(char);
  const [hoveredId, setHoveredId] = useState<HeroineId | null>(null);

  if (entries.length === 0) return null;

  const allNames = entries.map((e) => HEROINE_AVATAR_META[e.id].name).join(', ');

  return (
    <div
      data-testid="mode1-heroine-badges"
      className="flex lg:flex-col items-center gap-2.5 shrink-0 pt-1 lg:pt-4"
      aria-label={`This kanji appears in words used by: ${allNames}`}
    >
      {entries.map(({ id, wordCount }) => {
        const meta = HEROINE_AVATAR_META[id];
        const isHovered = hoveredId === id;
        const tooltipText = `This kanji appears in words used by: ${meta.name}`;

        return (
          <div
            key={id}
            className="relative group"
            onMouseEnter={() => setHoveredId(id)}
            onMouseLeave={() => setHoveredId((prev) => (prev === id ? null : prev))}
          >
            <button
              type="button"
              data-testid={`mode1-heroine-badge-${id}`}
              onFocus={() => setHoveredId(id)}
              onBlur={() => setHoveredId((prev) => (prev === id ? null : prev))}
              title={`${tooltipText} (${wordCount} ${wordCount === 1 ? 'word' : 'words'})`}
              aria-label={`${tooltipText} (${wordCount} ${wordCount === 1 ? 'word' : 'words'})`}
              style={{
                borderColor: meta.ringHex,
                background: meta.bgGradient,
                boxShadow: isHovered
                  ? `0 0 18px 0px ${meta.glowRgba}, 0 0 0 2px ${meta.ringHex}55`
                  : `0 0 12px -2px ${meta.glowRgba}`,
              }}
              className="w-9 h-9 rounded-full border-2 overflow-hidden flex items-center justify-center transition-transform duration-150 hover:scale-110 focus:scale-110 focus:outline-none cursor-pointer"
            >
              <img
                src={meta.image}
                alt={meta.name}
                draggable={false}
                className={meta.imgClass}
              />
            </button>

            {/* Hover / Focus Tooltip */}
            {isHovered && (
              <div
                role="tooltip"
                data-testid={`mode1-heroine-tooltip-${id}`}
                style={{ borderColor: `${meta.ringHex}66` }}
                className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-full mb-2.5 lg:bottom-auto lg:left-auto lg:right-full lg:translate-x-0 lg:top-1/2 lg:-translate-y-1/2 lg:mr-2.5 z-50 w-max max-w-[230px] rounded-[12px] bg-[#0e131f]/95 backdrop-blur-md border px-3 py-2 text-left shadow-2xl animate-fade-up"
              >
                <div className="text-[11px] leading-snug text-[#d7dfec]">
                  This kanji appears in words used by:{' '}
                  <span className="font-semibold" style={{ color: meta.ringHex }}>
                    {meta.name}
                  </span>
                </div>
                <div className="text-[10px] font-mono text-[#8994a9] mt-0.5 tabular-nums">
                  {wordCount} {wordCount === 1 ? 'word' : 'words'} in {meta.name}&apos;s path
                  {entries.length > 1 ? ` · All: ${allNames}` : ''}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
