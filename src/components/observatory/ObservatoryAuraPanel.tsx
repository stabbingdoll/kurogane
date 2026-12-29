import React, { useMemo } from 'react';
import { Clock, Headphones, History, Shield, Sparkles, TrendingUp } from 'lucide-react';
import type { PlayerSaveData } from '../../types/kanji';
import type { AnalystFocusPacket } from '../../types/lifelongProfile';
import { CONDENSED_ESSENCES, PRESTIGE_RANK_GROUPS, type EssenceId } from '../../engine/auraEssencePrototype';
import { buildObservatoryAura3Portfolio } from '../../engine/observatoryAnalytics';

interface ObservatoryAuraPanelProps {
  save: PlayerSaveData;
  onOpenDossier?: (uri: string, label: string) => void;
  onOpenAuraGallery?: (char?: string, auraId?: EssenceId) => void;
  onFocus?: (packet: AnalystFocusPacket) => void;
}

export const ObservatoryAuraPanel: React.FC<ObservatoryAuraPanelProps> = ({
  save,
  onOpenDossier,
  onOpenAuraGallery,
  onFocus,
}) => {
  const portfolio = useMemo(() => buildObservatoryAura3Portfolio(save), [save]);

  const handleInspectAuraRow = (row: (typeof portfolio.matrix)[number]) => {
    onFocus?.({
      focusId: `aura3_matrix_${row.auraId}`,
      studio: 'portfolio',
      title: `Aura 3.0 · ${row.name} (${row.jpName})`,
      summaryMetrics: {
        EarnedKanji: row.earnedCount,
        HighestTier: `T${row.highestTier}`,
        Sharp: row.sharpCount,
        Fading: row.fadingCount,
        Rusty: row.rustyCount,
      },
      sampleSize: row.earnedCount,
      provenance: row.preservedCount > 0 ? 'mixed' : 'recorded',
      confidenceNote:
        row.earnedCount === 0
          ? 'No kanji have earned this Aura yet. Permanent tiers and live readiness stay cleanly separated.'
          : `${row.sharpCount} sharp, ${row.fadingCount} fading, ${row.rustyCount} rusty across ${row.earnedCount} earned kanji.${
              row.preservedCount > 0 ? ` ${row.preservedCount} carry legacy preserved provenance.` : ''
            }`,
      skillUris: row.topHolders.slice(0, 4).map((h) => `kanji:${h.char}`),
      recommendedAction: {
        label: 'Open Aura 3.0 Gallery',
        reason: `Browse every kanji progressing through ${row.name}.`,
        target: { kind: 'mode1', stage: save.lastPlayedStage },
      },
    });
  };

  return (
    <div className="space-y-5" data-testid="observatory-aura3-panel">
      {/* Header & Gallery CTA */}
      <div className="obs-card flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#7dd3fc] inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            Aura 3.0 Lifetime Portfolio &amp; Evolution History
          </div>
          <h2 className="text-base sm:text-lg font-bold mt-0.5">
            14 Auras across 5 Groups · Earned Tier vs Present Readiness
          </h2>
          <p className="text-xs obs-muted mt-0.5">
            Permanent earned tiers never disappear. Present recall readiness tracks sharpness, fading, and rustiness independently with zero fabricated history.
          </p>
        </div>

        {onOpenAuraGallery && (
          <button
            type="button"
            data-testid="obs-open-aura-gallery-btn"
            onClick={() => onOpenAuraGallery()}
            className="px-4 py-2 rounded-xl bg-white text-black text-xs font-semibold hover:bg-[#e2e8f0] cursor-pointer transition-colors"
          >
            Open Aura Gallery
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="obs-card">
          <div className="text-[10px] font-mono uppercase obs-muted">Evolved Kanji</div>
          <div className="text-2xl font-mono font-bold text-white mt-1">
            {portfolio.totalEvolvedKanji}
          </div>
          <div className="text-[10px] obs-muted mt-0.5">
            of {portfolio.totalCatalogKanji.toLocaleString()} catalog
          </div>
        </div>
        <div className="obs-card">
          <div className="text-[10px] font-mono uppercase obs-muted">Aura Types</div>
          <div className="text-2xl font-mono font-bold text-[#c084fc] mt-1">
            {portfolio.uniqueAurasUnlocked} / 14
          </div>
          <div className="text-[10px] obs-muted mt-0.5">
            {portfolio.totalEarnedBadges} earned badges
          </div>
        </div>
        <div className="obs-card">
          <div className="text-[10px] font-mono uppercase obs-muted inline-flex items-center gap-1">
            <Headphones className="w-3 h-3 text-[#22d3ee]" /> Hibiki 響
          </div>
          <div className="text-2xl font-mono font-bold text-[#22d3ee] mt-1">
            {portfolio.hibikiEarnedCount}
          </div>
          <div className="text-[10px] obs-muted mt-0.5">Audio-first earned</div>
        </div>
        <div className="obs-card">
          <div className="text-[10px] font-mono uppercase obs-muted inline-flex items-center gap-1">
            <Shield className="w-3 h-3 text-[#f59e0b]" /> Eclipse
          </div>
          <div className="text-2xl font-mono font-bold text-[#f59e0b] mt-1">
            {portfolio.eclipseEarnedCount}
          </div>
          <div className="text-[10px] obs-muted mt-0.5">Verified recoveries</div>
        </div>
        <div className="obs-card">
          <div className="text-[10px] font-mono uppercase obs-muted">Rusty Readiness</div>
          <div
            className={`text-2xl font-mono font-bold mt-1 ${
              portfolio.rustyKanjiCount > 0 ? 'text-[#fb7185]' : 'text-[#34d399]'
            }`}
          >
            {portfolio.rustyKanjiCount}
          </div>
          <div className="text-[10px] obs-muted mt-0.5">
            {portfolio.preservedKanjiCount > 0
              ? `${portfolio.preservedKanjiCount} preserved legacy`
              : 'All earned sharp/fading'}
          </div>
        </div>
      </div>

      {/* Strengths & Gaps Callout */}
      {portfolio.totalEvolvedKanji > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="obs-card space-y-2 border-emerald-500/20">
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-emerald-300 inline-flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5" /> Portfolio Strengths
            </div>
            <div className="flex flex-wrap gap-2">
              {portfolio.strengths.map((s) => (
                <button
                  key={s.auraId}
                  type="button"
                  onClick={() => handleInspectAuraRow(s)}
                  className="px-2.5 py-1.5 rounded-lg border border-white/[0.10] bg-white/[0.04] hover:bg-white/[0.09] text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.primaryHex }} />
                  <span className="font-semibold text-white">{s.name}</span>
                  <span className="font-mono text-[10px] text-[#9aa5ba]">
                    {s.earnedCount} kanji · T{s.highestTier}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="obs-card space-y-2 border-amber-500/20">
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-amber-300 inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" /> Growth Gaps &amp; Rusty Refresh
            </div>
            <div className="flex flex-wrap gap-2">
              {portfolio.gaps.map((g) => (
                <button
                  key={g.auraId}
                  type="button"
                  onClick={() => handleInspectAuraRow(g)}
                  className="px-2.5 py-1.5 rounded-lg border border-white/[0.10] bg-white/[0.04] hover:bg-white/[0.09] text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: g.primaryHex }} />
                  <span className="font-semibold text-white">{g.name}</span>
                  <span className="font-mono text-[10px] text-[#fbbf24]">
                    {g.earnedCount === 0 ? 'Unawakened' : `${g.rustyCount} rusty`}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 14-Aura Portfolio Matrix (5 Groups) */}
      <div className="obs-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold">14-Aura Portfolio Matrix (Earned vs Present Readiness)</h3>
          <div className="flex items-center gap-3 text-[10px] font-mono">
            <span className="inline-flex items-center gap-1 text-emerald-300">
              <span className="w-2 h-2 rounded-sm bg-emerald-400" /> Sharp
            </span>
            <span className="inline-flex items-center gap-1 text-amber-300">
              <span className="w-2 h-2 rounded-sm bg-amber-400" /> Fading
            </span>
            <span className="inline-flex items-center gap-1 text-rose-300">
              <span className="w-2 h-2 rounded-sm bg-rose-400" /> Rusty
            </span>
          </div>
        </div>

        <div className="space-y-4">
          {PRESTIGE_RANK_GROUPS.map((group) => {
            const groupRows = portfolio.matrix.filter((r) => r.rank === group.rank);
            return (
              <div key={group.rank} className="space-y-2">
                <div className="flex items-center gap-2 text-[10.5px] font-mono uppercase tracking-[0.14em]">
                  <span style={{ color: group.accentHex }} className="font-bold">
                    Group {group.roman}
                  </span>
                  <span className="text-white/80">{group.title}</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                  {groupRows.map((row) => {
                    const total = Math.max(1, row.earnedCount);
                    const sharpPct = (row.sharpCount / total) * 100;
                    const fadingPct = (row.fadingCount / total) * 100;
                    const rustyPct = (row.rustyCount / total) * 100;

                    return (
                      <div
                        key={row.auraId}
                        onClick={() => handleInspectAuraRow(row)}
                        className="rounded-xl border border-white/[0.08] hover:border-white/[0.20] bg-[#08080c] p-3.5 space-y-2.5 cursor-pointer transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: row.primaryHex }}
                            />
                            <span className="text-xs font-bold text-white truncate">
                              {row.name}{' '}
                              <span className="font-[var(--font-jp)] font-normal opacity-65" lang="ja">
                                {row.jpName}
                              </span>
                            </span>
                          </div>
                          <span className="font-mono text-[10px] shrink-0" style={{ color: row.earnedCount > 0 ? row.secondaryHex : '#7c869b' }}>
                            {row.earnedCount > 0 ? `${row.earnedCount} · T${row.highestTier}` : '0 earned'}
                          </span>
                        </div>

                        {/* Earned vs Present Readiness stacked bar */}
                        <div className="space-y-1">
                          <div className="h-2 w-full rounded-full bg-white/[0.06] overflow-hidden flex">
                            {row.earnedCount > 0 && (
                              <>
                                <div className="h-full bg-emerald-400" style={{ width: `${sharpPct}%` }} />
                                <div className="h-full bg-amber-400" style={{ width: `${fadingPct}%` }} />
                                <div className="h-full bg-rose-400" style={{ width: `${rustyPct}%` }} />
                              </>
                            )}
                          </div>
                          <div className="flex items-center justify-between text-[10px] font-mono obs-muted">
                            <span>
                              {row.earnedCount > 0
                                ? `${row.sharpCount} sharp · ${row.fadingCount} fading · ${row.rustyCount} rusty`
                                : 'No evidence recorded yet'}
                            </span>
                            {row.preservedCount > 0 && (
                              <span className="text-amber-300">{row.preservedCount} preserved</span>
                            )}
                          </div>
                        </div>

                        {row.topHolders.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-1 border-t border-white/[0.06]">
                            {row.topHolders.slice(0, 6).map((h) => (
                              <button
                                key={h.char}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (onOpenDossier) {
                                    onOpenDossier(`kanji:${h.char}`, `${h.char} · ${h.meaning}`);
                                  } else {
                                    onOpenAuraGallery?.(h.char, row.auraId);
                                  }
                                }}
                                title={`${h.char} (${h.meaning}) · T${h.earnedTier} · ${h.readinessState} (${h.readinessPct}%)`}
                                className="px-1.5 py-0.5 rounded bg-white/[0.05] hover:bg-white/[0.14] border border-white/[0.09] font-[var(--font-jp)] text-[11px] text-white inline-flex items-center gap-1 cursor-pointer"
                                lang="ja"
                              >
                                <span>{h.char}</span>
                                <span
                                  className="w-1.5 h-1.5 rounded-full"
                                  style={{
                                    backgroundColor:
                                      h.readinessState === 'sharp'
                                        ? '#34d399'
                                        : h.readinessState === 'fading'
                                          ? '#fbbf24'
                                          : '#fb7185',
                                  }}
                                />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Chronological Evolution Timeline (Zero Fabricated History) */}
      <div className="obs-card space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold inline-flex items-center gap-2">
            <History className="w-4 h-4 text-[#7dd3fc]" />
            Chronological Evolution Timeline
          </h3>
          <span className="text-[10px] font-mono obs-muted">
            {portfolio.timeline.length} timestamped milestone{portfolio.timeline.length === 1 ? '' : 's'}
          </span>
        </div>

        {!portfolio.hasTimestampedHistory ? (
          <div className="rounded-xl border border-dashed border-white/[0.12] bg-white/[0.02] p-5 text-xs obs-muted space-y-1.5">
            <p className="text-white/90 font-semibold">No timestamped Aura evolutions recorded yet.</p>
            <p>
              Kurogane never fabricates historical achievement dates. As you earn new Aura 3.0 tiers across Mode 1, Golden Forge, Rescue Workshop, Living Japanese, Hibiki listening, Fude Blind Exam, and Kiwami, each real milestone date appears here chronologically.
            </p>
          </div>
        ) : (
          <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
            {portfolio.timeline.map((ev) => {
              const def = CONDENSED_ESSENCES[ev.auraId];
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => {
                    if (onOpenDossier) {
                      onOpenDossier(`kanji:${ev.char}`, `${ev.char} · ${ev.meaning}`);
                    } else {
                      onOpenAuraGallery?.(ev.char, ev.auraId);
                    }
                  }}
                  className="w-full rounded-lg border border-white/[0.07] hover:border-white/[0.18] bg-[#08080c] px-3 py-2 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono text-[10.5px] obs-muted shrink-0">{ev.dateLabel}</span>
                    <span
                      className="font-[var(--font-jp)] text-base font-bold text-white shrink-0"
                      lang="ja"
                    >
                      {ev.char}
                    </span>
                    <span className="text-xs text-white truncate">
                      {def.name} ({def.jpName}) T{ev.tier}
                    </span>
                    {ev.isHistoricalPreserved && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-[9.5px] font-mono text-amber-200 shrink-0">
                        Preserved
                      </span>
                    )}
                  </div>
                  <span className="text-[10.5px] obs-muted truncate hidden sm:inline">
                    {ev.meaning}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
