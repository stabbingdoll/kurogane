import assert from 'node:assert/strict';
import test from 'node:test';
import { ALL_KANJI, KANJI_BY_CHAR } from '../data/kanjiCatalog';
import {
  buildKanjiAssociationTargets,
  buildOpenRecallRoundTarget,
  evaluateActiveRecallSubmission,
  evaluateOpenRecallSubmission,
  normKana,
  OPEN_RECALL_DIVERSITY_BONUS_POINTS,
} from './mode1ActiveRecall';
import { applyActiveRecallOutcome, createEmptySaveData, normalizeKanjiProgress } from './storage';
import { buildAiriWeeklyLearningReport } from './weeklyReportEngine';
import {
  auraLayerOrderEqual,
  createDefaultGlobalAuraConfig,
  DEFAULT_AURA_LAYER_ORDER,
  exportGlobalAuraConfigJson,
  GLOBAL_AURA_CONFIG_KEY,
  importGlobalAuraConfigJson,
  loadGlobalAuraConfig,
  normalizeAuraLayerOrder,
  resetAuraLayerOrder,
  resolveAuraCompositePlan,
  saveAuraLayerOrder,
} from './globalAuraConfigStore';
import {
  resolveLumenVariantProfile,
  sampleLumenOrbShapeAt,
} from '../components/ui/LumenIcon';
import { LIVING_SENSE_LEXICON } from '../data/livingSenseLexicon';
import { buildKanjiNuanceGuide } from './kanjiNuanceEngine';
import {
  buildNuanceGeminiCacheKey,
  buildNuanceGeminiRequestPayload,
  buildNuanceGeminiSystemInstruction,
  buildTestedAnswerIdentities,
  loadSavedGeminiNuance,
  removeSavedGeminiNuance,
  requestGeminiNuanceExplanation,
  saveApprovedGeminiNuance,
  type StorageLike,
} from './nuanceGeminiEngine';
import { buildFudePronunciationTargets, resolveKanjiKunAudioText } from './fudePronunciationDrill';
import { buildEnglishRemainingUsageNote } from './kanjiFacetTracker';
import { getAttachedLedgerDrafts, ingestLedgerEvent, normalizeLedgerState } from './learningLedger';
import {
  computeLedgerEventDailyExp,
  computeRollupDailyExp,
  evaluateDailyRituals,
  setRitualWorkloadTier,
  syncRitualMilestones,
} from './ritualEngine';
import { mergeProfileArchives } from './profileMerge';
import { addStudyDays, computeStudyDayKey, DEFAULT_ROLLOVER_HOUR, getLocalTzOffsetMin } from './hlcClock';
import { LIFELONG_ARCHIVE_FORMAT, type KuroganeProfileArchiveV1, type LedgerEventV2 } from '../types/lifelongProfile';

// =============================================================================
// SECTION 02 — Typing Bar 2.0 association attribution and bonus
// =============================================================================

test('02: 気 — typing bare reading き clears as reading き, never becomes きぶん or earns mood-word bonus; 気分/きぶん resolves to word lexical ID', () => {
  const ki = KANJI_BY_CHAR['気'];
  assert.ok(ki);

  const openTarget = buildOpenRecallRoundTarget(ki);
  assert.ok(openTarget && openTarget.openRecallMode);

  // Force a mood-word bonus target to test that typing bare き can NEVER claim it!
  const targetWithMoodWordBonus = {
    ...openTarget!,
    bonusTarget: {
      targetId: '気:word:気分',
      kind: 'word' as const,
      expectedKana: 'きぶん',
      expectedSurface: '気分',
      readingKind: 'word' as const,
      meaningCue: 'mood',
      airiHint: 'Optional bonus for a word meaning "mood".',
      exampleWord: '気分',
      exampleReading: 'きぶん',
      isAmbiguousWithOtherSenses: false,
    },
  };

  // 1. Typing bare き clears normally as reading き, NEVER きぶん, NEVER kun, NEVER mood bonus!
  const bareRes = evaluateOpenRecallSubmission({
    rawInput: 'き',
    kanji: ki,
    target: targetWithMoodWordBonus,
  });
  assert.equal(bareRes.accepted, true, 'き is a valid reading of 気');
  assert.equal(bareRes.resolvedKind, 'reading', 'き resolves as a kanji reading, not a word');
  assert.equal(bareRes.resolvedForm, 'き', 'き must NEVER be expanded to きぶん');
  assert.equal(bareRes.resolvedTargetId, '気:on:き', 'き is an on reading of 気 (気:on:き), not kun');
  assert.equal(bareRes.bonusAwarded, false, 'Bare き must NEVER earn the 気分 mood-word bonus');

  // 2. Typing 気分 (kanji) resolves to lexical word ID 気:word:気分 and earns the mood-word bonus!
  const wordKanjiRes = evaluateOpenRecallSubmission({
    rawInput: '気分',
    kanji: ki,
    target: targetWithMoodWordBonus,
  });
  assert.equal(wordKanjiRes.accepted, true);
  assert.equal(wordKanjiRes.resolvedKind, 'word');
  assert.equal(wordKanjiRes.resolvedForm, '気分');
  assert.equal(wordKanjiRes.resolvedTargetId, '気:word:気分');
  assert.equal(wordKanjiRes.bonusAwarded, true);
  assert.equal(wordKanjiRes.bonusPoints, OPEN_RECALL_DIVERSITY_BONUS_POINTS);

  // 3. Typing きぶん (kana) ALSO resolves to lexical word ID 気:word:気分 (not reading き)!
  const wordKanaRes = evaluateOpenRecallSubmission({
    rawInput: 'きぶん',
    kanji: ki,
    target: targetWithMoodWordBonus,
  });
  assert.equal(wordKanaRes.accepted, true);
  assert.equal(wordKanaRes.resolvedKind, 'word');
  assert.equal(wordKanaRes.resolvedForm, '気分');
  assert.equal(wordKanaRes.resolvedTargetId, '気:word:気分');
  assert.equal(wordKanaRes.bonusAwarded, true);

  // 4. Persistence & ledger drafts reflect exact reading vs word identity!
  const baseSave = createEmptySaveData();
  const afterBare = applyActiveRecallOutcome(baseSave, {
    target: targetWithMoodWordBonus,
    clean: true,
    wrongAttempts: 0,
    elapsedMs: 2200,
    resolvedTargetId: bareRes.resolvedTargetId,
    resolvedForm: bareRes.resolvedForm,
    resolvedKind: bareRes.resolvedKind,
    bonusAwarded: bareRes.bonusAwarded,
    attemptId: 'att_ki_bare',
  });
  assert.ok(afterBare.progress['気']?.typedReadings.includes('き'));
  assert.ok(!afterBare.progress['気']?.typedReadings.includes('きぶん'));
  assert.ok(!afterBare.progress['気']?.typedWordIds.includes('気分'));
  const bareDrafts = getAttachedLedgerDrafts(afterBare);
  assert.equal(bareDrafts.length, 1);
  assert.ok(!bareDrafts[0].skillUris?.some((u) => u.startsWith('word:')), 'Bare reading must not emit word URI');

  const afterWord = applyActiveRecallOutcome(baseSave, {
    target: targetWithMoodWordBonus,
    clean: true,
    wrongAttempts: 0,
    elapsedMs: 2400,
    resolvedTargetId: wordKanaRes.resolvedTargetId,
    resolvedForm: wordKanaRes.resolvedForm,
    resolvedKind: wordKanaRes.resolvedKind,
    bonusAwarded: wordKanaRes.bonusAwarded,
    attemptId: 'att_ki_kibun',
  });
  assert.ok(afterWord.progress['気']?.typedWordIds.includes('気分'));
  const wordDrafts = getAttachedLedgerDrafts(afterWord);
  assert.equal(wordDrafts.length, 1);
  assert.ok(wordDrafts[0].skillUris?.includes('word:気分'), 'Actual word recall emits canonical word:気分 URI');
});

