import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Brain,
  Check,
  Compass,
  Flame,
  Gauge,
  Languages,
  SlidersHorizontal,
  Sparkles,
  Timer,
  Zap,
} from 'lucide-react';
import { ALL_KANJI } from '../data/kanjiCatalog';
import { getUnifiedReadings } from '../data/sentenceEngine';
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
import { speakAiriVoice } from '../utils/japaneseSpeech';
import { POS_TAG_META, summarizeTargetPosTags } from '../engine/airi/airiTacticalEconomy';
import { useColorMode } from '../engine/colorMode';
import {
  buildSpecializedGridScaled,
  buildSpecializedSituationAnchor,
  evaluateSpecializedPsychometricRound,
  getSpecializedDurationSec,
  getSpecializedMaxAttempts,
  getUnifiedFailureDiagnostic,
  kanjiHasRealMode2Scene,
  loadSpecializedPrefs,
  saveSpecializedPrefs,
  SpecializedDifficulty,
  SpecializedGridSize,
  SpecializedPsychometricEval,
  SpecializedSessionConfig,
  SpecializedSituationAnchor,
} from '../engine/specializedSmartEngine';
import {
  playAuraUnlockSound,
  playBonusSound,
  playLoseStreakSound,
  playSound,
  playWinStreakSound,
} from '../engine/soundEngine';
import {
  AiriMemoryProfile,
  AiriOutfitId,
  KanjiEntry,
  KanjiProgress,
  Mode2WordMemory,
  RoundResultItem,
  SavedAiriNote,
} from '../types/kanji';
import { kanaToRomaji } from '../utils/japanese';
import { JapaneseSentenceView } from './JapaneseSentenceView';
import {
  type Aura2KanjiEvaluation,
  type Aura2UpgradeEvent,
  detectAura2Upgrade,
  evaluateLiveKanjiAura2,
  loadAura2CardTuning,
} from '../engine/aura2Engine';
import { AiriCompanion } from './ui/AiriCompanion';
import { AiriPostCardAsk } from './ui/AiriPostCardAsk';
import { AuraEvolutionCard } from './ui/AuraEvolutionCard';
import { FlameButton, FlameHoverCard, FlameInteractiveTile } from './ui/FlameButton';
import GlowingEffect from './ui/GlowingEffect';

interface SpecializedLessonArenaProps {
  /** Full prioritized list of struggling/failing kanji (from Mode 1 & Mode 2 psychometrics) */
  queue: KanjiEntry[];
  progressMap: Record<string, KanjiProgress>;
  dailyStreak?: number;
  airiMemory?: AiriMemoryProfile;
  mode2WordMemory?: Record<string, Mode2WordMemory>;
  savedAiriNotes?: SavedAiriNote[];
  sessionCount?: number;
  onSelectAiriOutfit?: (outfit: AiriOutfitId) => void;
  onToggleSaveNote?: (
    note: Omit<SavedAiriNote, 'id' | 'savedAt'> & { id?: string }
  ) => void;
  onOpenSessionHistory?: () => void;
  onRecordSprintOutcome: (params: {
    char: string;
    score: number;
    wrongTaps: number;
    isFastSolve: boolean;
    timedOut: boolean;
    lost?: boolean;
    xpEarned?: number;
  }) => void;
  onFinishSession: (results: RoundResultItem[]) => void;
  onExitToMenu: () => void;
}

interface RippleBurst {
  id: number;
  char: string;
  xPct: number;
  yPct: number;
  isSuccess: boolean;
}

/**
 * Revamped Specialized Situational Rescue Arena (Girl-Free, Zero Abstract Mnemonics):
 * - Phase 0 (Setup): Customize batch size, difficulty (Guided / Adaptive / Blitz),
 *   10/12 tile grid density, and Phase 1 Situational Lock-In toggle.
 * - Phase 1 (Mode 2 Situational Lock-In): Ties every failing kanji directly to a real
 *   Mode 2 Japanese situation/scene & living sentence (with ZERO girls or distracting banter).
 * - Phase 2 (Timed Situational Sentence Sprint): Blanks out the exact Mode 2 situation
 *   against a dynamic countdown with 2D Hover-Light Kanji tiles, hard attempt caps,
 *   real 0-pt loss rules, Tempered Gold aura evolution, and full FSRS/Bayesian recovery!
 */
