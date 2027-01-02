/**
 * KUROGANE · Stage 3 Adaptive Daily/Weekly Rituals, Rest Seals, Journey Calendar & Weekly Synthesis
 *
 * Pure TypeScript module (zero CSS/DOM imports; Node ESM testable).
 * Locked Guarantees (Architecture v2.4):
 *  - Configurable 04:00 AM Dawn study-day rollover (0..6).
 *  - Any 3 of 4 adaptive Daily Commissions seals the day across Light / Standard / Deep tiers.
 *  - Routes EXCLUSIVELY to active AI.RI-led studios (Mode 1, Mode 4 Fude, Mode 3 Kiwami,
 *    Living Japanese, Field Archive) — NEVER to deprecated Legacy Mode 2 / 2.5!
 *  - Every meaningful learning interaction commits unconditionally regardless of commission sealing.
 *  - 4 active days in a study week unlocks AI.RI's Weekly Synthesis Vignette & awards +1 Rest Seal
 *    (max 3 held). Intelligence Reports remain 100% unlocked at all times.
 *  - Rest Seals preserve cadence continuity across missed days without fabricating study data.
 */

import { ALL_KANJI, KANJI_BY_CHAR } from '../data/kanjiCatalog';
import { IMMERSION_SNIPPETS } from '../data/livingImmersionData';
import { allRoutes } from '../data/livingPlans';
import type { PlayerSaveData } from '../types/kanji';
import type {
  ActiveLaunchTarget,
  DailyCommissionSlotId,
  DailyLedgerRollupV2,
  LedgerEventV2,
  RitualStateV1,
  RitualWorkloadTier,
  WeeklySynthesisRecord,
} from '../types/lifelongProfile';
import { getFieldArchiveStats } from './fieldArchiveEngine';
import {
  addStudyDays,
  clampRolloverHour,
  computeStudyDayKey,
  DEFAULT_ROLLOVER_HOUR,
  getLocalTzOffsetMin,
} from './hlcClock';
import {
  classifyLedgerEventActivityBucketId,
  classifyLedgerEventCommissionSlots,
  computeLedgerEventDailyExpSubunits,
  isDeprecatedLegacyArena,
  resolveActiveKanjiStability,
} from './learningLedger';
import { isSeqPresentInSyncVector } from './lifelongIdb';
import { getTopGrammarWeaknesses, modelText, recommend } from './livingJapanese';
import { evaluateLearnerImmersionReadiness } from './livingImmersion';
import { collectUnifiedRescueCandidates } from './specializedSmartEngine';

export type ActivityDifficultyTier = 'Beginner' | 'Standard' | 'Challenging' | 'High Challenge';

export interface DailyActivityContribution {
  id: string;
  label: string;
  jpLabel: string;
  count: number;
  cleanCount: number;
  expEarned: number;
  accentHex: string;
}

export interface ActivityFeedOption {
  id: string;
  title: string;
  jpLabel: string;
  difficulty: ActivityDifficultyTier;
  expRateLabel: string;
  paceNote: string;
  description: string;
  accentHex: string;
  beginnerFriendly: boolean;
  launchTarget: ActiveLaunchTarget;
  launchLabel: string;
}

export interface WeeklyDayStatus {
  day: string;
  shortLabel: string;
  dailyExp: number;
  dailyExpTarget: number;
  dailyExpPct: number;
  goalComplete: boolean;
  expProvenance: 'exact' | 'legacy_estimate';
  active: boolean;
  isToday: boolean;
  hasRestSeal: boolean;
}

export interface DailyCommissionItem {
  id: DailyCommissionSlotId;
  title: string;
  jpLabel: string;
  description: string;
  rationale: string;
  current: number;
  target: number;
  completed: boolean;
  accentHex: string;
  launchTarget: ActiveLaunchTarget;
  launchLabel: string;
}

export interface DailyRitualSnapshot {
  studyDay: string;
  weekKey: string;
  rolloverHour: number;
  workloadTier: RitualWorkloadTier;
  /** Betterment 2.0 #09: Flexible Daily EXP Meter (100% = daily goal complete, calibrated ~15-20 min) */
  dailyExp: number;
  dailyExpSubunits: number;
  dailyExpTarget: number;
  dailyExpPct: number;
  dailyGoalComplete: boolean;
  /** Section 03: Weekly Meter strictly requires 5 completed dailies (0/5..5/5 = 0..100%) */
  weeklyExp: number;
  weeklyExpTarget: number;
  weeklyDailyGoalsCompleted: number;
  weeklyDailyGoalsTarget: number;
  weeklyPct: number;
  weeklyGoalComplete: boolean;
  weeklyBonusAwarded: boolean;
  weeklyBonusXp: number;
  weekDaysBreakdown: WeeklyDayStatus[];
  /** Live breakdown of today's completed activities contributing Daily EXP */
  todayActivityFeed: DailyActivityContribution[];
  /** Optional difficulty-weighted activities tailored to the learner's level (never mandatory) */
  activityOptions: ActivityFeedOption[];
  /** Legacy commission summaries retained for backward compatibility */
  commissions: DailyCommissionItem[];
  completedCount: number;
  requiredToSeal: 3;
  daySealed: boolean;
  todayActiveSec: number;
  todayPrompts: number;
  weekActiveDays: number;
  weeklySynthesisUnlocked: boolean;
  weeklySynthesisCompleted: boolean;
  restSeals: number;
  maxRestSeals: 3;
  cadenceStreakDays: number;
  missedYesterdayCanSeal: string | null;
}

export interface JourneyCalendarCell {
  day: string;
  dayOfMonth: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  isFuture: boolean;
  activeSec: number;
  promptsTotal: number;
  cleanCount: number;
  assistedCount: number;
  failedCount: number;
  sealed: boolean;
  hasRestSeal: boolean;
  provenance: DailyLedgerRollupV2['provenance'] | 'empty';
  densityLevel: 0 | 1 | 2 | 3 | 4;
  /** Semantic discipline glyphs: 金 Mode1/Forge, 墨 Fude, 話 Living, 採 FieldArchive, 極 Kiwami, 休 Rest Seal */
  glyphs: string[];
  rollup: DailyLedgerRollupV2 | null;
}

export interface JourneyCalendarMonth {
  monthKey: string; // 'YYYY-MM'
  label: string;
  cells: JourneyCalendarCell[];
  activeDaysCount: number;
  sealedDaysCount: number;
  restSealDaysCount: number;
  totalActiveSec: number;
  totalPrompts: number;
}

export interface WeeklySynthesisPrompt {
  id: string;
  kind: 'kanji_meaning' | 'kanji_reading' | 'field_word' | 'living_phrase';
  promptLabel: string;
  japanese: string;
  hint: string;
  choices: string[];
  correctChoice: string;
  skillUri: string;
  explanationEn: string;
}

export const WORKLOAD_TARGETS: Record<
  RitualWorkloadTier,
  {
    label: string;
    estMinutes: string;
    dailyExpTarget: number;
    due: number;
    remedy: number;
    output: number;
    immersion: number;
  }
> = {
  light: {
    label: 'Light',
    estMinutes: '10-12 min',
    dailyExpTarget: 75,
    due: 4,
    remedy: 2,
    output: 2,
    immersion: 1,
  },
  standard: {
    label: 'Standard',
    estMinutes: '15-20 min',
    dailyExpTarget: 100,
    due: 8,
    remedy: 4,
    output: 3,
    immersion: 2,
  },
  deep: {
    label: 'Deep',
    estMinutes: '25-30 min',
    dailyExpTarget: 140,
    due: 15,
    remedy: 8,
    output: 5,
    immersion: 3,
  },
};

