import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  BookOpen,
  Brain,
  Check,
  Compass,
  ExternalLink,
  Flame,
  Gauge,
  Languages,
  PenTool,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Timer,
  Volume2,
  Zap,
} from 'lucide-react';
import { ALL_KANJI, KANJI_BY_CHAR } from '../data/kanjiCatalog';
import { type AiriSpeechPacket } from '../engine/airiFormula';
import {
  AIRI_BLITZ_SPRINT_POOLS,
  AIRI_SPECIALIZED_POOLS,
  type AiriVoiceLine,
  getAiriVoiceLineLead,
  pickFreshAiriVoiceLine,
} from '../engine/airiLivingVoices';
import {
  getAiriMoodVoiceEmotion,
  sanitizeJpLeadForSpeech,
} from '../engine/airiVoiceDirector';
import {
  type Aura2KanjiEvaluation,
  type Aura2UpgradeEvent,
  detectAura2Upgrade,
  evaluateLiveKanjiAura2,
  loadAura2CardTuning,
} from '../engine/aura2Engine';
import { useColorMode } from '../engine/colorMode';
import {
  buildFieldArchiveCandidateFromRescue,
  RESCUE_GENRE_META,
  type RescueDictionaryWord,
} from '../engine/rescueDictionaryEngine';
import {
  prefetchRescueGeminiSentences,
  RESCUE_DIFFICULTY_LEVELS,
  RESCUE_SETTING_META,
  type RescueGenreMix,
  type RescueSentenceDifficulty,
  type RescueSentenceItem,
} from '../engine/rescueSentenceEngine';
import {
  playAuraUnlockSound,
  playBonusSound,
  playLoseStreakSound,
  playSound,
  playWinStreakSound,
} from '../engine/soundEngine';
import {
  buildConfusionPairRescueGrid,
  buildRescueDossier,
  buildSpecializedGridScaled,
  evaluateSpecializedPsychometricRound,
  getSpecializedDurationSec,
  getSpecializedMaxAttempts,
  getUnifiedFailureDiagnostic,
  loadSpecializedPrefs,
  prioritizeRescueQueue,
  saveSpecializedPrefs,
  type RescueKanjiDossier,
  type SpecializedClueMode,
  type SpecializedDifficulty,
  type SpecializedGridMode,
  type SpecializedGridSize,
  type SpecializedRoundEvaluation,
  type SpecializedSessionConfig,
} from '../engine/specializedSmartEngine';
import {
  type AiriMemoryProfile,
  type AiriOutfitId,
  type KanjiEntry,
  type KanjiProgress,
  type PlayerSaveData,
  type RescueClueType,
  type RescueGenre,
  type RoundResultItem,
  type SavedAiriNote,
} from '../types/kanji';
import { containsKanji, katakanaToHiragana } from '../utils/japanese';
import { fetchJpVoiceServerStatus, speakAiriVoice } from '../utils/japaneseSpeech';
import type { JpVoiceServerStatus } from '../engine/jpVoiceCatalog';
import { JapaneseSentenceView } from './JapaneseSentenceView';
import { RescueDictionaryDrawer } from './RescueDictionaryDrawer';
import { AiriCompanion } from './ui/AiriCompanion';
import { AiriPostCardAsk } from './ui/AiriPostCardAsk';
import { AuraEvolutionCard } from './ui/AuraEvolutionCard';
import { FlameInteractiveTile } from './ui/FlameButton';
import { FluxVolumeSlider } from './ui/FluxVolumeSlider';
import { InteractiveLexiconToken } from './ui/LexiconWordPopover';
import { PitchAccentBadge } from './ui/PitchAccentBadge';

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
  onFinishSession: (results: RoundResultItem[]) => void;
  onExitToMenu: () => void;
}

type ArenaPhase = 'setup' | 'brief' | 'sprint';

interface TapRipple {
  id: number;
  char: string;
  xPct: number;
  yPct: number;
  isSuccess: boolean;
}

const CLUE_LABELS: Record<RescueClueType, { label: string; jp: string; hint: string }> = {
  sentence_cloze: {
    label: 'Sentence Cloze',
    jp: '文脈穴埋め',
    hint: 'Pick the kanji that completes this fresh Japanese sentence.',
  },
  compound_slot: {
    label: 'Compound Slot',
    jp: '熟語完成',
    hint: 'Pick the kanji that completes this everyday compound.',
  },
  reading_to_kanji: {
    label: 'Reading -> Kanji',
    jp: '読み判別',
    hint: 'Match the spoken reading and sense among homophone traps.',
  },
  meaning_to_kanji: {
    label: 'Meaning -> Kanji',
    jp: '意味判別',
    hint: 'Match the exact kanji sense flagged from your recall history.',
  },
};

const SETTING_VIBE_OPTIONS: Array<{
  id: RescueGenreMix;
  label: string;
  jp: string;
  sub: string;
}> = [
  { id: 'all', label: 'All Real Life', jp: '全シーン', sub: 'Daily life, slang, city, work & stories' },
  { id: 'everyday_slang', label: 'Everyday & Slang', jp: '日常・リアル口語', sub: 'Real casual talk, slang, food & friends' },
  { id: 'daily_simple', label: 'Normal Daily Life', jp: 'ふつうの日常', sub: 'Grounded home, cafe, shopping & travel' },
  { id: 'netizen_casual', label: 'X & LINE', jp: 'ネット・LINE', sub: 'Timeline reactions & messaging' },
  { id: 'news_formal', label: 'Work & News', jp: '仕事・ニュース', sub: 'Polite replies, emails & headlines' },
  { id: 'fiction_notes', label: 'Stories & Notes', jp: '物語・メモ', sub: 'Anime, games, weather & essays' },
];

/**
 * Builds whole-word interactive segments directly from the verified sentence tokens
 * so compound readings like 今日(きょう) never split into 今(いま)+日(ひ), while
 * merging the blanked target word into one cohesive clickable/hoverable token.
 */
function buildUnifiedSentenceSegments(
  item: RescueSentenceItem,
  targetChar: string
): Array<{ surface: string; reading: string; isTargetWord: boolean; isPunct: boolean; hasKanji: boolean }> {
  const rawTokens = item.sentence.tokens;
  const fw = item.featuredWord;
  const segments: Array<{
    surface: string;
    reading: string;
    isTargetWord: boolean;
    isPunct: boolean;
    hasKanji: boolean;
  }> = [];

  // Reconstruct surface text per token and locate the span matching featuredWord
  const expanded = rawTokens.map((t) => ({
    surface: t.isBlank ? targetChar : t.text,
    reading: t.reading ? katakanaToHiragana(t.reading) : '',
    isBlank: Boolean(t.isBlank),
    isKanji: Boolean(t.isKanji || t.isBlank),
  }));

  // Find the smallest contiguous slice containing the blank token that equals featuredWord
  const blankIdx = expanded.findIndex((t) => t.isBlank);
  let fwStart = blankIdx;
  let fwEnd = blankIdx;
  if (blankIdx >= 0 && fw) {
    outer: for (let s = Math.max(0, blankIdx - 2); s <= blankIdx; s++) {
      let acc = '';
      for (let e = s; e <= Math.min(expanded.length - 1, blankIdx + 2); e++) {
        acc += expanded[e].surface;
        if (e >= blankIdx && acc === fw) {
          fwStart = s;
          fwEnd = e;
          break outer;
        }
      }
    }
  }

  for (let i = 0; i < expanded.length; i++) {
    if (blankIdx >= 0 && i === fwStart && fwEnd >= fwStart) {
      const mergedSurface = expanded
        .slice(fwStart, fwEnd + 1)
        .map((t) => t.surface)
        .join('');
      const mergedReading =
        mergedSurface === fw && item.featuredReading
          ? katakanaToHiragana(item.featuredReading)
          : expanded
              .slice(fwStart, fwEnd + 1)
              .map((t) => t.reading || katakanaToHiragana(t.surface))
              .join('');
      segments.push({
        surface: mergedSurface,
        reading: mergedReading,
        isTargetWord: true,
        isPunct: false,
        hasKanji: containsKanji(mergedSurface),
      });
      i = fwEnd;
      continue;
    }

    const tok = expanded[i];
    if (!tok.surface) continue;
    const isPunct = /^[、。？！「」・…\s]+$/.test(tok.surface);
    segments.push({
      surface: tok.surface,
      reading: isPunct ? '' : tok.reading || katakanaToHiragana(tok.surface),
      isTargetWord: !isPunct && tok.surface.includes(targetChar),
      isPunct,
      hasKanji: containsKanji(tok.surface),
    });
  }

  return segments;
}

