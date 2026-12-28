import { ContextSentence, KanjiEntry, KanjiWordExample, SentenceToken } from '../types/kanji';
import { cleanReading, containsKanji, kanaToRomaji, katakanaToHiragana } from '../utils/japanese';

/**
 * Splits a vocabulary word (e.g. "花火", "毎日", "戦う") around the target kanji
 * so that non-focused kanji AND kana parts receive exact interlinear readings,
 * while the target kanji slot becomes a recessed blank 「　」.
 */
export function tokenizeWordWithBlank(
  targetChar: string,
  example: KanjiWordExample
): {
  tokens: SentenceToken[];
  targetReading: string;
} {
  const { word, reading, targetPronunciation } = example;
  const idx = word.indexOf(targetChar);
  if (idx < 0) {
    return {
      tokens: [{ text: '「　」', reading: targetPronunciation || reading, isBlank: true }],
      targetReading: targetPronunciation || reading,
    };
  }

  const prefix = word.slice(0, idx);
  const suffix = word.slice(idx + 1);
  const fullKana = katakanaToHiragana(reading);
  const targetHira = katakanaToHiragana(targetPronunciation);

  let prefixKana = '';
  let suffixKana = '';
  let resolvedTarget = targetHira;

  if (!prefix && !suffix) {
    resolvedTarget = fullKana;
  } else if (!prefix && suffix) {
    // Target kanji is at the start of the word
    if (!containsKanji(suffix)) {
      const hiraSuffix = katakanaToHiragana(suffix);
      if (fullKana.endsWith(hiraSuffix)) {
        suffixKana = hiraSuffix;
        resolvedTarget = fullKana.slice(0, fullKana.length - hiraSuffix.length) || targetHira;
      } else {
        suffixKana = hiraSuffix;
      }
    } else if (targetHira && fullKana.startsWith(targetHira) && fullKana.length > targetHira.length) {
      resolvedTarget = targetHira;
      suffixKana = fullKana.slice(targetHira.length);
    } else {
      const splitPoint = Math.max(1, Math.floor(fullKana.length / 2));
      resolvedTarget = fullKana.slice(0, splitPoint);
      suffixKana = fullKana.slice(splitPoint);
    }
  } else if (prefix && !suffix) {
    // Target kanji is at the end of the word
    if (!containsKanji(prefix)) {
      const hiraPrefix = katakanaToHiragana(prefix);
      if (fullKana.startsWith(hiraPrefix)) {
        prefixKana = hiraPrefix;
        resolvedTarget = fullKana.slice(hiraPrefix.length) || targetHira;
      } else {
        prefixKana = hiraPrefix;
      }
    } else if (targetHira && fullKana.endsWith(targetHira) && fullKana.length > targetHira.length) {
      resolvedTarget = targetHira;
      prefixKana = fullKana.slice(0, fullKana.length - targetHira.length);
    } else {
      const splitPoint = Math.max(1, Math.ceil(fullKana.length / 2));
      prefixKana = fullKana.slice(0, splitPoint);
      resolvedTarget = fullKana.slice(splitPoint);
    }
  } else {
    // Target kanji is in the middle of the word
    const posInKana = targetHira ? fullKana.indexOf(targetHira) : -1;
    if (posInKana > 0 && posInKana + targetHira.length < fullKana.length) {
      prefixKana = fullKana.slice(0, posInKana);
      resolvedTarget = targetHira;
      suffixKana = fullKana.slice(posInKana + targetHira.length);
    } else {
      const third = Math.max(1, Math.floor(fullKana.length / 3));
      prefixKana = fullKana.slice(0, third);
      resolvedTarget = fullKana.slice(third, third * 2) || targetHira;
      suffixKana = fullKana.slice(third * 2);
    }
  }

  const tokens: SentenceToken[] = [];
  if (prefix) {
    tokens.push({
      text: prefix,
      reading: prefixKana || katakanaToHiragana(prefix),
      isKanji: containsKanji(prefix),
    });
  }

  tokens.push({
    text: '「　」',
    reading: resolvedTarget,
    isBlank: true,
  });

  if (suffix) {
    tokens.push({
      text: suffix,
      reading: suffixKana || katakanaToHiragana(suffix),
      isKanji: containsKanji(suffix),
    });
  }

  return { tokens, targetReading: resolvedTarget };
}

