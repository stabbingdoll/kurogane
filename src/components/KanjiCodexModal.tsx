import { useMemo, useState } from 'react';
import { Award, BookMarked, Brain, Languages, Search, Sparkles, X } from 'lucide-react';
import { ALL_KANJI, getKanjiByChar, STAGE_METADATA } from '../data/kanjiCatalog';
import {
  ALL_LEXICON_ENTRIES,
  getLexiconForKanji,
  LEXICON_DOMAIN_COUNTS,
  LEXICON_TOTAL_COUNT,
} from '../data/lexiconIndex';
import { buildContextSentence, getUnifiedReadings } from '../data/sentenceEngine';
import {
  AURA2_CLASS_SPECS,
  evaluateLiveKanjiAura2,
  loadAura2CardTuning,
} from '../engine/aura2Engine';
import {
  CONDENSED_ESSENCES,
  getMaxTier,
  PRESTIGE_RANK_GROUPS,
} from '../engine/auraEssencePrototype';
import { COGNITIVE_STATES } from '../engine/viterbiCognitiveEngine';
import {
  getMode1Average,
  getMode2Average,
  getMode3ReadinessPercent,
  isKanjiAcquainted,
  isKanjiMode3Eligible,
} from '../engine/scoring';
import { KanjiEntry, KanjiProgress, LexiconDomain, StageNumber } from '../types/kanji';
import { kanaToRomaji } from '../utils/japanese';
import { JapaneseSentenceView } from './JapaneseSentenceView';
import { StrokePracticePad } from './StrokePracticePad';
import { AuraEvolutionCard } from './ui/AuraEvolutionCard';

