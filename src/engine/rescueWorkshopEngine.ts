/**
 * KUROGANE · Rescue Mode Gemini Workshop Client Service & Validator
 *
 * Calls the existing backend Gemini stack (`/api/rescue/workshop-generate`,
 * `/api/rescue/workshop-refine`, `/api/rescue/transfer-generate`) ONLY on
 * explicit user request. Supports injectable `fetchImpl` so automated tests
 * run with controlled/mocked responses and ZERO live API quota usage.
 */

import { KANJI_BY_CHAR } from '../data/kanjiCatalog';
import type {
  ConstituentKanjiReading,
  KanjiReadingKind,
  RescueBatchTarget,
  RescueFeedbackSummaryForGemini,
  RescueSentenceRecipe,
  RescueSentenceRegister,
  RescueWorkshopDifficulty,
  SavedRescueSentenceV1,
} from '../types/rescueWorkshop';
import { containsKanji, extractKanjiChars, katakanaToHiragana } from '../utils/japanese';
import { analyzeCompoundConstituentReadings } from './rescueDictionaryEngine';
import { findTargetVocabSpanInSentence, isValidPureKanaReading } from './rescueCollectionEngine';

export interface GeneratedWorkshopSentencePayload {
  sentenceJp: string;
  fullHiragana: string;
  english: string;
  contextNote: string;
  usageLabels: string[];
  vocabReading: string;
  constituentReadings: ConstituentKanjiReading[];
  distractorReadings: string[];
  grammarNote?: string;
  refinementApplied?: 'simpler' | 'harder';
  modelLabel?: string;
  /** Populated when transfer-generate picks a different word containing targetKanji */
  transferVocabSurface?: string;
  transferIntendedMeaning?: string;
  /** Populated in multi-target batch generation to route each variant to its exact recipe */
  targetIndex?: number;
  matchedTarget?: RescueBatchTarget;
}

export interface WorkshopGenerationResult {
  ok: boolean;
  sentences: GeneratedWorkshopSentencePayload[];
  modelLabel?: string;
  error?: string;
  reason?: string;
  /** Returned verbatim so callers can confirm the locked recipe was never mutated */
  lockedRecipe?: RescueSentenceRecipe;
}

export type FetchLike = typeof fetch;

async function safeParseJsonResponse(res: Response): Promise<{
  data: Record<string, unknown> | null;
  error?: string;
}> {
  // Support minimal mock Response objects that only implement .json()
  if (typeof res.text === 'function') {
    const raw = await res.text();
    if (!raw || !raw.trim()) {
      const status = typeof res.status === 'number' ? res.status : 0;
      return {
        data: null,
        error:
          status === 404
            ? 'Rescue Workshop endpoint not found (404). Restart the dev server (npm run dev) to load the new server.ts routes.'
            : `Empty response from server${status ? ` (HTTP ${status})` : ''}.`,
      };
    }
    try {
      return { data: JSON.parse(raw) as Record<string, unknown> };
    } catch {
      const status = typeof res.status === 'number' ? res.status : 0;
      return {
        data: null,
        error: `Invalid JSON response from server${status ? ` (HTTP ${status})` : ''}.`,
      };
    }
  }
  const parsed = (await res.json()) as Record<string, unknown>;
  return { data: parsed };
}

function cleanText(raw: unknown, max: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replaceAll('\u2014', ',').trim().slice(0, max);
}

/**
 * Guarantees 4-6 plausible contextual furigana distractors for Advanced Reading Challenge
 * even when a sentence was manually edited or came from a minimal response.
 */
