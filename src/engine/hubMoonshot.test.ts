import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  buildHourlyStudyHeatmap,
  buildStudyHeatmapRangeModel,
  HOURLY_HEATMAP_PALETTE,
  skylineBarHeight,
  skylineCamera,
  skylineProject,
  skylineRiseAt,
} from './hourlyHeatmapEngine';
import {
  ARENA_IDENTITY_PALETTE,
  buildHubArenaCardsModel,
  countDueActiveKanji,
} from './hubArenaIntelligence';
import { evaluateDailyRituals } from './ritualEngine';
import { computeStudyDayKey, DEFAULT_ROLLOVER_HOUR, getLocalTzOffsetMin } from './hlcClock';
import { createEmptySaveData } from './storage';
import { ALL_KANJI, KANJI_BY_STAGE } from '../data/kanjiCatalog';
import { CONJUGATION_CURRICULUM_MODULES } from '../data/livingConjugationCurriculum';
import { LIVING_SENSE_LEXICON } from '../data/livingSenseLexicon';
import { allRoutes as LIVING_ROUTES } from '../data/livingPlans';
import type { DailyLedgerRollupV2, LedgerEventV2 } from '../types/lifelongProfile';

function makeEvent(overrides: Partial<LedgerEventV2> & { ts: number }): LedgerEventV2 {
  const uid = overrides.eventUid ?? `ev_${overrides.ts}_${Math.random().toString(36).slice(2, 7)}`;
  return {
    v: 2,
    eventUid: uid,
    deviceId: 'dev_test',
    deviceSeq: 1,
    sessionId: 'sess_test',
    attemptIndexInSession: 0,
    attemptNumberOnItem: 1,
    hlc: `${String(overrides.ts).padStart(15, '0')}:00000:dev_test`,
    tzMin: -300,
    studyDay: '2027-01-02',
    arena: 'mode1_forge',
    contentRevision: 1,
    engineVersion: 'kurogane-cog@2.2',
    hypothesisVersion: 'hyp-hyperbolic-w1-bounded@1',
    modality: 'mcq_k',
    tier: 'E2_RECOGNITION',
    outcome: 'clean',
    wrongAttempts: 0,
    aidsUsed: [],
    primaryUri: 'kanji:日',
    skillUris: ['kanji:日'],
    facets: [{ facet: 'reading', uri: 'kanji:日' }],
    activeMs: 2500,
    elapsedMs: 2500,
    timingProvenance: 'measured_fg',
    ...overrides,
  };
}

// =============================================================================
// 1. 2D HOURLY HEATMAP: EMPTY, CROSS-MIDNIGHT, DEDUP, DEPRECATED, MISSING DATA
// =============================================================================

test('Hourly Heatmap: empty profile produces zero fabricated cells and 5 local days ending with Today', () => {
  // 2027-01-02 15:30 local time (UTC-5 = -300 min => 20:30Z)
  const nowMs = Date.parse('2027-01-02T20:30:00.000Z');
  const model = buildHourlyStudyHeatmap({
    ledgerEvents: [],
    dailyRollups: {},
    nowMs,
    daysCount: 5,
    tzOffsetMin: -300,
  });

  assert.equal(model.rows.length, 5);
  assert.equal(model.rows[4].label, 'Today');
  assert.equal(model.rows[4].isToday, true);
  assert.equal(model.rows[4].dayKey, '2027-01-02');
  assert.equal(model.rows[0].dayKey, '2026-12-29');
  assert.equal(model.totalEvents, 0);
  assert.equal(model.activeHoursCount, 0);
  assert.equal(model.hasAnyMissingHourlyData, false);
  for (const row of model.rows) {
    assert.equal(row.cells.length, 24);
    assert.equal(row.missingHourlyTimestamps, false);
    for (const cell of row.cells) {
      assert.equal(cell.count, 0);
      assert.equal(cell.level, 0);
    }
  }
  assert.equal(HOURLY_HEATMAP_PALETTE.length, 5);
});

