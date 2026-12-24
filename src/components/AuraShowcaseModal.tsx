import { useEffect, useMemo, useState } from 'react';
import { Brain, Sparkles, X } from 'lucide-react';
import { ALL_KANJI } from '../data/kanjiCatalog';
import {
  AURA2_CLASS_SPECS,
  evaluateLiveKanjiAura2,
  loadAura2CardTuning,
} from '../engine/aura2Engine';
import {
  CONDENSED_ESSENCE_ORDER,
  CONDENSED_ESSENCES,
  createTierMap,
  type EssenceId,
  type EvolutionTier,
  PRESTIGE_RANK_GROUPS,
} from '../engine/auraEssencePrototype';
import { KanjiProgress } from '../types/kanji';
import { AuraEvolutionCard } from './ui/AuraEvolutionCard';

interface AuraShowcaseModalProps {
  progressMap: Record<string, KanjiProgress>;
  onClose: () => void;
  onInspectKanji?: (char: string) => void;
}

const SHOWCASE_KANJI_PRESETS = ['極', '鉄', '蝕', '敬', '線', '周', '桜', '訪'];
const TIER_OPTIONS: EvolutionTier[] = [1, 2, 3, 4, 5];

/**
 * Aura 2.0 Vertical 5-Rank Showcase Modal (Powered by Viterbi HMM × FSRS).
 * Replaces the legacy 17-aura modal with the new 10-Cosmic-Aura / 5-Rank Prestige Atlas.
 */
