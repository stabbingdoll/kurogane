import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ALL_KANJI, KANJI_BY_CHAR } from '../data/kanjiCatalog';
import { buildAiriGroundTruthContext } from './airiFormula';
import { composeCardOpeningSpeech } from './airi/airiAgentEngine';
import {
  buildFudePronunciationTargets,
  resolveKanjiKunAudioText,
} from './fudePronunciationDrill';
import {
  buildBroadHiraganaHook,
  buildEnglishRemainingUsageNote,
  evaluateKanjiFacetProfile,
} from './kanjiFacetTracker';
import {
  buildKanjiNuanceGuide,
  formatMode1TileLabel,
} from './kanjiNuanceEngine';
import {
  evaluateDrawnStroke,
  sampleKanjiVgStroke,
  type StrokePoint,
} from './kanjiStrokeEngine';
import {
  buildOpenRecallRoundTarget,
  evaluateActiveRecallSubmission,
  evaluateOpenRecallSubmission,
  OPEN_RECALL_DIVERSITY_BONUS_POINTS,
  planMode1QuestionFormat,
  planMode1SessionFormats,
} from './mode1ActiveRecall';
import {
  computeLedgerEventDailyExp,
  evaluateDailyRituals,
} from './ritualEngine';
import { applyActiveRecallOutcome, createEmptySaveData, normalizeKanjiProgress } from './storage';
import { buildAiriWeeklyLearningReport } from './weeklyReportEngine';
import type { KanjiProgress } from '../types/kanji';
import type { LedgerEventV2 } from '../types/lifelongProfile';
import { computeStudyDayKey, DEFAULT_ROLLOVER_HOUR, getLocalTzOffsetMin } from './hlcClock';

const KANJIVG_DATA = JSON.parse(
  readFileSync('public/data/kanjivg-strokes.json', 'utf8')
) as Record<string, string[]>;

function makeSyntheticEvent(overrides: Partial<LedgerEventV2>): LedgerEventV2 {
  const ts = overrides.ts ?? Date.now();
  const studyDay =
    overrides.studyDay ?? computeStudyDayKey(ts, getLocalTzOffsetMin(ts), DEFAULT_ROLLOVER_HOUR);
  return {
    v: 2,
    eventUid: `ev_${Math.random().toString(36).slice(2)}`,
    deviceId: 'test_dev',
    deviceSeq: 1,
    sessionId: 'sess_1',
    attemptIndexInSession: 0,
    attemptNumberOnItem: 1,
    ts,
    hlc: `${String(ts).padStart(15, '0')}:00001:test_dev`,
    tzMin: getLocalTzOffsetMin(ts),
    studyDay,
    arena: 'mode1_forge',
    contentRevision: 1,
    engineVersion: 'kurogane-cog@2.2',
    hypothesisVersion: 'hyp-hyperbolic-w1-bounded@1',
    modality: 'mcq_k',
    tier: 'E2_RECOGNITION',
    outcome: 'clean',
    wrongAttempts: 0,
    aidsUsed: [],
    primaryUri: 'kanji:水',
    skillUris: ['kanji:水'],
    facets: [{ facet: 'reading', uri: 'kanji:水' }],
    activeMs: 5000,
    elapsedMs: 5000,
    timingProvenance: 'measured_fg',
    ...overrides,
  };
}

