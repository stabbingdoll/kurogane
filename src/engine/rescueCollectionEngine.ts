/**
 * KUROGANE · Lifelong Personal Rescue Sentence Collection & Unlock Engine
 *
 * Pure, immutable CRUD, revision history, player feedback summarization,
 * and strict independent-recall unlock evaluators.
 *
 * CRITICAL PEDAGOGY GUARDRAIL:
 * Saving, editing, restoring revisions, rating feedback, generating, or listening
 * to a sentence NEVER awards recall credit, FSRS progress, Auras, or ledger events.
 */

import type { KanjiEntry, PlayerSaveData } from '../types/kanji';
import type {
  ConstituentKanjiReading,
  KanjiReadingKind,
  RescueFeedbackSummaryForGemini,
  RescueSentenceCollectionV1,
  RescueSentenceFeedback,
  RescueSentenceLength,
  RescueSentenceRecipe,
  RescueSentenceRegister,
  RescueSentenceRevision,
  RescueWorkshopDifficulty,
  SavedRescueSentenceV1,
} from '../types/rescueWorkshop';
import { containsKanji, katakanaToHiragana } from '../utils/japanese';
import { checkRescueSentenceDifficulty } from './rescueDifficulty';

/**
 * Validates that a reading contains ONLY kana (plus standard Japanese punctuation/prolonged marks).
 * Rejects empty strings, kanji, ASCII letters, and digits.
 */
export function isValidPureKanaReading(raw: string): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (containsKanji(trimmed)) return false;
  if (/[A-Za-z0-9]/.test(trimmed)) return false;
  if (!/[\u3040-\u309f\u30a0-\u30ff]/.test(trimmed)) return false;
  // Allow only hiragana, katakana, prolonged mark, iteration marks, spaces, and JP punctuation
  return /^[\u3040-\u309f\u30a0-\u30ffー・ゝゞヽヾ\s、。！？「」『』（）…,.!?~〜]+$/.test(trimmed);
}

/**
 * Locates the playable target vocabulary span inside a Japanese sentence.
 * Supports exact matches AND legitimate Japanese verb/i-adjective inflections
 * (e.g. `待つ` matching `待って`, `待った`, `待ちます`, `待たない`, `待てる`, `待っていた`;
 * `食べる` matching `食べて`, `食べた`, `食べます`; `大きい` matching `大きく`, `大きかった`).
 */
export function findTargetVocabSpanInSentence(
  sentenceJp: string,
  vocabSurface: string,
  targetKanji: string | null,
  isKanaOnly: boolean
): { start: number; end: number; matchedText: string } | null {
  const jp = sentenceJp.trim();
  const vocab = vocabSurface.trim();
  if (!jp || !vocab) return null;

  // For kanji-bearing vocabulary, require the target kanji itself to appear
  if (!isKanaOnly && targetKanji && !vocab.includes(targetKanji)) {
    return null;
  }

  // 1. Exact match first
  const exactIdx = jp.indexOf(vocab);
  if (exactIdx >= 0) {
    return { start: exactIdx, end: exactIdx + vocab.length, matchedText: vocab };
  }

  // 2. Inflection-aware match for verbs / i-adjectives (stem + trailing hiragana okurigana)
  const chars = Array.from(vocab);
  const lastChar = chars[chars.length - 1];
  const isVerbOrAdjEnding = /[うくぐすつぬぶむるい]/.test(lastChar);

  if (!isKanaOnly && isVerbOrAdjEnding && chars.length >= 2) {
    // Extract kanji-containing stem before trailing hiragana okurigana
    let stemEnd = chars.length;
    while (stemEnd > 0 && /[\u3040-\u309f]/.test(chars[stemEnd - 1])) {
      stemEnd -= 1;
    }
    if (stemEnd > 0 && stemEnd < chars.length) {
      const stem = chars.slice(0, stemEnd).join('');
      const okuriPrefix = chars.slice(stemEnd, chars.length - 1).join('');
      // Special case: godan verbs / ichidan verbs / i-adjectives
      const prefix = stem + okuriPrefix;
      if (!targetKanji || prefix.includes(targetKanji)) {
        const searchStart = 0;
        const found = jp.indexOf(prefix, searchStart);
        if (found >= 0) {
          // Consume trailing hiragana conjugation suffix (up to 6 chars, stopping at punctuation/particles)
          let end = found + prefix.length;
          const rest = jp.slice(end);
          const inflMatch = rest.match(/^[\u3040-\u309f]{0,6}/);
          const rawSuffix = inflMatch ? inflMatch[0] : '';
          // Stop before common case particles if they sit directly after the verb base
          const trimmedSuffix = rawSuffix.replace(/[はがをにでへとものや].*$/, '');
          end += trimmedSuffix.length;
          const matchedText = jp.slice(found, end);
          if (!targetKanji || matchedText.includes(targetKanji)) {
            return { start: found, end, matchedText };
          }
        }
      }
    }
  }

  // 3. Kana-only inflected verbs/adjectives (>= 3 chars)
  if (isKanaOnly && isVerbOrAdjEnding && chars.length >= 3) {
    const stem = chars.slice(0, chars.length - 1).join('');
    const found = jp.indexOf(stem);
    if (found >= 0) {
      const rest = jp.slice(found + stem.length);
      const inflMatch = rest.match(/^[\u3040-\u309f]{0,4}/);
      const suffix = (inflMatch ? inflMatch[0] : '').replace(/[はがをにでへとものや].*$/, '');
      const end = found + stem.length + suffix.length;
      return { start: found, end, matchedText: jp.slice(found, end) };
    }
  }

  return null;
}

