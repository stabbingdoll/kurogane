import { useMemo, useState } from 'react';
import { Award, BookMarked, Languages, Search, Sparkles, X } from 'lucide-react';
import { ALL_KANJI, getKanjiByChar, STAGE_METADATA } from '../data/kanjiCatalog';
import {
  ALL_LEXICON_ENTRIES,
  getHeroinesForKanji,
  getLexiconForKanji,
  LEXICON_DOMAIN_COUNTS,
  LEXICON_TOTAL_COUNT,
} from '../data/lexiconIndex';
import { buildContextSentence, getUnifiedReadings } from '../data/sentenceEngine';
import { AURA_META, evaluateKanjiAuras } from '../engine/auras';
import {
  getMode1Average,
  getMode2Average,
  getMode3ReadinessPercent,
  isKanjiAcquainted,
  isKanjiMode3Eligible,
} from '../engine/scoring';
import { KanjiEntry, KanjiProgress, LexiconDomain, StageNumber } from '../types/kanji';
import { kanaToRomaji } from '../utils/japanese';
import { HeroineCircleAvatar, HEROINE_AVATAR_META, HeroineWordLabelRow } from './HeroineAvatarBadge';
import { JapaneseSentenceView } from './JapaneseSentenceView';
import { KanjiAuraFrame, LivingKanjiGlyph } from './KanjiAuraFrame';
import { StrokePracticePad } from './StrokePracticePad';

interface KanjiCodexModalProps {
  progressMap: Record<string, KanjiProgress>;
  discoveredWordIds?: string[];
  initialSelectedChar?: string | null;
  onClose: () => void;
}

type CodexTab = 'kanji' | 'lexicon';
type StatusFilter = 'all' | 'evolved' | 'acquainted' | 'mastered' | 'unseen';
type LexiconFilter = 'all' | LexiconDomain | 'discovered';

const DOMAIN_META: Record<LexiconDomain, { label: string; color: string }> = {
  daily: { label: 'Daily & Core', color: '#9bb0d4' },
  shinto: { label: 'Shinto & Tradition', color: '#f5d076' },
  anime: { label: 'Anime & Manuscript', color: '#f472b6' },
};

