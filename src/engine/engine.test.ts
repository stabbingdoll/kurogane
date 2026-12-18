import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_KANJI, getKanjiByChar, KANJI_BY_STAGE, STAGE_METADATA } from '../data/kanjiCatalog';
import {
  ALL_LEXICON_ENTRIES,
  getLexiconForKanji,
  LEXICON_DOMAIN_COUNTS,
  LEXICON_TOTAL_COUNT,
} from '../data/lexiconIndex';
import {
  buildContextSentence,
  buildMode1Hints,
  buildSimpleSpecializedSentence,
  getUnifiedReadings,
} from '../data/sentenceEngine';
import {
  applyHiraganaModifier,
  kanaToRomaji,
  katakanaToHiragana,
  romajiToHiragana,
} from '../utils/japanese';
import {
  detectAuraEvolution,
  evaluateKanjiAuras,
  getKanjiGlyphFxSpec,
} from './auras';
import { computeMode1MasteryXp, getMasteryRank, MASTERY_RANKS } from './masteryXp';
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
  buildMode1Question,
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
  applyForgeEntryOutcome,
  applyForgeTriggered,
  applyMode1Outcome,
  applyMode2Outcome,
  applyMode3Outcome,
  applySpecializedOutcome,
  createEmptyKanjiProgress,
  createEmptySaveData,
  normalizePlayerSave,
} from './storage';
import { evaluateForgeSubmission, predictGoldenForgeTrigger } from './typingForge';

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
  assert.equal(migrated.version, 3);
  assert.equal(migrated.progress['買'].consecutiveFailures, 0);
  assert.equal(migrated.progress['買'].historicalStrugglePeak, 2);
});

test('5,000+ Japanese Manuscript Lexicon covers Daily, Shinto, and Anime domains with clean kanji cross-indexing', () => {
  assert.ok(LEXICON_TOTAL_COUNT >= 5000, `Expected >= 5000 words, got ${LEXICON_TOTAL_COUNT}`);
  assert.equal(ALL_LEXICON_ENTRIES.length, LEXICON_TOTAL_COUNT);
  assert.ok(LEXICON_DOMAIN_COUNTS.daily >= 2500);
  assert.ok(LEXICON_DOMAIN_COUNTS.shinto >= 800);
  assert.ok(LEXICON_DOMAIN_COUNTS.anime >= 1000);

  for (const e of ALL_LEXICON_ENTRIES) {
    assert.ok(e.word.length > 0 && e.reading.length > 0 && e.meaning.length > 0);
  }

  const kamiWords = getLexiconForKanji('神');
  assert.ok(kamiWords.length >= 15, `Expected many 神 words, got ${kamiWords.length}`);
  assert.ok(kamiWords.some((w) => w.word === '神社' && w.reading === 'じんじゃ'));

  const isekaiWords = getLexiconForKanji('異');
  assert.ok(isekaiWords.some((w) => w.word === '異世界' && w.reading === 'いせかい'));

  // Every kanji in catalog now has multiple nuanced meanings in allMeanings[]
  const multiSenseCount = ALL_KANJI.filter((k) => k.allMeanings.length >= 2).length;
  assert.equal(multiSenseCount, 1000, 'All 1,000 kanji should expose >= 2 nuanced meanings');
});

