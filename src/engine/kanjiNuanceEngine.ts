/**
 * KUROGANE: Kanji Contextual Nuance, On/Kun Clarity & Mode 1 Display Engine
 *
 * Implements Betterment 2.0 #01 (Kanji meaning context & nuance beneath every Mode 1 round),
 * #08 (Round-end On'yomi & Kun'yomi visual clarity with verified reading-matched examples),
 * and #12 (Mode 1 English answer tile sentence-case formatting).
 *
 * Pure TypeScript: zero CSS/DOM imports, zero em-dashes.
 */

import { getLexiconForKanji } from '../data/lexiconIndex';
import { lookupCuratedReadingCoverage, type ReadingCoverageStatus } from '../data/kanjiReadingCoverage';
import type { KanjiEntry } from '../types/kanji';
import { cleanReading, isPureKana, kanaToRomaji, katakanaToHiragana } from '../utils/japanese';
import { normKana, verifyKanjiPronunciationPosition } from './mode1ActiveRecall';

export type ReadingUsageRole =
  | 'standalone'
  | 'verb_adj'
  | 'compound'
  | 'prefix_suffix'
  | 'rare_hyogai';

export interface KanjiReadingCardItem {
  reading: string;
  annotatedReading: string;
  romaji: string;
  kind: 'kun' | 'on';
  meaningGloss: string;
  usageRole: ReadingUsageRole;
  usageBadge: string;
  isRareOrHyogai: boolean;
  /** Authoritative Section 04 reading coverage classification. */
  coverageStatus: ReadingCoverageStatus;
  /** Concise reviewed usage explanation (always present for classified rare/non-anchored readings). */
  usageNote?: string;
  example?: {
    word: string;
    reading: string;
    english: string;
  };
}

export interface KanjiNuanceGuide {
  char: string;
  headline: string;
  usageModeTag: string;
  teacherNote: string;
  cautionNote?: string;
  kunReadings: KanjiReadingCardItem[];
  onReadings: KanjiReadingCardItem[];
  highlightExamples: Array<{
    word: string;
    reading: string;
    english: string;
    readingUsed: string;
    readingKind: 'kun' | 'on';
  }>;
}

interface CuratedReadingDetail {
  gloss: string;
  role: ReadingUsageRole;
  badge?: string;
  rare?: boolean;
  displayAnnotated?: string;
  example?: { word: string; reading: string; english: string };
}

interface CuratedKanjiNuance {
  headline: string;
  usageModeTag: string;
  teacherNote: string;
  cautionNote?: string;
  readings?: Record<string, CuratedReadingDetail>;
  highlightExamples?: Array<{
    word: string;
    reading: string;
    english: string;
    readingUsed: string;
    readingKind: 'kun' | 'on';
  }>;
}

