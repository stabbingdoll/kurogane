/**
 * Rescue Mode 2.0 Verified-Corpus Sentence Engine.
 *
 * ZERO mechanical slot-filling or Mad-Libs template generation.
 * Every sentence surfaced in Rescue Mode is a COMPLETE, linguistically reviewed
 * Japanese + natural English sentence from one of these authoritative sources:
 *   1. Cached Gemini Live sentences (v3, complete full-sentence generation)
 *   2. User's Field Archive entries (skipping placeholder fallback strings)
 *   3. Curated Rescue Sentence Bank (`src/data/rescueCuratedSentences.ts`)
 *   4. Curated Modern Archive DB (`CURATED_MODERN_ARCHIVE_DB`)
 *   5. Living Immersion Snippets (`IMMERSION_SNIPPETS`, up to 58 chars)
 *   6. Living Japanese Route Models (`allRoutes`, `route.model` + `route.gloss`)
 *   7. Living Grammar Blueprint Examples (`ORDER_BLUEPRINT_EXAMPLES`,
 *      `PARTICLE_LESSONS`, `PARTICLE_VERB_CONTRASTS`)
 *
 * If a rare kanji has zero verified complete sentences, Rescue Mode NEVER
 * fabricates an awkward sentence; instead it returns a clearly flagged
 * verified-word fallback (`source: 'verified_fallback'`, `needsAuthoring: true`)
 * so the learner studies authentic vocabulary and Sprint uses non-cloze drills
 * (`compound_slot`, `reading_to_kanji`, `meaning_to_kanji`).
 *
 * Zero Mode 2 coupling, zero em-dashes.
 */

import {
  ORDER_BLUEPRINT_EXAMPLES,
  PARTICLE_LESSONS,
  PARTICLE_VERB_CONTRASTS,
} from '../data/livingGrammarData';
import { allRoutes as livingRoutes, senses as livingSenses } from '../data/livingPlans';
import { RESCUE_CURATED_SENTENCES } from '../data/rescueCuratedSentences';
import { tokenizeWordWithBlank } from '../data/sentenceEngine';
import type {
  ContextSentence,
  KanjiEntry,
  KanjiProgress,
  PlayerSaveData,
  RescueGenre,
  RescueItemHistoryV1,
  SentenceToken,
} from '../types/kanji';
import {
  cleanReading,
  containsKanji,
  extractKanjiChars,
  kanaToRomaji,
  katakanaToHiragana,
} from '../utils/japanese';
import { CURATED_MODERN_ARCHIVE_DB } from './fieldArchiveEngine';
import {
  getLivingImmersionSnippetsForKanji,
  getLivingRoutesForKanji,
} from './livingBridge';
import { tokenizeWithFurigana } from './livingBuildDrills';
import {
  buildRescueDictionaryForKanji,
  RESCUE_GENRE_META,
  type RescueDictionaryWord,
} from './rescueDictionaryEngine';

export type RescueSentenceDifficulty = 1 | 2 | 3 | 4 | 5;

export interface RescueDifficultyMeta {
  level: RescueSentenceDifficulty;
  shortLabel: string;
  label: string;
  jpTag: string;
  description: string;
  accentHex: string;
}

export const RESCUE_DIFFICULTY_LEVELS: Record<RescueSentenceDifficulty, RescueDifficultyMeta> = {
  1: {
    level: 1,
    shortLabel: 'Lv.1 Simple',
    label: 'Ultra-Simple 1-Liner',
    jpTag: '超シンプル',
    description: 'Easy-to-remember 1-line Japanese with hiragana around the target word.',
    accentHex: '#34d399',
  },
  2: {
    level: 2,
    shortLabel: 'Lv.2 Easy',
    label: 'Easy Everyday',
    jpTag: 'やさしい日常',
    description: 'Natural daily spoken lines with only common basic helper kanji.',
    accentHex: '#2dd4bf',
  },
  3: {
    level: 3,
    shortLabel: 'Lv.3 Natural',
    label: 'Natural Everyday',
    jpTag: '自然な会話',
    description: 'Natural spoken Japanese used in daily life, plus casual phrasing where it fits.',
    accentHex: '#38bdf8',
  },
  4: {
    level: 4,
    shortLabel: 'Lv.4 Rich',
    label: 'Real-World Rich',
    jpTag: '実践文脈',
    description: 'Richer multi-clause Japanese across work, news, threads, and immersion.',
    accentHex: '#fbbf24',
  },
  5: {
    level: 5,
    shortLabel: 'Lv.5 Native',
    label: 'Native Kanji-Dense',
    jpTag: '上級・漢字多め',
    description: 'Complex native Japanese with higher kanji density and nuanced phrasing.',
    accentHex: '#fb7185',
  },
};

export type RescueLifeSetting =
  | 'real_slang'
  | 'everyday_chat'
  | 'conbini_food'
  | 'commute_city'
  | 'home_night'
  | 'x_timeline'
  | 'school_study'
  | 'shopping_life'
  | 'weather_season'
  | 'work_polite'
  | 'news_world'
  | 'anime_games';

export interface RescueSettingMeta {
  id: RescueLifeSetting;
  label: string;
  jpTag: string;
  accentHex: string;
  canonicalGenre: RescueGenre;
}

export const RESCUE_SETTING_META: Record<RescueLifeSetting, RescueSettingMeta> = {
  real_slang: {
    id: 'real_slang',
    label: 'Casual & Slang',
    jpTag: 'くだけた会話',
    accentHex: '#38bdf8',
    canonicalGenre: 'x_social',
  },
  everyday_chat: {
    id: 'everyday_chat',
    label: 'Everyday Chat',
    jpTag: '日常会話',
    accentHex: '#34d399',
    canonicalGenre: 'line_casual',
  },
  conbini_food: {
    id: 'conbini_food',
    label: 'Food & Cafe',
    jpTag: 'ごはん・カフェ',
    accentHex: '#fb923c',
    canonicalGenre: 'line_casual',
  },
  commute_city: {
    id: 'commute_city',
    label: 'City & Train',
    jpTag: '電車・街',
    accentHex: '#2dd4bf',
    canonicalGenre: 'line_casual',
  },
  home_night: {
    id: 'home_night',
    label: 'Home & Chill',
    jpTag: 'おうち・夜',
    accentHex: '#818cf8',
    canonicalGenre: 'essay_note',
  },
  x_timeline: {
    id: 'x_timeline',
    label: 'X / Netizen',
    jpTag: 'X・ネット',
    accentHex: '#38bdf8',
    canonicalGenre: 'x_social',
  },
  school_study: {
    id: 'school_study',
    label: 'Study & Notes',
    jpTag: '勉強・メモ',
    accentHex: '#60a5fa',
    canonicalGenre: 'essay_note',
  },
  shopping_life: {
    id: 'shopping_life',
    label: 'Shopping & Life',
    jpTag: '買い物・生活',
    accentHex: '#facc15',
    canonicalGenre: 'line_casual',
  },
  weather_season: {
    id: 'weather_season',
    label: 'Weather & Mood',
    jpTag: '天気・季節',
    accentHex: '#22d3ee',
    canonicalGenre: 'essay_note',
  },
  work_polite: {
    id: 'work_polite',
    label: 'Work & Polite',
    jpTag: '仕事・丁寧',
    accentHex: '#a78bfa',
    canonicalGenre: 'work_polite',
  },
  news_world: {
    id: 'news_world',
    label: 'News & World',
    jpTag: 'ニュース',
    accentHex: '#fbbf24',
    canonicalGenre: 'news_brief',
  },
  anime_games: {
    id: 'anime_games',
    label: 'Anime & Games',
    jpTag: 'アニメ・物語',
    accentHex: '#fb7185',
    canonicalGenre: 'anime_drama',
  },
};

export type RescueGenreMix =
  | 'all'
  | 'everyday_slang'
  | 'daily_simple'
  | 'netizen_casual'
  | 'news_formal'
  | 'fiction_notes';

export type RescueSentenceSource =
  | 'gemini_cached'
  | 'field_archive'
  | 'curated_rescue'
  | 'modern_archive'
  | 'living_immersion'
  | 'living_route'
  | 'living_grammar'
  | 'verified_fallback';

