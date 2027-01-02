import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { KANJI_BY_CHAR } from '../data/kanjiCatalog';
import { ALL_IMMERSION_ENCOUNTERS } from '../data/livingImmersionAcademy';
import { evaluateLiveKanjiAura3 } from './aura2Engine';
import { buildAiriChoiceSpokenLine } from './airiVoiceDirector';
import { addFieldArchiveEntries, recordFieldArchiveReview } from './fieldArchiveEngine';
import {
  evaluateDrawnStroke,
  evaluateWholeKanjiDrawing,
  sampleKanjiVgStroke,
  type StrokePoint,
} from './kanjiStrokeEngine';
import { tokenizeWithFurigana } from './livingBuildDrills';
import {
  evaluateLearnerImmersionReadiness,
  isKanjiFamiliarToLearner,
} from './livingImmersion';
import { recordImmersion, recordImmersionQuestionOutcome } from './livingJapanese';
import {
  applyLumenTransition,
  computeCalibratedLumenBudget,
  computeMode1SessionStakes,
  createLumenLedgerState,
  resolveEvidenceQualityWeight,
} from './lumenStakesEngine';
import {
  buildKanjiAssociationTargets,
  buildReadingMatchedExamples,
  computeKanjiCoverageSummary,
  computeTypingParMs,
  evaluateActiveRecallSubmission,
  planMode1QuestionFormat,
  planMode1SessionFormats,
} from './mode1ActiveRecall';
import { evaluateMode1PsychometricRound } from './mode1SmartEngine';
import {
  synthesizeAiriCardGreeting,
  synthesizeAiriHesitationNudge,
  synthesizeAiriResolveReaction,
  synthesizeAiriSessionStart,
} from './airiFormula';
import { evaluateDailyRituals } from './ritualEngine';
import { applyActiveRecallOutcome, applyMode1Outcome, createEmptySaveData } from './storage';
import { evaluateForgeSubmission } from './typingForge';
import { getAttachedLedgerDrafts } from './learningLedger';

const DAY_MS = 86_400_000;
const BASE_TS = Date.UTC(2026, 11, 1, 12, 0, 0);

function loadKanjiVg(): Record<string, string[]> {
  const p = path.resolve(process.cwd(), 'public/data/kanjivg-strokes.json');
  return JSON.parse(fs.readFileSync(p, 'utf8')) as Record<string, string[]>;
}

// =============================================================================
// §01 — Adaptive daily commissions & beginner immersion readiness
// =============================================================================
test('§01: fresh & passive-exposure learners receive Contextual Vocabulary instead of untaught i+1 immersion', () => {
  const fresh = createEmptySaveData();
  const readinessFresh = evaluateLearnerImmersionReadiness(fresh);
  assert.equal(readinessFresh.readyForImmersion, false);
  const ritualFresh = evaluateDailyRituals(fresh, [], BASE_TS);
  const slotFresh = ritualFresh.commissions.find((c) => c.id === 'immersion_harvest');
  assert.ok(slotFresh);
  assert.equal(slotFresh.title, 'Contextual Vocabulary');
  assert.deepEqual(slotFresh.launchTarget, { kind: 'living', tab: 'senses' });

  // Passive exposure (seenCount > 0, correctCount = 0) and legacy Mode 2 MUST NOT count as familiar
  let passive = createEmptySaveData();
  passive.progress['水'] = {
    ...applyMode1Outcome(passive, {
      char: '水',
      score: 0,
      wrongAttempts: 2,
      hintsUsed: 0,
      skipped: true,
      lost: true,
      nowMs: BASE_TS,
    }).progress['水'],
    mode2Attempts: 12,
    correctCount: 0,
    readingCorrectCount: 0,
    writingCleanSolves: 0,
    masteredMeanings: [],
    masteredReadings: [],
    mastered: false,
  };
  assert.equal(isKanjiFamiliarToLearner(passive, '水'), false);
});

// =============================================================================
// §07 — Living Japanese furigana compound fidelity (`入口` -> `いりぐち`)
// =============================================================================
test('§07: tokenizeWithFurigana keeps compound readings intact (入口 -> いりぐち, never はいくち)', () => {
  const toks = tokenizeWithFurigana('入口はあちらです。東口はどこですか。出口で待っています。');
  const map = new Map(toks.filter((t) => t.reading).map((t) => [t.text, t.reading]));
  assert.equal(map.get('入口'), 'いりぐち');
  assert.equal(map.get('東口'), 'ひがしぐち');
  assert.equal(map.get('出口'), 'でぐち');
  assert.ok(!toks.some((t) => t.reading === 'はい' && t.text === '入'));
});