/** Reject a kanji target that's merely part of a different compound in new generated text. */
export function findGeneratedRescueTargetSpan(sentenceJp: string, recipe: Pick<
  RescueSentenceRecipe, 'vocabSurface' | 'targetKanji' | 'isKanaOnly'
>): ReturnType<typeof findTargetVocabSpanInSentence> {
  const sentence = sentenceJp.trim();
  const span = findTargetVocabSpanInSentence(sentence, recipe.vocabSurface, recipe.targetKanji, recipe.isKanaOnly);
  if (!span || recipe.isKanaOnly) return span;

  const compoundKanji = /[\p{Script=Han}々]/u;
  const previous = Array.from(sentence.slice(0, span.start)).at(-1) ?? '';
  const following = Array.from(sentence.slice(span.end))[0] ?? '';
  if (compoundKanji.test(previous) || (containsKanji(span.matchedText.slice(-1)) && compoundKanji.test(following))) return null;
  return span;
}

export function normalizeWorkshopMeaningKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9faf]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64) || 'primary';
}

export function buildRescueSenseKey(
  targetKanji: string | null,
  vocabSurface: string,
  meaningKey: string
): string {
  const kPart = targetKanji && targetKanji.trim() ? targetKanji.trim() : 'kana';
  const vPart = vocabSurface.trim();
  const mPart = normalizeWorkshopMeaningKey(meaningKey);
  return `${kPart}::${vPart}::${mPart}`;
}

export function createEmptyRescueSentenceCollection(): RescueSentenceCollectionV1 {
  return { schema: 1, items: [] };
}

function clampDiff(n: unknown): RescueWorkshopDifficulty {
  const num = Number(n);
  if (!Number.isFinite(num)) return 2;
  return Math.max(1, Math.min(5, Math.round(num))) as RescueWorkshopDifficulty;
}

function sanitizeCopy(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replaceAll('\u2014', ',').trim().slice(0, maxLen);
}

export function normalizeRescueRecipe(raw: unknown): RescueSentenceRecipe {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const isKanaOnly = Boolean(r.isKanaOnly);
  const targetKanji =
    isKanaOnly || typeof r.targetKanji !== 'string' || !r.targetKanji.trim()
      ? null
      : r.targetKanji.trim().slice(0, 4);
  const vocabSurface = sanitizeCopy(r.vocabSurface, 32);
  const vocabReading = katakanaToHiragana(sanitizeCopy(r.vocabReading, 64));
  const intendedMeaning = sanitizeCopy(r.intendedMeaning, 120);
  const meaningKey = normalizeWorkshopMeaningKey(
    typeof r.meaningKey === 'string' && r.meaningKey.trim()
      ? r.meaningKey
      : intendedMeaning
  );
  const length: RescueSentenceLength =
    r.length === 'short' || r.length === 'long' ? r.length : 'medium';
  const register: RescueSentenceRegister =
    r.register === 'casual' ||
    r.register === 'polite' ||
    r.register === 'formal' ||
    r.register === 'literary'
      ? r.register
      : 'unrestricted';
  const optionalContext = sanitizeCopy(r.optionalContext, 220);

  return {
    targetKanji,
    vocabSurface,
    vocabReading,
    intendedMeaning,
    meaningKey,
    isKanaOnly,
    length,
    difficulty: clampDiff(r.difficulty),
    register,
    optionalContext,
  };
}

function normalizeConstituentReadings(raw: unknown): ConstituentKanjiReading[] {
  if (!Array.isArray(raw)) return [];
  const out: ConstituentKanjiReading[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const it = item as Record<string, unknown>;
    const char = sanitizeCopy(it.char, 4);
    const reading = katakanaToHiragana(sanitizeCopy(it.reading, 24));
    if (!char || !reading) continue;
    const readingType: KanjiReadingKind =
      it.readingType === 'on' || it.readingType === 'kun' || it.readingType === 'irregular'
        ? it.readingType
        : 'irregular';
    out.push({
      char,
      reading,
      readingType,
      ...(typeof it.verifiedInWord === 'boolean' ? { verifiedInWord: it.verifiedInWord } : {}),
      ...(it.isWholeWordIrregular === true ? { isWholeWordIrregular: true } : {}),
    });
  }
  return out.slice(0, 12);
}

function normalizeRevisions(raw: unknown): RescueSentenceRevision[] {
  if (!Array.isArray(raw)) return [];
  const out: RescueSentenceRevision[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const it = item as Record<string, unknown>;
    const editedAt =
      typeof it.editedAt === 'number' && Number.isFinite(it.editedAt) ? it.editedAt : 0;
    const field: RescueSentenceRevision['field'] =
      it.field === 'jp' || it.field === 'en' || it.field === 'both' ? it.field : 'both';
    out.push({
      editedAt,
      field,
      prevJapanese: sanitizeCopy(it.prevJapanese, 200),
      prevHiragana: sanitizeCopy(it.prevHiragana, 320),
      prevEnglish: sanitizeCopy(it.prevEnglish, 320),
      ...(typeof it.note === 'string' && it.note.trim() ? { note: sanitizeCopy(it.note, 160) } : {}),
    });
  }
  return out.slice(-30);
}

