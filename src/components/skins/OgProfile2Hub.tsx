import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Compass,
  Crosshair,
  Database,
  Download,
  Flame,
  Hammer,
  Layers,
  Lock,
  MessageSquare,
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
import { ALL_IMMERSION_ENCOUNTERS } from '../../data/livingImmersionAcademy';
import { SENTENCE_FORGE_CHALLENGES } from '../../data/livingConjugationCurriculum';
import { LIVING_SENSE_LEXICON } from '../../data/livingSenseLexicon';
import { summarizeConjugationProgress } from '../../engine/livingConjugationForge';
import { summarizeKanaScriptMastery } from '../../engine/mode1KanaEngine';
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
import type { ActiveLaunchTarget, LedgerEventV2 } from '../../types/lifelongProfile';
import { Mode2WorkspaceTab } from '../Mode2Workspace';
import type { ObservatoryMainTab } from '../observatory/ObservatoryStudio';
import { SkinSwitcherBar } from '../SkinSwitcherBar';
import { Profile2ButtonSandbox } from '../ui/ButtonSandboxPack';
import { DevOnlyPinModal } from '../ui/DevOnlyPinModal';
import { FlameHoverCard, FlameInteractiveTile } from '../ui/FlameButton';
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

interface OgProfile2HubProps {
  save: PlayerSaveData;
  ledgerEvents?: readonly LedgerEventV2[];
  onLaunchActiveTarget?: (target: ActiveLaunchTarget) => void;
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
  onLaunchActiveTarget,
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
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

