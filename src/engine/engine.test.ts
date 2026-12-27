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
  assert.equal(migrated.version, 5);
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
  assert.equal(wordFuzzy.accepted, true);
  assert.equal(wordFuzzy.entry?.scriptTier, 'fuzzy_close');
  assert.ok(wordFuzzy.entry?.fuzzyCorrection);

  assert.ok(wordKanji.entry!.xpAwarded > wordKana.entry!.xpAwarded);
  assert.ok(wordKana.entry!.xpAwarded > wordRomaji.entry!.xpAwarded);
  assert.ok(wordRomaji.entry!.xpAwarded > wordFuzzy.entry!.xpAwarded);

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

  // Fully balanced 水 (all meanings + all Kun/On readings みず & すい) MUST awaken Tsukiyomi T3 & Kotodama T1+!
  const mizuAura = evaluateLiveKanjiAura2('水', save.progress['水']);
  assert.ok(mizuAura.tiers.tsukiyomi >= 3, `Expected 水 Tsukiyomi >= T3, got T${mizuAura.tiers.tsukiyomi}`);
  assert.ok(mizuAura.tiers.kotodama >= 1, `Expected 水 Kotodama >= T1, got T${mizuAura.tiers.kotodama}`);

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
  assert.ok(freshBudget.startingPoints >= 22, `Expected >= 22 starting Lumen for 10-round fresh Hiragana run, got ${freshBudget.startingPoints}`);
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

  // 8. Passing Blind Exam #2 (Hiragana Only, flawless 92%) achieves Dual-Prompt Graduation -> Sumi T3!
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
  assert.equal(evaluateLiveKanjiAura2('日', save.progress['日']).tiers.sumi, 3);

  // 9. Passing 3 more spaced blind exams -> Sumi T5 Master Brush 「墨極」!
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
  assert.equal(finalAura.tiers.sumi, 5);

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
  assert.ok(hintQuip.text.length >= 12 && hintQuip.text.length <= 65);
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

  // Fresh learner gets ranked feed across all 60 snippets with valid comprehension options
  const fresh = createEmptySaveData();
  const initialFeed = getCalibratedImmersionFeed(fresh);
  assert.equal(initialFeed.length, 60);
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
    assert.ok(item.text.length >= 12, `Line too short to feel natural: ${item.text}`);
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
    aura2Living.tiers.sakura >= 4,
    `Dedicated Living fluency must evolve Sakura past Tier 3 (got Tier ${aura2Living.tiers.sakura})`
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
  assert.match(machiHook, /average Japanese speaker/i);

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
  assert.match(engNote.summarySentence, /Classification:/);
  assert.match(engNote.summarySentence, /compared with "town"/i);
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
  save = recordFieldArchiveReview(save, firstEntry.id, 'good', 4800, now);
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
    livingSrc.includes('IMMERSION_SNIPPETS.length + PARTICLE_LESSONS.length + SANDBOX_PUZZLES.length'),
    'Journal denominator must derive PARTICLE_LESSONS.length + SANDBOX_PUZZLES.length'
  );
});