test('Mode 1 question builder rotates unmastered nuances and generates valid Select-All bonus cards', () => {
  const stage1 = KANJI_BY_STAGE[1];
  const target = getKanjiByChar('生') ?? stage1[0];
  assert.ok(target.allMeanings.length >= 3);

  // Rotating single-sense prefers an unmastered nuance when primary is already mastered
  const prog = {
    ...createEmptyKanjiProgress(target.char),
    seenCount: 2,
    correctCount: 2,
    masteredMeanings: [target.allMeanings[0]],
  };
  const qSingle = buildMode1Question({
    target,
    stagePool: stage1,
    allPool: ALL_KANJI,
    choiceCount: 6,
    progress: prog,
    questionIndex: 0,
    forceVariant: 'single',
    rng: () => 0.1,
  });
  assert.equal(qSingle.variant, 'single');
  assert.equal(qSingle.targetMeanings.length, 1);
  assert.notEqual(qSingle.targetMeanings[0], target.allMeanings[0]);
  assert.equal(qSingle.choices.length, 6);
  assert.ok(qSingle.choices.includes(qSingle.targetMeanings[0]));

  // Select-All multi-meaning card has 2-3 valid targets and zero duplicate glosses
  const qMulti = buildMode1Question({
    target,
    stagePool: stage1,
    allPool: ALL_KANJI,
    choiceCount: 8,
    progress: prog,
    questionIndex: 2,
    forceVariant: 'select-all',
    rng: () => 0.2,
  });
  assert.equal(qMulti.variant, 'select-all');
  assert.ok(qMulti.targetMeanings.length >= 2 && qMulti.targetMeanings.length <= 3);
  assert.equal(qMulti.choices.length, 8);
  for (const m of qMulti.targetMeanings) {
    assert.ok(qMulti.choices.includes(m));
  }
});

test('Golden Active Recall Forge enforces 0-hint gate, anti-farming cooldown, multi-script scoring, fuzzy tolerance, and Hiragana modifiers', () => {
  assert.equal(romajiToHiragana('jinja'), 'じんじゃ');
  assert.equal(romajiToHiragana('gakkou'), 'がっこう');
  assert.equal(applyHiraganaModifier('か', 'dakuten'), 'が');
  assert.equal(applyHiraganaModifier('は', 'handakuten'), 'ぱ');
  assert.equal(applyHiraganaModifier('や', 'small'), 'ゃ');

  const kami = getKanjiByChar('神')!;
  const readyProgress = {
    ...createEmptyKanjiProgress('神'),
    seenCount: 3,
    correctCount: 3,
    totalScore: 290,
    streak: 3,
  };

  // Gate 1: Rejects if hints used or wrong guess
  const blockedByHint = predictGoldenForgeTrigger({
    kanji: kami,
    progress: readyProgress,
    wrongAttempts: 0,
    hintsUsed: 1,
    usedIDontKnow: false,
    skipped: false,
    roundCounter: 2,
    triggersInThisRound: 0,
    cardIndexInRound: 1,
    totalCardsInRound: 10,
  });
  assert.equal(blockedByHint.shouldTrigger, false);

  // Clean zero-hint first-guess triggers cleanly
  const allowed = predictGoldenForgeTrigger({
    kanji: kami,
    progress: readyProgress,
    wrongAttempts: 0,
    hintsUsed: 0,
    usedIDontKnow: false,
    skipped: false,
    roundCounter: 3,
    triggersInThisRound: 0,
    cardIndexInRound: 1,
    totalCardsInRound: 10,
  });
  assert.equal(allowed.shouldTrigger, true);

  // Anti-farming cooldown blocks immediately triggering again on same kanji in next round
  const cooledDown = predictGoldenForgeTrigger({
    kanji: kami,
    progress: { ...readyProgress, forgeTriggerCount: 1, lastForgeRound: 3, lastForgeAt: 10_000 },
    wrongAttempts: 0,
    hintsUsed: 0,
    usedIDontKnow: false,
    skipped: false,
    roundCounter: 4,
    triggersInThisRound: 0,
    cardIndexInRound: 2,
    totalCardsInRound: 10,
    nowMs: 20_000,
  });
  assert.equal(cooledDown.shouldTrigger, false);

  // Script tier payouts: Native Kanji > Native Kana > Exact Romaji > Fuzzy Close
  const wordKanji = evaluateForgeSubmission({
    rawInput: '神社',
    kanji: kami,
    progress: readyProgress,
    sessionReadings: [],
    sessionWordIds: [],
    dailyStreak: 1,
  });
  assert.equal(wordKanji.accepted, true);
  assert.equal(wordKanji.entry?.kind, 'word');
  assert.equal(wordKanji.entry?.scriptTier, 'kanji_native');
  assert.equal(wordKanji.entry?.isFirstDiscovery, true);

  const wordKana = evaluateForgeSubmission({
    rawInput: 'じんじゃ',
    kanji: kami,
    progress: readyProgress,
    sessionReadings: [],
    sessionWordIds: [],
    dailyStreak: 1,
  });
  assert.equal(wordKana.accepted, true);
  assert.equal(wordKana.entry?.scriptTier, 'kana_native');

  const wordRomaji = evaluateForgeSubmission({
    rawInput: 'jinja',
    kanji: kami,
    progress: readyProgress,
    sessionReadings: [],
    sessionWordIds: [],
    dailyStreak: 1,
  });
  assert.equal(wordRomaji.accepted, true);
  assert.equal(wordRomaji.entry?.scriptTier, 'romaji_exact');

  const wordFuzzy = evaluateForgeSubmission({
    rawInput: 'jinjo',
    kanji: kami,
    progress: readyProgress,
    sessionReadings: [],
    sessionWordIds: [],
    dailyStreak: 1,
  });
  assert.equal(wordFuzzy.accepted, true);
  assert.equal(wordFuzzy.entry?.scriptTier, 'fuzzy_close');
  assert.ok(wordFuzzy.entry?.fuzzyCorrection);

  assert.ok(wordKanji.entry!.xpAwarded > wordKana.entry!.xpAwarded);
  assert.ok(wordKana.entry!.xpAwarded > wordRomaji.entry!.xpAwarded);
  assert.ok(wordRomaji.entry!.xpAwarded > wordFuzzy.entry!.xpAwarded);

  // Repeat memory recall pays ~40% of First Discovery (anti-farming)
  const wordRepeat = evaluateForgeSubmission({
    rawInput: '神社',
    kanji: kami,
    progress: { ...readyProgress, typedWordIds: [wordKanji.entry!.canonicalId] },
    sessionReadings: [],
    sessionWordIds: [],
    dailyStreak: 1,
  });
  assert.equal(wordRepeat.accepted, true);
  assert.equal(wordRepeat.entry?.isFirstDiscovery, false);
  assert.ok(wordRepeat.entry!.xpAwarded < wordKanji.entry!.xpAwarded * 0.5);

  // Caps: max 2 readings & max 2 words per Forge event
  const r1 = evaluateForgeSubmission({
    rawInput: 'かみ',
    kanji: kami,
    progress: readyProgress,
    sessionReadings: [],
    sessionWordIds: [],
  });
  const r2 = evaluateForgeSubmission({
    rawInput: 'しん',
    kanji: kami,
    progress: readyProgress,
    sessionReadings: [r1.entry!.canonicalId],
    sessionWordIds: [],
  });
  const r3Blocked = evaluateForgeSubmission({
    rawInput: 'じん',
    kanji: kami,
    progress: readyProgress,
    sessionReadings: [r1.entry!.canonicalId, r2.entry!.canonicalId],
    sessionWordIds: [],
  });
  assert.equal(r1.accepted, true);
  assert.equal(r2.accepted, true);
  assert.equal(r3Blocked.accepted, false);
});