function normalizeFeedback(raw: unknown): RescueSentenceFeedback | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const f = raw as Record<string, unknown>;
  const naturalness =
    f.naturalness === 'natural' ||
    f.naturalness === 'slightly_stiff' ||
    f.naturalness === 'unnatural'
      ? f.naturalness
      : undefined;
  const translationAccuracy =
    f.translationAccuracy === 'accurate' ||
    f.translationAccuracy === 'minor_nuance' ||
    f.translationAccuracy === 'inaccurate'
      ? f.translationAccuracy
      : undefined;
  const perceivedDifficulty =
    typeof f.perceivedDifficulty === 'number' && Number.isFinite(f.perceivedDifficulty)
      ? clampDiff(f.perceivedDifficulty)
      : undefined;
  const comment =
    typeof f.comment === 'string' && f.comment.trim()
      ? sanitizeCopy(f.comment, 320)
      : undefined;
  const updatedAt =
    typeof f.updatedAt === 'number' && Number.isFinite(f.updatedAt) ? f.updatedAt : Date.now();
  if (!naturalness && !translationAccuracy && !perceivedDifficulty && !comment) return undefined;
  return {
    ...(perceivedDifficulty ? { perceivedDifficulty } : {}),
    ...(naturalness ? { naturalness } : {}),
    ...(translationAccuracy ? { translationAccuracy } : {}),
    ...(comment ? { comment } : {}),
    updatedAt,
  };
}

export function normalizeSavedRescueSentence(raw: unknown): SavedRescueSentenceV1 | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = sanitizeCopy(r.id, 120);
  const sentenceJp = sanitizeCopy(r.sentenceJp, 200);
  const english = sanitizeCopy(r.english, 320);
  if (!id || !sentenceJp || !english) return null;

  const recipe = normalizeRescueRecipe(r.recipe ?? {
    targetKanji: r.targetKanji,
    vocabSurface: r.vocabSurface,
    vocabReading: r.vocabReading,
    intendedMeaning: r.intendedMeaning,
    meaningKey: r.meaningKey,
    isKanaOnly: r.isKanaOnly,
    difficulty: r.difficulty,
  });
  const meaningKey = recipe.meaningKey;
  const senseKey =
    typeof r.senseKey === 'string' && r.senseKey.trim()
      ? r.senseKey.trim()
      : buildRescueSenseKey(recipe.targetKanji, recipe.vocabSurface, meaningKey);

  const rs = (r.recallStats && typeof r.recallStats === 'object'
    ? r.recallStats
    : {}) as Record<string, unknown>;
  const nonNegInt = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;

  const createdAt =
    typeof r.createdAt === 'number' && Number.isFinite(r.createdAt) ? r.createdAt : Date.now();
  const updatedAt =
    typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt) ? r.updatedAt : createdAt;

  const usageLabels = Array.isArray(r.usageLabels)
    ? Array.from(
        new Set(
          r.usageLabels
            .map((l) => sanitizeCopy(l, 40))
            .filter(Boolean)
        )
      ).slice(0, 6)
    : [];

  const distractorReadings = Array.isArray(r.distractorReadings)
    ? Array.from(
        new Set(
          r.distractorReadings
            .map((d) => katakanaToHiragana(sanitizeCopy(d, 48)))
            .filter((d) => Boolean(d) && d !== recipe.vocabReading)
        )
      ).slice(0, 8)
    : [];

  const feedback = normalizeFeedback(r.feedback);

  return {
    id,
    senseKey,
    targetKanji: recipe.targetKanji,
    vocabSurface: recipe.vocabSurface,
    vocabReading: recipe.vocabReading,
    isKanaOnly: recipe.isKanaOnly,
    intendedMeaning: recipe.intendedMeaning,
    meaningKey,
    difficulty: clampDiff(r.difficulty ?? recipe.difficulty),
    recipe,
    sentenceJp,
    fullHiragana: katakanaToHiragana(sanitizeCopy(r.fullHiragana, 320)),
    english,
    contextNote: sanitizeCopy(r.contextNote, 240),
    usageLabels,
    constituentReadings: normalizeConstituentReadings(r.constituentReadings),
    distractorReadings,
    ...(typeof r.grammarNote === 'string' && r.grammarNote.trim()
      ? { grammarNote: sanitizeCopy(r.grammarNote, 260) }
      : {}),
    ...(r.refinementApplied === 'simpler' || r.refinementApplied === 'harder'
      ? { refinementApplied: r.refinementApplied }
      : {}),
    ...(typeof r.modelLabel === 'string' && r.modelLabel.trim()
      ? { modelLabel: sanitizeCopy(r.modelLabel, 64) }
      : {}),
    revisions: normalizeRevisions(r.revisions),
    ...(feedback ? { feedback } : {}),
    recallStats: {
      clozePasses: nonNegInt(rs.clozePasses),
      clozeFails: nonNegInt(rs.clozeFails),
      transferPasses: nonNegInt(rs.transferPasses),
      transferFails: nonNegInt(rs.transferFails),
      readingPasses: nonNegInt(rs.readingPasses),
      readingFails: nonNegInt(rs.readingFails),
      ...(nonNegInt(rs.recoveredPasses) > 0 ? { recoveredPasses: nonNegInt(rs.recoveredPasses) } : {}),
      ...(typeof rs.lastIndependentlyRecalledAt === 'number' &&
      Number.isFinite(rs.lastIndependentlyRecalledAt) &&
      rs.lastIndependentlyRecalledAt > 0
        ? { lastIndependentlyRecalledAt: rs.lastIndependentlyRecalledAt }
        : {}),
    },
    createdAt,
    updatedAt,
    ...(typeof r.deletedAt === 'number' && Number.isFinite(r.deletedAt) && r.deletedAt > 0
      ? { deletedAt: r.deletedAt }
      : {}),
  };
}