interface SentenceFrame {
  idSuffix: string;
  before: SentenceToken[];
  after: SentenceToken[];
  english: (wordEn: string) => string;
  categories: string[];
}

/**
 * Rich Japanese sentence frames featuring realistic anime, manga, and everyday contexts
 * with natural hiragana/katakana AND non-focused kanji (all reading-annotated for Romaji mode).
 */
const SENTENCE_FRAMES: SentenceFrame[] = [
  {
    idSuffix: 'anime_scene',
    categories: ['Anime & Action', 'Fantasy & Sci-Fi'],
    before: [
      { text: '主人公', reading: 'しゅじんこう', isKanji: true },
      { text: 'は', reading: 'は' },
      { text: 'その', reading: 'その' },
    ],
    after: [
      { text: 'を', reading: 'を' },
      { text: '胸', reading: 'むね', isKanji: true },
      { text: 'に', reading: 'に' },
      { text: '前', reading: 'まえ', isKanji: true },
      { text: 'へ', reading: 'へ' },
      { text: '進', reading: 'すす', isKanji: true },
      { text: 'んだ', reading: 'んだ' },
      { text: '。', reading: '', isPunct: true },
    ],
    english: (w) => `With "${w}" in their heart, the protagonist pressed forward.`,
  },
  {
    idSuffix: 'manga_quote',
    categories: ['Anime & Action', 'Emotion & Mind', 'Fantasy & Sci-Fi'],
    before: [
      { text: '仲間', reading: 'なかま', isKanji: true },
      { text: 'と', reading: 'と' },
      { text: '一緒', reading: 'いっしょ', isKanji: true },
      { text: 'に', reading: 'に' },
    ],
    after: [
      { text: 'について', reading: 'について' },
      { text: '熱', reading: 'あつ', isKanji: true },
      { text: 'く', reading: 'く' },
      { text: '語', reading: 'かた', isKanji: true },
      { text: 'った', reading: 'った' },
      { text: '。', reading: '', isPunct: true },
    ],
    english: (w) => `Together with companions, we spoke passionately about "${w}".`,
  },
  {
    idSuffix: 'daily_note',
    categories: ['Daily Life', 'People & Body', 'Society & World'],
    before: [
      { text: '今日', reading: 'きょう', isKanji: true },
      { text: 'の', reading: 'の' },
      { text: 'ノート', reading: 'ノート' },
      { text: 'に', reading: 'に' },
    ],
    after: [
      { text: 'という', reading: 'という' },
      { text: '言葉', reading: 'ことば', isKanji: true },
      { text: 'を', reading: 'を' },
      { text: '書', reading: 'か', isKanji: true },
      { text: 'いた', reading: 'いた' },
      { text: '。', reading: '', isPunct: true },
    ],
    english: (w) => `I wrote the expression for "${w}" in today's notebook.`,
  },
  {
    idSuffix: 'station_chat',
    categories: ['Daily Life', 'Motion & Craft', 'Society & World'],
    before: [
      { text: '友達', reading: 'ともだち', isKanji: true },
      { text: 'が', reading: 'が' },
      { text: '駅前', reading: 'えきまえ', isKanji: true },
      { text: 'で', reading: 'で' },
    ],
    after: [
      { text: 'の', reading: 'の' },
      { text: '話', reading: 'はなし', isKanji: true },
      { text: 'を', reading: 'を' },
      { text: 'してくれた', reading: 'してくれた' },
      { text: '。', reading: '', isPunct: true },
    ],
    english: (w) => `My friend told me a story about "${w}" in front of the station.`,
  },
  {
    idSuffix: 'nature_view',
    categories: ['Nature & Time', 'Fantasy & Sci-Fi', 'Emotion & Mind'],
    before: [
      { text: '窓', reading: 'まど', isKanji: true },
      { text: 'の', reading: 'の' },
      { text: '外', reading: 'そと', isKanji: true },
      { text: 'を', reading: 'を' },
      { text: '見', reading: 'み', isKanji: true },
      { text: 'ながら', reading: 'ながら' },
    ],
    after: [
      { text: 'を', reading: 'を' },
      { text: '静', reading: 'しず', isKanji: true },
      { text: 'かに', reading: 'かに' },
      { text: '思', reading: 'おも', isKanji: true },
      { text: 'い', reading: 'い' },
      { text: '出', reading: 'だ', isKanji: true },
      { text: 'した', reading: 'した' },
      { text: '。', reading: '', isPunct: true },
    ],
    english: (w) => `Gazing out the window, I quietly recalled "${w}".`,
  },
  {
    idSuffix: 'story_chapter',
    categories: ['Society & World', 'Emotion & Mind', 'People & Body', 'Motion & Craft'],
    before: [
      { text: 'この', reading: 'この' },
      { text: '物語', reading: 'ものがたり', isKanji: true },
      { text: 'では', reading: 'では' },
    ],
    after: [
      { text: 'が', reading: 'が' },
      { text: '大切', reading: 'たいせつ', isKanji: true },
      { text: 'な', reading: 'な' },
      { text: 'テーマ', reading: 'テーマ' },
      { text: 'になっている', reading: 'になっている' },
      { text: '。', reading: '', isPunct: true },
    ],
    english: (w) => `In this story, "${w}" serves as a crucial theme.`,
  },
  {
    idSuffix: 'evening_walk',
    categories: ['Daily Life', 'Nature & Time', 'Emotion & Mind'],
    before: [
      { text: '夕暮', reading: 'ゆうぐ', isKanji: true },
      { text: 'れ', reading: 'れ' },
      { text: 'の', reading: 'の' },
      { text: '道', reading: 'みち', isKanji: true },
      { text: 'で', reading: 'で' },
    ],
    after: [
      { text: 'に', reading: 'に' },
      { text: '気', reading: 'き', isKanji: true },
      { text: 'づいて', reading: 'づいて' },
      { text: '足', reading: 'あし', isKanji: true },
      { text: 'を', reading: 'を' },
      { text: '止', reading: 'と', isKanji: true },
      { text: 'めた', reading: 'めた' },
      { text: '。', reading: '', isPunct: true },
    ],
    english: (w) => `On the dusk-lit road, I noticed "${w}" and paused in my tracks.`,
  },
  {
    idSuffix: 'archive_scroll',
    categories: ['Anime & Action', 'Fantasy & Sci-Fi', 'Society & World'],
    before: [
      { text: '古', reading: 'ふる', isKanji: true },
      { text: 'い', reading: 'い' },
      { text: '記録', reading: 'きろく', isKanji: true },
      { text: 'の', reading: 'の' },
      { text: '中', reading: 'なか', isKanji: true },
      { text: 'に', reading: 'に' },
    ],
    after: [
      { text: 'の', reading: 'の' },
      { text: '記述', reading: 'きじゅつ', isKanji: true },
      { text: 'を', reading: 'を' },
      { text: '見', reading: 'み', isKanji: true },
      { text: 'つけた', reading: 'つけた' },
      { text: '。', reading: '', isPunct: true },
    ],
    english: (w) => `Inside the old archive, I uncovered a passage mentioning "${w}".`,
  },
  {
    idSuffix: 'cafe_table',
    categories: ['Daily Life', 'People & Body', 'Motion & Craft'],
    before: [
      { text: '静', reading: 'しず', isKanji: true },
      { text: 'かな', reading: 'かな' },
      { text: '喫茶店', reading: 'きっさてん', isKanji: true },
      { text: 'で', reading: 'で' },
    ],
    after: [
      { text: 'について', reading: 'について' },
      { text: 'ゆっくり', reading: 'ゆっくり' },
      { text: '考', reading: 'かんが', isKanji: true },
      { text: 'えた', reading: 'えた' },
      { text: '。', reading: '', isPunct: true },
    ],
    english: (w) => `At a quiet café, I took my time thinking about "${w}".`,
  },
  {
    idSuffix: 'classroom',
    categories: ['Daily Life', 'Society & World', 'People & Body', 'Motion & Craft'],
    before: [
      { text: '先生', reading: 'せんせい', isKanji: true },
      { text: 'は', reading: 'は' },
      { text: '教室', reading: 'きょうしつ', isKanji: true },
      { text: 'で', reading: 'で' },
    ],
    after: [
      { text: 'の', reading: 'の' },
      { text: '意味', reading: 'いみ', isKanji: true },
      { text: 'を', reading: 'を' },
      { text: 'わかりやすく', reading: 'わかりやすく' },
      { text: '教', reading: 'おし', isKanji: true },
      { text: 'えてくれた', reading: 'えてくれた' },
      { text: '。', reading: '', isPunct: true },
    ],
    english: (w) => `In the classroom, the teacher clearly explained the meaning of "${w}".`,
  },
];