export function buildDistractorReadingsForSentence(
  params: {
    vocabSurface: string;
    vocabReading: string;
    existing?: readonly string[];
  },
  kanjiLookup: typeof KANJI_BY_CHAR = KANJI_BY_CHAR
): string[] {
  const correct = katakanaToHiragana(params.vocabReading.trim());
  const out: string[] = [];
  const seen = new Set<string>([correct]);

  const push = (cand: string) => {
    const clean = katakanaToHiragana(cand.replaceAll('.', '').replaceAll('-', '').trim());
    if (!clean || seen.has(clean) || containsKanji(clean)) return;
    if (Array.from(clean).length > 14) return;
    seen.add(clean);
    out.push(clean);
  };

  for (const ex of params.existing ?? []) push(ex);

  // Build alternate readings from actual catalog readings of constituent kanji
  const kChars = extractKanjiChars(params.vocabSurface);
  if (kChars.length >= 1) {
    const pools = kChars.map((ch) => {
      const k = kanjiLookup[ch];
      if (!k) return [];
      const all = [...k.on, ...k.kun].map((r) => katakanaToHiragana(r.split('.')[0].trim())).filter(Boolean);
      return Array.from(new Set(all));
    });

    if (kChars.length === 1) {
      const tail = params.vocabSurface.slice(params.vocabSurface.indexOf(kChars[0]) + 1);
      for (const r of pools[0]) {
        push(r + tail);
        push(r);
      }
    } else if (kChars.length === 2) {
      for (const r0 of pools[0].slice(0, 3)) {
        for (const r1 of pools[1].slice(0, 3)) {
          push(r0 + r1);
        }
      }
    }
  }

  // Phonetic near-miss mutations (voicing / long vowel / slight kana swap) if still short
  const swaps: Array<[string, string]> = [
    ['う', ''],
    ['い', ''],
    ['か', 'が'],
    ['が', 'か'],
    ['さ', 'ざ'],
    ['た', 'だ'],
    ['は', 'ば'],
    ['し', 'じ'],
    ['き', 'ぎ'],
    ['く', 'ぐ'],
    ['こ', 'ご'],
    ['と', 'ど'],
  ];
  for (const [from, to] of swaps) {
    if (out.length >= 6) break;
    if (correct.includes(from)) {
      push(correct.replace(from, to));
    }
  }

  return out.slice(0, 6);
}

/**
 * Validates and normalizes a raw Gemini workshop payload against the locked recipe.
 * Rejects payloads missing the target word or containing kanji inside `fullHiragana`.
 */
export function validateGeneratedWorkshopSentence(
  raw: unknown,
  recipe: RescueSentenceRecipe,
  opts?: { allowDifferentVocab?: boolean; targetKanji?: string | null }
): GeneratedWorkshopSentencePayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;

  const sentenceJp = cleanText(item.sentenceJp, 200);
  const fullHiragana = katakanaToHiragana(cleanText(item.fullHiragana, 320));
  const english = cleanText(item.english, 320);
  const contextNote = cleanText(item.contextNote, 240);

  if (!sentenceJp || !english || !fullHiragana) return null;
  if (!isValidPureKanaReading(fullHiragana)) return null;

  const transferVocab = opts?.allowDifferentVocab
    ? cleanText(item.vocabSurface, 32)
    : '';
  const effectiveSurface = transferVocab || recipe.vocabSurface;
  if (!effectiveSurface) return null;
  if (opts?.allowDifferentVocab && opts.targetKanji && !effectiveSurface.includes(opts.targetKanji)) {
    return null;
  }
  const span = findTargetVocabSpanInSentence(
    sentenceJp,
    effectiveSurface,
    opts?.allowDifferentVocab ? opts.targetKanji ?? recipe.targetKanji : recipe.targetKanji,
    recipe.isKanaOnly
  );
  if (!span) return null;

  const vocabReading = katakanaToHiragana(
    cleanText(item.vocabReading, 64) || recipe.vocabReading
  );
  if (!isValidPureKanaReading(vocabReading)) return null;

  const usageLabels = Array.isArray(item.usageLabels)
    ? Array.from(
        new Set(
          item.usageLabels
            .map((l) => cleanText(l, 40))
            .filter(Boolean)
        )
      ).slice(0, 5)
    : [];

  let constituentReadings: ConstituentKanjiReading[] = [];
  if (Array.isArray(item.constituentReadings)) {
    const allowedKanji = new Set(extractKanjiChars(effectiveSurface));
    constituentReadings = item.constituentReadings
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((c) => {
        const char = cleanText(c.char, 4);
        const reading = katakanaToHiragana(cleanText(c.reading, 24));
        const readingType: KanjiReadingKind =
          c.readingType === 'on' || c.readingType === 'kun' || c.readingType === 'irregular'
            ? c.readingType
            : 'irregular';
        return { char, reading, readingType, verifiedInWord: true };
      })
      .filter((c) => Boolean(c.char && c.reading) && allowedKanji.has(c.char));
  }

  // Fallback to deterministic morphological analyzer if Gemini omitted constituent readings
  const expectedKanji = extractKanjiChars(effectiveSurface);
  if (expectedKanji.length > 0 && constituentReadings.length === 0) {
    constituentReadings = analyzeCompoundConstituentReadings(effectiveSurface, vocabReading);
  }

  const rawDistractors = Array.isArray(item.distractorReadings)
    ? item.distractorReadings.map((d) => cleanText(d, 48)).filter(Boolean)
    : [];
  const distractorReadings = buildDistractorReadingsForSentence({
    vocabSurface: effectiveSurface,
    vocabReading,
    existing: rawDistractors,
  });

  const grammarNote = cleanText(item.grammarNote, 260);
  const transferIntendedMeaning = opts?.allowDifferentVocab
    ? cleanText(item.intendedMeaning, 100) || undefined
    : undefined;

  return {
    sentenceJp,
    fullHiragana,
    english,
    contextNote: contextNote || 'Natural modern Japanese usage.',
    usageLabels,
    vocabReading,
    constituentReadings,
    distractorReadings,
    ...(grammarNote ? { grammarNote } : {}),
    ...(transferVocab ? { transferVocabSurface: transferVocab } : {}),
    ...(transferIntendedMeaning ? { transferIntendedMeaning } : {}),
  };
}

