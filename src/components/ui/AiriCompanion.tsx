import { ReactNode, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  History,
  Lightbulb,
  Lock,
  Shirt,
  Sparkles,
} from 'lucide-react';

/**
 * Highlights inline Japanese kanji/kana runs (e.g. 「教室」, せんもん) so they
 * automatically inherit the user's Kanji Font Style & Kanji Size Boost slider!
 */
function renderWithBoostedKanji(text: string): ReactNode {
  const parts = text.split(/(「[^」]+」|[\u3040-\u30ff\u4e00-\u9faf\u3400-\u4dbf]+)/g);
  return parts.map((part, i) => {
    if (!part) return null;
    const isJp = /[\u3040-\u30ff\u4e00-\u9faf\u3400-\u4dbf]/.test(part);
    if (!isJp) return part;
    return (
      <span
        key={i}
        lang="ja"
        className="kurogane-inline-jp font-[var(--font-jp)] font-semibold text-white"
      >
        {part}
      </span>
    );
  });
}
import {
  AIRI_ARCHETYPE_LABELS,
  AIRI_MOOD_META,
  AIRI_MOOD_ORDER,
  AIRI_OUTFITS,
  AIRI_OUTFIT_ORDER,
  AiriSpeechPacket,
  getAiriSpriteUrl,
} from '../../engine/airiFormula';
import { useColorMode } from '../../engine/colorMode';
import { playSound } from '../../engine/soundEngine';
import { AiriMoodId, AiriOutfitId } from '../../types/kanji';
import GlowingEffect from './GlowingEffect';

interface AiriCompanionProps {
  outfit: AiriOutfitId;
  onSelectOutfit: (outfit: AiriOutfitId) => void;
  speech: AiriSpeechPacket;
  reactionNonce: number;
  revealedHints: string[];
  maxHints?: number;
  hintsAllowed: boolean;
  canRequestHint: boolean;
  onRequestHint: () => void;
  attemptsLeft?: number;
  hasAttemptedOnce?: boolean;
  resolved?: boolean;
  sessionCount?: number;
  onOpenSessionHistory?: () => void;
  aiEnhancedTag?: boolean;
}

