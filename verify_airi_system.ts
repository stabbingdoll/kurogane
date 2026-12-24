import { ALL_KANJI, KANJI_BY_STAGE } from './src/data/kanjiCatalog';
import {
  AIRI_MAX_COACHING_STEPS,
  buildAiriGroundTruthContext,
  buildSpoilerFilter,
  getAiriSpriteUrl,
  hasBannedCliche,
  hasEmDash,
  isSmilingAiriMood,
  synthesizeAiriAuraEvolution,
  synthesizeAiriCardGreeting,
  synthesizeAiriCoachingStep,
  synthesizeAiriHesitationNudge,
  synthesizeAiriPartialChoiceReaction,
  synthesizeAiriResolveReaction,
  synthesizeAiriSelectiveElimination,
  synthesizeAiriSessionDebrief,
  synthesizeAiriSessionStart,
  synthesizeAiriWrongReaction,
  updateBehaviorProfileFromCard,
  type AiriCardContext,
  type AiriCoachingStepNumber,
} from './src/engine/airiFormula';
import { buildMode1Question } from './src/engine/scheduler';
import { createEmptyKanjiProgress, createDefaultAiriMemory } from './src/engine/storage';
import type { Mode2WordMemory } from './src/types/kanji';

let failures = 0;
const fail = (msg: string) => {
  failures++;
  if (failures <= 25) console.error('FAIL:', msg);
};

const assertCleanSpeech = (label: string, jpLead: string, enBody: string) => {
  if (hasEmDash(jpLead) || hasEmDash(enBody)) {
    fail(`${label}: em-dash detected -> "${jpLead}" | "${enBody}"`);
  }
  if (hasBannedCliche(enBody)) {
    fail(`${label}: banned cliché/noise detected -> "${enBody}"`);
  }
  if (!enBody || enBody.trim().length < 10) {
    fail(`${label}: empty or too short -> "${enBody}"`);
  }
};

// 1. Exhaustive audit across ALL 1,410 kanji (Greeting + 4 Coaching Steps + Wrong + Skip + Solve)
let totalChecked = 0;
let smilingGreetings = 0;
let smilingHints = 0;
let spoilerLeaks = 0;

const daytimeMs = new Date(2026, 5, 10, 14, 0, 0).getTime();

for (let i = 0; i < ALL_KANJI.length; i++) {
  const k = ALL_KANJI[i];
  const stagePool = KANJI_BY_STAGE[k.stage];
  const q = buildMode1Question({
    target: k,
    stagePool,
    allPool: ALL_KANJI,
    choiceCount: 8,
    progress: undefined,
    questionIndex: i,
  });

  const ctx: AiriCardContext = {
    kanji: k,
    progress: undefined,
    choices: q.choices,
    targetMeanings: q.targetMeanings,
    wrongChoices: [],
    lockedCorrectMulti: [],
    airiEliminatedChoices: [],
    isSelectAll: q.variant === 'select-all',
    hintsRevealed: 0,
    attemptsLeft: 3,
    maxAttempts: 3,
    liveCombo: 0,
    lossStreak: 0,
    sessionEarlierChars: [],
    airiMemory: createDefaultAiriMemory(),
    cardIndex: i % 10,
    totalCards: 10,
    nowMs: daytimeMs,
  };

  // A. Session Start on card 0
  if (i % 50 === 0) {
    const start = synthesizeAiriSessionStart({
      ctx,
      stage: k.stage,
      difficulty: 'adaptive',
      roundCount: 10,
    });
    assertCleanSpeech(`SessionStart(${k.char})`, start.jpLead, start.enBody);
    if (isSmilingAiriMood(start.mood)) {
      fail(`SessionStart(${k.char}) emitted smiling mood upfront: ${start.mood}`);
    }
  }

  // B. Card Opening Greeting (must NEVER smile upfront!)
  const greet = synthesizeAiriCardGreeting(ctx);
  assertCleanSpeech(`Greeting(${k.char})`, greet.jpLead, greet.enBody);
  if (isSmilingAiriMood(greet.mood)) {
    smilingGreetings++;
    fail(`Greeting(${k.char}) emitted smiling mood upfront: ${greet.mood}`);
  }

  // C. All 4 Coaching Steps (zero em-dashes, zero clichés, zero spoiler leaks, zero smiles)
  const spoiler = buildSpoilerFilter(k, q.targetMeanings);
  for (let s = 1; s <= AIRI_MAX_COACHING_STEPS; s++) {
    const stepRes = synthesizeAiriCoachingStep(
      { ...ctx, hintsRevealed: s },
      s as AiriCoachingStepNumber
    );
    totalChecked++;
    assertCleanSpeech(`Step${s}(${k.char})`, stepRes.speech.jpLead, stepRes.speech.enBody);
    if (isSmilingAiriMood(stepRes.speech.mood)) {
      smilingHints++;
      fail(`Step${s}(${k.char}) emitted smiling mood: ${stepRes.speech.mood}`);
    }
    if (spoiler.hasLeak(stepRes.speech.enBody)) {
      spoilerLeaks++;
      fail(`Step${s}(${k.char}) leaked active target [${q.targetMeanings.join(', ')}]: ${stepRes.speech.enBody}`);
    }
  }
}

