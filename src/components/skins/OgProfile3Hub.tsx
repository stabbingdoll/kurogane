import React, { useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Compass,
  Download,
  Flame,
  Layers,
  Lock,
  PenTool,
  Play,
  RotateCcw,
  Sparkles,
  Upload,
  Zap,
} from 'lucide-react';
import { ALL_STARTER_WORDS } from '../../data/characterWorlds/characterWorlds';
import { ALL_KANJI, KANJI_BY_STAGE, STAGE_METADATA, STAGE_ORDER } from '../../data/kanjiCatalog';
import { LEXICON_TOTAL_COUNT } from '../../data/lexiconIndex';
import { ALL_AURA_TYPES, evaluateKanjiAuras } from '../../engine/auras';
import { careerStatus } from '../../engine/masteryCareer';
import { getEligibleMode25Memories } from '../../engine/mode2SmartEngine';
import { getStrugglingKanji } from '../../engine/scheduler';
import {
  isKanjiAcquainted,
  isKanjiMode3Eligible,
  SPECIALIZED_UNLOCK_THRESHOLD,
} from '../../engine/scoring';
import { UiSkinId } from '../../engine/uiSkin';
import { GameMode, PlayerSaveData, StageNumber } from '../../types/kanji';
import { Mode2WorkspaceTab } from '../Mode2Workspace';
import { SkinSwitcherBar } from '../SkinSwitcherBar';

interface OgProfile3HubProps {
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
  activeSkin: UiSkinId;
  onSelectSkin: (skin: UiSkinId) => void;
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
    for (const st of STAGE_ORDER) {
      const val = Number((parsed as Record<string, unknown>)[String(st)]);
      if (allowed.has(val)) clean[st] = val;
    }
    return clean;
  } catch {
    return {};
  }
}

