/**
 * KUROGANE · Unified Lumen × Expected Difficulty × Stakes Engine
 *
 * Pure TypeScript module (zero CSS/DOM imports; Node ESM testable).
 * Single source of truth shared by:
 *   - Mode 1 Pre-Session Stakes Preview
 *   - Mode 1 Live Gameplay Balance Equation & Result Breakdown
 *   - AI.RI Tactical Commentary
 *   - Cross-Mode Evidence Weighting (Aura 3.0)
 *
 * Guardrails:
 *   - Zero deprecated Mode 2 / 2.5 dependency (`mode2*` fields are never read).
 *   - Higher stakes increase eligible evidence weight (`weightedScore`), NEVER elapsed
 *     calendar time (Singularity) or distinct vocabulary/reading/context counts.
 *   - Hard mode locks the hint shop honestly (`startingPoints = 0`, `shopLocked = true`).
 */

import type {
  KanjiEntry,
  KanjiProgress,
  Mode1AnswerTrack,
} from '../types/kanji';
import { evaluateKanjiFacetProfile } from './kanjiFacetTracker';
import { MODE2_PSYCHOMETRIC_CONFIG } from './mode2Psychometrics';
import { facetRecall } from './retrieval';

const DAY_MS = 86_400_000;

export type StakesBand = 'low' | 'standard' | 'high' | 'extreme';
export type DifficultyBand = 'gentle' | 'balanced' | 'demanding' | 'crucible';
export type LumenPressureBand = 'ample' | 'tactical' | 'tight' | 'locked';
export type Mode1RoundFormat = 'single' | 'select-all' | 'active_recall';
export type ActiveEvidenceMode =
  | 'mode1'
  | 'mode1_typing'
  | 'fude'
  | 'kiwami'
  | 'rescue'
  | 'living'
  | 'listening'
  | 'field_archive';

export interface ItemExpectedDifficulty {
  char: string;
  promptType: 'english' | 'hiragana';
  format: Mode1RoundFormat;
  targetKey?: string;
  /** Calibrated probability of unaided first-try success [0.05..0.97]. */
  predictedSuccessProb: number;
  /** Standard error / epistemic uncertainty [0.05..0.38]. */
  uncertainty: number;
  /** Information-theoretic challenge C_i = -ln(max(0.05, p_i)). */
  expectedChallenge: number;
  /** Intrinsic catalog prior [0..1] (stage, frequency, reading complexity). */
  intrinsicDifficulty: number;
  /** True when kanji or target has zero independent demonstrations yet. */
  isNovelOrLearning: boolean;
}

export interface CalibratedLumenBudget {
  startingPoints: number;
  maxBankCap: number;
  freshCount: number;
  shakyCount: number;
  steadyCount: number;
  masteredCount: number;
  calibrationLabel: string;
  calibrationNote: string;
  factorSummary: string;
  expectedHintDemand: number;
  estimatedHintCoveragePct: number;
  probRunOutPct: number;
  shopLocked: boolean;
}

export interface LumenLedgerTransition {
  eventId: string;
  kind: 'earn' | 'spend' | 'refund' | 'stake_loss';
  amount: number;
  label?: string;
}

export interface LumenLedgerState {
  starting: number;
  cap: number;
  balance: number;
  earned: number;
  spent: number;
  refunded: number;
  stakeLost: number;
  netCapped: number;
  processedEventIds: string[];
}

export interface AuraPotentialSummary {
  label: string;
  rateLabel: string;
  multiplier: number;
  eligibleAuras: string[];
  note: string;
}

export interface SessionStakesProfile {
  expectedDifficultyBand: DifficultyBand;
  expectedDifficultyScore: number; // 0..100
  expectedAccuracyPct: number;
  expectedAccuracyRange: [number, number];
  confidenceLabel: 'Low (Sparse History)' | 'Moderate' | 'High';
  lumenRatingBand: LumenPressureBand;
  stakesBand: StakesBand;
  stakesMultiplier: number; // exact mean of realized per-round weights (0.85..1.85)
  /** Exact per-round realized clean evidence weight for every item in queue (synced to reducers!). */
  roundWeights: number[];
  /** Average clean weight for choice rounds in this session. */
  choiceWeight: number;
  /** Average clean weight for Active Recall typing rounds (null if 0 planned typing rounds). */
  typingWeight: number | null;
  budget: CalibratedLumenBudget;
  auraPotentialSummary: AuraPotentialSummary;
  factorBullets: string[];
  itemPredictions: ItemExpectedDifficulty[];
  /** Snapshot of settings used to lock rules for the run. */
  settingsSnapshot: {
    stage: number;
    roundCount: number;
    difficulty: 'discovery' | 'guided' | 'adaptive' | 'hard';
    choiceCount: number;
    selectAllEnabled: boolean;
    answerTrack: Mode1AnswerTrack;
    isSurvivalMode: boolean;
    activeRecallRatio: number;
  };
}

