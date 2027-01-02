import { boundedStability, skillClock, facetRecall } from './retrieval';
import { STAGE_METADATA } from '../data/kanjiCatalog';
import {
  KanjiEntry,
  KanjiProgress,
  Mode1AnswerTrack,
  SessionResultItem,
  StageNumber,
} from '../types/kanji';
import { evaluateKanjiFacetProfile } from './kanjiFacetTracker';
import {
  KanjiPsychometricStatus,
  KanjiPsychometricSummary,
  MODE2_PSYCHOMETRIC_CONFIG,
} from './mode2Psychometrics';
import { shuffleArray } from './scheduler';

export type Mode1SessionDifficulty = 'discovery' | 'guided' | 'adaptive' | 'hard';
export type Mode1ChoiceDensity = 'stage' | 12 | 16;
export type Mode1FocusMode =
  | 'smart_fsrs'
  | 'weak_rescue'
  | 'version_gaps'
  | 'new_discovery'
  | 'review_spaced';

export interface Mode1SessionConfig {
  roundCount: number;
  difficulty: Mode1SessionDifficulty;
  choiceDensity: Mode1ChoiceDensity;
  focusMode: Mode1FocusMode;
  selectAllEnabled: boolean;
  /** Answer script track: English Meanings, Japanese Hiragana Readings/Words, or Dual Immersion Mix */
  answerTrack: Mode1AnswerTrack;
  /** Optional aid on Hiragana cards: show subtle Kun / On / Word badges during the round (default OFF = Pure Hiragana) */
  showKanaKindTags: boolean;
}

export const MODE1_ROUND_OPTIONS = [5, 8, 10, 12, 15, 20] as const;

export const DEFAULT_MODE1_SESSION_CONFIG: Mode1SessionConfig = {
  roundCount: 10,
  difficulty: 'adaptive',
  choiceDensity: 'stage',
  focusMode: 'smart_fsrs',
  selectAllEnabled: true,
  answerTrack: 'dual',
  showKanaKindTags: false,
};

const MODE1_PREFS_KEY = 'kurogane_mode1_session_prefs_v1';

export function loadMode1SessionPrefs(): Mode1SessionConfig {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return DEFAULT_MODE1_SESSION_CONFIG;
    }
    const raw = window.localStorage.getItem(MODE1_PREFS_KEY);
    if (!raw) return DEFAULT_MODE1_SESSION_CONFIG;
    const parsed = JSON.parse(raw) as Partial<Mode1SessionConfig>;
    const allowedRounds = new Set<number>(MODE1_ROUND_OPTIONS);
    const roundCount = allowedRounds.has(Number(parsed.roundCount))
      ? Number(parsed.roundCount)
      : DEFAULT_MODE1_SESSION_CONFIG.roundCount;
    const difficulty: Mode1SessionDifficulty =
      parsed.difficulty === 'discovery' ||
      parsed.difficulty === 'guided' ||
      parsed.difficulty === 'adaptive' ||
      parsed.difficulty === 'hard'
        ? parsed.difficulty
        : DEFAULT_MODE1_SESSION_CONFIG.difficulty;
    const choiceDensity: Mode1ChoiceDensity =
      parsed.choiceDensity === 12 || parsed.choiceDensity === 16 ? parsed.choiceDensity : 'stage';
    const focusMode: Mode1FocusMode =
      parsed.focusMode === 'weak_rescue' ||
      parsed.focusMode === 'version_gaps' ||
      parsed.focusMode === 'new_discovery' ||
      parsed.focusMode === 'review_spaced' ||
      parsed.focusMode === 'smart_fsrs'
        ? parsed.focusMode
        : 'smart_fsrs';
    const answerTrack: Mode1AnswerTrack =
      parsed.answerTrack === 'hiragana' ||
      parsed.answerTrack === 'dual' ||
      parsed.answerTrack === 'english'
        ? parsed.answerTrack
        : DEFAULT_MODE1_SESSION_CONFIG.answerTrack;
    return {
      roundCount,
      difficulty,
      choiceDensity,
      focusMode,
      selectAllEnabled:
        typeof parsed.selectAllEnabled === 'boolean' ? parsed.selectAllEnabled : true,
      answerTrack,
      showKanaKindTags:
        typeof parsed.showKanaKindTags === 'boolean' ? parsed.showKanaKindTags : false,
    };
  } catch {
    return DEFAULT_MODE1_SESSION_CONFIG;
  }
}

export function saveMode1SessionPrefs(cfg: Mode1SessionConfig): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(MODE1_PREFS_KEY, JSON.stringify(cfg));
    }
  } catch {
    // ignore storage errors
  }
}