// =============================================================================
// §H — Field Archive self-rated/revealed reviews do NOT inflate independent Auras
// =============================================================================
test('§H: 水 Field Archive reproduction — self-rated Hard/Easy does NOT inflate Sakura, Tsukiyomi, Solaris or Quasar', () => {
  let save = createEmptySaveData();
  save = applyMode1Outcome(save, {
    char: '水',
    score: 100,
    wrongAttempts: 0,
    hintsUsed: 0,
    skipped: false,
    promptType: 'english',
    lockedCorrectTargets: ['water'],
    testedMeanings: ['water'],
    elapsedMs: 2500,
    nowMs: BASE_TS,
  });
  const before = evaluateLiveKanjiAura3('水', save.progress['水'], BASE_TS);
  const beforeSolaris = save.progress['水'].aura3?.solaris.independentCleanCount ?? 0;

  save = addFieldArchiveEntries(
    save,
    [
      {
        surface: '水',
        reading: 'みず',
        meaning: 'water',
        register: 'daily',
        sourceTag: 'Article / Book',
        usageNote: 'Common word for water.',
        kanjiInsight: 'Standalone kanji.',
        exampleSentenceJp: '水を飲みます。',
        exampleSentenceEn: 'I drink water.',
        sourceSentence: '水を飲みます。',
      },
    ],
    BASE_TS + 500
  );
  const entryId = save.fieldArchive!.entries[0].id;

  // Self-rated Hard with NO objective answer
  save = recordFieldArchiveReview(save, entryId, 'hard', 4000, BASE_TS + 1000, {
    selfRatedOnly: true,
    revealedBeforeAnswer: true,
  });
  const afterSelf = evaluateLiveKanjiAura3('水', save.progress['水'], BASE_TS + 1000);
  assert.equal(afterSelf.tiers.sakura, 0, 'Self-rated reveal must NOT unlock Sakura T1');
  assert.equal(afterSelf.tiers.tsukiyomi, 0, 'Self-rated reveal must NOT unlock Tsukiyomi');
  assert.equal(afterSelf.tiers.quasar, 0, 'Self-rated reveal must NOT unlock Quasar');
  assert.equal(
    save.progress['水'].aura3?.solaris.independentCleanCount ?? 0,
    beforeSolaris,
    'Self-rated reveal must NOT increment Solaris independent clean count'
  );
  assert.equal(getAttachedLedgerDrafts(save).at(-1)?.tier, 'E0_EXPOSURE');

  // 5 further daily self-rated Easy repeats
  for (let d = 1; d <= 5; d++) {
    save = recordFieldArchiveReview(save, entryId, 'easy', 3000, BASE_TS + d * DAY_MS, {
      selfRatedOnly: true,
    });
  }
  assert.equal(
    save.progress['水'].aura3?.solaris.independentCleanCount ?? 0,
    beforeSolaris,
    'Repeated self-rated Easy reviews must NOT farm Solaris cleans'
  );
  assert.equal(before.tiers.sakura, 0);
});

// =============================================================================
// §I — Living listening & duplicate Q1 evidence prevention
// =============================================================================
test('§I: imm_x_hanakin_meshi (深) — unheard guess gives 0 credit; confirmed audio + Q1 recordImmersion counts Solaris ONCE', () => {
  const enc = ALL_IMMERSION_ENCOUNTERS.find((e) => e.id === 'imm_x_hanakin_meshi');
  assert.ok(enc);
  const q = enc.questions[0];

  // Seed 深 with 1 clean Mode 1 meaning solve
  let base = createEmptySaveData();
  base = applyMode1Outcome(base, {
    char: '深',
    score: 100,
    wrongAttempts: 0,
    hintsUsed: 0,
    skipped: false,
    promptType: 'english',
    lockedCorrectTargets: ['deep'],
    testedMeanings: ['deep'],
    elapsedMs: 2400,
    nowMs: BASE_TS,
  });
  const baseSolaris = base.progress['深'].aura3?.solaris.independentCleanCount ?? 0;

  // Case A: Audio-first WITHOUT playback (unverified guess)
  const unheard = recordImmersionQuestionOutcome(base, {
    encounterId: enc.id,
    questionId: q.id,
    questionKind: q.kind,
    correct: true,
    usedEnglish: false,
    usedFurigana: false,
    audioFirst: true,
    heardAudio: false,
    transcriptRevealedBeforeAnswer: false,
    assessedWords: ['深夜', '飯テロ'],
    elapsedMs: 6000,
    now: BASE_TS + 5000,
  });
  assert.equal(unheard.progress['深'].aura3?.solaris.independentCleanCount ?? 0, baseSolaris);
  assert.equal(unheard.progress['深'].aura3?.hibiki.cleanCount ?? 0, 0);
  assert.equal(unheard.progress['深'].aura3?.context.cleanCount ?? 0, 0);

  // Case B: Confirmed audio-first + Q1 recordImmersion with skipKanjiAuraSync: true
  let heard = recordImmersionQuestionOutcome(base, {
    encounterId: enc.id,
    questionId: q.id,
    questionKind: q.kind,
    correct: true,
    usedEnglish: false,
    usedFurigana: false,
    audioFirst: true,
    heardAudio: true,
    transcriptRevealedBeforeAnswer: false,
    assessedWords: ['深夜', '飯テロ'],
    elapsedMs: 6000,
    now: BASE_TS + 10_000,
  });
  heard = recordImmersion(heard, enc.id, {
    id: (heard.living?.serial ?? 0) + 1,
    now: BASE_TS + 10_000,
    correct: true,
    usedTranslation: false,
    usedFurigana: false,
    elapsedMs: 6000,
    skipKanjiAuraSync: true,
  });
  assert.equal(
    heard.progress['深'].aura3?.solaris.independentCleanCount ?? 0,
    baseSolaris + 1,
    'One confirmed audio-first answer + Q1 sync must add STRICTLY +1 Solaris (not +2 or +3)'
  );
  assert.equal(heard.progress['深'].aura3?.hibiki.cleanCount ?? 0, 1);
});

