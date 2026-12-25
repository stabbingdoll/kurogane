import { ALL_STARTER_WORDS } from '../data/characterWorlds/characterWorlds';
import { getKanjiByChar } from '../data/kanjiCatalog';
import { getUnifiedKanjiSummary } from '../data/expansionKanji';
import {
  KanjiProgress,
  MainframeAuraConfig,
  Mode2AdaptiveTier,
  PlayerSaveData,
} from '../types/kanji';
import { katakanaToHiragana, romajiToHiragana } from '../utils/japanese';
import { getActiveAuraConfig } from './auraConfig';
import { MODE2_BALANCE_CONFIG } from './balanceConfig';
import {
  evaluateKanjiPsychometrics,
  KanjiPsychometricStatus,
} from './mode2Psychometrics';

export interface Mode2AdaptiveProfile {
  tier: Mode2AdaptiveTier;
  tierLabel: string;
  masteryScore: number; // 0..100
  struggleIndex: number; // 0..100
  attempts: number;
  accuracyPct: number;
  hintRatePct: number;
  avgResponseMs: number | null;
  consecutiveClean: number;
  consecutiveFailures: number;
  failedAfterHintCount: number;
  isEnhancedChallenge: boolean;
  needsSpeedCalibration: boolean;
  isStruggling: boolean;
  dynamicAidActive: boolean;
  /** Tier 1 = short N5/N4 baseline lines; Tier 2 = full natural heroine VN dialogue */
  sentenceTier: 1 | 2;
  reasons: string[];
}

export interface Mode2PromotionStatus {
  currentStage: number; // 0..5
  nextStage: number | null; // 1..5 or null at max
  stageXp: number;
  stageXpCap: number;
  cleanReps: number;
  requiredCleanReps: number;
  distinctWords: number;
  requiredWords: number;
  xpCapped: boolean;
  promotionReady: boolean;
  progressPct: number;
  summaryLabel: string;
}

export interface StudyPlanKanjiNote {
  char: string;
  meaning: string;
  readings: string[];
  accuracyPct: number;
  avgResponseMs: number | null;
  struggleIndex: number;
  hintRatePct: number;
  failedAfterHintCount: number;
  recommendation: string;
  sampleWords: string[];
  /** v6 Psychometric failure & mastery fields */
  psychometricStatus: KanjiPsychometricStatus;
  statusLabel: string;
  statusAccentHex: string;
  recallPct: number;
  lossCount: number;
  avgMisses: number;
  paceRatio: number;
  stabilityDays: number;
}

export interface Mode2StudyActionPlan {
  shouldIntervene: boolean;
  headline: string;
  supportiveNote: string;
  strengths: StudyPlanKanjiNote[];
  weaknesses: StudyPlanKanjiNote[];
  recommendedKanji: string[];
  dynamicAidEnabledCount: number;
}

export interface Mode2PromotionValidationResult {
  passed: boolean;
  readingMatched: boolean;
  wordMatched: boolean;
  normalizedReadingInput: string;
  normalizedWordInput: string;
  expectedReadings: string[];
  expectedWords: Array<{ word: string; reading: string; meaning: string }>;
  feedback: string;
}

export const ADAPTIVE_THRESHOLDS = MODE2_BALANCE_CONFIG.adaptiveThresholds;

let cachedMode2WordCounts: Map<string, number> | null = null;

/**
 * Counts how many distinct heroine Mode 2 vocabulary words contain a given kanji.
 * Used to clamp Promotion Gate word-variety requirements so rare kanji can never soft-lock.
 */
export function getAvailableMode2WordCountForKanji(char: string): number {
  if (!cachedMode2WordCounts) {
    const sets = new Map<string, Set<string>>();
    for (const entry of ALL_STARTER_WORDS) {
      for (const k of entry.kanjiChars) {
        let bucket = sets.get(k);
        if (!bucket) {
          bucket = new Set<string>();
          sets.set(k, bucket);
        }
        bucket.add(entry.word);
      }
    }
    cachedMode2WordCounts = new Map<string, number>();
    for (const [k, s] of sets.entries()) {
      cachedMode2WordCounts.set(k, s.size);
    }
  }
  return cachedMode2WordCounts.get(char) ?? 0;
}

