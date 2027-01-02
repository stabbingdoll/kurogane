import { Activity, lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, History, Sparkles } from 'lucide-react';
import { ALL_KANJI, KANJI_BY_CHAR, KANJI_BY_STAGE, STAGE_METADATA } from './data/kanjiCatalog';
import { synthesizeAiriSessionDebrief } from './engine/airiFormula';
import {
  getMasteryRankProfileByIndex,
  MasteryRankProfile,
} from './engine/masteryRanks';
import { FieldArchiveLaunch } from './components/FieldArchiveLaunch';
import { LivingLaunch } from './components/LivingLaunch';
import { ObservatoryLaunchCard } from './components/observatory/ObservatoryLaunchCard';
import type { ObservatoryMainTab } from './components/observatory/ObservatoryStudio';
import { PromotionStudio } from './components/ui/PromotionStudio';
import { addFieldArchiveEntries, getFieldArchiveFocusKanji } from './engine/fieldArchiveEngine';
import { collectUnifiedRescueCandidates, getRescueWorkshopAvailability } from './engine/specializedSmartEngine';
import type { SpecializedSprintOutcomeParams } from './components/SpecializedLessonArena';
import type { Milestone } from './engine/masteryCareer';
import { computeMode1SessionGrade } from './engine/mode1SmartEngine';
import { playSound } from './engine/soundEngine';
import { navigateExercise, type ExerciseNavigationFrame } from './engine/exerciseNavigation';
import {
  selectMode1RoundQueue,
  selectMode2Queue,
  selectMode3Queue,
} from './engine/scheduler';
import {
  applyAiriMemoryUpdate,
  applyActiveRecallOutcome,
  applyForgeEntryOutcome,
  applyForgeTriggered,
  applyMode1Outcome,
  applyMode25ReverseOutcome,
  applyMode2Outcome,
  applyMode2PromotionGateResult,
  applyMode2WordMissReenable,
  applyMode2WordOutcome,
  applyMode3Outcome,
  applySessionCompletion,
  applySpecializedOutcome,
  applyWritingDojoOutcome,
  createEmptySaveData,
  encodeLocalSave,
  readPlayerSave,
  recordMode1KanaAttempt,
  decodeLocalSave,
  removeSavedAiriNote,
  setAiriPreferredOutfit,
  toggleSavedAiriNote,
} from './engine/storage';
import { getDefaultLifelongVault } from './engine/lifelongIdb';
import {
  applyStagedProfileArchive,
  buildFullProfileArchive,
  inspectProfileArchiveJson,
  recoverInterruptedImport,
} from './engine/profileArchive';
import { LiveSaveWriter, resumeInterruptedSave } from './engine/liveSave';
import { commitSaveMutation } from './engine/profileMerge';
import type {
  ActiveLaunchTarget,
  CommitReceipt,
  LedgerEventV2,
  ObservatoryStudioId,
  ProfileProtectionReason,
} from './types/lifelongProfile';
import {
  type Aura3MilestoneEvent,
  detectRareAura3Milestones,
  loadAnnouncedAura3Milestones,
  saveAnnouncedAura3Milestones,
  snapshotEarnedAura3Tiers,
} from './components/ui/AuraMilestoneCelebrationOverlay';
import type { EssenceId, EvolutionTier } from './engine/auraEssencePrototype';
import { ProfileVaultModal } from './components/ui/ProfileVaultModal';
import { FeedbackStudioModal } from './components/ui/FeedbackStudioModal';
import { QuickNoteOverlay } from './components/ui/QuickNoteOverlay';
import { useColorMode } from './engine/colorMode';
import { loadSavedUiSkin, saveUiSkin, UiSkinId } from './engine/uiSkin';
import {
  AiriDebriefSnapshot,
  AiriOutfitId,
  AiriSessionKanjiHighlight,
  ContextSentence,
  GameMode,
  KanjiEntry,
  Mode1ActiveRecallTarget,
  PlayerSaveData,
  SessionResultItem,
  SavedAiriNote,
  StageNumber,
} from './types/kanji';
import type { Mode2WorkspaceTab } from './components/Mode2Workspace';
import type { RoundSurvivalMeta } from './components/RoundSummary';
import { ReflectCosmicBackdrop } from './components/ReflectCosmicBackdrop';
import { SkinSwitcherBar } from './components/SkinSwitcherBar';
import { OgProfile2Hub } from './components/skins/OgProfile2Hub';
import { DisplayTweakerToggle } from './components/ui/DisplayTweakerToggle';
import { SoundToggle } from './components/ui/SoundToggle';
import { VoiceCastToggle } from './components/ui/VoiceCastToggle';
import { LiquidGlassFilterDefs } from './components/ui/LiquidButton';

// Code-split heavy non-initial arenas, modals, and alternate UI skins via React.lazy
const ObservatoryStudio = lazy(() =>
  import('./components/observatory/ObservatoryStudio').then((m) => ({
    default: m.ObservatoryStudio,
  }))
);
const AiriWeeklyReportModal = lazy(() =>
  import('./components/observatory/AiriWeeklyReportModal').then((m) => ({
    default: m.AiriWeeklyReportModal,
  }))
);
const FieldArchiveStudio = lazy(() =>
  import('./components/FieldArchiveStudio').then((m) => ({ default: m.FieldArchiveStudio }))
);
const LivingJapanese = lazy(() =>
  import('./components/LivingJapanese').then((m) => ({ default: m.LivingJapanese }))
);
const Mode1Arena = lazy(() =>
  import('./components/Mode1Arena').then((m) => ({ default: m.Mode1Arena }))
);
const Mode2Arena = lazy(() =>
  import('./components/Mode2Arena').then((m) => ({ default: m.Mode2Arena }))
);
const Mode2Workspace = lazy(() =>
  import('./components/Mode2Workspace').then((m) => ({ default: m.Mode2Workspace }))
);
const Mode3Arena = lazy(() =>
  import('./components/Mode3Arena').then((m) => ({ default: m.Mode3Arena }))
);
const FudeDojoArena = lazy(() =>
  import('./components/FudeDojoArena').then((m) => ({ default: m.FudeDojoArena }))
);
const ConjugationArena = lazy(() =>
  import('./components/ConjugationArena').then((m) => ({ default: m.ConjugationArena }))
);
const SentenceForgeArena = lazy(() =>
  import('./components/SentenceForgeArena').then((m) => ({ default: m.SentenceForgeArena }))
);
const ParticleGrammarArena = lazy(() =>
  import('./components/ParticleGrammarArena').then((m) => ({ default: m.ParticleGrammarArena }))
);
const SenseNuanceArena = lazy(() =>
  import('./components/SenseNuanceArena').then((m) => ({ default: m.SenseNuanceArena }))
);
const TalkingWithAiriArena = lazy(() =>
  import('./components/TalkingWithAiriArena').then((m) => ({ default: m.TalkingWithAiriArena }))
);
const SpecializedLessonArena = lazy(() =>
  import('./components/SpecializedLessonArena').then((m) => ({ default: m.SpecializedLessonArena }))
);
const RoundSummary = lazy(() =>
  import('./components/RoundSummary').then((m) => ({ default: m.RoundSummary }))
);
const KanjiCodexModal = lazy(() =>
  import('./components/KanjiCodexModal').then((m) => ({ default: m.KanjiCodexModal }))
);
const AuraShowcaseModal = lazy(() =>
  import('./components/AuraShowcaseModal').then((m) => ({ default: m.AuraShowcaseModal }))
);
const SessionHistoryModal = lazy(() =>
  import('./components/ui/SessionHistoryModal').then((m) => ({ default: m.SessionHistoryModal }))
);
const RankUpCelebrationOverlay = lazy(() =>
  import('./components/ui/RankUpCelebrationOverlay').then((m) => ({ default: m.RankUpCelebrationOverlay }))
);
const AuraMilestoneCelebrationOverlay = lazy(() =>
  import('./components/ui/AuraMilestoneCelebrationOverlay').then((m) => ({
    default: m.AuraMilestoneCelebrationOverlay,
  }))
);
const GlobalEffectsEditor = lazy(() =>
  import('./components/ui/GlobalEffectsEditor').then((m) => ({ default: m.GlobalEffectsEditor }))
);
const UiElementEditorDockButton = lazy(() =>
  import('./components/ui/GlobalEffectsEditor').then((m) => ({
    default: m.UiElementEditorDockButton,
  }))
);
const ReflectStageHub = lazy(() =>
  import('./components/ReflectStageHub').then((m) => ({ default: m.ReflectStageHub }))
);
const OgProfile1Hub = lazy(() =>
  import('./components/skins/OgProfile1Hub').then((m) => ({ default: m.OgProfile1Hub }))
);
const OgProfile3Hub = lazy(() =>
  import('./components/skins/OgProfile3Hub').then((m) => ({ default: m.OgProfile3Hub }))
);
const Profile2BlackShader1Hub = lazy(() =>
  import('./components/skins/checkpoints/Profile2BlackShader1Hub').then((m) => ({ default: m.Profile2BlackShader1Hub }))
);
const Profile2BlackShader2Hub = lazy(() =>
  import('./components/skins/checkpoints/Profile2BlackShader2Hub').then((m) => ({ default: m.Profile2BlackShader2Hub }))
);
const Profile2BlackShader3Hub = lazy(() =>
  import('./components/skins/checkpoints/Profile2BlackShader3Hub').then((m) => ({ default: m.Profile2BlackShader3Hub }))
);
const Profile2BlackShader4Hub = lazy(() =>
  import('./components/skins/checkpoints/Profile2BlackShader4Hub').then((m) => ({ default: m.Profile2BlackShader4Hub }))
);
const Profile2BlackShader5Hub = lazy(() =>
  import('./components/skins/checkpoints/Profile2BlackShader5Hub').then((m) => ({ default: m.Profile2BlackShader5Hub }))
);

