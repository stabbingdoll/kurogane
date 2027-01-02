/**
 * KUROGANE · Optional Post-Round Gemini Usage & Nuance Engine (Section 01)
 *
 * Pure TypeScript (zero CSS/DOM imports; Node ESM testable).
 * Contracts:
 *  - Never triggers automatically on round completion; strictly learner-initiated.
 *  - Separates canonical factual explanation (reusable across rounds with matching
 *    item + answer set) from ephemeral per-round outcome overlays (correct/missed).
 *  - Never persists generated content until the learner explicitly chooses Save/Cache.
 *  - Safe against stale delayed responses after changing rounds, offline failures,
 *    and provider errors (always leaves the standard offline panel intact).
 */

import type { KanjiEntry } from '../types/kanji';
import { buildKanjiNuanceGuide } from './kanjiNuanceEngine';
import { normKana, normMeaning } from './mode1ActiveRecall';

export const NUANCE_GEMINI_SCHEMA_VERSION = 1 as const;
export const NUANCE_GEMINI_CACHE_STORAGE_KEY = 'kurogane_gemini_nuance_cache_v1';
const MAX_CACHED_NUANCE_ENTRIES = 180;

export type NuanceCommonnessTier =
  | 'everyday'
  | 'common'
  | 'situational'
  | 'formal_or_literary'
  | 'rare';

export interface TestedAnswerIdentity {
  /** Stable canonical ID: e.g. "生:meaning:life", "生:kun:いきる", "気:word:気分" */
  id: string;
  /** Human-readable answer label shown to learner */
  label: string;
  kind: 'meaning' | 'reading' | 'word';
  reading?: string;
  gloss?: string;
  readingKind?: 'kun' | 'on' | 'word';
  exampleWord?: string;
  exampleReading?: string;
  exampleEnglish?: string;
}

export interface GeminiNuanceExample {
  japanese: string;
  reading: string;
  english: string;
  contextNote?: string;
}

export interface GeminiNuanceAnswerSection {
  answerId: string;
  label: string;
  commonness: NuanceCommonnessTier;
  commonnessLabel: string;
  register: string;
  explanation: string;
  examples: GeminiNuanceExample[];
}

export interface GeminiNuanceExplanationV1 {
  schemaVersion: typeof NUANCE_GEMINI_SCHEMA_VERSION;
  cacheKey: string;
  char: string;
  promptType: 'english' | 'hiragana' | 'open_recall';
  answerSetSignature: string;
  intro: string;
  usageInRealLife: string;
  answerSections: GeminiNuanceAnswerSection[];
  comparisonNote?: string;
  modelUsed?: string;
  generatedAt: number;
}