  const handleStagePress = (st: StageNumber) => {
    playSound('stageSelect');
    onSelectStage(st);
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
  const fudeGraduatedCount = useMemo(
    () => Object.values(save.progress).filter((p) => (p.writingBlindExamPasses ?? 0) > 0).length,
    [save.progress]
  );
  const livingCompletedRoutes = useMemo(
    () => LIVING_ROUTES.filter((r) => livingSkill(save, r, 'transfer')?.complete).length,
    [save]
  );
  const livingImmersionRead = useMemo(
    () => ALL_IMMERSION_ENCOUNTERS.filter((s) => save.living?.items[`${s.id}/immersion`]?.complete).length,
    [save.living?.items]
  );
  const fieldStats = useMemo(() => getFieldArchiveStats(save), [save]);
  const conjSummary = useMemo(() => summarizeConjugationProgress(save), [save]);
  const verifiedSensesCount = useMemo(
    () => Object.values(save.living?.learnedSenses ?? {}).filter((v) => v.cleanPasses > 0).length,
    [save.living?.learnedSenses]
  );
  const verifiedParticleChecks = Object.keys(save.living?.grammar?.quizzes ?? {}).length;
  const savedAiriChatsCount = save.airiConversations?.length ?? 0;
  const hiraMastery = useMemo(
    () => summarizeKanaScriptMastery('hiragana', save.kanaProgress),
    [save.kanaProgress]
  );
  const kataMastery = useMemo(
    () => summarizeKanaScriptMastery('katakana', save.kanaProgress),
    [save.kanaProgress]
  );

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
      className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 pb-36 animate-fade-up"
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

      {/* DAILY STUDY PULSE & LIVE ACTIVITY FEED */}
      {promotion?.(telemetrySnapshot)}

      {/* UNIFIED FULL-WIDTH INTERACTIVE GAME MODES SHOWCASE (12 Equal Boxes, Zero Color Lines, Zero Global Lumen) */}
      <section className="space-y-4 mt-1">
        {/* Clean Section Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-0.5">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="font-[var(--font-display)] text-lg sm:text-xl font-semibold text-white tracking-tight">
              Interactive Arenas
            </h2>
            <span className="font-[var(--font-jp)] text-xs text-[#7dd3fc]/85" lang="ja">
              鍛錬道場
            </span>
            <span className="px-2.5 py-0.5 rounded-full border border-white/[0.09] bg-white/[0.03] text-[10.5px] font-mono tabular-nums text-[#9aa5ba]">
              {telemetrySnapshot.seenCount.toLocaleString()}/{ALL_KANJI.length.toLocaleString()} kanji seen ·{' '}
              <strong className="text-[#68e6b0]">{globalStats.acquainted}</strong> acq
            </span>
          </div>
        </div>

        {/* SYMMETRICAL 3×4 INTERACTIVE GAME-MODE BOXES — EVERY MODE HAS ITS OWN EQUAL INTERACTIVE PANEL */}
        <div
          data-testid="hub-interactive-modes-grid"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          {/* 1. KANJI FORGE (renamed Mode 1 — equal interactive box like every other mode) */}
          <FlameHoverCard
            targetId="mode-1"
            targetLabel="Kanji Forge"
            className="relative profile2-outline-box rounded-[18px] bg-[#141013] border border-[#e05246]/28 hover:border-[#e05246]/60 p-4 sm:p-5 h-full flex flex-col justify-between gap-4 transition-all overflow-hidden"
          >
            <GlowingEffect targetId="box-kanji-forge" targetLabel="Kanji Forge Box" />
            <div className="relative z-10 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-[var(--font-display)] text-[15px] font-bold text-white flex items-center gap-1.5 min-w-0">
                  <Flame className="w-4 h-4 text-[#e05246] shrink-0" />
                  <span className="truncate">Kanji Forge</span>
                </h3>
                <button
                  type="button"
                  onClick={() => onOpenCodex(null, 'kanji', selectedStage)}
                  className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-mono bg-[#e05246]/15 border border-[#e05246]/35 text-[#fecaca] hover:text-white shrink-0 tabular-nums cursor-pointer"
                >
                  <span>{activeStats.acquainted}/{activeStats.total}</span>
                  <ArrowUpRight className="w-2.5 h-2.5" />
                </button>
              </div>
              <div className="font-[var(--font-jp)] text-[11px] text-[#fda4af]/85" lang="ja">
                漢字鍛錬 · FSRS Recognition, Typing Recall &amp; Discovery
              </div>
              <p className="text-xs text-[#9aa5ba] leading-relaxed">
                Adaptive kanji mastery with round-first typing recall, stress-free Discovery, and session Lumen hints.
              </p>
              <div className="flex flex-wrap items-center gap-1 pt-0.5">
                {STAGE_ORDER.map((st) => {
                  const meta = STAGE_METADATA[st];
                  const active = selectedStage === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      title={`${meta.title} (${stageStats[st].acquainted}/${stageStats[st].total} acq)`}
                      onClick={() => handleStagePress(st)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition-all cursor-pointer ${
                        active
                          ? 'bg-white text-black border-white font-bold'
                          : 'bg-white/[0.03] hover:bg-white/[0.09] border-white/[0.09] text-[#9aa5ba] hover:text-white'
                      }`}
                    >
                      {meta.shortCode}
                    </button>
                  );
                })}
                {onLaunchActiveTarget && (
                  <button
                    type="button"
                    data-testid="hub-launch-discovery"
                    onClick={() => {
                      playSound('modeLaunch');
                      onLaunchActiveTarget({
                        kind: 'mode1',
                        stage: selectedStage,
                        script: 'kanji',
                        difficulty: 'discovery',
                      });
                    }}
                    className="ml-auto px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#67e8f9]/12 hover:bg-[#67e8f9]/25 border border-[#67e8f9]/40 text-[#cffafe] cursor-pointer transition-all"
                  >
                    Discovery
                  </button>
                )}
              </div>
            </div>
            <FlameInteractiveTile
              pill
              track2D={false}
              data-testid="hub-open-kanji-forge"
              data-start="true"
              data-sfx="custom"
              targetId="btn-start-mode1"
              targetLabel="Enter Kanji Forge"
              onClick={() => {
                playSound('modeLaunch');
                onStartMode(selectedStage, 'mode1', stageMeta.defaultRounds);
              }}
              wrapperClassName="w-full relative z-10"
              className="w-full py-2.5 px-4 text-xs font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer"
            >
              <span>Enter Kanji Forge</span>
            </FlameInteractiveTile>
          </FlameHoverCard>

          {/* 2. HIRAGANA (Dedicated playable mode box in the main menu) */}
          <FlameHoverCard
            targetId="card-hiragana-forge"
            targetLabel="Hiragana"
            className="relative profile2-outline-box rounded-[18px] bg-[#0b131d] border border-[#38bdf8]/28 hover:border-[#38bdf8]/60 p-4 sm:p-5 h-full flex flex-col justify-between gap-4 transition-all overflow-hidden"
          >
            <GlowingEffect targetId="box-hiragana" targetLabel="Hiragana Box" />
            <div className="relative z-10 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-[var(--font-display)] text-[15px] font-bold text-white flex items-center gap-1.5 min-w-0">
                  <span className="font-[var(--font-jp)] text-base text-[#38bdf8] leading-none shrink-0" lang="ja">あ</span>
                  <span className="truncate">Hiragana</span>
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[#38bdf8]/15 border border-[#38bdf8]/35 text-[#bae6fd] shrink-0 tabular-nums">
                  {hiraMastery.seen}/{hiraMastery.total} seen
                </span>
              </div>
              <div className="font-[var(--font-jp)] text-[11px] text-[#7dd3fc]/85" lang="ja">
                ひらがな鍛錬 · Gojuon, Voiced, Yoon &amp; Sentences
              </div>
              <p className="text-xs text-[#9aa5ba] leading-relaxed">
                Master core hiragana, visual-twin pairs (ぬ/め, わ/れ/ね), adaptive typing recall, and readiness-gated starter sentences.
              </p>
            </div>
            <FlameInteractiveTile
              pill
              track2D={false}
              data-testid="hub-launch-hiragana"
              data-sfx="custom"
              targetId="btn-open-hiragana"
              targetLabel="Enter Hiragana"
              onClick={() => {
                playSound('modeLaunch');
                onLaunchActiveTarget?.({ kind: 'mode1', stage: selectedStage, script: 'hiragana' });
              }}
              wrapperClassName="w-full relative z-10"
              className="w-full py-2.5 px-4 text-xs font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer"
            >
              <span>Enter Hiragana</span>
            </FlameInteractiveTile>
          </FlameHoverCard>

          {/* 3. KATAKANA (Dedicated playable mode box in the main menu) */}
          <FlameHoverCard
            targetId="card-katakana-forge"
            targetLabel="Katakana"
            className="relative profile2-outline-box rounded-[18px] bg-[#160f19] border border-[#f472b6]/28 hover:border-[#f472b6]/60 p-4 sm:p-5 h-full flex flex-col justify-between gap-4 transition-all overflow-hidden"
          >
            <GlowingEffect targetId="box-katakana" targetLabel="Katakana Box" />
            <div className="relative z-10 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-[var(--font-display)] text-[15px] font-bold text-white flex items-center gap-1.5 min-w-0">
                  <span className="font-[var(--font-jp)] text-base text-[#f472b6] leading-none shrink-0" lang="ja">ア</span>
                  <span className="truncate">Katakana</span>
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[#f472b6]/15 border border-[#f472b6]/35 text-[#fbcfe8] shrink-0 tabular-nums">
                  {kataMastery.seen}/{kataMastery.total} seen
                </span>
              </div>
              <div className="font-[var(--font-jp)] text-[11px] text-[#f9a8d4]/85" lang="ja">
                カタカナ鍛錬 · Loanwords, ー Long Vowels &amp; Twins
              </div>
              <p className="text-xs text-[#9aa5ba] leading-relaxed">
                Conquer katakana look-alikes (シ/ツ/ン/ソ), extended loanword glides, active recall typing, and practical loanword sentences.
              </p>
            </div>
            <FlameInteractiveTile
              pill
              track2D={false}
              data-testid="hub-launch-katakana"
              data-sfx="custom"
              targetId="btn-open-katakana"
              targetLabel="Enter Katakana"
              onClick={() => {
                playSound('modeLaunch');
                onLaunchActiveTarget?.({ kind: 'mode1', stage: selectedStage, script: 'katakana' });
              }}
              wrapperClassName="w-full relative z-10"
              className="w-full py-2.5 px-4 text-xs font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer"
            >
              <span>Enter Katakana</span>
            </FlameInteractiveTile>
          </FlameHoverCard>

          {/* 4. CONJUGATION FORGE */}
          <FlameHoverCard
            targetId="card-conjugation-forge"
            targetLabel="Conjugation Forge"
            className="relative profile2-outline-box rounded-[18px] bg-[#0e101a] border border-violet-400/25 hover:border-violet-400/60 p-4 sm:p-5 h-full flex flex-col justify-between gap-4 transition-all overflow-hidden"
          >
            <GlowingEffect targetId="box-conjugation" targetLabel="Conjugation Forge Box" />
            <div className="relative z-10 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-[var(--font-display)] text-[15px] font-bold text-white flex items-center gap-1.5 min-w-0">
                  <Hammer className="w-4 h-4 text-violet-300 shrink-0" />
                  <span className="truncate">Conjugation Forge</span>
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-violet-500/15 border border-violet-400/35 text-violet-200 shrink-0 tabular-nums">
                  {conjSummary.cleanPasses} clean
                </span>
              </div>
              <div className="font-[var(--font-jp)] text-[11px] text-violet-300/80" lang="ja">
                活用鍛錬 · Form Forge &amp; Sentence Surgery
              </div>
              <p className="text-xs text-[#9aa5ba] leading-relaxed">
                Drill godan, ichidan, and adjective inflections plus Sentence Surgery with span-diff grading and session Lumen clues.
              </p>
            </div>
            <FlameInteractiveTile
              pill
              track2D={false}
              data-testid="hub-open-conjugation-arena"
              data-sfx="custom"
              targetId="btn-open-conjugation-arena"
              targetLabel="Open Conjugation Forge"
              onClick={() => {
                playSound('modeLaunch');
                onLaunchActiveTarget?.({ kind: 'conjugation_arena' });
              }}
              wrapperClassName="w-full relative z-10"
              className="w-full py-2.5 px-4 text-xs font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer"
            >
              <span>Enter Conjugation Forge</span>
            </FlameInteractiveTile>
          </FlameHoverCard>

          {/* 5. SENTENCE FORGE */}
          <FlameHoverCard
            targetId="card-sentence-forge"
            targetLabel="Sentence Forge"
            className="relative profile2-outline-box rounded-[18px] bg-[#0c1415] border border-emerald-400/25 hover:border-emerald-400/60 p-4 sm:p-5 h-full flex flex-col justify-between gap-4 transition-all overflow-hidden"
          >
            <GlowingEffect targetId="box-sentence" targetLabel="Sentence Forge Box" />
            <div className="relative z-10 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-[var(--font-display)] text-[15px] font-bold text-white flex items-center gap-1.5 min-w-0">
                  <Layers className="w-4 h-4 text-emerald-300 shrink-0" />
                  <span className="truncate">Sentence Forge</span>
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 shrink-0 tabular-nums">
                  {conjSummary.sentencesSolved}/{SENTENCE_FORGE_CHALLENGES.length}
                </span>
              </div>
              <div className="font-[var(--font-jp)] text-[11px] text-emerald-300/80" lang="ja">
                文構築道場 · Tiles &amp; Free Japanese Typing
              </div>
              <p className="text-xs text-[#9aa5ba] leading-relaxed">
                Construct natural Japanese sentences across 70 authored scenes accepting valid native alternatives with contextual English feedback.
              </p>
            </div>
            <FlameInteractiveTile
              pill
              track2D={false}
              data-testid="hub-open-sentence-forge"
              data-sfx="custom"
              targetId="btn-open-sentence-forge"
              targetLabel="Open Sentence Forge"
              onClick={() => {
                playSound('modeLaunch');
                onLaunchActiveTarget?.({ kind: 'sentence_forge' });
              }}
              wrapperClassName="w-full relative z-10"
              className="w-full py-2.5 px-4 text-xs font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer"
            >
              <span>Enter Sentence Forge</span>
            </FlameInteractiveTile>
          </FlameHoverCard>

          {/* 6. PARTICLE & GRAMMAR ARENA */}
          <FlameHoverCard
            targetId="card-particle-arena"
            targetLabel="Particle & Grammar Arena"
            className="relative profile2-outline-box rounded-[18px] bg-[#14110b] border border-amber-400/25 hover:border-amber-400/60 p-4 sm:p-5 h-full flex flex-col justify-between gap-4 transition-all overflow-hidden"
          >
            <GlowingEffect targetId="box-particles" targetLabel="Particle Arena Box" />
            <div className="relative z-10 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-[var(--font-display)] text-[15px] font-bold text-white flex items-center gap-1.5 min-w-0">
                  <Compass className="w-4 h-4 text-amber-300 shrink-0" />
                  <span className="truncate">Particle &amp; Grammar</span>
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-amber-500/15 border border-amber-400/35 text-amber-200 shrink-0 tabular-nums">
                  {verifiedParticleChecks} cleared
                </span>
              </div>
              <div className="font-[var(--font-jp)] text-[11px] text-amber-300/80" lang="ja">
                助詞道場 · は/が · に/で · を · しか/だけ
              </div>
              <p className="text-xs text-[#9aa5ba] leading-relaxed">
                Master subtle particle roles and verb-specific contrasts through adaptive trap rounds with crystal-clear English explanations.
              </p>
            </div>
            <FlameInteractiveTile
              pill
              track2D={false}
              data-testid="hub-open-particle-arena"
              data-sfx="custom"
              targetId="btn-open-particle-arena"
              targetLabel="Open Particle & Grammar Arena"
              onClick={() => {
                playSound('modeLaunch');
                onLaunchActiveTarget?.({ kind: 'particle_arena' });
              }}
              wrapperClassName="w-full relative z-10"
              className="w-full py-2.5 px-4 text-xs font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer"
            >
              <span>Enter Particle Arena</span>
            </FlameInteractiveTile>
          </FlameHoverCard>

          {/* 7. SENSE & NUANCE DRILL */}
          <FlameHoverCard
            targetId="card-sense-arena"
            targetLabel="Sense & Nuance Drill"
            className="relative profile2-outline-box rounded-[18px] bg-[#130e1b] border border-purple-400/25 hover:border-purple-400/60 p-4 sm:p-5 h-full flex flex-col justify-between gap-4 transition-all overflow-hidden"
          >
            <GlowingEffect targetId="box-sense" targetLabel="Sense & Nuance Box" />
            <div className="relative z-10 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-[var(--font-display)] text-[15px] font-bold text-white flex items-center gap-1.5 min-w-0">
                  <Sparkles className="w-4 h-4 text-purple-300 shrink-0" />
                  <span className="truncate">Sense &amp; Nuance Drill</span>
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-purple-500/15 border border-purple-400/35 text-purple-200 shrink-0 tabular-nums">
                  {verifiedSensesCount}/{LIVING_SENSE_LEXICON.length}
                </span>
              </div>
              <div className="font-[var(--font-jp)] text-[11px] text-purple-300/80" lang="ja">
                語感道場 · Register &amp; Collocations
              </div>
              <p className="text-xs text-[#9aa5ba] leading-relaxed">
                Sharpen real-world register, collocations, and multi-sense Japanese word choices across 127 curated lexical distinctions.
              </p>
            </div>
            <FlameInteractiveTile
              pill
              track2D={false}
              data-testid="hub-open-sense-arena"
              data-sfx="custom"
              targetId="btn-open-sense-arena"
              targetLabel="Open Sense & Nuance Drill"
              onClick={() => {
                playSound('modeLaunch');
                onLaunchActiveTarget?.({ kind: 'sense_arena' });
              }}
              wrapperClassName="w-full relative z-10"
              className="w-full py-2.5 px-4 text-xs font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer"
            >
              <span>Enter Nuance Drill</span>
            </FlameInteractiveTile>
          </FlameHoverCard>

          {/* 8. TALKING WITH AI.RI */}
          <FlameHoverCard
            targetId="talking-with-airi-card"
            targetLabel="Talking with AI.RI"
            className="relative profile2-outline-box rounded-[18px] bg-[#160f18] border border-pink-400/30 hover:border-pink-400/65 p-4 sm:p-5 h-full flex flex-col justify-between gap-4 transition-all overflow-hidden"
          >
            <GlowingEffect targetId="box-talking-airi" targetLabel="Talking with AI.RI Box" />
            <div className="relative z-10 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-[var(--font-display)] text-[15px] font-bold text-white flex items-center gap-1.5 min-w-0">
                  <MessageSquare className="w-4 h-4 text-pink-300 shrink-0" />
                  <span className="truncate">Talking with AI.RI</span>
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-pink-500/15 border border-pink-400/35 text-[10px] font-mono text-pink-200 shrink-0 tabular-nums">
                  {savedAiriChatsCount} reports
                </span>
              </div>
              <div className="font-[var(--font-jp)] text-[11px] text-pink-300/80" lang="ja">
                AI.RI会話 · Live Gemini Free &amp; Goal Texting
              </div>
              <p className="text-xs text-[#9aa5ba] leading-relaxed">
                Text naturally in Japanese with AI.RI in Free or Goal scenarios and receive transcript-grounded teacher feedback reports.
              </p>
            </div>
            <FlameInteractiveTile
              pill
              track2D={false}
              data-testid="hub-open-talking-airi"
              data-sfx="custom"
              targetId="btn-open-talking-airi"
              targetLabel="Open Talking with AI.RI"
              onClick={() => {
                playSound('modeLaunch');
                onLaunchActiveTarget?.({ kind: 'talking_airi' });
              }}
              wrapperClassName="w-full relative z-10"
              className="w-full py-2.5 px-4 text-xs font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer"
            >
              <span>Text with AI.RI</span>
            </FlameInteractiveTile>
          </FlameHoverCard>

          {/* 9. LIVING JAPANESE */}
          <FlameHoverCard
            targetId="living-japanese-card"
            targetLabel="Living Japanese Studio"
            className="relative profile2-outline-box rounded-[18px] bg-[#0e1520] border border-[#7dd3fc]/28 hover:border-[#38bdf8]/65 p-4 sm:p-5 h-full flex flex-col justify-between gap-4 transition-all overflow-hidden"
          >
            <GlowingEffect targetId="box-living" targetLabel="Living Japanese Box" />
            <div className="relative z-10 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-[var(--font-display)] text-[15px] font-bold text-white flex items-center gap-1.5 min-w-0">
                  <MessagesSquare className="w-4 h-4 text-[#7dd3fc] shrink-0" />
                  <span className="truncate">Living Japanese</span>
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-[#38bdf8]/12 border border-[#38bdf8]/35 text-[10px] font-mono text-[#7dd3fc] tabular-nums shrink-0">
                  {livingCompletedRoutes}/{LIVING_ROUTES.length}
                </span>
              </div>
              <div className="font-[var(--font-jp)] text-[11px] text-[#7dd3fc]/80" lang="ja">
                生きた日本語 · {livingImmersionRead}/{ALL_IMMERSION_ENCOUNTERS.length} immersion read
              </div>
              <p className="text-xs text-[#9aa5ba] leading-relaxed">
                Full-focus story conversations, {ALL_IMMERSION_ENCOUNTERS.length} i+1 reading &amp; audio encounters, Skill Graph, and Grammar Reference.
              </p>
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
              wrapperClassName="w-full relative z-10"
              className="w-full py-2.5 px-4 text-xs font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer"
            >
              <span>Open Living Studio</span>
            </FlameInteractiveTile>
          </FlameHoverCard>

          {/* 10. FUDE CALLIGRAPHY DOJO */}
          <FlameHoverCard
            targetId="mode-4-fude-dojo"
            targetLabel="Fude Calligraphy Dojo"
            className="relative profile2-outline-box rounded-[18px] bg-[#161015] border border-[#e63946]/32 hover:border-[#e63946]/65 p-4 sm:p-5 h-full flex flex-col justify-between gap-4 transition-all overflow-hidden"
          >
            <GlowingEffect targetId="box-fude" targetLabel="Fude Dojo Box" />
            <div className="relative z-10 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-[var(--font-display)] text-[15px] font-bold text-[#fecaca] flex items-center gap-1.5 min-w-0">
                  <PenTool className="w-4 h-4 text-[#e63946] shrink-0" />
                  <span className="truncate">Fude Calligraphy Dojo</span>
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-[#e63946]/16 border border-[#e63946]/40 text-[10px] font-mono text-[#fda4af] shrink-0 tabular-nums">
                  {fudeGraduatedCount > 0 ? `${fudeGraduatedCount} Sumi` : 'Sumi 墨流'}
                </span>
              </div>
              <div className="font-[var(--font-jp)] text-[11px] text-[#fda4af]/80" lang="ja">
                筆道場 · Custom Picker &amp; Blind Kanken Exam
              </div>
              <p className="text-xs text-[#9aa5ba] leading-relaxed">
                KanjiVG stroke drills, Custom Kanji selection by real learning status, saved Kanji Forge &amp; Archive hints, and Blind Exams.
              </p>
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
              wrapperClassName="w-full relative z-10"
              className="w-full py-2.5 px-4 text-xs font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer"
            >
              <span>Enter Fude Dojo 筆</span>
            </FlameInteractiveTile>
          </FlameHoverCard>

          {/* 11. AI.RI RESCUE WORKSHOP */}
          <FlameHoverCard
            targetId="card-rescue-workshop"
            targetLabel="AI.RI Rescue Workshop"
            className="relative profile2-outline-box rounded-[18px] bg-[#16120c] border border-[#f59e0b]/30 hover:border-[#f59e0b]/65 p-4 sm:p-5 h-full flex flex-col justify-between gap-4 transition-all overflow-hidden"
          >
            <GlowingEffect targetId="box-rescue" targetLabel="Rescue Workshop Box" />
            <div className="relative z-10 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-[var(--font-display)] text-[15px] font-bold text-white flex items-center gap-1.5 min-w-0">
                  <Zap className="w-4 h-4 text-[#fbbf24] shrink-0" />
                  <span className="truncate">AI.RI Rescue Workshop</span>
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-[#fb7185]/14 border border-[#fb7185]/35 text-[10px] font-mono text-[#fda4af] shrink-0 tabular-nums">
                  {strugglingKanji.length} flagged
                </span>
              </div>
              <div className="font-[var(--font-jp)] text-[11px] text-[#fbbf24]/85" lang="ja">
                金継ぎ修復 ·{' '}
                {savedRescueSentenceCount > 0
                  ? `${savedRescueSentenceCount} saved sentences`
                  : 'Targeted Sentence & Blitz Repair'}
              </div>
              {strugglingKanji.length > 0 ? (
                <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                  {strugglingKanji.slice(0, 5).map((k) => (
                    <button
                      key={k.char}
                      type="button"
                      title={getRescueCandidateReasons(k.char, save)
                        .map((reason) => RESCUE_CANDIDATE_REASON_LABELS[reason])
                        .join(' · ')}
                      onClick={(e) => {
                        e.stopPropagation();
                        playSound('modalOpen');
                        onOpenCodex(k.char, 'kanji');
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-white/[0.12] bg-black/60 hover:bg-white/10 text-[11.5px] text-white cursor-pointer transition-colors"
                      lang="ja"
                    >
                      <span className="font-[var(--font-kanji)]">{k.char}</span>
                      <span className="text-[9.5px] text-[#a1a1aa] font-sans">{k.meaning}</span>
                    </button>
                  ))}
                  {strugglingKanji.length > 5 && (
                    <span className="text-[10px] font-mono text-[#8994a9]">
                      +{strugglingKanji.length - 5}
                    </span>
                  )}
                </div>
              ) : (
                <p className="text-xs text-[#9aa5ba] leading-relaxed">
                  Flags tricky kanji automatically and crafts bespoke practice sentences &amp; timed Blitz repairs ({strugglingKanji.length}/{SPECIALIZED_UNLOCK_THRESHOLD}).
                </p>
              )}
            </div>
            {specializedUnlocked ? (
              <FlameInteractiveTile
                pill
                track2D={false}
                data-testid="start-specialized-btn"
                data-sfx="custom"
                targetId="btn-start-specialized"
                targetLabel="Open Rescue Workshop"
                onClick={() => {
                  playSound('stageSelect');
                  onStartSpecialized();
                }}
                wrapperClassName="w-full relative z-10"
                className="w-full py-2.5 px-4 text-xs font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer"
              >
                <span>Open Rescue Workshop</span>
              </FlameInteractiveTile>
            ) : (
              <button
                type="button"
                data-testid="start-specialized-btn"
                disabled
                className="relative z-10 squircle-btn w-full py-2.5 px-4 text-xs font-semibold uppercase tracking-wider bg-white/[0.04] border border-white/[0.08] text-[#8f99ad] opacity-60 cursor-default"
              >
                Flag {SPECIALIZED_UNLOCK_THRESHOLD} Kanji to Unlock ({strugglingKanji.length}/{SPECIALIZED_UNLOCK_THRESHOLD})
              </button>
            )}
          </FlameHoverCard>

          {/* 12. FIELD ARCHIVE */}
          <FlameHoverCard
            targetId="card-field-archive"
            targetLabel="Field Archive"
            className="relative profile2-outline-box rounded-[18px] bg-[#110e1c] border border-[#c084fc]/28 hover:border-[#c084fc]/65 p-4 sm:p-5 h-full flex flex-col justify-between gap-4 transition-all overflow-hidden"
          >
            <GlowingEffect targetId="box-field-archive" targetLabel="Field Archive Box" />
            <div className="relative z-10 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-[var(--font-display)] text-[15px] font-bold text-white flex items-center gap-1.5 min-w-0">
                  <BookOpen className="w-4 h-4 text-[#c084fc] shrink-0" />
                  <span className="truncate">Field Archive</span>
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-purple-500/15 border border-purple-400/35 text-[10px] font-mono text-[#e9d5ff] shrink-0 tabular-nums">
                  {fieldStats.due > 0 ? `${fieldStats.due} due` : `${fieldStats.total} saved`}
                </span>
              </div>
              <div className="font-[var(--font-jp)] text-[11px] text-[#d8b4fe]/85" lang="ja">
                言葉の採集 · {fieldStats.total} personal specimens
              </div>
              <p className="text-xs text-[#9aa5ba] leading-relaxed">
                Harvest real Japanese words from news, anime, and chat with personal margin notes synced directly to Fude Dojo &amp; FSRS.
              </p>
            </div>
            <FlameInteractiveTile
              pill
              track2D={false}
              data-testid="field-archive-open"
              data-sfx="custom"
              targetId="btn-open-field-archive"
              targetLabel="Open Field Archive"
              onClick={() => {
                playSound('modeLaunch');
                onOpenFieldArchive?.();
              }}
              wrapperClassName="w-full relative z-10"
              className="w-full py-2.5 px-4 text-xs font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer"
            >
              <span>Open Field Archive</span>
            </FlameInteractiveTile>
          </FlameHoverCard>
        </div>
      </section>

      {/* Clean Quiet Footer (Local Data & Backups — zero doubled buttons!) */}
      <footer className="mt-7 pt-4 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-4 text-xs text-[#7c869b]">
        <div>
          All progress saves automatically in your browser. Press Enter to open Kanji Forge anytime.
          {importNotice && <span className="ml-3 text-[#68e6b0]">{importNotice}</span>}
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2">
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
    </div>
  );
}
