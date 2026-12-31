import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Bug,
  Crosshair,
  Database,
  Download,
  Flame,
  History,
  Lock,
  MessagesSquare,
  PenTool,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  Upload,
  Zap,
} from 'lucide-react';
import { ALL_KANJI, KANJI_BY_STAGE, STAGE_METADATA, STAGE_ORDER } from '../../data/kanjiCatalog';
import { allRoutes as LIVING_ROUTES } from '../../data/livingPlans';
import { IMMERSION_SNIPPETS } from '../../data/livingImmersionData';
import { useColorMode } from '../../engine/colorMode';
import { lockDevMode, useDevModeUnlocked } from '../../engine/devAuth';
import { getFieldArchiveStats } from '../../engine/fieldArchiveEngine';
import { skill as livingSkill } from '../../engine/livingJapanese';
import {
  computeMasteryTelemetrySnapshot,
  MasteryRankProfile,
} from '../../engine/masteryRanks';
import {
  openEffectsEditor,
  updateEffectsRuntime,
  useProfile2Effects,
} from '../../engine/profile2EffectsStore';
import {
  getRescueCandidateReasons,
  getRescueWorkshopAvailability,
  RESCUE_CANDIDATE_REASON_LABELS,
} from '../../engine/specializedSmartEngine';
import {
  isKanjiAcquainted,
  isKanjiMode3Eligible,
  SPECIALIZED_UNLOCK_THRESHOLD,
} from '../../engine/scoring';
import { playSound } from '../../engine/soundEngine';
import { UiSkinId } from '../../engine/uiSkin';
import { GameMode, PlayerSaveData, StageNumber } from '../../types/kanji';
import type { LedgerEventV2 } from '../../types/lifelongProfile';
import { Mode2WorkspaceTab } from '../Mode2Workspace';
import type { ObservatoryMainTab } from '../observatory/ObservatoryStudio';
import { SkinSwitcherBar } from '../SkinSwitcherBar';
import { Profile2ButtonSandbox } from '../ui/ButtonSandboxPack';
import { DevOnlyPinModal } from '../ui/DevOnlyPinModal';
import { FlameButton, FlameHoverCard, FlameInteractiveTile } from '../ui/FlameButton';
import GlowingEffect from '../ui/GlowingEffect';
import {
  NeonKatakanaBottomEditor,
  NeonKatakanaTopBanner,
} from '../ui/NeonKatakanaSandbox';
import { AuraEvolutionSandbox } from '../ui/AuraEvolutionSandbox';
import { LiquidGlassSandbox } from '../ui/LiquidGlassSandbox';
import { SolarisMockSandbox } from '../ui/SolarisMockSandbox';
import { SoundLabPanel } from '../ui/SoundLabPanel';
import { WarpCarouselSandbox } from '../ui/WarpCarouselSandbox';
import {
  Profile2TelemetryStrip,
  TelemetryModalTab,
} from '../ui/Profile2TelemetryStrip';
import { ShaderAnimation } from '../ui/ShaderAnimation';
import { StageCompletionFlux } from '../ui/StageCompletionFlux';
import { TelemetryCommandModal } from '../ui/TelemetryCommandModal';

interface OgProfile2HubProps {
  save: PlayerSaveData;
  ledgerEvents?: readonly LedgerEventV2[];
  promotion?: (snapshot: ReturnType<typeof computeMasteryTelemetrySnapshot>) => React.ReactNode;
  selectedStage: StageNumber;
  onSelectStage: (stage: StageNumber) => void;
  onStartMode: (stage: StageNumber, mode: GameMode, roundCount: number) => void;
  onOpenMode2Workspace: (initialTab: Mode2WorkspaceTab) => void;
  onOpenLiving?: () => void;
  onOpenFieldArchive?: () => void;
  onOpenObservatory?: (tab?: ObservatoryMainTab) => void;
  onOpenVault?: () => void;
  onOpenFeedback?: () => void;
  onStartSpecialized: () => void;
  onOpenCodex: (focusChar?: string | null, initialTab?: 'kanji' | 'lexicon', stageFilter?: StageNumber | 0) => void;
  onOpenAuraShowcase: () => void;
  onOpenSessionHistory?: () => void;
  onPreviewRankUp?: (fromProfile: MasteryRankProfile, toProfile: MasteryRankProfile) => void;
  onExportSave: () => void;
  onImportSave: (jsonText: string) => boolean;
  onResetProgress: () => void;
  activeSkin: UiSkinId;
  onSelectSkin: (skin: UiSkinId) => void;
}

