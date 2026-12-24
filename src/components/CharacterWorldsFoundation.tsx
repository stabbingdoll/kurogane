import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpDown,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Compass,
  Copy,
  Download,
  FileCode2,
  Filter,
  Image as ImageIcon,
  Layers,
  Play,
  RefreshCw,
  Search,
  Sparkles,
  UploadCloud,
  Users,
} from 'lucide-react';
import { BetaSceneKey } from '../data/betaMode2Mock';
import {
  CHARACTER_WORD_BANKS,
  CharacterWordEntry,
  getFrontierCatalogSummary,
  STARTER_CHARACTER_ORDER,
  STARTER_CHARACTER_WORLDS,
  STARTER_WORLD_STATS,
  UsageTier,
} from '../data/characterWorlds/characterWorlds';
import {
  buildR2BatchManifest,
  buildR2GeneratorScript,
  buildR2SceneUrl,
  buildScenePromptSpec,
  getR2BaseUrl,
} from '../data/characterWorlds/r2Scenes';
import {
  ALL_STARTER_SCENES,
  CharacterSceneSpec,
  StarterCharacterId,
} from '../data/characterWorlds/sceneManifest';
import { isBaseCoreKanji } from '../data/expansionKanji';
import {
  computeWordMatchupMetrics,
  getCrossCharacterCount,
  getKanjiVisualStatus,
  HEROINE_SORT_OPTIONS,
  HeroineWordSortKey,
  sortHeroineWords,
} from '../engine/mode2SmartEngine';
import { computeMode2PromotionStatus } from '../engine/mode2AdaptiveEngine';
import { PlayerSaveData } from '../types/kanji';
import { CONDENSED_ESSENCES, getMaxTier } from '../engine/auraEssencePrototype';
import { COGNITIVE_STATES } from '../engine/viterbiCognitiveEngine';

export interface R2SyncUiState {
  syncing: boolean;
  message: string | null;
  isError: boolean;
}

interface CharacterWorldsFoundationProps {
  save: PlayerSaveData;
  sceneImageMap: Record<BetaSceneKey, string>;
  r2LiveKeys: Set<string>;
  r2SyncState: R2SyncUiState;
  onSyncR2: () => Promise<void>;
  onUploadLocalToR2: (scope: 'all' | StarterCharacterId) => Promise<void>;
  onPlayWordInMode2: (word: CharacterWordEntry, queue: CharacterWordEntry[]) => void;
  onPlayHeroineDeck: (characterId: StarterCharacterId) => void;
  onPreviewGeneratedScene: (sceneKey: BetaSceneKey, characterId: StarterCharacterId) => void;
  onPreviewR2Scene: (scene: CharacterSceneSpec) => void;
  onOpenPromotionTrial?: (targetChar: string) => void;
}

const WORDS_PER_PAGE = 30;

const TIER_LABELS: Record<UsageTier, { label: string; short: string; colorClass: string }> = {
  U: {
    label: 'Ultra-Common',
    short: 'Ultra',
    colorClass: 'text-[#68e6b0] bg-[#2ec486]/15 border-[#2ec486]/35',
  },
  C: {
    label: 'Common Everyday',
    short: 'Common',
    colorClass: 'text-[#f5d076] bg-[#f5d076]/15 border-[#f5d076]/35',
  },
  S: {
    label: 'Subculture Flavor',
    short: 'Flavor',
    colorClass: 'text-[#d4b8ff] bg-[#a78bfa]/15 border-[#a78bfa]/35',
  },
};

function triggerTextDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function CharacterWorldsFoundation({
  save,
  sceneImageMap,
  r2LiveKeys,
  r2SyncState,
  onSyncR2,
  onUploadLocalToR2,
  onPlayWordInMode2,
  onPlayHeroineDeck,
  onPreviewGeneratedScene,
  onPreviewR2Scene,
  onOpenPromotionTrial,
}: CharacterWorldsFoundationProps) {
  const [selectedChar, setSelectedChar] = useState<StarterCharacterId>('kuroha');
  const [subView, setSubView] = useState<'words' | 'scenes'>('words');

  // Word bank filters & live Matchup sorting
  const [pillarFilter, setPillarFilter] = useState<string>('all');
  const [tierFilter, setTierFilter] = useState<'all' | UsageTier>('all');
  const [kanjiSourceFilter, setKanjiSourceFilter] = useState<'all' | 'expansion'>('all');
  const [sortBy, setSortBy] = useState<HeroineWordSortKey>('smart_priority');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  // Scene pipeline filters & R2 helper state
  const [sceneStatusFilter, setSceneStatusFilter] = useState<'all' | 'generated' | 'queued-r2'>(
    'all'
  );
  const [scenePillarFilter, setScenePillarFilter] = useState<string>('all');
  const [showR2Setup, setShowR2Setup] = useState(false);
  const [copiedSceneId, setCopiedSceneId] = useState<string | null>(null);
  const [r2ThumbError, setR2ThumbError] = useState<Record<string, boolean>>({});

  const r2BaseUrl = useMemo(() => getR2BaseUrl(), []);
  const frontier = useMemo(() => getFrontierCatalogSummary(), []);
  const profile = STARTER_CHARACTER_WORLDS[selectedChar];
  const stats = STARTER_WORLD_STATS[selectedChar];
  const charWords = CHARACTER_WORD_BANKS[selectedChar];
  const charScenes = ALL_STARTER_SCENES[selectedChar];

  const liveR2CountForChar = useMemo(
    () =>
      charScenes.filter((s) => s.status !== 'generated' && r2LiveKeys.has(s.r2ObjectKey)).length,
    [charScenes, r2LiveKeys]
  );
  const r2HostedForChar = useMemo(
    () => charScenes.filter((s) => r2LiveKeys.has(s.r2ObjectKey)).length,
    [charScenes, r2LiveKeys]
  );
  const readyCountForChar = stats.generatedSceneCount + liveR2CountForChar;
  const remainingQueueForChar = stats.totalSceneCount - readyCountForChar;
  const totalLiveR2Count = useMemo(() => {
    const all = [
      ...ALL_STARTER_SCENES.shiori,
      ...ALL_STARTER_SCENES.kuroha,
      ...ALL_STARTER_SCENES.hina,
    ];
    return all.filter((s) => s.status !== 'generated' && r2LiveKeys.has(s.r2ObjectKey)).length;
  }, [r2LiveKeys]);

  const handleSelectCharacter = (id: StarterCharacterId) => {
    setSelectedChar(id);
    setPillarFilter('all');
    setTierFilter('all');
    setKanjiSourceFilter('all');
    setSearchQuery('');
    setPage(1);
    setSceneStatusFilter('all');
    setScenePillarFilter('all');
  };

  const matchupSummary = useMemo(() => {
    let wordsWithKnown = 0;
    let wordsWithMastered = 0;
    let wordsWithAura = 0;
    let wordsMasteredInM2 = 0;
    for (const w of charWords) {
      const m = computeWordMatchupMetrics(w, save);
      if (m.knownCount > 0) wordsWithKnown += 1;
      if (m.masteredCount > 0) wordsWithMastered += 1;
      if (m.maxAuraTier > 0) wordsWithAura += 1;
      if (m.wordAlreadyMastered) wordsMasteredInM2 += 1;
    }
    return { wordsWithKnown, wordsWithMastered, wordsWithAura, wordsMasteredInM2 };
  }, [charWords, save]);

  const filteredWords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = charWords.filter((w) => {
      if (pillarFilter !== 'all' && w.pillar !== pillarFilter) return false;
      if (tierFilter !== 'all' && w.tier !== tierFilter) return false;
      if (kanjiSourceFilter === 'expansion' && w.expansionKanjiCount === 0) return false;
      if (q) {
        const hay = `${w.word} ${w.reading} ${w.romaji} ${w.meaning}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return sortHeroineWords(filtered, sortBy, save);
  }, [charWords, pillarFilter, tierFilter, kanjiSourceFilter, searchQuery, sortBy, save]);

  const activeSortOption = useMemo(
    () => HEROINE_SORT_OPTIONS.find((opt) => opt.key === sortBy) ?? HEROINE_SORT_OPTIONS[0],
    [sortBy]
  );

  const totalPages = Math.max(1, Math.ceil(filteredWords.length / WORDS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const pagedWords = useMemo(() => {
    const start = (safePage - 1) * WORDS_PER_PAGE;
    return filteredWords.slice(start, start + WORDS_PER_PAGE);
  }, [filteredWords, safePage]);

  const filteredScenes = useMemo(() => {
    return charScenes
      .filter((s) => {
        const isLiveOrReady = s.status === 'generated' || r2LiveKeys.has(s.r2ObjectKey);
        if (sceneStatusFilter === 'generated' && !isLiveOrReady) return false;
        if (sceneStatusFilter === 'queued-r2' && isLiveOrReady) return false;
        if (scenePillarFilter !== 'all' && s.pillar !== scenePillarFilter) return false;
        return true;
      })
      .sort((a, b) => {
        const aReady = a.status === 'generated' || r2LiveKeys.has(a.r2ObjectKey) ? 0 : 1;
        const bReady = b.status === 'generated' || r2LiveKeys.has(b.r2ObjectKey) ? 0 : 1;
        if (aReady !== bReady) return aReady - bReady;
        return a.index - b.index;
      });
  }, [charScenes, sceneStatusFilter, scenePillarFilter, r2LiveKeys]);

  const handleDownloadPrompts = (scope: 'all' | StarterCharacterId) => {
    const manifest = buildR2BatchManifest(scope, false);
    triggerTextDownload(
      `kurogane-r2-prompts-${scope}.json`,
      JSON.stringify(manifest, null, 2),
      'application/json'
    );
  };

  const handleDownloadScript = () => {
    triggerTextDownload(
      'kurogane-r2-sync.mjs',
      buildR2GeneratorScript(),
      'text/javascript;charset=utf-8'
    );
  };

  const handleCopyPrompt = async (scene: CharacterSceneSpec) => {
    const spec = buildScenePromptSpec(scene, r2BaseUrl);
    try {
      await navigator.clipboard.writeText(spec.prompt);
      setCopiedSceneId(scene.id);
      window.setTimeout(() => {
        setCopiedSceneId((prev) => (prev === scene.id ? null : prev));
      }, 1800);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  const pillarLookup = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of profile.pillars) map[p.id] = p.label;
    return map;
  }, [profile.pillars]);

  const otherHeroines = STARTER_CHARACTER_ORDER.filter((id) => id !== selectedChar);
  const frontierPercent = Math.min(
    100,
    Math.round((frontier.totalRegisteredKanji / frontier.targetFrontierKanji) * 100)
  );

  return (
    <div data-testid="mode2-worlds-foundation" className="mt-5 space-y-5">
      {/* PHASE 1 FRONTIER FOUNDATION BANNER */}
      <section
        aria-label="Mode 2 Expansion Foundation Overview"
        className="squircle-panel p-5 sm:p-6 border border-white/[0.10] bg-gradient-to-br from-[#121724] via-[#0f131d] to-[#13111c] space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-mono text-[#f5d076]">
              <Compass className="w-3.5 h-3.5" />
              <span>MODE 2 · BISHOUJO CAST (美少女) · 2,500+ KANJI FRONTIER</span>
            </div>
            <h2 className="font-[var(--font-display)] text-xl sm:text-2xl font-semibold text-white tracking-tight">
              Living Bishoujo Worlds (美少女) — {frontier.totalStarterWords.toLocaleString()} High-Usage Words &amp; {frontier.totalStarterScenes} Scenes
            </h2>
            <p className="text-xs sm:text-sm text-[#9aa5ba] leading-relaxed">
              Every bishoujo anchors a distinct Japanese subculture with natural kanji overlap and
              early expansion kanji beyond the Base 1,000 core. Built as the first 3 of 30+ planned
              cast members — future characters will deepen shared themes and cover the remaining
              vocab frontier.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 w-full lg:w-auto">
            <div className="rounded-[14px] bg-[#0b0e16] border border-white/[0.08] px-3.5 py-2.5">
              <div className="text-[11px] text-[#8994a9]">Registered Kanji</div>
              <div className="text-lg font-mono font-semibold text-[#f5d076] tabular-nums">
                {frontier.totalRegisteredKanji.toLocaleString()}
                <span className="text-xs text-[#7c869b] font-normal"> / 2,500+</span>
              </div>
              <div className="text-[10px] text-[#68e6b0]">
                2,136 Jōyō + {Math.max(0, frontier.totalRegisteredKanji - 2136)} Frontier
              </div>
            </div>

            <div className="rounded-[14px] bg-[#0b0e16] border border-white/[0.08] px-3.5 py-2.5">
              <div className="text-[11px] text-[#8994a9]">Starter Words</div>
              <div className="text-lg font-mono font-semibold text-white tabular-nums">
                {frontier.totalStarterWords.toLocaleString()}
              </div>
              <div className="text-[10px] text-[#9aa5ba]">600 · 500 · 400 Trio</div>
            </div>

            <div className="rounded-[14px] bg-[#0b0e16] border border-white/[0.08] px-3.5 py-2.5">
              <div className="text-[11px] text-[#8994a9]">Scene Pipeline</div>
              <div className="text-lg font-mono font-semibold text-white tabular-nums">
                {frontier.totalStarterScenes}
              </div>
              <div className="text-[10px] text-[#9bb0d4]">
                {frontier.generatedStarterScenes + totalLiveR2Count} Ready ·{' '}
                {Math.max(
                  0,
                  frontier.totalStarterScenes - frontier.generatedStarterScenes - totalLiveR2Count
                )}{' '}
                Planned
              </div>
            </div>

            <div className="rounded-[14px] bg-[#0b0e16] border border-white/[0.08] px-3.5 py-2.5">
              <div className="text-[11px] text-[#8994a9]">Roster Frontier</div>
              <div className="text-lg font-mono font-semibold text-white tabular-nums">
                {frontier.starterCharacters}
                <span className="text-xs text-[#7c869b] font-normal"> / 30+</span>
              </div>
              <div className="text-[10px] text-[#9aa5ba]">Free Starter Trio</div>
            </div>
          </div>
        </div>

        {/* Frontier Kanji Progress Bar */}
        <div className="pt-3 border-t border-white/[0.07] space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#c5cedf]">
              Kanji Library: <strong className="text-white">2,136 Official Jōyō</strong> +{' '}
              <strong className="text-[#f5d076]">
                {Math.max(0, frontier.totalRegisteredKanji - 2136)} Frontier Kanji
              </strong>{' '}
              ({frontier.starterUniqueKanjiUnion} unique kanji across the 1,500 starter trio words;
              all {frontier.totalRegisteredKanji.toLocaleString()} playable in Full Jōyō Context)
            </span>
            <span className="font-mono text-[#f5d076] tabular-nums">{frontierPercent}% of 2.5k+</span>
          </div>
          <div className="h-2 rounded-full bg-[#0a0d14] border border-white/[0.06] overflow-hidden flex">
            <div
              className="h-full bg-[#68e6b0]/85"
              style={{ width: `${Math.round((1000 / 2500) * 100)}%` }}
              title="1,000 Core Stages I–IV"
            />
            <div
              className="h-full bg-[#f5d076]"
              style={{
                width: `${Math.round((frontier.registeredExpansionKanji / 2500) * 100)}%`,
              }}
              title={`${frontier.registeredExpansionKanji} Heroine Frontier Kanji`}
            />
            <div
              className="h-full bg-[#38bdf8]"
              style={{
                width: `${Math.round((frontier.joyoCompleteCount / 2500) * 100)}%`,
              }}
              title={`${frontier.joyoCompleteCount} Complete Jōyō Completion Kanji`}
            />
          </div>
        </div>
      </section>

      {/* STARTER TRIO SELECTOR CARDS */}
      <div
        role="tablist"
        aria-label="Starter Bishoujo Worlds"
        className="grid grid-cols-1 md:grid-cols-3 gap-3.5"
      >
        {STARTER_CHARACTER_ORDER.map((id) => {
          const charProfile = STARTER_CHARACTER_WORLDS[id];
          const charStats = STARTER_WORLD_STATS[id];
          const isActive = id === selectedChar;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={isActive}
              data-testid={`world-char-tab-${id}`}
              onClick={() => handleSelectCharacter(id)}
              className={`text-left rounded-[18px] overflow-hidden border transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#151a27] border-[#f5d076]/60 shadow-[0_12px_32px_-16px_rgba(245,208,118,0.28)]'
                  : 'bg-[#10141f] border-white/[0.08] hover:border-white/20 hover:bg-[#141926]'
              }`}
            >
              {/* Clean 16:9 Heroine Scene Preview */}
              <div className="relative aspect-[16/8] w-full overflow-hidden bg-[#0c0f16]">
                <img
                  src={sceneImageMap[charProfile.defaultSceneKey]}
                  alt={`${charProfile.name} (${charProfile.jpName}) — ${charProfile.title}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#10141f] via-[#10141f]/25 to-transparent" />
                <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-end justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="font-[var(--font-jp)] text-base font-bold"
                        style={{ color: charProfile.accentHex }}
                        lang="ja"
                      >
                        {charProfile.jpName}
                      </span>
                      <span className="text-base font-semibold text-white">{charProfile.name}</span>
                    </div>
                    <div className="text-[11px] text-[#dce3f0]">{charProfile.title}</div>
                  </div>
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded-[8px] bg-[#0b0e15]/85 border border-white/15 text-[#f5d076]">
                    #{String(charProfile.rosterNumber).padStart(2, '0')}
                  </span>
                </div>
              </div>

              <div className="p-4 space-y-2.5">
                <div className="text-xs font-medium text-[#dce3f0] line-clamp-1">
                  {charProfile.subculture}
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                  <div className="rounded-[10px] bg-[#0b0e15] border border-white/[0.06] py-1.5">
                    <div className="font-mono text-sm font-semibold text-white tabular-nums">
                      {charStats.wordCount}
                    </div>
                    <div className="text-[10px] text-[#8994a9]">Words</div>
                  </div>
                  <div className="rounded-[10px] bg-[#0b0e15] border border-white/[0.06] py-1.5">
                    <div className="font-mono text-sm font-semibold text-[#68e6b0] tabular-nums">
                      {charStats.uniqueKanjiCount}
                    </div>
                    <div className="text-[10px] text-[#8994a9]">Kanji</div>
                  </div>
                  <div className="rounded-[10px] bg-[#0b0e15] border border-white/[0.06] py-1.5">
                    <div className="font-mono text-sm font-semibold text-[#f5d076] tabular-nums">
                      {charStats.totalSceneCount}
                    </div>
                    <div className="text-[10px] text-[#8994a9]">Scenes</div>
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* ACTIVE HEROINE DOSSIER & KANJI OVERLAP BREAKDOWN */}
      <section
        data-testid="active-heroine-dossier"
        className="squircle-panel p-5 sm:p-6 border border-white/[0.10] space-y-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-white/[0.08]">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="font-[var(--font-jp)] text-xl font-bold"
                style={{ color: profile.accentHex }}
                lang="ja"
              >
                {profile.jpName}
              </span>
              <h3 className="font-[var(--font-display)] text-xl font-semibold text-white">
                {profile.name} — {profile.title}
              </h3>
            </div>
            <div className="text-xs font-medium text-[#f5d076]">
              {profile.subculture} · {profile.commonnessLabel}
            </div>
            <p className="text-xs sm:text-sm text-[#c5cedf] leading-relaxed">
              {profile.personalitySummary}
            </p>
          </div>

          <button
            type="button"
            data-testid={`play-heroine-deck-${selectedChar}`}
            onClick={() => onPlayHeroineDeck(selectedChar)}
            className="squircle-btn inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#0e1017] bg-gradient-to-r from-[#f5d076] to-[#e5b64c] hover:brightness-105 whitespace-nowrap cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            Practice {profile.name}&apos;s Mode 2 Deck ({stats.wordCount}w)
          </button>
        </div>

        {/* 3-Column Dossier Grid: Life & Hobbies | Voice & Pillars | Kanji & Overlap Math */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Hobbies & Daily Life */}
          <div className="rounded-[16px] bg-[#0e121b] border border-white/[0.07] p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <Sparkles className="w-3.5 h-3.5 text-[#f5d076]" />
              Daily Life, Hobbies &amp; Speech Register
            </div>
            <ul className="space-y-1.5 text-xs text-[#b4bfd2] list-disc pl-4">
              {profile.hobbies.map((hobby) => (
                <li key={hobby} className="leading-snug">
                  {hobby}
                </li>
              ))}
            </ul>
            <div className="pt-2 border-t border-white/[0.06] text-[11px] text-[#9bb0d4]">
              <span className="text-[#7c869b]">Speech: </span>
              {profile.speechRegister}
            </div>
          </div>

          {/* Thematic Vocabulary Pillars */}
          <div className="rounded-[16px] bg-[#0e121b] border border-white/[0.07] p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <Layers className="w-3.5 h-3.5 text-[#68e6b0]" />
              {profile.pillars.length} Vocabulary Pillars ({stats.wordCount} Words)
            </div>
            <div className="space-y-2">
              {profile.pillars.map((pillar) => {
                const count = charWords.filter((w) => w.pillar === pillar.id).length;
                return (
                  <div
                    key={pillar.id}
                    className="flex items-start justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-white">{pillar.label}</span>
                      <span className="ml-1.5 font-[var(--font-jp)] text-[11px] text-[#8994a9]" lang="ja">
                        {pillar.jpLabel}
                      </span>
                      <div className="text-[11px] text-[#8994a9] leading-snug">
                        {pillar.description}
                      </div>
                    </div>
                    <span className="font-mono text-[11px] text-[#f5d076] shrink-0 tabular-nums">
                      {count}w
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Live Kanji & Overlap Analytics */}
          <div className="rounded-[16px] bg-[#0e121b] border border-white/[0.07] p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <Users className="w-3.5 h-3.5 text-[#a78bfa]" />
              Kanji Coverage &amp; Starter Overlap
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-[10px] bg-[#141926] border border-white/[0.06] px-3 py-2">
                <div className="text-[10px] text-[#8994a9]">Base 1k Core Kanji</div>
                <div className="font-mono text-base font-semibold text-[#68e6b0] tabular-nums">
                  {stats.base1kKanjiCount}
                </div>
              </div>
              <div className="rounded-[10px] bg-[#141926] border border-[#f5d076]/25 px-3 py-2">
                <div className="text-[10px] text-[#f5d076]">2.5k+ Expansion Kanji</div>
                <div className="font-mono text-base font-semibold text-[#f5d076] tabular-nums">
                  +{stats.expansionKanjiCount}
                </div>
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="text-[11px] text-[#8994a9]">Kanji Overlap with Starter Cast:</div>
              {otherHeroines.map((otherId) => {
                const other = STARTER_CHARACTER_WORLDS[otherId];
                const overlap = stats.overlapWith[otherId];
                const pct = Math.round((overlap / stats.uniqueKanjiCount) * 100);
                return (
                  <div key={otherId} className="flex items-center justify-between gap-2">
                    <span className="text-[#c5cedf]">
                      Shared with <strong style={{ color: other.accentHex }}>{other.name}</strong>
                    </span>
                    <span className="font-mono text-[#e2e8f0] tabular-nums">
                      {overlap} kanji ({pct}%)
                    </span>
                  </div>
                );
              })}
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/[0.06]">
                <span className="text-[#9aa5ba]">Shared across all 3 bishoujo</span>
                <span className="font-mono text-[#68e6b0] tabular-nums">
                  {stats.allThreeOverlapCount} kanji
                </span>
              </div>
            </div>

            <div className="pt-1 text-[11px] text-[#8994a9] flex flex-wrap gap-x-3 gap-y-1">
              <span>Ultra: <strong className="text-[#68e6b0]">{stats.tierCounts.U}</strong></span>
              <span>Common: <strong className="text-[#f5d076]">{stats.tierCounts.C}</strong></span>
              <span>Flavor: <strong className="text-[#d4b8ff]">{stats.tierCounts.S}</strong></span>
            </div>
          </div>
        </div>

        {/* SUB-VIEW SWITCHER: WORD BANK vs 60/50/40 SCENE PIPELINE */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.08]">
          <div className="flex items-center gap-1 p-1 rounded-[12px] bg-[#0b0e15] border border-white/[0.08]">
            <button
              type="button"
              data-testid="world-subview-words"
              onClick={() => setSubView('words')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs rounded-[9px] transition-colors cursor-pointer ${
                subView === 'words'
                  ? 'bg-[#f5d076]/22 text-[#fef3c7] font-semibold'
                  : 'text-[#8994a9] hover:text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              Curated Word Bank ({stats.wordCount})
            </button>
            <button
              type="button"
              data-testid="world-subview-scenes"
              onClick={() => setSubView('scenes')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs rounded-[9px] transition-colors cursor-pointer ${
                subView === 'scenes'
                  ? 'bg-[#f5d076]/22 text-[#fef3c7] font-semibold'
                  : 'text-[#8994a9] hover:text-white'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Visual Scene Pipeline ({stats.totalSceneCount})
            </button>
          </div>

          <div className="text-xs text-[#8994a9]">
            {subView === 'words'
              ? 'Click any word to test a live Mode 2 fill-in-the-blank sentence immediately.'
              : `${readyCountForChar} ready in-app (${stats.generatedSceneCount} local${liveR2CountForChar > 0 ? ` + ${liveR2CountForChar} R2` : ''}) · ${remainingQueueForChar} planned.`}
          </div>
        </div>

        {/* SUB-VIEW 1: SEARCHABLE & FILTERABLE WORD BANK */}
        {subView === 'words' ? (
          <div data-testid="world-word-bank" className="space-y-4">
            {/* Live Mode 1 -> Mode 2 Matchup Readiness Strip */}
            <div
              data-testid="heroine-matchup-strip"
              className="rounded-[12px] bg-[#0b0e16] border border-white/[0.08] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[#c5cedf]">
                <span className="font-medium text-white">Your Mode 1 Matchup:</span>
                <span className="font-mono tabular-nums text-[#68e6b0]">
                  {matchupSummary.wordsWithKnown} words with known kanji
                </span>
                <span aria-hidden="true" className="text-white/25">
                  ·
                </span>
                <span className="font-mono tabular-nums text-[#9ad8ff]">
                  {matchupSummary.wordsWithAura} aura-lit
                </span>
                <span aria-hidden="true" className="text-white/25">
                  ·
                </span>
                <span className="font-mono tabular-nums text-[#f5d076]">
                  {matchupSummary.wordsWithMastered} Kiwami mastered
                </span>
                {matchupSummary.wordsMasteredInM2 > 0 && (
                  <>
                    <span aria-hidden="true" className="text-white/25">
                      ·
                    </span>
                    <span className="font-mono tabular-nums text-[#c084fc]">
                      {matchupSummary.wordsMasteredInM2} mastered in Mode 2
                    </span>
                  </>
                )}
              </div>

              <span className="text-[11px] text-[#8994a9]">{activeSortOption.description}</span>
            </div>

            {/* Filters & 8-Mode Sort By Bar */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-[#7c869b] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  data-testid="world-word-search"
                  aria-label={`Search ${profile.name}'s word bank`}
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder={`Search ${profile.name}'s ${stats.wordCount} words (kanji, kana, English)...`}
                  className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-[12px] bg-[#0b0e15] border border-white/[0.10] text-white placeholder-[#7c869b] focus:outline-none focus:border-[#f5d076]/60"
                />
              </div>

              {/* Sort By Dropdown (8 Modes) */}
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[10px] bg-[#0b0e15] border border-[#f5d076]/35 text-xs text-[#fef3c7]">
                <ArrowUpDown className="w-3.5 h-3.5 text-[#f5d076] shrink-0" />
                <span className="text-[11px] text-[#9aa5ba] whitespace-nowrap">Sort by</span>
                <select
                  data-testid="world-word-sort"
                  aria-label="Sort bishoujo words by kanji knowledge"
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value as HeroineWordSortKey);
                    setPage(1);
                  }}
                  className="bg-transparent text-xs font-medium text-white focus:outline-none cursor-pointer pr-1"
                >
                  {HEROINE_SORT_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.key} className="bg-[#0e121c] text-white">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  data-testid="world-filter-expansion-only"
                  aria-pressed={kanjiSourceFilter === 'expansion'}
                  onClick={() => {
                    setKanjiSourceFilter((v) => (v === 'all' ? 'expansion' : 'all'));
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 text-xs rounded-[10px] border transition-colors cursor-pointer ${
                    kanjiSourceFilter === 'expansion'
                      ? 'bg-[#f5d076]/20 border-[#f5d076]/50 text-[#fef3c7] font-medium'
                      : 'bg-[#0b0e15] border-white/[0.08] text-[#9aa5ba] hover:text-white'
                  }`}
                >
                  2.5k+ Expansion Only
                </button>

                <div className="flex items-center gap-1 p-0.5 rounded-[10px] bg-[#0b0e15] border border-white/[0.08]">
                  {(['all', 'U', 'C', 'S'] as const).map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => {
                        setTierFilter(tier);
                        setPage(1);
                      }}
                      className={`px-2.5 py-1 text-[11px] rounded-[8px] transition-colors cursor-pointer ${
                        tierFilter === tier
                          ? 'bg-white/14 text-white font-medium'
                          : 'text-[#8994a9] hover:text-white'
                      }`}
                    >
                      {tier === 'all' ? 'All Tiers' : TIER_LABELS[tier].short}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Pillar Filter Strip */}
            <div className="flex flex-wrap items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-[#7c869b] mr-1" />
              <button
                type="button"
                onClick={() => {
                  setPillarFilter('all');
                  setPage(1);
                }}
                className={`px-2.5 py-1 text-xs rounded-[8px] border transition-colors cursor-pointer ${
                  pillarFilter === 'all'
                    ? 'bg-white/12 border-white/25 text-white font-medium'
                    : 'bg-transparent border-white/[0.07] text-[#8994a9] hover:text-white'
                }`}
              >
                All Pillars ({stats.wordCount})
              </button>
              {profile.pillars.map((pillar) => (
                <button
                  key={pillar.id}
                  type="button"
                  data-testid={`world-pillar-${pillar.id}`}
                  onClick={() => {
                    setPillarFilter(pillar.id);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1 text-xs rounded-[8px] border transition-colors cursor-pointer ${
                    pillarFilter === pillar.id
                      ? 'bg-[#f5d076]/20 border-[#f5d076]/45 text-[#fef3c7] font-medium'
                      : 'bg-transparent border-white/[0.07] text-[#8994a9] hover:text-white'
                  }`}
                >
                  {pillar.label}
                </button>
              ))}
            </div>

            {/* Word Grid with Inline Known-Kanji Highlighting */}
            {pagedWords.length === 0 ? (
              <div className="rounded-[14px] bg-[#0b0e15] border border-white/[0.07] p-8 text-center text-sm text-[#8994a9]">
                No words matched your current filters. Clear the search or switch pillars to browse
                all {stats.wordCount} words.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {pagedWords.map((entry) => {
                  const tierInfo = TIER_LABELS[entry.tier];
                  const metrics = computeWordMatchupMetrics(entry, save);
                  const kanjiSet = new Set(entry.kanjiChars);
                  const uniqueKanji = [...kanjiSet];
                  const hasKnownHighlight = metrics.knownCount > 0;

                  return (
                    <div
                      key={entry.id}
                      data-testid={`word-card-${entry.id}`}
                      data-known-kanji-count={metrics.knownCount}
                      className={`rounded-[14px] border p-3.5 flex flex-col justify-between gap-2.5 transition-colors ${
                        metrics.masteredCount > 0
                          ? 'bg-[#121622] border-[#f5d076]/35 hover:border-[#f5d076]/60'
                          : hasKnownHighlight
                            ? 'bg-[#101622] border-[#68e6b0]/30 hover:border-[#68e6b0]/55'
                            : 'bg-[#0e121b] border-white/[0.07] hover:border-white/20'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-baseline gap-2 flex-wrap">
                              {/* Character-by-character inline kanji highlighting */}
                              <span
                                className="font-[var(--font-jp)] text-lg font-semibold leading-tight inline-flex items-baseline"
                                lang="ja"
                              >
                                {Array.from(entry.word).map((ch, cIdx) => {
                                  if (!kanjiSet.has(ch)) {
                                    return (
                                      <span key={cIdx} className="text-[#c5cedf]">
                                        {ch}
                                      </span>
                                    );
                                  }
                                  const st = getKanjiVisualStatus(ch, save);
                                  if (st.aura2.activeAuraCount > 0 && st.aura2.dominantAuraId) {
                                    const dom = CONDENSED_ESSENCES[st.aura2.dominantAuraId];
                                    const vCode = COGNITIVE_STATES[st.aura2.viterbi.currentState].code;
                                    return (
                                      <span
                                        key={cIdx}
                                        title={`Aura 2.0 「${ch}」 · ${dom.name} T${getMaxTier(st.aura2.tiers)} (${st.aura2.activeAuraCount} Auras · ${vCode})`}
                                        style={{
                                          color: '#ffffff',
                                          textShadow: `0 0 12px ${dom.primaryHex}, 0 0 22px ${dom.glowHex}88`,
                                          textDecorationColor: dom.primaryHex,
                                        }}
                                        className="font-[var(--font-kanji)] text-[19px] font-semibold underline decoration-2 underline-offset-4 px-[1px]"
                                      >
                                        {ch}
                                      </span>
                                    );
                                  }
                                  if (st.isKnown) {
                                    return (
                                      <span
                                        key={cIdx}
                                        title={`Known kanji 「${ch}」 · ${st.statusLabel}`}
                                        style={{
                                          color: st.accentHex,
                                          textShadow: `0 0 10px ${st.accentHex}55`,
                                        }}
                                        className="font-[var(--font-kanji)] underline decoration-2 underline-offset-4 px-[1px]"
                                      >
                                        {ch}
                                      </span>
                                    );
                                  }
                                  return (
                                    <span key={cIdx} className="text-white/85">
                                      {ch}
                                    </span>
                                  );
                                })}
                              </span>
                              <span
                                className="font-[var(--font-jp)] text-xs text-[#9bb0d4]"
                                lang="ja"
                              >
                                {entry.reading}
                              </span>
                            </div>
                            <div className="text-xs text-[#dce3f0] mt-0.5">{entry.meaning}</div>
                          </div>

                          <span
                            className={`text-[10px] font-medium px-2 py-0.5 rounded-[7px] border shrink-0 ${tierInfo.colorClass}`}
                          >
                            {tierInfo.short}
                          </span>
                        </div>

                        {/* Live Kanji Status & Aura Matchup Breakdown */}
                        <div className="flex flex-wrap items-center gap-1 pt-0.5">
                          {uniqueKanji.map((ch) => {
                            const isBase = isBaseCoreKanji(ch);
                            const st = getKanjiVisualStatus(ch, save);
                            const crossCount = getCrossCharacterCount(ch);
                            const tooltipParts = [
                              `「${ch}」 · ${st.statusLabel}`,
                              st.understanding.level > 1
                                ? `Understanding Lv.${st.understanding.level} (${st.understanding.label})`
                                : null,
                              crossCount >= 2 ? `Shared across ${crossCount}/3 bishoujo` : null,
                              isBase ? 'Base 1,000 Core' : '2,500+ Expansion Kanji',
                            ].filter(Boolean);

                            return (
                              <span
                                key={ch}
                                title={tooltipParts.join(' · ')}
                                style={
                                  st.isKnown
                                    ? {
                                        borderColor: `${st.accentHex}66`,
                                        backgroundColor: `${st.accentHex}16`,
                                        color: '#ffffff',
                                      }
                                    : undefined
                                }
                                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[6px] text-[11px] font-[var(--font-kanji)] border ${
                                  st.isKnown
                                    ? ''
                                    : isBase
                                      ? 'bg-white/[0.04] border-white/[0.08] text-[#9aa5ba]'
                                      : 'bg-[#f5d076]/12 border-[#f5d076]/35 text-[#fef3c7]'
                                }`}
                                lang="ja"
                              >
                                <span>{ch}</span>
                                {st.auraProfile.isEvolved ? (
                                  <span
                                    className="font-mono text-[9px] font-semibold"
                                    style={{ color: st.accentHex }}
                                  >
                                    {st.auraProfile.badgeSymbol}
                                    {st.auraProfile.primaryAura?.romanTier}
                                  </span>
                                ) : st.isKnown ? (
                                  <span
                                    className="font-mono text-[9px]"
                                    style={{ color: st.accentHex }}
                                  >
                                    {st.isMastered ? '極' : st.isForged ? '鍛' : '✓'}
                                  </span>
                                ) : !isBase ? (
                                  <span className="font-mono text-[9px] text-[#f5d076]">NEW</span>
                                ) : null}
                                {st.understanding.level >= 2 && (
                                  <span className="font-mono text-[9px] text-[#9bb0d4]">
                                    L{st.understanding.level}
                                  </span>
                                )}
                              </span>
                            );
                          })}
                          <span className="text-[10px] text-[#7c869b] ml-auto">
                            {pillarLookup[entry.pillar] || entry.pillar}
                          </span>
                        </div>
                      </div>

                      {(() => {
                        const readyKanji = uniqueKanji.find(
                          (ch) => computeMode2PromotionStatus(save.progress[ch]).promotionReady
                        );
                        return (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              data-testid={`play-word-${entry.id}`}
                              onClick={() => onPlayWordInMode2(entry, filteredWords)}
                              className="flex-1 squircle-btn py-1.5 px-3 text-xs font-medium text-[#e2e8f0] hover:text-[#0e1017] bg-white/[0.04] hover:bg-[#f5d076] border border-white/[0.08] hover:border-[#f5d076] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <span>
                                {metrics.wordAlreadyMastered ? 'Review in Mode 2' : 'Play in Mode 2'}
                              </span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                            {readyKanji && onOpenPromotionTrial && (
                              <button
                                type="button"
                                data-testid={`word-promotion-ready-${entry.id}`}
                                onClick={() => onOpenPromotionTrial(readyKanji)}
                                title={`Kanji 「${readyKanji}」 reached its Mode 2 XP cap — pass the Type-Bar Promotion Trial to advance`}
                                className="squircle-btn py-1.5 px-2.5 text-[11px] font-semibold text-[#fef3c7] bg-[#f5d076]/18 hover:bg-[#f5d076]/30 border border-[#f5d076]/55 whitespace-nowrap cursor-pointer"
                              >
                                Trial Ready · {readyKanji}
                              </button>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Pagination Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.06] text-xs text-[#9aa5ba]">
              <span>
                Showing{' '}
                <strong className="text-white tabular-nums">
                  {filteredWords.length === 0 ? 0 : (safePage - 1) * WORDS_PER_PAGE + 1}–
                  {Math.min(safePage * WORDS_PER_PAGE, filteredWords.length)}
                </strong>{' '}
                of <strong className="text-white tabular-nums">{filteredWords.length}</strong> words
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-[#0b0e15] border border-white/10 text-[#dce3f0] disabled:opacity-40 cursor-pointer disabled:cursor-default"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Prev
                </button>
                <span className="font-mono tabular-nums">
                  Page {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-[#0b0e15] border border-white/10 text-[#dce3f0] disabled:opacity-40 cursor-pointer disabled:cursor-default"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* SUB-VIEW 2: 60 / 50 / 40 VISUAL SCENE PIPELINE + LIVE R2 SYNC & EXPORT KIT */
          <div data-testid="world-scene-pipeline" className="space-y-4">
            <div className="rounded-[14px] bg-[#0b0e15] border border-white/[0.09] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-[#c5cedf] min-w-0">
                  <ImageIcon className="w-4 h-4 text-[#68e6b0] shrink-0" />
                  <span>
                    <strong className="text-white">Pixel Art Library</strong> ·{' '}
                    <span className="text-[#68e6b0] font-mono tabular-nums">
                      {readyCountForChar}/{stats.totalSceneCount}
                    </span>{' '}
                    ready for {profile.name}
                    {r2HostedForChar > 0 && (
                      <>
                        {' '}
                        ·{' '}
                        <span className="text-[#9bb0d4] font-mono tabular-nums">
                          {r2HostedForChar} hosted on R2
                        </span>
                      </>
                    )}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="toggle-r2-setup-btn"
                    aria-expanded={showR2Setup}
                    onClick={() => setShowR2Setup((v) => !v)}
                    className={`squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border whitespace-nowrap cursor-pointer ${
                      showR2Setup
                        ? 'bg-[#7e9bc8]/20 border-[#7e9bc8]/50 text-[#d4e5ff]'
                        : 'bg-white/[0.04] border-white/10 text-[#9aa5ba] hover:text-white'
                    }`}
                  >
                    <Cloud className="w-3.5 h-3.5" />
                    Optional R2 Tools
                  </button>
                </div>
              </div>

              {showR2Setup && (
                <div
                  data-testid="r2-setup-drawer"
                  className="rounded-[12px] bg-[#080a10] border border-white/[0.08] p-3.5 space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-white">
                      Optional Cloudflare R2 Migration &amp; Batch Sync
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        data-testid="r2-upload-local-btn"
                        disabled={r2SyncState.syncing}
                        onClick={() => void onUploadLocalToR2('all')}
                        className="squircle-btn inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-[#0e1017] bg-gradient-to-r from-[#68e6b0] to-[#34d399] hover:brightness-105 disabled:opacity-60 cursor-pointer"
                      >
                        <UploadCloud className="w-3.5 h-3.5" />
                        Upload Local Art to R2
                      </button>
                      <button
                        type="button"
                        data-testid="r2-sync-btn"
                        disabled={r2SyncState.syncing}
                        onClick={() => void onSyncR2()}
                        className="squircle-btn inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-[#0e1017] bg-gradient-to-r from-[#f5d076] to-[#e5b64c] hover:brightness-105 disabled:opacity-60 cursor-pointer"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${r2SyncState.syncing ? 'animate-spin' : ''}`}
                        />
                        Sync R2
                      </button>
                      <button
                        type="button"
                        data-testid="download-r2-prompts-btn"
                        onClick={() => handleDownloadPrompts(selectedChar)}
                        className="squircle-btn inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#e2e8f0] bg-white/[0.05] hover:bg-white/[0.10] border border-white/12 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-[#68e6b0]" />
                        Prompts (.json)
                      </button>
                      <button
                        type="button"
                        data-testid="download-r2-script-btn"
                        onClick={handleDownloadScript}
                        className="squircle-btn inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#e2e8f0] bg-white/[0.05] hover:bg-white/[0.10] border border-white/12 cursor-pointer"
                      >
                        <FileCode2 className="w-3.5 h-3.5 text-[#9bb0d4]" />
                        Sync Script (.mjs)
                      </button>
                    </div>
                  </div>
                  {r2SyncState.message && (
                    <div
                      data-testid="r2-sync-status"
                      className={`text-xs px-3 py-2 rounded-[10px] border ${
                        r2SyncState.isError
                          ? 'bg-[#f5d076]/10 border-[#f5d076]/30 text-[#fef3c7]'
                          : 'bg-[#2ec486]/12 border-[#2ec486]/35 text-[#9bf0c9]'
                      }`}
                    >
                      {r2SyncState.message}
                    </div>
                  )}
                  <p className="text-[11px] text-[#8994a9] leading-relaxed">
                    Cloudflare R2 auto-syncs on startup via{' '}
                    <code className="font-mono text-[#68e6b0]">/api/r2/manifest</code>. Click{' '}
                    <strong className="text-white">Upload Local Art to R2</strong> anytime to host
                    all bundled scenes at{' '}
                    <code className="font-mono text-[#f5d076]">
                      {r2BaseUrl}/scenes/{selectedChar}/*.webp
                    </code>
                    .
                  </p>
                </div>
              )}

              {/* Status Filter Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ['all', `All (${stats.totalSceneCount})`],
                      ['generated', `Local Art Ready (${readyCountForChar})`],
                      ['queued-r2', `Planned Queue (${remainingQueueForChar})`],
                    ] as const
                  ).map(([statusKey, label]) => (
                    <button
                      key={statusKey}
                      type="button"
                      onClick={() => setSceneStatusFilter(statusKey)}
                      className={`px-2.5 py-1 text-xs rounded-[8px] border transition-colors cursor-pointer ${
                        sceneStatusFilter === statusKey
                          ? 'bg-[#f5d076]/20 border-[#f5d076]/45 text-[#fef3c7] font-medium'
                          : 'bg-transparent border-white/[0.08] text-[#8994a9] hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Scene Pillar Filter */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setScenePillarFilter('all')}
                    className={`px-2.5 py-1 text-xs rounded-[8px] border cursor-pointer ${
                      scenePillarFilter === 'all'
                        ? 'bg-white/12 border-white/25 text-white font-medium'
                        : 'bg-transparent border-white/[0.07] text-[#8994a9] hover:text-white'
                    }`}
                  >
                    All Pillars
                  </button>
                  {profile.pillars.map((pillar) => {
                    const pCount = charScenes.filter((s) => s.pillar === pillar.id).length;
                    return (
                      <button
                        key={pillar.id}
                        type="button"
                        onClick={() => setScenePillarFilter(pillar.id)}
                        className={`px-2.5 py-1 text-xs rounded-[8px] border cursor-pointer ${
                          scenePillarFilter === pillar.id
                            ? 'bg-[#f5d076]/20 border-[#f5d076]/45 text-[#fef3c7] font-medium'
                            : 'bg-transparent border-white/[0.07] text-[#8994a9] hover:text-white'
                        }`}
                      >
                        {pillar.label} ({pCount})
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredScenes.map((scene) => {
                const isLocalReady = scene.status === 'generated' && Boolean(scene.localSceneKey);
                const isLiveOnR2 = !isLocalReady && r2LiveKeys.has(scene.r2ObjectKey);
                const r2Url = buildR2SceneUrl(scene.r2ObjectKey, r2BaseUrl);
                const isReady = isLocalReady || (isLiveOnR2 && !r2ThumbError[scene.r2ObjectKey]);
                return (
                  <div
                    key={scene.id}
                    className={`rounded-[14px] overflow-hidden border ${
                      isLiveOnR2
                        ? 'bg-[#121724] border-[#f5d076]/45'
                        : isLocalReady
                          ? 'bg-[#121724] border-[#2ec486]/40'
                          : 'bg-[#0e121b] border-white/[0.07]'
                    }`}
                  >
                    {isLocalReady && scene.localSceneKey && (
                      <div className="aspect-video w-full overflow-hidden bg-[#0a0d14]">
                        <img
                          src={sceneImageMap[scene.localSceneKey]}
                          alt={`${profile.name} scene #${scene.index}: ${scene.title}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    {isLiveOnR2 && !r2ThumbError[scene.r2ObjectKey] && (
                      <div className="aspect-video w-full overflow-hidden bg-[#0a0d14]">
                        <img
                          src={r2Url}
                          alt={`${profile.name} R2 scene #${scene.index}: ${scene.title}`}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setR2ThumbError((prev) => ({ ...prev, [scene.r2ObjectKey]: true }))
                          }
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="p-3.5 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[11px] text-[#f5d076]">
                              #{String(scene.index).padStart(2, '0')}
                            </span>
                            <span className="text-xs font-semibold text-white leading-snug">
                              {scene.title}
                            </span>
                          </div>
                        </div>
                        <span
                          className={`text-[10px] font-medium px-2 py-0.5 rounded-[7px] shrink-0 ${
                            isLiveOnR2
                              ? 'bg-[#f5d076]/18 text-[#fef3c7] border border-[#f5d076]/40'
                              : isLocalReady
                                ? 'bg-[#2ec486]/18 text-[#9bf0c9] border border-[#2ec486]/35'
                                : 'bg-white/[0.05] text-[#9aa5ba] border border-white/10'
                          }`}
                        >
                          {isLiveOnR2 ? 'Live on R2' : isLocalReady ? 'Art Ready' : 'R2 Queue'}
                        </span>
                      </div>

                      <div className="text-[11px] text-[#9aa5ba] space-y-0.5">
                        <div>
                          <span className="text-[#7c869b]">Outfit: </span>
                          {scene.outfitRule}
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span>
                            <span className="text-[#7c869b]">Pillar: </span>
                            {pillarLookup[scene.pillar] || scene.pillar}
                          </span>
                          <span className="capitalize text-[#9bb0d4]">{scene.lighting}</span>
                        </div>
                        <div className="font-mono text-[10px] text-[#6d7688] truncate">
                          {scene.r2ObjectKey}
                        </div>
                      </div>

                      {isLocalReady && scene.localSceneKey ? (
                        <button
                          type="button"
                          onClick={() =>
                            onPreviewGeneratedScene(scene.localSceneKey!, scene.characterId)
                          }
                          className="w-full py-1.5 px-2.5 text-xs font-medium text-[#fef3c7] bg-[#f5d076]/15 hover:bg-[#f5d076]/25 border border-[#f5d076]/35 rounded-[9px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <span>Play Scene in Mode 2.0</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      ) : isReady ? (
                        <button
                          type="button"
                          onClick={() => onPreviewR2Scene(scene)}
                          className="w-full py-1.5 px-2.5 text-xs font-medium text-[#fef3c7] bg-[#f5d076]/15 hover:bg-[#f5d076]/25 border border-[#f5d076]/35 rounded-[9px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <span>Preview Live R2 Scene</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleCopyPrompt(scene)}
                          className="w-full py-1.5 px-2.5 text-[11px] font-medium text-[#b4bfd2] hover:text-white bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.08] rounded-[9px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          {copiedSceneId === scene.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#68e6b0]" />
                              <span className="text-[#68e6b0]">Prompt Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy Locked Art Prompt</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