export function resolveMode1ChoiceCount(stage: StageNumber, density: Mode1ChoiceDensity): number {
  if (density === 12) return 12;
  if (density === 16) return 16;
  return STAGE_METADATA[stage].mode1ChoiceCount;
}

export function getMode1MaxAttempts(difficulty: Mode1SessionDifficulty): number {
  if (difficulty === 'discovery') return 4;
  return difficulty === 'hard' ? 2 : 3;
}

/**
 * Hick–Hyman + Visual Search Par Time (ms) scaled to choice count n:
 * 6 opts -> ~3.45s | 10 opts -> ~4.30s | 12 opts -> ~4.69s | 16 opts -> ~5.42s
 */
export function computeMode1ParMs(choiceCount: number): number {
  const n = Math.max(4, Math.min(20, Math.round(choiceCount || 6)));
  const sec = 1.35 + 0.45 * Math.log2(n + 1) + 0.14 * n;
  return Math.round(sec * 1000);
}

/**
 * Shannon Information Difficulty Multiplier relative to stage baseline:
 * Rewards denser meaning grids (12 / 16 choices) where guessing odds drop sharply.
 */
export function computeMode1ChoiceMultiplier(
  choiceCount: number,
  baselineCount: number = 6
): number {
  const n = Math.max(4, choiceCount);
  const base = Math.max(4, baselineCount);
  if (n <= base) return 1.0;
  const entropyRatio = Math.log2(n) / Math.log2(base);
  const raw = 1 + 0.72 * Math.max(0, entropyRatio - 1);
  return Number(Math.max(1.0, Math.min(1.5, raw)).toFixed(2));
}

export interface Mode1PsychometricEvaluation {
  baseScore: number; // 0..100 (strictly 0 on total 0-hit loss; proportional on partial Select-All!)
  speedBonus: number; // 0..20 (ONLY on 1st-try hintless clean solves)
  totalScore: number; // baseScore + speedBonus
  maxScore: number;
  parMs: number;
  paceRatio: number;
  choiceMultiplier: number;
  difficultyMultiplier: number;
  lost: boolean;
  gaveUp: boolean;
  partialCredit?: boolean;
  partialRatio?: number;
  matchedCount?: number;
  targetCount?: number;
  label: string;
  tier: 'perfect' | 'great' | 'good' | 'recover' | 'skipped';
}

/**
 * Evaluates a Mode 1 round using Pretesting / Productive Failure, Hick–Hyman speed par,
 * real loss consequences (0 pts / 0 XP on total loss), honest proportional Partial Credit
 * for Select-All multi-meaning rounds (e.g. 2/3 right), and Shannon scaling.
 */