export function AiriCompanion({
  outfit,
  onSelectOutfit,
  speech,
  reactionNonce,
  revealedHints,
  maxHints = 2,
  hintsAllowed,
  canRequestHint,
  onRequestHint,
  attemptsLeft,
  hasAttemptedOnce,
  resolved,
  sessionCount = 0,
  onOpenSessionHistory,
  aiEnhancedTag = false,
}: AiriCompanionProps) {
  const { resolvedTheme } = useColorMode();
  const isLight = resolvedTheme === 'light';

  const [manualMood, setManualMood] = useState<AiriMoodId | null>(null);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [poseDrawerOpen, setPoseDrawerOpen] = useState(false);

  const activeMood: AiriMoodId = manualMood ?? speech.mood;
  const moodMeta = AIRI_MOOD_META[activeMood];
  const outfitMeta = AIRI_OUTFITS[outfit];
  const archetypeMeta = AIRI_ARCHETYPE_LABELS[speech.archetype];
  const spriteUrl = getAiriSpriteUrl(outfit, activeMood);
  const showHoloRing =
    activeMood === 'explain_holo' ||
    activeMood === 'sparkle_surge' ||
    activeMood === 'tactical_alert';

  return (
    <aside
      data-testid="airi-companion-panel"
      data-airi-outfit={outfit}
      data-airi-mood={activeMood}
      className={`relative squircle-card p-4 space-y-3 overflow-visible ${
        isLight
          ? 'bg-white/95 border-slate-200'
          : 'bg-[#06070c]/95 border-white/[0.11]'
      }`}
    >
      <GlowingEffect targetId="mode1-airi-companion" targetLabel="Mode 1 · Ai.ri Companion" />

      {/* Ice-Cyan Hairline Top Accent */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-5 right-5 h-[1.5px]"
        style={{
          background: `linear-gradient(90deg, transparent, ${moodMeta.accentHex}, #38bdf8, transparent)`,
        }}
      />

      {/* Compact Identity & Controls Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{
              backgroundColor: moodMeta.accentHex,
              boxShadow: `0 0 8px ${moodMeta.accentHex}`,
            }}
          />
          <span className="font-[var(--font-jp)] text-xs font-semibold text-white truncate" lang="ja">
            白神 アイリ
          </span>
          <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7dd3fc] shrink-0">
            Ai.ri
          </span>
          {aiEnhancedTag && (
            <span className="px-1.5 py-0.5 rounded-full text-[9px] font-mono uppercase tracking-wider bg-[#38bdf8]/15 border border-[#38bdf8]/35 text-[#7dd3fc] shrink-0">
              Live AI
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="airi-wardrobe-toggle"
            data-sfx="custom"
            title={`Change Ai.ri outfit (${outfitMeta.name})`}
            onClick={() => {
              playSound('uiClick');
              setWardrobeOpen((v) => !v);
            }}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-[7px] border text-[10px] font-mono transition-colors cursor-pointer ${
              wardrobeOpen
                ? 'bg-[#38bdf8]/18 border-[#38bdf8]/50 text-[#7dd3fc]'
                : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/[0.10] text-[#9aa5ba] hover:text-white'
            }`}
          >
            <Shirt className="w-3 h-3" />
            <span>{outfitMeta.shortName}</span>
          </button>

          {onOpenSessionHistory && (
            <button
              type="button"
              data-testid="airi-open-history-btn"
              data-sfx="custom"
              title="Open Session History & Ai.ri Archive"
              onClick={() => {
                playSound('modalOpen');
                onOpenSessionHistory();
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-[7px] border bg-white/[0.04] hover:bg-white/[0.09] border-white/[0.10] text-[10px] font-mono text-[#9aa5ba] hover:text-white transition-colors cursor-pointer"
            >
              <History className="w-3 h-3 text-[#38bdf8]" />
              <span>Log{sessionCount > 0 ? ` (${sessionCount})` : ''}</span>
            </button>
          )}
        </div>
      </div>

      {/* Expandable 5-Outfit Wardrobe Strip */}
      {wardrobeOpen && (
        <div
          data-testid="airi-outfit-bar"
          className="grid grid-cols-5 gap-1 p-1 rounded-[10px] bg-black/50 border border-white/[0.09] animate-fade-up"
          role="group"
          aria-label="Ai.ri outfits"
        >
          {AIRI_OUTFIT_ORDER.map((id) => {
            const meta = AIRI_OUTFITS[id];
            const active = outfit === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`airi-outfit-${id}`}
                data-sfx="custom"
                aria-pressed={active}
                title={`${meta.name} — ${meta.tagline}`}
                onClick={() => {
                  playSound('choiceSelect');
                  setManualMood(null);
                  onSelectOutfit(id);
                }}
                className={`py-1.5 px-1 rounded-[7px] text-[10px] font-mono font-semibold transition-all cursor-pointer truncate ${
                  active
                    ? 'bg-[#38bdf8]/22 text-white border border-[#38bdf8]/55 shadow-[0_0_12px_-4px_rgba(56,189,248,0.6)]'
                    : 'text-[#8f99ad] hover:text-white hover:bg-white/[0.06] border border-transparent'
                }`}
              >
                {meta.shortName}
              </button>
            );
          })}
        </div>
      )}

      {/* Main Split: Frameless High-Res Chibi (Left) + Crisp Speech Console (Right) */}
      <div className="flex flex-col sm:flex-row items-center sm:items-start gap-3.5 sm:gap-4">
        {/* Frameless Mode-2.0-Style Chibi Stage (Generous 164px base, dynamically scales with Chibi Size slider!) */}
        <div className="relative shrink-0 flex flex-col items-center select-none pt-1">
          <div
            className="relative flex items-center justify-center transition-[width,height] duration-200"
            style={{
              width: 'clamp(132px, calc(10.75rem * var(--kurogane-chibi-scale, 1)), 340px)',
              height: 'clamp(132px, calc(10.75rem * var(--kurogane-chibi-scale, 1)), 340px)',
            }}
          >
            {/* Soft Ice-Cyan Radial Aura */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-1 rounded-full blur-xl transition-colors duration-300"
              style={{ background: moodMeta.auraColor }}
            />

            {/* Subtle Holographic Ring during Explain / Alert / Surge */}
            {showHoloRing && (
              <svg
                aria-hidden="true"
                viewBox="0 0 120 120"
                className="pointer-events-none absolute inset-0 w-full h-full"
              >
                <circle
                  cx="60"
                  cy="62"
                  r="48"
                  fill="none"
                  stroke={moodMeta.accentHex}
                  strokeWidth="1.2"
                  strokeDasharray="10 6 3 6"
                  strokeOpacity="0.6"
                  className="aura-orbit-slow"
                />
              </svg>
            )}

            <img
              key={`${outfit}-${activeMood}-${reactionNonce}`}
              src={spriteUrl}
              alt={`Ai.ri Shirokami chibi — ${outfitMeta.name} (${moodMeta.jpLabel})`}
              data-testid="airi-chibi-img"
              className={`relative z-10 w-full h-full object-contain pointer-events-none ${moodMeta.animClass}`}
              style={{
                filter:
                  'drop-shadow(0 0 1.2px rgba(224, 242, 254, 0.35)) drop-shadow(0 12px 18px rgba(0, 0, 0, 0.72))',
              }}
            />

            {/* Floating JP Micro-Emote */}
            <span
              aria-hidden="true"
              className="chibi-emote-drift pointer-events-none absolute z-20 -top-1.5 -right-1 font-[var(--font-jp)] text-[10px] font-bold tracking-wide px-1.5 py-0.5 rounded-full bg-black/75 border border-white/10 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]"
              style={{ color: moodMeta.accentHex }}
              lang="ja"
            >
              {moodMeta.emoteJp}
            </span>
          </div>

          {/* Ground Shadow Directly Beneath Shoes */}
          <div
            aria-hidden="true"
            className="h-2 -mt-1.5 rounded-full bg-black/60 blur-[4px] pointer-events-none transition-[width] duration-200"
            style={{
              width: 'clamp(76px, calc(6.2rem * var(--kurogane-chibi-scale, 1)), 170px)',
            }}
          />

          {/* Compact Mood / Test Pose Trigger */}
          <button
            type="button"
            data-testid="airi-poses-toggle"
            data-sfx="custom"
            onClick={() => {
              playSound('uiClick');
              setPoseDrawerOpen((v) => !v);
            }}
            className="mt-1.5 inline-flex items-center gap-0.5 text-[10px] font-mono text-[#7c869b] hover:text-[#cbd5e1] cursor-pointer"
          >
            <span>{manualMood ? `Pose: ${moodMeta.shortLabel}` : '12 Poses'}</span>
            {poseDrawerOpen ? (
              <ChevronUp className="w-3 h-3" />
            ) : (
              <ChevronDown className="w-3 h-3" />
            )}
          </button>
        </div>

        {/* Speech Bubble & Telemetry Insight */}
        <div className="min-w-0 flex-1 space-y-2.5">
          <div
            data-testid="airi-speech-bubble"
            className={`rounded-[14px] border p-3 space-y-1.5 transition-colors ${
              isLight ? 'bg-slate-50/90' : 'bg-[#0a0d14]/90'
            } ${moodMeta.borderClass}`}
          >
            {/* Telemetry Tag & Archetype */}
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span
                data-testid="airi-context-tag"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border"
                style={{
                  borderColor: `${moodMeta.accentHex}45`,
                  backgroundColor: `${moodMeta.accentHex}14`,
                  color: moodMeta.accentHex,
                }}
              >
                <Sparkles className="w-2.5 h-2.5 shrink-0" />
                {speech.tag}
              </span>
              <span
                className="text-[10px] font-mono opacity-75"
                style={{ color: archetypeMeta.color }}
              >
                {hasAttemptedOnce && !resolved && typeof attemptsLeft === 'number'
                  ? `${attemptsLeft} left`
                  : archetypeMeta.name}
              </span>
            </div>

            {/* JP Mother-Baseline Line */}
            <div
              data-testid="airi-jp-lead"
              className="font-[var(--font-jp)] text-xs sm:text-[13px] font-semibold leading-snug"
              style={{ color: moodMeta.accentHex }}
              lang="ja"
            >
              {speech.jpLead}
            </div>

            {/* Scannable EN Insight (inline Japanese kanji auto-boosted!) */}
            <p
              data-testid="airi-en-body"
              className="text-xs sm:text-[13px] leading-relaxed text-[#dce3f0] break-words"
            >
              {renderWithBoostedKanji(speech.enBody)}
            </p>

            {/* Highlighted Compound Word Pill */}
            {speech.compoundChip && (
              <div className="pt-0.5 flex flex-wrap items-center gap-1.5">
                <span
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[7px] bg-[#38bdf8]/12 border border-[#38bdf8]/35 text-xs font-[var(--font-jp)] text-white"
                  lang="ja"
                >
                  <span className="font-semibold">{speech.compoundChip.word}</span>
                  {speech.compoundChip.reading && (
                    <span className="text-[11px] text-[#7dd3fc]">{speech.compoundChip.reading}</span>
                  )}
                </span>
              </div>
            )}
          </div>

          {/* Interactive Hint CTA Bar */}
          {!resolved && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              {hintsAllowed ? (
                <button
                  type="button"
                  data-testid="airi-ask-hint-btn"
                  data-sfx="custom"
                  disabled={!canRequestHint}
                  onClick={() => {
                    setManualMood(null);
                    onRequestHint();
                  }}
                  className={`squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border transition-all cursor-pointer disabled:opacity-40 disabled:cursor-default ${
                    speech.suggestHint && canRequestHint
                      ? 'bg-[#38bdf8]/20 hover:bg-[#38bdf8]/30 border-[#67e8f9]/65 text-white shadow-[0_0_16px_-4px_rgba(56,189,248,0.65)]'
                      : 'bg-[#38bdf8]/10 hover:bg-[#38bdf8]/20 border-[#38bdf8]/30 text-[#7dd3fc]'
                  }`}
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>
                    {revealedHints.length === 0
                      ? 'Ask Ai.ri for Hint (0/2)'
                      : revealedHints.length < maxHints
                        ? `Deeper Hint (${revealedHints.length}/${maxHints})`
                        : `All Hints Open (${maxHints}/${maxHints})`}
                  </span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono border border-[#fb7185]/35 bg-[#fb7185]/10 text-[#fda4af]">
                  <Lock className="w-3 h-3" />
                  Hard Mode · Hints Locked
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Revealed Structured Hints Stack (01 & 02 — Zero Boilerplate!) */}
      {revealedHints.length > 0 && (
        <div
          data-testid="airi-revealed-hints"
          className="rounded-[12px] border border-[#38bdf8]/25 bg-[#080b12]/90 p-3 space-y-2 animate-fade-up"
        >
          <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.14em] text-[#7dd3fc]">
            <span className="inline-flex items-center gap-1">
              <Lightbulb className="w-3 h-3" />
              Ai.ri Active Hints ({revealedHints.length} / {maxHints})
            </span>
          </div>
          <div className="space-y-1.5 text-xs leading-relaxed text-[#dce3f0]">
            {revealedHints.map((text, idx) => (
              <p
                key={idx}
                data-testid={`airi-hint-line-${idx + 1}`}
                className={idx > 0 ? 'pt-1.5 border-t border-white/[0.06]' : ''}
              >
                <span className="font-mono text-[11px] text-[#38bdf8] mr-1.5">
                  0{idx + 1}.
                </span>
                {renderWithBoostedKanji(text)}
              </p>
            ))}
          </div>
        </div>
      )}

      {/* Optional Collapsible 12-Expression Pose Previewer */}
      {poseDrawerOpen && (
        <div
          data-testid="airi-pose-drawer"
          className="pt-2 border-t border-white/[0.08] space-y-1.5 animate-fade-up"
        >
          <div className="flex items-center justify-between text-[10px] font-mono text-[#8994a9]">
            <span>Expression Preview ({outfitMeta.name})</span>
            {manualMood && (
              <button
                type="button"
                onClick={() => setManualMood(null)}
                className="text-[#7dd3fc] hover:underline cursor-pointer"
              >
                Back to Live Sync
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1">
            {AIRI_MOOD_ORDER.map((m) => {
              const info = AIRI_MOOD_META[m];
              const active = activeMood === m;
              return (
                <button
                  key={m}
                  type="button"
                  data-testid={`airi-pose-${m}`}
                  data-sfx="custom"
                  onClick={() => {
                    playSound('uiClick');
                    setManualMood(m);
                  }}
                  className={`px-2 py-0.5 rounded-[6px] text-[10px] font-[var(--font-jp)] transition-colors cursor-pointer ${
                    active
                      ? 'bg-white/15 text-white font-semibold'
                      : 'bg-white/[0.04] text-[#8f99ad] hover:text-white hover:bg-white/[0.09]'
                  }`}
                  style={active ? { color: info.accentHex } : undefined}
                  lang="ja"
                >
                  {info.shortLabel}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </aside>
  );
}
