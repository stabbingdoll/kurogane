// =============================================================================
// KUROGANE - PRACTICAL CONJUGATION & SENTENCE FORGE VERIFICATION SUITE
// Pure TypeScript Node test (zero CSS/DOM imports).
// =============================================================================

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  AMBIGUOUS_VERB_PAIRS,
  buildConjugationVocabularyIndex,
  buildPolarityAspectMatrix,
  buildSubjectQuestionParadigm,
  conjugateLexeme,
  getConjugationIndexStats,
  GODAN_ENDINGS,
  parseCustomConjugationWord,
  type ConjugationLexeme,
} from './japaneseConjugator';
import {
  CONJUGATION_CURRICULUM_MODULES,
  ENGLISH_ING_COUNTERPARTS,
  ENGLISH_JAPANESE_TENSE_MATRIX,
  SENTENCE_FORGE_CHALLENGES,
  SENTENCE_SURGERY_DRILLS,
  TE_FORM_FAMILY,
} from '../data/livingConjugationCurriculum';
import {
  computeSpanDiff,
  gradeFormForgeAttempt,
  gradeSentenceForgeAttempt,
  summarizeConjugationProgress,
} from './livingConjugationForge';
import { recordConjugationForgeOutcome, restoreLiving } from './livingJapanese';
import { createEmptyKanjiProgress, createEmptySaveData, normalizePlayerSave } from './storage';
import { buildFullProfileArchive } from './profileArchive';
import { mergeProfileArchives } from './profileMerge';
import { createBackingMemoryState, LifelongVault } from './lifelongIdb';
import { getAttachedLedgerDrafts } from './learningLedger';

const BASE_TS = Date.parse('2025-04-01T10:00:00.000Z');
const DAY_MS = 86_400_000;

function mkLex(
  surface: string,
  reading: string,
  wordClass: ConjugationLexeme['wordClass'],
  meaning: string,
  exception: ConjugationLexeme['exception'] = 'none'
): ConjugationLexeme {
  return {
    id: `test_${surface}_${wordClass}`,
    surface,
    reading,
    meaning,
    wordClass,
    exception,
    source: 'drill_curated',
    confidence: 'verified',
  };
}

test('Conjugator handles all 9 godan endings + exceptions accurately', () => {
  const godanCases: Array<[string, string, string, string]> = [
    ['買う', 'かう', '買って', '買った'],
    ['書く', 'かく', '書いて', '書いた'],
    ['泳ぐ', 'およぐ', '泳いで', '泳いだ'],
    ['話す', 'はなす', '話して', '話した'],
    ['待つ', 'まつ', '待って', '待った'],
    ['死ぬ', 'しぬ', '死んで', '死んだ'],
    ['遊ぶ', 'あそぶ', '遊んで', '遊んだ'],
    ['読む', 'よむ', '読んで', '読んだ'],
    ['帰る', 'かえる', '帰って', '帰った'],
  ];
  assert.equal(GODAN_ENDINGS.length, 9);
  for (const [surface, reading, te, past] of godanCases) {
    const forms = conjugateLexeme(mkLex(surface, reading, 'godan', 'test'));
    assert.equal(forms.te.surface, te, `${surface} て-form`);
    assert.equal(forms.plain_past.surface, past, `${surface} past`);
    assert.ok(forms.potential.applicable, `${surface} potential should be applicable`);
  }

  // Exceptions
  const iku = conjugateLexeme(mkLex('行く', 'いく', 'godan', 'go', 'iku'));
  assert.equal(iku.te.surface, '行って');
  assert.equal(iku.plain_past.surface, '行った');

  const aru = conjugateLexeme(mkLex('ある', 'ある', 'godan', 'exist', 'aru'));
  assert.equal(aru.plain_neg.surface, 'ない');
  assert.equal(aru.plain_past_neg.surface, 'なかった');

  for (const [s, r, ex, expectedPolite] of [
    ['おっしゃる', 'おっしゃる', 'ossharu', 'おっしゃいます'],
    ['くださる', 'くださる', 'kudasaru', 'くださいます'],
    ['いらっしゃる', 'いらっしゃる', 'irassharu', 'いらっしゃいます'],
    ['なさる', 'なさる', 'nasaru', 'なさいます'],
    ['ござる', 'ござる', 'gozaru', 'ございます'],
  ] as const) {
    const f = conjugateLexeme(mkLex(s, r, 'godan', 'honorific', ex));
    assert.equal(f.polite_nonpast.surface, expectedPolite, `${s} polite`);
  }
});

