import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Compass,
  Flame,
  Layers,
  Lock,
  Play,
  Search,
  Sparkles,
} from 'lucide-react';
import { ALL_STARTER_WORDS } from '../data/characterWorlds/characterWorlds';
import { ALL_KANJI, KANJI_BY_STAGE, STAGE_METADATA } from '../data/kanjiCatalog';
import { LEXICON_TOTAL_COUNT } from '../data/lexiconIndex';
import { ALL_AURA_TYPES, evaluateKanjiAuras } from '../engine/auras';
import { getMasteryRank } from '../engine/masteryXp';
import { getEligibleMode25Memories } from '../engine/mode2SmartEngine';
import { isKanjiAcquainted, isKanjiMode3Eligible } from '../engine/scoring';
import { PlayerSaveData, StageNumber } from '../types/kanji';
import { HeroineCircleAvatar } from './HeroineAvatarBadge';
import { LiquidButton, LiquidGlassTint } from './ui/LiquidButton';

interface ReflectMcpProfileProps {
  save: PlayerSaveData;
  initialStage: StageNumber;
  onExit: () => void;
}

type SidebarModeKey = 'forge' | 'story' | 'reverse' | 'worlds' | 'kiwami';

export function ReflectMcpProfile({ save, initialStage, onExit }: ReflectMcpProfileProps) {
  const [stage, setStage] = useState<StageNumber>(initialStage);
  const [roundCount, setRoundCount] = useState<number>(STAGE_METADATA[initialStage].defaultRounds);
  const [activeNavMode, setActiveNavMode] = useState<SidebarModeKey>('story');
  const [mockToast, setMockToast] = useState<string | null>(null);
  const [demoTint, setDemoTint] = useState<LiquidGlassTint>('clear');
  const [demoPressCount, setDemoPressCount] = useState(0);

  const stageMeta = STAGE_METADATA[stage];
  const rankInfo = useMemo(() => getMasteryRank(save.totalXp), [save.totalXp]);
  const earnedMode25Count = useMemo(() => getEligibleMode25Memories(save).length, [save]);
  const mode2SolvedWordCount = useMemo(
    () => Object.values(save.mode2WordMemory ?? {}).filter((m) => m.correctCount > 0).length,
    [save.mode2WordMemory]
  );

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
      { total: number; seen: number; acquainted: number; mode3Ready: number; mastered: number }
    >;
    ([1, 2, 3, 4, 5] as StageNumber[]).forEach((st) => {
      const list = KANJI_BY_STAGE[st];
      let seen = 0;
      let acquainted = 0;
      let mode3Ready = 0;
      let mastered = 0;
      for (const k of list) {
        const p = save.progress[k.char];
        if (!p) continue;
        if (p.seenCount > 0) seen++;
        if (isKanjiAcquainted(p)) acquainted++;
        if (isKanjiMode3Eligible(p)) mode3Ready++;
        if (p.mastered) mastered++;
      }
      map[st] = { total: list.length, seen, acquainted, mode3Ready, mastered };
    });
    return map;
  }, [save.progress]);

  const activeStats = stageStats[stage];
  const mode3Unlocked = activeStats.mode3Ready >= 1;

  const triggerMock = (label: string) => {
    const msg = `Profile 2 (Reflect × MCP) — "${label}" clicked (mock preview)`;
    setMockToast(msg);
    window.setTimeout(() => {
      setMockToast((curr) => (curr === msg ? null : curr));
    }, 2600);
  };

  return (
    <div
      data-testid="reflect-mcp-profile"
      className="reflect-canvas min-h-screen text-[#f4f0ff] pb-24 selection:bg-[#9465ff]/35"
    >
      {/* Rising Starfield & Top Hero Nebula (Exact Reflect #030014 Atmosphere) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden opacity-65"
        style={{
          maskImage: 'linear-gradient(180deg, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.4) 65%, transparent 100%)',
          WebkitMaskImage:
            'linear-gradient(180deg, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.4) 65%, transparent 100%)',
        }}
      >
        <div className="reflect-rising-stars absolute inset-x-0 -top-10 h-[180vh]" />
      </div>
      <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 h-[760px] reflect-hero-nebula" />

      {/* Reflect Exact Floating Header */}
      <header className="sticky top-0 z-30 bg-[#030014]/55 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 rounded-[9px] bg-gradient-to-br from-[#9465ff]/55 via-[#4c1d95]/75 to-[#030014] border border-[#cfb8ff]/45 shadow-[inset_0_0_12px_rgba(207,184,255,0.45)] flex items-center justify-center">
              <span className="font-[var(--font-kanji)] text-base font-semibold text-white">鉄</span>
            </div>
            <span className="text-sm font-medium text-[#f4f0ff] tracking-tight">Kurogane</span>
          </div>

          <nav
            aria-label="Reflect profile navigation"
            className="hidden md:flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/[0.03] border border-white/[0.08]"
          >
            {[
              { label: 'Kanji Forge', key: 'forge' as SidebarModeKey },
              { label: 'Story Context', key: 'story' as SidebarModeKey },
              { label: 'Reverse Recall', key: 'reverse' as SidebarModeKey },
              { label: 'Bishoujo Worlds', key: 'worlds' as SidebarModeKey },
              { label: 'Kiwami Trial', key: 'kiwami' as SidebarModeKey },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setActiveNavMode(item.key);
                  triggerMock(item.label);
                }}
                className={`px-3 py-1 rounded-full text-[13px] transition-colors cursor-pointer ${
                  activeNavMode === item.key
                    ? 'text-white bg-white/[0.07]'
                    : 'text-white/80 hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => triggerMock(`Auras (${globalStats.unlockedAuraTypes}/${ALL_AURA_TYPES.length})`)}
              className="hidden sm:inline-flex text-[13px] text-white/85 hover:text-white transition-colors cursor-pointer"
            >
              Auras {globalStats.unlockedAuraTypes}/{ALL_AURA_TYPES.length}
            </button>
            <button
              type="button"
              data-testid="exit-reflect-preview-btn"
              onClick={onExit}
              className="reflect-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Main Menu</span>
            </button>
          </div>
        </div>
        <div className="reflect-hairline-x max-w-6xl mx-auto" />
      </header>

      {/* HERO SECTION (Exact Reflect Scale: 72px Title + Dual Buttons + Micro-Caption) */}
      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14">
        <section className="relative z-20 text-center max-w-4xl mx-auto space-y-5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 reflect-badge">
            <Sparkles className="w-3.5 h-3.5 text-[#cfb8ff]" />
            <span className="text-xs font-medium reflect-badge-text">
              Meet Kurogane × Reflect (DesignTaste MCP Profile 2)
            </span>
          </div>

          <h1 className="font-[var(--font-display)] text-4xl sm:text-6xl lg:text-[72px] font-medium tracking-[-0.02em] leading-[1.08] reflect-title-gradient">
            Learn better with Kurogane
          </h1>

          <p className="text-base sm:text-lg text-[#efedfd]/70 max-w-xl mx-auto leading-[1.55]">
            An adaptive Japanese kanji studio with living Bishoujo stories, reverse recall, and psychometric mastery tracking.
          </p>

          {/* Exact Reflect Dual CTA Row */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => triggerMock(`Start Kanji Forge · ${roundCount} Rounds`)}
              className="reflect-btn-primary px-5 py-2.5 text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Start Kanji Forge</span>
            </button>
            <button
              type="button"
              onClick={() => triggerMock('Play Story Context')}
              className="reflect-btn-secondary px-5 py-2.5 text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-[#ba9cff]" />
              <span>Play Story Context</span>
            </button>
          </div>

          <p className="text-xs text-[#efedfd]/50">
            {ALL_KANJI.length.toLocaleString()} Kanji · {LEXICON_TOTAL_COUNT.toLocaleString()} Lexicon Words · {ALL_STARTER_WORDS.length.toLocaleString()} Bishoujo Sentences · Offline Local Save
          </p>

          {mockToast && (
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#712fff]/22 border border-[#cfb8ff]/45 text-xs text-[#f4f0ff] animate-fade-up">
              <Sparkles className="w-3.5 h-3.5 text-[#cfb8ff]" />
              <span>{mockToast}</span>
            </div>
          )}
        </section>

        {/* =================================================================
            EXACT FULL-SCALE REFLECT.APP BRIGHT BLACK HOLE PORTAL (1440×810)
            ================================================================= */}
        <div
          data-testid="reflect-exact-black-hole"
          aria-hidden="true"
          className="pointer-events-none relative -mt-8 -mb-32 sm:-mb-40 h-[310px] sm:h-[370px] w-full flex items-end justify-center overflow-visible select-none"
        >
          {/* Full-Scale 1440×810 Masked Orbital Field (Exact Reflect Proportions: 808 / 608 / 416px) */}
          <div
            className="absolute left-1/2 top-[62%] -translate-x-1/2 -translate-y-1/2 w-[1240px] max-w-[155vw] h-[680px]"
            style={{
              maskImage: 'radial-gradient(50% 50% at 50% 50%, #fff 58%, transparent 100%)',
              WebkitMaskImage: 'radial-gradient(50% 50% at 50% 50%, #fff 58%, transparent 100%)',
            }}
          >
            {/* Exact Reflect 3 Concentric Orbital Rings (808px, 608px, 416px) */}
            <div
              className="reflect-orbit-ring w-[808px] h-[808px] !border-[#ba9cff]/28"
              style={{ animationDuration: '100s' }}
            >
              <span className="absolute top-[12%] left-[25%] w-[6px] h-[6px] rounded-full bg-[#ba9cff]/40 border border-[#ba9cff]/60 backdrop-blur-sm shadow-[0_0_10px_#ba9cff]" />
              <span className="absolute top-[20%] right-[18%] w-[6px] h-[6px] rounded-full bg-white/80 shadow-[0_0_12px_#fff]" />
            </div>
            <div
              className="reflect-orbit-ring w-[608px] h-[608px] !border-[#ba9cff]/32"
              style={{ animationDuration: '78s', animationDirection: 'reverse' }}
            >
              <span className="absolute top-[16%] right-[28%] w-[6px] h-[6px] rounded-full bg-[#e59cff]/85 shadow-[0_0_12px_#e59cff]" />
            </div>
            <div
              className="reflect-orbit-ring w-[416px] h-[416px] !border-[#cfb8ff]/35"
              style={{ animationDuration: '58s' }}
            />

            {/* Blazing Electric-Violet Wide Corona Bloom */}
            <div className="reflect-bh-exact-bloom w-[620px] h-[420px] blur-[32px]" />

            {/* Swirling Incandescent White-Violet Plasma Accretion Disk */}
            <div className="reflect-bh-exact-swirl w-[360px] h-[360px] blur-[22px] opacity-95" />

            {/* Blazing White-Hot Concentric Solar-Eclipse Ring (Matches Reflect media_0.jpg!) */}
            <div className="reflect-bh-exact-ring w-[350px] h-[350px]" />
            <div className="reflect-bh-exact-core-ring w-[205px] h-[205px] bg-[#040014]" />
          </div>
        </div>

        {/* =================================================================
            REFLECT 3-COLUMN FROSTED DOUBLE-BEZEL KUROGANE APP SHELL
            (With Bright Violet-White Black Hole Light Bleed Shining Through!)
            ================================================================= */}
        <section className="reflect-bezel relative z-20 overflow-hidden">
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
            {/* Iconic Reflect Translucent Violet-White Light Bleed Spilling Over Upper-Center Glass */}
            <div
              aria-hidden="true"
              className="reflect-bh-glass-bleed pointer-events-none absolute inset-x-0 top-0 h-[320px] z-0"
            />

            {/* 3-Column Reflect App Workspace Grid */}
            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.08]">
              {/* LEFT SIDEBAR (Reflect Search + Mode List) */}
              <aside className="lg:col-span-3 p-4 sm:p-5 space-y-5 bg-[#040115]/45 backdrop-blur-md">
                {/* Search Bar Mock */}
                <button
                  type="button"
                  onClick={() => triggerMock('Quick Kanji Search (⌘K)')}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] bg-white/[0.03] border border-white/[0.08] text-xs text-[#efedfd]/55 hover:border-[#ba9cff]/35 hover:text-[#efedfd]/80 transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Search className="w-3.5 h-3.5 text-[#ba9cff]/75" />
                    <span>Search 1,410 kanji...</span>
                  </span>
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white/[0.05] text-[#efedfd]/60">
                    ⌘K
                  </span>
                </button>

                {/* Navigation List */}
                <div className="space-y-1">
                  <div className="px-2 pb-1 text-[10px] font-mono uppercase tracking-[0.14em] text-[#efedfd]/45">
                    Training Modes
                  </div>
                  {(
                    [
                      { key: 'forge', label: 'Kanji Forge', sub: `${activeStats.seen}/${activeStats.total}`, icon: Flame },
                      { key: 'story', label: 'Story Context', sub: `${mode2SolvedWordCount} solved`, icon: Layers },
                      { key: 'reverse', label: 'Reverse Recall', sub: `${earnedMode25Count} ready`, icon: Sparkles },
                      { key: 'worlds', label: 'Bishoujo Worlds', sub: '1,500 words', icon: Compass },
                      { key: 'kiwami', label: 'Kiwami Trial 「極」', sub: mode3Unlocked ? 'Ready' : 'Locked', icon: Award },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    const active = activeNavMode === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setActiveNavMode(item.key)}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] text-xs transition-all cursor-pointer ${
                          active
                            ? 'bg-[#712fff]/22 text-white border border-[#ba9cff]/35 shadow-[inset_0_0_12px_rgba(186,156,255,0.16)]'
                            : 'text-[#efedfd]/65 hover:text-white hover:bg-white/[0.04] border border-transparent'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2 truncate">
                          <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#cfb8ff]' : 'text-[#efedfd]/45'}`} />
                          <span className="truncate font-medium">{item.label}</span>
                        </span>
                        <span className="text-[10px] font-mono text-[#efedfd]/45 tabular-nums shrink-0">
                          {item.sub}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Bishoujo Cast Preview */}
                <div className="pt-3 border-t border-white/[0.07] space-y-2.5">
                  <div className="px-1 text-[10px] font-mono uppercase tracking-[0.14em] text-[#efedfd]/45">
                    Bishoujo Cast (美少女)
                  </div>
                  <div className="flex items-center justify-between px-2 py-2 rounded-[12px] bg-white/[0.02] border border-white/[0.06]">
                    <span className="inline-flex items-center -space-x-1.5">
                      <HeroineCircleAvatar heroineId="kuroha" size="sm" title="Kuroha (クロハ)" />
                      <HeroineCircleAvatar heroineId="hina" size="sm" title="Hina (陽菜)" />
                      <HeroineCircleAvatar heroineId="shiori" size="sm" title="Shiori (栞)" />
                    </span>
                    <span className="text-[11px] font-mono text-[#cfb8ff]">3 Worlds</span>
                  </div>
                </div>
              </aside>

              {/* CENTER FROSTED WORKSPACE (Illuminated Directly by the Black Hole Light Bleed!) */}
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
                  <div className="flex items-center gap-1 p-0.5 rounded-full bg-black/35 border border-white/[0.10]">
                    {[5, 10, 12, 15, 20].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setRoundCount(n)}
                        className={`px-2 py-0.5 rounded-full text-[11px] font-mono tabular-nums cursor-pointer transition-colors ${
                          roundCount === n
                            ? 'bg-[#712fff]/45 text-white font-semibold'
                            : 'text-[#efedfd]/60 hover:text-white'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2×2 Compact Luminous Glass Mode Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="reflect-card p-4 flex flex-col justify-between gap-3.5">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-[#cfb8ff] inline-flex items-center gap-1.5">
                          <Flame className="w-3.5 h-3.5" /> Kanji Forge
                        </span>
                        <span className="text-[10px] font-mono text-[#efedfd]/50">{stageMeta.mode1ChoiceCount} opt</span>
                      </div>
                      <p className="text-xs text-[#efedfd]/65 mt-1.5 leading-relaxed">
                        Scaled nuances, Select-All sweeps &amp; Golden Active Recall Forge.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => triggerMock(`Kanji Forge · ${roundCount} Rounds`)}
                      className="reflect-btn-primary w-full py-2 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      Start Forge · {roundCount}
                    </button>
                  </div>

                  <div className="reflect-card p-4 flex flex-col justify-between gap-3.5">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-[#9cb2ff] inline-flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5" /> Story Context
                        </span>
                        <span className="text-[10px] font-mono text-[#f5d076]">S–F</span>
                      </div>
                      <p className="text-xs text-[#efedfd]/65 mt-1.5 leading-relaxed">
                        12/18 randomized kanji, speed par &amp; Bishoujo story scenes.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => triggerMock('Story Context')}
                      className="reflect-btn-primary w-full py-2 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      Play Story Context
                    </button>
                  </div>

                  <div className="reflect-card p-4 flex flex-col justify-between gap-3.5">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-[#e59cff] inline-flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5" /> Reverse Recall
                        </span>
                        <span className="text-[10px] font-mono text-[#cfb8ff]">{earnedMode25Count} ready</span>
                      </div>
                      <p className="text-xs text-[#efedfd]/65 mt-1.5 leading-relaxed">
                        Match standalone kanji back into 4 or 6 earned Bishoujo sentences.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => triggerMock('Reverse Recall')}
                      className="reflect-btn-primary w-full py-2 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      Play Reverse Recall
                    </button>
                  </div>

                  <div className="reflect-card p-4 flex flex-col justify-between gap-3.5">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-[#f5d076] inline-flex items-center gap-1.5">
                          <Award className="w-3.5 h-3.5" /> Kiwami Trial 「極」
                        </span>
                        {!mode3Unlocked && <Lock className="w-3 h-3 text-[#efedfd]/45" />}
                      </div>
                      <p className="text-xs text-[#efedfd]/65 mt-1.5 leading-relaxed">
                        3-phase mastery crucible for Reading Shifts &amp; Stroke Craft.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => triggerMock('Kiwami Mastery Trial')}
                      className="reflect-btn-secondary w-full py-2 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <BookOpen className="w-3 h-3 text-[#ba9cff]" />
                      {mode3Unlocked ? 'Enter Crucible' : 'Locked'}
                    </button>
                  </div>
                </div>
              </div>

              {/* RIGHT RAIL (Reflect Calendar-Inspired Stage Matrix & Mastery Rank) */}
              <aside className="lg:col-span-3 p-4 sm:p-5 space-y-5 bg-[#040115]/45 backdrop-blur-md">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-[#cfb8ff]">RANK {rankInfo.rankIndex + 1} / 12</span>
                    <span className="text-[#efedfd]/70 tabular-nums">{rankInfo.currentXp.toLocaleString()} XP</span>
                  </div>
                  <div className="text-sm font-medium text-white">
                    {rankInfo.title}{' '}
                    <span className="font-[var(--font-jp)] text-xs text-[#efedfd]/55" lang="ja">
                      {rankInfo.japaneseTitle}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#712fff] via-[#ba9cff] to-[#e59cff]"
                      style={{ width: `${Math.max(rankInfo.progressPct, rankInfo.currentXp > 0 ? 8 : 3)}%` }}
                    />
                  </div>
                </div>

                {/* Stage I–V Compact Matrix */}
                <div className="space-y-2 pt-3 border-t border-white/[0.07]">
                  <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#efedfd]/45">
                    Difficulty Stages (I–V)
                  </div>
                  <div className="space-y-1.5">
                    {([1, 2, 3, 4, 5] as StageNumber[]).map((st) => {
                      const meta = STAGE_METADATA[st];
                      const stStats = stageStats[st];
                      const selected = stage === st;
                      const shortTitle = meta.title.replace(/^Stage\s+[IVX]+\s*·\s*/i, '');
                      const numeral = ['I', 'II', 'III', 'IV', 'V'][st - 1];
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => {
                            setStage(st);
                            setRoundCount(meta.defaultRounds);
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[9px] text-xs transition-all cursor-pointer border ${
                            selected
                              ? 'bg-[#712fff]/30 border-[#cfb8ff]/45 text-white font-medium'
                              : 'bg-white/[0.02] border-white/[0.06] text-[#efedfd]/65 hover:text-white hover:border-white/[0.14]'
                          }`}
                        >
                          <span className="truncate">
                            <span className="font-mono text-[10px] text-[#ba9cff] mr-1.5">{numeral}</span>
                            {shortTitle}
                          </span>
                          <span className="font-mono text-[10px] text-[#efedfd]/50 tabular-nums shrink-0">
                            {stStats.total}字
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live Mini Counters */}
                <div className="grid grid-cols-2 gap-2 pt-3 border-t border-white/[0.07] text-center">
                  <div className="rounded-[10px] bg-white/[0.025] border border-white/[0.06] p-2">
                    <div className="font-mono text-base font-medium text-white tabular-nums">{globalStats.evolved}</div>
                    <div className="text-[10px] text-[#efedfd]/50">Glyph Auras</div>
                  </div>
                  <div className="rounded-[10px] bg-white/[0.025] border border-white/[0.06] p-2">
                    <div className="font-mono text-base font-medium text-[#f5d076] tabular-nums">{globalStats.mastered}</div>
                    <div className="text-[10px] text-[#efedfd]/50">Kiwami Seals</div>
                  </div>
                </div>
              </aside>
            </div>
          </div>
        </section>

        {/* Tucked-in Liquid Glass Pseudo-Button Lab */}
        <section className="mt-10 reflect-bezel">
          <div className="reflect-bezel-inner p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-mono uppercase tracking-[0.12em] text-[#cfb8ff]">
                  Liquid Glass Pseudo-Button Lab
                </div>
                <p className="text-xs text-[#efedfd]/55 mt-0.5">
                  Test the 21st.dev SVG optical refraction button against Reflect&apos;s cosmic obsidian canvas.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(['clear', 'amethyst', 'iris', 'orchid', 'dusk'] as LiquidGlassTint[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setDemoTint(t)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-mono capitalize transition-colors cursor-pointer border ${
                      demoTint === t
                        ? 'bg-[#712fff]/35 border-[#cfb8ff]/55 text-white'
                        : 'bg-white/[0.03] border-white/[0.08] text-[#efedfd]/60 hover:text-white'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative h-36 w-full overflow-hidden rounded-[14px] border border-white/[0.07] bg-[#030014] flex flex-col items-center justify-center gap-2.5">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-10 left-1/3 h-36 w-36 rounded-full bg-[#712fff]/40 blur-2xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center gap-8 font-[var(--font-kanji)] text-5xl font-bold tracking-widest text-white/[0.10] select-none"
              >
                <span>鉄</span>
                <span>美</span>
                <span>極</span>
                <span>光</span>
              </div>

              <LiquidButton
                tint={demoTint}
                size="xl"
                onClick={() => setDemoPressCount((c) => c + 1)}
                className="px-10"
              >
                <Sparkles className="w-4 h-4" />
                <span>Liquid Glass</span>
              </LiquidButton>

              <span className="relative z-10 text-[11px] font-mono tabular-nums text-[#efedfd]/55">
                {demoPressCount === 0
                  ? `Tint: ${demoTint} · Click or hold to test press animation`
                  : `Tint: ${demoTint} · Pressed ${demoPressCount}× (pseudo button)`}
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
