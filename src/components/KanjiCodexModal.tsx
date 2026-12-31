import { useEffect, useMemo, useState } from 'react';
import { Award, Bookmark, BookMarked, Brain, Languages, PenTool, Search, Sparkles, Trash2, Volume2, X } from 'lucide-react';
import {
  ALL_KANJI,
  getKanjiByChar,
  STAGE_METADATA,
  STAGE_ORDER,
} from '../data/kanjiCatalog';
import {
  ALL_LEXICON_ENTRIES,
  getLexiconForKanji,
  getLexiconForStage,
  LEXICON_DOMAIN_COUNTS,
  LEXICON_TOTAL_COUNT,
} from '../data/lexiconIndex';
import { buildContextSentence, getUnifiedReadings } from '../data/sentenceEngine';
import { getAiriSpriteUrl } from '../engine/airiFormula';
import { POS_TAG_META, summarizeTargetPosTags } from '../engine/airi/airiTacticalEconomy';
import {
  AURA3_CLASS_SPECS,
  evaluateLiveKanjiAura3,
  loadAura2CardTuning,
} from '../engine/aura2Engine';
import {
  CONDENSED_ESSENCE_ORDER,
  CONDENSED_ESSENCES,
  type EssenceId,
  getMaxTier,
  PRESTIGE_RANK_GROUPS,
} from '../engine/auraEssencePrototype';
import { COGNITIVE_STATES } from '../engine/viterbiCognitiveEngine';
import { evaluateKanjiFacetProfile } from '../engine/kanjiFacetTracker';
import { getLivingReadinessForKanji } from '../engine/livingBridge';
import type { LivingRecord } from '../engine/livingJapanese';
import {
  getMode1Average,
  getMode2Average,
  getMode3ReadinessPercent,
  isKanjiAcquainted,
  isKanjiMode3Eligible,
} from '../engine/scoring';
import {
  AiriMoodId,
  AiriOutfitId,
  JlptLevel,
  KanjiEntry,
  KanjiProgress,
  LexiconDomain,
  Mode2WordMemory,
  SavedAiriNote,
  StageNumber,
} from '../types/kanji';
import { kanaToRomaji } from '../utils/japanese';
import { isJapaneseSpeechSupported, speakJapanese } from '../utils/japaneseSpeech';
import { JapaneseSentenceView } from './JapaneseSentenceView';
import { StrokePracticePad } from './StrokePracticePad';
import { renderWithBoostedKanji } from './ui/AiriCompanion';
import { AiriPostCardAsk } from './ui/AiriPostCardAsk';
import { AuraEvolutionCard } from './ui/AuraEvolutionCard';

interface KanjiCodexModalProps {
  progressMap: Record<string, KanjiProgress>;
  discoveredWordIds?: string[];
  initialSelectedChar?: string | null;
  initialTab?: 'kanji' | 'lexicon' | 'saved';
  initialStageFilter?: StageNumber | 0;
  airiOutfit?: AiriOutfitId;
  mode2WordMemory?: Record<string, Mode2WordMemory>;
  savedAiriNotes?: SavedAiriNote[];
  onToggleSaveNote?: (
    note: Omit<SavedAiriNote, 'id' | 'savedAt'> & { id?: string }
  ) => void;
  onRemoveSavedNote?: (noteId: string) => void;
  onPracticeInMode2?: (char: string) => void;
  onPracticeInLiving?: (target: { routeId?: string; snippetId?: string; focusChar?: string }) => void;
  onOpenAuraGallery?: (char?: string, auraId?: EssenceId) => void;
  living?: LivingRecord;
  onPracticeWritingInDojo?: (kanji: KanjiEntry) => void;
  onRecordWritingOutcome?: (params: {
    char: string;
    avgAccuracy: number;
    mistakes: number;
    strictness: 'guided' | 'ghost' | 'start_dot' | 'blind';
    xpEarned: number;
    isClean: boolean;
    sessionKind?: 'practice_drill' | 'blind_exam';
    examPromptType?: 'meaning' | 'hiragana';
    examPassed?: boolean;
  }) => void;
  onClose: () => void;
}

