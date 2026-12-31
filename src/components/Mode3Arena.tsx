import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  PenTool,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { KANJI_BY_STAGE, STAGE_METADATA } from '../data/kanjiCatalog';
import { getUnifiedReadings } from '../data/sentenceEngine';
import {
  resolveSharedCastEncounters,
  type AiriSpeechPacket,
} from '../engine/airiFormula';
import {
  AIRI_MODE3_PHASE_POOLS,
  type AiriVoiceLine,
  getAiriVoiceLineLead,
  pickFreshAiriVoiceLine,
} from '../engine/airiLivingVoices';
import {
  getAiriMoodVoiceEmotion,
  sanitizeJpLeadForSpeech,
} from '../engine/airiVoiceDirector';
import { speakAiriVoice } from '../utils/japaneseSpeech';
import { summarizeTargetPosTags } from '../engine/airi/airiTacticalEconomy';
import { buildMode3Trial } from '../engine/scheduler';
import { evaluateMode3Score, Mode3Evaluation } from '../engine/scoring';
import { playSound } from '../engine/soundEngine';
import {
  AiriMemoryProfile,
  AiriOutfitId,
  KanjiEntry,
  KanjiProgress,
  Mode2WordMemory,
  RoundResultItem,
  SavedAiriNote,
  StageNumber,
} from '../types/kanji';
import { kanaToRomaji } from '../utils/japanese';
import { evaluateLiveKanjiAura2, loadAura2CardTuning } from '../engine/aura2Engine';
import { AiriCompanion } from './ui/AiriCompanion';
import { AiriPostCardAsk } from './ui/AiriPostCardAsk';
import { AuraEvolutionCard } from './ui/AuraEvolutionCard';
import { StrokePracticePad } from './StrokePracticePad';
import { useLeaveExercise } from './ui/LeaveExerciseDialog';

interface Mode3ArenaProps {
  stage: StageNumber;
  queue: KanjiEntry[];
  progressMap: Record<string, KanjiProgress>;
  airiMemory?: AiriMemoryProfile;
  mode2WordMemory?: Record<string, Mode2WordMemory>;
  savedAiriNotes?: SavedAiriNote[];
  sessionCount?: number;
  onSelectAiriOutfit?: (outfit: AiriOutfitId) => void;
  onToggleSaveNote?: (
    note: Omit<SavedAiriNote, 'id' | 'savedAt'> & { id?: string }
  ) => void;
  onOpenSessionHistory?: () => void;
  onRecordMastery: (params: {
    char: string;
    score: number;
    masteryEarned: boolean;
  }) => void;
  onRecordWritingOutcome?: (params: {
    char: string;
    avgAccuracy: number;
    mistakes: number;
    strictness: 'guided' | 'ghost' | 'start_dot' | 'blind';
    xpEarned: number;
    isClean: boolean;
    sessionKind?: 'practice_drill' | 'blind_exam';
    examPromptType?: 'meaning' | 'hiragana';
    examPassed?: boolean;
  }) => void;
  onFinishSession: (results: RoundResultItem[]) => void;
  onBack: () => void;
  onExitToMenu: () => void;
}

type TrialPhase = 'reading' | 'stroke' | 'synthesis' | 'result';

/**
 * Mode 3: Kiwami Mastery Trial (極・習得)
 * 3-Phase Mastery Gauntlet testing:
 * 1. Reading Shift — switch accurately between distinct pronunciations in real Japanese sentences
 * 2. Stroke Craft — draw the kanji cleanly matching its true stroke count
 * 3. Zero-Aid Synthesis — rapid no-romaji, no-hint contextual nuance verification
 */
