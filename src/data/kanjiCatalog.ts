import { STAGE_1_RAW } from './stage1Data';
import { STAGE_2_RAW } from './stage2Data';
import { STAGE_3_RAW } from './stage3Data';
import { STAGE_4_RAW } from './stage4Data';
import { JOYO_COMPLETE_RAW } from './joyoCompleteRaw';
import { JOYO_STAGE_PLACEMENT } from './joyoStagePlacement';
import {
  EXPANSION_DOMAIN_MAP,
  EXPANSION_FALLBACK_WORDS,
  EXPANSION_KANJI_RAW,
  ExpansionDomain,
} from './expansionKanjiRaw';
import { KUROHA_WORDS_RAW } from './characterWorlds/kurohaWords';
import { SHIORI_WORDS_RAW } from './characterWorlds/shioriWords';
import { HINA_WORDS_RAW } from './characterWorlds/hinaWords';
import { LEXICON_DAILY_A_RAW } from './lexiconDailyA';
import { LEXICON_DAILY_B_RAW } from './lexiconDailyB';
import { LEXICON_DAILY_C_RAW } from './lexiconDailyC';
import { LEXICON_SHINTO_RAW } from './lexiconShinto';
import { LEXICON_ANIME_RAW } from './lexiconAnime';
import { LEXICON_MANUSCRIPT_RAW } from './lexiconManuscript';
import { KANJI_EXTRA_NUANCES } from './kanjiNuances';
import {
  JlptLevel,
  KanjiCategory,
  KanjiEntry,
  KanjiWordExample,
  StageMetadata,
  StageNumber,
} from '../types/kanji';
import { cleanReading, extractKanjiChars, katakanaToHiragana, readingStem } from '../utils/japanese';

const CATEGORY_MAP: Record<string, KanjiCategory> = {
  D: 'Daily Life',
  A: 'Anime & Action',
  N: 'Nature & Time',
  P: 'People & Body',
  E: 'Emotion & Mind',
  S: 'Society & World',
  M: 'Motion & Craft',
  F: 'Fantasy & Sci-Fi',
};

const EXPANSION_CATEGORY_MAP: Record<ExpansionDomain, KanjiCategory> = {
  'Daily & Dining': 'Daily Life',
  'Etiquette & Classic': 'Society & World',
  'Nature & Seasons': 'Nature & Time',
  'Fashion & Craft': 'Motion & Craft',
  'Tech & Transit': 'Motion & Craft',
  'Otaku & Media': 'Anime & Action',
  'STEM & Logic': 'Fantasy & Sci-Fi',
  'Social & Subculture': 'Emotion & Mind',
};

const JLPT_MAP: Record<string, JlptLevel> = {
  '5': 'N5',
  '4': 'N4',
  '3': 'N3',
  '2': 'N2',
  '1': 'N1',
};

export const STAGE_ORDER: readonly StageNumber[] = [1, 2, 3, 4, 5, 6, 7];
export const JOYO_CORE_STAGES: readonly StageNumber[] = [1, 2, 3, 4, 5, 6];
export const FRONTIER_STAGE: StageNumber = 7;