export interface RescueSentenceItem {
  id: string;
  char: string;
  meaningKey: string;
  meaningLabel: string;
  genre: RescueGenre;
  settingId: RescueLifeSetting;
  settingLabel: string;
  settingJp: string;
  difficulty: RescueSentenceDifficulty;
  source: RescueSentenceSource;
  sourceLabel: string;
  featuredWord: string;
  featuredReading: string;
  featuredMeaning: string;
  targetReading: string;
  sentence: ContextSentence;
  /** Natural Japanese with deliberate punctuation for VoiSona Ui */
  spokenJp: string;
  /** Pure hiragana fallback so VoiSona Ui never fails on rare kanji or symbols */
  spokenFallbackKana: string;
  /** Concise AI.RI nuance/register note */
  nuanceNote: string;
  /** True when zero curated/verified complete sentences exist for this kanji yet */
  needsAuthoring?: boolean;
  /** True when rendering a verified standalone word/compound instead of a full sentence */
  verifiedWordOnly?: boolean;
}

export interface CachedGeminiRescueSentence {
  id: string;
  char: string;
  meaningKey: string;
  genre: RescueGenre;
  settingId?: RescueLifeSetting;
  difficulty?: RescueSentenceDifficulty;
  featuredWord: string;
  featuredReading: string;
  featuredMeaning: string;
  sentenceJp: string;
  sentenceReading: string;
  english: string;
  nuanceNote: string;
  createdAt: number;
}

const GEMINI_RESCUE_CACHE_KEY = 'kurogane_rescue_gemini_cache_v3';
const MAX_CACHED_KANJI_BUCKETS = 320;
const MAX_IMMERSION_LINE_LEN = 58;

export function getAllowedSettingsForMix(mix: RescueGenreMix): RescueLifeSetting[] {
  switch (mix) {
    case 'everyday_slang':
      return [
        'real_slang',
        'everyday_chat',
        'conbini_food',
        'commute_city',
        'home_night',
        'x_timeline',
      ];
    case 'daily_simple':
      return [
        'everyday_chat',
        'conbini_food',
        'commute_city',
        'home_night',
        'shopping_life',
        'weather_season',
        'school_study',
      ];
    case 'netizen_casual':
      return ['real_slang', 'x_timeline', 'everyday_chat', 'conbini_food'];
    case 'news_formal':
      return ['news_world', 'work_polite', 'school_study'];
    case 'fiction_notes':
      return ['anime_games', 'home_night', 'weather_season', 'school_study'];
    case 'all':
    default:
      return Object.keys(RESCUE_SETTING_META) as RescueLifeSetting[];
  }
}

export function getAllowedGenresForMix(mix: RescueGenreMix): RescueGenre[] {
  const settings = getAllowedSettingsForMix(mix);
  return Array.from(new Set(settings.map((s) => RESCUE_SETTING_META[s].canonicalGenre)));
}

export function normalizeMeaningKey(meaning: string): string {
  return meaning
    .toLowerCase()
    .replace(/[^a-z0-9\s/-]/g, '')
    .trim();
}

export function resolveMeaningKeyForWord(
  kanji: KanjiEntry,
  wordMeaning: string,
  englishSentence?: string
): { meaningKey: string; meaningLabel: string } {
  const senses =
    kanji.allMeanings.length > 0
      ? kanji.allMeanings
      : [kanji.meaning, ...kanji.altMeanings].filter(Boolean);
  const haystack = `${wordMeaning} ${englishSentence ?? ''}`.toLowerCase();

  for (const sense of senses) {
    const tokens = sense
      .toLowerCase()
      .split(/[/,\s]+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 3);
    if (tokens.some((tok) => haystack.includes(tok))) {
      return { meaningKey: normalizeMeaningKey(sense), meaningLabel: sense };
    }
  }

  return {
    meaningKey: normalizeMeaningKey(kanji.meaning),
    meaningLabel: kanji.meaning,
  };
}

/**
 * Estimates the real reading difficulty (1..5) of a raw Japanese corpus sentence
 * based on length and non-target kanji count.
 */
export function estimateSentenceDifficulty(
  jp: string,
  targetChar: string
): RescueSentenceDifficulty {
  const cleanLen = Array.from(jp.replace(/[、。？！「」【】\s]/g, '')).length;
  const otherKanji = extractKanjiChars(jp).filter((c) => c !== targetChar).length;

  if (otherKanji === 0 && cleanLen <= 16) return 1;
  if (otherKanji <= 2 && cleanLen <= 20) return 2;
  if (otherKanji <= 4 && cleanLen <= 26) return 3;
  if (otherKanji <= 7 && cleanLen <= 34) return 4;
  return 5;
}

function buildBlankedTokensForRawSentence(params: {
  kanji: KanjiEntry;
  rawJp: string;
  rawReading?: string;
  featuredWord: string;
  featuredReading: string;
  targetReading: string;
}): {
  tokens: SentenceToken[];
  fullHiragana: string;
  resolvedTargetReading: string;
  wordTokenRange: [number, number] | null;
} {
  const { kanji, rawJp, rawReading, featuredWord, featuredReading, targetReading } = params;
  const wordIdx = featuredWord && rawJp.includes(featuredWord) ? rawJp.indexOf(featuredWord) : -1;
  const charIdx = rawJp.indexOf(kanji.char);

  const tokens: SentenceToken[] = [];
  let resolvedTarget = katakanaToHiragana(cleanReading(targetReading || featuredReading));
  let wordTokenRange: [number, number] | null = null;

  const appendDecoratedText = (segment: string) => {
    if (!segment) return;
    const parts = tokenizeWithFurigana(segment);
    for (const part of parts) {
      const text = part.text;
      if (!text) continue;
      const read = part.reading ? katakanaToHiragana(part.reading) : katakanaToHiragana(text);
      tokens.push({
        text,
        reading: part.isPunct ? '' : read,
        isKanji: containsKanji(text),
        ...(part.isPunct ? { isPunct: true } : {}),
      });
    }
  };

  if (wordIdx >= 0) {
    const before = rawJp.slice(0, wordIdx);
    const after = rawJp.slice(wordIdx + featuredWord.length);
    appendDecoratedText(before);

    const startIdx = tokens.length;
    const blanked = tokenizeWordWithBlank(kanji.char, {
      word: featuredWord,
      reading: featuredReading,
      english: kanji.meaning,
      readingType: 'mixed',
      targetPronunciation: resolvedTarget,
    });
    resolvedTarget = katakanaToHiragana(cleanReading(blanked.targetReading || resolvedTarget));
    tokens.push(...blanked.tokens);
    wordTokenRange = [startIdx, tokens.length - 1];

    appendDecoratedText(after);
  } else if (charIdx >= 0) {
    appendDecoratedText(rawJp.slice(0, charIdx));
    const startIdx = tokens.length;
    tokens.push({
      text: '「　」',
      reading: resolvedTarget,
      isBlank: true,
    });
    wordTokenRange = [startIdx, startIdx];
    appendDecoratedText(rawJp.slice(charIdx + 1));
  } else {
    tokens.push({
      text: '「　」',
      reading: resolvedTarget,
      isBlank: true,
    });
    wordTokenRange = [0, 0];
    appendDecoratedText(rawJp);
  }

  const reconstructedKana = tokens
    .map((t) => {
      if (t.isPunct) return t.text;
      return t.reading ? katakanaToHiragana(t.reading) : katakanaToHiragana(t.text);
    })
    .join('')
    .replace(/[「」【】]/g, '');

  const cleanedRawReading = rawReading
    ? katakanaToHiragana(rawReading.trim()).replace(/[A-Za-z0-9]/g, '').trim()
    : '';
  const fullHiragana =
    cleanedRawReading && !containsKanji(cleanedRawReading)
      ? cleanedRawReading.replace(/\s+/g, '')
      : !containsKanji(reconstructedKana)
        ? reconstructedKana
        : katakanaToHiragana(featuredReading || resolvedTarget);

  return {
    tokens,
    fullHiragana,
    resolvedTargetReading: resolvedTarget,
    wordTokenRange,
  };
}

function tokenToRomaji(t: SentenceToken): string {
  if (t.isPunct) {
    if (t.text === '。') return '.';
    if (t.text === '、') return ',';
    if (t.text === '？') return '?';
    if (t.text === '！') return '!';
    if (t.text === '「' || t.text === '」' || t.text === '【' || t.text === '】') return '';
    return t.text;
  }
  const src = (t.reading ? katakanaToHiragana(t.reading) : katakanaToHiragana(t.text))
    .replace(/[「」【】]/g, '')
    .trim();
  if (!src) return '';
  if (!t.isBlank && !t.isKanji) {
    if (t.text === 'は' && src === 'は') return 'wa';
    if (t.text === 'へ' && src === 'へ') return 'e';
    if (t.text === 'では' && src === 'では') return 'dewa';
    if (t.text === 'には' && src === 'には') return 'niwa';
  }
  return kanaToRomaji(src).trim();
}