test('Betterment 2.0 #01 & #08: Contextual nuance & On/Kun clarity on 不, 員, and full 2,227 catalog', () => {
  const fu = KANJI_BY_CHAR['不'];
  assert.ok(fu, '不 exists in catalog');
  const fuGuide = buildKanjiNuanceGuide(fu);
  assert.match(fuGuide.teacherNote, /compound/i);
  assert.match(fuGuide.teacherNote, /ふ/);
  assert.match(fuGuide.teacherNote, /ぶ/);
  assert.ok(fuGuide.cautionNote, '不 includes explicit caution about outside-Joyo 〜ず');
  assert.match(fuGuide.cautionNote!, /ず/);
  assert.match(fuGuide.cautionNote!, /ない/);
  assert.ok(
    fuGuide.highlightExamples.some((e) => e.word === '不可能' && e.reading === 'ふかのう'),
    '不 highlights 不可能 (ふかのう)'
  );
  assert.ok(
    fuGuide.highlightExamples.some((e) => e.word === '不器用' && e.reading === 'ぶきよう'),
    '不 highlights 不器用 (ぶきよう)'
  );
  const fuZu = fuGuide.kunReadings.find((r) => r.reading === 'ず');
  if (fuZu) {
    assert.equal(fuZu.isRareOrHyogai, true, '不 kun reading ず is marked outside-Joyo / rare');
  }

  const inKanji = KANJI_BY_CHAR['員'];
  assert.ok(inKanji, '員 exists in catalog');
  const inGuide = buildKanjiNuanceGuide(inKanji);
  const inOn = inGuide.onReadings.find((r) => r.reading === 'いん');
  assert.ok(inOn, '員 separates いん into On group');
  assert.equal(inOn!.isRareOrHyogai, false);
  const inKun = inGuide.kunReadings.find((r) => r.reading === 'かず');
  if (inKun) {
    assert.equal(inKun.isRareOrHyogai, true, '員 rare kun かず is explicitly flagged');
  }

  // Sweep ALL 2,227 kanji: non-empty teacherNote, headline, zero em-dashes
  for (const k of ALL_KANJI) {
    const g = buildKanjiNuanceGuide(k);
    assert.ok(g.teacherNote.length >= 20, `${k.char} has meaningful teacherNote`);
    assert.ok(!g.teacherNote.includes('—'), `${k.char} teacherNote has zero em-dashes`);
    assert.ok(!g.headline.includes('—'), `${k.char} headline has zero em-dashes`);
  }
});

test('Betterment 2.0 #03: Fude pronunciation targets supply authentic written anchors for every target on 好', () => {
  const suki = KANJI_BY_CHAR['好'];
  assert.ok(suki);
  const targets = buildFudePronunciationTargets(suki);
  assert.ok(targets.length >= 4, `好 exposes all actual pronunciation targets (got ${targets.length})`);
  for (const t of targets) {
    assert.ok(t.writtenAnchor.length >= 1, `target ${t.id} has writtenAnchor`);
    assert.ok(t.anchorReading.length >= 1, `target ${t.id} has anchorReading`);
    assert.ok(t.anchorEnglish.length >= 1, `target ${t.id} has anchorEnglish`);
  }
  const hasKou = targets.some((t) => t.kind === 'on' && t.kana === 'こう');
  assert.equal(hasKou, true, '好 includes on reading こう with written usage anchor');
});

test('Betterment 2.0 #04: Fude kanji Listen button resolves actual kun reading (前 -> まえ), never example word (名前 -> なまえ)', () => {
  const mae = KANJI_BY_CHAR['前'];
  assert.ok(mae);
  const audioMae = resolveKanjiKunAudioText(mae);
  assert.equal(audioMae, 'まえ', '前 kanji-level speaker must play まえ, NOT なまえ');

  const suki = KANJI_BY_CHAR['好'];
  assert.ok(suki);
  const audioSuki = resolveKanjiKunAudioText(suki);
  assert.ok(
    ['すき', 'このむ', 'すく', 'よい', 'い'].includes(audioSuki),
    `好 speaker resolves kun reading (got ${audioSuki}), never だいすき`
  );
  assert.notEqual(audioSuki, 'だいすき');

  // Kanji with no everyday kun falls back to valid on reading (never borrowing an example compound!)
  const inKanji = KANJI_BY_CHAR['員'];
  assert.ok(inKanji);
  const audioIn = resolveKanjiKunAudioText(inKanji);
  assert.ok(['いん', 'かず'].includes(audioIn), `員 resolves valid kanji reading (got ${audioIn})`);
});

