// =============================================================================
// KUROGANE - LIVING JAPANESE 2.0 ADVANCED IMMERSION VERIFICATION SUITE
// Pure TypeScript Node test (zero CSS/DOM imports).
// =============================================================================

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { IMMERSION_SNIPPETS } from '../data/livingImmersionData';
import { IMMERSION_SNIPPET_UPGRADES } from '../data/livingImmersionQuestionUpgrades';
import { READING_ENCOUNTERS } from '../data/livingImmersionAcademy/readingEncounters';
import { LISTENING_ENCOUNTERS } from '../data/livingImmersionAcademy/listeningEncounters';
import { ALL_IMMERSION_ENCOUNTERS } from '../data/livingImmersionAcademy';
import {
  evaluateTransferAttempt,
  evaluateTypedImmersionAnswer,
  getCalibratedImmersionFeed,
  IMMERSION_LEARNING_BANDS,
  IMMERSION_QUESTION_KIND_META,
} from './livingImmersion';
import {
  recordImmersionQuestionOutcome,
  recordImmersionTransferOutcome,
  restoreLiving,
} from './livingJapanese';
import { createEmptyKanjiProgress, createEmptySaveData, normalizePlayerSave } from './storage';
import { evaluateLiveKanjiAura3 } from './aura2Engine';
import { buildFullProfileArchive } from './profileArchive';
import { mergeProfileArchives } from './profileMerge';
import { createBackingMemoryState, LifelongVault } from './lifelongIdb';
import { buildObservatoryFullSnapshot } from './observatoryAnalytics';
import { getAttachedLedgerDrafts } from './learningLedger';
import type { ImmersionQuestionKind } from '../types/livingImmersion';

const BASE_TS = Date.parse('2025-03-01T10:00:00.000Z');
const DAY_MS = 86_400_000;

test('Immersion Academy catalog: 60 untouched snippets, 122 total encounters, all 5 bands & 10 question kinds', () => {
  assert.equal(IMMERSION_SNIPPETS.length, 60, 'Original IMMERSION_SNIPPETS must stay at 60');
  assert.equal(READING_ENCOUNTERS.length, 42, 'READING_ENCOUNTERS must have 42 encounters');
  assert.equal(LISTENING_ENCOUNTERS.length, 20, 'LISTENING_ENCOUNTERS must have 20 encounters');
  assert.equal(ALL_IMMERSION_ENCOUNTERS.length, 122, 'ALL_IMMERSION_ENCOUNTERS must total 122');

  const ids = new Set(ALL_IMMERSION_ENCOUNTERS.map((e) => e.id));
  assert.equal(ids.size, 122, 'All encounter IDs must be unique');

  const upgradeKeys = new Set(Object.keys(IMMERSION_SNIPPET_UPGRADES));
  assert.equal(upgradeKeys.size, 60, 'All 60 existing snippets must have upgrades');
  for (const s of IMMERSION_SNIPPETS) {
    assert.ok(upgradeKeys.has(s.id), `Missing upgrade for snippet ${s.id}`);
  }

  const seenBands = new Set(ALL_IMMERSION_ENCOUNTERS.map((e) => e.band));
  for (const band of IMMERSION_LEARNING_BANDS) {
    assert.ok(seenBands.has(band), `Band ${band} must be represented`);
  }

  const seenKinds = new Set<ImmersionQuestionKind>();
  for (const enc of ALL_IMMERSION_ENCOUNTERS) {
    assert.ok(enc.questions.length >= 1, `Encounter ${enc.id} must have >= 1 question`);
    for (const q of enc.questions) {
      seenKinds.add(q.kind);
      if (q.format === 'mcq_jp') {
        assert.ok((q.optionsJp?.length ?? 0) >= 3, `${enc.id}/${q.id} mcq_jp needs >= 3 options`);
        assert.ok(
          typeof q.correctIndex === 'number' &&
            q.correctIndex >= 0 &&
            q.correctIndex < (q.optionsJp?.length ?? 0),
          `${enc.id}/${q.id} mcq_jp needs valid correctIndex`
        );
      } else {
        assert.ok((q.acceptedJp?.length ?? 0) >= 1, `${enc.id}/${q.id} typed_jp needs acceptedJp`);
        assert.ok(Boolean(q.sampleAnswerJp?.trim()), `${enc.id}/${q.id} typed_jp needs sampleAnswerJp`);
      }
    }
  }
  const allKinds = Object.keys(IMMERSION_QUESTION_KIND_META) as ImmersionQuestionKind[];
  for (const k of allKinds) {
    assert.ok(seenKinds.has(k), `Question kind ${k} must appear across the immersion bank`);
  }
});