/**
 * Silent behavioral analytics & adaptive difficulty classifier for Mode 2.0 & 2.5.
 *
 * Weighted Mastery Score (M, 0..100):
 * - AccuracyScore (45%): cleanSolveRate * 45
 * - IndependenceScore (25%): max(0, (1 - hintRate) * 25 - failedAfterHintCount * 8)
 * - SpeedScore (15%): 15 at <=3.5s, linear to 6 at 7.0s, linear to 0 at >=12.0s
 * - StreakScore (15%): min(15, consecutiveClean * 5)
 *
 * Struggle Index (S, 0..100):
 * - failRate * 45 + hintRate * 25 + min(30, failedAfterHintCount * 15) + slowFactor * 15
 */
export function computeMode2AdaptiveProfile(progress?: KanjiProgress): Mode2AdaptiveProfile {
  if (!progress) {
    return {
      tier: 'baseline',
      tierLabel: 'Baseline Entry',
      masteryScore: 0,
      struggleIndex: 0,
      attempts: 0,
      accuracyPct: 0,
      hintRatePct: 0,
      avgResponseMs: null,
      consecutiveClean: 0,
      consecutiveFailures: 0,
      failedAfterHintCount: 0,
      isEnhancedChallenge: false,
      needsSpeedCalibration: false,
      isStruggling: false,
      dynamicAidActive: false,
      sentenceTier: 1,
      reasons: ['New Mode 2 kanji — starting on clear N5/N4 baseline sentences.'],
    };
  }

  const totalAttempts = (progress.mode2Attempts ?? 0) + (progress.mode25Attempts ?? 0);
  const history = progress.mode2RecentHistory ?? [];

  // Derive clean & wrong stats from live telemetry (with clean fallback for legacy saves)
  const wrongAttempts = progress.mode2WrongAttempts ?? 0;
  const hintsUsed = progress.mode2HintsUsed ?? 0;
  const failedAfterHintCount = progress.mode2FailedAfterHintCount ?? 0;
  const consecutiveClean = progress.mode2ConsecutiveClean ?? 0;
  const consecutiveFailures = progress.mode2ConsecutiveFailures ?? 0;

  let cleanRate = 0;
  let failRate = 0;
  let hintRate = 0;

  if (history.length > 0) {
    const cleanCount = history.filter((h) => h.clean).length;
    const failedCount = history.filter((h) => !h.clean).length;
    const hintCount = history.filter((h) => h.usedHint).length;
    cleanRate = cleanCount / history.length;
    failRate = failedCount / history.length;
    hintRate = hintCount / history.length;
  } else if (totalAttempts > 0) {
    const cleanApprox = Math.max(0, totalAttempts - wrongAttempts);
    cleanRate = Math.max(0, Math.min(1, cleanApprox / totalAttempts));
    failRate = Math.max(0, Math.min(1, wrongAttempts / Math.max(1, totalAttempts)));
    hintRate = Math.max(0, Math.min(1, hintsUsed / Math.max(1, totalAttempts)));
  }

  const avgResponseMs =
    progress.mode2AvgResponseMs != null && progress.mode2AvgResponseMs > 0
      ? Math.round(progress.mode2AvgResponseMs)
      : (progress.mode2TimedSolves ?? 0) > 0 && (progress.mode2TotalResponseMs ?? 0) > 0
        ? Math.round((progress.mode2TotalResponseMs ?? 0) / (progress.mode2TimedSolves ?? 1))
        : null;

  // Compare equivalent tasks at par. Retain the historical cutoff only for uninstrumented saves.
  const ratios = history.flatMap(h => h.paceRatio && h.paceRatio > 0 ? [h.paceRatio] : []);
  const normalizedMs = ratios.length
    ? ADAPTIVE_THRESHOLDS.enhancedMaxAvgMs * ratios.reduce((sum, x) => sum + x, 0) / ratios.length
    : avgResponseMs;

  // Weighted Mastery Score M (0..100)
  const accuracyScore = cleanRate * 45;
  const recentPostHintPenalty = Math.min(25, failedAfterHintCount * 8);
  const independenceScore = Math.max(0, (1 - hintRate) * 25 - recentPostHintPenalty);

  let speedScore = 9; // neutral before timer calibration
  if (normalizedMs !== null) {
    if (normalizedMs <= ADAPTIVE_THRESHOLDS.fastResponseMs) {
      speedScore = 15;
    } else if (normalizedMs <= ADAPTIVE_THRESHOLDS.moderateResponseMs) {
      const ratio =
        (normalizedMs - ADAPTIVE_THRESHOLDS.fastResponseMs) /
        (ADAPTIVE_THRESHOLDS.moderateResponseMs - ADAPTIVE_THRESHOLDS.fastResponseMs);
      speedScore = 15 - ratio * 9; // 15 -> 6
    } else if (normalizedMs < ADAPTIVE_THRESHOLDS.verySlowResponseMs) {
      const ratio =
        (normalizedMs - ADAPTIVE_THRESHOLDS.moderateResponseMs) /
        (ADAPTIVE_THRESHOLDS.verySlowResponseMs - ADAPTIVE_THRESHOLDS.moderateResponseMs);
      speedScore = 6 * (1 - ratio); // 6 -> 0
    } else {
      speedScore = 0;
    }
  }

  const streakScore = Math.min(15, consecutiveClean * 5);
  const masteryScore =
    totalAttempts === 0
      ? 0
      : Math.max(0, Math.min(100, Math.round(accuracyScore + independenceScore + speedScore + streakScore)));

  // Weighted Struggle Index S (0..100)
  const slowFactor =
    normalizedMs === null
      ? 0
      : normalizedMs >= ADAPTIVE_THRESHOLDS.slowResponseMs
        ? 1.0
        : normalizedMs >= 6500
          ? 0.5
          : 0;
  const struggleIndex =
    totalAttempts === 0
      ? 0
      : Math.max(
          0,
          Math.min(
            100,
            Math.round(
              failRate * 45 +
                hintRate * 25 +
                Math.min(30, failedAfterHintCount * 15) +
                slowFactor * 15
            )
          )
        );

  const accuracyPct = Math.round(cleanRate * 100);
  const hintRatePct = Math.round(hintRate * 100);
  const reasons: string[] = [];

  // 1. Struggling Detection (highest intervention priority — includes explicit Mode 2 losses & Bayesian failing tier)
  const psycho = evaluateKanjiPsychometrics(progress);
  const lossCount = progress.mode2LossCount ?? 0;
  const consecutiveLosses = progress.mode2ConsecutiveLosses ?? 0;
  const isStruggling =
    totalAttempts >= 1 &&
    (psycho.status === 'failing' ||
      consecutiveLosses >= 1 ||
      struggleIndex >= ADAPTIVE_THRESHOLDS.struggleScoreThreshold ||
      consecutiveFailures >= ADAPTIVE_THRESHOLDS.struggleConsecutiveFails ||
      failedAfterHintCount >= ADAPTIVE_THRESHOLDS.strugglePostHintFails ||
      (totalAttempts >= 2 && failRate >= 0.45) ||
      (normalizedMs !== null && normalizedMs >= 10000 && hintRate >= 0.5));

  if (isStruggling) {
    if (lossCount >= 1) {
      reasons.push(
        `${psycho.statusLabel}: ${lossCount} lost round${lossCount === 1 ? '' : 's'} (${psycho.recallPct}% Bayesian recall · ${psycho.ewmaMisses.toFixed(1)} avg misses)`
      );
    }
    if (failedAfterHintCount >= 1) {
      reasons.push(`Missed ${failedAfterHintCount}× even after revealing a hint`);
    }
    if (consecutiveFailures >= 2) {
      reasons.push(`${consecutiveFailures} recent rough rounds in a row`);
    }
    if (avgResponseMs !== null && normalizedMs !== null && normalizedMs >= 9000) {
      reasons.push(`Long recall hesitation (${(avgResponseMs / 1000).toFixed(1)}s avg)`);
    }
    if (reasons.length === 0) {
      reasons.push(`Elevated struggle index (${struggleIndex}/100) — targeted aid activated`);
    }

    return {
      tier: 'struggling',
      tierLabel: 'Recovery Coaching',
      masteryScore,
      struggleIndex,
      attempts: totalAttempts,
      accuracyPct,
      hintRatePct,
      avgResponseMs,
      consecutiveClean,
      consecutiveFailures,
      failedAfterHintCount,
      isEnhancedChallenge: false,
      needsSpeedCalibration: false,
      isStruggling: true,
      dynamicAidActive: true,
      sentenceTier: 1,
      reasons,
    };
  }

  // 2. High Mastery (Fast & Accurate) -> Enhanced Difficulty Zero-Aid Challenge
  const isEnhancedChallenge =
    totalAttempts >= ADAPTIVE_THRESHOLDS.enhancedMinAttempts &&
    masteryScore >= ADAPTIVE_THRESHOLDS.enhancedMinMastery &&
    accuracyPct >= ADAPTIVE_THRESHOLDS.enhancedMinAccuracy &&
    consecutiveClean >= ADAPTIVE_THRESHOLDS.enhancedMinStreak &&
    hintRatePct <= ADAPTIVE_THRESHOLDS.enhancedMaxHintRate &&
    avgResponseMs !== null &&
    normalizedMs !== null && normalizedMs <= ADAPTIVE_THRESHOLDS.enhancedMaxAvgMs;

  if (isEnhancedChallenge) {
    reasons.push(
      `Fast independent mastery (${accuracyPct}% clean · ${(avgResponseMs / 1000).toFixed(1)}s avg · ${consecutiveClean}× streak)`
    );
    return {
      tier: 'enhanced_no_aid',
      tierLabel: 'Enhanced Difficulty',
      masteryScore,
      struggleIndex,
      attempts: totalAttempts,
      accuracyPct,
      hintRatePct,
      avgResponseMs,
      consecutiveClean,
      consecutiveFailures,
      failedAfterHintCount,
      isEnhancedChallenge: true,
      needsSpeedCalibration: false,
      isStruggling: false,
      dynamicAidActive: false,
      sentenceTier: 2,
      reasons,
    };
  }

  // 3. Steady / Hesitant Mastery (Accurate but Slow) -> Speed Calibration Tier 2
  const needsSpeedCalibration =
    totalAttempts >= ADAPTIVE_THRESHOLDS.steadyMinAttempts &&
    accuracyPct >= ADAPTIVE_THRESHOLDS.steadyMinAccuracy &&
    (masteryScore >= 60 || (normalizedMs !== null && normalizedMs > ADAPTIVE_THRESHOLDS.enhancedMaxAvgMs));

  if (needsSpeedCalibration) {
    if (avgResponseMs !== null && normalizedMs !== null && normalizedMs > ADAPTIVE_THRESHOLDS.enhancedMaxAvgMs) {
      reasons.push(
        `Strong accuracy (${accuracyPct}%), pacing down from ${(avgResponseMs / 1000).toFixed(1)}s toward task par to unlock Enhanced Difficulty`
      );
    } else {
      reasons.push(
        `Steady accuracy (${accuracyPct}%) — build a 3× clean streak to unlock Enhanced Difficulty`
      );
    }
    return {
      tier: 'speed_calibration',
      tierLabel: 'Steady Calibration',
      masteryScore,
      struggleIndex,
      attempts: totalAttempts,
      accuracyPct,
      hintRatePct,
      avgResponseMs,
      consecutiveClean,
      consecutiveFailures,
      failedAfterHintCount,
      isEnhancedChallenge: false,
      needsSpeedCalibration: true,
      isStruggling: false,
      dynamicAidActive: false,
      sentenceTier: 2,
      reasons,
    };
  }

  // 4. Baseline Entry (accessible Tier 1 N5/N4 sentences)
  reasons.push('Building Mode 2 familiarity on clear N5/N4 baseline sentences');
  return {
    tier: 'baseline',
    tierLabel: 'Baseline Entry',
    masteryScore,
    struggleIndex,
    attempts: totalAttempts,
    accuracyPct,
    hintRatePct,
    avgResponseMs,
    consecutiveClean,
    consecutiveFailures,
    failedAfterHintCount,
    isEnhancedChallenge: false,
    needsSpeedCalibration: false,
    isStruggling: false,
    dynamicAidActive: Boolean(progress.mode2DynamicAidActive),
    sentenceTier: 1,
    reasons,
  };
}

