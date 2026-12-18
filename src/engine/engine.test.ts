import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_KANJI, KANJI_BY_STAGE, STAGE_METADATA } from '../data/kanjiCatalog';
import {
  buildContextSentence,
  buildMode1Hints,
  buildSimpleSpecializedSentence,
  getUnifiedReadings,
} from '../data/sentenceEngine';
import { kanaToRomaji, katakanaToHiragana } from '../utils/japanese';
import { evaluateKanjiAuras } from './auras';
import {
  computeStruggleIndex,
  evaluateMode1Score,
  evaluateMode2Score,
  evaluateMode3Score,
  evaluateSpecializedScore,
  isKanjiAcquainted,
  isKanjiMode3Eligible,
  isKanjiStruggling,
  SPECIALIZED_UNLOCK_THRESHOLD,
} from './scoring';
import {
  buildMode1Choices,
  buildMode25SentenceOptions,
  buildMode2KanjiOptions,
  buildMode3Trial,
  buildSpecializedKanjiGrid,
  computeAdaptivePriority,
  getStrugglingKanji,
  selectMode1RoundQueue,
  selectMode2Queue,
  selectMode3Queue,
  selectSpecializedLessonQueue,
} from './scheduler';
import {
  applyMode1Outcome,
  applyMode2Outcome,
  applyMode3Outcome,
  applySpecializedOutcome,
  createEmptyKanjiProgress,
  createEmptySaveData,
  normalizePlayerSave,
} from './storage';

test('catalog contains exactly 1,000 unique valid kanji across 4 stages with scaled choice counts', () => {
  assert.equal(ALL_KANJI.length, 1000);
  assert.equal(KANJI_BY_STAGE[1].length, 200);
  assert.equal(KANJI_BY_STAGE[2].length, 250);
  assert.equal(KANJI_BY_STAGE[3].length, 250);
  assert.equal(KANJI_BY_STAGE[4].length, 300);
  assert.equal(STAGE_METADATA[1].mode1ChoiceCount, 6);
  assert.equal(STAGE_METADATA[2].mode1ChoiceCount, 8);
  assert.equal(STAGE_METADATA[3].mode1ChoiceCount, 9);
  assert.equal(STAGE_METADATA[4].mode1ChoiceCount, 10);

  const uniqueChars = new Set(ALL_KANJI.map((k) => k.char));
  assert.equal(uniqueChars.size, 1000);

  for (const k of ALL_KANJI) {
    assert.match(k.char, /^[\u4e00-\u9faf]$/, `Invalid kanji char: ${k.char}`);
    assert.ok(k.meaning.length > 0, `Empty meaning for ${k.char}`);
    assert.ok(k.strokes >= 1 && k.strokes <= 35, `Invalid strokes for ${k.char}`);
    assert.ok(k.kun.length > 0 || k.on.length > 0, `No reading for ${k.char}`);
    assert.equal(k.examples.length, 2);
    assert.ok(k.examples[0].word.includes(k.char), `Example 1 missing ${k.char}`);
    assert.ok(k.examples[1].word.includes(k.char), `Example 2 missing ${k.char}`);
  }
});

test('kanaToRomaji converts hiragana, katakana, digraphs, sokuon, and long vowels accurately', () => {
  assert.equal(kanaToRomaji('にほんご'), 'nihongo');
  assert.equal(kanaToRomaji('しゅじんこう'), 'shujinkou');
  assert.equal(kanaToRomaji('がっこう'), 'gakkou');
  assert.equal(kanaToRomaji('ノート'), 'nōto');
  assert.equal(kanaToRomaji('アニメ'), 'anime');
  assert.equal(katakanaToHiragana('カタカナ'), 'かたかな');
});

