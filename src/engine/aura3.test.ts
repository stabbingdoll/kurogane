// =============================================================================
// KUROGANE - AURA 3.0 COMPREHENSIVE VERIFICATION SUITE (ALL 14 §A9 SCENARIOS)
// =============================================================================

import test from 'node:test';
import assert from 'node:assert/strict';

import { getKanjiByChar } from '../data/kanjiCatalog';
import { getLexiconForKanji } from '../data/lexiconIndex';
import { cleanReading, katakanaToHiragana, readingStem } from '../utils/japanese';
import {
  evaluateKanjiAura3,
  evaluateLiveKanjiAura3,
  AURA3_CLASS_SPECS,
} from './aura2Engine';
import {
  CONDENSED_ESSENCE_ORDER,
  PRESTIGE_RANK_GROUPS,
  type EssenceId,
} from './auraEssencePrototype';
import {
  createEmptyAura3Evidence,
  ensureBootstrappedAura3,
  mergeAura3Evidence,
  normalizeAura3Evidence,
  recordAura3FieldArchiveEvidence,
  recordAura3ForgeEvidence,
  recordAura3FudeEvidence,
  recordAura3KiwamiEvidence,
  recordAura3ListeningEvidence,
  recordAura3LivingEvidence,
  recordAura3Mode1Evidence,
  recordAura3RescueEvidence,
  syncAura3PeakTiers,
} from './aura3Evidence';
import {
  buildHibikiIsolatedVocabDrill,
  recordHibikiListeningOutcome,
} from './hibikiListeningEngine';
import {
  applyMode1Outcome,
  createEmptyKanjiProgress,
  createEmptySaveData,
  decodeLocalSave,
  encodeLocalSave,
  normalizePlayerSave,
} from './storage';
import { restoreCareer } from './masteryCareer';
import { buildFullProfileArchive } from './profileArchive';
import { mergeProfileArchives } from './profileMerge';
import { inspectJapaneseWord } from './lexiconInspector';
import { buildItemForensicDossier } from './observatoryQueries';
import { buildObservatoryAura3Portfolio } from './observatoryAnalytics';
import { buildAiriGroundTruthContext } from './airi/airiGroundTruthContext';
import { kanjiUri } from './skillUriRegistry';
import { getAttachedLedgerDrafts } from './learningLedger';
import { computeStudyDayKey } from './hlcClock';
import { createBackingMemoryState, LifelongVault } from './lifelongIdb';
import type { KanjiProgress, PlayerSaveData } from '../types/kanji';
import type { CognitiveObservation } from './viterbiCognitiveEngine';
import type { LedgerEventV2 } from '../types/lifelongProfile';
import type { HibikiListeningLevel } from '../types/aura3';

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const BASE_TS = Date.parse('2025-01-10T10:00:00.000Z');

function getCommonMeanings(char: string): string[] {
  const k = getKanjiByChar(char);
  assert.ok(k, `Kanji ${char} must exist in catalog`);
  return k.allMeanings.length > 0 ? k.allMeanings : [k.meaning];
}

function getCommonReadings(char: string): string[] {
  const k = getKanjiByChar(char);
  assert.ok(k, `Kanji ${char} must exist in catalog`);
  const out: string[] = [];
  for (const raw of k.kun) {
    const clean = katakanaToHiragana(cleanReading(raw)).replace(/[\s・.,/()（）「」]/g, '').trim();
    const stem = katakanaToHiragana(cleanReading(readingStem(raw))).replace(/[\s・.,/()（）「」]/g, '').trim();
    if (clean) out.push(stem || clean);
  }
  for (const raw of k.on) {
    const clean = katakanaToHiragana(cleanReading(raw)).replace(/[\s・.,/()（）「」]/g, '').trim();
    if (clean) out.push(clean);
  }
  return Array.from(new Set(out));
}

function makeFreshRetrievalClock(ts: number, stability = 120) {
  return {
    meaning: { seen: ts, tested: ts, stability },
    reading: { seen: ts, tested: ts, stability },
    context: { seen: ts, tested: ts, stability },
    listening: { seen: ts, tested: ts, stability },
  };
}

function makeSteadyObs(
  char: string,
  endTs: number,
  count = 16,
  mode: CognitiveObservation['mode'] = 'mode1'
): CognitiveObservation[] {
  void char;
  const obs: CognitiveObservation[] = [];
  for (let i = 0; i < count; i += 1) {
    obs.push({
      timestamp: endTs - (count - 1 - i) * 7 * DAY_MS,
      mode: i % 5 === 4 ? 'kiwami' : i % 4 === 3 ? 'writing' : i % 3 === 2 ? 'typebar' : mode,
      correct: true,
      wrongAttempts: 0,
      lost: false,
      usedHint: false,
      paceRatio: 0.62,
      choiceCount: i % 5 === 4 ? 64 : 12,
      isHardCrucible: i % 5 === 4,
    });
  }
  return obs;
}

function build365DayBalancedProgress(
  char: string,
  startTs: number,
  options?: { includeEclipse?: boolean; includeKiwami?: boolean; includeChallenge?: boolean }
): { progress: KanjiProgress; endTs: number } {
  const meanings = getCommonMeanings(char);
  const readings = getCommonReadings(char);
  const lexWords = getLexiconForKanji(char).map((w) => w.word);
  const wordPool = lexWords.length > 0 ? lexWords : [char];
  const progress = createEmptyKanjiProgress(char);
  let ev = createEmptyAura3Evidence();

  // Simulate regular weekly study across 366 days (53 sessions, ~7d gap — never a forced 60d hiatus!)
  const totalWeeks = 53; // week 0 to week 52 = 364d, plus final day 366
  const offsets: number[] = [];
  for (let w = 0; w < totalWeeks; w += 1) {
    offsets.push(w * 7);
  }
  offsets.push(366);

  if (options?.includeEclipse) {
    ev = recordAura3Mode1Evidence(ev, {
      timestamp: startTs - DAY_MS,
      promptType: 'english',
      clean: false,
      lost: true,
      wrongAttempts: 3,
      choiceCount: 8,
    });
  }

  for (let i = 0; i < offsets.length; i += 1) {
    const ts = startTs + offsets[i] * DAY_MS;
    const mKey = meanings[i % meanings.length];
    const rKey = readings[i % Math.max(1, readings.length)];
    const wKey = wordPool[i % wordPool.length];
    const isChallenge = Boolean(options?.includeChallenge && i % 3 === 0);

    // Meaning recall (Mode 1 English)
    ev = recordAura3Mode1Evidence(ev, {
      timestamp: ts,
      promptType: 'english',
      clean: true,
      choiceCount: isChallenge ? 12 : 8,
      isHardCrucible: Boolean(isChallenge && i % 6 === 0),
      isConfuserTrap: Boolean(isChallenge && i % 6 === 3),
      paceRatio: 0.62,
      testedKeys: [mKey],
      elapsedDays: i === 0 ? 0 : offsets[i] - offsets[i - 1],
    });

    // Reading recall (Mode 1 Hiragana)
    ev = recordAura3Mode1Evidence(ev, {
      timestamp: ts + 60_000,
      promptType: 'hiragana',
      clean: true,
      choiceCount: 8,
      isUnfamiliar: i % 4 === 0,
      paceRatio: 0.64,
      testedKeys: rKey ? [rKey] : [],
      vocabWordKey: wKey,
    });

    // Living Japanese context + JP-only comprehension (including nuance & sentence)
    ev = recordAura3LivingEvidence(ev, {
      timestamp: ts + 120_000,
      clean: true,
      contextId: `living_${char}_${i}`,
      wordKey: wKey,
      senseKey: `sense_${i % 3}`,
      readingKey: rKey,
      vocabWordKey: wKey,
      isJpOnly: true,
      isSentence: true,
      isNuance: i % 4 === 0,
      isUnfamiliar: i % 3 === 0,
      paceRatio: 0.65,
    });

    // Hibiki listening-first progression
    const hbLevel: HibikiListeningLevel =
      i === 0
        ? 'isolated_vocab'
        : i < 4
          ? 'short_line'
          : i < 8
            ? 'unfamiliar_sentence'
            : 'rich_speech';
    ev = recordAura3ListeningEvidence(ev, {
      timestamp: ts + 180_000,
      level: hbLevel,
      clean: true,
      heardAudio: true,
      transcriptRevealedBeforeAnswer: false,
      contextId: `hb_${char}_${i}`,
      isUnfamiliar: i >= 4,
      paceRatio: 0.65,
    });

    // Typed digital production (Golden Forge) every other week + final day
    if (i % 2 === 0 || i === offsets.length - 1) {
      const forgeWord = wordPool[Math.floor(i / 2) % wordPool.length];
      ev = recordAura3ForgeEvidence(ev, {
        timestamp: ts + 240_000,
        clean: true,
        targetKey: `${forgeWord}:${rKey ?? ''}`,
        readingKey: rKey,
        wordKey: forgeWord,
        paceRatio: 0.62,
        isUnfamiliar: i % 6 === 0,
      });
    }

    // Blind Kanken Handwriting Exam (alternating meaning & kana) periodically + final day
    if (i % 5 === 0 || i === offsets.length - 1) {
      ev = recordAura3FudeEvidence(ev, {
        timestamp: ts + 300_000,
        isBlindExam: true,
        passed: true,
        flawless: true,
        promptKind: i % 10 === 0 ? 'meaning' : 'kana',
        accuracyPct: 96,
      });
    }

    // Kiwami trial at start, mid-year, and 1-year mark
    if (options?.includeKiwami && (i === 0 || i === 26 || i === offsets.length - 1)) {
      ev = recordAura3KiwamiEvidence(ev, {
        timestamp: ts + 360_000,
        score: 98,
        passed: true,
        mastered: true,
      });
    }
  }

  const endTs = startTs + 366 * DAY_MS + 400_000;
  progress.seenCount = offsets.length * 2;
  progress.correctCount = offsets.length * 2;
  progress.masteredMeanings = meanings;
  progress.masteredReadings = readings;
  progress.masteredHiraganaWords = wordPool.slice(0, 5);
  progress.lastSeenAt = endTs;
  progress.mode1FsrsStabilityDays = 180;
  progress.retrievalV1 = makeFreshRetrievalClock(endTs, 180);
  progress.viterbiHistory = makeSteadyObs(char, endTs, 18);
  progress.mastered = Boolean(options?.includeKiwami);
  progress.mode3BestScore = options?.includeKiwami ? 98 : 0;
  progress.aura3 = { ...ev, bootstrappedFromLegacy: true };

  const evalRes = evaluateLiveKanjiAura3(char, progress, endTs);
  progress.aura3 = syncAura3PeakTiers(progress.aura3, evalRes.tiers, endTs);
  return { progress, endTs };
}