/**
 * Infers the pronunciation of `kanji.char` inside an arbitrary lexicon compound word
 * by matching normalized kun/on stems against `fullReading` (handles basic rendaku/sokuon too).
 */
export function deriveTargetPronunciation(
  kanji: KanjiEntry,
  word: string,
  fullReading: string
): string {
  const fullHira = katakanaToHiragana(fullReading).trim();
  const idx = word.indexOf(kanji.char);
  if (idx < 0 || !fullHira) return kanji.examples[0]?.targetPronunciation || fullHira;

  const prefix = word.slice(0, idx);
  const suffix = word.slice(idx + 1);

  if (!prefix && !suffix) return fullHira;
  if (!prefix && suffix && !containsKanji(suffix)) {
    const hiraSuffix = katakanaToHiragana(suffix);
    if (fullHira.endsWith(hiraSuffix) && fullHira.length > hiraSuffix.length) {
      return fullHira.slice(0, fullHira.length - hiraSuffix.length);
    }
  }
  if (prefix && !suffix && !containsKanji(prefix)) {
    const hiraPrefix = katakanaToHiragana(prefix);
    if (fullHira.startsWith(hiraPrefix) && fullHira.length > hiraPrefix.length) {
      return fullHira.slice(hiraPrefix.length);
    }
  }

  const candidateReadings = [...kanji.kun, ...kanji.on]
    .map((r) => cleanReading(katakanaToHiragana(r)))
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);

  for (const cand of candidateReadings) {
    if (!prefix && fullHira.startsWith(cand) && fullHira.length > cand.length) {
      return cand;
    }
    if (!suffix && fullHira.endsWith(cand) && fullHira.length > cand.length) {
      return cand;
    }
    if (prefix && suffix) {
      const pos = fullHira.indexOf(cand);
      if (pos > 0 && pos + cand.length < fullHira.length) {
        return cand;
      }
    }
  }

  // Try contracted final つ/く -> っ for start position (e.g. 作戦 さくせん, 作曲 さっきょく)
  if (!prefix) {
    for (const cand of candidateReadings) {
      if (cand.length >= 2 && (cand.endsWith('く') || cand.endsWith('つ') || cand.endsWith('ち'))) {
        const sokuon = `${cand.slice(0, -1)}っ`;
        if (fullHira.startsWith(sokuon) && fullHira.length > sokuon.length) {
          return sokuon;
        }
      }
    }
  }

  return '';
}

