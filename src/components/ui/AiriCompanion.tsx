import { ReactNode, useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Cpu,
  EyeOff,
  History,
  Lock,
  MessageCircle,
  Shirt,
  Sparkles,
} from 'lucide-react';
import {
  AIRI_ARCHETYPE_LABELS,
  AIRI_MAX_COACHING_STEPS,
  AIRI_MOOD_META,
  AIRI_MOOD_ORDER,
  AIRI_OUTFITS,
  AIRI_OUTFIT_ORDER,
  AiriCoachingStepNumber,
  AiriSpeechPacket,
  getAiriSpriteUrl,
} from '../../engine/airiFormula';
import {
  type AiriEngineMeta,
  type AiriResponseMode,
  type AiriThinkingState,
  formatAiriModelLabel,
} from '../../engine/airi/airiModelMeta';
import { useColorMode } from '../../engine/colorMode';
import { playSound } from '../../engine/soundEngine';
import { AiriMoodId, AiriOutfitId } from '../../types/kanji';
import GlowingEffect from './GlowingEffect';

/**
 * Highlights inline Japanese kanji/kana runs cleanly (e.g. 「内」, 「金属」, うわさ)
 * with tight baseline alignment and subtle contrast chips so punctuation never drifts
 * or creates awkward vertical gaps when the Kanji Size Boost slider is active.
 */
function renderWithBoostedKanji(text: string): ReactNode {
  const parts = text.split(/(「[^」]+」|[\u3040-\u30ff\u4e00-\u9faf\u3400-\u4dbf]+)/g);
  return parts.map((part, i) => {
    if (!part) return null;
    const isJp = /[\u3040-\u30ff\u4e00-\u9faf\u3400-\u4dbf]/.test(part);
    if (!isJp) return part;
    const isBracketed = part.startsWith('「') && part.endsWith('」');
    const inner = isBracketed ? part.slice(1, -1) : part;
    return (
      <span
        key={i}
        lang="ja"
        className={`kurogane-inline-jp inline-block font-[var(--font-jp)] font-semibold text-white align-baseline leading-tight ${
          isBracketed
            ? 'mx-[1px] px-1.5 py-[1px] rounded-[5px] bg-white/[0.08] border border-white/[0.12]'
            : 'mx-[1px]'
        }`}
      >
        {inner}
      </span>
    );
  });
}

export interface AiriCoachingNoteItem {
  step: AiriCoachingStepNumber;
  shortLabel: string;
  hintText: string;
  speech: AiriSpeechPacket;
}

interface AiriCompanionProps {
  outfit: AiriOutfitId;
  onSelectOutfit: (outfit: AiriOutfitId) => void;
  speech: AiriSpeechPacket | null;
  thinking?: AiriThinkingState | null;
  reactionNonce: number;
  coachingNotes: AiriCoachingNoteItem[];
  knowledgeBadge?: string;
  nextPromptLabel: string;
  maxHints?: number;
  hintsAllowed: boolean;
  canRequestHint: boolean;
  onRequestHint: () => void;
  canEliminateNoise?: boolean;
  onEliminateNoise?: () => void;
  eliminatedCount?: number;
  onRecallNote?: (note: AiriCoachingNoteItem) => void;
  attemptsLeft?: number;
  hasAttemptedOnce?: boolean;
  resolved?: boolean;
  sessionCount?: number;
  onOpenSessionHistory?: () => void;
  engineMeta?: AiriEngineMeta;
  responseMode?: AiriResponseMode;
  onToggleResponseMode?: () => void;
}