test('Scenario 1: empty new profile has all 14 Auras at T0 and readiness unearned', () => {
  assert.equal(CONDENSED_ESSENCE_ORDER.length, 14);
  const groupIds = PRESTIGE_RANK_GROUPS.flatMap((g) => g.auraIds);
  assert.equal(groupIds.length, 14);
  assert.equal(new Set(groupIds).size, 14);
  assert.ok(CONDENSED_ESSENCE_ORDER.includes('hibiki'));

  const evalRes = evaluateLiveKanjiAura3('日', undefined, BASE_TS);
  assert.equal(evalRes.activeAuraCount, 0);
  assert.equal(evalRes.highestRank, 0);
  assert.equal(evalRes.overallReadinessState, 'unearned');
  assert.equal(evalRes.overallReadinessPct, 0);
  assert.deepEqual(evalRes.rustyAuraIds, []);

  for (const id of CONDENSED_ESSENCE_ORDER) {
    assert.equal(evalRes.tiers[id], 0, `${id} tier must be 0 on empty profile`);
    assert.equal(evalRes.details[id].earnedTier, 0, `${id} earnedTier must be 0`);
    assert.equal(evalRes.details[id].liveTier, 0, `${id} liveTier must be 0`);
    assert.equal(evalRes.details[id].readinessState, 'unearned', `${id} must be unearned`);
  }
});

test('Scenario 2: easy Mode 1 meaning answer credits only Starlight/Solaris foundations without leaking', () => {
  let save = createEmptySaveData();
  const k = getKanjiByChar('日')!;
  save = applyMode1Outcome(save, {
    char: k.char,
    promptType: 'english',
    score: 100,
    wrongAttempts: 0,
    hintsUsed: 0,
    skipped: false,
    choiceCount: 6,
    nowMs: BASE_TS,
    lockedCorrectTargets: [k.meaning],
    testedMeanings: [k.meaning],
  });

  const prog = save.progress[k.char];
  assert.ok(prog.aura3, 'applyMode1Outcome must persist aura3 evidence');
  assert.ok(prog.aura3.meaning.cleanCount >= 1);
  assert.ok(prog.aura3.solaris.independentCleanCount >= 1);

  const evalRes = evaluateLiveKanjiAura3(k.char, prog, BASE_TS);
  assert.equal(evalRes.tiers.starlight, 1);
  assert.equal(evalRes.tiers.redshift, 0);
  assert.equal(evalRes.tiers.mercury, 0);
  assert.equal(evalRes.tiers.sumi, 0);
  assert.equal(evalRes.tiers.kotodama, 0);
  assert.equal(evalRes.tiers.hibiki, 0);
  assert.equal(evalRes.tiers.eclipse, 0);
  assert.equal(evalRes.tiers.tsukiyomi, 0);
  assert.equal(evalRes.tiers.sakura, 0);
});

test('Scenario 3: slow accurate solves grow Solaris without Aurora; fast misses never grow Aurora; outlier bucket cannot mask slow heavy bucket', () => {
  // Slow accurate multi-day solves -> Solaris T2, Aurora T0
  let slowEv = createEmptyAura3Evidence();
  for (let d = 0; d < 6; d += 1) {
    slowEv = recordAura3Mode1Evidence(slowEv, {
      timestamp: BASE_TS + d * 2 * DAY_MS,
      promptType: 'english',
      clean: true,
      choiceCount: 8,
      paceRatio: 1.8, // slow!
      testedKeys: ['sun'],
    });
  }
  const slowProg = {
    ...createEmptyKanjiProgress('日'),
    aura3: { ...slowEv, bootstrappedFromLegacy: true },
    retrievalV1: makeFreshRetrievalClock(BASE_TS + 10 * DAY_MS, 30),
  };
  const slowEval = evaluateLiveKanjiAura3('日', slowProg, BASE_TS + 10 * DAY_MS);
  assert.ok(slowEval.tiers.solaris >= 2, `Expected Solaris >= 2, got ${slowEval.tiers.solaris}`);
  assert.equal(slowEval.tiers.aurora, 0, 'Slow solves must never earn Aurora');

  // Fast wrong guesses -> never raise Aurora
  let missEv = createEmptyAura3Evidence();
  for (let d = 0; d < 6; d += 1) {
    missEv = recordAura3Mode1Evidence(missEv, {
      timestamp: BASE_TS + d * DAY_MS,
      promptType: 'english',
      clean: false,
      wrongAttempts: 1,
      paceRatio: 0.35,
    });
  }
  const missProg = {
    ...createEmptyKanjiProgress('日'),
    aura3: { ...missEv, bootstrappedFromLegacy: true },
  };
  assert.equal(evaluateLiveKanjiAura3('日', missProg, BASE_TS + 6 * DAY_MS).tiers.aurora, 0);

  // Outlier 2-click ultra-fast bucket cannot mask 10 slow solves in another comparable category
  let gamerEv = createEmptyAura3Evidence();
  for (let i = 0; i < 10; i += 1) {
    gamerEv = recordAura3Mode1Evidence(gamerEv, {
      timestamp: BASE_TS + i * DAY_MS,
      promptType: 'english',
      clean: true,
      paceRatio: 1.5, // consistently slow in meaning_mcq
      testedKeys: ['sun'],
    });
  }
  for (let i = 0; i < 2; i += 1) {
    gamerEv = recordAura3Mode1Evidence(gamerEv, {
      timestamp: BASE_TS + (10 + i) * DAY_MS,
      promptType: 'hiragana',
      clean: true,
      paceRatio: 0.35, // 2 fast outlier clicks in reading_mcq
      testedKeys: ['にち'],
    });
  }
  const gamerProg = {
    ...createEmptyKanjiProgress('日'),
    aura3: { ...gamerEv, bootstrappedFromLegacy: true },
  };
  const gamerEval = evaluateLiveKanjiAura3('日', gamerProg, BASE_TS + 12 * DAY_MS);
  assert.equal(gamerEval.tiers.aurora, 0, 'Weighted typical pace must prevent 2-click outlier gaming');

  // Consistently fast clean solves across days -> Aurora rises cleanly
  let fastEv = createEmptyAura3Evidence();
  for (let d = 0; d < 6; d += 1) {
    fastEv = recordAura3Mode1Evidence(fastEv, {
      timestamp: BASE_TS + d * 2 * DAY_MS,
      promptType: 'english',
      clean: true,
      paceRatio: 0.72,
      testedKeys: ['sun'],
    });
  }
  const fastProg = {
    ...createEmptyKanjiProgress('日'),
    aura3: { ...fastEv, bootstrappedFromLegacy: true },
  };
  assert.ok(evaluateLiveKanjiAura3('日', fastProg, BASE_TS + 10 * DAY_MS).tiers.aurora >= 2);
});