export const STAGE_METADATA: Record<StageNumber, StageMetadata> = {
  1: {
    stage: 1,
    shortCode: 'S1',
    title: 'Stage I · Awakening',
    japaneseTitle: '初伝・基礎',
    subtitle: '356 bedrock Jōyō kanji: core primitives, numbers, time, daily verbs & 84% Mode 2 overlap',
    strokeProfile: '1–16 strokes · Avg 7.6 · Freq #350',
    actCount: 4,
    defaultRounds: 10,
    mode1ChoiceCount: 6,
    mode2OptionCount: 6,
    mode25SentenceCount: 5,
    accentHex: '#e05246',
  },
  2: {
    stage: 2,
    shortCode: 'S2',
    title: 'Stage II · Living Pulse',
    japaneseTitle: '日常・会話',
    subtitle: '356 everyday Jōyō kanji: school, city life, feelings, everyday compounds & Kyōiku core',
    strokeProfile: '2–20 strokes · Avg 10.1 · Freq #595',
    actCount: 4,
    defaultRounds: 12,
    mode1ChoiceCount: 8,
    mode2OptionCount: 8,
    mode25SentenceCount: 5,
    accentHex: '#d98a3c',
  },
  3: {
    stage: 3,
    shortCode: 'S3',
    title: 'Stage III · Civic & Story',
    japaneseTitle: '物語・社会',
    subtitle: '356 narrative & civic Jōyō kanji: work, news, travel, drama, and expressive compounds',
    strokeProfile: '3–21 strokes · Avg 10.3 · Freq #921',
    actCount: 4,
    defaultRounds: 12,
    mode1ChoiceCount: 9,
    mode2OptionCount: 8,
    mode25SentenceCount: 6,
    accentHex: '#c8a24a',
  },
  4: {
    stage: 4,
    shortCode: 'S4',
    title: 'Stage IV · Deep Media',
    japaneseTitle: '深層・文芸',
    subtitle: '356 light-novel & anime Jōyō kanji: psychology, tactics, subculture & intermediate N2–N1',
    strokeProfile: '2–22 strokes · Avg 10.0 · Freq #1,287',
    actCount: 4,
    defaultRounds: 15,
    mode1ChoiceCount: 10,
    mode2OptionCount: 10,
    mode25SentenceCount: 6,
    accentHex: '#38bdf8',
  },
  5: {
    stage: 5,
    shortCode: 'S5',
    title: 'Stage V · Discourse & Lore',
    japaneseTitle: '雅典・論説',
    subtitle: '356 advanced Jōyō kanji: formal prose, law, essays, classical idioms & N1 fluency',
    strokeProfile: '1–23 strokes · Avg 9.9 · Freq #1,656',
    actCount: 4,
    defaultRounds: 15,
    mode1ChoiceCount: 10,
    mode2OptionCount: 10,
    mode25SentenceCount: 6,
    accentHex: '#818cf8',
  },
  6: {
    stage: 6,
    shortCode: 'S6',
    title: 'Stage VI · Jōyō Apex',
    japaneseTitle: '極典・常用完遂',
    subtitle: '356 apex Jōyō kanji completing 100% of all 2,136 official MEXT Japanese literacy characters',
    strokeProfile: '8–29 strokes · Avg 14.2 · Freq #1,903',
    actCount: 4,
    defaultRounds: 15,
    mode1ChoiceCount: 10,
    mode2OptionCount: 10,
    mode25SentenceCount: 6,
    accentHex: '#c084fc',
  },
  7: {
    stage: 7,
    shortCode: '★F',
    title: '★ Frontier · Bonus',
    japaneseTitle: '番外・蒼穹',
    subtitle: '91 curated non-Jōyō anime, fantasy, café & subculture kanji playable anytime alongside Jōyō',
    strokeProfile: '4–24 strokes · Non-Jōyō Bonus Pack',
    actCount: 2,
    isFrontier: true,
    defaultRounds: 10,
    mode1ChoiceCount: 10,
    mode2OptionCount: 10,
    mode25SentenceCount: 6,
    accentHex: '#f472b6',
  },
};

/**
 * Infers the pronunciation of the target kanji inside a given word & reading
 * using the kanji's kun/on reading list (handling rendaku / sokuon shifts).
 */