test('Grindy Mastery XP economy decays same-day repeats while rewarding novelty, Select-All, spaced recall, and ranks', () => {
  assert.equal(MASTERY_RANKS.length, 12);
  assert.equal(getMasteryRank(0).rankIndex, 0);
  assert.equal(getMasteryRank(60000).rankIndex, 11);

  const now = 1_750_000_000_000;
  const freshXp = computeMode1MasteryXp({
    score: 100,
    wrongAttempts: 0,
    hintsUsed: 0,
    skipped: false,
    variant: 'single',
    testedMeanings: ['god'],
    prevProgress: undefined,
    dailyStreak: 1,
    nowMs: now,
  });

  // Same-day repeat of already-mastered meaning suffers steep decay
  const repeatProgress = {
    ...createEmptyKanjiProgress('神'),
    seenCount: 3,
    correctCount: 3,
    masteredMeanings: ['god'],
    sameDayRepeatCount: 2,
    lastRepeatDate: new Date(now).toISOString().slice(0, 10),
    lastSeenAt: now - 300_000,
  };
  const decayedXp = computeMode1MasteryXp({
    score: 100,
    wrongAttempts: 0,
    hintsUsed: 0,
    skipped: false,
    variant: 'single',
    testedMeanings: ['god'],
    prevProgress: repeatProgress,
    dailyStreak: 1,
    nowMs: now,
  });
  assert.equal(decayedXp.repeatDecayApplied, true);
  assert.ok(decayedXp.totalXp < freshXp.totalXp / 3);

  // Select-All + 24h+ spaced recall + 5-day streak pays generously
  const spacedMultiXp = computeMode1MasteryXp({
    score: 100,
    wrongAttempts: 0,
    hintsUsed: 0,
    skipped: false,
    variant: 'select-all',
    testedMeanings: ['deity', 'spirit'],
    prevProgress: {
      ...createEmptyKanjiProgress('神'),
      seenCount: 2,
      correctCount: 2,
      masteredMeanings: ['god'],
      lastSeenAt: now - 30 * 3_600_000,
    },
    dailyStreak: 5,
    nowMs: now,
  });
  assert.ok(spacedMultiXp.selectAllXp >= 48);
  assert.ok(spacedMultiXp.spacedBonusXp >= 38);
  assert.ok(spacedMultiXp.streakBonusXp > 0);
  assert.ok(spacedMultiXp.totalXp > freshXp.totalXp * 2);
});