export interface CrossModeEvidenceWeight {
  weight: number;
  realizedIndependence: number;
  reason: string;
}

// =============================================================================
// 1. PURE MATH HELPERS
// =============================================================================

function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return Math.max(lo, Math.min(hi, v));
}

function logit(p: number): number {
  const cp = clamp(p, 0.02, 0.98);
  return Math.log(cp / (1 - cp));
}

function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-clamp(x, -8, 8)));
}

export function computeIntrinsicKanjiDifficulty(kanji: KanjiEntry): number {
  const stagePrior = clamp((kanji.stage - 1) / 6, 0, 1); // 0..1
  const freqPrior = clamp(Math.log1p(kanji.freqRank ?? 800) / Math.log1p(2600), 0.1, 1);
  const strokePrior = clamp(((kanji.strokes ?? 8) - 2) / 18, 0, 1);
  const polysemyPrior = clamp(((kanji.allMeanings?.length ?? 1) - 1) / 5, 0, 1);
  return Number(
    clamp(stagePrior * 0.42 + freqPrior * 0.30 + strokePrior * 0.14 + polysemyPrior * 0.14, 0.08, 0.95).toFixed(3)
  );
}

// =============================================================================
// 2. CANONICAL LUMEN BALANCE EQUATION (IDEMPOTENT, ZERO CURRENCY CREATION)
// =============================================================================

export function createLumenLedgerState(starting: number, cap: number): LumenLedgerState {
  const safeCap = Math.max(0, Math.round(cap));
  const safeStart = safeCap === 0 ? 0 : Math.round(clamp(starting, 0, safeCap));
  return {
    starting: safeStart,
    cap: safeCap,
    balance: safeStart,
    earned: 0,
    spent: 0,
    refunded: 0,
    stakeLost: 0,
    netCapped: 0,
    processedEventIds: [],
  };
}

/**
 * Applies a single idempotent Lumen transition following:
 *   B_next = clamp(B_now + valid_earnings - valid_spending - valid_stakes, 0, cap)
 * Deduplicates strictly by `eventId` and caps refunds at total prior unrefunded spending
 * so retries, cancellations, and refunds can NEVER mint currency.
 */
export function applyLumenTransition(
  ledger: LumenLedgerState,
  tx: LumenLedgerTransition
): LumenLedgerState {
  if (!tx.eventId || ledger.processedEventIds.includes(tx.eventId)) {
    return ledger;
  }
  const amt = Math.max(0, Math.round(Number.isFinite(tx.amount) ? tx.amount : 0));
  const nextIds = [...ledger.processedEventIds, tx.eventId].slice(-128);

  if (amt === 0 || ledger.cap <= 0) {
    return { ...ledger, processedEventIds: nextIds };
  }

  let earned = ledger.earned;
  let spent = ledger.spent;
  let refunded = ledger.refunded;
  let stakeLost = ledger.stakeLost;
  let netCapped = ledger.netCapped;
  let balance = ledger.balance;

  if (tx.kind === 'earn') {
    const rawNext = balance + amt;
    const clamped = Math.min(ledger.cap, rawNext);
    earned += amt;
    netCapped += Math.max(0, rawNext - clamped);
    balance = clamped;
  } else if (tx.kind === 'spend') {
    const actualSpend = Math.min(balance, amt);
    spent += actualSpend;
    balance = Math.max(0, balance - actualSpend);
  } else if (tx.kind === 'refund') {
    // Strictly cannot refund more than previously spent minus already refunded!
    const refundableCap = Math.max(0, spent - refunded);
    const validRefund = Math.min(amt, refundableCap);
    const rawNext = balance + validRefund;
    const clamped = Math.min(ledger.cap, rawNext);
    refunded += validRefund;
    netCapped += Math.max(0, rawNext - clamped);
    balance = clamped;
  } else if (tx.kind === 'stake_loss') {
    const actualLoss = Math.min(balance, amt);
    stakeLost += actualLoss;
    balance = Math.max(0, balance - actualLoss);
  }

  return {
    ...ledger,
    balance,
    earned,
    spent,
    refunded,
    stakeLost,
    netCapped,
    processedEventIds: nextIds,
  };
}

// =============================================================================
// 3. LEARNER-CONDITIONED ITEM DIFFICULTY ESTIMATOR (ZERO MODE 2!)
// =============================================================================

