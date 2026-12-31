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
  classifyLedgerEventCommissionSlots,
  isDeprecatedLegacyArena,
  resolveActiveKanjiStability,
} from './learningLedger';
import { getTopGrammarWeaknesses, modelText, recommend } from './livingJapanese';
import { evaluateLearnerImmersionReadiness } from './livingImmersion';
import { collectUnifiedRescueCandidates } from './specializedSmartEngine';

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
  { label: string; estMinutes: string; due: number; remedy: number; output: number; immersion: number }
> = {
  light: {
    label: 'Light',
    estMinutes: '5-8 min',
    due: 4,
    remedy: 2,
    output: 2,
    immersion: 1,
  },
  standard: {
    label: 'Standard',
    estMinutes: '12-18 min',
    due: 8,
    remedy: 4,
    output: 3,
    immersion: 2,
  },
  deep: {
    label: 'Deep',
    estMinutes: '25-35 min',
    due: 15,
    remedy: 8,
    output: 5,
    immersion: 3,
  },
};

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
  const todayEvents = allEvents.filter(
    (e) => e.studyDay === studyDay && !isDeprecatedLegacyArena(e.arena)
  );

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
  const daySealed = completedCount >= 3 || rituals.sealedDays.includes(studyDay);

  const weekDays = getWeekStudyDays(studyDay);
  const weekActiveDays = weekDays.filter((d) => isDayActive(save, d)).length;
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
  const prevHist = prev.dailyHistory[snap.studyDay];
  const nextSealedDays = [...prev.sealedDays];
  if (snap.completedCount >= 3 && !nextSealedDays.includes(snap.studyDay)) {
    nextSealedDays.push(snap.studyDay);
    nextSealedDays.sort();
    changed = true;
  }

  let nextRestSeals = prev.restSeals;
  const nextAwardedWeeks = [...prev.restSealAwardedWeeks];
  if (snap.weekActiveDays >= 4 && !nextAwardedWeeks.includes(snap.weekKey)) {
    nextAwardedWeeks.push(snap.weekKey);
    nextAwardedWeeks.sort();
    nextRestSeals = Math.min(3, nextRestSeals + 1);
    changed = true;
  }

  const histChanged =
    !prevHist ||
    prevHist.completedIds.length !== completedIds.length ||
    prevHist.sealed !== snap.daySealed ||
    prevHist.tier !== snap.workloadTier;

  if (!changed && !histChanged) return save;

  return {
    ...save,
    rituals: {
      ...prev,
      restSeals: nextRestSeals,
      restSealAwardedWeeks: nextAwardedWeeks,
      sealedDays: nextSealedDays,
      dailyHistory: {
        ...prev.dailyHistory,
        [snap.studyDay]: {
          day: snap.studyDay,
          tier: snap.workloadTier,
          completedIds,
          sealed: snap.daySealed,
          ...(snap.daySealed ? { sealedAt: prevHist?.sealedAt ?? nowMs } : {}),
        },
      },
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

  for (let i = 0; i < 42; i++) {
    const day = addStudyDays(startGridDay, i);
    const inCurrentMonth = day.startsWith(`${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`);
    const rollup = save.ledger?.rollups?.[day] ?? null;
    const activeSec = rollup?.activeSec ?? 0;
    const promptsTotal = rollup?.promptsTotal ?? 0;
    const sealed = sealedSet.has(day);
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
