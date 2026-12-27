import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, History, Sparkles } from 'lucide-react';
import { ALL_KANJI, KANJI_BY_STAGE, STAGE_METADATA } from './data/kanjiCatalog';
import { synthesizeAiriSessionDebrief } from './engine/airiFormula';
import {
  getMasteryRankProfileByIndex,
  MasteryRankProfile,
} from './engine/masteryRanks';
import { FieldArchiveLaunch } from './components/FieldArchiveLaunch';
import { LivingLaunch } from './components/LivingLaunch';
import { PromotionStudio } from './components/ui/PromotionStudio';
import { getFieldArchiveFocusKanji } from './engine/fieldArchiveEngine';
import type { Milestone } from './engine/masteryCareer';
import { computeMode1SessionGrade } from './engine/mode1SmartEngine';
import { playSound } from './engine/soundEngine';
import {
  getStrugglingKanji,
  selectMode1RoundQueue,
  selectMode2Queue,
  selectMode3Queue,
  selectSpecializedLessonQueue,
} from './engine/scheduler';
import {
  applyAiriMemoryUpdate,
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
  readPlayerSave,
  decodeLocalSave,
  removeSavedAiriNote,
  savePlayerSave,
  setAiriPreferredOutfit,
  toggleSavedAiriNote,
} from './engine/storage';
import { useColorMode } from './engine/colorMode';
import { loadSavedUiSkin, saveUiSkin, UiSkinId } from './engine/uiSkin';
import {
  AiriDebriefSnapshot,
  AiriOutfitId,
  AiriSessionKanjiHighlight,
  ContextSentence,
  GameMode,
  KanjiEntry,
  PlayerSaveData,
  RoundResultItem,
  SavedAiriNote,
  StageNumber,
} from './types/kanji';
import type { Mode2WorkspaceTab } from './components/Mode2Workspace';
import type { RoundSurvivalMeta } from './components/RoundSummary';
import { ReflectCosmicBackdrop } from './components/ReflectCosmicBackdrop';
import { SkinSwitcherBar } from './components/SkinSwitcherBar';
import { OgProfile2Hub } from './components/skins/OgProfile2Hub';
import { DisplayTweakerToggle } from './components/ui/DisplayTweakerToggle';
import { VoiceCastToggle } from './components/ui/VoiceCastToggle';
import { LiquidGlassFilterDefs } from './components/ui/LiquidButton';