const CURATED_KANJI_NUANCES: Record<string, CuratedKanjiNuance> = {
  '不': {
    headline: '不: negating prefix in compounds ("not", "un-", "non-")',
    usageModeTag: 'Compound Prefix',
    teacherNote:
      'In modern Japanese, 不 functions primarily as a negating element attached to the front of compound words, commonly read ふ or ぶ (expressing "not", "un-", or the absence of a quality). It is not used on its own as a standalone word meaning "not".',
    cautionNote:
      'The dictionary kun reading 〜ず is an outside-Joyo reading (表外読み). Ordinary modern verb negation uses 〜ない; 〜ず appears in set literary phrases like 知らず ("without knowing"), not as a standalone 不.',
    readings: {
      'ふ': {
        gloss: 'not, un-, non- (standard compound negator)',
        role: 'prefix_suffix',
        badge: 'Primary prefix',
        example: { word: '不可能', reading: 'ふかのう', english: 'impossible / not possible' },
      },
      'ぶ': {
        gloss: 'un-, clumsy, lacking (in selected compounds)',
        role: 'prefix_suffix',
        badge: 'Compound prefix',
        example: { word: '不器用', reading: 'ぶきよう', english: 'clumsy / unskilled' },
      },
      'ず': {
        gloss: 'without doing (outside-Joyo literary kun reading; modern Japanese uses 〜ない)',
        role: 'rare_hyogai',
        badge: 'Outside Joyo',
        rare: true,
        displayAnnotated: '〜ず',
      },
    },
    highlightExamples: [
      { word: '不可能', reading: 'ふかのう', english: 'impossible / not possible', readingUsed: 'ふ', readingKind: 'on' },
      { word: '不便', reading: 'ふべん', english: 'inconvenient / not convenient', readingUsed: 'ふ', readingKind: 'on' },
      { word: '不器用', reading: 'ぶきよう', english: 'clumsy / unskilled', readingUsed: 'ぶ', readingKind: 'on' },
    ],
  },
  '員': {
    headline: '員: member, staff, or personnel inside compounds',
    usageModeTag: 'Compound Suffix',
    teacherNote:
      'In everyday Japanese, 員 is almost always read いん as a suffix naming a member of a group, workplace, or organization (会社員, 店員, 会員). It is not normally used alone to say "member".',
    cautionNote:
      'The kun reading かず is a rare, non-standard dictionary reading; everyday Japanese uses 数 (かず) for "number" and 員 (いん) inside role compounds.',
    readings: {
      'いん': {
        gloss: 'member, employee, or staff of an organization',
        role: 'prefix_suffix',
        badge: 'Primary suffix',
        example: { word: '会社員', reading: 'かいしゃいん', english: 'company employee' },
      },
      'かず': {
        gloss: 'count / number (rare dictionary kun reading)',
        role: 'rare_hyogai',
        badge: 'Rare / Non-compound',
        rare: true,
      },
    },
    highlightExamples: [
      { word: '会社員', reading: 'かいしゃいん', english: 'company employee', readingUsed: 'いん', readingKind: 'on' },
      { word: '店員', reading: 'てんいん', english: 'shop clerk / staff', readingUsed: 'いん', readingKind: 'on' },
      { word: '全員', reading: 'ぜんいん', english: 'all members / everyone', readingUsed: 'いん', readingKind: 'on' },
    ],
  },
  '半': {
    headline: '半: half, midpoint, or partial proportion',
    usageModeTag: 'Standalone & Compounds',
    teacherNote:
      '半 expresses half of a quantity, time unit, or interval. In daily speech it most often appears with its on reading はん (半分, 三時半, 半額), while its kun reading なか.ば ("midway / halfway through") appears in slightly more formal phrasing.',
    readings: {
      'はん': {
        gloss: 'half (quantity, clock half-past, or half-price)',
        role: 'compound',
        badge: 'Everyday On',
        example: { word: '半分', reading: 'はんぶん', english: 'half' },
      },
      'なかば': {
        gloss: 'middle / halfway point (of a month, season, or effort)',
        role: 'standalone',
        badge: 'Formal Kun',
        displayAnnotated: 'なか.ば',
        example: { word: '半ば', reading: 'なかば', english: 'middle / halfway' },
      },
    },
  },
  '好': {
    headline: '好: fondness, preference, and goodwill',
    usageModeTag: 'Adjective, Verb & Compounds',
    teacherNote:
      '好 carries the idea of liking or favoring something. As a na-adjective 好き (すき) it is the core everyday word for "like"; 好む (このむ) is a slightly more formal verb ("to prefer"); in compounds it takes the on reading こう (好意, 好調).',
    readings: {
      'すき': {
        gloss: 'liked / favorite (everyday na-adjective 好き)',
        role: 'verb_adj',
        badge: 'Everyday Kun',
        displayAnnotated: 'す.き',
        example: { word: '好き', reading: 'すき', english: 'like / fond of' },
      },
      'すく': {
        gloss: 'to like / be fond of (verb stem of 好き)',
        role: 'verb_adj',
        badge: 'Verb Kun',
        displayAnnotated: 'す.く',
        example: { word: '好き', reading: 'すき', english: 'like / fond of' },
      },
      'このむ': {
        gloss: 'to prefer / be partial to (formal verb)',
        role: 'verb_adj',
        badge: 'Formal Verb',
        displayAnnotated: 'この.む',
        example: { word: '好む', reading: 'このむ', english: 'to prefer / like' },
      },
      'こう': {
        gloss: 'favorable, goodwill, good condition (in compounds)',
        role: 'compound',
        badge: 'Compound On',
        example: { word: '好意', reading: 'こうい', english: 'goodwill / kindness' },
      },
    },
  },
  '前': {
    headline: '前: front (in space) or before (in time)',
    usageModeTag: 'Standalone & Compounds',
    teacherNote:
      '前 works both spatially ("in front of", 駅の前) and temporally ("before / ago", 三年前) using its standalone kun reading まえ. Inside compounds like 午前 ("morning / AM") or 前半 ("first half"), it shifts to the on reading ぜん.',
    readings: {
      'まえ': {
        gloss: 'front, before, ago (standalone everyday noun)',
        role: 'standalone',
        badge: 'Standalone Kun',
        example: { word: '前', reading: 'まえ', english: 'front / before' },
      },
      'ぜん': {
        gloss: 'prior, front, before (in compounds)',
        role: 'compound',
        badge: 'Compound On',
        example: { word: '午前', reading: 'ごぜん', english: 'morning / A.M.' },
      },
    },
  },
  '生': {
    headline: '生: life, birth, growth, and raw freshness',
    usageModeTag: 'High-Polysemy Core',
    teacherNote:
      '生 is one of Japanese\'s richest core kanji: okurigana changes both reading and sense (生きる "to live", 生まれる "to be born", 生える "to sprout"). Standalone 生 (なま) means "raw / draft / live", while compounds use せい (学生, 生活) or しょう (一生).',
    readings: {
      'いきる': {
        gloss: 'to live / be alive (verb 生きる)',
        role: 'verb_adj',
        displayAnnotated: 'い.きる',
        example: { word: '生きる', reading: 'いきる', english: 'to live' },
      },
      'うまれる': {
        gloss: 'to be born (verb 生まれる)',
        role: 'verb_adj',
        displayAnnotated: 'う.まれる',
        example: { word: '生まれる', reading: 'うまれる', english: 'to be born' },
      },
      'うむ': {
        gloss: 'to give birth to / produce (verb 生む)',
        role: 'verb_adj',
        displayAnnotated: 'う.む',
        example: { word: '生む', reading: 'うむ', english: 'to give birth to' },
      },
      'なま': {
        gloss: 'raw, uncooked, fresh, live broadcast',
        role: 'standalone',
        example: { word: '生', reading: 'なま', english: 'raw / fresh' },
      },
      'はえる': {
        gloss: 'to grow / sprout (plants, hair, teeth)',
        role: 'verb_adj',
        displayAnnotated: 'は.える',
        example: { word: '生える', reading: 'はえる', english: 'to grow / sprout' },
      },
      'せい': {
        gloss: 'life, student, living (most common compound On)',
        role: 'compound',
        example: { word: '生活', reading: 'せいかつ', english: 'daily life' },
      },
      'しょう': {
        gloss: 'lifetime, birth (selected compounds like 一生)',
        role: 'compound',
        example: { word: '一生', reading: 'いっしょう', english: 'a lifetime' },
      },
    },
  },
  '回': {
    headline: '回: turning, rotating, and counting occurrences',
    usageModeTag: 'Counter, Verb & Compounds',
    teacherNote:
      '回 pairs physical rotation (回る "to spin / go around", 回す "to turn something") with counting occurrences using かい (一回 "once", 今回 "this time"). Notice the okurigana tells you whether it is an intransitive verb, transitive verb, or counter.',
    readings: {
      'まわる': {
        gloss: 'to turn / rotate / go around (intransitive)',
        role: 'verb_adj',
        displayAnnotated: 'まわ.る',
        example: { word: '回る', reading: 'まわる', english: 'to turn / go around' },
      },
      'まわす': {
        gloss: 'to spin / pass around (transitive)',
        role: 'verb_adj',
        displayAnnotated: 'まわ.す',
        example: { word: '回す', reading: 'まわす', english: 'to turn / pass around' },
      },
      'かい': {
        gloss: 'counter for times / rounds / occurrences',
        role: 'prefix_suffix',
        badge: 'Counter / On',
        example: { word: '今回', reading: 'こんかい', english: 'this time' },
      },
    },
  },
  '毎': {
    headline: '毎: "every" as a time prefix (まい) or suffix (ごと)',
    usageModeTag: 'Prefix & Suffix',
    teacherNote:
      '毎 is never used as a standalone word. Before time nouns it takes the on reading まい (毎日 "every day", 毎週 "every week"); after nouns it takes the kun reading ごと (日ごと "day by day", 三日ごと "every three days"), often written in kana.',
    readings: {
      'まい': {
        gloss: 'every- (prefix before time nouns: 毎日, 毎年)',
        role: 'prefix_suffix',
        badge: 'Prefix On',
        example: { word: '毎日', reading: 'まいにち', english: 'every day' },
      },
      'ごと': {
        gloss: 'each / every interval (suffix: 日毎 / 日ごと, 回ごと)',
        role: 'prefix_suffix',
        badge: 'Suffix Kun',
        example: { word: '日毎', reading: 'ひごと', english: 'day by day / every day (often written 日ごと)' },
      },
    },
  },
  '用': {
    headline: '用: purpose, errand, business, and practical use',
    usageModeTag: 'Compounds, Suffix & Verb',
    teacherNote:
      '用 is read よう in everyday nouns and suffixes (用事 "errand", 用意 "preparation", 子供用 "for children"). Its kun reading もち.いる (用いる "to employ / utilize") is a formal written verb; everyday speech prefers 使う (つかう) for "use".',
    readings: {
      'よう': {
        gloss: 'use, errand, "for ~" suffix (everyday On)',
        role: 'compound',
        example: { word: '用意', reading: 'ようい', english: 'preparation' },
      },
      'もちいる': {
        gloss: 'to employ / make use of (formal verb 用いる)',
        role: 'verb_adj',
        displayAnnotated: 'もち.いる',
        example: { word: '用いる', reading: 'もちいる', english: 'to use / employ' },
      },
      'もち': {
        gloss: 'stem of formal verb 用いる (もちいる)',
        role: 'verb_adj',
        displayAnnotated: 'もち.いる',
        example: { word: '用いる', reading: 'もちいる', english: 'to use / employ' },
      },
    },
  },
  '無': {
    headline: '無: absence, "without", and non-existence',
    usageModeTag: 'Prefix & Adjective',
    teacherNote:
      'In compounds, 無 acts as a "without / zero / free of" prefix read む (無料 "free of charge", 無理 "impossible") or ぶ (無事 "safe"). Its kun reading ない (無い) is the everyday word for "does not exist", though in modern Japanese ない is usually written in hiragana.',
    readings: {
      'む': {
        gloss: 'none, free of, without (compound prefix)',
        role: 'prefix_suffix',
        example: { word: '無料', reading: 'むりょう', english: 'free of charge' },
      },
      'ぶ': {
        gloss: 'without incident / impolite (set compounds)',
        role: 'compound',
        example: { word: '無事', reading: 'ぶじ', english: 'safe / without incident' },
      },
      'ない': {
        gloss: 'to not exist / have none (usually written ない)',
        role: 'verb_adj',
        displayAnnotated: 'な.い',
        example: { word: '無い', reading: 'ない', english: 'not present / none' },
      },
    },
  },
  '非': {
    headline: '非: "non-", "un-", extraordinary, or wrong',
    usageModeTag: 'Compound Prefix',
    teacherNote:
      '非 is almost exclusively used inside compounds with the on reading ひ, marking negation ("non-" as in 非公開) or something beyond ordinary limits (非常 "emergency / extraordinary"). It is not used alone in casual conversation.',
    readings: {
      'ひ': {
        gloss: 'non-, un-, extraordinary (compound On)',
        role: 'prefix_suffix',
        example: { word: '非常', reading: 'ひじょう', english: 'emergency / extraordinary' },
      },
      'あらず': {
        gloss: 'is not (classical/outside-Joyo reading)',
        role: 'rare_hyogai',
        badge: 'Classical / Rare',
        rare: true,
      },
    },
  },
  '未': {
    headline: '未: "not yet" (incomplete or still ahead)',
    usageModeTag: 'Compound Prefix',
    teacherNote:
      '未 means something has not happened yet, appearing primarily in compounds as み (未来 "future", 未定 "undecided", 未成年 "minor"). The kun readings いま.だ and まだ are usually written in hiragana (まだ "not yet") in modern Japanese.',
    readings: {
      'み': {
        gloss: 'not yet, un- (compound prefix)',
        role: 'prefix_suffix',
        example: { word: '未来', reading: 'みらい', english: 'future' },
      },
      'まだ': {
        gloss: 'still / not yet (normally written in kana まだ)',
        role: 'rare_hyogai',
        badge: 'Usually Kana',
        rare: true,
      },
      'いまだ': {
        gloss: 'as yet / still not (formal literary kun)',
        role: 'rare_hyogai',
        badge: 'Literary Kun',
        rare: true,
      },
    },
  },
  '的': {
    headline: '的: adjective-forming suffix (-teki) or physical target (mato)',
    usageModeTag: 'Suffix & Standalone',
    teacherNote:
      'As the suffix てき, 的 turns abstract nouns into na-adjectives meaning "-like" or "-ical" (具体的 "concrete", 基本的 "basic"). Standalone 的 (まと) means a physical or metaphorical "target" (的を射る).',
    readings: {
      'てき': {
        gloss: '-ical / -like (turns nouns into na-adjectives)',
        role: 'prefix_suffix',
        badge: 'Suffix On',
        example: { word: '目的', reading: 'もくてき', english: 'purpose / goal' },
      },
      'まと': {
        gloss: 'target / bullseye (standalone noun)',
        role: 'standalone',
        badge: 'Standalone Kun',
        example: { word: '的', reading: 'まと', english: 'target / mark' },
      },
    },
  },
  '気': {
    headline: '気: spirit, mood, attention, and atmosphere',
    usageModeTag: 'Standalone & Compounds',
    teacherNote:
      '気 is one of the most productive words in everyday Japanese. Standalone 気 (き) appears in countless expressions of mood and intention (気をつける "be careful", 気がする "have a feeling"), and combines into daily nouns like 天気 ("weather"), 元気 ("energetic"), and 気持ち ("feeling").',
    readings: {
      'き': {
        gloss: 'spirit, mind, mood, air (everyday On)',
        role: 'standalone',
        example: { word: '天気', reading: 'てんき', english: 'weather' },
      },
      'け': {
        gloss: 'hint, trace, sign (e.g. 気配 "presence")',
        role: 'compound',
        example: { word: '気配', reading: 'けはい', english: 'indication / presence' },
      },
    },
  },
  '行': {
    headline: '行: going, carrying out, lines of text, and banks',
    usageModeTag: 'Verb & Compounds',
    teacherNote:
      'With okurigana, 行く (いく) is the core verb "to go" while 行う (おこなう) means "to carry out / hold (an event)". In compounds, 行 is read こう (旅行 "travel", 銀行 "bank") or ぎょう (行列 "queue", 行 "line of text").',
    readings: {
      'いく': { gloss: 'to go (core everyday verb)', role: 'verb_adj', displayAnnotated: 'い.く', example: { word: '行く', reading: 'いく', english: 'to go' } },
      'ゆく': { gloss: 'to go (literary / poetic variant)', role: 'verb_adj', displayAnnotated: 'ゆ.く', example: { word: '行く', reading: 'ゆく', english: 'to go' } },
      'おこなう': { gloss: 'to carry out / conduct (formal verb)', role: 'verb_adj', displayAnnotated: 'おこな.う', example: { word: '行う', reading: 'おこなう', english: 'to hold / conduct' } },
      'こう': { gloss: 'travel, action, bank (primary On)', role: 'compound', example: { word: '旅行', reading: 'りょこう', english: 'travel / trip' } },
      'ぎょう': { gloss: 'row, line of text, practice (secondary On)', role: 'compound', example: { word: '行列', reading: 'ぎょうれつ', english: 'line / queue' } },
    },
  },
  '空': {
    headline: '空: sky above, or empty / available space',
    usageModeTag: 'Dual-Sense Core',
    teacherNote:
      '空 carries two distinct everyday ideas: "sky" (そら) and "empty / vacant" (から as a noun, 空く あく "become free / empty"). Compounds use くう (空気 "air", 空港 "airport"), connecting both senses through open space.',
    readings: {
      'そら': { gloss: 'sky (standalone noun)', role: 'standalone', example: { word: '空', reading: 'そら', english: 'sky' } },
      'あく': { gloss: 'to become empty / available (verb 空く)', role: 'verb_adj', displayAnnotated: 'あ.く', example: { word: '空く', reading: 'あく', english: 'to become empty / free' } },
      'あける': { gloss: 'to vacate / leave space (transitive)', role: 'verb_adj', displayAnnotated: 'あ.ける', example: { word: '空ける', reading: 'あける', english: 'to empty / clear space' } },
      'から': { gloss: 'empty (container, seat, hands)', role: 'standalone', example: { word: '空', reading: 'から', english: 'empty' } },
      'くう': { gloss: 'air, sky, aviation, emptiness (On)', role: 'compound', example: { word: '空気', reading: 'くうき', english: 'air / atmosphere' } },
    },
  },
  '開': {
    headline: '開: opening physically, opening wide, or hosting an event',
    usageModeTag: 'Verb Trio & Compounds',
    teacherNote:
      'Watch the okurigana on 開: 開く (あく) is intransitive ("a door opens"), 開ける (あける) is transitive ("open a door"), and 開く (ひらく) means opening wide or holding a meeting/event. Compounds take かい (開始 "start", 開催 "hosting").',
    readings: {
      'あく': { gloss: 'to open by itself (intransitive)', role: 'verb_adj', displayAnnotated: 'あ.く', example: { word: '開く', reading: 'あく', english: 'to open (intransitive)' } },
      'あける': { gloss: 'to open something (transitive)', role: 'verb_adj', displayAnnotated: 'あ.ける', example: { word: '開ける', reading: 'あける', english: 'to open (transitive)' } },
      'ひらく': { gloss: 'to open wide / hold an event / open a book', role: 'verb_adj', displayAnnotated: 'ひら.く', example: { word: '開く', reading: 'ひらく', english: 'to open wide / hold' } },
      'かい': { gloss: 'start, open, develop (compound On)', role: 'compound', example: { word: '開始', reading: 'かいし', english: 'start / beginning' } },
    },
  },
  '分': {
    headline: '分: dividing, understanding, minutes, and one\'s share',
    usageModeTag: 'Verb, Counter & Compounds',
    teacherNote:
      'All senses of 分 trace back to "dividing clearly": 分かる (わかる "understand", seeing parts clearly), 分ける (わける "divide / share"), and counters ふん/ぷん ("minute") or ぶん ("portion / share", 半分 "half").',
    readings: {
      'わかる': { gloss: 'to understand / be clear (verb 分かる)', role: 'verb_adj', displayAnnotated: 'わ.かる', example: { word: '分かる', reading: 'わかる', english: 'to understand' } },
      'わける': { gloss: 'to divide / split / share (verb 分ける)', role: 'verb_adj', displayAnnotated: 'わ.ける', example: { word: '分ける', reading: 'わける', english: 'to divide / share' } },
      'ふん': { gloss: 'minute counter / division (also ぷん)', role: 'prefix_suffix', example: { word: '五分', reading: 'ごふん', english: 'five minutes' } },
      'ぶん': { gloss: 'part, share, portion (in compounds)', role: 'compound', example: { word: '自分', reading: 'じぶん', english: 'oneself' } },
    },
  },
  '方': {
    headline: '方: direction, polite "person", and "way of doing"',
    usageModeTag: 'Standalone & Versatile Suffix',
    teacherNote:
      '方 shifts meaning by reading: かた means a polite "person" (あの方) or attaches to verb stems as "way of doing" (読み方 "way of reading"); ほう means "direction / side / rather" (こちらの方); ぽう/ほう appear in compounds like 方法 ("method").',
    readings: {
      'かた': { gloss: 'polite person, or "way of ~ing" suffix', role: 'standalone', example: { word: '読み方', reading: 'よみかた', english: 'way of reading' } },
      'ほう': { gloss: 'direction, side, method (On)', role: 'compound', example: { word: '方法', reading: 'ほうほう', english: 'method / way' } },
    },
  },
  '間': {
    headline: '間: space or interval between things and moments',
    usageModeTag: 'Standalone & Compounds',
    teacherNote:
      '間 names the gap between two points in space or time. Standalone あいだ means "between / during", ま means "interval / pause / room" (間に合う "be on time"), and かん builds time/space compounds like 時間 ("time") and 人間 ("human").',
    readings: {
      'あいだ': { gloss: 'between, interval, while (standalone)', role: 'standalone', example: { word: '間', reading: 'あいだ', english: 'between / interval' } },
      'ま': { gloss: 'pause, room, right timing (間に合う)', role: 'standalone', example: { word: '間に合う', reading: 'まにあう', english: 'to be on time' } },
      'かん': { gloss: 'period, duration, space (compound On)', role: 'compound', example: { word: '時間', reading: 'じかん', english: 'time / hour' } },
      'けん': { gloss: 'society, public world (set compounds like 世間)', role: 'compound', example: { word: '世間', reading: 'せけん', english: 'society / the world' } },
    },
  },
  '口': {
    headline: '口: mouth, opening, entrance, and spoken expression',
    usageModeTag: 'Standalone & Compounds',
    teacherNote:
      'Standalone 口 (くち) means "mouth" or "opening / entrance" (入口, 出口). Inside Sino-Japanese compounds it takes the on reading こう (人口 "population", 口座 "bank account") or secondary on く in set phrases like 口調 (くちょう "tone of voice").',
    readings: {
      'くち': { gloss: 'mouth, entrance, opening (everyday Kun)', role: 'standalone', example: { word: '口', reading: 'くち', english: 'mouth / opening' } },
      'こう': { gloss: 'mouth, population, account (primary On)', role: 'compound', example: { word: '人口', reading: 'じんこう', english: 'population' } },
      'く': { gloss: 'speech, tone, phrasing (secondary On: 口調)', role: 'compound', example: { word: '口調', reading: 'くちょう', english: 'tone of voice / phrasing' } },
    },
  },
  '直': {
    headline: '直: straight, direct, honest, and fixing/straightening',
    usageModeTag: 'Verb & Compounds',
    teacherNote:
      '直 connects "straight / direct" (直線 "straight line", 直接 "directly", on ちょく) with "straightening out / repairing" (直す なおす "to fix"). Secondary on じき appears in 正直 (しょうじき "honest"), while 素直 (すなお "frank / gentle") is a special reading.',
    readings: {
      'なおす': { gloss: 'to fix / repair / correct (verb 直す)', role: 'verb_adj', displayAnnotated: 'なお.す', example: { word: '直す', reading: 'なおす', english: 'to fix / repair' } },
      'ただちに': { gloss: 'immediately / at once (formal adverb 直ちに)', role: 'verb_adj', displayAnnotated: 'ただ.ちに', example: { word: '直ちに', reading: 'ただちに', english: 'immediately / right away' } },
      'ちょく': { gloss: 'straight, direct (直線, 直接)', role: 'compound', example: { word: '直線', reading: 'ちょくせん', english: 'straight line' } },
      'じき': { gloss: 'honest, direct, soon (正直, 直筆)', role: 'compound', example: { word: '正直', reading: 'しょうじき', english: 'honest / frank' } },
    },
  },
  '外': {
    headline: '外: outside, foreign, and removing/missing the mark',
    usageModeTag: 'Standalone, Verb & Compounds',
    teacherNote:
      'Standalone 外 (そと) means "outside / outdoors", and the verb 外す (はずす) means "to take off / remove / miss". In compounds, primary on がい builds everyday words (外国 "foreign country", 意外 "unexpected"), while secondary on げ appears in 外科 ("surgery").',
    readings: {
      'そと': { gloss: 'outside / outdoors (everyday Kun)', role: 'standalone', example: { word: '外', reading: 'そと', english: 'outside / outdoors' } },
      'はずす': { gloss: 'to remove / take off / unfasten (verb 外す)', role: 'verb_adj', displayAnnotated: 'はず.す', example: { word: '外す', reading: 'はずす', english: 'to remove / take off' } },
      'がい': { gloss: 'outside, foreign, beyond (primary On)', role: 'compound', example: { word: '外国', reading: 'がいこく', english: 'foreign country' } },
      'げ': { gloss: 'external / surgical (secondary On: 外科)', role: 'compound', example: { word: '外科', reading: 'げか', english: 'surgery' } },
    },
  },
  '明': {
    headline: '明: bright light, clarity, and dawn / next day',
    usageModeTag: 'Adjective & Compounds',
    teacherNote:
      'As an i-adjective, 明るい (あかるい) means "bright" or "cheerful". In compounds, 明 uses めい for clarity and explanation (説明 "explanation", 明確 "clear") and みょう in 光明 ("ray of hope") and formal 明日 (みょうにち; everyday "tomorrow" is irregular あした).',
    readings: {
      'あかるい': { gloss: 'bright / cheerful / well-lit (adjective 明るい)', role: 'verb_adj', displayAnnotated: 'あか.るい', example: { word: '明るい', reading: 'あかるい', english: 'bright / cheerful' } },
      'めい': { gloss: 'clear, bright, explain (primary On)', role: 'compound', example: { word: '説明', reading: 'せつめい', english: 'explanation' } },
      'みょう': { gloss: 'bright ray, next (secondary On: 光明)', role: 'compound', example: { word: '光明', reading: 'こうみょう', english: 'ray of light / hope' } },
    },
  },
};

