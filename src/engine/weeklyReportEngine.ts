/**
 * KUROGANE: AI.RI-Hosted Cinematic Weekly Learning Report Engine (Betterment 2.0 #13)
 *
 * Aggregates the learner's real last 7 study days directly from existing Kurogane foundations:
 *   - Canonical Learning Ledger (`LedgerEventV2[]` + `DailyLedgerRollupV2`)
 *   - `buildObservatoryFullSnapshot` & `buildAiriPeriodBriefing('weekly', ...)`
 *   - `evaluateDailyRituals` (Daily/Weekly EXP & active days)
 *   - Live Aura 3.0 (`evaluateLiveKanjiAura3`) & Aura 2 tiers (`evaluateLiveKanjiAura2`)
 *   - Per-kanji `progress`, `FieldArchive`, and `Living Japanese` records
 *
 * Scientific & Epistemic Guarantees:
 *   - Reviews EVERY kanji and EVERY word practiced in the last 7 study days.
 *   - Strictly distinguishes verified independent recall from assisted retries or exposure.
 *   - Never requires completing Weekly Synthesis or Weekly EXP to open.
 *   - Pure TypeScript: zero CSS/DOM imports, zero em-dashes.
 */

import { KANJI_BY_CHAR } from '../data/kanjiCatalog';
import { getLexiconForKanji, LEXICON_BY_ID } from '../data/lexiconIndex';
import { LIVING_SENSE_BY_ID } from '../data/livingSenseLexicon';
import type { KanjiEntry, KanjiProgress, PlayerSaveData } from '../types/kanji';
import type {
  ActiveLaunchTarget,
  AiriAnalystBriefing,
  LedgerEventV2,
} from '../types/lifelongProfile';
import { evaluateLiveKanjiAura2, evaluateLiveKanjiAura3 } from './aura2Engine';
import { getMaxTier, type EssenceId, type EvolutionTier } from './auraEssencePrototype';
import { buildAiriPeriodBriefing } from './airiAnalystEngine';
import {
  addStudyDays,
  clampRolloverHour,
  computeStudyDayKey,
  DEFAULT_ROLLOVER_HOUR,
  getLocalTzOffsetMin,
} from './hlcClock';
import {
  computeLedgerEventDailyExpSubunits,
  isDeprecatedLegacyArena,
} from './learningLedger';
import { buildObservatoryFullSnapshot } from './observatoryAnalytics';
import {
  computeRollupDailyExp,
  evaluateDailyRituals,
  WORKLOAD_TARGETS,
} from './ritualEngine';
import { parseSkillUri } from './skillUriRegistry';

const DAY_MS = 86_400_000;

export type WeeklyItemReliabilityStatus =
  | 'breakthrough'
  | 'reliable'
  | 'developing'
  | 'needs_focus'
  | 'exposure_only';

export interface WeeklyDayPulsePoint {
  day: string;
  shortLabel: string;
  promptsTotal: number;
  cleanCount: number;
  assistedCount: number;
  failedCount: number;
  accuracyPct: number;
  activeMinutes: number;
  dailyExp: number;
  dailyExpPct: number;
  goalComplete: boolean;
}

export interface WeeklyKanjiReviewItem {
  char: string;
  kanji: KanjiEntry;
  meaning: string;
  primaryReading: string;
  status: WeeklyItemReliabilityStatus;
  statusLabel: string;
  cleanCount: number;
  assistedCount: number;
  failedCount: number;
  exposureCount: number;
  totalAttempts: number;
  accuracyPct: number;
  delayedRecallPassed: boolean;
  studiosTouched: string[];
  auraTiers: Record<EssenceId, EvolutionTier>;
  activeAuraCount: number;
  highestAuraTier: EvolutionTier;
  struggledDetails: string[];
  improvedDetails: string[];
  airiComment: string;
  recommendedLaunch: ActiveLaunchTarget;
}

export interface WeeklyWordReviewItem {
  id: string;
  surface: string;
  reading: string;
  meaning: string;
  senseLabel?: string;
  status: WeeklyItemReliabilityStatus;
  statusLabel: string;
  cleanCount: number;
  assistedCount: number;
  failedCount: number;
  exposureCount: number;
  totalAttempts: number;
  accuracyPct: number;
  sources: string[];
  airiComment: string;
}

export interface WeeklyTrendComparison {
  earlyCleanPct: number | null;
  lateCleanPct: number | null;
  withinWeekDeltaPct: number | null;
  priorWeekCleanPct: number | null;
  weekOverWeekDeltaPct: number | null;
  sufficientWithinWeek: boolean;
  sufficientPriorWeek: boolean;
  summaryNote: string;
}

export interface WeeklyInsightItem {
  id: string;
  title: string;
  detail: string;
  metricBadge: string;
  tone: 'emerald' | 'sky' | 'amber' | 'rose';
}

export interface WeeklyFocusRecommendation {
  id: string;
  title: string;
  reason: string;
  actionLabel: string;
  accentHex: string;
  launchTarget: ActiveLaunchTarget;
}

export interface AiriWeeklyLearningReport {
  generatedAtMs: number;
  startDay: string;
  endDay: string;
  weekRangeLabel: string;
  hasAnyActivity: boolean;
  airiMood: AiriAnalystBriefing['mood'];
  airiJpOpening: string;
  airiEnSummary: string;
  airiHonestyNote: string;
  headlineStats: {
    activeDays: number;
    engagedMinutes: number;
    totalVerifiedAttempts: number;
    cleanRecalls: number;
    assistedOrRecovered: number;
    misses: number;
    cleanAccuracyPct: number;
    weeklyExp: number;
    weeklyExpTarget: number;
    weeklyPct: number;
    dailyGoalsCompleted: number;
    dailyGoalsTarget: number;
    kanjiPracticedCount: number;
    wordsPracticedCount: number;
    delayedRecallsPassed: number;
    delayedRecallsTotal: number;
    unresolvableEvidenceCount: number;
  };
  trendComparison: WeeklyTrendComparison;
  dailySeries: WeeklyDayPulsePoint[];
  kanjiReviews: WeeklyKanjiReviewItem[];
  wordReviews: WeeklyWordReviewItem[];
  strengths: WeeklyInsightItem[];
  struggles: WeeklyInsightItem[];
  nextSteps: WeeklyFocusRecommendation[];
  baseBriefing: AiriAnalystBriefing;
}

