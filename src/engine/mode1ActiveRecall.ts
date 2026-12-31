/**
 * KUROGANE: Mode 1 Round-First Active Recall Engine (Section K1)
 *
 * Implements single-target, round-first Active Recall typing inside Mode 1:
 *   - Builds stable per-kanji association targets (meanings, verified kun/on readings,
 *     and genuine single-word production targets) with strict glyph-to-pronunciation verification.
 *   - Reading tasks NEVER accept copying visible cue words or bare stems when full kun'yomi is asked.
 *   - Word targets NEVER display the expected Japanese word in the cue.
 *   - English meaning recall credits the EXACT resolved valid sense identity rather than overwriting
 *     with an unrelated canonical meaning.
 *   - Plans each round (`single` | `select-all` | `active-recall`) adaptively from target-specific
 *     recognition history, independent recall history, misses, elapsed time, and FSRS retention.
 *   - Builds reading-matched post-round example cards (up to 4) prioritizing missed/locked readings
 *     and learner's Field Archive / Living Japanese learned words.
 *
 * Pure TypeScript: zero CSS/DOM imports.
 */

import { getLexiconForKanji } from '../data/lexiconIndex';
import type {
  KanjiEntry,
  KanjiProgress,
  Mode1ActiveRecallTarget,
  Mode1AnswerTrack,
  Mode1QuestionPromptType,
  Mode1QuestionVariant,
  PlayerSaveData,
} from '../types/kanji';
import {
  cleanReading,
  containsKanji,
  containsLatin,
  isPureKana,
  kanaToRomaji,
  katakanaToHiragana,
  levenshteinDistance,
  readingStem,
  romajiToHiragana,
  stripRomajiMacrons,
} from '../utils/japanese';
import { buildConjugationVocabularyIndex, conjugateLexeme, type ConjugationLexeme } from './japaneseConjugator';
import { resolveCardPromptType } from './kanjiFacetTracker';
import { predictItemDifficulty, type Mode1RoundFormat } from './lumenStakesEngine';

let cachedConjBySurface: Map<string, ConjugationLexeme> | null = null;
function lookupConjugationLexeme(surface: string): ConjugationLexeme | undefined {
  if (!cachedConjBySurface) {
    cachedConjBySurface = new Map();
    for (const lex of buildConjugationVocabularyIndex()) {
      if (!cachedConjBySurface.has(lex.surface)) {
        cachedConjBySurface.set(lex.surface, lex);
      }
    }
  }
  return cachedConjBySurface.get(surface);
}

export interface KanjiCoverageSummary {
  meaningsRecognized: number;
  meaningsIndependent: number;
  meaningsTotal: number;
  readingsRecognized: number;
  readingsIndependent: number;
  readingsTotal: number;
}

export interface ReadingMatchedExample {
  word: string;
  reading: string;
  english: string;
  targetPronunciation: string;
  readingType: 'kun' | 'on' | 'mixed' | 'word';
  source: 'missed' | 'locked' | 'archive' | 'learned' | 'core';
  tagLabel: string;
}

export interface ActiveRecallEvalResult {
  accepted: boolean;
  outcome: 'clean' | 'ambiguous_exact' | 'typo_suggestion' | 'wrong' | 'empty';
  scriptKind: 'kanji' | 'kana' | 'romaji' | 'latin' | 'empty';
  matchedForm?: string;
  /** Authoritative resolved target ID actually answered (e.g. "生:meaning:live" if user typed "live"). */
  resolvedTargetId?: string;
  /** Authoritative canonical form actually answered (preserves typed sense identity!). */
  resolvedForm?: string;
  coachingTip?: string;
  errorReason?: string;
}

export interface PlannedMode1Round {
  char: string;
  promptType: Mode1QuestionPromptType;
  variant: Mode1QuestionVariant;
  format: Mode1RoundFormat;
  activeRecallTarget?: Mode1ActiveRecallTarget;
  readinessScore?: number;
}

const DAY_MS = 86_400_000;

export function normKana(raw: string): string {
  return katakanaToHiragana(cleanReading(raw))
    .replace(/[\s・.,/()（）「」]/g, '')
    .trim();
}