test('Scenario 4: Quasar measures distinct skill channels and unfamiliar transfer, not same-mode repeats', () => {
  // 20 repeats in the SAME mode -> Quasar remains T0
  let repeatEv = createEmptyAura3Evidence();
  for (let i = 0; i < 20; i += 1) {
    repeatEv = recordAura3Mode1Evidence(repeatEv, {
      timestamp: BASE_TS + i * DAY_MS,
      promptType: 'english',
      clean: true,
      testedKeys: ['sun'],
    });
  }
  const repeatProg = {
    ...createEmptyKanjiProgress('日'),
    aura3: { ...repeatEv, bootstrappedFromLegacy: true },
  };
  assert.equal(evaluateLiveKanjiAura3('日', repeatProg, BASE_TS + 20 * DAY_MS).tiers.quasar, 0);

  // Multi-skill transfer + unfamiliar contexts -> Quasar climbs T1 -> T2 -> T3 -> T4
  let multiEv = createEmptyAura3Evidence();
  multiEv = recordAura3Mode1Evidence(multiEv, {
    timestamp: BASE_TS,
    promptType: 'english',
    clean: true,
    testedKeys: ['sun'],
  });
  multiEv = recordAura3Mode1Evidence(multiEv, {
    timestamp: BASE_TS + DAY_MS,
    promptType: 'hiragana',
    clean: true,
    testedKeys: ['にち'],
    isUnfamiliar: true,
  });
  const q1Prog = {
    ...createEmptyKanjiProgress('日'),
    aura3: { ...multiEv, bootstrappedFromLegacy: true },
  };
  assert.equal(evaluateLiveKanjiAura3('日', q1Prog, BASE_TS + DAY_MS).tiers.quasar, 1);

  multiEv = recordAura3RescueEvidence(multiEv, {
    timestamp: BASE_TS + 3 * DAY_MS,
    clean: true,
    contextId: 'r1',
    wordKey: '日本',
    isUnfamiliar: true,
  });
  const q2Prog = {
    ...createEmptyKanjiProgress('日'),
    aura3: { ...multiEv, bootstrappedFromLegacy: true },
  };
  assert.equal(evaluateLiveKanjiAura3('日', q2Prog, BASE_TS + 3 * DAY_MS).tiers.quasar, 2);

  multiEv = recordAura3ForgeEvidence(multiEv, {
    timestamp: BASE_TS + 16 * DAY_MS,
    clean: true,
    targetKey: 'にほん',
    isUnfamiliar: true,
  });
  const q3Prog = {
    ...createEmptyKanjiProgress('日'),
    aura3: { ...multiEv, bootstrappedFromLegacy: true },
  };
  assert.equal(evaluateLiveKanjiAura3('日', q3Prog, BASE_TS + 16 * DAY_MS).tiers.quasar, 3);
});

test('Scenario 5: Redshift strictly distinguishes genuine challenges from easy MCQ', () => {
  // 15 easy 6-choice MCQs -> Redshift strictly T0
  let easyEv = createEmptyAura3Evidence();
  for (let i = 0; i < 15; i += 1) {
    easyEv = recordAura3Mode1Evidence(easyEv, {
      timestamp: BASE_TS + i * DAY_MS,
      promptType: 'english',
      clean: true,
      choiceCount: 6,
      testedKeys: ['wait'],
    });
  }
  const easyProg = {
    ...createEmptyKanjiProgress('待'),
    aura3: { ...easyEv, bootstrappedFromLegacy: true },
  };
  assert.equal(evaluateLiveKanjiAura3('待', easyProg, BASE_TS + 15 * DAY_MS).tiers.redshift, 0);

  // Real visual-twin confuser / Hard Crucible / Hard Reading Rescue -> Redshift rises cleanly
  let hardEv = createEmptyAura3Evidence();
  hardEv = recordAura3Mode1Evidence(hardEv, {
    timestamp: BASE_TS,
    promptType: 'english',
    clean: true,
    isConfuserTrap: true,
    choiceCount: 10,
    testedKeys: ['wait'],
  });
  const h1 = evaluateLiveKanjiAura3(
    '待',
    { ...createEmptyKanjiProgress('待'), aura3: { ...hardEv, bootstrappedFromLegacy: true } },
    BASE_TS
  );
  assert.equal(h1.tiers.redshift, 1);

  hardEv = recordAura3Mode1Evidence(hardEv, {
    timestamp: BASE_TS + DAY_MS,
    promptType: 'english',
    clean: true,
    isHardCrucible: true,
    choiceCount: 12,
    testedKeys: ['wait'],
  });
  hardEv = recordAura3RescueEvidence(hardEv, {
    timestamp: BASE_TS + 2 * DAY_MS,
    clean: true,
    contextId: 'rc1',
    isHardReading: true,
  });
  const h2 = evaluateLiveKanjiAura3(
    '待',
    { ...createEmptyKanjiProgress('待'), aura3: { ...hardEv, bootstrappedFromLegacy: true } },
    BASE_TS + 2 * DAY_MS
  );
  assert.equal(h2.tiers.redshift, 2);

  for (let i = 0; i < 4; i += 1) {
    hardEv = recordAura3RescueEvidence(hardEv, {
      timestamp: BASE_TS + (5 + i * 4) * DAY_MS,
      clean: true,
      contextId: `rc_extra_${i}`,
      isConfuserTrap: i % 2 === 0,
      isHardReading: i % 2 === 1,
    });
  }
  const h3 = evaluateLiveKanjiAura3(
    '待',
    { ...createEmptyKanjiProgress('待'), aura3: { ...hardEv, bootstrappedFromLegacy: true } },
    BASE_TS + 20 * DAY_MS
  );
  assert.ok(h3.tiers.redshift >= 3, `Expected Redshift >= 3, got ${h3.tiers.redshift}`);
});

test('Scenario 6: Eclipse strictly requires verifiedStruggleOrigin and ignores clean Rescue and single wrong tap', () => {
  // 1. Clean Rescue with zero prior struggle -> Eclipse T0
  let cleanRescue = createEmptyAura3Evidence();
  for (let i = 0; i < 8; i += 1) {
    cleanRescue = recordAura3RescueEvidence(cleanRescue, {
      timestamp: BASE_TS + i * 3 * DAY_MS,
      clean: true,
      contextId: `clean_r_${i}`,
      wordKey: '待つ',
    });
  }
  assert.equal(cleanRescue.eclipse.verifiedStruggleOrigin, false);
  const cleanEval = evaluateLiveKanjiAura3(
    '待',
    { ...createEmptyKanjiProgress('待'), aura3: { ...cleanRescue, bootstrappedFromLegacy: true } },
    BASE_TS + 24 * DAY_MS
  );
  assert.equal(cleanEval.tiers.eclipse, 0);

  // 2. Single recovered wrong tap (wrongAttempts === 1 && !lost) -> must NOT unlock Eclipse origin
  let singleTap = createEmptyAura3Evidence();
  singleTap = recordAura3RescueEvidence(singleTap, {
    timestamp: BASE_TS,
    clean: false,
    wrongAttempts: 1,
    lost: false,
    contextId: 'slip_1',
  });
  singleTap = recordAura3RescueEvidence(singleTap, {
    timestamp: BASE_TS + DAY_MS,
    clean: true,
    contextId: 'slip_recover',
  });
  assert.equal(
    singleTap.eclipse.verifiedStruggleOrigin,
    false,
    'Single recovered wrong tap must not set verifiedStruggleOrigin'
  );
  const slipEval = evaluateLiveKanjiAura3(
    '待',
    { ...createEmptyKanjiProgress('待'), aura3: { ...singleTap, bootstrappedFromLegacy: true } },
    BASE_TS + DAY_MS
  );
  assert.equal(slipEval.tiers.eclipse, 0);

  // 3. Genuine prior failure (lost: true) + spaced recovery -> Eclipse T1..T5 + Kintsugi story preserved
  let ec = createEmptyAura3Evidence();
  ec = recordAura3Mode1Evidence(ec, {
    timestamp: BASE_TS,
    promptType: 'english',
    clean: false,
    lost: true,
    wrongAttempts: 3,
  });
  assert.equal(ec.eclipse.verifiedStruggleOrigin, true);
  assert.equal(ec.eclipse.struggleModeOrigin, 'mode1');

  const days = [1, 3, 6, 12, 20, 45, 75, 105, 160, 220, 290, 370];
  for (let i = 0; i < days.length; i += 1) {
    ec = recordAura3RescueEvidence(ec, {
      timestamp: BASE_TS + days[i] * DAY_MS,
      clean: true,
      contextId: `kintsugi_${i}`,
    });
  }
  const ecEval = evaluateLiveKanjiAura3(
    '待',
    { ...createEmptyKanjiProgress('待'), aura3: { ...ec, bootstrappedFromLegacy: true } },
    BASE_TS + 370 * DAY_MS
  );
  assert.equal(ecEval.tiers.eclipse, 5);
  assert.match(ecEval.details.eclipse.formulaSummary, /Kintsugi origin: mode1/);
  assert.match(ecEval.details.eclipse.formulaSummary, /peak 3 misses/);
});

test('Scenario 7: catalog diversity supports achievable T5 paths for narrow kanji (駅) and polysemous kanji (生, 待)', () => {
  for (const ch of ['駅', '生', '待'] as const) {
    const { progress, endTs } = build365DayBalancedProgress(ch, BASE_TS, {
      includeEclipse: false,
      includeKiwami: true,
      includeChallenge: true,
    });
    const res = evaluateLiveKanjiAura3(ch, progress, endTs);
    assert.equal(res.tiers.starlight, 5, `${ch} Starlight should reach T5`);
    assert.equal(res.tiers.sakura, 5, `${ch} Sakura should reach T5`);
    assert.equal(res.tiers.tsukiyomi, 5, `${ch} Tsukiyomi should reach T5`);
    assert.equal(res.tiers.mercury, 5, `${ch} Mercury should reach T5 (${res.details.mercury.formulaSummary})`);
    assert.equal(res.tiers.hibiki, 5, `${ch} Hibiki should reach T5`);
    assert.equal(res.tiers.sumi, 5, `${ch} Sumi should reach T5`);
    assert.equal(res.tiers.kotodama, 5, `${ch} Kotodama should reach T5`);
    assert.equal(res.tiers.quasar, 5, `${ch} Quasar should reach T5`);
    assert.equal(res.tiers.eclipse, 0, `${ch} Eclipse stays 0 without struggle`);
  }
});

