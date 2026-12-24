/**
 * Mode 4 · Fude Calligraphy Dojo — Dedicated Pronunciation Typing Engine.
 *
 * Completely independent from Mode 1/2's Golden Active Recall Forge (`typingForge.ts`).
 * Built specifically for Mode 4's Repeated Writing Workbook (`反復練習 · Kanji Drill Grind`)
 * so learners directly couple hand stroke repetition with spoken/typed Japanese pronunciation
 * ("practice makes perfect" — allows repeated reinforcement across writing reps!).
 */

import { getUnifiedReadings } from '../data/sentenceEngine';
import { KanjiEntry } from '../types/kanji';
import {
  cleanReading,
  containsKanji,
  containsLatin,
  kanaToRomaji,
  katakanaToHiragana,
  readingStem,
  romajiToHiragana,
  stripRomajiMacrons,
} from '../utils/japanese';

export type FudePronunciationKind = 'kun' | 'on' | 'word';

export interface FudePronunciationTarget {
  id: string;
  kind: FudePronunciationKind;
  /** Canonical clean hiragana pronunciation (e.g., "みず", "すい", "すいようび") */
  kana: string;
  /** Clean display label (annotated kun reading like "た.べる" or word "水曜日") */
  displayLabel: string;
  /** Hepburn romaji representation (e.g., "mizu", "sui", "suiyoubi") */
  romaji: string;
  /** Optional English gloss (for compound/example words) */
  meaningHint?: string;
  /** Optional kanji word form for compound words */
  wordKanji?: string;
  /** All accepted clean hiragana forms (e.g. full okurigana AND stem) */
  acceptedKanaForms: string[];
  /** All accepted normalized romaji strings */
  acceptedRomajiForms: string[];
}

export interface FudePronunciationEvalResult {
  accepted: boolean;
  target?: FudePronunciationTarget;
  /** Updated count of how many times this exact pronunciation target has been typed on this kanji */
  typedCountForTarget: number;
  /** True when this target was typed for the very first time on this kanji */
  isFirstForTarget: boolean;
  /** Dedicated Mode 4 Pronunciation Practice XP (capped cleanly per kanji block) */
  xpAwarded: number;
  /** Whether the user typed kana/kanji natively or via romaji */
  inputStyle: 'kanji' | 'kana' | 'romaji';
  /** Crisp feedback message */
  feedback: string;
}

export const FUDE_PRONUNCIATION_XP_CAP_PER_KANJI = 24;
export const FUDE_PRONUNCIATION_HIDE_KEY = 'kurogane_fude_pron_hide_readings_v1';
export const FUDE_PRONUNCIATION_AUDIO_KEY = 'kurogane_fude_pron_auto_audio_v1';

export function loadFudePronunciationHidePref(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(FUDE_PRONUNCIATION_HIDE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveFudePronunciationHidePref(hide: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FUDE_PRONUNCIATION_HIDE_KEY, hide ? '1' : '0');
  } catch {
    // Ignore storage access errors
  }
}

export function loadFudePronunciationAutoAudioPref(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(FUDE_PRONUNCIATION_AUDIO_KEY);
    if (raw === '0') return false;
  } catch {
    // Ignore storage access errors
  }
  return true;
}

export function saveFudePronunciationAutoAudioPref(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FUDE_PRONUNCIATION_AUDIO_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage access errors
  }
}

function normalizeKana(raw: string): string {
  return katakanaToHiragana(raw)
    .replace(/[.\-\s　()（）・、。]/g, '')
    .trim();
}

function buildRomajiVariants(kanaForms: string[]): string[] {
  const set = new Set<string>();
  for (const k of kanaForms) {
    const rom = kanaToRomaji(k);
    if (!rom) continue;
    set.add(stripRomajiMacrons(rom, false));
    set.add(stripRomajiMacrons(rom, true));
    // Also accept natural long-vowel equivalents (e.g. ou -> o, uu -> u, ei -> e)
    const collapsed = stripRomajiMacrons(rom, false)
      .replace(/ou/g, 'o')
      .replace(/uu/g, 'u');
    if (collapsed) set.add(collapsed);
  }
  return Array.from(set).filter(Boolean);
}

/**
 * Extracts all verified pronunciation drill targets for a kanji (kun readings, on readings,
 * and up to 2 everyday compound words), deduplicated cleanly so every kanji works out of the box.
 */
export function buildFudePronunciationTargets(kanji: KanjiEntry): FudePronunciationTarget[] {
  const targets: FudePronunciationTarget[] = [];
  const seenReadingKana = new Set<string>();

  const pushReading = (raw: string, kind: 'kun' | 'on') => {
    const trimmed = raw.trim().replace(/^[-ー]+|[-ー]+$/g, '');
    if (!trimmed) return;
    const cleaned = cleanReading(trimmed);
    const fullHira = normalizeKana(cleaned);
    if (!fullHira || seenReadingKana.has(fullHira)) return;
    seenReadingKana.add(fullHira);

    const stemRaw = readingStem(trimmed);
    const stemHira = normalizeKana(stemRaw);
    const kanaForms = Array.from(
      new Set([fullHira, ...(stemHira && stemHira !== fullHira ? [stemHira] : [])])
    );
    targets.push({
      id: `${kind}:${fullHira}`,
      kind,
      kana: fullHira,
      displayLabel: kind === 'kun' ? katakanaToHiragana(trimmed) : fullHira,
      romaji: kanaToRomaji(fullHira),
      acceptedKanaForms: kanaForms,
      acceptedRomajiForms: buildRomajiVariants(kanaForms),
    });
  };

  // 1. Primary Kun'yomi (most natural spoken forms first)
  for (const k of kanji.kun.slice(0, 3)) {
    pushReading(k, 'kun');
  }
  // 2. Primary On'yomi (converted to clean hiragana so romaji & kana typing feel unified)
  for (const o of kanji.on.slice(0, 3)) {
    pushReading(o, 'on');
  }

  // Fallback to unified readings if a frontier kanji had empty kun/on arrays
  if (targets.length === 0) {
    for (const r of getUnifiedReadings(kanji, 3)) {
      pushReading(r, 'kun');
    }
  }

  // 3. Up to 2 verified example words so learners can practice pronunciation in real words too
  const seenWords = new Set<string>();
  for (const ex of kanji.examples.slice(0, 2)) {
    const wordKana = normalizeKana(ex.reading);
    if (!wordKana || seenWords.has(wordKana)) continue;
    seenWords.add(wordKana);
    const kanaForms = [wordKana];
    targets.push({
      id: `word:${ex.word}`,
      kind: 'word',
      kana: wordKana,
      displayLabel: ex.word,
      wordKanji: ex.word,
      romaji: kanaToRomaji(wordKana),
      meaningHint: ex.english,
      acceptedKanaForms: kanaForms,
      acceptedRomajiForms: buildRomajiVariants(kanaForms),
    });
  }

  return targets;
}

