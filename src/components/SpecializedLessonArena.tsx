import React, { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { classifyRescueAttempt, rescueKanaResult, rescueRoundResult } from '../engine/rescueAttempt';
import './rescueWorkshop.css';
import { confirmRescueLaunch, type RescueExercise } from '../engine/rescueDeck';
import { useLeaveExercise } from './ui/LeaveExerciseDialog';
import { RescueLine } from './RescueLexicon';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Lock,
  PenTool,
  ShieldAlert,
  Volume2,
  Zap,
} from 'lucide-react';
import { ALL_KANJI, KANJI_BY_CHAR } from '../data/kanjiCatalog';
import { type AiriSpeechPacket } from '../engine/airiFormula';
import {
  type AiriVoiceLine,
  AIRI_BLITZ_SPRINT_POOLS,
  pickFreshAiriVoiceLine,
} from '../engine/airiLivingVoices';
import { getAiriMoodVoiceEmotion } from '../engine/airiVoiceDirector';
import { buildFieldArchiveCandidateFromRescue } from '../engine/rescueDictionaryEngine';
import {
  evaluateFormat2TransferUnlock,
  evaluateReadingChallengeUnlock,
} from '../engine/rescueCollectionEngine';
import {
  playBonusSound,
  playLoseStreakSound,
  playSound,
  playWinStreakSound,
} from '../engine/soundEngine';
import {
  buildWorkshopBlitzRound,
  getSpecializedDurationSec,
  getSpecializedMaxAttempts,
  getWorkshopAiriLine,
  loadSpecializedPrefs,
  collectUnifiedRescueCandidates,
  getRescueCandidateReasons,
  saveSpecializedPrefs,
  type WorkshopBlitzRound,
} from '../engine/specializedSmartEngine';
import {
  type AiriMemoryProfile,
  type AiriOutfitId,
  type KanjiEntry,
  type KanjiProgress,
  type PlayerSaveData,
  type RescueClueType,
  type RescueGenre,
  type SessionResultItem,
  type SavedAiriNote,
} from '../types/kanji';
import {
  KANJI_READING_KIND_META,
  RESCUE_WORKSHOP_DIFFICULTY_SPECS,
  type ConstituentKanjiReading,
  type RescueBlitzFormat,
  type RescuePracticeConfig,
  type SavedRescueSentenceV1,
} from '../types/rescueWorkshop';
import { describeHibikiPlaybackFailure } from '../engine/hibikiListeningEngine';
import { fetchJpVoiceServerStatus, speakAiriVoice } from '../utils/japaneseSpeech';
import type { JpVoiceServerStatus } from '../engine/jpVoiceCatalog';
import { RescueDictionaryDrawer } from './RescueDictionaryDrawer';
import { RescuePracticeStage } from './RescuePracticeStage';
import { RescueSentenceWorkshop } from './RescueSentenceWorkshop';
import { RescueSprintTile } from './RescueSprintTile';
import { SprintCountdownBar } from './SprintCountdownBar';
import { AiriCompanion } from './ui/AiriCompanion';
import { AiriPostCardAsk } from './ui/AiriPostCardAsk';
import { DisplayTweakerToggle } from './ui/DisplayTweakerToggle';
import { HibikiWaveformBar } from './ui/HibikiWaveformBar';
import { SoundToggle } from './ui/SoundToggle';
import { VoiceCastToggle } from './ui/VoiceCastToggle';
import { areVisualTwinKanji } from '../engine/skillUriRegistry';

export interface SpecializedSprintOutcomeParams {
  char: string;
  score: number;
  wrongTaps: number;
  isFastSolve: boolean;
  timedOut: boolean;
  lost?: boolean;
  xpEarned?: number;
  genre?: RescueGenre;
  clueType?: RescueClueType;
  meaningKey?: string;
  featuredWord?: string;
  sentenceIdsSeen?: string[];
  confusedChars?: string[];
  sameSessionBrief?: boolean;
  elapsedMs?: number;
  gridSize?: number;
  blitzFormat?: RescueBlitzFormat;
  sentenceId?: string;
  vocabSurface?: string;
  isKanaOnly?: boolean;
  constituentReadings?: ConstituentKanjiReading[];
  difficultyLevel?: number;
  hasConfuserOnBoard?: boolean;
  typedInput?: boolean;
  audioFirst?: boolean;
  englishHidden?: boolean;
}

interface SpecializedLessonArenaProps {
  queue: KanjiEntry[];
  save: PlayerSaveData;
  progressMap: Record<string, KanjiProgress>;
  focusChars?: string[];
  dailyStreak?: number;
  airiMemory?: AiriMemoryProfile;
  savedAiriNotes?: SavedAiriNote[];
  sessionCount?: number;
  onUpdateSave?: (updater: (prev: PlayerSaveData) => PlayerSaveData) => void;
  onSelectAiriOutfit?: (outfit: AiriOutfitId) => void;
  onToggleSaveNote?: (
    note: Omit<SavedAiriNote, 'id' | 'savedAt'> & { id?: string }
  ) => void;
  onOpenSessionHistory?: () => void;
  onSaveWordToFieldArchive?: (
    candidate: ReturnType<typeof buildFieldArchiveCandidateFromRescue>
  ) => void;
  onOpenLivingRoute?: (routeId: string) => void;
  onOpenLivingSnippet?: (snippetId: string) => void;
  onOpenFudeKanji?: (kanji: KanjiEntry) => void;
  onOpenCodexKanji?: (char: string) => void;
  onRecordSprintOutcome: (params: SpecializedSprintOutcomeParams) => void;
  onFinishSession: (results: SessionResultItem[]) => void;
  onExitToMenu: () => void;
  onBack?: () => void;
}

type ArenaPhase = 'workshop' | 'practice' | 'sprint' | 'summary';

interface PracticeSessionState {
  config: RescuePracticeConfig;
  ordered: boolean;
  targetBlitzFormat: RescueBlitzFormat;
  practiceSentences: SavedRescueSentenceV1[];
  exercises: RescueExercise[];
}

interface FrozenSprintSession {
  format: RescueBlitzFormat;
  rounds: WorkshopBlitzRound[];
  durationSec: number;
  maxAttempts: number;
  gridSize: 10 | 12;
}

interface ResolvedRoundState {
  label: ReturnType<typeof classifyRescueAttempt>['label'];
  isCorrect: boolean;
  isCleanPass: boolean;
  isRecoveredPass: boolean;
  timedOut: boolean;
  wrongTaps: number;
  points: number;
  elapsedMs: number;
  selectedLabel: string;
}

