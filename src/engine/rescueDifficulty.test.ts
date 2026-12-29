import assert from 'node:assert/strict';
import test from 'node:test';
import type { RescueSentenceRecipe } from '../types/rescueWorkshop';
import { normalizeSavedRescueSentence, saveRescueSentenceVariant } from './rescueCollectionEngine';
import { getRescueRecipeGuidance } from './rescueDifficulty';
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
const complex = {
  sentenceJp: 'その新商品は来月から販売される。',
  fullHiragana: 'そのしんしょうひんはらいげつからはんばいされる。',
  english: 'That new product goes on sale next month.',
  contextNote: 'Product announcement.',
  vocabReading: 'はんばい',
};
const simple = {
  sentenceJp: 'ここで販売します。',
  fullHiragana: 'ここではんばいします。',
  english: 'We sell it here.',
  contextNote: 'A store notice.',
  vocabReading: 'はんばい',
};
const response = (body: object): Response => Response.json(body);

test('Rescue beginner prompt prefers simple kana-rich Japanese without an output filter', () => {
  const guide = getRescueRecipeGuidance(sale).join('\n');
  assert.match(guide, /Lv\.1.*elementary grammar.*kana/);
  assert.match(guide, /even if it is simpler or more complex/);
  assert.match(guide, /Length preference: long/);
  assert.match(guide, /Register preference: formal/);
  assert.match(guide, /an official product announcement/);
  assert.doesNotMatch(guide, /販売|その新商品|requires at least|at most \d/);
  assert.ok(validateGeneratedWorkshopSentence(simple, sale));
  assert.ok(validateGeneratedWorkshopSentence(complex, sale));
});

test('Rescue keeps the original exact word and reading checks, not complexity checks', () => {
  assert.equal(validateGeneratedWorkshopSentence({ ...simple, vocabReading: 'はんぱい' }, sale), null);
  assert.equal(validateGeneratedWorkshopSentence({
    ...simple, sentenceJp: 'ここが販売店です。', fullHiragana: 'ここがはんばいてんです。',
  }, sale), null);
  assert.equal(validateGeneratedWorkshopSentence({ ...simple, fullHiragana: 'ここで販売します。' }, sale), null);
  assert.ok(validateGeneratedWorkshopSentence({
    ...simple, sentenceJp: 'きのう販売したので、もうありません。',
    fullHiragana: 'きのうはんばいしたので、もうありません。',
  }, sale));
});

test('Rescue returns valid sentences at every requested level, even if simpler or richer than preferred', () => {
  for (const difficulty of [1, 2, 3, 4, 5] as const) {
    const recipe = { ...sale, difficulty };
    assert.ok(validateGeneratedWorkshopSentence(simple, recipe));
    assert.ok(validateGeneratedWorkshopSentence(complex, recipe));
    const guide = getRescueRecipeGuidance(recipe).join('\n');
    assert.match(guide, new RegExp('Lv\\.' + difficulty));
    assert.doesNotMatch(guide, /販売|その新商品/);
  }
});

test('Rescue mocked single and batch generation deliver natural sentences irrespective of complexity', async () => {
  let calls = 0;
  const sellOut = {
    targetKanji: '売', vocabSurface: '完売', vocabReading: 'かんばい',
    intendedMeaning: 'sell out', meaningKey: 'sell_out', isKanaOnly: false,
  };
  const result = await generateWorkshopSentences({
    recipe: sale,
    fetchImpl: async (url, init) => {
      calls++;
      assert.equal(url, '/api/rescue/workshop-generate');
      assert.deepEqual(JSON.parse(String(init?.body)).recipe, sale);
      return response({ ok: true, sentences: [complex] });
    },
  });
  assert.equal(result.ok, true);
  assert.equal(result.sentences[0].sentenceJp, complex.sentenceJp);
  assert.equal(calls, 1);
  const batch = await generateWorkshopSentences({
    recipe: sale, targets: [sale, sellOut], count: 2,
    fetchImpl: async () => response({
      ok: true,
      sentences: [
        { ...complex, targetIndex: 0, vocabSurface: sale.vocabSurface },
        { ...simple, targetIndex: 1, vocabSurface: sellOut.vocabSurface, vocabReading: sellOut.vocabReading,
          sentenceJp: 'すぐ完売しました。', fullHiragana: 'すぐかんばいしました。', english: 'It sold out immediately.' },
      ],
    }),
  });
  assert.deepEqual(batch.sentences.map((item) => item.matchedTarget?.vocabSurface), ['販売','完売']);
});

test('Rescue simpler and harder variants are returned without changing the locked recipe', async () => {
  for (const direction of ['simpler', 'harder'] as const) {
    const currentSentence = { ...simple, difficulty: sale.difficulty };
    const result = await refineWorkshopSentence({
      direction, currentSentence, recipe: sale,
      fetchImpl: async (url, init) => {
        assert.equal(url, '/api/rescue/workshop-refine');
        assert.deepEqual(JSON.parse(String(init?.body)).recipe, sale);
        return response({ ok: true, sentence: complex, lockedRecipe: { ...sale, difficulty: 4 } });
      },
    });
    assert.equal(result.ok, true);
    assert.deepEqual(result.lockedRecipe, sale);
    assert.equal(result.sentences[0].refinementApplied, direction);
  }
});

test('Rescue transfer returns a natural sentence while retaining target identity', async () => {
  const result = await generateTransferSentence({
    targetKanji: sale.targetKanji!, excludeVocabSurfaces: ['販売店'],
    difficulty: 5, length: sale.length, register: sale.register, optionalContext: sale.optionalContext,
    fetchImpl: async (url) => {
      assert.equal(url, '/api/rescue/transfer-generate');
      return response({ ok: true, sentence: { ...simple, vocabSurface: sale.vocabSurface, intendedMeaning: sale.intendedMeaning } });
    },
  });
  assert.equal(result.ok, true);
  assert.equal(result.sentences[0].transferVocabSurface, sale.vocabSurface);
});

test('Rescue prompt requests a second contextual reading pass without canned Japanese examples', () => {
  for (const difficulty of [1, 2, 3, 4, 5] as const) {
    const guide = getRescueRecipeGuidance({ ...sale, difficulty }).join('\n');
    assert.match(guide, /read it independently a second time/);
    assert.match(guide, /inflected verb and adjective endings/);
    assert.match(guide, /fullHiragana reflects the actual inflected sentence/);
    assert.match(guide, /standard written kana spelling/);
  }
});

test('Rescue collection saves sentences independently of complexity and preserves existing evidence', () => {
  const base = createEmptySaveData();
  const { saved, save } = saveRescueSentenceVariant(base, { recipe: sale, ...complex, id: 'fresh' }, 100);
  assert.equal(save.progress, base.progress);
  assert.equal(save.totalXp, base.totalXp);
  assert.equal(saved.sentenceJp, complex.sentenceJp);
  assert.equal(saved.recallStats.clozePasses, 0);
  const restored = normalizeSavedRescueSentence({ ...saved, recallStats: { ...saved.recallStats, clozePasses: 2 } });
  assert.equal(restored?.difficulty, 1);
  assert.equal(restored?.sentenceJp, complex.sentenceJp);
  assert.equal(restored?.recallStats.clozePasses, 2);
});
