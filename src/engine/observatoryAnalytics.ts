/**
 * KUROGANE · Unified Intelligence Observatory Complete 8-Studio (54-Visualization) Data Engine
 *
 * Pure TypeScript analytical backend (zero CSS/DOM imports; Node ESM verifiable).
 * Powers Studios A through H strictly from active non-deprecated evidence while transparently
 * exposing sample sizes, Wilson 90% CIs, calibration status, and [M1]/[M2]/[M3] honesty tiers.
 */

import { ALL_KANJI, KANJI_BY_CHAR, KANJI_BY_STAGE, STAGE_METADATA, STAGE_ORDER } from '../data/kanjiCatalog';
import { ALL_LEXICON_ENTRIES } from '../data/lexiconIndex';
import { PARTICLE_LESSONS, SANDBOX_PUZZLES } from '../data/livingGrammarData';
import { IMMERSION_SNIPPETS } from '../data/livingImmersionData';
import { allRoutes } from '../data/livingPlans';
import type { PlayerSaveData, StageNumber } from '../types/kanji';
import {
  PORTFOLIO_FACET_IDS,
  type ActiveLaunchTarget,
  type DailyLedgerRollupV2,
  type DualForecastPoint,
  type ForecastValidationReportV1,
  type LedgerEventV2,
  type MonthlyObservatorySnapshotV1,
  type PortfolioFacetId,
  type StabilityCohortCounts,
  type WilsonInterval,
} from '../types/lifelongProfile';
import { evaluateLiveKanjiAura3 } from './aura2Engine';
import {
  CONDENSED_ESSENCE_ORDER,
  CONDENSED_ESSENCES,
  PRESTIGE_RANK_GROUPS,
  type EssenceId,
  type EvolutionTier,
} from './auraEssencePrototype';
import { fsrsRetrievability } from './fsrs45';
import { addStudyDays, clampRolloverHour, computeStudyDayKey, DEFAULT_ROLLOVER_HOUR, getLocalTzOffsetMin } from './hlcClock';
import { isDeprecatedLegacyArena, resolveActiveKanjiStability } from './learningLedger';
import { getTopGrammarWeaknesses } from './livingJapanese';
import { computeSenseCurriculumStats, type SenseCurriculumStats } from './livingSenseEngine';
import {
  computeDelayedSurvivalBuckets,
  computeDualRetentionForecast,
  computeSevenFacetRadar,
  computeStabilityAndHalfLifeCohorts,
  computeWilsonInterval90,
  HONEST_MEASURABILITY_FLAGS,
  validateForecastHypothesis,
  type DelayedSurvivalReport,
  type ForecastableMemoryItem,
} from './observatoryQueries';
import { computeMasteryPortfolio, type MasteryPortfolioReport } from './portfolioEngine';
import { evaluateDailyRituals, type DailyRitualSnapshot } from './ritualEngine';
import { computeStruggleIndex } from './scoring';

const DAY_MS = 86_400_000;

export interface RankedLearningGap {
  id: string;
  severity: number; // 0..100
  category: 'kanji_reading' | 'kanji_stroke' | 'visual_twin' | 'grammar_trap' | 'due_memory' | 'receptive_gap';
  title: string;
  jpChip: string;
  evidenceCitation: string;
  sampleSize: number;
  skillUri: string;
  launchTarget: ActiveLaunchTarget;
  launchLabel: string;
}

export interface ObservatoryFullSnapshot {
  computedAt: number;
  studyDay: string;
  activeEventCount: number;
  legacyEventCount: number;
  portfolio: MasteryPortfolioReport;
  rituals: DailyRitualSnapshot;
  validation: ForecastValidationReportV1;
  delayedSurvival: DelayedSurvivalReport;
  cohorts: {
    stability90Cohorts: StabilityCohortCounts;
    halfLife50CutoffsDays: readonly [number, number, number, number];
  };
  dualForecast30d: DualForecastPoint[];
  measurabilityFlags: typeof HONEST_MEASURABILITY_FLAGS;

  // Studio A · Longitudinal Development (A1-A7)
  studioA: {
    snapshots: MonthlyObservatorySnapshotV1[];
    horizonCurves: Record<'7D' | '30D' | '90D' | '1Y' | 'ALL', {
      labels: string[];
      prompts: number[];
      activeMin: number[];
      provenance: Array<'recorded' | 'backfilled_estimate' | 'mixed' | 'empty'>;
    }>;
    curriculumDepth: Array<{
      discipline: string;
      jpLabel: string;
      total: number;
      unseen: number;
      exposed: number;
      recognized: number;
      produced: number;
      consolidated: number;
    }>;
    velocity: {
      recent14dConsolidationsPerHr: number;
      prior14dConsolidationsPerHr: number;
      deltaPct: number;
      plateauFlag: boolean;
      recentSamples: number;
      delayedSamples: number;
      hasRate: boolean;
      hasComparison: boolean;
      plateauNote: string;
    };
    rollingConsistency28d: Array<{ day: string; activeInWindow: number }>;
    milestones: Array<{ at: number; kind: string; title: string; jpTitle: string; detail: string }>;
  };

  // Studio B · Memory & Retention (B1-B8)
  studioB: {
    recallProbHistogram: Array<{ bucket: string; count: number }>;
    selectableItems: Array<{
      uri: string;
      label: string;
      stability90: number;
      halfLife50: number;
      currentR: number;
      lastTestedAt: number;
      historyDots: Array<{ dayOffset: number; passed: boolean; rAtTime: number }>;
    }>;
    cohortMigration: {
      promotedCount: number;
      stableCount: number;
      lapsedCount: number;
      newlyTrackedCount: number;
    };
    postLapseSurvival: Array<{ lapseBucket: string; wilson: WilsonInterval }>;
    leeches: Array<{ uri: string; label: string; lapses: number; struggleIndex: number; target: ActiveLaunchTarget }>;
    kintsugiGenealogies: Array<{ uri: string; label: string; priorMisses: number; currentS90: number; recoveredAt: number }>;
    spacingEfficiency: Array<{ rBin: string; count: number; meanStabilityGain: number }>;
  };

  // Studio C · Vocabulary Intelligence (C1-C7)
  studioC: {
    lexicalFunnel: {
      encountered: number;
      recalled: number;
      activelyUsed: number;
      consolidated: number;
    };
    byDomainAndRegister: Array<{ label: string; count: number; consolidated: number }>;
    activeVsReceptiveGaps: Array<{ surface: string; reading: string; meaning: string; uri: string; target: ActiveLaunchTarget }>;
    coverageEstimator: {
      kanjiPrintCoveragePct: number;
      immersionCatalogKnownKanjiPct: number;
      knownKanjiCount: number;
      externalCorpusFlag: string;
    };
    compoundNetwork: {
      nodes: Array<{ id: string; label: string; kind: 'kanji' | 'word'; readiness: number }>;
      edges: Array<{ from: string; to: string }>;
    };
    confusedWords: Array<{ pair: string; kind: string; count: number }>;
    fieldArchiveBySource: Array<{
      source: string;
      total: number;
      due: number;
      consolidated: number;
      mastered: number;
    }>;
    senseCurriculum: SenseCurriculumStats;
  };

  // Studio D · Kanji Intelligence (D1-D7)
  studioD: {
    stageMatrix: Array<{
      stage: StageNumber;
      title: string;
      shortCode: string;
      accentHex: string;
      total: number;
      activeSeen: number;
      readingCovered: number;
      blindWritten: number;
      durable30d: number;
      kiwamiSealed: number;
    }>;
    asymmetry: {
      englishCrutchCount: number;
      readOnlyNoWritingCount: number;
      isolatedNoContextCount: number;
      balancedCount: number;
      sampleEnglishCrutch: string[];
      sampleNoWriting: string[];
    };
    onyomiVsKunyomi: {
      kunProved: number;
      kunTotal: number;
      onProved: number;
      onTotal: number;
    };
    strokeErrors: {
      totalSessions: number;
      backwards: number;
      wrongOrder: number;
      wrongShape: number;
      blindPasses: number;
      cleanRatePct: number;
    };
    visualTwinPairs: Array<{ from: string; to: string; count: number; resolved: boolean }>;
    writingVsContextTrend: Array<{ label: string; blindPasses: number; contextualUses: number }>;
    topKanjiDossiers: Array<{ char: string; meaning: string; s90: number; r: number; stage: StageNumber; blind: boolean }>;
  };

  // Studio E · Grammar & Natural Sentence Production (E1-E7)
  studioE: {
    particleMatrix: Array<{ particle: string; role: string; solved: boolean; misses: number; recoveries: number }>;
    recurringTraps: Array<{ tag: string; misses: number; recoveries: number; remediated: boolean }>;
    conjugationMatrix: Array<{ wordClass: string; form: string; passed: number; total: number }>;
    assistedVsIndependent: Array<{ day: string; independent: number; assisted: number }>;
    complexity: {
      meanTokenCount: number;
      multiClauseCount: number;
      openFreeformCount: number;
      freeformUnlocked: boolean;
    };
    registerCoverage: Array<{ register: string; completed: number; total: number }>;
    familiarVsUnseen: {
      familiarPassRate: WilsonInterval;
      unseenTransferRate: WilsonInterval;
    };
  };

  // Studio F · Reading, Immersion & Comprehension (F1-F6)
  studioF: {
    byChannel: Array<{
      channel: string;
      jpLabel: string;
      completed: number;
      unaided: number;
      total: number;
      wilson: WilsonInterval;
      chanceBaselinePct: number;
    }>;
    paceVsAccuracy: Array<{ label: string; charsPerMin: number; accuracyPct: number; channel: string; assisted: boolean }>;
    unmeasuredPaceReadsCount: number;
    iPlusOneCurve: Array<{
      unknownBand: string;
      accuracyPct: number | null;
      count: number;
      lookupsPer100: number | null;
      lookupSampleCount: number;
    }>;
    unmeasuredDensityCount: number;
    totalMeasuredLookups: number;
    lookupSampleCount: number;
    unaidedVsAssisted: { unaided: number; assisted: number; totalRead: number };
    f5Subskills: { unlocked: boolean; subskills: Array<{ name: string; wilson: WilsonInterval }>; note: string };
    f6Endurance: { unlocked: boolean; longPassagesCount: number; note: string };
    academySummary?: {
      jpFirstQuestionsAttempted: number;
      jpFirstQuestionsClean: number;
      jpOnlyClean: number;
      hibikiConfirmedListeningClean: number;
      transfersAttempted: number;
      transfersClean: number;
      conjugationFormsClean: number;
      conjugationSentencesSolved: number;
      conjugationSurgerySolved: number;
      conjugationModulesCompleted: number;
    };
  };