/**
 * Evaluates a kanji's Mode 2 Mastery Stage (0..5), hard XP cap, and Type-Bar Promotion Gate readiness.
 * Prevents automatic XP level-ups: once stageXp hits stageXpCap, the kanji stays capped until passing
 * the Mode 2.0 Type-Bar Verification Test.
 */
export function computeMode2PromotionStatus(
  progress?: KanjiProgress,
  config?: MainframeAuraConfig
): Mode2PromotionStatus {
  const cfg = config ?? getActiveAuraConfig();
  const currentStage = Math.max(0, Math.min(5, Math.floor(progress?.mode2MasteryStage ?? 0)));
  const availableWords = progress?.char ? getAvailableMode2WordCountForKanji(progress.char) : 0;
  const clampWordReq = (configured: number) =>
    availableWords > 0 ? Math.max(1, Math.min(configured, availableWords)) : 1;

  if (currentStage >= 5) {
    const cap = Math.max(20, Math.round(cfg.promotionXpCaps[4]));
    return {
      currentStage: 5,
      nextStage: null,
      stageXp: cap,
      stageXpCap: cap,
      cleanReps: progress?.mode2CleanReps ?? 0,
      requiredCleanReps: Math.max(1, Math.round(cfg.promotionMinCleanReps[4])),
      distinctWords: progress?.mode2AcquaintedWords?.length ?? 0,
      requiredWords: clampWordReq(cfg.promotionRequiredWords[4]),
      xpCapped: false,
      promotionReady: false,
      progressPct: 100,
      summaryLabel: 'Stage V · Apex Mastery Verified',
    };
  }

  const stageXpCap = Math.max(20, Math.round(cfg.promotionXpCaps[currentStage]));
  const requiredCleanReps = Math.max(1, Math.round(cfg.promotionMinCleanReps[currentStage]));
  const requiredWords = clampWordReq(cfg.promotionRequiredWords[currentStage]);

  const rawStageXp = Math.max(0, Math.floor(progress?.mode2StageXp ?? 0));
  const stageXp = Math.min(stageXpCap, rawStageXp);
  const cleanReps = progress?.mode2CleanReps ?? 0;
  const distinctWords = progress?.mode2AcquaintedWords?.length ?? 0;

  const xpCapped = stageXp >= stageXpCap;
  const promotionReady =
    (xpCapped && cleanReps >= requiredCleanReps && distinctWords >= requiredWords);

  const xpPct = Math.min(100, Math.round((stageXp / Math.max(1, stageXpCap)) * 100));
  const repPct = Math.min(100, Math.round((cleanReps / Math.max(1, requiredCleanReps)) * 100));
  const wordPct = Math.min(100, Math.round((distinctWords / Math.max(1, requiredWords)) * 100));
  const progressPct = promotionReady
    ? 100
    : Math.min(99, Math.round(xpPct * 0.6 + repPct * 0.25 + wordPct * 0.15));

  const nextStage = currentStage + 1;
  const summaryLabel = promotionReady
    ? `Stage ${nextStage} Trial Ready — Type-Bar Verification Required`
    : xpCapped
      ? `XP Capped (${stageXp}/${stageXpCap}) · Need ${Math.max(0, requiredCleanReps - cleanReps)} more reps / ${Math.max(0, requiredWords - distinctWords)} words`
      : `Stage ${currentStage} → ${nextStage} (${stageXp}/${stageXpCap} XP)`;

  return {
    currentStage,
    nextStage,
    stageXp,
    stageXpCap,
    cleanReps,
    requiredCleanReps,
    distinctWords,
    requiredWords,
    xpCapped,
    promotionReady,
    progressPct,
    summaryLabel,
  };
}