export function inferTargetPronunciation(
  char: string,
  word: string,
  wordReading: string,
  kunList: string[],
  onList: string[]
): { readingType: 'kun' | 'on' | 'mixed'; targetPronunciation: string } {
  const hiraReading = katakanaToHiragana(wordReading);
  const pos = word.indexOf(char);
  const candidates: Array<{ stem: string; type: 'kun' | 'on' }> = [];

  for (const k of kunList) {
    const stem = cleanReading(readingStem(k));
    if (stem) candidates.push({ stem, type: 'kun' });
  }
  for (const o of onList) {
    const stem = cleanReading(katakanaToHiragana(o));
    if (stem) candidates.push({ stem, type: 'on' });
  }

  // Sort longest stems first for best match
  candidates.sort((a, b) => b.stem.length - a.stem.length);

  // Build simple rendaku/sokuon variants
  const rendakuMap: Record<string, string[]> = {
    か: ['が'], き: ['ぎ'], く: ['ぐ'], け: ['げ'], こ: ['ご'],
    さ: ['ざ'], し: ['じ'], す: ['ず'], せ: ['ぜ'], そ: ['ぞ'],
    た: ['だ'], ち: ['ぢ', 'じ'], つ: ['づ', 'ず'], て: ['で'], と: ['ど'],
    は: ['ば', 'ぱ'], ひ: ['び', 'ぴ'], ふ: ['ぶ', 'ぷ'], へ: ['べ', 'ぺ'], ほ: ['ぼ', 'ぽ'],
  };

  const expandVariants = (stem: string): string[] => {
    const out = [stem];
    if (stem.length > 0 && rendakuMap[stem[0]]) {
      for (const alt of rendakuMap[stem[0]]) {
        out.push(alt + stem.slice(1));
      }
    }
    if (stem.length >= 2 && /[つくき]$/.test(stem)) {
      out.push(stem.slice(0, -1) + 'っ');
    }
    return out;
  };

  for (const cand of candidates) {
    const variants = expandVariants(cand.stem);
    for (const v of variants) {
      if (pos === 0 && hiraReading.startsWith(v)) {
        return { readingType: cand.type, targetPronunciation: v };
      }
      if (pos === word.length - 1 && hiraReading.endsWith(v)) {
        return { readingType: cand.type, targetPronunciation: v };
      }
      if (hiraReading.includes(v)) {
        return { readingType: cand.type, targetPronunciation: v };
      }
    }
  }

  // Fallback: if single kanji word or kanji+kana, strip trailing kana
  const trailingKana = word.slice(pos + 1);
  if (pos === 0 && trailingKana && !/[\u4e00-\u9faf]/.test(trailingKana)) {
    const hiraTail = katakanaToHiragana(trailingKana);
    if (hiraReading.endsWith(hiraTail)) {
      const stem = hiraReading.slice(0, hiraReading.length - hiraTail.length);
      if (stem) return { readingType: 'kun', targetPronunciation: stem };
    }
  }

  const fallback =
    cleanReading(readingStem(kunList[0] ?? '')) ||
    cleanReading(katakanaToHiragana(onList[0] ?? '')) ||
    hiraReading;

  return {
    readingType: kunList.length > 0 ? 'kun' : 'on',
    targetPronunciation: fallback,
  };
}

function parseStageRaw(raw: string, stage: StageNumber, startId: number): KanjiEntry[] {
  const lines = raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  return lines.map((line, index) => {
    const [
      char,
      rawMeaning,
      rawKun,
      rawOn,
      rawStrokes,
      rawJlpt,
      rawCat,
      w1,
      w1Kana,
      w1En,
      w2,
      w2Kana,
      w2En,
    ] = line.split('|');

    const baseMeanings = rawMeaning
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const extraNuances = KANJI_EXTRA_NUANCES[char] ?? [];
    const seenLower = new Set<string>();
    const allMeanings: string[] = [];
    for (const m of [...baseMeanings, ...extraNuances]) {
      const key = m.toLowerCase();
      if (!seenLower.has(key)) {
        seenLower.add(key);
        allMeanings.push(m);
      }
    }

    const rawKunList = rawKun && rawKun !== '-' ? rawKun.split('・').map((s) => s.trim()).filter(Boolean) : [];
    const on = rawOn && rawOn !== '-' ? rawOn.split('・').map((s) => s.trim()).filter(Boolean) : [];
    const onNormSet = new Set(on.map((r) => katakanaToHiragana(cleanReading(r))));
    // Strip pure on-only duplicate readings misfiled in kun (e.g. 校:こう, 駅:えき, 気:き),
    // while keeping genuine kun/on homophones like 州 (す kun sandbank vs シュウ on state).
    const kun = rawKunList.filter((r) => {
      if (r.includes('.') || char === '州') return true;
      return !onNormSet.has(katakanaToHiragana(cleanReading(r)));
    });

    const inferred1 = inferTargetPronunciation(char, w1, w1Kana, kun, on);
    const inferred2 = inferTargetPronunciation(char, w2, w2Kana, kun, on);

    const example1: KanjiWordExample = {
      word: w1,
      reading: katakanaToHiragana(w1Kana),
      english: w1En.trim(),
      readingType: inferred1.readingType,
      targetPronunciation: inferred1.targetPronunciation,
    };

    const example2: KanjiWordExample = {
      word: w2,
      reading: katakanaToHiragana(w2Kana),
      english: w2En.trim(),
      readingType: inferred2.readingType,
      targetPronunciation: inferred2.targetPronunciation,
    };

    const id = startId + index;

    return {
      id,
      char,
      meaning: allMeanings[0] ?? rawMeaning.trim(),
      altMeanings: allMeanings.slice(1),
      allMeanings,
      kun,
      on,
      strokes: Number.parseInt(rawStrokes, 10) || 1,
      stage,
      jlpt: JLPT_MAP[rawJlpt] ?? 'N3',
      category: CATEGORY_MAP[rawCat] ?? 'Daily Life',
      freqRank: id,
      examples: [example1, example2],
    };
  });
}