export function evaluateMode1PsychometricRound(params: {
  wrongAttempts: number;
  hintsUsed: number;
  lost: boolean;
  gaveUp: boolean;
  elapsedMs: number;
  choiceCount: number;
  baselineChoiceCount: number;
  difficulty: Mode1SessionDifficulty;
  /** True when the learner previewed/studied this card via Learn First & Re-Queue earlier in the session. */
  studied?: boolean;
  partialMatchedCount?: number;
  totalTargetCount?: number;
  /** Optional typing-specific par override (used on Active Recall rounds instead of MCQ Hick-Hyman par). */
  parMsOverride?: number;
}): Mode1PsychometricEvaluation {
  const maxAttempts = getMode1MaxAttempts(params.difficulty);
  const parMs =
    typeof params.parMsOverride === 'number' && params.parMsOverride > 0
      ? Math.round(params.parMsOverride)
      : computeMode1ParMs(params.choiceCount);
  const safeElapsed = Math.max(350, Math.min(60000, Math.round(params.elapsedMs || parMs)));
  const paceRatio = Number((safeElapsed / Math.max(1, parMs)).toFixed(2));
  const choiceMultiplier = computeMode1ChoiceMultiplier(
    params.choiceCount,
    params.baselineChoiceCount
  );
  const difficultyMultiplier =
    params.difficulty === 'hard'
      ? 1.35
      : params.difficulty === 'discovery'
        ? 0.65
        : params.difficulty === 'guided'
          ? 0.92
          : 1.0;

  const targetCount = Math.max(1, params.totalTargetCount ?? 1);
  const matchedCount = Math.max(0, Math.min(targetCount, params.partialMatchedCount ?? 0));

  if (params.lost || params.gaveUp || params.wrongAttempts >= maxAttempts) {
    // Honest Proportional Partial Credit for Select-All rounds where the learner knew >= 1 valid meaning!
    if (targetCount > 1 && matchedCount > 0 && matchedCount < targetCount) {
      const ratio = matchedCount / targetCount;
      const penaltyFactor = Math.max(
        0.55,
        1 - 0.12 * Math.min(3, params.wrongAttempts) - 0.06 * params.hintsUsed
      );
      const partialBase = Math.max(18, Math.round(ratio * 82 * penaltyFactor));
      return {
        baseScore: partialBase,
        speedBonus: 0,
        totalScore: partialBase,
        maxScore: 100,
        parMs,
        paceRatio,
        choiceMultiplier,
        difficultyMultiplier,
        lost: false,
        gaveUp: params.gaveUp,
        partialCredit: true,
        partialRatio: Number(ratio.toFixed(2)),
        matchedCount,
        targetCount,
        label: `Partial Recall (${matchedCount}/${targetCount})`,
        tier: 'recover',
      };
    }

    return {
      baseScore: 0,
      speedBonus: 0,
      totalScore: 0,
      maxScore: 100,
      parMs,
      paceRatio,
      choiceMultiplier,
      difficultyMultiplier,
      lost: true,
      gaveUp: params.gaveUp,
      partialCredit: false,
      matchedCount: 0,
      targetCount,
      label: params.gaveUp ? 'Gave Up · 0 pts' : `Lost · ${maxAttempts} Misses`,
      tier: 'skipped',
    };
  }

  const isStudied = Boolean(params.studied);
  const misses = Math.max(0, params.wrongAttempts);
  let baseScore =
    maxAttempts === 2
      ? misses === 0
        ? 100
        : 60
      : misses === 0
        ? 100
        : misses === 1
          ? 65
          : 35;

  if (isStudied) {
    // Supported re-queued Learn First study recall: modest practice score, zero speed bonus
    baseScore = misses === 0 ? 75 : Math.max(30, baseScore - 15);
  }

  if (misses === 0 && params.hintsUsed > 0) {
    // Smooth 4-step AI.RI coaching curve: 90 -> 80 -> 70 -> 62 pts (rewards learning hard kanji!)
    baseScore = Math.max(isStudied ? 52 : 62, baseScore - params.hintsUsed * 10);
  } else if (misses > 0 && params.hintsUsed > 0) {
    baseScore = Math.max(25, baseScore - params.hintsUsed * 5);
  }

  // Speed Par Bonus (+0..20) awarded strictly on 1st-try hintless, non-studied independent solves
  let speedBonus = 0;
  if (!isStudied && misses === 0 && params.hintsUsed === 0) {
    const zeroMs = parMs * MODE2_PSYCHOMETRIC_CONFIG.speedZeroMultiplier;
    if (safeElapsed <= parMs) {
      speedBonus = MODE2_PSYCHOMETRIC_CONFIG.maxSpeedBonus;
    } else if (safeElapsed < zeroMs) {
      const ratio = (zeroMs - safeElapsed) / Math.max(1, zeroMs - parMs);
      speedBonus = Math.round(
        MODE2_PSYCHOMETRIC_CONFIG.maxSpeedBonus * Math.max(0, Math.min(1, ratio))
      );
    }
  }

  let label = isStudied
    ? 'Study Practice Recovery'
    : misses === 1
      ? 'Recovered (2nd Try)'
      : 'Clutch Save (3rd Try)';
  let tier: Mode1PsychometricEvaluation['tier'] = misses === 1 ? 'good' : 'recover';

  if (misses === 0) {
    if (isStudied) {
      label = params.hintsUsed === 0 ? 'Study Recall Confirmed' : 'Guided Study Recall';
      tier = 'great';
    } else if (speedBonus >= 14) {
      label = 'Lightning Recall';
      tier = 'perfect';
    } else if (params.hintsUsed === 0) {
      label = 'Flawless First Try';
      tier = 'perfect';
    } else {
      label = 'Guided Insight';
      tier = 'great';
    }
  }

  return {
    baseScore,
    speedBonus,
    totalScore: baseScore + speedBonus,
    maxScore: 100,
    parMs,
    paceRatio,
    choiceMultiplier,
    difficultyMultiplier,
    lost: false,
    gaveUp: false,
    label,
    tier,
  };
}

/**
 * Updates Beta–Binomial Bayesian knowledge, EWMA misses/pace, and FSRS memory stability/difficulty
 * after every Mode 1 round.
 */