test('Betterment 2.0 #05 & #07: Typing Bar 2.0 is Japanese-only open recall with optional diversity bonus and shared-reading ambiguity guard', () => {
  const sei = KANJI_BY_CHAR['生'];
  assert.ok(sei);

  // 1. Planner NEVER schedules English-meaning typing across ANY track or difficulty
  const knownProg: KanjiProgress = {
    ...normalizeKanjiProgress('生'),
    seenCount: 6,
    correctCount: 5,
    wrongCount: 0,
    skipCount: 0,
    lastSeenAt: Date.now() - 86_400_000 * 2,
    masteredMeanings: ['life', 'birth'],
    masteredReadings: ['いきる'],
    typedReadings: ['いきる'],
    typedWordIds: [],
    kanjiXp: 200,
    forgePerfectEntries: 1,
    targetHistory: {
      '生:kun:いきる': {
        targetId: '生:kun:いきる',
        kind: 'reading',
        attempts: 3,
        recognitionPasses: 2,
        independentRecallPasses: 1,
        misses: 0,
        lastSeenAt: Date.now() - 86_400_000 * 2,
        lastCleanAt: Date.now() - 86_400_000 * 2,
      },
      '生:kun:うまれる': {
        targetId: '生:kun:うまれる',
        kind: 'reading',
        attempts: 2,
        recognitionPasses: 0,
        independentRecallPasses: 0,
        misses: 2,
        lastSeenAt: Date.now() - 86_400_000 * 2,
        lastCleanAt: 0,
      },
    },
  };

  for (const track of ['english', 'hiragana', 'dual'] as const) {
    for (const diff of ['guided', 'adaptive', 'hard'] as const) {
      const planned = planMode1SessionFormats({
        queue: [KANJI_BY_CHAR['水'], sei, KANJI_BY_CHAR['回'], KANJI_BY_CHAR['空']],
        progressMap: { 生: knownProg },
        answerTrack: track,
        difficulty: diff,
        selectAllEnabled: true,
        choiceCount: 8,
      });
      for (const slot of planned) {
        if (slot.variant === 'active-recall') {
          assert.notEqual(
            slot.activeRecallTarget?.kind,
            'meaning',
            `Never schedule English typing (${track}/${diff})`
          );
          assert.equal(slot.activeRecallTarget?.openRecallMode, true);
        }
      }
    }
  }

  // 2. Open Recall selects the missed/weaker reading (うまれる) as optional bonus target!
  const openTarget = buildOpenRecallRoundTarget(sei, knownProg);
  assert.ok(openTarget && openTarget.openRecallMode);
  assert.equal(openTarget!.bonusTarget?.expectedKana, 'うまれる');

  // 3. Rejects English input ("life") & bare kanji copy ("生")!
  const engRes = evaluateOpenRecallSubmission({ rawInput: 'life', kanji: sei, target: openTarget! });
  assert.equal(engRes.accepted, false, 'English input must be rejected in Typing Bar 2.0');
  const bareCopy = evaluateOpenRecallSubmission({ rawInput: '生', kanji: sei, target: openTarget! });
  assert.equal(bareCopy.accepted, false, 'Copying bare featured kanji must be rejected');

  // 4. Familiar valid Japanese reading ("いきる") passes cleanly WITHOUT bonus!
  const familiarRes = evaluateActiveRecallSubmission({ rawInput: 'いきる', kanji: sei, target: openTarget! });
  assert.equal(familiarRes.accepted, true);
  assert.equal(familiarRes.bonusAwarded, false);
  assert.equal(familiarRes.resolvedForm, 'いきる');

  // 5. Recalling the targeted weaker association ("うまれる" or "生まれる") earns the Diversity Bonus!
  const bonusRes = evaluateOpenRecallSubmission({ rawInput: 'うまれる', kanji: sei, target: openTarget! });
  assert.equal(bonusRes.accepted, true);
  assert.equal(bonusRes.bonusAwarded, true);
  assert.equal(bonusRes.bonusPoints, OPEN_RECALL_DIVERSITY_BONUS_POINTS);
  assert.equal(bonusRes.resolvedForm, 'うまれる');

  // 6. Valid real Japanese word ("生活") also passes and credits `kind: 'word'` accurately!
  const wordRes = evaluateOpenRecallSubmission({ rawInput: '生活', kanji: sei, target: openTarget! });
  assert.equal(wordRes.accepted, true);
  assert.equal(wordRes.resolvedKind, 'word');
  assert.equal(wordRes.resolvedForm, '生活');

  // 7. Owner Jan 1 clarification: shared reading covering multiple meanings (日: ひ for day/sun)
  //    accepts for normal completion WITHOUT awarding an unverifiable meaning-specific bonus!
  const hi = KANJI_BY_CHAR['日'];
  assert.ok(hi);
  const hiTarget = buildOpenRecallRoundTarget(hi, undefined);
  assert.ok(hiTarget);
  const forcedAmbiguousTarget = {
    ...hiTarget!,
    bonusTarget: {
      targetId: '日:kun:ひ',
      kind: 'reading' as const,
      expectedKana: 'ひ',
      readingKind: 'kun' as const,
      meaningCue: 'sun',
      airiHint: 'Optional bonus for the sun sense.',
      isAmbiguousWithOtherSenses: true,
    },
  };
  const hiRes = evaluateOpenRecallSubmission({
    rawInput: 'ひ',
    kanji: hi,
    target: forcedAmbiguousTarget,
  });
  assert.equal(hiRes.accepted, true, 'Shared reading still clears round normally');
  assert.equal(hiRes.bonusAwarded, false, 'Unverifiable shared reading does NOT award meaning-specific bonus');
  assert.equal(hiRes.bonusSkippedReason, 'ambiguous_shared_reading');

  // 8. AI.RI opening speech on Typing Bar 2.0 hints toward optional bonus WITHOUT leaking the Japanese answer!
  const gt = buildAiriGroundTruthContext({
    kanji: sei,
    progress: knownProg,
    promptType: 'hiragana',
    questionVariant: 'active-recall',
    activeRecallTarget: openTarget,
    choices: [],
    targetMeanings: ['うまれる'],
    lockedCorrectMulti: [],
    wrongChoices: [],
    eliminatedChoices: [],
    hintsRevealed: 0,
    attemptsLeft: 3,
    maxAttempts: 3,
    liveCombo: 1,
    lossStreak: 0,
    sessionEarlierChars: ['水'],
    cardIndex: 1,
    totalCards: 5,
  });
  const opening = composeCardOpeningSpeech(gt);
  assert.ok(!opening.enBody.includes('うまれる'), 'AI.RI bonus hint must NEVER leak Japanese answer');
  assert.ok(!opening.enBody.toLowerCase().includes('umareru'), 'AI.RI bonus hint must NEVER leak romaji answer');

  // 9. Persistence credits exact submitted association & diversity bonus XP cleanly
  const baseSave = createEmptySaveData();
  const afterWord = applyActiveRecallOutcome(baseSave, {
    target: openTarget!,
    clean: true,
    wrongAttempts: 0,
    elapsedMs: 3200,
    resolvedTargetId: wordRes.resolvedTargetId,
    resolvedForm: wordRes.resolvedForm,
    resolvedKind: wordRes.resolvedKind,
    bonusAwarded: false,
    attemptId: 'att_word_1',
  });
  assert.ok(afterWord.progress['生']?.typedWordIds.includes('生活'));
  const afterBonus = applyActiveRecallOutcome(baseSave, {
    target: openTarget!,
    clean: true,
    wrongAttempts: 0,
    elapsedMs: 3200,
    resolvedTargetId: bonusRes.resolvedTargetId,
    resolvedForm: bonusRes.resolvedForm,
    resolvedKind: bonusRes.resolvedKind,
    bonusAwarded: true,
    attemptId: 'att_bonus_1',
  });
  assert.ok(afterBonus.totalXp > afterWord.totalXp, 'Diversity bonus awards extra XP');
});