  // Studio G · Learning Habits, Automaticity & Cognitive Load (G1-G7)
  studioG: {
    activeTimeByDiscipline: Array<{ arena: string; label: string; minutes: number; accentHex: string }>;
    responseTimeQuartiles: {
      sampleSize: number;
      p25Ms: number;
      medianMs: number;
      p75Ms: number;
    };
    automaticityScatter: Array<{
      uri: string;
      label: string;
      accuracyPct: number;
      paceRatio: number;
      quadrant: 'automaticized' | 'effortful' | 'fragile' | 'impulsive';
    }>;
    intraSessionFatigue: Array<{ positionBand: string; wilson: WilsonInterval; medianMs: number }>;
    ritualHistory: Array<{ day: string; sealed: boolean; restSeal: boolean; activeMin: number; completedCount: number }>;
    circadianProfile: Array<{ windowLabel: string; wilson: WilsonInterval; suppressed: boolean }>;
    burdenAndRemediation: {
      maintenanceSharePct: number;
      acquisitionSharePct: number;
      remediatedItemsCount: number;
      postRemediationPassRate: WilsonInterval;
      honestCaveat: string;
    };
  };

  // Studio H · Personalized Diagnostics & Forensic Dossiers (H1-H5)
  studioH: {
    rankedGaps: RankedLearningGap[];
    stageFacetHeatmap: Array<{
      stage: StageNumber;
      shortCode: string;
      cells: Record<PortfolioFacetId, number>;
    }>;
    skillDependencyDag: Array<{
      id: string;
      label: string;
      tier: number;
      status: 'solid' | 'in_progress' | 'bottleneck' | 'unseen';
      dependsOn: string[];
    }>;
    crossArenaTransfer: {
      consolidatedFirstEncounter: WilsonInterval;
      unseenKanjiFirstEncounter: WilsonInterval;
    };
    searchableUris: Array<{ uri: string; label: string; sublabel: string; kind: 'kanji' | 'fa' | 'living' }>;
  };
}

function medianAndIqr(values: number[]): { p25: number; p50: number; p75: number } {
  if (values.length === 0) return { p25: 0, p50: 0, p75: 0 };
  const sorted = [...values].sort((a, b) => a - b);
  const at = (q: number) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(q * (sorted.length - 1))))];
  return { p25: Math.round(at(0.25)), p50: Math.round(at(0.5)), p75: Math.round(at(0.75)) };
}