export function KanjiCodexModal({
  progressMap,
  discoveredWordIds = [],
  initialSelectedChar = null,
  onClose,
}: KanjiCodexModalProps) {
  const [activeTab, setActiveTab] = useState<CodexTab>('kanji');
  const [stageFilter, setStageFilter] = useState<StageNumber | 0>(0);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [query, setQuery] = useState('');
  const [selectedChar, setSelectedChar] = useState<string | null>(initialSelectedChar);
  const [showSentenceRomaji, setShowSentenceRomaji] = useState(true);
  const [visibleLimit, setVisibleLimit] = useState(120);

  // Lexicon tab state
  const [lexiconQuery, setLexiconQuery] = useState('');
  const [lexiconDomain, setLexiconDomain] = useState<LexiconFilter>('all');
  const [lexiconLimit, setLexiconLimit] = useState(60);

  const discoveredSet = useMemo(() => new Set(discoveredWordIds), [discoveredWordIds]);
  const selectedKanji: KanjiEntry | null = selectedChar ? getKanjiByChar(selectedChar) ?? null : null;

  const selectedAuraProfile = useMemo(
    () => (selectedKanji ? evaluateKanjiAuras(progressMap[selectedKanji.char]) : null),
    [selectedKanji, progressMap]
  );

  const selectedReadings = useMemo(
    () => (selectedKanji ? getUnifiedReadings(selectedKanji, 6) : []),
    [selectedKanji]
  );

  const selectedLexiconWords = useMemo(
    () => (selectedKanji ? getLexiconForKanji(selectedKanji.char) : []),
    [selectedKanji]
  );

  const selectedKanjiHeroines = useMemo(
    () => (selectedKanji ? getHeroinesForKanji(selectedKanji.char) : []),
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
      if (k.allMeanings.some((m) => m.toLowerCase().includes(q))) return true;
      if (k.category.toLowerCase().includes(q)) return true;
      if (k.kun.some((r) => r.includes(q) || kanaToRomaji(r).includes(q))) return true;
      if (k.on.some((r) => r.includes(q) || kanaToRomaji(r).includes(q))) return true;
      return false;
    });
  }, [stageFilter, statusFilter, query, progressMap]);

  const filteredLexicon = useMemo(() => {
    const q = lexiconQuery.trim().toLowerCase();
    return ALL_LEXICON_ENTRIES.filter((entry) => {
      if (lexiconDomain === 'discovered' && !discoveredSet.has(entry.id)) return false;
      if (
        lexiconDomain !== 'all' &&
        lexiconDomain !== 'discovered' &&
        entry.domain !== lexiconDomain
      ) {
        return false;
      }
      if (!q) return true;
      if (entry.word.includes(q)) return true;
      if (entry.reading.includes(q)) return true;
      if (entry.meaning.toLowerCase().includes(q)) return true;
      if (kanaToRomaji(entry.reading).toLowerCase().includes(q)) return true;
      return false;
    });
  }, [lexiconQuery, lexiconDomain, discoveredSet]);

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
      aria-label={`Kurogane Kanji Codex and ${LEXICON_TOTAL_COUNT.toLocaleString()}-Word Lexicon`}
    >
      <div className="squircle-panel w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden animate-pop">
        {/* Top Modal Header + Atlas / Lexicon Tab Switcher */}
        <div className="px-5 sm:px-7 py-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-4 shrink-0">
          <div>
            <h2 className="font-[var(--font-display)] text-xl font-semibold text-white">
              {selectedKanji
                ? `Kanji Dossier · ${selectedKanji.char}`
                : activeTab === 'lexicon'
                  ? `Manuscript Lexicon (${LEXICON_TOTAL_COUNT.toLocaleString()} Words)`
                  : `${ALL_KANJI.length.toLocaleString()} Kanji Atlas`}
            </h2>
            <p className="text-xs text-[#8f99ad] mt-0.5">
              {selectedKanji
                ? `${STAGE_METADATA[selectedKanji.stage].title} · ${selectedKanji.strokes} strokes · ${selectedKanji.jlpt} · Rank #${selectedKanji.freqRank}`
                : activeTab === 'lexicon'
                  ? `${filteredLexicon.length.toLocaleString()} of ${LEXICON_TOTAL_COUNT.toLocaleString()} words · Daily (${LEXICON_DOMAIN_COUNTS.daily.toLocaleString()}), Shinto (${LEXICON_DOMAIN_COUNTS.shinto.toLocaleString()}), Anime (${LEXICON_DOMAIN_COUNTS.anime.toLocaleString()})`
                  : `${filteredKanji.length.toLocaleString()} of ${ALL_KANJI.length.toLocaleString()} kanji shown · Click any character to inspect living auras, lexicon compounds & strokes`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!selectedKanji && (
              <div
                role="tablist"
                aria-label="Codex sections"
                className="flex items-center gap-1 p-1 rounded-[14px] bg-[#0c0f15] border border-white/[0.08]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'kanji'}
                  data-testid="codex-tab-kanji"
                  onClick={() => setActiveTab('kanji')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-[10px] transition-colors whitespace-nowrap cursor-pointer ${
                    activeTab === 'kanji'
                      ? 'bg-white/14 text-white'
                      : 'text-[#8994a9] hover:text-white'
                  }`}
                >
                  Kanji Atlas ({ALL_KANJI.length.toLocaleString()})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'lexicon'}
                  data-testid="codex-tab-lexicon"
                  onClick={() => setActiveTab('lexicon')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-[10px] transition-colors whitespace-nowrap cursor-pointer ${
                    activeTab === 'lexicon'
                      ? 'bg-[#f5d076]/20 text-[#fef3c7]'
                      : 'text-[#8994a9] hover:text-white'
                  }`}
                >
                  <BookMarked className="w-3.5 h-3.5 text-[#f5d076]" />
                  <span>Lexicon ({LEXICON_TOTAL_COUNT.toLocaleString()})</span>
                </button>
              </div>
            )}

            {selectedKanji && (
              <button
                type="button"
                onClick={() => setSelectedChar(null)}
                className="squircle-btn px-3.5 py-2 text-xs font-medium text-[#cfd6e3] bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 whitespace-nowrap cursor-pointer"
              >
                {activeTab === 'lexicon' ? 'Back to Lexicon' : `All ${ALL_KANJI.length.toLocaleString()} Kanji`}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Kanji Codex"
              className="squircle-btn p-2 text-[#a8b2c6] hover:text-white bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* VIEW 1: KANJI DETAIL DOSSIER & WRITING STUDIO */}
        {selectedKanji ? (
          <div className="p-5 sm:p-7 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Living Glyph Monolith & Stroke Practice Pad */}
            <div className="lg:col-span-5 flex flex-col items-center gap-5">
              <KanjiAuraFrame
                progress={progressMap[selectedKanji.char]}
                size="lg"
                interactiveBadge
                className="kanji-monolith w-full p-6 flex flex-col items-center text-center"
              >
                <div
                  className={`text-xs font-medium mb-2 ${
                    getStatusInfo(progressMap[selectedKanji.char]).color
                  }`}
                >
                  {getStatusInfo(progressMap[selectedKanji.char]).label}
                </div>
                <div className="font-[var(--font-kanji)] text-8xl leading-none my-2" lang="ja">
                  <LivingKanjiGlyph
                    char={selectedKanji.char}
                    progress={progressMap[selectedKanji.char]}
                  />
                </div>
                <div className="text-lg font-medium text-white capitalize mt-2">
                  {selectedKanji.meaning}
                </div>
                {selectedKanji.allMeanings.length > 1 && (
                  <div className="text-xs text-[#9aa5ba] mt-0.5 leading-relaxed">
                    Nuances: {selectedKanji.allMeanings.slice(1).join(', ')}
                  </div>
                )}

                <div className="relative z-10 grid grid-cols-4 gap-2 w-full mt-5 rounded-[14px] bg-[#0b0e16]/85 border border-white/[0.08] px-3 py-2.5 text-xs font-mono tabular-nums backdrop-blur-sm">
                  <div>
                    <div className="text-[#8a94a8]">Mode 1</div>
                    <div className="text-white mt-0.5">
                      {getMode1Average(progressMap[selectedKanji.char])}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[#8a94a8]">Mode 2</div>
                    <div className="text-white mt-0.5">
                      {getMode2Average(progressMap[selectedKanji.char])}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[#8a94a8]">XP</div>
                    <div className="text-[#f5d076] mt-0.5">
                      {progressMap[selectedKanji.char]?.kanjiXp ?? 0}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#8a94a8]">Kiwami</div>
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

            {/* Right: Evolution Story, Clean Common Readings, Cross-Indexed Lexicon Words, Sentences */}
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
                      {selectedAuraProfile.auras.length} active · Peak Tier{' '}
                      {selectedAuraProfile.highestTier}/5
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

              {/* Cross-Indexed Lexicon Words Containing This Kanji */}
              {selectedLexiconWords.length > 0 && (
                <div className="squircle-card p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="text-xs text-[#8994a9]">
                      Manuscript &amp; Bishoujo Compounds ({selectedLexiconWords.length} words)
                    </div>
                    <span className="text-[11px] font-mono text-[#f5d076] tabular-nums">
                      {
                        selectedLexiconWords.filter((w) => discoveredSet.has(w.id)).length
                      }{' '}
                      forged
                    </span>
                  </div>

                  {selectedKanjiHeroines.length > 0 && (
                    <div
                      data-testid="codex-kanji-heroines"
                      className="mb-3 pb-3 border-b border-white/[0.07] flex flex-wrap items-center gap-2 text-xs text-[#b4bfd2]"
                    >
                      <span className="text-[11px] text-[#8994a9]">
                        Appears in words used by:
                      </span>
                      {selectedKanjiHeroines.map(({ id, wordCount }) => {
                        const hMeta = HEROINE_AVATAR_META[id];
                        return (
                          <span
                            key={id}
                            className="inline-flex items-center gap-1.5 pr-1"
                            title={`This kanji appears in words used by: ${hMeta.name} (${wordCount} words)`}
                          >
                            <HeroineCircleAvatar heroineId={id} size="xs" />
                            <span className="font-medium text-white">{hMeta.name}</span>
                            <span className="text-[10px] font-mono text-[#8994a9] tabular-nums">
                              ({wordCount})
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
                    {selectedLexiconWords.slice(0, 60).map((w) => {
                      const isForged = discoveredSet.has(w.id);
                      const dMeta = DOMAIN_META[w.domain];
                      return (
                        <div
                          key={w.id}
                          className={`rounded-[14px] border p-3 ${
                            isForged
                              ? 'bg-[#231d12] border-[#f5d076]/45'
                              : 'bg-[#11151e] border-white/[0.06]'
                          }`}
                        >
                          <HeroineWordLabelRow heroines={w.heroines} compact />
                          <div className="flex items-baseline justify-between gap-2">
                            <span
                              className={`text-base font-[var(--font-jp)] font-medium ${
                                isForged ? 'text-[#fef3c7]' : 'text-white'
                              }`}
                              lang="ja"
                            >
                              {w.word}
                            </span>
                            <span className="text-xs text-[#9bb0d4] font-[var(--font-jp)]" lang="ja">
                              {w.reading}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 mt-1 text-[11px]">
                            <span className="text-[#9ca7bc] truncate">{w.meaning}</span>
                            <span
                              className="shrink-0 font-mono text-[10px]"
                              style={{ color: isForged ? '#f5d076' : dMeta.color }}
                            >
                              {isForged ? '★ Forged' : dMeta.label.split(' ')[0]}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="squircle-card p-5">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div className="text-xs text-[#8994a9]">Contextual Japanese Sentences</div>
                  <button
                    type="button"
                    onClick={() => setShowSentenceRomaji((v) => !v)}
                    className={`squircle-btn inline-flex items-center gap-1.5 px-3 py-1 text-xs border cursor-pointer ${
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
        ) : activeTab === 'lexicon' ? (
          /* VIEW 2: 5,000+ JAPANESE MANUSCRIPT LEXICON DICTIONARY TAB */
          <div className="flex flex-col min-h-0 flex-1">
            <div className="px-5 sm:px-7 py-3.5 border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-3 shrink-0 bg-[#121620]/80">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search className="w-4 h-4 text-[#7c869b] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  data-testid="lexicon-search"
                  value={lexiconQuery}
                  onChange={(e) => {
                    setLexiconQuery(e.target.value);
                    setLexiconLimit(60);
                  }}
                  placeholder="Search 5,000+ words (e.g. 神社, isekai, shrine, sword)..."
                  aria-label="Search Japanese Lexicon"
                  className="w-full pl-10 pr-4 py-2 rounded-[14px] bg-[#0c0f15] border border-white/10 text-sm text-white placeholder:text-[#6d7688] focus:outline-none focus:border-[#f5d076]/55"
                />
              </div>

              <div className="flex items-center gap-1 p-1 rounded-[14px] bg-[#0c0f15] border border-white/[0.07] overflow-x-auto">
                {(
                  [
                    ['all', 'All'],
                    ['daily', 'Daily & Core'],
                    ['shinto', 'Shinto & Tradition'],
                    ['anime', 'Anime & Manuscript'],
                    ['discovered', `Forged (${discoveredWordIds.length})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    data-testid={`lexicon-filter-${key}`}
                    onClick={() => {
                      setLexiconDomain(key);
                      setLexiconLimit(60);
                    }}
                    className={`px-2.5 py-1 text-xs rounded-[10px] transition-colors whitespace-nowrap cursor-pointer ${
                      lexiconDomain === key
                        ? 'bg-white/14 text-white font-medium'
                        : 'text-[#8994a9] hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-5 sm:p-7 overflow-y-auto flex-1">
              {filteredLexicon.length === 0 ? (
                <div className="py-16 text-center text-sm text-[#8994a9]">
                  {lexiconDomain === 'discovered'
                    ? 'No forged words logged yet. Trigger the Golden Active Recall Forge in Mode 1 to discover vocabulary!'
                    : 'No lexicon entries match your search.'}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {filteredLexicon.slice(0, lexiconLimit).map((entry) => {
                      const isForged = discoveredSet.has(entry.id);
                      const dMeta = DOMAIN_META[entry.domain];
                      return (
                        <div
                          key={entry.id}
                          data-testid="lexicon-row"
                          className={`rounded-[16px] border px-4 py-3 flex items-center justify-between gap-3 ${
                            isForged
                              ? 'bg-[#221c12] border-[#f5d076]/45'
                              : 'bg-[#121620] border-white/[0.07]'
                          }`}
                        >
                          <div className="min-w-0">
                            <HeroineWordLabelRow heroines={entry.heroines} compact />
                            <div className="flex items-baseline gap-2.5 flex-wrap">
                              <span
                                className={`font-[var(--font-jp)] text-lg font-semibold ${
                                  isForged ? 'text-[#fef3c7]' : 'text-white'
                                }`}
                                lang="ja"
                              >
                                {entry.word}
                              </span>
                              <span
                                className="font-[var(--font-jp)] text-xs text-[#9bb0d4]"
                                lang="ja"
                              >
                                {entry.reading}
                              </span>
                              <span className="text-[11px] font-mono text-[#7c869b]">
                                {kanaToRomaji(entry.reading)}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 mt-0.5 text-xs">
                              <span className="text-[#cfd7e6] truncate">{entry.meaning}</span>
                              <span aria-hidden="true" className="text-white/20">
                                ·
                              </span>
                              <span
                                className="text-[11px] shrink-0"
                                style={{ color: isForged ? '#f5d076' : dMeta.color }}
                              >
                                {isForged ? '★ Forged' : dMeta.label}
                              </span>
                            </div>
                          </div>

                          {/* Clickable Constituent Kanji Quick-Jump Buttons */}
                          {entry.kanjiChars.length > 0 && (
                            <div className="flex items-center gap-1 shrink-0">
                              {entry.kanjiChars.slice(0, 4).map((ch) => {
                                const inAtlas = Boolean(getKanjiByChar(ch));
                                if (!inAtlas) {
                                  return (
                                    <span
                                      key={ch}
                                      title={`「${ch}」 — Out-of-Atlas Frontier kanji`}
                                      aria-label={`Frontier kanji ${ch} (not yet in Atlas)`}
                                      className="h-8 px-2 rounded-[10px] bg-white/[0.03] border border-dashed border-white/15 inline-flex items-center gap-1 text-[#7c869b] select-none cursor-default"
                                    >
                                      <span className="font-[var(--font-kanji)] text-sm leading-none text-[#8f99ad]" lang="ja">
                                        {ch}
                                      </span>
                                      <span className="text-[9px] uppercase tracking-wider text-[#6d7688]">
                                        Frontier
                                      </span>
                                    </span>
                                  );
                                }
                                return (
                                  <button
                                    key={ch}
                                    type="button"
                                    title={`Inspect Kanji 「${ch}」`}
                                    onClick={() => setSelectedChar(ch)}
                                    className="w-8 h-8 rounded-[10px] bg-[#0c0f15] hover:bg-[#1e2536] border border-white/10 hover:border-[#f5d076]/50 flex items-center justify-center cursor-pointer transition-colors"
                                  >
                                    <LivingKanjiGlyph
                                      char={ch}
                                      progress={progressMap[ch]}
                                      className="font-[var(--font-kanji)] text-base leading-none"
                                    />
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {lexiconLimit < filteredLexicon.length && (
                    <div className="mt-6 text-center">
                      <button
                        type="button"
                        onClick={() => setLexiconLimit((prev) => prev + 80)}
                        className="squircle-btn px-5 py-2.5 text-sm font-medium text-[#dce3f0] bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 cursor-pointer"
                      >
                        Load More ({(filteredLexicon.length - lexiconLimit).toLocaleString()} remaining)
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        ) : (
          /* VIEW 3: 1,000 KANJI FILTERABLE ATLAS GRID */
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
                  placeholder="Search kanji, reading, meaning..."
                  aria-label={`Search ${ALL_KANJI.length.toLocaleString()} Kanji`}
                  className="w-full pl-10 pr-4 py-2 rounded-[14px] bg-[#0c0f15] border border-white/10 text-sm text-white placeholder:text-[#6d7688] focus:outline-none focus:border-[#d9a441]/55"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 p-1 rounded-[14px] bg-[#0c0f15] border border-white/[0.07]">
                  {([0, 1, 2, 3, 4, 5] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        setStageFilter(st);
                        setVisibleLimit(120);
                      }}
                      className={`px-2.5 py-1 text-xs rounded-[10px] transition-colors whitespace-nowrap cursor-pointer ${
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
                      className={`px-2.5 py-1 text-xs rounded-[10px] transition-colors whitespace-nowrap cursor-pointer ${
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
                            <LivingKanjiGlyph
                              char={k.char}
                              progress={p}
                              className="font-[var(--font-kanji)] text-3xl my-0.5 leading-none"
                            />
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
                        className="squircle-btn px-5 py-2.5 text-sm font-medium text-[#dce3f0] bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 cursor-pointer"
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