export interface GeminiNuanceRequestPayload {
  schemaVersion: typeof NUANCE_GEMINI_SCHEMA_VERSION;
  lang: 'en-ja';
  cacheKey: string;
  char: string;
  jlpt: string;
  category: string;
  promptType: 'english' | 'hiragana' | 'open_recall';
  focusForm?: string;
  answers: TestedAnswerIdentity[];
  readings: {
    kun: Array<{ reading: string; gloss: string; rare: boolean; example?: string }>;
    on: Array<{ reading: string; gloss: string; rare: boolean; example?: string }>;
  };
  baselineHeadline: string;
  baselineNote: string;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

/**
 * Builds canonical tested answer identities from a completed Mode 1 round,
 * covering ALL valid tested meanings/readings/words (including missed ones!)
 * without leaking personal score/miss metadata into the reusable cache key.
 */
export function buildTestedAnswerIdentities(params: {
  kanji: KanjiEntry;
  promptType: 'english' | 'hiragana' | 'open_recall';
  targetAnswers: readonly string[];
  resolvedOpenRecall?: {
    targetId?: string;
    form?: string;
    kind?: 'reading' | 'word' | 'meaning';
    gloss?: string;
  };
}): TestedAnswerIdentity[] {
  const { kanji, promptType, targetAnswers, resolvedOpenRecall } = params;
  const guide = buildKanjiNuanceGuide(kanji);
  const allReadingCards = [...guide.kunReadings, ...guide.onReadings];
  const byId = new Map<string, TestedAnswerIdentity>();

  if (promptType === 'open_recall') {
    if (resolvedOpenRecall?.form) {
      const form = resolvedOpenRecall.form.trim();
      const kind = resolvedOpenRecall.kind ?? 'reading';
      const cleanKana = normKana(form);
      const matchedCard = allReadingCards.find((r) => r.reading === cleanKana);
      const id =
        resolvedOpenRecall.targetId ??
        `${kanji.char}:${kind === 'word' ? 'word' : matchedCard?.kind ?? 'reading'}:${kind === 'word' ? form : cleanKana || form}`;
      byId.set(id, {
        id,
        label: form,
        kind,
        reading: kind === 'word' ? matchedCard?.example?.reading : cleanKana || undefined,
        gloss: resolvedOpenRecall.gloss ?? matchedCard?.meaningGloss ?? kanji.meaning,
        readingKind: kind === 'word' ? 'word' : matchedCard?.kind,
        exampleWord: kind === 'word' ? form : matchedCard?.example?.word,
        exampleReading: matchedCard?.example?.reading,
        exampleEnglish: matchedCard?.example?.english,
      });
    }
    // Also include up to 3 core everyday readings of this kanji so open-recall learners see the full picture
    for (const r of allReadingCards.filter((x) => !x.isRareOrHyogai).slice(0, 3)) {
      const id = `${kanji.char}:${r.kind}:${r.reading}`;
      if (!byId.has(id)) {
        byId.set(id, {
          id,
          label: r.reading,
          kind: 'reading',
          reading: r.reading,
          gloss: r.meaningGloss,
          readingKind: r.kind,
          exampleWord: r.example?.word,
          exampleReading: r.example?.reading,
          exampleEnglish: r.example?.english,
        });
      }
    }
    return Array.from(byId.values());
  }

  for (const raw of targetAnswers) {
    const label = raw.trim();
    if (!label) continue;
    if (promptType === 'hiragana') {
      const clean = normKana(label);
      const matched = allReadingCards.find((r) => r.reading === clean);
      const id = matched ? `${kanji.char}:${matched.kind}:${clean}` : `${kanji.char}:reading:${clean || label}`;
      if (!byId.has(id)) {
        byId.set(id, {
          id,
          label,
          kind: 'reading',
          reading: clean || label,
          gloss: matched?.meaningGloss ?? kanji.meaning,
          readingKind: matched?.kind,
          exampleWord: matched?.example?.word,
          exampleReading: matched?.example?.reading,
          exampleEnglish: matched?.example?.english,
        });
      }
    } else {
      const norm = normMeaning(label);
      const id = `${kanji.char}:meaning:${norm || label.toLowerCase()}`;
      if (!byId.has(id)) {
        byId.set(id, {
          id,
          label,
          kind: 'meaning',
          gloss: label,
        });
      }
    }
  }

  if (byId.size === 0) {
    const fallbackId = `${kanji.char}:meaning:${normMeaning(kanji.meaning)}`;
    byId.set(fallbackId, {
      id: fallbackId,
      label: kanji.meaning,
      kind: 'meaning',
      gloss: kanji.meaning,
    });
  }

  return Array.from(byId.values());
}

/**
 * Deterministic canonical cache key separating schema version, language, kanji,
 * prompt track, optional focus form, and exact sorted tested answer-set IDs.
 * Never embeds personal round outcomes (correct/missed/score).
 */
export function buildNuanceGeminiCacheKey(params: {
  char: string;
  promptType: 'english' | 'hiragana' | 'open_recall';
  answers: readonly TestedAnswerIdentity[];
  focusForm?: string;
  lang?: 'en-ja';
}): string {
  const sortedIds = Array.from(new Set(params.answers.map((a) => a.id.trim()).filter(Boolean))).sort();
  const focus = params.focusForm?.trim() || '-';
  const lang = params.lang ?? 'en-ja';
  return `v${NUANCE_GEMINI_SCHEMA_VERSION}|${lang}|${params.char}|${params.promptType}|${focus}|${sortedIds.join(',')}`;
}

export function buildNuanceGeminiRequestPayload(params: {
  kanji: KanjiEntry;
  promptType: 'english' | 'hiragana' | 'open_recall';
  answers: readonly TestedAnswerIdentity[];
  focusForm?: string;
}): GeminiNuanceRequestPayload {
  const { kanji, promptType, answers, focusForm } = params;
  const guide = buildKanjiNuanceGuide(kanji);
  const cacheKey = buildNuanceGeminiCacheKey({
    char: kanji.char,
    promptType,
    answers,
    focusForm,
  });

  return {
    schemaVersion: NUANCE_GEMINI_SCHEMA_VERSION,
    lang: 'en-ja',
    cacheKey,
    char: kanji.char,
    jlpt: kanji.jlpt,
    category: kanji.category,
    promptType,
    ...(focusForm ? { focusForm } : {}),
    answers: [...answers],
    readings: {
      kun: guide.kunReadings.slice(0, 6).map((r) => ({
        reading: r.annotatedReading,
        gloss: r.meaningGloss,
        rare: r.isRareOrHyogai,
        example: r.example ? `${r.example.word} (${r.example.reading}: ${r.example.english})` : undefined,
      })),
      on: guide.onReadings.slice(0, 6).map((r) => ({
        reading: r.reading,
        gloss: r.meaningGloss,
        rare: r.isRareOrHyogai,
        example: r.example ? `${r.example.word} (${r.example.reading}: ${r.example.english})` : undefined,
      })),
    },
    baselineHeadline: guide.headline,
    baselineNote: guide.teacherNote,
  };
}

/**
 * Shared prompt builder for POST /api/airi/nuance (testable without hitting Gemini).
 */
export function buildNuanceGeminiSystemInstruction(): string {
  return [
    'You are a warm, approachable, deeply knowledgeable Japanese language teacher explaining kanji and word usage to a learner right after they finish a study round.',
    '',
    'STYLE AND PEDAGOGY:',
    '- Sound genuinely human, conversational, clear, and encouraging without hollow cheerleading fluff or robotic templates.',
    '- Write so even an enthusiastic beginner can understand immediately, while giving real native-speaker intuition.',
    '- Explain how Japanese people ACTUALLY use this kanji/word in real life: qualitative commonness (everyday, common, situational, formal/written, or rare), spoken vs written register, and whether it stands alone or lives inside compounds.',
    '- NEVER invent fake frequency statistics or percentages (e.g., never write "used 78% of the time"). Describe commonness qualitatively.',
    '- NEVER use em-dashes, en-dashes, or dry dictionary dumps.',
    '- When multiple valid answers were tested, include ONE clear section for EVERY answer ID provided in `answers`. Explain each individually, how they relate, when native speakers choose each one, and teach genuine overlap honestly instead of inventing artificial differences.',
    '- Give natural, idiomatic Japanese examples (1 to 2 per answer) with accurate hiragana readings and clear English translations.',
    '- Do NOT mention scores, mistakes, or whether the learner got it right or wrong so the factual explanation stays cleanly reusable.',
    '',
    'STRICT JSON OUTPUT SCHEMA:',
    '{',
    '  "intro": "2-3 warm, conversational sentences introducing how native speakers actually feel and use this kanji/word.",',
    '  "usageInRealLife": "2-3 clear sentences on spoken vs written register, standalone vs compounds, and practical everyday situations.",',
    '  "answerSections": [',
    '    {',
    '      "answerId": "<exact answer.id from input>",',
    '      "label": "<exact answer.label from input>",',
    '      "commonness": "everyday" | "common" | "situational" | "formal_or_literary" | "rare",',
    '      "commonnessLabel": "short qualitative label like Everyday speech / Common in compounds / Mostly formal writing",',
    '      "register": "e.g. Spoken & written / Casual speech / Formal compounds",',
    '      "explanation": "2-3 warm, clear teacher sentences explaining this specific meaning/reading/word and when people reach for it.",',
    '      "examples": [',
    '        { "japanese": "natural Japanese phrase or word", "reading": "hiragana reading", "english": "natural English", "contextNote": "optional brief nuance cue" }',
    '      ]',
    '    }',
    '  ],',
    '  "comparisonNote": "Required when 2+ answers were provided: 2-3 clear sentences comparing similarities, differences, and genuine overlap naturally. Omit or empty string for single-answer items."',
    '}',
  ].join('\n');
}

function sanitizeTeacherText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[—–]/g, ', ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, maxLen);
}

