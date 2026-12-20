import { useEffect, useMemo, useState } from 'react';
import { Award, Sparkles, X } from 'lucide-react';
import { ALL_KANJI } from '../data/kanjiCatalog';
import { getActiveAuraConfig } from '../engine/auraConfig';
import {
  ALL_AURA_TYPES,
  AURA_META,
  buildShowcaseAuraProfile,
  CORE_AURA_TYPES,
  evaluateKanjiAuras,
  getEffectiveAuraMeta,
  MODE2_EXCLUSIVE_AURA_TYPES,
  TIER_NAMES,
  TIER_ROMAN,
} from '../engine/auras';
import { AuraTier, AuraType, KanjiProgress } from '../types/kanji';
import { KanjiAuraFrame, LivingKanjiGlyph } from './KanjiAuraFrame';

interface AuraShowcaseModalProps {
  progressMap: Record<string, KanjiProgress>;
  onClose: () => void;
  onInspectKanji?: (char: string) => void;
}

const SHOWCASE_KANJI_PRESETS = ['極', '光', '花', '星', '心', '神', '炎', '夢'];
const TIER_OPTIONS: AuraTier[] = [1, 2, 3, 4, 5];

const APEX_FUSION_CATALOG = [
  {
    id: 'prismatic_singularity',
    title: 'Prismatic Singularity',
    symbol: '❂',
    primaryHex: '#c084fc',
    secondaryHex: '#7dd3fc',
    requirement: 'Glass Aura II+ × Black Hole Aura II+ (Mode 2 Exclusive)',
    mode2: true,
  },
  {
    id: 'astral_polyglot',
    title: 'Astral Polyglot',
    symbol: '✵',
    primaryHex: '#22d3ee',
    secondaryHex: '#93c5fd',
    requirement: 'Mirror Register II+ × Resonance Echo II+ (Mode 2.5 Exclusive)',
    mode2: true,
  },
  {
    id: 'gilded_sovereign',
    title: 'Gilded Sovereign',
    symbol: '璽',
    primaryHex: '#f5d076',
    secondaryHex: '#a78bfa',
    requirement: "Scribe's Gilt + 3 other strong overlapping auras",
    mode2: false,
  },
  {
    id: 'celestial_convergence',
    title: 'Celestial Convergence',
    symbol: '❖',
    primaryHex: '#9ad8ff',
    secondaryHex: '#f472b6',
    requirement: '4+ overlapping auras harmonizing together',
    mode2: false,
  },
  {
    id: 'solar_phoenix',
    title: 'Solar Phoenix',
    symbol: '鳳',
    primaryHex: '#f97316',
    secondaryHex: '#9ad8ff',
    requirement: 'Ascendant Flame × Starlight Sparkle',
    mode2: false,
  },
  {
    id: 'moonlit_sakura',
    title: 'Moonlit Sakura',
    symbol: '花',
    primaryHex: '#f472b6',
    secondaryHex: '#818cf8',
    requirement: 'Ink Blossom × Obsidian Eclipse',
    mode2: false,
  },
];

