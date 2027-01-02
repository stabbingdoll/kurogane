import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart3,
  Bug,
  Calendar,
  Database,
  Shield,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import type { PlayerSaveData } from '../../types/kanji';
import type { EssenceId } from '../../engine/auraEssencePrototype';
import { CONDENSED_ESSENCES } from '../../engine/auraEssencePrototype';
import type {
  ActiveLaunchTarget,
  AnalystFocusPacket,
  LedgerEventV2,
  ObservatoryStudioId,
} from '../../types/lifelongProfile';
import type { LifelongVault } from '../../engine/lifelongIdb';
import { buildObservatoryFullSnapshot } from '../../engine/observatoryAnalytics';
import { buildItemForensicDossier } from '../../engine/observatoryQueries';
import {
  buildAiriPeriodBriefing,
  buildFocusPacketFromDossier,
  synthesizeAiriAnalystBriefing,
  type BriefingHorizon,
} from '../../engine/airiAnalystEngine';
import { syncRitualMilestones } from '../../engine/ritualEngine';
import { speakAiriVoice } from '../../utils/japaneseSpeech';
import { DisplayTweakerToggle } from '../ui/DisplayTweakerToggle';
import { SoundToggle } from '../ui/SoundToggle';
import { ThemeModeToggle } from '../ui/ThemeModeToggle';
import { VoiceCastToggle } from '../ui/VoiceCastToggle';
import { AiriAnalystDock } from './AiriAnalystDock';
import { AiriWeeklyReportModal } from './AiriWeeklyReportModal';
import { ObservatoryAuraPanel } from './ObservatoryAuraPanel';
import { ObservatoryStudiosAtoD } from './ObservatoryStudiosAtoD';
import { ObservatoryStudiosEtoH } from './ObservatoryStudiosEtoH';
import {
  DailyRitualsDeck,
  HeritageCrestsVaultView,
  JourneyCalendarView,
  PortfolioAndWaymarksView,
} from './RitualsAndPortfolioPanel';
import './observatory.css';

export type ObservatoryMainTab = 'pulse' | 'calendar' | 'studios' | 'auras' | 'portfolio' | 'heritage';

const STUDIO_META: ReadonlyArray<{ id: ObservatoryStudioId; label: string; jp: string; count: number }> = [
  { id: 'A', label: 'Longitudinal', jp: '経年', count: 7 },
  { id: 'B', label: 'Memory & FSRS', jp: '記憶', count: 8 },
  { id: 'C', label: 'Vocabulary', jp: '語彙', count: 7 },
  { id: 'D', label: 'Kanji', jp: '漢字', count: 7 },
  { id: 'E', label: 'Grammar', jp: '構文', count: 7 },
  { id: 'F', label: 'Reading', jp: '読解', count: 6 },
  { id: 'G', label: 'Habits', jp: '習慣', count: 7 },
  { id: 'H', label: 'Diagnostics', jp: '診断', count: 5 },
];

interface ObservatoryStudioProps {
  save: PlayerSaveData;
  vault: LifelongVault;
  initialTab?: ObservatoryMainTab;
  initialStudio?: ObservatoryStudioId;
  onUpdateSave: (updater: (prev: PlayerSaveData) => PlayerSaveData) => void;
  onLaunchTarget: (target: ActiveLaunchTarget) => void;
  onOpenVault: () => void;
  onOpenFeedback?: () => void;
  onOpenAuraGallery?: (char?: string, auraId?: EssenceId) => void;
  onBack: () => void;
  onClose: () => void;
}

