/**
 * KUROGANE · Unified Intelligence Observatory Query Engine (`ObservatoryQueryContractV1`)
 *
 * Pure statistical & psychometric read layer over `PlayerSaveData` + `LedgerEventV2[]`.
 * Zero CSS/DOM imports (fully verifiable under Node ESM).
 *
 * Scientific & Epistemic Guarantees (Architecture v2.2 §3–§4):
 *  1. Distinguishes S_90 (90% stability), t(r*, S) (threshold horizon), and t_50 = 9*S (half-life).
 *  2. Strictly separates Threshold-Crossing Review Workload N_due(Delta; r*) from
 *     Expected Unreviewed Recall Pool mu_recall(Delta).
 *  3. Accounts for intra-day cohort correlation (overdispersion rho_day) + Brier calibration SE.
 *  4. Labels forecasts 'unvalidated_prior' until n >= 30 delayed recalls AND Brier Skill Score > 0.
 *  5. Computes Wilson 90% binomial confidence intervals on sparse delayed-survival buckets.
 *  6. Explicitly publishes HONEST_MEASURABILITY_FLAGS for all [M3] unmeasured metrics.
 */

import type { PlayerSaveData } from '../types/kanji';
import type { Aura3ReadinessState } from '../types/aura3';
import {
  CURRENT_HYPOTHESIS_VERSION,
  PORTFOLIO_FACET_IDS,
  type CalibrationBin,
  type DualForecastPoint,
  type ForecastValidationReportV1,
  type ItemForensicDossierV1,
  type LedgerEventV2,
  type MeasurabilityFlagEntry,
  type PortfolioFacetId,
  type RadarFacetSummary,
  type StabilityCohortCounts,
  type WilsonInterval,
} from '../types/lifelongProfile';
import { evaluateLiveKanjiAura3 } from './aura2Engine';
import { CONDENSED_ESSENCE_ORDER, CONDENSED_ESSENCES, type EssenceId } from './auraEssencePrototype';
import {
  fsrs45CandidateRetrievabilityW05,
  fsrsHalfLife50Days,
  fsrsIntervalForRetention,
  fsrsRetrievability,
  fsrsStability90Days,
} from './fsrs45';
import {
  DELAYED_RECALL_MIN_DAYS,
  isDeprecatedLegacyArena,
  resolveActiveKanjiStability,
} from './learningLedger';
import { hasAnySequenceGaps } from './lifelongIdb';
import { resolveCanonicalSkillUri } from './skillUriRegistry';

const DAY_MS = 86_400_000;
const Z_90 = 1.6448536269514722;
const MIN_CALIBRATION_SAMPLE = 30;
const PRIOR_SHRINKAGE_N0 = 30;
const DEFAULT_CLUSTER_RHO = 0.08;

/**
 * Explicit scientific honesty registry for Stage 3 Observatory Studios.
 * Prohibits fabricating proxy metrics for [M3] capabilities before matching curriculum ships.
 */
export const HONEST_MEASURABILITY_FLAGS: readonly MeasurabilityFlagEntry[] = Object.freeze([
  {
    metricId: 'C4_external_unseen_corpus_word_coverage',
    tier: 'M3',
    honestStatus:
      'Kanji print coverage (via KanjiEntry.freqRank) & Kurogane Immersion coverage are valid Day 1; external novel/NHK word-token coverage is not claimed yet.',
    requiredFutureEvidence:
      'Static BCCWJ/subtitle Zipf word-frequency bands across lexiconIndex.ts + inflectional lemmatizer.',
  },
  {
    metricId: 'E5_unscripted_free_composition_lexical_richness',
    tier: 'M3',
    honestStatus:
      'Constrained Kumi tile-bank complexity is tracked separately; spontaneous MTLD/TTR lexical richness unlocks only on open_freeform typed prompts (n >= 20).',
    requiredFutureEvidence:
      'Open-ended free-composition prompts emitting modality="free_response" and productionConstraint="open_freeform".',
  },
  {
    metricId: 'F5_inference_discourse_author_intent_subscores',
    tier: 'M3',
    honestStatus:
      'Overall Immersion accuracy (with K=3 chance baseline marked at 33%) is shown Day 1; inference/author-intent subscores are withheld until subskill-tagged multi-question passages exist.',
    requiredFutureEvidence:
      'Comprehension prompts tagged with comprehensionSubskill and K >= 4 / evidence-span verification.',
  },
  {
    metricId: 'F6_long_form_reading_endurance',
    tier: 'M3',
    honestStatus:
      'Current 60 Immersion encounters are short 40-160 character micro-texts; long-form endurance activates automatically once >= 600-character passages are read.',
    requiredFutureEvidence:
      'Multi-paragraph Japanese essays, opinion editorials, short fiction, or imported Field Archive articles (>= 600 chars) with section pacing.',
  },
  {
    metricId: 'oral_pitch_accent_production',
    tier: 'M3',
    honestStatus:
      'Readings & Prosody measures lexical reading recall and spoken listening comprehension, never claiming acoustic spoken pronunciation accuracy.',
    requiredFutureEvidence:
      'Microphone ASR / F0 pitch-contour acoustic grading pipeline if oral production assessment is added.',
  },
]);