export function AuraShowcaseModal({
  progressMap,
  onClose,
  onInspectKanji,
}: AuraShowcaseModalProps) {
  const auraConfig = useMemo(() => getActiveAuraConfig(), []);
  const [filter, setFilter] = useState<'all' | 'mode2' | 'core'>('all');
  const [previewTier, setPreviewTier] = useState<AuraTier>(4);
  const [previewKanji, setPreviewKanji] = useState<string>('極');
  const [expandedAura, setExpandedAura] = useState<AuraType | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const totalCatalogKanji = ALL_KANJI.length;

  // Tally how many kanji in the player's live profile have obtained each aura & fusion
  const stats = useMemo(() => {
    const auraHolders: Record<AuraType, Array<{ char: string; tier: AuraTier }>> =
      {} as Record<AuraType, Array<{ char: string; tier: AuraTier }>>;
    for (const t of ALL_AURA_TYPES) auraHolders[t] = [];

    const fusionHolders: Record<string, string[]> = {};
    let totalEvolvedKanji = 0;
    let totalMode2AuraKanji = 0;

    for (const [char, prog] of Object.entries(progressMap)) {
      const profile = evaluateKanjiAuras(prog, auraConfig);
      if (profile.isEvolved) {
        totalEvolvedKanji += 1;

        let hasMode2 = false;
        for (const a of profile.auras) {
          auraHolders[a.type]?.push({ char, tier: a.tier });
          if (AURA_META[a.type].mode2Exclusive) hasMode2 = true;
        }
        if (hasMode2) totalMode2AuraKanji += 1;

        if (profile.fusion) {
          if (!fusionHolders[profile.fusion.id]) fusionHolders[profile.fusion.id] = [];
          fusionHolders[profile.fusion.id].push(char);
        }
      }
    }

    for (const t of ALL_AURA_TYPES) {
      auraHolders[t].sort((a, b) => b.tier - a.tier);
    }

    const distinctAurasUnlocked = ALL_AURA_TYPES.filter(
      (t) => auraHolders[t].length > 0
    ).length;

    return {
      auraHolders,
      fusionHolders,
      totalEvolvedKanji,
      totalMode2AuraKanji,
      distinctAurasUnlocked,
    };
  }, [progressMap, auraConfig]);

  const visibleAuras = useMemo(() => {
    if (filter === 'mode2') return MODE2_EXCLUSIVE_AURA_TYPES;
    if (filter === 'core') return CORE_AURA_TYPES;
    return ALL_AURA_TYPES;
  }, [filter]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Living Kanji Aura Showcase"
      data-testid="aura-showcase-modal"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-6xl max-h-[92vh] squircle-panel border border-white/15 bg-[#0c0f17] flex flex-col overflow-hidden animate-pop"
      >
        {/* Top Glory Header */}
        <div className="px-5 sm:px-7 py-4 sm:py-5 border-b border-white/[0.09] bg-gradient-to-r from-[#131826] via-[#101420] to-[#171222] flex flex-wrap items-start justify-between gap-4 shrink-0">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.14em] text-[#f5d076]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Hall of Living Auras · Glory Showcase</span>
            </div>
            <h2 className="font-[var(--font-display)] text-xl sm:text-2xl font-semibold text-white tracking-tight">
              All {ALL_AURA_TYPES.length} Living Kanji Auras
            </h2>
            <p className="text-xs sm:text-sm text-[#9aa5ba]">
              <span className="font-mono font-semibold text-[#f5d076] tabular-nums">
                {stats.distinctAurasUnlocked} / {ALL_AURA_TYPES.length}
              </span>{' '}
              archetypes awakened ·{' '}
              <span className="font-mono font-semibold text-[#9ad8ff] tabular-nums">
                {stats.totalEvolvedKanji}
              </span>{' '}
              evolved kanji ·{' '}
              <span className="font-mono font-semibold text-[#c084fc] tabular-nums">
                {stats.totalMode2AuraKanji}
              </span>{' '}
              carrying Mode 2 exclusives
            </p>
          </div>

          <button
            type="button"
            data-testid="close-aura-showcase"
            onClick={onClose}
            aria-label="Close aura showcase"
            className="squircle-btn p-2 text-[#9aa5ba] hover:text-white bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Interactive Showcase Control Strip: Filter + Live Tier I..V + Showcase Kanji */}
        <div className="px-5 sm:px-7 py-3.5 border-b border-white/[0.07] bg-[#0e121c] flex flex-wrap items-center justify-between gap-3 shrink-0">
          {/* Category Filter */}
          <div className="flex items-center gap-1 p-1 rounded-[12px] bg-[#080b11] border border-white/[0.08]">
            {(
              [
                ['all', `All (${ALL_AURA_TYPES.length})`],
                ['mode2', `Mode 2 Exclusive (${MODE2_EXCLUSIVE_AURA_TYPES.length})`],
                ['core', `Core (${CORE_AURA_TYPES.length})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                data-testid={`aura-filter-${id}`}
                onClick={() => setFilter(id)}
                className={`px-3 py-1.5 text-xs rounded-[9px] transition-colors cursor-pointer ${
                  filter === id
                    ? 'bg-[#f5d076]/22 text-[#fef3c7] font-semibold'
                    : 'text-[#8994a9] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Showcase Kanji Selector */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-[#8994a9]">Preview Kanji</span>
              <div className="flex items-center gap-1 p-0.5 rounded-[10px] bg-[#080b11] border border-white/[0.08]">
                {SHOWCASE_KANJI_PRESETS.map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setPreviewKanji(ch)}
                    lang="ja"
                    className={`w-7 h-7 rounded-[7px] font-[var(--font-kanji)] text-sm transition-colors cursor-pointer ${
                      previewKanji === ch
                        ? 'bg-white/16 text-white font-semibold'
                        : 'text-[#8994a9] hover:text-white'
                    }`}
                  >
                    {ch}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Tier I..V Preview Stepper */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-[#8994a9]">Stage</span>
              <div className="flex items-center gap-1 p-0.5 rounded-[10px] bg-[#080b11] border border-white/[0.08]">
                {TIER_OPTIONS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    data-testid={`aura-tier-btn-${t}`}
                    onClick={() => setPreviewTier(t)}
                    title={`Preview Tier ${TIER_ROMAN[t]} (${TIER_NAMES[t]})`}
                    className={`px-2 py-1 text-xs font-mono rounded-[7px] transition-colors cursor-pointer ${
                      previewTier === t
                        ? 'bg-[#c084fc]/28 text-white font-semibold'
                        : 'text-[#8994a9] hover:text-white'
                    }`}
                  >
                    {TIER_ROMAN[t]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Scrollable Showcase Grid */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-5 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleAuras.map((type) => {
              const meta = getEffectiveAuraMeta(type, auraConfig);
              const previewProfile = buildShowcaseAuraProfile(type, previewTier);
              const holders = stats.auraHolders[type] ?? [];
              const count = holders.length;
              const bestTier = holders[0]?.tier ?? 0;
              const unlocked = count > 0;
              const pct = Math.min(100, Math.round((count / totalCatalogKanji) * 100));
              const meterWidth = count === 0 ? 0 : Math.max(4, Math.min(100, Math.round((count / 25) * 100)));
              const tierDisplayName = meta.customTierNames?.[previewTier] ?? TIER_NAMES[previewTier];
              const isExpanded = expandedAura === type;

              return (
                <div
                  key={type}
                  data-testid={`aura-showcase-card-${type}`}
                  className={`rounded-[20px] border p-4 flex flex-col justify-between gap-3.5 transition-colors ${
                    unlocked
                      ? 'bg-[#121724] border-white/[0.13]'
                      : 'bg-[#0e121b] border-white/[0.07]'
                  }`}
                >
                  {/* Top Row: Live Aura Preview Monolith + Identity */}
                  <div className="flex items-start gap-3.5">
                    <KanjiAuraFrame
                      profile={previewProfile}
                      size="md"
                      showBadge={false}
                      className="w-24 h-24 shrink-0 rounded-[18px] bg-[#0b0e16] border border-white/[0.10] flex items-center justify-center"
                    >
                      <LivingKanjiGlyph
                        char={previewKanji}
                        profile={previewProfile}
                        className="font-[var(--font-kanji)] text-5xl leading-none select-none"
                      />
                    </KanjiAuraFrame>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className="text-sm leading-none"
                          style={{ color: meta.accentHex }}
                        >
                          {meta.symbol}
                        </span>
                        <h3 className="font-[var(--font-display)] text-base font-semibold text-white leading-tight">
                          {meta.label}
                        </h3>
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] font-mono flex-wrap">
                        <span className="font-[var(--font-jp)] text-[#b4bfd2]" lang="ja">
                          {meta.jpLabel}
                        </span>
                        <span aria-hidden="true" className="text-white/25">
                          ·
                        </span>
                        <span style={{ color: meta.secondaryHex }}>
                          {tierDisplayName} ({TIER_ROMAN[previewTier]})
                        </span>
                      </div>

                      {meta.mode2Exclusive && (
                        <div className="text-[10px] font-mono uppercase tracking-wider text-[#7dd3fc]">
                          Mode 2 Exclusive
                        </div>
                      )}

                      <p className="text-[11px] text-[#9aa5ba] leading-snug pt-0.5">
                        {meta.requirementSummary}
                      </p>
                    </div>
                  </div>

                  {/* Achievement Progress Meter Below Aura */}
                  <div className="pt-3 border-t border-white/[0.07] space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[#c5cedf]">
                        Obtained by{' '}
                        <strong
                          className="font-mono tabular-nums"
                          style={{ color: unlocked ? meta.accentHex : '#8994a9' }}
                        >
                          {count}
                        </strong>{' '}
                        <span className="text-[#8994a9]">kanji</span>
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-[#8994a9]">
                        {unlocked
                          ? `Best ${TIER_ROMAN[bestTier as AuraTier]} · ${pct > 0 ? `${pct}%` : '<1%'}`
                          : '0% · Unawakened'}
                      </span>
                    </div>

                    <div
                      role="progressbar"
                      aria-label={`${meta.label} obtained kanji count`}
                      aria-valuenow={count}
                      aria-valuemin={0}
                      aria-valuemax={totalCatalogKanji}
                      className="h-2 w-full rounded-full bg-[#07090e] border border-white/[0.06] overflow-hidden"
                    >
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${meterWidth}%`,
                          background: `linear-gradient(90deg, ${meta.accentHex}, ${meta.secondaryHex})`,
                        }}
                      />
                    </div>

                    {/* Unlocked Kanji Trophy Chips */}
                    {count > 0 && (
                      <div className="flex items-center flex-wrap gap-1 pt-0.5">
                        {(isExpanded ? holders : holders.slice(0, 7)).map((h) => (
                          <button
                            key={h.char}
                            type="button"
                            onClick={() => onInspectKanji?.(h.char)}
                            title={`${h.char} — ${meta.label} Tier ${TIER_ROMAN[h.tier]}`}
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[6px] bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.08] text-xs font-[var(--font-kanji)] text-white cursor-pointer"
                            lang="ja"
                          >
                            <span>{h.char}</span>
                            <span
                              className="text-[9px] font-mono"
                              style={{ color: meta.secondaryHex }}
                            >
                              {TIER_ROMAN[h.tier]}
                            </span>
                          </button>
                        ))}
                        {count > 7 && (
                          <button
                            type="button"
                            onClick={() => setExpandedAura(isExpanded ? null : type)}
                            className="text-[10px] font-mono text-[#9bb0d4] hover:text-white px-1.5 py-0.5 cursor-pointer"
                          >
                            {isExpanded ? 'Less' : `+${count - 7} more`}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Apex Fusions Glory Strip */}
          <section className="pt-4 border-t border-white/[0.08] space-y-3">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-[#f5d076]" />
              <h3 className="font-[var(--font-display)] text-base font-semibold text-white">
                Apex Resonance Fusions
              </h3>
              <span className="text-xs text-[#8994a9]">
                · Awakened automatically when compatible auras harmonize on the same kanji
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {APEX_FUSION_CATALOG.map((fusion) => {
                const earned = stats.fusionHolders[fusion.id] ?? [];
                return (
                  <div
                    key={fusion.id}
                    className="rounded-[14px] bg-[#101420] border border-white/[0.08] px-3.5 py-3 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                        <span style={{ color: fusion.primaryHex }}>{fusion.symbol}</span>
                        <span>{fusion.title}</span>
                      </div>
                      <p className="text-[11px] text-[#9aa5ba] leading-snug">
                        {fusion.requirement}
                      </p>
                    </div>
                    <span
                      className="font-mono text-xs tabular-nums shrink-0 font-semibold"
                      style={{ color: earned.length > 0 ? fusion.primaryHex : '#6d778c' }}
                    >
                      {earned.length} kanji
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