test('sentence engine generates valid blanks, unified readings with zero Kun/On labels, and simple specialized sentences', () => {
  for (const k of ALL_KANJI) {
    const [h1, h2] = buildMode1Hints(k);
    assert.ok(h1.length > 10);
    assert.ok(h2.length > 10);
    assert.ok(!/\bKun:|On:|Kun'yomi|On'yomi/i.test(h1), `Hint 1 leaked Kun/On for ${k.char}: ${h1}`);
    assert.ok(!/\bKun:|On:|Kun'yomi|On'yomi/i.test(h2), `Hint 2 leaked Kun/On for ${k.char}: ${h2}`);

    const unified = getUnifiedReadings(k, 4);
    assert.ok(unified.length >= 1, `Missing unified readings for ${k.char}`);

    const s0 = buildContextSentence(k, 0);
    const s1 = buildContextSentence(k, 1);
    const simple = buildSimpleSpecializedSentence(k);
    assert.ok(s0.tokens.some((t) => t.isBlank), `Sentence 0 missing blank for ${k.char}`);
    assert.ok(s1.tokens.some((t) => t.isBlank), `Sentence 1 missing blank for ${k.char}`);
    assert.ok(simple.tokens.some((t) => t.isBlank), `Specialized sentence missing blank for ${k.char}`);
    assert.ok(simple.fullJapanese.includes(k.char));
    assert.ok(s0.fullJapanese.includes(k.char));
    assert.ok(s0.fullHiragana.length > 4);
    assert.ok(s0.fullRomaji.length > 4);
    assert.ok(s0.english.length > 5);
  }
});

test('Mode 1 creative scoring distinguishes flawless, I-dont-know+hint, wrong attempts, and skip', () => {
  const flawless = evaluateMode1Score({
    wrongAttempts: 0,
    hintsUsed: 0,
    usedIDontKnow: false,
    skipped: false,
  });
  assert.equal(flawless.score, 100);
  assert.equal(flawless.tier, 'perfect');

  const idontKnowOneHint = evaluateMode1Score({
    wrongAttempts: 0,
    hintsUsed: 1,
    usedIDontKnow: true,
    skipped: false,
  });
  assert.ok(idontKnowOneHint.score >= 75 && idontKnowOneHint.score < 100);

  const oneWrongOneHint = evaluateMode1Score({
    wrongAttempts: 1,
    hintsUsed: 1,
    usedIDontKnow: false,
    skipped: false,
  });
  assert.ok(oneWrongOneHint.score < idontKnowOneHint.score && oneWrongOneHint.score > 50);

  const manyWrong = evaluateMode1Score({
    wrongAttempts: 4,
    hintsUsed: 2,
    usedIDontKnow: true,
    skipped: false,
  });
  assert.equal(manyWrong.score, 15);

  const skipped = evaluateMode1Score({
    wrongAttempts: 2,
    hintsUsed: 2,
    usedIDontKnow: true,
    skipped: true,
  });
  assert.equal(skipped.score, 0);
});

test('Mode 2 and Mode 3 prerequisites and scoring enforce progression accurately', () => {
  let save = createEmptySaveData();
  const sample = KANJI_BY_STAGE[1][0]; // 一

  assert.equal(isKanjiAcquainted(save.progress[sample.char]), false);

  // 1st correct -> still not acquainted
  save = applyMode1Outcome(save, {
    char: sample.char,
    score: 100,
    wrongAttempts: 0,
    hintsUsed: 0,
    skipped: false,
    nowMs: 1000,
  });
  assert.equal(isKanjiAcquainted(save.progress[sample.char]), false);

  // 2nd correct -> now acquainted (Mode 2 & 2.5 unlocked!)
  save = applyMode1Outcome(save, {
    char: sample.char,
    score: 100,
    wrongAttempts: 0,
    hintsUsed: 0,
    skipped: false,
    nowMs: 2000,
  });
  assert.equal(isKanjiAcquainted(save.progress[sample.char]), true);
  assert.equal(isKanjiMode3Eligible(save.progress[sample.char]), false);

  // 3rd Mode 1 correct + 2 distinct Mode 2 sentences at high score -> Mode 3 unlocked!
  save = applyMode1Outcome(save, {
    char: sample.char,
    score: 100,
    wrongAttempts: 0,
    hintsUsed: 0,
    skipped: false,
    nowMs: 3000,
  });
  const s0 = buildContextSentence(sample, 0);
  const s1 = buildContextSentence(sample, 1);
  save = applyMode2Outcome(save, {
    char: sample.char,
    sentenceId: s0.id,
    score: 100,
    skipped: false,
    nowMs: 4000,
  });
  assert.equal(isKanjiMode3Eligible(save.progress[sample.char]), false);

  save = applyMode2Outcome(save, {
    char: sample.char,
    sentenceId: s1.id,
    score: 92,
    skipped: false,
    nowMs: 5000,
  });
  assert.equal(isKanjiMode3Eligible(save.progress[sample.char]), true);

  // Mode 3 Mastery evaluation
  const m3Pass = evaluateMode3Score({
    readingFirstTryCount: 2,
    totalReadingPrompts: 2,
    readingMistakes: 0,
    strokeDelta: 0,
    usedGhostGuide: false,
    synthesisCorrect: true,
  });
  assert.equal(m3Pass.score, 100);
  assert.equal(m3Pass.masteryEarned, true);

  save = applyMode3Outcome(save, {
    char: sample.char,
    score: m3Pass.score,
    masteryEarned: m3Pass.masteryEarned,
    nowMs: 6000,
  });
  assert.equal(save.progress[sample.char].mastered, true);

  // Mode 2 scoring sanity
  assert.equal(
    evaluateMode2Score({ wrongAttempts: 0, usedHint: false, usedRomaji: false, skipped: false }).score,
    100
  );
  assert.equal(
    evaluateMode2Score({ wrongAttempts: 0, usedHint: true, usedRomaji: false, skipped: false }).score,
    80
  );
});