// =============================================================================
// §J/J1 — Fude 5-metric handwriting evaluator
// =============================================================================
test('§J: middle-half strokes, tiny-dot taps, and out-of-order strokes fail; exact reference scores high', () => {
  const vg = loadKanjiVg();
  const paths = vg['並'];
  assert.ok(paths && paths.length >= 8);

  const exactRes = evaluateDrawnStroke({
    userPoints: sampleKanjiVgStroke(paths[0], 32),
    kanjiPaths: paths,
    expectedIndex: 0,
    strictness: 'blind',
  });
  assert.equal(exactRes.accepted, true);
  assert.ok(exactRes.accuracy >= 95);

  const halfPts: StrokePoint[] = sampleKanjiVgStroke(paths[0], 32).slice(8, 24);
  const halfRes = evaluateDrawnStroke({
    userPoints: halfPts,
    kanjiPaths: paths,
    expectedIndex: 0,
    strictness: 'blind',
  });
  assert.equal(halfRes.accepted, false, 'Middle-half stroke must be rejected');

  // Out-of-order stroke check
  const wrongOrder = evaluateDrawnStroke({
    userPoints: sampleKanjiVgStroke(paths[1], 32),
    kanjiPaths: paths,
    expectedIndex: 0,
    strictness: 'blind',
  });
  assert.equal(wrongOrder.accepted, false);
  assert.equal(wrongOrder.status, 'wrong_order');

  // Whole-kanji evaluation rejects incomplete strokes
  const badWhole = evaluateWholeKanjiDrawing({
    acceptedUserStrokes: paths.map((d) => sampleKanjiVgStroke(d, 32).slice(8, 24)),
    kanjiPaths: paths,
    strokeMetrics: paths.map(() => ({ coverage: 50, shape: 70, placement: 60, proportions: 50, order: 100 })),
    strokeAccuracies: paths.map(() => 58),
    mistakes: 0,
  });
  assert.equal(badWhole.passedBlindExam, false);
  assert.equal(badWhole.isFlawlessBlind, false);
});

// =============================================================================
// §K & §K1 — Typing identity, Active Recall round-first, zero leakage & §03 examples
// =============================================================================
test('§K: typingForge rejects みせ->みず, みづ!==みず exact, recognizes 食べた->食べる, disambiguates いっかい', () => {
  const mizu = KANJI_BY_CHAR['水'];
  const shoku = KANJI_BY_CHAR['食'];
  const ichi = KANJI_BY_CHAR['一'];

  const mise = evaluateForgeSubmission({
    rawInput: 'みせ',
    kanji: mizu,
    sessionReadings: [],
    sessionWordIds: [],
  });
  assert.equal(mise.accepted, false, 'みせ must NOT silently auto-accept as みず');

  const midzu = evaluateForgeSubmission({
    rawInput: 'みづ',
    kanji: mizu,
    sessionReadings: [],
    sessionWordIds: [],
  });
  assert.equal(midzu.accepted, false, 'Explicit kana みづ must NOT pass as exact みず via romaji equality');

  const tabeta = evaluateForgeSubmission({
    rawInput: '食べた',
    kanji: shoku,
    sessionReadings: [],
    sessionWordIds: [],
  });
  assert.equal(tabeta.accepted, true, 'Inflected 食べた should be recognized via japaneseConjugator');
  assert.ok(tabeta.entry?.displayText.includes('食べる'));
  assert.ok(!tabeta.entry?.displayText.includes('食べ物'));

  const ikkai = evaluateForgeSubmission({
    rawInput: 'いっかい',
    kanji: ichi,
    sessionReadings: [],
    sessionWordIds: [],
  });
  assert.equal(ikkai.accepted, false);
  assert.ok((ikkai.ambiguousCandidates?.length ?? 0) >= 2, 'いっかい should surface disambiguation candidates');
});