export function predictItemDifficulty(params: {
  kanji: KanjiEntry;
  progress?: KanjiProgress;
  promptType: 'english' | 'hiragana';
  format: Mode1RoundFormat;
  targetKey?: string;
  choiceCount: number;
  difficulty: 'discovery' | 'guided' | 'adaptive' | 'hard';
  isSurvivalMode?: boolean;
  nowMs?: number;
}): ItemExpectedDifficulty {
  const { kanji, progress: p, promptType, format, targetKey, choiceCount, difficulty } = params;
  const nowMs = params.nowMs ?? Date.now();
  const intrinsic = computeIntrinsicKanjiDifficulty(kanji);
  const cfg = MODE2_PSYCHOMETRIC_CONFIG;

  // Determine whether this kanji/target has genuine ACTIVE evidence (strictly zero Mode 2!)
  const hasMode1English = Boolean(p && (p.seenCount ?? 0) > 0);
  const hasReadingEvidence = Boolean(
    p &&
      ((p.readingSeenCount ?? 0) > 0 ||
        (p.masteredReadings?.length ?? 0) > 0 ||
        (p.typedReadings?.length ?? 0) > 0)
  );
  const targetHist = targetKey && p?.targetHistory ? p.targetHistory[targetKey] : undefined;
  const hasTargetHist = Boolean(
    targetHist && (targetHist.recognitionPasses + targetHist.independentRecallPasses + targetHist.misses) > 0
  );

  const isNovelOrLearning =
    format === 'active_recall'
      ? !targetHist || targetHist.independentRecallPasses === 0
      : promptType === 'hiragana'
        ? !hasReadingEvidence
        : !hasMode1English;

  // Base posterior probability p0 and epistemic uncertainty sigma
  let p0: number;
  let sigma: number;

  if (hasTargetHist && targetHist) {
    const a = cfg.priorAlpha + targetHist.recognitionPasses * 0.65 + targetHist.independentRecallPasses * 1.15;
    const b = cfg.priorBeta + targetHist.misses * 1.05;
    p0 = a / (a + b);
    const total = a + b;
    sigma = Math.sqrt((a * b) / (total * total * (total + 1)));
    const elapsedDays = targetHist.lastSeenAt > 0 ? Math.max(0, (nowMs - targetHist.lastSeenAt) / DAY_MS) : 0;
    const s = Math.max(0.7, targetHist.independentRecallPasses >= 2 ? 7.0 : 2.0);
    const r = 1 / (1 + elapsedDays / (9 * s));
    p0 = clamp(p0 * (0.45 + 0.55 * r), 0.12, 0.96);
  } else if (promptType === 'english' && hasMode1English && p) {
    const a =
      typeof p.mode1BetaAlpha === 'number' && p.mode1BetaAlpha > 0
        ? p.mode1BetaAlpha
        : cfg.priorAlpha + (p.correctCount ?? 0) * 0.75;
    const b =
      typeof p.mode1BetaBeta === 'number' && p.mode1BetaBeta > 0
        ? p.mode1BetaBeta
        : cfg.priorBeta + ((p.wrongCount ?? 0) + (p.skipCount ?? 0)) * 0.65;
    const total = a + b;
    p0 = a / total;
    sigma = Math.sqrt((a * b) / (total * total * (total + 1)));
    const r = facetRecall(p, ['meaning'], nowMs, p.mode1FsrsStabilityDays || cfg.initialStabilityDays);
    p0 = clamp(p0 * (0.45 + 0.55 * r), 0.12, 0.96);
  } else if (promptType === 'hiragana' && hasReadingEvidence && p) {
    const rSeen = p.readingSeenCount ?? 0;
    const rCorrect = p.readingCorrectCount ?? 0;
    const rWrong = p.readingWrongCount ?? 0;
    const typedBoost = Math.min(2.5, (p.typedReadings?.length ?? 0) * 0.75);
    const a = cfg.priorAlpha + rCorrect * 0.85 + typedBoost;
    const b = cfg.priorBeta + rWrong * 0.8;
    const total = a + b;
    p0 = a / total;
    sigma = Math.sqrt((a * b) / (total * total * (total + 1)));
    const r = facetRecall(p, ['reading'], nowMs, p.mode1FsrsStabilityDays || cfg.initialStabilityDays);
    p0 = clamp(p0 * (0.45 + 0.55 * r), 0.12, 0.95);
    if (rSeen === 0) sigma = Math.max(sigma, 0.18);
  } else {
    // Unseen or unverified on this track: conservative intrinsic prior + high uncertainty
    const basePrior = promptType === 'hiragana' ? 0.44 : 0.52;
    p0 = clamp(basePrior - intrinsic * 0.22, 0.24, 0.54);
    sigma = 0.24;
  }

  // Transform in log-odds space for format, choice density, and difficulty
  let z = logit(p0);

  if (format === 'active_recall') {
    // Active Recall typing removes MCQ guessing floor completely!
    z -= 0.72 + intrinsic * 0.28;
    sigma = Math.min(0.32, sigma + 0.04);
  } else {
    // Choice density penalty relative to 6 choices (Shannon entropy difference)
    const k = Math.max(4, choiceCount);
    z -= 0.36 * Math.max(0, Math.log2(k) - Math.log2(6));
  }

  if (difficulty === 'hard') {
    // 2 attempts, zero hints
    z -= 0.32;
  } else if (difficulty === 'discovery') {
    z += 0.24;
  } else if (difficulty === 'guided') {
    z += 0.14;
  }

  let pSingle = clamp(sigmoid(z), 0.06, 0.97);

  // Correlated multi-answer adjustment (NOT naive p^m independence assumption!)
  let predicted = pSingle;
  if (format === 'select-all') {
    const condSecond = clamp(0.35 + 0.65 * pSingle, 0.25, 0.95);
    predicted = clamp(pSingle * condSecond, 0.05, 0.94);
  }

  if (params.isSurvivalMode) {
    // Survival stakes don't make a question harder linguistically, only slightly tighter composure
    sigma = Math.min(0.36, sigma + 0.02);
  }

  const expectedChallenge = Number((-Math.log(Math.max(0.05, predicted))).toFixed(3));

  return {
    char: kanji.char,
    promptType,
    format,
    ...(targetKey ? { targetKey } : {}),
    predictedSuccessProb: Number(predicted.toFixed(3)),
    uncertainty: Number(clamp(sigma, 0.05, 0.36).toFixed(3)),
    expectedChallenge,
    intrinsicDifficulty: intrinsic,
    isNovelOrLearning,
  };
}

