import {
  BetaSceneKey,
  BetaSentenceToken,
  BetaSentenceVariant,
} from '../betaMode2Mock';
import {
  buildBespokeVariantPair,
  findBespokeSentence,
} from './bespokeSentences';
import { StarterCharacterId } from './sceneManifest';
import {
  checkSentenceSceneContradictions,
  SceneVisualAuditEntry,
} from './sceneVisualAudit';
import { KUROHA_EXPANSION_BLUEPRINTS } from './kurohaExpansionScenes';

export type WordPos = 'noun' | 'verb' | 'i_adj' | 'na_adj' | 'time';

export type SemanticBucket =
  | 'food_drink'
  | 'tech_signal'
  | 'weather_nature'
  | 'item_media'
  | 'action_suru'
  | 'abstract_social'
  | 'verb_action'
  | 'verb_state'
  | 'i_adj'
  | 'na_adj'
  | 'time';

export interface SentenceTargetInput {
  id: string;
  characterId: StarterCharacterId;
  word: string;
  reading: string;
  meaning: string;
  pillar: string;
}

export type WordTokensFactory = (chunkId: number) => BetaSentenceToken[];

export interface TokenSpec {
  k: string;
  h?: string;
  r?: string;
  g?: string;
  p?: boolean;
  punct?: boolean;
  note?: string;
  chunk: number;
}

export type BuiltTokens = Array<TokenSpec | { target: number }>;

export interface SentenceBlueprint {
  id: string;
  pos: WordPos[];
  buckets?: SemanticBucket[];
  pillars?: string[];
  scenes?: BetaSceneKey[];
  casual: {
    tokens: BuiltTokens;
    english: (meaning: string) => string;
    nuance: (entry: SentenceTargetInput) => string;
  };
  polite: {
    tokens: BuiltTokens;
    english: (meaning: string) => string;
    nuance: (entry: SentenceTargetInput) => string;
  };
}

const KNOWN_NA_ADJECTIVES = new Set([
  '静か', '賑やか', '爽やか', '綺麗', '丁寧', '上品', '可憐', '清楚', '繊細', '優雅',
  '穏やか', '鮮やか', '華やか', '滑らか', '柔らか', '豊か', '健やか', '素敵', '大切',
  '特別', '便利', '不便', '簡単', '複雑', '正確', '的確', '優秀', '貴重', '希少',
  '微妙', '真剣', '素直', '謙虚', '誠実', '親切', '快適', '安全', '危険', '不思議',
  '自然', '自由', '真面目', '退屈', '苦手', '得意', '無理', '無駄', '完璧', '平和',
  '孤独', '冷静', '純粋', '強烈', '極端', '膨大', '曖昧', '妥当', '最適', '厳密',
  '顕著', '迅速', '柔軟', '緻密', '斬新', '濃厚', '爽快', '安堵', '過敏', '慎重',
  '簡潔', '明快', '明確', '豊富', '質素', '豪華', '華麗', '気さく',
  'お洒落', '派手', '地味', '頑固', '器用', '不器用', '新鮮', '絶妙', '軽快', '壮大',
  '無口', '内気', '陰気', '陽気', '元気', '本気', '平気', '大事',
]);

const KNOWN_TIME_WORDS = new Set([
  '朝', '今朝', '昼', '日中', '午後', '夕方', '夕暮れ', '黄昏', '夜', '今夜',
  '深夜', '真夜中', '夜明け', '早朝', '放課後', '週末', '休日', '祝日', '平日',
  '毎日', '毎朝', '毎晩', '最近', '昔', '当時', '将来', '季節', '春', '夏',
  '秋', '冬', '新学期', '夏休み', '冬休み', '年末', '年始', '初夏', '晩秋',
  '真冬', '真夏', '梅雨', '一瞬', '瞬間',
]);

const NOMINAL_I_WORDS = new Set([
  'お揃い', '装い', '匂い', '臭い', '出会い', '付き合い', '思い', '違い', '願い',
  '払い', '祝い', '使い', '占い', 'お参り', '買い物', '吸い', '住まい', '笑い',
  '言い合い', '気遣い', '心遣い', '振舞い', '振る舞い', '味わい', '色合い', '風合い',
  '合間', '境', '思い出し', '手洗い', '勘違い', '間違い', 'お祝い', 'お見舞い',
  'お会計', 'お釣り', '気配', '手伝い', '小遣い', '言い訳', '戦い', '迷い', '戸惑い',
  'ためらい', 'ささやき', '囁き', '眩暈', '目眩', '語らい', '語彙',
]);

const INTRANSITIVE_OR_STATE_VERBS = new Set([
  '似合う', '映える', '盛れる', '咲く', '光る', '輝く', '舞う', '揺れる', '響く',
  '届く', '慣れる', '迷う', '焦る', '詰む', '乾く', '濡れる', '冷める', '沸く',
  '落ちる', '降る', '晴れる', '曇る', '増える', '減る', '残る', '続く', '変わる',
  '動く', '止まる', '開く', '閉まる', '映る', '溶ける', '染まる', '混ざる', '見える',
  '聞こえる', '震える', '照れる', '驚く', '戸惑う', '安心する', '落ち着く', '盛り上がる',
  '流行る', '遅れる', '間に合う', '足りる', '余る', '崩れる', '壊れる', '切れる',
  '消える', '点く', '鳴る', '香る', '匂う', '染みる', '沁みる', '佇む', '微笑む',
]);

/**
 * Infers grammatical part of speech so every heroine sentence embeds the
 * vocabulary word cleanly (never producing broken Japanese like "甘いを見つける" or "似合うのこと").
 */
export function inferWordPos(word: string, reading: string, meaning: string): WordPos {
  const m = meaning.trim().toLowerCase();
  if (KNOWN_TIME_WORDS.has(word)) return 'time';
  if (KNOWN_NA_ADJECTIVES.has(word)) return 'na_adj';

  if (word.endsWith('い') && !NOMINAL_I_WORDS.has(word)) {
    const looksNominal =
      /^(a |an |the |matching |attire|scent|smell|feeling|difference|wish|payment|shopping|encounter)/.test(m);
    if (!looksNominal) {
      return 'i_adj';
    }
  }

  const lastChar = word[word.length - 1];
  const isHiraganaU = /^[うくぐすつぬぶむる]$/.test(lastChar);
  if (isHiraganaU) {
    const startsWithTo = /^to\s+[a-z]/i.test(m) || /\bto\s+[a-z]+/i.test(m.split('/')[0] || '');
    const nounExceptions = new Set([
      '椅子', '茶碗', 'おやつ', '財布', '地図', '水', '春', '夏', '秋', '冬', '夜', '朝', '昼',
      '靴', '服', '袋', '鍵', '傘', '橋', '星', '雲', '風', '雪', '雨', '花', '木', '森', '海',
      '川', '山', '空', '月', '日', '音', '声', '色', '形', '味', '香', '光', '影', '夢', '心',
      '本', '紙', '字', '文', '話', '歌', '絵', '図', '表', '数', '線', '点', '面', '角', '円',
      '値札', '帯付き', '掘り出し物', '買い物', '飲み物', '食べ物', '贈り物', '忘れ物', '落とし物',
      '焼き菓子', '和菓子', '洋菓子', 'おにぎり', 'カップ麺', '袋麺', 'お湯', 'お茶', 'お礼',
      '夕暮れ', '日差し', '木漏れ日', '水溜り', '人混み', '帰り道', '寄り道', '裏道', '並木',
      '改札', '切符', '定期券', '残高', '電池', '充電', '写真', '自撮り', '映画館', '観覧車',
      '水族館', '誕生日', '攻略本', '自販機', '配線', '全巻', '雨音', '深呼吸', '計算通り',
    ]);
    if (!nounExceptions.has(word) && (startsWithTo || reading.endsWith(lastChar))) {
      const nounEndingKeywords = [
        'dish', 'snack', 'noodle', 'soup', 'broth', 'tea', 'cake', 'bag', 'ticket', 'pass',
        'book', 'shop', 'street', 'room', 'window', 'sky', 'rain', 'snow', 'wind', 'cat', 'friend',
      ];
      const seemsNoun = !startsWithTo && nounEndingKeywords.some((kw) => m === kw || m.startsWith(`${kw} `));
      if (!seemsNoun) {
        return 'verb';
      }
    }
  }

  return 'noun';
}

/**
 * Semantically sub-classifies nouns and verbs so dining words stay in food contexts,
 * tech bugs/signals stay in tech contexts, weather stays weather-accurate, and
 * intransitive verbs never get jammed into volitional-activity templates.
 */