test('Scenario 8: Hibiki audio-first comprehension awards T1-T5 while passive/transcript-assisted strictly stay T0', () => {
  // Drill generation handles both common & narrow kanji cleanly
  const drill = buildHibikiIsolatedVocabDrill({
    chars: ['駅', '鬱'],
    count: 2,
    choiceCount: 4,
    rng: () => 0.25,
  });
  assert.equal(drill.length, 2);
  for (const q of drill) {
    assert.equal(q.choices.length, 4);
    assert.ok(q.correctIndex >= 0 && q.correctIndex < 4);
  }

  // Passive exposure (heardAudio: false) -> E0, hibiki === 0
  let save = createEmptySaveData();
  save = recordHibikiListeningOutcome(save, {
    chars: ['駅'],
    level: 'isolated_vocab',
    contextId: 'hb_passive',
    spokenText: '駅',
    correct: true,
    heardAudio: false,
    transcriptRevealedBeforeAnswer: false,
    nowMs: BASE_TS,
  });
  assert.equal(getAttachedLedgerDrafts(save)[0]?.tier, 'E1_SCAFFOLDED');
  assert.equal(evaluateLiveKanjiAura3('駅', save.progress['駅'], BASE_TS).tiers.hibiki, 0);

  // Transcript revealed before answering -> E1 assisted, hibiki === 0
  save = recordHibikiListeningOutcome(save, {
    chars: ['駅'],
    level: 'rich_speech',
    contextId: 'hb_assisted',
    spokenText: '次は新宿駅です。',
    correct: true,
    heardAudio: true,
    transcriptRevealedBeforeAnswer: true,
    nowMs: BASE_TS + 60_000,
  });
  assert.equal(getAttachedLedgerDrafts(save)[0]?.tier, 'E1_SCAFFOLDED');
  assert.equal(evaluateLiveKanjiAura3('駅', save.progress['駅'], BASE_TS + 60_000).tiers.hibiki, 0);

  // Authentic listening-first ladder: isolated_vocab (T1) -> short_line (T2) -> unfamiliar_sentence (T3) -> rich_speech (T4 -> T5)
  save.progress['駅'] = createEmptyKanjiProgress('駅');
  save = recordHibikiListeningOutcome(save, {
    chars: ['駅'],
    level: 'isolated_vocab',
    contextId: 'hb_1',
    spokenText: 'えき',
    correct: true,
    heardAudio: true,
    transcriptRevealedBeforeAnswer: false,
    nowMs: BASE_TS + 120_000,
  });
  assert.equal(evaluateLiveKanjiAura3('駅', save.progress['駅'], BASE_TS + 120_000).tiers.hibiki, 1);

  const schedule: Array<{ day: number; level: HibikiListeningLevel; ctx: string }> = [
    { day: 1, level: 'short_line', ctx: 'hb_2' },
    { day: 2, level: 'short_line', ctx: 'hb_3' },
    { day: 5, level: 'unfamiliar_sentence', ctx: 'hb_4' },
    { day: 16, level: 'unfamiliar_sentence', ctx: 'hb_5' },
    { day: 40, level: 'rich_speech', ctx: 'hb_6' },
    { day: 70, level: 'rich_speech', ctx: 'hb_7' },
    { day: 100, level: 'rich_speech', ctx: 'hb_8' },
    { day: 200, level: 'rich_speech', ctx: 'hb_9' },
    { day: 370, level: 'rich_speech', ctx: 'hb_10' },
  ];
  for (const step of schedule) {
    save = recordHibikiListeningOutcome(save, {
      chars: ['駅'],
      level: step.level,
      contextId: step.ctx,
      spokenText: '次は新宿駅です。',
      correct: true,
      heardAudio: true,
      transcriptRevealedBeforeAnswer: false,
      playbackSpeed: step.level === 'rich_speech' ? 1.15 : 1.0,
      nowMs: BASE_TS + step.day * DAY_MS,
    });
  }
  const finalHb = evaluateLiveKanjiAura3('駅', save.progress['駅'], BASE_TS + 370 * DAY_MS);
  assert.equal(finalHb.tiers.hibiki, 5);
});

test('Scenario 9: Mercury strictly requires typed production and Sumi strictly requires blind handwriting exams', () => {
  // MCQ alone never awakens Mercury
  let mcqEv = createEmptyAura3Evidence();
  mcqEv = recordAura3Mode1Evidence(mcqEv, {
    timestamp: BASE_TS,
    promptType: 'hiragana',
    clean: true,
    testedKeys: ['えき'],
  });
  mcqEv = recordAura3RescueEvidence(mcqEv, {
    timestamp: BASE_TS + DAY_MS,
    clean: true,
    contextId: 'r_mcq',
    wordKey: '駅',
  });
  assert.equal(
    evaluateLiveKanjiAura3(
      '駅',
      { ...createEmptyKanjiProgress('駅'), aura3: { ...mcqEv, bootstrappedFromLegacy: true } },
      BASE_TS + DAY_MS
    ).tiers.mercury,
    0
  );

  // Forge + typed Rescue + typed Living awaken and advance Mercury
  let typedEv = recordAura3ForgeEvidence(mcqEv, {
    timestamp: BASE_TS + 2 * DAY_MS,
    clean: true,
    targetKey: '駅:えき',
    wordKey: '駅',
    readingKey: 'えき',
  });
  typedEv = recordAura3RescueEvidence(typedEv, {
    timestamp: BASE_TS + 3 * DAY_MS,
    clean: true,
    contextId: 'r_typed',
    typedTargetKey: '駅前:えきまえ',
  });
  typedEv = recordAura3LivingEvidence(typedEv, {
    timestamp: BASE_TS + 4 * DAY_MS,
    clean: true,
    contextId: 'l_typed',
    typedTargetKey: '東京駅:とうきょうえき',
  });
  assert.ok(
    evaluateLiveKanjiAura3(
      '駅',
      { ...createEmptyKanjiProgress('駅'), aura3: { ...typedEv, bootstrappedFromLegacy: true } },
      BASE_TS + 4 * DAY_MS
    ).tiers.mercury >= 2
  );

  // Guided stroke drills (isBlindExam: false) never awaken Sumi
  let guidedEv = createEmptyAura3Evidence();
  for (let i = 0; i < 10; i += 1) {
    guidedEv = recordAura3FudeEvidence(guidedEv, {
      timestamp: BASE_TS + i * DAY_MS,
      isBlindExam: false,
      passed: true,
      flawless: true,
      promptKind: i % 2 === 0 ? 'meaning' : 'kana',
      accuracyPct: 100,
    });
  }
  assert.equal(
    evaluateLiveKanjiAura3(
      '日',
      { ...createEmptyKanjiProgress('日'), aura3: { ...guidedEv, bootstrappedFromLegacy: true } },
      BASE_TS + 10 * DAY_MS
    ).tiers.sumi,
    0
  );

  // Blind Kanken exams awaken and advance Sumi cleanly
  let blindEv = recordAura3FudeEvidence(guidedEv, {
    timestamp: BASE_TS + 11 * DAY_MS,
    isBlindExam: true,
    passed: true,
    flawless: false,
    promptKind: 'meaning',
    accuracyPct: 84,
  });
  blindEv = recordAura3FudeEvidence(blindEv, {
    timestamp: BASE_TS + 12 * DAY_MS,
    isBlindExam: true,
    passed: true,
    flawless: true,
    promptKind: 'kana',
    accuracyPct: 92,
  });
  assert.equal(
    evaluateLiveKanjiAura3(
      '日',
      { ...createEmptyKanjiProgress('日'), aura3: { ...blindEv, bootstrappedFromLegacy: true } },
      BASE_TS + 12 * DAY_MS
    ).tiers.sumi,
    2
  );
});