export function AuraShowcaseModal({
  progressMap,
  onClose,
  onInspectKanji,
}: AuraShowcaseModalProps) {
  const [previewTier, setPreviewTier] = useState<EvolutionTier>(5);
  const [previewKanji, setPreviewKanji] = useState<string>('極');
  const cardTuning = useMemo(() => loadAura2CardTuning(), []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const stats = useMemo(() => {
    const holders: Record<EssenceId, Array<{ char: string; tier: EvolutionTier }>> = {} as Record<
      EssenceId,
      Array<{ char: string; tier: EvolutionTier }>
    >;
    for (const id of CONDENSED_ESSENCE_ORDER) holders[id] = [];

    let totalEvolved = 0;
    let totalPrestige = 0;

    for (const [char, prog] of Object.entries(progressMap)) {
      const ev = evaluateLiveKanjiAura2(char, prog);
      if (ev.activeAuraCount > 0) {
        totalEvolved += 1;
        totalPrestige += ev.prestigeScore;
        for (const id of CONDENSED_ESSENCE_ORDER) {
          if (ev.tiers[id] > 0) {
            holders[id].push({ char, tier: ev.tiers[id] });
          }
        }
      }
    }

    for (const id of CONDENSED_ESSENCE_ORDER) {
      holders[id].sort((a, b) => b.tier - a.tier);
    }

    return { holders, totalEvolved, totalPrestige };
  }, [progressMap]);

  return (
    <div
      data-testid="aura2-showcase-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Kurogane Aura 2.0 Vertical Prestige Showcase"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="squircle-panel w-full max-w-6xl max-h-[92vh] bg-[#07070b] border border-white/[0.12] flex flex-col overflow-hidden animate-pop"
      >
        {/* Header */}
        <div className="px-5 sm:px-7 py-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-4 shrink-0">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.18em] text-[#38bdf8]">
              <Brain className="w-3.5 h-3.5" />
              Viterbi HMM × FSRS · Aura 2.0 Vertical Prestige Codex
            </div>
            <h2 className="font-[var(--font-display)] text-xl font-bold text-white mt-0.5">
              {CONDENSED_ESSENCE_ORDER.length} Cosmic Auras across 5 Prestige Ranks
            </h2>
            <p className="text-xs text-[#8f99ad] mt-0.5">
              {stats.totalEvolved} of {ALL_KANJI.length.toLocaleString()} Kanji evolved ·{' '}
              <span className="text-[#fde047] font-mono">
                {stats.totalPrestige.toLocaleString()} Total Prestige
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Preview Kanji Switcher */}
            <div className="flex items-center gap-1 p-1 rounded-[10px] bg-black border border-white/[0.10]">
              {SHOWCASE_KANJI_PRESETS.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setPreviewKanji(ch)}
                  className={`w-7 h-7 rounded-[6px] font-[var(--font-kanji)] text-xs cursor-pointer transition-colors ${
                    previewKanji === ch
                      ? 'bg-white text-black font-bold'
                      : 'text-[#a1a1aa] hover:text-white hover:bg-white/[0.08]'
                  }`}
                >
                  {ch}
                </button>
              ))}
            </div>

            {/* Preview Tier Switcher */}
            <div className="flex items-center gap-1 p-1 rounded-[10px] bg-black border border-white/[0.10]">
              {TIER_OPTIONS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setPreviewTier(t)}
                  className={`px-2 py-1 rounded-[6px] font-mono text-[11px] cursor-pointer transition-colors ${
                    previewTier === t
                      ? 'bg-[#38bdf8] text-black font-bold'
                      : 'text-[#a1a1aa] hover:text-white'
                  }`}
                >
                  T{t}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Aura 2.0 Showcase"
              className="squircle-btn p-2 text-[#a8b2c6] hover:text-white bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Vertical 5-Rank Showcase Grid */}
        <div className="p-5 sm:p-7 overflow-y-auto space-y-5 flex-1">
          {PRESTIGE_RANK_GROUPS.map((group) => (
            <div
              key={group.rank}
              className="rounded-[12px] border border-white/[0.09] bg-[#0a0a0f] p-4 sm:p-5 space-y-4"
              style={{ borderLeftWidth: 4, borderLeftColor: group.accentHex }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/[0.07]">
                <div className="flex items-center gap-2.5">
                  <span
                    className="px-2.5 py-0.5 rounded font-mono text-[11px] font-bold"
                    style={{
                      background: `${group.accentHex}20`,
                      color: group.accentHex,
                      border: `1px solid ${group.accentHex}55`,
                    }}
                  >
                    RANK {group.roman}
                  </span>
                  <h3 className="text-sm sm:text-base font-bold text-white">{group.title}</h3>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/[0.05] border border-white/[0.09] text-[#cbd5e1]">
                    {group.layerChannel}
                  </span>
                </div>
                <span className="text-xs text-[#9aa5ba]">{group.subtitle}</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {group.auraIds.map((id) => {
                  const def = CONDENSED_ESSENCES[id];
                  const spec = AURA2_CLASS_SPECS[id];
                  const auraHolders = stats.holders[id];
                  return (
                    <div
                      key={id}
                      className="rounded-[10px] border border-white/[0.08] bg-[#050508] p-4 flex flex-col gap-3"
                    >
                      <div className="flex items-start gap-3.5">
                        <AuraEvolutionCard
                          char={previewKanji}
                          tiers={createTierMap({ [id]: previewTier })}
                          tuning={cardTuning}
                          width={92}
                          height={116}
                          compact
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-sm font-bold text-white truncate">
                              {def.name}{' '}
                              <span className="font-[var(--font-jp)] text-xs font-normal opacity-70">
                                {def.jpName}
                              </span>
                            </span>
                            <span className="text-[10px] font-mono text-[#fde047] shrink-0">
                              +{spec.prestigeWeightPerTier}/tier
                            </span>
                          </div>
                          <div
                            className="inline-block text-[10px] font-mono px-1.5 py-0.5 rounded border"
                            style={{
                              borderColor: `${def.primaryHex}50`,
                              color: def.secondaryHex,
                              background: `${def.primaryHex}16`,
                            }}
                          >
                            {def.colorTag}
                          </div>
                          <p className="text-[11px] text-[#cfd7e6] leading-snug pt-0.5">
                            {def.signatureFxName}
                          </p>
                          <p className="text-[10.5px] text-[#8994a9] leading-snug">
                            {spec.mathematicalDriver}
                          </p>
                        </div>
                      </div>

                      {/* Earned Holders from Player's Live Save */}
                      <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
                        <span className="inline-flex items-center gap-1 font-mono text-[#9aa5ba]">
                          <Sparkles className="w-3 h-3" style={{ color: def.primaryHex }} />
                          Earned on {auraHolders.length} Kanji
                        </span>
                        {auraHolders.length > 0 && onInspectKanji && (
                          <div className="flex flex-wrap gap-1">
                            {auraHolders.slice(0, 6).map((h) => (
                              <button
                                key={h.char}
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onInspectKanji(h.char);
                                }}
                                className="px-1.5 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.15] border border-white/[0.10] font-[var(--font-jp)] text-xs text-white cursor-pointer"
                                title={`Inspect ${h.char} (T${h.tier}) in Codex`}
                              >
                                {h.char}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