export interface ContextSentenceWithMeta extends ContextSentence {
  frameSuffix: string;
}

/**
 * Builds a deterministic, authentic contextual Japanese sentence for a specific word example,
 * optionally excluding previously used sentence frame suffixes so multi-question trials stay varied.
 */
export function buildContextSentenceForExample(
  kanji: KanjiEntry,
  example: KanjiWordExample,
  options?: {
    variantTag?: string;
    excludeFrameSuffixes?: string[];
    seedOffset?: number;
  }
): ContextSentenceWithMeta {
  const { tokens: wordTokens, targetReading } = tokenizeWordWithBlank(kanji.char, example);
  const excluded = new Set(options?.excludeFrameSuffixes ?? []);

  // Pick a frame whose non-focused kanji do NOT accidentally contain the target kanji!
  const eligibleFrames = SENTENCE_FRAMES.filter((frame) => {
    const allFrameText = [...frame.before, ...frame.after].map((t) => t.text).join('');
    return !allFrameText.includes(kanji.char);
  });

  const nonExcludedEligible = eligibleFrames.filter((f) => !excluded.has(f.idSuffix));
  const baseEligible = nonExcludedEligible.length > 0 ? nonExcludedEligible : eligibleFrames;

  const preferred = baseEligible.filter((f) => f.categories.includes(kanji.category));
  const pool = preferred.length > 0 ? preferred : baseEligible.length > 0 ? baseEligible : SENTENCE_FRAMES;

  const seedOffset = options?.seedOffset ?? 0;
  const frameIdx = (kanji.id * 7 + seedOffset) % pool.length;
  const frame = pool[frameIdx];

  const tokens: SentenceToken[] = [...frame.before, ...wordTokens, ...frame.after];

  const fullJapanese = tokens
    .map((t) => (t.isBlank ? kanji.char : t.text))
    .join('');

  const fullHiragana = tokens
    .map((t) => {
      if (t.isPunct) return t.text;
      return katakanaToHiragana(t.reading);
    })
    .join('');

  const fullRomaji = tokens
    .map((t) => {
      if (t.isPunct) return t.text === '。' ? '.' : t.text;
      return kanaToRomaji(t.reading);
    })
    .join(' ')
    .replace(/\s+\./g, '.')
    .replace(/\s+,/g, ',')
    .trim();

  const readingHint = targetReading
    ? `Pronounced 「${targetReading}」 (${kanaToRomaji(targetReading)}) here`
    : `Used inside "${example.reading}"`;

  const hint = `${readingHint} · Part of the expression meaning "${example.english}" (${kanji.strokes} strokes).`;
  const tag = options?.variantTag ?? 'v0';

  return {
    id: `${kanji.char}_${tag}_${frame.idSuffix}`,
    kanjiChar: kanji.char,
    tokens,
    fullJapanese,
    fullHiragana,
    fullRomaji,
    english: frame.english(example.english),
    targetReading,
    hint,
    featuredWord: example.word,
    featuredWordEnglish: example.english,
    frameSuffix: frame.idSuffix,
  };
}