export function normalizeRescueSentenceCollection(
  raw: unknown
): RescueSentenceCollectionV1 {
  if (!raw || typeof raw !== 'object') return createEmptyRescueSentenceCollection();
  const r = raw as Record<string, unknown>;
  const list = Array.isArray(r.items) ? r.items : [];
  const byId = new Map<string, SavedRescueSentenceV1>();
  for (const item of list) {
    const norm = normalizeSavedRescueSentence(item);
    if (!norm) continue;
    const prev = byId.get(norm.id);
    if (!prev || norm.updatedAt >= prev.updatedAt) {
      byId.set(norm.id, norm);
    }
  }
  const items = Array.from(byId.values()).sort((a, b) => b.createdAt - a.createdAt);
  return { schema: 1, items };
}

export interface SaveRescueSentenceInput {
  id?: string;
  recipe: RescueSentenceRecipe;
  sentenceJp: string;
  fullHiragana: string;
  english: string;
  contextNote: string;
  usageLabels?: string[];
  constituentReadings?: ConstituentKanjiReading[];
  distractorReadings?: string[];
  grammarNote?: string;
  refinementApplied?: 'simpler' | 'harder';
  modelLabel?: string;
}

/**
 * Saves a generated sentence variant into the durable personal collection.
 * Zero passive mastery credit: NEVER modifies save.progress, save.ledger, or recallStats.
 */
