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
  summarizeConjugationProgress,
} from './livingConjugationForge';
import { recordConjugationForgeOutcome, restoreLiving } from './livingJapanese';
import { createEmptyKanjiProgress, createEmptySaveData, normalizePlayerSave } from './storage';
import { buildFullProfileArchive } from './profileArchive';
import { mergeProfileArchives } from './profileMerge';
import { createBackingMemoryState, LifelongVault } from './lifelongIdb';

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