// =============================================================================
// 4. CALIBRATED LUMEN RESERVE & PRE-SESSION STAKES PROFILE
// =============================================================================

const STAGE_DEMAND_WEIGHT: Record<number, number> = {
  1: 0.94,
  2: 0.98,
  3: 1.03,
  4: 1.08,
  5: 1.13,
  6: 1.18,
  7: 1.16,
};

export function computeCalibratedLumenBudget(
  queue: KanjiEntry[],
  progressMap: Record<string, KanjiProgress>,
  isSurvivalMode = false,
  opts?: {
    difficulty?: 'discovery' | 'guided' | 'adaptive' | 'hard';
    choiceCount?: number;
    stage?: number;
    selectAllEnabled?: boolean;
    answerTrack?: Mode1AnswerTrack;
    nowMs?: number;
  }
): CalibratedLumenBudget {
  const difficulty = opts?.difficulty ?? 'adaptive';
  const choiceCount = Math.max(4, opts?.choiceCount ?? 6);
  const stage = opts?.stage ?? queue[0]?.stage ?? 1;
  const selectAllEnabled = opts?.selectAllEnabled ?? true;
  const answerTrack = opts?.answerTrack ?? 'dual';
  const nowMs = opts?.nowMs ?? Date.now();

  let freshCount = 0;
  let shakyCount = 0;
  let steadyCount = 0;
  let masteredCount = 0;
  let demandUnits = 0;

  for (const k of queue) {
    const p = progressMap[k.char];
    const hasSeenEnglish = Boolean(p && (p.seenCount ?? 0) > 0);
    const hasSeenReading = Boolean(p && (p.readingSeenCount ?? 0) > 0);
    const isUnseenOnTrack =
      !hasSeenEnglish || (answerTrack === 'hiragana' && !hasSeenReading);

    if (isUnseenOnTrack) {
      freshCount++;
      demandUnits += 1.45;
      continue;
    }

    const a = p!.mode1BetaAlpha ?? (MODE2_PSYCHOMETRIC_CONFIG.priorAlpha + (p!.correctCount ?? 0) * 0.75);
    const b = p!.mode1BetaBeta ?? (MODE2_PSYCHOMETRIC_CONFIG.priorBeta + ((p!.wrongCount ?? 0) + (p!.skipCount ?? 0)) * 0.65);
    const postRecall = a / Math.max(0.01, a + b);
    const r = facetRecall(p, ['meaning', 'reading'], nowMs, p!.mode1FsrsStabilityDays || 1);

    if (postRecall < 0.62 || (p!.mode1ConsecutiveLosses ?? 0) >= 1) {
      shakyCount++;
      demandUnits += 1.25;
    } else if (postRecall >= 0.85 && r >= 0.82 && (p!.seenCount ?? 0) >= 4) {
      masteredCount++;
      demandUnits += 0.45;
    } else {
      steadyCount++;
      demandUnits += 0.85;
    }
  }

  const total = Math.max(1, queue.length);
  const stageLabels = ['Stage I', 'Stage II', 'Stage III', 'Stage IV', 'Stage V', 'Stage VI', '★ Frontier'];
  const factorSummary = `${queue.length}r · ${stageLabels[Math.max(0, Math.min(6, stage - 1))]} · ${choiceCount} opts${
    selectAllEnabled ? ' · Multi-Sense' : ''
  }${isSurvivalMode ? ' · Crucible' : ''}`;

  // Hard mode locks the hint shop completely — NEVER market a fake wallet as meaningful risk!
  if (difficulty === 'hard') {
    return {
      startingPoints: 0,
      maxBankCap: 0,
      freshCount,
      shakyCount,
      steadyCount,
      masteredCount,
      calibrationLabel: isSurvivalMode ? 'Crucible · Shop Locked' : 'Pure Recall · Shop Locked',
      calibrationNote:
        'Hints are disabled in Hard mode. Zero Lumen reserve is issued; every clean independent recall carries full high-stakes Aura weight.',
      factorSummary: `${factorSummary} · No Aids`,
      expectedHintDemand: 0,
      estimatedHintCoveragePct: 0,
      probRunOutPct: 0,
      shopLocked: true,
    };
  }

  // Sublinear reserve calibrated from actual queue demand so:
  //   - Guided 10r fresh: ~16-20 ◆ (cap ~34-38)
  //   - Adaptive 10r fresh: ~11-15 ◆ (cap ~24-28) -> buying Word Link (4 ◆) every round runs dry around round 4-6!
  //   - Adaptive 10r mastered: ~7-10 ◆ (cap ~18-22) -> genuinely tight tactical budget
  //   - Survival applies 0.78x scarcity factor
  const stageW = STAGE_DEMAND_WEIGHT[stage] ?? 1.0;
  const densityW = 1 + 0.16 * Math.max(0, Math.log2(choiceCount) / Math.log2(6) - 1);
  const trackW = answerTrack === 'hiragana' ? 1.12 : answerTrack === 'dual' ? 1.06 : 1.0;
  const selectW = selectAllEnabled ? 1.05 : 1.0;
  const diffW = difficulty === 'discovery' ? 1.45 : difficulty === 'guided' ? 1.38 : 1.0;
  const survW = isSurvivalMode ? 0.78 : 1.0;

  const baseReserve = 3.2 + Math.pow(Math.max(1, demandUnits), 0.74) * 1.42;
  const rawStart = baseReserve * stageW * densityW * trackW * selectW * diffW * survW;

  const minFloor = difficulty === 'discovery' ? 10 : difficulty === 'guided' ? 8 : 6;
  const dynamicCeiling =
    difficulty === 'discovery' || difficulty === 'guided'
      ? Math.round(12 + queue.length * 1.2)
      : Math.round(9 + queue.length * 0.9);
  const startingPoints = Math.round(clamp(rawStart, minFloor, dynamicCeiling));

  // Tight cap keeps hoarding from removing opportunity cost while allowing clean play headroom
  const maxBankCap = Math.max(
    startingPoints + 6,
    Math.round(startingPoints * 1.7 + queue.length * 0.65)
  );

  // Estimate tactical hint demand (expected misses * ~3.2 ◆ per Word Link / Scene Clue)
  const expectedHintDemand = Math.round(
    (freshCount * 1.9 + shakyCount * 1.5 + steadyCount * 0.7 + masteredCount * 0.25) *
      (difficulty === 'guided' ? 0.95 : 1.1)
  );
  const expectedCleanEarn = Math.round(
    (masteredCount * 1.6 + steadyCount * 1.1 + freshCount * 0.5) * (difficulty === 'guided' ? 1.1 : 1.0)
  );
  const totalBudgetPool = startingPoints + expectedCleanEarn;
  const estimatedHintCoveragePct =
    expectedHintDemand <= 0
      ? 100
      : Math.round(clamp((totalBudgetPool / expectedHintDemand) * 100, 12, 100));
  const scarcityRatio = expectedHintDemand / Math.max(1, totalBudgetPool);
  const probRunOutPct = Math.round(clamp(sigmoid((scarcityRatio - 0.85) * 4.2) * 100, 4, 96));

  let calibrationLabel = 'Tactical Reserve';
  let calibrationNote =
    'Balanced scarcity. Spending on hints consumes real margin; clean independent solves slowly replenish up to cap.';
  if (difficulty === 'discovery') {
    calibrationLabel = 'Discovery · Learn First';
    calibrationNote = `Low-pressure introduction for ${freshCount} unseen and ${shakyCount} developing kanji. Zero Lumen miss penalty, Study First upfront, and smaller rewards than independent recall.`;
  } else if (difficulty === 'guided' && (freshCount + shakyCount) / total >= 0.55) {
    calibrationLabel = 'Guided Learning Support';
    calibrationNote = `${freshCount} unseen and ${shakyCount} shaky kanji across ${queue.length} rounds. Ample Lumen for learning aids, 0 ◆ miss risk on new items, and Study First re-queueing.`;
  } else if (estimatedHintCoveragePct < 75 || isSurvivalMode) {
    calibrationLabel = isSurvivalMode ? 'Crucible · High Pressure' : 'Tight Tactical Pressure';
    calibrationNote = `Estimated aid coverage ~${estimatedHintCoveragePct}%. Spend Lumen only on truly unfamiliar targets to avoid running dry.`;
  }

  return {
    startingPoints,
    maxBankCap,
    freshCount,
    shakyCount,
    steadyCount,
    masteredCount,
    calibrationLabel,
    calibrationNote,
    factorSummary,
    expectedHintDemand,
    estimatedHintCoveragePct,
    probRunOutPct,
    shopLocked: false,
  };
}

