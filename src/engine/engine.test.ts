import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_KANJI, KANJI_BY_STAGE } from '../data/kanjiCatalog';
import { buildContextSentence, buildMode1Hints } from '../data/sentenceEngine';
import { kanaToRomaji, katakanaToHiragana } from '../utils/japanese';
import {
  evaluateMode1Score,
  evaluateMode2Score,
  evaluateMode3Score,
  isKanjiAcquainted,
  isKanjiMode3Eligible,
} from './scoring';
import {
  buildMode1Choices,
  buildMode25SentenceOptions,
  buildMode2KanjiOptions,
  buildMode3Trial,
  computeAdaptivePriority,
  selectMode1RoundQueue,
  selectMode2Queue,
  selectMode3Queue,
} from './scheduler';
import {
  applyMode1Outcome,
  applyMode2Outcome,
  applyMode3Outcome,
  createEmptySaveData,
} from './storage';

test('catalog contains exactly 1,000 unique valid kanji across 4 stages', () => {
  assert.equal(ALL_KANJI.length, 1000);
  assert.equal(KANJI_BY_STAGE[1].length, 200);
  assert.equal(KANJI_BY_STAGE[2].length, 250);
  assert.equal(KANJI_BY_STAGE[3].length, 250);
  assert.equal(KANJI_BY_STAGE[4].length, 300);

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

test('sentence engine generates valid blank tokens, romaji, full hiragana, and non-spoiler hints for every kanji', () => {
  for (const k of ALL_KANJI) {
    const [h1, h2] = buildMode1Hints(k);
    assert.ok(h1.length > 10);
    assert.ok(h2.length > 10);

    const s0 = buildContextSentence(k, 0);
    const s1 = buildContextSentence(k, 1);
    assert.ok(s0.tokens.some((t) => t.isBlank), `Sentence 0 missing blank for ${k.char}`);
    assert.ok(s1.tokens.some((t) => t.isBlank), `Sentence 1 missing blank for ${k.char}`);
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

test('adaptive scheduler prioritizes failed/low-score kanji over mastered high-score kanji', () => {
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

  const choices = buildMode1Choices(weakKanji, stage1, ALL_KANJI, () => 0.3);
  assert.equal(choices.length, 5);
  assert.ok(choices.includes(weakKanji.meaning));
  assert.equal(new Set(choices).size, 5);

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
  assert.equal(selectMode3Queue(stage1, save.progress, 5, () => 0.5).length, 0); // strongKanji didn't pass mode2 yet
});
