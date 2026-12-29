import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  Layers,
  Search,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { allRoutes, type Route } from '../data/livingPlans';
import {
  LIVING_BAND_META,
  LIVING_MEDIUM_META,
  LIVING_SENSE_LEXICON,
  type LivingFrequencyBand,
  type LivingSenseEntry,
  type LivingUsageMedium,
} from '../data/livingSenseLexicon';
import {
  buildSenseCheckQuestion,
  MULTI_SENSE_LEMMAS,
  searchSenseLexicon,
  type SenseCheckMode,
} from '../engine/livingSenseEngine';
import { markSenseInspected, recordSenseCheck } from '../engine/livingJapanese';
import { playSound } from '../engine/soundEngine';
import type { PlayerSaveData } from '../types/kanji';
import { speakAiriVoice } from '../utils/japaneseSpeech';
import { SpotlightGlowCard } from './ui/SpotlightGlowCard';

interface LivingSenseStudioProps {
  save: PlayerSaveData;
  update: (fn: (s: PlayerSaveData) => PlayerSaveData) => void;
  onOpenRoute: (route: Route) => void;
  initialSenseId?: string | null;
}

const MEDIUM_FILTERS: Array<{ id: 'all' | 'kana' | 'multi' | LivingUsageMedium; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'kana', label: 'Kana-Only' },
  { id: 'multi', label: 'Multi-Sense' },
  { id: 'casual_spoken', label: 'Casual' },
  { id: 'line_texting', label: 'LINE' },
  { id: 'polite_service', label: 'Polite' },
  { id: 'workplace', label: 'Work' },
  { id: 'media_news', label: 'Media' },
];

const BAND_FILTERS: Array<{ id: 'all' | LivingFrequencyBand; label: string }> = [
  { id: 'all', label: 'All Bands' },
  { id: 'core_500', label: 'Core 500' },
  { id: 'daily_1500', label: 'Daily 1500' },
  { id: 'social_3500', label: 'Social 3500' },
  { id: 'nuance_6000', label: 'Nuance 6000' },
];

function speakCrushed(text: string) {
  speakAiriVoice(text, {
    emotion: 'normal',
    voisonaPresetId: 'dictionary_crisp',
    force: true,
  });
}