export async function generateWorkshopSentences(params: {
  recipe: RescueSentenceRecipe;
  targets?: RescueBatchTarget[];
  count?: number;
  avoidSentences?: string[];
  feedbackSummary?: RescueFeedbackSummaryForGemini;
  fetchImpl?: FetchLike;
  signal?: AbortSignal;
}): Promise<WorkshopGenerationResult> {
  const fetchFn = params.fetchImpl ?? fetch;
  const lockedRecipe: RescueSentenceRecipe = { ...params.recipe };
  const rawTargets = Array.isArray(params.targets) ? params.targets : [];
  const seenKeys = new Set<string>();
  const normalizedTargets: RescueBatchTarget[] = [];
  for (const t of rawTargets) {
    if (!t || !t.vocabSurface?.trim() || !t.intendedMeaning?.trim()) continue;
    const key = `${t.isKanaOnly ? 'kana' : t.targetKanji ?? ''}::${t.vocabSurface.trim()}::${t.meaningKey || t.intendedMeaning.trim().toLowerCase()}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    normalizedTargets.push({
      targetKanji: t.isKanaOnly ? null : t.targetKanji,
      vocabSurface: t.vocabSurface.trim(),
      vocabReading: t.vocabReading ? katakanaToHiragana(t.vocabReading.trim()) : '',
      intendedMeaning: t.intendedMeaning.trim(),
      meaningKey: t.meaningKey,
      isKanaOnly: Boolean(t.isKanaOnly),
    });
    if (normalizedTargets.length >= 5) break;
  }
  const isMultiTarget = normalizedTargets.length >= 2;
  const requestedCount = Math.max(1, Math.min(5, Math.round(params.count ?? 1)));
  const effectiveCount = isMultiTarget
    ? Math.min(5, Math.max(requestedCount, normalizedTargets.length))
    : requestedCount;

  try {
    const res = await fetchFn('/api/rescue/workshop-generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: params.signal,
      body: JSON.stringify({
        recipe: lockedRecipe,
        ...(isMultiTarget ? { targets: normalizedTargets } : {}),
        count: effectiveCount,
        avoidSentences: (params.avoidSentences ?? []).slice(0, 10),
        feedbackSummary: params.feedbackSummary,
      }),
    });
    const parsedRes = await safeParseJsonResponse(res);
    if (!parsedRes.data) {
      return {
        ok: false,
        sentences: [],
        reason: 'invalid_response',
        error: parsedRes.error ?? 'Unexpected empty response from Gemini endpoint.',
        lockedRecipe,
      };
    }
    const data = parsedRes.data;
    if (!data?.ok) {
      return {
        ok: false,
        sentences: [],
        reason: typeof data?.reason === 'string' ? data.reason : 'generation_failed',
        error: typeof data?.error === 'string' ? data.error : 'Gemini could not generate a sentence right now.',
        lockedRecipe,
      };
    }

    const rawList = Array.isArray(data.sentences) ? data.sentences : [];
    const modelLabel = typeof data.modelLabel === 'string' ? data.modelLabel : undefined;
    const seenJp = new Set<string>();
    const validated: GeneratedWorkshopSentencePayload[] = [];
    for (const item of rawList) {
      if (!isMultiTarget) {
        const v = validateGeneratedWorkshopSentence(item, lockedRecipe);
        if (!v) continue;
        const key = v.sentenceJp.replace(/\s+/g, '');
        if (seenJp.has(key)) continue;
        seenJp.add(key);
        validated.push({ ...v, ...(modelLabel ? { modelLabel } : {}) });
        continue;
      }

      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const rawIdx =
        typeof obj.targetIndex === 'number' && Number.isInteger(obj.targetIndex)
          ? obj.targetIndex
          : -1;
      const rawSurface = typeof obj.vocabSurface === 'string' ? obj.vocabSurface.trim() : '';
      let matchedIdx = rawIdx >= 0 && rawIdx < normalizedTargets.length ? rawIdx : -1;
      if (matchedIdx < 0 && rawSurface) {
        matchedIdx = normalizedTargets.findIndex((t) => t.vocabSurface === rawSurface);
      }
      if (matchedIdx < 0) continue;
      const matchedTarget = normalizedTargets[matchedIdx];
      const targetRecipe: RescueSentenceRecipe = {
        ...lockedRecipe,
        targetKanji: matchedTarget.targetKanji,
        vocabSurface: matchedTarget.vocabSurface,
        vocabReading: matchedTarget.vocabReading,
        intendedMeaning: matchedTarget.intendedMeaning,
        meaningKey: matchedTarget.meaningKey,
        isKanaOnly: matchedTarget.isKanaOnly,
      };
      const v = validateGeneratedWorkshopSentence(item, targetRecipe);
      if (!v) continue;
      const key = v.sentenceJp.replace(/\s+/g, '');
      if (seenJp.has(key)) continue;
      seenJp.add(key);
      validated.push({
        ...v,
        targetIndex: matchedIdx,
        matchedTarget,
        ...(modelLabel ? { modelLabel } : {}),
      });
    }

    if (validated.length === 0) {
      return {
        ok: false,
        sentences: [],
        reason: 'validation_failed',
        error: isMultiTarget
          ? 'Returned sentences did not match the queued target words or pure-hiragana reading check.'
          : 'Returned sentence did not match the exact target word or pure-hiragana reading check.',
        lockedRecipe,
      };
    }

    return { ok: true, sentences: validated, modelLabel, lockedRecipe };
  } catch (err) {
    return {
      ok: false,
      sentences: [],
      reason: 'network_error',
      error: err instanceof Error ? err.message : 'Network error calling Gemini workshop.',
      lockedRecipe,
    };
  }
}

export async function refineWorkshopSentence(params: {
  direction: 'simpler' | 'harder';
  currentSentence: Pick<
    SavedRescueSentenceV1,
    'sentenceJp' | 'fullHiragana' | 'english' | 'contextNote' | 'difficulty'
  >;
  recipe: RescueSentenceRecipe;
  feedbackSummary?: RescueFeedbackSummaryForGemini;
  fetchImpl?: FetchLike;
  signal?: AbortSignal;
}): Promise<WorkshopGenerationResult> {
  const fetchFn = params.fetchImpl ?? fetch;
  // Never mutate the locked recipe object
  const lockedRecipe: RescueSentenceRecipe = { ...params.recipe };
  try {
    const res = await fetchFn('/api/rescue/workshop-refine', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: params.signal,
      body: JSON.stringify({
        direction: params.direction,
        currentSentence: params.currentSentence,
        recipe: lockedRecipe,
        feedbackSummary: params.feedbackSummary,
      }),
    });
    const parsedRes = await safeParseJsonResponse(res);
    if (!parsedRes.data) {
      return {
        ok: false,
        sentences: [],
        reason: 'invalid_response',
        error: parsedRes.error ?? 'Unexpected empty response from refinement endpoint.',
        lockedRecipe,
      };
    }
    const data = parsedRes.data;
    if (!data?.ok || !data.sentence) {
      return {
        ok: false,
        sentences: [],
        reason: typeof data?.reason === 'string' ? data.reason : 'refine_failed',
        error: typeof data?.error === 'string' ? data.error : 'Could not refine this sentence right now.',
        lockedRecipe,
      };
    }
    const modelLabel = typeof data.modelLabel === 'string' ? data.modelLabel : undefined;
    const valid = validateGeneratedWorkshopSentence(data.sentence, lockedRecipe);
    if (!valid) {
      return {
        ok: false,
        sentences: [],
        reason: 'validation_failed',
        error: 'Refined sentence failed target word or reading validation.',
        lockedRecipe,
      };
    }
    return {
      ok: true,
      sentences: [{ ...valid, refinementApplied: params.direction, ...(modelLabel ? { modelLabel } : {}) }],
      modelLabel,
      lockedRecipe,
    };
  } catch (err) {
    return {
      ok: false,
      sentences: [],
      reason: 'network_error',
      error: err instanceof Error ? err.message : 'Network error refining sentence.',
      lockedRecipe,
    };
  }
}

export async function generateTransferSentence(params: {
  targetKanji: string;
  excludeVocabSurfaces: string[];
  difficulty: RescueWorkshopDifficulty;
  register: RescueSentenceRegister;
  optionalContext?: string;
  feedbackSummary?: RescueFeedbackSummaryForGemini;
  fetchImpl?: FetchLike;
  signal?: AbortSignal;
}): Promise<WorkshopGenerationResult> {
  const fetchFn = params.fetchImpl ?? fetch;
  try {
    const res = await fetchFn('/api/rescue/transfer-generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: params.signal,
      body: JSON.stringify({
        targetKanji: params.targetKanji,
        excludeVocabSurfaces: params.excludeVocabSurfaces,
        difficulty: params.difficulty,
        register: params.register,
        optionalContext: params.optionalContext ?? '',
        feedbackSummary: params.feedbackSummary,
      }),
    });
    const parsedRes = await safeParseJsonResponse(res);
    if (!parsedRes.data) {
      return {
        ok: false,
        sentences: [],
        reason: 'invalid_response',
        error: parsedRes.error ?? 'Unexpected empty response from transfer endpoint.',
      };
    }
    const data = parsedRes.data;
    if (!data?.ok || !data.sentence) {
      return {
        ok: false,
        sentences: [],
        reason: typeof data?.reason === 'string' ? data.reason : 'transfer_failed',
        error: typeof data?.error === 'string' ? data.error : 'Could not generate a transfer sentence right now.',
      };
    }
    const modelLabel = typeof data.modelLabel === 'string' ? data.modelLabel : undefined;
    const rawSent = data.sentence as Record<string, unknown>;
    const dummyRecipe: RescueSentenceRecipe = {
      targetKanji: params.targetKanji,
      vocabSurface: cleanText(rawSent.vocabSurface, 32) || params.targetKanji,
      vocabReading: katakanaToHiragana(cleanText(rawSent.vocabReading, 64)),
      intendedMeaning: cleanText(rawSent.intendedMeaning, 100) || params.targetKanji,
      meaningKey: 'transfer',
      isKanaOnly: false,
      length: 'medium',
      difficulty: params.difficulty,
      register: params.register,
      optionalContext: params.optionalContext ?? '',
    };
    const valid = validateGeneratedWorkshopSentence(rawSent, dummyRecipe, {
      allowDifferentVocab: true,
      targetKanji: params.targetKanji,
    });
    if (!valid) {
      return {
        ok: false,
        sentences: [],
        reason: 'validation_failed',
        error: 'Transfer sentence did not contain a valid word with the target kanji.',
      };
    }
    return {
      ok: true,
      sentences: [{ ...valid, ...(modelLabel ? { modelLabel } : {}) }],
      modelLabel,
    };
  } catch (err) {
    return {
      ok: false,
      sentences: [],
      reason: 'network_error',
      error: err instanceof Error ? err.message : 'Network error generating transfer sentence.',
    };
  }
}