export function OgProfile3Hub({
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
  activeSkin,
  onSelectSkin,
}: OgProfile3HubProps) {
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

  const rankInfo = useMemo(() => careerStatus(save).rankInfo, [save]);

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
    STAGE_ORDER.forEach((st) => {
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
    <div data-testid="og-profile-3-hub" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 animate-fade-up">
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

          <SkinSwitcherBar activeSkin={activeSkin} onSelectSkin={onSelectSkin} />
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
              <span>Next level · {rankInfo.nextRankXp.toLocaleString()} XP</span>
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

      {/* Main Split Workspace: Stage Selector (Left) + Stage Mode Deck (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: 6 Balanced Jōyō Stages + ★ Frontier */}
        <div className="lg:col-span-5 flex flex-col gap-2" role="tablist" aria-label="Difficulty stages">
          <div className="text-xs text-[#8f99ad]">
            Stages · {ALL_KANJI.length.toLocaleString()} Kanji (6 Jōyō + ★ Frontier)
          </div>

          {STAGE_ORDER.map((st) => {
            const meta = STAGE_METADATA[st];
            const stats = stageStats[st];
            const isSelected = selectedStage === st;
            const pct = Math.round((stats.acquainted / stats.total) * 100);

            return (
              <button
                key={st}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onSelectStage(st)}
                className={`squircle-card squircle-card-interactive w-full p-3.5 text-left cursor-pointer ${
                  isSelected
                    ? 'border-[#e05246]/55 bg-gradient-to-br from-[#232837] to-[#161a24]'
                    : 'opacity-85 hover:opacity-100'
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="font-[var(--font-display)] text-[15px] font-semibold text-white">
                        {meta.title}
                      </span>
                      <span className="font-[var(--font-jp)] text-[11px] text-[#8d98ad]" lang="ja">
                        {meta.japaneseTitle}
                      </span>
                    </div>
                    <p className="text-[11.5px] text-[#9aa5ba] mt-0.5 leading-snug line-clamp-2">{meta.subtitle}</p>
                  </div>

                  <span className="font-mono tabular-nums text-[11px] text-[#cfd6e3] shrink-0 pt-0.5">
                    {stats.total} kanji
                  </span>
                </div>

                <div className="mt-2 pt-1.5 border-t border-white/[0.06] flex items-center justify-between gap-2 text-[10.5px] text-[#8994a9]">
                  <span className="truncate">{meta.strokeProfile}</span>
                  <span className="font-mono tabular-nums text-[#cfd6e3] shrink-0">
                    {stats.acquainted}/{stats.total} acq · {meta.mode1ChoiceCount} opt
                  </span>
                </div>

                <div className="mt-1.5 h-1 w-full rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(pct, stats.seen > 0 ? 4 : 0)}%`,
                      backgroundColor: meta.accentHex,
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {/* Right: Sticky Organized Stage Training Deck */}
        <div className="lg:col-span-7 lg:sticky lg:top-5 squircle-panel p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-white/[0.08]">
            <div>
              <div className="text-xs text-[#9aa5ba]">
                {stageMeta.strokeProfile} · {activeStats.total} Kanji
              </div>
              <h2 className="font-[var(--font-display)] text-xl sm:text-2xl font-semibold text-white mt-0.5">
                {stageMeta.title}
              </h2>
            </div>

            {/* Round Length Selector */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#8994a9]">Rounds</span>
              <div className="flex items-center gap-1 p-1 rounded-[12px] bg-[#0e1118] border border-white/[0.08]">
                {roundOptions.map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={activeRoundCount === n}
                    onClick={() => handleSelectRounds(selectedStage, n)}
                    className={`px-2.5 py-1 text-xs font-mono tabular-nums rounded-[8px] transition-colors cursor-pointer ${
                      activeRoundCount === n
                        ? 'bg-white/14 text-white font-semibold'
                        : 'text-[#8994a9] hover:text-white'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* MODE 1: Primary Entry CTA */}
          <div className="rounded-[18px] bg-[#131722] border border-[#e05246]/30 p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Flame className="w-4 h-4 text-[#e05246] shrink-0" />
                  <h3 className="font-[var(--font-display)] text-base sm:text-lg font-semibold text-white whitespace-nowrap">
                    Mode 1 · Meaning Challenge
                  </h3>
                </div>
                <p className="text-xs sm:text-sm text-[#9aa5ba] leading-relaxed">
                  {stageMeta.mode1ChoiceCount} scaled choices mixing rotating nuances &amp; Select-All multi-meaning rounds, plus the{' '}
                  <span className="text-[#f5d076] font-medium">Golden Active Recall Forge</span> on zero-hint first guesses.
                </p>
                <div className="text-xs text-[#7c869b] pt-0.5 font-mono tabular-nums">
                  {activeStats.seen} / {activeStats.total} seen · {activeRoundCount} rounds · {stageMeta.mode1ChoiceCount} choices
                </div>
              </div>

              <button
                type="button"
                data-start="true"
                onClick={() => onStartMode(selectedStage, 'mode1', activeRoundCount)}
                className="squircle-btn px-5 py-3 text-sm font-semibold text-white bg-gradient-to-r from-[#d4473c] to-[#e05b46] hover:brightness-110 shadow-lg shadow-[#e05246]/25 inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4 fill-current" />
                Start Mode 1
              </button>
            </div>
          </div>

          {/* MODE 2.0 & MODE 2.5 */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
            <div className="rounded-[18px] bg-[#121620] border border-[#7dd3fc]/22 p-4 flex flex-col justify-between gap-3.5">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-[var(--font-display)] text-[15px] font-semibold text-white flex items-center gap-1.5 min-w-0">
                    <Layers className="w-4 h-4 text-[#7dd3fc] shrink-0" />
                    <span className="truncate">Mode 2.0 · Context</span>
                  </h3>
                  <button
                    type="button"
                    data-testid="launch-mode2-worlds-btn"
                    onClick={() => onOpenMode2Workspace('worlds')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.05] hover:bg-white/[0.11] border border-[#f5d076]/35 text-[10.5px] font-mono font-semibold text-[#f5d076] shrink-0 cursor-pointer"
                  >
                    <Compass className="w-3 h-3" />
                    <span>Worlds</span>
                  </button>
                </div>
                <p className="text-xs text-[#9aa5ba] leading-relaxed">
                  Bishoujo story sentences with adaptive difficulty, Type-Bar Promotion Trials, and Mode-2 Auras.
                </p>
                <div className="text-[11px] text-[#8fa4c6] font-mono tabular-nums">
                  {mode2SolvedWordCount} solved · {ALL_STARTER_WORDS.length.toLocaleString()} words
                </div>
              </div>

              <button
                type="button"
                data-testid="launch-mode2-play-btn"
                onClick={() => onOpenMode2Workspace('play')}
                className="squircle-btn w-full py-2.5 px-4 text-xs font-semibold bg-[#222c40] hover:bg-[#2b3852] border border-[#7dd3fc]/30 text-white whitespace-nowrap cursor-pointer"
              >
                Play Mode 2.0
              </button>
            </div>

            <div className="rounded-[18px] bg-[#121620] border border-[#22d3ee]/22 p-4 flex flex-col justify-between gap-3.5">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-[var(--font-display)] text-[15px] font-semibold text-white flex items-center gap-1.5 min-w-0">
                    <Sparkles className="w-4 h-4 text-[#22d3ee] shrink-0" />
                    <span className="truncate">Mode 2.5 · Reverse</span>
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-[#22d3ee]/12 border border-[#22d3ee]/30 text-[10px] font-mono text-[#7dd3fc] tabular-nums shrink-0">
                    {earnedMode25Count} ready
                  </span>
                </div>
                <p className="text-xs text-[#9aa5ba] leading-relaxed">
                  Match standalone kanji back to earned bishoujo sentences, summon hints, and awaken Resonance Echo.
                </p>
                <div className="text-[11px] text-[#7bc7d4] font-mono tabular-nums">
                  {earnedMode25Count > 0
                    ? `${earnedMode25Count} earned sentence${earnedMode25Count === 1 ? '' : 's'} queued`
                    : 'Solve a Mode 2.0 sentence to earn cards'}
                </div>
              </div>

              <button
                type="button"
                data-testid="launch-mode25-btn"
                onClick={() => onOpenMode2Workspace('mode25')}
                className="squircle-btn w-full py-2.5 px-4 text-xs font-semibold bg-[#182c32] hover:bg-[#203b44] border border-[#22d3ee]/30 text-[#d7f7fb] whitespace-nowrap cursor-pointer"
              >
                Play Mode 2.5
              </button>
            </div>
          </div>

          {/* MODE 3 & MODE 4 */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
            <div className="rounded-[18px] bg-[#131722] border border-[#d9a441]/30 p-4 flex flex-col justify-between gap-3.5">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-[var(--font-display)] text-[15px] font-semibold text-[#f3cf7c] flex items-center gap-1.5 min-w-0">
                    <Award className="w-4 h-4 text-[#d9a441] shrink-0" />
                    <span className="truncate">Mode 3 · Kiwami 「極」</span>
                  </h3>
                  {!mode3Unlocked && <Lock className="w-3.5 h-3.5 text-[#8d98ad] shrink-0" />}
                </div>
                <p className="text-xs text-[#9aa5ba] leading-relaxed">
                  3-phase crucible testing Reading Shifts, Blind Stroke Craft, and Zero-Aid Synthesis.
                </p>
                <div data-testid="mode3-eligibility-summary" className="text-[11px] text-[#9a8d6b] font-mono tabular-nums">
                  {allEligibleSealed
                    ? `All eligible sealed · ${activeStats.mastered} mastered`
                    : mode3Unlocked
                      ? `${activeStats.unsealedEligible} eligible · ${activeStats.mastered} mastered`
                      : 'Requires ≥85% Mode 1 & ≥80% Mode 2'}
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
                className="squircle-btn w-full py-2.5 px-4 text-xs font-semibold bg-gradient-to-r from-[#c49234] to-[#e0b254] text-[#0c0e14] hover:brightness-105 disabled:opacity-30 disabled:text-[#c7d0e0] disabled:from-[#232836] disabled:to-[#232836] whitespace-nowrap cursor-pointer disabled:cursor-default"
              >
                {!mode3Unlocked
                  ? 'Locked'
                  : allEligibleSealed
                    ? 'Replay Kiwami Trial'
                    : 'Enter Kiwami Trial'}
              </button>
            </div>

            <div className="rounded-[18px] bg-[#131722] border border-[#e63946]/35 p-4 flex flex-col justify-between gap-3.5">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-[var(--font-display)] text-[15px] font-semibold text-[#fecaca] flex items-center gap-1.5 min-w-0">
                    <PenTool className="w-4 h-4 text-[#e63946] shrink-0" />
                    <span className="truncate">Mode 4 · Fude Dojo</span>
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-[#e63946]/18 border border-[#e63946]/40 text-[10px] font-mono text-[#fda4af] shrink-0">
                    Sumi 墨流
                  </span>
                </div>
                <p className="text-xs text-[#9aa5ba] leading-relaxed">
                  Verified Japanese KanjiVG stroke-order grind, Guided → Blind recall ladder, and Endless mode.
                </p>
                <div className="text-[11px] text-[#e8a3aa] font-mono tabular-nums">
                  2,227 kanji vectors · Awakens Rank III Sumi Aura
                </div>
              </div>
              <button
                type="button"
                data-testid="enter-fude-dojo-btn"
                onClick={() => onStartMode(selectedStage, 'fude_dojo', 10)}
                style={{ background: 'linear-gradient(135deg, #e63946 0%, #f43f5e 100%)' }}
                className="rounded-[12px] w-full py-2.5 px-4 text-xs font-semibold text-white hover:brightness-110 whitespace-nowrap cursor-pointer"
              >
                Enter Fude Dojo 筆
              </button>
            </div>
          </div>
        </div>
      </div>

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