test('adaptive scheduler prioritizes weak kanji and scales Mode 1 choices cleanly (6 / 8 / 9 / 10)', () => {
  const stage1 = KANJI_BY_STAGE[1];
  const now = 1_700_000_000_000;
  let save = createEmptySaveData();

  const weakKanji = stage1[0];
  const strongKanji = stage1[1];

  save = applyMode1Outcome(save, {
    char: weakKanji.char,
    score: 20,
    wrongAttempts: 3,
    hintsUsed: 2,
    skipped: false,
    nowMs: now - 3600_000 * 12,
  });

  for (let i = 0; i < 4; i++) {
    save = applyMode1Outcome(save, {
      char: strongKanji.char,
      score: 100,
      wrongAttempts: 0,
      hintsUsed: 0,
      skipped: false,
      nowMs: now - 60_000,
    });
  }
  save = applyMode3Outcome(save, {
    char: strongKanji.char,
    score: 98,
    masteryEarned: true,
    nowMs: now - 60_000,
  });

  const weakPriority = computeAdaptivePriority(save.progress[weakKanji.char], now);
  const strongPriority = computeAdaptivePriority(save.progress[strongKanji.char], now);
  assert.ok(weakPriority > strongPriority + 40, `Expected ${weakPriority} >> ${strongPriority}`);

  const queue = selectMode1RoundQueue(stage1, save.progress, 10, now, () => 0.42);
  assert.equal(queue.length, 10);
  assert.ok(queue.some((k) => k.char === weakKanji.char), 'Weak kanji should be scheduled in round');

  // Verify difficulty-scaled choice counts across all 4 stages
  for (const stageNum of [1, 2, 3, 4] as const) {
    const pool = KANJI_BY_STAGE[stageNum];
    const target = pool[5];
    const expectedCount = STAGE_METADATA[stageNum].mode1ChoiceCount;
    const choices = buildMode1Choices(target, pool, ALL_KANJI, expectedCount, () => 0.3);
    assert.equal(choices.length, expectedCount);
    assert.ok(choices.includes(target.meaning));
    assert.equal(new Set(choices.map((c) => c.toLowerCase())).size, expectedCount);
  }

  const m2Queue = selectMode2Queue(stage1, save.progress, 5, () => 0.5);
  assert.ok(m2Queue.length >= 1);
  const m2Opts = buildMode2KanjiOptions(strongKanji, stage1, 6, save.progress, () => 0.5);
  assert.equal(m2Opts.length, 6);
  const m25Opts = buildMode25SentenceOptions(
    strongKanji,
    buildContextSentence(strongKanji, 0),
    stage1,
    5,
    () => 0.5
  );
  assert.equal(m25Opts.length, 5);

  const m3Trial = buildMode3Trial(strongKanji, stage1, () => 0.5);
  assert.equal(m3Trial.readingPrompts.length, 2);
  assert.equal(m3Trial.synthesisChoices.length, 4);
  assert.equal(selectMode3Queue(stage1, save.progress, 5, () => 0.5).length, 0);
});