function StudioSuspenseFallback() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-6">
      <div className="inline-flex items-center gap-3 px-4 py-2.5 rounded-full bg-[#090c14]/90 border border-white/[0.12] text-xs font-mono text-[#9aa5ba]">
        <span className="w-2 h-2 rounded-full bg-[#38bdf8] animate-pulse" />
        <span>Loading Kurogane module...</span>
      </div>
    </div>
  );
}

type ActiveScreen =
  | { view: 'hub' }
  | {
      view: 'observatory';
      initialTab?: ObservatoryMainTab;
      initialStudio?: ObservatoryStudioId;
      launchNonce?: number;
    }
  | {
      view: 'field_archive';
      initialTab?: 'collection' | 'intake' | 'study';
      launchNonce?: number;
    }
  | {
      view: 'living';
      initialRouteId?: string;
      initialSnippetId?: string;
      initialView?: 'stories' | 'grammar' | 'immersion' | 'index' | 'graph' | 'journal';
      initialGrammarTab?: 'order' | 'contrast' | 'particles' | 'blocks' | 'conjugation' | 'forge' | 'sandbox';
      initialIndexMode?: 'kanji' | 'words' | 'senses';
      initialListenFirst?: boolean;
      launchNonce?: number;
    }
  | { view: 'conjugation_arena'; launchNonce?: number }
  | { view: 'sentence_forge'; launchNonce?: number }
  | { view: 'particle_arena'; launchNonce?: number }
  | { view: 'sense_arena'; launchNonce?: number }
  | {
      view: 'talking_airi';
      initialMode?: 'free' | 'goal';
      initialGoalId?: string;
      launchNonce?: number;
    }
  | { view: 'mode2_workspace'; initialTab: Mode2WorkspaceTab; focusKanjiChar?: string | null }
  | {
      view: 'mode1';
      stage: StageNumber;
      queue: KanjiEntry[];
      roundCount: number;
      initialPhase?: 'setup' | 'playing';
      initialScript?: 'kanji' | 'hiragana' | 'katakana';
      initialDifficulty?: 'discovery' | 'guided' | 'adaptive' | 'hard';
      initialSurvivalMode?: boolean;
      launchNonce?: number;
    }
  | {
      view: 'mode2' | 'mode2_5';
      stage: StageNumber;
      queue: Array<{ kanji: KanjiEntry; sentence: ContextSentence }>;
      roundCount: number;
    }
  | { view: 'mode3'; stage: StageNumber; queue: KanjiEntry[]; roundCount: number }
  | {
      view: 'fude_dojo';
      stage: StageNumber;
      focusKanji?: KanjiEntry | null;
      initialCustomChars?: string[];
      launchNonce?: number;
    }
  | { view: 'specialized'; queue: KanjiEntry[]; focusChars?: string[] }
  | {
      view: 'summary';
      stage: StageNumber;
      mode: GameMode;
      results: SessionResultItem[];
      roundCount: number;
      airiDebrief?: AiriDebriefSnapshot;
      survivalMeta?: RoundSurvivalMeta;
    };