/**
 * Betterment 2.0 #12: Format English Mode 1 choice tiles in clean sentence case
 * instead of ALL CAPS, while preserving Japanese choices & underlying grading data.
 *
 * Examples:
 *   "DIAGRAM" -> "Diagram"
 *   "FOND OF" -> "Fond of"
 *   "SEVEN-DAY CYCLE" -> "Seven-day cycle"
 */
export function formatMode1TileLabel(choice: string, isHiraganaPrompt: boolean): string {
  if (isHiraganaPrompt) return choice;
  const trimmed = choice.trim();
  if (!trimmed) return choice;
  // Normalize all-caps or title-cased English glosses into clean sentence case,
  // preserving uppercase acronyms like "JLPT" or "A.M." if explicitly mixed-case,
  // while converting shouty uppercase strings cleanly.
  const lower = trimmed.toLowerCase();
  const formatted = lower.replace(/^([^a-z]*)([a-z])/, (_, prefix: string, ch: string) => `${prefix}${ch.toUpperCase()}`);
  // Preserve standalone English pronoun "I" and standard acronyms inside glosses
  return formatted
    .replace(/\b(jlpt|tv|cd|pc|atm|gps|dna)\b/gi, (m) => m.toUpperCase())
    .replace(/\ba\.m\./gi, 'A.M.')
    .replace(/\bp\.m\./gi, 'P.M.');
}