/**
 * Computes the complete pre-session Stakes Profile from the actual predicted queue
 * and active player progress (zero Mode 2 dependency!).
 */
export function computeMode1SessionStakes(params: {
  queue: KanjiEntry[];
  progressMap: Record<string, KanjiProgress>;
  stage: number;
  difficulty: 'discovery' | 'guided' | 'adaptive' | 'hard';
  choiceCount: number;
  selectAllEnabled: boolean;
  answerTrack: Mode1AnswerTrack;
  isSurvivalMode: boolean;
  plannedFormats?: Array<{
    promptType: 'english' | 'hiragana';
    format: Mode1RoundFormat;
    targetKey?: string;
  }>;
  nowMs?: number;
}): SessionStakesProfile {
  const {
    queue,
    progressMap,
    stage,
    difficulty,
    choiceCount,
    selectAllEnabled,
    answerTrack,
    isSurvivalMode,
    plannedFormats,
    nowMs = Date.now(),
  } = params;

  const budget = computeCalibratedLumenBudget(queue, progressMap, isSurvivalMode, {
    difficulty,
    choiceCount,
    stage,
    selectAllEnabled,
    answerTrack,
    nowMs,
  });

  const itemPredictions: ItemExpectedDifficulty[] = queue.map((k, idx) => {
    const pf = plannedFormats?.[idx];
    const p = progressMap[k.char];
    const facet = evaluateKanjiFacetProfile(k, p);
    const promptType: 'english' | 'hiragana' =
      pf?.promptType ??
      (answerTrack === 'english'
        ? 'english'
        : answerTrack === 'hiragana'
          ? 'hiragana'
          : facet.recommendedTrack);
    const format: Mode1RoundFormat = pf?.format ?? 'single';
    return predictItemDifficulty({
      kanji: k,
      progress: p,
      promptType,
      format,
      targetKey: pf?.targetKey,
      choiceCount,
      difficulty,
      isSurvivalMode,
      nowMs,
    });
  });

  const n = Math.max(1, itemPredictions.length);
  const avgProb = itemPredictions.reduce((s, x) => s + x.predictedSuccessProb, 0) / n;
  const avgChallenge = itemPredictions.reduce((s, x) => s + x.expectedChallenge, 0) / n;
  const avgSigma = itemPredictions.reduce((s, x) => s + x.uncertainty, 0) / n;
  const activeRecallCount = itemPredictions.filter((x) => x.format === 'active_recall').length;
  const activeRecallRatio = activeRecallCount / n;

  const expectedAccuracyPct = Math.round(clamp(avgProb * 100, 8, 97));
  const halfBand = Math.round(clamp((avgSigma / Math.sqrt(Math.max(1, n * 0.35))) * 100, 6, 22));
  const expectedAccuracyRange: [number, number] = [
    Math.max(5, expectedAccuracyPct - halfBand),
    Math.min(99, expectedAccuracyPct + halfBand),
  ];

  const novelShare = itemPredictions.filter((x) => x.isNovelOrLearning).length / n;
  const confidenceLabel: SessionStakesProfile['confidenceLabel'] =
    novelShare >= 0.6 || avgSigma >= 0.19
      ? 'Low (Sparse History)'
      : novelShare >= 0.3 || avgSigma >= 0.13
        ? 'Moderate'
        : 'High';

  // Difficulty band from normalized challenge C_i = -ln(p_i)
  const expectedDifficultyScore = Math.round(clamp((avgChallenge / 1.55) * 100, 8, 100));
  const expectedDifficultyBand: DifficultyBand =
    difficulty === 'hard' && isSurvivalMode
      ? 'crucible'
      : expectedDifficultyScore >= 72 || difficulty === 'hard'
        ? 'demanding'
        : expectedDifficultyScore >= 46
          ? 'balanced'
          : 'gentle';

  // Lumen pressure band from real reserve scarcity (Hard = locked)
  const lumenRatingBand: LumenPressureBand = budget.shopLocked
    ? 'locked'
    : budget.probRunOutPct >= 62 || budget.estimatedHintCoveragePct < 65
      ? 'tight'
      : budget.probRunOutPct >= 34 || budget.estimatedHintCoveragePct < 92
        ? 'tactical'
        : 'ample';

  // Per-round realized clean evidence weights (ONE unified formula shared by Setup Preview & reducers!)
  const roundWeights = itemPredictions.map((pred) =>
    resolveMode1RoundEvidenceWeight({
      difficulty,
      choiceCount,
      isSurvivalMode,
      answerTrack,
      format: pred.format,
      expectedChallenge: pred.expectedChallenge,
    })
  );
  const choiceRoundWeights = itemPredictions
    .map((pred, i) => (pred.format === 'active_recall' ? null : roundWeights[i]))
    .filter((x): x is number => x !== null);
  const typingRoundWeights = itemPredictions
    .map((pred, i) => (pred.format === 'active_recall' ? roundWeights[i] : null))
    .filter((x): x is number => x !== null);

  const choiceWeight = Number(
    (
      choiceRoundWeights.length > 0
        ? choiceRoundWeights.reduce((a, b) => a + b, 0) / choiceRoundWeights.length
        : resolveMode1RoundEvidenceWeight({
            difficulty,
            choiceCount,
            isSurvivalMode,
            answerTrack,
            format: 'single',
          })
    ).toFixed(2)
  );
  const typingWeight =
    typingRoundWeights.length > 0
      ? Number((typingRoundWeights.reduce((a, b) => a + b, 0) / typingRoundWeights.length).toFixed(2))
      : null;
  const stakesMultiplier = Number(
    (roundWeights.reduce((a, b) => a + b, 0) / Math.max(1, roundWeights.length)).toFixed(2)
  );
  const stakesBand: StakesBand =
    isSurvivalMode && difficulty === 'hard'
      ? 'extreme'
      : stakesMultiplier >= 1.35 || difficulty === 'hard'
        ? 'high'
        : stakesMultiplier >= 1.05
          ? 'standard'
          : 'low';

  const eligibleAuras = ['Starlight', 'Solaris', 'Aurora'];
  if (answerTrack !== 'english') eligibleAuras.push('Tsukiyomi');
  if (activeRecallCount > 0) eligibleAuras.push('Mercury');
  if (difficulty === 'hard' || choiceCount >= 12 || isSurvivalMode) eligibleAuras.push('Redshift');

  const auraPotentialSummary: AuraPotentialSummary = {
    label:
      difficulty === 'discovery'
        ? 'Discovery · Learn First'
        : stakesBand === 'extreme'
          ? 'Crucible Stakes'
          : stakesBand === 'high'
            ? 'High Stakes'
            : stakesBand === 'standard'
              ? 'Standard Stakes'
              : 'Guided Practice',
    rateLabel:
      typingWeight !== null && activeRecallCount > 0
        ? `${stakesMultiplier.toFixed(2)}× avg (${choiceWeight.toFixed(2)}× MCQ · ${typingWeight.toFixed(2)}× Typing)`
        : `${stakesMultiplier.toFixed(2)}× clean evidence weight`,
    multiplier: stakesMultiplier,
    eligibleAuras,
    note:
      difficulty === 'discovery'
        ? 'Approachable Learn First pathway for unfamiliar kanji. Smaller evidence and Lumen rewards than independent recall; studied or hinted rounds never farm mastery.'
        : stakesBand === 'low'
          ? 'Low-pressure learning path with ample support. Clean independent answers still advance Auras at baseline pace.'
          : stakesBand === 'standard'
            ? 'Tactical Lumen balance with standard-to-boosted Aura weight for clean independent solves.'
            : 'Tighter support and higher accountability. Only clean first-try recalls earn accelerated evidence weight (never Singularity time gaps).',
  };

  const factorBullets: string[] = [
    `${queue.length} rounds · ${answerTrack === 'hiragana' ? 'Hiragana' : answerTrack === 'dual' ? 'Dual Mix' : 'English'} · ${choiceCount} choices`,
    budget.shopLocked
      ? 'Shop locked (0 ◆ hints)'
      : `Start ${budget.startingPoints} ◆ · Cap ${budget.maxBankCap} ◆ · ~${budget.estimatedHintCoveragePct}% aid coverage`,
    activeRecallCount > 0
      ? `${activeRecallCount} single-target Active Recall typing round${activeRecallCount > 1 ? 's' : ''}`
      : 'Recognition & recall choice rounds',
    ...(isSurvivalMode ? ['Iron Crucible (5 ♥ lives)'] : []),
  ];

  return {
    expectedDifficultyBand,
    expectedDifficultyScore,
    expectedAccuracyPct,
    expectedAccuracyRange,
    confidenceLabel,
    lumenRatingBand,
    stakesBand,
    stakesMultiplier,
    roundWeights,
    choiceWeight,
    typingWeight,
    budget,
    auraPotentialSummary,
    factorBullets,
    itemPredictions,
    settingsSnapshot: {
      stage,
      roundCount: queue.length,
      difficulty,
      choiceCount,
      selectAllEnabled,
      answerTrack,
      isSurvivalMode,
      activeRecallRatio: Number(activeRecallRatio.toFixed(2)),
    },
  };
}