test('02: 用 — typing もち never becomes もちいる or earns use-verb bonus; もちいる/用いる is the complete verb', () => {
  const you = KANJI_BY_CHAR['用'];
  assert.ok(you);
  const openTarget = buildOpenRecallRoundTarget(you);
  assert.ok(openTarget);

  const verbBonusTarget = {
    ...openTarget!,
    bonusTarget: {
      targetId: '用:kun:もちいる',
      kind: 'reading' as const,
      expectedKana: 'もちいる',
      expectedSurface: '用いる',
      readingKind: 'kun' as const,
      meaningCue: 'to use / employ',
      airiHint: 'Optional bonus for the formal verb meaning "to use / employ".',
      exampleWord: '用いる',
      exampleReading: 'もちいる',
      isAmbiguousWithOtherSenses: false,
    },
  };

  // Typing もち must NEVER become もちいる and must NEVER earn bonus!
  const mochiRes = evaluateOpenRecallSubmission({
    rawInput: 'もち',
    kanji: you,
    target: verbBonusTarget,
  });
  assert.notEqual(mochiRes.resolvedForm, 'もちいる', 'もち must NEVER silently convert to もちいる');
  assert.notEqual(mochiRes.resolvedTargetId, '用:kun:もちいる', 'もち must NEVER credit 用:kun:もちいる');
  assert.equal(Boolean(mochiRes.bonusAwarded), false, 'もち must NEVER earn the もちいる use-verb bonus');

  // Typing もちいる or 用いる clears as the complete verb and earns the bonus!
  const mochiiruRes = evaluateOpenRecallSubmission({
    rawInput: 'もちいる',
    kanji: you,
    target: verbBonusTarget,
  });
  assert.equal(mochiiruRes.accepted, true);
  assert.equal(mochiiruRes.resolvedForm, 'もちいる');
  assert.equal(mochiiruRes.bonusAwarded, true);

  const mochiiruKanji = evaluateOpenRecallSubmission({
    rawInput: '用いる',
    kanji: you,
    target: verbBonusTarget,
  });
  assert.equal(mochiiruKanji.accepted, true);
  assert.equal(mochiiruKanji.resolvedKind, 'word');
  assert.equal(mochiiruKanji.resolvedForm, '用いる');
  assert.equal(mochiiruKanji.bonusAwarded, true);
});

test('02: 四 — typing よん resolves as よん, NEVER よんほん', () => {
  const shi = KANJI_BY_CHAR['四'];
  assert.ok(shi);
  const openTarget = buildOpenRecallRoundTarget(shi);
  assert.ok(openTarget);

  const res = evaluateOpenRecallSubmission({ rawInput: 'よん', kanji: shi, target: openTarget! });
  assert.equal(res.accepted, true);
  assert.equal(res.resolvedKind, 'reading');
  assert.equal(res.resolvedForm, 'よん');
  assert.equal(res.resolvedTargetId, '四:kun:よん');
  assert.notEqual(res.resolvedForm, 'よんほん');
});

test('02: 上 — ambiguous あがる and 上がる both clear normally with NO sense-specific bonus', () => {
  const ue = KANJI_BY_CHAR['上'];
  assert.ok(ue);
  const openTarget = buildOpenRecallRoundTarget(ue);
  assert.ok(openTarget);

  const ambigTarget = {
    ...openTarget!,
    bonusTarget: {
      targetId: '上:kun:あがる',
      kind: 'reading' as const,
      expectedKana: 'あがる',
      expectedSurface: '上がる',
      readingKind: 'kun' as const,
      meaningCue: 'to rise',
      airiHint: 'Optional bonus',
      exampleWord: '上がる',
      exampleReading: 'あがる',
      isAmbiguousWithOtherSenses: true,
    },
  };

  const kanaRes = evaluateOpenRecallSubmission({ rawInput: 'あがる', kanji: ue, target: ambigTarget });
  assert.equal(kanaRes.accepted, true);
  assert.equal(kanaRes.bonusAwarded, false, 'Ambiguous あがる earns no sense-specific bonus');
  assert.equal(kanaRes.bonusSkippedReason, 'ambiguous_shared_reading');

  const kanjiRes = evaluateOpenRecallSubmission({ rawInput: '上がる', kanji: ue, target: ambigTarget });
  assert.equal(kanjiRes.accepted, true);
  assert.equal(kanjiRes.bonusAwarded, false, 'Equally ambiguous 上がる must NOT bypass ambiguity guard via length >= 2');
  assert.equal(kanjiRes.bonusSkippedReason, 'ambiguous_shared_reading');
});

test('02: 生 — familiar いきる clears without bonus; unambiguous うまれる / 生まれる earns bonus; English & bare kanji rejected', () => {
  const sei = KANJI_BY_CHAR['生'];
  assert.ok(sei);
  const knownProg = {
    ...normalizeKanjiProgress('生'),
    seenCount: 5,
    correctCount: 4,
    typedReadings: ['いきる'],
    targetHistory: {
      '生:kun:いきる': {
        targetId: '生:kun:いきる',
        kind: 'reading' as const,
        attempts: 3,
        recognitionPasses: 2,
        independentRecallPasses: 2,
        misses: 0,
        lastSeenAt: Date.now() - 86_400_000,
        lastCleanAt: Date.now() - 86_400_000,
      },
      '生:kun:うまれる': {
        targetId: '生:kun:うまれる',
        kind: 'reading' as const,
        attempts: 2,
        recognitionPasses: 0,
        independentRecallPasses: 0,
        misses: 2,
        lastSeenAt: Date.now() - 86_400_000,
        lastCleanAt: 0,
      },
    },
  };
  const openTarget = buildOpenRecallRoundTarget(sei, knownProg);
  assert.ok(openTarget);
  assert.equal(openTarget!.bonusTarget?.expectedKana, 'うまれる');

  const ikiru = evaluateOpenRecallSubmission({ rawInput: 'いきる', kanji: sei, target: openTarget! });
  assert.equal(ikiru.accepted, true);
  assert.equal(ikiru.bonusAwarded, false);

  const umareru = evaluateOpenRecallSubmission({ rawInput: 'うまれる', kanji: sei, target: openTarget! });
  assert.equal(umareru.accepted, true);
  assert.equal(umareru.bonusAwarded, true);

  const umareruKanji = evaluateOpenRecallSubmission({ rawInput: '生まれる', kanji: sei, target: openTarget! });
  assert.equal(umareruKanji.accepted, true);
  assert.equal(umareruKanji.bonusAwarded, true);
  assert.equal(umareruKanji.resolvedKind, 'word');
  assert.equal(umareruKanji.resolvedForm, '生まれる');

  // English & bare kanji rejected
  assert.equal(evaluateOpenRecallSubmission({ rawInput: 'birth', kanji: sei, target: openTarget! }).accepted, false);
  assert.equal(evaluateOpenRecallSubmission({ rawInput: '生', kanji: sei, target: openTarget! }).accepted, false);

  // Wrong -> corrected is recovered practice (NOT independent clean, NOT bonus XP!)
  const baseSave = createEmptySaveData();
  const afterRecovered = applyActiveRecallOutcome(baseSave, {
    target: openTarget!,
    clean: true,
    wrongAttempts: 1,
    elapsedMs: 4200,
    resolvedTargetId: umareru.resolvedTargetId,
    resolvedForm: umareru.resolvedForm,
    resolvedKind: umareru.resolvedKind,
    bonusAwarded: true,
    attemptId: 'att_sei_rec',
  });
  assert.equal(afterRecovered.progress['生']?.targetHistory?.['生:kun:うまれる']?.independentRecallPasses ?? 0, 0);
  assert.equal(afterRecovered.progress['生']?.typedReadings.includes('うまれる'), false);
});

test('02: Full 2,227-kanji catalog sweep — zero prefix-promoted reading targets across all reading targets', () => {
  const promoted: string[] = [];
  for (const k of ALL_KANJI) {
    const readingTargets = buildKanjiAssociationTargets(k).filter((t) => t.kind === 'reading');
    for (const rt of readingTargets) {
      const canonical = normKana(rt.expectedCanonical);
      for (const alias of rt.acceptedKana ?? []) {
        const cleanAlias = normKana(alias);
        if (cleanAlias && cleanAlias !== canonical) {
          promoted.push(`${k.char}:${rt.targetId} alias=${cleanAlias} canonical=${canonical}`);
        }
      }
    }
  }
  assert.equal(
    promoted.length,
    0,
    `Expected 0 non-identical prefix/compound kana aliases inside reading targets, found ${promoted.length}: ${promoted.slice(0, 10).join('; ')}`
  );
});

// =============================================================================
// SECTION 03 — Deterministic Daily EXP, 5 completed dailies per weekly, capped bonus
// =============================================================================

function makeLedgerEv(overrides: Partial<LedgerEventV2> & { seq: number; studyDay: string; ts: number }): LedgerEventV2 {
  const { seq, studyDay, ts, ...rest } = overrides;
  const devId = rest.deviceId ?? 'dev_test';
  return {
    v: 2,
    eventUid: rest.eventUid ?? `${devId}:${seq}`,
    deviceId: devId,
    deviceSeq: seq,
    sessionId: rest.sessionId ?? `sess_${studyDay}`,
    attemptIndexInSession: seq,
    attemptNumberOnItem: 1,
    ts,
    hlc: `${String(ts).padStart(15, '0')}:${String(seq).padStart(5, '0')}:${devId}`,
    tzMin: getLocalTzOffsetMin(ts),
    studyDay,
    arena: 'mode1_forge',
    contentRevision: 1,
    engineVersion: 'kurogane-cog@2.2',
    hypothesisVersion: 'hyp-hyperbolic-w1-bounded@1',
    modality: 'mcq_k',
    tier: 'E2_RECOGNITION',
    outcome: 'clean',
    wrongAttempts: 0,
    aidsUsed: [],
    primaryUri: 'kanji:水',
    skillUris: ['kanji:水'],
    facets: [{ facet: 'reading', uri: 'kanji:水' }],
    activeMs: 4000,
    elapsedMs: 4000,
    timingProvenance: 'measured_fg',
    ...rest,
  };
}