test('9th Aura Scribe Gilt, high-tier synergies (Grand Manuscript & Gilded Sovereign), and Living Kanji Glyph FX work deterministically', () => {
  let save = createEmptySaveData();
  save = applyForgeTriggered(save, '神', 1000);
  save = applyForgeEntryOutcome(save, {
    char: '神',
    kind: 'reading',
    canonicalId: 'かみ',
    xpAwarded: 74,
    isPerfectScript: true,
    nowMs: 1100,
  });
  const afterOne = evaluateKanjiAuras(save.progress['神']);
  assert.ok(afterOne.auras.some((a) => a.type === 'scribe' && a.tier === 1));

  // Add second reading + words -> evolves Scribe's Gilt higher
  save = applyForgeEntryOutcome(save, {
    char: '神',
    kind: 'word',
    canonicalId: '神社|じんじゃ',
    xpAwarded: 184,
    isPerfectScript: true,
    nowMs: 1200,
  });
  const afterTwo = evaluateKanjiAuras(save.progress['神']);
  const evo = detectAuraEvolution(afterOne, afterTwo);
  assert.ok(evo !== null, 'Expected live aura evolution event from Scribe I -> II');
  assert.ok(save.discoveredWordIds.includes('神社|じんじゃ'));

  // Grand Manuscript Fusion (Scribe II+ + Ink Blossom II+)
  const manuscript = evaluateKanjiAuras({
    ...createEmptyKanjiProgress('神'),
    seenCount: 2,
    correctCount: 2,
    totalScore: 200,
    mode2Attempts: 2,
    mode2Correct: 2,
    mode2TotalScore: 195,
    solvedSentenceIds: ['s0', 's1'],
    typedReadings: ['かみ', 'しん'],
    typedWordIds: ['神社|じんじゃ', '神様|かみさま'],
    forgePerfectEntries: 3,
    forgeTriggerCount: 2,
  });
  assert.equal(manuscript.fusion?.id, 'grand_manuscript');
  const manuscriptFx = getKanjiGlyphFxSpec(manuscript);
  assert.equal(manuscriptFx.isFusion, true);
  assert.ok(manuscriptFx.className.includes('glyph-fx-fusion-grand_manuscript'));

  // Gilded Sovereign Fusion (Apex Scribe + 3+ other Tier II+ auras)
  const gilded = evaluateKanjiAuras({
    ...createEmptyKanjiProgress('神'),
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
    typedReadings: ['かみ', 'しん'],
    typedWordIds: ['神社|じんじゃ', '神様|かみさま', '神道|しんとう'],
    forgePerfectEntries: 5,
    forgeTriggerCount: 3,
  });
  assert.equal(gilded.fusion?.id, 'gilded_sovereign');
  const gildedFx = getKanjiGlyphFxSpec(gilded);
  assert.equal(gildedFx.tier, 5);
  assert.ok(gildedFx.className.includes('glyph-fx-fusion-gilded_sovereign'));
});