/**
 * Unified per-round clean evidence weight shared by BOTH Setup Stakes Preview and realized
 * Mode 1 / Active Recall reducers so displayed stakes and realized Aura evidence agree exactly.
 */
export function resolveMode1RoundEvidenceWeight(params: {
  difficulty: 'discovery' | 'guided' | 'adaptive' | 'hard';
  choiceCount: number;
  isSurvivalMode: boolean;
  answerTrack?: Mode1AnswerTrack;
  format: Mode1RoundFormat;
  expectedChallenge?: number;
}): number {
  if (params.difficulty === 'discovery') {
    let dw = 0.55;
    if (params.format === 'active_recall') dw += 0.08;
    if (params.answerTrack === 'hiragana') dw += 0.03;
    return Number(clamp(dw, 0.45, 0.68).toFixed(2));
  }
  let w = params.difficulty === 'hard' ? 1.38 : params.difficulty === 'guided' ? 0.90 : 1.08;
  if (params.format === 'active_recall') {
    w += 0.22;
  } else {
    if (params.choiceCount >= 16) w += 0.16;
    else if (params.choiceCount >= 12) w += 0.10;
    if (params.format === 'select-all') w += 0.08;
  }
  if (params.isSurvivalMode) w += 0.18;
  if (params.answerTrack === 'hiragana') w += 0.04;
  if (typeof params.expectedChallenge === 'number' && Number.isFinite(params.expectedChallenge)) {
    w += clamp((params.expectedChallenge - 0.55) * 0.12, -0.06, 0.10);
  }
  return Number(clamp(w, 0.85, 1.85).toFixed(2));
}