interface KanjiCodexModalProps {
  progressMap: Record<string, KanjiProgress>;
  discoveredWordIds?: string[];
  initialSelectedChar?: string | null;
  initialTab?: 'kanji' | 'lexicon';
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
  initialTab = 'kanji',
  onClose,
}: KanjiCodexModalProps) {
  const [activeTab, setActiveTab] = useState<CodexTab>(initialTab);
  const [stageFilter, setStageFilter] = useState<StageNumber | 0>(0);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [query, setQuery] = useState('');
  const [selectedChar, setSelectedChar] = useState<string | null>(initialSelectedChar);
  const [showSentenceRomaji, setShowSentenceRomaji] = useState(true);
  const [visibleLimit, setVisibleLimit] = useState(64);
  const cardTuning = useMemo(() => loadAura2CardTuning(), []);

  // Lexicon tab state
  const [lexiconQuery, setLexiconQuery] = useState('');
  const [lexiconDomain, setLexiconDomain] = useState<LexiconFilter>('all');
  const [lexiconLimit, setLexiconLimit] = useState(60);

  const discoveredSet = useMemo(() => new Set(discoveredWordIds), [discoveredWordIds]);
  const selectedKanji: KanjiEntry | null = selectedChar ? getKanjiByChar(selectedChar) ?? null : null;

  const selectedAura2 = useMemo(
    () => (selectedKanji ? evaluateLiveKanjiAura2(selectedKanji.char, progressMap[selectedKanji.char]) : null),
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

  const filteredKanji = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_KANJI.filter((k) => {
      if (stageFilter !== 0 && k.stage !== stageFilter) return false;
      const p = progressMap[k.char];
      if (statusFilter === 'unseen' && p && p.seenCount > 0) return false;
      if (statusFilter === 'evolved' && evaluateLiveKanjiAura2(k.char, p).activeAuraCount === 0) return false;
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
            {/* Left: Live 3D-Tilt Aura 2.0 Kanji Card & Stroke Practice Pad */}
            <div className="lg:col-span-5 flex flex-col items-center gap-5">
              <div className="squircle-card bg-[#050508] border border-white/[0.10] w-full p-5 sm:p-6 flex flex-col items-center text-center">
                <div className="flex flex-wrap items-center justify-center gap-1.5 mb-3">
                  <span
                    className={`text-xs font-medium ${
                      getStatusInfo(progressMap[selectedKanji.char]).color
                    }`}
                  >
                    {getStatusInfo(progressMap[selectedKanji.char]).label}
                  </span>
                  {selectedAura2 && (
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-mono font-semibold"
                      style={{
                        borderColor: `${COGNITIVE_STATES[selectedAura2.viterbi.currentState].accentHex}55`,
                        backgroundColor: `${COGNITIVE_STATES[selectedAura2.viterbi.currentState].accentHex}16`,
                        color: COGNITIVE_STATES[selectedAura2.viterbi.currentState].accentHex,
                      }}
                    >
                      <Brain className="w-3 h-3" />
                      {COGNITIVE_STATES[selectedAura2.viterbi.currentState].code} ·{' '}
                      {COGNITIVE_STATES[selectedAura2.viterbi.currentState].name}
                    </span>
                  )}
                </div>

                {selectedAura2 && (
                  <div className="my-1" lang="ja">
                    <AuraEvolutionCard
                      char={selectedKanji.char}
                      meaning={selectedKanji.meaning}
                      reading={selectedReadings[0] || ''}
                      tiers={selectedAura2.tiers}
                      tuning={cardTuning}
                      width={236}
                      height={296}
                    />
                  </div>
                )}

                <div className="text-lg font-medium text-white capitalize mt-3">
                  {selectedKanji.meaning}
                </div>
                {selectedKanji.allMeanings.length > 1 && (
                  <div className="text-xs text-[#9aa5ba] mt-0.5 leading-relaxed">
                    Nuances: {selectedKanji.allMeanings.slice(1).join(', ')}
                  </div>
                )}

                <div className="relative z-10 grid grid-cols-4 gap-2 w-full mt-4 rounded-[14px] bg-[#0b0e16]/85 border border-white/[0.08] px-3 py-2.5 text-xs font-mono tabular-nums backdrop-blur-sm">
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
                    <div className="text-[#8a94a8]">Prestige</div>
                    <div className="text-[#f5d076] mt-0.5">
                      {selectedAura2?.prestigeScore ?? 0}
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
              </div>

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

            {/* Right: Live Viterbi HMM × Aura 2.0 5-Rank Dossier, Readings, Lexicon, Sentences */}
            <div className="lg:col-span-7 space-y-5">
              {/* Viterbi Cognitive Telemetry + Aura 2.0 5-Rank Progression */}
              {selectedAura2 && (
                <div className="squircle-card p-5 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                      <Sparkles className="w-4 h-4 text-[#38bdf8]" />
                      <span>Viterbi HMM × Aura 2.0 Prestige Profile</span>
                    </div>
                    <span className="text-xs font-mono text-[#9aa5ba]">
                      {selectedAura2.activeAuraCount} / 10 Auras · Peak T
                      {getMaxTier(selectedAura2.tiers)} · Prestige {selectedAura2.prestigeScore}
                    </span>
                  </div>

                  {/* Viterbi State & FSRS Metrics */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono">
                    <div className="rounded-[10px] bg-[#0e1118] border border-white/[0.07] px-2.5 py-2">
                      <div className="text-[10px] text-[#7c869b]">Viterbi State</div>
                      <div
                        className="font-bold mt-0.5"
                        style={{ color: COGNITIVE_STATES[selectedAura2.viterbi.currentState].accentHex }}
                      >
                        {COGNITIVE_STATES[selectedAura2.viterbi.currentState].code} ·{' '}
                        {COGNITIVE_STATES[selectedAura2.viterbi.currentState].jpName}
                      </div>
                    </div>
                    <div className="rounded-[10px] bg-[#0e1118] border border-white/[0.07] px-2.5 py-2">
                      <div className="text-[10px] text-[#7c869b]">Expected E[S]</div>
                      <div className="text-white font-semibold mt-0.5">
                        {selectedAura2.viterbi.expectedMastery.toFixed(2)} / 5.0
                      </div>
                    </div>
                    <div className="rounded-[10px] bg-[#0e1118] border border-white/[0.07] px-2.5 py-2">
                      <div className="text-[10px] text-[#7c869b]">FSRS Stability</div>
                      <div className="text-[#38bdf8] font-semibold mt-0.5">
                        {selectedAura2.viterbi.coupledFsrsStabilityDays.toFixed(1)}d
                      </div>
                    </div>
                    <div className="rounded-[10px] bg-[#0e1118] border border-white/[0.07] px-2.5 py-2">
                      <div className="text-[10px] text-[#7c869b]">Entropy H(S)</div>
                      <div className="text-[#c084fc] font-semibold mt-0.5">
                        {selectedAura2.viterbi.stateEntropyBits.toFixed(2)} bits
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-[#b4bfd2] leading-snug">
                    {selectedAura2.recommendedAction}
                  </p>

                  {/* Active & In-Progress 5-Rank Aura Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {PRESTIGE_RANK_GROUPS.flatMap((group) =>
                      group.auraIds.map((id) => {
                        const def = CONDENSED_ESSENCES[id];
                        const m = selectedAura2.details[id];
                        const spec = AURA2_CLASS_SPECS[id];
                        return (
                          <div
                            key={id}
                            className={`rounded-[12px] border p-2.5 space-y-1 ${
                              m.tier > 0
                                ? 'bg-[#11151e] border-white/[0.12]'
                                : 'bg-[#0b0d13] border-white/[0.05] opacity-70'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-semibold text-white flex items-center gap-1.5 truncate">
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0"
                                  style={{ background: def.primaryHex }}
                                />
                                {def.name}
                                <span className="text-[9.5px] font-mono opacity-55">
                                  R{group.roman}
                                </span>
                              </span>
                              <span
                                className="font-mono text-[10px] font-bold shrink-0"
                                style={{ color: m.tier > 0 ? def.secondaryHex : '#7c869b' }}
                              >
                                {m.tier > 0 ? `T${m.tier}` : 'T0'}
                              </span>
                            </div>
                            <p className="text-[10px] font-mono text-[#9aa5ba] truncate">
                              {m.formulaSummary}
                            </p>
                            <div className="h-1 w-full rounded-full bg-white/[0.08] overflow-hidden">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${m.tier === 5 ? 100 : Math.max(3, m.nextTierProgressPct)}%`,
                                  background: `linear-gradient(90deg, ${def.primaryHex}, ${def.secondaryHex})`,
                                }}
                              />
                            </div>
                            <div className="text-[9.5px] text-[#7c869b] truncate">
                              {m.tier < 5 ? `Next: ${m.nextRequirement}` : `+${spec.prestigeWeightPerTier * 5} Apex Prestige`}
                            </div>
                          </div>
                        );
                      })
                    )}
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
                                    <span
                                      className="font-[var(--font-kanji)] text-base leading-none text-white"
                                      lang="ja"
                                    >
                                      {ch}
                                    </span>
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
                  <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 gap-3 justify-items-center">
                    {filteredKanji.slice(0, visibleLimit).map((k) => {
                      const p = progressMap[k.char];
                      const a2 = evaluateLiveKanjiAura2(k.char, p);
                      const evolved = a2.activeAuraCount > 0;
                      const isMastered = Boolean(p?.mastered);
                      return (
                        <button
                          key={k.char}
                          type="button"
                          onClick={() => setSelectedChar(k.char)}
                          aria-label={`Inspect kanji ${k.char}, meaning ${k.meaning}${
                            evolved ? `, Aura 2.0 Peak Tier ${getMaxTier(a2.tiers)}` : ''
                          }`}
                          className="group flex flex-col items-center gap-1.5 bg-transparent border-0 p-0 cursor-pointer transition-transform hover:scale-[1.03] active:scale-[0.97]"
                        >
                          {evolved ? (
                            <AuraEvolutionCard
                              char={k.char}
                              meaning={k.meaning}
                              tiers={a2.tiers}
                              tuning={cardTuning}
                              width={96}
                              height={120}
                              compact
                            />
                          ) : (
                            <div
                              className="w-[96px] h-[120px] rounded-[10px] bg-[#06060a] border border-white/[0.16] group-hover:border-white/40 flex flex-col items-center justify-center relative transition-colors"
                              style={{ boxShadow: '0 8px 20px -10px rgba(0,0,0,0.75)' }}
                            >
                              <span className="absolute top-1.5 left-2 text-[9px] font-mono text-white/30">
                                S{k.stage}
                              </span>
                              {isMastered && (
                                <Award className="w-3 h-3 text-[#d9a441] absolute top-1.5 right-2" />
                              )}
                              <span
                                className="font-[var(--font-kanji)] text-[42px] leading-none select-none"
                                lang="ja"
                                style={{
                                  color: 'transparent',
                                  WebkitTextStroke: '1.25px rgba(255,255,255,0.85)',
                                }}
                              >
                                {k.char}
                              </span>
                            </div>
                          )}
                          <span className="text-[11px] text-[#a7b2c6] group-hover:text-white truncate max-w-[96px] capitalize">
                            {k.meaning}
                          </span>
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