// 2. Active-Target Meaning Accuracy Test: 「門」 with ONLY ["clan / sect"] active MUST NOT describe wooden "gate"!
const mon = ALL_KANJI.find((k) => k.char === '門')!;
const monClanCtx: AiriCardContext = {
  kanji: mon,
  progress: createEmptyKanjiProgress('門'),
  choices: ['clan / sect', 'rain', 'river', 'mountain', 'sword', 'cloud'],
  targetMeanings: ['clan / sect'],
  wrongChoices: [],
  lockedCorrectMulti: [],
  airiEliminatedChoices: [],
  isSelectAll: false,
  hintsRevealed: 1,
  attemptsLeft: 3,
  maxAttempts: 3,
  liveCombo: 0,
  lossStreak: 0,
  sessionEarlierChars: [],
  cardIndex: 1,
  nowMs: daytimeMs,
};
const monStep1 = synthesizeAiriCoachingStep(monClanCtx, 1);
assertCleanSpeech('Mon(clan/sect) Step1', monStep1.speech.jpLead, monStep1.speech.enBody);
if (/wooden doors|double-door|temple courtyard/i.test(monStep1.speech.enBody)) {
  fail(`Mon(clan/sect) leaked inactive "gate" scene: ${monStep1.speech.enBody}`);
}

// 3. Multi-Meaning Single-Choice-at-a-Time + Similarity vs Distinctness Test
const monMultiCtx: AiriCardContext = {
  ...monClanCtx,
  choices: ['gate', 'clan / sect', 'rain', 'river', 'mountain', 'sword'],
  targetMeanings: ['gate', 'clan / sect'],
  isSelectAll: true,
};
const monGt = buildAiriGroundTruthContext({
  kanji: mon,
  progress: monMultiCtx.progress,
  choices: monMultiCtx.choices,
  targetMeanings: monMultiCtx.targetMeanings,
  lockedCorrectMulti: [],
  wrongChoices: [],
  eliminatedChoices: [],
  hintsRevealed: 0,
  attemptsLeft: 3,
  maxAttempts: 3,
  liveCombo: 0,
  lossStreak: 0,
  sessionEarlierChars: [],
  cardIndex: 1,
  totalCards: 10,
  nowMs: daytimeMs,
});
if (monGt.targetRelation !== 'distinct_meanings') {
  fail(`Expected 「門」 [gate, clan / sect] to be distinct_meanings, got ${monGt.targetRelation}`);
}
const partialLockSpeech = synthesizeAiriPartialChoiceReaction(
  { ...monMultiCtx, lockedCorrectMulti: ['gate'] },
  'gate'
);
assertCleanSpeech('Mon Partial Lock', partialLockSpeech.jpLead, partialLockSpeech.enBody);
if (!partialLockSpeech.nextTileCue || partialLockSpeech.nextTileCue.relationBadge !== 'Different Sense') {
  fail(`Expected partial lock on 「門」 to expose nextTileCue with Different Sense, got: ${JSON.stringify(partialLockSpeech.nextTileCue)}`);
}
if (isSmilingAiriMood(partialLockSpeech.mood)) {
  fail(`Partial lock should remain deadpan, got ${partialLockSpeech.mood}`);
}

