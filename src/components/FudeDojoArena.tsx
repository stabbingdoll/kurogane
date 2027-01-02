import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Bookmark,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Flame,
  Heart,
  Infinity as InfinityIcon,
  Layers,
  PenTool,
  RefreshCw,
  Search,
  ShieldAlert,
  SkipForward,
  Sparkles,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import {
  ALL_KANJI,
  KANJI_BY_STAGE,
  STAGE_METADATA,
  STAGE_ORDER,
} from '../data/kanjiCatalog';
import { getUnifiedReadings } from '../data/sentenceEngine';
import { AiriSpeechPacket } from '../engine/airiFormula';
import {
  AURA2_CLASS_SPECS,
  detectAura2Upgrade,
  evaluateLiveKanjiAura2,
  loadAura2CardTuning,
  type Aura2KanjiEvaluation,
  type Aura2UpgradeEvent,
} from '../engine/aura2Engine';
import { CONDENSED_ESSENCES, getMaxTier } from '../engine/auraEssencePrototype';
import {
  buildFudeDojoQueue,
  classifyFudeKanjiStatus,
  computeFudeDojoStats,
  DRILL_REPS_FOR_EXAM_READY,
  evaluateFudeDojoCard,
  EXAM_STRIKE_LIMIT,
  type FudeDojoFocusMode,
  type FudeDojoMode,
  type FudeDojoSessionConfig,
  type FudeDrillScaffoldMode,
  type FudeExamFocusMode,
  type FudeExamPromptMode,
  type FudeKanjiLearningStatus,
  isKanjiWritingExamReady,
  isKanjiWritingGraduated,
  loadFudeDojoPrefs,
  resolveBlindExamPromptType,
  resolvePracticeDrillScaffold,
  saveFudeDojoPrefs,
  summarizeFudeKanjiBuckets,
} from '../engine/fudeDojoEngine';
import {
  collectFudeSavedHintsForKanji,
  type FudeSavedHintCard,
} from '../engine/fudeSavedHints';
import type { FieldArchiveRecord } from '../engine/fieldArchiveEngine';
import {
  AIRI_FUDE_POOLS,
  type AiriVoiceLine,
  getAiriVoiceLineLead,
  pickFreshAiriVoiceLine,
} from '../engine/airiLivingVoices';
import {
  buildFudePronunciationTargets,
  resolveKanjiKunAudioText,
} from '../engine/fudePronunciationDrill';
import { StrokeStrictness } from '../engine/kanjiStrokeEngine';
import { playAuraUnlockSound, playSound } from '../engine/soundEngine';
import { COGNITIVE_STATES } from '../engine/viterbiCognitiveEngine';
import {
  AiriMemoryProfile,
  AiriOutfitId,
  KanjiEntry,
  KanjiProgress,
  RoundResultItem,
  SavedAiriNote,
  StageNumber,
} from '../types/kanji';
import { isJapaneseSpeechSupported, speakAiriVoice, speakJapanese } from '../utils/japaneseSpeech';
import { useLeaveExercise } from './ui/LeaveExerciseDialog';
import {
  getAiriMoodVoiceEmotion,
  sanitizeJpLeadForSpeech,
} from '../engine/airiVoiceDirector';
import {
  StrokeCompletionSummary,
  StrokeEventFeedback,
  StrokePracticePad,
} from './StrokePracticePad';
import { FudePronunciationBar } from './FudePronunciationBar';
import { AiriCompanion } from './ui/AiriCompanion';
import { AuraEvolutionCard } from './ui/AuraEvolutionCard';

export interface WritingOutcomePayload {
  char: string;
  avgAccuracy: number;
  mistakes: number;
  strictness: StrokeStrictness;
  xpEarned: number;
  isClean: boolean;
  skipped?: boolean;
  sessionKind: 'practice_drill' | 'blind_exam';
  examPromptType?: 'meaning' | 'hiragana';
  examPassed?: boolean;
}

interface FudeDojoArenaProps {
  initialStage: StageNumber;
  /** Optional single kanji jump from Codex ("Grind in Fude Dojo") */
  initialFocusKanji?: KanjiEntry | null;
  /** Optional pre-selected custom kanji list */
  initialCustomChars?: string[];
  progressMap: Record<string, KanjiProgress>;
  fieldArchive?: FieldArchiveRecord;
  savedAiriNotes?: SavedAiriNote[];
  airiMemory?: AiriMemoryProfile;
  sessionCount?: number;
  onSelectAiriOutfit?: (outfit: AiriOutfitId) => void;
  onOpenSessionHistory?: () => void;
  onRecordWritingOutcome: (params: WritingOutcomePayload) => void;
  onFinishSession: (stage: StageNumber, results: RoundResultItem[], returnToSetup: boolean) => void;
  onBack: () => void;
  onExitToMenu: () => void;
}

const DRILL_LADDER_STEPS: Array<{
  strictness: StrokeStrictness;
  label: string;
  jp: string;
}> = [
  { strictness: 'guided', label: 'Guided', jp: '導' },
  { strictness: 'ghost', label: 'Ghost', jp: '影' },
  { strictness: 'start_dot', label: 'Start-Dot', jp: '点' },
];

const ROUND_PRESETS = [5, 8, 10, 15, 20];
const REP_PRESETS: Array<{ value: 1 | 3 | 5; label: string; sub: string }> = [
  { value: 1, label: '1× Rep', sub: 'Quick review' },
  { value: 3, label: '3× Reps', sub: 'Exam-Ready drill' },
  { value: 5, label: '5× Reps', sub: 'Japanese workbook' },
];

function maskTargetKanjiInWord(word: string, targetChar: string): string {
  if (!word || !targetChar) return word;
  return word.split(targetChar).join('＿');
}

/**
 * Mode 4 · Fude Calligraphy Dojo (筆道場)
 * Dual-Mode Authentic Japanese Calligraphy Training:
 *   1. Kanji Drill Grind (反復練習) — Repeat kanji 1× / 3× / 5× like a Japanese elementary workbook
 *      using KanjiVG guides to build muscle memory & Exam Readiness (NEVER awakens Sumi Aura!).
 *   2. Blind Kanken Exam (墨流検定) — 100% Blind Graduation Test from Meaning Only or Hiragana Only,
 *      zero guides, zero Play Order, 3-strike Brush Integrity. ONLY mode that awakens & evolves Rank III Sumi 「墨流」 Aura!
 */
const FUDE_STATUS_STYLE: Record<
  FudeKanjiLearningStatus,
  { label: string; short: string; pill: string; border: string }
> = {
  struggling: {
    label: 'Struggling',
    short: 'Struggling',
    pill: 'bg-rose-500/18 text-rose-200 border-rose-400/45',
    border: 'border-rose-400/35',
  },
  relapsing: {
    label: 'Relapsing',
    short: 'Relapsing',
    pill: 'bg-amber-500/18 text-amber-200 border-amber-400/45',
    border: 'border-amber-400/35',
  },
  improving: {
    label: 'Improving',
    short: 'Improving',
    pill: 'bg-sky-500/16 text-sky-200 border-sky-400/45',
    border: 'border-sky-400/30',
  },
  new: {
    label: 'New',
    short: 'New',
    pill: 'bg-white/[0.08] text-[#cbd5e1] border-white/[0.18]',
    border: 'border-white/[0.10]',
  },
  known: {
    label: 'Known (Read)',
    short: 'Known',
    pill: 'bg-violet-500/16 text-violet-200 border-violet-400/45',
    border: 'border-violet-400/30',
  },
  mastered: {
    label: 'Mastered (Written)',
    short: 'Mastered',
    pill: 'bg-emerald-500/18 text-emerald-200 border-emerald-400/45',
    border: 'border-emerald-400/35',
  },
};