const VALID_COMMONNESS: ReadonlySet<NuanceCommonnessTier> = new Set([
  'everyday',
  'common',
  'situational',
  'formal_or_literary',
  'rare',
]);

function defaultCommonnessLabel(tier: NuanceCommonnessTier): string {
  switch (tier) {
    case 'everyday':
      return 'Everyday Japanese';
    case 'common':
      return 'Common usage';
    case 'situational':
      return 'Situational';
    case 'formal_or_literary':
      return 'Formal / written';
    case 'rare':
      return 'Rare / specialized';
  }
}

/**
 * Validates and normalizes a raw Gemini JSON response against the canonical request payload,
 * guaranteeing every tested answer identity is represented cleanly.
 */
export function normalizeGeminiNuancePayload(
  raw: unknown,
  payload: GeminiNuanceRequestPayload,
  meta?: { modelUsed?: string; generatedAt?: number }
): GeminiNuanceExplanationV1 | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const intro = sanitizeTeacherText(obj.intro, 600);
  const usageInRealLife = sanitizeTeacherText(obj.usageInRealLife, 650);
  if (!intro || intro.length < 12) return null;

  const rawSections = Array.isArray(obj.answerSections) ? obj.answerSections : [];
  const normalizedById = new Map<string, GeminiNuanceAnswerSection>();
  const normalizedByLabel = new Map<string, GeminiNuanceAnswerSection>();

  for (const item of rawSections) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const answerId = typeof rec.answerId === 'string' ? rec.answerId.trim() : '';
    const label = sanitizeTeacherText(rec.label, 80);
    const explanation = sanitizeTeacherText(rec.explanation, 560);
    if (!explanation) continue;

    const rawTier = typeof rec.commonness === 'string' ? rec.commonness.trim() : 'common';
    const commonness: NuanceCommonnessTier = VALID_COMMONNESS.has(rawTier as NuanceCommonnessTier)
      ? (rawTier as NuanceCommonnessTier)
      : 'common';
    const commonnessLabel = sanitizeTeacherText(rec.commonnessLabel, 64) || defaultCommonnessLabel(commonness);
    const register = sanitizeTeacherText(rec.register, 80) || 'Everyday spoken & written';

    const examples: GeminiNuanceExample[] = [];
    if (Array.isArray(rec.examples)) {
      for (const ex of rec.examples.slice(0, 2)) {
        if (!ex || typeof ex !== 'object') continue;
        const exObj = ex as Record<string, unknown>;
        const japanese = sanitizeTeacherText(exObj.japanese, 120);
        const reading = sanitizeTeacherText(exObj.reading, 140);
        const english = sanitizeTeacherText(exObj.english, 160);
        const contextNote = sanitizeTeacherText(exObj.contextNote, 120);
        if (japanese && english) {
          examples.push({
            japanese,
            reading: reading || japanese,
            english,
            ...(contextNote ? { contextNote } : {}),
          });
        }
      }
    }

    const section: GeminiNuanceAnswerSection = {
      answerId,
      label: label || answerId,
      commonness,
      commonnessLabel,
      register,
      explanation,
      examples,
    };
    if (answerId) normalizedById.set(answerId, section);
    if (label) normalizedByLabel.set(label.toLowerCase(), section);
  }

  // Align strictly with the canonical requested answer identities so every tested answer is covered
  const alignedSections: GeminiNuanceAnswerSection[] = payload.answers.map((ans) => {
    const found =
      normalizedById.get(ans.id) ??
      normalizedByLabel.get(ans.label.toLowerCase()) ??
      (ans.reading ? normalizedByLabel.get(ans.reading.toLowerCase()) : undefined);

    if (found) {
      return {
        ...found,
        answerId: ans.id,
        label: ans.label,
      };
    }

    return {
      answerId: ans.id,
      label: ans.label,
      commonness: 'common',
      commonnessLabel: 'Standard usage',
      register: ans.readingKind === 'on' ? 'Compounds' : 'Everyday Japanese',
      explanation: ans.gloss
        ? `Used for "${ans.gloss}" with 「${payload.char}」.`
        : `One of the valid senses/readings of 「${payload.char}」.`,
      examples:
        ans.exampleWord && ans.exampleEnglish
          ? [
              {
                japanese: ans.exampleWord,
                reading: ans.exampleReading ?? ans.reading ?? ans.exampleWord,
                english: ans.exampleEnglish,
              },
            ]
          : [],
    };
  });

  const comparisonNote = sanitizeTeacherText(obj.comparisonNote, 600);
  const answerSetSignature = payload.answers
    .map((a) => a.id)
    .sort()
    .join(',');

  return {
    schemaVersion: NUANCE_GEMINI_SCHEMA_VERSION,
    cacheKey: payload.cacheKey,
    char: payload.char,
    promptType: payload.promptType,
    answerSetSignature,
    intro,
    usageInRealLife: usageInRealLife || payload.baselineNote,
    answerSections: alignedSections,
    ...(payload.answers.length >= 2 && comparisonNote ? { comparisonNote } : {}),
    ...(meta?.modelUsed ? { modelUsed: meta.modelUsed } : {}),
    generatedAt: meta?.generatedAt ?? Date.now(),
  };
}

