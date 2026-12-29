import React, { useEffect, useMemo } from 'react';
import { Sparkles, Volume2, X } from 'lucide-react';
import { getKanjiByChar } from '../../data/kanjiCatalog';
import { getAiriSpriteUrl } from '../../engine/airiFormula';
import { evaluateLiveKanjiAura3, loadAura2CardTuning } from '../../engine/aura2Engine';
import {
  CONDENSED_ESSENCE_ORDER,
  CONDENSED_ESSENCES,
  createTierMap,
  EVOLUTION_TIERS,
  type EssenceId,
  type EvolutionTier,
} from '../../engine/auraEssencePrototype';
import type { AiriMoodId, AiriOutfitId, KanjiProgress } from '../../types/kanji';
import { speakAiriVoice } from '../../utils/japaneseSpeech';
import { AuraEvolutionCard, type AuraEvolutionCardProps } from './AuraEvolutionCard';

export const AURA3_ANNOUNCED_STORAGE_KEY = 'kurogane_aura3_announced_v1';

export interface Aura3MilestoneEvent {
  /** Deduplication key: `${char}:${auraId}:${tier}` */
  key: string;
  char: string;
  auraId: EssenceId;
  tier: EvolutionTier;
  earnedAt: number;
  retentionSpanDays: number;
  isHistoricalPreserved: boolean;
  reasonLine: string;
  jpSpokenLine: string;
  mood: AiriMoodId;
  voisonaPresetId: 'rare_praise' | 'calm_correct' | 'gentle_care' | 'default_deadpan';
  formulaSummary: string;
}

export function makeAura3MilestoneKey(char: string, auraId: EssenceId, tier: number): string {
  return `${char}:${auraId}:${tier}`;
}

/**
 * Only genuinely rare evolutions trigger a ceremony (never routine answers).
 * - First Hibiki awakening (T1+)
 * - Any T3, T4, or T5 evolution
 * - Any Celestial awakening (T1+)
 * - Any Eclipse Kintsugi recovery milestone (T1+ with verified struggle origin)
 */
export function isRareAura3Milestone(
  auraId: EssenceId,
  tier: EvolutionTier,
  prevTier: EvolutionTier,
  progress?: KanjiProgress
): boolean {
  if (tier <= prevTier || tier <= 0) return false;
  if (auraId === 'celestial') return true;
  if (auraId === 'hibiki' && prevTier === 0 && tier >= 1) return true;
  if (auraId === 'eclipse' && progress?.aura3?.eclipse.verifiedStruggleOrigin) return true;
  if (tier >= 3) return true;
  return false;
}

export function loadAnnouncedAura3Milestones(): Set<string> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return new Set();
    const raw = window.localStorage.getItem(AURA3_ANNOUNCED_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((x): x is string => typeof x === 'string'));
  } catch {
    return new Set();
  }
}

export function saveAnnouncedAura3Milestones(keys: Set<string>): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const entries = Array.from(keys).slice(-600);
    window.localStorage.setItem(AURA3_ANNOUNCED_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota or private-mode failures
  }
}

function stripEmDashes(text: string): string {
  return text.replace(/—/g, ', ').replace(/\s{2,}/g, ' ').trim();
}