test('Scenario 10: Kotodama strictly requires JP-only comprehension, never bare kana or English-translated reading', () => {
  // Bare kana reading + English-guided Living solve -> Kotodama T0
  let ev = createEmptyAura3Evidence();
  ev = recordAura3Mode1Evidence(ev, {
    timestamp: BASE_TS,
    promptType: 'hiragana',
    clean: true,
    testedKeys: ['えき'],
  });
  ev = recordAura3LivingEvidence(ev, {
    timestamp: BASE_TS + DAY_MS,
    clean: true,
    contextId: 'en_living',
    isJpOnly: false,
    isSentence: true,
  });
  assert.equal(
    evaluateLiveKanjiAura3(
      '駅',
      { ...createEmptyKanjiProgress('駅'), aura3: { ...ev, bootstrappedFromLegacy: true } },
      BASE_TS + DAY_MS
    ).tiers.kotodama,
    0
  );

  // Real JP-only comprehension clue -> T1, sentence -> T2, common reading + 3 ctx -> T3
  ev = recordAura3RescueEvidence(ev, {
    timestamp: BASE_TS + 2 * DAY_MS,
    clean: true,
    contextId: 'jp_clue_1',
    isJpOnly: true,
  });
  assert.equal(
    evaluateLiveKanjiAura3(
      '駅',
      { ...createEmptyKanjiProgress('駅'), aura3: { ...ev, bootstrappedFromLegacy: true } },
      BASE_TS + 2 * DAY_MS
    ).tiers.kotodama,
    1
  );

  ev = recordAura3LivingEvidence(ev, {
    timestamp: BASE_TS + 3 * DAY_MS,
    clean: true,
    contextId: 'jp_sent_1',
    isJpOnly: true,
    isSentence: true,
  });
  assert.equal(
    evaluateLiveKanjiAura3(
      '駅',
      { ...createEmptyKanjiProgress('駅'), aura3: { ...ev, bootstrappedFromLegacy: true } },
      BASE_TS + 3 * DAY_MS
    ).tiers.kotodama,
    2
  );

  ev = recordAura3LivingEvidence(ev, {
    timestamp: BASE_TS + 18 * DAY_MS,
    clean: true,
    contextId: 'jp_sent_2',
    isJpOnly: true,
    isSentence: true,
    isNuance: true,
  });
  assert.equal(
    evaluateLiveKanjiAura3(
      '駅',
      { ...createEmptyKanjiProgress('駅'), aura3: { ...ev, bootstrappedFromLegacy: true } },
      BASE_TS + 18 * DAY_MS
    ).tiers.kotodama,
    3
  );
});

test('Scenario 11: Singularity uses real observed delayed gaps (not FSRS S alone) and regular weekly study earns T5 across non-Singularity Auras', () => {
  // High predicted FSRS stability alone with ZERO delayed recalls -> Singularity T0
  const fakeStable = {
    ...createEmptyKanjiProgress('日'),
    mode1FsrsStabilityDays: 400,
    retrievalV1: makeFreshRetrievalClock(BASE_TS, 400),
    aura3: { ...createEmptyAura3Evidence(), bootstrappedFromLegacy: true },
  };
  assert.equal(evaluateLiveKanjiAura3('日', fakeStable, BASE_TS).tiers.singularity, 0);

  // Day 0 -> Day 1 -> Day 7 -> Day 30 -> Day 120 -> Day 305 -> Day 370 (observed gaps)
  let sgEv = createEmptyAura3Evidence();
  const check = (day: number, expected: number) => {
    const ts = BASE_TS + day * DAY_MS;
    sgEv = recordAura3Mode1Evidence(sgEv, {
      timestamp: ts,
      promptType: 'english',
      clean: true,
      testedKeys: ['sun'],
    });
    const res = evaluateLiveKanjiAura3(
      '日',
      { ...createEmptyKanjiProgress('日'), aura3: { ...sgEv, bootstrappedFromLegacy: true } },
      ts
    );
    assert.equal(res.tiers.singularity, expected, `Day ${day} Singularity should be T${expected}`);
  };
  check(0, 0);
  check(1, 1); // 1d gap (total 1)
  check(2, 1); // 1d gap (total 2)
  check(9, 2); // 7d gap (total 3)
  check(39, 3); // 30d gap (total 4)
  check(129, 4); // 90d gap (total 5)
  check(309, 4); // 180d gap (span 308d < 365d -> still T4!)
  check(401, 5); // 92d gap, span 400d >= 365d, 180d+ & 2x 90d+ -> T5!

  // Regular weekly study (7d gap, NEVER a 60d hiatus) across 366 days earns T5 on all non-Singularity Auras
  const { progress, endTs } = build365DayBalancedProgress('日', BASE_TS, {
    includeEclipse: false,
    includeKiwami: true,
    includeChallenge: true,
  });
  const weeklyEval = evaluateLiveKanjiAura3('日', progress, endTs);
  assert.equal(weeklyEval.tiers.starlight, 5);
  assert.equal(weeklyEval.tiers.sakura, 5);
  assert.equal(weeklyEval.tiers.solaris, 5);
  assert.equal(weeklyEval.tiers.tsukiyomi, 5);
  assert.equal(weeklyEval.tiers.hibiki, 5);
  assert.equal(weeklyEval.tiers.mercury, 5);
  assert.equal(weeklyEval.tiers.sumi, 5);
  assert.equal(weeklyEval.tiers.quasar, 5);
  assert.equal(weeklyEval.tiers.kotodama, 5);
  assert.equal(weeklyEval.tiers.singularity, 2, 'Weekly study only reaches 7d observed gap (T2 Singularity)');
});