export const LivingSenseStudio: React.FC<LivingSenseStudioProps> = ({
  save,
  update,
  onOpenRoute,
  initialSenseId,
}) => {
  const [query, setQuery] = useState('');
  const [chip, setChip] = useState<'all' | 'kana' | 'multi' | LivingUsageMedium>('all');
  const [band, setBand] = useState<'all' | LivingFrequencyBand>('all');
  const [selectedId, setSelectedId] = useState<string>(
    initialSenseId && LIVING_SENSE_LEXICON.some((s) => s.senseId === initialSenseId)
      ? initialSenseId
      : LIVING_SENSE_LEXICON[0].senseId
  );

  const [checkMode, setCheckMode] = useState<SenseCheckMode>('context_register');
  const [checkSeed, setCheckSeed] = useState(1);
  const [pickedOptionId, setPickedOptionId] = useState<string | null>(null);
  const [showCheckHint, setShowCheckHint] = useState(false);
  const [checkStartedAt, setCheckStartedAt] = useState<number>(() => Date.now());

  useEffect(() => {
    if (initialSenseId && LIVING_SENSE_LEXICON.some((s) => s.senseId === initialSenseId)) {
      setSelectedId(initialSenseId);
    }
  }, [initialSenseId]);

  const filtered = useMemo(
    () =>
      searchSenseLexicon({
        query,
        kanaOnly: chip === 'kana',
        multiSenseOnly: chip === 'multi',
        medium:
          chip !== 'all' && chip !== 'kana' && chip !== 'multi' ? chip : 'all',
        frequencyBand: band,
      }),
    [query, chip, band]
  );

  const active: LivingSenseEntry = useMemo(
    () =>
      filtered.find((s) => s.senseId === selectedId) ??
      LIVING_SENSE_LEXICON.find((s) => s.senseId === selectedId) ??
      filtered[0] ??
      LIVING_SENSE_LEXICON[0],
    [filtered, selectedId]
  );

  // Passive inspection logs E0_EXPOSURE only once (0 cleanPasses, 0 mastery inflation)
  useEffect(() => {
    if (!active) return;
    const prev = save.living?.learnedSenses?.[active.senseId];
    if (!prev) {
      update((s) => markSenseInspected(s, active.senseId, Date.now()));
    }
  }, [active?.senseId]);

  useEffect(() => {
    setPickedOptionId(null);
    setShowCheckHint(false);
    setCheckStartedAt(Date.now());
  }, [active.senseId, checkMode, checkSeed]);

  const siblingSenses = useMemo(
    () => LIVING_SENSE_LEXICON.filter((s) => s.lemma === active.lemma),
    [active.lemma]
  );

  const linkedRoutes = useMemo(
    () =>
      active.routeIds
        .map((id) => allRoutes.find((r) => r.id === id))
        .filter((x): x is Route => Boolean(x)),
    [active.routeIds]
  );

  const checkQuestion = useMemo(
    () => buildSenseCheckQuestion(active, checkMode, checkSeed),
    [active, checkMode, checkSeed]
  );

  const learnedMap = save.living?.learnedSenses ?? {};
  const verifiedTotal = useMemo(
    () => Object.values(learnedMap).filter((v) => v.cleanPasses >= 1).length,
    [learnedMap]
  );
  const kanaVerified = useMemo(
    () =>
      LIVING_SENSE_LEXICON.filter(
        (e) => (e.isKanaOnly || e.kanaPreferred) && (learnedMap[e.senseId]?.cleanPasses ?? 0) >= 1
      ).length,
    [learnedMap]
  );
  const kanaTotal = useMemo(
    () => LIVING_SENSE_LEXICON.filter((e) => e.isKanaOnly || e.kanaPreferred).length,
    []
  );

  const activeProgress = learnedMap[active.senseId];
  const pickedOption = checkQuestion.options.find((o) => o.id === pickedOptionId) ?? null;

  const handleAnswerCheck = (optionId: string) => {
    if (pickedOptionId) return;
    const opt = checkQuestion.options.find((o) => o.id === optionId);
    if (!opt) return;
    setPickedOptionId(optionId);
    const elapsedMs = Math.max(250, Date.now() - checkStartedAt);
    playSound(opt.isCorrect ? (showCheckHint ? 'correct' : 'perfect') : 'wrong');
    update((s) =>
      recordSenseCheck(s, {
        senseId: active.senseId,
        now: Date.now(),
        correct: opt.isCorrect,
        assisted: showCheckHint,
        elapsedMs,
        mode: checkMode,
        chosenDistractorSenseId: opt.distractorSenseId,
      })
    );
    if (opt.jp) speakCrushed(opt.reading || opt.jp);
  };

  return (
    <div data-testid="living-sense-studio" className="space-y-4">
      {/* Compact Stats Header */}
      <div className="rounded-[14px] bg-[#0a0a0c] border border-white/[0.08] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-[0.15em] text-[#38bdf8] flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5" />
            Living Japanese 2.0 · Contextual Sense Lexicon
          </div>
          <h2 className="text-lg font-bold text-white mt-0.5">
            Senses, Collocations, Kana-Only &amp; Register Switching
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
          <span className="px-2.5 py-1 rounded-full bg-black border border-white/[0.09] text-[#cbd5e1]">
            {LIVING_SENSE_LEXICON.length} senses
          </span>
          <span className="px-2.5 py-1 rounded-full bg-[#34d399]/12 border border-[#34d399]/40 text-[#a7f3d0]">
            {verifiedTotal} verified
          </span>
          <span className="px-2.5 py-1 rounded-full bg-[#38bdf8]/12 border border-[#38bdf8]/40 text-[#bae6fd]">
            {kanaVerified}/{kanaTotal} kana-only
          </span>
        </div>
      </div>

      {/* Main 2-Col Sense Browser + Dossier */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT: Search, Filters & Sense List */}
        <div className="xl:col-span-5 min-w-0 rounded-[14px] bg-[#0a0a0c] border border-white/[0.08] p-3.5 space-y-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#64748b] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              data-testid="sense-studio-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search word, kana, nuance, or collocation..."
              className="w-full pl-8 pr-8 py-1.5 rounded-[8px] bg-black border border-white/[0.1] text-xs text-white placeholder-[#64748b] focus:outline-none focus:border-[#38bdf8]/60"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748b] hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {MEDIUM_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                data-testid={`sense-filter-${f.id}`}
                onClick={() => {
                  playSound('uiClick');
                  setChip(f.id);
                }}
                className={`px-2 py-0.5 rounded-[6px] text-[10.5px] font-mono border cursor-pointer transition-colors ${
                  chip === f.id
                    ? 'bg-[#38bdf8]/18 border-[#38bdf8]/55 text-white'
                    : 'bg-black border-white/[0.08] text-[#94a3b8] hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1">
            {BAND_FILTERS.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => {
                  playSound('uiClick');
                  setBand(b.id);
                }}
                className={`px-2 py-0.5 rounded-[6px] text-[10px] font-mono border cursor-pointer transition-colors ${
                  band === b.id
                    ? 'bg-white text-black border-white font-semibold'
                    : 'bg-black border-white/[0.07] text-[#94a3b8] hover:text-white'
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>

          <div className="text-[10.5px] font-mono text-[#64748b]">
            Showing {filtered.length} contextual sense{filtered.length === 1 ? '' : 's'}
          </div>

          <div className="space-y-1.5 max-h-[580px] overflow-y-auto pr-1">
            {filtered.map((entry) => {
              const isSelected = entry.senseId === active.senseId;
              const rec = learnedMap[entry.senseId];
              const isVerified = Boolean(rec && rec.cleanPasses >= 1);
              const isMulti = MULTI_SENSE_LEMMAS.has(entry.lemma);
              const bandMeta = LIVING_BAND_META[entry.frequencyBand];
              return (
                <button
                  key={entry.senseId}
                  type="button"
                  data-testid={`sense-item-${entry.senseId}`}
                  onClick={() => {
                    playSound('uiClick');
                    setSelectedId(entry.senseId);
                  }}
                  className={`w-full text-left rounded-[10px] border p-2.5 transition-colors cursor-pointer space-y-1 ${
                    isSelected
                      ? 'bg-[#0e141c] border-[#38bdf8]/55'
                      : 'bg-black/75 border-white/[0.07] hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-baseline gap-2 min-w-0">
                      <span className="font-[var(--font-jp)] text-base font-bold text-white" lang="ja">
                        {entry.lemma}
                      </span>
                      {entry.reading !== entry.lemma && (
                        <span className="font-[var(--font-jp)] text-[11px] text-[#7dd3fc]/85 truncate" lang="ja">
                          {entry.reading}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {isVerified && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9.5px] font-mono bg-[#34d399]/16 border border-[#34d399]/40 text-[#6ee7b7]">
                          <Check className="w-2.5 h-2.5" />
                        </span>
                      )}
                      <span
                        className="px-1.5 py-0.5 rounded text-[9.5px] font-mono border"
                        style={{
                          color: bandMeta.accent,
                          borderColor: `${bandMeta.accent}44`,
                          backgroundColor: `${bandMeta.accent}14`,
                        }}
                      >
                        {bandMeta.shortLabel}
                      </span>
                    </div>
                  </div>
                  <div className="text-xs text-[#e2e8f0] font-medium">{entry.senseLabel}</div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-[#94a3b8]">
                    {(entry.isKanaOnly || entry.kanaPreferred) && (
                      <span className="text-[#38bdf8]">かな</span>
                    )}
                    {isMulti && <span className="text-[#fbbf24]">multi-sense</span>}
                    <span>{entry.pos}</span>
                    {entry.contexts[0] && (
                      <span>· {LIVING_MEDIUM_META[entry.contexts[0].medium].label}</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT: Full Sense Dossier */}
        <div className="xl:col-span-7 min-w-0">
          <SpotlightGlowCard
            glowColor="blue"
            intensity="subtle"
            padding="md"
            radius={16}
            className="space-y-4"
            data-testid="sense-studio-dossier"
          >
            {/* Dossier Header */}
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-sfx="custom"
                    onClick={() => speakCrushed(active.reading || active.lemma)}
                    className="inline-flex items-center gap-2 text-2xl sm:text-3xl font-[var(--font-jp)] font-bold text-white hover:text-[#7dd3fc] cursor-pointer transition-colors"
                    lang="ja"
                    title="Hear AI.RI pronounce this word"
                  >
                    <span>{active.lemma}</span>
                    <Volume2 className="w-4 h-4 text-[#38bdf8]" />
                  </button>
                  {active.reading !== active.lemma && (
                    <span className="font-[var(--font-jp)] text-sm text-[#7dd3fc]" lang="ja">
                      {active.reading}
                    </span>
                  )}
                </div>
                <div className="text-sm font-semibold text-[#e2e8f0]">{active.senseLabel}</div>
                <div className="text-xs text-[#94a3b8]">{active.coreMeaning}</div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-mono">
                <span className="px-2 py-0.5 rounded-full bg-black border border-white/[0.1] text-[#cbd5e1]">
                  {active.pos}
                </span>
                {(active.isKanaOnly || active.kanaPreferred) && (
                  <span className="px-2 py-0.5 rounded-full bg-[#38bdf8]/14 border border-[#38bdf8]/45 text-[#bae6fd]">
                    {active.isKanaOnly ? 'Kana-Only' : 'Kana-Preferred'}
                  </span>
                )}
                <span
                  className="px-2 py-0.5 rounded-full border"
                  style={{
                    color: LIVING_BAND_META[active.frequencyBand].accent,
                    borderColor: `${LIVING_BAND_META[active.frequencyBand].accent}50`,
                    backgroundColor: `${LIVING_BAND_META[active.frequencyBand].accent}14`,
                  }}
                >
                  {LIVING_BAND_META[active.frequencyBand].label}
                </span>
                {activeProgress && activeProgress.cleanPasses >= 1 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#34d399]/16 border border-[#34d399]/45 text-[#6ee7b7]">
                    <Check className="w-3 h-3" /> Verified {activeProgress.cleanPasses}x
                  </span>
                )}
              </div>
            </div>

            {/* Sibling Sense Switcher (for Polysemous Words) */}
            {siblingSenses.length > 1 && (
              <div className="rounded-[10px] bg-black/75 border border-[#fbbf24]/30 p-2.5 flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#fde68a] mr-1">
                  {siblingSenses.length} distinct senses:
                </span>
                {siblingSenses.map((sib) => (
                  <button
                    key={sib.senseId}
                    type="button"
                    onClick={() => {
                      playSound('uiClick');
                      setSelectedId(sib.senseId);
                    }}
                    className={`px-2.5 py-1 rounded-[7px] text-[11px] font-mono border cursor-pointer ${
                      sib.senseId === active.senseId
                        ? 'bg-[#fbbf24]/20 border-[#fbbf24]/60 text-white font-semibold'
                        : 'bg-black border-white/[0.1] text-[#cbd5e1] hover:border-white/25'
                    }`}
                  >
                    {sib.senseLabel}
                  </button>
                ))}
              </div>
            )}

            {/* Nuance Summary */}
            <p className="text-xs text-[#cbd5e1] leading-relaxed">{active.nuanceNote}</p>

            {/* Particle Frames & Natural Collocations */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-[11px] bg-black/70 border border-white/[0.08] p-3 space-y-2">
                <div className="text-[10px] font-mono uppercase tracking-[0.13em] text-[#94a3b8] flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5 text-[#38bdf8]" /> Particle Frames
                </div>
                {active.particleFrames.map((pf, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => speakCrushed(pf.reading || pf.frame)}
                    className="w-full text-left rounded-[8px] bg-[#0a0d12] border border-white/[0.07] hover:border-[#38bdf8]/45 px-2.5 py-2 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-[var(--font-jp)] text-sm font-semibold text-white" lang="ja">
                        {pf.frame}
                      </span>
                      <Volume2 className="w-3 h-3 text-[#38bdf8] shrink-0" />
                    </div>
                    <div className="text-[11px] text-[#94a3b8] mt-0.5">
                      <span className="text-[#7dd3fc] font-mono">{pf.role}</span> · {pf.gloss}
                    </div>
                  </button>
                ))}
              </div>

              <div className="rounded-[11px] bg-black/70 border border-white/[0.08] p-3 space-y-2">
                <div className="text-[10px] font-mono uppercase tracking-[0.13em] text-[#94a3b8] flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#34d399]" /> Natural Collocations
                </div>
                {active.collocations.map((c, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => speakCrushed(c.reading || c.jp)}
                    className="w-full text-left rounded-[8px] bg-[#0a0d12] border border-white/[0.07] hover:border-[#34d399]/45 px-2.5 py-2 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-[var(--font-jp)] text-sm font-semibold text-white" lang="ja">
                        {c.jp}
                      </span>
                      <span className="text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-white/[0.05] text-[#cbd5e1] shrink-0">
                        {c.register}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#94a3b8] mt-0.5">{c.en}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Key Inflections */}
            {active.keyInflections.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[10px] font-mono uppercase tracking-[0.13em] text-[#94a3b8]">
                  Key Inflections &amp; Register Variants ({active.inflectionClass.replace('_', ' ')})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {active.keyInflections.map((inf, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => speakCrushed(inf.reading || inf.form)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] bg-black/80 border border-white/[0.09] hover:border-[#38bdf8]/50 text-xs cursor-pointer"
                    >
                      <span className="text-[10px] font-mono text-[#94a3b8]">{inf.label}</span>
                      <span className="font-[var(--font-jp)] font-semibold text-white" lang="ja">
                        {inf.form}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* When & Where Used */}
            <div className="space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-[0.13em] text-[#94a3b8]">
                When &amp; Where Used
              </div>
              <div className="grid grid-cols-1 gap-2">
                {active.contexts.map((ctx, i) => {
                  const mMeta = LIVING_MEDIUM_META[ctx.medium];
                  return (
                    <div
                      key={i}
                      className="rounded-[10px] bg-black/75 border border-white/[0.08] p-3 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                        <span
                          className="px-2 py-0.5 rounded-full border"
                          style={{
                            color: mMeta.accent,
                            borderColor: `${mMeta.accent}4d`,
                            backgroundColor: `${mMeta.accent}18`,
                          }}
                        >
                          {mMeta.label} · {mMeta.jp}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.08] text-[#cbd5e1]">
                          {ctx.register}
                        </span>
                        <span className="text-[#94a3b8]">{ctx.socialRelation}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => speakCrushed(ctx.naturalExample.reading || ctx.naturalExample.jp)}
                        className="w-full text-left flex items-start justify-between gap-2 group cursor-pointer"
                      >
                        <div>
                          <div className="font-[var(--font-jp)] text-sm font-semibold text-white group-hover:text-[#7dd3fc]" lang="ja">
                            {ctx.naturalExample.jp}
                          </div>
                          <div className="font-[var(--font-jp)] text-[11px] text-[#7dd3fc]/80" lang="ja">
                            {ctx.naturalExample.reading}
                          </div>
                          <div className="text-xs text-[#cbd5e1]">{ctx.naturalExample.en}</div>
                        </div>
                        <Volume2 className="w-3.5 h-3.5 text-[#38bdf8] shrink-0 mt-1" />
                      </button>
                      <div className="text-[11px] text-[#94a3b8]">{ctx.whenToUse}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Anti-Examples (When NOT to Use) */}
            {active.antiExamples.length > 0 && (
              <div className="space-y-1.5">
                {active.antiExamples.map((ae, i) => (
                  <div
                    key={i}
                    className="rounded-[10px] bg-[#fb7185]/8 border border-[#fb7185]/30 p-3 space-y-1"
                  >
                    <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.12em] text-[#fda4af]">
                      <AlertTriangle className="w-3 h-3" /> Avoid This Mismatch
                    </div>
                    <div className="text-xs font-[var(--font-jp)] text-[#fecdd3] line-through" lang="ja">
                      {ae.wrongJp}
                    </div>
                    <div className="text-[11px] text-[#cbd5e1]">{ae.whyAvoid}</div>
                    <button
                      type="button"
                      onClick={() => speakCrushed(ae.betterReading || ae.betterJp)}
                      className="inline-flex items-center gap-1.5 text-xs font-[var(--font-jp)] text-[#6ee7b7] hover:underline cursor-pointer"
                      lang="ja"
                    >
                      <Volume2 className="w-3 h-3" /> Use instead: {ae.betterJp}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Similar Words / Contrasts */}
            {active.contrasts.length > 0 && (
              <div className="space-y-2">
                <div className="text-[10px] font-mono uppercase tracking-[0.13em] text-[#94a3b8] flex items-center gap-1.5">
                  <ArrowLeftRight className="w-3.5 h-3.5 text-[#a78bfa]" /> Similar Word &amp; Sense Contrasts
                </div>
                {active.contrasts.map((ct, i) => (
                  <div
                    key={i}
                    className="rounded-[10px] bg-black/75 border border-[#a78bfa]/30 p-3 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white">
                        {active.lemma} <span className="text-[#a78bfa] font-mono">vs</span> {ct.otherLemma}{' '}
                        <span className="text-[#94a3b8] font-normal">({ct.otherReading})</span>
                      </span>
                      {ct.otherSenseId && (
                        <button
                          type="button"
                          onClick={() => {
                            playSound('uiClick');
                            setSelectedId(ct.otherSenseId!);
                          }}
                          className="text-[10.5px] font-mono text-[#c4b5fd] hover:text-white cursor-pointer"
                        >
                          Open 「{ct.otherLemma}」 →
                        </button>
                      )}
                    </div>
                    <p className="text-[11.5px] text-[#cbd5e1]">{ct.difference}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => speakCrushed(ct.pairExampleA.reading || ct.pairExampleA.jp)}
                        className="text-left rounded-[8px] bg-[#0a0d12] border border-white/[0.08] p-2 hover:border-[#38bdf8]/45 cursor-pointer"
                      >
                        <div className="font-[var(--font-jp)] text-white font-semibold" lang="ja">
                          {ct.pairExampleA.jp}
                        </div>
                        <div className="text-[10.5px] text-[#94a3b8]">{ct.pairExampleA.en}</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => speakCrushed(ct.pairExampleB.reading || ct.pairExampleB.jp)}
                        className="text-left rounded-[8px] bg-[#0a0d12] border border-white/[0.08] p-2 hover:border-[#a78bfa]/45 cursor-pointer"
                      >
                        <div className="font-[var(--font-jp)] text-white font-semibold" lang="ja">
                          {ct.pairExampleB.jp}
                        </div>
                        <div className="text-[10.5px] text-[#94a3b8]">{ct.pairExampleB.en}</div>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Inline Contextual Sense Check (Honest E2 Recognition / E1 Assisted) */}
            <div
              data-testid="sense-studio-check"
              className="rounded-[12px] bg-[#090d14] border border-[#38bdf8]/30 p-3.5 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[10.5px] font-mono uppercase tracking-[0.13em] text-[#7dd3fc]">
                  Contextual Sense Check
                </div>
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      { id: 'context_register' as const, label: 'Register' },
                      { id: 'collocation_particle' as const, label: 'Collocation' },
                      { id: 'contrast_trap' as const, label: 'Contrast Trap' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setCheckMode(m.id)}
                      className={`px-2 py-0.5 rounded text-[10px] font-mono border cursor-pointer ${
                        checkMode === m.id
                          ? 'bg-[#38bdf8]/22 border-[#38bdf8]/60 text-white'
                          : 'bg-black border-white/[0.08] text-[#94a3b8]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="text-xs font-medium text-white">{checkQuestion.prompt}</div>

              {showCheckHint && (
                <div className="text-[11px] text-[#fde68a] bg-[#fbbf24]/10 border border-[#fbbf24]/30 rounded-[7px] px-2.5 py-1.5">
                  Hint (counts as assisted): {checkQuestion.hint}
                </div>
              )}

              <div className="grid grid-cols-1 gap-1.5">
                {checkQuestion.options.map((opt) => {
                  const isPicked = pickedOptionId === opt.id;
                  const showState = Boolean(pickedOptionId);
                  const cls = showState
                    ? opt.isCorrect
                      ? 'bg-[#34d399]/16 border-[#34d399]/55 text-white'
                      : isPicked
                        ? 'bg-[#fb7185]/16 border-[#fb7185]/55 text-[#fecdd3]'
                        : 'bg-black/60 border-white/[0.06] text-[#64748b]'
                    : 'bg-black border-white/[0.1] text-white hover:border-[#38bdf8]/55';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={Boolean(pickedOptionId)}
                      onClick={() => handleAnswerCheck(opt.id)}
                      className={`w-full text-left rounded-[9px] border px-3 py-2 cursor-pointer disabled:cursor-default transition-colors ${cls}`}
                    >
                      <div className="font-[var(--font-jp)] text-sm font-semibold" lang="ja">
                        {opt.jp}
                      </div>
                      {showState && (
                        <div className="text-[10.5px] opacity-85 mt-0.5">{opt.sublabel}</div>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {!pickedOptionId ? (
                  <button
                    type="button"
                    onClick={() => setShowCheckHint(true)}
                    className="text-[10.5px] font-mono text-[#94a3b8] hover:text-white cursor-pointer"
                  >
                    Show hint (marks assisted)
                  </button>
                ) : (
                  <div className="text-[11px] text-[#cbd5e1] flex-1 min-w-0">
                    <span className={pickedOption?.isCorrect ? 'text-[#6ee7b7] font-semibold' : 'text-[#fda4af] font-semibold'}>
                      {pickedOption?.isCorrect
                        ? showCheckHint
                          ? 'Matched (assisted). '
                          : 'Clean match logged. '
                        : 'Missed. '}
                    </span>
                    {checkQuestion.explanation}
                    {pickedOption?.isCorrect && !showCheckHint && /[\u4e00-\u9faf]/.test(active.lemma) && (
                      <div className="mt-1.5 inline-flex flex-wrap items-center gap-1 text-[10px] font-mono">
                        <span className="px-1.5 py-0.5 rounded bg-[#f472b6]/12 border border-[#f472b6]/35 text-[#fbcfe8]">
                          Sakura · Sense
                        </span>
                        {checkMode === 'contrast_trap' && (
                          <span className="px-1.5 py-0.5 rounded bg-[#fb7185]/12 border border-[#fb7185]/35 text-[#fecdd3]">
                            Redshift · Contrast
                          </span>
                        )}
                        <span className="px-1.5 py-0.5 rounded bg-[#34d399]/12 border border-[#34d399]/35 text-[#a7f3d0]">
                          Kotodama · JP Context
                        </span>
                      </div>
                    )}
                  </div>
                )}
                {pickedOptionId && (
                  <button
                    type="button"
                    onClick={() => setCheckSeed((s) => s + 1)}
                    className="px-2.5 py-1 rounded-[7px] bg-white/[0.08] hover:bg-white/[0.14] text-[10.5px] font-mono text-white cursor-pointer"
                  >
                    Retry
                  </button>
                )}
              </div>
            </div>

            {/* AI.RI Tip + Connected Living Routes */}
            <div className="rounded-[10px] bg-black/80 border border-white/[0.08] p-3 flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-[10px] font-mono uppercase tracking-[0.13em] text-[#7dd3fc] flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3" /> AI.RI Note
                </div>
                <p className="text-xs text-[#e2e8f0] leading-relaxed">{active.airiTip}</p>
              </div>
              <button
                type="button"
                onClick={() => speakCrushed(active.contexts[0]?.naturalExample.reading || active.reading)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] bg-[#38bdf8]/14 border border-[#38bdf8]/40 text-[11px] font-mono text-[#bae6fd] hover:text-white cursor-pointer shrink-0"
              >
                <Volume2 className="w-3.5 h-3.5" /> Hear Example
              </button>
            </div>

            {linkedRoutes.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#64748b] mr-1">
                  Practice in routes:
                </span>
                {linkedRoutes.map((rt) => (
                  <button
                    key={rt.id}
                    type="button"
                    onClick={() => onOpenRoute(rt)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[7px] bg-black border border-white/[0.1] hover:border-[#38bdf8]/55 text-[11px] text-[#cbd5e1] hover:text-white cursor-pointer"
                  >
                    <span>{rt.title}</span>
                    <ArrowRight className="w-3 h-3 text-[#38bdf8]" />
                  </button>
                ))}
              </div>
            )}
          </SpotlightGlowCard>
        </div>
      </div>
    </div>
  );
};
