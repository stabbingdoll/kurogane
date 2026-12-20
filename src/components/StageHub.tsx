import React, { useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Compass,
  Download,
  Flame,
  Layers,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
  Upload,
  Zap,
} from 'lucide-react';
import { ALL_STARTER_WORDS } from '../data/characterWorlds/characterWorlds';
import { ALL_KANJI, KANJI_BY_STAGE, STAGE_METADATA } from '../data/kanjiCatalog';
import { LEXICON_TOTAL_COUNT } from '../data/lexiconIndex';
import { ALL_AURA_TYPES, evaluateKanjiAuras } from '../engine/auras';
import { getMasteryRank } from '../engine/masteryXp';
import { getEligibleMode25Memories } from '../engine/mode2SmartEngine';
import { getStrugglingKanji } from '../engine/scheduler';
import {
  isKanjiAcquainted,
  isKanjiMode3Eligible,
  SPECIALIZED_UNLOCK_THRESHOLD,
} from '../engine/scoring';
import { GameMode, PlayerSaveData, StageNumber } from '../types/kanji';
import { HeroineCircleAvatar } from './HeroineAvatarBadge';
import { Mode2WorkspaceTab } from './Mode2Workspace';

interface StageHubProps {
  save: PlayerSaveData;
  selectedStage: StageNumber;
  onSelectStage: (stage: StageNumber) => void;
  onStartMode: (stage: StageNumber, mode: GameMode, roundCount: number) => void;
  onOpenMode2Workspace: (initialTab: Mode2WorkspaceTab) => void;
  onStartSpecialized: () => void;
  onOpenCodex: () => void;
  onOpenAuraShowcase: () => void;
  onExportSave: () => void;
  onImportSave: (jsonText: string) => boolean;
  onResetProgress: () => void;
}

const ROUNDS_STORAGE_KEY = 'kurogane_stage_rounds_v1';

function loadSavedStageRounds(): Partial<Record<StageNumber, number>> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const raw = window.localStorage.getItem(ROUNDS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const allowed = new Set([5, 10, 12, 15, 20]);
    const clean: Partial<Record<StageNumber, number>> = {};
    for (const st of [1, 2, 3, 4, 5] as StageNumber[]) {
      const val = Number((parsed as Record<string, unknown>)[String(st)]);
      if (allowed.has(val)) clean[st] = val;
    }
    return clean;
  } catch {
    return {};
  }
}