// =============================================================================
// 1. WILSON 90% BINOMIAL INTERVALS (SMALL-SAMPLE HONESTY)
// =============================================================================

export function computeWilsonInterval90(passed: number, total: number): WilsonInterval {
  const n = Math.max(0, Math.floor(total));
  const k = Math.max(0, Math.min(n, Math.floor(passed)));
  if (n === 0) {
    return { passed: 0, total: 0, rate: 0, low90: 0, high90: 1, sufficientSample: false };
  }
  const p = k / n;
  const z2 = Z_90 * Z_90;
  const denom = 1 + z2 / n;
  const center = (p + z2 / (2 * n)) / denom;
  const margin = (Z_90 * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / denom;
  return {
    passed: k,
    total: n,
    rate: Number(p.toFixed(4)),
    low90: Number(Math.max(0, center - margin).toFixed(4)),
    high90: Number(Math.min(1, center + margin).toFixed(4)),
    sufficientSample: n >= 5,
  };
}

// =============================================================================
// 2. EMPIRICAL FORECAST HYPOTHESIS VALIDATOR (BRIER, BSS, LOG-LOSS, ECE, W=-0.5)
// =============================================================================

interface DelayedObservationPoint {
  studyDay: string;
  predictedR: number;
  elapsedDays: number;
  stabilityBefore: number;
  outcome: 0 | 1;
}

function extractDelayedObservations(events: readonly LedgerEventV2[]): DelayedObservationPoint[] {
  const out: DelayedObservationPoint[] = [];
  for (const ev of events) {
    if (isDeprecatedLegacyArena(ev.arena)) continue;
    if (ev.tier === 'E0_EXPOSURE' || ev.tier === 'E1_SCAFFOLDED') continue;
    if (ev.outcome !== 'clean' && ev.outcome !== 'failed') continue;
    const claim = ev.facets.find(
      (f) =>
        typeof f.priorPredictedR === 'number' &&
        Number.isFinite(f.priorPredictedR) &&
        ((f.elapsedDaysSinceAnyExposure ?? f.elapsedDaysSinceLastTest ?? 0) >= DELAYED_RECALL_MIN_DAYS)
    );
    if (!claim || typeof claim.priorPredictedR !== 'number') continue;
    const elapsedDays = claim.elapsedDaysSinceAnyExposure ?? claim.elapsedDaysSinceLastTest ?? 1;
    out.push({
      studyDay: ev.studyDay,
      predictedR: Math.max(0.01, Math.min(0.995, claim.priorPredictedR)),
      elapsedDays,
      stabilityBefore: Math.max(0.25, claim.stabilityBefore ?? 1.0),
      outcome: ev.outcome === 'clean' ? 1 : 0,
    });
  }
  return out;
}

/**
 * Evaluates Kurogane's hyperbolic forgetting hypothesis (`hyp-hyperbolic-w1-bounded@1`)
 * strictly against observed delayed-recall outcomes (both passes and failures).
 * Computes Brier Score, Brier Skill Score (BSS), Log-Loss, 10-bin ECE, EWMA bias,
 * empirical intra-day cluster correlation rho_day, and candidate FSRS-4.5 w=-0.5 Brier comparison.
 */
export function validateForecastHypothesis(
  events: readonly LedgerEventV2[]
): ForecastValidationReportV1 {
  const obs = extractDelayedObservations(events);
  const n = obs.length;

  // Build 10 reliability decile bins [0.0..0.1), ..., [0.9..1.0]
  const binAcc = Array.from({ length: 10 }, (_, idx) => ({
    binIndex: idx,
    rangeMin: Number((idx * 0.1).toFixed(1)),
    rangeMax: Number(((idx + 1) * 0.1).toFixed(1)),
    predSum: 0,
    obsSum: 0,
    count: 0,
  }));

  let brierSum = 0;
  let logLossSum = 0;
  let candidateW05BrierSum = 0;
  let ySum = 0;
  let ewmaBias = 0;
  const lambda = 0.05;
  const dayResiduals = new Map<string, number[]>();

  for (const pt of obs) {
    const err = pt.outcome - pt.predictedR;
    brierSum += err * err;
    ySum += pt.outcome;
    const pClip = Math.max(1e-4, Math.min(1 - 1e-4, pt.predictedR));
    logLossSum += -(pt.outcome * Math.log(pClip) + (1 - pt.outcome) * Math.log(1 - pClip));
    ewmaBias = (1 - lambda) * ewmaBias + lambda * err;

    const rW05 = fsrs45CandidateRetrievabilityW05(pt.elapsedDays, pt.stabilityBefore);
    const errW05 = pt.outcome - rW05;
    candidateW05BrierSum += errW05 * errW05;

    const binIdx = Math.min(9, Math.max(0, Math.floor(pt.predictedR * 10)));
    binAcc[binIdx].predSum += pt.predictedR;
    binAcc[binIdx].obsSum += pt.outcome;
    binAcc[binIdx].count += 1;

    const arr = dayResiduals.get(pt.studyDay);
    if (arr) arr.push(err);
    else dayResiduals.set(pt.studyDay, [err]);
  }

  const reliabilityBins: CalibrationBin[] = binAcc
    .filter((b) => b.count > 0)
    .map((b) => ({
      binIndex: b.binIndex,
      rangeMin: b.rangeMin,
      rangeMax: b.rangeMax,
      meanPredicted: Number((b.predSum / b.count).toFixed(4)),
      observedRate: Number((b.obsSum / b.count).toFixed(4)),
      count: b.count,
    }));

  if (n === 0) {
    return {
      hypothesisVersion: CURRENT_HYPOTHESIS_VERSION,
      forgettingCurveFormula: 'R(t,S) = (1 + t / (9*S))^-1 [hyperbolic w=-1.0]',
      sampleSize: 0,
      status: 'unvalidated_prior',
      statusReason: `Heuristic Prior Band (0/${MIN_CALIBRATION_SAMPLE} delayed recalls observed).`,
      brierScore: null,
      climatologyBrier: null,
      brierSkillScore: null,
      logLoss: null,
      expectedCalibrationError: null,
      ewmaBias: 0,
      estimatedClusterRho: DEFAULT_CLUSTER_RHO,
      candidateW05BrierScore: null,
      reliabilityBins: [],
    };
  }

  const brierScore = Number((brierSum / n).toFixed(5));
  const baseRate = ySum / n;
  const climatologyBrier = Number((baseRate * (1 - baseRate)).toFixed(5));
  const brierSkillScore =
    climatologyBrier > 1e-6
      ? Number((1 - brierScore / climatologyBrier).toFixed(4))
      : 0;
  const logLoss = Number((logLossSum / n).toFixed(5));
  const candidateW05BrierScore = Number((candidateW05BrierSum / n).toFixed(5));

  let ece = 0;
  for (const b of reliabilityBins) {
    ece += (b.count / n) * Math.abs(b.observedRate - b.meanPredicted);
  }
  const expectedCalibrationError = Number(ece.toFixed(4));

  // Estimate intra-day residual cluster correlation rho_day when >= 10 multi-item days exist
  let estimatedClusterRho = DEFAULT_CLUSTER_RHO;
  const multiItemDays = Array.from(dayResiduals.values()).filter((arr) => arr.length >= 2);
  if (multiItemDays.length >= 10) {
    let pairSum = 0;
    let pairCount = 0;
    let varSum = 0;
    let varCount = 0;
    for (const arr of multiItemDays) {
      for (let i = 0; i < arr.length; i++) {
        varSum += arr[i] * arr[i];
        varCount += 1;
        for (let j = i + 1; j < arr.length; j++) {
          pairSum += arr[i] * arr[j];
          pairCount += 1;
        }
      }
    }
    const meanVar = varCount > 0 ? varSum / varCount : 0.1;
    if (pairCount > 0 && meanVar > 1e-5) {
      const rawRho = pairSum / pairCount / meanVar;
      estimatedClusterRho = Number(Math.max(0.04, Math.min(0.25, rawRho)).toFixed(4));
    }
  }

  const validated = n >= MIN_CALIBRATION_SAMPLE && brierSkillScore > 0;
  const status: ForecastValidationReportV1['status'] = validated
    ? 'validated_calibrated'
    : 'unvalidated_prior';
  const statusReason = validated
    ? `Validated against ${n} delayed recalls (BSS = ${brierSkillScore.toFixed(3)}, ECE = ${expectedCalibrationError.toFixed(3)}).`
    : n < MIN_CALIBRATION_SAMPLE
      ? `Heuristic Prior Band (n = ${n}/${MIN_CALIBRATION_SAMPLE} delayed recalls needed for calibration).`
      : `Heuristic Prior Band (BSS = ${brierSkillScore.toFixed(3)} <= 0; model does not yet beat base-rate climatology).`;

  return {
    hypothesisVersion: CURRENT_HYPOTHESIS_VERSION,
    forgettingCurveFormula: 'R(t,S) = (1 + t / (9*S))^-1 [hyperbolic w=-1.0]',
    sampleSize: n,
    status,
    statusReason,
    brierScore,
    climatologyBrier,
    brierSkillScore,
    logLoss,
    expectedCalibrationError,
    ewmaBias: Number(ewmaBias.toFixed(4)),
    estimatedClusterRho,
    candidateW05BrierScore,
    reliabilityBins,
  };
}

// =============================================================================
// 3. DUAL RETENTION FORECAST (THRESHOLD DUE WORKLOAD VS EXPECTED RECALLED POOL)
// =============================================================================

export interface ForecastableMemoryItem {
  id: string;
  stabilityDays: number;
  lastTestedAt: number;
  cohortDayKey?: string;
}

export function computeDualRetentionForecast(
  items: readonly ForecastableMemoryItem[],
  validation: ForecastValidationReportV1,
  options?: {
    nowMs?: number;
    horizonDays?: number;
    desiredRetention?: number;
  }
): DualForecastPoint[] {
  const nowMs = options?.nowMs ?? Date.now();
  const horizonDays = Math.max(1, Math.min(90, options?.horizonDays ?? 30));
  const rStar = Math.max(0.75, Math.min(0.97, options?.desiredRetention ?? 0.85));

  const n = validation.sampleSize;
  const shrinkWeight = n / (n + PRIOR_SHRINKAGE_N0);
  const biasShift = shrinkWeight * validation.ewmaBias;
  const brier = validation.brierScore ?? 0.16;
  const seCal = Math.sqrt(brier / Math.max(4, n));
  const rho = validation.estimatedClusterRho;

  const out: DualForecastPoint[] = [];
  for (let delta = 0; delta <= horizonDays; delta++) {
    let dueCount = 0;
    let dueLow = 0;
    let dueHigh = 0;
    let muRecall = 0;
    let bernoulliVar = 0;

    // Group std-dev contributions by cohort day to model intra-session cluster correlation
    const cohortSqrtSum = new Map<string, number>();
    const cohortVarSum = new Map<string, number>();

    for (const item of items) {
      const elapsed = item.lastTestedAt > 0 ? Math.max(0, (nowMs - item.lastTestedAt) / DAY_MS) : 0;
      const baseR = fsrsRetrievability(elapsed + delta, item.stabilityDays);
      const pTilde = Math.max(0.01, Math.min(0.995, baseR + biasShift));
      const pLowCal = Math.max(0.01, Math.min(0.995, baseR + biasShift - Z_90 * seCal));
      const pHighCal = Math.max(0.01, Math.min(0.995, baseR + biasShift + Z_90 * seCal));

      if (pTilde <= rStar) dueCount += 1;
      if (pHighCal <= rStar) dueLow += 1;
      if (pLowCal <= rStar) dueHigh += 1;

      muRecall += pTilde;
      const v = pTilde * (1 - pTilde);
      bernoulliVar += v;

      const cKey = item.cohortDayKey ?? 'global';
      cohortSqrtSum.set(cKey, (cohortSqrtSum.get(cKey) ?? 0) + Math.sqrt(v));
      cohortVarSum.set(cKey, (cohortVarSum.get(cKey) ?? 0) + v);
    }

    let cohortOverdispersion = 0;
    for (const [cKey, sSum] of cohortSqrtSum.entries()) {
      const vSum = cohortVarSum.get(cKey) ?? 0;
      cohortOverdispersion += Math.max(0, sSum * sSum - vSum);
    }

    const M = items.length;
    const totalVar = bernoulliVar + rho * cohortOverdispersion + Math.pow(M * seCal, 2);
    const sdTotal = Math.sqrt(Math.max(0, totalVar));

    out.push({
      dayOffset: delta,
      dueCount,
      dueCountLow90: Math.min(dueCount, dueLow),
      dueCountHigh90: Math.max(dueCount, dueHigh),
      expectedRecalled: Number(muRecall.toFixed(2)),
      expectedRecalledLow90: Number(Math.max(0, muRecall - Z_90 * sdTotal).toFixed(2)),
      expectedRecalledHigh90: Number(Math.min(M, muRecall + Z_90 * sdTotal).toFixed(2)),
      expectedForgotten: Number(Math.max(0, M - muRecall).toFixed(2)),
    });
  }

  return out;
}

// =============================================================================
// 4. DELAYED SURVIVAL BUCKETS (18h / 7d / 30d / 90d+), COHORTS, RADAR & DOSSIER
// =============================================================================

export interface DelayedSurvivalReport {
  h18To7d: WilsonInterval;
  d7To30d: WilsonInterval;
  d30To90d: WilsonInterval;
  d90Plus: WilsonInterval;
}

export function computeDelayedSurvivalBuckets(
  events: readonly LedgerEventV2[]
): DelayedSurvivalReport {
  const passed = [0, 0, 0, 0];
  const total = [0, 0, 0, 0];

  for (const ev of events) {
    if (isDeprecatedLegacyArena(ev.arena)) continue;
    if (ev.tier === 'E0_EXPOSURE' || ev.tier === 'E1_SCAFFOLDED') continue;
    if (ev.outcome !== 'clean' && ev.outcome !== 'failed') continue;
    let maxGap = -1;
    for (const f of ev.facets) {
      const g = f.elapsedDaysSinceAnyExposure ?? f.elapsedDaysSinceLastTest ?? -1;
      if (g > maxGap) maxGap = g;
    }
    if (maxGap < DELAYED_RECALL_MIN_DAYS) continue;
    const idx = maxGap >= 90 ? 3 : maxGap >= 30 ? 2 : maxGap >= 7 ? 1 : 0;
    total[idx] += 1;
    if (ev.outcome === 'clean') passed[idx] += 1;
  }

  return {
    h18To7d: computeWilsonInterval90(passed[0], total[0]),
    d7To30d: computeWilsonInterval90(passed[1], total[1]),
    d30To90d: computeWilsonInterval90(passed[2], total[2]),
    d90Plus: computeWilsonInterval90(passed[3], total[3]),
  };
}

export function computeStabilityAndHalfLifeCohorts(
  save: PlayerSaveData
): {
  stability90Cohorts: StabilityCohortCounts;
  halfLife50CutoffsDays: readonly [number, number, number, number];
} {
  const cohorts: StabilityCohortCounts = {
    fragileUnder3d: 0,
    developing3To14d: 0,
    consolidated14To30d: 0,
    durable30To90d: 0,
    deepArchive90dPlus: 0,
  };
  const tally = (s90: number) => {
    if (s90 < 3) cohorts.fragileUnder3d += 1;
    else if (s90 < 14) cohorts.developing3To14d += 1;
    else if (s90 < 30) cohorts.consolidated14To30d += 1;
    else if (s90 < 90) cohorts.durable30To90d += 1;
    else cohorts.deepArchive90dPlus += 1;
  };
  for (const p of Object.values(save.progress ?? {})) {
    const active = resolveActiveKanjiStability(p);
    if (active.hasActiveEvidence && active.primaryStabilityDays !== null) {
      tally(active.primaryStabilityDays);
    }
  }
  for (const e of save.fieldArchive?.entries ?? []) {
    if (e.deletedAt) continue;
    if (e.srs.reps > 0 || e.srs.lapses > 0) tally(e.srs.stabilityDays);
  }
  return {
    stability90Cohorts: cohorts,
    // Under R(t, S) = (1 + t / (9*S))^-1, t_50 = 9 * S_90: [27d, 126d, 270d, 810d]
    halfLife50CutoffsDays: [27, 126, 270, 810] as const,
  };
}

export function computeSevenFacetRadar(
  save: PlayerSaveData,
  events: readonly LedgerEventV2[],
  nowMs: number = Date.now()
): RadarFacetSummary[] {
  const reachMap = new Map<PortfolioFacetId, Set<string>>();
  const readinessItems = new Map<PortfolioFacetId, Array<{ r: number }>>();
  for (const f of PORTFOLIO_FACET_IDS) {
    reachMap.set(f, new Set());
    readinessItems.set(f, []);
  }

  // Track latest clean stability per (facet, uri) strictly from active non-deprecated arenas
  const latestByKey = new Map<string, { facet: PortfolioFacetId; uri: string; ts: number; s: number }>();
  for (const ev of events) {
    if (isDeprecatedLegacyArena(ev.arena)) continue;
    if (ev.tier === 'E0_EXPOSURE' || ev.tier === 'E1_SCAFFOLDED') continue;
    if (ev.outcome !== 'clean' && ev.outcome !== 'recovered') continue;
    for (const c of ev.facets) {
      // Modality-to-facet justification guard: orthography requires handwriting_svg or Kiwami
      if (c.facet === 'orthography' && ev.modality !== 'handwriting_svg' && ev.arena !== 'mode3_kiwami') {
        continue;
      }
      const uri = resolveCanonicalSkillUri(c.uri);
      reachMap.get(c.facet)!.add(uri);
      const key = `${c.facet}::${uri}`;
      const prev = latestByKey.get(key);
      if (!prev || ev.ts >= prev.ts) {
        latestByKey.set(key, {
          facet: c.facet,
          uri,
          ts: ev.ts,
          s: Math.max(0.5, c.stabilityAfter ?? 3.0),
        });
      }
    }
  }

  for (const entry of latestByKey.values()) {
    const elapsed = Math.max(0, (nowMs - entry.ts) / DAY_MS);
    readinessItems.get(entry.facet)!.push({ r: fsrsRetrievability(elapsed, entry.s) });
  }

  // Incorporate saved active-system baseline facets for items pre-dating recorded events (zero legacy Mode 2!)
  for (const [char, p] of Object.entries(save.progress ?? {})) {
    const active = resolveActiveKanjiStability(p);
    if (!active.hasActiveEvidence) continue;
    const uri = `kanji:${char}`;
    if (active.orthographyStability !== null && !reachMap.get('orthography')!.has(uri)) {
      reachMap.get('orthography')!.add(uri);
      const elapsed = active.orthographyTestedAt > 0 ? Math.max(0, (nowMs - active.orthographyTestedAt) / DAY_MS) : 0;
      readinessItems.get('orthography')!.push({ r: fsrsRetrievability(elapsed, active.orthographyStability) });
    }
    if (
      active.readingStability !== null &&
      ((p.masteredReadings?.length ?? 0) > 0 || (p.typedReadings?.length ?? 0) > 0 || (p.retrievalV1?.reading?.tested ?? 0) > 0) &&
      !reachMap.get('reading')!.has(uri)
    ) {
      reachMap.get('reading')!.add(uri);
      const elapsed = active.readingTestedAt > 0 ? Math.max(0, (nowMs - active.readingTestedAt) / DAY_MS) : 0;
      readinessItems.get('reading')!.push({ r: fsrsRetrievability(elapsed, active.readingStability) });
    }
    if (
      ((p.typedWordIds?.length ?? 0) > 0 ||
        (p.masteredHiraganaWords?.length ?? 0) > 0 ||
        (p.livingVocabIndependent ?? 0) > 0) &&
      !reachMap.get('vocabulary')!.has(uri)
    ) {
      const vS = active.contextStability ?? active.meaningStability ?? active.primaryStabilityDays ?? 1.0;
      const vAt = active.contextTestedAt || active.meaningTestedAt || active.lastActiveTestedAt;
      reachMap.get('vocabulary')!.add(uri);
      const elapsed = vAt > 0 ? Math.max(0, (nowMs - vAt) / DAY_MS) : 0;
      readinessItems.get('vocabulary')!.push({ r: fsrsRetrievability(elapsed, vS) });
    }
    if (
      active.primaryStabilityDays !== null &&
      (p.mastered || (p.correctCount >= 2 && active.primaryStabilityDays >= 7)) &&
      !reachMap.get('retention')!.has(uri)
    ) {
      reachMap.get('retention')!.add(uri);
      const elapsed = active.lastActiveTestedAt > 0 ? Math.max(0, (nowMs - active.lastActiveTestedAt) / DAY_MS) : 0;
      readinessItems.get('retention')!.push({ r: fsrsRetrievability(elapsed, active.primaryStabilityDays) });
    }
  }

  for (const [itemId, item] of Object.entries(save.living?.items ?? {})) {
    if (item.lastIndependent <= 0) continue;
    const elapsed = Math.max(0, (nowMs - item.lastIndependent) / DAY_MS);
    const estS = Math.max(3, (item.independentReturns ?? 0) * 10 + 7);
    const uri = `living:route:${itemId}`;
    const targetFacet: PortfolioFacetId | null = itemId.endsWith('/transfer')
      ? 'transfer'
      : itemId.endsWith('/immersion')
        ? 'comprehension'
        : itemId.endsWith('/adapt') || itemId.endsWith('/respond')
          ? 'grammar'
          : null;
    if (targetFacet && !reachMap.get(targetFacet)!.has(uri)) {
      reachMap.get(targetFacet)!.add(uri);
      readinessItems.get(targetFacet)!.push({ r: fsrsRetrievability(elapsed, estS) });
    }
  }

  for (const entry of save.fieldArchive?.entries ?? []) {
    if (entry.deletedAt || entry.srs.reps <= 0) continue;
    const uri = `fa:${entry.id}`;
    const elapsed = entry.srs.lastReviewedAt > 0 ? Math.max(0, (nowMs - entry.srs.lastReviewedAt) / DAY_MS) : 0;
    const r = fsrsRetrievability(elapsed, entry.srs.stabilityDays);
    if (!reachMap.get('vocabulary')!.has(uri)) {
      reachMap.get('vocabulary')!.add(uri);
      readinessItems.get('vocabulary')!.push({ r });
    }
    if (entry.srs.stabilityDays >= 14 && !reachMap.get('retention')!.has(uri)) {
      reachMap.get('retention')!.add(uri);
      readinessItems.get('retention')!.push({ r });
    }
  }

  const validation = validateForecastHypothesis(events);
  const seCal = Math.sqrt((validation.brierScore ?? 0.16) / Math.max(4, validation.sampleSize));

  return PORTFOLIO_FACET_IDS.map((facet) => {
    const reach = reachMap.get(facet)!.size;
    const list = readinessItems.get(facet)!;
    let sumR = 0;
    let varR = 0;
    for (const it of list) {
      sumR += it.r;
      varR += it.r * (1 - it.r);
    }
    const sd = Math.sqrt(varR + Math.pow(list.length * seCal, 2));
    return {
      facet,
      demonstratedReach: reach,
      estimatedReadiness: Number(sumR.toFixed(2)),
      readinessLow90: Number(Math.max(0, sumR - Z_90 * sd).toFixed(2)),
      readinessHigh90: Number(Math.min(reach, sumR + Z_90 * sd).toFixed(2)),
      sampleCount: list.length,
    };
  });
}

export interface DossierAura3Summary {
  activeAuraCount: number;
  prestigeScore: number;
  overallReadinessPct: number;
  overallReadinessState: Aura3ReadinessState;
  earnedTiers: Partial<Record<EssenceId, number>>;
  readinessStates: Partial<Record<EssenceId, Aura3ReadinessState>>;
  readinessPctByAura: Partial<Record<EssenceId, number>>;
  rustyAuraIds: EssenceId[];
  preservedAuraIds: EssenceId[];
  latestEarnedAt: number | null;
  hibikiCleanCount: number;
  eclipseStory: string | null;
  nextMilestoneLabel: string | null;
}

export interface ObservatoryItemForensicDossier extends ItemForensicDossierV1 {
  aura3Summary?: DossierAura3Summary;
}

export function buildItemForensicDossier(
  rawUri: string,
  save: PlayerSaveData,
  allEvents: readonly LedgerEventV2[],
  nowMs: number = Date.now()
): ObservatoryItemForensicDossier {
  const canonicalUri = resolveCanonicalSkillUri(rawUri);
  const events = allEvents
    .filter(
      (e) =>
        resolveCanonicalSkillUri(e.primaryUri) === canonicalUri ||
        e.skillUris.some((u) => resolveCanonicalSkillUri(u) === canonicalUri)
    )
    .sort((a, b) => (a.hlc < b.hlc ? -1 : a.hlc > b.hlc ? 1 : 0));

  let cleanCount = 0;
  let assistedCount = 0;
  let failedCount = 0;
  const confusionCounts: Record<string, number> = {};
  let backwards = 0;
  let wrongOrder = 0;
  let wrongShape = 0;
  let blindPasses = 0;
  let hasStrokeData = false;
  let lastStability: number | null = null;
  let lastReviewedAt: number | null = null;
  let legacyEventsCount = 0;

  for (const ev of events) {
    if (isDeprecatedLegacyArena(ev.arena)) {
      legacyEventsCount += 1;
      continue;
    }

    if (ev.outcome === 'clean' || ev.outcome === 'recovered') cleanCount += 1;
    else if (ev.outcome === 'assisted') assistedCount += 1;
    else if (ev.outcome === 'failed') failedCount += 1;

    if (ev.errorDiagnostics?.chosenDistractorUri) {
      const target = resolveCanonicalSkillUri(ev.errorDiagnostics.chosenDistractorUri);
      confusionCounts[target] = (confusionCounts[target] ?? 0) + 1;
    } else if (ev.errorDiagnostics?.trapTag) {
      const tag = ev.errorDiagnostics.trapTag;
      confusionCounts[tag] = (confusionCounts[tag] ?? 0) + 1;
    }

    if (ev.strokeDiagnostics) {
      hasStrokeData = true;
      backwards += ev.strokeDiagnostics.backwardsCount;
      wrongOrder += ev.strokeDiagnostics.wrongOrderCount;
      wrongShape += ev.strokeDiagnostics.wrongShapeCount;
      if (ev.strokeDiagnostics.strictness === 'blind' && (ev.outcome === 'clean' || ev.outcome === 'recovered')) {
        blindPasses += 1;
      }
    }

    for (const c of ev.facets) {
      if (typeof c.stabilityAfter === 'number') lastStability = c.stabilityAfter;
    }
    lastReviewedAt = ev.ts;
  }

  let legacyArchiveSummary: ItemForensicDossierV1['legacyArchiveSummary'];
  // Fallback strictly to ACTIVE saved FSRS state if item predates raw events (zero Mode 2 shadowing!)
  if (canonicalUri.startsWith('kanji:')) {
    const ch = canonicalUri.slice(6);
    const p = save.progress[ch];
    if (p) {
      const active = resolveActiveKanjiStability(p);
      if (lastStability === null && active.hasActiveEvidence) {
        lastStability = active.primaryStabilityDays;
        lastReviewedAt = lastReviewedAt ?? (active.lastActiveTestedAt || null);
      }
      const mode2TotalAttempts = (p.mode2Attempts ?? 0) + (p.mode25Attempts ?? 0);
      if (mode2TotalAttempts > 0 || legacyEventsCount > 0) {
        legacyArchiveSummary = {
          mode2Attempts: mode2TotalAttempts,
          mode2Correct: (p.mode2Correct ?? 0) + (p.mode25CleanSolves ?? 0),
          legacyEventsCount,
          legacyStabilityDays: mode2TotalAttempts > 0 ? (p.mode2FsrsStabilityDays ?? null) : null,
        };
      }
    }
  } else if (lastStability === null && canonicalUri.startsWith('fa:')) {
    const id = canonicalUri.slice(3);
    const entry = save.fieldArchive?.entries.find((e) => e.id === id);
    if (entry && (entry.srs.reps > 0 || entry.srs.lapses > 0)) {
      lastStability = entry.srs.stabilityDays;
      lastReviewedAt = lastReviewedAt ?? (entry.srs.lastReviewedAt || null);
    }
  } else if (legacyEventsCount > 0) {
    legacyArchiveSummary = {
      mode2Attempts: 0,
      mode2Correct: 0,
      legacyEventsCount,
      legacyStabilityDays: null,
    };
  }

  const s90 = lastStability !== null ? fsrsStability90Days(lastStability) : null;
  const elapsed =
    lastReviewedAt !== null ? Math.max(0, (nowMs - lastReviewedAt) / DAY_MS) : 0;

  let aura3Summary: DossierAura3Summary | undefined;
  if (canonicalUri.startsWith('kanji:')) {
    const ch = canonicalUri.slice(6);
    const p = save.progress[ch];
    const eval3 = evaluateLiveKanjiAura3(ch, p);
    const earnedTiers: Partial<Record<EssenceId, number>> = {};
    const readinessStates: Partial<Record<EssenceId, Aura3ReadinessState>> = {};
    const readinessPctByAura: Partial<Record<EssenceId, number>> = {};
    const preservedAuraIds: EssenceId[] = [];
    let latestEarnedAt: number | null = null;
    for (const id of CONDENSED_ESSENCE_ORDER) {
      const d = eval3.details[id];
      readinessStates[id] = d.readinessState;
      readinessPctByAura[id] = d.readinessPct;
      if (d.earnedTier > 0) earnedTiers[id] = d.earnedTier;
      if (d.isHistoricalPreserved) preservedAuraIds.push(id);
      const ts = p?.aura3?.peakEarnedAt?.[id] ?? 0;
      if (ts > 0 && (latestEarnedAt === null || ts > latestEarnedAt)) {
        latestEarnedAt = ts;
      }
      const hist = p?.aura3?.tierHistory?.[id];
      if (hist) {
        for (const tVal of Object.values(hist)) {
          if (typeof tVal === 'number' && tVal > 0 && (latestEarnedAt === null || tVal > latestEarnedAt)) {
            latestEarnedAt = tVal;
          }
        }
      }
    }
    const nextCandidate = CONDENSED_ESSENCE_ORDER.map((id) => eval3.details[id]).find((d) => d.earnedTier < 5);
    const nextPlain = nextCandidate
      ? ((nextCandidate as { plainNextMilestone?: string }).plainNextMilestone ?? nextCandidate.nextRequirement)
      : null;
    aura3Summary = {
      activeAuraCount: eval3.activeAuraCount,
      prestigeScore: eval3.prestigeScore,
      overallReadinessPct: eval3.overallReadinessPct,
      overallReadinessState: eval3.overallReadinessState,
      earnedTiers,
      readinessStates,
      readinessPctByAura,
      rustyAuraIds: eval3.rustyAuraIds,
      preservedAuraIds,
      latestEarnedAt,
      hibikiCleanCount: p?.aura3?.hibiki.cleanCount ?? 0,
      eclipseStory: p?.aura3?.eclipse.verifiedStruggleOrigin
        ? `${p.aura3.eclipse.postStruggleCleanCount} post-struggle clean recall${p.aura3.eclipse.postStruggleCleanCount === 1 ? '' : 's'} (peak misses: ${p.aura3.eclipse.struggleMissPeak})`
        : null,
      nextMilestoneLabel: nextCandidate && nextPlain
        ? `${CONDENSED_ESSENCES[nextCandidate.id].name} T${nextCandidate.earnedTier + 1}: ${nextPlain}`.replace(/—/g, ', ')
        : null,
    };
  }

  return {
    canonicalUri,
    events,
    hasKnownSequenceGaps: hasAnySequenceGaps(save.profileMeta?.syncVector),
    totalAttempts: events.length - legacyEventsCount,
    cleanCount,
    assistedCount,
    failedCount,
    stability90Days: s90,
    halfLife50Days: s90 !== null ? fsrsHalfLife50Days(s90) : null,
    threshold85Days: s90 !== null ? fsrsIntervalForRetention(s90, 0.85, 1825) : null,
    currentRetrievability:
      s90 !== null ? Number(fsrsRetrievability(elapsed, s90).toFixed(4)) : null,
    confusionCounts,
    ...(hasStrokeData
      ? { strokeErrorTotals: { backwards, wrongOrder, wrongShape, blindPasses } }
      : {}),
    ...(legacyArchiveSummary ? { legacyArchiveSummary } : {}),
    ...(aura3Summary ? { aura3Summary } : {}),
    lastReviewedAt,
  };
}

export interface LivingAcademyObservatoryCounts {
  jpFirstQuestionsAttempted: number;
  jpFirstQuestionsClean: number;
  jpOnlyClean: number;
  hibikiConfirmedListeningClean: number;
  transfersAttempted: number;
  transfersClean: number;
  conjugationFormsAttempted: number;
  conjugationFormsClean: number;
  conjugationSentencesSolved: number;
  conjugationSurgerySolved: number;
  conjugationModulesCompleted: number;
}

export function computeLivingAcademyCounts(
  save: PlayerSaveData,
  events: readonly LedgerEventV2[]
): LivingAcademyObservatoryCounts {
  const immQ = Object.values(save.living?.immersionQuestions ?? {});
  const immT = Object.values(save.living?.immersionTransfers ?? {});
  const conj = save.living?.grammar?.conjugation;
  let hibikiConfirmedListeningClean = 0;
  for (const ev of events) {
    if (
      !isDeprecatedLegacyArena(ev.arena) &&
      ev.outcome === 'clean' &&
      ev.listeningDiagnostics?.heardAudio === true &&
      ev.listeningDiagnostics?.transcriptRevealedBeforeAnswer === false
    ) {
      hibikiConfirmedListeningClean += 1;
    }
  }
  return {
    jpFirstQuestionsAttempted: immQ.length,
    jpFirstQuestionsClean: immQ.filter((q) => q.cleanPasses >= 1).length,
    jpOnlyClean: immQ.filter((q) => q.jpOnly && q.cleanPasses >= 1).length,
    hibikiConfirmedListeningClean,
    transfersAttempted: immT.length,
    transfersClean: immT.filter((t) => t.cleanPasses >= 1).length,
    conjugationFormsAttempted: conj?.formAttempts ?? 0,
    conjugationFormsClean: conj?.formCleanPasses ?? 0,
    conjugationSentencesSolved: conj?.sentenceSolvedIds.length ?? 0,
    conjugationSurgerySolved: conj?.surgerySolvedIds.length ?? 0,
    conjugationModulesCompleted: conj?.completedModules.length ?? 0,
  };
}