export function buildAura3MilestoneNarrative(
  char: string,
  auraId: EssenceId,
  tier: EvolutionTier,
  retentionSpanDays: number,
  formulaSummary: string,
  progress?: KanjiProgress
): Pick<Aura3MilestoneEvent, 'reasonLine' | 'jpSpokenLine' | 'mood' | 'voisonaPresetId'> {
  const def = CONDENSED_ESSENCES[auraId];
  const spanDays = Math.max(0, Math.round(retentionSpanDays));
  const spanText =
    spanDays >= 365
      ? `across ${spanDays} days (over one full year)`
      : spanDays >= 30
        ? `across ${spanDays} days`
        : spanDays >= 2
          ? `across ${spanDays} days`
          : 'from verified independent evidence';

  if (auraId === 'eclipse') {
    const misses = progress?.aura3?.eclipse.struggleMissPeak ?? 0;
    const cleans = progress?.aura3?.eclipse.postStruggleCleanCount ?? 0;
    return {
      mood: 'solemn_vow',
      voisonaPresetId: 'gentle_care',
      jpSpokenLine: `「${char}」の金環蝕が刻まれた。崩れた記録を、自分の手で繋ぎ直したね。`,
      reasonLine: stripEmDashes(
        `AI.RI: Eclipse T${tier} forged on 「${char}」. ${
          misses > 0
            ? `You overcame a peak struggle of ${misses} misses with ${cleans} clean post-struggle recall${cleans === 1 ? '' : 's'} ${spanText}.`
            : `Verified Kintsugi recovery earned ${spanText}.`
        }`
      ),
    };
  }

  if (auraId === 'celestial') {
    return {
      mood: 'shared_memory',
      voisonaPresetId: 'rare_praise',
      jpSpokenLine: `「${char}」に天極が宿った。積み上げた全ての技能が、ひとつに響いている。`,
      reasonLine: stripEmDashes(
        `AI.RI: Celestial T${tier} awakened on 「${char}」 ${spanText}. Balanced synthesis across meaning, reading, context, production, comprehension, and retention.`
      ),
    };
  }

  if (auraId === 'hibiki' && tier === 1) {
    return {
      mood: 'reluctant_praise',
      voisonaPresetId: 'calm_correct',
      jpSpokenLine: `「${char}」の響が目を覚ました。文字に頼らず、音だけで掴めたね。`,
      reasonLine: stripEmDashes(
        `AI.RI: First Hibiki (響) listening milestone on 「${char}」. You recognized this kanji strictly by ear with transcript hidden.`
      ),
    };
  }

  if (tier >= 5) {
    return {
      mood: 'shared_memory',
      voisonaPresetId: 'rare_praise',
      jpSpokenLine: `「${char}」の${def.jpName}が極光に到達した。一年分の記憶は、本物だ。`,
      reasonLine: stripEmDashes(
        `AI.RI: ${def.name} (${def.jpName}) reached Apex T5 on 「${char}」 ${spanText}. Permanent year-long mastery recorded. ${formulaSummary}`
      ),
    };
  }

  return {
    mood: 'reluctant_praise',
    voisonaPresetId: 'rare_praise',
    jpSpokenLine: `「${char}」の${def.jpName}が、次の段階へ進んだ。静かに、でも確実に強くなっている。`,
    reasonLine: stripEmDashes(
      `AI.RI: ${def.name} (${def.jpName}) evolved to T${tier} on 「${char}」 ${spanText}. ${formulaSummary}`
    ),
  };
}

/**
 * Compares previous earned Aura 3.0 tiers against the updated progress map and
 * returns newly unlocked RARE milestones that have not been announced yet.
 */
export function detectRareAura3Milestones(
  prevTiersByChar: Record<string, Partial<Record<EssenceId, EvolutionTier>>>,
  nextProgressMap: Record<string, KanjiProgress>,
  announcedKeys: Set<string>,
  nowMs: number = Date.now()
): Aura3MilestoneEvent[] {
  const discovered: Aura3MilestoneEvent[] = [];

  for (const [char, prog] of Object.entries(nextProgressMap)) {
    if (!prog) continue;
    const prevTiers = prevTiersByChar[char];
    if (!prevTiers) continue; // Only fire for transitions observed on an already-snapshotted kanji

    const eval3 = evaluateLiveKanjiAura3(char, prog);
    for (const auraId of CONDENSED_ESSENCE_ORDER) {
      const nextTier = eval3.tiers[auraId];
      const prevTier = (prevTiers[auraId] ?? 0) as EvolutionTier;
      const detail = eval3.details[auraId];
      if (detail.isHistoricalPreserved) continue; // Never celebrate backfilled legacy preservation
      if (!isRareAura3Milestone(auraId, nextTier, prevTier, prog)) continue;

      const key = makeAura3MilestoneKey(char, auraId, nextTier);
      if (announcedKeys.has(key)) continue;

      const narrative = buildAura3MilestoneNarrative(
        char,
        auraId,
        nextTier,
        detail.retentionSpanDays,
        detail.formulaSummary,
        prog
      );

      discovered.push({
        key,
        char,
        auraId,
        tier: nextTier,
        earnedAt: prog.aura3?.peakEarnedAt?.[auraId] ?? nowMs,
        retentionSpanDays: detail.retentionSpanDays,
        isHistoricalPreserved: false,
        formulaSummary: stripEmDashes(detail.formulaSummary),
        ...narrative,
      });
    }
  }

  return discovered.sort((a, b) => b.tier - a.tier || (a.auraId === 'celestial' ? -1 : 1));
}