/**
 * Generates a personalized Study Action Plan breaking down Strengths vs. Weaknesses
 * and exact kanji/meanings to review whenever Struggling Detection fires.
 */
export function buildMode2StudyActionPlan(
  save: PlayerSaveData,
  focusChar?: string
): Mode2StudyActionPlan {
  const strengths: StudyPlanKanjiNote[] = [];
  const weaknesses: StudyPlanKanjiNote[] = [];
  let dynamicAidEnabledCount = 0;

  for (const [char, prog] of Object.entries(save.progress)) {
    const totalAttempts = (prog.mode2Attempts ?? 0) + (prog.mode25Attempts ?? 0);
    if (totalAttempts === 0) continue;

    const adaptive = computeMode2AdaptiveProfile(prog);
    const psycho = evaluateKanjiPsychometrics(prog);
    const catalogEntry = getKanjiByChar(char);
    const unified = getUnifiedKanjiSummary(char);
    const meaning = catalogEntry?.meaning ?? unified?.meaning ?? 'context kanji';
    const readings = catalogEntry
      ? [...catalogEntry.kun, ...catalogEntry.on].slice(0, 3)
      : unified?.reading
        ? [unified.reading]
        : [];
    const sampleWords = (prog.mode2AcquaintedWords ?? []).slice(0, 3);

    if (adaptive.dynamicAidActive) dynamicAidEnabledCount += 1;

    if (adaptive.isStruggling || psycho.status === 'failing') {
      let recommendation = `Review 「${char}」 (${meaning}) in short baseline sentences with Romaji active.`;
      if (psycho.status === 'failing' || psycho.lossCount >= 2) {
        recommendation = `Failing 「${char}」 (${meaning}) — ${psycho.lossCount} loss${psycho.lossCount === 1 ? '' : 'es'}, ${psycho.ewmaMisses.toFixed(1)} avg misses (${psycho.recallPct}% recall). Lock in one anchor word before retrying.`;
      } else if (psycho.lossCount === 1) {
        recommendation = `Lost 1 round on 「${char}」 (${meaning}) — ${psycho.recallPct}% Bayesian recall. Replay once with context clues to rebuild memory stability (${psycho.stabilityDays}d).`;
      } else if (adaptive.failedAfterHintCount >= 1) {
        recommendation = `Slow down on 「${char}」 (${meaning}) — tie its core meaning to a single familiar word before guessing.`;
      } else if (adaptive.avgResponseMs !== null && adaptive.avgResponseMs >= 9000) {
        recommendation = `Practice quick recognition on 「${char}」 (${meaning}) — readings: ${readings.join('・') || 'check codex'}.`;
      }

      weaknesses.push({
        char,
        meaning,
        readings,
        accuracyPct: adaptive.accuracyPct,
        avgResponseMs: adaptive.avgResponseMs,
        struggleIndex: adaptive.struggleIndex,
        hintRatePct: adaptive.hintRatePct,
        failedAfterHintCount: adaptive.failedAfterHintCount,
        recommendation,
        sampleWords,
        psychometricStatus: psycho.status,
        statusLabel: psycho.statusLabel,
        statusAccentHex: psycho.accentHex,
        recallPct: psycho.recallPct,
        lossCount: psycho.lossCount,
        avgMisses: psycho.ewmaMisses,
        paceRatio: psycho.ewmaPaceRatio,
        stabilityDays: psycho.stabilityDays,
      });
    } else if (
      adaptive.isEnhancedChallenge ||
      adaptive.needsSpeedCalibration ||
      adaptive.masteryScore >= 70 ||
      psycho.status === 'solid'
    ) {
      strengths.push({
        char,
        meaning,
        readings,
        accuracyPct: adaptive.accuracyPct,
        avgResponseMs: adaptive.avgResponseMs,
        struggleIndex: adaptive.struggleIndex,
        hintRatePct: adaptive.hintRatePct,
        failedAfterHintCount: adaptive.failedAfterHintCount,
        recommendation: adaptive.isEnhancedChallenge
          ? `Ready for zero-aid Enhanced Difficulty (+50% XP bonus) · ${psycho.stabilityDays}d stability.`
          : `Strong ${psycho.recallPct}% Bayesian recall (${psycho.ewmaPaceRatio.toFixed(2)}× par) · ${psycho.stabilityDays}d memory stability.`,
        sampleWords,
        psychometricStatus: psycho.status,
        statusLabel: psycho.statusLabel,
        statusAccentHex: psycho.accentHex,
        recallPct: psycho.recallPct,
        lossCount: psycho.lossCount,
        avgMisses: psycho.ewmaMisses,
        paceRatio: psycho.ewmaPaceRatio,
        stabilityDays: psycho.stabilityDays,
      });
    }
  }

  // Prioritize focused kanji at top of weaknesses if struggling
  weaknesses.sort((a, b) => {
    if (focusChar && a.char === focusChar && b.char !== focusChar) return -1;
    if (focusChar && b.char === focusChar && a.char !== focusChar) return 1;
    return b.struggleIndex - a.struggleIndex;
  });

  strengths.sort((a, b) => b.accuracyPct - a.accuracyPct);

  const shouldIntervene = weaknesses.length > 0;
  const focusWeak = focusChar ? weaknesses.find((w) => w.char === focusChar) : weaknesses[0];

  const headline = focusWeak
    ? `Targeted Coaching for 「${focusWeak.char}」 (${focusWeak.meaning})`
    : weaknesses.length > 0
      ? `Study Action Plan · ${weaknesses.length} Kanji Need Reinforcement`
      : 'Strong Momentum — No Weak Spots Detected';

  const supportiveNote = focusWeak
    ? `You are working hard on 「${focusWeak.char}」. We switched follow-up rounds to clear baseline sentences with dynamic aid until your recall clicks cleanly.`
    : weaknesses.length > 0
      ? `Focus on the ${Math.min(3, weaknesses.length)} priority kanji below first—targeted dynamic aid is active to help you recover smoothly.`
      : 'Your Mode 2 recall accuracy and response pace look steady. Keep pushing clean streaks to trigger Enhanced Difficulty.';

  return {
    shouldIntervene,
    headline,
    supportiveNote,
    strengths: strengths.slice(0, 4),
    weaknesses: weaknesses.slice(0, 5),
    recommendedKanji: weaknesses.slice(0, 5).map((w) => w.char),
    dynamicAidEnabledCount,
  };
}