test('Betterment 2.0 #06: Sense Map hints are concise, scannable, and free of long text walls', () => {
  const han = KANJI_BY_CHAR['半'];
  assert.ok(han);
  const enNote = buildEnglishRemainingUsageNote({
    kanji: han,
    focusMeaning: han.meaning,
  });
  assert.ok(
    enNote.summarySentence.length <= 165,
    `半 Sense Map should be concise (got ${enNote.summarySentence.length} chars): ${enNote.summarySentence}`
  );
  assert.ok(!/average Japanese speaker/i.test(enNote.summarySentence), 'No verbose generic filler');
  assert.match(enNote.summarySentence, /Quantity \/ proportion/i);

  const facet = evaluateKanjiFacetProfile(han, undefined);
  const hiraHook = buildBroadHiraganaHook({
    kanji: han,
    facet,
    lockedTargets: [],
    remainingTargets: ['はん'],
    metaMap: {
      はん: {
        hiragana: 'はん',
        canonicalKey: 'はん',
        kind: 'on',
        meaningGloss: 'half',
      },
    },
  });
  assert.ok(hiraHook.length <= 160, `Hiragana Meaning Hook stays concise (${hiraHook.length} chars)`);
});

test('Betterment 2.0 #09: Flexible Daily EXP & Weekly Meter calibration across beginner and high-difficulty paths', () => {
  const now = Date.now();
  const baseSave = createEmptySaveData();

  // E0 exposure awards strictly 0 Daily EXP
  const expEv = makeSyntheticEvent({ ts: now, tier: 'E0_EXPOSURE', outcome: 'exposed' });
  assert.equal(computeLedgerEventDailyExp(expEv), 0);

  // Harder challenges earn more Daily EXP per item than beginner Mode 1 MCQ
  const mode1McqEv = makeSyntheticEvent({ ts: now, arena: 'mode1_forge', tier: 'E2_RECOGNITION', outcome: 'clean' });
  const fudeBlindEv = makeSyntheticEvent({ ts: now, arena: 'mode4_fude', tier: 'E3_PRODUCTION', outcome: 'clean' });
  const kiwamiEv = makeSyntheticEvent({ ts: now, arena: 'mode3_kiwami', tier: 'E4_DELAYED_RECALL', outcome: 'clean' });
  assert.ok(computeLedgerEventDailyExp(fudeBlindEv) > computeLedgerEventDailyExp(mode1McqEv));
  assert.ok(computeLedgerEventDailyExp(kiwamiEv) > computeLedgerEventDailyExp(mode1McqEv));

  // Beginner can comfortably reach 100% Daily EXP (~24 Mode 1 cards ≈ 15 min) without advanced immersion!
  const beginnerEvents = Array.from({ length: 24 }, (_, i) =>
    makeSyntheticEvent({
      ts: now - i * 1000,
      arena: 'mode1_forge',
      tier: 'E2_RECOGNITION',
      outcome: 'clean',
    })
  );
  const beginnerSnap = evaluateDailyRituals(baseSave, beginnerEvents, now);
  assert.equal(beginnerSnap.dailyGoalComplete, true, 'Beginner Mode 1 study reaches 100% Daily Goal');
  assert.equal(beginnerSnap.dailyExpPct, 100);
  assert.ok(beginnerSnap.todayActivityFeed.length >= 1);
  assert.ok(
    beginnerSnap.activityOptions.some((o) => o.beginnerFriendly),
    'Beginner-friendly activity options offered'
  );
  assert.ok(
    !beginnerSnap.activityOptions.some((o) => o.id === 'opt_living_immersion'),
    'Fresh beginner is NOT pushed into advanced immersion'
  );

  // High-challenge Fude Blind Exam fills Daily EXP meter faster (~7 blind kanji -> 100%!)
  const blindEvents = Array.from({ length: 7 }, (_, i) =>
    makeSyntheticEvent({
      ts: now - i * 1000,
      arena: 'mode4_fude',
      tier: 'E3_PRODUCTION',
      outcome: 'clean',
    })
  );
  const blindSnap = evaluateDailyRituals(baseSave, blindEvents, now);
  assert.equal(blindSnap.dailyGoalComplete, true, '7 Blind Fude kanji fill the Daily EXP meter faster');

  // Weekly Meter advances across multiple active days & daily goal completions
  const multiDayEvents: LedgerEventV2[] = [];
  for (let d = 0; d < 4; d++) {
    const dayTs = now - d * 86_400_000;
    for (let i = 0; i < 8; i++) {
      multiDayEvents.push(
        makeSyntheticEvent({
          ts: dayTs - i * 1000,
          arena: 'mode4_fude',
          tier: 'E3_PRODUCTION',
          outcome: 'clean',
        })
      );
    }
  }
  const weekSnap = evaluateDailyRituals(baseSave, multiDayEvents, now);
  assert.ok(weekSnap.weeklyPct >= 70, `Multi-day daily completions advance Weekly Meter (got ${weekSnap.weeklyPct}%)`);
  assert.equal(weekSnap.weekDaysBreakdown.length, 7);
});

