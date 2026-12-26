import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Compass,
  Download,
  Flame,
  Layers,
  Lock,
  Palette,
  PenTool,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Upload,
  Zap,
} from 'lucide-react';
import { ALL_STARTER_WORDS } from '../data/characterWorlds/characterWorlds';
import { ALL_KANJI, KANJI_BY_STAGE, STAGE_METADATA, STAGE_ORDER } from '../data/kanjiCatalog';
import { LEXICON_TOTAL_COUNT } from '../data/lexiconIndex';
import { evaluateLiveKanjiAura2 } from '../engine/aura2Engine';
import { CONDENSED_ESSENCE_ORDER } from '../engine/auraEssencePrototype';
import { getLivingOverviewStats } from '../engine/livingBridge';
import { careerStatus } from '../engine/masteryCareer';
import { getEligibleMode25Memories } from '../engine/mode2SmartEngine';
import { getStrugglingKanji } from '../engine/scheduler';
import {
  isKanjiAcquainted,
  isKanjiMode3Eligible,
  SPECIALIZED_UNLOCK_THRESHOLD,
} from '../engine/scoring';
import { UI_SKIN_ORDER, UI_SKINS, UiSkinId } from '../engine/uiSkin';
import { GameMode, PlayerSaveData, StageNumber } from '../types/kanji';
import { HeroineCircleAvatar } from './HeroineAvatarBadge';
import { Mode2WorkspaceTab } from './Mode2Workspace';
import { SkinSwitcherBar } from './SkinSwitcherBar';
import { ShaderButton } from './ui/ShaderAnimation';