export function updateMode1KanjiPsychometrics(params: {
  facet?: 'meaning' | 'reading';
  nowMs?: number;
  prev?: KanjiProgress;
  wrongAttempts: number;
  lost: boolean;
  gaveUp: boolean;
  hintsUsed: number;
  paceRatio: number;
}): {
  alpha: number;
  beta: number;
  ewmaMisses: number;
  ewmaPaceRatio: number;
  stabilityDays: number;
  difficulty: number;
} {
  const cfg = MODE2_PSYCHOMETRIC_CONFIG;
  const p = params.prev;

  const prevAlpha =
    typeof p?.mode1BetaAlpha === 'number' && p.mode1BetaAlpha > 0
      ? p.mode1BetaAlpha
      : cfg.priorAlpha + Math.min(4, (p?.correctCount ?? 0) * 0.45);
  const prevBeta =
    typeof p?.mode1BetaBeta === 'number' && p.mode1BetaBeta > 0
      ? p.mode1BetaBeta
      : cfg.priorBeta + Math.min(4, ((p?.wrongCount ?? 0) + (p?.skipCount ?? 0)) * 0.35);

  let ev: { alpha: number; beta: number } = cfg.evidenceLoss;
  if (!params.lost && !params.gaveUp) {
    if (params.wrongAttempts === 0) {
      ev = params.hintsUsed > 0 ? { alpha: 0.72, beta: 0.28 } : cfg.evidenceCleanFirstTry;
    } else if (params.wrongAttempts === 1) {
      ev = cfg.evidenceSecondTry;
    } else {
      ev = cfg.evidenceThirdTry;
    }
  }

  const alpha = Number((prevAlpha + ev.alpha).toFixed(3));
  const beta = Number((prevBeta + ev.beta).toFixed(3));

  const observedMisses = params.lost || params.gaveUp ? 3 : Math.min(3, Math.max(0, params.wrongAttempts));
  const hasPrev = (p?.seenCount ?? 0) > 0 && typeof p?.mode1EwmaMisses === 'number';
  const ewmaMisses = Number(
    (hasPrev
      ? (p!.mode1EwmaMisses as number) * (1 - cfg.ewmaLambda) + observedMisses * cfg.ewmaLambda
      : observedMisses
    ).toFixed(3)
  );

  const clampedPace = Math.max(0.2, Math.min(4.0, params.paceRatio || 1.0));
  const hasPrevPace = (p?.seenCount ?? 0) > 0 && typeof p?.mode1EwmaPaceRatio === 'number';
  const ewmaPaceRatio = Number(
    (hasPrevPace
      ? (p!.mode1EwmaPaceRatio as number) * (1 - cfg.ewmaLambda) + clampedPace * cfg.ewmaLambda
      : clampedPace
    ).toFixed(3)
  );

  const clock = skillClock(p, params.facet ?? 'meaning');
  const prevS = clock?.stability ?? (p?.retrievalV1 ? cfg.initialStabilityDays :
    p?.mode1FsrsStabilityDays || cfg.initialStabilityDays);
  const prevD =
    typeof p?.mode1FsrsDifficulty === 'number' && p.mode1FsrsDifficulty > 0
      ? p.mode1FsrsDifficulty
      : cfg.initialDifficulty;

  let nextS = prevS;
  let nextD = prevD;

  if (params.lost || params.gaveUp) {
    nextS = Math.max(cfg.minStabilityDays, prevS * 0.35);
    nextD = Math.min(10, prevD + 1.35);
  } else if (params.wrongAttempts === 0 && params.hintsUsed === 0) {
    if (clampedPace <= 1.2) {
      nextS = Math.min(cfg.maxStabilityDays, prevS * (2.05 + 0.45 * (1 - prevD / 12)));
      nextD = Math.max(1, prevD - 0.55);
    } else {
      nextS = Math.min(cfg.maxStabilityDays, prevS * (1.55 + 0.35 * (1 - prevD / 12)));
      nextD = Math.max(1, prevD - 0.28);
    }
  } else {
    nextS = prevS;
    nextD = Math.min(10, prevD + (params.wrongAttempts > 0 ? 0.35 : 0.1));
  }

  return {
    alpha,
    beta,
    ewmaMisses,
    ewmaPaceRatio,
    stabilityDays: Number(boundedStability(prevS, nextS,
      clock?.tested ? ((params.nowMs ?? Date.now()) - clock.seen) / 86_400_000 : 0,
      params.wrongAttempts === 0 && params.hintsUsed === 0).toFixed(2)),
    difficulty: Number(nextD.toFixed(2)),
  };
}