/**
 * Calibrated Daily EXP contribution for a single canonical LedgerEventV2 (Betterment 2.0 #09).
 * - Strictly awards 0 Daily EXP for E0_EXPOSURE or deprecated legacy arenas.
 * - Rewards harder challenges (Blind Fude, Typing Recall, Kiwami, Conjugation/Immersion, Rescue)
 *   more generously while allowing beginners to reach 100% comfortably in ~15-20 minutes.
 */
export const WEEKLY_DAILY_GOALS_TARGET = 5 as const;
export const WEEKLY_FIVE_DAY_BONUS_XP = 250 as const;

/**
 * Calibrated Daily EXP contribution for a single canonical LedgerEventV2 (Betterment 2.0 #09 / Section 03).
 * Backed by the single lossless integer-subunit classifier (`computeLedgerEventDailyExpSubunits`)
 * so raw events, rollups, activity buckets, and merges stay 100% bit-identical.
 */
export function computeLedgerEventDailyExp(ev: LedgerEventV2): number {
  return Number((computeLedgerEventDailyExpSubunits(ev) / 100).toFixed(2));
}

/**
 * Reads Daily EXP from a DailyLedgerRollupV2:
 * - Version 1 rollups (`dailyExpVersion === 1`): exact lossless subunits rounded only at display.
 * - Legacy pre-v1 rollups without subunit totals: conservative non-inflating estimate excluding failed attempts.
 */
export function computeRollupDailyExp(rollup?: DailyLedgerRollupV2 | null): number {
  if (!rollup) return 0;
  if (rollup.dailyExpVersion === 1 && typeof rollup.dailyExpSubunits === 'number') {
    return Math.round(rollup.dailyExpSubunits / 100);
  }
  // Legacy pre-v1 fallback: estimate conservatively from actual non-failed outcomes
  const [clean, assisted, failed, recovered] = rollup.outcomes;
  const totalNonE0 = Math.max(0, rollup.promptsTotal - (rollup.byTier[0] ?? 0));
  if (totalNonE0 <= 0) return 0;
  const weightedPass = clean * 4.5 + (assisted + recovered) * 2.25 + failed * 0.84;
  return Math.round(weightedPass);
}

interface ArenaActivityMeta {
  id: string;
  label: string;
  jpLabel: string;
  accentHex: string;
}

const ACTIVITY_BUCKET_META: Record<string, ArenaActivityMeta> = {
  mode1: { id: 'mode1', label: 'Mode 1 Kanji Forge', jpLabel: '漢字鍛錬', accentHex: '#38bdf8' },
  mode1_kana: { id: 'mode1_kana', label: 'Mode 1 Kana Forge', jpLabel: '仮名鍛錬', accentHex: '#67e8f9' },
  typing_recall: { id: 'typing_recall', label: 'Typing Bar 2.0', jpLabel: '能動想起', accentHex: '#f5d076' },
  fude: { id: 'fude', label: 'Fude Calligraphy', jpLabel: '筆道場', accentHex: '#fb7185' },
  rescue: { id: 'rescue', label: 'AI.RI Rescue 2.0', jpLabel: '金継ぎ修復', accentHex: '#f59e0b' },
  kiwami: { id: 'kiwami', label: 'Kiwami Gauntlet', jpLabel: '極み試練', accentHex: '#e879f9' },
  archive: { id: 'archive', label: 'Field Archive SRS', jpLabel: '採集帳', accentHex: '#60a5fa' },
  living_adv: { id: 'living_adv', label: 'Living Immersion & Audio', jpLabel: '実践読解', accentHex: '#c084fc' },
  living_grammar: { id: 'living_grammar', label: 'Conjugation & Grammar', jpLabel: '活用道場', accentHex: '#a78bfa' },
  talking_airi: { id: 'talking_airi', label: 'Talking with AI.RI', jpLabel: 'AI.RI会話', accentHex: '#f472b6' },
  living: { id: 'living', label: 'Living Japanese', jpLabel: '生きた日本語', accentHex: '#34d399' },
};

function getActivityMetaByBucketId(bucketId: string): ArenaActivityMeta {
  return (
    ACTIVITY_BUCKET_META[bucketId] ?? {
      id: bucketId,
      label: 'Verified Study Activity',
      jpLabel: '学習記録',
      accentHex: '#38bdf8',
    }
  );
}

function resolveDayExpAndBuckets(params: {
  rollup?: DailyLedgerRollupV2 | null;
  dayEvents: readonly LedgerEventV2[];
  save: PlayerSaveData;
}): {
  subunits: number;
  buckets: Record<string, { count: number; cleanCount: number; expSubunits: number }>;
  exact: boolean;
} {
  const { rollup, dayEvents, save } = params;
  const syncVector = save.profileMeta?.syncVector ?? {};
  const recentUids = new Set(save.ledger?.recentEventUids ?? []);
  const recentNonces = new Set(save.ledger?.recentDedupNonces ?? []);

  const hasExactRollup = Boolean(
    rollup && rollup.dailyExpVersion === 1 && typeof rollup.dailyExpSubunits === 'number'
  );

  if (hasExactRollup && rollup) {
    let subunits = Math.max(0, Math.round(rollup.dailyExpSubunits ?? 0));
    const buckets: Record<string, { count: number; cleanCount: number; expSubunits: number }> = {};
    for (const [k, v] of Object.entries(rollup.dailyExpByActivity ?? {})) {
      buckets[k] = {
        count: Math.max(0, Math.floor(v.count || 0)),
        cleanCount: Math.max(0, Math.floor(v.cleanCount || 0)),
        expSubunits: Math.max(0, Math.round(v.expSubunits || 0)),
      };
    }

    // Add ONLY un-ingested raw events (so partial raw + compacted rollup never drops or double-counts!)
    for (const ev of dayEvents) {
      const alreadyIngested =
        isSeqPresentInSyncVector(syncVector, ev.deviceId, ev.deviceSeq) ||
        recentUids.has(ev.eventUid) ||
        Boolean(ev.dedupNonce && recentNonces.has(ev.dedupNonce));
      if (alreadyIngested) continue;
      const delta = computeLedgerEventDailyExpSubunits(ev);
      if (delta <= 0) continue;
      subunits += delta;
      const bId = classifyLedgerEventActivityBucketId(ev.arena);
      const prev = buckets[bId] ?? { count: 0, cleanCount: 0, expSubunits: 0 };
      buckets[bId] = {
        count: prev.count + 1,
        cleanCount: prev.cleanCount + (ev.outcome === 'clean' ? 1 : 0),
        expSubunits: prev.expSubunits + delta,
      };
    }

    return { subunits, buckets, exact: true };
  }

  if (dayEvents.length > 0) {
    let subunits = 0;
    const buckets: Record<string, { count: number; cleanCount: number; expSubunits: number }> = {};
    for (const ev of dayEvents) {
      const delta = computeLedgerEventDailyExpSubunits(ev);
      if (delta <= 0) continue;
      subunits += delta;
      const bId = classifyLedgerEventActivityBucketId(ev.arena);
      const prev = buckets[bId] ?? { count: 0, cleanCount: 0, expSubunits: 0 };
      buckets[bId] = {
        count: prev.count + 1,
        cleanCount: prev.cleanCount + (ev.outcome === 'clean' ? 1 : 0),
        expSubunits: prev.expSubunits + delta,
      };
    }
    return { subunits, buckets, exact: true };
  }

  if (rollup) {
    const estExp = computeRollupDailyExp(rollup);
    const estSubunits = estExp * 100;
    const buckets: Record<string, { count: number; cleanCount: number; expSubunits: number }> = {};
    if (estSubunits > 0) {
      buckets.rollup_today = {
        count: rollup.promptsTotal,
        cleanCount: rollup.outcomes[0],
        expSubunits: estSubunits,
      };
    }
    return { subunits: estSubunits, buckets, exact: false };
  }

  return { subunits: 0, buckets: {}, exact: true };
}