// =============================================================================
// OPT-IN PERSISTENT CACHE (ZERO AUTO-SAVE UNTIL LEARNER CLICKS SAVE!)
// =============================================================================

function getDefaultStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readNuanceCacheMap(storage?: StorageLike | null): Record<string, GeminiNuanceExplanationV1> {
  const store = storage === undefined ? getDefaultStorage() : storage;
  if (!store) return {};
  try {
    const raw = store.getItem(NUANCE_GEMINI_CACHE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, GeminiNuanceExplanationV1> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (
        v &&
        typeof v === 'object' &&
        (v as GeminiNuanceExplanationV1).schemaVersion === NUANCE_GEMINI_SCHEMA_VERSION &&
        (v as GeminiNuanceExplanationV1).cacheKey === k &&
        typeof (v as GeminiNuanceExplanationV1).intro === 'string' &&
        Array.isArray((v as GeminiNuanceExplanationV1).answerSections)
      ) {
        out[k] = v as GeminiNuanceExplanationV1;
      }
    }
    return out;
  } catch {
    return {};
  }
}

function writeNuanceCacheMap(
  map: Record<string, GeminiNuanceExplanationV1>,
  storage?: StorageLike | null
): void {
  const store = storage === undefined ? getDefaultStorage() : storage;
  if (!store) return;
  try {
    // Evict oldest saved entries only if over generous cap
    const entries = Object.entries(map);
    const trimmed =
      entries.length > MAX_CACHED_NUANCE_ENTRIES
        ? Object.fromEntries(
            entries
              .sort((a, b) => (b[1].generatedAt ?? 0) - (a[1].generatedAt ?? 0))
              .slice(0, MAX_CACHED_NUANCE_ENTRIES)
          )
        : map;
    store.setItem(NUANCE_GEMINI_CACHE_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadSavedGeminiNuance(
  cacheKey: string,
  storage?: StorageLike | null
): GeminiNuanceExplanationV1 | null {
  const map = readNuanceCacheMap(storage);
  return map[cacheKey] ?? null;
}

/**
 * Lists all player-saved Gemini Usage & Nuance explanations for a specific kanji
 * directly from local cache with zero Gemini API regeneration.
 */
export function listSavedGeminiNuancesForKanji(
  char: string,
  storage?: StorageLike | null
): GeminiNuanceExplanationV1[] {
  const clean = char.trim();
  if (!clean) return [];
  const map = readNuanceCacheMap(storage);
  return Object.values(map)
    .filter((item) => item.char === clean)
    .sort((a, b) => (b.generatedAt ?? 0) - (a.generatedAt ?? 0));
}

export function saveApprovedGeminiNuance(
  explanation: GeminiNuanceExplanationV1,
  storage?: StorageLike | null
): void {
  const map = readNuanceCacheMap(storage);
  map[explanation.cacheKey] = explanation;
  writeNuanceCacheMap(map, storage);
}

export function removeSavedGeminiNuance(
  cacheKey: string,
  storage?: StorageLike | null
): void {
  const map = readNuanceCacheMap(storage);
  if (!(cacheKey in map)) return;
  delete map[cacheKey];
  writeNuanceCacheMap(map, storage);
}

export interface RequestGeminiNuanceResult {
  ok: boolean;
  explanation?: GeminiNuanceExplanationV1;
  aborted?: boolean;
  offline?: boolean;
  error?: string;
}

/**
 * Fetches an ephemeral Gemini-enhanced Usage & Nuance explanation on explicit learner click.
 * Never persists to storage automatically; caller saves only on explicit learner approval.
 */
export async function requestGeminiNuanceExplanation(params: {
  payload: GeminiNuanceRequestPayload;
  signal?: AbortSignal;
  fetcher?: typeof fetch;
}): Promise<RequestGeminiNuanceResult> {
  const { payload, signal, fetcher = fetch } = params;
  if (signal?.aborted) {
    return { ok: false, aborted: true };
  }

  try {
    const res = await fetcher('/api/airi/nuance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal,
    });
    if (signal?.aborted) {
      return { ok: false, aborted: true };
    }
    if (!res.ok) {
      return {
        ok: false,
        offline: res.status === 404 || res.status >= 502,
        error: `Could not reach Gemini teacher service (HTTP ${res.status}). Standard explanation remains available.`,
      };
    }
    const data = (await res.json()) as {
      ok?: boolean;
      fallback?: boolean;
      reason?: string;
      model?: string;
      data?: unknown;
      error?: string;
    };
    if (signal?.aborted) {
      return { ok: false, aborted: true };
    }
    if (!data.ok || !data.data) {
      const offline = data.reason === 'missing_api_key' || Boolean(data.fallback);
      return {
        ok: false,
        offline,
        error:
          data.reason === 'missing_api_key'
            ? 'Gemini API key is not configured on this server. Standard Usage & Nuance remains available.'
            : data.error || 'Gemini teacher could not generate an explanation right now. You can retry anytime.',
      };
    }

    const normalized = normalizeGeminiNuancePayload(data.data, payload, {
      modelUsed: data.model,
      generatedAt: Date.now(),
    });
    if (!normalized) {
      return {
        ok: false,
        error: 'Received an incomplete explanation format. Please retry.',
      };
    }
    return { ok: true, explanation: normalized };
  } catch (err) {
    if (signal?.aborted || (err instanceof Error && err.name === 'AbortError')) {
      return { ok: false, aborted: true };
    }
    return {
      ok: false,
      offline: true,
      error: 'Offline or unable to reach the local server. Standard Usage & Nuance remains available.',
    };
  }
}