/**
 * Complete Bayesian + EWMA + FSRS diagnostic summary for any Kanji in Mode 1.
 */
export function evaluateMode1KanjiPsychometrics(
  progress?: KanjiProgress,
  nowMs: number = Date.now()
): KanjiPsychometricSummary {
  const cfg = MODE2_PSYCHOMETRIC_CONFIG;
  const attempts = progress?.seenCount ?? 0;

  if (!progress || attempts === 0) {
    return {
      status: 'unassessed',
      statusLabel: 'New',
      accentHex: '#94a3b8',
      posteriorRecall: 0.5,
      recallPct: 50,
      conservativeLowerBound: 0.18,
      alpha: cfg.priorAlpha,
      beta: cfg.priorBeta,
      effectiveSamples: 0,
      attempts: 0,
      lossCount: 0,
      lossRatePct: 0,
      consecutiveLosses: 0,
      firstTryAccuracyPct: 0,
      ewmaMisses: 0,
      ewmaPaceRatio: 1.0,
      stabilityDays: cfg.initialStabilityDays,
      difficulty: cfg.initialDifficulty,
      retrievability: 1.0,
      summaryLine: 'First encounter in Kanji Forge',
    };
  }

  const alpha =
    typeof progress.mode1BetaAlpha === 'number' && progress.mode1BetaAlpha > 0
      ? progress.mode1BetaAlpha
      : cfg.priorAlpha + progress.correctCount * 0.75;
  const beta =
    typeof progress.mode1BetaBeta === 'number' && progress.mode1BetaBeta > 0
      ? progress.mode1BetaBeta
      : cfg.priorBeta + (progress.wrongCount + progress.skipCount) * 0.65;

  const total = alpha + beta;
  const posteriorRecall = alpha / Math.max(0.001, total);
  const variance = (alpha * beta) / (total * total * (total + 1));
  const conservativeLowerBound = Math.max(0, posteriorRecall - 1.28 * Math.sqrt(variance));
  const recallPct = Math.round(posteriorRecall * 100);

  const lossCount = (progress.mode1LossCount ?? 0) + progress.skipCount;
  const lossRatePct = Math.round((lossCount / Math.max(1, attempts)) * 100);
  const consecutiveLosses = progress.mode1ConsecutiveLosses ?? progress.consecutiveFailures;
  const firstTryCount = progress.mode1FirstTryCorrect ?? progress.noAidCleanCount;
  const firstTryAccuracyPct = Math.round((firstTryCount / Math.max(1, attempts)) * 100);

  const ewmaMisses =
    typeof progress.mode1EwmaMisses === 'number'
      ? progress.mode1EwmaMisses
      : Number(((progress.wrongCount + progress.skipCount) / Math.max(1, attempts)).toFixed(2));
  const ewmaPaceRatio = progress.mode1EwmaPaceRatio ?? 1.0;

  const stabilityDays = progress.mode1FsrsStabilityDays ?? cfg.initialStabilityDays;
  const difficulty = progress.mode1FsrsDifficulty ?? cfg.initialDifficulty;
  const retrievability = facetRecall(progress, ['meaning', 'reading'], nowMs, stabilityDays);

  let status: KanjiPsychometricStatus = 'learning';
  let statusLabel = 'Learning';
  let accentHex = '#38bdf8';

  if (
    consecutiveLosses >= 2 ||
    (attempts >= 2 && (posteriorRecall < 0.45 || ewmaMisses >= 1.75))
  ) {
    status = 'failing';
    statusLabel = 'Failing';
    accentHex = '#fb7185';
  } else if (attempts >= 1 && (posteriorRecall < 0.65 || ewmaMisses >= 0.9 || consecutiveLosses >= 1)) {
    status = 'shaky';
    statusLabel = 'Shaky';
    accentHex = '#fbbf24';
  } else if (attempts >= 3 && posteriorRecall >= 0.82 && ewmaMisses <= 0.35 && consecutiveLosses === 0) {
    status = 'solid';
    statusLabel = 'Solid';
    accentHex = '#34d399';
  }

  const summaryLine =
    status === 'failing'
      ? `Failing · ${recallPct}% recall · ${ewmaMisses.toFixed(1)} avg misses`
      : status === 'shaky'
        ? `Shaky · ${recallPct}% recall · ${ewmaMisses.toFixed(1)} avg misses`
        : status === 'solid'
          ? `Solid · ${recallPct}% recall · S=${stabilityDays.toFixed(1)}d`
          : `Learning · ${recallPct}% recall · S=${stabilityDays.toFixed(1)}d`;

  return {
    status,
    statusLabel,
    accentHex,
    posteriorRecall,
    recallPct,
    conservativeLowerBound,
    alpha,
    beta,
    effectiveSamples: Math.max(0, Number((total - (cfg.priorAlpha + cfg.priorBeta)).toFixed(1))),
    attempts,
    lossCount,
    lossRatePct,
    consecutiveLosses,
    firstTryAccuracyPct,
    ewmaMisses,
    ewmaPaceRatio,
    stabilityDays,
    difficulty,
    retrievability,
    summaryLine,
  };
}

