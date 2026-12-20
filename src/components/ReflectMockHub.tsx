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

interface ReflectMockHubProps {
  save: PlayerSaveData;
  initialStage: StageNumber;
  onExit: () => void;
}

export function ReflectMockHub({ save, initialStage, onExit }: ReflectMockHubProps) {
  const [stage, setStage] = useState<StageNumber>(initialStage);
  const [roundCount, setRoundCount] = useState<number>(STAGE_METADATA[initialStage].defaultRounds);
  const [buttonStyle, setButtonStyle] = useState<'reflect' | 'liquid'>('reflect');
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
    setMockToast(`Mock Preview — "${label}" clicked (UI design preview only)`);
    window.setTimeout(() => {
      setMockToast((curr) =>
        curr === `Mock Preview — "${label}" clicked (UI design preview only)` ? null : curr
      );
    }, 2600);
  };

  return (
    <div
      data-testid="reflect-mock-hub"
      className="reflect-canvas min-h-screen text-[#f4f0ff] pb-20 selection:bg-[#9465ff]/35"
    >
      {/* Cosmic Background Layers: Starfield + Top Violet Nebula + Rotating Orbital Horizon */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 reflect-starfield opacity-55" />
      <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 h-[680px] reflect-hero-nebula" />
      <div aria-hidden="true" className="pointer-events-none fixed left-1/2 top-[340px] -translate-x-1/2 w-[1100px] h-[540px] overflow-hidden opacity-75">
        <div className="absolute inset-0 reflect-horizon-arc" />
        <div className="reflect-orbit-ring w-[780px] h-[780px]" />
        <div
          className="reflect-orbit-ring w-[560px] h-[560px]"
          style={{ animationDuration: '125s', animationDirection: 'reverse' }}
        />
        <div
          className="reflect-orbit-ring w-[360px] h-[360px]"
          style={{ animationDuration: '70s' }}
        />
      </div>

      {/* Floating Reflect Glass Header */}
      <header className="sticky top-0 z-30 bg-[#030014]/55 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Left: Brand */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-8 h-8 rounded-[10px] bg-gradient-to-br from-[#9465ff]/40 via-[#3c087e]/60 to-[#030014] border border-[#ba9cff]/40 shadow-[inset_0_0_12px_rgba(186,156,255,0.35)] flex items-center justify-center">
              <span className="font-[var(--font-kanji)] text-base font-semibold text-[#f4f0ff]">鉄</span>
            </div>
            <div className="leading-tight">
              <div className="text-sm font-medium text-[#f4f0ff] tracking-tight">Kurogane Kanji</div>
              <div className="text-[10px] font-mono text-[#ba9cff]">Reflect Design Mock</div>
            </div>
          </div>

          {/* Center: Floating Pill Nav */}
          <nav
            aria-label="Mock primary navigation"
            className="hidden md:flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/[0.03] border border-white/[0.08]"
          >
            {[
              { label: 'Kanji Forge', action: 'Kanji Forge Nav' },
              { label: 'Story Context', action: 'Story Context Nav' },
              { label: 'Reverse Recall', action: 'Reverse Recall Nav' },
              { label: 'Bishoujo Worlds', action: 'Bishoujo Worlds Nav' },
              { label: 'Auras', action: `Auras (${globalStats.unlockedAuraTypes}/${ALL_AURA_TYPES.length})` },
              { label: 'Codex', action: `Codex (${LEXICON_TOTAL_COUNT.toLocaleString()})` },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => triggerMock(item.action)}
                className="px-3 py-1 rounded-full text-[13px] text-white/85 hover:text-white hover:bg-white/[0.05] transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Right: Back to Current Main Menu */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="exit-reflect-preview-btn"
              onClick={onExit}
              className="reflect-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Main Menu</span>
            </button>
          </div>
        </div>
        <div className="reflect-hairline-x max-w-6xl mx-auto" />
      </header>

      {/* Main Content */}
      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-12 space-y-8">
        {/* Centered Reflect-Style Hero Section */}
        <section className="relative text-center max-w-3xl mx-auto space-y-4 z-20">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 reflect-badge">
            <Sparkles className="w-3.5 h-3.5 text-[#ba9cff]" />
            <span className="text-xs font-medium reflect-badge-text">
              Reflect Aesthetic Mock · Cosmic Obsidian &amp; Violet Glass
            </span>
          </div>

          <h1 className="font-[var(--font-display)] text-4xl sm:text-5xl lg:text-[56px] font-medium tracking-tight leading-[1.1] reflect-title-gradient">
            Master kanji inside living worlds
          </h1>

          <p className="text-sm sm:text-base text-[#efedfd]/70 max-w-xl mx-auto leading-relaxed">
            {ALL_KANJI.length.toLocaleString()} Kanji, {LEXICON_TOTAL_COUNT.toLocaleString()} manuscript compounds, and {ALL_STARTER_WORDS.length.toLocaleString()} Bishoujo story sentences — unified in Reflect&apos;s deep obsidian canvas.
          </p>

          {/* Live Button Style Comparison Switcher */}
          <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
            <span className="text-[11px] font-mono text-[#efedfd]/55">Button Style:</span>
            <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white/[0.03] border border-white/[0.08]">
              <button
                type="button"
                aria-pressed={buttonStyle === 'reflect'}
                onClick={() => setButtonStyle('reflect')}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-all cursor-pointer ${
                  buttonStyle === 'reflect'
                    ? 'bg-[#712fff]/35 text-[#f4f0ff] border border-[#cfb8ff]/40'
                    : 'text-[#efedfd]/65 hover:text-white border border-transparent'
                }`}
              >
                Reflect Violet Glow
              </button>
              <button
                type="button"
                aria-pressed={buttonStyle === 'liquid'}
                onClick={() => setButtonStyle('liquid')}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-all cursor-pointer ${
                  buttonStyle === 'liquid'
                    ? 'bg-[#712fff]/35 text-[#f4f0ff] border border-[#cfb8ff]/40'
                    : 'text-[#efedfd]/65 hover:text-white border border-transparent'
                }`}
              >
                21st.dev Liquid Glass
              </button>
            </div>
          </div>

          {mockToast && (
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#712fff]/20 border border-[#ba9cff]/40 text-xs text-[#e9d5ff] animate-fade-up">
              <Sparkles className="w-3.5 h-3.5 text-[#ba9cff]" />
              <span>{mockToast}</span>
            </div>
          )}
        </section>

        {/* BRIGHT REFLECT-STYLE COSMIC BLACK HOLE / EVENT HORIZON PORTAL */}
        <div
          data-testid="reflect-black-hole-portal"
          aria-hidden="true"
          className="pointer-events-none relative -mt-6 -mb-24 sm:-mb-28 h-[270px] sm:h-[320px] w-full overflow-visible flex items-end justify-center select-none"
        >
          {/* Wide Radiant Violet-White Corona Bloom */}
          <div className="reflect-bh-corona absolute left-1/2 -top-16 w-[980px] max-w-[140vw] h-[360px] blur-2xl" />

          {/* Upper Semicircle Clip for the Blazing Event Horizon Sphere */}
          <div
            className="relative w-[780px] max-w-[115vw] h-[250px] sm:h-[290px] overflow-hidden"
            style={{
              maskImage:
                'linear-gradient(180deg, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 76%, rgba(0,0,0,0) 100%)',
              WebkitMaskImage:
                'linear-gradient(180deg, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 76%, rgba(0,0,0,0) 100%)',
            }}
          >
            {/* Outer Orbital Ring + Twinkling Satellites */}
            <div className="reflect-orbit-ring w-[680px] h-[680px] !top-[112%] !border-[#cfb8ff]/35">
              <span className="absolute top-[11%] left-[24%] w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_10px_#fff]" />
              <span className="absolute top-[18%] right-[19%] w-2 h-2 rounded-full bg-[#e59cff] shadow-[0_0_12px_#e59cff]" />
            </div>
            <div
              className="reflect-orbit-ring w-[520px] h-[520px] !top-[112%] !border-[#ba9cff]/30"
              style={{ animationDuration: '62s', animationDirection: 'reverse' }}
            >
              <span className="absolute top-[14%] left-[62%] w-1.5 h-1.5 rounded-full bg-[#cfb8ff] shadow-[0_0_10px_#cfb8ff]" />
            </div>

            {/* Swirling Luminous Violet-White Accretion Plasma Disks */}
            <div className="reflect-bh-plasma-ring w-[450px] h-[450px] sm:w-[510px] sm:h-[510px] !top-[116%] blur-[20px] opacity-95" />
            <div className="reflect-bh-plasma-ring-reverse w-[410px] h-[410px] sm:w-[465px] sm:h-[465px] !top-[116%] blur-[7px] opacity-95" />

            {/* Razor-Sharp White-Hot Event Horizon Crown & Pitch-Black Singularity Void */}
            <div
              className="reflect-bh-horizon-lip absolute left-1/2 top-[116%] -translate-x-1/2 -translate-y-1/2 w-[382px] h-[382px] sm:w-[436px] sm:h-[436px] rounded-full border-2 border-white/90"
              style={{
                background:
                  'radial-gradient(circle at 50% 42%, #02000d 56%, #140533 78%, rgba(186,156,255,0.45) 95%, rgba(255,255,255,0.9) 100%)',
              }}
            />

            {/* Horizontal Equatorial Light Flare Beam */}
            <div
              className="absolute left-1/2 bottom-[26px] sm:bottom-[32px] -translate-x-1/2 w-[560px] sm:w-[680px] h-[2px]"
              style={{
                background:
                  'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(186,156,255,0.65) 22%, rgba(255,255,255,0.98) 50%, rgba(186,156,255,0.65) 78%, rgba(255,255,255,0) 100%)',
                boxShadow:
                  '0 0 22px 4px rgba(207, 156, 255, 0.78), 0 0 60px 10px rgba(148, 101, 255, 0.55)',
              }}
            />
          </div>
        </div>

        {/* Double-Bezel Reflect Glass Showcase: Stage Rail + 2×2 Training Modes */}
        <section className="reflect-bezel relative z-20">
          <div
            aria-hidden="true"
            className="h-[2px] w-3/4 mx-auto -mt-[9px] mb-[7px]"
            style={{
              background:
                'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(207,184,255,0.75) 28%, rgba(255,255,255,0.95) 50%, rgba(207,184,255,0.75) 72%, rgba(255,255,255,0) 100%)',
              boxShadow: '0 0 18px 2px rgba(186, 156, 255, 0.65)',
            }}
          />
          <div className="reflect-bezel-inner p-5 sm:p-7 space-y-6">
            {/* Stage Selector Rail */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-[#efedfd]/70">
                  Difficulty Stage ·{' '}
                  <span className="text-[#f4f0ff] font-medium">{stageMeta.title}</span>{' '}
                  <span className="font-[var(--font-jp)] text-[#ba9cff]" lang="ja">
                    {stageMeta.japaneseTitle}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-[#efedfd]/50">
                  Select any stage freely
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5" role="tablist">
                {([1, 2, 3, 4, 5] as StageNumber[]).map((st) => {
                  const meta = STAGE_METADATA[st];
                  const stats = stageStats[st];
                  const selected = stage === st;
                  const shortTitle = meta.title.replace(/^Stage\s+[IVX]+\s*·\s*/i, '');
                  const numeral = ['I', 'II', 'III', 'IV', 'V'][st - 1];
                  const pct = Math.round((stats.acquainted / stats.total) * 100);

                  return (
                    <button
                      key={st}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => {
                        setStage(st);
                        setRoundCount(meta.defaultRounds);
                      }}
                      className={`rounded-[14px] p-3 text-left transition-all cursor-pointer border ${
                        selected
                          ? 'bg-[#712fff]/16 border-[#ba9cff]/45 shadow-[inset_0_0_16px_rgba(186,156,255,0.18)]'
                          : 'bg-white/[0.018] border-white/[0.07] hover:border-white/[0.16] hover:bg-white/[0.035]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono">
                        <span className={selected ? 'text-[#cfb8ff] font-semibold' : 'text-[#efedfd]/50'}>
                          STAGE {numeral}
                        </span>
                        <span className="text-[#efedfd]/50 tabular-nums">{stats.total}字</span>
                      </div>
                      <div className="text-sm font-medium text-[#f4f0ff] truncate mt-0.5">
                        {shortTitle}
                      </div>
                      <div className="mt-2 h-[3px] w-full rounded-full bg-white/[0.07] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#712fff] to-[#cfb8ff]"
                          style={{ width: `${Math.max(pct, stats.seen > 0 ? 8 : 0)}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="reflect-hairline-x" />

            {/* 2×2 Reflect Glass Training Mode Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
              {/* Card 1: Kanji Forge */}
              <div className="reflect-card p-5 sm:p-6 flex flex-col justify-between gap-5">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="reflect-badge inline-flex items-center gap-1.5 px-3 py-0.5 text-[11px] font-medium">
                      <Flame className="w-3 h-3 text-[#ba9cff]" />
                      <span className="reflect-badge-text">Core Forge</span>
                    </span>

                    <div className="flex items-center gap-1 p-0.5 rounded-full bg-white/[0.03] border border-white/[0.08]">
                      {[5, 10, 12, 15, 20].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setRoundCount(n)}
                          className={`px-2 py-0.5 rounded-full text-[11px] font-mono tabular-nums cursor-pointer transition-colors ${
                            roundCount === n
                              ? 'bg-[#712fff]/35 text-white font-semibold'
                              : 'text-[#efedfd]/55 hover:text-white'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-baseline gap-2.5">
                      <h2 className="font-[var(--font-display)] text-2xl font-medium reflect-title-gradient">
                        Kanji Forge
                      </h2>
                      <span className="font-[var(--font-jp)] text-xs text-[#ba9cff]/80" lang="ja">
                        意味鍛錬
                      </span>
                    </div>
                    <p className="text-sm text-[#efedfd]/65 leading-relaxed mt-1.5">
                      {stageMeta.mode1ChoiceCount} scaled choices mixing rotating nuances, Select-All rounds, and the Golden Active Recall Forge.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 text-[11px] font-mono text-[#efedfd]/60 tabular-nums">
                    <span className="px-2.5 py-1 rounded-full bg-white/[0.03] border border-white/[0.07]">
                      {activeStats.seen}/{activeStats.total} seen
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-white/[0.03] border border-white/[0.07]">
                      {stageMeta.mode1ChoiceCount} choices
                    </span>
                  </div>
                </div>

                {buttonStyle === 'reflect' ? (
                  <button
                    type="button"
                    onClick={() => triggerMock(`Start Kanji Forge · ${roundCount} Rounds`)}
                    className="reflect-btn-primary w-full py-2.5 px-4 text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Start Kanji Forge · {roundCount} Rounds</span>
                  </button>
                ) : (
                  <LiquidButton
                    tint="amethyst"
                    size="lg"
                    onClick={() => triggerMock(`Start Kanji Forge · ${roundCount} Rounds`)}
                    className="w-full"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Start Kanji Forge · {roundCount} Rounds</span>
                  </LiquidButton>
                )}
              </div>

              {/* Card 2: Story Context */}
              <div className="reflect-card p-5 sm:p-6 flex flex-col justify-between gap-5">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="reflect-badge inline-flex items-center gap-1.5 px-3 py-0.5 text-[11px] font-medium">
                        <Layers className="w-3 h-3 text-[#9cb2ff]" />
                        <span className="reflect-badge-text">Story Context</span>
                      </span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.08] text-[#cfb8ff]">
                        S–F Graded
                      </span>
                    </div>

                    <span className="inline-flex items-center -space-x-1.5">
                      <HeroineCircleAvatar heroineId="kuroha" size="sm" title="Kuroha (クロハ)" />
                      <HeroineCircleAvatar heroineId="hina" size="sm" title="Hina (陽菜)" />
                      <HeroineCircleAvatar heroineId="shiori" size="sm" title="Shiori (栞)" />
                    </span>
                  </div>

                  <div>
                    <div className="flex items-baseline gap-2.5">
                      <h2 className="font-[var(--font-display)] text-2xl font-medium reflect-title-gradient">
                        Story Context
                      </h2>
                      <span className="font-[var(--font-jp)] text-xs text-[#9cb2ff]/85" lang="ja">
                        美少女ストーリー
                      </span>
                    </div>
                    <p className="text-sm text-[#efedfd]/65 leading-relaxed mt-1.5">
                      Customizable Bishoujo story sessions with 12 or 18 randomized kanji, speed par bonuses, strict loss tracking, and Promotion Trials.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 text-[11px] font-mono text-[#efedfd]/60 tabular-nums">
                    <span className="px-2.5 py-1 rounded-full bg-white/[0.03] border border-white/[0.07]">
                      {mode2SolvedWordCount} solved
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-white/[0.03] border border-white/[0.07]">
                      {ALL_STARTER_WORDS.length.toLocaleString()} Bishoujo words
                    </span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  {buttonStyle === 'reflect' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => triggerMock('Play Story Context')}
                        className="reflect-btn-primary flex-1 py-2.5 px-4 text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Play Story Context</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerMock('Bishoujo Worlds')}
                        className="reflect-btn-secondary py-2.5 px-4 text-sm font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Compass className="w-3.5 h-3.5 text-[#ba9cff]" />
                        <span>Worlds</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <LiquidButton
                        tint="iris"
                        size="lg"
                        onClick={() => triggerMock('Play Story Context')}
                        className="flex-1"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Play Story Context</span>
                      </LiquidButton>
                      <LiquidButton
                        tint="moonstone"
                        size="lg"
                        onClick={() => triggerMock('Bishoujo Worlds')}
                        className="px-4"
                      >
                        <Compass className="w-3.5 h-3.5 text-[#ba9cff]" />
                        <span>Worlds</span>
                      </LiquidButton>
                    </>
                  )}
                </div>
              </div>

              {/* Card 3: Reverse Recall */}
              <div className="reflect-card p-5 sm:p-6 flex flex-col justify-between gap-5">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="reflect-badge inline-flex items-center gap-1.5 px-3 py-0.5 text-[11px] font-medium">
                        <Sparkles className="w-3 h-3 text-[#e59cff]" />
                        <span className="reflect-badge-text">Reverse Recall</span>
                      </span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.08] text-[#cfb8ff]">
                        {earnedMode25Count} Ready
                      </span>
                    </div>

                    <span className="inline-flex items-center -space-x-1.5">
                      <HeroineCircleAvatar heroineId="kuroha" size="sm" title="Kuroha (クロハ)" />
                      <HeroineCircleAvatar heroineId="hina" size="sm" title="Hina (陽菜)" />
                      <HeroineCircleAvatar heroineId="shiori" size="sm" title="Shiori (栞)" />
                    </span>
                  </div>

                  <div>
                    <div className="flex items-baseline gap-2.5">
                      <h2 className="font-[var(--font-display)] text-2xl font-medium reflect-title-gradient">
                        Reverse Recall
                      </h2>
                      <span className="font-[var(--font-jp)] text-xs text-[#e59cff]/80" lang="ja">
                        逆引き共鳴
                      </span>
                    </div>
                    <p className="text-sm text-[#efedfd]/65 leading-relaxed mt-1.5">
                      Pair standalone kanji back to your earned Bishoujo sentences across 4 or 6 sentence grids with speed par and loss rematches.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 text-[11px] font-mono text-[#efedfd]/60 tabular-nums">
                    <span className="px-2.5 py-1 rounded-full bg-white/[0.03] border border-white/[0.07]">
                      {earnedMode25Count} earned ready
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-white/[0.03] border border-white/[0.07]">
                      4 / 6 sentence decks
                    </span>
                  </div>
                </div>

                {buttonStyle === 'reflect' ? (
                  <button
                    type="button"
                    onClick={() => triggerMock('Play Reverse Recall')}
                    className="reflect-btn-primary w-full py-2.5 px-4 text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Play Reverse Recall</span>
                  </button>
                ) : (
                  <LiquidButton
                    tint="orchid"
                    size="lg"
                    onClick={() => triggerMock('Play Reverse Recall')}
                    className="w-full"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Play Reverse Recall</span>
                  </LiquidButton>
                )}
              </div>

              {/* Card 4: Kiwami Mastery Trial */}
              <div className="reflect-card p-5 sm:p-6 flex flex-col justify-between gap-5">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="reflect-badge inline-flex items-center gap-1.5 px-3 py-0.5 text-[11px] font-medium">
                      <Award className="w-3 h-3 text-[#f5d076]" />
                      <span className="reflect-badge-text">Mastery Trial</span>
                    </span>

                    <span className="inline-flex items-center gap-1 text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.08] text-[#efedfd]/60">
                      {!mode3Unlocked && <Lock className="w-3 h-3" />}
                      {mode3Unlocked ? 'Ready' : 'Locked'}
                    </span>
                  </div>

                  <div>
                    <div className="flex items-baseline gap-2.5">
                      <h2 className="font-[var(--font-display)] text-2xl font-medium reflect-title-gradient">
                        Kiwami Trial 「極」
                      </h2>
                    </div>
                    <p className="text-sm text-[#efedfd]/65 leading-relaxed mt-1.5">
                      3-phase crucible testing Reading Shifts, Stroke Craft accuracy, and Zero-Aid Synthesis once mastered across Forge &amp; Story.
                    </p>
                  </div>

                  <div className="text-[11px] font-mono text-[#efedfd]/55 px-3 py-1.5 rounded-[10px] bg-white/[0.025] border border-white/[0.06]">
                    Reach ≥85% avg in Kanji Forge &amp; ≥80% across 2 sentences in Story Context
                  </div>
                </div>

                {buttonStyle === 'reflect' ? (
                  <button
                    type="button"
                    onClick={() => triggerMock('Kiwami Mastery Trial 「極」')}
                    className="reflect-btn-secondary w-full py-2.5 px-4 text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#ba9cff]" />
                    <span>{mode3Unlocked ? 'Enter Kiwami Trial 「極」' : 'Preview Locked State'}</span>
                  </button>
                ) : (
                  <LiquidButton
                    tint="dusk"
                    size="lg"
                    onClick={() => triggerMock('Kiwami Mastery Trial 「極」')}
                    className="w-full"
                  >
                    <span>{mode3Unlocked ? 'Enter Kiwami Trial 「極」' : 'Preview Locked State'}</span>
                  </LiquidButton>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Reflect Open Hairline 4-Column Telemetry Grid (below the Double-Bezel Hero, just like Reflect's #features!) */}
        <section aria-label="Player mastery telemetry" className="relative z-20 pt-2">
          <div className="reflect-hairline-x mb-0" />
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.07]">
            {/* Cell 1: Mastery Rank */}
            <div className="relative px-5 py-6 group hover:bg-gradient-to-b hover:from-transparent hover:to-white/[0.04] transition-colors">
              <span aria-hidden="true" className="absolute left-0 top-7 w-[1px] h-4 bg-white/35" />
              <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#ba9cff]">
                Rank {rankInfo.rankIndex + 1} / 12
              </div>
              <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
                <span className="text-lg font-medium text-[#f4f0ff]">{rankInfo.title}</span>
                <span className="font-[var(--font-jp)] text-xs text-[#efedfd]/55" lang="ja">
                  {rankInfo.japaneseTitle}
                </span>
              </div>
              <div className="mt-2 h-1 w-full rounded-full bg-white/[0.07] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#712fff] via-[#ba9cff] to-[#e59cff]"
                  style={{ width: `${Math.max(rankInfo.progressPct, rankInfo.currentXp > 0 ? 6 : 2)}%` }}
                />
              </div>
              <div className="mt-1.5 text-xs font-mono text-[#efedfd]/60 tabular-nums">
                {rankInfo.currentXp.toLocaleString()} XP · {rankInfo.progressPct}% to next
              </div>
            </div>

            {/* Cell 2: Kanji Progress */}
            <div className="relative px-5 py-6 group hover:bg-gradient-to-b hover:from-transparent hover:to-white/[0.04] transition-colors">
              <span aria-hidden="true" className="absolute left-0 top-7 w-[1px] h-4 bg-white/35" />
              <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#efedfd]/55">
                Kanji Seen / Acq
              </div>
              <div className="mt-1.5 font-mono text-2xl font-medium text-[#f4f0ff] tabular-nums">
                {globalStats.seen}
                <span className="text-xs text-[#ba9cff] ml-1.5 font-normal">
                  ({globalStats.acquainted} acq)
                </span>
              </div>
              <div className="mt-1 text-xs text-[#efedfd]/55 font-mono tabular-nums">
                of {ALL_KANJI.length.toLocaleString()} total kanji
              </div>
            </div>

            {/* Cell 3: Lexicon & Auras */}
            <div className="relative px-5 py-6 group hover:bg-gradient-to-b hover:from-transparent hover:to-white/[0.04] transition-colors">
              <span aria-hidden="true" className="absolute left-0 top-7 w-[1px] h-4 bg-white/35" />
              <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#efedfd]/55">
                Lexicon &amp; Auras
              </div>
              <div className="mt-1.5 font-mono text-2xl font-medium text-[#f4f0ff] tabular-nums">
                {save.discoveredWordIds.length}
                <span className="text-xs text-[#efedfd]/45 font-normal">
                  {' '}/ {LEXICON_TOTAL_COUNT.toLocaleString()}
                </span>
              </div>
              <div className="mt-1 text-xs text-[#efedfd]/55 font-mono tabular-nums">
                {globalStats.evolved} living glyph auras
              </div>
            </div>

            {/* Cell 4: Kiwami Seals */}
            <div className="relative px-5 py-6 group hover:bg-gradient-to-b hover:from-transparent hover:to-white/[0.04] transition-colors">
              <span aria-hidden="true" className="absolute left-0 top-7 w-[1px] h-4 bg-white/35" />
              <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#efedfd]/55">
                Kiwami Seals 「極」
              </div>
              <div className="mt-1.5 font-mono text-2xl font-medium text-[#f4f0ff] tabular-nums">
                {globalStats.mastered}
              </div>
              <div className="mt-1 text-xs text-[#efedfd]/55 font-mono tabular-nums">
                {save.totalSessionsCompleted} sessions logged
              </div>
            </div>
          </div>
          <div className="reflect-hairline-x" />
        </section>

        {/* Tucked-in Dev Pseudo-Button Testbed (Moved off the Main Menu!) */}
        <section
          data-testid="dev-liquid-glass-playground"
          aria-label="Liquid Glass pseudo button lab"
          className="reflect-bezel"
        >
          <div className="reflect-bezel-inner p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-mono uppercase tracking-[0.12em] text-[#ba9cff]">
                  UI Lab · Pseudo Button Sandbox
                </div>
                <p className="text-xs text-[#efedfd]/60 mt-0.5">
                  Moved out of the live Main Menu. Click or hold to test the SVG optical refraction &amp; press animation.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Liquid glass tint preview">
                {(
                  [
                    { id: 'clear', label: 'Clear' },
                    { id: 'amethyst', label: 'Amethyst' },
                    { id: 'iris', label: 'Iris' },
                    { id: 'orchid', label: 'Orchid' },
                    { id: 'dusk', label: 'Dusk' },
                  ] as Array<{ id: LiquidGlassTint; label: string }>
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={demoTint === t.id}
                    onClick={() => setDemoTint(t.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-mono transition-colors cursor-pointer border ${
                      demoTint === t.id
                        ? 'bg-[#712fff]/35 border-[#cfb8ff]/55 text-white'
                        : 'bg-white/[0.03] border-white/[0.08] text-[#efedfd]/60 hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative h-40 w-full overflow-hidden rounded-[14px] border border-white/[0.07] bg-[#030014] flex flex-col items-center justify-center gap-3">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-10 left-1/3 h-40 w-40 rounded-full bg-[#712fff]/35 blur-2xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-10 right-1/3 h-40 w-40 rounded-full bg-[#e59cff]/22 blur-2xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center gap-8 font-[var(--font-kanji)] text-6xl font-bold tracking-widest text-white/[0.10] select-none"
              >
                <span>鉄</span>
                <span>美</span>
                <span>極</span>
                <span>光</span>
              </div>

              <LiquidButton
                tint={demoTint}
                size="xl"
                data-testid="dev-liquid-glass-demo-btn"
                onClick={() => setDemoPressCount((c) => c + 1)}
                className="px-10"
              >
                <Sparkles className="w-4 h-4" />
                <span>Liquid Glass</span>
              </LiquidButton>

              <span className="relative z-10 text-[11px] font-mono tabular-nums text-[#efedfd]/55">
                {demoPressCount === 0
                  ? `Tint: ${demoTint} · Click or hold to test press animation`
                  : `Tint: ${demoTint} · Pressed ${demoPressCount}× (pseudo button — no action)`}
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