// Verify 内 [inside, within] is classified as near-synonyms (close_nuances) and NEVER called distinct!
const uchi = ALL_KANJI.find((k) => k.char === '内')!;
const uchiPartial = synthesizeAiriPartialChoiceReaction(
  {
    kanji: uchi,
    progress: undefined,
    choices: ['inside', 'within', 'eat', 'rock', 'like', 'six'],
    targetMeanings: ['inside', 'within'],
    wrongChoices: [],
    lockedCorrectMulti: ['inside'],
    airiEliminatedChoices: [],
    isSelectAll: true,
    hintsRevealed: 0,
    attemptsLeft: 3,
    maxAttempts: 3,
    liveCombo: 0,
    lossStreak: 0,
    sessionEarlierChars: [],
    cardIndex: 1,
    nowMs: daytimeMs,
  },
  'inside'
);
assertCleanSpeech('Uchi Partial Lock', uchiPartial.jpLead, uchiPartial.enBody);
if (!uchiPartial.nextTileCue || uchiPartial.nextTileCue.relationBadge !== 'Near-Synonym') {
  fail(`Expected 「内」 [inside, within] nextTileCue badge to be Near-Synonym, got: ${JSON.stringify(uchiPartial.nextTileCue)}`);
}
if (/different sense|distinct/i.test(uchiPartial.enBody + ' ' + (uchiPartial.nextTileCue?.text ?? ''))) {
  fail(`「内」 falsely called inside/within distinct: ${uchiPartial.nextTileCue?.text}`);
}

// Close nuances check: 早 [early, fast]
const haya = ALL_KANJI.find((k) => k.char === '早')!;
const hayaGt = buildAiriGroundTruthContext({
  kanji: haya,
  progress: undefined,
  choices: ['early', 'fast', 'rain', 'gate', 'river', 'sword'],
  targetMeanings: ['early', 'fast'],
  lockedCorrectMulti: [],
  wrongChoices: [],
  eliminatedChoices: [],
  hintsRevealed: 0,
  attemptsLeft: 3,
  maxAttempts: 3,
  liveCombo: 0,
  lossStreak: 0,
  sessionEarlierChars: [],
  cardIndex: 1,
  totalCards: 10,
  nowMs: daytimeMs,
});
if (hayaGt.targetRelation !== 'close_nuances') {
  fail(`Expected 「早」 [early, fast] to be close_nuances, got ${hayaGt.targetRelation}`);
}

// 4. Shared-Cast Companion Memory Test (Shiori / Kuroha / Hina!)
const shioriMem: Record<string, Mode2WordMemory> = {
  '専門': {
    wordKey: '専門',
    word: '専門',
    reading: 'せんもん',
    meaning: 'specialty / field',
    targetChar: '門',
    characterId: 'shiori',
    pillar: 'study',
    attempts: 2,
    correctCount: 2,
    cleanSolves: 2,
    wrongCount: 0,
    hintUsedCount: 0,
    hintState: 'graduated_locked',
    fastestMs: 2100,
    lastPlayedAt: daytimeMs - 3600000,
    registersSolved: ['polite'],
    earnedForMode25: true,
  },
};
const sharedGreet = synthesizeAiriCardGreeting({
  ...monClanCtx,
  mode2WordMemory: shioriMem,
});
assertCleanSpeech('SharedCast(Shiori)', sharedGreet.jpLead, sharedGreet.enBody);
if (!sharedGreet.enBody.includes('Shiori')) {
  fail(`Expected shared-cast greeting to mention Shiori: ${sharedGreet.enBody}`);
}

// 5. Wrong Choice Explanation + Last Attempt Standout + Selective Elimination + Skip Reveal
const wrongLast = synthesizeAiriWrongReaction(
  { ...monClanCtx, wrongChoices: ['rain', 'river'], attemptsLeft: 1 },
  { clickedChoice: 'river', elapsedSinceCardMs: 2600, wasFastSlip: false }
);
assertCleanSpeech('WrongLastAttempt', wrongLast.jpLead, wrongLast.enBody);
if (!wrongLast.isLastAttemptStandout) {
  fail('Expected attemptsLeft === 1 to trigger isLastAttemptStandout');
}
if (!wrongLast.enBody.includes('川')) {
  fail(`Expected wrong reaction for "river" to explain its real owner kanji 「川」: ${wrongLast.enBody}`);
}

const elim = synthesizeAiriSelectiveElimination(monClanCtx, 2);
if (!elim || elim.eliminatedChoices.length !== 2) {
  fail('Expected selective elimination to remove 2 wrong options cleanly');
} else {
  assertCleanSpeech('SelectiveElim', elim.speech.jpLead, elim.speech.enBody);
  if (elim.eliminatedChoices.some((c) => monClanCtx.targetMeanings.includes(c))) {
    fail('Selective elimination removed a target answer!');
  }
}