function noonUtcForStudyDay(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, m - 1, d, 12, 0, 0);
}

test('03: Exact raw vs compacted rollup vs partial+rollup parity for 7 clean blind Fude, 24 failed MCQs, and 24 clean MCQs (activity feed reconciliation)', async () => {
  const studyDay = '2027-01-04'; // Monday
  const nowMs = noonUtcForStudyDay(studyDay);

  // Case A: 7 clean blind Fude E3_PRODUCTION items -> exact 105 EXP & complete in raw, compacted, partial+rollup, archive, merge!
  let fudeSave = createEmptySaveData();
  const fudeEvents: LedgerEventV2[] = [];
  for (let i = 1; i <= 7; i++) {
    const ev = makeLedgerEv({
      seq: i,
      studyDay,
      ts: nowMs - (10 - i) * 1000,
      arena: 'mode4_fude',
      modality: 'handwriting_svg',
      tier: 'E3_PRODUCTION',
      outcome: 'clean',
      facets: [{ facet: 'orthography', uri: 'kanji:水' }],
    });
    fudeEvents.push(ev);
    fudeSave = ingestLedgerEvent(fudeSave, ev).save;
  }
  const fudeRawOnly = evaluateDailyRituals(createEmptySaveData(), fudeEvents, nowMs);
  const fudeCompacted = evaluateDailyRituals(fudeSave, [], nowMs);
  const fudePartial = evaluateDailyRituals(fudeSave, fudeEvents.slice(0, 3), nowMs);
  const fudeBoth = evaluateDailyRituals(fudeSave, fudeEvents, nowMs);

  assert.equal(fudeRawOnly.dailyExp, 105);
  assert.equal(fudeRawOnly.dailyGoalComplete, true);
  assert.equal(fudeCompacted.dailyExp, 105, 'Compacted rollup must match raw 105 EXP (not 56!)');
  assert.equal(fudeCompacted.dailyGoalComplete, true);
  assert.equal(fudePartial.dailyExp, 105, 'Partial raw + rollup must not drop or double-count');
  assert.equal(fudeBoth.dailyExp, 105, 'Full raw + rollup must not double-count');

  // Round-trip reload (JSON + normalize) & multi-device archive merge preserves exact 105 EXP
  const reloadedSave = {
    ...JSON.parse(JSON.stringify(fudeSave)),
    ledger: normalizeLedgerState(JSON.parse(JSON.stringify(fudeSave.ledger))),
  };
  assert.equal(evaluateDailyRituals(reloadedSave, [], nowMs).dailyExp, 105);
  const makeArchive = (s: typeof fudeSave, evs: LedgerEventV2[]): KuroganeProfileArchiveV1 => ({
    format: LIFELONG_ARCHIVE_FORMAT,
    archiveVersion: 1,
    manifest: {
      exportedAt: nowMs,
      profileId: s.profileMeta!.profileId,
      sourceDeviceId: 'dev_test',
      schemaVersion: s.version,
      minCompatibleReaderVersion: 6,
      syncVector: s.profileMeta!.syncVector,
      ledgerEventCount: evs.length,
      airiNoteCount: 0,
      monthlySnapshotCount: 0,
      earliestStudyDay: studyDay,
      latestStudyDay: studyDay,
      integrity: { algorithm: 'fnv1a32', fnv1a32: '00000000' },
    },
    playerSave: s,
    preferences: {},
    archives: { ledgerEvents: evs, airiMemoriesOverflow: [], monthlySnapshots: [] },
  });
  const archObj = makeArchive(fudeSave, fudeEvents);
  const merged = mergeProfileArchives(archObj, archObj).mergedArchive;
  assert.equal(evaluateDailyRituals(merged.playerSave, [], nowMs).dailyExp, 105);

  // Case B: 24 failed MCQs -> exact 20 EXP & incomplete in BOTH raw and compacted rollup (not 108!)
  let failSave = createEmptySaveData();
  const failEvents: LedgerEventV2[] = [];
  for (let i = 1; i <= 24; i++) {
    const ev = makeLedgerEv({
      seq: i,
      studyDay,
      ts: nowMs - (30 - i) * 1000,
      arena: 'mode1_forge',
      tier: 'E2_RECOGNITION',
      outcome: 'failed',
      wrongAttempts: 3,
    });
    failEvents.push(ev);
    failSave = ingestLedgerEvent(failSave, ev).save;
  }
  const failRaw = evaluateDailyRituals(createEmptySaveData(), failEvents, nowMs);
  const failRollup = evaluateDailyRituals(failSave, [], nowMs);
  assert.equal(failRaw.dailyExp, 20);
  assert.equal(failRaw.dailyGoalComplete, false);
  assert.equal(failRollup.dailyExp, 20, '24 failed MCQs in rollup must equal raw 20 EXP (never 108!)');
  assert.equal(failRollup.dailyGoalComplete, false);

  // Case C: 24 clean MCQs -> exact 101 EXP AND activity bucket sums to 101 (never 96!)
  let cleanSave = createEmptySaveData();
  const cleanEvents: LedgerEventV2[] = [];
  for (let i = 1; i <= 24; i++) {
    const ev = makeLedgerEv({
      seq: i,
      studyDay,
      ts: nowMs - (30 - i) * 1000,
      arena: 'mode1_forge',
      tier: 'E2_RECOGNITION',
      outcome: 'clean',
    });
    cleanEvents.push(ev);
    cleanSave = ingestLedgerEvent(cleanSave, ev).save;
  }
  const cleanRaw = evaluateDailyRituals(createEmptySaveData(), cleanEvents, nowMs);
  const cleanCompacted = evaluateDailyRituals(cleanSave, [], nowMs);
  assert.equal(cleanRaw.dailyExp, 101);
  assert.equal(cleanCompacted.dailyExp, 101);
  assert.equal(
    cleanRaw.todayActivityFeed.reduce((s, b) => s + b.expEarned, 0),
    101,
    'Activity bucket must reconcile to 101 EXP (rounding at display only, never per-event 96!)'
  );
  assert.equal(
    cleanCompacted.todayActivityFeed.reduce((s, b) => s + b.expEarned, 0),
    101,
    'Compacted activity bucket must also reconcile to 101 EXP'
  );

  // Duplicate eventUid or dedupNonce must never award twice
  const dupEv = { ...cleanEvents[0] };
  const afterDup = ingestLedgerEvent(cleanSave, dupEv);
  assert.equal(afterDup.accepted, false);
  assert.equal(evaluateDailyRituals(afterDup.save, [...cleanEvents, dupEv], nowMs).dailyExp, 101);
});