function buildSpacedRomajiFromTokens(
  tokens: SentenceToken[],
  fallbackKana: string,
  wordTokenRange?: [number, number] | null,
  spacedRawReading?: string
): string {
  if (spacedRawReading && /\s/.test(spacedRawReading.trim()) && !containsKanji(spacedRawReading)) {
    const chunks = spacedRawReading
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((chunk) => {
        const hira = katakanaToHiragana(chunk).replace(/[「」【】：]/g, '');
        if (hira === 'は') return 'wa';
        if (hira.startsWith('は、')) return `wa, ${kanaToRomaji(hira.slice(2)).trim()}`.trim();
        if (hira === 'へ') return 'e';
        if (hira.startsWith('へ、')) return `e, ${kanaToRomaji(hira.slice(2)).trim()}`.trim();
        if (hira === 'では') return 'dewa';
        if (hira.startsWith('では、')) return `dewa, ${kanaToRomaji(hira.slice(3)).trim()}`.trim();
        if (hira === 'には') return 'niwa';
        if (hira.startsWith('には、')) return `niwa, ${kanaToRomaji(hira.slice(3)).trim()}`.trim();
        return kanaToRomaji(hira).trim();
      })
      .filter(Boolean);
    if (chunks.length > 0) {
      return chunks
        .join(' ')
        .replace(/\s+([,.?!、。？！])/g, '$1')
        .replace(/\s{2,}/g, ' ')
        .trim();
    }
  }

  const parts: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    if (wordTokenRange && i === wordTokenRange[0] && wordTokenRange[1] >= wordTokenRange[0]) {
      const mergedKana = tokens
        .slice(wordTokenRange[0], wordTokenRange[1] + 1)
        .map((t) => (t.reading ? katakanaToHiragana(t.reading) : katakanaToHiragana(t.text)))
        .join('')
        .replace(/[「」]/g, '');
      const rom = kanaToRomaji(mergedKana).trim();
      if (rom) parts.push(rom);
      i = wordTokenRange[1];
      continue;
    }
    const rom = tokenToRomaji(tokens[i]);
    if (rom) parts.push(rom);
  }

  if (parts.length === 0) return kanaToRomaji(fallbackKana).trim();
  return parts
    .join(' ')
    .replace(/\s+([,.?!、。？！])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function buildContextSentenceFromRaw(params: {
  id: string;
  kanji: KanjiEntry;
  rawJp: string;
  rawReading?: string;
  english: string;
  featuredWord: string;
  featuredReading: string;
  featuredMeaning: string;
  targetReading: string;
}): { sentence: ContextSentence; targetReading: string; fallbackKana: string } {
  const {
    id,
    kanji,
    rawJp,
    rawReading,
    english,
    featuredWord,
    featuredReading,
    featuredMeaning,
    targetReading,
  } = params;

  const cleanJp = rawJp.replaceAll('\u2014', '、').trim();
  const { tokens, fullHiragana, resolvedTargetReading, wordTokenRange } =
    buildBlankedTokensForRawSentence({
      kanji,
      rawJp: cleanJp,
      rawReading,
      featuredWord,
      featuredReading,
      targetReading,
    });

  const cleanFallbackKana = fullHiragana
    .replace(/[A-Za-z0-9]/g, '')
    .replaceAll('\u2014', '、')
    .trim();

  return {
    targetReading: resolvedTargetReading,
    fallbackKana: cleanFallbackKana || katakanaToHiragana(featuredReading || resolvedTargetReading),
    sentence: {
      id,
      kanjiChar: kanji.char,
      tokens,
      fullJapanese: cleanJp,
      fullHiragana: cleanFallbackKana || fullHiragana,
      fullRomaji: buildSpacedRomajiFromTokens(
        tokens,
        cleanFallbackKana || fullHiragana,
        wordTokenRange,
        rawReading
      ),
      english: english.replaceAll('\u2014', ',').trim(),
      targetReading: resolvedTargetReading,
      hint: `${katakanaToHiragana(featuredReading)} (${featuredMeaning.replaceAll('\u2014', ',').trim()})`,
      featuredWord,
      featuredWordEnglish: featuredMeaning.replaceAll('\u2014', ',').trim(),
    },
  };
}

// =============================================================================
// TIER 3: LOCAL GEMINI SENTENCE CACHE (v3, purges pre-audit v2 entries)
// =============================================================================

function readGeminiCacheMap(): Record<string, CachedGeminiRescueSentence[]> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const raw = window.localStorage.getItem(GEMINI_RESCUE_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, CachedGeminiRescueSentence[]>)
      : {};
  } catch {
    return {};
  }
}