test('Evidence quote integrity: every evidenceQuoteJp is a verbatim substring of a line in its encounter', () => {
  for (const enc of ALL_IMMERSION_ENCOUNTERS) {
    const joinedLines = enc.lines.map((l) => l.jp);
    for (const q of enc.questions) {
      if (!q.evidenceQuoteJp) continue;
      const found = joinedLines.some((line) => line.includes(q.evidenceQuoteJp!));
      assert.ok(
        found,
        `${enc.id}/${q.id} evidenceQuoteJp "${q.evidenceQuoteJp}" must match a line verbatim`
      );
    }
  }
});

test('Editorial & structural hygiene: zero em-dashes, retired heroines, or CSS imports in pure TS modules', () => {
  const root = process.cwd();
  const dataFiles = [
    'src/types/livingImmersion.ts',
    'src/data/livingImmersionQuestionUpgrades.ts',
    'src/data/livingImmersionAcademy/readingEncounters.ts',
    'src/data/livingImmersionAcademy/listeningEncounters.ts',
    'src/data/livingImmersionAcademy/index.ts',
    'src/engine/livingImmersion.ts',
    'src/components/LivingImmersionReader.tsx',
  ];
  // Exclude genuine JP words whose kana contains a substring: ひなん(じょ) = evacuation shelter, しおり = bookmark (栞)
  const retiredRx = /\b(?:Kuroha|Hina|Shiori)\b|くろは|(?<!\p{L})ひな(?!ん)/iu;
  for (const rel of dataFiles) {
    const src = fs.readFileSync(path.join(root, rel), 'utf8');
    const nonSanitizerEmDash = src
      .split('\n')
      .filter((line) => line.includes('\u2014') && !/\.replace\([^)]*\u2014/.test(line));
    assert.equal(nonSanitizerEmDash.length, 0, `${rel} must contain zero em-dashes: ${nonSanitizerEmDash[0] ?? ''}`);
    assert.ok(!retiredRx.test(src), `${rel} must contain zero retired Mode 2 heroine names`);
    // For しおり, allow only when paired with 栞 (bookmark) in the file
    const shioriLines = src.split('\n').filter((l) => l.includes('しおり'));
    for (const line of shioriLines) {
      assert.ok(
        line.includes('栞') || src.includes('栞（しおり）'),
        `${rel} contains unexpected しおり reference: ${line.trim()}`
      );
    }
    assert.ok(!/\bAi\.ri\b|\bAI\.ri\b/.test(src), `${rel} must use canonical AI.RI spelling`);
    if (rel.startsWith('src/engine/') || rel.startsWith('src/types/')) {
      assert.ok(!/import\s+.*\.css['"]/.test(src), `${rel} must not import CSS`);
    }
  }
});

test('getCalibratedImmersionFeed filters by 5 bands, focus, long_form, transfer, and genre', () => {
  const save = createEmptySaveData();
  const all = getCalibratedImmersionFeed(save, { sort: 'i_plus_one' });
  assert.equal(all.length, 122);

  for (const band of IMMERSION_LEARNING_BANDS) {
    const byBand = getCalibratedImmersionFeed(save, { sort: 'i_plus_one', band });
    assert.ok(byBand.length > 0, `Band ${band} filter must return encounters`);
    assert.ok(byBand.every((c) => c.encounter?.band === band));
  }

  const listening = getCalibratedImmersionFeed(save, { sort: 'i_plus_one', focus: 'listening' });
  assert.equal(listening.length, 20);
  assert.ok(listening.every((c) => c.encounter?.modalityFocus === 'listening'));

  const reading = getCalibratedImmersionFeed(save, { sort: 'i_plus_one', focus: 'reading' });
  assert.ok(reading.length >= 42);
  assert.ok(reading.every((c) => c.encounter?.modalityFocus === 'reading'));

  const longForm = getCalibratedImmersionFeed(save, { sort: 'i_plus_one', focus: 'long_form' });
  assert.ok(longForm.length >= 16);
  assert.ok(longForm.every((c) => c.encounter?.isLongForm));

  const transfer = getCalibratedImmersionFeed(save, { sort: 'i_plus_one', focus: 'transfer' });
  assert.ok(transfer.length >= 50);
  assert.ok(transfer.every((c) => Boolean(c.encounter?.conversationTransfer)));

  const noticeGenre = getCalibratedImmersionFeed(save, { sort: 'i_plus_one', genre: 'notice' });
  assert.ok(noticeGenre.length > 0);
  assert.ok(noticeGenre.every((c) => c.encounter?.genre === 'notice'));
});

test('Offline typed grading: evaluateTypedImmersionAnswer & evaluateTransferAttempt', () => {
  const sampleQ = ALL_IMMERSION_ENCOUNTERS.flatMap((e) => e.questions).find((q) => q.format === 'typed_jp')!;
  assert.ok(sampleQ);
  assert.equal(evaluateTypedImmersionAnswer(sampleQ, sampleQ.sampleAnswerJp!).verdict, 'match');
  assert.equal(evaluateTypedImmersionAnswer(sampleQ, '').verdict, 'miss');
  assert.equal(evaluateTypedImmersionAnswer(sampleQ, 'ぜんぜんちがうこたえ').verdict, 'miss');

  const sampleEnc = ALL_IMMERSION_ENCOUNTERS.find((e) => e.conversationTransfer)!;
  const task = sampleEnc.conversationTransfer!;
  assert.equal(evaluateTransferAttempt(task, task.sampleReplyJp).passed, true);
  assert.equal(evaluateTransferAttempt(task, '').passed, false);
});

test('recordImmersionQuestionOutcome & recordImmersionTransferOutcome scope Aura 3.0 strictly', () => {
  const readEnc = READING_ENCOUNTERS.find((e) => e.lines.some((l) => l.jp.includes('駅'))) ?? READING_ENCOUNTERS[0];
  const q = readEnc.questions[0];

  let save = createEmptySaveData();
  save.progress['駅'] = createEmptyKanjiProgress('駅');
  save.progress['山'] = createEmptyKanjiProgress('山'); // passive unrelated kanji

  // Unconfirmed audio-first listening -> strictly NO Hibiki credit
  save = recordImmersionQuestionOutcome(save, {
    encounterId: readEnc.id,
    questionId: q.id,
    questionKind: q.kind,
    correct: true,
    usedEnglish: false,
    usedFurigana: false,
    audioFirst: true,
    heardAudio: false,
    transcriptRevealedBeforeAnswer: false,
    assessedWords: ['駅'],
    elapsedMs: 4200,
    now: BASE_TS,
  });
  assert.equal(evaluateLiveKanjiAura3('駅', save.progress['駅'], BASE_TS).tiers.hibiki, 0);

  // Confirmed audio-first listening -> credits Hibiki ONLY on assessedWords ('駅'), NOT '山'
  save = recordImmersionQuestionOutcome(save, {
    encounterId: readEnc.id,
    questionId: `${q.id}_audio`,
    questionKind: q.kind,
    correct: true,
    usedEnglish: false,
    usedFurigana: false,
    audioFirst: true,
    heardAudio: true,
    transcriptRevealedBeforeAnswer: false,
    assessedWords: ['駅'],
    elapsedMs: 3800,
    now: BASE_TS + DAY_MS,
  });
  assert.equal(evaluateLiveKanjiAura3('駅', save.progress['駅'], BASE_TS + DAY_MS).tiers.hibiki, 1);
  assert.equal(evaluateLiveKanjiAura3('山', save.progress['山'], BASE_TS + DAY_MS).tiers.hibiki, 0);
  assert.equal(save.progress['山'].aura3?.context.cleanCount ?? 0, 0, 'Unassessed kanji must never get immersion credit');

  // Transfer outcome: typed clean credits Mercury/Sakura on assessedWords only
  save = recordImmersionTransferOutcome(save, {
    encounterId: readEnc.id,
    transferId: 'tr_test',
    passed: true,
    assisted: false,
    typedInput: true,
    assessedWords: ['駅'],
    elapsedMs: 6500,
    now: BASE_TS + 2 * DAY_MS,
  });
  assert.ok((save.progress['駅'].aura3?.mercury.cleanCount ?? 0) >= 1);
  assert.equal(save.progress['山'].aura3?.mercury.cleanCount ?? 0, 0);

  // Assisted transfer stays E1 (does NOT add Mercury clean count)
  const merchBefore = save.progress['駅'].aura3?.mercury.cleanCount ?? 0;
  save = recordImmersionTransferOutcome(save, {
    encounterId: readEnc.id,
    transferId: 'tr_assisted',
    passed: true,
    assisted: true,
    typedInput: true,
    assessedWords: ['駅'],
    elapsedMs: 5000,
    now: BASE_TS + 3 * DAY_MS,
  });
  assert.equal(save.progress['駅'].aura3?.mercury.cleanCount ?? 0, merchBefore);

  // restoreLiving preserves immersionQuestions & immersionTransfers losslessly
  const restored = restoreLiving(save.living);
  assert.ok(restored?.immersionQuestions?.[`${readEnc.id}/${q.id}_audio`]);
  assert.ok(restored?.immersionTransfers?.[`${readEnc.id}/tr_test`]);
});

test('Commutative merge & Observatory studioF.academySummary surface immersion academy counts', async () => {
  const makeDev = (mutate: (s: ReturnType<typeof createEmptySaveData>) => void) => {
    const s = normalizePlayerSave(createEmptySaveData());
    s.profileMeta!.profileId = 'prof_imm_merge';
    s.profileMeta!.createdAt = BASE_TS;
    mutate(s);
    return s;
  };
  const sA = makeDev((s) => {
    s.progress['駅'] = createEmptyKanjiProgress('駅');
    Object.assign(
      s,
      recordImmersionQuestionOutcome(s, {
        encounterId: 'acad_read_f01',
        questionId: 'q1',
        questionKind: 'main_idea',
        correct: true,
        usedEnglish: false,
        usedFurigana: false,
        assessedWords: ['駅'],
        elapsedMs: 3200,
        now: BASE_TS + DAY_MS,
      })
    );
  });
  const sB = makeDev((s) => {
    s.progress['駅'] = createEmptyKanjiProgress('駅');
    Object.assign(
      s,
      recordImmersionTransferOutcome(s, {
        encounterId: 'acad_read_f01',
        transferId: 'tr1',
        passed: true,
        assisted: false,
        typedInput: true,
        assessedWords: ['駅'],
        elapsedMs: 5000,
        now: BASE_TS + 2 * DAY_MS,
      })
    );
  });
  const makeVault = () =>
    new LifelongVault({ useBrowserIdb: false, sharedMemory: createBackingMemoryState() });
  const aA = await buildFullProfileArchive({ save: sA, vault: makeVault() });
  const aB = await buildFullProfileArchive({ save: sB, vault: makeVault() });
  const ab = mergeProfileArchives(aA, aB).mergedArchive.playerSave;
  const ba = mergeProfileArchives(aB, aA).mergedArchive.playerSave;
  assert.deepEqual(ab.living?.immersionQuestions, ba.living?.immersionQuestions);
  assert.deepEqual(ab.living?.immersionTransfers, ba.living?.immersionTransfers);
  assert.ok(ab.living?.immersionQuestions?.['acad_read_f01/q1']);
  assert.ok(ab.living?.immersionTransfers?.['acad_read_f01/tr1']);

  const snap = buildObservatoryFullSnapshot(ab, [], BASE_TS + 3 * DAY_MS);
  assert.ok(snap.studioF.academySummary, 'Observatory studioF must include academySummary');
  assert.equal(snap.studioF.academySummary.jpFirstQuestionsClean, 1);
  assert.equal(snap.studioF.academySummary.transfersClean, 1);
});

test('Regression: semantic contradiction & speech-act grading reject swapped dates, negations, short fragments, and refusals', () => {
  // 1. Payment date question (uq_warikan_1: expects 明日 / tomorrow)
  const warikanEnc = ALL_IMMERSION_ENCOUNTERS.find((e) => e.id === 'imm_line_warikan_nomikai')!;
  const warikanQ = warikanEnc.questions.find((q) => q.id === 'uq_warikan_1')!;
  assert.ok(warikanQ);
  assert.equal(evaluateTypedImmersionAnswer(warikanQ, '明日ちゃんと渡すと言っています。').verdict, 'match');
  assert.equal(evaluateTypedImmersionAnswer(warikanQ, 'あした払うと言っていた').verdict, 'match');
  assert.equal(evaluateTypedImmersionAnswer(warikanQ, '今日じゃなくて明日です').verdict, 'match');
  assert.equal(evaluateTypedImmersionAnswer(warikanQ, '明日').verdict, 'match');
  assert.equal(evaluateTypedImmersionAnswer(warikanQ, '今日です').verdict, 'miss', 'Today contradicts tomorrow');
  assert.equal(evaluateTypedImmersionAnswer(warikanQ, '明日ではなく今日渡します').verdict, 'miss', 'Negating tomorrow for today must fail');
  assert.equal(evaluateTypedImmersionAnswer(warikanQ, '明日渡しません').verdict, 'miss', 'Negated verb must fail affirmative detail');
  assert.equal(evaluateTypedImmersionAnswer(warikanQ, '明').verdict, 'miss', 'Tiny partial fragment must fail');

  // 2. Numeric unit conflict (rq_f03_1: 3冊)
  const libEnc = ALL_IMMERSION_ENCOUNTERS.find((e) => e.id === 'acad_read_f03_library_card')!;
  const libQ = libEnc.questions.find((q) => q.id === 'rq_f03_1')!;
  assert.equal(evaluateTypedImmersionAnswer(libQ, '三冊です').verdict, 'match');
  assert.equal(evaluateTypedImmersionAnswer(libQ, '3冊借りた').verdict, 'match');
  assert.equal(evaluateTypedImmersionAnswer(libQ, '2冊です').verdict, 'miss', 'Conflicting count must fail');

  // 3. Invitation transfer task (tr_x_restock: requires inviting/suggesting, NOT refusing!)
  const restockEnc = ALL_IMMERSION_ENCOUNTERS.find((e) => e.id === 'imm_x_limited_restock')!;
  const restockTr = restockEnc.conversationTransfer!;
  assert.equal(evaluateTransferAttempt(restockTr, restockTr.sampleReplyJp).passed, true);
  assert.equal(evaluateTransferAttempt(restockTr, '再入荷してるから、持ち帰りで買おうよ！').passed, true);
  assert.equal(evaluateTransferAttempt(restockTr, '再入荷は無理です。行けません。').passed, false, 'Refusal embedded with keyword must fail');
  assert.equal(evaluateTransferAttempt(restockTr, '今日はちょっと行けないので、やめておきます。').passed, false);
  assert.equal(evaluateTransferAttempt(restockTr, '再入荷すごいね。').passed, false, 'Statement with no invitation/proposal must fail');

  // 4. Acceptance transfer task (tr_ra06: warm casual acceptance)
  const ra06 = ALL_IMMERSION_ENCOUNTERS.find((e) => e.id === 'acad_read_a06_register_shift_scene')!.conversationTransfer!;
  assert.equal(evaluateTransferAttempt(ra06, ra06.sampleReplyJp).passed, true);
  assert.equal(evaluateTransferAttempt(ra06, '今日はちょっと行けません。コーヒーはいらない。').passed, false);

  // 5. Refusal transfer task (acad_listen_s04_tr: MUST still accept soft refusal & reject unconditional acceptance!)
  const s04 = ALL_IMMERSION_ENCOUNTERS.find((e) => e.id === 'acad_listen_s04_club_after')!.conversationTransfer!;
  assert.equal(evaluateTransferAttempt(s04, s04.sampleReplyJp).passed, true);
  assert.equal(evaluateTransferAttempt(s04, 'お誘いありがとう！はい、今夜ぜひ行きます！').passed, false);

  // 6. Tomorrow reassurance transfer task (tr_line_warikan)
  const wTr = warikanEnc.conversationTransfer!;
  assert.equal(evaluateTransferAttempt(wTr, wTr.sampleReplyJp).passed, true);
  assert.equal(evaluateTransferAttempt(wTr, '大丈夫だよ、明日じゃなくて今日でお願いね。').passed, false);
});

test('Regression: immediate correction is recovered, duplicate submit is practice only, and 7d/30d later reviews earn independent recall & long-term Aura', async () => {
  const enc = READING_ENCOUNTERS[0];
  const q = enc.questions[0];

  let save = normalizePlayerSave(createEmptySaveData());
  save.profileMeta!.profileId = 'prof_imm_lifecycle';
  save.profileMeta!.createdAt = BASE_TS;
  save.progress['駅'] = createEmptyKanjiProgress('駅');

  // 1. Immediate wrong -> right during same exercise = recovered practice (never locks lifetime eligibility!)
  save = recordImmersionQuestionOutcome(save, {
    encounterId: enc.id,
    questionId: q.id,
    questionKind: q.kind,
    correct: false,
    usedEnglish: false,
    usedFurigana: false,
    audioFirst: true,
    heardAudio: true,
    transcriptRevealedBeforeAnswer: false,
    assessedWords: ['駅'],
    elapsedMs: 3000,
    now: BASE_TS,
  });
  // Single audio-first miss must NEVER double-strike Eclipse into verifiedStruggleOrigin
  assert.equal(save.progress['駅'].aura3?.eclipse.activeFailStreak, 1);
  assert.equal(save.progress['駅'].aura3?.eclipse.verifiedStruggleOrigin, false);
  assert.equal(getAttachedLedgerDrafts(save).at(-1)?.outcome, 'failed');

  save = recordImmersionQuestionOutcome(save, {
    encounterId: enc.id,
    questionId: q.id,
    questionKind: q.kind,
    correct: true,
    usedEnglish: false,
    usedFurigana: false,
    audioFirst: true,
    heardAudio: true,
    transcriptRevealedBeforeAnswer: false,
    assessedWords: ['駅'],
    elapsedMs: 3500,
    now: BASE_TS + 15_000,
  });
  const recQ = save.living?.immersionQuestions?.[`${enc.id}/${q.id}`];
  assert.equal(recQ?.attempts, 2);
  assert.equal(recQ?.cleanPasses, 0, 'Immediate correction must NOT award cleanPasses');
  assert.equal(recQ?.recoveredPasses, 1, 'Immediate correction must be tracked as recoveredPasses');
  assert.equal(recQ?.hasFailed, true);
  assert.equal(recQ?.lastOutcome, 'recovered');
  assert.equal(save.progress['駅'].aura3?.context.cleanCount ?? 0, 0, 'Recovered retry must NOT inflate Sakura/context');
  assert.equal(save.progress['駅'].aura3?.hibiki.cleanCount ?? 0, 0, 'Recovered retry must NOT inflate Hibiki');
  assert.equal(evaluateLiveKanjiAura3('駅', save.progress['駅'], BASE_TS + 15_000).tiers.hibiki, 0);
  assert.equal(getAttachedLedgerDrafts(save).at(-1)?.outcome, 'recovered');
  assert.equal(getAttachedLedgerDrafts(save).at(-1)?.tier, 'E1_SCAFFOLDED');

  // Spamming right again 5s after recovery stays practice_repeat (no recovery inflation, no mastery inflation)
  save = recordImmersionQuestionOutcome(save, {
    encounterId: enc.id,
    questionId: q.id,
    questionKind: q.kind,
    correct: true,
    usedEnglish: false,
    usedFurigana: false,
    audioFirst: true,
    heardAudio: true,
    transcriptRevealedBeforeAnswer: false,
    assessedWords: ['駅'],
    elapsedMs: 2200,
    now: BASE_TS + 20_000,
  });
  assert.equal(save.living?.immersionQuestions?.[`${enc.id}/${q.id}`]?.recoveredPasses, 1);
  assert.equal(save.living?.immersionQuestions?.[`${enc.id}/${q.id}`]?.practiceRepeats, 1);
  assert.equal(save.living?.immersionQuestions?.[`${enc.id}/${q.id}`]?.cleanPasses, 0);
  assert.equal(getAttachedLedgerDrafts(save).at(-1)?.outcome, 'exposed');

  // 2. Returning 7 days later to the previously failed item and answering right on 1st attempt -> independent recall!
  const day7 = BASE_TS + 7 * DAY_MS;
  save = recordImmersionQuestionOutcome(save, {
    encounterId: enc.id,
    questionId: q.id,
    questionKind: q.kind,
    correct: true,
    usedEnglish: false,
    usedFurigana: false,
    audioFirst: true,
    heardAudio: true,
    transcriptRevealedBeforeAnswer: false,
    assessedWords: ['駅'],
    elapsedMs: 3100,
    now: day7,
  });
  const qAfter7 = save.living?.immersionQuestions?.[`${enc.id}/${q.id}`];
  assert.equal(qAfter7?.cleanPasses, 1, '7d independent first-attempt recall must unlock mastery even after historical failure');
  assert.equal(qAfter7?.independentReviews, 1);
  assert.equal(qAfter7?.hasFailed, true, 'Historical mistake must be preserved');
  assert.equal(qAfter7?.recoveredPasses, 1, 'Historical recovery record must be preserved');
  assert.equal(qAfter7?.lastOutcome, 'clean');
  assert.equal(save.progress['駅'].aura3?.context.cleanCount, 1);
  assert.equal(save.progress['駅'].aura3?.hibiki.cleanCount, 1);
  assert.equal(save.progress['駅'].aura3?.singularity.d7Count, 1, '7d review must register in Singularity d7Count');
  assert.ok((save.progress['駅'].aura3?.singularity.maxObservedGapDays ?? 0) >= 7);
  assert.equal(getAttachedLedgerDrafts(save).at(-1)?.outcome, 'clean');
  assert.equal(getAttachedLedgerDrafts(save).at(-1)?.tier, 'E4_DELAYED_RECALL');

  // 3. Repeated submission right after answering on Day 7 (same exercise window) -> practice only, zero duplicate credit!
  for (const offsetMs of [3_000, 12_000]) {
    save = recordImmersionQuestionOutcome(save, {
      encounterId: enc.id,
      questionId: q.id,
      questionKind: q.kind,
      correct: true,
      usedEnglish: false,
      usedFurigana: false,
      audioFirst: true,
      heardAudio: true,
      transcriptRevealedBeforeAnswer: false,
      assessedWords: ['駅'],
      elapsedMs: 2800,
      now: day7 + offsetMs,
    });
  }
  assert.equal(save.living?.immersionQuestions?.[`${enc.id}/${q.id}`]?.cleanPasses, 1);
  assert.equal(save.living?.immersionQuestions?.[`${enc.id}/${q.id}`]?.independentReviews, 1);
  assert.equal(save.living?.immersionQuestions?.[`${enc.id}/${q.id}`]?.practiceRepeats, 3);
  assert.equal(save.progress['駅'].aura3?.context.cleanCount, 1, 'Same-window duplicates must NOT inflate context');
  assert.equal(save.progress['駅'].aura3?.hibiki.cleanCount, 1, 'Same-window duplicates must NOT inflate Hibiki');
  assert.equal(getAttachedLedgerDrafts(save).at(-1)?.outcome, 'exposed');

  // 4. Returning 30 days later (day37) -> advances long-term Aura 3.0 WITHOUT duplicating unique completion count!
  const day37 = day7 + 30 * DAY_MS;
  save = recordImmersionQuestionOutcome(save, {
    encounterId: enc.id,
    questionId: q.id,
    questionKind: q.kind,
    correct: true,
    usedEnglish: false,
    usedFurigana: false,
    audioFirst: true,
    heardAudio: true,
    transcriptRevealedBeforeAnswer: false,
    assessedWords: ['駅'],
    elapsedMs: 2900,
    now: day37,
  });
  const qAfter37 = save.living?.immersionQuestions?.[`${enc.id}/${q.id}`];
  assert.equal(qAfter37?.cleanPasses, 1, 'Unique question completion count must NOT duplicate on 30d review');
  assert.equal(qAfter37?.independentReviews, 2, 'Subsequent independent recall count must advance');
  assert.equal(qAfter37?.hasFailed, true);
  assert.equal(qAfter37?.recoveredPasses, 1);
  assert.equal(save.progress['駅'].aura3?.context.cleanCount, 2, 'Long-term Sakura/context advances on 30d review');
  assert.equal(save.progress['駅'].aura3?.context.distinctDayCount, 2);
  assert.ok((save.progress['駅'].aura3?.context.maxGapDays ?? 0) >= 30);
  assert.equal(save.progress['駅'].aura3?.hibiki.cleanCount, 2, 'Long-term Hibiki advances on 30d review');
  assert.equal(save.progress['駅'].aura3?.hibiki.distinctDayCount, 2);
  assert.equal(save.progress['駅'].aura3?.singularity.d30Count, 1, '30d review must register in Singularity d30Count');
  assert.ok((save.progress['駅'].aura3?.singularity.maxObservedGapDays ?? 0) >= 30);
  assert.equal(getAttachedLedgerDrafts(save).at(-1)?.outcome, 'clean');
  assert.equal(getAttachedLedgerDrafts(save).at(-1)?.tier, 'E4_DELAYED_RECALL');

  // 5. Transfer lifecycle: fail -> immediate correction (recovered) -> 7d clean (1st completion) -> immediate duplicate (practice) -> 30d clean (long-term Aura, livingRoutesCompleted stays 1!)
  save.progress['店'] = createEmptyKanjiProgress('店');
  save = recordImmersionTransferOutcome(save, {
    encounterId: enc.id,
    transferId: 'tr_lifecycle',
    passed: false,
    assisted: false,
    typedInput: true,
    assessedWords: ['店'],
    elapsedMs: 4000,
    now: BASE_TS,
  });
  save = recordImmersionTransferOutcome(save, {
    encounterId: enc.id,
    transferId: 'tr_lifecycle',
    passed: true,
    assisted: false,
    typedInput: true,
    assessedWords: ['店'],
    elapsedMs: 5000,
    now: BASE_TS + 10_000,
  });
  assert.equal(save.living?.immersionTransfers?.[`${enc.id}/tr_lifecycle`]?.cleanPasses, 0);
  assert.equal(save.living?.immersionTransfers?.[`${enc.id}/tr_lifecycle`]?.recoveredPasses, 1);
  assert.equal(save.progress['店'].livingRoutesCompleted ?? 0, 0);
  assert.equal(save.progress['店'].aura3?.mercury.cleanCount ?? 0, 0);
  assert.equal(getAttachedLedgerDrafts(save).at(-1)?.outcome, 'recovered');

  // 7 days later: clean first-attempt transfer -> unlocks unique completion & livingRoutesCompleted=1 + Singularity d7
  save = recordImmersionTransferOutcome(save, {
    encounterId: enc.id,
    transferId: 'tr_lifecycle',
    passed: true,
    assisted: false,
    typedInput: true,
    assessedWords: ['店'],
    elapsedMs: 4800,
    now: BASE_TS + 7 * DAY_MS,
  });
  assert.equal(save.living?.immersionTransfers?.[`${enc.id}/tr_lifecycle`]?.cleanPasses, 1);
  assert.equal(save.living?.immersionTransfers?.[`${enc.id}/tr_lifecycle`]?.independentReviews, 1);
  assert.equal(save.living?.immersionTransfers?.[`${enc.id}/tr_lifecycle`]?.hasFailed, true);
  assert.equal(save.living?.immersionTransfers?.[`${enc.id}/tr_lifecycle`]?.recoveredPasses, 1);
  assert.equal(save.progress['店'].livingRoutesCompleted, 1);
  assert.equal(save.progress['店'].aura3?.mercury.cleanCount, 1);
  assert.equal(save.progress['店'].aura3?.singularity.d7Count, 1);

  // Same-window duplicates on Day 7 -> practice only, zero duplicate credit
  for (const offsetMs of [4_000, 9_000]) {
    save = recordImmersionTransferOutcome(save, {
      encounterId: enc.id,
      transferId: 'tr_lifecycle',
      passed: true,
      assisted: false,
      typedInput: true,
      assessedWords: ['店'],
      elapsedMs: 4200,
      now: BASE_TS + 7 * DAY_MS + offsetMs,
    });
  }
  assert.equal(save.living?.immersionTransfers?.[`${enc.id}/tr_lifecycle`]?.practiceRepeats, 2);
  assert.equal(save.progress['店'].livingRoutesCompleted, 1);
  assert.equal(save.progress['店'].aura3?.mercury.cleanCount, 1);

  // 30 days after Day 7 (Day 37): independent review -> long-term Aura grows, livingRoutesCompleted stays 1!
  save = recordImmersionTransferOutcome(save, {
    encounterId: enc.id,
    transferId: 'tr_lifecycle',
    passed: true,
    assisted: false,
    typedInput: true,
    assessedWords: ['店'],
    elapsedMs: 4500,
    now: BASE_TS + 37 * DAY_MS,
  });
  assert.equal(save.living?.immersionTransfers?.[`${enc.id}/tr_lifecycle`]?.cleanPasses, 1);
  assert.equal(save.living?.immersionTransfers?.[`${enc.id}/tr_lifecycle`]?.independentReviews, 2);
  assert.equal(save.progress['店'].livingRoutesCompleted, 1, 'First-time livingRoutesCompleted milestone must NOT duplicate on 30d review');
  assert.equal(save.progress['店'].aura3?.mercury.cleanCount, 2, 'Long-term Mercury advances on 30d transfer review');
  assert.equal(save.progress['店'].aura3?.mercury.distinctDayCount, 2);
  assert.equal(save.progress['店'].aura3?.singularity.d30Count, 1);
  assert.equal(save.progress['店'].aura3?.quasar.unfamiliarTransferCount, 1, '30d repeat review must NOT inflate Quasar unfamiliarTransferCount');

  // 6. Legacy commit-7580d84 save (hasFailed=true, no lastOutcome) unlocks mastery on 30d later review & merges commutatively
  let legacySave = normalizePlayerSave(createEmptySaveData());
  legacySave.profileMeta!.profileId = 'prof_imm_lifecycle';
  legacySave.profileMeta!.createdAt = BASE_TS;
  legacySave.progress['駅'] = createEmptyKanjiProgress('駅');
  legacySave.living = {
    version: 1,
    serial: 1,
    items: {},
    history: [],
    immersionQuestions: {
      [`${enc.id}/q_legacy_fail`]: {
        attempts: 2,
        cleanPasses: 0,
        recoveredPasses: 1,
        hasFailed: true,
        lastSeen: BASE_TS,
      },
    },
  };
  legacySave = recordImmersionQuestionOutcome(legacySave, {
    encounterId: enc.id,
    questionId: 'q_legacy_fail',
    questionKind: q.kind,
    correct: true,
    usedEnglish: false,
    usedFurigana: false,
    assessedWords: ['駅'],
    elapsedMs: 3000,
    now: BASE_TS + 30 * DAY_MS,
  });
  const legRestored = restoreLiving(legacySave.living);
  assert.equal(legRestored?.immersionQuestions?.[`${enc.id}/q_legacy_fail`]?.cleanPasses, 1);
  assert.equal(legRestored?.immersionQuestions?.[`${enc.id}/q_legacy_fail`]?.hasFailed, true);
  assert.equal(legRestored?.immersionQuestions?.[`${enc.id}/q_legacy_fail`]?.recoveredPasses, 1);

  const makeVault = () =>
    new LifelongVault({ useBrowserIdb: false, sharedMemory: createBackingMemoryState() });
  const aA = await buildFullProfileArchive({ save, vault: makeVault() });
  const aB = await buildFullProfileArchive({ save: legacySave, vault: makeVault() });
  const ab = mergeProfileArchives(aA, aB).mergedArchive.playerSave;
  const ba = mergeProfileArchives(aB, aA).mergedArchive.playerSave;
  assert.deepEqual(ab.living?.immersionQuestions, ba.living?.immersionQuestions);
  assert.deepEqual(ab.living?.immersionTransfers, ba.living?.immersionTransfers);
});