function normalizeJapaneseTyping(input: string): string {
  const trimmed = input.trim().toLowerCase().replace(/[\s・\-.'’]/g, '');
  if (!trimmed) return '';
  const hasLatin = /[a-z]/.test(trimmed);
  const converted = hasLatin ? romajiToHiragana(trimmed) : trimmed;
  return katakanaToHiragana(converted).replace(/[\s・\-.'’]/g, '');
}

function stripOkurigana(reading: string): string {
  return katakanaToHiragana(reading.split('.')[0] ?? reading).replace(/[-・\s]/g, '');
}

/**
 * Validates a Mode 2.0 Type-Bar Mastery Gate verification attempt:
 * - Step 1: Must type a valid reading for the target kanji (hiragana or romaji)
 * - Step 2: Must type a practiced Mode 2 vocabulary word (in native kanji, hiragana, or romaji)
 * Zero hints allowed — demonstrates true active recall before unlocking the next mastery tier & aura evolution.
 */
export function validateMode2PromotionSubmission(params: {
  targetChar: string;
  readingInput: string;
  wordInput: string;
  practicedWords: Array<{ word: string; reading: string; meaning: string }>;
}): Mode2PromotionValidationResult {
  const catalogEntry = getKanjiByChar(params.targetChar);
  const unified = getUnifiedKanjiSummary(params.targetChar);

  const expectedReadingsSet = new Set<string>();
  if (catalogEntry) {
    for (const r of [...catalogEntry.kun, ...catalogEntry.on]) {
      const full = katakanaToHiragana(r.replace(/[.\-・\s]/g, ''));
      const stem = stripOkurigana(r);
      if (full) expectedReadingsSet.add(full);
      if (stem) expectedReadingsSet.add(stem);
    }
  }
  if (unified?.reading) {
    for (const part of unified.reading.split(/[・,、/\s]+/)) {
      const clean = katakanaToHiragana(part.replace(/[.\-]/g, ''));
      if (clean) expectedReadingsSet.add(clean);
    }
  }
  for (const w of params.practicedWords) {
    const cleanWordReading = katakanaToHiragana(w.reading.trim());
    if (cleanWordReading && w.word === params.targetChar) {
      expectedReadingsSet.add(cleanWordReading);
    }
  }

  const expectedReadings = [...expectedReadingsSet];
  const normalizedReadingInput = normalizeJapaneseTyping(params.readingInput);
  const normalizedWordInput = normalizeJapaneseTyping(params.wordInput);
  const rawWordTrim = params.wordInput.trim();

  const readingMatched =
    normalizedReadingInput.length > 0 &&
    expectedReadings.some((exp) => exp === normalizedReadingInput);

  const wordMatched =
    params.practicedWords.length === 0
      ? readingMatched
      : normalizedWordInput.length > 0 &&
        params.practicedWords.some((w) => {
          const normTargetReading = katakanaToHiragana(w.reading.replace(/[\s・\-]/g, ''));
          return rawWordTrim === w.word || normalizedWordInput === normTargetReading;
        });

  const passed = readingMatched && wordMatched;

  let feedback = 'Promotion Trial passed! Mastery stage advanced and gated aura tier unlocked.';
  if (!readingMatched && !wordMatched) {
    feedback = 'Neither the kanji reading nor a practiced vocabulary word matched. Review and try again after another rep.';
  } else if (!readingMatched) {
    feedback = 'Vocabulary word matched, but the kanji reading did not match a valid reading for this character.';
  } else if (!wordMatched) {
    feedback = 'Kanji reading matched! Now type one of the Mode 2 vocabulary words you practiced (kana, romaji, or kanji).';
  }

  return {
    passed,
    readingMatched,
    wordMatched,
    normalizedReadingInput,
    normalizedWordInput,
    expectedReadings,
    expectedWords: params.practicedWords,
    feedback,
  };
}