/**
 * Smart FSRS + Bayesian + EWMA Queue Builder for Mode 1 honoring the learner's pre-game Focus Mode.
 */
export function buildMode1SmartQueue(
  stageKanji: KanjiEntry[],
  progressMap: Record<string, KanjiProgress>,
  config: Mode1SessionConfig,
  nowMs: number = Date.now(),
  rng: () => number = Math.random,
  livingFocusChars?: Iterable<string>
): KanjiEntry[] {
  const count = Math.min(config.roundCount, stageKanji.length);
  const focusSet = livingFocusChars ? new Set(livingFocusChars) : null;
  const scored: Array<{ kanji: KanjiEntry; priority: number; seen: boolean; weak: boolean; inFocus: boolean }> = [];

  for (const k of stageKanji) {
    const p = progressMap[k.char];
    const seen = Boolean(p && (p.seenCount > 0 || (p.readingSeenCount ?? 0) > 0 || (p.typedReadings?.length ?? 0) > 0));
    const inFocus = Boolean(focusSet?.has(k.char));
    const diag = evaluateMode1KanjiPsychometrics(p, nowMs);
    const facet = evaluateKanjiFacetProfile(k, p);
    const weak = diag.status === 'failing' || diag.status === 'shaky';
    const jitter = (rng() - 0.5) * 5;
    const focusBoost = inFocus ? 26 : 0;

    let priority = 50;
    if (!seen) {
      priority =
        (config.focusMode === 'new_discovery'
          ? 125
          : config.focusMode === 'version_gaps'
            ? 20
            : config.focusMode === 'weak_rescue'
              ? 25
              : config.focusMode === 'review_spaced'
                ? 18
                : 58) + focusBoost;
    } else {
      const recallDeficit = (1 - diag.posteriorRecall) * 55;
      const forgettingUrgency = (1 - diag.retrievability) * 48;
      const missPenalty = Math.min(35, diag.ewmaMisses * 18) + diag.consecutiveLosses * 14;
      const masteryDamp = p?.mastered && !facet.hasVersionGap ? 24 : 0;
      const facetGapBoost =
        facet.hasVersionGap && (config.answerTrack === 'hiragana' || config.answerTrack === 'dual')
          ? 14
          : facet.hasVersionGap
            ? 6
            : 0;
      const base =
        36 + recallDeficit + forgettingUrgency + missPenalty + facetGapBoost + focusBoost - masteryDamp;

      if (config.focusMode === 'version_gaps') {
        priority = facet.hasVersionGap
          ? 85 + facet.blindspotPriorityScore * 0.9 + missPenalty * 0.4 + focusBoost * 0.5
          : base * 0.45;
      } else if (config.focusMode === 'weak_rescue') {
        priority = base + (weak ? 55 : -10);
      } else if (config.focusMode === 'review_spaced') {
        priority = base + forgettingUrgency * 0.7 + 25;
      } else if (config.focusMode === 'new_discovery') {
        priority = base * 0.5;
      } else {
        // smart_fsrs
        priority = base;
      }
    }

    scored.push({ kanji: k, priority: priority + jitter, seen, weak, inFocus });
  }

  if (config.focusMode === 'smart_fsrs') {
    const seenItems = scored.filter((x) => x.seen).sort((a, b) => b.priority - a.priority);
    const unseenFocus = shuffleArray(
      scored.filter((x) => !x.seen && x.inFocus),
      rng
    );
    const unseenOther = shuffleArray(
      scored.filter((x) => !x.seen && !x.inFocus),
      rng
    );
    const unseenItems = [...unseenFocus, ...unseenOther];
    if (seenItems.length === 0) {
      return unseenItems.slice(0, count).map((x) => x.kanji);
    }
    const desiredNew = unseenItems.length > 0 ? Math.max(2, Math.round(count * 0.35)) : 0;
    const actualNew = Math.min(desiredNew, unseenItems.length);
    const actualRev = Math.min(count - actualNew, seenItems.length);
    const fill = count - actualNew - actualRev;
    return shuffleArray(
      [
        ...seenItems.slice(0, actualRev).map((x) => x.kanji),
        ...unseenItems.slice(0, actualNew + fill).map((x) => x.kanji),
      ],
      rng
    );
  }

  scored.sort((a, b) => b.priority - a.priority);
  return shuffleArray(scored.slice(0, count).map((x) => x.kanji), rng);
}