test('Ichidan, irregular する/来る, い-adj (incl. いい/よい), な-adj, and noun_copula (zero verb potential on adj/nouns)', () => {
  // Ichidan られる ambiguity note
  const taberu = conjugateLexeme(mkLex('食べる', 'たべる', 'ichidan', 'eat'));
  assert.equal(taberu.te.surface, '食べて');
  assert.equal(taberu.potential.surface, '食べられる');
  assert.match(taberu.potential.notes, /passive|honorific/i, 'Ichidan potential should note られる ambiguity');

  // Irregular する + compound
  const suru = conjugateLexeme(mkLex('する', 'する', 'suru', 'do', 'suru_irr'));
  assert.equal(suru.plain_neg.surface, 'しない');
  assert.equal(suru.potential.surface, 'できる');
  const benkyou = conjugateLexeme(mkLex('勉強する', 'べんきょうする', 'suru', 'study', 'suru_irr'));
  assert.equal(benkyou.polite_nonpast.surface, '勉強します');

  // Irregular 来る with exact kana readings
  const kuru = conjugateLexeme(mkLex('来る', 'くる', 'kuru', 'come', 'kuru_irr'));
  assert.equal(kuru.polite_nonpast.reading, 'きます');
  assert.equal(kuru.plain_neg.reading, 'こない');
  assert.equal(kuru.plain_past.reading, 'きた');
  assert.equal(kuru.te.reading, 'きて');
  assert.equal(kuru.potential.reading, 'こられる');
  assert.equal(kuru.causative.reading, 'こさせる');
  assert.equal(kuru.volitional.reading, 'こよう');

  // い-adjective いい/よい
  const ii = conjugateLexeme(mkLex('いい', 'いい', 'i_adj', 'good', 'ii_yoi'));
  assert.equal(ii.plain_neg.surface, 'よくない');
  assert.equal(ii.plain_past.surface, 'よかった');
  assert.equal(ii.te.surface, 'よくて');
  assert.equal(ii.cond_ba.surface, 'よければ');
  assert.equal(ii.potential.applicable, false, 'い-adjectives must NEVER attach verb potential');

  // な-adjective
  const shizuka = conjugateLexeme(mkLex('静か', 'しずか', 'na_adj', 'quiet'));
  assert.equal(shizuka.polite_nonpast.surface, '静かです');
  assert.equal(shizuka.plain_neg.surface, '静かじゃない');
  assert.equal(shizuka.te.surface, '静かで');
  assert.equal(shizuka.potential.applicable, false, 'な-adjectives must NEVER attach verb potential');

  // Noun copula
  const gakusei = conjugateLexeme(mkLex('学生', 'がくせい', 'noun_copula', 'student'));
  assert.equal(gakusei.polite_nonpast.surface, '学生です');
  assert.equal(gakusei.plain_past.surface, '学生だった');
  assert.equal(gakusei.potential.applicable, false, 'Nouns must NEVER attach verb potential');

  // Matrix & Subject paradigm (zero person agreement)
  const matrix = buildPolarityAspectMatrix(mkLex('書く', 'かく', 'godan', 'write'));
  assert.ok(matrix.length >= 4);
  const paradigm = buildSubjectQuestionParadigm(mkLex('書く', 'かく', 'godan', 'write'));
  assert.ok(paradigm.length >= 4);
});