test('Hourly Heatmap: aggregates accurately across local midnight, deduplicates eventUid/dedupNonce, and ignores deprecated mode2_story', () => {
  // Explicit EST (UTC-5 = -300 min)
  // Now: 2027-01-02 14:00 EST => 2027-01-02T19:00:00Z
  const nowMs = Date.parse('2027-01-02T19:00:00.000Z');
  // 2027-01-01 23:55 EST => 2027-01-02T04:55:00Z (yesterday hour 23!)
  const beforeMidnight = Date.parse('2027-01-02T04:55:00.000Z');
  // 2027-01-02 00:05 EST => 2027-01-02T05:05:00Z (today hour 0!)
  const afterMidnight = Date.parse('2027-01-02T05:05:00.000Z');
  // 2027-01-02 13:15 EST => 2027-01-02T18:15:00Z (today hour 13!)
  const afternoon = Date.parse('2027-01-02T18:15:00.000Z');

  const events: LedgerEventV2[] = [
    makeEvent({ eventUid: 'u1', ts: beforeMidnight, arena: 'mode1_forge' }),
    makeEvent({ eventUid: 'u1', ts: beforeMidnight, arena: 'mode1_forge' }), // dup eventUid
    makeEvent({ eventUid: 'u2', dedupNonce: 'n1', ts: afterMidnight, arena: 'mode4_fude' }),
    makeEvent({ eventUid: 'u3', dedupNonce: 'n1', ts: afterMidnight, arena: 'mode4_fude' }), // dup nonce
    makeEvent({ eventUid: 'u4', ts: afternoon, arena: 'living_route' }),
    makeEvent({ eventUid: 'u5', ts: afternoon + 5000, arena: 'mode1_golden_recall' }),
    makeEvent({ eventUid: 'u6', ts: afternoon + 9000, arena: 'mode2_story' }), // deprecated, excluded
  ];

  const model = buildHourlyStudyHeatmap({
    ledgerEvents: events,
    nowMs,
    daysCount: 5,
    tzOffsetMin: -300,
  });

  const yesterdayRow = model.rows[3];
  const todayRow = model.rows[4];
  assert.equal(yesterdayRow.dayKey, '2027-01-01');
  assert.equal(todayRow.dayKey, '2027-01-02');

  assert.equal(yesterdayRow.cells[23].count, 1, '23:55 local time must bucket into yesterday hour 23');
  assert.equal(todayRow.cells[0].count, 1, '00:05 local time must bucket into Today hour 0 (and dedup nonce)');
  assert.equal(todayRow.cells[13].count, 2, 'Deprecated mode2_story must be excluded from hourly counts');
  assert.equal(todayRow.cells[13].byArena.length, 2);
  assert.equal(model.totalEvents, 4);
  assert.equal(model.activeHoursCount, 3);
  assert.ok(todayRow.cells[13].level >= 1);
});

test('Hourly Heatmap: distinguishes missing hourly timestamps (dailyRollups without raw events) from genuine inactivity without fabricating cells', () => {
  const nowMs = Date.parse('2027-01-02T19:00:00.000Z');
  const rollupForJan1: DailyLedgerRollupV2 = {
    day: '2027-01-01',
    provenance: 'backfilled_estimate',
    activeSec: 600,
    sessionsCount: 1,
    promptsTotal: 14,
    byTier: [0, 0, 14, 0, 0, 0],
    outcomes: [12, 1, 1, 0],
    arenasMask: 1,
    facetCleanCounts: {
      orthography: 0,
      reading: 12,
      vocabulary: 0,
      grammar: 0,
      comprehension: 0,
      transfer: 0,
      retention: 0,
    },
    delayedRecalls: [0, 0, 0, 0],
    delayedAttempts: [0, 0, 0, 0],
  };

  const model = buildHourlyStudyHeatmap({
    ledgerEvents: [],
    dailyRollups: { '2027-01-01': rollupForJan1 },
    nowMs,
    daysCount: 5,
    tzOffsetMin: -300,
  });

  const dec31 = model.rows[2];
  const jan1 = model.rows[3];
  const jan2 = model.rows[4];
  assert.equal(model.hasAnyMissingHourlyData, true);
  assert.equal(jan1.missingHourlyTimestamps, true);
  assert.equal(jan1.dailyAggregatePrompts, 14);
  assert.equal(jan1.totalEvents, 0, 'Must NEVER invent hourly events from daily rollups');
  assert.ok(jan1.cells.every((c) => c.count === 0 && c.level === 0));
  assert.equal(dec31.missingHourlyTimestamps, false, 'Empty day with no rollup stays genuine inactivity');
  assert.equal(jan2.missingHourlyTimestamps, false);
});