export function FudeDojoArena({
  initialStage,
  initialFocusKanji = null,
  initialCustomChars,
  progressMap,
  fieldArchive,
  savedAiriNotes = [],
  airiMemory,
  sessionCount = 0,
  onSelectAiriOutfit,
  onOpenSessionHistory,
  onRecordWritingOutcome,
  onFinishSession,
  onBack,
  onExitToMenu,
}: FudeDojoArenaProps) {
  const [stage, setStage] = useState<StageNumber>(
    initialFocusKanji ? initialFocusKanji.stage : initialStage
  );
  const [selectedAct, setSelectedAct] = useState<0 | 1 | 2 | 3 | 4>(0);
  const [config, setConfig] = useState<FudeDojoSessionConfig>(() => {
    const prefs = loadFudeDojoPrefs();
    if (initialCustomChars && initialCustomChars.length > 0) {
      return { ...prefs, selectionMode: 'custom', customKanjiChars: initialCustomChars, endless: false };
    }
    return initialFocusKanji ? { ...prefs, dojoMode: 'practice_drill', selectionMode: 'smart' } : prefs;
  });
  // Point 02 Custom Kanji Picker UI state
  const [customSearch, setCustomSearch] = useState('');
  const [customStatusFilter, setCustomStatusFilter] = useState<'all' | FudeKanjiLearningStatus>('all');
  const [customScope, setCustomScope] = useState<'stage' | 'all'>('stage');
  // Point 04 Saved Hints recall-peek toggle (always hidden during unresolved Blind Exam)
  const [savedHintsRevealed, setSavedHintsRevealed] = useState(true);
  const [customPickerPage, setCustomPickerPage] = useState(0);
  const [customShowAll, setCustomShowAll] = useState(false);
  const CUSTOM_PAGE_SIZE = 48;
  const [phase, setPhase] = useState<'setup' | 'playing'>(() =>
    initialFocusKanji ? 'playing' : 'setup'
  );
  const [startedFromSetup, setStartedFromSetup] = useState(!initialFocusKanji);
  const { requestLeave, leavePending, leaveDialog } = useLeaveExercise(phase === 'playing');
  const [confirmSkipPending, setConfirmSkipPending] = useState(false);
  const requestBack = () => requestLeave(() => {
    if (startedFromSetup) setPhase('setup');
    else onBack();
  }, startedFromSetup ? 'Dojo Setup' : 'the previous screen');

  // Active live arena mode (can switch cleanly mid-run e.g. "Take Blind Exam on this Kanji" or "Drill This Kanji")
  const [activeDojoMode, setActiveDojoMode] = useState<FudeDojoMode>(() =>
    initialFocusKanji ? 'practice_drill' : loadFudeDojoPrefs().dojoMode
  );

  // Active arena queue & state
  const [queue, setQueue] = useState<KanjiEntry[]>(() => {
    if (initialFocusKanji) {
      const stagePool = KANJI_BY_STAGE[initialFocusKanji.stage];
      const others = buildFudeDojoQueue(
        stagePool.filter((k) => k.char !== initialFocusKanji.char),
        progressMap,
        { ...loadFudeDojoPrefs(), dojoMode: 'practice_drill' }
      );
      return [initialFocusKanji, ...others];
    }
    return [];
  });
  const [index, setIndex] = useState<number>(0);
  const [results, setResults] = useState<RoundResultItem[]>([]);
  const [combo, setCombo] = useState<number>(0);
  const [sessionXp, setSessionXp] = useState<number>(0);
  const [padResetKey, setPadResetKey] = useState<number>(0);

  // Practice Drill workbook repetition state (Rep 1..N on the same kanji!)
  const [repIndex, setRepIndex] = useState<number>(0);
  const [repStamps, setRepStamps] = useState<Array<{ acc: number; mistakes: number }>>([]);
  const [overrideStrictness, setOverrideStrictness] = useState<StrokeStrictness | null>(null);
  const [lastRepOutcome, setLastRepOutcome] = useState<{
    acc: number;
    mistakes: number;
    xpEarned: number;
    label: string;
  } | null>(null);

  // Blind Kanken Exam high-stakes state (3 strikes ♥♥♥, Meaning-Only or Hiragana-Only prompt!)
  const [examStrikes, setExamStrikes] = useState<number>(0);
  const [examPassesInRun, setExamPassesInRun] = useState<number>(0);
  const [examPromptType, setExamPromptType] = useState<'meaning' | 'hiragana'>('meaning');
  const [examResult, setExamResult] = useState<{
    passed: boolean;
    score: number;
    xpEarned: number;
    label: string;
    avgAccuracy: number;
    mistakes: number;
  } | null>(null);

  // Live Aura 2.0 card burst & upgrade toast (only triggers on Blind Exam Graduations!)
  const [auraBurstKey, setAuraBurstKey] = useState<number>(0);
  const [auraUpgradeToast, setAuraUpgradeToast] = useState<Aura2UpgradeEvent | null>(null);
  const prevAuraRef = useRef<Aura2KanjiEvaluation | null>(null);

  // Instant offline AI.RI Calligraphy Coach / Examiner (0 Gemini quota!)
  const [localOutfit, setLocalOutfit] = useState<AiriOutfitId>(
    airiMemory?.preferredOutfit ?? 'tactical_operator'
  );
  const activeOutfit = airiMemory?.preferredOutfit ?? localOutfit;
  const [airiSpeech, setAiriSpeech] = useState<AiriSpeechPacket | null>(null);
  const [airiNonce, setAiriNonce] = useState<number>(0);
  const [airiVoiceMeta, setAiriVoiceMeta] = useState<{ text: string; presetId: string } | null>(null);

  const cardTuning = useMemo(() => loadAura2CardTuning(), []);

  const pushAiri = useCallback(
    (packet: AiriSpeechPacket, opts?: { skipVoice?: boolean; voiceLine?: AiriVoiceLine }) => {
      setAiriSpeech(packet);
      setAiriNonce((n) => n + 1);
      if (opts?.voiceLine) {
        setAiriVoiceMeta({
          text: opts.voiceLine.text,
          presetId: opts.voiceLine.voisonaPresetId,
        });
      } else {
        setAiriVoiceMeta(null);
      }
      if (!opts?.skipVoice) {
        if (opts?.voiceLine) {
          speakAiriVoice(opts.voiceLine.text, {
            emotion: opts.voiceLine.emotion,
            voisonaPresetId: opts.voiceLine.voisonaPresetId,
          });
          return;
        }
        const cleanLead = sanitizeJpLeadForSpeech(packet.jpLead);
        if (cleanLead) {
          speakAiriVoice(cleanLead, {
            emotion: getAiriMoodVoiceEmotion(packet.mood),
          });
        }
      }
    },
    []
  );

  // Pool filtered by stage & optional Sub-Chapter Act
  const stageKanjiAll = KANJI_BY_STAGE[stage];
  const stagePool = useMemo(() => {
    if (selectedAct === 0) return stageKanjiAll;
    return stageKanjiAll.filter((k) => k.subChapter === selectedAct);
  }, [stageKanjiAll, selectedAct]);

  const stageStats = useMemo(
    () => computeFudeDojoStats(stagePool, progressMap),
    [stagePool, progressMap]
  );

  // Point 02: Honest real-evidence status entries for Custom Kanji Picker
  const customCatalogEntries = useMemo(() => {
    const source = customScope === 'all' ? ALL_KANJI : stagePool;
    const now = Date.now();
    return source.map((k) => classifyFudeKanjiStatus(k, progressMap[k.char], now));
  }, [customScope, stagePool, progressMap]);

  const customBucketCounts = useMemo(
    () => summarizeFudeKanjiBuckets(customCatalogEntries),
    [customCatalogEntries]
  );

  const filteredCustomEntries = useMemo(() => {
    const q = customSearch.trim().toLowerCase();
    const orderRank: Record<FudeKanjiLearningStatus, number> = {
      struggling: 0,
      relapsing: 1,
      improving: 2,
      known: 3,
      new: 4,
      mastered: 5,
    };
    return customCatalogEntries
      .filter((e) => {
        if (customStatusFilter !== 'all' && e.status !== customStatusFilter) return false;
        if (!q) return true;
        return (
          e.kanji.char.includes(q) ||
          e.kanji.meaning.toLowerCase().includes(q) ||
          e.kanji.allMeanings.some((m) => m.toLowerCase().includes(q)) ||
          e.kanji.kun.some((r) => r.toLowerCase().includes(q)) ||
          e.kanji.on.some((r) => r.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        const d = orderRank[a.status] - orderRank[b.status];
        if (d !== 0) return d;
        return a.kanji.strokes - b.kanji.strokes;
      });
  }, [customCatalogEntries, customSearch, customStatusFilter]);

  const selectedCustomChars = config.customKanjiChars ?? [];
  const selectedCustomSet = useMemo(() => new Set(selectedCustomChars), [selectedCustomChars]);

  const toggleCustomKanji = (char: string) => {
    playSound('uiClick');
    const prev = config.customKanjiChars ?? [];
    const next = prev.includes(char) ? prev.filter((c) => c !== char) : [...prev, char];
    updateConfig({ selectionMode: 'custom', customKanjiChars: next, endless: false });
  };

  const currentKanji = queue[index] ?? null;
  const currentProgress = currentKanji ? progressMap[currentKanji.char] : undefined;

  // Point 04: Collect player-saved hints across Mode 1 notes, Saved Gemini Nuances & Field Archive
  const currentSavedHints: FudeSavedHintCard[] = useMemo(() => {
    if (!currentKanji) return [];
    return collectFudeSavedHintsForKanji({
      char: currentKanji.char,
      savedAiriNotes,
      fieldArchive,
    });
  }, [currentKanji, savedAiriNotes, fieldArchive]);

  const isBlindExam = activeDojoMode === 'blind_exam';

  const drillScaffold = useMemo(
    () => resolvePracticeDrillScaffold(config.scaffoldMode, repIndex, currentProgress),
    [config.scaffoldMode, repIndex, currentProgress]
  );

  const activeStrictness: StrokeStrictness = isBlindExam
    ? 'blind'
    : (overrideStrictness ?? drillScaffold.strictness);

  const currentAura2 = useMemo(() => {
    if (!currentKanji) return null;
    return evaluateLiveKanjiAura2(currentKanji.char, currentProgress);
  }, [currentKanji, currentProgress]);

  // Detect Sumi Aura Awakening / Evolution (triggers when passing Blind Exam — prioritize Sumi headline!)
  useEffect(() => {
    if (phase !== 'playing' || !currentKanji || !currentAura2) return;
    if (prevAuraRef.current && prevAuraRef.current.char === currentKanji.char) {
      const prevSumi = prevAuraRef.current.tiers.sumi;
      const nextSumi = currentAura2.tiers.sumi;
      if (nextSumi > prevSumi) {
        const def = CONDENSED_ESSENCES.sumi;
        setAuraUpgradeToast({
          headline:
            prevSumi === 0 ? `Sumi Awakened · T${nextSumi}` : `Sumi Evolved → T${nextSumi}`,
          detail: `${def.signatureFxName} · Viterbi S${currentAura2.viterbi.currentState} · Prestige ${currentAura2.prestigeScore}`,
          accentHex: def.primaryHex,
          secondaryHex: def.secondaryHex,
          auraId: 'sumi',
          newTier: nextSumi,
          isRare: true,
        });
        setAuraBurstKey((k) => k + 1);
        playAuraUnlockSound(true);
      } else if (isBlindExam) {
        const up = detectAura2Upgrade(prevAuraRef.current, currentAura2);
        if (up) {
          setAuraUpgradeToast(up);
          setAuraBurstKey((k) => k + 1);
          playAuraUnlockSound(Boolean(up.isRare));
        }
      }
    }
    prevAuraRef.current = currentAura2;
  }, [phase, currentKanji, currentAura2, isBlindExam]);

  // Reset card & brief AI.RI whenever kanji or activeDojoMode changes
  useEffect(() => {
    if (phase !== 'playing' || !currentKanji) return;
    const p = progressMap[currentKanji.char];
    setOverrideStrictness(null);
    setRepIndex(0);
    setRepStamps([]);
    setLastRepOutcome(null);
    setExamStrikes(0);
    setExamResult(null);
    setAuraUpgradeToast(null);
    setPadResetKey((k) => k + 1);

    const promptT = resolveBlindExamPromptType(config.examPromptMode, index, p);
    setExamPromptType(promptT);
    prevAuraRef.current = evaluateLiveKanjiAura2(currentKanji.char, p);

    if (activeDojoMode === 'blind_exam') {
      const passedBefore = p?.writingBlindExamPasses ?? 0;
      const cueLabel =
        promptT === 'hiragana'
          ? 'Hiragana reading only'
          : 'English meaning only';
      const examPool =
        passedBefore > 0 && index % 2 === 1
          ? AIRI_FUDE_POOLS.examStartReturning
          : promptT === 'hiragana'
            ? [...AIRI_FUDE_POOLS.examStartHiragana, ...AIRI_FUDE_POOLS.examStart]
            : [...AIRI_FUDE_POOLS.examStartMeaning, ...AIRI_FUDE_POOLS.examStart];
      const openLine = pickFreshAiriVoiceLine(
        passedBefore > 0 && index % 2 === 1 ? 'fude_exam_ret' : `fude_exam_${promptT}`,
        examPool
      );
      pushAiri({
        mood: 'crucible_stance',
        archetype: 'origami',
        tag: `Blind Exam · ${cueLabel}`,
        contextClass: 'steady_climb',
        jpLead: getAiriVoiceLineLead(openLine),
        enBody: `No blueprint, no Play Order, ${EXAM_STRIKE_LIMIT} brush strikes max. Write the kanji from ${cueLabel.toLowerCase()}. ${
          passedBefore > 0
            ? `Already graduated ${passedBefore} time${passedBefore === 1 ? '' : 's'}. Clean execution advances Sumi.`
            : 'Pass this blind test to graduate this kanji and awaken Sumi Aura.'
        }`,
      }, { voiceLine: openLine });
    } else {
      const reps = p?.writingDrillReps ?? 0;
      const graduated = isKanjiWritingGraduated(p);
      const drillLine = pickFreshAiriVoiceLine('fude_drill_start', AIRI_FUDE_POOLS.drillStart);
      pushAiri({
        mood: reps === 0 ? 'explain_holo' : 'idle_deadpan',
        archetype: 'mashiro',
        tag: `Drill ${config.repsPerKanji}× · ${currentKanji.strokes} strokes`,
        contextClass: 'steady_climb',
        jpLead: getAiriVoiceLineLead(drillLine),
        enBody: graduated
          ? `Maintenance drill on 「${currentKanji.char}」 (${currentKanji.meaning}). Keep your hand steady across ${config.repsPerKanji} rep${config.repsPerKanji === 1 ? '' : 's'}.`
          : `Repeat 「${currentKanji.char}」 (${currentKanji.meaning}) ${config.repsPerKanji} time${config.repsPerKanji === 1 ? '' : 's'} to burn its stroke order into memory. Practice builds readiness; Sumi Aura awakens in the Blind Exam.`,
      }, { voiceLine: drillLine });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, index, currentKanji?.char, activeDojoMode]);

  const updateConfig = (patch: Partial<FudeDojoSessionConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      saveFudeDojoPrefs(next);
      return next;
    });
  };

  const handleLaunchDojo = (modeOverride?: FudeDojoMode) => {
    const chosenMode = modeOverride ?? config.dojoMode;
    const isCustom = config.selectionMode === 'custom';
    const nextCfg: FudeDojoSessionConfig = {
      ...config,
      dojoMode: chosenMode,
      endless: chosenMode === 'blind_exam' || isCustom ? false : config.endless,
    };
    if (isCustom && (!nextCfg.customKanjiChars || nextCfg.customKanjiChars.length === 0)) {
      return;
    }
    saveFudeDojoPrefs(nextCfg);
    setConfig(nextCfg);

    const pool = stagePool.length > 0 ? stagePool : stageKanjiAll;
    const built = buildFudeDojoQueue(pool, progressMap, nextCfg, Date.now(), Math.random, ALL_KANJI);
    if (built.length === 0) return;
    playSound('stageSelect');
    setActiveDojoMode(chosenMode);
    setQueue(built);
    setIndex(0);
    setResults([]);
    setCombo(0);
    setSessionXp(0);
    setExamPassesInRun(0);
    setPhase('playing');
  };

  const handleStrokeEvaluated = useCallback(
    (ev: StrokeEventFeedback) => {
      if (!currentKanji || ev.accepted) return;

      if (isBlindExam) {
        if (examResult) return;
        const nextStrikes = examStrikes + 1;
        setExamStrikes(nextStrikes);

        if (nextStrikes >= EXAM_STRIKE_LIMIT) {
          // 3 strikes exhausted -> Blind Exam FAILED!
          playSound('roundLost');
          setCombo(0);
          const failEval = evaluateFudeDojoCard({
            dojoMode: 'blind_exam',
            strokeCount: currentKanji.strokes,
            avgAccuracy: 0,
            mistakes: nextStrikes,
            strictness: 'blind',
            combo: 0,
            examPassed: false,
          });
          setExamResult({
            passed: false,
            score: 0,
            xpEarned: 0,
            label: failEval.label,
            avgAccuracy: 0,
            mistakes: nextStrikes,
          });
          onRecordWritingOutcome({
            char: currentKanji.char,
            avgAccuracy: 0,
            mistakes: nextStrikes,
            strictness: 'blind',
            xpEarned: 0,
            isClean: false,
            sessionKind: 'blind_exam',
            examPromptType,
            examPassed: false,
          });
          setResults((prev) => [
            ...prev,
            {
              kanji: currentKanji,
              score: 0,
              maxScore: 100,
              ratingLabel: 'Exam Failed 「不合格」',
              wrongAttempts: nextStrikes,
              hintsUsed: 0,
              skipped: false,
              lost: true,
              xpEarned: 0,
              detailNote: `Blind exam (${examPromptType}) failed at 3 strikes`,
            },
          ]);
          const failLine = pickFreshAiriVoiceLine('fude_exam_fail', AIRI_FUDE_POOLS.examFail);
          pushAiri({
            mood: 'quiet_sigh',
            archetype: 'kanade',
            tag: 'Exam Failed · 0 ♥',
            contextClass: 'steady_climb',
            jpLead: getAiriVoiceLineLead(failLine),
            enBody: `Three strikes reached on 「${currentKanji.char}」 (${currentKanji.meaning}). Your hand hesitated on stroke #${ev.strokeIndex + 1}. Send it back to Drill Practice for 3 reps, then re-test blind.`,
          }, { voiceLine: failLine });
          return;
        }

        const left = EXAM_STRIKE_LIMIT - nextStrikes;
        const strikeLine =
          left === 1
            ? pickFreshAiriVoiceLine('fude_exam_last_strike', AIRI_FUDE_POOLS.examLastStrike)
            : pickFreshAiriVoiceLine('fude_exam_strike', AIRI_FUDE_POOLS.examStrike);
        pushAiri({
          mood: 'tactical_alert',
          archetype: 'origami',
          tag: `Strike ${nextStrikes}/${EXAM_STRIKE_LIMIT} · ${left} ♥ left`,
          contextClass: 'steady_climb',
          jpLead: getAiriVoiceLineLead(strikeLine),
          enBody:
            ev.status === 'backwards'
              ? `Stroke #${ev.strokeIndex + 1} went backwards. ${left} strike${left === 1 ? '' : 's'} remaining. Steady your hand.`
              : typeof ev.matchedLaterStrokeNum === 'number'
                ? `That was stroke #${ev.matchedLaterStrokeNum}, out of sequence. Draw stroke #${ev.strokeIndex + 1} first. ${left} strike${left === 1 ? '' : 's'} left.`
                : `Stroke #${ev.strokeIndex + 1} missed. ${left} strike${left === 1 ? '' : 's'} left before failure.`,
        }, { voiceLine: strikeLine });
        return;
      }

      // Practice Drill gentle stroke coaching
      if (ev.status === 'backwards') {
        const backLine = pickFreshAiriVoiceLine('fude_backwards', AIRI_FUDE_POOLS.backwards);
        pushAiri({
          mood: 'deadpan_tease',
          archetype: 'tsukiko',
          tag: 'Direction Check',
          contextClass: 'steady_climb',
          jpLead: getAiriVoiceLineLead(backLine),
          enBody: `Stroke #${ev.strokeIndex + 1} ran backwards. Japanese brush flow pulls left to right and top to bottom. Follow the start dot.`,
        }, { voiceLine: backLine });
      } else if (ev.status === 'wrong_order') {
        const orderLine = pickFreshAiriVoiceLine('fude_wrong_order', AIRI_FUDE_POOLS.wrongOrder);
        pushAiri({
          mood: 'tactical_alert',
          archetype: 'origami',
          tag: 'Order Check',
          contextClass: 'steady_climb',
          jpLead: getAiriVoiceLineLead(orderLine),
          enBody:
            typeof ev.matchedLaterStrokeNum === 'number'
              ? `You drew stroke #${ev.matchedLaterStrokeNum} early. Lock stroke #${ev.strokeIndex + 1} first so repetition encodes true order.`
              : `Out of order. Draw stroke #${ev.strokeIndex + 1} first.`,
        }, { voiceLine: orderLine });
      }
    },
    [
      currentKanji,
      examPromptType,
      examResult,
      examStrikes,
      isBlindExam,
      onRecordWritingOutcome,
      pushAiri,
    ]
  );

  const handlePadComplete = useCallback(
    (summary: StrokeCompletionSummary) => {
      if (!currentKanji) return;

      if (isBlindExam) {
        if (examResult) return;
        const p = progressMap[currentKanji.char];
        const isFirstGrad = !isKanjiWritingGraduated(p);
        const passed = summary.wholeEval
          ? summary.wholeEval.passedBlindExam
          : summary.mistakes < EXAM_STRIKE_LIMIT && summary.avgAccuracy >= 72;

        const evalCard = evaluateFudeDojoCard({
          dojoMode: 'blind_exam',
          strokeCount: summary.strokeCount,
          avgAccuracy: summary.avgAccuracy,
          mistakes: summary.mistakes,
          strictness: 'blind',
          combo,
          isFirstGraduation: isFirstGrad,
          examPassed: passed,
        });

        const nextCombo = summary.mistakes === 0 ? combo + 1 : 0;
        setCombo(nextCombo);
        setSessionXp((x) => x + evalCard.xpEarned);
        if (passed) setExamPassesInRun((c) => c + 1);
        setExamResult({
          passed,
          score: evalCard.score,
          xpEarned: evalCard.xpEarned,
          label: evalCard.label,
          avgAccuracy: summary.avgAccuracy,
          mistakes: summary.mistakes,
        });
        setAuraBurstKey((k) => k + 1);

        onRecordWritingOutcome({
          char: currentKanji.char,
          avgAccuracy: summary.avgAccuracy,
          mistakes: summary.mistakes,
          strictness: 'blind',
          xpEarned: evalCard.xpEarned,
          isClean: summary.mistakes === 0 && summary.avgAccuracy >= 76,
          sessionKind: 'blind_exam',
          examPromptType,
          examPassed: passed,
        });

        setResults((prev) => [
          ...prev,
          {
            kanji: currentKanji,
            score: evalCard.score,
            maxScore: 100,
            ratingLabel: evalCard.label,
            wrongAttempts: summary.mistakes,
            hintsUsed: 0,
            skipped: false,
            xpEarned: evalCard.xpEarned,
            detailNote: `Blind Exam (${examPromptType}) · ${summary.avgAccuracy}%`,
          },
        ]);

        const passLine = isFirstGrad
          ? pickFreshAiriVoiceLine('fude_exam_graduate', AIRI_FUDE_POOLS.examGraduate)
          : pickFreshAiriVoiceLine('fude_exam_pass', AIRI_FUDE_POOLS.examPass);
        pushAiri({
          mood: summary.mistakes === 0 && nextCombo >= 3 ? 'reluctant_praise' : 'quiet_approve',
          archetype: 'origami',
          tag: isFirstGrad ? 'Graduated · Sumi Awakened' : `Blind Pass · ${summary.avgAccuracy}%`,
          contextClass: 'steady_climb',
          jpLead: getAiriVoiceLineLead(passLine),
          enBody: isFirstGrad
            ? `Graduated 「${currentKanji.char}」 (${currentKanji.meaning}) totally blind from ${examPromptType === 'hiragana' ? 'hiragana' : 'meaning'} at ${summary.avgAccuracy}%. Sumi Aura is now awake on this kanji.`
            : `Passed blind ${examPromptType === 'hiragana' ? 'hiragana' : 'meaning'} exam on 「${currentKanji.char}」 at ${summary.avgAccuracy}%${summary.mistakes === 0 ? ' with zero strikes' : ''}. Your memory held without crutches.`,
          earnedSmile: summary.mistakes === 0 && nextCombo >= 3,
        }, { voiceLine: passLine });
        return;
      }

      // PRACTICE DRILL WORKBOOK REP COMPLETION (Never awakens Sumi Aura!)
      const evalRep = evaluateFudeDojoCard({
        dojoMode: 'practice_drill',
        strokeCount: summary.strokeCount,
        avgAccuracy: summary.avgAccuracy,
        mistakes: summary.mistakes,
        strictness: activeStrictness,
        combo,
      });

      const nextStamps = [...repStamps, { acc: summary.avgAccuracy, mistakes: summary.mistakes }];
      setRepStamps(nextStamps);
      setSessionXp((x) => x + evalRep.xpEarned);
      if (evalRep.isClean) setCombo((c) => c + 1);
      else setCombo(0);

      setLastRepOutcome({
        acc: summary.avgAccuracy,
        mistakes: summary.mistakes,
        xpEarned: evalRep.xpEarned,
        label: evalRep.label,
      });

      onRecordWritingOutcome({
        char: currentKanji.char,
        avgAccuracy: summary.avgAccuracy,
        mistakes: summary.mistakes,
        strictness: activeStrictness,
        xpEarned: evalRep.xpEarned,
        isClean: evalRep.isClean,
        sessionKind: 'practice_drill',
      });

      const finishedAllReps = nextStamps.length >= config.repsPerKanji;
      if (finishedAllReps) {
        const avgBlockAcc = Math.round(
          nextStamps.reduce((s, r) => s + r.acc, 0) / nextStamps.length
        );
        const totalBlockMistakes = nextStamps.reduce((s, r) => s + r.mistakes, 0);
        setResults((prev) => [
          ...prev,
          {
            kanji: currentKanji,
            score: Math.max(45, Math.min(100, avgBlockAcc - totalBlockMistakes * 4)),
            maxScore: 100,
            ratingLabel: `Drill ${nextStamps.length}× Complete`,
            wrongAttempts: totalBlockMistakes,
            hintsUsed: 1,
            skipped: false,
            xpEarned: evalRep.xpEarned,
            detailNote: `${nextStamps.length} drill reps · ${avgBlockAcc}% avg`,
          },
        ]);
      }

      const repLine = finishedAllReps
        ? pickFreshAiriVoiceLine('fude_drill_complete', AIRI_FUDE_POOLS.drillComplete)
        : pickFreshAiriVoiceLine('fude_rep_complete', AIRI_FUDE_POOLS.repComplete);
      pushAiri({
        mood: 'quiet_approve',
        archetype: 'mashiro',
        tag: `Rep ${nextStamps.length}/${config.repsPerKanji} · ${summary.avgAccuracy}%`,
        contextClass: 'steady_climb',
        jpLead: getAiriVoiceLineLead(repLine),
        enBody: finishedAllReps
          ? `Completed ${nextStamps.length} drill rep${nextStamps.length === 1 ? '' : 's'} on 「${currentKanji.char}」. Challenge the Blind Exam now while the muscle memory is fresh, or advance to the next kanji.`
          : `Rep ${nextStamps.length} of ${config.repsPerKanji} locked at ${summary.avgAccuracy}%. Tap Next Rep to write 「${currentKanji.char}」 again with lighter guides.`,
      }, { voiceLine: repLine });
    },
    [
      activeStrictness,
      combo,
      config.repsPerKanji,
      currentKanji,
      examPromptType,
      examResult,
      isBlindExam,
      onRecordWritingOutcome,
      progressMap,
      pushAiri,
      repStamps,
    ]
  );

  const handleNextRepSameKanji = useCallback(() => {
    playSound('uiClick');
    setRepIndex((r) => r + 1);
    setOverrideStrictness(null);
    setLastRepOutcome(null);
    setPadResetKey((k) => k + 1);
  }, []);

  const finishSession = useCallback((completed: RoundResultItem[]) => {
    if (startedFromSetup) setPhase('setup');
    onFinishSession(stage, completed, startedFromSetup);
  }, [onFinishSession, stage, startedFromSetup]);

  const handleNextCard = useCallback((completed = results) => {
    playSound('uiClick');
    const nextIdx = index + 1;
    if (nextIdx >= queue.length) {
      // Never auto-refill random kanji when player chose an exact Custom Kanji set (Point 02)
      if (!isBlindExam && config.endless && config.selectionMode !== 'custom') {
        const pool = stagePool.length > 0 ? stagePool : ALL_KANJI;
        const more = buildFudeDojoQueue(pool, progressMap, { ...config, dojoMode: 'practice_drill', endless: true });
        if (more.length > 0) {
          setQueue((prev) => [...prev, ...more]);
          setIndex(nextIdx);
          return;
        }
      }
      finishSession(completed);
      return;
    }
    setIndex(nextIdx);
  }, [config, finishSession, index, isBlindExam, progressMap, queue.length, results, stagePool]);

  const handleChallengeCurrentKanjiBlind = () => {
    if (!currentKanji) return;
    playSound('modeLaunch');
    setActiveDojoMode('blind_exam');
  };

  const handleSendFailedKanjiToDrill = () => {
    if (!currentKanji) return;
    playSound('uiClick');
    setActiveDojoMode('practice_drill');
  };

  const handleSkipCard = () => {
    if (!currentKanji) return;
    setConfirmSkipPending(false);
    playSound('uiClick');
    setCombo(0);
    onRecordWritingOutcome({
      char: currentKanji.char, avgAccuracy: 0, mistakes: 0, isClean: false,
      strictness: activeStrictness, xpEarned: 0, skipped: true,
      sessionKind: isBlindExam ? 'blind_exam' : 'practice_drill',
    });
    const completed: RoundResultItem[] = [
      ...results,
      {
        kanji: currentKanji,
        score: 0,
        maxScore: 100,
        ratingLabel: 'Skipped',
        wrongAttempts: 0,
        hintsUsed: 0,
        skipped: true,
        xpEarned: 0,
      },
    ];
    setResults(completed);
    handleNextCard(completed);
  };

  useEffect(() => {
    setConfirmSkipPending(false);
  }, [currentKanji?.char, phase]);

  useEffect(() => {
    if (!confirmSkipPending) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        playSound('uiClick');
        setConfirmSkipPending(false);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [confirmSkipPending]);

  const drillBlockFinished = !isBlindExam && repStamps.length >= config.repsPerKanji;

  // Enter hotkey advances smoothly to Next Rep or Next Kanji
  useEffect(() => {
    if (phase !== 'playing' || leavePending) return;
    const canAdvanceExam = isBlindExam && Boolean(examResult);
    const canAdvanceDrillRep = !isBlindExam && Boolean(lastRepOutcome) && !drillBlockFinished;
    const canAdvanceDrillNext = !isBlindExam && Boolean(lastRepOutcome) && drillBlockFinished;
    if (!canAdvanceExam && !canAdvanceDrillRep && !canAdvanceDrillNext) return;

    const onKey = (e: KeyboardEvent) => {
      // Never hijack Enter when the user is typing in Mode 4's Pronunciation Typing Bar!
      if (
        e.defaultPrevented ||
        (e.target instanceof Element && Boolean(e.target.closest('button, dialog'))) ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        if (canAdvanceDrillRep) handleNextRepSameKanji();
        else handleNextCard();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    leavePending,
    phase,
    isBlindExam,
    examResult,
    lastRepOutcome,
    drillBlockFinished,
    handleNextRepSameKanji,
    handleNextCard,
  ]);

  // =========================================================================
  // PRE-GAME SETUP SCREEN (DUAL MODE: WORKBOOK DRILL GRIND vs BLIND EXAM)
  // =========================================================================
  if (phase === 'setup') {
    const stageMeta = STAGE_METADATA[stage];
    const actCount = stageMeta.actCount;
    const isSetupExam = config.dojoMode === 'blind_exam';

    return (
      <div
        data-testid="fude-dojo-setup"
        className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={onBack} className="squircle-btn inline-flex items-center gap-2 border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-[#cbd5e1] hover:text-white cursor-pointer">
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </button>
            <button type="button" onClick={onExitToMenu} className="squircle-btn border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-[#cbd5e1] hover:text-white cursor-pointer">
              Exit to Hub
            </button>
          </div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e63946]/15 border border-[#e63946]/40 text-[#fecaca] text-xs font-mono">
            <PenTool className="w-3.5 h-3.5" />
            <span>MODE 4 · FUDE CALLIGRAPHY DOJO 「筆道場」</span>
          </div>
        </div>

        <div className="squircle-panel p-5 sm:p-6 bg-[#07080d]/95 border border-white/[0.11] space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl font-bold text-white flex items-center gap-2.5">
                <span className="font-[var(--font-jp)] text-[#e63946]">筆道場</span>
                <span>Fude Calligraphy Dojo</span>
              </h1>
              <p className="text-xs sm:text-sm text-[#9aa5ba] mt-1 max-w-2xl">
                Grind stroke order repeatedly like a Japanese school workbook, then prove true memorization
                in the <span className="text-[#fecaca] font-semibold">Blind Kanken Exam 「墨流検定」</span>{' '}
                to graduate kanji and awaken Rank III <span className="text-[#fecaca] font-semibold">Sumi 「墨流」</span> Aura.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
              <div className="px-3 py-1.5 rounded-[10px] bg-white/[0.04] border border-white/[0.09] text-[#cbd5e1]">
                Exam Ready: <span className="text-[#7dd3fc] font-bold">{stageStats.examReadyCount}</span>
              </div>
              <div className="px-3 py-1.5 rounded-[10px] bg-[#e63946]/14 border border-[#e63946]/40 text-[#fecaca]">
                Graduated 「合格」: <span className="font-bold">{stageStats.graduatedCount}</span> /{' '}
                {stagePool.length}
              </div>
            </div>
          </div>

          {/* 0. DUAL-MODE SELECTOR: PRACTICE DRILL WORKBOOK vs BLIND KANKEN EXAM */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <button
              type="button"
              data-testid="fude-mode-practice-drill"
              onClick={() => updateConfig({ dojoMode: 'practice_drill' })}
              className={`rounded-[16px] p-4 text-left border transition-all cursor-pointer ${
                !isSetupExam
                  ? 'bg-[#38bdf8]/12 border-[#38bdf8]/60 shadow-[0_0_24px_-12px_rgba(56,189,248,0.5)]'
                  : 'bg-white/[0.025] hover:bg-white/[0.05] border-white/[0.09]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-white flex items-center gap-2">
                  <PenTool className="w-4 h-4 text-[#38bdf8]" />
                  <span>反復練習 · Kanji Drill Grind</span>
                </span>
                <span className="px-2 py-0.5 rounded-full bg-white/[0.07] text-[10px] font-mono text-[#cbd5e1]">
                  Practice · No Aura
                </span>
              </div>
              <p className="text-xs text-[#9aa5ba] mt-1.5 leading-relaxed">
                Repeat each kanji 1×, 3×, or 5× in a row with KanjiVG guides &amp; Play Order to burn
                strokes into muscle memory and unlock <strong className="text-[#7dd3fc]">Exam Readiness</strong>.
              </p>
            </button>

            <button
              type="button"
              data-testid="fude-mode-blind-exam"
              onClick={() => updateConfig({ dojoMode: 'blind_exam', endless: false })}
              className={`rounded-[16px] p-4 text-left border transition-all cursor-pointer ${
                isSetupExam
                  ? 'bg-[#e63946]/16 border-[#e63946]/70 shadow-[0_0_26px_-10px_rgba(230,57,70,0.55)]'
                  : 'bg-white/[0.025] hover:bg-white/[0.05] border-white/[0.09]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-[#fecaca] flex items-center gap-2">
                  <Award className="w-4 h-4 text-[#e63946]" />
                  <span>墨流検定 · Blind Kanken Exam</span>
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[#e63946]/25 border border-[#e63946]/50 text-[10px] font-mono text-[#fecaca]">
                  Awakens Sumi 墨流
                </span>
              </div>
              <p className="text-xs text-[#9aa5ba] mt-1.5 leading-relaxed">
                100% blind graduation test from <strong className="text-white">Meaning Only</strong> or{' '}
                <strong className="text-white">Hiragana Only</strong>. Zero guides, zero Play Order, 3 strikes (♥♥♥).
              </p>
            </button>
          </div>

          {/* 1. Queue Source Switcher: Smart Queue vs Custom Kanji Selection (Point 02) */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8f9bb3]">
                1. Kanji Selection Source
              </div>
              <div className="inline-flex rounded-[10px] border border-white/[0.10] bg-black/40 p-0.5">
                <button
                  type="button"
                  data-testid="fude-source-smart"
                  onClick={() => updateConfig({ selectionMode: 'smart' })}
                  className={`px-3 py-1 rounded-[8px] text-xs font-semibold transition-all cursor-pointer ${
                    config.selectionMode !== 'custom'
                      ? 'bg-white text-black'
                      : 'text-[#9aa5ba] hover:text-white'
                  }`}
                >
                  Smart Queue
                </button>
                <button
                  type="button"
                  data-testid="fude-source-custom"
                  onClick={() => updateConfig({ selectionMode: 'custom', endless: false })}
                  className={`px-3 py-1 rounded-[8px] text-xs font-semibold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                    config.selectionMode === 'custom'
                      ? 'bg-[#38bdf8] text-[#04141c]'
                      : 'text-[#9aa5ba] hover:text-white'
                  }`}
                >
                  <span>Custom Kanji</span>
                  {selectedCustomChars.length > 0 && (
                    <span className="px-1.5 py-0 rounded-full text-[10px] font-mono bg-black/25">
                      {selectedCustomChars.length}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {config.selectionMode === 'custom' ? (
              <div
                data-testid="fude-custom-picker"
                className="rounded-[15px] border border-[#38bdf8]/30 bg-[#070a12]/90 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-white">
                      Select exact kanji to practice or test
                    </div>
                    <p className="text-[11px] text-[#8f99ad]">
                      Grouped from real learning history. Recognition-only kanji stay labeled Known until graduated by blind handwriting.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="fude-custom-scope-stage"
                      onClick={() => setCustomScope('stage')}
                      className={`px-2.5 py-1 rounded-full text-[10.5px] font-mono border cursor-pointer ${
                        customScope === 'stage'
                          ? 'bg-[#38bdf8]/20 border-[#38bdf8]/55 text-white'
                          : 'bg-white/[0.03] border-white/[0.08] text-[#9aa5ba]'
                      }`}
                    >
                      {stageMeta.shortCode} ({stagePool.length})
                    </button>
                    <button
                      type="button"
                      data-testid="fude-custom-scope-all"
                      onClick={() => setCustomScope('all')}
                      className={`px-2.5 py-1 rounded-full text-[10.5px] font-mono border cursor-pointer ${
                        customScope === 'all'
                          ? 'bg-[#38bdf8]/20 border-[#38bdf8]/55 text-white'
                          : 'bg-white/[0.03] border-white/[0.08] text-[#9aa5ba]'
                      }`}
                    >
                      All Catalog ({ALL_KANJI.length})
                    </button>
                  </div>
                </div>

                {/* Search + Quick Actions */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-3.5 h-3.5 text-[#7c879c] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      data-testid="fude-custom-search"
                      value={customSearch}
                      onChange={(e) => setCustomSearch(e.target.value)}
                      placeholder="Search kanji, meaning, or reading (e.g. 水, water, みず)..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-[9px] bg-black/50 border border-white/[0.12] text-xs text-white placeholder-[#64748b] focus:outline-none focus:border-[#38bdf8]/60"
                    />
                  </div>
                  <button
                    type="button"
                    data-testid="fude-custom-pick-weak"
                    onClick={() => {
                      const weak = customCatalogEntries
                        .filter((e) => e.status === 'struggling' || e.status === 'relapsing')
                        .slice(0, 8)
                        .map((e) => e.kanji.char);
                      if (weak.length > 0) {
                        updateConfig({ selectionMode: 'custom', customKanjiChars: weak, endless: false });
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-[9px] border border-rose-400/35 bg-rose-500/12 text-[11px] font-mono text-rose-200 hover:bg-rose-500/20 cursor-pointer"
                  >
                    Pick Weak ({customBucketCounts.struggling + customBucketCounts.relapsing})
                  </button>
                  {selectedCustomChars.length > 0 && (
                    <button
                      type="button"
                      data-testid="fude-custom-clear"
                      onClick={() => updateConfig({ selectionMode: 'custom', customKanjiChars: [] })}
                      className="px-2.5 py-1.5 rounded-[9px] border border-white/[0.10] bg-white/[0.04] text-[11px] font-mono text-[#9aa5ba] hover:text-white cursor-pointer"
                    >
                      Clear ({selectedCustomChars.length})
                    </button>
                  )}
                </div>

                {/* Real Learning Status Filter Tabs */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="fude-status-filter-all"
                    onClick={() => setCustomStatusFilter('all')}
                    className={`px-2.5 py-1 rounded-full text-[10.5px] font-mono border cursor-pointer ${
                      customStatusFilter === 'all'
                        ? 'bg-white text-black border-white font-semibold'
                        : 'bg-white/[0.03] border-white/[0.09] text-[#9aa5ba]'
                    }`}
                  >
                    All ({customCatalogEntries.length})
                  </button>
                  {(
                    ['struggling', 'relapsing', 'improving', 'new', 'known', 'mastered'] as const
                  ).map((st) => (
                    <button
                      key={st}
                      type="button"
                      data-testid={`fude-status-filter-${st}`}
                      onClick={() => setCustomStatusFilter(st)}
                      className={`px-2.5 py-1 rounded-full text-[10.5px] font-mono border cursor-pointer transition-all ${
                        customStatusFilter === st
                          ? `${FUDE_STATUS_STYLE[st].pill} font-semibold`
                          : 'bg-white/[0.03] border-white/[0.08] text-[#9aa5ba] hover:text-white'
                      }`}
                    >
                      {FUDE_STATUS_STYLE[st].short} ({customBucketCounts[st]})
                    </button>
                  ))}
                </div>

                {/* Selected Queue Preview Tray */}
                {selectedCustomChars.length > 0 && (
                  <div
                    data-testid="fude-custom-selected-tray"
                    className="flex flex-wrap items-center gap-1.5 rounded-[10px] border border-[#38bdf8]/25 bg-[#38bdf8]/8 px-3 py-2"
                  >
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#7dd3fc] mr-1">
                      Selected Order ({selectedCustomChars.length}):
                    </span>
                    {selectedCustomChars.map((ch) => (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => toggleCustomKanji(ch)}
                        title={`Remove ${ch}`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[7px] bg-[#0d1726] border border-[#38bdf8]/45 text-xs font-[var(--font-jp)] text-white hover:border-rose-400/60 cursor-pointer"
                      >
                        <span>{ch}</span>
                        <X className="w-2.5 h-2.5 text-[#9aa5ba]" />
                      </button>
                    ))}
                  </div>
                )}

                {/* Selectable Kanji Cards Grid with full Pagination (zero 80-cap cutoff) */}
                {(() => {
                  const totalFiltered = filteredCustomEntries.length;
                  const totalPages = Math.max(1, Math.ceil(totalFiltered / CUSTOM_PAGE_SIZE));
                  const safePage = Math.min(customPickerPage, totalPages - 1);
                  const startIdx = customShowAll ? 0 : safePage * CUSTOM_PAGE_SIZE;
                  const endIdx = customShowAll
                    ? totalFiltered
                    : Math.min(totalFiltered, startIdx + CUSTOM_PAGE_SIZE);
                  const visibleEntries = filteredCustomEntries.slice(startIdx, endIdx);
                  return (
                    <div className="space-y-2">
                      <div className="max-h-72 overflow-y-auto pr-1 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                        {visibleEntries.map((entry) => {
                          const isPicked = selectedCustomSet.has(entry.kanji.char);
                          const style = FUDE_STATUS_STYLE[entry.status];
                          return (
                            <button
                              key={entry.kanji.char}
                              type="button"
                              data-testid={`fude-custom-card-${entry.kanji.char}`}
                              data-status={entry.status}
                              aria-pressed={isPicked}
                              onClick={() => toggleCustomKanji(entry.kanji.char)}
                              className={`rounded-[11px] p-2.5 text-left border transition-all cursor-pointer ${
                                isPicked
                                  ? 'bg-[#38bdf8]/18 border-[#38bdf8]/75 shadow-[0_0_16px_-8px_rgba(56,189,248,0.65)]'
                                  : `bg-white/[0.025] hover:bg-white/[0.05] ${style.border}`
                              }`}
                            >
                              <div className="flex items-start justify-between gap-1.5">
                                <span className="font-[var(--font-jp)] text-2xl font-bold text-white leading-none">
                                  {entry.kanji.char}
                                </span>
                                <span
                                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-mono border ${
                                    isPicked
                                      ? 'bg-[#38bdf8] text-[#04141c] border-[#38bdf8] font-bold'
                                      : style.pill
                                  }`}
                                >
                                  {isPicked && <Check className="w-2.5 h-2.5" />}
                                  {style.short}
                                </span>
                              </div>
                              <div className="mt-1.5 text-[11px] font-medium text-[#dce3f0] truncate">
                                {entry.kanji.meaning}
                              </div>
                              <div className="mt-0.5 text-[9.5px] font-mono text-[#8f99ad] truncate">
                                {entry.writingBadge} · {entry.kanji.strokes}st
                              </div>
                            </button>
                          );
                        })}
                        {totalFiltered === 0 && (
                          <div className="col-span-full py-6 text-center text-xs text-[#8f99ad]">
                            No kanji match that filter or search.
                          </div>
                        )}
                      </div>

                      {totalFiltered > CUSTOM_PAGE_SIZE && (
                        <div
                          data-testid="fude-custom-pagination"
                          className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] font-mono text-[#9aa5ba]"
                        >
                          <span>
                            Showing {startIdx + 1}–{endIdx} of {totalFiltered} kanji
                          </span>
                          <div className="flex items-center gap-1.5">
                            {!customShowAll && (
                              <>
                                <button
                                  type="button"
                                  data-testid="fude-custom-page-prev"
                                  disabled={safePage === 0}
                                  onClick={() => setCustomPickerPage((p) => Math.max(0, p - 1))}
                                  className="px-2.5 py-1 rounded-[7px] border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.09] text-white disabled:opacity-35 cursor-pointer"
                                >
                                  ← Prev
                                </button>
                                <span className="px-1.5 text-[#cbd5e1]">
                                  Page {safePage + 1}/{totalPages}
                                </span>
                                <button
                                  type="button"
                                  data-testid="fude-custom-page-next"
                                  disabled={safePage + 1 >= totalPages}
                                  onClick={() =>
                                    setCustomPickerPage((p) => Math.min(totalPages - 1, p + 1))
                                  }
                                  className="px-2.5 py-1 rounded-[7px] border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.09] text-white disabled:opacity-35 cursor-pointer"
                                >
                                  Next →
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              data-testid="fude-custom-show-all"
                              onClick={() => setCustomShowAll((v) => !v)}
                              className="px-2.5 py-1 rounded-[7px] border border-[#38bdf8]/40 bg-[#38bdf8]/12 hover:bg-[#38bdf8]/20 text-[#bae6fd] cursor-pointer"
                            >
                              {customShowAll ? 'Paginate (48/page)' : `Show All (${totalFiltered})`}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            ) : (
            <div className="space-y-2.5">
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8f9bb3]">
                Stage &amp; Sub-Chapter Pool ({stagePool.length} kanji)
              </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {STAGE_ORDER.map((st) => {
                const meta = STAGE_METADATA[st];
                const active = st === stage;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setStage(st);
                      setSelectedAct(0);
                    }}
                    className={`squircle-btn px-3 py-2 text-left border transition-all cursor-pointer ${
                      active
                        ? 'bg-[#e63946]/18 border-[#e63946]/65 text-white'
                        : 'bg-white/[0.025] hover:bg-white/[0.06] border-white/[0.08] text-[#9aa5ba]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span>{meta.shortCode}</span>
                      <span className="font-mono text-[10px] opacity-75">
                        {KANJI_BY_STAGE[st].length}
                      </span>
                    </div>
                    <div className="text-[10px] truncate opacity-80 mt-0.5">{meta.title}</div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-mono text-[#7c879c] mr-1">Act:</span>
              <button
                type="button"
                onClick={() => setSelectedAct(0)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-mono border cursor-pointer ${
                  selectedAct === 0
                    ? 'bg-white text-black border-white font-semibold'
                    : 'bg-white/[0.03] border-white/[0.09] text-[#9aa5ba] hover:text-white'
                }`}
              >
                All ({stageKanjiAll.length})
              </button>
              {Array.from({ length: actCount }, (_, i) => (i + 1) as 1 | 2 | 3 | 4).map((act) => {
                const actLen = stageKanjiAll.filter((k) => k.subChapter === act).length;
                return (
                  <button
                    key={act}
                    type="button"
                    onClick={() => setSelectedAct(act)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-mono border cursor-pointer ${
                      selectedAct === act
                        ? 'bg-[#e63946] text-white border-[#e63946] font-semibold'
                        : 'bg-white/[0.03] border-white/[0.09] text-[#9aa5ba] hover:text-white'
                    }`}
                  >
                    Act {act} ({actLen})
                  </button>
                );
              })}
            </div>
            </div>
            )}
          </div>

          {/* 2 & 3. MODE-SPECIFIC CONFIGURATION */}
          {!isSetupExam ? (
            <>
              {/* Practice Drill Strategy */}
              <div className="space-y-2.5">
                <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8f9bb3]">
                  2. Drill Queue Strategy
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {(
                    [
                      {
                        id: 'smart_writing_fsrs',
                        title: 'Smart Drill FSRS',
                        badge: 'Recommended',
                        desc: 'Targets failed exams, troublemakers, & known kanji not yet drilled.',
                      },
                      {
                        id: 'known_unwritten',
                        title: 'Known · Never Written',
                        badge: `${stageStats.knownUnwrittenCount} gaps`,
                        desc: 'Drills kanji you already read in Mode 1/2 so your hand catches up.',
                      },
                      {
                        id: 'stroke_trouble',
                        title: 'Stroke Troublemakers',
                        badge: `${stageStats.troubleCount} flagged`,
                        desc: 'Repeats kanji where stroke order or a blind exam tripped you up.',
                      },
                      {
                        id: 'new_kanji',
                        title: 'Fresh Kanji Drill',
                        badge: `${stageStats.unwrittenCount} new`,
                        desc: 'Introduces unwritten stage kanji ordered gently by stroke count.',
                      },
                    ] as Array<{
                      id: FudeDojoFocusMode;
                      title: string;
                      badge: string;
                      desc: string;
                    }>
                  ).map((opt) => {
                    const active = config.focusMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateConfig({ focusMode: opt.id })}
                        className={`squircle-btn p-3 text-left border transition-all cursor-pointer ${
                          active
                            ? 'bg-[#38bdf8]/15 border-[#38bdf8]/60 text-white'
                            : 'bg-white/[0.025] hover:bg-white/[0.05] border-white/[0.08] text-[#a8b2c6]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-white">{opt.title}</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.07] text-[#7dd3fc]">
                            {opt.badge}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#8e99ae] mt-1 leading-snug">{opt.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Reps per Kanji + Scaffolding + Session Length */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-4 space-y-2">
                  <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8f9bb3]">
                    3. Workbook Reps per Kanji
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {REP_PRESETS.map((rp) => {
                      const active = config.repsPerKanji === rp.value;
                      return (
                        <button
                          key={rp.value}
                          type="button"
                          data-testid={`fude-reps-${rp.value}`}
                          onClick={() => updateConfig({ repsPerKanji: rp.value })}
                          className={`squircle-btn px-2.5 py-2 text-left border cursor-pointer ${
                            active
                              ? 'bg-[#38bdf8]/18 border-[#38bdf8]/60 text-white'
                              : 'bg-white/[0.025] hover:bg-white/[0.05] border-white/[0.08] text-[#9aa5ba]'
                          }`}
                        >
                          <div className="text-xs font-bold text-white">{rp.label}</div>
                          <div className="text-[9.5px] opacity-75 mt-0.5">{rp.sub}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-4 space-y-2">
                  <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8f9bb3]">
                    4. Guide Fade Curve
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: 'progressive', label: 'Auto Fade 導→点' },
                        { id: 'guided', label: 'Guided 導' },
                        { id: 'ghost', label: 'Ghost 影' },
                        { id: 'start_dot', label: 'Start-Dot 点' },
                      ] as Array<{ id: FudeDrillScaffoldMode; label: string }>
                    ).map((sc) => {
                      const active = config.scaffoldMode === sc.id;
                      return (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => updateConfig({ scaffoldMode: sc.id })}
                          className={`squircle-btn px-2.5 py-1.5 text-[11px] font-mono border cursor-pointer ${
                            active
                              ? 'bg-[#38bdf8]/18 border-[#38bdf8]/60 text-white font-semibold'
                              : 'bg-white/[0.025] hover:bg-white/[0.05] border-white/[0.08] text-[#9aa5ba]'
                          }`}
                        >
                          {sc.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-4 space-y-2">
                  <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8f9bb3]">
                    5. Kanji Count / Endless
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {ROUND_PRESETS.map((n) => {
                      const active = !config.endless && config.roundCount === n;
                      return (
                        <button
                          key={n}
                          type="button"
                          onClick={() => updateConfig({ roundCount: n, endless: false })}
                          className={`squircle-btn px-2.5 py-1.5 text-xs font-mono border cursor-pointer ${
                            active
                              ? 'bg-white text-black border-white font-bold'
                              : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/[0.09] text-[#cbd5e1]'
                          }`}
                        >
                          {n}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      data-testid="fude-dojo-endless-toggle"
                      onClick={() => updateConfig({ endless: !config.endless })}
                      className={`squircle-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-mono border cursor-pointer ${
                        config.endless
                          ? 'bg-[#38bdf8] text-[#04141c] border-[#38bdf8] font-bold'
                          : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/[0.09] text-[#7dd3fc]'
                      }`}
                    >
                      <InfinityIcon className="w-3.5 h-3.5" />
                      Endless
                    </button>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Blind Kanken Exam Cue Type */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7 space-y-2">
                  <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8f9bb3]">
                    2. Blind Exam Prompt Cue (Kanji Strictly Hidden)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {(
                      [
                        {
                          id: 'meaning',
                          title: 'Meaning Only',
                          jp: '意味のみ',
                          desc: 'Shows only the English sense. Recall the kanji completely blind.',
                        },
                        {
                          id: 'hiragana',
                          title: 'Hiragana Only',
                          jp: 'かなのみ',
                          desc: 'Shows only readings, audio & masked compound. Zero English.',
                        },
                        {
                          id: 'mixed',
                          title: 'Kanken Mixed',
                          jp: '意味 / かな',
                          desc: 'Alternates Meaning & Hiragana to unlock Sumi T3 Dual Graduation.',
                        },
                      ] as Array<{
                        id: FudeExamPromptMode;
                        title: string;
                        jp: string;
                        desc: string;
                      }>
                    ).map((pr) => {
                      const active = config.examPromptMode === pr.id;
                      return (
                        <button
                          key={pr.id}
                          type="button"
                          data-testid={`fude-exam-prompt-${pr.id}`}
                          onClick={() => updateConfig({ examPromptMode: pr.id })}
                          className={`squircle-btn p-3 text-left border cursor-pointer ${
                            active
                              ? 'bg-[#e63946]/18 border-[#e63946]/65 text-white'
                              : 'bg-white/[0.025] hover:bg-white/[0.05] border-white/[0.08] text-[#a8b2c6]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-semibold text-white">{pr.title}</span>
                            <span className="font-[var(--font-jp)] text-[10px] text-[#fda4af]">
                              {pr.jp}
                            </span>
                          </div>
                          <p className="text-[10.5px] text-[#8e99ae] mt-1 leading-snug">{pr.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-5 space-y-2">
                  <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8f9bb3]">
                    3. Exam Length
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {ROUND_PRESETS.map((n) => {
                      const active = config.roundCount === n;
                      return (
                        <button
                          key={n}
                          type="button"
                          onClick={() => updateConfig({ roundCount: n })}
                          className={`squircle-btn px-3 py-2 text-xs font-mono border cursor-pointer ${
                            active
                              ? 'bg-[#e63946] text-white border-[#e63946] font-bold'
                              : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/[0.09] text-[#cbd5e1]'
                          }`}
                        >
                          {n} Kanji
                        </button>
                      );
                    })}
                  </div>
                  <div className="rounded-[10px] bg-[#1a0b0e] border border-[#e63946]/35 px-3 py-2 text-[11px] text-[#fecaca] font-mono">
                    ♥♥♥ {EXAM_STRIKE_LIMIT} strikes max · Zero guides · Pass to graduate &amp; awaken Sumi 墨流
                  </div>
                </div>
              </div>

              {/* Blind Exam Candidate Pool */}
              <div className="space-y-2">
                <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8f9bb3]">
                  4. Exam Candidate Queue
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {(
                    [
                      {
                        id: 'exam_ready',
                        title: 'Exam-Ready Drilled',
                        badge: `${stageStats.examReadyCount} ready`,
                        desc: 'Tests kanji you practiced in Drill Grind first so you can graduate them.',
                      },
                      {
                        id: 'ungraduated_stage',
                        title: 'All Ungraduated',
                        badge: `${stagePool.length - stageStats.graduatedCount} left`,
                        desc: 'Challenge any ungraduated kanji in this stage from simpler to harder.',
                      },
                      {
                        id: 'graduated_mastery',
                        title: 'Graduated T2→T5 Climb',
                        badge: `${stageStats.graduatedCount} grad`,
                        desc: 'Re-test graduated kanji across Meaning & Hiragana to evolve Sumi T5.',
                      },
                      {
                        id: 'failed_rematch',
                        title: 'Failed Exam Rematch',
                        badge: `${stageStats.failedExamCount} retry`,
                        desc: 'Rematch kanji where you previously ran out of brush strikes.',
                      },
                    ] as Array<{
                      id: FudeExamFocusMode;
                      title: string;
                      badge: string;
                      desc: string;
                    }>
                  ).map((opt) => {
                    const active = config.examFocusMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateConfig({ examFocusMode: opt.id })}
                        className={`squircle-btn p-3 text-left border transition-all cursor-pointer ${
                          active
                            ? 'bg-[#e63946]/18 border-[#e63946]/65 text-white'
                            : 'bg-white/[0.025] hover:bg-white/[0.05] border-white/[0.08] text-[#a8b2c6]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-white">{opt.title}</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.07] text-[#fecaca]">
                            {opt.badge}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#8e99ae] mt-1 leading-snug">{opt.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* Launch Bar */}
          <div className="pt-2 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#9aa5ba] font-mono">
              {config.selectionMode === 'custom'
                ? `Custom Selection (${selectedCustomChars.length} chosen) · ${
                    isSetupExam
                      ? `墨流検定 Blind Exam (${config.examPromptMode})`
                      : `反復練習 Drill (${config.repsPerKanji}× reps each)`
                  }`
                : `${stageMeta.shortCode} · ${stageMeta.title} · ${
                    isSetupExam
                      ? `墨流検定 Blind Exam (${config.roundCount} Kanji · ${config.examPromptMode})`
                      : `反復練習 Drill (${config.endless ? '∞ Endless' : `${config.roundCount} Kanji`} · ${config.repsPerKanji}× reps each)`
                  }`}
            </div>
            <button
              type="button"
              data-testid="fude-dojo-launch"
              disabled={config.selectionMode === 'custom' && selectedCustomChars.length === 0}
              onClick={() => handleLaunchDojo()}
              style={{
                background: isSetupExam
                  ? 'linear-gradient(135deg, #e63946 0%, #f43f5e 100%)'
                  : 'linear-gradient(135deg, #0284c7 0%, #38bdf8 100%)',
              }}
              className="rounded-[12px] px-6 py-3 text-sm font-[var(--font-display)] font-bold text-white hover:brightness-110 transition-all shadow-[0_10px_30px_-10px_rgba(230,57,70,0.55)] inline-flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-default"
            >
              {isSetupExam ? <Award className="w-4 h-4" /> : <PenTool className="w-4 h-4" />}
              <span>
                {config.selectionMode === 'custom'
                  ? selectedCustomChars.length === 0
                    ? 'Select at least 1 Kanji above'
                    : isSetupExam
                      ? `Begin Custom Blind Exam (${selectedCustomChars.length} Kanji) →`
                      : `Start Custom Drill (${selectedCustomChars.length} Kanji · ${config.repsPerKanji}× Reps) →`
                  : isSetupExam
                    ? `Begin Blind Exam (${config.roundCount} Kanji) →`
                    : config.endless
                      ? `Start Endless Drill (${config.repsPerKanji}× Reps) →`
                      : `Start ${config.roundCount}-Kanji Drill (${config.repsPerKanji}× Reps) →`}
              </span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // LIVE CALLIGRAPHY ARENA (PRACTICE DRILL WORKBOOK OR BLIND KANKEN EXAM)
  // =========================================================================
  if (!currentKanji) {
    return null;
  }

  const stageMeta = STAGE_METADATA[currentKanji.stage];
  const readings = getUnifiedReadings(currentKanji, 4);
  const sumiTier = currentAura2?.tiers.sumi ?? 0;
  const isGraduated = isKanjiWritingGraduated(currentProgress);
  const drillRepsLogged = currentProgress?.writingDrillReps ?? 0;
  const isExamReady = isKanjiWritingExamReady(currentProgress);

  const domDef = currentAura2?.dominantAuraId
    ? CONDENSED_ESSENCES[currentAura2.dominantAuraId]
    : CONDENSED_ESSENCES.sumi;
  const padAccentHex = sumiTier > 0 || isBlindExam ? CONDENSED_ESSENCES.sumi.primaryHex : domDef.primaryHex;
  const padSecondaryHex =
    sumiTier > 0 || isBlindExam ? CONDENSED_ESSENCES.sumi.secondaryHex : domDef.secondaryHex;

  // In Blind Exam, hide the glyph strictly until passed or failed!
  const hideGlyphForBlindExam = isBlindExam && !examResult;
  const heartsRemaining = Math.max(0, EXAM_STRIKE_LIMIT - examStrikes);

  return (
    <div
      data-testid="fude-dojo-arena"
      data-dojo-mode={activeDojoMode}
      className="max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-5 space-y-4"
    >
      {leaveDialog}
      {/* Compact Top Telemetry Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={requestBack}
            className="squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#cbd5e1] bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>
          {!startedFromSetup && (
            <button type="button" onClick={() => requestLeave(() => {
              setPhase('setup');
              setStartedFromSetup(true);
            }, 'Dojo Setup')} className="squircle-btn px-3 py-1.5 text-xs text-[#cbd5e1] bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 cursor-pointer">
              Dojo Setup
            </button>
          )}
          <button
            type="button"
            onClick={() => requestLeave(onExitToMenu, 'the Hub')}
            className="squircle-btn px-3 py-1.5 text-xs text-[#cbd5e1] bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 cursor-pointer"
          >
            Exit to Hub
          </button>
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-mono border ${
              isBlindExam
                ? 'bg-[#e63946]/18 border-[#e63946]/50 text-[#fecaca]'
                : 'bg-[#38bdf8]/15 border-[#38bdf8]/40 text-[#7dd3fc]'
            }`}
          >
            {isBlindExam
              ? `墨流検定 · BLIND EXAM · ${stageMeta.shortCode}`
              : `反復練習 · DRILL GRIND · ${stageMeta.shortCode}`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          {isBlindExam && (
            <span
              data-testid="fude-exam-hearts"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#240a10] border border-[#e63946]/45 text-[#fecaca]"
            >
              {Array.from({ length: EXAM_STRIKE_LIMIT }, (_, hi) => (
                <Heart
                  key={hi}
                  className={`w-3.5 h-3.5 ${
                    hi < heartsRemaining
                      ? 'text-[#f43f5e] fill-[#f43f5e]'
                      : 'text-white/20'
                  }`}
                />
              ))}
              <span className="ml-1">{heartsRemaining}/{EXAM_STRIKE_LIMIT}</span>
            </span>
          )}
          <span className="px-2.5 py-1 rounded-full bg-white/[0.05] border border-white/10 text-white">
            {!isBlindExam && config.endless
              ? `∞ Card #${index + 1}`
              : `Card ${index + 1} / ${queue.length}`}
          </span>
          {isBlindExam && (
            <span className="px-2.5 py-1 rounded-full bg-[#10b981]/15 border border-[#34d399]/35 text-[#6ee7b7]">
              Passed {examPassesInRun}
            </span>
          )}
          {combo >= 2 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#f97316]/15 border border-[#fb923c]/40 text-[#fed7aa]">
              <Flame className="w-3.5 h-3.5 text-[#fb923c]" />
              {combo} Clean
            </span>
          )}
          {(() => {
            const completedCount = results.filter((r) => !r.skipped).length;
            const skippedCount = results.length - completedCount;
            return (
              <span
                data-testid="fude-dojo-progress-pill"
                className="px-2.5 py-1 rounded-full bg-[#38bdf8]/12 border border-[#38bdf8]/30 text-[#7dd3fc]"
              >
                {completedCount} completed{skippedCount > 0 ? ` · ${skippedCount} skipped` : ''}
              </span>
            );
          })()}
          {(results.length > 0 || (!isBlindExam && config.endless)) && (
            <button
              type="button"
              data-testid="fude-dojo-finish-run"
              onClick={() => {
                if (results.length > 0) requestLeave(() => finishSession(results), 'the Session Report');
                else requestBack();
              }}
              className="squircle-btn px-3 py-1 text-xs font-medium bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-white cursor-pointer"
            >
              {results.length ? 'Finish & Report' : 'End run'}
            </button>
          )}
        </div>
      </div>

      {/* Main 2-Column Arena */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Kanji Card (or Strict Blind Exam Prompt Veil!) + Controls */}
        <div className="lg:col-span-5 space-y-3.5">
          <div className="squircle-panel p-4 sm:p-5 bg-[#07080e]/95 border border-white/[0.10] flex flex-col items-center gap-3.5">
            {/* Viterbi & Graduation / Sumi Status Pills */}
            {currentAura2 && (
              <div className="w-full flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-mono">
                <span
                  className="px-2 py-0.5 rounded-full border"
                  style={{
                    borderColor: `${COGNITIVE_STATES[currentAura2.viterbi.currentState].accentHex}55`,
                    backgroundColor: `${COGNITIVE_STATES[currentAura2.viterbi.currentState].accentHex}18`,
                    color: COGNITIVE_STATES[currentAura2.viterbi.currentState].accentHex,
                  }}
                >
                  {COGNITIVE_STATES[currentAura2.viterbi.currentState].code} ·{' '}
                  {COGNITIVE_STATES[currentAura2.viterbi.currentState].name}
                </span>
                <span
                  data-testid="fude-sumi-tier-badge"
                  className={`px-2 py-0.5 rounded-full border ${
                    isGraduated
                      ? 'border-[#e63946]/50 bg-[#e63946]/18 text-[#fecaca]'
                      : isExamReady
                        ? 'border-[#38bdf8]/45 bg-[#38bdf8]/15 text-[#7dd3fc]'
                        : 'border-white/15 bg-white/[0.04] text-[#9aa5ba]'
                  }`}
                >
                  {isGraduated
                    ? `墨 Sumi T${sumiTier} · Graduated`
                    : isExamReady
                      ? `Sumi T0 · Exam Ready (${drillRepsLogged} reps)`
                      : `Sumi T0 · Drill ${drillRepsLogged}/${DRILL_REPS_FOR_EXAM_READY}`}
                </span>
              </div>
            )}

            {/* STRICT BLIND EXAM PROMPT VEIL vs LIVE EVOLVING AURA 2.0 CARD */}
            {hideGlyphForBlindExam ? (
              <div
                data-testid="fude-blind-exam-veil"
                data-prompt-type={examPromptType}
                className="w-full max-w-[260px] min-h-[268px] rounded-[18px] bg-gradient-to-b from-[#17090e] to-[#08070c] border border-[#e63946]/50 shadow-[0_0_34px_-10px_rgba(230,57,70,0.5)] flex flex-col items-center justify-center p-5 text-center gap-2.5"
              >
                <span className="px-2.5 py-0.5 rounded-full bg-[#e63946]/20 border border-[#e63946]/45 text-[10px] font-mono uppercase tracking-[0.14em] text-[#fecaca]">
                  {examPromptType === 'hiragana'
                    ? 'かなのみ · HIRAGANA ONLY'
                    : '意味のみ · MEANING ONLY'}
                </span>
                <div className="text-5xl font-[var(--font-jp)] text-white/20 select-none">？</div>

                {examPromptType === 'meaning' ? (
                  <>
                    <div className="text-xl font-bold text-white leading-tight">
                      {currentKanji.meaning}
                    </div>
                    {currentKanji.allMeanings.length > 1 && (
                      <div className="text-[11px] text-[#9aa5ba]">
                        {currentKanji.allMeanings.slice(1, 4).join(' · ')}
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-center gap-2">
                      <div
                        className="text-xl font-[var(--font-jp)] font-bold text-[#7dd3fc]"
                        lang="ja"
                      >
                        {readings.slice(0, 3).join(' · ') || currentKanji.meaning}
                      </div>
                      {isJapaneseSpeechSupported() && (
                        <button
                          type="button"
                          data-testid="fude-kanji-listen-btn"
                          onClick={() =>
                            speakJapanese(resolveKanjiKunAudioText(currentKanji), {
                              voisonaPresetId: 'dictionary_crisp',
                              speechKind: 'isolated_vocab',
                            })
                          }
                          title={`Listen to kanji reading: ${resolveKanjiKunAudioText(currentKanji)}`}
                          className="p-1.5 rounded-full bg-[#38bdf8]/15 hover:bg-[#38bdf8]/25 border border-[#38bdf8]/40 text-[#7dd3fc] cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    {currentKanji.examples[0] && (
                      <div className="mt-1 px-3 py-1.5 rounded-[10px] bg-white/[0.04] border border-white/[0.08] text-xs font-[var(--font-jp)] text-[#cbd5e1]" lang="ja">
                        {maskTargetKanjiInWord(currentKanji.examples[0].word, currentKanji.char)}{' '}
                        <span className="text-[#9bb0d4]">
                          ({currentKanji.examples[0].reading})
                        </span>
                      </div>
                    )}
                  </>
                )}

                <div className="text-[11px] font-mono text-[#8d98ad] mt-1">
                  {currentKanji.strokes} strokes · Draw completely from memory
                </div>
              </div>
            ) : (
              currentAura2 && (
                <>
                  <AuraEvolutionCard
                    char={currentKanji.char}
                    meaning={currentKanji.meaning}
                    reading={readings[0] ?? ''}
                    tiers={currentAura2.tiers}
                    tuning={cardTuning}
                    upgradeBurstKey={auraBurstKey}
                    width={256}
                    height={320}
                  />

                  <div className="w-full text-center space-y-1">
                    <div className="flex items-center justify-center gap-2">
                      <h2 className="text-lg sm:text-xl font-bold text-white">
                        {currentKanji.meaning}
                      </h2>
                      {isJapaneseSpeechSupported() && (
                        <button
                          type="button"
                          data-testid="fude-kanji-listen-btn"
                          onClick={() =>
                            speakJapanese(resolveKanjiKunAudioText(currentKanji), {
                              voisonaPresetId: 'dictionary_crisp',
                              speechKind: 'isolated_vocab',
                            })
                          }
                          title={`Pronounce kanji reading: ${resolveKanjiKunAudioText(currentKanji)}`}
                          className="p-1.5 rounded-full bg-[#38bdf8]/12 hover:bg-[#38bdf8]/22 border border-[#38bdf8]/35 text-[#7dd3fc] cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    {readings.length > 0 && (
                      <div className="text-xs font-[var(--font-jp)] text-[#9bb0d4]" lang="ja">
                        {readings.join(' · ')}
                      </div>
                    )}
                  </div>
                </>
              )
            )}

            {/* Sumi Aura Awakening Toast (Strictly on Blind Exam Graduation!) */}
            {auraUpgradeToast && (
              <div
                data-testid="fude-aura-upgrade-toast"
                className="w-full rounded-[12px] px-3 py-2 border text-xs animate-pop"
                style={{
                  borderColor: `${auraUpgradeToast.accentHex}75`,
                  backgroundColor: `${auraUpgradeToast.accentHex}1e`,
                }}
              >
                <div className="flex items-center gap-1.5 font-semibold text-white">
                  <Sparkles className="w-3.5 h-3.5" style={{ color: auraUpgradeToast.accentHex }} />
                  <span>{auraUpgradeToast.headline}</span>
                </div>
                <div className="text-[10.5px] text-[#cbd5e1] mt-0.5">{auraUpgradeToast.detail}</div>
              </div>
            )}

            {/* PRIMARY ACTION CONTROLS RIGHT UNDER CARD */}
            {isBlindExam ? (
              examResult ? (
                <div className="w-full space-y-2 pt-1">
                  <div
                    data-testid={examResult.passed ? 'fude-exam-passed-banner' : 'fude-exam-failed-banner'}
                    className={`rounded-[12px] px-3 py-2.5 border flex items-center justify-between text-xs ${
                      examResult.passed
                        ? 'bg-[#052e16]/80 border-[#34d399]/50 text-[#6ee7b7]'
                        : 'bg-[#2a0a10]/85 border-[#fb7185]/50 text-[#fda4af]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 font-bold">
                      {examResult.passed ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 shrink-0" />
                      )}
                      {examResult.label}
                    </span>
                    <span className="font-mono font-bold text-white">
                      {examResult.avgAccuracy}% accuracy
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {!examResult.passed ? (
                      <button
                        type="button"
                        data-testid="fude-exam-send-to-drill"
                        onClick={handleSendFailedKanjiToDrill}
                        className="squircle-btn py-2.5 px-3 text-xs font-semibold bg-[#38bdf8]/15 hover:bg-[#38bdf8]/25 border border-[#38bdf8]/45 text-[#7dd3fc] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <PenTool className="w-3.5 h-3.5" />
                        Drill This Kanji
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setExamStrikes(0);
                          setExamResult(null);
                          setExamPromptType((t) => (t === 'meaning' ? 'hiragana' : 'meaning'));
                          setPadResetKey((k) => k + 1);
                        }}
                        className="squircle-btn py-2.5 px-3 text-xs font-semibold bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Test {examPromptType === 'meaning' ? 'Hiragana' : 'Meaning'}
                      </button>
                    )}

                    <button
                      type="button"
                      data-testid="fude-dojo-next-kanji"
                      onClick={() => handleNextCard()}
                      style={{
                        background: 'linear-gradient(135deg, #38bdf8 0%, #34d399 100%)',
                      }}
                      className="rounded-[12px] py-2.5 px-3 text-xs font-bold text-[#04141c] hover:brightness-110 transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>{index + 1 >= queue.length ? 'Finish Exam' : 'Next Exam Kanji'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="w-full space-y-2 pt-1 border-t border-white/[0.07]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#fda4af]">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      Blind Exam Active · No Peeking
                    </span>
                    <button
                      type="button"
                      data-testid="fude-forfeit-btn"
                      onClick={() => {
                        playSound('uiClick');
                        setConfirmSkipPending((v) => !v);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-mono text-[#8e99ae] hover:text-white shrink-0 cursor-pointer"
                    >
                      <SkipForward className="w-3 h-3" />
                      Forfeit
                    </button>
                  </div>
                  {confirmSkipPending && (
                    <div
                      role="dialog"
                      aria-label="Confirm forfeit blind exam card"
                      data-testid="fude-skip-confirm-panel"
                      className="rounded-[12px] bg-[#0d0e15] border border-[#fb7185]/45 p-3 space-y-2 animate-pop"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10.5px] font-mono uppercase tracking-[0.12em] text-white font-semibold">
                          Confirm Forfeit
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[9.5px] font-mono bg-[#f43f5e]/15 text-[#fda4af]">
                          0 XP · Resets Streak
                        </span>
                      </div>
                      <p className="text-[11px] text-[#cbd5e1] leading-snug">
                        Forfeit 「{currentKanji.char}」 and move to the next exam kanji?
                      </p>
                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/[0.07]">
                        <button
                          type="button"
                          data-testid="fude-skip-return-btn"
                          onClick={() => {
                            playSound('uiClick');
                            setConfirmSkipPending(false);
                          }}
                          className="squircle-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-white/[0.09] hover:bg-white/[0.16] border border-white/20 cursor-pointer"
                        >
                          <ArrowLeft className="w-3 h-3" />
                          Return
                        </button>
                        <button
                          type="button"
                          data-testid="fude-skip-confirm-btn"
                          onClick={handleSkipCard}
                          className="squircle-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[#ffe4e6] bg-[#e11d48]/25 hover:bg-[#e11d48]/40 border border-[#fb7185]/55 cursor-pointer"
                        >
                          <XCircle className="w-3 h-3" />
                          Confirm Forfeit
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )
            ) : lastRepOutcome ? (
              <div className="w-full space-y-2 pt-1">
                <div className="rounded-[12px] bg-[#081a24] border border-[#38bdf8]/40 px-3 py-2 flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#7dd3fc]">{lastRepOutcome.label}</span>
                  <span className="font-mono font-bold text-white">
                    {lastRepOutcome.acc}% accuracy
                  </span>
                </div>

                {!drillBlockFinished ? (
                  <button
                    type="button"
                    data-testid="fude-drill-next-rep"
                    onClick={handleNextRepSameKanji}
                    style={{
                      background: 'linear-gradient(135deg, #0284c7 0%, #38bdf8 100%)',
                    }}
                    className="rounded-[12px] w-full py-2.5 px-3 text-xs font-bold text-white hover:brightness-110 transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>
                      Write Again · Rep {repStamps.length + 1} / {config.repsPerKanji} →
                    </span>
                  </button>
                ) : (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        data-testid="fude-dojo-grind-again"
                        onClick={handleNextRepSameKanji}
                        className="squircle-btn py-2.5 px-3 text-xs font-semibold bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        +1 Extra Rep
                      </button>
                      <button
                        type="button"
                        data-testid="fude-dojo-next-kanji"
                        onClick={() => handleNextCard()}
                        style={{
                          background: 'linear-gradient(135deg, #38bdf8 0%, #34d399 100%)',
                        }}
                        className="rounded-[12px] py-2.5 px-3 text-xs font-bold text-[#04141c] hover:brightness-110 transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <span>
                          {!config.endless && index + 1 >= queue.length ? 'Finish Drill' : 'Next Kanji'}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      data-testid="fude-challenge-blind-now"
                      onClick={handleChallengeCurrentKanjiBlind}
                      style={{
                        background: 'linear-gradient(135deg, #e63946 0%, #f43f5e 100%)',
                      }}
                      className="rounded-[12px] w-full py-2.5 px-3 text-xs font-bold text-white hover:brightness-110 transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Award className="w-3.5 h-3.5" />
                      <span>Test 「{currentKanji.char}」 Blind Exam (Awaken Sumi 墨流) →</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="w-full space-y-2 pt-1 border-t border-white/[0.07]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono text-[#7c879c]">
                    {isGraduated
                      ? `Sumi Next: ${AURA2_CLASS_SPECS.sumi.tierMilestones[Math.min(4, sumiTier)]}`
                      : 'Drill mode · Awaken Sumi in Blind Exam'}
                  </span>
                  <button
                    type="button"
                    data-testid="fude-skip-btn"
                    onClick={() => {
                      playSound('uiClick');
                      setConfirmSkipPending((v) => !v);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-mono text-[#8e99ae] hover:text-white shrink-0 cursor-pointer"
                  >
                    <SkipForward className="w-3 h-3" />
                    Skip
                  </button>
                </div>
                {confirmSkipPending && (
                  <div
                    role="dialog"
                    aria-label="Confirm skip kanji"
                    data-testid="fude-skip-confirm-panel"
                    className="rounded-[12px] bg-[#0d0e15] border border-[#f59e0b]/45 p-3 space-y-2 animate-pop"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10.5px] font-mono uppercase tracking-[0.12em] text-white font-semibold">
                        Skip 「{currentKanji.char}」?
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[9.5px] font-mono bg-[#f59e0b]/15 text-[#fde68a]">
                        0 XP · Next Card
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/[0.07]">
                      <button
                        type="button"
                        data-testid="fude-skip-return-btn"
                        onClick={() => {
                          playSound('uiClick');
                          setConfirmSkipPending(false);
                        }}
                        className="squircle-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-white/[0.09] hover:bg-white/[0.16] border border-white/20 cursor-pointer"
                      >
                        <ArrowLeft className="w-3 h-3" />
                        Keep Practicing
                      </button>
                      <button
                        type="button"
                        data-testid="fude-skip-confirm-btn"
                        onClick={handleSkipCard}
                        className="squircle-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[#fef3c7] bg-[#d97706]/25 hover:bg-[#d97706]/40 border border-[#f59e0b]/55 cursor-pointer"
                      >
                        <SkipForward className="w-3 h-3" />
                        Confirm Skip
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Point 04: Saved Hints & Memory Anchors (Mode 1 + Gemini Nuance + Field Archive)
                STRICTLY gated by !hideGlyphForBlindExam so unresolved Blind Exams stay 100% unaided! */}
            {!hideGlyphForBlindExam && currentSavedHints.length > 0 && (
              <div
                data-testid="fude-saved-hints-panel"
                className="w-full rounded-[13px] border border-[#f5d076]/28 bg-[#12100b]/85 p-3 space-y-2 text-left"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.12em] text-[#fde68a]">
                    <Bookmark className="w-3 h-3 fill-current" />
                    Your Saved Memory Anchors ({currentSavedHints.length})
                  </span>
                  <button
                    type="button"
                    data-testid="fude-saved-hints-toggle"
                    onClick={() => setSavedHintsRevealed((v) => !v)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.09] text-[10px] font-mono text-[#cbd5e1] cursor-pointer"
                  >
                    {savedHintsRevealed ? <EyeOff className="w-2.5 h-2.5" /> : <Eye className="w-2.5 h-2.5" />}
                    <span>{savedHintsRevealed ? 'Hide to Recall' : 'Reveal Anchors'}</span>
                  </button>
                </div>

                {savedHintsRevealed ? (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
                    {currentSavedHints.map((card) => (
                      <div
                        key={card.id}
                        data-testid={`fude-saved-hint-${card.origin}`}
                        className="rounded-[10px] border border-white/[0.08] bg-white/[0.03] px-2.5 py-2 space-y-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-mono uppercase font-semibold border ${
                              card.origin === 'mode1_note'
                                ? 'bg-[#38bdf8]/15 border-[#38bdf8]/35 text-[#7dd3fc]'
                                : card.origin === 'gemini_nuance'
                                  ? 'bg-[#a855f7]/16 border-[#c084fc]/40 text-[#e9d5ff]'
                                  : 'bg-[#10b981]/16 border-[#34d399]/35 text-[#6ee7b7]'
                            }`}
                          >
                            {card.originLabel}
                          </span>
                          <span className="text-[10.5px] font-semibold text-white truncate max-w-[190px]">
                            {card.title}
                          </span>
                        </div>
                        {card.subtitle && (
                          <div
                            data-testid="fude-saved-hint-subtitle"
                            className="text-[10px] font-mono text-[#fde68a]/85"
                          >
                            {card.subtitle}
                          </div>
                        )}
                        {card.jpLead && (
                          <div
                            data-testid="fude-saved-hint-jplead"
                            className="text-[11.5px] font-[var(--font-jp)] font-medium text-[#bae6fd]"
                            lang="ja"
                          >
                            {card.jpLead}
                          </div>
                        )}
                        <p className="text-[11px] leading-relaxed text-[#dce3f0] break-words">
                          {card.body}
                        </p>
                        {card.examples && card.examples.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {card.examples.map((ex, eIdx) => (
                              <span
                                key={eIdx}
                                data-testid="fude-saved-hint-example"
                                className="px-1.5 py-0.5 rounded bg-black/40 border border-white/[0.08] text-[10px] font-[var(--font-jp)] text-[#cbd5e1]"
                                lang="ja"
                              >
                                {ex.japanese}
                                {ex.reading ? ` (${ex.reading})` : ''} — {ex.english}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-[#9aa5ba]">
                    Hidden for active memory recall. Tap Reveal Anchors whenever you want to check your saved notes.
                  </p>
                )}
              </div>
            )}

            {/* Betterment 2.0 #03: Left Study Panel mirrors EVERY actual right-panel pronunciation target */}
            {!hideGlyphForBlindExam && (() => {
              const studyTargets = buildFudePronunciationTargets(currentKanji);
              return (
                <div
                  data-testid="fude-left-study-targets"
                  className="w-full space-y-1.5 pt-1"
                >
                  <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.12em] text-[#8d98ad]">
                    <span>Pronunciation Targets ({studyTargets.length})</span>
                    <span className="text-[#64748b]">Tap to listen</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {studyTargets.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        data-testid={`fude-left-target-${t.id}`}
                        onClick={() => {
                          if (isJapaneseSpeechSupported()) {
                            speakJapanese(t.kind === 'word' ? t.kana : t.anchorReading, {
                              voisonaPresetId: 'dictionary_crisp',
                              speechKind: 'isolated_vocab',
                            });
                          }
                        }}
                        className="text-left rounded-[10px] bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.08] px-2.5 py-2 text-xs transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className={`text-[9px] font-mono uppercase px-1 py-0.2 rounded shrink-0 ${
                                t.kind === 'kun'
                                  ? 'bg-[#38bdf8]/16 text-[#7dd3fc]'
                                  : t.kind === 'on'
                                    ? 'bg-[#a855f7]/16 text-[#d8b4fe]'
                                    : 'bg-[#10b981]/16 text-[#6ee7b7]'
                              }`}
                            >
                              {t.kind}
                            </span>
                            <span
                              className="font-[var(--font-jp)] font-semibold text-white truncate"
                              lang="ja"
                            >
                              {t.writtenAnchor}
                            </span>
                          </div>
                          <span
                            className="inline-flex items-center gap-1 font-[var(--font-jp)] text-[10.5px] text-[#9bb0d4] shrink-0"
                            lang="ja"
                          >
                            <span>
                              {t.kind === 'on' && t.anchorReading !== t.kana
                                ? `${t.kana} · ${t.anchorReading}`
                                : t.kana}
                            </span>
                            {isJapaneseSpeechSupported() && (
                              <Volume2 className="w-3 h-3 text-[#7dd3fc]/80" />
                            )}
                          </span>
                        </div>
                        <div className="text-[10.5px] text-[#8d98ad] truncate mt-0.5">
                          {t.anchorEnglish}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>

        {/* RIGHT COLUMN: Workbook Rep Strip / Blind Exam Header + KanjiVG Pad + AI.RI */}
        <div className="lg:col-span-7 space-y-4">
          <div className="squircle-panel p-4 sm:p-5 bg-[#07080e]/95 border border-white/[0.10] flex flex-col items-center gap-4">
            {isBlindExam ? (
              <div className="w-full flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#fecaca]">
                  <Award className="w-3.5 h-3.5 text-[#e63946]" />
                  <span>
                    Blind Kanken Graduation Test ·{' '}
                    {examPromptType === 'hiragana' ? 'Hiragana Prompt' : 'Meaning Prompt'}
                  </span>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#e63946]/18 border border-[#e63946]/40 text-[10px] font-mono text-[#fda4af]">
                  Guides &amp; Play Order Locked
                </span>
              </div>
            ) : (
              <div className="w-full space-y-2.5">
                {/* Japanese Workbook Hanamaru Repetition Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#9aa5ba]">
                    <Layers className="w-3.5 h-3.5 text-[#38bdf8]" />
                    <span>
                      Workbook Drill ({Math.min(repStamps.length + 1, config.repsPerKanji)} /{' '}
                      {config.repsPerKanji} Reps)
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    {DRILL_LADDER_STEPS.map((st) => {
                      const active = activeStrictness === st.strictness;
                      return (
                        <button
                          key={st.strictness}
                          type="button"
                          data-testid={`fude-scaffold-${st.strictness}`}
                          onClick={() => {
                            setOverrideStrictness(st.strictness);
                            setLastRepOutcome(null);
                            setPadResetKey((k) => k + 1);
                          }}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-mono border transition-all cursor-pointer ${
                            active
                              ? 'bg-[#38bdf8]/22 border-[#38bdf8]/65 text-white font-semibold'
                              : 'bg-white/[0.03] border-white/[0.08] text-[#8d98ad] hover:text-white'
                          }`}
                        >
                          <span className="font-[var(--font-jp)] mr-1">{st.jp}</span>
                          {st.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Tactile Workbook Stamp Boxes (Japanese Kanji Doriru feel!) */}
                <div
                  data-testid="fude-workbook-rep-strip"
                  className="flex flex-wrap items-center gap-2"
                >
                  {Array.from(
                    { length: Math.max(config.repsPerKanji, repStamps.length) },
                    (_, rIdx) => {
                      const done = repStamps[rIdx];
                      const isCurrent = !lastRepOutcome && rIdx === repStamps.length;
                      return (
                        <div
                          key={rIdx}
                          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-[9px] border text-[11px] font-mono transition-all ${
                            done
                              ? 'bg-[#052e16]/75 border-[#34d399]/45 text-[#6ee7b7]'
                              : isCurrent
                                ? 'bg-[#38bdf8]/15 border-[#38bdf8]/55 text-white font-semibold'
                                : 'bg-white/[0.02] border-white/[0.08] text-[#64748b]'
                          }`}
                        >
                          <span>{done ? '💮' : `#${rIdx + 1}`}</span>
                          <span>{done ? `${done.acc}%` : isCurrent ? 'Writing' : 'Pending'}</span>
                        </div>
                      );
                    }
                  )}
                </div>
              </div>
            )}

            {/* Upgraded KanjiVG Stroke Pad (Strict examMode during Blind Exam; Calm ink during ungraduated drills!) */}
            <StrokePracticePad
              kanjiChar={currentKanji.char}
              targetStrokes={currentKanji.strokes}
              strictness={activeStrictness}
              examMode={isBlindExam}
              disabled={isBlindExam && Boolean(examResult)}
              showAuraHalo={isBlindExam || isGraduated}
              auraAccentHex={padAccentHex}
              auraSecondaryHex={padSecondaryHex}
              auraTier={currentAura2 ? getMaxTier(currentAura2.tiers) : 0}
              onStrokeEvaluated={handleStrokeEvaluated}
              onComplete={handlePadComplete}
              resetKey={padResetKey}
            />
          </div>

          {/* Dedicated Mode 4 Pronunciation Typing Practice Bar (Separate from Mode 1/2 Golden Forge; Drill Mode only!) */}
          {!isBlindExam && (
            <FudePronunciationBar
              kanji={currentKanji}
              currentRepNumber={repStamps.length + 1}
              totalReps={config.repsPerKanji}
              onPronunciationMatched={(res) => {
                if (res.xpAwarded > 0) {
                  setSessionXp((x) => x + res.xpAwarded);
                }
                if (res.target && res.isFirstForTarget) {
                  pushAiri(
                    {
                      mood: 'quiet_approve',
                      archetype: 'mashiro',
                      tag: `Voice Link · ${res.target.kana}`,
                      contextClass: 'steady_climb',
                      jpLead: '……音も繋げたね。',
                      enBody: `Linked 「${currentKanji.char}」 to ${res.target.kana} (${res.target.romaji}). Writing the strokes and typing the sound together locks both sides into memory.`,
                    },
                    { skipVoice: true }
                  );
                }
              }}
            />
          )}

          {/* Instant Offline AI.RI Calligraphy Coach / Examiner (0 Gemini Quota) */}
          <AiriCompanion
            outfit={activeOutfit}
            onSelectOutfit={(next) => {
              setLocalOutfit(next);
              onSelectAiriOutfit?.(next);
            }}
            speech={airiSpeech}
            reactionNonce={airiNonce}
            repeatSpeechJp={airiVoiceMeta?.text}
            repeatSpeechPresetId={airiVoiceMeta?.presetId}
            knowledgeBadge={
              isBlindExam
                ? `墨流検定 · ${examPromptType === 'hiragana' ? 'かな' : '意味'}`
                : `反復練習 · Drill ${drillRepsLogged}×`
            }
            hintsAllowed={false}
            onOpenSessionHistory={onOpenSessionHistory}
            sessionCount={sessionCount}
          />
        </div>
      </div>
    </div>
  );
}