function capitalizeLabel(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  return trimmed[0].toUpperCase() + trimmed.slice(1);
}

/**
 * Builds an index of authentic Japanese words from the 3 heroine word banks
 * plus the core lexicon packs so every Stage V expansion kanji gets 2 real,
 * domain-authentic Japanese example words.
 */
function buildExpansionWordIndex(): Map<string, Array<[string, string, string]>> {
  const byKanji = new Map<string, Array<[string, string, string]>>();
  const seenPerKanji = new Map<string, Set<string>>();

  const addWord = (word: string, reading: string, meaning: string) => {
    const cleanWord = word.trim();
    const cleanRead = katakanaToHiragana(reading.trim());
    const cleanMean = meaning.trim();
    if (!cleanWord || !cleanRead || !cleanMean) return;
    for (const ch of extractKanjiChars(cleanWord)) {
      let seen = seenPerKanji.get(ch);
      if (!seen) {
        seen = new Set<string>();
        seenPerKanji.set(ch, seen);
      }
      if (seen.has(cleanWord)) continue;
      seen.add(cleanWord);
      let list = byKanji.get(ch);
      if (!list) {
        list = [];
        byKanji.set(ch, list);
      }
      list.push([cleanWord, cleanRead, cleanMean]);
    }
  };

  // Prioritize Heroine words first so Stage V examples showcase Kuroha, Shiori & Hina's exact vocabulary
  const heroineRaws = [KUROHA_WORDS_RAW, SHIORI_WORDS_RAW, HINA_WORDS_RAW];
  for (const raw of heroineRaws) {
    for (const line of raw.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const parts = trimmed.split('|');
      if (parts.length >= 3) addWord(parts[0], parts[1], parts[2]);
    }
  }

  // Fallback to curated lexicon packs for a second authentic example when a kanji only appears once in heroine paths
  const extraRaws = [
    LEXICON_DAILY_A_RAW,
    LEXICON_DAILY_B_RAW,
    LEXICON_DAILY_C_RAW,
    LEXICON_SHINTO_RAW,
    LEXICON_ANIME_RAW,
    LEXICON_MANUSCRIPT_RAW,
  ];
  for (const raw of extraRaws) {
    for (const line of raw.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const parts = trimmed.split('|');
      if (parts.length >= 3) addWord(parts[0], parts[1], parts[2]);
    }
  }

  // Also harvest verified example words already curated inside Stages I–IV & Complete Jōyō packs
  for (const raw of [STAGE_1_RAW, STAGE_2_RAW, STAGE_3_RAW, STAGE_4_RAW, JOYO_COMPLETE_RAW]) {
    for (const line of raw.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const parts = trimmed.split('|');
      if (parts.length >= 13) {
        addWord(parts[7], parts[8], parts[9]);
        addWord(parts[10], parts[11], parts[12]);
      }
    }
  }

  // Add curated subculture fallback examples
  for (const [ch, pairs] of Object.entries(EXPANSION_FALLBACK_WORDS)) {
    for (const [w, r, m] of pairs) {
      if (w.includes(ch)) addWord(w, r, m);
    }
  }

  return byKanji;
}