test('Betterment 2.0 #10: Fude-native recognizer handles all 4 strictness modes, auto-tidies Guided/Ghost ONLY, and blocks cheats', () => {
  const paths = KANJIVG_DATA['日'];
  assert.ok(paths && paths.length === 4);

  const s0 = sampleKanjiVgStroke(paths[0], 32);
  const wobbly0: StrokePoint[] = s0.map((p, j) => ({
    x: p.x + 2 * Math.sin(j * Math.PI / 8),
    y: p.y + 2 * Math.cos(j * Math.PI / 8),
  }));

  // 1. Auto-tidy ONLY in Guided & Ghost; Blind & Start-Dot MUST preserve raw drawn ink (tidiedPoints === undefined)
  const guidedRes = evaluateDrawnStroke({ userPoints: wobbly0, kanjiPaths: paths, expectedIndex: 0, strictness: 'guided' });
  const ghostRes = evaluateDrawnStroke({ userPoints: wobbly0, kanjiPaths: paths, expectedIndex: 0, strictness: 'ghost' });
  const startDotRes = evaluateDrawnStroke({ userPoints: wobbly0, kanjiPaths: paths, expectedIndex: 0, strictness: 'start_dot' });
  const blindRes = evaluateDrawnStroke({ userPoints: wobbly0, kanjiPaths: paths, expectedIndex: 0, strictness: 'blind' });

  assert.equal(guidedRes.accepted, true);
  assert.equal(ghostRes.accepted, true);
  assert.equal(startDotRes.accepted, true);
  assert.equal(blindRes.accepted, true);
  assert.ok(guidedRes.tidiedPoints && guidedRes.tidiedPoints.length >= 16, 'Guided returns auto-tidied stroke');
  assert.ok(ghostRes.tidiedPoints && ghostRes.tidiedPoints.length >= 16, 'Ghost returns auto-tidied stroke');
  assert.equal(startDotRes.tidiedPoints, undefined, 'Start-dot preserves raw ink');
  assert.equal(blindRes.tidiedPoints, undefined, 'Blind preserves exact learner handwriting');

  // 2. Half-drawn stroke rejected across ALL 4 modes
  const half0 = s0.slice(8, 24);
  for (const mode of ['guided', 'ghost', 'start_dot', 'blind'] as const) {
    const halfRes = evaluateDrawnStroke({ userPoints: half0, kanjiPaths: paths, expectedIndex: 0, strictness: mode });
    assert.equal(halfRes.accepted, false, `Half-drawn stroke rejected in ${mode}`);
  }

  // 3. Backwards, wrong-order, and flattened L-corner strokes rejected!
  const backRes = evaluateDrawnStroke({ userPoints: [...s0].reverse(), kanjiPaths: paths, expectedIndex: 0, strictness: 'blind' });
  assert.equal(backRes.accepted, false);
  assert.equal(backRes.status, 'backwards');

  const s3 = sampleKanjiVgStroke(paths[3], 32);
  const orderRes = evaluateDrawnStroke({ userPoints: s3, kanjiPaths: paths, expectedIndex: 0, strictness: 'blind' });
  assert.equal(orderRes.accepted, false);
  assert.equal(orderRes.status, 'wrong_order');

  // Stroke #2 of 日 is a sharp 折れ L-corner: drawing a flat straight diagonal from start to end must fail!
  const s1 = sampleKanjiVgStroke(paths[1], 32);
  const flatDiag: StrokePoint[] = Array.from({ length: 32 }, (_, i) => {
    const t = i / 31;
    return {
      x: s1[0].x + (s1[31].x - s1[0].x) * t,
      y: s1[0].y + (s1[31].y - s1[0].y) * t,
    };
  });
  const flatRes = evaluateDrawnStroke({
    userPoints: flatDiag,
    kanjiPaths: paths,
    expectedIndex: 1,
    strictness: 'blind',
    priorAcceptedStrokes: [s0],
  });
  assert.equal(flatRes.accepted, false, 'Straight diagonal cheat on 折れ L-corner must be rejected');
});