export function snapshotEarnedAura3Tiers(
  progressMap: Record<string, KanjiProgress>
): Record<string, Partial<Record<EssenceId, EvolutionTier>>> {
  const snap: Record<string, Partial<Record<EssenceId, EvolutionTier>>> = {};
  for (const [char, prog] of Object.entries(progressMap)) {
    if (!prog) continue;
    const eval3 = evaluateLiveKanjiAura3(char, prog);
    const map: Partial<Record<EssenceId, EvolutionTier>> = {};
    for (const id of CONDENSED_ESSENCE_ORDER) {
      if (eval3.tiers[id] > 0) map[id] = eval3.tiers[id];
    }
    snap[char] = map;
  }
  return snap;
}

interface AuraMilestoneCelebrationOverlayProps {
  milestone: Aura3MilestoneEvent;
  queuedCount?: number;
  airiOutfit?: AiriOutfitId;
  onInspectInGallery?: (char: string, auraId: EssenceId) => void;
  onDismiss: () => void;
}

/**
 * Rare Aura 3.0 Milestone Ceremony Overlay.
 * Pitch-black #050506 obsidian theater with tailored Aura-colored sparks (never party confetti),
 * interactive AuraEvolutionCard, evidence-grounded AI.RI line, and VoiSona 雨衣 (Ui) playback.
 */