function parseStage5Expansion(baseCharSet: Set<string>, startId: number): KanjiEntry[] {
  const wordIndex = buildExpansionWordIndex();
  const seen = new Set<string>();
  const out: KanjiEntry[] = [];

  for (const rawLine of EXPANSION_KANJI_RAW.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    const [char, rawReading, rawMeaning, code, rawStrokes, rawJlpt] = line.split('|');
    if (!char || baseCharSet.has(char) || seen.has(char)) continue;
    seen.add(char);

    const domain: ExpansionDomain = EXPANSION_DOMAIN_MAP[code] || 'Daily & Dining';
    const category = EXPANSION_CATEGORY_MAP[domain] ?? 'Daily Life';

    const readingParts = (rawReading || '')
      .split('・')
      .map((r) => r.trim())
      .filter(Boolean);
    const kun: string[] = [];
    const on: string[] = [];
    if (readingParts.length === 1) {
      if (readingParts[0].includes('.')) {
        kun.push(readingParts[0]);
      } else {
        on.push(readingParts[0]);
      }
    } else if (readingParts.length >= 2) {
      const first = readingParts[0];
      const rest = readingParts.slice(1);
      const restNorm = new Set(rest.map((r) => katakanaToHiragana(cleanReading(r))));
      if (first.includes('.') || char === '州' || !restNorm.has(katakanaToHiragana(cleanReading(first)))) {
        kun.push(first);
      }
      on.push(...rest);
    }

    const baseMeanings = (rawMeaning || '')
      .split(/[\/,]/)
      .map((s) => capitalizeLabel(s))
      .filter(Boolean);

    const extraNuances = KANJI_EXTRA_NUANCES[char] ?? [];
    const seenLower = new Set<string>();
    const allMeanings: string[] = [];
    for (const m of [...baseMeanings, ...extraNuances]) {
      const key = m.toLowerCase();
      if (key && !seenLower.has(key)) {
        seenLower.add(key);
        allMeanings.push(m);
      }
    }

    const candidateWords = wordIndex.get(char) ?? [];
    // Ensure >= 2 nuanced meanings if a single-sense entry slipped through
    if (allMeanings.length < 2 && candidateWords[0]) {
      const gloss = capitalizeLabel(candidateWords[0][2].split('/')[0]);
      if (gloss && !seenLower.has(gloss.toLowerCase())) {
        allMeanings.push(gloss);
      }
    }
    if (allMeanings.length < 2) {
      allMeanings.push(`${allMeanings[0] ?? 'Character'} (${domain})`);
    }

    const firstWord = candidateWords[0] ?? [
      char,
      readingParts[0] || 'よみ',
      allMeanings[0] || 'concept',
    ];
    const secondWord = candidateWords[1] ?? [
      firstWord[0],
      firstWord[1],
      allMeanings[1] ? `${firstWord[2]} (${allMeanings[1]})` : firstWord[2],
    ];

    const inferred1 = inferTargetPronunciation(char, firstWord[0], firstWord[1], kun, on);
    const inferred2 = inferTargetPronunciation(char, secondWord[0], secondWord[1], kun, on);

    const example1: KanjiWordExample = {
      word: firstWord[0],
      reading: katakanaToHiragana(firstWord[1]),
      english: firstWord[2],
      readingType: inferred1.readingType,
      targetPronunciation: inferred1.targetPronunciation,
    };

    const example2: KanjiWordExample = {
      word: secondWord[0],
      reading: katakanaToHiragana(secondWord[1]),
      english: secondWord[2],
      readingType: inferred2.readingType,
      targetPronunciation: inferred2.targetPronunciation,
    };

    const id = startId + out.length;
    const parsedStrokes = Number.parseInt(rawStrokes ?? '', 10);
    const strokes = Number.isFinite(parsedStrokes) && parsedStrokes > 0 ? parsedStrokes : 10;
    const jlpt: JlptLevel = JLPT_MAP[rawJlpt?.trim() ?? ''] ?? 'N1';

    out.push({
      id,
      char,
      meaning: allMeanings[0] ?? capitalizeLabel(rawMeaning || ''),
      altMeanings: allMeanings.slice(1),
      allMeanings,
      kun,
      on,
      strokes,
      stage: 5,
      jlpt,
      category,
      freqRank: id,
      examples: [example1, example2],
    });
  }

  return out;
}