/**
 * Converts lossless subunit buckets into display integers whose sum matches `totalRoundedExp`
 * via largest-remainder allocation (so feed totals always reconcile with the displayed Daily EXP).
 */
function buildReconciledActivityFeed(
  buckets: Record<string, { count: number; cleanCount: number; expSubunits: number }>,
  totalRoundedExp: number
): DailyActivityContribution[] {
  const entries = Object.entries(buckets)
    .filter(([, v]) => v.expSubunits > 0)
    .map(([bucketId, v]) => {
      const meta = getActivityMetaByBucketId(bucketId);
      const exact = v.expSubunits / 100;
      const floored = Math.floor(exact);
      return {
        meta,
        count: v.count,
        cleanCount: v.cleanCount,
        expSubunits: v.expSubunits,
        floored,
        remainder: exact - floored,
      };
    });

  if (entries.length === 0) return [];
  const floorSum = entries.reduce((s, e) => s + e.floored, 0);
  let diff = totalRoundedExp - floorSum;
  if (diff > 0) {
    const byRem = [...entries].sort((a, b) => b.remainder - a.remainder || b.expSubunits - a.expSubunits);
    for (let i = 0; i < byRem.length && diff > 0; i++) {
      byRem[i].floored += 1;
      diff -= 1;
    }
  } else if (diff < 0) {
    const byRem = [...entries].sort((a, b) => a.remainder - b.remainder || a.expSubunits - b.expSubunits);
    for (let i = 0; i < byRem.length && diff < 0; i++) {
      if (byRem[i].floored > 0) {
        byRem[i].floored -= 1;
        diff += 1;
      }
    }
  }

  return entries
    .map((e) => ({
      id: e.meta.id,
      label: e.meta.label,
      jpLabel: e.meta.jpLabel,
      count: e.count,
      cleanCount: e.cleanCount,
      expEarned: e.floored,
      accentHex: e.meta.accentHex,
    }))
    .sort((a, b) => b.expEarned - a.expEarned || a.id.localeCompare(b.id));
}

export function createInitialRitualState(): RitualStateV1 {
  return {
    schema: 1,
    workloadTier: 'standard',
    restSeals: 1, // Learners start with 1 grace seal so a busy first week never feels punitive
    restSealDays: [],
    restSealAwardedWeeks: [],
    sealedDays: [],
    dailyHistory: {},
    weeklySynthesis: {},
    weeklyBonusAwardedWeeks: [],
    weeklyBonusRecords: {},
  };
}

export function getRitualState(save: PlayerSaveData): RitualStateV1 {
  return save.rituals?.schema === 1 ? save.rituals : createInitialRitualState();
}

/**
 * Computes deterministic ISO Monday-based study-week key ('YYYY-Www') from a YYYY-MM-DD studyDay.
 */