export function StageHub({
  save,
  selectedStage,
  onSelectStage,
  onStartMode,
  onOpenMode2Workspace,
  onStartSpecialized,
  onOpenCodex,
  onOpenAuraShowcase,
  onExportSave,
  onImportSave,
  onResetProgress,
}: StageHubProps) {
  const stageMeta = STAGE_METADATA[selectedStage];
  const [customRounds, setCustomRounds] = useState<Partial<Record<StageNumber, number>>>(() =>
    loadSavedStageRounds()
  );
  const [confirmReset, setConfirmReset] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSelectRounds = (stage: StageNumber, count: number) => {
    setCustomRounds((prev) => {
      const next = { ...prev, [stage]: count };
      try {
        window.localStorage.setItem(ROUNDS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore private-mode storage errors
      }
      return next;
    });
  };

  const activeRoundCount = customRounds[selectedStage] ?? stageMeta.defaultRounds;

  const strugglingKanji = useMemo(
    () => getStrugglingKanji(ALL_KANJI, save.progress),
    [save.progress]
  );
  const specializedUnlocked = strugglingKanji.length >= SPECIALIZED_UNLOCK_THRESHOLD;

  const rankInfo = useMemo(() => getMasteryRank(save.totalXp), [save.totalXp]);

  const globalStats = useMemo(() => {
    let seen = 0;
    let acquainted = 0;
    let evolved = 0;
    let mastered = 0;
    const unlockedAuraTypes = new Set<string>();
    for (const k of ALL_KANJI) {
      const p = save.progress[k.char];
      if (!p) continue;
      if (p.seenCount > 0) seen++;
      if (isKanjiAcquainted(p)) acquainted++;
      const auraProf = evaluateKanjiAuras(p);
      if (auraProf.isEvolved) {
        evolved++;
        for (const a of auraProf.auras) unlockedAuraTypes.add(a.type);
      }
      if (p.mastered) mastered++;
    }
    return { seen, acquainted, evolved, mastered, unlockedAuraTypes: unlockedAuraTypes.size };
  }, [save.progress]);

  const stageStats = useMemo(() => {
    const map = {} as Record<
      StageNumber,
      {
        total: number;
        seen: number;
        acquainted: number;
        mode3Ready: number;
        unsealedEligible: number;
        mastered: number;
      }
    >;
    ([1, 2, 3, 4, 5] as StageNumber[]).forEach((st) => {
      const list = KANJI_BY_STAGE[st];
      let seen = 0;
      let acquainted = 0;
      let mode3Ready = 0;
      let unsealedEligible = 0;
      let mastered = 0;
      for (const k of list) {
        const p = save.progress[k.char];
        if (!p) continue;
        if (p.seenCount > 0) seen++;
        if (isKanjiAcquainted(p)) acquainted++;
        if (isKanjiMode3Eligible(p)) {
          mode3Ready++;
          if (!p.mastered) unsealedEligible++;
        }
        if (p.mastered) mastered++;
      }
      map[st] = { total: list.length, seen, acquainted, mode3Ready, unsealedEligible, mastered };
    });
    return map;
  }, [save.progress]);

  const activeStats = stageStats[selectedStage];
  const mode3Unlocked = activeStats.mode3Ready >= 1;
  const allEligibleSealed = activeStats.unsealedEligible === 0 && activeStats.mastered > 0;
  const mode2SolvedWordCount = useMemo(
    () => Object.values(save.mode2WordMemory ?? {}).filter((m) => m.correctCount > 0).length,
    [save.mode2WordMemory]
  );
  const earnedMode25Count = useMemo(() => getEligibleMode25Memories(save).length, [save]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportSave(String(reader.result ?? ''));
      setImportNotice(ok ? 'Save file imported.' : 'Invalid save file format.');
      window.setTimeout(() => setImportNotice(null), 3500);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const roundOptions = [5, 10, 12, 15, 20];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 animate-fade-up">
      {/* Compact Brand Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-white/[0.08]">
        <div className="flex items-center gap-3.5">
          <svg
            width="40"
            height="40"
            viewBox="0 0 42 42"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect
              x="1"
              y="1"
              width="40"
              height="40"
              rx="12"
              fill="url(#kuroganeEmblem)"
              stroke="rgba(255,255,255,0.14)"
            />
            <text
              x="21"
              y="28"
              textAnchor="middle"
              fill="#f3f6fc"
              fontSize="21"
              fontFamily="Shippori Mincho, Noto Sans JP, serif"
              fontWeight="600"
            >
              鉄
            </text>
            <defs>
              <linearGradient id="kuroganeEmblem" x1="0" y1="0" x2="42" y2="42">
                <stop offset="0%" stopColor="#262c3a" />
                <stop offset="100%" stopColor="#13161f" />
              </linearGradient>
            </defs>
          </svg>
          <div>
            <h1 className="font-[var(--font-display)] text-2xl font-semibold tracking-tight text-white">
              Kurogane Kanji
            </h1>
            <p className="text-xs sm:text-sm text-[#8f99ad]">
              {ALL_KANJI.length.toLocaleString()} Kanji · {LEXICON_TOTAL_COUNT.toLocaleString()}-Word Manuscript Lexicon · Offline Local Progress
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="open-aura-showcase-btn"
            onClick={onOpenAuraShowcase}
            className="squircle-btn inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#f5ecff] bg-gradient-to-r from-[#a855f7]/18 to-[#38bdf8]/16 hover:from-[#a855f7]/28 hover:to-[#38bdf8]/24 border border-[#c084fc]/35 whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#c084fc]" />
            <span>Auras</span>
            <span className="font-mono text-xs text-[#d8b4fe] tabular-nums">
              {globalStats.unlockedAuraTypes}/{ALL_AURA_TYPES.length}
            </span>
          </button>

          <button
            type="button"
            data-testid="open-codex-btn"
            onClick={onOpenCodex}
            className="squircle-btn inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#e6ecf6] bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 whitespace-nowrap cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-[#f5d076]" />
            Codex &amp; {LEXICON_TOTAL_COUNT.toLocaleString()} Lexicon
          </button>
        </div>
      </div>

      {/* Mastery Rank & Long-Term Progress Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 my-5">
        {/* Mastery Rank Progress Card */}
        <div
          data-testid="mastery-rank-card"
          className="lg:col-span-5 squircle-card px-4 py-3.5 flex flex-col justify-between gap-2.5"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] uppercase tracking-[0.12em] text-[#98a3b8]">
                Mastery Rank {rankInfo.rankIndex + 1} / 12
              </div>
              <div className="flex items-baseline gap-2 mt-0.5 flex-wrap">
                <span
                  className="font-[var(--font-display)] text-lg sm:text-xl font-semibold text-white"
                  style={{ color: rankInfo.accentHex }}
                >
                  {rankInfo.title}
                </span>
                <span className="font-[var(--font-jp)] text-xs text-[#9aa5ba]" lang="ja">
                  {rankInfo.japaneseTitle}
                </span>
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="font-mono tabular-nums text-sm font-semibold text-[#f5d076]">
                {rankInfo.currentXp.toLocaleString()} XP
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[#8d98ad]">
                {save.dailyStreak > 0 ? `${save.dailyStreak}d streak` : 'Day 1'}
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <div className="h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.max(rankInfo.progressPct, rankInfo.currentXp > 0 ? 4 : 0)}%`,
                  background: `linear-gradient(90deg, ${rankInfo.accentHex}, #f5d076)`,
                }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#8994a9]">
              <span>{rankInfo.progressPct}% to next rank</span>
              <span>Next: {rankInfo.nextRankXp.toLocaleString()} XP</span>
            </div>
          </div>
        </div>

        {/* 3 Companion Mastery Counters */}
        <div className="lg:col-span-7 grid grid-cols-3 gap-3">
          <div className="squircle-card px-3.5 sm:px-4 py-3.5 flex flex-col justify-between">
            <div className="text-xs text-[#8994a9]">Kanji Seen / Acq</div>
            <div className="font-mono tabular-nums text-lg sm:text-2xl font-semibold text-white mt-1">
              {globalStats.seen}
              <span className="text-xs font-normal text-[#68e6b0] ml-1.5">
                ({globalStats.acquainted} acq)
              </span>
            </div>
            <div className="text-[11px] text-[#788296] mt-0.5 font-mono tabular-nums">
              of {ALL_KANJI.length.toLocaleString()} Kanji
            </div>
          </div>

          <div className="squircle-card px-3.5 sm:px-4 py-3.5 flex flex-col justify-between">
            <div className="text-xs text-[#8994a9]">Lexicon &amp; Auras</div>
            <div className="font-mono tabular-nums text-lg sm:text-2xl font-semibold text-[#9ad8ff] mt-1">
              {save.discoveredWordIds.length}
              <span className="text-xs font-normal text-[#788296]">
                {' '}
                / {LEXICON_TOTAL_COUNT.toLocaleString()}
              </span>
            </div>
            <div className="text-[11px] text-[#8d98ad] mt-0.5 font-mono tabular-nums">
              {globalStats.evolved} living glyph auras
            </div>
          </div>

          <div className="squircle-card px-3.5 sm:px-4 py-3.5 flex flex-col justify-between">
            <div className="text-xs text-[#8994a9]">Kiwami Seals 「極」</div>
            <div className="font-mono tabular-nums text-lg sm:text-2xl font-semibold text-[#f3cf7c] mt-1">
              {globalStats.mastered}
            </div>
            <div className="text-[11px] text-[#788296] mt-0.5 font-mono tabular-nums">
              {save.totalSessionsCompleted} sessions logged
            </div>
          </div>
        </div>
      </div>

      {/* DYNAMIC SPECIALIZED LESSON BANNER (Appears automatically when 5+ Kanji are repeatedly missed) */}
      {specializedUnlocked && (
        <div
          data-testid="specialized-lesson-banner"
          className="mb-5 squircle-panel p-4 sm:p-5 border-[#eab308]/45 bg-gradient-to-r from-[#1d1914] via-[#181c26] to-[#121e1c] animate-pop"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-[#facc15] fill-current shrink-0" />
                <h2 className="font-[var(--font-display)] text-base sm:text-lg font-semibold text-[#fef08a]">
                  Specialized Lesson Ready · Visual Memory &amp; Timed Sprint
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-[#cfd8e8] leading-relaxed">
                Our smart tracker gathered{' '}
                <span className="font-mono font-semibold text-[#fde047]">
                  {strugglingKanji.length} repeatedly missed kanji
                </span>{' '}
                ({strugglingKanji.slice(0, 6).map((k) => k.char).join(' ')}
                {strugglingKanji.length > 6 ? '…' : ''}). Lock them in with animated visual scenes, then race a 10-kanji simple sentence sprint for bonus points!
              </p>
            </div>

            <button
              type="button"
              data-testid="start-specialized-btn"
              onClick={onStartSpecialized}
              className="squircle-btn px-5 py-3 text-sm font-semibold text-[#0c0e14] bg-gradient-to-r from-[#eab308] to-[#facc15] hover:brightness-105 shadow-lg shadow-[#eab308]/25 inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-4 h-4" />
              Start Specialized Lesson
            </button>
          </div>
        </div>
      )}

      {/* FULL-WIDTH 5-STAGE SELECTOR RAIL */}
      <section className="space-y-2.5 mb-5" aria-label="Difficulty stage selection">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-medium text-[#9aa5ba]">
            Difficulty Stage for Mode 1 &amp; Mode 3 ·{' '}
            <span className="text-white font-semibold">{stageMeta.title}</span>{' '}
            <span className="font-[var(--font-jp)] text-[#8d98ad]" lang="ja">
              {stageMeta.japaneseTitle}
            </span>
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[#8994a9]">
            {ALL_KANJI.length.toLocaleString()} Kanji across 5 freely selectable stages
          </div>
        </div>

        <div
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5"
          role="tablist"
          aria-label="Difficulty stages"
        >
          {([1, 2, 3, 4, 5] as StageNumber[]).map((st) => {
            const meta = STAGE_METADATA[st];
            const stats = stageStats[st];
            const isSelected = selectedStage === st;
            const pct = Math.round((stats.acquainted / stats.total) * 100);
            const shortTitle = meta.title.replace(/^Stage\s+[IVX]+\s*·\s*/i, '');
            const numeral = ['I', 'II', 'III', 'IV', 'V'][st - 1];

            return (
              <button
                key={st}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onSelectStage(st)}
                style={
                  isSelected
                    ? {
                        borderColor: `${meta.accentHex}99`,
                        boxShadow: `0 0 20px -6px ${meta.accentHex}55`,
                      }
                    : undefined
                }
                className={`squircle-card squircle-card-interactive p-3 text-left cursor-pointer transition-all ${
                  isSelected
                    ? 'bg-gradient-to-br from-[#23293a] to-[#151924]'
                    : 'opacity-80 hover:opacity-100 bg-[#121620]'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className="text-[10px] font-mono uppercase tracking-[0.12em] font-semibold"
                    style={{ color: meta.accentHex }}
                  >
                    Stage {numeral}
                  </span>
                  <span className="font-mono tabular-nums text-[10px] text-[#9aa5ba]">
                    {stats.total}字
                  </span>
                </div>

                <div className="font-[var(--font-display)] text-sm font-semibold text-white truncate mt-0.5">
                  {shortTitle}
                </div>

                <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-[#8994a9] mt-1.5">
                  <span>
                    {stats.acquainted}/{stats.total} acq
                  </span>
                  <span>{meta.mode1ChoiceCount} opt</span>
                </div>

                <div className="mt-1.5 h-1 w-full rounded-full bg-white/[0.07] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(pct, stats.seen > 0 ? 5 : 0)}%`,
                      backgroundColor: meta.accentHex,
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* FULL-WIDTH 2×2 TRAINING MODE ARENA GRID */}
      <section
        data-testid="stagehub-mode-grid"
        aria-label="Training modes"
        className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 items-stretch"
      >
        {/* MODE 1: MEANING CHALLENGE */}
        <div className="squircle-panel p-5 sm:p-6 border border-[#e05246]/35 bg-gradient-to-br from-[#1f151b] via-[#151924] to-[#111520] flex flex-col justify-between gap-4 shadow-xl shadow-black/25">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold uppercase tracking-wider bg-[#e05246]/18 text-[#ff8e84] border border-[#e05246]/35">
                  <Flame className="w-3.5 h-3.5" />
                  Mode 1
                </span>
                <span className="text-[11px] font-mono text-[#a7b2c6] px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/[0.08]">
                  {stageMeta.title}
                </span>
              </div>

              {/* Compact Mode 1 Round Selector */}
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-[#8994a9]">Rounds</span>
                <div className="flex items-center gap-0.5 p-0.5 rounded-[10px] bg-[#0c0f16] border border-white/[0.08]">
                  {roundOptions.map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={activeRoundCount === n}
                      onClick={() => handleSelectRounds(selectedStage, n)}
                      className={`px-2 py-0.5 text-[11px] font-mono tabular-nums rounded-[7px] transition-colors cursor-pointer ${
                        activeRoundCount === n
                          ? 'bg-[#e05246]/25 text-white font-semibold'
                          : 'text-[#8994a9] hover:text-white'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-baseline gap-2.5 flex-wrap">
                <h2 className="font-[var(--font-display)] text-xl sm:text-2xl font-semibold text-white">
                  Meaning Challenge
                </h2>
                <span className="font-[var(--font-jp)] text-xs text-[#d68c85]" lang="ja">
                  意味鍛錬
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#aeb8cc] leading-relaxed mt-1.5">
                {stageMeta.mode1ChoiceCount} scaled choices mixing rotating nuances &amp; Select-All multi-meaning rounds, plus the{' '}
                <span className="text-[#f5d076] font-medium">Golden Active Recall Forge</span> on zero-hint first guesses.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums text-[#9aa5ba]">
              <span className="px-2.5 py-1 rounded-[10px] bg-white/[0.04] border border-white/[0.07]">
                {activeStats.seen}/{activeStats.total} seen
              </span>
              <span className="px-2.5 py-1 rounded-[10px] bg-white/[0.04] border border-white/[0.07]">
                {activeStats.acquainted} acquainted
              </span>
              <span className="px-2.5 py-1 rounded-[10px] bg-white/[0.04] border border-white/[0.07]">
                {stageMeta.mode1ChoiceCount} choices
              </span>
            </div>
          </div>

          <button
            type="button"
            data-start="true"
            onClick={() => onStartMode(selectedStage, 'mode1', activeRoundCount)}
            className="squircle-btn w-full px-5 py-3 text-sm font-semibold text-white bg-gradient-to-r from-[#d4473c] to-[#e05b46] hover:brightness-110 shadow-lg shadow-[#e05246]/25 inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            Start Mode 1 · {activeRoundCount} Rounds
          </button>
        </div>

        {/* MODE 2.0: LIVING CONTEXT (BISHOUJO VN SESSIONS) */}
        <div className="squircle-panel p-5 sm:p-6 border border-[#38bdf8]/40 bg-gradient-to-br from-[#101e33] via-[#151a2a] to-[#1c1528] flex flex-col justify-between gap-4 shadow-xl shadow-[#38bdf8]/10">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold uppercase tracking-wider bg-[#38bdf8]/18 text-[#7dd3fc] border border-[#38bdf8]/40">
                  <Layers className="w-3.5 h-3.5" />
                  Mode 2.0
                </span>
                <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#f5d076]/14 text-[#f5d076] border border-[#f5d076]/30">
                  S–F Graded
                </span>
              </div>

              <div className="flex items-center gap-1.5" aria-label="Bishoujo cast: Kuroha, Hina, and Shiori">
                <span className="inline-flex items-center -space-x-1.5">
                  <HeroineCircleAvatar heroineId="kuroha" size="md" title="Kuroha (クロハ)" />
                  <HeroineCircleAvatar heroineId="hina" size="md" title="Hina (陽菜)" />
                  <HeroineCircleAvatar heroineId="shiori" size="md" title="Shiori (栞)" />
                </span>
              </div>
            </div>

            <div>
              <div className="flex items-baseline gap-2.5 flex-wrap">
                <h2 className="font-[var(--font-display)] text-xl sm:text-2xl font-semibold text-white">
                  Living Context
                </h2>
                <span className="font-[var(--font-jp)] text-xs text-[#7dd3fc]" lang="ja">
                  美少女ストーリー
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#b8c6de] leading-relaxed mt-1.5">
                Customizable Bishoujo story sessions with <span className="text-white font-medium">12 or 18 randomized kanji</span>, speed par bonuses, strict loss tracking, Type-Bar Promotion Trials, and Mode-2 Auras.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums text-[#9ec4e6]">
              <span className="px-2.5 py-1 rounded-[10px] bg-[#38bdf8]/10 border border-[#38bdf8]/20">
                {mode2SolvedWordCount} solved
              </span>
              <span className="px-2.5 py-1 rounded-[10px] bg-white/[0.04] border border-white/[0.08]">
                {ALL_STARTER_WORDS.length.toLocaleString()} Bishoujo words
              </span>
              <span className="px-2.5 py-1 rounded-[10px] bg-white/[0.04] border border-white/[0.08]">
                {globalStats.acquainted} Mode 1 synced
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <button
              type="button"
              data-testid="launch-mode2-play-btn"
              onClick={() => onOpenMode2Workspace('play')}
              className="squircle-btn flex-1 py-3 px-4 text-sm font-semibold bg-gradient-to-r from-[#0ea5e9] to-[#38bdf8] text-[#08101c] hover:brightness-110 shadow-lg shadow-[#38bdf8]/25 inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              Play Mode 2.0
            </button>
            <button
              type="button"
              data-testid="launch-mode2-worlds-btn"
              onClick={() => onOpenMode2Workspace('worlds')}
              className="squircle-btn inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-semibold bg-white/[0.06] hover:bg-white/[0.12] border border-[#f5d076]/30 text-[#f5e7be] whitespace-nowrap cursor-pointer"
            >
              <Compass className="w-4 h-4 text-[#f5d076]" />
              Bishoujo Worlds
            </button>
          </div>
        </div>

        {/* MODE 2.5: REVERSE MATCH (RESONANCE SESSIONS) */}
        <div className="squircle-panel p-5 sm:p-6 border border-[#22d3ee]/40 bg-gradient-to-br from-[#0e222a] via-[#131a26] to-[#171628] flex flex-col justify-between gap-4 shadow-xl shadow-[#22d3ee]/10">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold uppercase tracking-wider bg-[#22d3ee]/18 text-[#67e8f9] border border-[#22d3ee]/40">
                  <Sparkles className="w-3.5 h-3.5" />
                  Mode 2.5
                </span>
                <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#f5d076]/14 text-[#f5d076] border border-[#f5d076]/30">
                  S–F Graded
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="inline-flex items-center -space-x-1.5">
                  <HeroineCircleAvatar heroineId="kuroha" size="sm" title="Kuroha (クロハ)" />
                  <HeroineCircleAvatar heroineId="hina" size="sm" title="Hina (陽菜)" />
                  <HeroineCircleAvatar heroineId="shiori" size="sm" title="Shiori (栞)" />
                </span>
                <span
                  className={`text-[11px] font-mono tabular-nums px-2.5 py-0.5 rounded-full border ${
                    earnedMode25Count > 0
                      ? 'bg-[#22d3ee]/14 text-[#67e8f9] border-[#22d3ee]/35'
                      : 'bg-white/[0.05] text-[#9aa5ba] border-white/[0.08]'
                  }`}
                >
                  {earnedMode25Count > 0 ? `${earnedMode25Count} Ready` : '0 Earned'}
                </span>
              </div>
            </div>

            <div>
              <div className="flex items-baseline gap-2.5 flex-wrap">
                <h2 className="font-[var(--font-display)] text-xl sm:text-2xl font-semibold text-white">
                  Reverse Match
                </h2>
                <span className="font-[var(--font-jp)] text-xs text-[#67e8f9]" lang="ja">
                  逆引き共鳴
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#b5cfda] leading-relaxed mt-1.5">
                Match a standalone kanji back to your earned Bishoujo sentences across <span className="text-white font-medium">4 or 6 sentence grids</span> — with speed par, Bishoujo hints, loss rematches, and Resonance Echo.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums text-[#8ad8e4]">
              {earnedMode25Count > 0 ? (
                <>
                  <span className="px-2.5 py-1 rounded-[10px] bg-[#22d3ee]/10 border border-[#22d3ee]/20">
                    {earnedMode25Count} earned sentence{earnedMode25Count === 1 ? '' : 's'} ready
                  </span>
                  <span className="px-2.5 py-1 rounded-[10px] bg-white/[0.04] border border-white/[0.08]">
                    4 / 6 sentence decks
                  </span>
                </>
              ) : (
                <span className="px-2.5 py-1 rounded-[10px] bg-white/[0.04] border border-white/[0.08] text-[#9aa5ba]">
                  Win a Mode 2.0 sentence to start earning reverse cards
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            data-testid="launch-mode25-btn"
            onClick={() => onOpenMode2Workspace('mode25')}
            className="squircle-btn w-full py-3 px-4 text-sm font-semibold bg-gradient-to-r from-[#0891b2] to-[#22d3ee] text-[#051318] hover:brightness-110 shadow-lg shadow-[#22d3ee]/25 inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Play Mode 2.5
          </button>
        </div>

        {/* MODE 3: KIWAMI MASTERY CRUCIBLE */}
        <div className="squircle-panel p-5 sm:p-6 border border-[#d9a441]/35 bg-gradient-to-br from-[#1f1a11] via-[#151822] to-[#111520] flex flex-col justify-between gap-4 shadow-xl shadow-black/25">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold uppercase tracking-wider bg-[#d9a441]/18 text-[#f5d076] border border-[#d9a441]/35">
                  <Award className="w-3.5 h-3.5" />
                  Mode 3
                </span>
                <span className="text-[11px] font-mono text-[#a7b2c6] px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/[0.08]">
                  {stageMeta.title}
                </span>
              </div>

              <span
                className={`inline-flex items-center gap-1 text-[11px] font-mono px-2.5 py-0.5 rounded-full border ${
                  mode3Unlocked
                    ? 'bg-[#d9a441]/15 text-[#f5d076] border-[#d9a441]/35'
                    : 'bg-white/[0.05] text-[#8d98ad] border-white/[0.08]'
                }`}
              >
                {!mode3Unlocked && <Lock className="w-3 h-3" />}
                {mode3Unlocked ? 'Crucible Ready' : 'Locked'}
              </span>
            </div>

            <div>
              <div className="flex items-baseline gap-2.5 flex-wrap">
                <h2 className="font-[var(--font-display)] text-xl sm:text-2xl font-semibold text-[#f3cf7c]">
                  Kiwami Mastery Trial 「極」
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-[#aeb8cc] leading-relaxed mt-1.5">
                3-phase crucible testing multi-pronunciation Reading Shifts, Stroke Craft accuracy, and Zero-Aid Synthesis. Triggers after ≥85% in Mode 1 &amp; ≥80% across Mode 2 sentences.
              </p>
            </div>

            <div
              data-testid="mode3-eligibility-summary"
              className="text-[11px] text-[#cbb686] font-mono tabular-nums px-2.5 py-1.5 rounded-[10px] bg-white/[0.04] border border-white/[0.07]"
            >
              {allEligibleSealed
                ? `All eligible kanji sealed · ${activeStats.mastered} mastered`
                : mode3Unlocked
                  ? `${activeStats.unsealedEligible} unsealed eligible · ${activeStats.mastered} mastered`
                  : 'Reach ≥85% avg (3× right) in Mode 1 & ≥80% across 2 sentences in Mode 2'}
            </div>
          </div>

          <button
            type="button"
            data-testid="enter-mode3-btn"
            disabled={!mode3Unlocked}
            onClick={() =>
              onStartMode(
                selectedStage,
                'mode3',
                Math.min(5, allEligibleSealed ? activeStats.mode3Ready : activeStats.unsealedEligible)
              )
            }
            className="squircle-btn w-full px-5 py-3 text-sm font-semibold bg-gradient-to-r from-[#c49234] to-[#e0b254] text-[#0c0e14] hover:brightness-105 disabled:opacity-35 disabled:text-[#c7d0e0] disabled:from-[#232836] disabled:to-[#232836] whitespace-nowrap cursor-pointer disabled:cursor-default"
          >
            {!mode3Unlocked
              ? 'Locked — Earn Mode 1 & Mode 2 Mastery'
              : allEligibleSealed
                ? 'Replay Mastered Trial'
                : 'Enter Kiwami Trial 「極」'}
          </button>
        </div>
      </section>

      {/* Quiet Local Data Footer */}
      <footer className="mt-6 pt-4 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-4 text-xs text-[#7c869b]">
        <div>
          All progress saves automatically in your browser. Press Enter to start Mode 1 anytime.
          {!specializedUnlocked && strugglingKanji.length > 0 && (
            <span className="ml-2.5 text-[#d9a441] font-mono tabular-nums">
              · Focus tracker: {strugglingKanji.length}/{SPECIALIZED_UNLOCK_THRESHOLD} toward Specialized Lesson
            </span>
          )}
          {importNotice && <span className="ml-3 text-[#68e6b0]">{importNotice}</span>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportSave}
            className="squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] text-[#a7b2c6] hover:text-white whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export Save
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] text-[#a7b2c6] hover:text-white whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Import Save
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleFileChange}
            className="hidden"
            aria-label="Import local save JSON"
          />

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/[0.04] hover:bg-[#f06464]/15 border border-white/[0.07] text-[#a7b2c6] hover:text-[#f06464] whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Data
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5 bg-[#f06464]/12 border border-[#f06464]/35 px-2.5 py-1 rounded-[12px]">
              <span className="text-[#f09b9b]">Erase all local data?</span>
              <button
                type="button"
                onClick={() => {
                  onResetProgress();
                  setConfirmReset(false);
                }}
                className="px-2 py-0.5 rounded bg-[#f06464] text-white font-medium"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2 py-0.5 rounded bg-white/10 text-[#d5dce8]"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </footer>
    </div>
  );
}