/**
 * Live helper converting partial or full romaji input into hiragana preview while typing.
 * Returns empty string if the input is already kana/kanji or blank.
 */
export function previewFudePronunciationKana(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed || !containsLatin(trimmed)) return '';
  return romajiToHiragana(trimmed);
}

/**
 * Evaluates a user's typed pronunciation inside Mode 4's Repeated Writing Workbook.
 * Supports romaji, hiragana, katakana, and example kanji words, and allows unlimited
 * repeated drills ("practice makes perfect") with clean XP caps per kanji block.
 */
export function evaluateFudePronunciationInput(params: {
  rawInput: string;
  kanji: KanjiEntry;
  countsByTargetId: Record<string, number>;
  xpEarnedOnKanji: number;
}): FudePronunciationEvalResult {
  const trimmed = params.rawInput.normalize('NFKC').trim();
  if (!trimmed) {
    return {
      accepted: false,
      typedCountForTarget: 0,
      isFirstForTarget: false,
      xpAwarded: 0,
      inputStyle: 'romaji',
      feedback: 'Type a reading in romaji or hiragana (for example, mizu or みず).',
    };
  }

  const targets = buildFudePronunciationTargets(params.kanji);
  const hasKanjiInput = containsKanji(trimmed);
  const hasLatinInput = containsLatin(trimmed);
  const inputStyle: 'kanji' | 'kana' | 'romaji' = hasKanjiInput
    ? 'kanji'
    : hasLatinInput
      ? 'romaji'
      : 'kana';

  const normalizedKana = hasLatinInput
    ? normalizeKana(romajiToHiragana(trimmed))
    : normalizeKana(trimmed);
  const normalizedRomaji = hasLatinInput
    ? stripRomajiMacrons(trimmed, false)
    : stripRomajiMacrons(kanaToRomaji(normalizedKana), false);
  const normalizedRomajiExpanded = hasLatinInput
    ? stripRomajiMacrons(trimmed, true)
    : normalizedRomaji;

  // Match priority: exact word kanji -> exact reading kana -> exact romaji variant -> stem match
  let matched: FudePronunciationTarget | undefined;

  if (hasKanjiInput) {
    matched = targets.find((t) => t.wordKanji && t.wordKanji === trimmed);
  }
  if (!matched && normalizedKana) {
    // Prefer exact full kana match before stem match
    matched =
      targets.find((t) => t.kana === normalizedKana) ??
      targets.find((t) => t.acceptedKanaForms.includes(normalizedKana));
  }
  if (!matched && normalizedRomaji) {
    matched = targets.find(
      (t) =>
        t.acceptedRomajiForms.includes(normalizedRomaji) ||
        t.acceptedRomajiForms.includes(normalizedRomajiExpanded)
    );
  }

  if (!matched) {
    return {
      accepted: false,
      typedCountForTarget: 0,
      isFirstForTarget: false,
      xpAwarded: 0,
      inputStyle,
      feedback: `Not a listed reading of 「${params.kanji.char}」. Check the pronunciation chips or tap a speaker to listen.`,
    };
  }

  const prevCount = params.countsByTargetId[matched.id] ?? 0;
  const nextCount = prevCount + 1;
  const isFirstForTarget = prevCount === 0;

  const remainingXpBudget = Math.max(
    0,
    FUDE_PRONUNCIATION_XP_CAP_PER_KANJI - params.xpEarnedOnKanji
  );
  const rawXp = isFirstForTarget ? 6 : 3;
  const xpAwarded = Math.min(remainingXpBudget, rawXp);

  const kindLabel =
    matched.kind === 'kun' ? "Kun'yomi" : matched.kind === 'on' ? "On'yomi" : 'Word';
  const wordPart =
    matched.kind === 'word' && matched.wordKanji
      ? `「${matched.wordKanji}」 ${matched.kana} (${matched.romaji})`
      : `${matched.kana} (${matched.romaji})`;

  const feedback = isFirstForTarget
    ? `${wordPart} · ${kindLabel} linked${xpAwarded > 0 ? ` (+${xpAwarded} XP)` : ''}`
    : `${wordPart} · Practice rep ×${nextCount}${xpAwarded > 0 ? ` (+${xpAwarded} XP)` : ' · locked in'}`;

  return {
    accepted: true,
    target: matched,
    typedCountForTarget: nextCount,
    isFirstForTarget,
    xpAwarded,
    inputStyle,
    feedback,
  };
}
