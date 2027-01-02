import { KanjiEntry, KanjiProgress } from '../types/kanji';
import { StrokeStrictness } from './kanjiStrokeEngine';
import { shuffleArray } from './scheduler';

export type FudeDojoMode = 'practice_drill' | 'blind_exam';

export type FudeSelectionMode = 'smart' | 'custom';

/**
 * Real-evidence learning status buckets for Fude Custom Kanji Selection (Point 02).
 * Strictly distinguishes recognition-only familiarity (`known`) from genuine
 * blind handwriting mastery (`mastered`).
 */
export type FudeKanjiLearningStatus =
  | 'struggling'
  | 'relapsing'
  | 'improving'
  | 'new'
  | 'known'
  | 'mastered';

export interface FudeKanjiStatusEntry {
  kanji: KanjiEntry;
  status: FudeKanjiLearningStatus;
  statusLabel: string;
  writingBadge: string;
  recognitionNote: string;
  drillReps: number;
  examPasses: number;
  examAttempts: number;
  graduated: boolean;
  examReady: boolean;
}

export type FudeDojoFocusMode =
  | 'smart_writing_fsrs'
  | 'known_unwritten'
  | 'stroke_trouble'
  | 'new_kanji';

export type FudeExamFocusMode =
  | 'exam_ready'
  | 'ungraduated_stage'
  | 'graduated_mastery'
  | 'failed_rematch';

export type FudeExamPromptMode = 'meaning' | 'hiragana' | 'mixed';

export type FudeDrillScaffoldMode = 'progressive' | 'guided' | 'ghost' | 'start_dot';

export interface FudeDojoSessionConfig {
  /** Practice Workbook Grind (no Sumi aura) vs. Totally Blind Graduation Exam (awakens Sumi!) */
  dojoMode: FudeDojoMode;
  /** Smart FSRS queue vs exact user-selected Custom Kanji set (Point 02) */
  selectionMode?: FudeSelectionMode;
  /** Ordered list of chosen kanji characters when selectionMode === 'custom' */
  customKanjiChars?: string[];
  roundCount: number; // 5, 8, 10, 15, 20
  focusMode: FudeDojoFocusMode;
  /** Practice drill scaffolding (never blind — blind belongs strictly to the Exam!) */
  scaffoldMode: FudeDrillScaffoldMode;
  /** Repetitive Kanji Drill count per character (like Japanese shogakko workbooks: 1x, 3x, 5x!) */
  repsPerKanji: 1 | 3 | 5;
  /** Blind Exam queue targeting */
  examFocusMode: FudeExamFocusMode;
  /** Blind Exam prompt cue: Meaning Only, Hiragana Only, or Mixed! */
  examPromptMode: FudeExamPromptMode;
  endless: boolean;
}

export const EXAM_STRIKE_LIMIT = 3;
export const DRILL_REPS_FOR_EXAM_READY = 3;

export const DEFAULT_FUDE_DOJO_CONFIG: FudeDojoSessionConfig = {
  dojoMode: 'practice_drill',
  selectionMode: 'smart',
  customKanjiChars: [],
  roundCount: 8,
  focusMode: 'smart_writing_fsrs',
  scaffoldMode: 'progressive',
  repsPerKanji: 3,
  examFocusMode: 'exam_ready',
  examPromptMode: 'mixed',
  endless: false,
};

const FUDE_PREFS_KEY = 'kurogane_fude_dojo_prefs_v2';