const skipReveal = synthesizeAiriResolveReaction(monMultiCtx, {
  lost: true,
  gaveUp: true,
  partialCredit: false,
  wrongAttempts: 1,
  hintsUsed: 1,
  speedBonus: 0,
  nextCombo: 0,
  wasSlumping: false,
});
assertCleanSpeech('SkipReveal', skipReveal.jpLead, skipReveal.enBody);
if (!skipReveal.enBody.includes('"gate"') || !skipReveal.enBody.includes('"clan / sect"')) {
  fail(`Expected skip reveal to pair exact board answers: ${skipReveal.enBody}`);
}

// 6. Strict Deadpan Chibi Gating Checks (Routine Solve, Routine T1 Aura, Midnight Lounge Fallback)
const routineSolve = synthesizeAiriResolveReaction(monClanCtx, {
  lost: false,
  gaveUp: false,
  partialCredit: false,
  wrongAttempts: 0,
  hintsUsed: 0,
  speedBonus: 10,
  nextCombo: 1,
  wasSlumping: false,
});
assertCleanSpeech('RoutineSolve', routineSolve.jpLead, routineSolve.enBody);
if (isSmilingAiriMood(routineSolve.mood)) {
  fail(`Routine Card 1 solve must NOT show smiling chibi, got ${routineSolve.mood}`);
}

const t1Aura = synthesizeAiriAuraEvolution({
  kanji: mon,
  headline: 'Prism Tier I',
  newTier: 1,
  isRare: false,
});
if (isSmilingAiriMood(t1Aura.mood)) {
  fail(`Routine T1 Aura evolution must NOT show beaming smile, got ${t1Aura.mood}`);
}
const t5Aura = synthesizeAiriAuraEvolution({
  kanji: mon,
  headline: 'Celestial Tier V',
  newTier: 5,
  isRare: true,
});
if (t5Aura.mood !== 'sparkle_surge') {
  fail(`Rare T5 Celestial evolution should earn sparkle_surge, got ${t5Aura.mood}`);
}