function findVerifiedExampleForReading(
  kanji: KanjiEntry,
  rawReading: string,
  kind: 'kun' | 'on'
): { word: string; reading: string; english: string; isExactStandalone: boolean } | undefined {
  const clean = normKana(rawReading);
  if (!clean) return undefined;
  const okuri =
    kind === 'kun' && rawReading.includes('.')
      ? normKana(rawReading.slice(rawReading.indexOf('.') + 1))
      : undefined;
  const lexicon = getLexiconForKanji(kanji.char);

  if (kind === 'kun' && okuri) {
    const exactWord = `${kanji.char}${okuri}`;
    const exExact = kanji.examples.find(
      (e) => e.word === exactWord && normKana(e.reading) === clean
    );
    if (exExact) {
      return { word: exExact.word, reading: exExact.reading, english: exExact.english, isExactStandalone: true };
    }
    const lexExact = lexicon.find(
      (w) => w.word === exactWord && normKana(w.reading) === clean
    );
    if (lexExact) {
      return { word: lexExact.word, reading: lexExact.reading, english: lexExact.meaning, isExactStandalone: true };
    }
  }

  if (kind === 'kun' && !okuri) {
    const exExact = kanji.examples.find(
      (e) => e.word === kanji.char && normKana(e.reading) === clean
    );
    if (exExact) {
      return { word: exExact.word, reading: exExact.reading, english: exExact.english, isExactStandalone: true };
    }
    const lexExact = lexicon.find(
      (w) => w.word === kanji.char && normKana(w.reading) === clean
    );
    if (lexExact) {
      return { word: lexExact.word, reading: lexExact.reading, english: lexExact.meaning, isExactStandalone: true };
    }
  }

  const kunStems = kanji.kun.map((r) => normKana(r.split('.')[0])).filter(Boolean);

  // Verified positional match in curated examples
  const exHit = kanji.examples.find(
    (e) =>
      (normKana(e.targetPronunciation) === clean || normKana(e.reading) === clean) &&
      verifyKanjiPronunciationPosition(kanji.char, e.word, e.reading, clean, {
        allowSokuon: kind === 'on',
        expectedOkurigana: okuri,
        kind,
        kunStems,
      })
  );
  if (exHit) {
    return {
      word: exHit.word,
      reading: exHit.reading,
      english: exHit.english,
      isExactStandalone: exHit.word === kanji.char,
    };
  }

  // Verified positional match in lexicon
  const lexHit = lexicon.find((w) =>
    verifyKanjiPronunciationPosition(kanji.char, w.word, w.reading, clean, {
      allowSokuon: kind === 'on',
      expectedOkurigana: okuri,
      kind,
      kunStems,
    })
  );
  if (lexHit) {
    return {
      word: lexHit.word,
      reading: lexHit.reading,
      english: lexHit.meaning,
      isExactStandalone: lexHit.word === kanji.char,
    };
  }

  return undefined;
}