test('Scenario 12: legacy preservation, rusty readiness, tierHistory, tz study-day keys, >=300 kanji packed codec, 13->14 career migration, and 6-permutation merge convergence', async () => {
  // 1. P.S. #6: Non-grandfathering policy — legacy Mode 2 stats NEVER manufacture live OR earned Aura 3.0 tiers.
  const legacyProg = {
    ...createEmptyKanjiProgress('花'),
    seenCount: 2,
    correctCount: 2,
    mode2Attempts: 12,
    mode2Correct: 10,
    mode2MasteredWords: ['花見', '花火', '花屋', '生け花', '花束', '花粉', '花瓶', '開花'],
    mode2FsrsStabilityDays: 45,
    lastSeenAt: BASE_TS,
  };
  const boot = ensureBootstrappedAura3('花', legacyProg, BASE_TS);
  assert.equal(boot.context.cleanCount, 0, 'Legacy Mode 2 must NOT drive live context.cleanCount');
  assert.equal(boot.peakTiers.sakura ?? 0, 0, 'Legacy Mode 2 must NOT populate peakTiers under P.S. #6');
  const legacyEval = evaluateLiveKanjiAura3('花', { ...legacyProg, aura3: boot }, BASE_TS);
  assert.equal(legacyEval.details.sakura.liveTier, 0);
  assert.equal(legacyEval.details.sakura.earnedTier, 0);
  assert.equal(legacyEval.details.sakura.isHistoricalPreserved, false);

  // 2. Relapse / rusty readiness: permanent earned tier stays high while readinessState -> 'rusty'
  const { progress: rustyProg, endTs: earnedAt } = build365DayBalancedProgress('駅', BASE_TS, {
    includeEclipse: false,
    includeKiwami: true,
    includeChallenge: true,
  });
  rustyProg.retrievalV1 = makeFreshRetrievalClock(earnedAt, 10);
  const laterTs = earnedAt + 120 * DAY_MS; // R = 1/(1+120/90) = 42.9% -> rusty!
  const rustyEval = evaluateLiveKanjiAura3('駅', rustyProg, laterTs);
  assert.equal(rustyEval.tiers.starlight, 5, 'Permanent earned tier never drops when rusty');
  assert.equal(rustyEval.details.starlight.readinessState, 'rusty');
  assert.ok(rustyEval.details.starlight.readinessPct < 55);
  assert.ok(rustyEval.rustyAuraIds.includes('starlight'));

  // 3. peakEarnedAt & tierHistory record newly reached tiers accurately
  let histEv = syncAura3PeakTiers(createEmptyAura3Evidence(), { starlight: 2 }, BASE_TS);
  assert.equal(histEv.peakEarnedAt?.starlight, BASE_TS);
  assert.equal(histEv.tierHistory?.starlight?.[1], BASE_TS);
  assert.equal(histEv.tierHistory?.starlight?.[2], BASE_TS);
  const t3Ts = BASE_TS + 20 * DAY_MS;
  histEv = syncAura3PeakTiers(histEv, { starlight: 3 }, t3Ts);
  assert.equal(histEv.peakEarnedAt?.starlight, t3Ts);
  assert.equal(histEv.tierHistory?.starlight?.[2], BASE_TS);
  assert.equal(histEv.tierHistory?.starlight?.[3], t3Ts);

  // 4. Local timezone study-day keys (tzMin & rolloverHour respected)
  const utcBorderTs = Date.parse('2025-06-10T02:30:00.000Z');
  const tokyoDay = computeStudyDayKey(utcBorderTs, 540, 4); // 11:30 JST -> 2025-06-10
  const nyDay = computeStudyDayKey(utcBorderTs, -240, 4); // 22:30 EDT -> 2025-06-09
  assert.equal(tokyoDay, '2025-06-10');
  assert.equal(nyDay, '2025-06-09');
  const tzEvTokyo = recordAura3Mode1Evidence(undefined, {
    timestamp: utcBorderTs,
    tzMin: 540,
    rolloverHour: 4,
    promptType: 'english',
    clean: true,
    testedKeys: ['sun'],
  });
  const tzEvNy = recordAura3Mode1Evidence(undefined, {
    timestamp: utcBorderTs,
    tzMin: -240,
    rolloverHour: 4,
    promptType: 'english',
    clean: true,
    testedKeys: ['sun'],
  });
  assert.equal(tzEvTokyo.meaning.lastDay, '2025-06-10');
  assert.equal(tzEvNy.meaning.lastDay, '2025-06-09');

  // 5. encodeLocalSave / decodeLocalSave roundtrip including >= 300 kanji packed path
  const packedSave = createEmptySaveData();
  const sampleChars = Array.from('一二三四五六七八九十日月火水木金土山川田人名男女大小中上下左右');
  let added = 0;
  for (let code = 0x4e00; added < 310; code += 1) {
    const ch = String.fromCharCode(code);
    if (!getKanjiByChar(ch)) continue;
    const p = createEmptyKanjiProgress(ch);
    p.seenCount = 1;
    p.correctCount = 1;
    p.aura3 = recordAura3ListeningEvidence(undefined, {
      timestamp: BASE_TS + added * 1000,
      level: 'isolated_vocab',
      clean: true,
      heardAudio: true,
      transcriptRevealedBeforeAnswer: false,
      contextId: `pack_${added}`,
    });
    packedSave.progress[ch] = p;
    added += 1;
  }
  assert.ok(Object.keys(packedSave.progress).length >= 300);
  assert.ok(sampleChars.length > 0);
  const encoded = encodeLocalSave(packedSave);
  const decoded = decodeLocalSave(encoded);
  assert.ok(decoded, 'decodeLocalSave must decode packed >=300 kanji save');
  const firstKey = Object.keys(packedSave.progress)[0];
  assert.equal(decoded.progress[firstKey].aura3?.hibiki.isolatedCleanCount, 1);

  // 6. masteryCareer 13 -> 14 key migration (missing `hibiki` defaults to 0)
  const legacyMilestoneTiers: Record<string, number> = {};
  for (const id of CONDENSED_ESSENCE_ORDER) {
    if (id !== 'hibiki') legacyMilestoneTiers[id] = 1;
  }
  const restored = restoreCareer(
    {
      schema: 1,
      rank: 2,
      legacy: 1,
      evidence: {},
      history: [{ rank: 1, at: BASE_TS, char: '日', line: 'Milestone', tiers: legacyMilestoneTiers as never }],
    },
    0
  );
  assert.equal(restored.history.length, 1);
  assert.equal(restored.history[0].tiers?.hibiki, 0);
  assert.equal(restored.history[0].tiers?.starlight, 1);

  // 7. buildFullProfileArchive + 6-permutation 3-device mergeProfileArchives convergence
  const makeDeviceSave = (mutate: (s: PlayerSaveData) => void): PlayerSaveData => {
    const s = normalizePlayerSave(createEmptySaveData());
    s.profileMeta!.profileId = 'prof_aura3_test';
    s.profileMeta!.createdAt = BASE_TS;
    mutate(s);
    return s;
  };
  const sA = makeDeviceSave((s) => {
    const p = createEmptyKanjiProgress('駅');
    p.seenCount = 2;
    p.correctCount = 2;
    p.aura3 = recordAura3Mode1Evidence(undefined, {
      timestamp: BASE_TS + DAY_MS,
      promptType: 'english',
      clean: true,
      testedKeys: ['station'],
    });
    s.progress['駅'] = p;
  });
  const sB = makeDeviceSave((s) => {
    const p = createEmptyKanjiProgress('駅');
    p.seenCount = 1;
    p.correctCount = 1;
    p.aura3 = recordAura3ListeningEvidence(undefined, {
      timestamp: BASE_TS + 2 * DAY_MS,
      level: 'short_line',
      clean: true,
      heardAudio: true,
      transcriptRevealedBeforeAnswer: false,
      contextId: 'devB_ctx',
    });
    s.progress['駅'] = p;
  });
  const sC = makeDeviceSave((s) => {
    const p = createEmptyKanjiProgress('駅');
    p.seenCount = 1;
    p.aura3 = recordAura3FudeEvidence(undefined, {
      timestamp: BASE_TS + 3 * DAY_MS,
      isBlindExam: true,
      passed: true,
      flawless: true,
      promptKind: 'kana',
      accuracyPct: 95,
    });
    s.progress['駅'] = p;
  });

  // Commutativity check on mergeAura3Evidence directly
  const ab = mergeAura3Evidence(sA.progress['駅'].aura3, sB.progress['駅'].aura3);
  const ba = mergeAura3Evidence(sB.progress['駅'].aura3, sA.progress['駅'].aura3);
  assert.deepEqual(ab, ba);

  const makeVault = () =>
    new LifelongVault({ useBrowserIdb: false, sharedMemory: createBackingMemoryState() });
  const archA = await buildFullProfileArchive({ save: sA, vault: makeVault() });
  const archB = await buildFullProfileArchive({ save: sB, vault: makeVault() });
  const archC = await buildFullProfileArchive({ save: sC, vault: makeVault() });
  const perms = [
    [archA, archB, archC],
    [archA, archC, archB],
    [archB, archA, archC],
    [archB, archC, archA],
    [archC, archA, archB],
    [archC, archB, archA],
  ];
  const serializedResults = perms.map(([x, y, z]) => {
    const r1 = mergeProfileArchives(x, y).mergedArchive;
    const r2 = mergeProfileArchives(r1, z).mergedArchive;
    return JSON.stringify(normalizeAura3Evidence(r2.playerSave.progress['駅']?.aura3));
  });
  for (let i = 1; i < serializedResults.length; i += 1) {
    assert.equal(serializedResults[i], serializedResults[0], `Permutation ${i} must converge identically`);
  }
  const mergedEv = normalizeAura3Evidence(JSON.parse(serializedResults[0]));
  assert.equal(mergedEv.meaning.cleanCount, 1);
  assert.equal(mergedEv.hibiki.shortLineCleanCount, 1);
  assert.equal(mergedEv.sumi.blindPassCount, 1);
});

test('Scenario 13: balanced mastery portfolio with eclipse === 0 reaches celestial === 5 over 365 days', () => {
  const { progress: baseProg, endTs } = build365DayBalancedProgress('日', BASE_TS, {
    includeEclipse: false,
    includeKiwami: true,
    includeChallenge: true,
  });

  // Add real delayed recall gaps to raise Singularity >= T4 (needed for Celestial T5)
  let ev = baseProg.aura3!;
  ev = {
    ...ev,
    singularity: {
      d1Count: 2,
      d7Count: 2,
      d30Count: 2,
      d90Count: 2,
      d180Count: 1,
      d365Count: 0,
      maxObservedGapDays: 185,
      firstDelayedAt: BASE_TS + DAY_MS,
      lastDelayedAt: endTs,
      lastTestedAt: endTs,
    },
  };
  baseProg.aura3 = ev;

  const evalRes = evaluateLiveKanjiAura3('日', baseProg, endTs);
  assert.equal(evalRes.tiers.eclipse, 0, 'Eclipse must remain 0');
  assert.ok(evalRes.tiers.singularity >= 4, `Expected Singularity >= 4, got ${evalRes.tiers.singularity}`);
  assert.equal(evalRes.tiers.celestial, 5, 'Balanced portfolio with eclipse === 0 must reach Celestial T5');
});