test('Hourly Heatmap: Today event total aligns consistently with evaluateDailyRituals for same-day events', () => {
  const nowMs = Date.parse('2027-01-02T19:00:00.000Z');
  const tzMin = getLocalTzOffsetMin(nowMs);
  const todayStudyDay = computeStudyDayKey(nowMs, tzMin, DEFAULT_ROLLOVER_HOUR);
  const save = createEmptySaveData();
  const ev1 = makeEvent({
    eventUid: 'sync_1',
    ts: nowMs - 2 * 3_600_000,
    tzMin,
    studyDay: todayStudyDay,
    arena: 'mode1_forge',
    outcome: 'clean',
  });
  const ev2 = makeEvent({
    eventUid: 'sync_2',
    ts: nowMs - 1 * 3_600_000,
    tzMin,
    studyDay: todayStudyDay,
    arena: 'mode4_fude',
    outcome: 'clean',
  });

  const heatmap = buildHourlyStudyHeatmap({
    ledgerEvents: [ev1, ev2],
    nowMs,
    daysCount: 5,
    tzOffsetMin: tzMin,
  });
  const rituals = evaluateDailyRituals(save, [ev1, ev2], nowMs);

  const ritualsTotalTodayCount = rituals.todayActivityFeed.reduce((s, a) => s + a.count, 0);
  assert.equal(heatmap.rows[4].totalEvents, 2);
  assert.equal(ritualsTotalTodayCount, 2);
  assert.ok(rituals.dailyExp > 0);
  assert.equal(heatmap.rows[4].totalExpEarned, rituals.dailyExp);
});

// =============================================================================
// 2. ALL 12 ARENA CARDS: EXACT HEX ACCENTS, EMPTY / BEGINNER / EXPERIENCED PROFILES
// =============================================================================

test('Hub 12-Arena Intelligence: exact 12 reference hex identities and clean empty-profile zero states with zero fake badges', () => {
  const save = createEmptySaveData();
  const cards = buildHubArenaCardsModel({ save, ledgerEvents: [], selectedStage: 1 });

  assert.equal(cards.length, 12);
  assert.deepEqual(
    cards.map((c) => [c.title, c.accentHex]),
    [
      ['Kanji Forge', '#FF3648'],
      ['Hiragana Flow', '#14EAF2'],
      ['Katakana Edge', '#ED26DF'],
      ['Conjugation Forge', '#6554FF'],
      ['Sentence Forge', '#39EB65'],
      ['Particle & Grammar', '#B3F241'],
      ['Sense & Nuance Drill', '#A34FFF'],
      ['Talking with AI.RI', '#FF5AA0'],
      ['Living Japanese', '#248BFF'],
      ['Fude Calligraphy Dojo', '#FF8529'],
      ['AI.RI Rescue Workshop', '#FCE13A'],
      ['Field Archive', '#00C69B'],
    ]
  );

  // Every single hex accent is distinct (never normalized into similar hues)
  assert.equal(new Set(Object.values(ARENA_IDENTITY_PALETTE)).size, 12);

  // Empty profile: ZERO fake notification badges and honest zero-progress states
  for (const card of cards) {
    assert.equal(card.badge, undefined, `Empty profile must not show fake badge on ${card.title}`);
    assert.equal(card.progressPct, 0, `Empty profile must have 0% progress on ${card.title}`);
  }
  assert.equal(cards.find((c) => c.id === 'kanji_forge')?.metricText, `0 / ${KANJI_BY_STAGE[1].length}`);
  assert.equal(cards.find((c) => c.id === 'fude_dojo')?.metricText, '0 Sumi');
  assert.equal(cards.find((c) => c.id === 'field_archive')?.metricText, '0 saved');
  assert.equal(cards.find((c) => c.id === 'airi_rescue')?.locked, true);
});

