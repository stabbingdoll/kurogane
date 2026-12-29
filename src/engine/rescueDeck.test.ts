import assert from 'node:assert/strict';
import test from 'node:test';
import { createEmptySaveData, applySpecializedOutcome } from './storage';
import { getAttachedLedgerDrafts } from './learningLedger';
import { rescueSpeechParts } from './rescueSpeech';
import { rescueKanaResult } from './rescueAttempt';
import { computeMode1SessionGrade } from './mode1SmartEngine';
import { findEligibleBlitzSentences, saveRescueSentenceVariant, evaluateReadingChallengeUnlock, evaluateFormat2TransferUnlock } from './rescueCollectionEngine';
import { addPicks, confirmRescueLaunch, movePick, planRescueDeck, type DeckPick } from './rescueDeck';
import { buildPracticeDrillDeck, buildWorkshopBlitzRound } from './specializedSmartEngine';
import { DEFAULT_RESCUE_PRACTICE_CONFIG, type RescueSentenceRecipe } from '../types/rescueWorkshop';

const recipe: RescueSentenceRecipe = {
  targetKanji: '待', vocabSurface: '待つ', vocabReading: 'まつ', isKanaOnly: false,
  intendedMeaning: 'wait for a person', meaningKey: 'person', difficulty: 1,
  register: 'casual', optionalContext: 'friend', length: 'short',
};

test('Exercise deck preserves order and exact recipe coverage at 1, 2, 5 and 24 selections without passive evidence', () => {
  let save = createEmptySaveData();
  const picks: DeckPick[] = [];
  for (const [i, [word, reading]] of '山やま 川かわ 海うみ 風かぜ 人ひと 雪ゆき 水みず 鳥とり 犬いぬ 月つき 猫ねこ 火ひ 夏なつ 秋あき 車くるま 本ほん 花はな 魚さかな 空そら 雨あめ 石いし 木き 春はる 冬ふゆ'
    .split(' ').map(s => [s[0],s.slice(1)]).entries()) {
    const r = { ...recipe, targetKanji: word, vocabSurface: word, vocabReading: reading,
      intendedMeaning: word, meaningKey: 'item' + i, optionalContext: 'scene' + i };
    save = saveRescueSentenceVariant(save, { recipe:r, sentenceJp: 'これは' + word + 'です。',
      fullHiragana: 'これは' + reading + 'です。', contextNote:'', english:'Test ' + i }).save;
    picks.push({ recipe:r });
  }
  const snapshot = JSON.stringify(save);
  for (const n of [1,2,5,24]) {
    const requested = movePick(picks.slice(0,n), n-1, 0);
    const plan = planRescueDeck(save, addPicks(requested, requested));
    assert.equal(plan.rows.length, n);
    const cards = confirmRescueLaunch(save, 'format1_cloze', plan.all.format1_cloze);
    assert.equal(cards.length, n);
    const practice = buildPracticeDrillDeck({ sentences: cards.map(c => c.sentence),
      config: DEFAULT_RESCUE_PRACTICE_CONFIG, preserveOrder: true });
    for (const [i, card] of cards.entries()) {
      const round = buildWorkshopBlitzRound({format:'format1_cloze', sentence:card.sentence, lockedRecipe:card.recipe, gridSize:10});
      assert.deepEqual({recipe:round.lockedRecipe}, requested[i]);
      assert.equal(round.targetKanji, card.recipe.targetKanji);
      assert.equal(practice[i].sentence.id, card.sentence.id);
      assert.equal(practice[i].targetKanji, round.targetKanji);
    }
    assert.equal(confirmRescueLaunch(save, 'reading_challenge', cards).length, 0);
    assert.equal(confirmRescueLaunch(save, 'format2_transfer', cards).length, 0);
  }
  assert.equal(JSON.stringify(save),snapshot);
});

test('Kanji selections ignore incidental compounds, overlaps, missing coverage, stale cards and different senses', () => {
  const item = {recipe, sentenceJp:'ここで待つよ。', fullHiragana:'ここでまつよ。', contextNote:'', english:'I will wait here.'};
  const first = saveRescueSentenceVariant(createEmptySaveData(),item);
  const different = { ...recipe, optionalContext:'bus stop', register:'polite' as const };
  const second = saveRescueSentenceVariant(first.save,{...item, recipe:different});
  assert.notEqual(first.saved.id,second.saved.id);
  const compound = {...recipe, targetKanji:'期', vocabSurface:'期待', vocabReading:'きたい',
    meaningKey:'expect', intendedMeaning:'expect'};
  const {save,saved} = saveRescueSentenceVariant(second.save,{recipe:compound,sentenceJp:'期待します。',
    fullHiragana:'きたいします。',contextNote:'', english:'I expect it.'});
  const picks = [{recipe}, {char:'待'}, {recipe:{...recipe, meaningKey:'another'}}, {char:'雨'}];
  const plan = planRescueDeck(save,picks);
  assert.deepEqual(plan.rows.map(r=>r.cards.format1_cloze.length),[1,2,0,0]);
  assert.deepEqual(plan.all.format1_cloze.map(c=>c.sentence.id),[first.saved.id,second.saved.id]);
  for (const diff of [{vocabReading:'たい'}, {length:'long' as const}, {register:'formal' as const},
    {difficulty:2 as const}, {optionalContext:'elsewhere'}]) {
    assert.equal(findEligibleBlitzSentences(save,{...recipe,...diff}).length,0);
  }
  assert.deepEqual(confirmRescueLaunch(first.save,'format1_cloze',plan.all.format1_cloze),[]);
  let after = save;
  for(let i=0;i<3;i++) after = applySpecializedOutcome(after,{char:'期',sentenceId:saved.id,
    vocabSurface:'期待',score:100,wrongTaps:0,timedOut:false,isFastSolve:false,blitzFormat:'format1_cloze'});
  assert.equal(evaluateReadingChallengeUnlock(after,'期').unlocked,true);
  assert.equal(evaluateReadingChallengeUnlock(after,'待').unlocked,false);
  assert.equal(evaluateFormat2TransferUnlock(after,'待').distinctRecalledCount,0);
  assert.equal(planRescueDeck(after,[{char:'期'},{char:'待'}]).all.reading_challenge.length,1);
});