export const AuraMilestoneCelebrationOverlay: React.FC<AuraMilestoneCelebrationOverlayProps> = ({
  milestone,
  queuedCount = 0,
  airiOutfit = 'tactical_operator',
  onInspectInGallery,
  onDismiss,
}) => {
  const def = CONDENSED_ESSENCES[milestone.auraId];
  const tierMeta = EVOLUTION_TIERS[milestone.tier];
  const kanjiEntry = useMemo(() => getKanjiByChar(milestone.char), [milestone.char]);
  const tuning = useMemo(() => loadAura2CardTuning(), []);

  // Deterministic Aura-tinted radial burst sparks (not party confetti!)
  const sparks = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => {
        const angle = (i / 18) * Math.PI * 2;
        const radius = 128 + (i % 3) * 42;
        return {
          id: i,
          x: Math.cos(angle) * radius,
          y: Math.sin(angle) * radius,
          size: i % 3 === 0 ? 4.5 : 3,
          delay: (i % 6) * 0.14,
          color: i % 2 === 0 ? def.primaryHex : def.secondaryHex,
        };
      }),
    [def.primaryHex, def.secondaryHex]
  );

  // Trigger VoiSona 雨衣 (Ui) voice playback respecting global volume / mute settings
  useEffect(() => {
    const timer = window.setTimeout(() => {
      speakAiriVoice(milestone.jpSpokenLine, {
        emotion:
          milestone.mood === 'solemn_vow'
            ? 'whisper'
            : milestone.mood === 'shared_memory'
              ? 'happy'
              : 'normal',
        voisonaPresetId: milestone.voisonaPresetId,
      });
    }, 320);
    return () => window.clearTimeout(timer);
  }, [milestone.key, milestone.jpSpokenLine, milestone.mood, milestone.voisonaPresetId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault();
        onDismiss();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onDismiss]);

  const cardExtraProps = {
    detailLevel: 'inspect',
    audioActive: milestone.auraId === 'hibiki',
  } as Partial<AuraEvolutionCardProps>;

  return (
    <div
      data-testid="aura3-milestone-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`Aura Milestone: ${def.name} T${milestone.tier} on ${milestone.char}`}
      onClick={onDismiss}
      className="fixed inset-0 z-[210] flex items-center justify-center p-4 bg-[#050506]/90 backdrop-blur-xl animate-fade-up"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-xl rounded-[18px] border border-white/[0.14] bg-[#050506] text-white max-h-[94dvh] overflow-y-auto overflow-x-hidden p-6 sm:p-8 shadow-2xl animate-pop"
        style={{
          boxShadow: `0 0 110px -24px ${def.primaryHex}66, inset 0 1px 0 rgba(255,255,255,0.14)`,
        }}
      >
        {/* Top & bottom precision aura hairlines */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-8 h-[2px]"
          style={{
            background: `linear-gradient(90deg, transparent, ${def.primaryHex}, ${def.secondaryHex}, transparent)`,
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 inset-x-10 h-[1px]"
          style={{
            background: `linear-gradient(90deg, transparent, ${def.primaryHex}80, transparent)`,
          }}
        />

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Close Aura milestone celebration"
          className="absolute top-4 right-4 p-1.5 rounded-lg text-[#a1a1aa] hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="text-center space-y-1.5">
          <div
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border font-mono text-[10px] uppercase tracking-[0.18em]"
            style={{
              borderColor: `${def.primaryHex}55`,
              backgroundColor: `${def.primaryHex}16`,
              color: def.secondaryHex,
            }}
          >
            <Sparkles className="w-3 h-3" style={{ color: def.primaryHex }} />
            <span>Rare Aura 3.0 Milestone · Permanent Record</span>
          </div>
          <h2 className="font-[var(--font-display)] text-2xl sm:text-3xl font-bold tracking-tight">
            {def.name}{' '}
            <span className="font-[var(--font-jp)] font-normal opacity-80" lang="ja">
              {def.jpName}
            </span>
          </h2>
          <p className="text-xs font-mono text-[#a1a1aa]">
            T{milestone.tier} · {tierMeta.name} ({tierMeta.jpName})
            {milestone.retentionSpanDays >= 1 ? ` · ${Math.round(milestone.retentionSpanDays)}d span` : ''}
            {kanjiEntry ? ` · ${kanjiEntry.meaning}` : ''}
          </p>
        </div>

        {/* Center Artifact Card + Tailored Aura-Colored Sparks */}
        <div className="relative my-6 flex items-center justify-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute w-64 h-64 rounded-full blur-3xl opacity-30"
            style={{
              background: `radial-gradient(circle, ${def.primaryHex}, transparent 72%)`,
            }}
          />
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
            {sparks.map((s) => (
              <span
                key={s.id}
                className="aura-twinkle absolute rounded-full"
                style={{
                  width: s.size,
                  height: s.size,
                  backgroundColor: s.color,
                  boxShadow: `0 0 10px ${s.color}`,
                  transform: `translate(${s.x}px, ${s.y}px)`,
                  animationDelay: `${s.delay}s`,
                }}
              />
            ))}
          </div>

          <div className="relative z-10">
            <AuraEvolutionCard
              char={milestone.char}
              meaning={kanjiEntry?.meaning ?? ''}
              reading={kanjiEntry?.kun[0] ?? kanjiEntry?.on[0] ?? ''}
              tiers={createTierMap({ [milestone.auraId]: milestone.tier })}
              tuning={tuning}
              upgradeBurstKey={milestone.earnedAt}
              width={216}
              height={270}
              {...cardExtraProps}
            />
          </div>
        </div>

        {/* Evidence-Grounded AI.RI Companion Panel */}
        <div className="rounded-[14px] border border-white/[0.10] bg-[#0a0a0f] p-4 flex items-center gap-3.5">
          <img
            src={getAiriSpriteUrl(airiOutfit, milestone.mood)}
            alt="AI.RI milestone companion"
            className="w-16 h-16 object-contain shrink-0 airi-anim-idle"
          />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-[var(--font-jp)] text-xs font-semibold text-white" lang="ja">
                AI.RI · 白神 アイリ
              </span>
              <button
                type="button"
                data-sfx="custom"
                onClick={() =>
                  speakAiriVoice(milestone.jpSpokenLine, {
                    emotion:
                      milestone.mood === 'solemn_vow'
                        ? 'whisper'
                        : milestone.mood === 'shared_memory'
                          ? 'happy'
                          : 'normal',
                    voisonaPresetId: milestone.voisonaPresetId,
                    force: true,
                  })
                }
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-white/[0.14] text-[10px] font-mono text-[#cbd5e1] hover:text-white hover:bg-white/[0.08] cursor-pointer"
              >
                <Volume2 className="w-3 h-3" />
                Replay
              </button>
            </div>
            <p className="font-[var(--font-jp)] text-xs" style={{ color: def.secondaryHex }} lang="ja">
              {milestone.jpSpokenLine}
            </p>
            <p className="text-xs text-[#cbd5e1] leading-relaxed">{milestone.reasonLine}</p>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5">
          {onInspectInGallery ? (
            <button
              type="button"
              onClick={() => {
                onInspectInGallery(milestone.char, milestone.auraId);
                onDismiss();
              }}
              className="px-4 py-2.5 rounded-xl border border-white/[0.16] bg-white/[0.05] hover:bg-white/[0.12] text-xs font-medium text-white cursor-pointer transition-colors"
            >
              Inspect in Aura Gallery
            </button>
          ) : (
            <span className="text-[11px] font-mono text-[#7c869b]">
              Permanent milestone saved locally
            </span>
          )}

          <button
            type="button"
            data-testid="aura3-milestone-dismiss-btn"
            onClick={onDismiss}
            className="px-5 py-2.5 rounded-xl text-xs font-semibold text-black cursor-pointer transition-all hover:brightness-110"
            style={{ backgroundColor: def.primaryHex }}
          >
            {queuedCount > 0 ? `Next Milestone (${queuedCount} left)` : 'Continue'}
          </button>
        </div>
      </div>
    </div>
  );
};