test('Hub 12-Arena Intelligence: beginner and experienced profiles surface grounded semantic notifications & separate exposure from mastery', () => {
  const nowMs = Date.parse('2027-01-02T18:00:00.000Z');
  const tenDaysAgo = nowMs - 10 * 86_400_000;
  const save = createEmptySaveData();

  // Kanji: 1 seen-only (exposure), 2 acquainted + overdue -> due badge; 3 struggling -> Rescue badge & unlocked
  const stage1Kanji = KANJI_BY_STAGE[1];
  const makeKanjiProg = (char: string, overrides: Partial<typeof save.progress[string]>) => ({
    char,
    seenCount: 3,
    correctCount: 2,
    wrongCount: 0,
    skipCount: 0,
    hintUsedCount: 0,
    totalScore: 200,
    bestScore: 100,
    recentScores: [100, 100],
    streak: 2,
    lastSeenAt: tenDaysAgo,
    mode2Attempts: 0,
    mode2Correct: 0,
    mode2TotalScore: 0,
    mode2BestScore: 0,
    solvedSentenceIds: [],
    mode3Attempts: 0,
    mode3BestScore: 0,
    mastered: false,
    masteredAt: null,
    consecutiveFailures: 0,
    historicalStrugglePeak: 0,
    specializedCompletions: 0,
    fastSolveCount: 0,
    noAidCleanCount: 2,
    lastStruggleClearedAt: 0,
    kanjiXp: 80,
    masteredMeanings: [],
    typedReadings: [],
    typedWordIds: [],
    forgeTriggerCount: 0,
    forgePerfectEntries: 0,
    lastForgeRound: 0,
    lastForgeAt: 0,
    sameDayRepeatCount: 0,
    lastRepeatDate: '',
    ...overrides,
  });

  // Exposure-only kanji (seenCount=1, correctCount=0 -> NOT acquainted!)
  save.progress[stage1Kanji[0].char] = makeKanjiProg(stage1Kanji[0].char, {
    seenCount: 1,
    correctCount: 0,
    noAidCleanCount: 0,
    bestScore: 20,
    recentScores: [20],
    lastSeenAt: nowMs - 1000,
  });
  // Two acquainted overdue kanji + 1 Fude Sumi graduation
  save.progress[stage1Kanji[1].char] = makeKanjiProg(stage1Kanji[1].char, {
    writingBlindExamPasses: 1,
    retrievalV1: { meaning: { seen: tenDaysAgo, tested: tenDaysAgo, stability: 1.5 } },
  });
  save.progress[stage1Kanji[2].char] = makeKanjiProg(stage1Kanji[2].char, {
    retrievalV1: { meaning: { seen: tenDaysAgo, tested: tenDaysAgo, stability: 1.5 } },
  });
  // Five struggling kanji for AI.RI Rescue Workshop (unlock threshold = 5)
  for (let i = 3; i < 8; i++) {
    save.progress[stage1Kanji[i].char] = makeKanjiProg(stage1Kanji[i].char, {
      correctCount: 0,
      wrongCount: 4,
      streak: 0,
      totalScore: 75,
      consecutiveFailures: 3,
      historicalStrugglePeak: 3,
      bestScore: 30,
      recentScores: [30, 20, 25],
      noAidCleanCount: 0,
    });
  }

  // Hiragana: 6 basic characters clean so starter sentences unlock -> green "new" badge
  save.kanaProgress = {
    schema: 1,
    hiragana: {
      あ: { symbol: 'あ', script: 'hiragana', seenCount: 4, correctCount: 4, wrongCount: 0, cleanCount: 3, typedCleanCount: 1, streak: 4, lastSeenAt: nowMs },
      い: { symbol: 'い', script: 'hiragana', seenCount: 4, correctCount: 4, wrongCount: 0, cleanCount: 3, typedCleanCount: 1, streak: 4, lastSeenAt: nowMs },
      う: { symbol: 'う', script: 'hiragana', seenCount: 4, correctCount: 4, wrongCount: 0, cleanCount: 3, typedCleanCount: 1, streak: 4, lastSeenAt: nowMs },
      え: { symbol: 'え', script: 'hiragana', seenCount: 4, correctCount: 4, wrongCount: 0, cleanCount: 3, typedCleanCount: 1, streak: 4, lastSeenAt: nowMs },
      お: { symbol: 'お', script: 'hiragana', seenCount: 4, correctCount: 4, wrongCount: 0, cleanCount: 3, typedCleanCount: 1, streak: 4, lastSeenAt: nowMs },
      か: { symbol: 'か', script: 'hiragana', seenCount: 4, correctCount: 4, wrongCount: 0, cleanCount: 3, typedCleanCount: 1, streak: 4, lastSeenAt: nowMs },
      さ: { symbol: 'さ', script: 'hiragana', seenCount: 4, correctCount: 4, wrongCount: 0, cleanCount: 3, typedCleanCount: 1, streak: 4, lastSeenAt: nowMs },
      ど: { symbol: 'ど', script: 'hiragana', seenCount: 4, correctCount: 4, wrongCount: 0, cleanCount: 3, typedCleanCount: 1, streak: 4, lastSeenAt: nowMs },
      こ: { symbol: 'こ', script: 'hiragana', seenCount: 4, correctCount: 4, wrongCount: 0, cleanCount: 3, typedCleanCount: 1, streak: 4, lastSeenAt: nowMs },
      き: { symbol: 'き', script: 'hiragana', seenCount: 4, correctCount: 4, wrongCount: 0, cleanCount: 3, typedCleanCount: 1, streak: 4, lastSeenAt: nowMs },
      す: { symbol: 'す', script: 'hiragana', seenCount: 4, correctCount: 4, wrongCount: 0, cleanCount: 3, typedCleanCount: 1, streak: 4, lastSeenAt: nowMs },
      し: { symbol: 'し', script: 'hiragana', seenCount: 4, correctCount: 4, wrongCount: 0, cleanCount: 3, typedCleanCount: 1, streak: 4, lastSeenAt: nowMs },
      で: { symbol: 'で', script: 'hiragana', seenCount: 4, correctCount: 4, wrongCount: 0, cleanCount: 3, typedCleanCount: 1, streak: 4, lastSeenAt: nowMs },
      は: { symbol: 'は', script: 'hiragana', seenCount: 4, correctCount: 4, wrongCount: 0, cleanCount: 3, typedCleanCount: 1, streak: 4, lastSeenAt: nowMs },
      // Exposed-only kana (seen=1, clean=0 -> exposure > mastery)
      ぬ: { symbol: 'ぬ', script: 'hiragana', seenCount: 1, correctCount: 0, wrongCount: 0, cleanCount: 0, typedCleanCount: 0, streak: 0, lastSeenAt: nowMs },
    },
    katakana: {},
    sentencesCompleted: 0,
    sessionsCompleted: 1,
    lastPracticedAt: nowMs,
  };

  // Talking with AI.RI: 1 completed report with achieved goal -> purple "Report ready" badge + >0% progress
  save.airiConversations = [
    {
      id: 'chat_1',
      createdAt: nowMs - 60_000,
      mode: 'goal',
      level: 'beginner',
      goalTitle: 'Order at a Quiet Cafe',
      goalStatus: 'achieved',
      analysisStatus: 'completed',
      userTurnCount: 3,
      totalTurnCount: 6,
      provider: 'gemini',
      overallSummaryEn: 'Solid beginner ordering.',
      airiClosingJp: 'おつかれさま！',
      airiClosingEn: 'Good work!',
      quotedStrengths: [],
      corrections: [],
      naturalAlternatives: [],
      vocabularyObserved: ['コーヒー'],
      nextFocusEn: 'Try adding a follow-up question.',
      transcript: [],
    },
  ];

  // Living + Particle + Sense
  save.living = {
    version: 1,
    serial: 5,
    items: {
      [`${LIVING_ROUTES[0].id}/transfer`]: {
        attempts: 1,
        lastSeen: nowMs,
        lastIndependent: nowMs,
        outcome: 'independent',
        complete: true,
        xp: 20,
      },
    },
    history: [],
    grammarWeaknesses: {
      particle_wa_ga: {
        tag: 'particle_wa_ga',
        label: 'は vs. が',
        misses: 3,
        recoveries: 0,
        lastSeen: nowMs,
        lastRouteId: 'pens',
        tip: 'Use は for topic and が for focus.',
      },
    },
    grammar: {
      quizzes: { 'pl:は': nowMs },
      puzzles: {},
      conjugation: {
        formAttempts: 10,
        formCleanPasses: 8,
        sentenceSolvedIds: ['sf_1'],
        surgerySolvedIds: [],
        practicedClasses: ['godan'],
        practicedForms: ['polite_present'],
        completedModules: [
          CONJUGATION_CURRICULUM_MODULES[0].id,
          CONJUGATION_CURRICULUM_MODULES[1].id,
        ],
      },
    },
    learnedSenses: {
      [LIVING_SENSE_LEXICON[0].senseId]: {
        attempts: 2,
        cleanPasses: 1,
        lastSeen: nowMs,
        lastCleanAt: nowMs,
      },
    },
  };

  // Field Archive: 2 specimens, 1 due & 1 mastered -> blue "1 due" badge
  save.fieldArchive = {
    version: 1,
    totalReviews: 7,
    entries: [
      {
        id: 'fa_1',
        surface: '約束',
        reading: 'やくそく',
        romaji: 'yakusoku',
        meaning: 'promise',
        register: 'daily',
        sourceTag: 'Anime / Drama',
        usageNote: 'Everyday word for promise.',
        kanjiInsight: '約 (bind) + 束 (bundle)',
        exampleSentenceJp: '約束したよ。',
        exampleSentenceEn: 'I promised.',
        kanjiChars: ['約', '束'],
        geminiEnriched: false,
        addedAt: tenDaysAgo,
        updatedAt: tenDaysAgo,
        srs: {
          state: 'review',
          stabilityDays: 2,
          difficulty: 5,
          reps: 2,
          lapses: 0,
          dueAt: nowMs - 1000,
          lastReviewedAt: tenDaysAgo,
        },
      },
      {
        id: 'fa_2',
        surface: '朝日',
        reading: 'あさひ',
        romaji: 'asahi',
        meaning: 'morning sun',
        register: 'daily',
        sourceTag: 'NHK / News',
        usageNote: 'Morning sunlight.',
        kanjiInsight: '朝 (morning) + 日 (sun)',
        exampleSentenceJp: '朝日がきれいだ。',
        exampleSentenceEn: 'The morning sun is beautiful.',
        kanjiChars: ['朝', '日'],
        geminiEnriched: false,
        addedAt: tenDaysAgo,
        updatedAt: nowMs,
        srs: {
          state: 'mastered',
          stabilityDays: 45,
          difficulty: 3,
          reps: 5,
          lapses: 0,
          dueAt: nowMs + 30 * 86_400_000,
          lastReviewedAt: nowMs,
        },
      },
    ],
  };

  const cards = buildHubArenaCardsModel({ save, ledgerEvents: [], selectedStage: 1, nowMs });
  const byId = Object.fromEntries(cards.map((c) => [c.id, c]));

  // Kanji Forge: 2 acquainted (not 6 seen!) and real FSRS due badge
  assert.equal(byId.kanji_forge.metricText, `2 / ${stage1Kanji.length}`);
  assert.ok((byId.kanji_forge.exposurePct ?? 0) > byId.kanji_forge.progressPct, 'Exposure ratio must exceed mastery ratio when unseen-mastered cards exist');
  assert.equal(byId.kanji_forge.badge?.tone, 'due');
  assert.ok(countDueActiveKanji(save, nowMs) >= 2);

  // Hiragana: 14 solid vs 15 seen -> exposure > mastery, and green "new" unlocked sentences badge
  assert.equal(byId.hiragana_flow.metricText, '14 / 104');
  assert.ok((byId.hiragana_flow.exposurePct ?? 0) > byId.hiragana_flow.progressPct);
  assert.equal(byId.hiragana_flow.badge?.tone, 'new');

  // Conjugation & Sentence segments
  assert.equal(byId.conjugation_forge.progressKind, 'segments');
  assert.equal(byId.conjugation_forge.filledSegments, 2);
  assert.equal(byId.sentence_forge.metricText, '1 / 54');

  // Particle due badge from real grammarWeaknesses
  assert.equal(byId.particle_grammar.badge?.tone, 'due');
  assert.equal(byId.particle_grammar.badge?.label, '1 due');

  // Sense & Nuance dots
  assert.equal(byId.sense_nuance.progressKind, 'dots');
  assert.equal(byId.sense_nuance.metricText, `1 / ${LIVING_SENSE_LEXICON.length}`);

  // Talking with AI.RI purple "Report ready" badge
  assert.equal(byId.talking_airi.badge?.tone, 'report');
  assert.equal(byId.talking_airi.badge?.label, 'Report ready');
  assert.ok(byId.talking_airi.progressPct > 0);

  // Fude Dojo: 1 graduated / 2 acquainted
  assert.equal(byId.fude_dojo.metricText, '1 / 2');

  // Rescue Workshop: unlocked + red "5 struggling" badge
  assert.equal(byId.airi_rescue.locked, false);
  assert.equal(byId.airi_rescue.badge?.tone, 'struggling');
  assert.equal(byId.airi_rescue.badge?.label, '5 struggling');

  // Field Archive: 1/2 mastered + blue "1 due" badge
  assert.equal(byId.field_archive.metricText, '1 / 2');
  assert.equal(byId.field_archive.badge?.tone, 'archive_due');
  assert.equal(byId.field_archive.badge?.label, '1 due');
});