export function buildObservatoryFullSnapshot(
  save: PlayerSaveData,
  allEvents: readonly LedgerEventV2[] = [],
  nowMs: number = Date.now()
): ObservatoryFullSnapshot {
  const rolloverHour = clampRolloverHour(save.profileMeta?.rolloverHour ?? DEFAULT_ROLLOVER_HOUR);
  const tzMin = getLocalTzOffsetMin(nowMs);
  const studyDay = computeStudyDayKey(nowMs, tzMin, rolloverHour);

  const activeEvents = allEvents.filter((e) => !isDeprecatedLegacyArena(e.arena));
  const legacyEventCount = allEvents.length - activeEvents.length;

  const portfolio = computeMasteryPortfolio(save, activeEvents, nowMs);
  const rituals = evaluateDailyRituals(save, activeEvents, nowMs);
  const validation = validateForecastHypothesis(activeEvents);
  const delayedSurvival = computeDelayedSurvivalBuckets(activeEvents);
  const cohorts = computeStabilityAndHalfLifeCohorts(save);

  // Build active forecastable memory pool (Mode 1/Fude/Living active kanji + active Field Archive)
  const forecastItems: ForecastableMemoryItem[] = [];
  const selectableItems: ObservatoryFullSnapshot['studioB']['selectableItems'] = [];
  const eventsByUri = new Map<string, LedgerEventV2[]>();
  for (const ev of activeEvents) {
    const arr = eventsByUri.get(ev.primaryUri);
    if (arr) arr.push(ev);
    else eventsByUri.set(ev.primaryUri, [ev]);
  }

  for (const [char, p] of Object.entries(save.progress ?? {})) {
    const active = resolveActiveKanjiStability(p);
    if (!active.hasActiveEvidence || active.primaryStabilityDays === null) continue;
    const testedAt = active.lastActiveTestedAt || p.lastSeenAt || nowMs;
    const cohortDayKey = computeStudyDayKey(testedAt, tzMin, rolloverHour);
    forecastItems.push({
      id: `kanji:${char}`,
      stabilityDays: active.primaryStabilityDays,
      lastTestedAt: testedAt,
      cohortDayKey,
    });
    const elapsed = Math.max(0, (nowMs - testedAt) / DAY_MS);
    const curR = fsrsRetrievability(elapsed, active.primaryStabilityDays);
    const kEntry = KANJI_BY_CHAR[char];
    const itemEvs = (eventsByUri.get(`kanji:${char}`) ?? []).slice(-8);
    selectableItems.push({
      uri: `kanji:${char}`,
      label: `${char} · ${kEntry?.meaning ?? ''}`,
      stability90: active.primaryStabilityDays,
      halfLife50: Number((active.primaryStabilityDays * 9).toFixed(1)),
      currentR: Number(curR.toFixed(3)),
      lastTestedAt: testedAt,
      historyDots: itemEvs.map((ev) => ({
        dayOffset: Number(((ev.ts - testedAt) / DAY_MS).toFixed(1)),
        passed: ev.outcome === 'clean' || ev.outcome === 'recovered',
        rAtTime: ev.facets[0]?.priorPredictedR ?? curR,
      })),
    });
  }

  for (const entry of save.fieldArchive?.entries ?? []) {
    if (entry.deletedAt || (entry.srs.reps === 0 && entry.srs.lapses === 0)) continue;
    const testedAt = entry.srs.lastReviewedAt || entry.addedAt;
    forecastItems.push({
      id: `fa:${entry.id}`,
      stabilityDays: entry.srs.stabilityDays,
      lastTestedAt: testedAt,
      cohortDayKey: computeStudyDayKey(testedAt, tzMin, rolloverHour),
    });
    const elapsed = Math.max(0, (nowMs - testedAt) / DAY_MS);
    const curR = fsrsRetrievability(elapsed, entry.srs.stabilityDays);
    selectableItems.push({
      uri: `fa:${entry.id}`,
      label: `${entry.surface} · ${entry.meaning}`,
      stability90: entry.srs.stabilityDays,
      halfLife50: Number((entry.srs.stabilityDays * 9).toFixed(1)),
      currentR: Number(curR.toFixed(3)),
      lastTestedAt: testedAt,
      historyDots: (eventsByUri.get(`fa:${entry.id}`) ?? []).slice(-8).map((ev) => ({
        dayOffset: Number(((ev.ts - testedAt) / DAY_MS).toFixed(1)),
        passed: ev.outcome === 'clean' || ev.outcome === 'recovered',
        rAtTime: ev.facets[0]?.priorPredictedR ?? curR,
      })),
    });
  }

  selectableItems.sort((a, b) => a.currentR - b.currentR);
  const dualForecast30d = computeDualRetentionForecast(forecastItems, validation, {
    nowMs,
    horizonDays: 30,
    desiredRetention: save.fieldArchive?.desiredRetention ?? 0.85,
  });

  // =========================================================================
  // STUDIO A · LONGITUDINAL DEVELOPMENT (A1-A7)
  // =========================================================================
  const rollups = save.ledger?.rollups ?? {};
  const buildHorizon = (daysBack: number | 'ALL') => {
    const labels: string[] = [];
    const prompts: number[] = [];
    const activeMin: number[] = [];
    const provenance: Array<'recorded' | 'backfilled_estimate' | 'mixed' | 'empty'> = [];
    const keys =
      daysBack === 'ALL'
        ? Object.keys(rollups).sort()
        : Array.from({ length: daysBack }, (_, i) => addStudyDays(studyDay, -(daysBack - 1 - i)));
    const effectiveKeys = keys.length > 0 ? keys : [studyDay];
    for (const k of effectiveKeys) {
      const r: DailyLedgerRollupV2 | undefined = rollups[k];
      labels.push(k.slice(5));
      prompts.push(r?.promptsTotal ?? 0);
      activeMin.push(Number(((r?.activeSec ?? 0) / 60).toFixed(1)));
      provenance.push(r ? r.provenance : 'empty');
    }
    return { labels, prompts, activeMin, provenance };
  };

  // Growth velocity (last 14d vs prior 14d E4 consolidations per active hour)
  // One interaction can claim multiple facets. Count a delayed success once,
  // using raw, active observations only. Empty days are not successful recalls.
  const recentStart = addStudyDays(studyDay, -13);
  const priorStart = addStudyDays(studyDay, -27);
  const recent = activeEvents.filter(ev => ev.studyDay >= recentStart && ev.studyDay <= studyDay);
  const prior = activeEvents.filter(ev => ev.studyDay >= priorStart && ev.studyDay < recentStart);
  const velocity = (rows: typeof recent) => {
    const seconds = rows.reduce((sum, ev) => sum + ev.activeMs / 1000, 0);
    const delayed = rows.filter(ev => ev.tier === 'E4_DELAYED_RECALL' || ev.tier === 'E5_FAR_TRANSFER');
    const successes = delayed.filter(ev => ev.outcome === 'clean').length;
    return { seconds, delayed: delayed.length, successes,
      rate: seconds > 60 ? Number((successes / (seconds / 3600)).toFixed(1)) : 0 };
  };
  const nowRate = velocity(recent);
  const thenRate = velocity(prior);
  const recRate = nowRate.rate;
  const prevRate = thenRate.rate;
  const hasRate = nowRate.delayed > 0 && nowRate.seconds > 60;
  const hasComparison = hasRate && thenRate.seconds > 60 && prevRate > 0;
  const velDelta = hasComparison ? Math.round(((recRate - prevRate) / prevRate) * 100) : 0;
  const plateauFlag = hasRate && nowRate.seconds >= 1800 && nowRate.successes <= 2 &&
    recent.filter(ev => ev.outcome === 'failed').length >= 10;

  // Rolling 28-day consistency wave
  const rollingConsistency28d = Array.from({ length: 28 }, (_, idx) => {
    const d = addStudyDays(studyDay, -(27 - idx));
    let activeInWindow = 0;
    for (let j = 0; j < 28; j++) {
      const check = rollups[addStudyDays(d, -j)];
      if (check && (check.promptsTotal > 0 || check.activeSec > 0)) activeInWindow += 1;
    }
    return { day: d.slice(5), activeInWindow };
  });

  // Curriculum Depth Matrix (A5)
  let kExposed = 0, kRecog = 0, kProd = 0, kConsol = 0;
  for (const k of ALL_KANJI) {
    const p = save.progress[k.char];
    const active = resolveActiveKanjiStability(p);
    if (!active.hasActiveEvidence) continue;
    if ((active.primaryStabilityDays ?? 0) >= 14 || p?.mastered) kConsol += 1;
    else if ((p?.writingBlindExamPasses ?? 0) > 0 || (p?.typedReadings?.length ?? 0) > 0 || (p?.typedWordIds?.length ?? 0) > 0) kProd += 1;
    else if ((p?.correctCount ?? 0) >= 1) kRecog += 1;
    else kExposed += 1;
  }

  let lrExposed = 0, lrRecog = 0, lrProd = 0, lrConsol = 0;
  for (const r of allRoutes) {
    const tr = save.living?.items[`${r.id}/transfer`];
    const ret = save.living?.items[`${r.id}/return`];
    const bld = save.living?.items[`${r.id}/build`];
    if (ret?.lastIndependent || (tr?.lastIndependent && (tr.independentReturns ?? 0) >= 1)) lrConsol += 1;
    else if (tr?.lastIndependent) lrProd += 1;
    else if (bld?.complete) lrRecog += 1;
    else if (bld && bld.attempts > 0) lrExposed += 1;
  }

  let imExposed = 0, imRecog = 0, imConsol = 0;
  for (const s of IMMERSION_SNIPPETS) {
    const it = save.living?.items[`${s.id}/immersion`];
    if (!it) continue;
    if (it.lastIndependent) imConsol += 1;
    else if (it.complete) imRecog += 1;
    else imExposed += 1;
  }

  const faLive = (save.fieldArchive?.entries ?? []).filter((e) => !e.deletedAt);
  const faConsol = faLive.filter((e) => e.srs.stabilityDays >= 14).length;
  const faProd = faLive.filter((e) => e.srs.stabilityDays < 14 && e.srs.reps >= 2).length;
  const faRecog = faLive.filter((e) => e.srs.reps === 1).length;
  const faExp = faLive.filter((e) => e.srs.reps === 0).length;

  const grammarTotal = PARTICLE_LESSONS.length + SANDBOX_PUZZLES.length;
  const grammarDone =
    Object.keys(save.living?.grammar?.quizzes ?? {}).length +
    Object.keys(save.living?.grammar?.puzzles ?? {}).length;

  const milestones: ObservatoryFullSnapshot['studioA']['milestones'] = [
    ...portfolio.breakthroughMemories.map((m) => ({
      at: m.createdAt,
      kind: m.kind,
      title: m.title,
      jpTitle: m.jpTitle,
      detail: m.evidenceSummary,
    })),
    ...portfolio.heritage.preservedMilestones.map((m) => ({
      at: m.at,
      kind: 'heritage_crest',
      title: `Heritage Crest Rank ${m.rank}`,
      jpTitle: '伝承の紋章',
      detail: m.line,
    })),
  ].sort((a, b) => b.at - a.at).slice(0, 20);

  // =========================================================================
  // STUDIO B · MEMORY & RETENTION (B1-B8)
  // =========================================================================
  const probBuckets = [
    { label: '<50%', min: 0, max: 0.5, count: 0 },
    { label: '50-70%', min: 0.5, max: 0.7, count: 0 },
    { label: '70-85%', min: 0.7, max: 0.85, count: 0 },
    { label: '85-95%', min: 0.85, max: 0.95, count: 0 },
    { label: '95-100%', min: 0.95, max: 1.01, count: 0 },
  ];
  for (const it of selectableItems) {
    const b = probBuckets.find((x) => it.currentR >= x.min && it.currentR < x.max);
    if (b) b.count += 1;
  }

  let promotedCount = 0, stableCount = 0, lapsedCount = 0, newlyTrackedCount = 0;
  for (const ev of activeEvents) {
    const c = ev.facets.find((f) => typeof f.stabilityBefore === 'number' && typeof f.stabilityAfter === 'number');
    if (!c || c.stabilityBefore === undefined || c.stabilityAfter === undefined) continue;
    if (c.stabilityAfter > c.stabilityBefore * 1.1) promotedCount += 1;
    else if (c.stabilityAfter < c.stabilityBefore * 0.8) lapsedCount += 1;
    else stableCount += 1;
  }
  newlyTrackedCount = selectableItems.filter((i) => i.stability90 <= 1.5).length;

  // Post-lapse survival & leeches
  const lapseBuckets = [
    { label: '1st Lapse', pass: 0, total: 0 },
    { label: '2nd Lapse', pass: 0, total: 0 },
    { label: '3+ Lapses', pass: 0, total: 0 },
  ];
  const itemLapseSeen = new Map<string, number>();
  for (const ev of activeEvents) {
    const prevLapses = itemLapseSeen.get(ev.primaryUri) ?? 0;
    if (prevLapses > 0 && (ev.outcome === 'clean' || ev.outcome === 'failed')) {
      const bi = prevLapses === 1 ? 0 : prevLapses === 2 ? 1 : 2;
      lapseBuckets[bi].total += 1;
      if (ev.outcome === 'clean') lapseBuckets[bi].pass += 1;
    }
    if (ev.outcome === 'failed') itemLapseSeen.set(ev.primaryUri, prevLapses + 1);
  }

  const leeches: ObservatoryFullSnapshot['studioB']['leeches'] = [];
  const kintsugiGenealogies: ObservatoryFullSnapshot['studioB']['kintsugiGenealogies'] = [];
  for (const [char, p] of Object.entries(save.progress ?? {})) {
    const active = resolveActiveKanjiStability(p);
    if (!active.hasActiveEvidence) continue;
    const sIdx = computeStruggleIndex(p);
    if (p.wrongCount >= 3 && sIdx >= 35) {
      leeches.push({
        uri: `kanji:${char}`,
        label: `${char} (${KANJI_BY_CHAR[char]?.meaning ?? ''})`,
        lapses: p.wrongCount,
        struggleIndex: sIdx,
        target: { kind: 'mode1', stage: KANJI_BY_CHAR[char]?.stage ?? 1, focusChars: [char] },
      });
    }
    if ((p.wrongCount >= 2 || p.historicalStrugglePeak >= 2) && (active.primaryStabilityDays ?? 0) >= 14) {
      kintsugiGenealogies.push({
        uri: `kanji:${char}`,
        label: `${char} · ${KANJI_BY_CHAR[char]?.meaning ?? ''}`,
        priorMisses: Math.max(p.wrongCount, p.historicalStrugglePeak),
        currentS90: active.primaryStabilityDays ?? 14,
        recoveredAt: active.lastActiveTestedAt || p.lastSeenAt,
      });
    }
  }
  leeches.sort((a, b) => b.struggleIndex - a.struggleIndex);
  kintsugiGenealogies.sort((a, b) => b.currentS90 - a.currentS90);

  // Spacing efficiency frontier (empirical deltaS across pre-review R bins)
  const spBins = [
    { label: 'R < 75%', sum: 0, count: 0 },
    { label: '75-85%', sum: 0, count: 0 },
    { label: '85-95%', sum: 0, count: 0 },
    { label: 'R >= 95%', sum: 0, count: 0 },
  ];
  for (const ev of activeEvents) {
    if (ev.outcome !== 'clean') continue;
    for (const c of ev.facets) {
      if (typeof c.priorPredictedR === 'number' && typeof c.stabilityBefore === 'number' && typeof c.stabilityAfter === 'number') {
        const delta = Math.max(0, c.stabilityAfter - c.stabilityBefore);
        const bi = c.priorPredictedR < 0.75 ? 0 : c.priorPredictedR < 0.85 ? 1 : c.priorPredictedR < 0.95 ? 2 : 3;
        spBins[bi].sum += delta;
        spBins[bi].count += 1;
      }
    }
  }

  // =========================================================================
  // STUDIO C · VOCABULARY INTELLIGENCE (C1-C7)
  // =========================================================================
  const learnedLivingWords = Object.keys(save.living?.learnedWords ?? {});
  const senseCurriculum = computeSenseCurriculumStats(save);
  const typedWordCount = new Set(
    Object.values(save.progress ?? {}).flatMap((p) => [...(p.typedWordIds ?? []), ...(p.masteredHiraganaWords ?? [])])
  ).size;
  const vocabEncountered = faLive.length + learnedLivingWords.length + typedWordCount + senseCurriculum.encountered;
  const vocabRecalled = faLive.filter((e) => e.srs.reps >= 1).length + learnedLivingWords.length + typedWordCount + senseCurriculum.verifiedClean;
  const vocabActive =
    faLive.filter((e) => e.srs.reps >= 2).length +
    typedWordCount +
    senseCurriculum.verifiedClean +
    Object.values(save.progress ?? {}).reduce((s, p) => s + (p.livingVocabIndependent ?? 0), 0);
  const vocabConsolidated = faConsol + Math.floor(typedWordCount * 0.5) + senseCurriculum.consolidated;

  // Kanji print coverage via Zipf-weighted active kanji frequency
  let knownKanjiCount = 0;
  let weightedKnown = 0;
  let weightedTotal = 0;
  for (let i = 0; i < ALL_KANJI.length; i++) {
    const k = ALL_KANJI[i];
    const w = 1 / Math.pow(i + 1.5, 0.72);
    weightedTotal += w;
    const p = save.progress[k.char];
    const active = resolveActiveKanjiStability(p);
    if (active.hasActiveEvidence && (p?.correctCount ?? 0) >= 2) {
      knownKanjiCount += 1;
      weightedKnown += w;
    }
  }
  const kanjiPrintCoveragePct = Number(((weightedKnown / Math.max(1e-6, weightedTotal)) * 100).toFixed(1));

  // Immersion catalog kanji coverage
  let immTotalKanji = 0;
  let immKnownKanji = 0;
  for (const s of IMMERSION_SNIPPETS) {
    const joined = s.lines.map((l) => l.jp).join('');
    const uniqChars = Array.from(new Set(joined.match(/[\u4e00-\u9faf]/g) ?? []));
    for (const ch of uniqChars) {
      immTotalKanji += 1;
      const p = save.progress[ch];
      if (resolveActiveKanjiStability(p).hasActiveEvidence && (p?.correctCount ?? 0) >= 2) immKnownKanji += 1;
    }
  }
  const immersionCatalogKnownKanjiPct = immTotalKanji > 0 ? Number(((immKnownKanji / immTotalKanji) * 100).toFixed(1)) : 0;

  // Compound & collocation network sample (top active kanji + real lexicon compounds)
  const netNodes: ObservatoryFullSnapshot['studioC']['compoundNetwork']['nodes'] = [];
  const netEdges: ObservatoryFullSnapshot['studioC']['compoundNetwork']['edges'] = [];
  const topNetKanji = selectableItems.filter((i) => i.uri.startsWith('kanji:')).slice(0, 6);
  const netNodeIds = new Set<string>();
  for (const k of topNetKanji) {
    const ch = k.uri.slice(6);
    netNodes.push({ id: k.uri, label: ch, kind: 'kanji', readiness: k.currentR });
    netNodeIds.add(k.uri);
    const matchingWords = ALL_LEXICON_ENTRIES.filter((w) => w.kanjiChars.includes(ch)).slice(0, 2);
    for (const w of matchingWords) {
      const wid = `word:${w.id}`;
      if (!netNodeIds.has(wid)) {
        netNodes.push({ id: wid, label: w.word, kind: 'word', readiness: k.currentR * 0.9 });
        netNodeIds.add(wid);
      }
      netEdges.push({ from: k.uri, to: wid });
    }
  }

  // Confused words & homophones from errorDiagnostics
  const confusedWordMap = new Map<string, { kind: string; count: number }>();
  for (const ev of activeEvents) {
    if (ev.errorDiagnostics?.chosenDistractorUri && ev.errorDiagnostics.confusionKind !== 'visual_twin') {
      const key = `${ev.primaryUri.replace(/^(kanji:|word:|fa:)/, '')} ↔ ${ev.errorDiagnostics.chosenDistractorUri.replace(/^(kanji:|word:|fa:)/, '')}`;
      const prev = confusedWordMap.get(key);
      confusedWordMap.set(key, {
        kind: ev.errorDiagnostics.confusionKind ?? 'synonym_register',
        count: (prev?.count ?? 0) + 1,
      });
    }
  }

  // Active vs Receptive gaps (words seen in Immersion / Field Archive with 0 independent production)
  const activeVsReceptiveGaps: ObservatoryFullSnapshot['studioC']['activeVsReceptiveGaps'] = faLive
    .filter((e) => e.srs.reps <= 1)
    .slice(0, 8)
    .map((e) => ({
      surface: e.surface,
      reading: e.reading,
      meaning: e.meaning,
      uri: `fa:${e.id}`,
      target: { kind: 'field_archive', tab: 'study' },
    }));

  // Field archive source breakdown
  const faSourceMap = new Map<string, { total: number; due: number; consolidated: number; mastered: number }>();
  for (const e of faLive) {
    const rec = faSourceMap.get(e.sourceTag) ?? { total: 0, due: 0, consolidated: 0, mastered: 0 };
    rec.total += 1;
    if (e.srs.state === 'new' || e.srs.dueAt <= nowMs) rec.due += 1;
    if (e.srs.stabilityDays >= 14) rec.consolidated += 1;
    if (e.srs.state === 'mastered') rec.mastered += 1;
    faSourceMap.set(e.sourceTag, rec);
  }

  const byMed = (m: string) => senseCurriculum.byMedium.find((x) => x.medium === m)?.verified ?? 0;
  const byDomainAndRegister = [
    { label: 'Daily Core (Field Archive)', count: faLive.filter((e) => e.sourceTag === 'Conversation' || e.sourceTag === 'X / Social').length + learnedLivingWords.length, consolidated: faLive.filter((e) => (e.sourceTag === 'Conversation' || e.sourceTag === 'X / Social') && e.srs.stabilityDays >= 14).length },
    { label: 'Casual & LINE Senses (2.0)', count: byMed('casual_spoken') + byMed('line_texting'), consolidated: Math.min(senseCurriculum.consolidated, byMed('casual_spoken') + byMed('line_texting')) },
    { label: 'Polite, Service & Work Senses (2.0)', count: byMed('polite_service') + byMed('workplace'), consolidated: Math.min(senseCurriculum.consolidated, byMed('polite_service') + byMed('workplace')) },
    { label: 'Kana-Only Everyday Senses', count: senseCurriculum.kanaOnlyVerified, consolidated: senseCurriculum.kanaOnlyVerified },
    { label: 'News & Formal Media', count: faLive.filter((e) => e.sourceTag === 'NHK / News' || e.sourceTag === 'Article / Book').length + byMed('media_news'), consolidated: faLive.filter((e) => (e.sourceTag === 'NHK / News' || e.sourceTag === 'Article / Book') && e.srs.stabilityDays >= 14).length },
    { label: 'Anime, Drama & Subculture', count: faLive.filter((e) => e.sourceTag === 'Anime / Drama').length, consolidated: faLive.filter((e) => e.sourceTag === 'Anime / Drama' && e.srs.stabilityDays >= 14).length },
    { label: 'Active Forge Compounds', count: typedWordCount, consolidated: Math.floor(typedWordCount * 0.5) },
  ];

  // =========================================================================
  // STUDIO D · KANJI INTELLIGENCE (D1-D7)
  // =========================================================================
  let englishCrutchCount = 0, readOnlyNoWritingCount = 0, isolatedNoContextCount = 0, balancedCount = 0;
  const sampleEnglishCrutch: string[] = [];
  const sampleNoWriting: string[] = [];
  let kunProved = 0, kunTotal = 0, onProved = 0, onTotal = 0;

  const stageMatrix = STAGE_ORDER.map((stage) => {
    const list = KANJI_BY_STAGE[stage];
    let activeSeen = 0, readingCovered = 0, blindWritten = 0, durable30d = 0, kiwamiSealed = 0;
    for (const k of list) {
      const p = save.progress[k.char];
      const active = resolveActiveKanjiStability(p);
      if (active.hasActiveEvidence) {
        activeSeen += 1;
        const hasReading = (p?.masteredReadings?.length ?? 0) > 0 || (p?.typedReadings?.length ?? 0) > 0;
        const hasWriting = (p?.writingBlindExamPasses ?? 0) > 0;
        const hasContext = (p?.livingRoutesCompleted ?? 0) + (p?.livingImmersionReads ?? 0) + (p?.livingVocabIndependent ?? 0) + (p?.typedWordIds?.length ?? 0) > 0;
        if (hasReading) readingCovered += 1;
        if (hasWriting) blindWritten += 1;
        if ((active.primaryStabilityDays ?? 0) >= 30) durable30d += 1;
        if (p?.mastered) kiwamiSealed += 1;

        if ((p?.masteredMeanings?.length ?? 0) > 0 && !hasReading) {
          englishCrutchCount += 1;
          if (sampleEnglishCrutch.length < 8) sampleEnglishCrutch.push(k.char);
        } else if (hasReading && !hasWriting) {
          readOnlyNoWritingCount += 1;
          if (sampleNoWriting.length < 8) sampleNoWriting.push(k.char);
        } else if (hasReading && !hasContext) {
          isolatedNoContextCount += 1;
        } else if (hasReading && hasWriting && hasContext) {
          balancedCount += 1;
        }

        kunTotal += k.kun.length;
        onTotal += k.on.length;
        const knownReads = new Set([...(p?.masteredReadings ?? []), ...(p?.typedReadings ?? [])]);
        for (const r of k.kun) if (knownReads.has(r.replace(/[.・()（）]/g, ''))) kunProved += 1;
        for (const r of k.on) if (knownReads.has(r.replace(/[.・()（）]/g, ''))) onProved += 1;
      }
    }
    return {
      stage,
      title: STAGE_METADATA[stage].title,
      shortCode: STAGE_METADATA[stage].shortCode,
      accentHex: STAGE_METADATA[stage].accentHex,
      total: list.length,
      activeSeen,
      readingCovered,
      blindWritten,
      durable30d,
      kiwamiSealed,
    };
  });

  // Stroke diagnostics from Mode 4 Fude events
  let strokeSessions = 0, backwards = 0, wrongOrder = 0, wrongShape = 0, blindPasses = 0, cleanStrokeRuns = 0;
  for (const ev of activeEvents) {
    if (!ev.strokeDiagnostics) continue;
    strokeSessions += 1;
    backwards += ev.strokeDiagnostics.backwardsCount;
    wrongOrder += ev.strokeDiagnostics.wrongOrderCount;
    wrongShape += ev.strokeDiagnostics.wrongShapeCount;
    if (ev.outcome === 'clean') cleanStrokeRuns += 1;
    if (ev.strokeDiagnostics.strictness === 'blind' && (ev.outcome === 'clean' || ev.outcome === 'recovered')) {
      blindPasses += 1;
    }
  }

  // Visual twin & Rescue confusion pairs (from airiMemory.recurringConfusions, rescueHistory & errorDiagnostics)
  const twinMap = new Map<string, { from: string; to: string; count: number; resolved: boolean }>();
  for (const c of save.airiMemory?.recurringConfusions ?? []) {
    const key = `${c.char}->${c.confusedWith}`;
    const p = save.progress[c.char];
    const resolved = Boolean(p && p.streak >= 3 && (resolveActiveKanjiStability(p).primaryStabilityDays ?? 0) >= 7);
    twinMap.set(key, { from: c.char, to: c.confusedWith, count: c.count, resolved });
  }
  for (const [fromChar, hist] of Object.entries(save.rescueHistory ?? {})) {
    for (const [toChar, count] of Object.entries(hist.confusionCounts ?? {})) {
      if (!toChar || toChar === fromChar || count <= 0) continue;
      const key = `${fromChar}->${toChar}`;
      const prev = twinMap.get(key);
      const p = save.progress[fromChar];
      const resolved = Boolean(
        (p && p.streak >= 3 && (resolveActiveKanjiStability(p).primaryStabilityDays ?? 0) >= 7) ||
          (hist.independentRescues >= 2 && (p?.consecutiveFailures ?? 0) === 0)
      );
      twinMap.set(key, {
        from: fromChar,
        to: toChar,
        count: Math.max(prev?.count ?? 0, count),
        resolved,
      });
    }
  }
  for (const ev of activeEvents) {
    if (
      (ev.errorDiagnostics?.confusionKind === 'visual_twin' ||
        (ev.arena === 'specialized_rescue' && ev.errorDiagnostics?.confusionKind === 'homophone')) &&
      ev.errorDiagnostics.chosenDistractorUri
    ) {
      const from = ev.primaryUri.replace('kanji:', '');
      const to = ev.errorDiagnostics.chosenDistractorUri.replace('kanji:', '');
      const key = `${from}->${to}`;
      const prev = twinMap.get(key);
      twinMap.set(key, { from, to, count: Math.max(prev?.count ?? 0, (prev?.count ?? 0) + 1), resolved: false });
    }
  }

  const writingVsContextTrend = Array.from({ length: 7 }, (_, i) => {
    const d = addStudyDays(studyDay, -(6 - i));
    const r = rollups[d];
    return {
      label: d.slice(5),
      blindPasses: r?.fudeBlindGraduations ?? r?.facetCleanCounts.orthography ?? 0,
      contextualUses: (r?.facetCleanCounts.transfer ?? 0) + (r?.facetCleanCounts.comprehension ?? 0),
    };
  });

  const topKanjiDossiers = selectableItems
    .filter((i) => i.uri.startsWith('kanji:'))
    .slice(0, 12)
    .map((i) => {
      const ch = i.uri.slice(6);
      const p = save.progress[ch];
      return {
        char: ch,
        meaning: KANJI_BY_CHAR[ch]?.meaning ?? '',
        s90: i.stability90,
        r: i.currentR,
        stage: KANJI_BY_CHAR[ch]?.stage ?? 1,
        blind: (p?.writingBlindExamPasses ?? 0) > 0,
      };
    });

  // =========================================================================
  // STUDIO E · GRAMMAR & NATURAL SENTENCE PRODUCTION (E1-E7)
  // =========================================================================
  const savedQuizzes = save.living?.grammar?.quizzes ?? {};
  const weaknessMap = save.living?.grammarWeaknesses ?? {};
  const particleMatrix = PARTICLE_LESSONS.map((pl) => {
    const w = weaknessMap[`particle_${pl.particle}`] ?? weaknessMap[pl.particle];
    return {
      particle: pl.particle,
      role: pl.coreSense,
      solved: Boolean(savedQuizzes[pl.particle]),
      misses: w?.misses ?? 0,
      recoveries: w?.recoveries ?? 0,
    };
  });

  const recurringTraps = getTopGrammarWeaknesses(save, 8).map((t) => ({
    tag: t.tag,
    misses: t.misses,
    recoveries: t.recoveries,
    remediated: t.recoveries >= 2 && t.recoveries >= t.misses,
  }));

  const conjAcc = new Map<string, { wordClass: string; form: string; passed: number; total: number }>();
  let tokenSum = 0, tokenCountN = 0, multiClauseCount = 0, openFreeformCount = 0;
  for (const ev of activeEvents) {
    const g = ev.grammarDiagnostics;
    if (!g) continue;
    if (g.wordClass && g.targetForm) {
      const k = `${g.wordClass}::${g.targetForm}`;
      const rec = conjAcc.get(k) ?? { wordClass: g.wordClass, form: g.targetForm, passed: 0, total: 0 };
      rec.total += 1;
      if (ev.outcome === 'clean' || ev.outcome === 'recovered') rec.passed += 1;
      conjAcc.set(k, rec);
    }
    if (typeof g.tokenCount === 'number') {
      tokenSum += g.tokenCount;
      tokenCountN += 1;
    }
    if ((g.clauseConnectorCount ?? 0) >= 1) multiClauseCount += 1;
    if (g.productionConstraint === 'open_freeform' || ev.modality === 'free_response') openFreeformCount += 1;
  }

  const assistedVsIndependent = Array.from({ length: 14 }, (_, i) => {
    const d = addStudyDays(studyDay, -(13 - i));
    const r = rollups[d];
    return {
      day: d.slice(5),
      independent: (r?.byTier[3] ?? 0) + (r?.byTier[4] ?? 0) + (r?.byTier[5] ?? 0),
      assisted: r?.byTier[1] ?? 0,
    };
  });

  const regCounts = new Map<string, { completed: number; total: number }>();
  for (const r of allRoutes) {
    const reg = r.register || 'Polite';
    const rec = regCounts.get(reg) ?? { completed: 0, total: 0 };
    rec.total += 1;
    if (save.living?.items[`${r.id}/transfer`]?.lastIndependent) rec.completed += 1;
    regCounts.set(reg, rec);
  }

  let famPass = 0, famTotal = 0, unsPass = 0, unsTotal = 0;
  for (const ev of activeEvents) {
    if (ev.arena === 'living_route') {
      if (ev.tier === 'E5_FAR_TRANSFER') {
        unsTotal += 1;
        if (ev.outcome === 'clean') unsPass += 1;
      } else if (ev.tier !== 'E0_EXPOSURE') {
        famTotal += 1;
        if (ev.outcome === 'clean') famPass += 1;
      }
    }
  }

  // =========================================================================
  // STUDIO F · READING, IMMERSION & COMPREHENSION (F1-F6)
  // =========================================================================
  const channelsMeta = [
    { id: 'x', label: 'X Posts', jp: 'ポスト' },
    { id: 'line', label: 'LINE Chats', jp: 'トーク' },
    { id: 'news', label: 'JP News', jp: '速報' },
    { id: 'anime', label: 'Anime & Games', jp: '物語' },
  ] as const;

  let immUnaided = 0, immAssisted = 0;
  const byChannel = channelsMeta.map((ch) => {
    const snips = IMMERSION_SNIPPETS.filter((s) => s.channel === ch.id);
    let completed = 0, unaided = 0;
    for (const s of snips) {
      const it = save.living?.items[`${s.id}/immersion`];
      if (it?.complete) {
        completed += 1;
        if (it.lastIndependent) {
          unaided += 1;
          immUnaided += 1;
        } else {
          immAssisted += 1;
        }
      }
    }
    return {
      channel: ch.label,
      jpLabel: ch.jp,
      completed,
      unaided,
      total: snips.length,
      wilson: computeWilsonInterval90(unaided, completed),
      chanceBaselinePct: 33, // K=3 MCQ honesty baseline
    };
  });

  const paceVsAccuracy: ObservatoryFullSnapshot['studioF']['paceVsAccuracy'] = [];
  const iPlusBuckets = [
    { band: '0-10% unk', pass: 0, total: 0, lookupsSum: 0, lookupSamples: 0 },
    { band: '10-25% unk', pass: 0, total: 0, lookupsSum: 0, lookupSamples: 0 },
    { band: '25%+ unk', pass: 0, total: 0, lookupsSum: 0, lookupSamples: 0 },
  ];
  const subskillAcc = new Map<string, { pass: number; total: number }>();
  let longPassagesCount = 0;
  let unmeasuredPaceReadsCount = 0;
  let unmeasuredDensityCount = 0;
  let totalMeasuredLookups = 0;
  let lookupSampleCount = 0;

  for (const ev of activeEvents) {
    const rd = ev.readingDiagnostics;
    if (!rd) {
      if (ev.arena === 'living_immersion' && ev.tier !== 'E0_EXPOSURE') {
        unmeasuredPaceReadsCount += 1;
        unmeasuredDensityCount += 1;
      }
      continue;
    }
    if (rd.readingActiveMs >= 500 && rd.jpCharCount > 0) {
      const cpm = Math.round((rd.jpCharCount / rd.readingActiveMs) * 60_000);
      paceVsAccuracy.push({
        label: ev.primaryUri.replace(/^living:immersion:/, '').slice(0, 14),
        charsPerMin: Math.min(1200, cpm),
        accuracyPct: ev.outcome === 'clean' ? 100 : ev.outcome === 'assisted' ? 60 : 0,
        channel: rd.channel ?? 'news',
        assisted: ev.outcome === 'assisted',
      });
    } else if (ev.arena === 'living_immersion') {
      unmeasuredPaceReadsCount += 1;
    }

    if (typeof rd.tapLookupCount === 'number' && Number.isFinite(rd.tapLookupCount)) {
      totalMeasuredLookups += Math.max(0, Math.floor(rd.tapLookupCount));
      lookupSampleCount += 1;
    }

    if (typeof rd.knownKanjiRatioAtRead === 'number' && Number.isFinite(rd.knownKanjiRatioAtRead)) {
      const unk = Math.max(0, Math.min(1, 1 - rd.knownKanjiRatioAtRead));
      const bi = unk < 0.1 ? 0 : unk < 0.25 ? 1 : 2;
      iPlusBuckets[bi].total += 1;
      if (ev.outcome === 'clean') iPlusBuckets[bi].pass += 1;
      if (typeof rd.tapLookupCount === 'number' && Number.isFinite(rd.tapLookupCount) && rd.jpCharCount > 0) {
        iPlusBuckets[bi].lookupsSum += (Math.max(0, rd.tapLookupCount) / rd.jpCharCount) * 100;
        iPlusBuckets[bi].lookupSamples += 1;
      }
    } else if (ev.arena === 'living_immersion') {
      unmeasuredDensityCount += 1;
    }

    if (rd.comprehensionSubskill && (ev.choiceSpace?.k ?? 3) >= 4) {
      const rec = subskillAcc.get(rd.comprehensionSubskill) ?? { pass: 0, total: 0 };
      rec.total += 1;
      if (ev.outcome === 'clean') rec.pass += 1;
      subskillAcc.set(rd.comprehensionSubskill, rec);
    }
    if (rd.jpCharCount >= 600) longPassagesCount += 1;
  }

  // =========================================================================
  // STUDIO G · LEARNING HABITS, AUTOMATICITY & COGNITIVE LOAD (G1-G7)
  // =========================================================================
  const arenaTotals: Record<string, number> = {};
  for (const r of Object.values(rollups)) {
    for (const [a, sec] of Object.entries(r.activeSecByArena ?? {})) {
      if (isDeprecatedLegacyArena(a)) continue;
      arenaTotals[a] = (arenaTotals[a] ?? 0) + sec;
    }
  }
  const activeTimeByDiscipline = [
    { arena: 'mode1_forge', label: 'Mode 1 · Kanji Forge', minutes: Number((((arenaTotals['mode1_forge'] ?? 0) + (arenaTotals['mode1_golden_recall'] ?? 0)) / 60).toFixed(1)), accentHex: '#38bdf8' },
    { arena: 'living_route', label: 'Living Japanese', minutes: Number((((arenaTotals['living_route'] ?? 0) + (arenaTotals['living_grammar'] ?? 0) + (arenaTotals['living_vocab'] ?? 0) + (arenaTotals['living_immersion'] ?? 0)) / 60).toFixed(1)), accentHex: '#34d399' },
    { arena: 'specialized_rescue', label: 'Rescue Mode 2.0', minutes: Number(((arenaTotals['specialized_rescue'] ?? 0) / 60).toFixed(1)), accentHex: '#f59e0b' },
    { arena: 'mode4_fude', label: 'Mode 4 · Fude Calligraphy', minutes: Number(((arenaTotals['mode4_fude'] ?? 0) / 60).toFixed(1)), accentHex: '#f43f5e' },
    { arena: 'field_archive', label: 'Field Archive', minutes: Number(((arenaTotals['field_archive'] ?? 0) / 60).toFixed(1)), accentHex: '#c084fc' },
    { arena: 'mode3_kiwami', label: 'Mode 3 · Kiwami Trial', minutes: Number(((arenaTotals['mode3_kiwami'] ?? 0) / 60).toFixed(1)), accentHex: '#f5d076' },
  ];

  const fgTimes = activeEvents
    .filter((e) => e.timingProvenance === 'measured_fg' && e.activeMs > 150 && e.activeMs < 120_000)
    .map((e) => e.activeMs);
  const rtQ = medianAndIqr(fgTimes);

  // Automaticity phase portrait
  const autoMap = new Map<string, { label: string; pass: number; total: number; paceSum: number; paceN: number }>();
  for (const ev of activeEvents) {
    if (ev.tier === 'E0_EXPOSURE') continue;
    const rec = autoMap.get(ev.primaryUri) ?? {
      label: ev.primaryUri.replace(/^(kanji:|fa:|living:route:)/, ''),
      pass: 0,
      total: 0,
      paceSum: 0,
      paceN: 0,
    };
    rec.total += 1;
    if (ev.outcome === 'clean') rec.pass += 1;
    if (ev.timingProvenance === 'measured_fg' && ev.parMs && ev.parMs > 0) {
      rec.paceSum += Math.min(2.5, ev.elapsedMs / ev.parMs);
      rec.paceN += 1;
    }
    autoMap.set(ev.primaryUri, rec);
  }
  const automaticityScatter = Array.from(autoMap.entries())
    .slice(0, 40)
    .map(([uri, r]) => {
      const accuracyPct = Math.round((r.pass / Math.max(1, r.total)) * 100);
      const paceRatio = r.paceN > 0 ? Number((r.paceSum / r.paceN).toFixed(2)) : 1.0;
      const quadrant: 'automaticized' | 'effortful' | 'fragile' | 'impulsive' =
        accuracyPct >= 75 && paceRatio <= 1.05
          ? 'automaticized'
          : accuracyPct >= 75
            ? 'effortful'
            : paceRatio <= 0.85
              ? 'impulsive'
              : 'fragile';
      return { uri, label: r.label, accuracyPct, paceRatio, quadrant };
    });

  // Intra-session fatigue curve (#1-10, #11-25, #26+)
  const fatBuckets = [
    { label: 'Cards #1-10', pass: 0, total: 0, times: [] as number[] },
    { label: 'Cards #11-25', pass: 0, total: 0, times: [] as number[] },
    { label: 'Cards #26+', pass: 0, total: 0, times: [] as number[] },
  ];
  for (const ev of activeEvents) {
    if (ev.tier === 'E0_EXPOSURE') continue;
    const bi = ev.attemptIndexInSession <= 10 ? 0 : ev.attemptIndexInSession <= 25 ? 1 : 2;
    fatBuckets[bi].total += 1;
    if (ev.outcome === 'clean') fatBuckets[bi].pass += 1;
    if (ev.timingProvenance === 'measured_fg') fatBuckets[bi].times.push(ev.activeMs);
  }

  // Circadian 4-hour local windows (suppressing claims where n < 20)
  const circBuckets = [
    { label: '00-04', pass: 0, total: 0 },
    { label: '04-08', pass: 0, total: 0 },
    { label: '08-12', pass: 0, total: 0 },
    { label: '12-16', pass: 0, total: 0 },
    { label: '16-20', pass: 0, total: 0 },
    { label: '20-24', pass: 0, total: 0 },
  ];
  for (const ev of activeEvents) {
    if (ev.tier === 'E0_EXPOSURE') continue;
    const localHour = new Date(ev.ts + ev.tzMin * 60_000).getUTCHours();
    const bi = Math.min(5, Math.floor(localHour / 4));
    circBuckets[bi].total += 1;
    if (ev.outcome === 'clean') circBuckets[bi].pass += 1;
  }

  const ritualHistory = Array.from({ length: 14 }, (_, i) => {
    const d = addStudyDays(studyDay, -(13 - i));
    const h = save.rituals?.dailyHistory?.[d];
    const r = rollups[d];
    return {
      day: d.slice(5),
      sealed: Boolean(h?.sealed || save.rituals?.sealedDays?.includes(d)),
      restSeal: Boolean(save.rituals?.restSealDays?.includes(d)),
      activeMin: Number(((r?.activeSec ?? 0) / 60).toFixed(1)),
      completedCount: h?.completedIds.length ?? 0,
    };
  });

  // Maintenance vs Growth & Post-remediation observed trend
  const maintEvents = activeEvents.filter((e) => e.tier === 'E4_DELAYED_RECALL' || e.attemptNumberOnItem >= 3).length;
  const acqEvents = Math.max(0, activeEvents.length - maintEvents);
  const maintenanceSharePct = activeEvents.length > 0 ? Math.round((maintEvents / activeEvents.length) * 100) : 0;
  const recoveredPass = activeEvents.filter((e) => e.outcome === 'recovered' || (e.arena === 'specialized_rescue' && e.outcome === 'clean')).length;
  const recoveredTotal = activeEvents.filter((e) => e.outcome === 'recovered' || e.arena === 'specialized_rescue').length;

  // =========================================================================
  // STUDIO H · PERSONALIZED DIAGNOSTICS & FORENSIC DOSSIERS (H1-H5)
  // =========================================================================
  const rankedGaps: RankedLearningGap[] = [];
  if (englishCrutchCount > 0) {
    const ch = sampleEnglishCrutch[0];
    rankedGaps.push({
      id: 'gap_reading_blindspot',
      severity: Math.min(96, 55 + englishCrutchCount * 4),
      category: 'kanji_reading',
      title: `${englishCrutchCount} English-Only Kanji Without Hiragana Readings`,
      jpChip: sampleEnglishCrutch.slice(0, 4).join(' '),
      evidenceCitation: `${englishCrutchCount} active kanji have verified English meanings but 0 verified kun/on readings.`,
      sampleSize: englishCrutchCount,
      skillUri: `kanji:${ch}`,
      launchTarget: { kind: 'mode1', stage: KANJI_BY_CHAR[ch]?.stage ?? 1, focusChars: sampleEnglishCrutch.slice(0, 6) },
      launchLabel: 'Drill Hiragana Readings',
    });
  }
  for (const trap of recurringTraps.filter((t) => !t.remediated).slice(0, 2)) {
    rankedGaps.push({
      id: `gap_trap_${trap.tag}`,
      severity: Math.min(92, 50 + trap.misses * 10),
      category: 'grammar_trap',
      title: `Recurring Grammar Pattern Trap: ${trap.tag}`,
      jpChip: '構文',
      evidenceCitation: `${trap.misses} logged misses vs ${trap.recoveries} verified recoveries in Living Japanese.`,
      sampleSize: trap.misses + trap.recoveries,
      skillUri: `grammar:${trap.tag}`,
      launchTarget: { kind: 'living', tab: 'grammar' },
      launchLabel: 'Train in Grammar Studio',
    });
  }
  for (const l of leeches.slice(0, 2)) {
    const ch = l.uri.startsWith('kanji:') ? l.uri.slice(6) : '';
    rankedGaps.push({
      id: `gap_leech_${l.uri}`,
      severity: l.struggleIndex,
      category: 'due_memory',
      title: `High-Friction Memory: ${l.label}`,
      jpChip: ch || l.uri.replace('kanji:', ''),
      evidenceCitation: `${l.lapses} misses · Struggle index ${l.struggleIndex}/100.`,
      sampleSize: l.lapses,
      skillUri: l.uri,
      launchTarget: ch ? { kind: 'specialized', focusChars: [ch] } : l.target,
      launchLabel: ch ? 'Repair in Rescue Mode' : 'Focus Kanji in Forge',
    });
  }
  for (const tw of Array.from(twinMap.values()).filter((t) => !t.resolved).slice(0, 2)) {
    rankedGaps.push({
      id: `gap_twin_${tw.from}_${tw.to}`,
      severity: Math.min(88, 48 + tw.count * 12),
      category: 'visual_twin',
      title: `Visual-Twin Confusion: ${tw.from} ↔ ${tw.to}`,
      jpChip: `${tw.from}↔${tw.to}`,
      evidenceCitation: `Confused ${tw.count} time${tw.count > 1 ? 's' : ''} without 3-streak resolution yet.`,
      sampleSize: tw.count,
      skillUri: `kanji:${tw.from}`,
      launchTarget: { kind: 'fude_dojo', stage: KANJI_BY_CHAR[tw.from]?.stage ?? 1, focusChar: tw.from },
      launchLabel: 'Contrast in Fude Dojo',
    });
  }
  if (readOnlyNoWritingCount >= 3) {
    const ch = sampleNoWriting[0];
    rankedGaps.push({
      id: 'gap_orthography_asymmetry',
      severity: Math.min(78, 40 + readOnlyNoWritingCount * 2),
      category: 'kanji_stroke',
      title: `Orthography Lag: ${readOnlyNoWritingCount} Read Kanji Never Written Blind`,
      jpChip: sampleNoWriting.slice(0, 4).join(' '),
      evidenceCitation: `${readOnlyNoWritingCount} kanji have clean readings but 0 Blind Kanken passes.`,
      sampleSize: readOnlyNoWritingCount,
      skillUri: `kanji:${ch}`,
      launchTarget: { kind: 'fude_dojo', stage: KANJI_BY_CHAR[ch]?.stage ?? 1, focusChar: ch },
      launchLabel: 'Open Fude Dojo',
    });
  }
  rankedGaps.sort((a, b) => b.severity - a.severity);

  // Stage x Facet Asymmetry Heatmap (H2)
  const stageFacetHeatmap = stageMatrix.map((row) => ({
    stage: row.stage,
    shortCode: row.shortCode,
    cells: {
      orthography: row.total > 0 ? Math.round((row.blindWritten / row.total) * 100) : 0,
      reading: row.total > 0 ? Math.round((row.readingCovered / row.total) * 100) : 0,
      vocabulary: row.total > 0 ? Math.round((row.activeSeen / row.total) * 100) : 0,
      grammar: Math.min(100, Math.round((grammarDone / Math.max(1, grammarTotal)) * 100)),
      comprehension: Math.min(100, Math.round((immUnaided / Math.max(1, IMMERSION_SNIPPETS.length)) * 100)),
      transfer: Math.min(100, Math.round((row.kiwamiSealed / Math.max(1, row.total)) * 100)),
      retention: row.total > 0 ? Math.round((row.durable30d / row.total) * 100) : 0,
    },
  }));

  // Prerequisite & Skill Dependency DAG (H3 — first 12 core Can-do routes)
  const skillDependencyDag = allRoutes.slice(0, 12).map((r, idx) => {
    const tr = save.living?.items[`${r.id}/transfer`];
    const bld = save.living?.items[`${r.id}/build`];
    const status: 'solid' | 'in_progress' | 'bottleneck' | 'unseen' = tr?.lastIndependent
      ? 'solid'
      : bld?.outcome === 'failed'
        ? 'bottleneck'
        : bld?.attempts
          ? 'in_progress'
          : 'unseen';
    return {
      id: r.id,
      label: r.title,
      tier: Math.floor(idx / 3) + 1,
      status,
      dependsOn: r.requires ?? [],
    };
  });

  // Cross-Arena Transfer Comparison (H4)
  let consPass = 0, consTot = 0, unPass = 0, unTot = 0;
  for (const ev of activeEvents) {
    if (ev.arena !== 'living_route' && ev.arena !== 'living_immersion') continue;
    const kanjiUris = ev.skillUris.filter((u) => u.startsWith('kanji:'));
    if (kanjiUris.length === 0) continue;
    const anyConsolidated = kanjiUris.some((u) => {
      const a = resolveActiveKanjiStability(save.progress[u.slice(6)]);
      return (a.primaryStabilityDays ?? 0) >= 7;
    });
    if (anyConsolidated) {
      consTot += 1;
      if (ev.outcome === 'clean') consPass += 1;
    } else {
      unTot += 1;
      if (ev.outcome === 'clean') unPass += 1;
    }
  }

  // Searchable Forensic Dossier Index (H5)
  const searchableUris: ObservatoryFullSnapshot['studioH']['searchableUris'] = [
    ...selectableItems.slice(0, 60).map((it) => ({
      uri: it.uri,
      label: it.label,
      sublabel: `S90 ${it.stability90}d · R ${Math.round(it.currentR * 100)}%`,
      kind: (it.uri.startsWith('fa:') ? 'fa' : 'kanji') as 'kanji' | 'fa',
    })),
    ...allRoutes.slice(0, 20).map((r) => ({
      uri: `living:route:${r.id}`,
      label: `${r.title} · ${r.model}`,
      sublabel: r.register,
      kind: 'living' as const,
    })),
  ];

  // Ensure snapshots list includes live current month even before month-boundary rollover
  const currentRadarMap = Object.fromEntries(portfolio.facets.map((f) => [f.facet, f.demonstratedReach])) as Record<PortfolioFacetId, number>;
  const currentReadMap = Object.fromEntries(portfolio.facets.map((f) => [f.facet, f.estimatedReadiness])) as Record<PortfolioFacetId, number>;
  const curMonthKey = studyDay.slice(0, 7);
  const savedSnapshots = (save.ledger?.monthlySnapshots ?? []).filter((s) => s.month !== curMonthKey);
  const liveSnapshot: MonthlyObservatorySnapshotV1 = {
    month: curMonthKey,
    capturedAt: nowMs,
    facetReach: currentRadarMap,
    facetReadiness: currentReadMap,
    stabilityCohorts: cohorts.stability90Cohorts,
    activeDays: Object.values(rollups).filter((r) => r.day.startsWith(curMonthKey) && r.promptsTotal > 0).length,
    totalActiveSec: Object.values(rollups).filter((r) => r.day.startsWith(curMonthKey)).reduce((s, r) => s + r.activeSec, 0),
    verifiedKanji: portfolio.activeVerifiedKanji,
    consolidatedWords: faConsol,
    transferRoutes: allRoutes.filter((r) => (save.living?.items[`${r.id}/transfer`]?.lastIndependent ?? 0) > 0).length,
  };

  return {
    computedAt: nowMs,
    studyDay,
    activeEventCount: activeEvents.length,
    legacyEventCount,
    portfolio,
    rituals,
    validation,
    delayedSurvival,
    cohorts,
    dualForecast30d,
    measurabilityFlags: HONEST_MEASURABILITY_FLAGS,
    studioA: {
      snapshots: [...savedSnapshots, liveSnapshot],
      horizonCurves: {
        '7D': buildHorizon(7),
        '30D': buildHorizon(30),
        '90D': buildHorizon(90),
        '1Y': buildHorizon(365),
        ALL: buildHorizon('ALL'),
      },
      curriculumDepth: [
        { discipline: 'Jōyō & Frontier Kanji', jpLabel: '漢字', total: ALL_KANJI.length, unseen: ALL_KANJI.length - (kExposed + kRecog + kProd + kConsol), exposed: kExposed, recognized: kRecog, produced: kProd, consolidated: kConsol },
        { discipline: 'Living Japanese Routes', jpLabel: '会話', total: allRoutes.length, unseen: allRoutes.length - (lrExposed + lrRecog + lrProd + lrConsol), exposed: lrExposed, recognized: lrRecog, produced: lrProd, consolidated: lrConsol },
        { discipline: 'Grammar & Sentence Lab', jpLabel: '構文', total: grammarTotal, unseen: Math.max(0, grammarTotal - grammarDone), exposed: 0, recognized: 0, produced: grammarDone, consolidated: Math.floor(grammarDone * 0.6) },
        { discipline: 'i+1 Immersion Feed', jpLabel: '読解', total: IMMERSION_SNIPPETS.length, unseen: IMMERSION_SNIPPETS.length - (imExposed + imRecog + imConsol), exposed: imExposed, recognized: imRecog, produced: 0, consolidated: imConsol },
        { discipline: 'Field Archive Specimens', jpLabel: '採集', total: Math.max(1, faLive.length), unseen: 0, exposed: faExp, recognized: faRecog, produced: faProd, consolidated: faConsol },
      ],
      velocity: {
        recent14dConsolidationsPerHr: recRate,
        prior14dConsolidationsPerHr: prevRate,
        deltaPct: velDelta,
        plateauFlag,
        recentSamples: recent.length,
        delayedSamples: nowRate.delayed,
        hasRate,
        hasComparison,
        plateauNote: plateauFlag
          ? 'High active effort with low delayed consolidation over the past 14 days. Shift to spacing recovery before adding new load.'
          : !recent.length ? 'No active interactions in the past 14 days. There is no consolidation trend to assess.'
          : !nowRate.delayed ? 'No delayed recall or transfer evidence yet. Return after a spacing interval.'
          : nowRate.seconds <= 60 ? 'More than a minute of engaged practice is needed to estimate an hourly rate.'
          : `${nowRate.successes} clean delayed recalls or transfers across ${recent.length} active prompts.`,
      },
      rollingConsistency28d,
      milestones,
    },
    studioB: {
      recallProbHistogram: probBuckets.map((b) => ({ bucket: b.label, count: b.count })),
      selectableItems: selectableItems.slice(0, 30),
      cohortMigration: { promotedCount, stableCount, lapsedCount, newlyTrackedCount },
      postLapseSurvival: lapseBuckets.map((b) => ({
        lapseBucket: b.label,
        wilson: computeWilsonInterval90(b.pass, b.total),
      })),
      leeches: leeches.slice(0, 8),
      kintsugiGenealogies: kintsugiGenealogies.slice(0, 8),
      spacingEfficiency: spBins.map((b) => ({
        rBin: b.label,
        count: b.count,
        meanStabilityGain: b.count > 0 ? Number((b.sum / b.count).toFixed(2)) : 0,
      })),
    },
    studioC: {
      lexicalFunnel: {
        encountered: vocabEncountered,
        recalled: vocabRecalled,
        activelyUsed: vocabActive,
        consolidated: vocabConsolidated,
      },
      byDomainAndRegister,
      activeVsReceptiveGaps,
      coverageEstimator: {
        kanjiPrintCoveragePct,
        immersionCatalogKnownKanjiPct,
        knownKanjiCount,
        externalCorpusFlag: HONEST_MEASURABILITY_FLAGS[0].honestStatus,
      },
      compoundNetwork: { nodes: netNodes, edges: netEdges },
      confusedWords: Array.from(confusedWordMap.entries())
        .map(([pair, v]) => ({ pair, kind: v.kind, count: v.count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10),
      fieldArchiveBySource: Array.from(faSourceMap.entries()).map(([source, v]) => ({
        source,
        ...v,
      })),
      senseCurriculum,
    },
    studioD: {
      stageMatrix,
      asymmetry: {
        englishCrutchCount,
        readOnlyNoWritingCount,
        isolatedNoContextCount,
        balancedCount,
        sampleEnglishCrutch,
        sampleNoWriting,
      },
      onyomiVsKunyomi: { kunProved, kunTotal, onProved, onTotal },
      strokeErrors: {
        totalSessions: strokeSessions,
        backwards,
        wrongOrder,
        wrongShape,
        blindPasses,
        cleanRatePct: strokeSessions > 0 ? Math.round((cleanStrokeRuns / strokeSessions) * 100) : 0,
      },
      visualTwinPairs: Array.from(twinMap.values()).sort((a, b) => b.count - a.count).slice(0, 12),
      writingVsContextTrend,
      topKanjiDossiers,
    },
    studioE: {
      particleMatrix,
      recurringTraps,
      conjugationMatrix: Array.from(conjAcc.values()),
      assistedVsIndependent,
      complexity: {
        meanTokenCount: tokenCountN > 0 ? Number((tokenSum / tokenCountN).toFixed(1)) : 0,
        multiClauseCount,
        openFreeformCount,
        freeformUnlocked: openFreeformCount >= 20,
      },
      registerCoverage: Array.from(regCounts.entries()).map(([register, v]) => ({ register, ...v })),
      familiarVsUnseen: {
        familiarPassRate: computeWilsonInterval90(famPass, famTotal),
        unseenTransferRate: computeWilsonInterval90(unsPass, unsTotal),
      },
    },
    studioF: {
      byChannel,
      paceVsAccuracy: paceVsAccuracy.slice(-30),
      unmeasuredPaceReadsCount,
      iPlusOneCurve: iPlusBuckets.map((b) => ({
        unknownBand: b.band,
        accuracyPct: b.total > 0 ? Math.round((b.pass / b.total) * 100) : null,
        count: b.total,
        lookupsPer100: b.lookupSamples > 0 ? Number((b.lookupsSum / b.lookupSamples).toFixed(1)) : null,
        lookupSampleCount: b.lookupSamples,
      })),
      unmeasuredDensityCount,
      totalMeasuredLookups,
      lookupSampleCount,
      unaidedVsAssisted: { unaided: immUnaided, assisted: immAssisted, totalRead: immUnaided + immAssisted },
      f5Subskills: {
        unlocked: subskillAcc.size > 0,
        subskills: Array.from(subskillAcc.entries()).map(([name, v]) => ({
          name,
          wilson: computeWilsonInterval90(v.pass, v.total),
        })),
        note: HONEST_MEASURABILITY_FLAGS[2].honestStatus,
      },
      f6Endurance: {
        unlocked: longPassagesCount > 0,
        longPassagesCount,
        note: HONEST_MEASURABILITY_FLAGS[3].honestStatus,
      },
      academySummary: (() => {
        const immQ = Object.values(save.living?.immersionQuestions ?? {});
        const immT = Object.values(save.living?.immersionTransfers ?? {});
        const conj = save.living?.grammar?.conjugation;
        const hibikiConfirmed = activeEvents.filter(
          (ev) =>
            ev.listeningDiagnostics?.heardAudio === true &&
            ev.listeningDiagnostics?.transcriptRevealedBeforeAnswer === false &&
            ev.outcome === 'clean'
        ).length;
        return {
          jpFirstQuestionsAttempted: immQ.length,
          jpFirstQuestionsClean: immQ.filter((q) => q.cleanPasses >= 1).length,
          jpOnlyClean: immQ.filter((q) => q.jpOnly && q.cleanPasses >= 1).length,
          hibikiConfirmedListeningClean: hibikiConfirmed,
          transfersAttempted: immT.length,
          transfersClean: immT.filter((t) => t.cleanPasses >= 1).length,
          conjugationFormsClean: conj?.formCleanPasses ?? 0,
          conjugationSentencesSolved: conj?.sentenceSolvedIds.length ?? 0,
          conjugationSurgerySolved: conj?.surgerySolvedIds.length ?? 0,
          conjugationModulesCompleted: conj?.completedModules.length ?? 0,
        };
      })(),
    },
    studioG: {
      activeTimeByDiscipline,
      responseTimeQuartiles: {
        sampleSize: fgTimes.length,
        p25Ms: rtQ.p25,
        medianMs: rtQ.p50,
        p75Ms: rtQ.p75,
      },
      automaticityScatter,
      intraSessionFatigue: fatBuckets.map((b) => ({
        positionBand: b.label,
        wilson: computeWilsonInterval90(b.pass, b.total),
        medianMs: medianAndIqr(b.times).p50,
      })),
      ritualHistory,
      circadianProfile: circBuckets.map((b) => ({
        windowLabel: b.label,
        wilson: computeWilsonInterval90(b.pass, b.total),
        suppressed: b.total < 20,
      })),
      burdenAndRemediation: {
        maintenanceSharePct,
        acquisitionSharePct: activeEvents.length ? 100 - maintenanceSharePct : 0,
        remediatedItemsCount: kintsugiGenealogies.length,
        postRemediationPassRate: computeWilsonInterval90(recoveredPass, recoveredTotal),
        honestCaveat: 'Observed post-practice change only. Natural spacing and item familiarity confound strict causal claims.',
      },
    },
    studioH: {
      rankedGaps,
      stageFacetHeatmap,
      skillDependencyDag,
      crossArenaTransfer: {
        consolidatedFirstEncounter: computeWilsonInterval90(consPass, consTot),
        unseenKanjiFirstEncounter: computeWilsonInterval90(unPass, unTot),
      },
      searchableUris,
    },
  };
}

// =============================================================================
// AURA 3.0 PORTFOLIO & CHRONOLOGICAL EVOLUTION TIMELINE (ZERO FABRICATED HISTORY)
// =============================================================================

export interface Aura3TimelineEntry {
  id: string;
  char: string;
  meaning: string;
  auraId: EssenceId;
  tier: EvolutionTier;
  timestamp: number;
  dateLabel: string;
  isHistoricalPreserved: boolean;
}

export interface Aura3MatrixHolder {
  char: string;
  meaning: string;
  earnedTier: EvolutionTier;
  readinessState: 'unearned' | 'sharp' | 'fading' | 'rusty';
  readinessPct: number;
  isHistoricalPreserved: boolean;
}

export interface Aura3PortfolioMatrixRow {
  auraId: EssenceId;
  rank: 1 | 2 | 3 | 4 | 5;
  name: string;
  jpName: string;
  primaryHex: string;
  secondaryHex: string;
  earnedCount: number;
  highestTier: EvolutionTier;
  sharpCount: number;
  fadingCount: number;
  rustyCount: number;
  preservedCount: number;
  topHolders: Aura3MatrixHolder[];
}

export interface ObservatoryAura3Portfolio {
  totalCatalogKanji: number;
  totalEvolvedKanji: number;
  totalEarnedBadges: number;
  uniqueAurasUnlocked: number;
  totalPrestige: number;
  rustyKanjiCount: number;
  preservedKanjiCount: number;
  hibikiEarnedCount: number;
  eclipseEarnedCount: number;
  matrix: Aura3PortfolioMatrixRow[];
  timeline: Aura3TimelineEntry[];
  strengths: Aura3PortfolioMatrixRow[];
  gaps: Aura3PortfolioMatrixRow[];
  hasTimestampedHistory: boolean;
}

export function buildObservatoryAura3Portfolio(
  save: PlayerSaveData
): ObservatoryAura3Portfolio {
  const rowsById = {} as Record<EssenceId, Aura3PortfolioMatrixRow>;
  for (const group of PRESTIGE_RANK_GROUPS) {
    for (const id of group.auraIds) {
      const def = CONDENSED_ESSENCES[id];
      rowsById[id] = {
        auraId: id,
        rank: group.rank,
        name: def.name,
        jpName: def.jpName,
        primaryHex: def.primaryHex,
        secondaryHex: def.secondaryHex,
        earnedCount: 0,
        highestTier: 0,
        sharpCount: 0,
        fadingCount: 0,
        rustyCount: 0,
        preservedCount: 0,
        topHolders: [],
      };
    }
  }

  let totalEvolvedKanji = 0;
  let totalEarnedBadges = 0;
  let totalPrestige = 0;
  let rustyKanjiCount = 0;
  let preservedKanjiCount = 0;
  const timeline: Aura3TimelineEntry[] = [];
  const seenTimelineKeys = new Set<string>();

  for (const [char, prog] of Object.entries(save.progress)) {
    if (!prog) continue;
    const eval3 = evaluateLiveKanjiAura3(char, prog);
    if (eval3.activeAuraCount <= 0) continue;

    totalEvolvedKanji += 1;
    totalPrestige += eval3.prestigeScore;
    if (eval3.rustyAuraIds.length > 0) rustyKanjiCount += 1;

    const entry = KANJI_BY_CHAR[char];
    const meaning = entry?.meaning ?? '';
    let hasPreserved = false;

    for (const id of CONDENSED_ESSENCE_ORDER) {
      const d = eval3.details[id];
      if (d.earnedTier <= 0) continue;
      const row = rowsById[id];
      totalEarnedBadges += 1;
      row.earnedCount += 1;
      if (d.earnedTier > row.highestTier) row.highestTier = d.earnedTier;
      if (d.readinessState === 'sharp') row.sharpCount += 1;
      else if (d.readinessState === 'fading') row.fadingCount += 1;
      else if (d.readinessState === 'rusty') row.rustyCount += 1;
      if (d.isHistoricalPreserved) {
        row.preservedCount += 1;
        hasPreserved = true;
      }
      row.topHolders.push({
        char,
        meaning,
        earnedTier: d.earnedTier,
        readinessState: d.readinessState,
        readinessPct: d.readinessPct,
        isHistoricalPreserved: d.isHistoricalPreserved,
      });

      const hist = prog.aura3?.tierHistory?.[id];
      let addedFromHist = false;
      if (hist) {
        for (const [tierStr, ts] of Object.entries(hist)) {
          const tier = Number(tierStr) as EvolutionTier;
          if (tier >= 1 && tier <= 5 && typeof ts === 'number' && ts > 0) {
            const key = `${char}:${id}:${tier}`;
            if (!seenTimelineKeys.has(key)) {
              seenTimelineKeys.add(key);
              addedFromHist = true;
              timeline.push({
                id: key,
                char,
                meaning,
                auraId: id,
                tier,
                timestamp: ts,
                dateLabel: new Date(ts).toISOString().slice(0, 10),
                isHistoricalPreserved: d.isHistoricalPreserved,
              });
            }
          }
        }
      }

      if (!addedFromHist) {
        const peakTs = prog.aura3?.peakEarnedAt?.[id] ?? 0;
        if (peakTs > 0) {
          const key = `${char}:${id}:${d.earnedTier}`;
          if (!seenTimelineKeys.has(key)) {
            seenTimelineKeys.add(key);
            timeline.push({
              id: key,
              char,
              meaning,
              auraId: id,
              tier: d.earnedTier,
              timestamp: peakTs,
              dateLabel: new Date(peakTs).toISOString().slice(0, 10),
              isHistoricalPreserved: d.isHistoricalPreserved,
            });
          }
        }
      }
    }

    if (hasPreserved) preservedKanjiCount += 1;
  }

  const matrix = CONDENSED_ESSENCE_ORDER.map((id) => {
    const row = rowsById[id];
    row.topHolders.sort((a, b) => b.earnedTier - a.earnedTier || b.readinessPct - a.readinessPct);
    row.topHolders = row.topHolders.slice(0, 12);
    return row;
  });

  timeline.sort((a, b) => b.timestamp - a.timestamp || b.tier - a.tier);

  const uniqueAurasUnlocked = matrix.filter((r) => r.earnedCount > 0).length;
  const strengths = [...matrix]
    .filter((r) => r.earnedCount > 0)
    .sort((a, b) => b.earnedCount - a.earnedCount || b.highestTier - a.highestTier)
    .slice(0, 3);
  const gaps = [...matrix]
    .filter((r) => r.earnedCount === 0 || r.rustyCount > 0)
    .sort((a, b) => a.earnedCount - b.earnedCount || b.rustyCount - a.rustyCount)
    .slice(0, 4);

  return {
    totalCatalogKanji: ALL_KANJI.length,
    totalEvolvedKanji,
    totalEarnedBadges,
    uniqueAurasUnlocked,
    totalPrestige,
    rustyKanjiCount,
    preservedKanjiCount,
    hibikiEarnedCount: rowsById.hibiki.earnedCount,
    eclipseEarnedCount: rowsById.eclipse.earnedCount,
    matrix,
    timeline: timeline.slice(0, 60),
    strengths,
    gaps,
    hasTimestampedHistory: timeline.length > 0,
  };
}