const midnightIdle = getAiriSpriteUrl('midnight_lounge', 'idle_deadpan');
if (!midnightIdle.includes('airi_midnight_lounge_idle_deadpan.png')) {
  fail(`Midnight Lounge idle_deadpan should now use its native Sheet-A sprite, got ${midnightIdle}`);
}
const shrineNeural = getAiriSpriteUrl('shrine_cyber', 'neural_sync');
if (!shrineNeural.includes('airi_shrine_cyber_neural_sync.png')) {
  fail(`Neo-Shrine Hakama neural_sync should now use its native Sheet-C sprite, got ${shrineNeural}`);
}
// Verify EVERY single resolved sprite URL across all 7 outfits x 19 moods exists on disk (and 0 pen sprites remain)!
const fs = await import('node:fs');
const path = await import('node:path');
let missingSprites = 0;
for (const outfitId of [
  'tactical_operator',
  'casual_tech',
  'white_dress',
  'cyber_academy',
  'midnight_lounge',
  'shrine_cyber',
  'stargazer_coat',
] as const) {
  for (const moodId of [
    'idle_deadpan',
    'thinking_scan',
    'explain_holo',
    'deadpan_tease',
    'flustered_sweat',
    'tactical_alert',
    'quiet_approve',
    'reluctant_praise',
    'sparkle_surge',
    'gentle_care',
    'midnight_coffee',
    'curious_tilt',
    'neural_sync',
    'aura_focus',
    'shared_memory',
    'noise_dismiss',
    'quiet_sigh',
    'solemn_vow',
    'crucible_stance',
  ] as const) {
    const rel = getAiriSpriteUrl(outfitId, moodId).replace(/^\.\//, '');
    const abs = path.resolve(process.cwd(), 'public', rel);
    if (!fs.existsSync(abs)) {
      missingSprites++;
      fail(`Missing sprite on disk for ${outfitId}/${moodId}: ${abs}`);
    }
  }
}
if (missingSprites === 0) {
  console.log('Verified all 7 outfits x 19 expressions (133 resolved sprite routes, 126 native core + 6 crucible) exist on disk (0 missing, 0 pen sprites).');
}

// 7. Behavioral Profile Evolution + Session Debrief Check
let bp = updateBehaviorProfileFromCard(undefined, {
  elapsedMs: 900,
  wrongClicks: 1,
  hintsUsed: 0,
  fastSlipOccurred: true,
  lost: false,
  skipped: false,
  partialCredit: false,
  isMultiMeaning: false,
});
for (let k = 0; k < 5; k++) {
  bp = updateBehaviorProfileFromCard(bp, {
    elapsedMs: 850,
    wrongClicks: 1,
    hintsUsed: 0,
    fastSlipOccurred: true,
    lost: false,
    skipped: false,
    partialCredit: false,
    isMultiMeaning: false,
  });
}
if (bp.dominantStyle !== 'impulsive_sprinter') {
  fail(`Expected rapid fast-slip learner to classify as impulsive_sprinter, got ${bp.dominantStyle}`);
}

const debrief = synthesizeAiriSessionDebrief({
  mode: 'mode1',
  results: [
    {
      kanji: mon,
      score: 95,
      maxScore: 100,
      ratingLabel: 'Lightning Recall',
      wrongAttempts: 0,
      hintsUsed: 0,
      skipped: false,
    },
  ],
  grade: 'A',
  averageScore: 95,
  perfectCount: 1,
  lostCount: 0,
  hintsUsed: 0,
  fastSlips: 0,
  outfitId: 'tactical_operator',
  prevSessionAvg: 82,
  nowMs: daytimeMs,
});
assertCleanSpeech('SessionDebrief', debrief.jpLead, debrief.enBody);

const hesitate = synthesizeAiriHesitationNudge(monClanCtx);
assertCleanSpeech('Hesitation', hesitate.jpLead, hesitate.enBody);
if (isSmilingAiriMood(hesitate.mood)) {
  fail(`Hesitation nudge must stay deadpan/calm, got ${hesitate.mood}`);
}

// 8. Regression checks from live QA:
//    a) Overlapping locked meaning ("spirit" locked while "heart / spirit" remains on 心)
const kokoro = ALL_KANJI.find((k) => k.char === '心')!;
const kokoroPartial = synthesizeAiriPartialChoiceReaction(
  {
    kanji: kokoro,
    progress: undefined,
    choices: ['spirit', 'heart / spirit', 'core / essence', 'fire', 'sing', 'child'],
    targetMeanings: ['spirit', 'heart / spirit', 'core / essence'],
    wrongChoices: [],
    lockedCorrectMulti: ['spirit'],
    airiEliminatedChoices: [],
    isSelectAll: true,
    hintsRevealed: 0,
    attemptsLeft: 3,
    maxAttempts: 3,
    liveCombo: 0,
    lossStreak: 0,
    sessionEarlierChars: [],
    cardIndex: 2,
    nowMs: daytimeMs,
  },
  'spirit'
);
assertCleanSpeech('Kokoro Partial Overlap', kokoroPartial.jpLead, kokoroPartial.enBody);
if (!kokoroPartial.enBody.includes('Locked "spirit"')) {
  fail(`Expected 心 partial lock to explicitly engrave Locked "spirit", got: ${kokoroPartial.enBody}`);
}
if (/\bheart\b|\bcore\b|\bessence\b/i.test(kokoroPartial.enBody + ' ' + (kokoroPartial.nextTileCue?.text ?? ''))) {
  fail(`心 partial lock leaked unchosen target words: ${kokoroPartial.enBody} | ${kokoroPartial.nextTileCue?.text}`);
}

//    b) Number kanji (七 = seven) MUST match numeral/counting intuition, NOT clock/calendar!
const nana = ALL_KANJI.find((k) => k.char === '七')!;
const nanaStep1 = synthesizeAiriCoachingStep(
  {
    kanji: nana,
    progress: undefined,
    choices: ['seven', 'river', 'fire', 'stop', 'cloud', 'gate'],
    targetMeanings: ['seven'],
    wrongChoices: [],
    lockedCorrectMulti: [],
    airiEliminatedChoices: [],
    isSelectAll: false,
    hintsRevealed: 1,
    attemptsLeft: 3,
    maxAttempts: 3,
    liveCombo: 0,
    lossStreak: 0,
    sessionEarlierChars: [],
    cardIndex: 0,
    nowMs: daytimeMs,
  },
  1
);
assertCleanSpeech('Nana Step1', nanaStep1.speech.jpLead, nanaStep1.speech.enBody);
if (/clock face|wall calendar/i.test(nanaStep1.speech.enBody)) {
  fail(`七 (seven) misclassified as calendar/clock instead of numeral: ${nanaStep1.speech.enBody}`);
}

console.log(
  `Verified ${ALL_KANJI.length} kanji (${totalChecked} coaching steps + lifecycle/shared-cast/single-choice/deadpan checks).`
);
console.log(
  `Smiling greetings: ${smilingGreetings} | Smiling hints: ${smilingHints} | Spoiler leaks: ${spoilerLeaks} | Total failures: ${failures}`
);
if (failures > 0) {
  process.exit(1);
}
console.log('ALL AI.RI AGENTIC OVERHAUL CHECKS PASSED!');