/**
 * Builds deterministic, authentic contextual Japanese sentences for any KanjiEntry.
 * Variant 0 uses example[0] (usually primary reading); Variant 1 uses example[1] (secondary reading).
 */
export function buildContextSentence(kanji: KanjiEntry, variant: 0 | 1 = 0): ContextSentence {
  const example = kanji.examples[variant] ?? kanji.examples[0];
  const { frameSuffix: _frameSuffix, ...sentence } = buildContextSentenceForExample(kanji, example, {
    variantTag: `v${variant}`,
    seedOffset: variant * 3,
  });
  return sentence;
}

/**
 * Returns clean, unified hiragana readings for a kanji (no Kun'yomi / On'yomi split).
 */
export function getUnifiedReadings(kanji: KanjiEntry, limit: number = 4): string[] {
  const seen = new Set<string>();
  const out: string[] = [];

  for (const raw of [...kanji.kun, ...kanji.on]) {
    const hira = katakanaToHiragana(raw).trim();
    const norm = cleanReading(hira);
    if (norm && !seen.has(norm)) {
      seen.add(norm);
      out.push(norm);
      if (out.length >= limit) break;
    }
  }

  if (out.length === 0 && kanji.examples[0]?.targetPronunciation) {
    out.push(kanji.examples[0].targetPronunciation);
  }
  return out;
}

interface SimpleSpecializedFrame {
  idSuffix: string;
  before: SentenceToken[];
  after: SentenceToken[];
  english: (wordEn: string) => string;
}