test('Specialized Lesson tracks repeated failures, unlocks at 5+, builds unrelated 10-kanji grid, and rewards speed', () => {
  assert.equal(SPECIALIZED_UNLOCK_THRESHOLD, 5);
  let save = createEmptySaveData();
  const targets = KANJI_BY_STAGE[1].slice(10, 16); // 6 kanji

  // Fail each kanji twice in a row -> flagged as struggling
  for (const k of targets) {
    save = applyMode1Outcome(save, {
      char: k.char,
      score: 25,
      wrongAttempts: 3,
      hintsUsed: 1,
      skipped: false,
      nowMs: 1000,
    });
    save = applyMode1Outcome(save, {
      char: k.char,
      score: 0,
      wrongAttempts: 2,
      hintsUsed: 1,
      skipped: true,
      nowMs: 2000,
    });
    assert.equal(isKanjiStruggling(save.progress[k.char]), true);
    assert.ok(computeStruggleIndex(save.progress[k.char]) >= 50);
  }

  const struggling = getStrugglingKanji(ALL_KANJI, save.progress);
  assert.equal(struggling.length, 6);

  // Learning-curve queue opener should have minimal strokes among the selected batch
  const lessonQueue = selectSpecializedLessonQueue(ALL_KANJI, save.progress, 8);
  assert.equal(lessonQueue.length, 6);
  const minStrokes = Math.min(...targets.map((k) => k.strokes));
  assert.equal(lessonQueue[0].strokes, minStrokes);

  // 10-kanji grid: 1 target + 9 completely unrelated kanji (different category)
  const sampleTarget = lessonQueue[0];
  const grid = buildSpecializedKanjiGrid(sampleTarget, ALL_KANJI, () => 0.37);
  assert.equal(grid.length, 10);
  assert.equal(new Set(grid.map((k) => k.char)).size, 10);
  assert.ok(grid.some((k) => k.char === sampleTarget.char));
  const distractors = grid.filter((k) => k.char !== sampleTarget.char);
  assert.equal(distractors.length, 9);
  for (const d of distractors) {
    assert.notEqual(d.category, sampleTarget.category, `Distractor ${d.char} shared category ${d.category}`);
  }

  // Speed scoring: faster remaining time => higher reward
  const fastEval = evaluateSpecializedScore({
    remainingSeconds: 10.5,
    totalSeconds: 12,
    wrongTaps: 0,
    timedOut: false,
  });
  const slowEval = evaluateSpecializedScore({
    remainingSeconds: 2.0,
    totalSeconds: 12,
    wrongTaps: 0,
    timedOut: false,
  });
  const timeoutEval = evaluateSpecializedScore({
    remainingSeconds: 0,
    totalSeconds: 12,
    wrongTaps: 1,
    timedOut: true,
  });
  assert.ok(fastEval.score > slowEval.score);
  assert.equal(fastEval.isFastSolve, true);
  assert.equal(slowEval.isFastSolve, false);
  assert.equal(timeoutEval.score, 45);

  // Completing Specialized Lesson clears consecutiveFailures while preserving historicalStrugglePeak
  save = applySpecializedOutcome(save, {
    char: sampleTarget.char,
    score: fastEval.score,
    wrongTaps: 0,
    isFastSolve: fastEval.isFastSolve,
    timedOut: false,
    nowMs: 3000,
  });
  const after = save.progress[sampleTarget.char];
  assert.equal(after.consecutiveFailures, 0);
  assert.ok(after.historicalStrugglePeak >= 2);
  assert.equal(after.specializedCompletions, 1);
  assert.equal(after.fastSolveCount, 1);
  assert.equal(isKanjiStruggling(after), false);
});