test('§K1 & §03: Active Recall single target, coverage summary, 毎 missing ごと -> 日ごと, and zero AI.RI leakage', () => {
  const mizu = KANJI_BY_CHAR['水'];
  const targets = buildKanjiAssociationTargets(mizu);
  const waterReadingTarget = targets.find((t) => t.kind === 'reading' && t.expectedCanonical === 'みず');
  assert.ok(waterReadingTarget);

  const ok = evaluateActiveRecallSubmission({ rawInput: 'みず', target: waterReadingTarget, kanji: mizu });
  assert.equal(ok.accepted, true);
  assert.equal(ok.outcome, 'clean');

  const wrong = evaluateActiveRecallSubmission({ rawInput: 'みづ', target: waterReadingTarget, kanji: mizu });
  assert.equal(wrong.accepted, false);
  assert.equal(wrong.outcome, 'typo_suggestion');

  // Round-first persistence logs real elapsedMs & targetHistory
  let save = createEmptySaveData();
  save = applyActiveRecallOutcome(save, {
    target: waterReadingTarget,
    clean: true,
    wrongAttempts: 0,
    elapsedMs: 6321,
    attemptId: 'ar_test_1',
    nowMs: BASE_TS,
  });
  assert.equal(save.progress['水'].targetHistory?.[waterReadingTarget.targetId]?.independentRecallPasses, 1);
  assert.equal(getAttachedLedgerDrafts(save).at(-1)?.elapsedMs, 6321);
  assert.equal(getAttachedLedgerDrafts(save).at(-1)?.tier, 'E3_PRODUCTION');
  assert.ok(computeTypingParMs(waterReadingTarget) >= 4800);

  const cov = computeKanjiCoverageSummary(mizu, save.progress['水']);
  assert.ok(cov.readingsIndependent >= 1 && cov.readingsTotal >= cov.readingsIndependent);

  const plan = planMode1QuestionFormat({
    kanji: mizu,
    progress: save.progress['水'],
    promptType: 'hiragana',
    answerTrack: 'hiragana',
    difficulty: 'adaptive',
    selectAllEnabled: true,
    questionIndex: 2,
    totalRounds: 10,
    activeRecallCountSoFar: 0,
  });
  assert.equal(plan.variant, 'active-recall');
  assert.ok(plan.activeRecallTarget);

  // §03: 毎 missing ごと must show 日ごと / 三日ごと, NOT only 毎日!
  const mai = KANJI_BY_CHAR['毎'];
  const examples = buildReadingMatchedExamples({
    kanji: mai,
    missedTargets: ['ごと'],
    lockedTargets: ['まい'],
    maxCount: 4,
  });
  assert.equal(examples[0]?.source, 'missed');
  assert.ok(examples[0]?.word.includes('ごと'), `Expected ごと example first, got ${examples[0]?.word}`);

  // §04: suppressReading prevents reading leak
  const suppressed = buildAiriChoiceSpokenLine({
    choice: 'one',
    currentKanji: KANJI_BY_CHAR['一'],
    outcome: 'correct',
    suppressReading: true,
    seed: 1,
  });
  assert.ok(!suppressed.text.startsWith('いち。'));
});

// =============================================================================
// §A–E — Lumen Stakes engine bounds, idempotency & Hard mode locked shop
// =============================================================================
test('§C–E: Lumen ledger is idempotent, bounded, refunds never mint currency, and Hard mode locks shop', () => {
  let state = createLumenLedgerState(10, 20);
  state = applyLumenTransition(state, { eventId: 'spend-1', kind: 'spend', amount: 4 });
  assert.equal(state.balance, 6);
  // Duplicate eventId ignored
  state = applyLumenTransition(state, { eventId: 'spend-1', kind: 'spend', amount: 4 });
  assert.equal(state.balance, 6);
  // Over-refund capped at prior spent
  state = applyLumenTransition(state, { eventId: 'refund-1', kind: 'refund', amount: 99 });
  assert.equal(state.balance, 10);
  assert.equal(state.refunded, 4);

  const queue = [KANJI_BY_CHAR['一'], KANJI_BY_CHAR['二'], KANJI_BY_CHAR['三']];
  const hardBudget = computeCalibratedLumenBudget(queue, {}, false, { difficulty: 'hard', choiceCount: 12 });
  assert.equal(hardBudget.shopLocked, true);
  assert.equal(hardBudget.startingPoints, 0);

  const stakes = computeMode1SessionStakes({
    queue,
    progressMap: {},
    difficulty: 'adaptive',
    choiceCount: 8,
    stage: 1,
    selectAllEnabled: true,
    answerTrack: 'dual',
    isSurvivalMode: false,
  });
  assert.ok(stakes.expectedAccuracyPct >= 10 && stakes.expectedAccuracyPct <= 98);
  assert.ok(stakes.stakesMultiplier >= 0.85 && stakes.stakesMultiplier <= 1.85);
  assert.ok(resolveEvidenceQualityWeight({ mode: 'field_archive', isIndependent: true, isRepeatSameContext: true }).weight === 0);
});