// =============================================================================
// 5. CROSS-MODE EVIDENCE WEIGHTING (UNIFIED AURA 3.0 ADAPTER)
// =============================================================================

export function resolveEvidenceQualityWeight(params: {
  mode: ActiveEvidenceMode;
  difficulty?: 'discovery' | 'guided' | 'adaptive' | 'hard';
  choiceCount?: number;
  isSurvivalMode?: boolean;
  isSelectAll?: boolean;
  isIndependent?: boolean;
  isAssisted?: boolean;
  isRepeatSameContext?: boolean;
  isFlawless?: boolean;
  isUnfamiliar?: boolean;
  isSelfRatedOnly?: boolean;
}): CrossModeEvidenceWeight {
  // Non-independent, revealed, assisted, or self-rated-only NEVER earn independent Aura weight
  if (params.isSelfRatedOnly) {
    return { weight: 0, realizedIndependence: 0, reason: 'Self-rated only (FSRS scheduling, 0 Aura weight)' };
  }
  if (!params.isIndependent || params.isAssisted) {
    return { weight: 0, realizedIndependence: 0, reason: 'Assisted/recovered attempt (practice credit only)' };
  }

  if (params.mode === 'field_archive') {
    if (params.isRepeatSameContext) {
      return {
        weight: 0,
        realizedIndependence: 0.4,
        reason: 'Repeated identical archive sentence (0 incremental mastery weight)',
      };
    }
    return {
      weight: params.isUnfamiliar ? 0.45 : 0.38,
      realizedIndependence: 0.9,
      reason: 'Objective Field Archive recall (modest weight vs active arenas)',
    };
  }

  if (params.mode === 'mode1_typing') {
    const base = params.difficulty === 'hard' ? 1.6 : params.isSurvivalMode ? 1.65 : 1.42;
    return {
      weight: Number(clamp(base, 1.35, 1.8).toFixed(2)),
      realizedIndependence: 1.0,
      reason: 'Unaided single-target Active Recall typing',
    };
  }

  if (params.mode === 'kiwami') {
    return {
      weight: params.isFlawless ? 1.8 : 1.55,
      realizedIndependence: 1.0,
      reason: 'Mode 3 Kiwami comprehensive synthesis trial',
    };
  }

  if (params.mode === 'fude') {
    return {
      weight: params.isFlawless ? 1.75 : 1.48,
      realizedIndependence: 1.0,
      reason: 'Blind Kanken handwriting exam (five-metric verified)',
    };
  }

  if (params.mode === 'rescue') {
    const base = params.isUnfamiliar ? 1.35 : 1.15;
    return {
      weight: Number(clamp(base + (params.isSurvivalMode ? 0.15 : 0), 1.0, 1.6).toFixed(2)),
      realizedIndependence: 1.0,
      reason: 'Independent Rescue contextual verification',
    };
  }

  if (params.mode === 'listening') {
    return {
      weight: params.isUnfamiliar ? 1.35 : 1.15,
      realizedIndependence: 1.0,
      reason: 'Confirmed audio-first comprehension (transcript hidden)',
    };
  }

  if (params.mode === 'living') {
    return {
      weight: params.isUnfamiliar ? 1.3 : 1.1,
      realizedIndependence: 1.0,
      reason: 'Independent Living Japanese production/comprehension',
    };
  }

  // Standard Mode 1 MCQ
  if (params.difficulty === 'discovery') {
    return {
      weight: 0.55,
      realizedIndependence: 0.75,
      reason: 'Mode 1 Discovery unaided retrieval (lower stakes than independent recall)',
    };
  }
  let w = params.difficulty === 'hard' ? 1.38 : params.difficulty === 'guided' ? 0.9 : 1.08;
  const k = params.choiceCount ?? 6;
  if (k >= 16) w += 0.16;
  else if (k >= 12) w += 0.1;
  if (params.isSelectAll) w += 0.08;
  if (params.isSurvivalMode) w += 0.18;
  return {
    weight: Number(clamp(w, 0.85, 1.75).toFixed(2)),
    realizedIndependence: 1.0,
    reason: `Mode 1 independent solve (${params.difficulty ?? 'adaptive'}, ${k} choices)`,
  };
}