export const ObservatoryStudio: React.FC<ObservatoryStudioProps> = ({
  save,
  vault,
  initialTab = 'pulse',
  initialStudio = 'A',
  onUpdateSave,
  onLaunchTarget,
  onOpenVault,
  onOpenFeedback,
  onOpenAuraGallery,
  onBack,
  onClose,
}) => {
  const [mainTab, setMainTab] = useState<ObservatoryMainTab>(initialTab);
  const [activeStudio, setActiveStudio] = useState<ObservatoryStudioId>(initialStudio);
  const [events, setEvents] = useState<LedgerEventV2[]>([]);
  const [loadedRevision, setLoadedRevision] = useState<string>();
  const revision = [save.profileMeta?.profileId, save.profileMeta?.saveRevision].join('/');
  const hydrated = loadedRevision === revision;
  const [activeHorizon, setActiveHorizon] = useState<BriefingHorizon>('weekly');
  const [focusPacket, setFocusPacket] = useState<AnalystFocusPacket | null>(null);
  const [dossierTarget, setDossierTarget] = useState<{ uri: string; label: string } | null>(null);
  const [weeklyReportOpen, setWeeklyReportOpen] = useState(false);

  const stabilityAxisMode = save.observatory?.stabilityAxisMode ?? 's90';

  // Hydrate full raw LedgerEventV2 archive from Phase 0 Authoritative IndexedDB / WAL
  useEffect(() => {
    let active = true;
    void vault
      .getAllLedgerEvents()
      .then((list) => {
        if (active) { setEvents(list); setLoadedRevision(revision); }
      })
      .catch(() => {
        if (active) { setEvents([]); setLoadedRevision('unavailable'); }
      });
    return () => {
      active = false;
    };
  }, [vault, revision]);

  const snapshot = useMemo(
    () => buildObservatoryFullSnapshot(save, events),
    [save, events]
  );

  // Sync newly earned daily seals or 4-day Rest Seals non-destructively
  useEffect(() => {
    if (!hydrated) return;
    const now = Date.now();
    onUpdateSave(prev => syncRitualMilestones(prev, events, now));
  }, [hydrated, events, onUpdateSave]);

  const activeBriefing = useMemo(() => {
    if (focusPacket) return synthesizeAiriAnalystBriefing(focusPacket, snapshot);
    return buildAiriPeriodBriefing(activeHorizon, save, snapshot);
  }, [focusPacket, activeHorizon, save, snapshot]);

  const dossierData = useMemo(() => {
    if (!dossierTarget) return null;
    return buildItemForensicDossier(dossierTarget.uri, save, events);
  }, [dossierTarget, save, events]);

  const handleOpenDossier = (uri: string, label: string) => {
    setDossierTarget({ uri, label });
    const d = buildItemForensicDossier(uri, save, events);
    setFocusPacket(buildFocusPacketFromDossier(d, label));
  };

  const handleChangeStabilityAxis = (mode: 's90' | 'half_life_50') => {
    onUpdateSave((prev) => ({
      ...prev,
      observatory: {
        schema: 1,
        pinnedMetrics: prev.observatory?.pinnedMetrics ?? [],
        defaultHorizon: prev.observatory?.defaultHorizon ?? '30D',
        stabilityAxisMode: mode,
      },
    }));
  };

  return (
    <div className="obs-root" data-testid="observatory-studio">
      {/* Pitch-Black Two-Tier Command Chrome (Zero Header Overlap at Any Desktop Width) */}
      <header className="obs-topbar">
        <div className="max-w-[1520px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button type="button" onClick={onBack} className="obs-pill-tab !text-xs shrink-0">
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </button>
            <button
              type="button"
              data-testid="observatory-return-hub-btn"
              onClick={onClose}
              className="obs-pill-tab !text-xs shrink-0"
            >
              Exit to Hub
            </button>
            <div className="min-w-0">
              <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#7dd3fc] truncate">
                Unified Intelligence Observatory · 8 Studios · 54 Visualizations
              </div>
              <h1 className="text-sm sm:text-base font-bold truncate">
                KUROGANE · 観測所{' '}
                <span className="font-mono text-xs obs-muted font-normal">
                  {hydrated ? '(' + snapshot.activeEventCount + (snapshot.activeEventCount === 1 ? ' active event)' : ' active events)') :
                    loadedRevision === 'unavailable' ? 'Ledger unavailable' : 'Reading ledger…'}
                </span>
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="obs-open-weekly-report-btn"
              onClick={() => setWeeklyReportOpen(true)}
              className="obs-pill-tab is-active !text-xs"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#f5d076]" /> Weekly Report
            </button>
            {onOpenFeedback && (
              <button
                type="button"
                data-testid="obs-open-feedback-btn"
                onClick={onOpenFeedback}
                className="obs-pill-tab !text-xs"
              >
                <Bug className="w-3.5 h-3.5 text-[#38bdf8]" /> Feedback
              </button>
            )}
            <button
              type="button"
              data-testid="obs-open-vault-btn"
              onClick={onOpenVault}
              className="obs-pill-tab !text-xs"
            >
              <Database className="w-3.5 h-3.5 text-[#34d399]" /> Vault
            </button>
            <VoiceCastToggle popoverDirection="down" popoverAlign="right" />
            <DisplayTweakerToggle popoverDirection="down" popoverAlign="right" variant="icon" />
            <SoundToggle />
            <ThemeModeToggle />
          </div>
        </div>

        {/* Dedicated Full-Width Navigation Row (Cleanly Separated From Hub Return Button) */}
        <div className="border-t border-white/[0.06]">
          <nav
            className="max-w-[1520px] mx-auto px-4 sm:px-6 py-2 flex items-center gap-1.5 overflow-x-auto"
            aria-label="Observatory views"
          >
            <button
              type="button"
              data-testid="obs-tab-pulse"
              onClick={() => setMainTab('pulse')}
              className={`obs-pill-tab ${mainTab === 'pulse' ? 'is-active' : ''}`}
            >
              <Activity className="w-3.5 h-3.5" /> Pulse &amp; Rituals
            </button>
            <button
              type="button"
              data-testid="obs-tab-calendar"
              onClick={() => setMainTab('calendar')}
              className={`obs-pill-tab ${mainTab === 'calendar' ? 'is-active' : ''}`}
            >
              <Calendar className="w-3.5 h-3.5" /> Journey Calendar
            </button>
            <button
              type="button"
              data-testid="obs-tab-studios"
              onClick={() => setMainTab('studios')}
              className={`obs-pill-tab ${mainTab === 'studios' ? 'is-active' : ''}`}
            >
              <BarChart3 className="w-3.5 h-3.5" /> 8 Studios (A–H)
            </button>
            <button
              type="button"
              data-testid="obs-tab-auras"
              onClick={() => setMainTab('auras')}
              className={`obs-pill-tab ${mainTab === 'auras' ? 'is-active' : ''}`}
            >
              <Sparkles className="w-3.5 h-3.5 text-[#c084fc]" /> Aura 3.0
            </button>
            <button
              type="button"
              data-testid="obs-tab-portfolio"
              onClick={() => setMainTab('portfolio')}
              className={`obs-pill-tab ${mainTab === 'portfolio' ? 'is-active' : ''}`}
            >
              <Award className="w-3.5 h-3.5" /> Portfolio &amp; Waymarks
              {snapshot.portfolio.unclaimedWaymarksCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-emerald-500 text-black text-[10px] font-mono">
                  {snapshot.portfolio.unclaimedWaymarksCount}
                </span>
              )}
            </button>
            <button
              type="button"
              data-testid="obs-tab-heritage"
              onClick={() => setMainTab('heritage')}
              className={`obs-pill-tab ${mainTab === 'heritage' ? 'is-active' : ''}`}
            >
              <Shield className="w-3.5 h-3.5" /> Heritage Crests
            </button>
          </nav>
        </div>
      </header>

      {/* Main 68% Analytical Canvas / 32% Sticky AI.RI Analyst Workspace */}
      <div className="obs-shell">
        <section className="obs-canvas">
          {/* LAYER 1: EXECUTIVE PULSE & DAILY RITUALS */}
          {mainTab === 'pulse' && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <button
                  type="button"
                  onClick={() => setMainTab('portfolio')}
                  className="obs-card is-clickable text-left"
                >
                  <div className="text-[10px] font-mono uppercase obs-muted">Active Verified Kanji</div>
                  <div className="text-2xl font-mono font-bold text-[#34d399] mt-1">
                    {snapshot.portfolio.activeVerifiedKanji}
                  </div>
                  <div className="text-[10px] obs-muted mt-0.5">of {snapshot.portfolio.totalCatalogKanji.toLocaleString()} Jōyō+★</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMainTab('studios');
                    setActiveStudio('B');
                  }}
                  className="obs-card is-clickable text-left"
                >
                  <div className="text-[10px] font-mono uppercase obs-muted">30d Due Forecast</div>
                  <div className="text-2xl font-mono font-bold text-[#f59e0b] mt-1">
                    {snapshot.dualForecast30d[0]?.dueCount ?? 0} → {snapshot.dualForecast30d.at(-1)?.dueCount ?? 0}
                  </div>
                  <div className="text-[10px] obs-muted mt-0.5">
                    {snapshot.validation.status === 'validated_calibrated' ? 'Calibrated' : 'Heuristic Prior'}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMainTab('studios');
                    setActiveStudio('H');
                  }}
                  className="obs-card is-clickable text-left"
                >
                  <div className="text-[10px] font-mono uppercase obs-muted">Ranked Learning Gaps</div>
                  <div className="text-2xl font-mono font-bold text-[#fb7185] mt-1">
                    {snapshot.studioH.rankedGaps.length}
                  </div>
                  <div className="text-[10px] obs-muted mt-0.5">Actionable diagnostics</div>
                </button>
                <button
                  type="button"
                  onClick={() => setMainTab('portfolio')}
                  className="obs-card is-clickable text-left"
                >
                  <div className="text-[10px] font-mono uppercase obs-muted">Capability Waymarks</div>
                  <div className="text-2xl font-mono font-bold text-[#38bdf8] mt-1">
                    {snapshot.portfolio.claimedWaymarksCount}/{snapshot.portfolio.waymarks.length}
                  </div>
                  <div className="text-[10px] obs-muted mt-0.5">
                    {snapshot.portfolio.unclaimedWaymarksCount > 0
                      ? `${snapshot.portfolio.unclaimedWaymarksCount} ready to claim`
                      : 'All unlocked claimed'}
                  </div>
                </button>
              </div>

              <DailyRitualsDeck
                save={save}
                events={events}
                snapshot={snapshot}
                onUpdateSave={onUpdateSave}
                onFocus={setFocusPacket}
                onLaunch={onLaunchTarget}
              />

              {/* Quick 8-Studio Launcher Bar */}
              <div className="obs-card space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold">Jump Into Any Analytical Studio (54 Visualizations)</h3>
                  <button
                    type="button"
                    onClick={() => setMainTab('studios')}
                    className="text-xs font-mono text-[#7dd3fc] hover:underline cursor-pointer"
                  >
                    Open Studios →
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {STUDIO_META.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setActiveStudio(s.id);
                        setMainTab('studios');
                      }}
                      className="rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.08] px-3 py-2 text-left cursor-pointer"
                    >
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span>Studio {s.id} · {s.label}</span>
                        <span className="font-[var(--font-jp)] text-[#7dd3fc]" lang="ja">{s.jp}</span>
                      </div>
                      <div className="text-[10px] font-mono obs-muted mt-0.5">{s.count} visualizations</div>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* LIVING JOURNEY CALENDAR */}
          {mainTab === 'calendar' && (
            <JourneyCalendarView
              save={save}
              events={events}
              snapshot={snapshot}
              onUpdateSave={onUpdateSave}
              onFocus={setFocusPacket}
              onLaunch={onLaunchTarget}
            />
          )}

          {/* LAYER 2: ALL 8 ANALYTICAL STUDIOS (A-H) */}
          {mainTab === 'studios' && (
            <>
              <div className="flex items-center gap-1.5 flex-wrap" role="tablist" aria-label="Observatory Studios A through H">
                {STUDIO_META.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    role="tab"
                    aria-selected={activeStudio === s.id}
                    data-testid={`studio-pill-${s.id}`}
                    onClick={() => setActiveStudio(s.id)}
                    className={`obs-pill-tab !text-xs ${activeStudio === s.id ? 'is-active' : ''}`}
                  >
                    <span>{s.id} · {s.label}</span>
                    <span className="opacity-70 font-mono text-[10px]">({s.count})</span>
                  </button>
                ))}
              </div>

              {(activeStudio === 'A' || activeStudio === 'B' || activeStudio === 'C' || activeStudio === 'D') ? (
                <ObservatoryStudiosAtoD
                  studio={activeStudio}
                  snapshot={snapshot}
                  selectedFocusId={focusPacket?.focusId ?? null}
                  stabilityAxisMode={stabilityAxisMode}
                  onChangeStabilityAxis={handleChangeStabilityAxis}
                  onFocus={setFocusPacket}
                  onOpenDossier={handleOpenDossier}
                  onLaunch={onLaunchTarget}
                />
              ) : (
                <ObservatoryStudiosEtoH
                  studio={activeStudio}
                  snapshot={snapshot}
                  selectedFocusId={focusPacket?.focusId ?? null}
                  onFocus={setFocusPacket}
                  onOpenDossier={handleOpenDossier}
                  onLaunch={onLaunchTarget}
                />
              )}
            </>
          )}

          {/* AURA 3.0 PORTFOLIO & CHRONOLOGICAL EVOLUTION HISTORY */}
          {mainTab === 'auras' && (
            <ObservatoryAuraPanel
              save={save}
              onOpenDossier={handleOpenDossier}
              onOpenAuraGallery={onOpenAuraGallery}
              onFocus={setFocusPacket}
            />
          )}

          {/* SEVEN-FACET PORTFOLIO & CAPABILITY WAYMARKS */}
          {mainTab === 'portfolio' && (
            <PortfolioAndWaymarksView
              save={save}
              events={events}
              snapshot={snapshot}
              onUpdateSave={onUpdateSave}
              onFocus={setFocusPacket}
              onLaunch={onLaunchTarget}
            />
          )}

          {/* FROZEN HERITAGE CRESTS VAULT */}
          {mainTab === 'heritage' && (
            <HeritageCrestsVaultView
              save={save}
              events={events}
              snapshot={snapshot}
              onUpdateSave={onUpdateSave}
              onFocus={setFocusPacket}
              onLaunch={onLaunchTarget}
            />
          )}
        </section>

        {/* STICKY 32% AI.RI RESIDENT INTELLIGENCE ANALYST DOCK */}
        <AiriAnalystDock
          outfitId={save.airiMemory?.preferredOutfit ?? 'tactical_operator'}
          briefing={activeBriefing}
          activePacket={focusPacket}
          activeHorizon={activeHorizon}
          onSelectHorizon={setActiveHorizon}
          onClearFocus={() => setFocusPacket(null)}
          onLaunch={onLaunchTarget}
          breakthroughMemories={snapshot.portfolio.breakthroughMemories}
        />
      </div>

      {/* LAYER 3: UNIVERSAL FORENSIC ITEM DOSSIER SLIDE-OVER (H5) */}
      {dossierTarget && dossierData && (
        <div
          className="obs-slideover-backdrop"
          data-testid="forensic-dossier-slideover"
          onClick={() => setDossierTarget(null)}
        >
          <div className="obs-slideover" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-white/[0.1]">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-widest text-[#7dd3fc]">
                  Forensic Item Dossier · {dossierData.canonicalUri}
                </div>
                <h2 className="text-xl font-bold mt-0.5 flex items-center gap-2">
                  <span>{dossierTarget.label}</span>
                  <button
                    type="button"
                    data-sfx="custom"
                    onClick={() =>
                      speakAiriVoice(dossierTarget.label.split('·')[0].trim(), {
                        emotion: 'normal',
                        voisonaPresetId: 'dictionary_crisp',
                        force: true,
                      })
                    }
                    className="obs-pill-tab !p-1.5"
                    aria-label="Speak Japanese item"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDossierTarget(null)}
                className="obs-pill-tab !p-1.5"
                aria-label="Close dossier"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
              <div className="rounded-xl bg-white/[0.04] p-3">
                <div className="text-[10px] obs-muted">S90 STABILITY</div>
                <div className="text-lg font-bold text-[#38bdf8]">
                  {dossierData.stability90Days !== null ? `${dossierData.stability90Days}d` : 'N/A'}
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.04] p-3">
                <div className="text-[10px] obs-muted">HALF-LIFE (t50)</div>
                <div className="text-lg font-bold text-[#c084fc]">
                  {dossierData.halfLife50Days !== null ? `${dossierData.halfLife50Days}d` : 'N/A'}
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.04] p-3">
                <div className="text-[10px] obs-muted">EST. RECALL</div>
                <div className="text-lg font-bold text-[#34d399]">
                  {dossierData.currentRetrievability !== null
                    ? `${Math.round(dossierData.currentRetrievability * 100)}%`
                    : 'N/A'}
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.04] p-3">
                <div className="text-[10px] obs-muted">ACTIVE REPS</div>
                <div className="text-lg font-bold">{dossierData.totalAttempts}</div>
              </div>
            </div>

            {dossierData.aura3Summary && (
              <div className="rounded-xl bg-[#090910] border border-[#c084fc]/30 p-3 text-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[10px] font-mono uppercase text-[#d8b4fe]">
                    Aura 3.0 Profile ({dossierData.aura3Summary.activeAuraCount}/14)
                  </div>
                  <div className="text-[10.5px] font-mono">
                    <span
                      className={
                        dossierData.aura3Summary.overallReadinessState === 'sharp'
                          ? 'text-emerald-300'
                          : dossierData.aura3Summary.overallReadinessState === 'fading'
                            ? 'text-amber-300'
                            : dossierData.aura3Summary.overallReadinessState === 'rusty'
                              ? 'text-rose-300'
                              : 'obs-muted'
                      }
                    >
                      Readiness: {dossierData.aura3Summary.overallReadinessPct}% ({dossierData.aura3Summary.overallReadinessState})
                    </span>
                  </div>
                </div>
                {Object.keys(dossierData.aura3Summary.earnedTiers).length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(dossierData.aura3Summary.earnedTiers).map(([id, tier]) => {
                      const def = CONDENSED_ESSENCES[id as EssenceId];
                      const rState = dossierData.aura3Summary?.readinessStates[id as EssenceId];
                      const rPct = dossierData.aura3Summary?.readinessPctByAura[id as EssenceId];
                      return (
                        <span
                          key={id}
                          className="px-2 py-0.5 rounded-full border text-[10px] font-mono"
                          style={{
                            borderColor: `${def?.primaryHex ?? '#a855f7'}66`,
                            color: def?.secondaryHex ?? '#e9d5ff',
                            backgroundColor: `${def?.primaryHex ?? '#a855f7'}18`,
                          }}
                        >
                          {def?.name ?? id} T{tier}
                          {rState && rState !== 'unearned' ? ` · ${rState} ${rPct ?? 0}%` : ''}
                        </span>
                      );
                    })}
                  </div>
                )}
                {dossierData.aura3Summary.nextMilestoneLabel && (
                  <div className="text-[10.5px] obs-muted">
                    Next: {dossierData.aura3Summary.nextMilestoneLabel}
                  </div>
                )}
              </div>
            )}

            {dossierData.strokeErrorTotals && (
              <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3 text-xs font-mono space-y-1">
                <div className="text-[10px] uppercase obs-muted">KanjiVG Fude Stroke Forensics</div>
                <div>
                  Blind passes: <strong>{dossierData.strokeErrorTotals.blindPasses}</strong> · Backwards:{' '}
                  <strong>{dossierData.strokeErrorTotals.backwards}</strong> · Wrong order:{' '}
                  <strong>{dossierData.strokeErrorTotals.wrongOrder}</strong> · Shape:{' '}
                  <strong>{dossierData.strokeErrorTotals.wrongShape}</strong>
                </div>
              </div>
            )}

            {dossierData.legacyArchiveSummary && (
              <div className="rounded-xl bg-amber-500/8 border border-amber-500/25 p-3 text-xs space-y-1">
                <div className="text-[10px] font-mono uppercase text-amber-300">
                  Preserved Legacy Mode 2 Archive (Excluded from Active Readiness)
                </div>
                <div className="font-mono text-[11px] obs-muted">
                  Attempts: {dossierData.legacyArchiveSummary.mode2Attempts} · Clean:{' '}
                  {dossierData.legacyArchiveSummary.mode2Correct} · Legacy Events:{' '}
                  {dossierData.legacyArchiveSummary.legacyEventsCount}
                </div>
              </div>
            )}

            <div className="space-y-1.5 flex-1">
              <div className="text-[10px] font-mono uppercase obs-muted">
                Recorded Chronological Events ({dossierData.events.length})
              </div>
              {dossierData.events.length === 0 ? (
                <p className="text-xs obs-muted">
                  {dossierData.totalAttempts === 0 && dossierData.stability90Days === null
                    ? 'No attempts logged for this item yet. Launch a practice drill below to start its FSRS memory timeline.'
                    : 'Item predates Phase 0 atomic event logs (baseline derived from saved active clocks).'}
                </p>
              ) : (
                <div className="space-y-1.5 max-h-64 overflow-y-auto">
                  {[...dossierData.events].reverse().slice(0, 25).map((ev) => (
                    <div
                      key={ev.eventUid}
                      className="rounded-lg bg-white/[0.03] border border-white/[0.07] px-3 py-2 text-[11px] font-mono flex items-center justify-between gap-2"
                    >
                      <span>
                        {ev.studyDay} · {ev.arena} · {ev.tier}
                      </span>
                      <span
                        className={
                          ev.outcome === 'clean'
                            ? 'text-emerald-300'
                            : ev.outcome === 'failed'
                              ? 'text-rose-300'
                              : 'text-amber-300'
                        }
                      >
                        {ev.outcome}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                const uri = dossierData.canonicalUri;
                setDossierTarget(null);
                if (uri.startsWith('kanji:')) {
                  onLaunchTarget({ kind: 'mode1', focusChars: [uri.slice(6)] });
                } else if (uri.startsWith('fa:')) {
                  onLaunchTarget({ kind: 'field_archive', tab: 'study' });
                } else {
                  onLaunchTarget({ kind: 'living', routeId: uri.replace('living:route:', '') });
                }
              }}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-white text-black font-semibold text-xs cursor-pointer"
            >
              <span>Practice This Item Now</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {weeklyReportOpen && (
        <AiriWeeklyReportModal
          save={save}
          ledgerEvents={events}
          onClose={() => setWeeklyReportOpen(false)}
          onLaunchTarget={(target) => {
            setWeeklyReportOpen(false);
            onLaunchTarget(target);
          }}
        />
      )}
    </div>
  );
};