export function studyDayToIsoWeekKey(studyDay: string): string {
  const [y, m, d] = studyDay.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const dayNum = dt.getUTCDay() || 7; // Mon=1..Sun=7
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((dt.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

/** Returns all 7 studyDay keys (Monday..Sunday) belonging to the study-week containing `studyDay`. */
export function getWeekStudyDays(studyDay: string): string[] {
  const [y, m, d] = studyDay.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const dayNum = dt.getUTCDay() || 7;
  const monday = addStudyDays(studyDay, -(dayNum - 1));
  return Array.from({ length: 7 }, (_, i) => addStudyDays(monday, i));
}

function isDayActive(save: PlayerSaveData, day: string): boolean {
  const r = save.ledger?.rollups?.[day];
  return Boolean(r && (r.promptsTotal > 0 || r.activeSec > 0));
}

/**
 * Computes forgiving cadence streak counting active study days AND spent Rest Seal days
 * (without ever fabricating fake study minutes or accuracy on rest days).
 */
export function computeForgivingCadenceStreak(
  save: PlayerSaveData,
  todayKey: string
): number {
  const rituals = getRitualState(save);
  const restSet = new Set(rituals.restSealDays);
  let cursor = todayKey;
  if (!isDayActive(save, cursor) && !restSet.has(cursor)) {
    cursor = addStudyDays(todayKey, -1);
  }
  let streak = 0;
  for (let i = 0; i < 3650; i++) {
    if (isDayActive(save, cursor) || restSet.has(cursor)) {
      streak += 1;
      cursor = addStudyDays(cursor, -1);
    } else {
      break;
    }
  }
  return streak;
}

/**
 * Evaluates live adaptive 3-of-4 Daily Commissions, weekly 4-active-day Synthesis unlock,
 * Rest Seals, and forgiving cadence directly from canonical Phase 0 ledger data.
 */
export function evaluateDailyRituals(
  save: PlayerSaveData,
  allEvents: readonly LedgerEventV2[] = [],
  nowMs: number = Date.now()
): DailyRitualSnapshot {
  const rolloverHour = clampRolloverHour(save.profileMeta?.rolloverHour ?? DEFAULT_ROLLOVER_HOUR);
  const tzMin = getLocalTzOffsetMin(nowMs);
  const studyDay = computeStudyDayKey(nowMs, tzMin, rolloverHour);
  const weekKey = studyDayToIsoWeekKey(studyDay);
  const rituals = getRitualState(save);
  const tier = rituals.workloadTier;
  const targets = WORKLOAD_TARGETS[tier];

  const todayRollup = save.ledger?.rollups?.[studyDay];

  // Deduplicate active ledger events once by eventUid & dedupNonce so duplicate/replayed inputs NEVER double-count
  const uniqueActiveEvents: LedgerEventV2[] = [];
  const seenEventUids = new Set<string>();
  const seenEventNonces = new Set<string>();
  for (const ev of allEvents) {
    if (isDeprecatedLegacyArena(ev.arena)) continue;
    if (seenEventUids.has(ev.eventUid)) continue;
    if (ev.dedupNonce && seenEventNonces.has(ev.dedupNonce)) continue;
    seenEventUids.add(ev.eventUid);
    if (ev.dedupNonce) seenEventNonces.add(ev.dedupNonce);
    uniqueActiveEvents.push(ev);
  }
  const todayEvents = uniqueActiveEvents.filter((e) => e.studyDay === studyDay);

  // Measure live daily progress across the 4 complementary active-studio slots
  // using ONE authoritative ledger-backed classifier shared with ingestLedgerEvent.
  let dueProgress = 0;
  let remedyProgress = 0;
  let outputProgress = 0;
  let immersionProgress = 0;

  if (todayEvents.length > 0) {
    for (const ev of todayEvents) {
      const slot = classifyLedgerEventCommissionSlots(ev);
      dueProgress += slot.due;
      remedyProgress += slot.remedy;
      outputProgress += slot.output;
      immersionProgress += slot.immersion;
    }
  } else if (todayRollup?.commissionCounts) {
    dueProgress = todayRollup.commissionCounts.due;
    remedyProgress = todayRollup.commissionCounts.remedy;
    outputProgress = todayRollup.commissionCounts.output;
    immersionProgress = todayRollup.commissionCounts.immersion;
  } else if (todayRollup) {
    // Legacy pre-update rollup fallback when neither raw events nor commissionCounts exist yet
    dueProgress =
      todayRollup.facetCleanCounts.retention +
      todayRollup.facetCleanCounts.reading +
      todayRollup.delayedRecalls[0] +
      todayRollup.delayedRecalls[1];
    remedyProgress =
      todayRollup.facetCleanCounts.orthography +
      (todayRollup.kintsugiRecoveries ?? 0) +
      todayRollup.outcomes[3];
    outputProgress =
      todayRollup.facetCleanCounts.grammar +
      todayRollup.facetCleanCounts.transfer +
      todayRollup.byTier[3] +
      todayRollup.byTier[5];
    immersionProgress =
      todayRollup.facetCleanCounts.comprehension +
      Math.floor(todayRollup.facetCleanCounts.vocabulary / 2);
  }

  // Personalize each commission target from the learner's real gaps (ZERO Mode 2 routing!)
  const faStats = getFieldArchiveStats(save, nowMs);
  const struggling = collectUnifiedRescueCandidates(ALL_KANJI, save, [], Infinity, nowMs);
  const topTraps = getTopGrammarWeaknesses(save, 3);
  const nextRoute = recommend(save, nowMs) ?? allRoutes[0];
  const immersionReadiness = evaluateLearnerImmersionReadiness(save);
  const nextSnippet =
    (immersionReadiness.recommendedEncounterId
      ? IMMERSION_SNIPPETS.find((s) => s.id === immersionReadiness.recommendedEncounterId)
      : undefined) ??
    IMMERSION_SNIPPETS.find((s) => !save.living?.items[`${s.id}/immersion`]?.complete) ??
    IMMERSION_SNIPPETS[0];
  const beginnerVocabMode = !immersionReadiness.readyForImmersion;

  // Count active kanji due/fading (< 88% retrievability or seen < 3 times)
  let dueKanjiCount = 0;
  for (const p of Object.values(save.progress ?? {})) {
    const active = resolveActiveKanjiStability(p);
    if (!active.hasActiveEvidence || active.primaryStabilityDays === null) continue;
    const elapsedDays = active.lastActiveTestedAt > 0 ? Math.max(0, (nowMs - active.lastActiveTestedAt) / 86_400_000) : 0;
    if (elapsedDays >= active.primaryStabilityDays * 0.85) dueKanjiCount += 1;
  }

  const dueTargetLaunch: ActiveLaunchTarget =
    faStats.due >= 3
      ? { kind: 'field_archive', tab: 'study' }
      : { kind: 'mode1', stage: save.lastPlayedStage };

  const remedyTargetLaunch: ActiveLaunchTarget =
    topTraps.length > 0
      ? { kind: 'living', tab: 'grammar' }
      : struggling.length >= 3
        ? { kind: 'specialized', focusChars: struggling.slice(0, 8).map((k) => k.char) }
        : struggling.length > 0
          ? { kind: 'fude_dojo', stage: struggling[0].stage, focusChar: struggling[0].char }
          : { kind: 'fude_dojo', stage: save.lastPlayedStage };

  const commissions: DailyCommissionItem[] = [
    {
      id: 'due_consolidation',
      title: 'Spaced Consolidation',
      jpLabel: '記憶定着',
      description:
        faStats.due >= 3
          ? `Review ${targets.due} due Field Archive cards or Mode 1 kanji before decay crosses threshold.`
          : `Complete ${targets.due} active Mode 1 or Field Archive recalls to consolidate memory stability.`,
      rationale:
        faStats.due > 0 || dueKanjiCount > 0
          ? `${faStats.due} Field Archive due · ${dueKanjiCount} active kanji cooling`
          : 'Keeps long-term stability climbing without massed cramming',
      current: Math.min(targets.due, dueProgress),
      target: targets.due,
      completed: dueProgress >= targets.due,
      accentHex: '#38bdf8',
      launchTarget: dueTargetLaunch,
      launchLabel: faStats.due >= 3 ? 'Study Field Archive' : 'Open Mode 1 Forge',
    },
    {
      id: 'weakness_remediation',
      title: 'Precision Remediation',
      jpLabel: '弱点克服',
      description:
        topTraps.length > 0
          ? `Address active grammar trap (${topTraps[0].tag}) or complete ${targets.remedy} Fude/Rescue recovery reps.`
          : struggling.length >= 3
            ? `Repair ${struggling.length} flagged kanji (led by 「${struggling[0].char}」) in AI.RI Rescue Mode 2.0 (${targets.remedy} reps).`
            : struggling.length > 0
              ? `Stabilize struggling kanji 「${struggling[0].char}」 in Fude Dojo or recovery practice (${targets.remedy} reps).`
              : `Complete ${targets.remedy} KanjiVG Fude Dojo stroke drills or Grammar Lab exercises.`,
      rationale:
        topTraps.length > 0
          ? `${topTraps.length} active grammar weakness${topTraps.length > 1 ? 'es' : ''} logged`
          : struggling.length >= 3
            ? `${struggling.length} kanji flagged for AI.RI Rescue Mode 2.0`
            : struggling.length > 0
              ? `${struggling.length} kanji currently flagged for recovery`
              : 'Builds stroke-order & orthographic independence',
      current: Math.min(targets.remedy, remedyProgress),
      target: targets.remedy,
      completed: remedyProgress >= targets.remedy,
      accentHex: '#f59e0b',
      launchTarget: remedyTargetLaunch,
      launchLabel:
        topTraps.length > 0
          ? 'Open Grammar Studio'
          : struggling.length >= 3
            ? 'Launch Rescue Mode 2.0'
            : 'Enter Fude Dojo',
    },
    {
      id: 'constructive_output',
      title: 'Constructive Output',
      jpLabel: '文の構築',
      description: `Produce ${targets.output} active Japanese responses in Living Japanese (${nextRoute.title}) or Golden Forge.`,
      rationale: nextRoute
        ? `AI.RI route cue: ${nextRoute.title}`
        : 'Shifts passive recognition into independent sentence production',
      current: Math.min(targets.output, outputProgress),
      target: targets.output,
      completed: outputProgress >= targets.output,
      accentHex: '#34d399',
      launchTarget: { kind: 'living', routeId: nextRoute.id },
      launchLabel: 'Launch Living Route',
    },
    {
      id: 'immersion_harvest',
      title: beginnerVocabMode ? 'Contextual Vocabulary' : 'Immersion & Harvest',
      jpLabel: beginnerVocabMode ? '文脈語彙' : '没入と採集',
      description: beginnerVocabMode
        ? `Study ${targets.immersion} Contextual Vocabulary word sense${targets.immersion > 1 ? 's' : ''} in Living Japanese or review Field Archive cards.`
        : `Read ${targets.immersion} ${immersionReadiness.recommendedBand} Immersion encounter${targets.immersion > 1 ? 's' : ''} or harvest & review real words in Field Archive.`,
      rationale: beginnerVocabMode
        ? immersionReadiness.reason
        : immersionReadiness.recommendedEncounterTitle
          ? `Recommended (${immersionReadiness.recommendedBand}): ${immersionReadiness.recommendedEncounterTitle}`
          : nextSnippet
            ? `Next unread i+1: ${nextSnippet.title}`
            : 'Connects kanji study to real contemporary Japanese text',
      current: Math.min(targets.immersion, immersionProgress),
      target: targets.immersion,
      completed: immersionProgress >= targets.immersion,
      accentHex: '#c084fc',
      launchTarget: beginnerVocabMode
        ? { kind: 'living', tab: 'senses' }
        : { kind: 'living', snippetId: immersionReadiness.recommendedEncounterId ?? nextSnippet?.id, tab: 'immersion' },
      launchLabel: beginnerVocabMode ? 'Open Sense Studio' : 'Open i+1 Immersion',
    },
  ];

  const completedCount = commissions.filter((c) => c.completed).length;

  // Section 03: Lossless deterministic Daily EXP & Activity Feed (exact parity across raw, rollup & partial!)
  const todayHist = rituals.dailyHistory[studyDay];
  const dailyExpTarget =
    todayHist?.dailyGoalCompleted && typeof todayHist.dailyExpTarget === 'number' && todayHist.dailyExpTarget > 0
      ? todayHist.dailyExpTarget
      : targets.dailyExpTarget;
  const todayResolved = resolveDayExpAndBuckets({
    rollup: todayRollup,
    dayEvents: todayEvents,
    save,
  });
  const dailyExpSubunits =
    todayHist?.dailyGoalCompleted && typeof todayHist.dailyExpSubunits === 'number'
      ? Math.max(todayResolved.subunits, todayHist.dailyExpSubunits)
      : todayResolved.subunits;
  const dailyExp = Math.round(dailyExpSubunits / 100);
  const dailyGoalComplete =
    Boolean(todayHist?.dailyGoalCompleted) ||
    (todayResolved.exact && dailyExpSubunits >= dailyExpTarget * 100);
  const dailyExpPct = dailyGoalComplete
    ? 100
    : Math.min(99, Math.floor((dailyExpSubunits / Math.max(1, dailyExpTarget * 100)) * 100));
  const todayActivityFeed = buildReconciledActivityFeed(todayResolved.buckets, dailyExp);

  // Legacy 3-of-4 commission checklist no longer triggers new day completion; historical sealedDays stay readable
  const daySealed = dailyGoalComplete;

  // Section 03: Strict 5-Completed-Dailies Weekly Meter across ISO Monday-Sunday study week
  const weekDays = getWeekStudyDays(studyDay);
  const SHORT_WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const eventsByDay = new Map<string, LedgerEventV2[]>();
  for (const ev of uniqueActiveEvents) {
    const arr = eventsByDay.get(ev.studyDay);
    if (arr) arr.push(ev);
    else eventsByDay.set(ev.studyDay, [ev]);
  }
  const restSealSet = new Set(rituals.restSealDays);

  const weekDaysBreakdown: WeeklyDayStatus[] = weekDays.map((d, idx) => {
    const dayEvs = eventsByDay.get(d) ?? [];
    const dayRoll = save.ledger?.rollups?.[d];
    const dHist = rituals.dailyHistory[d];
    const dTarget =
      dHist?.dailyGoalCompleted && typeof dHist.dailyExpTarget === 'number' && dHist.dailyExpTarget > 0
        ? dHist.dailyExpTarget
        : targets.dailyExpTarget;

    const resolved =
      d === studyDay
        ? todayResolved
        : resolveDayExpAndBuckets({ rollup: dayRoll, dayEvents: dayEvs, save });
    const effSubunits =
      dHist?.dailyGoalCompleted && typeof dHist.dailyExpSubunits === 'number'
        ? Math.max(resolved.subunits, dHist.dailyExpSubunits)
        : resolved.subunits;
    const dExp = Math.round(effSubunits / 100);
    // Strict Section 03 invariant: ONLY genuine Daily EXP >= dailyExpTarget (or locked dailyGoalCompleted) qualifies!
    // Legacy 3-of-4 sealedDays and Rest Seals NEVER count as weekly completion evidence.
    const goalDone =
      Boolean(dHist?.dailyGoalCompleted) ||
      (resolved.exact && effSubunits >= dTarget * 100);
    const dPct = goalDone
      ? 100
      : Math.min(99, Math.floor((effSubunits / Math.max(1, dTarget * 100)) * 100));
    const active = effSubunits > 0 || isDayActive(save, d);
    return {
      day: d,
      shortLabel: SHORT_WEEKDAYS[idx] ?? d.slice(8),
      dailyExp: dExp,
      dailyExpTarget: dTarget,
      dailyExpPct: dPct,
      goalComplete: goalDone,
      expProvenance: resolved.exact ? 'exact' : 'legacy_estimate',
      active,
      isToday: d === studyDay,
      hasRestSeal: restSealSet.has(d),
    };
  });

  const weekActiveDays = weekDaysBreakdown.filter((d) => d.active).length;
  const completedDaysInWeek = weekDaysBreakdown.filter((d) => d.goalComplete).length;
  const weeklyDailyGoalsTarget = WEEKLY_DAILY_GOALS_TARGET;
  const weeklyDailyGoalsCompleted = Math.min(weeklyDailyGoalsTarget, completedDaysInWeek);
  const weeklyPct = Math.round((weeklyDailyGoalsCompleted / weeklyDailyGoalsTarget) * 100);
  const weeklyGoalComplete = completedDaysInWeek >= weeklyDailyGoalsTarget;
  // Informational weekly EXP: each day capped at its daily target, overall capped at 5-day target
  const weeklyExpTarget = targets.dailyExpTarget * weeklyDailyGoalsTarget;
  const weeklyExp = Math.min(
    weeklyExpTarget,
    weekDaysBreakdown.reduce((sum, d) => sum + Math.min(d.dailyExpTarget, d.dailyExp), 0)
  );
  const weeklyBonusAwarded = Boolean(
    rituals.weeklyBonusAwardedWeeks?.includes(weekKey) || rituals.weeklyBonusRecords?.[weekKey]
  );

  // Build diverse, strictly optional Activity Options tailored to learner readiness (no forced advanced immersion!)
  const activityOptions: ActivityFeedOption[] = [
    {
      id: 'opt_mode1',
      title: 'Kanji Recognition & Typing Recall',
      jpLabel: '漢字鍛錬',
      difficulty: 'Beginner',
      expRateLabel: '+4–9 EXP / card',
      paceNote: 'Guided or Adaptive · Typing Bar 2.0 fills faster',
      description: 'Practice kanji meanings, kun/on readings, and open Japanese recall at your own pace.',
      accentHex: '#38bdf8',
      beginnerFriendly: true,
      launchTarget: { kind: 'mode1', stage: save.lastPlayedStage },
      launchLabel: 'Play Mode 1',
    },
    {
      id: 'opt_fude',
      title: 'Fude Stroke Practice & Blind Exam',
      jpLabel: '筆道場',
      difficulty: 'Standard',
      expRateLabel: '+8–14 EXP / kanji',
      paceNote: 'Guided/Ghost drill or high-EXP Blind Exam',
      description: 'Write kanji naturally by hand; Blind recall awards extra Daily EXP and Sumi mastery.',
      accentHex: '#fb7185',
      beginnerFriendly: true,
      launchTarget: { kind: 'fude_dojo', stage: save.lastPlayedStage },
      launchLabel: 'Enter Fude Dojo',
    },
    beginnerVocabMode
      ? {
          id: 'opt_living_vocab',
          title: 'Contextual Vocabulary & Guided Routes',
          jpLabel: '文脈語彙',
          difficulty: 'Beginner',
          expRateLabel: '+8 EXP / exercise',
          paceNote: `Beginner-friendly · ${nextRoute.title}`,
          description: 'Learn natural everyday Japanese expressions, senses, and guided dialogue steps.',
          accentHex: '#34d399',
          beginnerFriendly: true,
          launchTarget: { kind: 'living', routeId: nextRoute.id },
          launchLabel: 'Open Living Studio',
        }
      : {
          id: 'opt_living_immersion',
          title: 'Japanese Immersion & Audio Transfer',
          jpLabel: '実践読解',
          difficulty: 'Challenging',
          expRateLabel: '+11 EXP / exercise',
          paceNote: `${immersionReadiness.recommendedBand} · Fills meter fast`,
          description: 'Read Japanese-first stories, train listening comprehension, and practice AI.RI conversation transfer.',
          accentHex: '#c084fc',
          beginnerFriendly: false,
          launchTarget: {
            kind: 'living',
            snippetId: immersionReadiness.recommendedEncounterId ?? nextSnippet?.id,
            tab: 'immersion',
          },
          launchLabel: 'Open Immersion',
        },
    faStats.due > 0
      ? {
          id: 'opt_archive',
          title: 'Field Archive SRS Review',
          jpLabel: '採集帳',
          difficulty: 'Standard',
          expRateLabel: '+5 EXP / review',
          paceNote: `${faStats.due} due card${faStats.due === 1 ? '' : 's'} ready`,
          description: 'Review words you harvested from real Japanese context before memory cools.',
          accentHex: '#60a5fa',
          beginnerFriendly: true,
          launchTarget: { kind: 'field_archive', tab: 'study' },
          launchLabel: 'Review Archive',
        }
      : {
          id: 'opt_grammar',
          title: 'Conjugation & Grammar Lab',
          jpLabel: '活用道場',
          difficulty: 'Standard',
          expRateLabel: '+8–11 EXP / drill',
          paceNote: topTraps.length > 0 ? `Focus trap: ${topTraps[0].tag}` : 'Practical verbs, particles & syntax',
          description: 'Drill real Japanese verb/adjective conjugations, transformations, and sentence structure.',
          accentHex: '#a78bfa',
          beginnerFriendly: true,
          launchTarget: { kind: 'living', tab: 'grammar' },
          launchLabel: 'Open Grammar Lab',
        },
    struggling.length >= 1
      ? {
          id: 'opt_rescue',
          title: 'AI.RI Rescue Mode 2.0',
          jpLabel: '金継ぎ修復',
          difficulty: 'High Challenge',
          expRateLabel: '+9–11 EXP / rescue',
          paceNote: `${struggling.length} struggling kanji flagged`,
          description: 'Repair shaky kanji in real context for high Daily EXP and genuine Eclipse recovery.',
          accentHex: '#f59e0b',
          beginnerFriendly: false,
          launchTarget:
            struggling.length >= 3
              ? { kind: 'specialized', focusChars: struggling.slice(0, 8).map((k) => k.char) }
              : { kind: 'fude_dojo', stage: struggling[0].stage, focusChar: struggling[0].char },
          launchLabel: struggling.length >= 3 ? 'Launch Rescue 2.0' : 'Drill Struggling Kanji',
        }
      : {
          id: 'opt_kiwami',
          title: 'Kiwami Synthesis Gauntlet',
          jpLabel: '極み試練',
          difficulty: 'High Challenge',
          expRateLabel: '+12 EXP / card',
          paceNote: 'Highest difficulty · Fastest meter fill',
          description: 'Test cross-skill mastery under pressure for the fastest Daily EXP gain.',
          accentHex: '#e879f9',
          beginnerFriendly: false,
          launchTarget: { kind: 'mode3', stage: save.lastPlayedStage },
          launchLabel: 'Challenge Kiwami',
        },
  ];

  const weeklySynthesisUnlocked = weekActiveDays >= 4;
  const weeklySynthesisCompleted = Boolean(rituals.weeklySynthesis[weekKey]);

  const yesterday = addStudyDays(studyDay, -1);
  const missedYesterdayCanSeal =
    rituals.restSeals > 0 &&
    !isDayActive(save, yesterday) &&
    !rituals.restSealDays.includes(yesterday) &&
    isDayActive(save, addStudyDays(studyDay, -2))
      ? yesterday
      : null;

  return {
    studyDay,
    weekKey,
    rolloverHour,
    workloadTier: tier,
    dailyExp,
    dailyExpSubunits,
    dailyExpTarget,
    dailyExpPct,
    dailyGoalComplete,
    weeklyExp,
    weeklyExpTarget,
    weeklyDailyGoalsCompleted,
    weeklyDailyGoalsTarget,
    weeklyPct,
    weeklyGoalComplete,
    weeklyBonusAwarded,
    weeklyBonusXp: WEEKLY_FIVE_DAY_BONUS_XP,
    weekDaysBreakdown,
    todayActivityFeed,
    activityOptions,
    commissions,
    completedCount,
    requiredToSeal: 3,
    daySealed,
    todayActiveSec: todayRollup?.activeSec ?? 0,
    todayPrompts: todayRollup?.promptsTotal ?? 0,
    weekActiveDays,
    weeklySynthesisUnlocked,
    weeklySynthesisCompleted,
    restSeals: rituals.restSeals,
    maxRestSeals: 3,
    cadenceStreakDays: computeForgivingCadenceStreak(save, studyDay),
    missedYesterdayCanSeal,
  };
}

/**
 * Pure save reducer synchronizing sealed days and 4-active-day Rest Seal awards
 * without deleting or mutating any historical ledger records.
 */
export function syncRitualMilestones(
  save: PlayerSaveData,
  allEvents: readonly LedgerEventV2[] = [],
  nowMs: number = Date.now()
): PlayerSaveData {
  const snap = evaluateDailyRituals(save, allEvents, nowMs);
  const prev = getRitualState(save);
  let changed = false;

  const completedIds = snap.commissions.filter((c) => c.completed).map((c) => c.id);
  const nextDailyHistory = { ...prev.dailyHistory };
  const nextSealedDays = [...prev.sealedDays];

  // Lock every qualifying completed study day in the current ISO week so later workload preset changes
  // never retroactively un-complete past completed days or allow double-crediting the same day.
  for (const wd of snap.weekDaysBreakdown) {
    const existing = nextDailyHistory[wd.day];
    if (wd.goalComplete && !existing?.dailyGoalCompleted) {
      const targetLocked = existing?.dailyExpTarget ?? wd.dailyExpTarget;
      const subunitsLocked = wd.day === snap.studyDay ? snap.dailyExpSubunits : wd.dailyExp * 100;
      nextDailyHistory[wd.day] = {
        day: wd.day,
        tier: existing?.tier ?? snap.workloadTier,
        completedIds: wd.day === snap.studyDay ? completedIds : (existing?.completedIds ?? []),
        sealed: true,
        sealedAt: existing?.sealedAt ?? nowMs,
        dailyExpTarget: targetLocked,
        dailyExpSubunits: Math.max(existing?.dailyExpSubunits ?? 0, subunitsLocked),
        dailyGoalCompleted: true,
        dailyGoalCompletedAt: existing?.dailyGoalCompletedAt ?? nowMs,
        ...(existing?.legacyCommissionSealed ? { legacyCommissionSealed: true } : {}),
      };
      if (!nextSealedDays.includes(wd.day)) {
        nextSealedDays.push(wd.day);
        nextSealedDays.sort();
      }
      changed = true;
    }
  }

  // Keep today's dailyHistory metadata updated without prematurely marking dailyGoalCompleted
  const prevToday = nextDailyHistory[snap.studyDay];
  const todayChanged =
    !prevToday ||
    prevToday.completedIds.length !== completedIds.length ||
    prevToday.tier !== snap.workloadTier ||
    (prevToday.dailyExpSubunits ?? 0) !== snap.dailyExpSubunits;
  if (todayChanged) {
    nextDailyHistory[snap.studyDay] = {
      day: snap.studyDay,
      tier: prevToday?.dailyGoalCompleted ? prevToday.tier : snap.workloadTier,
      completedIds,
      sealed: Boolean(prevToday?.sealed || snap.dailyGoalComplete),
      ...(prevToday?.sealedAt || snap.dailyGoalComplete
        ? { sealedAt: prevToday?.sealedAt ?? nowMs }
        : {}),
      dailyExpTarget: prevToday?.dailyGoalCompleted && prevToday.dailyExpTarget
        ? prevToday.dailyExpTarget
        : snap.dailyExpTarget,
      dailyExpSubunits: Math.max(prevToday?.dailyExpSubunits ?? 0, snap.dailyExpSubunits),
      ...(prevToday?.dailyGoalCompleted || snap.dailyGoalComplete
        ? {
            dailyGoalCompleted: true,
            dailyGoalCompletedAt: prevToday?.dailyGoalCompletedAt ?? nowMs,
          }
        : {}),
      ...(prevToday?.legacyCommissionSealed ? { legacyCommissionSealed: true } : {}),
    };
    changed = true;
  }

  // Preserve 4-active-day forgiving Rest Seal independently of 5-daily weekly bonus
  let nextRestSeals = prev.restSeals;
  const nextAwardedWeeks = [...prev.restSealAwardedWeeks];
  if (snap.weekActiveDays >= 4 && !nextAwardedWeeks.includes(snap.weekKey)) {
    nextAwardedWeeks.push(snap.weekKey);
    nextAwardedWeeks.sort();
    nextRestSeals = Math.min(3, nextRestSeals + 1);
    changed = true;
  }

  // Strict idempotent 5-daily Weekly Completion Bonus: max ONE award per (profileId, weekKey)!
  const nextWeeklyBonusWeeks = [...(prev.weeklyBonusAwardedWeeks ?? [])];
  const nextWeeklyBonusRecords = { ...(prev.weeklyBonusRecords ?? {}) };
  let bonusXpDelta = 0;
  if (
    snap.weeklyGoalComplete &&
    !nextWeeklyBonusWeeks.includes(snap.weekKey) &&
    !nextWeeklyBonusRecords[snap.weekKey]
  ) {
    const qualifyingDays = snap.weekDaysBreakdown
      .filter((d) => d.goalComplete)
      .map((d) => d.day)
      .sort()
      .slice(0, WEEKLY_DAILY_GOALS_TARGET);
    nextWeeklyBonusWeeks.push(snap.weekKey);
    nextWeeklyBonusWeeks.sort();
    nextWeeklyBonusRecords[snap.weekKey] = {
      weekKey: snap.weekKey,
      profileId: save.profileMeta?.profileId ?? 'local',
      qualifyingDays,
      awardedAt: nowMs,
      xpBonus: WEEKLY_FIVE_DAY_BONUS_XP,
    };
    bonusXpDelta = WEEKLY_FIVE_DAY_BONUS_XP;
    changed = true;
  }

  if (!changed) return save;

  return {
    ...save,
    totalXp: save.totalXp + bonusXpDelta,
    rituals: {
      ...prev,
      restSeals: nextRestSeals,
      restSealAwardedWeeks: nextAwardedWeeks,
      sealedDays: nextSealedDays,
      dailyHistory: nextDailyHistory,
      weeklyBonusAwardedWeeks: nextWeeklyBonusWeeks,
      weeklyBonusRecords: nextWeeklyBonusRecords,
    },
  };
}

export function setRitualWorkloadTier(
  save: PlayerSaveData,
  tier: RitualWorkloadTier
): PlayerSaveData {
  const prev = getRitualState(save);
  if (prev.workloadTier === tier) return save;
  return {
    ...save,
    rituals: { ...prev, workloadTier: tier },
  };
}

/**
 * Applies a Rest Seal (休息の印) to a missed studyDay so cadence stays unbroken
 * while explicitly preserving zero fake study minutes or prompts in the Ledger.
 */
export function applyRestSealToDay(
  save: PlayerSaveData,
  targetStudyDay: string
): PlayerSaveData {
  const prev = getRitualState(save);
  if (prev.restSeals <= 0) return save;
  if (prev.restSealDays.includes(targetStudyDay)) return save;
  if (isDayActive(save, targetStudyDay)) return save;

  return {
    ...save,
    rituals: {
      ...prev,
      restSeals: Math.max(0, prev.restSeals - 1),
      restSealDays: [...prev.restSealDays, targetStudyDay].sort(),
    },
  };
}

/**
 * Builds an interactive Monday-to-Sunday monthly Journey Calendar (`YYYY-MM`)
 * stamped with semantic glyphs, real active study time, and provenance markers.
 */
export function buildJourneyCalendarMonth(
  save: PlayerSaveData,
  monthKey: string,
  nowMs: number = Date.now()
): JourneyCalendarMonth {
  const rolloverHour = clampRolloverHour(save.profileMeta?.rolloverHour ?? DEFAULT_ROLLOVER_HOUR);
  const todayKey = computeStudyDayKey(nowMs, getLocalTzOffsetMin(nowMs), rolloverHour);
  const rituals = getRitualState(save);
  const sealedSet = new Set(rituals.sealedDays);
  const restSet = new Set(rituals.restSealDays);

  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr) || new Date(nowMs).getFullYear();
  const month = Number(mStr) || new Date(nowMs).getMonth() + 1;
  const firstDayKey = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-01`;
  const firstDt = new Date(Date.UTC(year, month - 1, 1));
  const firstWeekdayMon = (firstDt.getUTCDay() + 6) % 7; // Mon=0..Sun=6
  const startGridDay = addStudyDays(firstDayKey, -firstWeekdayMon);

  const label = new Date(Date.UTC(year, month - 1, 15)).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const cells: JourneyCalendarCell[] = [];
  let activeDaysCount = 0;
  let sealedDaysCount = 0;
  let restSealDaysCount = 0;
  let totalActiveSec = 0;
  let totalPrompts = 0;

  const defaultDailyTarget = WORKLOAD_TARGETS[rituals.workloadTier].dailyExpTarget;

  for (let i = 0; i < 42; i++) {
    const day = addStudyDays(startGridDay, i);
    const inCurrentMonth = day.startsWith(`${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`);
    const rollup = save.ledger?.rollups?.[day] ?? null;
    const activeSec = rollup?.activeSec ?? 0;
    const promptsTotal = rollup?.promptsTotal ?? 0;
    const dHist = rituals.dailyHistory[day];
    const dTarget =
      dHist?.dailyGoalCompleted && dHist.dailyExpTarget ? dHist.dailyExpTarget : defaultDailyTarget;
    const sealed =
      Boolean(dHist?.dailyGoalCompleted) ||
      Boolean(rollup?.dailyExpVersion === 1 && (rollup.dailyExpSubunits ?? 0) >= dTarget * 100);
    const hasRestSeal = restSet.has(day);
    const mask = rollup?.arenasMask ?? 0;

    const glyphs: string[] = [];
    if (mask & ((1 << 0) | (1 << 1))) glyphs.push('金'); // Mode 1 / Golden Forge
    if (mask & (1 << 4)) glyphs.push('墨'); // Mode 4 Fude
    if (mask & ((1 << 6) | (1 << 7) | (1 << 8) | (1 << 9))) glyphs.push('話'); // Living Japanese
    if (mask & (1 << 10)) glyphs.push('採'); // Field Archive
    if (mask & (1 << 3)) glyphs.push('極'); // Kiwami
    if (hasRestSeal) glyphs.push('休'); // Rest Seal

    const densityLevel: 0 | 1 | 2 | 3 | 4 =
      promptsTotal === 0 && activeSec === 0
        ? 0
        : promptsTotal >= 45 || activeSec >= 1500
          ? 4
          : promptsTotal >= 20 || activeSec >= 720
            ? 3
            : promptsTotal >= 8 || activeSec >= 240
              ? 2
              : 1;

    if (inCurrentMonth) {
      if (promptsTotal > 0 || activeSec > 0) activeDaysCount += 1;
      if (sealed) sealedDaysCount += 1;
      if (hasRestSeal) restSealDaysCount += 1;
      totalActiveSec += activeSec;
      totalPrompts += promptsTotal;
    }

    cells.push({
      day,
      dayOfMonth: Number(day.slice(8, 10)),
      inCurrentMonth,
      isToday: day === todayKey,
      isFuture: day > todayKey,
      activeSec,
      promptsTotal,
      cleanCount: rollup?.outcomes[0] ?? 0,
      assistedCount: rollup?.outcomes[1] ?? 0,
      failedCount: rollup?.outcomes[2] ?? 0,
      sealed,
      hasRestSeal,
      provenance: rollup ? rollup.provenance : 'empty',
      densityLevel,
      glyphs: glyphs.slice(0, 3),
      rollup,
    });
  }

  return {
    monthKey,
    label,
    cells,
    activeDaysCount,
    sealedDaysCount,
    restSealDaysCount,
    totalActiveSec,
    totalPrompts,
  };
}

/**
 * Generates an adaptive 4-prompt cross-skill AI.RI Weekly Synthesis Vignette drawn strictly
 * from active kanji, Field Archive entries, and Living Japanese routes.
 */
export function buildWeeklySynthesisDeck(save: PlayerSaveData): WeeklySynthesisPrompt[] {
  const prompts: WeeklySynthesisPrompt[] = [];

  // 1-2. Active practiced kanji meaning & reading probes
  const activeKanji = Object.values(save.progress ?? {})
    .filter((p) => resolveActiveKanjiStability(p).hasActiveEvidence && KANJI_BY_CHAR[p.char])
    .sort((a, b) => (a.mode1FsrsStabilityDays ?? 1) - (b.mode1FsrsStabilityDays ?? 1));

  const fallbackKanji = ALL_KANJI.slice(0, 6);
  const k1 = activeKanji[0] ? KANJI_BY_CHAR[activeKanji[0].char] : fallbackKanji[0];
  const k2 = activeKanji[1] ? KANJI_BY_CHAR[activeKanji[1].char] : fallbackKanji[1];

  const distractorMeanings = (target: string) => {
    const pool = ALL_KANJI.filter((k) => k.meaning !== target).slice(0, 12).map((k) => k.meaning);
    return [target, pool[2] ?? 'mountain', pool[5] ?? 'water', pool[8] ?? 'person'].sort();
  };

  prompts.push({
    id: `ws_meaning_${k1.char}`,
    kind: 'kanji_meaning',
    promptLabel: 'Cross-Skill Synthesis · Core Meaning',
    japanese: k1.char,
    hint: `Stage ${k1.stage} · ${k1.strokes} strokes`,
    choices: distractorMeanings(k1.meaning),
    correctChoice: k1.meaning,
    skillUri: `kanji:${k1.char}`,
    explanationEn: `「${k1.char}」 carries the core meaning "${k1.meaning}".`,
  });

  const k2Reading = (k2.kun[0] ?? k2.on[0] ?? 'いち').replace(/[.・()（）]/g, '');
  const readingDistractors = ['えき', 'やま', 'かわ', 'みち', 'ほん', 'ひと'].filter((r) => r !== k2Reading);
  prompts.push({
    id: `ws_reading_${k2.char}`,
    kind: 'kanji_reading',
    promptLabel: 'Cross-Skill Synthesis · Authentic Reading',
    japanese: k2.char,
    hint: `Meaning: ${k2.meaning}`,
    choices: [k2Reading, readingDistractors[0], readingDistractors[1], readingDistractors[2]].sort(),
    correctChoice: k2Reading,
    skillUri: `kanji:${k2.char}`,
    explanationEn: `「${k2.char}」 (${k2.meaning}) reads as 「${k2Reading}」.`,
  });

  // 3. Field Archive word or Living Route expression
  const faEntry = (save.fieldArchive?.entries ?? []).find((e) => !e.deletedAt);
  if (faEntry) {
    const mPool = ['deadline', 'schedule change', 'quiet reflection', 'station exit'].filter(
      (m) => m.toLowerCase() !== faEntry.meaning.toLowerCase()
    );
    prompts.push({
      id: `ws_fa_${faEntry.id}`,
      kind: 'field_word',
      promptLabel: 'Field Archive Recall',
      japanese: faEntry.surface,
      hint: `Collected from ${faEntry.sourceTag} · ${faEntry.reading}`,
      choices: [faEntry.meaning, mPool[0], mPool[1], mPool[2]].sort(),
      correctChoice: faEntry.meaning,
      skillUri: `fa:${faEntry.id}`,
      explanationEn: `「${faEntry.surface}」 (${faEntry.reading}) means "${faEntry.meaning}".`,
    });
  } else {
    const r0 = allRoutes[0];
    const r0Jp = modelText(r0);
    prompts.push({
      id: `ws_living_${r0.id}`,
      kind: 'living_phrase',
      promptLabel: 'Living Situational Intent',
      japanese: r0Jp,
      hint: `Route · ${r0.title}`,
      choices: [r0.gloss, 'Ask when the train departs', 'Order two iced coffees', 'Decline a meeting politely'].sort(),
      correctChoice: r0.gloss,
      skillUri: `living:route:${r0.id}`,
      explanationEn: `「${r0Jp}」 expresses "${r0.gloss}".`,
    });
  }

  // 4. Living pragmatic route synthesis
  const targetRoute = allRoutes[2] ?? allRoutes[0];
  const targetRouteJp = modelText(targetRoute);
  prompts.push({
    id: `ws_living_pragmatic_${targetRoute.id}`,
    kind: 'living_phrase',
    promptLabel: 'Pragmatic Transfer Check',
    japanese: targetRouteJp,
    hint: `Route · ${targetRoute.title}`,
    choices: [
      targetRoute.gloss,
      'Ask how much an item costs',
      'Apologize for arriving ten minutes late',
      'Check whether the store is open',
    ].sort(),
    correctChoice: targetRoute.gloss,
    skillUri: `living:route:${targetRoute.id}`,
    explanationEn: `「${targetRouteJp}」 fits "${targetRoute.gloss}".`,
  });

  return prompts;
}

export function recordWeeklySynthesisCompletion(
  save: PlayerSaveData,
  params: { passedCount: number; totalCount: number; nowMs?: number }
): { save: PlayerSaveData; record: WeeklySynthesisRecord } {
  const now = params.nowMs ?? Date.now();
  const rolloverHour = clampRolloverHour(save.profileMeta?.rolloverHour ?? DEFAULT_ROLLOVER_HOUR);
  const studyDay = computeStudyDayKey(now, getLocalTzOffsetMin(now), rolloverHour);
  const weekKey = studyDayToIsoWeekKey(studyDay);
  const scorePct = params.totalCount > 0 ? Math.round((params.passedCount / params.totalCount) * 100) : 0;

  const airiLineJp =
    scorePct >= 90
      ? '今週の統合確認、見事。記憶の芯が、確実に太くなっている。'
      : scorePct >= 65
        ? '今週の統合記録を完了した。揺らいだ項目は、来週の初めに拾い直そう。'
        : '確認終了。見落としが可視化されたなら、今週の収穫としては十分。';

  const airiLineEn =
    scorePct >= 90
      ? `Weekly synthesis verified at ${params.passedCount}/${params.totalCount} (${scorePct}%). Retention across your active disciplines is holding steady.`
      : scorePct >= 65
        ? `Weekly synthesis logged at ${params.passedCount}/${params.totalCount} (${scorePct}%). The items that wobbled are already prioritized for next week.`
        : `Weekly synthesis logged at ${params.passedCount}/${params.totalCount} (${scorePct}%). Exposing fragile links now prevents silent forgetting later.`;

  const record: WeeklySynthesisRecord = {
    weekKey,
    completedAt: now,
    passedCount: params.passedCount,
    totalCount: params.totalCount,
    scorePct,
    airiLineJp,
    airiLineEn,
  };

  const prevRituals = getRitualState(save);
  const prevWaymarks = save.waymarks?.schema === 1
    ? save.waymarks
    : { schema: 1 as const, claimed: {}, breakthroughMemories: [] };

  const memoryId = `mem_synthesis_${weekKey}`;
  const nextMemories = prevWaymarks.breakthroughMemories.some((m) => m.id === memoryId)
    ? prevWaymarks.breakthroughMemories
    : [
        {
          id: memoryId,
          createdAt: now,
          studyDay,
          kind: 'weekly_synthesis' as const,
          title: `Weekly Synthesis · ${weekKey}`,
          jpTitle: '週次統合確認',
          airiJp: airiLineJp,
          airiEn: airiLineEn,
          evidenceSummary: `${params.passedCount}/${params.totalCount} cross-skill items verified`,
          relatedUris: [],
        },
        ...prevWaymarks.breakthroughMemories,
      ];

  return {
    record,
    save: {
      ...save,
      rituals: {
        ...prevRituals,
        weeklySynthesis: {
          ...prevRituals.weeklySynthesis,
          [weekKey]: record,
        },
      },
      waymarks: {
        ...prevWaymarks,
        breakthroughMemories: nextMemories,
      },
    },
  };
}