// =============================================================================
// DOT QA FIX PASS — Regression Coverage for All 6 Independent QA Blockers
// =============================================================================
test('DOT #1: Active Recall reading targets reject copying visible cue words and bare stems', () => {
  const kai = KANJI_BY_CHAR['回'];
  const targets = buildKanjiAssociationTargets(kai);
  const mawaru = targets.find((t) => t.kind === 'reading' && t.expectedCanonical === 'まわる');
  assert.ok(mawaru, 'Expected 回:kun:まわる target');
  assert.equal(mawaru.acceptedKanji, undefined, 'Reading target must NEVER accept kanji copy');
  assert.equal(mawaru.exampleWord, '回る', '回 まわる must pair with 回る, not 着回し');
  assert.ok(!mawaru.cuePrimary.includes('着回し'));

  const copyShown = evaluateActiveRecallSubmission({ rawInput: '回る', target: mawaru, kanji: kai });
  assert.equal(copyShown.accepted, false);
  assert.equal(copyShown.outcome, 'wrong');

  const copyOldBug = evaluateActiveRecallSubmission({ rawInput: '着回し', target: mawaru, kanji: kai });
  assert.equal(copyOldBug.accepted, false);

  const bareStem = evaluateActiveRecallSubmission({ rawInput: 'まわ', target: mawaru, kanji: kai });
  assert.equal(bareStem.accepted, false, 'Bare stem まわ must NOT pass full kun recall まわる');
  assert.equal(bareStem.outcome, 'typo_suggestion');

  const exactKana = evaluateActiveRecallSubmission({ rawInput: 'まわる', target: mawaru, kanji: kai });
  assert.equal(exactKana.accepted, true);
  assert.equal(exactKana.outcome, 'clean');

  const exactRomaji = evaluateActiveRecallSubmission({ rawInput: 'mawaru', target: mawaru, kanji: kai });
  assert.equal(exactRomaji.accepted, true);
});

test('DOT #2: 生 anchors verify glyph-to-pronunciation, English credits typed sense identity, and kind:word targets work', () => {
  const sei = KANJI_BY_CHAR['生'];
  const seiTargets = buildKanjiAssociationTargets(sei);
  const ikiru = seiTargets.find((t) => t.kind === 'reading' && t.expectedCanonical === 'いきる');
  const umareru = seiTargets.find((t) => t.kind === 'reading' && t.expectedCanonical === 'うまれる');
  assert.ok(ikiru && umareru);
  assert.equal(ikiru.exampleWord, '生きる');
  assert.equal(umareru.exampleWord, '生まれる');
  assert.ok(!ikiru.cuePrimary.includes('同級生'));
  assert.ok(!umareru.cuePrimary.includes('同級生'));
  assert.equal(evaluateActiveRecallSubmission({ rawInput: '同級生', target: ikiru, kanji: sei }).accepted, false);

  // English meaning recall credits the ACTUAL submitted sense ("live" vs "life", "liquid" vs "water")
  const seiLife = seiTargets.find((t) => t.kind === 'meaning' && t.expectedCanonical.toLowerCase() === 'life');
  assert.ok(seiLife);
  const liveEval = evaluateActiveRecallSubmission({ rawInput: 'live', target: seiLife, kanji: sei });
  assert.equal(liveEval.accepted, true);
  assert.equal(liveEval.matchedForm, 'live');
  assert.equal(liveEval.resolvedForm, 'live');
  assert.equal(liveEval.resolvedTargetId, '生:meaning:live');

  let save = createEmptySaveData();
  save = applyActiveRecallOutcome(save, {
    target: seiLife,
    clean: true,
    wrongAttempts: 0,
    elapsedMs: 3100,
    resolvedTargetId: liveEval.resolvedTargetId,
    resolvedForm: liveEval.resolvedForm,
    attemptId: 'dot2_live',
    nowMs: BASE_TS,
  });
  assert.ok(save.progress['生'].masteredMeanings.includes('live'));
  assert.ok(!save.progress['生'].masteredMeanings.includes('life'), 'Typing "live" must NOT credit "life"');
  assert.equal(save.progress['生'].targetHistory?.['生:meaning:live']?.independentRecallPasses, 1);

  const mizu = KANJI_BY_CHAR['水'];
  const mizuTargets = buildKanjiAssociationTargets(mizu);
  const mizuWater = mizuTargets.find((t) => t.kind === 'meaning' && t.expectedCanonical.toLowerCase() === 'water')!;
  const liquidEval = evaluateActiveRecallSubmission({ rawInput: 'liquid', target: mizuWater, kanji: mizu });
  assert.equal(liquidEval.accepted, true);
  assert.equal(liquidEval.matchedForm, 'liquid');
  assert.equal(liquidEval.resolvedTargetId, '水:meaning:liquid');

  // Genuine single-word targets (`kind: 'word'`) exist and NEVER reveal the Japanese answer in cuePrimary
  const seiWords = seiTargets.filter((t) => t.kind === 'word');
  assert.ok(seiWords.length >= 1, 'Expected kind:word targets for 生');
  for (const w of seiWords) {
    assert.ok(!w.cuePrimary.includes(w.expectedCanonical), `Word cue must NEVER display answer ${w.expectedCanonical}`);
  }
  const ikiruWord = seiWords.find((w) => w.expectedCanonical === '生きる')!;
  assert.ok(ikiruWord);
  assert.equal(evaluateActiveRecallSubmission({ rawInput: '生きる', target: ikiruWord, kanji: sei }).accepted, true);
  assert.equal(evaluateActiveRecallSubmission({ rawInput: 'いきる', target: ikiruWord, kanji: sei }).accepted, true);
  save = applyActiveRecallOutcome(save, {
    target: ikiruWord,
    clean: true,
    wrongAttempts: 0,
    elapsedMs: 3600,
    attemptId: 'dot2_word_ikiru',
    nowMs: BASE_TS + 10_000,
  });
  assert.ok(save.progress['生'].typedWordIds.includes('生きる'));
  assert.ok((save.progress['生'].masteredHiraganaWords ?? []).includes('生きる'));
});