test('03: Strict 5-completed-dailies weekly invariant, caps, legacy 44 EXP exclusion, workload immunity, and idempotent weekly bonus', () => {
  const mon = '2027-01-04';
  const days = Array.from({ length: 7 }, (_, i) => addStudyDays(mon, i)); // Mon..Sun

  // 1. One huge day (500+ EXP) + 3 tiny days -> ONLY 1 completed daily (20%), weeklyGoalComplete = false!
  let hugeSave = createEmptySaveData();
  const hugeEvents: LedgerEventV2[] = [];
  let seq = 1;
  // Monday: 35 clean blind Fude (~523 EXP on 1 day!)
  for (let i = 0; i < 35; i++) {
    const ev = makeLedgerEv({
      seq: seq++,
      studyDay: days[0],
      ts: noonUtcForStudyDay(days[0]) + i * 1000,
      arena: 'mode4_fude',
      tier: 'E3_PRODUCTION',
      outcome: 'clean',
    });
    hugeEvents.push(ev);
    hugeSave = ingestLedgerEvent(hugeSave, ev).save;
  }
  // Tue, Wed, Thu: 1 clean MCQ each (~4 EXP each)
  for (let d = 1; d <= 3; d++) {
    const ev = makeLedgerEv({
      seq: seq++,
      studyDay: days[d],
      ts: noonUtcForStudyDay(days[d]),
      arena: 'mode1_forge',
      tier: 'E2_RECOGNITION',
      outcome: 'clean',
    });
    hugeEvents.push(ev);
    hugeSave = ingestLedgerEvent(hugeSave, ev).save;
  }
  const hugeSnap = evaluateDailyRituals(hugeSave, hugeEvents, noonUtcForStudyDay(days[3]));
  assert.equal(hugeSnap.weeklyDailyGoalsTarget, 5);
  assert.equal(hugeSnap.weeklyDailyGoalsCompleted, 1, 'One huge day counts as AT MOST 1 completed daily');
  assert.equal(hugeSnap.weeklyPct, 20, '1/5 completed dailies = 20%');
  assert.equal(hugeSnap.weeklyGoalComplete, false, 'Huge single day + 3 tiny days cannot complete weekly');
  assert.ok(hugeSnap.weeklyExp <= 100 + 4 * 3 + 1, `Informational weeklyExp caps single-day contribution to daily target (got ${hugeSnap.weeklyExp})`);

  // 2. Five partial days (50 EXP each) with NO daily completion -> 0/5 (0%), weeklyGoalComplete = false
  let partialSave = createEmptySaveData();
  seq = 1;
  for (let d = 0; d < 5; d++) {
    for (let i = 0; i < 12; i++) {
      partialSave = ingestLedgerEvent(
        partialSave,
        makeLedgerEv({
          seq: seq++,
          studyDay: days[d],
          ts: noonUtcForStudyDay(days[d]) + i * 1000,
          arena: 'mode1_forge',
          tier: 'E2_RECOGNITION',
          outcome: 'clean',
        })
      ).save;
    }
  }
  const partialSnap = evaluateDailyRituals(partialSave, [], noonUtcForStudyDay(days[4]));
  assert.equal(partialSnap.weeklyDailyGoalsCompleted, 0);
  assert.equal(partialSnap.weeklyPct, 0);
  assert.equal(partialSnap.weeklyGoalComplete, false);

  // 3. Legacy 44 EXP sealed day + Rest Seal day must NOT count toward 5-day weekly completion
  let legacySave = createEmptySaveData();
  for (let i = 1; i <= 10; i++) {
    legacySave = ingestLedgerEvent(
      legacySave,
      makeLedgerEv({
        seq: i,
        studyDay: days[0],
        ts: noonUtcForStudyDay(days[0]) + i * 1000,
        arena: 'mode1_forge',
        tier: 'E2_RECOGNITION',
        outcome: 'clean',
      })
    ).save;
  }
  legacySave = {
    ...legacySave,
    rituals: {
      schema: 1,
      workloadTier: 'standard',
      restSeals: 1,
      restSealDays: [days[1]],
      restSealAwardedWeeks: [],
      sealedDays: [days[0]], // legacy 3-of-4 commission seal at ~42 EXP
      dailyHistory: {
        [days[0]]: {
          day: days[0],
          tier: 'standard',
          completedIds: ['due_consolidation', 'weakness_remediation', 'constructive_output'],
          sealed: true,
        },
      },
      weeklySynthesis: {},
    },
  };
  const legacySnap = evaluateDailyRituals(legacySave, [], noonUtcForStudyDay(days[1]));
  assert.equal(legacySnap.weeklyDailyGoalsCompleted, 0, 'Legacy 42 EXP seal & Rest Seal must NOT count as completed daily');
  assert.equal(legacySnap.weeklyPct, 0);

  // 4. Calendar ladder 0 -> 1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 7 completed dailies = 0..100%, idempotent bonus ONCE at day 5
  let ladderSave = createEmptySaveData();
  const baseXp = ladderSave.totalXp;
  seq = 1;
  const expectedPcts = [0, 20, 40, 60, 80, 100, 100, 100];
  assert.equal(evaluateDailyRituals(ladderSave, [], noonUtcForStudyDay(days[0])).weeklyPct, expectedPcts[0]);

  let xpAfterDay4 = 0;
  let xpAfterDay5 = 0;
  for (let d = 0; d < 7; d++) {
    for (let i = 0; i < 7; i++) {
      ladderSave = ingestLedgerEvent(
        ladderSave,
        makeLedgerEv({
          seq: seq++,
          studyDay: days[d],
          ts: noonUtcForStudyDay(days[d]) + i * 1000,
          arena: 'mode4_fude',
          tier: 'E3_PRODUCTION',
          outcome: 'clean',
        })
      ).save;
    }
    ladderSave = syncRitualMilestones(ladderSave, [], noonUtcForStudyDay(days[d]));
    const snap = evaluateDailyRituals(ladderSave, [], noonUtcForStudyDay(days[d]));
    assert.equal(snap.weeklyDailyGoalsCompleted, Math.min(5, d + 1));
    assert.equal(snap.weeklyPct, expectedPcts[d + 1]);
    assert.equal(snap.weeklyGoalComplete, d + 1 >= 5);
    assert.equal(snap.weeklyGoalComplete, snap.weeklyPct === 100, 'weeklyGoalComplete must match weeklyPct === 100');

    if (d === 3) xpAfterDay4 = ladderSave.totalXp;
    if (d === 4) {
      xpAfterDay5 = ladderSave.totalXp;
      assert.ok(xpAfterDay5 > xpAfterDay4 && xpAfterDay5 > baseXp, '5th completed daily awards weekly completion bonus');
      // Repeat sync/claim on day 5 must NOT double-award!
      const repeatSync = syncRitualMilestones(ladderSave, [], noonUtcForStudyDay(days[4]) + 60_000);
      assert.equal(repeatSync.totalXp, xpAfterDay5, 'Repeated sync must NEVER re-award weekly bonus');
    }
    if (d >= 5) {
      assert.equal(ladderSave.totalXp, xpAfterDay5, `Day ${d + 1} must NEVER grant a second weekly bonus`);
    }
  }

  // Changing workload from Standard (100) to Deep (140) must NOT retroactively un-complete past completed dailies!
  const afterDeepSwitch = setRitualWorkloadTier(ladderSave, 'deep');
  const deepSnap = evaluateDailyRituals(afterDeepSwitch, [], noonUtcForStudyDay(days[6]));
  assert.equal(deepSnap.weeklyDailyGoalsCompleted, 5, 'Switching to Deep workload must preserve already-completed days');
  assert.equal(deepSnap.weeklyGoalComplete, true);

  // Next week (Monday Jan 11) starts fresh at 0/5 (day 6/7 excess cannot carry forward!)
  const nextMon = addStudyDays(mon, 7);
  const nextWeekSnap = evaluateDailyRituals(ladderSave, [], noonUtcForStudyDay(nextMon));
  assert.equal(nextWeekSnap.weeklyDailyGoalsCompleted, 0, 'Day 6/7 completions cannot carry into next week');
  assert.equal(nextWeekSnap.weeklyPct, 0);
  assert.equal(nextWeekSnap.weeklyGoalComplete, false);
});

// =============================================================================
// SECTION 04 — Repair on/kun data and reading example coverage
// =============================================================================