// Code-split heavy non-initial arenas, modals, and alternate UI skins via React.lazy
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
const GlobalEffectsEditor = lazy(() =>
  import('./components/ui/GlobalEffectsEditor').then((m) => ({ default: m.GlobalEffectsEditor }))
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
      view: 'field_archive';
      launchNonce?: number;
    }
  | {
      view: 'living';
      initialRouteId?: string;
      initialSnippetId?: string;
      launchNonce?: number;
    }
  | { view: 'mode2_workspace'; initialTab: Mode2WorkspaceTab; focusKanjiChar?: string | null }
  | {
      view: 'mode1';
      stage: StageNumber;
      queue: KanjiEntry[];
      roundCount: number;
      initialPhase?: 'setup' | 'playing';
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
  | { view: 'fude_dojo'; stage: StageNumber; focusKanji?: KanjiEntry | null; launchNonce?: number }
  | { view: 'specialized'; queue: KanjiEntry[] }
  | {
      view: 'summary';
      stage: StageNumber;
      mode: GameMode;
      results: RoundResultItem[];
      roundCount: number;
      airiDebrief?: AiriDebriefSnapshot;
      survivalMeta?: RoundSurvivalMeta;
    };

export default function App() {
  const [initial] = useState(() => readPlayerSave());
  const [save, setSave] = useState<PlayerSaveData>(initial.save);
  const [protectedSave, setProtectedSave] = useState(initial.protectedSave);
  const [selectedStage, setSelectedStage] = useState<StageNumber>(save.lastPlayedStage);
  const [uiSkin, setUiSkin] = useState<UiSkinId>(() => loadSavedUiSkin());
  const { resolvedTheme } = useColorMode();
  const [screen, setScreen] = useState<ActiveScreen>({ view: 'hub' });
  const [codexOpen, setCodexOpen] = useState(false);
  const [codexChar, setCodexChar] = useState<string | null>(null);
  const [codexTab, setCodexTab] = useState<'kanji' | 'lexicon'>('kanji');
  const [codexStageFilter, setCodexStageFilter] = useState<StageNumber | 0>(0);
  const [auraShowcaseOpen, setAuraShowcaseOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [rankUpBanner, setRankUpBanner] = useState<{
    fromProfile: MasteryRankProfile;
    toProfile: MasteryRankProfile;
    isPreview?: boolean;
    moment?: Milestone;
  } | null>(null);
  const sessionStart = useRef(save.totalXp);
  const [storageFull, setStorageFull] = useState(false);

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

  const strugglingCount = useMemo(
    () => getStrugglingKanji(ALL_KANJI, save.progress).length,
    [save.progress]
  );

  // Persist locally on every save update
  useEffect(() => {
    if (!protectedSave && save !== initial.save) setStorageFull(!savePlayerSave(save));
  }, [save, protectedSave, initial]);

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

  const startSpecializedLesson = useCallback(() => {
    const queue = selectSpecializedLessonQueue(ALL_KANJI, save.progress, 30);
    if (queue.length === 0) {
      setScreen({ view: 'hub' });
      return;
    }
    setScreen({ view: 'specialized', queue });
  }, [save.progress]);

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
    [save.progress, combinedFocusChars, startSpecializedLesson]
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
    if (screen.view !== 'hub' || codexOpen || auraShowcaseOpen || historyOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLButtonElement ||
          (e.target instanceof Element && e.target.closest('dialog'))) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        startMode(selectedStage, 'mode1', STAGE_METADATA[selectedStage].defaultRounds);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen.view, codexOpen, auraShowcaseOpen, historyOpen, selectedStage, startMode]);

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
    }) => {
      setSave((prev) => applyForgeEntryOutcome(prev, params));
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
    (params: {
      char: string;
      score: number;
      wrongTaps: number;
      isFastSolve: boolean;
      timedOut: boolean;
      lost?: boolean;
      xpEarned?: number;
    }) => {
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
      results: RoundResultItem[],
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
      }
    ) => {
      const totalPoints = results.reduce((s, r) => s + r.score, 0);
      const startXp = sessionStart.current;
      const averageScore = results.length > 0 ? Math.round(totalPoints / results.length) : 0;
      const perfectThreshold = mode === 'specialized' ? 100 : 95;
      const perfectCount = results.filter((r) => !r.lost && r.score >= perfectThreshold).length;
      const gradeReport = computeMode1SessionGrade(results);
      const hintsUsed = sessionMeta?.hintsUsed ?? results.reduce((s, r) => s + r.hintsUsed, 0);
      const fastSlips = sessionMeta?.fastSlips ?? 0;

      const kanjiHighlights: AiriSessionKanjiHighlight[] = results.slice(0, 20).map((r) => ({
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

      setScreen({ view: 'summary', stage, mode, results, roundCount, airiDebrief, survivalMeta });
    },
    [save.airiMemory, save.sessions]
  );

  const handleExportSave = () => {
    const blob = new Blob([JSON.stringify(save, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kurogane-kanji-save-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportSave = (jsonText: string): boolean => {
    try {
      setSave(decodeLocalSave(jsonText, true));
      setProtectedSave(false);
      return true;
    } catch {
      return false;
    }
  };

  const handleResetProgress = () => {
    const empty = createEmptySaveData();
    setSave(empty);
    setProtectedSave(false);
  };

  const activeScreenLabel =
    screen.view === 'field_archive'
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

  return (
    <div
      data-skin={uiSkin}
      data-theme={resolvedTheme}
      className="metallic-canvas min-h-screen text-[#e8ecf2]"
    >
      <LiquidGlassFilterDefs />
      {(storageFull || protectedSave) && <div role="alert" className="fixed bottom-4 left-4 right-4 z-[250] mx-auto max-w-xl rounded-xl border border-amber-400 bg-slate-950 p-4 text-amber-100 shadow-xl">
        {protectedSave
          ? 'The saved profile could not be loaded. Autosave is paused to protect the original. Export this session before leaving.'
          : 'Browser storage is unavailable. Export your progress before closing this page.'}
        <button className="ml-3 underline" onClick={handleExportSave}>Export save</button>
      </div>}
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
              <button
                type="button"
                onClick={() => setScreen({ view: 'hub' })}
                title="Return to Main Menu"
                className="inline-flex items-center gap-2.5 cursor-pointer group shrink-0"
              >
                <span className="w-7 h-7 rounded-[8px] bg-gradient-to-br from-[#9465ff]/55 via-[#4c1d95]/75 to-[#030014] border border-[#cfb8ff]/45 shadow-[inset_0_0_10px_rgba(207,184,255,0.45)] flex items-center justify-center group-hover:brightness-110 transition">
                  <span className="font-[var(--font-kanji)] text-sm font-semibold text-white">鉄</span>
                </span>
                <span className="hidden sm:inline text-sm font-medium text-[#f4f0ff] tracking-tight">
                  Kurogane Kanji
                </span>
              </button>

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
            if (uiSkin === 'profile2') return <OgProfile2Hub {...hubProps} promotion={snapshot => <>
              {promotion(snapshot)}
              <FieldArchiveLaunch save={save} open={() => setScreen({ view: 'field_archive', launchNonce: Date.now() })} />
              <LivingLaunch save={save} open={() => setScreen({ view: 'living', launchNonce: Date.now() })} />
            </>} />;
            if (uiSkin === 'profile3') return <OgProfile3Hub {...hubProps} />;
            if (uiSkin === 'profile2_bs1') return <Profile2BlackShader1Hub {...hubProps} />;
            if (uiSkin === 'profile2_bs2') return <Profile2BlackShader2Hub {...hubProps} />;
            if (uiSkin === 'profile2_bs3') return <Profile2BlackShader3Hub {...hubProps} />;
            if (uiSkin === 'profile2_bs4') return <Profile2BlackShader4Hub {...hubProps} />;
            if (uiSkin === 'profile2_bs5') return <Profile2BlackShader5Hub {...hubProps} />;
            return <OgProfile1Hub {...hubProps} />;
          })()}

        {screen.view === 'field_archive' && (
          <FieldArchiveStudio
            key={screen.launchNonce ?? 0}
            save={save}
            update={setSave}
            close={() => {
              setScreen({ view: 'hub' });
              window.scrollTo(0, 0);
            }}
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
          close={()=>{setScreen({view:'hub'});window.scrollTo(0,0)}}
          openCodex={ch=>{setCodexChar(ch);setCodexTab('kanji');setCodexStageFilter(0);setCodexOpen(true)}}
          openFudeDojo={ch=>{
            const entry = ALL_KANJI.find((k) => k.char === ch);
            if (!entry) return;
            setSelectedStage(entry.stage);
            setScreen({ view: 'fude_dojo', stage: entry.stage, focusKanji: entry, launchNonce: Date.now() });
          }}/>}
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
            initialSurvivalMode={Boolean(screen.initialSurvivalMode)}
            unlockedCrucibleBadges={save.crucibleBadges ?? []}
            survivalClears={save.survivalClears ?? 0}
            mode2WordMemory={save.mode2WordMemory}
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
            onRecordWritingOutcome={handleRecordWritingOutcome}
            onFinishSession={(results, finishedStage, meta) =>
              handleFinishSession(
                finishedStage ?? screen.stage,
                'mode1',
                results.length || screen.roundCount,
                results,
                meta
              )
            }
            onExitToMenu={() => setScreen({ view: 'hub' })}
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
            onExitToMenu={() => setScreen({ view: 'hub' })}
          />
        )}

        {screen.view === 'fude_dojo' && (
          <FudeDojoArena
            key={screen.launchNonce ?? 0}
            initialStage={screen.stage}
            initialFocusKanji={screen.focusKanji ?? null}
            progressMap={save.progress}
            airiMemory={save.airiMemory}
            sessionCount={save.sessions.length}
            onSelectAiriOutfit={handleSelectAiriOutfit}
            onOpenSessionHistory={() => setHistoryOpen(true)}
            onRecordWritingOutcome={handleRecordWritingOutcome}
            onFinishSession={(finishedStage, results) => {
              if (results.length === 0) {
                setScreen({ view: 'hub' });
                return;
              }
              handleFinishSession(finishedStage, 'fude_dojo', results.length, results);
            }}
            onExitToMenu={() => setScreen({ view: 'hub' })}
          />
        )}

        {screen.view === 'specialized' && (
          <SpecializedLessonArena
            queue={screen.queue}
            progressMap={save.progress}
            dailyStreak={save.dailyStreak}
            airiMemory={save.airiMemory}
            mode2WordMemory={save.mode2WordMemory}
            savedAiriNotes={save.savedAiriNotes ?? []}
            sessionCount={save.sessions.length}
            onSelectAiriOutfit={handleSelectAiriOutfit}
            onToggleSaveNote={handleToggleSaveAiriNote}
            onOpenSessionHistory={() => setHistoryOpen(true)}
            onRecordSprintOutcome={handleSpecializedOutcome}
            onFinishSession={(results) =>
              handleFinishSession(selectedStage, 'specialized', results.length || screen.queue.length, results)
            }
            onExitToMenu={() => setScreen({ view: 'hub' })}
          />
        )}

        {screen.view === 'summary' && (
          <RoundSummary
            stage={screen.stage}
            mode={screen.mode}
            results={screen.results}
            progressMap={save.progress}
            save={save}
            promotion={screen.mode === 'specialized' ? null : promotion()}
            dailyStreak={save.dailyStreak}
            strugglingCount={strugglingCount}
            airiDebrief={screen.airiDebrief}
            airiOutfit={save.airiMemory?.preferredOutfit ?? 'tactical_operator'}
            survivalMeta={screen.survivalMeta}
            onOpenSessionHistory={() => setHistoryOpen(true)}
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
            onPlayAgain={() => startMode(screen.stage, screen.mode, screen.roundCount)}
            onReturnToMenu={() => setScreen({ view: 'hub' })}
            onInspectKanji={(char) => {
              setCodexChar(char);
              setCodexOpen(true);
            }}
          />
        )}
        </Suspense>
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

      {auraShowcaseOpen && (
        <AuraShowcaseModal
          progressMap={save.progress}
          onClose={() => setAuraShowcaseOpen(false)}
          onInspectKanji={(char) => {
            setAuraShowcaseOpen(false);
            setCodexChar(char);
            setCodexTab('kanji');
            setCodexOpen(true);
          }}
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

      {/* Universal User Display & Kanji Size Tweaker Pill + Japanese Voice Cast Pill */}
      {screen.view !== 'living' && screen.view !== 'field_archive' && <div className="fixed bottom-4 left-4 z-40 flex items-center gap-2">
        {screen.view !== 'hub' && (
          <DisplayTweakerToggle popoverDirection="up" popoverAlign="left" variant="pill" />
        )}
        <VoiceCastToggle popoverDirection="up" popoverAlign="left" />
      </div>}

      {/* Persistent In-Editor Studio across Main Menu AND All Kanji Lessons on Profile 2 & Saved Snapshots #2–#5 */}
      {(uiSkin === 'profile2' ||
        uiSkin === 'profile2_bs2' ||
        uiSkin === 'profile2_bs3' ||
        uiSkin === 'profile2_bs4' ||
        uiSkin === 'profile2_bs5') && <GlobalEffectsEditor screenLabel={activeScreenLabel} />}
      </Suspense>
    </div>
  );
}