test('DOT #3: targetHistory recognitionPasses, target-specific adaptive planner (no untaught ambush), and FSRS clock updates', () => {
  const mizu = KANJI_BY_CHAR['水'];
  const mizuMizu = buildKanjiAssociationTargets(mizu).find(
    (t) => t.kind === 'reading' && t.expectedCanonical === 'みず'
  )!;

  // 1. Solving ONLY English meaning ("water") updates water recognitionPasses, NOT readings!
  let save = createEmptySaveData();
  save = applyMode1Outcome(save, {
    char: '水',
    score: 100,
    wrongAttempts: 0,
    hintsUsed: 0,
    skipped: false,
    promptType: 'english',
    lockedCorrectTargets: ['water'],
    testedMeanings: ['water'],
    elapsedMs: 2200,
    nowMs: BASE_TS,
  });
  assert.equal(save.progress['水'].targetHistory?.['水:meaning:water']?.recognitionPasses, 1);
  assert.equal(save.progress['水'].targetHistory?.['水:meaning:water']?.independentRecallPasses, 0);

  // Adaptive planner MUST NOT ambush learner with untaught Hiragana reading after unrelated English solve!
  const untaughtPlan = planMode1QuestionFormat({
    kanji: mizu,
    progress: save.progress['水'],
    promptType: 'hiragana',
    answerTrack: 'hiragana',
    difficulty: 'adaptive',
    selectAllEnabled: true,
    questionIndex: 2,
    totalRounds: 10,
    activeRecallCountSoFar: 0,
    nowMs: BASE_TS + 60_000,
  });
  assert.notEqual(untaughtPlan.variant, 'active-recall', 'Must not test untaught reading after unrelated meaning solve');

  // 2. Clean Hiragana recognition of みず increments recognitionPasses (NOT independentRecallPasses)
  save = applyMode1Outcome(save, {
    char: '水',
    score: 100,
    wrongAttempts: 0,
    hintsUsed: 0,
    skipped: false,
    promptType: 'hiragana',
    lockedCorrectTargets: ['みず'],
    testedMeanings: ['みず'],
    elapsedMs: 2400,
    nowMs: BASE_TS + 120_000,
  });
  assert.equal(save.progress['水'].targetHistory?.['水:kun:みず']?.recognitionPasses, 1);
  assert.equal(save.progress['水'].targetHistory?.['水:kun:みず']?.independentRecallPasses, 0);
  const readingClockBefore = save.progress['水'].retrievalV1?.reading;
  assert.ok(readingClockBefore);

  // Now Adaptive planner DOES select active-recall specifically for recognized target みず!
  const readyPlan = planMode1QuestionFormat({
    kanji: mizu,
    progress: save.progress['水'],
    promptType: 'hiragana',
    answerTrack: 'hiragana',
    difficulty: 'adaptive',
    selectAllEnabled: true,
    questionIndex: 1,
    totalRounds: 10,
    activeRecallCountSoFar: 0,
    nowMs: BASE_TS + 180_000,
  });
  assert.equal(readyPlan.variant, 'active-recall');
  assert.equal(readyPlan.activeRecallTarget?.openRecallMode, true);
  assert.equal(readyPlan.activeRecallTarget?.targetId, '水:open_recall');

  // 3. Clean Active Recall typing 1 day later updates reading FSRS clock & stability!
  save = applyActiveRecallOutcome(save, {
    target: mizuMizu,
    clean: true,
    wrongAttempts: 0,
    elapsedMs: 3200,
    attemptId: 'dot3_ar_fsrs',
    nowMs: BASE_TS + DAY_MS,
  });
  const readingClockAfter = save.progress['水'].retrievalV1?.reading;
  assert.ok(readingClockAfter);
  assert.ok(readingClockAfter.tested > readingClockBefore.tested, 'Active Recall must advance FSRS reading tested timestamp');
  assert.ok(readingClockAfter.stability > readingClockBefore.stability, 'Clean delayed Active Recall must raise FSRS reading stability');
});