export function loadFudeDojoPrefs(): FudeDojoSessionConfig {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return DEFAULT_FUDE_DOJO_CONFIG;
    const raw = window.localStorage.getItem(FUDE_PREFS_KEY);
    if (!raw) return DEFAULT_FUDE_DOJO_CONFIG;
    const parsed = JSON.parse(raw) as Partial<FudeDojoSessionConfig>;
    return {
      dojoMode: parsed.dojoMode === 'blind_exam' ? 'blind_exam' : 'practice_drill',
      selectionMode: parsed.selectionMode === 'custom' ? 'custom' : 'smart',
      customKanjiChars: Array.isArray(parsed.customKanjiChars)
        ? Array.from(new Set(parsed.customKanjiChars.filter((c): c is string => typeof c === 'string' && c.length > 0)))
        : [],
      roundCount:
        typeof parsed.roundCount === 'number' && parsed.roundCount >= 5 && parsed.roundCount <= 30
          ? parsed.roundCount
          : DEFAULT_FUDE_DOJO_CONFIG.roundCount,
      focusMode:
        parsed.focusMode === 'known_unwritten' ||
        parsed.focusMode === 'stroke_trouble' ||
        parsed.focusMode === 'new_kanji' ||
        parsed.focusMode === 'smart_writing_fsrs'
          ? parsed.focusMode
          : 'smart_writing_fsrs',
      scaffoldMode:
        parsed.scaffoldMode === 'guided' ||
        parsed.scaffoldMode === 'ghost' ||
        parsed.scaffoldMode === 'start_dot' ||
        parsed.scaffoldMode === 'progressive'
          ? parsed.scaffoldMode
          : 'progressive',
      repsPerKanji:
        parsed.repsPerKanji === 1 || parsed.repsPerKanji === 5 ? parsed.repsPerKanji : 3,
      examFocusMode:
        parsed.examFocusMode === 'ungraduated_stage' ||
        parsed.examFocusMode === 'graduated_mastery' ||
        parsed.examFocusMode === 'failed_rematch' ||
        parsed.examFocusMode === 'exam_ready'
          ? parsed.examFocusMode
          : 'exam_ready',
      examPromptMode:
        parsed.examPromptMode === 'meaning' ||
        parsed.examPromptMode === 'hiragana' ||
        parsed.examPromptMode === 'mixed'
          ? parsed.examPromptMode
          : 'mixed',
      endless: Boolean(parsed.endless),
    };
  } catch {
    return DEFAULT_FUDE_DOJO_CONFIG;
  }
}

export function saveFudeDojoPrefs(cfg: FudeDojoSessionConfig): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(FUDE_PREFS_KEY, JSON.stringify(cfg));
    }
  } catch {
    // ignore storage errors
  }
}

/** True once the learner has drilled this kanji enough times to feel ready for the Blind Exam. */
export function isKanjiWritingExamReady(progress?: KanjiProgress): boolean {
  if (!progress) return false;
  return (progress.writingDrillReps ?? 0) >= DRILL_REPS_FOR_EXAM_READY || (progress.writingCleanSolves ?? 0) >= 2;
}

/** True ONLY once the learner has passed at least 1 Totally Blind Kanken Exam on this kanji. */
export function isKanjiWritingGraduated(progress?: KanjiProgress): boolean {
  return (progress?.writingBlindExamPasses ?? 0) >= 1;
}

const FUDE_STATUS_LABELS: Record<FudeKanjiLearningStatus, string> = {
  struggling: 'Struggling',
  relapsing: 'Relapsing',
  improving: 'Improving',
  new: 'New',
  known: 'Known (Recognition)',
  mastered: 'Mastered (Written)',
};

/**
 * Classifies a kanji into an honest, real-evidence learning status for Fude Dojo
 * custom kanji selection (Point 02).
 *
 * Critical truthfulness contract:
 *  - Recognition-only mastery (`progress.mastered`, high Mode 1 score) NEVER classifies
 *    a kanji as handwriting `mastered` without genuine blind writing passes!
 *  - `mastered` requires verified Blind Exam graduation with clean accuracy/dual prompt
 *    or repeated blind passes and no current relapse.
 *  - `relapsing` detects kanji that had prior success (recognition or writing) and
 *    subsequently lapsed, failed an exam rematch, or decayed significantly past stability.
 */