const stage1Entries = parseStageRaw(STAGE_1_RAW, 1, 1);
const stage2Entries = parseStageRaw(STAGE_2_RAW, 2, stage1Entries.length + 1);
const stage3Entries = parseStageRaw(STAGE_3_RAW, 3, stage1Entries.length + stage2Entries.length + 1);
const stage4Entries = parseStageRaw(
  STAGE_4_RAW,
  4,
  stage1Entries.length + stage2Entries.length + stage3Entries.length + 1
);

export const BASE_CORE_KANJI_COUNT =
  stage1Entries.length + stage2Entries.length + stage3Entries.length + stage4Entries.length;

const baseCoreCharSet = new Set(
  [...stage1Entries, ...stage2Entries, ...stage3Entries, ...stage4Entries].map((k) => k.char)
);

export const BASE_CORE_CHAR_SET: ReadonlySet<string> = baseCoreCharSet;

const stage5FrontierEntries = parseStage5Expansion(baseCoreCharSet, BASE_CORE_KANJI_COUNT + 1);
const existingWithFrontier = new Set([
  ...baseCoreCharSet,
  ...stage5FrontierEntries.map((k) => k.char),
]);
const stage5JoyoEntries = parseStageRaw(
  JOYO_COMPLETE_RAW,
  5,
  BASE_CORE_KANJI_COUNT + stage5FrontierEntries.length + 1
).filter((k) => !existingWithFrontier.has(k.char));

export const OFFICIAL_JOYO_COVERAGE_COUNT = 2136;

// Apply authoritative Option-A 5-factor pedagogical stage placement (Stages I–VI = 356 Jōyō each; Stage VII = 91 ★ Frontier)
const rawAllKanji: KanjiEntry[] = [
  ...stage1Entries,
  ...stage2Entries,
  ...stage3Entries,
  ...stage4Entries,
  ...stage5FrontierEntries,
  ...stage5JoyoEntries,
];

const placedAllKanji: KanjiEntry[] = rawAllKanji
  .map((entry) => {
    const placement = JOYO_STAGE_PLACEMENT[entry.char];
    if (!placement) {
      return {
        ...entry,
        subChapter: 1 as const,
        mextGrade: null,
        isJoyo: false,
      };
    }
    const [stage, subChapter, trueFreqRank, mextGrade] = placement;
    return {
      ...entry,
      stage,
      subChapter,
      freqRank: trueFreqRank,
      mextGrade,
      isJoyo: stage <= 6,
    };
  })
  .sort((a, b) => {
    const oa = JOYO_STAGE_PLACEMENT[a.char]?.[4] ?? 99999;
    const ob = JOYO_STAGE_PLACEMENT[b.char]?.[4] ?? 99999;
    return oa - ob;
  })
  .map((entry, idx) => ({
    ...entry,
    id: idx + 1,
  }));

export const ALL_KANJI: KanjiEntry[] = placedAllKanji;

export const KANJI_BY_STAGE: Record<StageNumber, KanjiEntry[]> = {
  1: placedAllKanji.filter((k) => k.stage === 1),
  2: placedAllKanji.filter((k) => k.stage === 2),
  3: placedAllKanji.filter((k) => k.stage === 3),
  4: placedAllKanji.filter((k) => k.stage === 4),
  5: placedAllKanji.filter((k) => k.stage === 5),
  6: placedAllKanji.filter((k) => k.stage === 6),
  7: placedAllKanji.filter((k) => k.stage === 7),
};

export const FRONTIER_BONUS_COUNT = KANJI_BY_STAGE[7].length;

export const KANJI_BY_CHAR: Record<string, KanjiEntry> = Object.fromEntries(
  ALL_KANJI.map((k) => [k.char, k])
);

export function getKanjiByStage(stage: StageNumber): KanjiEntry[] {
  return KANJI_BY_STAGE[stage];
}

export function getKanjiByStageAndAct(
  stage: StageNumber,
  act: 0 | 1 | 2 | 3 | 4
): KanjiEntry[] {
  const list = KANJI_BY_STAGE[stage];
  if (act === 0) return list;
  return list.filter((k) => k.subChapter === act);
}

export function getKanjiByChar(char: string): KanjiEntry | undefined {
  return KANJI_BY_CHAR[char];
}