export function Mode3Arena({
  stage,
  queue,
  progressMap,
  airiMemory,
  mode2WordMemory,
  savedAiriNotes = [],
  sessionCount = 0,
  onSelectAiriOutfit,
  onToggleSaveNote,
  onOpenSessionHistory,
  onRecordMastery,
  onRecordWritingOutcome,
  onFinishSession,
  onBack,
  onExitToMenu,
}: Mode3ArenaProps) {
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<RoundResultItem[]>([]);

  // Per-kanji trial phases
  const [phase, setPhase] = useState<TrialPhase>('reading');
  const { requestLeave, leaveDialog } = useLeaveExercise(phase !== 'result' || index + 1 < queue.length);
  const [readingIdx, setReadingIdx] = useState(0);
  const [readingWrongIds, setReadingWrongIds] = useState<string[]>([]);
  const [readingFirstTryCount, setReadingFirstTryCount] = useState(0);
  const [readingTotalMistakes, setReadingTotalMistakes] = useState(0);

  const [strokeStats, setStrokeStats] = useState<{ strokeCount: number; usedGhost: boolean; totalStrokes?: number; isComplete?: boolean; avgAccuracy?: number }>({
    strokeCount: 0,
    usedGhost: false,
  });

  const [synthesisWrongIdx, setSynthesisWrongIdx] = useState<number[]>([]);
  const [evaluation, setEvaluation] = useState<Mode3Evaluation | null>(null);

  // Live Project AI.RI Mode 3 Kiwami Mastery Companion (instant offline!)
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

  const currentKanji = queue[index];
  const stageMeta = STAGE_METADATA[stage];
  const stagePool = KANJI_BY_STAGE[stage];

  const trial = useMemo(() => {
    if (!currentKanji) return null;
    return buildMode3Trial(currentKanji, stagePool);
  }, [currentKanji, stagePool]);

  // Phase-aware kanji-grounded commentary on every kanji & trial transition
  useEffect(() => {
    if (!currentKanji) return;
    const readings = getUnifiedReadings(currentKanji, 4);
    const posSummary = summarizeTargetPosTags(currentKanji.allMeanings.slice(0, 3), currentKanji);
    const sharedCastList = resolveSharedCastEncounters(
      currentKanji,
      progressMap[currentKanji.char],
      mode2WordMemory
    );
    const sharedCast = sharedCastList[0] ?? null;
    const ex0 = currentKanji.examples[0];
    const ex1 = currentKanji.examples[1];
    const castClause = sharedCast
      ? ` You already handled it with ${sharedCast.heroineName} in 「${sharedCast.words[0]?.word ?? ex0.word}」.`
      : '';

    if (phase === 'reading') {
      const readingCountNote =
        readings.length >= 2
          ? `It shifts across ${readings.length} readings here, so let the compound around 「${currentKanji.char}」 decide which pronunciation locks in.`
          : `Anchor the spoken reading of 「${currentKanji.char}」 cleanly inside the full sentence.`;
      const line = pickFreshAiriVoiceLine('m3_reading', AIRI_MODE3_PHASE_POOLS.reading);
      pushAiri({
        mood: sharedCast ? 'shared_memory' : 'crucible_stance',
        archetype: 'origami',
        tag: `Kiwami · Reading Shift`,
        contextClass: 'steady_climb',
        jpLead: getAiriVoiceLineLead(line),
        enBody: `Kiwami Trial on 「${currentKanji.char}」 (${currentKanji.meaning}). ${readingCountNote}${castClause}`,
      }, line);
    } else if (phase === 'stroke') {
      const line = pickFreshAiriVoiceLine('m3_stroke', AIRI_MODE3_PHASE_POOLS.stroke);
      pushAiri({
        mood: 'aura_focus',
        archetype: 'mashiro',
        tag: `Kiwami · Stroke Craft`,
        contextClass: 'steady_climb',
        jpLead: getAiriVoiceLineLead(line),
        enBody: `Hold the whole silhouette of 「${currentKanji.char}」 (${currentKanji.meaning}) in your mind, not just isolated lines. Keep the guide off for an independent seal attempt.`,
      }, line);
    } else if (phase === 'synthesis') {
      const pairNote =
        ex0 && ex1 && ex0.word !== ex1.word
          ? ` Think of how 「${currentKanji.char}」 carries its sense inside real compounds like 「${ex0.word}」 or 「${ex1.word}」.`
          : '';
      const line = pickFreshAiriVoiceLine('m3_synthesis', AIRI_MODE3_PHASE_POOLS.synthesis);
      pushAiri({
        mood: 'tactical_alert',
        archetype: 'origami',
        tag: `Kiwami · Zero-Aid Final`,
        contextClass: 'steady_climb',
        jpLead: getAiriVoiceLineLead(line),
        enBody: `Zero-aid synthesis for 「${currentKanji.char}」. ${posSummary.summaryLine}${pairNote} No romaji, no hints.`,
      }, line);
    }
  }, [currentKanji, index, phase, mode2WordMemory, pushAiri]);

  const handleStrokeStatsChange = useCallback(
    (stats: { strokeCount: number; usedGhost: boolean; totalStrokes?: number; isComplete?: boolean; avgAccuracy?: number }) => {
      setStrokeStats(stats);
    },
    []
  );

  const resetTrial = () => {
    setPhase('reading');
    setReadingIdx(0);
    setReadingWrongIds([]);
    setReadingFirstTryCount(0);
    setReadingTotalMistakes(0);
    setStrokeStats({ strokeCount: 0, usedGhost: false });
    setSynthesisWrongIdx([]);
    setEvaluation(null);
  };

  if (!currentKanji || !trial) return null;

  const activeReadingPrompt = trial.readingPrompts[readingIdx];

  const clearActiveFocus = () => {
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const handleSelectReading = (option: string) => {
    if (readingWrongIds.includes(option)) return;
    if (option === activeReadingPrompt.correctReading) {
      const wasFirstTry = readingWrongIds.length === 0;
      playSound(wasFirstTry ? 'perfect' : 'correct');
      const nextFirstTry = readingFirstTryCount + (wasFirstTry ? 1 : 0);
      setReadingFirstTryCount(nextFirstTry);
      setReadingWrongIds([]);
      clearActiveFocus();

      if (readingIdx + 1 < trial.readingPrompts.length) {
        setReadingIdx((prev) => prev + 1);
        const line = pickFreshAiriVoiceLine('m3_reading_locked', AIRI_MODE3_PHASE_POOLS.readingLocked);
        pushAiri({
          mood: wasFirstTry ? 'quiet_approve' : 'thinking_scan',
          archetype: 'origami',
          tag: 'Reading Locked',
          contextClass: 'steady_climb',
          jpLead: getAiriVoiceLineLead(line),
          enBody: `Locked 「${option}」 for 「${currentKanji.char}」. Now check the next sentence; the reading shifts with the compound.`,
          reactionOutcome: 'correct',
        }, line);
      } else {
        setPhase('stroke');
      }
    } else {
      playSound('wrong');
      setReadingWrongIds((prev) => [...prev, option]);
      setReadingTotalMistakes((prev) => prev + 1);
      const line = pickFreshAiriVoiceLine('m3_reading_wrong', AIRI_MODE3_PHASE_POOLS.readingWrong);
      pushAiri({
        mood: 'deadpan_tease',
        archetype: 'tsukiko',
        tag: 'Reading Mismatch',
        contextClass: 'fast_slip_repeat',
        jpLead: getAiriVoiceLineLead(line),
        enBody: `「${option}」 does not fit 「${activeReadingPrompt.sentence.featuredWord}」 here. Look at the whole word clue "${activeReadingPrompt.sentence.featuredWordEnglish}" before picking again.`,
        reactionOutcome: 'wrong',
      }, line);
    }
  };

  const verifiedDrawing = strokeStats.isComplete && (strokeStats.avgAccuracy ?? 0) > 0;
  const handleConfirmStrokes = () => {
    if (!strokeStats.isComplete) return;
    clearActiveFocus();
    setPhase('synthesis');
  };

  const handleSelectSynthesis = (choiceIdx: number, isCorrect: boolean) => {
    if (synthesisWrongIdx.includes(choiceIdx)) return;
    if (isCorrect) {
      const synthesisFirstTry = synthesisWrongIdx.length === 0;
      const strokeDelta = Math.abs(strokeStats.strokeCount - (strokeStats.totalStrokes ?? currentKanji.strokes));
      const evalResult = evaluateMode3Score({
        readingFirstTryCount,
        totalReadingPrompts: trial.readingPrompts.length,
        readingMistakes: readingTotalMistakes,
        strokeDelta,
        usedGhostGuide: strokeStats.usedGhost || !verifiedDrawing,
        synthesisCorrect: synthesisFirstTry,
      });

      clearActiveFocus();
      setEvaluation(evalResult);
      setPhase('result');
      playSound(evalResult.masteryEarned ? 'kiwamiSealUnlock' : 'roundLost');
      const line = evalResult.masteryEarned
        ? pickFreshAiriVoiceLine('m3_sealed', AIRI_MODE3_PHASE_POOLS.sealed)
        : pickFreshAiriVoiceLine('m3_missed', AIRI_MODE3_PHASE_POOLS.missed);
      pushAiri({
        mood: evalResult.masteryEarned ? 'sparkle_surge' : 'solemn_vow',
        archetype: evalResult.masteryEarned ? 'rei' : 'kanade',
        tag: evalResult.masteryEarned ? 'Kiwami Seal 「極」' : 'Threshold Missed',
        contextClass: evalResult.masteryEarned ? 'steady_climb' : 'recurring_leech',
        jpLead: getAiriVoiceLineLead(line),
        enBody: evalResult.masteryEarned
          ? `「${currentKanji.char}」 (${currentKanji.meaning}) cleared Kiwami at ${evalResult.score}/100. Readings ${evalResult.readingPoints}/50, strokes ${evalResult.strokePoints}/20, synthesis ${evalResult.synthesisPoints}/30. Permanently sealed.`
          : `Scored ${evalResult.score}/100 on 「${currentKanji.char}」. The seal needs 85 points, a complete verified drawing without a guide, and first-try synthesis.`,
        reactionOutcome: evalResult.masteryEarned ? 'correct' : 'wrong',
      }, line);

      onRecordMastery({
        char: currentKanji.char,
        score: evalResult.score,
        masteryEarned: evalResult.masteryEarned,
      });

      setResults((prev) => [
        ...prev,
        {
          kanji: currentKanji,
          score: evalResult.score,
          maxScore: evalResult.maxScore,
          ratingLabel: evalResult.label,
          wrongAttempts: readingTotalMistakes + synthesisWrongIdx.length,
          hintsUsed: strokeStats.usedGhost ? 1 : 0,
          skipped: false,
          detailNote: evalResult.masteryEarned ? 'Kiwami Seal 「極」 Earned' : 'Seal requires 85 points, unguided writing and first-try synthesis',
        },
      ]);
    } else {
      playSound('wrong');
      setSynthesisWrongIdx((prev) => [...prev, choiceIdx]);
      const line = pickFreshAiriVoiceLine('m3_synth_wrong', AIRI_MODE3_PHASE_POOLS.synthesisWrong);
      pushAiri({
        mood: 'tactical_alert',
        archetype: 'origami',
        tag: 'Synthesis Slip',
        contextClass: 'fast_slip_repeat',
        jpLead: getAiriVoiceLineLead(line),
        enBody: `That option misses the tone of the sentence. Re-read the phrase surrounding 「${currentKanji.char}」 and check how the action lands.`,
        reactionOutcome: 'wrong',
      }, line);
    }
  };

  const handleNextKanji = () => {
    clearActiveFocus();
    if (index + 1 >= queue.length) {
      onFinishSession(results);
    } else {
      setIndex((prev) => prev + 1);
      resetTrial();
    }
  };

  const phases: Array<{ id: TrialPhase; label: string; shortLabel: string }> = [
    { id: 'reading', label: '1. Reading Shift', shortLabel: '1. Reading' },
    { id: 'stroke', label: '2. Stroke Craft', shortLabel: '2. Strokes' },
    { id: 'synthesis', label: '3. Zero-Aid Synthesis', shortLabel: '3. Synthesis' },
  ];

  const currentPhaseRank =
    phase === 'reading' ? 0 : phase === 'stroke' ? 1 : phase === 'synthesis' ? 2 : 3;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 animate-fade-up">
      {leaveDialog}
      {/* Top HUD */}
      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 sm:gap-4 mb-5">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => requestLeave(onBack, 'the previous screen')} className="squircle-btn inline-flex items-center gap-2 border border-white/[0.08] bg-white/[0.04] px-3 py-2 text-xs text-[#c5cedf] hover:text-white cursor-pointer">
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
          <button type="button" onClick={() => requestLeave(onExitToMenu, 'the Hub')} className="squircle-btn border border-white/[0.08] bg-white/[0.04] px-3 py-2 text-xs text-[#c5cedf] hover:text-white cursor-pointer">
            Exit to Hub
          </button>
        </div>

        <div className="order-3 sm:order-2 w-full sm:w-auto min-w-0 flex items-center justify-center gap-2 sm:gap-3 text-xs sm:text-sm text-[#9aa5ba]">
          <span className="font-medium text-[#d9a441] truncate">{stageMeta.title}</span>
          <span aria-hidden="true" className="hidden sm:inline shrink-0">·</span>
          <span className="hidden sm:inline shrink-0">Mode 3: Kiwami Mastery</span>
          <span aria-hidden="true" className="shrink-0">·</span>
          <span className="font-mono tabular-nums text-white whitespace-nowrap shrink-0">
            Trial {index + 1} / {queue.length}
          </span>
        </div>

        <div className="order-2 sm:order-3 font-mono text-xs text-[#d9a441] whitespace-nowrap shrink-0">
          極・MASTER
        </div>
      </div>

      {/* 3-Phase Step Rail */}
      <div className="grid grid-cols-3 gap-2 sm:gap-2.5 mb-7">
        {phases.map((p, idx) => {
          const isActive = idx === currentPhaseRank;
          const isDone = idx < currentPhaseRank;
          return (
            <div
              key={p.id}
              className={`rounded-[14px] px-2.5 sm:px-3.5 py-2.5 border text-[11px] sm:text-xs font-medium flex items-center justify-between gap-1 transition-colors min-w-0 ${
                isActive
                  ? 'bg-[#d9a441]/14 border-[#d9a441]/50 text-[#f2cf7c]'
                  : isDone
                    ? 'bg-[#2ec486]/10 border-[#2ec486]/30 text-[#7cebb9]'
                    : 'bg-white/[0.03] border-white/[0.07] text-[#7c869b]'
              }`}
            >
              <span className="sm:hidden truncate">{p.shortLabel}</span>
              <span className="hidden sm:inline truncate">{p.label}</span>
              {isDone && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
            </div>
          );
        })}
      </div>

      {/* PHASE 1: READING SHIFT */}
      {phase === 'reading' && activeReadingPrompt && (
        <div className="squircle-panel p-6 sm:p-8 animate-fade-up">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="font-[var(--font-display)] text-xl font-semibold text-white">
                Pronunciation Shift ({readingIdx + 1} / {trial.readingPrompts.length})
              </h2>
              <p className="text-xs text-[#9aa5ba] mt-1">
                Identify the exact hiragana reading of 「{currentKanji.char}」 inside this Japanese sentence
              </p>
            </div>
            <div className="font-[var(--font-kanji)] text-4xl text-[#d9a441]" lang="ja">
              {currentKanji.char}
            </div>
          </div>

          <div className="p-5 sm:p-6 rounded-[20px] bg-[#0e1118] border border-white/[0.07] mb-6">
            <div className="text-2xl sm:text-3xl font-[var(--font-jp)] text-white leading-relaxed" lang="ja">
              {activeReadingPrompt.sentence.fullJapanese.split(currentKanji.char).map((part, pIdx, arr) => (
                <span key={pIdx}>
                  {part}
                  {pIdx < arr.length - 1 && (
                    <span className="mx-0.5 px-1.5 py-0.5 rounded-lg bg-[#d9a441]/20 border border-[#d9a441]/50 text-[#f5d280] font-[var(--font-kanji)]">
                      {currentKanji.char}
                    </span>
                  )}
                </span>
              ))}
            </div>
            <div className="text-xs text-[#8f99ad] mt-3">
              Context clue: {activeReadingPrompt.sentence.featuredWord} · &ldquo;
              {activeReadingPrompt.sentence.featuredWordEnglish}&rdquo;
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3" role="group" aria-label="Pronunciation choices">
            {activeReadingPrompt.options.map((opt) => {
              const isWrong = readingWrongIds.includes(opt);
              return (
                <button
                  key={`${phase}-${index}-${readingIdx}-${opt}`}
                  type="button"
                  disabled={isWrong}
                  onClick={() => handleSelectReading(opt)}
                  className={`squircle-btn min-h-[60px] px-4 py-3 border text-center flex flex-col items-center justify-center gap-0.5 cursor-pointer disabled:cursor-default ${
                    isWrong
                      ? 'bg-[#f06464]/10 border-[#f06464]/35 text-[#e49696] opacity-50'
                      : 'bg-[#171b24] hover:bg-[#202736] border-white/[0.09] hover:border-[#d9a441]/45 text-white'
                  }`}
                >
                  <span className="text-xl font-[var(--font-jp)] font-medium" lang="ja">
                    {opt}
                  </span>
                  <span className="text-xs font-mono text-[#8d98ad]">
                    {isWrong ? 'Incorrect' : kanaToRomaji(opt)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* PHASE 2: STROKE CRAFT */}
      {phase === 'stroke' && (
        <div className="squircle-panel p-6 sm:p-8 animate-fade-up">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-[var(--font-display)] text-xl font-semibold text-white flex items-center gap-2">
                <PenTool className="w-5 h-5 text-[#d9a441]" />
                Stroke Craft Calibration
              </h2>
              <p className="text-xs sm:text-sm text-[#9aa5ba] mt-1">
                Draw 「<span className="text-white font-[var(--font-jp)]">{currentKanji.char}</span>」 ({currentKanji.meaning}) in{' '}
                <span className="font-mono text-white">{currentKanji.strokes}</span> strokes. Finish every stroke. Using a guide makes this a practice attempt.
              </p>
            </div>
          </div>

          <div className="flex flex-col items-center">
            <StrokePracticePad
              kanjiChar={currentKanji.char}
              targetStrokes={currentKanji.strokes}
              initialShowGhost={false}
              strictness="blind"
              auraAccentHex="#d9a441"
              auraSecondaryHex="#fef08a"
              auraTier={3}
              onStrokeStatsChange={handleStrokeStatsChange}
              onComplete={(summary) => {
                const blindPass = !summary.usedGhost && summary.mistakes <= 2;
                onRecordWritingOutcome?.({
                  char: summary.kanjiChar,
                  avgAccuracy: summary.avgAccuracy,
                  mistakes: summary.mistakes,
                  strictness: summary.usedGhost ? 'guided' : 'blind',
                  xpEarned: summary.usedGhost ? 20 : 42,
                  isClean: summary.mistakes === 0 && summary.avgAccuracy >= 76,
                  sessionKind: summary.usedGhost ? 'practice_drill' : 'blind_exam',
                  examPromptType: 'meaning',
                  examPassed: blindPass,
                });
              }}
            />

            <button
              type="button"
              onClick={handleConfirmStrokes}
              disabled={!strokeStats.isComplete}
              className="squircle-btn mt-6 px-8 py-3.5 font-[var(--font-display)] font-semibold text-sm text-[#0c0e14] bg-gradient-to-r from-[#d9a441] to-[#ebc06a] hover:brightness-105 disabled:opacity-35 inline-flex items-center gap-2"
            >
              {!strokeStats.isComplete ? 'Complete the drawing' : strokeStats.usedGhost || !verifiedDrawing ? 'Continue as practice' : 'Lock Strokes & Continue'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* PHASE 3: ZERO-AID SYNTHESIS */}
      {phase === 'synthesis' && (
        <div className="squircle-panel p-6 sm:p-8 animate-fade-up">
          <div className="flex items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="font-[var(--font-display)] text-xl font-semibold text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#d9a441]" />
                Zero-Aid Nuance Synthesis
              </h2>
              <p className="text-xs text-[#9aa5ba] mt-1">
                No romaji, no hints — verify the exact meaning of 「{currentKanji.char}」 in this full Japanese sentence
              </p>
            </div>
          </div>

          <div className="p-5 sm:p-6 rounded-[20px] bg-[#0e1118] border border-white/[0.07] mb-6">
            <div className="text-2xl sm:text-3xl font-[var(--font-jp)] text-white leading-relaxed" lang="ja">
              {trial.synthesisSentence.fullJapanese}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            {trial.synthesisChoices.map((choice, cIdx) => {
              const isWrong = synthesisWrongIdx.includes(cIdx);
              return (
                <button
                  key={`${phase}-${index}-${cIdx}-${choice.label}`}
                  type="button"
                  disabled={isWrong}
                  onClick={() => handleSelectSynthesis(cIdx, choice.isCorrect)}
                  className={`squircle-btn min-h-[54px] px-4 py-3 border text-left flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default ${
                    isWrong
                      ? 'bg-[#f06464]/10 border-[#f06464]/35 text-[#e49696] opacity-55'
                      : 'bg-[#171b24] hover:bg-[#202736] border-white/[0.09] hover:border-[#d9a441]/45 text-[#eef2f8]'
                  }`}
                >
                  <span className="text-sm sm:text-base font-medium">{choice.label}</span>
                  {isWrong && <XCircle className="w-4 h-4 text-[#f06464] shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* RESULT PHASE: KIWAMI SEAL */}
      {phase === 'result' && evaluation && (
        <div className="squircle-panel p-6 sm:p-8 animate-pop text-center">
          <div className="inline-flex flex-col items-center mb-5">
            <div className="mb-4">
              <AuraEvolutionCard
                char={currentKanji.char}
                meaning={currentKanji.meaning}
                tiers={evaluateLiveKanjiAura2(currentKanji.char, progressMap[currentKanji.char]).tiers}
                tuning={loadAura2CardTuning()}
                upgradeBurstKey={evaluation.masteryEarned ? index + 1 : 0}
                width={264}
                height={330}
              />
            </div>
            <div className="flex items-center gap-2 text-lg font-[var(--font-display)] font-semibold text-white">
              {evaluation.masteryEarned && <Award className="w-5 h-5 text-[#d9a441]" />}
              <span>{evaluation.label}</span>
              <span aria-hidden="true" className="text-[#6d7688]">·</span>
              <span className="font-mono tabular-nums text-[#d9a441]">{evaluation.score} / 100</span>
            </div>
            <p className="text-sm text-[#9aa5ba] mt-1">
              {evaluation.masteryEarned
                ? `Kiwami Seal 「極」 permanently stamped for 「${currentKanji.char}」 (${currentKanji.meaning}).`
                : 'Earn 85 points with a complete unguided drawing and first-try synthesis for the Kiwami Seal.'}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 max-w-lg mx-auto mb-6">
            <div className="rounded-[16px] bg-[#11151e] border border-white/[0.06] p-3.5">
              <div className="text-xs text-[#8994a9]">Readings</div>
              <div className="font-mono tabular-nums text-lg font-semibold text-white mt-1">
                {evaluation.readingPoints} / 50
              </div>
            </div>
            <div className="rounded-[16px] bg-[#11151e] border border-white/[0.06] p-3.5">
              <div className="text-xs text-[#8994a9]">Stroke Craft</div>
              <div className="font-mono tabular-nums text-lg font-semibold text-white mt-1">
                {evaluation.strokePoints} / 20
              </div>
            </div>
            <div className="rounded-[16px] bg-[#11151e] border border-white/[0.06] p-3.5">
              <div className="text-xs text-[#8994a9]">Synthesis</div>
              <div className="font-mono tabular-nums text-lg font-semibold text-white mt-1">
                {evaluation.synthesisPoints} / 30
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleNextKanji}
            className="squircle-btn px-8 py-3.5 font-[var(--font-display)] font-semibold text-sm text-[#0c0e14] bg-gradient-to-r from-[#d9a441] to-[#ebc06a] hover:brightness-105 inline-flex items-center gap-2 cursor-pointer"
          >
            {index + 1 >= queue.length ? 'Complete Mastery Session' : 'Next Mastery Kanji'}
            <ArrowRight className="w-4 h-4" />
          </button>

          <div className="mt-6 text-left">
            <AiriPostCardAsk
              kanji={currentKanji}
              progress={progressMap[currentKanji.char]}
              mode2WordMemory={mode2WordMemory}
              savedNotes={savedAiriNotes}
              onToggleSaveNote={onToggleSaveNote}
              compact
              roundSummary={{
                mode: 'Mode 3 Kiwami Mastery Trial',
                outcomeLabel: `${evaluation.label} (${evaluation.score}/100)`,
                hintsUsed: strokeStats.usedGhost ? 1 : 0,
              }}
            />
          </div>
        </div>
      )}

      {/* Persistent Project AI.RI Companion across all 3 Kiwami Mastery Phases */}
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
            knowledgeBadge={`Kiwami ${index + 1}/${queue.length}`}
            hintsAllowed={false}
            resolved={phase === 'result'}
            sessionCount={sessionCount}
            onOpenSessionHistory={onOpenSessionHistory}
          />
        </div>
      )}
    </div>
  );
}