test('Mixed decks unlock transfer per source recipe and route the blank and evidence to the requested kanji', () => {
  let save = createEmptySaveData();
  for (const [jp,hira] of [['ここで待つよ。','ここでまつよ。'],['あしたも待つよ。','あしたもまつよ。']]) {
    const added = saveRescueSentenceVariant(save,{recipe,sentenceJp:jp,fullHiragana:hira,contextNote:'', english:'I will wait.'});
    save = applySpecializedOutcome(added.save,{char:'待',sentenceId:added.saved.id,vocabSurface:'待つ',score:100,
      wrongTaps:0,timedOut:false,isFastSolve:false,blitzFormat:'format1_cloze'});
  }
  const other = {...recipe,targetKanji:'期',vocabSurface:'期待',vocabReading:'きたい',meaningKey:'expect',intendedMeaning:'expect'};
  save = saveRescueSentenceVariant(save,{recipe:other,sentenceJp:'期待します。',fullHiragana:'きたいします。',contextNote:'', english:'I expect it.'}).save;
  const plan = planRescueDeck(save,[{recipe:other},{recipe}]);
  const cards = confirmRescueLaunch(save,'format2_transfer',plan.all.format2_transfer);
  assert.equal(cards.length,1);
  const round = buildWorkshopBlitzRound({format:'format2_transfer',sentence:cards[0].sentence,lockedRecipe:cards[0].recipe,gridSize:10});
  assert.equal(round.promptPrefix,'期');
  assert.equal(round.targetKanji,'待');
  assert.equal(round.correctAnswer,'待');
  assert.equal(round.vocabSurface,'期待');
  assert.equal(round.sentence.meaningKey,'expect');
  for (let i=0; i<3; i++) save = applySpecializedOutcome(save, {
    char:'待', sentenceId:round.sentence.id, vocabSurface:'期待', score:100,
    wrongTaps:0, timedOut:false, isFastSolve:false, blitzFormat:'format2_transfer',
  });
  assert.equal(evaluateReadingChallengeUnlock(save,'期').independentPasses,0);
  assert.equal(evaluateReadingChallengeUnlock(save,'待').independentPasses,5);
  const event = getAttachedLedgerDrafts(save).at(-1)!;
  assert.equal(event.rescueDiagnostics?.sentenceId, round.sentence.id);
  assert.equal(event.rescueDiagnostics?.meaningKey, 'expect');
  assert.equal(event.rescueDiagnostics?.vocabReading, 'きたい');
});

test('Rescue audio and hover keep inflection and supporting readings, including whole-word 大人', () => {
  const {saved} = saveRescueSentenceVariant(createEmptySaveData(), {
    recipe: {...recipe, difficulty:2}, sentenceJp:'駅で大人を待っています。',
    fullHiragana:'えきでおとなをまっています。', english:'I am waiting for an adult at the station.', contextNote:'',
  });
  assert.deepEqual(rescueSpeechParts(saved).filter(p => p.reading).map(p => [p.surface, p.reading]), [
    ['駅','えき'], ['大人','おとな'], ['待っています','まっています'],
  ]);
  assert.equal(saved.vocabReading,'まつ');
  const missing = rescueSpeechParts({...saved, fullHiragana:''});
  assert.equal(missing.find(p => p.surface === '大人')?.reading, undefined);
  assert.equal(missing.find(p => p.target)?.reading,'まっています');
});

test('Kana-only decks hide the answer in practice and count timed results without creating a kanji', () => {
  const {save,saved} = saveRescueSentenceVariant(createEmptySaveData(), {
    recipe:{...recipe, isKanaOnly:true, targetKanji:null, vocabSurface:'やっぱり', vocabReading:'やっぱり',
      meaningKey:'after_all', intendedMeaning:'after all'},
    sentenceJp:'やっぱりあめだね。', fullHiragana:'やっぱりあめだね。', english:'It is raining after all.', contextNote:'',
  });
  const [card] = buildPracticeDrillDeck({sentences:[saved],config:{...DEFAULT_RESCUE_PRACTICE_CONFIG,answerScript:'kana'}});
  assert.equal(card.expectedAnswer,'やっぱり');
  assert.doesNotMatch(card.promptBlankDisplay,/やっぱり/);
  const after = applySpecializedOutcome(save,{char:saved.vocabSurface,isKanaOnly:true,sentenceId:saved.id,
    vocabSurface:saved.vocabSurface,score:80,wrongTaps:1,timedOut:false,isFastSolve:false,blitzFormat:'format1_cloze'});
  assert.deepEqual(after.progress,save.progress);
  const event = getAttachedLedgerDrafts(after).at(-1)!;
  assert.equal(event.rescueDiagnostics?.sentenceId,saved.id);
  assert.equal(event.outcome,'recovered');
  const result = rescueKanaResult(saved.vocabSurface,saved.intendedMeaning,{isCorrect:true,wrongTaps:1,timedOut:false,points:80});
  assert.ok('kanaWord' in result);
  assert.equal(computeMode1SessionGrade([result]).perfectCount,0);
});