export function normMeaning(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

const RENDAKU_MAP: Record<string, string[]> = {
  か: ['が'], き: ['ぎ'], く: ['ぐ'], け: ['げ'], こ: ['ご'],
  さ: ['ざ'], し: ['じ'], す: ['ず'], せ: ['ぜ'], そ: ['ぞ'],
  た: ['だ'], ち: ['ぢ', 'じ'], つ: ['づ', 'ず'], て: ['で'], と: ['ど'],
  は: ['ば', 'ぱ'], ひ: ['び', 'ぴ'], ふ: ['ぶ', 'ぷ'], へ: ['べ', 'ぺ'], ほ: ['ぼ', 'ぽ'],
};

function expandPronunciationVariants(pron: string, allowSokuon: boolean, allowRendaku: boolean): string[] {
  const base = normKana(pron);
  if (!base) return [];
  const out = new Set<string>([base]);
  if (allowSokuon && base.length >= 2 && /[くきつち]$/.test(base)) {
    out.add(`${base.slice(0, -1)}っ`);
  }
  if (allowRendaku && base.length >= 1) {
    const first = base[0];
    const voiced = RENDAKU_MAP[first];
    if (voiced) {
      for (const v of voiced) {
        out.add(v + base.slice(1));
        if (allowSokuon && base.length >= 2 && /[くきつち]$/.test(base)) {
          out.add(v + base.slice(1, -1) + 'っ');
        }
      }
    }
  }
  return Array.from(out);
}

/**
 * Strictly verifies that `kanjiChar` inside `word` actually carries `pron` at its exact position
 * in `reading`. Prevents substring false positives such as matching いきる/うまれる to 同級生 (どうきゅうせい).
 */
export function verifyKanjiPronunciationPosition(
  kanjiChar: string,
  word: string,
  reading: string,
  pron: string,
  opts?: { allowSokuon?: boolean; expectedOkurigana?: string }
): boolean {
  const wr = normKana(reading);
  const p = normKana(pron);
  if (!wr || !p || !word.includes(kanjiChar)) return false;

  // Standalone single-kanji word: exact full-reading equality only!
  if (word === kanjiChar) {
    return wr === p;
  }

  // Kun'yomi with explicit okurigana (e.g. 生 + きる = 生きる -> いきる):
  // Require the exact surface word or exact prefix + okurigana alignment!
  if (opts?.expectedOkurigana) {
    const okuri = normKana(opts.expectedOkurigana);
    const exactSurface = `${kanjiChar}${okuri}`;
    if (word === exactSurface) return wr === p;
    // Also allow compound ending with exact kun+okurigana if trailing kana matches
    if (word.endsWith(exactSurface) && wr.endsWith(p)) return true;
    return false;
  }

  const idx = word.indexOf(kanjiChar);
  const lastIdx = word.lastIndexOf(kanjiChar);
  const allowSokuon = Boolean(opts?.allowSokuon);

  // Prefix position (first character)
  if (idx === 0) {
    const rest = word.slice(1);
    const variants = expandPronunciationVariants(p, allowSokuon, false);
    if (isPureKana(rest)) {
      const restKana = normKana(rest);
      return variants.some((v) => wr === v + restKana);
    }
    // Multi-kanji compound starting with kanjiChar: require prefix match + remaining morae for other kanji
    return variants.some((v) => wr.startsWith(v) && wr.length > v.length && (v.length >= 2 || word.length === 2));
  }

  // Suffix position (last character)
  if (lastIdx === word.length - 1) {
    const lead = word.slice(0, lastIdx);
    const variants = expandPronunciationVariants(p, false, true);
    if (isPureKana(lead)) {
      const leadKana = normKana(lead);
      return variants.some((v) => wr === leadKana + v);
    }
    // Multi-kanji compound ending with kanjiChar: never match 1-mora substring on 3+ char compounds!
    return variants.some((v) => wr.endsWith(v) && wr.length > v.length && v.length >= 2);
  }

  // Middle character: strict >= 2 mora interior match only
  if (p.length >= 2) {
    const variants = expandPronunciationVariants(p, allowSokuon, true);
    return variants.some((v) => {
      const pos = wr.indexOf(v);
      return pos > 0 && pos + v.length < wr.length;
    });
  }

  return false;
}

interface CuratedReadingAnchor {
  word: string;
  reading: string;
  english: string;
  targetPron: string;
  type: 'kun' | 'on' | 'word';
}

/**
 * Curated reading-to-word-and-gloss anchors for high-frequency polysemous kanji
 * so every kun'yomi and on'yomi pairs with its EXACT authentic Japanese word and English sense
 * (fixes 生: いきる->生きる/to live vs うまれる->生まれる/to be born, 回: まわる->回る/to turn,
 * 毎: ごと->日ごと/every day, etc.).
 */
const CURATED_READING_ANCHORS: Record<string, CuratedReadingAnchor[]> = {
  '生:いきる': [{ word: '生きる', reading: 'いきる', english: 'to live', targetPron: 'いきる', type: 'kun' }],
  '生:うまれる': [{ word: '生まれる', reading: 'うまれる', english: 'to be born', targetPron: 'うまれる', type: 'kun' }],
  '生:うむ': [{ word: '生む', reading: 'うむ', english: 'to give birth to', targetPron: 'うむ', type: 'kun' }],
  '生:なま': [{ word: '生', reading: 'なま', english: 'raw / fresh', targetPron: 'なま', type: 'kun' }],
  '生:はえる': [{ word: '生える', reading: 'はえる', english: 'to grow / sprout', targetPron: 'はえる', type: 'kun' }],
  '生:せい': [
    { word: '生活', reading: 'せいかつ', english: 'daily life', targetPron: 'せい', type: 'on' },
    { word: '学生', reading: 'がくせい', english: 'student', targetPron: 'せい', type: 'on' },
  ],
  '生:しょう': [{ word: '一生', reading: 'いっしょう', english: 'a lifetime', targetPron: 'しょう', type: 'on' }],
  '回:まわる': [{ word: '回る', reading: 'まわる', english: 'to turn / go around', targetPron: 'まわる', type: 'kun' }],
  '回:まわす': [{ word: '回す', reading: 'まわす', english: 'to spin / pass around', targetPron: 'まわす', type: 'kun' }],
  '回:かい': [
    { word: '今回', reading: 'こんかい', english: 'this time', targetPron: 'かい', type: 'on' },
    { word: '回復', reading: 'かいふく', english: 'recovery', targetPron: 'かい', type: 'on' },
  ],
  '水:みず': [{ word: '水', reading: 'みず', english: 'water', targetPron: 'みず', type: 'kun' }],
  '水:すい': [
    { word: '水曜日', reading: 'すいようび', english: 'Wednesday', targetPron: 'すい', type: 'on' },
    { word: '水泳', reading: 'すいえい', english: 'swimming', targetPron: 'すい', type: 'on' },
  ],
  '毎:ごと': [
    { word: '日ごと', reading: 'ひごと', english: 'every day / day by day', targetPron: 'ごと', type: 'kun' },
    { word: '三日ごと', reading: 'みっかごと', english: 'every three days', targetPron: 'ごと', type: 'kun' },
    { word: '回ごと', reading: 'かいごと', english: 'each time / every session', targetPron: 'ごと', type: 'kun' },
  ],
  '毎:まい': [
    { word: '毎日', reading: 'まいにち', english: 'every day', targetPron: 'まい', type: 'on' },
    { word: '毎年', reading: 'まいとし', english: 'every year', targetPron: 'まい', type: 'on' },
  ],
  '矢:や': [{ word: '矢', reading: 'や', english: 'arrow', targetPron: 'や', type: 'kun' }],
  '用:もち': [{ word: '用いる', reading: 'もちいる', english: 'to use / employ', targetPron: 'もちいる', type: 'kun' }],
  '用:もちいる': [{ word: '用いる', reading: 'もちいる', english: 'to use / employ', targetPron: 'もちいる', type: 'kun' }],
  '用:よう': [{ word: '用意', reading: 'ようい', english: 'preparation', targetPron: 'よう', type: 'on' }],
  '行:いく': [{ word: '行く', reading: 'いく', english: 'to go', targetPron: 'いく', type: 'kun' }],
  '行:ゆく': [{ word: '行く', reading: 'ゆく', english: 'to go (literary)', targetPron: 'ゆく', type: 'kun' }],
  '行:おこなう': [{ word: '行う', reading: 'おこなう', english: 'to carry out / hold', targetPron: 'おこなう', type: 'kun' }],
  '行:こう': [{ word: '旅行', reading: 'りょこう', english: 'travel / trip', targetPron: 'こう', type: 'on' }],
  '入:はいる': [{ word: '入る', reading: 'はいる', english: 'to enter', targetPron: 'はいる', type: 'kun' }],
  '入:いれる': [{ word: '入れる', reading: 'いれる', english: 'to put in', targetPron: 'いれる', type: 'kun' }],
  '入:いる': [{ word: '入口', reading: 'いりぐち', english: 'entrance', targetPron: 'いり', type: 'kun' }],
  '入:にゅう': [{ word: '入学', reading: 'にゅうがく', english: 'school admission', targetPron: 'にゅう', type: 'on' }],
  '出:でる': [{ word: '出る', reading: 'でる', english: 'to exit / go out', targetPron: 'でる', type: 'kun' }],
  '出:だす': [{ word: '出す', reading: 'だす', english: 'to take out / submit', targetPron: 'だす', type: 'kun' }],
  '出:しゅつ': [{ word: '出発', reading: 'しゅっぱつ', english: 'departure', targetPron: 'しゅつ', type: 'on' }],
  '上:うえ': [{ word: '上', reading: 'うえ', english: 'above / top', targetPron: 'うえ', type: 'kun' }],
  '上:あがる': [{ word: '上がる', reading: 'あがる', english: 'to rise / go up', targetPron: 'あがる', type: 'kun' }],
  '上:あげる': [{ word: '上げる', reading: 'あげる', english: 'to raise / give', targetPron: 'あげる', type: 'kun' }],
  '上:のぼる': [{ word: '上る', reading: 'のぼる', english: 'to climb / ascend', targetPron: 'のぼる', type: 'kun' }],
  '下:した': [{ word: '下', reading: 'した', english: 'below / under', targetPron: 'した', type: 'kun' }],
  '下:さがる': [{ word: '下がる', reading: 'さがる', english: 'to go down / drop', targetPron: 'さがる', type: 'kun' }],
  '下:さげる': [{ word: '下げる', reading: 'さげる', english: 'to lower', targetPron: 'さげる', type: 'kun' }],
  '下:くだる': [{ word: '下る', reading: 'くだる', english: 'to descend', targetPron: 'くだる', type: 'kun' }],
  '見:みる': [{ word: '見る', reading: 'みる', english: 'to see / look', targetPron: 'みる', type: 'kun' }],
  '見:みえる': [{ word: '見える', reading: 'みえる', english: 'to be visible', targetPron: 'みえる', type: 'kun' }],
  '見:みせる': [{ word: '見せる', reading: 'みせる', english: 'to show', targetPron: 'みせる', type: 'kun' }],
  '食:たべる': [{ word: '食べる', reading: 'たべる', english: 'to eat', targetPron: 'たべる', type: 'kun' }],
  '食:くう': [{ word: '食う', reading: 'くう', english: 'to eat (casual)', targetPron: 'くう', type: 'kun' }],
  '飲:のむ': [{ word: '飲む', reading: 'のむ', english: 'to drink', targetPron: 'のむ', type: 'kun' }],
  '書:かく': [{ word: '書く', reading: 'かく', english: 'to write', targetPron: 'かく', type: 'kun' }],
  '読:よむ': [{ word: '読む', reading: 'よむ', english: 'to read', targetPron: 'よむ', type: 'kun' }],
  '聞:きく': [{ word: '聞く', reading: 'きく', english: 'to listen / ask', targetPron: 'きく', type: 'kun' }],
  '聞:きこえる': [{ word: '聞こえる', reading: 'きこえる', english: 'to be audible', targetPron: 'きこえる', type: 'kun' }],
  '話:はなす': [{ word: '話す', reading: 'はなす', english: 'to speak / talk', targetPron: 'はなす', type: 'kun' }],
  '話:はなし': [{ word: '話', reading: 'はなし', english: 'story / talk', targetPron: 'はなし', type: 'kun' }],
  '言:いう': [{ word: '言う', reading: 'いう', english: 'to say', targetPron: 'いう', type: 'kun' }],
  '来:くる': [{ word: '来る', reading: 'くる', english: 'to come', targetPron: 'くる', type: 'kun' }],
  '買:かう': [{ word: '買う', reading: 'かう', english: 'to buy', targetPron: 'かう', type: 'kun' }],
  '立:たつ': [{ word: '立つ', reading: 'たつ', english: 'to stand', targetPron: 'たつ', type: 'kun' }],
  '休:やすむ': [{ word: '休む', reading: 'やすむ', english: 'to rest', targetPron: 'やすむ', type: 'kun' }],
  '開:あく': [{ word: '開く', reading: 'あく', english: 'to open (intransitive)', targetPron: 'あく', type: 'kun' }],
  '開:あける': [{ word: '開ける', reading: 'あける', english: 'to open (transitive)', targetPron: 'あける', type: 'kun' }],
  '開:ひらく': [{ word: '開く', reading: 'ひらく', english: 'to open wide / hold', targetPron: 'ひらく', type: 'kun' }],
  '日:ひ': [{ word: '日', reading: 'ひ', english: 'day / sun', targetPron: 'ひ', type: 'kun' }],
  '日:か': [{ word: '三日', reading: 'みっか', english: 'three days / 3rd of month', targetPron: 'か', type: 'kun' }],
  '人:ひと': [{ word: '人', reading: 'ひと', english: 'person', targetPron: 'ひと', type: 'kun' }],
  '大:おおきい': [{ word: '大きい', reading: 'おおきい', english: 'big / large', targetPron: 'おおきい', type: 'kun' }],
  '小:ちいさい': [{ word: '小さい', reading: 'ちいさい', english: 'small / little', targetPron: 'ちいさい', type: 'kun' }],
  '新:あたらしい': [{ word: '新しい', reading: 'あたらしい', english: 'new', targetPron: 'あたらしい', type: 'kun' }],
  '古:ふるい': [{ word: '古い', reading: 'ふるい', english: 'old', targetPron: 'ふるい', type: 'kun' }],
  '高:たかい': [{ word: '高い', reading: 'たかい', english: 'high / tall / expensive', targetPron: 'たかい', type: 'kun' }],
  '長:ながい': [{ word: '長い', reading: 'ながい', english: 'long', targetPron: 'ながい', type: 'kun' }],
  '早:はやい': [{ word: '早い', reading: 'はやい', english: 'early / fast', targetPron: 'はやい', type: 'kun' }],
  '空:そら': [{ word: '空', reading: 'そら', english: 'sky', targetPron: 'そら', type: 'kun' }],
  '空:あく': [{ word: '空く', reading: 'あく', english: 'to become empty / free', targetPron: 'あく', type: 'kun' }],
  '空:から': [{ word: '空', reading: 'から', english: 'empty', targetPron: 'から', type: 'kun' }],
  '花:はな': [{ word: '花', reading: 'はな', english: 'flower', targetPron: 'はな', type: 'kun' }],
};

interface ResolvedReadingAnchor {
  word: string;
  reading: string;
  english: string;
  isExactDictionaryForm: boolean;
  isSynthesizedForm?: boolean;
}

/**
 * Finds a STRICTLY VERIFIED example word + English gloss for one specific reading of a kanji.
 * Never performs raw 1-char substring fallback across unrelated compounds!
 */
function findVerifiedAnchorForReading(
  kanji: KanjiEntry,
  rawPron: string,
  kind: 'kun' | 'on'
): ResolvedReadingAnchor | undefined {
  const full = normKana(rawPron);
  if (!full) return undefined;

  // 1. Curated high-frequency reading-sense anchor table (guaranteed authentic gloss!)
  const curated = CURATED_READING_ANCHORS[`${kanji.char}:${full}`];
  if (curated && curated.length > 0) {
    const c = curated[0];
    return {
      word: c.word,
      reading: c.reading,
      english: c.english,
      isExactDictionaryForm: c.word === kanji.char || (kind === 'kun' && rawPron.includes('.') && c.word === `${kanji.char}${normKana(rawPron.split('.')[1] ?? '')}`),
    };
  }

  const lexicon = getLexiconForKanji(kanji.char);

  // 2. Kun'yomi WITH okurigana (e.g. "まわ.る" -> expected exact word "回る", reading "まわる")
  if (kind === 'kun' && rawPron.includes('.')) {
    const okuri = normKana(rawPron.slice(rawPron.indexOf('.') + 1));
    const expectedSurface = `${kanji.char}${okuri}`;

    const conjHit = lookupConjugationLexeme(expectedSurface);
    if (conjHit && normKana(conjHit.reading) === full) {
      return {
        word: conjHit.surface,
        reading: conjHit.reading,
        english: conjHit.meaning,
        isExactDictionaryForm: true,
      };
    }

    const exHit = kanji.examples.find(
      (ex) => ex.word === expectedSurface && normKana(ex.reading) === full
    );
    if (exHit) {
      return {
        word: exHit.word,
        reading: exHit.reading,
        english: exHit.english,
        isExactDictionaryForm: true,
      };
    }

    const lexExact = lexicon.find(
      (w) => w.word === expectedSurface && normKana(w.reading) === full
    );
    if (lexExact) {
      return {
        word: lexExact.word,
        reading: lexExact.reading,
        english: lexExact.meaning,
        isExactDictionaryForm: true,
      };
    }

    // Do NOT grab unrelated compounds (like 着回し or 同級生)! Synthesize the clean dictionary surface.
    return {
      word: expectedSurface,
      reading: full,
      english: kanji.meaning,
      isExactDictionaryForm: true,
      isSynthesizedForm: true,
    };
  }

  // 3. Kun'yomi WITHOUT okurigana (standalone noun/stem, e.g. 水 -> みず, 花 -> はな)
  if (kind === 'kun') {
    const exExact = kanji.examples.find(
      (ex) => ex.word === kanji.char && normKana(ex.reading) === full
    );
    if (exExact) {
      return { word: exExact.word, reading: exExact.reading, english: exExact.english, isExactDictionaryForm: true };
    }
    const lexExact = lexicon.find(
      (w) => w.word === kanji.char && normKana(w.reading) === full
    );
    if (lexExact) {
      return { word: lexExact.word, reading: lexExact.reading, english: lexExact.meaning, isExactDictionaryForm: true };
    }
    const exPos = kanji.examples.find(
      (ex) =>
        normKana(ex.targetPronunciation) === full &&
        verifyKanjiPronunciationPosition(kanji.char, ex.word, ex.reading, full)
    );
    if (exPos) {
      return { word: exPos.word, reading: exPos.reading, english: exPos.english, isExactDictionaryForm: false };
    }
    const lexPos = lexicon.find((w) =>
      verifyKanjiPronunciationPosition(kanji.char, w.word, w.reading, full)
    );
    if (lexPos) {
      return { word: lexPos.word, reading: lexPos.reading, english: lexPos.meaning, isExactDictionaryForm: false };
    }
    return undefined;
  }

  // 4. On'yomi: require positional glyph-to-pronunciation verification!
  const exOn = kanji.examples.find(
    (ex) =>
      normKana(ex.targetPronunciation) === full &&
      verifyKanjiPronunciationPosition(kanji.char, ex.word, ex.reading, full, { allowSokuon: true })
  );
  if (exOn) {
    return { word: exOn.word, reading: exOn.reading, english: exOn.english, isExactDictionaryForm: false };
  }
  const lexOn = lexicon.find((w) =>
    verifyKanjiPronunciationPosition(kanji.char, w.word, w.reading, full, { allowSokuon: true })
  );
  if (lexOn) {
    return { word: lexOn.word, reading: lexOn.reading, english: lexOn.meaning, isExactDictionaryForm: false };
  }

  return undefined;
}

/**
 * Estimates explicit intrinsic difficulty (0.15..0.95) for one specific association target.
 * Uses character rank, stage, JLPT, mora/okurigana length, and target kind without
 * inventing fake corpus frequency for unknown senses.
 */
function targetIntrinsicDifficulty(
  kanji: KanjiEntry,
  kind: 'meaning' | 'reading' | 'word',
  canonical: string,
  isPrimary: boolean
): number {
  const rankPrior = clamp(Math.log10(Math.max(10, kanji.freqRank || 800)) / 3.5, 0.12, 0.72);
  const stagePrior = clamp(((kanji.stage || 1) - 1) * 0.06, 0, 0.36);
  const primaryAdj = isPrimary ? -0.08 : 0.1;
  const lenAdj = kind === 'word' ? 0.08 : canonical.length >= 4 ? 0.07 : 0;
  return Number(clamp(0.2 + rankPrior * 0.45 + stagePrior + primaryAdj + lenAdj, 0.15, 0.95).toFixed(2));
}

/**
 * Returns deduplicated, curated Mode 1 association targets for a single kanji:
 *   1. Verified kun'yomi & on'yomi reading targets (kana/romaji ONLY; never accepts copying visible cues!)
 *   2. Curated single-word production targets (`kind: 'word'`; cue NEVER displays the answer word!)
 *   3. Deduplicated canonical English meaning targets (honest sense attribution!)
 */
export function buildKanjiAssociationTargets(kanji: KanjiEntry): Mode1ActiveRecallTarget[] {
  const targets: Mode1ActiveRecallTarget[] = [];
  const seenReadingKeys = new Set<string>();
  const seenWordKeys = new Set<string>();
  const seenMeaningKeys = new Set<string>();

  // 1. Verified kun'yomi reading targets (full kun+okurigana ONLY; NO bare-stem bypass; NO copied kanji!)
  kanji.kun.forEach((raw, idx) => {
    const full = normKana(raw);
    const stem = normKana(readingStem(raw));
    if (!full || seenReadingKeys.has(full)) return;
    seenReadingKeys.add(full);

    const hasOkurigana = raw.includes('.');
    const anchor = findVerifiedAnchorForReading(kanji, raw, 'kun');
    const gloss = anchor?.english ?? kanji.meaning;
    // If catalog omitted okurigana on a curated kun verb (e.g. 用: もち -> 用いる/もちいる),
    // accept the full authentic dictionary reading cleanly alongside the catalog key!
    const canonicalFull =
      !hasOkurigana && anchor && anchor.reading && anchor.reading.startsWith(full) && anchor.word.startsWith(kanji.char) && anchor.word.length > 1
        ? normKana(anchor.reading)
        : full;
    const acceptedKanaList = canonicalFull !== full ? [canonicalFull, full] : [full];

    const cuePrimary = anchor
      ? anchor.word === kanji.char
        ? `${kanji.char} ("${anchor.english}")`
        : `${anchor.word} ("${anchor.english}")`
      : `${kanji.char} ("${kanji.meaning}")`;
    const cueSublabel =
      hasOkurigana || canonicalFull !== full
        ? `Type the full kun'yomi reading in hiragana or romaji for ${anchor?.word ?? kanji.char}`
        : `Type the kun'yomi reading in hiragana or romaji for 「${kanji.char}」`;

    targets.push({
      targetId: `${kanji.char}:kun:${canonicalFull}`,
      kanjiChar: kanji.char,
      kind: 'reading',
      cuePrimary,
      cueSublabel,
      expectedCanonical: canonicalFull,
      acceptedExact: acceptedKanaList,
      acceptedKana: acceptedKanaList,
      // Reading recall NEVER accepts copying the displayed kanji word!
      acceptedKanji: undefined,
      readingKind: 'kun',
      kunStem: hasOkurigana && stem && stem !== full ? stem : undefined,
      meaningGloss: anchor ? `${anchor.word}: ${gloss}` : `${kanji.meaning} (kun'yomi)`,
      exampleWord: anchor?.word,
      exampleReading: anchor?.reading,
      exampleEnglish: anchor?.english,
      intrinsicDifficulty: targetIntrinsicDifficulty(kanji, 'reading', full, idx === 0),
    });

    // Also create a genuine single-word production target for standalone meaning-bearing kun words
    // ONLY when we have a verified non-synthesized gloss, and cue NEVER displays the Japanese word!
    if (
      anchor &&
      !anchor.isSynthesizedForm &&
      anchor.isExactDictionaryForm &&
      anchor.english &&
      !seenWordKeys.has(anchor.word) &&
      seenWordKeys.size < 2
    ) {
      seenWordKeys.add(anchor.word);
      targets.push({
        targetId: `${kanji.char}:word:${anchor.word}`,
        kanjiChar: kanji.char,
        kind: 'word',
        cuePrimary: `"${anchor.english}"`,
        cueSublabel: `Type the Japanese word using 「${kanji.char}」 (kanji, hiragana, or romaji)`,
        expectedCanonical: anchor.word,
        acceptedExact: [anchor.word, full],
        acceptedKana: [full],
        acceptedKanji: [anchor.word],
        readingKind: 'word',
        meaningGloss: anchor.english,
        exampleWord: anchor.word,
        exampleReading: full,
        exampleEnglish: anchor.english,
        intrinsicDifficulty: targetIntrinsicDifficulty(kanji, 'word', anchor.word, idx === 0),
      });
    }
  });

  // 2. Verified on'yomi reading targets (framed in a verified compound when available; kana/romaji ONLY!)
  kanji.on.forEach((raw, idx) => {
    const full = normKana(raw);
    if (!full || seenReadingKeys.has(full)) return;
    seenReadingKeys.add(full);

    const anchor = findVerifiedAnchorForReading(kanji, raw, 'on');
    const acceptedKana = anchor ? Array.from(new Set([full, normKana(anchor.reading)])) : [full];

    targets.push({
      targetId: `${kanji.char}:on:${full}`,
      kanjiChar: kanji.char,
      kind: 'reading',
      cuePrimary: anchor ? `${anchor.word} ("${anchor.english}")` : `${kanji.char} ("${kanji.meaning}" · on'yomi)`,
      cueSublabel: anchor
        ? `Type how 「${kanji.char}」 is read inside ${anchor.word} (hiragana or romaji)`
        : `Type the on'yomi reading in hiragana or romaji for 「${kanji.char}」`,
      expectedCanonical: full,
      acceptedExact: acceptedKana,
      acceptedKana,
      // Reading recall NEVER accepts copying the displayed compound!
      acceptedKanji: undefined,
      readingKind: 'on',
      meaningGloss: anchor ? `${anchor.word}: ${anchor.english}` : `${kanji.meaning} (on'yomi)`,
      exampleWord: anchor?.word,
      exampleReading: anchor?.reading,
      exampleEnglish: anchor?.english,
      intrinsicDifficulty: targetIntrinsicDifficulty(kanji, 'reading', full, kanji.kun.length === 0 && idx === 0),
    });
  });

  // 3. Curated simple compound single-word targets (`kind: 'word'`)
  // Cue shows ONLY the English meaning + single target kanji hint (NEVER displays the answer word!)
  const compoundCandidates: Array<{ word: string; reading: string; english: string; priority: number }> = [];
  for (const ex of kanji.examples) {
    const hira = normKana(ex.reading);
    if (
      ex.word.includes(kanji.char) &&
      ex.word.length >= 2 &&
      ex.word.length <= 3 &&
      hira.length >= 2 &&
      hira.length <= 6 &&
      ex.english &&
      !seenWordKeys.has(ex.word)
    ) {
      compoundCandidates.push({
        word: ex.word,
        reading: hira,
        english: ex.english,
        priority: ex.word.length === 2 ? 100 : 85,
      });
    }
  }
  if (compoundCandidates.length === 0) {
    for (const w of getLexiconForKanji(kanji.char)) {
      const hira = normKana(w.reading);
      if (
        w.word.includes(kanji.char) &&
        w.word.length >= 2 &&
        w.word.length <= 3 &&
        hira.length >= 2 &&
        hira.length <= 6 &&
        w.meaning &&
        !seenWordKeys.has(w.word)
      ) {
        compoundCandidates.push({
          word: w.word,
          reading: hira,
          english: w.meaning,
          priority: (w.domain === 'daily' ? 75 : 55) + (w.word.length === 2 ? 12 : 0),
        });
      }
    }
  }
  compoundCandidates.sort((a, b) => b.priority - a.priority || a.reading.length - b.reading.length);
  for (const cand of compoundCandidates) {
    if (seenWordKeys.size >= 2) break;
    if (seenWordKeys.has(cand.word)) continue;
    seenWordKeys.add(cand.word);
    targets.push({
      targetId: `${kanji.char}:word:${cand.word}`,
      kanjiChar: kanji.char,
      kind: 'word',
      cuePrimary: `"${cand.english}"`,
      cueSublabel: `Type the Japanese word containing 「${kanji.char}」 (kanji, hiragana, or romaji)`,
      expectedCanonical: cand.word,
      acceptedExact: [cand.word, cand.reading],
      acceptedKana: [cand.reading],
      acceptedKanji: [cand.word],
      readingKind: 'word',
      meaningGloss: cand.english,
      exampleWord: cand.word,
      exampleReading: cand.reading,
      exampleEnglish: cand.english,
      intrinsicDifficulty: targetIntrinsicDifficulty(kanji, 'word', cand.word, false),
    });
  }

  // 4. Curated English meaning targets (deduplicated canonical senses)
  const rawMeanings = [kanji.meaning, ...(kanji.altMeanings ?? [])];
  rawMeanings.forEach((raw, idx) => {
    const clean = normMeaning(raw);
    if (!clean || seenMeaningKeys.has(clean)) return;
    seenMeaningKeys.add(clean);
    targets.push({
      targetId: `${kanji.char}:meaning:${clean}`,
      kanjiChar: kanji.char,
      kind: 'meaning',
      cuePrimary: kanji.char,
      cueSublabel: idx === 0 ? 'Type an English meaning for this kanji' : 'Type another valid English meaning for this kanji',
      expectedCanonical: raw.trim(),
      acceptedExact: [clean],
      meaningGloss: raw.trim(),
      intrinsicDifficulty: targetIntrinsicDifficulty(kanji, 'meaning', clean, idx === 0),
    });
  });

  return targets;
}

/**
 * Computes compact curated Mode 1 coverage summary for the card header:
 *   e.g. "Meanings 2/4 · Readings 1/3"
 * Distinguishes recognized vs independently recalled using `targetHistory` + legacy sets.
 */
export function computeKanjiCoverageSummary(
  kanji: KanjiEntry,
  progress?: KanjiProgress
): KanjiCoverageSummary {
  const uniqueMeanings = new Set<string>();
  for (const m of [kanji.meaning, ...(kanji.altMeanings ?? [])]) {
    const n = normMeaning(m);
    if (n) uniqueMeanings.add(n);
  }
  const meaningsTotal = Math.max(1, uniqueMeanings.size);

  const uniqueReadings = new Set<string>();
  for (const r of [...kanji.kun, ...kanji.on]) {
    const n = normKana(r);
    if (n) uniqueReadings.add(n);
  }
  const readingsTotal = Math.max(1, uniqueReadings.size);

  const hist = progress?.targetHistory ?? {};
  const masteredMeanings = new Set((progress?.masteredMeanings ?? []).map(normMeaning));
  const masteredReadings = new Set((progress?.masteredReadings ?? []).map(normKana));
  const typedReadings = new Set((progress?.typedReadings ?? []).map(normKana));

  let meaningsRecognized = 0;
  let meaningsIndependent = 0;
  for (const m of uniqueMeanings) {
    const h = hist[`${kanji.char}:meaning:${m}`];
    if ((h?.independentRecallPasses ?? 0) > 0) {
      meaningsIndependent += 1;
      meaningsRecognized += 1;
    } else if ((h?.recognitionPasses ?? 0) > 0 || masteredMeanings.has(m)) {
      meaningsRecognized += 1;
    }
  }

  let readingsRecognized = 0;
  let readingsIndependent = 0;
  for (const r of uniqueReadings) {
    const hKun = hist[`${kanji.char}:kun:${r}`];
    const hOn = hist[`${kanji.char}:on:${r}`];
    const ind = (hKun?.independentRecallPasses ?? 0) + (hOn?.independentRecallPasses ?? 0);
    const rec = (hKun?.recognitionPasses ?? 0) + (hOn?.recognitionPasses ?? 0);
    if (ind > 0 || typedReadings.has(r)) {
      readingsIndependent += 1;
      readingsRecognized += 1;
    } else if (rec > 0 || masteredReadings.has(r)) {
      readingsRecognized += 1;
    }
  }

  return {
    meaningsRecognized,
    meaningsIndependent,
    meaningsTotal,
    readingsRecognized,
    readingsIndependent,
    readingsTotal,
  };
}

/** Typing-specific speed par (never reuses MCQ reaction speed!). */
export function computeTypingParMs(target: Mode1ActiveRecallTarget): number {
  const baseLen = target.kind === 'word' && target.exampleReading
    ? target.exampleReading.length
    : target.expectedCanonical.length;
  const len = Math.max(1, baseLen);
  const kindBonus = target.kind === 'word' ? 900 : target.kind === 'meaning' ? 400 : 0;
  return Math.round(clamp(4500 + len * 550 + kindBonus, 4800, 13_000));
}

/**
 * Checks whether the learner has genuine prior recognition/exposure on ONE SPECIFIC target
 * (never treating an unrelated meaning solve as proof that an untaught reading was seen!).
 */
function hasSpecificTargetRecognition(
  target: Mode1ActiveRecallTarget,
  progress?: KanjiProgress
): boolean {
  if (!progress) return false;
  const h = progress.targetHistory?.[target.targetId];
  if (h && (h.recognitionPasses >= 1 || h.independentRecallPasses >= 1)) {
    return true;
  }
  if (target.kind === 'meaning') {
    const clean = normMeaning(target.expectedCanonical);
    return (progress.masteredMeanings ?? []).some((m) => normMeaning(m) === clean);
  }
  if (target.kind === 'reading') {
    const clean = normKana(target.expectedCanonical);
    const hasRead = (progress.masteredReadings ?? []).some((r) => normKana(r) === clean);
    const hasTyped = (progress.typedReadings ?? []).some((r) => normKana(r) === clean);
    return hasRead || hasTyped;
  }
  // kind === 'word': eligible if the word itself was recognized/typed OR its underlying
  // reading has already been independently recalled (Recognition -> Reading Recall -> Word Production!).
  const wordSurface = target.expectedCanonical;
  const wordReading = normKana(target.exampleReading ?? '');
  if ((progress.masteredHiraganaWords ?? []).includes(wordSurface)) return true;
  if ((progress.typedWordIds ?? []).includes(wordSurface)) return true;
  if (wordReading && (progress.typedReadings ?? []).some((r) => normKana(r) === wordReading)) {
    return true;
  }
  if (wordReading && progress.targetHistory) {
    const kunH = progress.targetHistory[`${target.kanjiChar}:kun:${wordReading}`];
    const onH = progress.targetHistory[`${target.kanjiChar}:on:${wordReading}`];
    if ((kunH?.independentRecallPasses ?? 0) >= 1) return true;
    if ((onH?.independentRecallPasses ?? 0) >= 1) return true;
  }
  return false;
}

/**
 * Computes a calibrated target-specific Active Recall readiness score (0..1)
 * using target recognition history, independent recall history, misses, elapsed time,
 * pace ratio, and FSRS/Bayesian `predictItemDifficulty`.
 */
function scoreTargetActiveRecallReadiness(params: {
  kanji: KanjiEntry;
  target: Mode1ActiveRecallTarget;
  progress?: KanjiProgress;
  promptType: Mode1QuestionPromptType;
  difficulty: 'guided' | 'adaptive' | 'hard';
  choiceCount: number;
  nowMs: number;
  allowColdHardProbe: boolean;
}): { eligible: boolean; score: number; predictedProb: number } {
  const { kanji, target, progress, promptType, difficulty, choiceCount, nowMs, allowColdHardProbe } = params;
  const specificRecognized = hasSpecificTargetRecognition(target, progress);
  if (!specificRecognized && !allowColdHardProbe) {
    return { eligible: false, score: 0, predictedProb: 0 };
  }

  const pred = predictItemDifficulty({
    kanji,
    progress,
    promptType,
    format: 'active_recall',
    targetKey: target.targetId,
    choiceCount,
    difficulty,
    nowMs,
  });

  const h = progress?.targetHistory?.[target.targetId];
  const recPasses = h?.recognitionPasses ?? (specificRecognized ? 1 : 0);
  const indPasses = h?.independentRecallPasses ?? 0;
  const misses = h?.misses ?? 0;
  const lastCleanAt = h?.lastCleanAt ?? 0;
  const daysSinceClean = lastCleanAt > 0 ? Math.max(0, (nowMs - lastCleanAt) / DAY_MS) : 999;
  const paceRatio = h?.ewmaPaceRatio ?? 1.0;

  // Desirable difficulty curve centered around predicted success probability ~0.62
  const desirablePeak = 1 - Math.min(1, Math.abs(pred.predictedSuccessProb - 0.62) / 0.55);
  let score = 0.25 + desirablePeak * 0.35;

  // Recognized cleanly in MCQ/reading track, not yet proven via independent Active Recall!
  if (recPasses >= 1 && indPasses === 0) {
    score += 0.28;
  } else if (indPasses >= 1 && daysSinceClean >= 1.0) {
    // Spaced review consolidation after >= 1 day gap!
    score += clamp(0.16 + Math.min(0.22, Math.log1p(daysSinceClean) * 0.08), 0.16, 0.38);
  } else if (indPasses >= 1 && daysSinceClean < 0.25) {
    // Recently independently recalled within last 6 hours -> cool down so we don't spam!
    score -= 0.42;
  }

  // Prior miss followed by recognition -> high-value active consolidation!
  if (misses > 0 && recPasses >= 1) {
    score += 0.14;
  } else if (misses >= 2 && recPasses === 0) {
    // Struggling without even recognition yet -> step back to recognition MCQ first!
    score -= 0.32;
  }

  // Smooth fast recognition pace signals readiness to graduate to typing recall
  if (recPasses >= 1 && paceRatio <= 1.05) {
    score += 0.08;
  }

  // Cold Hard Crucible probe (only when learner has zero recognized targets in pool and explicitly picked Hard)
  if (!specificRecognized && allowColdHardProbe) {
    score = 0.46 - target.intrinsicDifficulty * 0.15;
  }

  return {
    eligible: true,
    score: Number(clamp(score, 0, 1).toFixed(3)),
    predictedProb: pred.predictedSuccessProb,
  };
}

/**
 * Pre-card adaptive round planner (K1): selects whether THIS round is `'active-recall'`,
 * `'single'`, or `'select-all'` AND selects the exact single target BEFORE rendering
 * or generating any AI.RI voice/dialogue.
 *
 * Uses target-specific recognition history, independent recall history, misses, elapsed time,
 * pace, and FSRS/Bayesian `predictItemDifficulty` (no rigid modulo placement, no untaught
 * reading ambushes after unrelated meaning solves!).
 */
export function planMode1QuestionFormat(params: {
  kanji: KanjiEntry;
  progress?: KanjiProgress;
  promptType: Mode1QuestionPromptType;
  answerTrack: Mode1AnswerTrack;
  difficulty: 'guided' | 'adaptive' | 'hard';
  selectAllEnabled: boolean;
  questionIndex: number;
  totalRounds: number;
  activeRecallCountSoFar: number;
  choiceCount?: number;
  previousWasActiveRecall?: boolean;
  nowMs?: number;
}): {
  variant: Mode1QuestionVariant;
  activeRecallTarget?: Mode1ActiveRecallTarget;
  readinessScore?: number;
} {
  const {
    kanji,
    progress,
    promptType,
    difficulty,
    selectAllEnabled,
    questionIndex,
    totalRounds,
    activeRecallCountSoFar,
    choiceCount = 8,
    previousWasActiveRecall = false,
    nowMs = Date.now(),
  } = params;

  const maxRecallThisSession = Math.max(
    1,
    Math.round(totalRounds * (difficulty === 'hard' ? 0.45 : difficulty === 'adaptive' ? 0.35 : 0.2))
  );

  // Avoid back-to-back monotony on Guided/Adaptive; allow Card 0 only on Hard with prior recognition
  const canConsiderActiveRecall =
    activeRecallCountSoFar < maxRecallThisSession &&
    !(previousWasActiveRecall && difficulty !== 'hard') &&
    (questionIndex > 0 || (difficulty === 'hard' && Boolean(progress && (progress.seenCount ?? 0) > 0)));

  if (canConsiderActiveRecall) {
    const targets = buildKanjiAssociationTargets(kanji);
    const pool =
      promptType === 'hiragana'
        ? targets.filter((t) => t.kind === 'reading' || t.kind === 'word')
        : targets.filter((t) => t.kind === 'meaning');

    // On Hard Crucible ONLY, if a kanji has zero track-specific recognition yet AND this is
    // a spaced probe slot (never back-to-back, at most 1 cold probe per 3 rounds), allow testing
    // the primary reading/meaning target directly so fresh Hard Crucible runs stay demanding!
    const hasAnyRecognizedInPool = pool.some((t) => hasSpecificTargetRecognition(t, progress));
    const allowColdHardProbe =
      difficulty === 'hard' &&
      !hasAnyRecognizedInPool &&
      !previousWasActiveRecall &&
      questionIndex > 0 &&
      activeRecallCountSoFar < Math.max(1, Math.floor((questionIndex + 1) / 3));

    const scored = pool
      .map((target, idx) => {
        const allowColdForThis = allowColdHardProbe && idx === 0 && target.kind !== 'word';
        const evalRes = scoreTargetActiveRecallReadiness({
          kanji,
          target,
          progress,
          promptType,
          difficulty,
          choiceCount,
          nowMs,
          allowColdHardProbe: allowColdForThis,
        });
        return { target, ...evalRes };
      })
      .filter((x) => x.eligible)
      .sort((a, b) => b.score - a.score || a.target.intrinsicDifficulty - b.target.intrinsicDifficulty);

    const best = scored[0];
    const threshold =
      difficulty === 'hard' ? 0.36 : difficulty === 'adaptive' ? 0.50 : 0.60;

    if (best && best.score >= threshold) {
      let chosenTarget = best.target;
      // If secondary meaning target was chosen and learner already proved other senses,
      // clarify the prompt so the learner knows to recall an additional valid sense!
      if (chosenTarget.kind === 'meaning') {
        const proven = new Set<string>();
        for (const m of progress?.masteredMeanings ?? []) {
          const n = normMeaning(m);
          if (n) proven.add(n);
        }
        const chosenNorm = normMeaning(chosenTarget.expectedCanonical);
        const alreadyProvenOther = Array.from(proven).filter((m) => m !== chosenNorm);
        if (alreadyProvenOther.length > 0 && !proven.has(chosenNorm)) {
          chosenTarget = {
            ...chosenTarget,
            excludedMeanings: alreadyProvenOther,
            cueSublabel: `Type another English meaning for 「${kanji.char}」 (other than "${alreadyProvenOther[0]}")`,
          };
        }
      }
      return {
        variant: 'active-recall',
        activeRecallTarget: chosenTarget,
        readinessScore: best.score,
      };
    }
  }

  // Regular choice rounds: select-all when multi-target kanji has >= 2 valid targets and
  // learner already has initial familiarity (or adaptive spacing) rather than rigid modulo only.
  if (!selectAllEnabled) return { variant: 'single' };
  const validTargetsCount =
    promptType === 'hiragana'
      ? new Set([...kanji.kun, ...kanji.on].map(normKana).filter(Boolean)).size
      : new Set([kanji.meaning, ...(kanji.altMeanings ?? [])].map(normMeaning).filter(Boolean)).size;

  if (validTargetsCount < 2) return { variant: 'single' };

  const seenTrack =
    promptType === 'hiragana'
      ? (progress?.readingSeenCount ?? 0) > 0
      : (progress?.seenCount ?? 0) > 0;
  const shouldSelectAll =
    (seenTrack && questionIndex % 3 === 1) ||
    (difficulty === 'hard' && questionIndex % 4 === 2) ||
    (!seenTrack && difficulty !== 'guided' && questionIndex % 5 === 3);
  return { variant: shouldSelectAll ? 'select-all' : 'single' };
}

/**
 * Deterministically plans EVERY round in a Mode 1 session queue BEFORE launch so Setup Preview,
 * `computeMode1SessionStakes`, AI.RI opening context, and live gameplay all agree 1-for-1!
 */
export function planMode1SessionFormats(params: {
  queue: KanjiEntry[];
  progressMap: Record<string, KanjiProgress>;
  answerTrack: Mode1AnswerTrack;
  difficulty: 'guided' | 'adaptive' | 'hard';
  selectAllEnabled: boolean;
  choiceCount: number;
  nowMs?: number;
}): PlannedMode1Round[] {
  const { queue, progressMap, answerTrack, difficulty, selectAllEnabled, choiceCount, nowMs = Date.now() } = params;
  const planned: PlannedMode1Round[] = [];
  let activeRecallSoFar = 0;
  let prevWasActiveRecall = false;

  for (let i = 0; i < queue.length; i++) {
    const kanji = queue[i];
    const progress = progressMap[kanji.char];
    const promptType = resolveCardPromptType({
      track: answerTrack,
      kanji,
      progress,
      questionIndex: i,
    });
    const res = planMode1QuestionFormat({
      kanji,
      progress,
      promptType,
      answerTrack,
      difficulty,
      selectAllEnabled,
      questionIndex: i,
      totalRounds: queue.length,
      activeRecallCountSoFar: activeRecallSoFar,
      choiceCount,
      previousWasActiveRecall: prevWasActiveRecall,
      nowMs,
    });
    const format: Mode1RoundFormat =
      res.variant === 'active-recall'
        ? 'active_recall'
        : res.variant === 'select-all'
          ? 'select-all'
          : 'single';
    if (res.variant === 'active-recall') {
      activeRecallSoFar += 1;
      prevWasActiveRecall = true;
    } else {
      prevWasActiveRecall = false;
    }
    planned.push({
      char: kanji.char,
      promptType,
      variant: res.variant,
      format,
      activeRecallTarget: res.activeRecallTarget,
      readinessScore: res.readinessScore,
    });
  }

  return planned;
}

/**
 * Evaluates a player's typed answer EXCLUSIVELY against the round's intended target
 * and verified acceptable equivalents. NEVER substitutes unrelated lexicon words,
 * NEVER allows copying visible cues on reading tasks, NEVER passes bare stems when
 * full kun'yomi is asked, and ALWAYS credits the exact valid English sense answered.
 */
export function evaluateActiveRecallSubmission(params: {
  rawInput: string;
  target: Mode1ActiveRecallTarget;
  kanji: KanjiEntry;
}): ActiveRecallEvalResult {
  const { rawInput, target, kanji } = params;
  const trimmed = rawInput.normalize('NFKC').trim();
  if (!trimmed) {
    return {
      accepted: false,
      outcome: 'empty',
      scriptKind: 'empty',
      errorReason: 'Type your answer before submitting.',
    };
  }

  const hasKanji = containsKanji(trimmed);
  const hasLatin = containsLatin(trimmed);
  const pureKana = isPureKana(trimmed);
  const scriptKind: ActiveRecallEvalResult['scriptKind'] = hasKanji
    ? 'kanji'
    : pureKana
      ? 'kana'
      : hasLatin
        ? target.kind === 'meaning'
          ? 'latin'
          : 'romaji'
        : 'empty';

  // ---------------------------------------------------------------------------
  // A. ENGLISH MEANING ACTIVE RECALL (honest exact-sense identity attribution!)
  // ---------------------------------------------------------------------------
  if (target.kind === 'meaning') {
    const cleanIn = normMeaning(trimmed);
    const expectedNorm = normMeaning(target.expectedCanonical);
    const expectedSet = new Set<string>([
      expectedNorm,
      ...target.acceptedExact.map(normMeaning),
    ]);

    if (expectedSet.has(cleanIn)) {
      return {
        accepted: true,
        outcome: 'clean',
        scriptKind: 'latin',
        matchedForm: target.expectedCanonical,
        resolvedForm: target.expectedCanonical,
        resolvedTargetId: target.targetId,
      };
    }

    // Build exact canonical sense map from allMeanings (splitting slash-bundled glosses like "birth / raw" cleanly)
    const canonicalSenseByNorm = new Map<string, string>();
    const rawPool = [kanji.meaning, ...(kanji.altMeanings ?? []), ...kanji.allMeanings];
    for (const rawM of rawPool) {
      const fullNorm = normMeaning(rawM);
      if (fullNorm && !canonicalSenseByNorm.has(fullNorm)) {
        canonicalSenseByNorm.set(fullNorm, rawM.trim());
      }
      if (rawM.includes('/')) {
        for (const piece of rawM.split('/')) {
          const pieceNorm = normMeaning(piece);
          if (pieceNorm && !canonicalSenseByNorm.has(pieceNorm)) {
            canonicalSenseByNorm.set(pieceNorm, piece.trim());
          }
        }
      }
    }

    const otherMatchedSense = canonicalSenseByNorm.get(cleanIn);
    if (otherMatchedSense) {
      const excluded = new Set((target.excludedMeanings ?? []).map(normMeaning));
      if (excluded.has(cleanIn)) {
        return {
          accepted: false,
          outcome: 'typo_suggestion',
          scriptKind: 'latin',
          coachingTip: `You already proved "${otherMatchedSense}". Try another valid English meaning for 「${target.kanjiChar}」.`,
        };
      }
      // Credit the EXACT valid sense typed by the learner, NEVER overwriting expectedCanonical!
      return {
        accepted: true,
        outcome: 'clean',
        scriptKind: 'latin',
        matchedForm: otherMatchedSense,
        resolvedForm: otherMatchedSense,
        resolvedTargetId: `${kanji.char}:meaning:${normMeaning(otherMatchedSense)}`,
        coachingTip:
          normMeaning(otherMatchedSense) !== expectedNorm
            ? `Credited your recalled sense "${otherMatchedSense}".`
            : undefined,
      };
    }

    // Check 1-edit English typo as coaching suggestion only (never auto-accept!)
    const dist = levenshteinDistance(cleanIn, expectedNorm);
    if (dist === 1 && cleanIn.length >= 3) {
      return {
        accepted: false,
        outcome: 'typo_suggestion',
        scriptKind: 'latin',
        coachingTip: `Close spelling! Check your English spelling for 「${target.kanjiChar}」 and retype accurately.`,
      };
    }
    return {
      accepted: false,
      outcome: 'wrong',
      scriptKind: 'latin',
      errorReason: `Not a valid meaning for 「${target.kanjiChar}」. Try again or use "I don't know".`,
    };
  }

  // ---------------------------------------------------------------------------
  // B. READING & SINGLE-WORD ACTIVE RECALL
  // ---------------------------------------------------------------------------
  const asHira = pureKana
    ? katakanaToHiragana(trimmed).replace(/[\s・.]/g, '')
    : hasLatin
      ? romajiToHiragana(trimmed)
      : '';
  const asRom = hasLatin ? stripRomajiMacrons(trimmed, true) : '';

  const exactKanaSet = new Set((target.acceptedKana ?? target.acceptedExact).map(normKana).filter(Boolean));
  const exactKanjiSet = new Set((target.acceptedKanji ?? []).map((s) => s.trim()).filter(Boolean));

  // 1. Kanji input handling:
  //    - On `kind === 'reading'`: STRICTLY REJECTED (copying visible cues or typing kanji NEVER proves reading recall!).
  //    - On `kind === 'word'`: ACCEPTED when matching expected Japanese word (or valid conjugated form)
  //      AND verified NOT copied verbatim from `cuePrimary`!
  if (hasKanji) {
    if (target.kind === 'reading') {
      const copiedCue =
        trimmed === target.kanjiChar ||
        (Boolean(target.exampleWord) && trimmed === target.exampleWord) ||
        target.cuePrimary.includes(trimmed);
      return {
        accepted: false,
        outcome: 'wrong',
        scriptKind: 'kanji',
        errorReason: copiedCue
          ? 'Type the Japanese reading in hiragana or romaji rather than copying the visible cue word.'
          : `Type the reading in hiragana or romaji for 「${target.kanjiChar}」 (not kanji).`,
      };
    }

    // kind === 'word': guard against ever accepting text visible in cuePrimary
    if (target.cuePrimary.includes(trimmed)) {
      return {
        accepted: false,
        outcome: 'wrong',
        scriptKind: 'kanji',
        errorReason: 'Type the Japanese word from memory rather than copying text from the prompt.',
      };
    }

    if (exactKanjiSet.has(trimmed)) {
      return {
        accepted: true,
        outcome: 'clean',
        scriptKind: 'kanji',
        matchedForm: trimmed,
        resolvedForm: target.expectedCanonical,
        resolvedTargetId: target.targetId,
      };
    }

    if (target.exampleWord) {
      const lex = lookupConjugationLexeme(target.exampleWord);
      if (lex) {
        const forms = Object.values(conjugateLexeme(lex));
        if (forms.some((f) => f.surface === trimmed || f.reading === trimmed)) {
          return {
            accepted: true,
            outcome: 'clean',
            scriptKind: 'kanji',
            matchedForm: trimmed,
            resolvedForm: target.expectedCanonical,
            resolvedTargetId: target.targetId,
            coachingTip: `Inflected form of ${target.exampleWord} recognized.`,
          };
        }
      }
    }

    return {
      accepted: false,
      outcome: 'wrong',
      scriptKind: 'kanji',
      errorReason: `Expected the Japanese word for ${target.cuePrimary}, not 「${trimmed}」.`,
    };
  }

  // 2. Explicit pure kana: MUST match exact kana (so `みづ` does NOT pass as `みず`, and bare stem `まわ` does NOT pass as `まわる`!)
  if (pureKana) {
    if (exactKanaSet.has(asHira)) {
      return {
        accepted: true,
        outcome: 'clean',
        scriptKind: 'kana',
        matchedForm: asHira,
        resolvedForm: target.kind === 'word' ? target.expectedCanonical : asHira,
        resolvedTargetId: target.targetId,
      };
    }
    if (target.kunStem && asHira === normKana(target.kunStem)) {
      return {
        accepted: false,
        outcome: 'typo_suggestion',
        scriptKind: 'kana',
        coachingTip: `Include the okurigana ending for the full kun'yomi (not just the bare stem 「${asHira}」).`,
      };
    }
    for (const exp of exactKanaSet) {
      if (levenshteinDistance(asHira, exp) <= 1 && Math.abs(asHira.length - exp.length) <= 1) {
        return {
          accepted: false,
          outcome: 'typo_suggestion',
          scriptKind: 'kana',
          coachingTip: 'Close kana spelling! Check each character carefully (e.g. ず vs づ or okurigana).',
        };
      }
    }
    return {
      accepted: false,
      outcome: 'wrong',
      scriptKind: 'kana',
      errorReason: `「${asHira}」 does not match the tested ${target.kind === 'word' ? 'word' : 'reading'} for ${target.cuePrimary}.`,
    };
  }

  // 3. Romaji input: convert & compare against accepted kana romaji forms
  if (hasLatin && asRom) {
    for (const exp of exactKanaSet) {
      const expExpand = stripRomajiMacrons(kanaToRomaji(exp), true);
      const expShort = stripRomajiMacrons(kanaToRomaji(exp), false);
      if (asHira === exp || asRom === expExpand || asRom === expShort) {
        return {
          accepted: true,
          outcome: 'clean',
          scriptKind: 'romaji',
          matchedForm: exp,
          resolvedForm: target.kind === 'word' ? target.expectedCanonical : exp,
          resolvedTargetId: target.targetId,
        };
      }
    }
    if (target.kunStem) {
      const stemHira = normKana(target.kunStem);
      const stemRom = stripRomajiMacrons(kanaToRomaji(stemHira), true);
      if (asHira === stemHira || asRom === stemRom) {
        return {
          accepted: false,
          outcome: 'typo_suggestion',
          scriptKind: 'romaji',
          coachingTip: `Include the okurigana ending for the full kun'yomi (not just the stem).`,
        };
      }
    }
    for (const exp of exactKanaSet) {
      const expExpand = stripRomajiMacrons(kanaToRomaji(exp), true);
      if (levenshteinDistance(asRom, expExpand) <= 1) {
        return {
          accepted: false,
          outcome: 'typo_suggestion',
          scriptKind: 'romaji',
          coachingTip: 'Close romaji spelling! Double-check vowels and consonants and try again.',
        };
      }
    }
  }

  return {
    accepted: false,
    outcome: 'wrong',
    scriptKind,
    errorReason: `Not the tested ${target.kind === 'word' ? 'word' : 'reading'} for ${target.cuePrimary}.`,
  };
}

/**
 * Builds up to `maxCount` (default 4) reading-matched example cards on Mode 1 resolve (§03).
 * Uses strict glyph-to-pronunciation verification (`verifyKanjiPronunciationPosition` + curated anchors)
 * so EVERY missed/locked reading gets an AUTHENTIC matching example (never 同級生 for いきる or 今回 for まわる),
 * then prioritizes learner's Field Archive & Living Japanese learned words, then curated core examples.
 */
export function buildReadingMatchedExamples(params: {
  kanji: KanjiEntry;
  missedTargets?: readonly string[];
  lockedTargets?: readonly string[];
  save?: Pick<PlayerSaveData, 'fieldArchive' | 'living'>;
  maxCount?: number;
}): ReadingMatchedExample[] {
  const maxCount = params.maxCount ?? 4;
  const out: ReadingMatchedExample[] = [];
  const seenWords = new Set<string>();

  const pushUnique = (item: ReadingMatchedExample): boolean => {
    if (!item.word || seenWords.has(item.word) || out.length >= maxCount) return false;
    seenWords.add(item.word);
    out.push(item);
    return true;
  };

  const lexicon = getLexiconForKanji(params.kanji.char);
  const archiveEntries = (params.save?.fieldArchive?.entries ?? []).filter((e) =>
    e.surface.includes(params.kanji.char)
  );
  const learnedWordKeys = new Set(Object.keys(params.save?.living?.learnedWords ?? {}));

  const findExampleForReading = (
    rawReading: string,
    source: 'missed' | 'locked',
    tagLabel: string
  ): boolean => {
    const clean = normKana(rawReading);
    if (!clean) return false;

    // Detect if rawReading corresponds to a kun with okurigana on this kanji
    const matchingKunRaw = params.kanji.kun.find((k) => normKana(k) === clean);
    const okuri =
      matchingKunRaw && matchingKunRaw.includes('.')
        ? normKana(matchingKunRaw.slice(matchingKunRaw.indexOf('.') + 1))
        : undefined;
    const isOnReading = params.kanji.on.some((o) => normKana(o) === clean);

    // 1. Curated authentic anchor table
    const curated = CURATED_READING_ANCHORS[`${params.kanji.char}:${clean}`];
    if (curated) {
      for (const s of curated) {
        if (
          pushUnique({
            word: s.word,
            reading: s.reading,
            english: s.english,
            targetPronunciation: s.targetPron,
            readingType: s.type,
            source,
            tagLabel,
          })
        ) {
          return true;
        }
      }
    }

    // 2. Learner's Field Archive entry positionally verified for this reading!
    const archHit = archiveEntries.find((e) =>
      verifyKanjiPronunciationPosition(params.kanji.char, e.surface, e.reading, clean, {
        allowSokuon: isOnReading,
        expectedOkurigana: okuri,
      })
    );
    if (archHit) {
      return pushUnique({
        word: archHit.surface,
        reading: archHit.reading,
        english: archHit.meaning,
        targetPronunciation: clean,
        readingType: 'word',
        source,
        tagLabel: `${tagLabel} · Archive`,
      });
    }

    // 3. Exact verified dictionary verb/adj form if kun with okurigana
    if (okuri) {
      const exactSurface = `${params.kanji.char}${okuri}`;
      const conjHit = lookupConjugationLexeme(exactSurface);
      if (conjHit && normKana(conjHit.reading) === clean) {
        return pushUnique({
          word: conjHit.surface,
          reading: conjHit.reading,
          english: conjHit.meaning,
          targetPronunciation: clean,
          readingType: 'kun',
          source,
          tagLabel,
        });
      }
    }

    // 4. Curated kanji.examples with strict positional verification
    const exHit = params.kanji.examples.find(
      (ex) =>
        (normKana(ex.targetPronunciation) === clean || normKana(ex.reading) === clean) &&
        verifyKanjiPronunciationPosition(params.kanji.char, ex.word, ex.reading, clean, {
          allowSokuon: isOnReading,
          expectedOkurigana: okuri,
        })
    );
    if (exHit) {
      return pushUnique({
        word: exHit.word,
        reading: exHit.reading,
        english: exHit.english,
        targetPronunciation: exHit.targetPronunciation || clean,
        readingType: exHit.readingType,
        source,
        tagLabel,
      });
    }

    // 5. Full lexicon with strict positional verification
    const lexHit = lexicon.find(
      (w) =>
        !seenWords.has(w.word) &&
        verifyKanjiPronunciationPosition(params.kanji.char, w.word, w.reading, clean, {
          allowSokuon: isOnReading,
          expectedOkurigana: okuri,
        })
    );
    if (lexHit) {
      return pushUnique({
        word: lexHit.word,
        reading: lexHit.reading,
        english: lexHit.meaning,
        targetPronunciation: clean,
        readingType: 'word',
        source,
        tagLabel,
      });
    }

    // 6. Fallback clean dictionary form for kun with okurigana (never an unrelated compound!)
    if (okuri) {
      return pushUnique({
        word: `${params.kanji.char}${okuri}`,
        reading: clean,
        english: params.kanji.meaning,
        targetPronunciation: clean,
        readingType: 'kun',
        source,
        tagLabel,
      });
    }
    return false;
  };

  // 1. Guarantee EVERY missed reading gets an authentic matching example FIRST!
  for (const m of params.missedTargets ?? []) {
    findExampleForReading(m, 'missed', 'Missed');
  }

  // 2. Match locked readings so learner sees the exact tested reading live
  for (const l of params.lockedTargets ?? []) {
    findExampleForReading(l, 'locked', 'Locked');
  }

  // 3. Learner's Field Archive entries containing this kanji
  for (const e of archiveEntries) {
    if (out.length >= maxCount) break;
    pushUnique({
      word: e.surface,
      reading: e.reading,
      english: e.meaning,
      targetPronunciation: e.reading,
      readingType: 'word',
      source: 'archive',
      tagLabel: 'From Archive',
    });
  }

  // 4. Learned Living Japanese words containing this kanji
  for (const w of lexicon) {
    if (out.length >= maxCount) break;
    if (learnedWordKeys.has(w.word) || learnedWordKeys.has(`${w.word}:${w.reading}`)) {
      pushUnique({
        word: w.word,
        reading: w.reading,
        english: w.meaning,
        targetPronunciation: w.reading,
        readingType: 'word',
        source: 'learned',
        tagLabel: 'Learned',
      });
    }
  }

  // 5. Fill remaining slots with curated core examples
  for (const ex of params.kanji.examples) {
    if (out.length >= maxCount) break;
    pushUnique({
      word: ex.word,
      reading: ex.reading,
      english: ex.english,
      targetPronunciation: ex.targetPronunciation,
      readingType: ex.readingType,
      source: 'core',
      tagLabel: ex.readingType === 'on' ? "On'yomi" : ex.readingType === 'kun' ? "Kun'yomi" : 'Core',
    });
  }

  // 6. Fill up to maxCount from lexicon if still short
  for (const w of lexicon) {
    if (out.length >= maxCount) break;
    pushUnique({
      word: w.word,
      reading: w.reading,
      english: w.meaning,
      targetPronunciation: w.reading,
      readingType: 'word',
      source: 'core',
      tagLabel: 'Vocab',
    });
  }

  return out;
}