export function classifyFudeKanjiStatus(
  kanji: KanjiEntry,
  progress: KanjiProgress | undefined,
  nowMs: number = Date.now()
): FudeKanjiStatusEntry {
  const drillReps = progress?.writingDrillReps ?? 0;
  const writingSeen = progress?.writingSeenCount ?? 0;
  const writingMistakes = progress?.writingMistakeCount ?? 0;
  const writingBestAcc = progress?.writingBestAccuracy ?? 0;
  const examAttempts = progress?.writingBlindExamAttempts ?? 0;
  const examPasses = progress?.writingBlindExamPasses ?? 0;
  const flawlessPasses = progress?.writingBlindFlawlessPasses ?? 0;
  const meaningPasses = progress?.writingBlindMeaningPasses ?? 0;
  const kanaPasses = progress?.writingBlindKanaPasses ?? 0;
  const graduated = isKanjiWritingGraduated(progress);
  const examReady = isKanjiWritingExamReady(progress);
  const examFailed = examAttempts > examPasses;

  const recogSeen = progress?.seenCount ?? 0;
  const recogCorrect = (progress?.correctCount ?? 0) + (progress?.readingCorrectCount ?? 0);
  const recogWrong = (progress?.wrongCount ?? 0) + (progress?.readingWrongCount ?? 0);
  const consecFail = Math.max(
    progress?.consecutiveFailures ?? 0,
    progress?.mode1ConsecutiveLosses ?? 0
  );
  const lastWrittenMs = progress?.writingLastAt ?? 0;
  const lastSeenMs = Math.max(progress?.lastSeenAt ?? 0, lastWrittenMs);
  const writingDaysAgo =
    lastWrittenMs > 0 ? Math.max(0, (nowMs - lastWrittenMs) / 86_400_000) : Infinity;
  const recogDaysAgo =
    (progress?.lastSeenAt ?? 0) > 0
      ? Math.max(0, (nowMs - (progress?.lastSeenAt ?? 0)) / 86_400_000)
      : Infinity;
  const stabDays = Math.max(1, progress?.mode1FsrsStabilityDays ?? 1);

  let writingBadge = 'Unwritten';
  if (graduated) {
    const dualDone = meaningPasses > 0 && kanaPasses > 0;
    writingBadge = dualDone
      ? `Graduated · Dual (${examPasses}×)`
      : `Graduated (${examPasses}×)`;
  } else if (examFailed) {
    writingBadge = `Blind Failed (${examAttempts - examPasses}×)`;
  } else if (examReady) {
    writingBadge = `Exam Ready (${drillReps}×)`;
  } else if (drillReps > 0 || writingSeen > 0) {
    writingBadge = `Drilled ${Math.max(drillReps, writingSeen)}×`;
  }

  let recognitionNote = 'Unseen in Mode 1';
  if (progress?.mastered) {
    recognitionNote = 'Recognized well in Mode 1';
  } else if (recogCorrect > 0) {
    recognitionNote = `${recogCorrect} recognition recalls`;
  } else if (recogSeen > 0) {
    recognitionNote = `${recogSeen} Mode 1 attempts`;
  }

  let status: FudeKanjiLearningStatus;

  const untouched = recogSeen === 0 && writingSeen === 0 && drillReps === 0 && examAttempts === 0;
  const hasPriorSuccess =
    graduated ||
    Boolean(progress?.mastered) ||
    recogCorrect >= 3 ||
    (progress?.writingCleanSolves ?? 0) >= 2;

  const writingDecayed = graduated && writingDaysAgo >= 21;
  const recogRelapsed =
    hasPriorSuccess &&
    (consecFail >= 1 ||
      (progress?.mode1LastLossAt ?? 0) > (progress?.lastStruggleClearedAt ?? 0) ||
      (recogDaysAgo > Math.max(14, stabDays * 1.45) && recogCorrect >= 2));

  if (untouched) {
    status = 'new';
  } else if (
    (graduated && examFailed) ||
    writingDecayed ||
    (hasPriorSuccess && (consecFail >= 1 || recogRelapsed) && !(!graduated && examFailed))
  ) {
    status = 'relapsing';
  } else if (
    examFailed ||
    consecFail >= 2 ||
    (writingSeen > 0 && (writingMistakes >= 3 || writingBestAcc < 72)) ||
    (recogSeen >= 2 && recogWrong > recogCorrect)
  ) {
    status = 'struggling';
  } else if (
    graduated &&
    !examFailed &&
    (flawlessPasses >= 1 || examPasses >= 2 || (meaningPasses > 0 && kanaPasses > 0)) &&
    writingBestAcc >= 80
  ) {
    status = 'mastered';
  } else if (
    graduated ||
    (drillReps > 0 && !examReady) ||
    (examReady && !graduated) ||
    (recogCorrect > 0 && recogCorrect < 3)
  ) {
    status = 'improving';
  } else if (recogCorrect >= 3 || Boolean(progress?.mastered)) {
    // Known via recognition, NOT yet handwriting-mastered!
    status = 'known';
  } else {
    status = 'improving';
  }

  return {
    kanji,
    status,
    statusLabel: FUDE_STATUS_LABELS[status],
    writingBadge,
    recognitionNote,
    drillReps,
    examPasses,
    examAttempts,
    graduated,
    examReady,
  };
}