export interface Mode1SessionGradeReport {
  grade: 'S' | 'A' | 'B' | 'C' | 'D' | 'F';
  gradeLabel: string;
  accentHex: string;
  avgScore: number;
  lostCount: number;
  perfectCount: number;
  avgMisses: number;
  speedBonusTotal: number;
}

export function computeMode1SessionGrade(results: SessionResultItem[]): Mode1SessionGradeReport {
  if (results.length === 0) {
    return {
      grade: 'C',
      gradeLabel: 'Unscored',
      accentHex: '#94a3b8',
      avgScore: 0,
      lostCount: 0,
      perfectCount: 0,
      avgMisses: 0,
      speedBonusTotal: 0,
    };
  }
  const totalScore = results.reduce((s, r) => s + r.score, 0);
  const avgScore = Math.round(totalScore / results.length);
  const lostCount = results.filter((r) => r.lost || r.skipped || r.score === 0).length;
  const perfectCount = results.filter((r) => !r.lost && !r.skipped && r.wrongAttempts === 0 && r.score >= 95).length;
  const totalMisses = results.reduce((s, r) => s + r.wrongAttempts, 0);
  const avgMisses = Number((totalMisses / results.length).toFixed(2));
  const speedBonusTotal = results.reduce((s, r) => s + (r.speedBonus ?? 0), 0);

  const lossRatio = lostCount / results.length;
  let grade: Mode1SessionGradeReport['grade'] = 'F';
  let gradeLabel = 'Needs Forge';
  let accentHex = '#fb7185';

  if (avgScore >= 96 && lostCount === 0) {
    grade = 'S';
    gradeLabel = 'Sovereign Recall';
    accentHex = '#fef08a';
  } else if (avgScore >= 86 && lossRatio <= 0.12) {
    grade = 'A';
    gradeLabel = 'Razor Fluency';
    accentHex = '#34d399';
  } else if (avgScore >= 74 && lossRatio <= 0.25) {
    grade = 'B';
    gradeLabel = 'Steady Temper';
    accentHex = '#38bdf8';
  } else if (avgScore >= 60) {
    grade = 'C';
    gradeLabel = 'Forging Ahead';
    accentHex = '#a78bfa';
  } else if (avgScore >= 42) {
    grade = 'D';
    gradeLabel = 'Rough Iron';
    accentHex = '#fb923c';
  }

  return {
    grade,
    gradeLabel,
    accentHex,
    avgScore,
    lostCount,
    perfectCount,
    avgMisses,
    speedBonusTotal,
  };
}

// =============================================================================
// SMART GUIDED PRE-GAME SETUP ADVISOR ("RECOMMENDED FOR YOU")
// Analyzes live player history in the selected stage (unseen count, English-only
// crutches, version blindspots, failing/shaky kanji, and FSRS due reviews) and
// produces a tailored 1-click session configuration with clear rationale!
// =============================================================================

export interface RecommendedMode1Plan {
  headline: string;
  rationale: string;
  badgeText: string;
  accentHex: string;
  config: Mode1SessionConfig;
  isSurvivalRecommended: boolean;
  stats: {
    englishOnlyCount: number;
    versionGapCount: number;
    weakCount: number;
    unseenCount: number;
    dueCount: number;
    seenCount: number;
  };
}