test('Living Kanji Evolution Auras evaluate all 8 archetypes, 5 tiers, overlapping fusions, and v1 migration', () => {
  // 1. Unseen kanji has no auras
  assert.equal(evaluateKanjiAuras(undefined).isEvolved, false);

  // 2. Starlight Sparkle Tier V Apex (effortless mastery)
  const sparkleApex = evaluateKanjiAuras({
    ...createEmptyKanjiProgress('日'),
    seenCount: 7,
    correctCount: 7,
    totalScore: 690,
    recentScores: [100, 100, 100, 95, 100],
    streak: 6,
  });
  const sp = sparkleApex.auras.find((a) => a.type === 'sparkle');
  assert.ok(sp && sp.tier === 5 && sp.tierName === 'Apex');

  // 3. Crystalline Growth (steady mixed cultivation)
  const crystal = evaluateKanjiAuras({
    ...createEmptyKanjiProgress('水'),
    seenCount: 5,
    correctCount: 4,
    wrongCount: 2,
    totalScore: 375,
    recentScores: [60, 75, 82, 85],
    streak: 2,
  });
  assert.ok(crystal.auras.some((a) => a.type === 'crystal'));

  // 4. Solar Phoenix Fusion (Ascendant Flame + Starlight Sparkle)
  const phoenix = evaluateKanjiAuras({
    ...createEmptyKanjiProgress('買'),
    seenCount: 6,
    correctCount: 5,
    wrongCount: 2,
    totalScore: 540,
    recentScores: [95, 100, 100, 100],
    streak: 4,
    historicalStrugglePeak: 3,
  });
  assert.ok(phoenix.auras.some((a) => a.type === 'flame'));
  assert.ok(phoenix.auras.some((a) => a.type === 'sparkle'));
  assert.equal(phoenix.fusion?.id, 'solar_phoenix');

  // 5. Kintsugi Sovereign Fusion (Tempered Gold + Kiwami Crown)
  const kintsugi = evaluateKanjiAuras({
    ...createEmptyKanjiProgress('道'),
    seenCount: 1,
    correctCount: 1,
    totalScore: 90,
    specializedCompletions: 2,
    mastered: true,
    mode3Attempts: 1,
    mode3BestScore: 99,
  });
  assert.ok(kintsugi.auras.some((a) => a.type === 'tempered'));
  assert.ok(kintsugi.auras.some((a) => a.type === 'kiwami'));
  assert.equal(kintsugi.fusion?.id, 'kintsugi_sovereign');

  // 6. Prism Tempest Fusion (Crystal + Arc Reflex)
  const prism = evaluateKanjiAuras({
    ...createEmptyKanjiProgress('電'),
    seenCount: 4,
    correctCount: 3,
    wrongCount: 1,
    totalScore: 300,
    recentScores: [70, 80, 90],
    streak: 1,
    fastSolveCount: 3,
  });
  assert.ok(prism.auras.some((a) => a.type === 'crystal'));
  assert.ok(prism.auras.some((a) => a.type === 'reflex'));
  assert.equal(prism.fusion?.id, 'prism_tempest');

  // 7. Moonlit Sakura Fusion (Ink Blossom + Obsidian Eclipse)
  const sakura = evaluateKanjiAuras({
    ...createEmptyKanjiProgress('花'),
    seenCount: 1,
    correctCount: 1,
    totalScore: 100,
    mode2Attempts: 2,
    mode2Correct: 2,
    mode2TotalScore: 196,
    solvedSentenceIds: ['s1', 's2'],
    noAidCleanCount: 4,
  });
  assert.ok(sakura.auras.some((a) => a.type === 'blossom'));
  assert.ok(sakura.auras.some((a) => a.type === 'eclipse'));
  assert.equal(sakura.fusion?.id, 'moonlit_sakura');

  // 8. Celestial Convergence (3+ overlapping auras)
  const celestial = evaluateKanjiAuras({
    ...createEmptyKanjiProgress('極'),
    seenCount: 8,
    correctCount: 7,
    wrongCount: 2,
    totalScore: 760,
    recentScores: [100, 100, 100, 100],
    streak: 6,
    historicalStrugglePeak: 3,
    specializedCompletions: 2,
    fastSolveCount: 6,
    noAidCleanCount: 8,
    mode2Attempts: 3,
    mode2Correct: 3,
    mode2TotalScore: 295,
    solvedSentenceIds: ['k0', 'k1'],
    mastered: true,
    mode3Attempts: 1,
    mode3BestScore: 100,
  });
  assert.ok(celestial.auras.length >= 6);
  assert.equal(celestial.fusion?.id, 'celestial_convergence');
  assert.equal(celestial.highestTier, 5);

  // 9. Backward-compatible v1 -> v2 normalization
  const migrated = normalizePlayerSave({
    version: 1,
    progress: {
      買: {
        char: '買',
        seenCount: 4,
        correctCount: 2,
        wrongCount: 4,
        skipCount: 0,
        hintUsedCount: 1,
        totalScore: 240,
        bestScore: 90,
        recentScores: [60, 80],
        streak: 1,
        lastSeenAt: 100,
        mode2Attempts: 0,
        mode2Correct: 0,
        mode2TotalScore: 0,
        mode2BestScore: 0,
        solvedSentenceIds: [],
        mode3Attempts: 0,
        mode3BestScore: 0,
        mastered: false,
        masteredAt: null,
      } as never,
    },
  });
  assert.equal(migrated.version, 2);
  assert.equal(migrated.progress['買'].consecutiveFailures, 0);
  assert.equal(migrated.progress['買'].historicalStrugglePeak, 2);
});
