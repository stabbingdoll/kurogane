// =============================================================================
// KUROGANE - AURA 3.0 HIBIKI (響) LISTENING-FIRST DRILL & EVIDENCE ENGINE
// Pure TypeScript (zero CSS/DOM imports).
// =============================================================================

import { KANJI_BY_CHAR } from '../data/kanjiCatalog';
import { ALL_LEXICON_ENTRIES } from '../data/lexiconIndex';
import type { HibikiListeningLevel } from '../types/aura3';
import type { KanjiProgress, LexiconEntry, PlayerSaveData } from '../types/kanji';
import type {
  EpistemicTier,
  LedgerEventDraft,
  LedgerListeningDiagnostics,
  ResponseModality,
} from '../types/lifelongProfile';
import { cleanReading, katakanaToHiragana } from '../utils/japanese';
import { evaluateLiveKanjiAura3 } from './aura2Engine';
import {
  ensureBootstrappedAura3,
  recordAura3ListeningEvidence,
  syncAura3PeakTiers,
} from './aura3Evidence';
import { computeEngagedActiveMs } from './hlcClock';
import { attachLedgerDrafts } from './learningLedger';
import { boundedStability, recordClock, skillClock } from './retrieval';
import { immersionUri, kanjiUri, wordUri } from './skillUriRegistry';
import type { CognitiveObservation } from './viterbiCognitiveEngine';

const DAY_MS = 86_400_000;
const MAX_VITERBI_HISTORY = 180;
const MIN_DELAYED_DAYS = 0.75; // 18 hours

export interface HibikiListeningChoice {
  id: string;
  word: string;
  reading: string;
  meaning: string;
}

export interface HibikiIsolatedVocabQuestion {
  id: string;
  wordKey: string;
  word: string;
  reading: string;
  meaning: string;
  spokenText: string;
  fallbackText: string;
  kanjiChars: string[];
  targetKanji: string;
  domain: LexiconEntry['domain'];
  choices: HibikiListeningChoice[];
  correctIndex: number;
  choiceCount: number;
}

export interface BuildHibikiIsolatedVocabDrillParams {
  chars: readonly string[];
  progressMap?: Partial<Record<string, KanjiProgress>>;
  count?: number;
  choiceCount?: number;
  rng?: () => number;
}

export interface RecordHibikiListeningOutcomeParams {
  chars: string[];
  level: HibikiListeningLevel;
  contextId: string;
  spokenText: string;
  wordKey?: string;
  correct: boolean;
  heardAudio: boolean;
  transcriptRevealedBeforeAnswer: boolean;
  playbackSpeed?: number;
  elapsedMs?: number;
  choiceCount?: number;
  allowCreateProgress?: boolean;
  nowMs?: number;
}

export interface HibikiOutcomeClassification {
  credited: boolean;
  assisted: boolean;
  failed: boolean;
  epistemicTier: EpistemicTier;
  badgeLabel: string;
  detailText: string;
}

function normalizeKanaKey(raw: string): string {
  return katakanaToHiragana(cleanReading(raw))
    .replace(/[\s・、。？！?!()（）[\]「」『』]/gu, '')
    .trim()
    .toLowerCase();
}