function writeGeminiCacheMap(map: Record<string, CachedGeminiRescueSentence[]>): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const keys = Object.keys(map);
    if (keys.length > MAX_CACHED_KANJI_BUCKETS) {
      keys.slice(0, keys.length - MAX_CACHED_KANJI_BUCKETS).forEach((k) => {
        delete map[k];
      });
    }
    window.localStorage.setItem(GEMINI_RESCUE_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function saveGeminiRescueSentencesToCache(
  char: string,
  entries: CachedGeminiRescueSentence[]
): void {
  if (!char || entries.length === 0) return;
  const map = readGeminiCacheMap();
  const existing = map[char] ?? [];
  const byId = new Map(existing.map((e) => [e.id, e]));
  for (const item of entries) {
    if (item.sentenceJp.includes(char) && item.sentenceReading && !containsKanji(item.sentenceReading)) {
      byId.set(item.id, item);
    }
  }
  map[char] = [...byId.values()].slice(-20);
  writeGeminiCacheMap(map);
}

function inferSettingFromGenre(genre: RescueGenre): RescueLifeSetting {
  if (genre === 'x_social') return 'x_timeline';
  if (genre === 'line_casual') return 'everyday_chat';
  if (genre === 'news_brief') return 'news_world';
  if (genre === 'work_polite') return 'work_polite';
  if (genre === 'anime_drama') return 'anime_games';
  return 'school_study';
}

export function getCachedGeminiRescueSentences(kanji: KanjiEntry): RescueSentenceItem[] {
  const map = readGeminiCacheMap();
  const cached = map[kanji.char] ?? [];
  const out: RescueSentenceItem[] = [];

  for (const item of cached) {
    if (!item.sentenceJp.includes(kanji.char)) continue;
    const validGenre: RescueGenre = RESCUE_GENRE_META[item.genre] ? item.genre : 'line_casual';
    const settingId: RescueLifeSetting =
      item.settingId && RESCUE_SETTING_META[item.settingId]
        ? item.settingId
        : inferSettingFromGenre(validGenre);
    const sMeta = RESCUE_SETTING_META[settingId];
    const diff: RescueSentenceDifficulty =
      item.difficulty && item.difficulty >= 1 && item.difficulty <= 5
        ? item.difficulty
        : estimateSentenceDifficulty(item.sentenceJp, kanji.char);

    const built = buildContextSentenceFromRaw({
      id: item.id,
      kanji,
      rawJp: item.sentenceJp,
      rawReading: item.sentenceReading,
      english: item.english,
      featuredWord: item.featuredWord || kanji.char,
      featuredReading: item.featuredReading || kanji.examples[0]?.reading || '',
      featuredMeaning: item.featuredMeaning || kanji.meaning,
      targetReading: kanji.examples[0]?.targetPronunciation || item.featuredReading || '',
    });
    const resolvedMeaning = resolveMeaningKeyForWord(kanji, item.featuredMeaning, item.english);
    out.push({
      id: item.id,
      char: kanji.char,
      meaningKey: item.meaningKey || resolvedMeaning.meaningKey,
      meaningLabel: resolvedMeaning.meaningLabel,
      genre: validGenre,
      settingId,
      settingLabel: sMeta.label,
      settingJp: sMeta.jpTag,
      difficulty: diff,
      source: 'gemini_cached',
      sourceLabel: `AI.RI Live · ${sMeta.label}`,
      featuredWord: item.featuredWord || kanji.char,
      featuredReading: katakanaToHiragana(item.featuredReading || ''),
      featuredMeaning: item.featuredMeaning || kanji.meaning,
      targetReading: built.targetReading,
      sentence: built.sentence,
      spokenJp: built.sentence.fullJapanese,
      spokenFallbackKana: built.fallbackKana,
      nuanceNote: item.nuanceNote || `AI.RI live ${sMeta.label} phrasing.`,
    });
  }
  return out;
}

export async function prefetchRescueGeminiSentences(params: {
  kanji: KanjiEntry;
  dictionaryWords: RescueDictionaryWord[];
  complexityLevel?: RescueSentenceDifficulty;
  settingMix?: RescueGenreMix;
  missedReason?: string;
  confusedWithChars?: string[];
  avoidSentences?: string[];
  genresNeeded?: RescueGenre[];
  signal?: AbortSignal;
}): Promise<RescueSentenceItem[]> {
  if (typeof fetch === 'undefined') return [];
  const {
    kanji,
    dictionaryWords,
    complexityLevel = 2,
    settingMix = 'all',
    missedReason,
    confusedWithChars = [],
    avoidSentences = [],
    genresNeeded = ['x_social', 'line_casual', 'news_brief', 'anime_drama'],
    signal,
  } = params;

  try {
    const resp = await fetch('/api/rescue/generate-sentences', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
        char: kanji.char,
        meaning: kanji.meaning,
        altMeanings: kanji.allMeanings.slice(0, 5),
        readings: [...kanji.kun.slice(0, 3), ...kanji.on.slice(0, 3)],
        complexityLevel,
        settingMix,
        topWords: dictionaryWords.slice(0, 6).map((w) => ({
          word: w.word,
          reading: w.reading,
          meaning: w.meaning,
          genre: w.genre,
        })),
        missedReason: missedReason ?? '',
        confusedWithChars: confusedWithChars.slice(0, 4),
        genresNeeded: genresNeeded.slice(0, 4),
        avoidSentences: avoidSentences.slice(0, 6),
      }),
    });
    if (!resp.ok) return [];
    const data = (await resp.json()) as {
      ok?: boolean;
      sentences?: Array<{
        genre: RescueGenre;
        settingId?: RescueLifeSetting;
        difficulty?: RescueSentenceDifficulty;
        meaningKey?: string;
        featuredWord: string;
        featuredReading: string;
        featuredMeaning: string;
        sentenceJp: string;
        sentenceReading: string;
        english: string;
        nuanceNote: string;
      }>;
    };
    if (!data?.ok || !Array.isArray(data.sentences) || data.sentences.length === 0) return [];

    const now = Date.now();
    const toStore: CachedGeminiRescueSentence[] = [];
    for (let i = 0; i < data.sentences.length; i++) {
      const s = data.sentences[i];
      if (!s || typeof s.sentenceJp !== 'string' || !s.sentenceJp.includes(kanji.char)) continue;
      const genre: RescueGenre = RESCUE_GENRE_META[s.genre] ? s.genre : 'line_casual';
      const settingId: RescueLifeSetting =
        s.settingId && RESCUE_SETTING_META[s.settingId]
          ? s.settingId
          : inferSettingFromGenre(genre);
      const cleanJp = s.sentenceJp.replaceAll('\u2014', '、').trim();
      const cleanRead = katakanaToHiragana((s.sentenceReading || '').replaceAll('\u2014', '、').trim());
      if (!cleanRead || containsKanji(cleanRead)) continue;
      const cleanWord = (s.featuredWord || kanji.char).trim();
      const wordMatch = dictionaryWords.find((w) => w.word === cleanWord);
      const cleanWordReading = katakanaToHiragana(
        s.featuredReading || wordMatch?.reading || kanji.examples[0]?.reading || ''
      );
      const cleanWordMeaning = (s.featuredMeaning || wordMatch?.meaning || kanji.meaning)
        .replaceAll('\u2014', ',')
        .trim();
      const meaningKey = normalizeMeaningKey(s.meaningKey || kanji.meaning);
      const id = `gemini:d${complexityLevel}:${kanji.char}:${settingId}:${cleanWord}:${now}_${i}`;
      toStore.push({
        id,
        char: kanji.char,
        meaningKey,
        genre,
        settingId,
        difficulty: complexityLevel,
        featuredWord: cleanWord,
        featuredReading: cleanWordReading,
        featuredMeaning: cleanWordMeaning,
        sentenceJp: cleanJp,
        sentenceReading: cleanRead,
        english: (s.english || '').replaceAll('\u2014', ',').trim(),
        nuanceNote: (s.nuanceNote || '').replaceAll('\u2014', ',').trim(),
        createdAt: now,
      });
    }

    if (toStore.length > 0) {
      saveGeminiRescueSentencesToCache(kanji.char, toStore);
    }
    return getCachedGeminiRescueSentences(kanji);
  } catch {
    return [];
  }
}

// =============================================================================
// TIER 1: AUTHORITATIVE VERIFIED KUROGANE CORPORA
// =============================================================================

function mapImmersionChannelToSetting(ch: 'x' | 'line' | 'news' | 'anime'): RescueLifeSetting {
  if (ch === 'x') return 'x_timeline';
  if (ch === 'line') return 'everyday_chat';
  if (ch === 'news') return 'news_world';
  return 'anime_games';
}

function mapFieldSourceToSetting(sourceTag: string, register: string): RescueLifeSetting {
  if (sourceTag === 'X / Social' || register === 'social') return 'x_timeline';
  if (sourceTag === 'NHK / News' || register === 'news') return 'news_world';
  if (sourceTag === 'Anime / Drama' || register === 'literary') return 'anime_games';
  if (register === 'formal') return 'work_polite';
  if (sourceTag === 'Conversation' || register === 'casual') return 'everyday_chat';
  return 'school_study';
}

const LIVING_ROUTE_MODEL_FORMATTING: Record<string, { jp: string; reading: string }> = {
  locate: { jp: '今、駅にいる。', reading: 'いま、えき に いる。' },
  invite: { jp: '明日、駅前で会わない？', reading: 'あした、えきまえ で あわない？' },
  delay: { jp: 'ごめん、十分遅れる。', reading: 'ごめん、じゅっぷん おくれる。' },
  negotiate: {
    jp: '今日は難しいのですが、明日はいかがでしょうか。',
    reading: 'きょう は むずかしい のですが、あした は いかがでしょうか。',
  },
  greet_name: { jp: 'はじめまして、アイリです。', reading: 'はじめまして、あいり です。' },
  work_confirm: { jp: '確認しました。進めます。', reading: 'かくにん しました。すすめます。' },
  share_opinion: {
    jp: 'この案が一番自然だと思います。',
    reading: 'この あん が いちばん しぜん だ と おもいます。',
  },
  reschedule_polite: {
    jp: '恐縮ですが、日程を再調整できますか？',
    reading: 'きょうしゅく ですが、にってい を さいちょうせい できますか？',
  },
  diplomatic_disagree: {
    jp: '一理ありますが、別の観点も必要です。',
    reading: 'いちり ありますが、べつ の かんてん も ひつよう です。',
  },
  weigh_tradeoffs: {
    jp: '一長一短あるので、優先度で判断する。',
    reading: 'いっちょういったん あるので、ゆうせんど で はんだん する。',
  },
  inner_growth: {
    jp: '葛藤を乗り越えて、確かな手応えがある。',
    reading: 'かっとう を のりこえて、たしか な てごたえ が ある。',
  },
  reframe_paraphrase: {
    jp: '言い換えると、結論は明確です。',
    reading: 'いいかえる と、けつろん は めいかく です。',
  },
};

function buildLivingRouteModelSentence(route: {
  id: string;
  model: string;
  gloss: string;
}): { jp: string; reading: string } | null {
  const override = LIVING_ROUTE_MODEL_FORMATTING[route.id];
  if (override) return override;

  const keys = route.model.split(/\s+/).filter(Boolean);
  if (keys.length === 0) return null;
  const jpParts: string[] = [];
  const readParts: string[] = [];
  for (const k of keys) {
    const sense = livingSenses[k];
    if (!sense) return null;
    jpParts.push(sense[0]);
    readParts.push(katakanaToHiragana(sense[1]));
  }
  const rawJp = jpParts.join('');
  const endPunct = /[？?]$/.test(route.gloss) ? '？' : '。';
  const jp = /[。？！?!]$/.test(rawJp) ? rawJp : `${rawJp}${endPunct}`;
  const rawRead = readParts.join(' ');
  const reading = /[。？！?!]$/.test(rawRead) ? rawRead : `${rawRead}${endPunct}`;
  return { jp, reading };
}