export function summarizeFudeKanjiBuckets(
  entries: readonly FudeKanjiStatusEntry[]
): Record<FudeKanjiLearningStatus, number> {
  const counts: Record<FudeKanjiLearningStatus, number> = {
    struggling: 0,
    relapsing: 0,
    improving: 0,
    new: 0,
    known: 0,
    mastered: 0,
  };
  for (const e of entries) {
    counts[e.status] += 1;
  }
  return counts;
}

/**
 * Resolves the Practice Drill scaffolding step as the learner repeats a kanji (Japanese Kanji Drill):
 * - Rep 1 (or 0 prior reps): Guided Trace (導) — full KanjiVG blueprint + numbered start dots
 * - Rep 2 (or 1-2 prior reps): Ghost Outline (影) — faint outline, recall stroke order yourself
 * - Rep 3+ (or 3+ prior reps): Start-Dot Cue (点) — blank canvas with origin-dot cue before Blind Exam!
 */
export function resolvePracticeDrillScaffold(
  scaffoldMode: FudeDrillScaffoldMode,
  repIndexInCard: number,
  progress?: KanjiProgress
): {
  strictness: StrokeStrictness;
  label: string;
  jpLabel: string;
} {
  if (scaffoldMode === 'guided') {
    return { strictness: 'guided', label: 'Guided Trace', jpLabel: '導' };
  }
  if (scaffoldMode === 'ghost') {
    return { strictness: 'ghost', label: 'Ghost Outline', jpLabel: '影' };
  }
  if (scaffoldMode === 'start_dot') {
    return { strictness: 'start_dot', label: 'Start-Dot Cue', jpLabel: '点' };
  }

  // Progressive drill curve within a repetition block & across sessions!
  const priorReps = progress?.writingDrillReps ?? 0;
  if (repIndexInCard >= 3 || (repIndexInCard >= 2 && priorReps >= 2) || priorReps >= 5) {
    return { strictness: 'start_dot', label: 'Start-Dot Cue', jpLabel: '点' };
  }
  if (repIndexInCard >= 1 || priorReps >= 2) {
    return { strictness: 'ghost', label: 'Ghost Outline', jpLabel: '影' };
  }
  return { strictness: 'guided', label: 'Guided Trace', jpLabel: '導' };
}

/**
 * Resolves whether a Blind Exam card prompts by Meaning-Only or Hiragana-Only.
 * In 'mixed' mode, automatically prioritizes whichever blind prompt the learner has NOT passed yet
 * (helping them unlock Sumi T3 Dual-Prompt Graduation organically!).
 */