function buildReadingItem(
  kanji: KanjiEntry,
  rawReading: string,
  kind: 'kun' | 'on',
  curated?: CuratedKanjiNuance
): KanjiReadingCardItem | null {
  const clean = normKana(rawReading);
  if (!clean || !isPureKana(clean)) return null;

  const curatedDetail = curated?.readings?.[clean];
  const coverageRec = lookupCuratedReadingCoverage(kanji.char, kind, clean);

  // Priority: curated detail example > curated coverage anchor (when anchored/repaired) > verified catalog/lexicon anchor
  const curatedEx = curatedDetail?.example && curatedDetail.example.word.includes(kanji.char)
    ? { ...curatedDetail.example, isExactStandalone: curatedDetail.example.word === kanji.char }
    : undefined;
  const coverageEx =
    coverageRec?.word && coverageRec.reading && coverageRec.english && coverageRec.word.includes(kanji.char)
      ? {
          word: coverageRec.word,
          reading: coverageRec.reading,
          english: coverageRec.english,
          isExactStandalone: coverageRec.word === kanji.char,
        }
      : undefined;
  // If coverageRec explicitly classified a reading as rare/outside_joyo WITHOUT a word (e.g. 不:kun:ず, 霞:on:か),
  // do NOT let a weaker fallback attach a wrong word!
  const verifiedEx =
    curatedEx ??
    coverageEx ??
    (coverageRec && !coverageRec.word ? undefined : findVerifiedExampleForReading(kanji, rawReading, kind));

  const hasOkurigana = kind === 'kun' && rawReading.includes('.');
  const okuri = hasOkurigana ? normKana(rawReading.slice(rawReading.indexOf('.') + 1)) : '';
  const annotated =
    curatedDetail?.displayAnnotated ??
    (hasOkurigana ? katakanaToHiragana(cleanReading(rawReading)) : clean);

  let usageRole: ReadingUsageRole;
  let isRareOrHyogai = Boolean(curatedDetail?.rare ?? coverageRec?.rare);
  if (curatedDetail) {
    usageRole = curatedDetail.role;
  } else if (coverageRec?.rare) {
    usageRole = 'rare_hyogai';
    isRareOrHyogai = true;
  } else if (kind === 'on') {
    usageRole = verifiedEx?.isExactStandalone ? 'standalone' : 'compound';
  } else if (hasOkurigana) {
    usageRole = 'verb_adj';
  } else if (verifiedEx?.isExactStandalone) {
    usageRole = 'standalone';
  } else if (verifiedEx) {
    usageRole = 'compound';
  } else {
    usageRole = 'rare_hyogai';
    isRareOrHyogai = true;
  }

  const coverageStatus: ReadingCoverageStatus = verifiedEx
    ? coverageRec?.rare || curatedDetail?.rare
      ? 'rare_literary'
      : 'anchored'
    : hasOkurigana
      ? 'anchored'
      : coverageRec?.status ?? (isRareOrHyogai ? 'outside_joyo' : 'bound_compound');

  const usageBadge =
    curatedDetail?.badge ??
    (coverageStatus === 'outside_joyo'
      ? 'Outside Joyo'
      : coverageStatus === 'name_or_place'
        ? 'Names / Places'
        : coverageStatus === 'kana_preferred'
          ? 'Usually Kana'
          : usageRole === 'rare_hyogai'
            ? 'Rare / Literary'
            : usageRole === 'verb_adj'
              ? 'Verb / Adj'
              : usageRole === 'standalone'
                ? 'Standalone'
                : usageRole === 'prefix_suffix'
                  ? 'Prefix / Suffix'
                  : kind === 'on'
                    ? 'Compound On'
                    : 'Compound Kun');

  let meaningGloss = curatedDetail?.gloss ?? '';
  if (!meaningGloss) {
    if (verifiedEx) {
      meaningGloss =
        verifiedEx.isExactStandalone || (hasOkurigana && verifiedEx.word === `${kanji.char}${okuri}`)
          ? verifiedEx.english
          : `${kanji.meaning} (in ${verifiedEx.word}: ${verifiedEx.english})`;
    } else if (coverageRec?.note) {
      meaningGloss = coverageRec.note;
    } else if (hasOkurigana) {
      meaningGloss = `${kanji.meaning} (written ${kanji.char}${okuri})`;
    } else if (isRareOrHyogai) {
      meaningGloss = `${kanji.meaning} (rare dictionary reading; uncommon on its own in modern speech)`;
    } else {
      meaningGloss = kanji.meaning;
    }
  }

  const example =
    verifiedEx
      ? { word: verifiedEx.word, reading: verifiedEx.reading, english: verifiedEx.english }
      : hasOkurigana
        ? { word: `${kanji.char}${okuri}`, reading: clean, english: kanji.meaning }
        : undefined;

  return {
    reading: clean,
    annotatedReading: annotated,
    romaji: kanaToRomaji(clean),
    kind,
    meaningGloss,
    usageRole,
    usageBadge,
    isRareOrHyogai,
    coverageStatus,
    ...(coverageRec?.note ? { usageNote: coverageRec.note } : {}),
    example,
  };
}