/**
 * Resolves an accurate single-kanji contextual reading when a corpus sentence
 * contains `kanji.char` outside an exact dictionary compound (e.g. inflected
 * verb 食べて -> た, 買って -> か, 治った -> なお), never falling back to a
 * multi-kanji compound's full reading like しょくじ for bare 食.
 */
function resolveContextualSingleCharReading(kanji: KanjiEntry, jp: string): string {
  const idx = jp.indexOf(kanji.char);
  const prevChar = idx > 0 ? jp[idx - 1] : '';
  const nextChar = idx >= 0 && idx + 1 < jp.length ? jp[idx + 1] : '';
  const isNextHira = Boolean(nextChar && /[\u3041-\u3096]/.test(nextChar));
  const isAdjacentKanji = Boolean(
    (prevChar && /[\u4e00-\u9faf]/.test(prevChar)) || (nextChar && /[\u4e00-\u9faf]/.test(nextChar))
  );

  if (isNextHira) {
    const GODAN_CONJ_MAP: Record<string, string> = {
      う: 'わいうえおっ',
      く: 'かきくけこい',
      ぐ: 'がぎぐげごい',
      す: 'さしすせそ',
      つ: 'たちつてとっ',
      ぬ: 'なにぬねのん',
      ぶ: 'ばびぶべぼん',
      む: 'まみむめもん',
      る: 'らりるれろっ',
    };
    for (const rawKun of kanji.kun) {
      const hiraKun = katakanaToHiragana(rawKun.trim());
      if (!hiraKun.includes('.')) continue;
      const [stem, okuri] = hiraKun.split('.');
      if (!stem || !okuri) continue;
      if (okuri.length >= 2 && nextChar === okuri[0]) {
        return stem;
      }
      const baseEnd = okuri[0];
      if (nextChar === baseEnd || (GODAN_CONJ_MAP[baseEnd] && GODAN_CONJ_MAP[baseEnd].includes(nextChar))) {
        return stem;
      }
    }
    const firstKun = kanji.kun[0]
      ? katakanaToHiragana(kanji.kun[0].split('.')[0]).replace(/[-・]/g, '').trim()
      : '';
    if (firstKun) return firstKun;
  }

  if (isAdjacentKanji) {
    const firstOn = kanji.on[0] ? katakanaToHiragana(cleanReading(kanji.on[0])) : '';
    if (firstOn) return firstOn;
  }

  const kunStem = kanji.kun[0]
    ? katakanaToHiragana(kanji.kun[0].split('.')[0]).replace(/[-・]/g, '').trim()
    : '';
  if (kunStem) return kunStem;
  const onClean = kanji.on[0] ? katakanaToHiragana(cleanReading(kanji.on[0])) : '';
  return onClean || katakanaToHiragana(cleanReading(kanji.examples[0]?.targetPronunciation ?? ''));
}

interface VerifiedGrammarExample {
  id: string;
  jp: string;
  reading: string;
  en: string;
  setting: RescueLifeSetting;
  note: string;
}

let cachedGrammarExamples: VerifiedGrammarExample[] | null = null;
function getVerifiedGrammarExamples(): VerifiedGrammarExample[] {
  if (cachedGrammarExamples) return cachedGrammarExamples;
  const out: VerifiedGrammarExample[] = [];
  const seen = new Set<string>();
  const push = (ex: VerifiedGrammarExample) => {
    const jp = ex.jp.trim();
    if (!jp || seen.has(jp)) return;
    seen.add(jp);
    out.push({ ...ex, jp });
  };

  for (const ord of ORDER_BLUEPRINT_EXAMPLES) {
    const reading = ord.tokens.map((t) => katakanaToHiragana(t.reading)).join(' ');
    push({
      id: `gram:ord:${ord.id}`,
      jp: ord.jpFull,
      reading,
      en: ord.en,
      setting: ord.register === 'polite' ? 'work_polite' : 'everyday_chat',
      note: `Verified example from Grammar Blueprint (${ord.routeLabel}).`,
    });
  }
  for (const pl of PARTICLE_LESSONS) {
    pl.examples.forEach((ex, idx) => {
      push({
        id: `gram:pl:${pl.particle}:${idx}`,
        jp: ex.jp,
        reading: katakanaToHiragana(ex.reading),
        en: ex.en,
        setting: 'school_study',
        note: `Verified particle example (${pl.particle}): ${pl.coreSense}`,
      });
    });
  }
  for (const grp of PARTICLE_VERB_CONTRASTS) {
    for (const pair of grp.pairs) {
      const jp = /[。？！?!]$/.test(pair.fullJp) ? pair.fullJp : `${pair.fullJp}。`;
      push({
        id: `gram:con:${pair.id}`,
        jp,
        reading: katakanaToHiragana(pair.fullReading),
        en: pair.fullEn,
        setting: 'commute_city',
        note: pair.whyShort,
      });
    }
  }
  cachedGrammarExamples = out;
  return out;
}

function isPlaceholderFieldSentence(jp: string, en: string): boolean {
  if (/という言葉を見つけた。|という言葉を見かけた。|を自然な文脈で確認する。/.test(jp)) {
    return true;
  }
  if (/^Collected context featuring|^From Field Archive:|^Confirming "/i.test(en.trim())) {
    return true;
  }
  return false;
}