export function resolveBlindExamPromptType(
  promptMode: FudeExamPromptMode,
  cardIndex: number,
  progress?: KanjiProgress
): 'meaning' | 'hiragana' {
  if (promptMode === 'meaning') return 'meaning';
  if (promptMode === 'hiragana') return 'hiragana';
  const mPass = progress?.writingBlindMeaningPasses ?? 0;
  const kPass = progress?.writingBlindKanaPasses ?? 0;
  if (mPass > 0 && kPass === 0) return 'hiragana';
  if (kPass > 0 && mPass === 0) return 'meaning';
  return cardIndex % 2 === 0 ? 'meaning' : 'hiragana';
}

/**
 * Builds the smart Kanji queue for either:
 * - Practice Drill Grind (prioritizes ungraduated troublemakers, known-but-unwritten gaps, & fresh kanji)
 * - Blind Kanken Exam (prioritizes Exam-Ready drilled kanji awaiting graduation, failed rematches, or T2-T5 mastery climbs!)
 */
export function buildFudeDojoQueue(
  stageKanji: KanjiEntry[],
  progressMap: Record<string, KanjiProgress>,
  config: FudeDojoSessionConfig,
  nowMs: number = Date.now(),
  rng: () => number = Math.random,
  allKanjiPool?: KanjiEntry[]
): KanjiEntry[] {
  // Point 02: Custom Kanji selection launches ONLY on the exact selected kanji set
  // in exact selected order, never quietly substituting random items.
  if (config.selectionMode === 'custom' && Array.isArray(config.customKanjiChars) && config.customKanjiChars.length > 0) {
    const lookupPool = allKanjiPool && allKanjiPool.length > 0 ? allKanjiPool : stageKanji;
    const byChar = new Map<string, KanjiEntry>();
    for (const k of lookupPool) byChar.set(k.char, k);
    for (const k of stageKanji) byChar.set(k.char, k);
    const chosen: KanjiEntry[] = [];
    const seen = new Set<string>();
    for (const ch of config.customKanjiChars) {
      if (seen.has(ch)) continue;
      const entry = byChar.get(ch);
      if (entry) {
        seen.add(ch);
        chosen.push(entry);
      }
    }
    if (chosen.length > 0) return chosen;
  }

  const count = config.endless
    ? Math.min(40, stageKanji.length)
    : Math.min(config.roundCount, stageKanji.length);

  const scored: Array<{ kanji: KanjiEntry; priority: number }> = [];

  for (const k of stageKanji) {
    const p = progressMap[k.char];
    const drillReps = p?.writingDrillReps ?? 0;
    const examAttempts = p?.writingBlindExamAttempts ?? 0;
    const examPasses = p?.writingBlindExamPasses ?? 0;
    const examFailedBefore = examAttempts > examPasses;
    const examReady = isKanjiWritingExamReady(p);
    const graduated = isKanjiWritingGraduated(p);
    const mistakes = p?.writingMistakeCount ?? 0;
    const bestAcc = p?.writingBestAccuracy ?? 0;
    const lastWritten = p?.writingLastAt ?? 0;
    const elapsedHours = lastWritten > 0 ? Math.max(0, (nowMs - lastWritten) / 3_600_000) : 999;

    const knownInOtherModes = Boolean(
      p && (p.correctCount > 0 || (p.readingCorrectCount ?? 0) > 0 || p.mode2Correct > 0)
    );
    const hasTrouble = (p?.writingSeenCount ?? 0) > 0 && (mistakes >= 2 || bestAcc < 78 || examFailedBefore);
    const jitter = (rng() - 0.5) * 6;

    let priority = 40;

    if (config.dojoMode === 'blind_exam') {
      if (config.examFocusMode === 'exam_ready') {
        if (examReady && !graduated) priority = 155 + Math.min(20, drillReps * 2);
        else if (examFailedBefore && !graduated) priority = 135;
        else if (drillReps > 0 && !graduated) priority = 105;
        else if (knownInOtherModes && !graduated) priority = 78;
        else if (!graduated) priority = 55;
        else priority = 25;
      } else if (config.examFocusMode === 'failed_rematch') {
        if (examFailedBefore) priority = 160 + (examAttempts - examPasses) * 10;
        else if (examReady && !graduated) priority = 95;
        else priority = 35;
      } else if (config.examFocusMode === 'graduated_mastery') {
        // Push already-graduated kanji from Sumi T1 -> T5 (dual-prompt + spaced blind checks!)
        const missingDual =
          (p?.writingBlindMeaningPasses ?? 0) === 0 || (p?.writingBlindKanaPasses ?? 0) === 0;
        if (graduated) {
          priority = 135 + (missingDual ? 20 : 0) + Math.min(25, Math.log1p(elapsedHours / 4) * 10);
        } else if (examReady) {
          priority = 80;
        } else {
          priority = 30;
        }
      } else {
        // ungraduated_stage
        if (!graduated) priority = 130 - Math.min(25, k.strokes * 1.1) + (examReady ? 20 : 0);
        else priority = 25;
      }
    } else {
      // practice_drill
      if (config.focusMode === 'known_unwritten') {
        if (knownInOtherModes && drillReps === 0) priority = 145;
        else if (knownInOtherModes && !examReady) priority = 105;
        else if (drillReps === 0) priority = 60;
        else priority = 25;
      } else if (config.focusMode === 'stroke_trouble') {
        if (hasTrouble) priority = 150 + Math.min(35, mistakes * 6);
        else if (!graduated && drillReps > 0) priority = 85;
        else priority = 30;
      } else if (config.focusMode === 'new_kanji') {
        if (drillReps === 0) priority = 145 - Math.min(30, k.strokes * 1.2);
        else priority = 25;
      } else {
        // smart_writing_fsrs
        if (examFailedBefore && !graduated) {
          priority = 138; // Failed a blind exam -> send straight back to Japanese workbook drill!
        } else if (hasTrouble) {
          priority = 120 + Math.min(25, mistakes * 5);
        } else if (knownInOtherModes && !examReady) {
          priority = 106;
        } else if (drillReps > 0 && !examReady) {
          priority = 92; // Finish drilling to 3+ reps so it's Exam Ready!
        } else if (!graduated) {
          priority = 68 - Math.min(18, k.strokes * 0.8);
        } else {
          priority = 32 + Math.min(35, Math.log1p(elapsedHours / 6) * 12);
        }
      }
    }

    scored.push({ kanji: k, priority: priority + jitter });
  }

  scored.sort((a, b) => b.priority - a.priority);
  return shuffleArray(scored.slice(0, count).map((x) => x.kanji), rng);
}

