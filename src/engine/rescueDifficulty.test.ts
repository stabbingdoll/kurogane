import assert from 'node:assert/strict';
import test from 'node:test';
import type { RescueSentenceRecipe } from '../types/rescueWorkshop';
import { normalizeSavedRescueSentence, saveRescueSentenceVariant } from './rescueCollectionEngine';
import { getRescueRecipeGuidance, requestCalibratedRescueContent } from './rescueDifficulty';
import {
  generateTransferSentence,
  generateWorkshopSentences,
  refineWorkshopSentence,
  validateGeneratedWorkshopSentence,
} from './rescueWorkshopEngine';
import { createEmptySaveData } from './storage';

const sale: RescueSentenceRecipe = {
  targetKanji: '販',
  vocabSurface: '販売',
  vocabReading: 'はんばい',
  intendedMeaning: 'sell a product',
  meaningKey: 'sell_a_product',
  isKanaOnly: false,
  length: 'long',
  difficulty: 1,
  register: 'formal',
  optionalContext: 'an official product announcement',
};

const wrongLevel = {
  sentenceJp: 'その新商品は来月から販売される。',
  fullHiragana: 'そのしんしょうひんはらいげつからはんばいされる。',
  english: 'That new product goes on sale next month.',
  contextNote: 'Product announcement.',
  vocabReading: 'はんばい',
};

const levelOne = {
  sentenceJp: 'ここで販売します。',
  fullHiragana: 'ここではんばいします。',
  english: 'We sell it here.',
  contextNote: 'A store notice.',
  vocabReading: 'はんばい',
};

const anotherLevelOne = {
  ...levelOne,
  sentenceJp: 'これを販売します。',
  fullHiragana: 'これをはんばいします。',
  english: 'We will sell this.',
};

const response = (body: object): Response => Response.json(body);

test('Rescue Lv.1 rejects the exact reported example, supports kana and keeps the fixed context and settings', () => {
  assert.equal(validateGeneratedWorkshopSentence(wrongLevel, sale), null);
  assert.ok(validateGeneratedWorkshopSentence(levelOne, sale));
  assert.ok(validateGeneratedWorkshopSentence(anotherLevelOne, sale));
  assert.ok(validateGeneratedWorkshopSentence({ ...levelOne, sentenceJp: 'あしたから販売します。',
    fullHiragana: 'あしたからはんばいします。' }, sale));
  assert.ok(validateGeneratedWorkshopSentence({
    ...levelOne,
    sentenceJp: 'このウェブサイトで販売します。',
    fullHiragana: 'このうぇぶさいとではんばいします。',
  }, sale));
  assert.equal(validateGeneratedWorkshopSentence({
    ...wrongLevel,
    sentenceJp: 'そのしょうひんはらいげつから販売される。',
  }, sale), null, 'Kana spelling does not exempt the passive predicate');
  assert.equal(validateGeneratedWorkshopSentence({
    ...wrongLevel,
    sentenceJp: 'きのう販売したので、もうありません。',
    fullHiragana: 'きのうはんばいしたので、もうありません。',
  }, sale), null, 'Kana spelling does not exempt linked clauses');
  assert.equal(validateGeneratedWorkshopSentence({
    ...levelOne,
    sentenceJp: 'ここで販売します、みてください。',
    fullHiragana: 'ここではんばいします、みてください。',
  }, sale), null, 'A comma cannot hide a second predicate');

  const guide = getRescueRecipeGuidance(sale).join('\n');
  assert.match(guide, /level governs length, register and context/);
  assert.match(guide, /Length preference: long.*one short clause/);
  assert.match(guide, /Register: formal/);
  assert.match(guide, /an official product announcement/);
});

test('Rescue level validation exempts the lexical target span and measures its inflection and surroundings', () => {
  const eat: RescueSentenceRecipe = {
    ...sale, targetKanji: '食', vocabSurface: '食べる', vocabReading: 'たべる',
    intendedMeaning: 'eat food', meaningKey: 'eat',
  };
  const meal = {
    ...levelOne, sentenceJp: 'パンを食べます。', fullHiragana: 'ぱんをたべます。', vocabReading: 'たべる',
  };
  assert.ok(validateGeneratedWorkshopSentence(meal, eat));
  assert.equal(validateGeneratedWorkshopSentence({
    ...meal, sentenceJp: 'パンは食べられます。', fullHiragana: 'ぱんはたべられます。',
  }, eat), null, 'An inflected target does not hide the potential/passive ending');
  assert.equal(validateGeneratedWorkshopSentence({
    ...meal, sentenceJp: '食べるから、ここにいる。', fullHiragana: 'たべるから、ここにいる。',
  }, eat), null, 'An exact verb target does not hide the cause clause');
  assert.equal(validateGeneratedWorkshopSentence({
    ...levelOne, sentenceJp: '販売の販売です。', fullHiragana: 'はんばいのはんばいです。',
  }, sale), null, 'Only the playable target occurrence receives the exemption');
  assert.equal(validateGeneratedWorkshopSentence({ ...levelOne, vocabReading: 'はんぱい' }, sale), null);
  assert.equal(validateGeneratedWorkshopSentence({
    ...levelOne,
    sentenceJp: 'ここが販売店です。',
    fullHiragana: 'ここがはんばいてんです。',
  }, { ...sale, difficulty: 2 }), null, 'A different compound does not satisfy target identity');
});