function arenaHumanLabel(arena: LedgerEventV2['arena']): string {
  switch (arena) {
    case 'mode1_forge':
      return 'Mode 1';
    case 'mode1_golden_recall':
      return 'Typing 2.0';
    case 'mode4_fude':
      return 'Fude';
    case 'specialized_rescue':
      return 'Rescue 2.0';
    case 'mode3_kiwami':
      return 'Kiwami';
    case 'field_archive':
      return 'Archive';
    case 'living_immersion':
      return 'Immersion';
    case 'living_grammar':
      return 'Grammar Lab';
    case 'living_vocab':
      return 'Vocabulary';
    case 'living_route':
      return 'Living Route';
    default:
      return 'Study';
  }
}

function formatDayShortLabel(studyDay: string): string {
  const [y, m, d] = studyDay.split('-').map(Number);
  const dt = new Date(Date.UTC(y || 2027, (m || 1) - 1, d || 1));
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dt.getUTCDay()] ?? studyDay.slice(5);
}

function parseKanjiFromUri(uri: string): string | null {
  if (!uri) return null;
  if (uri.startsWith('kanji:')) {
    const ch = uri.slice('kanji:'.length).split(':')[0];
    return ch && Boolean(KANJI_BY_CHAR[ch]) ? ch : null;
  }
  return null;
}

interface ResolvedWordIdentity {
  id: string;
  surface: string;
  reading: string;
  meaning: string;
  senseLabel?: string;
}

const JP_CHAR_RE = /[\u3040-\u30ff\u4e00-\u9faf]/;

function resolveWordIdentityFromUri(
  rawUri: string,
  save: PlayerSaveData
): { resolved?: ResolvedWordIdentity; unresolved?: boolean } {
  if (!rawUri) return {};
  const parsed = parseSkillUri(rawUri);

  // 1. Canonical Living Japanese sense URI: word:sense:<senseId>
  if (parsed.kind === 'word' && parsed.segments[0] === 'sense') {
    const senseId = parsed.segments.slice(1).join(':').trim();
    const entry = senseId ? LIVING_SENSE_BY_ID[senseId] : undefined;
    if (entry) {
      return {
        resolved: {
          id: `word:sense:${entry.senseId}`,
          surface: entry.lemma,
          reading: entry.reading,
          meaning: entry.coreMeaning,
          senseLabel: entry.senseLabel,
        },
      };
    }
    return { unresolved: true };
  }

  // 2. Canonical Field Archive URI: fa:<entryId>
  if (parsed.kind === 'fa') {
    const entryId = parsed.segments.join(':').trim();
    const fa = (save.fieldArchive?.entries ?? []).find((e) => e.id === entryId);
    if (fa) {
      return {
        resolved: {
          id: `fa:${fa.id}`,
          surface: fa.surface,
          reading: fa.reading,
          meaning: fa.meaning,
        },
      };
    }
    return { unresolved: true };
  }

  // 3. Canonical word URI (or legacy lexeme:/archive:/vocab:)
  if (
    parsed.kind === 'word' ||
    rawUri.startsWith('lexeme:') ||
    rawUri.startsWith('archive:') ||
    rawUri.startsWith('vocab:')
  ) {
    const token = (
      parsed.kind === 'word'
        ? parsed.segments.join(':')
        : rawUri.slice(rawUri.indexOf(':') + 1)
    ).trim();
    if (!token) return { unresolved: true };

    // Try Lexicon ID lookup first
    const byLexId = LEXICON_BY_ID.get(token);
    if (byLexId) {
      return {
        resolved: {
          id: `word:${byLexId.word}`,
          surface: byLexId.word,
          reading: byLexId.reading,
          meaning: byLexId.meaning,
        },
      };
    }

    // Try Field Archive entry by ID or exact surface
    const faById = (save.fieldArchive?.entries ?? []).find(
      (e) => e.id === token || e.surface === token
    );
    if (faById) {
      return {
        resolved: {
          id: `word:${faById.surface}`,
          surface: faById.surface,
          reading: faById.reading,
          meaning: faById.meaning,
        },
      };
    }

    // Accept real Japanese surface strings (strip optional trailing `:reading` segment cleanly)
    const [surfaceCandidate, readingHint] = token.split(':');
    if (surfaceCandidate && JP_CHAR_RE.test(surfaceCandidate)) {
      const details = lookupWordDetails(surfaceCandidate, save);
      return {
        resolved: {
          id: `word:${surfaceCandidate}`,
          surface: surfaceCandidate,
          reading: readingHint || details.reading,
          meaning: details.meaning,
        },
      };
    }

    // Never expose internal ASCII IDs or "sense" tokens as Japanese learner vocabulary!
    return { unresolved: true };
  }

  return {};
}

function statusBadgeLabel(status: WeeklyItemReliabilityStatus): string {
  switch (status) {
    case 'breakthrough':
      return 'Breakthrough';
    case 'reliable':
      return 'Reliable';
    case 'developing':
      return 'Building';
    case 'needs_focus':
      return 'Needs Focus';
    case 'exposure_only':
      return 'Practiced · Unverified';
  }
}

function lookupWordDetails(
  surface: string,
  save: PlayerSaveData
): { reading: string; meaning: string } {
  // 1. Check Field Archive entries first
  const fa = (save.fieldArchive?.entries ?? []).find((e) => e.surface === surface);
  if (fa) return { reading: fa.reading, meaning: fa.meaning };

  // 2. Check kanji examples & 13k lexicon via kanji characters present in `surface`
  for (const ch of Array.from(surface)) {
    const k = KANJI_BY_CHAR[ch];
    if (!k) continue;
    const ex = k.examples.find((e) => e.word === surface);
    if (ex) return { reading: ex.reading, meaning: ex.english };
    const lex = getLexiconForKanji(ch).find((w) => w.word === surface);
    if (lex) return { reading: lex.reading, meaning: lex.meaning };
  }

  return { reading: '', meaning: 'Practiced Japanese word' };
}

/**
 * Builds AI.RI's complete retrospective 7-day learning report, reviewing EVERY kanji and
 * EVERY word practiced during the week with strictly evidence-grounded commentary.
 */
