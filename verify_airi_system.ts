import fs from 'node:fs';
import path from 'node:path';
import { ALL_KANJI, getKanjiByChar } from './src/data/kanjiCatalog';
import {
  AIRI_MOOD_ORDER,
  AIRI_OUTFIT_ORDER,
  buildSpoilerFilter,
  getAiriSpriteUrl,
  synthesizeAiriCardGreeting,
  synthesizeAiriHesitationNudge,
  synthesizeAiriLiveHint,
  synthesizeAiriResolveReaction,
  synthesizeAiriSessionDebrief,
  synthesizeAiriWrongReaction,
} from './src/engine/airiFormula';
import {
  applyAiriMemoryUpdate,
  applySessionCompletion,
  createEmptySaveData,
  normalizePlayerSave,
  setAiriPreferredOutfit,
} from './src/engine/storage';

let failures = 0;
function assert(cond: boolean, msg: string) {
  if (!cond) {
    console.error(`FAIL: ${msg}`);
    failures++;
  }
}

// 1. Verify EVERY SINGLE outfit × pose sprite URL resolves to a real PNG in public/chibis/airi/
let spriteChecked = 0;
for (const outfit of AIRI_OUTFIT_ORDER) {
  for (const mood of AIRI_MOOD_ORDER) {
    const url = getAiriSpriteUrl(outfit, mood);
    const relPath = url.replace(/^\.\//, '');
    const fullPath = path.resolve(process.cwd(), 'public', relPath);
    assert(fs.existsSync(fullPath), `Missing chibi sprite file for ${outfit}/${mood} -> ${fullPath}`);
    spriteChecked++;
  }
}
console.log(`Checked ${spriteChecked} outfit×pose sprite resolutions (all backed by real files).`);

// 2. Verify ZERO boilerplate & ZERO spoiler leaks across ALL 1,410 kanji!
const BANNED_BOILERPLATE = [
  /drawn from landscapes/i,
  /shapes cities, roles/i,
  /initial "[A-Z]/i,
  /starts with "[A-Z]/i,
  /beep boop/i,
  /executing protocol/i,
  /error 404/i,
  /you got this!!/i,
];

let hint1Checked = 0;
let hint2Checked = 0;
let boilerplateHits = 0;
let spoilerHits = 0;

for (let i = 0; i < ALL_KANJI.length; i++) {
  const kanji = ALL_KANJI[i];
  const targetMeanings = [kanji.meaning];
  const spoiler = buildSpoilerFilter(kanji, targetMeanings);
  const ctx = {
    kanji,
    choices: [kanji.meaning, 'Mountain', 'River', 'Sword', 'Cloud', 'Glass'],
    targetMeanings,
    wrongChoices: [],
    lockedCorrectMulti: [],
    isSelectAll: false,
    hintsRevealed: 0,
    attemptsLeft: 3,
    maxAttempts: 3,
    liveCombo: 0,
    lossStreak: 0,
    sessionEarlierChars: [],
    cardIndex: i,
  };

  const h1 = synthesizeAiriLiveHint(ctx, 1);
  const h2 = synthesizeAiriLiveHint({ ...ctx, hintsRevealed: 1 }, 2);
  hint1Checked++;
  hint2Checked++;

  for (const [lvl, txt] of [
    [1, h1.hintText],
    [2, h2.hintText],
  ] as const) {
    if (!txt || txt.length < 10) {
      console.error(`FAIL: Empty/short Hint ${lvl} for ${kanji.char}: "${txt}"`);
      failures++;
    }
    for (const rx of BANNED_BOILERPLATE) {
      if (rx.test(txt)) {
        boilerplateHits++;
        if (boilerplateHits <= 5) {
          console.error(`FAIL: Boilerplate hit in Hint ${lvl} for ${kanji.char}: "${txt}"`);
        }
      }
    }
    if (spoiler.hasLeak(txt)) {
      spoilerHits++;
      if (spoilerHits <= 5) {
        console.error(
          `FAIL: Spoiler leak in Hint ${lvl} for ${kanji.char} (${kanji.meaning}): "${txt}"`
        );
      }
    }
  }
}

assert(boilerplateHits === 0, `Expected 0 boilerplate hits across ${ALL_KANJI.length} kanji, got ${boilerplateHits}`);
assert(spoilerHits === 0, `Expected 0 spoiler leaks across ${ALL_KANJI.length} kanji, got ${spoilerHits}`);
console.log(
  `Verified ${hint1Checked} Hint-1 & ${hint2Checked} Hint-2 outputs across all ${ALL_KANJI.length} kanji: 0 boilerplate, 0 spoilers.`
);

// 3. Verify 電 -> 電車 compound bridge (User's signature example!)
const denKanji = getKanjiByChar('電');
assert(Boolean(denKanji), 'Kanji 電 exists in catalog');
if (denKanji) {
  const denHint = synthesizeAiriLiveHint(
    {
      kanji: denKanji,
      choices: [denKanji.meaning, 'Rain', 'Cloud', 'Storm', 'Snow', 'Wind'],
      targetMeanings: [denKanji.meaning],
      wrongChoices: [],
      lockedCorrectMulti: [],
      isSelectAll: false,
      hintsRevealed: 0,
      attemptsLeft: 3,
      maxAttempts: 3,
      liveCombo: 0,
      lossStreak: 0,
      sessionEarlierChars: [],
      cardIndex: 0,
    },
    1
  );
  console.log(`Sample 電 Hint 1: [${denHint.speech.jpLead}] ${denHint.hintText}`);
  assert(
    denHint.hintText.includes('電車') || denHint.hintText.includes('電話'),
    `Expected 電 Hint 1 to bridge via 電車/電話, got: ${denHint.hintText}`
  );
}

// 4. Verify live-board visual-twin trap detection (晴 vs 清 on board!)
const hareKanji = getKanjiByChar('晴');
const kiyoKanji = getKanjiByChar('清');
if (hareKanji && kiyoKanji) {
  const greeting = synthesizeAiriCardGreeting({
    kanji: hareKanji,
    choices: [hareKanji.meaning, kiyoKanji.meaning, 'Tree', 'Stone', 'Fire', 'Water'],
    targetMeanings: [hareKanji.meaning],
    wrongChoices: [],
    lockedCorrectMulti: [],
    isSelectAll: false,
    hintsRevealed: 0,
    attemptsLeft: 3,
    maxAttempts: 3,
    liveCombo: 0,
    lossStreak: 0,
    sessionEarlierChars: [],
    cardIndex: 1,
  });
  console.log(`Visual Trap Greeting (晴 vs 清): [${greeting.mood}] ${greeting.jpLead} ${greeting.enBody}`);
  assert(greeting.mood === 'tactical_alert', `Expected tactical_alert for visual twin trap, got ${greeting.mood}`);
  assert(greeting.enBody.includes('清'), `Expected greeting to call out twin 清`);
}

// 5. Verify fast slip (<1.3s), hesitation nudge, Mode 2 bridge, Select-All remaining & Resolve reactions
const monKanji = getKanjiByChar('門')!;
const fastSlipReaction = synthesizeAiriWrongReaction(
  {
    kanji: monKanji,
    choices: ['Gate', 'Society', 'Man', 'Month'],
    targetMeanings: ['Gate'],
    wrongChoices: ['Society'],
    lockedCorrectMulti: [],
    isSelectAll: false,
    hintsRevealed: 1,
    attemptsLeft: 2,
    maxAttempts: 3,
    liveCombo: 0,
    lossStreak: 0,
    sessionEarlierChars: [],
    cardIndex: 2,
  },
  { clickedChoice: 'Society', elapsedSinceCardMs: 780, wasFastSlip: true }
);
assert(
  fastSlipReaction.mood === 'deadpan_tease' || fastSlipReaction.mood === 'flustered_sweat',
  `Expected Tsukiko tease mood on 0.78s fast slip, got ${fastSlipReaction.mood}`
);
console.log(`Fast Slip Reaction: [${fastSlipReaction.mood}] ${fastSlipReaction.jpLead} ${fastSlipReaction.enBody}`);

const nudge = synthesizeAiriHesitationNudge(
  {
    kanji: monKanji,
    choices: ['Gate', 'Society', 'Man', 'Month'],
    targetMeanings: ['Gate'],
    wrongChoices: [],
    lockedCorrectMulti: [],
    isSelectAll: false,
    hintsRevealed: 0,
    attemptsLeft: 3,
    maxAttempts: 3,
    liveCombo: 0,
    lossStreak: 0,
    sessionEarlierChars: [],
    cardIndex: 2,
  },
  10.2
);
assert(nudge.suggestHint === true, 'Expected hesitation nudge to suggest a hint');

const mode2BridgeGreeting = synthesizeAiriCardGreeting({
  kanji: monKanji,
  choices: ['Gate', 'Tree', 'Water', 'Sky'],
  targetMeanings: ['Gate'],
  wrongChoices: [],
  lockedCorrectMulti: [],
  isSelectAll: false,
  hintsRevealed: 0,
  attemptsLeft: 3,
  maxAttempts: 3,
  liveCombo: 0,
  lossStreak: 0,
  sessionEarlierChars: [],
  mode2WordMemory: {
    'shiori::専門': {
      wordKey: 'shiori::専門',
      word: '専門',
      reading: 'せんもん',
      meaning: 'specialty',
      targetChar: '門',
      characterId: 'shiori',
      pillar: 'study',
      attempts: 1,
      correctCount: 1,
      cleanSolves: 1,
      wrongCount: 0,
      hintUsedCount: 0,
      hintState: 'unlocked_free',
      fastestMs: 1800,
      lastPlayedAt: Date.now(),
      registersSolved: ['polite'],
      earnedForMode25: true,
    },
  },
  cardIndex: 0,
});
assert(
  mode2BridgeGreeting.contextClass === 'mode2_word_seen' && mode2BridgeGreeting.enBody.includes('専門'),
  `Expected Mode 2 bridge for 門 via 専門, got: ${mode2BridgeGreeting.enBody}`
);
console.log(`Mode 2 Bridge Greeting: [${mode2BridgeGreeting.tag}] ${mode2BridgeGreeting.enBody}`);

const resolveLoss = synthesizeAiriResolveReaction(
  {
    kanji: monKanji,
    choices: ['Gate', 'Society'],
    targetMeanings: ['Gate'],
    wrongChoices: ['Society'],
    lockedCorrectMulti: [],
    isSelectAll: false,
    hintsRevealed: 1,
    attemptsLeft: 0,
    maxAttempts: 3,
    liveCombo: 0,
    lossStreak: 1,
    sessionEarlierChars: [],
    cardIndex: 3,
  },
  {
    lost: true,
    gaveUp: false,
    partialCredit: false,
    wrongAttempts: 3,
    hintsUsed: 1,
    speedBonus: 0,
    nextCombo: 0,
    wasSlumping: false,
  }
);
assert(resolveLoss.mood === 'gentle_care', `Expected gentle_care on loss, got ${resolveLoss.mood}`);

// 6. Verify Session History & AiriMemoryProfile persistence & normalization
let save = createEmptySaveData();
save = setAiriPreferredOutfit(save, 'cyber_academy');
save = applyAiriMemoryUpdate(save, {
  hintsDelta: 2,
  fastSlipsDelta: 1,
  hesitationsDelta: 1,
  cleanStreak: 5,
  phraseUsed: '「計算通り。」',
  confusionPair: { char: '晴', confusedWith: 'Pure' },
});
const debrief = synthesizeAiriSessionDebrief({
  mode: 'mode1',
  results: [
    {
      kanji: monKanji,
      score: 100,
      maxScore: 100,
      ratingLabel: 'Perfect',
      wrongAttempts: 0,
      hintsUsed: 0,
      skipped: false,
    },
  ],
  grade: 'S',
  averageScore: 100,
  perfectCount: 1,
  lostCount: 0,
  hintsUsed: 0,
  fastSlips: 0,
  outfitId: 'cyber_academy',
});
save = applySessionCompletion(save, {
  stage: 1,
  mode: 'mode1',
  rounds: 1,
  averageScore: 100,
  perfectCount: 1,
  totalPoints: 100,
  xpEarned: 60,
  grade: 'S',
  durationSec: 42,
  hintsUsed: 0,
  fastSlips: 0,
  kanjiHighlights: [{ char: '門', meaning: 'Gate', score: 100, wrongAttempts: 0, hintsUsed: 0 }],
  airiDebrief: debrief,
});
const restored = normalizePlayerSave(JSON.parse(JSON.stringify(save)));
assert(restored.airiMemory?.preferredOutfit === 'cyber_academy', 'Preferred outfit survived serialization');
assert(restored.airiMemory?.totalHintsGiven === 2, 'totalHintsGiven survived serialization');
assert(restored.airiMemory?.bestCleanStreak === 5, 'bestCleanStreak survived serialization');
assert(restored.airiMemory?.recurringConfusions.length === 1, 'recurringConfusions survived serialization');
assert(restored.sessions.length === 1 && restored.sessions[0].airiDebrief?.mood === debrief.mood, 'airiDebrief survived serialization');

if (failures > 0) {
  console.error(`\nFAILED with ${failures} assertion error(s).`);
  process.exit(1);
}
console.log('\nALL PROJECT AI.RI QA CHECKS PASSED!');