export interface ReflectStageHubProps {
  save: PlayerSaveData;
  selectedStage: StageNumber;
  onSelectStage: (stage: StageNumber) => void;
  onStartMode: (stage: StageNumber, mode: GameMode, roundCount: number) => void;
  onOpenMode2Workspace: (initialTab: Mode2WorkspaceTab) => void;
  onOpenFieldArchive?: () => void;
  onOpenLiving?: () => void;
  onStartSpecialized: () => void;
  onOpenCodex: (focusChar?: string | null, initialTab?: 'kanji' | 'lexicon', stageFilter?: StageNumber | 0) => void;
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

export function ReflectStageHub({
  save,
  selectedStage,
  onSelectStage,
  onStartMode,
  onOpenMode2Workspace,
  onOpenFieldArchive,
  onOpenLiving,
  onStartSpecialized,
  onOpenCodex,
  onOpenAuraShowcase,
  onExportSave,
  onImportSave,
  onResetProgress,
  activeSkin,
  onSelectSkin,
}: ReflectStageHubProps) {
  const stageMeta = STAGE_METADATA[selectedStage];
  const [customRounds, setCustomRounds] = useState<Partial<Record<StageNumber, number>>>(() =>
    loadSavedStageRounds()
  );
  const [confirmReset, setConfirmReset] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Support Cmd+K / Ctrl+K shortcut to open the Kanji Codex search modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenCodex();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onOpenCodex]);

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
  const roundOptions = [5, 10, 12, 15, 20];

  const strugglingKanji = useMemo(
    () => getStrugglingKanji(ALL_KANJI, save.progress),
    [save.progress]
  );
  const specializedUnlocked = strugglingKanji.length >= SPECIALIZED_UNLOCK_THRESHOLD;

  const rankInfo = useMemo(() => careerStatus(save).rankInfo, [save]);
  const earnedMode25Count = useMemo(() => getEligibleMode25Memories(save).length, [save]);
  const mode2SolvedWordCount = useMemo(
    () => Object.values(save.mode2WordMemory ?? {}).filter((m) => m.correctCount > 0).length,
    [save.mode2WordMemory]
  );
  const livingStats = useMemo(() => getLivingOverviewStats(save), [save]);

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
      const aura2 = evaluateLiveKanjiAura2(k.char, p);
      if (aura2.activeAuraCount > 0) {
        evolved++;
        for (const id of CONDENSED_ESSENCE_ORDER) {
          if (aura2.tiers[id] > 0) unlockedAuraTypes.add(id);
        }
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

  const launchMode3 = () => {
    if (!mode3Unlocked) return;
    onStartMode(
      selectedStage,
      'mode3',
      Math.min(5, allEligibleSealed ? activeStats.mode3Ready : activeStats.unsealedEligible)
    );
  };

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

  return (
    <div
      data-testid="reflect-stage-hub"
      className="relative min-h-screen text-[#f4f0ff] pb-24 selection:bg-[#9465ff]/35"
    >
      {/* Floating Reflect Glass Header */}
      <header className="sticky top-0 z-30 bg-[#030014]/60 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 rounded-[9px] bg-gradient-to-br from-[#9465ff]/55 via-[#4c1d95]/75 to-[#030014] border border-[#cfb8ff]/45 shadow-[inset_0_0_12px_rgba(207,184,255,0.45)] flex items-center justify-center">
              <span className="font-[var(--font-kanji)] text-base font-semibold text-white">鉄</span>
            </div>
            <span className="text-sm font-medium text-[#f4f0ff] tracking-tight">Kurogane Kanji</span>
          </div>

          {/* Center Floating Pill Nav (100% Live Launchers) */}
          <nav
            aria-label="Primary training modes"
            className="hidden lg:flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/[0.03] border border-white/[0.08]"
          >
            <button
              type="button"
              onClick={() => onStartMode(selectedStage, 'mode1', activeRoundCount)}
              className="px-3 py-1 rounded-full text-[13px] text-white/85 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              Kanji Forge
            </button>
            <button
              type="button"
              onClick={() => onOpenMode2Workspace('play')}
              className="px-3 py-1 rounded-full text-[13px] text-white/85 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              Story Context
            </button>
            <button
              type="button"
              onClick={() => onOpenMode2Workspace('mode25')}
              className="px-3 py-1 rounded-full text-[13px] text-white/85 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              Reverse Recall
            </button>
            <button
              type="button"
              onClick={() => onOpenMode2Workspace('worlds')}
              className="px-3 py-1 rounded-full text-[13px] text-white/85 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              Bishoujo Worlds
            </button>
            <button
              type="button"
              onClick={() => onStartMode(selectedStage, 'fude_dojo', 10)}
              className="px-3 py-1 rounded-full text-[13px] text-[#fecaca] hover:text-white hover:bg-[#e63946]/15 transition-colors cursor-pointer"
            >
              Fude Dojo 筆
            </button>
            <button
              type="button"
              disabled={!mode3Unlocked}
              onClick={launchMode3}
              className="px-3 py-1 rounded-full text-[13px] text-white/85 hover:text-white hover:bg-white/[0.06] disabled:opacity-40 disabled:cursor-default transition-colors cursor-pointer"
            >
              Kiwami Trial
            </button>
          </nav>

          {/* Right: Auras, Codex & Compact Skin Switcher */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="open-aura-showcase-btn"
              onClick={onOpenAuraShowcase}
              className="reflect-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#c084fc]" />
              <span className="hidden sm:inline">Auras</span>
              <span className="font-mono text-[11px] text-[#cfb8ff] tabular-nums">
                {globalStats.unlockedAuraTypes}/{CONDENSED_ESSENCE_ORDER.length}
              </span>
            </button>

            <button
              type="button"
              data-testid="open-codex-btn"
              onClick={() => onOpenCodex()}
              className="reflect-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#f5d076]" />
              <span className="hidden sm:inline">Codex</span>
            </button>

            {/* Live Skin Switcher Pill */}
            <SkinSwitcherBar activeSkin={activeSkin} onSelectSkin={onSelectSkin} variant="reflect" />
          </div>
        </div>
        <div className="reflect-hairline-x max-w-6xl mx-auto" />
      </header>

      {/* HERO SECTION */}
      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-9 sm:pt-12">
        <section className="relative z-20 text-center max-w-4xl mx-auto space-y-5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 reflect-badge">
            <Sparkles className="w-3.5 h-3.5 text-[#cfb8ff]" />
            <span className="text-xs font-medium reflect-badge-text">
              Rank {rankInfo.rankIndex + 1} · {rankInfo.title} ({rankInfo.japaneseTitle}) · {rankInfo.currentXp.toLocaleString()} XP
            </span>
          </div>

          <h1 className="font-[var(--font-display)] text-4xl sm:text-6xl lg:text-[68px] font-medium tracking-[-0.02em] leading-[1.08] reflect-title-gradient">
            Learn better with Kurogane
          </h1>

          <p className="text-sm sm:text-lg text-[#efedfd]/70 max-w-xl mx-auto leading-[1.55]">
            An adaptive Japanese kanji studio with living Bishoujo stories, reverse recall, and psychometric mastery tracking.
          </p>

          {/* Primary Quick-Launch Dual CTA Row */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <ShaderButton
              onClick={() => onStartMode(selectedStage, 'mode1', activeRoundCount)}
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Start Kanji Forge · {activeRoundCount}</span>
            </ShaderButton>
            <button
              type="button"
              onClick={() => onOpenMode2Workspace('play')}
              className="reflect-btn-secondary px-5 py-2.5 text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-[#ba9cff]" />
              <span>Play Story Context</span>
            </button>
            {onOpenFieldArchive && (
              <button
                type="button"
                data-testid="reflect-hero-field-archive-btn"
                onClick={onOpenFieldArchive}
                className="reflect-btn-secondary px-5 py-2.5 text-sm font-medium inline-flex items-center gap-2 cursor-pointer border-[#f59e0b]/40 text-[#fef3c7] hover:bg-[#f59e0b]/16"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#f59e0b]" />
                <span>Field Archive 採</span>
              </button>
            )}
            {onOpenLiving && (
              <button
                type="button"
                data-testid="reflect-hero-living-btn"
                onClick={onOpenLiving}
                className="reflect-btn-secondary px-5 py-2.5 text-sm font-medium inline-flex items-center gap-2 cursor-pointer border-[#34d399]/40 text-[#d1fae5] hover:bg-[#34d399]/16"
              >
                <Compass className="w-3.5 h-3.5 text-[#34d399]" />
                <span>Living Japanese</span>
              </button>
            )}
          </div>

          <p className="text-xs text-[#efedfd]/50">
            {ALL_KANJI.length.toLocaleString()} Kanji · {LEXICON_TOTAL_COUNT.toLocaleString()} Lexicon Words · {ALL_STARTER_WORDS.length.toLocaleString()} Bishoujo Sentences · Offline Local Progress
          </p>
        </section>

        {/* DYNAMIC SPECIALIZED LESSON BANNER (When 5+ struggling kanji accumulate) */}
        {specializedUnlocked && (
          <div
            data-testid="specialized-lesson-banner"
            className="relative z-20 mt-7 reflect-bezel"
          >
            <div className="reflect-bezel-inner p-4 sm:p-5 border-[#eab308]/40 bg-gradient-to-r from-[#1c160f]/90 via-[#120d26]/90 to-[#0e1922]/90">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-[#facc15] fill-current shrink-0" />
                    <h2 className="font-[var(--font-display)] text-base sm:text-lg font-semibold text-[#fef08a]">
                      Specialized Lesson Ready · Visual Memory &amp; Timed Sprint
                    </h2>
                  </div>
                  <p className="text-xs sm:text-sm text-[#efedfd]/75 leading-relaxed">
                    Our smart tracker gathered{' '}
                    <span className="font-mono font-semibold text-[#fde047]">
                      {strugglingKanji.length} repeatedly missed kanji
                    </span>{' '}
                    ({strugglingKanji.slice(0, 6).map((k) => k.char).join(' ')}
                    {strugglingKanji.length > 6 ? '…' : ''}). Lock them in with animated visual scenes and a 10-kanji timed sprint!
                  </p>
                </div>

                <button
                  type="button"
                  data-testid="start-specialized-btn"
                  onClick={onStartSpecialized}
                  className="reflect-btn-primary px-5 py-2.5 text-sm font-semibold text-[#fef08a] border-[#facc15]/50 inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-[#facc15]" />
                  <span>Start Specialized Lesson</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* =================================================================
            MAINFRAME WRAPPER WITH ANIMATED .WEBM BLACK HOLE EQUATOR ALIGNED
            PIXEL-PERFECTLY TO THE EXACT TOP EDGE OF THE MAINFRAME
            ================================================================= */}
        <div className="relative mt-44 sm:mt-56">
          {/* Animated Copyright-Free Purple Black Hole (.webm) — Exact 50% Middle Lined Up With Mainframe Top Edge */}
          <div
            data-testid="reflect-exact-black-hole"
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 w-[1040px] sm:w-[1316px] max-w-[145vw] aspect-[1316/582] z-10 select-none overflow-visible"
          >
            {/* Subtle Concentric Orbital Rings Centered on the Exact Same Equator */}
            <div
              className="reflect-orbit-ring w-[808px] h-[808px] !border-[#ba9cff]/24"
              style={{ animationDuration: '100s' }}
            >
              <span className="absolute top-[12%] left-[25%] w-[6px] h-[6px] rounded-full bg-[#ba9cff]/40 border border-[#ba9cff]/60 backdrop-blur-sm shadow-[0_0_10px_#ba9cff]" />
              <span className="absolute top-[20%] right-[18%] w-[6px] h-[6px] rounded-full bg-white/80 shadow-[0_0_12px_#fff]" />
            </div>
            <div
              className="reflect-orbit-ring w-[608px] h-[608px] !border-[#ba9cff]/28"
              style={{ animationDuration: '78s', animationDirection: 'reverse' }}
            >
              <span className="absolute top-[16%] right-[28%] w-[6px] h-[6px] rounded-full bg-[#e59cff]/85 shadow-[0_0_12px_#e59cff]" />
            </div>
            <div
              className="reflect-orbit-ring w-[416px] h-[416px] !border-[#cfb8ff]/30"
              style={{ animationDuration: '58s' }}
            />

            {/* Looping Animated Black Hole WebM Video */}
            <video
              data-testid="reflect-black-hole-video"
              src={`${import.meta.env.BASE_URL}assets/purple_black_hole_full.webm`}
              autoPlay
              loop
              muted
              playsInline
              preload="auto"
              className="relative z-10 w-full h-full object-contain mix-blend-screen"
              style={{
                maskImage: 'radial-gradient(52% 50% at 50% 50%, #fff 60%, transparent 98%)',
                WebkitMaskImage: 'radial-gradient(52% 50% at 50% 50%, #fff 60%, transparent 98%)',
              }}
            />
          </div>

          {/* =================================================================
              REFLECT 3-COLUMN FROSTED DOUBLE-BEZEL KUROGANE MAINFRAME
              ================================================================= */}
          <section
            data-testid="stagehub-mode-grid"
            aria-label="Kurogane training command center"
            className="reflect-bezel relative z-20 overflow-hidden"
          >
            {/* Razor-Bright White-Violet Horizon Seam Kissing Top of Frame */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[2px] z-30"
              style={{
                background:
                  'linear-gradient(90deg, transparent 8%, rgba(186,156,255,0.75) 28%, rgba(255,255,255,0.98) 50%, rgba(186,156,255,0.75) 72%, transparent 92%)',
                boxShadow: '0 0 28px 6px rgba(207, 156, 255, 0.72)',
              }}
            />

            <div className="reflect-bezel-inner relative overflow-hidden">
              {/* Iconic Translucent Violet-White Light Bleed Spilling Over Upper-Center Glass */}
              <div
                aria-hidden="true"
                className="reflect-bh-glass-bleed pointer-events-none absolute inset-x-0 top-0 h-[320px] z-0"
              />

              {/* 3-Column Live Kurogane Command Center */}
              <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.08]">
                {/* LEFT SIDEBAR: Codex Search + Direct Mode Launchers + Bishoujo Cast */}
                <aside className="lg:col-span-3 p-4 sm:p-5 space-y-5 bg-[#040115]/48 backdrop-blur-md">
                  <button
                    type="button"
                    onClick={() => onOpenCodex()}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] bg-white/[0.03] border border-white/[0.08] text-xs text-[#efedfd]/65 hover:border-[#ba9cff]/40 hover:text-white transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Search className="w-3.5 h-3.5 text-[#ba9cff]/80" />
                      <span>Search {ALL_KANJI.length.toLocaleString()} kanji...</span>
                    </span>
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white/[0.06] text-[#efedfd]/65">
                      ⌘K
                    </span>
                  </button>

                  <div className="space-y-1">
                    <div className="px-2 pb-1 text-[10px] font-mono uppercase tracking-[0.14em] text-[#efedfd]/45">
                      Quick Launch
                    </div>
                    <button
                      type="button"
                      onClick={() => onStartMode(selectedStage, 'mode1', activeRoundCount)}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] text-xs text-[#efedfd]/80 hover:text-white hover:bg-[#712fff]/18 border border-transparent hover:border-[#ba9cff]/30 transition-all cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        <Flame className="w-3.5 h-3.5 text-[#cfb8ff] shrink-0" />
                        <span className="truncate font-medium">Kanji Forge</span>
                      </span>
                      <span className="text-[10px] font-mono text-[#efedfd]/50 tabular-nums shrink-0">
                        {activeStats.seen}/{activeStats.total}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenMode2Workspace('play')}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] text-xs bg-[#712fff]/18 text-white border border-[#ba9cff]/30 shadow-[inset_0_0_12px_rgba(186,156,255,0.14)] hover:bg-[#712fff]/28 transition-all cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        <Layers className="w-3.5 h-3.5 text-[#9cb2ff] shrink-0" />
                        <span className="truncate font-medium">Story Context</span>
                      </span>
                      <span className="text-[10px] font-mono text-[#cfb8ff] tabular-nums shrink-0">
                        {mode2SolvedWordCount} solved
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenMode2Workspace('mode25')}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] text-xs text-[#efedfd]/80 hover:text-white hover:bg-[#712fff]/18 border border-transparent hover:border-[#ba9cff]/30 transition-all cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        <Sparkles className="w-3.5 h-3.5 text-[#e59cff] shrink-0" />
                        <span className="truncate font-medium">Reverse Recall</span>
                      </span>
                      <span className="text-[10px] font-mono text-[#efedfd]/50 tabular-nums shrink-0">
                        {earnedMode25Count} ready
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenMode2Workspace('worlds')}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] text-xs text-[#efedfd]/80 hover:text-white hover:bg-[#712fff]/18 border border-transparent hover:border-[#ba9cff]/30 transition-all cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        <Compass className="w-3.5 h-3.5 text-[#f5d076] shrink-0" />
                        <span className="truncate font-medium">Bishoujo Worlds</span>
                      </span>
                      <span className="text-[10px] font-mono text-[#efedfd]/50 tabular-nums shrink-0">
                        {ALL_STARTER_WORDS.length.toLocaleString()}
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="enter-fude-dojo-btn"
                      onClick={() => onStartMode(selectedStage, 'fude_dojo', 10)}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] text-xs text-[#fecaca] hover:text-white hover:bg-[#e63946]/20 border border-transparent hover:border-[#e63946]/40 transition-all cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        <PenTool className="w-3.5 h-3.5 text-[#e63946] shrink-0" />
                        <span className="truncate font-medium">Fude Dojo 「筆道場」</span>
                      </span>
                      <span className="text-[10px] font-mono text-[#fda4af] tabular-nums shrink-0">
                        KanjiVG
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={!mode3Unlocked}
                      onClick={launchMode3}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] text-xs text-[#efedfd]/80 hover:text-white hover:bg-[#712fff]/18 border border-transparent hover:border-[#ba9cff]/30 disabled:opacity-45 disabled:cursor-default transition-all cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        <Award className="w-3.5 h-3.5 text-[#f5d076] shrink-0" />
                        <span className="truncate font-medium">Kiwami Trial 「極」</span>
                      </span>
                      <span className="text-[10px] font-mono text-[#efedfd]/50 tabular-nums shrink-0">
                        {mode3Unlocked ? 'Ready' : 'Locked'}
                      </span>
                    </button>
                  </div>

                  {/* Bishoujo Cast Launcher */}
                  <div className="pt-3 border-t border-white/[0.07] space-y-2">
                    <div className="px-1 text-[10px] font-mono uppercase tracking-[0.14em] text-[#efedfd]/45">
                      Bishoujo Cast (美少女)
                    </div>
                    <button
                      type="button"
                      data-testid="launch-mode2-worlds-btn"
                      onClick={() => onOpenMode2Workspace('worlds')}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-[12px] bg-white/[0.025] hover:bg-white/[0.06] border border-white/[0.07] hover:border-[#ba9cff]/35 transition-all cursor-pointer"
                    >
                      <span className="inline-flex items-center -space-x-1.5">
                        <HeroineCircleAvatar heroineId="kuroha" size="sm" title="Kuroha (クロハ)" />
                        <HeroineCircleAvatar heroineId="hina" size="sm" title="Hina (陽菜)" />
                        <HeroineCircleAvatar heroineId="shiori" size="sm" title="Shiori (栞)" />
                      </span>
                      <span className="text-[11px] font-mono text-[#cfb8ff]">Explore Worlds →</span>
                    </button>
                  </div>
                </aside>

                {/* CENTER FROSTED COMMAND CENTER (2×2 Live Training Cards) */}
                <div className="lg:col-span-6 p-5 sm:p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-mono text-[#cfb8ff]">
                        {stageMeta.title} · {stageMeta.japaneseTitle}
                      </div>
                      <h2 className="font-[var(--font-display)] text-xl sm:text-2xl font-medium text-white mt-0.5">
                        Training Command Center
                      </h2>
                    </div>

                    {/* Persisted Kanji Forge Round Selector */}
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-[#efedfd]/55">Rounds</span>
                      <div className="flex items-center gap-0.5 p-0.5 rounded-full bg-black/40 border border-white/[0.10]">
                        {roundOptions.map((n) => (
                          <button
                            key={n}
                            type="button"
                            aria-pressed={activeRoundCount === n}
                            onClick={() => handleSelectRounds(selectedStage, n)}
                            className={`px-2 py-0.5 rounded-full text-[11px] font-mono tabular-nums cursor-pointer transition-colors ${
                              activeRoundCount === n
                                ? 'bg-[#712fff]/50 text-white font-semibold'
                                : 'text-[#efedfd]/60 hover:text-white'
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* 2×2 Interactive Mode Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {/* Card 1: Kanji Forge (Mode 1) */}
                    <div className="reflect-card p-4 flex flex-col justify-between gap-3.5">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#cfb8ff] inline-flex items-center gap-1.5">
                            <Flame className="w-3.5 h-3.5" /> Kanji Forge
                          </span>
                          <span className="text-[10px] font-mono text-[#efedfd]/55 tabular-nums">
                            {stageMeta.mode1ChoiceCount} opt · {activeStats.acquainted} acq
                          </span>
                        </div>
                        <p className="text-xs text-[#efedfd]/70 mt-1.5 leading-relaxed">
                          Scaled nuances, Select-All sweeps &amp; the Golden Active Recall Forge.
                        </p>
                      </div>
                      <button
                        type="button"
                        data-start="true"
                        onClick={() => onStartMode(selectedStage, 'mode1', activeRoundCount)}
                        className="reflect-btn-primary w-full py-2.5 px-3 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Start Kanji Forge · {activeRoundCount}</span>
                      </button>
                    </div>

                    {/* Card 2: Story Context (Mode 2.0) */}
                    <div className="reflect-card p-4 flex flex-col justify-between gap-3.5">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#9cb2ff] inline-flex items-center gap-1.5">
                            <Layers className="w-3.5 h-3.5" /> Story Context
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#f5d076]/14 text-[#f5d076] border border-[#f5d076]/30">
                            S–F Graded
                          </span>
                        </div>
                        <p className="text-xs text-[#efedfd]/70 mt-1.5 leading-relaxed">
                          12/18 randomized kanji, speed par, strict loss tracking &amp; Bishoujo scenes.
                        </p>
                      </div>
                      <button
                        type="button"
                        data-testid="launch-mode2-play-btn"
                        onClick={() => onOpenMode2Workspace('play')}
                        className="reflect-btn-primary w-full py-2.5 px-3 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Play Story Context</span>
                      </button>
                    </div>

                    {/* Card 3: Reverse Recall (Mode 2.5) */}
                    <div className="reflect-card p-4 flex flex-col justify-between gap-3.5">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#e59cff] inline-flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5" /> Reverse Recall
                          </span>
                          <span className="text-[10px] font-mono text-[#cfb8ff] tabular-nums">
                            {earnedMode25Count} ready
                          </span>
                        </div>
                        <p className="text-xs text-[#efedfd]/70 mt-1.5 leading-relaxed">
                          Match standalone kanji back into 4 or 6 earned Bishoujo sentences with rematches.
                        </p>
                      </div>
                      <button
                        type="button"
                        data-testid="launch-mode25-btn"
                        onClick={() => onOpenMode2Workspace('mode25')}
                        className="reflect-btn-primary w-full py-2.5 px-3 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>Play Reverse Recall</span>
                      </button>
                    </div>

                    {/* Card 4: Kiwami Trial 「極」 (Mode 3) */}
                    <div className="reflect-card p-4 flex flex-col justify-between gap-3.5">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#f5d076] inline-flex items-center gap-1.5">
                            <Award className="w-3.5 h-3.5" /> Kiwami Trial 「極」
                          </span>
                          {!mode3Unlocked && <Lock className="w-3 h-3 text-[#efedfd]/50" />}
                        </div>
                        <p className="text-xs text-[#efedfd]/70 mt-1.5 leading-relaxed">
                          3-phase crucible for Reading Shifts, Stroke Craft &amp; Zero-Aid Synthesis.
                        </p>
                        <div
                          data-testid="mode3-eligibility-summary"
                          className="text-[10px] font-mono text-[#efedfd]/50 mt-1.5 tabular-nums"
                        >
                          {allEligibleSealed
                            ? `All eligible sealed · ${activeStats.mastered} mastered`
                            : mode3Unlocked
                              ? `${activeStats.unsealedEligible} eligible · ${activeStats.mastered} mastered`
                              : '≥85% in Forge & ≥80% in Story Context'}
                        </div>
                      </div>
                      <button
                        type="button"
                        data-testid="enter-mode3-btn"
                        disabled={!mode3Unlocked}
                        onClick={launchMode3}
                        className="reflect-btn-secondary w-full py-2.5 px-3 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-default"
                      >
                        {!mode3Unlocked ? (
                          <>
                            <Lock className="w-3 h-3 text-[#efedfd]/60" />
                            <span>Locked</span>
                          </>
                        ) : allEligibleSealed ? (
                          <span>Replay Mastered Trial</span>
                        ) : (
                          <span>Enter Kiwami Trial 「極」</span>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Card 5: Mode 4 · Fude Calligraphy Dojo 「筆道場」 */}
                  <div className="reflect-card p-4 border-[#e63946]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[#fecaca] inline-flex items-center gap-1.5">
                          <PenTool className="w-3.5 h-3.5 text-[#e63946]" /> Mode 4 · Fude Calligraphy Dojo 「筆道場」
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-[#e63946]/18 border border-[#e63946]/35 text-[9.5px] font-mono text-[#fda4af]">
                          Sumi 墨流 Aura
                        </span>
                      </div>
                      <p className="text-xs text-[#efedfd]/70 mt-1 leading-relaxed">
                        Verified Japanese KanjiVG stroke-order grind, progressive Guided → Blind ladder, Endless mode &amp; live calligraphy auras.
                      </p>
                    </div>
                    <button
                      type="button"
                      data-testid="enter-fude-dojo-card-btn"
                      onClick={() => onStartMode(selectedStage, 'fude_dojo', 10)}
                      className="reflect-btn-secondary shrink-0 py-2.5 px-4 text-xs font-semibold text-[#fecaca] border-[#e63946]/45 hover:bg-[#e63946]/20 inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <PenTool className="w-3.5 h-3.5" />
                      <span>Enter Fude Dojo</span>
                    </button>
                  </div>

                  {/* Card 6: Living Japanese Studio 「生きた日本語」 */}
                  {onOpenFieldArchive && (
              <button
                type="button"
                data-testid="reflect-hero-field-archive-btn"
                onClick={onOpenFieldArchive}
                className="reflect-btn-secondary px-5 py-2.5 text-sm font-medium inline-flex items-center gap-2 cursor-pointer border-[#f59e0b]/40 text-[#fef3c7] hover:bg-[#f59e0b]/16"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#f59e0b]" />
                <span>Field Archive 採</span>
              </button>
            )}
            {onOpenLiving && (
                    <div
                      data-testid="reflect-living-card"
                      className="reflect-card p-4 border-[#34d399]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-[#a7f3d0] inline-flex items-center gap-1.5">
                            <Compass className="w-3.5 h-3.5 text-[#34d399]" /> Living Japanese 「生きた日本語」
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-[#34d399]/15 border border-[#34d399]/35 text-[9.5px] font-mono text-[#6ee7b7] tabular-nums">
                            {livingStats.routesCompleted}/{livingStats.totalRoutes} routes
                          </span>
                          {livingStats.dueReturns > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-[#f59e0b]/15 border border-[#f59e0b]/35 text-[9.5px] font-mono text-[#fde68a] tabular-nums">
                              {livingStats.dueReturns} recall due
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#efedfd]/70 mt-1 leading-relaxed">
                          Real-world conversation routes, Grammar Studio, and i+1 immersion feed synced with your kanji stability.{' '}
                          <span className="font-mono text-[#a7f3d0] tabular-nums">
                            {livingStats.immersionRead}/{livingStats.immersionTotal} i+1 read · {livingStats.independentSteps} unaided
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        data-testid="enter-living-card-btn"
                        onClick={onOpenLiving}
                        className="reflect-btn-secondary shrink-0 py-2.5 px-4 text-xs font-semibold text-[#a7f3d0] border-[#34d399]/45 hover:bg-[#34d399]/18 inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Compass className="w-3.5 h-3.5" />
                        <span>Open Living Studio</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* RIGHT RAIL: Mastery Rank + Interactive Stage I–V Matrix + Counters */}
                <aside className="lg:col-span-3 p-4 sm:p-5 space-y-5 bg-[#040115]/48 backdrop-blur-md">
                  <div data-testid="mastery-rank-card" className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="text-[#cfb8ff]">RANK {rankInfo.rankIndex + 1} / 12</span>
                      <span className="text-[#f5d076] tabular-nums">
                        {rankInfo.currentXp.toLocaleString()} XP
                      </span>
                    </div>
                    <div className="text-sm font-medium text-white">
                      {rankInfo.title}{' '}
                      <span className="font-[var(--font-jp)] text-xs text-[#efedfd]/55" lang="ja">
                        {rankInfo.japaneseTitle}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#712fff] via-[#ba9cff] to-[#e59cff] transition-all duration-300"
                        style={{
                          width: `${Math.max(rankInfo.progressPct, rankInfo.currentXp > 0 ? 6 : 2)}%`,
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-mono text-[#efedfd]/50 tabular-nums">
                      <span>{rankInfo.progressPct}% to next</span>
                      <span>{save.dailyStreak > 0 ? `${save.dailyStreak}d streak` : 'Day 1'}</span>
                    </div>
                  </div>

                  {/* Interactive Stage I–VI + ★ Frontier Difficulty Matrix */}
                  <div className="space-y-2 pt-3 border-t border-white/[0.07]">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.14em] text-[#efedfd]/45">
                      <span>Stages (I–VI + ★F)</span>
                      <button
                        type="button"
                        onClick={() => onOpenCodex(null, 'kanji', selectedStage)}
                        className="text-[#7dd3fc] hover:text-white normal-case tracking-normal cursor-pointer"
                      >
                        List ↗
                      </button>
                    </div>
                    <div className="space-y-1.5" role="tablist" aria-label="Difficulty stages">
                      {STAGE_ORDER.map((st) => {
                        const meta = STAGE_METADATA[st];
                        const stStats = stageStats[st];
                        const selected = selectedStage === st;
                        const shortTitle = meta.title.replace(/^(?:Stage\s+[IVX]+|★\s*Frontier)\s*·\s*/i, '');
                        const numeral = ['I', 'II', 'III', 'IV', 'V', 'VI', '★F'][st - 1];
                        return (
                          <button
                            key={st}
                            type="button"
                            role="tab"
                            aria-selected={selected}
                            onClick={() => onSelectStage(st)}
                            className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[9px] text-xs transition-all cursor-pointer border ${
                              selected
                                ? 'bg-[#712fff]/32 border-[#cfb8ff]/50 text-white font-medium shadow-[inset_0_0_12px_rgba(186,156,255,0.18)]'
                                : 'bg-white/[0.02] border-white/[0.06] text-[#efedfd]/68 hover:text-white hover:border-white/[0.16]'
                            }`}
                          >
                            <span className="truncate">
                              <span className="font-mono text-[10px] text-[#ba9cff] mr-1.5">
                                {numeral}
                              </span>
                              {shortTitle}
                            </span>
                            <span className="font-mono text-[10px] text-[#efedfd]/50 tabular-nums shrink-0">
                              {stStats.acquainted}/{stStats.total}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Live Counters */}
                  <div className="grid grid-cols-2 gap-2 pt-3 border-t border-white/[0.07] text-center">
                    <div className="rounded-[10px] bg-white/[0.025] border border-white/[0.06] p-2">
                      <div className="font-mono text-base font-medium text-white tabular-nums">
                        {globalStats.evolved}
                      </div>
                      <div className="text-[10px] text-[#efedfd]/50">Glyph Auras</div>
                    </div>
                    <div className="rounded-[10px] bg-white/[0.025] border border-white/[0.06] p-2">
                      <div className="font-mono text-base font-medium text-[#f5d076] tabular-nums">
                        {globalStats.mastered}
                      </div>
                      <div className="text-[10px] text-[#efedfd]/50">Kiwami Seals</div>
                    </div>
                  </div>
                </aside>
              </div>
            </div>
          </section>
        </div>

        {/* Open Hairline Telemetry Strip (Reflect #features Rhythm) */}
        <section aria-label="Progress summary" className="relative z-20 mt-10">
          <div className="reflect-hairline-x" />
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.07]">
            <div className="relative px-4 py-5">
              <span aria-hidden="true" className="absolute left-0 top-6 w-[1px] h-4 bg-white/30" />
              <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#efedfd]/50">
                Kanji Seen / Acq
              </div>
              <div className="mt-1 font-mono text-xl font-medium text-white tabular-nums">
                {globalStats.seen}{' '}
                <span className="text-xs text-[#ba9cff] font-normal">({globalStats.acquainted} acq)</span>
              </div>
            </div>

            <div className="relative px-4 py-5">
              <span aria-hidden="true" className="absolute left-0 top-6 w-[1px] h-4 bg-white/30" />
              <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#efedfd]/50">
                Lexicon Forged
              </div>
              <div className="mt-1 font-mono text-xl font-medium text-white tabular-nums">
                {save.discoveredWordIds.length}{' '}
                <span className="text-xs text-[#efedfd]/45 font-normal">
                  / {LEXICON_TOTAL_COUNT.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="relative px-4 py-5">
              <span aria-hidden="true" className="absolute left-0 top-6 w-[1px] h-4 bg-white/30" />
              <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#efedfd]/50">
                Story Words Solved
              </div>
              <div className="mt-1 font-mono text-xl font-medium text-white tabular-nums">
                {mode2SolvedWordCount}{' '}
                <span className="text-xs text-[#efedfd]/45 font-normal">
                  / {ALL_STARTER_WORDS.length.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="relative px-4 py-5">
              <span aria-hidden="true" className="absolute left-0 top-6 w-[1px] h-4 bg-white/30" />
              <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#efedfd]/50">
                Sessions Logged
              </div>
              <div className="mt-1 font-mono text-xl font-medium text-white tabular-nums">
                {save.totalSessionsCompleted}
              </div>
            </div>
          </div>
          <div className="reflect-hairline-x" />
        </section>

        {/* Quiet Local Data & Skin Footer */}
        <footer className="relative z-20 mt-7 flex flex-wrap items-center justify-between gap-4 text-xs text-[#efedfd]/50">
          <div>
            All progress saves automatically in your browser. Press Enter to start Kanji Forge anytime.
            {!specializedUnlocked && strugglingKanji.length > 0 && (
              <span className="ml-2.5 text-[#f5d076] font-mono tabular-nums">
                · Focus tracker: {strugglingKanji.length}/{SPECIALIZED_UNLOCK_THRESHOLD} toward Specialized Lesson
              </span>
            )}
            {importNotice && <span className="ml-3 text-[#68e6b0]">{importNotice}</span>}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const idx = UI_SKIN_ORDER.indexOf(activeSkin);
                onSelectSkin(UI_SKIN_ORDER[(idx + 1) % UI_SKIN_ORDER.length]);
              }}
              className="reflect-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#cfb8ff] whitespace-nowrap cursor-pointer"
            >
              <Palette className="w-3.5 h-3.5 text-[#ba9cff]" />
              <span>Skin: {UI_SKINS[activeSkin].name}</span>
            </button>

            <button
              type="button"
              onClick={onExportSave}
              className="reflect-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#efedfd]/75 hover:text-white whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Save</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="reflect-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#efedfd]/75 hover:text-white whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import Save</span>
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
                className="reflect-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#efedfd]/75 hover:text-[#f06464] whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Data</span>
              </button>
            ) : (
              <div className="inline-flex items-center gap-1.5 bg-[#f06464]/15 border border-[#f06464]/40 px-2.5 py-1 rounded-[10px]">
                <span className="text-[#f09b9b]">Erase all local data?</span>
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                  }}
                  className="px-2 py-0.5 rounded bg-[#f06464] text-white font-medium cursor-pointer"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2 py-0.5 rounded bg-white/10 text-[#d5dce8] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}