export function buildRecommendedMode1Preset(
  stageKanji: KanjiEntry[],
  progressMap: Record<string, KanjiProgress>,
  stage: StageNumber,
  nowMs: number = Date.now()
): RecommendedMode1Plan {
  let seenCount = 0;
  let weakCount = 0;
  let dueCount = 0;
  let englishOnlyCount = 0;
  let versionGapCount = 0;

  for (const k of stageKanji) {
    const p = progressMap[k.char];
    const hasSeen = Boolean(
      p && (p.seenCount > 0 || (p.readingSeenCount ?? 0) > 0 || (p.typedReadings?.length ?? 0) > 0)
    );
    if (!hasSeen) continue;
    seenCount++;
    const diag = evaluateMode1KanjiPsychometrics(p, nowMs);
    if (diag.status === 'failing' || diag.status === 'shaky') weakCount++;
    if (diag.retrievability < 0.88) dueCount++;
    const facet = evaluateKanjiFacetProfile(k, p);
    if (facet.hasVersionGap) versionGapCount++;
    if (facet.status === 'english_only') englishOnlyCount++;
  }

  const unseenCount = Math.max(0, stageKanji.length - seenCount);
  const stats = {
    englishOnlyCount,
    versionGapCount,
    weakCount,
    unseenCount,
    dueCount,
    seenCount,
  };

  // Case 1: Brand new / very early in this stage -> Gentle Guided Discovery with Adaptive Immersion
  if (seenCount < 6) {
    return {
      headline: 'Gentle First-Contact Discovery',
      rationale: `${unseenCount} fresh kanji ahead in Stage ${stage}. Starts with comfortable English hooks, generous Lumen, and free first clues so you learn without guessing.`,
      badgeText: 'Best for Starting',
      accentHex: '#34d399',
      config: {
        roundCount: 8,
        difficulty: 'guided',
        choiceDensity: 'stage',
        focusMode: 'new_discovery',
        selectAllEnabled: true,
        answerTrack: 'dual',
        showKanaKindTags: false,
      },
      isSurvivalRecommended: false,
      stats,
    };
  }

  // Case 2: Heavy English-Only Crutch (>= 8 English-only kanji or >= 50% of seen kanji have 0 hiragana!)
  if (englishOnlyCount >= 8 || (seenCount >= 10 && englishOnlyCount / seenCount >= 0.45)) {
    return {
      headline: 'Break the English Crutch (かな Immersion)',
      rationale: `${englishOnlyCount} of your ${seenCount} seen kanji only have English proved (0 Japanese readings). Switch to Adaptive Immersion on Version Blindspots to unlock Hiragana readings & Tsukiyomi Aura.`,
      badgeText: `${englishOnlyCount} English-Only`,
      accentHex: '#f472b6',
      config: {
        roundCount: 10,
        difficulty: 'adaptive',
        choiceDensity: 'stage',
        focusMode: 'version_gaps',
        selectAllEnabled: true,
        answerTrack: 'dual',
        showKanaKindTags: false,
      },
      isSurvivalRecommended: false,
      stats,
    };
  }

  // Case 3: Significant Version Blindspots (knows 1 reading or 1 meaning, missing another)
  if (versionGapCount >= 6) {
    return {
      headline: 'Close Your Single-Version Blindspots',
      rationale: `${versionGapCount} kanji have partial coverage (you know one reading or meaning, missing another). Adaptive Immersion targets the exact missing version on each card.`,
      badgeText: `${versionGapCount} Version Gaps`,
      accentHex: '#f5d076',
      config: {
        roundCount: 10,
        difficulty: 'adaptive',
        choiceDensity: 'stage',
        focusMode: 'version_gaps',
        selectAllEnabled: true,
        answerTrack: 'dual',
        showKanaKindTags: false,
      },
      isSurvivalRecommended: false,
      stats,
    };
  }

  // Case 4: High Weak/Failing Backlog -> Focused Recovery with Guided support
  if (weakCount >= 8 && weakCount >= Math.round(seenCount * 0.35)) {
    return {
      headline: 'Stabilize Shaky & Failing Kanji',
      rationale: `${weakCount} kanji are currently shaky or failing. A focused 8-round recovery run with full hints and Study-First re-queueing will rebuild stability fast.`,
      badgeText: `${weakCount} Shaky`,
      accentHex: '#fbbf24',
      config: {
        roundCount: 8,
        difficulty: 'guided',
        choiceDensity: 'stage',
        focusMode: 'weak_rescue',
        selectAllEnabled: true,
        answerTrack: 'dual',
        showKanaKindTags: false,
      },
      isSurvivalRecommended: false,
      stats,
    };
  }

  // Case 5: Healthy Momentum -> Balanced Smart Adaptive Immersion (FSRS + New + Hiragana Progression)
  return {
    headline: 'Smart Adaptive Immersion (FSRS)',
    rationale: `${dueCount} due reviews and ${unseenCount} unseen kanji ready. Blends spaced recall, fresh discoveries, and automatic English → Hiragana → Words progression.`,
    badgeText: 'Balanced Growth',
    accentHex: '#38bdf8',
    config: {
      roundCount: 10,
      difficulty: 'adaptive',
      choiceDensity: 'stage',
      focusMode: 'smart_fsrs',
      selectAllEnabled: true,
      answerTrack: 'dual',
      showKanaKindTags: false,
    },
    isSurvivalRecommended: false,
    stats,
  };
}