test('Heatmap Ranges & 3D Skyline Math: Weekly (7x24), Monthly (30d), Yearly (53x7), exact 1:1 2D squares, 3D projection, and preserved cyan palette', () => {
  const nowMs = Date.parse('2027-01-02T19:00:00.000Z');
  const tzOffsetMin = -300;
  const evToday = makeEvent({
    eventUid: 'range_today_1',
    ts: Date.parse('2027-01-02T18:00:00.000Z'),
    arena: 'mode1_forge',
  });
  const evYesterday = makeEvent({
    eventUid: 'range_yest_1',
    ts: Date.parse('2027-01-01T18:00:00.000Z'),
    arena: 'mode4_fude',
  });
  const oldRollup: DailyLedgerRollupV2 = {
    day: '2026-11-15',
    provenance: 'recorded',
    activeSec: 420,
    sessionsCount: 1,
    promptsTotal: 12,
    byTier: [0, 0, 12, 0, 0, 0],
    outcomes: [10, 1, 1, 0],
    arenasMask: 1,
    facetCleanCounts: {
      orthography: 0,
      reading: 10,
      vocabulary: 0,
      grammar: 0,
      comprehension: 0,
      transfer: 0,
      retention: 0,
    },
    delayedRecalls: [0, 0, 0, 0],
    delayedAttempts: [0, 0, 0, 0],
  };

  // Preserved exact 5-stop navy-to-luminous-cyan palette
  assert.deepEqual([...HOURLY_HEATMAP_PALETTE], [
    '#131b2b',
    '#123a6b',
    '#1964b8',
    '#29a4f7',
    '#56e8ff',
  ]);

  // Weekly: 7 days x 24 hours with exact weekday + date labels on left and no Today encasing
  const weekly = buildStudyHeatmapRangeModel({
    range: 'weekly',
    ledgerEvents: [evToday, evYesterday],
    dailyRollups: { '2026-11-15': oldRollup },
    nowMs,
    tzOffsetMin,
  });
  assert.equal(weekly.cols, 24);
  assert.equal(weekly.rows, 7);
  assert.equal(weekly.cells.length, 168);
  assert.equal(weekly.todayRowIndex, null);
  assert.equal(weekly.rowLabels[6].label, 'Sat Jan 2');
  assert.equal(weekly.rowLabels[5].label, 'Fri Jan 1');
  assert.equal(weekly.stats.total, 2);
  assert.equal(weekly.stats.currentStreak.days, 2);

  // Monthly: readable 7-column calendar (Sun..Sat cols x 5-6 week rows)
  const monthly = buildStudyHeatmapRangeModel({
    range: 'monthly',
    ledgerEvents: [evToday, evYesterday],
    dailyRollups: { '2026-11-15': oldRollup },
    nowMs,
    tzOffsetMin,
  });
  assert.equal(monthly.cols, 7);
  assert.ok(monthly.rows >= 5 && monthly.rows <= 6);
  assert.equal(monthly.colLabels.length, 7);
  assert.equal(monthly.stats.total, 2);
  assert.equal(monthly.stats.currentStreak.days, 2);

  // Yearly: full current calendar year (Jan 1, 2027 - Dec 31, 2027) with accurate streak through Today
  const jan1Rollup: DailyLedgerRollupV2 = {
    ...oldRollup,
    day: '2027-01-01',
    promptsTotal: 12,
  };
  const yearly = buildStudyHeatmapRangeModel({
    range: 'yearly',
    ledgerEvents: [evToday, evYesterday],
    dailyRollups: { '2026-11-15': oldRollup, '2027-01-01': jan1Rollup },
    nowMs,
    tzOffsetMin,
  });
  assert.equal(yearly.rows, 7);
  assert.equal(yearly.cells.length, 365);
  assert.equal(yearly.cells[0].dayKey, '2027-01-01');
  assert.equal(yearly.cells[yearly.cells.length - 1].dayKey, '2027-12-31');
  assert.equal(yearly.stats.rangeText, 'Jan 1, 2027 - Dec 31, 2027');
  assert.equal(yearly.stats.total, 13);
  assert.equal(yearly.stats.busiestCount, 12);
  assert.equal(yearly.stats.currentStreak.days, 2);
  assert.equal(yearly.colLabels.length, 12, 'Yearly view must expose all 12 Jan-Dec month labels');

  // Mathematical guarantee: flat 2D projection (e=0) renders exact 1:1 squares (width === height)
  const cam2d = skylineCamera(0);
  const p00 = skylineProject(cam2d, 0, 0, 0);
  const p10 = skylineProject(cam2d, 0.76, 0, 0);
  const p01 = skylineProject(cam2d, 0, 0.76, 0);
  const cellW = Math.hypot(p10[0] - p00[0], p10[1] - p00[1]);
  const cellH = Math.hypot(p01[0] - p00[0], p01[1] - p00[1]);
  assert.ok(Math.abs(cellW - cellH) < 1e-9, `2D heatmap cell must be exact 1:1 square (${cellW} vs ${cellH})`);

  // 3D Skyline projection lifts bar top upward (smaller screen Y) as z increases
  const cam3d = skylineCamera(1);
  const basePt = skylineProject(cam3d, 5, 3, 0);
  const topPt = skylineProject(cam3d, 5, 3, skylineBarHeight(12, 12));
  assert.ok(topPt[1] < basePt[1], '3D Skyline bar must rise upward on screen when z > 0');
  assert.equal(skylineRiseAt(0, 10, 53, 3, 7), 0);
  assert.equal(skylineRiseAt(1, 10, 53, 3, 7), 1);
});