test('Open vocabulary index (>= 1,000), fieldArchive inclusion, custom parser, and disambiguation', () => {
  const save = createEmptySaveData();
  save.fieldArchive = {
    cards: [
      {
        id: 'fa_custom_1',
        word: '調べる',
        reading: 'しらべる',
        meaning: 'investigate',
        sourceLabel: 'Test',
        createdAt: BASE_TS,
        updatedAt: BASE_TS,
        reviewCount: 0,
      } as never,
    ],
  } as never;

  const index = buildConjugationVocabularyIndex(save);
  const stats = getConjugationIndexStats(index);
  assert.ok(stats.total >= 1000, `Expected >= 1,000 words in conjugation index, got ${stats.total}`);
  assert.ok(index.some((l) => l.surface === '調べる'), 'Index must include fieldArchive entries');

  // Disambiguation pairs
  assert.ok(AMBIGUOUS_VERB_PAIRS['かえる'] || Object.values(AMBIGUOUS_VERB_PAIRS).some((arr) => arr.some((c) => c.surface === '帰る')));
  const customKaeru = parseCustomConjugationWord('帰る', 'かえる');
  assert.equal(customKaeru.lexeme.wordClass, 'godan', '帰る should parse as godan');
  const customKaeru2 = parseCustomConjugationWord('変える', 'かえる');
  assert.equal(customKaeru2.lexeme.wordClass, 'ichidan', '変える should parse as ichidan');
});