function makeAiriPacket(
  jpLead: string,
  tag: string,
  mood: AiriSpeechPacket['mood'] = 'idle_deadpan',
  enBody = ''
): AiriSpeechPacket {
  return {
    mood,
    archetype: 'origami',
    jpLead,
    enBody,
    tag,
    contextClass: 'steady_climb',
  };
}

export const SpecializedLessonArena: React.FC<SpecializedLessonArenaProps> = ({
  save,
  progressMap,
  focusChars,
  dailyStreak = 1,
  airiMemory,
  savedAiriNotes = [],
  sessionCount = 0,
  onUpdateSave,
  onSelectAiriOutfit,
  onToggleSaveNote,
  onOpenSessionHistory,
  onSaveWordToFieldArchive,
  onOpenLivingRoute,
  onOpenLivingSnippet,
  onOpenFudeKanji,
  onOpenCodexKanji,
  onRecordSprintOutcome,
  onFinishSession,
  onExitToMenu,
  onBack,
}) => {
  const [phase, setPhase] = useState<ArenaPhase>('workshop');
  const [prefs, setPrefs] = useState(() => loadSpecializedPrefs());
  const [dictionaryOpen, setDictionaryOpen] = useState(false);
  const [activeSpokenKey, setActiveSpokenKey] = useState<string | null>(null);
  const [localOutfit, setLocalOutfit] = useState<AiriOutfitId>(
    airiMemory?.preferredOutfit ?? 'tactical_operator'
  );
  const [voiceStatus, setVoiceStatus] = useState<JpVoiceServerStatus | null>(null);
  const [refreshingVoice, setRefreshingVoice] = useState(false);

  // Frozen Sprint snapshot: NEVER recomputed when `save` updates during Sprint!
  const [practiceSession, setPracticeSession] = useState<PracticeSessionState | null>(null);
  const [frozenSession, setFrozenSession] = useState<FrozenSprintSession | null>(null);
  const [roundIdx, setRoundIdx] = useState(0);
  const [tileStates, setTileStates] = useState<Record<string, 'idle' | 'hit' | 'miss' | 'dim'>>({});
  const [wrongTaps, setWrongTaps] = useState(0);
  const [wrongChars, setWrongChars] = useState<string[]>([]);
  const [resolved, setResolved] = useState<ResolvedRoundState | null>(null);
  const [audioFirstVeil, setAudioFirstVeil] = useState(false);
  const [audioFirstHeard, setAudioFirstHeard] = useState(false);
  const [audioFirstReplayCount, setAudioFirstReplayCount] = useState(0);
  const [audioFirstPlaybackError, setAudioFirstPlaybackError] = useState<string | null>(null);
  const [typedBlitzMode, setTypedBlitzMode] = useState(false);
  const [typedBlitzValue, setTypedBlitzValue] = useState('');
  const [typedUsedThisRound, setTypedUsedThisRound] = useState(false);
  const { leavePending: leave, leaveDialog, requestLeave: confirmLeave } = useLeaveExercise(
    phase === 'practice' || (phase === 'sprint' && (!resolved || roundIdx + 1 < (frozenSession?.rounds.length ?? 0)))
  );
  const [sessionLog, setSessionLog] = useState<
    Array<{
      round: WorkshopBlitzRound;
      outcome: ResolvedRoundState;
    }>
  >([]);
  const [totalPoints, setTotalPoints] = useState(0);
  const [cleanCount, setCleanCount] = useState(0);
  const [recoveredCount, setRecoveredCount] = useState(0);

  const [airiSpeech, setAiriSpeech] = useState<AiriSpeechPacket>(() =>
    makeAiriPacket(getWorkshopAiriLine('workshop_open', 0), 'Workshop Ready', 'idle_deadpan',
      'Choose a word and difficulty to get started.')
  );
  const [airiNonce, setAiriNonce] = useState(1);
  const [airiVoiceMeta, setAiriVoiceMeta] = useState<{ text: string; presetId: string } | null>(null);
  const elapsedRef = useRef<number>(0);
  const resolvedRound = useRef<WorkshopBlitzRound | null>(null);
  const speakTimerRef = useRef<number | null>(null);

  const gridSize: 10 | 12 = prefs.gridSize === 12 ? 12 : 10;
  const updateGridSize = useCallback((size: 10 | 12) => {
    setPrefs((prev) => {
      const next = { ...prev, gridSize: size };
      saveSpecializedPrefs(next);
      return next;
    });
  }, []);

  // Commission focus is a launch priority, not a permanent admission ticket.
  // Keep explicit one-off targets until they are cleared in this visit.
  const [initialFocus] = useState(() => (focusChars ?? []).map(char => ({
    char,
    clearedAt: save.progress[char]?.lastStruggleClearedAt ?? 0,
    explicitOnly: getRescueCandidateReasons(char, save).length === 0,
  })));
  const liveFocus = useMemo(() => initialFocus.filter(({ char, clearedAt, explicitOnly }) =>
    explicitOnly ? (save.progress[char]?.lastStruggleClearedAt ?? 0) === clearedAt
      : getRescueCandidateReasons(char, save).length > 0
  ).map(entry => entry.char), [save, initialFocus]);

  // The frozen round deck is independent of the live list, which can shrink
  // on a clean recall. Saved and historical cards are added only by the library.
  const flaggedKanji = useMemo(
    () => collectUnifiedRescueCandidates(ALL_KANJI, save, liveFocus, Infinity),
    [save, liveFocus]
  );

  const refreshVoiceStatus = useCallback(async (force = false) => {
    if (force) setRefreshingVoice(true);
    try {
      const st = await fetchJpVoiceServerStatus(force);
      setVoiceStatus(st);
    } finally {
      if (force) setRefreshingVoice(false);
    }
  }, []);

  useEffect(() => {
    void refreshVoiceStatus(false);
  }, [refreshVoiceStatus]);

  const speakManual = useCallback(
    (
      textJp: string,
      fallbackKana: string,
      key: string,
      callbacks?: {
        onPlaybackStart?: (info: { engine: 'voisona' | 'voicevox' | 'neural' | 'browser'; voiceLabel: string }) => void;
        onPlaybackFail?: (reason: string) => void;
      }
    ) => {
      setActiveSpokenKey(key);
      playSound('uiClick');
      const sentence = /^(ws|pr|res|summary|af)-/.test(key);
      speakAiriVoice(fallbackKana || textJp, {
        force: true,
        speechKind: sentence ? 'sentence' : 'isolated_vocab',
        voisonaPresetId: 'dictionary_crisp',
        fallbackText: fallbackKana || textJp,
        onPlaybackStart: callbacks?.onPlaybackStart,
        onPlaybackFail: callbacks?.onPlaybackFail,
      });
      if (speakTimerRef.current) window.clearTimeout(speakTimerRef.current);
      speakTimerRef.current = window.setTimeout(() => {
        setActiveSpokenKey((cur) => (cur === key ? null : cur));
      }, 2200);
    },
    []
  );

  const sayAiri = useCallback(
    (
      jpLead: string,
      tag = 'AI.RI',
      mood: AiriSpeechPacket['mood'] = 'idle_deadpan',
      speak = true
    ) => {
      setAiriSpeech(makeAiriPacket(jpLead, tag, mood));
      setAiriNonce((n) => n + 1);
      const emotion = getAiriMoodVoiceEmotion(mood);
      const presetId =
        mood === 'tactical_alert' || mood === 'crucible_stance'
          ? 'crucible_alert'
          : mood === 'reluctant_praise'
            ? 'rare_praise'
            : mood === 'quiet_approve'
              ? 'calm_correct'
              : mood === 'gentle_care'
                ? 'gentle_care'
                : 'default_deadpan';
      setAiriVoiceMeta({ text: jpLead, presetId });
      if (speak) {
        speakAiriVoice(jpLead, {
          emotion,
          voisonaPresetId: presetId,
          fallbackText: jpLead,
        });
      }
    },
    []
  );

  // Recheck each individual recipe on both routes into timed play.
  const handleLaunchBlitz = useCallback(
    (params: { format: RescueBlitzFormat; exercises: RescueExercise[] }) => {
      const eligible = confirmRescueLaunch(save, params.format, params.exercises);
      if (!eligible.length) {
        sayAiri('保存した例文をもう一度確認して。', 'Deck changed · Check saved recipes', 'idle_deadpan', false);
        return;
      }
      const rounds = eligible.map(({ sentence, recipe }, idx) =>
        buildWorkshopBlitzRound({
          format: params.format,
          sentence,
          lockedRecipe: { ...recipe },
          gridSize,
          allKanjiPool: ALL_KANJI,
          seed: Date.now() + idx * 97,
        })
      );

      const durationSec =
        params.format === 'reading_challenge'
          ? 14
          : getSpecializedDurationSec(prefs.difficulty);
      const maxAttempts = getSpecializedMaxAttempts(prefs.difficulty);

      setFrozenSession({
        format: params.format,
        rounds,
        durationSec,
        maxAttempts,
        gridSize,
      });
      setRoundIdx(0);
      setTileStates({});
      setWrongTaps(0);
      setWrongChars([]);
      setResolved(null);
      setSessionLog([]);
      setTotalPoints(0);
      setCleanCount(0);
      setRecoveredCount(0);
      setPhase('sprint');

      const startEvent =
        params.format === 'format2_transfer'
          ? 'format2_start'
          : params.format === 'reading_challenge'
            ? 'reading_start'
            : 'format1_start';
      const badge =
        params.format === 'format2_transfer'
          ? 'Format 2 · Transfer'
          : params.format === 'reading_challenge'
            ? 'Reading Challenge'
            : 'Format 1 · Cloze';
      sayAiri(getWorkshopAiriLine(startEvent, Date.now()), badge, 'idle_deadpan', true);
    },
    [gridSize, prefs.difficulty, sayAiri, save]
  );

  const activeRound = frozenSession?.rounds[roundIdx] ?? null;

  const finalizeRound = useCallback(
    (params: {
      isCorrect: boolean;
      timedOut: boolean;
      selectedLabel: string;
      nextWrongTaps: number;
      nextWrongChars: string[];
    }) => {
      if (!frozenSession || !activeRound || resolved) return;
      // Stop a simultaneous countdown callback and final tile tap from writing twice.
      if (resolvedRound.current === activeRound) return;
      resolvedRound.current = activeRound;
      const elapsedMs = Math.max(120, Math.round(elapsedRef.current || 1200));
      const result = classifyRescueAttempt({ ...params, wrongTaps: params.nextWrongTaps });
      const isCleanPass = result.outcome === 'clean';
      const isRecoveredPass = result.outcome === 'recovered';
      const isFast = isCleanPass && elapsedMs <= frozenSession.durationSec * 450;
      const points = !params.isCorrect
        ? 0
        : Math.max(30, 100 - params.nextWrongTaps * 20 + (isFast ? 25 : 0));

      const outcome: ResolvedRoundState = {
        label: result.label,
        isCorrect: params.isCorrect,
        isCleanPass,
        isRecoveredPass,
        timedOut: params.timedOut,
        wrongTaps: params.nextWrongTaps,
        points,
        elapsedMs,
        selectedLabel: params.selectedLabel,
      };

      setResolved(outcome);
      setTotalPoints((p) => p + points);
      if (isCleanPass) setCleanCount((c) => c + 1);
      else if (isRecoveredPass) setRecoveredCount((c) => c + 1);
      setSessionLog((prev) => [...prev, { round: activeRound, outcome }]);

      if (params.isCorrect) {
        if (isFast) playWinStreakSound(Math.max(2, roundIdx + 1));
        else playBonusSound(points, 1);
        const picked: AiriVoiceLine = pickFreshAiriVoiceLine(
          'rescue_blitz',
          isFast ? AIRI_BLITZ_SPRINT_POOLS.clean : AIRI_BLITZ_SPRINT_POOLS.soft
        );
        const line =
          picked.jpLead ??
          picked.text ??
          getWorkshopAiriLine(isFast ? 'correct_fast' : 'correct', roundIdx + Date.now());
        sayAiri(
          line,
          isFast ? 'Sharp Clean Recall' : isRecoveredPass ? 'Recovered' : 'Clean Pass',
          isFast ? 'reluctant_praise' : isRecoveredPass ? 'gentle_care' : 'quiet_approve',
          false
        );
      } else {
        playLoseStreakSound(Math.max(1, params.nextWrongTaps));
        sayAiri(
          getWorkshopAiriLine(params.timedOut ? 'timeout' : 'wrong', roundIdx + Date.now()),
          params.timedOut ? 'Timeout' : 'Missed',
          params.timedOut ? 'tactical_alert' : 'gentle_care',
          false
        );
      }

      const hasConfuserOnBoard = Boolean(
        activeRound.targetKanji &&
          activeRound.tiles.some(
            (t) =>
              !t.isCorrect &&
              t.kanjiChar &&
              t.kanjiChar !== activeRound.targetKanji &&
              areVisualTwinKanji(activeRound.targetKanji!, t.kanjiChar)
          )
      );

      // Persist asynchronously in a React transition so tap frame renders smoothly < 16ms!
      const recordPayload: SpecializedSprintOutcomeParams = {
        char: activeRound.targetKanji ?? activeRound.vocabSurface,
        score: points,
        wrongTaps: params.nextWrongTaps,
        isFastSolve: isFast,
        timedOut: params.timedOut,
        lost: !params.isCorrect,
        confusedChars: params.nextWrongChars,
        sameSessionBrief: false,
        elapsedMs,
        gridSize: activeRound.tiles.length,
        blitzFormat: frozenSession.format,
        sentenceId: activeRound.sentence.id,
        vocabSurface: activeRound.vocabSurface,
        isKanaOnly: activeRound.isKanaOnly,
        constituentReadings: activeRound.constituentReadings,
        meaningKey: activeRound.sentence.meaningKey,
        featuredWord: activeRound.vocabSurface,
        sentenceIdsSeen: [activeRound.sentence.id],
        difficultyLevel: activeRound.sentence.difficulty,
        hasConfuserOnBoard,
        typedInput: typedUsedThisRound,
        audioFirst: audioFirstVeil && audioFirstHeard,
      };

      startTransition(() => {
        onRecordSprintOutcome(recordPayload);
      });
    },
    [frozenSession, activeRound, resolved, dailyStreak, roundIdx, sayAiri, onRecordSprintOutcome, typedUsedThisRound, audioFirstVeil, audioFirstHeard]
  );

  const handleSelectTile = useCallback(
    (tileId: string) => {
      if (!frozenSession || !activeRound || resolved) return;
      const tile = activeRound.tiles.find((t) => t.id === tileId);
      if (!tile || tileStates[tileId] === 'miss') return;

      if (tile.isCorrect) {
        playSound('choiceSelect');
        const nextStates: Record<string, 'idle' | 'hit' | 'miss' | 'dim'> = {};
        for (const t of activeRound.tiles) {
          nextStates[t.id] = t.id === tileId ? 'hit' : tileStates[t.id] === 'miss' ? 'miss' : 'dim';
        }
        setTileStates(nextStates);
        finalizeRound({
          isCorrect: true,
          timedOut: false,
          selectedLabel: tile.label,
          nextWrongTaps: wrongTaps,
          nextWrongChars: wrongChars,
        });
      } else {
        playSound('wrong');
        const nextWrong = wrongTaps + 1;
        const nextChars =
          tile.kanjiChar && !wrongChars.includes(tile.kanjiChar)
            ? [...wrongChars, tile.kanjiChar]
            : wrongChars;
        setWrongTaps(nextWrong);
        setWrongChars(nextChars);
        setTileStates((prev) => ({ ...prev, [tileId]: 'miss' }));
        if (nextWrong >= frozenSession.maxAttempts) {
          finalizeRound({
            isCorrect: false,
            timedOut: false,
            selectedLabel: tile.label,
            nextWrongTaps: nextWrong,
            nextWrongChars: nextChars,
          });
        }
      }
    },
    [frozenSession, activeRound, resolved, tileStates, wrongTaps, wrongChars, finalizeRound]
  );

  const handleTimeout = useCallback(() => {
    if (resolved) return;
    finalizeRound({
      isCorrect: false,
      timedOut: true,
      selectedLabel: '(timeout)',
      nextWrongTaps: wrongTaps,
      nextWrongChars: wrongChars,
    });
  }, [resolved, wrongTaps, wrongChars, finalizeRound]);

  const handleNextRound = useCallback(() => {
    if (!frozenSession) return;
    playSound('uiClick');
    if (roundIdx + 1 >= frozenSession.rounds.length) {
      setPhase('summary');
      return;
    }
    setRoundIdx((i) => i + 1);
    setAudioFirstHeard(false);
    setAudioFirstReplayCount(0);
    setAudioFirstPlaybackError(null);
    setTypedBlitzValue('');
    setTypedUsedThisRound(false);
    setTileStates({});
    setWrongTaps(0);
    setWrongChars([]);
    setResolved(null);
  }, [frozenSession, roundIdx]);

  // Keyboard shortcuts 1-9 / 0 / Enter during Sprint
  useEffect(() => {
    if (phase !== 'sprint' || !activeRound || leave || dictionaryOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || document.querySelector('dialog[open]')) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('button,select') && (e.key === 'Enter' || e.key === ' ')) return;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if (resolved) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleNextRound();
        }
        return;
      }
      const idx = e.key === '0' ? 9 : /^[1-9]$/.test(e.key) ? Number(e.key) - 1 : -1;
      if (idx >= 0 && idx < activeRound.tiles.length) {
        e.preventDefault();
        handleSelectTile(activeRound.tiles[idx].id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, activeRound, resolved, handleNextRound, handleSelectTile, leave, dictionaryOpen]);

  const handleUpdateSaveSafe = useCallback(
    (updater: (prev: PlayerSaveData) => PlayerSaveData) => {
      onUpdateSave?.(updater);
    },
    [onUpdateSave]
  );

  const backToWorkshop = () => {
    setPhase('workshop');
    setResolved(null);
    setPracticeSession(null);
    setFrozenSession(null);
    sayAiri('「設定はそのまま。次は、どの文で練習する？」', 'Workshop Ready', 'idle_deadpan', false);
  };

  const previous = phase === 'workshop' ? 'Previous screen'
    : phase === 'sprint' && practiceSession ? 'Practice' : 'Workshop';
  function navigate(destination: 'back' | 'hub') {
    if (destination === 'hub') return onExitToMenu();
    if (phase === 'workshop') return (onBack ?? onExitToMenu)();
    if (phase === 'sprint' && practiceSession) {
      setFrozenSession(null);
      setResolved(null);
      setPhase('practice');
      sayAiri('練習に戻るよ。', 'Untimed Practice', 'idle_deadpan', false);
    } else backToWorkshop();
  }
  function requestLeave(destination: 'back' | 'hub') {
    confirmLeave(() => navigate(destination), destination === 'hub' ? 'Hub' : previous);
  }

  const companion = (
    <AiriCompanion
      layout="workshop"
      outfit={localOutfit}
      onSelectOutfit={(o) => {
        setLocalOutfit(o);
        onSelectAiriOutfit?.(o);
      }}
      speech={airiSpeech}
      reactionNonce={airiNonce}
      repeatSpeechJp={airiVoiceMeta?.text}
      repeatSpeechPresetId={airiVoiceMeta?.presetId}
      knowledgeBadge={
        phase === 'workshop'
          ? 'Rescue Workshop'
          : phase === 'practice'
            ? 'Untimed Practice'
            : phase === 'sprint'
              ? `Blitz ${roundIdx + 1}/${frozenSession?.rounds.length ?? 0}`
              : 'Debrief'
      }
      hintsAllowed={false}
      resolved={phase === 'sprint' && Boolean(resolved)}
      sessionCount={sessionCount}
      onOpenSessionHistory={onOpenSessionHistory}
    />
  );

  return (
    <div className="rescue-workspace" data-phase={phase}>
      <header className="rw-top">
        <div className="rw-brand">
          <span><PenTool size={21} /></span>
          <div><small>KUROGANE</small><h1>Rescue Workshop</h1></div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button type="button" onClick={() => requestLeave('back')} className="rw-nav">
            <ArrowLeft size={15}/> {phase === 'workshop' ? 'Back' : `Back to ${previous}`}
          </button>
          <button type="button" onClick={() => requestLeave('hub')} className="rw-nav">Exit to Hub</button>
          {leaveDialog}

          <button
            type="button"
            data-testid="arena-open-dictionary-btn"
            disabled={phase === 'practice' || (phase === 'sprint' && !resolved)}
            title="Dictionary is available in the Workshop and after timed answers"
            onClick={() => {
              playSound('uiClick');
              setDictionaryOpen(true);
            }}
            className="squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono text-[#7dd3fc] bg-black hover:bg-[#38bdf8]/15 border border-[#38bdf8]/35 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            Dictionary
          </button>

          {voiceStatus?.voisonaConfigured && (
            <button
              type="button"
              onClick={() => void refreshVoiceStatus(true)}
              className={`squircle-btn inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-mono border cursor-pointer ${
                voiceStatus.voisonaAvailable
                  ? 'bg-[#c084fc]/14 border-[#c084fc]/45 text-[#f3e8ff]'
                  : 'bg-[#f59e0b]/12 border-[#f59e0b]/40 text-[#fde68a]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  voiceStatus.voisonaAvailable ? 'bg-[#c084fc]' : 'bg-[#fbbf24]'
                }`}
              />
              {refreshingVoice ? 'Checking...' : voiceStatus.voisonaAvailable ? 'Ui Live' : 'Ui Offline'}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Locked Recipe Status Pill during Sprint */}
          {frozenSession && activeRound && phase === 'sprint' && (
            <div className="flex items-center gap-2 text-[11px] font-mono flex-wrap">
              <span
                data-testid="sprint-locked-recipe-pill"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-white/[0.12] bg-black text-[#e2e8f0]"
              >
                <Lock className="w-3 h-3 text-[#38bdf8]" />
                <span>
                  Recipe locked · Lv.
                  {activeRound.lockedRecipe.difficulty} (
                  {RESCUE_WORKSHOP_DIFFICULTY_SPECS[activeRound.lockedRecipe.difficulty].jpTag})
                </span>
              </span>
              <span
                data-testid="sprint-capability-pill"
                className="px-2.5 py-1 rounded-full bg-black border border-white/[0.1] text-[#e2e8f0] tabular-nums"
              >
                {cleanCount} clean{recoveredCount > 0 ? ` · ${recoveredCount} recovered` : ''} · {totalPoints} pts
              </span>
            </div>
          )}

          <div className="hidden sm:block w-px h-5 bg-white/[0.09]" aria-hidden="true" />

          <div className="flex items-center gap-1.5" data-testid="arena-global-controls">
            <VoiceCastToggle popoverDirection="down" popoverAlign="right" />
            <DisplayTweakerToggle popoverDirection="down" popoverAlign="right" />
            <SoundToggle />
          </div>
        </div>
      </header>

      {/* Keep the full recipe, selected sense, batch and draft state while training.
          The hidden subtree has no interactive controls or second companion. */}
      <div hidden={phase !== 'workshop'}>
            <RescueSentenceWorkshop
              companion={phase === 'workshop' ? companion : null}
              focusChars={liveFocus}
              flaggedKanji={flaggedKanji}
              save={save}
              onUpdateSave={handleUpdateSaveSafe}
              onSpeakText={speakManual}
              activeSpokenKey={activeSpokenKey}
              onAiriSay={(line) => sayAiri(line, 'AI.RI · Workshop', 'idle_deadpan', true)}
              onLaunchBlitz={handleLaunchBlitz}
              onLaunchPractice={(params) => {
                setPracticeSession(params);
                setPhase('practice');
                sayAiri('「練習開始。……時間制限なし、記録も動かないよ。」', 'Untimed Practice', 'idle_deadpan', true);
              }}
              gridSize={gridSize}
              onGridSizeChange={updateGridSize}
            />
      </div>

      {phase !== 'workshop' && (
        <div className="rw-session">
          {companion}
          {practiceSession && phase !== 'summary' && (
            <div hidden={phase !== 'practice'}>
            <RescuePracticeStage
              save={save}
              hidden={phase !== 'practice' || !!leave}
              ordered={practiceSession.ordered}
              sentences={practiceSession.practiceSentences}
              config={practiceSession.config}
              targetBlitzFormat={practiceSession.targetBlitzFormat}
              canEnterBlitz={practiceSession.exercises.length > 0}
              onEnterBlitz={() => {
                handleLaunchBlitz({
                  format: practiceSession.targetBlitzFormat,
                  exercises: practiceSession.exercises,
                });
              }}
              onBackToWorkshop={() => requestLeave('back')}
              onSpeakText={speakManual}
              activeSpokenKey={activeSpokenKey}
              onAiriNote={(line) => sayAiri(line, 'AI.RI · Practice', 'idle_deadpan', false)}
            />
            </div>
          )}

          {phase === 'sprint' && frozenSession && activeRound && (
            <div data-testid="rescue-sprint-stage" className="space-y-4">
              {/* Progress + Zero-Rerender RAF Countdown */}
              <div className="rounded-[14px] bg-[#07080c] border border-white/[0.08] p-4 space-y-3">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-[#7dd3fc] uppercase tracking-[0.14em]">
                    {frozenSession.format === 'format2_transfer'
                      ? 'Format 2 · Contextual Transfer'
                      : frozenSession.format === 'reading_challenge'
                        ? 'Advanced Reading Challenge'
                        : 'Format 1 · Uniform Timed Cloze'}
                  </span>
                  <span className="text-[#cbd5e1] tabular-nums">
                    {roundIdx + 1} / {frozenSession.rounds.length} · Mistakes {wrongTaps}/
                    {frozenSession.maxAttempts}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="sprint-audio-first-toggle"
                    onClick={() => {
                      playSound('uiClick');
                      setAudioFirstVeil((v) => !v);
                      setAudioFirstHeard(false);
                      setAudioFirstReplayCount(0);
                      setAudioFirstPlaybackError(null);
                    }}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono border cursor-pointer transition-colors ${
                      audioFirstVeil
                        ? 'bg-[#06b6d4]/18 border-[#22d3ee]/55 text-[#a5f3fc]'
                        : 'bg-black border-white/[0.1] text-[#94a3b8] hover:text-white'
                    }`}
                  >
                    Audio-First · 響 {audioFirstVeil ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    data-testid="sprint-typed-blitz-toggle"
                    onClick={() => {
                      playSound('uiClick');
                      setTypedBlitzMode((v) => !v);
                    }}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono border cursor-pointer transition-colors ${
                      typedBlitzMode
                        ? 'bg-[#e2e8f0]/18 border-[#cbd5e1]/55 text-white'
                        : 'bg-black border-white/[0.1] text-[#94a3b8] hover:text-white'
                    }`}
                  >
                    Typed Blitz · 水銀鏡 {typedBlitzMode ? 'ON' : 'OFF'}
                  </button>
                </div>

                <SprintCountdownBar
                  durationSec={frozenSession.durationSec}
                  cardKey={`${activeRound.id}-${roundIdx}`}
                  paused={Boolean(resolved || leave)}
                  onTimeout={handleTimeout}
                  elapsedRef={elapsedRef}
                />
              </div>

              {/* Prompt Card */}
              <div className="rounded-[16px] bg-[#050507] border border-white/[0.09] p-6 sm:p-8 text-center space-y-4">
                <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#94a3b8]">
                  {frozenSession.format === 'reading_challenge'
                    ? activeRound.isKanaOnly ? 'Select the missing kana word' : 'Select the exact contextual reading (furigana)'
                    : frozenSession.format === 'format2_transfer'
                      ? 'Select the missing kanji in this transfer word'
                      : 'Select the missing target'}
                </div>

                {audioFirstVeil && !resolved ? (
                  <div className="max-w-md mx-auto space-y-2">
                    <HibikiWaveformBar
                      speaking={activeSpokenKey === `af-${activeRound.id}`}
                      label={audioFirstHeard ? 'Replay spoken line' : 'Play spoken line'}
                      replayCount={audioFirstReplayCount}
                      onPlay={() => {
                        const targetRoundId = activeRound.id;
                        setAudioFirstPlaybackError(null);
                        speakManual(
                          activeRound.sentence.sentenceJp,
                          activeRound.sentence.fullHiragana,
                          `af-${targetRoundId}`,
                          {
                            onPlaybackStart: () => {
                              setAudioFirstHeard(true);
                              setAudioFirstReplayCount((c) => c + 1);
                              setAudioFirstPlaybackError(null);
                            },
                            onPlaybackFail: (reason) => {
                              setAudioFirstPlaybackError(describeHibikiPlaybackFailure(reason));
                              setActiveSpokenKey((cur) => (cur === `af-${targetRoundId}` ? null : cur));
                            },
                          }
                        );
                      }}
                    />
                    {audioFirstPlaybackError && (
                      <div
                        role="status"
                        data-testid="rescue-audio-playback-error"
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-[10px] border border-[#fde68a]/35 bg-[#fde68a]/[0.08] text-[#fde68a] text-xs text-left"
                      >
                        <span>{audioFirstPlaybackError}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setAudioFirstVeil(false);
                            setAudioFirstPlaybackError(null);
                          }}
                          className="px-2 py-1 rounded-md border border-[#fde68a]/40 bg-black/60 text-[#fde68a] hover:bg-[#fde68a]/15 cursor-pointer"
                        >
                          Show text
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div
                    className="text-2xl sm:text-3xl font-[var(--font-jp)] font-semibold text-white leading-relaxed"
                    lang="ja"
                  >
                    <span>{activeRound.promptPrefix}</span>
                    {frozenSession.format === 'reading_challenge' ? (
                      <span className="inline-block mx-1 px-3 py-0.5 rounded-[9px] bg-[#a78bfa]/18 border border-[#a78bfa]/65 text-[#ede9fe] font-bold">
                        {activeRound.isKanaOnly ? (resolved ? activeRound.correctAnswer : '＿＿')
                          : resolved ? `${activeRound.promptTarget} (${activeRound.correctAnswer})` : activeRound.promptTarget}
                      </span>
                    ) : (
                      <span
                        className={`inline-flex items-center justify-center mx-1 px-3 min-w-[2.2em] rounded-[9px] border font-bold ${
                          resolved?.isCorrect
                            ? 'bg-[#34d399]/18 border-[#34d399]/70 text-[#a7f3d0]'
                            : resolved
                              ? 'bg-[#fb7185]/18 border-[#fb7185]/70 text-[#fecdd3]'
                              : 'bg-[#38bdf8]/12 border-[#38bdf8]/65 text-[#38bdf8]'
                        }`}
                      >
                        {resolved ? activeRound.correctAnswer : activeRound.isKanaOnly ? '＿＿' : '□'}
                      </span>
                    )}
                    <span>{activeRound.promptSuffix}</span>
                  </div>
                )}

                {typedBlitzMode && !resolved && (
                  <form
                    className="max-w-sm mx-auto flex items-center gap-2 pt-1"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const clean = typedBlitzValue.trim();
                      if (!clean) return;
                      if (clean === activeRound.correctAnswer.trim()) {
                        setTypedUsedThisRound(true);
                        playSound('perfect');
                        finalizeRound({
                          isCorrect: true,
                          timedOut: false,
                          selectedLabel: clean,
                          nextWrongTaps: wrongTaps,
                          nextWrongChars: wrongChars,
                        });
                      } else {
                        playSound('wrong');
                        setWrongTaps((w) => w + 1);
                      }
                    }}
                  >
                    <input
                      type="text"
                      lang="ja"
                      value={typedBlitzValue}
                      onChange={(e) => setTypedBlitzValue(e.target.value)}
                      placeholder="Type exact answer (水銀鏡)..."
                      className="flex-1 px-3 py-1.5 rounded-[8px] bg-black border border-white/[0.14] text-sm text-white placeholder-[#64748b] focus:outline-none focus:border-[#38bdf8]/60"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-[8px] bg-[#38bdf8] text-[#050507] text-xs font-bold cursor-pointer"
                    >
                      Check
                    </button>
                  </form>
                )}

                <div className="text-sm text-[#cbd5e1]">{activeRound.sentence.english}</div>

                {resolved && activeRound.sentence.contextNote && (
                  <div className="text-[11px] text-[#7dd3fc]/85">
                    {activeRound.sentence.contextNote}
                  </div>
                )}

                {resolved && activeRound.sentence.usageLabels.length > 0 && (
                  <div className="flex flex-wrap justify-center gap-1.5">
                    {activeRound.sentence.usageLabels.map((lbl) => (
                      <span
                        key={lbl}
                        className="px-2 py-0.5 rounded text-[10px] font-mono bg-[#fbbf24]/12 border border-[#fbbf24]/35 text-[#fde68a]"
                      >
                        {lbl}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* High-FPS Answer Grid */}
              <div
                className={`grid gap-2.5 ${
                  frozenSession.format === 'reading_challenge'
                    ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4'
                    : frozenSession.gridSize === 12
                      ? 'grid-cols-3 sm:grid-cols-4 md:grid-cols-6'
                      : 'grid-cols-2 sm:grid-cols-5'
                }`}
              >
                {activeRound.tiles.map((tile, idx) => (
                  <RescueSprintTile
                    key={tile.id}
                    id={tile.id}
                    label={tile.label}
                    hotkeyLabel={idx < 9 ? String(idx + 1) : idx === 9 ? '0' : undefined}
                    state={tileStates[tile.id] ?? 'idle'}
                    isReadingMode={frozenSession.format === 'reading_challenge'}
                    disabled={Boolean(resolved || leave) || tileStates[tile.id] === 'miss'}
                    onSelect={handleSelectTile}
                  />
                ))}
              </div>

              {/* Post-Answer Resolution Bar */}
              {resolved && (
                <div className="rounded-[14px] bg-[#07080c] border border-white/[0.09] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        {resolved.isCleanPass ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-mono bg-[#34d399]/16 border border-[#34d399]/45 text-[#6ee7b7]">
                            <Check className="w-3.5 h-3.5" />
                            Clean Recall · +{resolved.points} pts
                          </span>
                        ) : resolved.isRecoveredPass ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-mono bg-[#f59e0b]/16 border border-[#f59e0b]/45 text-[#fde68a]">
                            <Check className="w-3.5 h-3.5" />
                            Recovered · {resolved.wrongTaps} {resolved.wrongTaps === 1 ? 'miss' : 'misses'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-mono bg-[#fb7185]/16 border border-[#fb7185]/45 text-[#fecdd3]">
                            <ShieldAlert className="w-3.5 h-3.5" />
                            {resolved.timedOut ? 'Timed Out' : 'Missed'} · Answer: {activeRound.correctAnswer}
                          </span>
                        )}
                        <span className="text-[11px] font-mono text-[#94a3b8]">
                          {(resolved.elapsedMs / 1000).toFixed(2)}s
                        </span>
                        {resolved.isCleanPass && (
                          <span className="inline-flex flex-wrap items-center gap-1" data-testid="sprint-aura-contribution">
                            <span className="px-1.5 py-0.5 rounded bg-[#f472b6]/12 border border-[#f472b6]/35 text-[9.5px] font-mono text-[#fbcfe8]">
                              Sakura · Context
                            </span>
                            {frozenSession.format === 'reading_challenge' && (
                              <span className="px-1.5 py-0.5 rounded bg-[#a78bfa]/12 border border-[#a78bfa]/35 text-[9.5px] font-mono text-[#ddd6fe]">
                                Tsukiyomi · Reading
                              </span>
                            )}
                            {frozenSession.format === 'format2_transfer' && (
                              <span className="px-1.5 py-0.5 rounded bg-[#c084fc]/12 border border-[#c084fc]/35 text-[9.5px] font-mono text-[#e9d5ff]">
                                Quasar · Transfer
                              </span>
                            )}
                            {typedUsedThisRound && (
                              <span className="px-1.5 py-0.5 rounded bg-white/[0.08] border border-white/[0.22] text-[9.5px] font-mono text-white">
                                Mercury · Typed
                              </span>
                            )}
                            {audioFirstVeil && audioFirstHeard && (
                              <span className="px-1.5 py-0.5 rounded bg-[#06b6d4]/14 border border-[#22d3ee]/40 text-[9.5px] font-mono text-[#a5f3fc]">
                                Hibiki · Audio
                              </span>
                            )}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-[var(--font-jp)] text-white" lang="ja">
                          <RescueLine item={activeRound.sentence} save={save} hidden={!!leave}
                            onPlay={() => speakManual(activeRound.sentence.sentenceJp, activeRound.sentence.fullHiragana, `res-${activeRound.id}`)}/>
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            speakManual(
                              activeRound.sentence.sentenceJp,
                              activeRound.sentence.fullHiragana,
                              `res-${activeRound.id}`
                            )
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono bg-white/[0.05] border border-white/[0.1] text-[#7dd3fc] cursor-pointer"
                        >
                          <Volume2 className="w-3 h-3" />
                          Hear
                        </button>
                      </div>

                      {/* Color-coded constituent kanji reading chips */}
                      {activeRound.constituentReadings.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {activeRound.constituentReadings.map((cr, ci) => {
                            const meta = KANJI_READING_KIND_META[cr.readingType];
                            return (
                              <button type="button" onClick={() => speakManual(cr.char, cr.reading, `part-${ci}`)}
                                key={`${cr.char}-${ci}`}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] border text-[11px] font-[var(--font-jp)]"
                                style={{
                                  borderColor: meta.borderRgba,
                                  backgroundColor: meta.bgRgba,
                                }}
                              >
                                <span className="text-white font-bold" lang="ja">
                                  {cr.char}
                                </span>
                                {cr.isWholeWordIrregular && (
                                  <span className="text-white/40 text-[10px]">→</span>
                                )}
                                <span style={{ color: meta.colorHex }} lang="ja">
                                  {cr.reading}
                                </span>
                                {cr.isWholeWordIrregular && (
                                  <span className="text-[9px] font-mono opacity-80" style={{ color: meta.colorHex }}>
                                    熟字訓
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {activeRound.targetKanji && KANJI_BY_CHAR[activeRound.targetKanji] && onOpenFudeKanji && (
                        <button
                          type="button"
                          onClick={() => onOpenFudeKanji(KANJI_BY_CHAR[activeRound.targetKanji!])}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[9px] bg-black border border-white/[0.1] text-xs font-mono text-[#cbd5e1] hover:text-white cursor-pointer"
                        >
                          <PenTool className="w-3.5 h-3.5 text-[#f59e0b]" />
                          Fude
                        </button>
                      )}
                      <button
                        type="button"
                        data-testid="sprint-next-btn"
                        onClick={handleNextRound}
                        className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-[10px] bg-white text-[#050507] text-xs font-bold uppercase tracking-wider cursor-pointer hover:bg-[#e2e8f0]"
                      >
                        <span>
                          {roundIdx + 1 >= frozenSession.rounds.length
                            ? 'View Summary'
                            : 'Next'}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {resolved && activeRound.targetKanji && KANJI_BY_CHAR[activeRound.targetKanji] && (
                <AiriPostCardAsk
                  kanji={KANJI_BY_CHAR[activeRound.targetKanji]}
                  progress={progressMap[activeRound.targetKanji]}
                  savedNotes={savedAiriNotes}
                  onToggleSaveNote={onToggleSaveNote}
                  compact
                  roundSummary={{
                    mode: `Rescue Workshop · ${frozenSession.format}`,
                    outcomeLabel: resolved.label,
                    wrongChoices: wrongChars,
                  }}
                />
              )}
            </div>
          )}

          {phase === 'summary' && frozenSession && (() => {
            const { lockedRecipe } = frozenSession.rounds[0];
            const singleTarget = frozenSession.rounds.every(r => r.targetKanji === lockedRecipe.targetKanji &&
              r.lockedRecipe.vocabSurface === lockedRecipe.vocabSurface);
            const targetKanji = lockedRecipe.targetKanji;
            const f2Status = evaluateFormat2TransferUnlock(
              save,
              targetKanji,
              lockedRecipe.vocabSurface
            );
            const rcStatus = evaluateReadingChallengeUnlock(
              save,
              targetKanji,
              lockedRecipe.vocabSurface
            );
            return (
              <div
                data-testid="rescue-summary-stage"
                className="rounded-[16px] bg-[#07080c] border border-white/[0.09] p-6 space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#34d399]">
                      Session Complete · Recipe Stayed Locked
                    </div>
                    <h2 className="text-2xl font-bold text-white mt-0.5">
                      {sessionLog.filter((l) => l.outcome.isCleanPass).length}/{sessionLog.length} Clean Recall
                      {recoveredCount > 0 ? ` · ${recoveredCount} Recovered` : ''} · {totalPoints} pts
                    </h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={backToWorkshop}
                      className="px-4 py-2 rounded-[9px] bg-[#38bdf8] text-[#050507] text-xs font-bold cursor-pointer"
                    >
                      Back to Workshop
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const results = sessionLog.map(({ round, outcome }) => {
                          const kanji = round.targetKanji && KANJI_BY_CHAR[round.targetKanji];
                          return kanji ? rescueRoundResult(kanji, outcome)
                            : rescueKanaResult(round.vocabSurface, round.sentence.intendedMeaning, outcome);
                        });
                        backToWorkshop();
                        onFinishSession(results);
                      }}
                      className="px-4 py-2 rounded-[9px] bg-white/[0.08] border border-white/[0.12] text-xs text-white cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                </div>

                {/* Single-target prerequisites would misrepresent a mixed deck. */}
                {singleTarget && <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-[11px] bg-black/70 border border-white/[0.08] p-3 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-mono text-[#34d399]">
                      {f2Status.unlocked ? <Zap className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5 text-[#64748b]" />}
                      Format 2 · Contextual Transfer
                    </div>
                    <div className="text-[11px] text-[#cbd5e1]">{f2Status.reason}</div>
                  </div>
                  <div className="rounded-[11px] bg-black/70 border border-white/[0.08] p-3 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-mono text-[#a78bfa]">
                      {rcStatus.unlocked ? <Zap className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5 text-[#64748b]" />}
                      Advanced Reading Challenge
                    </div>
                    <div className="text-[11px] text-[#cbd5e1]">{rcStatus.reason}</div>
                  </div>
                </div>}

                {/* Honest Per-Sentence Log */}
                <div className="space-y-2">
                  {sessionLog.map((entry, idx) => (
                    <div
                      key={`${entry.round.id}-${idx}`}
                      className="rounded-[10px] bg-black/60 border border-white/[0.07] px-3.5 py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-[var(--font-jp)] text-white truncate" lang="ja">
                          <RescueLine item={entry.round.sentence} save={save}
                            onPlay={() => speakManual(entry.round.sentence.sentenceJp, entry.round.sentence.fullHiragana, `summary-${idx}`)}/>
                        </div>
                        <div className="text-[11px] text-[#94a3b8]">
                          Lv.{entry.round.sentence.difficulty} · {entry.round.vocabSurface} · {entry.round.sentence.intendedMeaning} · Facet assessed:{' '}
                          <span className="font-mono text-[#cbd5e1]">
                            {frozenSession.format === 'reading_challenge'
                              ? 'contextual reading'
                              : frozenSession.format === 'format2_transfer'
                                ? 'contextual transfer'
                                : entry.round.isKanaOnly ? 'kana word recognition' : 'kanji cloze recognition'}
                          </span>
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10.5px] font-mono border shrink-0 ${
                          entry.outcome.isCleanPass
                            ? 'bg-[#34d399]/14 border-[#34d399]/45 text-[#6ee7b7]'
                            : entry.outcome.isRecoveredPass
                              ? 'bg-[#f59e0b]/14 border-[#f59e0b]/45 text-[#fde68a]'
                              : 'bg-[#fb7185]/14 border-[#fb7185]/45 text-[#fecdd3]'
                        }`}
                      >
                        {entry.outcome.isCleanPass
                          ? `Clean · +${entry.outcome.points} pts`
                          : entry.outcome.isRecoveredPass
                            ? `Recovered · ${entry.outcome.wrongTaps} ${entry.outcome.wrongTaps === 1 ? 'miss' : 'misses'}`
                            : entry.outcome.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      <RescueDictionaryDrawer
        open={dictionaryOpen}
        onClose={() => setDictionaryOpen(false)}
        flaggedKanji={flaggedKanji}
        save={save}
        onSaveWordToFieldArchive={onSaveWordToFieldArchive}
        onOpenLivingRoute={onOpenLivingRoute}
        onOpenLivingSnippet={onOpenLivingSnippet}
        onOpenCodexKanji={onOpenCodexKanji}
      />
    </div>
  );
};