export function computeFudeDojoStats(
  stageKanji: KanjiEntry[],
  progressMap: Record<string, KanjiProgress>
): {
  drilledCount: number;
  examReadyCount: number;
  graduatedCount: number;
  failedExamCount: number;
  knownUnwrittenCount: number;
  troubleCount: number;
  unwrittenCount: number;
} {
  let drilledCount = 0;
  let examReadyCount = 0;
  let graduatedCount = 0;
  let failedExamCount = 0;
  let knownUnwrittenCount = 0;
  let troubleCount = 0;

  for (const k of stageKanji) {
    const p = progressMap[k.char];
    if (!p) continue;
    const drillReps = p.writingDrillReps ?? 0;
    const seenW = p.writingSeenCount ?? 0;
    const mistakes = p.writingMistakeCount ?? 0;
    const examAttempts = p.writingBlindExamAttempts ?? 0;
    const examPasses = p.writingBlindExamPasses ?? 0;
    const knownOther =
      p.correctCount > 0 || (p.readingCorrectCount ?? 0) > 0 || p.mode2Correct > 0;

    if (seenW > 0 || drillReps > 0) drilledCount++;
    if (isKanjiWritingExamReady(p) && !isKanjiWritingGraduated(p)) examReadyCount++;
    if (isKanjiWritingGraduated(p)) graduatedCount++;
    if (examAttempts > examPasses) failedExamCount++;
    if (knownOther && drillReps === 0 && examPasses === 0) knownUnwrittenCount++;
    if (seenW > 0 && (mistakes >= 2 || (p.writingBestAccuracy ?? 0) < 78 || examAttempts > examPasses)) {
      troubleCount++;
    }
  }

  return {
    drilledCount,
    examReadyCount,
    graduatedCount,
    failedExamCount,
    knownUnwrittenCount,
    troubleCount,
    unwrittenCount: Math.max(0, stageKanji.length - drilledCount),
  };
}