test('Curriculum counts, zero em-dashes, grader diagnostics, and span-diff highlighter', () => {
  assert.equal(CONJUGATION_CURRICULUM_MODULES.length, 10);
  assert.equal(ENGLISH_JAPANESE_TENSE_MATRIX.length, 13);
  assert.equal(ENGLISH_ING_COUNTERPARTS.length, 10);
  assert.ok(TE_FORM_FAMILY.length >= 8);
  assert.ok(SENTENCE_FORGE_CHALLENGES.length >= 50, `Expected >= 50 sentence challenges, got ${SENTENCE_FORGE_CHALLENGES.length}`);
  assert.ok(SENTENCE_SURGERY_DRILLS.length >= 36, `Expected >= 36 surgery drills, got ${SENTENCE_SURGERY_DRILLS.length}`);

  // Grader diagnostics for classic mistakes
  const ikuLex = mkLex('行く', 'いく', 'godan', 'go', 'iku');
  const ikuMiss = gradeFormForgeAttempt(ikuLex, 'te', '行いて');
  assert.equal(ikuMiss.verdict, 'miss');
  assert.ok(Boolean(ikuMiss.tip || ikuMiss.feedbackEn), 'Classic 行く mistake should explain 行って');

  const aruLex = mkLex('ある', 'ある', 'godan', 'exist', 'aru');
  const aruMiss = gradeFormForgeAttempt(aruLex, 'plain_neg', 'あらない');
  assert.equal(aruMiss.verdict, 'miss');
  assert.ok(Boolean(aruMiss.tip || aruMiss.feedbackEn), 'Classic ある mistake should explain ない');

  const diff = computeSpanDiff('本を読む', '本を読まない');
  assert.ok(diff.some((s) => s.kind === 'added' || s.kind === 'removed'));

  // Editorial hygiene across all conjugation files
  const root = process.cwd();
  for (const rel of [
    'src/engine/japaneseConjugator.ts',
    'src/data/livingConjugationCurriculum.ts',
    'src/engine/livingConjugationForge.ts',
    'src/components/LivingConjugationForge.tsx',
  ]) {
    const src = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.ok(!src.includes('\u2014'), `${rel} must contain zero em-dashes`);
    if (rel.startsWith('src/engine/') || rel.startsWith('src/data/')) {
      assert.ok(!/import\s+.*\.css['"]/.test(src), `${rel} must not import CSS`);
    }
  }
});

test('recordConjugationForgeOutcome scopes Mercury to wordSurface, respects assisted E1, and merges commutatively', async () => {
  let save = normalizePlayerSave(createEmptySaveData());
  save.profileMeta!.profileId = 'prof_conj_merge';
  save.profileMeta!.createdAt = BASE_TS;
  save.progress['書'] = createEmptyKanjiProgress('書');
  save.progress['駅'] = createEmptyKanjiProgress('駅');

  // Typed clean pass -> credits Mercury strictly on '書' (NOT '駅')
  save = recordConjugationForgeOutcome(save, {
    kind: 'form',
    itemId: '書_te',
    wordSurface: '書く',
    wordClass: 'godan',
    formKey: 'te',
    moduleId: 'm03',
    correct: true,
    assisted: false,
    typedInput: true,
    elapsedMs: 2400,
    now: BASE_TS + DAY_MS,
  });
  assert.ok((save.progress['書'].aura3?.mercury.cleanCount ?? 0) >= 1);
  assert.equal(save.progress['駅'].aura3?.mercury.cleanCount ?? 0, 0);

  // Assisted -> stays E1 (zero additional Mercury credit)
  const before = save.progress['書'].aura3?.mercury.cleanCount ?? 0;
  save = recordConjugationForgeOutcome(save, {
    kind: 'form',
    itemId: '書_past',
    wordSurface: '書く',
    wordClass: 'godan',
    formKey: 'plain_past',
    correct: true,
    assisted: true,
    typedInput: true,
    elapsedMs: 2400,
    now: BASE_TS + 2 * DAY_MS,
  });
  assert.equal(save.progress['書'].aura3?.mercury.cleanCount ?? 0, before);

  // restoreLiving & summary
  const restored = restoreLiving(save.living);
  const summary = summarizeConjugationProgress({ ...save, living: restored });
  assert.equal(summary.cleanPasses, 1);

  // Commutative merge with another device solving a sentence drill
  const sB = normalizePlayerSave(createEmptySaveData());
  sB.profileMeta!.profileId = 'prof_conj_merge';
  sB.profileMeta!.createdAt = BASE_TS;
  const sB2 = recordConjugationForgeOutcome(sB, {
    kind: 'sentence',
    itemId: 'sf_01',
    wordSurface: '読む',
    wordClass: 'godan',
    formKey: 'te_iru',
    moduleId: 'm03',
    correct: true,
    typedInput: true,
    elapsedMs: 4100,
    now: BASE_TS + 3 * DAY_MS,
  });
  const makeVault = () =>
    new LifelongVault({ useBrowserIdb: false, sharedMemory: createBackingMemoryState() });
  const aA = await buildFullProfileArchive({ save, vault: makeVault() });
  const aB = await buildFullProfileArchive({ save: sB2, vault: makeVault() });
  const ab = mergeProfileArchives(aA, aB).mergedArchive.playerSave;
  const ba = mergeProfileArchives(aB, aA).mergedArchive.playerSave;
  assert.deepEqual(ab.living?.grammar?.conjugation, ba.living?.grammar?.conjugation);
  assert.ok(ab.living?.grammar?.conjugation?.sentenceSolvedIds.includes('sf_01'));
});

test('Regression: Sentence Forge accepts valid natural alternatives and rejects ungrammatical swaps', () => {
  const sf01 = SENTENCE_FORGE_CHALLENGES.find((c) => c.id === 'sf_01')!; // 今、駅にいるよ。
  assert.ok(sf01);
  assert.equal(gradeSentenceForgeAttempt(sf01, '駅にいる。').correct, true, 'Omitted optional 今 and よ must pass');
  assert.equal(gradeSentenceForgeAttempt(sf01, '駅にいる').correct, true);
  assert.equal(gradeSentenceForgeAttempt(sf01, '今、駅にいるよ。').correct, true);
  assert.equal(gradeSentenceForgeAttempt(sf01, 'えきにいる').correct, true);
  assert.equal(gradeSentenceForgeAttempt(sf01, '駅でいる。').correct, false, 'Wrong particle で must fail');
  assert.equal(gradeSentenceForgeAttempt(sf01, '駅にいた。').correct, false, 'Wrong tense must fail');
  assert.equal(gradeSentenceForgeAttempt(sf01, '駅にいない。').correct, false, 'Wrong polarity must fail');

  const sf04 = SENTENCE_FORGE_CHALLENGES.find((c) => c.id === 'sf_04')!; // 三時に駅に着くよ。
  assert.equal(gradeSentenceForgeAttempt(sf04, '3時に駅に着く。').correct, true);
  assert.equal(gradeSentenceForgeAttempt(sf04, '駅に三時に着く。').correct, true, 'Valid adjunct order swap must pass');
  assert.equal(gradeSentenceForgeAttempt(sf04, '駅に3時に着くよ').correct, true);
  assert.equal(gradeSentenceForgeAttempt(sf04, '三時で駅に着く。').correct, false, 'Wrong particle で must fail');

  const sf36 = SENTENCE_FORGE_CHALLENGES.find((c) => c.id === 'sf_36')!; // 一緒にカフェへ行きませんか。
  assert.equal(gradeSentenceForgeAttempt(sf36, '一緒にカフェに行きませんか。').correct, true, 'Directional へ/に equivalence');
  assert.equal(gradeSentenceForgeAttempt(sf36, 'カフェに一緒に行きませんか。').correct, true);
  assert.equal(gradeSentenceForgeAttempt(sf36, '一緒にカフェへ行く？').correct, false, 'Casual must fail polite invitation prompt');

  const sf51 = SENTENCE_FORGE_CHALLENGES.find((c) => c.id === 'sf_51')!; // 電車が遅れているので、遅れます。
  assert.equal(gradeSentenceForgeAttempt(sf51, '電車が遅れてるので、遅れます。').correct, true);
});

test('Regression: Conjugation Forge immediate correction, duplicate submission, and 7d/30d independent recall lifecycle', async () => {
  let save = normalizePlayerSave(createEmptySaveData());
  save.profileMeta!.profileId = 'prof_conj_lifecycle';
  save.profileMeta!.createdAt = BASE_TS;
  save.progress['駅'] = createEmptyKanjiProgress('駅');
  save.progress['書'] = createEmptyKanjiProgress('書');

  // 1. Wrong first -> immediate correction (+20s) on sentence = recovered practice ONLY
  save = recordConjugationForgeOutcome(save, {
    kind: 'sentence',
    itemId: 'sf_01',
    wordSurface: '駅',
    wordClass: 'ichidan',
    formKey: 'plain_nonpast',
    moduleId: 'mod_syntax',
    correct: false,
    typedInput: true,
    elapsedMs: 3000,
    now: BASE_TS,
  });
  assert.equal(getAttachedLedgerDrafts(save).at(-1)?.outcome, 'failed');
  assert.equal(save.progress['駅'].aura3?.eclipse.activeFailStreak, 1);
  assert.equal(save.progress['駅'].aura3?.eclipse.verifiedStruggleOrigin, false);

  save = recordConjugationForgeOutcome(save, {
    kind: 'sentence',
    itemId: 'sf_01',
    wordSurface: '駅',
    wordClass: 'ichidan',
    formKey: 'plain_nonpast',
    moduleId: 'mod_syntax',
    correct: true,
    typedInput: true,
    elapsedMs: 4000,
    now: BASE_TS + 20_000,
  });
  assert.equal(save.living?.grammar?.conjugation?.formCleanPasses ?? 0, 0);
  assert.ok(!save.living?.grammar?.conjugation?.sentenceSolvedIds.includes('sf_01'));
  assert.ok(save.living?.grammar?.conjugation?.recoveredItemIds?.includes('sentence:sf_01'));
  assert.ok(save.living?.grammar?.conjugation?.failedItemIds?.includes('sentence:sf_01'));
  assert.equal(save.progress['駅'].aura3?.mercury.cleanCount ?? 0, 0);
  assert.equal(getAttachedLedgerDrafts(save).at(-1)?.outcome, 'recovered');
  assert.equal(getAttachedLedgerDrafts(save).at(-1)?.tier, 'E1_SCAFFOLDED');

  // 2. Returning 7 days later to sf_01 and answering right on 1st attempt -> independent recall!
  const day7 = BASE_TS + 7 * DAY_MS;
  save = recordConjugationForgeOutcome(save, {
    kind: 'sentence',
    itemId: 'sf_01',
    wordSurface: '駅',
    wordClass: 'ichidan',
    formKey: 'plain_nonpast',
    moduleId: 'mod_syntax',
    correct: true,
    typedInput: true,
    elapsedMs: 3200,
    now: day7,
  });
  assert.equal(save.living?.grammar?.conjugation?.formCleanPasses, 1, '7d independent recall must unlock mastery after historical failure');
  assert.ok(save.living?.grammar?.conjugation?.sentenceSolvedIds.includes('sf_01'));
  assert.ok(save.living?.grammar?.conjugation?.completedModules.includes('mod_syntax'));
  assert.ok(save.living?.grammar?.conjugation?.failedItemIds?.includes('sentence:sf_01'), 'Historical failure must be preserved');
  assert.ok(save.living?.grammar?.conjugation?.recoveredItemIds?.includes('sentence:sf_01'), 'Historical recovery must be preserved');
  assert.equal(save.living?.grammar?.conjugation?.itemStates?.['sentence:sf_01']?.cleanPasses, 1);
  assert.equal(save.living?.grammar?.conjugation?.itemStates?.['sentence:sf_01']?.independentReviews, 1);
  assert.equal(save.progress['駅'].aura3?.mercury.cleanCount, 1);
  assert.equal(save.progress['駅'].aura3?.singularity.d7Count, 1, '7d review must advance Singularity d7Count');
  assert.ok((save.progress['駅'].aura3?.singularity.maxObservedGapDays ?? 0) >= 7);
  assert.equal(getAttachedLedgerDrafts(save).at(-1)?.outcome, 'clean');
  assert.equal(getAttachedLedgerDrafts(save).at(-1)?.tier, 'E4_DELAYED_RECALL');

  // 3. Returning 30 days later (Day 37) to sf_01 -> advances long-term Aura without duplicating unique completion!
  const day37 = day7 + 30 * DAY_MS;
  save = recordConjugationForgeOutcome(save, {
    kind: 'sentence',
    itemId: 'sf_01',
    wordSurface: '駅',
    wordClass: 'ichidan',
    formKey: 'plain_nonpast',
    moduleId: 'mod_syntax',
    correct: true,
    typedInput: true,
    elapsedMs: 2800,
    now: day37,
  });
  assert.equal(save.living?.grammar?.conjugation?.formCleanPasses, 1, 'Unique formCleanPasses must NOT duplicate on 30d review');
  assert.equal(save.living?.grammar?.conjugation?.sentenceSolvedIds.length, 1);
  assert.equal(save.living?.grammar?.conjugation?.itemStates?.['sentence:sf_01']?.independentReviews, 2);
  assert.equal(save.progress['駅'].aura3?.mercury.cleanCount, 2, 'Long-term Mercury advances on 30d review');
  assert.equal(save.progress['駅'].aura3?.mercury.distinctDayCount, 2);
  assert.ok((save.progress['駅'].aura3?.mercury.maxGapDays ?? 0) >= 30);
  assert.equal(save.progress['駅'].aura3?.singularity.d30Count, 1, '30d review must advance Singularity d30Count');
  assert.ok((save.progress['駅'].aura3?.singularity.maxObservedGapDays ?? 0) >= 30);
  assert.equal(save.progress['駅'].aura3?.quasar.unfamiliarTransferCount, 1, '30d repeat review must NOT inflate unfamiliarTransferCount');

  // 4. Clean form submitted 3 times within the same exercise window (+0s, +4s, +10s) => counted ONCE!
  for (const offsetMs of [0, 4_000, 10_000]) {
    save = recordConjugationForgeOutcome(save, {
      kind: 'form',
      itemId: '書_te_once',
      wordSurface: '書く',
      wordClass: 'godan',
      formKey: 'te',
      correct: true,
      typedInput: true,
      elapsedMs: 2500,
      now: BASE_TS + offsetMs,
    });
  }
  assert.equal(save.living?.grammar?.conjugation?.formCleanPasses, 2); // sf_01 + 書_te_once
  assert.equal(save.living?.grammar?.conjugation?.practiceRepeats, 2);
  assert.equal(save.progress['書'].aura3?.mercury.cleanCount, 1);
  assert.equal(getAttachedLedgerDrafts(save).at(-1)?.outcome, 'exposed');

  // Returning to 書_te_once 30 days later advances Mercury & Singularity without duplicating formCleanPasses!
  save = recordConjugationForgeOutcome(save, {
    kind: 'form',
    itemId: '書_te_once',
    wordSurface: '書く',
    wordClass: 'godan',
    formKey: 'te',
    correct: true,
    typedInput: true,
    elapsedMs: 2300,
    now: BASE_TS + 30 * DAY_MS,
  });
  assert.equal(save.living?.grammar?.conjugation?.formCleanPasses, 2, 'Unique formCleanPasses stays 2 on 30d review');
  assert.equal(save.progress['書'].aura3?.mercury.cleanCount, 2);
  assert.equal(save.progress['書'].aura3?.singularity.d30Count, 1);

  // 5. Direct Day 0 fail (2 misses = genuine Eclipse struggle) -> Day 30 clean unlocks mastery + Eclipse recovery + Singularity d30
  save.progress['読'] = createEmptyKanjiProgress('読');
  save = recordConjugationForgeOutcome(save, {
    kind: 'surgery',
    itemId: 'sg_01',
    wordSurface: '読む',
    wordClass: 'godan',
    formKey: 'plain_neg',
    moduleId: 'mod_tense_aspect',
    correct: false,
    typedInput: true,
    elapsedMs: 3000,
    now: BASE_TS,
  });
  save = recordConjugationForgeOutcome(save, {
    kind: 'surgery',
    itemId: 'sg_01',
    wordSurface: '読む',
    wordClass: 'godan',
    formKey: 'plain_neg',
    moduleId: 'mod_tense_aspect',
    correct: false,
    typedInput: true,
    elapsedMs: 3100,
    now: BASE_TS + 15_000,
  });
  assert.equal(save.progress['読'].aura3?.eclipse.verifiedStruggleOrigin, true);
  save = recordConjugationForgeOutcome(save, {
    kind: 'surgery',
    itemId: 'sg_01',
    wordSurface: '読む',
    wordClass: 'godan',
    formKey: 'plain_neg',
    moduleId: 'mod_tense_aspect',
    correct: true,
    typedInput: true,
    elapsedMs: 2900,
    now: BASE_TS + 30 * DAY_MS + 60_000,
  });
  assert.ok(save.living?.grammar?.conjugation?.surgerySolvedIds.includes('sg_01'));
  assert.equal(save.progress['読'].aura3?.singularity.d30Count, 1);
  assert.equal(save.progress['読'].aura3?.eclipse.postStruggleCleanCount, 1);

  // 6. restoreLiving & commutative merge preserve itemStates and legacy-failed items unlock after 7d
  const restored = restoreLiving(save.living);
  assert.ok(restored?.grammar?.conjugation?.recoveredItemIds?.includes('sentence:sf_01'));
  assert.equal(restored?.grammar?.conjugation?.practiceRepeats, 2);
  assert.equal(restored?.grammar?.conjugation?.itemStates?.['sentence:sf_01']?.independentReviews, 2);

  let legacySave = normalizePlayerSave(createEmptySaveData());
  legacySave.profileMeta!.profileId = 'prof_conj_lifecycle';
  legacySave.profileMeta!.createdAt = BASE_TS;
  legacySave.progress['駅'] = createEmptyKanjiProgress('駅');
  legacySave.living = {
    version: 1,
    serial: 1,
    items: {},
    history: [],
    grammar: {
      quizzes: {},
      puzzles: {},
      conjugation: {
        formAttempts: 2,
        formCleanPasses: 0,
        sentenceSolvedIds: [],
        surgerySolvedIds: [],
        practicedClasses: ['ichidan'],
        practicedForms: ['plain_nonpast'],
        completedModules: [],
        failedItemIds: ['sentence:sf_legacy'],
        recoveredItemIds: ['sentence:sf_legacy'],
        lastPracticedAt: BASE_TS,
      },
    },
  };
  legacySave = recordConjugationForgeOutcome(legacySave, {
    kind: 'sentence',
    itemId: 'sf_legacy',
    wordSurface: '駅',
    wordClass: 'ichidan',
    formKey: 'plain_nonpast',
    correct: true,
    typedInput: true,
    elapsedMs: 3000,
    now: BASE_TS + 7 * DAY_MS,
  });
  assert.ok(legacySave.living?.grammar?.conjugation?.sentenceSolvedIds.includes('sf_legacy'));
  assert.ok(legacySave.living?.grammar?.conjugation?.failedItemIds?.includes('sentence:sf_legacy'));

  const makeVault = () =>
    new LifelongVault({ useBrowserIdb: false, sharedMemory: createBackingMemoryState() });
  const aA = await buildFullProfileArchive({ save, vault: makeVault() });
  const aB = await buildFullProfileArchive({ save: legacySave, vault: makeVault() });
  const ab = mergeProfileArchives(aA, aB).mergedArchive.playerSave;
  const ba = mergeProfileArchives(aB, aA).mergedArchive.playerSave;
  assert.deepEqual(ab.living?.grammar?.conjugation, ba.living?.grammar?.conjugation);
});

test('Regression: lexicon classification fixes 上手 as na_adj, fixes ichidan/godan -iru/-eru, and exposes dual senses', () => {
  const index = buildConjugationVocabularyIndex();
  const jouzu = index.find((l) => l.surface === '上手' && l.wordClass === 'na_adj');
  assert.ok(jouzu, '上手 must be indexed as na_adj (never noun_copula)');
  assert.ok(!index.some((l) => l.surface === '上手' && l.wordClass === 'noun_copula'));
  const jouzuForms = conjugateLexeme(jouzu);
  assert.equal(jouzuForms.attributive.surface, '上手な');
  assert.equal(jouzuForms.adverbial.surface, '上手に');
  assert.equal(jouzuForms.plain_neg.surface, '上手じゃない');
  assert.equal(jouzuForms.plain_past.surface, '上手だった');
  assert.equal(jouzuForms.te.surface, '上手で');
  assert.equal(jouzuForms.potential.applicable, false);

  const customJouzu = parseCustomConjugationWord('上手', 'じょうず');
  assert.equal(customJouzu.lexeme.wordClass, 'na_adj');

  // Verify notorious na-adj, 〜的, ichidan, and godan classifications
  for (const w of ['下手', '親切', '清潔', '上品', '真剣', '真面目', '可能', '不可能', '不便', '紳士的', '健康的', '穏やか']) {
    const hit = index.find((l) => l.surface === w);
    assert.ok(hit, `${w} should exist in index`);
    assert.equal(hit.wordClass, 'na_adj', `${w} must be classified as na_adj`);
  }
  for (const w of ['信じる', '閉じる', '浴びる', '占める', '締める', '絞める', '伸びる', '尽きる', '飽きる', '鎮める', '診る', '似る', '煮る']) {
    const hit = index.find((l) => l.surface === w);
    assert.ok(hit, `${w} should exist in index`);
    assert.equal(hit.wordClass, 'ichidan', `${w} must be classified as ichidan`);
  }
  for (const w of ['振り返る', '茂る', '鎮まる', '湿る', '魅入る', '沸き返る']) {
    const hit = index.find((l) => l.surface === w);
    assert.ok(hit, `${w} should exist in index`);
    assert.equal(hit.wordClass, 'godan', `${w} must be classified as godan`);
  }

  // Dual-class sense selection for 自由 / 安全 / 自然
  for (const dual of ['自由', '安全', '自然', '健康', '必要']) {
    const parsed = parseCustomConjugationWord(dual);
    assert.ok(parsed.ambiguousCandidates.some((c) => c.wordClass === 'na_adj'), `${dual} exposes na_adj sense`);
    assert.ok(parsed.ambiguousCandidates.some((c) => c.wordClass === 'noun_copula'), `${dual} exposes noun_copula sense`);
  }
});