test('Main Hub Moonshot architectural invariants: 2D square & 3D Skyline controls, Weekly/Monthly/Yearly tabs, full-card clickable buttons, pure CSS/SVG arena cards', () => {
  const heatmapSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/observatory/HourlyStudyHeatmap.tsx'),
    'utf8'
  );
  const cardSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/ui/ArenaShowcaseCard.tsx'),
    'utf8'
  );
  const launchSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/observatory/ObservatoryLaunchCard.tsx'),
    'utf8'
  );
  assert.ok(
    !launchSrc.includes("heatmapRange === 'yearly'"),
    'ObservatoryLaunchCard must keep Daily/Weekly meters on the right across Weekly, Monthly, and Yearly in 2D mode'
  );
  assert.ok(heatmapSrc.includes('heatmap-view-2d') && heatmapSrc.includes('heatmap-view-3d'), 'Heatmap must include 2D square and 3D Skyline toggle');
  assert.ok(heatmapSrc.includes('heatmap-range-') && heatmapSrc.includes("'weekly'") && heatmapSrc.includes("'monthly'") && heatmapSrc.includes("'yearly'"), 'Heatmap must include Weekly, Monthly, and Yearly range switcher');
  assert.ok(heatmapSrc.includes('skylineCamera') && heatmapSrc.includes('skylineProject'), 'Heatmap must implement unified 2D/3D Skyline projection engine');
  assert.ok(!/webgl|requestAnimationFrame|<canvas/i.test(cardSrc), 'ArenaShowcaseCard must use lightweight CSS/SVG rather than 12 continuous shaders');
  assert.ok(cardSrc.includes('<button'), 'ArenaShowcaseCard must render ONE semantic clickable button surface');
  assert.ok(!cardSrc.includes('Enter Kanji Forge'), 'Separate Enter buttons must be removed in favor of full-card click + chevron');
  assert.ok(ALL_KANJI.length > 2000);
});

test('Luminous Pill Badge System: TierBadge/KuroBadge exports, global CSS import, and primary surface wiring', () => {
  const badgeSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ui/TierBadge.tsx'), 'utf8');
  const cssSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
  assert.ok(badgeSrc.includes('export const KuroBadge') && badgeSrc.includes('export const TierBadge'), 'TierBadge.tsx must export KuroBadge and TierBadge');
  assert.ok(cssSrc.includes('tierBadge.css'), 'src/index.css must import tierBadge.css globally');
  for (const rel of [
    'src/components/ui/ArenaShowcaseCard.tsx',
    'src/components/observatory/ObservatoryLaunchCard.tsx',
    'src/components/ui/AiriCompanion.tsx',
    'src/components/ui/PracticeSessionShell.tsx',
    'src/components/Mode1Arena.tsx',
    'src/components/FudeDojoArena.tsx',
    'src/components/TalkingWithAiriArena.tsx',
  ]) {
    const src = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
    assert.ok(src.includes('KuroBadge'), `${rel} must use KuroBadge for luminous pill badges`);
  }
});