test('Rescue Lv.2 to Lv.5 distinguish everyday support, conversation, clause structure and native nuance', () => {
  const samples = {
    2: { sentenceJp: '店の前で販売します。', fullHiragana: 'みせのまえではんばいします。' },
    3: { sentenceJp: 'あそこで販売してるから、行ってみる？', fullHiragana: 'あそこではんばいしてるから、いってみる？' },
    4: { sentenceJp: '雨がひどくなったので、明日は店の中で販売することにした。', fullHiragana: 'あめがひどくなったので、あしたはみせのなかではんばいすることにした。' },
    5: { sentenceJp: '採算が取れないにもかかわらず、地域の需要を踏まえ、当面は販売を続けざるを得ない。', fullHiragana: 'さいさんがとれないにもかかわらず、ちいきのじゅようをふまえ、とうめんははんばいをつづけざるをえない。' },
  };
  for (const difficulty of [2, 3, 4, 5] as const) {
    assert.ok(validateGeneratedWorkshopSentence({ ...levelOne, ...samples[difficulty] }, { ...sale, difficulty }), `valid Lv.${difficulty}`);
  }
  assert.equal(validateGeneratedWorkshopSentence({
    ...levelOne, sentenceJp: '稟議のあとで販売します。', fullHiragana: 'りんぎのあとではんばいします。',
  }, { ...sale, difficulty: 2 }), null);
  assert.equal(validateGeneratedWorkshopSentence({ ...levelOne, ...samples[5] }, { ...sale, difficulty: 3 }), null);
  assert.equal(validateGeneratedWorkshopSentence({ ...levelOne, ...samples[2] }, { ...sale, difficulty: 4 }), null);
  assert.equal(validateGeneratedWorkshopSentence({ ...levelOne, ...samples[4] }, { ...sale, difficulty: 5 }), null);
});

test('Rescue mocked single and batch generation discard out-of-level responses per target', async () => {
  let calls = 0;
  const sellOut = {
    targetKanji: '売', vocabSurface: '完売', vocabReading: 'かんばい',
    intendedMeaning: 'sell out', meaningKey: 'sell_out', isKanaOnly: false,
  };
  const fetchSingle: typeof fetch = async (url, init) => {
    calls++;
    assert.equal(url, '/api/rescue/workshop-generate');
    assert.deepEqual(JSON.parse(String(init?.body)).recipe, sale);
    return response({ ok: true, sentences: [wrongLevel] });
  };
  const rejected = await generateWorkshopSentences({ recipe: sale, fetchImpl: fetchSingle });
  assert.equal(rejected.ok, false);
  assert.equal(rejected.reason, 'difficulty_mismatch');
  assert.match(rejected.error!, /Lv\.1/);
  assert.equal(calls, 1);
  const accepted = await generateWorkshopSentences({
    recipe: sale, fetchImpl: async () => response({ ok: true, sentences: [levelOne] }),
  });
  assert.equal(accepted.sentences[0].sentenceJp, levelOne.sentenceJp);
  const batch = await generateWorkshopSentences({
    recipe: sale,
    targets: [sale, sellOut],
    count: 2,
    fetchImpl: async () => response({
      ok: true,
      sentences: [
        { ...wrongLevel, targetIndex: 0, vocabSurface: sale.vocabSurface },
        { ...levelOne, targetIndex: 1, vocabSurface: sale.vocabSurface },
        { ...levelOne, targetIndex: 1, vocabSurface: sellOut.vocabSurface, vocabReading: sellOut.vocabReading,
          sentenceJp: 'すぐ完売しました。', fullHiragana: 'すぐかんばいしました。', english: 'It sold out immediately.' },
      ],
    }),
  });
  assert.deepEqual(batch.sentences.map((item) => item.matchedTarget?.vocabSurface), ['完売']);
  assert.match(batch.warning!, /Lv\.1/);
});