const SIMPLE_SPECIALIZED_FRAMES: SimpleSpecializedFrame[] = [
  {
    idSuffix: 'simple_kore',
    before: [
      { text: 'これ', reading: 'これ' },
      { text: 'は', reading: 'わ' },
      { text: '「', reading: '', isPunct: true },
    ],
    after: [
      { text: '」', reading: '', isPunct: true },
      { text: 'と', reading: 'と' },
      { text: 'いいます', reading: 'いいます' },
      { text: '。', reading: '', isPunct: true },
    ],
    english: (w) => `This is called "${w}".`,
  },
  {
    idSuffix: 'simple_kyou',
    before: [
      { text: 'きょう', reading: 'きょう' },
      { text: '、', reading: '', isPunct: true },
    ],
    after: [
      { text: 'について', reading: 'について' },
      { text: 'しらべます', reading: 'しらべます' },
      { text: '。', reading: '', isPunct: true },
    ],
    english: (w) => `Today I will look up "${w}".`,
  },
  {
    idSuffix: 'simple_mainichi',
    before: [
      { text: 'ノート', reading: 'のーと' },
      { text: 'に', reading: 'に' },
      { text: '「', reading: '', isPunct: true },
    ],
    after: [
      { text: '」', reading: '', isPunct: true },
      { text: 'と', reading: 'と' },
      { text: 'かきます', reading: 'かきます' },
      { text: '。', reading: '', isPunct: true },
    ],
    english: (w) => `I write "${w}" in my notebook.`,
  },
  {
    idSuffix: 'simple_ima',
    before: [
      { text: 'ほん', reading: 'ほん' },
      { text: 'で', reading: 'で' },
      { text: '「', reading: '', isPunct: true },
    ],
    after: [
      { text: '」', reading: '', isPunct: true },
      { text: 'を', reading: 'を' },
      { text: 'みつけました', reading: 'みつけました' },
      { text: '。', reading: '', isPunct: true },
    ],
    english: (w) => `I found "${w}" in a book.`,
  },
  {
    idSuffix: 'simple_suki',
    before: [
      { text: '「', reading: '', isPunct: true },
    ],
    after: [
      { text: '」', reading: '', isPunct: true },
      { text: 'の', reading: 'の' },
      { text: 'ことば', reading: 'ことば' },
      { text: 'を', reading: 'を' },
      { text: 'おぼえます', reading: 'おぼえます' },
      { text: '。', reading: '', isPunct: true },
    ],
    english: (w) => `I will memorize the word "${w}".`,
  },
];

/**
 * Builds a short, approachable simple Japanese sentence for the Specialized Lesson
 * timed sprint so the player builds sentences quickly and confidently.
 */
export function buildSimpleSpecializedSentence(kanji: KanjiEntry): ContextSentence {
  const example = kanji.examples[0];
  const { tokens: wordTokens, targetReading } = tokenizeWordWithBlank(kanji.char, example);
  const frame = SIMPLE_SPECIALIZED_FRAMES[kanji.id % SIMPLE_SPECIALIZED_FRAMES.length];
  const tokens: SentenceToken[] = [...frame.before, ...wordTokens, ...frame.after];

  const fullJapanese = tokens.map((t) => (t.isBlank ? kanji.char : t.text)).join('');
  const fullHiragana = tokens
    .map((t) => (t.isPunct ? t.text : katakanaToHiragana(t.reading)))
    .join('');
  const fullRomaji = tokens
    .map((t) => (t.isPunct ? (t.text === '。' ? '.' : ',') : kanaToRomaji(t.reading)))
    .join(' ')
    .replace(/\s+\./g, '.')
    .replace(/\s+,/g, ',')
    .trim();

  return {
    id: `${kanji.char}_spec_${frame.idSuffix}`,
    kanjiChar: kanji.char,
    tokens,
    fullJapanese,
    fullHiragana,
    fullRomaji,
    english: frame.english(example.english),
    targetReading,
    hint: `Meaning "${kanji.meaning}" · Spoken as 「${targetReading || example.reading}」 in ${example.word}`,
    featuredWord: example.word,
    featuredWordEnglish: example.english,
  };
}