function normalizeMeaningKey(raw: string): string {
  return raw
    .replace(/\u2014/g, ',')
    .replace(/[;・/]+/g, ',')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function sanitizeUiText(raw: string): string {
  return raw.replace(/\u2014/g, ',').replace(/\s+/g, ' ').trim();
}

function shuffleInPlace<T>(items: T[], rng: () => number): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.max(0, Math.min(0.999999, rng())) * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

function createMinimalKanjiProgress(char: string): KanjiProgress {
  return {
    char,
    seenCount: 0,
    correctCount: 0,
    wrongCount: 0,
    skipCount: 0,
    hintUsedCount: 0,
    totalScore: 0,
    bestScore: 0,
    recentScores: [],
    streak: 0,
    lastSeenAt: 0,
    mode2Attempts: 0,
    mode2Correct: 0,
    mode2TotalScore: 0,
    mode2BestScore: 0,
    solvedSentenceIds: [],
    mode3Attempts: 0,
    mode3BestScore: 0,
    mastered: false,
    masteredAt: null,
    consecutiveFailures: 0,
    historicalStrugglePeak: 0,
    specializedCompletions: 0,
    fastSolveCount: 0,
    noAidCleanCount: 0,
    lastStruggleClearedAt: 0,
    kanjiXp: 0,
    masteredMeanings: [],
    typedReadings: [],
    typedWordIds: [],
    forgeTriggerCount: 0,
    forgePerfectEntries: 0,
    lastForgeRound: -10,
    lastForgeAt: 0,
    sameDayRepeatCount: 0,
    lastRepeatDate: '',
    mode2AcquaintedWords: [],
    mode2MasteredWords: [],
    mode2HeroinesPracticed: [],
    mode2HeroinesImproved: [],
    mode2RegistersSolved: [],
    mode2HintlessFirstSolves: 0,
    mode2RedemptionSolves: 0,
    mode2FastFlowSolves: 0,
    mode25Attempts: 0,
    mode25CleanSolves: 0,
    mode2PillarsMastered: [],
  };
}

// Lazy cached lexicon index by kanji character for fast Level 1 drill generation.
let lexiconByKanjiCache: Map<string, LexiconEntry[]> | null = null;
let usableLexiconCache: LexiconEntry[] | null = null;

function getLexiconIndex(): {
  byKanji: Map<string, LexiconEntry[]>;
  allUsable: LexiconEntry[];
} {
  if (lexiconByKanjiCache && usableLexiconCache) {
    return { byKanji: lexiconByKanjiCache, allUsable: usableLexiconCache };
  }
  const byKanji = new Map<string, LexiconEntry[]>();
  const allUsable: LexiconEntry[] = [];
  for (const entry of ALL_LEXICON_ENTRIES) {
    if (!entry.word || !entry.reading || !entry.meaning) continue;
    const kanaKey = normalizeKanaKey(entry.reading);
    if (!kanaKey) continue;
    const validChars = (entry.kanjiChars ?? []).filter((ch) => Boolean(KANJI_BY_CHAR[ch]));
    if (validChars.length === 0) continue;
    allUsable.push(entry);
    for (const ch of validChars) {
      const bucket = byKanji.get(ch);
      if (bucket) bucket.push(entry);
      else byKanji.set(ch, [entry]);
    }
  }
  lexiconByKanjiCache = byKanji;
  usableLexiconCache = allUsable;
  return { byKanji, allUsable };
}

function synthesizeFallbackEntryForKanji(char: string): LexiconEntry | null {
  const k = KANJI_BY_CHAR[char];
  if (!k) return null;
  const rawReading = k.kun[0] ?? k.on[0] ?? '';
  const reading = katakanaToHiragana(cleanReading(rawReading));
  if (!reading || !k.meaning) return null;
  return {
    id: `hibiki_kanji_${char}`,
    word: char,
    reading,
    romaji: '',
    meaning: sanitizeUiText(k.meaning),
    domain: 'daily',
    kanjiChars: [char],
    stages: [k.stage],
  };
}

function toChoice(entry: LexiconEntry): HibikiListeningChoice {
  return {
    id: entry.id,
    word: entry.word,
    reading: katakanaToHiragana(cleanReading(entry.reading)) || entry.reading,
    meaning: sanitizeUiText(entry.meaning),
  };
}

function pickCollisionFreeDistractors(
  target: LexiconEntry,
  preferredPool: readonly LexiconEntry[],
  fallbackPool: readonly LexiconEntry[],
  needed: number,
  rng: () => number
): HibikiListeningChoice[] {
  const usedReadings = new Set<string>([normalizeKanaKey(target.reading)]);
  const usedMeanings = new Set<string>([normalizeMeaningKey(target.meaning)]);
  const usedWords = new Set<string>([target.word]);
  const distractors: HibikiListeningChoice[] = [];

  const tryAddFromPool = (pool: readonly LexiconEntry[], sampleLimit: number) => {
    if (distractors.length >= needed || pool.length === 0) return;
    const len = pool.length;
    const attempts = Math.min(len * 2, sampleLimit);
    const startOffset = Math.floor(Math.max(0, Math.min(0.999999, rng())) * len);

    for (let step = 0; step < attempts && distractors.length < needed; step += 1) {
      const idx =
        step < Math.min(len, 24)
          ? Math.floor(Math.max(0, Math.min(0.999999, rng())) * len)
          : (startOffset + step) % len;
      const cand = pool[idx];
      if (!cand) continue;
      if (usedWords.has(cand.word)) continue;
      const rk = normalizeKanaKey(cand.reading);
      const mk = normalizeMeaningKey(cand.meaning);
      if (!rk || !mk) continue;
      if (usedReadings.has(rk) || usedMeanings.has(mk)) continue;
      usedWords.add(cand.word);
      usedReadings.add(rk);
      usedMeanings.add(mk);
      distractors.push(toChoice(cand));
    }
  };

  // Prioritize same-domain / neighboring vocabulary first, then full catalog.
  const sameDomain = preferredPool.filter((e) => e.domain === target.domain && e.id !== target.id);
  tryAddFromPool(sameDomain, 48);
  tryAddFromPool(preferredPool, 64);
  tryAddFromPool(fallbackPool, 160);

  return distractors;
}

/**
 * Builds collision-free Level 1 (`isolated_vocab`) Hibiki listening-first questions
 * using `ALL_LEXICON_ENTRIES` + `KANJI_BY_CHAR`. Handles narrow-catalog kanji gracefully.
 */
export function buildHibikiIsolatedVocabDrill(
  params: BuildHibikiIsolatedVocabDrillParams
): HibikiIsolatedVocabQuestion[] {
  const rng = params.rng ?? Math.random;
  const targetCount = Math.max(1, Math.min(40, Math.floor(params.count ?? 8)));
  const desiredChoices = Math.max(4, Math.min(6, Math.floor(params.choiceCount ?? 4)));
  const { byKanji, allUsable } = getLexiconIndex();

  const validChars = [...new Set(params.chars.filter((ch) => Boolean(KANJI_BY_CHAR[ch])))];
  const progressMap = params.progressMap ?? {};

  // Sort chars so least-practiced Hibiki isolated_vocab kanji come first.
  const orderedChars = [...validChars].sort((a, b) => {
    const ha = progressMap[a]?.aura3?.hibiki?.isolatedCleanCount ?? 0;
    const hb = progressMap[b]?.aura3?.hibiki?.isolatedCleanCount ?? 0;
    if (ha !== hb) return ha - hb;
    return 0;
  });

  // Fallback to a small core Stage 1 set if caller passed no valid kanji.
  const sourceChars =
    orderedChars.length > 0 ? orderedChars : ['駅', '水', '食', '行', '見', '人', '日', '時'];

  const perCharCandidates = sourceChars
    .map((ch) => {
      const entries = byKanji.get(ch) ?? [];
      if (entries.length > 0) {
        // Favor concise single-kanji and everyday 2-char words over sprawling phrases.
        const sorted = [...entries].sort((a, b) => {
          const scoreA = a.word.length <= 3 ? 0 : a.word.length;
          const scoreB = b.word.length <= 3 ? 0 : b.word.length;
          return scoreA - scoreB || (a.domain === 'daily' ? -1 : 0) - (b.domain === 'daily' ? -1 : 0);
        });
        // Rotate gently within top candidates so repeat sessions feel fresh.
        const topSlice = sorted.slice(0, Math.min(sorted.length, 10));
        const restSlice = sorted.slice(Math.min(sorted.length, 10));
        shuffleInPlace(topSlice, rng);
        return { char: ch, entries: [...topSlice, ...restSlice] };
      }
      const fallback = synthesizeFallbackEntryForKanji(ch);
      return { char: ch, entries: fallback ? [fallback] : [] };
    })
    .filter((row) => row.entries.length > 0);

  if (perCharCandidates.length === 0) return [];

  // Round-robin pick unique target entries across chars so narrow-catalog kanji still contribute.
  const selectedTargets: Array<{ char: string; entry: LexiconEntry }> = [];
  const usedTargetIds = new Set<string>();
  const usedTargetReadings = new Set<string>();

  for (let round = 0; selectedTargets.length < targetCount; round += 1) {
    let addedInRound = false;
    for (const row of perCharCandidates) {
      if (selectedTargets.length >= targetCount) break;
      const entry = row.entries[round];
      if (!entry) continue;
      const rk = normalizeKanaKey(entry.reading);
      if (usedTargetIds.has(entry.id) || (rk && usedTargetReadings.has(rk))) continue;
      usedTargetIds.add(entry.id);
      if (rk) usedTargetReadings.add(rk);
      selectedTargets.push({ char: row.char, entry });
      addedInRound = true;
    }
    if (!addedInRound) break;
  }

  // If still short (e.g. a single narrow-catalog kanji requested for 5 questions), allow other words
  // sharing its stage/domain so the learner gets a complete, collision-free session without repeats.
  if (selectedTargets.length < targetCount && sourceChars.length > 0) {
    const targetStages = new Set(sourceChars.map((c) => KANJI_BY_CHAR[c]?.stage).filter(Boolean));
    const pool = allUsable.filter(
      (e) =>
        !usedTargetIds.has(e.id) &&
        e.word.length <= 3 &&
        (e.stages?.some((st) => targetStages.has(st)) ?? false)
    );
    shuffleInPlace(pool, rng);
    for (const entry of pool) {
      if (selectedTargets.length >= targetCount) break;
      const rk = normalizeKanaKey(entry.reading);
      if (!rk || usedTargetReadings.has(rk)) continue;
      usedTargetIds.add(entry.id);
      usedTargetReadings.add(rk);
      const validKanji = entry.kanjiChars.filter((c) => Boolean(KANJI_BY_CHAR[c]));
      selectedTargets.push({ char: validKanji[0] ?? sourceChars[0], entry });
    }
  }

  // Build distractor pool favoring words from the learner's selected chars plus general lexicon.
  const focusedPool: LexiconEntry[] = [];
  for (const row of perCharCandidates) {
    for (const entry of row.entries.slice(0, 6)) focusedPool.push(entry);
  }

  const questions: HibikiIsolatedVocabQuestion[] = [];
  for (let i = 0; i < selectedTargets.length; i += 1) {
    const { char, entry } = selectedTargets[i];
    const targetChoice = toChoice(entry);
    const distractors = pickCollisionFreeDistractors(
      entry,
      focusedPool,
      allUsable,
      desiredChoices - 1,
      rng
    );
    const choices = shuffleInPlace([targetChoice, ...distractors], rng);
    const correctIndex = Math.max(
      0,
      choices.findIndex((c) => c.id === targetChoice.id)
    );
    const validKanji = [...new Set(entry.kanjiChars.filter((c) => Boolean(KANJI_BY_CHAR[c])))];

    questions.push({
      id: `hibiki_l1_${entry.id}_${i}`,
      wordKey: `${entry.word}·${targetChoice.reading}`,
      word: entry.word,
      reading: targetChoice.reading,
      meaning: targetChoice.meaning,
      spokenText: entry.word,
      fallbackText: targetChoice.reading,
      kanjiChars: validKanji.length > 0 ? validKanji : [char],
      targetKanji: char,
      domain: entry.domain,
      choices,
      correctIndex,
      choiceCount: choices.length,
    });
  }

  return questions;
}

/** Classifies a playback failure code into a clear non-blocking user notice (zero em-dashes). */
export function describeHibikiPlaybackFailure(reason?: string): string {
  switch (reason) {
    case 'browser_tts_suppressed':
      return 'Browser voice playback was blocked or muted. Tap Replay to retry, or reveal the text for assisted practice.';
    case 'browser_tts_unavailable':
    case 'tts_http_and_browser_unavailable':
      return 'No Japanese voice engine is currently available. Check your audio setup or reveal the text for assisted practice.';
    case 'audio_context_unavailable':
    case 'audio_decode_or_start_failed':
      return 'Audio playback could not start on this device. Tap Replay to try again, or reveal the text for assisted practice.';
    default:
      return 'Audio playback did not start. Tap Replay to retry, or reveal the text for assisted practice.';
  }
}

/** Classifies a Hibiki listening attempt cleanly for UI feedback chips. */
export function classifyHibikiListeningOutcome(params: {
  correct: boolean;
  heardAudio: boolean;
  transcriptRevealedBeforeAnswer: boolean;
  level: HibikiListeningLevel;
  elapsedDays?: number;
}): HibikiOutcomeClassification {
  const assisted = !params.heardAudio || params.transcriptRevealedBeforeAnswer;
  const elapsedDays = params.elapsedDays ?? 0;

  if (assisted) {
    return {
      credited: false,
      assisted: true,
      failed: !params.correct,
      epistemicTier: 'E1_SCAFFOLDED',
      badgeLabel: !params.heardAudio
        ? 'Hibiki · No Audio (Uncredited)'
        : 'Hibiki · Text-Assisted (Uncredited)',
      detailText: !params.heardAudio
        ? 'Audio was not played before answering. Logged as E1 assisted practice with zero Hibiki tier credit.'
        : 'Japanese text was revealed before answering. Logged as E1 assisted practice with zero Hibiki tier credit.',
    };
  }

  if (!params.correct) {
    return {
      credited: false,
      assisted: false,
      failed: true,
      epistemicTier: 'E1_SCAFFOLDED',
      badgeLabel: 'Hibiki · Listening Miss',
      detailText: 'Audio-first miss logged honestly for readiness and future recovery. Replay the clip to lock in the sound.',
    };
  }

  const tier: EpistemicTier =
    params.level === 'rich_speech' ||
    (params.level === 'unfamiliar_sentence' && elapsedDays >= MIN_DELAYED_DAYS)
      ? 'E5_FAR_TRANSFER'
      : elapsedDays >= MIN_DELAYED_DAYS
        ? 'E4_DELAYED_RECALL'
        : 'E2_RECOGNITION';

  const levelName =
    params.level === 'isolated_vocab'
      ? 'T1 Isolated Word'
      : params.level === 'short_line'
        ? 'T2 Short Line'
        : params.level === 'unfamiliar_sentence'
          ? 'T3 Spoken Sentence'
          : 'T4 Rich Natural Speech';

  return {
    credited: true,
    assisted: false,
    failed: false,
    epistemicTier: tier,
    badgeLabel: `Hibiki 響 · Audio-First (${levelName})`,
    detailText: `Clean audio-first comprehension verified (${tier}). Credited to your Hibiki listening evidence.`,
  };
}

function modalityForChoiceCount(choiceCount: number): ResponseModality {
  if (choiceCount <= 2) return 'mcq_binary';
  if (choiceCount === 3) return 'mcq_3';
  return 'mcq_k';
}

function paceParMsForLevel(level: HibikiListeningLevel, playbackSpeed: number): number {
  const base =
    level === 'isolated_vocab'
      ? 4200
      : level === 'short_line'
        ? 7500
        : level === 'unfamiliar_sentence'
          ? 12000
          : 16000;
  return Math.max(2500, Math.round(base / Math.max(0.75, Math.min(1.5, playbackSpeed))));
}

/**
 * Records a Hibiki listening-first outcome with strict anti-cheat rules:
 * - Audio playback alone (`E0`) is never credited through this path.
 * - If `!heardAudio || transcriptRevealedBeforeAnswer`: emits `E1_SCAFFOLDED` assisted
 *   ledger draft ONLY, with ZERO independent Hibiki tier or listening-clock credit.
 * - Clean audio-first comprehension (`correct && heardAudio && !transcriptRevealedBeforeAnswer`):
 *   updates `progress[ch].aura3`, `retrievalV1.listening`, Viterbi `'listening'` observation,
 *   and emits canonical `LedgerEventDraft` with `listeningDiagnostics`.
 */
export function recordHibikiListeningOutcome(
  save: PlayerSaveData,
  params: RecordHibikiListeningOutcomeParams
): PlayerSaveData {
  const nowMs = params.nowMs ?? Date.now();
  const playbackSpeed =
    typeof params.playbackSpeed === 'number' && Number.isFinite(params.playbackSpeed)
      ? Math.max(0.75, Math.min(1.5, params.playbackSpeed))
      : 1.0;
  const elapsedMs = Math.max(0, Math.round(params.elapsedMs ?? 0));
  const choiceCount = Math.max(2, Math.floor(params.choiceCount ?? 3));
  const validChars = [...new Set(params.chars.filter((ch) => Boolean(KANJI_BY_CHAR[ch])))];
  const isUnfamiliar =
    params.level === 'unfamiliar_sentence' || params.level === 'rich_speech';
  const parMs = paceParMsForLevel(params.level, playbackSpeed);
  const paceRatio =
    elapsedMs > 0 ? Math.max(0.25, Math.min(3.5, elapsedMs / parMs)) : undefined;

  const antiCheatBlocked = !params.heardAudio || params.transcriptRevealedBeforeAnswer;
  const isClean = params.correct && !antiCheatBlocked;

  let maxElapsedDays = 0;
  const nextProgress: Record<string, KanjiProgress> = { ...save.progress };
  const touchedKanji: string[] = [];

  for (const ch of validChars) {
    const existing = nextProgress[ch];
    if (!existing && !params.allowCreateProgress) continue;

    // STRICT ANTI-CHEAT: assisted/no-audio answers get ZERO Hibiki tier or clock credit.
    if (antiCheatBlocked) continue;

    const prev: KanjiProgress = existing ?? createMinimalKanjiProgress(ch);
    const prevClock = skillClock(prev, 'listening');
    const elapsedDays =
      prevClock && prevClock.tested > 0 && nowMs >= prevClock.tested
        ? Math.max(0, (nowMs - prevClock.tested) / DAY_MS)
        : 0;
    if (elapsedDays > maxElapsedDays) maxElapsedDays = elapsedDays;

    const baseStability = Math.max(0.5, prevClock?.stability ?? 1.0);
    const proposed = isClean
      ? Math.min(365, baseStability * (playbackSpeed >= 1.12 ? 1.55 : 1.42) + 0.5)
      : Math.max(0.5, baseStability * 0.62);
    const nextStability = Number(
      boundedStability(baseStability, proposed, elapsedDays, isClean).toFixed(2)
    );
    const nextClocks = recordClock(prev, 'listening', nowMs, nextStability, true);

    const obs: CognitiveObservation = {
      timestamp: nowMs,
      mode: 'listening',
      responseModality: modalityForChoiceCount(choiceCount),
      correct: isClean,
      wrongAttempts: isClean ? 0 : 1,
      lost: false,
      usedHint: false,
      paceRatio: paceRatio ?? 1.0,
      choiceCount,
      stabilityDaysSnapshot: nextStability,
    };
    const nextHistory = [...(prev.viterbiHistory ?? []), obs].slice(-MAX_VITERBI_HISTORY);

    const baseAura3 = ensureBootstrappedAura3(ch, prev, nowMs);
    const updatedAura3 = recordAura3ListeningEvidence(baseAura3, {
      timestamp: nowMs,
      level: params.level,
      clean: isClean,
      heardAudio: params.heardAudio,
      transcriptRevealedBeforeAnswer: params.transcriptRevealedBeforeAnswer,
      usedHint: false,
      contextId: params.contextId,
      isUnfamiliar,
      paceRatio,
      elapsedDays: elapsedDays > 0 ? elapsedDays : undefined,
    });

    const tempProgress: KanjiProgress = {
      ...prev,
      retrievalV1: nextClocks,
      viterbiHistory: nextHistory,
      aura3: updatedAura3,
    };
    const evaluation = evaluateLiveKanjiAura3(ch, tempProgress, nowMs);
    const syncedAura3 = syncAura3PeakTiers(updatedAura3, evaluation.tiers, nowMs);

    nextProgress[ch] = {
      ...tempProgress,
      aura3: syncedAura3,
    };
    touchedKanji.push(ch);
  }

  const classification = classifyHibikiListeningOutcome({
    correct: params.correct,
    heardAudio: params.heardAudio,
    transcriptRevealedBeforeAnswer: params.transcriptRevealedBeforeAnswer,
    level: params.level,
    elapsedDays: maxElapsedDays,
  });

  const modality = modalityForChoiceCount(choiceCount);
  const engaged = computeEngagedActiveMs({
    rawElapsedMs: elapsedMs,
    modality,
  });

  const primaryUri = params.wordKey
    ? wordUri(params.wordKey)
    : params.level === 'isolated_vocab'
      ? wordUri(params.contextId)
      : immersionUri(params.contextId);

  const kanjiUris = validChars.map((ch) => kanjiUri(ch));
  const aidsUsed: string[] = [];
  if (!params.heardAudio) aidsUsed.push('no_audio');
  if (params.transcriptRevealedBeforeAnswer) aidsUsed.push('transcript');

  const listeningDiagnostics: LedgerListeningDiagnostics = {
    level: params.level,
    heardAudio: params.heardAudio,
    transcriptRevealedBeforeAnswer: params.transcriptRevealedBeforeAnswer,
    playbackSpeed,
    contextId: params.contextId,
    isUnfamiliar,
  };

  const draft: LedgerEventDraft = {
    sessionId: `hibiki_${Math.floor(nowMs / 1_800_000)}`,
    attemptIndexInSession: 1,
    attemptNumberOnItem: 1,
    ts: nowMs,
    arena: params.level === 'isolated_vocab' ? 'living_vocab' : 'living_immersion',
    contentRevision: 1,
    modality,
    choiceSpace: { k: choiceCount },
    tier: classification.epistemicTier,
    outcome: antiCheatBlocked
      ? params.correct
        ? 'assisted'
        : 'failed'
      : isClean
        ? 'clean'
        : 'failed',
    wrongAttempts: params.correct ? 0 : 1,
    aidsUsed,
    primaryUri,
    skillUris: [primaryUri, ...kanjiUris],
    facets: [
      {
        facet: 'comprehension',
        uri: primaryUri,
        elapsedDaysSinceLastTest: maxElapsedDays > 0 ? Number(maxElapsedDays.toFixed(4)) : undefined,
      },
      {
        facet: 'reading',
        uri: primaryUri,
        elapsedDaysSinceLastTest: maxElapsedDays > 0 ? Number(maxElapsedDays.toFixed(4)) : undefined,
      },
    ],
    activeMs: engaged.activeMs,
    elapsedMs,
    parMs,
    timingProvenance: engaged.timingProvenance,
    listeningDiagnostics,
  };

  const nextSave: PlayerSaveData =
    touchedKanji.length > 0 ? { ...save, progress: nextProgress } : { ...save };

  return attachLedgerDrafts(nextSave, draft);
}
