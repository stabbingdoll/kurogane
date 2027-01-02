/**
 * KUROGANE — JANUARY 1ST BIG UPDATE REGRESSION & SIMULATION SUITE
 *
 * Verifies all 9 owner-approved points + cross-mode Universal Lumen economy:
 *  01. Cost-scaled Lumen Supernova magnitude profile (6 > 4 > 3 > 2 > 1; zero on free/invalid)
 *  02. Fude Dojo custom kanji selection buckets & exact non-substituted queue launch
 *  03. Living Japanese 122-encounter immersion persistence + navigation makeover contracts
 *  04. Fude Dojo saved hints collector across all 3 stores (zero Gemini regeneration)
 *  05. Talking with AI.RI Free/Goal turns, mocked Gemini endpoints, & strict transcript grounding
 *  06. Mode 1 Discovery / Learn First pathway + beginner/struggling/experienced cohort simulation
 *  07. Mode 1 Hiragana (104) & Katakana (118) tracks, adaptive typing/sentence grading & isolation
 *  08. Extracted Forges + Universal Lumen shared economy simulation + 6-permutation profile merge
 *  09. Main Hub navigation overhaul, protected vault skin integrity & zero em-dash hygiene
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { ALL_KANJI, KANJI_BY_CHAR } from '../data/kanjiCatalog';
import {
  HIRAGANA_ENTRIES,
  KANA_SENTENCE_CHALLENGES,
  KATAKANA_ENTRIES,
} from '../data/kanaCurriculum';
import { ALL_IMMERSION_ENCOUNTERS } from '../data/livingImmersionAcademy';
import { SENTENCE_FORGE_CHALLENGES, SENTENCE_SURGERY_DRILLS } from '../data/livingConjugationCurriculum';
import { PARTICLE_LESSONS, PARTICLE_VERB_CONTRASTS } from '../data/livingGrammarData';
import { LIVING_SENSE_LEXICON } from '../data/livingSenseLexicon';
import { computeSupernovaMagnitude } from '../components/ui/LumenSupernovaOverlay';
import {
  AIRI_CHAT_GOALS,
  buildAiriChatHint,
  buildAiriOpeningTurn,
  buildFullCoverageAnalysisChunks,
  computeAiriTurnLumenReward,
  formatChatTurnPromptTranscript,
  groundSingleTurnAssessment,
  isNonCommunicativeInput,
  mergeChunkedChatAnalyses,
  normalizeAndGroundChatAnalysis,
  pickAiriAssignedGoal,
  requestAiriChatAnalysis,
  requestAiriChatTurn,
  sanitizeReportProseSpeakerAttribution,
  saveAiriConversationReport,
  summarizeGroundedTurnAssessments,
} from './airiChatEngine';
import { computeCardSolvePointReward } from './airi/airiTacticalEconomy';
import {
  buildFudeDojoQueue,
  classifyFudeKanjiStatus,
  DEFAULT_FUDE_DOJO_CONFIG,
  summarizeFudeKanjiBuckets,
} from './fudeDojoEngine';
import { collectFudeSavedHintsForKanji } from './fudeSavedHints';
import { getAttachedLedgerDrafts } from './learningLedger';
import { buildConjugationVocabularyIndex } from './japaneseConjugator';
import {
  gradeFormForgeAttempt,
  gradeSentenceForgeAttempt,
  gradeSentenceSurgeryAttempt,
} from './livingConjugationForge';
import {
  classifyConjugationForgeAttempt,
  classifyGrammarPracticeAttempt,
  classifySenseCheckAttempt,
  recordConjugationForgeOutcome,
  recordGrammarPractice,
  recordImmersion,
  recordSenseCheck,
  restoreLiving,
} from './livingJapanese';
import { computeCalibratedLumenBudget, resolveEvidenceQualityWeight } from './lumenStakesEngine';
import {
  buildKanaHintContent,
  buildMode1KanaQueue,
  classifyKanaRoundReward,
  DEFAULT_MODE1_KANA_CONFIG,
  extractRequiredKanaFromSentence,
  getEligibleKanaSentences,
  gradeMode1KanaTypedInput,
  summarizeKanaScriptMastery,
} from './mode1KanaEngine';
import {
  evaluateMode1PsychometricRound,
  getMode1MaxAttempts,
} from './mode1SmartEngine';
import { computeMode1MasteryXp } from './masteryXp';
import { adaptPracticeQueue, dedupePracticeQueue } from './practiceQueueAdaptive';
import {
  buildNuanceGeminiCacheKey,
  NUANCE_GEMINI_SCHEMA_VERSION,
  saveApprovedGeminiNuance,
  type StorageLike,
} from './nuanceGeminiEngine';
import {
  createBackingMemoryState,
  LifelongVault,
} from './lifelongIdb';
import { buildFullProfileArchive } from './profileArchive';
import { mergeProfileArchives } from './profileMerge';
import {
  applyMode1Outcome,
  createEmptySaveData,
  decodeLocalSave,
  encodeLocalSave,
  normalizeKanjiProgress,
  recordMode1KanaAttempt,
} from './storage';
import {
  createSessionLumenBank,
  earnSessionLumen,
  penalizeSessionLumen,
  refundSessionLumen,
  spendSessionLumen,
  UNIVERSAL_LUMEN_SCHEDULES,
} from './universalLumenEngine';
import { buildPersonalizedWordStory } from '../data/airiKanjiPersonaDb';
import { buildSenseCheckQuestion } from './livingSenseEngine';
import type { AiriChatTurnRecordV1, KanjiProgress, PlayerSaveData } from '../types/kanji';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };
}

// =============================================================================
// POINT 01: COST-SCALED LUMEN SUPERNOVA PURCHASE BURST
// =============================================================================
test('Point 01: Supernova magnitude scales monotonically with actual Lumen cost and never fires on FREE/0', () => {
  assert.equal(computeSupernovaMagnitude(0), null, 'FREE hints (0 Lumen) must never burst');
  assert.equal(computeSupernovaMagnitude(-3), null, 'Negative amounts must never burst');
  assert.equal(computeSupernovaMagnitude(Number.NaN), null, 'NaN amounts must never burst');

  const p1 = computeSupernovaMagnitude(1)!;
  const p2 = computeSupernovaMagnitude(2)!;
  const p3 = computeSupernovaMagnitude(3)!;
  const p4a = computeSupernovaMagnitude(4)!;
  const p4b = computeSupernovaMagnitude(4)!;
  const p6 = computeSupernovaMagnitude(6)!;

  // Equal cost => identical magnitude profile
  assert.deepEqual(p4a, p4b, 'Equal-cost hints (Word Link 4 & Cut 2 4) must match exactly');

  // Strict monotonic scaling across 1 < 2 < 3 < 4 < 6
  const chain = [p1, p2, p3, p4a, p6];
  for (let i = 1; i < chain.length; i++) {
    assert.ok(
      chain[i].blastRadiusPx > chain[i - 1].blastRadiusPx,
      `blastRadiusPx must strictly grow (${chain[i - 1].cost} -> ${chain[i].cost})`
    );
    assert.ok(
      chain[i].swellScale > chain[i - 1].swellScale,
      `swellScale must strictly grow (${chain[i - 1].cost} -> ${chain[i].cost})`
    );
    assert.ok(
      chain[i].emberCount > chain[i - 1].emberCount,
      `emberCount must strictly grow (${chain[i - 1].cost} -> ${chain[i].cost})`
    );
    assert.ok(
      chain[i].filamentCount > chain[i - 1].filamentCount,
      `filamentCount must strictly grow (${chain[i - 1].cost} -> ${chain[i].cost})`
    );
  }

  // Rapid non-blocking envelope (420..580ms)
  for (const p of chain) {
    assert.ok(p.durationMs >= 420 && p.durationMs <= 580, `Burst duration ${p.durationMs}ms must stay rapid (420..580ms)`);
  }
  assert.equal(p2.hasSecondaryWave, false);
  assert.equal(p3.hasSecondaryWave, true);
  assert.equal(p6.hasSecondaryWave, true);

  // Verify LumenIcon triggers supernova ONLY inside emitLumenSpend on positive spend, reuses shared Proto-Aether context
  const iconSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ui/LumenIcon.tsx'), 'utf8');
  assert.ok(iconSrc.includes('captureHighResSealSnapshot'), 'LumenIcon must render high-DPI snapshots from shared Proto-Aether WebGL2 context');
  assert.ok(iconSrc.includes('lumenSupernovaOverlay.spawn'), 'emitLumenSpend must dispatch to shared LumenSupernovaOverlay');

  // Section B follow-up regression: Overlay MUST reset cached dimensions on teardown & force-size every recreated canvas
  const overlaySrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ui/LumenSupernovaOverlay.ts'), 'utf8');
  assert.ok(overlaySrc.includes('this.dpr = 0'), 'teardownIfIdle must reset cached dpr so 2nd+ canvas never stays 300x150');
  assert.ok(overlaySrc.includes('syncViewportSize(true)'), 'ensureCanvas must force-size newly created canvas immediately');
  assert.ok(overlaySrc.includes('lumenSupernovaLastMetrics'), 'Overlay must instrument real frame pacing metrics');

  // Mode 1 deep_gemini must reserve silently and burst ONLY on final delivered net spend (never while pending/cancelled)
  const mode1Src = fs.readFileSync(path.resolve(process.cwd(), 'src/components/Mode1Arena.tsx'), 'utf8');
  assert.ok(mode1Src.includes('suppressBurst: true'), 'Pending Gemini reserve must suppress premature supernova burst');
  assert.ok(mode1Src.includes('fireConfirmedHintBurst'), 'Mode 1 must emit burst on confirmed final paid delivery');
});

// =============================================================================
// POINT 02: FUDE DOJO CUSTOM KANJI SELECTION & REAL LEARNING BUCKETS
// =============================================================================
test('Point 02: Fude classifies all 6 real learning buckets without conflating recognition with blind writing, and launches exact custom set', () => {
  const now = Date.UTC(2027, 0, 1, 12, 0, 0);
  const progressMap: Record<string, KanjiProgress> = {
    // 1. Struggling: failed blind exam or repeated misses
    '日': {
      ...normalizeKanjiProgress('日'),
      seenCount: 6,
      correctCount: 2,
      wrongCount: 5,
      writingSeenCount: 2,
      writingBlindExamAttempts: 2,
      writingBlindExamPasses: 0,
      writingBestAccuracy: 52,
    },
    // 2. Relapsing: previously blind-graduated, now decayed >21 days
    '月': {
      ...normalizeKanjiProgress('月'),
      seenCount: 10,
      correctCount: 9,
      mastered: true,
      writingSeenCount: 4,
      writingDrillReps: 4,
      writingBlindExamAttempts: 2,
      writingBlindExamPasses: 2,
      writingBestAccuracy: 88,
      writingLastAt: now - 30 * 86_400_000,
      lastSeenAt: now - 30 * 86_400_000,
      mode1FsrsStabilityDays: 4,
    },
    // 3. Improving: active drill reps, not yet blind-graduated
    '火': {
      ...normalizeKanjiProgress('火'),
      seenCount: 4,
      correctCount: 3,
      writingSeenCount: 2,
      writingDrillReps: 2,
      writingCleanSolves: 2,
      writingBestAccuracy: 81,
      writingLastAt: now - 86_400_000,
      lastSeenAt: now - 86_400_000,
    },
    // 4. Known (recognition-only!): Mode 1 mastered, ZERO blind writing graduation!
    '水': {
      ...normalizeKanjiProgress('水'),
      seenCount: 14,
      correctCount: 14,
      mastered: true,
      writingSeenCount: 0,
      writingDrillReps: 0,
      writingBlindExamPasses: 0,
      lastSeenAt: now - 86_400_000,
      mode1FsrsStabilityDays: 40,
    },
    // 5. Mastered (actual blind calligraphy graduated!)
    '木': {
      ...normalizeKanjiProgress('木'),
      seenCount: 14,
      correctCount: 14,
      mastered: true,
      writingSeenCount: 8,
      writingDrillReps: 6,
      writingCleanSolves: 6,
      writingBlindExamAttempts: 2,
      writingBlindExamPasses: 2,
      writingBlindFlawlessPasses: 1,
      writingBestAccuracy: 94,
      writingLastAt: now - 86_400_000,
      lastSeenAt: now - 86_400_000,
      mode1FsrsStabilityDays: 45,
    },
    // 6. New: 金 is absent from progressMap
  };

  const sample = ['日', '月', '火', '水', '木', '金'].map((c) => KANJI_BY_CHAR[c]);
  const classified = Object.fromEntries(
    sample.map((k) => [k.char, classifyFudeKanjiStatus(k, progressMap[k.char], now)])
  );

  assert.equal(classified['日'].status, 'struggling');
  assert.equal(classified['月'].status, 'relapsing');
  assert.equal(classified['火'].status, 'improving');
  assert.equal(classified['水'].status, 'known', 'Recognition-mastered kanji with 0 blind passes must stay Known, NEVER Mastered');
  assert.equal(classified['木'].status, 'mastered', 'Blind-graduated kanji with healthy retention must classify as Mastered');
  assert.equal(classified['金'].status, 'new');

  const buckets = summarizeFudeKanjiBuckets(Object.values(classified));
  assert.equal(buckets.struggling, 1);
  assert.equal(buckets.relapsing, 1);
  assert.equal(buckets.improving, 1);
  assert.equal(buckets.known, 1);
  assert.equal(buckets.mastered, 1);
  assert.equal(buckets.new, 1);

  // Custom launch MUST preserve exact selected kanji in exact order with zero random substitution
  const picked = ['水', '火', '金'];
  const customQueue = buildFudeDojoQueue(
    ALL_KANJI,
    progressMap,
    {
      ...DEFAULT_FUDE_DOJO_CONFIG,
      dojoMode: 'practice_drill',
      selectionMode: 'custom',
      customKanjiChars: picked,
      roundCount: 12,
    },
    now
  );
  assert.deepEqual(
    customQueue.map((k) => k.char),
    picked,
    'Custom selection queue must match exact selected chars without padding random stage kanji'
  );
});

// =============================================================================
// POINT 03: LIVING JAPANESE 122-ENCOUNTER PERSISTENCE & NAVIGATION MAKEOVER
// =============================================================================
test('Point 03: Living Japanese persists all 122 immersion encounters and cleanly separates Active Lesson from hub tabs', () => {
  assert.equal(ALL_IMMERSION_ENCOUNTERS.length, 122);
  const lateEncounter = ALL_IMMERSION_ENCOUNTERS[105];
  assert.ok(lateEncounter, 'Encounter #106 (beyond legacy 60) must exist');

  let save = createEmptySaveData();
  const nowMs = Date.UTC(2027, 0, 1, 14, 0, 0);
  save = recordImmersion(save, lateEncounter.id, {
    id: 1,
    now: nowMs,
    correct: true,
    elapsedMs: 4200,
  });
  const itemKey = `${lateEncounter.id}/immersion`;
  assert.ok(
    Boolean(save.living?.items[itemKey]?.complete),
    'recordImmersion must persist encounter IDs beyond the first 60 snippets'
  );

  // Restore round-trip must NOT strip late encounters!
  const restored = restoreLiving(save.living);
  assert.ok(
    Boolean(restored?.items[itemKey]?.complete),
    'restoreLiving must validate against ALL_IMMERSION_ENCOUNTERS (122), not legacy 60'
  );

  // Structural nav checks for LivingJapanese.tsx & LivingImmersionReader.tsx
  const livingSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/LivingJapanese.tsx'), 'utf8');
  assert.ok(!livingSrc.includes("{ id: 'lesson'"), 'Active Lesson must be removed from flat peer tabs');
  assert.ok(livingSrc.includes('living-nav-activities') && livingSrc.includes('living-nav-reference'), 'LivingJapanese must group Playable Activities separately from Supporting Reference');

  const readerSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/LivingImmersionReader.tsx'), 'utf8');
  assert.ok(
    readerSrc.includes("useState(encounter.modalityFocus !== 'listening')") &&
      readerSrc.includes('immersion-jp-only-toggle'),
    'Immersion Reader must default English ON with an explicit JP-Only Challenge toggle'
  );
});

// =============================================================================
// POINT 04: FUDE DOJO SAVED HINTS COLLECTOR (ALL 3 STORES, ZERO REGENERATION)
// =============================================================================
test('Point 04: Fude saved hints collector reads Mode 1 notes, cached Gemini nuances, and Field Archive notes with origin badges', () => {
  const storage = createMemoryStorage();
  const char = '生';

  // Seed cached Gemini nuance (local storage only, zero network)
  const cacheKey = buildNuanceGeminiCacheKey({
    char,
    promptType: 'english',
    answers: [
      { id: 'life', label: 'life', kind: 'meaning' },
      { id: 'raw', label: 'raw', kind: 'meaning' },
    ],
  });
  saveApprovedGeminiNuance(
    {
      schemaVersion: NUANCE_GEMINI_SCHEMA_VERSION,
      cacheKey,
      char,
      promptType: 'english',
      answerSetSignature: 'life|raw',
      intro: 'Core image of something sprouting into existence.',
      usageInRealLife: 'Appears across life, birth, raw food, and student life.',
      answerSections: [
        {
          answerId: 'life',
          label: 'life',
          commonness: 'everyday',
          commonnessLabel: 'Very Common',
          register: 'everyday',
          explanation: 'Everyday living and vitality.',
          examples: [{ japanese: '生活', reading: 'せいかつ', english: 'daily life' }],
        },
      ],
      modelUsed: 'gemini-3-flash-preview',
      generatedAt: 1_700_000_002_000,
    },
    storage
  );

  const hints = collectFudeSavedHintsForKanji({
    char,
    savedAiriNotes: [
      {
        id: 'note_1',
        char,
        meaning: 'life / birth',
        kind: 'deep_hint',
        jpLead: 'いのちの芽生え',
        text: 'Picture a young shoot pushing straight out of the soil.',
        modelLabel: 'Sense Map Bookmark',
        savedAt: 1_700_000_005_000,
      },
      {
        id: 'note_other',
        char: '水',
        meaning: 'water',
        kind: 'deep_hint',
        jpLead: '水の流れ',
        text: 'Should not leak into 生 hints.',
        savedAt: 1_700_000_006_000,
      },
    ],
    fieldArchive: {
      version: 1,
      totalReviews: 1,
      entries: [
        {
          id: 'fa_1',
          surface: '生ビール',
          reading: 'なまびーる',
          romaji: 'namabiiru',
          meaning: 'draft beer',
          register: 'daily',
          sourceTag: 'Conversation',
          sourceSentence: 'とりあえず生ビールください。',
          usageNote: 'Classic izakaya first order.',
          kanjiInsight: '生 means fresh/unpasteurized here.',
          exampleSentenceJp: '生ビールを二杯お願いします。',
          exampleSentenceEn: 'Two draft beers, please.',
          kanjiChars: ['生'],
          personalNote: 'Remember izakaya draft beer = なま!',
          geminiEnriched: false,
          addedAt: 1_700_000_004_000,
          srs: {
            state: 'review',
            stabilityDays: 6,
            difficulty: 4,
            reps: 2,
            lapses: 0,
            dueAt: 1_700_500_000_000,
            lastReviewedAt: 1_700_000_004_000,
          },
        },
      ],
    },
    storage,
  });

  assert.equal(hints.length, 3, 'Must surface saved hints from all 3 stores for 生');
  const origins = new Set(hints.map((h) => h.origin));
  assert.ok(origins.has('mode1_note'), 'Must include Mode 1 saved note');
  assert.ok(origins.has('gemini_nuance'), 'Must include cached Gemini nuance');
  assert.ok(origins.has('field_archive'), 'Must include Field Archive entry + personal note');
  assert.ok(
    hints.some((h) => h.body.includes('Remember izakaya draft beer')),
    'Must preserve player personal Field Archive margin note'
  );
  assert.ok(
    hints.some((h) => h.body.includes('fresh/unpasteurized') && h.body.includes('Classic izakaya first order')),
    'Section G: Field Archive card must preserve BOTH kanjiInsight AND usageNote'
  );
  assert.equal(collectFudeSavedHintsForKanji({ char: '龍', storage }).length, 0, 'Empty kanji returns empty array cleanly');

  // Section G: Two distinct Mode 1 notes sharing the exact same first 96 chars must BOTH survive deduplication
  const sharedPrefix = 'A'.repeat(100);
  const dedupeCheck = collectFudeSavedHintsForKanji({
    char: '水',
    savedAiriNotes: [
      { id: 'n_a', char: '水', meaning: 'water', kind: 'deep_hint', jpLead: '水の流れ', text: `${sharedPrefix} — nuance alpha`, savedAt: 1000 },
      { id: 'n_b', char: '水', meaning: 'water', kind: 'deep_hint', jpLead: '水の流れ', text: `${sharedPrefix} — nuance beta`, savedAt: 2000 },
    ],
    storage,
  });
  assert.equal(dedupeCheck.length, 2, 'Deterministic dedupe must not drop distinct hints that share a 96-char prefix');

  // Verify Blind Exam strictly hides saved hints panel, renders subtitle/jpLead/reading, and removes 80-item picker cutoff
  const fudeSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/FudeDojoArena.tsx'), 'utf8');
  assert.ok(
    fudeSrc.includes('!hideGlyphForBlindExam && currentSavedHints.length > 0'),
    'FudeDojoArena must strictly gate saved hints behind !hideGlyphForBlindExam'
  );
  assert.ok(!fudeSrc.includes('filteredCustomEntries.slice(0, 80)'), 'Fude custom picker must not truncate at 80 entries');
  assert.ok(fudeSrc.includes('fude-custom-pagination'), 'Fude custom picker must expose full pagination controls');
  assert.ok(
    fudeSrc.includes('fude-saved-hint-subtitle') && fudeSrc.includes('fude-saved-hint-jplead'),
    'Fude saved hints UI must render stored subtitle and jpLead'
  );
});

// =============================================================================
// POINT 05: TALKING WITH AI.RI (MOCKED GEMINI + ANTI-HALLUCINATION GROUNDING)
// =============================================================================
test('Point 05: Talking with AI.RI supports Free/Goal modes, mocked Gemini endpoints, and strictly grounds teacher reports', async () => {
  assert.ok(AIRI_CHAT_GOALS.length >= 6, 'Curated goal scenarios must exist across beginner/intermediate/natural');

  const save = createEmptySaveData();
  const goal = pickAiriAssignedGoal(save, 'beginner');
  const opening = buildAiriOpeningTurn({ mode: 'goal', level: 'beginner', goal });
  assert.equal(opening.role, 'airi');
  assert.ok(opening.textJp.length > 0 && (opening.textEn?.length ?? 0) > 0);

  const hint = buildAiriChatHint({ hintId: 'chat_vocab_nudge', level: 'beginner', goal });
  assert.ok(hint.text.length > 0);

  // Mocked /api/airi/chat-turn round trip
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/airi/chat-turn')) {
        return new Response(
          JSON.stringify({
            ok: true,
            model: 'gemini-3-flash-preview',
            latencyMs: 142,
            replyJp: 'ホットコーヒーですね。サイズはMでよろしいですか？',
            replyEn: 'One hot coffee. Would medium size be alright?',
            mood: 'quiet_approve',
            goalProgressNoteEn: 'Ordered a drink politely.',
            goalAchieved: false,
            turnAssessment: {
              turnId: 'u1',
              category: 'meaningful_independent',
              meaningful: true,
              contextuallyAppropriate: true,
              demonstratesTransfer: false,
              reasonEn: 'Clear polite coffee order in Japanese.',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/api/airi/chat-analyze')) {
        return new Response(
          JSON.stringify({
            ok: true,
            model: 'gemini-3-flash-preview',
            data: {
              overallSummaryEn: 'Great polite café exchange with clear requests.',
              airiClosingJp: '自然で丁寧な注文だったよ。次もこの調子で行こう。',
              airiClosingEn: 'That was a natural, polite order. Keep that up next time.',
              goalStatus: 'achieved',
              goalSummaryEn: 'You ordered your drink and answered the size question clearly.',
              demonstratedLevel: 'basic_production',
              turnAssessments: [
                {
                  turnId: 'u1',
                  quotedUserText: 'コーヒーをください',
                  category: 'meaningful_independent',
                  meaningful: true,
                  contextuallyAppropriate: true,
                  demonstratesTransfer: false,
                  reasonEn: 'Polite and natural drink order.',
                },
                {
                  turnId: 'u2',
                  quotedUserText: 'サイズMお願いします',
                  category: 'partial_learning',
                  meaningful: true,
                  contextuallyAppropriate: true,
                  demonstratesTransfer: false,
                  reasonEn: 'Understandable size choice missing the particle で.',
                },
              ],
              quotedStrengths: [
                {
                  quotedUserText: 'コーヒーをください',
                  explanationEn: 'Clear polite request using をください.',
                },
                {
                  // HALLUCINATED AI.RI LINE: MUST BE STRIPPED!
                  quotedUserText: 'ホットコーヒーですね',
                  explanationEn: 'Should be stripped because AI.RI said this, not the user!',
                },
              ],
              corrections: [
                {
                  quotedUserText: 'サイズMお願いします',
                  explanationEn: 'Adding で makes the size choice grammatically complete. Your pronunciation sounds great.',
                  suggestedJp: 'Mサイズでお願いします。',
                },
                {
                  // FABRICATED QUOTE NEVER WRITTEN BY USER: MUST BE STRIPPED!
                  quotedUserText: 'ラーメンを食べたいです',
                  explanationEn: 'Hallucinated quote must be dropped.',
                  suggestedJp: 'ラーメンが食べたいです',
                },
              ],
              naturalAlternatives: [
                {
                  quotedUserText: 'コーヒーをください',
                  explanationEn: 'At a café counter, ホットコーヒーを一つお願いします feels even more natural.',
                  suggestedJp: 'ホットコーヒーを一つお願いします。',
                },
              ],
              vocabularyObserved: ['コーヒー', 'サイズ', '新幹線'], // 新幹線 never used -> must be stripped!
              nextFocusEn: 'Practice specifying hot vs iced and dine-in vs takeout.',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('{}', { status: 404 });
    }) as typeof fetch;

    const turnRes = await requestAiriChatTurn({
      mode: 'goal',
      level: 'beginner',
      goal,
      transcript: [opening],
      userText: 'コーヒーをください',
      userTurnId: 'u1',
    });
    assert.equal(turnRes.provider, 'gemini');
    assert.equal(turnRes.replyJp, 'ホットコーヒーですね。サイズはMでよろしいですか？');
    assert.equal(turnRes.turnAssessment?.turnId, 'u1');
    assert.equal(turnRes.turnAssessment?.category, 'meaningful_independent');

    const transcript: AiriChatTurnRecordV1[] = [
      opening,
      { id: 'u1', role: 'user', textJp: 'コーヒーをください', ts: 1000 },
      { id: 'a2', role: 'airi', textJp: turnRes.replyJp, textEn: turnRes.replyEn, ts: 2000 },
      { id: 'u2', role: 'user', textJp: 'サイズMお願いします', ts: 3000 },
    ];

    const report = await requestAiriChatAnalysis({
      mode: 'goal',
      level: 'beginner',
      goal,
      transcript,
    });

    assert.equal(report.provider, 'gemini');
    assert.equal(report.quotedStrengths.length, 1, 'AI.RI own line must be stripped from quotedStrengths');
    assert.equal(report.quotedStrengths[0].quotedUserText, 'コーヒーをください');
    assert.equal(report.corrections.length, 1, 'Fabricated user quote must be stripped from corrections');
    assert.equal(report.corrections[0].quotedUserText, 'サイズMお願いします');
    assert.ok(
      !/pronunciation/i.test(report.corrections[0].explanationEn),
      'Text chat analysis must strip hallucinated pronunciation claims'
    );
    assert.equal(report.naturalAlternatives.length, 1, 'Objective errors and natural alternatives must stay separate');
    assert.ok(report.vocabularyObserved.includes('コーヒー'));
    assert.ok(!report.vocabularyObserved.includes('新幹線'), 'Unwritten vocabulary must be stripped');

    // Persistence + ledger event + strict duplicate report-ID idempotency (Section C)
    const saved = saveAiriConversationReport(save, report);
    assert.equal(saved.airiConversations?.length, 1);
    const xpAfterFirst = saved.totalXp;
    assert.ok(xpAfterFirst > save.totalXp, 'Verified live Japanese chat report should grant honest XP once');
    const drafts = getAttachedLedgerDrafts(saved);
    assert.ok(drafts.some((d) => d.arena === 'talking_airi'), 'Completed AI.RI chat must emit talking_airi ledger event');

    // Replaying exact same report ID MUST award 0 extra XP and never duplicate saved report
    const savedDup = saveAiriConversationReport(saved, report);
    assert.equal(savedDup.totalXp, xpAfterFirst, 'Duplicate saveAiriConversationReport must award 0 extra XP');
    assert.equal(savedDup.airiConversations?.length, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }

  // Section C: HTTP 503 + invalid non-Japanese input ("abc") -> analysisStatus === 'unavailable', ZERO goal attainment, ZERO XP/ledger!
  const prevFetch2 = globalThis.fetch;
  try {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ ok: false, error: 'Service Unavailable' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;

    const badTranscript: AiriChatTurnRecordV1[] = [
      opening,
      { id: 'u1', role: 'user', textJp: 'abc', ts: 1000 },
      { id: 'a2', role: 'airi', textJp: 'かしこまりました。', textEn: 'Understood.', ts: 2000 },
      { id: 'u2', role: 'user', textJp: 'how much', ts: 3000 },
    ];
    const unavailReport = await requestAiriChatAnalysis({
      mode: 'goal',
      level: 'beginner',
      goal,
      transcript: badTranscript,
    });
    assert.equal(unavailReport.analysisStatus, 'unavailable', '503 provider failure must produce explicit unavailable report');
    assert.notEqual(unavailReport.goalStatus, 'achieved', 'Offline/503 report must NEVER falsely mark goal achieved');
    assert.equal(unavailReport.quotedStrengths.length, 0, 'Unavailable report must NEVER fabricate praise');

    const saveAfterUnavail = saveAiriConversationReport(save, unavailReport);
    assert.equal(saveAfterUnavail.totalXp, save.totalXp, 'Unavailable/non-Japanese report must award 0 XP');
    assert.equal(getAttachedLedgerDrafts(saveAfterUnavail).length, 0, 'Unavailable/non-Japanese report must emit 0 clean ledger evidence');
  } finally {
    globalThis.fetch = prevFetch2;
  }

  // Section C: 52-turn conversation sends ALL turns (including Turn 1 distinctive phrase) without 24/40 truncation
  const prevFetch3 = globalThis.fetch;
  try {
    let capturedTranscript: Array<{ textJp: string }> = [];
    globalThis.fetch = (async (_url, init) => {
      const parsedBody = JSON.parse(String(init?.body ?? '{}')) as { transcript?: Array<{ textJp: string }> };
      capturedTranscript = parsedBody.transcript ?? [];
      return new Response(
        JSON.stringify({
          ok: true,
          model: 'gemini-3-flash-preview',
          data: {
            overallSummaryEn: 'Reviewed your full conversation, including your first greeting. You said かしこまりました nicely.',
            airiClosingJp: 'たくさん話せて楽しかったよ。',
            airiClosingEn: 'That was a great long chat.',
            goalStatus: 'partial',
            goalSummaryEn: 'You requested coffee (コーヒーをください) but did not specify iced (つめたい).',
            demonstratedLevel: 'basic_production',
            turnAssessments: [
              {
                turnId: 'u_turn_1',
                quotedUserText: 'はじめの特別な挨拶です',
                category: 'meaningful_independent',
                meaningful: true,
                contextuallyAppropriate: true,
                demonstratesTransfer: false,
                reasonEn: 'Clear opening greeting from turn 1.',
              },
            ],
            quotedStrengths: [{ quotedUserText: 'はじめの特別な挨拶です', explanationEn: 'Clear opening greeting from turn 1.' }],
            corrections: [],
            naturalAlternatives: [],
            vocabularyObserved: ['はじめの特別な挨拶です', 'かしこまりました'],
            nextFocusEn: 'Specify hot vs iced drinks next time.',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    const longTranscript: AiriChatTurnRecordV1[] = [
      opening,
      { id: 'u_turn_1', role: 'user', textJp: 'はじめの特別な挨拶です', ts: 1000 },
      { id: 'a_turn_2', role: 'airi', textJp: 'かしこまりました。', textEn: 'Understood.', ts: 1100 },
    ];
    for (let i = 0; i < 25; i++) {
      longTranscript.push({ id: `u_${i + 2}`, role: 'user', textJp: `コーヒーをください (${i + 2})`, ts: 2000 + i * 200 });
      longTranscript.push({ id: `a_${i + 2}`, role: 'airi', textJp: 'はい、どうぞ。', textEn: 'Here you go.', ts: 2100 + i * 200 });
    }
    assert.ok(longTranscript.length >= 52, 'Test transcript must exceed old 40-turn truncation limit');

    const longReport = await requestAiriChatAnalysis({
      mode: 'goal',
      level: 'beginner',
      goal,
      transcript: longTranscript,
    });
    assert.ok(
      capturedTranscript.some((t) => t.textJp === 'はじめの特別な挨拶です'),
      'Full 52-turn transcript including Turn 1 must be sent to /api/airi/chat-analyze'
    );
    assert.ok(
      !longReport.vocabularyObserved.includes('かしこまりました'),
      'AI.RI-only phrase かしこまりました must never appear in vocabularyObserved'
    );
    assert.ok(
      !longReport.overallSummaryEn.includes('かしこまりました'),
      'AI.RI-only phrase かしこまりました must be scrubbed from narrative summary prose too'
    );
  } finally {
    globalThis.fetch = prevFetch3;
  }

  // Honest zero-fabrication guard on empty chat (0 user messages)
  const emptyReport = normalizeAndGroundChatAnalysis({
    raw: {
      overallSummaryEn: 'Great job!',
      quotedStrengths: [{ quotedUserText: 'ありがとう', explanationEn: 'Fake praise' }],
      vocabularyObserved: ['ありがとう'],
    },
    mode: 'free',
    level: 'beginner',
    transcript: [opening],
    provider: 'gemini',
  });
  assert.equal(emptyReport.userTurnCount, 0);
  assert.equal(emptyReport.quotedStrengths.length, 0);
  assert.equal(emptyReport.vocabularyObserved.length, 0);
  assert.ok(/before sending any Japanese/i.test(emptyReport.overallSummaryEn));
});

// =============================================================================
// POINT 06: MODE 1 DISCOVERY / LEARN FIRST + COHORT SIMULATIONS
// =============================================================================
test('Point 06: Discovery Learn First offers gentle scaffolding with strictly lower rewards and zero mastery farming', () => {
  const sampleQueue = ALL_KANJI.slice(0, 10);
  const emptyProgress: Record<string, KanjiProgress> = {};

  // 1. Score & Evidence Weight monotonicity: Discovery < Guided < Adaptive < Hard
  const baseScoreArgs = {
    wrongAttempts: 0,
    hintsUsed: 0,
    lost: false,
    gaveUp: false,
    elapsedMs: 3200,
    choiceCount: 6,
    baselineChoiceCount: 6,
  };
  const discEval = evaluateMode1PsychometricRound({ ...baseScoreArgs, difficulty: 'discovery' });
  const guidedEval = evaluateMode1PsychometricRound({ ...baseScoreArgs, difficulty: 'guided' });
  const adaptEval = evaluateMode1PsychometricRound({ ...baseScoreArgs, difficulty: 'adaptive' });
  const hardEval = evaluateMode1PsychometricRound({ ...baseScoreArgs, difficulty: 'hard' });
  assert.ok(
    discEval.difficultyMultiplier < guidedEval.difficultyMultiplier &&
      guidedEval.difficultyMultiplier < adaptEval.difficultyMultiplier &&
      adaptEval.difficultyMultiplier < hardEval.difficultyMultiplier,
    `Difficulty multipliers must order Discovery(${discEval.difficultyMultiplier}) < Guided(${guidedEval.difficultyMultiplier}) < Adaptive(${adaptEval.difficultyMultiplier}) < Hard(${hardEval.difficultyMultiplier})`
  );

  const wDisc = resolveEvidenceQualityWeight({ mode: 'mode1', difficulty: 'discovery', choiceCount: 6, isSurvivalMode: false, isIndependent: true }).weight;
  const wGuided = resolveEvidenceQualityWeight({ mode: 'mode1', difficulty: 'guided', choiceCount: 6, isSurvivalMode: false, isIndependent: true }).weight;
  const wAdapt = resolveEvidenceQualityWeight({ mode: 'mode1', difficulty: 'adaptive', choiceCount: 6, isSurvivalMode: false, isIndependent: true }).weight;
  const wHard = resolveEvidenceQualityWeight({ mode: 'mode1', difficulty: 'hard', choiceCount: 6, isSurvivalMode: false, isIndependent: true }).weight;
  assert.ok(wDisc < wGuided && wGuided < wAdapt && wAdapt < wHard, `Evidence weights must order Discovery(${wDisc}) < Guided(${wGuided}) < Adaptive(${wAdapt}) < Hard(${wHard})`);

  // 2. Lumen reward & budget: Discovery gives generous starting buffer, 0 miss penalty, tiny +1 clean cap, 0 when studied/assisted
  const discBudget = computeCalibratedLumenBudget(sampleQueue, emptyProgress, false, { difficulty: 'discovery', choiceCount: 6, stage: 1 });
  const adaptBudget = computeCalibratedLumenBudget(sampleQueue, emptyProgress, false, { difficulty: 'adaptive', choiceCount: 6, stage: 1 });
  assert.ok(discBudget.startingPoints >= adaptBudget.startingPoints, 'Discovery gives beginners comfortable starting Lumen');

  const discCleanLumen = computeCardSolvePointReward({
    difficulty: 'discovery',
    wrongAttempts: 0,
    hintsUsed: 0,
    isMultiMeaning: false,
    lockedCount: 1,
    totalTargets: 1,
    lost: false,
    partialCredit: false,
    nextCombo: 3,
    hintlessStreak: 5,
    choiceCount: 6,
    paceRatio: 0.7,
    isEarlyOrShaky: true,
    currentPoints: 10,
  });
  const adaptCleanLumen = computeCardSolvePointReward({
    difficulty: 'adaptive',
    wrongAttempts: 0,
    hintsUsed: 0,
    isMultiMeaning: false,
    lockedCount: 1,
    totalTargets: 1,
    lost: false,
    partialCredit: false,
    nextCombo: 3,
    hintlessStreak: 5,
    choiceCount: 10,
    paceRatio: 0.7,
    isEarlyOrShaky: true,
    currentPoints: 10,
  });
  assert.ok(discCleanLumen.earned <= 1, 'Discovery clean Lumen reward is capped at +1');
  assert.ok(discCleanLumen.earned < adaptCleanLumen.earned, 'Independent Adaptive recall must pay strictly more Lumen than Discovery');

  const discStudiedLumen = computeCardSolvePointReward({
    difficulty: 'discovery',
    studied: true,
    wrongAttempts: 0,
    hintsUsed: 0,
    isMultiMeaning: false,
    lockedCount: 1,
    totalTargets: 1,
    lost: false,
    partialCredit: false,
    nextCombo: 3,
    hintlessStreak: 5,
    choiceCount: 6,
    paceRatio: 0.7,
    isEarlyOrShaky: true,
    currentPoints: 10,
  });
  assert.equal(discStudiedLumen.earned, 0, 'Studying the meaning first in Discovery pays 0 Lumen');

  // 3. Discovery grants 4 gentle attempts (> Guided 3 > Hard 2)
  assert.equal(getMode1MaxAttempts('discovery'), 4, 'Discovery grants 4 low-pressure attempts');
  assert.equal(getMode1MaxAttempts('adaptive'), 3);
  assert.equal(getMode1MaxAttempts('hard'), 2);

  // 4. Cohort Simulation: Studied Discovery cannot farm high-tier Aura mastery vs Experienced Hard Crucible
  let freshSave = createEmptySaveData();
  let expSave = createEmptySaveData();
  const targetChar = '日';
  const baseTs = Date.UTC(2027, 0, 1, 10, 0, 0);

  for (let i = 0; i < 6; i++) {
    // Learner A repeatedly taps Study First in Discovery
    freshSave = applyMode1Outcome(freshSave, {
      char: targetChar,
      score: 45,
      xpEarned: Math.round(18 * discEval.difficultyMultiplier),
      wrongAttempts: 0,
      hintsUsed: 0,
      skipped: false,
      studied: true,
      difficulty: 'discovery',
      choiceCount: 6,
      elapsedMs: 3500,
      nowMs: baseTs + i * 86_400_000,
      attemptId: `disc_study_${i}`,
    });
    // Learner B solves cleanly in Adaptive/Hard without study aids
    expSave = applyMode1Outcome(expSave, {
      char: targetChar,
      score: 120,
      xpEarned: Math.round(18 * hardEval.difficultyMultiplier),
      wrongAttempts: 0,
      hintsUsed: 0,
      skipped: false,
      studied: false,
      difficulty: 'hard',
      choiceCount: 12,
      elapsedMs: 2600,
      nowMs: baseTs + i * 86_400_000,
      attemptId: `hard_clean_${i}`,
    });
  }

  const freshP = freshSave.progress[targetChar];
  const expP = expSave.progress[targetChar];
  assert.equal(freshP.mastered, false, 'Repeatedly using Study First in Discovery must NEVER farm mastery');
  assert.ok(
    (expP.aura3?.meaning?.cleanCount ?? 0) > (freshP.aura3?.meaning?.cleanCount ?? 0),
    'Independent Hard Crucible must accumulate strictly stronger Aura 3.0 meaning evidence than Discovery Study First'
  );
  assert.ok(
    (expP.aura3?.solaris?.independentCleanCount ?? 0) > (freshP.aura3?.solaris?.independentCleanCount ?? 0),
    'Independent Hard Crucible must accumulate strictly stronger Solaris evidence than Discovery Study First'
  );
  assert.ok(
    expSave.totalXp > freshSave.totalXp,
    'Independent Hard Crucible must earn strictly more XP than Discovery Study First'
  );

  // Section E follow-up regression: Mode1Arena Study First handler must award 0 Lumen in Discovery AND pass `studied` into computeCardSolvePointReward
  const mode1Src = fs.readFileSync(path.resolve(process.cwd(), 'src/components/Mode1Arena.tsx'), 'utf8');
  assert.ok(
    !mode1Src.includes("adjustInsightPoints(4, 'Study Spark')"),
    'Discovery Study First must NEVER award +4 Lumen inflation per reveal'
  );
  assert.ok(
    mode1Src.includes('studied: isStudiedCard'),
    'Mode1Arena must pass studied flag into computeCardSolvePointReward'
  );
});

// =============================================================================
// POINT 07 (SECTION F): KANA READINESS, STRICT TYPING DIRECTION & REPEAT GUARD
// =============================================================================
test('Point 07 (Section F): Kana gates capstones by requiredKana readiness, enforces strict typing direction, logs specific sentence URIs, and prevents immediate repeat XP', () => {
  assert.equal(HIRAGANA_ENTRIES.length, 104, 'Hiragana must cover all 104 basic + voiced + yoon items');
  assert.equal(KATAKANA_ENTRIES.length, 118, 'Katakana must cover 104 + long vowel mark ー + 13 extended loanword combinations');
  assert.ok(KATAKANA_ENTRIES.some((e) => e.symbol === 'ー'), 'Katakana must include prolonged sound mark ー');
  assert.ok(KATAKANA_ENTRIES.some((e) => e.symbol === 'ティ' && e.romaji === 'ti'), 'Katakana must include extended loanword combinations like ティ');
  assert.ok(KANA_SENTENCE_CHALLENGES.length >= 20, 'Kana tracks must include level-appropriate sentence-making challenges');

  // Visual twin confusers must be wired
  const nu = HIRAGANA_ENTRIES.find((e) => e.symbol === 'ぬ')!;
  assert.ok(nu.confusers.includes('め'), 'ぬ must list visual twin め');
  const shi = KATAKANA_ENTRIES.find((e) => e.symbol === 'シ')!;
  assert.ok(shi.confusers.includes('ツ') && shi.confusers.includes('ン'), 'シ must list visual twins ツ and ン');

  // 1. 100 fresh 10-round sessions per script -> ZERO unlearned sentence capstone ambushes!
  let freshHiraCapstones = 0;
  let freshKataCapstones = 0;
  for (let i = 0; i < 100; i++) {
    const hq = buildMode1KanaQueue({ ...DEFAULT_MODE1_KANA_CONFIG, script: 'hiragana', roundCount: 10, includeSentences: true }, undefined);
    const kq = buildMode1KanaQueue({ ...DEFAULT_MODE1_KANA_CONFIG, script: 'katakana', roundCount: 10, includeSentences: true }, undefined);
    assert.equal(hq.length, 10);
    assert.equal(kq.length, 10);
    freshHiraCapstones += hq.filter((q) => q.kind === 'sentence_make').length;
    freshKataCapstones += kq.filter((q) => q.kind === 'sentence_make').length;
  }
  assert.equal(freshHiraCapstones, 0, 'Fresh Hiragana profiles must get 0 unlearned sentence capstones across 100 sessions');
  assert.equal(freshKataCapstones, 0, 'Fresh Katakana profiles must get 0 unlearned sentence capstones across 100 sessions');

  // Explicit supported preview opt-in yields beginner-only preview sentences tagged isSupportedPreview: true (0 mastery)
  const previewQ = buildMode1KanaQueue(
    { ...DEFAULT_MODE1_KANA_CONFIG, script: 'hiragana', roundCount: 8, includeSentences: true, allowSupportedSentencePreview: true },
    undefined,
    () => 0.42
  );
  const previewSent = previewQ.find((q) => q.kind === 'sentence_make');
  assert.ok(previewSent?.isSupportedPreview, 'Opt-in starter sentence preview must be explicitly tagged isSupportedPreview');
  assert.equal(previewSent?.sentence?.tier, 'beginner', 'Supported preview must never serve developing-tier ambushes');

  // 2. Once requiredKana for ks_hira_01 are familiar (cleanCount >= 1), sentence unlocks with specific URI!
  const firstHiraSent = KANA_SENTENCE_CHALLENGES.find((s) => s.script === 'hiragana' && s.tier === 'beginner')!;
  let readySave = createEmptySaveData();
  const baseT = Date.UTC(2027, 0, 1, 9, 0, 0);
  for (const sym of firstHiraSent.requiredKana) {
    readySave = recordMode1KanaAttempt(readySave, {
      script: 'hiragana',
      symbol: sym,
      correct: true,
      clean: true,
      nowMs: baseT,
      attemptId: `seed_${sym}`,
    });
  }
  const eligible = getEligibleKanaSentences('hiragana', readySave.kanaProgress, 'basic');
  assert.ok(eligible.some((s) => s.id === firstHiraSent.id), 'Mastering requiredKana must unlock the matching beginner sentence');

  const readyQ = buildMode1KanaQueue(
    { ...DEFAULT_MODE1_KANA_CONFIG, script: 'hiragana', roundCount: 8, includeSentences: true },
    readySave.kanaProgress,
    () => 0.42
  );
  const unlockedSent = readyQ.find((q) => q.kind === 'sentence_make' && !q.isSupportedPreview);
  assert.ok(unlockedSent, 'Ready learner must receive scored readiness-matched sentence capstone');
  const sentRes = gradeMode1KanaTypedInput(unlockedSent!, unlockedSent!.sentence!.acceptedAnswers[0]);
  assert.equal(sentRes.correct, true);
  assert.ok(sentRes.feedbackEn.includes(unlockedSent!.sentence!.promptEn), 'Sentence feedback must include faithful English meaning');

  // Specific sentence URI (`kana:hiragana:sent:<id>`)
  const afterSent = recordMode1KanaAttempt(readySave, {
    script: 'hiragana',
    isSentence: true,
    sentenceId: unlockedSent!.sentence!.id,
    correct: true,
    clean: true,
    nowMs: baseT + 10_000,
    attemptId: `sent_pass_${unlockedSent!.sentence!.id}`,
  });
  const sentDrafts = getAttachedLedgerDrafts(afterSent);
  assert.ok(
    sentDrafts.some((d) => d.primaryUri === `kana:hiragana:sent:${unlockedSent!.sentence!.id}`),
    'Kana sentence mastery must log specific kana:<script>:sent:<sentenceId> URI'
  );

  // 3. Strict active-recall typing prompt/answer direction (reject copying visible glyph & wrong script!)
  const hiraReadTyping = {
    id: 'test_hira_read',
    script: 'hiragana' as const,
    kind: 'active_typing' as const,
    typingDirection: 'kana_to_romaji' as const,
    entry: nu,
    promptPrimary: nu.symbol,
    promptSub: 'Type romaji',
    choices: [],
    correctAnswer: nu.romaji,
    acceptedAnswers: [nu.romaji],
    audioText: nu.symbol,
    isVisualTwinBoard: false,
  };
  assert.equal(gradeMode1KanaTypedInput(hiraReadTyping, 'nu').correct, true, 'Valid romaji passes kana_to_romaji');
  assert.equal(gradeMode1KanaTypedInput(hiraReadTyping, 'ぬ').correct, false, 'Copying visible glyph ぬ MUST be rejected');
  assert.equal(gradeMode1KanaTypedInput(hiraReadTyping, 'ヌ').correct, false, 'Cross-script Katakana ヌ MUST be rejected on kana_to_romaji');

  const hiraProdTyping = {
    ...hiraReadTyping,
    id: 'test_hira_prod',
    typingDirection: 'sound_to_kana' as const,
    promptPrimary: nu.romaji,
    correctAnswer: nu.symbol,
    acceptedAnswers: [nu.symbol],
  };
  assert.equal(gradeMode1KanaTypedInput(hiraProdTyping, 'ぬ').correct, true, 'Target Hiragana ぬ passes sound_to_kana');
  assert.equal(gradeMode1KanaTypedInput(hiraProdTyping, 'ヌ').correct, false, 'Cross-script Katakana ヌ MUST be rejected on Hiragana sound_to_kana');
  assert.equal(gradeMode1KanaTypedInput(hiraProdTyping, 'nu').correct, false, 'Echoing visible romaji "nu" MUST be rejected on sound_to_kana');

  const kataProdTyping = {
    id: 'test_kata_prod',
    script: 'katakana' as const,
    kind: 'active_typing' as const,
    typingDirection: 'sound_to_kana' as const,
    entry: shi,
    promptPrimary: shi.romaji,
    promptSub: 'Type Katakana',
    choices: [],
    correctAnswer: shi.symbol,
    acceptedAnswers: [shi.symbol],
    audioText: shi.symbol,
    isVisualTwinBoard: false,
  };
  assert.equal(gradeMode1KanaTypedInput(kataProdTyping, 'シ').correct, true, 'Target Katakana シ passes Katakana sound_to_kana');
  assert.equal(gradeMode1KanaTypedInput(kataProdTyping, 'し').correct, false, 'Cross-script Hiragana し MUST be rejected on Katakana sound_to_kana');

  // Hints work cleanly
  const kHint = buildKanaHintContent('kana_mnemonic', hiraReadTyping);
  assert.ok(kHint.text.length > 0);

  // 4. Persistence isolation + immediate-repeat XP/evidence guard + attemptId idempotency
  let save = createEmptySaveData();
  save = recordMode1KanaAttempt(save, {
    script: 'katakana',
    symbol: 'シ',
    correct: true,
    clean: true,
    wasTyped: true,
    attemptId: 'k_att_1',
    nowMs: baseT,
  });
  assert.equal(Object.keys(save.progress).length, 0, 'Kana attempts must NEVER pollute Kanji progress or award Kanji Auras');
  assert.equal(save.kanaProgress?.katakana['シ']?.typedCleanCount, 1);
  const xpAfterFirstKana = save.totalXp;

  // Immediate repeat 1 second later (even with new attemptId) MUST NOT award +14 XP or inflate cleanCount!
  const afterImmediateRepeat = recordMode1KanaAttempt(save, {
    script: 'katakana',
    symbol: 'シ',
    correct: true,
    clean: true,
    wasTyped: true,
    attemptId: 'k_att_2',
    nowMs: baseT + 1000,
  });
  assert.equal(afterImmediateRepeat.totalXp, xpAfterFirstKana, 'Immediate kana repeat within 1s must earn 0 extra XP');
  assert.equal(afterImmediateRepeat.kanaProgress?.katakana['シ']?.cleanCount, 1, 'Immediate kana repeat must not inflate cleanCount');

  // Exact duplicate attemptId is strict no-op
  const afterDupAttempt = recordMode1KanaAttempt(save, {
    script: 'katakana',
    symbol: 'シ',
    correct: true,
    clean: true,
    wasTyped: true,
    attemptId: 'k_att_1',
    nowMs: baseT + 3_600_000,
  });
  assert.equal(afterDupAttempt.totalXp, xpAfterFirstKana, 'Replaying identical attemptId must be strict no-op');

  const summary = summarizeKanaScriptMastery('katakana', save.kanaProgress);
  assert.equal(summary.seen, 1);
  assert.equal(summary.total, 118);

  // Save encode/decode preserves kanaProgress
  const roundTrip = decodeLocalSave(encodeLocalSave(save), true);
  assert.equal(roundTrip.kanaProgress?.katakana['シ']?.typedCleanCount, 1);
});

// =============================================================================
// SECTIONS A, D & G: SESSION-ONLY LUMEN, FORGE PROGRESSION PRESERVATION, ENGLISH FIDELITY & 6-PERM MERGE
// =============================================================================
test('Sections A, D & G: Session-only Lumen, zero Forge progression wipe, canonical repeat guards, Word Link 直 fidelity, and 6-permutation merge', async () => {
  // Section A: Verify all active modes define calibrated schedules and use pure session-local banks
  for (const modeId of [
    'mode1_kanji',
    'mode1_kana',
    'conjugation_forge',
    'sentence_forge',
    'particle_arena',
    'sense_arena',
    'talking_airi',
  ] as const) {
    const sched = UNIVERSAL_LUMEN_SCHEDULES[modeId];
    assert.ok(sched && sched.hints.length >= 2, `${modeId} must define calibrated Lumen hints`);
    for (const h of sched.hints) {
      assert.ok(h.cost >= 1 && h.cost <= 8, `${modeId}:${h.id} cost (${h.cost}) must be calibrated`);
    }
  }

  // Independent session banks never carry over across sessions/modes
  let bank1 = createSessionLumenBank({ modeId: 'conjugation_forge', roundCount: 8, startingBalance: 18 });
  const s1 = spendSessionLumen(bank1, { txId: 'tx_cf_1', amount: 4 });
  assert.equal(s1.ok, true);
  assert.equal(s1.bank.balance, 14);
  bank1 = s1.bank;

  // Duplicate txId is strictly idempotent
  const s1Dup = spendSessionLumen(bank1, { txId: 'tx_cf_1', amount: 4 });
  assert.equal(s1Dup.duplicate, true);
  assert.equal(s1Dup.bank.balance, 14);

  // Overspend rejected
  const over = spendSessionLumen(bank1, { txId: 'tx_over', amount: 999 });
  assert.equal(over.ok, false);
  assert.equal(over.bank.balance, 14);

  // Unmatched refund strictly rejected (NEVER mints currency!)
  const badRef = refundSessionLumen(bank1, { txId: 'tx_bad_ref', originalSpendTxId: 'nonexistent', amount: 4 });
  assert.equal(badRef.ok, false);
  assert.equal(badRef.reason, 'no_matching_spend');
  assert.equal(badRef.bank.balance, 14);

  // Matched refund restores only up to original spend and cannot double-refund
  const goodRef = refundSessionLumen(bank1, { txId: 'tx_good_ref', originalSpendTxId: 'tx_cf_1', amount: 4 });
  assert.equal(goodRef.ok, true);
  assert.equal(goodRef.bank.balance, 18);
  bank1 = goodRef.bank;
  const doubleRef = refundSessionLumen(bank1, { txId: 'tx_double_ref', originalSpendTxId: 'tx_cf_1', amount: 4 });
  assert.equal(doubleRef.ok, false);
  assert.equal(doubleRef.bank.balance, 18);

  // Earn & penalty work cleanly inside the session
  const earned = earnSessionLumen(bank1, { txId: 'tx_earn_1', amount: 3 });
  assert.equal(earned.bank.balance, 21);
  const penalized = penalizeSessionLumen(earned.bank, { txId: 'tx_pen_1', amount: 2 });
  assert.equal(penalized.bank.balance, 19);

  // Starting a brand-new session in another mode initializes an independent bank (zero carryover)
  const bank2 = createSessionLumenBank({ modeId: 'sentence_forge', roundCount: 8 });
  assert.notEqual(bank2.sessionId, bank1.sessionId);
  assert.equal(bank2.spentThisSession, 0);
  assert.equal(bank2.earnedThisSession, 0);

  // Fresh save has NO persistent lumenWallet
  const freshSave = createEmptySaveData();
  assert.equal(freshSave.lumenWallet, undefined, 'New saves must NOT carry an active persistent lumenWallet');

  // =========================================================================
  // SECTION D CRITICAL REPRODUCTION: Forge progress MUST survive Particle quiz AND Sandbox puzzle!
  // =========================================================================
  const t0 = Date.UTC(2027, 0, 1, 12, 0, 0);
  let progSave = createEmptySaveData();
  progSave = recordConjugationForgeOutcome(progSave, {
    kind: 'sentence',
    itemId: 'sf_01',
    wordSurface: '食べる',
    wordClass: 'ichidan',
    formKey: 'polite_nonpast',
    moduleId: 'mod_01',
    correct: true,
    assisted: false,
    typedInput: true,
    elapsedMs: 4200,
    attemptId: 'att_sf_01',
    now: t0,
  });
  progSave = recordConjugationForgeOutcome(progSave, {
    kind: 'surgery',
    itemId: 'surg_01',
    wordSurface: '行く',
    wordClass: 'godan',
    formKey: 'past',
    moduleId: 'mod_02',
    correct: true,
    assisted: false,
    typedInput: true,
    elapsedMs: 5100,
    attemptId: 'att_surg_01',
    now: t0 + 5000,
  });
  assert.equal(progSave.living?.grammar?.conjugation?.formCleanPasses, 2);
  assert.deepEqual(progSave.living?.grammar?.conjugation?.sentenceSolvedIds, ['sf_01']);
  assert.deepEqual(progSave.living?.grammar?.conjugation?.surgerySolvedIds, ['surg_01']);

  // Now run Particle Arena quiz AND Word-Order Sandbox puzzle (the exact bug that wiped conjugation before!)
  const afterQuiz = recordGrammarPractice(progSave, {
    kind: 'quiz',
    id: 'pl:は',
    trapTag: 'particle_wa_ga',
    correct: true,
    wrongAttempts: 0,
    assisted: false,
    attemptId: 'att_pa_1',
    now: t0 + 10_000,
  });
  assert.equal(afterQuiz.canonicalOutcome, 'first_clean');
  const afterPuzzle = recordGrammarPractice(afterQuiz.save, {
    kind: 'puzzle',
    id: 'sb_1',
    trapTag: 'ni_vs_de',
    correct: true,
    wrongAttempts: 0,
    assisted: false,
    attemptId: 'att_sb_1',
    now: t0 + 15_000,
  });
  assert.equal(afterPuzzle.canonicalOutcome, 'first_clean');

  // Verify exact conjugation progress survived 100% intact AND survives JSON reload via restoreLiving!
  const reloadedLiving = restoreLiving(JSON.parse(JSON.stringify(afterPuzzle.save.living)));
  assert.equal(reloadedLiving?.grammar?.conjugation?.formCleanPasses, 2, 'Particle quiz & Sandbox puzzle must NEVER wipe conjugation clean passes');
  assert.deepEqual(reloadedLiving?.grammar?.conjugation?.sentenceSolvedIds, ['sf_01'], 'sentenceSolvedIds must survive Particle/Sandbox writes & reload');
  assert.deepEqual(reloadedLiving?.grammar?.conjugation?.surgerySolvedIds, ['surg_01'], 'surgerySolvedIds must survive Particle/Sandbox writes & reload');
  assert.ok(Boolean(reloadedLiving?.grammar?.quizzes?.['pl:は']), 'Particle quiz must persist');
  assert.ok(Boolean(reloadedLiving?.grammar?.puzzles?.['sb_1']), 'Sandbox puzzle must persist');

  // Wrong -> recovered / assisted Particle attempts must NOT be classified as clean mastery!
  const missedQuiz = recordGrammarPractice(afterPuzzle.save, {
    kind: 'quiz',
    id: 'pl:に vs で',
    trapTag: 'ni_vs_de',
    correct: false,
    wrongAttempts: 2,
    attemptId: 'att_pa_miss',
    now: t0 + 20_000,
  });
  assert.equal(missedQuiz.canonicalOutcome, 'failed');
  assert.equal(missedQuiz.save.living?.grammar?.quizzes?.['pl:に vs で'], undefined, 'Failed quiz must not mark clean completion');
  assert.ok((missedQuiz.save.living?.grammarWeaknesses?.ni_vs_de?.misses ?? 0) >= 1, 'Failed particle trap must register weakness');

  const recoveredQuiz = recordGrammarPractice(missedQuiz.save, {
    kind: 'quiz',
    id: 'pl:に vs で',
    trapTag: 'ni_vs_de',
    correct: true,
    wrongAttempts: 1,
    assisted: false,
    attemptId: 'att_pa_rec',
    now: t0 + 25_000,
  });
  assert.equal(recoveredQuiz.canonicalOutcome, 'recovered');
  assert.equal(recoveredQuiz.xpAwarded, 0);

  // Canonical repeat classifiers match reducer (immediate repeat => practice_repeat, zero clean inflation)
  assert.equal(
    classifyConjugationForgeAttempt(afterPuzzle.save, {
      kind: 'sentence',
      itemId: 'sf_01',
      correct: true,
      assisted: false,
      now: t0 + 30_000,
    }).kind,
    'practice_repeat'
  );
  assert.equal(
    classifyGrammarPracticeAttempt(afterPuzzle.save, {
      kind: 'quiz',
      id: 'pl:は',
      correct: true,
      now: t0 + 30_000,
    }).kind,
    'practice_repeat'
  );

  let senseSave = recordSenseCheck(createEmptySaveData(), {
    senseId: LIVING_SENSE_LEXICON[0].senseId,
    now: t0,
    correct: true,
    assisted: false,
    elapsedMs: 3000,
    mode: 'context_register',
    attemptId: 'sn_att_1',
  });
  assert.equal(
    classifySenseCheckAttempt(senseSave, {
      senseId: LIVING_SENSE_LEXICON[0].senseId,
      now: t0 + 10_000,
      correct: true,
      assisted: false,
    }).kind,
    'practice_repeat',
    'Immediate repeat in Sense Nuance must classify as practice_repeat'
  );
  senseSave = recordSenseCheck(senseSave, {
    senseId: LIVING_SENSE_LEXICON[0].senseId,
    now: t0 + 10_000,
    correct: true,
    assisted: false,
    elapsedMs: 3000,
    mode: 'context_register',
    attemptId: 'sn_att_2',
  });
  assert.equal(
    senseSave.living?.learnedSenses?.[LIVING_SENSE_LEXICON[0].senseId]?.cleanPasses,
    1,
    'Immediate Sense repeat must not inflate cleanPasses'
  );

  // Existing curriculum & graders reused cleanly by extracted arenas
  assert.ok(SENTENCE_FORGE_CHALLENGES.length >= 24);
  assert.ok(SENTENCE_SURGERY_DRILLS.length >= 30);
  assert.ok(PARTICLE_LESSONS.length >= 15);
  const contrastPairsCount = PARTICLE_VERB_CONTRASTS.reduce((sum, g) => sum + g.pairs.length, 0);
  assert.ok(PARTICLE_VERB_CONTRASTS.length >= 4 && contrastPairsCount >= 10);
  assert.ok(LIVING_SENSE_LEXICON.length >= 20);

  // Section G English fidelity: ALL 18 Particle lessons carry natural sentence translations distinct from instructional prompts
  for (const lesson of PARTICLE_LESSONS) {
    assert.ok(
      lesson.quiz.translationEn && lesson.quiz.translationEn.length > 4,
      `Particle lesson ${lesson.particle} must define natural English translationEn`
    );
  }
  const senseQ = buildSenseCheckQuestion(LIVING_SENSE_LEXICON[0], 'context_register', 1);
  assert.ok(
    /[\u3040-\u30ff\u4e00-\u9faf]/.test(senseQ.promptJp) && !/[a-zA-Z]{4,}/.test(senseQ.promptJp),
    'Sense Nuance JP-only promptJp must be genuine Japanese without English leak'
  );

  // Section G Mode 1 Word Link for 直 (`なおす`) must NOT misattribute 素直 (すなお) or claim 素 is the featured kanji!
  const naoKanji = KANJI_BY_CHAR['直'];
  assert.ok(naoKanji, 'Catalog must contain 直');
  const naoStory = buildPersonalizedWordStory({
    kanji: naoKanji,
    seed: 1,
    hasLeak: (t) => /fix|straight|honest|mend|direct|cure|repair|obedient|immediately/i.test(t),
    spokenKana: 'なおす',
    spokenRomaji: 'naosu',
    targetMeaning: 'fix / repair',
  });
  assert.ok(
    !naoStory.text.includes('Read aloud as なおす, it appears in 素直'),
    `Word Link for 直 (なおす) must NEVER claim なおす appears in 素直 (すなお); got: ${naoStory.text}`
  );
  assert.ok(
    !naoStory.text.includes('Here, 素 is featured'),
    `Word Link for 直 must NEVER describe partner kanji 素 as the featured kanji; got: ${naoStory.text}`
  );

  const sfItem = SENTENCE_FORGE_CHALLENGES[0];
  const sfRes = gradeSentenceForgeAttempt(sfItem, sfItem.sampleJp);
  assert.equal(sfRes.correct, true, 'Reused Sentence Forge grader accepts sample model sentence');

  const sgItem = SENTENCE_SURGERY_DRILLS[0];
  const sgRes = gradeSentenceSurgeryAttempt(sgItem, sgItem.targetJp);
  assert.equal(sgRes.correct, true, 'Reused Sentence Surgery grader accepts target transformation');

  const vocabIndex = buildConjugationVocabularyIndex();
  const taberu = vocabIndex.find((v) => v.surface === '食べる')!;
  assert.ok(taberu, 'Conjugation vocabulary index must include 食べる');
  const cfRes = gradeFormForgeAttempt(taberu, 'polite_nonpast', '食べます');
  assert.equal(cfRes.correct, true, 'Reused Conjugation Forge grader accepts accurate polite form');

  // Regression guards on JP-only and Grammar Lab compartmentalization
  const senseArenaSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/SenseNuanceArena.tsx'), 'utf8');
  assert.ok(
    senseArenaSrc.includes('resolved && showEnglish && opt.sublabel') &&
      senseArenaSrc.includes('showEnglish ? current.question.prompt : current.question.promptJp'),
    'SenseNuanceArena must gate sublabels behind resolved and honor JP-only promptJp'
  );
  const sfArenaSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/SentenceForgeArena.tsx'), 'utf8');
  assert.ok(
    sfArenaSrc.includes('sf-sandbox-prompt') && sfArenaSrc.includes('日本語のみチャレンジ'),
    'SentenceForgeArena sandbox must hide English puzzle.en when JP-only is selected'
  );
  const paArenaSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ParticleGrammarArena.tsx'), 'utf8');
  assert.ok(
    paArenaSrc.includes('Translation: “{currentItem.translationEn}”'),
    'ParticleGrammarArena must display actual translationEn instead of labeling instructional promptEn as English'
  );
  const livingSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/LivingJapanese.tsx'), 'utf8');
  assert.ok(!livingSrc.includes('hidden xl:flex'), 'Extracted arena links in LivingJapanese must remain accessible below xl');
  const gramStudioSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/LivingGrammarStudio.tsx'), 'utf8');
  assert.ok(gramStudioSrc.includes('grammar-extracted-arenas-bar'), 'LivingGrammarStudio must route practice into extracted standalone arenas');

  // Full 3-device 6-permutation commutative merge including grammar.conjugation + quizzes + puzzles + kanaProgress + airiConversations (and ZERO resurrected lumenWallet!)
  const base = createEmptySaveData();
  const makeArch = async (save: PlayerSaveData) => {
    const v = new LifelongVault({
      useBrowserIdb: false,
      sharedMemory: createBackingMemoryState(),
    });
    const stamped: PlayerSaveData = {
      ...save,
      profileMeta: {
        schema: 1,
        profileId: 'prof-jan1-merge',
        createdAt: 1000,
        saveRevision: 2,
        lastHlc: '000000000000000:00000:init',
        syncVector: {},
        rolloverHour: 4,
      },
    };
    return buildFullProfileArchive({ vault: v, save: stamped });
  };

  const sA: PlayerSaveData = recordMode1KanaAttempt(afterPuzzle.save, {
    script: 'hiragana',
    symbol: 'ぬ',
    correct: true,
    clean: true,
    wasTyped: true,
    attemptId: 'm_hira_1',
    nowMs: 5000,
  });
  const sB: PlayerSaveData = recordMode1KanaAttempt(senseSave, {
    script: 'katakana',
    symbol: 'ツ',
    correct: true,
    clean: true,
    wasTyped: false,
    attemptId: 'm_kata_1',
    nowMs: 6000,
  });
  const sC: PlayerSaveData = saveAiriConversationReport(base, {
    id: 'chat_merge_1',
    createdAt: 7000,
    mode: 'free',
    level: 'beginner',
    goalStatus: 'not_applicable',
    analysisStatus: 'completed',
    validJapaneseTurnCount: 1,
    userTurnCount: 1,
    totalTurnCount: 2,
    provider: 'gemini',
    turnAssessments: [
      {
        turnId: 't2',
        quotedUserText: 'こんにちは',
        category: 'meaningful_independent',
        meaningful: true,
        contextuallyAppropriate: true,
        assisted: false,
        demonstratesTransfer: false,
        reasonEn: 'Friendly Japanese greeting.',
      },
    ],
    overallSummaryEn: 'Short check.',
    airiClosingJp: 'また話そうね。',
    airiClosingEn: 'Let us chat again.',
    quotedStrengths: [{ quotedUserText: 'こんにちは', kind: 'strength', explanationEn: 'Friendly greeting.' }],
    corrections: [],
    naturalAlternatives: [],
    vocabularyObserved: ['こんにちは'],
    nextFocusEn: 'Add a follow-up question.',
    transcript: [
      { id: 't1', role: 'airi', textJp: 'こんにちは', textEn: 'Hello', ts: 6800 },
      { id: 't2', role: 'user', textJp: 'こんにちは', ts: 6900 },
    ],
  });

  const [archA, archB, archC] = await Promise.all([makeArch(sA), makeArch(sB), makeArch(sC)]);
  const perms = [
    [archA, archB, archC],
    [archA, archC, archB],
    [archB, archA, archC],
    [archB, archC, archA],
    [archC, archA, archB],
    [archC, archB, archA],
  ];
  const mergedResults = perms.map(
    ([x, y, z]) => mergeProfileArchives(mergeProfileArchives(x, y).mergedArchive, z).mergedArchive.playerSave
  );
  const first = mergedResults[0];
  assert.equal(first.lumenWallet, undefined, 'Profile merge must never resurrect a persistent global lumenWallet');
  assert.equal(first.living?.grammar?.conjugation?.formCleanPasses, 2, 'Merged save must retain exact conjugation progress');
  assert.ok(Boolean(first.living?.grammar?.quizzes?.['pl:は']), 'Merged save must retain Particle quiz progress');
  assert.ok(Boolean(first.living?.grammar?.puzzles?.['sb_1']), 'Merged save must retain Sandbox puzzle progress');
  assert.equal(first.living?.learnedSenses?.[LIVING_SENSE_LEXICON[0].senseId]?.cleanPasses, 1, 'Merged save must retain learnedSenses');
  assert.equal(first.kanaProgress?.hiragana['ぬ']?.typedCleanCount, 1);
  assert.equal(first.kanaProgress?.katakana['ツ']?.cleanCount, 1);
  assert.equal(first.airiConversations?.length, 1);
  for (let i = 1; i < mergedResults.length; i++) {
    assert.deepEqual(mergedResults[i].living?.grammar, first.living?.grammar, `living.grammar permutation ${i} must match`);
    assert.deepEqual(mergedResults[i].living?.learnedSenses, first.living?.learnedSenses, `learnedSenses permutation ${i} must match`);
    assert.deepEqual(mergedResults[i].kanaProgress, first.kanaProgress, `kanaProgress permutation ${i} must match`);
    assert.deepEqual(mergedResults[i].airiConversations, first.airiConversations, `airiConversations permutation ${i} must match`);
  }
});

// =============================================================================
// POINT 09 & MAIN SCREEN REFINEMENT: 12 EQUAL BOXES, ZERO COLOR LINES, ZERO GLOBAL LUMEN
// =============================================================================
test('Point 09 & Main Hub Refinement: 12 equal mode boxes (Kanji Forge, Hiragana, Katakana, etc.), zero color lines, zero global Lumen wallet', () => {
  const hubSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/skins/OgProfile2Hub.tsx'), 'utf8');
  const hubModelSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/engine/hubArenaIntelligence.ts'), 'utf8');
  const mode1Src = fs.readFileSync(path.resolve(process.cwd(), 'src/components/Mode1Arena.tsx'), 'utf8');
  const combinedHubSrc = `${hubSrc}\n${hubModelSrc}`;
  for (const marker of [
    'hub-interactive-modes-grid',
    'hub-open-kanji-forge',
    'Kanji Forge',
    'hub-launch-hiragana',
    'hub-launch-katakana',
    'hub-open-conjugation-arena',
    'hub-open-sentence-forge',
    'hub-open-particle-arena',
    'hub-open-sense-arena',
    'hub-open-talking-airi',
    'living-open',
    'enter-fude-dojo-btn',
    'start-specialized-btn',
    'field-archive-open',
  ]) {
    assert.ok(combinedHubSrc.includes(marker), `Main Hub must expose discoverable testid/marker "${marker}"`);
  }
  assert.ok(
    mode1Src.includes('mode1-preset-discovery') && mode1Src.includes('mode1-setup-stage-'),
    'Kanji Forge configuration flow must preserve Stage selection and Discovery access'
  );
  assert.ok(!hubSrc.includes('hub-universal-lumen-wallet'), 'Section A: OgProfile2Hub must NOT display a persistent global Lumen wallet');
  assert.ok(!hubSrc.includes('h-[1.5px]'), 'Owner refinement: OgProfile2Hub must remove all top colored laser lines from mode boxes');
  assert.ok(!hubSrc.includes('Mode 1 · Script & Kanji Forge'), 'Owner refinement: Mode 1 must be renamed to Kanji Forge as an equal box');
  assert.ok(!hubSrc.includes('<Profile2TelemetryStrip'), 'OgProfile2Hub must omit removed Mastery Portfolio / Kanji Atlas / Lexicon & Auras / Kiwami strip');
  assert.ok(!hubSrc.includes('Mode 3 · Kiwami'), 'OgProfile2Hub must omit removed Kiwami card');
  const feedSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/observatory/ObservatoryLaunchCard.tsx'), 'utf8');
  assert.ok(!feedSrc.includes('hub-activity-options-grid'), 'ObservatoryLaunchCard must omit redundant 5-button launcher row');

  // Zero em-dashes in pure TS engine modules
  for (const rel of [
    'src/engine/universalLumenEngine.ts',
    'src/engine/fudeSavedHints.ts',
    'src/engine/mode1KanaEngine.ts',
    'src/engine/practiceQueueAdaptive.ts',
    'src/engine/airiChatEngine.ts',
    'src/data/kanaCurriculum.ts',
    'src/engine/hourlyHeatmapEngine.ts',
    'src/engine/hubArenaIntelligence.ts',
  ]) {
    const text = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
    assert.ok(!/[—–]/.test(text), `${rel} must contain zero em-dashes or en-dashes`);
  }
});

// =============================================================================
// REMAINING VERIFIED QA DEFECTS 1-6: EXECUTABLE REPRODUCTION & REGRESSION SUITE
// =============================================================================

test('QA Defect 1 (Kana): target-script prerequisite derivation across all 24 sentences, strict wrong-script rejection, and repeat-sentence reward guard', () => {
  // 1A. Every single one of the 24 sentences must have complete derived target-script prerequisites
  assert.equal(KANA_SENTENCE_CHALLENGES.length, 24);
  for (const sent of KANA_SENTENCE_CHALLENGES) {
    const derived = extractRequiredKanaFromSentence(sent.script, sent.targetJp);
    assert.ok(derived.length > 0, `${sent.id} must derive at least one target-script kana`);
    assert.deepEqual(
      sent.requiredKana,
      derived,
      `${sent.id} authored requiredKana must exactly match derived target-script chars (${derived.join(',')})`
    );
  }

  // Removing even ONE required character (e.g. ま on ks_hira_01, ニュ on ks_kata_09, シャ on ks_kata_08) must block eligibility
  const hira01 = KANA_SENTENCE_CHALLENGES.find((s) => s.id === 'ks_hira_01')!;
  let partialSave = createEmptySaveData();
  const t0 = Date.UTC(2027, 0, 2, 10, 0, 0);
  for (const sym of hira01.requiredKana.filter((k) => k !== 'ま')) {
    partialSave = recordMode1KanaAttempt(partialSave, {
      script: 'hiragana',
      symbol: sym,
      correct: true,
      clean: true,
      nowMs: t0,
      attemptId: `p_h1_${sym}`,
    });
  }
  assert.equal(
    getEligibleKanaSentences('hiragana', partialSave.kanaProgress, 'all').some((s) => s.id === 'ks_hira_01'),
    false,
    'ks_hira_01 must remain locked while ま from のみます is unlearned'
  );
  partialSave = recordMode1KanaAttempt(partialSave, {
    script: 'hiragana',
    symbol: 'ま',
    correct: true,
    clean: true,
    nowMs: t0 + 1000,
    attemptId: 'p_h1_ma',
  });
  assert.equal(
    getEligibleKanaSentences('hiragana', partialSave.kanaProgress, 'all').some((s) => s.id === 'ks_hira_01'),
    true,
    'ks_hira_01 must unlock once ALL target-script characters (including ま and す) are learned'
  );

  // Check Katakana developing sentence ks_kata_08 (シャツ -> シャ, ツ) and ks_kata_09 (ー, ニュ)
  const kata08 = KANA_SENTENCE_CHALLENGES.find((s) => s.id === 'ks_kata_08')!;
  assert.deepEqual(kata08.requiredKana, ['シャ', 'ツ']);
  const kata09 = KANA_SENTENCE_CHALLENGES.find((s) => s.id === 'ks_kata_09')!;
  assert.ok(kata09.requiredKana.includes('ー') && kata09.requiredKana.includes('ニュ') && kata09.requiredKana.includes('ツ'));

  // 1B. Reject wrong-script output in explicitly script-specific sentence rounds
  const kata01 = KANA_SENTENCE_CHALLENGES.find((s) => s.id === 'ks_kata_01')!;
  const hiraSentenceQ = {
    id: 'q_hira_01',
    script: 'hiragana' as const,
    kind: 'sentence_make' as const,
    sentence: hira01,
    promptPrimary: hira01.promptEn,
    promptSub: hira01.contextEn,
    choices: hira01.tiles,
    correctAnswer: hira01.targetJp,
    acceptedAnswers: hira01.acceptedAnswers,
    audioText: hira01.targetJp,
    isVisualTwinBoard: false,
  };
  const kataSentenceQ = {
    id: 'q_kata_01',
    script: 'katakana' as const,
    kind: 'sentence_make' as const,
    sentence: kata01,
    promptPrimary: kata01.promptEn,
    promptSub: kata01.contextEn,
    choices: kata01.tiles,
    correctAnswer: kata01.targetJp,
    acceptedAnswers: kata01.acceptedAnswers,
    audioText: kata01.targetJp,
    isVisualTwinBoard: false,
  };

  assert.equal(gradeMode1KanaTypedInput(hiraSentenceQ, 'わたしはみずをのみます').correct, true);
  assert.equal(gradeMode1KanaTypedInput(hiraSentenceQ, 'ワタシハミズヲノミマス').correct, false, 'Katakana must be rejected on Pure Hiragana sentence');
  assert.equal(gradeMode1KanaTypedInput(hiraSentenceQ, 'わたしはミズをのみます').correct, false, 'Mixed Katakana must be rejected on Pure Hiragana sentence');
  assert.equal(gradeMode1KanaTypedInput(hiraSentenceQ, 'watashi ha mizu wo nomimasu').correct, false, 'Raw romaji must be rejected on script-specific Hiragana sentence');

  assert.equal(gradeMode1KanaTypedInput(kataSentenceQ, 'コーヒーをください').correct, true);
  assert.equal(gradeMode1KanaTypedInput(kataSentenceQ, 'こーひーをください').correct, false, 'Hiragana loanword must be rejected on Katakana sentence');
  assert.equal(gradeMode1KanaTypedInput(kataSentenceQ, 'コーヒーヲクダサイ').correct, false, 'All-Katakana particles/verbs must be rejected on Katakana+Hiragana sentence');
  assert.equal(gradeMode1KanaTypedInput(kataSentenceQ, 'ko-hi- wo kudasai').correct, false, 'Raw romaji must be rejected on Katakana sentence');

  // 1C. Repeated completed sentences NEVER earn fresh clean recall rewards, Lumen, or clean report badges
  const freshReward = classifyKanaRoundReward({
    question: hiraSentenceQ,
    kanaProgress: partialSave.kanaProgress,
    correct: true,
    wrongPickCount: 0,
    usedHintCount: 0,
    nowMs: t0 + 5000,
  });
  assert.equal(freshReward.isClean, true);
  assert.equal(freshReward.points, 120);
  assert.equal(freshReward.reportOutcome, 'clean');

  const afterFirstSolve = recordMode1KanaAttempt(partialSave, {
    script: 'hiragana',
    isSentence: true,
    sentenceId: 'ks_hira_01',
    correct: true,
    clean: true,
    nowMs: t0 + 5000,
    attemptId: 'sent_first_1',
  });
  const xpAfterFirstSent = afterFirstSolve.totalXp;
  assert.equal(afterFirstSolve.kanaProgress?.sentencesCompleted, 1);

  const repeatReward = classifyKanaRoundReward({
    question: hiraSentenceQ,
    kanaProgress: afterFirstSolve.kanaProgress,
    correct: true,
    wrongPickCount: 0,
    usedHintCount: 0,
    nowMs: t0 + 999_999,
  });
  assert.equal(repeatReward.isClean, false, 'Repeated completed sentence must NOT award clean status');
  assert.equal(repeatReward.isRepeatedSentence, true);
  assert.equal(repeatReward.isPracticeRepeat, true);
  assert.equal(repeatReward.points, 35, 'Repeated completed sentence must earn practice points only (not 120)');
  assert.equal(repeatReward.reportOutcome, 'practice', 'Repeated completed sentence must report outcome "practice", not "clean" or "recovered"');

  const afterRepeatSolve = recordMode1KanaAttempt(afterFirstSolve, {
    script: 'hiragana',
    isSentence: true,
    sentenceId: 'ks_hira_01',
    correct: true,
    clean: false,
    nowMs: t0 + 999_999,
    attemptId: 'sent_repeat_2',
  });
  assert.equal(afterRepeatSolve.totalXp, xpAfterFirstSent, 'Repeated completed sentence must earn 0 extra XP');
  assert.equal(afterRepeatSolve.kanaProgress?.sentencesCompleted, 1, 'Repeated completed sentence must not increment sentencesCompleted');
});

test('QA Defect 2 (Practice Arenas): adaptive queue replacements never duplicate queued questions and reports separate practice repeats from recovered recall', () => {
  interface MockItem {
    id: string;
    tag: string;
  }
  const pool: MockItem[] = [
    { id: 'q1', tag: 'wa_ga' },
    { id: 'q2', tag: 'ni_de' },
    { id: 'q3', tag: 'wo' },
    { id: 'q4', tag: 'wa_ga' }, // Already in initial queue at index 3!
    { id: 'q5', tag: 'ni_de' },
    { id: 'q6', tag: 'wa_ga' }, // Unqueued candidate
    { id: 'q7', tag: 'wa_ga' }, // Unqueued candidate
  ];

  // Branch A: matching item q4 is already later in queue -> MUST swap q4 forward, ZERO duplicates!
  const initialQ = pool.slice(0, 5); // q1, q2, q3, q4, q5
  const swapRes = adaptPracticeQueue({
    queue: initialQ,
    currentIndex: 0, // missed q1 (wa_ga)
    candidatePool: pool,
    getKey: (x) => x.id,
    matchesFocus: (x) => x.tag === 'wa_ga',
  });
  assert.equal(swapRes.replaced, true);
  assert.equal(swapRes.queue[1].id, 'q4', 'Should promote already-queued matching q4 into nextSlot via swap');
  assert.equal(swapRes.queue[3].id, 'q2', 'Displaced item q2 should move to q4 old slot');
  assert.equal(new Set(swapRes.queue.map((x) => x.id)).size, swapRes.queue.length, 'Swap adaptation must have ZERO duplicate queued items');

  // Branch B: candidatePool puts already-queued q4 BEFORE unqueued q6 -> MUST skip q4 and pull unqueued q6!
  const qWithoutLaterMatch: MockItem[] = [
    { id: 'q1', tag: 'wa_ga' },
    { id: 'q2', tag: 'ni_de' },
    { id: 'q3', tag: 'wo' },
    { id: 'q5', tag: 'ni_de' },
  ];
  const poolWithAlreadyQueuedFirst: MockItem[] = [
    { id: 'q5', tag: 'ni_de' }, // already at index 3!
    { id: 'q6', tag: 'wa_ga' },
    { id: 'q7', tag: 'ni_de' },
  ];
  const pullRes = adaptPracticeQueue({
    queue: qWithoutLaterMatch,
    currentIndex: 0, // miss q1, look for ni_de (suppose current is q1 and we search ni_de where q2 already matches -> test index 1 missing wo where pool has already-queued q3 first!)
    candidatePool: [
      { id: 'q3', tag: 'wo' }, // already at index 2
      { id: 'q8', tag: 'wo' }, // genuinely unqueued
    ],
    getKey: (x) => x.id,
    matchesFocus: (x) => x.tag === 'wo',
  });
  // q3 is already in queue[2], so it swaps q3 into index 1 (no duplicate!)
  assert.equal(new Set(pullRes.queue.map((x) => x.id)).size, pullRes.queue.length);
  // Now test true unqueued pull when no later slot matches:
  const pullUnqueued = adaptPracticeQueue({
    queue: [
      { id: 'a1', tag: 'x' },
      { id: 'a2', tag: 'y' },
      { id: 'a3', tag: 'z' },
    ],
    currentIndex: 0,
    candidatePool: [
      { id: 'a1', tag: 'x' }, // already played
      { id: 'a3', tag: 'x' }, // key collision with later slot!
      { id: 'a4', tag: 'x' }, // genuinely unqueued
    ],
    getKey: (x) => x.id,
    matchesFocus: (x) => x.tag === 'x',
  });
  assert.equal(pullUnqueued.replaced, true);
  assert.equal(pullUnqueued.queue[1].id, 'a4', 'Must skip already-queued keys and pick genuinely unqueued a4');
  assert.equal(new Set(pullUnqueued.queue.map((x) => x.id)).size, pullUnqueued.queue.length);

  // Dedupe helper removes duplicate initial entries cleanly
  assert.deepEqual(
    dedupePracticeQueue([{ id: '1' }, { id: '2' }, { id: '1' }, { id: '3' }], (x) => x.id).map((x) => x.id),
    ['1', '2', '3']
  );

  // Verify all 4 extracted arenas + PracticeSessionShell wire adaptPracticeQueue & distinct 'practice' outcome
  const shellSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ui/PracticeSessionShell.tsx'), 'utf8');
  assert.ok(shellSrc.includes("'practice'"), 'PracticeSessionShell must support distinct practice outcome');
  assert.ok(shellSrc.includes('practice-report-practice-count'), 'PracticeSessionShell must display practice repeat count distinct from recovered count');

  for (const arenaFile of [
    'src/components/ConjugationArena.tsx',
    'src/components/SentenceForgeArena.tsx',
    'src/components/ParticleGrammarArena.tsx',
    'src/components/SenseNuanceArena.tsx',
  ]) {
    const src = fs.readFileSync(path.resolve(process.cwd(), arenaFile), 'utf8');
    assert.ok(src.includes('adaptPracticeQueue('), `${arenaFile} must use adaptPracticeQueue to prevent duplicate queued questions`);
    assert.ok(src.includes("'practice'"), `${arenaFile} must classify practice repeats as outcome "practice", distinct from "recovered"`);
    assert.ok(src.includes('practiceCount='), `${arenaFile} must pass separate practiceCount to PracticeEndReport`);
  }
});

test('QA Defect 3 (Sense Drill JP-Only): zero inline English parentheticals across all 381 Sense Drill options while preserving normal EN support and real loanwords', () => {
  const modes = ['context_register', 'collocation_particle', 'contrast_trap'] as const;
  const englishParenRe = /[(\（][^)\）]*[A-Za-z]{2,}[^)\）]*[)\）]/;
  let totalChecked = 0;
  let strippedCount = 0;
  let preservedWifiCount = 0;

  for (const sense of LIVING_SENSE_LEXICON) {
    for (const mode of modes) {
      const q = buildSenseCheckQuestion(sense, mode, 1);
      for (const opt of q.options) {
        totalChecked += 1;
        assert.equal(
          englishParenRe.test(opt.jpOnly),
          false,
          `Sense ${sense.senseId} (${mode}) opt ${opt.id} jpOnly leaked English parenthetical: "${opt.jpOnly}"`
        );
        assert.ok(opt.jpOnly.length > 0, `Sense ${sense.senseId} opt ${opt.id} jpOnly must remain non-empty`);
        if (englishParenRe.test(opt.jp)) {
          strippedCount += 1;
          assert.notEqual(opt.jpOnly, opt.jp, 'Normal EN mode retains opt.jp gloss while JP-Only strips it');
        }
        if (opt.jp.includes('Wi-Fi')) {
          assert.ok(opt.jpOnly.includes('Wi-Fi'), 'Real Japanese loanword Wi-Fi outside English gloss parens must be preserved');
          preservedWifiCount += 1;
        }
      }
    }
  }
  assert.equal(totalChecked, LIVING_SENSE_LEXICON.length * 3 * 3);
  assert.ok(strippedCount >= 30, `Expected >= 30 stripped anti-example English parentheticals across modes; got ${strippedCount}`);
  assert.ok(preservedWifiCount >= 3, 'Authentic Wi-Fi loanword options must remain intact');

  const senseSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/SenseNuanceArena.tsx'), 'utf8');
  assert.ok(senseSrc.includes('showEnglish ? opt.jp : opt.jpOnly'), 'SenseNuanceArena must render opt.jpOnly when JP-Only is enabled');
});

test('QA Defect 4 (Session Lumen): Mode 1 honors calculated caps below 40 and standalone arenas include learner familiarity & selected difficulty', () => {
  // 4A. Mode1Arena must NOT clamp calculated maxBankCap up to 40
  const mode1Src = fs.readFileSync(path.resolve(process.cwd(), 'src/components/Mode1Arena.tsx'), 'utf8');
  assert.ok(
    !mode1Src.includes('Math.max(40, sessionBudget.maxBankCap)'),
    'Mode1Arena must honor calculated sessionBudget.maxBankCap instead of overriding it to 40'
  );

  // Verify Mode 1 budget calculator can indeed return caps < 40 (e.g. mastered queue or short session)
  const sampleQueue = ALL_KANJI.slice(0, 6);
  const masteredProgress: Record<string, KanjiProgress> = {};
  for (const k of sampleQueue) {
    masteredProgress[k.char] = {
      ...normalizeKanjiProgress(k.char),
      seenCount: 18,
      correctCount: 18,
      mastered: true,
      mode1FsrsStabilityDays: 60,
    };
  }
  const familiarBudget = computeCalibratedLumenBudget(sampleQueue, masteredProgress, false, {
    difficulty: 'adaptive',
    choiceCount: 6,
    stage: 1,
  });
  assert.ok(
    familiarBudget.maxBankCap < 40,
    `Expected familiar 6-card Mode 1 maxBankCap < 40 to verify cap honoring; got ${familiarBudget.maxBankCap}`
  );

  // 4B. Standalone session budgets scale cleanly with BOTH learner familiarity AND selected difficulty
  for (const modeId of [
    'mode1_kana',
    'conjugation_forge',
    'sentence_forge',
    'particle_arena',
    'sense_arena',
    'talking_airi',
  ] as const) {
    const freshBeginner = createSessionLumenBank({
      modeId,
      roundCount: 8,
      difficulty: 'beginner',
      unfamiliarRatio: 1.0,
    });
    const familiarBeginner = createSessionLumenBank({
      modeId,
      roundCount: 8,
      difficulty: 'beginner',
      unfamiliarRatio: 0.0,
    });
    const familiarAdvanced = createSessionLumenBank({
      modeId,
      roundCount: 8,
      difficulty: 'advanced',
      unfamiliarRatio: 0.0,
    });
    assert.ok(
      freshBeginner.startingBalance > familiarBeginner.startingBalance,
      `${modeId}: unfamiliar learner (${freshBeginner.startingBalance}) must start with more Session Lumen than fully familiar learner (${familiarBeginner.startingBalance})`
    );
    assert.ok(
      familiarBeginner.startingBalance > familiarAdvanced.startingBalance,
      `${modeId}: beginner difficulty (${familiarBeginner.startingBalance}) must start with more Session Lumen than advanced difficulty (${familiarAdvanced.startingBalance})`
    );
  }

  // Verify all 6 standalone arenas pass difficulty + unfamiliarRatio into createSessionLumenBank
  for (const rel of [
    'src/components/Mode1KanaPanel.tsx',
    'src/components/ConjugationArena.tsx',
    'src/components/SentenceForgeArena.tsx',
    'src/components/ParticleGrammarArena.tsx',
    'src/components/SenseNuanceArena.tsx',
    'src/components/TalkingWithAiriArena.tsx',
  ]) {
    const src = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
    assert.ok(src.includes('unfamiliarRatio'), `${rel} must pass learner unfamiliarRatio into createSessionLumenBank`);
    assert.ok(src.includes('difficulty:'), `${rel} must pass selected difficulty into createSessionLumenBank`);
  }
});

test('QA Defect 5 (Discovery): supported re-queued Learn First answers emit accurate study feedback instead of Lightning Recall or First-time Kanji mastery', () => {
  // Fast 1st-try hit on a card that was studied & re-queued via Learn First
  const studiedEval = evaluateMode1PsychometricRound({
    wrongAttempts: 0,
    hintsUsed: 0,
    lost: false,
    gaveUp: false,
    elapsedMs: 900, // fast enough to normally trigger Lightning Recall!
    choiceCount: 6,
    baselineChoiceCount: 6,
    difficulty: 'discovery',
    studied: true,
  });
  assert.equal(studiedEval.speedBonus, 0, 'Studied re-queued card must earn 0 speed bonus');
  assert.equal(studiedEval.label, 'Study Recall Confirmed');
  assert.notEqual(studiedEval.label, 'Lightning Recall');
  assert.notEqual(studiedEval.tier, 'perfect');

  const studiedXp = computeMode1MasteryXp({
    score: studiedEval.baseScore,
    wrongAttempts: 0,
    hintsUsed: 0,
    skipped: false,
    variant: 'single',
    promptType: 'english',
    kanjiChar: '日',
    testedMeanings: ['day'],
    prevProgress: undefined,
    dailyStreak: 1,
    studied: true,
    difficulty: 'discovery',
  });
  assert.equal(studiedXp.noveltyXp, 0, 'Studied re-queued card must award 0 novelty mastery XP');
  assert.ok(
    studiedXp.notes.every((n) => !/First-time Kanji mastery/i.test(n)),
    `Studied re-queued notes must NEVER say "First-time Kanji mastery"; got: ${studiedXp.notes.join(' | ')}`
  );
  assert.ok(
    studiedXp.notes.some((n) => /Supported study recall/i.test(n)),
    `Studied re-queued notes must accurately identify supported study recall; got: ${studiedXp.notes.join(' | ')}`
  );

  // Unstudied Discovery recognition also uses accurate Discovery label instead of full mastery
  const unstudiedDiscXp = computeMode1MasteryXp({
    score: 100,
    wrongAttempts: 0,
    hintsUsed: 0,
    skipped: false,
    variant: 'single',
    promptType: 'english',
    kanjiChar: '日',
    testedMeanings: ['day'],
    prevProgress: undefined,
    dailyStreak: 1,
    studied: false,
    difficulty: 'discovery',
  });
  assert.ok(
    unstudiedDiscXp.notes.some((n) => /First Discovery recognition/i.test(n)) &&
      unstudiedDiscXp.notes.every((n) => !/First-time Kanji mastery/i.test(n)),
    'Unstudied Discovery recognition must say First Discovery recognition, not First-time Kanji mastery'
  );

  // Mode1Arena wires studied flag into both evaluation and XP breakdown
  const mode1Src = fs.readFileSync(path.resolve(process.cwd(), 'src/components/Mode1Arena.tsx'), 'utf8');
  assert.ok(
    mode1Src.includes('studied: isStudiedCard,') && mode1Src.includes('difficulty: config.difficulty,'),
    'Mode1Arena must pass studied and difficulty into psychometric evaluation and XP breakdown'
  );
});

test('QA Defect 6 (AI.RI): zero silent transcript truncation in long conversations and zero false speaker attribution across all report prose', () => {
  // 6A. Build a 520-turn transcript (> old 200, 400, and 500 limits) including a 2,100-char turn (> old 1,000/1,200 limits)
  const hugeTranscript: AiriChatTurnRecordV1[] = [];
  const longMessageBody = 'コーヒーを飲みながら日本語の長い文章を練習しています。'.repeat(85); // > 2,200 chars!
  assert.ok(longMessageBody.length > 2000);

  hugeTranscript.push({ id: 't_1', role: 'user', textJp: 'はじめの特別な確認文です', ts: 1000 });
  hugeTranscript.push({ id: 't_2', role: 'airi', textJp: 'かしこまりました。紅茶もありますよ。', textEn: 'Understood. We also have black tea.', ts: 1100 });
  for (let i = 3; i <= 518; i++) {
    hugeTranscript.push({
      id: `t_${i}`,
      role: i % 2 === 1 ? 'user' : 'airi',
      textJp: i === 259 ? longMessageBody : i % 2 === 1 ? `カフェで注文します (${i})` : `はい、どうぞ (${i})`,
      ts: 1000 + i * 100,
    });
  }
  hugeTranscript.push({ id: 't_519', role: 'user', textJp: '最後の特別な結びの文です', ts: 60_000 });
  hugeTranscript.push({ id: 't_520', role: 'airi', textJp: 'また来てくださいね。', textEn: 'Please come again.', ts: 60_100 });
  assert.equal(hugeTranscript.length, 520);

  // Full-coverage chunker must retain EVERY SINGLE TURN from 1..520 AND the full 2,200-char turn!
  const chunks = buildFullCoverageAnalysisChunks(hugeTranscript, 12_000);
  assert.ok(chunks.length >= 2, 'Long 520-turn transcript must split cleanly into multiple full-coverage chunks');
  assert.equal(chunks[0].startTurn, 1);
  assert.equal(chunks[chunks.length - 1].endTurn, 520);
  const allChunkFormatted = chunks.flatMap((c) => c.formattedLines);
  assert.equal(allChunkFormatted.length, 520, 'Zero turns may be silently dropped across chunks');
  assert.ok(allChunkFormatted[0].includes('はじめの特別な確認文です'), 'Turn 1 must be preserved intact');
  assert.ok(allChunkFormatted[258].includes(longMessageBody), '2,200+ char turn must NOT be sliced to 1,200 chars');
  assert.ok(allChunkFormatted[519].includes('また来てくださいね。'), 'Turn 520 must be preserved intact');

  // Chunk merger must preserve early-turn AND late-turn evidence
  const mergedRaw = mergeChunkedChatAnalyses(
    [
      {
        overallSummaryEn: 'Strong start in the early half.',
        goalStatus: 'partial',
        goalSummaryEn: 'Started ordering clearly.',
        demonstratedLevel: 'basic_production',
        turnAssessments: [
          {
            turnId: 't_1',
            quotedUserText: 'はじめの特別な確認文です',
            category: 'meaningful_independent',
            meaningful: true,
            contextuallyAppropriate: true,
            demonstratesTransfer: true,
            reasonEn: 'Clear opener.',
          },
        ],
        quotedStrengths: [{ quotedUserText: 'はじめの特別な確認文です', explanationEn: 'Clear opener.' }],
        corrections: [],
        naturalAlternatives: [],
        vocabularyObserved: ['はじめの特別な確認文です'],
        airiClosingJp: '前半よかったよ。',
        airiClosingEn: 'Good first half.',
        nextFocusEn: 'Keep expanding.',
      },
      {
        overallSummaryEn: 'Great finish in the final half.',
        goalStatus: 'achieved',
        goalSummaryEn: 'Completed the entire cafe goal naturally.',
        demonstratedLevel: 'sustained_transfer',
        turnAssessments: [
          {
            turnId: 't_519',
            quotedUserText: '最後の特別な結びの文です',
            category: 'meaningful_independent',
            meaningful: true,
            contextuallyAppropriate: true,
            demonstratesTransfer: true,
            reasonEn: 'Polite closing.',
          },
        ],
        quotedStrengths: [{ quotedUserText: '最後の特別な結びの文です', explanationEn: 'Polite closing.' }],
        corrections: [],
        naturalAlternatives: [],
        vocabularyObserved: ['最後の特別な結びの文です'],
        airiClosingJp: '最後までよく頑張ったね。',
        airiClosingEn: 'You kept it up all the way to the end.',
        nextFocusEn: 'Try casual speech next time.',
      },
    ],
    { mode: 'goal', hasGoal: true }
  );
  const mergedStrengths = mergedRaw.quotedStrengths as Array<{ quotedUserText: string }>;
  assert.equal(mergedStrengths.length, 2, 'Merged chunk analysis must preserve both Turn 1 and Turn 519 strengths');
  assert.equal(mergedRaw.goalStatus, 'achieved');

  // Live chat-turn formatter must NOT slice to 200 turns or 1,000 chars
  const liveLines = formatChatTurnPromptTranscript(hugeTranscript);
  assert.equal(liveLines.length, 520, 'Live chat-turn prompt formatter must keep all 520 turns within 120k budget');
  assert.ok(liveLines[258].includes(longMessageBody), 'Live chat-turn formatter must keep full 2,200+ char turn');

  // Persistence round-trip via saveAiriConversationReport + encode/decode MUST retain all 520 turns (no .slice(0, 500)!)
  const groundedLong = normalizeAndGroundChatAnalysis({
    raw: mergedRaw,
    mode: 'goal',
    level: 'beginner',
    goal: AIRI_CHAT_GOALS[0],
    transcript: hugeTranscript,
    provider: 'gemini',
  });
  const savedLong = saveAiriConversationReport(createEmptySaveData(), groundedLong);
  const decodedLong = decodeLocalSave(encodeLocalSave(savedLong), true);
  assert.equal(
    decodedLong.airiConversations?.[0]?.transcript.length,
    520,
    'Saved AI.RI conversation must preserve all 520 turns without silent 500-turn truncation'
  );

  // Server source must NOT contain silent transcript slices (.slice(-200), .slice(0, 400), .slice(0, 1000), .slice(0, 1200))
  const serverSrc = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
  assert.ok(!serverSrc.includes('body.transcript\n          .slice(-200)') && !serverSrc.includes('body.transcript.slice(0, 400)'), 'server.ts must not silently slice chat transcripts');
  assert.ok(serverSrc.includes('buildFullCoverageAnalysisChunks') && serverSrc.includes('mergeChunkedChatAnalyses'), 'server.ts must wire full-coverage chunking and merging');

  // 6B. False speaker attribution elimination across ALL prose fields (2-char AI.RI words, long phrases, romaji, fabricated quotes, airiClosingJp/En)
  const attrTranscript: AiriChatTurnRecordV1[] = [
    { id: 'a1', role: 'airi', textJp: 'いらっしゃいませ。紅茶にしますか？かしこまりました。', textEn: 'Welcome. Would you like black tea? Understood.', ts: 1000 },
    { id: 'u1', role: 'user', textJp: 'コーヒーをください', ts: 2000 },
  ];
  const poisonedRaw = {
    overallSummaryEn:
      'You handled the cafe greeting smoothly. You politely said かしこまりました nicely. You also asked about 紅茶. You wrote 「新幹線」 very clearly.',
    goalStatus: 'partial',
    goalSummaryEn:
      'You requested coffee (コーヒーをください) but did not specify iced (つめたい). You said 「いらっしゃいませ」 to the clerk.',
    demonstratedLevel: 'basic_production',
    turnAssessments: [
      {
        turnId: 'u1',
        quotedUserText: 'コーヒーをください',
        category: 'meaningful_independent',
        meaningful: true,
        contextuallyAppropriate: true,
        demonstratesTransfer: false,
        reasonEn: 'Clear polite drink order.',
      },
    ],
    airiClosingJp: '「紅茶」って言ってくれてありがとう。また話そうね。',
    airiClosingEn: 'Great job using "kashikomarimashita" today! Let us chat again soon.',
    quotedStrengths: [
      {
        quotedUserText: 'コーヒーをください',
        explanationEn: 'Clear polite order. You also replied with 紅茶 smoothly.',
      },
    ],
    corrections: [],
    naturalAlternatives: [],
    vocabularyObserved: ['コーヒー', '紅茶', 'かしこまりました', '新幹線'],
    nextFocusEn: 'You used かしこまりました well. Next time, try adding 「アイス」 for iced coffee.',
  };
  const cleanReport = normalizeAndGroundChatAnalysis({
    raw: poisonedRaw,
    mode: 'goal',
    level: 'beginner',
    goal: AIRI_CHAT_GOALS[0],
    transcript: attrTranscript,
    provider: 'gemini',
  });

  const allProse = [
    cleanReport.overallSummaryEn,
    cleanReport.goalSummaryEn ?? '',
    cleanReport.airiClosingJp,
    cleanReport.airiClosingEn,
    cleanReport.nextFocusEn,
    ...cleanReport.quotedStrengths.map((n) => n.explanationEn),
  ].join('\n');

  assert.ok(!allProse.includes('(AI.RI prompt)'), 'Prose sanitizer must drop offending sentences cleanly instead of leaving "(AI.RI prompt)" garbage');
  assert.ok(!allProse.includes('かしこまりました'), 'AI.RI-only phrase かしこまりました must never appear in report prose');
  assert.ok(!allProse.includes('紅茶'), '2-char AI.RI-only word 紅茶 must never appear in report prose or closing');
  assert.ok(!allProse.includes('いらっしゃいませ'), 'AI.RI-only phrase いらっしゃいませ must never appear in goalSummaryEn');
  assert.ok(!/kashikomarimashita/i.test(allProse), 'Romaji of AI.RI-only phrase must never appear in airiClosingEn');
  assert.ok(!allProse.includes('新幹線'), 'Fabricated learner quote 新幹線 must never appear in overallSummaryEn');
  assert.ok(cleanReport.overallSummaryEn.includes('You handled the cafe greeting smoothly.'), 'Legitimate clean summary sentence must be preserved');
  assert.ok(
    (cleanReport.goalSummaryEn ?? '').includes('You requested coffee (コーヒーをください) but did not specify iced (つめたい).'),
    'Legitimate goal evaluation noting a missing requirement must be preserved'
  );
  assert.ok(cleanReport.airiClosingJp.includes('また話そうね。'), 'Clean closing sentence in airiClosingJp must be preserved');
  assert.ok(cleanReport.airiClosingEn.includes('Let us chat again soon.'), 'Clean closing sentence in airiClosingEn must be preserved');
  assert.ok(cleanReport.nextFocusEn.includes('アイス'), 'Legitimate suggestion for next time must be preserved');
  assert.deepEqual(cleanReport.vocabularyObserved, ['コーヒー'], 'Only verbatim learner vocabulary may survive');

  // Direct unit check on sanitizeReportProseSpeakerAttribution fallback when every sentence is poisoned
  const allPoisonedFallback = sanitizeReportProseSpeakerAttribution({
    prose: 'You said 紅茶 nicely. You wrote かしこまりました well.',
    userTexts: ['コーヒーをください'],
    airiTexts: ['紅茶にしますか？かしこまりました。'],
    fallbackText: 'Reviewed strictly from your Japanese messages.',
  });
  assert.equal(allPoisonedFallback, 'Reviewed strictly from your Japanese messages.');
});

// =============================================================================
// TALKING WITH AI.RI: REWARD & MASTERY INTEGRITY (TURN-ID-LINKED ASSESSMENT)
// =============================================================================
test('Talking with AI.RI Reward Integrity: nonsense (あああ x3) earns 0 Lumen, 0 XP, and 0 mastery; valid short beginner replies, assisted, partial, provider failure, and duplicates behave accurately', async () => {
  const goal = AIRI_CHAT_GOALS[0];
  const opening = buildAiriOpeningTurn({ mode: 'goal', level: 'beginner', goal });

  // 1. Deterministic non-communicative guard catches spam while accepting valid short beginner Japanese
  assert.equal(isNonCommunicativeInput('あああ'), true);
  assert.equal(isNonCommunicativeInput('あああああ。'), true);
  assert.equal(isNonCommunicativeInput('んんん'), true);
  assert.equal(isNonCommunicativeInput('あーあーあー'), true);
  assert.equal(isNonCommunicativeInput('あいうえお'), true);
  assert.equal(isNonCommunicativeInput('abc'), true);

  for (const validShort of ['はい', 'いいえ', 'いい', 'ここ', 'ありがとう', 'こんにちは', 'お願いします', 'Mサイズで', 'コーヒーをください', '大丈夫です']) {
    assert.equal(
      isNonCommunicativeInput(validShort),
      false,
      `Genuine short Japanese reply "${validShort}" must NEVER be classified as non-communicative`
    );
  }

  // 2. EXPLOIT REPRODUCTION: Three meaningless あああ messages -> 0 Session Lumen, 0 XP, 0 ledger events (NO E5!)
  const nonsenseTranscript: AiriChatTurnRecordV1[] = [
    opening,
    { id: 'u_ns_1', role: 'user', textJp: 'あああ', ts: 1000 },
    { id: 'a_ns_1', role: 'airi', textJp: 'ん？どうしたの？何か飲みたいものはある？', textEn: 'Hm? What is up?', ts: 1500 },
    { id: 'u_ns_2', role: 'user', textJp: 'あああ', ts: 2000 },
    { id: 'a_ns_2', role: 'airi', textJp: 'よかったら日本語で話してみてね。', textEn: 'Try replying in Japanese.', ts: 2500 },
    { id: 'u_ns_3', role: 'user', textJp: 'あああ', ts: 3000 },
    { id: 'a_ns_3', role: 'airi', textJp: 'いつでもゆっくりで大丈夫だよ。', textEn: 'Take your time.', ts: 3500 },
  ];

  // Even if an upstream model erroneously returned meaningful_independent for あああ, grounding MUST reject it!
  const nsTurnAssessment = groundSingleTurnAssessment({
    rawAssessment: {
      turnId: 'u_ns_1',
      category: 'meaningful_independent',
      meaningful: true,
      contextuallyAppropriate: true,
      demonstratesTransfer: true,
      reasonEn: 'Should be overridden by non-communicative guard.',
    },
    turnId: 'u_ns_1',
    userText: 'あああ',
    assisted: false,
    provider: 'gemini',
  });
  assert.equal(nsTurnAssessment?.category, 'no_demonstrated_skill');
  assert.equal(nsTurnAssessment?.meaningful, false);
  assert.equal(
    computeAiriTurnLumenReward({
      assessment: nsTurnAssessment,
      provider: 'gemini',
      priorRewardedTurns: 0,
      priorIndependentCount: 0,
    }).amount,
    0,
    'Meaningless あああ turn MUST earn 0 Session Lumen'
  );

  const nonsenseReport = normalizeAndGroundChatAnalysis({
    raw: {
      overallSummaryEn: 'No meaningful Japanese communication was produced in this chat.',
      airiClosingJp: '次は短い言葉でもいいから話してみようね。',
      airiClosingEn: 'Try a short real phrase next time.',
      goalStatus: 'in_progress',
      goalSummaryEn: 'You did not order a drink or ask a question yet.',
      demonstratedLevel: 'none',
      turnAssessments: [
        { turnId: 'u_ns_1', quotedUserText: 'あああ', category: 'no_demonstrated_skill', meaningful: false, contextuallyAppropriate: false, demonstratesTransfer: false, reasonEn: 'Meaningless vowel repetition.' },
        { turnId: 'u_ns_2', quotedUserText: 'あああ', category: 'no_demonstrated_skill', meaningful: false, contextuallyAppropriate: false, demonstratesTransfer: false, reasonEn: 'Meaningless vowel repetition.' },
        { turnId: 'u_ns_3', quotedUserText: 'あああ', category: 'no_demonstrated_skill', meaningful: false, contextuallyAppropriate: false, demonstratesTransfer: false, reasonEn: 'Meaningless vowel repetition.' },
      ],
      quotedStrengths: [{ turnId: 'u_ns_1', quotedUserText: 'あああ', explanationEn: 'Must be stripped.' }],
      corrections: [], // Notice: 0 corrections + 3 messages previously triggered 36 XP + clean E5!
      naturalAlternatives: [],
      vocabularyObserved: ['あああ'],
      nextFocusEn: 'Try ordering with コーヒーをください.',
    },
    mode: 'goal',
    level: 'beginner',
    goal,
    transcript: nonsenseTranscript,
    provider: 'gemini',
    reportId: 'chat_exploit_aaa',
  });

  assert.equal(nonsenseReport.analysisStatus, 'completed');
  assert.equal(nonsenseReport.validJapaneseTurnCount, 0);
  assert.equal(nonsenseReport.quotedStrengths.length, 0, 'Nonsense あああ must never appear in quotedStrengths');
  assert.equal(nonsenseReport.vocabularyObserved.length, 0, 'Nonsense あああ must never appear in vocabularyObserved');
  assert.equal(nonsenseReport.turnAssessments?.length, 3);
  assert.deepEqual(
    nonsenseReport.turnAssessments?.map((t) => [t.turnId, t.category]),
    [
      ['u_ns_1', 'no_demonstrated_skill'],
      ['u_ns_2', 'no_demonstrated_skill'],
      ['u_ns_3', 'no_demonstrated_skill'],
    ]
  );
  assert.equal(nonsenseReport.assessmentSummary?.earnedTier, 'none');
  assert.equal(nonsenseReport.assessmentSummary?.earnedXp, 0);
  assert.equal(nonsenseReport.assessmentSummary?.noSkillCount, 3);

  const freshSave = createEmptySaveData();
  const afterNonsenseSave = saveAiriConversationReport(freshSave, nonsenseReport);
  assert.equal(afterNonsenseSave.totalXp, 0, 'Three あああ messages MUST award 0 XP (was 36 XP!)');
  assert.equal(afterNonsenseSave.dailyStreak, 0, 'Three あああ messages MUST NOT advance dailyStreak');
  assert.equal(getAttachedLedgerDrafts(afterNonsenseSave).length, 0, 'Three あああ messages MUST emit 0 ledger events (NO E5!)');

  // 3. VALID SHORT BEGINNER JAPANESE: earns Lumen, XP, and E3_PRODUCTION (NOT inflated to E5 merely for 3 turns + 0 corrections!)
  const shortBeginnerTranscript: AiriChatTurnRecordV1[] = [
    opening,
    { id: 'u_sb_1', role: 'user', textJp: 'こんにちは', ts: 1000 },
    { id: 'a_sb_1', role: 'airi', textJp: 'こんにちは。何か飲みますか？', textEn: 'Hello. Would you like something to drink?', ts: 1500 },
    { id: 'u_sb_2', role: 'user', textJp: 'はい', ts: 2000 },
    { id: 'a_sb_2', role: 'airi', textJp: '何にしましょうか？', textEn: 'What would you like?', ts: 2500 },
    { id: 'u_sb_3', role: 'user', textJp: 'ありがとう', ts: 3000 },
  ];

  const shortLumen = computeAiriTurnLumenReward({
    assessment: groundSingleTurnAssessment({
      rawAssessment: {
        turnId: 'u_sb_2',
        category: 'meaningful_independent',
        meaningful: true,
        contextuallyAppropriate: true,
        demonstratesTransfer: false,
        reasonEn: 'Contextually appropriate short beginner acknowledgment.',
      },
      turnId: 'u_sb_2',
      userText: 'はい',
      assisted: false,
      provider: 'gemini',
    }),
    provider: 'gemini',
    priorRewardedTurns: 1,
    priorIndependentCount: 1,
  });
  assert.equal(shortLumen.amount, 1, 'Valid short beginner reply はい earns Session Lumen');

  const shortReport = normalizeAndGroundChatAnalysis({
    raw: {
      overallSummaryEn: 'Nice polite beginner replies.',
      airiClosingJp: '短い返事もはっきり伝わったよ。',
      airiClosingEn: 'Your short replies came across clearly.',
      goalStatus: 'in_progress',
      goalSummaryEn: 'You greeted AI.RI and responded politely, though you have not ordered yet.',
      demonstratedLevel: 'basic_production',
      turnAssessments: [
        { turnId: 'u_sb_1', quotedUserText: 'こんにちは', category: 'meaningful_independent', meaningful: true, contextuallyAppropriate: true, demonstratesTransfer: false, reasonEn: 'Natural greeting.' },
        { turnId: 'u_sb_2', quotedUserText: 'はい', category: 'meaningful_independent', meaningful: true, contextuallyAppropriate: true, demonstratesTransfer: false, reasonEn: 'Contextually appropriate short reply.' },
        { turnId: 'u_sb_3', quotedUserText: 'ありがとう', category: 'meaningful_independent', meaningful: true, contextuallyAppropriate: true, demonstratesTransfer: false, reasonEn: 'Polite thanks.' },
      ],
      quotedStrengths: [{ turnId: 'u_sb_1', quotedUserText: 'こんにちは', explanationEn: 'Clear greeting.' }],
      corrections: [],
      naturalAlternatives: [],
      vocabularyObserved: ['こんにちは', 'はい', 'ありがとう'],
      nextFocusEn: 'Try adding a drink name with をください.',
    },
    mode: 'goal',
    level: 'beginner',
    goal,
    transcript: shortBeginnerTranscript,
    provider: 'gemini',
    reportId: 'chat_short_beginner',
  });

  assert.equal(shortReport.goalStatus, 'in_progress', 'Goal remains unfinished while proficiency is graded independently');
  assert.equal(shortReport.assessmentSummary?.independentMeaningfulCount, 3);
  assert.equal(shortReport.assessmentSummary?.earnedTier, 'E3_PRODUCTION', '3 short beginner replies + 0 corrections must earn E3_PRODUCTION, NOT E5_FAR_TRANSFER');
  assert.equal(shortReport.assessmentSummary?.earnedOutcome, 'clean');
  assert.equal(shortReport.assessmentSummary?.earnedXp, 36);

  const afterShortSave = saveAiriConversationReport(freshSave, shortReport);
  assert.equal(afterShortSave.totalXp, 36);
  const shortDrafts = getAttachedLedgerDrafts(afterShortSave);
  assert.equal(shortDrafts.length, 1);
  assert.equal(shortDrafts[0].tier, 'E3_PRODUCTION');
  assert.equal(shortDrafts[0].outcome, 'clean');

  // Genuine sustained independent transfer (multi-clause turns with explicit demonstratesTransfer) earns E5_FAR_TRANSFER
  const transferTranscript: AiriChatTurnRecordV1[] = [
    opening,
    { id: 'u_tr_1', role: 'user', textJp: 'こんにちは。つめたいコーヒーを一つください。', ts: 1000 },
    { id: 'a_tr_1', role: 'airi', textJp: 'かしこまりました。他にはいかがですか？', textEn: 'Understood. Anything else?', ts: 1500 },
    { id: 'u_tr_2', role: 'user', textJp: '今日のおすすめのケーキはどれですか？', ts: 2000 },
    { id: 'a_tr_2', role: 'airi', textJp: 'チーズケーキが人気ですよ。', textEn: 'Cheesecake is popular.', ts: 2500 },
    { id: 'u_tr_3', role: 'user', textJp: 'じゃあ、チーズケーキも一緒に食べます。ありがとう。', ts: 3000 },
  ];
  const transferReport = normalizeAndGroundChatAnalysis({
    raw: {
      overallSummaryEn: 'Natural, adaptive multi-turn Japanese cafe dialogue.',
      airiClosingJp: '自然な流れで注文できていたね。',
      airiClosingEn: 'You handled the full order naturally.',
      goalStatus: 'achieved',
      goalSummaryEn: 'Ordered an iced drink and asked a natural question.',
      demonstratedLevel: 'sustained_transfer',
      turnAssessments: [
        { turnId: 'u_tr_1', quotedUserText: 'こんにちは。つめたいコーヒーを一つください。', category: 'meaningful_independent', meaningful: true, contextuallyAppropriate: true, demonstratesTransfer: true, reasonEn: 'Natural polite order specifying temperature and quantity.' },
        { turnId: 'u_tr_2', quotedUserText: '今日のおすすめのケーキはどれですか？', category: 'meaningful_independent', meaningful: true, contextuallyAppropriate: true, demonstratesTransfer: true, reasonEn: 'Spontaneous context-adapted question.' },
        { turnId: 'u_tr_3', quotedUserText: 'じゃあ、チーズケーキも一緒に食べます。ありがとう。', category: 'meaningful_independent', meaningful: true, contextuallyAppropriate: true, demonstratesTransfer: true, reasonEn: 'Natural follow-up reacting to AI.RI recommendation.' },
      ],
      quotedStrengths: [],
      corrections: [],
      naturalAlternatives: [],
      vocabularyObserved: ['つめたいコーヒー', 'おすすめ', 'チーズケーキ'],
      nextFocusEn: 'Try intermediate workplace scenarios next.',
    },
    mode: 'goal',
    level: 'beginner',
    goal,
    transcript: transferTranscript,
    provider: 'gemini',
    reportId: 'chat_sustained_transfer',
  });
  assert.equal(transferReport.assessmentSummary?.earnedTier, 'E5_FAR_TRANSFER');
  const afterTransferSave = saveAiriConversationReport(freshSave, transferReport);
  assert.equal(getAttachedLedgerDrafts(afterTransferSave)[0]?.tier, 'E5_FAR_TRANSFER');

  // 4. ASSISTED RESPONSES: 0 Session Lumen, lower scaffolded XP, E1_SCAFFOLDED (even if LLM mislabels independent!)
  const assistedTranscript: AiriChatTurnRecordV1[] = [
    opening,
    { id: 'u_as_1', role: 'user', textJp: 'つめたいコーヒーをください', assisted: true, ts: 1000 },
    { id: 'a_as_1', role: 'airi', textJp: 'かしこまりました。', textEn: 'Understood.', ts: 1500 },
    { id: 'u_as_2', role: 'user', textJp: 'おすすめは何ですか', assisted: true, ts: 2000 },
  ];
  const assistedTurnEval = groundSingleTurnAssessment({
    rawAssessment: {
      turnId: 'u_as_1',
      category: 'meaningful_independent', // LLM forgot hint; client assisted=true MUST enforce 'assisted'!
      meaningful: true,
      contextuallyAppropriate: true,
      demonstratesTransfer: true,
      reasonEn: 'Good iced coffee order.',
    },
    turnId: 'u_as_1',
    userText: 'つめたいコーヒーをください',
    assisted: true,
    provider: 'gemini',
  });
  assert.equal(assistedTurnEval?.category, 'assisted');
  assert.equal(assistedTurnEval?.demonstratesTransfer, false);
  assert.equal(
    computeAiriTurnLumenReward({
      assessment: assistedTurnEval,
      provider: 'gemini',
      priorRewardedTurns: 0,
      priorIndependentCount: 0,
    }).amount,
    0,
    'Hint-assisted turn must earn 0 Session Lumen'
  );

  const assistedReport = normalizeAndGroundChatAnalysis({
    raw: {
      overallSummaryEn: 'Good scaffolded practice using hint phrases.',
      airiClosingJp: 'ヒントをうまく使えたね。次はヒントなしでも試してみよう。',
      airiClosingEn: 'You used the hints well. Try without hints next time.',
      goalStatus: 'achieved',
      goalSummaryEn: 'Completed the cafe goal with hint support.',
      demonstratedLevel: 'sustained_transfer', // Must be downgraded because all turns were assisted!
      turnAssessments: [
        { turnId: 'u_as_1', quotedUserText: 'つめたいコーヒーをください', category: 'meaningful_independent', meaningful: true, contextuallyAppropriate: true, demonstratesTransfer: true, reasonEn: 'Clear order.' },
        { turnId: 'u_as_2', quotedUserText: 'おすすめは何ですか', category: 'meaningful_independent', meaningful: true, contextuallyAppropriate: true, demonstratesTransfer: true, reasonEn: 'Clear question.' },
      ],
      quotedStrengths: [],
      corrections: [],
      naturalAlternatives: [],
      vocabularyObserved: ['つめたいコーヒー'],
      nextFocusEn: 'Try ordering without opening hints.',
    },
    mode: 'goal',
    level: 'beginner',
    goal,
    transcript: assistedTranscript,
    provider: 'gemini',
    reportId: 'chat_assisted_only',
  });
  assert.equal(assistedReport.assessmentSummary?.assistedMeaningfulCount, 2);
  assert.equal(assistedReport.assessmentSummary?.independentMeaningfulCount, 0);
  assert.equal(assistedReport.assessmentSummary?.earnedTier, 'E1_SCAFFOLDED');
  assert.equal(assistedReport.assessmentSummary?.earnedOutcome, 'assisted');
  assert.equal(assistedReport.assessmentSummary?.earnedXp, 14);
  const afterAssistedSave = saveAiriConversationReport(freshSave, assistedReport);
  assert.equal(afterAssistedSave.totalXp, 14);
  assert.equal(getAttachedLedgerDrafts(afterAssistedSave)[0]?.tier, 'E1_SCAFFOLDED');
  assert.equal(getAttachedLedgerDrafts(afterAssistedSave)[0]?.outcome, 'assisted');

  // 5. PARTIAL GOAL COMPLETION vs PROFICIENCY SEPARATION + PARTIAL LEARNING
  const partialGoalTranscript: AiriChatTurnRecordV1[] = [
    opening,
    { id: 'u_pg_1', role: 'user', textJp: 'ホットコーヒーをください。', ts: 1000 },
    { id: 'a_pg_1', role: 'airi', textJp: 'サイズはいかがですか？', textEn: 'What size?', ts: 1500 },
    { id: 'u_pg_2', role: 'user', textJp: 'サイズMほしいです', ts: 2000 },
  ];
  const partialGoalReport = normalizeAndGroundChatAnalysis({
    raw: {
      overallSummaryEn: 'Clear drink order; size phrasing can be tightened with でお願いします.',
      airiClosingJp: 'コーヒーの注文はばっちりだったよ。',
      airiClosingEn: 'Your coffee order was clear.',
      goalStatus: 'partial',
      goalSummaryEn: 'Ordered hot coffee, but did not ask a question yet.',
      demonstratedLevel: 'basic_production',
      turnAssessments: [
        { turnId: 'u_pg_1', quotedUserText: 'ホットコーヒーをください。', category: 'meaningful_independent', meaningful: true, contextuallyAppropriate: true, demonstratesTransfer: false, reasonEn: 'Natural polite order.' },
        { turnId: 'u_pg_2', quotedUserText: 'サイズMほしいです', category: 'partial_learning', meaningful: true, contextuallyAppropriate: true, demonstratesTransfer: false, reasonEn: 'Communicates size intent but ほしいです is unnatural when ordering.' },
      ],
      quotedStrengths: [{ turnId: 'u_pg_1', quotedUserText: 'ホットコーヒーをください。', explanationEn: 'Polite drink order.' }],
      corrections: [{ turnId: 'u_pg_2', quotedUserText: 'サイズMほしいです', explanationEn: 'Use Mサイズでお願いします when ordering at a cafe.', suggestedJp: 'Mサイズでお願いします。' }],
      naturalAlternatives: [],
      vocabularyObserved: ['ホットコーヒー'],
      nextFocusEn: 'Add a simple question like おすすめは何ですか.',
    },
    mode: 'goal',
    level: 'beginner',
    goal,
    transcript: partialGoalTranscript,
    provider: 'gemini',
    reportId: 'chat_partial_goal',
  });
  assert.equal(partialGoalReport.goalStatus, 'partial');
  assert.equal(partialGoalReport.assessmentSummary?.independentMeaningfulCount, 1);
  assert.equal(partialGoalReport.assessmentSummary?.partialLearningCount, 1);
  assert.equal(partialGoalReport.assessmentSummary?.earnedTier, 'E3_PRODUCTION');
  assert.equal(partialGoalReport.assessmentSummary?.earnedOutcome, 'recovered');
  assert.equal(partialGoalReport.assessmentSummary?.earnedXp, 17, '1 independent (12) + 1 partial (5) = 17 XP');

  // 6. PROVIDER FAILURE & MISSING STRUCTURED ASSESSMENT -> 0 Lumen, 0 XP, 0 ledger events
  assert.equal(
    computeAiriTurnLumenReward({
      assessment: undefined,
      provider: 'offline_fallback',
      priorRewardedTurns: 0,
      priorIndependentCount: 0,
    }).amount,
    0,
    'Offline / missing turnAssessment must earn 0 Session Lumen'
  );

  // Malformed Gemini response that omits turnAssessments on genuine Japanese -> treated as unavailable (0 reward!)
  const missingAssessReport = normalizeAndGroundChatAnalysis({
    raw: {
      overallSummaryEn: 'Great chat!',
      quotedStrengths: [],
      corrections: [],
      naturalAlternatives: [],
      vocabularyObserved: [],
    },
    mode: 'goal',
    level: 'beginner',
    goal,
    transcript: shortBeginnerTranscript,
    provider: 'gemini',
    reportId: 'chat_missing_assess',
  });
  assert.equal(missingAssessReport.analysisStatus, 'unavailable');
  const afterMissingAssess = saveAiriConversationReport(freshSave, missingAssessReport);
  assert.equal(afterMissingAssess.totalXp, 0);
  assert.equal(getAttachedLedgerDrafts(afterMissingAssess).length, 0);

  // 7. DUPLICATE SAVES & UNAVAILABLE -> RETRY -> DUPLICATE IDEMPOTENCY
  const unavailFirst = normalizeAndGroundChatAnalysis({
    raw: null,
    mode: 'goal',
    level: 'beginner',
    goal,
    transcript: shortBeginnerTranscript,
    provider: 'offline_fallback',
    analysisError: 'HTTP 503',
    reportId: 'chat_retry_idem',
  });
  const afterUnavailFirst = saveAiriConversationReport(freshSave, unavailFirst);
  assert.equal(afterUnavailFirst.totalXp, 0);
  assert.equal(afterUnavailFirst.airiConversations?.[0]?.rewardCommitted, false);

  // Retry succeeds later with the exact same reportId -> commits XP + ledger ONCE
  const retriedCompleted = { ...shortReport, id: 'chat_retry_idem' };
  const afterRetryCommit = saveAiriConversationReport(afterUnavailFirst, retriedCompleted);
  assert.equal(afterRetryCommit.totalXp, 36);
  assert.equal(afterRetryCommit.airiConversations?.[0]?.rewardCommitted, true);
  assert.equal(getAttachedLedgerDrafts(afterRetryCommit).length, 1);

  // Re-saving same report ID again -> 0 extra XP, 0 extra ledger drafts
  const afterDupSave = saveAiriConversationReport(afterRetryCommit, retriedCompleted);
  assert.equal(afterDupSave.totalXp, 36);
  assert.equal(getAttachedLedgerDrafts(afterDupSave).length, 0);

  // Check summarizeGroundedTurnAssessments ignores AI.RI turn IDs & fabricated IDs
  const spoofCheck = summarizeGroundedTurnAssessments({
    transcript: nonsenseTranscript,
    rawTurnAssessments: [
      { turnId: opening.id, quotedUserText: opening.textJp, category: 'meaningful_independent', meaningful: true, contextuallyAppropriate: true, demonstratesTransfer: true, reasonEn: 'AI.RI turn spoof' },
      { turnId: 'fabricated_999', quotedUserText: 'コーヒーをください', category: 'meaningful_independent', meaningful: true, contextuallyAppropriate: true, demonstratesTransfer: true, reasonEn: 'Fabricated ID' },
    ],
    rawDemonstratedLevel: 'sustained_transfer',
    correctionsCount: 0,
  });
  assert.equal(spoofCheck.hasMatchedAssessment, false);
  assert.equal(spoofCheck.summary.earnedXp, 0);
  assert.equal(spoofCheck.summary.earnedTier, 'none');
});