test('04: Spotlight kanji (口, 気, 不, 直, 員, 明, 外, 間, 前, 好) have accurate on/kun classification, verified anchors, and Fude alignment', () => {
  // 口: on く must NOT match 口笛 (くちぶえ uses kun くち!)
  const kuchi = KANJI_BY_CHAR['口'];
  const kuchiGuide = buildKanjiNuanceGuide(kuchi);
  const kuchiKu = kuchiGuide.onReadings.find((r) => r.reading === 'く');
  assert.ok(kuchiKu && kuchiKu.example, '口 on reading く must have an authentic anchor');
  assert.notEqual(kuchiKu!.example!.word, '口笛', '口 on く must NEVER use kun word 口笛');
  assert.ok(kuchiKu!.example!.word.includes('口'));

  // 気: き is strictly ON (never duplicated in kun!)
  const ki = KANJI_BY_CHAR['気'];
  const kiGuide = buildKanjiNuanceGuide(ki);
  assert.equal(kiGuide.kunReadings.some((r) => r.reading === 'き'), false, '気 must not list き as kun');
  assert.equal(kiGuide.onReadings.some((r) => r.reading === 'き'), true, '気 lists き as on');

  // 不: rare kun ず must NOT attach 知らず (which does not contain 不!)
  const fu = KANJI_BY_CHAR['不'];
  const fuGuide = buildKanjiNuanceGuide(fu);
  const fuZu = fuGuide.kunReadings.find((r) => r.reading === 'ず');
  assert.ok(fuZu);
  assert.equal(fuZu!.isRareOrHyogai, true);
  if (fuZu!.example) {
    assert.ok(fuZu!.example.word.includes('不'), `不 ず example must contain 不 (got ${fuZu!.example.word})`);
  }
  assert.notEqual(fuZu!.example?.word, '知らず');

  // 直: straight/direct linked to ちょく (直線/直接), fix linked to なおす (直す)
  const choku = KANJI_BY_CHAR['直'];
  const chokuGuide = buildKanjiNuanceGuide(choku);
  const chokuOn = chokuGuide.onReadings.find((r) => r.reading === 'ちょく');
  assert.ok(chokuOn?.example && chokuOn.example.word.includes('直'));
  assert.match(chokuOn!.meaningGloss.toLowerCase(), /straight|direct/);

  // 員: on いん anchored, rare kun かず explicitly classified with honest explanation
  const inK = KANJI_BY_CHAR['員'];
  const inGuide = buildKanjiNuanceGuide(inK);
  assert.ok(inGuide.onReadings.find((r) => r.reading === 'いん')?.example?.word.includes('員'));
  const inKazu = inGuide.kunReadings.find((r) => r.reading === 'かず');
  assert.ok(inKazu && inKazu.isRareOrHyogai && inKazu.meaningGloss.length >= 15);

  // 明: あかるい / めい / みょう all anchored cleanly
  const mei = KANJI_BY_CHAR['明'];
  const meiGuide = buildKanjiNuanceGuide(mei);
  for (const r of [...meiGuide.kunReadings, ...meiGuide.onReadings]) {
    assert.ok(r.example && r.example.word.includes('明'), `明 ${r.kind}:${r.reading} must have verified anchor`);
  }

  // 外: そと (外), はずす (外す), がい (外国), げ (外科) all anchored cleanly!
  const soto = KANJI_BY_CHAR['外'];
  const sotoGuide = buildKanjiNuanceGuide(soto);
  const sotoGe = sotoGuide.onReadings.find((r) => r.reading === 'げ');
  assert.ok(sotoGe?.example && sotoGe.example.word.includes('外'), '外 on げ must have verified anchor (e.g. 外科)');

  // 間: けん must NOT match 期間限定 (which uses かん + 限 げん!), should use authentic けん compound (e.g. 世間)
  const aida = KANJI_BY_CHAR['間'];
  const aidaGuide = buildKanjiNuanceGuide(aida);
  const aidaKen = aidaGuide.onReadings.find((r) => r.reading === 'けん');
  assert.ok(aidaKen?.example && aidaKen.example.word.includes('間'));
  assert.notEqual(aidaKen!.example!.word, '期間限定', '間 on けん must NOT falsely match 期間限定');

  // 前: Fude kanji Listen audio MUST be まえ, never なまえ; all targets anchored
  const mae = KANJI_BY_CHAR['前'];
  assert.equal(resolveKanjiKunAudioText(mae), 'まえ');
  const maeGuide = buildKanjiNuanceGuide(mae);
  for (const r of [...maeGuide.kunReadings, ...maeGuide.onReadings]) {
    assert.ok(r.example && r.example.word.includes('前'));
  }

  // 好: Fude pronunciation targets mirror all readings with authentic anchors
  const suki = KANJI_BY_CHAR['好'];
  const fudeTargets = buildFudePronunciationTargets(suki);
  assert.ok(fudeTargets.some((t) => t.kind === 'on' && t.kana === 'こう' && t.writtenAnchor.includes('好')));
  assert.ok(fudeTargets.some((t) => t.kind === 'kun' && t.kana === 'すき' && t.writtenAnchor === '好き'));

  // Sense Map: no generic "focus on the core sense in everyday conversation, neighborhood signs, and daily routines"
  const note = buildEnglishRemainingUsageNote({ kanji: kuchi, focusMeaning: kuchi.meaning });
  assert.ok(
    !/neighborhood signs, and daily routines/i.test(note.summarySentence),
    `Sense Map should not use generic filler: ${note.summarySentence}`
  );
});

test('04: Full 2,227-kanji audit — zero duplicate on-only kun entries, zero examples missing target kanji, zero unclassified missing readings', () => {
  const missingTargetChar: string[] = [];
  const unresolvedCommon: string[] = [];
  const dupKunOn: string[] = [];

  for (const k of ALL_KANJI) {
    const g = buildKanjiNuanceGuide(k);
    const kunSet = new Set(g.kunReadings.map((r) => r.reading));
    const onSet = new Set(g.onReadings.map((r) => r.reading));
    for (const r of kunSet) {
      if (onSet.has(r) && k.char !== '差' && k.char !== '州') {
        dupKunOn.push(`${k.char}:${r}`);
      }
    }
    for (const r of [...g.kunReadings, ...g.onReadings]) {
      if (r.example && !r.example.word.includes(k.char)) {
        missingTargetChar.push(`${k.char}:${r.kind}:${r.reading}->${r.example.word}`);
      }
      if (!r.example && !r.usageNote && k.char !== '不' && k.char !== '員' && k.char !== '非' && k.char !== '未') {
        unresolvedCommon.push(`${k.char}:${r.kind}:${r.reading}`);
      }
      if (!r.example && r.coverageStatus === 'anchored') {
        unresolvedCommon.push(`${k.char}:${r.kind}:${r.reading}(marked anchored with no example)`);
      }
    }
  }

  assert.equal(dupKunOn.length, 0, `Duplicate on-only kun entries remaining: ${dupKunOn.slice(0, 10).join(', ')}`);
  assert.equal(missingTargetChar.length, 0, `Examples missing target kanji: ${missingTargetChar.join(', ')}`);
  assert.equal(
    unresolvedCommon.length,
    0,
    `Unresolved/unclassified reading records remaining (${unresolvedCommon.length}): ${unresolvedCommon.slice(0, 15).join(', ')}`
  );
});

// =============================================================================
// SECTION 01 — Optional Gemini-enhanced Usage & Nuance after the round
// =============================================================================

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => { map.set(k, v); },
    removeItem: (k) => { map.delete(k); },
  };
}