export function OgProfile2Hub({
  save,
  ledgerEvents = [],
  promotion,
  selectedStage,
  onSelectStage,
  onStartMode,
  onOpenMode2Workspace,
  onOpenLiving,
  onOpenFieldArchive,
  onOpenObservatory,
  onOpenVault,
  onOpenFeedback,
  onStartSpecialized,
  onOpenCodex,
  onOpenAuraShowcase,
  onOpenSessionHistory,
  onPreviewRankUp,
  onExportSave,
  onImportSave,
  onResetProgress,
  activeSkin,
  onSelectSkin,
}: OgProfile2HubProps) {
  const stageMeta = STAGE_METADATA[selectedStage];
  const { resolvedTheme } = useColorMode();
  const isLight = resolvedTheme === 'light';
  const devUnlocked = useDevModeUnlocked();
  const { state: effectsState } = useProfile2Effects();
  const shaderTuning = effectsState.shader[resolvedTheme];

  const [confirmReset, setConfirmReset] = useState(false);
  const [devOnlyOpen, setDevOnlyOpen] = useState(false);
  const [devTab, setDevTab] = useState<
    | 'evolution'
    | 'solaris_mock'
    | 'glass_refract'
    | 'warp'
    | 'sound'
    | 'buttons'
    | 'banner'
    | 'profiles'
  >('evolution');
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [telemetryTab, setTelemetryTab] = useState<TelemetryModalTab | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [shaderBurst, setShaderBurst] = useState<{ stage: StageNumber; key: number } | null>(null);
  const burstSeqRef = useRef(0);
  const burstTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (burstTimerRef.current !== null) {
        window.clearTimeout(burstTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!devUnlocked && devOnlyOpen) {
      setDevOnlyOpen(false);
    }
  }, [devUnlocked, devOnlyOpen]);

  // Always land cleanly at the top when switching between the Hub and the dedicated Dev page
  useEffect(() => {
    if (devUnlocked && devOnlyOpen) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [devUnlocked, devOnlyOpen]);

  // Allow Escape to exit the dedicated Dev page when not typing in an input
  useEffect(() => {
    if (!devUnlocked || !devOnlyOpen || pinModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const tag = (document.activeElement?.tagName ?? '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      playSound('modalClose');
      setDevOnlyOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [devUnlocked, devOnlyOpen, pinModalOpen]);

  const triggerSingleBurst = (st: StageNumber) => {
    burstSeqRef.current += 1;
    const nextKey = burstSeqRef.current;
    setShaderBurst({ stage: st, key: nextKey });
    if (burstTimerRef.current !== null) {
      window.clearTimeout(burstTimerRef.current);
    }
    const clearAfterMs = Math.max(
      450,
      Math.round(shaderTuning.durationMs / Math.max(0.3, shaderTuning.speed)) + 160
    );
    burstTimerRef.current = window.setTimeout(() => {
      setShaderBurst((curr) => (curr?.key === nextKey ? null : curr));
      burstTimerRef.current = null;
    }, clearAfterMs);
  };

  const handleStagePress = (st: StageNumber) => {
    playSound('stageSelect');
    onSelectStage(st);
    if (!shaderTuning.continuousLoop) {
      triggerSingleBurst(st);
    }
  };

  const handleDevOnlyClick = () => {
    if (!devUnlocked) {
      playSound('modalOpen');
      setPinModalOpen(true);
      return;
    }
    playSound(devOnlyOpen ? 'modalClose' : 'modalOpen');
    setDevOnlyOpen((open) => !open);
  };

  const handleCloseDevPage = () => {
    playSound('modalClose');
    setDevOnlyOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const { active: strugglingKanji, savedCount: savedRescueSentenceCount, unlocked: specializedUnlocked } = useMemo(
    () => getRescueWorkshopAvailability(ALL_KANJI, save),
    [save]
  );

  const telemetrySnapshot = useMemo(() => computeMasteryTelemetrySnapshot(save), [save]);

  const globalStats = {
    unlockedAuraTypes: telemetrySnapshot.unlockedAuraCount,
    acquainted: telemetrySnapshot.acquaintedCount,
  };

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
  const livingCompletedRoutes = useMemo(
    () => LIVING_ROUTES.filter((r) => livingSkill(save, r, 'transfer')?.complete).length,
    [save]
  );
  const livingImmersionRead = useMemo(
    () => IMMERSION_SNIPPETS.filter((s) => save.living?.items[`${s.id}/immersion`]?.complete).length,
    [save.living?.items]
  );
  const fieldStats = useMemo(() => getFieldArchiveStats(save), [save]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportSave(String(reader.result ?? ''));
      playSound(ok ? 'learned' : 'wrong');
      setImportNotice(ok ? 'Save file imported.' : 'Invalid save file format.');
      window.setTimeout(() => setImportNotice(null), 3500);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // DEDICATED FULL-PAGE DEV ONLY VAULT (PIN: 1101) — separate screen, never crowds the main Hub
  if (devUnlocked && devOnlyOpen) {
    return (
      <div
        data-testid="profile2-dev-only-panel"
        className={`min-h-screen w-full ${
          isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#030305] text-white'
        }`}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-28 space-y-5 animate-fade-up">
          {/* Dedicated Top Header Bar */}
          <header
            className={`flex flex-wrap items-center justify-between gap-3 pb-4 border-b ${
              isLight ? 'border-slate-200' : 'border-white/[0.1]'
            }`}
          >
            <div className="flex items-center gap-3">
              <button
                type="button"
                data-testid="dev-page-back-btn"
                data-sfx="custom"
                onClick={handleCloseDevPage}
                className={`squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 border text-xs font-medium cursor-pointer transition-colors ${
                  isLight
                    ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800'
                    : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/[0.14] text-[#e4e4e7] hover:text-white'
                }`}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Hub</span>
              </button>

              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg border border-[#38bdf8]/40 bg-[#0284c7]/15 flex items-center justify-center">
                  <Terminal className="w-4 h-4 text-[#38bdf8]" />
                </span>
                <div>
                  <div className="text-sm font-semibold tracking-tight">
                    Dev Only Vault
                  </div>
                  <div className={`text-[11px] ${isLight ? 'text-slate-500' : 'text-[#8994a9]'}`}>
                    Aura &amp; Flare Studio, UI Effects, Sandboxes &amp; Profiles · Press Esc to return
                  </div>
                </div>
              </div>
            </div>

            <div className="ml-auto flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => updateEffectsRuntime({ pickMode: true })}
                className="squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 border bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.12] text-xs text-[#e4e4e7] hover:text-white whitespace-nowrap cursor-pointer"
              >
                <Crosshair className="w-3.5 h-3.5 text-[#38bdf8]" />
                Inspect Box / Button
              </button>

              <button
                type="button"
                data-testid="open-glow-tuner-btn"
                onClick={() => openEffectsEditor('glow')}
                className="squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 border bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.12] text-xs text-[#e4e4e7] hover:text-white whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#dd7bbb]" />
                Tune Glow Border
              </button>

              <button
                type="button"
                data-testid="open-flame-tuner-btn"
                onClick={() => openEffectsEditor('flame')}
                className="squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 border bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.12] text-xs text-[#e4e4e7] hover:text-white whitespace-nowrap cursor-pointer"
              >
                <Flame className="w-3.5 h-3.5 text-[#ffaa81]" />
                Tune Hover Light
              </button>

              <button
                type="button"
                data-testid="open-shader-tuner-btn"
                onClick={() => openEffectsEditor('shader')}
                className="squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 border bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.12] text-xs text-[#e4e4e7] hover:text-white whitespace-nowrap cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Tune Shader Burst
              </button>

              <button
                type="button"
                data-sfx="custom"
                onClick={() => {
                  playSound('modalClose');
                  setDevOnlyOpen(false);
                  updateEffectsRuntime({ editorOpen: false, pickMode: false });
                  lockDevMode();
                }}
                className="squircle-btn inline-flex items-center gap-1 px-2.5 py-1.5 border bg-[#f43f5e]/10 hover:bg-[#f43f5e]/20 border-[#f43f5e]/30 text-xs text-[#fda4af] whitespace-nowrap cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                Lock Vault
              </button>
            </div>
          </header>

          {/* DEV ONLY WORKSPACE TABS */}
          <div
            role="tablist"
            aria-label="Dev Only tools"
            className={`flex flex-wrap items-center gap-1.5 p-1.5 rounded-[8px] border ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#08080b] border-white/[0.09]'
            }`}
          >
            {(
              [
                { id: 'evolution', label: 'Aura Evolution Card' },
                { id: 'solaris_mock', label: 'Aura & Flare Studio' },
                { id: 'glass_refract', label: 'Glass Refract' },
                { id: 'warp', label: '3D Warp Sandbox' },
                { id: 'sound', label: 'Sound Lab (50)' },
                { id: 'buttons', label: 'Button Sandbox' },
                { id: 'banner', label: 'Neon Banner' },
                { id: 'profiles', label: 'UI Profiles' },
              ] as const
            ).map((tab) => {
              const active = devTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`dev-tab-${tab.id}`}
                  data-sfx="custom"
                  onClick={() => {
                    playSound('uiClick');
                    setDevTab(tab.id);
                  }}
                  className={`px-3 py-1.5 rounded-[6px] text-xs font-medium cursor-pointer transition-all ${
                    active
                      ? isLight
                        ? 'bg-slate-900 text-white font-semibold shadow-sm'
                        : 'bg-white text-black font-semibold shadow-sm'
                      : isLight
                        ? 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
                        : 'text-[#a1a1aa] hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {devTab === 'evolution' && <AuraEvolutionSandbox />}

          {devTab === 'solaris_mock' && <SolarisMockSandbox />}

          {devTab === 'glass_refract' && <LiquidGlassSandbox />}

          {devTab === 'warp' && (
            <WarpCarouselSandbox
              save={save}
              onInspectKanji={(char) => onOpenCodex(char)}
            />
          )}

          {devTab === 'sound' && <SoundLabPanel />}

          {devTab === 'buttons' && <Profile2ButtonSandbox />}

          {devTab === 'banner' && <NeonKatakanaBottomEditor />}

          {devTab === 'profiles' && (
            <div className="space-y-3">
              <div
                className={`rounded-[8px] border p-4 flex flex-wrap items-center justify-between gap-3 ${
                  isLight ? 'bg-white border-slate-200' : 'bg-[#08080b] border-white/[0.09]'
                }`}
              >
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#8994a9]">
                    UI Skin Profiles &amp; Checkpoints
                  </div>
                  <div className="text-xs font-semibold text-white mt-0.5">
                    Switch active UI profile or jump into any saved Black Shader snapshot
                  </div>
                </div>
                <SkinSwitcherBar activeSkin={activeSkin} onSelectSkin={onSelectSkin} />
              </div>

              <div
                className={`rounded-[8px] border p-4 flex flex-wrap items-center justify-between gap-3 ${
                  isLight ? 'bg-white border-slate-200' : 'bg-[#08080b] border-white/[0.09]'
                }`}
              >
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#8994a9]">
                    Legacy Archive · Deprecated Mode 2
                  </div>
                  <div className="text-xs text-[#9aa5ba] mt-0.5">
                    Retired prototype mode preserved strictly for historical save inspection. Excluded from active proficiency.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenMode2Workspace('play')}
                  className="px-3 py-1.5 rounded-lg border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.08] text-xs font-mono text-[#a1a1aa] hover:text-white cursor-pointer"
                >
                  Inspect Legacy Mode 2
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="og-profile-2-hub"
      className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 pb-28 animate-fade-up"
    >
      {/* HERO TOP BANNER: Seamless Learned Kanji & Words Neon Banner + Kurogane Menu + Sound & Theme Toggles */}
      <NeonKatakanaTopBanner
        save={save}
        unlockedAuraTypes={globalStats.unlockedAuraTypes}
        activeSkin={activeSkin}
        onSelectSkin={onSelectSkin}
        onOpenCodex={onOpenCodex}
        onOpenAuraShowcase={onOpenAuraShowcase}
        onOpenSessionHistory={onOpenSessionHistory}
        onOpenDevPage={handleDevOnlyClick}
      />

      {/* INTERACTIVE CYBERPUNK TELEMETRY COMMAND STRIP */}
      <Profile2TelemetryStrip
        snapshot={telemetrySnapshot}
        dailyStreak={save.dailyStreak}
        save={save}
        ledgerEvents={ledgerEvents}
        onOpenObservatory={onOpenObservatory}
        onOpenTab={(tab) => {
          playSound('modalOpen');
          setTelemetryTab(tab);
        }}
      />

      {promotion?.(telemetrySnapshot)}

      {/* REDESIGNED CYBERPUNK TACTICAL RESCUE BANNER (Specialized Lesson Ready) */}
      {specializedUnlocked && (
        <div
          data-testid="specialized-lesson-banner"
          className={`relative mb-5 squircle-panel p-4 sm:p-5 overflow-visible animate-fade-up ${
            isLight ? 'border-amber-300/80' : 'border-white/[0.12]'
          }`}
        >
          <GlowingEffect targetId="specialized-banner" targetLabel="Specialized Lesson" />

          {/* Razor-thin Amber-Rose Neon Laser Accent Top Edge */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-5 right-5 h-[1.5px]"
            style={{
              background:
                'linear-gradient(90deg, transparent, #f59e0b, #fb7185, #f59e0b, transparent)',
            }}
          />

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              {/* Glowing Tactical Pulse Emblem */}
              <div
                className={`relative w-11 h-11 rounded-[8px] border flex items-center justify-center shrink-0 mt-0.5 ${
                  isLight
                    ? 'bg-amber-50 border-amber-300 text-amber-600'
                    : 'bg-[#f59e0b]/12 border-[#f59e0b]/40 text-[#fbbf24]'
                }`}
                style={
                  !isLight
                    ? { boxShadow: '0 0 22px -6px rgba(245, 158, 11, 0.55)' }
                    : undefined
                }
              >
                <Zap className="w-5 h-5 fill-current" />
                <span
                  aria-hidden="true"
                  className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#fb7185] animate-pulse"
                />
              </div>

              <div className="min-w-0 space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-[0.14em] font-bold border ${
                      isLight
                        ? 'bg-rose-50 border-rose-200 text-rose-700'
                        : 'bg-[#fb7185]/14 border-[#fb7185]/35 text-[#fda4af]'
                    }`}
                  >
                    {strugglingKanji.length} flagged for review
                  </span>
                  <span
                    className={`text-[10px] font-mono ${
                      isLight ? 'text-slate-500' : 'text-[#8994a9]'
                    }`}
                  >
                    {savedRescueSentenceCount > 0
                      ? `${savedRescueSentenceCount} saved sentence${savedRescueSentenceCount === 1 ? '' : 's'}`
                      : 'Practice and timed Blitz'}
                  </span>
                </div>

                <h2
                  className={`font-[var(--font-display)] text-base sm:text-lg font-bold tracking-tight ${
                    isLight ? 'text-slate-900' : 'text-white'
                  }`}
                >
                  AI.RI Rescue Workshop
                </h2>

                {/* Interactive Clickable Flagged Kanji Chips */}
                <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                  {strugglingKanji.slice(0, 8).map((k) => (
                    <button
                      key={k.char}
                      type="button"
                      title={getRescueCandidateReasons(k.char, save).map((reason) => RESCUE_CANDIDATE_REASON_LABELS[reason]).join(' · ')}
                      onClick={() => {
                        playSound('modalOpen');
                        onOpenCodex(k.char, 'kanji');
                      }}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] border text-xs font-[var(--font-kanji)] transition-colors cursor-pointer ${
                        isLight
                          ? 'bg-white hover:bg-amber-50 border-slate-200 text-slate-900'
                          : 'bg-black/65 hover:bg-white/10 border-white/[0.12] text-white'
                      }`}
                      lang="ja"
                    >
                      <span>{k.char}</span>
                      <span
                        className={`text-[10px] font-sans ${
                          isLight ? 'text-slate-500' : 'text-[#a1a1aa]'
                        }`}
                      >
                        {k.meaning}
                      </span>
                    </button>
                  ))}
                  {strugglingKanji.length > 8 && (
                    <span className="text-[11px] font-mono text-[#8994a9] ml-0.5">
                      +{strugglingKanji.length - 8} more
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="shrink-0">
              <FlameInteractiveTile
                pill
                track2D={false}
                data-testid="start-specialized-btn"
                data-sfx="custom"
                targetId="btn-start-specialized"
                targetLabel="Start Specialized Button"
                onClick={() => {
                  playSound('stageSelect');
                  onStartSpecialized();
                }}
                wrapperClassName="w-full md:w-auto"
                className="px-5 py-3 text-xs sm:text-sm font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>Open Rescue Workshop</span>
              </FlameInteractiveTile>
            </div>
          </div>
        </div>
      )}

      {/* Main Split Workspace: Stage Selector (Left) + Sticky Stage Mode Deck (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: 6 Balanced Official Jōyō Stages + ★ Frontier Bonus */}
        <div className="lg:col-span-5 flex flex-col gap-2" role="tablist" aria-label="Difficulty stages">
          <div className="flex items-center justify-between gap-2 text-xs text-[#8f99ad]">
            <span className="truncate">Stages · {ALL_KANJI.length.toLocaleString()} Kanji (6 Jōyō + ★)</span>
            <button
              type="button"
              data-testid="profile2-browse-stage-kanji"
              onClick={() => onOpenCodex(null, 'kanji', selectedStage)}
              className="text-[11px] font-mono text-[#7dd3fc] hover:text-white hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Browse {STAGE_METADATA[selectedStage].shortCode} ↗
            </button>
          </div>

          {STAGE_ORDER.map((st) => {
            const meta = STAGE_METADATA[st];
            const stats = stageStats[st];
            const isSelected = selectedStage === st;
            const isBursting = shaderBurst?.stage === st;
            const isContinuous = !isBursting && isSelected && shaderTuning.continuousLoop;
            const isShaderPlaying = isBursting || isContinuous;

            return (
              <button
                key={st}
                type="button"
                role="tab"
                data-sfx="custom"
                aria-selected={isSelected}
                data-testid={`profile2-stage-btn-${st}`}
                onClick={() => handleStagePress(st)}
                className={`squircle-card squircle-card-interactive relative w-full p-3.5 text-left cursor-pointer ${
                  isSelected ? 'opacity-100' : 'opacity-85 hover:opacity-100'
                }`}
              >
                <GlowingEffect targetId={`stage-${st}`} targetLabel={meta.title} />

                {/* Live Tunable Chromatic Cell Shader */}
                {isShaderPlaying && (
                  <span
                    key={isBursting ? `burst-${shaderBurst.key}` : `continuous-${st}`}
                    data-testid={`profile2-stage-shader-${st}`}
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-[inherit] ${
                      resolvedTheme === 'dark' && shaderTuning.blendMode === 'screen' ? 'mix-blend-screen' : ''
                    }`}
                    style={{ opacity: shaderTuning.opacity }}
                  >
                    <ShaderAnimation
                      variant="explosive"
                      tuning={shaderTuning}
                      lightMode={resolvedTheme === 'light'}
                      oneShot={isBursting}
                      className="w-full h-full"
                    />
                  </span>
                )}

                <div
                  className={`relative z-10 ${
                    isShaderPlaying && resolvedTheme === 'dark'
                      ? 'drop-shadow-[0_1px_6px_rgba(0,0,0,0.98)]'
                      : ''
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

                  <StageCompletionFlux
                    stage={st}
                    acquainted={stats.acquainted}
                    seen={stats.seen}
                    total={stats.total}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {/* Right: Sticky Organized Stage Training Deck (Core Forge + 2×2 Symmetrical Mode Grid) */}
        <div className="relative lg:col-span-7 lg:sticky lg:top-5 squircle-panel p-5 sm:p-6 flex flex-col gap-4">
          <GlowingEffect targetId="stage-deck" targetLabel="Main Stage Panel" />

          <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-white/[0.08]">
            <div className="min-w-0">
              <div className="text-xs text-[#9aa5ba]">
                {stageMeta.strokeProfile} · {activeStats.total} Kanji
              </div>
              <h2 className="font-[var(--font-display)] text-xl sm:text-2xl font-semibold text-white mt-0.5">
                {stageMeta.title}
              </h2>
            </div>

            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-white/[0.10] bg-white/[0.03] text-[11px] font-mono tabular-nums text-[#a1a1aa] shrink-0">
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: stageMeta.accentHex }} />
              <span>
                {activeStats.seen}/{activeStats.total} seen ·{' '}
                <strong className="text-[#68e6b0]">{activeStats.acquainted} acq</strong>
              </span>
            </div>
          </div>

          {/* SECTION 1: CORE FORGE (Mode 1 Primary Hero Card) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.16em] text-[#7c869b] px-0.5">
              <span>Core Recognition &amp; かな Forge</span>
              <span className="tabular-nums text-[#9aa5ba]">
                {activeStats.seen}/{activeStats.total} seen
              </span>
            </div>

            <FlameHoverCard
              targetId="mode-1"
              targetLabel="Mode 1 · Meaning"
              className="profile2-outline-box rounded-[18px] bg-[#131722] border border-[#e05246]/30 p-4 sm:p-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <Flame className="w-4 h-4 text-[#e05246] shrink-0" />
                    <h3 className="font-[var(--font-display)] text-base sm:text-lg font-semibold text-white">
                      Mode 1 · Kanji &amp; かな Forge
                    </h3>
                  </div>
                  <p className="text-xs sm:text-[13px] text-[#9aa5ba] leading-relaxed">
                    Adaptive FSRS sessions with English &amp; Hiragana reading tracks, Hick–Hyman speed par, AI.RI coaching, and the{' '}
                    <span className="text-[#f5d076] font-medium">Golden Active Recall Forge</span>.
                  </p>
                </div>

                <div className="shrink-0">
                  <FlameButton
                    text="Start Mode 1"
                    dataStart
                    targetId="btn-start-mode1"
                    targetLabel="Start Mode 1 Button"
                    onClick={() => {
                      playSound('modeLaunch');
                      onStartMode(selectedStage, 'mode1', stageMeta.defaultRounds);
                    }}
                  />
                </div>
              </div>
            </FlameHoverCard>
          </div>

          {/* SECTION 2: AI.RI ACTIVE STUDIOS (Living Japanese & Field Archive — Replaces Retired Mode 2) */}
          <div className="space-y-2">
            <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#7c869b] px-0.5">
              AI.RI Active Studios · Sentence Craft &amp; Real-World Immersion
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
              <FlameHoverCard
                targetId="living-japanese-card"
                targetLabel="Living Japanese Studio"
                className="profile2-outline-box rounded-[18px] bg-[#121620] border border-[#7dd3fc]/25 p-4 h-full"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-[var(--font-display)] text-[14.5px] font-semibold text-white flex items-center gap-1.5 min-w-0 flex-wrap">
                      <MessagesSquare className="w-4 h-4 text-[#7dd3fc] shrink-0" />
                      <span>Living Japanese</span>
                      <span className="font-[var(--font-jp)] text-[10.5px] text-[#7dd3fc]/85 shrink-0" lang="ja">
                        生きた日本語
                      </span>
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-[#38bdf8]/12 border border-[#38bdf8]/35 text-[10px] font-mono text-[#7dd3fc] tabular-nums shrink-0">
                      {livingCompletedRoutes}/{LIVING_ROUTES.length}
                    </span>
                  </div>
                  <p className="text-xs text-[#9aa5ba] leading-relaxed">
                    Magnetic sentence craft, Grammar Lab, i+1 Immersion Feed, and AI.RI native-voiced situational coaching.
                  </p>
                  <div className="text-[11px] text-[#8fa4c6] font-mono tabular-nums">
                    {livingImmersionRead}/{IMMERSION_SNIPPETS.length} immersion read · {globalStats.acquainted} kanji synced
                  </div>
                </div>

                <FlameInteractiveTile
                  pill
                  track2D={false}
                  data-testid="living-open"
                  data-sfx="custom"
                  targetId="btn-open-living"
                  targetLabel="Open Living Japanese Studio"
                  onClick={() => {
                    playSound('modeLaunch');
                    onOpenLiving?.();
                  }}
                  wrapperClassName="w-full"
                  className="w-full py-2.5 px-4 text-xs font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer"
                >
                  <span>Open Living Studio</span>
                </FlameInteractiveTile>
              </FlameHoverCard>

              <FlameHoverCard
                targetId="field-archive-card"
                targetLabel="Field Archive Studio"
                className="profile2-outline-box rounded-[18px] bg-[#121620] border border-[#c084fc]/25 p-4 h-full"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-[var(--font-display)] text-[15px] font-semibold text-white flex items-center gap-1.5 min-w-0">
                      <BookOpen className="w-4 h-4 text-[#c084fc] shrink-0" />
                      <span className="truncate">Field Archive</span>
                      <span className="font-[var(--font-jp)] text-[11px] text-[#c084fc]/85 shrink-0" lang="ja">
                        言葉の採集
                      </span>
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-[#a855f7]/14 border border-[#c084fc]/35 text-[10px] font-mono text-[#e9d5ff] tabular-nums shrink-0">
                      {fieldStats.due} due
                    </span>
                  </div>
                  <p className="text-xs text-[#9aa5ba] leading-relaxed">
                    Paste real news, X posts, and reading encounters into your personal FSRS specimen desk with AI.RI.
                  </p>
                  <div className="text-[11px] text-[#b4a3d8] font-mono tabular-nums">
                    {fieldStats.total} specimens · {fieldStats.mastered} mastered · {fieldStats.kanjiBridged} kanji linked
                  </div>
                </div>

                <FlameInteractiveTile
                  pill
                  track2D={false}
                  data-testid="field-archive-open"
                  data-sfx="custom"
                  targetId="btn-open-field-archive"
                  targetLabel="Open Field Archive Studio"
                  onClick={() => {
                    playSound('modeLaunch');
                    onOpenFieldArchive?.();
                  }}
                  wrapperClassName="w-full"
                  className="w-full py-2.5 px-4 text-xs font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer"
                >
                  <span>Open Field Archive</span>
                </FlameInteractiveTile>
              </FlameHoverCard>
            </div>
          </div>

          {/* SECTION 3: MASTERY & CALLIGRAPHY ARENAS (Symmetrical 2-Col Row: Mode 3 & Mode 4!) */}
          <div className="space-y-2">
            <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#7c869b] px-0.5">
              Mastery Trials &amp; Calligraphy Dojo
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
              {/* MODE 3: KIWAMI MASTERY CRUCIBLE */}
              <FlameHoverCard
                targetId="mode-3"
                targetLabel="Mode 3 · Kiwami Trial"
                className="profile2-outline-box rounded-[18px] bg-[#131722] border border-[#d9a441]/30 p-4 h-full"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-[var(--font-display)] text-[14.5px] font-semibold text-[#f3cf7c] flex items-center gap-1.5 min-w-0">
                      <Award className="w-4 h-4 text-[#d9a441] shrink-0" />
                      <span className="whitespace-nowrap">Mode 3 · Kiwami 「極」</span>
                    </h3>
                    {!mode3Unlocked ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/[0.10] text-[10px] font-mono text-[#8d98ad] shrink-0">
                        <Lock className="w-2.5 h-2.5" />
                        Locked
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-[#d9a441]/15 border border-[#d9a441]/40 text-[10px] font-mono text-[#f5d076] shrink-0">
                        {activeStats.mastered} sealed
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#9aa5ba] leading-relaxed">
                    3-phase endgame trial testing Reading Shifts, Blind Stroke Craft, and Zero-Aid Synthesis.
                  </p>
                  <div data-testid="mode3-eligibility-summary" className="text-[11px] text-[#9a8d6b] font-mono tabular-nums">
                    {allEligibleSealed
                      ? `All eligible kanji sealed · ${activeStats.mastered} mastered`
                      : mode3Unlocked
                        ? `${activeStats.unsealedEligible} eligible · ${activeStats.mastered} mastered`
                        : 'Requires ≥85% Mode 1 & ≥2 Living/Field/Blind context'}
                  </div>
                </div>

                {mode3Unlocked ? (
                  <FlameInteractiveTile
                    pill
                    track2D={false}
                    data-testid="enter-mode3-btn"
                    data-sfx="custom"
                    targetId="btn-enter-mode3"
                    targetLabel="Enter Kiwami Trial Button"
                    onClick={() => {
                      playSound('modeLaunch');
                      onStartMode(
                        selectedStage,
                        'mode3',
                        Math.min(5, allEligibleSealed ? activeStats.mode3Ready : activeStats.unsealedEligible)
                      );
                    }}
                    wrapperClassName="w-full"
                    className="w-full py-2.5 px-4 text-xs font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer"
                  >
                    <span>{allEligibleSealed ? 'Replay Kiwami Trial' : 'Enter Kiwami Trial'}</span>
                  </FlameInteractiveTile>
                ) : (
                  <button
                    type="button"
                    data-testid="enter-mode3-btn"
                    disabled
                    className="relative squircle-btn w-full py-2.5 px-4 text-xs font-semibold uppercase tracking-wider bg-[#232836] text-[#c7d0e0] opacity-40 whitespace-nowrap cursor-default"
                  >
                    <GlowingEffect targetId="btn-enter-mode3" targetLabel="Enter Kiwami Trial Button" />
                    Locked
                  </button>
                )}
              </FlameHoverCard>

              {/* MODE 4: FUDE CALLIGRAPHY DOJO 「筆道場」 */}
              <FlameHoverCard
                targetId="mode-4-fude-dojo"
                targetLabel="Mode 4 · Fude Calligraphy Dojo"
                className="profile2-outline-box rounded-[18px] bg-[#131722] border border-[#e63946]/35 p-4 h-full"
              >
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

                <FlameInteractiveTile
                  pill
                  track2D={false}
                  data-testid="enter-fude-dojo-btn"
                  data-sfx="custom"
                  targetId="btn-enter-fude-dojo"
                  targetLabel="Enter Fude Dojo Button"
                  onClick={() => {
                    playSound('modeLaunch');
                    onStartMode(selectedStage, 'fude_dojo', 10);
                  }}
                  wrapperClassName="w-full"
                  className="w-full py-2.5 px-4 text-xs font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer"
                >
                  <span>Enter Fude Dojo 筆</span>
                </FlameInteractiveTile>
              </FlameHoverCard>
            </div>
          </div>
        </div>
      </div>

      {/* Clean Quiet Footer (Local Data + Password-Locked Dev Only Vault) */}
      <footer className="mt-6 pt-4 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-4 text-xs text-[#7c869b]">
        <div>
          All progress saves automatically in your browser. Press Enter to open Mode 1 anytime.
          {!specializedUnlocked && strugglingKanji.length > 0 && (
            <span className="ml-2.5 text-[#d9a441] font-mono tabular-nums">
              · Focus tracker {strugglingKanji.length}/{SPECIALIZED_UNLOCK_THRESHOLD} toward Rescue Workshop
            </span>
          )}
          {importNotice && <span className="ml-3 text-[#68e6b0]">{importNotice}</span>}
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {onOpenSessionHistory && (
            <button
              type="button"
              data-testid="hub-open-session-history-btn"
              data-sfx="custom"
              onClick={() => {
                playSound('modalOpen');
                onOpenSessionHistory();
              }}
              className="squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#38bdf8]/10 hover:bg-[#38bdf8]/18 border border-[#38bdf8]/30 text-[#7dd3fc] hover:text-white whitespace-nowrap cursor-pointer transition-colors"
            >
              <History className="w-3.5 h-3.5 text-[#38bdf8]" />
              <span>
                Session History ({save.sessions.length}
                {(save.living?.history.length ?? 0) > 0 ? ` · ${save.living!.history.length} Living` : ''})
              </span>
            </button>
          )}

          {onOpenFeedback && (
            <button
              type="button"
              data-testid="hub-open-feedback-btn"
              onClick={onOpenFeedback}
              className="squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.1] text-[#cbd5e1] hover:text-white whitespace-nowrap cursor-pointer"
            >
              <Bug className="w-3.5 h-3.5 text-[#38bdf8]" />
              Feedback Studio
            </button>
          )}

          {onOpenVault && (
            <button
              type="button"
              data-testid="hub-open-vault-btn"
              onClick={onOpenVault}
              className="squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.1] text-[#cbd5e1] hover:text-white whitespace-nowrap cursor-pointer"
            >
              <Database className="w-3.5 h-3.5 text-[#34d399]" />
              Profile Vault
            </button>
          )}

          <button
            type="button"
            onClick={onExportSave}
            className="squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] text-[#a7b2c6] hover:text-white whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Save
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] text-[#a7b2c6] hover:text-white whitespace-nowrap cursor-pointer"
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
              className="squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/[0.04] hover:bg-[#f06464]/15 border border-white/[0.07] text-[#a7b2c6] hover:text-[#f06464] whitespace-nowrap cursor-pointer"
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
                data-keep-white="true"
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

      {/* DEV ONLY 4-DIGIT PIN VAULT MODAL (Passcode: 1101) */}
      {pinModalOpen && (
        <DevOnlyPinModal
          onUnlocked={() => {
            setPinModalOpen(false);
            setDevOnlyOpen(true);
          }}
          onClose={() => setPinModalOpen(false)}
        />
      )}

      {/* 4-TAB INTERACTIVE MASTERY & TELEMETRY COMMAND MODAL */}
      {telemetryTab && (
        <TelemetryCommandModal
          initialTab={telemetryTab}
          snapshot={telemetrySnapshot}
          dailyStreak={save.dailyStreak}
          selectedStage={selectedStage}
          onClose={() => {
            playSound('modalClose');
            setTelemetryTab(null);
          }}
          onOpenCodex={onOpenCodex}
          onOpenAuraShowcase={onOpenAuraShowcase}
          onSelectStage={onSelectStage}
          onStartMode3={(st) => {
            const stInfo = stageStats[st];
            const rounds = Math.max(
              1,
              Math.min(5, stInfo.unsealedEligible || stInfo.mode3Ready)
            );
            onStartMode(st, 'mode3', rounds);
          }}
          onPreviewRankUp={(fromProfile, toProfile) => {
            onPreviewRankUp?.(fromProfile, toProfile);
          }}
        />
      )}
    </div>
  );
}
