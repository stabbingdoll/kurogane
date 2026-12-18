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
    idSuffix: 'manga_ep',
    categories: ['Anime & Action', 'Daily Life', 'Nature & Time'],
    before: [
      { text: '最新', reading: 'さいしん', isKanji: true },
      { text: 'の', reading: 'の' },
      { text: 'アニメ', reading: 'アニメ' },
      { text: 'で', reading: 'で' },
    ],
    after: [
      { text: 'の', reading: 'の' },
      { text: 'シーン', reading: 'シーン' },
      { text: 'が', reading: 'が' },
      { text: 'とても', reading: 'とても' },
      { text: '印象的', reading: 'いんしょうてき', isKanji: true },
      { text: 'だった', reading: 'だった' },
      { text: '。', reading: '', isPunct: true },
    ],
    english: (w) => `The scene featuring "${w}" in the latest anime was truly memorable.`,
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
 * Builds deterministic, authentic contextual Japanese sentences for any KanjiEntry.
 * Variant 0 uses example[0] (usually primary reading); Variant 1 uses example[1] (secondary reading).
 */
export function buildContextSentence(kanji: KanjiEntry, variant: 0 | 1 = 0): ContextSentence {
  const example = kanji.examples[variant] ?? kanji.examples[0];
  const { tokens: wordTokens, targetReading } = tokenizeWordWithBlank(kanji.char, example);

  // Pick a frame whose non-focused kanji do NOT accidentally contain the target kanji!
  const eligibleFrames = SENTENCE_FRAMES.filter((frame) => {
    const allFrameText = [...frame.before, ...frame.after].map((t) => t.text).join('');
    return !allFrameText.includes(kanji.char);
  });

  const preferred = eligibleFrames.filter((f) => f.categories.includes(kanji.category));
  const pool = preferred.length > 0 ? preferred : eligibleFrames.length > 0 ? eligibleFrames : SENTENCE_FRAMES;

  const frameIdx = (kanji.id * 7 + variant * 3) % pool.length;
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

  return {
    id: `${kanji.char}_v${variant}_${frame.idSuffix}`,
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
  };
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
      { text: '、', reading: '', isPunct: true },
    ],
    after: [
      { text: 'です', reading: 'です' },
      { text: '。', reading: '', isPunct: true },
    ],
    english: (w) => `This is "${w}".`,
  },
  {
    idSuffix: 'simple_kyou',
    before: [
      { text: 'きょう', reading: 'きょう' },
      { text: 'は', reading: 'わ' },
    ],
    after: [
      { text: 'を', reading: 'を' },
      { text: 'みます', reading: 'みます' },
      { text: '。', reading: '', isPunct: true },
    ],
    english: (w) => `Today I see "${w}".`,
  },
  {
    idSuffix: 'simple_mainichi',
    before: [{ text: 'まいにち', reading: 'まいにち' }],
    after: [
      { text: 'が', reading: 'が' },
      { text: 'あります', reading: 'あります' },
      { text: '。', reading: '', isPunct: true },
    ],
    english: (w) => `Every day there is "${w}".`,
  },
  {
    idSuffix: 'simple_ima',
    before: [{ text: 'いま', reading: 'いま' }],
    after: [
      { text: 'を', reading: 'を' },
      { text: 'かんじます', reading: 'かんじます' },
      { text: '。', reading: '', isPunct: true },
    ],
    english: (w) => `Right now I feel "${w}".`,
  },
  {
    idSuffix: 'simple_suki',
    before: [
      { text: 'わたし', reading: 'わたし' },
      { text: 'は', reading: 'わ' },
    ],
    after: [
      { text: 'が', reading: 'が' },
      { text: 'すきです', reading: 'すきです' },
      { text: '。', reading: '', isPunct: true },
    ],
    english: (w) => `I like "${w}".`,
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

/**
 * Generates up to 2 creative, non-spoiler Mode 1 hints combining
 * the kanji's meaning imagery and natural hiragana pronunciation (without Kun/On jargon).
 */
export function buildMode1Hints(kanji: KanjiEntry): [string, string] {
  const readings = getUnifiedReadings(kanji, 3);
  const spokenKana = cleanReading(readings[0] ?? kanji.examples[0].targetPronunciation);
  const spokenRomaji = kanaToRomaji(spokenKana);

  const meaningClue = buildConceptualClue(kanji);
  const hint1 = `Listen for 「${spokenKana}」 (${spokenRomaji}) — ${meaningClue}`;

  const readingsText =
    readings.length > 0 ? `Readings: ${readings.join(' / ')}` : '';

  const veiledExample = kanji.examples[0].english
    .split(/\s+/)
    .map((word) => {
      const lower = word.toLowerCase().replace(/[^a-z]/g, '');
      const targetLower = kanji.meaning.toLowerCase();
      if (lower.length > 2 && targetLower.includes(lower)) {
        return word[0] + '•••';
      }
      return word;
    })
    .join(' ');

  const hint2 = `${kanji.strokes} strokes (${kanji.jlpt} · ${kanji.category}). ${readingsText}. Appears in ${kanji.examples[0].word} (${kanji.examples[0].reading}), evoking "${veiledExample}".`;

  return [hint1, hint2];
}

function buildConceptualClue(kanji: KanjiEntry): string {
  const firstLetter = kanji.meaning[0]?.toUpperCase() ?? '?';
  const wordCount = kanji.meaning.split(/\s+/).length;
  const altHint =
    kanji.altMeanings.length > 0
      ? `also shades into "${kanji.altMeanings[0]}"`
      : `anchored in ${kanji.category.toLowerCase()} scenes`;

  const domainMetaphor: Record<string, string> = {
    'Daily Life': `an everyday staple you spot on signs, notebooks, and casual dialogue`,
    'Anime & Action': `a high-impact kanji shouted or flashed during pivotal anime clashes`,
    'Nature & Time': `drawn from the sky, elements, seasons, or the passage of time`,
    'People & Body': `tied to human relationships, identity, or physical presence`,
    'Emotion & Mind': `captures an inner feeling, thought, or state of heart`,
    'Society & World': `shapes cities, roles, stories, and the world around characters`,
    'Motion & Craft': `expresses movement, momentum, or shaping something with intent`,
    'Fantasy & Sci-Fi': `a signature character from fantasy lore, myth, or futuristic worlds`,
  };

  const flavor = domainMetaphor[kanji.category] ?? 'a frequent Japanese media kanji';
  const lengthCue =
    wordCount > 1 ? `starts with "${firstLetter}…" (${wordCount} words)` : `begins with "${firstLetter}…"`;

  return `${flavor}; its core English sense ${lengthCue} and ${altHint}.`;
}