test('DOT #4: applyActiveRecallOutcome is strictly idempotent on duplicate attemptId and Mercury stores one canonical targetKey', () => {
  const mizu = KANJI_BY_CHAR['水'];
  const mizuMizu = buildKanjiAssociationTargets(mizu).find(
    (t) => t.kind === 'reading' && t.expectedCanonical === 'みず'
  )!;
  const base = createEmptySaveData();
  const once = applyActiveRecallOutcome(base, {
    target: mizuMizu,
    clean: true,
    wrongAttempts: 0,
    elapsedMs: 3200,
    attemptId: 'same-attempt',
    nowMs: BASE_TS,
  });
  const twice = applyActiveRecallOutcome(once, {
    target: mizuMizu,
    clean: true,
    wrongAttempts: 0,
    elapsedMs: 3200,
    attemptId: 'same-attempt',
    nowMs: BASE_TS,
  });
  assert.equal(twice.totalXp, once.totalXp, 'Duplicate attemptId must not double XP');
  assert.equal(twice.progress['水'].aura3?.mercury.cleanCount, 1, 'Duplicate attemptId must not double Mercury cleanCount');
  assert.equal(twice.progress['水'].targetHistory?.[mizuMizu.targetId]?.attempts, 1, 'Duplicate attemptId must not double targetHistory attempts');
  assert.deepEqual(
    twice.progress['水'].aura3?.mercury.targetKeys,
    ['水:kun:みず'],
    'Single recall must store ONE canonical logical target key, not both logical ID and alias'
  );
});

test('DOT #5: AI.RI is format-aware on active-recall rounds, cites reading-matched resolve examples, and surfaces Archive badges', () => {
  const kai = KANJI_BY_CHAR['回'];
  const mawaru = buildKanjiAssociationTargets(kai).find((t) => t.expectedCanonical === 'まわる')!;
  const arCtx = {
    kanji: kai,
    progress: undefined,
    promptType: 'hiragana' as const,
    questionVariant: 'active-recall' as const,
    activeRecallTarget: mawaru,
    shopLocked: true,
    choices: [],
    targetMeanings: ['まわる'],
    wrongChoices: [],
    lockedCorrectMulti: [],
    isSelectAll: false,
    hintsRevealed: 0,
    attemptsLeft: 2,
    maxAttempts: 2,
    liveCombo: 0,
    lossStreak: 0,
    sessionEarlierChars: ['一'],
    cardIndex: 1,
    totalCards: 10,
  };
  const open = synthesizeAiriCardGreeting(arCtx);
  const start = synthesizeAiriSessionStart({ ctx: { ...arCtx, cardIndex: 0 }, stage: 1, difficulty: 'hard', roundCount: 10 });
  const nudge = synthesizeAiriHesitationNudge(arCtx);
  for (const pkt of [open, start, nudge]) {
    const low = pkt.enBody.toLowerCase();
    assert.ok(!low.includes('hiragana tiles'), `Active recall dialogue must not mention tiles: ${pkt.enBody}`);
    assert.ok(!low.includes('ask me for'), `Shop-locked active recall must not invite asking for hints: ${pkt.enBody}`);
    assert.ok(!pkt.enBody.includes('まわる'), `Pre-answer dialogue must not leak expected reading: ${pkt.enBody}`);
  }

  const resolved = synthesizeAiriResolveReaction(
    { ...arCtx, lockedCorrectMulti: ['まわる'] },
    {
      lost: false,
      gaveUp: false,
      partialCredit: false,
      wrongAttempts: 0,
      hintsUsed: 0,
      speedBonus: 15,
      elapsedMs: 2400,
      nextCombo: 2,
      wasSlumping: false,
      isHardDifficulty: true,
    }
  );
  assert.ok(resolved.enBody.includes('回る'), `Resolve for まわる should cite 回る, got: ${resolved.enBody}`);
  assert.ok(!resolved.enBody.includes('今回'), `Resolve for まわる must NOT cite 今回 (こんかい), got: ${resolved.enBody}`);

  // Field Archive badge integration (non-mandatory)
  let saveWithArchive = createEmptySaveData();
  saveWithArchive = addFieldArchiveEntries(
    saveWithArchive,
    [
      {
        surface: '回る',
        reading: 'まわる',
        meaning: 'to revolve',
        register: 'daily',
        sourceTag: 'Article / Book',
        usageNote: 'To spin or go around.',
        kanjiInsight: '回 kun reading.',
        exampleSentenceJp: '地球が回る。',
        exampleSentenceEn: 'The Earth revolves.',
        sourceSentence: '地球が回る。',
      },
    ],
    BASE_TS
  );
  const archExamples = buildReadingMatchedExamples({
    kanji: kai,
    save: { fieldArchive: saveWithArchive.fieldArchive, living: saveWithArchive.living },
    maxCount: 4,
  });
  assert.ok(
    archExamples.some((ex) => ex.source === 'archive' && ex.tagLabel === 'From Archive'),
    'Field Archive entry should surface From Archive badge when present'
  );
});