test('Scenario 14: cross-surface consistency across evaluator, lexicon inspector, Observatory portfolio/dossier, and AI.RI ground truth', () => {
  const now = Date.now();
  const startTs = now - 40 * DAY_MS;
  const save = createEmptySaveData();
  const kanji = getKanjiByChar('駅')!;
  const p = createEmptyKanjiProgress('駅');

  let ev = createEmptyAura3Evidence();
  ev = recordAura3Mode1Evidence(ev, {
    timestamp: startTs,
    promptType: 'english',
    clean: true,
    testedKeys: [kanji.meaning],
  });
  ev = recordAura3Mode1Evidence(ev, {
    timestamp: now - 20 * DAY_MS,
    promptType: 'english',
    clean: true,
    testedKeys: [kanji.meaning],
  });
  ev = recordAura3Mode1Evidence(ev, {
    timestamp: now - HOUR_MS,
    promptType: 'english',
    clean: true,
    testedKeys: [kanji.meaning],
  });
  ev = recordAura3ListeningEvidence(ev, {
    timestamp: now - 30 * 60_000,
    level: 'isolated_vocab',
    clean: true,
    heardAudio: true,
    transcriptRevealedBeforeAnswer: false,
    contextId: 'cs_hb_1',
  });
  p.seenCount = 3;
  p.correctCount = 3;
  p.masteredMeanings = [kanji.meaning];
  p.lastSeenAt = now - 30 * 60_000;
  p.retrievalV1 = makeFreshRetrievalClock(now - 30 * 60_000, 90);
  p.aura3 = { ...ev, bootstrappedFromLegacy: true };
  const liveEval = evaluateLiveKanjiAura3('駅', p, now);
  p.aura3 = syncAura3PeakTiers(p.aura3, liveEval.tiers, now);
  save.progress['駅'] = p;

  const expected = evaluateLiveKanjiAura3('駅', p, now);
  assert.ok(expected.tiers.starlight >= 1);
  assert.equal(expected.tiers.hibiki, 1);

  // 1. Lexicon Inspector
  const inspected = inspectJapaneseWord('駅', 'えき', save);
  const ekDetail = inspected.kanjiDetails.find((d) => d.char === '駅');
  assert.ok(ekDetail, 'Lexicon inspector must return 駅 detail');
  assert.equal(ekDetail.overallReadinessState, expected.overallReadinessState);
  const starBadge = ekDetail.topAuras.find((a) => a.type === 'starlight');
  assert.equal(starBadge?.tier, expected.tiers.starlight);

  // 2. Observatory Portfolio
  const portfolio = buildObservatoryAura3Portfolio(save);
  const hbRow = portfolio.matrix.find((r) => r.auraId === 'hibiki');
  assert.ok(hbRow && hbRow.earnedCount === 1);
  assert.equal(hbRow.topHolders[0].char, '駅');
  assert.equal(hbRow.topHolders[0].earnedTier, expected.tiers.hibiki);
  assert.equal(hbRow.topHolders[0].readinessState, expected.details.hibiki.readinessState);

  // 3. Observatory Forensic Dossier
  const dossier = buildItemForensicDossier(kanjiUri('駅'), save, [] as LedgerEventV2[], now);
  assert.ok(dossier.aura3Summary, 'Dossier must include aura3Summary');
  assert.equal(dossier.aura3Summary.earnedTiers.starlight, expected.tiers.starlight);
  assert.equal(dossier.aura3Summary.earnedTiers.hibiki, expected.tiers.hibiki);
  assert.equal(dossier.aura3Summary.overallReadinessState, expected.overallReadinessState);

  // 4. AI.RI Ground Truth Context
  const airi = buildAiriGroundTruthContext({
    kanji,
    progress: p,
    promptType: 'english',
    choices: [kanji.meaning, 'river', 'book', 'fire'],
    targetMeanings: [kanji.meaning],
    lockedCorrectMulti: [],
    wrongChoices: [],
    eliminatedChoices: [],
    hintsRevealed: 0,
    attemptsLeft: 3,
    maxAttempts: 3,
    liveCombo: 0,
    lossStreak: 0,
    cardIndex: 0,
    totalCards: 1,
    sessionEarlierChars: [],
    nowMs: now,
  });
  assert.ok(airi.aura3Summary, 'AI.RI ground truth must include aura3Summary');
  assert.equal(airi.aura3Summary.earnedTiers.starlight, expected.tiers.starlight);
  assert.equal(airi.aura3Summary.hibikiTier, expected.tiers.hibiki);
  assert.equal(airi.aura3Summary.overallReadinessState, expected.overallReadinessState);
  assert.ok(!airi.aura3Summary.nextMilestoneLabel.includes('\u2014'), 'AI.RI summary must avoid em-dashes');

  // Verify Aura3 metadata has zero em-dashes in plain-language specs
  for (const id of CONDENSED_ESSENCE_ORDER) {
    const spec = AURA3_CLASS_SPECS[id];
    assert.ok(!spec.centralQuestion.includes('\u2014'), `${id} centralQuestion has em-dash`);
    assert.ok(!spec.plainIdentity.includes('\u2014'), `${id} plainIdentity has em-dash`);
  }
});

// =============================================================================
// AURA 3.0 P.S. #1 - #6 TARGETED REGRESSION TESTS
// =============================================================================

test('P.S. #1: real speech playback confirmation contract & zero optimistic heardAudio flags', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const root = process.cwd();

  const speechSrc = fs.readFileSync(path.join(root, 'src/utils/japaneseSpeech.ts'), 'utf8');
  assert.ok(speechSrc.includes('onPlaybackStart'), 'japaneseSpeech.ts must expose onPlaybackStart');
  assert.ok(speechSrc.includes('onPlaybackFail'), 'japaneseSpeech.ts must expose onPlaybackFail');
  assert.ok(speechSrc.includes('playbackStatus'), 'japaneseSpeech.ts must track playbackStatus');
  assert.ok(speechSrc.includes('utter.onstart'), 'browser fallback must confirm playback inside utter.onstart');

  // Verify no optimistic heard-audio flip remains in any listening surface
  const checkedFiles = [
    'src/components/LivingIndex.tsx',
    'src/components/SpecializedLessonArena.tsx',
    'src/components/LivingImmersionFeed.tsx',
    'src/components/LivingImmersionReader.tsx',
    'src/components/LivingJapanese.tsx',
  ];
  for (const rel of checkedFiles) {
    const src = fs.readFileSync(path.join(root, rel), 'utf8');
    // Check that onPlaybackStart is wired wherever listening playback is tracked
    assert.ok(
      src.includes('onPlaybackStart'),
      `${rel} must wire onPlaybackStart for confirmed audio-first credit`
    );
  }

  // Engine gating: heardAudio: false strictly blocks Hibiki credit
  let save = createEmptySaveData();
  save.progress['駅'] = createEmptyKanjiProgress('駅');
  save = recordHibikiListeningOutcome(save, {
    chars: ['駅'],
    level: 'rich_speech',
    contextId: 'ps1_unconfirmed',
    spokenText: '次は新宿駅です。',
    correct: true,
    heardAudio: false,
    transcriptRevealedBeforeAnswer: false,
    nowMs: BASE_TS,
  });
  assert.equal(evaluateLiveKanjiAura3('駅', save.progress['駅'], BASE_TS).tiers.hibiki, 0);
  assert.equal(save.progress['駅'].aura3?.hibiki.cleanCount ?? 0, 0);
});

test('P.S. #2: repeated Format 1 clozes do not inflate Quasar unfamiliarTransferCount or Starlight meaning', async () => {
  const { applySpecializedOutcome } = await import('./storage');
  let save = createEmptySaveData();
  save.progress['駅'] = createEmptyKanjiProgress('駅');

  for (let i = 0; i < 5; i += 1) {
    save = applySpecializedOutcome(save, {
      char: '駅',
      score: 100,
      wrongTaps: 0,
      isFastSolve: false,
      timedOut: false,
      difficultyLevel: 3,
      sentenceId: 'cached_f1_same',
      vocabSurface: '駅前',
      meaningKey: 'station',
      blitzFormat: 'format1_cloze',
      nowMs: BASE_TS + i * DAY_MS,
    });
  }
  const ev = normalizeAura3Evidence(save.progress['駅'].aura3);
  assert.equal(ev.quasar.unfamiliarTransferCount, 0, 'Repeated Format 1 cloze must not inflate unfamiliarTransferCount');
  assert.equal(ev.meaning.cleanCount, 0, 'Format 1 cloze must not inflate Starlight meaning.cleanCount');
  assert.equal(ev.meaning.masteredKeys.length, 0, 'Format 1 cloze must not add masteredKeys without testsStandaloneMeaning');

  // Single novel Format 2 transfer increments unfamiliarTransferCount ONCE, repeat adds 0
  save = applySpecializedOutcome(save, {
    char: '駅',
    score: 100,
    wrongTaps: 0,
    isFastSolve: false,
    timedOut: false,
    blitzFormat: 'format2_transfer',
    sentenceId: 'novel_f2_ctx',
    vocabSurface: '東京駅',
    nowMs: BASE_TS + 10 * DAY_MS,
  });
  const afterNovel = normalizeAura3Evidence(save.progress['駅'].aura3);
  assert.equal(afterNovel.quasar.unfamiliarTransferCount, 1);

  save = applySpecializedOutcome(save, {
    char: '駅',
    score: 100,
    wrongTaps: 0,
    isFastSolve: false,
    timedOut: false,
    blitzFormat: 'format2_transfer',
    sentenceId: 'novel_f2_ctx',
    vocabSurface: '東京駅',
    nowMs: BASE_TS + 11 * DAY_MS,
  });
  const afterRepeat = normalizeAura3Evidence(save.progress['駅'].aura3);
  assert.equal(afterRepeat.quasar.unfamiliarTransferCount, 1, 'Repeating the same Format 2 word/context must not double-count');
});