function buildCorpusSentencesForKanji(
  kanji: KanjiEntry,
  dictionaryWords: RescueDictionaryWord[],
  save?: PlayerSaveData
): RescueSentenceItem[] {
  const out: RescueSentenceItem[] = [];
  const seenJp = new Set<string>();

  const findWordInSentence = (jp: string): RescueDictionaryWord | undefined =>
    dictionaryWords.find((w) => w.word.length >= 2 && jp.includes(w.word)) ??
    dictionaryWords.find((w) => jp.includes(w.word));

  // 1. User's Field Archive saved sentences (excluding placeholder templates)
  const fieldEntries = (save?.fieldArchive?.entries ?? []).filter(
    (e) => !e.deletedAt && (e.kanjiChars.includes(kanji.char) || e.surface.includes(kanji.char))
  );
  for (const fa of fieldEntries) {
    const candidateJp =
      fa.sourceSentence &&
      fa.sourceSentence.includes(kanji.char) &&
      Array.from(fa.sourceSentence).length <= 58 &&
      !isPlaceholderFieldSentence(fa.sourceSentence, fa.exampleSentenceEn)
        ? fa.sourceSentence
        : fa.exampleSentenceJp &&
            fa.exampleSentenceJp.includes(kanji.char) &&
            Array.from(fa.exampleSentenceJp).length <= 58 &&
            !isPlaceholderFieldSentence(fa.exampleSentenceJp, fa.exampleSentenceEn)
          ? fa.exampleSentenceJp
          : '';
    if (!candidateJp || seenJp.has(candidateJp)) continue;
    seenJp.add(candidateJp);

    const settingId = mapFieldSourceToSetting(fa.sourceTag, fa.register);
    const sMeta = RESCUE_SETTING_META[settingId];
    const diff = estimateSentenceDifficulty(candidateJp, kanji.char);
    const id = `corpus:fa:${fa.id}:${kanji.char}`;
    const wordEntry = dictionaryWords.find((w) => w.word === fa.surface);
    const singleCharRead = resolveContextualSingleCharReading(kanji, candidateJp);
    const built = buildContextSentenceFromRaw({
      id,
      kanji,
      rawJp: candidateJp,
      english: fa.exampleSentenceEn || fa.meaning,
      featuredWord: fa.surface,
      featuredReading: fa.reading,
      featuredMeaning: fa.meaning,
      targetReading: wordEntry?.targetReading || singleCharRead,
    });
    const resolvedMeaning = resolveMeaningKeyForWord(kanji, fa.meaning, fa.exampleSentenceEn);

    out.push({
      id,
      char: kanji.char,
      meaningKey: resolvedMeaning.meaningKey,
      meaningLabel: resolvedMeaning.meaningLabel,
      genre: sMeta.canonicalGenre,
      settingId,
      settingLabel: sMeta.label,
      settingJp: sMeta.jpTag,
      difficulty: diff,
      source: 'field_archive',
      sourceLabel: `Field Archive · ${fa.sourceTag}`,
      featuredWord: fa.surface,
      featuredReading: katakanaToHiragana(fa.reading),
      featuredMeaning: fa.meaning,
      targetReading: built.targetReading,
      sentence: built.sentence,
      spokenJp: built.sentence.fullJapanese,
      spokenFallbackKana: built.fallbackKana,
      nuanceNote: fa.usageNote || 'Saved from your own Field Archive.',
    });
  }

  // 2. Curated Native-Idiomatic Rescue Sentence Bank (prioritize primaryChars first)
  const curatedMatches = RESCUE_CURATED_SENTENCES.filter((c) => c.jp.includes(kanji.char)).sort(
    (a, b) => {
      const aPri = a.primaryChars.includes(kanji.char) ? 0 : 1;
      const bPri = b.primaryChars.includes(kanji.char) ? 0 : 1;
      return aPri - bPri;
    }
  );
  for (const cur of curatedMatches) {
    if (seenJp.has(cur.jp)) continue;
    seenJp.add(cur.jp);

    const sMeta = RESCUE_SETTING_META[cur.setting];
    const useCurWord = cur.featuredWord.includes(kanji.char) && cur.jp.includes(cur.featuredWord);
    const matchedDict = !useCurWord ? findWordInSentence(cur.jp) : undefined;
    const singleCharRead = resolveContextualSingleCharReading(kanji, cur.jp);
    const featuredWord = useCurWord ? cur.featuredWord : matchedDict?.word ?? kanji.char;
    const featuredReading = useCurWord
      ? cur.featuredReading
      : matchedDict?.reading ?? singleCharRead;
    const featuredMeaning = useCurWord
      ? cur.featuredMeaning
      : matchedDict?.meaning ?? kanji.meaning;
    const targetReading =
      useCurWord && featuredWord === kanji.char
        ? cur.featuredReading
        : matchedDict?.targetReading ?? singleCharRead;
    const id = `corpus:${cur.id}:${kanji.char}`;

    const built = buildContextSentenceFromRaw({
      id,
      kanji,
      rawJp: cur.jp,
      rawReading: cur.reading,
      english: cur.english,
      featuredWord,
      featuredReading,
      featuredMeaning,
      targetReading,
    });
    const resolvedMeaning = resolveMeaningKeyForWord(kanji, featuredMeaning, cur.english);

    out.push({
      id,
      char: kanji.char,
      meaningKey: resolvedMeaning.meaningKey,
      meaningLabel: resolvedMeaning.meaningLabel,
      genre: sMeta.canonicalGenre,
      settingId: cur.setting,
      settingLabel: sMeta.label,
      settingJp: sMeta.jpTag,
      difficulty: cur.difficulty,
      source: 'curated_rescue',
      sourceLabel: `Curated · ${sMeta.label}`,
      featuredWord,
      featuredReading: katakanaToHiragana(featuredReading),
      featuredMeaning,
      targetReading: built.targetReading,
      sentence: built.sentence,
      spokenJp: built.sentence.fullJapanese,
      spokenFallbackKana: built.fallbackKana,
      nuanceNote: cur.nuanceNote,
    });
  }

  // 3. Curated Modern Archive DB (complete real modern Japanese sentences)
  for (const [surface, entry] of Object.entries(CURATED_MODERN_ARCHIVE_DB)) {
    if (!entry.exampleJp.includes(kanji.char) || seenJp.has(entry.exampleJp)) continue;
    seenJp.add(entry.exampleJp);

    const settingId = mapFieldSourceToSetting('', entry.register);
    const sMeta = RESCUE_SETTING_META[settingId];
    const diff = estimateSentenceDifficulty(entry.exampleJp, kanji.char);
    const useSurface = surface.includes(kanji.char) && entry.exampleJp.includes(surface);
    const matchedDict = !useSurface ? findWordInSentence(entry.exampleJp) : undefined;
    const singleCharRead = resolveContextualSingleCharReading(kanji, entry.exampleJp);
    const featuredWord = useSurface ? surface : matchedDict?.word ?? kanji.char;
    const featuredReading = useSurface ? entry.reading : matchedDict?.reading ?? singleCharRead;
    const featuredMeaning = useSurface ? entry.meaning : matchedDict?.meaning ?? kanji.meaning;
    const id = `corpus:modern:${surface}:${kanji.char}`;

    const built = buildContextSentenceFromRaw({
      id,
      kanji,
      rawJp: entry.exampleJp,
      english: entry.exampleEn,
      featuredWord,
      featuredReading,
      featuredMeaning,
      targetReading: matchedDict?.targetReading ?? singleCharRead,
    });
    const resolvedMeaning = resolveMeaningKeyForWord(kanji, featuredMeaning, entry.exampleEn);

    out.push({
      id,
      char: kanji.char,
      meaningKey: resolvedMeaning.meaningKey,
      meaningLabel: resolvedMeaning.meaningLabel,
      genre: sMeta.canonicalGenre,
      settingId,
      settingLabel: sMeta.label,
      settingJp: sMeta.jpTag,
      difficulty: diff,
      source: 'modern_archive',
      sourceLabel: `Modern Archive · ${sMeta.label}`,
      featuredWord,
      featuredReading: katakanaToHiragana(featuredReading),
      featuredMeaning,
      targetReading: built.targetReading,
      sentence: built.sentence,
      spokenJp: built.sentence.fullJapanese,
      spokenFallbackKana: built.fallbackKana,
      nuanceNote: entry.usageNote,
    });
  }

  // 4. Living Immersion real-world snippets (all natural lines up to 58 chars, zero early cutoff)
  const snippets = getLivingImmersionSnippetsForKanji(kanji.char);
  for (const snip of snippets) {
    let matchedInSnip = 0;
    for (let lIdx = 0; lIdx < snip.lines.length; lIdx++) {
      const matchingLine = snip.lines[lIdx];
      if (
        !matchingLine.jp.includes(kanji.char) ||
        Array.from(matchingLine.jp).length > MAX_IMMERSION_LINE_LEN ||
        seenJp.has(matchingLine.jp)
      ) {
        continue;
      }
      seenJp.add(matchingLine.jp);

      const settingId = mapImmersionChannelToSetting(snip.channel);
      const sMeta = RESCUE_SETTING_META[settingId];
      const diff = estimateSentenceDifficulty(matchingLine.jp, kanji.char);
      const matchedWord = findWordInSentence(matchingLine.jp);
      const singleCharRead = resolveContextualSingleCharReading(kanji, matchingLine.jp);
      const featuredWord = matchedWord?.word ?? kanji.char;
      const featuredReading = matchedWord?.reading ?? singleCharRead;
      const featuredMeaning = matchedWord?.meaning ?? kanji.meaning;
      const id =
        matchedInSnip === 0
          ? `corpus:imm:${snip.id}:${kanji.char}`
          : `corpus:imm:${snip.id}:${kanji.char}:l${lIdx}`;
      matchedInSnip++;

      const built = buildContextSentenceFromRaw({
        id,
        kanji,
        rawJp: matchingLine.jp,
        rawReading: matchingLine.reading,
        english: matchingLine.en,
        featuredWord,
        featuredReading,
        featuredMeaning,
        targetReading: matchedWord?.targetReading ?? singleCharRead,
      });
      const resolvedMeaning = resolveMeaningKeyForWord(kanji, featuredMeaning, matchingLine.en);

      out.push({
        id,
        char: kanji.char,
        meaningKey: resolvedMeaning.meaningKey,
        meaningLabel: resolvedMeaning.meaningLabel,
        genre: sMeta.canonicalGenre,
        settingId,
        settingLabel: sMeta.label,
        settingJp: sMeta.jpTag,
        difficulty: diff,
        source: 'living_immersion',
        sourceLabel: `Immersion · ${sMeta.label}`,
        featuredWord,
        featuredReading: katakanaToHiragana(featuredReading),
        featuredMeaning,
        targetReading: built.targetReading,
        sentence: built.sentence,
        spokenJp: built.sentence.fullJapanese,
        spokenFallbackKana: built.fallbackKana,
        nuanceNote: `Real immersion line from "${snip.title}" (${snip.register}).`,
      });
    }
  }

  // 5. Living Japanese route models (route.model + route.gloss, exact JP/EN parity)
  const routeList = getLivingRoutesForKanji(kanji.char);
  for (const route of routeList) {
    const modelBuilt = buildLivingRouteModelSentence(route);
    if (!modelBuilt || !modelBuilt.jp.includes(kanji.char) || seenJp.has(modelBuilt.jp)) {
      continue;
    }
    seenJp.add(modelBuilt.jp);
    const settingId: RescueLifeSetting = /polite|formal/i.test(route.register)
      ? 'work_polite'
      : 'everyday_chat';
    const sMeta = RESCUE_SETTING_META[settingId];
    const diff = estimateSentenceDifficulty(modelBuilt.jp, kanji.char);
    const matchedWord = findWordInSentence(modelBuilt.jp);
    const singleCharRead = resolveContextualSingleCharReading(kanji, modelBuilt.jp);
    const featuredWord = matchedWord?.word ?? kanji.char;
    const featuredReading = matchedWord?.reading ?? singleCharRead;
    const featuredMeaning = matchedWord?.meaning ?? kanji.meaning;
    const id = `corpus:route:${route.id}:${kanji.char}`;

    const built = buildContextSentenceFromRaw({
      id,
      kanji,
      rawJp: modelBuilt.jp,
      rawReading: modelBuilt.reading,
      english: route.gloss,
      featuredWord,
      featuredReading,
      featuredMeaning,
      targetReading: matchedWord?.targetReading ?? singleCharRead,
    });
    const resolvedMeaning = resolveMeaningKeyForWord(kanji, featuredMeaning, route.gloss);

    out.push({
      id,
      char: kanji.char,
      meaningKey: resolvedMeaning.meaningKey,
      meaningLabel: resolvedMeaning.meaningLabel,
      genre: sMeta.canonicalGenre,
      settingId,
      settingLabel: sMeta.label,
      settingJp: sMeta.jpTag,
      difficulty: diff,
      source: 'living_route',
      sourceLabel: `Living Route · ${route.title}`,
      featuredWord,
      featuredReading: katakanaToHiragana(featuredReading),
      featuredMeaning,
      targetReading: built.targetReading,
      sentence: built.sentence,
      spokenJp: built.sentence.fullJapanese,
      spokenFallbackKana: built.fallbackKana,
      nuanceNote: `Live dialogue from Living Japanese "${route.title}".`,
    });
  }

  // 6. Living Grammar Blueprint, Particle Lessons & Contrast Pairs
  for (const gx of getVerifiedGrammarExamples()) {
    if (!gx.jp.includes(kanji.char) || seenJp.has(gx.jp)) continue;
    seenJp.add(gx.jp);
    const sMeta = RESCUE_SETTING_META[gx.setting];
    const diff = estimateSentenceDifficulty(gx.jp, kanji.char);
    const matchedWord = findWordInSentence(gx.jp);
    const singleCharRead = resolveContextualSingleCharReading(kanji, gx.jp);
    const featuredWord = matchedWord?.word ?? kanji.char;
    const featuredReading = matchedWord?.reading ?? singleCharRead;
    const featuredMeaning = matchedWord?.meaning ?? kanji.meaning;
    const id = `${gx.id}:${kanji.char}`;

    const built = buildContextSentenceFromRaw({
      id,
      kanji,
      rawJp: gx.jp,
      rawReading: gx.reading,
      english: gx.en,
      featuredWord,
      featuredReading,
      featuredMeaning,
      targetReading: matchedWord?.targetReading ?? singleCharRead,
    });
    const resolvedMeaning = resolveMeaningKeyForWord(kanji, featuredMeaning, gx.en);

    out.push({
      id,
      char: kanji.char,
      meaningKey: resolvedMeaning.meaningKey,
      meaningLabel: resolvedMeaning.meaningLabel,
      genre: sMeta.canonicalGenre,
      settingId: gx.setting,
      settingLabel: sMeta.label,
      settingJp: sMeta.jpTag,
      difficulty: diff,
      source: 'living_grammar',
      sourceLabel: `Grammar Lab · ${sMeta.label}`,
      featuredWord,
      featuredReading: katakanaToHiragana(featuredReading),
      featuredMeaning,
      targetReading: built.targetReading,
      sentence: built.sentence,
      spokenJp: built.sentence.fullJapanese,
      spokenFallbackKana: built.fallbackKana,
      nuanceNote: gx.note,
    });
  }

  return out;
}