test('Rescue mocked refinements preserve fixed recipe and reject different levels or unchanged copy', async () => {
  const currentSentence = { ...levelOne, difficulty: sale.difficulty };
  for (const direction of ['simpler', 'harder'] as const) {
    const refine = (sentence: object) => refineWorkshopSentence({
      direction,
      currentSentence,
      recipe: sale,
      fetchImpl: async (url, init) => {
        assert.equal(url, '/api/rescue/workshop-refine');
        assert.deepEqual(JSON.parse(String(init?.body)).recipe, sale);
        return response({ ok: true, sentence, lockedRecipe: { ...sale, difficulty: 4 } });
      },
    });
    assert.equal((await refine(wrongLevel)).reason, 'difficulty_mismatch');
    assert.equal((await refine(levelOne)).ok, false);
    const refined = await refine(anotherLevelOne);
    assert.equal(refined.ok, true);
    assert.deepEqual(refined.lockedRecipe, sale);
    assert.equal(refined.sentences[0].refinementApplied, direction);
  }
});

test('Rescue mocked transfer validates the new vocabulary within the locked level and keeps the rest of the recipe', async () => {
  const transfer = (sentence: object) => generateTransferSentence({
    targetKanji: sale.targetKanji!,
    excludeVocabSurfaces: ['販売店'],
    difficulty: sale.difficulty,
    length: sale.length,
    register: sale.register,
    optionalContext: sale.optionalContext,
    fetchImpl: async (url, init) => {
      assert.equal(url, '/api/rescue/transfer-generate');
      const { difficulty, length, register, optionalContext } = JSON.parse(String(init?.body));
      assert.deepEqual({ difficulty, length, register, optionalContext }, {
        difficulty: sale.difficulty, length: sale.length, register: sale.register, optionalContext: sale.optionalContext,
      });
      return response({ ok: true, sentence });
    },
  });
  const newWord = { vocabSurface: sale.vocabSurface, intendedMeaning: sale.intendedMeaning };
  assert.equal((await transfer({ ...wrongLevel, ...newWord })).reason, 'difficulty_mismatch');
  const accepted = await transfer({ ...levelOne, ...newWord });
  assert.equal(accepted.sentences[0].transferVocabSurface, sale.vocabSurface);
  assert.equal((await transfer({ ...levelOne, vocabSurface: '販売店', intendedMeaning: 'retailer',
    sentenceJp: 'あれが販売店です。', fullHiragana: 'あれがはんばいてんです。', vocabReading: 'はんばいてん' })).ok, false);
});

test('Rescue model calibration retries once with feedback, then retains a transparent rejection', async () => {
  const review = (text: string) => {
    let feedback = '';
    const value = validateGeneratedWorkshopSentence(JSON.parse(text), sale, {
      onDifficultyFailure: (error) => { feedback = error; },
    });
    return { value, complete: Boolean(value), feedback };
  };
  const signal = new AbortController().signal;
  const calls: Array<string | undefined> = [];
  const success = await requestCalibratedRescueContent(async (feedback) => {
    calls.push(feedback);
    return JSON.stringify(feedback ? levelOne : wrongLevel);
  }, review, signal);
  assert.equal(success.value?.sentenceJp, levelOne.sentenceJp);
  assert.deepEqual(calls, [undefined, 'Lv.1 requires hiragana or ordinary katakana outside the target word.']);
  calls.length = 0;
  const failure = await requestCalibratedRescueContent(async (feedback) => {
    calls.push(feedback);
    return JSON.stringify(wrongLevel);
  }, review, signal);
  assert.equal(calls.length, 2);
  assert.equal(failure.complete, false);
  assert.equal(failure.value, null);
  assert.match(failure.feedback, /Lv\.1/);
});

test('Rescue collection rechecks fresh variants while preserving old labels and recall evidence', () => {
  const base = createEmptySaveData();
  assert.throws(() => saveRescueSentenceVariant(base, { recipe: sale, ...wrongLevel }), /Lv\.1/);
  const { saved, save } = saveRescueSentenceVariant(base, { recipe: sale, ...levelOne, id: 'fresh' }, 100);
  assert.equal(save.progress, base.progress);
  assert.equal(save.totalXp, base.totalXp);
  assert.equal(saved.recallStats.clozePasses, 0);
  const archived = { ...saved, ...wrongLevel, recallStats: { ...saved.recallStats, clozePasses: 2 } };
  const restored = normalizeSavedRescueSentence(archived);
  assert.equal(restored?.difficulty, 1);
  assert.equal(restored?.sentenceJp, wrongLevel.sentenceJp);
  assert.equal(restored?.recallStats.clozePasses, 2);
});