type CodexTab = 'kanji' | 'lexicon' | 'saved';
type StatusFilter = 'all' | 'gaps' | 'evolved' | 'acquainted' | 'mastered' | 'unseen';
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
  initialStageFilter = 0,
  airiOutfit = 'tactical_operator',
  mode2WordMemory,
  savedAiriNotes = [],
  onToggleSaveNote,
  onRemoveSavedNote,
  onPracticeInMode2,
  onPracticeInLiving,
  onOpenAuraGallery,
  living,
  onPracticeWritingInDojo,
  onRecordWritingOutcome,
  onClose,
}: KanjiCodexModalProps) {
  const [activeTab, setActiveTab] = useState<CodexTab>(initialTab);
  const [stageFilter, setStageFilter] = useState<StageNumber | 0>(initialStageFilter);
  const [actFilter, setActFilter] = useState<0 | 1 | 2 | 3 | 4>(0);
  const [jlptFilter, setJlptFilter] = useState<JlptLevel | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [query, setQuery] = useState('');
  const [savedQuery, setSavedQuery] = useState('');
  const [selectedChar, setSelectedChar] = useState<string | null>(initialSelectedChar);
  const [showSentenceRomaji, setShowSentenceRomaji] = useState(true);
  const [visibleLimit, setVisibleLimit] = useState(64);
  const cardTuning = useMemo(() => loadAura2CardTuning(), []);

  // Lexicon tab state
  const [lexiconQuery, setLexiconQuery] = useState('');
  const [lexiconDomain, setLexiconDomain] = useState<LexiconFilter>('all');
  const [lexiconStageFilter, setLexiconStageFilter] = useState<StageNumber | 0>(initialStageFilter);
  const [lexiconLimit, setLexiconLimit] = useState(60);

  const savedCharSet = useMemo(
    () => new Set(savedAiriNotes.map((n) => n.char)),
    [savedAiriNotes]
  );

  const selectedSavedNotes = useMemo(
    () => (selectedChar ? savedAiriNotes.filter((n) => n.char === selectedChar) : []),
    [savedAiriNotes, selectedChar]
  );

  const filteredSavedNotes = useMemo(() => {
    const q = savedQuery.trim().toLowerCase();
    if (!q) return savedAiriNotes;
    return savedAiriNotes.filter(
      (n) =>
        n.char.includes(q) ||
        n.meaning.toLowerCase().includes(q) ||
        n.text.toLowerCase().includes(q) ||
        (n.questionAsked ?? '').toLowerCase().includes(q)
    );
  }, [savedAiriNotes, savedQuery]);

  const discoveredSet = useMemo(() => new Set(discoveredWordIds), [discoveredWordIds]);
  const selectedKanji: KanjiEntry | null = selectedChar ? getKanjiByChar(selectedChar) ?? null : null;

  const selectedAura2 = useMemo(
    () => (selectedKanji ? evaluateLiveKanjiAura3(selectedKanji.char, progressMap[selectedKanji.char]) : null),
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

  const selectedFacetProfile = useMemo(
    () =>
      selectedKanji
        ? evaluateKanjiFacetProfile(selectedKanji, progressMap[selectedKanji.char])
        : null,
    [selectedKanji, progressMap]
  );

  const [showAllLivingRoutes, setShowAllLivingRoutes] = useState(false);
  const [showAllLivingImmersion, setShowAllLivingImmersion] = useState(false);

  const selectedLivingBridge = useMemo(
    () =>
      selectedKanji
        ? getLivingReadinessForKanji(
            {
              version: 5,
              progress: progressMap,
              living,
              sessions: [],
              totalSessionsCompleted: 0,
              lastPlayedStage: 1,
              totalXp: 0,
              dailyStreak: 0,
              lastActiveDate: '',
              discoveredWordIds: [],
              roundCounter: 0,
            },
            selectedKanji.char
          )
        : null,
    [selectedKanji, progressMap, living]
  );

  useEffect(() => {
    setShowAllLivingRoutes(false);
    setShowAllLivingImmersion(false);
  }, [selectedKanji?.char]);

  // Precompute evolved & version-gap kanji sets ONCE per progressMap so search keystrokes never re-scan 2,227!
  const { evolvedCharSet, versionGapCharSet } = useMemo(() => {
    const evolved = new Set<string>();
    const gaps = new Set<string>();
    for (const k of ALL_KANJI) {
      const p = progressMap[k.char];
      if (
        !p ||
        (p.seenCount === 0 &&
          (p.readingSeenCount ?? 0) === 0 &&
          (p.typedReadings?.length ?? 0) === 0 &&
          p.mode2Attempts === 0 &&
          p.mode3Attempts === 0)
      ) {
        continue;
      }
      if (evaluateLiveKanjiAura3(k.char, p).activeAuraCount > 0) {
        evolved.add(k.char);
      }
      if (evaluateKanjiFacetProfile(k, p).hasVersionGap) {
        gaps.add(k.char);
      }
    }
    return { evolvedCharSet: evolved, versionGapCharSet: gaps };
  }, [progressMap]);

  const filteredKanji = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_KANJI.filter((k) => {
      if (stageFilter !== 0 && k.stage !== stageFilter) return false;
      if (stageFilter !== 0 && actFilter !== 0 && k.subChapter !== actFilter) return false;
      if (jlptFilter !== 'all' && k.jlpt !== jlptFilter) return false;
      const p = progressMap[k.char];
      if (statusFilter === 'unseen' && p && (p.seenCount > 0 || (p.readingSeenCount ?? 0) > 0)) return false;
      if (statusFilter === 'gaps' && !versionGapCharSet.has(k.char)) return false;
      if (statusFilter === 'evolved' && !evolvedCharSet.has(k.char)) return false;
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
  }, [stageFilter, actFilter, jlptFilter, statusFilter, query, progressMap, evolvedCharSet, versionGapCharSet]);

  const filteredLexicon = useMemo(() => {
    const q = lexiconQuery.trim().toLowerCase();
    const basePool =
      lexiconStageFilter !== 0 ? getLexiconForStage(lexiconStageFilter) : ALL_LEXICON_ENTRIES;
    return basePool.filter((entry) => {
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
  }, [lexiconQuery, lexiconDomain, lexiconStageFilter, discoveredSet]);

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
                  : activeTab === 'saved'
                    ? `Saved AI.RI Notes (${savedAiriNotes.length})`
                    : `${ALL_KANJI.length.toLocaleString()} Kanji Atlas`}
            </h2>
            <p className="text-xs text-[#8f99ad] mt-0.5">
              {selectedKanji
                ? `${STAGE_METADATA[selectedKanji.stage].title}${selectedKanji.subChapter ? ` · Act ${selectedKanji.subChapter}` : ''} · ${selectedKanji.strokes} strokes · ${selectedKanji.jlpt} · ${
                    selectedKanji.mextGrade && selectedKanji.mextGrade <= 6
                      ? `MEXT G${selectedKanji.mextGrade}`
                      : selectedKanji.isJoyo === false
                        ? 'Frontier Bonus'
                        : 'Jōyō'
                  }${selectedKanji.freqRank <= 2501 ? ` · Freq #${selectedKanji.freqRank}` : ''}`
                : activeTab === 'lexicon'
                  ? `${filteredLexicon.length.toLocaleString()} of ${LEXICON_TOTAL_COUNT.toLocaleString()} words · Daily (${LEXICON_DOMAIN_COUNTS.daily.toLocaleString()}), Shinto (${LEXICON_DOMAIN_COUNTS.shinto.toLocaleString()}), Anime (${LEXICON_DOMAIN_COUNTS.anime.toLocaleString()})`
                  : activeTab === 'saved'
                    ? `Your bookmarked Deep Gemini hints & AI.RI explanations (${filteredSavedNotes.length} shown) · Click any kanji to open its full Dossier`
                    : `${filteredKanji.length.toLocaleString()} of ${ALL_KANJI.length.toLocaleString()} kanji shown · 6 Balanced Jōyō Stages (356 each) + ★ Frontier (91)`}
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
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'saved'}
                  data-testid="codex-tab-saved"
                  onClick={() => setActiveTab('saved')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-[10px] transition-colors whitespace-nowrap cursor-pointer ${
                    activeTab === 'saved'
                      ? 'bg-[#38bdf8]/20 text-[#bae6fd]'
                      : 'text-[#8994a9] hover:text-white'
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5 text-[#38bdf8]" />
                  <span>Saved Notes ({savedAiriNotes.length})</span>
                </button>
              </div>
            )}

            {selectedKanji && (
              <button
                type="button"
                onClick={() => setSelectedChar(null)}
                className="squircle-btn px-3.5 py-2 text-xs font-medium text-[#cfd6e3] bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 whitespace-nowrap cursor-pointer"
              >
                {activeTab === 'lexicon'
                  ? 'Back to Lexicon'
                  : activeTab === 'saved'
                    ? 'Back to Saved Notes'
                    : `All ${ALL_KANJI.length.toLocaleString()} Kanji`}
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
            {/* Left: Live 3D-Tilt Aura 2.0 Kanji Card & Stroke Practice Pad (pinned gracefully while scrolling right column) */}
            <div className="lg:col-span-5 lg:sticky lg:top-0 lg:self-start flex flex-col items-center gap-5">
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
                      width={280}
                      height={350}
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
                <div className="text-xs text-[#9aa5ba] mb-3 flex items-center gap-1.5">
                  <PenTool className="w-3.5 h-3.5 text-[#e63946]" />
                  <span>Verified KanjiVG Writing Studio ({selectedKanji.strokes} strokes)</span>
                </div>
                <StrokePracticePad
                  kanjiChar={selectedKanji.char}
                  targetStrokes={selectedKanji.strokes}
                  initialShowGhost={true}
                  showAuraHalo={(selectedAura2?.tiers.sumi ?? 0) > 0}
                  auraAccentHex={
                    selectedAura2?.dominantAuraId
                      ? CONDENSED_ESSENCES[selectedAura2.dominantAuraId].primaryHex
                      : '#e63946'
                  }
                  auraSecondaryHex={
                    selectedAura2?.dominantAuraId
                      ? CONDENSED_ESSENCES[selectedAura2.dominantAuraId].secondaryHex
                      : '#f5efe6'
                  }
                  auraTier={selectedAura2 ? getMaxTier(selectedAura2.tiers) : 0}
                  onComplete={(summary) => {
                    onRecordWritingOutcome?.({
                      char: summary.kanjiChar,
                      avgAccuracy: summary.avgAccuracy,
                      mistakes: summary.mistakes,
                      strictness: summary.strictness,
                      xpEarned: Math.max(12, Math.round(14 + summary.strokeCount * 0.9)),
                      isClean: summary.mistakes === 0 && summary.avgAccuracy >= 76,
                      sessionKind: 'practice_drill',
                    });
                  }}
                  compact
                />
                {onPracticeWritingInDojo && (
                  <button
                    type="button"
                    onClick={() => onPracticeWritingInDojo(selectedKanji)}
                    className="squircle-btn mt-3 w-full py-2 px-3 text-xs font-medium bg-[#e63946]/14 hover:bg-[#e63946]/24 border border-[#e63946]/40 text-[#fecaca] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <PenTool className="w-3.5 h-3.5" />
                    Grind in Fude Dojo · 筆道場
                  </button>
                )}
              </div>
            </div>

            {/* Right: AI.RI Personal Dossier + Live Viterbi HMM × Aura 2.0 5-Rank Dossier, Readings, Lexicon, Sentences */}
            <div className="lg:col-span-7 space-y-5">
              {/* Project AI.RI Personal Kanji Dossier & 1-Click Gemini Deep Breakdown */}
              {(() => {
                const p = progressMap[selectedKanji.char];
                const posInfo = summarizeTargetPosTags(
                  selectedKanji.allMeanings.slice(0, 4),
                  selectedKanji
                );
                const sharedHits = mode2WordMemory
                  ? Object.values(mode2WordMemory).filter(
                      (m) => m.targetChar === selectedKanji.char && m.attempts > 0
                    )
                  : [];
                const castNames = Array.from(
                  new Set(
                    sharedHits.map((m) =>
                      m.characterId === 'kuroha'
                        ? 'Kuroha'
                        : m.characterId === 'shiori'
                          ? 'Shiori'
                          : 'Hina'
                    )
                  )
                );
                const mood: AiriMoodId = p?.mastered
                  ? 'sparkle_surge'
                  : (p?.consecutiveFailures ?? 0) >= 2
                    ? 'solemn_vow'
                    : !p || p.seenCount === 0
                      ? 'curious_tilt'
                      : sharedHits.length > 0
                        ? 'shared_memory'
                        : 'idle_deadpan';
                const airiLine = p?.mastered
                  ? `「${selectedKanji.char}」 carries your Kiwami Seal. Stability is locked; ask below only if you want rare nuance comparisons.`
                  : !p || p.seenCount === 0
                    ? `Unseen vessel 「${selectedKanji.char}」 (${selectedKanji.meaning}). ${posInfo.summaryLine}`
                    : `Logged ${p.seenCount} encounter${p.seenCount === 1 ? '' : 's'} on 「${selectedKanji.char}」 (${getMode1Average(p)}% Mode 1 avg). ${posInfo.summaryLine}${
                        castNames.length > 0
                          ? ` Also met in Mode 2 with ${castNames.join(', ')}.`
                          : ''
                      }`;
                return (
                  <div
                    data-testid="codex-airi-dossier"
                    className="squircle-card border border-[#38bdf8]/28 bg-[#070b14]/92 p-4 space-y-3"
                  >
                    <div className="flex items-center gap-3.5">
                      <img
                        src={getAiriSpriteUrl(airiOutfit, mood)}
                        alt="AI.RI Codex dossier chibi"
                        className="w-16 h-16 object-contain shrink-0 airi-anim-idle"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className="font-[var(--font-jp)] text-xs font-semibold text-white"
                            lang="ja"
                          >
                            白神 アイリ · Kanji Dossier
                          </span>
                          {posInfo.tags.map((tag) => {
                            const meta = POS_TAG_META[tag];
                            return (
                              <span
                                key={tag}
                                className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-mono font-semibold border ${meta.bgClass} ${meta.borderClass}`}
                                style={{ color: meta.colorHex }}
                              >
                                {meta.shortLabel}
                              </span>
                            );
                          })}
                          {onPracticeInMode2 && (
                            <button
                              type="button"
                              data-testid="codex-practice-mode2-btn"
                              onClick={() => onPracticeInMode2(selectedKanji.char)}
                              className="ml-auto inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-[#38bdf8]/15 border border-[#38bdf8]/45 text-[#bae6fd] hover:bg-[#38bdf8]/28 hover:text-white transition cursor-pointer"
                            >
                              <Sparkles className="w-2.5 h-2.5" />
                              Practice in Mode 2
                            </button>
                          )}
                        </div>
                        <p className="text-xs text-[#cbd5e1] leading-relaxed">{airiLine}</p>
                      </div>
                    </div>

                    <AiriPostCardAsk
                      kanji={selectedKanji}
                      progress={p}
                      mode2WordMemory={mode2WordMemory}
                      savedNotes={savedAiriNotes}
                      onToggleSaveNote={onToggleSaveNote}
                      compact
                      defaultExpanded
                      roundSummary={{
                        mode: 'Kanji Atlas Codex',
                        outcomeLabel: getStatusInfo(p).label,
                      }}
                    />

                    {/* Bookmarked Favorite Gemini Hints & Replies for THIS Kanji */}
                    {selectedSavedNotes.length > 0 && (
                      <div
                        data-testid="codex-dossier-saved-notes"
                        className="pt-2 border-t border-white/[0.08] space-y-2"
                      >
                        <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.14em] text-[#fde68a]">
                          <span className="inline-flex items-center gap-1.5">
                            <Bookmark className="w-3 h-3 fill-current" />
                            Saved AI.RI Notes ({selectedSavedNotes.length})
                          </span>
                        </div>
                        <div className="space-y-2">
                          {selectedSavedNotes.map((note) => (
                            <div
                              key={note.id}
                              className="rounded-[10px] border border-[#f5d076]/28 bg-[#12100a]/85 p-3 space-y-1"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span
                                  className="font-[var(--font-jp)] text-xs font-semibold text-[#fde68a]"
                                  lang="ja"
                                >
                                  {note.jpLead}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  {note.modelLabel && (
                                    <span className="px-1.5 py-0.5 rounded-full text-[9px] font-mono bg-white/[0.05] border border-white/[0.10] text-[#cbd5e1]">
                                      {note.modelLabel}
                                    </span>
                                  )}
                                  {note.kind === 'living_note' && (
                                    <span className="px-1.5 py-0.5 rounded-full text-[9px] font-mono bg-[#34d399]/15 border border-[#34d399]/35 text-[#86efac]">
                                      Living Note
                                    </span>
                                  )}
                                  {note.routeId && onPracticeInLiving && (
                                    <button
                                      type="button"
                                      onClick={() => onPracticeInLiving({ routeId: note.routeId, focusChar: note.char })}
                                      className="px-1.5 py-0.5 rounded-full text-[9px] font-mono bg-[#34d399]/15 border border-[#34d399]/35 text-[#a7f3d0] hover:bg-[#34d399]/25 cursor-pointer"
                                    >
                                      Open Lesson ↗
                                    </button>
                                  )}
                                  {onRemoveSavedNote && (
                                    <button
                                      type="button"
                                      onClick={() => onRemoveSavedNote(note.id)}
                                      title="Remove saved note"
                                      className="p-1 rounded text-[#8f99ad] hover:text-[#fb7185] cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              </div>
                              {note.questionAsked && (
                                <div className="text-[10.5px] font-mono text-[#7dd3fc]">
                                  Q: {note.questionAsked}
                                </div>
                              )}
                              <p className="text-xs leading-[1.6] text-[#e2e8f0] break-words">
                                {renderWithBoostedKanji(note.text)}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Viterbi Cognitive Telemetry + Aura 3.0 14-Aura / 5-Group Profile */}
              {selectedAura2 && (
                <div className="squircle-card p-5 space-y-3.5" data-testid="codex-aura3-section">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                      <Sparkles className="w-4 h-4 text-[#38bdf8]" />
                      <span>Viterbi HMM × Aura 3.0 Prestige Profile</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono text-[#9aa5ba]">
                        {selectedAura2.activeAuraCount} / {CONDENSED_ESSENCE_ORDER.length} Auras · Peak T
                        {getMaxTier(selectedAura2.tiers)} · Prestige {selectedAura2.prestigeScore}
                      </span>
                      {onOpenAuraGallery && (
                        <button
                          type="button"
                          data-testid="codex-open-aura-gallery-btn"
                          onClick={() => {
                            onClose();
                            onOpenAuraGallery(selectedKanji.char, selectedAura2.dominantAuraId ?? undefined);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#c084fc]/15 hover:bg-[#c084fc]/25 border border-[#c084fc]/40 text-[10.5px] font-mono text-[#e9d5ff] cursor-pointer"
                        >
                          Open in Aura Gallery
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Viterbi State & Readiness Telemetry */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px] font-mono">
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
                      <div className="text-[10px] text-[#7c869b]">Readiness</div>
                      <div
                        className={`font-semibold mt-0.5 capitalize ${
                          selectedAura2.overallReadinessState === 'sharp'
                            ? 'text-[#34d399]'
                            : selectedAura2.overallReadinessState === 'fading'
                              ? 'text-[#fbbf24]'
                              : selectedAura2.overallReadinessState === 'rusty'
                                ? 'text-[#fb7185]'
                                : 'text-[#8994a9]'
                        }`}
                      >
                        {selectedAura2.overallReadinessState === 'unearned'
                          ? 'Unearned'
                          : `${selectedAura2.overallReadinessState} · ${selectedAura2.overallReadinessPct}%`}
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

                  {/* All 14 Auras Across 5 Groups: Permanent Earned Tier vs Present Readiness */}
                  <div className="space-y-3">
                    {PRESTIGE_RANK_GROUPS.map((group) => (
                      <div key={group.rank} className="space-y-1.5">
                        <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.14em]">
                          <span style={{ color: group.accentHex }} className="font-bold">
                            Group {group.roman}
                          </span>
                          <span className="text-white/75">{group.title}</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {group.auraIds.map((id) => {
                            const def = CONDENSED_ESSENCES[id];
                            const m = selectedAura2.details[id];
                            const spec = AURA3_CLASS_SPECS[id];
                            const prog = progressMap[selectedKanji.char];
                            const hist =
                              (m as { tierHistory?: Partial<Record<1 | 2 | 3 | 4 | 5, number>> }).tierHistory ??
                              prog?.aura3?.tierHistory?.[id];
                            const histEntries = hist
                              ? Object.entries(hist)
                                  .filter(([, ts]) => typeof ts === 'number' && ts > 0)
                                  .sort((a, b) => Number(a[0]) - Number(b[0]))
                              : [];
                            const plainNext =
                              (m as { plainNextMilestone?: string }).plainNextMilestone ?? m.nextRequirement;
                            const readinessColor =
                              m.readinessState === 'sharp'
                                ? '#34d399'
                                : m.readinessState === 'fading'
                                  ? '#fbbf24'
                                  : m.readinessState === 'rusty'
                                    ? '#fb7185'
                                    : '#7c869b';

                            return (
                              <div
                                key={id}
                                className={`rounded-[12px] border p-2.5 space-y-1.5 ${
                                  m.earnedTier > 0
                                    ? 'bg-[#0b0d14] border-white/[0.12]'
                                    : 'bg-[#07080d] border-white/[0.06] opacity-75'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2 text-xs">
                                  <span className="font-semibold text-white flex items-center gap-1.5 truncate">
                                    <span
                                      className="w-2.5 h-2.5 rounded-full shrink-0"
                                      style={{ background: def.primaryHex }}
                                    />
                                    {def.name}
                                    <span className="font-[var(--font-jp)] text-[10px] font-normal opacity-65" lang="ja">
                                      {def.jpName}
                                    </span>
                                  </span>
                                  <div className="flex items-center gap-1 shrink-0">
                                    {m.isHistoricalPreserved && (
                                      <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-[8.5px] font-mono text-amber-200">
                                        Preserved
                                      </span>
                                    )}
                                    <span
                                      className="font-mono text-[10px] font-bold"
                                      style={{ color: m.earnedTier > 0 ? def.secondaryHex : '#7c869b' }}
                                    >
                                      Earned T{m.earnedTier}
                                    </span>
                                  </div>
                                </div>

                                <div className="flex items-center justify-between gap-2 text-[9.5px] font-mono">
                                  <span style={{ color: readinessColor }} className="capitalize">
                                    {m.readinessState === 'unearned'
                                      ? 'Not earned yet'
                                      : `Present: ${m.readinessState} · ${m.readinessPct}%`}
                                  </span>
                                  {m.retentionSpanDays >= 1 && (
                                    <span className="text-[#8d98ad]">{Math.round(m.retentionSpanDays)}d span</span>
                                  )}
                                </div>

                                <div className="h-1 w-full rounded-full bg-white/[0.08] overflow-hidden">
                                  <div
                                    className="h-full rounded-full"
                                    style={{
                                      width: `${m.earnedTier === 5 ? 100 : Math.max(3, m.nextTierProgressPct)}%`,
                                      background: `linear-gradient(90deg, ${def.primaryHex}, ${def.secondaryHex})`,
                                    }}
                                  />
                                </div>

                                <div className="text-[9.5px] text-[#9aa5ba] leading-snug">
                                  {m.earnedTier < 5 ? `Next: ${plainNext}` : `Apex T5 (+${spec.prestigeWeightPerTier * 5} Prestige)`}
                                </div>

                                {histEntries.length > 0 && (
                                  <div className="flex flex-wrap gap-1 pt-0.5 text-[9px] font-mono text-[#7c869b]">
                                    {histEntries.map(([tStr, ts]) => (
                                      <span key={tStr} className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.07]">
                                        T{tStr} {new Date(ts as number).toISOString().slice(0, 10)}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Granular Reading-vs-Meaning & Multi-Version Blindspot Matrix */}
              {selectedFacetProfile && (
                <div
                  data-testid="codex-version-matrix"
                  className="squircle-card p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-white">
                      Version Coverage · Meanings × Japanese Hiragana
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                        selectedFacetProfile.status === 'balanced'
                          ? 'bg-[#2ec486]/15 border-[#2ec486]/45 text-[#68e6b0]'
                          : selectedFacetProfile.hasVersionGap
                            ? 'bg-[#f59e0b]/15 border-[#f59e0b]/45 text-[#fde68a]'
                            : 'bg-white/[0.04] border-white/[0.10] text-[#8f99ad]'
                      }`}
                    >
                      {selectedFacetProfile.summaryBadge}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#a5b0c7] leading-snug">
                    {selectedFacetProfile.detailNote}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    {/* English Meanings Coverage */}
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-[#8994a9]">
                        English Meanings ({selectedFacetProfile.knownMeanings.length}/
                        {selectedFacetProfile.allMeanings.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedFacetProfile.allMeanings.map((m) => {
                          const isKnown = selectedFacetProfile.knownMeanings.includes(m);
                          const isMissed = selectedFacetProfile.missedMeanings.includes(m);
                          return (
                            <span
                              key={m}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] border capitalize ${
                                isKnown
                                  ? 'bg-[#2ec486]/14 border-[#2ec486]/45 text-[#8ff2c6]'
                                  : isMissed
                                    ? 'bg-[#fb7185]/14 border-[#fb7185]/45 text-[#fda4af]'
                                    : 'bg-white/[0.03] border-white/[0.09] text-[#8d98ad]'
                              }`}
                            >
                              <span>{isKnown ? '✓' : isMissed ? '!' : '○'}</span>
                              <span>{m}</span>
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    {/* Japanese Hiragana Readings Coverage */}
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-[#8994a9]">
                        Japanese Hiragana Versions ({selectedFacetProfile.knownReadings.length}/
                        {selectedFacetProfile.canonicalReadings.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedFacetProfile.canonicalReadings.map((r) => {
                          const isKnown = selectedFacetProfile.knownReadings.includes(r.hiragana);
                          const isMissed = selectedFacetProfile.missedReadings.includes(r.hiragana);
                          return (
                            <button
                              key={`${r.kind}-${r.hiragana}`}
                              type="button"
                              onClick={() => speakJapanese(r.hiragana)}
                              title={`Listen · ${r.kind === 'kun' ? "Kun'yomi" : "On'yomi"}: ${r.meaningGloss}`}
                              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-[var(--font-jp)] border cursor-pointer hover:brightness-115 transition-all ${
                                isKnown
                                  ? 'bg-[#38bdf8]/15 border-[#38bdf8]/50 text-[#bae6fd]'
                                  : isMissed
                                    ? 'bg-[#fb7185]/14 border-[#fb7185]/45 text-[#fda4af]'
                                    : 'bg-white/[0.03] border-white/[0.09] text-[#8d98ad]'
                              }`}
                              lang="ja"
                            >
                              <span className="font-mono text-[10px]">
                                {isKnown ? '✓' : isMissed ? '!' : '○'}
                              </span>
                              <span>{r.annotatedReading ?? r.hiragana}</span>
                              <span className="text-[9px] font-mono uppercase opacity-70">
                                {r.kind}
                              </span>
                              {isJapaneseSpeechSupported() && (
                                <Volume2 className="w-2.5 h-2.5 opacity-60" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                      {selectedFacetProfile.masteredHiraganaWords.length > 0 && (
                        <div className="pt-1 text-[10.5px] font-mono text-[#5eead4]">
                          Phase 4 かな Words Mastered ({selectedFacetProfile.masteredHiraganaWords.length}):{' '}
                          <span className="font-[var(--font-jp)]" lang="ja">
                            {selectedFacetProfile.masteredHiraganaWords.slice(0, 5).join('・')}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Unified Common Readings (Kun'yomi / On'yomi labels removed) */}
              <div className="squircle-card p-5">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="text-xs text-[#8994a9]">Common Readings</div>
                  {isJapaneseSpeechSupported() && selectedReadings[0] && (
                    <button
                      type="button"
                      data-testid="codex-speak-primary-reading"
                      onClick={() =>
                        speakJapanese(selectedReadings[0], {
                          voisonaPresetId: 'dictionary_crisp',
                          speechKind: 'isolated_vocab',
                        })
                      }
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-mono bg-[#38bdf8]/12 hover:bg-[#38bdf8]/24 border border-[#38bdf8]/35 text-[#7dd3fc] cursor-pointer"
                    >
                      <Volume2 className="w-3 h-3" />
                      <span>Hear AI.RI</span>
                    </button>
                  )}
                </div>
                <div className="text-sm font-[var(--font-jp)] text-white leading-relaxed" lang="ja">
                  {selectedReadings.length > 0
                    ? selectedReadings.map((r) => `${r} (${kanaToRomaji(r)})`).join(' · ')
                    : '—'}
                </div>
              </div>

              {/* Living Japanese Reverse Link (Routes & i+1 Immersion Snippets) */}
              {selectedLivingBridge &&
                (selectedLivingBridge.routes.length > 0 ||
                  selectedLivingBridge.immersionSnippets.length > 0) && (
                  <div
                    data-testid="codex-living-bridge"
                    className="squircle-card p-5 space-y-3 border-[#34d399]/25"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-medium text-[#a7f3d0] flex items-center gap-2">
                        <span>Living Japanese Bridge</span>
                        {selectedLivingBridge.readyToSpeakCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[#34d399]/18 border border-[#34d399]/40 text-[#86efac]">
                            Ready to speak · {selectedLivingBridge.readyToSpeakCount}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-mono text-[#8994a9] tabular-nums">
                        {selectedLivingBridge.routes.length} routes ·{' '}
                        {selectedLivingBridge.immersionSnippets.length} immersion
                      </span>
                    </div>

                    {selectedLivingBridge.routes.length > 0 && (
                      <div className="space-y-2">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {(showAllLivingRoutes
                            ? selectedLivingBridge.routes
                            : selectedLivingBridge.routes.slice(0, 8)
                          ).map((item) => (
                            <div
                              key={item.route.id}
                              className="rounded-[12px] border border-white/[0.08] bg-[#0e1514] p-3 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-white truncate">
                                  {item.route.title}
                                </div>
                                <div className="text-[10.5px] font-mono text-[#8fa3a0] mt-0.5 flex flex-wrap items-center gap-1.5">
                                  <span>{item.done}/6</span>
                                  <span>· {item.route.register}</span>
                                  {item.next === 'return' && item.ready && (
                                    <span className="text-[#fde68a]">· Recall Due</span>
                                  )}
                                  {item.next === 'return' && !item.ready && (
                                    <span>· In {item.scheduledIntervalLabel}</span>
                                  )}
                                  {item.readyToSpeak && item.done === 0 && (
                                    <span className="text-[#6ee7b7]">· Ready</span>
                                  )}
                                </div>
                              </div>
                              {onPracticeInLiving && (
                                <button
                                  type="button"
                                  data-testid={`codex-jump-living-${item.route.id}`}
                                  onClick={() =>
                                    onPracticeInLiving({
                                      routeId: item.route.id,
                                      focusChar: selectedKanji.char,
                                    })
                                  }
                                  className="shrink-0 px-2.5 py-1 rounded-[8px] text-[10.5px] font-mono font-semibold bg-[#34d399]/18 border border-[#34d399]/45 text-[#a7f3d0] hover:bg-[#34d399]/30 hover:text-white cursor-pointer"
                                >
                                  Practice ↗
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                        {selectedLivingBridge.routes.length > 8 && (
                          <button
                            type="button"
                            data-testid="codex-living-routes-expand"
                            onClick={() => setShowAllLivingRoutes((v) => !v)}
                            className="px-2.5 py-1 rounded-[8px] text-[10.5px] font-mono bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.10] text-[#a7f3d0] cursor-pointer"
                          >
                            {showAllLivingRoutes
                              ? 'Show fewer routes'
                              : `Show all ${selectedLivingBridge.routes.length} routes (+${selectedLivingBridge.routes.length - 8} more)`}
                          </button>
                        )}
                      </div>
                    )}

                    {selectedLivingBridge.immersionSnippets.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <div className="text-[10.5px] font-mono uppercase tracking-wider text-[#8994a9]">
                          i+1 Real-World Immersion Reads
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {(showAllLivingImmersion
                            ? selectedLivingBridge.immersionSnippets
                            : selectedLivingBridge.immersionSnippets.slice(0, 6)
                          ).map((item) => (
                            <div
                              key={item.snippet.id}
                              className="rounded-[11px] border border-white/[0.07] bg-[#0d111a] px-3 py-2 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="text-xs text-[#e2e8f0] truncate">
                                  {item.snippet.title}
                                </div>
                                <div className="text-[10px] font-mono text-[#7c869b]">
                                  {item.snippet.channel} · {item.snippet.tier}
                                  {item.completed ? ' · Read' : ''}
                                </div>
                              </div>
                              {onPracticeInLiving && (
                                <button
                                  type="button"
                                  data-testid={`codex-jump-immersion-${item.snippet.id}`}
                                  onClick={() =>
                                    onPracticeInLiving({
                                      snippetId: item.snippet.id,
                                      focusChar: selectedKanji.char,
                                    })
                                  }
                                  className="shrink-0 px-2 py-1 rounded-[7px] text-[10px] font-mono bg-[#38bdf8]/15 border border-[#38bdf8]/35 text-[#bae6fd] hover:bg-[#38bdf8]/28 cursor-pointer"
                                >
                                  Read ↗
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                        {selectedLivingBridge.immersionSnippets.length > 6 && (
                          <button
                            type="button"
                            data-testid="codex-living-immersion-expand"
                            onClick={() => setShowAllLivingImmersion((v) => !v)}
                            className="px-2.5 py-1 rounded-[8px] text-[10.5px] font-mono bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.10] text-[#bae6fd] cursor-pointer"
                          >
                            {showAllLivingImmersion
                              ? 'Show fewer reads'
                              : `Show all ${selectedLivingBridge.immersionSnippets.length} reads (+${selectedLivingBridge.immersionSnippets.length - 6} more)`}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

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
                            <span className="inline-flex items-center gap-1.5 min-w-0">
                              <span
                                className={`text-base font-[var(--font-jp)] font-medium ${
                                  isForged ? 'text-[#fef3c7]' : 'text-white'
                                }`}
                                lang="ja"
                              >
                                {w.word}
                              </span>
                              {isJapaneseSpeechSupported() && (
                                <button
                                  type="button"
                                  data-sfx="custom"
                                  onClick={() =>
                                    speakJapanese(w.reading || w.word, {
                                      voisonaPresetId: 'dictionary_crisp',
                                      speechKind: 'isolated_vocab',
                                    })
                                  }
                                  title={`Hear AI.RI pronounce ${w.word} (${w.reading})`}
                                  className="p-0.5 rounded hover:bg-white/10 text-[#7dd3fc]/80 hover:text-white cursor-pointer shrink-0"
                                >
                                  <Volume2 className="w-3 h-3" />
                                </button>
                              )}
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
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <JapaneseSentenceView
                            sentence={s}
                            showRomaji={showSentenceRomaji}
                            revealedChar={selectedKanji.char}
                            size="sm"
                            save={{
                              version: 1,
                              progress: progressMap,
                              sessions: [],
                              totalSessionsCompleted: 0,
                              lastPlayedStage: 1,
                              totalXp: 0,
                              dailyStreak: 0,
                              lastActiveDate: '',
                              discoveredWordIds: discoveredWordIds,
                              roundCounter: 0,
                            }}
                            onOpenKanji={(ch) => setSelectedChar(ch)}
                          />
                        </div>
                        {isJapaneseSpeechSupported() && (
                          <button
                            type="button"
                            data-sfx="custom"
                            onClick={() =>
                              speakJapanese(
                                s.tokens
                                  .map((tok) => (tok.isBlank ? selectedKanji.char : tok.text))
                                  .join(''),
                                {
                                  voisonaPresetId: 'dictionary_crisp',
                                  speechKind: 'sentence',
                                }
                              )
                            }
                            title="Hear AI.RI read this sentence"
                            className="p-1.5 rounded-lg bg-[#38bdf8]/10 hover:bg-[#38bdf8]/22 border border-[#38bdf8]/30 text-[#7dd3fc] cursor-pointer shrink-0"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="text-xs text-[#8d98ad] pt-1 border-t border-white/[0.05]">
                        {s.english}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : activeTab === 'saved' ? (
          /* VIEW 2B: BOOKMARKED FAVORITE GEMINI HINTS & AI.RI REPLIES */
          <div className="flex flex-col min-h-0 flex-1">
            <div className="px-5 sm:px-7 py-3.5 border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-3 shrink-0 bg-[#121620]/80">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search className="w-4 h-4 text-[#7c869b] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  data-testid="codex-saved-search"
                  value={savedQuery}
                  onChange={(e) => setSavedQuery(e.target.value)}
                  placeholder="Search saved hints by kanji, meaning, or phrase..."
                  className="w-full pl-10 pr-4 py-2 rounded-[14px] bg-[#0c0f15] border border-white/10 text-sm text-white placeholder:text-[#6d7688] focus:outline-none focus:border-[#38bdf8]/55"
                />
              </div>
              <span className="text-xs font-mono text-[#9aa5ba]">
                {filteredSavedNotes.length} saved note{filteredSavedNotes.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="p-5 sm:p-7 overflow-y-auto flex-1">
              {filteredSavedNotes.length === 0 ? (
                <div className="py-16 text-center space-y-2 text-sm text-[#8994a9]">
                  <Bookmark className="w-7 h-7 mx-auto text-[#f5d076]/50" />
                  <p className="text-white font-medium">No saved AI.RI hints or replies yet.</p>
                  <p className="text-xs max-w-md mx-auto leading-relaxed">
                    Whenever AI.RI delivers a standout Deep Gemini hint or Ask-AI.RI explanation you want to remember forever, click <strong className="text-[#fde68a]">Save</strong> to bookmark it here and inside that kanji&apos;s Dossier.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredSavedNotes.map((note) => (
                    <div
                      key={note.id}
                      data-testid="codex-saved-note-card"
                      className="rounded-[14px] border border-[#f5d076]/28 bg-[#0b0e16]/95 p-4 space-y-2 flex flex-col justify-between"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedChar(note.char)}
                            className="inline-flex items-center gap-2 text-left group cursor-pointer"
                          >
                            <span
                              className="w-9 h-9 rounded-[9px] bg-[#141926] border border-[#f5d076]/35 flex items-center justify-center font-[var(--font-kanji)] text-xl text-white group-hover:border-[#38bdf8]"
                              lang="ja"
                            >
                              {note.char}
                            </span>
                            <div>
                              <div className="text-xs font-semibold text-white capitalize group-hover:text-[#7dd3fc]">
                                {note.meaning || 'Inspect Kanji'}
                              </div>
                              <div className="text-[10px] font-mono text-[#7dd3fc]">
                                {note.kind === 'deep_hint'
                                  ? '✦ Deep Hint'
                                  : note.kind === 'living_note'
                                    ? `Living Note${note.sourceLabel ? ` · ${note.sourceLabel}` : ''}`
                                    : 'Ask AI.RI Q&A'}
                                {note.modelLabel ? ` · ${note.modelLabel}` : ''}
                              </div>
                            </div>
                          </button>

                          {onRemoveSavedNote && (
                            <button
                              type="button"
                              onClick={() => onRemoveSavedNote(note.id)}
                              title="Remove saved note"
                              className="p-1.5 rounded-lg text-[#7c869b] hover:text-[#fb7185] hover:bg-white/[0.05] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        {note.questionAsked && (
                          <div className="text-[11px] font-mono text-[#9bb0d4] bg-white/[0.03] rounded-[7px] px-2.5 py-1 border border-white/[0.06]">
                            Q: {note.questionAsked}
                          </div>
                        )}

                        <div
                          className="font-[var(--font-jp)] text-xs font-semibold text-[#fde68a]"
                          lang="ja"
                        >
                          {note.jpLead}
                        </div>
                        <p className="text-xs leading-[1.65] text-[#dce3f0] break-words">
                          {renderWithBoostedKanji(note.text)}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-[#7c869b]">
                        <span>{new Date(note.savedAt).toLocaleDateString()}</span>
                        <div className="flex items-center gap-2.5">
                          {note.routeId && onPracticeInLiving && (
                            <button
                              type="button"
                              onClick={() =>
                                onPracticeInLiving({
                                  routeId: note.routeId,
                                  focusChar: note.char,
                                })
                              }
                              className="text-[#6ee7b7] hover:underline cursor-pointer"
                            >
                              Practice Lesson ↗
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedChar(note.char)}
                            className="text-[#7dd3fc] hover:underline cursor-pointer"
                          >
                            Open 「{note.char}」 Dossier →
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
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
                  placeholder={`Search ${LEXICON_TOTAL_COUNT.toLocaleString()} words (e.g. 神社, isekai, shrine, sword)...`}
                  aria-label="Search Japanese Lexicon"
                  className="w-full pl-10 pr-4 py-2 rounded-[14px] bg-[#0c0f15] border border-white/10 text-sm text-white placeholder:text-[#6d7688] focus:outline-none focus:border-[#f5d076]/55"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 p-1 rounded-[14px] bg-[#0c0f15] border border-white/[0.07] overflow-x-auto">
                  {([0, ...STAGE_ORDER] as Array<StageNumber | 0>).map((st) => (
                    <button
                      key={st}
                      type="button"
                      data-testid={`lexicon-stage-${st}`}
                      onClick={() => {
                        setLexiconStageFilter(st);
                        setLexiconLimit(60);
                      }}
                      className={`px-2 py-1 text-[11px] font-mono rounded-[9px] transition-colors whitespace-nowrap cursor-pointer ${
                        lexiconStageFilter === st
                          ? 'bg-[#38bdf8]/22 text-white font-semibold'
                          : 'text-[#8994a9] hover:text-white'
                      }`}
                    >
                      {st === 0 ? 'All Stages' : STAGE_METADATA[st].shortCode}
                    </button>
                  ))}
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
                <div className="flex items-center gap-1 p-1 rounded-[14px] bg-[#0c0f15] border border-white/[0.07] overflow-x-auto">
                  {([0, ...STAGE_ORDER] as Array<StageNumber | 0>).map((st) => {
                    const meta = st === 0 ? null : STAGE_METADATA[st];
                    return (
                      <button
                        key={st}
                        type="button"
                        data-testid={`codex-stage-${st}`}
                        onClick={() => {
                          setStageFilter(st);
                          setActFilter(0);
                          setVisibleLimit(120);
                        }}
                        className={`px-2.5 py-1 text-xs rounded-[10px] transition-colors whitespace-nowrap cursor-pointer ${
                          stageFilter === st
                            ? 'bg-white/14 text-white font-semibold'
                            : 'text-[#8994a9] hover:text-white'
                        }`}
                      >
                        {st === 0 ? 'All' : meta?.isFrontier ? '★ Frontier' : `Stage ${st}`}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1 p-1 rounded-[14px] bg-[#0c0f15] border border-white/[0.07]">
                  {(
                    [
                      ['all', 'Any'],
                      ['gaps', `Version Gaps (${versionGapCharSet.size})`],
                      ['evolved', 'Evolved'],
                      ['acquainted', 'Acquainted'],
                      ['mastered', 'Mastered'],
                      ['unseen', 'Unseen'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      data-testid={`codex-status-${key}`}
                      onClick={() => {
                        setStatusFilter(key);
                        setVisibleLimit(120);
                      }}
                      className={`px-2.5 py-1 text-xs rounded-[10px] transition-colors whitespace-nowrap cursor-pointer ${
                        statusFilter === key
                          ? key === 'gaps'
                            ? 'bg-[#f59e0b]/22 text-[#fde68a] font-medium'
                            : 'bg-white/12 text-white font-medium'
                          : 'text-[#8994a9] hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Stage Overview + Sub-Chapter Act Selector + JLPT Lens */}
            <div className="px-5 sm:px-7 py-2.5 border-b border-white/[0.06] bg-[#0d1119]/90 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                {stageFilter !== 0 ? (
                  <>
                    <span
                      className="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold border"
                      style={{
                        color: STAGE_METADATA[stageFilter].accentHex,
                        borderColor: `${STAGE_METADATA[stageFilter].accentHex}55`,
                        backgroundColor: `${STAGE_METADATA[stageFilter].accentHex}16`,
                      }}
                    >
                      {STAGE_METADATA[stageFilter].title}
                    </span>
                    <div className="flex items-center gap-1 p-0.5 rounded-[10px] bg-[#090c12] border border-white/[0.07]">
                      {Array.from(
                        { length: STAGE_METADATA[stageFilter].actCount + 1 },
                        (_, idx) => idx as 0 | 1 | 2 | 3 | 4
                      ).map((act) => (
                        <button
                          key={act}
                          type="button"
                          data-testid={`codex-act-${act}`}
                          onClick={() => {
                            setActFilter(act);
                            setVisibleLimit(120);
                          }}
                          className={`px-2 py-0.5 text-[11px] font-mono rounded-[8px] transition-colors cursor-pointer ${
                            actFilter === act
                              ? 'bg-[#38bdf8]/22 text-white font-semibold'
                              : 'text-[#8994a9] hover:text-white'
                          }`}
                        >
                          {act === 0 ? 'All Acts' : `Act ${act}`}
                        </button>
                      ))}
                    </div>
                    <span className="text-[11px] text-[#8f99ad] hidden lg:inline truncate">
                      {STAGE_METADATA[stageFilter].strokeProfile} · {getLexiconForStage(stageFilter).length.toLocaleString()} indexed words
                    </span>
                  </>
                ) : (
                  <span className="text-[11px] text-[#8f99ad]">
                    Stages I–VI: <strong className="text-white">356 Official Jōyō</strong> each (4 Acts × 89) · ★ Frontier: <strong className="text-[#f472b6]">91</strong> bonus kanji
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 p-0.5 rounded-[10px] bg-[#090c12] border border-white/[0.07]">
                {(['all', 'N5', 'N4', 'N3', 'N2', 'N1'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    data-testid={`codex-jlpt-${lvl}`}
                    onClick={() => {
                      setJlptFilter(lvl);
                      setVisibleLimit(120);
                    }}
                    className={`px-2 py-0.5 text-[10.5px] font-mono rounded-[7px] transition-colors cursor-pointer ${
                      jlptFilter === lvl
                        ? 'bg-[#f5d076]/20 text-[#fef3c7] font-semibold'
                        : 'text-[#7c869b] hover:text-white'
                    }`}
                  >
                    {lvl === 'all' ? 'All JLPT' : lvl}
                  </button>
                ))}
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
                      const a2 = evaluateLiveKanjiAura3(k.char, p);
                      const evolved = a2.activeAuraCount > 0;
                      const isMastered = Boolean(p?.mastered);
                      const hasSavedNote = savedCharSet.has(k.char);
                      const hasGap = versionGapCharSet.has(k.char);
                      return (
                        <button
                          key={k.char}
                          type="button"
                          onClick={() => setSelectedChar(k.char)}
                          aria-label={`Inspect kanji ${k.char}, meaning ${k.meaning}${
                            evolved ? `, Aura 3.0 Peak Tier ${getMaxTier(a2.tiers)}` : ''
                          }${hasGap ? ', Version Gap detected' : ''}`}
                          className="relative group flex flex-col items-center gap-1.5 bg-transparent border-0 p-0 cursor-pointer transition-transform hover:scale-[1.03] active:scale-[0.97]"
                        >
                          {hasGap && !hasSavedNote && (
                            <span
                              title="Version blindspot: knows one side/reading, missing another"
                              className="absolute -top-1 -right-1 z-20 px-1.5 py-0.5 rounded-full bg-[#1a1306] border border-[#f59e0b]/60 text-[8.5px] font-mono font-bold text-[#fde68a] shadow"
                            >
                              Gap
                            </span>
                          )}
                          {hasSavedNote && (
                            <span
                              title="Has saved AI.RI note(s)"
                              className="absolute -top-1 -right-1 z-20 w-5 h-5 rounded-full bg-[#171209] border border-[#f5d076]/60 flex items-center justify-center shadow"
                            >
                              <Bookmark className="w-2.5 h-2.5 text-[#fde68a] fill-current" />
                            </span>
                          )}
                          {evolved ? (
                            <AuraEvolutionCard
                              char={k.char}
                              meaning={k.meaning}
                              tiers={a2.tiers}
                              tuning={cardTuning}
                              width={118}
                              height={148}
                              compact
                            />
                          ) : (
                            <div
                              className="w-[118px] h-[148px] rounded-[10px] bg-[#06060a] border border-white/[0.16] group-hover:border-white/40 flex flex-col items-center justify-center relative transition-colors"
                              style={{ boxShadow: '0 8px 20px -10px rgba(0,0,0,0.75)' }}
                            >
                              <span className="absolute top-1.5 left-2 text-[9px] font-mono text-white/35">
                                {STAGE_METADATA[k.stage].shortCode}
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