// =============================================================================
// TIER 2: HONEST VERIFIED-WORD FALLBACK (ZERO FAKE SENTENCES!)
// =============================================================================

function buildVerifiedWordFallback(
  kanji: KanjiEntry,
  words: RescueDictionaryWord[]
): RescueSentenceItem {
  const best = words[0];
  const word = best?.word || kanji.examples[0]?.word || kanji.char;
  const reading = katakanaToHiragana(
    best?.reading || kanji.examples[0]?.reading || kanji.kun[0] || kanji.on[0] || ''
  );
  const meaning = (best?.meaning || kanji.examples[0]?.english || kanji.meaning)
    .replaceAll('\u2014', ',')
    .trim();
  const targetReading = katakanaToHiragana(
    cleanReading(
      best?.targetReading ||
        kanji.examples[0]?.targetPronunciation ||
        kanji.kun[0] ||
        kanji.on[0] ||
        reading
    )
  );
  const { tokens } = tokenizeWordWithBlank(kanji.char, {
    word,
    reading,
    english: meaning,
    readingType: extractKanjiChars(word).length >= 2 ? 'on' : 'kun',
    targetPronunciation: targetReading,
  });
  const settingId: RescueLifeSetting = 'school_study';
  const sMeta = RESCUE_SETTING_META[settingId];
  const id = `verified_fallback:${kanji.char}:${word}`;
  const romaji = kanaToRomaji(reading).trim();

  const sentence: ContextSentence = {
    id,
    kanjiChar: kanji.char,
    tokens,
    fullJapanese: word,
    fullHiragana: reading,
    fullRomaji: romaji,
    english: `${meaning} (verified word · example sentence pending authoring)`,
    targetReading,
    hint: `${reading} (${meaning})`,
    featuredWord: word,
    featuredWordEnglish: meaning,
  };

  return {
    id,
    char: kanji.char,
    meaningKey: normalizeMeaningKey(kanji.meaning),
    meaningLabel: kanji.meaning,
    genre: sMeta.canonicalGenre,
    settingId,
    settingLabel: 'Needs Example',
    settingJp: '例文作成中',
    difficulty: estimateSentenceDifficulty(word, kanji.char),
    source: 'verified_fallback',
    sourceLabel: 'Verified Word · Example Pending',
    featuredWord: word,
    featuredReading: reading,
    featuredMeaning: meaning,
    targetReading,
    sentence,
    spokenJp: word,
    spokenFallbackKana: reading || targetReading,
    nuanceNote:
      'No curated example sentence exists for this kanji yet (flagged for authoring). Study this verified word below without generated filler.',
    needsAuthoring: true,
    verifiedWordOnly: true,
  };
}

// =============================================================================
// POOL BUILDER, VARIED ROUND-ROBIN SELECTOR & AUTHORING QUEUE
// =============================================================================

export function buildRescueSentencePoolForKanji(
  kanji: KanjiEntry,
  save?: PlayerSaveData,
  precomputedWords?: RescueDictionaryWord[]
): RescueSentenceItem[] {
  const words = precomputedWords ?? buildRescueDictionaryForKanji(kanji, save, 8);
  const geminiItems = getCachedGeminiRescueSentences(kanji);
  const corpusItems = buildCorpusSentencesForKanji(kanji, words, save);

  const combined = [...geminiItems, ...corpusItems];
  const deduped: RescueSentenceItem[] = [];
  const seenJp = new Set<string>();
  for (const item of combined) {
    if (!item.sentence.fullJapanese.includes(kanji.char)) continue;
    if (seenJp.has(item.sentence.fullJapanese)) continue;
    seenJp.add(item.sentence.fullJapanese);
    deduped.push(item);
  }

  // Zero Mad-Libs: if no verified complete sentence exists, return the honest verified word fallback
  if (deduped.length === 0) {
    return [buildVerifiedWordFallback(kanji, words)];
  }
  return deduped;
}

/**
 * Interleaves ranked candidates across distinct `featuredWord`s so repeated
 * "New Sentence" clicks rotate through genuinely varied vocabulary and contexts.
 */