const HINT_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'into', 'from', 'over', 'under', 'out', 'off',
  'one', 'two', 'act', 'way', 'use', 'set', 'get', 'put', 'per', 'via',
  'not', 'non', 'all', 'own', 'new', 'old', 'big', 'top', 'end', 'etc',
]);

function extractContentTokens(phrase: string): string[] {
  return phrase
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !HINT_STOPWORDS.has(t));
}

function overlapsForbidden(candidate: string, forbiddenFull: string[], forbiddenTokens: Set<string>): boolean {
  const norm = candidate.toLowerCase().trim();
  if (!norm) return true;
  for (const full of forbiddenFull) {
    if (!full) continue;
    if (norm === full || norm.includes(full) || full.includes(norm)) return true;
  }
  const tokens = extractContentTokens(candidate);
  for (const tok of tokens) {
    if (forbiddenTokens.has(tok)) return true;
    for (const fTok of forbiddenTokens) {
      if (tok.length >= 4 && fTok.length >= 4 && (tok.startsWith(fTok) || fTok.startsWith(tok))) {
        return true;
      }
    }
  }
  return false;
}

function maskLeakingWords(text: string, forbiddenFull: string[], forbiddenTokens: Set<string>): string {
  const masked = text
    .split(/(\s+|\/|,|\(|\))/)
    .map((segment) => {
      if (!/[a-zA-Z]/.test(segment)) return segment;
      const parts = segment.split('-');
      const nextParts = parts.map((part) => {
        const clean = part.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (!clean || clean.length < 3 || HINT_STOPWORDS.has(clean)) return part;
        const collides =
          forbiddenTokens.has(clean) ||
          forbiddenFull.some((f) => f === clean || (clean.length >= 4 && f.includes(clean))) ||
          Array.from(forbiddenTokens).some(
            (fTok) => clean.length >= 4 && fTok.length >= 4 && (clean.startsWith(fTok) || fTok.startsWith(clean))
          );
        if (collides) {
          return part.replace(/[a-zA-Z][a-zA-Z0-9]*/, (m) => `${m[0]}•••`);
        }
        return part;
      });
      return nextParts.join('-');
    })
    .join('');

  // Final safety check against full-phrase leak
  const lowerMasked = masked.toLowerCase();
  for (const full of forbiddenFull) {
    if (full.length >= 3 && lowerMasked.includes(full)) {
      return 'a familiar Japanese compound using this character';
    }
  }
  return masked;
}

function hasWholeWordLeak(text: string, forbiddenFull: string[]): boolean {
  const lower = text.toLowerCase();
  for (const phrase of forbiddenFull) {
    if (phrase.length < 3 || HINT_STOPWORDS.has(phrase)) continue;
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`\\b${escaped}\\b`, 'i').test(lower)) {
      return true;
    }
  }
  return false;
}

/**
 * Generates up to 2 creative, strictly non-spoiler Mode 1 hints combining
 * the kanji's domain imagery and natural hiragana pronunciation (without Kun/On jargon).
 * Never echoes any currently tested button label (`targetMeanings`) or `kanji.meaning`.
 */