test('01: Post-round Gemini Usage & Nuance — multi-answer coverage, opt-in cache, cache-key isolation, offline failure, stale abort, and tone fixture', async () => {
  const sei = KANJI_BY_CHAR['生'];
  const ki = KANJI_BY_CHAR['気'];
  assert.ok(sei && ki);

  // 1. Prompt enforces warm teacher tone, qualitative commonness (no fake stats), and honest overlap
  const sysPrompt = buildNuanceGeminiSystemInstruction();
  assert.match(sysPrompt, /NEVER invent fake frequency statistics/i);
  assert.match(sysPrompt, /genuine overlap/i);
  assert.match(sysPrompt, /Do NOT mention scores, mistakes/i);

  // 2. Multi-answer tested set (including missed answers) builds canonical identities & distinct cache keys
  const multiAnswers = buildTestedAnswerIdentities({
    kanji: sei,
    promptType: 'hiragana',
    targetAnswers: ['いきる', 'うまれる', 'せい'],
  });
  assert.equal(multiAnswers.length, 3);
  assert.deepEqual(
    multiAnswers.map((a) => a.id),
    ['生:kun:いきる', '生:kun:うまれる', '生:on:せい']
  );

  const singleAnswer = buildTestedAnswerIdentities({
    kanji: sei,
    promptType: 'hiragana',
    targetAnswers: ['いきる'],
  });
  const keyMulti = buildNuanceGeminiCacheKey({ char: '生', promptType: 'hiragana', answers: multiAnswers });
  const keySingle = buildNuanceGeminiCacheKey({ char: '生', promptType: 'hiragana', answers: singleAnswer });
  assert.notEqual(keyMulti, keySingle, 'Changed sense/answer set must NEVER collide in cache');

  // Order-independence of answer set (no accidental cache miss from board shuffle)
  const keyMultiReversed = buildNuanceGeminiCacheKey({
    char: '生',
    promptType: 'hiragana',
    answers: [...multiAnswers].reverse(),
  });
  assert.equal(keyMulti, keyMultiReversed);

  // 3. Opt-in persistence: generating does NOT persist until Save is explicitly invoked
  const store = createMemoryStorage();
  const payload = buildNuanceGeminiRequestPayload({
    kanji: sei,
    promptType: 'hiragana',
    answers: multiAnswers,
  });

  let fetchCalls = 0;
  const mockFetcher: typeof fetch = async () => {
    fetchCalls += 1;
    return new Response(
      JSON.stringify({
        ok: true,
        model: 'gemini-2.5-flash-mock',
        data: {
          intro: '生 sits right at the heart of everyday Japanese for life, birth, and growth. Native speakers rely on the hiragana ending after the kanji to hear immediately which angle you mean.',
          usageInRealLife: 'In conversation, 生 almost always pairs with okurigana for verbs or joins another kanji in daily nouns like 生活 and 学生. Standalone 生 (なま) is common at restaurants for draft beer or raw ingredients.',
          answerSections: [
            {
              answerId: '生:kun:いきる',
              label: 'いきる',
              commonness: 'everyday',
              commonnessLabel: 'Everyday spoken & written',
              register: 'Spoken & written',
              explanation: '生きる (いきる) means living or being alive, both literally and in the sense of making the most of life.',
              examples: [
                { japanese: '元気に生きる', reading: 'げんきにいきる', english: 'to live energetically' },
              ],
            },
            {
              answerId: '生:kun:うまれる',
              label: 'うまれる',
              commonness: 'everyday',
              commonnessLabel: 'Everyday spoken & written',
              register: 'Spoken & written',
              explanation: '生まれる (うまれる) means to be born, and is also used naturally when a new idea or product comes into the world.',
              examples: [
                { japanese: '東京で生まれた', reading: 'とうきょうでうまれた', english: 'was born in Tokyo' },
              ],
            },
            {
              answerId: '生:on:せい',
              label: 'せい',
              commonness: 'everyday',
              commonnessLabel: 'Very common in compounds',
              register: 'Compounds (spoken & written)',
              explanation: 'せい is the go-to compound reading inside everyday nouns like 学生 (student) and 生活 (daily life).',
              examples: [
                { japanese: '毎日の生活', reading: 'まいにちのせいかつ', english: 'everyday life' },
              ],
            },
          ],
          comparisonNote: 'いきる and うまれる are both everyday verbs built from 生, where いきる focuses on living onward and うまれる focuses on coming into being. Both overlap cleanly in compounds using せい such as 人生 (human life).',
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  // Before request: cache is empty
  assert.equal(loadSavedGeminiNuance(payload.cacheKey, store), null);

  const genRes = await requestGeminiNuanceExplanation({ payload, fetcher: mockFetcher });
  assert.equal(genRes.ok, true);
  assert.equal(fetchCalls, 1);
  assert.equal(genRes.explanation!.answerSections.length, 3);
  assert.ok(genRes.explanation!.comparisonNote && genRes.explanation!.comparisonNote.includes('overlap'));
  assert.ok(!genRes.explanation!.intro.includes('—'), 'Zero em-dashes in teacher output');

  // STILL not persisted before explicit Save!
  assert.equal(loadSavedGeminiNuance(payload.cacheKey, store), null, 'Unapproved generation must NOT persist');

  // Explicit Save -> reload retrieves exact approved explanation without another Gemini call; changed key does NOT reuse it
  saveApprovedGeminiNuance(genRes.explanation!, store);
  const reloaded = loadSavedGeminiNuance(payload.cacheKey, store);
  assert.ok(reloaded && reloaded.intro === genRes.explanation!.intro);
  assert.equal(loadSavedGeminiNuance(keySingle, store), null, 'Different answer-set key must NOT reuse multi-answer cache');
  assert.equal(fetchCalls, 1, 'Cached view must not trigger another Gemini call');

  // Unsave clears cleanly
  removeSavedGeminiNuance(payload.cacheKey, store);
  assert.equal(loadSavedGeminiNuance(payload.cacheKey, store), null);

  // 4. Offline / provider failure leaves baseline intact and returns clean error
  const failRes = await requestGeminiNuanceExplanation({
    payload,
    fetcher: async () => new Response(JSON.stringify({ ok: false, fallback: true, reason: 'missing_api_key' }), { status: 200 }),
  });
  assert.equal(failRes.ok, false);
  assert.equal(failRes.offline, true);
  assert.ok(failRes.error && failRes.error.includes('Standard Usage & Nuance'));

  // 5. Stale delayed response aborted when changing rounds!
  const abortCtrl = new AbortController();
  const delayedPromise = requestGeminiNuanceExplanation({
    payload,
    signal: abortCtrl.signal,
    fetcher: async (_url, init) => {
      await new Promise((resolve) => setTimeout(resolve, 25));
      if (init?.signal?.aborted) {
        const err = new Error('Aborted');
        err.name = 'AbortError';
        throw err;
      }
      return mockFetcher(_url, init);
    },
  });
  abortCtrl.abort();
  const abortedRes = await delayedPromise;
  assert.equal(abortedRes.ok, false);
  assert.equal(abortedRes.aborted, true);
});

// =============================================================================
// SECTION 05 — Weekly Report: correct vocab identities, counts & time-bounded mastery
// =============================================================================

test('05: Weekly report deduplicates primaryUri/skillUris, resolves word:sense and fa: URIs, never shows "sense" or invents clean recalls from lifetime counters', () => {
  const studyDay = '2027-01-06';
  const nowMs = noonUtcForStudyDay(studyDay);
  const baseSave = createEmptySaveData();

  // Pick two distinct Living senses that share the exact same Japanese lemma if available, or 2 real senses
  const byLemma = new Map<string, typeof LIVING_SENSE_LEXICON[number][]>();
  for (const s of LIVING_SENSE_LEXICON) {
    const arr = byLemma.get(s.lemma) ?? [];
    arr.push(s);
    byLemma.set(s.lemma, arr);
  }
  const polyPair = Array.from(byLemma.values()).find((arr) => arr.length >= 2) ?? LIVING_SENSE_LEXICON.slice(0, 2);
  const senseA = polyPair[0];
  const senseB = polyPair[1];

  // Add a Field Archive entry
  const faEntry = {
    id: 'fa_custom_77',
    surface: '図書館',
    reading: 'としょかん',
    meaning: 'library',
    kanjiChars: ['図', '書', '館'],
    pos: 'noun' as const,
    source: 'manual' as const,
    addedAt: nowMs - 86_400_000 * 30, // added last month
    tags: [],
    srs: {
      stabilityDays: 14,
      difficulty: 4.5,
      reps: 5,
      lapses: 0,
      dueAt: nowMs + 86_400_000 * 14,
      lastReviewedAt: nowMs,
      state: 'review' as const,
    },
  };

  // Add a kanji with lifetime correctCount = 10 & lastSeenAt = today, but ZERO weekly ledger events & ZERO weekly viterbi observations!
  const lifetimeOnlyKanji = {
    ...normalizeKanjiProgress('水'),
    seenCount: 12,
    correctCount: 10,
    wrongCount: 0,
    lastSeenAt: nowMs,
    viterbiHistory: [], // NO timestamped observation this week!
  };

  const saveWithFixtures = {
    ...baseSave,
    progress: {
      ...baseSave.progress,
      水: lifetimeOnlyKanji,
    },
    fieldArchive: {
      version: 1 as const,
      entries: [faEntry as unknown as NonNullable<typeof baseSave.fieldArchive>['entries'][number]],
      harvests: [],
      totalReviews: 0,
    },
  };

  const events: LedgerEventV2[] = [
    // 1. One clean word:水曜日 event with BOTH primaryUri and skillUris containing word:水曜日 -> MUST count ONCE (not twice!)
    makeLedgerEv({
      seq: 1,
      studyDay,
      ts: nowMs - 50_000,
      arena: 'living_vocab',
      tier: 'E3_PRODUCTION',
      outcome: 'clean',
      primaryUri: 'word:水曜日',
      skillUris: ['word:水曜日', 'kanji:水'],
      facets: [{ facet: 'vocabulary', uri: 'word:水曜日' }],
    }),
    // Duplicate replay of exact same eventUid -> MUST NOT double count!
    makeLedgerEv({
      seq: 1,
      eventUid: 'dev_test:1',
      studyDay,
      ts: nowMs - 50_000,
      arena: 'living_vocab',
      tier: 'E3_PRODUCTION',
      outcome: 'clean',
      primaryUri: 'word:水曜日',
      skillUris: ['word:水曜日', 'kanji:水'],
      facets: [{ facet: 'vocabulary', uri: 'word:水曜日' }],
    }),
    // 2. Living sense URI (word:sense:<id>) -> MUST resolve to actual Japanese word + reading + sense gloss (NEVER "sense"!)
    makeLedgerEv({
      seq: 2,
      studyDay,
      ts: nowMs - 40_000,
      arena: 'living_vocab',
      tier: 'E3_PRODUCTION',
      outcome: 'clean',
      primaryUri: `word:sense:${senseA.senseId}`,
      skillUris: [`word:sense:${senseA.senseId}`],
      facets: [{ facet: 'vocabulary', uri: `word:sense:${senseA.senseId}` }],
    }),
    // 3. Second distinct sense (same surface if polysemous!) -> MUST stay distinct from senseA!
    makeLedgerEv({
      seq: 3,
      studyDay,
      ts: nowMs - 30_000,
      arena: 'living_vocab',
      tier: 'E3_PRODUCTION',
      outcome: 'failed',
      primaryUri: `word:sense:${senseB.senseId}`,
      skillUris: [`word:sense:${senseB.senseId}`],
      facets: [{ facet: 'vocabulary', uri: `word:sense:${senseB.senseId}` }],
    }),
    // 4. Field Archive fa:<entryId> URI -> MUST resolve to 図書館 (としょかん, library)!
    makeLedgerEv({
      seq: 4,
      studyDay,
      ts: nowMs - 20_000,
      arena: 'field_archive',
      tier: 'E4_DELAYED_RECALL',
      outcome: 'clean',
      primaryUri: 'fa:fa_custom_77',
      skillUris: ['fa:fa_custom_77'],
      facets: [{ facet: 'vocabulary', uri: 'fa:fa_custom_77', elapsedDaysSinceAnyExposure: 2 }],
    }),
    // 5. Unresolvable internal URI -> MUST NOT appear in wordReviews as learner vocabulary!
    makeLedgerEv({
      seq: 5,
      studyDay,
      ts: nowMs - 10_000,
      arena: 'living_vocab',
      tier: 'E2_RECOGNITION',
      outcome: 'clean',
      primaryUri: 'word:sense:nonexistent_internal_id_999',
      skillUris: ['word:sense:nonexistent_internal_id_999'],
      facets: [{ facet: 'vocabulary', uri: 'word:sense:nonexistent_internal_id_999' }],
    }),
  ];

  const report = buildAiriWeeklyLearningReport(saveWithFixtures, events, nowMs);

  // A. word:水曜日 counted ONCE (not 2x from primaryUri+skillUris and not 2x from replay!)
  const wed = report.wordReviews.find((w) => w.surface === '水曜日');
  assert.ok(wed, '水曜日 appears in wordReviews');
  assert.equal(wed!.cleanCount, 1, 'word:水曜日 must be counted ONCE, not twice');
  assert.equal(wed!.totalAttempts, 1);

  // B. Never display "sense" or internal IDs as Japanese vocabulary!
  assert.equal(
    report.wordReviews.some((w) => w.surface === 'sense' || w.surface.includes('nonexistent_internal_id')),
    false,
    `Internal URI token leaked into wordReviews: ${report.wordReviews.map((w) => w.surface).join(', ')}`
  );

  // C. Both Living senses resolve to real Japanese words and remain distinct!
  const wA = report.wordReviews.find((w) => w.id === `word:sense:${senseA.senseId}`);
  const wB = report.wordReviews.find((w) => w.id === `word:sense:${senseB.senseId}`);
  assert.ok(wA, `Sense A (${senseA.senseId}) resolved cleanly`);
  assert.equal(wA!.surface, senseA.lemma);
  assert.equal(wA!.reading, senseA.reading);
  assert.equal(wA!.cleanCount, 1);
  assert.ok(wB, `Sense B (${senseB.senseId}) kept distinct from Sense A`);
  assert.equal(wB!.surface, senseB.lemma);
  assert.equal(wB!.failedCount, 1);

  // D. Field Archive fa:fa_custom_77 resolves to 図書館 (としょかん, library)!
  const faWord = report.wordReviews.find((w) => w.surface === '図書館');
  assert.ok(faWord, 'Field Archive fa: URI must resolve to 図書館');
  assert.equal(faWord!.reading, 'としょかん');
  assert.equal(faWord!.meaning, 'library');
  assert.equal(faWord!.cleanCount, 1);

  // E. Kanji with lifetime correctCount=10 + lastSeenAt today but ZERO weekly clean tests:
  //    Wait: 水 appeared as linked context skillUri on event #1 (whose primaryUri is word:水曜日),
  //    and let's also test an isolated kanji 火 with lifetime correctCount=10 + lastSeenAt today and ZERO events!
  const saveLifetimeFire = {
    ...baseSave,
    progress: {
      火: {
        ...normalizeKanjiProgress('火'),
        seenCount: 10,
        correctCount: 10,
        lastSeenAt: nowMs,
        viterbiHistory: [],
      },
    },
  };
  const fireReport = buildAiriWeeklyLearningReport(saveLifetimeFire, [], nowMs);
  const fireItem = fireReport.kanjiReviews.find((k) => k.char === '火');
  assert.ok(fireItem, 'Touched kanji 火 is still shown transparently');
  assert.equal(fireItem!.cleanCount, 0, 'Lifetime correctCount=10 + lastSeenAt MUST NOT invent weekly clean=1');
  assert.notEqual(fireItem!.status, 'reliable', 'Must NOT claim Reliable without weekly clean observations');
  assert.equal(report.headlineStats.unresolvableEvidenceCount, 1, 'Unresolvable internal URI tracked separately without discarding history');

  // F. Zero-activity weekly report stays accessible without 5 dailies and reports 0 cleanly
  const emptyReport = buildAiriWeeklyLearningReport(createEmptySaveData(), [], nowMs);
  assert.equal(emptyReport.kanjiReviews.length, 0);
  assert.equal(emptyReport.wordReviews.length, 0);
  assert.equal(emptyReport.headlineStats.cleanRecalls, 0);
  assert.equal(emptyReport.headlineStats.dailyGoalsTarget, 5);

  // G. Old-week event excluded from current week; delayed independent recall in current week counts once; early->late trend computed
  const prevWeekDay = addStudyDays(studyDay, -10);
  const earlyDay = addStudyDays(studyDay, -5);
  const lateDay = studyDay;
  const trendEvents: LedgerEventV2[] = [
    makeLedgerEv({
      seq: 10,
      studyDay: prevWeekDay,
      ts: noonUtcForStudyDay(prevWeekDay),
      arena: 'mode1_forge',
      tier: 'E2_RECOGNITION',
      outcome: 'clean',
      primaryUri: 'kanji:山',
      skillUris: ['kanji:山'],
      facets: [{ facet: 'reading', uri: 'kanji:山' }],
    }),
    makeLedgerEv({
      seq: 11,
      studyDay: earlyDay,
      ts: noonUtcForStudyDay(earlyDay),
      arena: 'mode1_forge',
      tier: 'E2_RECOGNITION',
      outcome: 'failed',
      primaryUri: 'kanji:川',
      skillUris: ['kanji:川'],
      facets: [{ facet: 'reading', uri: 'kanji:川' }],
    }),
    makeLedgerEv({
      seq: 12,
      studyDay: earlyDay,
      ts: noonUtcForStudyDay(earlyDay) + 5_000,
      arena: 'mode1_forge',
      tier: 'E2_RECOGNITION',
      outcome: 'recovered',
      primaryUri: 'kanji:川',
      skillUris: ['kanji:川'],
      facets: [{ facet: 'reading', uri: 'kanji:川' }],
    }),
    makeLedgerEv({
      seq: 120,
      studyDay: earlyDay,
      ts: noonUtcForStudyDay(earlyDay) + 10_000,
      arena: 'mode1_forge',
      tier: 'E2_RECOGNITION',
      outcome: 'failed',
      primaryUri: 'kanji:木',
      skillUris: ['kanji:木'],
      facets: [{ facet: 'reading', uri: 'kanji:木' }],
    }),
    makeLedgerEv({
      seq: 121,
      studyDay: earlyDay,
      ts: noonUtcForStudyDay(earlyDay) + 15_000,
      arena: 'mode1_forge',
      tier: 'E2_RECOGNITION',
      outcome: 'failed',
      primaryUri: 'kanji:火',
      skillUris: ['kanji:火'],
      facets: [{ facet: 'reading', uri: 'kanji:火' }],
    }),
    makeLedgerEv({
      seq: 13,
      studyDay: lateDay,
      ts: noonUtcForStudyDay(lateDay),
      arena: 'mode1_forge',
      tier: 'E4_DELAYED_RECALL',
      outcome: 'clean',
      primaryUri: 'kanji:川',
      skillUris: ['kanji:川'],
      facets: [{ facet: 'reading', uri: 'kanji:川', elapsedDaysSinceAnyExposure: 5 }],
    }),
    makeLedgerEv({
      seq: 14,
      studyDay: lateDay,
      ts: noonUtcForStudyDay(lateDay) + 5_000,
      arena: 'mode1_forge',
      tier: 'E2_RECOGNITION',
      outcome: 'clean',
      primaryUri: 'kanji:日',
      skillUris: ['kanji:日'],
      facets: [{ facet: 'reading', uri: 'kanji:日' }],
    }),
    makeLedgerEv({
      seq: 15,
      studyDay: lateDay,
      ts: noonUtcForStudyDay(lateDay) + 10_000,
      arena: 'mode1_forge',
      tier: 'E2_RECOGNITION',
      outcome: 'clean',
      primaryUri: 'kanji:月',
      skillUris: ['kanji:月'],
      facets: [{ facet: 'reading', uri: 'kanji:月' }],
    }),
    makeLedgerEv({
      seq: 16,
      studyDay: lateDay,
      ts: noonUtcForStudyDay(lateDay) + 15_000,
      arena: 'mode1_forge',
      tier: 'E2_RECOGNITION',
      outcome: 'clean',
      primaryUri: 'kanji:金',
      skillUris: ['kanji:金'],
      facets: [{ facet: 'reading', uri: 'kanji:金' }],
    }),
  ];
  const trendReport = buildAiriWeeklyLearningReport(createEmptySaveData(), trendEvents, noonUtcForStudyDay(lateDay));
  assert.equal(trendReport.kanjiReviews.some((k) => k.char === '山'), false, 'Prior-week kanji 山 must not leak into current week');
  const kawa = trendReport.kanjiReviews.find((k) => k.char === '川');
  assert.ok(kawa);
  assert.equal(kawa!.cleanCount, 1, 'Delayed independent recall counts once');
  assert.equal(kawa!.failedCount, 1);
  assert.equal(kawa!.delayedRecallPassed, true);
  assert.equal(trendReport.headlineStats.delayedRecallsPassed, 1);
  assert.ok(trendReport.trendComparison.earlyCleanPct !== null && trendReport.trendComparison.lateCleanPct !== null);
  assert.ok((trendReport.trendComparison.withinWeekDeltaPct ?? 0) > 0, 'Early->late week improvement measured honestly');
});

// =============================================================================
// SECTION 06 & 07 — Aura Superimposer visual hierarchy & persistence
// =============================================================================

test('06: Aura Superimposer normalizes partial/duplicate/legacy orders, persists across reload & JSON import/export, and drives effective composite plan', () => {
  const defNorm = normalizeAuraLayerOrder(undefined);
  assert.equal(defNorm.length, 14);
  assert.equal(new Set(defNorm).size, 14);
  assert.equal(auraLayerOrderEqual(defNorm, DEFAULT_AURA_LAYER_ORDER), true);

  const messy = normalizeAuraLayerOrder(['kotodama', 'eclipse', 'kotodama', 'bogus_id', 'singularity']);
  assert.equal(messy.length, 14);
  assert.equal(new Set(messy).size, 14);
  assert.deepEqual(messy.slice(0, 3), ['kotodama', 'eclipse', 'singularity']);

  // Reference 6-Aura stack: Mercury T1 + Solaris T3 + Tsukiyomi T3 + Eclipse T4 + Singularity T3 + Aether T5
  const refTiers = {
    mercury: 1,
    solaris: 3,
    tsukiyomi: 3,
    eclipse: 4,
    singularity: 3,
    kotodama: 5,
  };

  // Order A: Aether BEHIND Singularity & Eclipse
  const orderAetherBehind = normalizeAuraLayerOrder([
    'tsukiyomi',
    'kotodama',
    'singularity',
    'eclipse',
    'mercury',
    'solaris',
  ]);
  const planBehind = resolveAuraCompositePlan({
    layerOrder: orderAetherBehind,
    activeTiers: refTiers,
    mercuryMaterialMode: 'bevel_only',
    eclipseVisualVariant: 'kintsugi',
    liveWebgl: { singularity: true, mercury: true, kotodama: true, kintsugi: true },
  });
  assert.ok(
    planBehind.zIndexByAura.kotodama < planBehind.zIndexByAura.singularity &&
      planBehind.zIndexByAura.kotodama < planBehind.zIndexByAura.eclipse,
    'Aether zIndex must sit behind both Singularity and Eclipse when ordered behind'
  );
  assert.deepEqual(
    planBehind.aetherLowerWebglAuras,
    [],
    'When Aether sits behind Singularity & Kintsugi, it must NOT refract them as lower layers'
  );
  assert.ok(planBehind.kanjiZIndex > planBehind.zIndexByAura.solaris, 'Kanji foreground stays legible above surface Auras');

  // Order B: Move Aether IN FRONT of Singularity & Eclipse
  const orderAetherFront = normalizeAuraLayerOrder([
    'tsukiyomi',
    'singularity',
    'eclipse',
    'kotodama',
    'mercury',
    'solaris',
  ]);
  const planFront = resolveAuraCompositePlan({
    layerOrder: orderAetherFront,
    activeTiers: refTiers,
    mercuryMaterialMode: 'bevel_only',
    eclipseVisualVariant: 'kintsugi',
    liveWebgl: { singularity: true, mercury: true, kotodama: true, kintsugi: true },
  });
  assert.ok(
    planFront.zIndexByAura.kotodama > planFront.zIndexByAura.singularity &&
      planFront.zIndexByAura.kotodama > planFront.zIndexByAura.eclipse,
    'Aether zIndex must sit IN FRONT of both Singularity and Eclipse when moved forward'
  );
  assert.deepEqual(
    planFront.aetherLowerWebglAuras,
    ['singularity', 'eclipse'],
    'When Aether moves in front of Singularity & Kintsugi, its refraction pass samples them in back-to-front order'
  );

  // Classic Eclipse also reorders between mid (below Aether) and front (above Aether) Canvas2D buckets!
  const classicBehind = resolveAuraCompositePlan({
    layerOrder: orderAetherBehind,
    activeTiers: refTiers,
    mercuryMaterialMode: 'anodized',
    eclipseVisualVariant: 'classic',
    liveWebgl: { singularity: true, mercury: true, kotodama: true, kintsugi: false },
  });
  const classicFront = resolveAuraCompositePlan({
    layerOrder: orderAetherFront,
    activeTiers: refTiers,
    mercuryMaterialMode: 'anodized',
    eclipseVisualVariant: 'classic',
    liveWebgl: { singularity: true, mercury: true, kotodama: true, kintsugi: false },
  });
  assert.equal(classicBehind.canvas2dFrontAuras.includes('eclipse'), true);
  assert.equal(classicFront.canvas2dMidAuras.includes('eclipse'), true);
  assert.equal(classicFront.aetherSamplesMidMotifs, true);

  // Persistence round-trip via window.localStorage mock + JSON export/import + legacy preset lacking layerOrder
  const mem = new Map<string, string>();
  const origWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window: unknown }).window = {
    localStorage: {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => { mem.set(k, v); },
      removeItem: (k: string) => { mem.delete(k); },
    },
    dispatchEvent: () => true,
  };
  try {
    const saved = saveAuraLayerOrder(orderAetherFront);
    assert.equal(auraLayerOrderEqual(saved.layerOrder, orderAetherFront), true);

    const reloaded = loadGlobalAuraConfig();
    assert.equal(auraLayerOrderEqual(reloaded.layerOrder, orderAetherFront), true, 'Saved order must survive reload');

    const exportedJson = exportGlobalAuraConfigJson(reloaded);
    resetAuraLayerOrder();
    assert.equal(auraLayerOrderEqual(loadGlobalAuraConfig().layerOrder, DEFAULT_AURA_LAYER_ORDER), true);
    const imported = importGlobalAuraConfigJson(exportedJson);
    assert.equal(imported.ok, true);
    if (imported.ok) {
      assert.equal(auraLayerOrderEqual(imported.config.layerOrder, orderAetherFront), true, 'JSON import restores saved layerOrder');
    }

    const legacyObj = JSON.parse(exportGlobalAuraConfigJson(createDefaultGlobalAuraConfig())) as Record<string, unknown>;
    delete legacyObj.layerOrder;
    mem.set(GLOBAL_AURA_CONFIG_KEY, JSON.stringify(legacyObj));
    const legacyLoaded = loadGlobalAuraConfig();
    assert.equal(auraLayerOrderEqual(legacyLoaded.layerOrder, DEFAULT_AURA_LAYER_ORDER), true, 'Legacy preset missing layerOrder falls back cleanly to default');
  } finally {
    if (origWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = origWindow;
    }
  }
});

// =============================================================================
// SECTION 08 — Animated Lumen Icon (faithful Orb Loader curve invariants)
// =============================================================================

test('08: LumenIcon Orb Loader shape curve preserves exact 12s cyclic star -> circle -> squircle -> clover morph', () => {
  const star = sampleLumenOrbShapeAt(0.0);
  const circle = sampleLumenOrbShapeAt(3.7);
  const squircle = sampleLumenOrbShapeAt(5.8);
  const clover = sampleLumenOrbShapeAt(8.4);
  const wrapped = sampleLumenOrbShapeAt(12.0);

  assert.ok(Math.abs(star.n - 0.6) < 0.05, `t=0 star exponent expected ~0.6, got ${star.n}`);
  assert.ok(Math.abs(circle.n - 2.0) < 0.08, `t=3.7 circle exponent expected ~2.0, got ${circle.n}`);
  assert.ok(squircle.n > 3.0, `t=5.8 squircle exponent expected >3.0, got ${squircle.n}`);
  assert.ok(clover.lobe < -0.1, `t=8.4 clover 4-fold notch expected <-0.1, got ${clover.lobe}`);
  assert.ok(Math.abs(wrapped.n - star.n) < 0.001, '12 s loop wraps seamlessly back to star');

  // Visual hierarchy invariants: living balance orb > restrained idle price orb; hovered price awakens expressively
  const balanceIdle = resolveLumenVariantProfile('balance', false);
  const priceIdle = resolveLumenVariantProfile('price', false);
  const priceHover = resolveLumenVariantProfile('price', true);
  assert.ok(balanceIdle.baseSpeed > priceIdle.baseSpeed, 'Balance orb evolves faster than restrained idle price orb');
  assert.ok(balanceIdle.morphAmp > priceIdle.morphAmp, 'Balance orb morphs more expressively than idle price orb');
  assert.ok(balanceIdle.glowBoost > priceIdle.glowBoost, 'Balance orb is more luminous than idle price orb');
  assert.ok(balanceIdle.restraint < priceIdle.restraint, 'Idle price orb is more restrained than balance orb');
  assert.ok(priceHover.baseSpeed > priceIdle.baseSpeed, 'Hovering a price orb accelerates its motion');
  assert.ok(priceHover.morphAmp > priceIdle.morphAmp, 'Hovering a price orb opens its morph amplitude');
  assert.ok(priceHover.glowBoost > priceIdle.glowBoost, 'Hovering a price orb boosts its luminosity');
  assert.ok(priceHover.scale > priceIdle.scale, 'Hovering a price orb gently enlarges it');
  assert.ok(priceHover.restraint < priceIdle.restraint, 'Hovering a price orb drops restraint');
});