test('Betterment 2.0 #12: Mode 1 answer tiles format English in sentence case while preserving Japanese', () => {
  assert.equal(formatMode1TileLabel('DIAGRAM', false), 'Diagram');
  assert.equal(formatMode1TileLabel('FOND OF', false), 'Fond of');
  assert.equal(formatMode1TileLabel('SEVEN-DAY CYCLE', false), 'Seven-day cycle');
  assert.equal(formatMode1TileLabel('まえ', true), 'まえ');
  assert.equal(formatMode1TileLabel('ふかのう', true), 'ふかのう');
});

test('Betterment 2.0 #13: AI.RI Weekly Learning Report reviews every practiced kanji & word honestly with zero prerequisites', () => {
  const now = Date.now();
  const save = createEmptySaveData();

  // Works cleanly with 0 Weekly Synthesis / 0 Weekly EXP (no lock prerequisites!)
  const emptyReport = buildAiriWeeklyLearningReport(save, [], now);
  assert.equal(emptyReport.hasAnyActivity, false);
  assert.equal(emptyReport.kanjiReviews.length, 0);
  assert.ok(emptyReport.airiEnSummary.length > 20);

  // Populated week with clean, missed, and exposure-only kanji & words
  const events: LedgerEventV2[] = [
    makeSyntheticEvent({ ts: now - 3600_000, primaryUri: 'kanji:水', skillUris: ['kanji:水'], outcome: 'clean' }),
    makeSyntheticEvent({ ts: now - 3500_000, primaryUri: 'kanji:水', skillUris: ['kanji:水'], arena: 'mode4_fude', tier: 'E3_PRODUCTION', outcome: 'clean' }),
    makeSyntheticEvent({ ts: now - 3400_000, primaryUri: 'kanji:不', skillUris: ['kanji:不'], outcome: 'failed' }),
    makeSyntheticEvent({ ts: now - 3300_000, primaryUri: 'kanji:不', skillUris: ['kanji:不'], outcome: 'failed' }),
    makeSyntheticEvent({ ts: now - 3200_000, primaryUri: 'kanji:半', skillUris: ['kanji:半'], tier: 'E0_EXPOSURE', outcome: 'exposed' }),
    makeSyntheticEvent({ ts: now - 3100_000, primaryUri: 'word:不可能', skillUris: ['word:不可能', 'kanji:不'], arena: 'field_archive', outcome: 'clean' }),
    makeSyntheticEvent({ ts: now - 3000_000, primaryUri: 'word:水曜日', skillUris: ['word:水曜日', 'kanji:水'], arena: 'mode1_golden_recall', tier: 'E3_PRODUCTION', outcome: 'clean' }),
  ];

  const report = buildAiriWeeklyLearningReport(save, events, now);
  assert.equal(report.hasAnyActivity, true);
  assert.equal(report.dailySeries.length, 7);

  // Every practiced kanji appears with its own individual AI.RI comment!
  const kMizu = report.kanjiReviews.find((k) => k.char === '水');
  const kFu = report.kanjiReviews.find((k) => k.char === '不');
  const kHan = report.kanjiReviews.find((k) => k.char === '半');
  assert.ok(kMizu && kFu && kHan, 'All 3 practiced kanji appear in weekly showcase');
  assert.ok(kMizu!.airiComment.includes('水'));
  assert.equal(kFu!.status, 'needs_focus', 'Repeatedly missed kanji flagged as needs_focus');
  assert.equal(kHan!.status, 'exposure_only', 'Exposure-only kanji is NEVER presented as verified mastery');

  // Every practiced word appears with its own individual AI.RI comment!
  const wFukanou = report.wordReviews.find((w) => w.surface === '不可能');
  const wSuiyoubi = report.wordReviews.find((w) => w.surface === '水曜日');
  assert.ok(wFukanou && wSuiyoubi, 'All practiced words appear in weekly report');
  assert.ok(wFukanou!.airiComment.length > 15);
  assert.equal(wSuiyoubi!.reading, 'すいようび');
});