function interleaveByFeaturedWord(ranked: RescueSentenceItem[]): RescueSentenceItem[] {
  const buckets = new Map<string, RescueSentenceItem[]>();
  for (const item of ranked) {
    const key = item.featuredWord || item.id;
    const list = buckets.get(key) ?? [];
    list.push(item);
    buckets.set(key, list);
  }
  const queues = [...buckets.values()];
  const out: RescueSentenceItem[] = [];
  let round = 0;
  let added = true;
  while (added) {
    added = false;
    for (const q of queues) {
      if (round < q.length) {
        out.push(q[round]);
        added = true;
      }
    }
    round++;
  }
  return out;
}

/**
 * Selects the highest-value verified sentence matching the learner's 1..5 complexity
 * dial, setting vibe mix, missed meanings, and seenSentenceIds history.
 * NEVER falls back to arbitrary template generation.
 */
export function selectRescueSentenceForKanji(params: {
  kanji: KanjiEntry;
  save?: PlayerSaveData;
  progress?: KanjiProgress;
  history?: RescueItemHistoryV1;
  genreMix?: RescueGenreMix;
  sentenceDifficulty?: RescueSentenceDifficulty;
  excludeIds?: string[];
  preferredWord?: string;
  rerollOffset?: number;
  pool?: RescueSentenceItem[];
}): RescueSentenceItem {
  const {
    kanji,
    save,
    progress,
    history,
    genreMix = 'all',
    sentenceDifficulty = 2,
    excludeIds = [],
    preferredWord,
    rerollOffset = 0,
    pool: providedPool,
  } = params;

  const fullPool = providedPool ?? buildRescueSentencePoolForKanji(kanji, save);
  const verifiedOnly = fullPool.filter((s) => !s.needsAuthoring);
  const sourcePool = verifiedOnly.length > 0 ? verifiedOnly : fullPool;

  const allowedSettings = new Set(getAllowedSettingsForMix(genreMix));
  const settingFiltered = sourcePool.filter((s) => allowedSettings.has(s.settingId));
  const vibePool = settingFiltered.length > 0 ? settingFiltered : sourcePool;

  const seenSet = new Set([...(history?.seenSentenceIds ?? []), ...excludeIds]);
  const unseen = vibePool.filter((s) => !seenSet.has(s.id));
  const activeCandidates = unseen.length > 0 ? unseen : vibePool;

  const missedMeanings = new Set(
    (progress?.missedMeanings ?? []).map((m) => normalizeMeaningKey(m))
  );
  const rescuedMeanings = new Set(
    (history?.rescuedMeaningKeys ?? []).map((m) => normalizeMeaningKey(m))
  );
  const genresPassed = history?.genresPassed ?? {};

  const scoreItem = (item: RescueSentenceItem): number => {
    let score = 0;
    if (preferredWord && item.featuredWord === preferredWord) score += 50;

    // Smooth fidelity to user's complexity dial without ever abandoning real sentences
    const diffGap = Math.abs(item.difficulty - sentenceDifficulty);
    score += diffGap === 0 ? 32 : diffGap === 1 ? 20 : diffGap === 2 ? 8 : -6 * (diffGap - 2);

    if (item.source === 'curated_rescue') score += 28;
    else if (item.source === 'gemini_cached') score += 26;
    else if (item.source === 'field_archive') score += 24;
    else if (item.source === 'modern_archive') score += 22;
    else if (item.source === 'living_immersion') score += 20;
    else if (item.source === 'living_route') score += 19;
    else if (item.source === 'living_grammar') score += 18;

    if (missedMeanings.has(item.meaningKey)) score += 14;
    if (!rescuedMeanings.has(item.meaningKey)) score += 10;

    const genrePasses = genresPassed[item.genre] ?? 0;
    if (genrePasses === 0) score += 8;
    else score -= Math.min(8, genrePasses * 2);

    return score;
  };

  const ranked = [...activeCandidates].sort((a, b) => scoreItem(b) - scoreItem(a));
  // When rerolling (and no specific preferredWord locked), rotate across distinct words & settings
  const ordered = preferredWord ? ranked : interleaveByFeaturedWord(ranked);
  const idx = Math.abs(rerollOffset) % Math.max(1, ordered.length);
  return ordered[idx];
}

export function pickFreshSprintSentence(params: {
  kanji: KanjiEntry;
  briefSentence: RescueSentenceItem;
  save?: PlayerSaveData;
  progress?: KanjiProgress;
  history?: RescueItemHistoryV1;
  genreMix?: RescueGenreMix;
  sentenceDifficulty?: RescueSentenceDifficulty;
  pool?: RescueSentenceItem[];
}): { sentence: RescueSentenceItem; sameAsBrief: boolean } {
  const {
    kanji,
    briefSentence,
    save,
    progress,
    history,
    genreMix = 'all',
    sentenceDifficulty = 2,
    pool,
  } = params;

  const fullPool = pool ?? buildRescueSentencePoolForKanji(kanji, save);
  const allowedSettings = new Set(getAllowedSettingsForMix(genreMix));
  const candidates = fullPool.filter(
    (s) =>
      !s.needsAuthoring &&
      s.id !== briefSentence.id &&
      s.sentence.fullJapanese !== briefSentence.sentence.fullJapanese
  );
  const inMix = candidates.filter((s) => allowedSettings.has(s.settingId));
  const usable = inMix.length > 0 ? inMix : candidates;

  if (usable.length === 0) {
    return { sentence: briefSentence, sameAsBrief: true };
  }

  const diffWordAndSetting = usable.filter(
    (s) => s.featuredWord !== briefSentence.featuredWord && s.settingId !== briefSentence.settingId
  );
  const diffWord = usable.filter((s) => s.featuredWord !== briefSentence.featuredWord);
  const pickedPool =
    diffWordAndSetting.length > 0
      ? diffWordAndSetting
      : diffWord.length > 0
        ? diffWord
        : usable;

  const picked = selectRescueSentenceForKanji({
    kanji,
    save,
    progress,
    history,
    genreMix,
    sentenceDifficulty,
    excludeIds: [briefSentence.id],
    pool: pickedPool,
  });

  return {
    sentence: picked,
    sameAsBrief: picked.id === briefSentence.id,
  };
}

/**
 * Returns every kanji that currently lacks a verified complete example sentence
 * so authoring priorities stay 100% transparent.
 */
export function getRescueAuthoringQueue(
  kanjiList: KanjiEntry[],
  save?: PlayerSaveData
): Array<{ char: string; stage: number; meaning: string; fallbackWord: string }> {
  const queue: Array<{ char: string; stage: number; meaning: string; fallbackWord: string }> = [];
  for (const k of kanjiList) {
    const pool = buildRescueSentencePoolForKanji(k, save);
    if (pool.every((s) => Boolean(s.needsAuthoring))) {
      queue.push({
        char: k.char,
        stage: k.stage,
        meaning: k.meaning,
        fallbackWord: pool[0]?.featuredWord ?? k.char,
      });
    }
  }
  return queue;
}

/**
 * Collects Rescue Mode 2.0 dictionary words, pure-kana readings, and verified
 * sentences for lossless VoiSona Talk Ui pre-baking (`npm run tts:bake:ui -- --wave=rescue`).
 */
export function getRescueModeBakeItems(
  kanjiList: KanjiEntry[],
  save?: PlayerSaveData
): Array<{
  text: string;
  fallbackText?: string;
  speechKind: 'isolated_vocab' | 'sentence';
}> {
  const out: Array<{
    text: string;
    fallbackText?: string;
    speechKind: 'isolated_vocab' | 'sentence';
  }> = [];
  const seen = new Set<string>();
  const push = (
    text: string,
    fallbackText: string | undefined,
    speechKind: 'isolated_vocab' | 'sentence'
  ) => {
    const clean = text.trim();
    if (!clean) return;
    const key = `${speechKind}|${clean}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({
      text: clean,
      fallbackText: fallbackText?.trim() || undefined,
      speechKind,
    });
  };

  for (const k of kanjiList) {
    const words = buildRescueDictionaryForKanji(k, save, 6);
    for (const w of words) {
      push(w.word, w.reading, 'isolated_vocab');
      if (w.reading && w.reading !== w.word) {
        push(w.reading, undefined, 'isolated_vocab');
      }
    }
    const pool = buildRescueSentencePoolForKanji(k, save, words);
    for (const s of pool) {
      if (s.needsAuthoring) continue;
      push(s.spokenJp, s.spokenFallbackKana, 'sentence');
    }
  }
  return out;
}

export { livingRoutes };