/**
 * Evaluates a single completed rep or Blind Exam attempt:
 * - Practice Drill awards steady workbook XP (does NOT awaken Sumi Aura!).
 * - Blind Exam Graduation awards massive Mastery XP (0 XP on fail!) & awakens/evolves Sumi Aura!
 */
export function evaluateFudeDojoCard(params: {
  dojoMode: FudeDojoMode;
  strokeCount: number;
  avgAccuracy: number;
  mistakes: number;
  strictness: StrokeStrictness;
  combo: number;
  isFirstGraduation?: boolean;
  examPassed?: boolean;
}): {
  score: number;
  xpEarned: number;
  label: string;
  tier: 'perfect' | 'great' | 'good' | 'recover' | 'fail';
  isClean: boolean;
} {
  const {
    dojoMode,
    strokeCount,
    avgAccuracy,
    mistakes,
    strictness,
    combo,
    isFirstGraduation = false,
    examPassed = true,
  } = params;

  if (dojoMode === 'blind_exam' && !examPassed) {
    return {
      score: 0,
      xpEarned: 0,
      label: 'Exam Failed 「不合格」',
      tier: 'fail',
      isClean: false,
    };
  }

  const isClean = mistakes === 0 && avgAccuracy >= 76;
  const strokeBonus = Math.min(18, Math.round(strokeCount * 1.1));
  const comboBonus = Math.min(24, combo * 4);

  if (dojoMode === 'blind_exam') {
    const rawScore = Math.max(55, Math.min(100, Math.round(avgAccuracy - mistakes * 8 + 6)));
    const firstGradBonus = isFirstGraduation ? 65 : 22;
    const flawlessBonus = mistakes === 0 ? 25 : 0;
    const xpEarned = Math.max(
      40,
      Math.round((45 + strokeBonus * 1.4) * (rawScore / 100)) +
        comboBonus +
        firstGradBonus +
        flawlessBonus
    );
    const label =
      mistakes === 0 && avgAccuracy >= 86
        ? 'Flawless Blind Graduation 「墨極合格」'
        : 'Graduated Blind Exam 「合格」';
    return {
      score: rawScore,
      xpEarned,
      label,
      tier: mistakes === 0 ? 'perfect' : 'great',
      isClean,
    };
  }

  // Practice Drill Workbook rep (steady muscle-memory XP, no Sumi Aura)
  const rawScore = Math.max(40, Math.min(100, Math.round(avgAccuracy - mistakes * 6)));
  const scaffoldMult =
    strictness === 'start_dot' ? 1.25 : strictness === 'ghost' ? 1.12 : 1.0;
  const xpEarned = Math.max(10, Math.round((14 + strokeBonus * 0.65) * (rawScore / 100) * scaffoldMult));
  const label =
    mistakes === 0 && avgAccuracy >= 88
      ? 'Hanamaru Drill Rep 💮'
      : mistakes <= 1
        ? 'Clean Drill Rep'
        : 'Order Rep Logged';

  return {
    score: rawScore,
    xpEarned,
    label,
    tier: mistakes === 0 ? 'perfect' : mistakes <= 1 ? 'great' : 'good',
    isClean,
  };
}
