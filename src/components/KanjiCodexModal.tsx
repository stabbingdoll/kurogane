import { useMemo, useState } from 'react';
import { Award, Languages, Search, Sparkles, X } from 'lucide-react';
import { ALL_KANJI, getKanjiByChar, STAGE_METADATA } from '../data/kanjiCatalog';
import { buildContextSentence, getUnifiedReadings } from '../data/sentenceEngine';
import { AURA_META, evaluateKanjiAuras } from '../engine/auras';
import {
  getMode1Average,
  getMode2Average,
  getMode3ReadinessPercent,
  isKanjiAcquainted,
  isKanjiMode3Eligible,
} from '../engine/scoring';
import { KanjiEntry, KanjiProgress, StageNumber } from '../types/kanji';
import { kanaToRomaji } from '../utils/japanese';
import { JapaneseSentenceView } from './JapaneseSentenceView';
import { KanjiAuraFrame } from './KanjiAuraFrame';
import { StrokePracticePad } from './StrokePracticePad';

interface KanjiCodexModalProps {
  progressMap: Record<string, KanjiProgress>;
  initialSelectedChar?: string | null;
  onClose: () => void;
}

type StatusFilter = 'all' | 'evolved' | 'acquainted' | 'mastered' | 'unseen';

export function KanjiCodexModal({
  progressMap,
  initialSelectedChar = null,
  onClose,
}: KanjiCodexModalProps) {
  const [stageFilter, setStageFilter] = useState<StageNumber | 0>(0);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [query, setQuery] = useState('');
  const [selectedChar, setSelectedChar] = useState<string | null>(initialSelectedChar);
  const [showSentenceRomaji, setShowSentenceRomaji] = useState(true);
  const [visibleLimit, setVisibleLimit] = useState(120);

  const selectedKanji: KanjiEntry | null = selectedChar ? getKanjiByChar(selectedChar) ?? null : null;

  const selectedAuraProfile = useMemo(
    () => (selectedKanji ? evaluateKanjiAuras(progressMap[selectedKanji.char]) : null),
    [selectedKanji, progressMap]
  );

  const selectedReadings = useMemo(
    () => (selectedKanji ? getUnifiedReadings(selectedKanji, 6) : []),
    [selectedKanji]
  );

  const filteredKanji = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_KANJI.filter((k) => {
      if (stageFilter !== 0 && k.stage !== stageFilter) return false;
      const p = progressMap[k.char];
      if (statusFilter === 'unseen' && p && p.seenCount > 0) return false;
      if (statusFilter === 'evolved' && !evaluateKanjiAuras(p).isEvolved) return false;
      if (statusFilter === 'acquainted' && (!isKanjiAcquainted(p) || p?.mastered)) return false;
      if (statusFilter === 'mastered' && !p?.mastered) return false;

      if (!q) return true;
      if (k.char.includes(q)) return true;
      if (k.meaning.toLowerCase().includes(q)) return true;
      if (k.altMeanings.some((m) => m.toLowerCase().includes(q))) return true;
      if (k.category.toLowerCase().includes(q)) return true;
      if (k.kun.some((r) => r.includes(q) || kanaToRomaji(r).includes(q))) return true;
      if (k.on.some((r) => r.includes(q) || kanaToRomaji(r).includes(q))) return true;
      return false;
    });
  }, [stageFilter, statusFilter, query, progressMap]);

  const selectedSentences = useMemo(() => {
    if (!selectedKanji) return [];
    return [buildContextSentence(selectedKanji, 0), buildContextSentence(selectedKanji, 1)];
  }, [selectedKanji]);

  const getStatusInfo = (p?: KanjiProgress) => {
    if (p?.mastered) return { label: 'Mastered 極', color: 'text-[#f2cf7c]' };
    if (isKanjiMode3Eligible(p)) return { label: 'Kiwami Ready', color: 'text-[#e5b355]' };
    if (isKanjiAcquainted(p)) return { label: 'Acquainted', color: 'text-[#68e6b0]' };
    if (p && p.seenCount > 0) return { label: 'Learning', color: 'text-[#9bb0d4]' };
    return { label: 'Unseen', color: 'text-[#7c869b]' };
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="1,000 Kanji Codex and Writing Studio"
    >
      <div className="squircle-panel w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden animate-pop">
        {/* Top Modal Header */}
        <div className="px-5 sm:px-7 py-4 border-b border-white/[0.08] flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 className="font-[var(--font-display)] text-xl font-semibold text-white">
              {selectedKanji ? `Kanji Dossier · ${selectedKanji.char}` : '1,000 Kanji Codex'}
            </h2>
            <p className="text-xs text-[#8f99ad] mt-0.5">
              {selectedKanji
                ? `${STAGE_METADATA[selectedKanji.stage].title} · ${selectedKanji.strokes} strokes · ${selectedKanji.jlpt} · Rank #${selectedKanji.freqRank}`
                : `${filteredKanji.length} of 1,000 kanji shown · Click any character to study sentences, evolution auras & strokes`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {selectedKanji && (
              <button
                type="button"
                onClick={() => setSelectedChar(null)}
                className="squircle-btn px-3.5 py-2 text-xs font-medium text-[#cfd6e3] bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 whitespace-nowrap"
              >
                All 1,000 Kanji
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Kanji Codex"
              className="squircle-btn p-2 text-[#a8b2c6] hover:text-white bg-white/[0.05] hover:bg-white/[0.1] border border-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Detail Inspector & Writing Studio View */}
        {selectedKanji ? (
          <div className="p-5 sm:p-7 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Identity & Stroke Practice Pad */}
            <div className="lg:col-span-5 flex flex-col items-center gap-5">
              <KanjiAuraFrame
                progress={progressMap[selectedKanji.char]}
                size="lg"
                interactiveBadge
                className="kanji-monolith w-full p-6 flex flex-col items-center text-center"
              >
                <div className={`text-xs font-medium mb-2 ${getStatusInfo(progressMap[selectedKanji.char]).color}`}>
                  {getStatusInfo(progressMap[selectedKanji.char]).label}
                </div>
                <div className="font-[var(--font-kanji)] text-8xl leading-none text-white my-2" lang="ja">
                  {selectedKanji.char}
                </div>
                <div className="text-lg font-medium text-white capitalize mt-2">
                  {selectedKanji.meaning}
                </div>
                {selectedKanji.altMeanings.length > 0 && (
                  <div className="text-xs text-[#8d98ad] mt-0.5">
                    Also: {selectedKanji.altMeanings.join(', ')}
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2 w-full mt-5 pt-4 border-t border-white/[0.07] text-xs font-mono tabular-nums">
                  <div>
                    <div className="text-[#7c869b]">Mode 1</div>
                    <div className="text-white mt-0.5">
                      {getMode1Average(progressMap[selectedKanji.char])}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[#7c869b]">Mode 2</div>
                    <div className="text-white mt-0.5">
                      {getMode2Average(progressMap[selectedKanji.char])}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[#7c869b]">Kiwami</div>
                    <div className="text-[#d9a441] mt-0.5">
                      {progressMap[selectedKanji.char]?.mastered
                        ? '極'
                        : `${getMode3ReadinessPercent(progressMap[selectedKanji.char])}%`}
                    </div>
                  </div>
                </div>
              </KanjiAuraFrame>

              <div className="squircle-card w-full p-5 flex flex-col items-center">
                <div className="text-xs text-[#9aa5ba] mb-3">
                  Interactive Writing Practice ({selectedKanji.strokes} strokes)
                </div>
                <StrokePracticePad
                  kanjiChar={selectedKanji.char}
                  targetStrokes={selectedKanji.strokes}
                  initialShowGhost={true}
                  compact
                />
              </div>
            </div>

            {/* Right: Evolution Story, Clean Common Readings, Compounds, Sentences */}
            <div className="lg:col-span-7 space-y-5">
              {/* Active Evolution Auras Breakdown */}
              {selectedAuraProfile && selectedAuraProfile.isEvolved && (
                <div className="squircle-card p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                      <Sparkles
                        className="w-4 h-4"
                        style={{
                          color:
                            selectedAuraProfile.fusion?.primaryHex ??
                            selectedAuraProfile.primaryAura?.accentHex ??
                            '#9ad8ff',
                        }}
                      />
                      <span>
                        {selectedAuraProfile.fusion
                          ? `Aura Fusion · ${selectedAuraProfile.fusion.title}`
                          : 'Active Evolution Auras'}
                      </span>
                    </div>
                    <span className="text-xs font-mono text-[#9aa5ba]">
                      {selectedAuraProfile.auras.length} active · Peak Tier {selectedAuraProfile.highestTier}/5
                    </span>
                  </div>

                  {selectedAuraProfile.fusion && (
                    <p className="text-xs text-[#c5cedf]">
                      {selectedAuraProfile.fusion.subtitle}
                    </p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {selectedAuraProfile.auras.map((aura) => (
                      <div
                        key={aura.type}
                        className="rounded-[14px] bg-[#11151e] border border-white/[0.07] p-3"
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
                            {aura.tierName} {aura.romanTier}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#b4bfd2] mt-1 leading-snug">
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
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Unified Common Readings (Kun'yomi / On'yomi labels removed) */}
              <div className="squircle-card p-5">
                <div className="text-xs text-[#8994a9] mb-1.5">Common Readings</div>
                <div className="text-sm font-[var(--font-jp)] text-white leading-relaxed" lang="ja">
                  {selectedReadings.length > 0
                    ? selectedReadings.map((r) => `${r} (${kanaToRomaji(r)})`).join(' · ')
                    : '—'}
                </div>
              </div>

              <div className="squircle-card p-5">
                <div className="text-xs text-[#8994a9] mb-3">Key Expressions</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {selectedKanji.examples.map((ex, i) => (
                    <div
                      key={i}
                      className="rounded-[14px] bg-[#11151e] border border-white/[0.06] p-3.5"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-lg font-[var(--font-jp)] text-white" lang="ja">
                          {ex.word}
                        </span>
                        <span className="text-xs text-[#9bb0d4] font-[var(--font-jp)]" lang="ja">
                          {ex.reading}
                        </span>
                      </div>
                      <div className="text-xs text-[#8d98ad] mt-1">{ex.english}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="squircle-card p-5">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div className="text-xs text-[#8994a9]">Contextual Japanese Sentences</div>
                  <button
                    type="button"
                    onClick={() => setShowSentenceRomaji((v) => !v)}
                    className={`squircle-btn inline-flex items-center gap-1.5 px-3 py-1 text-xs border ${
                      showSentenceRomaji
                        ? 'bg-[#7e9bc8]/20 border-[#7e9bc8]/45 text-[#c9defa]'
                        : 'bg-white/[0.05] border-white/10 text-[#b4bfd2]'
                    }`}
                  >
                    <Languages className="w-3.5 h-3.5" />
                    Romaji {showSentenceRomaji ? 'On' : 'Off'}
                  </button>
                </div>

                <div className="space-y-4">
                  {selectedSentences.map((s) => (
                    <div
                      key={s.id}
                      className="rounded-[16px] bg-[#0e1118] border border-white/[0.06] p-4 space-y-2"
                    >
                      <JapaneseSentenceView
                        sentence={s}
                        showRomaji={showSentenceRomaji}
                        revealedChar={selectedKanji.char}
                        size="sm"
                      />
                      <div className="text-xs text-[#8d98ad] pt-1 border-t border-white/[0.05]">
                        {s.english}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* 1,000 Kanji Filterable Grid */
          <div className="flex flex-col min-h-0 flex-1">
            {/* Filter Toolbar */}
            <div className="px-5 sm:px-7 py-3.5 border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-3 shrink-0 bg-[#121620]/80">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-4 h-4 text-[#7c869b] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setVisibleLimit(120);
                  }}
                  placeholder="Search kanji, meaning, reading, or romaji..."
                  aria-label="Search 1,000 Kanji"
                  className="w-full pl-10 pr-4 py-2 rounded-[14px] bg-[#0c0f15] border border-white/10 text-sm text-white placeholder:text-[#6d7688] focus:outline-none focus:border-[#d9a441]/55"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 p-1 rounded-[14px] bg-[#0c0f15] border border-white/[0.07]">
                  {([0, 1, 2, 3, 4] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        setStageFilter(st);
                        setVisibleLimit(120);
                      }}
                      className={`px-2.5 py-1 text-xs rounded-[10px] transition-colors whitespace-nowrap ${
                        stageFilter === st
                          ? 'bg-white/12 text-white font-medium'
                          : 'text-[#8994a9] hover:text-white'
                      }`}
                    >
                      {st === 0 ? 'All' : `Stage ${st}`}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1 p-1 rounded-[14px] bg-[#0c0f15] border border-white/[0.07]">
                  {(
                    [
                      ['all', 'Any'],
                      ['evolved', 'Evolved'],
                      ['acquainted', 'Acquainted'],
                      ['mastered', 'Mastered'],
                      ['unseen', 'Unseen'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setStatusFilter(key);
                        setVisibleLimit(120);
                      }}
                      className={`px-2.5 py-1 text-xs rounded-[10px] transition-colors whitespace-nowrap ${
                        statusFilter === key
                          ? 'bg-white/12 text-white font-medium'
                          : 'text-[#8994a9] hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Grid */}
            <div className="p-5 sm:p-7 overflow-y-auto flex-1">
              {filteredKanji.length === 0 ? (
                <div className="py-16 text-center text-sm text-[#8994a9]">
                  No kanji match your current filter.
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 gap-2.5">
                    {filteredKanji.slice(0, visibleLimit).map((k) => {
                      const p = progressMap[k.char];
                      const auraProfile = evaluateKanjiAuras(p);
                      const isMastered = p?.mastered;
                      const isAcq = isKanjiAcquainted(p);
                      const seen = Boolean(p && p.seenCount > 0);
                      return (
                        <button
                          key={k.char}
                          type="button"
                          onClick={() => setSelectedChar(k.char)}
                          aria-label={`Inspect kanji ${k.char}, meaning ${k.meaning}${
                            auraProfile.isEvolved ? `, evolved aura ${auraProfile.badgeTitle}` : ''
                          }`}
                          className="group rounded-[18px] p-0 bg-transparent border-0 text-center cursor-pointer block w-full transition-transform active:scale-[0.97]"
                        >
                          <KanjiAuraFrame
                            progress={p}
                            size="sm"
                            interactiveBadge={false}
                            className={`w-full h-full rounded-[18px] p-3 border flex flex-col items-center justify-between gap-1 transition-colors ${
                              isMastered
                                ? 'bg-[#d9a441]/12 border-[#d9a441]/45 group-hover:border-[#d9a441]'
                                : isAcq
                                  ? 'bg-[#2ec486]/10 border-[#2ec486]/35 group-hover:border-[#2ec486]/70'
                                  : seen
                                    ? 'bg-[#1b212e] border-white/15 group-hover:border-white/30'
                                    : 'bg-[#12151e] border-white/[0.06] group-hover:border-white/20'
                            }`}
                          >
                            <div className="w-full flex items-center justify-between text-[10px] font-mono text-[#7c869b]">
                              <span>S{k.stage}</span>
                              {!auraProfile.isEvolved &&
                                (isMastered ? (
                                  <Award className="w-3 h-3 text-[#d9a441]" />
                                ) : (
                                  <span>{k.strokes}</span>
                                ))}
                            </div>
                            <span className="font-[var(--font-kanji)] text-3xl text-white my-0.5" lang="ja">
                              {k.char}
                            </span>
                            <span className="text-[11px] text-[#a7b2c6] truncate w-full capitalize">
                              {k.meaning}
                            </span>
                          </KanjiAuraFrame>
                        </button>
                      );
                    })}
                  </div>

                  {visibleLimit < filteredKanji.length && (
                    <div className="mt-6 text-center">
                      <button
                        type="button"
                        onClick={() => setVisibleLimit((prev) => prev + 200)}
                        className="squircle-btn px-5 py-2.5 text-sm font-medium text-[#dce3f0] bg-white/[0.06] hover:bg-white/[0.12] border border-white/10"
                      >
                        Load More ({filteredKanji.length - visibleLimit} remaining)
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