export function saveRescueSentenceVariant(
  save: PlayerSaveData,
  input: SaveRescueSentenceInput,
  nowMs: number = Date.now()
): { save: PlayerSaveData; saved: SavedRescueSentenceV1 } {
  const collection = save.rescueSentences ?? createEmptyRescueSentenceCollection();
  const recipe = normalizeRescueRecipe(input.recipe);
  const senseKey = buildRescueSenseKey(
    recipe.targetKanji,
    recipe.vocabSurface,
    recipe.meaningKey
  );
  const id =
    input.id && input.id.trim()
      ? input.id.trim()
      : `rs_${nowMs.toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

  const cleanJp = sanitizeCopy(input.sentenceJp, 200);
  const cleanEn = sanitizeCopy(input.english, 320);

  // Duplicate text can belong to a different locked recipe and remain independently selectable.
  const existing = collection.items.find(
    (it) =>
      !it.deletedAt &&
      matchesLockedRecipe(it, recipe) &&
      it.sentenceJp === cleanJp &&
      it.english === cleanEn
  );
  if (existing) {
    return { save, saved: existing };
  }

  // This guard applies to new generated variants. Existing saved profiles and
  // their revisions still normalize and restore through their own paths.
  const span = findGeneratedRescueTargetSpan(cleanJp, recipe);
  if (!span) throw new Error(`Sentence must retain 「${recipe.vocabSurface}」.`);
  const difficultyError = checkRescueSentenceDifficulty(cleanJp, span, recipe);
  if (difficultyError) throw new Error(difficultyError);

  const record: SavedRescueSentenceV1 = {
    id,
    senseKey,
    targetKanji: recipe.targetKanji,
    vocabSurface: recipe.vocabSurface,
    vocabReading: recipe.vocabReading,
    isKanaOnly: recipe.isKanaOnly,
    intendedMeaning: recipe.intendedMeaning,
    meaningKey: recipe.meaningKey,
    difficulty: recipe.difficulty,
    recipe,
    sentenceJp: cleanJp,
    fullHiragana: katakanaToHiragana(sanitizeCopy(input.fullHiragana, 320)),
    english: cleanEn,
    contextNote: sanitizeCopy(input.contextNote, 240),
    usageLabels: Array.from(
      new Set((input.usageLabels ?? []).map((l) => sanitizeCopy(l, 40)).filter(Boolean))
    ).slice(0, 6),
    constituentReadings: normalizeConstituentReadings(input.constituentReadings),
    distractorReadings: Array.from(
      new Set(
        (input.distractorReadings ?? [])
          .map((d) => katakanaToHiragana(sanitizeCopy(d, 48)))
          .filter((d) => Boolean(d) && d !== recipe.vocabReading)
      )
    ).slice(0, 8),
    ...(input.grammarNote ? { grammarNote: sanitizeCopy(input.grammarNote, 260) } : {}),
    ...(input.refinementApplied ? { refinementApplied: input.refinementApplied } : {}),
    ...(input.modelLabel ? { modelLabel: sanitizeCopy(input.modelLabel, 64) } : {}),
    revisions: [],
    recallStats: {
      clozePasses: 0,
      clozeFails: 0,
      transferPasses: 0,
      transferFails: 0,
      readingPasses: 0,
      readingFails: 0,
    },
    createdAt: nowMs,
    updatedAt: nowMs,
  };

  return {
    save: {
      ...save,
      rescueSentences: {
        schema: 1,
        items: [record, ...collection.items],
      },
    },
    saved: record,
  };
}

export function validateRescueSentenceEdit(
  current: SavedRescueSentenceV1,
  patch: { sentenceJp?: string; fullHiragana?: string; english?: string }
): { ok: boolean; error?: string; nextJp: string; nextHira: string; nextEn: string } {
  const nextJp =
    patch.sentenceJp !== undefined ? sanitizeCopy(patch.sentenceJp, 200) : current.sentenceJp;
  const nextHira =
    patch.fullHiragana !== undefined
      ? katakanaToHiragana(sanitizeCopy(patch.fullHiragana, 320))
      : current.fullHiragana;
  const nextEn =
    patch.english !== undefined ? sanitizeCopy(patch.english, 320) : current.english;

  if (!nextJp) return { ok: false, error: 'Japanese sentence cannot be empty.', nextJp, nextHira, nextEn };
  if (!nextEn) return { ok: false, error: 'English translation cannot be empty.', nextJp, nextHira, nextEn };

  if (nextHira && !isValidPureKanaReading(nextHira)) {
    return {
      ok: false,
      error: 'Pure hiragana reading cannot contain kanji, letters, or numbers.',
      nextJp,
      nextHira,
      nextEn,
    };
  }

  const span = findTargetVocabSpanInSentence(
    nextJp,
    current.vocabSurface,
    current.targetKanji,
    current.isKanaOnly
  );
  if (!span) {
    return {
      ok: false,
      error: `Edited sentence must keep 「${current.vocabSurface}」 (or a valid inflected form) so it stays playable.`,
      nextJp,
      nextHira,
      nextEn,
    };
  }

  if (!current.isKanaOnly && current.targetKanji && !nextJp.includes(current.targetKanji)) {
    return {
      ok: false,
      error: `Edited sentence must keep the target kanji 「${current.targetKanji}」.`,
      nextJp,
      nextHira,
      nextEn,
    };
  }

  return { ok: true, nextJp, nextHira, nextEn };
}

/**
 * Validated manual edit helper returning `{ ok, save, error }` for inline Workshop UX.
 */
export function validateAndEditRescueSentenceVariant(
  save: PlayerSaveData,
  sentenceId: string,
  patch: {
    sentenceJp?: string;
    fullHiragana?: string;
    english?: string;
    note?: string;
  },
  nowMs: number = Date.now()
): { ok: boolean; save: PlayerSaveData; error?: string } {
  const collection = save.rescueSentences;
  if (!collection) return { ok: false, save, error: 'No saved sentence collection found.' };
  const idx = collection.items.findIndex((it) => it.id === sentenceId && !it.deletedAt);
  if (idx < 0) return { ok: false, save, error: 'Sentence not found.' };

  const current = collection.items[idx];
  const check = validateRescueSentenceEdit(current, patch);
  if (!check.ok) return { ok: false, save, error: check.error };

  const jpChanged = check.nextJp !== current.sentenceJp || check.nextHira !== current.fullHiragana;
  const enChanged = check.nextEn !== current.english;
  if (!jpChanged && !enChanged) return { ok: true, save };

  const revision: RescueSentenceRevision = {
    editedAt: nowMs,
    field: jpChanged && enChanged ? 'both' : jpChanged ? 'jp' : 'en',
    prevJapanese: current.sentenceJp,
    prevHiragana: current.fullHiragana,
    prevEnglish: current.english,
    ...(patch.note ? { note: sanitizeCopy(patch.note, 160) } : {}),
  };

  const updated: SavedRescueSentenceV1 = {
    ...current,
    sentenceJp: check.nextJp,
    fullHiragana: check.nextHira,
    english: check.nextEn,
    revisions: [...current.revisions, revision].slice(-30),
    updatedAt: nowMs,
  };

  const items = [...collection.items];
  items[idx] = updated;
  return { ok: true, save: { ...save, rescueSentences: { schema: 1, items } } };
}

/**
 * Manually edits Japanese and/or English independently while preserving the previous version
 * on `revisions[]`. Rejects edits that break playability or contain non-kana readings.
 */
export function editRescueSentenceVariant(
  save: PlayerSaveData,
  sentenceId: string,
  patch: {
    sentenceJp?: string;
    fullHiragana?: string;
    english?: string;
    note?: string;
  },
  nowMs: number = Date.now()
): PlayerSaveData {
  return validateAndEditRescueSentenceVariant(save, sentenceId, patch, nowMs).save;
}

/**
 * Restores a preserved previous revision while pushing the current version onto `revisions[]`
 * so no edit is ever lost.
 */
export function restoreRescueSentenceRevision(
  save: PlayerSaveData,
  sentenceId: string,
  revisionIndex: number,
  nowMs: number = Date.now()
): PlayerSaveData {
  const collection = save.rescueSentences;
  if (!collection) return save;
  const idx = collection.items.findIndex((it) => it.id === sentenceId && !it.deletedAt);
  if (idx < 0) return save;
  const current = collection.items[idx];
  const targetRev = current.revisions[revisionIndex];
  if (!targetRev) return save;

  return editRescueSentenceVariant(
    save,
    sentenceId,
    {
      sentenceJp: targetRev.prevJapanese,
      fullHiragana: targetRev.prevHiragana,
      english: targetRev.prevEnglish,
      note: 'Restored previous revision',
    },
    nowMs
  );
}

/**
 * Updates per-sentence player feedback (perceived difficulty, naturalness,
 * English translation accuracy, optional comment). Never mutates recipe.difficulty.
 */
export function updateRescueSentenceFeedback(
  save: PlayerSaveData,
  sentenceId: string,
  feedbackPatch: Omit<RescueSentenceFeedback, 'updatedAt'>,
  nowMs: number = Date.now()
): PlayerSaveData {
  const collection = save.rescueSentences;
  if (!collection) return save;
  const idx = collection.items.findIndex((it) => it.id === sentenceId && !it.deletedAt);
  if (idx < 0) return save;

  const current = collection.items[idx];
  const merged = normalizeFeedback({
    ...(current.feedback ?? {}),
    ...feedbackPatch,
    updatedAt: nowMs,
  });

  const items = [...collection.items];
  items[idx] = {
    ...current,
    ...(merged ? { feedback: merged } : { feedback: undefined }),
    updatedAt: nowMs,
  };
  return { ...save, rescueSentences: { schema: 1, items } };
}

export function deleteRescueSentenceVariant(
  save: PlayerSaveData,
  sentenceId: string,
  nowMs: number = Date.now()
): PlayerSaveData {
  const collection = save.rescueSentences;
  if (!collection) return save;
  const idx = collection.items.findIndex((it) => it.id === sentenceId && !it.deletedAt);
  if (idx < 0) return save;

  const items = [...collection.items];
  items[idx] = {
    ...items[idx],
    deletedAt: nowMs,
    updatedAt: nowMs,
  };
  return { ...save, rescueSentences: { schema: 1, items } };
}

/**
 * Strict recipe fidelity matcher used to separate eligible Blitz content from browsing.
 * Enforces exact senseKey, difficulty, length, register, and optionalContext!
 */
export function matchesLockedRecipe(
  item: SavedRescueSentenceV1,
  recipe: RescueSentenceRecipe
): boolean {
  const expectedSense = buildRescueSenseKey(
    recipe.targetKanji,
    recipe.vocabSurface,
    recipe.meaningKey
  );
  if (item.senseKey !== expectedSense || item.vocabReading !== recipe.vocabReading ||
      item.isKanaOnly !== recipe.isKanaOnly || item.targetKanji !== recipe.targetKanji ||
      item.vocabSurface !== recipe.vocabSurface) return false;
  if (item.difficulty !== recipe.difficulty) return false;
  if (item.recipe.length !== recipe.length) return false;
  if (item.recipe.register !== recipe.register) return false;
  const itemCtx = (item.recipe.optionalContext || '').trim().toLowerCase();
  const reqCtx = (recipe.optionalContext || '').trim().toLowerCase();
  if (itemCtx !== reqCtx) return false;
  return true;
}

/**
 * Returns non-deleted saved sentences strictly eligible for Blitz under the locked recipe
 * (exact senseKey, difficulty, length, register, optionalContext, AND playable target span).
 */
export function findEligibleBlitzSentences(
  save: PlayerSaveData,
  recipe: RescueSentenceRecipe
): SavedRescueSentenceV1[] {
  const collection = save.rescueSentences;
  if (!collection) return [];
  return collection.items
    .filter((it) => {
      if (it.deletedAt) return false;
      if (!matchesLockedRecipe(it, recipe)) return false;
      return (
        findTargetVocabSpanInSentence(
          it.sentenceJp,
          it.vocabSurface,
          it.targetKanji,
          it.isKanaOnly
        ) !== null
      );
    })
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

/**
 * Returns non-deleted saved sentences matching the exact recipe senseKey (for collection browsing).
 */
export function findMatchingSavedSentences(
  save: PlayerSaveData,
  recipe: Pick<RescueSentenceRecipe, 'targetKanji' | 'vocabSurface' | 'meaningKey' | 'difficulty'>,
  options?: { includeAllDifficulties?: boolean }
): SavedRescueSentenceV1[] {
  const collection = save.rescueSentences;
  if (!collection) return [];
  const senseKey = buildRescueSenseKey(
    recipe.targetKanji,
    recipe.vocabSurface,
    recipe.meaningKey
  );
  return collection.items
    .filter((it) => {
      if (it.deletedAt) return false;
      if (it.senseKey !== senseKey) return false;
      if (options?.includeAllDifficulties) return true;
      return it.difficulty === recipe.difficulty;
    })
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

/**
 * Returns all non-deleted saved sentences where `targetKanji` appears INSIDE `vocabSurface`
 * (NEVER merely elsewhere in the sentence!) and `vocabSurface` differs from `excludeVocabSurface`.
 * When `recipeFilter` is provided, also enforces locked difficulty, length, register, and context.
 */
export function findTransferSavedSentencesForKanji(
  save: PlayerSaveData,
  targetKanji: string,
  excludeVocabSurface?: string,
  recipeFilter?: Pick<RescueSentenceRecipe, 'difficulty' | 'length' | 'register' | 'optionalContext'>
): SavedRescueSentenceV1[] {
  const collection = save.rescueSentences;
  if (!collection || !targetKanji) return [];
  const excluded = (excludeVocabSurface ?? '').trim();
  return collection.items
    .filter((it) => {
      if (it.deletedAt || it.isKanaOnly) return false;
      // CRITICAL INTEGRITY: targetKanji MUST occur inside the actual transfer vocabulary!
      if (!it.vocabSurface.includes(targetKanji)) return false;
      if (excluded && it.vocabSurface === excluded) return false;
      if (recipeFilter) {
        if (it.difficulty !== recipeFilter.difficulty) return false;
        if (it.recipe.length !== recipeFilter.length) return false;
        if (it.recipe.register !== recipeFilter.register) return false;
        const itemCtx = (it.recipe.optionalContext || '').trim().toLowerCase();
        const reqCtx = (recipeFilter.optionalContext || '').trim().toLowerCase();
        if (itemCtx !== reqCtx) return false;
      }
      return (
        findTargetVocabSpanInSentence(it.sentenceJp, it.vocabSurface, targetKanji, false) !== null
      );
    })
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

/**
 * Collects ALL kanji permanently accessible in the Rescue Workshop:
 * struggling queue kanji UNION every kanji with saved sentences or Rescue history.
 * Rescuing a kanji cleanly NEVER removes its lifelong saved library from the Workshop!
 */
export function collectWorkshopAccessibleKanji(
  save: PlayerSaveData,
  flaggedKanji: KanjiEntry[],
  allKanji: KanjiEntry[]
): {
  flagged: KanjiEntry[];
  savedLibrary: KanjiEntry[];
  combined: KanjiEntry[];
  savedCountByChar: Record<string, number>;
} {
  const byChar = new Map(allKanji.map((k) => [k.char, k]));
  const flaggedSet = new Set(flaggedKanji.map((k) => k.char));
  const savedCountByChar: Record<string, number> = {};

  for (const item of save.rescueSentences?.items ?? []) {
    if (item.deletedAt || item.isKanaOnly || !item.targetKanji) continue;
    savedCountByChar[item.targetKanji] = (savedCountByChar[item.targetKanji] ?? 0) + 1;
  }

  const savedChars = new Set<string>(Object.keys(savedCountByChar));
  for (const ch of Object.keys(save.rescueHistory ?? {})) {
    if (byChar.has(ch)) savedChars.add(ch);
  }

  const savedLibrary: KanjiEntry[] = [];
  for (const ch of savedChars) {
    const entry = byChar.get(ch);
    if (entry) savedLibrary.push(entry);
  }
  savedLibrary.sort((a, b) => (savedCountByChar[b.char] ?? 0) - (savedCountByChar[a.char] ?? 0));

  const combined: KanjiEntry[] = [...flaggedKanji];
  for (const entry of savedLibrary) {
    if (!flaggedSet.has(entry.char)) combined.push(entry);
  }

  return { flagged: flaggedKanji, savedLibrary, combined, savedCountByChar };
}

/**
 * Returns distinct saved kana-only vocabulary senses so they remain accessible after reload.
 */
export function collectSavedKanaVocab(
  save: PlayerSaveData
): Array<{ vocabSurface: string; vocabReading: string; intendedMeaning: string; count: number }> {
  const map = new Map<
    string,
    { vocabSurface: string; vocabReading: string; intendedMeaning: string; count: number }
  >();
  for (const item of save.rescueSentences?.items ?? []) {
    if (item.deletedAt || !item.isKanaOnly) continue;
    const prev = map.get(item.senseKey);
    if (prev) {
      prev.count += 1;
    } else {
      map.set(item.senseKey, {
        vocabSurface: item.vocabSurface,
        vocabReading: item.vocabReading,
        intendedMeaning: item.intendedMeaning,
        count: 1,
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => b.count - a.count);
}

/**
 * Builds an advisory-only feedback summary from recent player ratings so future Gemini
 * generations feel tuned to the learner WITHOUT overriding their chosen difficulty or
 * treating subjective player ratings as objective linguistic truth.
 */
export function summarizeFeedbackForGemini(
  save: PlayerSaveData,
  recipe: RescueSentenceRecipe
): RescueFeedbackSummaryForGemini | undefined {
  const collection = save.rescueSentences;
  if (!collection) return undefined;

  const rated = collection.items
    .filter((it) => !it.deletedAt && it.feedback)
    .sort((a, b) => (b.feedback?.updatedAt ?? 0) - (a.feedback?.updatedAt ?? 0))
    .slice(0, 12);

  if (rated.length === 0) return undefined;

  const diffDeltas: number[] = [];
  const perceivedValues: number[] = [];
  const naturalnessIssues: string[] = [];
  const translationNotes: string[] = [];
  const playerComments: string[] = [];

  for (const item of rated) {
    const f = item.feedback!;
    if (f.perceivedDifficulty) {
      perceivedValues.push(f.perceivedDifficulty);
      diffDeltas.push(f.perceivedDifficulty - item.difficulty);
    }
    if (f.naturalness === 'slightly_stiff' || f.naturalness === 'unnatural') {
      naturalnessIssues.push(
        `Previously flagged "${item.sentenceJp}" as ${f.naturalness.replace('_', ' ')}`
      );
    }
    if (f.translationAccuracy === 'minor_nuance' || f.translationAccuracy === 'inaccurate') {
      translationNotes.push(
        `Previously flagged English for "${item.sentenceJp}" as ${f.translationAccuracy.replace('_', ' ')}`
      );
    }
    if (f.comment && f.comment.trim()) {
      playerComments.push(f.comment.trim());
    }
  }

  const avgPerceivedDifficulty =
    perceivedValues.length > 0
      ? Number(
          (
            perceivedValues.reduce((s, v) => s + v, 0) / perceivedValues.length
          ).toFixed(2)
        )
      : undefined;
  const avgDelta =
    diffDeltas.length > 0
      ? diffDeltas.reduce((s, v) => s + v, 0) / diffDeltas.length
      : 0;

  const perceivedBias: RescueFeedbackSummaryForGemini['perceivedBias'] =
    diffDeltas.length === 0
      ? undefined
      : avgDelta >= 0.75
        ? 'harder_than_requested'
        : avgDelta <= -0.75
          ? 'easier_than_requested'
          : 'about_right';

  // Prioritise any feedback matching the exact current sense
  const senseKey = buildRescueSenseKey(
    recipe.targetKanji,
    recipe.vocabSurface,
    recipe.meaningKey
  );
  const senseComments = rated
    .filter((it) => it.senseKey === senseKey && it.feedback?.comment)
    .map((it) => it.feedback!.comment!.trim());

  return {
    sampleCount: rated.length,
    ...(avgPerceivedDifficulty !== undefined ? { avgPerceivedDifficulty } : {}),
    ...(perceivedBias ? { perceivedBias } : {}),
    naturalnessIssues: naturalnessIssues.slice(0, 4),
    translationNotes: translationNotes.slice(0, 4),
    playerComments: Array.from(new Set([...senseComments, ...playerComments])).slice(0, 4),
    advisoryOnly: true,
  };
}

// =============================================================================
// FORMAT UNLOCK EVALUATORS (STRICTLY INDEPENDENT RECALL ONLY)
// =============================================================================

export interface Format2TransferUnlockStatus {
  unlocked: boolean;
  distinctRecalledCount: number;
  requiredCount: number;
  availableTransferCachedCount: number;
  totalTransferCachedCount: number;
  reason: string;
}

export function evaluateFormat2TransferUnlock(
  save: PlayerSaveData,
  targetKanji: string | null,
  excludeVocabSurface?: string,
  recipeFilter?: Pick<RescueSentenceRecipe, 'difficulty' | 'length' | 'register' | 'optionalContext'>
): Format2TransferUnlockStatus {
  const requiredCount = 2;
  if (!targetKanji) {
    return {
      unlocked: false,
      distinctRecalledCount: 0,
      requiredCount,
      availableTransferCachedCount: 0,
      totalTransferCachedCount: 0,
      reason: 'Contextual Transfer applies to kanji-bearing vocabulary.',
    };
  }

  const recalledIds = new Set<string>(
    save.rescueHistory?.[targetKanji]?.independentlyRecalledSentenceIds ?? []
  );
  for (const item of save.rescueSentences?.items ?? []) {
    if (item.deletedAt || item.isKanaOnly) continue;
    // Recall here belongs to the kanji the sentence was saved and practised for.
    if (item.targetKanji !== targetKanji) continue;
    if (item.recallStats.clozePasses >= 1) {
      recalledIds.add(item.id);
    }
  }

  const distinctRecalledCount = recalledIds.size;
  const availableTransferCachedCount = findTransferSavedSentencesForKanji(
    save,
    targetKanji,
    excludeVocabSurface,
    recipeFilter
  ).length;
  const totalTransferCachedCount = findTransferSavedSentencesForKanji(
    save,
    targetKanji,
    excludeVocabSurface
  ).length;
  const unlocked = distinctRecalledCount >= requiredCount;

  return {
    unlocked,
    distinctRecalledCount,
    requiredCount,
    availableTransferCachedCount,
    totalTransferCachedCount,
    reason: unlocked
      ? `Unlocked: ${distinctRecalledCount} distinct cached sentences cleanly recalled.`
      : `Cleanly recall ${Math.max(0, requiredCount - distinctRecalledCount)} more distinct cached sentence${requiredCount - distinctRecalledCount === 1 ? '' : 's'} (0 wrong taps) to unlock.`,
  };
}

export interface ReadingChallengeUnlockStatus {
  unlocked: boolean;
  independentPasses: number;
  requiredPasses: number;
  independentAccuracyPct: number;
  reason: string;
}

/**
 * Advanced Reading Challenge unlocks independently of the 1-5 generation difficulty,
 * strictly from demonstrated CLEAN independent recall (wrong-then-right recovered passes
 * do NOT count as clean recall passes!).
 */
export function evaluateReadingChallengeUnlock(
  save: PlayerSaveData,
  targetKanji: string | null,
  vocabSurface?: string
): ReadingChallengeUnlockStatus {
  const requiredPasses = 3;
  let cleanPasses = 0;
  let nonCleanAttempts = 0;
  let distinctCleanRecalled = 0;

  for (const item of save.rescueSentences?.items ?? []) {
    if (item.deletedAt) continue;
    const matches = targetKanji
      ? !item.isKanaOnly && item.targetKanji === targetKanji
      : Boolean(item.isKanaOnly && vocabSurface && item.vocabSurface === vocabSurface);
    if (!matches) continue;
    cleanPasses += item.recallStats.clozePasses + item.recallStats.transferPasses;
    nonCleanAttempts +=
      item.recallStats.clozeFails +
      item.recallStats.transferFails +
      (item.recallStats.recoveredPasses ?? 0);
    if (item.recallStats.clozePasses >= 1 || item.recallStats.transferPasses >= 1) {
      distinctCleanRecalled += 1;
    }
  }

  if (targetKanji) {
    const hist = save.rescueHistory?.[targetKanji];
    if (hist) {
      cleanPasses = Math.max(cleanPasses, hist.independentRescues - (hist.readingChallengesPassed ?? 0));
      distinctCleanRecalled = Math.max(
        distinctCleanRecalled,
        hist.independentlyRecalledSentenceIds?.length ?? 0
      );
      nonCleanAttempts = Math.max(
        nonCleanAttempts,
        hist.lapsesAfterRescue + (hist.recoveredRescues ?? 0)
      );
    }
  }

  const totalAttempts = cleanPasses + nonCleanAttempts;
  const independentAccuracyPct =
    totalAttempts > 0 ? Math.round((cleanPasses / totalAttempts) * 100) : 0;

  const unlocked =
    (cleanPasses >= requiredPasses && independentAccuracyPct >= 70) ||
    (distinctCleanRecalled >= 2 && independentAccuracyPct >= 80);

  return {
    unlocked,
    independentPasses: cleanPasses,
    requiredPasses,
    independentAccuracyPct,
    reason: unlocked
      ? `Unlocked independently of Lv.1-5: ${cleanPasses} clean passes (${independentAccuracyPct}% accuracy).`
      : `Pass ${Math.max(0, requiredPasses - cleanPasses)} more clean cloze check${requiredPasses - cleanPasses === 1 ? '' : 's'} (0 wrong taps) at >=70% accuracy (or 2 distinct sentences at >=80%).`,
  };
}