/**
 * Generates a concise, teacher-quality usage & nuance guide plus separated Kun'yomi and On'yomi
 * breakdown cards for ANY kanji in Kurogane's 2,227-kanji catalog.
 */
export function buildKanjiNuanceGuide(kanji: KanjiEntry): KanjiNuanceGuide {
  const curated = CURATED_KANJI_NUANCES[kanji.char];

  const seenKun = new Set<string>();
  const kunReadings: KanjiReadingCardItem[] = [];
  for (const raw of kanji.kun) {
    const clean = normKana(raw);
    if (!clean || seenKun.has(clean)) continue;
    seenKun.add(clean);
    const item = buildReadingItem(kanji, raw, 'kun', curated);
    if (item) kunReadings.push(item);
  }

  const seenOn = new Set<string>();
  const onReadings: KanjiReadingCardItem[] = [];
  for (const raw of kanji.on) {
    const clean = normKana(raw);
    if (!clean || seenOn.has(clean)) continue;
    seenOn.add(clean);
    const item = buildReadingItem(kanji, raw, 'on', curated);
    if (item) onReadings.push(item);
  }

  // Sort common readings ahead of rare/outside-Joyo readings so learners see everyday usage first
  kunReadings.sort((a, b) => Number(a.isRareOrHyogai) - Number(b.isRareOrHyogai));

  if (curated) {
    const highlights =
      curated.highlightExamples ??
      [...kunReadings, ...onReadings]
        .filter((r) => !r.isRareOrHyogai && r.example)
        .slice(0, 3)
        .map((r) => ({
          word: r.example!.word,
          reading: r.example!.reading,
          english: r.example!.english,
          readingUsed: r.reading,
          readingKind: r.kind,
        }));

    return {
      char: kanji.char,
      headline: curated.headline,
      usageModeTag: curated.usageModeTag,
      teacherNote: curated.teacherNote,
      cautionNote: curated.cautionNote,
      kunReadings,
      onReadings,
      highlightExamples: highlights,
    };
  }

  // Intelligent structural synthesis for all remaining kanji in the 2,227 catalog
  const primaryMeaning = kanji.meaning;
  const altList = (kanji.altMeanings ?? []).filter(
    (m) => m.trim().toLowerCase() !== primaryMeaning.trim().toLowerCase()
  );
  const meaningSpread =
    altList.length > 0
      ? `"${primaryMeaning}" (also ${altList.slice(0, 2).map((m) => `"${m}"`).join(', ')})`
      : `"${primaryMeaning}"`;

  const activeKun = kunReadings.filter((r) => !r.isRareOrHyogai);
  const rareKun = kunReadings.filter((r) => r.isRareOrHyogai);
  const verbAdjKun = activeKun.filter((r) => r.usageRole === 'verb_adj');
  const standaloneKun = activeKun.filter((r) => r.usageRole === 'standalone');
  const primaryOn = onReadings[0];
  const primaryOnEx = primaryOn?.example;

  let usageModeTag = 'Compound Core';
  let headline = `${kanji.char}: ${primaryMeaning}`;
  const noteParts: string[] = [];
  let cautionNote: string | undefined;

  if (standaloneKun.length > 0 && primaryOn) {
    usageModeTag = 'Standalone & Compounds';
    const sk = standaloneKun[0];
    noteParts.push(
      `${kanji.char} carries the core idea of ${meaningSpread}. On its own, it works as the native Japanese word ${sk.example?.word ?? kanji.char} (${sk.reading}, "${sk.example?.english ?? primaryMeaning}").`
    );
    noteParts.push(
      primaryOnEx
        ? `Inside multi-kanji compounds, it shifts to the on reading ${primaryOn.reading}, as in ${primaryOnEx.word} (${primaryOnEx.reading}, "${primaryOnEx.english}").`
        : `Inside multi-kanji compounds, it typically takes the on reading ${primaryOn.reading}.`
    );
  } else if (verbAdjKun.length > 0) {
    usageModeTag = primaryOn ? 'Verb / Adj & Compounds' : 'Verb / Adjective Stem';
    const vk = verbAdjKun[0];
    const okuriWord = vk.example?.word ?? `${kanji.char}`;
    noteParts.push(
      `${kanji.char} expresses ${meaningSpread}. Rather than standing bare, it pairs with hiragana okurigana to form native words like ${okuriWord} (${vk.reading}, "${vk.example?.english ?? primaryMeaning}").`
    );
    if (primaryOn) {
      noteParts.push(
        primaryOnEx
          ? `In kanji compounds it uses the on reading ${primaryOn.reading}, as in ${primaryOnEx.word} (${primaryOnEx.reading}, "${primaryOnEx.english}").`
          : `When combined into kanji compounds, it shifts to the on reading ${primaryOn.reading}.`
      );
    }
  } else if (activeKun.length > 0 && primaryOn) {
    usageModeTag = 'Kun & On Usage';
    const ak = activeKun[0];
    noteParts.push(
      `${kanji.char} carries the meaning ${meaningSpread}. Its native kun reading ${ak.reading} appears in words like ${ak.example?.word ?? kanji.char}${ak.example ? ` (${ak.example.reading}, "${ak.example.english}")` : ''}.`
    );
    noteParts.push(
      primaryOnEx
        ? `In Sino-Japanese compounds it uses the on reading ${primaryOn.reading}, as in ${primaryOnEx.word} (${primaryOnEx.reading}, "${primaryOnEx.english}").`
        : `In Sino-Japanese compounds it shifts to the on reading ${primaryOn.reading}.`
    );
  } else if (primaryOn) {
    usageModeTag = 'Compound Element';
    noteParts.push(
      `In modern Japanese, ${kanji.char} expresses ${meaningSpread} mainly as a building block inside compound words using its on reading ${primaryOn.reading}${onReadings[1] ? ` (or ${onReadings[1].reading})` : ''}, rather than standing alone as a separate word.`
    );
    if (primaryOnEx) {
      noteParts.push(
        `Anchor it through real words like ${primaryOnEx.word} (${primaryOnEx.reading}, "${primaryOnEx.english}") instead of treating the English gloss as a standalone Japanese word.`
      );
    }
  } else if (activeKun.length > 0) {
    usageModeTag = 'Native Kun Word';
    const ak = activeKun[0];
    noteParts.push(
      `${kanji.char} expresses ${meaningSpread} using its native Japanese kun reading ${ak.reading}${ak.example ? `, seen in ${ak.example.word} (${ak.example.reading}, "${ak.example.english}")` : ''}.`
    );
  } else {
    noteParts.push(
      `${kanji.char} carries the meaning ${meaningSpread}. Learn it through real Japanese compounds and phrases where its exact reading and nuance are clear.`
    );
  }

  if (rareKun.length > 0 && activeKun.length === 0 && primaryOn) {
    const rareList = rareKun.map((r) => r.reading).join(' / ');
    cautionNote = `Dictionary kun reading (${rareList}) is uncommon on its own in everyday speech; rely on the on reading ${primaryOn.reading} in real compounds first.`;
  } else if (verbAdjKun.length > 1) {
    const pair = verbAdjKun
      .slice(0, 2)
      .map((v) => `${v.example?.word ?? v.annotatedReading} (${v.reading})`)
      .join(' vs. ');
    cautionNote = `Watch the okurigana ending: ${pair} signal distinct usages of ${kanji.char}.`;
  } else if (altList.length >= 2) {
    headline = `${kanji.char}: ${primaryMeaning} (${altList[0]})`;
  }

  const highlightExamples = [...activeKun, ...onReadings]
    .filter((r) => r.example)
    .slice(0, 3)
    .map((r) => ({
      word: r.example!.word,
      reading: r.example!.reading,
      english: r.example!.english,
      readingUsed: r.reading,
      readingKind: r.kind,
    }));

  return {
    char: kanji.char,
    headline,
    usageModeTag,
    teacherNote: noteParts.join(' '),
    cautionNote,
    kunReadings,
    onReadings,
    highlightExamples,
  };
}