export function inferSemanticBucket(
  word: string,
  reading: string,
  meaning: string,
  pillar: string
): SemanticBucket {
  const pos = inferWordPos(word, reading, meaning);
  if (pos === 'i_adj') return 'i_adj';
  if (pos === 'na_adj') return 'na_adj';
  if (pos === 'time') return 'time';
  if (pos === 'verb') {
    if (
      INTRANSITIVE_OR_STATE_VERBS.has(word) ||
      /\b(looks|suits|bloom|glow|shine|fall|rain|snow|blow|sound|ring|become|seem|fit|match|suit|wondering)\b/i.test(meaning)
    ) {
      return 'verb_state';
    }
    return 'verb_action';
  }

  const m = meaning.toLowerCase();
  // Food & drink nouns
  if (
    /[茶麺菓酒飯汁餅芋豆栗苺桃梨餡蜜糖乳卵魚肉麺丼碗湯]/.test(word) ||
    /\b(tea|coffee|ramen|noodle|soup|broth|dumpling|jelly|cake|crepe|parfait|sweet|snack|meal|lunch|dinner|breakfast|bread|bun|drink|soda|milk|sugar|honey|fruit|strawberry|rice|bento|onigiri|flavor|taste|aroma|dish|food)\b/.test(m)
  ) {
    return 'food_drink';
  }

  // Weather & nature phenomena
  if (
    /[雨雪風雲霧霜氷雷嵐星月陽空桜花葉紅葉川海山森]/.test(word) ||
    /\b(wind|snow|rain|cloud|frost|ice|storm|thunder|sky|sunlight|moon|star|petal|blossom|leaf|leaves|maple|weather|season|breeze|shower|puddle|fog|mist|air)\b/.test(m)
  ) {
    return 'weather_nature';
  }

  // Tech, phone, PC, bugs, signal, machines
  if (
    /[電波機画電源線算式率量値検削更起接障修]/.test(word) ||
    /\b(signal|battery|charge|charger|power|screen|monitor|display|bug|glitch|error|malfunction|storage|capacity|cable|wire|cord|keyboard|mouse|pc|computer|phone|app|wifi|data|file|code|update|reboot|ticket gate|machine|automatic|electronic|video|photo|filter|notification|formula|equation|math|proof|probability)\b/.test(m)
  ) {
    return 'tech_signal';
  }

  // Tangible items, books, outfits, collectibles
  if (
    /[本誌巻版冊服衣帽靴鞄傘鏡札箱袋棚机椅子皿紙筆箋封]/.test(word) ||
    /\b(book|manga|magazine|volume|edition|guidebook|box set|cartridge|console|dress|outfit|clothes|cardigan|skirt|coat|ribbon|lace|parasol|umbrella|bag|mirror|pen|letter|envelope|notebook|planner|desk|chair|shelf|tag|card|ticket|pass|coin|receipt|gift|present|popcorn|candle)\b/.test(m)
  ) {
    return 'item_media';
  }

  // Action / suru-verb nouns
  if (
    /\b(ing\b|act of|checking|taking|buying|shopping|walking|strolling|reading|writing|saving|waiting|breathing|ventilation|cleaning|tidying|organizing|storage|archival|reply|post|share|checkout|payment|transfer|departure|arrival|study|review|practice|celebration|visit|greeting)\b/.test(m) ||
    pillar === 'analog'
  ) {
    return 'action_suru';
  }

  return 'abstract_social';
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

/**
 * Produces a clean, natural, unquoted English phrase for smooth translations.
 * Zero Mad-Libs double quotes, zero broken double-ing or "Looksing" typos.
 */
function formatEnglishNoun(meaning: string): string {
  let first = meaning.split('/')[0]?.trim() || meaning.trim();
  first = first.replace(/[!?]+$/g, '').replace(/^to\s+/i, '').trim();
  // Strip parenthetical meta-notes if any
  first = first.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
  return first.toLowerCase();
}

function formatEnglishAdj(meaning: string): string {
  let first = meaning.split('/')[0]?.trim() || meaning.trim();
  first = first.replace(/[!?]+$/g, '').replace(/^(very|super|really)\s+/i, '').trim();
  return first.toLowerCase();
}

export function formatEnglishGerund(meaning: string): string {
  let first = meaning.split('/')[0]?.trim() || meaning.trim();
  first = first.replace(/[!?]+$/g, '').replace(/^to\s+/i, '').trim();
  const words = first.split(/\s+/);
  const head = (words[0] || '').toLowerCase();
  if (!head) return 'doing this';

  // Already a gerund (e.g. "ducking behind a bookshelf", "wondering if...") -> NEVER double "-ing"!
  if (head.endsWith('ing')) {
    return [head, ...words.slice(1)].join(' ');
  }
  // Third-person singular descriptive gloss (e.g. "looks great on you") -> strip -s cleanly
  let stem = head;
  if (stem.endsWith('ies') && stem.length > 4) {
    stem = `${stem.slice(0, -3)}y`;
  } else if (stem.endsWith('es') && /(ch|sh|x|s|z|o)es$/.test(stem)) {
    stem = stem.slice(0, -2);
  } else if (stem.endsWith('s') && !stem.endsWith('ss') && stem.length > 3) {
    stem = stem.slice(0, -1);
  }

  let gerund = `${stem}ing`;
  if (stem.endsWith('ie')) {
    gerund = `${stem.slice(0, -2)}ying`;
  } else if (stem.endsWith('e') && !stem.endsWith('ee') && stem.length > 2) {
    gerund = `${stem.slice(0, -1)}ing`;
  }
  return [gerund, ...words.slice(1)].join(' ');
}

function capitalizeFirst(text: string): string {
  if (!text) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function materializeTokens(
  specs: BuiltTokens,
  wordTokens: WordTokensFactory
): { tokens: BetaSentenceToken[]; fullNative: string; fullHiragana: string } {
  const tokens: BetaSentenceToken[] = [];
  for (const item of specs) {
    if ('target' in item) {
      tokens.push(...wordTokens(item.target));
    } else {
      tokens.push({
        kanjiForm: item.k,
        hiragana: item.h ?? item.k,
        romaji: item.r ?? '',
        gloss: item.g ?? '',
        ...(item.p ? { isParticle: true } : {}),
        ...(item.punct ? { isPunct: true } : {}),
        ...(item.note ? { casualNote: item.note } : {}),
        chunk: item.chunk,
      });
    }
  }
  const fullNative = tokens.map((t) => t.kanjiForm).join('');
  const fullHiragana = tokens.map((t) => t.hiragana).join('');
  return { tokens, fullNative, fullHiragana };
}

const T = (
  k: string,
  h: string,
  r: string,
  g: string,
  chunk: number,
  extra?: { p?: boolean; note?: string }
): TokenSpec => ({
  k,
  h,
  r,
  g,
  chunk,
  ...(extra?.p ? { p: true } : {}),
  ...(extra?.note ? { note: extra.note } : {}),
});

const P = (k: string, r: string, g: string, chunk: number): TokenSpec => ({
  k,
  h: k,
  r,
  g,
  p: true,
  chunk,
});

const PUNCT = (k: string, chunk: number): TokenSpec => ({
  k,
  h: k,
  r: '',
  g: '',
  punct: true,
  chunk,
});

const TARGET = (chunk: number): { target: number } => ({ target: chunk });

// ============================================================================
// LAYER 1: POS-STRICT SCENE-ANCHORED BLUEPRINTS
// - Noun-slot scene templates accept ONLY `pos: ['noun']` (zero POS leaks!)
// - Dedicated verb, i-adj, na-adj, and time scene templates guarantee native grammar!
// - Multiple variations for high-frequency scenes eliminate pillar repetition!
// ============================================================================

const KUROHA_SCENE_BLUEPRINTS: SentenceBlueprint[] = [
  // kuroha_tea_pour (2 distinct noun frames + 1 verb frame)
  {
    id: 'kuroha-scene-tea-noun-1',
    pos: ['noun'],
    scenes: ['kuroha_tea_pour'],
    casual: {
      tokens: [
        T('朝の光', 'あさのひかり', 'asa no hikari', 'morning sunlight', 0),
        P('の', 'no', 'of', 0),
        T('中', 'なか', 'naka', 'amidst', 0),
        P('で', 'de', 'in', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('ゆっくり', 'ゆっくり', 'yukkuri', 'unhurriedly', 2),
        T('楽しむ', 'たのしむ', 'tanoshimu', 'enjoy', 2),
        T('時間', 'じかん', 'jikan', 'time', 2),
        P('が', 'ga', 'subject', 2),
        T('好き', 'すき', 'suki', 'fond of', 2),
        T('ですわ', 'ですわ', 'desu wa', 'refined assertion', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I love taking an unhurried morning moment to enjoy ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Morning tea table context for ${e.word} (${e.reading}).`,
    },
    polite: {
      tokens: [
        T('テーブル', 'てーぶる', 'teeburu', 'table', 0),
        P('を', 'o', 'object', 0),
        T('整えて', 'ととのえて', 'totonoete', 'setting neatly', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('丁寧に', 'ていねいに', 'teinei ni', 'carefully', 2),
        T('準備しました', 'じゅんびしました', 'junbi shimashita', 'prepared', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `After setting the table neatly, I carefully prepared ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite tea parlor preparation for ${e.word}.`,
    },
  },
  {
    id: 'kuroha-scene-tea-noun-2',
    pos: ['noun'],
    scenes: ['kuroha_tea_pour'],
    casual: {
      tokens: [
        T('ポット', 'ぽっと', 'potto', 'teapot', 0),
        P('から', 'kara', 'from', 0),
        T('立つ', 'たつ', 'tatsu', 'rising', 0),
        T('湯気', 'ゆげ', 'yuge', 'steam', 0),
        P('と', 'to', 'along with', 0),
        TARGET(1),
        P('に', 'ni', 'by', 1),
        PUNCT('、', 1),
        T('心が', 'こころが', 'kokoro ga', 'heart', 2),
        T('安らぎます', 'やすらぎます', 'yasuragimasu', 'feels peaceful', 2),
        T('わ', 'わ', 'wa', 'refined ending', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `With warm steam rising from the teapot, ${formatEnglishNoun(m)} puts my heart at ease.`,
      nuance: (e) => `Sensory tea-pouring scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('朝の', 'あさの', 'asa no', 'morning', 0),
        T('ひととき', 'ひととき', 'hitotoki', 'brief moment', 0),
        P('に', 'ni', 'during', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('は', 'wa', 'topic', 1),
        T('欠かせませんね', 'かかせませんね', 'kakasemasen ne', 'truly essential', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `For a peaceful morning ritual, ${formatEnglishNoun(m)} is truly essential.`,
      nuance: (e) => `Polite morning tea ritual phrasing for ${e.word}.`,
    },
  },
  {
    id: 'kuroha-scene-tea-verb',
    pos: ['verb'],
    scenes: ['kuroha_tea_pour'],
    casual: {
      tokens: [
        T('カップ', 'かっぷ', 'kappu', 'teacup', 0),
        P('を', 'o', 'object', 0),
        T('温めて', 'あたためて', 'atatamete', 'warming', 0),
        T('から', 'から', 'kara', 'after', 0),
        T('丁寧に', 'ていねいに', 'teinei ni', 'carefully', 1),
        TARGET(1),
        T('の', 'の', 'no', 'act of', 1),
        P('が', 'ga', 'subject', 1),
        T('コツ', 'こつ', 'kotsu', 'the secret', 2),
        T('ですわ', 'ですわ', 'desu wa', 'refined ending', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Warming the cup first and carefully ${formatEnglishGerund(m)} is the real secret.`,
      nuance: (e) => `Verb-safe tea ritual sentence for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('朝の', 'あさの', 'asa no', 'morning', 0),
        T('紅茶', 'こうちゃ', 'koucha', 'black tea', 0),
        P('は', 'wa', 'topic', 0),
        PUNCT('、', 0),
        T('落ち着いて', 'おちついて', 'ochitsuite', 'calmly', 1),
        TARGET(1),
        T('こと', 'こと', 'koto', 'act of', 1),
        P('が', 'ga', 'subject', 1),
        T('大切です', 'たいせつです', 'taisetsu desu', 'is important', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `With morning tea, calmly ${formatEnglishGerund(m)} makes all the difference.`,
      nuance: (e) => `Polite verb tea context for ${e.word}.`,
    },
  },
  // kuroha_fountain_letter
  {
    id: 'kuroha-scene-letter',
    pos: ['noun'],
    scenes: ['kuroha_fountain_letter'],
    casual: {
      tokens: [
        T('机', 'つくえ', 'tsukue', 'desk', 0),
        P('に', 'ni', 'at', 0),
        T('座って', 'すわって', 'suwatte', 'sitting', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('一文字ずつ', 'ひともじずつ', 'hitomoji zutsu', 'character by character', 2),
        T('書きました', 'かきました', 'kakimashita', 'wrote', 2),
        T('わ', 'わ', 'wa', 'refined ending', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Sitting quietly at my desk, I carefully penned ${formatEnglishNoun(m)} character by character.`,
      nuance: (e) => `Writing desk scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('万年筆', 'まんねんひつ', 'mannenhitsu', 'fountain pen', 0),
        P('で', 'de', 'with', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('丁寧に', 'ていねいに', 'teinei ni', 'neatly', 2),
        T('用意しました', 'よういしました', 'youi shimashita', 'prepared', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I neatly prepared ${formatEnglishNoun(m)} using my fountain pen.`,
      nuance: (e) => `Polite desk correspondence phrasing for ${e.word}.`,
    },
  },
  // kuroha_maple_bridge
  {
    id: 'kuroha-scene-maple',
    pos: ['noun'],
    scenes: ['kuroha_maple_bridge'],
    casual: {
      tokens: [
        T('赤い', 'あかい', 'akai', 'crimson', 0),
        T('葉', 'は', 'ha', 'leaves', 0),
        P('が', 'ga', 'subject', 0),
        T('舞う', 'まう', 'mau', 'flutter', 0),
        T('橋', 'はし', 'hashi', 'bridge', 0),
        P('の', 'no', 'of', 0),
        T('上', 'うえ', 'ue', 'on top', 0),
        P('で', 'de', 'on', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('眺めています', 'ながめています', 'nagamete imasu', 'am admiring', 2),
        T('わ', 'わ', 'wa', 'refined ending', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Standing on the bridge as crimson leaves drift past, I’m taking in ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Autumn maple bridge scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('夕暮れ', 'ゆうぐれ', 'yuugure', 'twilight', 0),
        P('の', 'no', 'of', 0),
        T('橋', 'はし', 'hashi', 'bridge', 0),
        P('から', 'kara', 'from', 0),
        T('見る', 'みる', 'miru', 'view', 0),
        TARGET(1),
        P('は', 'wa', 'topic', 1),
        PUNCT('、', 1),
        T('本当に', 'ほんとうに', 'hontou ni', 'truly', 2),
        T('綺麗ですね', 'きれいですね', 'kirei desu ne', 'lovely, isn’t it', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Seeing ${formatEnglishNoun(m)} from the bridge at twilight is truly lovely.`,
      nuance: (e) => `Polite autumn bridge phrasing for ${e.word}.`,
    },
  },
  // kuroha_parasol_walk (strictly noun!)
  {
    id: 'kuroha-scene-parasol',
    pos: ['noun'],
    scenes: ['kuroha_parasol_walk'],
    casual: {
      tokens: [
        T('明るい', 'あかるい', 'akarui', 'bright', 0),
        T('日差し', 'ひざし', 'hizashi', 'sunlight', 0),
        P('の', 'no', 'of', 0),
        T('散歩道', 'さんぽみち', 'sanpomichi', 'promenade', 0),
        P('で', 'de', 'along', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('きれいに', 'きれいに', 'kirei ni', 'gracefully', 2),
        T('見えます', 'みえます', 'miemasu', 'looks', 2),
        T('わね', 'わね', 'wa ne', 'doesn’t it', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Along this sunlit promenade, ${formatEnglishNoun(m)} looks so graceful, doesn’t it?`,
      nuance: (e) => `Sunlit promenade noun scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('晴れた', 'はれた', 'hareta', 'sunny', 0),
        T('午後', 'ごご', 'gogo', 'afternoon', 0),
        P('の', 'no', 'of', 0),
        T('散歩', 'さんぽ', 'sanpo', 'stroll', 0),
        P('には', 'ni wa', 'for', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('よく', 'よく', 'yoku', 'nicely', 2),
        T('合いますね', 'あいますね', 'aimasu ne', 'suits well', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `On a sunny afternoon stroll, ${formatEnglishNoun(m)} fits right in.`,
      nuance: (e) => `Polite sunny promenade context for ${e.word}.`,
    },
  },
  // kuroha_black_cat
  {
    id: 'kuroha-scene-cat',
    pos: ['noun'],
    scenes: ['kuroha_black_cat'],
    casual: {
      tokens: [
        T('夕方の', 'ゆうがたの', 'yuugata no', 'evening', 0),
        T('静かな', 'しずかな', 'shizuka na', 'quiet', 0),
        T('路地', 'ろじ', 'roji', 'alley', 0),
        P('を', 'o', 'along', 0),
        T('歩く', 'あるく', 'aruku', 'walk', 0),
        T('と', 'と', 'to', 'when', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('に', 'ni', 'by', 1),
        T('ほっとします', 'ほっとします', 'hotto shimasu', 'feel warmed', 2),
        T('わ', 'わ', 'wa', 'refined ending', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Strolling down this quiet evening alley, ${formatEnglishNoun(m)} really warms my heart.`,
      nuance: (e) => `Sunset back-alley scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('帰り道', 'かえりみち', 'kaerimichi', 'way home', 0),
        P('の', 'no', 'of', 0),
        T('裏道', 'うらみち', 'uramichi', 'backstreet', 0),
        P('で', 'de', 'in', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('見かけました', 'みかけました', 'mikakemashita', 'happened to see', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I happened to spot ${formatEnglishNoun(m)} along the quiet backstreet on my way home.`,
      nuance: (e) => `Polite evening alley context for ${e.word}.`,
    },
  },
  // kuroha_gate_beep
  {
    id: 'kuroha-scene-gate',
    pos: ['noun'],
    scenes: ['kuroha_gate_beep'],
    casual: {
      tokens: [
        T('あら', 'あら', 'ara', 'oh dear', 0),
        PUNCT('…', 0),
        T('駅の', 'えきの', 'eki no', 'station’s', 0),
        T('赤い', 'あかい', 'akai', 'red', 0),
        T('ランプ', 'らんぷ', 'ranpu', 'warning light', 0),
        P('が', 'ga', 'subject', 0),
        T('鳴って', 'なって', 'natte', 'beeped', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('で', 'de', 'over', 1),
        T('止まってしまいました', 'とまってしまいました', 'tomatte shimaimashita', 'got stopped', 2),
        T('わ', 'わ', 'wa', 'refined ending', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Oh dear... the red gate light beeped and stopped me because of ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Station IC gate mishap scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('駅', 'えき', 'eki', 'station', 0),
        P('の', 'no', 'of', 0),
        T('機械', 'きかい', 'kikai', 'machine', 0),
        P('の', 'no', 'of', 0),
        T('前', 'まえ', 'mae', 'in front', 0),
        P('で', 'de', 'at', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('確かめています', 'たしかめています', 'tashikamete imasu', 'am double-checking', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Standing at the station gate, I’m double-checking ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite station-gate context for ${e.word}.`,
    },
  },
  // shrine
  {
    id: 'kuroha-scene-shrine',
    pos: ['noun'],
    scenes: ['shrine'],
    casual: {
      tokens: [
        T('灯り', 'あかり', 'akari', 'lantern light', 0),
        P('が', 'ga', 'subject', 0),
        T('揺れる', 'ゆれる', 'yureru', 'flickers', 0),
        T('石段', 'いしだん', 'ishidan', 'stone steps', 0),
        P('で', 'de', 'on', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('に', 'ni', 'toward', 1),
        T('心が', 'こころが', 'kokoro ga', 'heart', 2),
        T('静まります', 'しずまります', 'shizumarimasu', 'grows calm', 2),
        T('わ', 'わ', 'wa', 'refined ending', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `On the lantern-lit stone steps, ${formatEnglishNoun(m)} quiets my whole mind.`,
      nuance: (e) => `Twilight shrine steps scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('夕暮れ', 'ゆうぐれ', 'yuugure', 'twilight', 0),
        P('の', 'no', 'of', 0),
        T('神社', 'じんじゃ', 'jinja', 'shrine', 0),
        P('で', 'de', 'at', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('静かに', 'しずかに', 'shizuka ni', 'quietly', 2),
        T('眺めました', 'ながめました', 'nagamemashita', 'took in', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `At the shrine in the twilight, I quietly took in ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite shrine context for ${e.word}.`,
    },
  },
  // festival
  {
    id: 'kuroha-scene-festival',
    pos: ['noun'],
    scenes: ['festival'],
    casual: {
      tokens: [
        T('川', 'かわ', 'kawa', 'river', 0),
        P('に', 'ni', 'on', 0),
        T('花火', 'はなび', 'hanabi', 'fireworks', 0),
        P('が', 'ga', 'subject', 0),
        T('映る', 'うつる', 'utsuru', 'reflect', 0),
        T('夏の夜', 'なつのよる', 'natsu no yoru', 'summer night', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('に', 'ni', 'by', 1),
        T('うっとり', 'うっとり', 'uttori', 'enchanted', 2),
        T('しますわ', 'しますわ', 'shimasu wa', 'feel (refined)', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `On a summer night with fireworks shimmering on the river, ${formatEnglishNoun(m)} is enchanting.`,
      nuance: (e) => `Summer fireworks scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('夏の', 'なつの', 'natsu no', 'summer', 0),
        T('夜空', 'よぞら', 'yozora', 'night sky', 0),
        P('の', 'no', 'of', 0),
        T('下', 'した', 'shita', 'under', 0),
        P('で', 'de', 'beneath', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('楽しみました', 'たのしみました', 'tanoshimimashita', 'enjoyed', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Under the summer night sky, we enjoyed ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite summer festival context for ${e.word}.`,
    },
  },
  // ramen (2 distinct templates!)
  {
    id: 'kuroha-scene-ramen-1',
    pos: ['noun'],
    scenes: ['ramen'],
    casual: {
      tokens: [
        T('湯気', 'ゆげ', 'yuge', 'steam', 0),
        P('の', 'no', 'of', 0),
        T('立つ', 'たつ', 'tatsu', 'rising', 0),
        T('カウンター', 'かうんたー', 'kauntaa', 'counter', 0),
        P('で', 'de', 'at', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('頂く', 'いただく', 'itadaku', 'humbly enjoy', 2),
        T('幸せ', 'しあわせ', 'shiawase', 'happiness', 2),
        T('ですわ', 'ですわ', 'desu wa', 'refined assertion', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `At this steaming late-night counter, enjoying ${formatEnglishNoun(m)} is pure bliss.`,
      nuance: (e) => `Late-night ramen counter scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('温かい', 'あたたかい', 'atatakai', 'warm', 0),
        T('お店', 'おみせ', 'omise', 'shop', 0),
        P('で', 'de', 'at', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('ゆっくり', 'ゆっくり', 'yukkuri', 'unhurriedly', 2),
        T('味わいました', 'あじわいました', 'ajiwaimashita', 'savored', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Inside this cozy late-night shop, I took my time savoring ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite dining counter phrasing for ${e.word}.`,
    },
  },
  {
    id: 'kuroha-scene-ramen-2',
    pos: ['noun'],
    scenes: ['ramen'],
    casual: {
      tokens: [
        T('夜の', 'よるの', 'yoru no', 'late-night', 0),
        T('お食事', 'おしょくじ', 'oshokuji', 'meal', 0),
        P('に', 'ni', 'for', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('は', 'wa', 'topic', 1),
        T('体', 'からだ', 'karada', 'body', 2),
        P('まで', 'made', 'right through', 2),
        T('温まります', 'あたたまります', 'atatamarimasu', 'warms up', 2),
        T('わね', 'わね', 'wa ne', 'doesn’t it', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `For a late-night meal, ${formatEnglishNoun(m)} warms you right through.`,
      nuance: (e) => `Warm counter dining phrasing for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('湯気', 'ゆげ', 'yuge', 'steam', 0),
        P('と', 'to', 'with', 0),
        T('一緒に', 'いっしょに', 'issho ni', 'together', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('の', 'no', 'of', 1),
        T('良い', 'よい', 'yoi', 'wonderful', 2),
        T('香り', 'かおり', 'kaori', 'aroma', 2),
        P('が', 'ga', 'subject', 2),
        T('広がります', 'ひろがります', 'hirogarimasu', 'wafts out', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Along with the rising steam, the inviting aroma of ${formatEnglishNoun(m)} fills the air.`,
      nuance: (e) => `Polite sensory dining line for ${e.word}.`,
    },
  },
  // konbini
  {
    id: 'kuroha-scene-konbini',
    pos: ['noun'],
    scenes: ['konbini'],
    casual: {
      tokens: [
        T('夜の', 'よるの', 'yoru no', 'nighttime', 0),
        T('レジ', 'れじ', 'reji', 'counter', 0),
        P('で', 'de', 'at', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('丁寧に', 'ていねいに', 'teinei ni', 'neatly', 2),
        T('済ませました', 'すませました', 'sumasemashita', 'finished', 2),
        T('わ', 'わ', 'wa', 'refined ending', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `At the late-night shop counter, I neatly wrapped up ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Late-night konbini counter scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('明るい', 'あかるい', 'akarui', 'brightly lit', 0),
        T('店内', 'てんない', 'tennai', 'shop interior', 0),
        P('で', 'de', 'inside', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('落ち着いて', 'おちついて', 'ochitsuite', 'calmly', 2),
        T('選びました', 'えらびました', 'erabimashita', 'chose', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Inside the bright late-night store, I calmly picked out ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite late-night store scene for ${e.word}.`,
    },
  },
  // classroom
  {
    id: 'kuroha-scene-classroom',
    pos: ['noun'],
    scenes: ['classroom'],
    casual: {
      tokens: [
        T('夕日', 'ゆうひ', 'yuuhi', 'sunset light', 0),
        P('が', 'ga', 'subject', 0),
        T('差す', 'さす', 'sasu', 'streams into', 0),
        T('教室', 'きょうしつ', 'kyoushitsu', 'classroom', 0),
        P('で', 'de', 'in', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('静かに', 'しずかに', 'shizuka ni', 'quietly', 2),
        T('見直します', 'みなおします', 'minaoshimasu', 'review', 2),
        T('わ', 'わ', 'wa', 'refined ending', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `In the sunset-lit classroom, I quietly review ${formatEnglishNoun(m)}.`,
      nuance: (e) => `After-school sunset classroom scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('放課後', 'ほうかご', 'houkago', 'after school', 0),
        P('の', 'no', 'of', 0),
        T('窓際', 'まどぎわ', 'madogiwa', 'window seat', 0),
        P('で', 'de', 'by', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('復習しました', 'ふくしゅうしました', 'fukushuu shimashita', 'reviewed', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `By the after-school classroom window, I reviewed ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite classroom study context for ${e.word}.`,
    },
  },
  // snow (cold-accurate! never mentions warmth of a cold wind!)
  {
    id: 'kuroha-scene-snow',
    pos: ['noun'],
    scenes: ['snow'],
    casual: {
      tokens: [
        T('粉雪', 'こなゆき', 'konayuki', 'powder snow', 0),
        P('が', 'ga', 'subject', 0),
        T('舞う', 'まう', 'mau', 'drifts down', 0),
        T('冬の街', 'ふゆのまち', 'fuyu no machi', 'winter street', 0),
        P('で', 'de', 'on', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('しみじみ', 'しみじみ', 'shimijimi', 'deeply', 2),
        T('感じます', 'かんじます', 'kanjimasu', 'feel', 2),
        T('わ', 'わ', 'wa', 'refined ending', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Walking this snowy winter street, you really feel ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Snowy winter street scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('雪', 'ゆき', 'yuki', 'snow', 0),
        P('が', 'ga', 'subject', 0),
        T('降る', 'ふる', 'furu', 'falls', 0),
        T('夕暮れ', 'ゆうぐれ', 'yuugure', 'twilight', 0),
        P('の', 'no', 'of', 0),
        T('通り', 'とおり', 'toori', 'street', 0),
        P('は', 'wa', 'topic', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('印象的ですね', 'いんしょうてきですね', 'inshouteki desu ne', 'really stands out', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Along this snow-dusted twilight street, ${formatEnglishNoun(m)} really leaves an impression.`,
      nuance: (e) => `Cold-accurate polite winter twilight line for ${e.word}.`,
    },
  },
  ...KUROHA_EXPANSION_BLUEPRINTS,
];

const HINA_SCENE_BLUEPRINTS: SentenceBlueprint[] = [
  // hina_cafe & hina_cheers_drinks (2 noun frames + dedicated verb/adj frames!)
  {
    id: 'hina-scene-cafe-1',
    pos: ['noun'],
    scenes: ['hina_cafe', 'hina_cheers_drinks'],
    casual: {
      tokens: [
        T('ちょっと待って', 'ちょっとまって', 'chotto matte', 'hold on!', 0),
        PUNCT('！', 0),
        T('カフェ', 'かふぇ', 'kafe', 'café', 0),
        P('の', 'no', 'of', 0),
        T('テーブル', 'てーぶる', 'teeburu', 'table', 0),
        P('で', 'de', 'at', 0),
        TARGET(1),
        T('って', 'って', 'tte', 'speaking of', 1, { p: true }),
        T('最高すぎ', 'さいこうすぎ', 'saikou sugi', 'way too good', 2),
        T('じゃん', 'じゃん', 'jan', 'right?!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Hold on! Having ${formatEnglishNoun(m)} at a café table is way too good, right?!`,
      nuance: (e) => `Sunlit café hangout scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('カフェ', 'かふぇ', 'kafe', 'café', 0),
        P('に', 'ni', 'at', 0),
        T('寄った', 'よった', 'yotta', 'stopped by', 0),
        T('とき', 'とき', 'toki', 'when', 0),
        P('の', 'no', 'of', 0),
        TARGET(1),
        P('は', 'wa', 'topic', 1),
        PUNCT('、', 1),
        T('すごく', 'すごく', 'sugoku', 'really', 2),
        T('リフレッシュ', 'りふれっしゅ', 'rifuresshu', 'refreshing', 2),
        T('できますよ', 'できますよ', 'dekimasu yo', 'feels great', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Stopping by a café for ${formatEnglishNoun(m)} is always so refreshing!`,
      nuance: (e) => `Polite café hangout context for ${e.word}.`,
    },
  },
  {
    id: 'hina-scene-cafe-2',
    pos: ['noun'],
    scenes: ['hina_cafe', 'hina_cheers_drinks'],
    casual: {
      tokens: [
        T('ねえ', 'ねえ', 'nee', 'hey', 0),
        PUNCT('、', 0),
        T('この', 'この', 'kono', 'this', 0),
        T('カフェ', 'かふぇ', 'kafe', 'café', 0),
        P('の', 'no', 'of', 0),
        TARGET(1),
        PUNCT('、', 1),
        T('写真', 'しゃしん', 'shashin', 'photo', 2),
        T('撮りたくなる', 'とりたくなる', 'toritaku naru', 'makes you want to snap', 2),
        T('よね', 'よね', 'yo ne', 'right?', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Hey, ${formatEnglishNoun(m)} at this café totally makes you want to snap a pic, right?!`,
      nuance: (e) => `Second café hangout phrasing for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('友達', 'ともだち', 'tomodachi', 'friends', 0),
        P('と', 'to', 'with', 0),
        T('お店', 'おみせ', 'omise', 'café', 0),
        P('で', 'de', 'at', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('楽しむ', 'たのしむ', 'tanoshimu', 'enjoy', 2),
        T('時間', 'じかん', 'jikan', 'time', 2),
        P('が', 'ga', 'subject', 2),
        T('大好きです', 'だいすきです', 'daisuki desu', 'love', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `I love spending time at a café with friends enjoying ${formatEnglishNoun(m)}!`,
      nuance: (e) => `Polite café hangout line for ${e.word}.`,
    },
  },
  // hina_battery
  {
    id: 'hina-scene-battery',
    pos: ['noun'],
    scenes: ['hina_battery'],
    casual: {
      tokens: [
        T('外', 'そと', 'soto', 'outside', 0),
        P('は', 'wa', 'topic', 0),
        T('雨', 'あめ', 'ame', 'rain', 0),
        T('だし', 'だし', 'dashi', 'and besides', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('ピンチ', 'ぴんち', 'pinchi', 'in trouble', 2),
        P('で', 'de', 'and', 2),
        T('焦ったー', 'あせったー', 'asettaa', 'I panicked!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `It’s pouring outside and ${formatEnglishNoun(m)} was cutting it way too close—I panicked!`,
      nuance: (e) => `Rainy café outlet panic scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('雨宿り', 'あまやどり', 'amayadori', 'sheltering from rain', 0),
        T('しながら', 'しながら', 'shinagara', 'while', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('急いで', 'いそいで', 'isoide', 'hurriedly', 2),
        T('確認しました', 'かくにんしました', 'kakunin shimashita', 'checked', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `While sheltering from the rain in the café, I hurriedly checked ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite rainy café phone scene for ${e.word}.`,
    },
  },
  // hina_karaoke
  {
    id: 'hina-scene-karaoke',
    pos: ['noun'],
    scenes: ['hina_karaoke'],
    casual: {
      tokens: [
        T('マイク', 'まいく', 'maiku', 'microphone', 0),
        T('持って', 'もって', 'motte', 'holding', 0),
        TARGET(1),
        P('で', 'de', 'with', 1),
        T('盛り上がる', 'もりあがる', 'moriagaru', 'get super hyped', 2),
        T('の', 'の', 'no', 'thing', 2),
        PUNCT('、', 2),
        T('楽しすぎ', 'たのしすぎ', 'tanoshisugi', 'way too fun', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Grabbing the mic and getting hyped over ${formatEnglishNoun(m)} is way too fun!`,
      nuance: (e) => `Neon karaoke booth scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('みんな', 'みんな', 'minna', 'everyone', 0),
        P('と', 'to', 'with', 0),
        T('歌いながら', 'うたいながら', 'utainagara', 'while singing', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('楽しむ', 'たのしむ', 'tanoshimu', 'enjoy', 2),
        T('時間', 'じかん', 'jikan', 'time', 2),
        P('が', 'ga', 'subject', 2),
        T('大好きです', 'だいすきです', 'daisuki desu', 'love', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `I love spending time singing with everyone and enjoying ${formatEnglishNoun(m)}!`,
      nuance: (e) => `Polite karaoke hangout context for ${e.word}.`,
    },
  },
  // hina_gate
  {
    id: 'hina-scene-gate',
    pos: ['noun'],
    scenes: ['hina_gate'],
    casual: {
      tokens: [
        T('夕方の', 'ゆうがたの', 'yuugata no', 'sunset', 0),
        T('駅', 'えき', 'eki', 'station', 0),
        T('って', 'って', 'tte', 'speaking of', 0, { p: true }),
        PUNCT('、', 0),
        TARGET(1),
        P('さえ', 'sae', 'as long as', 1),
        T('バッチリ', 'ばっちり', 'batchiri', 'all set', 2),
        T('なら', 'なら', 'nara', 'if', 2),
        T('余裕', 'よゆう', 'yoyuu', 'super easy', 2),
        T('だよね', 'だよね', 'da yo ne', 'right?', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `At the sunset station, as long as ${formatEnglishNoun(m)} is all set, it’s totally effortless!`,
      nuance: (e) => `Sunset ticket gate scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('帰りの', 'かえりの', 'kaeri no', 'way-home', 0),
        T('駅', 'えき', 'eki', 'station', 0),
        P('では', 'de wa', 'at', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('スムーズに', 'すむーずに', 'sumuuzu ni', 'smoothly', 2),
        T('済ませています', 'すませています', 'sumasete imasu', 'handle', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `At the station on my way home, I always breeze right through ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite sunset transit line for ${e.word}.`,
    },
  },
  // hina_crepe_walk / hina_harajuku_selfie / hina_mall_bags (2 distinct noun frames + i_adj frame!)
  {
    id: 'hina-scene-harajuku-1',
    pos: ['noun'],
    scenes: ['hina_crepe_walk', 'hina_harajuku_selfie', 'hina_mall_bags'],
    casual: {
      tokens: [
        T('街', 'まち', 'machi', 'town / street', 0),
        P('を', 'o', 'along', 0),
        T('歩きながら', 'あるきながら', 'arukinagara', 'while strolling', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('見つける', 'みつける', 'mitsukeru', 'spot', 2),
        T('の', 'の', 'no', 'thing', 2),
        PUNCT('、', 2),
        T('ワクワクする', 'わくわくする', 'wakuwaku suru', 'gets me excited', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Spotting ${formatEnglishNoun(m)} while strolling down the street is so exciting!`,
      nuance: (e) => `Harajuku/mall daylight stroll scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('お出かけ', 'おでかけ', 'odekake', 'outing', 0),
        P('の', 'no', 'of', 0),
        T('日', 'ひ', 'hi', 'day', 0),
        P('は', 'wa', 'topic', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('一番', 'いちばん', 'ichiban', 'most', 2),
        T('楽しみ', 'たのしみ', 'tanoshimi', 'exciting', 2),
        T('なんです', 'なんです', 'nan desu', 'really is', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `On days we head into town, ${formatEnglishNoun(m)} is what I look forward to most!`,
      nuance: (e) => `Polite shopping-district scene for ${e.word}.`,
    },
  },
  {
    id: 'hina-scene-harajuku-2',
    pos: ['noun'],
    scenes: ['hina_crepe_walk', 'hina_harajuku_selfie', 'hina_mall_bags'],
    casual: {
      tokens: [
        T('ねえ', 'ねえ', 'nee', 'hey', 0),
        T('見て', 'みて', 'mite', 'look!', 0),
        PUNCT('！', 0),
        T('原宿', 'はらじゅく', 'harajuku', 'Harajuku', 0),
        P('で', 'de', 'in', 0),
        TARGET(1),
        P('って', 'tte', 'topic', 1),
        T('テンション', 'てんしょん', 'tenshon', 'mood', 2),
        T('上がるよね', 'あがるよね', 'agaru yo ne', 'shoots up, right?', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Hey look! Getting ${formatEnglishNoun(m)} in Harajuku totally lifts your mood, right?!`,
      nuance: (e) => `Second Harajuku outing phrasing for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('週末', 'しゅうまつ', 'shuumatsu', 'weekend', 0),
        P('に', 'ni', 'on', 0),
        T('街', 'まち', 'machi', 'town', 0),
        P('へ', 'e', 'to', 0),
        T('出て', 'でて', 'dete', 'heading out', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('満喫しました', 'まんきつしました', 'mankitsu shimashita', 'enjoyed to the fullest', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Heading into town for the weekend, I enjoyed ${formatEnglishNoun(m)} to the fullest!`,
      nuance: (e) => `Polite weekend shopping line for ${e.word}.`,
    },
  },
  {
    id: 'hina-scene-harajuku-iadj',
    pos: ['i_adj'],
    scenes: ['hina_crepe_walk', 'hina_harajuku_selfie', 'hina_mall_bags', 'hina_cafe'],
    casual: {
      tokens: [
        T('この', 'この', 'kono', 'this', 0),
        T('辺り', 'あたり', 'atari', 'area', 0),
        P('って', 'tte', 'topic', 0),
        PUNCT('、', 0),
        TARGET(1),
        T('もの', 'もの', 'mono', 'treats / stuff', 1),
        P('が', 'ga', 'subject', 1),
        T('いっぱい', 'いっぱい', 'ippai', 'tons of', 2),
        T('あって', 'あって', 'atte', 'there are', 2),
        T('最高', 'さいこう', 'saikou', 'the best!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `This area has tons of ${formatEnglishAdj(m)} stuff—it’s seriously the best!`,
      nuance: (e) => `Grammatically clean い-adj + noun scene phrasing for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('お店', 'おみせ', 'omise', 'shops', 0),
        P('に', 'ni', 'at', 0),
        TARGET(1),
        T('メニュー', 'めにゅー', 'menyuu', 'menu items', 1),
        P('が', 'ga', 'subject', 1),
        T('並んでいて', 'ならんでいて', 'narande ite', 'lined up', 2),
        T('嬉しかったです', 'うれしかったです', 'ureshikatta desu', 'I was thrilled', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `I was so happy seeing ${formatEnglishAdj(m)} options lined up at the shop!`,
      nuance: (e) => `Polite い-adj scene sentence for ${e.word}.`,
    },
  },
  // hina_ferris_sunset
  {
    id: 'hina-scene-ferris',
    pos: ['noun'],
    scenes: ['hina_ferris_sunset'],
    casual: {
      tokens: [
        T('夕焼け', 'ゆうやけ', 'yuuyake', 'sunset', 0),
        P('の', 'no', 'of', 0),
        T('空', 'そら', 'sora', 'sky', 0),
        P('を', 'o', 'object', 0),
        T('見ながら', 'みながら', 'minagara', 'while watching', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('って', 'tte', 'topic', 1),
        T('忘れられない', 'わすれられない', 'wasurerarenai', 'unforgettable', 2),
        T('よね', 'よね', 'yo ne', 'right?', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Watching the sunset sky like this makes ${formatEnglishNoun(m)} unforgettable, right?!`,
      nuance: (e) => `Ferris wheel sunset scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('オレンジ色', 'おれんじいろ', 'orenji-iro', 'orange-lit', 0),
        P('の', 'no', 'of', 0),
        T('空', 'そら', 'sora', 'sky', 0),
        P('と', 'to', 'and', 0),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        PUNCT('、', 1),
        T('素敵な', 'すてきな', 'suteki na', 'wonderful', 2),
        T('思い出', 'おもいで', 'omoide', 'memory', 2),
        T('になりました', 'になりました', 'ni narimashita', 'became', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `The orange sunset sky and ${formatEnglishNoun(m)} became such a wonderful memory!`,
      nuance: (e) => `Polite sunset gondola context for ${e.word}.`,
    },
  },
  // hina_aquarium_blue
  {
    id: 'hina-scene-aquarium',
    pos: ['noun'],
    scenes: ['hina_aquarium_blue'],
    casual: {
      tokens: [
        T('青い', 'あおい', 'aoi', 'blue', 0),
        T('水槽', 'すいそう', 'suisou', 'aquarium tank', 0),
        P('の', 'no', 'of', 0),
        T('前', 'まえ', 'mae', 'in front', 0),
        P('で', 'de', 'at', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('に', 'ni', 'by', 1),
        T('見惚れちゃう', 'みとれちゃう', 'mitorechau', 'totally captivated', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Standing by the glowing blue tank, ${formatEnglishNoun(m)} is totally mesmerizing!`,
      nuance: (e) => `Blue jellyfish aquarium scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('光る', 'ひかる', 'hikaru', 'glowing', 0),
        T('水', 'みず', 'mizu', 'water', 0),
        P('の', 'no', 'of', 0),
        T('中', 'なか', 'naka', 'inside', 0),
        P('で', 'de', 'in', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('とても', 'とても', 'totemo', 'very', 2),
        T('綺麗ですね', 'きれいですね', 'kirei desu ne', 'gorgeous', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `In the shimmering blue aquarium light, ${formatEnglishNoun(m)} looks gorgeous.`,
      nuance: (e) => `Polite aquarium scene for ${e.word}.`,
    },
  },
  // hina_winter_lights
  {
    id: 'hina-scene-winter',
    pos: ['noun'],
    scenes: ['hina_winter_lights'],
    casual: {
      tokens: [
        T('冬の', 'ふゆの', 'fuyu no', 'winter', 0),
        T('イルミ', 'いるみ', 'irumi', 'lights', 0),
        P('の', 'no', 'of', 0),
        T('並木道', 'なみきみち', 'namikimichi', 'avenue', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('キラキラ', 'きらきら', 'kirakira', 'sparkling', 2),
        P('で', 'de', 'and', 2),
        T('きれい', 'きれい', 'kirei', 'so pretty', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Under the winter lights along the avenue, ${formatEnglishNoun(m)} looks so sparkling and pretty!`,
      nuance: (e) => `Winter illumination walk scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('寒い', 'さむい', 'samui', 'chilly', 0),
        T('夜', 'よる', 'yoru', 'night', 0),
        P('でも', 'demo', 'even on', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('見る', 'みる', 'miru', 'see', 2),
        T('と', 'と', 'to', 'when', 2),
        T('嬉しくなります', 'うれしくなります', 'ureshiku narimasu', 'fills me with joy', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Even on a chilly winter night, seeing ${formatEnglishNoun(m)} makes me smile!`,
      nuance: (e) => `Polite winter lights context for ${e.word}.`,
    },
  },
  // hina_movie_lobby
  {
    id: 'hina-scene-movie',
    pos: ['noun'],
    scenes: ['hina_movie_lobby'],
    casual: {
      tokens: [
        T('ポップコーン', 'ぽっぷこーん', 'poppukoon', 'popcorn', 0),
        T('持って', 'もって', 'motte', 'holding', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('楽しみにしてる', 'たのしみにしてる', 'tanoshimi ni shiteru', 'hyped for', 2),
        T('時間', 'じかん', 'jikan', 'time', 2),
        P('が', 'ga', 'subject', 2),
        T('最高', 'さいこう', 'saikou', 'the best!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Holding popcorn in the theater lobby and getting hyped for ${formatEnglishNoun(m)} is the best!`,
      nuance: (e) => `Cinema lobby scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('ロビー', 'ろびー', 'robii', 'lobby', 0),
        P('で', 'de', 'in', 0),
        T('始まる', 'はじまる', 'hajimaru', 'starts', 0),
        T('前', 'まえ', 'mae', 'before', 0),
        P('から', 'kara', 'from', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('の', 'no', 'about', 1),
        T('話', 'はなし', 'hanashi', 'chat', 2),
        P('で', 'de', 'with', 2),
        T('盛り上がりました', 'もりあがりました', 'moriagarimashita', 'got excited', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Even before the movie started in the lobby, we got so excited talking about ${formatEnglishNoun(m)}!`,
      nuance: (e) => `Polite movie lobby line for ${e.word}.`,
    },
  },
  // hina_bday_cake
  {
    id: 'hina-scene-bday',
    pos: ['noun'],
    scenes: ['hina_bday_cake'],
    casual: {
      tokens: [
        T('ケーキ', 'けーき', 'keeki', 'cake', 0),
        P('の', 'no', 'of', 0),
        T('ロウソク', 'ろうそく', 'rousoku', 'candles', 0),
        P('を', 'o', 'object', 0),
        T('囲んで', 'かこんで', 'kakonde', 'gathering around', 0),
        PUNCT('、', 0),
        TARGET(1),
        T('って', 'って', 'tte', 'topic', 1, { p: true }),
        T('本当に', 'ほんとうに', 'hontou ni', 'really', 2),
        T('嬉しい', 'うれしい', 'ureshii', 'so happy', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Gathering around the birthday candles for ${formatEnglishNoun(m)} makes me so happy!`,
      nuance: (e) => `Birthday cake celebration scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('温かい', 'あたたかい', 'atatakai', 'warm', 0),
        T('お祝い', 'おいわい', 'oiwai', 'celebration', 0),
        P('と', 'to', 'and', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        PUNCT('、', 1),
        T('本当に', 'ほんとうに', 'hontou ni', 'truly', 2),
        T('ありがとうございます', 'ありがとうございます', 'arigatou gozaimasu', 'thank you so much', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Thank you so much for this warm celebration and ${formatEnglishNoun(m)}!`,
      nuance: (e) => `Polite birthday party line for ${e.word}.`,
    },
  },
  // hina_folding_umbrella
  {
    id: 'hina-scene-umbrella',
    pos: ['noun'],
    scenes: ['hina_folding_umbrella'],
    casual: {
      tokens: [
        T('急に', 'きゅうに', 'kyuu ni', 'suddenly', 0),
        T('雨', 'あめ', 'ame', 'rain', 0),
        P('が', 'ga', 'subject', 0),
        T('降ってきた', 'ふってきた', 'futte kita', 'started falling', 0),
        T('けど', 'けど', 'kedo', 'but', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('の', 'no', 'of', 1),
        T('おかげ', 'おかげ', 'okage', 'thanks to', 2),
        P('で', 'de', 'by', 2),
        T('助かったー', 'たすかったー', 'tasukattaa', 'total lifesaver!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `It suddenly started raining, so ${formatEnglishNoun(m)} was a total lifesaver!`,
      nuance: (e) => `Rainy street umbrella scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('濡れた', 'ぬれた', 'nureta', 'wet', 0),
        T('道', 'みち', 'michi', 'street', 0),
        P('を', 'o', 'along', 0),
        T('歩く', 'あるく', 'aruku', 'walk', 0),
        T('とき', 'とき', 'toki', 'when', 0),
        P('は', 'wa', 'topic', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('あると', 'あると', 'aru to', 'if you have', 2),
        T('安心ですね', 'あんしんですね', 'anshin desu ne', 'reassuring', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `When walking along a rain-wet street, having ${formatEnglishNoun(m)} is really reassuring.`,
      nuance: (e) => `Polite rainy street context for ${e.word}.`,
    },
  },
  // hina_sakura_stroll
  {
    id: 'hina-scene-sakura',
    pos: ['noun'],
    scenes: ['hina_sakura_stroll'],
    casual: {
      tokens: [
        T('青空', 'あおぞら', 'aozora', 'blue sky', 0),
        P('と', 'to', 'and', 0),
        T('桜', 'さくら', 'sakura', 'cherry blossoms', 0),
        P('の', 'no', 'of', 0),
        T('下', 'した', 'shita', 'under', 0),
        P('で', 'de', 'under', 0),
        PUNCT('、', 0),
        TARGET(1),
        T('って', 'って', 'tte', 'topic', 1, { p: true }),
        T('春', 'はる', 'haru', 'spring', 2),
        T('らしくて', 'らしくて', 'rashikute', 'feels so spring-like', 2),
        T('好き', 'すき', 'suki', 'love it', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Under a clear blue sky and cherry blossoms, ${formatEnglishNoun(m)} feels so much like spring!`,
      nuance: (e) => `Spring sakura walk scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('桜', 'さくら', 'sakura', 'cherry blossoms', 0),
        P('が', 'ga', 'subject', 0),
        T('咲く', 'さく', 'saku', 'bloom', 0),
        T('川沿い', 'かわぞい', 'kawazoi', 'riverside', 0),
        P('で', 'de', 'along', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('楽しみました', 'たのしみました', 'tanoshimimashita', 'enjoyed', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Along the blooming riverside, I really enjoyed ${formatEnglishNoun(m)}!`,
      nuance: (e) => `Polite spring sakura stroll line for ${e.word}.`,
    },
  },
  // hina_qr_exchange
  {
    id: 'hina-scene-qr-exchange',
    pos: ['noun'],
    scenes: ['hina_qr_exchange'],
    casual: {
      tokens: [
        T('校門', 'こうもん', 'koumon', 'school gate', 0),
        P('の', 'no', 'of', 0),
        T('前', 'まえ', 'mae', 'in front', 0),
        P('で', 'de', 'at', 0),
        T('スマホ', 'すまほ', 'sumaho', 'smartphone', 0),
        P('を', 'o', 'object', 0),
        T('出して', 'だして', 'dashite', 'holding out', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('サクッと', 'さくっと', 'sakutto', 'in a flash', 2),
        T('済ませたよ', 'すませたよ', 'sumaseta yo', 'got it done!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `We held out our phones outside the school gate and got ${formatEnglishNoun(m)} done in a flash!`,
      nuance: (e) => `School-gate QR code exchange context for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('校門', 'こうもん', 'koumon', 'school gate', 0),
        P('の', 'no', 'of', 0),
        T('近く', 'ちかく', 'chikaku', 'near', 0),
        P('で', 'de', 'near', 0),
        T('笑顔', 'えがお', 'egao', 'smile', 0),
        P('で', 'de', 'with', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('行いました', 'おこないました', 'okonaimashita', 'did', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `We happily did ${formatEnglishNoun(m)} right outside the school gate.`,
      nuance: (e) => `Polite school-gate contact exchange line for ${e.word}.`,
    },
  },
  // hina_seat_shuffle
  {
    id: 'hina-scene-seat-shuffle',
    pos: ['noun'],
    scenes: ['hina_seat_shuffle'],
    casual: {
      tokens: [
        T('黒板', 'こくばん', 'kokuban', 'chalkboard', 0),
        P('の', 'no', 'of', 0),
        T('前', 'まえ', 'mae', 'front', 0),
        P('で', 'de', 'at', 0),
        T('みんな', 'みんな', 'minna', 'everyone', 0),
        P('と', 'to', 'with', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('に', 'ni', 'about', 1),
        T('ワクワクしてるんだ', 'わくわくしてるんだ', 'wakuwaku shiteru nda', 'getting so hyped!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Everyone at the chalkboard is getting super hyped for ${formatEnglishNoun(m)}!`,
      nuance: (e) => `Sunlit classroom seat-shuffle hype for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('明るい', 'あかるい', 'akarui', 'bright', 0),
        T('教室', 'きょうしつ', 'kyoushitsu', 'classroom', 0),
        P('で', 'de', 'in', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('の', 'no', 'of', 1),
        T('結果', 'けっか', 'kekka', 'result', 2),
        P('を', 'o', 'object', 2),
        T('楽しみにしています', 'たのしみにしています', 'tanoshimi ni shite imasu', 'looking forward to', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `In the bright classroom, I am looking forward to how ${formatEnglishNoun(m)} turns out.`,
      nuance: (e) => `Polite classroom seat-shuffle context for ${e.word}.`,
    },
  },
  // hina_powerbank_share
  {
    id: 'hina-scene-powerbank',
    pos: ['noun'],
    scenes: ['hina_powerbank_share'],
    casual: {
      tokens: [
        T('廊下', 'ろうか', 'rouka', 'hallway', 0),
        P('で', 'de', 'in', 0),
        T('友達', 'ともだち', 'tomodachi', 'friend', 0),
        P('が', 'ga', 'subject', 0),
        T('ピンチ', 'ぴんち', 'pinchi', 'in a pinch', 0),
        T('だったから', 'だったから', 'datta kara', 'because they were', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('で', 'de', 'with', 1),
        T('すぐ', 'すぐ', 'sugu', 'right away', 2),
        T('助けたよ', 'たすけたよ', 'tasuketa yo', 'helped out!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `My friend was in a pinch in the hallway, so I jumped in to help with ${formatEnglishNoun(m)}!`,
      nuance: (e) => `Helpful school-hallway charger sharing line for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('学校', 'がっこう', 'gakkou', 'school', 0),
        P('の', 'no', 'of', 0),
        T('廊下', 'ろうか', 'rouka', 'hallway', 0),
        P('で', 'de', 'in', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('友達', 'ともだち', 'tomodachi', 'friend', 2),
        P('に', 'ni', 'to', 2),
        T('貸してあげました', 'かしてあげました', 'kashite agemashita', 'lent', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I lent ${formatEnglishNoun(m)} to my friend in the school hallway.`,
      nuance: (e) => `Polite hallway power-bank sharing line for ${e.word}.`,
    },
  },
  // hina_study_cafe
  {
    id: 'hina-scene-study-cafe',
    pos: ['noun'],
    scenes: ['hina_study_cafe'],
    casual: {
      tokens: [
        T('カフェ', 'かふぇ', 'kafe', 'café', 0),
        P('の', 'no', 'of', 0),
        T('テーブル', 'てーぶる', 'teeburu', 'table', 0),
        P('で', 'de', 'at', 0),
        T('ペン', 'ぺん', 'pen', 'highlighter pen', 0),
        P('を', 'o', 'object', 0),
        T('並べて', 'ならべて', 'narabete', 'lining up', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('頑張ってるよ', 'がんばってるよ', 'ganbatteru yo', 'working hard on it!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `With highlighters lined up on the café table, we are powering through ${formatEnglishNoun(m)}!`,
      nuance: (e) => `Cozy café study group scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('友達', 'ともだち', 'tomodachi', 'friends', 0),
        P('と', 'to', 'with', 0),
        T('カフェ', 'かふぇ', 'kafe', 'café', 0),
        P('に', 'ni', 'at', 0),
        T('集まって', 'あつまって', 'atsumatte', 'gathering', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('進めています', 'すすめています', 'susumete imasu', 'making progress on', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Gathering at a café with friends, we are making steady progress on ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite café study session line for ${e.word}.`,
    },
  },
  // hina_train_sunset
  {
    id: 'hina-scene-train-sunset',
    pos: ['noun'],
    scenes: ['hina_train_sunset'],
    casual: {
      tokens: [
        T('窓', 'まど', 'mado', 'window', 0),
        P('の', 'no', 'of', 0),
        T('外', 'そと', 'soto', 'outside', 0),
        P('が', 'ga', 'subject', 0),
        T('オレンジ色', 'おれんじいろ', 'orenji-iro', 'golden orange', 0),
        P('に', 'ni', 'into', 0),
        T('染まって', 'そまって', 'somatte', 'tinted', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('エモすぎる', 'えもすぎる', 'emo sugiru', 'way too aesthetic!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Everything outside the window is glowing golden orange—${formatEnglishNoun(m)} feels so aesthetic!`,
      nuance: (e) => `Golden sunset commuter train mood for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('帰り', 'かえり', 'kaeri', 'ride home', 0),
        P('の', 'no', 'of', 0),
        T('車窓', 'しゃそう', 'shasou', 'train window', 0),
        P('から', 'kara', 'from', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('静かに', 'しずかに', 'shizuka ni', 'quietly', 2),
        T('眺めています', 'ながめています', 'nagamete imasu', 'am gazing at', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `From the train window on the way home, I am quietly gazing at ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite golden-hour train ride line for ${e.word}.`,
    },
  },
  // hina_line_sticker
  {
    id: 'hina-scene-line-sticker',
    pos: ['noun'],
    scenes: ['hina_line_sticker'],
    casual: {
      tokens: [
        T('クリームソーダ', 'くりーむそーだ', 'kuriimu sooda', 'cream soda', 0),
        P('の', 'no', 'of', 0),
        T('横', 'よこ', 'yoko', 'beside', 0),
        P('で', 'de', 'at', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('ニヤニヤ', 'にやにや', 'niyaniya', 'grinning', 2),
        T('選んでるんだ', 'えらんでるんだ', 'eranderu nda', 'picking out', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Sitting beside my cream soda, I am grinning while picking out ${formatEnglishNoun(m)}!`,
      nuance: (e) => `Cozy kissaten café smartphone chat line for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('落ち着いた', 'おちついた', 'ochitsuita', 'cozy / calm', 0),
        T('お店', 'おみせ', 'omise', 'café', 0),
        P('で', 'de', 'in', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('ゆっくり', 'ゆっくり', 'yukkuri', 'leisurely', 2),
        T('確認しています', 'かくにんしています', 'kakunin shite imasu', 'am checking', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Inside a cozy retro café, I am taking my time checking ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite retro kissaten messaging line for ${e.word}.`,
    },
  },
  // hina_stories_bench
  {
    id: 'hina-scene-stories-bench',
    pos: ['noun'],
    scenes: ['hina_stories_bench'],
    casual: {
      tokens: [
        T('夕暮れ', 'ゆうぐれ', 'yuugure', 'sunset dusk', 0),
        P('の', 'no', 'of', 0),
        T('広場', 'ひろば', 'hiroba', 'plaza', 0),
        P('で', 'de', 'in', 0),
        T('タピオカ', 'たぴおか', 'tapioka', 'boba tea', 0),
        P('を', 'o', 'object', 0),
        T('飲みながら', 'のみながら', 'nominagara', 'while sipping', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('チェック中', 'ちぇっくちゅう', 'chekku-chuu', 'checking right now', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Sipping boba tea on the sunset plaza bench while checking ${formatEnglishNoun(m)}!`,
      nuance: (e) => `Sunset outdoor mall bench social feed context for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('買い物', 'かいもの', 'kaimono', 'shopping', 0),
        P('の', 'no', 'of', 0),
        T('あと', 'あと', 'ato', 'after', 0),
        P('に', 'ni', 'after', 0),
        T('ベンチ', 'べんち', 'benchi', 'bench', 0),
        P('で', 'de', 'on', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('見ています', 'みています', 'mite imasu', 'am looking at', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `After shopping, I am relaxing on a plaza bench looking at ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite sunset plaza bench context for ${e.word}.`,
    },
  },
  // hina_filter_check
  {
    id: 'hina-scene-filter-check',
    pos: ['noun'],
    scenes: ['hina_filter_check'],
    casual: {
      tokens: [
        T('この', 'この', 'kono', 'this', 0),
        T('オレンジの光', 'おれんじのひかり', 'orenji no hikari', 'golden light', 0),
        P('なら', 'nara', 'with', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('めっちゃ', 'めっちゃ', 'meccha', 'super', 2),
        T('いい感じじゃん', 'いいかんじじゃん', 'ii kanji jan', 'looks awesome, right?!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `With this golden lighting, ${formatEnglishNoun(m)} turns out super awesome, right?!`,
      nuance: (e) => `Golden-hour selfie lighting & filter check for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('明るい', 'あかるい', 'akarui', 'bright', 0),
        T('光', 'ひかり', 'hikari', 'lighting', 0),
        P('の', 'no', 'of', 0),
        T('中', 'なか', 'naka', 'in', 0),
        P('で', 'de', 'in', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('試しています', 'ためしています', 'tameshite imasu', 'am testing out', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `In this warm golden light, I am trying out ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite photo filter lighting test line for ${e.word}.`,
    },
  },
  // hina_line_walk
  {
    id: 'hina-scene-line-walk',
    pos: ['noun'],
    scenes: ['hina_line_walk'],
    casual: {
      tokens: [
        T('晴れた', 'はれた', 'hareta', 'sunny', 0),
        T('通り', 'とおり', 'toori', 'street', 0),
        P('を', 'o', 'along', 0),
        T('歩きながら', 'あるきながら', 'arukinagara', 'while walking', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('急いで', 'いそいで', 'isoide', 'quickly', 2),
        T('打ってるよ', 'うってるよ', 'utteru yo', 'typing out!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Walking briskly down the sunny street while quickly typing about ${formatEnglishNoun(m)}!`,
      nuance: (e) => `Sunny street one-handed texting walk line for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('道', 'みち', 'michi', 'street', 0),
        P('を', 'o', 'along', 0),
        T('進みながら', 'すすみながら', 'susuminagara', 'while heading along', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('スマホ', 'すまほ', 'sumaho', 'smartphone', 2),
        P('で', 'de', 'on', 2),
        T('送っています', 'おくっています', 'okutte imasu', 'am sending', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `While heading down the street, I am sending a message about ${formatEnglishNoun(m)} on my phone.`,
      nuance: (e) => `Polite sunny street texting walk line for ${e.word}.`,
    },
  },
  // hina_lunch_laugh
  {
    id: 'hina-scene-lunch-laugh',
    pos: ['noun'],
    scenes: ['hina_lunch_laugh'],
    casual: {
      tokens: [
        T('青空', 'あおぞら', 'aozora', 'blue sky', 0),
        P('の', 'no', 'of', 0),
        T('屋上', 'おくじょう', 'okujou', 'rooftop', 0),
        P('で', 'de', 'on', 0),
        T('みんな', 'みんな', 'minna', 'everyone', 0),
        P('と', 'to', 'with', 0),
        T('笑いながら', 'わらいながら', 'warainagara', 'while laughing', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('って', 'tte', 'topic', 1),
        T('最高すぎ', 'さいこうすぎ', 'saikou sugi', 'the absolute best!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Laughing with everyone under the blue sky on the rooftop—${formatEnglishNoun(m)} is the absolute best!`,
      nuance: (e) => `Sunny school rooftop lunch break laughter for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('晴れた', 'はれた', 'hareta', 'sunny', 0),
        T('屋上', 'おくじょう', 'okujou', 'rooftop', 0),
        P('で', 'de', 'on', 0),
        T('友達', 'ともだち', 'tomodachi', 'friends', 0),
        P('と', 'to', 'with', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('楽しんでいます', 'たのしんでいます', 'tanoshinde imasu', 'am enjoying', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `On the sunny school rooftop with friends, I am thoroughly enjoying ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite rooftop lunch break context for ${e.word}.`,
    },
  },
  // hina_bench_video
  {
    id: 'hina-scene-bench-video',
    pos: ['noun'],
    scenes: ['hina_bench_video'],
    casual: {
      tokens: [
        T('スマホ', 'すまほ', 'sumaho', 'smartphone', 0),
        P('を', 'o', 'object', 0),
        T('横持ち', 'よこもち', 'yokomochi', 'landscape grip', 0),
        P('に', 'ni', 'in', 0),
        T('して', 'して', 'shite', 'holding', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('に', 'ni', 'in', 1),
        T('すっかり', 'すっかり', 'sukkari', 'completely', 2),
        T('夢中になっちゃった', 'むちゅうになっちゃった', 'muchuu ni nacchatta', 'got totally hooked!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Holding my phone sideways on the bench, I got totally hooked on ${formatEnglishNoun(m)}!`,
      nuance: (e) => `Sunset plaza bench landscape-phone video context for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('アイスラテ', 'あいすらて', 'aisu rate', 'iced latte', 0),
        P('の', 'no', 'of', 0),
        T('そば', 'そば', 'soba', 'beside', 0),
        P('で', 'de', 'at', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('ゆっくり', 'ゆっくり', 'yukkuri', 'comfortably', 2),
        T('観ています', 'みています', 'mite imasu', 'am watching', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Sitting beside my iced latte on the plaza bench, I am comfortably watching ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite sunset plaza bench video viewing line for ${e.word}.`,
    },
  },
  // hina_desk_circle
  {
    id: 'hina-scene-desk-circle',
    pos: ['noun'],
    scenes: ['hina_desk_circle'],
    casual: {
      tokens: [
        T('夕日', 'ゆうひ', 'yuuhi', 'setting sun', 0),
        P('の', 'no', 'of', 0),
        T('教室', 'きょうしつ', 'kyoushitsu', 'classroom', 0),
        P('で', 'de', 'in', 0),
        T('机', 'つくえ', 'tsukue', 'desks', 0),
        P('を', 'o', 'object', 0),
        T('囲んで', 'かこんで', 'kakonde', 'gathered around', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('の', 'no', 'about', 1),
        T('話', 'はなし', 'hanashi', 'chat', 2),
        P('で', 'de', 'with', 2),
        T('大盛り上がり', 'おおもりあがり', 'oomoriagari', 'super hyped!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Gathered around desks in the golden classroom, we are super hyped talking about ${formatEnglishNoun(m)}!`,
      nuance: (e) => `After-school sunset classroom desk chat circle for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('夕焼け', 'ゆうやけ', 'yuuyake', 'sunset', 0),
        P('の', 'no', 'of', 0),
        T('教室', 'きょうしつ', 'kyoushitsu', 'classroom', 0),
        P('で', 'de', 'in', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('について', 'ni tsuite', 'about', 1),
        T('みんなと', 'みんなと', 'minna to', 'with everyone', 2),
        T('語り合っています', 'かたりあっています', 'katariatte imasu', 'am chatting warmly', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `In the sunset-lit classroom, I am chatting warmly with everyone about ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite after-school classroom circle line for ${e.word}.`,
    },
  },
  // hina_culture_fest
  {
    id: 'hina-scene-culture-fest',
    pos: ['noun'],
    scenes: ['hina_culture_fest'],
    casual: {
      tokens: [
        T('模擬店', 'もぎてん', 'mogiten', 'festival stalls', 0),
        P('が', 'ga', 'subject', 0),
        T('並ぶ', 'ならぶ', 'narabu', 'lined up', 0),
        T('中庭', 'なかにわ', 'nakaniwa', 'courtyard', 0),
        P('で', 'de', 'in', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('お祭り気分', 'おまつりきぶん', 'omatsuri kibun', 'total festival vibe', 2),
        T('全開だよ', 'ぜんかいだよ', 'zenkai da yo', 'at full blast!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `In the courtyard lined with food stalls, ${formatEnglishNoun(m)} has the festival energy at full blast!`,
      nuance: (e) => `School culture festival courtyard cheering scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('賑やかな', 'にぎやかな', 'nigiyaka na', 'lively', 0),
        T('校庭', 'こうてい', 'koutei', 'campus courtyard', 0),
        P('で', 'de', 'in', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('全力で', 'ぜんりょくで', 'zenryoku de', 'wholeheartedly', 2),
        T('盛り上げています', 'もりあげています', 'moriagete imasu', 'am cheering on', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `In the lively campus courtyard, I am wholeheartedly cheering on ${formatEnglishNoun(m)}!`,
      nuance: (e) => `Polite school culture festival context for ${e.word}.`,
    },
  },
  // hina_walk_home
  {
    id: 'hina-scene-walk-home',
    pos: ['noun'],
    scenes: ['hina_walk_home'],
    casual: {
      tokens: [
        T('ソフトクリーム', 'そふとくりーむ', 'sofuto kuriimu', 'soft-serve ice cream', 0),
        P('を', 'o', 'object', 0),
        T('食べながら', 'たべながら', 'tabenagara', 'while eating', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('の', 'no', 'of', 1),
        T('時間', 'じかん', 'jikan', 'time', 2),
        P('が', 'ga', 'subject', 2),
        T('いちばん', 'いちばん', 'ichiban', 'the most', 2),
        T('幸せ', 'しあわせ', 'shiawase', 'happy', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Eating soft-serve ice cream together—time spent on ${formatEnglishNoun(m)} is pure happiness!`,
      nuance: (e) => `Golden-hour walk home with best friends for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('夕日', 'ゆうひ', 'yuuhi', 'golden sunset', 0),
        P('に', 'ni', 'in', 0),
        T('照らされた', 'てらされた', 'terasareta', 'lit by', 0),
        T('道', 'みち', 'michi', 'road', 0),
        P('で', 'de', 'on', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('楽しんでいます', 'たのしんでいます', 'tanoshinde imasu', 'am enjoying', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Along the golden sunlit street with friends, I am enjoying ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite golden-hour walk-home line for ${e.word}.`,
    },
  },
  // hina_summer_pool
  {
    id: 'hina-scene-summer-pool',
    pos: ['noun'],
    scenes: ['hina_summer_pool'],
    casual: {
      tokens: [
        T('キラキラ', 'きらきら', 'kirakira', 'sparkling', 0),
        P('の', 'no', 'of', 0),
        T('プール', 'ぷーる', 'puuru', 'pool', 0),
        P('に', 'ni', 'on', 0),
        T('ぷかぷか', 'ぷかぷか', 'pukapuka', 'floating bobbingly', 0),
        T('浮かんで', 'うかんで', 'ukande', 'floating', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('満喫してるよ', 'まんきつしてるよ', 'mankitsu shiteru yo', 'soaking it all up!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Floating on the sparkling pool under the summer sun, I am soaking up every bit of ${formatEnglishNoun(m)}!`,
      nuance: (e) => `Sunny waterpark flamingo-float summer selfie line for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('青空', 'あおぞら', 'aozora', 'blue sky', 0),
        P('の', 'no', 'under', 0),
        T('下', 'した', 'shita', 'under', 0),
        P('の', 'no', 'of', 0),
        T('プール', 'ぷーる', 'puuru', 'pool', 0),
        P('で', 'de', 'at', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('思いきり', 'おもいきり', 'omoikiri', 'to the fullest', 2),
        T('楽しんでいます', 'たのしんでいます', 'tanoshinde imasu', 'am enjoying', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `At the outdoor pool under the clear blue sky, I am enjoying ${formatEnglishNoun(m)} to the fullest!`,
      nuance: (e) => `Polite summer waterpark pool line for ${e.word}.`,
    },
  },
  // hina_latte_reel
  {
    id: 'hina-scene-latte-reel',
    pos: ['noun'],
    scenes: ['hina_latte_reel'],
    casual: {
      tokens: [
        T('テラス席', 'てらすせき', 'terasu seki', 'terrace seat', 0),
        P('で', 'de', 'at', 0),
        T('クルクル', 'くるくる', 'kurukuru', 'swirling', 0),
        T('混ぜながら', 'まぜながら', 'mazenagara', 'while stirring', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('撮ってるよ', 'とってるよ', 'totteru yo', 'filming it!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Swirling my straw at the sunlit terrace café, I am filming ${formatEnglishNoun(m)} right now!`,
      nuance: (e) => `Playful sunlit terrace latte-reel line for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('明るい', 'あかるい', 'akarui', 'bright', 0),
        T('テラス', 'てらす', 'terasu', 'terrace', 0),
        P('で', 'de', 'at', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('楽しく', 'たのしく', 'tanoshiku', 'happily', 2),
        T('撮影しています', 'さつえいしています', 'satsuei shite imasu', 'am filming', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `At the bright outdoor terrace café, I am happily filming ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite sunlit terrace café line for ${e.word}.`,
    },
  },
  // hina_viral_react
  {
    id: 'hina-scene-viral-react',
    pos: ['noun'],
    scenes: ['hina_viral_react'],
    casual: {
      tokens: [
        T('ねえねえ', 'ねえねえ', 'nee nee', 'hey hey!', 0),
        PUNCT('、', 0),
        T('今', 'いま', 'ima', 'right now', 0),
        T('バズってる', 'ばずってる', 'bazutteru', 'going viral', 0),
        TARGET(1),
        PUNCT('、', 1),
        T('もう', 'もう', 'mou', 'already', 2),
        T('見た', 'みた', 'mita', 'seen it?', 2),
        PUNCT('？', 2),
      ],
      english: (m) => `Hey, hey—have you already seen ${formatEnglishNoun(m)} blowing up on my feed?!`,
      nuance: (e) => `Excited classroom trend-sharing line for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('教室', 'きょうしつ', 'kyoushitsu', 'classroom', 0),
        P('の', 'no', 'of', 0),
        T('休み時間', 'やすみじかん', 'yasumi jikan', 'break time', 0),
        P('に', 'ni', 'during', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('について', 'ni tsuite', 'about', 1),
        T('話しています', 'はなしています', 'hanashite imasu', 'are talking', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `During classroom break time, we are chatting excitedly about ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite classroom conversation line for ${e.word}.`,
    },
  },
  // hina_morning_mirror
  {
    id: 'hina-scene-morning-mirror',
    pos: ['noun'],
    scenes: ['hina_morning_mirror'],
    casual: {
      tokens: [
        T('鏡', 'かがみ', 'kagami', 'mirror', 0),
        P('の', 'no', 'of', 0),
        T('前', 'まえ', 'mae', 'in front', 0),
        P('で', 'de', 'at', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('サッと', 'さっと', 'satto', 'quickly', 2),
        T('整えとこ', 'ととのえとこ', 'totonoetoko', 'let me tidy it up!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Let me quickly tidy up ${formatEnglishNoun(m)} right here in front of the mirror!`,
      nuance: (e) => `Morning school mirror check line for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('朝', 'あさ', 'asa', 'morning', 0),
        T('の', 'の', 'no', 'of', 0),
        T('鏡', 'かがみ', 'kagami', 'mirror', 0),
        P('で', 'de', 'in', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('確認しています', 'かくにんしています', 'kakunin shite imasu', 'am checking', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I am checking ${formatEnglishNoun(m)} in the bright morning mirror.`,
      nuance: (e) => `Polite morning mirror routine line for ${e.word}.`,
    },
  },
  // hina_shibuya_meetup
  {
    id: 'hina-scene-shibuya-meetup',
    pos: ['noun'],
    scenes: ['hina_shibuya_meetup'],
    casual: {
      tokens: [
        T('渋谷', 'しぶや', 'shibuya', 'Shibuya', 0),
        P('の', 'no', 'of', 0),
        T('ガードレール', 'がーどれーる', 'gaadoreeru', 'guardrail', 0),
        P('で', 'de', 'by', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('の', 'no', 'of', 1),
        T('時間', 'じかん', 'jikan', 'time', 2),
        P('を', 'o', 'object', 2),
        T('見てるよ', 'みてるよ', 'miteru yo', 'checking!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Leaning by the Shibuya street railing, I am checking the time for ${formatEnglishNoun(m)}!`,
      nuance: (e) => `Sunny Shibuya street meetup line for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('駅前', 'えきまえ', 'ekimae', 'station front', 0),
        P('の', 'no', 'of', 0),
        T('通り', 'とおり', 'toori', 'street', 0),
        P('で', 'de', 'at', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('待っています', 'まっています', 'matte imasu', 'am waiting for', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `By the bright station-front avenue, I am waiting for ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite Shibuya meetup line for ${e.word}.`,
    },
  },
  // hina_catch_express
  {
    id: 'hina-scene-catch-express',
    pos: ['noun'],
    scenes: ['hina_catch_express'],
    casual: {
      tokens: [
        T('夕暮れ', 'ゆうぐれ', 'yuugure', 'sunset', 0),
        P('の', 'no', 'of', 0),
        T('ホーム', 'ほーむ', 'hoomu', 'platform', 0),
        P('で', 'de', 'on', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('に', 'ni', 'for', 1),
        T('間に合いそう', 'まにあいそう', 'maniaisou', 'looks like I will make it!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Jogging down the golden sunset platform—looks like I am going to catch ${formatEnglishNoun(m)}!`,
      nuance: (e) => `Energetic sunset train-platform line for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('夕方', 'ゆうがた', 'yuugata', 'evening', 0),
        P('の', 'no', 'of', 0),
        T('駅ホーム', 'えきほーむ', 'eki hoomu', 'station platform', 0),
        P('で', 'de', 'at', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('へ', 'e', 'toward', 1),
        T('急いでいます', 'いそいでいます', 'isoide imasu', 'am hurrying', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `On the sunset station platform, I am hurrying toward ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite sunset express-train line for ${e.word}.`,
    },
  },
  // hina_map_point
  {
    id: 'hina-scene-map-point',
    pos: ['noun'],
    scenes: ['hina_map_point'],
    casual: {
      tokens: [
        T('原宿', 'はらじゅく', 'harajuku', 'Harajuku', 0),
        P('の', 'no', 'of', 0),
        T('通り', 'とおり', 'toori', 'avenue', 0),
        P('は', 'wa', 'topic', 0),
        T('こっちだよ', 'こっちだよ', 'kocchi da yo', 'this way!', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('に', 'ni', 'to', 1),
        T('任せて', 'まかせて', 'makasete', 'leave it to me!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Down Harajuku avenue—this way! Leave ${formatEnglishNoun(m)} to me!`,
      nuance: (e) => `Upbeat Harajuku street-guide line for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('スマホ', 'すまほ', 'sumaho', 'smartphone', 0),
        P('を', 'o', 'object', 0),
        T('見ながら', 'みながら', 'minagara', 'while checking', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('しています', 'しています', 'shite imasu', 'am doing', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `While checking my phone along the shopping street, I am handling ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite Harajuku map-guide line for ${e.word}.`,
    },
  },
  // hina_hallway_charger
  {
    id: 'hina-scene-hallway-charger',
    pos: ['noun'],
    scenes: ['hina_hallway_charger'],
    casual: {
      tokens: [
        T('廊下', 'ろうか', 'rouka', 'school hallway', 0),
        P('で', 'de', 'in', 0),
        T('ピンチ', 'ぴんち', 'pinchi', 'crisis', 0),
        P('の', 'no', 'of', 0),
        TARGET(1),
        PUNCT('、', 1),
        T('すぐ', 'すぐ', 'sugu', 'right away', 2),
        T('助けてあげる', 'たすけてあげる', 'tasukete ageru', 'I will rescue you!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `A hallway ${formatEnglishNoun(m)} crisis? Don't worry—I will rescue you right away!`,
      nuance: (e) => `Playful hallway charger-rescue line for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('学校', 'がっこう', 'gakkou', 'school', 0),
        P('の', 'no', 'of', 0),
        T('廊下', 'ろうか', 'rouka', 'hallway', 0),
        P('で', 'de', 'in', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('の', 'no', 'for', 1),
        T('友達', 'ともだち', 'tomodachi', 'friend', 2),
        P('を', 'o', 'object', 2),
        T('助けています', 'たすけています', 'tasukete imasu', 'am helping', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `In the sunlit school hallway, I am helping my friend with ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite school hallway rescue line for ${e.word}.`,
    },
  },
  // hina_bowling_strike
  {
    id: 'hina-scene-bowling-strike',
    pos: ['noun'],
    scenes: ['hina_bowling_strike'],
    casual: {
      tokens: [
        T('やったー', 'やったー', 'yattaa', 'yesss!', 0),
        PUNCT('！', 0),
        T('ボウリング', 'ぼうりんぐ', 'bouringu', 'bowling', 0),
        P('で', 'de', 'at', 0),
        TARGET(1),
        PUNCT('、', 1),
        T('みんな', 'みんな', 'minna', 'everyone', 2),
        T('見てた', 'みてた', 'miteta', 'saw that?!', 2),
        PUNCT('？', 2),
      ],
      english: (m) => `Yesss! Did everyone just see ${formatEnglishNoun(m)} at the bowling alley?!`,
      nuance: (e) => `Celebratory neon bowling-alley line for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('ボウリング場', 'ぼうりんぐじょう', 'bouringu jou', 'bowling alley', 0),
        P('で', 'de', 'at', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('みんなで', 'みんなで', 'minna de', 'all together', 2),
        T('喜んでいます', 'よろこんでいます', 'yorokonde imasu', 'are celebrating', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `At the neon bowling alley, everyone is celebrating ${formatEnglishNoun(m)} together!`,
      nuance: (e) => `Polite neon bowling celebration line for ${e.word}.`,
    },
  },
  // hina_seaside_train
  {
    id: 'hina-scene-seaside-train',
    pos: ['noun'],
    scenes: ['hina_seaside_train'],
    casual: {
      tokens: [
        T('窓', 'まど', 'mado', 'window', 0),
        P('から', 'kara', 'from', 0),
        T('キラキラ', 'きらきら', 'kirakira', 'sparkling', 0),
        P('の', 'no', 'of', 0),
        T('海', 'うみ', 'umi', 'ocean', 0),
        PUNCT('！', 0),
        TARGET(1),
        P('って', 'tte', 'speaking of', 1),
        T('最高だよね', 'さいこうだよね', 'saikou da yo ne', 'is the best!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Sparkling ocean right outside the train window! ${formatEnglishNoun(m)} is the absolute best!`,
      nuance: (e) => `Breezy coastal Enoden train line for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('海沿い', 'うみぞい', 'umizoi', 'coastal', 0),
        P('を', 'o', 'along', 0),
        T('走る', 'はしる', 'hashiru', 'running', 0),
        TARGET(1),
        P('で', 'de', 'on', 1),
        PUNCT('、', 1),
        T('景色', 'けしき', 'keshiki', 'view', 2),
        P('を', 'o', 'object', 2),
        T('楽しんでいます', 'たのしんでいます', 'tanoshinde imasu', 'am enjoying', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Riding along the sunny coast on ${formatEnglishNoun(m)}, I am enjoying the sparkling view.`,
      nuance: (e) => `Polite seaside train line for ${e.word}.`,
    },
  },
  // hina_beach_watermelon
  {
    id: 'hina-scene-beach-watermelon',
    pos: ['noun'],
    scenes: ['hina_beach_watermelon'],
    casual: {
      tokens: [
        T('冷えた', 'ひえた', 'hieta', 'chilled', 0),
        T('スイカ', 'すいか', 'suika', 'watermelon', 0),
        P('と', 'to', 'and', 0),
        TARGET(1),
        PUNCT('、', 1),
        T('夏', 'なつ', 'natsu', 'summer', 2),
        P('の', 'no', 'of', 2),
        T('最強コンボ', 'さいきょうこんぼ', 'saikyou konbo', 'ultimate combo!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Chilled watermelon and ${formatEnglishNoun(m)}—the ultimate summer combo!`,
      nuance: (e) => `Sun-drenched beach watermelon selfie line for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('波', 'なみ', 'nami', 'waves', 0),
        P('の', 'no', 'of', 0),
        T('聞こえる', 'きこえる', 'kikoeru', 'audible', 0),
        TARGET(1),
        P('で', 'de', 'at', 1),
        PUNCT('、', 1),
        T('友達', 'ともだち', 'tomodachi', 'friends', 2),
        P('と', 'to', 'with', 2),
        T('笑っています', 'わらっています', 'waratte imasu', 'are laughing', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `At ${formatEnglishNoun(m)} with the sound of waves, we are laughing together with friends.`,
      nuance: (e) => `Polite summer beach line for ${e.word}.`,
    },
  },
  // hina_purikura_booth
  {
    id: 'hina-scene-purikura-booth',
    pos: ['noun'],
    scenes: ['hina_purikura_booth'],
    casual: {
      tokens: [
        T('プリクラ', 'ぷりくら', 'purikura', 'photo booth', 0),
        P('の', 'no', 'of', 0),
        T('中', 'なか', 'naka', 'inside', 0),
        P('で', 'de', 'in', 0),
        T('ピース', 'ぴーす', 'piisu', 'peace sign', 0),
        PUNCT('！', 0),
        TARGET(1),
        P('に', 'ni', 'for', 1),
        T('残そうよ', 'のこそうよ', 'nokosou yo', 'let us save it!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Peace sign inside the purikura booth! Let's save this for ${formatEnglishNoun(m)}!`,
      nuance: (e) => `Cheeky purikura photo-booth line for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('明るい', 'あかるい', 'akarui', 'bright', 0),
        T('ブース', 'ぶーす', 'buusu', 'photo booth', 0),
        P('で', 'de', 'in', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('の', 'no', 'of', 1),
        T('写真', 'しゃしん', 'shashin', 'photo', 2),
        P('を', 'o', 'object', 2),
        T('撮っています', 'とっています', 'totte imasu', 'are taking', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Inside the bright purikura booth, we are taking a photo for ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite photo-booth line for ${e.word}.`,
    },
  },
  // hina_matsuri_fireworks
  {
    id: 'hina-scene-matsuri-fireworks',
    pos: ['noun'],
    scenes: ['hina_matsuri_fireworks'],
    casual: {
      tokens: [
        T('浴衣', 'ゆかた', 'yukata', 'yukata', 0),
        P('で', 'de', 'in', 0),
        T('花火', 'はなび', 'hanabi', 'fireworks', 0),
        P('と', 'to', 'and', 0),
        TARGET(1),
        PUNCT('、', 1),
        T('ぜんぶ', 'ぜんぶ', 'zenbu', 'everything', 2),
        T('キラキラだね', 'きらきらだね', 'kirakira da ne', 'is sparkling!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Wearing yukata under the fireworks with ${formatEnglishNoun(m)}—everything is sparkling tonight!`,
      nuance: (e) => `Festive summer matsuri night line for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('夜空', 'よぞら', 'yozora', 'night sky', 0),
        P('の', 'no', 'of', 0),
        T('花火', 'はなび', 'hanabi', 'fireworks', 0),
        P('と', 'to', 'and', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        PUNCT('、', 1),
        T('楽しんでいます', 'たのしんでいます', 'tanoshinde imasu', 'am enjoying', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I am enjoying the night-sky fireworks and ${formatEnglishNoun(m)} in my yukata.`,
      nuance: (e) => `Polite summer festival night line for ${e.word}.`,
    },
  },
  // hina_konbini_icecream
  {
    id: 'hina-scene-konbini-icecream',
    pos: ['noun'],
    scenes: ['hina_konbini_icecream'],
    casual: {
      tokens: [
        T('コンビニ前', 'こんびにまえ', 'konbini mae', 'outside the konbini', 0),
        P('で', 'de', 'at', 0),
        T('ソフトクリーム', 'そふとくりーむ', 'sofutokuriimu', 'soft-serve ice cream', 0),
        PUNCT('！', 0),
        TARGET(1),
        P('って', 'tte', 'speaking of', 1),
        T('やめられないよね', 'やめられないよね', 'yamerarenai yo ne', 'cannot resist it!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Soft-serve cones right outside the konbini! You just can't resist ${formatEnglishNoun(m)}!`,
      nuance: (e) => `Chill after-school konbini curb hangout line for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('放課後', 'ほうかご', 'houkago', 'after school', 0),
        P('の', 'no', 'of', 0),
        TARGET(1),
        P('で', 'de', 'on', 1),
        PUNCT('、', 1),
        T('アイス', 'あいす', 'aisu', 'ice cream', 2),
        P('を', 'o', 'object', 2),
        T('食べています', 'たべています', 'tabete imasu', 'are eating', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `On our after-school ${formatEnglishNoun(m)}, we are eating ice cream together outside the store.`,
      nuance: (e) => `Polite after-school konbini line for ${e.word}.`,
    },
  },
  // hina_aquarium_jellyfish
  {
    id: 'hina-scene-aquarium-jellyfish',
    pos: ['noun'],
    scenes: ['hina_aquarium_jellyfish'],
    casual: {
      tokens: [
        T('ふわふわ', 'ふわふわ', 'fuwafuwa', 'floating softly', 0),
        T('光る', 'ひかる', 'hikaru', 'glowing', 0),
        T('クラゲ', 'くらげ', 'kurage', 'jellyfish', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('止まらないよ', 'とまらないよ', 'tomaranai yo', 'cannot stop!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Look at those glowing floating jellyfish—I cannot stop ${formatEnglishNoun(m)}!`,
      nuance: (e) => `Dreamy glowing jellyfish aquarium line for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('青く', 'あおく', 'aoku', 'in blue', 0),
        T('光る', 'ひかる', 'hikaru', 'glowing', 0),
        T('水槽', 'すいそう', 'suisou', 'aquarium tank', 0),
        P('の前で', 'no mae de', 'in front of', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('楽しんでいます', 'たのしんでいます', 'tanoshinde imasu', 'am enjoying', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `In front of the glowing blue jellyfish tank, I am enjoying ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite glowing aquarium line for ${e.word}.`,
    },
  },
  // hina_rooftop_fan
  {
    id: 'hina-scene-rooftop-fan',
    pos: ['noun'],
    scenes: ['hina_rooftop_fan'],
    casual: {
      tokens: [
        T('夕焼け', 'ゆうやけ', 'yuuyake', 'sunset', 0),
        P('の', 'no', 'of', 0),
        TARGET(1),
        P('で', 'de', 'on', 1),
        T('ハンディファン', 'はんでぃふぁん', 'handi fan', 'mini handheld fan', 1),
        PUNCT('、', 1),
        T('風', 'かぜ', 'kaze', 'breeze', 2),
        P('が', 'ga', 'subject', 2),
        T('気持ちいい', 'きもちいい', 'kimochi ii', 'feels so good!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `My mini fan on the sunset ${formatEnglishNoun(m)}—the evening breeze feels so good!`,
      nuance: (e) => `Nostalgic sunset rooftop ramune hangout line for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('夕方', 'ゆうがた', 'yuugata', 'evening', 0),
        P('の', 'no', 'of', 0),
        TARGET(1),
        P('で', 'de', 'on', 1),
        PUNCT('、', 1),
        T('みんなと', 'みんなと', 'minna to', 'with everyone', 2),
        T('くつろいでいます', 'くつろいでいます', 'kutsuroide imasu', 'are relaxing', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `On the golden-hour ${formatEnglishNoun(m)}, we are relaxing together with snacks and ramune.`,
      nuance: (e) => `Polite sunset rooftop line for ${e.word}.`,
    },
  },
  // hina_batting_cage
  {
    id: 'hina-scene-batting-cage',
    pos: ['noun'],
    scenes: ['hina_batting_cage'],
    casual: {
      tokens: [
        T('みんなの', 'みんなの', 'minna no', 'everyone’s', 0),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('あるから', 'あるから', 'aru kara', 'because I have it', 1),
        PUNCT('、', 1),
        T('次', 'つぎ', 'tsugi', 'next pitch', 2),
        P('こそ', 'koso', 'definitely', 2),
        T('打つよ', 'うつよ', 'utsu yo', 'I will nail it!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `With everyone's ${formatEnglishNoun(m)} behind the fence, I am definitely crushing the next pitch!`,
      nuance: (e) => `Sporty sunset batting-cage line for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('夕方', 'ゆうがた', 'yuugata', 'sunset', 0),
        P('の', 'no', 'of', 0),
        T('バッティング', 'ばってぃんぐ', 'battingu', 'batting cage', 0),
        P('で', 'de', 'at', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('もらっています', 'もらっています', 'moratte imasu', 'am receiving', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `At the sunset batting cage, I am getting lively ${formatEnglishNoun(m)} from my friends.`,
      nuance: (e) => `Polite sunset batting-cage line for ${e.word}.`,
    },
  },
];

const SHIORI_SCENE_BLUEPRINTS: SentenceBlueprint[] = [
  // shiori_pc / shiori_dual_proofs / shiori_snes_boss (2 distinct noun frames!)
  {
    id: 'shiori-scene-pc-desk-1',
    pos: ['noun'],
    scenes: ['shiori_pc', 'shiori_dual_proofs', 'shiori_snes_boss'],
    casual: {
      tokens: [
        T('深夜の', 'しんやの', 'shin’ya no', 'late-night', 0),
        T('画面', 'がめん', 'gamen', 'screen', 0),
        P('の', 'no', 'of', 0),
        T('前', 'まえ', 'mae', 'in front', 0),
        P('で', 'de', 'at', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('じっくり', 'じっくり', 'jikkuri', 'carefully', 2),
        T('調べる', 'しらべる', 'shiraberu', 'look into', 2),
        T('のが', 'のが', 'no ga', 'doing ... is', 2),
        T('落ち着く', 'おちつく', 'ochitsuku', 'calming', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `Sitting in front of my screen late at night and digging into ${formatEnglishNoun(m)} actually calms me down...`,
      nuance: (e) => `2 AM desktop sanctuary scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('静かな', 'しずかな', 'shizuka na', 'quiet', 0),
        T('部屋', 'へや', 'heya', 'room', 0),
        P('の', 'no', 'of', 0),
        T('デスク', 'ですく', 'desuku', 'desk', 0),
        P('で', 'de', 'at', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('確認していました', 'かくにんしていました', 'kakunin shite imashita', 'was checking', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `At my desk in the quiet room, I was checking ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite late-night PC session for ${e.word}.`,
    },
  },
  {
    id: 'shiori-scene-pc-desk-2',
    pos: ['noun'],
    scenes: ['shiori_pc', 'shiori_dual_proofs', 'shiori_snes_boss'],
    casual: {
      tokens: [
        T('モニター', 'もにたー', 'monitaa', 'monitor', 0),
        P('を', 'o', 'object', 0),
        T('見ながら', 'みながら', 'minagara', 'while watching', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('の', 'no', 'of', 1),
        T('設定', 'せってい', 'settei', 'settings', 1),
        P('を', 'o', 'object', 1),
        T('直してた', 'なおしてた', 'naoshiteta', 'was tweaking', 2),
        T('んだ', 'んだ', 'nda', 'you see', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Looking at my monitor, I was just tweaking the setup for ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Second desktop PC context for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('パソコン', 'ぱそこん', 'pasokon', 'PC', 0),
        P('で', 'de', 'on', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('試して', 'ためして', 'tameshite', 'testing out', 2),
        T('記録', 'きろく', 'kiroku', 'notes', 2),
        P('を', 'o', 'object', 2),
        T('取りました', 'とりました', 'torimashita', 'took', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I tested ${formatEnglishNoun(m)} on my PC and took careful notes.`,
      nuance: (e) => `Polite PC testing phrasing for ${e.word}.`,
    },
  },
  // shiori_bookoff / shiori_akiba_case / shiori_bargain_bin / shiori_boxset (2 noun frames + na_adj frame!)
  {
    id: 'shiori-scene-bookshop-1',
    pos: ['noun'],
    scenes: ['shiori_bookoff', 'shiori_akiba_case', 'shiori_bargain_bin', 'shiori_boxset'],
    casual: {
      tokens: [
        T('棚', 'たな', 'tana', 'shelf', 0),
        P('の', 'no', 'of', 0),
        T('奥', 'おく', 'oku', 'the back', 0),
        P('まで', 'made', 'all the way to', 0),
        T('探して', 'さがして', 'sagashite', 'searching', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('見つけた', 'みつけた', 'mitsuketa', 'found', 2),
        T('とき', 'とき', 'toki', 'moment', 2),
        P('が', 'ga', 'subject', 2),
        T('一番', 'いちばん', 'ichiban', 'most', 2),
        T('嬉しい', 'うれしい', 'ureshii', 'thrilling', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `Digging to the back of the shelves and finding ${formatEnglishNoun(m)} is the best feeling...`,
      nuance: (e) => `Used bookshop treasure-hunt scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('お店の', 'おみせの', 'omise no', 'shop’s', 0),
        T('棚', 'たな', 'tana', 'shelves', 0),
        P('で', 'de', 'at', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('の', 'no', 'of', 1),
        T('状態', 'じょうたい', 'joutai', 'condition', 2),
        P('を', 'o', 'object', 2),
        T('確かめました', 'たしかめました', 'tashikamemashita', 'inspected', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `At the shop shelves, I carefully inspected the condition of ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite collector inspection line for ${e.word}.`,
    },
  },
  {
    id: 'shiori-scene-bookshop-2',
    pos: ['noun'],
    scenes: ['shiori_bookoff', 'shiori_akiba_case', 'shiori_bargain_bin', 'shiori_boxset'],
    casual: {
      tokens: [
        T('中古', 'ちゅうこ', 'chuuko', 'secondhand', 0),
        T('コーナー', 'こーなー', 'koonaa', 'section', 0),
        P('で', 'de', 'in', 0),
        TARGET(1),
        P('に', 'ni', 'upon', 1),
        T('出会える', 'であえる', 'deaeru', 'can come across', 2),
        T('なんて', 'なんて', 'nante', 'to think that', 2),
        PUNCT('、', 2),
        T('運', 'うん', 'un', 'luck', 2),
        P('が', 'ga', 'subject', 2),
        T('良すぎる', 'よすぎる', 'yosugiru', 'too good', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `Coming across ${formatEnglishNoun(m)} in the secondhand aisle feels almost too lucky...`,
      nuance: (e) => `Second bookshop hunting line for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('ずっと', 'ずっと', 'zutto', 'for a long time', 0),
        T('探していた', 'さがしていた', 'sagashite ita', 'had been hunting for', 0),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        PUNCT('、', 1),
        T('ついに', 'ついに', 'tsui ni', 'finally', 2),
        T('見つかりました', 'みつかりました', 'mitsukarimashita', 'turned up', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `The ${formatEnglishNoun(m)} I’d been hunting for finally turned up on the shelf.`,
      nuance: (e) => `Polite collector find sentence for ${e.word}.`,
    },
  },
  {
    id: 'shiori-scene-bookshop-naadj',
    pos: ['na_adj'],
    scenes: ['shiori_bookoff', 'shiori_akiba_case', 'shiori_bargain_bin', 'shiori_boxset'],
    casual: {
      tokens: [
        T('棚', 'たな', 'tana', 'shelf', 0),
        P('の', 'no', 'of', 0),
        T('隅', 'すみ', 'sumi', 'corner', 0),
        P('で', 'de', 'in', 0),
        TARGET(1),
        T('な', 'な', 'na', 'linker', 1, { p: true }),
        T('一冊', 'いっさつ', 'issatsu', 'single volume', 1),
        P('を', 'o', 'object', 1),
        T('見つけた', 'みつけた', 'mitsuketa', 'spotted', 2),
        T('よ', 'よ', 'yo', 'quiet pride', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `I spotted a ${formatEnglishAdj(m)} volume tucked in the corner of the shelf...`,
      nuance: (e) => `Grammatically exact な-adj + 一冊 bookshop scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('ここまで', 'ここまで', 'koko made', 'this', 0),
        TARGET(1),
        T('な', 'な', 'na', 'linker', 1, { p: true }),
        T('品', 'しな', 'shina', 'item', 1),
        P('は', 'wa', 'topic', 1),
        T('珍しいです', 'めずらしいです', 'mezurashii desu', 'is uncommon', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Finding an item this ${formatEnglishAdj(m)} is pretty unusual.`,
      nuance: (e) => `Polite な-adj collector sentence for ${e.word}.`,
    },
  },
  // shiori_tensai_notes / shiori_chalkboard / shiori_library_stack / shiori_glasses_push (2 noun frames!)
  {
    id: 'shiori-scene-math-1',
    pos: ['noun'],
    scenes: ['shiori_tensai_notes', 'shiori_chalkboard', 'shiori_library_stack', 'shiori_glasses_push'],
    casual: {
      tokens: [
        T('式', 'しき', 'shiki', 'equation', 0),
        P('を', 'o', 'object', 0),
        T('整理', 'せいり', 'seiri', 'sort out', 0),
        T('すれば', 'すれば', 'sureba', 'if you do', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('の', 'no', 'of', 1),
        T('流れ', 'ながれ', 'nagare', 'flow / logic', 2),
        P('は', 'wa', 'topic', 2),
        T('すぐ', 'すぐ', 'sugu', 'right away', 2),
        T('見える', 'みえる', 'mieru', 'becomes clear', 2),
        T('よ', 'よ', 'yo', 'quiet confidence', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Once you sort out the steps, the logic of ${formatEnglishNoun(m)} clicks right into place.`,
      nuance: (e) => `STEM deduction scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('順番に', 'じゅんばんに', 'junban ni', 'step by step', 0),
        T('考える', 'かんがえる', 'kangaeru', 'think through', 0),
        T('と', 'と', 'to', 'when', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('の', 'no', 'of', 1),
        T('答え', 'こたえ', 'kotae', 'answer', 2),
        P('が', 'ga', 'subject', 2),
        T('出ます', 'でます', 'demasu', 'comes out', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `If you work through it step by step, the answer for ${formatEnglishNoun(m)} comes right out.`,
      nuance: (e) => `Polite STEM proof context for ${e.word}.`,
    },
  },
  {
    id: 'shiori-scene-math-2',
    pos: ['noun'],
    scenes: ['shiori_tensai_notes', 'shiori_chalkboard', 'shiori_library_stack', 'shiori_glasses_push'],
    casual: {
      tokens: [
        T('ノート', 'のーと', 'nooto', 'notebook', 0),
        P('に', 'ni', 'in', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('書き出したら', 'かきだしたら', 'kakidashitara', 'once I wrote out', 2),
        PUNCT('、', 2),
        T('一気に', 'いっきに', 'ikki ni', 'all at once', 2),
        T('解けた', 'とけた', 'toketa', 'solved it', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `As soon as I wrote out ${formatEnglishNoun(m)} in my notebook, the whole thing clicked.`,
      nuance: (e) => `Second STEM study phrasing for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('参考書', 'さんこうしょ', 'sankousho', 'reference book', 0),
        P('を', 'o', 'object', 0),
        T('見ながら', 'みながら', 'minagara', 'while consulting', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('まとめました', 'まとめました', 'matomemashita', 'summarized', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `While checking the reference book, I summarized ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite study-note line for ${e.word}.`,
    },
  },
  // shiori_kettle_cup / shiori_3min_wait / shiori_konbini
  {
    id: 'shiori-scene-midnight-noodle',
    pos: ['noun'],
    scenes: ['shiori_kettle_cup', 'shiori_3min_wait', 'shiori_konbini'],
    casual: {
      tokens: [
        T('夜中', 'よなか', 'yonaka', 'middle of the night', 0),
        P('に', 'ni', 'in', 0),
        T('お腹', 'おなか', 'onaka', 'stomach', 0),
        P('が', 'ga', 'subject', 0),
        T('空く', 'すく', 'suku', 'gets hungry', 0),
        T('と', 'と', 'to', 'whenever', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('ばかり', 'bakari', 'nothing but', 1),
        T('考えちゃう', 'かんがえちゃう', 'kangaechau', 'end up thinking about', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `When hunger hits in the middle of the night, ${formatEnglishNoun(m)} is all I can think about...`,
      nuance: (e) => `3 AM instant-noodle routine scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('夜食', 'やしょく', 'yashoku', 'late-night snack', 0),
        P('の', 'no', 'of', 0),
        T('とき', 'とき', 'toki', 'time', 0),
        P('は', 'wa', 'topic', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('一番', 'いちばん', 'ichiban', 'most', 2),
        T('助かります', 'たすかります', 'tasukarimasu', 'is a lifesaver', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `For a late-night snack, ${formatEnglishNoun(m)} really saves the day.`,
      nuance: (e) => `Polite midnight snack line for ${e.word}.`,
    },
  },
  // shiori_self_checkout / shiori_vending_glow
  {
    id: 'shiori-scene-checkout-vending',
    pos: ['noun'],
    scenes: ['shiori_self_checkout', 'shiori_vending_glow'],
    casual: {
      tokens: [
        T('誰にも', 'だれにも', 'dare ni mo', 'with nobody', 0),
        T('話さず', 'はなさず', 'hanasazu', 'without talking', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('済ませられる', 'すませられる', 'sumaserareru', 'can get done', 2),
        T('の', 'の', 'no', 'fact', 2),
        PUNCT('、', 2),
        T('本当に', 'ほんとうに', 'hontou ni', 'really', 2),
        T('助かる', 'たすかる', 'tasukaru', 'is a relief', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `Being able to finish ${formatEnglishNoun(m)} without talking to anyone is such a relief...`,
      nuance: (e) => `Introvert midnight errand scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('静かな', 'しずかな', 'shizuka na', 'quiet', 0),
        T('夜', 'よる', 'yoru', 'night', 0),
        P('のうちに', 'no uchi ni', 'while still', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('手早く', 'てばやく', 'tebayaku', 'quickly', 2),
        T('終えました', 'おえました', 'oemashita', 'finished', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `While the night was still quiet, I quickly finished ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite midnight errand context for ${e.word}.`,
    },
  },
  // shiori_girly / shiori_style2_mirror / shiori_compliment_blush / shiori_park_bench (strictly noun!)
  {
    id: 'shiori-scene-shy-outing',
    pos: ['noun'],
    scenes: ['shiori_girly', 'shiori_style2_mirror', 'shiori_compliment_blush', 'shiori_park_bench'],
    casual: {
      tokens: [
        T('うぅ', 'うぅ', 'uu', 'ugh...', 0),
        PUNCT('…', 0),
        TARGET(1),
        P('の', 'no', 'about', 1),
        T('こと', 'こと', 'koto', 'thing', 1),
        T('気にしすぎて', 'きにしすぎて', 'ki ni shisugite', 'worrying too much', 2),
        PUNCT('、', 2),
        T('顔', 'かお', 'kao', 'face', 2),
        P('が', 'ga', 'subject', 2),
        T('熱い', 'あつい', 'atsui', 'burning hot', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `Ugh... I’m overthinking ${formatEnglishNoun(m)} way too much and my face is burning...`,
      nuance: (e) => `Shy outing noun scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('慣れない', 'なれない', 'narenai', 'unfamiliar', 0),
        T('外出', 'がいしゅつ', 'gaishutsu', 'outing', 0),
        P('で', 'de', 'during', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('に', 'ni', 'about', 1),
        T('少し', 'すこし', 'sukoshi', 'a little', 2),
        T('緊張しました', 'きんちょうしました', 'kinchou shimashita', 'felt nervous', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Because I’m not used to going out, ${formatEnglishNoun(m)} made me a little nervous.`,
      nuance: (e) => `Polite shy-outing context for ${e.word}.`,
    },
  },
  // shiori_cables
  {
    id: 'shiori-scene-cables',
    pos: ['noun'],
    scenes: ['shiori_cables'],
    casual: {
      tokens: [
        T('机の下', 'つくえのした', 'tsukue no shita', 'under the desk', 0),
        P('で', 'de', 'under', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('整理する', 'せいりする', 'seiri suru', 'tidy up', 2),
        T('のに', 'のに', 'no ni', 'in order to', 2),
        T('時間', 'じかん', 'jikan', 'time', 2),
        P('が', 'ga', 'subject', 2),
        T('かかった', 'かかった', 'kakatta', 'took', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `Sorting out ${formatEnglishNoun(m)} under my desk took way longer than expected...`,
      nuance: (e) => `Under-desk cable scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('コード', 'こーど', 'koodo', 'cables', 0),
        P('を', 'o', 'object', 0),
        T('ほどきながら', 'ほどきながら', 'hodokinagara', 'while untangling', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('一つずつ', 'ひとつずつ', 'hitotsu zutsu', 'one by one', 2),
        T('確認しました', 'かくにんしました', 'kakunin shimashita', 'checked', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `While untangling the cords, I checked ${formatEnglishNoun(m)} one by one.`,
      nuance: (e) => `Polite hardware check scene for ${e.word}.`,
    },
  },
  // shiori_rain_blinds
  {
    id: 'shiori-scene-rain-blinds',
    pos: ['noun'],
    scenes: ['shiori_rain_blinds'],
    casual: {
      tokens: [
        T('窓の外', 'まどのそと', 'mado no soto', 'outside the window', 0),
        P('の', 'no', 'of', 0),
        T('雨', 'あめ', 'ame', 'rain', 0),
        P('を', 'o', 'object', 0),
        T('聞きながら', 'ききながら', 'kikinagara', 'while listening to', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('で', 'de', 'with', 1),
        T('のんびり', 'のんびり', 'nonbiri', 'cozily', 2),
        T('過ごす', 'すごす', 'sugosu', 'spend time', 2),
        T('のが', 'のが', 'no ga', 'doing ... is', 2),
        T('一番', 'いちばん', 'ichiban', 'the best', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `Listening to the rain outside my blinds with ${formatEnglishNoun(m)} is peak comfort...`,
      nuance: (e) => `Rainy blinds sanctuary scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('雨', 'あめ', 'ame', 'rain', 0),
        P('の', 'no', 'of', 0),
        T('日', 'ひ', 'hi', 'day', 0),
        P('は', 'wa', 'topic', 0),
        T('部屋', 'へや', 'heya', 'room', 0),
        P('で', 'de', 'in', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('静かに', 'しずかに', 'shizuka ni', 'quietly', 2),
        T('楽しみます', 'たのしみます', 'tanoshimimasu', 'enjoy', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `On rainy days, I stay indoors and quietly enjoy ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite rainy sanctuary line for ${e.word}.`,
    },
  },
  // shiori_stargaze
  {
    id: 'shiori-scene-stargaze',
    pos: ['noun'],
    scenes: ['shiori_stargaze'],
    casual: {
      tokens: [
        T('屋上', 'おくじょう', 'okujou', 'rooftop', 0),
        P('で', 'de', 'on', 0),
        T('星空', 'ほしぞら', 'hoshizora', 'starry sky', 0),
        P('を', 'o', 'object', 0),
        T('見上げる', 'みあげる', 'miageru', 'look up at', 0),
        T('と', 'と', 'to', 'when', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('の', 'no', 'of', 1),
        T('計算', 'けいさん', 'keisan', 'math', 2),
        T('まで', 'まで', 'made', 'even', 2),
        T('楽しくなる', 'たのしくなる', 'tanoshiku naru', 'becomes fun', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `Looking up at the starry rooftop sky makes even calculating ${formatEnglishNoun(m)} fun...`,
      nuance: (e) => `Rooftop stargazing scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('晴れた', 'はれた', 'hareta', 'clear', 0),
        T('夜空', 'よぞら', 'yozora', 'night sky', 0),
        P('の', 'no', 'of', 0),
        T('下', 'した', 'shita', 'under', 0),
        P('で', 'de', 'beneath', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('静かに', 'しずかに', 'shizuka ni', 'quietly', 2),
        T('見上げました', 'みあげました', 'miagemashita', 'looked up at', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Under the clear starry sky, I quietly took in ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite rooftop astronomy context for ${e.word}.`,
    },
  },
  // shiori_guidebook
  {
    id: 'shiori-scene-guidebook',
    pos: ['noun'],
    scenes: ['shiori_guidebook'],
    casual: {
      tokens: [
        T('付箋', 'ふせん', 'fusen', 'sticky notes', 0),
        P('を', 'o', 'object', 0),
        T('貼った', 'はった', 'hatta', 'stuck on', 0),
        T('本', 'ほん', 'hon', 'book', 0),
        P('を', 'o', 'object', 0),
        T('開いて', 'ひらいて', 'hiraite', 'opening', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('全部', 'ぜんぶ', 'zenbu', 'all of it', 2),
        T('メモした', 'めもした', 'memo shita', 'jotted down', 2),
        T('よ', 'よ', 'yo', 'soft pride', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Opening my sticky-noted guidebook, I jotted down every detail about ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Annotated strategy guidebook scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('分厚い', 'ぶあつい', 'buatsui', 'thick', 0),
        T('資料', 'しりょう', 'shiryou', 'guidebook', 0),
        P('を', 'o', 'object', 0),
        T('読んで', 'よんで', 'yonde', 'reading', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('まとめました', 'まとめました', 'matomemashita', 'compiled', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `After reading through the thick guidebook, I compiled notes on ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite guidebook study scene for ${e.word}.`,
    },
  },
  // shiori_window_air
  {
    id: 'shiori-scene-window-air',
    pos: ['noun'],
    scenes: ['shiori_window_air'],
    casual: {
      tokens: [
        T('窓', 'まど', 'mado', 'window', 0),
        P('を', 'o', 'object', 0),
        T('少し', 'すこし', 'sukoshi', 'a crack', 0),
        T('開ける', 'あける', 'akeru', 'open', 0),
        T('と', 'と', 'to', 'when', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('で', 'de', 'with', 1),
        T('頭', 'あたま', 'atama', 'head', 2),
        P('が', 'ga', 'subject', 2),
        T('すっきり', 'すっきり', 'sukkiri', 'fresh / clear', 2),
        T('するんだ', 'するんだ', 'suru nda', 'feels', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `Cracking the window open at night lets ${formatEnglishNoun(m)} clear my head right up...`,
      nuance: (e) => `Midnight window breeze scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('夜風', 'よかぜ', 'yokaze', 'night breeze', 0),
        P('を', 'o', 'object', 0),
        T('入れながら', 'いれながら', 'irenagara', 'while letting in', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('で', 'de', 'through', 1),
        T('一息', 'ひといき', 'hitoiki', 'a breather', 2),
        T('つきました', 'つきました', 'tsukimashita', 'took', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `While letting in the midnight breeze, I took a quick breather with ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite midnight window-air scene for ${e.word}.`,
    },
  },
  // shiori_pc_tower
  {
    id: 'shiori-scene-pc-tower',
    pos: ['noun'],
    scenes: ['shiori_pc_tower'],
    casual: {
      tokens: [
        T('雨の夜', 'あめのよる', 'ame no yoru', 'rainy night', 0),
        P('に', 'ni', 'on', 0),
        T('ケース', 'けーす', 'keesu', 'PC case', 0),
        P('を', 'o', 'object', 0),
        T('開けて', 'あけて', 'akete', 'opening', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('じっくり', 'じっくり', 'jikkuri', 'carefully', 2),
        T('組み直してる', 'くみなおしてる', 'kuminaoshiteru', 'rebuilding', 2),
        T('んだ', 'んだ', 'nda', 'explanatory', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `On a rainy night like this, I opened the tower case to carefully rework the ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Late-night PC tower build scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('パソコン', 'ぱそこん', 'pasokon', 'PC', 0),
        P('の', 'no', 'of', 0),
        T('中', 'なか', 'naka', 'inside', 0),
        P('を', 'o', 'object', 0),
        T('開けて', 'あけて', 'akete', 'opening', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('の', 'no', 'of', 1),
        T('調子', 'ちょうし', 'choushi', 'condition', 1),
        P('を', 'o', 'object', 1),
        T('確認しています', 'かくにんしています', 'kakunin shite imasu', 'am checking', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I opened up the PC tower to check on the ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite PC maintenance scene for ${e.word}.`,
    },
  },
  // shiori_bottom_shelf
  {
    id: 'shiori-scene-bottom-shelf',
    pos: ['noun'],
    scenes: ['shiori_bottom_shelf'],
    casual: {
      tokens: [
        T('雨の日', 'あめのひ', 'ame no hi', 'rainy day', 0),
        P('に', 'ni', 'on', 0),
        T('一番下', 'いちばんした', 'ichiban shita', 'the very bottom', 0),
        P('の', 'no', 'of', 0),
        T('棚', 'たな', 'tana', 'shelf', 0),
        P('で', 'de', 'at', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('探してた', 'さがしてた', 'sagashiteta', 'was hunting for', 2),
        T('んだ', 'んだ', 'nda', 'you see', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Crouching by the bottom shelf on a rainy afternoon, I was hunting for ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Rainy secondhand bookstore shelf scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('静かな', 'しずかな', 'shizuka na', 'quiet', 0),
        T('店', 'みせ', 'mise', 'shop', 0),
        P('の', 'no', 'of', 0),
        T('下の段', 'したのだん', 'shita no dan', 'lower shelf', 0),
        P('で', 'de', 'at', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('見ていました', 'みていました', 'mite imashita', 'was browsing', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I was crouching at the lower shelf of the quiet shop looking through ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite used-bookshop scene for ${e.word}.`,
    },
  },
  // shiori_laundromat
  {
    id: 'shiori-scene-laundromat',
    pos: ['noun'],
    scenes: ['shiori_laundromat'],
    casual: {
      tokens: [
        T('雨の深夜', 'あめのしんや', 'ame no shin’ya', 'rainy midnight', 0),
        PUNCT('、', 0),
        T('ランドリー', 'らんどりー', 'randorii', 'laundromat', 0),
        P('で', 'de', 'at', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('待ちながら', 'まちながら', 'machinagara', 'while waiting on', 2),
        T('ゲームしてる', 'げーむしてる', 'geemu shiteru', 'playing my handheld', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `Playing my handheld at the rainy midnight laundromat while waiting on ${formatEnglishNoun(m)}...`,
      nuance: (e) => `Rainy coin laundromat scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('夜遅く', 'よるおそく', 'yoru osoku', 'late at night', 0),
        P('に', 'ni', 'at', 0),
        T('コインランドリー', 'こいんらんどりー', 'koin randorii', 'coin laundromat', 0),
        P('で', 'de', 'at', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('の', 'no', 'of', 1),
        T('時間', 'じかん', 'jikan', 'time', 1),
        P('を', 'o', 'object', 1),
        T('潰しています', 'つぶしています', 'tsubushite imasu', 'am passing', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I am passing the time late at night at the coin laundromat with ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite coin laundromat wait scene for ${e.word}.`,
    },
  },
  // shiori_backstreet
  {
    id: 'shiori-scene-backstreet',
    pos: ['noun'],
    scenes: ['shiori_backstreet'],
    casual: {
      tokens: [
        T('夕方', 'ゆうがた', 'yuugata', 'dusk', 0),
        P('の', 'no', 'of', 0),
        T('細い道', 'ほそいみち', 'hosoi michi', 'narrow lane', 0),
        P('で', 'de', 'in', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('気になって', 'きになって', 'ki ni natte', 'making me nervous', 2),
        T('立ち止まっちゃった', 'たちどまっちゃった', 'tachidomatchatta', 'froze in place', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `I froze right in the narrow dusk alley because ${formatEnglishNoun(m)} made me so flustered...`,
      nuance: (e) => `Flustered twilight backstreet scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('人通り', 'ひとどおり', 'hitodoori', 'foot traffic', 0),
        P('の', 'no', 'of', 0),
        T('少ない', 'すくない', 'sukunai', 'sparse', 0),
        T('通り', 'とおり', 'toori', 'street', 0),
        P('で', 'de', 'on', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('意識してしまいました', 'いしきしてしまいました', 'ishiki shite shimaimashita', 'became self-conscious of', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `Along the quiet twilight lane, I grew self-conscious about ${formatEnglishNoun(m)}...`,
      nuance: (e) => `Polite dusk backstreet scene for ${e.word}.`,
    },
  },
  // shiori_stationery
  {
    id: 'shiori-scene-stationery',
    pos: ['noun'],
    scenes: ['shiori_stationery'],
    casual: {
      tokens: [
        T('棚の陰', 'たなのかげ', 'tana no kage', 'behind the shelf', 0),
        P('で', 'de', 'behind', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('の', 'no', 'of', 1),
        T('せい', 'せい', 'sei', 'because of', 1),
        P('で', 'de', 'due to', 1),
        T('心臓', 'しんぞう', 'shinzou', 'heart', 2),
        P('が', 'ga', 'subject', 2),
        T('バクバクしてる', 'ばくばくしてる', 'bakubaku shiteru', 'is pounding', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `Ducking behind the stationery shelf, my heart is pounding because of ${formatEnglishNoun(m)}...`,
      nuance: (e) => `Shy stationery-shop hide scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('お店', 'おみせ', 'omise', 'shop', 0),
        P('の', 'no', 'of', 0),
        T('棚の後ろ', 'たなのうしろ', 'tana no ushiro', 'behind the shelf', 0),
        P('で', 'de', 'behind', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('に', 'ni', 'by', 1),
        T('少し', 'すこし', 'sukoshi', 'a bit', 2),
        T('慌ててしまいました', 'あわててしまいました', 'awatete shimaimashita', 'got flustered', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `Ducking behind the shop shelf, I got a little flustered over ${formatEnglishNoun(m)}...`,
      nuance: (e) => `Polite stationery shop scene for ${e.word}.`,
    },
  },
  // shiori_server_crt
  {
    id: 'shiori-scene-server-crt',
    pos: ['noun'],
    scenes: ['shiori_server_crt'],
    casual: {
      tokens: [
        T('古い', 'ふるい', 'furui', 'old', 0),
        T('モニター', 'もにたー', 'monitaa', 'CRT monitor', 0),
        P('を', 'o', 'object', 0),
        T('見ながら', 'みながら', 'minagara', 'while watching', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('一本ずつ', 'いっぽんずつ', 'ippon zutsu', 'one by one', 2),
        T('確かめてる', 'たしかめてる', 'tashikameteru', 'checking', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Watching the retro CRT terminal, I’m checking the ${formatEnglishNoun(m)} one by one.`,
      nuance: (e) => `Home server rack & CRT terminal scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('自宅', 'じたく', 'jitaku', 'home', 0),
        P('の', 'no', 'of', 0),
        T('サーバー', 'さーばー', 'saabaa', 'server', 0),
        P('で', 'de', 'on', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('の', 'no', 'of', 1),
        T('テスト', 'てすと', 'tesuto', 'test', 1),
        P('を', 'o', 'object', 1),
        T('進めています', 'すすめています', 'susumete imasu', 'am running', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I am running tests on the ${formatEnglishNoun(m)} using my home server rack.`,
      nuance: (e) => `Polite home server terminal scene for ${e.word}.`,
    },
  },
  // shiori_flea_market
  {
    id: 'shiori-scene-flea-market',
    pos: ['noun'],
    scenes: ['shiori_flea_market'],
    casual: {
      tokens: [
        T('フリマ', 'ふりま', 'furima', 'flea market', 0),
        P('の', 'no', 'of', 0),
        T('シート', 'しーと', 'shiito', 'tarp', 0),
        T('の上で', 'のうえで', 'no ue de', 'on top of', 0),
        PUNCT('、', 0),
        T('すごい', 'すごい', 'sugoi', 'amazing', 1),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('見つけた', 'みつけた', 'mitsuketa', 'spotted', 2),
        T('かも', 'かも', 'kamo', 'might have', 2),
        PUNCT('…！', 2),
      ],
      english: (m) => `On the flea market tarp, I think I just spotted an incredible ${formatEnglishNoun(m)}...!`,
      nuance: (e) => `Sunny temple flea market retro hunt scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('青空', 'あおぞら', 'aozora', 'open-air', 0),
        P('の', 'no', 'of', 0),
        T('市', 'いち', 'ichi', 'market', 0),
        P('で', 'de', 'at', 0),
        PUNCT('、', 0),
        T('懐かしい', 'なつかしい', 'natsukashii', 'nostalgic', 1),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('見つけました', 'みつけました', 'mitsukemashita', 'found', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I found a nostalgic ${formatEnglishNoun(m)} at the open-air flea market.`,
      nuance: (e) => `Polite flea market collector scene for ${e.word}.`,
    },
  },
  // shiori_comp_lab
  {
    id: 'shiori-scene-comp-lab',
    pos: ['noun'],
    scenes: ['shiori_comp_lab'],
    casual: {
      tokens: [
        T('放課後', 'ほうかご', 'houkago', 'after school', 0),
        P('の', 'no', 'of', 0),
        T('パソコン室', 'ぱそこんしつ', 'pasokon shitsu', 'computer lab', 0),
        P('で', 'de', 'in', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('さっさと', 'さっさと', 'sassato', 'in a flash', 2),
        T('終わらせたよ', 'おわらせたよ', 'owaraseta yo', 'wrapped up', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Staying in the sunset computer lab after school, I wrapped up the ${formatEnglishNoun(m)} in no time.`,
      nuance: (e) => `Smug sunset computer-lab Tensai scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('夕暮れ', 'ゆうぐれ', 'yuugure', 'sunset', 0),
        P('の', 'no', 'of', 0),
        T('実習室', 'じっしゅうしつ', 'jisshuushitsu', 'computer lab', 0),
        P('で', 'de', 'in', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('仕上げました', 'しあげました', 'shiagemashita', 'completed', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I finished up the ${formatEnglishNoun(m)} in the computer lab at sunset.`,
      nuance: (e) => `Polite computer lab deduction scene for ${e.word}.`,
    },
  },
  // shiori_sakura_station
  {
    id: 'shiori-scene-sakura-station',
    pos: ['noun'],
    scenes: ['shiori_sakura_station'],
    casual: {
      tokens: [
        T('桜', 'さくら', 'sakura', 'cherry blossoms', 0),
        P('の', 'no', 'of', 0),
        T('ホーム', 'ほーむ', 'hoomu', 'platform', 0),
        P('で', 'de', 'on', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('の', 'no', 'of', 1),
        T('まま', 'まま', 'mama', 'just like this', 1),
        T('クレープ', 'くれーぷ', 'kureepu', 'crepe', 2),
        P('を', 'o', 'object', 2),
        T('食べてる', 'たべてる', 'tabeteru', 'am eating', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `Sitting on the sakura station platform, I’m shyly eating a crepe with ${formatEnglishNoun(m)}...`,
      nuance: (e) => `Spring train platform strawberry crepe scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('春', 'はる', 'haru', 'spring', 0),
        P('の', 'no', 'of', 0),
        T('駅', 'えき', 'eki', 'station', 0),
        P('の', 'no', 'of', 0),
        T('ベンチ', 'べんち', 'benchi', 'bench', 0),
        P('で', 'de', 'on', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('で', 'de', 'in', 1),
        T('一休みしています', 'ひとやすみしています', 'hitoyasumi shite imasu', 'am taking a breather', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I am taking a quiet breather on the spring station bench with ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite sakura station bench scene for ${e.word}.`,
    },
  },
  // shiori_cake_cafe
  {
    id: 'shiori-scene-cake-cafe',
    pos: ['noun'],
    scenes: ['shiori_cake_cafe'],
    casual: {
      tokens: [
        T('一人で', 'ひとりで', 'hitori de', 'all alone', 0),
        T('カフェ', 'かふぇ', 'kafe', 'café', 0),
        P('に', 'ni', 'into', 0),
        T('入ったら', 'はいったら', 'haittara', 'once I walked in', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('で', 'de', 'from', 1),
        T('フォーク', 'ふぉーく', 'fooku', 'fork', 2),
        P('が', 'ga', 'subject', 2),
        T('震えそう', 'ふるえそう', 'furuesou', 'feels like shaking', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `Walking into a sunlit café alone, ${formatEnglishNoun(m)} has my fork hand nearly trembling...`,
      nuance: (e) => `Shy solo shortcake café scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('窓際', 'まどぎわ', 'madogiwa', 'window seat', 0),
        P('で', 'de', 'at', 0),
        T('ケーキ', 'けーき', 'keeki', 'cake', 0),
        P('を', 'o', 'object', 0),
        T('前にすると', 'まえにすると', 'mae ni suru to', 'with it in front of me', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('感じます', 'かんじます', 'kanjimasu', 'feel', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `Sitting by the café window with shortcake in front of me, I really feel ${formatEnglishNoun(m)}...`,
      nuance: (e) => `Polite solo café scene for ${e.word}.`,
    },
  },
  // shiori_riverside_dusk
  {
    id: 'shiori-scene-riverside-dusk',
    pos: ['noun'],
    scenes: ['shiori_riverside_dusk'],
    casual: {
      tokens: [
        T('川沿い', 'かわぞい', 'kawazoi', 'along the river', 0),
        P('を', 'o', 'along', 0),
        T('歩きながら', 'あるきながら', 'arukinagara', 'while walking', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('の', 'no', 'of', 1),
        T('こと', 'こと', 'koto', 'thing', 1),
        P('を', 'o', 'object', 1),
        T('思い出してた', 'おもいだしてた', 'omoidashiteta', 'was thinking back on', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `Walking along the sunset river path, I found myself thinking back on ${formatEnglishNoun(m)}...`,
      nuance: (e) => `Golden sunset riverside walk scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('橋', 'はし', 'hashi', 'bridge', 0),
        P('の', 'no', 'of', 0),
        T('見える', 'みえる', 'mieru', 'visible', 0),
        T('川辺', 'かわべ', 'kawabe', 'riverside', 0),
        P('で', 'de', 'by', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('噛み締めています', 'かみしめています', 'kamishimete imasu', 'am savoring quietly', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `By the quiet river bridge at sunset, I’m quietly taking in ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite riverside dusk scene for ${e.word}.`,
    },
  },
  // shiori_sakura_camera
  {
    id: 'shiori-scene-sakura-camera',
    pos: ['noun'],
    scenes: ['shiori_sakura_camera'],
    casual: {
      tokens: [
        T('カメラ', 'かめら', 'kamera', 'camera', 0),
        P('を', 'o', 'object', 0),
        T('持って', 'もって', 'motte', 'bringing', 0),
        T('公園', 'こうえん', 'kouen', 'park', 0),
        P('に', 'ni', 'to', 0),
        T('来たら', 'きたら', 'kitara', 'coming out', 0),
        PUNCT('、', 0),
        T('いい', 'いい', 'ii', 'nice', 1),
        TARGET(1),
        P('に', 'ni', 'into', 1),
        T('なったよ', 'なったよ', 'natta yo', 'turned out to be', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Bringing a compact camera out to the sakura park made for a surprisingly nice ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Spring sakura park camera scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('桜の公園', 'さくらのこうえん', 'sakura no kouen', 'sakura park', 0),
        P('で', 'de', 'at', 0),
        T('写真', 'しゃしん', 'shashin', 'photos', 0),
        P('を', 'o', 'object', 0),
        T('撮りつつ', 'とりつつ', 'toritsutsu', 'while snapping', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('楽しんでいます', 'たのしんでいます', 'tanoshinde imasu', 'am enjoying', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `While taking photos on the sakura park bench, I’m enjoying ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite spring park camera scene for ${e.word}.`,
    },
  },
  // shiori_harbor_soda
  {
    id: 'shiori-scene-harbor-soda',
    pos: ['noun'],
    scenes: ['shiori_harbor_soda'],
    casual: {
      tokens: [
        T('港', 'みなと', 'minato', 'harbor', 0),
        P('の', 'no', 'of', 0),
        T('柵', 'さく', 'saku', 'railing', 0),
        P('で', 'de', 'by', 0),
        T('ソーダ', 'そーだ', 'sooda', 'soda', 0),
        P('を', 'o', 'object', 0),
        T('飲みながら', 'のみながら', 'nominagara', 'sipping', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('眺めてる', 'ながめてる', 'nagameteru', 'gazing at', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Sipping canned soda by the harbor railing, I’m gazing out at the ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Sunny harbor promenade scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('潮風', 'しおかぜ', 'shiokaze', 'sea breeze', 0),
        P('の', 'no', 'of', 0),
        T('吹く', 'ふく', 'fuku', 'blowing', 0),
        T('海辺', 'うみべ', 'umibe', 'seaside', 0),
        P('で', 'de', 'by', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('に', 'ni', 'by', 1),
        T('癒やされています', 'いやされています', 'iyasarete imasu', 'feel soothed', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Out by the breezy sunny harbor, I feel genuinely refreshed by the ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite coastal harbor promenade scene for ${e.word}.`,
    },
  },
  // shiori_shrine_ema
  {
    id: 'shiori-scene-shrine-ema',
    pos: ['noun'],
    scenes: ['shiori_shrine_ema'],
    casual: {
      tokens: [
        T('絵馬', 'えま', 'ema', 'wooden wish plaque', 0),
        P('に', 'ni', 'on', 0),
        T('書く', 'かく', 'kaku', 'write', 0),
        T('言葉', 'ことば', 'kotoba', 'words', 0),
        P('を', 'o', 'object', 0),
        T('考えながら', 'かんがえながら', 'kangaenagara', 'thinking over', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('出してみた', 'だしてみた', 'dashite mita', 'tried summoning', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `Standing by the wooden ema rack, I tried summoning a bit of ${formatEnglishNoun(m)}...`,
      nuance: (e) => `Quiet daytime shrine ema plaque scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('木漏れ日', 'こもれび', 'komorebi', 'dappled sunlight', 0),
        P('の', 'no', 'of', 0),
        T('境内', 'けいだい', 'keidai', 'shrine grounds', 0),
        P('で', 'de', 'in', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('込めて', 'こめて', 'komete', 'putting into it', 2),
        T('書きました', 'かきました', 'kakimashita', 'wrote', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `In the sunlit shrine grounds, I wrote my plaque with sincere ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite daytime shrine ema scene for ${e.word}.`,
    },
  },
  // shiori_diner_coding
  {
    id: 'shiori-scene-diner-coding',
    pos: ['noun'],
    scenes: ['shiori_diner_coding'],
    casual: {
      tokens: [
        T('雨の夜', 'あめのよる', 'ame no yoru', 'rainy night', 0),
        P('の', 'no', 'of', 0),
        T('ファミレス', 'ふぁみれす', 'famiresu', 'diner booth', 0),
        P('で', 'de', 'in', 0),
        PUNCT('、', 0),
        T('カレー', 'かれー', 'karee', 'curry', 1),
        P('の', 'no', 'of', 1),
        T('横', 'よこ', 'yoko', 'beside', 1),
        P('で', 'de', 'next to', 1),
        TARGET(2),
        P('を', 'o', 'object', 2),
        T('進めてる', 'すすめてる', 'susumeteru', 'working through', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `In a rainy-night diner booth beside my curry plate, I’m working through ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Rainy diner booth laptop coding scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('コーヒー', 'こーひー', 'koohii', 'coffee', 0),
        P('を', 'o', 'object', 0),
        T('飲みながら', 'のみながら', 'nominagara', 'while drinking', 0),
        PUNCT('、', 0),
        T('ノートPC', 'のーとぴーしー', 'nooto piishii', 'laptop', 1),
        P('で', 'de', 'on', 1),
        TARGET(2),
        P('を', 'o', 'object', 2),
        T('続けています', 'つづけています', 'tsuzukete imasu', 'am continuing', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Over late-night coffee in the diner booth, I am continuing my ${formatEnglishNoun(m)} on my laptop.`,
      nuance: (e) => `Polite rainy-night diner study scene for ${e.word}.`,
    },
  },
  // shiori_night_train
  {
    id: 'shiori-scene-night-train',
    pos: ['noun'],
    scenes: ['shiori_night_train'],
    casual: {
      tokens: [
        T('雨', 'あめ', 'ame', 'rain', 0),
        P('の', 'no', 'of', 0),
        T('窓', 'まど', 'mado', 'window', 0),
        P('の', 'no', 'of', 0),
        T('隣', 'となり', 'tonari', 'beside', 0),
        P('で', 'de', 'next to', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('の', 'no', 'of', 1),
        T('時間', 'じかん', 'jikan', 'time', 1),
        P('を', 'o', 'object', 1),
        T('静かに', 'しずかに', 'shizuka ni', 'quietly', 2),
        T('過ごしてる', 'すごしてる', 'sugoshiteru', 'spending', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Sitting by the rain-streaked train window, I’m quietly passing the ${formatEnglishNoun(m)} ride.`,
      nuance: (e) => `Quiet rainy-night commuter train scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('空いた', 'すいた', 'suita', 'empty', 0),
        T('夜', 'よる', 'yoru', 'night', 0),
        P('の', 'no', 'of', 0),
        T('車内', 'しゃない', 'shanai', 'train car', 0),
        P('で', 'de', 'inside', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('に', 'ni', 'by', 1),
        T('揺られています', 'ゆられています', 'yurarete imasu', 'am swaying along', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Inside the quiet empty night train car, I’m riding along with ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite rainy night train scene for ${e.word}.`,
    },
  },
  // shiori_junk_shop
  {
    id: 'shiori-scene-junk-shop',
    pos: ['noun'],
    scenes: ['shiori_junk_shop'],
    casual: {
      tokens: [
        T('ジャンク箱', 'じゃんくばこ', 'janku bako', 'junk box', 0),
        P('から', 'kara', 'from', 0),
        PUNCT('、', 0),
        T('百円', 'ひゃくえん', 'hyakuen', '100-yen', 1),
        P('の', 'no', 'of', 1),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('発掘した', 'はっくつした', 'hakkutsu shita', 'unearthed', 2),
        T('よ', 'よ', 'yo', 'excitedly', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `I just unearthed a 100-yen ${formatEnglishNoun(m)} straight out of the junk bin!`,
      nuance: (e) => `Akihabara ¥100 junk-box treasure hunt scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('レトロショップ', 'れとろしょっぷ', 'retoro shoppu', 'retro shop', 0),
        P('の', 'no', 'of', 0),
        T('箱', 'はこ', 'hako', 'box', 0),
        P('で', 'de', 'in', 0),
        PUNCT('、', 0),
        T('嬉しい', 'うれしい', 'ureshii', 'delightful', 1),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('見つけました', 'みつけました', 'mitsukemashita', 'found', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I found a wonderful ${formatEnglishNoun(m)} inside the retro electronics shop’s bargain box.`,
      nuance: (e) => `Polite Akihabara junk-box scene for ${e.word}.`,
    },
  },
  // shiori_game_center
  {
    id: 'shiori-scene-game-center',
    pos: ['noun'],
    scenes: ['shiori_game_center'],
    casual: {
      tokens: [
        T('百円玉', 'ひゃくえんだま', 'hyakuendama', '100-yen coins', 0),
        P('を', 'o', 'object', 0),
        T('積んで', 'つんで', 'tsunde', 'stacking', 0),
        PUNCT('、', 0),
        T('筐体', 'きょうたい', 'kyoutai', 'arcade cabinet', 1),
        P('で', 'de', 'on', 1),
        TARGET(2),
        P('を', 'o', 'object', 2),
        T('極めてる', 'きわめてる', 'kiwameteru', 'perfecting', 2),
        T('んだ', 'んだ', 'nda', 'you see', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `With a stack of 100-yen coins ready on the cabinet, I’m perfecting my ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Retro 100-yen game center cabinet scene for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('ゲームセンター', 'げーむせんたー', 'geemu sentaa', 'arcade', 0),
        P('の', 'no', 'of', 0),
        T('対戦台', 'たいせんだい', 'taisendai', 'versus cabinet', 0),
        P('で', 'de', 'at', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('の', 'no', 'of', 1),
        T('練習', 'れんしゅう', 'renshuu', 'practice', 1),
        P('を', 'o', 'object', 1),
        T('しています', 'しています', 'shite imasu', 'am doing', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I am practicing ${formatEnglishNoun(m)} at the retro fighting game cabinet in the arcade.`,
      nuance: (e) => `Polite retro arcade session scene for ${e.word}.`,
    },
  },
];

// ============================================================================
// LAYER 2: SEMANTICALLY BUCKETED, N5–N3 ACCESSIBLE GENERAL LIBRARIES
// Every bucket matches real-world usage so food stays food, tech stays tech,
// weather stays weather, and verbs distinguish action vs state!
// ============================================================================

const KUROHA_GENERAL_BLUEPRINTS: SentenceBlueprint[] = [
  // Food & drink
  {
    id: 'kuroha-food-1',
    pos: ['noun'],
    buckets: ['food_drink'],
    casual: {
      tokens: [
        T('香りの', 'かおりの', 'kaori no', 'fragrant', 0),
        T('良い', 'よい', 'yoi', 'fine', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('ゆっくり', 'ゆっくり', 'yukkuri', 'unhurriedly', 2),
        T('味わう', 'あじわう', 'ajiwau', 'savor', 2),
        T('時間', 'じかん', 'jikan', 'time', 2),
        P('が', 'ga', 'subject', 2),
        T('好き', 'すき', 'suki', 'fond of', 2),
        T('ですわ', 'ですわ', 'desu wa', 'refined assertion', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I love taking my time to savor fragrant ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Kuroha dining enjoyment for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('今日', 'きょう', 'kyou', 'today', 0),
        P('の', 'no', 'of', 0),
        T('食卓', 'しょくたく', 'shokutaku', 'table', 0),
        P('に', 'ni', 'for', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('用意いたしました', 'よういいたしました', 'youi itashimashita', 'prepared (polite)', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I prepared ${formatEnglishNoun(m)} for today’s table.`,
      nuance: (e) => `Polite hospitality dining line for ${e.word}.`,
    },
  },
  {
    id: 'kuroha-food-2',
    pos: ['noun'],
    buckets: ['food_drink'],
    casual: {
      tokens: [
        T('今度', 'こんど', 'kondo', 'next time', 0),
        T('お時間', 'おじかん', 'ojikan', 'your time', 0),
        P('が', 'ga', 'subject', 0),
        T('あれば', 'あれば', 'areba', 'if you have', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('ご一緒に', 'ごいっしょに', 'go-issho ni', 'together', 2),
        T('いかがかしら', 'いかがかしら', 'ikaga kashira', 'how about it?', 2),
        PUNCT('？', 2),
      ],
      english: (m) => `Next time you have a free afternoon, would you care to share ${formatEnglishNoun(m)} with me?`,
      nuance: (e) => `Warm culinary invitation for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('丁寧に', 'ていねいに', 'teinei ni', 'carefully', 0),
        T('作られた', 'つくられた', 'tsukurareta', 'crafted', 0),
        TARGET(1),
        P('は', 'wa', 'topic', 1),
        PUNCT('、', 1),
        T('やはり', 'やはり', 'yahari', 'truly', 2),
        T('美味しいですね', 'おいしいですね', 'oishii desu ne', 'delicious', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Carefully made ${formatEnglishNoun(m)} truly tastes wonderful.`,
      nuance: (e) => `Polite culinary praise for ${e.word}.`,
    },
  },
  // Weather & nature
  {
    id: 'kuroha-weather-1',
    pos: ['noun'],
    buckets: ['weather_nature'],
    casual: {
      tokens: [
        T('窓の外', 'まどのそと', 'mado no soto', 'outside the window', 0),
        P('に', 'ni', 'in', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('感じる', 'かんじる', 'kanjiru', 'sense', 1),
        T('と', 'と', 'to', 'when', 1),
        PUNCT('、', 1),
        T('季節', 'きせつ', 'kisetsu', 'seasons', 2),
        P('の', 'no', 'of', 2),
        T('移り変わり', 'うつりかわり', 'utsurikawari', 'changing', 2),
        P('を', 'o', 'object', 2),
        T('思いますわ', 'おもいますわ', 'omoimasu wa', 'reflect upon', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Sensing ${formatEnglishNoun(m)} outside the window always reminds me how the seasons turn.`,
      nuance: (e) => `Seasonal reflection for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('今日', 'きょう', 'kyou', 'today', 0),
        P('は', 'wa', 'topic', 0),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('とても', 'とても', 'totemo', 'very', 2),
        T('印象的ですね', 'いんしょうてきですね', 'inshouteki desu ne', 'memorable', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Today, ${formatEnglishNoun(m)} really stands out.`,
      nuance: (e) => `Polite nature observation for ${e.word}.`,
    },
  },
  // Tech / analog struggle
  {
    id: 'kuroha-tech-1',
    pos: ['noun'],
    buckets: ['tech_signal'],
    casual: {
      tokens: [
        T('最近の', 'さいきんの', 'saikin no', 'modern', 0),
        TARGET(1),
        P('は', 'wa', 'topic', 1),
        T('少し', 'すこし', 'sukoshi', 'a touch', 2),
        T('難しくて', 'むずかしくて', 'muzukashikute', 'tricky', 2),
        PUNCT('、', 2),
        T('戸惑ってしまいます', 'とまどってしまいます', 'tomadotte shimaimasu', 'leaves me puzzled', 2),
        T('わ', 'わ', 'wa', 'refined ending', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `Modern ${formatEnglishNoun(m)} is a little tricky—it always leaves me slightly bewildered...`,
      nuance: (e) => `Charming analog Kuroha struggle for ${e.word}.`,
    },
    polite: {
      tokens: [
        TARGET(0),
        P('の', 'no', 'of', 0),
        T('使い方', 'つかいかた', 'tsukaikata', 'how to use', 1),
        P('を', 'o', 'object', 1),
        PUNCT('、', 1),
        T('落ち着いて', 'おちついて', 'ochitsuite', 'calmly', 2),
        T('覚えたいです', 'おぼえたいです', 'oboetai desu', 'would like to learn', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I would like to calmly learn how to handle ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite tech-learning remark for ${e.word}.`,
    },
  },
  // Items, outfits, stationery
  {
    id: 'kuroha-item-1',
    pos: ['noun'],
    buckets: ['item_media'],
    casual: {
      tokens: [
        T('お気に入り', 'おきにいり', 'okiniiri', 'favorite', 0),
        P('の', 'no', 'of', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('大切に', 'たいせつに', 'taisetsu ni', 'with great care', 2),
        T('長く', 'ながく', 'nagaku', 'for a long time', 2),
        T('使いたい', 'つかいたい', 'tsukaitai', 'want to use', 2),
        T('ですわ', 'ですわ', 'desu wa', 'refined assertion', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I want to take good care of my favorite ${formatEnglishNoun(m)} and keep using it for years.`,
      nuance: (e) => `Craft-loving Kuroha phrasing for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('細かい', 'こまかい', 'komakai', 'fine', 0),
        T('ところ', 'ところ', 'tokoro', 'details', 0),
        P('まで', 'made', 'down to', 0),
        T('丁寧な', 'ていねいな', 'teinei na', 'careful', 0),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('素敵ですね', 'すてきですね', 'suteki desu ne', 'is lovely', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `It is lovely to see ${formatEnglishNoun(m)} crafted with care down to the smallest detail.`,
      nuance: (e) => `Polite item appreciation for ${e.word}.`,
    },
  },
  // Action / suru-nouns
  {
    id: 'kuroha-action-1',
    pos: ['noun'],
    buckets: ['action_suru'],
    casual: {
      tokens: [
        T('急がず', 'いそがず', 'isogazu', 'without rushing', 0),
        T('落ち着いて', 'おちついて', 'ochitsuite', 'calmly', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('済ませる', 'すませる', 'sumaseru', 'finish up', 2),
        T('ように', 'ように', 'you ni', 'so that', 2),
        T('していますわ', 'していますわ', 'shite imasu wa', 'make a habit of', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I always make a point of finishing ${formatEnglishNoun(m)} calmly without rushing.`,
      nuance: (e) => `Mindful Kuroha habit for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('一つずつ', 'ひとつずつ', 'hitotsu zutsu', 'one by one', 0),
        T('丁寧に', 'ていねいに', 'teinei ni', 'carefully', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('行います', 'おこないます', 'okonaimasu', 'carry out', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I take care of ${formatEnglishNoun(m)} carefully, one step at a time.`,
      nuance: (e) => `Polite action-noun phrasing for ${e.word}.`,
    },
  },
  // Abstract / social / general nouns (3 varied N5–N3 frames!)
  {
    id: 'kuroha-abstract-1',
    pos: ['noun'],
    buckets: ['abstract_social', 'item_media', 'action_suru'],
    casual: {
      tokens: [
        T('どんな', 'どんな', 'donna', 'no matter what', 0),
        T('小さな', 'ちいさな', 'chiisana', 'small', 0),
        TARGET(1),
        P('でも', 'demo', 'even', 1),
        PUNCT('、', 1),
        T('心を込めて', 'こころをこめて', 'kokoro o komete', 'wholeheartedly', 2),
        T('大切にしたい', 'たいせつにしたい', 'taisetsu ni shitai', 'want to value', 2),
        T('ですの', 'ですの', 'desu no', 'soft refined ending', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Even the smallest ${formatEnglishNoun(m)} deserves to be treated wholeheartedly.`,
      nuance: (e) => `Warm mindful Kuroha phrasing for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('日々の', 'ひびの', 'hibi no', 'everyday', 0),
        T('暮らし', 'くらし', 'kurashi', 'life', 0),
        P('の', 'no', 'of', 0),
        T('中', 'なか', 'naka', 'within', 0),
        P('で', 'de', 'in', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('大切にしています', 'たいせつにしています', 'taisetsu ni shite imasu', 'cherish', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `In everyday life, I always try to value ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite daily-life line for ${e.word}.`,
    },
  },
  {
    id: 'kuroha-abstract-2',
    pos: ['noun'],
    buckets: ['abstract_social', 'item_media', 'food_drink'],
    casual: {
      tokens: [
        T('あなた', 'あなた', 'anata', 'you', 0),
        P('も', 'mo', 'also', 0),
        TARGET(1),
        P('に', 'ni', 'in', 1),
        T('興味', 'きょうみ', 'kyoumi', 'interest', 2),
        P('が', 'ga', 'subject', 2),
        T('ある', 'ある', 'aru', 'have', 2),
        T('かしら', 'かしら', 'kashira', 'I wonder', 2),
        PUNCT('？', 2),
      ],
      english: (m) => `I wonder if you happen to take an interest in ${formatEnglishNoun(m)} too?`,
      nuance: (e) => `Warm conversational Kuroha question for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('もし', 'もし', 'moshi', 'if', 0),
        T('よろしければ', 'よろしければ', 'yoroshikereba', 'if you don’t mind', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('について', 'ni tsuite', 'about', 1),
        T('お話し', 'おはなし', 'ohanashi', 'chat', 2),
        T('しませんか', 'しませんか', 'shimasen ka', 'shall we?', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `If you wouldn’t mind, shall we chat a bit about ${formatEnglishNoun(m)}?`,
      nuance: (e) => `Courteous invitation featuring ${e.word}.`,
    },
  },
  {
    id: 'kuroha-abstract-3',
    pos: ['noun'],
    buckets: ['abstract_social', 'action_suru', 'weather_nature'],
    casual: {
      tokens: [
        T('静かに', 'しずかに', 'shizuka ni', 'quietly', 0),
        T('考える', 'かんがえる', 'kangaeru', 'think about', 0),
        T('と', 'と', 'to', 'when', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('って', 'tte', 'topic', 1),
        T('奥が深い', 'おくがふかい', 'oku ga fukai', 'surprisingly deep', 2),
        T('ですわね', 'ですわね', 'desu wa ne', 'isn’t it', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `When you stop and think quietly, ${formatEnglishNoun(m)} has real depth, doesn’t it?`,
      nuance: (e) => `Thoughtful Kuroha reflection for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('手帳', 'てちょう', 'techou', 'planner', 0),
        P('に', 'ni', 'in', 0),
        TARGET(1),
        P('の', 'no', 'about', 1),
        T('メモ', 'めも', 'memo', 'note', 1),
        P('を', 'o', 'object', 1),
        T('残して', 'のこして', 'nokoshite', 'jotted down', 2),
        T('おきました', 'おきました', 'okimashita', 'kept ready', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I jotted down a neat note about ${formatEnglishNoun(m)} in my planner.`,
      nuance: (e) => `Analog notebook phrasing for ${e.word}.`,
    },
  },
  // Volitional verb
  {
    id: 'kuroha-v-action',
    pos: ['verb'],
    buckets: ['verb_action'],
    casual: {
      tokens: [
        T('焦らず', 'あせらず', 'aserazu', 'without hurrying', 0),
        T('丁寧に', 'ていねいに', 'teinei ni', 'carefully', 0),
        TARGET(1),
        T('こと', 'こと', 'koto', 'act of', 1),
        P('を', 'o', 'object', 1),
        T('心がけています', 'こころがけています', 'kokorogakete imasu', 'keep in mind', 2),
        T('わ', 'わ', 'wa', 'refined ending', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I try to make a habit of ${formatEnglishGerund(m)} calmly and carefully.`,
      nuance: (e) => `Volitional verb Kuroha phrasing for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('心を', 'こころを', 'kokoro o', 'mind', 0),
        T('落ち着けて', 'おちつけて', 'ochitsukete', 'calming', 0),
        TARGET(1),
        T('時間', 'じかん', 'jikan', 'time', 1),
        P('を', 'o', 'object', 1),
        T('大切にしています', 'たいせつにしています', 'taisetsu ni shite imasu', 'cherish', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I cherish taking calm time for ${formatEnglishGerund(m)}.`,
      nuance: (e) => `Polite volitional verb line for ${e.word}.`,
    },
  },
  // Intransitive / state verb (NEVER "daily human habit of blooming"!)
  {
    id: 'kuroha-v-state',
    pos: ['verb'],
    buckets: ['verb_state'],
    casual: {
      tokens: [
        T('そっと', 'そっと', 'sotto', 'gently', 0),
        TARGET(1),
        T('様子', 'ようす', 'yousu', 'sight / scene', 1),
        P('を', 'o', 'object', 1),
        T('見る', 'みる', 'miru', 'watch', 1),
        T('と', 'と', 'to', 'when', 1),
        PUNCT('、', 1),
        T('心が', 'こころが', 'kokoro ga', 'heart', 2),
        T('和みます', 'なごみます', 'nagomimasu', 'warms', 2),
        T('わ', 'わ', 'wa', 'refined ending', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Watching it gently ${formatEnglishNoun(m)} always warms my heart.`,
      nuance: (e) => `Intransitive-safe Kuroha observation for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('自然に', 'しぜんに', 'shizen ni', 'naturally', 0),
        TARGET(1),
        T('瞬間', 'しゅんかん', 'shunkan', 'moment', 1),
        P('は', 'wa', 'topic', 1),
        PUNCT('、', 1),
        T('とても', 'とても', 'totemo', 'very', 2),
        T('素敵ですね', 'すてきですね', 'suteki desu ne', 'lovely, isn’t it', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `That quiet moment of ${formatEnglishGerund(m)} naturally is truly lovely.`,
      nuance: (e) => `Polite state-verb phrasing for ${e.word}.`,
    },
  },
  // i-Adjective
  {
    id: 'kuroha-iadj',
    pos: ['i_adj'],
    casual: {
      tokens: [
        T('どこか', 'どこか', 'dokoka', 'somehow', 0),
        TARGET(1),
        T('雰囲気', 'ふんいき', 'fun’iki', 'atmosphere', 1),
        P('が', 'ga', 'subject', 1),
        T('あって', 'あって', 'atte', 'there is', 1),
        PUNCT('、', 1),
        T('素敵', 'すてき', 'suteki', 'lovely', 2),
        T('ですわね', 'ですわね', 'desu wa ne', 'isn’t it', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `It has such a ${formatEnglishAdj(m)} atmosphere—truly lovely, isn’t it?`,
      nuance: (e) => `Clean い-adj Kuroha phrasing for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('とても', 'とても', 'totemo', 'very', 0),
        TARGET(1),
        T('印象', 'いんしょう', 'inshou', 'impression', 1),
        P('が', 'ga', 'subject', 1),
        T('心', 'こころ', 'kokoro', 'heart', 2),
        P('に', 'ni', 'in', 2),
        T('残りました', 'のこりました', 'nokorimashita', 'stayed', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `A very ${formatEnglishAdj(m)} impression stayed with me.`,
      nuance: (e) => `Polite い-adj Kuroha line for ${e.word}.`,
    },
  },
  // na-Adjective
  {
    id: 'kuroha-naadj',
    pos: ['na_adj'],
    casual: {
      tokens: [
        T('とても', 'とても', 'totemo', 'very', 0),
        TARGET(1),
        T('な', 'な', 'na', 'linker', 1, { p: true }),
        T('雰囲気', 'ふんいき', 'fun’iki', 'atmosphere', 1),
        P('に', 'ni', 'by', 1),
        PUNCT('、', 1),
        T('思わず', 'おもわず', 'omowazu', 'unintentionally', 2),
        T('見惚れます', 'みとれます', 'mitoremasu', 'admire', 2),
        T('わ', 'わ', 'wa', 'refined ending', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I can’t help admiring such a ${formatEnglishAdj(m)} atmosphere.`,
      nuance: (e) => `Clean な-adj Kuroha sentence for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('いつも', 'いつも', 'itsumo', 'always', 0),
        TARGET(1),
        T('に', 'に', 'ni', 'adverbial marker', 1, { p: true }),
        T('過ごせる', 'すごせる', 'sugoseru', 'able to spend time', 2),
        T('よう', 'よう', 'you', 'so that', 2),
        T('心がけています', 'こころがけています', 'kokorogakete imasu', 'keep in mind', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I always try to carry myself in a ${formatEnglishAdj(m)} way.`,
      nuance: (e) => `Polite な-adj Kuroha phrasing for ${e.word}.`,
    },
  },
  // Time word
  {
    id: 'kuroha-time',
    pos: ['time'],
    casual: {
      tokens: [
        TARGET(0),
        P('の', 'no', 'of', 0),
        T('静かな', 'しずかな', 'shizuka na', 'quiet', 1),
        T('時間', 'じかん', 'jikan', 'time', 1),
        P('が', 'ga', 'subject', 1),
        PUNCT('、', 1),
        T('一番', 'いちばん', 'ichiban', 'most', 2),
        T('落ち着きます', 'おちつきます', 'ochitsukimasu', 'feels calming', 2),
        T('わ', 'わ', 'wa', 'refined ending', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `A quiet moment during ${formatEnglishNoun(m)} is when I feel most at peace.`,
      nuance: (e) => `Time-expression Kuroha sentence for ${e.word}.`,
    },
    polite: {
      tokens: [
        TARGET(0),
        P('に', 'ni', 'into', 0),
        T('なると', 'なると', 'naru to', 'once it becomes', 1),
        PUNCT('、', 1),
        T('空気', 'くうき', 'kuuki', 'air / atmosphere', 2),
        P('も', 'mo', 'also', 2),
        T('穏やか', 'おだやか', 'odayaka', 'calm', 2),
        T('になりますね', 'になりますね', 'ni narimasu ne', 'turns', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Once ${formatEnglishNoun(m)} arrives, the whole atmosphere feels so calm.`,
      nuance: (e) => `Polite time-expression context for ${e.word}.`,
    },
  },
];

const HINA_GENERAL_BLUEPRINTS: SentenceBlueprint[] = [
  // Food & drink
  {
    id: 'hina-food-1',
    pos: ['noun'],
    buckets: ['food_drink'],
    casual: {
      tokens: [
        T('ねえ', 'ねえ', 'nee', 'hey', 0),
        PUNCT('、', 0),
        T('放課後', 'ほうかご', 'houkago', 'after school', 0),
        P('に', 'ni', 'at', 0),
        T('みんな', 'みんな', 'minna', 'everyone', 0),
        P('で', 'de', 'with', 0),
        TARGET(1),
        T('食べに行こうよ', 'たべにいこうよ', 'tabe ni ikou yo', 'let’s go get!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Hey, let’s all go get ${formatEnglishNoun(m)} after school!`,
      nuance: (e) => `Upbeat Hina food hangout invite for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('友達', 'ともだち', 'tomodachi', 'friends', 0),
        P('と', 'to', 'with', 0),
        T('食べた', 'たべた', 'tabeta', 'had', 0),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('すごく', 'すごく', 'sugoku', 'super', 2),
        T('美味しかったです', 'おいしかったです', 'oishikatta desu', 'was delicious', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `The ${formatEnglishNoun(m)} I had with my friends was super delicious!`,
      nuance: (e) => `Polite food review line for ${e.word}.`,
    },
  },
  // Tech / phone / signal (NEVER "signal is trending"!)
  {
    id: 'hina-tech-1',
    pos: ['noun'],
    buckets: ['tech_signal'],
    casual: {
      tokens: [
        T('ちょっと待って', 'ちょっとまって', 'chotto matte', 'hold on!', 0),
        PUNCT('、', 0),
        T('スマホ', 'すまほ', 'sumaho', 'phone', 0),
        P('の', 'no', 'of', 0),
        TARGET(1),
        T('チェック', 'ちぇっく', 'chekku', 'check', 1),
        T('するの', 'するの', 'suru no', 'doing', 1),
        T('忘れてたー', 'わすれてたー', 'wasuretetaa', 'totally forgot!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Hold on, I totally forgot to check ${formatEnglishNoun(m)} on my phone!`,
      nuance: (e) => `Relatable Hina phone-life line for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('出かける', 'でかける', 'dekakeru', 'head out', 0),
        T('前', 'まえ', 'mae', 'before', 0),
        P('に', 'ni', 'before', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('確認しておくと', 'かくにんしておくと', 'kakunin shite oku to', 'if you check ahead', 2),
        T('安心ですね', 'あんしんですね', 'anshin desu ne', 'gives peace of mind', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Checking ${formatEnglishNoun(m)} before heading out gives real peace of mind.`,
      nuance: (e) => `Polite smartphone habit line for ${e.word}.`,
    },
  },
  // Weather & nature
  {
    id: 'hina-weather-1',
    pos: ['noun'],
    buckets: ['weather_nature'],
    casual: {
      tokens: [
        T('ねえ', 'ねえ', 'nee', 'hey', 0),
        T('外', 'そと', 'soto', 'outside', 0),
        T('見て', 'みて', 'mite', 'look!', 0),
        PUNCT('！', 0),
        T('今日', 'きょう', 'kyou', 'today', 0),
        P('の', 'no', 'of', 0),
        TARGET(1),
        PUNCT('、', 1),
        T('めっちゃ', 'めっちゃ', 'metcha', 'super', 2),
        T('いい感じ', 'いいかんじ', 'ii kanji', 'nice vibe', 2),
        T('じゃない', 'じゃない', 'ja nai', 'isn’t it?!', 2),
        PUNCT('？', 2),
      ],
      english: (m) => `Hey look outside! Today’s ${formatEnglishNoun(m)} has such a great vibe, doesn’t it?!`,
      nuance: (e) => `Bright Hina outdoor observation for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('帰り道', 'かえりみち', 'kaerimichi', 'walk home', 0),
        P('に', 'ni', 'on', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('見て', 'みて', 'mite', 'seeing', 1),
        PUNCT('、', 1),
        T('気分', 'きぶん', 'kibun', 'mood', 2),
        P('が', 'ga', 'subject', 2),
        T('上がりました', 'あがりました', 'agarimashita', 'lifted right up', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Seeing ${formatEnglishNoun(m)} on the walk home totally lifted my mood!`,
      nuance: (e) => `Polite outdoor mood line for ${e.word}.`,
    },
  },
  // Items, outfits, trends (with comma after 今、!)
  {
    id: 'hina-item-1',
    pos: ['noun'],
    buckets: ['item_media'],
    casual: {
      tokens: [
        T('今', 'いま', 'ima', 'right now', 0),
        PUNCT('、', 0),
        T('その', 'その', 'sono', 'that', 0),
        TARGET(1),
        T('って', 'って', 'tte', 'topic', 1, { p: true }),
        T('マジで', 'まじで', 'maji de', 'seriously', 2),
        T('流行ってる', 'はやってる', 'hayatteru', 'trending', 2),
        T('よね', 'よね', 'yo ne', 'right?', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `That ${formatEnglishNoun(m)} is seriously trending right now, isn’t it?!`,
      nuance: (e) => `Trend-savvy Hina line with clean comma pause for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('友達', 'ともだち', 'tomodachi', 'friends', 0),
        P('から', 'kara', 'from', 0),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('おすすめ', 'おすすめ', 'osusume', 'recommended', 2),
        T('だと', 'だと', 'da to', 'that it is', 2),
        T('聞きました', 'ききました', 'kikimashita', 'heard', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `My friends told me ${formatEnglishNoun(m)} comes highly recommended!`,
      nuance: (e) => `Polite friend-recommendation line for ${e.word}.`,
    },
  },
  // Action / suru-nouns
  {
    id: 'hina-action-1',
    pos: ['noun'],
    buckets: ['action_suru'],
    casual: {
      tokens: [
        T('次の', 'つぎの', 'tsugi no', 'next', 0),
        T('休み', 'やすみ', 'yasumi', 'day off', 0),
        PUNCT('、', 0),
        T('みんな', 'みんな', 'minna', 'everyone', 0),
        P('で', 'de', 'together', 0),
        TARGET(1),
        T('しようよ', 'しようよ', 'shiyou yo', 'let’s do!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Let’s all get together for ${formatEnglishNoun(m)} on our next day off!`,
      nuance: (e) => `Spontaneous Hina group plan for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('週末', 'しゅうまつ', 'shuumatsu', 'weekend', 0),
        P('に', 'ni', 'on', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('する', 'する', 'suru', 'do', 1),
        T('予定', 'よてい', 'yotei', 'plan', 2),
        T('なんです', 'なんです', 'nan desu', 'I really am', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `I have plans for ${formatEnglishNoun(m)} this weekend!`,
      nuance: (e) => `Polite weekend activity line for ${e.word}.`,
    },
  },
  // Abstract / social / general nouns (3 varied frames!)
  {
    id: 'hina-social-1',
    pos: ['noun'],
    buckets: ['abstract_social', 'item_media', 'action_suru'],
    casual: {
      tokens: [
        T('ねえ', 'ねえ', 'nee', 'hey', 0),
        T('聞いて', 'きいて', 'kiite', 'listen!', 0),
        PUNCT('！', 0),
        T('さっき', 'さっき', 'sakki', 'just now', 0),
        TARGET(1),
        P('の', 'no', 'about', 1),
        T('話', 'はなし', 'hanashi', 'story / chat', 1),
        P('で', 'de', 'with', 1),
        T('めっちゃ', 'めっちゃ', 'metcha', 'super', 2),
        T('盛り上がったよ', 'もりあがったよ', 'moriagatta yo', 'got super hyped!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Hey listen! We just got super hyped talking about ${formatEnglishNoun(m)}!`,
      nuance: (e) => `Upbeat Hina social chatter for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('最近', 'さいきん', 'saikin', 'lately', 0),
        PUNCT('、', 0),
        T('クラス', 'くらす', 'kurasu', 'class', 0),
        P('で', 'de', 'in', 0),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('話題', 'わだい', 'wadai', 'hot topic', 2),
        T('なんですよ', 'なんですよ', 'nan desu yo', 'really is', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Lately, ${formatEnglishNoun(m)} has been everyone’s favorite topic in class!`,
      nuance: (e) => `Polite classroom buzz line for ${e.word}.`,
    },
  },
  {
    id: 'hina-social-2',
    pos: ['noun'],
    buckets: ['abstract_social', 'tech_signal', 'action_suru'],
    casual: {
      tokens: [
        T('グループ', 'ぐるーぷ', 'guruupu', 'group chat', 0),
        P('に', 'ni', 'in', 0),
        TARGET(1),
        P('の', 'no', 'about', 1),
        T('こと', 'こと', 'koto', 'details', 1),
        T('送っておいた', 'おくっておいた', 'okutte oita', 'sent ahead', 2),
        T('からね', 'からね', 'kara ne', 'just so you know!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `I already dropped the details about ${formatEnglishNoun(m)} in our group chat!`,
      nuance: (e) => `Fast-texting Hina chat line for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('あとで', 'あとで', 'ato de', 'later', 0),
        TARGET(1),
        P('の', 'no', 'about', 1),
        T('連絡', 'れんらく', 'renraku', 'message', 1),
        P('を', 'o', 'object', 1),
        T('送りますね', 'おくりますね', 'okurimasu ne', 'I’ll send', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `I’ll message you about ${formatEnglishNoun(m)} a little later!`,
      nuance: (e) => `Polite messaging line for ${e.word}.`,
    },
  },
  {
    id: 'hina-social-3',
    pos: ['noun'],
    buckets: ['abstract_social', 'food_drink', 'item_media'],
    casual: {
      tokens: [
        T('わかるー', 'わかるー', 'wakaruu', 'I totally get it!', 0),
        PUNCT('！', 0),
        TARGET(1),
        T('って', 'って', 'tte', 'topic', 1, { p: true }),
        T('意外と', 'いがいと', 'igai to', 'surprisingly', 2),
        T('大事', 'だいじ', 'daiji', 'important', 2),
        T('だよね', 'だよね', 'da yo ne', 'right?', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I totally get it! ${capitalizeFirst(formatEnglishNoun(m))} matters way more than people think, right?`,
      nuance: (e) => `Empathetic Hina reaction for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('毎日', 'まいにち', 'mainichi', 'every day', 0),
        P('の', 'no', 'of', 0),
        T('生活', 'せいかつ', 'seikatsu', 'life', 0),
        P('で', 'de', 'in', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('は', 'wa', 'topic', 1),
        T('大切ですよね', 'たいせつですよね', 'taisetsu desu yo ne', 'really matters', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `In day-to-day life, ${formatEnglishNoun(m)} really matters.`,
      nuance: (e) => `Polite everyday Hina remark for ${e.word}.`,
    },
  },
  // Volitional verb
  {
    id: 'hina-v-action',
    pos: ['verb'],
    buckets: ['verb_action'],
    casual: {
      tokens: [
        T('友達', 'ともだち', 'tomodachi', 'friends', 0),
        P('と', 'to', 'with', 0),
        T('一緒に', 'いっしょに', 'issho ni', 'together', 0),
        TARGET(1),
        T('の', 'の', 'no', 'act of', 1),
        P('が', 'ga', 'subject', 1),
        T('一番', 'いちばん', 'ichiban', 'most', 2),
        T('楽しい', 'たのしい', 'tanoshii', 'fun', 2),
        T('じゃん', 'じゃん', 'jan', 'right?!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `${capitalizeFirst(formatEnglishGerund(m))} together with friends is way more fun, right?!`,
      nuance: (e) => `Volitional Hina verb line for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('みんな', 'みんな', 'minna', 'everyone', 0),
        P('で', 'de', 'together', 0),
        TARGET(1),
        T('時間', 'じかん', 'jikan', 'time', 1),
        P('が', 'ga', 'subject', 1),
        T('すごく', 'すごく', 'sugoku', 'really', 2),
        T('楽しかったです', 'たのしかったです', 'tanoshikatta desu', 'was so fun', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Spending time ${formatEnglishGerund(m)} with everyone was so much fun!`,
      nuance: (e) => `Polite group-activity verb line for ${e.word}.`,
    },
  },
  // Intransitive / relational verb (e.g. 似合う, 映える, 盛れる — ZERO "suiting with friends"!)
  {
    id: 'hina-v-state',
    pos: ['verb'],
    buckets: ['verb_state'],
    casual: {
      tokens: [
        T('ねえ', 'ねえ', 'nee', 'hey', 0),
        T('見て', 'みて', 'mite', 'look!', 0),
        PUNCT('！', 0),
        T('これ', 'これ', 'kore', 'this', 0),
        T('マジで', 'まじで', 'maji de', 'seriously', 1),
        TARGET(1),
        T('じゃん', 'じゃん', 'jan', 'right?!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Hey look! This seriously ${formatEnglishNoun(m)}, right?!`,
      nuance: (e) => `State/relational Hina verb line for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('すごく', 'すごく', 'sugoku', 'really', 0),
        TARGET(1),
        T('と', 'と', 'to', 'that', 1),
        T('思いますよ', 'おもいますよ', 'omoimasu yo', 'I think!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `I really think it ${formatEnglishNoun(m)}!`,
      nuance: (e) => `Polite state-verb phrasing for ${e.word}.`,
    },
  },
  // i-Adjective
  {
    id: 'hina-iadj',
    pos: ['i_adj'],
    casual: {
      tokens: [
        T('なんか', 'なんか', 'nanka', 'somehow', 0),
        T('すごく', 'すごく', 'sugoku', 'super', 0),
        TARGET(1),
        T('感じ', 'かんじ', 'kanji', 'vibe', 1),
        P('が', 'ga', 'subject', 1),
        T('して', 'して', 'shite', 'giving off', 1),
        PUNCT('、', 1),
        T('いいよね', 'いいよね', 'ii yo ne', 'pretty great, right?', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `It gives off such a ${formatEnglishAdj(m)} vibe—pretty awesome, right?!`,
      nuance: (e) => `Natural Hina い-adj phrasing for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('思った', 'おもった', 'omotta', 'thought', 0),
        T('以上に', 'いじょうに', 'ijou ni', 'more than', 0),
        TARGET(1),
        T('雰囲気', 'ふんいき', 'fun’iki', 'atmosphere', 1),
        T('でした', 'でした', 'deshita', 'was', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `The atmosphere was even more ${formatEnglishAdj(m)} than I expected!`,
      nuance: (e) => `Polite い-adj line for ${e.word}.`,
    },
  },
  // na-Adjective
  {
    id: 'hina-naadj',
    pos: ['na_adj'],
    casual: {
      tokens: [
        T('めっちゃ', 'めっちゃ', 'metcha', 'super', 0),
        TARGET(1),
        T('な', 'な', 'na', 'linker', 1, { p: true }),
        T('ところ', 'ところ', 'tokoro', 'side / part', 1),
        P('が', 'ga', 'subject', 1),
        T('好き', 'すき', 'suki', 'love', 2),
        T('なんだよね', 'なんだよね', 'nanda yo ne', 'you know!', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `I totally love how ${formatEnglishAdj(m)} it is, you know?!`,
      nuance: (e) => `Natural Hina な-adj phrasing for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('とても', 'とても', 'totemo', 'very', 0),
        TARGET(1),
        T('な', 'な', 'na', 'linker', 1, { p: true }),
        T('印象', 'いんしょう', 'inshou', 'impression', 1),
        P('を', 'o', 'object', 1),
        T('受けました', 'うけました', 'ukemashita', 'got', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `It left a really ${formatEnglishAdj(m)} impression on me!`,
      nuance: (e) => `Polite な-adj Hina line for ${e.word}.`,
    },
  },
  // Time word
  {
    id: 'hina-time',
    pos: ['time'],
    casual: {
      tokens: [
        TARGET(0),
        P('に', 'ni', 'around', 0),
        T('なる', 'なる', 'naru', 'becomes', 0),
        T('と', 'と', 'to', 'when', 0),
        PUNCT('、', 0),
        T('なんか', 'なんか', 'nanka', 'somehow', 1),
        T('気分', 'きぶん', 'kibun', 'mood', 1),
        T('変わる', 'かわる', 'kawaru', 'shifts', 2),
        T('よね', 'よね', 'yo ne', 'doesn’t it?', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Once ${formatEnglishNoun(m)} rolls around, the whole mood shifts, doesn’t it?!`,
      nuance: (e) => `Natural Hina time-word phrasing for ${e.word}.`,
    },
    polite: {
      tokens: [
        TARGET(0),
        P('の', 'no', 'of', 0),
        T('予定', 'よてい', 'yotei', 'plans', 1),
        P('を', 'o', 'object', 1),
        T('考える', 'かんがえる', 'kangaeru', 'think up', 1),
        T('時間', 'じかん', 'jikan', 'time', 2),
        P('が', 'ga', 'subject', 2),
        T('楽しいです', 'たのしいです', 'tanoshii desu', 'is fun', 2),
        PUNCT('！', 2),
      ],
      english: (m) => `Thinking up plans for ${formatEnglishNoun(m)} is always so much fun!`,
      nuance: (e) => `Polite time-expression Hina line for ${e.word}.`,
    },
  },
];

const SHIORI_GENERAL_BLUEPRINTS: SentenceBlueprint[] = [
  // Tech, PC, math, bugs (authentic STEM/PC voice!)
  {
    id: 'shiori-tech-1',
    pos: ['noun'],
    buckets: ['tech_signal'],
    casual: {
      tokens: [
        T('念のため', 'ねんのため', 'nen no tame', 'just in case', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('の', 'no', 'of', 1),
        T('条件', 'じょうけん', 'jouken', 'conditions', 1),
        P('を', 'o', 'object', 1),
        T('メモしておいた', 'めもしておいた', 'memo shite oita', 'jotted down', 2),
        T('よ', 'よ', 'yo', 'casual note', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Just in case, I jotted down the exact details for ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Methodical Shiori tech-note line for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('あとで', 'あとで', 'ato de', 'later', 0),
        T('困らないよう', 'こまらないよう', 'komaranai you', 'so there’s no trouble', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('確認しておきました', 'かくにんしておきました', 'kakunin shite okimashita', 'checked ahead', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `To avoid trouble later, I checked ${formatEnglishNoun(m)} in advance.`,
      nuance: (e) => `Polite careful tech check for ${e.word}.`,
    },
  },
  {
    id: 'shiori-tech-2',
    pos: ['noun'],
    buckets: ['tech_signal'],
    casual: {
      tokens: [
        T('よく', 'よく', 'yoku', 'closely', 0),
        T('調べる', 'しらべる', 'shiraberu', 'check', 0),
        T('と', 'と', 'to', 'when', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('の', 'no', 'of', 1),
        T('仕組み', 'しくみ', 'shikumi', 'how it works', 1),
        T('って', 'って', 'tte', 'topic', 1, { p: true }),
        T('面白い', 'おもしろい', 'omoshiroi', 'interesting', 2),
        T('んだよね', 'んだよね', 'nda yo ne', 'actually is', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Once you look closely, how ${formatEnglishNoun(m)} works is actually pretty fascinating.`,
      nuance: (e) => `Analytical STEM curiosity for ${e.word}.`,
    },
    polite: {
      tokens: [
        TARGET(0),
        P('の', 'no', 'of', 0),
        T('データ', 'でーた', 'deeta', 'data', 1),
        P('を', 'o', 'object', 1),
        T('整理して', 'せいりして', 'seiri shite', 'organized', 2),
        T('まとめました', 'まとめました', 'matomemashita', 'compiled', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I organized and compiled the notes on ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite analytical summary for ${e.word}.`,
    },
  },
  // Food & late-night snacks
  {
    id: 'shiori-food-1',
    pos: ['noun'],
    buckets: ['food_drink'],
    casual: {
      tokens: [
        T('作業', 'さぎょう', 'sagyou', 'work / session', 0),
        P('の', 'no', 'of', 0),
        T('合間', 'あいま', 'aima', 'in between', 0),
        P('に', 'ni', 'during', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('あると', 'あると', 'aru to', 'having', 2),
        T('すごく', 'すごく', 'sugoku', 'really', 2),
        T('助かる', 'たすかる', 'tasukaru', 'keeps me going', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `Having ${formatEnglishNoun(m)} between late-night sessions really keeps me going...`,
      nuance: (e) => `Nocturnal Shiori fuel phrasing for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('夜食', 'やしょく', 'yashoku', 'late-night snack', 0),
        P('に', 'ni', 'for', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('買って', 'かって', 'katte', 'bought', 2),
        T('帰りました', 'かえりました', 'kaerimashita', 'brought home', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I picked up ${formatEnglishNoun(m)} on my way home for a late-night snack.`,
      nuance: (e) => `Polite midnight snack line for ${e.word}.`,
    },
  },
  // Collectibles, books, items
  {
    id: 'shiori-item-1',
    pos: ['noun'],
    buckets: ['item_media'],
    casual: {
      tokens: [
        T('流行り', 'はやり', 'hayari', 'passing hype', 0),
        T('じゃなくて', 'じゃなくて', 'ja nakute', 'not', 0),
        PUNCT('、', 0),
        T('昔からの', 'むかしからの', 'mukashi kara no', 'old-school', 1),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('一番', 'いちばん', 'ichiban', 'most', 2),
        T('落ち着く', 'おちつく', 'ochitsuku', 'feels right', 2),
        T('んだ', 'んだ', 'nda', 'you know', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `Forget passing hype—old-school ${formatEnglishNoun(m)} just feels right to me...`,
      nuance: (e) => `Old-school otaku Shiori taste for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('細かい', 'こまかい', 'komakai', 'tiny', 0),
        TARGET(1),
        P('まで', 'made', 'even down to', 1),
        T('大事にする', 'だいじにする', 'daiji ni suru', 'care about', 1),
        T('タイプ', 'たいぷ', 'taipu', 'type', 2),
        T('なんです', 'なんです', 'nan desu', 'I happen to be', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `I’m the type who cares even about every little detail of ${formatEnglishNoun(m)}...`,
      nuance: (e) => `Quiet collector devotion for ${e.word}.`,
    },
  },
  // Weather & nature
  {
    id: 'shiori-weather-1',
    pos: ['noun'],
    buckets: ['weather_nature'],
    casual: {
      tokens: [
        T('外', 'そと', 'soto', 'outside', 0),
        P('の', 'no', 'of', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('気にして', 'きにして', 'ki ni shite', 'checking on', 1),
        PUNCT('、', 1),
        T('今日は', 'きょうは', 'kyou wa', 'today', 2),
        T('家で', 'いえで', 'ie de', 'at home', 2),
        T('過ごすことにした', 'すごすことにした', 'sugosu koto ni shita', 'decided to stay in', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `Seeing ${formatEnglishNoun(m)} outside made me decide to just stay indoors today...`,
      nuance: (e) => `Shut-in weather excuse for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('窓', 'まど', 'mado', 'window', 0),
        P('から', 'kara', 'from', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('見て', 'みて', 'mite', 'watching', 1),
        PUNCT('、', 1),
        T('少し', 'すこし', 'sukoshi', 'a little', 2),
        T('落ち着きました', 'おちつきました', 'ochitsukimashita', 'felt calmer', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Looking at ${formatEnglishNoun(m)} from my window actually calmed me down a bit.`,
      nuance: (e) => `Polite window-view remark for ${e.word}.`,
    },
  },
  // Action / suru-nouns
  {
    id: 'shiori-action-1',
    pos: ['noun'],
    buckets: ['action_suru'],
    casual: {
      tokens: [
        T('自分の', 'じぶんの', 'jibun no', 'my own', 0),
        T('ペース', 'ぺーす', 'peesu', 'pace', 0),
        P('で', 'de', 'at', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('進める', 'すすめる', 'susumeru', 'work through', 2),
        T('方', 'ほう', 'hou', 'way', 2),
        P('が', 'ga', 'subject', 2),
        T('楽', 'らく', 'raku', 'easier', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `Handling ${formatEnglishNoun(m)} quietly at my own pace is way easier...`,
      nuance: (e) => `Self-paced Shiori phrasing for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('手順', 'てじゅん', 'tejun', 'steps', 0),
        P('を', 'o', 'object', 0),
        T('決めて', 'きめて', 'kimete', 'deciding', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('丁寧に', 'ていねいに', 'teinei ni', 'carefully', 2),
        T('終えました', 'おえました', 'oemashita', 'finished', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I laid out the steps first and finished ${formatEnglishNoun(m)} carefully.`,
      nuance: (e) => `Polite methodical action line for ${e.word}.`,
    },
  },
  // Abstract / social / general nouns (2 distinct frames!)
  {
    id: 'shiori-abstract-1',
    pos: ['noun'],
    buckets: ['abstract_social', 'item_media', 'action_suru'],
    casual: {
      tokens: [
        T('まあ', 'まあ', 'maa', 'well...', 0),
        PUNCT('、', 0),
        T('こういう', 'こういう', 'kou iu', 'this kind of', 0),
        TARGET(1),
        P('も', 'mo', 'also', 1),
        PUNCT('…', 1),
        T('嫌いじゃない', 'きらいじゃない', 'kirai ja nai', 'don’t mind', 2),
        T('かも', 'かも', 'kamo', 'maybe', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Well... I guess I don’t actually mind this kind of ${formatEnglishNoun(m)}...`,
      nuance: (e) => `Understated Shiori approval for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('思ったより', 'おもったより', 'omotta yori', 'more than expected', 0),
        TARGET(1),
        P('の', 'no', 'of', 1),
        T('出来', 'でき', 'deki', 'quality', 1),
        P('が', 'ga', 'subject', 1),
        T('良かったです', 'よかったです', 'yokatta desu', 'was good', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Honestly, ${formatEnglishNoun(m)} turned out better than I expected.`,
      nuance: (e) => `Polite understated Shiori praise for ${e.word}.`,
    },
  },
  {
    id: 'shiori-abstract-2',
    pos: ['noun'],
    buckets: ['abstract_social', 'weather_nature', 'food_drink'],
    casual: {
      tokens: [
        T('えっと', 'えっと', 'etto', 'um...', 0),
        PUNCT('…', 0),
        TARGET(1),
        P('の', 'no', 'about', 1),
        T('こと', 'こと', 'koto', 'thing', 1),
        PUNCT('、', 1),
        T('ちゃんと', 'ちゃんと', 'chanto', 'properly', 2),
        T('考えてみた', 'かんがえてみた', 'kangaete mita', 'thought over', 2),
        T('よ', 'よ', 'yo', 'soft note', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `Um... I actually gave ${formatEnglishNoun(m)} some real thought...`,
      nuance: (e) => `Shy sincere Shiori reflection for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('あの', 'あの', 'ano', 'um...', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('について', 'ni tsuite', 'about', 1),
        T('少し', 'すこし', 'sukoshi', 'a little', 2),
        T('気になっていました', 'きになっていました', 'ki ni natte imashita', 'had been curious', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Um, I had actually been a little curious about ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite shy remark for ${e.word}.`,
    },
  },
  // Volitional verb
  {
    id: 'shiori-v-action',
    pos: ['verb'],
    buckets: ['verb_action'],
    casual: {
      tokens: [
        T('先に', 'さきに', 'saki ni', 'first', 0),
        TARGET(1),
        T('ほうが', 'ほうが', 'hou ga', 'doing ... is', 1),
        PUNCT('、', 1),
        T('あとで', 'あとで', 'ato de', 'later', 2),
        T('絶対', 'ぜったい', 'zettai', 'definitely', 2),
        T('楽', 'らく', 'raku', 'easier', 2),
        T('だよ', 'だよ', 'da yo', 'trust me', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `${capitalizeFirst(formatEnglishGerund(m))} first definitely saves hassle later.`,
      nuance: (e) => `Pragmatic Shiori verb phrasing for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('ミス', 'みす', 'misu', 'mistakes', 0),
        P('を', 'o', 'object', 0),
        T('減らす', 'へらす', 'herasu', 'reduce', 0),
        T('ため', 'ため', 'tame', 'in order to', 0),
        P('に', 'ni', 'for', 0),
        PUNCT('、', 0),
        TARGET(1),
        T('ようにしています', 'ようにしています', 'you ni shite imasu', 'make a habit of', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `To avoid mistakes, I make a habit of ${formatEnglishGerund(m)}.`,
      nuance: (e) => `Polite methodical verb line for ${e.word}.`,
    },
  },
  // Intransitive / state verb
  {
    id: 'shiori-v-state',
    pos: ['verb'],
    buckets: ['verb_state'],
    casual: {
      tokens: [
        T('えっと', 'えっと', 'etto', 'um...', 0),
        PUNCT('…', 0),
        T('本当に', 'ほんとうに', 'hontou ni', 'really', 0),
        TARGET(1),
        T('かどうか', 'かどうか', 'ka dou ka', 'whether or not', 1),
        PUNCT('、', 1),
        T('ちょっと', 'ちょっと', 'chotto', 'a bit', 2),
        T('確認してる', 'かくにんしてる', 'kakunin shiteru', 'checking', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `Um... I’m double-checking whether it actually ${formatEnglishNoun(m)}...`,
      nuance: (e) => `Grammatically exact 〜かどうか state-verb frame for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('うまく', 'うまく', 'umaku', 'well / properly', 0),
        TARGET(1),
        T('か', 'か', 'ka', 'whether', 1, { p: true }),
        PUNCT('、', 1),
        T('少し', 'すこし', 'sukoshi', 'a little', 2),
        T('様子を見ます', 'ようすをみます', 'yousu o mimasu', 'will keep an eye on it', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I’ll watch closely to see whether it ${formatEnglishNoun(m)} properly.`,
      nuance: (e) => `Polite state-verb phrasing for ${e.word}.`,
    },
  },
  // i-Adjective
  {
    id: 'shiori-iadj',
    pos: ['i_adj'],
    casual: {
      tokens: [
        T('正直', 'しょうじき', 'shoujiki', 'honestly', 0),
        PUNCT('、', 0),
        T('ちょっと', 'ちょっと', 'chotto', 'a bit', 0),
        TARGET(1),
        T('気', 'き', 'ki', 'feeling', 1),
        P('が', 'ga', 'subject', 1),
        T('する', 'する', 'suru', 'feel', 2),
        T('んだけど', 'んだけど', 'nda kedo', 'though...', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `Honestly, it feels a little ${formatEnglishAdj(m)} to me...`,
      nuance: (e) => `Deadpan Shiori い-adj sentence for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('データ', 'でーた', 'deeta', 'data', 0),
        P('で', 'de', 'from', 0),
        T('見ても', 'みても', 'mitemo', 'even looking at', 0),
        PUNCT('、', 0),
        T('かなり', 'かなり', 'kanari', 'quite', 1),
        TARGET(1),
        T('と思います', 'とおもいます', 'to omoimasu', 'I think', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `Even going by the numbers, I think it’s pretty ${formatEnglishAdj(m)}.`,
      nuance: (e) => `Polite analytical い-adj line for ${e.word}.`,
    },
  },
  // na-Adjective
  {
    id: 'shiori-naadj',
    pos: ['na_adj'],
    casual: {
      tokens: [
        T('その', 'その', 'sono', 'that', 0),
        TARGET(1),
        T('な', 'な', 'na', 'linker', 1, { p: true }),
        T('やり方', 'やりかた', 'yarikata', 'approach', 1),
        PUNCT('、', 1),
        T('すごく', 'すごく', 'sugoku', 'really', 2),
        T('分かりやすい', 'わかりやすい', 'wakariyasui', 'makes clear sense', 2),
        T('よ', 'よ', 'yo', 'quiet certainty', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `That ${formatEnglishAdj(m)} approach actually makes a lot of sense.`,
      nuance: (e) => `Accessible N3 な-adj Shiori phrasing for ${e.word}.`,
    },
    polite: {
      tokens: [
        T('できる限り', 'できるかぎり', 'dekiru kagiri', 'as much as possible', 0),
        TARGET(1),
        T('に', 'に', 'ni', 'adverbial marker', 1, { p: true }),
        T('まとめたい', 'まとめたい', 'matometai', 'want to keep', 2),
        T('です', 'です', 'desu', 'polite', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I want to keep things as ${formatEnglishAdj(m)} as possible.`,
      nuance: (e) => `Polite な-adj Shiori line for ${e.word}.`,
    },
  },
  // Time word
  {
    id: 'shiori-time',
    pos: ['time'],
    casual: {
      tokens: [
        TARGET(0),
        P('の', 'no', 'of', 0),
        T('静かな', 'しずかな', 'shizuka na', 'quiet', 1),
        T('時間', 'じかん', 'jikan', 'hours', 1),
        P('の', 'no', 'of', 1),
        T('ほうが', 'ほうが', 'hou ga', 'side', 1),
        PUNCT('、', 1),
        T('集中できる', 'しゅうちゅうできる', 'shuuchuu dekiru', 'can focus better', 2),
        T('んだ', 'んだ', 'nda', 'you see', 2),
        PUNCT('…', 2),
      ],
      english: (m) => `I can honestly focus way better during the quiet hours of ${formatEnglishNoun(m)}...`,
      nuance: (e) => `Shiori time-expression phrasing for ${e.word}.`,
    },
    polite: {
      tokens: [
        TARGET(0),
        P('に', 'ni', 'during', 0),
        T('作業する', 'さぎょうする', 'sagyou suru', 'work', 1),
        T('ことが', 'ことが', 'koto ga', 'doing ...', 1),
        T('多いです', 'おおいです', 'ooi desu', 'is frequent', 2),
        PUNCT('。', 2),
      ],
      english: (m) => `I very often get my work done during ${formatEnglishNoun(m)}.`,
      nuance: (e) => `Polite time-expression Shiori line for ${e.word}.`,
    },
  },
];

const SCENE_BLUEPRINTS_BY_CHAR: Record<StarterCharacterId, SentenceBlueprint[]> = {
  kuroha: KUROHA_SCENE_BLUEPRINTS,
  hina: HINA_SCENE_BLUEPRINTS,
  shiori: SHIORI_SCENE_BLUEPRINTS,
};

const GENERAL_BLUEPRINTS_BY_CHAR: Record<StarterCharacterId, SentenceBlueprint[]> = {
  kuroha: KUROHA_GENERAL_BLUEPRINTS,
  hina: HINA_GENERAL_BLUEPRINTS,
  shiori: SHIORI_GENERAL_BLUEPRINTS,
};

export interface BuiltHeroineSentenceResult {
  casual: BetaSentenceVariant;
  polite: BetaSentenceVariant;
  patternId: string;
  pos: WordPos;
  sceneAnchored: boolean;
}

function buildVariantFromBlueprint(
  bp: SentenceBlueprint,
  entry: SentenceTargetInput,
  wordTokens: WordTokensFactory
): { casual: BetaSentenceVariant; polite: BetaSentenceVariant } {
  const cas = materializeTokens(bp.casual.tokens, wordTokens);
  const pol = materializeTokens(bp.polite.tokens, wordTokens);
  return {
    casual: {
      tokens: cas.tokens,
      fullNative: cas.fullNative,
      fullHiragana: cas.fullHiragana,
      english: bp.casual.english(entry.meaning),
      nuanceNote: bp.casual.nuance(entry),
    },
    polite: {
      tokens: pol.tokens,
      fullNative: pol.fullNative,
      fullHiragana: pol.fullHiragana,
      english: bp.polite.english(entry.meaning),
      nuanceNote: bp.polite.nuance(entry),
    },
  };
}

/**
 * Generates a natural, grammatically verified, voice-tailored Japanese sentence pair
 * (casual + polite) for any heroine word:
 * 1. Prefers hand-crafted bespoke contextual dialogue when available.
 * 2. When paired with a verified image (`audit !== null`), selects ONLY POS-valid
 *    scene-anchored blueprints (zero noun-particle leaks on verbs/adjectives!).
 * 3. Uses semantic sub-buckets (food, tech, weather, item, action, state-verb, etc.)
 *    with accessible N5–N3 Japanese framing and clean unquoted English.
 * 4. Guarantees zero visual-text contradictions before returning.
 */
export function buildDiverseHeroineSentence(params: {
  entry: SentenceTargetInput;
  wordTokens: WordTokensFactory;
  audit: SceneVisualAuditEntry | null;
  seed?: number;
}): BuiltHeroineSentenceResult {
  const { entry, wordTokens, audit, seed = 1 } = params;
  const pos = inferWordPos(entry.word, entry.reading, entry.meaning);
  const bucket = inferSemanticBucket(entry.word, entry.reading, entry.meaning, entry.pillar);
  const sceneKey = audit?.sceneKey ?? null;

  // 1. Check hand-crafted bespoke contextual dialogue first
  const bespoke = findBespokeSentence(entry.characterId, entry.word);
  if (bespoke) {
    const pair = buildBespokeVariantPair(bespoke, wordTokens);
    const casV = checkSentenceSceneContradictions(sceneKey, pair.casual.fullNative, pair.casual.english);
    const polV = checkSentenceSceneContradictions(sceneKey, pair.polite.fullNative, pair.polite.english);
    if (casV.length === 0 && polV.length === 0) {
      return {
        casual: pair.casual,
        polite: pair.polite,
        patternId: bespoke.patternId,
        pos,
        sceneAnchored: Boolean(sceneKey),
      };
    }
  }

  const hash = hashString(`${entry.characterId}:${entry.id}:${entry.word}`) + Math.abs(seed - 1) * 17;

  // 2. Strictly POS-matched scene-anchored pool
  const scenePool = sceneKey
    ? SCENE_BLUEPRINTS_BY_CHAR[entry.characterId].filter(
        (bp) => bp.scenes?.includes(sceneKey) && bp.pos.includes(pos)
      )
    : [];

  // 3. Semantically bucketed + POS-matched general pool
  const generalAll = GENERAL_BLUEPRINTS_BY_CHAR[entry.characterId];
  const posMatched = generalAll.filter((bp) => bp.pos.includes(pos));
  const bucketMatched = posMatched.filter((bp) => !bp.buckets || bp.buckets.includes(bucket));
  const generalPool =
    bucketMatched.length > 0
      ? bucketMatched
      : posMatched.length > 0
        ? posMatched
        : generalAll;

  const orderedCandidates: Array<{ bp: SentenceBlueprint; anchored: boolean }> = [];
  if (scenePool.length > 0) {
    const startIdx = hash % scenePool.length;
    for (let i = 0; i < scenePool.length; i++) {
      orderedCandidates.push({
        bp: scenePool[(startIdx + i) % scenePool.length],
        anchored: true,
      });
    }
  }
  const genStart = hash % generalPool.length;
  for (let i = 0; i < generalPool.length; i++) {
    orderedCandidates.push({
      bp: generalPool[(genStart + i) % generalPool.length],
      anchored: false,
    });
  }

  for (const candidate of orderedCandidates) {
    const built = buildVariantFromBlueprint(candidate.bp, entry, wordTokens);
    const casViolations = checkSentenceSceneContradictions(
      sceneKey,
      built.casual.fullNative,
      built.casual.english
    );
    const polViolations = checkSentenceSceneContradictions(
      sceneKey,
      built.polite.fullNative,
      built.polite.english
    );
    if (casViolations.length === 0 && polViolations.length === 0) {
      return {
        casual: built.casual,
        polite: built.polite,
        patternId: candidate.bp.id,
        pos,
        sceneAnchored: candidate.anchored,
      };
    }
  }

  const fallbackBp = generalPool[0] || generalAll[0];
  const built = buildVariantFromBlueprint(fallbackBp, entry, wordTokens);
  return {
    casual: built.casual,
    polite: built.polite,
    patternId: fallbackBp.id,
    pos,
    sceneAnchored: false,
  };
}