export function SpecializedLessonArena({
  queue: rawQueue,
  save,
  progressMap,
  focusChars = [],
  dailyStreak = 0,
  airiMemory,
  savedAiriNotes = [],
  sessionCount = 0,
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
}: SpecializedLessonArenaProps) {
  const { resolvedTheme } = useColorMode();
  const isLight = resolvedTheme === 'light';
  const [config, setConfig] = useState<SpecializedSessionConfig>(() => loadSpecializedPrefs());
  const [phase, setPhase] = useState<ArenaPhase>('setup');
  const [activeQueue, setActiveQueue] = useState<KanjiEntry[]>([]);
  const [briefIdx, setBriefIdx] = useState(0);
  const [sprintIdx, setSprintIdx] = useState(0);
  const [showRomaji, setShowRomaji] = useState<boolean>(config.showRomaji);
  const [showBriefReading, setShowBriefReading] = useState<boolean>(true);
  const [dictionaryOpen, setDictionaryOpen] = useState(false);

  // Per-kanji sentence reroll & preferred word
  const [rerollOffsetByChar, setRerollOffsetByChar] = useState<Record<string, number>>({});
  const [preferredWordByChar, setPreferredWordByChar] = useState<Record<string, string>>({});
  const [geminiCacheTick, setGeminiCacheTick] = useState(0);
  const [archivedWords, setArchivedWords] = useState<Record<string, boolean>>({});
  const [viewedBriefChars, setViewedBriefChars] = useState<Record<string, string>>({});
  const [activeSpokenKey, setActiveSpokenKey] = useState<string | null>(null);
  const [voiceStatus, setVoiceStatus] = useState<JpVoiceServerStatus | null>(null);
  const [refreshingVoice, setRefreshingVoice] = useState(false);
  const spokenTimerRef = useRef<number | null>(null);

  const refreshVoiceStatus = useCallback(async (force = false) => {
    setRefreshingVoice(force);
    const st = await fetchJpVoiceServerStatus(force);
    if (st) setVoiceStatus(st);
    setRefreshingVoice(false);
  }, []);

  useEffect(() => {
    void refreshVoiceStatus(false);
  }, [refreshVoiceStatus]);

  // Sprint state
  const durationSec = getSpecializedDurationSec(config.difficulty);
  const maxAttempts = getSpecializedMaxAttempts(config.difficulty);
  const [remainingSec, setRemainingSec] = useState<number>(durationSec);
  const [wrongChars, setWrongChars] = useState<string[]>([]);
  const [lastWrongTile, setLastWrongTile] = useState<{
    kanji: KanjiEntry;
    trapReason?: string;
  } | null>(null);
  const [shakeChar, setShakeChar] = useState<string | null>(null);
  const [ripple, setRipple] = useState<TapRipple | null>(null);
  const [combo, setCombo] = useState(0);
  const [resolved, setResolved] = useState<{
    evaluation: SpecializedRoundEvaluation;
    sameSessionBrief: boolean;
  } | null>(null);
  const [results, setResults] = useState<RoundResultItem[]>([]);

  // AI.RI Companion state
  const [localOutfit, setLocalOutfit] = useState<AiriOutfitId>(
    airiMemory?.preferredOutfit ?? 'tactical_operator'
  );
  const activeOutfit = airiMemory?.preferredOutfit ?? localOutfit;
  const [airiSpeech, setAiriSpeech] = useState<AiriSpeechPacket | null>(null);
  const [airiNonce, setAiriNonce] = useState(0);
  const [airiVoiceMeta, setAiriVoiceMeta] = useState<{
    text: string;
    presetId?: string;
  } | null>(null);

  const flashSpokenKey = useCallback((key: string) => {
    setActiveSpokenKey(key);
    if (spokenTimerRef.current) window.clearTimeout(spokenTimerRef.current);
    spokenTimerRef.current = window.setTimeout(() => setActiveSpokenKey(null), 1500);
  }, []);

  useEffect(() => {
    return () => {
      if (spokenTimerRef.current) window.clearTimeout(spokenTimerRef.current);
    };
  }, []);

  // Guaranteed manual pronunciation: ALWAYS uses force: true so user clicks speak even if auto-voice is muted!
  const speakManualWord = useCallback(
    (word: string, reading: string, highlightKey?: string) => {
      if (highlightKey) flashSpokenKey(highlightKey);
      speakAiriVoice(word, {
        emotion: 'normal',
        voisonaPresetId: 'dictionary_crisp',
        speechKind: 'isolated_vocab',
        fallbackText: katakanaToHiragana(reading) || undefined,
        force: true,
      });
    },
    [flashSpokenKey]
  );

  const speakManualSentence = useCallback(
    (jp: string, fallbackKana: string, highlightKey?: string) => {
      if (highlightKey) flashSpokenKey(highlightKey);
      speakAiriVoice(jp, {
        emotion: 'normal',
        voisonaPresetId: 'dictionary_crisp',
        speechKind: 'sentence',
        fallbackText: fallbackKana || undefined,
        force: true,
      });
    },
    [flashSpokenKey]
  );

  const pushAiri = useCallback(
    (speech: AiriSpeechPacket, voiceLine?: AiriVoiceLine, speakAuto = true) => {
      setAiriSpeech(speech);
      setAiriNonce((n) => n + 1);
      const spokenText = voiceLine?.text ?? sanitizeJpLeadForSpeech(speech.jpLead);
      if (spokenText) {
        setAiriVoiceMeta({ text: spokenText, presetId: voiceLine?.voisonaPresetId });
        if (speakAuto) {
          speakAiriVoice(spokenText, {
            emotion: getAiriMoodVoiceEmotion(speech.mood),
            voisonaPresetId: voiceLine?.voisonaPresetId,
          });
        }
      }
    },
    []
  );

  // Refs for stable sprint & anti-flicker guards
  const auraTuning = useMemo(() => loadAura2CardTuning(), []);
  const prevAuraByCharRef = useRef<Map<string, Aura2KanjiEvaluation>>(new Map());
  const [evolutionEvent, setEvolutionEvent] = useState<Aura2UpgradeEvent | null>(null);
  const resultsRef = useRef<RoundResultItem[]>([]);
  const resolvedRef = useRef(false);
  const deadlineRef = useRef(0);
  const cardStartMsRef = useRef(0);
  const wrongCharsRef = useRef<string[]>([]);
  const rippleSeq = useRef(0);
  const prefetchedCharsRef = useRef<Set<string>>(new Set());
  const lastAutoCueKeyRef = useRef<string>('');

  // Evidence-ranked queue
  const fullFlaggedQueue = useMemo(
    () => prioritizeRescueQueue(rawQueue, save, focusChars),
    [rawQueue, save, focusChars]
  );

  const previewBatch = useMemo(
    () => fullFlaggedQueue.slice(0, Math.min(config.batchSize, fullFlaggedQueue.length)),
    [fullFlaggedQueue, config.batchSize]
  );

  // Build AI.RI Rescue Dossiers
  const dossiersByChar = useMemo(() => {
    void geminiCacheTick;
    const map = new Map<string, RescueKanjiDossier>();
    const sourceList = activeQueue.length > 0 ? activeQueue : previewBatch;
    sourceList.forEach((k, idx) => {
      map.set(
        k.char,
        buildRescueDossier({
          kanji: k,
          save,
          genreMix: config.genreMix,
          sentenceDifficulty: config.sentenceDifficulty,
          clueMode: config.clueMode,
          cardIndex: idx,
          rerollOffset: rerollOffsetByChar[k.char] ?? 0,
          preferredWord: preferredWordByChar[k.char],
        })
      );
    });
    return map;
  }, [
    activeQueue,
    previewBatch,
    save,
    config.genreMix,
    config.sentenceDifficulty,
    config.clueMode,
    rerollOffsetByChar,
    preferredWordByChar,
    geminiCacheTick,
  ]);

  const activeBriefKanji = activeQueue[briefIdx] ?? null;
  const activeSprintKanji = activeQueue[sprintIdx] ?? null;

  const activeBriefDossier = activeBriefKanji
    ? dossiersByChar.get(activeBriefKanji.char) ??
      buildRescueDossier({
        kanji: activeBriefKanji,
        save,
        genreMix: config.genreMix,
        sentenceDifficulty: config.sentenceDifficulty,
      })
    : null;

  // Freeze the active Sprint card dossier per (phase, sprintIdx, char) so saving rescueHistory
  // on card completion NEVER mutates the prompt/clue while the user reads the resolution bar!
  const lockedSprintDossier = useMemo(() => {
    if (phase !== 'sprint' || !activeSprintKanji) return null;
    return (
      dossiersByChar.get(activeSprintKanji.char) ??
      buildRescueDossier({
        kanji: activeSprintKanji,
        save,
        genreMix: config.genreMix,
        sentenceDifficulty: config.sentenceDifficulty,
        clueMode: config.clueMode,
        cardIndex: sprintIdx,
      })
    );
    // Intentionally locked to the active sprint card identity so post-solve save writes don't morph it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, sprintIdx, activeSprintKanji?.char]);

  const activeSprintDossier = lockedSprintDossier;

  // Track viewed brief sentence for honest anti-inflation telemetry
  useEffect(() => {
    if (phase !== 'brief' || !activeBriefKanji || !activeBriefDossier) return;
    setViewedBriefChars((prev) =>
      prev[activeBriefKanji.char] === activeBriefDossier.briefSentence.id
        ? prev
        : { ...prev, [activeBriefKanji.char]: activeBriefDossier.briefSentence.id }
    );
  }, [phase, activeBriefKanji, activeBriefDossier]);

  // Silent background Gemini prefetch keyed by char + complexity level
  useEffect(() => {
    const targets =
      phase === 'brief'
        ? activeQueue.slice(briefIdx, briefIdx + 3)
        : phase === 'setup'
          ? previewBatch.slice(0, 2)
          : [];
    if (targets.length === 0) return;

    const controller = new AbortController();
    for (const k of targets) {
      const fetchKey = `${k.char}:d${config.sentenceDifficulty}:${config.genreMix}`;
      if (prefetchedCharsRef.current.has(fetchKey)) continue;
      prefetchedCharsRef.current.add(fetchKey);
      const dossier = dossiersByChar.get(k.char);
      if (!dossier) continue;
      const avoid = dossier.sentencePool.slice(0, 4).map((s) => s.sentence.fullJapanese);
      const confused = Object.keys(save.rescueHistory?.[k.char]?.confusionCounts ?? {}).slice(0, 3);

      void prefetchRescueGeminiSentences({
        kanji: k,
        dictionaryWords: dossier.dictionaryWords,
        complexityLevel: config.sentenceDifficulty,
        settingMix: config.genreMix,
        missedReason: dossier.diagnostic.summaryLine,
        confusedWithChars: confused,
        avoidSentences: avoid,
        signal: controller.signal,
      }).then((fresh) => {
        if (fresh.length > 0 && !controller.signal.aborted) {
          setGeminiCacheTick((t) => t + 1);
        }
      });
    }
    return () => controller.abort();
  }, [
    phase,
    briefIdx,
    activeQueue,
    previewBatch,
    dossiersByChar,
    save.rescueHistory,
    config.sentenceDifficulty,
    config.genreMix,
  ]);

  // Live Aura 2.0 evolution banner detection
  useEffect(() => {
    const target =
      phase === 'brief' ? activeBriefKanji : phase === 'sprint' ? activeSprintKanji : null;
    if (!target) return;
    const prog = progressMap[target.char];
    const nextEval = evaluateLiveKanjiAura2(target.char, prog);
    const prevEval = prevAuraByCharRef.current.get(target.char);
    if (prevEval) {
      const upgrade = detectAura2Upgrade(prevEval, nextEval);
      if (upgrade) {
        setEvolutionEvent(upgrade);
        playAuraUnlockSound(upgrade.isRare);
      }
    }
    prevAuraByCharRef.current.set(target.char, nextEval);
  }, [phase, activeBriefKanji, activeSprintKanji, progressMap]);

  useEffect(() => {
    setEvolutionEvent(null);
  }, [phase, briefIdx, sprintIdx]);

  // AI.RI coaching cue: strictly gated by lastAutoCueKeyRef so rerolling sentences,
  // toggling difficulty, archiving words, or Gemini cache updates NEVER interrupt word audio
  // or flicker AI.RI!
  useEffect(() => {
    if (phase === 'setup') {
      lastAutoCueKeyRef.current = '';
      return;
    }

    if (phase === 'brief' && activeBriefKanji && activeBriefDossier) {
      const cueKey = `brief:${briefIdx}:${activeBriefKanji.char}`;
      if (lastAutoCueKeyRef.current === cueKey) return;
      lastAutoCueKeyRef.current = cueKey;

      const diag = activeBriefDossier.diagnostic;
      const sent = activeBriefDossier.briefSentence;
      const briefLine = pickFreshAiriVoiceLine('spec_anchor', AIRI_SPECIALIZED_POOLS.rescueLock);
      pushAiri(
        {
          mood: 'aura_focus',
          archetype: 'origami',
          tag: `AI.RI Brief · ${sent.settingJp}`,
          contextClass: 'steady_climb',
          jpLead: getAiriVoiceLineLead(briefLine),
          enBody: `${diag.summaryLine} Tap any word below to hear 「${sent.featuredWord}」 (${sent.featuredReading}) aloud, or adjust the complexity dial to match your pace.`,
          compoundChip: {
            word: sent.featuredWord,
            reading: sent.featuredReading,
          },
        },
        briefLine
      );
    } else if (phase === 'sprint' && activeSprintKanji && activeSprintDossier) {
      const cueKey = `sprint:${sprintIdx}:${activeSprintKanji.char}`;
      if (lastAutoCueKeyRef.current === cueKey) return;
      lastAutoCueKeyRef.current = cueKey;

      const isBlitz = config.difficulty === 'blitz';
      const clueInfo = CLUE_LABELS[activeSprintDossier.clueType];
      const sprintLine = isBlitz
        ? pickFreshAiriVoiceLine('blitz_open', AIRI_BLITZ_SPRINT_POOLS.start)
        : pickFreshAiriVoiceLine('spec_sprint', AIRI_SPECIALIZED_POOLS.sprintStart);

      if (activeSprintDossier.clueType === 'reading_to_kanji') {
        const readingTarget = activeSprintDossier.sprintSentence.targetReading;
        setAiriSpeech({
          mood: isBlitz ? 'crucible_stance' : 'tactical_alert',
          archetype: isBlitz ? 'origami' : 'kanade',
          tag: `${clueInfo.label} · ${durationSec}s`,
          contextClass: 'recurring_leech',
          jpLead: `読み「${readingTarget}」。漢字を選べ。`,
          enBody: `Match 「${readingTarget}」 (${activeSprintKanji.meaning}) on the board. ${maxAttempts} attempts, ${durationSec}s clock.`,
        });
        setAiriNonce((n) => n + 1);
        setAiriVoiceMeta({
          text: activeSprintDossier.sprintSentence.featuredWord,
          presetId: 'dictionary_crisp',
        });
        speakAiriVoice(activeSprintDossier.sprintSentence.featuredWord, {
          voisonaPresetId: 'dictionary_crisp',
          speechKind: 'isolated_vocab',
          fallbackText: activeSprintDossier.sprintSentence.featuredReading || readingTarget,
          force: true,
        });
      } else {
        pushAiri(
          {
            mood: isBlitz ? 'crucible_stance' : 'tactical_alert',
            archetype: isBlitz ? 'origami' : 'kanade',
            tag: `${isBlitz ? 'Blitz' : clueInfo.label} · ${durationSec}s`,
            contextClass: 'recurring_leech',
            jpLead: getAiriVoiceLineLead(sprintLine),
            enBody: `${clueInfo.hint} ${
              config.gridMode === 'confusion_traps'
                ? 'Lookalike traps are active on the grid.'
                : ''
            } ${maxAttempts} attempts max.`,
          },
          sprintLine
        );
      }
    }
  }, [
    phase,
    briefIdx,
    sprintIdx,
    activeBriefKanji,
    activeSprintKanji,
    activeBriefDossier,
    activeSprintDossier,
    config.difficulty,
    config.gridMode,
    durationSec,
    maxAttempts,
    pushAiri,
  ]);

  // Confusion-Pair Trap Grid or Balanced Grid per sprint card (keyed on phase + sprintIdx + char!)
  const sprintGridResult = useMemo(() => {
    if (phase !== 'sprint' || !activeSprintKanji || !activeSprintDossier) {
      return {
        tiles: [] as KanjiEntry[],
        trapChars: [] as string[],
        trapReasonByChar: {} as Record<string, string>,
      };
    }
    if (config.gridMode === 'confusion_traps') {
      return buildConfusionPairRescueGrid({
        target: activeSprintKanji,
        allKanji: ALL_KANJI,
        gridSize: config.gridSize,
        clueType: activeSprintDossier.clueType,
        save,
      });
    }
    return {
      tiles: buildSpecializedGridScaled(activeSprintKanji, ALL_KANJI, config.gridSize),
      trapChars: [] as string[],
      trapReasonByChar: {} as Record<string, string>,
    };
    // Intentionally keyed on phase + sprint card identity so post-solve save writes never shuffle tiles
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, activeSprintKanji?.char, sprintIdx, config.gridMode, config.gridSize]);

  const updateConfig = useCallback((patch: Partial<SpecializedSessionConfig>) => {
    setConfig((prev) => {
      const next: SpecializedSessionConfig = {
        ...prev,
        ...patch,
        showRomaji:
          (patch.difficulty ?? prev.difficulty) === 'blitz'
            ? false
            : patch.showRomaji ?? prev.showRomaji,
      };
      saveSpecializedPrefs(next);
      return next;
    });
  }, []);

  const handleLaunchRescue = () => {
    const batch = fullFlaggedQueue.slice(0, Math.min(config.batchSize, fullFlaggedQueue.length));
    if (batch.length === 0) return;
    playSound('stageSelect');
    lastAutoCueKeyRef.current = '';
    setActiveQueue(batch);
    setBriefIdx(0);
    setSprintIdx(0);
    setResults([]);
    resultsRef.current = [];
    setCombo(0);
    setViewedBriefChars({});
    setShowRomaji(config.difficulty === 'blitz' ? false : config.showRomaji);
    setPhase(config.includeBriefPhase ? 'brief' : 'sprint');
  };

  const handleArchiveWord = (
    kanji: KanjiEntry,
    word: RescueDictionaryWord,
    activeSentenceJp?: string,
    activeSentenceEn?: string,
    genre?: RescueGenre
  ) => {
    if (!onSaveWordToFieldArchive) return;
    playSound('correct');
    const cand = buildFieldArchiveCandidateFromRescue({
      kanji,
      word,
      activeSentenceJp,
      activeSentenceEn,
      genre,
    });
    onSaveWordToFieldArchive(cand);
    setArchivedWords((prev) => ({ ...prev, [word.word]: true }));
  };

  const timerPct = Math.max(0, Math.min(100, (remainingSec / Math.max(1, durationSec)) * 100));
  const timerColor = timerPct > 50 ? '#34d399' : timerPct > 25 ? '#fbbf24' : '#fb7185';
  const attemptsLeft = Math.max(0, maxAttempts - wrongChars.length);
  const totalPoints = results.reduce((sum, r) => sum + r.score, 0);
  const totalXp = results.reduce((sum, r) => sum + (r.xpEarned ?? 0), 0);

  const finalizeSprintCard = useCallback(
    (params: { remSec: number; wrongs: number; wrongList: string[]; timedOut: boolean }) => {
      if (resolvedRef.current || !activeSprintKanji || !activeSprintDossier) return;
      resolvedRef.current = true;

      const evaluation = evaluateSpecializedPsychometricRound({
        remainingSec: params.remSec,
        totalSec: durationSec,
        wrongTaps: params.wrongs,
        timedOut: params.timedOut,
        difficulty: config.difficulty,
        gridSize: config.gridSize,
        dailyStreak,
      });

      const viewedBriefId = viewedBriefChars[activeSprintKanji.char];
      const sameSessionBrief = Boolean(
        viewedBriefId &&
          activeSprintDossier.clueType === 'sentence_cloze' &&
          viewedBriefId === activeSprintDossier.sprintSentence.id
      );

      setResolved({ evaluation, sameSessionBrief });

      if (evaluation.lost) {
        setCombo(0);
        let priorLosses = 1;
        for (let i = resultsRef.current.length - 1; i >= 0; i--) {
          if (resultsRef.current[i].lost) priorLosses++;
          else break;
        }
        if (priorLosses >= 2) playLoseStreakSound(priorLosses);
        else playSound('roundLost');
      } else if (params.wrongs === 0) {
        let priorLosses = 0;
        for (let i = resultsRef.current.length - 1; i >= 0; i--) {
          if (resultsRef.current[i].lost) priorLosses++;
          else break;
        }
        const nextCombo = combo + 1;
        setCombo(nextCombo);
        playSound('perfect', { combo: nextCombo });
        const stackedBonusPts =
          evaluation.speedBonus +
          (config.difficulty === 'blitz' ? 35 : 0) +
          Math.max(0, nextCombo - 1) * 16;
        if (priorLosses >= 2) {
          window.setTimeout(() => playSound('streakComeback'), 170);
        } else if (nextCombo === 3 || nextCombo === 5 || nextCombo === 8 || nextCombo >= 12) {
          window.setTimeout(() => playWinStreakSound(nextCombo), 190);
        } else if (stackedBonusPts >= 12) {
          window.setTimeout(() => playBonusSound(stackedBonusPts, nextCombo), 165);
        }
        window.setTimeout(() => playSound('kanjiRescued'), 320);
      } else {
        setCombo(0);
        playSound('correct');
        window.setTimeout(() => playSound('kanjiRescued'), 260);
      }

      const elapsedMs = Math.max(400, Date.now() - cardStartMsRef.current);
      const sentenceIdsSeen = Array.from(
        new Set(
          [viewedBriefId, activeSprintDossier.sprintSentence.id].filter(
            (id): id is string => Boolean(id)
          )
        )
      );

      onRecordSprintOutcome({
        char: activeSprintKanji.char,
        score: evaluation.totalScore,
        wrongTaps: params.wrongs,
        isFastSolve: evaluation.isFastSolve,
        timedOut: params.timedOut,
        lost: evaluation.lost,
        xpEarned: evaluation.xpEarned,
        genre: activeSprintDossier.sprintSentence.genre,
        clueType: activeSprintDossier.clueType,
        meaningKey: activeSprintDossier.sprintSentence.meaningKey,
        featuredWord: activeSprintDossier.sprintSentence.featuredWord,
        sentenceIdsSeen,
        confusedChars: params.wrongList,
        sameSessionBrief,
        elapsedMs,
        gridSize: config.gridSize,
      });

      const isBlitz = config.difficulty === 'blitz';
      const endLine = evaluation.lost
        ? isBlitz
          ? pickFreshAiriVoiceLine('blitz_fail', AIRI_BLITZ_SPRINT_POOLS.fail)
          : pickFreshAiriVoiceLine('spec_kept', AIRI_SPECIALIZED_POOLS.keptInRescue)
        : params.wrongs === 0
          ? isBlitz
            ? pickFreshAiriVoiceLine('blitz_clean', AIRI_BLITZ_SPRINT_POOLS.clean)
            : pickFreshAiriVoiceLine('spec_clean', AIRI_SPECIALIZED_POOLS.repairedClean)
          : isBlitz
            ? pickFreshAiriVoiceLine('blitz_soft', AIRI_BLITZ_SPRINT_POOLS.soft)
            : pickFreshAiriVoiceLine('spec_soft', AIRI_SPECIALIZED_POOLS.repairedSoft);

      const sent = activeSprintDossier.sprintSentence;
      pushAiri(
        {
          mood: evaluation.lost
            ? 'solemn_vow'
            : evaluation.isFastSolve && params.wrongs === 0
              ? 'quiet_approve'
              : 'gentle_care',
          archetype: evaluation.lost ? 'rei' : params.wrongs === 0 ? 'origami' : 'kanade',
          tag: evaluation.lost
            ? 'Kept in Rescue'
            : sameSessionBrief
              ? 'Brief Recall'
              : `Rescued · ${sent.settingJp}`,
          contextClass: evaluation.lost ? 'recurring_leech' : 'steady_climb',
          jpLead: getAiriVoiceLineLead(endLine),
          enBody: evaluation.lost
            ? `${params.timedOut ? 'Clock expired' : 'Attempts exhausted'} on 「${activeSprintKanji.char}」 (${activeSprintKanji.meaning}). Anchor 「${sent.featuredWord}」 (${sent.featuredReading}) or practice strokes in Fude Dojo.`
            : `Locked 「${activeSprintKanji.char}」 (${activeSprintKanji.meaning}) inside 「${sent.featuredWord}」 (${sent.settingLabel}).${
                sameSessionBrief
                  ? ' Logged as brief-assisted practice.'
                  : ' Logged as independent recovery.'
              }`,
          reactionOutcome: evaluation.lost ? 'wrong' : 'correct',
          compoundChip: {
            word: sent.featuredWord,
            reading: sent.featuredReading,
          },
        },
        endLine
      );

      const nextResultItem: RoundResultItem = {
        kanji: activeSprintKanji,
        score: evaluation.totalScore,
        maxScore: evaluation.maxScore,
        ratingLabel: evaluation.label,
        wrongAttempts: params.wrongs,
        hintsUsed: 0,
        skipped: evaluation.lost,
        lost: evaluation.lost,
        speedBonus: evaluation.speedBonus,
        xpEarned: evaluation.xpEarned,
        detailNote: evaluation.lost
          ? `${sent.settingLabel} · Needs another pass`
          : `${sent.featuredWord} (${sent.settingJp}) · ${evaluation.label}`,
      };
      resultsRef.current = [...resultsRef.current, nextResultItem];
      setResults(resultsRef.current);
    },
    [
      activeSprintKanji,
      activeSprintDossier,
      durationSec,
      config.difficulty,
      config.gridSize,
      dailyStreak,
      combo,
      viewedBriefChars,
      onRecordSprintOutcome,
      pushAiri,
    ]
  );

  // Stable ref so the countdown timer effect NEVER re-fires mid-card when save/combo changes!
  const finalizeSprintCardRef = useRef(finalizeSprintCard);
  finalizeSprintCardRef.current = finalizeSprintCard;

  // Countdown timer per sprint card (strictly keyed on card identity!)
  useEffect(() => {
    if (phase !== 'sprint' || !activeSprintKanji) return;
    resolvedRef.current = false;
    wrongCharsRef.current = [];
    setWrongChars([]);
    setLastWrongTile(null);
    setShakeChar(null);
    setResolved(null);
    setRemainingSec(durationSec);
    cardStartMsRef.current = Date.now();
    deadlineRef.current = Date.now() + durationSec * 1000;

    const timerId = window.setInterval(() => {
      if (resolvedRef.current) return;
      const left = Math.max(0, (deadlineRef.current - Date.now()) / 1000);
      setRemainingSec(left);
      if (left <= 0) {
        window.clearInterval(timerId);
        finalizeSprintCardRef.current({
          remSec: 0,
          wrongs: wrongCharsRef.current.length,
          wrongList: wrongCharsRef.current,
          timedOut: true,
        });
      }
    }, 50);

    return () => window.clearInterval(timerId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, sprintIdx, activeSprintKanji?.char, durationSec]);

  const handleTapTile = (kanji: KanjiEntry, e: React.MouseEvent<HTMLButtonElement>) => {
    if (resolved || wrongChars.includes(kanji.char) || !activeSprintKanji || !activeSprintDossier) {
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.max(10, Math.min(90, ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100));
    const yPct = Math.max(10, Math.min(90, ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100));
    const isCorrect = kanji.char === activeSprintKanji.char;

    rippleSeq.current += 1;
    setRipple({
      id: rippleSeq.current,
      char: kanji.char,
      xPct,
      yPct,
      isSuccess: isCorrect,
    });

    if (isCorrect) {
      const left = Math.max(0, (deadlineRef.current - Date.now()) / 1000);
      setRemainingSec(left);
      finalizeSprintCard({
        remSec: left,
        wrongs: wrongCharsRef.current.length,
        wrongList: wrongCharsRef.current,
        timedOut: false,
      });
    } else {
      const nextWrong = [...wrongCharsRef.current, kanji.char];
      wrongCharsRef.current = nextWrong;
      setWrongChars(nextWrong);
      setLastWrongTile({
        kanji,
        trapReason: sprintGridResult.trapReasonByChar[kanji.char],
      });
      setShakeChar(kanji.char);
      window.setTimeout(() => setShakeChar(null), 300);

      if (nextWrong.length >= maxAttempts) {
        const left = Math.max(0, (deadlineRef.current - Date.now()) / 1000);
        finalizeSprintCard({
          remSec: left,
          wrongs: nextWrong.length,
          wrongList: nextWrong,
          timedOut: false,
        });
        return;
      }

      playSound('wrong');
      const wrongLine =
        config.difficulty === 'blitz'
          ? pickFreshAiriVoiceLine('blitz_wrong', AIRI_BLITZ_SPRINT_POOLS.wrong)
          : pickFreshAiriVoiceLine('spec_wrong_tile', AIRI_SPECIALIZED_POOLS.wrongTile);
      const trapLabel = sprintGridResult.trapReasonByChar[kanji.char];
      const activeCueReading =
        activeSprintDossier.clueType === 'compound_slot' && activeSprintDossier.compoundPrompt
          ? activeSprintDossier.compoundPrompt.reading
          : activeSprintDossier.sprintSentence.featuredReading;
      pushAiri(
        {
          mood: 'tactical_alert',
          archetype: 'origami',
          tag: trapLabel ? `Trap: ${trapLabel}` : 'Wrong Kanji Tile',
          contextClass: 'fast_slip_repeat',
          jpLead: getAiriVoiceLineLead(wrongLine),
          enBody: `「${kanji.char}」 means "${kanji.meaning}", not "${activeSprintKanji.meaning}". ${
            trapLabel ? `${trapLabel}. ` : ''
          }Anchor reading 「${activeCueReading}」.`,
          reactionOutcome: 'wrong',
        },
        wrongLine
      );
    }
  };

  const handleNextSprintCard = useCallback(() => {
    playSound('uiClick');
    if (sprintIdx + 1 >= activeQueue.length) {
      onFinishSession(resultsRef.current);
    } else {
      setSprintIdx((prev) => prev + 1);
    }
  }, [sprintIdx, activeQueue.length, onFinishSession]);

  // Keyboard support (ignores inputs, QuickNote, and open Dictionary drawer)
  useEffect(() => {
    if (phase === 'setup' || dictionaryOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const targetEl = e.target as HTMLElement | null;
      if (
        targetEl &&
        (targetEl.tagName === 'INPUT' ||
          targetEl.tagName === 'TEXTAREA' ||
          targetEl.isContentEditable)
      ) {
        return;
      }
      if (e.key !== 'Enter' && e.key !== ' ') return;
      if (phase === 'brief') {
        e.preventDefault();
        playSound('uiClick');
        if (briefIdx + 1 < activeQueue.length) {
          setBriefIdx((prev) => prev + 1);
        } else {
          playSound('stageSelect');
          setPhase('sprint');
        }
      } else if (resolved) {
        e.preventDefault();
        handleNextSprintCard();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, dictionaryOpen, briefIdx, activeQueue.length, resolved, handleNextSprintCard]);

  if (fullFlaggedQueue.length === 0) return null;

  const activeDiffMeta = RESCUE_DIFFICULTY_LEVELS[config.sentenceDifficulty];

  // =========================================================================
  // PHASE 0: CLEAN 2-COLUMN RESCUE SETUP WITH LIVE SENTENCE DIFFICULTY DIAL
  // =========================================================================
  if (phase === 'setup') {
    const sampleKanji = previewBatch[0];
    const sampleDossier = sampleKanji ? dossiersByChar.get(sampleKanji.char) : undefined;
    const sampleSentence = sampleDossier?.briefSentence;
    const sampleSettingMeta = sampleSentence
      ? RESCUE_SETTING_META[sampleSentence.settingId]
      : RESCUE_SETTING_META.everyday_chat;

    const diffOptions: Array<{
      id: SpecializedDifficulty;
      label: string;
      sub: string;
      accent: string;
    }> = [
      { id: 'guided', label: 'Guided', sub: '16s · 3x', accent: '#34d399' },
      { id: 'adaptive', label: 'Adaptive', sub: '12s · 3x', accent: '#38bdf8' },
      { id: 'blitz', label: 'Blitz', sub: '9s · 2x', accent: '#fb7185' },
    ];

    const clueOptions: Array<{ id: SpecializedClueMode; label: string }> = [
      { id: 'mixed', label: 'Mixed Rotation' },
      { id: 'sentence_cloze', label: 'Sentence Cloze' },
      { id: 'compound_slot', label: 'Compound Slot' },
      { id: 'reading_to_kanji', label: 'Reading -> Kanji' },
      { id: 'meaning_to_kanji', label: 'Meaning -> Kanji' },
    ];

    return (
      <div
        data-testid="specialized-setup-screen"
        className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-24 animate-fade-up space-y-5"
      >
        {/* Top Nav */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              playSound('modalClose');
              onExitToMenu();
            }}
            className="squircle-btn inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm text-[#c5cedf] hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.09] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Main Menu
          </button>

          <div className="flex items-center gap-2 flex-wrap">
            {voiceStatus?.voisonaConfigured && (
              <button
                type="button"
                data-testid="rescue-voisona-status"
                onClick={() => void refreshVoiceStatus(true)}
                title={
                  voiceStatus.voisonaAvailable
                    ? `VoiSona Talk (${voiceStatus.voisonaDisplayName ?? '雨衣 (Ui)'}) is LIVE · ${voiceStatus.voisonaCacheCount} cached WAVs`
                    : `VoiSona Talk Editor is closed · ${voiceStatus.voisonaCacheCount} cached WAVs play via Ui; open VoiSona Talk Editor + click to reconnect for new words`
                }
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-[9px] text-[11px] font-mono border cursor-pointer transition-colors ${
                  voiceStatus.voisonaAvailable
                    ? 'bg-[#c084fc]/15 border-[#c084fc]/45 text-[#f3e8ff]'
                    : 'bg-[#f59e0b]/12 border-[#f59e0b]/40 text-[#fde68a]'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    voiceStatus.voisonaAvailable ? 'bg-[#c084fc]' : 'bg-[#fbbf24]'
                  }`}
                />
                <span>
                  {refreshingVoice
                    ? 'Checking...'
                    : voiceStatus.voisonaAvailable
                      ? 'Ui Live'
                      : `Ui Cache (${voiceStatus.voisonaCacheCount}) · Reconnect`}
                </span>
              </button>
            )}

            <button
              type="button"
              data-testid="open-rescue-dictionary-btn"
              onClick={() => {
                playSound('uiClick');
                setDictionaryOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[9px] text-xs font-mono text-[#7dd3fc] bg-[#38bdf8]/12 hover:bg-[#38bdf8]/22 border border-[#38bdf8]/35 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Rescue Dictionary ({fullFlaggedQueue.length})
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT 8 COLS: Configuration Console */}
          <div className="lg:col-span-8 rounded-[14px] bg-[#07080c] border border-white/[0.09] p-5 sm:p-6 space-y-5 shadow-2xl">
            <div className="pb-4 border-b border-white/[0.08]">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.16em] text-[#38bdf8]">
                <Brain className="w-3.5 h-3.5" />
                Rescue Mode 2.0 · AI.RI Live Japanese Crucible
              </div>
              <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl font-bold text-white mt-1">
                Repair Flagged Kanji at Your Exact Level
              </h1>
              <p className="text-xs sm:text-sm text-[#94a3b8] mt-1">
                Dial sentence complexity from effortless 1-line everyday Japanese up to kanji-dense native sentences, across real daily life and genuine Japanese slang.
              </p>
            </div>

            {/* 1. Sentence Complexity Dial (1-5 FluxVolumeSlider) */}
            <div
              data-testid="rescue-complexity-dial-card"
              className="rounded-[12px] bg-[#0b0d14] border border-white/[0.09] p-4 space-y-3"
            >
              <FluxVolumeSlider
                label="1. Sentence Complexity Dial"
                sublabel={`${activeDiffMeta.jpTag} · ${activeDiffMeta.label}`}
                value={config.sentenceDifficulty}
                min={1}
                max={5}
                step={1}
                showScale={false}
                size="sm"
                fluxFrom={activeDiffMeta.accentHex}
                fluxTo="#38bdf8"
                data-testid="rescue-complexity-slider"
                formatValue={(v) => `Lv.${Math.round(v)}`}
                onChange={(v) => {
                  const clamped = Math.max(1, Math.min(5, Math.round(v))) as RescueSentenceDifficulty;
                  updateConfig({ sentenceDifficulty: clamped });
                }}
              />
              <div className="grid grid-cols-5 gap-1.5">
                {([1, 2, 3, 4, 5] as RescueSentenceDifficulty[]).map((lvl) => {
                  const meta = RESCUE_DIFFICULTY_LEVELS[lvl];
                  const active = config.sentenceDifficulty === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      data-testid={`rescue-complexity-lvl-${lvl}`}
                      onClick={() => {
                        playSound('uiClick');
                        updateConfig({ sentenceDifficulty: lvl });
                      }}
                      className={`px-2 py-1.5 rounded-[7px] border text-center cursor-pointer transition-colors ${
                        active
                          ? 'bg-white/[0.1] text-white font-semibold'
                          : 'bg-black/40 hover:bg-white/[0.06] border-white/[0.08] text-[#94a3b8]'
                      }`}
                      style={active ? { borderColor: meta.accentHex } : undefined}
                    >
                      <div className="text-[11px] font-mono" style={active ? { color: meta.accentHex } : undefined}>
                        Lv.{lvl}
                      </div>
                      <div className="text-[10px] truncate opacity-85">{meta.jpTag}</div>
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-[#94a3b8] leading-snug">
                {activeDiffMeta.description}
              </p>
            </div>

            {/* 2. Real-World Setting & Slang Vibe Mix */}
            <div className="space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
                2. Real-Life Settings &amp; Slang Mix
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {SETTING_VIBE_OPTIONS.map((opt) => {
                  const active = config.genreMix === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        playSound('uiClick');
                        updateConfig({ genreMix: opt.id });
                      }}
                      className={`px-3 py-2 rounded-[8px] border text-left cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#38bdf8]/15 border-[#38bdf8]/55 text-white'
                          : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/[0.08] text-[#94a3b8]'
                      }`}
                    >
                      <div className="text-xs font-semibold truncate">{opt.label}</div>
                      <div className="text-[10px] font-mono text-[#7dd3fc]/85 truncate">{opt.jp}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Batch Size, Speed Mode & Trap Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
                  3. Batch Size
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {([5, 8, 10] as const).map((sz) => {
                    const active = config.batchSize === sz;
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => {
                          playSound('uiClick');
                          updateConfig({ batchSize: sz });
                        }}
                        className={`py-2 rounded-[7px] border text-xs font-mono font-semibold cursor-pointer ${
                          active
                            ? 'bg-white text-black border-white'
                            : 'bg-white/[0.03] hover:bg-white/[0.08] border-white/[0.09] text-[#cbd5e1]'
                        }`}
                      >
                        {Math.min(sz, fullFlaggedQueue.length)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
                  4. Sprint Pace
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {diffOptions.map((d) => {
                    const active = config.difficulty === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          playSound('uiClick');
                          updateConfig({ difficulty: d.id });
                        }}
                        className={`py-1.5 px-1.5 rounded-[7px] border text-center cursor-pointer ${
                          active
                            ? 'bg-white/[0.09] text-white font-semibold'
                            : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/[0.08] text-[#94a3b8]'
                        }`}
                        style={active ? { borderColor: d.accent } : undefined}
                      >
                        <div className="text-[11px]" style={active ? { color: d.accent } : undefined}>
                          {d.label}
                        </div>
                        <div className="text-[9.5px] font-mono opacity-75 whitespace-nowrap">{d.sub}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
                  5. Board Traps
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'confusion_traps' as SpecializedGridMode, label: 'Traps' },
                      { id: 'balanced' as SpecializedGridMode, label: 'Balanced' },
                    ] as const
                  ).map((gm) => {
                    const active = config.gridMode === gm.id;
                    return (
                      <button
                        key={gm.id}
                        type="button"
                        onClick={() => {
                          playSound('uiClick');
                          updateConfig({ gridMode: gm.id });
                        }}
                        className={`py-2 px-2 rounded-[7px] border text-xs font-medium cursor-pointer ${
                          active
                            ? 'bg-[#f59e0b]/15 border-[#f59e0b]/55 text-white'
                            : 'bg-white/[0.03] hover:bg-white/[0.08] border-white/[0.08] text-[#94a3b8]'
                        }`}
                      >
                        {gm.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 6. Clue Rotation & Toggles */}
            <div className="space-y-2.5 pt-2 border-t border-white/[0.07]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
                  6. Sprint Clue Format
                </span>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#94a3b8]">
                  <span>Grid:</span>
                  {([10, 12] as SpecializedGridSize[]).map((gs) => (
                    <button
                      key={gs}
                      type="button"
                      onClick={() => {
                        playSound('uiClick');
                        updateConfig({ gridSize: gs });
                      }}
                      className={`px-2 py-0.5 rounded border cursor-pointer ${
                        config.gridSize === gs
                          ? 'bg-[#38bdf8]/20 border-[#38bdf8]/60 text-white'
                          : 'bg-white/[0.03] border-white/[0.09] text-[#94a3b8]'
                      }`}
                    >
                      {gs} tiles
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {clueOptions.map((cl) => {
                  const active = config.clueMode === cl.id;
                  return (
                    <button
                      key={cl.id}
                      type="button"
                      onClick={() => {
                        playSound('uiClick');
                        updateConfig({ clueMode: cl.id });
                      }}
                      className={`px-2.5 py-1.5 rounded-[7px] border text-xs font-medium cursor-pointer ${
                        active
                          ? 'bg-[#34d399]/16 border-[#34d399]/55 text-white'
                          : 'bg-white/[0.03] hover:bg-white/[0.08] border-white/[0.08] text-[#94a3b8]'
                      }`}
                    >
                      {cl.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-[#cfd6e3]">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={config.includeBriefPhase}
                    onChange={(e) => {
                      playSound('uiClick');
                      updateConfig({ includeBriefPhase: e.target.checked });
                    }}
                    className="accent-[#38bdf8] cursor-pointer"
                  />
                  <span>Phase 1: AI.RI Brief &amp; Dictionary before Sprint</span>
                </label>

                {config.difficulty !== 'blitz' && (
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={config.showRomaji}
                      onChange={(e) => {
                        playSound('uiClick');
                        updateConfig({ showRomaji: e.target.checked });
                      }}
                      className="accent-[#38bdf8] cursor-pointer"
                    />
                    <span>Romaji Aid</span>
                  </label>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT 4 COLS: Live Sentence Preview + Flagged Queue + Launch CTA */}
          <div className="lg:col-span-4 space-y-4">
            {/* Live Complexity Preview Card */}
            {sampleKanji && sampleSentence && (
              <div
                data-testid="rescue-setup-live-preview"
                className="rounded-[14px] bg-[#07080c] border border-white/[0.09] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7dd3fc]">
                    Live Preview · 「{sampleKanji.char}」
                  </span>
                  <span
                    className="px-2 py-0.5 rounded-full text-[10px] font-mono border"
                    style={{
                      color: sampleSettingMeta.accentHex,
                      borderColor: `${sampleSettingMeta.accentHex}50`,
                      backgroundColor: `${sampleSettingMeta.accentHex}16`,
                    }}
                  >
                    {sampleSettingMeta.jpTag}
                  </span>
                </div>

                <div className="rounded-[10px] bg-black/80 border border-white/[0.08] p-3.5 space-y-1.5">
                  <div className="text-lg font-[var(--font-jp)] font-semibold text-white leading-relaxed" lang="ja">
                    {sampleSentence.sentence.fullJapanese}
                  </div>
                  <div className="text-xs font-[var(--font-jp)] text-[#7dd3fc]" lang="ja">
                    {sampleSentence.sentence.fullHiragana}
                  </div>
                  <div className="text-xs text-[#cbd5e1] pt-1 border-t border-white/[0.06]">
                    {sampleSentence.sentence.english}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      speakManualSentence(
                        sampleSentence.spokenJp,
                        sampleSentence.spokenFallbackKana,
                        'setup-preview'
                      )
                    }
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-[7px] text-xs font-mono border cursor-pointer transition-colors ${
                      activeSpokenKey === 'setup-preview'
                        ? 'bg-[#38bdf8]/22 border-[#38bdf8]/65 text-white'
                        : 'bg-white/[0.05] hover:bg-white/[0.12] border-white/[0.1] text-[#e2e8f0]'
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5 text-[#38bdf8]" />
                    Hear Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playSound('uiClick');
                      setRerollOffsetByChar((prev) => ({
                        ...prev,
                        [sampleKanji.char]: (prev[sampleKanji.char] ?? 0) + 1,
                      }));
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[7px] text-xs font-mono bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.1] text-[#94a3b8] hover:text-white cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Shuffle
                  </button>
                </div>
              </div>
            )}

            {/* Flagged Queue Compact Card */}
            <div className="rounded-[14px] bg-[#07080c] border border-white/[0.09] p-4 space-y-3">
              <div className="flex items-center justify-between text-[11px] font-mono text-[#8994a9]">
                <span>ENTERING RESCUE ({previewBatch.length}/{fullFlaggedQueue.length})</span>
              </div>
              <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-0.5">
                {previewBatch.map((k) => {
                  const diag = getUnifiedFailureDiagnostic(progressMap[k.char], save);
                  return (
                    <div
                      key={k.char}
                      className="rounded-[8px] bg-[#0c0e15] border border-white/[0.08] p-2 flex items-center gap-2 min-w-0"
                    >
                      <span
                        className="font-[var(--font-kanji)] text-xl font-bold w-8 h-8 rounded-[6px] bg-black border border-white/[0.1] flex items-center justify-center shrink-0 text-white"
                        lang="ja"
                      >
                        {k.char}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-semibold capitalize truncate text-white">
                          {k.meaning}
                        </div>
                        <div className="text-[9.5px] font-mono truncate" style={{ color: diag.accentHex }}>
                          {diag.retrievabilityPct !== null ? `R ${diag.retrievabilityPct}%` : `${diag.recallPct}%`}
                          {diag.topConfusionChar ? ` · 「${diag.topConfusionChar}」` : ''}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <FlameInteractiveTile
                pill
                track2D={false}
                data-testid="launch-specialized-btn"
                data-sfx="custom"
                targetId="specialized-launch-btn"
                targetLabel="Rescue 2.0 · Begin"
                onClick={handleLaunchRescue}
                className="w-full py-3 px-4 text-xs sm:text-sm font-semibold uppercase tracking-wider justify-center cursor-pointer"
              >
                <Zap className="w-4 h-4 fill-current" />
                <span>
                  {config.includeBriefPhase
                    ? `Start AI.RI Brief (${previewBatch.length})`
                    : `Start Timed Sprint (${previewBatch.length})`}
                </span>
              </FlameInteractiveTile>
            </div>
          </div>
        </div>

        <RescueDictionaryDrawer
          open={dictionaryOpen}
          onClose={() => setDictionaryOpen(false)}
          flaggedKanji={fullFlaggedQueue}
          save={save}
          onSaveWordToFieldArchive={onSaveWordToFieldArchive}
          onOpenLivingRoute={onOpenLivingRoute}
          onOpenLivingSnippet={onOpenLivingSnippet}
          onOpenCodexKanji={onOpenCodexKanji}
        />
      </div>
    );
  }

  // =========================================================================
  // ACTIVE 68/32 DESKTOP WORKSPACE (MAIN RESCUE STAGE + STICKY AI.RI RAIL)
  // =========================================================================
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-24 animate-fade-up space-y-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              playSound('modalClose');
              onExitToMenu();
            }}
            className="squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#c5cedf] hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Exit
          </button>

          <button
            type="button"
            onClick={() => {
              playSound('uiClick');
              setPhase('setup');
            }}
            className="squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#94a3b8] hover:text-white bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.08] cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Setup
          </button>

          <button
            type="button"
            data-testid="arena-open-dictionary-btn"
            onClick={() => {
              playSound('uiClick');
              setDictionaryOpen(true);
            }}
            className="squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono text-[#7dd3fc] bg-[#38bdf8]/10 hover:bg-[#38bdf8]/20 border border-[#38bdf8]/30 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            Dictionary
          </button>

          {voiceStatus?.voisonaConfigured && (
            <button
              type="button"
              data-testid="rescue-arena-voisona-status"
              onClick={() => void refreshVoiceStatus(true)}
              title={
                voiceStatus.voisonaAvailable
                  ? `VoiSona Talk (${voiceStatus.voisonaDisplayName ?? '雨衣 (Ui)'}) is LIVE`
                  : `VoiSona Talk Editor is closed · ${voiceStatus.voisonaCacheCount} cached WAVs play via Ui; open VoiSona Talk Editor + click to reconnect`
              }
              className={`squircle-btn inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-mono border cursor-pointer transition-colors ${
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
              <span>
                {refreshingVoice
                  ? 'Checking...'
                  : voiceStatus.voisonaAvailable
                    ? 'Ui Live'
                    : 'Ui Offline · Retry'}
              </span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs font-mono flex-wrap">
          <span
            className="px-2.5 py-1 rounded-full border"
            style={{
              color: activeDiffMeta.accentHex,
              borderColor: `${activeDiffMeta.accentHex}45`,
              backgroundColor: `${activeDiffMeta.accentHex}14`,
            }}
          >
            {activeDiffMeta.shortLabel} · {activeDiffMeta.jpTag}
          </span>
          <span
            className={`px-2.5 py-1 rounded-full border ${
              phase === 'brief'
                ? 'bg-[#38bdf8]/15 border-[#38bdf8]/45 text-[#7dd3fc]'
                : 'bg-[#f59e0b]/15 border-[#f59e0b]/45 text-[#fde68a]'
            }`}
          >
            {phase === 'brief'
              ? `1. AI.RI Brief (${briefIdx + 1}/${activeQueue.length})`
              : `2. Crucible Sprint (${sprintIdx + 1}/${activeQueue.length})`}
          </span>
          {phase === 'sprint' && (
            <span className="px-2.5 py-1 rounded-full bg-white/[0.05] border border-white/[0.1] text-[#e2e8f0] tabular-nums">
              {totalPoints} pts · +{totalXp} XP
            </span>
          )}
        </div>
      </div>

      {/* Balanced 2-Column Desktop Grid: 8-col Main Stage + 4-col Sticky AI.RI Rail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* MAIN LEARNING STAGE (8 COLS) */}
        <div className="lg:col-span-8 min-w-0 space-y-4">
          {/* =============================================================== */}
          {/* PHASE 1: AI.RI BRIEF + LIVE SENTENCE DIAL + WORD DICTIONARY     */}
          {/* =============================================================== */}
          {phase === 'brief' && activeBriefKanji && activeBriefDossier && (() => {
            const diag = activeBriefDossier.diagnostic;
            const activeSentence = activeBriefDossier.briefSentence;
            const settingMeta = RESCUE_SETTING_META[activeSentence.settingId];
            const sentDiffMeta = RESCUE_DIFFICULTY_LEVELS[activeSentence.difficulty];
            const liveAura = evaluateLiveKanjiAura2(
              activeBriefKanji.char,
              progressMap[activeBriefKanji.char]
            );
            const topConfusionKanji = diag.topConfusionChar
              ? KANJI_BY_CHAR[diag.topConfusionChar]
              : undefined;
            const sentenceSegments = buildUnifiedSentenceSegments(
              activeSentence,
              activeBriefKanji.char
            );

            return (
              <div data-testid="rescue-brief-stage" className="space-y-4">
                {/* 1. Kanji Identity + Properly Sized Aura Card (ZERO Overflow!) */}
                <div className="rounded-[14px] bg-[#07080c] border border-white/[0.09] p-4 sm:p-5">
                  <div className="flex flex-col sm:flex-row items-start gap-4">
                    <div
                      className="w-[116px] h-[146px] shrink-0 rounded-[12px] overflow-hidden border border-white/[0.1] bg-black flex items-center justify-center cursor-pointer"
                      onClick={() =>
                        speakManualWord(
                          activeBriefKanji.examples[0]?.word ?? activeBriefKanji.char,
                          activeBriefKanji.examples[0]?.reading ??
                            activeBriefKanji.kun[0] ??
                            activeBriefKanji.on[0] ??
                            '',
                          `kanji-hero-${activeBriefKanji.char}`
                        )
                      }
                      title="Click to hear kanji pronunciation"
                    >
                      <AuraEvolutionCard
                        char={activeBriefKanji.char}
                        meaning={activeBriefKanji.meaning}
                        reading={
                          activeSentence.targetReading ||
                          activeBriefKanji.examples[0]?.reading ||
                          ''
                        }
                        tiers={liveAura.tiers}
                        tuning={auraTuning}
                        width={116}
                        height={146}
                        compact
                      />
                    </div>

                    <div className="min-w-0 flex-1 space-y-3 w-full">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border"
                            style={{
                              color: diag.accentHex,
                              borderColor: `${diag.accentHex}50`,
                              backgroundColor: `${diag.accentHex}14`,
                            }}
                          >
                            <Gauge className="w-3 h-3" />
                            {diag.sourceLabel}
                          </span>
                          <span className="text-[11px] font-mono text-[#64748b]">
                            Stage {activeBriefKanji.stage} · {activeBriefKanji.strokes} strokes
                          </span>
                        </div>

                        {topConfusionKanji && (
                          <button
                            type="button"
                            onClick={() =>
                              speakManualWord(
                                topConfusionKanji.examples[0]?.word ?? topConfusionKanji.char,
                                topConfusionKanji.examples[0]?.reading ??
                                  topConfusionKanji.kun[0] ??
                                  topConfusionKanji.on[0] ??
                                  '',
                                `trap-${topConfusionKanji.char}`
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] bg-[#fb7185]/10 hover:bg-[#fb7185]/20 border border-[#fb7185]/35 text-[11px] text-[#fecdd3] cursor-pointer"
                          >
                            <span>
                              Trap: <strong className="font-[var(--font-kanji)] text-white" lang="ja">{topConfusionKanji.char}</strong> ({topConfusionKanji.meaning})
                            </span>
                            <Volume2 className="w-3 h-3 text-[#fda4af]" />
                          </button>
                        )}
                      </div>

                      <div className="flex flex-wrap items-baseline gap-2.5">
                        <h2 className="text-xl sm:text-2xl font-bold text-white capitalize leading-tight">
                          {activeBriefKanji.meaning}
                        </h2>
                        <span className="text-xs text-[#94a3b8]">{diag.summaryLine}</span>
                      </div>

                      {/* Meaning Coverage + Readings Split */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-white/[0.07]">
                        <div className="space-y-1">
                          <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#64748b]">
                            Meanings
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {activeBriefDossier.meaningCoverage.slice(0, 6).map((m) => (
                              <span
                                key={m.meaningKey}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] border ${
                                  m.rescued
                                    ? 'bg-[#34d399]/14 border-[#34d399]/40 text-[#a7f3d0]'
                                    : m.missed
                                      ? 'bg-[#fb7185]/14 border-[#fb7185]/40 text-[#fecdd3]'
                                      : 'bg-white/[0.04] border-white/[0.1] text-[#cbd5e1]'
                                }`}
                              >
                                {m.rescued && <Check className="w-2.5 h-2.5" />}
                                <span className="capitalize">{m.label}</span>
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#64748b]">
                            Readings (Tap to Hear)
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {activeBriefDossier.readingSplit.standalone.map((r) => (
                              <button
                                key={`sa-${r.reading}`}
                                type="button"
                                onClick={() =>
                                  speakManualWord(
                                    r.sampleWords[0]?.word ?? r.reading,
                                    r.sampleWords[0]?.reading ?? r.reading,
                                    `rd-sa-${r.reading}`
                                  )
                                }
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] border text-xs font-[var(--font-jp)] cursor-pointer transition-colors ${
                                  activeSpokenKey === `rd-sa-${r.reading}`
                                    ? 'bg-[#38bdf8]/25 border-[#38bdf8] text-white'
                                    : 'bg-black border-[#38bdf8]/35 hover:border-[#38bdf8] text-[#e0f2fe]'
                                }`}
                                lang="ja"
                                title={`Standalone: ${r.romaji}`}
                              >
                                <Volume2 className="w-2.5 h-2.5 text-[#38bdf8]" />
                                {r.reading}
                              </button>
                            ))}
                            {activeBriefDossier.readingSplit.compounds.map((r) => (
                              <button
                                key={`cp-${r.reading}`}
                                type="button"
                                onClick={() =>
                                  speakManualWord(
                                    r.sampleWords[0]?.word ?? r.reading,
                                    r.sampleWords[0]?.reading ?? r.reading,
                                    `rd-cp-${r.reading}`
                                  )
                                }
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] border text-xs font-[var(--font-jp)] cursor-pointer transition-colors ${
                                  activeSpokenKey === `rd-cp-${r.reading}`
                                    ? 'bg-[#fbbf24]/25 border-[#fbbf24] text-white'
                                    : 'bg-black border-[#fbbf24]/35 hover:border-[#fbbf24] text-[#fef3c7]'
                                }`}
                                lang="ja"
                                title={`In compounds: ${r.romaji}`}
                              >
                                <Volume2 className="w-2.5 h-2.5 text-[#fbbf24]" />
                                {r.reading}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. Live Sentence Card + Quick 1-5 Complexity Dial */}
                <div className="rounded-[14px] bg-[#07080c] border border-white/[0.09] p-4 sm:p-5 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold border"
                        style={{
                          color: settingMeta.accentHex,
                          borderColor: `${settingMeta.accentHex}55`,
                          backgroundColor: `${settingMeta.accentHex}16`,
                        }}
                      >
                        {settingMeta.jpTag} · {settingMeta.label}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-mono border"
                        style={{
                          color: sentDiffMeta.accentHex,
                          borderColor: `${sentDiffMeta.accentHex}45`,
                          backgroundColor: `${sentDiffMeta.accentHex}14`,
                        }}
                      >
                        Lv.{activeSentence.difficulty} {sentDiffMeta.jpTag}
                      </span>
                      {activeSentence.needsAuthoring ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono bg-[#f59e0b]/15 border border-[#f59e0b]/45 text-[#fde68a]">
                          Verified Word · Example Pending
                        </span>
                      ) : activeSentence.source === 'gemini_cached' ? (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono bg-[#a78bfa]/15 border border-[#a78bfa]/40 text-[#ddd6fe]">
                          <Sparkles className="w-2.5 h-2.5" />
                          Live
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono bg-[#10b981]/12 border border-[#10b981]/35 text-[#6ee7b7]">
                          {activeSentence.source === 'curated_rescue'
                            ? 'Curated'
                            : activeSentence.source === 'living_immersion'
                              ? 'Immersion'
                              : activeSentence.source === 'living_route'
                                ? 'Living Route'
                                : activeSentence.source === 'living_grammar'
                                  ? 'Grammar Lab'
                                  : activeSentence.source === 'modern_archive'
                                    ? 'Archive'
                                    : 'Field Archive'}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {/* Quick inline 1..5 complexity dial buttons */}
                      <div
                        className="inline-flex items-center rounded-[7px] bg-black/70 border border-white/[0.09] p-0.5"
                        role="group"
                        aria-label="Sentence complexity level"
                      >
                        {([1, 2, 3, 4, 5] as RescueSentenceDifficulty[]).map((lvl) => {
                          const active = config.sentenceDifficulty === lvl;
                          const lm = RESCUE_DIFFICULTY_LEVELS[lvl];
                          return (
                            <button
                              key={lvl}
                              type="button"
                              title={`Lv.${lvl}: ${lm.label}`}
                              onClick={() => {
                                playSound('uiClick');
                                updateConfig({ sentenceDifficulty: lvl });
                              }}
                              className={`px-2 py-0.5 rounded-[5px] text-[10px] font-mono cursor-pointer transition-colors ${
                                active ? 'text-black font-bold' : 'text-[#94a3b8] hover:text-white'
                              }`}
                              style={active ? { backgroundColor: lm.accentHex } : undefined}
                            >
                              {lvl}
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          playSound('uiClick');
                          setShowBriefReading((v) => !v);
                        }}
                        className="px-2 py-1 rounded-[6px] text-[11px] font-mono bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.09] text-[#cbd5e1] cursor-pointer"
                      >
                        {showBriefReading ? 'Kana ON' : 'Kana OFF'}
                      </button>

                      {(() => {
                        const verifiedPoolCount = activeBriefDossier.sentencePool.filter(
                          (s) => !s.needsAuthoring
                        ).length;
                        const canReroll = verifiedPoolCount > 1;
                        return (
                          <button
                            type="button"
                            data-testid="rescue-reroll-sentence-btn"
                            disabled={!canReroll}
                            title={
                              canReroll
                                ? `Cycle across ${verifiedPoolCount} verified sentences for 「${activeBriefKanji.char}」`
                                : verifiedPoolCount === 1
                                  ? 'Only 1 curated sentence exists for this kanji so far'
                                  : 'No additional curated sentences yet (flagged for authoring)'
                            }
                            onClick={() => {
                              if (!canReroll) return;
                              playSound('uiClick');
                              setPreferredWordByChar((prev) => {
                                const next = { ...prev };
                                delete next[activeBriefKanji.char];
                                return next;
                              });
                              setRerollOffsetByChar((prev) => ({
                                ...prev,
                                [activeBriefKanji.char]: (prev[activeBriefKanji.char] ?? 0) + 1,
                              }));
                            }}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] text-[11px] font-mono border transition-colors ${
                              canReroll
                                ? 'bg-[#38bdf8]/14 hover:bg-[#38bdf8]/24 border-[#38bdf8]/40 text-[#7dd3fc] cursor-pointer'
                                : 'bg-white/[0.03] border-white/[0.08] text-[#64748b] cursor-not-allowed'
                            }`}
                          >
                            <RefreshCw className="w-3 h-3" />
                            New Sentence (別の文)
                            {verifiedPoolCount > 0 && (
                              <span className="opacity-75">· {verifiedPoolCount}</span>
                            )}
                          </button>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Interactive Whole-Word Sentence Surface */}
                  <div className="rounded-[10px] bg-black/85 border border-white/[0.08] p-4 space-y-2.5">
                    <div
                      className="flex flex-wrap items-end gap-x-0.5 gap-y-2 text-xl sm:text-2xl font-[var(--font-jp)] text-white leading-relaxed"
                      lang="ja"
                    >
                      {sentenceSegments.map((seg, idx) => {
                        if (seg.isPunct) {
                          return (
                            <span key={`p-${idx}`} className="text-[#94a3b8]">
                              {seg.surface}
                            </span>
                          );
                        }
                        return (
                          <InteractiveLexiconToken
                            key={`seg-${idx}-${seg.surface}`}
                            surface={seg.surface}
                            reading={seg.reading}
                            showFurigana={showBriefReading && seg.hasKanji}
                            save={save}
                            dockMode="side"
                            onOpenKanji={onOpenCodexKanji}
                            className={`rounded px-0.5 transition-colors cursor-pointer ${
                              seg.isTargetWord
                                ? 'text-[#38bdf8] bg-[#38bdf8]/14 border-b-2 border-[#38bdf8]/75 font-bold'
                                : 'text-white hover:text-[#7dd3fc]'
                            }`}
                          />
                        );
                      })}
                    </div>

                    {showBriefReading && (
                      <div className="text-xs font-[var(--font-jp)] text-[#94a3b8]" lang="ja">
                        {activeSentence.sentence.fullHiragana}
                        {showRomaji && (
                          <span className="ml-2 font-mono text-[11px] text-[#64748b]">
                            ({activeSentence.sentence.fullRomaji})
                          </span>
                        )}
                      </div>
                    )}

                    <div className="pt-2.5 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs sm:text-sm text-[#e2e8f0]">
                        {activeSentence.sentence.english}
                      </div>
                      <button
                        type="button"
                        data-testid="rescue-hear-sentence-btn"
                        onClick={() =>
                          speakManualSentence(
                            activeSentence.spokenJp,
                            activeSentence.spokenFallbackKana,
                            `sent-${activeSentence.id}`
                          )
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] text-xs font-mono border cursor-pointer shrink-0 transition-colors ${
                          activeSpokenKey === `sent-${activeSentence.id}`
                            ? 'bg-[#38bdf8]/25 border-[#38bdf8] text-white'
                            : 'bg-white/[0.06] hover:bg-white/[0.14] border-white/[0.12] text-white'
                        }`}
                      >
                        <Volume2 className="w-3.5 h-3.5 text-[#38bdf8]" />
                        {activeSpokenKey === `sent-${activeSentence.id}`
                          ? 'Speaking...'
                          : activeSentence.verifiedWordOnly
                            ? 'Hear Word'
                            : 'Hear Sentence'}
                      </button>
                    </div>

                    <div className="text-[11px] text-[#7dd3fc]/90 flex items-center gap-1.5">
                      <Compass className="w-3.5 h-3.5 shrink-0" />
                      <span>{activeSentence.nuanceNote}</span>
                    </div>
                  </div>
                </div>

                {/* 3. Embedded Real-World & Netizen Word Dictionary */}
                <div
                  data-testid="rescue-embedded-dictionary"
                  className="rounded-[14px] bg-[#07080c] border border-white/[0.09] p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#94a3b8]">
                      Real-World Words for 「{activeBriefKanji.char}」 ({Math.min(6, activeBriefDossier.dictionaryWords.length)})
                    </div>
                    <span className="text-[10px] font-mono text-[#64748b]">
                      Click any word to hear AI.RI pronounce it
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {activeBriefDossier.dictionaryWords.slice(0, 6).map((w) => {
                      const wGenreMeta = RESCUE_GENRE_META[w.genre];
                      const isSaved = w.inFieldArchive || Boolean(archivedWords[w.word]);
                      const isFeatured = activeSentence.featuredWord === w.word;
                      const speakKey = `dict-${w.word}`;
                      const isWordSpeaking = activeSpokenKey === speakKey;
                      return (
                        <div
                          key={w.word}
                          className={`rounded-[10px] border p-3 space-y-2 transition-colors ${
                            isFeatured
                              ? 'bg-[#38bdf8]/[0.07] border-[#38bdf8]/45'
                              : 'bg-black/65 border-white/[0.08]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              data-testid={`rescue-speak-word-${w.word}`}
                              onClick={() => speakManualWord(w.word, w.reading, speakKey)}
                              className={`inline-flex items-center gap-2 text-left group cursor-pointer rounded-[6px] px-1.5 py-0.5 -ml-1.5 transition-colors ${
                                isWordSpeaking ? 'bg-[#38bdf8]/20' : 'hover:bg-white/[0.06]'
                              }`}
                            >
                              <Volume2
                                className={`w-4 h-4 shrink-0 transition-transform ${
                                  isWordSpeaking
                                    ? 'text-[#38bdf8] scale-110 animate-pulse'
                                    : 'text-[#38bdf8] group-hover:scale-110'
                                }`}
                              />
                              <ruby
                                className="font-[var(--font-jp)] text-base font-bold text-white"
                                lang="ja"
                              >
                                {w.word}
                                <rt className="text-[10px] text-[#7dd3fc] font-normal">
                                  {w.reading}
                                </rt>
                              </ruby>
                            </button>

                            <span
                              className="px-1.5 py-0.5 rounded text-[10px] font-mono border shrink-0"
                              style={{
                                color: wGenreMeta.accentHex,
                                borderColor: `${wGenreMeta.accentHex}45`,
                                backgroundColor: `${wGenreMeta.accentHex}14`,
                              }}
                            >
                              {w.registerTag}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-medium text-[#e2e8f0]">{w.meaning}</span>
                            <PitchAccentBadge word={w.word} reading={w.reading} compact />
                          </div>

                          <div className="text-[11px] text-[#94a3b8] leading-snug">
                            {w.usageNote}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                playSound('uiClick');
                                setPreferredWordByChar((prev) => ({
                                  ...prev,
                                  [activeBriefKanji.char]: w.word,
                                }));
                              }}
                              className="px-2 py-0.5 rounded-[5px] text-[10px] font-mono bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.09] text-[#cbd5e1] cursor-pointer"
                            >
                              Use in Sentence
                            </button>

                            {onSaveWordToFieldArchive && (
                              <button
                                type="button"
                                data-testid={`rescue-archive-word-${w.word}`}
                                disabled={isSaved}
                                onClick={() =>
                                  handleArchiveWord(
                                    activeBriefKanji,
                                    w,
                                    activeSentence.spokenJp,
                                    activeSentence.sentence.english,
                                    activeSentence.genre
                                  )
                                }
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] text-[10px] font-mono border cursor-pointer disabled:cursor-default ${
                                  isSaved
                                    ? 'bg-[#34d399]/14 border-[#34d399]/40 text-[#34d399]'
                                    : 'bg-white/[0.05] hover:bg-white/[0.12] border-white/[0.12] text-white'
                                }`}
                              >
                                {isSaved ? (
                                  <>
                                    <BookmarkCheck className="w-3 h-3" />
                                    Saved
                                  </>
                                ) : (
                                  <>
                                    <BookmarkPlus className="w-3 h-3" />
                                    + Archive
                                  </>
                                )}
                              </button>
                            )}

                            {w.livingRouteId && onOpenLivingRoute && (
                              <button
                                type="button"
                                onClick={() => {
                                  playSound('uiClick');
                                  onOpenLivingRoute(w.livingRouteId!);
                                }}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] text-[10px] font-mono bg-[#38bdf8]/12 hover:bg-[#38bdf8]/22 border border-[#38bdf8]/35 text-[#7dd3fc] cursor-pointer"
                              >
                                <ExternalLink className="w-2.5 h-2.5" />
                                Living
                              </button>
                            )}
                            {!w.livingRouteId && w.livingSnippetId && onOpenLivingSnippet && (
                              <button
                                type="button"
                                onClick={() => {
                                  playSound('uiClick');
                                  onOpenLivingSnippet(w.livingSnippetId!);
                                }}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] text-[10px] font-mono bg-[#38bdf8]/12 hover:bg-[#38bdf8]/22 border border-[#38bdf8]/35 text-[#7dd3fc] cursor-pointer"
                              >
                                <ExternalLink className="w-2.5 h-2.5" />
                                Immersion
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 4. Brief Navigation */}
                <div className="flex items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    disabled={briefIdx === 0}
                    onClick={() => {
                      playSound('uiClick');
                      setBriefIdx((p) => Math.max(0, p - 1));
                    }}
                    className="squircle-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs text-[#cbd5e1] hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] disabled:opacity-35 cursor-pointer disabled:cursor-default"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Previous
                  </button>

                  <div className="flex items-center gap-1.5">
                    {activeQueue.map((k, i) => (
                      <span
                        key={k.char}
                        className={`h-1.5 rounded-full transition-all ${
                          i === briefIdx
                            ? 'w-6 bg-[#38bdf8]'
                            : i < briefIdx
                              ? 'w-2 bg-[#34d399]'
                              : 'w-2 bg-white/15'
                        }`}
                      />
                    ))}
                  </div>

                  {briefIdx + 1 < activeQueue.length ? (
                    <FlameInteractiveTile
                      pill
                      track2D={false}
                      targetId="rescue-next-brief-btn"
                      targetLabel="Rescue 2.0 · Next Brief"
                      onClick={() => {
                        playSound('uiClick');
                        setBriefIdx((prev) => prev + 1);
                      }}
                      wrapperClassName="shrink-0"
                      className="px-5 py-2.5 text-xs sm:text-sm font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer"
                    >
                      <span>Next Kanji Brief</span>
                      <ArrowRight className="w-4 h-4" />
                    </FlameInteractiveTile>
                  ) : (
                    <FlameInteractiveTile
                      pill
                      track2D={false}
                      data-testid="start-sprint-btn"
                      data-sfx="custom"
                      targetId="rescue-start-sprint-btn"
                      targetLabel="Rescue 2.0 · Start Sprint"
                      onClick={() => {
                        playSound('stageSelect');
                        setPhase('sprint');
                      }}
                      wrapperClassName="shrink-0"
                      className="px-6 py-2.5 text-xs sm:text-sm font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer"
                    >
                      <Zap className="w-4 h-4 fill-current" />
                      <span>Start Timed Sprint</span>
                    </FlameInteractiveTile>
                  )}
                </div>
              </div>
            );
          })()}

          {/* =============================================================== */}
          {/* PHASE 2: TIMED CRUCIBLE SPRINT                                  */}
          {/* =============================================================== */}
          {phase === 'sprint' && activeSprintKanji && activeSprintDossier && (() => {
            const sprintSentence = activeSprintDossier.sprintSentence;
            const settingMeta = RESCUE_SETTING_META[sprintSentence.settingId];
            const clueMeta = CLUE_LABELS[activeSprintDossier.clueType];
            const primaryDictWord = activeSprintDossier.dictionaryWords[0];

            return (
              <div data-testid="rescue-sprint-stage" className="space-y-4 animate-fade-up">
                {/* Prompt & Timer Card */}
                <div className="rounded-[14px] bg-[#07080c] border border-white/[0.09] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2 flex-wrap text-xs">
                      <span className="px-2.5 py-0.5 rounded-full font-mono font-semibold bg-[#38bdf8]/15 border border-[#38bdf8]/45 text-[#7dd3fc]">
                        {clueMeta.jp} · {clueMeta.label}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded-full font-mono border"
                        style={{
                          color: settingMeta.accentHex,
                          borderColor: `${settingMeta.accentHex}45`,
                          backgroundColor: `${settingMeta.accentHex}14`,
                        }}
                      >
                        {settingMeta.jpTag}
                      </span>
                      {config.gridMode === 'confusion_traps' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono bg-[#f59e0b]/15 border border-[#f59e0b]/40 text-[#fde68a]">
                          <ShieldAlert className="w-3 h-3" />
                          Traps Live
                        </span>
                      )}
                      {combo >= 2 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono font-bold bg-[#f97316]/20 border border-[#f97316]/45 text-[#fdba74]">
                          <Flame className="w-3 h-3" />
                          {combo}x Flow
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {config.difficulty !== 'blitz' && (
                        <button
                          type="button"
                          onClick={() => setShowRomaji((v) => !v)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono bg-white/[0.05] hover:bg-white/[0.1] border border-white/12 text-[#cfd6e3] cursor-pointer"
                        >
                          <Languages className="w-3 h-3" />
                          {showRomaji ? 'Romaji ON' : 'Romaji OFF'}
                        </button>
                      )}
                      <div
                        data-testid="sprint-timer"
                        className="font-mono tabular-nums text-xs sm:text-sm font-bold flex items-center gap-1 px-2.5 py-1 rounded-full bg-black border border-white/15"
                        style={{ color: timerColor }}
                      >
                        <Timer className="w-3.5 h-3.5" />
                        {remainingSec.toFixed(1)}s
                      </div>
                    </div>
                  </div>

                  {/* Countdown Bar */}
                  <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-[width] duration-75 ease-linear"
                      style={{
                        width: `${timerPct}%`,
                        background: `linear-gradient(90deg, ${timerColor}, #fde047)`,
                      }}
                    />
                  </div>

                  {/* Clue Box */}
                  <div
                    className={`py-5 px-5 rounded-[12px] border transition-colors ${
                      resolved && !resolved.evaluation.lost
                        ? 'bg-[#2ec486]/[0.08] border-[#2ec486]/45 animate-spring-reward'
                        : resolved?.evaluation.lost
                          ? 'bg-[#f43f5e]/[0.08] border-[#f43f5e]/40'
                          : isLight
                            ? 'bg-slate-50 border-slate-200'
                            : 'bg-black/85 border-white/[0.08]'
                    }`}
                  >
                    {activeSprintDossier.clueType === 'sentence_cloze' && (
                      <>
                        <JapaneseSentenceView
                          sentence={sprintSentence.sentence}
                          showRomaji={showRomaji}
                          revealedChar={resolved ? activeSprintKanji.char : null}
                          size="lg"
                        />
                        <div className="mt-3 pt-2.5 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="text-[#cbd5e1]">{sprintSentence.sentence.english}</span>
                          <span className="text-[#94a3b8] font-mono">
                            Sense:{' '}
                            <strong className="text-white capitalize">
                              {sprintSentence.meaningLabel}
                            </strong>
                          </span>
                        </div>
                      </>
                    )}

                    {activeSprintDossier.clueType === 'compound_slot' &&
                      activeSprintDossier.compoundPrompt && (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="space-y-1.5">
                            <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#7dd3fc]">
                              Complete the Real-World Compound
                            </div>
                            <div
                              className="font-[var(--font-kanji)] text-3xl sm:text-4xl font-bold tracking-wider text-white"
                              lang="ja"
                            >
                              「
                              {resolved
                                ? activeSprintDossier.compoundPrompt.word
                                : activeSprintDossier.compoundPrompt.maskedDisplay}
                              」
                            </div>
                            <div className="text-sm text-[#cbd5e1]">
                              <span className="font-[var(--font-jp)] text-[#7dd3fc] mr-2" lang="ja">
                                {activeSprintDossier.compoundPrompt.reading}
                              </span>
                              <span>· {activeSprintDossier.compoundPrompt.meaning}</span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              speakManualWord(
                                activeSprintDossier.compoundPrompt!.word,
                                activeSprintDossier.compoundPrompt!.reading,
                                'sprint-compound'
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] text-xs font-mono bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.12] text-white cursor-pointer shrink-0"
                          >
                            <Volume2 className="w-4 h-4 text-[#38bdf8]" />
                            Hear Compound
                          </button>
                        </div>
                      )}

                    {activeSprintDossier.clueType === 'reading_to_kanji' && (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1.5">
                          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#7dd3fc]">
                            Match Spoken Reading + Sense
                          </div>
                          <div className="flex items-baseline gap-3 flex-wrap">
                            <span
                              className="font-[var(--font-jp)] text-3xl sm:text-4xl font-bold text-white"
                              lang="ja"
                            >
                              {sprintSentence.targetReading || sprintSentence.featuredReading}
                            </span>
                            {resolved && (
                              <span
                                className="font-[var(--font-kanji)] text-3xl font-bold text-[#34d399]"
                                lang="ja"
                              >
                                = {activeSprintKanji.char}
                              </span>
                            )}
                          </div>
                          <div className="text-sm text-[#cbd5e1]">
                            Meaning:{' '}
                            <strong className="text-white capitalize">
                              {sprintSentence.meaningLabel}
                            </strong>{' '}
                            <span className="text-[#94a3b8]">
                              (in 「{sprintSentence.featuredReading}」 · {sprintSentence.featuredMeaning})
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            speakManualWord(
                              sprintSentence.featuredWord,
                              sprintSentence.featuredReading || sprintSentence.targetReading,
                              'sprint-reading'
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] text-xs font-mono bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.12] text-white cursor-pointer shrink-0"
                        >
                          <Volume2 className="w-4 h-4 text-[#38bdf8]" />
                          Replay Reading
                        </button>
                      </div>
                    )}

                    {activeSprintDossier.clueType === 'meaning_to_kanji' && (
                      <div className="space-y-2">
                        <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#7dd3fc]">
                          Identify Kanji by Target Meaning
                        </div>
                        <div className="flex items-baseline gap-3 flex-wrap">
                          <span className="text-2xl sm:text-3xl font-bold text-white capitalize">
                            &ldquo;{sprintSentence.meaningLabel}&rdquo;
                          </span>
                          {resolved && (
                            <span
                              className="font-[var(--font-kanji)] text-3xl font-bold text-[#34d399]"
                              lang="ja"
                            >
                              {activeSprintKanji.char}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#94a3b8]">
                          Appears in {settingMeta.label} word 「{sprintSentence.featuredReading}」 ({sprintSentence.featuredMeaning}).
                        </div>
                      </div>
                    )}

                    {/* Instant Wrong-Tap Contrast */}
                    {lastWrongTile && !resolved && (
                      <div
                        data-testid="rescue-confusion-contrast"
                        className="mt-3 pt-2.5 border-t border-[#fb7185]/25 text-xs text-[#fecdd3]"
                      >
                        Tapped{' '}
                        <strong className="font-[var(--font-kanji)] text-sm text-white" lang="ja">
                          「{lastWrongTile.kanji.char}」
                        </strong>{' '}
                        = &ldquo;{lastWrongTile.kanji.meaning}&rdquo;
                        {lastWrongTile.trapReason ? ` (${lastWrongTile.trapReason})` : ''} · Target reading:{' '}
                        <strong className="font-[var(--font-jp)] text-[#fde68a]" lang="ja">
                          {activeSprintDossier.clueType === 'compound_slot' &&
                          activeSprintDossier.compoundPrompt
                            ? activeSprintDossier.compoundPrompt.reading
                            : sprintSentence.featuredReading}
                        </strong>
                      </div>
                    )}
                  </div>

                  {evolutionEvent && (
                    <div
                      data-testid="specialized-evolution-banner"
                      className="rounded-[10px] bg-black border px-3.5 py-2.5 flex items-center gap-2.5 animate-spring-reward"
                      style={{ borderColor: `${evolutionEvent.accentHex}66` }}
                    >
                      <Sparkles className="w-4 h-4 shrink-0" style={{ color: evolutionEvent.accentHex }} />
                      <div className="text-xs">
                        <span className="font-semibold text-white">{evolutionEvent.headline}</span>
                        <span className="text-[#aeb8cc] ml-2">{evolutionEvent.detail}</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* 10- or 12-Tile Kanji Grid */}
                <div className="rounded-[14px] bg-[#07080c] border border-white/[0.09] p-5">
                  <div className="flex items-center justify-between text-xs text-[#94a3b8] mb-3.5">
                    <span>
                      Tap the matching kanji ({config.gridSize} tiles · {attemptsLeft}/{maxAttempts} attempts)
                    </span>
                    <span className="font-mono tabular-nums text-[#6ee7b7]">
                      Max +{Math.round(100 + (remainingSec / durationSec) * 25)} pts
                    </span>
                  </div>

                  <div
                    className={`grid grid-cols-2 ${
                      config.gridSize === 12 ? 'sm:grid-cols-4 md:grid-cols-6' : 'sm:grid-cols-5'
                    } gap-3`}
                    role="group"
                    aria-label="Rescue kanji grid"
                  >
                    {sprintGridResult.tiles.map((opt) => {
                      const isWrong = wrongChars.includes(opt.char);
                      const isTarget = opt.char === activeSprintKanji.char;
                      const isSolvedTarget = Boolean(resolved) && isTarget;
                      const isShaking = shakeChar === opt.char;
                      const activeRipple = ripple?.char === opt.char ? ripple : null;
                      const isDisabled = Boolean(resolved) || isWrong;
                      const enableFlame = !isDisabled && !isSolvedTarget;

                      let stateClasses = '';
                      if (isSolvedTarget) {
                        stateClasses = resolved?.evaluation.lost
                          ? 'bg-[#f59e0b]/20 border-[#f59e0b]/65 text-[#fde68a]'
                          : 'bg-[#2ec486]/22 border-[#2ec486]/75 text-[#a7f3d0] animate-spring-reward';
                      } else if (isWrong) {
                        stateClasses = 'bg-[#f43f5e]/12 border-[#f43f5e]/35 text-[#fda4af] opacity-55';
                      } else if (resolved) {
                        stateClasses = 'bg-[#07070b] border-white/[0.05] text-[#6d7688] opacity-45';
                      }

                      return (
                        <FlameInteractiveTile
                          key={opt.char}
                          flameEnabled={enableFlame}
                          track2D
                          data-sfx="custom"
                          targetId="specialized-choice-tile"
                          targetLabel="Rescue · Kanji Tile"
                          disabled={isDisabled}
                          onClick={(e) => handleTapTile(opt, e)}
                          aria-label={`Select Kanji ${opt.char}`}
                          data-target={isTarget ? 'true' : 'false'}
                          data-trap={sprintGridResult.trapChars.includes(opt.char) ? 'true' : 'false'}
                          className={`w-full h-20 sm:h-24 border cursor-pointer disabled:cursor-default ${stateClasses} ${
                            isShaking ? 'animate-shake' : ''
                          }`}
                        >
                          {activeRipple && (
                            <span
                              key={activeRipple.id}
                              aria-hidden="true"
                              className="animate-tap-ripple pointer-events-none absolute w-16 h-16 rounded-full"
                              style={{
                                left: `${activeRipple.xPct}%`,
                                top: `${activeRipple.yPct}%`,
                                marginLeft: '-32px',
                                marginTop: '-32px',
                                background: activeRipple.isSuccess
                                  ? 'radial-gradient(circle, rgba(104,230,176,0.75) 0%, rgba(250,204,21,0.3) 55%, transparent 75%)'
                                  : 'radial-gradient(circle, rgba(240,100,100,0.45) 0%, transparent 70%)',
                              }}
                            />
                          )}

                          <span
                            className="relative z-10 font-[var(--font-kanji)] text-3xl sm:text-4xl leading-none"
                            lang="ja"
                          >
                            {opt.char}
                          </span>
                          {(isSolvedTarget || isWrong) && (
                            <span className="relative z-10 text-[10px] font-medium capitalize opacity-90 truncate max-w-[90%]">
                              {opt.meaning}
                            </span>
                          )}
                        </FlameInteractiveTile>
                      );
                    })}
                  </div>
                </div>

                {/* Resolution Bar */}
                {resolved && (
                  <div className="rounded-[14px] bg-[#07080c] border border-white/[0.1] p-5 animate-pop space-y-3.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`font-[var(--font-display)] text-lg font-bold ${
                              resolved.evaluation.lost ? 'text-[#fb7185]' : 'text-[#6ee7b7]'
                            }`}
                          >
                            {resolved.evaluation.label}
                          </span>
                          <span className="text-[#64748b]">·</span>
                          <span className="font-mono tabular-nums text-sm font-semibold text-[#9ad8ff]">
                            {resolved.evaluation.totalScore} pts
                          </span>
                          {resolved.evaluation.speedBonus > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#38bdf8]/16 border border-[#38bdf8]/40 text-[#7dd3fc]">
                              <Zap className="w-3 h-3" />
                              +{resolved.evaluation.speedBonus} Speed
                            </span>
                          )}
                          {!resolved.evaluation.lost && (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                                resolved.sameSessionBrief
                                  ? 'bg-[#fbbf24]/12 border-[#fbbf24]/35 text-[#fde68a]'
                                  : 'bg-[#34d399]/12 border-[#34d399]/35 text-[#a7f3d0]'
                              }`}
                            >
                              {resolved.sameSessionBrief ? 'Brief Recall' : 'Independent Transfer'}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-[var(--font-jp)] text-white" lang="ja">
                            {sprintSentence.sentence.fullJapanese}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              speakManualSentence(
                                sprintSentence.spokenJp,
                                sprintSentence.spokenFallbackKana,
                                'resolved-sentence'
                              )
                            }
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-[#7dd3fc] cursor-pointer"
                          >
                            <Volume2 className="w-3 h-3" />
                            Hear
                          </button>
                        </div>
                        <div className="text-xs text-[#94a3b8]">
                          {sprintSentence.sentence.english}
                        </div>
                      </div>

                      <FlameInteractiveTile
                        pill
                        track2D={false}
                        data-sfx="custom"
                        targetId="specialized-next-btn"
                        targetLabel="Rescue 2.0 · Next"
                        onClick={handleNextSprintCard}
                        wrapperClassName="shrink-0"
                        className="px-6 py-3 text-xs sm:text-sm font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer"
                      >
                        <span>
                          {sprintIdx + 1 >= activeQueue.length
                            ? 'Finish & View Report'
                            : 'Next Target'}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </FlameInteractiveTile>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-white/[0.07]">
                      {primaryDictWord && onSaveWordToFieldArchive && (
                        <button
                          type="button"
                          disabled={
                            primaryDictWord.inFieldArchive || Boolean(archivedWords[primaryDictWord.word])
                          }
                          onClick={() =>
                            handleArchiveWord(
                              activeSprintKanji,
                              primaryDictWord,
                              sprintSentence.spokenJp,
                              sprintSentence.sentence.english,
                              sprintSentence.genre
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[7px] text-xs font-mono bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.1] text-[#e2e8f0] disabled:text-[#34d399] disabled:border-[#34d399]/35 cursor-pointer disabled:cursor-default"
                        >
                          {primaryDictWord.inFieldArchive || archivedWords[primaryDictWord.word] ? (
                            <>
                              <BookmarkCheck className="w-3.5 h-3.5" />
                              「{primaryDictWord.word}」 Archived
                            </>
                          ) : (
                            <>
                              <BookmarkPlus className="w-3.5 h-3.5" />
                              Save 「{primaryDictWord.word}」 to Field Archive
                            </>
                          )}
                        </button>
                      )}

                      {onOpenFudeKanji && (
                        <button
                          type="button"
                          onClick={() => {
                            playSound('uiClick');
                            onOpenFudeKanji(activeSprintKanji);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[7px] text-xs font-mono bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.1] text-[#cbd5e1] cursor-pointer"
                        >
                          <PenTool className="w-3.5 h-3.5 text-[#f59e0b]" />
                          Practice in Fude Dojo
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {resolved && (
                  <AiriPostCardAsk
                    kanji={activeSprintKanji}
                    progress={progressMap[activeSprintKanji.char]}
                    savedNotes={savedAiriNotes}
                    onToggleSaveNote={onToggleSaveNote}
                    compact
                    roundSummary={{
                      mode: 'Rescue Mode 2.0 Crucible',
                      outcomeLabel: resolved.evaluation.label,
                      wrongChoices: wrongChars,
                    }}
                  />
                )}
              </div>
            );
          })()}
        </div>

        {/* DEDICATED STICKY AI.RI COMPANION RAIL (4 COLS, layout="rail" - ZERO BOTTOM GLITCH) */}
        <div className="lg:col-span-4 lg:sticky lg:top-20 min-w-0">
          {airiSpeech && (
            <AiriCompanion
              layout="rail"
              outfit={activeOutfit}
              onSelectOutfit={(o) => {
                setLocalOutfit(o);
                onSelectAiriOutfit?.(o);
              }}
              speech={airiSpeech}
              reactionNonce={airiNonce}
              repeatSpeechJp={airiVoiceMeta?.text}
              repeatSpeechPresetId={airiVoiceMeta?.presetId}
              knowledgeBadge={
                phase === 'brief'
                  ? `Brief ${briefIdx + 1}/${activeQueue.length}`
                  : `Rescue ${sprintIdx + 1}/${activeQueue.length}`
              }
              hintsAllowed={false}
              resolved={Boolean(resolved)}
              sessionCount={sessionCount}
              onOpenSessionHistory={onOpenSessionHistory}
            />
          )}
        </div>
      </div>

      <RescueDictionaryDrawer
        open={dictionaryOpen}
        onClose={() => setDictionaryOpen(false)}
        flaggedKanji={fullFlaggedQueue}
        save={save}
        onSaveWordToFieldArchive={onSaveWordToFieldArchive}
        onOpenLivingRoute={onOpenLivingRoute}
        onOpenLivingSnippet={onOpenLivingSnippet}
        onOpenCodexKanji={onOpenCodexKanji}
      />
    </div>
  );
}