export function AiriCompanion({
  outfit,
  onSelectOutfit,
  speech,
  thinking = null,
  reactionNonce,
  coachingNotes,
  knowledgeBadge,
  nextPromptLabel,
  maxHints = AIRI_MAX_COACHING_STEPS,
  hintsAllowed,
  canRequestHint,
  onRequestHint,
  canEliminateNoise = false,
  onEliminateNoise,
  eliminatedCount = 0,
  onRecallNote,
  attemptsLeft,
  hasAttemptedOnce,
  resolved,
  sessionCount = 0,
  onOpenSessionHistory,
  engineMeta,
  responseMode = 'gemini',
  onToggleResponseMode,
}: AiriCompanionProps) {
  const { resolvedTheme } = useColorMode();
  const isLight = resolvedTheme === 'light';

  const [manualMood, setManualMood] = useState<AiriMoodId | null>(null);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [poseDrawerOpen, setPoseDrawerOpen] = useState(false);

  const isThinking = Boolean(thinking?.active);
  const activeMood: AiriMoodId =
    manualMood ?? (isThinking ? 'neural_sync' : speech?.mood ?? 'idle_deadpan');
  const moodMeta = AIRI_MOOD_META[activeMood];
  const outfitMeta = AIRI_OUTFITS[outfit];
  const archetypeMeta = AIRI_ARCHETYPE_LABELS[speech?.archetype ?? 'origami'];
  const spriteUrl = getAiriSpriteUrl(outfit, activeMood);
  const showHoloRing =
    isThinking ||
    activeMood === 'neural_sync' ||
    activeMood === 'kanji_sketch' ||
    activeMood === 'noise_dismiss' ||
    activeMood === 'solemn_vow' ||
    activeMood === 'explain_holo' ||
    activeMood === 'sparkle_surge' ||
    activeMood === 'tactical_alert';

  const primaryLabel = formatAiriModelLabel(engineMeta?.primaryModel);
  const activeLabel = formatAiriModelLabel(engineMeta?.activeModel || engineMeta?.primaryModel);
  const isGeminiModeActive = Boolean(engineMeta?.serverConfigured) && responseMode === 'gemini';
  const showCoachingCardSection =
    coachingNotes.length > 0 || Boolean(isThinking && thinking?.pendingStep);
  const isHintLoading = Boolean(isThinking && thinking?.pendingStep);

  // Preload active outfit's core expressions so pose swaps NEVER flash blank!
  useEffect(() => {
    const coreMoods: AiriMoodId[] = [
      'idle_deadpan',
      'neural_sync',
      'thinking_scan',
      'kanji_sketch',
      'explain_holo',
      'shared_memory',
      'noise_dismiss',
      'quiet_sigh',
      'solemn_vow',
      'curious_tilt',
      'deadpan_tease',
      'tactical_alert',
    ];
    coreMoods.forEach((m) => {
      const img = new Image();
      img.src = getAiriSpriteUrl(outfit, m);
    });
  }, [outfit]);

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

      {/* Compact Identity, Personal Knowledge Tracker & Controls Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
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
          {knowledgeBadge && (
            <span
              data-testid="airi-knowledge-badge"
              className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-white/[0.05] border border-white/[0.10] text-[#b4bfd2] shrink-0"
            >
              {knowledgeBadge}
            </span>
          )}
          {engineMeta?.serverConfigured && onToggleResponseMode ? (
            <button
              type="button"
              data-testid="airi-mode-toggle"
              data-sfx="custom"
              aria-pressed={isGeminiModeActive}
              onClick={() => {
                playSound('uiClick');
                onToggleResponseMode();
              }}
              title={
                isGeminiModeActive
                  ? engineMeta.usedFallbackModel
                    ? `Live Gemini mode (${activeLabel} fallback from ${primaryLabel} · reason: ${engineMeta.reason}). Thinking: ${engineMeta.thinkingLevel}. Click to switch to Offline Mode.`
                    : `Live ${activeLabel} active (Thinking: ${engineMeta.thinkingLevel}${
                        engineMeta.lastLatencyMs
                          ? ` · ${engineMeta.cached ? 'cached' : `${engineMeta.lastLatencyMs}ms`}`
                          : ''
                      }). Click to toggle Offline Mode.`
                  : `Offline compositional engine active (0ms). Click to switch back to Live ${primaryLabel}.`
              }
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9px] font-mono uppercase tracking-wider border transition-all cursor-pointer shrink-0 ${
                isGeminiModeActive
                  ? engineMeta.usedFallbackModel
                    ? 'bg-amber-400/12 hover:bg-amber-400/20 border-amber-400/40 text-amber-200'
                    : 'bg-[#38bdf8]/15 hover:bg-[#38bdf8]/25 border-[#38bdf8]/45 text-[#7dd3fc]'
                  : 'bg-white/[0.05] hover:bg-white/[0.11] border-white/[0.14] text-[#a5b0c4] hover:text-white'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  isThinking
                    ? 'bg-[#67e8f9] animate-pulse'
                    : isGeminiModeActive
                      ? engineMeta.usedFallbackModel
                        ? 'bg-amber-300'
                        : 'bg-[#38bdf8]'
                      : 'bg-[#64748b]'
                }`}
              />
              <span data-testid="airi-engine-status">
                {isGeminiModeActive
                  ? engineMeta.usedFallbackModel
                    ? `${activeLabel} (Fallback)`
                    : activeLabel
                  : 'Offline Mode'}
              </span>
            </button>
          ) : (
            <span
              data-testid="airi-engine-status"
              title={
                engineMeta?.serverStatus === 'checking'
                  ? 'Checking server Gemini availability...'
                  : engineMeta?.reason === 'missing_api_key'
                    ? `Offline compositional engine active (GEMINI_API_KEY not configured in .env; target model: ${primaryLabel})`
                    : `Offline compositional engine active (${engineMeta?.reason ?? 'local'})`
              }
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-mono uppercase tracking-wider bg-white/[0.04] border border-white/[0.09] text-[#7c869b] shrink-0"
            >
              <Cpu className="w-2.5 h-2.5 shrink-0" />
              <span>
                {engineMeta?.serverStatus === 'checking' ? 'Syncing Engine' : 'Offline Engine'}
              </span>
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

      {/* Expandable 7-Outfit Wardrobe Strip */}
      {wardrobeOpen && (
        <div
          data-testid="airi-outfit-bar"
          className="grid grid-cols-4 sm:grid-cols-7 gap-1 p-1 rounded-[10px] bg-black/50 border border-white/[0.09] animate-fade-up"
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
                title={`${meta.name}: ${meta.tagline}`}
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

      {/* Main Split: Frameless High-Res Chibi (Left) + Persistent Conversational Bubble (Right) */}
      <div className="flex flex-col sm:flex-row items-center sm:items-start gap-3.5 sm:gap-4">
        {/* Frameless Mode-2.0-Style Chibi Stage (scales smoothly with Chibi Size slider!) */}
        <div className="relative shrink-0 flex flex-col items-center select-none pt-1">
          <div
            className="relative flex items-center justify-center transition-[width,height] duration-200"
            style={{
              width: 'clamp(132px, calc(10.75rem * var(--kurogane-chibi-scale, 1)), 340px)',
              height: 'clamp(132px, calc(10.75rem * var(--kurogane-chibi-scale, 1)), 340px)',
            }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-1 rounded-full blur-xl transition-colors duration-300"
              style={{ background: moodMeta.auraColor }}
            />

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
              src={spriteUrl}
              decoding="sync"
              alt={`Ai.ri Shirokami chibi (${outfitMeta.name}, ${moodMeta.jpLabel})`}
              data-testid="airi-chibi-img"
              data-reaction-nonce={reactionNonce}
              data-airi-thinking={isThinking ? 'true' : 'false'}
              className={`relative z-10 w-full h-full object-contain pointer-events-none ${
                isThinking ? 'airi-anim-thinking-live' : moodMeta.animClass
              }`}
              style={
                isThinking
                  ? undefined
                  : {
                      filter:
                        'drop-shadow(0 0 1.2px rgba(224, 242, 254, 0.35)) drop-shadow(0 12px 18px rgba(0, 0, 0, 0.72))',
                    }
              }
            />

            {isThinking ? (
              <div
                data-testid="airi-thinking-bubble"
                aria-live="polite"
                className="airi-thinking-bubble-float pointer-events-none absolute z-20 -top-2 -right-2 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#07111e]/92 border border-[#38bdf8]/45 shadow-[0_6px_18px_-6px_rgba(56,189,248,0.55)]"
              >
                <span
                  className="font-[var(--font-jp)] text-[10px] font-semibold tracking-wide text-[#bae6fd]"
                  lang="ja"
                >
                  {thinking?.bubbleJp || '……解析中'}
                </span>
                <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                  <span className="airi-think-dot" />
                  <span className="airi-think-dot" />
                  <span className="airi-think-dot" />
                </span>
              </div>
            ) : (
              <span
                aria-hidden="true"
                className="chibi-emote-drift pointer-events-none absolute z-20 -top-1.5 -right-1 font-[var(--font-jp)] text-[10px] font-bold tracking-wide px-1.5 py-0.5 rounded-full bg-black/75 border border-white/10 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]"
                style={{ color: moodMeta.accentHex }}
                lang="ja"
              >
                {moodMeta.emoteJp}
              </span>
            )}
          </div>

          <div
            aria-hidden="true"
            className="h-2 -mt-1.5 rounded-full bg-black/60 blur-[4px] pointer-events-none transition-[width] duration-200"
            style={{
              width: 'clamp(76px, calc(6.2rem * var(--kurogane-chibi-scale, 1)), 170px)',
            }}
          />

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
            <span>{manualMood ? `Pose: ${moodMeta.shortLabel}` : `${AIRI_MOOD_ORDER.length} Poses`}</span>
            {poseDrawerOpen ? (
              <ChevronUp className="w-3 h-3" />
            ) : (
              <ChevronDown className="w-3 h-3" />
            )}
          </button>
        </div>

        {/* Persistent Speech Bubble & Conversational Coaching Controls */}
        <div className="min-w-0 flex-1 w-full space-y-2.5">
          <div
            data-testid="airi-speech-bubble"
            data-airi-outcome={isThinking ? 'thinking' : speech?.reactionOutcome ?? 'neutral'}
            data-airi-thinking={isThinking ? 'true' : 'false'}
            className={`rounded-[14px] border p-3.5 space-y-2 transition-all duration-200 ${
              isLight ? 'bg-slate-50/90' : 'bg-[#0a0d14]/92'
            } ${
              isThinking
                ? 'border-[#38bdf8]/45 shadow-[0_0_22px_-12px_rgba(56,189,248,0.5)]'
                : speech?.reactionOutcome === 'correct'
                  ? 'border-[#2ec486]/50 shadow-[0_0_20px_-10px_rgba(46,196,134,0.45)]'
                  : speech?.reactionOutcome === 'wrong'
                    ? 'border-[#fb7185]/45 shadow-[0_0_20px_-10px_rgba(251,113,133,0.4)]'
                    : speech?.reactionOutcome === 'partial'
                      ? 'border-[#38bdf8]/50 shadow-[0_0_20px_-10px_rgba(56,189,248,0.4)]'
                      : moodMeta.borderClass
            }`}
          >
            {/* Telemetry Tag & Archetype */}
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span
                data-testid="airi-context-tag"
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border"
                style={{
                  borderColor: `${isThinking ? '#38bdf8' : moodMeta.accentHex}45`,
                  backgroundColor: `${isThinking ? '#38bdf8' : moodMeta.accentHex}14`,
                  color: isThinking ? '#7dd3fc' : moodMeta.accentHex,
                }}
              >
                <Sparkles className={`w-2.5 h-2.5 shrink-0 ${isThinking ? 'animate-pulse' : ''}`} />
                {isThinking ? thinking?.tag || 'Thinking' : speech?.tag || 'Observing'}
              </span>
              <span
                className="text-[10px] font-mono opacity-80"
                style={{ color: isThinking ? '#7dd3fc' : archetypeMeta.color }}
              >
                {isThinking
                  ? primaryLabel
                  : hasAttemptedOnce && !resolved && typeof attemptsLeft === 'number'
                    ? `${attemptsLeft} left`
                    : archetypeMeta.name}
              </span>
            </div>

            {isThinking ? (
              /* Composed In-Character Thinking State (NEVER flashes offline text first!) */
              <div
                data-testid="airi-thinking-box"
                className="space-y-2.5 py-0.5 animate-fade-up"
                role="status"
                aria-live="polite"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="font-[var(--font-jp)] text-xs sm:text-[13px] font-semibold leading-snug text-[#7dd3fc]"
                    lang="ja"
                  >
                    {thinking?.leadJp || '……確認中。'}
                  </span>
                  <span className="inline-flex items-center gap-1" aria-hidden="true">
                    <span className="airi-think-dot" />
                    <span className="airi-think-dot" />
                    <span className="airi-think-dot" />
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#94a3b8]">
                  {thinking?.cueEn || 'Reading the active board quietly.'}
                </p>
                <div className="space-y-1.5 pt-0.5" aria-hidden="true">
                  <div className="h-2 w-[88%] rounded-full airi-shimmer-bar" />
                  <div className="h-2 w-[64%] rounded-full airi-shimmer-bar" />
                </div>
              </div>
            ) : speech ? (
              /* Inner Speech Content keyed on reactionNonce -> subtle fade pulse while chibi NEVER flickers! */
              <div key={reactionNonce} className="space-y-2 animate-fade-up">
                {/* JP Mother-Baseline Line */}
                <div
                  data-testid="airi-jp-lead"
                  className="font-[var(--font-jp)] text-xs sm:text-[13px] font-semibold leading-snug"
                  style={{ color: moodMeta.accentHex }}
                  lang="ja"
                >
                  {speech.jpLead}
                </div>

                {/* Scannable EN Dialogue (clean baseline-aligned inline kanji!) */}
                <p
                  data-testid="airi-en-body"
                  className="text-xs sm:text-[13px] leading-[1.65] text-[#dce3f0] break-words"
                >
                  {renderWithBoostedKanji(speech.enBody)}
                </p>

                {/* Dedicated, Evenly Aligned Next-Meaning Callout Block (Multi-Meaning Single-Choice Flow!) */}
                {speech.nextTileCue && (
                  <div
                    data-testid="airi-next-tile-cue"
                    className="rounded-[10px] border border-[#38bdf8]/25 bg-[#0d1422]/85 px-3 py-2.5 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#7dd3fc] font-semibold">
                        {speech.nextTileCue.label}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-semibold bg-[#38bdf8]/12 border border-[#38bdf8]/30 text-[#bae6fd]">
                        {speech.nextTileCue.relationBadge}
                      </span>
                    </div>
                    <p className="text-xs leading-[1.6] text-[#cbd5e1] break-words">
                      {renderWithBoostedKanji(speech.nextTileCue.text)}
                    </p>
                  </div>
                )}

                {/* Highlighted Compound Word Pill */}
                {speech.compoundChip && (
                  <div className="pt-0.5 flex flex-wrap items-center gap-1.5">
                    <span
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-[#38bdf8]/10 border border-[#38bdf8]/30 text-xs font-[var(--font-jp)] text-white"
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
            ) : null}
          </div>

          {/* Interactive Conversational "Talk to Ai.ri" CTA + Optional Noise Filter + Recall Tabs */}
          {!resolved && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {hintsAllowed ? (
                  <>
                    <button
                      type="button"
                      data-testid="airi-ask-hint-btn"
                      data-sfx="custom"
                      disabled={!canRequestHint || isHintLoading}
                      onClick={() => {
                        setManualMood(null);
                        onRequestHint();
                      }}
                      className={`squircle-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border transition-all cursor-pointer disabled:opacity-45 disabled:cursor-default ${
                        speech?.isLastAttemptStandout && canRequestHint
                          ? 'bg-[#f59e0b]/20 hover:bg-[#f59e0b]/30 border-[#fbbf24]/70 text-white shadow-[0_0_18px_-4px_rgba(245,158,11,0.65)]'
                          : speech?.suggestHint && canRequestHint
                            ? 'bg-[#38bdf8]/22 hover:bg-[#38bdf8]/32 border-[#67e8f9]/70 text-white shadow-[0_0_18px_-4px_rgba(56,189,248,0.68)]'
                            : 'bg-[#38bdf8]/12 hover:bg-[#38bdf8]/22 border-[#38bdf8]/35 text-[#7dd3fc]'
                      }`}
                    >
                      <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{isHintLoading ? 'Composing clue...' : nextPromptLabel}</span>
                      <span className="font-mono text-[10px] opacity-80">
                        ({coachingNotes.length}/{maxHints})
                      </span>
                    </button>

                    {onEliminateNoise && (
                      <button
                        type="button"
                        data-testid="airi-eliminate-noise-btn"
                        data-sfx="custom"
                        disabled={!canEliminateNoise}
                        title="Ask Ai.ri to clear 1 to 2 wrong choices and explain why they do not fit"
                        onClick={() => {
                          setManualMood(null);
                          onEliminateNoise();
                        }}
                        className="squircle-btn inline-flex items-center gap-1 px-2.5 py-2 text-[11px] font-medium border bg-white/[0.04] hover:bg-white/[0.10] border-white/[0.12] text-[#b4bfd2] hover:text-white transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-default"
                      >
                        <EyeOff className="w-3.5 h-3.5 text-[#7dd3fc] shrink-0" />
                        <span>
                          {eliminatedCount > 0 ? `Rule out more` : 'Rule out noise'}
                        </span>
                      </button>
                    )}
                  </>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono border border-[#fb7185]/35 bg-[#fb7185]/10 text-[#fda4af]">
                    <Lock className="w-3 h-3" />
                    Hard Mode · Coaching Locked
                  </span>
                )}
              </div>

              {/* Quick Recall Tabs so nothing Ai.ri said is EVER lost! */}
              {coachingNotes.length > 1 && onRecallNote && (
                <div className="flex items-center gap-1">
                  {coachingNotes.map((note) => {
                    const isViewing = !isThinking && speech?.enBody === note.hintText;
                    return (
                      <button
                        key={note.step}
                        type="button"
                        data-testid={`airi-recall-step-${note.step}`}
                        data-sfx="custom"
                        title={`Re-read Step ${note.step}: ${note.shortLabel}`}
                        onClick={() => {
                          playSound('uiClick');
                          setManualMood(null);
                          onRecallNote(note);
                        }}
                        className={`px-2 py-1 rounded-[7px] text-[10px] font-mono border transition-colors cursor-pointer ${
                          isViewing
                            ? 'bg-[#38bdf8]/20 border-[#38bdf8]/55 text-white font-semibold'
                            : 'bg-white/[0.04] hover:bg-white/[0.10] border-white/[0.10] text-[#9aa5ba] hover:text-white'
                        }`}
                      >
                        {note.step}·{note.shortLabel}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Persistent Structured Coaching Notes (Clean, Distinct, Scannable Clue Cards + Shimmer Loading Skeleton!) */}
      {showCoachingCardSection && (
        <div
          data-testid="airi-revealed-hints"
          className="rounded-[12px] border border-[#38bdf8]/22 bg-[#080b12]/90 p-3 space-y-2.5 animate-fade-up"
        >
          <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.14em] text-[#7dd3fc]">
            <span className="inline-flex items-center gap-1.5">
              <MessageCircle className="w-3 h-3" />
              Ai.ri Coaching Notes ({coachingNotes.length} / {maxHints})
            </span>
          </div>
          <div className="space-y-2">
            {coachingNotes.map((note) => (
              <div
                key={note.step}
                data-testid={`airi-hint-line-${note.step}`}
                className="rounded-[10px] border border-white/[0.07] bg-white/[0.025] px-3 py-2.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#38bdf8]/12 border border-[#38bdf8]/28 text-[#7dd3fc] font-semibold">
                    Step {note.step} · {note.shortLabel}
                  </span>
                  {note.speech.compoundChip && (
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-white/[0.05] border border-white/[0.10] text-[11px] font-[var(--font-jp)] text-white"
                      lang="ja"
                    >
                      <span className="font-semibold">{note.speech.compoundChip.word}</span>
                      {note.speech.compoundChip.reading && (
                        <span className="text-[#7dd3fc] text-[10px]">
                          {note.speech.compoundChip.reading}
                        </span>
                      )}
                    </span>
                  )}
                </div>
                <p className="text-xs leading-[1.65] text-[#dce3f0] break-words">
                  {renderWithBoostedKanji(note.hintText)}
                </p>
              </div>
            ))}

            {isHintLoading && thinking?.pendingStep && (
              <div
                data-testid="airi-hint-loading-card"
                className="rounded-[10px] border border-[#38bdf8]/30 bg-[#0b1320]/80 px-3 py-2.5 space-y-2 animate-fade-up"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#38bdf8]/15 border border-[#38bdf8]/35 text-[#7dd3fc] font-semibold">
                    Step {thinking.pendingStep} · {thinking.pendingStepLabel || 'Preparing'}
                  </span>
                  <span className="inline-flex items-center gap-1" aria-hidden="true">
                    <span className="airi-think-dot" />
                    <span className="airi-think-dot" />
                    <span className="airi-think-dot" />
                  </span>
                </div>
                <div className="space-y-1.5" aria-hidden="true">
                  <div className="h-2 w-[90%] rounded-full airi-shimmer-bar" />
                  <div className="h-2 w-[62%] rounded-full airi-shimmer-bar" />
                </div>
              </div>
            )}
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
