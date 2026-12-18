import { STAGE_1_RAW } from './stage1Data';
import { STAGE_2_RAW } from './stage2Data';
import { STAGE_3_RAW } from './stage3Data';
import { STAGE_4_RAW } from './stage4Data';
import { KANJI_EXTRA_NUANCES } from './kanjiNuances';
import {
  JlptLevel,
  KanjiCategory,
  KanjiEntry,
  KanjiWordExample,
  StageMetadata,
  StageNumber,
} from '../types/kanji';
import { cleanReading, katakanaToHiragana, readingStem } from '../utils/japanese';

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

const JLPT_MAP: Record<string, JlptLevel> = {
  '5': 'N5',
  '4': 'N4',
  '3': 'N3',
  '2': 'N2',
  '1': 'N1',
};

export const STAGE_METADATA: Record<StageNumber, StageMetadata> = {
  1: {
    stage: 1,
    title: 'Stage I · Foundation',
    japaneseTitle: '基礎・日常',
    subtitle: 'Core daily life, nature, and essential anime & manga kanji',
    strokeProfile: '1–12 strokes · Ultra-high frequency',
    defaultRounds: 10,
    mode1ChoiceCount: 6,
    mode2OptionCount: 6,
    mode25SentenceCount: 5,
    accentHex: '#e05246',
  },
  2: {
    stage: 2,
    title: 'Stage II · Fluency',
    japaneseTitle: '日常・少年',
    subtitle: 'School, emotions, shonen action, and conversational compounds',
    strokeProfile: '4–16 strokes · Core media fluency',
    defaultRounds: 12,
    mode1ChoiceCount: 8,
    mode2OptionCount: 8,
    mode25SentenceCount: 5,
    accentHex: '#d98a3c',
  },
  3: {
    stage: 3,
    title: 'Stage III · Narrative',
    japaneseTitle: '物語・深層',
    subtitle: 'Drama, mystery, psychology, tactics, and vivid storytelling',
    strokeProfile: '6–20 strokes · Expressive narrative',
    defaultRounds: 15,
    mode1ChoiceCount: 9,
    mode2OptionCount: 8,
    mode25SentenceCount: 6,
    accentHex: '#c8a24a',
  },
  4: {
    stage: 4,
    title: 'Stage IV · Mastery',
    japaneseTitle: '極・幻想',
    subtitle: 'Literary nuance, sci-fi, fantasy lore, and advanced compounds',
    strokeProfile: '6–29 strokes · Literary & media mastery',
    defaultRounds: 20,
    mode1ChoiceCount: 10,
    mode2OptionCount: 10,
    mode25SentenceCount: 6,
    accentHex: '#7e9bc8',
  },
};

/**
 * Infers the pronunciation of the target kanji inside a given word & reading
 * using the kanji's kun/on reading list (handling rendaku / sokuon shifts).
 */
function inferTargetPronunciation(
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

    const kun = rawKun && rawKun !== '-' ? rawKun.split('・').map((s) => s.trim()).filter(Boolean) : [];
    const on = rawOn && rawOn !== '-' ? rawOn.split('・').map((s) => s.trim()).filter(Boolean) : [];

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

const stage1Entries = parseStageRaw(STAGE_1_RAW, 1, 1);
const stage2Entries = parseStageRaw(STAGE_2_RAW, 2, stage1Entries.length + 1);
const stage3Entries = parseStageRaw(STAGE_3_RAW, 3, stage1Entries.length + stage2Entries.length + 1);
const stage4Entries = parseStageRaw(
  STAGE_4_RAW,
  4,
  stage1Entries.length + stage2Entries.length + stage3Entries.length + 1
);

export const ALL_KANJI: KanjiEntry[] = [
  ...stage1Entries,
  ...stage2Entries,
  ...stage3Entries,
  ...stage4Entries,
];

export const KANJI_BY_STAGE: Record<StageNumber, KanjiEntry[]> = {
  1: stage1Entries,
  2: stage2Entries,
  3: stage3Entries,
  4: stage4Entries,
};

export const KANJI_BY_CHAR: Record<string, KanjiEntry> = Object.fromEntries(
  ALL_KANJI.map((k) => [k.char, k])
);

export function getKanjiByStage(stage: StageNumber): KanjiEntry[] {
  return KANJI_BY_STAGE[stage];
}

export function getKanjiByChar(char: string): KanjiEntry | undefined {
  return KANJI_BY_CHAR[char];
}
