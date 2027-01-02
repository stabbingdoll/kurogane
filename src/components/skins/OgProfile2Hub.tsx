import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Crosshair,
  Database,
  Download,
  Flame,
  Lock,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  Upload,
} from 'lucide-react';
import { STAGE_METADATA } from '../../data/kanjiCatalog';
import { useColorMode } from '../../engine/colorMode';
import { lockDevMode, useDevModeUnlocked } from '../../engine/devAuth';
import {
  buildHubArenaCardsModel,
  type HubArenaCardId,
} from '../../engine/hubArenaIntelligence';
import {
  computeMasteryTelemetrySnapshot,
  MasteryRankProfile,
} from '../../engine/masteryRanks';
import {
  openEffectsEditor,
  updateEffectsRuntime,
} from '../../engine/profile2EffectsStore';
import { playSound } from '../../engine/soundEngine';
import { UiSkinId } from '../../engine/uiSkin';
import { GameMode, PlayerSaveData, StageNumber } from '../../types/kanji';
import type { ActiveLaunchTarget, LedgerEventV2 } from '../../types/lifelongProfile';
import { Mode2WorkspaceTab } from '../Mode2Workspace';
import type { ObservatoryMainTab } from '../observatory/ObservatoryStudio';
import { SkinSwitcherBar } from '../SkinSwitcherBar';
import { ArenaShowcaseCard } from '../ui/ArenaShowcaseCard';
import { Profile2ButtonSandbox } from '../ui/ButtonSandboxPack';
import { DevOnlyPinModal } from '../ui/DevOnlyPinModal';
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
  onStartMode,
  onOpenMode2Workspace,
  onOpenLiving,
  onOpenFieldArchive,
  onOpenVault,
  onStartSpecialized,
  onOpenCodex,
  onOpenAuraShowcase,
  onOpenSessionHistory,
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

  const telemetrySnapshot = useMemo(() => computeMasteryTelemetrySnapshot(save), [save]);

  const arenaCards = useMemo(
    () =>
      buildHubArenaCardsModel({
        save,
        ledgerEvents,
        selectedStage,
      }),
    [save, ledgerEvents, selectedStage]
  );

  // Canonical full-card launch dispatch for all 12 interactive arenas
  const launchArena = (arenaId: HubArenaCardId) => {
    switch (arenaId) {
      case 'kanji_forge':
        // Kanji Forge (opens Mode 1 config with Stage switcher & Discovery intact)
        playSound('modeLaunch');
        onStartMode(selectedStage, 'mode1', stageMeta.defaultRounds);
        return;
      case 'hiragana_flow':
        playSound('modeLaunch');
        onLaunchActiveTarget?.({ kind: 'mode1', stage: selectedStage, script: 'hiragana' });
        return;
      case 'katakana_edge':
        playSound('modeLaunch');
        onLaunchActiveTarget?.({ kind: 'mode1', stage: selectedStage, script: 'katakana' });
        return;
      case 'conjugation_forge':
        playSound('modeLaunch');
        onLaunchActiveTarget?.({ kind: 'conjugation_arena' });
        return;
      case 'sentence_forge':
        playSound('modeLaunch');
        onLaunchActiveTarget?.({ kind: 'sentence_forge' });
        return;
      case 'particle_grammar':
        playSound('modeLaunch');
        onLaunchActiveTarget?.({ kind: 'particle_arena' });
        return;
      case 'sense_nuance':
        playSound('modeLaunch');
        onLaunchActiveTarget?.({ kind: 'sense_arena' });
        return;
      case 'talking_airi':
        playSound('modeLaunch');
        onLaunchActiveTarget?.({ kind: 'talking_airi' });
        return;
      case 'living_japanese':
        // Living Japanese · 生きた日本語
        playSound('modeLaunch');
        onOpenLiving?.();
        return;
      case 'fude_dojo':
        playSound('modeLaunch');
        onStartMode(selectedStage, 'fude_dojo', 10);
        return;
      case 'airi_rescue':
        playSound('stageSelect');
        onStartSpecialized();
        return;
      case 'field_archive':
        // Field Archive · 言葉の採集
        playSound('modeLaunch');
        onOpenFieldArchive?.();
        return;
    }
  };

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
      className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-5 pb-28 sm:pb-32 animate-fade-up"
    >
      {/* HERO TOP BANNER: Preserved Cyberpunk Animated Hero + Controls + Codex & Lexicon */}
      <NeonKatakanaTopBanner
        save={save}
        unlockedAuraTypes={telemetrySnapshot.unlockedAuraCount}
        activeSkin={activeSkin}
        onSelectSkin={onSelectSkin}
        onOpenCodex={onOpenCodex}
        onOpenAuraShowcase={onOpenAuraShowcase}
        onOpenSessionHistory={onOpenSessionHistory}
        onOpenDevPage={handleDevOnlyClick}
      />

      {/* COMPACT ACTIVITY DASHBOARD: 2D Hourly Heatmap (~65%) + Daily EXP & Weekly Stack (~35%) */}
      {promotion?.(telemetrySnapshot)}

      {/* TWELVE INTERACTIVE ARENA CARDS (3x4 Desktop Grid, Full-Card Launch Surfaces) */}
      <section className="space-y-3.5" aria-labelledby="hub-interactive-arenas-heading">
        <div className="flex items-center gap-3 px-0.5">
          <span
            aria-hidden="true"
            className="w-[2.5px] h-5 rounded-full bg-[#FF3648] shadow-[0_0_10px_rgba(255,54,72,0.85)]"
          />
          <h2
            id="hub-interactive-arenas-heading"
            className="flex items-baseline gap-2.5 text-[15px] sm:text-base font-semibold uppercase tracking-[0.14em] text-white"
          >
            <span>Interactive Arenas</span>
            <span className="text-white/30 font-light">/</span>
            <span
              className="font-[var(--font-jp)] text-[14px] sm:text-[15px] font-medium tracking-[0.06em] text-[#cbd5e1] normal-case"
              lang="ja"
            >
              鍛錬道場
            </span>
          </h2>
        </div>

        <div
          data-testid="hub-interactive-modes-grid"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5"
        >
          {arenaCards.map((card) => (
            <ArenaShowcaseCard
              key={card.id}
              card={card}
              onLaunch={() => launchArena(card.id)}
            />
          ))}
        </div>
      </section>

      {/* CLEAN SMOKED-GLASS STUDIO FOOTER */}
      <footer className="mt-6 rounded-[14px] bg-[#0a0c13]/92 border border-white/[0.1] px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#8d99ae] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-2 text-white font-semibold tracking-[0.16em] text-[12.5px]">
            <span>KUROGANE</span>
            <span className="font-[var(--font-jp)] font-medium text-[#e2e8f0]" lang="ja">
              鉄
            </span>
          </span>
          <span className="h-3.5 w-px bg-white/15" aria-hidden="true" />
          <span className="text-[#94a3b8]">Japanese Learning Studio</span>
          {importNotice && (
            <span className="ml-2 text-[#68e6b0] font-medium">{importNotice}</span>
          )}
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onExportSave}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-white/[0.06] text-[#cbd5e1] hover:text-white whitespace-nowrap cursor-pointer transition-colors"
          >
            <Upload className="w-3.5 h-3.5 text-[#94a3b8]" />
            <span>Export Save</span>
          </button>

          <span className="h-3.5 w-px bg-white/10 hidden sm:inline-block" aria-hidden="true" />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-white/[0.06] text-[#cbd5e1] hover:text-white whitespace-nowrap cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#94a3b8]" />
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

          {onOpenVault && (
            <>
              <span className="h-3.5 w-px bg-white/10 hidden sm:inline-block" aria-hidden="true" />
              <button
                type="button"
                data-testid="hub-open-vault-btn"
                onClick={onOpenVault}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-white/[0.06] text-[#cbd5e1] hover:text-white whitespace-nowrap cursor-pointer transition-colors"
              >
                <Database className="w-3.5 h-3.5 text-[#94a3b8]" />
                <span>Profile Vault</span>
              </button>
            </>
          )}

          <span className="h-3.5 w-px bg-white/10 hidden sm:inline-block" aria-hidden="true" />

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-[#f06464]/12 text-[#8d99ae] hover:text-[#fda4af] whitespace-nowrap cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Data</span>
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5 bg-[#f06464]/12 border border-[#f06464]/35 px-2.5 py-1 rounded-[10px]">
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
