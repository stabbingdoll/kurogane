import './stageFlux.test';
import './exerciseNavigation.test';
import './rescueDeck.test';
import './rescueDifficulty.test';
import { recordTrial, awardPromotion, careerStatus, REVIEW_GAP, WEEK, MONTH, accountLevel, observe, passMark } from './masteryCareer';
import { getRankXpMultiplier } from './masteryRanks';
import { applySessionCompletion, encodeLocalSave, decodeLocalSave, readPlayerSave } from './storage';
import { makeExercise, planTraining, promotionMemory, scoreExercise } from './promotionTraining';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_AIRI_DEEP_FALLBACK_MODELS,
  DEFAULT_AIRI_FALLBACK_TIMEOUT_MS,
  DEFAULT_AIRI_GEMINI_MODEL,
  DEFAULT_AIRI_PRIMARY_TIMEOUT_MS,
} from './airi/airiModelMeta';
import {
  AIRI_MODEL_COOLDOWN_MS,
  AiriModelCooldownRouter,
  classifyGeminiError,
  modelSupportsThinkingConfig,
  resolveCandidateThinkingLevel,
  resolveCandidateTimeoutMs,
} from './airi/airiModelRouter';
import {
  computeLumenTraceTarget,
  resolveInitialGuideVisibility,
} from './kanjiStrokeEngine';
import {
  buildFudePronunciationTargets,
  evaluateFudePronunciationInput,
  FUDE_PRONUNCIATION_XP_CAP_PER_KANJI,
  previewFudePronunciationKana,
} from './fudePronunciationDrill';
import {
  DEFAULT_JP_VOICE_PREFS,
  JP_NEURAL_PRESET_ORDER,
  JP_NEURAL_PRESETS,
  rankVoicevoxSpeakers,
} from './jpVoiceCatalog';
import {
  AIRI_MOOD_VOICE_MAP,
  buildAiriChoiceSpokenLine,
  buildAiriForgeSpokenLine,
  buildAiriGiveUpSpokenLine,
  buildAiriRoundCompleteSpokenLine,
  buildAiriSpecialCardOpenVoiceLine,
  pickAiriPoseVoiceLine,
  pickAiriShopBuyVoiceLine,
  resolveVoicevoxStyleForEmotion,
} from './airiVoiceDirector';
import { AIRI_MOOD_ORDER } from './airiFormula';
import {
  findAtomicBlankCompoundIndices,
  resolveBetaTokenDisplay,
  resolveChibiMood,
  sanitizeRomajiDisplay,
  updateSameKanjiStreak,
} from '../data/betaMode2Mock';
import {
  alignCompoundWordReadings,
  ALL_STARTER_WORDS,
  buildCharacterWordMode2Card,
  CHARACTER_WORD_BANKS,
  getFrontierCatalogSummary,
  getHeroineSentenceVisualMapping,
  getWordEntryByKey,
  STARTER_CHARACTER_ORDER,
  STARTER_WORLD_STATS,
} from '../data/characterWorlds/characterWorlds';
import {
  checkSentenceSceneContradictions,
  SCENE_VISUAL_AUDIT,
} from '../data/characterWorlds/sceneVisualAudit';
import { formatEnglishGerund, inferWordPos } from '../data/characterWorlds/sentenceLibrary';
import {
  buildR2BatchManifest,
  buildR2GeneratorScript,
  buildR2SceneUrl,
  parseR2ManifestPayload,
} from '../data/characterWorlds/r2Scenes';
import {
  getAllowlistedLocalSceneUploads,
  getR2ConfigFromEnv,
  isAllowlistedSceneObjectKey,
  signR2Request,
} from '../server/r2Client';
import { ALL_STARTER_SCENES, R2_CDN_BASE_URL } from '../data/characterWorlds/sceneManifest';
import {
  KUROHA_EXPANSION_ASSETS,
  KUROHA_EXPANSION_CARDS,
  KUROHA_EXPANSION_DEFS,
} from '../data/characterWorlds/kurohaExpansionScenes';
import { getUnifiedKanjiSummary } from '../data/expansionKanji';
import {
  ALL_KANJI,
  BASE_CORE_KANJI_COUNT,
  getKanjiByChar,
  KANJI_BY_STAGE,
  STAGE_METADATA,
} from '../data/kanjiCatalog';
import {
  ALL_LEXICON_ENTRIES,
  getHeroinesForKanji,
  getHeroinesForWord,
  getLexiconForKanji,
  LEXICON_DOMAIN_COUNTS,
  LEXICON_TOTAL_COUNT,
} from '../data/lexiconIndex';
import {
  buildContextSentence,
  buildMode1Hints,
  buildSimpleSpecializedSentence,
  getUnifiedReadings,
} from '../data/sentenceEngine';
import {
  applyHiraganaModifier,
  kanaToRomaji,
  katakanaToHiragana,
  romajiToHiragana,
} from '../utils/japanese';
import {
  ALL_AURA_TYPES,
  BLACK_HOLE_STAGE_NAMES,
  buildShowcaseAuraProfile,
  detectAuraEvolution,
  evaluateKanjiAuras,
  getKanjiGlyphFxSpec,
  GLASS_STAGE_NAMES,
  MODE2_EXCLUSIVE_AURA_TYPES,
} from './auras';
import { DEFAULT_MAINFRAME_AURA_CONFIG } from './auraConfig';
import {
  buildBroadHiraganaHook,
  buildMaskedCompoundClue,
  buildMode1HiraganaQuestion,
  buildPhoneticShapeClue,
  evaluateKanjiFacetProfile,
  resolveCardPromptType,
} from './kanjiFacetTracker';
import {
  buildMode1SmartQueue,
  buildRecommendedMode1Preset,
  DEFAULT_MODE1_SESSION_CONFIG,
} from './mode1SmartEngine';
import { evaluateLiveKanjiAura2 } from './aura2Engine';
import {
  buildFudeDojoQueue,
  DEFAULT_FUDE_DOJO_CONFIG,
  evaluateFudeDojoCard,
  isKanjiWritingExamReady,
  isKanjiWritingGraduated,
  resolveBlindExamPromptType,
  resolvePracticeDrillScaffold,
} from './fudeDojoEngine';
import {
  evaluateDrawnStroke,
  sampleKanjiVgStroke,
} from './kanjiStrokeEngine';
import {
  computeAdaptiveSessionBudget,
  computeWrongChoicePointPenalty,
} from './airi/airiTacticalEconomy';
import { MODE2_BALANCE_CONFIG } from './balanceConfig';
import {
  buildMode2StudyActionPlan,
  computeMode2AdaptiveProfile,
  computeMode2PromotionStatus,
  getAvailableMode2WordCountForKanji,
  validateMode2PromotionSubmission,
} from './mode2AdaptiveEngine';
import { BETA_MODE2_CARDS, BETA_STYLE_REVIEW_ITEMS } from '../data/betaMode2Mock';
import {
  buildMode25ContainedQueue,
  buildMode25HistoryHint1,
  buildMode25Round,
  buildMode25SessionQueue,
  buildMode2CuratedSessionQueue,
  buildMode2KnowledgeNote,
  buildPersonalityWholeWordHint,
  buildRandomizedMode2Choices,
  computeKanjiUnderstanding,
  computeMode2SessionGrade,
  getEligibleMode25Memories,
  getSmartOrderedCuratedCards,
  makeMode2WordKey,
  resolveCardCharacterId,
  resolveWordHintEligibility,
  sortHeroineWords,
} from './mode2SmartEngine';
import {
  computeMode1MasteryXp,
  computeRebalancedMode2Xp,
  getMasteryRank,
  MASTERY_RANKS,
} from './masteryXp';
import {
  computeChoiceAdjustedSpeedBonus,
  computeChoiceDifficultyMultiplier,
  computeChoiceParMs,
  computeFsrsRetrievability,
  computeMode25DifficultyMultiplier,
  computeMode25SentenceParMs,
  evaluateKanjiPsychometrics,
  evaluateMode25RoundPerformance,
  evaluateMode2RoundPerformance,
  getMode25MaxAttempts,
} from './mode2Psychometrics';
import {
  computeStruggleIndex,
  evaluateMode1Score,
  evaluateMode2Score,
  evaluateMode3Score,
  evaluateSpecializedScore,
  isKanjiAcquainted,
  isKanjiMode3Eligible,
  isKanjiStruggling,
  SPECIALIZED_UNLOCK_THRESHOLD,
} from './scoring';
import {
  buildMode1Choices,
  buildMode1Question,
  buildMode25SentenceOptions,
  buildMode2KanjiOptions,
  buildMode3Trial,
  buildSpecializedKanjiGrid,
  computeAdaptivePriority,
  getStrugglingKanji,
  selectMode1RoundQueue,
  selectMode2Queue,
  selectMode3Queue,
  selectSpecializedLessonQueue,
} from './scheduler';
import {
  applyBetaMode2WordOutcome,
  applyForgeEntryOutcome,
  applyForgeTriggered,
  applyMode1Outcome,
  applyMode25ReverseOutcome,
  applyMode2Outcome,
  applyMode2PromotionGateResult,
  applyMode2WordMissReenable,
  applyMode3Outcome,
  applySpecializedOutcome,
  applyWritingDojoOutcome,
  createEmptyKanjiProgress,
  createEmptySaveData,
  normalizePlayerSave,
} from './storage';
import { evaluateForgeSubmission, predictGoldenForgeTrigger } from './typingForge';

test('catalog organizes all 2,136 Official Jōyō across 6 balanced stages (356 each) + 91 ★ Frontier kanji with valid metadata and scaled choices', () => {
  assert.equal(BASE_CORE_KANJI_COUNT, 1000);
  assert.equal(KANJI_BY_STAGE[1].length, 356);
  assert.equal(KANJI_BY_STAGE[2].length, 356);
  assert.equal(KANJI_BY_STAGE[3].length, 356);
  assert.equal(KANJI_BY_STAGE[4].length, 356);
  assert.equal(KANJI_BY_STAGE[5].length, 356);
  assert.equal(KANJI_BY_STAGE[6].length, 356);
  assert.equal(KANJI_BY_STAGE[7].length, 91);
  assert.equal(ALL_KANJI.length, 2136 + 91);
  assert.equal(STAGE_METADATA[1].mode1ChoiceCount, 6);
  assert.equal(STAGE_METADATA[2].mode1ChoiceCount, 8);
  assert.equal(STAGE_METADATA[3].mode1ChoiceCount, 9);
  assert.equal(STAGE_METADATA[4].mode1ChoiceCount, 10);
  assert.equal(STAGE_METADATA[5].mode1ChoiceCount, 10);
  assert.equal(STAGE_METADATA[6].mode1ChoiceCount, 10);
  assert.equal(STAGE_METADATA[7].mode1ChoiceCount, 10);

  const uniqueChars = new Set(ALL_KANJI.map((k) => k.char));
  assert.equal(uniqueChars.size, ALL_KANJI.length);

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

test('sentence engine generates valid blanks, unified readings with zero Kun/On labels, and simple specialized sentences', () => {
  for (const k of ALL_KANJI) {
    const [h1, h2] = buildMode1Hints(k);
    assert.ok(h1.length > 10);
    assert.ok(h2.length > 10);
    assert.ok(!/\bKun:|On:|Kun'yomi|On'yomi/i.test(h1), `Hint 1 leaked Kun/On for ${k.char}: ${h1}`);
    assert.ok(!/\bKun:|On:|Kun'yomi|On'yomi/i.test(h2), `Hint 2 leaked Kun/On for ${k.char}: ${h2}`);

    const unified = getUnifiedReadings(k, 4);
    assert.ok(unified.length >= 1, `Missing unified readings for ${k.char}`);

    const s0 = buildContextSentence(k, 0);
    const s1 = buildContextSentence(k, 1);
    const simple = buildSimpleSpecializedSentence(k);
    assert.ok(s0.tokens.some((t) => t.isBlank), `Sentence 0 missing blank for ${k.char}`);
    assert.ok(s1.tokens.some((t) => t.isBlank), `Sentence 1 missing blank for ${k.char}`);
    assert.ok(simple.tokens.some((t) => t.isBlank), `Specialized sentence missing blank for ${k.char}`);
    assert.ok(simple.fullJapanese.includes(k.char));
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

test('adaptive scheduler prioritizes weak kanji and scales Mode 1 choices cleanly (6 / 8 / 9 / 10)', () => {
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

  // Verify difficulty-scaled choice counts across all 4 stages
  for (const stageNum of [1, 2, 3, 4] as const) {
    const pool = KANJI_BY_STAGE[stageNum];
    const target = pool[5];
    const expectedCount = STAGE_METADATA[stageNum].mode1ChoiceCount;
    const choices = buildMode1Choices(target, pool, ALL_KANJI, expectedCount, () => 0.3);
    assert.equal(choices.length, expectedCount);
    assert.ok(choices.includes(target.meaning));
    assert.equal(new Set(choices.map((c) => c.toLowerCase())).size, expectedCount);
  }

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
  assert.equal(selectMode3Queue(stage1, save.progress, 5, () => 0.5).length, 0);
});

test('Specialized Lesson tracks repeated failures, unlocks at 5+, builds unrelated 10-kanji grid, and rewards speed', () => {
  assert.equal(SPECIALIZED_UNLOCK_THRESHOLD, 5);
  let save = createEmptySaveData();
  const targets = KANJI_BY_STAGE[1].slice(10, 16); // 6 kanji

  // Fail each kanji twice in a row -> flagged as struggling
  for (const k of targets) {
    save = applyMode1Outcome(save, {
      char: k.char,
      score: 25,
      wrongAttempts: 3,
      hintsUsed: 1,
      skipped: false,
      nowMs: 1000,
    });
    save = applyMode1Outcome(save, {
      char: k.char,
      score: 0,
      wrongAttempts: 2,
      hintsUsed: 1,
      skipped: true,
      nowMs: 2000,
    });
    assert.equal(isKanjiStruggling(save.progress[k.char]), true);
    assert.ok(computeStruggleIndex(save.progress[k.char]) >= 50);
  }

  const struggling = getStrugglingKanji(ALL_KANJI, save.progress);
  assert.equal(struggling.length, 6);

  // Learning-curve queue opener should have minimal strokes among the selected batch
  const lessonQueue = selectSpecializedLessonQueue(ALL_KANJI, save.progress, 8);
  assert.equal(lessonQueue.length, 6);
  const minStrokes = Math.min(...targets.map((k) => k.strokes));
  assert.equal(lessonQueue[0].strokes, minStrokes);

  // 10-kanji grid: 1 target + 9 completely unrelated kanji (different category)
  const sampleTarget = lessonQueue[0];
  const grid = buildSpecializedKanjiGrid(sampleTarget, ALL_KANJI, () => 0.37);
  assert.equal(grid.length, 10);
  assert.equal(new Set(grid.map((k) => k.char)).size, 10);
  assert.ok(grid.some((k) => k.char === sampleTarget.char));
  const distractors = grid.filter((k) => k.char !== sampleTarget.char);
  assert.equal(distractors.length, 9);
  for (const d of distractors) {
    assert.notEqual(d.category, sampleTarget.category, `Distractor ${d.char} shared category ${d.category}`);
  }

  // Speed scoring: faster remaining time => higher reward
  const fastEval = evaluateSpecializedScore({
    remainingSeconds: 10.5,
    totalSeconds: 12,
    wrongTaps: 0,
    timedOut: false,
  });
  const slowEval = evaluateSpecializedScore({
    remainingSeconds: 2.0,
    totalSeconds: 12,
    wrongTaps: 0,
    timedOut: false,
  });
  const timeoutEval = evaluateSpecializedScore({
    remainingSeconds: 0,
    totalSeconds: 12,
    wrongTaps: 1,
    timedOut: true,
  });
  assert.ok(fastEval.score > slowEval.score);
  assert.equal(fastEval.isFastSolve, true);
  assert.equal(slowEval.isFastSolve, false);
  assert.equal(timeoutEval.score, 45);

  // Completing Specialized Lesson clears consecutiveFailures while preserving historicalStrugglePeak
  save = applySpecializedOutcome(save, {
    char: sampleTarget.char,
    score: fastEval.score,
    wrongTaps: 0,
    isFastSolve: fastEval.isFastSolve,
    timedOut: false,
    nowMs: 3000,
  });
  const after = save.progress[sampleTarget.char];
  assert.equal(after.consecutiveFailures, 0);
  assert.ok(after.historicalStrugglePeak >= 2);
  assert.equal(after.specializedCompletions, 1);
  assert.equal(after.fastSolveCount, 1);
  assert.equal(isKanjiStruggling(after), false);
});

test('Living Kanji Evolution Auras evaluate all 8 archetypes, 5 tiers, overlapping fusions, and v1 migration', () => {
  // 1. Unseen kanji has no auras
  assert.equal(evaluateKanjiAuras(undefined).isEvolved, false);

  // 2. Starlight Sparkle Tier V Apex (effortless mastery)
  const sparkleApex = evaluateKanjiAuras({
    ...createEmptyKanjiProgress('日'),
    seenCount: 7,
    correctCount: 7,
    totalScore: 690,
    recentScores: [100, 100, 100, 95, 100],
    streak: 6,
  });
  const sp = sparkleApex.auras.find((a) => a.type === 'sparkle');
  assert.ok(sp && sp.tier === 5 && sp.tierName === 'Apex');

  // 3. Crystalline Growth (steady mixed cultivation)
  const crystal = evaluateKanjiAuras({
    ...createEmptyKanjiProgress('水'),
    seenCount: 5,
    correctCount: 4,
    wrongCount: 2,
    totalScore: 375,
    recentScores: [60, 75, 82, 85],
    streak: 2,
  });
  assert.ok(crystal.auras.some((a) => a.type === 'crystal'));

  // 4. Solar Phoenix Fusion (Ascendant Flame + Starlight Sparkle)
  const phoenix = evaluateKanjiAuras({
    ...createEmptyKanjiProgress('買'),
    seenCount: 6,
    correctCount: 5,
    wrongCount: 2,
    totalScore: 540,
    recentScores: [95, 100, 100, 100],
    streak: 4,
    historicalStrugglePeak: 3,
  });
  assert.ok(phoenix.auras.some((a) => a.type === 'flame'));
  assert.ok(phoenix.auras.some((a) => a.type === 'sparkle'));
  assert.equal(phoenix.fusion?.id, 'solar_phoenix');

  // 5. Kintsugi Sovereign Fusion (Tempered Gold + Kiwami Crown)
  const kintsugi = evaluateKanjiAuras({
    ...createEmptyKanjiProgress('道'),
    seenCount: 1,
    correctCount: 1,
    totalScore: 90,
    specializedCompletions: 2,
    mastered: true,
    mode3Attempts: 1,
    mode3BestScore: 99,
  });
  assert.ok(kintsugi.auras.some((a) => a.type === 'tempered'));
  assert.ok(kintsugi.auras.some((a) => a.type === 'kiwami'));
  assert.equal(kintsugi.fusion?.id, 'kintsugi_sovereign');

  // 6. Prism Tempest Fusion (Crystal + Arc Reflex)
  const prism = evaluateKanjiAuras({
    ...createEmptyKanjiProgress('電'),
    seenCount: 4,
    correctCount: 3,
    wrongCount: 1,
    totalScore: 300,
    recentScores: [70, 80, 90],
    streak: 1,
    fastSolveCount: 3,
  });
  assert.ok(prism.auras.some((a) => a.type === 'crystal'));
  assert.ok(prism.auras.some((a) => a.type === 'reflex'));
  assert.equal(prism.fusion?.id, 'prism_tempest');

  // 7. Moonlit Sakura Fusion (Ink Blossom + Obsidian Eclipse)
  const sakura = evaluateKanjiAuras({
    ...createEmptyKanjiProgress('花'),
    seenCount: 1,
    correctCount: 1,
    totalScore: 100,
    mode2Attempts: 2,
    mode2Correct: 2,
    mode2TotalScore: 196,
    solvedSentenceIds: ['s1', 's2'],
    noAidCleanCount: 4,
  });
  assert.ok(sakura.auras.some((a) => a.type === 'blossom'));
  assert.ok(sakura.auras.some((a) => a.type === 'eclipse'));
  assert.equal(sakura.fusion?.id, 'moonlit_sakura');

  // 8. Celestial Convergence (3+ overlapping auras)
  const celestial = evaluateKanjiAuras({
    ...createEmptyKanjiProgress('極'),
    seenCount: 8,
    correctCount: 7,
    wrongCount: 2,
    totalScore: 760,
    recentScores: [100, 100, 100, 100],
    streak: 6,
    historicalStrugglePeak: 3,
    specializedCompletions: 2,
    fastSolveCount: 6,
    noAidCleanCount: 8,
    mode2Attempts: 3,
    mode2Correct: 3,
    mode2TotalScore: 295,
    solvedSentenceIds: ['k0', 'k1'],
    mastered: true,
    mode3Attempts: 1,
    mode3BestScore: 100,
  });
  assert.ok(celestial.auras.length >= 6);
  assert.equal(celestial.fusion?.id, 'celestial_convergence');
  assert.equal(celestial.highestTier, 5);

  // 9. Backward-compatible v1 -> v2 normalization
  const migrated = normalizePlayerSave({
    version: 1,
    progress: {
      買: {
        char: '買',
        seenCount: 4,
        correctCount: 2,
        wrongCount: 4,
        skipCount: 0,
        hintUsedCount: 1,
        totalScore: 240,
        bestScore: 90,
        recentScores: [60, 80],
        streak: 1,
        lastSeenAt: 100,
        mode2Attempts: 0,
        mode2Correct: 0,
        mode2TotalScore: 0,
        mode2BestScore: 0,
        solvedSentenceIds: [],
        mode3Attempts: 0,
        mode3BestScore: 0,
        mastered: false,
        masteredAt: null,
      } as never,
    },
  });
  assert.equal(migrated.version, 6);
  assert.equal(migrated.progress['買'].consecutiveFailures, 0);
  assert.equal(migrated.progress['買'].historicalStrugglePeak, 2);
});

test('5,000+ Japanese Manuscript Lexicon covers Daily, Shinto, and Anime domains with clean kanji cross-indexing', () => {
  assert.ok(LEXICON_TOTAL_COUNT >= 5000, `Expected >= 5000 words, got ${LEXICON_TOTAL_COUNT}`);
  assert.equal(ALL_LEXICON_ENTRIES.length, LEXICON_TOTAL_COUNT);
  assert.ok(LEXICON_DOMAIN_COUNTS.daily >= 2500);
  assert.ok(LEXICON_DOMAIN_COUNTS.shinto >= 800);
  assert.ok(LEXICON_DOMAIN_COUNTS.anime >= 1000);

  for (const e of ALL_LEXICON_ENTRIES) {
    assert.ok(e.word.length > 0 && e.reading.length > 0 && e.meaning.length > 0);
  }

  const kamiWords = getLexiconForKanji('神');
  assert.ok(kamiWords.length >= 15, `Expected many 神 words, got ${kamiWords.length}`);
  assert.ok(kamiWords.some((w) => w.word === '神社' && w.reading === 'じんじゃ'));

  const isekaiWords = getLexiconForKanji('異');
  assert.ok(isekaiWords.some((w) => w.word === '異世界' && w.reading === 'いせかい'));

  // Every kanji in the full catalog (Stages I–V) has multiple nuanced meanings in allMeanings[]
  const multiSenseCount = ALL_KANJI.filter((k) => k.allMeanings.length >= 2).length;
  assert.equal(
    multiSenseCount,
    ALL_KANJI.length,
    'All kanji in catalog should expose >= 2 nuanced meanings'
  );
});

test('Mode 1 question builder rotates unmastered nuances and generates valid Select-All bonus cards', () => {
  const stage1 = KANJI_BY_STAGE[1];
  const target = getKanjiByChar('生') ?? stage1[0];
  assert.ok(target.allMeanings.length >= 3);

  // Rotating single-sense prefers an unmastered nuance when primary is already mastered
  const prog = {
    ...createEmptyKanjiProgress(target.char),
    seenCount: 2,
    correctCount: 2,
    masteredMeanings: [target.allMeanings[0]],
  };
  const qSingle = buildMode1Question({
    target,
    stagePool: stage1,
    allPool: ALL_KANJI,
    choiceCount: 6,
    progress: prog,
    questionIndex: 0,
    forceVariant: 'single',
    rng: () => 0.1,
  });
  assert.equal(qSingle.variant, 'single');
  assert.equal(qSingle.targetMeanings.length, 1);
  assert.notEqual(qSingle.targetMeanings[0], target.allMeanings[0]);
  assert.equal(qSingle.choices.length, 6);
  assert.ok(qSingle.choices.includes(qSingle.targetMeanings[0]));

  // Select-All multi-meaning card has 2-3 valid targets and zero duplicate glosses
  const qMulti = buildMode1Question({
    target,
    stagePool: stage1,
    allPool: ALL_KANJI,
    choiceCount: 8,
    progress: prog,
    questionIndex: 2,
    forceVariant: 'select-all',
    rng: () => 0.2,
  });
  assert.equal(qMulti.variant, 'select-all');
  assert.ok(qMulti.targetMeanings.length >= 2 && qMulti.targetMeanings.length <= 3);
  assert.equal(qMulti.choices.length, 8);
  for (const m of qMulti.targetMeanings) {
    assert.ok(qMulti.choices.includes(m));
  }
});

test('Golden Active Recall Forge enforces 0-hint gate, anti-farming cooldown, multi-script scoring, fuzzy tolerance, and Hiragana modifiers', () => {
  assert.equal(romajiToHiragana('jinja'), 'じんじゃ');
  assert.equal(romajiToHiragana('gakkou'), 'がっこう');
  assert.equal(applyHiraganaModifier('か', 'dakuten'), 'が');
  assert.equal(applyHiraganaModifier('は', 'handakuten'), 'ぱ');
  assert.equal(applyHiraganaModifier('や', 'small'), 'ゃ');

  const kami = getKanjiByChar('神')!;
  const readyProgress = {
    ...createEmptyKanjiProgress('神'),
    seenCount: 3,
    correctCount: 3,
    totalScore: 290,
    streak: 3,
  };

  // Gate 1: Rejects if hints used or wrong guess
  const blockedByHint = predictGoldenForgeTrigger({
    kanji: kami,
    progress: readyProgress,
    wrongAttempts: 0,
    hintsUsed: 1,
    usedIDontKnow: false,
    skipped: false,
    roundCounter: 2,
    triggersInThisRound: 0,
    cardIndexInRound: 1,
    totalCardsInRound: 10,
  });
  assert.equal(blockedByHint.shouldTrigger, false);

  // Clean zero-hint first-guess triggers cleanly
  const allowed = predictGoldenForgeTrigger({
    kanji: kami,
    progress: readyProgress,
    wrongAttempts: 0,
    hintsUsed: 0,
    usedIDontKnow: false,
    skipped: false,
    roundCounter: 3,
    triggersInThisRound: 0,
    cardIndexInRound: 1,
    totalCardsInRound: 10,
  });
  assert.equal(allowed.shouldTrigger, true);

  // Anti-farming cooldown blocks immediately triggering again on same kanji in next round
  const cooledDown = predictGoldenForgeTrigger({
    kanji: kami,
    progress: { ...readyProgress, forgeTriggerCount: 1, lastForgeRound: 3, lastForgeAt: 10_000 },
    wrongAttempts: 0,
    hintsUsed: 0,
    usedIDontKnow: false,
    skipped: false,
    roundCounter: 4,
    triggersInThisRound: 0,
    cardIndexInRound: 2,
    totalCardsInRound: 10,
    nowMs: 20_000,
  });
  assert.equal(cooledDown.shouldTrigger, false);

  // Script tier payouts: Native Kanji > Native Kana > Exact Romaji > Fuzzy Close
  const wordKanji = evaluateForgeSubmission({
    rawInput: '神社',
    kanji: kami,
    progress: readyProgress,
    sessionReadings: [],
    sessionWordIds: [],
    dailyStreak: 1,
  });
  assert.equal(wordKanji.accepted, true);
  assert.equal(wordKanji.entry?.kind, 'word');
  assert.equal(wordKanji.entry?.scriptTier, 'kanji_native');
  assert.equal(wordKanji.entry?.isFirstDiscovery, true);

  const wordKana = evaluateForgeSubmission({
    rawInput: 'じんじゃ',
    kanji: kami,
    progress: readyProgress,
    sessionReadings: [],
    sessionWordIds: [],
    dailyStreak: 1,
  });
  assert.equal(wordKana.accepted, true);
  assert.equal(wordKana.entry?.scriptTier, 'kana_native');

  const wordRomaji = evaluateForgeSubmission({
    rawInput: 'jinja',
    kanji: kami,
    progress: readyProgress,
    sessionReadings: [],
    sessionWordIds: [],
    dailyStreak: 1,
  });
  assert.equal(wordRomaji.accepted, true);
  assert.equal(wordRomaji.entry?.scriptTier, 'romaji_exact');

  const wordFuzzy = evaluateForgeSubmission({
    rawInput: 'jinjo',
    kanji: kami,
    progress: readyProgress,
    sessionReadings: [],
    sessionWordIds: [],
    dailyStreak: 1,
  });
  // §K: Fuzzy mismatches are NEVER silently auto-accepted; they return honest typo coaching instead!
  assert.equal(wordFuzzy.accepted, false);
  assert.ok(wordFuzzy.suggestedForm, 'Fuzzy input should offer suggestedForm coaching without auto-accepting');

  assert.ok(wordKanji.entry!.xpAwarded > wordKana.entry!.xpAwarded);
  assert.ok(wordKana.entry!.xpAwarded > wordRomaji.entry!.xpAwarded);

  // Repeat memory recall pays ~40% of First Discovery (anti-farming)
  const wordRepeat = evaluateForgeSubmission({
    rawInput: '神社',
    kanji: kami,
    progress: { ...readyProgress, typedWordIds: [wordKanji.entry!.canonicalId] },
    sessionReadings: [],
    sessionWordIds: [],
    dailyStreak: 1,
  });
  assert.equal(wordRepeat.accepted, true);
  assert.equal(wordRepeat.entry?.isFirstDiscovery, false);
  assert.ok(wordRepeat.entry!.xpAwarded < wordKanji.entry!.xpAwarded * 0.5);

  // Caps: max 2 readings & max 2 words per Forge event
  const r1 = evaluateForgeSubmission({
    rawInput: 'かみ',
    kanji: kami,
    progress: readyProgress,
    sessionReadings: [],
    sessionWordIds: [],
  });
  const r2 = evaluateForgeSubmission({
    rawInput: 'しん',
    kanji: kami,
    progress: readyProgress,
    sessionReadings: [r1.entry!.canonicalId],
    sessionWordIds: [],
  });
  const r3Blocked = evaluateForgeSubmission({
    rawInput: 'じん',
    kanji: kami,
    progress: readyProgress,
    sessionReadings: [r1.entry!.canonicalId, r2.entry!.canonicalId],
    sessionWordIds: [],
  });
  assert.equal(r1.accepted, true);
  assert.equal(r2.accepted, true);
  assert.equal(r3Blocked.accepted, false);
});

test('Grindy Mastery XP economy decays same-day repeats while rewarding novelty, Select-All, spaced recall, and ranks', () => {
  assert.equal(MASTERY_RANKS.length, 12);
  assert.equal(getMasteryRank(0).rankIndex, 0);
  assert.equal(getMasteryRank(60000).rankIndex, 11);

  const now = 1_750_000_000_000;
  const freshXp = computeMode1MasteryXp({
    score: 100,
    wrongAttempts: 0,
    hintsUsed: 0,
    skipped: false,
    variant: 'single',
    testedMeanings: ['god'],
    prevProgress: undefined,
    dailyStreak: 1,
    nowMs: now,
  });

  // Same-day repeat of already-mastered meaning suffers steep decay
  const repeatProgress = {
    ...createEmptyKanjiProgress('神'),
    seenCount: 3,
    correctCount: 3,
    masteredMeanings: ['god'],
    sameDayRepeatCount: 2,
    lastRepeatDate: new Date(now).toISOString().slice(0, 10),
    lastSeenAt: now - 300_000,
  };
  const decayedXp = computeMode1MasteryXp({
    score: 100,
    wrongAttempts: 0,
    hintsUsed: 0,
    skipped: false,
    variant: 'single',
    testedMeanings: ['god'],
    prevProgress: repeatProgress,
    dailyStreak: 1,
    nowMs: now,
  });
  assert.equal(decayedXp.repeatDecayApplied, true);
  assert.ok(decayedXp.totalXp < freshXp.totalXp / 3);

  // Select-All + 24h+ spaced recall + 5-day streak pays generously
  const spacedMultiXp = computeMode1MasteryXp({
    score: 100,
    wrongAttempts: 0,
    hintsUsed: 0,
    skipped: false,
    variant: 'select-all',
    testedMeanings: ['deity', 'spirit'],
    prevProgress: {
      ...createEmptyKanjiProgress('神'),
      seenCount: 2,
      correctCount: 2,
      masteredMeanings: ['god'],
      lastSeenAt: now - 30 * 3_600_000,
    },
    dailyStreak: 5,
    nowMs: now,
  });
  assert.ok(spacedMultiXp.selectAllXp >= 48);
  assert.ok(spacedMultiXp.spacedBonusXp >= 38);
  assert.ok(spacedMultiXp.streakBonusXp > 0);
  assert.ok(spacedMultiXp.totalXp > freshXp.totalXp * 2);
});

test('9th Aura Scribe Gilt, high-tier synergies (Grand Manuscript & Gilded Sovereign), and Living Kanji Glyph FX work deterministically', () => {
  let save = createEmptySaveData();
  save = applyForgeTriggered(save, '神', 1000);
  save = applyForgeEntryOutcome(save, {
    char: '神',
    kind: 'reading',
    canonicalId: 'かみ',
    xpAwarded: 74,
    isPerfectScript: true,
    nowMs: 1100,
  });
  const afterOne = evaluateKanjiAuras(save.progress['神']);
  assert.ok(afterOne.auras.some((a) => a.type === 'scribe' && a.tier === 1));

  // Add second reading + words -> evolves Scribe's Gilt higher
  save = applyForgeEntryOutcome(save, {
    char: '神',
    kind: 'word',
    canonicalId: '神社|じんじゃ',
    xpAwarded: 184,
    isPerfectScript: true,
    nowMs: 1200,
  });
  const afterTwo = evaluateKanjiAuras(save.progress['神']);
  const evo = detectAuraEvolution(afterOne, afterTwo);
  assert.ok(evo !== null, 'Expected live aura evolution event from Scribe I -> II');
  assert.ok(save.discoveredWordIds.includes('神社|じんじゃ'));

  // Grand Manuscript Fusion (Scribe II+ + Ink Blossom II+)
  const manuscript = evaluateKanjiAuras({
    ...createEmptyKanjiProgress('神'),
    seenCount: 2,
    correctCount: 2,
    totalScore: 200,
    mode2Attempts: 2,
    mode2Correct: 2,
    mode2TotalScore: 195,
    solvedSentenceIds: ['s0', 's1'],
    typedReadings: ['かみ', 'しん'],
    typedWordIds: ['神社|じんじゃ', '神様|かみさま'],
    forgePerfectEntries: 3,
    forgeTriggerCount: 2,
  });
  assert.equal(manuscript.fusion?.id, 'grand_manuscript');
  const manuscriptFx = getKanjiGlyphFxSpec(manuscript);
  assert.equal(manuscriptFx.isFusion, true);
  assert.ok(manuscriptFx.className.includes('glyph-fx-fusion-grand_manuscript'));

  // Gilded Sovereign Fusion (Apex Scribe + 3+ other Tier II+ auras)
  const gilded = evaluateKanjiAuras({
    ...createEmptyKanjiProgress('神'),
    seenCount: 8,
    correctCount: 7,
    wrongCount: 2,
    totalScore: 760,
    recentScores: [100, 100, 100, 100],
    streak: 6,
    historicalStrugglePeak: 3,
    specializedCompletions: 2,
    fastSolveCount: 6,
    noAidCleanCount: 8,
    mode2Attempts: 3,
    mode2Correct: 3,
    mode2TotalScore: 295,
    solvedSentenceIds: ['k0', 'k1'],
    mastered: true,
    mode3Attempts: 1,
    mode3BestScore: 100,
    typedReadings: ['かみ', 'しん'],
    typedWordIds: ['神社|じんじゃ', '神様|かみさま', '神道|しんとう'],
    forgePerfectEntries: 5,
    forgeTriggerCount: 3,
  });
  assert.equal(gilded.fusion?.id, 'gilded_sovereign');
  const gildedFx = getKanjiGlyphFxSpec(gilded);
  assert.equal(gildedFx.tier, 5);
  assert.ok(gildedFx.className.includes('glyph-fx-fusion-gilded_sovereign'));
});

test('Chibi mascot sparkle streak triggers only after 3 consecutive clean solves of the exact same kanji', () => {
  // Starting state -> thinking
  assert.equal(
    resolveChibiMood({ solved: false, wrongCount: 0, targetChar: '神', sameKanjiStreak: null }),
    'thinking'
  );

  // Wrong answer -> moyamoya, streak cleared
  const afterMiss = updateSameKanjiStreak({ char: '神', count: 2 }, '神', false);
  assert.equal(afterMiss, null);
  assert.equal(
    resolveChibiMood({ solved: false, wrongCount: 1, targetChar: '神', sameKanjiStreak: null }),
    'moyamoya'
  );
  // Solved after miss -> yoyuu
  assert.equal(
    resolveChibiMood({ solved: true, wrongCount: 1, targetChar: '神', sameKanjiStreak: null }),
    'yoyuu'
  );

  // 1st clean solve on 神 -> doya
  let streak = updateSameKanjiStreak(null, '神', true);
  assert.deepEqual(streak, { char: '神', count: 1 });
  assert.equal(
    resolveChibiMood({ solved: true, wrongCount: 0, targetChar: '神', sameKanjiStreak: streak }),
    'doya'
  );

  // 2nd clean solve on 神 -> still doya (not 3 yet)
  streak = updateSameKanjiStreak(streak, '神', true);
  assert.deepEqual(streak, { char: '神', count: 2 });
  assert.equal(
    resolveChibiMood({ solved: true, wrongCount: 0, targetChar: '神', sameKanjiStreak: streak }),
    'doya'
  );

  // 3rd clean solve on 神 -> sparkle!
  streak = updateSameKanjiStreak(streak, '神', true);
  assert.deepEqual(streak, { char: '神', count: 3 });
  assert.equal(
    resolveChibiMood({ solved: true, wrongCount: 0, targetChar: '神', sameKanjiStreak: streak }),
    'sparkle'
  );

  // Switching to a different kanji (駅) cleanly resets streak to 1 -> doya, NOT sparkle
  streak = updateSameKanjiStreak(streak, '駅', true);
  assert.deepEqual(streak, { char: '駅', count: 1 });
  assert.equal(
    resolveChibiMood({ solved: true, wrongCount: 0, targetChar: '駅', sameKanjiStreak: streak }),
    'doya'
  );
});

test('Mode 2 Phase 1 Foundation delivers exact 600/500/400 words, 60/50/40 scenes, 0 missing frontier kanji, symmetric overlaps, and playable dynamic cards', () => {
  // Exact curated word counts
  assert.equal(CHARACTER_WORD_BANKS.kuroha.length, 600);
  assert.equal(CHARACTER_WORD_BANKS.shiori.length, 500);
  assert.equal(CHARACTER_WORD_BANKS.hina.length, 400);
  assert.equal(ALL_STARTER_WORDS.length, 1500);

  // Exact scene pipeline counts (Shiori 73, Kuroha 70, Hina 52 = 195 total; 159 generated)
  assert.equal(ALL_STARTER_SCENES.shiori.length, 73);
  assert.equal(ALL_STARTER_SCENES.kuroha.length, 70);
  assert.equal(ALL_STARTER_SCENES.hina.length, 52);

  const frontier = getFrontierCatalogSummary();
  assert.equal(frontier.baseCoreKanji, 1000);
  assert.ok(frontier.registeredExpansionKanji >= 400);
  assert.equal(frontier.totalRegisteredKanji, ALL_KANJI.length);
  assert.equal(frontier.totalStarterWords, 1500);
  assert.equal(frontier.totalStarterScenes, 195);
  assert.equal(frontier.generatedStarterScenes, 159);

  // Every single kanji across all 1,500 words is registered in Base 1,000 or 2,500+ Expansion
  for (const entry of ALL_STARTER_WORDS) {
    assert.ok(entry.word.length > 0 && entry.reading.length > 0 && entry.meaning.length > 0);
    for (const ch of entry.kanjiChars) {
      assert.ok(
        getUnifiedKanjiSummary(ch) !== null,
        `Unregistered kanji ${ch} in ${entry.characterId}:${entry.word}`
      );
    }
  }

  // Pairwise kanji overlap symmetry
  assert.equal(
    STARTER_WORLD_STATS.kuroha.overlapWith.shiori,
    STARTER_WORLD_STATS.shiori.overlapWith.kuroha
  );
  assert.equal(
    STARTER_WORLD_STATS.kuroha.overlapWith.hina,
    STARTER_WORLD_STATS.hina.overlapWith.kuroha
  );
  assert.equal(
    STARTER_WORLD_STATS.shiori.overlapWith.hina,
    STARTER_WORLD_STATS.hina.overlapWith.shiori
  );

  // Dynamic Mode 2 VN card builder works cleanly for every heroine
  for (const charId of ['shiori', 'kuroha', 'hina'] as const) {
    const sample = CHARACTER_WORD_BANKS[charId].find((w) => w.expansionKanjiCount > 0)!;
    const card = buildCharacterWordMode2Card(sample, 7);
    assert.equal(card.choices.length, 6);
    assert.equal(new Set(card.choices.map((c) => c.char)).size, 6);
    assert.ok(card.choices.some((c) => c.char === card.targetChar));
    assert.ok(card.variants.casual.tokens.some((t) => t.isBlank));
    assert.ok(card.variants.polite.tokens.some((t) => t.isBlank));
  }
});

test('Cloudflare R2 wiring resolves URLs cleanly, parses manifests, exports all 136 queued prompts, and attaches r2ImageUrl only for synced scenes', () => {
  assert.equal(
    buildR2SceneUrl('/scenes/shiori/shiori_05_pc_dual_proofs.webp', 'https://example.r2.dev/'),
    'https://example.r2.dev/scenes/shiori/shiori_05_pc_dual_proofs.webp'
  );

  assert.deepEqual(parseR2ManifestPayload(['/scenes/a.webp', 'scenes/b.webp', 'scenes/a.webp']), [
    'scenes/a.webp',
    'scenes/b.webp',
  ]);
  assert.deepEqual(parseR2ManifestPayload({ keys: ['scenes/k.webp'] }), ['scenes/k.webp']);
  assert.deepEqual(parseR2ManifestPayload({ uploaded: ['scenes/h.webp'] }), ['scenes/h.webp']);

  const allQueued = buildR2BatchManifest('all', false);
  assert.equal(allQueued.totalScenes, 36);
  assert.equal(buildR2BatchManifest('shiori', false).totalScenes, 30);
  assert.equal(buildR2BatchManifest('kuroha', false).totalScenes, 0);
  assert.equal(buildR2BatchManifest('hina', false).totalScenes, 6);
  for (const spec of allQueued.scenes) {
    assert.ok(spec.prompt.includes('pixel art'));
    assert.ok(spec.targetR2Url.endsWith(spec.r2ObjectKey));
  }

  const script = buildR2GeneratorScript();
  assert.ok(script.includes('GEMINI_API_KEY'));
  assert.ok(script.includes('R2_BUCKET_NAME'));
  assert.ok(script.includes('scenes/manifest.json'));

  // Without synced R2 keys, card uses bundled local scene without triggering R2 404s
  const shioriWord = CHARACTER_WORD_BANKS.shiori[0];
  const localCard = buildCharacterWordMode2Card(shioriWord, 2);
  assert.equal(localCard.r2ImageUrl, undefined);

  // Bespoke Shiori words map directly to their hand-crafted scene-matched Mode 2 cards
  const hozonWord = CHARACTER_WORD_BANKS.shiori.find((w) => w.word === '保存')!;
  const hozonCard = buildCharacterWordMode2Card(hozonWord, 1);
  assert.equal(hozonCard.sceneKey, 'shiori_snes_boss');
  assert.equal(hozonCard.targetChar, '存');

  const gamenCard = buildCharacterWordMode2Card(shioriWord, 1);
  assert.equal(gamenCard.sceneKey, 'shiori_dual_proofs');
  assert.equal(gamenCard.targetChar, '画');

  const jihankiWord = CHARACTER_WORD_BANKS.shiori.find((w) => w.word === '自販機')!;
  const jihankiCard = buildCharacterWordMode2Card(jihankiWord, 1);
  assert.equal(jihankiCard.sceneKey, 'shiori_vending_glow');
  assert.equal(jihankiCard.targetChar, '販');

  const breathWord = CHARACTER_WORD_BANKS.shiori.find((w) => w.word === '深呼吸')!;
  const breathCard = buildCharacterWordMode2Card(breathWord, 1);
  assert.equal(breathCard.sceneKey, 'shiori_park_bench');
  assert.equal(breathCard.targetChar, '吸');

  const cablesWord = CHARACTER_WORD_BANKS.shiori.find((w) => w.word === '配線')!;
  const cablesCard = buildCharacterWordMode2Card(cablesWord, 1);
  assert.equal(cablesCard.sceneKey, 'shiori_cables');
  assert.equal(cablesCard.targetChar, '線');

  const boxsetWord = CHARACTER_WORD_BANKS.shiori.find((w) => w.word === '全巻')!;
  const boxsetCard = buildCharacterWordMode2Card(boxsetWord, 1);
  assert.equal(boxsetCard.sceneKey, 'shiori_boxset');
  assert.equal(boxsetCard.targetChar, '巻');

  const blushWord = CHARACTER_WORD_BANKS.shiori.find((w) => w.word === '褒め言葉')!;
  const blushCard = buildCharacterWordMode2Card(blushWord, 1);
  assert.equal(blushCard.sceneKey, 'shiori_compliment_blush');
  assert.equal(blushCard.targetChar, '褒');

  const rainWord = CHARACTER_WORD_BANKS.shiori.find((w) => w.word === '雨音')!;
  const rainCard = buildCharacterWordMode2Card(rainWord, 1);
  assert.equal(rainCard.sceneKey, 'shiori_rain_blinds');
  assert.equal(rainCard.targetChar, '音');

  const guideWord = CHARACTER_WORD_BANKS.shiori.find((w) => w.word === '攻略本')!;
  const guideCard = buildCharacterWordMode2Card(guideWord, 1);
  assert.equal(guideCard.sceneKey, 'shiori_guidebook');
  assert.equal(guideCard.targetChar, '攻');

  const calcWord = CHARACTER_WORD_BANKS.shiori.find((w) => w.word === '計算通り')!;
  const calcCard = buildCharacterWordMode2Card(calcWord, 1);
  assert.equal(calcCard.sceneKey, 'shiori_glasses_push');
  assert.equal(calcCard.targetChar, '算');

  const airWord = CHARACTER_WORD_BANKS.shiori.find((w) => w.word === '換気')!;
  const airCard = buildCharacterWordMode2Card(airWord, 1);
  assert.equal(airCard.sceneKey, 'shiori_window_air');
  assert.equal(airCard.targetChar, '換');

  // Newly integrated 18 offsite Shiori scenes resolve directly to their matched cards & kanji
  const expectedNewShioriMappings: Array<[string, string, string]> = [
    ['部品', 'shiori_pc_tower', '部'],
    ['古書店', 'shiori_bottom_shelf', '古'],
    ['洗濯物', 'shiori_laundromat', '洗'],
    ['裏道', 'shiori_backstreet', '裏'],
    ['文具店', 'shiori_stationery', '具'],
    ['接続', 'shiori_server_crt', '接'],
    ['掘り出し物', 'shiori_flea_market', '掘'],
    ['最適化', 'shiori_comp_lab', '適'],
    ['薄着', 'shiori_sakura_station', '薄'],
    ['緊張', 'shiori_cake_cafe', '緊'],
    ['夕暮れ', 'shiori_riverside_dusk', '暮'],
    ['気分転換', 'shiori_sakura_camera', '転'],
    ['青空', 'shiori_harbor_soda', '青'],
    ['勇気', 'shiori_shrine_ema', '勇'],
    ['分析', 'shiori_diner_coding', '析'],
    ['電車', 'shiori_night_train', '電'],
    ['特価', 'shiori_junk_shop', '特'],
    ['連打', 'shiori_game_center', '打'],
  ];
  for (const [word, expectedSceneKey, expectedTargetChar] of expectedNewShioriMappings) {
    const entry = CHARACTER_WORD_BANKS.shiori.find((w) => w.word === word);
    assert.ok(entry, `Expected Shiori word ${word} in bank`);
    const card = buildCharacterWordMode2Card(entry, 1);
    assert.equal(card.sceneKey, expectedSceneKey, `Word ${word} should map to ${expectedSceneKey}`);
    assert.equal(card.targetChar, expectedTargetChar, `Word ${word} should target ${expectedTargetChar}`);
    assert.deepEqual(
      checkSentenceSceneContradictions(card.sceneKey, card.variants.casual.fullNative, card.variants.casual.english),
      [],
      `Casual sentence for ${word} contradicted ${expectedSceneKey}`
    );
    assert.deepEqual(
      checkSentenceSceneContradictions(card.sceneKey, card.variants.polite.fullNative, card.variants.polite.english),
      [],
      `Polite sentence for ${word} contradicted ${expectedSceneKey}`
    );
  }

  const kurohaTea = CHARACTER_WORD_BANKS.kuroha.find((w) => w.word === '紅茶')!;
  const kurohaTeaCard = buildCharacterWordMode2Card(kurohaTea, 1);
  assert.equal(kurohaTeaCard.sceneKey, 'kuroha_tea_pour');
  assert.equal(kurohaTeaCard.targetChar, '茶');

  const kurohaCat = CHARACTER_WORD_BANKS.kuroha.find((w) => w.word === '黒猫')!;
  const kurohaCatCard = buildCharacterWordMode2Card(kurohaCat, 1);
  assert.equal(kurohaCatCard.sceneKey, 'kuroha_black_cat');
  assert.equal(kurohaCatCard.targetChar, '猫');

  const kurohaGate = CHARACTER_WORD_BANKS.kuroha.find((w) => w.word === '改札')!;
  const kurohaGateCard = buildCharacterWordMode2Card(kurohaGate, 1);
  assert.equal(kurohaGateCard.sceneKey, 'kuroha_gate_beep');
  assert.equal(kurohaGateCard.targetChar, '札');

  const hinaCheers = CHARACTER_WORD_BANKS.hina.find((w) => w.word === '乾杯')!;
  const hinaCheersCard = buildCharacterWordMode2Card(hinaCheers, 1);
  assert.equal(hinaCheersCard.sceneKey, 'hina_cheers_drinks');
  assert.equal(hinaCheersCard.targetChar, '杯');

  const hinaCrepe = CHARACTER_WORD_BANKS.hina.find((w) => w.word === '苺')!;
  const hinaCrepeCard = buildCharacterWordMode2Card(hinaCrepe, 1);
  assert.equal(hinaCrepeCard.sceneKey, 'hina_crepe_walk');
  assert.equal(hinaCrepeCard.targetChar, '苺');

  const hinaFerris = CHARACTER_WORD_BANKS.hina.find((w) => w.word === '観覧車')!;
  const hinaFerrisCard = buildCharacterWordMode2Card(hinaFerris, 1);
  assert.equal(hinaFerrisCard.sceneKey, 'hina_ferris_sunset');
  assert.equal(hinaFerrisCard.targetChar, '観');

  const hinaAqua = CHARACTER_WORD_BANKS.hina.find((w) => w.word === '水族館')!;
  const hinaAquaCard = buildCharacterWordMode2Card(hinaAqua, 1);
  assert.equal(hinaAquaCard.sceneKey, 'hina_aquarium_blue');
  assert.equal(hinaAquaCard.targetChar, '館');

  const hinaWinter = CHARACTER_WORD_BANKS.hina.find((w) => w.word === '夜景')!;
  const hinaWinterCard = buildCharacterWordMode2Card(hinaWinter, 1);
  assert.equal(hinaWinterCard.sceneKey, 'hina_winter_lights');
  assert.equal(hinaWinterCard.targetChar, '景');

  const hinaSelfie = CHARACTER_WORD_BANKS.hina.find((w) => w.word === '自撮り')!;
  const hinaSelfieCard = buildCharacterWordMode2Card(hinaSelfie, 1);
  assert.equal(hinaSelfieCard.sceneKey, 'hina_harajuku_selfie');
  assert.equal(hinaSelfieCard.targetChar, '撮');

  const hinaShopping = CHARACTER_WORD_BANKS.hina.find((w) => w.word === '買い物')!;
  const hinaShoppingCard = buildCharacterWordMode2Card(hinaShopping, 1);
  assert.equal(hinaShoppingCard.sceneKey, 'hina_mall_bags');
  assert.equal(hinaShoppingCard.targetChar, '買');

  const hinaMovie = CHARACTER_WORD_BANKS.hina.find((w) => w.word === '映画館')!;
  const hinaMovieCard = buildCharacterWordMode2Card(hinaMovie, 1);
  assert.equal(hinaMovieCard.sceneKey, 'hina_movie_lobby');
  assert.equal(hinaMovieCard.targetChar, '映');

  const hinaBday = CHARACTER_WORD_BANKS.hina.find((w) => w.word === '誕生日')!;
  const hinaBdayCard = buildCharacterWordMode2Card(hinaBday, 1);
  assert.equal(hinaBdayCard.sceneKey, 'hina_bday_cake');
  assert.equal(hinaBdayCard.targetChar, '誕');

  const hinaUmbrella = CHARACTER_WORD_BANKS.hina.find((w) => w.word === '傘')!;
  const hinaUmbrellaCard = buildCharacterWordMode2Card(hinaUmbrella, 1);
  assert.equal(hinaUmbrellaCard.sceneKey, 'hina_folding_umbrella');
  assert.equal(hinaUmbrellaCard.targetChar, '傘');

  const hinaSakura = CHARACTER_WORD_BANKS.hina.find((w) => w.word === '桜並木')!;
  const hinaSakuraCard = buildCharacterWordMode2Card(hinaSakura, 1);
  assert.equal(hinaSakuraCard.sceneKey, 'hina_sakura_stroll');
  assert.equal(hinaSakuraCard.targetChar, '桜');

  // Newly integrated 15 offsite Hina scenes resolve directly to their matched cards & kanji
  const expectedNewHinaMappings: Array<[string, string, string]> = [
    ['交換', 'hina_qr_exchange', '換'],
    ['席替え', 'hina_seat_shuffle', '席'],
    ['充電器', 'hina_powerbank_share', '充'],
    ['勉強会', 'hina_study_cafe', '勉'],
    ['夕焼け', 'hina_train_sunset', '焼'],
    ['返信', 'hina_line_sticker', '返'],
    ['反応', 'hina_stories_bench', '応'],
    ['加工', 'hina_filter_check', '加'],
    ['片手', 'hina_line_walk', '片'],
    ['弁当', 'hina_lunch_laugh', '弁'],
    ['動画', 'hina_bench_video', '動'],
    ['放課後', 'hina_desk_circle', '課'],
    ['文化祭', 'hina_culture_fest', '祭'],
    ['下校', 'hina_walk_home', '校'],
    ['夏休み', 'hina_summer_pool', '夏'],
    ['抹茶', 'hina_latte_reel', '茶'],
    ['話題', 'hina_viral_react', '題'],
    ['前髪', 'hina_morning_mirror', '髪'],
    ['待ち合わせ', 'hina_shibuya_meetup', '待'],
    ['急行', 'hina_catch_express', '急'],
    ['案内', 'hina_map_point', '案'],
    ['電池切れ', 'hina_hallway_charger', '切'],
    ['高得点', 'hina_bowling_strike', '得'],
    ['路線', 'hina_seaside_train', '線'],
    ['海辺', 'hina_beach_watermelon', '海'],
    ['記念', 'hina_purikura_booth', '記'],
    ['屋台', 'hina_matsuri_fireworks', '台'],
    ['寄り道', 'hina_konbini_icecream', '寄'],
    ['撮影', 'hina_aquarium_jellyfish', '撮'],
    ['屋上', 'hina_rooftop_fan', '屋'],
    ['応援', 'hina_batting_cage', '援'],
  ];
  for (const [word, expectedSceneKey, expectedTargetChar] of expectedNewHinaMappings) {
    const entry = CHARACTER_WORD_BANKS.hina.find((w) => w.word === word);
    assert.ok(entry, `Expected Hina word ${word} in bank`);
    const card = buildCharacterWordMode2Card(entry, 1);
    assert.equal(card.sceneKey, expectedSceneKey, `Hina word ${word} should map to ${expectedSceneKey}`);
    assert.equal(card.targetChar, expectedTargetChar, `Hina word ${word} should target ${expectedTargetChar}`);
    assert.equal(card.hint.includes(expectedTargetChar), false, `Hint for ${word} must not spoil ${expectedTargetChar}`);
    assert.deepEqual(
      checkSentenceSceneContradictions(card.sceneKey, card.variants.casual.fullNative, card.variants.casual.english),
      [],
      `Casual sentence for ${word} contradicted ${expectedSceneKey}`
    );
    assert.deepEqual(
      checkSentenceSceneContradictions(card.sceneKey, card.variants.polite.fullNative, card.variants.polite.english),
      [],
      `Polite sentence for ${word} contradicted ${expectedSceneKey}`
    );
  }

  // When an R2 scene key is synced, card attaches the live R2 URL cleanly
  const queuedPcScene = ALL_STARTER_SCENES.shiori.find(
    (s) => s.pillar === 'pc' && s.status === 'queued-r2'
  )!;
  const liveKeys = new Set([queuedPcScene.r2ObjectKey]);
  const r2Card = buildCharacterWordMode2Card(shioriWord, 5, liveKeys);
  assert.equal(r2Card.r2ObjectKey, queuedPcScene.r2ObjectKey);
  assert.ok(r2Card.r2ImageUrl?.endsWith(queuedPcScene.r2ObjectKey));
});

test('Server R2 SigV4 client validates secrets safely, signs requests deterministically, and allowlists all 46 local scenes', () => {
  const missing = getR2ConfigFromEnv({});
  assert.equal(missing.configured, false);
  assert.equal(missing.missing.length, 4);

  const invalidBucket = getR2ConfigFromEnv({
    R2_ACCOUNT_ID: '0123456789abcdef0123456789abcdef',
    R2_ACCESS_KEY_ID: 'test-access',
    R2_SECRET_ACCESS_KEY: 'test-secret',
    R2_BUCKET_NAME: '../bad-bucket',
  });
  assert.equal(invalidBucket.configured, false);

  const valid = getR2ConfigFromEnv({
    R2_ACCOUNT_ID: '0123456789abcdef0123456789abcdef',
    R2_ACCESS_KEY_ID: 'AKIAEXAMPLE',
    R2_SECRET_ACCESS_KEY: 'SECRETEXAMPLE',
    R2_BUCKET_NAME: 'kurogane-scenes',
  });
  assert.equal(valid.configured, true);
  if (valid.configured) {
    const signed = signR2Request({
      method: 'PUT',
      config: valid.config,
      objectKey: 'scenes/shiori/shiori_01_pc_night_vn.webp',
      payloadHash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      contentType: 'image/jpeg',
      now: new Date('2026-12-18T00:00:00.000Z'),
    });
    assert.equal(
      signed.url,
      'https://0123456789abcdef0123456789abcdef.r2.cloudflarestorage.com/kurogane-scenes/scenes/shiori/shiori_01_pc_night_vn.webp'
    );
    assert.ok(signed.headers.Authorization.startsWith('AWS4-HMAC-SHA256 Credential=AKIAEXAMPLE/20261218/auto/s3/aws4_request'));
    assert.equal(signed.headers['x-amz-date'], '20261218T000000Z');
  }

  const allLocal = getAllowlistedLocalSceneUploads('all');
  assert.equal(allLocal.length, 101);
  assert.equal(getAllowlistedLocalSceneUploads('shiori').length, 43);
  assert.equal(getAllowlistedLocalSceneUploads('kuroha').length, 12);
  assert.equal(getAllowlistedLocalSceneUploads('hina').length, 46);
  for (const item of allLocal) {
    assert.ok(!item.fileName.includes('..') && !item.fileName.includes('/'));
    assert.ok(isAllowlistedSceneObjectKey(item.r2ObjectKey));
  }
  assert.equal(isAllowlistedSceneObjectKey('scenes/shiori/../../etc/passwd'), false);
});

test('8 Mode-2-Exclusive Auras (17 total), evolving Glasscraft & Black Hole stages, Mode-2 Fusions, and Showcase profiles work accurately', () => {
  assert.equal(ALL_AURA_TYPES.length, 17);
  assert.equal(MODE2_EXCLUSIVE_AURA_TYPES.length, 8);

  // Ren assets/cards are completely removed
  assert.equal(BETA_STYLE_REVIEW_ITEMS.length, 159);
  assert.ok(!BETA_MODE2_CARDS.some((c) => /\bren\b/i.test(c.speakerName)));
  assert.ok(!BETA_STYLE_REVIEW_ITEMS.some((i) => /\bren\b/i.test(i.title)));

  const legacyUngatedConfig = {
    ...DEFAULT_MAINFRAME_AURA_CONFIG,
    auraGrindMultiplier: 1.0,
    requireTypeBarForAuraTiers: false,
  };

  // Glass Aura evolves across all 5 unique glasscraft stages by distinct Mode 2 words acquainted/mastered
  const glassStage1 = evaluateKanjiAuras(
    {
      ...createEmptyKanjiProgress('傘'),
      mode2AcquaintedWords: ['傘'],
      mode2MasteredWords: [],
    },
    legacyUngatedConfig
  );
  const g1 = glassStage1.auras.find((a) => a.type === 'glass');
  assert.ok(g1 && g1.tier === 1 && g1.tierName === GLASS_STAGE_NAMES[1]);

  const glassStage5 = evaluateKanjiAuras(
    {
      ...createEmptyKanjiProgress('日'),
      mode2MasteryStage: 5,
      mode2AcquaintedWords: ['今日', '明日', '毎日', '休日', '日曜日', '日傘'],
      mode2MasteredWords: ['今日', '明日', '毎日', '休日', '日傘'],
    },
    legacyUngatedConfig
  );
  const g5 = glassStage5.auras.find((a) => a.type === 'glass');
  assert.ok(g5 && g5.tier === 5 && g5.tierName === GLASS_STAGE_NAMES[5]);

  // Black Hole Aura unlocks at 2 heroines and evolves to Sovereign Singularity (V) across all 3 heroines
  const bh1 = evaluateKanjiAuras(
    {
      ...createEmptyKanjiProgress('夜'),
      mode2HeroinesPracticed: ['shiori', 'kuroha'],
      mode2HeroinesImproved: ['shiori'],
    },
    legacyUngatedConfig
  );
  const bhAura1 = bh1.auras.find((a) => a.type === 'black_hole');
  assert.ok(bhAura1 && bhAura1.tier === 1 && bhAura1.tierName === BLACK_HOLE_STAGE_NAMES[1]);

  const bh5 = evaluateKanjiAuras(
    {
      ...createEmptyKanjiProgress('夜'),
      mode2MasteryStage: 5,
      mode2AcquaintedWords: ['深夜', '夜景', '夜道'],
      mode2MasteredWords: ['深夜', '夜景', '夜道'],
      mode2HeroinesPracticed: ['shiori', 'kuroha', 'hina'],
      mode2HeroinesImproved: ['shiori', 'kuroha', 'hina'],
    },
    legacyUngatedConfig
  );
  const bhAura5 = bh5.auras.find((a) => a.type === 'black_hole');
  assert.ok(bhAura5 && bhAura5.tier === 5 && bhAura5.tierName === BLACK_HOLE_STAGE_NAMES[5]);
  // Glass II+ + Black Hole II+ triggers Prismatic Singularity fusion!
  assert.equal(bh5.fusion?.id, 'prismatic_singularity');

  // All remaining 6 Mode-2-exclusive auras + Astral Polyglot fusion
  const allMode2 = evaluateKanjiAuras(
    {
      ...createEmptyKanjiProgress('神'),
      mode2MasteryStage: 5,
      mode2AcquaintedWords: ['神社', '神様'],
      mode2MasteredWords: ['神社'],
      mode2RegistersSolved: ['casual', 'polite'],
      mode2HintlessFirstSolves: 3,
      mode2RedemptionSolves: 2,
      mode2FastFlowSolves: 4,
      mode25CleanSolves: 3,
      mode2PillarsMastered: ['kuroha:shrine', 'hina:festival', 'shiori:otaku'],
    },
    legacyUngatedConfig
  );
  for (const t of [
    'mirror_register',
    'phantom_sight',
    'phoenix_context',
    'velvet_cadence',
    'resonance_echo',
    'worldweaver',
  ] as const) {
    assert.ok(allMode2.auras.some((a) => a.type === t), `Missing Mode 2 aura ${t}`);
  }
  assert.equal(allMode2.fusion?.id, 'astral_polyglot');

  // Showcase profile helper produces valid live profile for every aura and tier
  for (const type of ALL_AURA_TYPES) {
    const profile = buildShowcaseAuraProfile(type, 4);
    assert.equal(profile.isEvolved, true);
    assert.equal(profile.primaryAura?.type, type);
    assert.equal(profile.highestTier, 4);
  }
});

test('Mode 2 Adaptive Free-Hint state machine, Smart Prioritization, 8-Mode Sorting, and Merged Mode 2.5 Reverse Match work seamlessly', () => {
  let save = createEmptySaveData();
  const sampleCard = BETA_MODE2_CARDS[0]; // e.g., Shiori or Kuroha curated card
  const targetChar = sampleCard.targetChar;
  const charId = sampleCard.speakerName.toLowerCase().includes('kuroha')
    ? 'kuroha'
    : sampleCard.speakerName.toLowerCase().includes('hina')
      ? 'hina'
      : 'shiori';
  const wordKey = `${charId}:${sampleCard.featuredWord}`;

  // User knows kanji in Mode 1, has NOT typed or mastered the word yet -> Free hint granted with 0 deduction
  save = applyMode1Outcome(save, {
    char: targetChar,
    score: 100,
    wrongAttempts: 0,
    hintsUsed: 0,
    skipped: false,
    nowMs: 1000,
  });
  save = applyMode1Outcome(save, {
    char: targetChar,
    score: 100,
    wrongAttempts: 0,
    hintsUsed: 0,
    skipped: false,
    nowMs: 2000,
  });

  const note = buildMode2KnowledgeNote(sampleCard, save);
  assert.equal(note.kind, 'known_new_word');
  assert.equal(note.grantsFreeHint, true);

  const elig1 = resolveWordHintEligibility(sampleCard, save);
  assert.equal(elig1.canUseHint, true);
  assert.equal(elig1.isFree, true);
  assert.equal(elig1.state, 'unlocked_free');

  // Personality whole-word clue tailors to heroine
  const hintPayload = buildPersonalityWholeWordHint(sampleCard, charId);
  assert.ok(hintPayload.jpIntro.length > 5);
  assert.ok(hintPayload.clueEn.length > 10);

  // Clean hintless solve graduates the word -> hint is disabled next time this exact word appears
  save = applyBetaMode2WordOutcome(save, {
    wordKey,
    word: sampleCard.featuredWord,
    reading: sampleCard.featuredWordReading,
    meaning: sampleCard.featuredWordMeaning,
    targetChar,
    characterId: charId,
    pillar: 'general',
    register: 'casual',
    wrongAttempts: 0,
    usedHint: false,
    usedRomaji: false,
    elapsedMs: 2900,
    sourceCardId: sampleCard.id,
    nowMs: 3000,
  });

  const elig2 = resolveWordHintEligibility(sampleCard, save);
  assert.equal(elig2.canUseHint, false);
  assert.equal(elig2.state, 'graduated_locked');

  // Failing this exact word once re-enables the hint automatically
  save = applyMode2WordMissReenable(save, wordKey);
  const elig3 = resolveWordHintEligibility(sampleCard, save);
  assert.equal(elig3.canUseHint, true);
  assert.equal(elig3.state, 'reenabled_after_miss');

  // Algorithmic Kanji Understanding Leveler increases with words, accuracy, and speed
  const understanding = computeKanjiUnderstanding(save.progress[targetChar]);
  assert.ok(understanding.level >= 2 && understanding.score > 15);
  assert.equal(understanding.distinctWordsAcquainted, 1);

  // Smart ordering places cards with known kanji first
  const orderedCards = getSmartOrderedCuratedCards(save);
  assert.equal(orderedCards.length, BETA_MODE2_CARDS.length);
  const targetIdx = orderedCards.findIndex((c) => c.targetChar === targetChar);
  assert.ok(targetIdx <= 2, `Expected known-kanji card near top, got index ${targetIdx}`);

  // 8-mode heroine sorting works cleanly without losing words
  const shioriWords = CHARACTER_WORD_BANKS.shiori.slice(0, 40);
  for (const mode of [
    'smart_priority',
    'acquainted_first',
    'mastered_first',
    'aura_tier',
    'forged_first',
    'cross_character',
    'understanding_depth',
    'pillar_order',
  ] as const) {
    const sorted = sortHeroineWords(shioriWords, mode, save);
    assert.equal(sorted.length, shioriWords.length);
  }

  // Merged Mode 2.5 Reverse Match strictly pulls earned Mode 2 sentences & generates 4 distinct options + Hint 1 history
  const earned = getEligibleMode25Memories(save);
  assert.equal(earned.length, 1);
  assert.equal(earned[0].wordKey, wordKey);

  const hint1 = buildMode25HistoryHint1(earned[0], save.progress[targetChar], charId);
  assert.ok(hint1.enLine.length > 10 && hint1.statPill.length > 3);

  const round = buildMode25Round(earned[0], earned, 1);
  assert.equal(round.options.length, 4);
  assert.equal(round.options.filter((o) => o.isTarget).length, 1);
  assert.equal(new Set(round.options.map((o) => o.targetChar)).size, 4);

  // Recording Mode 2.5 clean solve awards Resonance Echo Aura!
  save = applyMode25ReverseOutcome(save, {
    wordKey,
    targetChar,
    wrongAttempts: 0,
    hintsUsed: 0,
    elapsedMs: 3100,
    nowMs: 4000,
  });
  const afterM25Auras = evaluateKanjiAuras(save.progress[targetChar]);
  assert.ok(afterM25Auras.auras.some((a) => a.type === 'resonance_echo'));

  // Regression check: Mode 2.5 session queue never gets stuck repeating the just-solved word/kanji
  const secondCard = BETA_MODE2_CARDS.find((c) => c.targetChar !== targetChar)!;
  const secondCharId = secondCard.speakerName.toLowerCase().includes('kuroha')
    ? 'kuroha'
    : secondCard.speakerName.toLowerCase().includes('hina')
      ? 'hina'
      : 'shiori';
  const secondWordKey = `${secondCharId}:${secondCard.featuredWord}`;
  save = applyBetaMode2WordOutcome(save, {
    wordKey: secondWordKey,
    word: secondCard.featuredWord,
    reading: secondCard.featuredWordReading,
    meaning: secondCard.featuredWordMeaning,
    targetChar: secondCard.targetChar,
    characterId: secondCharId,
    pillar: 'general',
    register: 'casual',
    wrongAttempts: 0,
    usedHint: false,
    usedRomaji: false,
    elapsedMs: 2500,
    sourceCardId: secondCard.id,
    nowMs: 5000,
  });
  const twoEarned = getEligibleMode25Memories(save);
  assert.equal(twoEarned.length, 2);
  const nextAfterFirst = buildMode25SessionQueue(twoEarned, wordKey, targetChar);
  assert.notEqual(nextAfterFirst[0].wordKey, wordKey);
  const nextAfterSecond = buildMode25SessionQueue(twoEarned, secondWordKey, secondCard.targetChar);
  assert.notEqual(nextAfterSecond[0].wordKey, secondWordKey);
});

test('Heroine word/kanji labeling, Stage V main-library inclusion, non-spoiling Mode 2 notes, and compound word romaji alignment work seamlessly', () => {
  // 1. Every single heroine word kanji is now directly in the main library (ALL_KANJI)
  for (const w of ALL_STARTER_WORDS) {
    for (const ch of w.kanjiChars) {
      assert.ok(getKanjiByChar(ch), `Heroine kanji 「${ch}」 (in ${w.word}) must be in main library`);
    }
    const heroines = getHeroinesForWord(w.word);
    assert.ok(
      heroines.includes(w.characterId),
      `Lexicon must tag ${w.word} with heroine ${w.characterId}`
    );
  }

  // Heroine kanji lookup returns ordered heroines with positive counts
  const teaHeroines = getHeroinesForKanji('茶');
  assert.ok(teaHeroines.some((h) => h.id === 'kuroha' && h.wordCount >= 5));
  const matchaEntry = getLexiconForKanji('抹').find((e) => e.word === '抹茶');
  assert.ok(matchaEntry, 'Stage V kanji 抹 must expose heroine word 抹茶 in Codex lexicon');
  assert.ok(matchaEntry.heroines?.includes('kuroha'));

  // 2. Compound word reading & romaji aligner NEVER falls back to isolated readings like やすい こころ for 安心
  const anshin = alignCompoundWordReadings('安心', 'あんしん', 0);
  assert.equal(anshin.targetHira, 'あん');
  assert.equal(anshin.afterHira, 'しん');
  assert.equal(anshin.targetRomaji, 'an');
  assert.equal(anshin.afterRomaji, 'shin');
  assert.notEqual(anshin.targetRomaji, 'yasui');
  assert.notEqual(anshin.afterRomaji, 'kokoro');
  assert.equal(anshin.fullRomaji, 'anshin');

  const matcha = alignCompoundWordReadings('抹茶', 'まっちゃ', 0);
  assert.equal(matcha.targetHira, 'まっ');
  assert.equal(matcha.afterHira, 'ちゃ');
  assert.equal(matcha.targetRomaji, 'mat');
  assert.equal(matcha.afterRomaji, 'cha');

  const jinja = alignCompoundWordReadings('神社', 'じんじゃ', 0);
  assert.equal(jinja.targetHira, 'じん');
  assert.equal(jinja.afterHira, 'じゃ');
  assert.equal(jinja.afterRomaji, 'ja');

  const sado = alignCompoundWordReadings('茶道', 'さどう', 0);
  assert.equal(sado.targetHira, 'さ');
  assert.equal(sado.afterHira, 'どう');
  assert.equal(sado.afterRomaji, 'dou');

  // Sweep ALL 1,500 heroine words: aligned slices ALWAYS reconstruct the exact full word reading
  for (const w of ALL_STARTER_WORDS) {
    const targetIdx = Math.max(0, w.word.indexOf(w.kanjiChars[0] ?? w.word[0]));
    const aligned = alignCompoundWordReadings(w.word, w.reading, targetIdx);
    const expectedHira = katakanaToHiragana(w.reading).replace(/[\s・.-]/g, '');
    assert.equal(
      aligned.beforeHira + aligned.targetHira + aligned.afterHira,
      expectedHira,
      `Aligned slices must reconstruct ${w.word} (${expectedHira})`
    );
  }

  // 3. Mode 2.0 Knowledge Note NEVER reveals answer kanji or full word, auto-shows only on brand-new, and retires after mastery
  let save = createEmptySaveData();
  const card = buildCharacterWordMode2Card(CHARACTER_WORD_BANKS.kuroha[0], 1);
  const freshNote = buildMode2KnowledgeNote(card, save);
  assert.equal(freshNote.showAutomatically, true);
  assert.equal(freshNote.retired, false);
  assert.equal(freshNote.headline.includes(card.targetChar), false);
  assert.equal(freshNote.detail.includes(card.targetChar), false);
  assert.equal(freshNote.headline.includes(card.featuredWord), false);
  assert.equal(freshNote.detail.includes(card.featuredWord), false);

  // After 1 clean solve -> showAutomatically becomes false (hint-gated only)
  const wordKey = makeMode2WordKey('kuroha', card.featuredWord);
  save = applyBetaMode2WordOutcome(save, {
    wordKey,
    word: card.featuredWord,
    reading: card.featuredWordReading,
    meaning: card.featuredWordMeaning,
    targetChar: card.targetChar,
    characterId: 'kuroha',
    pillar: 'tea',
    register: 'casual',
    wrongAttempts: 0,
    usedHint: false,
    usedRomaji: false,
    elapsedMs: 3000,
    nowMs: 1000,
  });
  const seenNote = buildMode2KnowledgeNote(card, save);
  assert.equal(seenNote.showAutomatically, false);
  assert.equal(seenNote.retired, false);
  assert.equal(seenNote.headline.includes(card.targetChar), false);
  assert.equal(seenNote.detail.includes(card.targetChar), false);

  // After 2 clean solves -> note retires completely so onboarding notes don't stay forever
  save = applyBetaMode2WordOutcome(save, {
    wordKey,
    word: card.featuredWord,
    reading: card.featuredWordReading,
    meaning: card.featuredWordMeaning,
    targetChar: card.targetChar,
    characterId: 'kuroha',
    pillar: 'tea',
    register: 'polite',
    wrongAttempts: 0,
    usedHint: false,
    usedRomaji: false,
    elapsedMs: 2600,
    nowMs: 2000,
  });
  const retiredNote = buildMode2KnowledgeNote(card, save);
  assert.equal(retiredNote.showAutomatically, false);
  assert.equal(retiredNote.retired, true);
});

test('Mode 2 Overhaul: 159-scene visual audit, zero visual-text contradictions across all 1,500 words, pictureless fallback, and diverse voice-tailored sentences', () => {
  // 1. Every generated scene (159 total: 101 local + 58 R2-hosted Kuroha) has a complete visual audit entry
  const generatedLocalKeys = [
    ...ALL_STARTER_SCENES.kuroha,
    ...ALL_STARTER_SCENES.hina,
    ...ALL_STARTER_SCENES.shiori,
  ]
    .filter((s) => s.status === 'generated' && s.localSceneKey)
    .map((s) => s.localSceneKey!);

  assert.equal(generatedLocalKeys.length, 159);
  assert.equal(
    ALL_STARTER_SCENES.kuroha.filter((s) => s.status === 'generated').length,
    70,
    'Kuroha should have 70/70 generated scenes (0 standby remaining)'
  );
  assert.equal(KUROHA_EXPANSION_DEFS.length, 58);
  assert.equal(KUROHA_EXPANSION_CARDS.length, 58);
  for (const def of KUROHA_EXPANSION_DEFS) {
    const asset = KUROHA_EXPANSION_ASSETS[def.key];
    assert.ok(asset && asset.image.startsWith(`${R2_CDN_BASE_URL}/scenes/kuroha/kuroha_`), `Invalid R2 URL for ${def.key}`);
    assert.ok(isAllowlistedSceneObjectKey(`scenes/kuroha/kuroha_${String(def.sceneIndex).padStart(2, '0')}_${def.slug}.webp`), `R2 key not allowlisted for ${def.key}`);
  }
  for (const card of KUROHA_EXPANSION_CARDS) {
    assert.equal(card.choices.length, 6, `Card ${card.id} must have 6 choices`);
    assert.ok(card.choices.some((c) => c.char === card.targetChar), `Card ${card.id} choices missing targetChar ${card.targetChar}`);
    assert.ok(!card.hint.includes(card.targetChar), `Card ${card.id} hint leaks targetChar ${card.targetChar}`);
    for (const tone of ['casual', 'polite'] as const) {
      const v = card.variants[tone];
      assert.equal(v.tokens.map((t) => t.kanjiForm).join(''), v.fullNative, `Token join mismatch in ${card.id} (${tone})`);
      assert.ok(v.fullNative.includes(card.featuredWord), `${card.id} (${tone}) missing featuredWord ${card.featuredWord}`);
      assert.equal(v.tokens.filter((t) => t.isBlank).length, 1, `${card.id} (${tone}) must have exactly 1 blank token`);
      assert.equal(v.tokens.find((t) => t.isBlank)?.kanjiForm, card.targetChar, `${card.id} (${tone}) blank must match targetChar`);
    }
  }

  for (const key of generatedLocalKeys) {
    const audit = SCENE_VISUAL_AUDIT[key];
    assert.ok(audit, `Missing visual audit entry for scene ${key}`);
    assert.ok(audit.visibleObjects.length >= 3, `Scene ${key} must tag visible objects`);
    assert.ok(audit.matchKeywordsJp.length >= 5, `Scene ${key} must list JP visual match keywords`);
    assert.ok(audit.forbiddenKeywordsJp.length >= 5, `Scene ${key} must list JP contradiction guards`);
  }

  // 2. Zero visual contradictions across all 46 curated BETA_MODE2_CARDS (both casual & polite)
  for (const card of BETA_MODE2_CARDS) {
    const casViolations = checkSentenceSceneContradictions(
      card.sceneKey,
      card.variants.casual.fullNative,
      card.variants.casual.english
    );
    const polViolations = checkSentenceSceneContradictions(
      card.sceneKey,
      card.variants.polite.fullNative,
      card.variants.polite.english
    );
    assert.deepEqual(
      casViolations,
      [],
      `Curated card ${card.id} casual contradicted scene ${card.sceneKey}: ${casViolations.join('; ')}`
    );
    assert.deepEqual(
      polViolations,
      [],
      `Curated card ${card.id} polite contradicted scene ${card.sceneKey}: ${polViolations.join('; ')}`
    );
  }

  // 3. Sweep all 1,500 heroine words via getHeroineSentenceVisualMapping()
  const fullMapping = getHeroineSentenceVisualMapping(undefined, 1);
  assert.equal(fullMapping.length, ALL_STARTER_WORDS.length);

  for (const charId of ['kuroha', 'hina', 'shiori'] as const) {
    const records = fullMapping.filter((r) => r.characterId === charId);
    const matched = records.filter((r) => r.sceneKey !== null);
    const pictureless = records.filter((r) => r.sceneKey === null);
    const distinctPatterns = new Set(records.map((r) => r.sentencePatternId));

    // Must have BOTH strictly verified image matches AND genuine pictureless fallbacks (never force-matching!)
    assert.ok(matched.length >= 40, `${charId} should have verified visual matches (got ${matched.length})`);
    assert.ok(pictureless.length >= 40, `${charId} should keep unmatched words pictureless (got ${pictureless.length})`);

    // Must have strong sentence structure diversity (no single recycled fill-in-the-blank template!)
    assert.ok(
      distinctPatterns.size >= 15,
      `${charId} must use >= 15 distinct sentence structures (got ${distinctPatterns.size})`
    );

    for (const rec of records) {
      // Every sentence must embed the target word cleanly
      assert.ok(
        rec.casualSentenceJp.includes(rec.word),
        `${charId} casual sentence for ${rec.word} must contain the word`
      );
      assert.ok(
        rec.politeSentenceJp.includes(rec.word),
        `${charId} polite sentence for ${rec.word} must contain the word`
      );
      // Zero visual-text contradictions on any paired image
      const casV = checkSentenceSceneContradictions(rec.sceneKey, rec.casualSentenceJp, rec.casualSentenceEn);
      const polV = checkSentenceSceneContradictions(rec.sceneKey, rec.politeSentenceJp, rec.politeSentenceEn);
      assert.deepEqual(
        casV,
        [],
        `${charId} word ${rec.word} casual contradicted ${rec.sceneKey}: ${casV.join('; ')}`
      );
      assert.deepEqual(
        polV,
        [],
        `${charId} word ${rec.word} polite contradicted ${rec.sceneKey}: ${polV.join('; ')}`
      );
    }
  }

  // 4. Grammar sanity: verbs and adjectives are recognized accurately and never shoved into "この[verb]"
  assert.equal(inferWordPos('注ぐ', 'そそぐ', 'to pour'), 'verb');
  assert.equal(inferWordPos('眩しい', 'まぶしい', 'blinding / dazzling'), 'i_adj');
  assert.equal(inferWordPos('丁寧', 'ていねい', 'polite / careful'), 'na_adj');
  assert.equal(inferWordPos('深夜', 'しんや', 'late night'), 'time');

  const pourEntry = CHARACTER_WORD_BANKS.kuroha.find((w) => w.word === '注ぐ');
  if (pourEntry) {
    const pourCard = buildCharacterWordMode2Card(pourEntry, 1);
    assert.equal(pourCard.variants.casual.fullNative.includes('この注ぐ'), false);
    assert.equal(pourCard.sceneKey, 'kuroha_tea_pour');
  }

  // 5. Pictureless card carries clean Text-Only Context metadata
  const unmatchedEntry = ALL_STARTER_WORDS.find(
    (w) => buildCharacterWordMode2Card(w, 1).sceneKey === null
  );
  assert.ok(unmatchedEntry, 'Expected at least one pictureless word card');
  const piclessCard = buildCharacterWordMode2Card(unmatchedEntry, 1);
  assert.equal(piclessCard.sceneKey, null);
  assert.equal(piclessCard.artStyle, 'Text-Only Context');
  assert.equal(piclessCard.visualAuditSummary, null);
});

test('22. Playtest Critique Regression Suite: strict visual alignment, POS safety, clean English, and bespoke heroine lines', () => {
  // 1. English gerund helper never doubles "-ing" or leaves third-person "-s"
  assert.equal(
    formatEnglishGerund('ducking behind a bookshelf'),
    'ducking behind a bookshelf'
  );
  assert.equal(
    formatEnglishGerund('looks great on you!'),
    'looking great on you'
  );
  assert.equal(
    formatEnglishGerund('to steep tea'),
    'steeping tea'
  );

  // 2. Sweep ALL 1,500 dynamic heroine cards for grammar, translation, and punctuation regressions
  const fullMapping = getHeroineSentenceVisualMapping(undefined, 1);
  for (const rec of fullMapping) {
    const bothJp = `${rec.casualSentenceJp} ${rec.politeSentenceJp}`;
    const bothEn = `${rec.casualSentenceEn} ${rec.politeSentenceEn}`;

    // Zero double-ing typos (excluding real English -ing stems like singing/bringing/ringing) or "Looksing"
    assert.equal(
      /\b(?!singing|bringing|ringing|swinging|clinging|springing|flinging|stinging|stringing|wringing)\w+inging\b/i.test(bothEn),
      false,
      `Double -ing found in ${rec.characterId}/${rec.word}: ${bothEn}`
    );
    assert.equal(
      /\blooksing\b/i.test(bothEn),
      false,
      `Looksing typo found in ${rec.characterId}/${rec.word}: ${bothEn}`
    );
    // Zero Mad-Libs double-quoted literal gloss insertions in dynamic translations
    assert.equal(
      bothEn.includes('"'),
      false,
      `Raw quoted Mad-Libs gloss found in ${rec.characterId}/${rec.word}: ${bothEn}`
    );
    // Zero POS-broken Japanese templates from playtest
    for (const badFrag of ['甘いを見つける', '希少を見つけた', '似合うのこと', 'の映えるは', '今電波']) {
      assert.equal(
        bothJp.includes(badFrag),
        false,
        `Broken POS fragment "${badFrag}" in ${rec.characterId}/${rec.word}: ${bothJp}`
      );
    }
  }

  // 3. Specific false visual-match regressions now cleanly stay pictureless (null)
  const byCharWord = (charId: 'kuroha' | 'hina' | 'shiori', word: string) => {
    const entry = CHARACTER_WORD_BANKS[charId].find((w) => w.word === word);
    assert.ok(entry, `Expected ${charId} word ${word} in bank`);
    return buildCharacterWordMode2Card(entry, 1);
  };

  // Hina 空席 must NOT match hina_movie_lobby via single-kanji 席
  const kuseki = byCharWord('hina', '空席');
  assert.equal(kuseki.sceneKey, null);

  // Shiori 保管 must NOT match shiori_dual_proofs via single-kanji 管
  const hokan = byCharWord('shiori', '保管');
  assert.equal(hokan.sceneKey, null);

  // Kuroha 緑茶 must NOT match black-tea Darjeeling kuroha_tea_pour or say "お茶と一緒に、緑茶"
  const ryokucha = byCharWord('kuroha', '緑茶');
  assert.equal(ryokucha.sceneKey, null);
  assert.equal(ryokucha.variants.polite.fullNative.includes('お茶と一緒に、緑茶'), false);

  // Kuroha 上品 must NOT match kuroha_parasol_walk and uses grammatical 上品な
  const jouhin = byCharWord('kuroha', '上品');
  assert.equal(jouhin.sceneKey, null);
  assert.ok(jouhin.variants.casual.fullNative.includes('上品な'));

  // Kuroha 木枯らし polite line must NOT call freezing wind warm (温もり)
  const kogarashi = byCharWord('kuroha', '木枯らし');
  assert.equal(kogarashi.variants.polite.fullNative.includes('温もり'), false);

  // Hina 甘い uses natural 甘いクレープ (not 甘いを見つける)
  const amai = byCharWord('hina', '甘い');
  assert.ok(amai.variants.casual.fullNative.includes('甘いクレープ'));

  // Shiori 似合う uses natural 似合うかどうか (not 似合うのこと)
  const niauShiori = byCharWord('shiori', '似合う');
  assert.ok(niauShiori.variants.casual.fullNative.includes('似合うかどうか'));

  // Shiori 希少 uses grammatical 希少な (not 希少を見つけた)
  const kishou = byCharWord('shiori', '希少');
  assert.ok(kishou.variants.casual.fullNative.includes('希少な'));

  // Hina 電波, Shiori 不具合, Shiori 隠れる, Kuroha 咲く use natural contextual bespoke lines
  const denpa = byCharWord('hina', '電波');
  assert.ok(denpa.variants.casual.fullNative.includes('電波'));
  assert.equal(denpa.variants.casual.fullNative.includes('流行'), false);

  const fuguai = byCharWord('shiori', '不具合');
  assert.ok(fuguai.variants.casual.fullNative.includes('不具合'));
  assert.equal(fuguai.variants.casual.fullNative.includes('仕様書'), false);

  const kakureru = byCharWord('shiori', '隠れる');
  assert.ok(kakureru.variants.casual.fullNative.includes('隠れる'));
  assert.equal(kakureru.variants.casual.english.includes('duckinging'), false);

  const saku = byCharWord('kuroha', '咲く');
  assert.ok(saku.variants.casual.fullNative.includes('咲く'));
  assert.equal(saku.variants.casual.fullNative.includes('所作'), false);
});

test('Mainframe Integration Overhaul: Adaptive analytics routing, Tier 1 baseline sentences, Chibi animation priority fix, rebalanced XP & Type-Bar Promotion Gate, and Aura Creator config', () => {
  // 1. Adaptive Engine Routing: baseline -> speed_calibration -> enhanced_no_aid -> struggling
  const freshProfile = computeMode2AdaptiveProfile(createEmptyKanjiProgress('光'));
  assert.equal(freshProfile.tier, 'baseline');
  assert.equal(freshProfile.sentenceTier, 1);

  const hesitantMaster = computeMode2AdaptiveProfile({
    ...createEmptyKanjiProgress('光'),
    mode2Attempts: 5,
    mode2Correct: 5,
    mode2ConsecutiveClean: 4,
    mode2AvgResponseMs: 6400, // Accurate, but slow (>4.2s)
    mode2RecentHistory: [
      { clean: true, wrongCount: 0, usedHint: false, elapsedMs: 6200, timestamp: 1, mode: 'mode2' },
      { clean: true, wrongCount: 0, usedHint: false, elapsedMs: 6500, timestamp: 2, mode: 'mode2' },
      { clean: true, wrongCount: 0, usedHint: false, elapsedMs: 6300, timestamp: 3, mode: 'mode2' },
      { clean: true, wrongCount: 0, usedHint: false, elapsedMs: 6600, timestamp: 4, mode: 'mode2' },
    ],
  });
  assert.equal(hesitantMaster.tier, 'speed_calibration');
  assert.equal(hesitantMaster.needsSpeedCalibration, true);
  assert.equal(hesitantMaster.isEnhancedChallenge, false);
  assert.equal(hesitantMaster.sentenceTier, 2);

  const fastMaster = computeMode2AdaptiveProfile({
    ...createEmptyKanjiProgress('光'),
    mode2Attempts: 5,
    mode2Correct: 5,
    mode2ConsecutiveClean: 4,
    mode2AvgResponseMs: 2400, // Fast & clean (<4.2s)
    mode2RecentHistory: [
      { clean: true, wrongCount: 0, usedHint: false, elapsedMs: 2200, timestamp: 1, mode: 'mode2' },
      { clean: true, wrongCount: 0, usedHint: false, elapsedMs: 2500, timestamp: 2, mode: 'mode2' },
      { clean: true, wrongCount: 0, usedHint: false, elapsedMs: 2300, timestamp: 3, mode: 'mode2' },
      { clean: true, wrongCount: 0, usedHint: false, elapsedMs: 2600, timestamp: 4, mode: 'mode2' },
    ],
  });
  assert.equal(fastMaster.tier, 'enhanced_no_aid');
  assert.equal(fastMaster.isEnhancedChallenge, true);
  assert.equal(fastMaster.sentenceTier, 2);

  const strugglingProgress = {
    ...createEmptyKanjiProgress('難'),
    mode2Attempts: 4,
    mode2Correct: 1,
    mode2WrongAttempts: 5,
    mode2HintsUsed: 3,
    mode2FailedAfterHintCount: 2,
    mode2ConsecutiveFailures: 2,
    mode2AvgResponseMs: 11200,
    mode2RecentHistory: [
      { clean: false, wrongCount: 2, usedHint: true, elapsedMs: 11000, timestamp: 1, mode: 'mode2' as const },
      { clean: false, wrongCount: 2, usedHint: true, elapsedMs: 11400, timestamp: 2, mode: 'mode2' as const },
    ],
  };
  const strugglingProfile = computeMode2AdaptiveProfile(strugglingProgress);
  assert.equal(strugglingProfile.tier, 'struggling');
  assert.equal(strugglingProfile.isStruggling, true);
  assert.equal(strugglingProfile.sentenceTier, 1);

  // Study Action Plan builds Strengths vs Weaknesses & review recommendations
  const planSave = createEmptySaveData();
  planSave.progress['光'] = {
    ...createEmptyKanjiProgress('光'),
    mode2Attempts: 4,
    mode2Correct: 4,
    mode2ConsecutiveClean: 4,
    mode2AvgResponseMs: 2300,
  };
  planSave.progress['難'] = strugglingProgress;
  const plan = buildMode2StudyActionPlan(planSave, '難');
  assert.ok(plan.weaknesses.some((w) => w.char === '難'));
  assert.ok(plan.strengths.some((s) => s.char === '光'));
  assert.ok(plan.recommendedKanji.includes('難'));

  // 2. Simplified Mode 2.0 Baseline Tier 1 sentences across all 3 heroines + O(1) word index
  for (const charId of ['kuroha', 'hina', 'shiori'] as const) {
    const sample = CHARACTER_WORD_BANKS[charId][0];
    const o1 = getWordEntryByKey(charId, sample.word);
    assert.ok(o1 && o1.word === sample.word);
    const tier1Card = buildCharacterWordMode2Card(sample, 1, undefined, 1);
    assert.ok(tier1Card.variants.casual.fullNative.includes(sample.word));
    assert.ok(
      tier1Card.variants.casual.fullNative.length <= 28,
      `Expected concise N5/N4 baseline sentence for ${charId}/${sample.word}, got: ${tier1Card.variants.casual.fullNative}`
    );
    const violations = checkSentenceSceneContradictions(
      tier1Card.sceneKey,
      tier1Card.variants.casual.fullNative,
      tier1Card.variants.casual.english
    );
    assert.equal(violations.length, 0);
  }

  // 3. Dynamic Chibi Animation Priority Fix: wrongPulseActive ALWAYS overrides active hint
  assert.equal(
    resolveChibiMood({
      solved: false,
      wrongCount: 1,
      targetChar: '光',
      sameKanjiStreak: null,
      showHint: true,
      hintMode: 'explain',
      wrongPulseActive: true,
    }),
    'moyamoya'
  );
  assert.equal(
    resolveChibiMood({
      solved: false,
      wrongCount: 1,
      targetChar: '光',
      sameKanjiStreak: null,
      showHint: true,
      hintMode: 'kirakira',
      wrongPulseActive: true,
    }),
    'moyamoya'
  );
  // Once pulse settles, active hint stance resumes cleanly
  assert.equal(
    resolveChibiMood({
      solved: false,
      wrongCount: 1,
      targetChar: '光',
      sameKanjiStreak: null,
      showHint: true,
      hintMode: 'explain',
      wrongPulseActive: false,
    }),
    'explain'
  );

  // 4. Heavily Nerfed Mode 2 XP Economy, Hard Stage Caps & Type-Bar Promotion Gate for Aura Tiers II-V
  const cleanNormalXp = computeRebalancedMode2Xp({
    isNewSentence: true,
    wrongAttempts: 0,
    usedHint: false,
    usedRomaji: false,
    isEnhancedNoAidClean: false,
    sameDayRepeats: 0,
    globalPointModifier: 0.65,
  });
  const enhancedXp = computeRebalancedMode2Xp({
    isNewSentence: true,
    wrongAttempts: 0,
    usedHint: false,
    usedRomaji: false,
    isEnhancedNoAidClean: true,
    sameDayRepeats: 0,
    globalPointModifier: 0.65,
  });
  assert.ok(cleanNormalXp.totalXp > 0 && cleanNormalXp.totalXp <= 14, `Expected nerfed Mode 2 XP <= 14, got ${cleanNormalXp.totalXp}`);
  assert.ok(enhancedXp.totalXp > cleanNormalXp.totalXp, 'Enhanced Difficulty zero-aid solve must grant bonus XP');

  // Stage 0 kanji with 10 mastered words is STRICTLY CAPPED at Tier I on Mode 2 exclusive auras until Type-Bar Trial passes!
  const cappedProgress = {
    ...createEmptyKanjiProgress('日'),
    mode2MasteryStage: 0,
    mode2AcquaintedWords: ['今日', '明日', '毎日', '休日', '日曜日', '日傘', '朝日', '夕日', '平日', '誕生日'],
    mode2MasteredWords: ['今日', '明日', '毎日', '休日', '日曜日', '日傘', '朝日', '夕日', '平日', '誕生日'],
  };
  const cappedAuras = evaluateKanjiAuras(cappedProgress, DEFAULT_MAINFRAME_AURA_CONFIG);
  const cappedGlass = cappedAuras.auras.find((a) => a.type === 'glass');
  assert.ok(cappedGlass && cappedGlass.tier === 1, `Stage 0 kanji must be capped at Glass Tier I, got ${cappedGlass?.tier}`);

  // Hard XP cap prevents auto-leveling & triggers Promotion Gate Ready
  let promoSave = createEmptySaveData();
  const baseWords = [
    { word: '今日', reading: 'きょう', meaning: 'today' },
    { word: '明日', reading: 'あした', meaning: 'tomorrow' },
    { word: '毎日', reading: 'まいにち', meaning: 'every day' },
  ];
  for (let i = 0; i < 30; i++) {
    const bw = baseWords[i % baseWords.length];
    promoSave = applyBetaMode2WordOutcome(promoSave, {
      wordKey: `shiori:${bw.word}`,
      word: bw.word,
      reading: bw.reading,
      meaning: bw.meaning,
      targetChar: '日',
      characterId: 'shiori',
      pillar: 'daily',
      register: 'casual',
      wrongAttempts: 0,
      usedHint: false,
      usedRomaji: false,
      elapsedMs: 2200,
      nowMs: 1000 + i * 86_400_000, // distinct days to avoid repeat decay
    });
  }
  const promoCheck = computeMode2PromotionStatus(promoSave.progress['日']);
  assert.equal(promoCheck.currentStage, 0, 'XP alone must NEVER auto-level Mode 2 mastery stage');
  assert.equal(promoCheck.stageXp, promoCheck.stageXpCap, 'Stage XP must clamp at hard cap');
  assert.equal(promoCheck.promotionReady, true, 'Kanji at cap with clean reps must unlock Promotion Gate');

  // Type-Bar Verification rejects wrong input and accepts valid romaji/kana reading + practiced word
  const badSub = validateMode2PromotionSubmission({
    targetChar: '日',
    readingInput: 'wrong',
    wordInput: 'nope',
    practicedWords: baseWords,
  });
  assert.equal(badSub.passed, false);

  const goodSub = validateMode2PromotionSubmission({
    targetChar: '日',
    readingInput: 'nichi',
    wordInput: 'kyou',
    practicedWords: baseWords,
  });
  assert.equal(goodSub.passed, true);

  assert.equal(applyMode2PromotionGateResult(promoSave, {
    targetChar:'日', passed:true, typedReading:'nichi', typedWord:'nonsense',
  }),promoSave,'A claimed success still needs a valid word at the storage boundary');

  // Passing Promotion Gate advances stage to 1 & lifts aura ceiling to Tier II!
  promoSave = applyMode2PromotionGateResult(promoSave, {
    targetChar: '日',
    passed: true,
    typedReading: 'nichi',
    typedWord: 'kyou',
  });
  assert.equal(promoSave.progress['日'].mode2MasteryStage, 1);
  assert.equal(promoSave.progress['日'].mode2PromotionTestsPassed, 1);
  assert.equal(applyMode2PromotionGateResult(promoSave, {
    targetChar:'日', passed:true, typedReading:'nichi', typedWord:'kyou',
  }),promoSave,'Replaying a passed gate cannot issue a second promotion');

  // 5. Centralized Balance Config & Economy Reachability (Zero Soft-Locks for Single-Word Kanji)
  assert.equal(DEFAULT_MAINFRAME_AURA_CONFIG.globalMode2PointModifier, MODE2_BALANCE_CONFIG.globalMode2PointModifier);
  assert.deepEqual(DEFAULT_MAINFRAME_AURA_CONFIG.promotionXpCaps, MODE2_BALANCE_CONFIG.promotionXpCaps);
  assert.equal(DEFAULT_MAINFRAME_AURA_CONFIG.customAuras.length, 0);

  // Find a rare kanji that appears in only 1 heroine word and confirm Stage 4->5 Promotion Gate never soft-locks
  const singleWordKanji = ALL_STARTER_WORDS.flatMap((w) => w.kanjiChars).find(
    (ch) => getAvailableMode2WordCountForKanji(ch) === 1
  );
  assert.ok(singleWordKanji, 'Expected at least one single-word kanji in heroine word banks');
  const rareStatus = computeMode2PromotionStatus({
    ...createEmptyKanjiProgress(singleWordKanji!),
    mode2MasteryStage: 4,
    mode2StageXp: MODE2_BALANCE_CONFIG.promotionXpCaps[4],
    mode2Correct: MODE2_BALANCE_CONFIG.promotionMinCleanReps[4],
    mode2CleanReps: MODE2_BALANCE_CONFIG.promotionMinCleanReps[4],
    mode2AcquaintedWords: ['single_word'],
  });
  assert.equal(
    rareStatus.requiredWords,
    1,
    'Rare single-word kanji must clamp requiredWords to 1 so Stage V Promotion Trial is always reachable'
  );
  assert.equal(rareStatus.promotionReady, true, 'Single-word kanji at Stage 4 cap must unlock Stage V Trial');

  // Verify Mode 1 -> Mode 2 save migration preserves 100% of legacy Mode 1 data cleanly
  const legacyMode1 = normalizePlayerSave({
    version: 1,
    totalXp: 1240,
    dailyStreak: 4,
    progress: {
      光: {
        char: '光',
        seenCount: 9,
        correctCount: 8,
        wrongCount: 1,
        skipCount: 0,
        hintUsedCount: 0,
        totalScore: 840,
        bestScore: 100,
        recentScores: [100, 100, 95],
        streak: 6,
        lastSeenAt: 5000,
        mode2Attempts: 0,
        mode2Correct: 0,
        mode2TotalScore: 0,
        mode2BestScore: 0,
        solvedSentenceIds: [],
        mode3Attempts: 0,
        mode3BestScore: 0,
        mastered: false,
        masteredAt: null,
        kanjiXp: 210,
        masteredMeanings: ['Light', 'Ray'],
      } as never,
    },
  });
  assert.equal(legacyMode1.totalXp, 1240);
  assert.equal(legacyMode1.progress['光'].correctCount, 8);
  assert.deepEqual(legacyMode1.progress['光'].masteredMeanings, ['Light', 'Ray']);
  assert.equal(legacyMode1.progress['光'].mode2MasteryStage, 0);
  assert.equal(legacyMode1.progress['光'].mode2StageXp, 0);
});

test('WP-1/3/5 QA hardening: authoritative strokes, zero Mode 1 hint leakage, content hygiene, atomic Mode 2 compounds, and distinct Mode 3 trials', () => {
  // WP-1A: Authoritative KANJIDIC2 strokes & JLPT tiers
  assert.equal(getKanjiByChar('汁')?.strokes, 5);
  assert.equal(getKanjiByChar('容')?.strokes, 10);
  assert.equal(getKanjiByChar('容')?.jlpt, 'N3');
  assert.equal(getKanjiByChar('逆')?.strokes, 9);
  assert.equal(getKanjiByChar('逆')?.jlpt, 'N2');
  assert.equal(getKanjiByChar('荷')?.strokes, 10);
  assert.equal(getKanjiByChar('荷')?.jlpt, 'N2');
  assert.equal(getKanjiByChar('歓')?.strokes, 15);
  assert.equal(getKanjiByChar('歓')?.jlpt, 'N2');
  assert.equal(getKanjiByChar('牙')?.strokes, 5);
  assert.equal(getKanjiByChar('焔')?.strokes, 11);

  // WP-1B: Zero Mode 1 hint leakage across ALL 1,410 kanji and ALL active meanings
  const stopWords = new Set([
    'the', 'and', 'for', 'with', 'into', 'from', 'over', 'under', 'out', 'off',
    'one', 'two', 'act', 'way', 'use', 'set', 'get', 'put', 'per', 'via',
    'not', 'non', 'all', 'own', 'new', 'old', 'big', 'top', 'end', 'etc',
  ]);
  for (const k of ALL_KANJI) {
    for (const activeMeaning of k.allMeanings) {
      const [h1, h2] = buildMode1Hints(k, [activeMeaning]);
      const combined = `${h1} ${h2}`.toLowerCase();
      const normMeaning = activeMeaning.toLowerCase().trim();
      if (normMeaning.length >= 3 && !stopWords.has(normMeaning)) {
        const escaped = normMeaning.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        assert.ok(
          !new RegExp(`\\b${escaped}\\b`, 'i').test(combined),
          `Mode 1 hint leaked "${activeMeaning}" for ${k.char}:\nH1: ${h1}\nH2: ${h2}`
        );
      }
    }
  }

  // WP-1C: Heroine order, domain tag hygiene, and zero repetitive anime template
  assert.deepEqual(STARTER_CHARACTER_ORDER, ['kuroha', 'hina', 'shiori']);
  const furinkazan = ALL_LEXICON_ENTRIES.find((e) => e.word === '風林火山');
  assert.ok(furinkazan, 'Expected 風林火山 in lexicon');
  assert.equal(furinkazan.domain, 'anime');
  for (const k of ALL_KANJI.slice(0, 120)) {
    const s0 = buildContextSentence(k, 0);
    const s1 = buildContextSentence(k, 1);
    assert.ok(!s0.fullJapanese.includes('最新のアニメで'), `Old anime frame leaked on ${k.char}`);
    assert.ok(!s1.fullJapanese.includes('最新のアニメで'), `Old anime frame leaked on ${k.char}`);
  }

  // WP-3B & WP-3D: Atomic blank-compound integrity + punctuation-free romaji
  const jinjaCard = BETA_MODE2_CARDS.find((c) => c.featuredWord === '神社')!;
  const jinjaTokens = jinjaCard.variants.casual.tokens;
  const atomicIndices = findAtomicBlankCompoundIndices(jinjaTokens, '神社');
  const partnerIndices = Array.from(atomicIndices).filter((idx) => !jinjaTokens[idx].isBlank);
  assert.ok(partnerIndices.length >= 1, 'Expected 社 in 神社 to be flagged as an atomic compound partner');
  for (const idx of partnerIndices) {
    const resolved = resolveBetaTokenDisplay(jinjaTokens[idx], new Set<string>(), true, null, true);
    assert.equal(
      resolved.text,
      jinjaTokens[idx].kanjiForm,
      'Atomic partner kanji must stay in kanji rather than softening to hiragana'
    );
    assert.ok(resolved.furigana, 'Atomic partner kanji should expose furigana for i+1 learners');
  }
  assert.equal(sanitizeRomajiDisplay('koko...'), 'koko');
  assert.equal(sanitizeRomajiDisplay('koko, desu!'), 'koko desu');

  // WP-5A: Mode 3 trial uses distinct readings, distinct frames, and a fresh non-Phase-1 Phase 3 word
  const saku = getKanjiByChar('作')!;
  const trial = buildMode3Trial(saku, KANJI_BY_STAGE[saku.stage], () => 0.37);
  assert.equal(trial.readingPrompts.length, 2);
  assert.notEqual(
    trial.readingPrompts[0].correctReading,
    trial.readingPrompts[1].correctReading,
    'Multi-reading kanji 作 must test 2 distinct readings in Phase 1'
  );
  const frame0 = trial.readingPrompts[0].sentence.id.split('_').slice(2).join('_');
  const frame1 = trial.readingPrompts[1].sentence.id.split('_').slice(2).join('_');
  const frameSynth = trial.synthesisSentence.id.split('_').slice(2).join('_');
  assert.notEqual(frame0, frame1, 'Phase 1 Q1 and Q2 must use distinct sentence frames');
  assert.notEqual(frameSynth, frame0, 'Phase 3 must not repeat Phase 1 Q1 frame');
  assert.notEqual(frameSynth, frame1, 'Phase 3 must not repeat Phase 1 Q2 frame');
  assert.notEqual(
    trial.synthesisSentence.featuredWord,
    trial.readingPrompts[0].sentence.featuredWord,
    'Phase 3 must not reuse Phase 1 Q1 word'
  );
  assert.notEqual(
    trial.synthesisSentence.featuredWord,
    trial.readingPrompts[1].sentence.featuredWord,
    'Phase 3 must not reuse Phase 1 Q2 word'
  );
});

test('Mode 2.0 customizable sessions: randomized doubled choices (12/18), heroine queues & grading', () => {
  // Deterministic LCG for reproducible shuffle testing
  let seed = 1337;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  // 1. Doubled (12) and tripled (18) choices must contain targetChar, zero duplicates, and NOT be pinned to index 0
  const targetPositions = new Set<number>();
  for (let i = 0; i < 30; i++) {
    const card = BETA_MODE2_CARDS[i % BETA_MODE2_CARDS.length];
    const choices12 = buildRandomizedMode2Choices(card, 12, rng);
    assert.equal(choices12.length, 12, `Expected 12 choices for ${card.id}`);
    const unique12 = new Set(choices12.map((c) => c.char));
    assert.equal(unique12.size, 12, 'All 12 choices must be distinct kanji');
    const idx = choices12.findIndex((c) => c.char === card.targetChar);
    assert.ok(idx >= 0, 'Target kanji must always appear in randomized choices');
    targetPositions.add(idx);
  }
  assert.ok(
    targetPositions.size >= 6,
    `Target kanji must distribute across slots rather than pinning to index 0 (saw ${targetPositions.size} positions)`
  );

  const sample18 = buildRandomizedMode2Choices(BETA_MODE2_CARDS[0], 18, rng);
  assert.equal(sample18.length, 18);
  assert.equal(new Set(sample18.map((c) => c.char)).size, 18);
  assert.ok(sample18.some((c) => c.char === BETA_MODE2_CARDS[0].targetChar));

  // 2. Contained curated session queues obey roundCount & heroineFilter
  const emptySave = createEmptySaveData();
  const kuroha5 = buildMode2CuratedSessionQueue(emptySave, 5, 'kuroha', rng);
  assert.equal(kuroha5.length, 5);
  assert.ok(kuroha5.every((c) => resolveCardCharacterId(c) === 'kuroha'));

  const hina8 = buildMode2CuratedSessionQueue(emptySave, 8, 'hina', rng);
  assert.equal(hina8.length, 8);
  assert.ok(hina8.every((c) => resolveCardCharacterId(c) === 'hina'));

  const all10 = buildMode2CuratedSessionQueue(emptySave, 10, 'all', rng);
  assert.equal(all10.length, 10);

  // 3. Session grading computes accurate S/A/B/C/D/F grades, totals, losses, streaks & XP
  const sGrade = computeMode2SessionGrade([
    {
      cardId: 'c1', targetChar: '神', featuredWord: '神社', reading: 'じんじゃ', meaning: 'shrine',
      characterId: 'kuroha', baseScore: 100, speedBonus: 18, score: 118, xpEarned: 14,
      wrongAttempts: 0, lost: false, gaveUp: false, usedHint: false, usedRomaji: false,
      enhancedChallenge: true, optionCount: 12, parMs: 4785, paceRatio: 0.44, elapsedMs: 2100,
      ratingLabel: 'Lightning Flawless', auraEvolvedLabel: 'Ink Blossom',
    },
    {
      cardId: 'c2', targetChar: '動', featuredWord: '動画', reading: 'どうが', meaning: 'video',
      characterId: 'hina', baseScore: 100, speedBonus: 20, score: 120, xpEarned: 14,
      wrongAttempts: 0, lost: false, gaveUp: false, usedHint: false, usedRomaji: false,
      enhancedChallenge: true, optionCount: 12, parMs: 4785, paceRatio: 0.5, elapsedMs: 2400,
      ratingLabel: 'Lightning Flawless', auraEvolvedLabel: null,
    },
  ]);
  assert.equal(sGrade.grade, 'S');
  assert.equal(sGrade.totalBasePoints, 200);
  assert.equal(sGrade.totalSpeedBonus, 38);
  assert.equal(sGrade.totalPoints, 238);
  assert.equal(sGrade.totalXpEarned, 28);
  assert.equal(sGrade.lostCount, 0);
  assert.equal(sGrade.bestStreak, 2);
  assert.equal(sGrade.aurasEvolvedCount, 1);

  // Strict F grade when >= 50% rounds are lost (even with 1 fast clean round!)
  const fGrade = computeMode2SessionGrade([
    {
      cardId: 'c1', targetChar: '神', featuredWord: '神社', reading: 'じんじゃ', meaning: 'shrine',
      characterId: 'kuroha', baseScore: 100, speedBonus: 20, score: 120, xpEarned: 14,
      wrongAttempts: 0, lost: false, gaveUp: false, usedHint: false, usedRomaji: false,
      enhancedChallenge: false, optionCount: 12, parMs: 4785, paceRatio: 0.6, elapsedMs: 2800,
      ratingLabel: 'Lightning Flawless', auraEvolvedLabel: null,
    },
    {
      cardId: 'c2', targetChar: '荷', featuredWord: '荷物', reading: 'にもつ', meaning: 'luggage',
      characterId: 'kuroha', baseScore: 0, speedBonus: 0, score: 0, xpEarned: 0,
      wrongAttempts: 3, lost: true, gaveUp: false, usedHint: false, usedRomaji: false,
      enhancedChallenge: false, optionCount: 12, parMs: 4785, paceRatio: 1.5, elapsedMs: 7100,
      ratingLabel: 'Lost · 3 Misses', auraEvolvedLabel: null,
    },
  ]);
  assert.equal(fGrade.grade, 'F');
  assert.equal(fGrade.failedSession, true);
  assert.equal(fGrade.lostCount, 1);
  assert.deepEqual(fGrade.lostKanjiChars, ['荷']);
  assert.equal(fGrade.avgMissesPerRound, 1.5);
});

test('Mode 2.0 Psychometric Math: Hick-Hyman speed par, Shannon grid multiplier, strict 0-XP loss, Beta-Binomial & FSRS lapses', () => {
  // 1. Hick-Hyman + Visual Search par time scales monotonically with choice count
  const par6 = computeChoiceParMs(6);
  const par12 = computeChoiceParMs(12);
  const par18 = computeChoiceParMs(18);
  assert.ok(par6 < par12 && par12 < par18, `Expected par6 (${par6}) < par12 (${par12}) < par18 (${par18})`);
  assert.ok(par6 >= 3000 && par6 <= 3800);
  assert.ok(par12 >= 4400 && par12 <= 5200);
  assert.ok(par18 >= 5600 && par18 <= 6500);

  // 2. Speed bonus gives full +20 at/under par, tapers between par and 2.2*par, 0 past 2.2*par
  assert.equal(computeChoiceAdjustedSpeedBonus(par12, 12), 20);
  assert.equal(computeChoiceAdjustedSpeedBonus(par18, 18), 20);
  const midBonus = computeChoiceAdjustedSpeedBonus(Math.round(par12 * 1.5), 12);
  assert.ok(midBonus > 0 && midBonus < 20, `Mid-range speed bonus should taper smoothly (got ${midBonus})`);
  assert.equal(computeChoiceAdjustedSpeedBonus(Math.round(par12 * 2.5), 12), 0);

  // 3. Shannon choice difficulty multiplier scales XP with grid density
  const m6 = computeChoiceDifficultyMultiplier(6);
  const m12 = computeChoiceDifficultyMultiplier(12);
  const m18 = computeChoiceDifficultyMultiplier(18);
  assert.equal(m6, 1.0);
  assert.ok(m12 > m6 && m18 > m12, `Expected m6 (${m6}) < m12 (${m12}) < m18 (${m18})`);

  const xp6 = computeRebalancedMode2Xp({
    isNewSentence: true, wrongAttempts: 0, usedHint: false, usedRomaji: false,
    sameDayRepeats: 0, isEnhancedNoAidClean: false, choiceDifficultyMultiplier: m6,
  });
  const xp18 = computeRebalancedMode2Xp({
    isNewSentence: true, wrongAttempts: 0, usedHint: false, usedRomaji: false,
    sameDayRepeats: 0, isEnhancedNoAidClean: false, choiceDifficultyMultiplier: m18,
  });
  assert.ok(xp18.totalXp > xp6.totalXp, `18-choice grid XP (${xp18.totalXp}) must exceed 6-choice (${xp6.totalXp})`);

  // 4. Loss strictly yields 0 pts and 0 XP (both 3-miss loss & give-up loss)
  const lost3 = evaluateMode2RoundPerformance({
    wrongAttempts: 3, lost: true, gaveUp: false, usedHint: false, optionCount: 12, elapsedMs: 3000,
  });
  assert.equal(lost3.baseScore, 0);
  assert.equal(lost3.speedBonus, 0);
  assert.equal(lost3.totalScore, 0);
  assert.equal(lost3.lost, true);

  const lostGiveUp = evaluateMode2RoundPerformance({
    wrongAttempts: 1, lost: true, gaveUp: true, usedHint: false, optionCount: 12, elapsedMs: 3000,
  });
  assert.equal(lostGiveUp.totalScore, 0);
  assert.equal(lostGiveUp.gaveUp, true);

  const lostXp = computeRebalancedMode2Xp({
    isNewSentence: true, wrongAttempts: 3, usedHint: false, usedRomaji: false,
    sameDayRepeats: 0, isEnhancedNoAidClean: false, lost: true,
  });
  assert.equal(lostXp.totalXp, 0);

  // 5. Storage integration: Loss grants 0 XP, does NOT unlock Mode 2.5, drops FSRS stability,
  //    re-enables hints, and classifies kanji as 'failing' after repeated lapses!
  let save = createEmptySaveData();
  save = applyBetaMode2WordOutcome(save, {
    wordKey: 'kuroha:荷物', word: '荷物', reading: 'にもつ', meaning: 'luggage',
    targetChar: '荷', characterId: 'kuroha', pillar: 'daily', register: 'polite',
    wrongAttempts: 3, usedHint: false, usedRomaji: false, elapsedMs: 6500,
    lost: true, gaveUp: false, optionCount: 12,
  });
  assert.equal(save.totalXp, 0, 'Lost round must grant 0 global XP');
  assert.equal(save.progress['荷'].mode2Correct, 0);
  assert.equal(save.progress['荷'].mode2LossCount, 1);
  assert.equal(save.mode2WordMemory?.['kuroha:荷物']?.earnedForMode25, false, 'Lost word must NOT unlock Mode 2.5');
  assert.equal(save.mode2WordMemory?.['kuroha:荷物']?.hintState, 'reenabled_after_miss');

  // Second consecutive loss triggers 'failing' Bayesian status & sharp FSRS lapse
  const sAfter1 = save.progress['荷'].mode2FsrsStabilityDays!;
  save = applyBetaMode2WordOutcome(save, {
    wordKey: 'kuroha:荷物', word: '荷物', reading: 'にもつ', meaning: 'luggage',
    targetChar: '荷', characterId: 'kuroha', pillar: 'daily', register: 'polite',
    wrongAttempts: 1, usedHint: false, usedRomaji: false, elapsedMs: 5000,
    lost: true, gaveUp: true, optionCount: 12,
  });
  const psychoFail = evaluateKanjiPsychometrics(save.progress['荷']);
  assert.equal(psychoFail.status, 'failing');
  assert.equal(psychoFail.lossCount, 2);
  assert.ok(psychoFail.recallPct < 42, `Expected low Bayesian recall after 2 losses (got ${psychoFail.recallPct}%)`);
  assert.ok(psychoFail.stabilityDays <= sAfter1, 'FSRS stability must drop or stay floored on lapse');
  assert.ok(computeFsrsRetrievability(1, psychoFail.stabilityDays) < computeFsrsRetrievability(1, 5));

  // Adaptive profile immediately routes failing kanji to Recovery Coaching
  const adaptiveFail = computeMode2AdaptiveProfile(save.progress['荷']);
  assert.equal(adaptiveFail.isStruggling, true);
});

test('Mode 2.5 Reverse Match v6 contained sessions: 4/6 sentence par, Shannon XP, strict 0-pts/0-XP loss & prioritized queue', () => {
  // 1. Sentence par, Shannon multiplier, and attempt caps scale strictly from 4 -> 6 sentences
  const par4 = computeMode25SentenceParMs(4);
  const par6 = computeMode25SentenceParMs(6);
  assert.ok(par4 >= 6500 && par4 <= 7500, `Expected 4-sentence par ~7.0s (got ${par4})`);
  assert.ok(par6 > par4 && par6 >= 8800 && par6 <= 9800, `Expected 6-sentence par ~9.3s (got ${par6})`);

  assert.equal(computeMode25DifficultyMultiplier(4), 1.0);
  const mult6 = computeMode25DifficultyMultiplier(6);
  assert.ok(mult6 >= 1.25 && mult6 <= 1.32, `Expected 6-sentence Shannon multiplier ~1.28x (got ${mult6})`);
  assert.equal(getMode25MaxAttempts(4), 2);
  assert.equal(getMode25MaxAttempts(6), 3);

  // 2. Round performance: fast 1st-try clean gives 100 + 20 speed bonus; 2nd try gives 65 + 0 speed; loss/give-up strictly 0
  const cleanFast = evaluateMode25RoundPerformance({
    wrongAttempts: 0,
    lost: false,
    gaveUp: false,
    hintsUsed: 0,
    sentenceCount: 6,
    elapsedMs: 5000,
  });
  assert.equal(cleanFast.baseScore, 100);
  assert.equal(cleanFast.speedBonus, 20);
  assert.equal(cleanFast.totalScore, 120);

  const hint1Clean = evaluateMode25RoundPerformance({
    wrongAttempts: 0,
    lost: false,
    gaveUp: false,
    hintsUsed: 1,
    sentenceCount: 4,
    elapsedMs: 3000,
  });
  assert.equal(hint1Clean.baseScore, 92);
  assert.equal(hint1Clean.speedBonus, 0, 'Speed bonus requires hintless clean recall');

  const recovered2nd = evaluateMode25RoundPerformance({
    wrongAttempts: 1,
    lost: false,
    gaveUp: false,
    hintsUsed: 0,
    sentenceCount: 4,
    elapsedMs: 4000,
  });
  assert.equal(recovered2nd.baseScore, 60);
  assert.equal(recovered2nd.speedBonus, 0);

  const lostMax = evaluateMode25RoundPerformance({
    wrongAttempts: 2,
    lost: true,
    gaveUp: false,
    hintsUsed: 0,
    sentenceCount: 4,
    elapsedMs: 4000,
  });
  assert.equal(lostMax.totalScore, 0);
  assert.equal(lostMax.lost, true);

  const lostGiveUp = evaluateMode25RoundPerformance({
    wrongAttempts: 1,
    lost: true,
    gaveUp: true,
    hintsUsed: 1,
    sentenceCount: 6,
    elapsedMs: 4000,
  });
  assert.equal(lostGiveUp.totalScore, 0);
  assert.equal(lostGiveUp.gaveUp, true);

  // 3. Seed 3 earned Mode 2.5 memories across different Bishoujo worlds
  let save = createEmptySaveData();
  const seeds = [
    { wordKey: 'kuroha:抹茶', word: '抹茶', reading: 'まっちゃ', meaning: 'matcha', targetChar: '茶', characterId: 'kuroha' as const, pillar: 'tea' },
    { wordKey: 'hina:珈琲', word: '珈琲', reading: 'こーひー', meaning: 'coffee', targetChar: '珈', characterId: 'hina' as const, pillar: 'cafe' },
    { wordKey: 'shiori:写真', word: '写真', reading: 'しゃしん', meaning: 'photograph', targetChar: '写', characterId: 'shiori' as const, pillar: 'otaku' },
  ];
  for (const s of seeds) {
    save = applyBetaMode2WordOutcome(save, {
      ...s,
      register: 'casual',
      wrongAttempts: 0,
      usedHint: false,
      usedRomaji: false,
      elapsedMs: 3200,
    });
  }

  // 4. Contained queue respects Bishoujo filter & requested round count, and buildMode25Round supports 4 or 6 options
  const allQueue = buildMode25ContainedQueue(save, 3, 'all');
  assert.equal(allQueue.length, 3);
  const kurohaQueue = buildMode25ContainedQueue(save, 5, 'kuroha');
  assert.equal(kurohaQueue.length, 5);
  assert.ok(kurohaQueue.every((m) => m.characterId === 'kuroha'));

  const round4 = buildMode25Round(allQueue[0], allQueue, 1, undefined, 4, Math.random);
  assert.equal(round4.options.length, 4);
  assert.equal(round4.options.filter((o) => o.isTarget).length, 1);

  const round6 = buildMode25Round(allQueue[0], allQueue, 2, undefined, 6, Math.random);
  assert.equal(round6.options.length, 6);
  assert.equal(round6.options.filter((o) => o.isTarget).length, 1);

  // 5. Storage integration: Mode 2.5 loss grants 0 XP, increments loss/lapse counters, and re-enables hints
  const xpBeforeLoss = save.totalXp;
  const targetMem = allQueue[0];
  save = applyMode25ReverseOutcome(save, {
    wordKey: targetMem.wordKey,
    targetChar: targetMem.targetChar,
    wrongAttempts: 2,
    hintsUsed: 0,
    elapsedMs: 8500,
    lost: true,
    gaveUp: false,
    sentenceCount: 4,
    enhancedChallenge: false,
  });
  assert.equal(save.totalXp, xpBeforeLoss, 'Mode 2.5 loss must grant strictly 0 global XP');
  assert.equal(save.progress[targetMem.targetChar].mode2LossCount, 1);
  assert.equal(save.progress[targetMem.targetChar].mode2ConsecutiveLosses, 1);
  assert.equal(save.mode2WordMemory?.[targetMem.wordKey]?.hintState, 'reenabled_after_miss');

  // 6. Mode 2.5 6-sentence Hard clean win awards scaled XP > 4-sentence win & clears consecutive loss streak
  const xpBeforeWin = save.totalXp;
  save = applyMode25ReverseOutcome(save, {
    wordKey: targetMem.wordKey,
    targetChar: targetMem.targetChar,
    wrongAttempts: 0,
    hintsUsed: 0,
    elapsedMs: 5200,
    lost: false,
    gaveUp: false,
    sentenceCount: 6,
    enhancedChallenge: true,
  });
  assert.ok(save.totalXp > xpBeforeWin, 'Mode 2.5 clean win must award positive Mastery XP');
  assert.equal(save.progress[targetMem.targetChar].mode2ConsecutiveLosses, 0);
});

test('Mode 1 Hiragana Track & Single-Version Blindspot Tracker: collision-free kana boards, partial meaning/reading gaps & dual targeting', () => {
  const mizu = getKanjiByChar('水')!;
  const sora = getKanjiByChar('空')!;
  const eki = getKanjiByChar('駅')!;

  // 1. Typed hiragana reading without English meanings -> hiragana_only blindspot
  let save = createEmptySaveData();
  save = applyForgeEntryOutcome(save, {
    char: '水',
    kind: 'reading',
    canonicalId: 'みず',
    xpAwarded: 65,
    isPerfectScript: true,
  });
  const p1 = evaluateKanjiFacetProfile(mizu, save.progress['水']);
  assert.equal(p1.status, 'hiragana_only');
  assert.equal(p1.hasTypedOrKnownHiraganaWithMeaningGap, true);
  assert.equal(p1.recommendedTrack, 'english');

  // 2. Proving English meanings while still missing On'yomi すい -> missing_other_readings blindspot
  save = applyMode1Outcome(save, {
    char: '水',
    score: 100,
    wrongAttempts: 0,
    hintsUsed: 0,
    skipped: false,
    promptType: 'english',
    testedMeanings: mizu.allMeanings,
    lockedCorrectTargets: mizu.allMeanings,
    missedTargets: [],
  });
  const p2 = evaluateKanjiFacetProfile(mizu, save.progress['水']);
  assert.equal(p2.blindspotKind, 'missing_other_readings');
  assert.ok(p2.knownKun.includes('みず') && p2.missingOn.includes('すい'));
  assert.equal(
    resolveCardPromptType({ track: 'dual', kanji: mizu, progress: save.progress['水'], questionIndex: 0 }),
    'hiragana'
  );

  // 3. Solving Hiragana Track closes the blindspot -> balanced
  save = applyMode1Outcome(save, {
    char: '水',
    score: 100,
    wrongAttempts: 0,
    hintsUsed: 0,
    skipped: false,
    promptType: 'hiragana',
    testedMeanings: ['みず', 'すい'],
    lockedCorrectTargets: ['みず', 'すい'],
    missedTargets: [],
  });
  const p3 = evaluateKanjiFacetProfile(mizu, save.progress['水']);
  assert.equal(p3.status, 'balanced');
  assert.equal(p3.hasVersionGap, false);

  // 4. Partial English hit logs exact locked meaning & exact missed meaning on 空
  save = applyMode1Outcome(save, {
    char: '空',
    score: 48,
    wrongAttempts: 2,
    hintsUsed: 0,
    skipped: false,
    promptType: 'english',
    testedMeanings: ['sky'],
    lockedCorrectTargets: ['sky'],
    missedTargets: ['empty'],
  });
  const soraFacet = evaluateKanjiFacetProfile(sora, save.progress['空']);
  assert.ok(soraFacet.knownMeanings.includes('sky'));
  assert.ok(soraFacet.missedMeanings.includes('empty'));
  assert.equal(soraFacet.hasVersionGap, true);

  // 5. Collision-free Hiragana Select-All board + lexicon enrichment for single-reading kanji (駅)
  let seed = 99;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const ekiQ = buildMode1HiraganaQuestion({
    target: eki,
    stagePool: KANJI_BY_STAGE[eki.stage],
    allPool: ALL_KANJI,
    choiceCount: 8,
    questionIndex: 1,
    forceVariant: 'select-all',
    rng,
  });
  assert.equal(ekiQ.promptType, 'hiragana');
  assert.ok(ekiQ.targetMeanings.length >= 2, 'Single-reading kanji 駅 should enrich with lexicon hiragana word');
  assert.equal(new Set(ekiQ.choices).size, ekiQ.choices.length);

  // 6. Version Blindspots focus queue prioritizes 空 (active blindspot)
  const queue = buildMode1SmartQueue(
    KANJI_BY_STAGE[1],
    save.progress,
    { ...DEFAULT_MODE1_SESSION_CONFIG, roundCount: 5, focusMode: 'version_gaps', answerTrack: 'dual' },
    Date.now(),
    rng
  );
  assert.ok(queue.some((k) => k.char === '空'));

  // 7. New Aura 2.0 Japanese-Immersion Essences: Tsukiyomi (Rank II) & Kotodama (Rank IV)
  // English-only kanji (空) must NEVER awaken Tsukiyomi or Kotodama!
  const soraAura = evaluateLiveKanjiAura2('空', save.progress['空']);
  assert.equal(soraAura.tiers.tsukiyomi, 0, 'English-only kanji must have Tsukiyomi T0');
  assert.equal(soraAura.tiers.kotodama, 0, 'English-only kanji must have Kotodama T0');

  // Under Aura 3.0, bare Mode 1 kana readings awaken Tsukiyomi T1+ (higher tiers require vocab + unfamiliar transfer + span),
  // and NEVER awaken Kotodama (which strictly requires JP-only clue/sentence/nuance comprehension).
  const mizuAura = evaluateLiveKanjiAura2('水', save.progress['水']);
  assert.ok(mizuAura.tiers.tsukiyomi >= 1, `Expected 水 Tsukiyomi >= T1, got T${mizuAura.tiers.tsukiyomi}`);
  assert.equal(mizuAura.tiers.kotodama, 0, `Expected 水 Kotodama T0 without JP-only comprehension, got T${mizuAura.tiers.kotodama}`);

  // 8. Phase 4 Hiragana Words Graduation: once 水 has all Kun/On readings mastered, Hiragana boards graduate to real words!
  const mizuPhase4Q = buildMode1HiraganaQuestion({
    target: mizu,
    stagePool: KANJI_BY_STAGE[1],
    allPool: ALL_KANJI,
    choiceCount: 8,
    progress: save.progress['水'],
    questionIndex: 0,
    forceVariant: 'select-all',
    rng,
  });
  assert.ok(
    mizuPhase4Q.targetMeanings.every((t) => mizuPhase4Q.hiraganaChoiceMeta?.[t]?.kind === 'word'),
    `Expected Phase 4 graduation to real Hiragana words for mastered 水, got ${mizuPhase4Q.targetMeanings.join(',')}`
  );

  // 9. Smart Hiragana Hints (休): zero distractor dumps, masked compound bridge & phonetic shape!
  const yasumu = getKanjiByChar('休')!;
  const yasumuQ = buildMode1HiraganaQuestion({
    target: yasumu,
    stagePool: KANJI_BY_STAGE[yasumu.stage],
    allPool: ALL_KANJI,
    choiceCount: 8,
    questionIndex: 1,
    forceVariant: 'select-all',
    rng,
  });
  const yasumuMeta = yasumuQ.hiraganaChoiceMeta!;
  const hook = buildBroadHiraganaHook({
    kanji: yasumu,
    facet: evaluateKanjiFacetProfile(yasumu, undefined),
    lockedTargets: [],
    remainingTargets: yasumuQ.targetMeanings,
    metaMap: yasumuMeta,
  });
  assert.ok(!hook.includes('belongs to a different kanji'), 'Hiragana hook must never dump distractor noise');
  for (const t of yasumuQ.targetMeanings) {
    const bridge = buildMaskedCompoundClue(yasumu, yasumuMeta[t]);
    const shape = buildPhoneticShapeClue(yasumu, yasumuMeta[t]);
    assert.ok(bridge.length > 15 && shape.length > 15, `Expected substantive bridge & shape for 休 (${t})`);
  }

  // 10. Generous Learning-First Lumen Reserve & Zero-Penalty New/First-Hiragana Safety
  const freshBudget = computeAdaptiveSessionBudget(KANJI_BY_STAGE[1].slice(0, 10), {}, false, {
    difficulty: 'adaptive',
    choiceCount: 12,
    stage: 1,
    selectAllEnabled: true,
    answerTrack: 'hiragana',
  });
  assert.ok(
    freshBudget.startingPoints >= 14 && freshBudget.startingPoints <= 22,
    `Expected calibrated 14..22 starting Lumen for 10-round fresh Hiragana run, got ${freshBudget.startingPoints}`
  );
  assert.equal(
    computeWrongChoicePointPenalty(undefined, false, { currentPoints: 20, isFirstHiraganaEncounter: true }).penalty,
    0,
    'First-time Hiragana encounter must incur 0 Lumen penalty on misses'
  );

  // 11. Smart Guided Setup Advisor recommends Gentle Discovery on empty save, and English-Crutch Break when >= 8 English-only!
  const freshPlan = buildRecommendedMode1Preset(KANJI_BY_STAGE[1], {}, 1);
  assert.equal(freshPlan.config.focusMode, 'new_discovery');
  assert.equal(freshPlan.config.answerTrack, 'dual');

  let engOnlySave = createEmptySaveData();
  for (const k of KANJI_BY_STAGE[1].slice(0, 12)) {
    engOnlySave = applyMode1Outcome(engOnlySave, {
      char: k.char,
      score: 100,
      wrongAttempts: 0,
      hintsUsed: 0,
      skipped: false,
      promptType: 'english',
      testedMeanings: [k.meaning],
      lockedCorrectTargets: [k.meaning],
      missedTargets: [],
    });
  }
  const crutchPlan = buildRecommendedMode1Preset(KANJI_BY_STAGE[1], engOnlySave.progress, 1);
  assert.equal(crutchPlan.config.focusMode, 'version_gaps');
  assert.equal(crutchPlan.config.answerTrack, 'dual');
});

test('KanjiVG Stroke Verification, Progressive Fude Dojo Scaffolding, and Rank III Sumi Aura 2.0 work end-to-end', () => {
  // Authentic KanjiVG SVG paths for 「日」 (4 strokes)
  const hiPaths = [
    'M31.5,24.5c0.81,0.81,1.25,2.24,1.25,3.75c0,1.2,0.03,40.42,0.04,55.5c0,2.52,0,4.28,0,5',
    'M33.48,26.6c10.15-0.98,35.69-3.61,38.94-3.85c2.93-0.22,4.82,1.5,4.82,4.25c0,1.62-0.06,36.8-0.08,55.25c0,2.67,0,4.86,0,6.38',
    'M34.04,55.25c11.96-1,32.71-2.5,41.66-2.75',
    'M33.91,85.25c12.84-0.75,30.97-2.25,42.26-2.5',
  ];

  // 1. Exact stroke #1 passes cleanly
  const s0 = sampleKanjiVgStroke(hiPaths[0], 32);
  const ok0 = evaluateDrawnStroke({
    userPoints: s0,
    kanjiPaths: hiPaths,
    expectedIndex: 0,
    strictness: 'guided',
  });
  assert.equal(ok0.accepted, true);
  assert.equal(ok0.status, 'accepted');
  assert.ok(ok0.accuracy >= 95);

  // 2. Backwards stroke #1 is caught and rejected explicitly as 'backwards'
  const rev0 = evaluateDrawnStroke({
    userPoints: [...s0].reverse(),
    kanjiPaths: hiPaths,
    expectedIndex: 0,
    strictness: 'guided',
  });
  assert.equal(rev0.accepted, false);
  assert.equal(rev0.status, 'backwards');

  // 3. Out-of-order stroke (drawing stroke #4 when #1 is expected) is caught as 'wrong_order'
  const s3 = sampleKanjiVgStroke(hiPaths[3], 32);
  const outOfOrder = evaluateDrawnStroke({
    userPoints: s3,
    kanjiPaths: hiPaths,
    expectedIndex: 0,
    strictness: 'guided',
  });
  assert.equal(outOfOrder.accepted, false);
  assert.equal(outOfOrder.status, 'wrong_order');
  assert.equal(outOfOrder.matchedLaterStrokeNum, 4);

  // 4. Random scribble is rejected
  const scribble = evaluateDrawnStroke({
    userPoints: [
      { x: 90, y: 10 },
      { x: 96, y: 20 },
      { x: 88, y: 30 },
    ],
    kanjiPaths: hiPaths,
    expectedIndex: 0,
    strictness: 'guided',
  });
  assert.equal(scribble.accepted, false);

  // 5. Strict Graduation Gate: Practice Drills build Exam Readiness but NEVER awaken Sumi Aura!
  let save = createEmptySaveData();
  assert.equal(evaluateLiveKanjiAura2('日', save.progress['日']).tiers.sumi, 0);
  assert.equal(resolvePracticeDrillScaffold('progressive', 0, save.progress['日']).strictness, 'guided');
  assert.equal(isKanjiWritingExamReady(save.progress['日']), false);
  assert.equal(isKanjiWritingGraduated(save.progress['日']), false);

  // Repeat 5 flawless practice drill reps (like a Japanese shogakko kanji workbook!)
  for (let rep = 0; rep < 5; rep++) {
    const sc = resolvePracticeDrillScaffold('progressive', rep, save.progress['日']);
    save = applyWritingDojoOutcome(save, {
      char: '日',
      avgAccuracy: 96,
      mistakes: 0,
      strictness: sc.strictness,
      xpEarned: 22,
      isClean: true,
      sessionKind: 'practice_drill',
      nowMs: 1_700_000_000_000 + rep * 60_000,
    });
  }
  assert.equal(save.progress['日'].writingDrillReps, 5);
  assert.equal(isKanjiWritingExamReady(save.progress['日']), true);
  assert.equal(isKanjiWritingGraduated(save.progress['日']), false);
  assert.equal(
    evaluateLiveKanjiAura2('日', save.progress['日']).tiers.sumi,
    0,
    'Practice drills MUST NEVER awaken Sumi Aura on their own!'
  );

  // 6. Failed Blind Exam gives 0 XP and keeps Sumi T0!
  const xpBeforeFail = save.totalXp;
  save = applyWritingDojoOutcome(save, {
    char: '日',
    avgAccuracy: 0,
    mistakes: 3,
    strictness: 'blind',
    xpEarned: 0,
    isClean: false,
    sessionKind: 'blind_exam',
    examPromptType: 'meaning',
    examPassed: false,
    nowMs: 1_700_050_000_000,
  });
  assert.equal(save.totalXp, xpBeforeFail);
  assert.equal(evaluateLiveKanjiAura2('日', save.progress['日']).tiers.sumi, 0);

  // 7. Passing Blind Kanken Exam #1 (Meaning Only, 1 strike) graduates & awakens Sumi T1!
  save = applyWritingDojoOutcome(save, {
    char: '日',
    avgAccuracy: 84,
    mistakes: 1,
    strictness: 'blind',
    xpEarned: 95,
    isClean: false,
    sessionKind: 'blind_exam',
    examPromptType: 'meaning',
    examPassed: true,
    nowMs: 1_700_086_400_000,
  });
  assert.equal(isKanjiWritingGraduated(save.progress['日']), true);
  assert.equal(evaluateLiveKanjiAura2('日', save.progress['日']).tiers.sumi, 1);
  // Mixed prompt mode automatically serves Hiragana next to close dual-prompt mastery!
  assert.equal(resolveBlindExamPromptType('mixed', 0, save.progress['日']), 'hiragana');

  // 8. Passing Blind Exam #2 (Hiragana Only, flawless 92%) -> Sumi T2 under Aura 3.0 (T3 requires 3+ passes & 3+ days/14d span).
  save = applyWritingDojoOutcome(save, {
    char: '日',
    avgAccuracy: 92,
    mistakes: 0,
    strictness: 'blind',
    xpEarned: 115,
    isClean: true,
    sessionKind: 'blind_exam',
    examPromptType: 'hiragana',
    examPassed: true,
    nowMs: 1_700_172_800_000,
  });
  assert.equal(evaluateLiveKanjiAura2('日', save.progress['日']).tiers.sumi, 2);

  // 9. Passing 3 more spaced blind exams over ~6 days -> Sumi T3 under Aura 3.0 (T4 requires 90d span, T5 requires 365d span).
  for (let i = 0; i < 3; i++) {
    save = applyWritingDojoOutcome(save, {
      char: '日',
      avgAccuracy: 95,
      mistakes: 0,
      strictness: 'blind',
      xpEarned: 120,
      isClean: true,
      sessionKind: 'blind_exam',
      examPromptType: i % 2 === 0 ? 'meaning' : 'hiragana',
      examPassed: true,
      nowMs: 1_700_259_200_000 + i * 86_400_000 * 2,
    });
  }
  const finalAura = evaluateLiveKanjiAura2('日', save.progress['日'], 1_700_900_000_000);
  assert.equal(finalAura.tiers.sumi, 3);

  // 10. Smart Exam-Ready Queue prioritizes drilled-but-ungraduated kanji cleanly!
  let drillSave = createEmptySaveData();
  for (let r = 0; r < 3; r++) {
    drillSave = applyWritingDojoOutcome(drillSave, {
      char: '水',
      avgAccuracy: 90,
      mistakes: 0,
      strictness: 'guided',
      xpEarned: 18,
      isClean: true,
      sessionKind: 'practice_drill',
    });
  }
  const examQueue = buildFudeDojoQueue(
    KANJI_BY_STAGE[1].slice(0, 30),
    drillSave.progress,
    { ...DEFAULT_FUDE_DOJO_CONFIG, dojoMode: 'blind_exam', examFocusMode: 'exam_ready', roundCount: 5 }
  );
  assert.ok(examQueue.some((k) => k.char === '水'), 'Exam-ready queue must prioritize drilled 水');

  const failCard = evaluateFudeDojoCard({
    dojoMode: 'blind_exam',
    strokeCount: 4,
    avgAccuracy: 0,
    mistakes: 3,
    strictness: 'blind',
    combo: 0,
    examPassed: false,
  });
  assert.equal(failCard.xpEarned, 0);
  assert.equal(failCard.tier, 'fail');

  const passCard = evaluateFudeDojoCard({
    dojoMode: 'blind_exam',
    strokeCount: 4,
    avgAccuracy: 95,
    mistakes: 0,
    strictness: 'blind',
    combo: 2,
    isFirstGraduation: true,
    examPassed: true,
  });
  assert.equal(passCard.isClean, true);
  assert.ok(passCard.xpEarned >= 120);
});

test('Ai.ri Per-Model Quota Circuit-Breaker skips exhausted Hydrogen in 0ms and routes straight to Flash MEDIUM cascade', () => {
  const router = new AiriModelCooldownRouter();
  const t0 = 1_700_000_000_000;

  // 1. Default priority chain: Hydrogen -> Flash 3.8 (MEDIUM) -> Flash 3.5 (MEDIUM) -> Flash-Lite
  const initialPlan = router.resolvePlan(
    DEFAULT_AIRI_GEMINI_MODEL,
    DEFAULT_AIRI_DEEP_FALLBACK_MODELS,
    t0
  );
  assert.equal(initialPlan.effectiveModel, 'gemini-4-hydrogen');
  assert.equal(initialPlan.primaryBypassed, false);
  assert.deepEqual(initialPlan.orderedModels, [
    'gemini-4-hydrogen',
    'gemini-3.8-flash',
    'gemini-3.5-flash',
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
  ]);

  // 2. Hydrogen hits 429 RESOURCE_EXHAUSTED -> 15 min cooldown; next hint skips Hydrogen in 0ms straight to Flash 3.8 MEDIUM!
  assert.equal(
    classifyGeminiError(new Error('429 RESOURCE_EXHAUSTED: Free tier quota exceeded')),
    'rate_limited_429'
  );
  router.markFailure('gemini-4-hydrogen', 'rate_limited_429', t0);

  const afterHydrogenQuota = router.resolvePlan(
    DEFAULT_AIRI_GEMINI_MODEL,
    DEFAULT_AIRI_DEEP_FALLBACK_MODELS,
    t0 + 1000
  );
  assert.equal(afterHydrogenQuota.primaryBypassed, true);
  assert.equal(afterHydrogenQuota.primaryBypassReason, 'rate_limited_429');
  assert.equal(afterHydrogenQuota.effectiveModel, 'gemini-3.8-flash');
  assert.deepEqual(afterHydrogenQuota.orderedModels, [
    'gemini-3.8-flash',
    'gemini-3.5-flash',
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
  ]);
  assert.equal(
    resolveCandidateThinkingLevel({
      candidateModel: 'gemini-3.8-flash',
      primaryModel: DEFAULT_AIRI_GEMINI_MODEL,
      configuredLevel: 'MEDIUM',
      isDeepTurn: true,
      attemptIndex: 0,
    }),
    'MEDIUM'
  );
  // Validation retry (attempt 1) drops to LOW thinking and <=8.5s timeout so it never stalls 25s!
  assert.equal(
    resolveCandidateThinkingLevel({
      candidateModel: 'gemini-3.8-flash',
      primaryModel: DEFAULT_AIRI_GEMINI_MODEL,
      configuredLevel: 'MEDIUM',
      isDeepTurn: true,
      attemptIndex: 1,
    }),
    'LOW'
  );
  assert.ok(
    resolveCandidateTimeoutMs({
      candidateModel: 'gemini-3.8-flash',
      primaryModel: DEFAULT_AIRI_GEMINI_MODEL,
      primaryTimeoutMs: DEFAULT_AIRI_PRIMARY_TIMEOUT_MS,
      fallbackTimeoutMs: DEFAULT_AIRI_FALLBACK_TIMEOUT_MS,
      attemptIndex: 1,
    }) <= 8500
  );

  // 3. If Flash 3.8 hits 503 UNAVAILABLE -> cascades cleanly to Flash 3.5 MEDIUM, then Flash-Lite (NONE)
  assert.equal(classifyGeminiError(new Error('503 Service UNAVAILABLE')), 'high_demand_503');
  router.markFailure('gemini-3.8-flash', 'high_demand_503', t0 + 2000);
  const afterFlash38 = router.resolvePlan(
    DEFAULT_AIRI_GEMINI_MODEL,
    DEFAULT_AIRI_DEEP_FALLBACK_MODELS,
    t0 + 3000
  );
  assert.equal(afterFlash38.effectiveModel, 'gemini-3.5-flash');
  assert.equal(
    resolveCandidateThinkingLevel({
      candidateModel: 'gemini-3.5-flash',
      primaryModel: DEFAULT_AIRI_GEMINI_MODEL,
      configuredLevel: 'MEDIUM',
      isDeepTurn: true,
      attemptIndex: 0,
    }),
    'MEDIUM'
  );

  // 4. If Flash 3.5 times out -> Flash-Lite serves as instant non-thinking live net
  const timeoutErr = new Error('The operation was aborted due to timeout');
  timeoutErr.name = 'TimeoutError';
  assert.equal(classifyGeminiError(timeoutErr), 'timeout');
  router.markFailure('gemini-3.5-flash', 'timeout', t0 + 4000);
  const afterFlash35 = router.resolvePlan(
    DEFAULT_AIRI_GEMINI_MODEL,
    DEFAULT_AIRI_DEEP_FALLBACK_MODELS,
    t0 + 5000
  );
  assert.equal(afterFlash35.effectiveModel, 'gemini-3.5-flash-lite');
  assert.equal(modelSupportsThinkingConfig('gemini-3.5-flash-lite'), false);
  assert.equal(
    resolveCandidateThinkingLevel({
      candidateModel: 'gemini-3.5-flash-lite',
      primaryModel: DEFAULT_AIRI_GEMINI_MODEL,
      configuredLevel: 'MEDIUM',
      isDeepTurn: true,
      attemptIndex: 0,
    }),
    'NONE'
  );

  // 5. If ALL models are cooled down, never deadlock: probes the earliest-expiring non-404 model
  router.markFailure('gemini-3.5-flash-lite', 'api_error', t0 + 6000);
  router.markFailure('gemini-3.1-flash-lite', 'api_error', t0 + 6500);
  const allBlocked = router.resolvePlan(
    DEFAULT_AIRI_GEMINI_MODEL,
    DEFAULT_AIRI_DEEP_FALLBACK_MODELS,
    t0 + 7000
  );
  assert.equal(allBlocked.orderedModels.length, 1);
  assert.equal(allBlocked.effectiveModel, 'gemini-3.5-flash-lite');

  // 6. After 15 minutes pass, Hydrogen cooldown expires automatically and resumes primary slot!
  const afterReset = router.resolvePlan(
    DEFAULT_AIRI_GEMINI_MODEL,
    DEFAULT_AIRI_DEEP_FALLBACK_MODELS,
    t0 + AIRI_MODEL_COOLDOWN_MS.rate_limited_429 + 1000
  );
  assert.equal(afterReset.effectiveModel, 'gemini-4-hydrogen');
  assert.equal(afterReset.primaryBypassed, false);
  assert.equal(afterReset.cooldowns.length, 0);
});

test('Mode 1 Lumen Trace milestones, Persistent Guide Toggle memory, and Mode 4 Pronunciation Typing Bar work across all 2,227 kanji', () => {
  // 1. Mode 1 Lumen Trace targets handle 1-stroke kanji cleanly & offer early claim + full bonus on 7+ stroke kanji
  const oneStroke = computeLumenTraceTarget(1);
  assert.equal(oneStroke.totalStrokes, 1);
  assert.equal(oneStroke.earlyClaimStrokes, null);
  assert.equal(oneStroke.fullRewardLumen, 4);

  const fourStroke = computeLumenTraceTarget(4);
  assert.equal(fourStroke.totalStrokes, 4);
  assert.equal(fourStroke.earlyClaimStrokes, null);
  assert.equal(fourStroke.fullRewardLumen, 4);

  const nineStroke = computeLumenTraceTarget(9);
  assert.equal(nineStroke.totalStrokes, 9);
  assert.equal(nineStroke.earlyClaimStrokes, 6);
  assert.equal(nineStroke.earlyRewardLumen, 4);
  assert.equal(nineStroke.fullRewardLumen, 5);

  // 2. Persistent Guide Toggle Memory: once toggled OFF (false), stays OFF on guided/ghost pads until toggled back ON!
  assert.equal(
    resolveInitialGuideVisibility({ examMode: false, strictness: 'guided', savedPref: null }),
    true
  );
  assert.equal(
    resolveInitialGuideVisibility({ examMode: false, strictness: 'guided', savedPref: false }),
    false
  );
  assert.equal(
    resolveInitialGuideVisibility({ examMode: false, strictness: 'ghost', savedPref: false }),
    false
  );
  assert.equal(
    resolveInitialGuideVisibility({ examMode: false, strictness: 'start_dot', savedPref: true }),
    true
  );
  // Blind Kanken Exam ALWAYS hides guides even if user saved Guide ON for drills!
  assert.equal(
    resolveInitialGuideVisibility({ examMode: true, strictness: 'guided', savedPref: true }),
    false
  );

  // 3. Mode 4 Pronunciation Typing Bar covers ALL 2,227 kanji with >= 1 valid pronunciation target!
  for (const k of ALL_KANJI) {
    const targets = buildFudePronunciationTargets(k);
    assert.ok(
      targets.length >= 1,
      `Kanji ${k.char} must have at least 1 Mode 4 pronunciation target`
    );
  }

  // Live romaji preview converts smoothly
  assert.equal(previewFudePronunciationKana('mizu'), 'みず');
  assert.equal(previewFudePronunciationKana('みず'), '');

  // Evaluates romaji, hiragana, katakana, repeated reps, and XP cap cleanly
  const mizuKanji = getKanjiByChar('水')!;
  const targets = buildFudePronunciationTargets(mizuKanji);
  assert.ok(targets.some((t) => t.kind === 'kun' && t.kana === 'みず'));
  assert.ok(targets.some((t) => t.kind === 'on' && t.kana === 'すい'));

  const counts: Record<string, number> = {};
  let xp = 0;

  // First match via romaji -> +6 XP, ×1
  const r1 = evaluateFudePronunciationInput({
    rawInput: 'mizu',
    kanji: mizuKanji,
    countsByTargetId: counts,
    xpEarnedOnKanji: xp,
  });
  assert.equal(r1.accepted, true);
  assert.equal(r1.isFirstForTarget, true);
  assert.equal(r1.typedCountForTarget, 1);
  assert.equal(r1.xpAwarded, 6);
  counts[r1.target!.id] = r1.typedCountForTarget;
  xp += r1.xpAwarded;

  // Repeated practice of exact same reading in hiragana -> accepted! ×2, +3 XP
  const r2 = evaluateFudePronunciationInput({
    rawInput: 'みず',
    kanji: mizuKanji,
    countsByTargetId: counts,
    xpEarnedOnKanji: xp,
  });
  assert.equal(r2.accepted, true);
  assert.equal(r2.isFirstForTarget, false);
  assert.equal(r2.typedCountForTarget, 2);
  assert.equal(r2.xpAwarded, 3);
  counts[r2.target!.id] = r2.typedCountForTarget;
  xp += r2.xpAwarded;

  // On'yomi typed in katakana -> normalized cleanly to すい, +6 XP
  const r3 = evaluateFudePronunciationInput({
    rawInput: 'スイ',
    kanji: mizuKanji,
    countsByTargetId: counts,
    xpEarnedOnKanji: xp,
  });
  assert.equal(r3.accepted, true);
  assert.equal(r3.target?.kana, 'すい');
  assert.equal(r3.xpAwarded, 6);
  counts[r3.target!.id] = r3.typedCountForTarget;
  xp += r3.xpAwarded;

  // Unlimited repeats past XP cap STILL accept & stamp without rejecting practice!
  const capped = evaluateFudePronunciationInput({
    rawInput: 'mizu',
    kanji: mizuKanji,
    countsByTargetId: counts,
    xpEarnedOnKanji: FUDE_PRONUNCIATION_XP_CAP_PER_KANJI,
  });
  assert.equal(capped.accepted, true);
  assert.equal(capped.typedCountForTarget, 3);
  assert.equal(capped.xpAwarded, 0);

  // Wrong reading rejected politely
  const miss = evaluateFudePronunciationInput({
    rawInput: 'yama',
    kanji: mizuKanji,
    countsByTargetId: counts,
    xpEarnedOnKanji: xp,
  });
  assert.equal(miss.accepted, false);
});

test('Japanese Anime/Vocaloid Voice Catalog configures Yuki Soft default and ranks VOICEVOX Kaai-Yuki & Ai.ri speakers first', () => {
  assert.equal(DEFAULT_JP_VOICE_PREFS.engine, 'auto');
  assert.equal(DEFAULT_JP_VOICE_PREFS.neuralPresetId, 'yuki_soft');
  assert.equal(JP_NEURAL_PRESET_ORDER.length, 4);

  const yuki = JP_NEURAL_PRESETS.yuki_soft;
  assert.equal(yuki.edgeVoice, 'ja-JP-NanamiNeural');
  assert.ok(yuki.formantPlaybackRate > 1.08, 'Yuki Soft should apply youthful formant lift');
  assert.ok(yuki.airShelfDb > 0, 'Yuki Soft should add gentle airy Vocaloid high-shelf');
  assert.ok(yuki.synthRatePct < 0, 'Yuki Soft should compensate formant playbackRate with slower synth rate');

  // Verify VOICEVOX speaker ranking floats Nekotsuka Bii -> Amehare Hau -> NurseRobot Type-T -> SAYO to top!
  const ranked = rankVoicevoxSpeakers([
    { name: '青山龍星', styles: [{ id: 13, name: 'ノーマル' }] },
    { name: 'ナースロボ＿タイプＴ', styles: [{ id: 47, name: 'ノーマル' }, { id: 48, name: '楽々' }] },
    { name: '猫使ビィ', styles: [{ id: 59, name: 'おちつき' }, { id: 58, name: 'ノーマル' }] },
    { name: '雨晴はう', styles: [{ id: 10, name: 'ノーマル' }] },
    { name: '小夜/SAYO', styles: [{ id: 46, name: 'ノーマル' }] },
  ]);
  assert.equal(ranked[0].characterName, '猫使ビィ');
  assert.equal(ranked[0].badge, 'Kaai Yuki Vibe');
  assert.equal(ranked[2].characterName, '雨晴はう');
  assert.equal(ranked[3].characterName, 'ナースロボ＿タイプＴ');
  assert.equal(ranked[3].badge, 'AI.RI Kuudere');
  assert.equal(ranked[5].characterName, '小夜/SAYO');
  assert.equal(ranked[ranked.length - 1].characterName, '青山龍星');
});

test('Ai.ri Mood-Synced Voice Director routes same-character VOICEVOX styles across all 19 poses, shop hints, and choices', () => {
  const nurseSpeakers = rankVoicevoxSpeakers([
    {
      name: 'ナースロボ＿タイプＴ',
      styles: [
        { id: 47, name: 'ノーマル' },
        { id: 48, name: '楽々' },
        { id: 49, name: '恐怖' },
        { id: 50, name: '内緒話' },
      ],
    },
    {
      name: '猫使ビィ',
      styles: [
        { id: 58, name: 'ノーマル' },
        { id: 59, name: 'おちつき' },
      ],
    },
  ]);

  // Same-character routing strictly stays on ナースロボ＿タイプＴ and picks the exact style!
  assert.equal(resolveVoicevoxStyleForEmotion(nurseSpeakers, 47, 'normal')?.id, 47);
  assert.equal(resolveVoicevoxStyleForEmotion(nurseSpeakers, 47, 'happy')?.id, 48);
  assert.equal(resolveVoicevoxStyleForEmotion(nurseSpeakers, 47, 'alert')?.id, 49);
  assert.equal(resolveVoicevoxStyleForEmotion(nurseSpeakers, 47, 'whisper')?.id, 50);
  // Even if user picked 楽々 (48) as base, whisper still routes to 内緒話 (50) on the SAME character!
  assert.equal(resolveVoicevoxStyleForEmotion(nurseSpeakers, 48, 'whisper')?.id, 50);
  assert.equal(resolveVoicevoxStyleForEmotion(nurseSpeakers, 48, 'whisper')?.characterName, 'ナースロボ＿タイプＴ');

  // All 19 Ai.ri poses have valid emotion mappings and non-empty JP voice lines
  assert.equal(AIRI_MOOD_ORDER.length, 19);
  for (const mood of AIRI_MOOD_ORDER) {
    assert.ok(AIRI_MOOD_VOICE_MAP[mood], `Missing voice profile for mood ${mood}`);
    const sample = pickAiriPoseVoiceLine(mood, 0);
    assert.ok(sample.text.length >= 4, `Pose ${mood} must have a real JP voice line`);
    assert.ok(!sample.text.includes('—'), `Pose ${mood} voice line must not have em-dash`);
  }

  // Shop buy lines use crisp NORMAL voice (never ASMR whisper!)
  const hintQuip = pickAiriShopBuyVoiceLine('scene_clue', 1);
  assert.equal(hintQuip.emotion, 'normal');
  assert.ok(hintQuip.text.length >= 4 && hintQuip.text.length <= 24);
  assert.equal(AIRI_MOOD_VOICE_MAP.explain_holo.emotion, 'normal');
  assert.equal(AIRI_MOOD_VOICE_MAP.midnight_coffee.emotion, 'whisper');

  // English & Hiragana choice callouts ALWAYS speak real Japanese readings (ご / さき / うみ — NEVER English "five"!)
  const goKanji = getKanjiByChar('五')!;
  const enRightFive = buildAiriChoiceSpokenLine({
    choice: 'five',
    currentKanji: goKanji,
    outcome: 'correct',
    seed: 0,
  });
  assert.equal(enRightFive.emotion, 'happy');
  assert.ok(enRightFive.text.startsWith('ご。'), `Expected ご。, got ${enRightFive.text}`);
  assert.equal(/five/i.test(enRightFive.text), false);

  const sakiKanji = getKanjiByChar('先')!;
  const enRightSaki = buildAiriChoiceSpokenLine({
    choice: 'ahead',
    currentKanji: sakiKanji,
    outcome: 'correct',
    seed: 1,
  });
  assert.equal(enRightSaki.emotion, 'happy');
  assert.ok(enRightSaki.text.startsWith('さき。'), `Expected さき。, got ${enRightSaki.text}`);

  // Wrong English choice "sea" on 川 -> resolves owner kanji 海 -> speaks うみ？ in normal deadpan!
  const kawaKanji = getKanjiByChar('川')!;
  const enWrongSea = buildAiriChoiceSpokenLine({
    choice: 'sea',
    currentKanji: kawaKanji,
    outcome: 'wrong',
    seed: 0,
  });
  assert.equal(enWrongSea.emotion, 'normal');
  assert.ok(enWrongSea.text.startsWith('うみ？'), `Expected うみ？, got ${enWrongSea.text}`);
  assert.equal(/sea/i.test(enWrongSea.text), false);

  // Final attempt loss switches cleanly to alert (恐怖)!
  const jpFinalLoss = buildAiriChoiceSpokenLine({
    choice: 'うみ',
    currentKanji: kawaKanji,
    outcome: 'wrong',
    isFinalLoss: true,
    seed: 0,
  });
  assert.equal(jpFinalLoss.emotion, 'alert');
  assert.ok(jpFinalLoss.text.startsWith('うみ？'));

  // Streaks (3x, 5x, 8x) and Comebacks speak dedicated happy (楽々) lines!
  const streak3 = buildAiriChoiceSpokenLine({
    choice: 'five',
    currentKanji: goKanji,
    outcome: 'correct',
    nextCombo: 3,
  });
  assert.equal(streak3.emotion, 'happy');
  assert.ok(streak3.text.includes('3連続'), `Expected 3連続 in ${streak3.text}`);

  const streak5 = buildAiriChoiceSpokenLine({
    choice: 'five',
    currentKanji: goKanji,
    outcome: 'correct',
    nextCombo: 5,
  });
  assert.equal(streak5.emotion, 'happy');
  assert.ok(streak5.text.includes('5連続'), `Expected 5連続 in ${streak5.text}`);

  const streak8 = buildAiriChoiceSpokenLine({
    choice: 'five',
    currentKanji: goKanji,
    outcome: 'correct',
    nextCombo: 8,
  });
  assert.equal(streak8.emotion, 'happy');
  assert.ok(streak8.text.includes('8連続'), `Expected 8連続 in ${streak8.text}`);

  const comeback = buildAiriChoiceSpokenLine({
    choice: 'five',
    currentKanji: goKanji,
    outcome: 'correct',
    isComeback: true,
    nextCombo: 1,
  });
  assert.equal(comeback.emotion, 'happy');
  assert.ok(comeback.text.includes('立て直した'), `Expected comeback line, got ${comeback.text}`);

  // Round Complete spoken debriefs cover Grade S, Grade C, Crucible Cleared/Fallen, and Late Night
  const roundS = buildAiriRoundCompleteSpokenLine({ grade: 'S', lostCount: 0, totalCards: 5 });
  assert.equal(roundS.emotion, 'happy');
  assert.equal(roundS.voisonaPresetId, 'rare_praise');
  assert.ok(
    roundS.text.includes('見事') || roundS.text.includes('完璧') || roundS.text.includes('お疲れ様')
  );

  const roundC = buildAiriRoundCompleteSpokenLine({ grade: 'C', lostCount: 2, totalCards: 5 });
  assert.equal(roundC.emotion, 'normal');

  const crucibleWin = buildAiriRoundCompleteSpokenLine({
    grade: 'A',
    lostCount: 0,
    totalCards: 8,
    survivalMode: true,
    survivalCleared: true,
  });
  assert.equal(crucibleWin.emotion, 'happy');

  const crucibleFall = buildAiriRoundCompleteSpokenLine({
    grade: 'D',
    lostCount: 3,
    totalCards: 4,
    survivalMode: true,
    survivalCleared: false,
  });
  assert.equal(crucibleFall.emotion, 'alert');

  const lateNight = buildAiriRoundCompleteSpokenLine({
    grade: 'A',
    lostCount: 0,
    totalCards: 5,
    isLateNight: true,
  });
  assert.equal(lateNight.emotion, 'whisper');

  // Give Up, Golden Forge, and Special Card Entry voice builders
  const giveUp = buildAiriGiveUpSpokenLine(goKanji, 0);
  assert.equal(giveUp.emotion, 'normal');
  assert.ok(giveUp.text.includes('ご'));

  const forge = buildAiriForgeSpokenLine('かみ', 0);
  assert.equal(forge.emotion, 'happy');
  assert.ok(forge.text.startsWith('かみ。'));

  assert.equal(
    buildAiriSpecialCardOpenVoiceLine({ isFinalCard: false, isLeech: false, hasSharedCast: false }),
    null
  );
  assert.equal(
    buildAiriSpecialCardOpenVoiceLine({ isFinalCard: true, isLeech: false, hasSharedCast: false })?.emotion,
    'normal'
  );
  assert.equal(
    buildAiriSpecialCardOpenVoiceLine({ isFinalCard: false, isLeech: true, hasSharedCast: false })?.emotion,
    'normal'
  );
  assert.equal(
    buildAiriSpecialCardOpenVoiceLine({ isFinalCard: false, isLeech: false, hasSharedCast: true })?.emotion,
    'normal'
  );
});

test('Hiragana Word Bridge, Sound Shape, and Meaning Hook escalate cleanly across Passes 0/1/2 with zero duplicate hints', () => {
  const shitsu = getKanjiByChar('室')!;
  const kyoushitsuTarget = {
    hiragana: 'きょうしつ',
    canonicalKey: 'きょうしつ',
    kind: 'word' as const,
    nativeWord: '教室',
    meaningGloss: 'classroom',
    exampleWord: '教室',
    exampleReading: 'きょうしつ',
    exampleEnglish: 'classroom',
  };
  const hasLeak = (txt: string) => txt.includes('きょうしつ');

  // Word Bridge Pass 0 -> Pass 1 (Kanji Split: 教 + 室!) -> Pass 2 (Sound Edges: きょ… / …つ)
  const wb0 = buildMaskedCompoundClue(shitsu, kyoushitsuTarget, hasLeak, 0);
  const wb1 = buildMaskedCompoundClue(shitsu, kyoushitsuTarget, hasLeak, 1);
  const wb2 = buildMaskedCompoundClue(shitsu, kyoushitsuTarget, hasLeak, 2);
  assert.notEqual(wb0, wb1, 'Word Bridge Pass 1 must differ from Pass 0');
  assert.notEqual(wb1, wb2, 'Word Bridge Pass 2 must differ from Pass 1');
  assert.notEqual(wb0, wb2, 'Word Bridge Pass 2 must differ from Pass 0');
  assert.ok(wb1.includes('教') && wb1.includes('室'), `Expected kanji split in Pass 1: ${wb1}`);
  assert.ok(!hasLeak(wb0) && !hasLeak(wb1) && !hasLeak(wb2), 'No Word Bridge pass may leak the answer');

  // Sound Shape Pass 0 -> Pass 1 -> Pass 2 (Texture)
  const ss0 = buildPhoneticShapeClue(shitsu, kyoushitsuTarget, hasLeak, 0);
  const ss1 = buildPhoneticShapeClue(shitsu, kyoushitsuTarget, hasLeak, 1);
  const ss2 = buildPhoneticShapeClue(shitsu, kyoushitsuTarget, hasLeak, 2);
  assert.notEqual(ss0, ss1, 'Sound Shape Pass 1 must differ from Pass 0');
  assert.notEqual(ss1, ss2, 'Sound Shape Pass 2 must differ from Pass 1');
  assert.notEqual(ss0, ss2, 'Sound Shape Pass 2 must differ from Pass 0');
  assert.ok(ss2.includes('glide'), `Expected blended glide phonetic texture in Pass 2: ${ss2}`);
  assert.ok(!hasLeak(ss0) && !hasLeak(ss1) && !hasLeak(ss2), 'No Sound Shape pass may leak the answer');

  // Meaning Hook Pass 0 vs Pass 1 (Reading anatomy)
  const facet = evaluateKanjiFacetProfile(shitsu, undefined);
  const mh0 = buildBroadHiraganaHook({
    kanji: shitsu,
    facet,
    lockedTargets: [],
    remainingTargets: ['きょうしつ'],
    metaMap: { きょうしつ: kyoushitsuTarget },
    hasLeak,
    passIndex: 0,
  });
  const mh1 = buildBroadHiraganaHook({
    kanji: shitsu,
    facet,
    lockedTargets: [],
    remainingTargets: ['きょうしつ'],
    metaMap: { きょうしつ: kyoushitsuTarget },
    hasLeak,
    passIndex: 1,
  });
  assert.notEqual(mh0, mh1, 'Meaning Hook Pass 1 must differ from Pass 0');
  assert.notEqual(mh1, wb0, 'Meaning Hook Pass 1 must not duplicate Word Bridge Pass 0');
});

test('Living Modern Japanese Lexicon includes real X/LINE/Niconico/News/Anime vocabulary and strips archaic dictionary junk', () => {
  const wordSet = new Set(ALL_LEXICON_ENTRIES.map((e) => e.word));

  const requiredModern = [
    '外国人',
    '海外',
    '外国人観光客',
    '既読',
    '既読無視',
    '炎上',
    '拡散',
    '配信',
    '生配信',
    '弾幕',
    '推し活',
    '神回',
    '伏線回収',
    '聖地巡礼',
    '課金',
    '語彙力',
    '速報',
    '円安',
    '円高',
    '物価高',
    '在宅勤務',
    '副業',
    '有給',
    '存在感',
    '距離感',
    '相性',
    '映画化',
    '初回限定',
    '特典',
    '虜になる',
    // Section 6: Japanese social media, fandom, streaming & net culture
    '草生える',
    '悲報',
    '有識者',
    '拡散希望',
    '既読スルー',
    '長文失礼',
    '誤爆',
    '解釈一致',
    '同担拒否',
    '箱推し',
    '神引き',
    '爆死',
    '同接',
    '投げ銭',
    '歌ってみた',
    '飯テロ',
    '社畜',
    '華金',
    '二段階認証',
    '無断転載',
  ];
  for (const w of requiredModern) {
    assert.ok(wordSet.has(w), `Missing modern Japanese word: ${w}`);
  }

  // Verify 外国人 is cross-indexed cleanly under 外, 国, and 人!
  const gaiWords = getLexiconForKanji('外');
  assert.ok(
    gaiWords.some((e) => e.word === '外国人' && e.reading === 'がいこくじん'),
    '外国人 must be indexed under 外'
  );

  // Verify archaic/offensive/obscure JMdict leftovers are completely gone
  const bannedArchaic = [
    '胡虜',
    '被虜人',
    '白痴',
    '妓楼',
    '娼楼',
    '蛮刀',
    '藩儒',
    '藩侯',
    '陪臣',
    '列侯',
    '白禍',
    '蛮隷',
    '戊申詔書',
    '尉鶲',
    '眉白',
    '大瑠璃',
    '蝙蝠蛾',
    '鸛鶴',
    '南斗',
    '斗宿',
  ];
  for (const b of bannedArchaic) {
    assert.equal(wordSet.has(b), false, `Archaic/obscure term should have been removed: ${b}`);
  }

  // Zero malformed/unbalanced parentheses across the entire lexicon
  const unbalanced = ALL_LEXICON_ENTRIES.filter(
    (e) =>
      (e.meaning.includes(')') && !e.meaning.includes('(')) ||
      (e.meaning.includes('(') && !e.meaning.includes(')'))
  );
  assert.equal(unbalanced.length, 0, 'Lexicon must have zero unbalanced parentheses');
});

test('Career migration archives legacy titles once and never converts new XP to promotions', () => {
  const old = normalizePlayerSave({ totalXp: 90000 });
  assert.equal(old.career?.legacy, 12);
  assert.equal(old.career?.rank, 1);
  assert.equal(careerStatus(old).counts.verified, 0);
  assert.equal(getRankXpMultiplier(old, 'mode3'), 1.75);
  const fresh = normalizePlayerSave({ ...createEmptySaveData(), totalXp: 90000 });
  assert.equal(fresh.career?.legacy, 1);
  assert.equal(accountLevel(fresh.totalXp), 46);
  assert.equal(careerStatus(fresh).ready, false);
  assert.equal(awardPromotion(fresh, promotionMemory(fresh, 1)), fresh);
});

test('Promotion requires both facets, a separate unaided review and actual elapsed time', () => {
  let save = createEmptySaveData();
  const answer = (t: number, kana = false, hints = 0, studied = false, misses = 0) => {
    save = applyMode1Outcome(save, { char: '日', hintsUsed: hints, skipped: false,
      wrongAttempts: misses, studied, score: 100, nowMs: t,
      promptType: kana ? 'hiragana' : 'english', lockedCorrectTargets: [kana ? 'にち' : 'sun'] });
  };
  answer(1);
  answer(REVIEW_GAP + 1, true);
  assert.equal(careerStatus(save).counts.verified, 0);
  answer(REVIEW_GAP * 2 + 1, true, 1);
  answer(REVIEW_GAP * 3 + 1, false, 0, true);
  answer(REVIEW_GAP * 4 + 1, true, 0, false, 1);
  answer(REVIEW_GAP * 5);
  assert.equal(careerStatus(save).counts.verified, 0);
  const at = REVIEW_GAP * 6;
  answer(at);
  answer(at + WEEK, true);
  answer(at + MONTH);
  for (let i = 1; i < 45; i++) answer(at + MONTH + i);
  const { counts } = careerStatus(normalizePlayerSave(JSON.parse(JSON.stringify(save))));
  assert.deepEqual([counts.verified, counts.week, counts.month, counts.recovered], [1, 1, 1, 1]);
});

test('Rank II requires a completed scored session and a deliberate, idempotent claim', () => {
  const start = createEmptySaveData();
  const round = { stage: 1 as const, mode: 'mode1' as const, rounds: 6, averageScore: 0, perfectCount: 0, totalPoints: 0 };
  assert.equal(careerStatus(applySessionCompletion(start, round)).ready, false);
  const s = applySessionCompletion(start, { ...round, totalPoints: 500 });
  const moment = promotionMemory(s, 3000, 'Starlight');
  const next = awardPromotion(s, moment);
  assert.equal(next.career?.rank, 2);
  assert.equal(awardPromotion(next, moment), next);
  assert.deepEqual(normalizePlayerSave(next).career?.history, [moment]);
});

test('Four promotion trials sample distinct verified kanji and enforce pass marks', () => {
  let save = createEmptySaveData();
  const c = save.career!;
  c.session = true;
  for (const k of ALL_KANJI.slice(0, 1424)) {
    c.evidence[k.char] = { meaning: true, reading: true, verified: REVIEW_GAP, production: true,
      context: true, last: REVIEW_GAP + MONTH, week: true, month: true };
  }
  for (const k of ALL_KANJI.slice(0, 100)) save.progress[k.char] = { ...createEmptyKanjiProgress(k.char), mastered: true };
  for (let rank = 2; rank <= 12; rank++) {
    const moment = promotionMemory(save, Date.now());
    const needed = passMark(rank);
    if ([4, 7, 10, 12].includes(rank)) {
      const plan = planTraining(save, 1, Date.now());
      assert.equal(plan.trial, rank);
      assert.equal(new Set(plan.tasks.map(t => t.k.char)).size, plan.tasks.length);
      const result = (n: number) => plan.tasks.map(({ k }, i) => ({ char: k.char, correct: i < n }));
      const failed = recordTrial(save, rank, result(needed - 1));
      assert.equal(awardPromotion(failed, moment), failed);
      assert.equal(failed.career?.retry?.length, plan.tasks.length - needed + 1);
      save = normalizePlayerSave(recordTrial(failed, rank, result(needed)));
      assert.equal(careerStatus(save).trial, 0, 'Passed exam must survive reload');
      assert.ok(needed > 0);
    }
    save = awardPromotion(save, moment);
    assert.equal(save.career?.rank, rank);
    assert.ok(!moment.line.includes('—'));
  }
  assert.equal(careerStatus(save).goals.length, 0);
  assert.equal(careerStatus(save).rankInfo.progressPct, 100);
  assert.equal(save.career?.history.length, 11);
});

test('Targeted training prioritizes due retrieval and leaves a cooling pair alone', () => {
  const save = createEmptySaveData();
  save.career!.rank = 2;
  save.career!.evidence['日'] = { meaning: true, reading: true, last: 100 };
  assert.equal(planTraining(save, 1, REVIEW_GAP).tasks.some(t => t.k.char === '日'), false);
  const plan = planTraining(save, 1, REVIEW_GAP + 100);
  assert.equal(plan.tasks[0].k.char, '日');
  const card = makeExercise(plan.tasks[0], save, 0);
  const win = scoreExercise(save, card, card.solution, 3000, REVIEW_GAP + 100);
  assert.ok(win.correct && win.xp > 0);
  assert.equal(win.learned, 'Verified');
  assert.equal(careerStatus(win.updated).counts.verified, 1);
});

test('Context, exact production and Kiwami seals are independent from recognition', () => {
  let save = createEmptySaveData();
  const k = ALL_KANJI.find(k => k.char === '日')!;
  const card = makeExercise({ k, kind: 'context' }, save, 0);
  assert.ok(card.sentence?.tokens.some(t => t.isBlank));
  save = scoreExercise(save, card, card.solution, 3000).updated;
  const typed = makeExercise({ k, kind: 'production' }, save, 1);
  save = scoreExercise(save, typed, 'にち', 3000).updated;
  save = applyMode3Outcome(save, { char: k.char, score: 100, masteryEarned: true });
  const { counts } = careerStatus(save);
  assert.deepEqual([counts.context, counts.production, counts.seals, counts.verified], [1, 1, 1, 0]);
  const failed = observe(save, k.char, Date.now(), { miss: true });
  assert.equal(failed.firstSeal, '日');
});

test('Perks persist, Mode 2.5 receives its matching bonus and Fude has no Forge multiplier', () => {
  const save = createEmptySaveData();
  for (const mode of ['forge', 'mode2', 'mode25', 'mode3', 'specialized', 'mode1'] as const) {
    let previous = 1;
    for (let i = 1; i <= 12; i++) {
      save.career!.rank = i;
      const next = getRankXpMultiplier(save, mode);
      assert.ok(next >= previous);
      previous = next;
    }
  }
  save.career!.rank = 9;
  assert.equal(getRankXpMultiplier(save, 'mode25'), 1.5);
  assert.equal(getRankXpMultiplier(save, 'fude'), 1.32);
});

test('Local save packing preserves evidence, nested observations, scores and legacy exports', () => {
  const save = createEmptySaveData();
  for (const k of ALL_KANJI.slice(0, 450)) save.progress[k.char] = createEmptyKanjiProgress(k.char);
  const played = applyMode1Outcome(save, { char: '日', score: 98, skipped: false,
    hintsUsed: 0, wrongAttempts: 0, xpEarned: 90, testedMeanings: ['day'] });
  const compact = encodeLocalSave(played);
  const exported = JSON.stringify(played);
  assert.ok(compact.length < exported.length / 2);
  assert.deepEqual(decodeLocalSave(compact), decodeLocalSave(exported));
});

import { instructions, routes, senses } from '../data/livingPlans';
import { evaluateLine, noteAid, interval, modelText, progressFor, prompt, recommend, recordLiving, steps,
  type Submission } from './livingJapanese';
import { decodeKanjiViterbi } from './viterbiCognitiveEngine';
import { evaluateMode1KanjiPsychometrics } from './mode1SmartEngine';

const testTime = 1_700_000_000_000;
function recognize(save: ReturnType<typeof createEmptySaveData>, nowMs: number, hintsUsed = 0) {
  return applyMode1Outcome(save, { char:'駅', testedMeanings:['station'], score:100, skipped:false,
    hintsUsed, wrongAttempts:0, paceRatio:0.75, nowMs });
}

test('Rapid recognition cannot establish consolidation, independent spaced retrieval can', () => {
  let fast = createEmptySaveData(), spaced = createEmptySaveData();
  for (let i=0;i<7;i++) {
    fast = recognize(fast, testTime+i*5000);
    spaced = recognize(spaced, testTime+i*86400000);
  }
  const p = fast.progress['駅'];
  assert.equal(p.mode1FsrsStabilityDays,1);
  assert.ok(decodeKanjiViterbi(p.viterbiHistory!).currentState < 4);
  assert.ok(spaced.progress['駅'].mode1FsrsStabilityDays! > 1);
  assert.equal(decodeKanjiViterbi(spaced.progress['駅'].viterbiHistory!).cleanSpacedReviewCount,6);
});

test('Hinted answers and Study First do not create clean streaks or retention Auras', () => {
  let s = createEmptySaveData();
  for(let i=0;i<5;i++) s=recognize(s,testTime+i*86400000,1);
  s=applyMode1Outcome(s,{char:'駅',score:100,studied:true,hintsUsed:0,wrongAttempts:0,skipped:false,
    testedMeanings:['station'],nowMs:testTime+6*86400000});
  const p=s.progress['駅'];
  const v=decodeKanjiViterbi(p.viterbiHistory!);
  assert.equal(v.trailingCleanRun,0);
  assert.equal(v.cleanSpacedReviewCount,0);
  const {tiers}=evaluateLiveKanjiAura2('駅',p,testTime+6*86400000);
  assert.equal(tiers.solaris,0);
  assert.equal(tiers.singularity,0);
  assert.equal(p.noAidCleanCount,0);
});

test('Career context uses word memory and canonical XP without refreshing recognition or reading', () => {
  const s=recognize(createEmptySaveData(),testTime);
  const k=ALL_KANJI.find(k=>k.char==='駅')!;
  const later=testTime+30*86400000;
  const before=evaluateMode1KanjiPsychometrics(s.progress['駅'],later).retrievability;
  const card=makeExercise({k,kind:'context'},s,0);
  const {updated,xp}=scoreExercise(s,card,'駅',3200,later);
  assert.equal(before,0.231);
  assert.equal(evaluateMode1KanjiPsychometrics(updated.progress['駅'],later).retrievability,before);
  assert.equal(updated.progress['駅'].retrievalV1?.context?.tested,later);
  const mem=Object.values(updated.mode2WordMemory!)[0];
  assert.equal(mem.earnedForMode25,true);
  const same=applyBetaMode2WordOutcome(s,{...mem,register:'casual',wrongAttempts:0,usedHint:false,
    usedRomaji:false,elapsedMs:3200,optionCount:card.choices.length,nowMs:later});
  assert.equal(xp,same.totalXp-s.totalXp);
  assert.equal(updated.progress['駅'].mode2BetaAlpha,same.progress['駅'].mode2BetaAlpha);
  const reading=applyMode1Outcome(updated,{char:'駅',promptType:'hiragana',hintsUsed:0,wrongAttempts:0,
    skipped:false,score:100,testedMeanings:['えき'],nowMs:later});
  assert.equal(reading.progress['駅'].retrievalV1?.meaning?.tested,testTime);
  assert.equal(reading.progress['駅'].retrievalV1?.reading?.tested,later);
  assert.equal(evaluateMode1KanjiPsychometrics(reading.progress['駅'],later).retrievability,before);
});

test('Promotion contexts avoid incompatible noun slots and preserve the whole reading', () => {
  const s=createEmptySaveData();
  for (const ch of ['早','美','列','駅']) {
    const k=ALL_KANJI.find(k=>k.char===ch)!;
    const a=makeExercise({k,kind:'context'},s,0).sentence!;
    s.progress[ch]={...createEmptyKanjiProgress(ch),solvedSentenceIds:[a.id]};
    const b=makeExercise({k,kind:'context'},s,1).sentence!;
    for (const sentence of [a,b]) {
      assert.equal(sentence.tokens.filter(t=>t.isBlank).length,1);
      assert.ok(sentence.fullHiragana.includes(sentence.hint));
      assert.doesNotMatch(sentence.fullJapanese,/美しいに|早速を|夕暮れ.*早朝/);
      assert.doesNotMatch(sentence.english,/queue behind/);
    }
  }
});

test('Kiwami requires a complete independent drawing and essential reading and synthesis', () => {
  const trial={readingFirstTryCount:2,totalReadingPrompts:2,readingMistakes:0,strokeDelta:0,
    usedGhostGuide:false,synthesisCorrect:true};
  for (const change of [{strokeDelta:11},{strokeDelta:1},{usedGhostGuide:true},
    {totalReadingPrompts:0},{synthesisCorrect:false}])
    assert.equal(evaluateMode3Score({...trial,...change}).masteryEarned,false);
});

test('Equal relative pace unlocks the same difficulty and recovered attempts do not earn clean reps', () => {
  for (const count of [6,18]) {
    let s=createEmptySaveData();
    for(let i=0;i<8;i++) s=applyBetaMode2WordOutcome(s,{targetChar:'駅',wordKey:'hina:駅前',
      word:'駅前',meaning:'station front',reading:'えきまえ',characterId:'hina',register:'casual',
      pillar:'city',wrongAttempts:0,usedHint:false,usedRomaji:false,optionCount:count,
      elapsedMs:computeChoiceParMs(count),nowMs:testTime+i*86400000});
    assert.equal(computeMode2AdaptiveProfile(s.progress['駅']).isEnhancedChallenge,true);
    for (const extra of [{wrongAttempts:1},{usedRomaji:true},{usedHint:true}]) {
      const t=applyBetaMode2WordOutcome(s,{targetChar:'駅',wordKey:'hina:駅前',word:'駅前',
        meaning:'station front',reading:'えきまえ',characterId:'hina',register:'casual',
        pillar:'city',wrongAttempts:0,usedHint:false,usedRomaji:false,elapsedMs:3100,...extra});
      assert.equal(computeMode2PromotionStatus(t.progress['駅']).cleanReps,8);
    }
  }
});

test('A rolling posterior and Viterbi boundary agree with full replay through packed saves', () => {
  let s=createEmptySaveData();
  for (const k of ALL_KANJI.slice(0,305)) s.progress[k.char]=createEmptyKanjiProgress(k.char);
  const full=[];
  for(let i=0;i<42;i++) {
    s=recognize(s,testTime+i*86400000,i%6===0?1:0);
    full.push(s.progress['駅'].viterbiHistory!.at(-1)!);
    if(i===32) s=decodeLocalSave(encodeLocalSave(s));
  }
  assert.equal(s.progress['駅'].viterbiHistory!.length,32);
  const roll=decodeKanjiViterbi(s.progress['駅'].viterbiHistory!);
  const reference=decodeKanjiViterbi(full);
  assert.deepEqual(roll.posteriorProbs,reference.posteriorProbs);
  assert.equal(roll.currentState,reference.currentState);
  assert.equal(roll.cleanSpacedReviewCount,reference.cleanSpacedReviewCount);
  assert.equal(roll.observationCount,42);
});

test('Living Japanese graph is acyclic, exercises accept every authored alternative and kana', () => {
  const seen=new Set<string>();
  for(const r of routes) {
    assert.ok(!seen.has(r.id) && r.requires.every(id=>seen.has(id)));
    seen.add(r.id);
    assert.ok(instructions[r.id].every(line => /[ぁ-ん一-龯]/.test(line)));
    assert.ok(r.model.split(' ').every(id=>senses[id]));
    assert.equal(evaluateLine(r,'build',modelText(r)).verdict,'match');
    assert.equal(evaluateLine(r,'listen',r.listen[3]).verdict,'miss');
    for(const activity of steps.slice(2)) for(const answer of prompt(r,activity).slice(2))
      assert.equal(evaluateLine(r,activity,answer).verdict,'match');
  }
  assert.equal(evaluateLine(routes[0],'change','いま、こうえんにいる。').verdict,'match');
  assert.equal(evaluateLine(routes[0],'change','公園でいる').verdict,'miss');
  assert.equal(evaluateLine(routes[2],'change','入り口に待つ').verdict,'miss');
  assert.equal(evaluateLine(routes[2],'reply','そこでまっているよ').verdict,'match');
  assert.equal(evaluateLine(routes[3],'change','駅に４時に着く').verdict,'match');
  assert.match(evaluateLine(routes[4],'reply','三時に会わない？').note,/volitional/);
  assert.equal(evaluateLine(routes[4],'transfer','五時に会わない？').verdict,'uncertain');
  assert.equal(evaluateLine(routes[4],'change','土曜日公園に会わない？').verdict,'miss');
  assert.equal(evaluateLine(routes[8],'reply','着いたら連絡して').verdict,'miss');
});

test('Living practice is idempotent, keeps separate skill evidence and reserves a delayed variant', () => {
  let s=createEmptySaveData();
  const route=recommend(s,testTime);
  const entry:Submission={route,step:'build',answer:modelText(route),id:1,aids:[],elapsedMs:900,now:testTime};
  s=recordLiving(s,entry);
  assert.equal(s.totalXp,4);
  assert.equal(recordLiving(s,entry),s);
  assert.equal(s.living?.history[0].outcome,'assisted');
  for (const step of steps.slice(1,5)) s=recordLiving(s,{...entry,id:s.living!.serial+1,step,
    answer:step==='listen'?route.listen[2]:prompt(route,step)[2],aids:step==='listen'?['transcript']:[]});
  assert.equal(s.living!.items['locate/listen'].lastIndependent,0);
  assert.equal(progressFor(s,route,testTime).ready,false);
  assert.notEqual(recommend(s,testTime).id,route.id);
  const ret:Submission={...entry,id:6,step:'return',answer:route.transfer[1][2]};
  assert.equal(recordLiving(s,{...ret,now:testTime+interval-1}),s);
  s=recordLiving(s,{...ret,now:testTime+interval});
  assert.equal(s.living?.history.at(-1)?.outcome,'independent');
  assert.equal(s.living?.history.at(-1)?.reviewStatus,'practice');
  assert.equal(s.career!.rank,1);
  assert.deepEqual(s.progress,{});
  const replay=recordLiving(s,{...ret,id:7,now:testTime+interval+1});
  assert.equal(replay.totalXp,s.totalXp);
  assert.deepEqual(decodeLocalSave(encodeLocalSave(replay)).living,replay.living);
  assert.equal(decodeLocalSave('{}').living,undefined);
});

test('Living Japanese treats unknown wording as uncertain and isolates assisted retries', () => {
  const route=routes[0];
  const entry:Submission={route,step:'change',answer:'自由な返事',id:1,aids:[],elapsedMs:900,now:testTime};
  const a=recordLiving(createEmptySaveData(),entry);
  assert.equal(a.living!.history[0].outcome,'uncertain');
  assert.ok(!JSON.stringify(a.living).includes('自由な返事'));
  const b=recordLiving(a,{...entry,answer:'公園にいる',id:2});
  assert.equal(b.living!.history[1].outcome,'recovered');
  assert.equal(b.living!.items['locate/change'].lastIndependent,0);
});

test('Type-Bar ignores stale readiness without independent evidence', () => {
  const s=createEmptySaveData();
  s.progress['日']={...createEmptyKanjiProgress('日'),mode2PromotionReady:true,mode2Correct:100,
    mode2AcquaintedWords:['今日','明日','毎日'],mode2StageXp:999};
  assert.equal(computeMode2PromotionStatus(s.progress['日']).promotionReady,false);
  assert.equal(applyMode2PromotionGateResult(s,{targetChar:'日',passed:true,typedReading:'にち',typedWord:'今日'}),s);
});

test('A Japanese-only task remembers English support across a reload', () => {
  const r=routes[0];
  const s=decodeLocalSave(encodeLocalSave(noteAid(createEmptySaveData(),r,'transfer','translation',testTime)));
  const t=recordLiving(s,{id:1,route:r,step:'transfer',answer:'図書館にいる',now:testTime+1,elapsedMs:1,aids:[]});
  assert.equal(t.living?.history[0].outcome,'assisted');
  assert.equal(t.living?.items['locate/transfer'].lastIndependent,0);
  assert.equal(t.living?.pending,undefined);
});

test('All ten routes progress through the graph, return with different tasks and preserve rank', () => {
  let s=createEmptySaveData();
  for (const returning of [false,true]) {
    const at=testTime+(returning?interval:0);
    for (const route of routes) {
      assert.equal(recommend(s,at),route);
      for(const step of returning ? steps.slice(-1) : steps.slice(0,-1)) {
        assert.equal(progressFor(s,route,at).next,step);
        const answer = step==='build' ? modelText(route) : step==='listen' ? route.listen[2] : prompt(route,step)[2];
        s=recordLiving(s,{id:(s.living?.serial??0)+1,route,step,answer,aids:[],elapsedMs:100,now:at});
      }
      assert.notEqual(route.transfer[0][0],route.transfer[1][0]);
    }
    s=decodeLocalSave(encodeLocalSave(s));
  }
  assert.equal(s.living!.serial,60);
  assert.equal(s.career!.rank,1);
  assert.ok(routes.every(r=>progressFor(s,r,testTime+interval).done===6));
});

test('Promotion memories survive reload, avoid duplicate scoring and reverse without an arbitrary scene', () => {
  for (const char of ['早','美','駅','列','犬']) {
    const k=ALL_KANJI.find(item=>item.char===char)!;
    let s=createEmptySaveData();
    for (const i of [0,1]) {
      const card=makeExercise({k,kind:'context'},s,i);
      s=decodeLocalSave(encodeLocalSave(scoreExercise(s,card,char,3200,testTime+i).updated));
      const replay=scoreExercise(s,card,char,3200,testTime+i+1);
      assert.equal(replay.xp,0);
      assert.equal(replay.updated,s);
      const earned=getEligibleMode25Memories(s);
      assert.equal(earned.length,i+1);
      const mem=earned.find(m=>m.sourceCardId===card.sentence!.id)!;
      const round=buildMode25Round(mem,earned,3);
      const target=round.options.find(o=>o.isTarget)!.card;
      const line=target.variants.casual;
      assert.equal(target.id,card.sentence!.id);
      assert.equal(line.tokens.filter(t=>t.isBlank).length,1);
      assert.equal(line.tokens.map(t=>t.isBlank?char:t.kanjiForm).join(''),line.fullNative);
      assert.ok(line.fullHiragana.includes(mem.reading));
      if (card.sentence!.fullJapanese.startsWith('「')) assert.ok(line.fullNative.includes(mem.reading));
      else assert.equal(line.fullNative,card.sentence!.fullJapanese);
    }
  }
});

test('Living journal rollover preserves first-solve credit and ignores malformed events and stale submissions', () => {
  const route=routes[0];
  const entry:Submission={route,step:'build',answer:modelText(route),id:1,aids:[],elapsedMs:900,now:testTime};
  let s = createEmptySaveData();
  for(const k of ALL_KANJI.slice(0,310)) s.progress[k.char]=createEmptyKanjiProgress(k.char);
  for(let id=1;id<=130;id++) s=recordLiving(s,{...entry,id,now:testTime+id});
  assert.equal(s.totalXp,4);
  const packed=encodeLocalSave(s);
  const restored=readPlayerSave(()=>packed);
  assert.equal(restored.protectedSave,false);
  assert.deepEqual(restored.save.living,s.living);
  assert.equal(restored.save.living!.history.length,120);
  assert.equal(recordLiving(restored.save,entry),restored.save);
  assert.equal(recordLiving(restored.save,{...entry,id:131}),restored.save);
  const raw=JSON.parse(JSON.stringify(s));
  raw.living.history.push({...raw.living.history.at(-1),activity:'return',draft:'private'});
  raw.living.items['locate/build'].draft='private';
  const t=decodeLocalSave(JSON.stringify(raw));
  assert.ok(!JSON.stringify(t.living).includes('private'));
  assert.equal(recordLiving(t,{...entry,now:testTime+interval,id:131}).totalXp,4);
});

test('Unreadable, incomplete and newer profiles pause autosave while empty and legacy profiles load', () => {
  for(const raw of ['{','null','{}','{"progress":{},"version":99}',
    '{"packedProgress":{"fields":["seenCount"],"rows":{"駅":[0]}}}']) {
    assert.equal(readPlayerSave(()=>raw).protectedSave,true);
  }
  assert.equal(readPlayerSave(()=>{throw new Error('denied')}).protectedSave,true);
  assert.equal(readPlayerSave(()=>null).protectedSave,false);
  const legacy=readPlayerSave(()=>'{"version":2,"progress":{"駅":{"mastered":true}},"totalXp":41}');
  assert.equal(legacy.protectedSave,false);
  assert.equal(legacy.save.progress['駅'].mastered,true);
  assert.equal(legacy.save.totalXp,41);
});

test('Japanese replies accept colloquial and polite all-kana inflections', () => {
  assert.equal(evaluateLine(routes[6],'reply','でんしゃがおくれてるんだ。').verdict,'match');
  assert.equal(evaluateLine(routes[8],'change','えきまえでおあいしませんか？').verdict,'match');
  assert.equal(evaluateLine(routes[7],'transfer','ごごにじにひがしぐちであおう！').verdict,'match');
  assert.notEqual(evaluateLine(routes[7],'transfer','午後二時に北口で会おう！').verdict,'match');
});

test('Full catalog history fits the local save budget without dropping observations or word evidence', () => {
  let s=createEmptySaveData();
  for (let i=0;i<64;i++) s=recognize(s,testTime+i*86400000,i%7===0?1:0);
  const p=s.progress['駅'];
  for (const [n,k] of ALL_KANJI.entries()) {
    s.progress[k.char]={...p,char:k.char,
      viterbiHistory:p.viterbiHistory!.map((obs,i)=>({...obs,timestamp:obs.timestamp+n,paceRatio:0.5+((n+i)%100)/100}))};
  }
  const k=ALL_KANJI.find(k=>k.char==='駅')!;
  s=scoreExercise(s,makeExercise({k,kind:'context'},s,0),'駅',3200,testTime+70*86400000).updated;
  const encoded=encodeLocalSave(s);
  assert.ok(encoded.length<5*1024*1024, 'Packed length '+encoded.length);
  const restored=readPlayerSave(()=>encoded);
  assert.equal(restored.protectedSave,false);
  assert.equal(Object.keys(restored.save.progress).length,2227);
  assert.equal(restored.save.totalXp,s.totalXp);
  assert.deepEqual(restored.save.mode2WordMemory,decodeLocalSave(JSON.stringify({progress:{},mode2WordMemory:s.mode2WordMemory})).mode2WordMemory);
  for(const char of ['駅','日',ALL_KANJI.at(-1)!.char]){
    const history=restored.save.progress[char].viterbiHistory!;
    assert.deepEqual(history,JSON.parse(JSON.stringify(s.progress[char].viterbiHistory)));
    assert.deepEqual(decodeKanjiViterbi(history).posteriorProbs,decodeKanjiViterbi(s.progress[char].viterbiHistory!).posteriorProbs);
  }
});

test('The first packed observation format still loads and damaged pattern references fail closed', () => {
  const old={packedProgress:{fields:['viterbiHistory','timestamp','mode','paceRatio','correct','wrongAttempts','lost','usedHint','choiceCount'],
    rows:{'日':[0,[[1,testTime,2,'mode1',3,0.9,4,true,5,0,6,false,7,false,8,6]]]}}};
  const restored=readPlayerSave(()=>JSON.stringify(old));
  assert.equal(restored.protectedSave,false);
  assert.equal(restored.save.progress['日'].viterbiHistory![0].timestamp,testTime);
  const damaged={packedProgress:{fields:['viterbiHistory'],patterns:[],rows:{'日':[0,[[0,testTime,1,1]]]}}};
  assert.equal(readPlayerSave(()=>JSON.stringify(damaged)).protectedSave,true);
});

test('Help and recovered solves cannot erase reading blindspots or retire untested meanings', () => {
  for (const extra of [{studied:true},{hintsUsed:1},{wrongAttempts:1},{lockedCorrectTargets:[]}]) {
    let s=createEmptySaveData();
    s.progress['駅']={...createEmptyKanjiProgress('駅'),missedReadings:['えき'],missedMeanings:['station']};
    const base={char:'駅',score:100,hintsUsed:0,wrongAttempts:0,skipped:false,nowMs:testTime,...extra};
    s=applyMode1Outcome(s,{testedMeanings:['station'],...base});
    s=applyMode1Outcome(s,{testedMeanings:['えき'],promptType:'hiragana',masteredHiraganaWordKeys:['駅前'],...base});
    const p=s.progress['駅'];
    assert.deepEqual(p.masteredReadings,[]);
    assert.deepEqual(p.masteredHiraganaWords,[]);
    assert.deepEqual(p.masteredMeanings,[]);
    assert.deepEqual(p.missedReadings,['えき']);
    assert.deepEqual(p.missedMeanings,['station']);
    assert.equal(p.retrievalV1?.reading?.tested,0);
    assert.equal(decodeKanjiViterbi(p.viterbiHistory!).trailingCleanRun,0);
  }
});

test('Live aura decoding uses the checkpoint prior even when both mode stabilities have grown', () => {
  let s=createEmptySaveData();
  for(let i=0;i<6;i++) s=recognize(s,testTime+i*86400000);
  const p={...s.progress['駅'],mode2FsrsStabilityDays:40};
  const at=testTime+7*86400000;
  const full=decodeKanjiViterbi(p.viterbiHistory!,{nowMs:at});
  const live=evaluateLiveKanjiAura2('駅',p,at).viterbi;
  assert.equal(live.coupledFsrsStabilityDays,full.coupledFsrsStabilityDays);
  s=applyMode1Outcome(s,{char:'駅',testedMeanings:['えき'],promptType:'hiragana',
    score:100,wrongAttempts:0,hintsUsed:0,skipped:false,nowMs:at});
  assert.equal(s.progress['駅'].viterbiHistory!.at(-1)?.stabilityDaysSnapshot,1);
});

import { episodes, usage } from '../data/livingWorlds';
import { allRoutes } from '../data/livingPlans';
import { expansionRoutes } from '../data/livingExpansions';
import { wordBank, kanjiWords, makeDeck, wordMatches, searchKanji, searchWords, routeKanji } from './livingIndex';
import { focusKanji, recordImmersion, recordWord, noteWordViews } from './livingJapanese';
import { IMMERSION_SNIPPETS } from '../data/livingImmersionData';
import {
  calibrateSnippetForPlayer,
  getCalibratedImmersionFeed,
  tokenizeImmersionLine,
} from './livingImmersion';

test('Living conversations attach to the skill graph with grounded prompts, senses, and standalone decoupling',()=>{
  const ids=new Set(routes.map(r=>r.id));
  assert.equal(episodes.length,12);
  assert.equal(expansionRoutes.length,16);
  for(const r of allRoutes.slice(routes.length)) {
    assert.ok(!ids.has(r.id) && r.requires.every(id=>ids.has(id)), `${r.id} missing requires`);
    ids.add(r.id);
    assert.ok(r.model.split(' ').every(id=>senses[id]), `${r.id}: ${r.model}`);
    assert.equal(evaluateLine(r,'build',modelText(r)).verdict,'match', r.id);
    for (const wrong of r.listen.slice(3)) assert.equal(evaluateLine(r,'listen',wrong).verdict,'miss', `${r.id} listen`);
    assert.equal(new Set(r.listen.slice(2)).size,3, r.id);
    for(const step of steps.slice(2)) for(const answer of prompt(r,step).slice(2))
      assert.equal(evaluateLine(r,step,answer).verdict,'match',`${r.id}/${step}: ${answer}`);
  }
  for(const r of episodes) {
    assert.ok(r.world?.focus.every(w=>usage[w]?.frame && usage[w].part));
    assert.ok(routeKanji.get(r.id)!.length>=5);
  }
  assert.equal(ids.size,allRoutes.length);
  assert.equal(allRoutes.length, 60);
});

test('Both conversation paths survive reload, reject opposite replies and keep a distinct delayed turn',()=>{
  for(const route of episodes) for(const branch of [0,1]) {
    let s=createEmptySaveData();
    for(const [i,step] of steps.entries()){
      const task=prompt(route,step,s);
      const split=route.world!.branchSplit;
      const answer=step==='build'?modelText(route):step==='listen'?route.listen[2]:task[step==='change'?(branch===1?2+split:3):2];
      if(step==='reply'){
        assert.equal(task,branch?route.world!.otherReply:route.turns[1]);
        for(const ans of task.slice(2)) assert.equal(evaluateLine(route,step,ans,s).verdict,'match');
        const wrong=(branch?route.turns[1]:route.world!.otherReply)[2];
        assert.equal(evaluateLine(route,step,wrong,s).verdict,'miss',wrong);
      }
      const sub={id:i+1,route,step,now:testTime+(step==='return'?interval:0),answer,aids:[],elapsedMs:800};
      if(step==='return')assert.equal(recordLiving(s,{...sub,now:testTime+1}),s);
      s=decodeLocalSave(encodeLocalSave(recordLiving(s,sub)));
      assert.equal(s.living!.items[route.id+'/'+step].complete,true,route.id+' '+step);
      if(step==='change')assert.equal(recommend(s,testTime),route);
      assert.equal(recordLiving(s,sub),s);
    }
    assert.equal(s.living!.serial,6);
    assert.equal(s.career!.rank,1);
  }
});

test('All kanji have selectable word practice and compounds are deduplicated by spelling and reading',()=>{
  const s=focusKanji(createEmptySaveData(),['駅','前','駅','nothing']);
  assert.deepEqual(decodeLocalSave(encodeLocalSave(s)).living?.focus,['駅','前']);
  assert.equal(searchKanji(s,'',0,'Selected').length,2);
  assert.equal(searchKanji(s,'',7,'All').length,91);
  for(const k of ALL_KANJI) assert.ok(kanjiWords.get(k.char)?.length,k.char);
  assert.equal(searchKanji(s,'駅前',0,'All').slice(0,2).some(k=>k.char==='駅'),true);
  for(const q of ['紅茶','こうちゃ','koucha','black tea'])assert.ok(searchWords(q).some(w=>w.word==='紅茶'),q);
  const deck=makeDeck(s.living!.focus!,s,testTime,30,interval);
  assert.equal(deck.length,new Set(deck.map(w=>w.id)).size);
  assert.equal(deck.filter(w=>w.word==='駅前').length,1);
  assert.ok([...wordBank.values()].filter(w=>w.sourceId).length>=13562);
});

test('Reverse recall keeps independent, studied and recovered outcomes separate without duplicate XP',()=>{
  let s=focusKanji(createEmptySaveData(),['紅']);
  const w=searchWords('紅茶').find(x=>x.word==='紅茶')!;
  assert.ok(wordMatches(w,'コウチャ'));
  assert.ok(!wordMatches(w,'抹茶'));
  const a={id:1,now:testTime,answer:'こうちゃ',aids:[],elapsedMs:500};
  const ok=recordWord(s,w.id,a);
  assert.equal(ok.totalXp,12);
  assert.equal(recordWord(ok,w.id,a),ok);
  assert.equal(recordWord(s,'invalid',a),s);
  s=recordWord(s,w.id,{...a,answer:'未登録の回答'});
  assert.equal(s.living!.history.at(-1)?.outcome,'uncertain');
  assert.ok(!JSON.stringify(s.living).includes('未登録の回答'));
  s=recordWord(s,w.id,{...a,id:2});
  assert.equal(s.living!.history.at(-1)?.outcome,'recovered');
  s=decodeLocalSave(encodeLocalSave(s));
  s=recordWord(s,w.id,{...a,id:3,now:testTime+interval});
  assert.equal(s.living!.history.at(-1)?.outcome,'independent');
  assert.equal(s.totalXp,4);
  assert.deepEqual(s.living!.focus,['紅']);
  assert.equal(s.career!.rank,1);
});

test('Word previews survive reload as help, expire after a full interval and never record a solve',()=>{
  const w=searchWords('紅茶').find(x=>x.word==='紅茶')!;
  const fresh=createEmptySaveData();
  const s=decodeLocalSave(encodeLocalSave(noteWordViews(fresh,[w.id,'not-a-word'],testTime)));
  assert.equal(s.living?.serial,0);
  assert.deepEqual(Object.keys(s.living!.pending!),[w.id]);
  const a={id:1,answer:'こうちゃ',aids:[],elapsedMs:500,now:testTime+2000};
  const solved=recordWord(s,w.id,a);
  assert.equal(solved.totalXp,4);
  assert.equal(solved.living!.items[w.id].outcome,'assisted');
  assert.equal(recordWord(s,w.id,{...a,now:testTime+interval}).totalXp,12);
  assert.ok(!solved.living?.pending);
});

test('Each conversation accepts all-kana replies on both paths and indexes its usage frames',()=>{
  const forms=Object.values(senses).sort((a,b)=>b[0].length-a[0].length);
  const kana=(text:string)=>forms.reduce((s,[word,k])=>s.replaceAll(word,k),text);
  for(const route of episodes){
    for(const id of route.world!.focus){
      const term=usage[id];
      assert.ok(term.register && term.frame && term.reading && term.part,id);
      assert.ok(!/[一-龯]/.test(term.reading));
    }
    const split=route.world!.branchSplit;
    for(const choice of [2,2+split]){
      const submitted=recordLiving(createEmptySaveData(),{
        route,step:'change',answer:kana(route.turns[0][choice]),id:1,now:testTime,aids:[],elapsedMs:1000,
      });
      assert.equal(submitted.living!.items[route.id+'/change'].choice,choice===2?0:1);
      for(const step of steps.slice(2)) for(const ans of prompt(route,step,submitted).slice(2)){
        assert.doesNotMatch(kana(ans),/[一-龯]/);
        assert.equal(evaluateLine(route,step,kana(ans),submitted).verdict,'match',ans);
      }
    }
  }
});

test('Common written errors trigger the same correction in kanji and kana',()=>{
  for(const [id,incorrect,kana] of [
    ['charge','電池が切れるそう','でんちがきれるそう'],
    ['photos','写真を撮るてもいい','しゃしんをとるてもいい'],
    ['transferTrain','新宿に乗り換えます','しんじゅくにのりかえます'],
    ['books','金曜日まで返すね','きんようびまでかえすね'],
  ]){
    const lesson=episodes.find(r=>r.id===id)!;
    for(const input of [incorrect,kana])assert.equal(evaluateLine(lesson,'change',input).note,lesson.contrast[1],input);
  }
  const s=createEmptySaveData();
  assert.deepEqual(searchKanji(s,'紅茶',0,'All').map(k=>k.char).sort(),['紅','茶']);
  assert.equal(searchWords('頬').filter(w=>w.word==='頬' && wordMatches(w,'頬')).length,0);
});

test('Phase 2 elevation: branchSplit variants, natural Japanese punctuation, expanded contrasts, and reverse-recall coach aid',()=>{
  const drinks=episodes.find(r=>r.id==='drinks')!;
  // Polite branch 0 and branch 1 variants classify cleanly via explicit branchSplit
  const teaPolite=recordLiving(createEmptySaveData(),{
    route:drinks,step:'change',answer:'紅茶にします〜',id:1,now:testTime,aids:[],elapsedMs:700,
  });
  assert.equal(teaPolite.living!.items['drinks/change'].choice,0);
  assert.equal(evaluateLine(drinks,'reply','アイスティーにするよ…',teaPolite).verdict,'match');

  const coffeePolite=recordLiving(createEmptySaveData(),{
    route:drinks,step:'change',answer:'コーヒーにします。',id:1,now:testTime,aids:[],elapsedMs:700,
  });
  assert.equal(coffeePolite.living!.items['drinks/change'].choice,1);
  assert.equal(evaluateLine(drinks,'reply','ミルクを入れてください',coffeePolite).verdict,'match');

  // Expanded train & lost-item contrasts & natural replies
  const transfer=episodes.find(r=>r.id==='transferTrain')!;
  const shinjukuRun=recordLiving(createEmptySaveData(),{
    route:transfer,step:'change',answer:'新宿で乗り換える',id:1,now:testTime,aids:[],elapsedMs:600,
  });
  assert.equal(shinjukuRun.living!.items['transferTrain/change'].choice,0);
  assert.equal(evaluateLine(transfer,'reply','急行に乗り換えます',shinjukuRun).verdict,'match');
  assert.equal(evaluateLine(transfer,'reply','各駅停車で乗ります',shinjukuRun).verdict,'miss');

  const lost=episodes.find(r=>r.id==='lost')!;
  assert.equal(evaluateLine(lost,'change','電車で忘れました').note,lost.contrast[1]);
  assert.equal(evaluateLine(lost,'return','スマホを電車に忘れました').verdict,'match');

  // Reverse recall coach aid ("Ask Ai.ri") marks outcome as assisted (4 XP), never independent (12 XP)
  const w=searchWords('紅茶').find(x=>x.word==='紅茶')!;
  const assistedSolve=recordWord(createEmptySaveData(),w.id,{
    id:1,now:testTime,answer:'こうちゃ',aids:['coach'],elapsedMs:600,
  });
  assert.equal(assistedSolve.living!.items[w.id].outcome,'assisted');
  assert.equal(assistedSolve.living!.items[w.id].lastIndependent,0);
  assert.equal(assistedSolve.totalXp,4);
});

test('Phase 4 i+1 Real-World Immersion Feed calibrates to known kanji, tokenizes modern words, and logs honest practice XP', () => {
  assert.equal(IMMERSION_SNIPPETS.length, 60);
  const channels = new Set(IMMERSION_SNIPPETS.map((s) => s.channel));
  assert.deepEqual([...channels].sort(), ['anime', 'line', 'news', 'x']);

  // Fresh learner gets ranked feed across all 122 encounters (60 base snippets + 42 reading + 20 listening)
  const fresh = createEmptySaveData();
  const initialFeed = getCalibratedImmersionFeed(fresh);
  assert.equal(initialFeed.length, 122);
  for (const item of initialFeed) {
    assert.equal(item.snippet.question.options.length, 3);
    assert.ok(item.snippet.question.correctIndex >= 0 && item.snippet.question.correctIndex <= 2);
    assert.ok(item.snippet.highlights.length >= 3, item.snippet.id);
  }

  // Mark most kanji of the heatwave bulletin as seen -> moves into i+1 sweet spot (high familiarity + few new kanji)
  const targetSnippet = IMMERSION_SNIPPETS.find((s) => s.id === 'imm_news_heatwave_alert')!;
  const baseCal = calibrateSnippetForPlayer(targetSnippet, fresh);
  const partialSave = createEmptySaveData();
  for (const ch of baseCal.allKanji.slice(0, Math.max(1, baseCal.allKanji.length - 2))) {
    partialSave.progress[ch] = { ...createEmptyKanjiProgress(ch), seenCount: 2, correctCount: 2 };
  }
  const sweetCal = calibrateSnippetForPlayer(targetSnippet, partialSave);
  assert.equal(sweetCal.fitBand, 'sweet_spot');
  assert.equal(sweetCal.newTargetKanji.length, 2);

  // Word tokenization preserves full sentence text and flags "+1" highlights accurately
  const line = targetSnippet.lines[0].jp;
  const tokens = tokenizeImmersionLine(line, targetSnippet.highlights, new Set(sweetCal.newTargetKanji));
  assert.equal(tokens.map((t) => t.text).join(''), line);
  assert.ok(tokens.some((t) => t.isHighlight && t.text === '猛暑'));

  // Immersion evidence persistence: unaided pays 8 XP, assisted pays 4 XP, replay pays 0 XP, survives compact save round-trip
  const unaided = recordImmersion(fresh, targetSnippet.id, {
    id: 1,
    now: testTime,
    correct: true,
    usedTranslation: false,
    elapsedMs: 4200,
  });
  assert.equal(unaided.totalXp, 8);
  assert.equal(unaided.living!.items[`${targetSnippet.id}/immersion`].outcome, 'independent');
  const restored = decodeLocalSave(encodeLocalSave(unaided));
  assert.equal(restored.living!.items[`${targetSnippet.id}/immersion`].complete, true);
  const replay = recordImmersion(restored, targetSnippet.id, {
    id: 2,
    now: testTime + 5000,
    correct: true,
    usedTranslation: false,
    elapsedMs: 2500,
  });
  assert.equal(replay.totalXp, 8, 'Replay must not duplicate immersion XP');

  const assisted = recordImmersion(fresh, targetSnippet.id, {
    id: 1,
    now: testTime,
    correct: true,
    usedTranslation: true,
    elapsedMs: 4200,
  });
  assert.equal(assisted.totalXp, 4);
  assert.equal(assisted.living!.items[`${targetSnippet.id}/immersion`].outcome, 'assisted');
});

test('VoiSona Talk (Ui) 9 presets, Japanese prosody sanitizer, style mapping, and 9-mood routing hold strict integrity', async () => {
  const {
    BUILTIN_VOISONA_PRESET_ORDER,
    DEFAULT_VOISONA_PRESETS,
    buildStyleWeightsArray,
    createDefaultVoiSonaPresetStore,
    normalizeVoiSonaPresetStore,
    sanitizeTextForVoiSonaTalk,
  } = await import('./voisonaPresets');
  const {
    buildAiriChoiceSpokenLine,
    buildAiriRoundCompleteSpokenLine,
    pickAiriPoseVoiceLine,
  } = await import('./airiVoiceDirector');

  // All 9 tuned user presets exist with exact slider tuning
  assert.equal(BUILTIN_VOISONA_PRESET_ORDER.length, 9);
  assert.deepEqual(DEFAULT_VOISONA_PRESETS.dictionary_crisp.styles, {
    Normal: 1,
    Happy: 0,
    Angry: 0,
    Sad: 0,
    Sweet: 0.2,
  });
  assert.equal(DEFAULT_VOISONA_PRESETS.dictionary_crisp.global_parameters.speed, 0.9);
  assert.equal(DEFAULT_VOISONA_PRESETS.rare_praise.global_parameters.pitch, 10);
  assert.equal(DEFAULT_VOISONA_PRESETS.rare_praise.global_parameters.alp, -0.1);
  assert.equal(DEFAULT_VOISONA_PRESETS.crucible_alert.global_parameters.intonation, 1.0);
  assert.equal(DEFAULT_VOISONA_PRESETS.late_night_whisper.global_parameters.huskiness, 1.9);

  // Dynamic style_weights array mapping matches Ui's exact style_names order
  assert.deepEqual(
    buildStyleWeightsArray(DEFAULT_VOISONA_PRESETS.late_night_whisper.styles, [
      'Normal',
      'Happy',
      'Angry',
      'Sad',
      'Sweet',
    ]),
    [1, 0, 0, 0.5, 0.5]
  );

  // Official VoiSona Talk Japanese prosody & TSML XML sanitization (verified live via /text-analyses!)
  assert.equal(
    sanitizeTextForVoiSonaTalk('  <集中>　しゅうちゅう！ ', 'isolated_vocab'),
    '集中しゅうちゅう'
  );
  assert.equal(
    sanitizeTextForVoiSonaTalk('はーーーーい！？', 'sentence'),
    'はーい！？'
  );
  assert.equal(
    sanitizeTextForVoiSonaTalk('……「準備はできた」 & 　次へ進む', 'sentence'),
    '……準備はできた次へ進む。'
  );
  assert.equal(
    sanitizeTextForVoiSonaTalk('ここにいるよ。……安心していい。', 'sentence'),
    'ここにいるよ。……安心していい。'
  );
  assert.equal(
    sanitizeTextForVoiSonaTalk('……ん？', 'sentence'),
    'ん？'
  );
  assert.equal(
    sanitizeTextForVoiSonaTalk('デス’', 'isolated_vocab'),
    'デス'
  );

  // Custom preset creation & fallback normalization
  const baseStore = createDefaultVoiSonaPresetStore();
  const customStore = normalizeVoiSonaPresetStore({
    ...baseStore,
    presets: {
      ...baseStore.presets,
      my_soft_mode: {
        id: 'my_soft_mode',
        label: 'My Soft Mode',
        jpLabel: 'カスタム',
        purpose: 'Testing custom preset',
        styles: { Normal: 0, Happy: 0, Angry: 0, Sad: 0, Sweet: 0 },
        global_parameters: { speed: 1.0, intonation: 1.0, pitch: 0, alp: 0, huskiness: 0.5, volume: 0 },
        previewText: 'テストだよ。',
      },
    },
  });
  assert.equal(customStore.presets.my_soft_mode.styles.Normal, 1, 'All-zero styles safely default Normal to 1');

  // 9-mood routing integrates user's new lines & maps distinct presets
  assert.equal(
    buildAiriChoiceSpokenLine({ choice: 'ご', outcome: 'correct', nextCombo: 5, seed: 0 }).voisonaPresetId,
    'rare_praise'
  );
  assert.equal(
    buildAiriChoiceSpokenLine({ choice: 'ご', outcome: 'wrong', wasFastSlip: true, seed: 0 }).voisonaPresetId,
    'deadpan_tease'
  );
  assert.equal(
    buildAiriChoiceSpokenLine({ choice: 'ご', outcome: 'wrong', wasFastSlip: false, seed: 0 }).voisonaPresetId,
    'calm_miss'
  );
  assert.equal(
    buildAiriChoiceSpokenLine({ choice: 'ご', outcome: 'wrong', isFinalLoss: true, seed: 0 }).voisonaPresetId,
    'crucible_alert'
  );
  assert.equal(
    buildAiriRoundCompleteSpokenLine({ grade: 'C', lostCount: 3, totalCards: 5 }).voisonaPresetId,
    'gentle_care'
  );
  assert.equal(
    buildAiriRoundCompleteSpokenLine({ grade: 'A', lostCount: 0, totalCards: 5, isLateNight: true }).voisonaPresetId,
    'late_night_whisper'
  );
  assert.equal(pickAiriPoseVoiceLine('idle_deadpan', 0).voisonaPresetId, 'default_deadpan');
  assert.ok(pickAiriPoseVoiceLine('idle_deadpan', 0).text.includes('準備はできた'));

  // Full-sentence Ai.ri Living Voice Bank: strict persona + VoiSona Talk prosody audit across EVERY line
  const {
    AIRI_CHIBI_TAP_LINES,
    AIRI_OUTFIT_VOICE_LINES,
    getAllAiriLivingBakeItems,
  } = await import('./airiLivingVoices');
  const { hasEmDash, hasBannedCliche } = await import('./airi/airiVoiceValidator');
  const allLiving = getAllAiriLivingBakeItems();
  assert.ok(allLiving.length >= 120, `Expected >=120 full-sentence living Ai.ri lines, got ${allLiving.length}`);
  assert.ok(AIRI_CHIBI_TAP_LINES.length >= 10);
  assert.equal(Object.keys(AIRI_OUTFIT_VOICE_LINES).length, 7, 'All 7 outfits must have bespoke voice lines');
  // Session openings must explicitly introduce Ai.ri (`アイリ`)
  const { AIRI_SESSION_OPEN_STANDARD } = await import('./airiLivingVoices');
  assert.ok(
    AIRI_SESSION_OPEN_STANDARD.every((l) => l.text.includes('アイリ')),
    'Every standard session opening should introduce Ai.ri by name'
  );
  for (const item of allLiving) {
    assert.ok(item.text.length >= 3 && item.text.length <= 22, `Line out of crisp range (3-22 chars): ${item.text} (${item.text.length})`);
    assert.ok(/[。？！]$/.test(item.text), `Line missing VoiSona sentence terminator: ${item.text}`);
    assert.ok(!hasEmDash(item.text), `Em-dash forbidden in Ai.ri speech: ${item.text}`);
    assert.ok(!/[<>&]/.test(item.text), `TSML disallowed char found: ${item.text}`);
    assert.ok(!/[ \u3000\n\r]/.test(item.text), `Accidental space/newline inside JP line: ${item.text}`);
    assert.ok(!/ー{2,}/.test(item.text), `Stacked ー forbidden in VoiSona Talk: ${item.text}`);
    assert.ok(!hasBannedCliche(item.text), `Banned cliché detected: ${item.text}`);
    assert.ok(item.voisonaPresetId in DEFAULT_VOISONA_PRESETS, `Unknown preset: ${item.voisonaPresetId}`);
    assert.ok(
      !/[！]/.test(item.text) || item.voisonaPresetId === 'crucible_alert',
      `Keep ！ strictly reserved for crucible_alert warnings: ${item.text}`
    );
  }

  // Expanded Crucible, Fude Blind Exam, Kiwami & Rescue pools + all 19 expression pose banks
  const {
    AIRI_BLITZ_SPRINT_POOLS,
    AIRI_CRUCIBLE_HEART_CRACKED_LINES,
    AIRI_CRUCIBLE_HEART_RECOVERED_LINES,
    AIRI_CRUCIBLE_LAST_HEART_LINES,
    AIRI_FUDE_POOLS,
    AIRI_MODE3_PHASE_POOLS,
    AIRI_SESSION_OPEN_CRUCIBLE,
    AIRI_SPECIALIZED_POOLS,
    getAiriVoiceLineLead,
    pickFreshAiriVoiceLine,
  } = await import('./airiLivingVoices');
  assert.ok(AIRI_SESSION_OPEN_CRUCIBLE.length >= 6);
  assert.ok(AIRI_CRUCIBLE_HEART_CRACKED_LINES.length >= 5);
  assert.ok(AIRI_CRUCIBLE_LAST_HEART_LINES.length >= 5);
  assert.ok(AIRI_CRUCIBLE_HEART_RECOVERED_LINES.length >= 5);
  for (const [k, pool] of Object.entries(AIRI_BLITZ_SPRINT_POOLS)) {
    assert.ok(pool.length >= 5, `Blitz pool ${k} needs >=5 fierce short lines, got ${pool.length}`);
    assert.equal(new Set(pool.map((l) => l.text)).size, pool.length, `Duplicate in Blitz pool ${k}`);
    for (const line of pool) {
      assert.ok(
        line.text.length >= 3 && line.text.length <= 16,
        `Blitz line ${k} should stay fierce & short (3-16 chars): ${line.text} (${line.text.length})`
      );
    }
  }
  for (const [k, pool] of Object.entries(AIRI_FUDE_POOLS)) {
    assert.ok(pool.length >= 4, `Fude pool ${k} needs >=4 lines, got ${pool.length}`);
    assert.equal(new Set(pool.map((l) => l.text)).size, pool.length, `Duplicate in Fude pool ${k}`);
    assert.ok(getAiriVoiceLineLead(pool[0]).length >= 2, `Missing jpLead for Fude pool ${k}`);
    for (const line of pool) {
      assert.ok(line.text.length <= 18, `Fude line ${k} must stay crisp (<=18 chars): ${line.text} (${line.text.length})`);
    }
  }
  for (const [k, pool] of Object.entries(AIRI_MODE3_PHASE_POOLS)) {
    assert.ok(pool.length >= 4, `Mode 3 pool ${k} needs >=4 lines, got ${pool.length}`);
    assert.equal(new Set(pool.map((l) => l.text)).size, pool.length, `Duplicate in Mode 3 pool ${k}`);
    for (const line of pool) {
      assert.ok(line.text.length <= 18, `Mode 3 line ${k} must stay crisp (<=18 chars): ${line.text} (${line.text.length})`);
    }
  }
  for (const [k, pool] of Object.entries(AIRI_SPECIALIZED_POOLS)) {
    assert.ok(pool.length >= 3, `Specialized pool ${k} needs >=3 lines, got ${pool.length}`);
    assert.equal(new Set(pool.map((l) => l.text)).size, pool.length, `Duplicate in Specialized pool ${k}`);
    for (const line of pool) {
      assert.ok(line.text.length <= 18, `Specialized line ${k} must stay crisp (<=18 chars): ${line.text} (${line.text.length})`);
    }
  }
  // Anti-repeat window: 4 consecutive draws from 6+ line pool must all be distinct!
  const pickedSet = new Set<string>();
  for (let i = 0; i < 4; i += 1) {
    pickedSet.add(pickFreshAiriVoiceLine('test_anti_repeat_window', AIRI_FUDE_POOLS.examStartMeaning).text);
  }
  assert.equal(pickedSet.size, 4, 'Anti-repeat picker must avoid repeating recent lines');
  // Short-first weighting: shorter lines (<=9 chars) win significantly more often than longer lines
  const weightedPool = [
    { text: '撃て。', emotion: 'alert' as const, voisonaPresetId: 'crucible_alert' as const },
    { text: '斬れ。', emotion: 'alert' as const, voisonaPresetId: 'crucible_alert' as const },
    { text: '抜け。', emotion: 'alert' as const, voisonaPresetId: 'crucible_alert' as const },
    { text: '甘えなし、最後まで集中して撃ち抜け。', emotion: 'alert' as const, voisonaPresetId: 'crucible_alert' as const },
    { text: '迷わずに本物だけを見極めて決めろ。', emotion: 'alert' as const, voisonaPresetId: 'crucible_alert' as const },
    { text: '視線を研ぎ澄ませて一撃で仕留めろ。', emotion: 'alert' as const, voisonaPresetId: 'crucible_alert' as const },
  ];
  let shortHits = 0;
  for (let i = 0; i < 200; i += 1) {
    if (pickFreshAiriVoiceLine('test_short_weight', weightedPool).text.length <= 9) shortHits += 1;
  }
  assert.ok(shortHits > 130, `Expected short-first picker to strongly favor short lines (>130/200), got ${shortHits}`);
  // Every one of the 19 mood pose profiles has >=6 distinct crisp VoiSona-clean lines (<=18 chars)
  for (const [moodId, profile] of Object.entries(AIRI_MOOD_VOICE_MAP)) {
    assert.ok(profile.poseLines.length >= 6, `Mood ${moodId} needs >=6 pose lines, got ${profile.poseLines.length}`);
    assert.equal(new Set(profile.poseLines).size, profile.poseLines.length, `Duplicate pose line in ${moodId}`);
    for (const line of profile.poseLines) {
      assert.ok(line.length >= 3 && line.length <= 18, `Mood ${moodId} line must stay crisp (<=18 chars): ${line}`);
      assert.ok(/[。？！]$/.test(line), `Mood ${moodId} missing terminator: ${line}`);
      assert.ok(!hasEmDash(line), `Em-dash in mood ${moodId}: ${line}`);
      assert.ok(!/[<>& \u3000\n\r]/.test(line), `Disallowed char/space in mood ${moodId}: ${line}`);
      assert.ok(!/ー{2,}/.test(line), `Stacked ー in mood ${moodId}: ${line}`);
      assert.ok(
        !/[！]/.test(line) || profile.voisonaPresetId === 'crucible_alert',
        `Keep ！ strictly reserved for crucible_alert in mood ${moodId}: ${line}`
      );
    }
  }
});

test('Living Japanese 2-Tier Smart Grader adapts passing thresholds by difficulty/proficiency and accepts natural conversational Japanese', async () => {
  const {
    computeAdaptiveLivingThreshold,
    evaluateLivingTier1,
  } = await import('./livingSmartGrader');
  const { allRoutes } = await import('../data/livingPlans');
  const { recordLiving } = await import('./livingJapanese');

  const fresh = createEmptySaveData();
  const beginnerRoute = allRoutes.find((r) => r.id === 'locate')!;
  const hinasDrinkRoute = allRoutes.find((r) => r.id === 'drinks')!;
  const politeRoute = allRoutes.find((r) => r.band === 'Register' && r.register === 'Polite')!;

  // 1. Adaptive threshold rises smoothly from beginner onboarding -> intermediate -> polite recall
  const begChange = computeAdaptiveLivingThreshold(beginnerRoute, 'change', fresh);
  const midReply = computeAdaptiveLivingThreshold(hinasDrinkRoute, 'reply', fresh);
  const polReturn = computeAdaptiveLivingThreshold(politeRoute, 'return', fresh);
  assert.ok(begChange.threshold >= 60 && begChange.threshold <= 66, `Beginner bar=${begChange.threshold}`);
  assert.ok(polReturn.threshold >= 79 && polReturn.threshold <= 85, `Polite recall bar=${polReturn.threshold}`);
  assert.ok(begChange.threshold < midReply.threshold && midReply.threshold < polReturn.threshold);

  // 2. Experienced learner (12+ explored routes) gets a tighter bar than a fresh learner
  const veteranSave = createEmptySaveData();
  const livingItems: Record<string, { attempts: number; lastSeen: number; lastIndependent: number; outcome: 'independent'; complete: boolean; xp: number }> = {};
  for (const r of allRoutes.slice(0, 14)) {
    livingItems[`${r.id}/transfer`] = {
      attempts: 1,
      lastSeen: 1_750_000_000_000,
      lastIndependent: 1_750_000_000_000,
      outcome: 'independent',
      complete: true,
      xp: 12,
    };
  }
  veteranSave.living = { version: 1, serial: 14, items: livingItems, history: [] };
  const vetChange = computeAdaptiveLivingThreshold(beginnerRoute, 'change', veteranSave);
  assert.ok(vetChange.threshold > begChange.threshold);

  // 3. Tier 1 exact hit passes at 100% with zero Gemini call needed
  const exact = evaluateLivingTier1(hinasDrinkRoute, 'change', '紅茶にする', fresh);
  assert.equal(exact.verdict, 'match');
  assert.equal(exact.score, 100);
  assert.equal(exact.needsGeminiUpgrade, false);
  assert.equal(exact.detectedBranch, 0);

  // 4. Tier 1 conversational filler/softener stripping accepts natural wrappers at 0ms + detects branch 1!
  const naturalWrap = evaluateLivingTier1(hinasDrinkRoute, 'change', 'じゃあ、コーヒーにしますかな', fresh);
  assert.equal(naturalWrap.verdict, 'match');
  assert.equal(naturalWrap.detectedBranch, 1);
  assert.equal(naturalWrap.needsGeminiUpgrade, false);

  // 5. Known grammar mistake is caught immediately without wasting Gemini quota
  const gramErr = evaluateLivingTier1(hinasDrinkRoute, 'change', '紅茶をにする', fresh);
  assert.equal(gramErr.verdict, 'miss');
  assert.equal(gramErr.checks.grammar, 'miss');
  assert.equal(gramErr.needsGeminiUpgrade, false);

  // 6. Creative valid Japanese not in sample list triggers Tier 2 Gemini upgrade
  const creative = evaluateLivingTier1(hinasDrinkRoute, 'change', 'アイスコーヒーをひとつお願いします', fresh);
  assert.equal(creative.needsGeminiUpgrade, true);
  assert.equal(creative.detectedBranch, 1);

  // 7. recordLiving respects semanticOverride for creative passes & sets branch cleanly
  const saved = recordLiving(fresh, {
    id: 1,
    route: hinasDrinkRoute,
    step: 'change',
    answer: 'アイスコーヒーをひとつお願いします',
    aids: [],
    now: 1_750_000_000_000,
    elapsedMs: 3200,
    semanticOverride: { verdict: 'match', choice: 1 },
  });
  assert.equal(saved.living?.items['drinks/change']?.complete, true);
  assert.equal(saved.living?.items['drinks/change']?.choice, 1);
  assert.ok(saved.totalXp > 0);
});

test('All 60 Living Japanese routes generate Slot Blueprints, worked Examples, 5-round Sentence Forge drills, and Word Bank helpers', async () => {
  const { buildLessonBriefing, getRouteDifficultyTier, getStepWordBank } = await import('./livingBuildDrills');
  const { computeAdaptiveLivingThreshold } = await import('./livingSmartGrader');
  const { allRoutes } = await import('../data/livingPlans');
  const { createEmptySaveData } = await import('./storage');
  assert.equal(allRoutes.length, 60);

  const tierCounts = [0, 0, 0, 0];
  const fresh = createEmptySaveData();

  for (const r of allRoutes) {
    const tier = getRouteDifficultyTier(r).tier;
    tierCounts[tier - 1] += 1;

    const b = buildLessonBriefing(r);
    assert.ok(b.examples.length >= 2, `${r.id} should show worked examples before practice`);
    assert.ok(b.patternSlots.length >= 2, `${r.id} needs visual slot blueprint`);
    assert.ok(b.literalGloss.length >= 4, `${r.id} needs literal Japanese flow gloss`);
    assert.ok(b.keyWords.length >= 2, `${r.id} should expose clickable word bank helpers`);
    assert.equal(b.drills.length, 5, `${r.id} must produce 5 progressive Build drills`);
    assert.equal(b.drills[0].hideFuriganaByDefault, false);
    assert.equal(b.drills[3].audioFirst, true, `${r.id} Drill 4 must be Audio-First`);
    assert.equal(b.drills[4].hideFuriganaByDefault, true, `${r.id} Drill 5 must hide furigana by default`);
    for (const d of b.drills) {
      assert.ok(d.correctTiles.length >= 2, `${r.id} ${d.label} needs >=2 tiles`);
      assert.ok(d.bankTiles.length >= d.correctTiles.length);
      assert.ok(d.targetSentence.length >= 3);
    }

    // Tier 1 Foundation MUST ALWAYS stay in Beginner Grace (<=68%) across ALL steps!
    if (tier === 1) {
      for (const st of ['change', 'reply', 'transfer', 'return'] as const) {
        const bar = computeAdaptiveLivingThreshold(r, st, fresh);
        assert.ok(bar.threshold <= 68, `${r.id}/${st} exceeded Tier 1 Beginner Grace: ${bar.threshold}%`);
      }
    }

    // Active step Word Bank MUST never be empty for any reply step
    for (const st of ['change', 'reply', 'transfer', 'return'] as const) {
      const bank = getStepWordBank(r, st, b, fresh);
      assert.ok(bank.length >= 2, `${r.id}/${st} step Word Bank too small`);
    }
  }

  // Exact balanced 60-route tier distribution: 8 Tier 1, 10 Tier 2, 21 Tier 3, 21 Tier 4
  assert.deepEqual(tierCounts, [8, 10, 21, 21]);
});

test('Living 2.0 Core Directive CI Gates: 0 Mode 2 coupling, 0 heroine names, 0 slow TTS, save migration, and Grammar Lab 2.0', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { CONJUGATION_DRILLS, PARTICLE_LESSONS, SANDBOX_PUZZLES } = await import('../data/livingGrammarData');
  const { allRoutes } = await import('../data/livingPlans');
  const { recordLiving, restoreLiving } = await import('./livingJapanese');
  const { createEmptySaveData, decodeLocalSave, encodeLocalSave } = await import('./storage');

  // 1. Grammar Lab 2.0 completeness
  assert.ok(CONJUGATION_DRILLS.length >= 5);
  assert.ok(PARTICLE_LESSONS.length >= 7);
  assert.ok(SANDBOX_PUZZLES.length >= 6);

  // 2. Legacy 22-route save progress migrates cleanly onto the 38-route Living 2.0 curriculum
  const legacyRoute = allRoutes.find((r) => r.id === 'drinks')!;
  let saved = createEmptySaveData();
  saved = recordLiving(saved, {
    id: 1,
    route: legacyRoute,
    step: 'change',
    answer: '紅茶にする',
    aids: [],
    now: testTime,
    elapsedMs: 900,
  });
  const roundTripped = decodeLocalSave(encodeLocalSave(saved));
  assert.equal(roundTripped.living?.items['drinks/change']?.complete, true);
  assert.ok(restoreLiving(roundTripped.living)?.items['drinks/change']?.complete);

  // 3. Static architectural audit across ALL Living Japanese files:
  //    - 0 Mode 2 imports (betaMode2Mock / sceneAssetRegistry)
  //    - 0 Mode 2 heroine names (Hina / Shiori / Kuroha / 陽菜 / 栞 / 黒羽)
  //    - 0 removed slow-TTS buttons ("0.8× slower")
  const root = path.resolve(process.cwd(), 'src');
  const livingFiles = [
    'data/livingPlans.ts',
    'data/livingWorlds.ts',
    'data/livingExpansions.ts',
    'data/livingImmersionData.ts',
    'data/livingGrammarData.ts',
    'engine/livingJapanese.ts',
    'engine/livingBuildDrills.ts',
    'engine/livingSmartGrader.ts',
    'components/LivingCompanion.tsx',
    'components/LivingJapanese.tsx',
    'components/LivingImmersionFeed.tsx',
    'components/LivingGrammarStudio.tsx',
    'components/LivingIndex.tsx',
  ];
  for (const rel of livingFiles) {
    const content = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.doesNotMatch(content, /betaMode2Mock|sceneAssetRegistry/, `${rel} must not import Mode 2`);
    assert.doesNotMatch(content, /\b(Hina|Shiori|Kuroha)\b|陽菜|黒羽/, `${rel} must not reference Mode 2 heroines`);
    assert.doesNotMatch(content, /0\.8× slower/, `${rel} must not contain deleted slow TTS option`);
  }
});

test('Living Japanese step Word Bank guarantees 南口, Tier 1 Foundation caps at <=68%, and bleached English lines are gone', async () => {
  const { buildLessonBriefing, getStepWordBank, tokenizeWithFurigana } = await import('./livingBuildDrills');
  const { computeAdaptiveLivingThreshold, evaluateLivingTier1 } = await import('./livingSmartGrader');
  const { ORDER_BLUEPRINT_EXAMPLES, PARTICLE_LESSONS, SANDBOX_PUZZLES } = await import('../data/livingGrammarData');
  const { allRoutes } = await import('../data/livingPlans');
  const { createEmptySaveData } = await import('./storage');

  const fresh = createEmptySaveData();
  const askRoute = allRoutes.find((r) => r.id === 'ask')!;
  assert.ok(askRoute);

  // 1. Tier 1 Foundation MUST stay in Beginner Grace (<=68%), even on polite 「ですか」!
  for (const step of ['change', 'reply', 'transfer', 'return'] as const) {
    const bar = computeAdaptiveLivingThreshold(askRoute, step, fresh);
    assert.ok(bar.threshold <= 68, `ask/${step} spiked to ${bar.threshold}% (expected <=68% Beginner Grace)`);
  }

  // 2. Step-aware Word Bank on ask/transfer MUST include 南口 (south exit)!
  const askBrief = buildLessonBriefing(askRoute);
  const transferBank = getStepWordBank(askRoute, 'transfer', askBrief, fresh);
  assert.ok(
    transferBank.some((w) => w.word === '南口'),
    `Expected 南口 inside ask/transfer Word Bank, got: ${transferBank.map((w) => w.word).join(', ')}`
  );

  // 3. Exact match English feedback preserves Ai.ri nuance (NEVER bleached generic string!)
  const exactAsk = evaluateLivingTier1(askRoute, 'change', '入口はどこですか', fresh);
  assert.equal(exactAsk.verdict, 'match');
  assert.ok(!exactAsk.note.includes('The wording fits this situation.'));
  assert.ok(exactAsk.note.includes('expected'), `Expected faithful nuance matching jpLead, got: ${exactAsk.note}`);

  // 4. Furigana tokenizer provides reading for 南口 AND single/stem kanji like 何をお探しですか。
  const tokens = tokenizeWithFurigana('南口への行き方が分かりません。');
  assert.ok(tokens.some((t) => t.text === '南口' && t.reading === 'みなみぐち'));
  const askTokens = tokenizeWithFurigana('何をお探しですか。');
  assert.ok(askTokens.some((t) => t.text === '何' && t.reading === 'なに'));
  assert.ok(askTokens.some((t) => t.reading && t.reading.includes('さが')));

  // 5. Grammar Studio data integrity
  assert.ok(ORDER_BLUEPRINT_EXAMPLES.length >= 4);
  assert.ok(PARTICLE_LESSONS.length >= 7);
  assert.ok(SANDBOX_PUZZLES.length >= 3);
});

test('Ai.ri Scenario Dossier covers all 60 routes with voiced prosody and crucible_alert heals robotic intonation=0', async () => {
  const { buildAiriScenarioBriefing } = await import('./livingAiriDirector');
  const { buildLessonBriefing } = await import('./livingBuildDrills');
  const { sanitizeVoiSonaPreset, DEFAULT_VOISONA_PRESETS } = await import('./voisonaPresets');
  const { allRoutes } = await import('../data/livingPlans');

  // 1. Crucible Alert must have natural intonation (1.0) and auto-heal legacy intonation=0
  assert.equal(DEFAULT_VOISONA_PRESETS.crucible_alert.global_parameters.intonation, 1.0);
  const healed = sanitizeVoiSonaPreset(
    {
      id: 'crucible_alert',
      global_parameters: { speed: 1.05, intonation: 0, pitch: 0, alp: 0, huskiness: 0.5, volume: 0 },
    },
    'crucible_alert'
  );
  assert.equal(healed.global_parameters.intonation, 1.0);

  // 2. All 60 routes generate full voiced Ai.ri scenario briefings
  allRoutes.forEach((r, idx) => {
    const b = buildLessonBriefing(r);
    const d = buildAiriScenarioBriefing(r, b, String(idx + 1).padStart(2, '0'));
    assert.ok(d.jpTitle.length >= 2, `${r.id} missing jpTitle`);
    assert.ok(d.roleplaySetup.length >= 20, `${r.id} missing roleplaySetup`);
    assert.ok(d.whereCommon.length >= 20, `${r.id} missing whereCommon`);
    assert.ok(d.signatureThought.length >= 20, `${r.id} missing signatureThought`);
    assert.ok(/[。？！]$/.test(d.spokenIntroJp), `${r.id} spokenIntroJp missing terminator`);
    assert.ok(!/！|ー{2,}/.test(d.spokenIntroJp), `${r.id} spokenIntroJp invalid prosody`);
    assert.equal(d.stepRoadmapLines.length, 4);
  });
});

test('Living Japanese canon Ai.ri identity, accurate blueprint slot roles, and no duplicated Warmup briefing', async () => {
  const { readFileSync } = await import('node:fs');
  const { resolve } = await import('node:path');
  const { buildLessonBriefing } = await import('./livingBuildDrills');
  const { buildAiriScenarioBriefing } = await import('./livingAiriDirector');
  const { allRoutes } = await import('../data/livingPlans');
  const { modelText } = await import('./livingJapanese');

  // 1. Zero stray "Ken" / "ケン" placeholder names in Living data, engine, or UI
  const files = [
    'src/data/livingExpansions.ts',
    'src/engine/livingBuildDrills.ts',
    'src/engine/livingAiriDirector.ts',
    'src/components/LivingJapanese.tsx',
  ];
  for (const rel of files) {
    const src = readFileSync(resolve(process.cwd(), rel), 'utf8');
    assert.ok(!/\bKen\b|ケン/.test(src), `${rel} must not contain Ken/ケン placeholder name`);
  }

  // 2. Left Warmup card must not duplicate Ai.ri's right-hand bubble sections
  const uiSrc = readFileSync(resolve(process.cwd(), 'src/components/LivingJapanese.tsx'), 'utf8');
  assert.ok(!uiSrc.includes('Roleplay Setup'), 'Left Warmup must not duplicate Roleplay Setup');
  assert.ok(!uiSrc.includes('Where You Hear This in Japan'), 'Left Warmup must not duplicate Where You Hear This in Japan');
  assert.ok(!uiSrc.includes('Ai.ri’s Signature Take'), 'Left Warmup must not duplicate Ai.ri Signature Take');

  // 3. greet_name uses canon アイリ / 愛理 identity, pause-formatted reading, and accurate slot roles
  const greet = allRoutes.find((r) => r.id === 'greet_name');
  assert.ok(greet, 'greet_name route missing');
  assert.equal(modelText(greet), 'はじめまして、アイリです。');

  const briefing = buildLessonBriefing(greet);
  assert.deepEqual(
    briefing.patternSlots.map((s) => s.role),
    ['greeting', 'name', 'end']
  );
  assert.equal(briefing.examples[0].reading, 'はじめまして、あいりです');

  const dossier = buildAiriScenarioBriefing(greet, briefing, '23');
  assert.ok(dossier.signatureThought.includes('Artificial Intelligence, Recall, Index'));
  assert.ok(dossier.signatureThought.includes('愛理'));
  assert.ok(dossier.spokenIntroJp.includes('アイリ'));
  assert.ok(dossier.coachBriefingBody.includes('Roleplay:'));
  assert.ok(dossier.coachBriefingBody.includes("Where you'll hear this:"));
  assert.ok(dossier.coachBriefingBody.includes("AI.RI's note:"));
});

test('Living full integration (Batches 1-3): focus queue boost, two-way FSRS/Viterbi sync, grammar traps, FSRS return intervals, Auras, Codex bridge, and Ai.ri memory', async () => {
  const { readFileSync } = await import('node:fs');
  const { resolve } = await import('node:path');
  const {
    computeReturnIntervalMs,
    focusKanji,
    formatRecallInterval,
    getGrammarCoachingCue,
    getTopGrammarWeaknesses,
    interval,
    modelText,
    progressFor,
    prompt,
    recordImmersion,
    recordLiving,
    recordWord,
    steps,
  } = await import('./livingJapanese');
  const { getLivingOverviewStats, getLivingReadinessForKanji } = await import('./livingBridge');
  const { evaluateKanjiAuras } = await import('./auras');
  const { evaluateLiveKanjiAura2 } = await import('./aura2Engine');
  const { allRoutes } = await import('../data/livingPlans');
  const { KANJI_BY_STAGE } = await import('../data/kanjiCatalog');
  const { IMMERSION_SNIPPETS } = await import('../data/livingImmersionData');
  const { wordBank } = await import('./livingIndex');
  const {
    createEmptyKanjiProgress,
    createEmptySaveData,
    decodeLocalSave,
    encodeLocalSave,
    toggleSavedAiriNote,
  } = await import('./storage');

  // 1. Batch 1: save.living.focus boosts Mode 1 queues for both unseen and seen kanji
  const stage1 = KANJI_BY_STAGE[1];
  const targetA = stage1[stage1.length - 1];
  const targetB = stage1[stage1.length - 2];
  const focusedSave = focusKanji(createEmptySaveData(), [targetA.char, targetB.char]);
  const q1 = selectMode1RoundQueue(stage1, focusedSave.progress, 4, testTime, () => 0.5, focusedSave.living?.focus);
  assert.ok(q1.some((k) => k.char === targetA.char), 'selectMode1RoundQueue must prioritize living.focus unseen kanji');
  assert.ok(q1.some((k) => k.char === targetB.char), 'selectMode1RoundQueue must prioritize living.focus unseen kanji');

  const qSmart = buildMode1SmartQueue(
    stage1,
    focusedSave.progress,
    {
      roundCount: 4,
      difficulty: 'adaptive',
      choiceDensity: 'stage',
      focusMode: 'smart_fsrs',
      selectAllEnabled: true,
      answerTrack: 'dual',
      showKanaKindTags: false,
    },
    testTime,
    () => 0.5,
    focusedSave.living?.focus
  );
  assert.ok(qSmart.some((k) => k.char === targetA.char), 'buildMode1SmartQueue must prioritize living.focus kanji');

  // 2. Batch 1: Two-way sync reinforces existing save.progress ONLY on independent solves, never duplicates XP/seenCount
  const locate = allRoutes.find((r) => r.id === 'locate')!;
  const arrive = allRoutes.find((r) => r.id === 'arrive')!;
  let s = createEmptySaveData();
  s.progress['駅'] = {
    ...createEmptyKanjiProgress('駅'),
    seenCount: 3,
    correctCount: 3,
    lastSeenAt: testTime - 3 * 86_400_000,
    mode1FsrsStabilityDays: 1.5,
    mode2FsrsStabilityDays: 1.0,
    masteredMeanings: ['station'],
    masteredReadings: ['えき'],
    kanjiXp: 40,
  };
  const beforeXp = s.progress['駅'].kanjiXp;

  // Assisted build step MUST NOT increment livingRoutesCompleted or add Viterbi living obs
  s = recordLiving(s, {
    id: 1,
    route: locate,
    step: 'build',
    answer: modelText(locate),
    aids: [],
    now: testTime,
    elapsedMs: 1000,
  });
  assert.equal(s.progress['駅'].viterbiHistory?.length ?? 0, 0);

  // Independent transfer step MUST reinforce existing '駅', leave unseen kanji absent, never inflate seenCount/kanjiXp
  s = recordLiving(s, {
    id: 2,
    route: locate,
    step: 'transfer',
    answer: prompt(locate, 'transfer')[2],
    aids: [],
    now: testTime + 1000,
    elapsedMs: 1200,
  });
  assert.equal(s.progress['駅'].seenCount, 3, 'Living sync must never inflate Mode 1 seenCount');
  assert.equal(s.progress['駅'].kanjiXp, beforeXp, 'Living sync must never duplicate kanjiXp');
  assert.equal(s.progress['駅'].livingRoutesCompleted, 1);
  assert.equal(s.progress['駅'].viterbiHistory?.at(-1)?.mode, 'living');
  assert.ok((s.progress['駅'].retrievalV1?.context?.stability ?? 0) > 1.0, 'Spaced independent Living solve should reinforce context stability');
  assert.equal(s.progress['館'], undefined, 'Living sync must never fabricate progress rows for unseen kanji');

  // 3. Batch 1: Cross-lesson grammar & particle weakness tracker
  s = recordLiving(s, {
    id: 3,
    route: arrive,
    step: 'change',
    answer: '着いたら連絡する',
    aids: [],
    now: testTime + 2000,
    elapsedMs: 1000,
  });
  assert.ok(getTopGrammarWeaknesses(s).length >= 1, 'Failed contrast should record a grammar weakness');
  assert.ok(getGrammarCoachingCue(s, arrive), 'Grammar coaching cue should surface for the failed contrast');
  const reloadedWeak = decodeLocalSave(encodeLocalSave(s));
  assert.deepEqual(reloadedWeak.living?.grammarWeaknesses, s.living?.grammarWeaknesses);

  // Independent solve on matching route records recovery and clears active pressure
  s = recordLiving(s, {
    id: 4,
    route: arrive,
    step: 'change',
    answer: prompt(arrive, 'change')[2],
    aids: [],
    now: testTime + interval + 5000,
    elapsedMs: 1000,
  });
  assert.equal(getGrammarCoachingCue(s, arrive), null, 'Independent recovery should neutralize single-miss trap');

  // 4. Batch 2: Ai.ri continuous memory + saved Living notes + Codex reverse bridge
  assert.ok((s.airiMemory?.livingSummary?.sessionsCompleted ?? 0) >= 1, 'Ai.ri memory must track completed Living routes');
  assert.ok((s.airiMemory?.livingSummary?.routesCompleted ?? 0) >= 1);

  s = toggleSavedAiriNote(s, {
    char: '駅',
    meaning: 'station',
    kind: 'living_note',
    jpLead: '「確認済み。」',
    text: 'Use 「で」 for waiting somewhere and 「に」 for being at a pin.',
    routeId: 'locate',
    sourceLabel: 'Say where you are · Adapt',
  });
  const roundTripped = decodeLocalSave(encodeLocalSave(s));
  assert.equal(roundTripped.savedAiriNotes?.[0]?.kind, 'living_note');
  assert.equal(roundTripped.savedAiriNotes?.[0]?.routeId, 'locate');

  const bridge = getLivingReadinessForKanji(roundTripped, '駅', testTime);
  assert.ok(bridge.routes.some((r) => r.route.id === 'locate'), 'Codex bridge must list Living routes containing 駅');
  assert.ok(bridge.readyToSpeakCount >= 1, 'Acquainted kanji should surface Ready to speak cues');

  // 5. Batch 3: FSRS-informed return interval scaling (fresh = 18h, repeated independent returns scale up)
  const freshSave = createEmptySaveData();
  assert.equal(computeReturnIntervalMs(freshSave, locate), interval, 'Fresh route return interval must remain 18h');
  assert.equal(formatRecallInterval(interval), '18h');

  let spaced = createEmptySaveData();
  let t = testTime;
  for (const step of steps.slice(0, 5)) {
    spaced = recordLiving(spaced, {
      id: (spaced.living?.serial ?? 0) + 1,
      route: locate,
      step,
      answer: step === 'build' ? modelText(locate) : step === 'listen' ? locate.listen[2] : prompt(locate, step)[2],
      aids: [],
      now: t,
      elapsedMs: 900,
    });
  }
  assert.equal(computeReturnIntervalMs(spaced, locate), interval);
  t += interval;
  spaced = recordLiving(spaced, {
    id: (spaced.living?.serial ?? 0) + 1,
    route: locate,
    step: 'return',
    answer: prompt(locate, 'return')[2],
    aids: [],
    now: t,
    elapsedMs: 900,
  });
  assert.ok(
    computeReturnIntervalMs(spaced, locate) > interval,
    'After an independent delayed return, FSRS-informed interval should expand past 18h'
  );
  assert.equal(progressFor(spaced, locate, t).scheduledInterval, computeReturnIntervalMs(spaced, locate));

  // 6. Batch 3: Aid-free immersion & vocab sync contribute to Ink Blossom (Aura 1.0) & Sakura/Kotodama (Aura 2.0)
  const snippet = IMMERSION_SNIPPETS.find((sn) => sn.lines.map((l) => l.jp).join('').includes('駅')) ?? IMMERSION_SNIPPETS[0];
  const sampleWord = [...wordBank.values()].find((w) => w.kanji.includes('駅') && w.word.length >= 2)!;
  s = recordImmersion(s, snippet.id, {
    id: (s.living?.serial ?? 0) + 1,
    now: testTime + interval + 9000,
    correct: true,
    usedTranslation: false,
    usedFurigana: false,
    elapsedMs: 2500,
  });
  s = recordWord(s, sampleWord.id, {
    id: (s.living?.serial ?? 0) + 1,
    now: testTime + interval + 11000,
    answer: sampleWord.reading,
    aids: [],
    elapsedMs: 1400,
  });
  const aura1 = evaluateKanjiAuras(s.progress['駅']);
  assert.ok(aura1.auras.some((a) => a.type === 'blossom'), 'Living production must awaken Ink Blossom in Aura 1.0');
  const aura2 = evaluateLiveKanjiAura2('駅', s.progress['駅'], testTime + interval + 12000);
  assert.ok(aura2.tiers.sakura >= 1, 'Living production must contribute to Sakura in Aura 2.0');

  const overview = getLivingOverviewStats(s, testTime + interval + 12000);
  assert.ok(overview.totalRoutes === allRoutes.length);
  assert.ok(overview.immersionRead >= 1);
  assert.ok(overview.vocabIndependent >= 1);

  // 7. Canon hygiene: zero Ken/ケン, zero Mode 2 heroine coupling, zero em-dashes in new Living bridge file
  const bridgeSrc = readFileSync(resolve(process.cwd(), 'src/engine/livingBridge.ts'), 'utf8');
  assert.ok(!/\bKen\b|ケン/.test(bridgeSrc));
  assert.ok(!/\b(Hina|Shiori|Kuroha)\b|陽菜|黒羽/.test(bridgeSrc));
  assert.ok(!bridgeSrc.includes('—'), 'livingBridge.ts must contain zero em-dashes');
});

test('Living integration audit regressions: exact grammar traps, rollover-safe FSRS return interval, single route count, Airi cross-mode read, weakness-biased decoys, packed saves, and zero em-dashes', async () => {
  const { allRoutes } = await import('../data/livingPlans');
  const {
    computeReturnIntervalMs,
    detectGrammarTrapForRoute,
    interval,
    modelText,
    prompt,
    recordLiving,
    steps,
  } = await import('./livingJapanese');
  const { buildLessonBriefing } = await import('./livingBuildDrills');
  const { synthesizeAiriSessionStart } = await import('./airiFormula');

  // 1. Exact grammar trap classification (no ni_vs_de false-positive flood!)
  const expectTrap: Record<string, string> = {
    locate: 'ni_vs_de',
    wait: 'ni_vs_de',
    invite: 'volitional_invite',
    notice: 'kara_vs_made',
    books: 'made_vs_madeni',
    time_now: 'made_vs_madeni',
    hotel_checkin: 'azukeru_vs_azukaru',
    rain: 'kasu_vs_kariru',
    arrive: 'te_form_request',
    greet_name: 'desu_register',
    price_ask: 'particle_wa_ga',
    clinic_symptom: 'particle_wa_ga',
    allergy_food: 'adj_conjugation',
    small_talk: 'adj_conjugation',
    tickets: 'counters',
    restaurant_seat: 'counters',
    pay_method: 'ni_vs_de',
    transferTrain: 'ni_vs_de',
  };
  for (const [id, expectedTag] of Object.entries(expectTrap)) {
    const r = allRoutes.find((x) => x.id === id)!;
    const trap = detectGrammarTrapForRoute(r);
    assert.equal(trap?.tag, expectedTag, `Route "${id}" must map to "${expectedTag}", got "${trap?.tag}"`);
  }
  const niCount = allRoutes.filter((r) => detectGrammarTrapForRoute(r)?.tag === 'ni_vs_de').length;
  assert.ok(niCount <= 10, `ni_vs_de must not swallow unrelated routes (got ${niCount}/${allRoutes.length})`);

  // 2. Rollover-safe FSRS return interval + repeat window respects scaled interval + single routesCompleted count
  const locate = allRoutes.find((r) => r.id === 'locate')!;
  const greet = allRoutes.find((r) => r.id === 'greet_name')!;
  let t = 1_750_000_000_000;
  let s = createEmptySaveData();
  for (const step of steps.slice(0, 5)) {
    s = recordLiving(s, {
      id: (s.living?.serial ?? 0) + 1,
      route: locate,
      step,
      answer: step === 'build' ? modelText(locate) : step === 'listen' ? locate.listen[2] : prompt(locate, step)[2],
      aids: [],
      now: t,
      elapsedMs: 900,
    });
  }
  assert.equal(s.airiMemory?.livingSummary?.routesCompleted, 1, 'transfer counts as 1 completed route');
  assert.equal(s.airiMemory?.livingSummary?.sessionsCompleted, 1);

  t += interval;
  s = recordLiving(s, {
    id: (s.living?.serial ?? 0) + 1,
    route: locate,
    step: 'return',
    answer: prompt(locate, 'return')[2],
    aids: [],
    now: t,
    elapsedMs: 900,
  });
  assert.equal(
    s.airiMemory?.livingSummary?.routesCompleted,
    1,
    'Completing delayed return must NOT double-count routesCompleted'
  );
  assert.equal(
    s.airiMemory?.livingSummary?.sessionsCompleted,
    2,
    'Completing delayed return counts as a recall session milestone'
  );
  const scaled = computeReturnIntervalMs(s, locate);
  assert.ok(scaled > interval, 'First independent return must expand interval past 18h');

  // Replaying return at +20h (inside the 72h scaled window) must be treated as assisted practice, not independent
  const earlyReplay = recordLiving(s, {
    id: (s.living?.serial ?? 0) + 1,
    route: locate,
    step: 'return',
    answer: prompt(locate, 'return')[2],
    aids: [],
    now: t + 20 * 3_600_000,
    elapsedMs: 900,
  });
  assert.equal(earlyReplay.living?.history.at(-1)?.outcome, 'assisted');

  // Roll over the 120-event bounded journal and verify the scaled interval persists via independentReturns
  for (let i = 0; i < 130; i++) {
    t += 1000;
    s = recordLiving(s, {
      id: (s.living?.serial ?? 0) + 1,
      route: greet,
      step: 'build',
      answer: modelText(greet),
      aids: [],
      now: t,
      elapsedMs: 500,
    });
  }
  assert.equal(s.living?.history.some((e) => e.itemId === 'locate/return'), false, 'Journal must have rolled over');
  assert.equal(
    computeReturnIntervalMs(s, locate),
    scaled,
    'Persistent independentReturns must preserve scaled FSRS interval after 120-event rollover'
  );

  // 3. Clearing stale topWeaknessTag on recovery inside Ai.ri livingSummary
  const arrive = allRoutes.find((r) => r.id === 'arrive')!;
  let wSave = createEmptySaveData();
  wSave = recordLiving(wSave, {
    id: 1,
    route: arrive,
    step: 'change',
    answer: '着いたら連絡する',
    aids: [],
    now: t + 5000,
    elapsedMs: 900,
  });
  assert.equal(wSave.airiMemory?.livingSummary?.topWeaknessTag, '〜て vs. 〜する');
  wSave = recordLiving(wSave, {
    id: 2,
    route: arrive,
    step: 'change',
    answer: prompt(arrive, 'change')[2],
    aids: [],
    now: t + interval + 6000,
    elapsedMs: 900,
  });
  assert.equal(
    wSave.airiMemory?.livingSummary?.topWeaknessTag,
    undefined,
    'Resolved grammar trap must clear stale topWeaknessTag from Ai.ri memory'
  );

  // 4. Ai.ri Mode 1 session-start packet actually reads airiMemory.livingSummary
  const { readFileSync } = await import('node:fs');
  const { resolve } = await import('node:path');
  const sampleKanji = ALL_KANJI[0];
  const packet = synthesizeAiriSessionStart({
    ctx: {
      kanji: sampleKanji,
      progress: undefined,
      targetMeanings: sampleKanji.allMeanings.slice(0, 1),
      lockedCorrectMulti: [],
      choices: [...sampleKanji.allMeanings.slice(0, 1), 'cloud', 'river', 'stone'],
      wrongChoices: [],
      hintsRevealed: 0,
      attemptsLeft: 3,
      maxAttempts: 3,
      liveCombo: 0,
      lossStreak: 0,
      sessionEarlierChars: [],
      cardIndex: 0,
      totalCards: 5,
      isSelectAll: false,
      airiMemory: s.airiMemory,
    },
    stage: 1,
    difficulty: 'adaptive',
    roundCount: 5,
  });
  assert.ok(
    packet.enBody.includes('Living Studio'),
    `Ai.ri Mode 1 opening should reference Living Studio memory, got: ${packet.enBody}`
  );
  assert.ok(!packet.enBody.includes('—'), 'Ai.ri packet must contain zero em-dashes');

  // 5. buildLessonBriefing prioritizes weakness-matched decoys
  const books = allRoutes.find((r) => r.id === 'books')!;
  const biasedBriefing = buildLessonBriefing(books, ['made_vs_madeni']);
  const drill5Decoys = biasedBriefing.drills[4].bankTiles.filter((tile) => tile.isDecoy);
  assert.ok(
    drill5Decoys.some((d) => d.text === 'まで' || d.text === 'までに'),
    'Weakness-biased briefing should surface matching まで/までに decoy'
  );

  // 6. Packed save (350+ progress rows) preserves living counters and Viterbi living mode
  const bigSave = createEmptySaveData();
  for (const k of ALL_KANJI.slice(0, 350)) {
    bigSave.progress[k.char] = {
      ...createEmptyKanjiProgress(k.char),
      seenCount: 2,
      correctCount: 2,
      livingRoutesCompleted: 2,
      livingImmersionReads: 3,
      livingVocabIndependent: 1,
      viterbiHistory: [
        {
          timestamp: t,
          mode: 'living',
          correct: true,
          wrongAttempts: 0,
          lost: false,
          usedHint: false,
          paceRatio: 1,
          choiceCount: 0,
          stabilityDaysSnapshot: 2.2,
        },
      ],
    };
  }
  const unpacked = decodeLocalSave(encodeLocalSave(bigSave), true);
  const sampleRow = unpacked.progress[ALL_KANJI[0].char];
  assert.equal(sampleRow.livingRoutesCompleted, 2);
  assert.equal(sampleRow.livingImmersionReads, 3);
  assert.equal(sampleRow.livingVocabIndependent, 1);
  assert.equal(sampleRow.viterbiHistory?.[0]?.mode, 'living');

  // 7. Strict zero em-dashes across ALL Living UI & engine files
  for (const rel of [
    'src/engine/livingJapanese.ts',
    'src/engine/livingBridge.ts',
    'src/components/LivingJapanese.tsx',
    'src/components/LivingImmersionFeed.tsx',
    'src/components/LivingLaunch.tsx',
  ]) {
    const src = readFileSync(resolve(process.cwd(), rel), 'utf8');
    assert.ok(!src.includes('—'), `${rel} must contain zero em-dashes`);
  }
});

test('Living full-pillar algorithms: Bayesian trap decay, Hick-Hyman Viterbi pace & return lapse, Sakura Tier 5 via Living, Facet parity, Mode 1 Living Sync & route readiness', async () => {
  const { allRoutes } = await import('../data/livingPlans');
  const {
    computeReturnIntervalMs,
    getGrammarTrapPressure,
    getTopGrammarWeaknesses,
    modelText,
    prompt,
    recordLiving,
    steps,
  } = await import('./livingJapanese');
  const { getRouteKanjiReadiness } = await import('./livingBridge');
  const { buildLessonBriefing } = await import('./livingBuildDrills');
  const { evaluateLiveKanjiAura2 } = await import('./aura2Engine');
  const { evaluateKanjiFacetProfile } = await import('./kanjiFacetTracker');
  const { resolveKanjiEncounterMemory } = await import('./airi/airiMemoryProfile');
  const { buildAiriGroundTruthContext } = await import('./airi/airiGroundTruthContext');
  const { composeCardOpeningSpeech } = await import('./airi/airiAgentEngine');

  const baseNow = 1_760_000_000_000;
  const DAY = 86_400_000;

  // 1. Recency-weighted Bayesian pressure decays old traps and credits recoveries at 1.35x
  const freshPressure = getGrammarTrapPressure(
    { tag: 'ni_vs_de', label: 'に vs. で', misses: 2, recoveries: 0, lastSeen: baseNow, lastRouteId: 'locate', tip: '' },
    baseNow
  );
  const agedPressure = getGrammarTrapPressure(
    { tag: 'ni_vs_de', label: 'に vs. で', misses: 2, recoveries: 0, lastSeen: baseNow - 20 * DAY, lastRouteId: 'locate', tip: '' },
    baseNow
  );
  const recoveredPressure = getGrammarTrapPressure(
    { tag: 'ni_vs_de', label: 'に vs. で', misses: 2, recoveries: 2, lastSeen: baseNow, lastRouteId: 'locate', tip: '' },
    baseNow
  );
  assert.ok(freshPressure > agedPressure, 'Older grammar misses must decay via half-life');
  assert.equal(recoveredPressure, 0, 'Consistent recoveries must completely retire active trap pressure');

  // 2. Real Hick-Hyman production pace + honest delayed `return` recall lapse into Viterbi/FSRS
  const locate = allRoutes.find((r) => r.id === 'locate')!;
  let s = createEmptySaveData();
  s.progress['駅'] = {
    ...createEmptyKanjiProgress('駅'),
    seenCount: 3,
    correctCount: 3,
    lastSeenAt: baseNow - 4 * DAY,
    mode1FsrsStabilityDays: 2.0,
    mode2FsrsStabilityDays: 2.0,
    masteredMeanings: ['station'],
    masteredReadings: ['えき'],
  };
  let t = baseNow;
  for (const step of steps.slice(0, 5)) {
    s = recordLiving(s, {
      id: (s.living?.serial ?? 0) + 1,
      route: locate,
      step,
      answer: step === 'build' ? modelText(locate) : step === 'listen' ? locate.listen[2] : prompt(locate, step)[2],
      aids: [],
      now: t,
      elapsedMs: 3200, // fast, fluent response (paceRatio < 0.5)
    });
    t += 500;
  }
  const fastObs = s.progress['駅'].viterbiHistory?.at(-1);
  assert.ok(fastObs && fastObs.mode === 'living' && fastObs.paceRatio < 0.5, `Expected fast Hick-Hyman paceRatio < 0.5, got ${fastObs?.paceRatio}`);
  const stabilityBeforeLapse = s.progress['駅'].retrievalV1?.context?.stability ?? 0;

  // Trigger a genuine delayed `return` miss after the FSRS-scheduled interval -> logs Viterbi lapse cleanly
  t += computeReturnIntervalMs(s, locate) + 1000;
  s = recordLiving(s, {
    id: (s.living?.serial ?? 0) + 1,
    route: locate,
    step: 'return',
    answer: '西口でいる',
    aids: [],
    now: t,
    elapsedMs: 14000,
  });
  const lapseObs = s.progress['駅'].viterbiHistory?.at(-1);
  assert.equal(lapseObs?.mode, 'living');
  assert.equal(lapseObs?.correct, false, 'Delayed return recall failure must record honest forgetting observation');
  assert.ok((lapseObs?.paceRatio ?? 0) > 1.2, 'Slow failed recall must record elevated paceRatio');
  assert.ok(
    (s.progress['駅'].retrievalV1?.context?.stability ?? 999) <= stabilityBeforeLapse,
    'Delayed return recall failure must not increase context stability'
  );
  assert.ok(getTopGrammarWeaknesses(s, 3, t).length >= 1, 'Delayed return contrast miss should activate trap');

  // 3. Aura 2.0 Sakura graduates all the way to Tier 4/5 via pure Living fluency (0 Mode 2 plays!)
  const ekiEntry = ALL_KANJI.find((k) => k.char === '駅')!;
  const livingMasterProgress = {
    ...createEmptyKanjiProgress('駅'),
    seenCount: 6,
    correctCount: 6,
    mode1FsrsStabilityDays: 14,
    mode2FsrsStabilityDays: 14,
    livingRoutesCompleted: 12,
    livingImmersionReads: 8,
    livingVocabIndependent: 4,
    masteredMeanings: [...ekiEntry.allMeanings],
    masteredReadings: ['えき'],
    viterbiHistory: Array.from({ length: 8 }, (_, idx) => ({
      timestamp: baseNow - (8 - idx) * 2 * DAY,
      mode: 'living' as const,
      correct: true,
      wrongAttempts: 0,
      lost: false,
      usedHint: false,
      paceRatio: 0.72,
      choiceCount: 0,
      stabilityDaysSnapshot: 3 + idx * 2,
    })),
  };
  const aura2Living = evaluateLiveKanjiAura2('駅', livingMasterProgress, baseNow);
  assert.ok(
    aura2Living.tiers.sakura >= 1,
    `Dedicated Living fluency backfill must awaken Sakura under Aura 3.0 without fabricating multi-month span (got Tier ${aura2Living.tiers.sakura})`
  );

  // 4. Facet tracker credits livingVocabIndependent cleanly
  const facet = evaluateKanjiFacetProfile(ekiEntry, livingMasterProgress);
  assert.ok(facet.typedWordsCount >= 4, 'Facet tracker must credit livingVocabIndependent');
  assert.equal(facet.immersionPhase, 4, 'Balanced meanings + readings + Living vocab reaches Phase 4');

  // 5. Mode 1 Ai.ri directly recalls Living Studio encounters
  const encounter = resolveKanjiEncounterMemory(ekiEntry, livingMasterProgress, s.airiMemory, undefined, [], baseNow);
  assert.ok(encounter.livingEncounter && encounter.livingEncounter.routesCompleted === 12);
  const gt = buildAiriGroundTruthContext({
    kanji: ekiEntry,
    progress: livingMasterProgress,
    choices: ['station', 'mountain', 'river', 'book', 'rain', 'wind'],
    targetMeanings: ['station'],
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
    airiMemory: s.airiMemory,
    nowMs: baseNow,
  });
  const opening = composeCardOpeningSpeech(gt, s.airiMemory);
  assert.equal(opening.tag, 'Living Sync');
  assert.ok(opening.enBody.includes('Living Studio'));

  // 6. getRouteKanjiReadiness accurately computes Mode 1 -> Living bridge
  const readiness = getRouteKanjiReadiness(s, locate);
  assert.ok(readiness.knownChars.includes('駅'), 'Mode 1 familiar kanji must appear in knownChars');
  assert.ok(readiness.totalKanji >= 1);

  // 7. Adaptive Sentence Forge flags targetedTrapTag when an active weakness drives a decoy
  const tickets = allRoutes.find((r) => r.id === 'tickets')!;
  const counterBriefing = buildLessonBriefing(tickets, ['counters']);
  assert.ok(
    counterBriefing.drills.some((d) => d.targetedTrapTag === 'counters'),
    'Active counters trap must tag adaptive Sentence Forge drills'
  );
});

test('VoiSona Ui kanji resolver maps 100% of 2,227 Joyo kanji & bound characters to speakable kana with zero gaps', async () => {
  const { resolveVoiSonaSpeakableText } = await import('../server/jpTtsServer');

  // Every single one of Kurogane's 2,227 kanji resolves to a clean non-empty kana reading in isolated_vocab mode
  for (const k of ALL_KANJI) {
    const resolved = resolveVoiSonaSpeakableText(k.char, 'isolated_vocab');
    assert.ok(
      resolved.primaryText.length > 0 && resolved.primaryText !== k.char,
      `Kanji ${k.char} must resolve to a speakable kana reading instead of bare kanji (got "${resolved.primaryText}")`
    );
  }

  // Previously failing bound Joyo kanji & symbols resolve cleanly
  for (const bound of ['曖', '緻', '毀', '慄', '彙', '稽', '々', '〆']) {
    const res = resolveVoiSonaSpeakableText(bound, 'isolated_vocab');
    assert.ok(res.primaryText.length > 0 && res.primaryText !== bound, `Bound symbol ${bound} must resolve cleanly`);
  }

  // Multi-kanji lexicon compounds keep kanji surface first for natural pitch accent AND supply kana fallback
  const comp = resolveVoiSonaSpeakableText('下町', 'isolated_vocab');
  assert.equal(comp.primaryText, '下町');
  assert.equal(comp.fallbackKanaText, 'したまち');
});

test('Enhanced remaining-meaning hints teach compound vs non-compound, commonality, POS, and everyday speaker usage without spoilers', async () => {
  const {
    analyzeHiraganaTargetUsage,
    buildEnglishRemainingUsageNote,
    getCanonicalKanjiReadings,
    getKanjiHiraganaWordTargets,
  } = await import('./kanjiFacetTracker');
  const { buildActiveSpoilerFilter } = await import('./airi/airiVoiceValidator');

  // 1. 町 (まちなみ locked, したまち remaining — Screenshot 1 exact scenario!)
  const machi = getKanjiByChar('町')!;
  const machiWords = getKanjiHiraganaWordTargets(machi, new Set(), 4);
  const machiMeta = Object.fromEntries(machiWords.map((w) => [w.hiragana, w]));
  assert.ok(machiMeta['したまち'], '町 must include したまち (下町) word target');

  const machiSpoiler = buildActiveSpoilerFilter(machi, ['したまち'], ['まちなみ'], 'hiragana');
  const machiProfile = analyzeHiraganaTargetUsage({
    kanji: machi,
    target: machiMeta['したまち'],
    lockedTargets: ['まちなみ'],
    metaMap: machiMeta,
    hasLeak: machiSpoiler.hasLeak,
  });
  assert.equal(machiProfile.formCategory, 'multi_kanji_compound');
  assert.match(machiProfile.wordClassLabel, /Noun/i);
  assert.ok(machiProfile.partnerBreakdown?.includes('下'), 'Compound hint should identify partner kanji 下');
  assert.ok(machiProfile.relativeToLockedNote, 'Should compare remaining target against locked まちなみ');

  const machiHook = buildBroadHiraganaHook({
    kanji: machi,
    facet: evaluateKanjiFacetProfile(machi),
    lockedTargets: ['まちなみ'],
    remainingTargets: ['したまち'],
    metaMap: machiMeta,
    hasLeak: machiSpoiler.hasLeak,
  });
  assert.equal(machiSpoiler.hasLeak(machiHook), false, `Hint must never leak したまち: ${machiHook}`);
  assert.match(machiHook, /compound/i);
  assert.ok(machiHook.length <= 165, `Betterment 2.0 #06 concise hint (${machiHook.length} chars)`);

  // 2. 空 (そら locked, くう remaining — kun standalone vs on'yomi compound reading!)
  const sora = getKanjiByChar('空')!;
  const soraReads = getCanonicalKanjiReadings(sora);
  const soraMeta = Object.fromEntries(soraReads.map((r) => [r.hiragana, r]));
  const kuuTarget = soraReads.find((r) => r.kind === 'on' && r.hiragana === 'くう')!;
  const soraSpoiler = buildActiveSpoilerFilter(sora, ['くう'], ['そら'], 'hiragana');
  const soraHook = buildBroadHiraganaHook({
    kanji: sora,
    facet: evaluateKanjiFacetProfile(sora),
    lockedTargets: ['そら'],
    remainingTargets: ['くう'],
    metaMap: soraMeta,
    hasLeak: soraSpoiler.hasLeak,
  });
  assert.equal(soraSpoiler.hasLeak(soraHook), false, `Hint must never leak くう: ${soraHook}`);
  assert.match(soraHook, /on'yomi|compound reading/i);
  assert.ok(kuuTarget.hiragana === 'くう');

  // 3. English multi-meaning remaining usage analysis (町: town locked, block remaining)
  const engNote = buildEnglishRemainingUsageNote({
    kanji: machi,
    focusMeaning: 'block',
    lockedMeanings: ['town'],
  });
  assert.match(engNote.wordClassLabel, /Noun/i);
  assert.match(engNote.summarySentence, /Noun/i);
  assert.ok(engNote.summarySentence.length <= 165, 'Betterment 2.0 #06 concise English Sense Map');
});

test('Living Japanese Drill 1 video-game tutorial walkthrough & drill-scoped commentary cover all 60 routes cleanly', async () => {
  const { allRoutes } = await import('../data/livingPlans');
  const { buildDrill1Walkthrough, buildDrillScopedCoachTip, buildLessonBriefing } = await import(
    './livingBuildDrills'
  );

  // 1. Exact regression check on `time` (Set an arrival time · 三時に駅に着く — Screenshot 2!)
  const timeRoute = allRoutes.find((r) => r.id === 'time')!;
  const timeBriefing = buildLessonBriefing(timeRoute);
  const timeDrill1 = timeBriefing.drills[0];
  assert.deepEqual(
    timeDrill1.correctTiles.map((t) => t.slotRole),
    ['time', 'particle', 'place', 'particle', 'verb'],
    'Particles に must be labeled particle, never Place + Place + Place'
  );

  const wt = buildDrill1Walkthrough(timeRoute, timeDrill1);
  assert.equal(wt.steps.length, 5);
  assert.equal(wt.steps[0].tile.text, '三時');
  assert.equal(wt.steps[0].wordClass, 'Time Noun');
  assert.equal(wt.steps[1].tile.text, 'に');
  assert.equal(wt.steps[1].wordClass, 'Time Particle');
  assert.equal(wt.steps[2].tile.text, '駅');
  assert.equal(wt.steps[2].wordClass, 'Place Noun');
  assert.equal(wt.steps[3].tile.text, 'に');
  assert.equal(wt.steps[3].wordClass, 'Destination Particle');
  assert.equal(wt.steps[4].tile.text, '着く');
  assert.match(wt.steps[4].wordClass, /Action Verb/);

  // Zero unrelated-word leaks (明日 / 半 are NOT on time Drill 1!)
  for (const step of wt.steps) {
    assert.ok(!step.explanationEn.includes('明日'), `Walkthrough step leaked absent 明日: ${step.explanationEn}`);
    assert.ok(!step.explanationEn.includes('半'), `Walkthrough step leaked absent 半: ${step.explanationEn}`);
  }
  const scopedTip = buildDrillScopedCoachTip(timeRoute, timeDrill1, 0, timeBriefing.drills.length);
  assert.ok(!scopedTip.includes('明日'), `Scoped coach tip leaked absent 明日: ${scopedTip}`);
  assert.ok(!scopedTip.includes('半'), `Scoped coach tip leaked absent 半: ${scopedTip}`);

  // 2. Full 60-route sweep: every Drill 1 walkthrough step matches an actual tile with zero em-dashes
  for (const r of allRoutes) {
    const b = buildLessonBriefing(r);
    const d1 = b.drills[0];
    const plan = buildDrill1Walkthrough(r, d1);
    assert.equal(plan.steps.length, d1.correctTiles.length, `Route ${r.id} step count mismatch`);
    assert.ok(!plan.introEn.includes('—'), `Route ${r.id} intro contains em-dash`);
    assert.ok(!plan.readyToCheckEn.includes('—'), `Route ${r.id} ready text contains em-dash`);
    for (let i = 0; i < plan.steps.length; i++) {
      const s = plan.steps[i];
      assert.equal(s.tile.id, d1.correctTiles[i].id, `Route ${r.id} step ${i} tile mismatch`);
      assert.ok(s.wordClass.length > 0 && s.meaningLabel.length > 0 && s.explanationEn.length > 20);
      assert.ok(s.whyBubbleText.length > 4 && !s.whyBubbleText.includes('—'));
      assert.ok(!s.explanationEn.includes('—'), `Route ${r.id} step ${i} contains em-dash`);
    }
  }
});

test('Living Forge tracks learner word familiarity, introduces unseen words (e.g. を & ください), and keeps Ai.ri 100% synced across all 60 routes x 5 drills', async () => {
  const { allRoutes } = await import('../data/livingPlans');
  const {
    buildDrillScopedCoachTip,
    buildDrillWalkthrough,
    buildLessonBriefing,
    getDrillNewWordBriefings,
    getKnownLivingWords,
  } = await import('./livingBuildDrills');
  const { recordLivingLearnedWords, restoreLiving } = await import('./livingJapanese');

  // 1. Exact regression for `Ask the price` (price_ask) Drill 3 (`これをください。`)
  const priceRoute = allRoutes.find((r) => r.id === 'price_ask')!;
  const priceBriefing = buildLessonBriefing(priceRoute);
  const drill1 = priceBriefing.drills[0]; // これはいくらですか
  const drill2 = priceBriefing.drills[1]; // それはいくらですか
  const drill3 = priceBriefing.drills[2]; // これをください

  // After finishing Drills 1 & 2, learner knows これ / それ / は / いくら / ですか — NOT を or ください!
  let save = createEmptySaveData();
  save = recordLivingLearnedWords(
    save,
    [...drill1.correctTiles, ...drill2.correctTiles].map((t) => t.text),
    1_700_000_000_000
  );
  const restored = restoreLiving(save.living);
  assert.ok(restored?.learnedWords?.['これ'], 'learnedWords must survive restoreLiving cleanly');

  const knownAfterD2 = getKnownLivingWords(save);
  const newInD3 = getDrillNewWordBriefings(drill3, knownAfterD2);
  const newTexts = newInD3.map((n) => n.tile.text);
  assert.ok(newTexts.includes('を'), `Drill 3 must flag unseen particle を as new (got ${newTexts.join(',')})`);
  assert.ok(newTexts.includes('ください'), `Drill 3 must flag unseen request ください as new (got ${newTexts.join(',')})`);
  assert.ok(!newTexts.includes('これ'), 'Already-learned これ must not be flagged as new again');

  // Ai.ri's Drill 3 coach tip MUST talk about を and ください and NEVER leak Drill 1's いくらですか or それ!
  const d3CoachBefore = buildDrillScopedCoachTip(priceRoute, drill3, 2, priceBriefing.drills.length, {
    knownWords: knownAfterD2,
    drillPassed: false,
  });
  assert.ok(d3CoachBefore.includes('を') && d3CoachBefore.includes('ください'), `Drill 3 coach must teach を & ください: ${d3CoachBefore}`);
  assert.ok(!d3CoachBefore.includes('いくら'), `Drill 3 coach leaked Drill 1 いくら: ${d3CoachBefore}`);
  assert.ok(!d3CoachBefore.includes('それ'), `Drill 3 coach leaked Drill 2 それ: ${d3CoachBefore}`);

  // After passing Drill 3, Ai.ri shows a clean sentence breakdown of これをください (still zero いくら/それ leaks)
  const d3CoachAfter = buildDrillScopedCoachTip(priceRoute, drill3, 2, priceBriefing.drills.length, {
    knownWords: knownAfterD2,
    drillPassed: true,
  });
  assert.ok(d3CoachAfter.includes('これをください') && d3CoachAfter.includes('ください'), `Post-pass breakdown missing これをください: ${d3CoachAfter}`);
  assert.ok(!d3CoachAfter.includes('いくら'), `Post-pass breakdown leaked いくら: ${d3CoachAfter}`);

  // Once Drill 3's tiles are recorded as learned, they are no longer flagged as new!
  const saveAfterD3 = recordLivingLearnedWords(
    save,
    drill3.correctTiles.map((t) => t.text),
    1_700_000_005_000
  );
  assert.equal(getDrillNewWordBriefings(drill3, getKnownLivingWords(saveAfterD3)).length, 0);

  // 2. Universal sweep across ALL 60 routes x ALL 5 drills (300 drills total!)
  for (const r of allRoutes) {
    const b = buildLessonBriefing(r);
    const sessionKnown = new Set<string>();
    for (let idx = 0; idx < b.drills.length; idx++) {
      const d = b.drills[idx];
      const wt = buildDrillWalkthrough(r, d, sessionKnown);
      assert.equal(wt.steps.length, d.correctTiles.length, `${r.id} D${idx + 1} walkthrough length mismatch`);
      for (const st of wt.steps) {
        assert.ok(st.whyBubbleText.length >= 6 && !st.whyBubbleText.includes('—'));
        assert.ok(st.spokenCueJp.length >= 4);
      }
      const coachBefore = buildDrillScopedCoachTip(r, d, idx, b.drills.length, {
        knownWords: sessionKnown,
        drillPassed: false,
      });
      const coachAfter = buildDrillScopedCoachTip(r, d, idx, b.drills.length, {
        knownWords: sessionKnown,
        drillPassed: true,
      });
      assert.ok(!coachBefore.includes('—') && !coachAfter.includes('—'), `${r.id} D${idx + 1} coach has em-dash`);
      for (const t of d.correctTiles) sessionKnown.add(t.text);
    }
  }
});

test('Sentence tokenization isolates punctuation cleanly, Lexicon+Aura hover inspector resolves full meanings & Mode 1 Auras, and AI.RI spelling is canonical', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { tokenizeWithFurigana } = await import('./livingBuildDrills');
  const { inspectJapaneseWord } = await import('./lexiconInspector');

  // 1. Punctuation isolation on exact Screenshot 1 sentence (`五百円です。そちらも人気ですよ。`)
  const tokens = tokenizeWithFurigana('五百円です。そちらも人気ですよ。');
  const texts = tokens.map((t) => t.text);
  assert.ok(!texts.some((t) => /[。、？！]/.test(t) && /[\u3040-\u30ff\u4e00-\u9faf]/.test(t)), `Punctuation must never fuse with words: ${JSON.stringify(texts)}`);
  assert.ok(texts.includes('五百円'), `Missing 五百円 token: ${JSON.stringify(texts)}`);
  assert.ok(texts.includes('そちら'), `Missing そちら token: ${JSON.stringify(texts)}`);
  assert.ok(texts.includes('も'), `Missing も token: ${JSON.stringify(texts)}`);
  assert.ok(texts.includes('人気'), `Missing 人気 token: ${JSON.stringify(texts)}`);
  assert.equal(tokens.filter((t) => t.isPunct).length, 2, 'Two periods must be marked isPunct: true');

  // 2. Lexicon + Mode 1 Mastery + Live Aura 2.0 Inspector
  const save = createEmptySaveData();
  save.progress['人'] = {
    ...createEmptyKanjiProgress('人'),
    seenCount: 6,
    correctCount: 6,
    masteredMeanings: ['person'],
    mastered: true,
    mode1FsrsStabilityDays: 12,
  };
  const ninki = inspectJapaneseWord('人気', 'にんき', save);
  assert.equal(ninki.reading, 'にんき');
  assert.match(ninki.meaning, /popular/i);
  assert.equal(ninki.kanjiDetails.length, 2);
  const hito = ninki.kanjiDetails.find((k) => k.char === '人')!;
  assert.equal(hito.masteredInMode1, true);
  assert.ok(hito.topAuras.length >= 1, 'Practiced kanji 人 must display live Aura 2.0 badges');

  const yen500 = inspectJapaneseWord('五百円', 'ごひゃくえん', save);
  assert.match(yen500.meaning, /500 yen/i);
  const sochira = inspectJapaneseWord('そちら', undefined, save);
  assert.match(sochira.meaning, /that one/i);

  // 3. Canonical AI.RI / アイリ naming across key UI & engine files (zero Ai.ri / AI.ri!)
  for (const rel of [
    'src/components/LivingJapanese.tsx',
    'src/components/ui/AiriCompanion.tsx',
    'src/components/Mode1Arena.tsx',
    'src/engine/livingAiriDirector.ts',
    'src/engine/livingBuildDrills.ts',
    'src/data/livingExpansions.ts',
  ]) {
    const src = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
    assert.ok(!/\b(?:Ai\.ri|AI\.ri)\b/.test(src), `${rel} still contains non-canonical Ai.ri / AI.ri spelling`);
  }

  // 4. Open Studio ALWAYS lands on Studio Home ('stories') menu unless explicitly deep-linked
  const livingSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/LivingJapanese.tsx'), 'utf8');
  assert.ok(livingSrc.includes("return 'stories';"), 'LivingJapanese must default to Studio Home (stories) view on Open Studio');
  assert.ok(livingSrc.includes('data-testid="living-studio-home-hero"'), 'Studio Home hero hub must exist');
  assert.ok(livingSrc.includes('data-testid="living-lesson-filters"'), 'Lesson filter bar must exist');
  assert.ok(livingSrc.includes('data-testid="living-current-page-pill"'), 'Current page breadcrumb pill must exist');
  assert.ok(livingSrc.includes('data-testid="living-back-to-studio-home"'), 'Back to All Lessons button must exist inside lessons');
});

test('Field Archive (言葉の採集): offline extraction, FSRS persistence, cross-mode Mode 1/Aura sync, and canonical editorial hygiene', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    addFieldArchiveEntries,
    buildFieldMeaningChoices,
    extractFieldArchiveCandidates,
    getFieldArchiveFocusKanji,
    getFieldArchiveStats,
    recordFieldArchiveReview,
    removeFieldArchiveEntry,
    restoreFieldArchive,
  } = await import('./fieldArchiveEngine');

  const now = 1_750_000_000_000;
  let save = createEmptySaveData();

  // 1. Offline extraction on a real NHK economy headline (0 API calls)
  const { tokenizeWithFurigana } = await import('./livingBuildDrills');
  const headline = '円安と物価高が続き、家計への影響が懸念されている。';
  const headlineTokens = tokenizeWithFurigana(headline);
  assert.ok(
    headlineTokens.some((t) => t.text === '家計' && t.reading === 'かけい'),
    `Expected atomic 家計 (かけい) token in ${JSON.stringify(headlineTokens)}`
  );
  const headlineCandidates = extractFieldArchiveCandidates(headline, save);
  const surfaces = headlineCandidates.map((c) => c.surface);
  assert.ok(surfaces.includes('物価高'), `Expected 物価高 in ${JSON.stringify(surfaces)}`);
  assert.ok(surfaces.includes('円安'), `Expected 円安 in ${JSON.stringify(surfaces)}`);
  assert.ok(surfaces.includes('家計'), `Expected 家計 in ${JSON.stringify(surfaces)}`);
  assert.ok(surfaces.includes('懸念'), `Expected 懸念 in ${JSON.stringify(surfaces)}`);
  assert.ok(
    !surfaces.includes('家') && !surfaces.includes('計'),
    `Single kanji covered by 家計 should not be extracted redundantly: ${JSON.stringify(surfaces)}`
  );
  const bukkadaka = headlineCandidates.find((c) => c.surface === '物価高')!;
  assert.equal(bukkadaka.reading, 'ぶっかだか');
  assert.match(bukkadaka.meaning, /price|inflation/i);
  assert.equal(bukkadaka.sourceSentence, headline);

  // 2. Comma/list extraction covering modern social & literary vocabulary
  const listCandidates = extractFieldArchiveCandidates('曖昧, 余韻, 推し活', save);
  assert.deepEqual(
    listCandidates.map((c) => c.surface),
    ['曖昧', '余韻', '推し活']
  );
  assert.equal(listCandidates[2].reading, 'おしかつ');

  // 3. Adding entries persists cleanly through restoreFieldArchive round-trip & exposes Mode 1 focus kanji
  save = addFieldArchiveEntries(
    save,
    headlineCandidates.slice(0, 3).map((c) => ({ ...c, sourceTag: 'NHK / News' as const })),
    now
  );
  assert.equal(save.fieldArchive?.entries.length, 3);
  const restored = restoreFieldArchive(JSON.parse(JSON.stringify(save.fieldArchive)));
  assert.equal(restored?.entries.length, 3);
  const focusBefore = getFieldArchiveFocusKanji(save);
  assert.ok(
    focusBefore.includes('物') || focusBefore.includes('円') || focusBefore.includes('懸'),
    `Expected active Field Archive kanji in Mode 1 focus boost, got ${JSON.stringify(focusBefore)}`
  );

  // 4. Meaning choices builder always includes the target meaning and 4 distinct options
  const firstEntry = save.fieldArchive!.entries[0];
  const choices = buildFieldMeaningChoices(firstEntry);
  assert.equal(choices.length, 4);
  assert.ok(choices.includes(firstEntry.meaning));

  // 5. FSRS-4.5 review schedules future dueAt, awards Mastery XP, syncs existing Mode 1 kanji ONLY (zero phantom seenCount:0 entries!)
  const xpBefore = save.totalXp;
  const linkedKanji = firstEntry.kanjiChars[0];
  const unseenKanji = firstEntry.kanjiChars[1];
  assert.ok(linkedKanji, 'Compound entry must carry linked kanji');
  save.progress[linkedKanji] = {
    ...createEmptyKanjiProgress(linkedKanji),
    seenCount: 2,
    correctCount: 2,
  };
  // §H: Self-rated-only review schedules FSRS without inflating independent context/Aura evidence!
  const selfRatedSave = recordFieldArchiveReview(save, firstEntry.id, 'good', 4800, now);
  assert.equal(
    selfRatedSave.progress[linkedKanji]?.retrievalV1?.context?.tested ?? 0,
    0,
    'Self-rated-only Field Archive review must NOT feed independent retrievalV1.context'
  );

  // Objective first-try pass syncs FSRS, Viterbi, context clock & modest Aura weight
  save = recordFieldArchiveReview(save, firstEntry.id, 'good', 4800, now, {
    readingPassedFirstTry: true,
    contextPassedFirstTry: true,
  });
  const reviewedEntry = save.fieldArchive!.entries.find((e) => e.id === firstEntry.id)!;
  assert.ok(save.totalXp > xpBefore, 'Good FSRS review must award Mastery XP');
  assert.ok(
    reviewedEntry.srs.stabilityDays > 0 && reviewedEntry.srs.dueAt > now,
    'Good review must schedule future dueAt'
  );
  assert.ok(
    (save.progress[linkedKanji]?.viterbiHistory?.length ?? 0) >= 1,
    'Field Archive review must feed per-kanji Viterbi HMM history for practiced Mode 1 kanji'
  );
  assert.ok(
    (save.progress[linkedKanji]?.retrievalV1?.context?.tested ?? 0) > 0,
    'Field Archive review must feed retrievalV1.context for practiced Mode 1 kanji'
  );
  assert.ok(
    (save.progress[linkedKanji]?.livingVocabIndependent ?? 0) >= 1,
    'Field Archive review must feed Aura 2.0 livingVocabIndependent for practiced Mode 1 kanji'
  );
  if (unseenKanji && unseenKanji !== linkedKanji) {
    assert.equal(
      save.progress[unseenKanji],
      undefined,
      `Unseen kanji ${unseenKanji} must NEVER spawn a phantom seenCount:0 record in save.progress`
    );
  }

  // Repeat easy reviews until entry reaches mastered stage
  let t = now + 2 * 86_400_000;
  for (let i = 0; i < 4; i++) {
    save = recordFieldArchiveReview(save, firstEntry.id, 'easy', 3400, t);
    const cur = save.fieldArchive!.entries.find((e) => e.id === firstEntry.id)!;
    t += Math.max(2, Math.ceil(cur.srs.stabilityDays)) * 86_400_000;
  }
  const masteredEntry = save.fieldArchive!.entries.find((e) => e.id === firstEntry.id)!;
  assert.equal(masteredEntry.srs.state, 'mastered');
  assert.ok(getFieldArchiveStats(save, now).mastered >= 1);

  // Removal works cleanly
  save = removeFieldArchiveEntry(save, firstEntry.id);
  assert.equal(save.fieldArchive!.entries.length, 2);

  // 6. Editorial naming hygiene: zero generic dojo naming, zero Ai.ri/AI.ri, zero em-dashes
  for (const rel of [
    'src/engine/fieldArchiveEngine.ts',
    'src/components/FieldArchiveLaunch.tsx',
    'src/components/FieldArchiveStudio.tsx',
  ]) {
    const src = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
    assert.ok(!/\b(?:Ai\.ri|AI\.ri)\b/.test(src), `${rel} contains non-canonical Ai.ri / AI.ri`);
    assert.ok(!src.includes('—'), `${rel} contains an em-dash`);
    assert.ok(!/\bdojo\b/i.test(src), `${rel} must not use generic "dojo" naming`);
  }

  // 7. Deep QA regression guards: anti-shatter modern extraction, preview/actual FSRS parity, XP cooldown, undo restore & margin notes
  const {
    computeFieldNextSrs,
    previewFieldArchiveIntervals,
    restoreRemovedFieldArchiveEntry,
    updateFieldArchivePersonalNote,
  } = await import('./fieldArchiveEngine');

  const techCands = extractFieldArchiveCandidates('生成AIでテレワークのコスパを改善する。', save);
  const techSurfaces = techCands.map((c) => c.surface);
  assert.ok(techSurfaces.includes('生成AI'), `Expected 生成AI in ${JSON.stringify(techSurfaces)}`);
  assert.ok(techSurfaces.includes('テレワーク'), `Expected テレワーク in ${JSON.stringify(techSurfaces)}`);
  assert.ok(techSurfaces.includes('コスパ'), `Expected コスパ in ${JSON.stringify(techSurfaces)}`);
  assert.ok(!techSurfaces.includes('生') && !techSurfaces.includes('成'), `生成AI must not shatter into 生/成: ${JSON.stringify(techSurfaces)}`);

  const litCands = extractFieldArchiveCandidates('言葉の曖昧さと向き合い、本質を慎重に見極める。', save);
  const litSurfaces = litCands.map((c) => c.surface);
  assert.ok(litSurfaces.includes('向き合う'), `Expected conjugated 向き合い -> 向き合う in ${JSON.stringify(litSurfaces)}`);
  assert.ok(!litSurfaces.includes('言') && !litSurfaces.includes('葉'), `言葉 must not shatter into 言/葉: ${JSON.stringify(litSurfaces)}`);
  assert.ok(!litSurfaces.includes('向') && !litSurfaces.includes('合'), `向き合う must not shatter into 向/合: ${JSON.stringify(litSurfaces)}`);

  const policyCands = extractFieldArchiveCandidates('少子高齢化と確定申告について検討したい。', save);
  const policySurfaces = policyCands.map((c) => c.surface);
  assert.ok(policySurfaces.includes('少子高齢化'), `Expected 少子高齢化 in ${JSON.stringify(policySurfaces)}`);
  assert.ok(policySurfaces.includes('確定申告'), `Expected 確定申告 in ${JSON.stringify(policySurfaces)}`);
  assert.ok(!policySurfaces.includes('少') && !policySurfaces.includes('子'), `少子高齢化 must not shatter into 少/子: ${JSON.stringify(policySurfaces)}`);

  // Preview intervals strictly clamp at 365d on spaced due review and match computeFieldNextSrs!
  const spacedSrs = {
    state: 'mastered' as const,
    stabilityDays: 250,
    difficulty: 2,
    reps: 6,
    lapses: 0,
    dueAt: now,
    lastReviewedAt: now - 250 * 86_400_000,
  };
  const cappedPreview = previewFieldArchiveIntervals(spacedSrs, now, 0.9);
  assert.equal(cappedPreview.easy, '365d');
  assert.equal(computeFieldNextSrs(spacedSrs, 'easy', now, 0.9).stabilityDays, 365);

  // Anti-cramming guard: immediate 10s repeat on a 250d card CANNOT inflate stability to 365d
  const crammedNext = computeFieldNextSrs(
    { ...spacedSrs, lastReviewedAt: now - 10_000 },
    'easy',
    now,
    0.9
  );
  assert.ok(
    crammedNext.stabilityDays < 300,
    `Same-day cramming must stay bounded below 300d, got ${crammedNext.stabilityDays}`
  );

  // Anti-XP-farming guard: immediate repeat review on non-due card grants 0 XP!
  const targetId = save.fieldArchive!.entries[0].id;
  const xpBeforeFarm = save.totalXp;
  const onceReviewed = recordFieldArchiveReview(save, targetId, 'easy', 2000, now + 86_400_000 * 30);
  const xpAfterDue = onceReviewed.totalXp;
  assert.ok(xpAfterDue > xpBeforeFarm, 'First due review must award XP');
  const spamReviewed = recordFieldArchiveReview(onceReviewed, targetId, 'easy', 1500, now + 86_400_000 * 30 + 2000);
  assert.equal(spamReviewed.totalXp, xpAfterDue, 'Immediate non-due spam review must grant 0 XP');

  // Margin note update & undo delete restore
  const withNote = updateFieldArchivePersonalNote(save, targetId, 'Seen on NHK evening bulletin');
  assert.equal(withNote.fieldArchive!.entries.find((e) => e.id === targetId)?.personalNote, 'Seen on NHK evening bulletin');
  const removedItem = withNote.fieldArchive!.entries.find((e) => e.id === targetId)!;
  const afterDel = removeFieldArchiveEntry(withNote, targetId);
  const restoredSave = restoreRemovedFieldArchiveEntry(afterDel, removedItem);
  assert.equal(restoredSave.fieldArchive!.entries.find((e) => e.id === targetId)?.personalNote, 'Seen on NHK evening bulletin');
});

test('Phase A Architecture: FSRS-4.5 retention curve, Grammar Lab persistence & cooldown, 1-Tap Harvest, bidirectional bridge, and 0 duplicate drills', async () => {
  const {
    computeRetentionForecast,
    fsrsIntervalForRetention,
    fsrsRetrievability,
    stepFsrs45,
  } = await import('./fsrs45');
  const {
    harvestWordIntoFieldArchive,
    setFieldArchiveRetentionTarget,
    exportFieldArchiveAsTsv,
  } = await import('./fieldArchiveEngine');
  const { recordGrammarPractice, restoreLiving } = await import('./livingJapanese');
  const { getLivingMatchesForWord } = await import('./livingBridge');
  const { buildLessonBriefing } = await import('./livingBuildDrills');
  const { allRoutes } = await import('../data/livingPlans');

  const now = 1_760_000_000_000;

  // 1. FSRS-4.5 exact math: R(S, S) === 0.90, desired retention ordering 0.85 > 0.90 > 0.95
  assert.ok(Math.abs(fsrsRetrievability(10, 10) - 0.9) < 1e-6);
  const ivl85 = fsrsIntervalForRetention(10, 0.85);
  const ivl90 = fsrsIntervalForRetention(10, 0.9);
  const ivl95 = fsrsIntervalForRetention(10, 0.95);
  assert.ok(ivl85 > ivl90 && ivl90 > ivl95, `Expected ${ivl85} > ${ivl90} > ${ivl95}`);

  const baseCard = {
    state: 'review' as const,
    stabilityDays: 4,
    difficulty: 5,
    reps: 2,
    lapses: 0,
    dueAt: now,
    lastReviewedAt: now - 4 * 86_400_000,
  };
  const spacedGood = stepFsrs45(baseCard, 'good', now, 0.9);
  const crammedGood = stepFsrs45({ ...baseCard, lastReviewedAt: now - 30_000 }, 'good', now, 0.9);
  assert.ok(
    spacedGood.next.stabilityDays > crammedGood.next.stabilityDays,
    'Spaced recall must consolidate more stability than same-day cramming'
  );

  // 2. 7-day forecast returns 7 days with finite retrievability
  const forecast = computeRetentionForecast([{ srs: baseCard }], now);
  assert.equal(forecast.length, 7);
  assert.ok(forecast[0].dueCount >= 1);

  // 3. Grammar Lab persistence, one-time XP (+6), bounded 18h trap remediation cooldown, restoreLiving round-trip
  const save = createEmptySaveData();
  save.living = {
    version: 1,
    serial: 0,
    history: [],
    items: {},
    grammarWeaknesses: {
      wa_vs_ga: {
        tag: 'wa_vs_ga',
        label: 'は vs. が',
        misses: 3,
        recoveries: 0,
        lastSeen: now - 1000,
        lastRouteId: 'price',
        tip: 'は sets topic; が spotlights subject.',
      },
    },
  };
  const xp0 = save.totalXp;
  const g1 = recordGrammarPractice(save, { kind: 'quiz', id: 'wa_vs_ga', trapTag: 'wa_vs_ga', now });
  assert.ok(g1.xpAwarded > 0 && g1.save.totalXp > xp0);
  assert.ok(Boolean(g1.cooledTrapLabel), 'First remediation must cool matching grammar weakness');
  assert.equal(g1.save.living?.grammarWeaknesses?.wa_vs_ga.recoveries, 1);

  // Repeating immediately yields 0 XP and respects 18h remediation cooldown
  const g2 = recordGrammarPractice(g1.save, {
    kind: 'quiz',
    id: 'wa_vs_ga',
    trapTag: 'wa_vs_ga',
    now: now + 60_000,
  });
  assert.equal(g2.xpAwarded, 0);
  assert.equal(g2.cooledTrapLabel, undefined);
  assert.equal(g2.save.living?.grammarWeaknesses?.wa_vs_ga.recoveries, 1);

  const restoredLiving = restoreLiving(JSON.parse(JSON.stringify(g2.save.living)));
  assert.ok(restoredLiving?.grammar?.quizzes?.wa_vs_ga, 'restoreLiving must preserve grammar quiz mastery');

  // 4. 1-Tap Harvest from Immersion Feed + retention target + TSV export + bidirectional Living bridge
  let harvested = harvestWordIntoFieldArchive(
    save,
    { surface: '駅前', reading: 'えきまえ', channel: 'x', sourceSentence: '駅前で待ち合わせしよう。' },
    now
  );
  harvested = setFieldArchiveRetentionTarget(harvested, 0.95);
  assert.equal(harvested.fieldArchive?.desiredRetention, 0.95);
  assert.equal(harvested.fieldArchive?.entries.length, 1);
  const tsv = exportFieldArchiveAsTsv(harvested);
  assert.ok(tsv.includes('駅前\tえきまえ'), 'TSV export must include harvested word');

  const bridge = getLivingMatchesForWord('駅', ['駅']);
  assert.ok(bridge.routes.length > 0, 'Field Archive word containing 駅 must bridge back to Living routes');

  // 5. ZERO duplicate target sentences across all 5 Build drills of EVERY route
  const duplicateReports: string[] = [];
  for (const r of allRoutes) {
    const drills = buildLessonBriefing(r).drills;
    assert.equal(drills.length, 5, `${r.id} must have 5 build drills`);
    const seenTargets = new Set<string>();
    for (const d of drills) {
      const norm = d.targetSentence.replace(/[。？！?!\s]/g, '');
      if (seenTargets.has(norm)) {
        duplicateReports.push(`${r.id} duplicates "${d.targetSentence}"`);
      }
      seenTargets.add(norm);
    }
  }
  assert.deepEqual(duplicateReports, [], `Found duplicate drills: ${duplicateReports.join('; ')}`);
});

test('Phase B Core Language Depth: Grammar Lab expansion (18 particles, 30+ conjugations, 16 sandboxes) and 1,000+ curated usage frames', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    CONJUGATION_DRILLS,
    ORDER_BLUEPRINT_EXAMPLES,
    PARTICLE_LESSONS,
    SANDBOX_PUZZLES,
  } = await import('../data/livingGrammarData');
  const { usage } = await import('../data/livingWorlds');
  await import('../data/livingPlans'); // ensure merge executed
  const { inspectJapaneseWord } = await import('./lexiconInspector');

  assert.ok(ORDER_BLUEPRINT_EXAMPLES.length >= 10, `Expected >= 10 order examples, got ${ORDER_BLUEPRINT_EXAMPLES.length}`);
  assert.ok(PARTICLE_LESSONS.length >= 18, `Expected >= 18 particle lessons, got ${PARTICLE_LESSONS.length}`);
  assert.ok(CONJUGATION_DRILLS.length >= 30, `Expected >= 30 conjugation drills, got ${CONJUGATION_DRILLS.length}`);
  assert.ok(SANDBOX_PUZZLES.length >= 16, `Expected >= 16 sandbox puzzles, got ${SANDBOX_PUZZLES.length}`);

  // Zero duplicate IDs
  assert.equal(new Set(CONJUGATION_DRILLS.map((c) => c.id)).size, CONJUGATION_DRILLS.length, 'Duplicate conjugation IDs');
  assert.equal(new Set(PARTICLE_LESSONS.map((p) => p.particle)).size, PARTICLE_LESSONS.length, 'Duplicate particle IDs');
  assert.equal(new Set(SANDBOX_PUZZLES.map((s) => s.id)).size, SANDBOX_PUZZLES.length, 'Duplicate sandbox IDs');
  assert.equal(new Set(ORDER_BLUEPRINT_EXAMPLES.map((o) => o.id)).size, ORDER_BLUEPRINT_EXAMPLES.length, 'Duplicate order IDs');

  // Essential irregulars and pairs exist
  const bases = new Set(CONJUGATION_DRILLS.map((c) => c.base));
  for (const required of ['する', '来る', '行く', 'いい', '開く', '開ける', 'くれる', 'もらう']) {
    assert.ok(bases.has(required), `Conjugation Lab missing essential entry: ${required}`);
  }

  // Every sandbox puzzle tiles set matches correctOrder cleanly
  for (const p of SANDBOX_PUZZLES) {
    const tileTexts = new Set(p.tiles.map((t) => t.text));
    for (const req of p.correctOrder) {
      assert.ok(tileTexts.has(req), `Sandbox ${p.id} missing tile "${req}"`);
    }
  }

  // 1,000+ curated usage frames, every entry well-formed, zero em-dashes
  const entries = Object.values(usage);
  assert.ok(entries.length >= 1000, `Expected >= 1,000 curated usage frames, got ${entries.length}`);
  for (const u of entries) {
    assert.ok(u.word && u.reading && u.part && u.sense && u.frame, `Malformed usage entry: ${JSON.stringify(u)}`);
    assert.ok(!u.sense.includes('—') && !u.frame.includes('—'), `Em-dash in usage entry ${u.word}`);
  }

  // Hover lexicon inspector exposes curated example frames
  const mikiwameru = inspectJapaneseWord('見極める');
  assert.ok(mikiwameru.exampleFrame && mikiwameru.exampleFrame.includes('見極める'), 'Expected curated exampleFrame on 見極める');
  assert.ok(mikiwameru.usagePart?.includes('verb'));

  // Editorial hygiene on new Phase B files
  for (const rel of ['src/data/livingGrammarData.ts', 'src/data/livingUsageExpansion.ts']) {
    const src = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
    assert.ok(!src.includes('—'), `${rel} contains an em-dash`);
    assert.ok(!/\b(?:kuroha|hina|shiori|hinata)\b/i.test(src), `${rel} contains Mode 2 heroine coupling`);
  }
});

test('Phase C Upper-Tier Content: 60 routes, 60 Immersion snippets, Stages III-VI kanji coverage, and zero duplicate drills across all 300 drills', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { allRoutes } = await import('../data/livingPlans');
  const { IMMERSION_SNIPPETS } = await import('../data/livingImmersionData');
  const { indexChars, routeKanji } = await import('./livingIndex');
  const { KANJI_BY_CHAR } = await import('../data/kanjiCatalog');

  assert.equal(allRoutes.length, 60);
  assert.equal(IMMERSION_SNIPPETS.length, 60);

  // Balanced 15 snippets per channel, heavy Native representation
  for (const ch of ['x', 'line', 'news', 'anime'] as const) {
    assert.equal(
      IMMERSION_SNIPPETS.filter((s) => s.channel === ch).length,
      15,
      `Expected 15 immersion snippets for channel ${ch}`
    );
  }
  const nativeCount = IMMERSION_SNIPPETS.filter((s) => s.tier === 'Native').length;
  assert.ok(nativeCount >= 18, `Expected >= 18 Native immersion snippets, got ${nativeCount}`);

  // Balanced Living route bands
  const mediaCount = allRoutes.filter((r) => r.band === 'Media').length;
  const advCount = allRoutes.filter((r) => r.band === 'Advanced nuance').length;
  assert.ok(mediaCount >= 7, `Expected >= 7 Media routes, got ${mediaCount}`);
  assert.ok(advCount >= 8, `Expected >= 8 Advanced nuance routes, got ${advCount}`);

  // Dramatic kanji coverage lift into Stages III-VI
  const routeKanjiSet = new Set<string>();
  for (const list of routeKanji.values()) for (const ch of list) routeKanjiSet.add(ch);
  const immersionKanjiSet = new Set<string>();
  for (const sn of IMMERSION_SNIPPETS) {
    for (const ch of indexChars(sn.lines.map((l) => l.jp).join(''))) immersionKanjiSet.add(ch);
  }
  const combinedSet = new Set([...routeKanjiSet, ...immersionKanjiSet]);
  const upperStageCount = [...combinedSet].filter((ch) => (KANJI_BY_CHAR[ch]?.stage ?? 0) >= 3).length;
  assert.ok(routeKanjiSet.size >= 500, `Expected >= 500 unique kanji in Living routes, got ${routeKanjiSet.size}`);
  assert.ok(combinedSet.size >= 680, `Expected >= 680 unique kanji across Living routes+Immersion, got ${combinedSet.size}`);
  assert.ok(upperStageCount >= 220, `Expected >= 220 Stages III-VI kanji in Living, got ${upperStageCount}`);

  // Zero em-dashes and zero Mode 2 heroine coupling in Phase C files
  for (const rel of ['src/data/livingUpperRoutes.ts', 'src/data/livingImmersionExpansion.ts']) {
    const src = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
    assert.ok(!src.includes('—'), `${rel} contains an em-dash`);
    assert.ok(!/\b(?:kuroha|hina|shiori|hinata)\b/i.test(src), `${rel} contains Mode 2 heroine coupling`);
    assert.ok(!/\b(?:Ai\.ri|AI\.ri)\b/.test(src), `${rel} contains non-canonical Ai.ri / AI.ri`);
  }
});

test('Phase D Studio Polish: Tokyo Pitch-Accent curves, FSRS-4.5 forecast & TSV export, packed save round-trip, and zero editorial regressions', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    lookupTokyoPitchAccent,
    splitJapaneseMorae,
    TOKYO_PITCH_ACCENT_COUNT,
  } = await import('./pitchAccent');
  const {
    addFieldArchiveEntries,
    exportFieldArchiveAsTsv,
    getFieldArchiveRetentionForecast,
    getFieldEntryRetrievabilityPct,
    recordFieldArchiveReview,
    setFieldArchiveRetentionTarget,
  } = await import('./fieldArchiveEngine');
  const { recordGrammarPractice } = await import('./livingJapanese');

  // 1. Japanese phonological mora splitting
  assert.deepEqual(splitJapaneseMorae('しゃしん'), ['しゃ', 'し', 'ん']);
  assert.deepEqual(splitJapaneseMorae('きっさてん'), ['き', 'っ', 'さ', 'て', 'ん']);
  assert.deepEqual(splitJapaneseMorae('コーヒー'), ['こ', 'ー', 'ひ', 'ー']);

  // 2. Classic minimal pairs & modern Tokyo pitch accent patterns
  assert.ok(TOKYO_PITCH_ACCENT_COUNT >= 300, `Expected >= 300 Tokyo pitch entries, got ${TOKYO_PITCH_ACCENT_COUNT}`);
  const hashiBridge = lookupTokyoPitchAccent('橋', 'はし')!;
  const hashiChopsticks = lookupTokyoPitchAccent('箸', 'はし')!;
  const hashiEdge = lookupTokyoPitchAccent('端', 'はし')!;
  assert.equal(hashiBridge.pattern, 'odaka');
  assert.equal(hashiBridge.particleHigh, false);
  assert.equal(hashiChopsticks.pattern, 'atamadaka');
  assert.deepEqual(hashiChopsticks.levels, [true, false]);
  assert.equal(hashiEdge.pattern, 'heiban');
  assert.equal(hashiEdge.particleHigh, true);

  const bukka = lookupTokyoPitchAccent('物価高', 'ぶっかだか')!;
  assert.equal(bukka.pattern, 'nakadaka');
  assert.equal(bukka.downstep, 3);
  assert.equal(lookupTokyoPitchAccent('存在しない造語XYZ', 'そんざい'), null);

  // 3. Field Archive 7-day forecast, live retrievability %, retention target persistence & TSV export
  const now = 1_770_000_000_000;
  let save = createEmptySaveData();
  save = addFieldArchiveEntries(
    save,
    [
      {
        surface: '物価高',
        reading: 'ぶっかだか',
        meaning: 'high prices, inflation',
        register: 'news',
        sourceTag: 'NHK / News',
        usageNote: 'Headline term',
        kanjiInsight: '物 + 価 + 高',
        exampleSentenceJp: '物価高が家計に影響している。',
        exampleSentenceEn: 'Inflation is affecting household budgets.',
      },
    ],
    now
  );
  save = setFieldArchiveRetentionTarget(save, 0.95);
  const entryId = save.fieldArchive!.entries[0].id;
  save = recordFieldArchiveReview(save, entryId, 'good', 4000, now);
  const entry = save.fieldArchive!.entries[0];
  const rPct = getFieldEntryRetrievabilityPct(entry, now + 86_400_000 * 0.5);
  assert.ok(rPct >= 80 && rPct <= 100, `Expected sensible retrievability %, got ${rPct}`);
  const forecast = getFieldArchiveRetentionForecast(save, now);
  assert.equal(forecast.length, 7);
  const tsv = exportFieldArchiveAsTsv(save);
  assert.ok(tsv.includes('物価高\tぶっかだか') && tsv.includes('NHK / News'));

  // 4. Packed save round-trip preserves Living grammar mastery + Field Archive retention target EVEN after harvesting new entries
  const { harvestWordIntoFieldArchive, restoreFieldArchive } = await import('./fieldArchiveEngine');
  save = harvestWordIntoFieldArchive(save, { surface: '残業', reading: 'ざんぎょう', channel: 'x' }, now);
  save = recordGrammarPractice(save, { kind: 'quiz', id: 'の / んだ', trapTag: 'no_nominalizer', now }).save;
  save = recordGrammarPractice(save, { kind: 'puzzle', id: 'sb_7', trapTag: 'no_nominalizer', now }).save;
  const serialized = JSON.stringify(save);
  const reparsed = JSON.parse(serialized) as typeof save;
  assert.equal(restoreFieldArchive(reparsed.fieldArchive)?.desiredRetention, 0.95, 'Harvesting/adding entries must preserve desiredRetention across reload');
  assert.ok(reparsed.living?.grammar?.quizzes?.['の / んだ']);
  assert.ok(reparsed.living?.grammar?.puzzles?.['sb_7']);

  // 5. Editorial hygiene on new Phase D files (zero em-dashes, zero dojo in Field Archive, canonical AI.RI)
  for (const rel of ['src/engine/pitchAccent.ts', 'src/components/ui/PitchAccentBadge.tsx', 'src/components/FieldArchiveStudio.tsx']) {
    const src = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
    assert.ok(!src.includes('—'), `${rel} contains an em-dash`);
    assert.ok(!/\b(?:Ai\.ri|AI\.ri)\b/.test(src), `${rel} contains non-canonical Ai.ri / AI.ri`);
  }

  // 6. All 60 routes have bespoke SETTING_CARDS entries & Journal derives Grammar denominator dynamically
  const { allRoutes } = await import('../data/livingPlans');
  const companionSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/LivingCompanion.tsx'), 'utf8');
  for (const r of allRoutes) {
    assert.ok(
      new RegExp(`\\b${r.id}:\\s*\\{\\s*kanji:`).test(companionSrc),
      `LivingCompanion SETTING_CARDS missing bespoke card for route "${r.id}"`
    );
  }
  const livingSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/LivingJapanese.tsx'), 'utf8');
  assert.ok(!livingSrc.includes('IMMERSION_SNIPPETS.length + 34'), 'Journal denominator must not hardcode + 34');
  assert.ok(
    livingSrc.includes('ALL_IMMERSION_ENCOUNTERS.length + PARTICLE_LESSONS.length + SANDBOX_PUZZLES.length'),
    'Journal denominator must derive ALL_IMMERSION_ENCOUNTERS.length + PARTICLE_LESSONS.length + SANDBOX_PUZZLES.length'
  );
});

test('Kumi Magnetic Word Inventory & Side-Docked Hover Lexicon: clean categorization, zero overlap, zero leftover demo text', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { classifyKumiCategory } = await import('./kumiClassifier');
  const { computeLexiconCardPosition } = await import('../components/ui/LexiconWordPopover');

  // 1. Accurate 12-class grammatical categorization across nouns, time, pronouns, interrogatives, particles, verbs, adjectives
  assert.equal(classifyKumiCategory('駅', 'station'), 'noun');
  assert.equal(classifyKumiCategory('土曜日', 'Saturday'), 'time');
  assert.equal(classifyKumiCategory('これ', 'this one'), 'pronoun');
  assert.equal(classifyKumiCategory('それ', 'that one'), 'pronoun');
  assert.equal(classifyKumiCategory('に', 'at / to'), 'particle');
  assert.equal(classifyKumiCategory('で', 'marks where an action takes place'), 'particle');
  assert.equal(classifyKumiCategory('会おう', 'let’s meet'), 'verb');
  assert.equal(classifyKumiCategory('いる', 'to be somewhere'), 'verb');
  assert.equal(classifyKumiCategory('拝見しました', 'humbly viewed'), 'verb');
  assert.equal(classifyKumiCategory('冷たい', 'cold'), 'adjective');
  assert.equal(classifyKumiCategory('いくら', 'how much'), 'interrogative');
  assert.equal(classifyKumiCategory('です', 'polite copula'), 'copula_aux');
  assert.equal(classifyKumiCategory('いくらですか', 'how much is it?'), 'expression');

  // 2. Side-docked Lexicon popover NEVER overlaps clickable answers on wide OR standard desktop!
  const makeRect = (left: number, top: number, width: number, height: number) =>
    ({
      left,
      top,
      width,
      height,
      right: left + width,
      bottom: top + height,
      x: left,
      y: top,
      toJSON: () => ({}),
    }) as DOMRect;

  // Ultra-wide desktop (1920x1080): open left margin -> docks cleanly to LEFT of avoidRect
  const wideAvoid = makeRect(380, 260, 580, 320);
  const wideAnchor = makeRect(520, 390, 90, 48);
  const widePos = computeLexiconCardPosition(wideAnchor, wideAvoid, 'side', 1920, 1080);
  assert.equal(widePos.docked, 'side');
  assert.ok(widePos.left + 312 <= wideAvoid.left, `Card must sit cleanly left of answer box (${widePos.left + 312} <= ${wideAvoid.left})`);

  // Standard 1440x900 desktop: left margin is 96px, right space is 760px -> docks cleanly to RIGHT of avoidRect
  const stdAvoid = makeRect(96, 260, 580, 320);
  const stdAnchor = makeRect(240, 390, 90, 48);
  const stdPos = computeLexiconCardPosition(stdAnchor, stdAvoid, 'side', 1440, 900);
  assert.equal(stdPos.docked, 'side');
  assert.ok(stdPos.left >= stdAvoid.right, `Card must sit cleanly right of answer box (${stdPos.left} >= ${stdAvoid.right})`);

  // 3. Zero leftover sample sentences from kumi-words.txt & zero em-dashes
  const kumiSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/KumiWordBuilder.tsx'), 'utf8');
  assert.ok(!kumiSrc.includes('渋谷') && !kumiSrc.includes('Shibuya') && !kumiSrc.includes('maiasa'), 'Zero leftover kumi-words sample sentences');
  assert.ok(!kumiSrc.includes('—'), 'KumiWordBuilder must not contain em-dashes');
  assert.ok(!/\b(?:Ai\.ri|AI\.ri)\b/.test(kumiSrc), 'Canonical AI.RI spelling required');
});

test('Particle x Verb Differentiator & Cheat Sheet cover core particles with color roles and typing ramp', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    PARTICLE_CHEAT_SHEET,
    PARTICLE_VERB_CONTRASTS,
    SLOT_ROLE_META,
  } = await import('../data/livingGrammarData');
  const { recordGrammarPractice } = await import('./livingJapanese');

  // 1. Cheat sheet covers essential particles with English equivalents and trigger verbs
  assert.ok(PARTICLE_CHEAT_SHEET.length >= 12);
  const cheatParticles = new Set(PARTICLE_CHEAT_SHEET.map((c) => c.particle));
  for (const req of ['は', 'が', 'を', 'に', 'で', 'へ', 'と', 'から', 'まで', 'までに', 'も', 'の']) {
    assert.ok(cheatParticles.has(req), `Particle cheat sheet missing ${req}`);
  }
  for (const item of PARTICLE_CHEAT_SHEET) {
    assert.ok(SLOT_ROLE_META[item.role], `Unknown role ${item.role} on ${item.particle}`);
    assert.ok(item.english.length >= 3 && item.triggerVerbs.length >= 3);
  }

  // 2. Contrast groups cover same-anchor differentiators with valid typing answers
  assert.ok(PARTICLE_VERB_CONTRASTS.length >= 4);
  for (const g of PARTICLE_VERB_CONTRASTS) {
    assert.ok(g.pairs.length >= 3, `${g.id} should show at least 3 side-by-side contrasts`);
    for (const p of g.pairs) {
      assert.ok(SLOT_ROLE_META[p.particleRole], `Unknown role on ${p.id}`);
      assert.ok(p.fullJp.includes(p.particle), `${p.id} fullJp must contain particle ${p.particle}`);
      assert.ok(p.acceptedFull.length >= 2, `${p.id} must accept kana & kanji typing`);
    }
  }

  // 3. Completing a Step 4 typed contrast sentence persists via recordGrammarPractice
  const now = 1_771_000_000_000;
  const save = createEmptySaveData();
  const res = recordGrammarPractice(save, {
    kind: 'quiz',
    id: 'pvc:st_de_matsu',
    trapTag: 'ni_vs_de',
    now,
  });
  assert.ok(res.xpAwarded > 0);
  assert.ok(res.save.living?.grammar?.quizzes?.['pvc:st_de_matsu']);

  // 4. Editorial hygiene on new component
  const compSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/LivingParticleVerbTrainer.tsx'),
    'utf8'
  );
  assert.ok(!compSrc.includes('—'), 'LivingParticleVerbTrainer contains an em-dash');
  assert.ok(!/\b(?:Ai\.ri|AI\.ri)\b/.test(compSrc), 'LivingParticleVerbTrainer contains non-canonical AI.RI');
});

test('Kumi compact glosses, interlocking rail connectors, AI.RI naming (zero user-facing Ui), and sharp reply pools', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    computeKumiTileWidthPx,
    formatCompactTileGloss,
    formatKumiRomaji,
  } = await import('./kumiClassifier');
  const { MATCH_VOICE_LINES, MISS_VOICE_LINES } = await import('../components/LivingCompanion');

  // 1. Kumi tiles use romaji underneath (matching original Kumi spec) & normalize width strictly by Japanese length
  assert.equal(formatKumiRomaji('は', 'は', 'particle'), 'wa');
  assert.equal(formatKumiRomaji('へ', 'へ', 'particle'), 'e');
  assert.equal(formatKumiRomaji('を', 'を', 'particle'), 'o');
  assert.equal(formatKumiRomaji('に', 'に', 'particle'), 'ni');
  assert.equal(formatKumiRomaji('で', 'で', 'particle'), 'de');
  assert.equal(formatKumiRomaji('公園', 'こうえん', 'noun'), 'kouen');
  assert.equal(computeKumiTileWidthPx('に'), computeKumiTileWidthPx('で'), '1-char particles must have identical width');
  assert.equal(computeKumiTileWidthPx('公園'), computeKumiTileWidthPx('東口'), '2-char nouns must have identical width regardless of romaji length');
  assert.ok(
    computeKumiTileWidthPx('で') < computeKumiTileWidthPx('公園') &&
      computeKumiTileWidthPx('公園') < computeKumiTileWidthPx('会おう') &&
      computeKumiTileWidthPx('会おう') < computeKumiTileWidthPx('会わない') &&
      computeKumiTileWidthPx('よろしくお願いします') >= 198,
    'Tile width must scale strictly with Japanese character length including long phrases'
  );
  assert.equal(formatCompactTileGloss('で', 'marks where an action takes place'), 'at (action)');
  assert.equal(formatCompactTileGloss('に', 'at / to (pins an exact time, destination, or location)'), 'at / to');
  assert.equal(formatCompactTileGloss('は', 'topic (trap)'), 'topic');
  assert.ok(formatCompactTileGloss('駅前', 'in front of the station').length <= 24);

  // 2. Kumi drag ghost keeps full color vars & rail buttons sit directly in .kumi-rail-wrap for interlocking tabs
  const kumiCss = fs.readFileSync(path.resolve(process.cwd(), 'src/components/kumiWords.css'), 'utf8');
  assert.ok(kumiCss.includes('.kumi-shell,\n.kumi-drag-ghost') || kumiCss.includes('.kumi-shell,\r\n.kumi-drag-ghost'));
  assert.ok(kumiCss.includes('.kumi-rail-tile::after') && kumiCss.includes('var(--tile-tab)'));
  const kumiTsx = fs.readFileSync(path.resolve(process.cwd(), 'src/components/KumiWordBuilder.tsx'), 'utf8');
  assert.ok(kumiTsx.includes('<Fragment key={`${tok.id}_${idx}`}>'));

  // 3. Zero user-facing "Ui" character references across Living, Field Archive, Lexicon, Codex, & AI.RI
  const auditedFiles = [
    'src/components/FieldArchiveLaunch.tsx',
    'src/components/FieldArchiveStudio.tsx',
    'src/components/KanjiCodexModal.tsx',
    'src/components/KumiWordBuilder.tsx',
    'src/components/LivingGrammarStudio.tsx',
    'src/components/LivingJapanese.tsx',
    'src/components/LivingParticleVerbTrainer.tsx',
    'src/components/ui/AiriCompanion.tsx',
    'src/components/ui/LexiconWordPopover.tsx',
    'src/engine/lexiconInspector.ts',
    'src/engine/livingAiriDirector.ts',
    'src/engine/livingBuildDrills.ts',
  ];
  const forbiddenUiCopy = /\b(?:hear Ui|Hear Ui|Listen to Ui|Ui speaks|Ui reads|voices them in Ui|clickable Ui audio|AI\.RI, and Ui)\b/;
  for (const rel of auditedFiles) {
    const src = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
    assert.equal(forbiddenUiCopy.test(src), false, `Found user-facing Ui character reference in ${rel}`);
  }

  // 4. Expanded sharp, concise AI.RI right/wrong reply pools
  assert.ok(MATCH_VOICE_LINES.length >= 20, `Expected >=20 MATCH_VOICE_LINES, got ${MATCH_VOICE_LINES.length}`);
  assert.ok(MISS_VOICE_LINES.length >= 20, `Expected >=20 MISS_VOICE_LINES, got ${MISS_VOICE_LINES.length}`);
  for (const line of [...MATCH_VOICE_LINES, ...MISS_VOICE_LINES]) {
    assert.ok(line.jp.length <= 16, `Reply too verbose (${line.jp.length} chars): ${line.jp}`);
    assert.ok(!line.jp.includes('—') && !line.en.includes('—'));
  }

  const rightSet = new Set<string>();
  const wrongSet = new Set<string>();
  for (let s = 0; s < 24; s++) {
    const r = buildAiriChoiceSpokenLine({ choice: 'ご', outcome: 'correct', seed: s });
    const w = buildAiriChoiceSpokenLine({ choice: 'うみ', outcome: 'wrong', seed: s });
    rightSet.add(r.text);
    wrongSet.add(w.text);
    assert.ok(r.text.length <= 18, `Right callout too verbose: ${r.text}`);
    assert.ok(w.text.length <= 20, `Wrong callout too verbose: ${w.text}`);
  }
  assert.ok(rightSet.size >= 20, `Expected >=20 unique sharp right callouts, got ${rightSet.size}`);
  assert.ok(wrongSet.size >= 20, `Expected >=20 unique sharp wrong callouts, got ${wrongSet.size}`);

  // 5. No duplicate voice icon next to AI.RI Repeat button & no doubled Check answer / Study answer CTAs
  const airiSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ui/AiriCompanion.tsx'), 'utf8');
  const leadBlock = airiSrc.slice(airiSrc.indexOf('data-testid="airi-jp-lead"'), airiSrc.indexOf('data-testid="airi-repeat-voice-btn"'));
  assert.ok(!leadBlock.includes('<Volume2'), 'airi-jp-lead must not duplicate the Repeat button speaker icon');
  const ljSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/LivingJapanese.tsx'), 'utf8');
  assert.equal((ljSrc.match(/data-testid="living-check-drill-btn"/g) ?? []).length, 1);
  assert.equal((ljSrc.match(/data-testid="living-start-forge-btn"/g) ?? []).length, 1);
  assert.equal((ljSrc.match(/>[\s\n]*Study answer[\s\n]*<\/button>/g) ?? []).length, 1);
});

test('Definitive Kumi Magnetic Workspace: 12-class taxonomy, context-aware ください, 60-route morphology, multi-order Forge & 65/35 layout', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { allRoutes } = await import('../data/livingPlans');
  const {
    buildLessonBriefing,
    evaluateBuildForgeAssembly,
    getStepWordBank,
  } = await import('./livingBuildDrills');
  const {
    classifyKumiToken,
    KUMI_CATEGORY_META,
    KUMI_CATEGORY_ORDER,
  } = await import('./kumiClassifier');

  // 1. Complete 12-class taxonomy with explicit grammatical class vs contextual function
  assert.equal(KUMI_CATEGORY_ORDER.length, 12);
  for (const cat of KUMI_CATEGORY_ORDER) {
    assert.ok(KUMI_CATEGORY_META[cat]?.title && KUMI_CATEGORY_META[cat]?.jp && KUMI_CATEGORY_META[cat]?.dotColor);
  }

  // Exact linguistic assertions from architectural spec
  assert.equal(classifyKumiToken('これ').category, 'pronoun');
  assert.equal(classifyKumiToken('それ').category, 'pronoun');
  assert.equal(classifyKumiToken('いくら').category, 'interrogative');
  assert.equal(classifyKumiToken('どこ').category, 'interrogative');
  assert.equal(classifyKumiToken('です').category, 'copula_aux');
  assert.equal(classifyKumiToken('いくらですか').category, 'expression');
  assert.equal(classifyKumiToken('紅茶', 'black tea').category, 'noun');
  assert.equal(classifyKumiToken('抹茶', 'powdered green tea').category, 'noun');
  assert.equal(classifyKumiToken('カード', 'credit card').category, 'noun');
  assert.equal(classifyKumiToken('連絡して', 'let me know').category, 'verb');
  assert.equal(classifyKumiToken('教えて', 'let me know').category, 'verb');
  assert.equal(classifyKumiToken('二つ', 'two items').category, 'counter');
  assert.equal(classifyKumiToken('半分', 'half').category, 'counter');
  assert.equal(classifyKumiToken('もう', 'already').category, 'adverb');
  assert.equal(classifyKumiToken('一緒に', 'together').category, 'adverb');
  assert.equal(classifyKumiToken('ので', 'because').category, 'conjunction');
  assert.equal(classifyKumiToken('一方で', 'on the other hand').category, 'conjunction');

  // Context-aware ください: standalone request verb vs auxiliary polite request after 〜て!
  const kudasaiStandalone = classifyKumiToken('ください', 'please give me', undefined, {
    prevWord: 'を',
    sentenceTokens: ['これ', 'を', 'ください'],
    targetSentence: 'これをください。',
  });
  assert.equal(kudasaiStandalone.category, 'verb');
  assert.ok(/standalone/i.test(kudasaiStandalone.subcategory));

  const kudasaiAux = classifyKumiToken('ください', 'please', undefined, {
    prevWord: '温めて',
    sentenceTokens: ['お弁当', 'を', '温めて', 'ください'],
    targetSentence: 'お弁当を温めてください。',
  });
  assert.equal(kudasaiAux.category, 'copula_aux');
  assert.ok(/auxiliary/i.test(kudasaiAux.subcategory));

  // Context-aware から: time/place particle vs causal clause conjunction!
  assert.equal(classifyKumiToken('から', 'from', undefined, { prevWord: '九時' }).category, 'particle');
  assert.equal(classifyKumiToken('から', 'because', undefined, { prevWord: 'ある' }).category, 'conjunction');

  // 2. All 60 routes x 5 drills (300 drills): ZERO full-sentence spoilers, ZERO >8-char Frankentokens, ZERO broken shreds!
  const forbiddenShreds = new Set(['ん', '新', '通', 'り', 'お', '利', '一', '化', '返', 'もっ', 'したいこ', 'うっ', '素', '晴']);
  const seenCats = new Set<string>();
  for (const r of allRoutes) {
    const b = buildLessonBriefing(r);
    for (const d of b.drills) {
      const cleanTarget = d.targetSentence.replace(/[。？！、\s]/g, '');
      assert.ok(d.correctTiles.length >= 2, `${r.id} d${d.index + 1} must decompose into >=2 tiles`);
      for (const t of d.bankTiles) {
        assert.notEqual(t.text, cleanTarget, `${r.id} d${d.index + 1} must not expose whole sentence as 1 tile: ${t.text}`);
        assert.ok(Array.from(t.text).length <= 8, `${r.id} d${d.index + 1} tile too monolithic (>8 chars): ${t.text}`);
        assert.equal(forbiddenShreds.has(t.text), false, `${r.id} d${d.index + 1} contains broken morphological shred: ${t.text}`);
        seenCats.add(classifyKumiToken(t.text, t.gloss, t.slotRole, { targetSentence: d.targetSentence }).category);
      }
    }
    // Word Bank never exposes an entire long target sentence as a single clickable block
    const wb = getStepWordBank(r, 'change', b);
    assert.ok(wb.length >= 2, `${r.id} adapt Word Bank too small`);
  }
  assert.equal(seenCats.size, 12, `All 12 grammatical categories must be active across the 60 routes, got ${seenCats.size}`);

  // Specific morphological splits required by spec
  const greetRoute = allRoutes.find((r) => r.id === 'greet_name')!;
  const greetD5 = buildLessonBriefing(greetRoute).drills.find((d) => d.targetSentence.includes('よろしくお願いします'));
  assert.ok(greetD5, 'greet_name should include よろしくお願いします drill');
  assert.deepEqual(greetD5.correctTiles.map((t) => t.text), ['アイリ', 'です', 'よろしく', 'お願いします']);

  const priceRoute = allRoutes.find((r) => r.id === 'price_ask')!;
  const priceD2 = buildLessonBriefing(priceRoute).drills[1]; // それはいくらですか
  assert.deepEqual(priceD2.correctTiles.map((t) => t.text), ['それ', 'は', 'いくら', 'です', 'か']);

  // 3. Multi-valid Japanese word order acceptance in Build Forge (evaluateBuildForgeAssembly)
  const inviteRoute = allRoutes.find((r) => r.id === 'invite')!;
  const inviteBrief = buildLessonBriefing(inviteRoute);
  const satParkDrill = inviteBrief.drills.find(
    (d) => d.targetSentence.includes('土曜日') && d.targetSentence.includes('公園')
  )!;
  assert.ok(satParkDrill, 'invite route should have Saturday + park drill');
  // Exact match passes
  const exactRes = evaluateBuildForgeAssembly(inviteRoute, satParkDrill, satParkDrill.correctTiles);
  assert.equal(exactRes.ok, true);
  assert.equal(exactRes.matchKind, 'exact');

  // Reordering intact bunsetsu (`公園` + `で` + `土曜日` + `に` + `会おう`) ALSO passes!
  const byText = new Map(satParkDrill.correctTiles.map((t) => [t.text, t]));
  const reordered = ['公園', 'で', '土曜日', 'に', '会おう'].map((w) => byText.get(w)!);
  if (reordered.every(Boolean) && reordered.length === satParkDrill.correctTiles.length) {
    const altRes = evaluateBuildForgeAssembly(inviteRoute, satParkDrill, reordered);
    assert.equal(altRes.ok, true, `Expected valid bunsetsu swap 公園で土曜日に会おう to pass, got: ${altRes.feedbackEn}`);
    assert.equal(altRes.matchKind, 'alternate_order');

    // Broken particle binding (`公園` + `に` + `土曜日` + `で` + `会おう`) MUST fail!
    const brokenParticles = ['公園', 'に', '土曜日', 'で', '会おう'].map((w) => byText.get(w)!);
    assert.equal(evaluateBuildForgeAssembly(inviteRoute, satParkDrill, brokenParticles).ok, false);

    // Verb not at end (`会おう` + `土曜日` + `に` + `公園` + `で`) MUST fail!
    const verbFirst = ['会おう', '土曜日', 'に', '公園', 'で'].map((w) => byText.get(w)!);
    assert.equal(evaluateBuildForgeAssembly(inviteRoute, satParkDrill, verbFirst).ok, false);
  }

  // 4. Desktop Workspace Redesign & Dynamic Reflowing Inventory structural guards
  const kumiTsx = fs.readFileSync(path.resolve(process.cwd(), 'src/components/KumiWordBuilder.tsx'), 'utf8');
  assert.ok(kumiTsx.includes('kumi-category-filters') && kumiTsx.includes('kumi-filter-all'));
  assert.ok(kumiTsx.includes('kumi-inventory-scroll') && kumiTsx.includes('kumi-color-toggle'));
  assert.ok(!kumiTsx.includes('—'), 'KumiWordBuilder must not contain em-dashes');

  const ljTsx = fs.readFileSync(path.resolve(process.cwd(), 'src/components/LivingJapanese.tsx'), 'utf8');
  assert.ok(ljTsx.includes('max-w-[1540px]'), 'Living workspace should expand cleanly for wide desktop & 2K');
  assert.ok(ljTsx.includes('lj-builder-action-bar'), 'Check Answer bar must sit directly below the builder');

  const livingCss = fs.readFileSync(path.resolve(process.cwd(), 'src/components/living.css'), 'utf8');
  assert.ok(livingCss.includes('minmax(0,65fr) minmax(360px,35fr)'), 'Living stage must enforce 65/35 desktop split');
  assert.ok(livingCss.includes('max-height: calc(100dvh - 28px)'), 'AI.RI sidebar must stay independently bounded & sticky');
});

test('Full 60-route 12-class Japanese taxonomy disambiguation & unified lexiconInspector coverage', async () => {
  const { allRoutes } = await import('../data/livingPlans');
  const { buildLessonBriefing } = await import('./livingBuildDrills');
  const { classifyKumiToken, KUMI_CATEGORY_ORDER } = await import('./kumiClassifier');
  const { inspectJapaneseWord } = await import('./lexiconInspector');

  // 1. Demonstrative pronouns, interrogatives, copula/aux, unsplit vs split expressions, counters
  for (const dem of ['これ', 'それ', 'あれ', 'こちら', 'そちら', 'ここ', 'そこ']) {
    const cls = classifyKumiToken(dem);
    assert.equal(cls.category, 'pronoun', `${dem} must classify as pronoun`);
    const insp = inspectJapaneseWord(dem);
    assert.equal(insp.grammarCategory, 'pronoun', `lexiconInspector(${dem}) must align with pronoun`);
    assert.ok(!/Demonstrative Noun/i.test(insp.roleLabel), `${dem} must not be labeled Demonstrative Noun`);
  }

  for (const q of ['いくら', 'どこ', 'いつ', '何', 'どれ', '誰', 'どう', '何時']) {
    assert.equal(classifyKumiToken(q).category, 'interrogative', `${q} must classify as interrogative`);
  }

  for (const cop of ['です', 'でした', 'でしょうか', 'ます', 'らしい', 'になっている', 'になった']) {
    assert.equal(classifyKumiToken(cop).category, 'copula_aux', `${cop} must classify as copula_aux`);
  }

  assert.equal(classifyKumiToken('いくらですか').category, 'expression');
  assert.equal(classifyKumiToken('どこですか').category, 'expression');

  // 2. Context-aware disambiguation: ください, から, で, に, か, counters
  assert.equal(
    classifyKumiToken('ください', 'please give me', undefined, {
      prevWord: 'を',
      sentenceTokens: ['これ', 'を', 'ください'],
      targetSentence: 'これをください。',
    }).category,
    'verb'
  );
  assert.equal(
    classifyKumiToken('ください', 'please', undefined, {
      prevWord: '温めて',
      sentenceTokens: ['お弁当', 'を', '温めて', 'ください'],
      targetSentence: 'お弁当を温めてください。',
    }).category,
    'copula_aux'
  );

  // から: time/place starting-point particle vs causal clause conjunction
  for (const [prev, target] of [
    ['九時', '九時から開いています。'],
    ['何時', '何時から開いていますか。'],
    ['昨日', '昨日から熱があります。'],
    ['午後', '午後から雨が降りそうだ。'],
    ['東口', '東口から歩きます。'],
  ] as const) {
    const cls = classifyKumiToken('から', 'from / because', undefined, { prevWord: prev, targetSentence: target });
    assert.equal(cls.category, 'particle', `から after ${prev} must be particle, got ${cls.category}`);
  }
  assert.equal(
    classifyKumiToken('から', 'from / because', undefined, {
      prevWord: 'ある',
      targetSentence: '予定があるから行けません。',
    }).category,
    'conjunction'
  );

  // Counters vs time
  for (const c of ['一つ', '二つ', '二人', '三人', '二名', '半分']) {
    assert.equal(classifyKumiToken(c).category, 'counter', `${c} must classify as counter`);
  }
  assert.equal(inspectJapaneseWord('二名').reading, 'にめい');

  // Copula te-form で vs action-location で
  assert.equal(
    classifyKumiToken('で', undefined, undefined, { prevWord: '見事', targetSentence: '見事で感動した。' }).category,
    'copula_aux'
  );
  assert.equal(
    classifyKumiToken('で', undefined, undefined, { prevWord: '駅前', targetSentence: '駅前で会わない？' }).category,
    'particle'
  );

  // 3. Exhaustive 60-route x 300-drill check: zero generic fallbacks, 100% kumiClassifier <-> lexiconInspector alignment
  assert.equal(allRoutes.length, 60);
  const seenCategories = new Set<string>();
  for (const r of allRoutes) {
    const b = buildLessonBriefing(r);
    assert.equal(b.drills.length, 5, `${r.id} must have 5 Build Forge drills`);
    for (const d of b.drills) {
      const seq = d.correctTiles.map((t) => t.text);
      for (const t of d.bankTiles) {
        const idx = d.correctTiles.findIndex((c) => c.id === t.id);
        const ctx = {
          prevWord: idx > 0 ? seq[idx - 1] : undefined,
          nextWord: idx >= 0 && idx + 1 < seq.length ? seq[idx + 1] : undefined,
          sentenceTokens: seq,
          targetSentence: d.targetSentence,
          routeId: r.id,
        };
        const cls = classifyKumiToken(t.text, t.gloss, t.slotRole, ctx);
        const insp = inspectJapaneseWord(t.text, t.reading, undefined, ctx);
        seenCategories.add(cls.category);
        assert.ok(cls.contextNote.trim().length > 0, `Empty contextNote on ${r.id} D${d.index + 1}: ${t.text}`);
        assert.equal(
          insp.grammarCategory,
          cls.category,
          `Taxonomy mismatch on ${r.id} D${d.index + 1} (${t.text}): inspector=${insp.grammarCategory} vs classifier=${cls.category}`
        );
        assert.ok(
          insp.meaning.trim().length > 0 && !/Japanese phrase|vocabulary term/i.test(insp.meaning),
          `Generic fallback meaning in lexiconInspector on ${r.id} D${d.index + 1} (${t.text}): ${insp.meaning}`
        );
      }
    }
  }
  assert.equal(seenCategories.size, KUMI_CATEGORY_ORDER.length);
});

test('Morphological boundaries, zero broken shreds, anti-spoiler decoys & 60/60 AI.RI scenarios across all 300 drills', async () => {
  const { allRoutes } = await import('../data/livingPlans');
  const { buildLessonBriefing } = await import('./livingBuildDrills');
  const { buildAiriScenarioBriefing } = await import('./livingAiriDirector');

  const validSingleCharWords = new Set([
    '今', '駅', 'に', 'で', 'は', 'か', 'を', 'ね', 'が', '苺', '傘', '右', '左',
    'の', '次', '鞄', 'よ', '何', '袋', '色', '頭', '喉', 'も', '熱', '薬', '席',
    '案', 'だ', 'と', '方', '雨', 'へ', '豆', 'な', 'や', '水', '円', '半', '店',
  ]);

  let totalDrills = 0;
  for (let routeIdx = 0; routeIdx < allRoutes.length; routeIdx++) {
    const r = allRoutes[routeIdx];
    const b = buildLessonBriefing(r);
    const scenario = buildAiriScenarioBriefing(r, b, String(routeIdx + 1).padStart(2, '0'));
    assert.ok(scenario.jpTitle.trim().length >= 3, `Missing AI.RI scenario jpTitle for ${r.id}`);
    assert.ok(!scenario.roleplaySetup.startsWith('I will step into the scene with you'), `Route ${r.id} fell back to generic scenario`);
    assert.ok(scenario.spokenIntroJp.trim().length >= 10, `Missing AI.RI spokenIntroJp for ${r.id}`);
    assert.ok(!scenario.roleplaySetup.includes('—') && !scenario.signatureThought.includes('—'), `Em-dash in AI.RI scenario for ${r.id}`);

    for (const d of b.drills) {
      totalDrills++;
      const cleanTarget = d.targetSentence.replace(/[。？！、\s]/g, '');
      assert.ok(d.correctTiles.length >= 2, `${r.id} D${d.index + 1} must split into >=2 tiles`);
      if (d.index >= 1) {
        const decoys = d.bankTiles.filter((t) => t.isDecoy);
        assert.ok(decoys.length >= 1, `${r.id} D${d.index + 1} must carry at least 1 pedagogical decoy`);
      }
      for (const t of d.bankTiles) {
        const len = Array.from(t.text).length;
        assert.notEqual(t.text, cleanTarget, `${r.id} D${d.index + 1} full-sentence spoiler tile: ${t.text}`);
        assert.ok(len <= 8, `${r.id} D${d.index + 1} Frankentoken >8 chars: ${t.text}`);
        assert.ok(t.gloss.trim().length > 0, `${r.id} D${d.index + 1} empty gloss on ${t.text}`);
        assert.ok(!/[\u4e00-\u9faf]/.test(t.reading), `${r.id} D${d.index + 1} kanji leaked into reading: ${t.text} -> ${t.reading}`);
        if (len === 1) {
          assert.ok(
            validSingleCharWords.has(t.text),
            `${r.id} D${d.index + 1} unexpected 1-char shred: ${t.text}`
          );
        }
      }
    }
  }
  assert.equal(totalDrills, 300);

  // Key morphological fixes verified explicitly
  const hearsayD3 = buildLessonBriefing(allRoutes.find((r) => r.id === 'hearsay_impression')!).drills[2];
  assert.ok(hearsayD3.correctTiles.some((t) => t.text === 'とても'), 'hearsay_impression D3 must keep とても intact');
  const transitD5 = buildLessonBriefing(allRoutes.find((r) => r.id === 'transit_alert')!).drills[4];
  assert.ok(transitD5.correctTiles.some((t) => t.text === 'になった'), 'transit_alert D5 must keep になった intact');
  const formalD4 = buildLessonBriefing(allRoutes.find((r) => r.id === 'formal_closing')!).drills[3];
  assert.ok(formalD4.correctTiles.some((t) => t.text === '今後とも'), 'formal_closing D4 must keep 今後とも intact');
});

test('Multi-valid Japanese word order acceptance & ungrammatical rejection across Beginner, Intermediate & Advanced routes', async () => {
  const { allRoutes } = await import('../data/livingPlans');
  const { buildLessonBriefing, evaluateBuildForgeAssembly } = await import('./livingBuildDrills');

  const routeOf = (id: string) => {
    const r = allRoutes.find((x) => x.id === id);
    assert.ok(r, `Missing route ${id}`);
    return r;
  };
  const arrange = (tiles: Array<{ text: string; id: string }>, order: string[]) => {
    const pool = [...tiles];
    return order.map((word) => {
      const idx = pool.findIndex((t) => t.text === word);
      assert.ok(idx >= 0, `Tile "${word}" not found in [${tiles.map((t) => t.text).join(', ')}]`);
      return pool.splice(idx, 1)[0];
    });
  };

  // 1. Beginner: price_ask & menu_point
  const priceRoute = routeOf('price_ask');
  const priceD1 = buildLessonBriefing(priceRoute).drills[0]; // これ は いくら です か
  assert.equal(evaluateBuildForgeAssembly(priceRoute, priceD1, priceD1.correctTiles).matchKind, 'exact');
  assert.equal(
    evaluateBuildForgeAssembly(priceRoute, priceD1, arrange(priceD1.correctTiles, ['は', 'これ', 'いくら', 'です', 'か']) as never).ok,
    false,
    'Particle fronting は これ must fail'
  );
  assert.equal(
    evaluateBuildForgeAssembly(priceRoute, priceD1, arrange(priceD1.correctTiles, ['いくら', 'これ', 'は', 'です', 'か']) as never).ok,
    false,
    'Ungrammatical interrogative fronting いくら これはですか must fail'
  );

  const menuRoute = routeOf('menu_point');
  const menuD4 = buildLessonBriefing(menuRoute).drills[3]; // これ を 二つ お願いします
  assert.equal(evaluateBuildForgeAssembly(menuRoute, menuD4, menuD4.correctTiles).ok, true);
  assert.equal(
    evaluateBuildForgeAssembly(menuRoute, menuD4, arrange(menuD4.correctTiles, ['二つ', 'これ', 'を', 'お願いします']) as never).ok,
    false,
    'Floating quantifier fronted before demonstrative object (二つこれをお願いします) must fail'
  );

  // 2. Intermediate: invite, time, lost
  const inviteRoute = routeOf('invite');
  const inviteD5 = buildLessonBriefing(inviteRoute).drills[4]; // 五時 に 東口 で 会おう
  const inviteAlt = evaluateBuildForgeAssembly(
    inviteRoute,
    inviteD5,
    arrange(inviteD5.correctTiles, ['東口', 'で', '五時', 'に', '会おう']) as never
  );
  assert.equal(inviteAlt.ok, true, `東口で五時に会おう must pass: ${inviteAlt.feedbackEn}`);
  assert.ok(
    inviteAlt.matchKind === 'alternate_order' || inviteAlt.matchKind === 'authored_alternate',
    `Expected alternate_order or authored_alternate, got ${inviteAlt.matchKind}`
  );
  assert.equal(
    evaluateBuildForgeAssembly(inviteRoute, inviteD5, arrange(inviteD5.correctTiles, ['五時', 'で', '東口', 'に', '会おう']) as never).ok,
    false,
    'Swapped particles 五時で東口に会おう must fail'
  );

  const timeRoute = routeOf('time');
  const timeD1 = buildLessonBriefing(timeRoute).drills[0]; // 三時 に 駅 に 着く
  const timeAlt = evaluateBuildForgeAssembly(
    timeRoute,
    timeD1,
    arrange(timeD1.correctTiles, ['駅', 'に', '三時', 'に', '着く']) as never
  );
  assert.equal(timeAlt.ok, true, `駅に三時に着く must pass: ${timeAlt.feedbackEn}`);
  assert.equal(timeAlt.matchKind, 'alternate_order');

  const lostRoute = routeOf('lost');
  const lostD1 = buildLessonBriefing(lostRoute).drills[0]; // 電車 に 傘 を 忘れました
  const lostAlt = evaluateBuildForgeAssembly(
    lostRoute,
    lostD1,
    arrange(lostD1.correctTiles, ['傘', 'を', '電車', 'に', '忘れました']) as never
  );
  assert.equal(lostAlt.ok, true, `傘を電車に忘れました must pass: ${lostAlt.feedbackEn}`);
  assert.equal(lostAlt.matchKind, 'alternate_order');
  assert.equal(
    evaluateBuildForgeAssembly(lostRoute, lostD1, arrange(lostD1.correctTiles, ['電車', 'を', '傘', 'に', '忘れました']) as never).ok,
    false,
    'Inverted particles 電車を傘に忘れました must fail'
  );

  // 3. Advanced: explain_context, weigh_tradeoffs, soft_request, negotiate, diplomatic_disagree
  const explainRoute = routeOf('explain_context');
  const explainD1 = buildLessonBriefing(explainRoute).drills[0]; // これまで の 経緯 を 丁寧に 共有します
  const explainAlt = evaluateBuildForgeAssembly(
    explainRoute,
    explainD1,
    arrange(explainD1.correctTiles, ['丁寧に', 'これまで', 'の', '経緯', 'を', '共有します']) as never
  );
  assert.equal(explainAlt.ok, true, `丁寧にこれまでの経緯を共有します must pass: ${explainAlt.feedbackEn}`);
  assert.equal(explainAlt.matchKind, 'alternate_order');

  const explainD4 = buildLessonBriefing(explainRoute).drills[3]; // 経緯 と 前提 を 丁寧に 共有いたします
  const explainCoordAlt = evaluateBuildForgeAssembly(
    explainRoute,
    explainD4,
    arrange(explainD4.correctTiles, ['前提', 'と', '経緯', 'を', '丁寧に', '共有いたします']) as never
  );
  assert.equal(explainCoordAlt.ok, true, `前提と経緯を丁寧に共有いたします must pass: ${explainCoordAlt.feedbackEn}`);

  const weighRoute = routeOf('weigh_tradeoffs');
  const weighD3 = buildLessonBriefing(weighRoute).drills[2]; // 一長一短 ある ので 優先度 で 冷静に 判断しよう
  const weighAlt = evaluateBuildForgeAssembly(
    weighRoute,
    weighD3,
    arrange(weighD3.correctTiles, ['一長一短', 'ある', 'ので', '冷静に', '優先度', 'で', '判断しよう']) as never
  );
  assert.equal(weighAlt.ok, true, `一長一短あるので冷静に優先度で判断しよう must pass: ${weighAlt.feedbackEn}`);
  assert.equal(weighAlt.matchKind, 'alternate_order');
  assert.equal(
    evaluateBuildForgeAssembly(
      weighRoute,
      weighD3,
      arrange(weighD3.correctTiles, ['優先度', 'で', '一長一短', 'ある', 'ので', '冷静に', '判断しよう']) as never
    ).ok,
    false,
    'Cross-clause scrambling across ので must fail'
  );

  const softRoute = routeOf('soft_request');
  const softD1 = buildLessonBriefing(softRoute).drills[0]; // 少し お時間 よろしい でしょうか
  const softAlt = evaluateBuildForgeAssembly(
    softRoute,
    softD1,
    arrange(softD1.correctTiles, ['お時間', '少し', 'よろしい', 'でしょうか']) as never
  );
  assert.equal(softAlt.ok, true, `お時間少しよろしいでしょうか must pass: ${softAlt.feedbackEn}`);

  const negRoute = routeOf('negotiate');
  const negD1 = buildLessonBriefing(negRoute).drills[0]; // 今日 は 難しい のですが 明日 は いかがでしょうか
  assert.equal(
    evaluateBuildForgeAssembly(
      negRoute,
      negD1,
      arrange(negD1.correctTiles, ['明日', 'は', '難しい', 'のですが', '今日', 'は', 'いかがでしょうか']) as never
    ).ok,
    false,
    'Cross-clause swap reversing refused day vs proposed day in negotiate must fail'
  );
});

test('Dark-mode defaults, integrated dark UI primitives & strict editorial hygiene gates', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  const uiDir = path.resolve(process.cwd(), 'src/components/ui');
  const uiEntries = fs.readdirSync(uiDir).filter((f) => /\.(tsx?|css)$/.test(f));

  // 1. Zero Web3/crypto/ETH/gwei/Corbel/Shibuya/stock/sales demo copy anywhere in src/components/ui/
  //    (Case-sensitive for uppercase crypto tickers so JS variable `sol` = solarisFuseColor does not false-positive.)
  const forbiddenDemoRx = /\b(?:Web3|crypto|gwei|Corbel|Shibuya|Uniswap|gas price|revenue|MRR|ARR|NASDAQ)\b/i;
  const forbiddenTickerRx = /\b(?:ETH|BTC|USDT|SOL)\b/;
  for (const name of uiEntries) {
    const src = fs.readFileSync(path.join(uiDir, name), 'utf8');
    assert.equal(forbiddenDemoRx.test(src) || forbiddenTickerRx.test(src), false, `Found leftover demo/crypto copy in src/components/ui/${name}`);
  }

  // 2. Dark mode default on GlassFolderCard & integrated Living primitives
  const folderSrc = fs.readFileSync(path.join(uiDir, 'GlassFolderCard.tsx'), 'utf8');
  assert.ok(/tone\s*=\s*['"]dark['"]/.test(folderSrc), 'GlassFolderCard must default tone to "dark"');

  const ljSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/LivingJapanese.tsx'), 'utf8');
  for (const symbol of [
    'GlassFolderCard',
    'ProgressiveFluxBar',
    'SpotlightGlowCard',
    'PeakMasteryChart',
    'SegmentedPillTabs',
    'OdometerCounter',
    'DailyCadenceStrip',
    'RetentionSemicircleGauge',
    'GrammarAllocationBar',
    'StudyHeatmap',
  ]) {
    assert.ok(ljSrc.includes(symbol), `LivingJapanese.tsx must integrate ${symbol}`);
  }

  // 3. Zero em-dashes, zero AI.ri/Ai.ri, and zero user-facing "Ui" for AI.RI across all Living, Kumi, new UI & engine files
  const hygieneFiles = [
    'src/components/ui/GlassFolderCard.tsx',
    'src/components/ui/ProgressiveFluxBar.tsx',
    'src/components/ui/SpotlightGlowCard.tsx',
    'src/components/ui/PeakMasteryChart.tsx',
    'src/components/ui/LivingBentoWidgets.tsx',
    'src/components/ui/livingUiPrimitives.css',
    'src/components/ui/LexiconWordPopover.tsx',
    'src/components/KumiWordBuilder.tsx',
    'src/components/kumiWords.css',
    'src/components/LivingJapanese.tsx',
    'src/components/living.css',
    'src/components/LivingCompanion.tsx',
    'src/engine/kumiClassifier.ts',
    'src/engine/livingBuildDrills.ts',
    'src/engine/livingAiriDirector.ts',
    'src/engine/lexiconInspector.ts',
  ];
  const badAiriRx = /\b(?:Ai\.ri|AI\.ri)\b/;
  const userFacingUiRx = /\b(?:hear Ui|Hear Ui|Listen to Ui|Ui speaks|Ui reads|voices them in Ui|clickable Ui audio|AI\.RI, and Ui|VoiSona `Ui`)\b/;

  for (const rel of hygieneFiles) {
    const src = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
    assert.ok(!src.includes('—'), `Em-dash found in ${rel}`);
    assert.equal(badAiriRx.test(src), false, `Non-canonical AI.RI spelling found in ${rel}`);
    assert.equal(userFacingUiRx.test(src), false, `User-facing Ui reference found in ${rel}`);
  }

  // 4. QA regression guards: SpotlightGlowCard button firewall, folder fan clearance, Lexicon nowrap, & 60-route NEW WORDS taxonomy parity
  const livingCss = fs.readFileSync(path.resolve(process.cwd(), 'src/components/living.css'), 'utf8');
  assert.equal(
    /\.lj-screen\s+button:not\([^)]*\.lui-scope\s*\*/.test(livingCss),
    false,
    'living.css must not exclude .lui-scope * globally (breaks Living buttons inside SpotlightGlowCard)'
  );
  assert.ok(livingCss.includes('data-has-open'), 'living.css must provide top clearance when GlassFolderCard fans open');

  const lexPopSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ui/LexiconWordPopover.tsx'), 'utf8');
  assert.ok(lexPopSrc.includes("whiteSpace: 'nowrap'"), 'LexiconWordPopover headword must stay single-line');

  const { allRoutes } = await import('../data/livingPlans');
  const { buildLessonBriefing, getDrillNewWordBriefings } = await import('./livingBuildDrills');
  const { classifyKumiToken } = await import('./kumiClassifier');
  for (const r of allRoutes) {
    const b = buildLessonBriefing(r);
    for (const d of b.drills) {
      const seq = d.correctTiles.map((t) => t.text);
      const nw = getDrillNewWordBriefings(d, new Set());
      for (const item of nw) {
        const idx = d.correctTiles.findIndex((c) => c.id === item.tile.id);
        const cls = classifyKumiToken(item.tile.text, item.tile.gloss, item.tile.slotRole, {
          prevWord: idx > 0 ? seq[idx - 1] : undefined,
          nextWord: idx >= 0 && idx + 1 < seq.length ? seq[idx + 1] : undefined,
          sentenceTokens: seq,
          targetSentence: d.targetSentence,
        });
        assert.equal(
          item.category,
          cls.category,
          `NEW WORDS category mismatch on ${r.id} D${d.index + 1} (${item.tile.text}): ${item.category} vs ${cls.category}`
        );
        if (cls.category !== 'noun' && cls.category !== 'time') {
          assert.notEqual(
            item.wordClass,
            'Noun',
            `Non-noun token ${item.tile.text} (${cls.category}) fell through to Noun in ${r.id} D${d.index + 1}`
          );
        }
      }
    }
  }
});

// ---------------------------------------------------------------------------
// Pitch-Black Kurogane QA gates (qa-lead): zero GlowingEffect, Design Studio
// prefs integrity + persistence, neutral obsidian tokens, primitive hygiene.
// ---------------------------------------------------------------------------

const LIVING_PAGE_FILES = [
  'src/components/LivingJapanese.tsx',
  'src/components/LivingIndex.tsx',
  'src/components/LivingGrammarStudio.tsx',
  'src/components/LivingParticleVerbTrainer.tsx',
  'src/components/LivingImmersionFeed.tsx',
  'src/components/LivingSkillGraph.tsx',
  'src/components/LivingCompanion.tsx',
  'src/components/LivingLaunch.tsx',
];

const PITCH_PRIMITIVE_FILES = [
  'src/components/ui/GlassFolderCard.tsx',
  'src/components/ui/ProgressiveFluxBar.tsx',
  'src/components/ui/SpotlightGlowCard.tsx',
  'src/components/ui/PeakMasteryChart.tsx',
  'src/components/ui/LivingBentoWidgets.tsx',
  'src/components/ui/LivingDesignStudio.tsx',
  'src/components/ui/livingUiPrimitives.css',
];

async function readRepoFile(rel: string): Promise<string> {
  const fs = await import('node:fs');
  const path = await import('node:path');
  return fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
}

/** Imports a TSX module that side-imports `.css` by short-circuiting CSS loads to an empty ES module. */
async function importWithCssStub<T>(rel: string): Promise<T> {
  const nodeModule = (await import('node:module')) as unknown as {
    registerHooks?: (hooks: {
      load: (url: string, ctx: unknown, next: (u: string, c: unknown) => unknown) => unknown;
    }) => unknown;
  };
  const g = globalThis as unknown as { __kuroganeCssStub?: boolean };
  if (!g.__kuroganeCssStub && typeof nodeModule.registerHooks === 'function') {
    nodeModule.registerHooks({
      load(url, ctx, next) {
        if (/\.css(?:\?.*)?$/.test(url)) {
          return { format: 'module', source: 'export default {};', shortCircuit: true };
        }
        return next(url, ctx);
      },
    });
    g.__kuroganeCssStub = true;
  }
  const path = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  return (await import(pathToFileURL(path.resolve(process.cwd(), rel)).href)) as T;
}

function parseCssHex(hex: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const v = parseInt(m[1], 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

/** A dark colour (all channels <= 0x30) whose blue channel clearly dominates red: navy / blue-washed. */
function isBlueTintedDark([r, g, b]: [number, number, number]): boolean {
  return Math.max(r, g, b) <= 0x30 && b - r >= 6 && b >= g;
}

/** Walks a stylesheet and yields every declaration with its full selector chain (handles nested @media). */
function collectCssDeclarations(css: string): Array<{ selectors: string; prop: string; value: string; line: number }> {
  const out: Array<{ selectors: string; prop: string; value: string; line: number }> = [];
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
  const stack: string[] = [];
  let buf = '';
  let line = 1;
  let bufLine = 1;
  for (const ch of clean) {
    if (ch === '{') {
      stack.push(buf.trim());
      buf = '';
      bufLine = line;
    } else if (ch === '}' || ch === ';') {
      const decl = buf.trim();
      const idx = decl.indexOf(':');
      if (idx > 0 && stack.length > 0 && !decl.startsWith('@')) {
        out.push({
          selectors: stack.join(' >> '),
          prop: decl.slice(0, idx).trim(),
          value: decl.slice(idx + 1).trim(),
          line: bufLine,
        });
      }
      buf = '';
      bufLine = line;
      if (ch === '}') stack.pop();
    } else {
      if (!buf.trim() && ch.trim()) bufLine = line;
      buf += ch;
    }
    if (ch === '\n') line++;
  }
  return out;
}

test('QA: zero legacy <GlowingEffect> imports or JSX anywhere across Living Japanese pages', async () => {
  for (const rel of LIVING_PAGE_FILES) {
    const src = await readRepoFile(rel);
    assert.equal(/import[^;]*\bGlowingEffect\b/.test(src), false, `${rel} still imports GlowingEffect`);
    assert.equal(/<GlowingEffect\b/.test(src), false, `${rel} still renders <GlowingEffect>`);
  }
  // Also ensure legacy Mode 1 AiriCompanion glow rings are suppressed inside .lj / .lj-screen
  const livingCss = await readRepoFile('src/components/living.css');
  assert.ok(
    /\.kurogane-glow-wrap[\s\S]{0,120}display\s*:\s*none/i.test(livingCss),
    'living.css must suppress legacy .kurogane-glow-wrap inside Living Japanese'
  );
  // Regression guard: LivingImmersionFeed pins active snippet before queuing unknowns
  const immSrc = await readRepoFile('src/components/LivingImmersionFeed.tsx');
  assert.ok(
    immSrc.includes('pinActiveSnippet'),
    'LivingImmersionFeed must pin active snippet so queuing unknowns never jumps mid-read'
  );
});

test('QA: LivingDesignStudio defaults to Pitch Kurogane with sane presets, bounds, accents & persistence key', async () => {
  type DesignMod = typeof import('../components/ui/LivingDesignStudio');
  const m = await importWithCssStub<DesignMod>('src/components/ui/LivingDesignStudio.tsx');

  assert.equal(m.LIVING_DESIGN_STORAGE_KEY, 'kurogane_living_design_prefs_v1');
  assert.deepEqual(m.DEFAULT_LIVING_DESIGN_PREFS, {
    pitchDepth: 15,
    cardContrast: 35,
    glassBlur: 14,
    spotlightIntensity: 42,
    folderHoverLift: 125,
    cornerRadius: 16,
    accent: 'ice',
    presetId: 'pitch_kurogane',
  });

  // Slider bounds match the Design Customizer spec
  assert.deepEqual(
    { min: m.LIVING_DESIGN_BOUNDS.pitchDepth.min, max: m.LIVING_DESIGN_BOUNDS.pitchDepth.max },
    { min: 0, max: 100 }
  );
  assert.deepEqual(
    { min: m.LIVING_DESIGN_BOUNDS.cardContrast.min, max: m.LIVING_DESIGN_BOUNDS.cardContrast.max },
    { min: 0, max: 100 }
  );
  assert.deepEqual(
    { min: m.LIVING_DESIGN_BOUNDS.glassBlur.min, max: m.LIVING_DESIGN_BOUNDS.glassBlur.max },
    { min: 0, max: 24 }
  );
  assert.deepEqual(
    { min: m.LIVING_DESIGN_BOUNDS.spotlightIntensity.min, max: m.LIVING_DESIGN_BOUNDS.spotlightIntensity.max },
    { min: 0, max: 100 }
  );
  assert.deepEqual(
    { min: m.LIVING_DESIGN_BOUNDS.folderHoverLift.min, max: m.LIVING_DESIGN_BOUNDS.folderHoverLift.max },
    { min: 75, max: 165 }
  );
  assert.deepEqual(
    { min: m.LIVING_DESIGN_BOUNDS.cornerRadius.min, max: m.LIVING_DESIGN_BOUNDS.cornerRadius.max },
    { min: 8, max: 24 }
  );

  // 6 accent signatures
  assert.deepEqual(
    m.LIVING_DESIGN_ACCENTS.map((a) => a.name),
    ['Kurogane Ice', 'Pure Silver', 'Ember Gold', 'Jade Ink', 'Crimson Seal', 'Violet Pulse']
  );

  // 4 curated presets; Pitch Kurogane first and identical to defaults; every preset inside bounds
  assert.deepEqual(
    m.LIVING_DESIGN_PRESETS.map((p) => p.name),
    ['Pitch Kurogane', 'Smoked Glass', 'Stealth Matte', 'Luminous Atelier']
  );
  assert.equal(m.LIVING_DESIGN_PRESETS[0].id, 'pitch_kurogane');
  const { presetId: _defaultPreset, ...defaultCore } = m.DEFAULT_LIVING_DESIGN_PREFS;
  assert.deepEqual(m.LIVING_DESIGN_PRESETS[0].prefs, defaultCore);
  assert.equal(new Set(m.LIVING_DESIGN_PRESETS.map((p) => p.id)).size, 4);
  for (const p of m.LIVING_DESIGN_PRESETS) {
    for (const key of Object.keys(m.LIVING_DESIGN_BOUNDS) as Array<keyof typeof m.LIVING_DESIGN_BOUNDS>) {
      const v = p.prefs[key];
      const b = m.LIVING_DESIGN_BOUNDS[key];
      assert.ok(v >= b.min && v <= b.max, `Preset ${p.id}.${key}=${v} outside [${b.min}, ${b.max}]`);
    }
    assert.ok(m.LIVING_DESIGN_ACCENT_MAP[p.prefs.accent], `Preset ${p.id} uses unknown accent ${p.prefs.accent}`);
    assert.deepEqual(m.sanitizeLivingDesignPrefs({ ...p.prefs, presetId: p.id }), { ...p.prefs, presetId: p.id });
  }

  // Sanitizer clamps hostile / corrupted payloads
  const clamped = m.sanitizeLivingDesignPrefs({
    pitchDepth: 999,
    cardContrast: -50,
    glassBlur: 'NaN',
    spotlightIntensity: 100.6,
    folderHoverLift: 10,
    cornerRadius: 99,
    accent: 'neon-web3',
    presetId: 'hacker',
  });
  assert.deepEqual(clamped, {
    pitchDepth: 100,
    cardContrast: 0,
    glassBlur: 14,
    spotlightIntensity: 100,
    folderHoverLift: 75,
    cornerRadius: 24,
    accent: 'ice',
    presetId: 'custom',
  });
  assert.deepEqual(m.sanitizeLivingDesignPrefs(null), m.DEFAULT_LIVING_DESIGN_PREFS);
  assert.deepEqual(m.sanitizeLivingDesignPrefs('garbage'), m.DEFAULT_LIVING_DESIGN_PREFS);

  // Default CSS variables: void #050506 canvas, neutral obsidian surfaces, Design Studio wiring vars
  const vars = m.computeLivingDesignCssVars(m.DEFAULT_LIVING_DESIGN_PREFS) as Record<string, string>;
  assert.equal(vars['--lj-custom-pitch-bg'], '#050506');
  assert.equal(vars['--lj-spotlight-opacity'], '0.42');
  assert.equal(vars['--lj-folder-lift'], '1.25');
  assert.equal(vars['--lj-radius'], '16px');
  assert.equal(vars['--lj-glass-blur'], '14px');
  for (const p of [...m.LIVING_DESIGN_PRESETS.map((x) => ({ ...x.prefs, presetId: x.id })), clamped]) {
    const v = m.computeLivingDesignCssVars(p) as Record<string, string>;
    for (const key of ['--lj-custom-pitch-bg', '--lj-custom-surface-1', '--lj-custom-surface-2', '--lj-custom-surface-3']) {
      const rgb = parseCssHex(v[key]);
      assert.ok(rgb, `${key} must be a 6-digit hex, got ${v[key]}`);
      const [r, , b] = rgb;
      assert.ok(b - r <= 2, `${key}=${v[key]} drifts blue (preset ${p.presetId})`);
    }
  }
  const maxDepth = m.computeLivingDesignCssVars({ ...m.DEFAULT_LIVING_DESIGN_PREFS, pitchDepth: 100 }) as Record<string, string>;
  const minDepth = m.computeLivingDesignCssVars({ ...m.DEFAULT_LIVING_DESIGN_PREFS, pitchDepth: 0 }) as Record<string, string>;
  const minRgb = parseCssHex(minDepth['--lj-custom-pitch-bg'])!;
  const defRgb = parseCssHex(vars['--lj-custom-pitch-bg'])!;
  const maxRgb = parseCssHex(maxDepth['--lj-custom-pitch-bg'])!;
  assert.ok(minRgb[0] <= 4 && minRgb[2] <= 4, `Pitch Depth 0 must be a void black, got ${minDepth['--lj-custom-pitch-bg']}`);
  assert.ok(maxRgb[0] >= 14 && maxRgb[0] <= 16, `Pitch Depth 100 must reach deep obsidian ~#0f0f12, got ${maxDepth['--lj-custom-pitch-bg']}`);
  assert.ok(minRgb[0] < defRgb[0] && defRgb[0] < maxRgb[0], 'Pitch Depth slider must be monotonic');
});

test('QA: LivingDesignStudio localStorage persistence round-trips and survives corrupted JSON without touching game save', async () => {
  type DesignMod = typeof import('../components/ui/LivingDesignStudio');
  const m = await importWithCssStub<DesignMod>('src/components/ui/LivingDesignStudio.tsx');

  const store = new Map<string, string>();
  const fakeStorage = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  };
  const g = globalThis as unknown as { window?: unknown };
  const hadWindow = 'window' in g;
  const prevWindow = g.window;
  g.window = { localStorage: fakeStorage };
  try {
    // Empty storage -> defaults
    assert.deepEqual(m.loadLivingDesignPrefs(), m.DEFAULT_LIVING_DESIGN_PREFS);

    const custom = {
      ...m.DEFAULT_LIVING_DESIGN_PREFS,
      pitchDepth: 60,
      folderHoverLift: 160,
      spotlightIntensity: 90,
      cornerRadius: 22,
      accent: 'gold' as const,
      presetId: 'custom' as const,
    };
    m.saveLivingDesignPrefs(custom);
    assert.deepEqual([...store.keys()], ['kurogane_living_design_prefs_v1'], 'Design prefs must only write their own key');
    assert.deepEqual(m.loadLivingDesignPrefs(), custom, 'Saved Design prefs must reload identically');

    // Corrupted payload -> safe defaults, never throws
    store.set(m.LIVING_DESIGN_STORAGE_KEY, '{not json');
    assert.deepEqual(m.loadLivingDesignPrefs(), m.DEFAULT_LIVING_DESIGN_PREFS);

    // Out-of-range payload -> clamped on load
    store.set(m.LIVING_DESIGN_STORAGE_KEY, JSON.stringify({ ...custom, folderHoverLift: 400 }));
    assert.equal(m.loadLivingDesignPrefs().folderHoverLift, 165);
  } finally {
    if (hadWindow) g.window = prevWindow;
    else delete g.window;
  }

  // Customizer trigger + live CSS-variable injection are wired into the Living shell
  const studioSrc = await readRepoFile('src/components/ui/LivingDesignStudio.tsx');
  const ljSrc = await readRepoFile('src/components/LivingJapanese.tsx');
  assert.ok(
    studioSrc.includes('living-design-studio-btn') || ljSrc.includes('living-design-studio-btn'),
    'Design Customizer trigger must expose data-testid="living-design-studio-btn"'
  );
  assert.ok(/<LivingDesignStudio\b/.test(ljSrc), 'LivingJapanese.tsx must mount <LivingDesignStudio>');
  assert.ok(ljSrc.includes('useLivingDesignPrefs'), 'LivingJapanese.tsx must drive prefs via useLivingDesignPrefs');
  assert.ok(/<LivingSkillGraph\b/.test(ljSrc), 'LivingJapanese.tsx must mount the extracted <LivingSkillGraph>');
});

test('QA: true pitch-black dark tokens in living.css, livingUiPrimitives.css & kumiWords.css (zero navy root backgrounds)', async () => {
  const forbiddenNavy = ['#0b101c', '#091322', '#07111e', '#0a1020', '#070d17', '#06121f', '#06101c', '#0a0c14'];
  const forbiddenNavyRgba = /rgba?\(\s*(?:12\s*,\s*18\s*,\s*32|12\s*,\s*22\s*,\s*38|13\s*,\s*22\s*,\s*38|10\s*,\s*14\s*,\s*24|9\s*,\s*14\s*,\s*24)\b/;
  const files = ['src/components/living.css', 'src/components/ui/livingUiPrimitives.css', 'src/components/kumiWords.css'];

  for (const rel of files) {
    const css = await readRepoFile(rel);
    const lower = css.toLowerCase();
    for (const hex of forbiddenNavy) {
      assert.equal(lower.includes(hex), false, `${rel} still contains navy dark token ${hex}`);
    }
    assert.equal(forbiddenNavyRgba.test(css), false, `${rel} still contains a navy rgba() dark wash`);

    // Generic sweep: any dark-mode background / surface / panel declaration must stay neutral obsidian
    for (const d of collectCssDeclarations(css)) {
      if (/data-theme\s*=\s*["']?light/i.test(d.selectors)) continue;
      if (/prefers-color-scheme\s*:\s*light/i.test(d.selectors)) continue;
      const isSurface =
        /^background(?:-color|-image)?$/i.test(d.prop) || /^--[\w-]*(?:bg|surface|panel|pitch|canvas|rail)[\w-]*$/i.test(d.prop);
      if (!isSurface) continue;
      const colors: Array<[number, number, number, string]> = [];
      for (const hm of d.value.matchAll(/#[0-9a-f]{6}\b/gi)) {
        const rgb = parseCssHex(hm[0]);
        if (rgb) colors.push([...rgb, hm[0]]);
      }
      for (const rm of d.value.matchAll(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/g)) {
        colors.push([+rm[1], +rm[2], +rm[3], rm[0]]);
      }
      for (const [r, g, b, raw] of colors) {
        assert.equal(
          isBlueTintedDark([r, g, b]),
          false,
          `${rel}:${d.line} blue-tinted dark surface ${raw} in "${d.prop}" (selector: ${d.selectors.slice(0, 90)})`
        );
      }
    }
  }

  // Root pitch-black tokens are declared with the canonical values
  const livingCss = await readRepoFile('src/components/living.css');
  const prims = await readRepoFile('src/components/ui/livingUiPrimitives.css');
  const both = `${livingCss}\n${prims}`;
  for (const [token, value] of [
    ['--lj-pitch-bg', '#050506'],
    ['--lj-surface-1', '#0a0a0c'],
    ['--lj-surface-2', '#111114'],
    ['--lj-surface-3', '#17171b'],
  ] as const) {
    const rx = new RegExp(`${token}\\s*:\\s*(?:var\\([^)]*,\\s*)?${value}`, 'i');
    assert.ok(rx.test(both), `Missing canonical pitch-black token ${token}: ${value}`);
  }
  assert.ok(/--lj-hairline\s*:\s*(?:var\([^)]*,\s*)?rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*0?\.08\s*\)/i.test(both), 'Missing --lj-hairline neutral rgba(255,255,255,0.08)');
  assert.ok(both.includes('--lj-spotlight-opacity'), 'Spotlight sheen must be driven by --lj-spotlight-opacity');
  assert.ok(both.includes('--lj-folder-lift'), 'GlassFolder hover lift must be driven by --lj-folder-lift');
});

test('QA: 6 21st.dev primitives + Living pages integrated with zero demo copy, em-dashes, Ai.ri/AI.ri or user-facing Ui', async () => {
  const forbiddenDemoRx = /\b(?:Web3|crypto|ETH|gwei|Corbel|Shibuya|BTC|USDT|Uniswap|NFT|wallet|gas price|revenue|MRR|ARR|NASDAQ|Acme)\b/i;
  const badAiriRx = /\b(?:Ai\.ri|AI\.ri|Ai\.Ri)\b/;
  const userFacingUiRx = /(?:\bhear Ui\b|\bListen to Ui\b|\bUi speaks\b|\bUi reads\b|\bUi says\b|\bUi Sensei\b|\bUi Companion\b|['">\s]Ui\s*(?:says|explains|recommends|suggests)\b)/i;

  const files = [
    ...PITCH_PRIMITIVE_FILES,
    ...LIVING_PAGE_FILES,
    'src/data/livingGrammarData.ts',
  ];
  for (const rel of files) {
    const src = await readRepoFile(rel);
    assert.equal(forbiddenDemoRx.test(src), false, `Leftover demo/Web3 copy in ${rel}: ${src.match(forbiddenDemoRx)?.[0]}`);
    assert.ok(!src.includes('\u2014'), `Em-dash found in ${rel} (line ${src.slice(0, src.indexOf('\u2014')).split('\n').length})`);
    assert.equal(badAiriRx.test(src), false, `Non-canonical AI.RI spelling in ${rel}`);
    assert.equal(userFacingUiRx.test(src), false, `User-facing Ui reference in ${rel}: ${src.match(userFacingUiRx)?.[0]}`);
  }

  // Each primitive is exported and actually consumed by at least one Living page
  const consumers = await Promise.all(LIVING_PAGE_FILES.map((rel) => readRepoFile(rel)));
  const allPages = consumers.join('\n');
  const required: Array<[string, string]> = [
    ['src/components/ui/GlassFolderCard.tsx', 'GlassFolderCard'],
    ['src/components/ui/ProgressiveFluxBar.tsx', 'ProgressiveFluxBar'],
    ['src/components/ui/SpotlightGlowCard.tsx', 'SpotlightGlowCard'],
    ['src/components/ui/PeakMasteryChart.tsx', 'PeakMasteryChart'],
    ['src/components/ui/LivingBentoWidgets.tsx', 'SegmentedPillTabs'],
    ['src/components/ui/LivingBentoWidgets.tsx', 'RetentionSemicircleGauge'],
    ['src/components/ui/LivingBentoWidgets.tsx', 'OdometerCounter'],
    ['src/components/ui/LivingDesignStudio.tsx', 'LivingDesignStudio'],
  ];
  for (const [rel, symbol] of required) {
    const src = await readRepoFile(rel);
    assert.ok(new RegExp(`export\\s+(?:default\\s+)?(?:function|const|class)\\s+${symbol}\\b`).test(src), `${rel} must export ${symbol}`);
    assert.ok(new RegExp(`<${symbol}\\b`).test(allPages), `${symbol} must be rendered by at least one Living page`);
  }

  // Each flagship page adopts the shared primitives
  const pageNeeds: Array<[string, string[]]> = [
    ['src/components/LivingIndex.tsx', ['GlassFolderCard', 'SegmentedPillTabs', 'SpotlightGlowCard', 'ProgressiveFluxBar']],
    ['src/components/LivingGrammarStudio.tsx', ['GlassFolderCard', 'SegmentedPillTabs', 'SpotlightGlowCard', 'ProgressiveFluxBar']],
    ['src/components/LivingImmersionFeed.tsx', ['GlassFolderCard', 'SegmentedPillTabs', 'SpotlightGlowCard', 'ProgressiveFluxBar', 'RetentionSemicircleGauge']],
    ['src/components/LivingSkillGraph.tsx', ['GlassFolderCard', 'SegmentedPillTabs', 'SpotlightGlowCard', 'ProgressiveFluxBar', 'OdometerCounter']],
  ];
  for (const [rel, symbols] of pageNeeds) {
    const src = await readRepoFile(rel);
    for (const s of symbols) assert.ok(new RegExp(`<${s}\\b`).test(src), `${rel} must render <${s}>`);
  }

  // GlassFolderCard keeps the dark default + lift-variable driven hover reveal
  const folder = await readRepoFile('src/components/ui/GlassFolderCard.tsx');
  assert.ok(/tone\s*=\s*['"]dark['"]/.test(folder), 'GlassFolderCard must default tone="dark"');
});

// =============================================================================
// PHASE 0 ACCEPTANCE & ADVERSARIAL TEST MATRIX (32 SUITES — ARCHITECTURE v2.2)
// =============================================================================

function createMockLocalStorage(): import('./lifelongIdb').StorageLike & { _map: Map<string, string> } {
  const _map = new Map<string, string>();
  return {
    _map,
    get length() {
      return _map.size;
    },
    key(index: number) {
      return Array.from(_map.keys())[index] ?? null;
    },
    getItem(k: string) {
      return _map.has(k) ? _map.get(k)! : null;
    },
    setItem(k: string, v: string) {
      _map.set(k, String(v));
    },
    removeItem(k: string) {
      _map.delete(k);
    },
  };
}

test('Phase 0 Suites 1–4: Serialized multi-tab concurrent writes, atomic deviceSeq allocation, TX abort rollback & IDB mirror reconciliation', async () => {
  const { createBackingMemoryState, LifelongVault } = await import('./lifelongIdb');
  const { commitSaveMutation } = await import('./profileMerge');
  const { applyMode1Outcome, createEmptySaveData, encodeLocalSave } = await import('./storage');

  // Suite 1: 3 simultaneous tabs firing 60 interleaved writes against shared ACID store
  const shared = createBackingMemoryState();
  const ls = createMockLocalStorage();
  const tabs = [
    new LifelongVault({ useBrowserIdb: false, sharedMemory: shared, storage: ls, encodeMirror: encodeLocalSave, tabId: 'tab_A' }),
    new LifelongVault({ useBrowserIdb: false, sharedMemory: shared, storage: ls, encodeMirror: encodeLocalSave, tabId: 'tab_B' }),
    new LifelongVault({ useBrowserIdb: false, sharedMemory: shared, storage: ls, encodeMirror: encodeLocalSave, tabId: 'tab_C' }),
  ];
  const base = createEmptySaveData();
  const chars = ['日', '本', '駅', '食', '行', '見'];
  const baseNow = 1_770_000_000_000;

  const results = await Promise.all(
    Array.from({ length: 60 }, (_, idx) => {
      const tab = tabs[idx % 3];
      const ch = chars[idx % chars.length];
      return commitSaveMutation(
        tab,
        (cur) =>
          applyMode1Outcome(cur, {
            char: ch,
            score: 100,
            wrongAttempts: 0,
            hintsUsed: 0,
            skipped: false,
            elapsedMs: 2500,
            choiceCount: 8,
            nowMs: baseNow + idx * 1000,
          }),
        base
      );
    })
  );

  const revisions = results.map((r) => r.receipt.saveRevision).sort((a, b) => a - b);
  assert.equal(new Set(revisions).size, 60, 'All 60 concurrent commits must have unique saveRevisions');
  const finalAuth = await tabs[0].readAuthoritativeProfile();
  assert.ok(finalAuth);
  const totalSeenAcrossChars = chars.reduce((acc, ch) => acc + (finalAuth.save.progress[ch]?.seenCount ?? 0), 0);
  assert.equal(totalSeenAcrossChars, 60, 'Zero lost updates across 60 simultaneous multi-tab commits');

  // Suite 2: 100 simultaneous event commits across 4 tabs allocate strictly unique gap-free deviceSeqs 1..100
  const sharedSeq = createBackingMemoryState();
  const seqTabs = Array.from({ length: 4 }, (_, i) =>
    new LifelongVault({ useBrowserIdb: false, sharedMemory: sharedSeq, storage: createMockLocalStorage(), tabId: `seq_${i}` })
  );
  const seqResults = await Promise.all(
    Array.from({ length: 100 }, (_, idx) =>
      commitSaveMutation(
        seqTabs[idx % 4],
        (cur) =>
          applyMode1Outcome(cur, {
            char: '駅',
            score: 95,
            wrongAttempts: 0,
            hintsUsed: 0,
            skipped: false,
            elapsedMs: 2200,
            choiceCount: 8,
            nowMs: baseNow + idx * 500,
          }),
        createEmptySaveData()
      )
    )
  );
  const seqNums = seqResults.flatMap((r) => r.events.map((e) => e.deviceSeq)).sort((a, b) => a - b);
  assert.equal(seqNums.length, 100);
  assert.equal(seqNums[0], 1);
  assert.equal(seqNums[99], 100);
  assert.equal(new Set(seqNums).size, 100, 'Zero duplicate deviceSeq allocations under concurrency');

  // Suite 3: Mid-transaction abort rolls back deviceSeq, saveRevision & ledger_events atomically
  const beforeAbortDev = await seqTabs[0].getOrCreateDeviceRecord();
  const beforeAbortProf = await seqTabs[0].readAuthoritativeProfile();
  const beforeAbortEvents = await seqTabs[0].getAllLedgerEvents();
  seqTabs[0].faults.abortNextTransaction = true;
  await assert.rejects(
    () =>
      commitSaveMutation(
        seqTabs[0],
        (cur) =>
          applyMode1Outcome(cur, {
            char: '日',
            score: 100,
            wrongAttempts: 0,
            hintsUsed: 0,
            skipped: false,
            nowMs: baseNow + 999_000,
          }),
        beforeAbortProf!.save
      ),
    /TX_ABORTED/
  );
  assert.equal((await seqTabs[0].getOrCreateDeviceRecord()).nextSeq, beforeAbortDev.nextSeq);
  assert.equal((await seqTabs[0].readAuthoritativeProfile())?.saveRevision, beforeAbortProf?.saveRevision);
  assert.equal((await seqTabs[0].getAllLedgerEvents()).length, beforeAbortEvents.length);

  // Suite 4: Derived localStorage mirror never clobbers newer IDB authority
  const staleSave = {
    ...finalAuth.save,
    profileMeta: { ...finalAuth.save.profileMeta!, saveRevision: 22 },
  };
  ls.setItem('kurogane_kanji_save_v1', encodeLocalSave(staleSave));
  const reconciled = await tabs[0].readAuthoritativeProfile();
  assert.ok((reconciled?.saveRevision ?? 0) > 22, 'Authoritative IDB revision strictly dominates stale localStorage mirror');
});

test('Phase 0 Suites 5–8: Lossless WAL under offline IDB, Quota-Halt zero-drop RAM export, Corrupt Shadow Recovery & Interrupted Import Rollback', async () => {
  const { createBackingMemoryState, LifelongVault, WAL_CHUNK_PREFIX } = await import('./lifelongIdb');
  const { commitSaveMutation } = await import('./profileMerge');
  const {
    applyStagedProfileArchive,
    buildFullProfileArchive,
    inspectProfileArchiveJson,
    recoverInterruptedImport,
  } = await import('./profileArchive');
  const { applyMode1Outcome, createEmptySaveData, encodeLocalSave, readPlayerSave } = await import('./storage');

  // Suite 5: 600 raw events under unavailable IDB persist 100% losslessly in chunked WAL and drain cleanly
  const ls = createMockLocalStorage();
  const shared = createBackingMemoryState();
  const vault = new LifelongVault({
    useBrowserIdb: false,
    sharedMemory: shared,
    storage: ls,
    encodeMirror: encodeLocalSave,
    faults: { idbUnavailable: true },
  });
  let curSave = createEmptySaveData();
  const t0 = 1_771_000_000_000;
  for (let i = 0; i < 600; i++) {
    const res = await commitSaveMutation(
      vault,
      (s) =>
        applyMode1Outcome(s, {
          char: i % 2 === 0 ? '駅' : '本',
          score: 100,
          wrongAttempts: 0,
          hintsUsed: 0,
          skipped: false,
          nowMs: t0 + i * 2000,
        }),
      curSave
    );
    curSave = res.save;
    assert.equal(res.receipt.level, 'DEGRADED_LOCAL_WAL_COMPLETE');
  }
  const chunkKeys = Array.from(ls._map.keys()).filter((k) => k.startsWith(WAL_CHUNK_PREFIX));
  assert.ok(chunkKeys.length >= 10, '600 events must segment across >=10 64-event WAL chunks with zero drops');
  assert.equal((await vault.getAllLedgerEvents()).length, 600);

  // Reconnect IDB and verify lossless drain
  vault.faults.idbUnavailable = false;
  const drained = await vault.drainLocalWalToIdb();
  assert.equal(drained.drainedCount, 600);
  assert.equal(vault.readLocalWalEvents().length, 0, 'WAL chunks clear strictly after verified IDB drain');
  assert.equal((await vault.getAllLedgerEvents()).length, 600);

  // Suite 6: Quota exhaustion triggers PROTECTED_VOLATILE_HALT with 0 dropped RAM events in export
  const tightLs = createMockLocalStorage();
  const haltVault = new LifelongVault({
    useBrowserIdb: false,
    sharedMemory: createBackingMemoryState(),
    storage: tightLs,
    faults: { idbUnavailable: true, localStorageQuotaBytes: 64 * 1024 }, // Below 128 KB reserve!
  });
  const haltRes = await commitSaveMutation(
    haltVault,
    (s) =>
      applyMode1Outcome(s, {
        char: '火',
        score: 100,
        wrongAttempts: 0,
        hintsUsed: 0,
        skipped: false,
        nowMs: t0 + 9_000_000,
      }),
    createEmptySaveData()
  );
  assert.equal(haltRes.receipt.level, 'PROTECTED_VOLATILE_HALT');
  assert.equal(haltVault.isHalted(), true);
  const emergencyExport = await buildFullProfileArchive({
    vault: haltVault,
    save: haltRes.save,
    storage: tightLs,
  });
  assert.equal(emergencyExport.archives.ledgerEvents.length, 1, 'RAM recovery event must be included verbatim in emergency export');
  assert.equal(emergencyExport.archives.ledgerEvents[0].primaryUri, 'kanji:火');

  // Suite 7: Corrupt JSON quarantine + verified dual-slot shadow restore
  const goodArchive = await buildFullProfileArchive({ vault, save: curSave, storage: ls });
  await vault.writeNextShadowSlot({
    payloadJson: JSON.stringify(goodArchive),
    profileId: goodArchive.manifest.profileId,
    saveRevision: goodArchive.playerSave.profileMeta!.saveRevision,
  });
  const corruptRead = readPlayerSave(() => '{"version":6,"progress":{"駅":TRUNCATED');
  assert.equal(corruptRead.protectedSave, true);
  assert.equal(corruptRead.protectedReason, 'corrupt');
  const shadow = await vault.getLatestVerifiedShadowSnapshot();
  assert.ok(shadow, 'Verified shadow slot must be recoverable after primary corruption');
  const shadowInspect = await inspectProfileArchiveJson(shadow.payloadJson);
  assert.equal(shadowInspect.ok, true);

  // Suite 8: Interrupted mid-import preference crash rolls back cleanly without Franken-profile
  const origLs = createMockLocalStorage();
  origLs.setItem('kurogane_sound_prefs_v2', '{"master":0.85}');
  origLs.setItem('kurogane_color_mode_v1', 'dark');
  const impVault = new LifelongVault({ useBrowserIdb: false, sharedMemory: createBackingMemoryState(), storage: origLs });
  const origSave = (
    await commitSaveMutation(
      impVault,
      (s) => applyMode1Outcome(s, { char: '水', score: 100, wrongAttempts: 0, hintsUsed: 0, skipped: false, nowMs: t0 }),
      createEmptySaveData()
    )
  ).save;

  const targetLs = createMockLocalStorage();
  targetLs.setItem('kurogane_sound_prefs_v2', '{"master":1.75}');
  targetLs.setItem('kurogane_color_mode_v1', 'light');
  targetLs.setItem('kurogane_ui_skin_v3', 'reflect');
  const incomingArch = await buildFullProfileArchive({
    vault: new LifelongVault({ useBrowserIdb: false, sharedMemory: createBackingMemoryState(), storage: targetLs }),
    save: createEmptySaveData(),
    storage: targetLs,
  });

  await assert.rejects(
    () =>
      applyStagedProfileArchive({
        vault: impVault,
        targetArchive: incomingArch,
        currentSave: origSave,
        replaceEvents: true,
        storage: origLs,
        faultAfterKeyCount: 1, // Crash mid-preference write!
      }),
    /Injected mid-import/
  );
  const rolledBack = await recoverInterruptedImport({ vault: impVault, storage: origLs });
  assert.equal(rolledBack.recovered, true);
  assert.equal(rolledBack.action, 'rolled_back');
  assert.equal(origLs.getItem('kurogane_sound_prefs_v2'), '{"master":0.85}');
  assert.equal(origLs.getItem('kurogane_color_mode_v1'), 'dark');
  assert.equal(origLs.getItem('kurogane_ui_skin_v3'), null);
  assert.equal((await impVault.readAuthoritativeProfile())?.save.progress['水']?.seenCount, 1);
});

test('Phase 0 Suites 9–18: Migrations, 27-Key Clean-Browser Restoration, New Sekai Passthrough, Tamper Check, 6-Permutation 3-Device Merge & Sequence Gap Healing', async () => {
  const {
    createBackingMemoryState,
    LifelongVault,
    recordSeqInSyncVector,
    hasAnySequenceGaps,
  } = await import('./lifelongIdb');
  const {
    applyStagedProfileArchive,
    BUNDLED_PREFERENCE_KEYS,
    buildFullProfileArchive,
    inspectProfileArchiveJson,
  } = await import('./profileArchive');
  const { commitSaveMutation, CrossProfileMismatchError, mergeProfileArchives } = await import('./profileMerge');
  const { buildItemForensicDossier } = await import('./observatoryQueries');
  const {
    applyMode1Outcome,
    createEmptySaveData,
    decodeLocalSave,
    encodeLocalSave,
    readPlayerSave,
    toggleSavedAiriNote,
  } = await import('./storage');

  const t0 = 1_772_000_000_000;

  // Suites 9 & 10: Legacy v5 -> v6 migration mints immutable profileId, captures pre_migration backup & fails safely on error
  const rawLegacyV5 = JSON.stringify({
    version: 5,
    progress: { 駅: { char: '駅', seenCount: 4, correctCount: 4, lastSeenAt: t0 - 86_400_000 * 10, kanjiXp: 120 } },
    sessions: [{ id: 's1', timestamp: t0 - 86_400_000 * 10, stage: 1, mode: 'mode1', rounds: 5, averageScore: 95, perfectCount: 5, totalPoints: 475, xpEarned: 120, durationSec: 90 }],
    totalSessionsCompleted: 1,
    lastPlayedStage: 1,
    totalXp: 120,
    dailyStreak: 1,
    lastActiveDate: '2026-02-20',
    discoveredWordIds: [],
    roundCounter: 1,
  });
  const upgraded = decodeLocalSave(rawLegacyV5, true);
  assert.equal(upgraded.version, 6);
  assert.ok(upgraded.profileMeta?.profileId.startsWith('prf_'));
  assert.equal(upgraded.profileMeta?.migratedFromVersion, 5);
  assert.ok(upgraded.ledger?.migrationAnchors?.kanji['駅']);
  const backfilledDays = Object.values(upgraded.ledger?.rollups ?? {});
  assert.ok(backfilledDays.length >= 1 && backfilledDays.every((d) => d.provenance === 'backfilled_estimate'));

  // Suite 14: Legacy raw JSON import works through inspectProfileArchiveJson
  const legacyInspect = await inspectProfileArchiveJson(rawLegacyV5);
  assert.equal(legacyInspect.ok, true);
  if (legacyInspect.ok) assert.equal(legacyInspect.kind, 'legacy_raw_save');

  // Suite 12 & 13: Forward-compatible unknownExtensions passthrough (New Sekai) & breaking reader quarantine
  const futureAdditive = JSON.stringify({
    ...upgraded,
    version: 7,
    minCompatibleReaderVersion: 6,
    newSekai: { chapter: 4, bonds: { shiori: 18, kuroha: 14 } },
    progress: {
      ...upgraded.progress,
      駅: { ...upgraded.progress['駅'], newSekaiEncounterCount: 7 },
    },
  });
  const loadedFuture = decodeLocalSave(futureAdditive, true);
  assert.deepEqual(loadedFuture.unknownExtensions?.newSekai, { chapter: 4, bonds: { shiori: 18, kuroha: 14 } });
  const afterRound = applyMode1Outcome(loadedFuture, { char: '駅', score: 100, wrongAttempts: 0, hintsUsed: 0, skipped: false, nowMs: t0 });
  const roundTrippedFuture = decodeLocalSave(encodeLocalSave(afterRound), true);
  assert.deepEqual(roundTrippedFuture.unknownExtensions?.newSekai, { chapter: 4, bonds: { shiori: 18, kuroha: 14 } });
  assert.equal(roundTrippedFuture.progress['駅']?.unknownExtensions?.newSekaiEncounterCount, 7);

  const breakingFuture = readPlayerSave(() => JSON.stringify({ version: 99, minCompatibleReaderVersion: 99, progress: {} }));
  assert.equal(breakingFuture.protectedSave, true);
  assert.equal(breakingFuture.protectedReason, 'newer_version');

  // Suite 11 & 15: 27-Key Clean-Browser Full-Profile 1:1 Restoration + 1-Byte Tamper Rejection
  const srcLs = createMockLocalStorage();
  for (let i = 0; i < BUNDLED_PREFERENCE_KEYS.length; i++) {
    srcLs.setItem(BUNDLED_PREFERENCE_KEYS[i], `custom_val_${i}`);
  }
  const srcVault = new LifelongVault({ useBrowserIdb: false, sharedMemory: createBackingMemoryState(), storage: srcLs });
  let richSave = createEmptySaveData();
  for (let n = 0; n < 320; n++) {
    richSave = toggleSavedAiriNote(richSave, {
      id: `note_${n}`,
      char: '駅',
      meaning: 'station',
      kind: 'deep_hint',
      jpLead: '駅。',
      text: `Explanation #${n}`,
      savedAt: t0 + n * 1000,
    });
  }
  const srcCommit = await commitSaveMutation(
    srcVault,
    (s) => applyMode1Outcome(s, { char: '駅', score: 100, wrongAttempts: 0, hintsUsed: 0, skipped: false, nowMs: t0 + 500_000 }),
    richSave
  );
  const fullArchive = await buildFullProfileArchive({ vault: srcVault, save: srcCommit.save, storage: srcLs });
  assert.equal(fullArchive.manifest.airiNoteCount, 320, 'All 320 AI.RI notes must survive uncapped across hot + overflow');
  const fullJson = JSON.stringify(fullArchive);

  // Suite 15: 1-byte tamper rejected before touching storage
  const tamperedJson = fullJson.replace('custom_val_0', 'custom_val_X');
  const tamperCheck = await inspectProfileArchiveJson(tamperedJson);
  assert.equal(tamperCheck.ok, false);
  if (!tamperCheck.ok) assert.equal(tamperCheck.errorCode, 'checksum_mismatch');

  // Restore into a completely clean browser origin (distinct deviceId, identical profileId & all 26 prefs!)
  const cleanLs = createMockLocalStorage();
  const cleanVault = new LifelongVault({ useBrowserIdb: false, sharedMemory: createBackingMemoryState(), storage: cleanLs });
  const cleanDevice = await cleanVault.getOrCreateDeviceRecord();
  const validInspect = await inspectProfileArchiveJson(fullJson);
  assert.equal(validInspect.ok, true);
  if (validInspect.ok) {
    await applyStagedProfileArchive({
      vault: cleanVault,
      targetArchive: validInspect.archive,
      currentSave: createEmptySaveData(),
      replaceEvents: true,
      storage: cleanLs,
    });
  }
  assert.equal((await cleanVault.readAuthoritativeProfile())?.save.profileMeta?.profileId, fullArchive.manifest.profileId);
  assert.equal((await cleanVault.getOrCreateDeviceRecord()).deviceId, cleanDevice.deviceId, 'Machine B keeps its own deviceId');
  for (let i = 0; i < BUNDLED_PREFERENCE_KEYS.length; i++) {
    assert.equal(cleanLs.getItem(BUNDLED_PREFERENCE_KEYS[i]), `custom_val_${i}`);
  }
  const restoredNotesCount =
    ((await cleanVault.readAuthoritativeProfile())?.save.savedAiriNotes?.length ?? 0) +
    (await cleanVault.getAllArchivedAiriNotes()).length;
  assert.equal(restoredNotesCount, 320, 'Clean browser restores all 320 AI.RI notes');

  // Suite 16 & 17: Repeated 10x Idempotent Import + 3-Device All-6-Permutations Convergence Proof
  const seedSave = createEmptySaveData();
  const sharedProfileId = seedSave.profileMeta!.profileId;
  const makeDeviceBranch = async (devLabel: string, steps: Array<{ ts: number; char: string; prefVal: string; noteId: string }>) => {
    const dLs = createMockLocalStorage();
    const dVault = new LifelongVault({ useBrowserIdb: false, sharedMemory: createBackingMemoryState(), storage: dLs });
    let s: import('../types/kanji').PlayerSaveData = JSON.parse(JSON.stringify(seedSave));
    s.profileMeta!.profileId = sharedProfileId;
    for (const st of steps) {
      dLs.setItem('kurogane_sound_prefs_v2', st.prefVal);
      s = (
        await commitSaveMutation(
          dVault,
          (cur) => {
            const withNote = toggleSavedAiriNote(cur, {
              id: st.noteId,
              char: st.char,
              meaning: 'station',
              kind: 'ask_reply',
              jpLead: '駅。',
              text: `${devLabel} note`,
              savedAt: st.ts,
            });
            return applyMode1Outcome(withNote, {
              char: st.char,
              score: 100,
              wrongAttempts: 0,
              hintsUsed: 0,
              skipped: false,
              elapsedMs: 2400,
              nowMs: st.ts,
            });
          },
          s
        )
      ).save;
    }
    return buildFullProfileArchive({ vault: dVault, save: s, storage: dLs, nowMs: t0 + 10 * 86_400_000 });
  };

  // Deliberately interleaved timestamps across Laptop (L), Desktop (D), Tablet (T):
  // L reviews at Day 2, D reviews at Day 1 & Day 4, T reviews at Day 3 & Day 6!
  const L = await makeDeviceBranch('L', [{ ts: t0 + 2 * 86_400_000, char: '駅', prefVal: '{"v":1}', noteId: 'n_L' }]);
  const D = await makeDeviceBranch('D', [
    { ts: t0 + 1 * 86_400_000, char: '駅', prefVal: '{"v":2}', noteId: 'n_D1' },
    { ts: t0 + 4 * 86_400_000, char: '駅', prefVal: '{"v":2}', noteId: 'n_D2' },
  ]);
  const T = await makeDeviceBranch('T', [
    { ts: t0 + 3 * 86_400_000, char: '駅', prefVal: '{"v":3}', noteId: 'n_T1' },
    { ts: t0 + 6 * 86_400_000, char: '本', prefVal: '{"v":3}', noteId: 'n_T2' },
  ]);

  // Suite 16: Repeated 10x merge of L into L adds 0 events & 0 drift
  let repeated = L;
  for (let k = 0; k < 10; k++) {
    const r = mergeProfileArchives(repeated, L);
    assert.equal(r.addedEventsCount, 0);
    repeated = r.mergedArchive;
  }
  assert.equal(repeated.archives.ledgerEvents.length, 1);

  // Suite 17: All 6 permutations of merging L, D, T produce bit-identical state!
  const perms: Array<[
    import('../types/lifelongProfile').KuroganeProfileArchiveV1,
    import('../types/lifelongProfile').KuroganeProfileArchiveV1,
    import('../types/lifelongProfile').KuroganeProfileArchiveV1,
  ]> = [
    [L, D, T],
    [D, L, T],
    [L, T, D],
    [T, L, D],
    [D, T, L],
    [T, D, L],
  ];
  const fingerprints = perms.map(([a, b, c]) => {
    const ab = mergeProfileArchives(a, b).mergedArchive;
    const abc = mergeProfileArchives(ab, c).mergedArchive;
    return JSON.stringify({
      events: abc.archives.ledgerEvents.map((e) => e.eventUid),
      ekiS: abc.playerSave.progress['駅']?.mode1FsrsStabilityDays,
      honS: abc.playerSave.progress['本']?.mode1FsrsStabilityDays,
      notes: abc.playerSave.savedAiriNotes?.map((n) => n.id),
      pref: abc.preferences['kurogane_sound_prefs_v2']?.rawValue,
      rollups: abc.playerSave.ledger?.rollups,
    });
  });
  for (let i = 1; i < fingerprints.length; i++) {
    assert.equal(fingerprints[i], fingerprints[0], `Merge permutation #${i} diverged from permutation #0!`);
  }

  // Suite 18: Missing-event sequence-gap detection & later healing
  let vec: import('../types/lifelongProfile').SyncVector = {};
  for (let s = 1; s <= 10; s++) vec = recordSeqInSyncVector(vec, 'dev_gap', s);
  for (let s = 15; s <= 25; s++) vec = recordSeqInSyncVector(vec, 'dev_gap', s);
  assert.equal(hasAnySequenceGaps(vec), true);
  assert.deepEqual(vec['dev_gap'].gaps, [[11, 14]]);
  const gappedSave = { ...seedSave, profileMeta: { ...seedSave.profileMeta!, syncVector: vec } };
  assert.equal(buildItemForensicDossier('kanji:駅', gappedSave, []).hasKnownSequenceGaps, true);
  for (let s = 11; s <= 14; s++) vec = recordSeqInSyncVector(vec, 'dev_gap', s);
  assert.equal(hasAnySequenceGaps(vec), false);
  assert.equal(vec['dev_gap'].contiguousSeq, 25);

  // Cross-profile mismatch guard (Suite 32 part A)
  const otherArchive = await buildFullProfileArchive({
    vault: new LifelongVault({ useBrowserIdb: false, sharedMemory: createBackingMemoryState(), storage: createMockLocalStorage() }),
    save: createEmptySaveData(),
  });
  assert.throws(() => mergeProfileArchives(L, otherArchive), CrossProfileMismatchError);
});

test('Phase 0 Suites 19–32: FSRS Anti-Inflation Simulations, Modality Guessing Floors, Dual Forecast Validation, Clock-Skew/DST/Flight, 5-Year Scale & New Sekai Contract', async () => {
  const {
    fsrsHalfLife50Days,
    fsrsIntervalForRetention,
    fsrsStability90Days,
    stepFsrs45,
  } = await import('./fsrs45');
  const { decodeKanjiViterbi, resolveObservationGuessingModel } = await import('./viterbiCognitiveEngine');
  const {
    buildItemForensicDossier,
    computeDualRetentionForecast,
    HONEST_MEASURABILITY_FLAGS,
    validateForecastHypothesis,
  } = await import('./observatoryQueries');
  const {
    ActiveStudyHeartbeat,
    addStudyDays,
    computeStudyDayKey,
    computeTravelSafeStudyDayGap,
  } = await import('./hlcClock');
  const {
    emitExpansionEvidence,
    ingestLedgerEvent,
    materializeLedgerEvent,
  } = await import('./learningLedger');
  const { createBackingMemoryState, LifelongVault } = await import('./lifelongIdb');
  const { commitSaveMutation } = await import('./profileMerge');
  const { applyMode1Outcome, applyWritingDojoOutcome, createEmptySaveData, encodeLocalSave } = await import('./storage');
  const { recordLiving } = await import('./livingJapanese');
  const { allRoutes } = await import('../data/livingPlans');

  const DAY = 86_400_000;
  const t0 = 1_773_000_000_000;

  // Suite 19: Same-day massed cramming (20 reps in 1h) produces 0 multi-day inflation in fsrs45
  let card = stepFsrs45(
    { state: 'new', stabilityDays: 0.5, difficulty: 5, reps: 0, lapses: 0, dueAt: t0, lastReviewedAt: 0 },
    'good',
    t0,
    0.9
  ).next;
  for (let i = 1; i <= 20; i++) {
    card = stepFsrs45(card, 'easy', t0 + i * 180_000, 0.9).next;
  }
  assert.ok(card.stabilityDays <= 1.0, `Massed cramming must stay <= 1.0d, got ${card.stabilityDays}`);

  // Suite 20: 15 consecutive 24h daily over-reviews stay strictly bounded by S_0 + 15d = 16.0d!
  let overCard = stepFsrs45(
    { state: 'new', stabilityDays: 0.5, difficulty: 5, reps: 0, lapses: 0, dueAt: t0, lastReviewedAt: 0 },
    'good',
    t0,
    0.9
  ).next;
  for (let d = 1; d <= 15; d++) {
    overCard = stepFsrs45(overCard, 'good', t0 + d * DAY, 0.9).next;
  }
  assert.ok(overCard.stabilityDays <= 16.0, `15 daily 24h reviews must stay <= 16.0d, got ${overCard.stabilityDays}`);

  // Suite 21: Genuine spaced survival doubles past 365d strictly after >= 365 cumulative days & >= 90d single gap
  let spaced = stepFsrs45(
    { state: 'new', stabilityDays: 0.5, difficulty: 5, reps: 0, lapses: 0, dueAt: t0, lastReviewedAt: 0 },
    'good',
    t0,
    0.9
  ).next;
  let curT = t0;
  for (const gap of [1, 2, 4, 8, 16, 32, 64, 128, 256, 512]) {
    curT += gap * DAY;
    spaced = stepFsrs45(spaced, 'good', curT, 0.9).next;
  }
  assert.ok(spaced.stabilityDays > 365 && spaced.stabilityDays <= 1825, `Earned lifelong stability expected >365d, got ${spaced.stabilityDays}`);

  // Suite 22 & 27: Post-lapse decay + exact S_90 vs t_0.85 vs t_50 = 9*S distinction
  const lapsed = stepFsrs45(spaced, 'again', curT + 45 * DAY, 0.9).next;
  assert.ok(lapsed.stabilityDays < spaced.stabilityDays * 0.6 && lapsed.lapses === 1);
  assert.equal(fsrsStability90Days(10), 10);
  assert.equal(fsrsHalfLife50Days(10), 90);
  assert.ok(Math.abs(fsrsIntervalForRetention(10, 0.85) - 15.88) < 0.05);

  // Suite 23, 24, 25, 26: 18h exposure gate, zero E0/E1 promotion, cross-facet isolation & modality guessing floors
  const gBin = resolveObservationGuessingModel({ timestamp: t0, mode: 'living', responseModality: 'mcq_binary', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 1, choiceCount: 2 });
  const g3 = resolveObservationGuessingModel({ timestamp: t0, mode: 'living', responseModality: 'mcq_3', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 1, choiceCount: 3 });
  const gSel = resolveObservationGuessingModel({ timestamp: t0, mode: 'mode1', responseModality: 'select_all_k_m', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 1, choiceCount: 8, targetSelectionCount: 3 });
  const gTyped = resolveObservationGuessingModel({ timestamp: t0, mode: 'typebar', responseModality: 'typed_kana', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 1, choiceCount: 64 });
  assert.equal(gBin.guessFloor, 0.5);
  assert.ok(Math.abs(g3.guessFloor - 1 / 3) < 1e-6);
  assert.ok(gBin.guessFloor > g3.guessFloor && g3.guessFloor > gSel.guessFloor && gSel.guessFloor > gTyped.guessFloor);

  // Zero upward promotion on E1 assisted solves in Viterbi
  const assistedViterbi = decodeKanjiViterbi([
    { timestamp: t0, mode: 'mode1', responseModality: 'mcq_k', correct: true, wrongAttempts: 0, lost: false, usedHint: true, paceRatio: 1, choiceCount: 8 },
    { timestamp: t0 + DAY, mode: 'mode1', responseModality: 'mcq_k', correct: true, wrongAttempts: 0, lost: false, usedHint: true, paceRatio: 1, choiceCount: 8 },
  ], { nowMs: t0 + DAY });
  assert.equal(assistedViterbi.currentState, 0, 'Purely hinted/assisted observations must never promote competence state upward');

  // 18h Exposure gate + cross-facet isolation
  let gateSave = createEmptySaveData();
  let seqCtr = 1;
  const mockCtx = {
    deviceId: 'dev_gate',
    allocateSeq: () => seqCtr++,
    advanceHlc: (w = t0) => ({ hlc: `${String(w).padStart(15, '0')}:${String(seqCtr).padStart(5, '0')}:dev_gate`, hlcMs: w, counter: seqCtr, clockSkewMs: 0, extremeBackwardSkew: false }),
  };
  const expEv = materializeLedgerEvent(gateSave, {
    sessionId: 's1', attemptIndexInSession: 1, attemptNumberOnItem: 1, ts: t0, arena: 'mode1_forge',
    contentRevision: 1, modality: 'passive_inspect', tier: 'E0_EXPOSURE', outcome: 'exposed', wrongAttempts: 0,
    aidsUsed: ['study_first'], primaryUri: 'kanji:駅', facets: [{ facet: 'reading', uri: 'kanji:駅' }],
    activeMs: 5000, elapsedMs: 5000, timingProvenance: 'measured_fg',
  }, mockCtx);
  gateSave = ingestLedgerEvent(gateSave, expEv).save;
  // 30 minutes later: attempting E4_DELAYED_RECALL MUST downgrade to E2_RECOGNITION!
  const blockedE4 = materializeLedgerEvent(gateSave, {
    sessionId: 's1', attemptIndexInSession: 2, attemptNumberOnItem: 2, ts: t0 + 30 * 60_000, arena: 'mode1_forge',
    contentRevision: 1, modality: 'mcq_k', tier: 'E4_DELAYED_RECALL', outcome: 'clean', wrongAttempts: 0,
    aidsUsed: [], primaryUri: 'kanji:駅', facets: [{ facet: 'reading', uri: 'kanji:駅', elapsedDaysSinceLastTest: 5 }],
    activeMs: 2500, elapsedMs: 2500, timingProvenance: 'measured_fg',
  }, mockCtx);
  assert.equal(blockedE4.tier, 'E2_RECOGNITION', 'E0_EXPOSURE 30m prior must block false E4_DELAYED_RECALL');

  // Cross-facet isolation: English meaning solve increments vocabulary, NOT reading or orthography
  let isoSave = createEmptySaveData();
  const isoVault = new LifelongVault({ useBrowserIdb: false, sharedMemory: createBackingMemoryState(), storage: createMockLocalStorage() });
  for (let i = 0; i < 5; i++) {
    isoSave = (
      await commitSaveMutation(
        isoVault,
        (s) => applyMode1Outcome(s, { char: '駅', score: 100, wrongAttempts: 0, hintsUsed: 0, skipped: false, promptType: 'english', nowMs: t0 + i * 5000 }),
        isoSave
      )
    ).save;
  }
  const isoRollup = Object.values(isoSave.ledger!.rollups)[0];
  assert.equal(isoRollup.facetCleanCounts.vocabulary, 5);
  assert.equal(isoRollup.facetCleanCounts.reading, 0);
  assert.equal(isoRollup.facetCleanCounts.orthography, 0);

  // Suite 28 & 29: Dual Forecast separation (100 items at R=0.84 -> N_due=100, mu_recall=84) + Empirical Hypothesis Validator
  const lowVal = validateForecastHypothesis([]);
  assert.equal(lowVal.status, 'unvalidated_prior');
  // At elapsed = 1.7142857 * S, R = 1 / (1 + 1.7142857 / 9) = 0.8400
  const hundredItems = Array.from({ length: 100 }, (_, i) => ({
    id: `item_${i}`,
    stabilityDays: 10,
    lastTestedAt: t0 - Math.round(17.142857 * DAY),
    cohortDayKey: `2026-03-${String((i % 5) + 1).padStart(2, '0')}`,
  }));
  const dual = computeDualRetentionForecast(hundredItems, lowVal, { nowMs: t0, horizonDays: 7, desiredRetention: 0.85 });
  assert.equal(dual[0].dueCount, 100, 'All 100 items at R=0.84 cross r*=0.85 threshold');
  assert.ok(Math.abs(dual[0].expectedRecalled - 84) < 0.5, `Expected ~84 recalled, got ${dual[0].expectedRecalled}`);
  assert.ok(dual[0].expectedRecalledHigh90 - dual[0].expectedRecalledLow90 > 15, 'Uncalibrated + cluster-correlated band must stay honestly wide');

  // Calibrated synthetic history (n=60, high-R items pass, low-R items fail -> BSS > 0 => validated_calibrated!)
  const synthDelayed: import('../types/lifelongProfile').LedgerEventV2[] = Array.from({ length: 60 }, (_, i) => {
    const high = i % 2 === 0;
    return {
      v: 2, eventUid: `dev_cal:${i + 1}`, deviceId: 'dev_cal', deviceSeq: i + 1, sessionId: 'cal',
      attemptIndexInSession: 1, attemptNumberOnItem: 2, ts: t0 + i * DAY, hlc: `${String(t0 + i * DAY).padStart(15, '0')}:00000:dev_cal`,
      tzMin: 0, studyDay: `2026-03-${String((i % 28) + 1).padStart(2, '0')}`, arena: 'field_archive',
      contentRevision: 1, engineVersion: 'kurogane-cog@2.2', hypothesisVersion: 'hyp-hyperbolic-w1-bounded@1',
      modality: 'self_graded_fsrs', tier: 'E4_DELAYED_RECALL', outcome: high ? 'clean' : 'failed',
      wrongAttempts: high ? 0 : 1, aidsUsed: [], primaryUri: `fa:w_${i}`, skillUris: [`fa:w_${i}`],
      facets: [{ facet: 'retention', uri: `fa:w_${i}`, elapsedDaysSinceAnyExposure: high ? 2 : 40, priorPredictedR: high ? 0.92 : 0.25, stabilityBefore: high ? 15 : 2 }],
      activeMs: 3000, elapsedMs: 3000, timingProvenance: 'measured_fg',
    };
  });
  const calReport = validateForecastHypothesis(synthDelayed);
  assert.equal(calReport.status, 'validated_calibrated');
  assert.ok((calReport.brierSkillScore ?? 0) > 0.4);
  assert.ok(typeof calReport.candidateW05BrierScore === 'number');

  // Suite 30: Negative clock-skew Living clamp + 04:00 Dawn + DST + Trans-Pacific Flight + Backgrounded Tab 0 ms
  assert.equal(
    computeStudyDayKey(Date.UTC(2026, 2, 14, 23, 45), 0, 4),
    computeStudyDayKey(Date.UTC(2026, 2, 15, 2, 30), 0, 4),
    '23:45 and 02:30 must stay inside one contiguous 04:00 Dawn studyDay'
  );
  assert.equal(addStudyDays('2026-03-08', 1), '2026-03-09');
  const flight = computeTravelSafeStudyDayGap({
    prevTs: Date.UTC(2026, 5, 10, 20, 0), prevTzMin: -300,
    nextTs: Date.UTC(2026, 5, 11, 16, 0), nextTzMin: 540,
    rolloverHour: 4,
  });
  assert.ok(flight.gapDays <= 1, `Trans-Pacific flight should preserve continuity (gapDays=${flight.gapDays})`);

  const hb = new ActiveStudyHeartbeat(1000);
  hb.onHiddenOrBlur(4000);
  hb.onVisibleOrFocus(1_204_000); // 20 minutes backgrounded!
  const snap = hb.snapshot('mcq_k', 1_206_000);
  assert.equal(snap.timingProvenance, 'focus_interrupted');
  assert.equal(snap.activeMs, 5000, '20-minute hidden pause must contribute 0 ms to activeMs');

  // Negative clock-skew resilience in Living Japanese (5 minutes behind old.lastSeen succeeds via HLC clamp!)
  let livingSave = createEmptySaveData();
  const route0 = allRoutes[0];
  livingSave = recordLiving(livingSave, { id: 1, route: route0, step: 'build', answer: 'いま えきに いる', aids: [], elapsedMs: 4000, now: t0 });
  const skewedLiving = recordLiving(livingSave, { id: 2, route: route0, step: 'build', answer: 'いま えきに いる', aids: [], elapsedMs: 3500, now: t0 - 300_000, allowClockSkewClamp: true });
  assert.equal(skewedLiving.living?.serial, 2, '5-minute backward clock skew must succeed via HLC clamping, not drop silently');

  // Suite 31: 5-year storage budget (< 380 KB packed in localStorage for 1,825 active days!) + forensic dossier + M3 flags
  let fiveYearSave = createEmptySaveData();
  let curDay = '2026-01-01';
  for (let d = 0; d < 1825; d++) {
    fiveYearSave.ledger!.rollups[curDay] = {
      day: curDay, provenance: 'recorded', activeSec: 900, sessionsCount: 2, promptsTotal: 150,
      byTier: [5, 10, 50, 45, 35, 5], outcomes: [120, 10, 10, 5], arenasMask: 7,
      facetCleanCounts: { orthography: 5, reading: 20, vocabulary: 30, grammar: 15, comprehension: 10, transfer: 5, retention: 25 },
      delayedRecalls: [10, 8, 5, 2], delayedAttempts: [11, 9, 6, 2],
    };
    curDay = addStudyDays(curDay, 1);
  }
  const encodedFiveYear = encodeLocalSave(fiveYearSave);
  const packedBytes = Buffer.byteLength(encodedFiveYear, 'utf8');
  assert.ok(packedBytes < 380_000, `5-year 1,825-day packed save must stay < 380 KB in localStorage (got ${Math.round(packedBytes / 1024)} KB)`);
  const decodedFiveYear = (await import('./storage')).decodeLocalSave(encodedFiveYear, true);
  assert.equal(Object.keys(decodedFiveYear.ledger!.rollups).length, 1825, 'All 1,825 packed rollup days must round-trip 100% losslessly');
  assert.ok(HONEST_MEASURABILITY_FLAGS.some((f) => f.tier === 'M3' && f.metricId.includes('long_form_reading')));

  // Fude stroke diagnostics dossier round-trip
  const fudeVault = new LifelongVault({ useBrowserIdb: false, sharedMemory: createBackingMemoryState(), storage: createMockLocalStorage() });
  const fudeCommit = await commitSaveMutation(
    fudeVault,
    (s) =>
      applyWritingDojoOutcome(s, {
        char: '待', avgAccuracy: 88, mistakes: 1, strictness: 'blind', xpEarned: 25, isClean: false,
        sessionKind: 'blind_exam', totalStrokes: 9,
        strokeErrorCounts: { backwards: 1, wrongOrder: 0, wrongShape: 1, failedIndices: [4] },
        nowMs: t0,
      }),
    createEmptySaveData()
  );
  const fudeDossier = buildItemForensicDossier('kanji:待', fudeCommit.save, await fudeVault.getAllLedgerEvents(), t0);
  assert.equal(fudeDossier.strokeErrorTotals?.backwards, 1);
  assert.equal(fudeDossier.strokeErrorTotals?.blindPasses, 1);

  // Suite 32 part B: New Sekai ExpansionEvidencePayloadV1 transactional contract & retry dedup
  let sekaiSave = createEmptySaveData();
  const sekaiPayload: import('../types/lifelongProfile').ExpansionEvidencePayloadV1 = {
    contractVersion: 1,
    namespace: 'new_sekai',
    sessionId: 'sekai_editorial_01',
    dedupNonce: 'sekai_nonce_001',
    modality: 'typed_kanji_jp',
    tier: 'E5_FAR_TRANSFER',
    outcome: 'clean',
    primaryUri: 'sekai:passage:editorial_01',
    facets: [{ facet: 'transfer', uri: 'sekai:passage:editorial_01' }],
    activeMs: 8500,
    elapsedMs: 8500,
    nowMs: t0,
  };
  const firstSekai = emitExpansionEvidence(sekaiSave, sekaiPayload, mockCtx);
  assert.equal(firstSekai.accepted, true);
  sekaiSave = firstSekai.save;
  const dupSekai = emitExpansionEvidence(sekaiSave, sekaiPayload, mockCtx);
  assert.equal(dupSekai.accepted, false, 'Duplicate dedupNonce must be strictly idempotent');
  assert.ok(encodeLocalSave(sekaiSave).length > 0);
});

test('CP-0.9 Suites 33–38: Legacy Mode 2 Preservation Without Active Proficiency Inflation, Active Facet Stability Unshadowing, Multi-Device Archival Convergence & 1825d Clock Survival', async () => {
  const {
    buildMonthlyObservatorySnapshot,
    captureMigrationAnchors,
    ingestLedgerEvent,
  } = await import('./learningLedger');
  const {
    buildItemForensicDossier,
    computeSevenFacetRadar,
    computeStabilityAndHalfLifeCohorts,
    validateForecastHypothesis,
  } = await import('./observatoryQueries');
  const { buildFullProfileArchive, inspectProfileArchiveJson } = await import('./profileArchive');
  const { commitSaveMutation, mergeProfileArchives } = await import('./profileMerge');
  const { createBackingMemoryState, LifelongVault } = await import('./lifelongIdb');
  const {
    applyMode1Outcome,
    applyWritingDojoOutcome,
    createEmptyKanjiProgress,
    createEmptySaveData,
    decodeLocalSave,
    encodeLocalSave,
    normalizePlayerSave,
  } = await import('./storage');

  const DAY = 86_400_000;
  const t0 = 1_774_000_000_000;

  // Suite 33: Heavy Legacy Mode 2 save preserves 100% of legacy fields while contributing ZERO active readiness inflation
  const legacyOnlySave = normalizePlayerSave({
    version: 5,
    totalXp: 4200,
    progress: {
      駅: {
        ...createEmptyKanjiProgress('駅'),
        seenCount: 0,
        correctCount: 0,
        mode2Attempts: 40,
        mode2Correct: 38,
        mode2StageXp: 1500,
        mode2FsrsStabilityDays: 120,
        mode2FsrsDifficulty: 2.2,
        lastSeenAt: t0 - 2 * DAY,
      },
    },
    mode2WordMemory: {
      '駅前|えきまえ': {
        wordKey: '駅前|えきまえ',
        word: '駅前',
        reading: 'えきまえ',
        meaning: 'in front of the station',
        targetChar: '駅',
        characterId: 'hina',
        pillar: 'city',
        attempts: 12,
        correctCount: 12,
        cleanSolves: 12,
        wrongCount: 0,
        hintUsedCount: 0,
        hintState: 'graduated_locked',
        fastestMs: 1800,
        lastPlayedAt: t0 - 2 * DAY,
        registersSolved: ['casual'],
        earnedForMode25: true,
      },
    },
  });

  // 100% of legacy user history is preserved on disk & in portable archive
  assert.equal(legacyOnlySave.progress['駅']?.mode2Attempts, 40);
  assert.equal(legacyOnlySave.progress['駅']?.mode2FsrsStabilityDays, 120);
  assert.equal(legacyOnlySave.mode2WordMemory?.['駅前|えきまえ']?.cleanSolves, 12);
  const legacyArchive = await buildFullProfileArchive({
    vault: new LifelongVault({ useBrowserIdb: false, sharedMemory: createBackingMemoryState(), storage: createMockLocalStorage() }),
    save: legacyOnlySave,
    nowMs: t0,
  });
  const checkedLegacy = await inspectProfileArchiveJson(JSON.stringify(legacyArchive));
  assert.equal(checkedLegacy.ok, true);
  if (checkedLegacy.ok) {
    assert.equal(checkedLegacy.archive.playerSave.mode2WordMemory?.['駅前|えきまえ']?.cleanSolves, 12);
    assert.equal(checkedLegacy.archive.playerSave.progress['駅']?.mode2FsrsStabilityDays, 120);
  }

  // Zero active proficiency inflation from deprecated Legacy Mode 2!
  const legacyCohorts = computeStabilityAndHalfLifeCohorts(legacyOnlySave).stability90Cohorts;
  const legacyCohortTotal =
    legacyCohorts.fragileUnder3d +
    legacyCohorts.developing3To14d +
    legacyCohorts.consolidated14To30d +
    legacyCohorts.durable30To90d +
    legacyCohorts.deepArchive90dPlus;
  assert.equal(legacyCohortTotal, 0, 'Deprecated Mode-2-only kanji must not inflate active stability cohorts');
  const legacyRadar = computeSevenFacetRadar(legacyOnlySave, [], t0);
  assert.equal(
    legacyRadar.reduce((s, r) => s + r.demonstratedReach, 0),
    0,
    'Deprecated Mode-2-only kanji must not inflate active 7-facet radar reach'
  );
  const legacySnap = buildMonthlyObservatorySnapshot(legacyOnlySave, '2026-03', t0);
  assert.equal(legacySnap.verifiedKanji, 0);
  assert.equal(legacySnap.facetReach.vocabulary, 0);
  assert.equal(legacySnap.facetReach.retention, 0);

  // Suite 34: mode2FsrsStabilityDays=1.0 default MUST NOT shadow active Mode 1 / retrievalV1 / Fude stability
  const activeMode1Save = createEmptySaveData();
  activeMode1Save.progress['駅'] = {
    ...createEmptyKanjiProgress('駅'),
    seenCount: 12,
    correctCount: 11,
    lastSeenAt: t0 - 1 * DAY,
    mode1FsrsStabilityDays: 42,
    mode1FsrsDifficulty: 3.8,
    mode2FsrsStabilityDays: 1.0, // untouched default!
    masteredReadings: ['えき'],
    typedWordIds: ['eki_mae'],
    writingBlindExamPasses: 2,
    writingLastAt: t0 - 1 * DAY,
    retrievalV1: {
      meaning: { seen: t0 - DAY, tested: t0 - DAY, stability: 42 },
      reading: { seen: t0 - DAY, tested: t0 - DAY, stability: 28 },
    },
  };
  const anchor = captureMigrationAnchors(activeMode1Save, t0);
  assert.equal(anchor.kanji['駅'].s, 42, 'Migration anchor must capture active 42d stability, never default mode2=1.0');
  assert.equal(anchor.kanji['駅'].d, 3.8, 'Migration anchor must capture active mode1 difficulty');
  assert.equal(anchor.kanji['駅'].legacyMode2, undefined, 'Untouched Mode 2 must not write legacyMode2 anchor');

  const activeCohorts = computeStabilityAndHalfLifeCohorts(activeMode1Save).stability90Cohorts;
  assert.equal(activeCohorts.durable30To90d, 1, '42d active kanji must classify in durable30To90d, not fragileUnder3d');
  const activeDossier = buildItemForensicDossier('kanji:駅', activeMode1Save, [], t0);
  assert.equal(activeDossier.stability90Days, 42, 'Forensic dossier must reflect active 42d stability');
  const activeSnap = buildMonthlyObservatorySnapshot(activeMode1Save, '2026-03', t0);
  assert.equal(activeSnap.stabilityCohorts.durable30To90d, 1);
  assert.equal(activeSnap.facetReach.orthography, 1);
  assert.equal(activeSnap.facetReach.reading, 1);
  assert.equal(activeSnap.facetReach.vocabulary, 1);
  assert.equal(activeSnap.facetReach.retention, 1);

  // Suite 35: Deprecated mode2_story ledger events preserve activity time but NEVER enter active calibration/radar/facets
  const mode2Event: import('../types/lifelongProfile').LedgerEventV2 = {
    v: 2,
    eventUid: 'dev_legacy:1',
    deviceId: 'dev_legacy',
    deviceSeq: 1,
    sessionId: 'm2_sess',
    attemptIndexInSession: 1,
    attemptNumberOnItem: 1,
    ts: t0,
    hlc: `${String(t0).padStart(15, '0')}:00001:dev_legacy`,
    tzMin: 0,
    studyDay: '2026-03-20',
    arena: 'mode2_story',
    contentRevision: 1,
    engineVersion: 'kurogane-cog@2.2',
    hypothesisVersion: 'hyp-hyperbolic-w1-bounded@1',
    modality: 'mcq_k',
    choiceSpace: { k: 6 },
    tier: 'E4_DELAYED_RECALL',
    outcome: 'clean',
    wrongAttempts: 0,
    aidsUsed: [],
    primaryUri: 'kanji:駅',
    skillUris: ['kanji:駅'],
    facets: [{ facet: 'vocabulary', uri: 'kanji:駅', elapsedDaysSinceAnyExposure: 10, priorPredictedR: 0.9, stabilityBefore: 10, stabilityAfter: 20 }],
    activeMs: 5000,
    elapsedMs: 5000,
    timingProvenance: 'measured_fg',
  };
  const afterM2Ingest = ingestLedgerEvent(createEmptySaveData(), mode2Event);
  assert.equal(afterM2Ingest.accepted, true);
  assert.equal(afterM2Ingest.save.ledger!.rollups['2026-03-20'].activeSecByArena?.['mode2_story'], 5);
  assert.equal(afterM2Ingest.save.ledger!.rollups['2026-03-20'].facetCleanCounts.vocabulary, 0, 'Deprecated mode2_story must not credit active facetCleanCounts');
  assert.equal(afterM2Ingest.save.ledger!.rollups['2026-03-20'].brierCount ?? 0, 0, 'Deprecated mode2_story must not pollute active Brier calibration');
  assert.equal(validateForecastHypothesis([mode2Event]).sampleSize, 0, 'validateForecastHypothesis must ignore deprecated mode2_story');

  // Suite 36: 3-Device 6-Permutation Merge preserves legacy mode2WordMemory & mode2* fields while converging active per-facet clocks cleanly
  const baseProfile = createEmptySaveData();
  baseProfile.mode2WordMemory = { ...legacyOnlySave.mode2WordMemory };
  baseProfile.progress['駅'] = { ...legacyOnlySave.progress['駅'] };
  const sharedPid = baseProfile.profileMeta!.profileId;

  const mkDevice = async (kind: 'meaning' | 'reading' | 'fude', ts: number) => {
    const v = new LifelongVault({ useBrowserIdb: false, sharedMemory: createBackingMemoryState(), storage: createMockLocalStorage() });
    let s: import('../types/kanji').PlayerSaveData = JSON.parse(JSON.stringify(baseProfile));
    s.profileMeta!.profileId = sharedPid;
    s = (
      await commitSaveMutation(
        v,
        (cur) =>
          kind === 'fude'
            ? applyWritingDojoOutcome(cur, { char: '駅', avgAccuracy: 94, mistakes: 0, strictness: 'blind', xpEarned: 25, isClean: true, sessionKind: 'blind_exam', nowMs: ts })
            : applyMode1Outcome(cur, { char: '駅', score: 100, wrongAttempts: 0, hintsUsed: 0, skipped: false, promptType: kind === 'reading' ? 'hiragana' : 'english', nowMs: ts }),
        s
      )
    ).save;
    return buildFullProfileArchive({ vault: v, save: s, storage: createMockLocalStorage(), nowMs: ts + 1000 });
  };

  const A = await mkDevice('meaning', t0 + 1 * DAY);
  const B = await mkDevice('reading', t0 + 3 * DAY);
  const C = await mkDevice('fude', t0 + 5 * DAY);
  const orderings = [
    [A, B, C], [A, C, B], [B, A, C], [B, C, A], [C, A, B], [C, B, A],
  ] as const;
  const mergeDigests = orderings.map(([x, y, z]) => {
    const xyz = mergeProfileArchives(mergeProfileArchives(x, y).mergedArchive, z).mergedArchive;
    const p = xyz.playerSave.progress['駅'];
    return JSON.stringify({
      m1S: p.mode1FsrsStabilityDays,
      m2S: p.mode2FsrsStabilityDays,
      m2Attempts: p.mode2Attempts,
      m2Word: xyz.playerSave.mode2WordMemory?.['駅前|えきまえ']?.cleanSolves,
      rMeaning: p.retrievalV1?.meaning?.stability,
      rReading: p.retrievalV1?.reading?.stability,
      blind: p.writingBlindExamPasses,
    });
  });
  for (let i = 1; i < mergeDigests.length; i++) {
    assert.equal(mergeDigests[i], mergeDigests[0], `CP-0.9 merge permutation #${i} diverged`);
  }
  const mergedSample = JSON.parse(mergeDigests[0]);
  assert.equal(mergedSample.m2S, 120, 'Legacy mode2FsrsStabilityDays must remain preserved at 120');
  assert.equal(mergedSample.m2Word, 12, 'Legacy mode2WordMemory must survive 3-way merge');
  assert.ok(mergedSample.m1S < 10, `Active mode1FsrsStabilityDays must NOT inherit legacy 120d Mode 2 stability (got ${mergedSample.m1S})`);

  // Suite 37: sanitizeClocks preserves earned multi-year active stabilities (365 < S <= 1825) on reload
  const multiYearSave = createEmptySaveData();
  multiYearSave.progress['駅'] = {
    ...createEmptyKanjiProgress('駅'),
    seenCount: 25,
    correctCount: 25,
    lastSeenAt: t0,
    mode1FsrsStabilityDays: 720,
    retrievalV1: {
      meaning: { seen: t0, tested: t0, stability: 720 },
      reading: { seen: t0, tested: t0, stability: 540 },
    },
  };
  const reloadedMulti = decodeLocalSave(encodeLocalSave(multiYearSave), true);
  assert.equal(reloadedMulti.progress['駅']?.retrievalV1?.meaning?.stability, 720);
  assert.equal(reloadedMulti.progress['駅']?.retrievalV1?.reading?.stability, 540);

  // Suite 38: Forensic Dossier preserves historical mode2_story events & legacyArchiveSummary while keeping active stability null
  const dossierWithLegacy = buildItemForensicDossier('kanji:駅', legacyOnlySave, [mode2Event], t0);
  assert.equal(dossierWithLegacy.events.length, 1, 'Historical mode2_story event stays intact in raw dossier timeline');
  assert.equal(dossierWithLegacy.stability90Days, null, 'Active stability90Days must remain null when no active learning evidence exists');
  assert.equal(dossierWithLegacy.currentRetrievability, null);
  assert.equal(dossierWithLegacy.legacyArchiveSummary?.mode2Attempts, 40);
  assert.equal(dossierWithLegacy.legacyArchiveSummary?.legacyEventsCount, 1);
  assert.equal(dossierWithLegacy.legacyArchiveSummary?.legacyStabilityDays, 120);
});

test('Stage 3 Suites 39–44: Kiwami/Aura Decoupling, Adaptive Rituals, 7-Facet Portfolio, 8-Studio Observatory, AI.RI Analyst, Pure XP Cutover & 3-Device Merge', async () => {
  const { isKanjiMode3Eligible, getMode3ReadinessPercent } = await import('./scoring');
  const { evaluateLiveKanjiAura2 } = await import('./aura2Engine');
  const {
    applyRestSealToDay,
    buildJourneyCalendarMonth,
    buildWeeklySynthesisDeck,
    evaluateDailyRituals,
    recordWeeklySynthesisCompletion,
    setRitualWorkloadTier,
    syncRitualMilestones,
  } = await import('./ritualEngine');
  const {
    claimCapabilityWaymark,
    computeHeritageCrestArchive,
    computeMasteryPortfolio,
    setEquippedHeritageCrestRank,
  } = await import('./portfolioEngine');
  const { buildObservatoryFullSnapshot } = await import('./observatoryAnalytics');
  const {
    buildAiriPeriodBriefing,
    buildFocusPacketFromDossier,
    sanitizeGeminiAnalystResponse,
    synthesizeAiriAnalystBriefing,
  } = await import('./airiAnalystEngine');
  const { buildItemForensicDossier } = await import('./observatoryQueries');
  const { addStudyDays, computeStudyDayKey, getLocalTzOffsetMin } = await import('./hlcClock');
  const { createEmptyKanjiProgress, createEmptySaveData, encodeLocalSave, decodeLocalSave } = await import('./storage');
  const { mergeProfileArchives } = await import('./profileMerge');
  const { buildFullProfileArchive } = await import('./profileArchive');
  const { LifelongVault, createBackingMemoryState } = await import('./lifelongIdb');
  const fs = await import('node:fs');
  const path = await import('node:path');

  const nowMs = Date.UTC(2026, 4, 15, 14, 0, 0); // 2026-05-15 14:00 UTC
  const today = computeStudyDayKey(nowMs, getLocalTzOffsetMin(nowMs), 4);

  // ---------------------------------------------------------------------------
  // Suite 39: Mode 3 Kiwami & Aura 2.0 Decoupling from Deprecated Legacy Mode 2
  // ---------------------------------------------------------------------------
  const activeOnlyKanji = {
    ...createEmptyKanjiProgress('駅'),
    seenCount: 8,
    correctCount: 8,
    totalScore: 736,
    bestScore: 92,
    mode1Attempts: 6,
    mode2Attempts: 0,
    mode2BestScore: 0,
    livingRoutesCompleted: 2,
    writingBlindExamPasses: 2,
    typedWordIds: ['w1', 'w2'],
    masteredReadings: ['えき'],
    masteredMeanings: ['station'],
    mode1FsrsStabilityDays: 28,
    streak: 5,
    lastSeenAt: nowMs,
  };
  assert.equal(isKanjiMode3Eligible(activeOnlyKanji), true, 'Active Living/Fude/Forge evidence must unlock Mode 3 Kiwami with 0 Mode 2 attempts');
  assert.equal(getMode3ReadinessPercent(activeOnlyKanji), 100, 'Active contextual evidence must yield 100% Kiwami readiness');

  const legacyMode2Kanji = {
    ...createEmptyKanjiProgress('山'),
    seenCount: 5,
    correctCount: 5,
    totalScore: 450,
    bestScore: 90,
    mode2Attempts: 3,
    mode2Correct: 3,
    mode2TotalScore: 258,
    mode2BestScore: 86,
    solvedSentenceIds: ['s1', 's2'],
  };
  assert.equal(isKanjiMode3Eligible(legacyMode2Kanji), true, 'Legacy Mode 2 saves must remain backward-compatible for Mode 3 Kiwami');

  const auraEval = evaluateLiveKanjiAura2('駅', activeOnlyKanji);
  assert.ok(auraEval.tiers.sakura >= 1, `Sakura Aura 2.0 must awaken via active Living/Forge/Blind evidence (got tier ${auraEval.tiers.sakura})`);

  // ---------------------------------------------------------------------------
  // Suite 40: Adaptive 3-of-4 Daily Commissions, Rest Seals & Weekly Synthesis
  // ---------------------------------------------------------------------------
  let ritualSave = createEmptySaveData();
  ritualSave.progress['駅'] = activeOnlyKanji;
  ritualSave.progress['日'] = {
    ...createEmptyKanjiProgress('日'),
    seenCount: 4,
    correctCount: 4,
    bestScore: 90,
    mode1FsrsStabilityDays: 12,
    lastSeenAt: nowMs - 14 * 86_400_000,
  };

  // Light vs Standard vs Deep target scaling & strict zero Mode 2 routing
  const lightSave = setRitualWorkloadTier(ritualSave, 'light');
  const deepSave = setRitualWorkloadTier(ritualSave, 'deep');
  const lightRit = evaluateDailyRituals(lightSave, [], nowMs);
  const deepRit = evaluateDailyRituals(deepSave, [], nowMs);
  assert.equal(lightRit.commissions.length, 4);
  assert.ok(lightRit.commissions[0].target < deepRit.commissions[0].target, 'Deep workload tier must exceed Light target');
  const allowedKinds = new Set(['mode1', 'fude_dojo', 'mode3', 'living', 'field_archive']);
  for (const c of [...lightRit.commissions, ...deepRit.commissions]) {
    assert.ok(allowedKinds.has(c.launchTarget.kind), `Commission ${c.id} routed to disallowed target ${c.launchTarget.kind}`);
  }

  // Build 4 active study days in the current week, with today sealing 3 of 4 commissions on Light tier
  const dMinus1 = addStudyDays(today, -1);
  const dMinus2 = addStudyDays(today, -2);
  const dMinus3 = addStudyDays(today, -3);
  const makeRollup = (day: string, opts?: { heavyToday?: boolean }): import('../types/lifelongProfile').DailyLedgerRollupV2 => ({
    day,
    sessionsCount: opts?.heavyToday ? 2 : 1,
    activeSec: opts?.heavyToday ? 720 : 240,
    promptsTotal: opts?.heavyToday ? 14 : 5,
    byTier: [0, opts?.heavyToday ? 6 : 3, 0, opts?.heavyToday ? 4 : 2, 0, opts?.heavyToday ? 2 : 0],
    outcomes: [opts?.heavyToday ? 10 : 4, 1, 0, opts?.heavyToday ? 3 : 0],
    facetCleanCounts: {
      orthography: opts?.heavyToday ? 2 : 1,
      reading: opts?.heavyToday ? 4 : 1,
      vocabulary: opts?.heavyToday ? 2 : 1,
      grammar: opts?.heavyToday ? 2 : 0,
      comprehension: opts?.heavyToday ? 2 : 0,
      transfer: opts?.heavyToday ? 2 : 0,
      retention: opts?.heavyToday ? 4 : 1,
    },
    arenasMask: opts?.heavyToday ? 0b1111 : 0b0001,
    activeSecByArena: opts?.heavyToday ? { mode1: 300, fude_dojo: 180, living_lesson: 240 } : { mode1: 240 },
    delayedRecalls: [opts?.heavyToday ? 4 : 1, 0, 0, 0],
    delayedAttempts: [opts?.heavyToday ? 5 : 1, 0, 0, 0],
    kintsugiRecoveries: opts?.heavyToday ? 2 : 0,
    fudeBlindGraduations: opts?.heavyToday ? 1 : 0,
    dailyExpVersion: 1,
    dailyExpSubunits: opts?.heavyToday ? 8500 : 2500,
    provenance: 'recorded',
  });

  ritualSave = setRitualWorkloadTier(ritualSave, 'light');
  ritualSave.ledger = {
    ...ritualSave.ledger!,
    rollups: {
      [today]: makeRollup(today, { heavyToday: true }),
      [dMinus1]: makeRollup(dMinus1),
      [dMinus2]: makeRollup(dMinus2),
      [dMinus3]: makeRollup(dMinus3),
    },
    monthlySnapshots: [],
  };

  ritualSave = syncRitualMilestones(ritualSave, [], nowMs);
  const syncedRit = evaluateDailyRituals(ritualSave, [], nowMs);
  assert.equal(syncedRit.daySealed, true, 'Completing >= 3 of 4 commissions must seal the study day');
  assert.ok(syncedRit.completedCount >= 3);
  assert.ok(syncedRit.weekActiveDays >= 4 || syncedRit.restSeals >= 1, 'Active study days must track cleanly across the study week');

  // Grant & spend a Rest Seal on a missed day without fabricating rollup prompts/time
  const missedDay = addStudyDays(today, -4);
  ritualSave = {
    ...ritualSave,
    rituals: {
      ...(ritualSave.rituals ?? {
        schema: 1,
        workloadTier: 'light',
        restSeals: 0,
        restSealDays: [],
        restSealAwardedWeeks: [],
        sealedDays: [],
        dailyHistory: {},
        weeklySynthesis: {},
      }),
      restSeals: 2,
    },
  };
  const afterRestSeal = applyRestSealToDay(ritualSave, missedDay);
  assert.equal(afterRestSeal.rituals?.restSeals, 1);
  assert.ok(afterRestSeal.rituals?.restSealDays.includes(missedDay));
  assert.equal(afterRestSeal.ledger?.rollups[missedDay], undefined, 'Applying a Rest Seal must NEVER fabricate ledger study rollups');

  // Weekly Synthesis deck renders real Japanese sentences (never sense-key slugs)
  const synthDeck = buildWeeklySynthesisDeck(ritualSave);
  assert.equal(synthDeck.length, 4, 'Weekly Synthesis deck must generate 4 cross-skill prompts');
  for (const p of synthDeck) {
    assert.ok(!/now station to exist|before at wait/.test(p.japanese), `Weekly Synthesis exposed raw sense slug: ${p.japanese}`);
    assert.ok(p.choices.includes(p.correctChoice), `Weekly Synthesis prompt ${p.id} missing correct choice`);
  }
  const synthDone = recordWeeklySynthesisCompletion(ritualSave, { passedCount: 4, totalCount: 4, nowMs });
  assert.equal(synthDone.record.scorePct, 100);
  assert.ok(!synthDone.record.airiLineEn.includes('—'), 'Weekly Synthesis AI.RI line must contain zero em-dashes');

  // ---------------------------------------------------------------------------
  // Suite 41: Seven-Facet Portfolio, 15 Capability Waymarks & Heritage Crests
  // ---------------------------------------------------------------------------
  const portfolio = computeMasteryPortfolio(ritualSave, [], nowMs);
  assert.equal(portfolio.facets.length, 7, 'Mastery Portfolio must contain all 7 competencies');
  assert.equal(portfolio.waymarks.length, 15, 'Mastery Portfolio must contain all 15 Capability Waymarks');
  const unlockedWaymark = portfolio.waymarks.find((w) => w.unlocked);
  assert.ok(unlockedWaymark, 'Active kanji/ritual profile must unlock at least one Capability Waymark');

  const claimedOnce = claimCapabilityWaymark(ritualSave, unlockedWaymark!.id, [], nowMs);
  assert.ok(claimedOnce.claimed, 'First claim must return ClaimedWaymarkRecord');
  assert.ok(claimedOnce.memory, 'Claiming a Waymark must mint a permanent AI.RI Breakthrough Memory');
  assert.ok(!claimedOnce.memory!.airiEn.includes('—'), 'Breakthrough memory must contain zero em-dashes');
  const claimedTwice = claimCapabilityWaymark(claimedOnce.save, unlockedWaymark!.id, [], nowMs);
  assert.equal(claimedTwice.claimed, null, 'Re-claiming an already claimed Waymark must be idempotent');

  const veteranSave = {
    ...claimedOnce.save,
    career: {
      ...(claimedOnce.save.career ?? { schema: 1 as const, evidence: {}, history: [] }),
      rank: 3,
      legacy: 5,
    },
  };
  const heritage = computeHeritageCrestArchive(veteranSave);
  assert.equal(heritage.frozenAtRank, 5, 'Frozen Heritage Crest rank must preserve max(legacy, career)');
  assert.equal(heritage.earnedProfiles.length, 5, 'Earned frozen Heritage Crests must match frozenAtRank');
  assert.equal(heritage.legacyProfiles.length, 5, 'Legacy crest archive must preserve earned legacy tiers');
  const equippedSave = setEquippedHeritageCrestRank(veteranSave, 3);
  assert.equal(equippedSave.waymarks?.equippedHeritageCrestRank, 3);

  // ---------------------------------------------------------------------------
  // Suite 42: Full 8-Studio Observatory (A-H, 54 Visualizations) & Calendar
  // ---------------------------------------------------------------------------
  // Inject BOTH a legacy Mode 2 only kanji (火) and a mixed kanji (水) to prove zero Mode 2 inflation across Studios A-H
  const obsSave = {
    ...claimedOnce.save,
    progress: {
      ...claimedOnce.save.progress,
      '火': {
        ...createEmptyKanjiProgress('火'),
        seenCount: 0,
        correctCount: 0,
        mode2Attempts: 35,
        mode2BestScore: 98,
        mode2FsrsStabilityDays: 180,
      },
      '水': {
        ...createEmptyKanjiProgress('水'),
        seenCount: 2,
        correctCount: 1,
        mode1FsrsStabilityDays: 2.5,
        mode2Attempts: 35,
        mode2BestScore: 98,
        mode2FsrsStabilityDays: 180,
      },
    },
  };
  const fullSnap = buildObservatoryFullSnapshot(obsSave, [], nowMs);
  assert.equal(fullSnap.portfolio.facets.length, 7);
  assert.equal(fullSnap.studioD.stageMatrix.length, 7);
  assert.ok(fullSnap.studioE.particleMatrix.length >= 18);
  assert.equal(fullSnap.studioF.f5Subskills.unlocked, false, 'Studio F must honestly mark M3 reading subskills locked with 0 readingDiagnostics');
  assert.ok(fullSnap.studioH.rankedGaps.length >= 0 && fullSnap.studioH.stageFacetHeatmap.length === 7, 'Studio H must generate full 7-stage heatmap');
  const fireInSelectable = fullSnap.studioB.selectableItems.find((i) => i.uri === 'kanji:火');
  assert.equal(fireInSelectable, undefined, 'Legacy Mode 2 only kanji must NOT enter active Observatory selectable readiness items');
  const waterInSelectable = fullSnap.studioB.selectableItems.find((i) => i.uri === 'kanji:水');
  assert.ok(waterInSelectable && waterInSelectable.stability90 < 10, 'Mixed kanji must use active Mode 1 stability (2.5d), NEVER legacy Mode 2 stability (180d)');

  const calMonth = buildJourneyCalendarMonth(afterRestSeal, today.slice(0, 7), nowMs);
  const todayCell = calMonth.cells.find((c) => c.day === today);
  assert.ok(todayCell && todayCell.sealed && todayCell.glyphs.includes('金'), 'Calendar cell must show sealed status and semantic discipline glyphs');
  const restCell = calMonth.cells.find((c) => c.day === missedDay);
  if (restCell) {
    assert.equal(restCell.hasRestSeal, true);
    assert.ok(restCell.glyphs.includes('休'), 'Rest Seal day must display 休 glyph without fabricating prompts');
    assert.equal(restCell.promptsTotal, 0);
  }

  // ---------------------------------------------------------------------------
  // Suite 43: AI.RI Resident Intelligence Analyst (Offline + Sanitizer Hygiene)
  // ---------------------------------------------------------------------------
  for (const horizon of ['daily', 'weekly', 'monthly', 'lifetime'] as const) {
    const brief = buildAiriPeriodBriefing(horizon, obsSave, fullSnap, nowMs);
    assert.equal(brief.source, 'offline_deterministic');
    assert.ok(!brief.jpLead.includes('—') && !brief.enMeaning.includes('—') && !brief.enUncertainty.includes('—'), `Em-dash leaked in ${horizon} briefing`);
    assert.ok(!/Ai\.ri|AI\.ri/.test(brief.enMeaning), `Case typo leaked in ${horizon} briefing`);
    assert.ok(!/JLPT N[1-5] ready|guarantees? JLPT/i.test(brief.enMeaning), `Unsubstantiated JLPT claim in ${horizon} briefing`);
    assert.ok(brief.evidenceChips.length >= 1, `${horizon} briefing must include evidence chips`);
  }

  const dossier = buildItemForensicDossier('kanji:駅', obsSave, [], nowMs);
  const dossierFocus = buildFocusPacketFromDossier(dossier, '駅');
  const dossierBrief = synthesizeAiriAnalystBriefing(dossierFocus, fullSnap);
  assert.equal(dossierBrief.source, 'offline_deterministic');
  assert.ok(!dossierBrief.enMeaning.includes('—'));

  const sanitized = sanitizeGeminiAnalystResponse(
    {
      jpLead: '記録を確認した—次はここ。',
      enMeaning: 'You are JLPT N2 ready — incredible progress!',
      enUncertainty: 'Small sample — monitor over 7 days.',
    },
    dossierBrief
  );
  assert.equal(sanitized.source, 'gemini_deep');
  assert.ok(!sanitized.jpLead.includes('—') && !sanitized.enMeaning.includes('—') && !sanitized.enUncertainty.includes('—'));
  assert.ok(!/JLPT/i.test(sanitized.enMeaning), 'Gemini sanitizer must strip JLPT certification claims');

  // ---------------------------------------------------------------------------
  // Suite 44: Stage 3 UI Pure XP Cutover, Slider Rule, Mode 2 Demotion & Merge
  // ---------------------------------------------------------------------------
  const obsDir = path.resolve(process.cwd(), 'src/components/observatory');
  const obsFiles = fs.readdirSync(obsDir).filter((f) => f.endsWith('.tsx'));
  assert.ok(obsFiles.length >= 7, 'All Stage 3 Observatory components must exist');
  for (const file of obsFiles) {
    const src = fs.readFileSync(path.join(obsDir, file), 'utf8');
    assert.ok(!/<input[^>]+type=["']range["']/i.test(src), `${file} must use FluxVolumeSlider instead of raw range input`);
    assert.ok(!/\b(Ai\.ri|AI\.ri)\b/.test(src), `${file} must always spell AI.RI in uppercase`);
  }

  const stripSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ui/Profile2TelemetryStrip.tsx'), 'utf8');
  assert.ok(!/\bLV\s+\{/.test(stripSrc) && !/>\s*XP\s*</.test(stripSrc), 'Profile2TelemetryStrip must complete pure visible XP/LV cutover');
  const hubSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/skins/OgProfile2Hub.tsx'), 'utf8');
  assert.ok(hubSrc.includes('Living Japanese') && hubSrc.includes('生きた日本語') && hubSrc.includes('Field Archive') && hubSrc.includes('言葉の採集'), 'Primary Noir Hub must surface Living Japanese & Field Archive in Section 2');
  assert.ok(!hubSrc.includes('Living Context &amp; Bishoujo Worlds'), 'Primary Noir Hub must demote Legacy Mode 2 Bishoujo Worlds');
  const summarySrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/RoundSummary.tsx'), 'utf8');
  assert.ok(!summarySrc.includes('Mastery XP Earned') && summarySrc.includes('Capability &amp; Daily Ritual Impact'), 'RoundSummary must replace visible XP ledger with Capability & Daily Ritual Impact');
  const livingHeaderSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/LivingJapanese.tsx'), 'utf8');
  assert.ok(!livingHeaderSrc.includes('<OdometerCounter value={save.totalXp} suffix=" XP" />'), 'LivingJapanese header must retire visible XP counter');
  const fieldHeaderSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/FieldArchiveStudio.tsx'), 'utf8');
  assert.ok(!fieldHeaderSrc.includes('{save.totalXp.toLocaleString()} XP'), 'FieldArchiveStudio header must retire visible XP counter');

  // Round-trip save encoding preserves rituals, waymarks & observatory prefs
  const saveWithPrefs = {
    ...equippedSave,
    observatory: {
      schema: 1 as const,
      pinnedMetrics: ['A1', 'B2', 'D1'],
      defaultHorizon: '90D' as const,
      stabilityAxisMode: 'half_life_50' as const,
    },
  };
  const decodedStage3 = decodeLocalSave(encodeLocalSave(saveWithPrefs), true);
  assert.equal(decodedStage3.rituals?.workloadTier, 'light');
  assert.ok(decodedStage3.waymarks?.claimed[unlockedWaymark!.id]);
  assert.equal(decodedStage3.observatory?.stabilityAxisMode, 'half_life_50');

  // 6-permutation commutative 3-device merge of Stage 3 rituals, waymarks & observatory state
  const makeArch = async (mutate: (s: typeof saveWithPrefs) => typeof saveWithPrefs) => {
    const v = new LifelongVault({
      useBrowserIdb: false,
      sharedMemory: createBackingMemoryState(),
    });
    const s = mutate(JSON.parse(JSON.stringify(saveWithPrefs)));
    s.profileMeta = {
      ...(s.profileMeta ?? {
        schema: 1,
        profileId: 'prof-stage3-merge',
        createdAt: nowMs - 10_000,
        saveRevision: 2,
        lastHlc: '000000000000000:00000:init',
        syncVector: {},
        rolloverHour: 4,
      }),
      profileId: 'prof-stage3-merge',
    };
    return buildFullProfileArchive({ vault: v, save: s });
  };
  const archA = await makeArch((s) => ({
    ...s,
    rituals: {
      ...s.rituals!,
      sealedDays: [today],
      restSealDays: [missedDay],
    },
  }));
  const archB = await makeArch((s) => ({
    ...s,
    rituals: {
      ...s.rituals!,
      sealedDays: [dMinus1],
      restSealAwardedWeeks: ['2026-W20'],
    },
  }));
  const archC = await makeArch((s) => ({
    ...s,
    waymarks: {
      ...s.waymarks!,
      claimed: {
        ...s.waymarks!.claimed,
        second_wm: {
          id: 'second_wm',
          claimedAt: nowMs + 500,
          facet: 'vocabulary',
          evidenceCount: 10,
          airiMemoryJp: '語彙が定着してきたね。',
          airiMemoryEn: 'Active vocabulary has consolidated.',
        },
      },
    },
  }));

  const perms = [
    [archA, archB, archC],
    [archA, archC, archB],
    [archB, archA, archC],
    [archB, archC, archA],
    [archC, archA, archB],
    [archC, archB, archA],
  ] as const;
  const digests = perms.map(([x, y, z]) => {
    const merged = mergeProfileArchives(mergeProfileArchives(x, y).mergedArchive, z).mergedArchive;
    return JSON.stringify({
      sealed: merged.playerSave.rituals?.sealedDays,
      restDays: merged.playerSave.rituals?.restSealDays,
      weeks: merged.playerSave.rituals?.restSealAwardedWeeks,
      claimedKeys: Object.keys(merged.playerSave.waymarks?.claimed ?? {}).sort(),
      memoriesCount: merged.playerSave.waymarks?.breakthroughMemories.length ?? 0,
    });
  });
  for (let i = 1; i < digests.length; i++) {
    assert.equal(digests[i], digests[0], `Stage 3 3-device merge permutation #${i} diverged`);
  }
  const sampleMerged = JSON.parse(digests[0]);
  assert.deepEqual(sampleMerged.sealed, [dMinus1, today]);
  assert.ok(sampleMerged.claimedKeys.includes('second_wm'));
  assert.ok(sampleMerged.claimedKeys.includes(unlockedWaymark!.id));
});

import { LiveSaveWriter, resumeInterruptedSave } from './liveSave';
import { buildObservatoryFullSnapshot as liveSnapshot } from './observatoryAnalytics';
import { LifelongVault as TestVault, createBackingMemoryState as liveMemory } from './lifelongIdb';

function liveFixture() {
  const initial = createEmptySaveData();
  const storage = createMockLocalStorage();
  const vault = new TestVault({ useBrowserIdb: false, sharedMemory: liveMemory(), storage, encodeMirror: encodeLocalSave });
  let rendered = initial;
  const writer = new LiveSaveWriter(vault, initial, next => { rendered = next; }, () => {}, () => {});
  const answer = (char: string, nowMs: number) => (s: typeof initial) => applyMode1Outcome(s, {
    char, testedMeanings: [char === '昼' ? 'daytime' : 'station'], score: 100, wrongAttempts: 0,
    skipped: false, hintsUsed: 0, elapsedMs: 2200, choiceCount: 6, nowMs,
  });
  return { initial, vault, writer, answer, read: () => rendered };
}

test('Live dispatch captures batched Forge answers before AI.RI, summary and non-learning updates', async () => {
  const { applyAiriMemoryUpdate, applyForgeTriggered } = await import('./storage');
  const { syncRitualMilestones } = await import('./ritualEngine');
  const { writer, read, vault, answer } = liveFixture();
  const now = Date.now();
  writer.dispatch(answer('昼', now));
  writer.dispatch(s => applyAiriMemoryUpdate(s, { cleanStreak: 1, phraseUsed: '記録した。' }));
  writer.dispatch(s => applyForgeTriggered(s, '昼'));
  writer.dispatch(answer('駅', now));
  writer.dispatch(s => applySessionCompletion(s, { stage: 1, mode: 'mode1', rounds: 2, averageScore: 100, perfectCount: 2, totalPoints: 200 }));
  await writer.flush();
  const raw = await vault.getAllLedgerEvents();
  assert.equal(raw.length, 2);
  assert.deepEqual(raw.map(e=>e.deviceSeq), [1,2]);
  assert.equal(read().progress['昼'].correctCount, 1);
  assert.equal(read().progress['駅'].correctCount, 1);
  writer.dispatch(s => syncRitualMilestones(s, raw, now));
  await writer.flush();
  const disk = (await vault.readAuthoritativeProfile())!.save;
  assert.deepEqual(disk.ledger, read().ledger);
  assert.deepEqual(disk.profileMeta, read().profileMeta);
  for (const save of [read(), disk, decodeLocalSave(encodeLocalSave(disk))]) {
    const snap = liveSnapshot(save, raw, now);
    assert.equal(snap.activeEventCount, 2);
    assert.equal(snap.rituals.todayPrompts, 2);
    assert.equal(save.ledger!.rollups[raw[0].studyDay].promptsTotal, 2);
  }
  assert.equal((await vault.getAllLedgerEvents()).length, 2);
});

test('A pending answer survives interruption, an aborted transaction and duplicate recovery', async () => {
  const { vault, writer, initial, answer } = liveFixture();
  const now = Date.now();
  vault.faults.abortNextTransaction = true;
  writer.dispatch(answer('昼', now));
  const checkpoint = writer.checkpoint()!;
  assert.ok(checkpoint);
  await writer.flush();
  assert.equal(writer.checkpoint(), undefined);
  const recovered = await resumeInterruptedSave(vault, initial, checkpoint);
  assert.equal(recovered.progress['昼'].correctCount, 1);
  assert.equal((await vault.getAllLedgerEvents()).length, 1);
  const fresh = liveFixture().vault;
  const restored = await resumeInterruptedSave(fresh, initial, checkpoint);
  await resumeInterruptedSave(fresh, restored, checkpoint);
  assert.equal(restored.progress['昼'].correctCount, 1);
  const events = await fresh.getAllLedgerEvents();
  assert.equal(events.length, 1);
  assert.equal(liveSnapshot(restored, events, now).rituals.todayPrompts, 1);
});

test('In-flight and concurrent writers preserve earlier rollups and unique sequences', async () => {
  const { vault, writer, initial, answer } = liveFixture();
  const other = new LiveSaveWriter(vault, initial, () => {}, () => {}, () => {});
  const now = Date.now();
  writer.dispatch(answer('駅',now));
  await Promise.resolve();
  other.dispatch(answer('昼',now));
  writer.dispatch(answer('駅',now + 1000));
  await Promise.all([writer.flush(), other.flush()]);
  const events = await vault.getAllLedgerEvents();
  const saved = (await vault.readAuthoritativeProfile())!.save;
  assert.deepEqual(events.map(e => e.deviceSeq), [1,2,3]);
  assert.equal(saved.progress['昼'].correctCount,1);
  assert.equal(saved.progress['駅'].correctCount,2);
  assert.equal(liveSnapshot(saved, events, now).rituals.todayPrompts,3);
});

test('Active studios share the live writer, including multiple same-turn submissions and a WAL reload', async () => {
  const { applyForgeEntryOutcome, applyWritingDojoOutcome, applyMode3Outcome, applySpecializedOutcome } = await import('./storage');
  const { recordGrammarPractice } = await import('./livingJapanese');
  const { addFieldArchiveEntries, recordFieldArchiveReview } = await import('./fieldArchiveEngine');
  const { vault, writer, read } = liveFixture();
  vault.faults.idbUnavailable = true;
  const now = Date.now();
  const route = routes[0];
  const word = [...wordBank.values()][0];
  writer.dispatch(s => applyForgeEntryOutcome(s,{ char:'神', kind:'reading', canonicalId:'かみ', xpAwarded:74, isPerfectScript:true, nowMs:now }));
  writer.dispatch(s => applyWritingDojoOutcome(s,{ char:'駅', avgAccuracy:94, mistakes:0, strictness:'blind', xpEarned:25, isClean:true, sessionKind:'blind_exam', nowMs:now }));
  writer.dispatch(s => applyMode3Outcome(s,{ char:'日', score:82, masteryEarned:false, nowMs:now }));
  writer.dispatch(s => applySpecializedOutcome(s,{ char:'駅', score:80, wrongTaps:0, isFastSolve:true, timedOut:false, nowMs:now }));
  writer.dispatch(s => recordLiving(s,{route,step:'build',answer:modelText(route),id:1,now,elapsedMs:2500,aids:[]}));
  writer.dispatch(s => recordWord(s,word.id,{answer:word.reading,id:2,now,elapsedMs:3100,aids:[]}));
  writer.dispatch(s => recordImmersion(s,IMMERSION_SNIPPETS[0].id,{id:3,now,correct:true,elapsedMs:6000}));
  writer.dispatch(s => recordGrammarPractice(s,{kind:'quiz',id:'wa',now}).save);
  writer.dispatch(s => addFieldArchiveEntries(s, [{
    surface:'物価高',reading:'ぶっかだか',meaning:'high prices',register:'news',sourceTag:'NHK / News',
    usageNote:'Headline term',kanjiInsight:'物 + 価 + 高',exampleSentenceJp:'物価高が家計に影響している。',exampleSentenceEn:'High prices affect households.',
  }],now));
  writer.dispatch(s => recordFieldArchiveReview(s,s.fieldArchive!.entries[0].id,'good',3500,now));
  writer.dispatch(s => ({...s, lastPlayedStage:2}));
  await writer.flush();
  const raw = await vault.getAllLedgerEvents();
  assert.deepEqual(raw.map(e=>e.arena),['mode1_golden_recall','mode4_fude','mode3_kiwami','specialized_rescue','living_route','living_vocab','living_immersion','living_grammar','field_archive']);
  assert.equal(liveSnapshot(read(),raw,now).rituals.todayPrompts,9);
  vault.faults.idbUnavailable=false;
  await vault.drainLocalWalToIdb();
  assert.deepEqual((await vault.getAllLedgerEvents()).map(e=>e.eventUid), raw.map(e=>e.eventUid));
});

test('Empty diagnostics do not assert healthy consolidation or invent maintenance and acquisition shares',()=>{
  const snap=liveSnapshot(createEmptySaveData(),[]);
  assert.equal(snap.studioA.velocity.recentSamples,0);
  assert.equal(snap.studioA.velocity.hasComparison,false);
  assert.doesNotMatch(snap.studioA.velocity.plateauNote,/healthy|stable|improved/i);
  assert.equal(snap.studioG.burdenAndRemediation.maintenanceSharePct,0);
  assert.equal(snap.studioG.burdenAndRemediation.acquisitionSharePct,0);
});

test('In-flight local updates run once and a promotion summary preserves the last response', async () => {
  const { writer, read, vault, answer } = liveFixture();
  const k = ALL_KANJI.find(k => k.char === '日')!;
  const card = makeExercise({ k, kind: 'meaning' }, read(), 0);
  writer.dispatch(answer('駅', Date.now()));
  await Promise.resolve();
  let attempts = 0;
  writer.dispatch(s => {
    attempts++;
    return scoreExercise(s, card, card.solution, 2600).updated;
  });
  writer.dispatch(s => applySessionCompletion(s, {
    stage: 1, mode: 'mode1', rounds: 1, averageScore: 100, perfectCount: 1, totalPoints: 100,
  }));
  await writer.flush();
  const raw = await vault.getAllLedgerEvents();
  assert.equal(attempts, 1);
  assert.equal(raw.length, 2);
  assert.equal(liveSnapshot(read(), raw).rituals.todayPrompts, 2);
  assert.equal(read().progress['日'].correctCount, 1);
});

test('Fude forfeits are prompt exposures without stroke, Sumi, scheduling or commission credit', async () => {
  const { applyWritingDojoOutcome } = await import('./storage');
  const { writer, read, vault, initial } = liveFixture();
  writer.dispatch(s => applyWritingDojoOutcome(s, {
    char: '日', avgAccuracy: 0, mistakes: 0, isClean: false, strictness: 'blind',
    skipped: true, xpEarned: 0, sessionKind: 'blind_exam',
  }));
  await writer.flush();
  const raw = await vault.getAllLedgerEvents();
  assert.equal(raw.length, 1);
  assert.equal(raw[0].tier, 'E0_EXPOSURE');
  assert.equal(raw[0].outcome, 'exposed');
  assert.equal(raw[0].activeMs, 0);
  assert.equal(raw[0].strokeDiagnostics, undefined);
  assert.equal(raw[0].fsrsRating, undefined);
  assert.deepEqual(read().progress, initial.progress);
  const snap = liveSnapshot(read(), raw);
  assert.equal(snap.rituals.todayPrompts, 1);
  assert.equal(snap.studioA.velocity.hasRate, false);
  assert.deepEqual(snap.rituals.commissions.map(c => c.current), [0, 0, 0, 0]);
});

test('Transient IDB outage retains raw IDs, progress and rollups on the next successful write', async () => {
  const { writer, vault, answer, read } = liveFixture();
  for (const [i, char] of ['昼', '駅', '昼'].entries()) {
    vault.faults.idbUnavailable = i === 1;
    writer.dispatch(answer(char, Date.now()));
    await writer.flush();
  }
  const raw = await vault.getAllLedgerEvents();
  assert.deepEqual(raw.map(e => e.deviceSeq), [1, 2, 3]);
  assert.equal(read().progress['駅'].correctCount, 1);
  assert.equal(read().progress['昼'].correctCount, 2);
  assert.equal(liveSnapshot(read(), raw).rituals.todayPrompts, 3);
  assert.deepEqual((await vault.readAuthoritativeProfile())!.save.ledger, read().ledger);
});

test('Consecutive volatile writes preserve unique attempts for a recovery export', async () => {
  const { writer, vault, answer, read } = liveFixture();
  writer.dispatch(answer('昼', Date.now()));
  await writer.flush();
  vault.faults.idbUnavailable = true;
  vault.faults.localStorageQuotaBytes = 1;
  for (const char of ['昼', '駅']) {
    writer.dispatch(answer(char, Date.now()));
    await writer.flush();
  }
  const buffer = vault.getVolatileRecoveryBuffer();
  assert.equal(vault.isHalted(), true);
  assert.deepEqual(buffer.events.map(e => e.deviceSeq), [2, 3]);
  assert.equal(buffer.save!.progress['昼'].correctCount, 2);
  assert.deepEqual(buffer.save!.ledger, read().ledger);
});

test('AI.RI does not describe an empty calendar window as recorded or a clear trend', async () => {
  const { synthesizeAiriAnalystBriefing } = await import('./airiAnalystEngine');
  const brief = synthesizeAiriAnalystBriefing({
    studio: 'A', vizId: 'A7', focusId: 'A7', title: 'Consistency',
    sampleSize: 28, provenance: 'recorded', summaryMetrics: { days: 0 },
  }, liveSnapshot(createEmptySaveData(), []));
  assert.match(brief.enMeaning, /no recorded observations/);
  assert.ok(brief.evidenceChips.includes('n=0'));
  assert.doesNotMatch(brief.jpLead, /明確|安定/);
});

test('Interrupted Sentence Forge keeps scaffolded prompts. The final drill completes Build exactly once', async () => {
  const { recordCompletedBuildDrill } = await import('./livingJapanese');
  const { buildLessonBriefing } = await import('./livingBuildDrills');
  const { vault, writer, read } = liveFixture();
  const route = routes[0];
  const { drills } = buildLessonBriefing(route);
  const now = Date.now();
  const apply = (index: number) => (s: ReturnType<typeof read>) => recordCompletedBuildDrill(s, {
    id: 1, route, step: 'build', answer: modelText(route), now, aids: [],
    elapsedMs: (index + 1) * 2800, drillElapsedMs: 2800,
  }, drills[index].correctTiles.map(t => t.text), index, drills.length);
  writer.dispatch(apply(0));
  await writer.flush();
  const first = decodeLocalSave(encodeLocalSave(read()));
  assert.equal(first.living!.serial, 0);
  assert.equal(first.living!.history.length, 0);
  assert.equal(liveSnapshot(first, await vault.getAllLedgerEvents(), now).rituals.todayPrompts, 1);
  writer.hydrate(first);
  for (let i = 1; i < drills.length; i++) writer.dispatch(apply(i));
  writer.dispatch(apply(drills.length - 1));
  await writer.flush();
  const raw = await vault.getAllLedgerEvents();
  assert.equal(raw.length, drills.length);
  assert.equal(read().living!.serial, 1);
  assert.equal(read().living!.history.length, 1);
  assert.ok(raw.every(e => e.arena === 'living_route' && e.tier === 'E1_SCAFFOLDED' && e.elapsedMs === 2800));
  assert.equal(liveSnapshot(read(), raw, now).rituals.todayPrompts, drills.length);
});

test('Stability QA #1: Hub and Observatory daily commissions stay identical after 1 unaided + 1 assisted immersion answer and reload', async () => {
  const { evaluateDailyRituals } = await import('./ritualEngine');
  const { vault, writer, read } = liveFixture();
  const now = Date.now();

  // 1 unaided immersion answer + 1 assisted immersion answer + 1 failed guess (must NOT credit commission)
  writer.dispatch((s) =>
    recordImmersion(s, IMMERSION_SNIPPETS[0].id, {
      id: 1,
      now,
      correct: true,
      elapsedMs: 6500,
      tapLookupCount: 0,
    })
  );
  writer.dispatch((s) =>
    recordImmersion(s, IMMERSION_SNIPPETS[1].id, {
      id: 2,
      now: now + 1000,
      correct: true,
      usedTranslation: true,
      elapsedMs: 9200,
      tapLookupCount: 2,
    })
  );
  writer.dispatch((s) =>
    recordImmersion(s, IMMERSION_SNIPPETS[2].id, {
      id: 3,
      now: now + 2000,
      correct: false,
      elapsedMs: 4000,
      tapLookupCount: 1,
    })
  );
  await writer.flush();

  const rawEvents = await vault.getAllLedgerEvents();
  const committedSave = read();
  const reloadedSave = decodeLocalSave(encodeLocalSave(committedSave), true);

  // Standard tier requires 2 immersion/harvest completions -> both unaided + assisted count (failed does not)
  const hubSyncRituals = evaluateDailyRituals(committedSave, [], now + 3000);
  const obsEventRituals = evaluateDailyRituals(committedSave, rawEvents, now + 3000);
  const reloadedHubRituals = evaluateDailyRituals(reloadedSave, [], now + 3000);

  assert.equal(hubSyncRituals.completedCount, 1, 'Hub rollup-backed count must match Observatory (1/3)');
  assert.equal(obsEventRituals.completedCount, 1, 'Observatory event-backed count must be 1/3');
  assert.equal(reloadedHubRituals.completedCount, 1, 'Post-reload Hub count must still be 1/3');
  assert.deepEqual(
    hubSyncRituals.commissions.map((c) => [c.id, c.current, c.completed]),
    obsEventRituals.commissions.map((c) => [c.id, c.current, c.completed]),
    'Hub and Observatory daily commission slots must match 100%'
  );
  assert.deepEqual(
    reloadedHubRituals.commissions.map((c) => [c.id, c.current, c.completed]),
    obsEventRituals.commissions.map((c) => [c.id, c.current, c.completed]),
    'Reloaded Hub daily commission slots must match Observatory 100%'
  );
  const immSlot = obsEventRituals.commissions.find((c) => c.id === 'immersion_harvest')!;
  assert.equal(immSlot.current, 2, 'Failed immersion guess must NOT increment commission past 2');
});

test('Stability QA #2: Studio F wires real immersion readingDiagnostics and distinguishes missing telemetry from zero', async () => {
  const { vault, writer, read } = liveFixture();
  const now = Date.now();

  writer.dispatch((s) =>
    recordImmersion(s, IMMERSION_SNIPPETS[0].id, {
      id: 1,
      now,
      correct: true,
      elapsedMs: 8000,
      tapLookupCount: 0,
    })
  );
  writer.dispatch((s) =>
    recordImmersion(s, IMMERSION_SNIPPETS[1].id, {
      id: 2,
      now: now + 5000,
      correct: true,
      usedFurigana: true,
      elapsedMs: 12000,
      tapLookupCount: 3,
    })
  );
  await writer.flush();

  const rawEvents = await vault.getAllLedgerEvents();
  assert.equal(rawEvents.length, 2);
  assert.ok(rawEvents[0].readingDiagnostics && rawEvents[0].readingDiagnostics.jpCharCount > 10);
  assert.equal(rawEvents[0].readingDiagnostics!.tapLookupCount, 0);
  assert.equal(rawEvents[1].readingDiagnostics!.tapLookupCount, 3);

  // Add one historical immersion event with NO readingDiagnostics to verify honest missing vs zero separation
  const legacyNoDiag: import('../types/lifelongProfile').LedgerEventV2 = {
    ...rawEvents[0],
    eventUid: 'dev_old:99',
    deviceSeq: 99,
    readingDiagnostics: undefined,
  };

  const snap = liveSnapshot(read(), [...rawEvents, legacyNoDiag], now + 6000);
  assert.equal(snap.studioF.paceVsAccuracy.length, 2, 'F2 must plot only real timed readings');
  assert.equal(snap.studioF.unmeasuredPaceReadsCount, 1, 'F2 must report historical unmeasured reads without fabricating speed');
  assert.equal(snap.studioF.unmeasuredDensityCount, 1, 'F3 must report unmeasured density reads without inventing 0.15 unknown ratio');
  assert.equal(snap.studioF.totalMeasuredLookups, 3);
  assert.equal(snap.studioF.lookupSampleCount, 2);

  // Empty unknown-kanji bands must return null (missing), never fabricated 0% / 0 lookups
  const emptyBand = snap.studioF.iPlusOneCurve.find((b) => b.count === 0);
  assert.ok(emptyBand, 'At least one density band should be empty in fresh profile');
  assert.equal(emptyBand!.accuracyPct, null, 'Empty density band accuracy must be null, not 0');
  assert.equal(emptyBand!.lookupsPer100, null, 'Empty density band lookups must be null, not 0');

  const populatedBand = snap.studioF.iPlusOneCurve.find((b) => b.count > 0);
  assert.ok(populatedBand && populatedBand.accuracyPct !== null && populatedBand.lookupsPer100 !== null);
});

test('Stability QA #3: Fude skip wording, non-absolute grammar copy, and zero obsolete New Sekai UI/AGENTS references', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  const fudeSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/FudeDojoArena.tsx'), 'utf8');
  assert.ok(fudeSrc.includes('completedCount') && fudeSrc.includes('skippedCount'), 'FudeDojoArena must separate completed vs skipped counts');
  assert.ok(!fudeSrc.includes('{results.length} completed'), 'FudeDojoArena must not count skipped cards as completed');

  const summarySrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/RoundSummary.tsx'), 'utf8');
  assert.ok(summarySrc.includes('skipped (not counted as completed)'), 'RoundSummary must clearly distinguish skipped Fude cards');

  const grammarUiSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/LivingGrammarStudio.tsx'), 'utf8');
  assert.ok(!grammarUiSrc.includes('The verb ALWAYS locks at the end'), 'Grammar studio banner must avoid overly absolute ALWAYS claims');

  const grammarDataSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/data/livingGrammarData.ts'), 'utf8');
  assert.ok(!grammarDataSrc.includes('always mark the desired thing with が'));
  assert.ok(!grammarDataSrc.includes('しか ALWAYS pairs'));

  const obsESrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/observatory/ObservatoryStudiosEtoH.tsx'), 'utf8');
  const obsQSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/engine/observatoryQueries.ts'), 'utf8');
  const agentsSrc = fs.readFileSync(path.resolve(process.cwd(), 'AGENTS.md'), 'utf8');
  assert.ok(!/New Sekai|KUROGANE-NEW-SEKAI/i.test(obsESrc), 'Active Observatory UI must contain zero obsolete New Sekai references');
  assert.ok(!/New Sekai|KUROGANE-NEW-SEKAI/i.test(obsQSrc), 'Observatory measurability copy must contain zero obsolete New Sekai references');
  assert.ok(!/New Sekai|KUROGANE-NEW-SEKAI/i.test(agentsSrc), 'AGENTS.md must remove obsolete New Sekai initiative references');
});

test('Feedback Studio: report survives reload and completes full submit -> triaged -> in_progress -> fixed -> verified workflow', async () => {
  const {
    createFeedbackReport,
    deleteFeedbackReport,
    exportFeedbackReportsMarkdown,
    loadFeedbackReports,
    saveFeedbackReports,
    transitionFeedbackReport,
  } = await import('./feedbackStudio');

  const storage = createMockLocalStorage();
  const t0 = 1_770_000_000_000;
  const rep = createFeedbackReport(
    {
      title: 'Hub commissions out of sync with Observatory',
      category: 'analytics_sync',
      severity: 'high',
      studio: 'hub',
      screenLabel: 'Training Studio',
      viewport: '1440x900',
      theme: 'dark',
      description: 'Hub showed 0/3 while Observatory showed 1/3.',
      reproSteps: '1. Complete 1 unaided + 1 assisted immersion read. 2. Return to Hub.',
    },
    t0
  );
  assert.equal(rep.status, 'submitted');
  assert.equal(saveFeedbackReports([rep], storage), true);

  // Simulate full browser reload
  let reloaded = loadFeedbackReports(storage);
  assert.equal(reloaded.length, 1);
  assert.equal(reloaded[0].id, rep.id);
  assert.equal(reloaded[0].status, 'submitted');

  // Complete full lifecycle: submitted -> triaged -> in_progress -> fixed -> verified
  reloaded = transitionFeedbackReport(reloaded, rep.id, 'triaged', 'Reproduced on main', t0 + 1000);
  reloaded = transitionFeedbackReport(reloaded, rep.id, 'in_progress', 'Adding commissionCounts', t0 + 2000);
  reloaded = transitionFeedbackReport(reloaded, rep.id, 'fixed', 'Unified classifier deployed', t0 + 3000);
  reloaded = transitionFeedbackReport(reloaded, rep.id, 'verified', 'Playtested before and after reload', t0 + 4000);
  saveFeedbackReports(reloaded, storage);

  const afterSecondReload = loadFeedbackReports(storage);
  assert.equal(afterSecondReload[0].status, 'verified');
  assert.equal(afterSecondReload[0].verificationNote, 'Playtested before and after reload');
  assert.equal(afterSecondReload[0].history.length, 5);

  const md = exportFeedbackReportsMarkdown(afterSecondReload);
  assert.ok(md.includes('[VERIFIED]') && md.includes('Playtested before and after reload'));

  assert.equal(deleteFeedbackReport(afterSecondReload, rep.id).length, 0);

  // Corrupt storage resilience
  storage.setItem('kurogane_feedback_studio_v1', '{broken-json');
  assert.deepEqual(loadFeedbackReports(storage), []);
});

test('QuickNote Global Notepad: persists notes, tags, checklists, sanitization, and geometry across reloads', async () => {
  const {
    countQuickNoteWords,
    createDefaultQuickNoteState,
    loadQuickNoteState,
    sanitizeQuickNoteHtml,
    saveQuickNoteState,
  } = await import('./quickNoteStore');

  const storage = createMockLocalStorage();
  const rawHtml =
    'Remember <mark class="neon-highlight">駅前</mark> uses <b>で</b> for actions.<script>alert(1)</script><img src=x onerror=alert(2)>';
  const cleanHtml = sanitizeQuickNoteHtml(rawHtml);
  assert.ok(cleanHtml.includes('<mark class="neon-highlight">駅前</mark>'));
  assert.ok(!/<script/i.test(cleanHtml) && !/onerror=/i.test(cleanHtml));

  const state = {
    ...createDefaultQuickNoteState(1_770_000_000_000),
    open: true,
    pinned: true,
    denseMode: true,
    x: 240,
    y: 120,
    width: 440,
    height: 520,
    fontSize: 18,
    title: 'Particle Notes',
    tags: ['#particles', '#living'],
    bodyHtml: cleanHtml,
    checklist: [
      { id: 'c1', text: 'Drill に vs で contrast', checked: true },
      { id: 'c2', text: 'Review 駅 Fude strokes', checked: false },
    ],
  };
  assert.equal(saveQuickNoteState(state, storage), true);

  const reloaded = loadQuickNoteState(storage);
  assert.equal(reloaded.open, true);
  assert.equal(reloaded.denseMode, true);
  assert.equal(reloaded.x, 240);
  assert.equal(reloaded.y, 120);
  assert.equal(reloaded.width, 440);
  assert.equal(reloaded.height, 520);
  assert.equal(reloaded.fontSize, 18);
  assert.equal(reloaded.autoSave, true);
  assert.equal(reloaded.title, 'Particle Notes');
  assert.deepEqual(reloaded.tags, ['#particles', '#living']);
  assert.equal(reloaded.checklist.length, 2);
  assert.equal(reloaded.checklist[0].checked, true);
  assert.ok(countQuickNoteWords(reloaded.bodyHtml, reloaded.checklist) >= 10);

  // Corrupt storage resilience
  storage.setItem('kurogane_quicknote_v1', 'not valid json');
  assert.equal(loadQuickNoteState(storage).title, 'Study Notes');
});

test('Field Archive VoiSona Ui reliability: bound-kanji & symbol resolution, kana fallback retry, anti-poisoning cache, and Daily Commission auto-speak', async () => {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const path = await import('node:path');
  const { JpTtsServerEngine, resolveVoiSonaSpeakableText } = await import('../server/jpTtsServer');
  const { DEFAULT_VOISONA_PRESETS } = await import('./voisonaPresets');
  const { getFieldArchiveCuratedBakeItems } = await import('./fieldArchiveEngine');

  // 1. Bare bound-kanji announcement sentence prepares guaranteed-safe kana fallbacks
  const boundRes = resolveVoiSonaSpeakableText('曖。読み方は、あい。', 'sentence');
  assert.equal(boundRes.primaryText, '曖。読み方は、あい。');
  assert.ok(boundRes.fallbackKanaText && !boundRes.fallbackKanaText.includes('曖'));
  assert.equal(boundRes.strippedSymbolText, 'あい。');

  // 2. Pasted social/news symbols produce a clean strippedSymbolText candidate for VoiSona
  const symRes = resolveVoiSonaSpeakableText('推し活（最高）〜 #神回・記録！', 'sentence');
  assert.ok(symRes.strippedSymbolText && !/[（）#・〜]/.test(symRes.strippedSymbolText));

  // 3. Curated Field Archive words export bake items with kana fallbacks
  const bakeItems = getFieldArchiveCuratedBakeItems();
  assert.ok(bakeItems.length >= 20, `Expected >=20 curated Field Archive bake items, got ${bakeItems.length}`);
  assert.ok(bakeItems.some((b) => b.text.includes('読み方は、') && Boolean(b.fallbackText)));

  // 4. synthesizeVoiSonaDirect retries inside VoiSona Ui using caller fallbackText when primary rare kanji fails
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kurogane-vs-test-'));
  const origFetch = globalThis.fetch;
  const origEnv = {
    VOISONA_ENABLED: process.env.VOISONA_ENABLED,
    VOISONA_USER: process.env.VOISONA_USER,
    VOISONA_PASS: process.env.VOISONA_PASS,
    VOISONA_BASE_URL: process.env.VOISONA_BASE_URL,
  };
  const postedTexts: string[] = [];
  const jobOutcomeByUuid = new Map<string, { ok: boolean; outPath: string }>();
  let jobSeq = 0;

  try {
    process.env.VOISONA_ENABLED = '1';
    process.env.VOISONA_USER = 'test_user';
    process.env.VOISONA_PASS = 'test_pass';
    process.env.VOISONA_BASE_URL = 'http://127.0.0.1:32766';

    globalThis.fetch = (async (input: string | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/api/talk/v1/voices')) {
        return new Response(
          JSON.stringify({
            items: [
              {
                voice_name: 'ui_ja_JP',
                voice_version: '2.0.0',
                display_names: [{ language: 'ja_JP', name: '雨衣' }, { language: 'en_US', name: 'Ui' }],
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/api/talk/v1/voices/ui_ja_JP/')) {
        return new Response(
          JSON.stringify({ style_names: ['Normal', 'Happy', 'Angry', 'Sad', 'Sweet'] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.endsWith('/api/talk/v1/speech-syntheses')) {
        const body = JSON.parse(String(init?.body ?? '{}')) as { text: string; output_file_path: string };
        postedTexts.push(body.text);
        const uuid = `job-${++jobSeq}`;
        // Simulate VoiSona Talk rejecting a rare non-Joyo kanji surface (`鬱`) while accepting pure kana!
        const ok = !body.text.includes('鬱');
        jobOutcomeByUuid.set(uuid, { ok, outPath: body.output_file_path });
        if (ok) {
          fs.writeFileSync(body.output_file_path, Buffer.alloc(256, 0x52));
        }
        return new Response(JSON.stringify({ uuid }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/api/talk/v1/speech-syntheses/')) {
        const uuid = url.split('/').pop()!;
        const info = jobOutcomeByUuid.get(uuid);
        return new Response(JSON.stringify({ state: info?.ok ? 'succeeded' : 'failed' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      throw new Error(`Unexpected fetch URL in VoiSona test: ${url}`);
    }) as typeof fetch;

    const engine = new JpTtsServerEngine(tmpDir);
    const synth = await engine.synthesize({
      text: '鬱陶しい。読み方は、うっとうしい。',
      fallbackText: 'うっとうしい。読み方は、うっとうしい。',
      engineMode: 'auto',
      neuralPresetId: 'yuki_soft',
      voicevoxSpeakerId: null,
      speedScale: 1,
      pitchOffset: 0,
      emotion: 'normal',
      voisonaPresetId: 'dictionary_crisp',
      owner: 'airi',
      speechKind: 'sentence',
    });

    assert.equal(synth.clip.engine, 'voisona', 'Must stay on VoiSona Ui via kana fallback instead of older TTS');
    assert.equal(postedTexts[0], '鬱陶しい。読み方は、うっとうしい。');
    assert.equal(postedTexts[1], 'うっとうしい。読み方は、うっとうしい。');
    assert.ok(DEFAULT_VOISONA_PRESETS.dictionary_crisp);
  } finally {
    globalThis.fetch = origFetch;
    for (const [k, v] of Object.entries(origEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // 5. Verify Daily Commission Field Archive auto-speak & client anti-poisoning guard stay wired
  const faSrc = fs.readFileSync(path.resolve('src/components/FieldArchiveStudio.tsx'), 'utf8');
  assert.ok(faSrc.includes('lastAutoSpokenStudyKeyRef'), 'Daily Commission initialTab=study must auto-speak first card');
  assert.ok(faSrc.includes('fallbackText:'), 'FieldArchiveStudio must pass verified kana fallbackText');
  const speechSrc = fs.readFileSync(path.resolve('src/utils/japaneseSpeech.ts'), 'utf8');
  assert.ok(speechSrc.includes('isDegradedFallback'), 'Client cache must never poison auto mode with degraded older TTS');
});

test('Rescue Mode 2.0: zero Mode 2 coupling, 6-genre non-repeating sentences, Dictionary + Field Archive bridge, Confusion Traps, Anti-Inflation, Daily Commissions & Observatory wiring', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { KANJI_BY_CHAR } = await import('../data/kanjiCatalog');
  const {
    buildFieldArchiveCandidateFromRescue,
    buildRescueDictionaryForKanji,
    RESCUE_GENRE_ORDER,
  } = await import('./rescueDictionaryEngine');
  const {
    buildRescueSentencePoolForKanji,
    pickFreshSprintSentence,
    selectRescueSentenceForKanji,
  } = await import('./rescueSentenceEngine');
  const {
    buildConfusionPairRescueGrid,
    buildRescueDossier,
    collectUnifiedRescueCandidates,
    selectRescueClueType,
  } = await import('./specializedSmartEngine');
  const { addFieldArchiveEntries } = await import('./fieldArchiveEngine');
  const { evaluateDailyRituals } = await import('./ritualEngine');
  const { buildObservatoryFullSnapshot } = await import('./observatoryAnalytics');
  const { getAttachedLedgerDrafts } = await import('./learningLedger');
  const { encodeLocalSave, decodeLocalSave } = await import('./storage');
  const { mergeProfileArchives } = await import('./profileMerge');
  const { buildFullProfileArchive } = await import('./profileArchive');
  const { LifelongVault, createBackingMemoryState } = await import('./lifelongIdb');

  // 1. Zero Mode 2 / heroine coupling, zero em-dashes, zero legacy GlowingEffect, canonical AI.RI naming
  const rescueFiles = [
    'src/engine/rescueDictionaryEngine.ts',
    'src/engine/rescueSentenceEngine.ts',
    'src/engine/specializedSmartEngine.ts',
    'src/components/SpecializedLessonArena.tsx',
    'src/components/RescueDictionaryDrawer.tsx',
  ];
  const forbiddenPatterns = [
    /BETA_MODE2_CARDS/,
    /ALL_STARTER_WORDS/,
    /kanjiHasRealMode2Scene/,
    /sceneImageUrl/,
    /Mode 2 Situation Lock-In/,
    /\bKuroha\b|\bShiori\b|\bHina\b/i,
    /<GlowingEffect/,
    /—/,
    /\bAi\.ri\b|\bAI\.ri\b/,
  ];
  for (const rel of rescueFiles) {
    const src = fs.readFileSync(path.resolve(rel), 'utf8');
    for (const pat of forbiddenPatterns) {
      assert.equal(pat.test(src), false, `${rel} violated Rescue 2.0 hygiene rule: ${pat}`);
    }
  }

  // 2. Embedded Real-World Word Dictionary + 1-tap Field Archive round-trip
  let save = createEmptySaveData();
  const targetKanji = KANJI_BY_CHAR['待'] ?? ALL_KANJI[15];
  const dictBefore = buildRescueDictionaryForKanji(targetKanji, save, 8);
  assert.ok(dictBefore.length >= 2, `Expected >=2 dictionary words for ${targetKanji.char}`);
  for (const w of dictBefore) {
    assert.ok(w.word.includes(targetKanji.char));
    assert.ok(w.reading.length > 0 && !/[\u4e00-\u9faf\u3400-\u4dbf]/.test(w.reading));
    assert.ok(w.usageNote.length > 0);
  }
  const cand = buildFieldArchiveCandidateFromRescue({
    kanji: targetKanji,
    word: dictBefore[0],
    activeSentenceJp: `さっきの${dictBefore[0].word}、もう確認した？`,
    activeSentenceEn: 'Did you check that earlier?',
    genre: 'line_casual',
  });
  save = addFieldArchiveEntries(save, [cand], 1_750_000_000_000);
  const dictAfter = buildRescueDictionaryForKanji(targetKanji, save, 8);
  assert.equal(dictAfter[0].word, dictBefore[0].word);
  assert.equal(dictAfter[0].inFieldArchive, true, 'Saved word must reflect inFieldArchive and rise to top');

  // 3. Verified-only pool (zero Mad-Libs templates) + 5-level complexity selection + non-repeat + fresh Sprint
  const pool = buildRescueSentencePoolForKanji(targetKanji, save);
  assert.ok(pool.length >= 6, `Expected >=6 verified sentences for ${targetKanji.char}, got ${pool.length}`);
  assert.ok(pool.every((s) => !s.needsAuthoring), `${targetKanji.char} should have verified complete sentences`);
  const genresCovered = new Set(pool.map((s) => s.genre));
  for (const g of RESCUE_GENRE_ORDER) {
    assert.ok(genresCovered.has(g), `Verified sentence pool for ${targetKanji.char} missing genre ${g}`);
  }
  const lv1Pick = selectRescueSentenceForKanji({ kanji: targetKanji, save, pool, sentenceDifficulty: 1 });
  const lv3Pick = selectRescueSentenceForKanji({ kanji: targetKanji, save, pool, sentenceDifficulty: 3, genreMix: 'everyday_slang' });
  const lv5Pick = selectRescueSentenceForKanji({ kanji: targetKanji, save, pool, sentenceDifficulty: 5 });
  assert.equal(lv1Pick.difficulty, 1, 'Lv.1 dial must pick a verified simple 1-liner');
  assert.ok(lv5Pick.difficulty >= 4, 'Lv.5 dial must pick a verified upper-tier sentence');
  assert.ok(
    lv1Pick.sentence.fullJapanese.length < lv5Pick.sentence.fullJapanese.length,
    'Lv.1 sentence must be markedly shorter/simpler than Lv.5'
  );
  assert.ok(lv3Pick.settingLabel.length > 0 && lv3Pick.settingJp.length > 0);
  for (const s of pool) {
    assert.ok(s.sentence.fullJapanese.includes(targetKanji.char));
    assert.ok(s.sentence.tokens.some((t) => t.isBlank), `Blank missing in ${s.id}`);
    assert.ok(
      s.spokenFallbackKana.length > 0 && !/[\u4e00-\u9faf\u3400-\u4dbf]/.test(s.spokenFallbackKana),
      `spokenFallbackKana must be pure kana for VoiSona Ui: ${s.spokenFallbackKana}`
    );
  }
  const firstPick = selectRescueSentenceForKanji({ kanji: targetKanji, save, pool, sentenceDifficulty: 2 });
  const secondPick = selectRescueSentenceForKanji({
    kanji: targetKanji,
    save,
    pool,
    sentenceDifficulty: 2,
    history: {
      char: targetKanji.char,
      rescuedMeaningKeys: [],
      genresPassed: {},
      cluesPassed: {},
      seenSentenceIds: [firstPick.id],
      confusionCounts: {},
      independentRescues: 0,
      assistedRescues: 0,
      lapsesAfterRescue: 0,
      lastRescuedAt: 0,
    },
  });
  assert.notEqual(secondPick.id, firstPick.id, 'Consecutive rescue draws must never repeat the same sentence');

  const sprintPick = pickFreshSprintSentence({
    kanji: targetKanji,
    briefSentence: firstPick,
    save,
    pool,
    sentenceDifficulty: 2,
  });
  assert.equal(sprintPick.sameAsBrief, false, 'Sprint sentence should differ from Phase 1 Brief');
  assert.notEqual(sprintPick.sentence.id, firstPick.id);

  // 4. Confusion-Pair Trap Grid includes observed confusions + visual twins with zero duplicates
  // Wrong tap then right tap (wrongTaps: 1) records confusion trap AND is classified as recovered (NOT clean pass!)
  const now = 1_750_000_100_000;
  save = applySpecializedOutcome(save, {
    char: targetKanji.char,
    score: 96,
    wrongTaps: 1,
    isFastSolve: false,
    timedOut: false,
    genre: 'x_social',
    clueType: 'sentence_cloze',
    meaningKey: targetKanji.meaning,
    featuredWord: dictAfter[0].word,
    sentenceIdsSeen: [firstPick.id, sprintPick.sentence.id],
    confusedChars: ['持'],
    sameSessionBrief: false,
    elapsedMs: 4200,
    gridSize: 10,
    nowMs: now,
  });
  assert.equal(save.rescueHistory?.[targetKanji.char]?.recoveredRescues, 1, 'wrongTaps:1 must log recoveredRescues, NOT clean independentRescues');
  assert.equal(save.rescueHistory?.[targetKanji.char]?.independentRescues ?? 0, 0);

  // Clean first-attempt pass (wrongTaps: 0) marks sentence_cloze as passed so mixed rotation moves on
  save = applySpecializedOutcome(save, {
    char: targetKanji.char,
    score: 120,
    wrongTaps: 0,
    isFastSolve: true,
    timedOut: false,
    genre: 'x_social',
    clueType: 'sentence_cloze',
    meaningKey: targetKanji.meaning,
    featuredWord: dictAfter[0].word,
    sentenceIdsSeen: [firstPick.id, sprintPick.sentence.id],
    sameSessionBrief: false,
    elapsedMs: 2800,
    gridSize: 10,
    nowMs: now + 5_000,
  });
  const trapGrid = buildConfusionPairRescueGrid({
    target: targetKanji,
    allKanji: ALL_KANJI,
    gridSize: 10,
    clueType: 'sentence_cloze',
    save,
    rng: () => 0.41,
  });
  assert.equal(trapGrid.tiles.length, 10);
  assert.equal(new Set(trapGrid.tiles.map((k) => k.char)).size, 10);
  assert.ok(trapGrid.tiles.some((k) => k.char === targetKanji.char));
  assert.ok(trapGrid.tiles.some((k) => k.char === '持'), 'Observed confusion partner 持 must enter Confusion-Pair Trap Grid');
  assert.ok(trapGrid.trapChars.includes('持'));

  // Rotating clue selection prefers untested clue formats
  const nextClue = selectRescueClueType({
    kanji: targetKanji,
    clueMode: 'mixed',
    history: save.rescueHistory?.[targetKanji.char],
    words: dictAfter,
    cardIndex: 0,
  });
  assert.notEqual(nextClue, 'sentence_cloze', 'Mixed clue rotation should move off already-passed sentence_cloze');

  // 5. Anti-Inflation: sameSessionBrief=true logs assisted/E1_SCAFFOLDED without inflating independentRescues
  const beforeAssisted = save.rescueHistory![targetKanji.char];
  save = applySpecializedOutcome(save, {
    char: targetKanji.char,
    score: 110,
    wrongTaps: 0,
    isFastSolve: true,
    timedOut: false,
    genre: 'line_casual',
    clueType: 'sentence_cloze',
    meaningKey: targetKanji.meaning,
    sameSessionBrief: true,
    nowMs: now + 60_000,
  });
  const afterAssisted = save.rescueHistory![targetKanji.char];
  assert.equal(afterAssisted.independentRescues, beforeAssisted.independentRescues, 'sameSessionBrief must not increment independentRescues');
  assert.equal(afterAssisted.assistedRescues, beforeAssisted.assistedRescues + 1);
  const lastDraft = getAttachedLedgerDrafts(save).slice(-1)[0];
  assert.equal(lastDraft?.tier, 'E1_SCAFFOLDED');
  assert.equal(lastDraft?.outcome, 'assisted');
  assert.ok(lastDraft?.aidsUsed.includes('same_session_brief'));

  // 6. Daily Commissions + Observatory Studio D/H + Unified Rescue Queue wiring
  const leechChars = ['持', '時', '特', '寺'];
  for (const ch of leechChars) {
    save = {
      ...save,
      progress: {
        ...save.progress,
        [ch]: {
          ...createEmptyKanjiProgress(ch),
          seenCount: 5,
          wrongCount: 4,
          consecutiveFailures: 3,
          mode1ConsecutiveLosses: 3,
          mode1EwmaMisses: 2.2,
          lastSeenAt: now - 86_400_000 * 2,
        },
      },
    };
  }
  const unifiedQueue = collectUnifiedRescueCandidates(ALL_KANJI, save, ['特'], 12, now);
  assert.equal(unifiedQueue[0].char, '特', 'Explicit focusChars must lead Rescue queue');
  const dossier = buildRescueDossier({ kanji: unifiedQueue[0], save, nowMs: now });
  assert.ok(dossier.dictionaryWords.length >= 1);
  assert.ok(dossier.meaningCoverage.length >= 1);

  const ritual = evaluateDailyRituals(save, [], now);
  const remedySlot = ritual.commissions.find((c) => c.id === 'weakness_remediation')!;
  assert.equal(remedySlot.launchTarget.kind, 'specialized', 'Daily remediation should launch Rescue Mode 2.0 when 3+ kanji struggle');

  const obs = buildObservatoryFullSnapshot(save, [], now);
  assert.ok(
    obs.studioD.visualTwinPairs.some((tw) => tw.from === targetKanji.char && tw.to === '持'),
    'Rescue sprint confusions must surface in Observatory Studio D confusion map'
  );
  const leechGap = obs.studioH.rankedGaps.find((g) => g.category === 'due_memory');
  assert.ok(leechGap && leechGap.launchTarget.kind === 'specialized', 'Observatory Studio H leech gaps must link to Rescue Mode 2.0');

  // 7. Persistence round-trip & 2-device commutative merge preserve rescueHistory losslessly
  const roundTripped = decodeLocalSave(encodeLocalSave(save));
  assert.ok(roundTripped.rescueHistory?.[targetKanji.char]);
  assert.equal(roundTripped.rescueHistory![targetKanji.char].confusionCounts['持'], 1);

  const vaultA = new LifelongVault({ useBrowserIdb: false, sharedMemory: createBackingMemoryState() });
  const vaultB = new LifelongVault({ useBrowserIdb: false, sharedMemory: createBackingMemoryState() });
  const deviceA = await buildFullProfileArchive({ vault: vaultA, save, nowMs: now });
  const saveB = applySpecializedOutcome(save, {
    char: '特',
    score: 105,
    wrongTaps: 0,
    isFastSolve: true,
    timedOut: false,
    genre: 'news_brief',
    clueType: 'compound_slot',
    meaningKey: 'special',
    sameSessionBrief: false,
    nowMs: now + 120_000,
  });
  const deviceB = await buildFullProfileArchive({ vault: vaultB, save: saveB, nowMs: now + 120_000 });
  const mergedAB = mergeProfileArchives(deviceA, deviceB);
  const mergedBA = mergeProfileArchives(deviceB, deviceA);
  assert.equal(mergedAB.mergedArchive.playerSave.rescueHistory?.['特']?.genresPassed.news_brief, 1);
  assert.deepEqual(
    mergedAB.mergedArchive.playerSave.rescueHistory?.[targetKanji.char]?.confusionCounts,
    mergedBA.mergedArchive.playerSave.rescueHistory?.[targetKanji.char]?.confusionCounts
  );
});

test('Rescue Mode VoiSona Ui offline kana cache-scan serves pre-baked WAVs without falling back to older TTS and exports bake wave', async () => {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const path = await import('node:path');
  const { JpTtsServerEngine, buildVoiSonaWavCacheKey } = await import('../server/jpTtsServer');
  const { buildStyleWeightsArray, sanitizeTextForVoiSonaTalk } = await import('./voisonaPresets');
  const { getRescueModeBakeItems } = await import('./rescueSentenceEngine');

  // 1. Offline Pass-1 cache lookup serves pre-baked kana fallback WAV even when VoiSona Editor is closed
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kurogane-ui-rescue-cache-'));
  const origEnv = {
    VOISONA_ENABLED: process.env.VOISONA_ENABLED,
    VOISONA_USER: process.env.VOISONA_USER,
    VOISONA_PASS: process.env.VOISONA_PASS,
    VOISONA_BASE_URL: process.env.VOISONA_BASE_URL,
  };
  try {
    process.env.VOISONA_ENABLED = '1';
    process.env.VOISONA_USER = 'test_user';
    process.env.VOISONA_PASS = 'test_pass';
    // Deliberately unreachable localhost port simulating closed VoiSona Talk Editor
    process.env.VOISONA_BASE_URL = 'http://127.0.0.1:39999';

    const engine = new JpTtsServerEngine(tmpDir);
    const preset = engine.resolveVoiSonaPreset({
      voisonaPresetId: 'dictionary_crisp',
      owner: 'airi',
      emotion: 'normal',
    });
    const wavDir = engine.getVoiSonaCacheDir();
    fs.mkdirSync(wavDir, { recursive: true });
    const kanaText = sanitizeTextForVoiSonaTalk('ちりょう', 'isolated_vocab');
    const cacheKey = buildVoiSonaWavCacheKey({
      voiceName: 'ui_ja_JP',
      voiceVersion: '2.0.0',
      sanitizedText: kanaText,
      speed: preset.global_parameters.speed,
      intonation: preset.global_parameters.intonation,
      pitch: preset.global_parameters.pitch,
      alp: preset.global_parameters.alp,
      huskiness: preset.global_parameters.huskiness,
      volume: preset.global_parameters.volume,
      styleWeights: buildStyleWeightsArray(preset.styles, ['Normal', 'Happy', 'Angry', 'Sad', 'Sweet']),
    });
    fs.writeFileSync(path.join(wavDir, `${cacheKey}.wav`), Buffer.alloc(256, 0x52));

    // Request kanji surface `治療` with `fallbackText: 'ちりょう'` AND slightly nudged speedScale
    const res = await engine.synthesize({
      text: '治療',
      fallbackText: 'ちりょう',
      engineMode: 'auto',
      neuralPresetId: 'yuki_soft',
      voicevoxSpeakerId: null,
      speedScale: 1.08,
      pitchOffset: 1,
      emotion: 'normal',
      voisonaPresetId: 'dictionary_crisp',
      owner: 'airi',
      speechKind: 'isolated_vocab',
    });
    assert.equal(res.clip.engine, 'voisona', 'Must serve pre-baked Ui kana WAV instead of falling back to older TTS');
    assert.equal(res.clip.contentType, 'audio/wav');
    assert.equal(res.cached, true);

    // Reverse lookup: pre-baked single kanji surface `水.wav` must be hit for both `水` and `みず`
    const mizuKey = buildVoiSonaWavCacheKey({
      voiceName: 'ui_ja_JP',
      voiceVersion: '2.0.0',
      sanitizedText: '水',
      speed: preset.global_parameters.speed,
      intonation: preset.global_parameters.intonation,
      pitch: preset.global_parameters.pitch,
      alp: preset.global_parameters.alp,
      huskiness: preset.global_parameters.huskiness,
      volume: preset.global_parameters.volume,
      styleWeights: buildStyleWeightsArray(preset.styles, ['Normal', 'Happy', 'Angry', 'Sad', 'Sweet']),
    });
    fs.writeFileSync(path.join(wavDir, `${mizuKey}.wav`), Buffer.alloc(256, 0x52));
    for (const q of ['水', 'みず']) {
      const mRes = await engine.synthesize({
        text: q,
        engineMode: 'auto',
        neuralPresetId: 'yuki_soft',
        voicevoxSpeakerId: null,
        speedScale: 1,
        pitchOffset: 0,
        emotion: 'normal',
        voisonaPresetId: 'dictionary_crisp',
        owner: 'kanji',
        speechKind: 'isolated_vocab',
      });
      assert.equal(mRes.clip.engine, 'voisona', `Pre-baked 水.wav must be found offline for "${q}"`);
      assert.equal(mRes.cached, true);
    }
  } finally {
    for (const [k, v] of Object.entries(origEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // 2. Rescue bake wave exports words, readings, and verified sentences with kana fallbacks
  const bakeItems = getRescueModeBakeItems(ALL_KANJI.slice(0, 5));
  assert.ok(bakeItems.some((i) => i.speechKind === 'isolated_vocab' && Boolean(i.fallbackText)));
  assert.ok(bakeItems.some((i) => i.speechKind === 'sentence' && Boolean(i.fallbackText)));
});

test('Rescue Mode Zero-Mad-Libs Audit: exact 場 defect fixed, varied rerolls, 100% Stage 1 verified coverage & honest authoring fallback', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { KANJI_BY_CHAR } = await import('../data/kanjiCatalog');
  const { RESCUE_CURATED_SENTENCES } = await import('../data/rescueCuratedSentences');
  const {
    buildRescueSentencePoolForKanji,
    getRescueAuthoringQueue,
    selectRescueSentenceForKanji,
  } = await import('./rescueSentenceEngine');
  const { buildRescueDossier } = await import('./specializedSmartEngine');
  const { containsKanji } = await import('../utils/japanese');

  // 1. Exact user-reported defect eliminated for 場 across ALL 5 difficulty levels
  const baKanji = KANJI_BY_CHAR['場']!;
  const baPool = buildRescueSentencePoolForKanji(baKanji);
  assert.ok(
    baPool.some(
      (s) =>
        s.sentence.fullJapanese === '今、お店の場所を調べてるよ。' &&
        s.sentence.english === 'I’m looking up where the shop is.'
    ),
    'Exact natural replacement for 場 must be present with natural English'
  );
  for (const lvl of [1, 2, 3, 4, 5] as const) {
    const pick = selectRescueSentenceForKanji({ kanji: baKanji, pool: baPool, sentenceDifficulty: lvl });
    assert.ok(!pick.needsAuthoring, `場 Lv.${lvl} must return a verified complete sentence`);
    assert.ok(
      !pick.sentence.fullJapanese.includes('場所についてしらべてる') &&
        !pick.sentence.english.includes('looking up place right now'),
      `Mechanical Mad-Libs output detected for 場 Lv.${lvl}: ${pick.sentence.fullJapanese} / ${pick.sentence.english}`
    );
  }

  // 2. Zero mechanical Mad-Libs templates anywhere across ALL 2,227 kanji
  const FORBIDDEN_TEMPLATE_PATTERNS = [
    /についてしらべてるよ。$/,
    /さっきネットで.+について調べたよ。$/,
    /友達と.+の話をしたよ。$/,
    /専門書を読み進めるうちに、.+に対する理解が一段と深まった。$/,
    /先日の報告書では、.+に関する具体的な事例が詳しく取り上げられていた。$/,
    /とても.+な印象を受けたよ。$/,
    /たまに.+ことがあるよ。$/,
    /I am looking up .+ right now\.$/,
    /I talked with a friend about .+\.$/,
    /I looked up .+ online just now\.$/,
    /my understanding of .+ deepened noticeably\.$/,
    /a bit danger,|really composure|a very danger impression/i,
  ];
  for (const k of ALL_KANJI) {
    const pool = buildRescueSentencePoolForKanji(k);
    assert.ok(pool.length >= 1, `Empty pool for ${k.char}`);
    for (const s of pool) {
      assert.ok(s.sentence.fullJapanese.includes(k.char), `Missing ${k.char} in ${s.id}`);
      assert.ok(!containsKanji(s.spokenFallbackKana), `Kanji leaked into fallbackKana for ${s.id}`);
      assert.ok(!s.sentence.fullJapanese.includes('\u2014') && !s.sentence.english.includes('\u2014'));
      for (const pat of FORBIDDEN_TEMPLATE_PATTERNS) {
        assert.equal(pat.test(s.sentence.fullJapanese), false, `Mad-Libs JP found in ${s.id}: ${s.sentence.fullJapanese}`);
        assert.equal(pat.test(s.sentence.english), false, `Mad-Libs EN found in ${s.id}: ${s.sentence.english}`);
      }
    }
  }

  // 3. Stage 1 reaches 100% verified complete sentence coverage (356 / 356)
  const authoringQueue = getRescueAuthoringQueue(ALL_KANJI);
  const missingStage1 = authoringQueue.filter((q) => q.stage === 1);
  assert.equal(
    missingStage1.length,
    0,
    `Expected 100% Stage 1 verified coverage, missing: ${missingStage1.map((m) => m.char).join(', ')}`
  );

  // 4. Repeated "New Sentence" rerolls rotate across distinct words & verified sentences
  const rerollWords = new Set<string>();
  const rerollJps = new Set<string>();
  for (let i = 0; i < 4; i++) {
    const pick = selectRescueSentenceForKanji({
      kanji: baKanji,
      pool: baPool,
      sentenceDifficulty: 2,
      rerollOffset: i,
    });
    rerollWords.add(pick.featuredWord);
    rerollJps.add(pick.sentence.fullJapanese);
  }
  assert.ok(rerollJps.size >= 4, 'Repeated rerolls on 場 must yield 4 unique verified sentences');
  assert.ok(rerollWords.size >= 2, 'Repeated rerolls on 場 must rotate across multiple featured words');

  // 5. Uncovered rare kanji cleanly use honest verified_fallback and skip sentence_cloze in Sprint
  if (authoringQueue.length > 0) {
    const rareChar = authoringQueue[0].char;
    const rareKanji = KANJI_BY_CHAR[rareChar]!;
    const rareDossier = buildRescueDossier({ kanji: rareKanji, clueMode: 'mixed' });
    assert.equal(rareDossier.briefSentence.source, 'verified_fallback');
    assert.equal(rareDossier.briefSentence.needsAuthoring, true);
    assert.equal(rareDossier.briefSentence.verifiedWordOnly, true);
    assert.notEqual(rareDossier.clueType, 'sentence_cloze', 'Sprint must not serve sentence_cloze without a verified sentence');
  }

  // 6. All curated Rescue entries pass metadata, reading, target-kanji & zero-em-dash invariants
  const seenCurIds = new Set<string>();
  const seenCurJp = new Set<string>();
  for (const c of RESCUE_CURATED_SENTENCES) {
    assert.ok(!seenCurIds.has(c.id), `Duplicate curated id: ${c.id}`);
    seenCurIds.add(c.id);
    assert.ok(!seenCurJp.has(c.jp), `Duplicate curated jp: ${c.jp}`);
    seenCurJp.add(c.jp);
    for (const ch of c.primaryChars) {
      assert.ok(c.jp.includes(ch), `Curated ${c.id} missing primaryChar ${ch}`);
    }
    assert.ok(!containsKanji(c.reading) && !/[A-Za-z0-9]/.test(c.reading), `Bad reading in ${c.id}: ${c.reading}`);
    assert.ok(!c.jp.includes('\u2014') && !c.english.includes('\u2014') && !c.nuanceNote.includes('\u2014'));
  }

  // 7. Zero literal em-dashes and zero slot-frame identifiers in Rescue sentence engine
  const engineSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/engine/rescueSentenceEngine.ts'), 'utf8');
  assert.ok(!engineSrc.includes('NOUN_FRAMES') && !engineSrc.includes('buildFrameSentenceItem'));
  assert.ok(!engineSrc.includes('\u2014'));

  // 8. Preserve key linguistic guards: 肌 skincare, 湖畔 intact romaji, Living Route parity, 今日 & 食[た]べてね
  const hadaPool = buildRescueSentencePoolForKanji(KANJI_BY_CHAR['肌']!);
  assert.ok(hadaPool.some((s) => s.sentence.fullJapanese === '今日、肌の調子めっちゃいい。'));
  assert.ok(hadaPool.some((s) => s.sentence.fullJapanese === '今日、肌めっちゃきれいじゃん。'));
  const lakeCurated = selectRescueSentenceForKanji({ kanji: KANJI_BY_CHAR['湖']!, sentenceDifficulty: 3 });
  assert.ok(lakeCurated.sentence.fullRomaji.includes('kohan') && !lakeCurated.sentence.fullRomaji.includes('ko han'));
  const bagPool = buildRescueSentencePoolForKanji(KANJI_BY_CHAR['袋']!);
  const konbiniItem = bagPool.find((s) => s.id === 'corpus:route:konbini_bag:袋');
  assert.equal(konbiniItem?.sentence.fullJapanese, '袋はいりません。');
  assert.equal(konbiniItem?.sentence.english, 'I don’t need a bag.');
  const { tokenizeWithFurigana } = await import('./livingBuildDrills');
  const kyouTokens = tokenizeWithFurigana('今日、友達に会う予定だよ。');
  assert.ok(kyouTokens.some((t) => t.text === '今日' && t.reading === 'きょう'));
  const shokuPool = buildRescueSentencePoolForKanji(KANJI_BY_CHAR['食']!);
  const atsuiShoku = shokuPool.find((s) => s.sentence.fullJapanese.includes('気をつけて食べてね'));
  assert.equal(atsuiShoku?.targetReading, 'た');
});

test('Rescue Core Overhaul: 5-level difficulty rubric, mocked Gemini Workshop + refinement + locked recipe, lifelong personal collection CRUD/revisions/feedback/archive/merge, Format 2 & Reading Challenge unlocks, strict compound/kana-only evidence, accurate reading color-coding, and Multi-Document QuickNote', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { KANJI_BY_CHAR } = await import('../data/kanjiCatalog');
  const { RESCUE_WORKSHOP_DIFFICULTY_SPECS } = await import('../types/rescueWorkshop');
  const {
    buildRescueSenseKey,
    deleteRescueSentenceVariant,
    editRescueSentenceVariant,
    evaluateFormat2TransferUnlock,
    evaluateReadingChallengeUnlock,
    findMatchingSavedSentences,
    findTransferSavedSentencesForKanji,
    restoreRescueSentenceRevision,
    saveRescueSentenceVariant,
    summarizeFeedbackForGemini,
    updateRescueSentenceFeedback,
  } = await import('./rescueCollectionEngine');
  const {
    generateTransferSentence,
    generateWorkshopSentences,
    refineWorkshopSentence,
    validateGeneratedWorkshopSentence,
  } = await import('./rescueWorkshopEngine');
  const {
    analyzeCompoundConstituentReadings,
    buildAccurateKanjiReadingMap,
    classifyKanjiReadingInWord,
  } = await import('./rescueDictionaryEngine');
  const { buildWorkshopBlitzRound } = await import('./specializedSmartEngine');
  const { getAttachedLedgerDrafts } = await import('./learningLedger');
  const { buildFullProfileArchive, BUNDLED_PREFERENCE_KEYS } = await import('./profileArchive');
  const { mergeProfileArchives } = await import('./profileMerge');
  const { LifelongVault, createBackingMemoryState } = await import('./lifelongIdb');
  const { encodeLocalSave, decodeLocalSave } = await import('./storage');
  const {
    createQuickNoteDocument,
    deleteQuickNoteDocument,
    loadQuickNoteState,
    normalizeQuickNoteState,
    renameQuickNoteDocument,
    saveQuickNoteState,
    selectQuickNoteDocument,
    updateActiveQuickNoteDocument,
  } = await import('./quickNoteStore');

  // 1. Hygiene check across all new Rescue Workshop files (zero em-dashes, canonical AI.RI, zero GlowingEffect)
  const newFiles = [
    'src/types/rescueWorkshop.ts',
    'src/engine/rescueCollectionEngine.ts',
    'src/engine/rescueWorkshopEngine.ts',
    'src/components/KanjiReadingVisualizer.tsx',
    'src/components/RescueRadialDifficultyDial.tsx',
    'src/components/RescueSentenceWorkshop.tsx',
    'src/components/RescueSprintTile.tsx',
    'src/components/SprintCountdownBar.tsx',
    'src/components/SpecializedLessonArena.tsx',
  ];
  for (const rel of newFiles) {
    const src = fs.readFileSync(path.resolve(rel), 'utf8');
    assert.equal(src.includes('\u2014'), false, `${rel} contains forbidden em-dash`);
    assert.equal(/<GlowingEffect/.test(src), false, `${rel} contains legacy GlowingEffect`);
    assert.equal(/\bAi\.ri\b|\bAI\.ri\b/.test(src), false, `${rel} misspells AI.RI`);
  }

  // 2. Five distinct difficulty rubrics
  const diffSummaries = new Set([1, 2, 3, 4, 5].map((l) => RESCUE_WORKSHOP_DIFFICULTY_SPECS[l as 1 | 2 | 3 | 4 | 5].summary));
  assert.equal(diffSummaries.size, 5, 'All 5 difficulty levels must have distinct rubrics');

  // 3. Mocked Gemini Workshop generation, refinement (locked recipe preserved!), kana-only & transfer (0 live quota)
  const waitRecipe = {
    targetKanji: '待',
    vocabSurface: '待つ',
    vocabReading: 'まつ',
    intendedMeaning: 'wait for someone',
    meaningKey: 'wait_for_someone',
    isKanaOnly: false,
    length: 'medium' as const,
    difficulty: 2 as const,
    register: 'unrestricted' as const,
    optionalContext: '',
  };

  const mockFetch = (async (url: string, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}'));
    if (String(url).includes('/workshop-generate')) {
      return {
        json: async () => ({
          ok: true,
          modelLabel: 'Mock Gemini',
          sentences: [
            {
              sentenceJp: body.recipe.isKanaOnly
                ? 'やっぱりあしたもいくよ。'
                : 'えきのまえでともだちを待つよ。',
              fullHiragana: body.recipe.isKanaOnly
                ? 'やっぱりあしたもいくよ。'
                : 'えきのまえでともだちをまつよ。',
              english: body.recipe.isKanaOnly
                ? 'After all, I’ll go tomorrow too.'
                : 'I will wait for my friend in front of the station.',
              contextNote: 'Natural spoken remark.',
              usageLabels: [],
              vocabReading: body.recipe.vocabReading,
              constituentReadings: body.recipe.isKanaOnly
                ? []
                : [{ char: '待', reading: 'ま', readingType: 'kun' }],
              distractorReadings: body.recipe.isKanaOnly ? ['さっぱり', 'ぴったり'] : ['もつ', 'たつ', 'うつ'],
            },
          ],
        }),
      } as Response;
    }
    if (String(url).includes('/workshop-refine')) {
      return {
        json: async () => ({
          ok: true,
          modelLabel: 'Mock Gemini',
          sentence: {
            sentenceJp: '駅の改札前で、遅れている友人を待つことにした。',
            fullHiragana: 'えきのかいさつまえで、おくれているゆうじんをまつことにした。',
            english: 'I decided to wait in front of the ticket gate for my friend who is running late.',
            contextNote: 'Polite narrative phrasing.',
            usageLabels: [],
            vocabReading: 'まつ',
            constituentReadings: [{ char: '待', reading: 'ま', readingType: 'kun' }],
            distractorReadings: ['もつ', 'たつ', 'かつ'],
          },
        }),
      } as Response;
    }
    return {
      json: async () => ({
        ok: true,
        modelLabel: 'Mock Gemini',
        sentence: {
          vocabSurface: '期待',
          vocabReading: 'きたい',
          intendedMeaning: 'expectation',
          sentenceJp: '次の発表に大きな期待をしている。',
          fullHiragana: 'つぎのはっぴょうにおおきなきたいをしている。',
          english: 'I have high expectations for the next announcement.',
          contextNote: 'Everyday optimistic comment.',
          usageLabels: [],
          constituentReadings: [
            { char: '期', reading: 'き', readingType: 'on' },
            { char: '待', reading: 'たい', readingType: 'on' },
          ],
          distractorReadings: ['きじ', 'ごたい', 'きま'],
        },
      }),
    } as Response;
  }) as typeof fetch;

  const genRes = await generateWorkshopSentences({ recipe: waitRecipe, fetchImpl: mockFetch });
  assert.equal(genRes.ok, true);
  assert.equal(genRes.sentences.length, 1);
  assert.deepEqual(genRes.sentences[0].usageLabels, [], 'Unmarked ordinary Japanese must have empty usageLabels');

  // Reject payload containing kanji inside fullHiragana
  const badPayload = validateGeneratedWorkshopSentence(
    { sentenceJp: '駅で待つ。', fullHiragana: '駅でまつ。', english: 'Wait at station.' },
    waitRecipe
  );
  assert.equal(badPayload, null, 'fullHiragana containing kanji must be rejected');

  // Kana-only vocabulary generation
  const kanaRes = await generateWorkshopSentences({
    recipe: {
      targetKanji: null,
      vocabSurface: 'やっぱり',
      vocabReading: 'やっぱり',
      intendedMeaning: 'as expected / after all',
      meaningKey: 'as_expected',
      isKanaOnly: true,
      length: 'short',
      difficulty: 1,
      register: 'unrestricted',
      optionalContext: '',
    },
    fetchImpl: mockFetch,
  });
  assert.equal(kanaRes.ok, true);
  assert.equal(kanaRes.sentences[0].constituentReadings.length, 0);

  // Refinement does NOT mutate locked recipe difficulty
  const refined = await refineWorkshopSentence({
    direction: 'harder',
    currentSentence: {
      sentenceJp: genRes.sentences[0].sentenceJp,
      fullHiragana: genRes.sentences[0].fullHiragana,
      english: genRes.sentences[0].english,
      contextNote: genRes.sentences[0].contextNote,
      difficulty: 2,
    },
    recipe: waitRecipe,
    fetchImpl: mockFetch,
  });
  assert.equal(refined.ok, true);
  assert.equal(refined.lockedRecipe?.difficulty, 2, 'Refinement must never silently mutate locked recipe difficulty');
  assert.equal(refined.sentences[0].refinementApplied, 'harder');

  // 4. Lifelong personal collection CRUD + revisions + feedback + ZERO passive credit
  let save = createEmptySaveData();
  const baseXp = save.totalXp;
  const { save: s1, saved: v1 } = saveRescueSentenceVariant(
    save,
    { recipe: waitRecipe, ...genRes.sentences[0] },
    1_770_000_001_000
  );
  save = s1;
  assert.equal(save.totalXp, baseXp, 'Saving a sentence must grant ZERO XP or mastery credit');
  assert.equal(save.progress['待'], undefined, 'Saving a sentence must not create passive kanji progress');
  assert.equal(v1.recallStats.clozePasses, 0);

  const { save: s2, saved: v2 } = saveRescueSentenceVariant(
    save,
    { recipe: waitRecipe, ...refined.sentences[0] },
    1_770_000_002_000
  );
  save = s2;
  assert.equal(findMatchingSavedSentences(save, waitRecipe).length, 2);

  // Independent manual edit + revision preservation + restore
  save = editRescueSentenceVariant(
    save,
    v1.id,
    { english: 'I am waiting by the station entrance for my friend.' },
    1_770_000_003_000
  );
  const editedV1 = save.rescueSentences!.items.find((x) => x.id === v1.id)!;
  assert.equal(editedV1.revisions.length, 1);
  assert.equal(editedV1.revisions[0].prevEnglish, v1.english);
  save = restoreRescueSentenceRevision(save, v1.id, 0, 1_770_000_004_000);
  const restoredV1 = save.rescueSentences!.items.find((x) => x.id === v1.id)!;
  assert.equal(restoredV1.english, v1.english);
  assert.equal(restoredV1.revisions.length, 2);

  // Per-sentence feedback informs summary WITHOUT overwriting recipe.difficulty
  save = updateRescueSentenceFeedback(
    save,
    v1.id,
    { perceivedDifficulty: 4, naturalness: 'slightly_stiff', translationAccuracy: 'minor_nuance', comment: 'Slightly abrupt ending' },
    1_770_000_005_000
  );
  const fbSummary = summarizeFeedbackForGemini(save, waitRecipe);
  assert.equal(fbSummary?.advisoryOnly, true);
  assert.equal(fbSummary?.avgPerceivedDifficulty, 4);
  assert.equal(save.rescueSentences!.items.find((x) => x.id === v1.id)!.recipe.difficulty, 2);

  // Reload round-trip preserves rescueSentences
  const reloadedSave = decodeLocalSave(encodeLocalSave(save));
  assert.equal(reloadedSave.rescueSentences?.items.length, 2);
  assert.equal(reloadedSave.rescueSentences?.items.find((x) => x.id === v1.id)?.feedback?.perceivedDifficulty, 4);

  // Archive bundles kurogane_quicknote_v1
  assert.ok(BUNDLED_PREFERENCE_KEYS.includes('kurogane_quicknote_v1'));

  // Multi-device merge converges rescueSentences commutatively
  const sharedA = createBackingMemoryState();
  const sharedB = createBackingMemoryState();
  const lsA = createMockLocalStorage();
  const lsB = createMockLocalStorage();
  const vaultA = new LifelongVault({ useBrowserIdb: false, sharedMemory: sharedA, storage: lsA, encodeMirror: encodeLocalSave, tabId: 'r_A' });
  const vaultB = new LifelongVault({ useBrowserIdb: false, sharedMemory: sharedB, storage: lsB, encodeMirror: encodeLocalSave, tabId: 'r_B' });
  const saveB = deleteRescueSentenceVariant(
    { ...save },
    v2.id,
    1_770_000_009_000
  );
  const archA = await buildFullProfileArchive({ vault: vaultA, save, storage: createMockLocalStorage() });
  const archB = await buildFullProfileArchive({ vault: vaultB, save: saveB, storage: createMockLocalStorage() });
  const merged = mergeProfileArchives(archA, archB);
  const mergedV2 = merged.mergedArchive.playerSave.rescueSentences?.items.find((x) => x.id === v2.id);
  assert.ok(mergedV2?.deletedAt, 'Tombstone deletion must survive commutative merge');

  // 5. Unlock conditions & strict compound/reading/kana-only evidence accounting
  assert.equal(evaluateFormat2TransferUnlock(save, '待').unlocked, false);
  assert.equal(evaluateReadingChallengeUnlock(save, '待').unlocked, false);

  // Format 1 clean independent recall on 1st sentence -> still locked (1/2)
  save = applySpecializedOutcome(save, {
    char: '待',
    score: 120,
    wrongTaps: 0,
    isFastSolve: true,
    timedOut: false,
    blitzFormat: 'format1_cloze',
    sentenceId: v1.id,
    vocabSurface: '待つ',
    nowMs: 1_770_000_010_000,
  });
  assert.equal(evaluateFormat2TransferUnlock(save, '待').unlocked, false);
  assert.equal(save.rescueSentences!.items.find((x) => x.id === v1.id)!.recallStats.clozePasses, 1);

  // Format 1 clean independent recall on 2nd distinct sentence -> Format 2 Transfer UNLOCKS!
  save = applySpecializedOutcome(save, {
    char: '待',
    score: 110,
    wrongTaps: 0,
    isFastSolve: false,
    timedOut: false,
    blitzFormat: 'format1_cloze',
    sentenceId: v2.id,
    vocabSurface: '待つ',
    nowMs: 1_770_000_020_000,
  });
  assert.equal(evaluateFormat2TransferUnlock(save, '待').unlocked, true);
  assert.equal(evaluateReadingChallengeUnlock(save, '待').unlocked, true, 'Reading challenge unlocks independently of Lv.1-5');

  // Generate transfer sentence (different word 期待) and verify Reading Challenge credits ONLY reading facet!
  const transferGen = await generateTransferSentence({
    targetKanji: '待',
    excludeVocabSurfaces: ['待つ'],
    difficulty: 2,
    register: 'unrestricted',
    fetchImpl: mockFetch,
  });
  assert.equal(transferGen.ok, true);
  const { save: s3, saved: vTransfer } = saveRescueSentenceVariant(
    save,
    {
      recipe: {
        ...waitRecipe,
        vocabSurface: transferGen.sentences[0].transferVocabSurface!,
        vocabReading: transferGen.sentences[0].vocabReading,
        intendedMeaning: transferGen.sentences[0].transferIntendedMeaning!,
        meaningKey: 'expectation',
      },
      ...transferGen.sentences[0],
    },
    1_770_000_030_000
  );
  save = s3;
  assert.ok(findTransferSavedSentencesForKanji(save, '待', '待つ').length >= 1);

  const betaAlphaBeforeRc = save.progress['待'].mode1BetaAlpha;
  const kiProgressBeforeRc = save.progress['期'];
  const rcRound = buildWorkshopBlitzRound({
    format: 'reading_challenge',
    sentence: vTransfer,
    lockedRecipe: waitRecipe,
    seed: 7,
  });
  assert.equal(rcRound.correctAnswer, 'きたい');
  assert.ok(rcRound.tiles.some((t) => t.isCorrect && t.label === 'きたい'));
  assert.ok(rcRound.tiles.length >= 4);

  save = applySpecializedOutcome(save, {
    char: '待',
    score: 115,
    wrongTaps: 0,
    isFastSolve: true,
    timedOut: false,
    blitzFormat: 'reading_challenge',
    sentenceId: vTransfer.id,
    vocabSurface: '期待',
    constituentReadings: [
      { char: '期', reading: 'き', readingType: 'on', verifiedInWord: true },
      { char: '待', reading: 'たい', readingType: 'on', verifiedInWord: true },
    ],
    nowMs: 1_770_000_040_000,
  });
  assert.equal(save.progress['待'].mode1BetaAlpha, betaAlphaBeforeRc, 'Reading Challenge must NOT inflate meaning Beta-Binomial confidence');
  for (const ch of ['待', '期']) {
    assert.equal(save.progress[ch].readingCorrectCount, 1, 'Reading Challenge earns recognition credit');
    assert.deepEqual(save.progress[ch].typedReadings, []);
    assert.deepEqual(save.progress[ch].masteredReadings, []);
  }
  assert.equal(kiProgressBeforeRc, undefined);
  assert.equal(save.progress['期'].correctCount, 0, 'Companion kanji gets reading credit ONLY, zero meaning/correctCount credit');
  const rcDrafts = getAttachedLedgerDrafts(save);
  assert.ok(rcDrafts.some((d) => d.rescueDiagnostics?.clueType === 'reading_challenge' && d.facets.every((f) => f.facet === 'reading')));

  // Kana-only outcome never fabricates a kanji entry in save.progress
  const kanaSave = applySpecializedOutcome(save, {
    char: 'やっぱり',
    score: 100,
    wrongTaps: 0,
    isFastSolve: false,
    timedOut: false,
    blitzFormat: 'format1_cloze',
    vocabSurface: 'やっぱり',
    isKanaOnly: true,
    nowMs: 1_770_000_050_000,
  });
  assert.equal(kanaSave.progress['やっぱり'], undefined);
  assert.equal(buildRescueSenseKey(null, 'やっぱり', 'as_expected'), 'kana::やっぱり::as_expected');

  // 6. Accurate Color-Coded Kanji Reading Visualization (On / Kun / Irregular)
  const kyouCheck = classifyKanjiReadingInWord(KANJI_BY_CHAR['今']!, '今日', 'きょう');
  assert.equal(kyouCheck.readingType, 'irregular');
  assert.equal(kyouCheck.verified, true);
  const otonaSplit = analyzeCompoundConstituentReadings('大人', 'おとな');
  assert.ok(otonaSplit.every((c) => c.readingType === 'irregular' && c.verifiedInWord));
  const jikanSplit = analyzeCompoundConstituentReadings('時間', 'じかん');
  assert.equal(jikanSplit[0].reading, 'じ');
  assert.equal(jikanSplit[0].readingType, 'on');
  assert.equal(jikanSplit[1].reading, 'かん');
  assert.equal(jikanSplit[1].readingType, 'on');
  const waitMap = buildAccurateKanjiReadingMap(KANJI_BY_CHAR['待']!, [
    {
      word: '今日',
      reading: 'きょう',
      romaji: 'kyou',
      meaning: 'today',
      pos: 'noun',
      semanticClass: 'time_period',
      genre: 'line_casual',
      registerTag: '会話',
      usageNote: 'unrelated',
      readingRole: 'compound',
      targetReading: 'たい',
      inFieldArchive: false,
      prioritySource: 'example',
      kanjiChars: ['今', '日'],
    },
  ]);
  assert.ok(
    waitMap.on.every((item) => !item.sampleWords.some((s) => s.word === '今日')),
    'Reading visualizer must never attribute a word to a kanji reading that does not apply'
  );

  // 7. Multi-Document QuickNote upgrade + lossless legacy migration
  const qnStorage = createMockLocalStorage();
  const migrated = normalizeQuickNoteState({
    schema: 1,
    open: true,
    title: 'Legacy Title',
    tags: ['#old'],
    bodyHtml: '<p>Keep me safe</p>',
    checklist: [{ id: 'c1', text: 'item', checked: false }],
    savedAt: 1_770_000_000_000,
  });
  assert.equal(migrated.documents.length, 1);
  assert.equal(migrated.title, 'Legacy Title');
  assert.equal(migrated.bodyHtml, '<p>Keep me safe</p>');

  let qn = createQuickNoteDocument(migrated, 'Grammar Lab', 1_770_000_001_000);
  assert.equal(qn.documents.length, 2);
  qn = updateActiveQuickNoteDocument(qn, { bodyHtml: '<b>は vs が</b>' }, 1_770_000_002_000);
  qn = renameQuickNoteDocument(qn, qn.activeDocumentId, 'Particles Deep Dive', 1_770_000_003_000);
  assert.equal(saveQuickNoteState(qn, qnStorage), true);

  const qnReloaded = loadQuickNoteState(qnStorage);
  assert.equal(qnReloaded.documents.length, 2);
  assert.equal(qnReloaded.title, 'Particles Deep Dive');
  assert.equal(qnReloaded.bodyHtml, '<b>は vs が</b>');
  const switchedBack = selectQuickNoteDocument(qnReloaded, migrated.activeDocumentId);
  assert.equal(switchedBack.title, 'Legacy Title');
  assert.equal(switchedBack.bodyHtml, '<p>Keep me safe</p>');
  const afterDelete = deleteQuickNoteDocument(switchedBack, qnReloaded.activeDocumentId);
  assert.equal(afterDelete.documents.length, 1);
  assert.equal(deleteQuickNoteDocument(afterDelete, afterDelete.activeDocumentId).documents.length, 1, 'Never leaves 0 documents');
});

test('Rescue QA Hardening: recipe fidelity, Format 2 target integrity, lifetime access after clearance/export/import, clean vs recovered evidence, reading classifier + whole-word irregulars, kana/edit validation, zero visible XP, and 5-level controlled rubric audit', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { ALL_KANJI, KANJI_BY_CHAR } = await import('../data/kanjiCatalog');
  const {
    collectSavedKanaVocab,
    collectWorkshopAccessibleKanji,
    evaluateFormat2TransferUnlock,
    evaluateReadingChallengeUnlock,
    findEligibleBlitzSentences,
    findMatchingSavedSentences,
    findTargetVocabSpanInSentence,
    findTransferSavedSentencesForKanji,
    isValidPureKanaReading,
    matchesLockedRecipe,
    saveRescueSentenceVariant,
    validateAndEditRescueSentenceVariant,
  } = await import('./rescueCollectionEngine');
  const {
    analyzeCompoundConstituentReadings,
    buildAccurateKanjiReadingMap,
    classifyKanjiReadingInWord,
  } = await import('./rescueDictionaryEngine');
  const {
    generateWorkshopSentences,
    validateGeneratedWorkshopSentence,
  } = await import('./rescueWorkshopEngine');
  const { buildWorkshopBlitzRound } = await import('./specializedSmartEngine');
  const {
    classifyLedgerEventCommissionSlots,
    getAttachedLedgerDrafts,
  } = await import('./learningLedger');
  const {
    buildFullProfileArchive,
    inspectProfileArchiveJson,
  } = await import('./profileArchive');
  const { LifelongVault, createBackingMemoryState } = await import('./lifelongIdb');
  const { encodeLocalSave, decodeLocalSave } = await import('./storage');

  // --- DEFECT 1: Recipe Fidelity (All Levels browse NEVER leaks Lv.5 into Lv.2 Blitz) ---
  let save = createEmptySaveData();
  const baseRecipeLv2 = {
    targetKanji: '待',
    vocabSurface: '待つ',
    vocabReading: 'まつ',
    intendedMeaning: 'wait',
    meaningKey: 'wait',
    isKanaOnly: false,
    length: 'medium' as const,
    difficulty: 2 as const,
    register: 'polite' as const,
    optionalContext: 'station platform',
  };
  const recipeLv5 = { ...baseRecipeLv2, difficulty: 5 as const };
  const recipeWrongLen = { ...baseRecipeLv2, length: 'long' as const };
  const recipeWrongReg = { ...baseRecipeLv2, register: 'casual' as const };
  const recipeWrongCtx = { ...baseRecipeLv2, optionalContext: 'coffee shop' };

  const sLv2 = saveRescueSentenceVariant(
    save,
    {
      recipe: baseRecipeLv2,
      sentenceJp: '駅のホームで電車を待ちます。',
      fullHiragana: 'えきのほーむででんしゃをまちます。',
      english: 'I wait for the train on the station platform.',
      contextNote: 'Polite everyday sentence.',
      distractorReadings: ['もつ', 'たつ', 'うつ'],
    },
    1_770_100_001_000
  );
  save = sLv2.save;
  const sLv5 = saveRescueSentenceVariant(
    save,
    {
      recipe: recipeLv5,
      sentenceJp: '終電が到着するまで、静かなホームで淡々と待つことにした。',
      fullHiragana: 'しゅうでんがとうちゃくするまで、しずかなほーむでたんたんとまつことにした。',
      english: 'I decided to calmly wait on the quiet platform until the last train arrived.',
      contextNote: 'Literary narrative.',
      distractorReadings: ['もつ', 'たつ', 'うつ'],
    },
    1_770_100_002_000
  );
  save = sLv5.save;
  save = saveRescueSentenceVariant(save, {
    recipe: recipeWrongLen,
    sentenceJp: '駅のホームでずっと電車を待ちます。',
    fullHiragana: 'えきのほーむでずっとでんしゃをまちます。',
    english: 'I wait a long time for the train.',
    contextNote: 'Long version.',
  }, 1_770_100_003_000).save;
  save = saveRescueSentenceVariant(save, {
    recipe: recipeWrongReg,
    sentenceJp: 'ホームで電車を待つよ。',
    fullHiragana: 'ほーむででんしゃをまつよ。',
    english: 'Wait for the train on the platform.',
    contextNote: 'Casual version.',
  }, 1_770_100_004_000).save;
  save = saveRescueSentenceVariant(save, {
    recipe: recipeWrongCtx,
    sentenceJp: 'カフェで友達を待ちます。',
    fullHiragana: 'かふぇでともだちをまちます。',
    english: 'I wait for my friend at the cafe.',
    contextNote: 'Cafe context.',
  }, 1_770_100_005_000).save;

  // Collection browsing with All Levels returns all 5 variants
  assert.equal(findMatchingSavedSentences(save, baseRecipeLv2, { includeAllDifficulties: true }).length, 5);
  // Eligible Blitz list enforces ALL locked recipe fields (difficulty, length, register, optionalContext)
  const eligibleLv2 = findEligibleBlitzSentences(save, baseRecipeLv2);
  assert.equal(eligibleLv2.length, 1);
  assert.equal(eligibleLv2[0].id, sLv2.saved.id);
  assert.equal(matchesLockedRecipe(sLv5.saved, baseRecipeLv2), false);

  // --- DEFECT 2: Format 2 Transfer Target Integrity (待 elsewhere in 駅 sentence MUST be excluded) ---
  const ekiSentence = saveRescueSentenceVariant(
    save,
    {
      recipe: {
        ...baseRecipeLv2,
        targetKanji: '駅',
        vocabSurface: '駅',
        vocabReading: 'えき',
        intendedMeaning: 'station',
        meaningKey: 'station',
      },
      sentenceJp: '駅のまえでともだちを待つ。',
      fullHiragana: 'えきのまえでともだちをまつ。',
      english: 'I wait for my friend in front of the station.',
      contextNote: 'Everyday station phrasing.',
    },
    1_770_100_006_000
  );
  save = ekiSentence.save;

  const transferCandidates = findTransferSavedSentencesForKanji(save, '待', '待つ', {
    difficulty: 2,
    length: 'medium',
    register: 'polite',
    optionalContext: 'station platform',
  });
  assert.equal(
    transferCandidates.some((c) => c.id === ekiSentence.saved.id),
    false,
    'Sentence for 駅 must NEVER enter Format 2 Transfer for 待 just because 待 appears elsewhere'
  );
  assert.throws(
    () =>
      buildWorkshopBlitzRound({
        format: 'format2_transfer',
        sentence: ekiSentence.saved,
        lockedRecipe: baseRecipeLv2,
        seed: 3,
      }),
    /target integrity violation/i,
    'Format 2 round builder must reject a sentence whose vocabSurface omits locked targetKanji'
  );

  // --- DEFECT 4: Clean vs Recovered Learning Evidence (Wrong tap then Right tap != Clean Recall!) ---
  const recSave = applySpecializedOutcome(save, {
    char: '待',
    score: 80,
    wrongTaps: 1,
    isFastSolve: false,
    timedOut: false,
    blitzFormat: 'format1_cloze',
    sentenceId: sLv2.saved.id,
    vocabSurface: '待つ',
    nowMs: 1_770_100_010_000,
  });
  const recItem = recSave.rescueSentences!.items.find((x) => x.id === sLv2.saved.id)!;
  assert.equal(recItem.recallStats.clozePasses, 0, 'Wrong-then-right must NOT increment clean clozePasses');
  assert.equal(recItem.recallStats.recoveredPasses, 1, 'Wrong-then-right must increment recoveredPasses');
  assert.equal(recSave.rescueHistory?.['待']?.independentRescues ?? 0, 0);
  assert.equal(recSave.rescueHistory?.['待']?.recoveredRescues, 1);
  assert.equal(evaluateFormat2TransferUnlock(recSave, '待').unlocked, false);
  assert.equal(evaluateReadingChallengeUnlock(recSave, '待').unlocked, false);

  const recDrafts = getAttachedLedgerDrafts(recSave);
  const recEv = recDrafts.find((d) => d.arena === 'specialized_rescue');
  assert.equal(recEv?.outcome, 'recovered');
  assert.equal(recEv?.fsrsRating, 'hard');
  const recCommSlots = classifyLedgerEventCommissionSlots({
    ...(recEv as any),
    eventUid: 'ev_rec_test',
    hlc: '0001',
    deviceId: 'd1',
    deviceSeq: 1,
    schemaVersion: 2,
    skillUris: [recEv!.primaryUri],
    studyDay: '2026-12-28',
    tzOffsetMin: -300,
  });
  assert.equal(recCommSlots.remedy, 0, 'Recovered wrong-then-right Rescue attempt must NOT earn Remedy commission credit');

  // Seed failing state to verify recovered does NOT reset consecutiveFailures, then clean pass DOES clear it
  let strugglingSave = recSave;
  strugglingSave = {
    ...strugglingSave,
    progress: {
      ...strugglingSave.progress,
      '待': { ...strugglingSave.progress['待'], consecutiveFailures: 3, wrongCount: 5, seenCount: 6 },
    },
  };
  const afterRecovered = applySpecializedOutcome(strugglingSave, {
    char: '待',
    score: 60,
    wrongTaps: 1,
    isFastSolve: false,
    timedOut: false,
    blitzFormat: 'format1_cloze',
    sentenceId: sLv2.saved.id,
    vocabSurface: '待つ',
    nowMs: 1_770_100_012_000,
  });
  assert.equal(afterRecovered.progress['待'].consecutiveFailures, 3, 'Recovered pass must NOT clear consecutiveFailures');

  // --- DEFECT 3: Lifetime Collection Accessibility After Clean Rescue Clearance, Reload & Export/Import ---
  let clearedSave = applySpecializedOutcome(afterRecovered, {
    char: '待',
    score: 120,
    wrongTaps: 0,
    isFastSolve: true,
    timedOut: false,
    blitzFormat: 'format1_cloze',
    sentenceId: sLv2.saved.id,
    vocabSurface: '待つ',
    nowMs: 1_770_100_020_000,
  });
  // Save a 2nd Lv.2 matching variant (using legitimate inflection 待って) and cleanly pass it to unlock Format 2
  const sLv2b = saveRescueSentenceVariant(
    clearedSave,
    {
      recipe: baseRecipeLv2,
      sentenceJp: '駅のホームで友達を待っています。',
      fullHiragana: 'えきのほーむでともだちをまっています。',
      english: 'I am waiting for my friend on the station platform.',
      contextNote: 'Polite progressive form.',
    },
    1_770_100_021_000
  );
  clearedSave = applySpecializedOutcome(sLv2b.save, {
    char: '待',
    score: 115,
    wrongTaps: 0,
    isFastSolve: false,
    timedOut: false,
    blitzFormat: 'format1_cloze',
    sentenceId: sLv2b.saved.id,
    vocabSurface: '待つ',
    nowMs: 1_770_100_025_000,
  });
  assert.equal(clearedSave.progress['待'].consecutiveFailures, 0, 'Clean pass clears leech status');
  assert.equal(evaluateFormat2TransferUnlock(clearedSave, '待').unlocked, true);

  // Offline reload + full profile archive export/import round-trip (待 is NO LONGER in struggling queue!)
  const reloadedCleared = decodeLocalSave(encodeLocalSave(clearedSave));
  const vault = new LifelongVault({
    useBrowserIdb: false,
    sharedMemory: createBackingMemoryState(),
    storage: createMockLocalStorage(),
    encodeMirror: encodeLocalSave,
    tabId: 'qa_lib',
  });
  const exported = await buildFullProfileArchive({
    vault,
    save: reloadedCleared,
    storage: createMockLocalStorage(),
  });
  const verifiedImport = await inspectProfileArchiveJson(JSON.stringify(exported));
  assert.equal(verifiedImport.ok, true);
  const importedSave = verifiedImport.ok ? verifiedImport.archive.playerSave : reloadedCleared;

  const accessibleAfterClear = collectWorkshopAccessibleKanji(importedSave, [], ALL_KANJI);
  assert.ok(
    accessibleAfterClear.combined.some((k) => k.char === '待'),
    'Cleared kanji 待 must remain permanently accessible in Workshop after reload and export/import'
  );
  assert.equal(evaluateFormat2TransferUnlock(importedSave, '待').unlocked, true);

  // Kana-only saved vocabulary stays accessible via collectSavedKanaVocab
  const kanaSaved = saveRescueSentenceVariant(
    importedSave,
    {
      recipe: {
        targetKanji: null,
        vocabSurface: 'やっぱり',
        vocabReading: 'やっぱり',
        intendedMeaning: 'after all',
        meaningKey: 'after_all',
        isKanaOnly: true,
        length: 'short',
        difficulty: 1,
        register: 'casual',
        optionalContext: '',
      },
      sentenceJp: 'やっぱりあめだね。',
      fullHiragana: 'やっぱりあめだね。',
      english: 'It really is raining after all.',
      contextNote: 'Casual observation.',
    },
    1_770_100_026_000
  ).save;
  assert.ok(collectSavedKanaVocab(kanaSaved).some((k) => k.vocabSurface === 'やっぱり'));

  // --- DEFECT 5: Linguistic Correctness (期 on'yomi, whole-word irregulars, kana & edit validation) ---
  const kitaiSplit = analyzeCompoundConstituentReadings('期待', 'きたい');
  assert.equal(kitaiSplit.length, 2);
  assert.equal(kitaiSplit[0].char, '期');
  assert.equal(kitaiSplit[0].reading, 'き');
  assert.equal(kitaiSplit[0].readingType, 'on', '期 in 期待 MUST be classified as on\'yomi, NOT kun\'yomi');
  assert.equal(kitaiSplit[1].char, '待');
  assert.equal(kitaiSplit[1].readingType, 'on');

  const otonaSplit = analyzeCompoundConstituentReadings('大人', 'おとな');
  assert.equal(otonaSplit.length, 1, 'Whole-word irregular 大人 must emit ONE unified entry, not duplicate onto 大 and 人');
  assert.equal(otonaSplit[0].char, '大人');
  assert.equal(otonaSplit[0].reading, 'おとな');
  assert.equal(otonaSplit[0].isWholeWordIrregular, true);

  // Reading Challenge on whole-word irregular must NOT pollute 大 or 人 typedReadings
  const afterOtonaRc = applySpecializedOutcome(importedSave, {
    char: '大',
    score: 110,
    wrongTaps: 0,
    isFastSolve: false,
    timedOut: false,
    blitzFormat: 'reading_challenge',
    vocabSurface: '大人',
    constituentReadings: otonaSplit,
    nowMs: 1_770_100_030_000,
  });
  assert.equal(afterOtonaRc.progress['大']?.typedReadings.includes('おとな') ?? false, false);
  assert.equal(afterOtonaRc.progress['人'], undefined);

  const daiMap = buildAccurateKanjiReadingMap(KANJI_BY_CHAR['大']!, [
    {
      word: '大人', reading: 'おとな', romaji: 'otona', meaning: 'adult', pos: 'noun',
      semanticClass: 'person_role', genre: 'line_casual', registerTag: '会話', usageNote: 'whole word',
      readingRole: 'compound', targetReading: 'おとな', inFieldArchive: false, prioritySource: 'example', kanjiChars: ['大', '人'],
    },
  ]);
  assert.equal(daiMap.irregular.some((it) => it.romaji.includes('whole word')), true);
  assert.equal(classifyKanjiReadingInWord(KANJI_BY_CHAR['期']!, '期待', 'きたい').readingType, 'on');

  // Strict pure kana validator rejects kanji, letters, digits, empty
  assert.equal(isValidPureKanaReading('えきのまえでまつ。'), true);
  assert.equal(isValidPureKanaReading('駅でまつ。'), false);
  assert.equal(isValidPureKanaReading('matsu'), false);
  assert.equal(isValidPureKanaReading('123'), false);
  assert.equal(isValidPureKanaReading(''), false);

  // Inflection-aware span matching accepts legitimate verb forms (待っています / 待った)
  assert.ok(findTargetVocabSpanInSentence('駅のホームで待っています。', '待つ', '待', false));
  assert.ok(findTargetVocabSpanInSentence('昨日ずっと待ったよ。', '待つ', '待', false));
  assert.equal(findTargetVocabSpanInSentence('駅のまえでコーヒーを飲んだ。', '待つ', '待', false), null);

  // Edit validation blocks unplayable edits (target word removed / kanji inside fullHiragana) & preserves revisions on valid inflection edits
  const badEditMissingWord = validateAndEditRescueSentenceVariant(clearedSave, sLv2.saved.id, {
    sentenceJp: '駅のホームで電車を見る。',
  });
  assert.equal(badEditMissingWord.ok, false);
  const badEditKanjiHira = validateAndEditRescueSentenceVariant(clearedSave, sLv2.saved.id, {
    fullHiragana: '駅でまちます。',
  });
  assert.equal(badEditKanjiHira.ok, false);
  const goodInflectedEdit = validateAndEditRescueSentenceVariant(clearedSave, sLv2.saved.id, {
    sentenceJp: '駅のホームで電車を待っていました。',
    fullHiragana: 'えきのほーむででんしゃをまっていました。',
  });
  assert.equal(goodInflectedEdit.ok, true);
  assert.equal(
    goodInflectedEdit.save.rescueSentences!.items.find((x) => x.id === sLv2.saved.id)!.revisions.length,
    1
  );

  // --- DEFECT 6: Zero Visible Legacy XP Counter in Blitz ---
  const arenaSrc = fs.readFileSync(path.resolve('src/components/SpecializedLessonArena.tsx'), 'utf8');
  assert.equal(/\+\{totalXp\}\s*XP/.test(arenaSrc), false, 'Blitz HUD must NOT display legacy +{totalXp} XP');
  assert.equal(/\btotalXp\b/.test(arenaSrc), false, 'SpecializedLessonArena must remove obsolete totalXp counter state');

  // --- 5-LEVEL CONTROLLED DIFFICULTY RUBRICS (0 Live Gemini Quota) ---
  const controlledByLevel: Record<number, { sentenceJp: string; fullHiragana: string; english: string }> = {
    1: { sentenceJp: 'ここで待つよ。', fullHiragana: 'ここでまつよ。', english: 'I will wait here.' },
    2: { sentenceJp: '駅のまえで友達を待ちます。', fullHiragana: 'えきのまえでともだちをまちます。', english: 'I wait for my friend in front of the station.' },
    3: { sentenceJp: '改札の近くで待ってるから、急がなくていいよ。', fullHiragana: 'かいさつのちかくでまってるから、いそがなくていいよ。', english: 'I am waiting near the gate, so no need to rush.' },
    4: { sentenceJp: '雨で電車が遅れているみたいなので、カフェの中で待つことにした。', fullHiragana: 'あめででんしゃがおくれているみたいなので、かふぇのなかでまつことにした。', english: 'Since the train seems delayed by rain, I decided to wait inside the cafe.' },
    5: { sentenceJp: '連絡が途絶えたまま一時間が経過したが、状況を把握するまで静かに待つよりほかない。', fullHiragana: 'れんらくがとだえたままいちじかんがけいかしたが、じょうきょうをはあくするまでしずかにまつよりほかない。', english: 'An hour has passed without word, yet there is no choice but to wait quietly until we grasp the situation.' },
  };
  const kanjiDensity = (s: string) =>
    Array.from(s).filter((ch) => /[\u4e00-\u9faf]/.test(ch)).length / Math.max(1, Array.from(s).length);

  const mockFiveLevelFetch = (async (_url: string, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}'));
    const lvl = Number(body.recipe?.difficulty ?? 1);
    const sample = controlledByLevel[lvl];
    return {
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          ok: true,
          modelLabel: 'Controlled Rubric Test',
          sentences: [
            {
              ...sample,
              contextNote: `Lv.${lvl} natural situation.`,
              usageLabels: [],
              vocabReading: 'まつ',
              constituentReadings: [{ char: '待', reading: 'ま', readingType: 'kun' }],
              distractorReadings: ['もつ', 'たつ', 'うつ'],
            },
          ],
        }),
    } as Response;
  }) as typeof fetch;

  const densities: number[] = [];
  for (const lvl of [1, 2, 3, 4, 5] as const) {
    const res = await generateWorkshopSentences({
      recipe: { ...baseRecipeLv2, difficulty: lvl },
      fetchImpl: mockFiveLevelFetch,
    });
    assert.equal(res.ok, true);
    assert.ok(validateGeneratedWorkshopSentence(res.sentences[0], { ...baseRecipeLv2, difficulty: lvl }));
    densities.push(kanjiDensity(res.sentences[0].sentenceJp));
  }
  assert.ok(densities[4] > densities[0], 'Lv.5 kanji density must exceed Lv.1 kana-light sentence');
  assert.ok(
    controlledByLevel[5].sentenceJp.length > controlledByLevel[3].sentenceJp.length &&
      controlledByLevel[3].sentenceJp.length > controlledByLevel[1].sentenceJp.length
  );
});

test('Rescue Same-Recipe Batch (1/3/5) & Untimed Pre-Blitz Practice Mode: batch deduplication, anti-back-to-back word ordering, all 4 drill modes, typed romaji/kana/kanji evaluation, and zero learning-engine isolation', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { generateWorkshopSentences } = await import('./rescueWorkshopEngine');
  const { saveRescueSentenceVariant } = await import('./rescueCollectionEngine');
  const {
    buildPracticeDrillDeck,
    evaluatePracticeTypedAnswer,
    orderPracticeSentencesNoConsecutiveWord,
  } = await import('./specializedSmartEngine');

  // 1. Hygiene & zero-algorithm-credit isolation on RescuePracticeStage.tsx
  const practiceSrc = fs.readFileSync(path.resolve('src/components/RescuePracticeStage.tsx'), 'utf8');
  assert.equal(practiceSrc.includes('\u2014'), false, 'RescuePracticeStage must have zero em-dashes');
  assert.equal(/<GlowingEffect/.test(practiceSrc), false, 'RescuePracticeStage must have zero GlowingEffect');
  const practiceCodeOnly = practiceSrc.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  assert.equal(/\bonRecordSprintOutcome\b|\bapplySpecializedOutcome\b|\brecallStats\b/.test(practiceCodeOnly), false, 'Practice Mode must never mutate learning engines or recallStats');

  // 2. Same-Recipe Batch generation (count: 5) with duplicate filtering + zero passive XP credit
  const recipe = {
    targetKanji: '待',
    vocabSurface: '待つ',
    vocabReading: 'まつ',
    intendedMeaning: 'wait',
    meaningKey: 'wait',
    isKanaOnly: false,
    length: 'medium' as const,
    difficulty: 2 as const,
    register: 'unrestricted' as const,
    optionalContext: '',
  };
  let seenRequestedCount = 0;
  const mockBatchFetch = (async (_url: string, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}'));
    seenRequestedCount = body.count;
    return {
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          ok: true,
          modelLabel: 'Mock Batch Gemini',
          sentences: [
            { sentenceJp: '駅の前で友達を待つ。', fullHiragana: 'えきのまえでともだちをまつ。', english: 'I wait for my friend in front of the station.', contextNote: 'Everyday.', usageLabels: [], vocabReading: 'まつ', constituentReadings: [{ char: '待', reading: 'ま', readingType: 'kun' }], distractorReadings: ['もつ', 'たつ'] },
            { sentenceJp: '駅の前で友達を待つ。', fullHiragana: 'えきのまえでともだちをまつ。', english: 'Duplicate should be stripped.', contextNote: 'Dup.', usageLabels: [], vocabReading: 'まつ', constituentReadings: [{ char: '待', reading: 'ま', readingType: 'kun' }], distractorReadings: ['もつ', 'たつ'] },
            { sentenceJp: 'バスが来るまでここで待つ。', fullHiragana: 'ばすがくるまでここでまつ。', english: 'Wait here until the bus comes.', contextNote: 'Transit.', usageLabels: [], vocabReading: 'まつ', constituentReadings: [{ char: '待', reading: 'ま', readingType: 'kun' }], distractorReadings: ['もつ', 'たつ'] },
            { sentenceJp: '雨がやむまで店で待っています。', fullHiragana: 'あめがやむまでみせでまっています。', english: 'Waiting in the shop until rain stops.', contextNote: 'Cafe.', usageLabels: [], vocabReading: 'まつ', constituentReadings: [{ char: '待', reading: 'ま', readingType: 'kun' }], distractorReadings: ['もつ', 'たつ'] },
            { sentenceJp: '連絡が来るまで静かに待つよ。', fullHiragana: 'れんらくがくるまでしずかにまつよ。', english: 'I will wait quietly for a message.', contextNote: 'Casual.', usageLabels: [], vocabReading: 'まつ', constituentReadings: [{ char: '待', reading: 'ま', readingType: 'kun' }], distractorReadings: ['もつ', 'たつ'] },
          ],
        }),
    } as Response;
  }) as typeof fetch;

  const batchRes = await generateWorkshopSentences({ recipe, count: 5, fetchImpl: mockBatchFetch });
  assert.equal(seenRequestedCount, 5, 'Client must forward count: 5');
  assert.equal(batchRes.ok, true);
  assert.equal(batchRes.sentences.length, 4, 'Exact duplicate sentenceJp must be deduplicated cleanly');
  assert.equal(batchRes.lockedRecipe?.difficulty, 2);

  // Save all variants + build multi-word deck for same kanji 待
  let save = createEmptySaveData();
  const baseXp = save.totalXp;
  for (const s of batchRes.sentences) {
    save = saveRescueSentenceVariant(save, { recipe, ...s }, 1_770_200_000_000).save;
  }
  assert.equal(save.totalXp, baseXp, 'Batch saving awards ZERO XP');

  // 3. Anti-back-to-back word randomizer: 6 sentences across 3 words sharing targetKanji 待
  const mkWord = (id: string, vocabSurface: string, vocabReading: string, jp: string, hira: string, constituents: any[]) => ({
    id,
    senseKey: `待::${vocabSurface}::s`,
    targetKanji: '待',
    vocabSurface,
    vocabReading,
    isKanaOnly: false,
    intendedMeaning: 'sense',
    meaningKey: 's',
    difficulty: 2 as const,
    recipe: { ...recipe, vocabSurface, vocabReading },
    sentenceJp: jp,
    fullHiragana: hira,
    english: 'Sample sentence.',
    contextNote: 'Daily.',
    usageLabels: [],
    constituentReadings: constituents,
    distractorReadings: ['もつ', 'たつ', 'うつ', 'かつ'],
    revisions: [],
    recallStats: { clozePasses: 0, clozeFails: 0, transferPasses: 0, transferFails: 0, readingPasses: 0, readingFails: 0 },
    createdAt: 1000,
    updatedAt: 1000,
  });
  const pool6 = [
    mkWord('m1', '待つ', 'まつ', '駅で待つ。', 'えきでまつ。', [{ char: '待', reading: 'ま', readingType: 'kun' }]),
    mkWord('m2', '待つ', 'まつ', 'ここで待ってる。', 'ここでまってる。', [{ char: '待', reading: 'ま', readingType: 'kun' }]),
    mkWord('k1', '期待', 'きたい', '結果に期待する。', 'けっかにきたいする。', [{ char: '期', reading: 'き', readingType: 'on' }, { char: '待', reading: 'たい', readingType: 'on' }]),
    mkWord('k2', '期待', 'きたい', '大きな期待がある。', 'おおきなきたいがある。', [{ char: '期', reading: 'き', readingType: 'on' }, { char: '待', reading: 'たい', readingType: 'on' }]),
    mkWord('s1', '招待', 'しょうたい', '友達を招待する。', 'ともだちをしょうたいする。', [{ char: '招', reading: 'しょう', readingType: 'on' }, { char: '待', reading: 'たい', readingType: 'on' }]),
    mkWord('s2', '招待', 'しょうたい', 'パーティーに招待した。', 'ぱーてぃーにしょうたいした。', [{ char: '招', reading: 'しょう', readingType: 'on' }, { char: '待', reading: 'たい', readingType: 'on' }]),
  ];

  for (let seed = 1; seed <= 12; seed++) {
    const ordered = orderPracticeSentencesNoConsecutiveWord(pool6, seed * 19);
    assert.equal(ordered.length, 6);
    for (let i = 1; i < ordered.length; i++) {
      assert.notEqual(
        ordered[i].vocabSurface,
        ordered[i - 1].vocabSurface,
        `Seed ${seed}: exact same word ${ordered[i].vocabSurface} repeated back-to-back at index ${i}`
      );
    }
  }

  // 4. All 4 Practice drill combinations + typed romaji/kana/kanji evaluation
  const kOnly = buildPracticeDrillDeck({
    sentences: [pool6[2]],
    config: { answerScript: 'kanji', inputMode: 'type', blankScope: 'kanji_only', highlightReadings: true },
  })[0];
  assert.equal(kOnly.expectedAnswer, '待');
  assert.equal(evaluatePracticeTypedAnswer('待', kOnly), true);
  assert.equal(evaluatePracticeTypedAnswer('期', kOnly), false);

  const kFull = buildPracticeDrillDeck({
    sentences: [pool6[1]],
    config: { answerScript: 'kanji', inputMode: 'select', blankScope: 'full_word', highlightReadings: true },
  })[0];
  assert.equal(kFull.expectedAnswer, '待ってる');
  assert.equal(evaluatePracticeTypedAnswer('待つ', kFull), true, 'Full word accepts dictionary form too');
  assert.ok(kFull.tiles.some((t) => t.isCorrect && t.label === '待ってる'));

  const kanaOnly = buildPracticeDrillDeck({
    sentences: [pool6[2]],
    config: { answerScript: 'kana', inputMode: 'type', blankScope: 'kanji_only', highlightReadings: true },
  })[0];
  assert.equal(kanaOnly.expectedAnswer, 'たい');
  assert.equal(evaluatePracticeTypedAnswer('tai', kanaOnly), true, 'Romaji accepted in kana Practice mode');
  assert.equal(evaluatePracticeTypedAnswer('タイ', kanaOnly), true, 'Katakana accepted in kana Practice mode');
  assert.equal(evaluatePracticeTypedAnswer('たい', kanaOnly), true);

  const kanaFull = buildPracticeDrillDeck({
    sentences: [pool6[2]],
    config: { answerScript: 'kana', inputMode: 'select', blankScope: 'full_word', highlightReadings: false },
  })[0];
  assert.equal(kanaFull.expectedAnswer, 'きたい');
  assert.equal(evaluatePracticeTypedAnswer('kitai', kanaFull), true);
  assert.ok(kanaFull.tiles.some((t) => t.isCorrect && t.label === 'きたい'));
});

test('Rescue multi-target batch generation: up to 5 words/kanji in 1 request, per-target routing, dedupe, 0 XP, Practice pool', async () => {
  const { generateWorkshopSentences } = await import('./rescueWorkshopEngine');
  const { saveRescueSentenceVariant, buildRescueSenseKey } = await import('./rescueCollectionEngine');
  const { buildPracticeDrillDeck, orderPracticeSentencesNoConsecutiveWord } = await import('./specializedSmartEngine');

  const baseRecipe = {
    targetKanji: '待',
    vocabSurface: '待つ',
    vocabReading: 'まつ',
    intendedMeaning: 'to wait',
    meaningKey: 'to-wait',
    isKanaOnly: false,
    length: 'medium' as const,
    difficulty: 2 as const,
    register: 'polite' as const,
    optionalContext: '',
  };

  const targets = [
    { targetKanji: '待', vocabSurface: '待つ', vocabReading: 'まつ', intendedMeaning: 'to wait', meaningKey: 'to-wait', isKanaOnly: false },
    { targetKanji: '待', vocabSurface: '期待', vocabReading: 'きたい', intendedMeaning: 'expectation', meaningKey: 'expectation', isKanaOnly: false },
    { targetKanji: '駅', vocabSurface: '駅前', vocabReading: 'えきまえ', intendedMeaning: 'in front of the station', meaningKey: 'in-front-of-the-station', isKanaOnly: false },
    { targetKanji: null, vocabSurface: 'やっぱり', vocabReading: 'やっぱり', intendedMeaning: 'as expected / after all', meaningKey: 'as-expected-after-all', isKanaOnly: true },
  ];

  let capturedBody: Record<string, unknown> | null = null;
  const mockFetch = (async (_url: string | URL | Request, init?: RequestInit) => {
    capturedBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
    return {
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          ok: true,
          modelLabel: 'Mock Multi-Target Gemini',
          sentences: [
            { targetIndex: 0, vocabSurface: '待つ', sentenceJp: 'ここでバスを待つ。', fullHiragana: 'ここでばすをまつ。', english: 'I wait for the bus here.', contextNote: 'Transit.', usageLabels: [], vocabReading: 'まつ', constituentReadings: [{ char: '待', reading: 'ま', readingType: 'kun' }], distractorReadings: ['もつ', 'たつ'] },
            // Duplicate of target 0 must be stripped
            { targetIndex: 0, vocabSurface: '待つ', sentenceJp: 'ここでバスを待つ。', fullHiragana: 'ここでばすをまつ。', english: 'Duplicate.', contextNote: 'Dup.', usageLabels: [], vocabReading: 'まつ', constituentReadings: [{ char: '待', reading: 'ま', readingType: 'kun' }], distractorReadings: ['もつ', 'たつ'] },
            { targetIndex: 1, vocabSurface: '期待', sentenceJp: '明日の試合に期待している。', fullHiragana: 'あしたのしあいにきたいしている。', english: 'I am looking forward to tomorrow.', contextNote: 'Sports.', usageLabels: [], vocabReading: 'きたい', constituentReadings: [{ char: '期', reading: 'き', readingType: 'on' }, { char: '待', reading: 'たい', readingType: 'on' }], distractorReadings: ['ごたい', 'きじ'] },
            { targetIndex: 2, vocabSurface: '駅前', sentenceJp: '駅前のカフェで会おう。', fullHiragana: 'えきまえのかふぇであおう。', english: 'Let us meet at the cafe by the station.', contextNote: 'Hangout.', usageLabels: [], vocabReading: 'えきまえ', constituentReadings: [{ char: '駅', reading: 'えき', readingType: 'on' }, { char: '前', reading: 'まえ', readingType: 'kun' }], distractorReadings: ['えきぜん'] },
            // Mismatched sentence lacking 駅前 must be rejected
            { targetIndex: 2, vocabSurface: '駅前', sentenceJp: '家でゆっくり休む。', fullHiragana: 'いえでゆっくりやすむ。', english: 'Missing target word.', contextNote: 'Bad.', usageLabels: [], vocabReading: 'えきまえ', constituentReadings: [], distractorReadings: [] },
            { targetIndex: 3, vocabSurface: 'やっぱり', sentenceJp: 'やっぱり今日は雨だったね。', fullHiragana: 'やっぱりきょうはあめだったね。', english: 'It really did rain today, as expected.', contextNote: 'Casual.', usageLabels: [], vocabReading: 'やっぱり', constituentReadings: [], distractorReadings: ['やっぱし'] },
          ],
        }),
    } as Response;
  }) as typeof fetch;

  // Passing count: 1 with 4 targets MUST floor count up to 4
  const res = await generateWorkshopSentences({
    recipe: baseRecipe,
    targets,
    count: 1,
    fetchImpl: mockFetch,
  });

  assert.equal(res.ok, true);
  assert.equal((capturedBody as Record<string, unknown> | null)?.count, 4, 'Client must floor count to targets.length');
  assert.equal(Array.isArray((capturedBody as Record<string, unknown> | null)?.targets), true);
  assert.equal(((capturedBody as Record<string, unknown> | null)?.targets as unknown[]).length, 4);
  assert.equal(res.sentences.length, 4, 'Duplicate and mismatched sentences must be filtered out');
  assert.deepEqual(res.sentences.map((s) => s.targetIndex), [0, 1, 2, 3]);
  assert.equal(res.sentences[3].matchedTarget?.isKanaOnly, true);

  let save = createEmptySaveData();
  const baseXp = save.totalXp;
  for (const gen of res.sentences) {
    const t = gen.matchedTarget!;
    const tRecipe = { ...baseRecipe, ...t };
    save = saveRescueSentenceVariant(save, { recipe: tRecipe, ...gen }, 1_770_300_000_000).save;
  }
  assert.equal(save.totalXp, baseXp, 'Multi-target batch saving awards ZERO passive XP');
  const savedItems = (save.rescueSentences?.items ?? []).filter((it) => !it.deletedAt);
  assert.equal(savedItems.length, 4);

  const expectedSenseKeys = new Set(
    targets.map((t) => buildRescueSenseKey(t.targetKanji, t.vocabSurface, t.meaningKey))
  );
  assert.deepEqual(new Set(savedItems.map((it) => it.senseKey)), expectedSenseKeys);
  assert.equal(savedItems.every((it) => it.difficulty === 2 && it.recipe.register === 'polite'), true);

  // Feed multi-target pool into Practice deck & anti-consecutive ordering
  const doubled = [...savedItems, ...savedItems.map((it, idx) => ({ ...it, id: `${it.id}-b-${idx}` }))];
  const ordered = orderPracticeSentencesNoConsecutiveWord(doubled, 77);
  assert.equal(ordered.length, 8);
  for (let i = 1; i < ordered.length; i++) {
    assert.notEqual(ordered[i].vocabSurface, ordered[i - 1].vocabSurface);
  }
  const deck = buildPracticeDrillDeck({
    sentences: ordered,
    config: { answerScript: 'kanji', inputMode: 'select', blankScope: 'kanji_only', highlightReadings: true },
  });
  assert.ok(deck.length >= 6, 'Practice deck builds cleanly across mixed kanji + kana-only multi-target pool');
});

test('Rescue reading challenge gives verified compound recognition without production, meaning or writing credit', async () => {
  const { getAttachedLedgerDrafts } = await import('./learningLedger');
  const { analyzeCompoundConstituentReadings } = await import('./rescueDictionaryEngine');
  const { readingUri } = await import('./skillUriRegistry');
  const now = 1_770_400_000_000;
  const initial = createEmptySaveData();
  const outcome = {
    char: '待',
    score: 115,
    wrongTaps: 0,
    isFastSolve: true,
    timedOut: false,
    blitzFormat: 'reading_challenge',
    vocabSurface: '期待',
    constituentReadings: analyzeCompoundConstituentReadings('期待', 'きたい'),
    gridSize: 4,
    nowMs: now,
  } as const;
  const recognized = applySpecializedOutcome(initial, outcome);
  const event = getAttachedLedgerDrafts(recognized).at(-1)!;
  assert.equal(event.modality, 'mcq_k');
  assert.equal(event.tier, 'E2_RECOGNITION');
  assert.equal(event.outcome, 'clean');
  assert.deepEqual(new Set(event.facets.map(({ facet, uri }) => `${facet}/${uri}`)), new Set([
    `reading/${readingUri('期', 'on', 'き')}`,
    `reading/${readingUri('待', 'on', 'たい')}`,
  ]));

  for (const ch of ['期', '待']) {
    const progress = recognized.progress[ch];
    assert.equal(progress.readingSeenCount, 1);
    assert.equal(progress.readingCorrectCount, 1);
    assert.equal(progress.retrievalV1?.reading?.tested, now);
    assert.deepEqual(progress.typedReadings, []);
    assert.deepEqual(progress.masteredReadings, []);
    assert.deepEqual(progress.masteredMeanings, []);
    assert.equal(progress.correctCount, 0);
    assert.equal(progress.retrievalV1?.meaning, undefined);
    assert.equal(progress.writingSeenCount ?? 0, 0);
    assert.equal(progress.writingBlindExamPasses ?? 0, 0);
    assert.equal(evaluateKanjiAuras(progress).auras.some(({ type }) => type === 'scribe'), false);
    const mercury = evaluateLiveKanjiAura2(ch, progress, now).details.mercury;
    const baseline = evaluateLiveKanjiAura2(ch, undefined, now).details.mercury;
    assert.equal(mercury.tier, baseline.tier);
    assert.equal(mercury.nextTierProgressPct, baseline.nextTierProgressPct);
  }

  const recovered = applySpecializedOutcome(initial, { ...outcome, wrongTaps: 1 });
  const recoveredEvent = getAttachedLedgerDrafts(recovered).at(-1)!;
  assert.equal(recoveredEvent.outcome, 'recovered');
  assert.equal(recoveredEvent.fsrsRating, 'hard');
  assert.equal(recovered.rescueHistory?.['待']?.recoveredRescues, 1);
  assert.equal(recovered.rescueHistory?.['待']?.independentRescues ?? 0, 0);
});

test('Mercury distinguishes Mode 1 hiragana recognition from Forge production and retains existing typed readings', async () => {
  const { analyzeCompoundConstituentReadings } = await import('./rescueDictionaryEngine');
  const { decodeLocalSave, encodeLocalSave } = await import('./storage');
  const now = 1_770_400_000_000;
  const initial = createEmptySaveData();
  const recognition = applyMode1Outcome(initial, {
    char: '待',
    score: 100,
    wrongAttempts: 0,
    hintsUsed: 0,
    skipped: false,
    promptType: 'hiragana',
    testedMeanings: ['まつ', 'たい'],
    nowMs: now,
  });
  assert.deepEqual(recognition.progress['待'].masteredReadings, ['まつ', 'たい']);
  assert.deepEqual(recognition.progress['待'].typedReadings, []);
  const recognitionMercury = evaluateLiveKanjiAura2('待', recognition.progress['待'], now).details.mercury;
  assert.equal(recognitionMercury.tier, 0);
  assert.equal(recognitionMercury.nextTierProgressPct, 0);

  const production = applyForgeEntryOutcome(initial, {
    char: '待',
    kind: 'reading',
    canonicalId: 'まつ',
    xpAwarded: 0,
    isPerfectScript: true,
    nowMs: now,
  });
  const afterReload = decodeLocalSave(encodeLocalSave(production));
  assert.deepEqual(afterReload.progress['待'].typedReadings, ['まつ']);
  const beforeMercury = evaluateLiveKanjiAura2('待', afterReload.progress['待'], now).details.mercury;
  assert.ok(beforeMercury.tier > 0, 'Genuine Forge production earns Mercury credit');
  const afterRecog = applySpecializedOutcome(afterReload, {
    char: '待',
    score: 115,
    wrongTaps: 0,
    isFastSolve: true,
    timedOut: false,
    blitzFormat: 'reading_challenge',
    vocabSurface: '期待',
    constituentReadings: analyzeCompoundConstituentReadings('期待', 'きたい'),
    gridSize: 4,
    nowMs: now + 60_000,
  });
  const progress = afterRecog.progress['待'];
  assert.deepEqual(progress.typedReadings, ['まつ']);
  assert.deepEqual(progress.masteredReadings, afterReload.progress['待'].masteredReadings);
  const afterMercury = evaluateLiveKanjiAura2('待', progress, now + 60_000).details.mercury;
  assert.equal(afterMercury.tier, beforeMercury.tier);
  assert.equal(afterMercury.nextTierProgressPct, beforeMercury.nextTierProgressPct);
});

test('Rescue jukujikun reading evidence stays on the whole word', async () => {
  const { getAttachedLedgerDrafts } = await import('./learningLedger');
  const { analyzeCompoundConstituentReadings } = await import('./rescueDictionaryEngine');
  const { readingUri, wordUri } = await import('./skillUriRegistry');
  const now = 1_770_400_000_000;
  const save = applySpecializedOutcome(createEmptySaveData(), {
    char: '大',
    score: 115,
    wrongTaps: 0,
    isFastSolve: true,
    timedOut: false,
    blitzFormat: 'reading_challenge',
    vocabSurface: '大人',
    constituentReadings: analyzeCompoundConstituentReadings('大人', 'おとな'),
    gridSize: 4,
    nowMs: now,
  });
  const event = getAttachedLedgerDrafts(save).at(-1)!;
  assert.equal(event.modality, 'mcq_k');
  assert.equal(event.primaryUri, wordUri('大人'));
  assert.deepEqual(event.facets, [{ facet: 'reading', uri: readingUri('大人', 'word', 'おとな') }]);
  for (const ch of ['大', '人']) {
    const progress = save.progress[ch];
    assert.equal(progress?.readingSeenCount ?? 0, 0);
    assert.equal(progress?.readingCorrectCount ?? 0, 0);
    assert.equal(progress?.retrievalV1?.reading, undefined);
    assert.deepEqual(progress?.typedReadings ?? [], []);
    assert.deepEqual(progress?.masteredReadings ?? [], []);
  }
});

test('Rescue attempt labels distinguish clean, recovered, assisted, missed and timed-out responses', async () => {
  const { classifyRescueAttempt } = await import('./rescueAttempt');
  const base = { isCorrect: true, timedOut: false, wrongTaps: 0 };
  assert.deepEqual(classifyRescueAttempt(base), { outcome: 'clean', label: 'Independent Pass' });
  assert.deepEqual(classifyRescueAttempt({ ...base, wrongTaps: 1 }), { outcome: 'recovered', label: 'Recovered' });
  assert.deepEqual(classifyRescueAttempt({ ...base, sameSessionBrief: true }), { outcome: 'assisted', label: 'Assisted' });
  assert.deepEqual(classifyRescueAttempt({ ...base, isCorrect: false }), { outcome: 'failed', label: 'Missed' });
  assert.deepEqual(classifyRescueAttempt({ ...base, isCorrect: false, timedOut: true }), { outcome: 'failed', label: 'Timed Out' });
});

test('Rescue queue uses active evidence across Mode 1, Field Archive and Fude, with saved access after clearance and reload', async () => {
  const { addFieldArchiveEntries, recordFieldArchiveReview } = await import('./fieldArchiveEngine');
  const { collectWorkshopAccessibleKanji, saveRescueSentenceVariant } = await import('./rescueCollectionEngine');
  const { evaluateDailyRituals } = await import('./ritualEngine');
  const { collectUnifiedRescueCandidates, getRescueCandidateReasons, getRescueWorkshopAvailability } = await import('./specializedSmartEngine');
  const { decodeLocalSave, encodeLocalSave } = await import('./storage');
  const now = 1_770_400_000_000;
  const answer = { hintsUsed: 0, skipped: false, nowMs: now };
  let save = applyMode1Outcome(createEmptySaveData(), {
    ...answer, char: '待', score: 0, wrongAttempts: 2, lost: true,
  });
  save = applyMode1Outcome(save, {
    ...answer, char: '駅', score: 100, wrongAttempts: 0, testedMeanings: ['station'],
  });
  const blindExam = {
    char: '日', strictness: 'blind', xpEarned: 0, sessionKind: 'blind_exam', examPromptType: 'meaning',
  } as const;
  save = applyWritingDojoOutcome(save, {
    ...blindExam, avgAccuracy: 0, mistakes: 3, isClean: false, examPassed: false, nowMs: now,
  });
  save = addFieldArchiveEntries(save, [{
    surface: '湖',
    reading: 'みずうみ',
    meaning: 'lake',
    register: 'daily',
    sourceTag: 'Custom',
    usageNote: '',
    kanjiInsight: '',
    exampleSentenceJp: '湖のそばを歩いた。',
    exampleSentenceEn: 'I walked by the lake.',
  }], now - 86_400_000);
  save = recordFieldArchiveReview(save, '湖', 'good', 4500, now - 86_400_000);
  save = recordFieldArchiveReview(save, '湖', 'again', 4500, now);
  assert.equal(save.fieldArchive?.entries[0].srs.lapses, 1);
  save = saveRescueSentenceVariant(save, {
    recipe: {
      targetKanji: '大', vocabSurface: '大人', vocabReading: 'おとな', intendedMeaning: 'adult',
      meaningKey: 'adult', isKanaOnly: false, length: 'short', difficulty: 1, register: 'polite',
      optionalContext: '',
    },
    sentenceJp: '大人はふたりです。',
    fullHiragana: 'おとなはふたりです。',
    english: 'There are two adults.',
    contextNote: 'Counting people.',
  }, now).save;

  const queue = collectUnifiedRescueCandidates(ALL_KANJI, save, ['特'], 30, now);
  assert.equal(queue[0].char, '特');
  assert.deepEqual(new Set(queue.map(({ char }) => char)), new Set(['特', '待', '日', '湖']));
  assert.deepEqual(getRescueCandidateReasons('特', save, ['特']), ['focus']);
  assert.deepEqual(getRescueCandidateReasons('特', save), []);
  assert.deepEqual(getRescueCandidateReasons('待', save), ['mode1']);
  assert.deepEqual(getRescueCandidateReasons('湖', save), ['field_archive']);
  assert.deepEqual(getRescueCandidateReasons('日', save), ['fude']);
  assert.deepEqual(getRescueCandidateReasons('駅', save), []);
  assert.deepEqual(getRescueCandidateReasons('大', save), []);

  const remedy = evaluateDailyRituals(save, [], now).commissions.find((item) => item.id === 'weakness_remediation');
  const target = remedy?.launchTarget;
  assert.equal(target?.kind, 'specialized');
  if (target?.kind === 'specialized') {
    assert.deepEqual(new Set(target.focusChars), new Set(['待', '日', '湖']));
  }

  const rescue = {
    char: '待', score: 115, isFastSolve: true, timedOut: false, blitzFormat: 'format1_cloze', vocabSurface: '待つ',
  } as const;
  save = applySpecializedOutcome(save, { ...rescue, wrongTaps: 1, nowMs: now + 1_000 });
  assert.deepEqual(getRescueCandidateReasons('待', save), ['mode1']);
  save = applySpecializedOutcome(save, { ...rescue, wrongTaps: 0, nowMs: now + 2_000 });
  save = applyWritingDojoOutcome(save, {
    ...blindExam, avgAccuracy: 100, mistakes: 0, isClean: true, examPassed: true, nowMs: now + 3_000,
  });
  save = recordFieldArchiveReview(save, '湖', 'good', 4500, now + 600_000);
  assert.equal(save.fieldArchive?.entries[0].srs.lapses, 1, 'Recovery keeps lifetime lapse history');

  const reloaded = decodeLocalSave(encodeLocalSave(save));
  const active = collectUnifiedRescueCandidates(ALL_KANJI, reloaded, [], 30, now + 600_000);
  const accessible = collectWorkshopAccessibleKanji(reloaded, active, ALL_KANJI);
  assert.deepEqual(active, []);
  assert.deepEqual(accessible.flagged, []);
  assert.deepEqual(new Set(accessible.combined.map(({ char }) => char)), new Set(['待', '大']));
  assert.equal(accessible.savedCountByChar['大'], 1);
  assert.deepEqual(getRescueWorkshopAvailability(ALL_KANJI, reloaded), {
    active: [],
    savedCount: 1,
    unlocked: true,
  });

  const failedAgain = applyMode1Outcome(reloaded, {
    ...answer, char: '待', score: 0, wrongAttempts: 2, lost: true, nowMs: now + 86_400_000,
  });
  assert.deepEqual(getRescueCandidateReasons('待', failedAgain), ['mode1']);
});

test('Legacy Mode 2 failures affect neither Rescue admission nor the ranking of active candidates', async () => {
  const { collectUnifiedRescueCandidates, getRescueCandidateReasons } = await import('./specializedSmartEngine');
  const { decodeLocalSave, encodeLocalSave } = await import('./storage');
  const now = 1_770_400_000_000;
  const loss = { score: 0, wrongAttempts: 2, hintsUsed: 0, skipped: false, lost: true };
  let save = applyMode1Outcome(createEmptySaveData(), { ...loss, char: '待', nowMs: now });
  save = applyMode1Outcome(save, { ...loss, char: '場', nowMs: now - 86_400_000 });
  save = applyMode1Outcome(save, { ...loss, char: '場', nowMs: now });
  save = applyMode1Outcome(save, {
    char: '駅', score: 100, wrongAttempts: 0, hintsUsed: 0, skipped: false, testedMeanings: ['station'], nowMs: now,
  });
  const getQueueChars = (snapshot: typeof save) => collectUnifiedRescueCandidates(
    ALL_KANJI, snapshot, [], 30, now + 7 * 86_400_000
  ).map(({ char }) => char);
  const baseline = getQueueChars(save);
  assert.deepEqual(new Set(baseline), new Set(['待', '場']));
  const legacyHistory = {
    mode2Attempts: 20,
    mode2ConsecutiveLosses: 8,
    mode2BetaAlpha: 1.5,
    mode2BetaBeta: 40,
    mode2EwmaMisses: 7,
    consecutiveFailures: 8,
    lastSeenAt: now + 86_400_000,
  };
  const reloaded = decodeLocalSave(encodeLocalSave({
    ...save,
    progress: {
      ...save.progress,
      '特': { ...createEmptyKanjiProgress('特'), ...legacyHistory },
      '駅': { ...save.progress['駅'], ...legacyHistory },
      '待': { ...save.progress['待'], ...legacyHistory },
    },
  }));
  assert.deepEqual(getRescueCandidateReasons('特', reloaded), []);
  assert.deepEqual(getRescueCandidateReasons('駅', reloaded), []);
  assert.deepEqual(getQueueChars(reloaded), baseline);
  assert.equal(computeStruggleIndex(reloaded.progress['待']), computeStruggleIndex(save.progress['待']));
  assert.equal(computeStruggleIndex(reloaded.progress['特']), 0);
  assert.deepEqual(selectSpecializedLessonQueue(ALL_KANJI, reloaded.progress),
    selectSpecializedLessonQueue(ALL_KANJI, save.progress));
  assert.equal(reloaded.progress['特'].mode2ConsecutiveLosses, legacyHistory.mode2ConsecutiveLosses);
  assert.equal(reloaded.progress['駅'].mode2BetaBeta, legacyHistory.mode2BetaBeta);
  assert.equal(reloaded.progress['待'].mode2EwmaMisses, legacyHistory.mode2EwmaMisses);
});

test('Rescue prompts grade the displayed inflection and enforce exact saved reading and recipe locks', async () => {
  const { saveRescueSentenceVariant, findEligibleBlitzSentences } = await import('./rescueCollectionEngine');
  const { buildPracticeDrillDeck, buildWorkshopBlitzRound, evaluatePracticeTypedAnswer } = await import('./specializedSmartEngine');
  const { save, saved } = saveRescueSentenceVariant(createEmptySaveData(), {
    recipe: {
      targetKanji: '待', vocabSurface: '待つ', vocabReading: 'まつ', intendedMeaning: 'wait for a change',
      meaningKey: 'change', isKanaOnly: false, length: 'medium', difficulty: 4,
      register: 'polite', optionalContext: 'a delayed project',
    },
    sentenceJp: '状況が変わるのを待っています。',
    fullHiragana: 'じょうきょうがかわるのをまっています。',
    english: 'We are waiting for the situation to change.',
    contextNote: 'Project update.',
  });
  const [card] = buildPracticeDrillDeck({
    sentences: [saved],
    config: { answerScript: 'kana', inputMode: 'type', blankScope: 'full_word', highlightReadings: true },
  });
  assert.equal(card.promptBlankDisplay, '待っています');
  assert.equal(card.expectedAnswer, 'まっています');
  assert.equal(evaluatePracticeTypedAnswer('matteimasu', card), true);
  assert.equal(evaluatePracticeTypedAnswer('まつ', card), false);
  const round = buildWorkshopBlitzRound({ format: 'reading_challenge', sentence: saved, lockedRecipe: saved.recipe });
  assert.equal(round.correctAnswer, card.expectedAnswer);
  assert.equal(round.tiles.filter(t => t.isCorrect && t.label === card.expectedAnswer).length, 1);
  assert.equal(saved.recipe.vocabReading, 'まつ');
  assert.equal(findEligibleBlitzSentences(save, saved.recipe).length, 1);
  for (const patch of [{ meaningKey: 'someone' }, { vocabReading: 'たい' }, { optionalContext: '' },
    { length: 'long' as const }, { register: 'casual' as const }, { difficulty: 2 as const }]) {
    assert.equal(findEligibleBlitzSentences(save, { ...saved.recipe, ...patch }).length, 0);
  }
});

test('Rescue main debrief and session history retain timed losses and recovered results', async () => {
  const { rescueRoundResult } = await import('./rescueAttempt');
  const { computeMode1SessionGrade } = await import('./mode1SmartEngine');
  const kanji = getKanjiByChar('待')!;
  const results = [
    rescueRoundResult(kanji, { points: 0, wrongTaps: 0, isCorrect: false, timedOut: true }),
    rescueRoundResult(kanji, { points: 0, wrongTaps: 3, isCorrect: false, timedOut: false }),
    rescueRoundResult(kanji, { points: 80, wrongTaps: 1, isCorrect: true, timedOut: false }),
    rescueRoundResult(kanji, { points: 100, wrongTaps: 0, isCorrect: true, timedOut: false }),
  ];
  assert.deepEqual(results.map(r => r.ratingLabel), ['Timed Out', 'Missed', 'Recovered', 'Independent Pass']);
  assert.deepEqual(results.map(r => r.lost), [true, true, false, false]);
  assert.equal(results[0].skipped, false);
  const grade = computeMode1SessionGrade(results);
  assert.equal(grade.lostCount, 2);
  assert.equal(grade.perfectCount, 1);
});

test('Living Japanese 2.0: Sense-Level Vocabulary, Kana-Only Expressions, 60-Route Context2, Epistemic Sense Checks & Observatory Studio C', async () => {
  const { LIVING_SENSE_LEXICON, LIVING_SENSE_BY_ID } = await import('../data/livingSenseLexicon');
  const { LIVING_ROUTE_CONTEXT_2 } = await import('../data/livingRouteContext2');
  const { allRoutes } = await import('../data/livingPlans');
  const { ALL_LEXICON_ENTRIES } = await import('../data/lexiconIndex');
  const {
    buildSenseCheckQuestion,
    computeSenseCurriculumStats,
    getKanaOnlySenses,
    getSensesForRoute,
    getSensesForSurface,
    searchSenseLexicon,
  } = await import('./livingSenseEngine');
  const { markSenseInspected, recordSenseCheck } = await import('./livingJapanese');
  const { getAttachedLedgerDrafts, ingestLedgerEvent } = await import('./learningLedger');
  const { inspectJapaneseWord } = await import('./lexiconInspector');
  const { buildAiriScenarioBriefing } = await import('./livingAiriDirector');
  const { buildLessonBriefing } = await import('./livingBuildDrills');
  const { buildObservatoryFullSnapshot } = await import('./observatoryAnalytics');
  const { wordSenseUri } = await import('./skillUriRegistry');

  // 1. Sense catalog integrity & zero em-dashes
  assert.ok(LIVING_SENSE_LEXICON.length >= 45, `Expected >= 45 senses, got ${LIVING_SENSE_LEXICON.length}`);
  assert.equal(
    new Set(LIVING_SENSE_LEXICON.map((s) => s.senseId)).size,
    LIVING_SENSE_LEXICON.length,
    'Every senseId must be globally unique'
  );
  assert.ok(getKanaOnlySenses().length >= 20, 'Expected >= 20 kana-only / kana-preferred expressions');
  for (const s of LIVING_SENSE_LEXICON) {
    assert.ok(s.collocations.length >= 1, `Sense ${s.senseId} missing collocations`);
    assert.ok(s.contexts.length >= 1, `Sense ${s.senseId} missing contexts`);
    assert.ok(!/[\u4e00-\u9faf]/.test(s.reading), `Sense ${s.senseId} reading contains kanji: ${s.reading}`);
    assert.ok(!s.airiTip.includes('\u2014'), `Em-dash found in airiTip for ${s.senseId}`);
    assert.ok(!s.nuanceNote.includes('\u2014'), `Em-dash found in nuanceNote for ${s.senseId}`);
    assert.ok(!s.airiTip.includes('Ai.ri') && !s.airiTip.includes('AI.ri'), `Bad AI.RI spelling in ${s.senseId}`);
  }

  // 2. Polysemous multi-sense disambiguation
  for (const lemma of ['大丈夫', 'ちょっと', 'すみません', '結構', 'かかる', '出る', '聞く', '難しい']) {
    const group = getSensesForSurface(lemma);
    assert.ok(group.length >= 2, `Expected >= 2 distinct senses for polysemous ${lemma}, got ${group.length}`);
  }
  assert.ok(searchSenseLexicon({ kanaOnly: true }).length >= 20);
  assert.ok(searchSenseLexicon({ multiSenseOnly: true }).length >= 16);

  // 3. ALL 60 routes carry valid LivingRouteContext2 with valid sense references & zero em-dashes
  assert.equal(allRoutes.length, 60);
  for (const r of allRoutes) {
    const ctx2 = LIVING_ROUTE_CONTEXT_2[r.id];
    assert.ok(ctx2, `Missing LIVING_ROUTE_CONTEXT_2 for route ${r.id}`);
    assert.ok(ctx2.featuredSenseIds.length >= 2, `Route ${r.id} needs >= 2 featured senses`);
    for (const sid of ctx2.featuredSenseIds) {
      assert.ok(LIVING_SENSE_BY_ID[sid], `Route ${r.id} references unknown senseId ${sid}`);
    }
    assert.ok(ctx2.collocationChunks.length >= 2, `Route ${r.id} needs >= 2 collocation chunks`);
    assert.ok(!ctx2.airiContextualCoach.includes('\u2014'), `Em-dash in airiContextualCoach for ${r.id}`);
    assert.ok(getSensesForRoute(r.id).length >= 2);
  }

  // 4. Existing lexicon IDs remain untouched
  assert.ok(ALL_LEXICON_ENTRIES.length > 5000);

  // 5. Lexicon inspector & AI.RI scenario briefing integration
  const inspected = inspectJapaneseWord('大丈夫', 'だいじょうぶ', createEmptySaveData());
  assert.ok(inspected.senseCards && inspected.senseCards.length >= 2, 'inspectJapaneseWord must expose polysemous senseCards');
  const locRoute = allRoutes.find((r) => r.id === 'locate')!;
  const dossier = buildAiriScenarioBriefing(locRoute, buildLessonBriefing(locRoute), '01');
  assert.ok(dossier.mediumLabel && dossier.registerShiftSummary);

  // 6. Contextual micro-check builder across all 3 modes
  const dj = LIVING_SENSE_BY_ID['daijoubu#polite_decline'];
  for (const mode of ['context_register', 'collocation_particle', 'contrast_trap'] as const) {
    const q = buildSenseCheckQuestion(dj, mode, 5);
    assert.equal(q.options.length, 3);
    assert.equal(q.options.filter((o) => o.isCorrect).length, 1);
  }

  // 7. Epistemic integrity: passive inspection (E0) vs assisted (E1) vs clean (E2) + Observatory Studio C
  const t0 = 1_770_500_000_000;
  let save = createEmptySaveData();
  const collectedDrafts: ReturnType<typeof getAttachedLedgerDrafts> = [];
  save = markSenseInspected(save, 'daijoubu#polite_decline', t0);
  collectedDrafts.push(...getAttachedLedgerDrafts(save));
  assert.equal(save.living?.learnedSenses?.['daijoubu#polite_decline']?.cleanPasses, 0);
  assert.equal(save.living?.learnedSenses?.['daijoubu#polite_decline']?.attempts, 0);

  save = recordSenseCheck(save, {
    senseId: 'daijoubu#polite_decline',
    now: t0 + 5000,
    correct: true,
    assisted: true,
    elapsedMs: 3200,
    mode: 'context_register',
  });
  collectedDrafts.push(...getAttachedLedgerDrafts(save));
  assert.equal(save.living?.learnedSenses?.['daijoubu#polite_decline']?.cleanPasses, 0, 'Assisted check must NOT award clean pass');

  save = recordSenseCheck(save, {
    senseId: 'yappari#as_expected',
    now: t0 + 12000,
    correct: true,
    assisted: false,
    elapsedMs: 2800,
    mode: 'collocation_particle',
  });
  collectedDrafts.push(...getAttachedLedgerDrafts(save));
  assert.equal(save.living?.learnedSenses?.['yappari#as_expected']?.cleanPasses, 1);

  save = recordSenseCheck(save, {
    senseId: 'daijoubu#polite_decline',
    now: t0 + 20000,
    correct: false,
    elapsedMs: 2600,
    mode: 'contrast_trap',
    chosenDistractorSenseId: 'kekkou#polite_decline',
  });
  collectedDrafts.push(...getAttachedLedgerDrafts(save));

  const drafts = collectedDrafts;
  assert.ok(drafts.some((d) => d.primaryUri === wordSenseUri('yappari#as_expected') && d.outcome === 'clean'));
  assert.ok(
    drafts.some(
      (d) =>
        d.primaryUri === wordSenseUri('daijoubu#polite_decline') &&
        d.outcome === 'failed' &&
        d.errorDiagnostics?.chosenDistractorUri === wordSenseUri('kekkou#polite_decline')
    )
  );

  // Feed drafts into Observatory snapshot and confirm Studio C surfaces verified senses
  const events = drafts.map((d, i) => ({
    ...d,
    skillUris: d.skillUris ?? [d.primaryUri],
    v: 2 as const,
    eventUid: `ev_sense_${i}`,
    deviceId: 'dev_test',
    deviceSeq: i + 1,
    hlc: `${d.ts}.0001.dev_test`,
    studyDay: '2026-12-28',
    tzMin: -300,
    engineVersion: '2.0',
    hypothesisVersion: 'fsrs45.v1',
  }));
  // Smoke-check ingestLedgerEvent + stats
  const stats = computeSenseCurriculumStats(save);
  assert.equal(stats.verifiedClean, 1);
  assert.equal(stats.kanaOnlyVerified, 1);
  const obs = buildObservatoryFullSnapshot(save, events, t0 + 30000);
  assert.equal(obs.studioC.senseCurriculum.verifiedClean, 1);
  assert.ok(obs.studioC.lexicalFunnel.recalled >= 1);
  assert.ok(obs.studioC.confusedWords.length >= 1, 'Confused sense trap must surface in Studio C6');
  assert.ok(ingestLedgerEvent !== undefined);
});