export default function App() {
  const [initial] = useState(() => readPlayerSave());
  const [vault] = useState(() => getDefaultLifelongVault({ encodeMirror: encodeLocalSave }));
  const [save, publishSave] = useState<PlayerSaveData>(initial.save);
  const [ready, setReady] = useState(false);
  const [protectedSave, setProtectedSave] = useState(initial.protectedSave);
  const [protectedReason, setProtectedReason] = useState<ProfileProtectionReason>(initial.protectedReason);
  const [commitReceipt, setCommitReceipt] = useState<CommitReceipt | null>(null);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [ledgerEvents, setLedgerEvents] = useState<LedgerEventV2[]>([]);
  const persistentRequestedRef = useRef(false);
  const [selectedStage, setSelectedStage] = useState<StageNumber>(save.lastPlayedStage);
  const [uiSkin, setUiSkin] = useState<UiSkinId>(() => loadSavedUiSkin());
  const { resolvedTheme } = useColorMode();
  const [screenPath, setScreenPath] = useState<readonly ExerciseNavigationFrame<ActiveScreen>[]>([
    { id: 0, screen: { view: 'hub' }, scrollY: 0 },
  ]);
  const nextScreenId = useRef(1);
  const activeFrame = screenPath[screenPath.length - 1];
  const screen = activeFrame.screen;
  const setScreen = useCallback((next: ActiveScreen, replace = false) => {
    const frame = { id: nextScreenId.current++, screen: next, scrollY: 0 };
    const previousScrollY = window.scrollY;
    setScreenPath((path) => navigateExercise(path, next.view === 'hub'
      ? { type: 'hub' }
      : replace
        ? { type: 'replace', frame }
        : { type: 'open', frame, previousScrollY }));
  }, []);
  const back = useCallback(() => {
    setScreenPath((path) => navigateExercise(path, { type: 'back' }));
  }, []);
  const exitToHub = useCallback(() => setScreen({ view: 'hub' }), [setScreen]);
  useLayoutEffect(() => {
    window.scrollTo(0, activeFrame.scrollY);
  }, [activeFrame]);
  const [codexOpen, setCodexOpen] = useState(false);
  const [codexChar, setCodexChar] = useState<string | null>(null);
  const [codexTab, setCodexTab] = useState<'kanji' | 'lexicon'>('kanji');
  const [codexStageFilter, setCodexStageFilter] = useState<StageNumber | 0>(0);
  const [auraShowcaseOpen, setAuraShowcaseOpen] = useState(false);
  const [weeklyReportOpen, setWeeklyReportOpen] = useState(false);
  const [auraShowcaseInitialChar, setAuraShowcaseInitialChar] = useState<string | undefined>(undefined);
  const [auraShowcaseInitialAuraId, setAuraShowcaseInitialAuraId] = useState<EssenceId | undefined>(undefined);
  const [aura3MilestoneQueue, setAura3MilestoneQueue] = useState<Aura3MilestoneEvent[]>([]);
  const prevAura3TiersRef = useRef<Record<string, Partial<Record<EssenceId, EvolutionTier>>> | null>(null);
  const announcedAura3Ref = useRef<Set<string> | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [rankUpBanner, setRankUpBanner] = useState<{
    fromProfile: MasteryRankProfile;
    toProfile: MasteryRankProfile;
    isPreview?: boolean;
    moment?: Milestone;
  } | null>(null);
  const sessionStart = useRef(save.totalXp);
  const [storageFull, setStorageFull] = useState(false);
  const [writer] = useState(() => new LiveSaveWriter(
    vault, initial.save, publishSave,
    ({ save: committed, events, receipt }) => {
      setCommitReceipt(receipt);
      setStorageFull(receipt.level === 'PROTECTED_VOLATILE_HALT');
      if (receipt.level === 'PROTECTED_VOLATILE_HALT') setProtectedReason('storage_halt');
      if (events.length) {
        void vault.getAllLedgerEvents().then(setLedgerEvents).catch(() => undefined);
      }
      if (events.length && !persistentRequestedRef.current) {
        persistentRequestedRef.current = true;
        void vault.requestPersistentStorage();
      }
      if (events.length && receipt.level === 'DURABLE_LOCAL_TRANSACTIONAL') {
        // An optional backup failure must never overwrite the committed mirror.
        void buildFullProfileArchive({ vault, save: committed }).then(archive =>
          vault.writeNextShadowSlot({
            payloadJson: JSON.stringify(archive),
            profileId: archive.manifest.profileId,
            saveRevision: archive.playerSave.profileMeta?.saveRevision ?? receipt.saveRevision,
            rolloverHour: archive.playerSave.profileMeta?.rolloverHour ?? 4,
            preferences: archive.preferences,
          })
        ).catch(() => setStorageFull(true));
      }
    },
    () => setStorageFull(true),
  ));
  const setSave = writer.dispatch;

  // Global subtle mechanical-glass click SFX for every button/tab that doesn't fire its own custom sound
  useEffect(() => {
    const onGlobalClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest('button, [role="tab"]') as HTMLElement | null;
      if (!btn) return;
      if ((btn as HTMLButtonElement).disabled) return;
      if (btn.closest('[data-sfx="custom"]')) return;
      playSound('uiClick');
    };
    document.addEventListener('click', onGlobalClick, true);
    return () => document.removeEventListener('click', onGlobalClick, true);
  }, []);

  // Reconcile every arena's summary against actual credited XP, including
  // writing, Forge entries, rank specialties and zero-payout outcomes.
  useEffect(() => {
    if (screen.view === 'hub' || screen.view === 'summary') sessionStart.current = save.totalXp;
  }, [screen.view, save.totalXp]);

  const rescueAvailability = useMemo(() => getRescueWorkshopAvailability(ALL_KANJI, save), [save]);
  const strugglingCount = rescueAvailability.active.length;

  // Phase 0 Transactional Boot Reconciliation, Interrupted-Import Recovery & Multi-Tab Sync
  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      try {
        const rec = await recoverInterruptedImport({ vault });
        if (active && rec.recovered && rec.restoredSave) {
          writer.hydrate(rec.restoredSave);
          setProtectedSave(false);
          setProtectedReason(null);
          return;
        }
        // An unavailable IDB must not block loading the lossless local mirror.
        await vault.drainLocalWalToIdb().catch(() => undefined);
        const auth = await vault.readAuthoritativeProfile();
        if (!active) return;

        if (initial.protectedSave) {
          writer.hydrate(initial.save, true);
          if (initial.rawBytes && initial.protectedReason === 'corrupt') {
            vault.quarantineCorruptRaw(initial.rawBytes);
          }
          return;
        }

        if (initial.rawBytes && initial.save.profileMeta?.migratedFromVersion) {
          const existingSnaps = await vault.listRecoverySnapshots();
          const hasPreMig = existingSnaps.some((s) => s.kind === 'pre_migration');
          if (!hasPreMig) {
            await vault.writeRecoverySnapshot({
              kind: 'pre_migration',
              payloadJson: initial.rawBytes,
              profileId: initial.save.profileMeta.profileId,
              saveRevision: 0,
              label: `Pre-Migration v${initial.save.profileMeta.migratedFromVersion} -> v6 Backup`,
              customId: `pre_migration_v${initial.save.profileMeta.migratedFromVersion}_to_v6`,
            });
          }
        }

        if (!active) return;
        const localRev = initial.save.profileMeta?.saveRevision ?? 0;
        let current = auth?.save;
        if (!auth || localRev > auth.saveRevision) {
          // WAL recovery may have restored raw events after a newer mirror.
          const result = await commitSaveMutation(vault, latest =>
            (latest.profileMeta?.saveRevision ?? 0) < localRev ? initial.save : latest, initial.save);
          current = result.save;
          if (active) setCommitReceipt(result.receipt);
        }
        if (!active) return;
        writer.hydrate(current ?? initial.save);
        let pending: string | null;
        try { pending = sessionStorage.getItem('kurogane_pending_save_v1'); }
        catch { return; }
        if (pending) {
          const restored = await resumeInterruptedSave(vault, current ?? initial.save, pending);
          if (active) {
            writer.hydrate(restored);
            sessionStorage.removeItem('kurogane_pending_save_v1');
          }
        }
        const hydratedEvents = await vault.getAllLedgerEvents().catch(() => [] as LedgerEventV2[]);
        if (active) setLedgerEvents(hydratedEvents);
      } catch {
        if (active) {
          if (initial.protectedSave) writer.hydrate(initial.save, true);
          setStorageFull(true);
        }
      } finally {
        if (active) setReady(true);
      }
    };
    void bootstrap();

    const unsub = vault.subscribeRemoteCommits(async (msg) => {
      try {
        const auth = await vault.readAuthoritativeProfile();
        if (active && auth && auth.saveRevision >= msg.saveRevision) {
          writer.receive(auth.save);
          const refreshed = await vault.getAllLedgerEvents().catch(() => null);
          if (active && refreshed) setLedgerEvents(refreshed);
        }
      } catch {
        // Ignore transient sibling read error
      }
    });

    return () => {
      active = false;
      unsub();
    };
  }, [vault, initial, writer]);

  useEffect(() => {
    const checkpoint = () => {
      if (!writer.busy) return true;
      try {
        const pending = writer.checkpoint();
        if (pending) sessionStorage.setItem('kurogane_pending_save_v1', pending);
        return !!pending;
      } catch { return false; }
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (commitReceipt?.level !== 'PROTECTED_VOLATILE_HALT' && checkpoint()) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('pagehide', checkpoint);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('pagehide', checkpoint);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [writer, commitReceipt?.level]);

  useEffect(() => {
    saveUiSkin(uiSkin);
  }, [uiSkin]);

  // Mirror state for accessibility & automated checks
  useEffect(() => {
    if (screen.view === 'hub') {
      document.body.dataset.state = 'title';
    } else if (screen.view === 'summary') {
      document.body.dataset.state = 'gameover';
    } else {
      document.body.dataset.state = 'playing';
    }
  }, [screen.view]);

  const startSpecializedLesson = useCallback(
    (focusChars?: string[]) => {
      const safeFocus = Array.isArray(focusChars)
        ? [...new Set(focusChars.filter((char) => Object.hasOwn(KANJI_BY_CHAR, char)))]
        : [];
      if (!safeFocus.length && !rescueAvailability.unlocked) return;
      const queue = safeFocus.length > 0
        ? collectUnifiedRescueCandidates(ALL_KANJI, save, safeFocus, Infinity)
        : rescueAvailability.active;
      setScreen({
        view: 'specialized',
        queue,
        ...(safeFocus.length > 0 ? { focusChars: safeFocus } : {}),
      });
    },
    [rescueAvailability, save, setScreen]
  );

  const combinedFocusChars = useMemo(() => {
    const merged = new Set<string>([
      ...(save.living?.focus ?? []),
      ...getFieldArchiveFocusKanji(save),
    ]);
    return Array.from(merged);
  }, [save]);

  const startMode = useCallback(
    (
      stage: StageNumber,
      mode: GameMode,
      roundCount: number,
      mode1InitialPhase: 'setup' | 'playing' = 'setup'
    ) => {
      if (mode === 'specialized') {
        startSpecializedLesson();
        return;
      }

      const stageKanji = KANJI_BY_STAGE[stage];
      setSelectedStage(stage);

      if (mode === 'mode1') {
        const queue = selectMode1RoundQueue(
          stageKanji,
          save.progress,
          roundCount,
          Date.now(),
          Math.random,
          combinedFocusChars
        );
        setScreen({ view: 'mode1', stage, queue, roundCount, initialPhase: mode1InitialPhase });
        return;
      }

      if (mode === 'mode2' || mode === 'mode2_5') {
        const queue = selectMode2Queue(stageKanji, save.progress, roundCount);
        if (queue.length === 0) return;
        setScreen({ view: mode, stage, queue, roundCount });
        return;
      }

      if (mode === 'mode3') {
        const queue = selectMode3Queue(stageKanji, save.progress, Math.max(1, roundCount));
        if (queue.length === 0) return;
        setScreen({ view: 'mode3', stage, queue, roundCount });
        return;
      }

      if (mode === 'fude_dojo') {
        setScreen({ view: 'fude_dojo', stage, launchNonce: Date.now() });
      }
    },
    [save.progress, combinedFocusChars, setScreen, startSpecializedLesson]
  );

  const openObservatory = useCallback(
    (tab: ObservatoryMainTab = 'pulse', studio?: ObservatoryStudioId) => {
      setScreen({
        view: 'observatory',
        initialTab: tab,
        initialStudio: studio,
        launchNonce: Date.now(),
      });
    },
    [setScreen]
  );

  const openAuraGallery = useCallback((char?: string, auraId?: EssenceId) => {
    setAuraShowcaseInitialChar(char);
    setAuraShowcaseInitialAuraId(auraId);
    setAuraShowcaseOpen(true);
  }, []);

  // Detect newly unlocked RARE Aura 3.0 milestones after save updates (deduplicated per char/aura/tier)
  useEffect(() => {
    if (!announcedAura3Ref.current) {
      announcedAura3Ref.current = loadAnnouncedAura3Milestones();
    }
    if (!prevAura3TiersRef.current) {
      prevAura3TiersRef.current = snapshotEarnedAura3Tiers(save.progress);
      return;
    }
    const newlyEarned = detectRareAura3Milestones(
      prevAura3TiersRef.current,
      save.progress,
      announcedAura3Ref.current
    );
    prevAura3TiersRef.current = snapshotEarnedAura3Tiers(save.progress);
    if (newlyEarned.length > 0) {
      for (const m of newlyEarned) announcedAura3Ref.current.add(m.key);
      saveAnnouncedAura3Milestones(announcedAura3Ref.current);
      setAura3MilestoneQueue((q) => [...q, ...newlyEarned]);
    }
  }, [save.progress]);

  type LocalAuraPracticeShortcutTarget =
    | { kind: 'mode1'; char: string; track?: 'english' | 'hiragana' | 'dual'; hardCrucible?: boolean }
    | { kind: 'rescue'; char: string }
    | { kind: 'living'; char: string; mode?: 'routes' | 'listen' | 'immersion' | 'senses' | 'index_listen' }
    | { kind: 'fude'; char: string }
    | { kind: 'kiwami'; char: string }
    | { kind: 'field_archive'; char: string }
    | { kind: 'observatory'; studio?: ObservatoryStudioId };

  const handleAuraPracticeShortcut = useCallback(
    (target: LocalAuraPracticeShortcutTarget) => {
      setAuraShowcaseOpen(false);
      if (target.kind === 'observatory') {
        openObservatory(target.studio ? 'studios' : 'auras', target.studio);
        return;
      }
      if (target.kind === 'rescue') {
        startSpecializedLesson([target.char]);
        return;
      }
      if (target.kind === 'field_archive') {
        setScreen({ view: 'field_archive', initialTab: 'study', launchNonce: Date.now() });
        return;
      }
      if (target.kind === 'living') {
        const viewMap: Record<NonNullable<typeof target.mode>, 'stories' | 'grammar' | 'immersion' | 'index'> = {
          routes: 'stories',
          listen: 'stories',
          immersion: 'immersion',
          senses: 'index',
          index_listen: 'index',
        };
        setScreen({
          view: 'living',
          initialView: target.mode ? viewMap[target.mode] : 'stories',
          launchNonce: Date.now(),
        });
        return;
      }
      const entry = ALL_KANJI.find((k) => k.char === target.char) ?? null;
      const st = entry?.stage ?? selectedStage;
      if (target.kind === 'fude') {
        setSelectedStage(st);
        setScreen({ view: 'fude_dojo', stage: st, focusKanji: entry, launchNonce: Date.now() });
        return;
      }
      if (target.kind === 'kiwami') {
        setSelectedStage(st);
        startMode(st, 'mode3', 3);
        return;
      }
      // Mode 1 Kanji Forge (supports optional hardCrucible / focus char)
      const stageKanji = KANJI_BY_STAGE[st];
      const baseQueue = selectMode1RoundQueue(
        stageKanji,
        save.progress,
        STAGE_METADATA[st].defaultRounds,
        Date.now(),
        Math.random,
        [target.char, ...combinedFocusChars]
      );
      const queue = entry
        ? [entry, ...baseQueue.filter((k) => k.char !== entry.char)].slice(
            0,
            STAGE_METADATA[st].defaultRounds
          )
        : baseQueue;
      setSelectedStage(st);
      setScreen({
        view: 'mode1',
        stage: st,
        queue,
        roundCount: queue.length,
        initialPhase: 'setup',
        initialSurvivalMode: Boolean(target.hardCrucible),
        launchNonce: Date.now(),
      });
    },
    [openObservatory, startSpecializedLesson, setScreen, selectedStage, startMode, save.progress, combinedFocusChars]
  );

  const handleLaunchActiveTarget = useCallback(
    (target: ActiveLaunchTarget) => {
      const toStage = (n?: number): StageNumber =>
        n && n >= 1 && n <= 7 ? (n as StageNumber) : selectedStage;

      if (target.kind === 'conjugation_arena') {
        setScreen({ view: 'conjugation_arena', launchNonce: Date.now() });
        return;
      }
      if (target.kind === 'sentence_forge') {
        setScreen({ view: 'sentence_forge', launchNonce: Date.now() });
        return;
      }
      if (target.kind === 'particle_arena') {
        setScreen({ view: 'particle_arena', launchNonce: Date.now() });
        return;
      }
      if (target.kind === 'sense_arena') {
        setScreen({ view: 'sense_arena', launchNonce: Date.now() });
        return;
      }
      if (target.kind === 'talking_airi') {
        setScreen({
          view: 'talking_airi',
          initialMode: target.mode,
          initialGoalId: target.goalId,
          launchNonce: Date.now(),
        });
        return;
      }
      if (target.kind === 'living') {
        const normalizedTab = target.tab === 'senses' ? 'index' : target.tab;
        const gTab =
          target.grammarTab === 'particles'
            ? 'particles'
            : target.grammarTab === 'verbs'
              ? 'contrast'
              : target.grammarTab === 'conjugation'
                ? 'conjugation'
                : target.grammarTab === 'build'
                  ? 'sandbox'
                  : undefined;
        setScreen({
          view: 'living',
          initialRouteId: target.routeId,
          initialSnippetId: target.snippetId,
          initialView: normalizedTab,
          initialGrammarTab: gTab,
          initialIndexMode: target.tab === 'senses' ? 'senses' : target.indexMode,
          initialListenFirst: target.listenFirst,
          launchNonce: Date.now(),
        });
        return;
      }
      if (target.kind === 'field_archive') {
        setScreen({
          view: 'field_archive',
          initialTab: target.tab,
          launchNonce: Date.now(),
        });
        return;
      }
      if (target.kind === 'fude_dojo') {
        const entry = target.focusChar
          ? ALL_KANJI.find((k) => k.char === target.focusChar) ?? null
          : null;
        const st = entry?.stage ?? toStage(target.stage);
        setSelectedStage(st);
        setScreen({
          view: 'fude_dojo',
          stage: st,
          focusKanji: entry,
          initialCustomChars: target.customChars,
          launchNonce: Date.now(),
        });
        return;
      }
      if (target.kind === 'specialized') {
        startSpecializedLesson(target.focusChars);
        return;
      }
      if (target.kind === 'mode3') {
        const st = toStage(target.stage);
        startMode(st, 'mode3', 3);
        return;
      }
      // Mode 1 Kanji / Hiragana / Katakana Forge
      const firstFocus = target.focusChars?.[0];
      const entry = firstFocus ? ALL_KANJI.find((k) => k.char === firstFocus) ?? null : null;
      const st = entry?.stage ?? toStage(target.stage);
      const stageKanji = KANJI_BY_STAGE[st];
      const priorityChars = [...(target.focusChars ?? []), ...combinedFocusChars];
      const baseQueue = selectMode1RoundQueue(
        stageKanji,
        save.progress,
        STAGE_METADATA[st].defaultRounds,
        Date.now(),
        Math.random,
        priorityChars
      );
      const queue = entry
        ? [entry, ...baseQueue.filter((k) => k.char !== entry.char)].slice(
            0,
            STAGE_METADATA[st].defaultRounds
          )
        : baseQueue;
      setSelectedStage(st);
      setScreen({
        view: 'mode1',
        stage: st,
        queue,
        roundCount: queue.length,
        initialPhase: 'setup',
        initialScript: target.script ?? 'kanji',
        initialDifficulty: target.difficulty,
        launchNonce: Date.now(),
      });
    },
    [selectedStage, save.progress, combinedFocusChars, setScreen, startMode, startSpecializedLesson]
  );

  // Support ?autostart=1 to jump straight into Stage 1 Mode 1 gameplay
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const st: StageNumber = 1;
      const queue = selectMode1RoundQueue(
        KANJI_BY_STAGE[st],
        save.progress,
        STAGE_METADATA[st].defaultRounds
      );
      setScreen({
        view: 'mode1',
        stage: st,
        queue,
        roundCount: STAGE_METADATA[st].defaultRounds,
        initialPhase: 'playing',
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Enter key on hub starts Mode 1 for selected stage
  useEffect(() => {
    if (screen.view !== 'hub' || codexOpen || auraShowcaseOpen || weeklyReportOpen || historyOpen || feedbackOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLButtonElement ||
        (e.target instanceof HTMLElement && e.target.isContentEditable) ||
        (e.target instanceof Element &&
          (e.target.closest('dialog') || e.target.closest('[data-testid="quicknote-window"]')))
      ) {
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        startMode(selectedStage, 'mode1', STAGE_METADATA[selectedStage].defaultRounds);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen.view, codexOpen, auraShowcaseOpen, weeklyReportOpen, historyOpen, feedbackOpen, selectedStage, startMode]);

  const handleSelectAiriOutfit = useCallback((outfit: AiriOutfitId) => {
    setSave((prev) => setAiriPreferredOutfit(prev, outfit));
  }, []);

  const handleRecordWritingOutcome = useCallback(
    (params: {
      char: string;
      avgAccuracy: number;
      mistakes: number;
      strictness: 'guided' | 'ghost' | 'start_dot' | 'blind';
      xpEarned: number;
      isClean: boolean;
      skipped?: boolean;
      sessionKind?: 'practice_drill' | 'blind_exam';
      examPromptType?: 'meaning' | 'hiragana';
      examPassed?: boolean;
    }) => {
      setSave((prev) => applyWritingDojoOutcome(prev, params));
    },
    []
  );

  const handleToggleSaveAiriNote = useCallback(
    (note: Omit<SavedAiriNote, 'id' | 'savedAt'> & { id?: string }) => {
      setSave((prev) => toggleSavedAiriNote(prev, note));
    },
    []
  );

  const handleRemoveSavedAiriNote = useCallback((noteId: string) => {
    setSave((prev) => removeSavedAiriNote(prev, noteId));
  }, []);

  const handleRecordAiriTelemetry = useCallback(
    (patch: Parameters<typeof applyAiriMemoryUpdate>[1]) => {
      setSave((prev) => applyAiriMemoryUpdate(prev, patch));
    },
    []
  );

  const handleRecordKanaOutcome = useCallback(
    (params: Parameters<typeof recordMode1KanaAttempt>[1]) => {
      setSave((prev) => recordMode1KanaAttempt(prev, params));
    },
    []
  );

  const handleMode1Answer = useCallback(
    (params: {
      char: string;
      score: number;
      wrongAttempts: number;
      hintsUsed: number;
      skipped: boolean;
      lost?: boolean;
      gaveUp?: boolean;
      paceRatio?: number;
      elapsedMs?: number;
      choiceCount?: number;
      isHardCrucible?: boolean;
      xpEarned?: number;
      testedMeanings?: string[];
      promptType?: 'english' | 'hiragana';
      lockedCorrectTargets?: string[];
      missedTargets?: string[];
      masteredHiraganaWordKeys?: string[];
      studied?: boolean;
      difficulty?: 'discovery' | 'guided' | 'adaptive' | 'hard';
      isSurvivalMode?: boolean;
      evidenceWeight?: number;
      attemptId?: string;
    }) => {
      setSave((prev) => applyMode1Outcome(prev, params));
    },
    []
  );

  const handleForgeTriggered = useCallback((char: string) => {
    setSave((prev) => applyForgeTriggered(prev, char));
  }, []);

  const handleForgeEntry = useCallback(
    (params: {
      char: string;
      kind: 'reading' | 'word';
      canonicalId: string;
      xpAwarded: number;
      isPerfectScript: boolean;
      elapsedMs?: number;
      isFuzzyOrAssisted?: boolean;
    }) => {
      setSave((prev) => applyForgeEntryOutcome(prev, params));
    },
    []
  );

  const handleActiveRecallOutcome = useCallback(
    (params: {
      target: Mode1ActiveRecallTarget;
      clean: boolean;
      gaveUp?: boolean;
      hadTypoBeforeSuccess?: boolean;
      wrongAttempts: number;
      elapsedMs: number;
      difficulty?: 'discovery' | 'guided' | 'adaptive' | 'hard';
      isSurvivalMode?: boolean;
      evidenceWeight?: number;
      resolvedTargetId?: string;
      resolvedForm?: string;
      resolvedKind?: 'reading' | 'word' | 'meaning';
      bonusAwarded?: boolean;
      attemptId?: string;
    }) => {
      setSave((prev) => applyActiveRecallOutcome(prev, params));
    },
    []
  );

  const handleMode2Answer = useCallback(
    (params: {
      char: string;
      sentenceId: string;
      score: number;
      skipped: boolean;
      wrongAttempts?: number;
      usedRomaji?: boolean;
      usedHint?: boolean;
    }) => {
      setSave((prev) => applyMode2Outcome(prev, params));
    },
    []
  );

  const handleMode2WordOutcome = useCallback(
    (params: Parameters<typeof applyMode2WordOutcome>[1]) => {
      setSave((prev) => applyMode2WordOutcome(prev, params));
    },
    []
  );

  const handleMode2WordMiss = useCallback((wordKey: string) => {
    setSave((prev) => applyMode2WordMissReenable(prev, wordKey));
  }, []);

  const handleMode25ReverseOutcome = useCallback(
    (params: Parameters<typeof applyMode25ReverseOutcome>[1]) => {
      setSave((prev) => applyMode25ReverseOutcome(prev, params));
    },
    []
  );

  const handleMode2PromotionGate = useCallback(
    (params: Parameters<typeof applyMode2PromotionGateResult>[1]) => {
      setSave((prev) => applyMode2PromotionGateResult(prev, params));
    },
    []
  );

  const handleMode2SessionComplete = useCallback(
    (params: {
      rounds: number;
      averageScore: number;
      perfectCount: number;
      totalPoints: number;
      xpEarned: number;
      lostCount?: number;
      grade?: string;
      avgMisses?: number;
    }) => {
      setSave((prev) => {
        const debrief = synthesizeAiriSessionDebrief({
          mode: 'mode2',
          results: [],
          grade: params.grade ?? (params.averageScore >= 90 ? 'S' : params.averageScore >= 75 ? 'A' : 'B'),
          averageScore: params.averageScore,
          perfectCount: params.perfectCount,
          lostCount: params.lostCount ?? 0,
          hintsUsed: 0,
          fastSlips: 0,
          outfitId: prev.airiMemory?.preferredOutfit ?? 'tactical_operator',
          prevSessionAvg: prev.sessions[0]?.averageScore ?? null,
          airiMemory: prev.airiMemory,
        });
        return applySessionCompletion(prev, {
          stage: selectedStage,
          mode: 'mode2',
          rounds: params.rounds,
          averageScore: params.averageScore,
          perfectCount: params.perfectCount,
          totalPoints: params.totalPoints,
          xpEarned: params.xpEarned,
          lostCount: params.lostCount,
          grade: params.grade,
          avgMisses: params.avgMisses,
          airiDebrief: debrief,
        });
      });
    },
    [selectedStage]
  );

  const handleMode25SessionComplete = useCallback(
    (params: {
      rounds: number;
      averageScore: number;
      perfectCount: number;
      totalPoints: number;
      xpEarned: number;
      lostCount?: number;
      grade?: string;
      avgMisses?: number;
    }) => {
      setSave((prev) => {
        const debrief = synthesizeAiriSessionDebrief({
          mode: 'mode2_5',
          results: [],
          grade: params.grade ?? (params.averageScore >= 90 ? 'S' : params.averageScore >= 75 ? 'A' : 'B'),
          averageScore: params.averageScore,
          perfectCount: params.perfectCount,
          lostCount: params.lostCount ?? 0,
          hintsUsed: 0,
          fastSlips: 0,
          outfitId: prev.airiMemory?.preferredOutfit ?? 'tactical_operator',
          prevSessionAvg: prev.sessions[0]?.averageScore ?? null,
          airiMemory: prev.airiMemory,
        });
        return applySessionCompletion(prev, {
          stage: selectedStage,
          mode: 'mode2_5',
          rounds: params.rounds,
          averageScore: params.averageScore,
          perfectCount: params.perfectCount,
          totalPoints: params.totalPoints,
          xpEarned: params.xpEarned,
          lostCount: params.lostCount,
          grade: params.grade,
          avgMisses: params.avgMisses,
          airiDebrief: debrief,
        });
      });
    },
    [selectedStage]
  );

  const handleSpecializedOutcome = useCallback(
    (params: SpecializedSprintOutcomeParams) => {
      setSave((prev) => applySpecializedOutcome(prev, params));
    },
    []
  );

  const handleMode3Mastery = useCallback(
    (params: { char: string; score: number; masteryEarned: boolean }) => {
      setSave((prev) => applyMode3Outcome(prev, params));
    },
    []
  );

  const handleFinishSession = useCallback(
    (
      stage: StageNumber,
      mode: GameMode,
      roundCount: number,
      results: SessionResultItem[],
      sessionMeta?: {
        durationSec?: number;
        hintsUsed?: number;
        fastSlips?: number;
        partialCreditCount?: number;
        survivalMode?: boolean;
        survivalCleared?: boolean;
        survivalLivesLeft?: number;
        survivalMaxLives?: number;
        crucibleBadgesEarned?: string[];
      },
      returnToSetup = false
    ) => {
      const totalPoints = results.reduce((s, r) => s + r.score, 0);
      const startXp = sessionStart.current;
      const averageScore = results.length > 0 ? Math.round(totalPoints / results.length) : 0;
      const perfectThreshold = mode === 'specialized' ? 100 : 95;
      const perfectCount = results.filter((r) => !r.lost && r.score >= perfectThreshold).length;
      const gradeReport = computeMode1SessionGrade(results);
      const hintsUsed = sessionMeta?.hintsUsed ?? results.reduce((s, r) => s + r.hintsUsed, 0);
      const fastSlips = sessionMeta?.fastSlips ?? 0;

      const kanjiHighlights: AiriSessionKanjiHighlight[] = results.filter(r => 'kanji' in r).slice(0, 20).map((r) => ({
        char: r.kanji.char,
        meaning: r.kanji.meaning,
        score: r.score,
        wrongAttempts: r.wrongAttempts,
        hintsUsed: r.hintsUsed,
        ...(r.lost ? { lost: true } : {}),
      }));

      const outfitId = save.airiMemory?.preferredOutfit ?? 'tactical_operator';
      const airiDebrief = synthesizeAiriSessionDebrief({
        mode,
        results,
        grade: gradeReport.grade,
        averageScore,
        perfectCount,
        lostCount: gradeReport.lostCount,
        hintsUsed,
        fastSlips,
        outfitId,
        prevSessionAvg: save.sessions[0]?.averageScore ?? null,
        airiMemory: save.airiMemory,
      });

      const survivalMeta: RoundSurvivalMeta | undefined = sessionMeta?.survivalMode
        ? {
            survivalMode: true,
            survivalCleared: sessionMeta.survivalCleared,
            survivalLivesLeft: sessionMeta.survivalLivesLeft,
            survivalMaxLives: sessionMeta.survivalMaxLives,
            crucibleBadgesEarned: sessionMeta.crucibleBadgesEarned,
          }
        : undefined;

      setSave((prev) =>
        applySessionCompletion(prev, {
          stage,
          mode,
          rounds: results.length,
          averageScore,
          perfectCount,
          totalPoints,
          xpEarned: Math.max(0, prev.totalXp - startXp),
          lostCount: gradeReport.lostCount,
          grade: gradeReport.grade,
          avgMisses: gradeReport.avgMisses,
          durationSec: sessionMeta?.durationSec,
          hintsUsed,
          fastSlips,
          partialCreditCount: sessionMeta?.partialCreditCount,
          kanjiHighlights,
          airiDebrief,
          survivalMode: sessionMeta?.survivalMode,
          survivalCleared: sessionMeta?.survivalCleared,
          survivalLivesLeft: sessionMeta?.survivalLivesLeft,
          survivalMaxLives: sessionMeta?.survivalMaxLives,
          crucibleBadgesEarned: sessionMeta?.crucibleBadgesEarned,
        })
      );

      setScreen(
        { view: 'summary', stage, mode, results, roundCount, airiDebrief, survivalMeta },
        !returnToSetup
      );
    },
    [save.airiMemory, save.sessions, setScreen]
  );

  const handleExportSave = () => {
    void buildFullProfileArchive({ vault, save })
      .then((archive) => {
        const blob = new Blob([JSON.stringify(archive, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `kurogane-profile-${new Date().toISOString().slice(0, 10)}.kurogane-profile.json`;
        a.click();
        URL.revokeObjectURL(url);
        setSave((prev) => ({
          ...prev,
          profileMeta: prev.profileMeta
            ? { ...prev.profileMeta, lastExternalBackupAt: archive.manifest.exportedAt }
            : prev.profileMeta,
        }));
      })
      .catch(() => {
        const blob = new Blob([JSON.stringify(save, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `kurogane-kanji-save-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
      });
  };

  const handleImportSave = (jsonText: string): boolean => {
    try {
      const parsed = JSON.parse(jsonText) as Record<string, unknown>;
      if (parsed && parsed.format === 'kurogane.lifelong.profile.v1') {
        void inspectProfileArchiveJson(jsonText).then(async (res) => {
          if (!res.ok) return;
          await writer.flush();
          await applyStagedProfileArchive({
            vault,
            targetArchive: res.archive,
            currentSave: save,
            replaceEvents: true,
          });
          writer.hydrate(res.archive.playerSave);
          setProtectedSave(false);
          setProtectedReason(null);
          void vault.getAllLedgerEvents().then(setLedgerEvents).catch(() => undefined);
        });
        return true;
      }
      const incoming = decodeLocalSave(jsonText, true);
      if (protectedSave) writer.hydrate(save);
      setSave(incoming);
      setProtectedSave(false);
      setProtectedReason(null);
      return true;
    } catch {
      return false;
    }
  };

  const handleResetProgress = () => {
    const empty = createEmptySaveData();
    if (protectedSave) writer.hydrate(save);
    setSave(empty);
    setLedgerEvents([]);
    setProtectedSave(false);
    setProtectedReason(null);
  };

  const activeScreenLabel =
    screen.view === 'observatory'
      ? 'Intelligence Observatory · 観測所'
      : screen.view === 'field_archive'
        ? 'Field Archive · 言葉の採集'
        : screen.view === 'living'
          ? 'Living Japanese'
          : screen.view === 'mode1'
      ? `Kanji Forge · ${STAGE_METADATA[screen.stage].shortCode}`
      : screen.view === 'mode2_workspace'
        ? 'Bishoujo Studio · Story & Reverse'
        : screen.view === 'mode3'
          ? `Kiwami Mastery Trial 「極」`
          : screen.view === 'fude_dojo'
            ? 'Fude Calligraphy Dojo 「筆道場」'
            : screen.view === 'specialized'
              ? 'Specialized Rescue Sprint'
              : screen.view === 'summary'
                ? 'Session Report'
                : 'Training Studio';
  const promotion = (telemetry?: import('./engine/masteryRanks').MasteryTelemetrySnapshot) =>
    <PromotionStudio save={save} stage={selectedStage} update={setSave} telemetry={telemetry}
    openAuras={() => setAuraShowcaseOpen(true)}
    kiwami={k => {
      sessionStart.current = save.totalXp;
      setSelectedStage(k.stage);
      setScreen({ view: 'mode3', stage: k.stage, queue: [k], roundCount: 1 });
    }}
    celebrate={moment => setRankUpBanner({
      fromProfile: getMasteryRankProfileByIndex(moment.rank - 2),
      toProfile: getMasteryRankProfileByIndex(moment.rank - 1),
      moment,
    })} />;

  if (!ready) return <div role="status">Opening your Kurogane profile…</div>;

  return (
    <div
      data-skin={uiSkin}
      data-theme={resolvedTheme}
      className="metallic-canvas min-h-screen text-[#e8ecf2]"
    >
      <LiquidGlassFilterDefs />
      {(storageFull || protectedSave || commitReceipt?.level === 'DEGRADED_LOCAL_WAL_COMPLETE' || commitReceipt?.level === 'PROTECTED_VOLATILE_HALT') && (
        <div
          role="alert"
          className={`fixed bottom-4 left-4 right-4 z-[250] mx-auto max-w-xl rounded-xl border p-4 shadow-xl ${
            commitReceipt?.level === 'PROTECTED_VOLATILE_HALT' || protectedSave
              ? 'border-rose-400 bg-rose-950/95 text-rose-100'
              : 'border-amber-400 bg-slate-950 text-amber-100'
          }`}
        >
          {protectedReason === 'newer_version'
            ? 'This profile was saved by a newer version of Kurogane. Autosave is paused so your newer data is untouched.'
            : protectedSave
              ? 'The saved profile could not be loaded cleanly. Autosave is paused to protect original bytes.'
              : commitReceipt?.level === 'PROTECTED_VOLATILE_HALT'
                ? `Storage unavailable — ${commitReceipt.unarchivedEventCount} raw events are preserved safely in memory. Export your portable profile before closing this tab.`
                : storageFull
                  ? 'Profile or backup write interrupted. Keep this tab open and export a copy.'
                : `Degraded storage mode (IndexedDB offline) — ${commitReceipt?.unarchivedEventCount ?? 0} raw events preserved in Local WAL.`}
          <button className="ml-3 font-semibold underline" onClick={handleExportSave}>
            Export Full Profile
          </button>
          <button className="ml-3 font-semibold underline" onClick={() => setVaultOpen(true)}>
            Open Vault
          </button>
        </div>
      )}
      <ProfileVaultModal
        open={vaultOpen}
        onClose={() => setVaultOpen(false)}
        vault={vault}
        save={save}
        receipt={commitReceipt}
        protectedReason={protectedReason}
        onApplySave={(next) => {
          writer.hydrate(next);
          setProtectedSave(false);
          setProtectedReason(null);
          setStorageFull(false);
        }}
        onChangeRolloverHour={(hour) => {
          setSave((prev) => ({
            ...prev,
            profileMeta: prev.profileMeta
              ? { ...prev.profileMeta, rolloverHour: hour }
              : prev.profileMeta,
          }));
        }}
        onExternalBackupRecorded={(exportedAt) => {
          setSave((prev) => ({
            ...prev,
            profileMeta: prev.profileMeta
              ? { ...prev.profileMeta, lastExternalBackupAt: exportedAt }
              : prev.profileMeta,
          }));
        }}
      />
      {uiSkin === 'reflect' && (
        <ReflectCosmicBackdrop variant={screen.view === 'hub' ? 'hub' : 'arena'} />
      )}

      {/* Persistent Floating Reflect Glass Chrome Bar Across ALL Inner Screens */}
      {uiSkin === 'reflect' && screen.view !== 'hub' && (
        <header
          data-testid="reflect-arena-topbar"
          className="sticky top-0 z-30 bg-[#030014]/55 backdrop-blur-xl"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="inline-flex items-center gap-2.5 shrink-0">
                <span className="w-7 h-7 rounded-[8px] bg-gradient-to-br from-[#9465ff]/55 via-[#4c1d95]/75 to-[#030014] border border-[#cfb8ff]/45 shadow-[inset_0_0_10px_rgba(207,184,255,0.45)] flex items-center justify-center">
                  <span className="font-[var(--font-kanji)] text-sm font-semibold text-white">鉄</span>
                </span>
                <span className="hidden sm:inline text-sm font-medium text-[#f4f0ff] tracking-tight">
                  Kurogane Kanji
                </span>
              </div>

              <span className="reflect-badge inline-flex items-center gap-1.5 px-3 py-0.5 text-[11px] font-medium truncate">
                <Sparkles className="w-3 h-3 text-[#cfb8ff] shrink-0" />
                <span className="reflect-badge-text truncate">{activeScreenLabel}</span>
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setHistoryOpen(true)}
                className="reflect-btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium cursor-pointer"
              >
                <History className="w-3.5 h-3.5 text-[#38bdf8]" />
                <span className="hidden sm:inline">History</span>
              </button>

              <button
                type="button"
                onClick={() => setAuraShowcaseOpen(true)}
                className="reflect-btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#c084fc]" />
                <span className="hidden sm:inline">Auras</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCodexChar(null);
                  setCodexStageFilter(0);
                  setCodexOpen(true);
                }}
                className="reflect-btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#f5d076]" />
                <span className="hidden sm:inline">Codex</span>
              </button>

              <SkinSwitcherBar activeSkin={uiSkin} onSelectSkin={setUiSkin} variant="reflect" />
            </div>
          </div>
          <div className="reflect-hairline-x max-w-6xl mx-auto" />
        </header>
      )}

      <main className="relative z-10 min-h-screen">
        {screenPath.map(({ id, screen }) => (
          <Activity key={id} mode={id === activeFrame.id ? 'visible' : 'hidden'}>
        <Suspense fallback={<StudioSuspenseFallback />}>
        {screen.view === 'hub' && uiSkin !== 'profile2' && uiSkin !== 'profile2_bs1' && uiSkin !== 'profile1' && (
          <div className="max-w-6xl mx-auto px-4 pt-5">
            {promotion()}
            {uiSkin !== 'reflect' && (
              <>
                <FieldArchiveLaunch save={save} open={() => setScreen({ view: 'field_archive', launchNonce: Date.now() })} />
                <LivingLaunch save={save} open={() => setScreen({ view: 'living', launchNonce: Date.now() })} />
              </>
            )}
          </div>
        )}
        {screen.view === 'hub' && (uiSkin === 'profile2_bs1' || uiSkin === 'profile1') && (
          <div className="max-w-6xl mx-auto px-4 pt-4">
            <FieldArchiveLaunch save={save} open={() => setScreen({ view: 'field_archive', launchNonce: Date.now() })} />
            <LivingLaunch save={save} open={() => setScreen({ view: 'living', launchNonce: Date.now() })} />
          </div>
        )}
        {screen.view === 'hub' &&
          (() => {
            const hubProps = {
              save,
              selectedStage,
              onSelectStage: setSelectedStage,
              onStartMode: startMode,
              onOpenMode2Workspace: (initialTab: Mode2WorkspaceTab) =>
                setScreen({ view: 'mode2_workspace', initialTab }),
              onOpenFieldArchive: () => setScreen({ view: 'field_archive', launchNonce: Date.now() }),
              onOpenLiving: () => setScreen({ view: 'living', launchNonce: Date.now() }),
              onOpenObservatory: openObservatory,
              onOpenVault: () => setVaultOpen(true),
              onOpenFeedback: () => setFeedbackOpen(true),
              onStartSpecialized: startSpecializedLesson,
              onOpenCodex: (
                focusChar?: string | null,
                initialTab: 'kanji' | 'lexicon' = 'kanji',
                stageFilter: StageNumber | 0 = 0
              ) => {
                setCodexChar(focusChar ?? null);
                setCodexTab(initialTab);
                setCodexStageFilter(stageFilter);
                setCodexOpen(true);
              },
              onOpenAuraShowcase: () => setAuraShowcaseOpen(true),
              onOpenSessionHistory: () => setHistoryOpen(true),
              onPreviewRankUp: (fromProfile: MasteryRankProfile, toProfile: MasteryRankProfile) =>
                setRankUpBanner({ fromProfile, toProfile, isPreview: true }),
              activeSkin: uiSkin,
              onSelectSkin: setUiSkin,
              onExportSave: handleExportSave,
              onImportSave: handleImportSave,
              onResetProgress: handleResetProgress,
            };
            if (uiSkin === 'reflect') return <ReflectStageHub {...hubProps} />;
            if (uiSkin === 'profile2') return <OgProfile2Hub {...hubProps} ledgerEvents={ledgerEvents} onLaunchActiveTarget={handleLaunchActiveTarget} promotion={() => (
              <ObservatoryLaunchCard
                save={save}
                ledgerEvents={ledgerEvents}
                onOpenObservatory={(tab) => openObservatory(tab)}
                onOpenWeeklyReport={() => {
                  playSound('modalOpen');
                  setWeeklyReportOpen(true);
                }}
                onLaunchTarget={handleLaunchActiveTarget}
              />
            )} />;
            if (uiSkin === 'profile3') return <OgProfile3Hub {...hubProps} />;
            if (uiSkin === 'profile2_bs1') return <Profile2BlackShader1Hub {...hubProps} />;
            if (uiSkin === 'profile2_bs2') return <Profile2BlackShader2Hub {...hubProps} />;
            if (uiSkin === 'profile2_bs3') return <Profile2BlackShader3Hub {...hubProps} />;
            if (uiSkin === 'profile2_bs4') return <Profile2BlackShader4Hub {...hubProps} />;
            if (uiSkin === 'profile2_bs5') return <Profile2BlackShader5Hub {...hubProps} />;
            return <OgProfile1Hub {...hubProps} />;
          })()}

        {screen.view === 'observatory' && (
          <ObservatoryStudio
            key={screen.launchNonce ?? 0}
            save={save}
            vault={vault}
            initialTab={screen.initialTab}
            initialStudio={screen.initialStudio}
            onUpdateSave={setSave}
            onLaunchTarget={handleLaunchActiveTarget}
            onOpenVault={() => setVaultOpen(true)}
            onOpenFeedback={() => setFeedbackOpen(true)}
            onOpenAuraGallery={openAuraGallery}
            onBack={back}
            onClose={exitToHub}
          />
        )}

        {screen.view === 'field_archive' && (
          <FieldArchiveStudio
            key={screen.launchNonce ?? 0}
            save={save}
            update={setSave}
            initialTab={screen.initialTab}
            openObservatory={openObservatory}
            onBack={back}
            close={exitToHub}
            openCodex={(ch) => {
              setCodexChar(ch);
              setCodexTab('kanji');
              setCodexStageFilter(0);
              setCodexOpen(true);
            }}
            openLiving={(target) => {
              setScreen({
                view: 'living',
                initialRouteId: target.routeId,
                initialSnippetId: target.snippetId,
                launchNonce: Date.now(),
              });
            }}
          />
        )}
        {screen.view === 'living' && <LivingJapanese key={screen.launchNonce ?? 0} save={save} update={setSave}
          initialRouteId={screen.initialRouteId}
          initialSnippetId={screen.initialSnippetId}
          initialView={screen.initialView}
          initialGrammarTab={screen.initialGrammarTab}
          initialIndexMode={screen.initialIndexMode}
          initialListenFirst={screen.initialListenFirst}
          onOpenExtractedArena={(arena) => setScreen({ view: arena, launchNonce: Date.now() })}
          openObservatory={openObservatory}
          onBack={back}
          close={exitToHub}
          openCodex={ch=>{setCodexChar(ch);setCodexTab('kanji');setCodexStageFilter(0);setCodexOpen(true)}}
          openFudeDojo={ch=>{
            const entry = ALL_KANJI.find((k) => k.char === ch);
            if (!entry) return;
            setSelectedStage(entry.stage);
            setScreen({ view: 'fude_dojo', stage: entry.stage, focusKanji: entry, launchNonce: Date.now() });
          }}/>}
        {screen.view === 'conjugation_arena' && (
          <ConjugationArena
            key={screen.launchNonce ?? 0}
            save={save}
            update={setSave}
            onBack={exitToHub}
          />
        )}
        {screen.view === 'sentence_forge' && (
          <SentenceForgeArena
            key={screen.launchNonce ?? 0}
            save={save}
            update={setSave}
            onBack={exitToHub}
          />
        )}
        {screen.view === 'particle_arena' && (
          <ParticleGrammarArena
            key={screen.launchNonce ?? 0}
            save={save}
            update={setSave}
            onBack={exitToHub}
          />
        )}
        {screen.view === 'sense_arena' && (
          <SenseNuanceArena
            key={screen.launchNonce ?? 0}
            save={save}
            update={setSave}
            onBack={exitToHub}
          />
        )}
        {screen.view === 'talking_airi' && (
          <TalkingWithAiriArena
            key={screen.launchNonce ?? 0}
            save={save}
            update={setSave}
            initialMode={screen.initialMode}
            initialGoalId={screen.initialGoalId}
            onBack={exitToHub}
          />
        )}
        {screen.view === 'mode2_workspace' && (
          <Mode2Workspace
            save={save}
            promotion={promotion()}
            initialTab={screen.initialTab}
            initialFocusKanjiChar={screen.focusKanjiChar ?? null}
            onRecordMode2Outcome={handleMode2WordOutcome}
            onRecordMode2Miss={handleMode2WordMiss}
            onRecordMode25Outcome={handleMode25ReverseOutcome}
            onRecordMode2PromotionGate={handleMode2PromotionGate}
            onCompleteMode2Session={handleMode2SessionComplete}
            onCompleteMode25Session={handleMode25SessionComplete}
            onExit={() => setScreen({ view: 'hub' })}
          />
        )}

        {screen.view === 'mode1' && (
          <Mode1Arena
            key={screen.launchNonce ?? 0}
            stage={screen.stage}
            queue={screen.queue}
            progressMap={save.progress}
            dailyStreak={save.dailyStreak}
            roundCounter={save.roundCounter}
            initialPhase={screen.initialPhase ?? 'setup'}
            initialScript={screen.initialScript ?? 'kanji'}
            initialDifficulty={screen.initialDifficulty}
            kanaProgress={save.kanaProgress}
            onRecordKanaOutcome={handleRecordKanaOutcome}
            initialSurvivalMode={Boolean(screen.initialSurvivalMode)}
            unlockedCrucibleBadges={save.crucibleBadges ?? []}
            survivalClears={save.survivalClears ?? 0}
            mode2WordMemory={save.mode2WordMemory}
            fieldArchive={save.fieldArchive}
            living={save.living}
            livingFocusChars={combinedFocusChars}
            airiMemory={save.airiMemory}
            savedAiriNotes={save.savedAiriNotes ?? []}
            recentSessions={save.sessions}
            sessionCount={save.sessions.length}
            onSelectAiriOutfit={handleSelectAiriOutfit}
            onToggleSaveNote={handleToggleSaveAiriNote}
            onRecordAiriTelemetry={handleRecordAiriTelemetry}
            onOpenSessionHistory={() => setHistoryOpen(true)}
            onInspectStageKanji={(st) => {
              setCodexChar(null);
              setCodexTab('kanji');
              setCodexStageFilter(st);
              setCodexOpen(true);
            }}
            onChangeStage={setSelectedStage}
            onRecordAnswer={handleMode1Answer}
            onForgeTriggered={handleForgeTriggered}
            onForgeEntry={handleForgeEntry}
            onActiveRecallOutcome={handleActiveRecallOutcome}
            onRecordWritingOutcome={handleRecordWritingOutcome}
            onFinishSession={(results, finishedStage, meta, returnToSetup) =>
              handleFinishSession(
                finishedStage ?? screen.stage,
                'mode1',
                results.length || screen.roundCount,
                results,
                meta,
                returnToSetup
              )
            }
            onBack={back}
            onExitToMenu={exitToHub}
          />
        )}

        {(screen.view === 'mode2' || screen.view === 'mode2_5') && (
          <Mode2Arena
            stage={screen.stage}
            variant={screen.view}
            queue={screen.queue}
            progressMap={save.progress}
            onRecordAnswer={handleMode2Answer}
            onFinishSession={(results) =>
              handleFinishSession(screen.stage, screen.view, screen.roundCount, results)
            }
            onExitToMenu={() => setScreen({ view: 'hub' })}
          />
        )}

        {screen.view === 'mode3' && (
          <Mode3Arena
            stage={screen.stage}
            queue={screen.queue}
            progressMap={save.progress}
            airiMemory={save.airiMemory}
            mode2WordMemory={save.mode2WordMemory}
            savedAiriNotes={save.savedAiriNotes ?? []}
            sessionCount={save.sessions.length}
            onSelectAiriOutfit={handleSelectAiriOutfit}
            onToggleSaveNote={handleToggleSaveAiriNote}
            onOpenSessionHistory={() => setHistoryOpen(true)}
            onRecordMastery={handleMode3Mastery}
            onRecordWritingOutcome={handleRecordWritingOutcome}
            onFinishSession={(results) =>
              handleFinishSession(screen.stage, 'mode3', screen.roundCount, results)
            }
            onBack={back}
            onExitToMenu={exitToHub}
          />
        )}

        {screen.view === 'fude_dojo' && (
          <FudeDojoArena
            key={screen.launchNonce ?? 0}
            initialStage={screen.stage}
            initialFocusKanji={screen.focusKanji ?? null}
            initialCustomChars={screen.initialCustomChars}
            progressMap={save.progress}
            fieldArchive={save.fieldArchive}
            savedAiriNotes={save.savedAiriNotes ?? []}
            airiMemory={save.airiMemory}
            sessionCount={save.sessions.length}
            onSelectAiriOutfit={handleSelectAiriOutfit}
            onOpenSessionHistory={() => setHistoryOpen(true)}
            onRecordWritingOutcome={handleRecordWritingOutcome}
            onFinishSession={(finishedStage, results, returnToSetup) => {
              if (results.length === 0) {
                back();
                return;
              }
              handleFinishSession(finishedStage, 'fude_dojo', results.length, results, undefined, returnToSetup);
            }}
            onBack={back}
            onExitToMenu={exitToHub}
          />
        )}

        {screen.view === 'specialized' && (
          <SpecializedLessonArena
            queue={screen.queue}
            save={save}
            progressMap={save.progress}
            focusChars={screen.focusChars}
            dailyStreak={save.dailyStreak}
            airiMemory={save.airiMemory}
            savedAiriNotes={save.savedAiriNotes ?? []}
            sessionCount={save.sessions.length}
            onSelectAiriOutfit={handleSelectAiriOutfit}
            onUpdateSave={(updater) => setSave((prev) => updater(prev))}
            onToggleSaveNote={handleToggleSaveAiriNote}
            onOpenSessionHistory={() => setHistoryOpen(true)}
            onSaveWordToFieldArchive={(candidate) => {
              setSave((prev) => addFieldArchiveEntries(prev, [candidate]));
            }}
            onOpenLivingRoute={(routeId) => {
              setScreen({
                view: 'living',
                initialRouteId: routeId,
                launchNonce: Date.now(),
              });
            }}
            onOpenLivingSnippet={(snippetId) => {
              setScreen({
                view: 'living',
                initialSnippetId: snippetId,
                initialView: 'immersion',
                launchNonce: Date.now(),
              });
            }}
            onOpenFudeKanji={(kanji) => {
              setSelectedStage(kanji.stage);
              setScreen({
                view: 'fude_dojo',
                stage: kanji.stage,
                focusKanji: kanji,
                launchNonce: Date.now(),
              });
            }}
            onOpenCodexKanji={(char) => {
              setCodexChar(char);
              setCodexTab('kanji');
              setCodexStageFilter(0);
              setCodexOpen(true);
            }}
            onRecordSprintOutcome={handleSpecializedOutcome}
            onFinishSession={(results) =>
              handleFinishSession(selectedStage, 'specialized', results.length || screen.queue.length, results, undefined, true)
            }
            onBack={back}
            onExitToMenu={exitToHub}
          />
        )}

        {screen.view === 'summary' && (
          <RoundSummary
            stage={screen.stage}
            mode={screen.mode}
            results={screen.results}
            progressMap={save.progress}
            save={save}
            ledgerEvents={ledgerEvents}
            promotion={null}
            dailyStreak={save.dailyStreak}
            strugglingCount={strugglingCount}
            airiDebrief={screen.airiDebrief}
            airiOutfit={save.airiMemory?.preferredOutfit ?? 'tactical_operator'}
            survivalMeta={screen.survivalMeta}
            onOpenSessionHistory={() => setHistoryOpen(true)}
            onOpenObservatory={openObservatory}
            onStartSpecialized={startSpecializedLesson}
            onRetryMissedKanji={(missedKanji) => {
              if (missedKanji.length === 0) return;
              setScreen({
                view: 'mode1',
                stage: screen.stage,
                queue: missedKanji,
                roundCount: missedKanji.length,
                initialPhase: 'playing',
                initialSurvivalMode: false,
                launchNonce: Date.now(),
              });
            }}
            onLaunchSurvivalCrucible={() => {
              const queue = selectMode1RoundQueue(
                KANJI_BY_STAGE[screen.stage],
                save.progress,
                STAGE_METADATA[screen.stage].defaultRounds
              );
              setScreen({
                view: 'mode1',
                stage: screen.stage,
                queue,
                roundCount: queue.length,
                initialPhase: 'playing',
                initialSurvivalMode: true,
                launchNonce: Date.now(),
              });
            }}
            onPlayAgain={() => {
              const previous = screenPath[screenPath.length - 2]?.screen;
              if (previous?.view === screen.mode && (screen.mode === 'mode1' || screen.mode === 'fude_dojo' || screen.mode === 'specialized')) {
                back();
              } else {
                startMode(screen.stage, screen.mode, screen.roundCount);
              }
            }}
            onBack={screen.mode === 'mode2' || screen.mode === 'mode2_5' ? undefined : back}
            onReturnToMenu={exitToHub}
            onInspectKanji={(char) => {
              setCodexChar(char);
              setCodexOpen(true);
            }}
          />
        )}
        </Suspense>
          </Activity>
        ))}
      </main>

      <Suspense fallback={null}>
      {codexOpen && (
        <KanjiCodexModal
          key={`${codexTab}-${codexStageFilter}-${codexChar ?? 'grid'}`}
          progressMap={save.progress}
          discoveredWordIds={save.discoveredWordIds}
          initialSelectedChar={codexChar}
          initialTab={codexTab}
          initialStageFilter={codexStageFilter}
          airiOutfit={save.airiMemory?.preferredOutfit ?? 'tactical_operator'}
          mode2WordMemory={save.mode2WordMemory}
          living={save.living}
          savedAiriNotes={save.savedAiriNotes ?? []}
          onToggleSaveNote={handleToggleSaveAiriNote}
          onRemoveSavedNote={handleRemoveSavedAiriNote}
          onPracticeInMode2={(char) => {
            setCodexOpen(false);
            setScreen({ view: 'mode2_workspace', initialTab: 'play', focusKanjiChar: char });
          }}
          onPracticeInLiving={(target) => {
            setCodexOpen(false);
            setScreen({
              view: 'living',
              initialRouteId: target.routeId,
              initialSnippetId: target.snippetId,
              launchNonce: Date.now(),
            });
          }}
          onOpenAuraGallery={(char, auraId) => {
            setCodexOpen(false);
            openAuraGallery(char, auraId);
          }}
          onPracticeWritingInDojo={(kanji) => {
            setCodexOpen(false);
            setSelectedStage(kanji.stage);
            setScreen({
              view: 'fude_dojo',
              stage: kanji.stage,
              focusKanji: kanji,
              launchNonce: Date.now(),
            });
          }}
          onRecordWritingOutcome={handleRecordWritingOutcome}
          onClose={() => setCodexOpen(false)}
        />
      )}

      {weeklyReportOpen && (
        <Suspense fallback={null}>
          <AiriWeeklyReportModal
            save={save}
            ledgerEvents={ledgerEvents}
            onClose={() => setWeeklyReportOpen(false)}
            onLaunchTarget={(target) => {
              setWeeklyReportOpen(false);
              handleLaunchActiveTarget(target);
            }}
          />
        </Suspense>
      )}

      {auraShowcaseOpen && (
        <AuraShowcaseModal
          progressMap={save.progress}
          onClose={() => {
            setAuraShowcaseOpen(false);
            setAuraShowcaseInitialChar(undefined);
            setAuraShowcaseInitialAuraId(undefined);
          }}
          onInspectKanji={(char) => {
            setAuraShowcaseOpen(false);
            setCodexChar(char);
            setCodexTab('kanji');
            setCodexOpen(true);
          }}
          {...({
            save,
            initialChar: auraShowcaseInitialChar,
            initialAuraId: auraShowcaseInitialAuraId,
            airiOutfit: save.airiMemory?.preferredOutfit ?? 'tactical_operator',
            onLaunchPractice: handleAuraPracticeShortcut,
          } as Record<string, unknown>)}
        />
      )}

      {!rankUpBanner && aura3MilestoneQueue.length > 0 && (
        <AuraMilestoneCelebrationOverlay
          milestone={aura3MilestoneQueue[0]}
          queuedCount={aura3MilestoneQueue.length - 1}
          airiOutfit={save.airiMemory?.preferredOutfit ?? 'tactical_operator'}
          onInspectInGallery={(char, auraId) => openAuraGallery(char, auraId)}
          onDismiss={() => setAura3MilestoneQueue((q) => q.slice(1))}
        />
      )}

      {historyOpen && (
        <SessionHistoryModal
          save={save}
          onClose={() => setHistoryOpen(false)}
          onInspectKanji={(char) => {
            setHistoryOpen(false);
            setCodexChar(char);
            setCodexTab('kanji');
            setCodexOpen(true);
          }}
        />
      )}

      {rankUpBanner && (
        <RankUpCelebrationOverlay
          fromProfile={rankUpBanner.fromProfile}
          toProfile={rankUpBanner.toProfile}
          isPreview={rankUpBanner.isPreview}
          moment={rankUpBanner.moment}
          outfit={save.airiMemory?.preferredOutfit}
          onDismiss={() => setRankUpBanner(null)}
        />
      )}

      {/* Universal Bottom-Left Dock: Display Tweaker, Volume, Voice Cast & Global UI Element Editor */}
      <div className="fixed bottom-4 left-4 z-40 flex items-center gap-2 flex-wrap max-w-[calc(100vw-16rem)]">
        {screen.view !== 'living' &&
          screen.view !== 'field_archive' &&
          screen.view !== 'observatory' &&
          screen.view !== 'specialized' && (
            <>
              {screen.view !== 'hub' && (
                <DisplayTweakerToggle popoverDirection="up" popoverAlign="left" variant="pill" />
              )}
              <SoundToggle />
              <VoiceCastToggle popoverDirection="up" popoverAlign="left" />
            </>
          )}
        <Suspense fallback={null}>
          <UiElementEditorDockButton />
        </Suspense>
      </div>

      {/* Persistent Global UI Element & Special Effects Editor across ALL screens and skins */}
      <GlobalEffectsEditor
        screenLabel={activeScreenLabel}
        onOpenAuraShowcase={() => setAuraShowcaseOpen(true)}
      />
      </Suspense>

      {/* Global Persistent Feedback Studio Modal & Floating Draggable/Resizable QuickNote Notepad */}
      <FeedbackStudioModal
        open={feedbackOpen}
        studio={screen.view}
        screenLabel={activeScreenLabel}
        onClose={() => setFeedbackOpen(false)}
      />
      <QuickNoteOverlay onOpenFeedback={() => setFeedbackOpen(true)} />
    </div>
  );
}