export function buildMode1Hints(kanji: KanjiEntry, targetMeanings?: string[]): [string, string] {
  const readings = getUnifiedReadings(kanji, 3);

  const activeTargets = (targetMeanings && targetMeanings.length > 0 ? targetMeanings : [kanji.meaning])
    .map((m) => m.trim())
    .filter(Boolean);

  const forbiddenFull = Array.from(
    new Set(
      [kanji.meaning, ...activeTargets]
        .map((s) => s.toLowerCase().trim())
        .filter(Boolean)
    )
  );
  const forbiddenTokens = new Set<string>();
  for (const phrase of forbiddenFull) {
    for (const tok of extractContentTokens(phrase)) {
      forbiddenTokens.add(tok);
    }
  }

  const safeReadingEntry =
    readings.find((r) => !hasWholeWordLeak(kanaToRomaji(cleanReading(r)), forbiddenFull)) ??
    readings[0] ??
    kanji.examples[0].targetPronunciation;
  const spokenKana = cleanReading(safeReadingEntry);
  const spokenRomaji = kanaToRomaji(spokenKana);
  const readingCue = hasWholeWordLeak(spokenRomaji, forbiddenFull)
    ? `「${spokenKana}」`
    : `「${spokenKana}」 (${spokenRomaji})`;

  const meaningClue = buildConceptualClue(kanji, activeTargets[0], forbiddenFull, forbiddenTokens);
  const lead = hasWholeWordLeak('Audio cue', forbiddenFull) ? 'Kana cue' : 'Audio cue';
  let hint1 = `${lead}: ${readingCue} — ${meaningClue}`;
  if (hasWholeWordLeak(hint1, forbiddenFull)) {
    const anchorLabel = (activeTargets[0] || kanji.meaning).trim();
    const firstLetter = anchorLabel[0]?.toUpperCase() ?? '?';
    hint1 = `${readingCue} — starts with "${firstLetter}…" (${kanji.jlpt}).`;
  }

  const readingsText = readings.length > 0 ? `Kana: ${readings.join(' / ')}` : '';
  const veiledExample = maskLeakingWords(kanji.examples[0].english, forbiddenFull, forbiddenTokens);
  const safeCategoryLabel = overlapsForbidden(kanji.category, forbiddenFull, forbiddenTokens)
    ? ''
    : ` · ${kanji.category}`;
  const strokeUnit = hasWholeWordLeak('strokes', forbiddenFull) ? 'brush-count' : 'strokes';

  let hint2 = `${kanji.strokes} ${strokeUnit} (${kanji.jlpt}${safeCategoryLabel}). ${readingsText}. Seen in ${kanji.examples[0].word} (${kanji.examples[0].reading}), hinting at "${veiledExample}".`;
  if (hasWholeWordLeak(hint2, forbiddenFull)) {
    hint2 = `${kanji.strokes} (${kanji.jlpt}). ${readingsText}. ${kanji.examples[0].word} (${kanji.examples[0].reading}) — "${maskLeakingWords(veiledExample, forbiddenFull, forbiddenTokens)}".`;
  }

  return [hint1, hint2];
}

function buildConceptualClue(
  kanji: KanjiEntry,
  primaryTarget: string | undefined,
  forbiddenFull: string[],
  forbiddenTokens: Set<string>
): string {
  const anchorLabel = (primaryTarget || kanji.meaning).trim();
  const firstLetter = anchorLabel[0]?.toUpperCase() ?? '?';
  const wordCount = anchorLabel.split(/\s+/).filter(Boolean).length;

  // Only surface a secondary shade if it shares zero lexical overlap with the tested answer(s)
  const safeAlt = kanji.allMeanings.find(
    (candidate) => !overlapsForbidden(candidate, forbiddenFull, forbiddenTokens)
  );

  const altHint = safeAlt
    ? `related nuance: "${safeAlt}"`
    : `JLPT ${kanji.jlpt} tier`;

  const domainMetaphor: Record<string, string> = {
    'Daily Life': `a familiar staple spotted on signs, notebooks, and casual dialogue`,
    'Anime & Action': `a dramatic kanji flashed during pivotal anime clashes`,
    'Nature & Time': `drawn from landscapes, seasons, and natural phenomena`,
    'People & Body': `tied to personal bonds, identity, or physical presence`,
    'Emotion & Mind': `captures an inner mood, thought, or quiet conviction`,
    'Society & World': `shapes cities, roles, stories, and civic institutions`,
    'Motion & Craft': `expresses momentum, effort, or shaping something with intent`,
    'Fantasy & Sci-Fi': `a signature character from lore, myth, or futuristic tales`,
  };

  const rawFlavor = domainMetaphor[kanji.category] ?? 'a frequent Japanese kanji';
  const flavor = overlapsForbidden(rawFlavor, forbiddenFull, forbiddenTokens)
    ? 'a recognizable Japanese kanji'
    : rawFlavor;
  const lengthCue =
    wordCount > 1 ? `initial "${firstLetter}…" (${wordCount}-term)` : `initial "${firstLetter}…"`;

  return `${flavor}; ${lengthCue} · ${altHint}.`;
}