test('DOT #6: Setup Stakes Preview syncs planned Active Recall formats, roundWeights, realized evidenceWeight, and typing par', () => {
  const queue = [KANJI_BY_CHAR['一'], KANJI_BY_CHAR['水'], KANJI_BY_CHAR['生'], KANJI_BY_CHAR['回']];
  let save = createEmptySaveData();
  save = applyMode1Outcome(save, {
    char: '水',
    score: 100,
    wrongAttempts: 0,
    hintsUsed: 0,
    skipped: false,
    promptType: 'hiragana',
    lockedCorrectTargets: ['みず'],
    testedMeanings: ['みず'],
    elapsedMs: 2200,
    nowMs: BASE_TS,
  });

  const planned = planMode1SessionFormats({
    queue,
    progressMap: save.progress,
    answerTrack: 'hiragana',
    difficulty: 'hard',
    selectAllEnabled: true,
    choiceCount: 12,
    nowMs: BASE_TS + 60_000,
  });
  const arIdx = planned.findIndex((p) => p.variant === 'active-recall');
  assert.ok(arIdx >= 0, 'Expected at least one planned Active Recall round in Hard session');

  const stakes = computeMode1SessionStakes({
    queue,
    progressMap: save.progress,
    stage: 1,
    difficulty: 'hard',
    choiceCount: 12,
    selectAllEnabled: true,
    answerTrack: 'hiragana',
    isSurvivalMode: false,
    plannedFormats: planned.map((p) => ({
      promptType: p.promptType,
      format: p.format,
      targetKey: p.activeRecallTarget?.targetId,
    })),
    nowMs: BASE_TS + 60_000,
  });
  assert.equal(stakes.roundWeights.length, queue.length);
  const meanWeight = Number(
    (stakes.roundWeights.reduce((a, b) => a + b, 0) / stakes.roundWeights.length).toFixed(2)
  );
  assert.equal(stakes.stakesMultiplier, meanWeight, 'Displayed stakesMultiplier must equal exact mean of realized roundWeights');
  assert.ok(stakes.typingWeight !== null && stakes.typingWeight > stakes.choiceWeight);

  // Applying realized roundWeights[arIdx] writes that EXACT weight into Mercury evidence
  const arSlot = planned[arIdx];
  const expectedWeight = stakes.roundWeights[arIdx];
  const afterAr = applyActiveRecallOutcome(save, {
    target: arSlot.activeRecallTarget!,
    clean: true,
    wrongAttempts: 0,
    elapsedMs: 4200,
    difficulty: 'hard',
    evidenceWeight: expectedWeight,
    attemptId: 'dot6_weight_sync',
    nowMs: BASE_TS + 120_000,
  });
  assert.equal(
    afterAr.progress[arSlot.char].aura3?.mercury.weightedScore,
    expectedWeight,
    'Realized Mercury weightedScore must exactly match locked Stakes Preview round weight'
  );

  // Typing par override in evaluateMode1PsychometricRound uses typing par (not 3.5s MCQ par!)
  const typingPar = computeTypingParMs(arSlot.activeRecallTarget!);
  const evalTyping = evaluateMode1PsychometricRound({
    wrongAttempts: 0,
    hintsUsed: 0,
    lost: false,
    gaveUp: false,
    elapsedMs: 4200,
    choiceCount: 6,
    baselineChoiceCount: 6,
    difficulty: 'hard',
    parMsOverride: typingPar,
  });
  assert.equal(evalTyping.parMs, typingPar);
  assert.ok(evalTyping.parMs > 4500 && evalTyping.speedBonus > 0, '4.2s typing solve must beat typing par and earn speed bonus');
});