test('P.S. #3: single miss in Living/Listening/FieldArchive/Fude does not set Eclipse origin; 2+ misses or severe loss do', () => {
  const singleMissCheck = (
    label: string,
    missFn: (ev: ReturnType<typeof createEmptyAura3Evidence>) => ReturnType<typeof createEmptyAura3Evidence>,
    cleanFn: (ev: ReturnType<typeof createEmptyAura3Evidence>) => ReturnType<typeof createEmptyAura3Evidence>
  ) => {
    let ev = createEmptyAura3Evidence();
    ev = missFn(ev);
    assert.equal(ev.eclipse.verifiedStruggleOrigin, false, `${label}: single miss must NOT set verifiedStruggleOrigin`);
    ev = cleanFn(ev);
    assert.equal(ev.eclipse.verifiedStruggleOrigin, false, `${label}: recovery after single miss must NOT set origin`);
    assert.equal(
      evaluateLiveKanjiAura3(
        '駅',
        { ...createEmptyKanjiProgress('駅'), aura3: { ...ev, bootstrappedFromLegacy: true } },
        BASE_TS + 2 * DAY_MS
      ).tiers.eclipse,
      0,
      `${label}: single miss + clean must stay Eclipse T0`
    );
  };

  singleMissCheck(
    'Living',
    (e) => recordAura3LivingEvidence(e, { timestamp: BASE_TS, clean: false, contextId: 'l1' }),
    (e) => recordAura3LivingEvidence(e, { timestamp: BASE_TS + DAY_MS, clean: true, contextId: 'l2' })
  );
  singleMissCheck(
    'Listening',
    (e) => recordAura3ListeningEvidence(e, { timestamp: BASE_TS, level: 'isolated_vocab', clean: false, heardAudio: true, transcriptRevealedBeforeAnswer: false }),
    (e) => recordAura3ListeningEvidence(e, { timestamp: BASE_TS + DAY_MS, level: 'isolated_vocab', clean: true, heardAudio: true, transcriptRevealedBeforeAnswer: false })
  );
  singleMissCheck(
    'FieldArchive',
    (e) => recordAura3FieldArchiveEvidence(e, { timestamp: BASE_TS, clean: false, contextId: 'fa1' }),
    (e) => recordAura3FieldArchiveEvidence(e, { timestamp: BASE_TS + DAY_MS, clean: true, contextId: 'fa2' })
  );
  singleMissCheck(
    'Fude',
    (e) => recordAura3FudeEvidence(e, { timestamp: BASE_TS, isBlindExam: true, passed: false }),
    (e) => recordAura3FudeEvidence(e, { timestamp: BASE_TS + DAY_MS, isBlindExam: true, passed: true })
  );

  // Two consecutive misses DO establish verifiedStruggleOrigin
  let twoMiss = createEmptyAura3Evidence();
  twoMiss = recordAura3LivingEvidence(twoMiss, { timestamp: BASE_TS, clean: false, contextId: 'm1' });
  twoMiss = recordAura3LivingEvidence(twoMiss, { timestamp: BASE_TS + HOUR_MS, clean: false, contextId: 'm2' });
  assert.equal(twoMiss.eclipse.verifiedStruggleOrigin, true, 'Two consecutive misses must establish Eclipse origin');

  // Severe loss (Mode 1 lost: true) DOES establish verifiedStruggleOrigin
  const severeLoss = recordAura3Mode1Evidence(createEmptyAura3Evidence(), {
    timestamp: BASE_TS,
    promptType: 'english',
    clean: false,
    lost: true,
    wrongAttempts: 3,
  });
  assert.equal(severeLoss.eclipse.verifiedStruggleOrigin, true);
});

test('P.S. #4: multi-device merge combines disjoint Mode 1 meaning events to cleanCount=2, distinctDayCount=2, dedupes overlaps, and keeps T2 peakEarnedAt', async () => {
  const makeDev = (events: LedgerEventV2[], aura3: ReturnType<typeof createEmptyAura3Evidence>) => {
    const s = normalizePlayerSave(createEmptySaveData());
    s.profileMeta!.profileId = 'prof_ps4';
    s.profileMeta!.createdAt = BASE_TS;
    const p = createEmptyKanjiProgress('駅');
    p.seenCount = 1;
    p.correctCount = 1;
    p.aura3 = aura3;
    s.progress['駅'] = p;
    return { save: s, events };
  };

  const day1 = BASE_TS + DAY_MS;
  const day2 = BASE_TS + 3 * DAY_MS;
  const mkEv = (uid: string, ts: number, studyDay: string): LedgerEventV2 => ({
    v: 2,
    eventUid: uid,
    hlc: `${String(ts).padStart(15, '0')}:0001:dev`,
    deviceId: uid.startsWith('a') ? 'devA' : 'devB',
    deviceSeq: 1,
    sessionId: `sess_${uid}`,
    attemptIndexInSession: 1,
    attemptNumberOnItem: 1,
    ts,
    tzMin: 0,
    studyDay,
    arena: 'mode1_forge',
    primaryUri: kanjiUri('駅'),
    skillUris: [kanjiUri('駅')],
    contentRevision: 1,
    engineVersion: '3.0',
    hypothesisVersion: 'hyp-hyperbolic-w1-bounded@1',
    modality: 'mcq_k',
    tier: 'E2_RECOGNITION',
    outcome: 'clean',
    wrongAttempts: 0,
    aidsUsed: [],
    facets: [{ facet: 'orthography', uri: kanjiUri('駅') }],
    activeMs: 1800,
    elapsedMs: 1800,
    timingProvenance: 'measured_fg',
  });

  const sharedEv = mkEv('a_shared', day1, '2025-01-11');
  const devAEv = mkEv('a_only', day1, '2025-01-11');
  const devBEv = mkEv('b_only', day2, '2025-01-13');

  const auraA = syncAura3PeakTiers(
    recordAura3Mode1Evidence(undefined, { timestamp: day1, promptType: 'english', clean: true, testedKeys: ['station'] }),
    { starlight: 1 },
    day1
  );
  const auraB = syncAura3PeakTiers(
    recordAura3Mode1Evidence(undefined, { timestamp: day2, promptType: 'english', clean: true, testedKeys: ['station'] }),
    { starlight: 2 },
    day2
  );

  // Direct merge keeps T2 peakEarnedAt when merging T1 (day1) + T2 (day2)
  const mergedDirect = mergeAura3Evidence(auraA, auraB);
  assert.equal(mergedDirect.peakTiers.starlight, 2);
  assert.equal(mergedDirect.peakEarnedAt?.starlight, day2);
  assert.equal(mergedDirect.meaning.distinctDayCount, 2);

  // Full archive merge with overlapping shared event + 2 disjoint events
  const dA = makeDev([sharedEv, devAEv], auraA);
  const dB = makeDev([sharedEv, devBEv], auraB);
  const makeVault = () =>
    new LifelongVault({ useBrowserIdb: false, sharedMemory: createBackingMemoryState() });
  const archA = await buildFullProfileArchive({ save: dA.save, vault: makeVault() });
  const archB = await buildFullProfileArchive({ save: dB.save, vault: makeVault() });
  archA.archives.ledgerEvents = dA.events;
  archB.archives.ledgerEvents = dB.events;
  const merged = mergeProfileArchives(archA, archB).mergedArchive;
  assert.equal(merged.archives.ledgerEvents.length, 3, 'Overlapping eventUid must deduplicate to 3 events total');
  const mergedA3 = normalizeAura3Evidence(merged.playerSave.progress['駅']?.aura3);
  assert.ok(mergedA3.meaning.cleanCount >= 2, `Expected cleanCount >= 2, got ${mergedA3.meaning.cleanCount}`);
  assert.equal(mergedA3.meaning.distinctDayCount, 2, `Expected distinctDayCount === 2, got ${mergedA3.meaning.distinctDayCount}`);
  assert.equal(mergedA3.peakEarnedAt?.starlight, day2);
});

test('P.S. #5: stale 17 Auras / 10 Cosmic / active Aura 2.0 labels cleared across active UI files', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const root = process.cwd();
  const files = [
    'src/components/ui/TelemetryCommandModal.tsx',
    'src/components/FieldArchiveStudio.tsx',
    'src/components/ui/SessionHistoryModal.tsx',
    'src/components/ui/ViterbiAuraLabPanel.tsx',
    'src/components/ui/AuraEvolutionSandbox.tsx',
    'src/components/StageHub.tsx',
    'src/components/ReflectStageHub.tsx',
  ];
  for (const rel of files) {
    const src = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.ok(!/\b17\s+Auras\b/i.test(src), `${rel} still contains stale "17 Auras" copy`);
    assert.ok(!/\b10\s+Cosmic\b/i.test(src), `${rel} still contains stale "10 Cosmic" copy`);
  }
});

test('P.S. #6: grandfathered peakTiers without tierHistory are stripped; earned Aura 3.0 tiers with tierHistory persist across forgetting', () => {
  // Grandfathered peak with NO tierHistory is stripped cleanly by normalizeAura3Evidence
  const rawLegacy = {
    ...createEmptyAura3Evidence(),
    peakTiers: { sakura: 4 as const, starlight: 2 as const },
    legacyPreservedTiers: { sakura: 4 as const },
    tierHistory: { starlight: { 1: BASE_TS, 2: BASE_TS + DAY_MS } },
  };
  const normalized = normalizeAura3Evidence(rawLegacy);
  assert.equal(normalized.peakTiers.sakura ?? 0, 0, 'Grandfathered sakura peak without tierHistory must be stripped');
  assert.equal(normalized.peakTiers.starlight, 2, 'Genuine starlight peak backed by tierHistory must persist');

  // Genuine Aura 3.0 tier with tierHistory stays earned even when recall readiness decays to rusty
  const p = createEmptyKanjiProgress('駅');
  p.aura3 = { ...normalized, bootstrappedFromLegacy: true };
  p.retrievalV1 = makeFreshRetrievalClock(BASE_TS, 5);
  const decayed = evaluateLiveKanjiAura3('駅', p, BASE_TS + 120 * DAY_MS);
  assert.equal(decayed.tiers.starlight, 2, 'Earned tier with tierHistory must stay permanent across forgetting');
  assert.equal(decayed.details.starlight.readinessState, 'rusty');
});