export function buildAiriWeeklyLearningReport(
  save: PlayerSaveData,
  allEvents: readonly LedgerEventV2[] = [],
  nowMs: number = Date.now()
): AiriWeeklyLearningReport {
  const rolloverHour = clampRolloverHour(save.profileMeta?.rolloverHour ?? DEFAULT_ROLLOVER_HOUR);
  const tzMin = getLocalTzOffsetMin(nowMs);
  const endDay = computeStudyDayKey(nowMs, tzMin, rolloverHour);
  const startDay = addStudyDays(endDay, -6);
  const windowDays = Array.from({ length: 7 }, (_, i) => addStudyDays(startDay, i));
  const windowDaySet = new Set(windowDays);
  const windowStartMs = nowMs - 7 * DAY_MS;

  const snapshot = buildObservatoryFullSnapshot(save, allEvents, nowMs);
  const baseBriefing = buildAiriPeriodBriefing('weekly', save, snapshot, nowMs);
  const rituals = evaluateDailyRituals(save, allEvents, nowMs);
  const dailyExpTarget = rituals.dailyExpTarget;

  // Deduplicate canonical active events ONCE by eventUid & dedupNonce so replays never double-count!
  const uniqueActiveEvents: LedgerEventV2[] = [];
  const seenUids = new Set<string>();
  const seenNonces = new Set<string>();
  for (const ev of allEvents) {
    if (isDeprecatedLegacyArena(ev.arena)) continue;
    if (seenUids.has(ev.eventUid)) continue;
    if (ev.dedupNonce && seenNonces.has(ev.dedupNonce)) continue;
    seenUids.add(ev.eventUid);
    if (ev.dedupNonce) seenNonces.add(ev.dedupNonce);
    uniqueActiveEvents.push(ev);
  }

  const priorDays = new Set(Array.from({ length: 7 }, (_, i) => addStudyDays(startDay, -(7 - i))));
  const weekEvents = uniqueActiveEvents.filter((ev) => windowDaySet.has(ev.studyDay));
  const priorWeekEvents = uniqueActiveEvents.filter((ev) => priorDays.has(ev.studyDay));

  // 1. Build 7-day daily pulse series (reusing lossless subunits & Section 03 goal-completion rules)
  const eventsByDay = new Map<string, LedgerEventV2[]>();
  for (const ev of weekEvents) {
    const arr = eventsByDay.get(ev.studyDay);
    if (arr) arr.push(ev);
    else eventsByDay.set(ev.studyDay, [ev]);
  }

  const rollups = save.ledger?.rollups ?? {};
  const dailyHistory = save.rituals?.dailyHistory ?? {};
  const defaultWorkloadTarget = WORKLOAD_TARGETS[rituals.workloadTier].dailyExpTarget;

  let activeDays = 0;
  let totalActiveSec = 0;
  let totalPrompts = 0;
  let totalClean = 0;
  let totalAssisted = 0;
  let totalFailed = 0;
  let delayedRecallsPassed = 0;
  let delayedRecallsTotal = 0;

  const dailySeries: WeeklyDayPulsePoint[] = windowDays.map((day) => {
    const dayEvs = eventsByDay.get(day) ?? [];
    const r = rollups[day];
    const dHist = dailyHistory[day];
    const dTarget =
      dHist?.dailyGoalCompleted && dHist.dailyExpTarget ? dHist.dailyExpTarget : defaultWorkloadTarget;
    let promptsTotal = 0;
    let cleanCount = 0;
    let assistedCount = 0;
    let failedCount = 0;
    let activeSec = r?.activeSec ?? 0;
    let dailyExpSubunits = 0;
    let hasExactExp = false;

    if (dayEvs.length > 0) {
      hasExactExp = true;
      for (const ev of dayEvs) {
        if (ev.tier === 'E0_EXPOSURE') continue;
        promptsTotal += 1;
        if (ev.outcome === 'clean') cleanCount += 1;
        else if (ev.outcome === 'assisted' || ev.outcome === 'recovered') assistedCount += 1;
        else if (ev.outcome === 'failed') failedCount += 1;
        dailyExpSubunits += computeLedgerEventDailyExpSubunits(ev);
        if (ev.facets.some((f) => (f.elapsedDaysSinceAnyExposure ?? 0) >= 0.75)) {
          delayedRecallsTotal += 1;
          if (ev.outcome === 'clean') delayedRecallsPassed += 1;
        }
      }
      if (r?.dailyExpVersion === 1 && typeof r.dailyExpSubunits === 'number') {
        dailyExpSubunits = Math.max(dailyExpSubunits, r.dailyExpSubunits);
      }
      if (activeSec === 0) {
        activeSec = Math.round(dayEvs.reduce((s, e) => s + (e.activeMs || 0), 0) / 1000);
      }
    } else if (r) {
      promptsTotal = r.promptsTotal;
      cleanCount = r.outcomes[0];
      assistedCount = r.outcomes[1] + r.outcomes[3];
      failedCount = r.outcomes[2];
      if (r.dailyExpVersion === 1 && typeof r.dailyExpSubunits === 'number') {
        hasExactExp = true;
        dailyExpSubunits = r.dailyExpSubunits;
      } else {
        dailyExpSubunits = computeRollupDailyExp(r) * 100;
      }
      delayedRecallsPassed += r.delayedRecalls[0] + r.delayedRecalls[1] + r.delayedRecalls[2] + r.delayedRecalls[3];
      delayedRecallsTotal += r.delayedAttempts[0] + r.delayedAttempts[1] + r.delayedAttempts[2] + r.delayedAttempts[3];
    }

    if (dHist?.dailyGoalCompleted && typeof dHist.dailyExpSubunits === 'number') {
      dailyExpSubunits = Math.max(dailyExpSubunits, dHist.dailyExpSubunits);
      hasExactExp = true;
    }

    const dailyExp = Math.round(dailyExpSubunits / 100);
    if (promptsTotal > 0 || activeSec > 0) activeDays += 1;
    totalActiveSec += activeSec;
    totalPrompts += promptsTotal;
    totalClean += cleanCount;
    totalAssisted += assistedCount;
    totalFailed += failedCount;

    const denom = cleanCount + assistedCount + failedCount;
    const accuracyPct = denom > 0 ? Math.round((cleanCount / denom) * 100) : 0;
    const goalComplete =
      Boolean(dHist?.dailyGoalCompleted) ||
      (hasExactExp && dailyExpSubunits >= dTarget * 100);
    const dailyExpPct = goalComplete
      ? 100
      : Math.min(99, Math.floor((dailyExpSubunits / Math.max(1, dTarget * 100)) * 100));

    return {
      day,
      shortLabel: formatDayShortLabel(day),
      promptsTotal,
      cleanCount,
      assistedCount,
      failedCount,
      accuracyPct,
      activeMinutes: activeSec > 0 ? Math.max(1, Math.round(activeSec / 60)) : 0,
      dailyExp,
      dailyExpPct,
      goalComplete,
    };
  });

  // Measured within-week (early days 0-2 vs late days 3-6) and prior-week comparison
  const sumDays = (pts: WeeklyDayPulsePoint[]) => {
    const clean = pts.reduce((s, p) => s + p.cleanCount, 0);
    const total = pts.reduce((s, p) => s + p.cleanCount + p.assistedCount + p.failedCount, 0);
    return { clean, total, pct: total > 0 ? Math.round((clean / total) * 100) : null };
  };
  const earlyStats = sumDays(dailySeries.slice(0, 3));
  const lateStats = sumDays(dailySeries.slice(3, 7));
  const sufficientWithinWeek = earlyStats.total >= 4 && lateStats.total >= 4;
  const withinWeekDeltaPct =
    sufficientWithinWeek && earlyStats.pct !== null && lateStats.pct !== null
      ? lateStats.pct - earlyStats.pct
      : null;

  let priorClean = 0;
  let priorTotal = 0;
  for (const ev of priorWeekEvents) {
    if (ev.tier === 'E0_EXPOSURE') continue;
    priorTotal += 1;
    if (ev.outcome === 'clean') priorClean += 1;
  }
  const sufficientPriorWeek = priorTotal >= 5 && totalClean + totalAssisted + totalFailed >= 5;
  const priorWeekCleanPct = priorTotal > 0 ? Math.round((priorClean / priorTotal) * 100) : null;
  const curCleanPctAll =
    totalClean + totalAssisted + totalFailed > 0
      ? Math.round((totalClean / (totalClean + totalAssisted + totalFailed)) * 100)
      : null;
  const weekOverWeekDeltaPct =
    sufficientPriorWeek && priorWeekCleanPct !== null && curCleanPctAll !== null
      ? curCleanPctAll - priorWeekCleanPct
      : null;

  const trendSummaryNote =
    withinWeekDeltaPct !== null
      ? withinWeekDeltaPct >= 5
        ? `Measured within-week gain: clean recall rose from ${earlyStats.pct}% early week to ${lateStats.pct}% late week (+${withinWeekDeltaPct} pts).`
        : withinWeekDeltaPct <= -5
          ? `Measured within-week dip: clean recall moved from ${earlyStats.pct}% early week to ${lateStats.pct}% late week (${withinWeekDeltaPct} pts, likely from harder or newer items).`
          : `Measured within-week stability: clean recall held steady (${earlyStats.pct}% early vs ${lateStats.pct}% late).`
      : weekOverWeekDeltaPct !== null
        ? `Week-over-week comparison: ${curCleanPctAll}% clean this week vs ${priorWeekCleanPct}% last week (${weekOverWeekDeltaPct >= 0 ? '+' : ''}${weekOverWeekDeltaPct} pts).`
        : 'Not enough verified attempts split across early/late week yet for a reliable trend comparison.';

  const trendComparison: WeeklyTrendComparison = {
    earlyCleanPct: earlyStats.pct,
    lateCleanPct: lateStats.pct,
    withinWeekDeltaPct,
    priorWeekCleanPct,
    weekOverWeekDeltaPct,
    sufficientWithinWeek,
    sufficientPriorWeek,
    summaryNote: trendSummaryNote,
  };

  // 2. Collect EVERY Kanji practiced during the 7-day window
  interface KanjiAccum {
    clean: number;
    assisted: number;
    failed: number;
    exposure: number;
    delayedPassed: boolean;
    studios: Set<string>;
    failedReadings: Set<string>;
    cleanReadings: Set<string>;
  }
  const kanjiMap = new Map<string, KanjiAccum>();
  const ensureKanji = (ch: string): KanjiAccum | null => {
    if (!KANJI_BY_CHAR[ch]) return null;
    let acc = kanjiMap.get(ch);
    if (!acc) {
      acc = {
        clean: 0,
        assisted: 0,
        failed: 0,
        exposure: 0,
        delayedPassed: false,
        studios: new Set<string>(),
        failedReadings: new Set<string>(),
        cleanReadings: new Set<string>(),
      };
      kanjiMap.set(ch, acc);
    }
    return acc;
  };

  // 2a. From canonical weekly ledger events (strictly tested URIs from primaryUri + facets, deduped per event!)
  for (const ev of weekEvents) {
    const testedUris = new Set<string>([
      ev.primaryUri,
      ...(ev.facets ?? []).map((f) => f.uri),
    ]);
    const charsInEv = new Set<string>();
    for (const u of testedUris) {
      const ch = parseKanjiFromUri(u);
      if (ch) charsInEv.add(ch);
    }
    for (const ch of charsInEv) {
      const acc = ensureKanji(ch);
      if (!acc) continue;
      acc.studios.add(arenaHumanLabel(ev.arena));
      if (ev.tier === 'E0_EXPOSURE') {
        acc.exposure += 1;
      } else if (ev.outcome === 'clean') {
        acc.clean += 1;
        if (ev.facets.some((f) => (f.elapsedDaysSinceAnyExposure ?? 0) >= 0.75)) {
          acc.delayedPassed = true;
        }
      } else if (ev.outcome === 'assisted' || ev.outcome === 'recovered') {
        acc.assisted += 1;
      } else if (ev.outcome === 'failed') {
        acc.failed += 1;
      }
    }
  }

  // 2b. Augment with timestamped weekly viterbi observations ONLY — NEVER invent weekly clean recalls from lifetime counters!
  for (const [ch, prog] of Object.entries(save.progress ?? {})) {
    if (!prog || !KANJI_BY_CHAR[ch]) continue;
    const weekObs = (prog.viterbiHistory ?? []).filter((obs) => obs.timestamp >= windowStartMs);
    const touchedInWeek =
      (prog.lastSeenAt ?? 0) >= windowStartMs ||
      weekObs.length > 0 ||
      Object.values(prog.targetHistory ?? {}).some((t) => t.lastSeenAt >= windowStartMs);

    if (!touchedInWeek) continue;
    const acc = ensureKanji(ch);
    if (!acc) continue;

    // If ledger didn't already have raw events for this kanji, pull ONLY timestamped weekly observations!
    const existingLedgerCount = acc.clean + acc.assisted + acc.failed + acc.exposure;
    if (existingLedgerCount === 0) {
      for (const o of weekObs) {
        if (o.mode === 'writing') acc.studios.add('Fude');
        else if (o.mode === 'typebar') acc.studios.add('Typing 2.0');
        else if (o.mode === 'rescue') acc.studios.add('Rescue 2.0');
        else if (o.mode === 'kiwami') acc.studios.add('Kiwami');
        else if (o.mode === 'living' || o.mode === 'listening') acc.studios.add('Living Studio');
        else acc.studios.add('Mode 1');

        if (o.isPassiveExposure) {
          acc.exposure += 1;
        } else if (o.correct && !o.usedHint && o.wrongAttempts === 0) {
          acc.clean += 1;
        } else if (o.correct || o.usedHint) {
          acc.assisted += 1;
        } else {
          acc.failed += 1;
        }
      }
      // Touched this week without granular weekly observations -> show honestly as practiced / unverified, NEVER fabricate clean!
      if (acc.clean + acc.assisted + acc.failed + acc.exposure === 0) {
        acc.studios.add('Study');
        acc.exposure += 1;
      }
    }

    // Collect specific weekly reading/meaning details from targetHistory
    for (const [tid, th] of Object.entries(prog.targetHistory ?? {})) {
      if (th.lastSeenAt < windowStartMs) continue;
      const label = tid.split(':').slice(2).join(':');
      if (!label) continue;
      if (th.misses > 0 && th.independentRecallPasses === 0) acc.failedReadings.add(label);
      if (th.independentRecallPasses > 0 || th.recognitionPasses > 0) acc.cleanReadings.add(label);
    }
  }

  const kanjiReviews: WeeklyKanjiReviewItem[] = [];
  for (const [ch, acc] of kanjiMap.entries()) {
    const kanji = KANJI_BY_CHAR[ch];
    if (!kanji) continue;
    const prog: KanjiProgress | undefined = save.progress[ch];
    const aura3 = evaluateLiveKanjiAura3(ch, prog);
    const aura2 = evaluateLiveKanjiAura2(ch, prog);
    const verifiedTotal = acc.clean + acc.assisted + acc.failed;
    const accuracyPct = verifiedTotal > 0 ? Math.round((acc.clean / verifiedTotal) * 100) : 0;

    let status: WeeklyItemReliabilityStatus;
    if (verifiedTotal === 0 || (acc.clean === 0 && acc.failed === 0 && (acc.assisted > 0 || acc.exposure > 0))) {
      status = 'exposure_only';
    } else if (acc.failed > acc.clean || (acc.failed >= 2 && accuracyPct < 60)) {
      status = 'needs_focus';
    } else if (
      (acc.clean >= 2 && accuracyPct >= 85 && (acc.delayedPassed || acc.studios.size >= 2 || aura3.activeAuraCount >= 2)) ||
      (acc.clean >= 3 && acc.failed === 0)
    ) {
      status = 'breakthrough';
    } else if (acc.clean >= 1 && accuracyPct >= 70) {
      status = 'reliable';
    } else {
      status = 'developing';
    }

    const struggledDetails: string[] = [];
    for (const m of (prog?.missedReadings ?? []).slice(0, 2)) {
      struggledDetails.push(`Reading 「${m}」`);
    }
    for (const m of (prog?.missedMeanings ?? []).slice(0, 2)) {
      struggledDetails.push(`Meaning "${m}"`);
    }
    for (const r of Array.from(acc.failedReadings).slice(0, 2)) {
      const rLower = r.toLowerCase();
      if (!struggledDetails.some((s) => s.toLowerCase().includes(rLower))) {
        struggledDetails.push(r);
      }
    }

    const improvedDetails: string[] = [];
    if (acc.delayedPassed) improvedDetails.push('Held across delayed review');
    if (acc.studios.size >= 2) improvedDetails.push(`Cross-mode (${Array.from(acc.studios).slice(0, 3).join(' + ')})`);
    if (aura3.activeAuraCount > 0) improvedDetails.push(`${aura3.activeAuraCount} Aura${aura3.activeAuraCount === 1 ? '' : 's'} active`);
    if (acc.cleanReadings.size > 0) {
      improvedDetails.push(`Verified: ${Array.from(acc.cleanReadings).slice(0, 2).join(', ')}`);
    }

    // Compose individual, grounded AI.RI commentary for THIS exact kanji
    const studioText = Array.from(acc.studios).join(', ') || 'Mode 1';
    let airiComment = '';
    if (status === 'exposure_only') {
      airiComment = `Seen through guided or assisted practice in ${studioText} (${acc.assisted + acc.exposure}x), with no unaided recall yet. Test 「${ch}」 without hints next week to verify real retention.`;
    } else if (status === 'breakthrough') {
      airiComment = `${acc.clean}/${verifiedTotal} clean unaided across ${studioText}${acc.delayedPassed ? ', including a genuine delayed recall' : ''}. 「${ch}」 ("${kanji.meaning}") is settling into dependable memory.`;
    } else if (status === 'reliable') {
      airiComment = `Steady week on 「${ch}」 (${acc.clean}/${verifiedTotal} clean in ${studioText}). ${
        struggledDetails.length > 0
          ? `Keep an eye on ${struggledDetails[0]} so all sides stay equally sharp.`
          : 'A short spaced check in a few days will lock long-term stability.'
      }`;
    } else if (status === 'needs_focus') {
      airiComment = `Friction logged on 「${ch}」 (${acc.clean} clean, ${acc.failed} ${acc.failed === 1 ? 'miss' : 'misses'}${acc.assisted > 0 ? `, ${acc.assisted} assisted` : ''}). ${
        struggledDetails.length > 0
          ? `Specific sticking point: ${struggledDetails.slice(0, 2).join(' and ')}. `
          : ''
      }A focused Rescue or Fude pass will clear the hesitation.`;
    } else {
      airiComment = `Mixed week on 「${ch}」 (${acc.clean} clean, ${acc.assisted} assisted, ${acc.failed} missed in ${studioText}). Repeat once unaided in Typing Bar 2.0 or Mode 1 to stabilize recall.`;
    }

    const primaryReading = kanji.kun[0]?.replace(/\./g, '') || kanji.on[0] || '';
    const recommendedLaunch: ActiveLaunchTarget =
      status === 'needs_focus'
        ? { kind: 'fude_dojo', stage: kanji.stage, focusChar: kanji.char }
        : { kind: 'mode1', stage: kanji.stage };

    kanjiReviews.push({
      char: ch,
      kanji,
      meaning: kanji.meaning,
      primaryReading,
      status,
      statusLabel: statusBadgeLabel(status),
      cleanCount: acc.clean,
      assistedCount: acc.assisted,
      failedCount: acc.failed,
      exposureCount: acc.exposure,
      totalAttempts: verifiedTotal + acc.exposure,
      accuracyPct,
      delayedRecallPassed: acc.delayedPassed,
      studiosTouched: Array.from(acc.studios),
      auraTiers: aura2.tiers,
      activeAuraCount: aura3.activeAuraCount,
      highestAuraTier: getMaxTier(aura3.tiers),
      struggledDetails,
      improvedDetails,
      airiComment,
      recommendedLaunch,
    });
  }

  // Sort kanji: Needs Focus & Breakthroughs visible first, then by total attempts desc
  const statusSortRank: Record<WeeklyItemReliabilityStatus, number> = {
    breakthrough: 0,
    needs_focus: 1,
    reliable: 2,
    developing: 3,
    exposure_only: 4,
  };
  kanjiReviews.sort(
    (a, b) =>
      statusSortRank[a.status] - statusSortRank[b.status] ||
      b.totalAttempts - a.totalAttempts ||
      a.kanji.id - b.kanji.id
  );

  // 3. Collect EVERY Word & Sense practiced during the 7-day window (strict canonical identity & 1x per event!)
  interface WordAccum {
    id: string;
    surface: string;
    reading: string;
    meaning: string;
    senseLabel?: string;
    clean: number;
    assisted: number;
    failed: number;
    exposure: number;
    sources: Set<string>;
  }
  const wordMap = new Map<string, WordAccum>();
  let unresolvableEvidenceCount = 0;

  const ensureWordByIdentity = (ident: ResolvedWordIdentity): WordAccum => {
    let acc = wordMap.get(ident.id);
    if (!acc) {
      const lookup =
        !ident.reading || !ident.meaning || ident.meaning === 'Practiced Japanese word'
          ? lookupWordDetails(ident.surface, save)
          : { reading: '', meaning: '' };
      acc = {
        id: ident.id,
        surface: ident.surface,
        reading: ident.reading || lookup.reading,
        meaning: ident.meaning || lookup.meaning,
        ...(ident.senseLabel ? { senseLabel: ident.senseLabel } : {}),
        clean: 0,
        assisted: 0,
        failed: 0,
        exposure: 0,
        sources: new Set<string>(),
      };
      wordMap.set(ident.id, acc);
    } else {
      if (!acc.reading && ident.reading) acc.reading = ident.reading;
      if ((!acc.meaning || acc.meaning === 'Practiced Japanese word') && ident.meaning) {
        acc.meaning = ident.meaning;
      }
      if (!acc.senseLabel && ident.senseLabel) acc.senseLabel = ident.senseLabel;
    }
    return acc;
  };

  // 3a. From canonical weekly ledger events (deduplicate resolved identities PER EVENT so primaryUri + skillUris NEVER double-count!)
  for (const ev of weekEvents) {
    const candidateUris = new Set<string>([
      ev.primaryUri,
      ...(ev.facets ?? []).map((f) => f.uri),
      ...(ev.skillUris ?? []),
    ]);
    const resolvedInEv = new Map<string, ResolvedWordIdentity>();
    let sawUnresolvableInEv = false;
    for (const u of candidateUris) {
      const res = resolveWordIdentityFromUri(u, save);
      if (res.resolved) {
        if (!resolvedInEv.has(res.resolved.id)) {
          resolvedInEv.set(res.resolved.id, res.resolved);
        }
      } else if (res.unresolved) {
        sawUnresolvableInEv = true;
      }
    }
    if (resolvedInEv.size === 0 && sawUnresolvableInEv) {
      unresolvableEvidenceCount += 1;
      continue;
    }
    for (const ident of resolvedInEv.values()) {
      const acc = ensureWordByIdentity(ident);
      acc.sources.add(arenaHumanLabel(ev.arena));
      if (ev.tier === 'E0_EXPOSURE') acc.exposure += 1;
      else if (ev.outcome === 'clean') acc.clean += 1;
      else if (ev.outcome === 'assisted' || ev.outcome === 'recovered') acc.assisted += 1;
      else if (ev.outcome === 'failed') acc.failed += 1;
    }
  }

  // Track surfaces already backed by weekly ledger events so fallback scans never duplicate them
  const ledgerWordSurfaces = new Set(Array.from(wordMap.values()).map((w) => w.surface));

  // 3b. From Field Archive entries touched in the 7-day window without raw ledger events (never invent clean from lifetime reps!)
  for (const entry of save.fieldArchive?.entries ?? []) {
    const reviewedThisWeek = (entry.srs?.lastReviewedAt ?? 0) >= windowStartMs;
    const addedThisWeek = (entry.addedAt ?? 0) >= windowStartMs;
    if (!reviewedThisWeek && !addedThisWeek) continue;
    if (wordMap.has(`fa:${entry.id}`) || ledgerWordSurfaces.has(entry.surface)) continue;
    const acc = ensureWordByIdentity({
      id: `fa:${entry.id}`,
      surface: entry.surface,
      reading: entry.reading,
      meaning: entry.meaning,
    });
    acc.sources.add('Archive');
    if (acc.clean + acc.assisted + acc.failed + acc.exposure === 0) {
      acc.exposure += 1;
    }
  }

  // 3c. From Mode 1 Active Recall typed words touched in the 7-day window without raw ledger events (never copy lifetime passes!)
  for (const prog of Object.values(save.progress ?? {})) {
    if (!prog?.targetHistory) continue;
    for (const [tid, th] of Object.entries(prog.targetHistory)) {
      if (th.kind !== 'word' || th.lastSeenAt < windowStartMs) continue;
      const surface = tid.split(':').slice(2).join(':').trim();
      if (!surface || !JP_CHAR_RE.test(surface) || ledgerWordSurfaces.has(surface)) continue;
      const details = lookupWordDetails(surface, save);
      const acc = ensureWordByIdentity({
        id: `word:${surface}`,
        surface,
        reading: details.reading,
        meaning: details.meaning,
      });
      acc.sources.add('Typing 2.0');
      if (acc.clean + acc.assisted + acc.failed + acc.exposure === 0) {
        acc.exposure += 1;
      }
    }
  }

  // 3d. From Living Japanese learned words touched in the 7-day window without raw ledger events (never copy lifetime cleanCount!)
  for (const [key, rec] of Object.entries(save.living?.learnedWords ?? {})) {
    if (!rec || typeof rec !== 'object') continue;
    const seenAt = (rec as { lastSeenAt?: number; updatedAt?: number }).lastSeenAt ??
      (rec as { updatedAt?: number }).updatedAt ??
      0;
    if (seenAt < windowStartMs) continue;
    const [surface, reading = ''] = key.split(':');
    if (!surface || !JP_CHAR_RE.test(surface) || ledgerWordSurfaces.has(surface)) continue;
    const details = lookupWordDetails(surface, save);
    const acc = ensureWordByIdentity({
      id: `word:${surface}`,
      surface,
      reading: reading || details.reading,
      meaning: details.meaning,
    });
    acc.sources.add('Living Studio');
    if (acc.clean + acc.assisted + acc.failed + acc.exposure === 0) {
      acc.exposure += 1;
    }
  }

  const wordReviews: WeeklyWordReviewItem[] = [];
  for (const acc of wordMap.values()) {
    const verifiedTotal = acc.clean + acc.assisted + acc.failed;
    const accuracyPct = verifiedTotal > 0 ? Math.round((acc.clean / verifiedTotal) * 100) : 0;

    let status: WeeklyItemReliabilityStatus;
    if (verifiedTotal === 0 || (acc.clean === 0 && acc.failed === 0)) {
      status = 'exposure_only';
    } else if (acc.failed > acc.clean || accuracyPct < 60) {
      status = 'needs_focus';
    } else if (acc.clean >= 2 && acc.failed === 0) {
      status = 'breakthrough';
    } else if (acc.clean >= 1 && accuracyPct >= 70) {
      status = 'reliable';
    } else {
      status = 'developing';
    }

    const srcText = Array.from(acc.sources).join(', ') || 'Study';
    const senseSuffix = acc.senseLabel ? ` ("${acc.senseLabel}")` : '';
    let airiComment = '';
    if (status === 'exposure_only') {
      airiComment = `Practiced or saved in ${srcText}${senseSuffix} without enough unaided recall evidence this week yet. Test 「${acc.surface}」 once unaided to verify active memory.`;
    } else if (status === 'breakthrough') {
      airiComment = `Recalled cleanly ${acc.clean} times in ${srcText}${senseSuffix} with zero misses. Ready to appear naturally in real Japanese reading.`;
    } else if (status === 'reliable') {
      airiComment = `Solid recall in ${srcText}${senseSuffix} (${acc.clean}/${verifiedTotal} clean). Keep encountering 「${acc.surface}」 across spaced days.`;
    } else if (status === 'needs_focus') {
      airiComment = `Still slippery in ${srcText}${senseSuffix} (${acc.clean} clean, ${acc.failed} missed). Revisit its reading and natural collocation before advancing.`;
    } else {
      airiComment = `In progress (${acc.clean} clean, ${acc.assisted} assisted in ${srcText}${senseSuffix}). One clean recall without hints will cement it.`;
    }

    wordReviews.push({
      id: acc.id,
      surface: acc.surface,
      reading: acc.reading,
      meaning: acc.meaning,
      ...(acc.senseLabel ? { senseLabel: acc.senseLabel } : {}),
      status,
      statusLabel: statusBadgeLabel(status),
      cleanCount: acc.clean,
      assistedCount: acc.assisted,
      failedCount: acc.failed,
      exposureCount: acc.exposure,
      totalAttempts: verifiedTotal + acc.exposure,
      accuracyPct,
      sources: Array.from(acc.sources),
      airiComment,
    });
  }

  wordReviews.sort(
    (a, b) =>
      statusSortRank[a.status] - statusSortRank[b.status] ||
      b.totalAttempts - a.totalAttempts
  );

  // 4. Synthesize Strengths, Struggles & Next-Week Focus Recommendations
  const breakthroughs = kanjiReviews.filter((k) => k.status === 'breakthrough');
  const reliableKanji = kanjiReviews.filter((k) => k.status === 'reliable' || k.status === 'breakthrough');
  const struggleKanji = kanjiReviews.filter((k) => k.status === 'needs_focus');
  const struggleWords = wordReviews.filter((w) => w.status === 'needs_focus');
  const verifiedTotalAll = totalClean + totalAssisted + totalFailed;
  const cleanAccuracyPct = verifiedTotalAll > 0 ? Math.round((totalClean / verifiedTotalAll) * 100) : 0;
  const engagedMinutes = totalActiveSec > 0 ? Math.max(1, Math.round(totalActiveSec / 60)) : 0;
  const hasAnyActivity =
    totalPrompts > 0 || kanjiReviews.length > 0 || wordReviews.length > 0 || activeDays > 0;

  const strengths: WeeklyInsightItem[] = [];
  if (breakthroughs.length > 0) {
    strengths.push({
      id: 'str_breakthroughs',
      title: `${breakthroughs.length} Kanji Reached Dependable Recall`,
      detail: `Leading gains: ${breakthroughs.slice(0, 5).map((k) => `「${k.char}」 (${k.meaning})`).join(', ')}.`,
      metricBadge: `${breakthroughs.length} breakthroughs`,
      tone: 'emerald',
    });
  }
  if (delayedRecallsPassed > 0) {
    strengths.push({
      id: 'str_delayed',
      title: 'True Delayed Retention Observed',
      detail: `You passed ${delayedRecallsPassed} of ${delayedRecallsTotal} recalls tested after at least 18 hours away.`,
      metricBadge: `${delayedRecallsPassed}/${delayedRecallsTotal} delayed`,
      tone: 'sky',
    });
  }
  if (activeDays >= 3) {
    strengths.push({
      id: 'str_consistency',
      title: 'Consistent Multi-Day Study Rhythm',
      detail: `Showed up on ${activeDays} of the last 7 days (${engagedMinutes} active min, ${rituals.weeklyDailyGoalsCompleted} daily goals completed).`,
      metricBadge: `${activeDays}/7 days`,
      tone: 'emerald',
    });
  }
  if (strengths.length === 0 && reliableKanji.length > 0) {
    strengths.push({
      id: 'str_foundation',
      title: 'Clean Foundations Logged',
      detail: `Recorded ${totalClean} verified clean recalls across ${kanjiReviews.length} kanji this week.`,
      metricBadge: `${cleanAccuracyPct}% clean`,
      tone: 'sky',
    });
  }

  const struggles: WeeklyInsightItem[] = [];
  if (struggleKanji.length > 0) {
    struggles.push({
      id: 'fr_kanji',
      title: `${struggleKanji.length} Kanji ${struggleKanji.length === 1 ? 'Needs' : 'Need'} Stabilization`,
      detail: `Repeated hesitation on ${struggleKanji.slice(0, 4).map((k) => `「${k.char}」 (${k.struggledDetails[0] || k.meaning})`).join(', ')}.`,
      metricBadge: `${struggleKanji.length} flagged`,
      tone: 'rose',
    });
  }
  if (struggleWords.length > 0) {
    struggles.push({
      id: 'fr_words',
      title: `${struggleWords.length} Vocabulary Words Slipped`,
      detail: `Revisit ${struggleWords.slice(0, 4).map((w) => `「${w.surface}」${w.reading ? ` (${w.reading})` : ''}`).join(', ')} in context.`,
      metricBadge: `${struggleWords.length} words`,
      tone: 'amber',
    });
  }
  const exposureOnlyKanji = kanjiReviews.filter((k) => k.status === 'exposure_only');
  if (exposureOnlyKanji.length > 0) {
    struggles.push({
      id: 'fr_unverified',
      title: 'Assisted / Exposure Items Awaiting Unaided Check',
      detail: `${exposureOnlyKanji.length} kanji (${exposureOnlyKanji.slice(0, 4).map((k) => `「${k.char}」`).join(', ')}) were only seen with assistance or exposure so far.`,
      metricBadge: `${exposureOnlyKanji.length} pending`,
      tone: 'amber',
    });
  }

  const nextSteps: WeeklyFocusRecommendation[] = [];
  if (struggleKanji.length >= 3) {
    nextSteps.push({
      id: 'next_rescue',
      title: `Stabilize ${struggleKanji.length} Flagged Kanji in Rescue 2.0`,
      reason: `Targeting ${struggleKanji.slice(0, 3).map((k) => `「${k.char}」`).join(' · ')} converts recent slips into durable Kintsugi recovery.`,
      actionLabel: 'Launch Rescue 2.0',
      accentHex: '#f59e0b',
      launchTarget: { kind: 'specialized', focusChars: struggleKanji.slice(0, 8).map((k) => k.char) },
    });
  } else if (struggleKanji.length > 0) {
    const first = struggleKanji[0];
    nextSteps.push({
      id: 'next_fude_fix',
      title: `Anchor 「${first.char}」 (${first.meaning}) in Fude Dojo`,
      reason: first.airiComment,
      actionLabel: `Write 「${first.char}」`,
      accentHex: '#fb7185',
      launchTarget: { kind: 'fude_dojo', stage: first.kanji.stage, focusChar: first.char },
    });
  }
  if (struggleWords.length > 0 || wordReviews.some((w) => w.status === 'exposure_only')) {
    nextSteps.push({
      id: 'next_archive',
      title: 'Consolidate Weekly Vocabulary in Field Archive',
      reason: 'Short unaided recalls turn newly encountered words into active Japanese.',
      actionLabel: 'Open Field Archive',
      accentHex: '#38bdf8',
      launchTarget: { kind: 'field_archive', tab: 'study' },
    });
  }
  nextSteps.push({
    id: 'next_mode1',
    title: 'Continue Mode 1 & Typing Bar 2.0 Recall',
    reason: hasAnyActivity
      ? 'Build spaced recall across your practiced kanji and earn Meaning-Diversity bonuses.'
      : 'Start a quick Stage 1 session and your first weekly report will populate automatically.',
    actionLabel: 'Launch Mode 1',
    accentHex: '#34d399',
    launchTarget: { kind: 'mode1', stage: save.lastPlayedStage },
  });

  const airiJpOpening = !hasAnyActivity
    ? '今週の記録はまだ静かな空白。最初の一歩を刻めば、ここから成長の軌跡を描けるよ。'
    : cleanAccuracyPct >= 82 && breakthroughs.length > 0
      ? '今週の推移はとても安定している。確かに定着した漢字と、まだ揺れている箇所を一緒に見よう。'
      : struggleKanji.length > 0
        ? 'よく向き合った一週間。つまずいた漢字も、正体が見えれば次は必ず越えられる。'
        : '今週の学習記録をすべて整理した。数字の裏にある実力の伸びを、一つずつ確認しよう。';

  const airiEnSummary = !hasAnyActivity
    ? 'No verified study interactions are logged in the past 7 days yet. Open any active studio and I will track every kanji, word, breakthrough, and slip automatically for next week.'
    : `Across ${activeDays} active ${activeDays === 1 ? 'day' : 'days'} (${engagedMinutes} min), you practiced ${kanjiReviews.length} kanji and ${wordReviews.length} Japanese ${wordReviews.length === 1 ? 'word' : 'words'} (${totalClean} verified clean recalls, ${cleanAccuracyPct}% clean rate). ${
        breakthroughs.length > 0
          ? `${breakthroughs.length} kanji showed dependable gains`
          : 'You built active recall momentum'
      }${struggleKanji.length > 0 ? `, while ${struggleKanji.length} kanji ${struggleKanji.length === 1 ? 'deserves' : 'deserve'} targeted review next.` : '.'}`;

  const airiHonestyNote = `${trendComparison.summaryNote}${
    unresolvableEvidenceCount > 0
      ? ` (${unresolvableEvidenceCount} archived evidence record${unresolvableEvidenceCount === 1 ? '' : 's'} had unresolvable internal IDs and were excluded from vocabulary counts.)`
      : ''
  }`;

  const weekRangeLabel = `${startDay.slice(5)} to ${endDay.slice(5)}`;

  return {
    generatedAtMs: nowMs,
    startDay,
    endDay,
    weekRangeLabel,
    hasAnyActivity,
    airiMood: baseBriefing.mood,
    airiJpOpening,
    airiEnSummary,
    airiHonestyNote,
    headlineStats: {
      activeDays,
      engagedMinutes,
      totalVerifiedAttempts: verifiedTotalAll,
      cleanRecalls: totalClean,
      assistedOrRecovered: totalAssisted,
      misses: totalFailed,
      cleanAccuracyPct,
      weeklyExp: rituals.weeklyExp,
      weeklyExpTarget: rituals.weeklyExpTarget,
      weeklyPct: rituals.weeklyPct,
      dailyGoalsCompleted: rituals.weeklyDailyGoalsCompleted,
      dailyGoalsTarget: rituals.weeklyDailyGoalsTarget,
      kanjiPracticedCount: kanjiReviews.length,
      wordsPracticedCount: wordReviews.length,
      delayedRecallsPassed,
      delayedRecallsTotal,
      unresolvableEvidenceCount,
    },
    trendComparison,
    dailySeries,
    kanjiReviews,
    wordReviews,
    strengths,
    struggles,
    nextSteps,
    baseBriefing,
  };
}