export function SpecializedLessonArena({
  queue: fullFlaggedQueue,
  progressMap,
  dailyStreak = 1,
  airiMemory,
  mode2WordMemory,
  savedAiriNotes = [],
  sessionCount = 0,
  onSelectAiriOutfit,
  onToggleSaveNote,
  onOpenSessionHistory,
  onRecordSprintOutcome,
  onFinishSession,
  onExitToMenu,
}: SpecializedLessonArenaProps) {
  const { resolvedTheme } = useColorMode();
  const isLight = resolvedTheme === 'light';

  const [config, setConfig] = useState<SpecializedSessionConfig>(() => loadSpecializedPrefs());
  const [phase, setPhase] = useState<'setup' | 'situate' | 'sprint'>('setup');
  const [activeQueue, setActiveQueue] = useState<KanjiEntry[]>(fullFlaggedQueue);
  const [situateIdx, setSituateIdx] = useState(0);

  // Project AI.RI Redemption Crucible Companion (instant offline leech coaching!)
  const [localOutfit, setLocalOutfit] = useState<AiriOutfitId>(
    airiMemory?.preferredOutfit ?? 'tactical_operator'
  );
  const activeOutfit = airiMemory?.preferredOutfit ?? localOutfit;
  const [airiSpeech, setAiriSpeech] = useState<AiriSpeechPacket | null>(null);
  const [airiNonce, setAiriNonce] = useState(0);
  const [airiVoiceMeta, setAiriVoiceMeta] = useState<{ text: string; presetId: string } | null>(null);

  const pushAiri = useCallback((packet: AiriSpeechPacket, voiceLine?: AiriVoiceLine) => {
    setAiriSpeech(packet);
    setAiriNonce((n) => n + 1);
    if (voiceLine) {
      setAiriVoiceMeta({
        text: voiceLine.text,
        presetId: voiceLine.voisonaPresetId,
      });
      speakAiriVoice(voiceLine.text, {
        emotion: voiceLine.emotion,
        voisonaPresetId: voiceLine.voisonaPresetId,
      });
      return;
    }
    setAiriVoiceMeta(null);
    const cleanLead = sanitizeJpLeadForSpeech(packet.jpLead);
    if (cleanLead) {
      speakAiriVoice(cleanLead, {
        emotion: getAiriMoodVoiceEmotion(packet.mood),
      });
    }
  }, []);

  // Sprint state
  const [sprintIdx, setSprintIdx] = useState(0);
  const durationSec = getSpecializedDurationSec(config.difficulty);
  const maxAttempts = getSpecializedMaxAttempts(config.difficulty);
  const [remainingSec, setRemainingSec] = useState<number>(durationSec);
  const [wrongChars, setWrongChars] = useState<string[]>([]);
  const [shakeChar, setShakeChar] = useState<string | null>(null);
  const [ripple, setRipple] = useState<RippleBurst | null>(null);
  const [showRomaji, setShowRomaji] = useState<boolean>(config.showRomaji);
  const [combo, setCombo] = useState(0);
  const [results, setResults] = useState<RoundResultItem[]>([]);
  const resultsRef = useRef<RoundResultItem[]>([]);
  const [resolved, setResolved] = useState<{
    evaluation: SpecializedPsychometricEval;
  } | null>(null);

  // Live Aura 2.0 Evolution Surge (e.g. Eclipse Kintsugi / Starlight)
  const [evolutionEvent, setEvolutionEvent] = useState<Aura2UpgradeEvent | null>(null);
  const prevAura2Ref = useRef<Aura2KanjiEvaluation | null>(null);
  const progressMapRef = useRef(progressMap);
  progressMapRef.current = progressMap;
  const cardTuning = useMemo(() => loadAura2CardTuning(), []);

  const rippleSeq = useRef(0);
  const deadlineRef = useRef<number>(Date.now() + durationSec * 1000);
  const resolvedRef = useRef(false);

  const updateConfig = (patch: Partial<SpecializedSessionConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      saveSpecializedPrefs(next);
      return next;
    });
  };

  // Prioritize struggling kanji that HAVE a real matching Mode 2 picture first!
  const prioritizedQueue = useMemo(() => {
    return [...fullFlaggedQueue].sort((a, b) => {
      const aPic = kanjiHasRealMode2Scene(a) ? 1 : 0;
      const bPic = kanjiHasRealMode2Scene(b) ? 1 : 0;
      return bPic - aPic;
    });
  }, [fullFlaggedQueue]);

  // Precompute real Mode 2 Situational Anchors for the prioritized batch
  const previewBatch = useMemo(
    () => prioritizedQueue.slice(0, Math.min(config.batchSize, prioritizedQueue.length)),
    [prioritizedQueue, config.batchSize]
  );

  const anchorsByChar = useMemo(() => {
    const map = new Map<string, SpecializedSituationAnchor>();
    for (const k of prioritizedQueue) {
      map.set(k.char, buildSpecializedSituationAnchor(k));
    }
    return map;
  }, [prioritizedQueue]);

  const launchRescueSession = () => {
    playSound('stageSelect');
    const chosen = prioritizedQueue.slice(0, Math.min(config.batchSize, prioritizedQueue.length));
    setActiveQueue(chosen);
    setSituateIdx(0);
    setSprintIdx(0);
    setResults([]);
    resultsRef.current = [];
    setCombo(0);
    setShowRomaji(config.difficulty === 'blitz' ? false : config.showRomaji);
    setPhase(config.includeSituationPhase ? 'situate' : 'sprint');
  };

  const activeSituateKanji = activeQueue[situateIdx];
  const activeSprintKanji = activeQueue[sprintIdx];
  const activeSituateAnchor = activeSituateKanji
    ? anchorsByChar.get(activeSituateKanji.char) ?? buildSpecializedSituationAnchor(activeSituateKanji)
    : null;
  const activeSprintAnchor = activeSprintKanji
    ? anchorsByChar.get(activeSprintKanji.char) ?? buildSpecializedSituationAnchor(activeSprintKanji)
    : null;

  const sprintGrid = useMemo(() => {
    if (phase !== 'sprint' || !activeSprintKanji) return [];
    return buildSpecializedGridScaled(activeSprintKanji, ALL_KANJI, config.gridSize);
  }, [phase, activeSprintKanji, sprintIdx, config.gridSize]);

  // Aura 2.0 evolution detector for Sprint
  useEffect(() => {
    if (phase !== 'sprint' || !activeSprintKanji) return;
    prevAura2Ref.current = evaluateLiveKanjiAura2(
      activeSprintKanji.char,
      progressMapRef.current[activeSprintKanji.char]
    );
    setEvolutionEvent(null);
  }, [phase, activeSprintKanji, sprintIdx]);

  // AI.RI Situate & Sprint instant leech-recovery commentary
  useEffect(() => {
    if (phase === 'situate' && activeSituateKanji && activeSituateAnchor) {
      const posInfo = summarizeTargetPosTags(activeSituateKanji.allMeanings.slice(0, 3), activeSituateKanji);
      const castMatch = mode2WordMemory
        ? Object.values(mode2WordMemory).find(
            (m) => m.targetChar === activeSituateKanji.char && m.attempts > 0
          )
        : undefined;
      const castLabel = castMatch
        ? castMatch.characterId === 'kuroha'
          ? 'Kuroha'
          : castMatch.characterId === 'shiori'
            ? 'Shiori'
            : 'Hina'
        : null;
      const rescueLine = castMatch
        ? pickFreshAiriVoiceLine('spec_rescue_mem', AIRI_SPECIALIZED_POOLS.rescueMemory)
        : pickFreshAiriVoiceLine('spec_rescue_lock', AIRI_SPECIALIZED_POOLS.rescueLock);
      pushAiri({
        mood: castMatch ? 'shared_memory' : 'solemn_vow',
        archetype: castMatch ? 'rei' : 'kanade',
        tag: `Rescue Lock-In · ${posInfo.tags.join(' / ')}`,
        contextClass: castMatch ? 'mode2_word_seen' : 'recurring_leech',
        jpLead: getAiriVoiceLineLead(rescueLine),
        enBody: `「${activeSituateKanji.char}」 (${activeSituateKanji.meaning}) keeps slipping in your logs. Anchor it straight to 「${activeSituateAnchor.featuredWord}」 (${activeSituateAnchor.featuredReading}, "${activeSituateAnchor.featuredMeaning}").${
          castLabel ? ` You already ran into it with ${castLabel} in Mode 2.` : ''
        }`,
        compoundChip: {
          word: activeSituateAnchor.featuredWord,
          reading: activeSituateAnchor.featuredReading,
        },
      }, rescueLine);
    } else if (phase === 'sprint' && activeSprintKanji && activeSprintAnchor) {
      const isBlitz = config.difficulty === 'blitz';
      const sprintLine = isBlitz
        ? pickFreshAiriVoiceLine('blitz_sprint_start', AIRI_BLITZ_SPRINT_POOLS.start)
        : pickFreshAiriVoiceLine('spec_sprint_start', AIRI_SPECIALIZED_POOLS.sprintStart);
      pushAiri({
        mood: 'crucible_stance',
        archetype: 'origami',
        tag: `${isBlitz ? 'BLITZ Sprint' : 'Rescue Sprint'} · ${sprintIdx + 1}/${activeQueue.length}`,
        contextClass: 'recurring_leech',
        jpLead: getAiriVoiceLineLead(sprintLine),
        enBody: `Locate 「${activeSprintKanji.meaning}」 for 「${activeSprintAnchor.featuredReading}」 before the clock expires. Scan the shape cleanly instead of rushing.`,
      }, sprintLine);
    }
  }, [
    phase,
    activeSituateKanji?.char,
    activeSprintKanji?.char,
    situateIdx,
    sprintIdx,
    activeQueue.length,
    activeSituateAnchor,
    activeSprintAnchor,
    config.difficulty,
    mode2WordMemory,
    pushAiri,
  ]);

  useEffect(() => {
    if (phase !== 'sprint' || !activeSprintKanji || !prevAura2Ref.current) return;
    const latest = evaluateLiveKanjiAura2(
      activeSprintKanji.char,
      progressMap[activeSprintKanji.char]
    );
    const upgrade = detectAura2Upgrade(prevAura2Ref.current, latest);
    if (upgrade) {
      setEvolutionEvent(upgrade);
      prevAura2Ref.current = latest;
      playAuraUnlockSound(upgrade.isRare);
    }
  }, [phase, activeSprintKanji, progressMap]);

  const totalPoints = results.reduce((sum, r) => sum + r.score, 0);
  const totalXp = results.reduce((sum, r) => sum + (r.xpEarned ?? 0), 0);

  const finalizeSprintCard = useCallback(
    (params: { remSec: number; wrongs: number; timedOut: boolean }) => {
      if (resolvedRef.current || !activeSprintKanji || !activeSprintAnchor) return;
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

      setResolved({ evaluation });

      if (evaluation.lost) {
        setCombo(0);
        let priorLosses = 1;
        for (let i = results.length - 1; i >= 0; i--) {
          if (results[i].lost) priorLosses++;
          else break;
        }
        if (priorLosses >= 2) {
          playLoseStreakSound(priorLosses);
        } else {
          playSound('roundLost');
        }
      } else if (params.wrongs === 0) {
        let priorLosses = 0;
        for (let i = results.length - 1; i >= 0; i--) {
          if (results[i].lost) priorLosses++;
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

      onRecordSprintOutcome({
        char: activeSprintKanji.char,
        score: evaluation.totalScore,
        wrongTaps: params.wrongs,
        isFastSolve: evaluation.isFastSolve,
        timedOut: params.timedOut,
        lost: evaluation.lost,
        xpEarned: evaluation.xpEarned,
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
      pushAiri({
        mood: evaluation.lost
          ? 'solemn_vow'
          : evaluation.isFastSolve && params.wrongs === 0
            ? 'quiet_approve'
            : 'gentle_care',
        archetype: evaluation.lost ? 'rei' : params.wrongs === 0 ? 'origami' : 'kanade',
        tag: evaluation.lost ? 'Kept in Rescue' : 'Leech Repaired',
        contextClass: evaluation.lost ? 'recurring_leech' : 'steady_climb',
        jpLead: getAiriVoiceLineLead(endLine),
        enBody: evaluation.lost
          ? `${params.timedOut ? 'Clock ran out' : 'Attempts ran out'} on 「${activeSprintKanji.char}」 (${activeSprintKanji.meaning}). Keep the scene word 「${activeSprintAnchor.featuredWord}」 (${activeSprintAnchor.featuredReading}) in view and ask me below if you want a memory anchor.`
          : `Repaired 「${activeSprintKanji.char}」 (${activeSprintKanji.meaning}) inside 「${activeSprintAnchor.featuredWord}」.${
              evaluation.isFastSolve ? ' Fast retrieval under pressure; your FSRS stability just climbed.' : ''
            }`,
        reactionOutcome: evaluation.lost ? 'wrong' : 'correct',
        compoundChip: {
          word: activeSprintAnchor.featuredWord,
          reading: activeSprintAnchor.featuredReading,
        },
      }, endLine);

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
          ? `${activeSprintAnchor.situationTitle} · Needs another pass`
          : `${activeSprintAnchor.featuredWord} · ${evaluation.label}${
              evaluation.speedBonus > 0 ? ` (+${evaluation.speedBonus} speed)` : ''
            }`,
      };
      resultsRef.current = [...resultsRef.current, nextResultItem];
      setResults(resultsRef.current);
    },
    [
      activeSprintKanji,
      activeSprintAnchor,
      durationSec,
      config.difficulty,
      config.gridSize,
      dailyStreak,
      combo,
      onRecordSprintOutcome,
    ]
  );

  // Countdown timer per sprint card
  useEffect(() => {
    if (phase !== 'sprint' || !activeSprintKanji) return;
    resolvedRef.current = false;
    setWrongChars([]);
    setShakeChar(null);
    setResolved(null);
    setRemainingSec(durationSec);
    deadlineRef.current = Date.now() + durationSec * 1000;

    const timerId = window.setInterval(() => {
      if (resolvedRef.current) return;
      const left = Math.max(0, (deadlineRef.current - Date.now()) / 1000);
      setRemainingSec(left);
      if (left <= 0) {
        window.clearInterval(timerId);
        finalizeSprintCard({ remSec: 0, wrongs: wrongChars.length, timedOut: true });
      }
    }, 50);

    return () => window.clearInterval(timerId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, sprintIdx, activeSprintKanji, durationSec]);

  const handleTapTile = (kanji: KanjiEntry, e: React.MouseEvent<HTMLButtonElement>) => {
    if (resolved || wrongChars.includes(kanji.char) || !activeSprintKanji) return;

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
        wrongs: wrongChars.length,
        timedOut: false,
      });
    } else {
      const nextWrong = [...wrongChars, kanji.char];
      setWrongChars(nextWrong);
      setShakeChar(kanji.char);
      window.setTimeout(() => setShakeChar(null), 300);

      if (nextWrong.length >= maxAttempts) {
        const left = Math.max(0, (deadlineRef.current - Date.now()) / 1000);
        finalizeSprintCard({
          remSec: left,
          wrongs: nextWrong.length,
          timedOut: false,
        });
        return;
      }

      playSound('wrong');
      const wrongLine =
        config.difficulty === 'blitz'
          ? pickFreshAiriVoiceLine('blitz_wrong', AIRI_BLITZ_SPRINT_POOLS.wrong)
          : pickFreshAiriVoiceLine('spec_wrong_tile', AIRI_SPECIALIZED_POOLS.wrongTile);
      pushAiri({
        mood: 'tactical_alert',
        archetype: 'origami',
        tag: 'Wrong Kanji Tile',
        contextClass: 'fast_slip_repeat',
        jpLead: getAiriVoiceLineLead(wrongLine),
        enBody: `「${kanji.char}」 means "${kanji.meaning}", not "${activeSprintKanji.meaning}". Match the reading 「${activeSprintAnchor?.featuredReading ?? ''}」 on the board.`,
        reactionOutcome: 'wrong',
      }, wrongLine);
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

  // Keyboard support for advancing smoothly
  useEffect(() => {
    if (phase === 'setup') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      if (phase === 'situate') {
        e.preventDefault();
        playSound('uiClick');
        if (situateIdx + 1 < activeQueue.length) {
          setSituateIdx((prev) => prev + 1);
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
  }, [phase, situateIdx, activeQueue.length, resolved, handleNextSprintCard]);

  if (fullFlaggedQueue.length === 0) return null;

  // =========================================================================
  // PHASE 0: CUSTOMIZABLE SPECIALIZED RESCUE SETUP
  // =========================================================================
  if (phase === 'setup') {
    const diffOptions: Array<{
      id: SpecializedDifficulty;
      label: string;
      sub: string;
      accent: string;
    }> = [
      {
        id: 'guided',
        label: 'Guided Rescue',
        sub: '16s timer · 3 attempts · Calm situational lock-in',
        accent: '#34d399',
      },
      {
        id: 'adaptive',
        label: 'Adaptive Crucible',
        sub: '12s timer · 3 attempts · Speed bonus · Real 0-pt loss',
        accent: '#38bdf8',
      },
      {
        id: 'blitz',
        label: 'Blitz Overdrive',
        sub: '9s timer · 2 attempts max · Romaji OFF · Max speed rush',
        accent: '#fb7185',
      },
    ];

    return (
      <div
        data-testid="specialized-setup-screen"
        className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 animate-fade-up space-y-5"
      >
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              playSound('modalClose');
              onExitToMenu();
            }}
            className="squircle-btn inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm text-[#c5cedf] hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Main Menu
          </button>

          <div className="inline-flex items-center gap-2 text-xs font-mono text-[#9aa5ba]">
            <Brain className="w-4 h-4 text-[#f59e0b]" />
            <span>Mode 1 + Mode 2 Flagged Kanji · Pure Situational Focus</span>
          </div>
        </div>

        <div className="relative squircle-panel p-5 sm:p-7 space-y-6">
          <GlowingEffect targetId="specialized-setup-panel" targetLabel="Specialized · Pre-Game Setup" />

          {/* Neon Top Accent Hairline */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-6 right-6 h-[1.5px]"
            style={{
              background: 'linear-gradient(90deg, transparent, #f59e0b, #fb7185, transparent)',
            }}
          />

          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-white/[0.08]">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.16em] text-[#fbbf24]">
                <Zap className="w-3.5 h-3.5 fill-current" />
                Specialized Situational Rescue · Zero Distractions
              </div>
              <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl font-bold text-white mt-1">
                Repair Flagged Kanji in Real Situations
              </h1>
              <p className="text-xs sm:text-sm text-[#9aa5ba] mt-1">
                Every failing kanji is paired directly with a real Mode 2 Japanese scene &amp; sentence (no mnemonics, no character chatter), then locked in under a timed situational sprint.
              </p>
            </div>
          </div>

          {/* Flagged Kanji Preview Matrix + Honest Scene Coverage Alert */}
          {(() => {
            const missingInBatch = previewBatch.filter((k) => !anchorsByChar.get(k.char)?.hasRealScene);
            const matchedCount = previewBatch.length - missingInBatch.length;
            return (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
                  <span>
                    Flagged Kanji Entering Rescue ({previewBatch.length} of {fullFlaggedQueue.length} flagged)
                  </span>
                  <span className={missingInBatch.length > 0 ? 'text-[#fbbf24]' : 'text-[#34d399]'}>
                    {matchedCount}/{previewBatch.length} have Mode 2 Scene Cards
                  </span>
                </div>

                {missingInBatch.length > 0 && (
                  <div
                    data-testid="specialized-missing-scenes-alert"
                    className={`rounded-[8px] border px-3.5 py-2.5 flex items-start gap-2.5 text-xs ${
                      isLight
                        ? 'bg-amber-50 border-amber-300 text-amber-900'
                        : 'bg-[#f59e0b]/10 border-[#f59e0b]/35 text-[#fde68a]'
                    }`}
                  >
                    <AlertTriangle className="w-4 h-4 text-[#f59e0b] shrink-0 mt-0.5" />
                    <div className="leading-relaxed">
                      <strong>Missing Scene Notice:</strong> {missingInBatch.length} of your flagged kanji{' '}
                      <span className="font-[var(--font-jp)] font-bold" lang="ja">
                        ({missingInBatch.map((k) => k.char).join('・')})
                      </span>{' '}
                      do not have a matching Mode 2 scene card image yet — they will display a clear &ldquo;No Scene Card Yet&rdquo; text fallback instead.
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {previewBatch.map((k) => {
                    const diag = getUnifiedFailureDiagnostic(progressMap[k.char]);
                    const anchor = anchorsByChar.get(k.char);
                    return (
                      <div
                        key={k.char}
                        className={`rounded-[8px] border p-2.5 flex items-center gap-2.5 ${
                          isLight ? 'bg-slate-50 border-slate-200' : 'bg-black/55 border-white/[0.09]'
                        }`}
                      >
                        {anchor?.sceneImageUrl ? (
                          <div className="relative w-10 h-10 rounded-[6px] overflow-hidden border border-white/15 shrink-0">
                            <img
                              src={anchor.sceneImageUrl}
                              alt={anchor.situationTitle}
                              className="w-full h-full object-cover"
                            />
                            <span
                              className="absolute inset-0 bg-black/35 flex items-center justify-center font-[var(--font-kanji)] text-lg font-bold text-white drop-shadow"
                              lang="ja"
                            >
                              {k.char}
                            </span>
                          </div>
                        ) : (
                          <span
                            className="font-[var(--font-kanji)] text-2xl font-bold w-10 h-10 rounded-[6px] border border-dashed border-[#f59e0b]/40 bg-[#f59e0b]/8 flex items-center justify-center shrink-0"
                            lang="ja"
                          >
                            {k.char}
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold capitalize truncate">{k.meaning}</div>
                          <div className="text-[10px] font-mono truncate" style={{ color: diag.accentHex }}>
                            {diag.recallPct}% · {diag.ewmaMisses.toFixed(1)} miss
                          </div>
                          <div
                            className={`text-[9px] font-mono truncate ${
                              anchor?.hasRealScene ? 'text-[#38bdf8]' : 'text-[#fbbf24]'
                            }`}
                          >
                            {anchor?.hasRealScene ? anchor.situationTitle : '⚠ No scene card yet'}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* Batch Size & Grid Density */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
                1. Rescue Batch Size
              </div>
              <div className="grid grid-cols-3 gap-2">
                {([5, 8, 10] as const).map((sz) => {
                  const active = config.batchSize === sz;
                  const effective = Math.min(sz, fullFlaggedQueue.length);
                  return (
                    <button
                      key={sz}
                      type="button"
                      data-sfx="custom"
                      onClick={() => {
                        playSound('uiClick');
                        updateConfig({ batchSize: sz });
                      }}
                      data-keep-white={active && isLight ? 'true' : undefined}
                      className={`py-2 px-3 rounded-[8px] border text-xs font-mono font-semibold cursor-pointer transition-colors ${
                        active
                          ? isLight
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-black border-white'
                          : 'bg-white/[0.03] hover:bg-white/[0.08] border-white/[0.09] text-[#cfd6e3]'
                      }`}
                    >
                      Up to {sz} ({effective})
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
                2. Sprint Tile Grid
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 10 as SpecializedGridSize, label: '10 Tiles', sub: 'Standard' },
                    { id: 12 as SpecializedGridSize, label: '12 Tiles', sub: 'Expanded' },
                  ] as const
                ).map((g) => {
                  const active = config.gridSize === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      data-sfx="custom"
                      onClick={() => {
                        playSound('uiClick');
                        updateConfig({ gridSize: g.id });
                      }}
                      className={`px-3 py-2 rounded-[8px] border text-left cursor-pointer transition-colors ${
                        active
                          ? isLight
                            ? 'bg-sky-50 border-sky-400 text-slate-900'
                            : 'bg-[#38bdf8]/16 border-[#38bdf8]/55 text-white'
                          : 'bg-white/[0.03] hover:bg-white/[0.08] border-white/[0.09] text-[#a1a1aa]'
                      }`}
                    >
                      <div className="text-xs font-semibold">{g.label}</div>
                      <div className="text-[10px] font-mono opacity-80">{g.sub}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 3. Difficulty & Attempt Rules */}
          <div className="space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
              3. Difficulty &amp; Attempt Rules
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {diffOptions.map((d) => {
                const active = config.difficulty === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    data-sfx="custom"
                    onClick={() => {
                      playSound('uiClick');
                      updateConfig({ difficulty: d.id });
                    }}
                    className={`rounded-[8px] border p-3 text-left cursor-pointer transition-all ${
                      active
                        ? isLight
                          ? 'bg-slate-50 shadow-sm'
                          : 'bg-white/[0.08]'
                        : 'bg-white/[0.02] hover:bg-white/[0.06] border-white/[0.08]'
                    }`}
                    style={active ? { borderColor: d.accent } : undefined}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold" style={{ color: active ? d.accent : undefined }}>
                        {d.label}
                      </span>
                      {active && <Check className="w-3.5 h-3.5" style={{ color: d.accent }} />}
                    </div>
                    <p className="text-[11px] text-[#9aa5ba] mt-1 leading-snug">{d.sub}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Phase Flow & Romaji Toggles */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-white/[0.08]">
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#cfd6e3]">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={config.includeSituationPhase}
                  onChange={(e) => {
                    playSound('uiClick');
                    updateConfig({ includeSituationPhase: e.target.checked });
                  }}
                  className="accent-[#f59e0b] cursor-pointer"
                />
                <span>Phase 1: Mode 2 Situation Lock-In before Sprint</span>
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
                  <span>Show Romaji</span>
                </label>
              )}
            </div>

            <FlameButton
              text={`Start Rescue (${previewBatch.length})`}
              dataStart
              targetId="btn-launch-specialized-custom"
              targetLabel="Launch Specialized Rescue Button"
              onClick={launchRescueSession}
            />
          </div>
        </div>
      </div>
    );
  }

  const attemptsLeft = Math.max(0, maxAttempts - wrongChars.length);
  const timerPct = Math.max(0, Math.min(100, (remainingSec / durationSec) * 100));
  const timerColor = timerPct > 55 ? '#34d399' : timerPct > 25 ? '#f59e0b' : '#fb7185';

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 animate-fade-up">
      {/* Top Session HUD */}
      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-3 gap-y-2 mb-5">
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              playSound('modalClose');
              onExitToMenu();
            }}
            className="squircle-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm text-[#c5cedf] hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Main Menu
          </button>
          <button
            type="button"
            onClick={() => {
              playSound('uiClick');
              setPhase('setup');
            }}
            className="squircle-btn inline-flex items-center gap-1.5 px-2.5 py-2 text-xs text-[#a1a1aa] hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] whitespace-nowrap cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Setup
          </button>
        </div>

        <div className="order-3 sm:order-2 w-full sm:w-auto flex items-center justify-between sm:justify-center gap-2.5 text-xs sm:text-sm text-[#9aa5ba] whitespace-nowrap">
          <span className="font-semibold text-[#fbbf24]">Specialized Rescue</span>
          <span aria-hidden="true">·</span>
          <span>{phase === 'situate' ? '1. Mode 2 Situation Lock-In' : '2. Timed Sentence Sprint'}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-white">
            {(phase === 'situate' ? situateIdx : sprintIdx) + 1} / {activeQueue.length}
          </span>
          {phase === 'sprint' && (
            <span
              title={`${attemptsLeft} of ${maxAttempts} attempts remaining`}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-white/[0.10] bg-white/[0.03]"
            >
              {Array.from({ length: maxAttempts }, (_, i) => (
                <span
                  key={i}
                  className={`w-2 h-2 rounded-full transition-all ${
                    i < attemptsLeft
                      ? 'bg-[#34d399] shadow-[0_0_6px_#34d399]'
                      : 'bg-[#f43f5e]/45 scale-75'
                  }`}
                />
              ))}
            </span>
          )}
        </div>

        <div className="order-2 sm:order-3 flex items-center gap-2.5 font-mono tabular-nums text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0">
          {phase === 'sprint' ? (
            <>
              <span className="text-[#9ad8ff]">{totalPoints} pts</span>
            </>
          ) : (
            <span className="text-[#fbbf24]">{activeQueue.length} flagged</span>
          )}
        </div>
      </div>

      {/* Phase Stepper */}
      <div className="grid grid-cols-2 gap-2.5 mb-6">
        <div
          className={`rounded-[10px] px-4 py-2.5 border text-xs font-medium flex items-center justify-between ${
            phase === 'situate'
              ? 'bg-[#f59e0b]/14 border-[#f59e0b]/45 text-[#fde68a]'
              : 'bg-[#34d399]/10 border-[#34d399]/35 text-[#6ee7b7]'
          }`}
        >
          <span className="flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5" />
            1. Mode 2 Situation Anchor
          </span>
          <span className="font-mono tabular-nums">
            {phase === 'situate' ? `${situateIdx + 1}/${activeQueue.length}` : 'Locked In'}
          </span>
        </div>
        <div
          className={`rounded-[10px] px-4 py-2.5 border text-xs font-medium flex items-center justify-between ${
            phase === 'sprint'
              ? 'bg-[#38bdf8]/14 border-[#38bdf8]/50 text-[#7dd3fc]'
              : 'bg-white/[0.03] border-white/[0.07] text-[#7c869b]'
          }`}
        >
          <span className="flex items-center gap-1.5">
            <Timer className="w-3.5 h-3.5" />
            2. Timed Situational Sprint
          </span>
          <span className="font-mono tabular-nums">
            {phase === 'sprint' ? `${sprintIdx + 1}/${activeQueue.length}` : `${config.gridSize}-Tile Grid`}
          </span>
        </div>
      </div>

      {/* ================================================================= */}
      {/* PHASE 1: MODE 2 SITUATIONAL ANCHOR (ZERO MNEMONICS, ZERO GIRLS!)  */}
      {/* ================================================================= */}
      {phase === 'situate' && activeSituateKanji && activeSituateAnchor && (() => {
        const diag = getUnifiedFailureDiagnostic(progressMap[activeSituateKanji.char]);
        return (
          <div className="relative squircle-panel p-5 sm:p-7 animate-fade-up space-y-5">
            <GlowingEffect targetId="specialized-situate-panel" targetLabel="Specialized · Situation Panel" />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="font-[var(--font-display)] text-xl sm:text-2xl font-bold text-white">
                  Anchor Kanji to a Real Situation
                </h1>
                <p className="text-xs sm:text-sm text-[#9aa5ba] mt-0.5">
                  Tie 「{activeSituateKanji.char}」 directly to this real Japanese scene &amp; sentence — you&apos;ll retrieve it immediately in the timed sprint.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowRomaji((v) => !v)}
                  className="squircle-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white/[0.05] hover:bg-white/[0.10] border border-white/10 text-[#cfd6e3] cursor-pointer"
                >
                  <Languages className="w-3.5 h-3.5" />
                  Romaji {showRomaji ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  data-sfx="custom"
                  onClick={() => {
                    playSound('stageSelect');
                    setPhase('sprint');
                  }}
                  className="squircle-btn px-3.5 py-2 text-xs font-semibold text-[#fde68a] bg-[#f59e0b]/14 hover:bg-[#f59e0b]/22 border border-[#f59e0b]/35 whitespace-nowrap cursor-pointer"
                >
                  Jump to Sprint →
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Left: Live Evolving Aura 2.0 Kanji Card + Live Diagnostic Pill */}
              <div className="lg:col-span-5 flex flex-col">
                <div className="relative squircle-card bg-[#060609]/95 border border-white/[0.10] p-5 flex-1 flex flex-col items-center justify-center text-center">
                  <GlowingEffect targetId="specialized-kanji-card" targetLabel="Specialized · Kanji Monolith" />

                  <div
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[10px] font-mono font-semibold mb-2"
                    style={{
                      borderColor: `${diag.accentHex}55`,
                      backgroundColor: `${diag.accentHex}16`,
                      color: diag.accentHex,
                    }}
                  >
                    <Gauge className="w-3 h-3" />
                    <span>
                      {diag.sourceLabel} · {diag.recallPct}% recall · {diag.ewmaMisses.toFixed(1)} miss
                    </span>
                  </div>

                  <div className="text-xs text-[#8f99ad] mb-2">
                    {activeSituateKanji.category} · {activeSituateKanji.strokes} strokes · {activeSituateKanji.jlpt}
                  </div>

                  <div data-testid="specialized-correlate-kanji" className="my-1" lang="ja">
                    <AuraEvolutionCard
                      char={activeSituateKanji.char}
                      meaning={activeSituateKanji.meaning}
                      tiers={evaluateLiveKanjiAura2(activeSituateKanji.char, progressMap[activeSituateKanji.char]).tiers}
                      tuning={cardTuning}
                      width={204}
                      height={254}
                    />
                  </div>

                  <div className="font-[var(--font-display)] text-2xl font-bold text-[#fde68a] capitalize mt-3">
                    {activeSituateKanji.meaning}
                  </div>
                  {activeSituateKanji.altMeanings.length > 0 && (
                    <div className="text-xs text-[#9aa5ba] mt-0.5">
                      Nuances: {activeSituateKanji.altMeanings.slice(0, 4).join(', ')}
                    </div>
                  )}

                  <div className="mt-4 pt-3 border-t border-white/[0.08] w-full text-xs">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[#8994a9] mb-1">
                      Natural Readings
                    </div>
                    <div className="font-[var(--font-jp)] text-[#eef2f8]" lang="ja">
                      {getUnifiedReadings(activeSituateKanji, 4)
                        .map((r) => `${r} (${kanaToRomaji(r)})`)
                        .join(' · ')}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right: Uncovered Full 16:9 Scene Artwork (if matched) + Clean Sentence Only (if no picture) */}
              <FlameHoverCard
                targetId="specialized-situation-card"
                targetLabel="Specialized · Situation Scene Card"
                className="lg:col-span-7 profile2-outline-box rounded-[12px] border border-white/[0.12] overflow-hidden p-4 sm:p-5 flex flex-col justify-between gap-4"
              >
                {/* Clean, Uncovered 16:9 Scene Image — ZERO text overlays, ZERO dimming scrim! */}
                {activeSituateAnchor.sceneImageUrl && (
                  <div className="w-full aspect-[16/9] rounded-[10px] overflow-hidden border border-white/[0.12] bg-black">
                    <img
                      src={activeSituateAnchor.sceneImageUrl}
                      alt={activeSituateAnchor.situationTitle}
                      className="w-full h-full object-cover object-center"
                    />
                  </div>
                )}

                {/* Featured Word & Live Contextual Japanese Sentence (Cleanly BELOW the picture) */}
                <div
                  className={`rounded-[10px] border p-4 sm:p-5 space-y-3 ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#07070b] border-white/[0.08]'
                  }`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2.5 border-b border-white/[0.07]">
                    <div className="flex items-baseline gap-2">
                      <span
                        className={`font-[var(--font-jp)] text-xl font-bold ${
                          isLight ? 'text-slate-900' : 'text-white'
                        }`}
                        lang="ja"
                      >
                        {activeSituateAnchor.featuredWord}
                      </span>
                      <span className="font-[var(--font-jp)] text-xs text-[#9bb0d4]" lang="ja">
                        {activeSituateAnchor.featuredReading}
                      </span>
                    </div>
                    <span className="text-xs font-semibold text-[#7dd3fc]">
                      &ldquo;{activeSituateAnchor.featuredMeaning}&rdquo;
                    </span>
                  </div>

                  <JapaneseSentenceView
                    sentence={activeSituateAnchor.sentence}
                    showRomaji={showRomaji}
                    revealedChar={activeSituateKanji.char}
                    size="lg"
                  />

                  <div className="pt-2 border-t border-white/[0.06] text-xs sm:text-sm text-[#cfd6e3]">
                    {activeSituateAnchor.sentence.english}
                  </div>
                </div>
              </FlameHoverCard>
            </div>

            {/* Phase 1 Navigation */}
            <div className="pt-4 border-t border-white/[0.07] flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={situateIdx === 0}
                onClick={() => setSituateIdx((prev) => Math.max(0, prev - 1))}
                className="squircle-btn px-4 py-2.5 text-xs sm:text-sm text-[#cfd6e3] bg-white/[0.05] hover:bg-white/[0.1] disabled:opacity-30 border border-white/10 whitespace-nowrap cursor-pointer"
              >
                Previous
              </button>

              <div className="flex items-center gap-1.5" aria-hidden="true">
                {activeQueue.map((k, i) => (
                  <span
                    key={k.char}
                    className={`h-1.5 rounded-full transition-all ${
                      i === situateIdx
                        ? 'w-6 bg-[#f59e0b]'
                        : i < situateIdx
                          ? 'w-2 bg-[#34d399]'
                          : 'w-2 bg-white/15'
                    }`}
                  />
                ))}
              </div>

              {situateIdx + 1 < activeQueue.length ? (
                <FlameInteractiveTile
                  pill
                  track2D={false}
                  targetId="specialized-next-situation-btn"
                  targetLabel="Specialized · Next Situation"
                  onClick={() => setSituateIdx((prev) => prev + 1)}
                  wrapperClassName="shrink-0"
                  className="px-5 py-2.5 text-xs sm:text-sm font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer"
                >
                  <span>Next Situation</span>
                  <ArrowRight className="w-4 h-4" />
                </FlameInteractiveTile>
              ) : (
                <FlameInteractiveTile
                  pill
                  track2D={false}
                  data-testid="start-sprint-btn"
                  data-sfx="custom"
                  targetId="specialized-start-sprint-btn"
                  targetLabel="Specialized · Start Sprint"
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

      {/* ================================================================= */}
      {/* PHASE 2: TIMED SITUATIONAL SENTENCE SPRINT (2D HOVER-LIGHT GRID!) */}
      {/* ================================================================= */}
      {phase === 'sprint' && activeSprintKanji && activeSprintAnchor && (
        <div className="space-y-5 animate-fade-up">
          {/* Situational Prompt & Countdown Panel — Full Uncovered 16:9 Image Side-by-Side (or Sentence Only if No Picture) */}
          <div className="relative squircle-panel p-5 sm:p-6 overflow-visible space-y-4">
            <GlowingEffect targetId="specialized-sprint-sentence" targetLabel="Specialized · Sprint Sentence" />

            {/* Clean Top Bar: Target Meaning + Flow + Romaji + Timer (Completely Outside the Image!) */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 text-xs sm:text-sm text-[#9aa5ba]">
                <span>
                  Lock in{' '}
                  <strong className="capitalize text-white">
                    &ldquo;{activeSprintKanji.meaning}&rdquo;
                  </strong>
                </span>
                {combo >= 2 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#f97316]/20 border border-[#f97316]/45 text-[#fdba74]">
                    <Flame className="w-3 h-3" />
                    {combo}× Flow
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {config.difficulty !== 'blitz' && (
                  <button
                    type="button"
                    onClick={() => setShowRomaji((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono bg-white/[0.05] hover:bg-white/[0.10] border border-white/12 text-[#cfd6e3] cursor-pointer"
                  >
                    <Languages className="w-3 h-3" />
                    {showRomaji ? 'Romaji ON' : 'Romaji OFF'}
                  </button>
                )}
                <div
                  data-testid="sprint-timer"
                  className="font-mono tabular-nums text-xs sm:text-sm font-bold flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/50 border border-white/15"
                  style={{ color: timerColor }}
                >
                  <Timer className="w-3.5 h-3.5" />
                  {remainingSec.toFixed(1)}s
                </div>
              </div>
            </div>

            {/* Smooth Countdown Bar */}
            <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
              <div
                className="h-full rounded-full transition-[width] duration-75 ease-linear"
                style={{
                  width: `${timerPct}%`,
                  background: `linear-gradient(90deg, ${timerColor}, #fde047)`,
                }}
              />
            </div>

            {/* Content Row: Full Uncropped 16:9 Scene Image (ZERO text on image!) + Blanked Sentence */}
            <div
              className={
                activeSprintAnchor.sceneImageUrl
                  ? 'grid grid-cols-1 lg:grid-cols-12 gap-4 items-center'
                  : ''
              }
            >
              {activeSprintAnchor.sceneImageUrl && (
                <div className="lg:col-span-5 w-full aspect-[16/9] rounded-[10px] overflow-hidden border border-white/[0.12] bg-black">
                  <img
                    src={activeSprintAnchor.sceneImageUrl}
                    alt={activeSprintAnchor.situationTitle}
                    className="w-full h-full object-cover object-center"
                  />
                </div>
              )}

              <div
                className={`${
                  activeSprintAnchor.sceneImageUrl ? 'lg:col-span-7' : ''
                } py-5 px-5 rounded-[12px] border transition-colors ${
                  resolved && !resolved.evaluation.lost
                    ? 'bg-[#2ec486]/[0.08] border-[#2ec486]/45 animate-spring-reward'
                    : resolved?.evaluation.lost
                      ? 'bg-[#f43f5e]/[0.08] border-[#f43f5e]/40'
                      : isLight
                        ? 'bg-slate-50 border-slate-200'
                        : 'bg-[#07070b]/95 border-white/[0.08]'
                }`}
              >
                <JapaneseSentenceView
                  sentence={activeSprintAnchor.sentence}
                  showRomaji={showRomaji}
                  revealedChar={resolved ? activeSprintKanji.char : null}
                  size="lg"
                />
                <div className="mt-3 pt-2.5 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-[#c5cedf]">{activeSprintAnchor.sentence.english}</span>
                  {wrongChars.length > 0 && !resolved && (
                    <span className="text-[#fde68a] font-mono">
                      Clue: {activeSprintAnchor.featuredReading} — {activeSprintAnchor.featuredMeaning}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Live Aura 2.0 Evolution Banner */}
            {evolutionEvent && (
              <div
                data-testid="specialized-evolution-banner"
                className="rounded-[10px] bg-[#07070b]/95 border px-3.5 py-2.5 flex items-center gap-2.5 animate-spring-reward"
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

          {/* 10- or 12-Tile 2D Hover-Light Kanji Grid */}
          <div className="relative squircle-panel p-5 sm:p-6">
            <GlowingEffect targetId="specialized-grid-panel" targetLabel="Specialized · Kanji Grid Panel" />

            <div className="flex items-center justify-between text-xs text-[#9aa5ba] mb-3.5">
              <span>
                Tap the matching Kanji cleanly ({config.gridSize} tiles · {attemptsLeft}/{maxAttempts} attempts)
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
              aria-label="Specialized lesson kanji grid"
            >
              {sprintGrid.map((opt) => {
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
                  stateClasses = 'bg-[#f43f5e]/12 border-[#f43f5e]/35 text-[#fda4af] opacity-45';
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
                    targetLabel="Specialized · Kanji Tile"
                    disabled={isDisabled}
                    onClick={(e) => handleTapTile(opt, e)}
                    aria-label={`Select Kanji ${opt.char}`}
                    data-target={isTarget ? 'true' : 'false'}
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
                    {isSolvedTarget && (
                      <span className="relative z-10 text-[11px] font-medium capitalize opacity-90">
                        {opt.meaning}
                      </span>
                    )}
                  </FlameInteractiveTile>
                );
              })}
            </div>
          </div>

          {/* Resolution Bar & Next CTA */}
          {resolved && (
            <div className="relative squircle-panel p-5 animate-pop flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <GlowingEffect targetId="specialized-result-card" targetLabel="Specialized · Result Card" />

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`font-[var(--font-display)] text-lg font-bold ${
                      resolved.evaluation.lost ? 'text-[#fb7185]' : 'text-[#6ee7b7]'
                    }`}
                  >
                    {resolved.evaluation.label}
                  </span>
                  <span aria-hidden="true" className="text-[#6d7688]">·</span>
                  <span className="font-mono tabular-nums text-sm font-semibold text-[#9ad8ff]">
                    {resolved.evaluation.totalScore} pts
                  </span>
                  {resolved.evaluation.speedBonus > 0 && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#38bdf8]/16 border border-[#38bdf8]/40 text-[#7dd3fc]">
                      <Zap className="w-3 h-3" />
                      +{resolved.evaluation.speedBonus} Speed
                    </span>
                  )}
                </div>
                <div className="text-sm font-[var(--font-jp)] text-white mt-1" lang="ja">
                  {activeSprintAnchor.sentence.fullJapanese}{' '}
                  <span className="text-xs text-[#9bb0d4] ml-1.5">
                    ({activeSprintAnchor.sentence.fullHiragana})
                  </span>
                </div>
                <div className="text-xs text-[#9aa5ba] mt-0.5">
                  {activeSprintAnchor.sentence.english} ·{' '}
                  {resolved.evaluation.lost
                    ? 'Kept flagged in FSRS rescue queue'
                    : 'Mode 1 & Mode 2 struggle status repaired!'}
                </div>
              </div>

              <FlameInteractiveTile
                pill
                track2D={false}
                data-sfx="custom"
                targetId="specialized-next-btn"
                targetLabel="Specialized · Next Button"
                onClick={handleNextSprintCard}
                wrapperClassName="shrink-0"
                className="px-6 py-3 text-xs sm:text-sm font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer"
              >
                <span>
                  {sprintIdx + 1 >= activeQueue.length ? 'Finish & View S–F Report' : 'Next Situation'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </FlameInteractiveTile>
            </div>
          )}

          {/* Post-Card Ask-AI.RI inside Rescue Sprint Resolution */}
          {resolved && (
            <AiriPostCardAsk
              kanji={activeSprintKanji}
              progress={progressMap[activeSprintKanji.char]}
              mode2WordMemory={mode2WordMemory}
              savedNotes={savedAiriNotes}
              onToggleSaveNote={onToggleSaveNote}
              compact
              roundSummary={{
                mode: 'Specialized Redemption Crucible',
                outcomeLabel: resolved.evaluation.label,
                wrongChoices: wrongChars,
              }}
            />
          )}
        </div>
      )}

      {/* Project AI.RI Rescue Companion across Situate & Sprint */}
      {airiSpeech && (
        <div className="mt-5">
          <AiriCompanion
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
              phase === 'situate'
                ? `Anchor ${situateIdx + 1}/${activeQueue.length}`
                : `Rescue ${sprintIdx + 1}/${activeQueue.length}`
            }
            hintsAllowed={false}
            resolved={Boolean(resolved)}
            sessionCount={sessionCount}
            onOpenSessionHistory={onOpenSessionHistory}
          />
        </div>
      )}
    </div>
  );
}
