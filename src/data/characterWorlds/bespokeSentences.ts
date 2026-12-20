import { BetaSentenceToken, BetaSentenceVariant } from '../betaMode2Mock';
import { StarterCharacterId } from './sceneManifest';

export interface BespokeTokenSpec {
  k: string;
  h?: string;
  r?: string;
  g?: string;
  p?: boolean;
  punct?: boolean;
  note?: string;
  chunk: number;
}

export type BespokeBuiltTokens = Array<BespokeTokenSpec | { target: number }>;

export interface BespokeSentenceEntry {
  characterId: StarterCharacterId;
  word: string;
  patternId: string;
  casual: {
    tokens: BespokeBuiltTokens;
    english: string;
    nuance: string;
  };
  polite: {
    tokens: BespokeBuiltTokens;
    english: string;
    nuance: string;
  };
}

const T = (
  k: string,
  h: string,
  r: string,
  g: string,
  chunk: number,
  extra?: { p?: boolean; note?: string }
): BespokeTokenSpec => ({
  k,
  h,
  r,
  g,
  chunk,
  ...(extra?.p ? { p: true } : {}),
  ...(extra?.note ? { note: extra.note } : {}),
});

const P = (k: string, r: string, g: string, chunk: number): BespokeTokenSpec => ({
  k,
  h: k,
  r,
  g,
  p: true,
  chunk,
});

const PUNCT = (k: string, chunk: number): BespokeTokenSpec => ({
  k,
  h: k,
  r: '',
  g: '',
  punct: true,
  chunk,
});

const TARGET = (chunk: number): { target: number } => ({ target: chunk });

/**
 * Hand-crafted, contextually deductive VN dialogue cards for high-frequency
 * and nuance-sensitive words across Kuroha, Hina, and Shiori.
 * Every sentence uses natural native Japanese with real contextual clues and
 * idiomatic English (zero Mad-Libs quotes, zero broken particles).
 */
export const BESPOKE_HEROINE_SENTENCES: BespokeSentenceEntry[] = [
  // =========================================================================
  // KUROHA BESPOKE CONTEXT CARDS
  // =========================================================================
  {
    characterId: 'kuroha',
    word: '緑茶',
    patternId: 'bespoke-kuroha-ryokucha',
    casual: {
      tokens: [
        T('急須', 'きゅうす', 'kyuusu', 'Japanese teapot', 0),
        P('で', 'de', 'with', 0),
        T('淹れた', 'いれた', 'ireta', 'brewed', 0),
        T('温かい', 'あたたかい', 'atatakai', 'warm', 1),
        TARGET(1),
        P('は', 'wa', 'topic', 1),
        PUNCT('、', 1),
        T('ほっと', 'ほっと', 'hotto', 'gently relieved', 2),
        T('します', 'します', 'shimasu', 'makes one feel', 2),
        T('わね', 'わね', 'wa ne', 'doesn’t it', 2),
        PUNCT('。', 2),
      ],
      english: 'Warm green tea brewed in a clay teapot is so soothing, isn’t it?',
      nuance: 'Natural Japanese tea phrasing with zero redundancy.',
    },
    polite: {
      tokens: [
        T('和菓子', 'わがし', 'wagashi', 'traditional sweets', 0),
        P('には', 'ni wa', 'with', 0),
        PUNCT('、', 0),
        T('香り高い', 'かおりたかい', 'kaoritakai', 'fragrant', 1),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('よく', 'よく', 'yoku', 'well', 2),
        T('合います', 'あいます', 'aimasu', 'pairs with', 2),
        PUNCT('。', 2),
      ],
      english: 'Fragrant green tea pairs wonderfully with traditional Japanese sweets.',
      nuance: 'Polite pairing note featuring 緑茶 (りょくちゃ).',
    },
  },
  {
    characterId: 'kuroha',
    word: '蒸らす',
    patternId: 'bespoke-kuroha-murasu',
    casual: {
      tokens: [
        T('茶葉', 'ちゃば', 'chaba', 'tea leaves', 0),
        P('が', 'ga', 'subject', 0),
        T('開く', 'ひらく', 'hiraku', 'unfurl', 0),
        T('まで', 'まで', 'made', 'until', 0),
        T('じっくり', 'じっくり', 'jikkuri', 'patiently', 1),
        TARGET(1),
        T('の', 'の', 'no', 'act of', 1),
        P('が', 'ga', 'subject', 1),
        T('コツ', 'こつ', 'kotsu', 'the knack', 2),
        T('ですわ', 'ですわ', 'desu wa', 'refined assertion', 2),
        PUNCT('。', 2),
      ],
      english: 'Letting the tea leaves steep patiently until they unfurl is the real trick.',
      nuance: 'Scene-accurate tea ritual tip for 蒸らす (むらす).',
    },
    polite: {
      tokens: [
        T('お湯', 'おゆ', 'oyu', 'hot water', 0),
        P('を', 'o', 'object', 0),
        T('注いだら', 'そそいだら', 'sosoidara', 'once poured', 0),
        PUNCT('、', 0),
        T('三分', 'さんぷん', 'sanpun', 'three minutes', 1),
        T('ほど', 'ほど', 'hodo', 'about', 1),
        TARGET(1),
        T('と', 'と', 'to', 'when', 1),
        T('美味しく', 'おいしく', 'oishiku', 'deliciously', 2),
        T('なります', 'なります', 'narimasu', 'turns out', 2),
        PUNCT('。', 2),
      ],
      english: 'Once you pour the hot water, letting it steep for about three minutes brings out the flavor.',
      nuance: 'Polite steeping instruction for 蒸らす.',
    },
  },
  {
    characterId: 'kuroha',
    word: '上品',
    patternId: 'bespoke-kuroha-jouhin',
    casual: {
      tokens: [
        T('甘さ', 'あまさ', 'amasa', 'sweetness', 0),
        T('控えめ', 'ひかえめ', 'hikaeme', 'restrained / mild', 0),
        P('で', 'de', 'and', 0),
        PUNCT('、', 0),
        T('とても', 'とても', 'totemo', 'very', 1),
        TARGET(1),
        T('な', 'な', 'na', 'linker', 1, { p: true }),
        T('お味', 'おあじ', 'oaji', 'flavor (polite)', 1),
        T('ですわ', 'ですわ', 'desu wa', 'is (refined)', 2),
        PUNCT('。', 2),
      ],
      english: 'Lightly sweet and wonderfully refined in flavor.',
      nuance: 'Grammatically exact な-adjective + noun phrasing for 上品.',
    },
    polite: {
      tokens: [
        T('口当たり', 'くちあたり', 'kuchiatari', 'mouthfeel', 0),
        P('が', 'ga', 'subject', 0),
        T('まろやか', 'まろやか', 'maroyaka', 'smooth / mellow', 0),
        P('で', 'de', 'and', 0),
        PUNCT('、', 0),
        TARGET(1),
        T('な', 'な', 'na', 'linker', 1, { p: true }),
        T('仕上がり', 'しあがり', 'shiagari', 'finish', 1),
        T('ですね', 'ですね', 'desu ne', 'isn’t it', 2),
        PUNCT('。', 2),
      ],
      english: 'Smooth on the palate with such an elegant finish.',
      nuance: 'Polite culinary compliment for 上品 (じょうひん).',
    },
  },
  {
    characterId: 'kuroha',
    word: '木枯らし',
    patternId: 'bespoke-kuroha-kogarashi',
    casual: {
      tokens: [
        T('冷たい', 'つめたい', 'tsumetai', 'chilly / sharp', 0),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('吹く', 'ふく', 'fuku', 'blows', 1),
        T('と', 'と', 'to', 'when', 1),
        PUNCT('、', 1),
        T('冬', 'ふゆ', 'fuyu', 'winter', 2),
        P('の', 'no', 'of', 2),
        T('訪れ', 'おとずれ', 'otozure', 'arrival', 2),
        P('を', 'o', 'object', 2),
        T('感じます', 'かんじます', 'kanjimasu', 'feel', 2),
        T('わ', 'わ', 'wa', 'refined ending', 2),
        PUNCT('。', 2),
      ],
      english: 'When the cold first winter wind blows, you truly feel winter arriving.',
      nuance: 'Weather-accurate winter phrasing for 木枯らし (こがらし).',
    },
    polite: {
      tokens: [
        T('粉雪', 'こなゆき', 'konayuki', 'powder snow', 0),
        P('の', 'no', 'of', 0),
        T('夕暮れ', 'ゆうぐれ', 'yuugure', 'twilight', 0),
        P('は', 'wa', 'topic', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('頬', 'ほお', 'hoo', 'cheeks', 2),
        P('に', 'ni', 'against', 2),
        T('冷たく', 'つめたく', 'tsumetaku', 'coldly', 2),
        T('沁みますね', 'しみますね', 'shimimasu ne', 'stings / chills', 2),
        PUNCT('。', 2),
      ],
      english: 'On a snowy twilight like this, the cold winter wind really stings against your cheeks.',
      nuance: 'Cold-accurate winter street context for 木枯らし.',
    },
  },
  {
    characterId: 'kuroha',
    word: '焼売',
    patternId: 'bespoke-kuroha-shuumai',
    casual: {
      tokens: [
        T('せいろ', 'せいろ', 'seiro', 'bamboo steamer', 0),
        P('から', 'kara', 'from', 0),
        T('湯気', 'ゆげ', 'yuge', 'steam', 0),
        P('が', 'ga', 'subject', 0),
        T('立つ', 'たつ', 'tatsu', 'rises', 0),
        TARGET(1),
        P('は', 'wa', 'topic', 1),
        PUNCT('、', 1),
        T('熱々', 'あつあつ', 'atsuatsu', 'piping hot', 2),
        P('で', 'de', 'and', 2),
        T('美味しい', 'おいしい', 'oishii', 'delicious', 2),
        T('ですわ', 'ですわ', 'desu wa', 'is (refined)', 2),
        PUNCT('。', 2),
      ],
      english: 'Steamed dumplings fresh out of the bamboo steamer are piping hot and delicious.',
      nuance: 'Natural culinary context giving a clear clue for 焼売 (しゅうまい).',
    },
    polite: {
      tokens: [
        T('今晩', 'こんばん', 'konban', 'tonight', 0),
        P('の', 'no', 'of', 0),
        T('おかず', 'おかず', 'okazu', 'side dish', 0),
        P('に', 'ni', 'for', 0),
        PUNCT('、', 0),
        T('手作りの', 'てづくりの', 'tezukuri no', 'homemade', 1),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('蒸しました', 'むしました', 'mushimashita', 'steamed', 2),
        PUNCT('。', 2),
      ],
      english: 'I steamed homemade dumplings for tonight’s dinner.',
      nuance: 'Polite dining sentence for 焼売.',
    },
  },
  {
    characterId: 'kuroha',
    word: '羊羹',
    patternId: 'bespoke-kuroha-youkan',
    casual: {
      tokens: [
        T('薄く', 'うすく', 'usuku', 'thinly', 0),
        T('切った', 'きった', 'kitta', 'sliced', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('小皿', 'こざら', 'kozara', 'small plate', 1),
        P('に', 'ni', 'onto', 1),
        T('添える', 'そえる', 'soeru', 'serve alongside', 2),
        T('と', 'と', 'to', 'when', 2),
        T('優雅', 'ゆうが', 'yuuga', 'elegant', 2),
        T('ですわ', 'ですわ', 'desu wa', 'is (refined)', 2),
        PUNCT('。', 2),
      ],
      english: 'Serving thinly sliced red bean jelly on a small plate feels so graceful.',
      nuance: 'Deductive wagashi clue for 羊羹 (ようかん).',
    },
    polite: {
      tokens: [
        T('お茶請け', 'おちゃうけ', 'ochauke', 'tea accompaniment', 0),
        P('として', 'toshite', 'as', 0),
        PUNCT('、', 0),
        T('老舗の', 'しにせの', 'shinise no', 'long-established shop’s', 1),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('用意しました', 'よういしました', 'youi shimashita', 'prepared', 2),
        PUNCT('。', 2),
      ],
      english: 'I prepared sweet red bean jelly from a historic shop to go with tea.',
      nuance: 'Polite tea-sweets context for 羊羹.',
    },
  },
  {
    characterId: 'kuroha',
    word: '咲く',
    patternId: 'bespoke-kuroha-saku',
    casual: {
      tokens: [
        T('庭', 'にわ', 'niwa', 'garden', 0),
        P('の', 'no', 'of', 0),
        T('片隅', 'かたすみ', 'katasumi', 'quiet corner', 0),
        P('で', 'de', 'in', 0),
        T('花が', 'はなが', 'hana ga', 'flowers', 1),
        T('そっと', 'そっと', 'sotto', 'gently', 1),
        TARGET(1),
        T('姿', 'すがた', 'sugata', 'sight', 2),
        P('に', 'ni', 'at', 2),
        T('癒やされます', 'いやされます', 'iyasaremasu', 'feel soothed', 2),
        T('わ', 'わ', 'wa', 'refined ending', 2),
        PUNCT('。', 2),
      ],
      english: 'Seeing flowers quietly bloom in a corner of the garden is so soothing.',
      nuance: 'Proper intransitive flower subject for 咲く (さく).',
    },
    polite: {
      tokens: [
        T('今年も', 'ことしも', 'kotoshi mo', 'this year too', 0),
        T('綺麗に', 'きれいに', 'kirei ni', 'beautifully', 0),
        T('花が', 'はなが', 'hana ga', 'the flowers', 1),
        TARGET(1),
        T('季節', 'きせつ', 'kisetsu', 'season', 1),
        P('が', 'ga', 'subject', 1),
        T('巡ってきました', 'めぐってきました', 'megutte kimashita', 'has come around', 2),
        PUNCT('。', 2),
      ],
      english: 'The season when the flowers bloom beautifully has come around once more.',
      nuance: 'Polite botanical phrasing for 咲く.',
    },
  },
  {
    characterId: 'kuroha',
    word: '抹茶',
    patternId: 'bespoke-kuroha-matcha',
    casual: {
      tokens: [
        T('茶筅', 'ちゃせん', 'chasen', 'bamboo whisk', 0),
        P('で', 'de', 'with', 0),
        T('点てた', 'たてた', 'tateta', 'whisked', 0),
        TARGET(1),
        P('の', 'no', 'of', 1),
        T('ほろ苦さ', 'ほろにがさ', 'horonigasa', 'gentle bitterness', 1),
        P('が', 'ga', 'subject', 1),
        T('好き', 'すき', 'suki', 'fond of', 2),
        T('ですわ', 'ですわ', 'desu wa', 'is (refined)', 2),
        PUNCT('。', 2),
      ],
      english: 'I love the gentle bitterness of matcha freshly whisked with a bamboo whisk.',
      nuance: 'Authentic Japanese tea-ceremony clue for 抹茶 (まっちゃ).',
    },
    polite: {
      tokens: [
        T('甘い', 'あまい', 'amai', 'sweet', 0),
        T('お菓子', 'おかし', 'okashi', 'confection', 0),
        P('の', 'no', 'of', 0),
        T('後', 'あと', 'ato', 'after', 0),
        P('に', 'ni', 'after', 0),
        PUNCT('、', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('頂きます', 'いただきます', 'itadakimasu', 'humbly enjoy', 2),
        PUNCT('。', 2),
      ],
      english: 'After a sweet confection, I enjoy a bowl of matcha.',
      nuance: 'Polite wagashi & matcha ritual line.',
    },
  },
  {
    characterId: 'kuroha',
    word: '誠実',
    patternId: 'bespoke-kuroha-seijitsu',
    casual: {
      tokens: [
        T('どんな', 'どんな', 'donna', 'whatever', 0),
        T('場面', 'ばめん', 'bamen', 'situation', 0),
        P('でも', 'demo', 'even in', 0),
        TARGET(1),
        T('に', 'に', 'ni', 'adverbially', 1, { p: true }),
        T('答える', 'こたえる', 'kotaeru', 'respond', 1),
        T('人', 'ひと', 'hito', 'person', 1),
        P('を', 'o', 'object', 1),
        T('尊敬します', 'そんけいします', 'sonkei shimasu', 'respect', 2),
        T('わ', 'わ', 'wa', 'refined ending', 2),
        PUNCT('。', 2),
      ],
      english: 'I deeply respect someone who answers sincerely in any situation.',
      nuance: 'Clean N3-accessible sentence for 誠実 (せいじつ).',
    },
    polite: {
      tokens: [
        T('約束', 'やくそく', 'yakusoku', 'promise', 0),
        P('を', 'o', 'object', 0),
        T('守る', 'まもる', 'mamoru', 'keep', 0),
        TARGET(1),
        T('な', 'な', 'na', 'linker', 1, { p: true }),
        T('お人柄', 'おひとがら', 'ohitogara', 'character (polite)', 1),
        P('に', 'ni', 'by', 1),
        T('安心', 'あんしん', 'anshin', 'reassured', 2),
        T('いたします', 'いたします', 'itashimasu', 'feel (polite)', 2),
        PUNCT('。', 2),
      ],
      english: 'Your sincere character in keeping promises always puts me at ease.',
      nuance: 'Polite etiquette praise for 誠実.',
    },
  },
  {
    characterId: 'kuroha',
    word: '敬語',
    patternId: 'bespoke-kuroha-keigo',
    casual: {
      tokens: [
        T('目上', 'めうえ', 'meue', 'elders / superiors', 0),
        P('の', 'no', 'of', 0),
        T('方', 'かた', 'kata', 'person (polite)', 0),
        P('には', 'ni wa', 'to', 0),
        PUNCT('、', 0),
        T('きれいな', 'きれいな', 'kirei na', 'graceful', 1),
        TARGET(1),
        P('で', 'de', 'in', 1),
        T('お話し', 'おはなし', 'ohanashi', 'speak', 2),
        T('したい', 'したい', 'shitai', 'want to', 2),
        T('ですわ', 'ですわ', 'desu wa', 'refined assertion', 2),
        PUNCT('。', 2),
      ],
      english: 'When speaking to my elders, I always want to use graceful polite language.',
      nuance: 'Clear situational clue for 敬語 (けいご).',
    },
    polite: {
      tokens: [
        T('自然な', 'しぜんな', 'shizen na', 'natural', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('使いこなせる', 'つかいこなせる', 'tsukaikonaseru', 'able to master', 2),
        T('よう', 'よう', 'you', 'so that', 2),
        T('心がけています', 'こころがけています', 'kokorogakete imasu', 'make an effort', 2),
        PUNCT('。', 2),
      ],
      english: 'I make an effort to use polite speech naturally and comfortably.',
      nuance: 'Polite self-improvement line for 敬語.',
    },
  },

  // =========================================================================
  // HINA BESPOKE CONTEXT CARDS
  // =========================================================================
  {
    characterId: 'hina',
    word: '空席',
    patternId: 'bespoke-hina-kuuseki',
    casual: {
      tokens: [
        T('あっ', 'あっ', 'a', 'oh!', 0),
        PUNCT('、', 0),
        T('ちょうど', 'ちょうど', 'choudo', 'right', 0),
        T('窓際', 'まどぎわ', 'madogiwa', 'by the window', 0),
        P('に', 'ni', 'at', 0),
        TARGET(1),
        T('見つけた', 'みつけた', 'mitsuketa', 'spotted', 1),
        T('よ', 'よ', 'yo', 'hey!', 1),
        PUNCT('！', 1),
        T('ラッキー', 'らっきー', 'rakkii', 'lucky', 2),
        T('じゃん', 'じゃん', 'jan', 'right?!', 2),
        PUNCT('！', 2),
      ],
      english: 'Oh! I just spotted an open seat right by the window! How lucky is that?!',
      nuance: 'Direct café-hunting context for 空席 (くうせき).',
    },
    polite: {
      tokens: [
        T('混んでいる', 'こんでいる', 'konde iru', 'crowded', 0),
        T('カフェ', 'かふぇ', 'kafe', 'café', 0),
        P('で', 'de', 'in', 0),
        PUNCT('、', 0),
        T('運よく', 'うんよく', 'un yoku', 'luckily', 1),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('ありました', 'ありました', 'arimashita', 'there was', 2),
        PUNCT('！', 2),
      ],
      english: 'Even in a crowded café, we were lucky enough to find an open seat!',
      nuance: 'Polite café context for 空席.',
    },
  },
  {
    characterId: 'hina',
    word: '甘い',
    patternId: 'bespoke-hina-amai',
    casual: {
      tokens: [
        T('竹下通り', 'たけしたどおり', 'takeshita doori', 'Takeshita Street', 0),
        P('を', 'o', 'along', 0),
        T('歩きながら', 'あるきながら', 'arukinagara', 'while strolling', 0),
        T('食べる', 'たべる', 'taberu', 'eat', 0),
        TARGET(1),
        T('クレープ', 'くれーぷ', 'kureepu', 'crepe', 1),
        PUNCT('、', 1),
        T('マジで', 'まじで', 'maji de', 'seriously', 2),
        T('最高すぎ', 'さいこうすぎ', 'saikou sugi', 'way too good', 2),
        PUNCT('！', 2),
      ],
      english: 'Eating a sweet crepe while strolling down Takeshita Street is seriously the best!',
      nuance: 'Scene-matched Harajuku crepe context with proper い-adjective modifier.',
    },
    polite: {
      tokens: [
        T('クリーム', 'くりーむ', 'kuriimu', 'whipped cream', 0),
        T('たっぷり', 'たっぷり', 'tappuri', 'loaded with', 0),
        P('の', 'no', 'of', 0),
        TARGET(1),
        T('クレープ', 'くれーぷ', 'kureepu', 'crepe', 1),
        P('は', 'wa', 'topic', 1),
        T('幸せな', 'しあわせな', 'shiawase na', 'blissful', 2),
        T('味', 'あじ', 'aji', 'taste', 2),
        T('でした', 'でした', 'deshita', 'was', 2),
        PUNCT('！', 2),
      ],
      english: 'A sweet crepe loaded with cream tasted like pure happiness!',
      nuance: 'Polite Harajuku sweets line for 甘い (あまい).',
    },
  },
  {
    characterId: 'hina',
    word: '映える',
    patternId: 'bespoke-hina-baeru',
    casual: {
      tokens: [
        T('ちょっと待って', 'ちょっとまって', 'chotto matte', 'hold on!', 0),
        PUNCT('！', 0),
        T('この', 'この', 'kono', 'this', 0),
        T('角度', 'かくど', 'kakudo', 'angle', 0),
        P('で', 'de', 'from', 0),
        T('撮る', 'とる', 'toru', 'shoot', 0),
        T('と', 'と', 'to', 'when', 0),
        T('めっちゃ', 'めっちゃ', 'metcha', 'super', 1),
        TARGET(1),
        T('じゃん', 'じゃん', 'jan', 'right?!', 2),
        PUNCT('！', 2),
      ],
      english: 'Wait a sec! Shooting from this angle makes it look super photogenic, right?!',
      nuance: 'Natural Shibuya café photo line using 映える (ばえる) grammatically.',
    },
    polite: {
      tokens: [
        T('明るい', 'あかるい', 'akarui', 'bright', 0),
        T('テラス席', 'てらすせき', 'terasu seki', 'terrace seat', 0),
        P('だと', 'da to', 'at', 0),
        PUNCT('、', 0),
        T('写真', 'しゃしん', 'shashin', 'photos', 1),
        P('が', 'ga', 'subject', 1),
        T('すごく', 'すごく', 'sugoku', 'really', 1),
        TARGET(1),
        T('んです', 'んです', 'n desu', 'actually do', 2),
        PUNCT('！', 2),
      ],
      english: 'At a bright terrace table, photos turn out super photogenic!',
      nuance: 'Polite café photography phrasing for 映える.',
    },
  },
  {
    characterId: 'hina',
    word: '電波',
    patternId: 'bespoke-hina-denpa',
    casual: {
      tokens: [
        T('ねえ', 'ねえ', 'nee', 'hey', 0),
        PUNCT('、', 0),
        T('この', 'この', 'kono', 'this', 0),
        T('地下', 'ちか', 'chika', 'basement', 0),
        T('カフェ', 'かふぇ', 'kafe', 'café', 0),
        T('ちょっと', 'ちょっと', 'chotto', 'kinda', 1),
        TARGET(1),
        T('弱くない', 'よわくない', 'yowakunai', 'isn’t it weak?', 2),
        PUNCT('？', 2),
        T('メッセージ', 'めっせーじ', 'messeeji', 'messages', 2),
        T('送れないよ', 'おくれないよ', 'okurenai yo', 'won’t send!', 2),
        PUNCT('！', 2),
      ],
      english: 'Hey, isn’t the cell signal kinda weak in this basement café? My messages won’t send!',
      nuance: 'Relatable smartphone context with an obvious clue for 電波 (でんぱ).',
    },
    polite: {
      tokens: [
        T('トンネル', 'とんねる', 'tonneru', 'tunnel', 0),
        P('に', 'ni', 'into', 0),
        T('入ったら', 'はいったら', 'haittara', 'once we entered', 0),
        PUNCT('、', 0),
        T('急に', 'きゅうに', 'kyuu ni', 'suddenly', 1),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('届かなくなりました', 'とどかなくなりました', 'todokanakunarimashita', 'stopped reaching', 2),
        PUNCT('。', 2),
      ],
      english: 'As soon as we entered the tunnel, the cell signal suddenly cut out.',
      nuance: 'Polite everyday phone context for 電波.',
    },
  },
  {
    characterId: 'hina',
    word: '似合う',
    patternId: 'bespoke-hina-niau',
    casual: {
      tokens: [
        T('えっ', 'えっ', 'e', 'whoa!', 0),
        PUNCT('、', 0),
        T('その', 'その', 'sono', 'that', 0),
        T('服', 'ふく', 'fuku', 'outfit', 0),
        T('マジで', 'まじで', 'maji de', 'seriously', 1),
        TARGET(1),
        T('じゃん', 'じゃん', 'jan', 'totally does!', 1),
        PUNCT('！', 1),
        T('絶対', 'ぜったい', 'zettai', 'definitely', 2),
        T('買ったほうがいいよ', 'かったほうがいいよ', 'katta hou ga ii yo', 'you should buy it!', 2),
        PUNCT('！', 2),
      ],
      english: 'Whoa, that outfit seriously looks great on you! You totally have to buy it!',
      nuance: 'Authentic Hina shopping compliment for 似合う (にあう).',
    },
    polite: {
      tokens: [
        T('明るい', 'あかるい', 'akarui', 'bright', 0),
        T('色', 'いろ', 'iro', 'color', 0),
        P('も', 'mo', 'also', 0),
        T('すごく', 'すごく', 'sugoku', 'really', 1),
        TARGET(1),
        T('と', 'と', 'to', 'that', 1),
        T('思いますよ', 'おもいますよ', 'omoimasu yo', 'I think!', 2),
        PUNCT('！', 2),
      ],
      english: 'I really think bright colors suit you well too!',
      nuance: 'Polite warm fashion compliment for 似合う.',
    },
  },
  {
    characterId: 'hina',
    word: '動画',
    patternId: 'bespoke-hina-douga',
    casual: {
      tokens: [
        T('ねえ', 'ねえ', 'nee', 'hey', 0),
        PUNCT('、', 0),
        T('昨日', 'きのう', 'kinou', 'yesterday', 0),
        T('送った', 'おくった', 'okutta', 'sent', 0),
        T('面白い', 'おもしろい', 'omoshiroi', 'hilarious', 1),
        TARGET(1),
        PUNCT('、', 1),
        T('もう', 'もう', 'mou', 'already', 2),
        T('見た', 'みた', 'mita', 'watched?', 2),
        PUNCT('？', 2),
      ],
      english: 'Hey, did you watch that hilarious video clip I sent you yesterday?',
      nuance: 'Natural teen chat context for 動画 (どうが).',
    },
    polite: {
      tokens: [
        T('旅行', 'りょこう', 'ryokou', 'trip', 0),
        P('の', 'no', 'of', 0),
        T('思い出', 'おもいで', 'omoide', 'memories', 0),
        P('を', 'o', 'object', 0),
        T('短い', 'みじかい', 'mijikai', 'short', 1),
        TARGET(1),
        P('に', 'ni', 'into', 1),
        T('まとめました', 'まとめました', 'matomemashita', 'edited together', 2),
        PUNCT('！', 2),
      ],
      english: 'I edited our trip memories together into a short video clip!',
      nuance: 'Polite social-sharing sentence for 動画.',
    },
  },
  {
    characterId: 'hina',
    word: '撮影',
    patternId: 'bespoke-hina-satsuei',
    casual: {
      tokens: [
        T('ピース', 'ぴーす', 'piisu', 'peace sign', 0),
        T('して', 'して', 'shite', 'flash a', 0),
        PUNCT('！', 0),
        T('原宿', 'はらじゅく', 'harajuku', 'Harajuku', 0),
        P('の', 'no', 'of', 0),
        T('真ん中', 'まんなか', 'mannaka', 'right in the middle', 0),
        P('で', 'de', 'in', 0),
        TARGET(1),
        T('しようよ', 'しようよ', 'shiyou yo', 'let’s snap one!', 2),
        PUNCT('！', 2),
      ],
      english: 'Flash a peace sign! Let’s take a photo right in the middle of Harajuku!',
      nuance: 'Directly aligned with Harajuku selfie scene for 撮影 (さつえい).',
    },
    polite: {
      tokens: [
        T('みんなで', 'みんなで', 'minna de', 'all together', 0),
        T('笑顔', 'えがお', 'egao', 'smiling faces', 0),
        P('で', 'de', 'with', 0),
        TARGET(1),
        T('できて', 'できて', 'dekite', 'able to do', 1),
        T('嬉しかったです', 'うれしかったです', 'ureshikatta desu', 'I was so happy', 2),
        PUNCT('！', 2),
      ],
      english: 'I was so happy we could snap a photo smiling all together!',
      nuance: 'Polite group-photo line for 撮影.',
    },
  },
  {
    characterId: 'hina',
    word: '元気',
    patternId: 'bespoke-hina-genki',
    casual: {
      tokens: [
        T('美味しい', 'おいしい', 'oishii', 'delicious', 0),
        T('もの', 'もの', 'mono', 'food', 0),
        T('食べたら', 'たべたら', 'tabetara', 'once I eat', 0),
        PUNCT('、', 0),
        T('一気に', 'いっきに', 'ikki ni', 'all at once', 1),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('出てきたよ', 'でてきたよ', 'dete kita yo', 'came right back!', 2),
        PUNCT('！', 2),
      ],
      english: 'After eating something delicious, all my energy came rushing right back!',
      nuance: 'Warm everyday Hina line for 元気 (げんき).',
    },
    polite: {
      tokens: [
        T('みんな', 'みんな', 'minna', 'everyone', 0),
        P('と', 'to', 'with', 0),
        T('話してる', 'はなしてる', 'hanashiteru', 'chatting', 0),
        T('と', 'と', 'to', 'when', 0),
        PUNCT('、', 0),
        T('いつも', 'いつも', 'itsumo', 'always', 1),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('もらえます', 'もらえます', 'moraemasu', 'get / receive', 2),
        PUNCT('！', 2),
      ],
      english: 'Chatting with everyone always fills me with energy!',
      nuance: 'Polite Hina phrasing for 元気.',
    },
  },
  {
    characterId: 'hina',
    word: '返信',
    patternId: 'bespoke-hina-henshin',
    casual: {
      tokens: [
        T('ごめん', 'ごめん', 'gomen', 'sorry!', 0),
        PUNCT('！', 0),
        T('授業中', 'じゅぎょうちゅう', 'jugyouchuu', 'during class', 0),
        T('だったから', 'だったから', 'datta kara', 'because I was', 0),
        TARGET(1),
        T('遅れちゃった', 'おくれちゃった', 'okurechatta', 'got delayed', 2),
        PUNCT('！', 2),
      ],
      english: 'Sorry! I was in class so my reply was a bit late!',
      nuance: 'Ultra-relatable school texting line for 返信 (へんしん).',
    },
    polite: {
      tokens: [
        T('すぐに', 'すぐに', 'sugu ni', 'right away', 0),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('くれて', 'くれて', 'kurete', 'giving me', 1),
        PUNCT('、', 1),
        T('ありがとうございます', 'ありがとうございます', 'arigatou gozaimasu', 'thank you so much', 2),
        PUNCT('！', 2),
      ],
      english: 'Thank you so much for replying right away!',
      nuance: 'Polite messaging gratitude for 返信.',
    },
  },

  // =========================================================================
  // SHIORI BESPOKE CONTEXT CARDS
  // =========================================================================
  {
    characterId: 'shiori',
    word: '似合う',
    patternId: 'bespoke-shiori-niau',
    casual: {
      tokens: [
        T('うぅ', 'うぅ', 'uu', 'ugh...', 0),
        PUNCT('…', 0),
        T('この', 'この', 'kono', 'this', 0),
        T('服', 'ふく', 'fuku', 'outfit', 0),
        PUNCT('、', 0),
        T('本当に', 'ほんとうに', 'hontou ni', 'really', 1),
        TARGET(1),
        T('かどうか', 'かどうか', 'ka dou ka', 'whether or not', 1),
        T('鏡の前', 'かがみのまえ', 'kagami no mae', 'in front of the mirror', 2),
        P('で', 'de', 'in front of', 2),
        T('迷ってる', 'まよってる', 'mayotteru', 'hesitating', 2),
        PUNCT('…', 2),
      ],
      english: 'Ugh... I’m stuck in front of the mirror wondering whether this outfit actually suits me...',
      nuance: 'Grammatically exact 似合うかどうか tied directly to Shiori’s mirror scene.',
    },
    polite: {
      tokens: [
        T('普段', 'ふだん', 'fudan', 'usually', 0),
        T('着ない', 'きない', 'kinai', 'don’t wear', 0),
        T('服', 'ふく', 'fuku', 'clothes', 0),
        T('なので', 'なので', 'na node', 'because it is', 0),
        PUNCT('、', 0),
        TARGET(1),
        T('か', 'か', 'ka', 'if', 1, { p: true }),
        T('少し', 'すこし', 'sukoshi', 'a little', 2),
        T('不安です', 'ふあんです', 'fuan desu', 'I’m uneasy', 2),
        PUNCT('…', 2),
      ],
      english: 'Since I don’t usually wear clothes like this, I’m a little nervous about whether it suits me...',
      nuance: 'Polite mirror-check self-consciousness for 似合う.',
    },
  },
  {
    characterId: 'shiori',
    word: '希少',
    patternId: 'bespoke-shiori-kishou',
    casual: {
      tokens: [
        T('ガラスケース', 'がらすけーす', 'garasu keesu', 'glass display case', 0),
        P('の', 'no', 'of', 0),
        T('奥', 'おく', 'oku', 'the back', 0),
        P('で', 'de', 'in', 0),
        PUNCT('、', 0),
        TARGET(1),
        T('な', 'な', 'na', 'linker', 1, { p: true }),
        T('初版', 'しょはん', 'shohan', 'first edition', 1),
        P('を', 'o', 'object', 1),
        T('見つけた', 'みつけた', 'mitsuketa', 'spotted', 2),
        PUNCT('…！', 2),
      ],
      english: 'I spotted a rare first-edition copy tucked in the back of the glass case...!',
      nuance: 'Directly matched to Akihabara glass-case scene with proper な-adj grammar.',
    },
    polite: {
      tokens: [
        T('状態', 'じょうたい', 'joutai', 'condition', 0),
        P('の', 'no', 'of', 0),
        T('良い', 'よい', 'yoi', 'good', 0),
        TARGET(1),
        T('な', 'な', 'na', 'linker', 1, { p: true }),
        T('ソフト', 'そふと', 'sofuto', 'game cartridge', 1),
        P('は', 'wa', 'topic', 1),
        T('なかなか', 'なかなか', 'nakanaka', 'hardly ever', 2),
        T('出ません', 'でません', 'demasen', 'shows up', 2),
        PUNCT('。', 2),
      ],
      english: 'A rare cartridge in good condition hardly ever turns up in shops.',
      nuance: 'Polite collector insight for 希少 (きしょう).',
    },
  },
  {
    characterId: 'shiori',
    word: '保管',
    patternId: 'bespoke-shiori-hokan',
    casual: {
      tokens: [
        T('大切な', 'たいせつな', 'taisetsu na', 'precious', 0),
        T('絶版漫画', 'ぜっぱんまんが', 'zeppan manga', 'out-of-print manga', 0),
        P('は', 'wa', 'topic', 0),
        PUNCT('、', 0),
        T('日焼け', 'ひやけ', 'hiyake', 'sun-fading', 1),
        T('しないよう', 'しないよう', 'shinai you', 'so it won’t', 1),
        T('暗所', 'あんしょ', 'ansho', 'dark spot', 1),
        P('で', 'de', 'in', 1),
        TARGET(2),
        T('してるんだ', 'してるんだ', 'shiteru nda', 'I keep it', 2),
        PUNCT('。', 2),
      ],
      english: 'I keep my precious out-of-print manga stored in a dark spot so it never sun-fades.',
      nuance: 'Authentic collector context for 保管 (ほかん).',
    },
    polite: {
      tokens: [
        T('箱', 'はこ', 'hako', 'box', 0),
        P('と', 'to', 'and', 0),
        T('説明書', 'せつめいしょ', 'setsumeisho', 'manual', 0),
        P('も', 'mo', 'also', 0),
        T('一緒に', 'いっしょに', 'issho ni', 'together', 1),
        T('丁寧に', 'ていねいに', 'teinei ni', 'carefully', 1),
        TARGET(2),
        T('しています', 'しています', 'shite imasu', 'am keeping', 2),
        PUNCT('。', 2),
      ],
      english: 'I carefully store the original box and manual together as well.',
      nuance: 'Polite archival collector care for 保管.',
    },
  },
  {
    characterId: 'shiori',
    word: '不具合',
    patternId: 'bespoke-shiori-fuguai',
    casual: {
      tokens: [
        T('更新', 'こうしん', 'koushin', 'update', 0),
        P('の', 'no', 'of', 0),
        T('あと', 'あと', 'ato', 'after', 0),
        P('に', 'ni', 'after', 0),
        T('変な', 'へんな', 'hen na', 'weird', 1),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('出たから', 'でたから', 'deta kara', 'popped up, so', 1),
        PUNCT('、', 1),
        T('原因', 'げんいん', 'gen’in', 'cause', 2),
        P('を', 'o', 'object', 2),
        T('メモした', 'めもした', 'memo shita', 'jotted down', 2),
        T('よ', 'よ', 'yo', 'casual note', 2),
        PUNCT('。', 2),
      ],
      english: 'A weird glitch popped up after the update, so I jotted down what caused it.',
      nuance: 'Logical tech-savvy Shiori line for 不具合 (ふぐあい).',
    },
    polite: {
      tokens: [
        T('同じ', 'おなじ', 'onaji', 'the same', 0),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('起きないか', 'おきないか', 'okinai ka', 'whether it recurs', 1),
        PUNCT('、', 1),
        T('もう一度', 'もういちど', 'mou ichido', 'once more', 2),
        T('テスト', 'てすと', 'tesuto', 'test', 2),
        T('しました', 'しました', 'shimashita', 'ran', 2),
        PUNCT('。', 2),
      ],
      english: 'I ran another test to make sure the same bug doesn’t happen again.',
      nuance: 'Polite debugging remark for 不具合.',
    },
  },
  {
    characterId: 'shiori',
    word: '隠れる',
    patternId: 'bespoke-shiori-kakureru',
    casual: {
      tokens: [
        T('知り合い', 'しりあい', 'shiriai', 'someone I know', 0),
        P('を', 'o', 'object', 0),
        T('見かける', 'みかける', 'mikakeru', 'spot', 0),
        T('と', 'と', 'to', 'whenever', 0),
        PUNCT('、', 0),
        T('つい', 'つい', 'tsui', 'instinctively', 1),
        T('本棚', 'ほんだな', 'hondana', 'bookshelf', 1),
        P('の', 'no', 'of', 1),
        T('陰', 'かげ', 'kage', 'behind', 1),
        P('に', 'ni', 'behind', 1),
        TARGET(2),
        T('癖', 'くせ', 'kuse', 'habit', 2),
        T('が', 'が', 'ga', 'subject', 2, { p: true }),
        T('ある', 'ある', 'aru', 'have', 2),
        PUNCT('…', 2),
      ],
      english: 'Whenever I spot someone I know, I have this habit of instinctively ducking behind a bookshelf...',
      nuance: 'In-character shy Book-Off instinct for 隠れる (かくれる).',
    },
    polite: {
      tokens: [
        T('人目', 'ひとめ', 'hitome', 'other people’s eyes', 0),
        P('を', 'o', 'object', 0),
        T('避けて', 'さけて', 'sakete', 'avoiding', 0),
        T('柱の陰', 'はしらのかげ', 'hashira no kage', 'behind a pillar', 1),
        P('に', 'ni', 'behind', 1),
        TARGET(2),
        T('こと', 'こと', 'koto', 'times', 2),
        P('が', 'ga', 'subject', 2),
        T('あります', 'あります', 'arimasu', 'sometimes do', 2),
        PUNCT('…', 2),
      ],
      english: 'Sometimes I duck behind a pillar just to stay out of sight...',
      nuance: 'Polite introvert admission for 隠れる.',
    },
  },
  {
    characterId: 'shiori',
    word: '表示',
    patternId: 'bespoke-shiori-hyouji',
    casual: {
      tokens: [
        T('二枚', 'にまい', 'nimai', 'two', 0),
        P('の', 'no', 'of', 0),
        T('モニター', 'もにたー', 'monitaa', 'monitors', 0),
        P('に', 'ni', 'on', 0),
        T('数式', 'すうしき', 'suushiki', 'equations', 1),
        P('を', 'o', 'object', 1),
        T('並べて', 'ならべて', 'narabete', 'side by side', 1),
        TARGET(2),
        T('する', 'する', 'suru', 'do', 2),
        T('と', 'と', 'to', 'when', 2),
        T('見やすい', 'みやすい', 'miyasui', 'easy to read', 2),
        T('んだ', 'んだ', 'nda', 'you see', 2),
        PUNCT('。', 2),
      ],
      english: 'Displaying the equations side by side across two monitors makes them way easier to read.',
      nuance: 'Directly aligned with Shiori’s dual-monitor proof scene for 表示 (ひょうじ).',
    },
    polite: {
      tokens: [
        T('画面', 'がめん', 'gamen', 'screen', 0),
        P('の', 'no', 'of', 0),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('小さかった', 'ちいさかった', 'chiisakatta', 'was small', 1),
        T('ので', 'ので', 'node', 'so', 1),
        PUNCT('、', 1),
        T('文字', 'もじ', 'moji', 'text', 2),
        P('を', 'o', 'object', 2),
        T('大きくしました', 'おおきくしました', 'ookiku shimashita', 'enlarged', 2),
        PUNCT('。', 2),
      ],
      english: 'The display output on the screen was tiny, so I bumped up the text size.',
      nuance: 'Polite PC setup remark for 表示.',
    },
  },
  {
    characterId: 'shiori',
    word: '容量',
    patternId: 'bespoke-shiori-youryou',
    casual: {
      tokens: [
        T('セーブデータ', 'せーぶでーた', 'seebu deeta', 'save files', 0),
        P('と', 'to', 'and', 0),
        T('画像', 'がぞう', 'gazou', 'images', 0),
        P('で', 'de', 'with', 0),
        PUNCT('、', 0),
        T('ディスク', 'でぃすく', 'disuku', 'drive', 1),
        P('の', 'no', 'of', 1),
        TARGET(1),
        P('が', 'ga', 'subject', 1),
        T('もう', 'もう', 'mou', 'already', 2),
        T('ギリギリ', 'ぎりぎり', 'girigiri', 'almost full', 2),
        T('だ', 'だ', 'da', 'is', 2),
        PUNCT('…', 2),
      ],
      english: 'Between save files and screenshots, my drive’s storage capacity is already almost full...',
      nuance: 'Spot-on PC context for 容量 (ようりょう).',
    },
    polite: {
      tokens: [
        T('新しい', 'あたらしい', 'atarashii', 'new', 0),
        T('ゲーム', 'げーむ', 'geemu', 'game', 0),
        P('を', 'o', 'object', 0),
        T('入れる', 'いれる', 'ireru', 'install', 0),
        T('前', 'まえ', 'mae', 'before', 0),
        P('に', 'ni', 'before', 0),
        PUNCT('、', 0),
        T('空き', 'あき', 'aki', 'free', 1),
        TARGET(1),
        P('を', 'o', 'object', 1),
        T('確認しました', 'かくにんしました', 'kakunin shimashita', 'checked', 2),
        PUNCT('。', 2),
      ],
      english: 'Before installing the new game, I checked my free storage capacity.',
      nuance: 'Polite PC storage check for 容量.',
    },
  },
  {
    characterId: 'shiori',
    word: '尊い',
    patternId: 'bespoke-shiori-toutoi',
    casual: {
      tokens: [
        T('あの', 'あの', 'ano', 'that', 0),
        T('終盤', 'しゅうばん', 'shuuban', 'final act', 0),
        P('の', 'no', 'of', 0),
        T('掛け合い', 'かけあい', 'kakeai', 'back-and-forth dialogue', 0),
        PUNCT('、', 0),
        T('何度', 'なんど', 'nando', 'how many times', 1),
        T('見ても', 'みても', 'mitemo', 'even rewatching', 1),
        TARGET(2),
        T('んだよね', 'んだよね', 'nda yo ne', 'it really is', 2),
        PUNCT('…', 2),
      ],
      english: 'No matter how many times I replay that final-act scene, it’s just so precious...',
      nuance: 'Authentic otaku slang use of 尊い (とうとい).',
    },
    polite: {
      tokens: [
        T('作品', 'さくひん', 'sakuhin', 'story / work', 0),
        P('の', 'no', 'of', 0),
        T('ラスト', 'らすと', 'rasuto', 'ending', 0),
        P('が', 'ga', 'subject', 0),
        T('あまりに', 'あまりに', 'amari ni', 'so overwhelmingly', 1),
        TARGET(1),
        T('ので', 'ので', 'node', 'that', 1),
        PUNCT('、', 1),
        T('言葉', 'ことば', 'kotoba', 'words', 2),
        P('が', 'ga', 'subject', 2),
        T('出ませんでした', 'でませんでした', 'demasen deshita', 'failed me', 2),
        PUNCT('。', 2),
      ],
      english: 'The story’s ending was so deeply moving that I was left speechless.',
      nuance: 'Polite emotional otaku praise for 尊い.',
    },
  },
];

const BESPOKE_LOOKUP = new Map<string, BespokeSentenceEntry>();
for (const item of BESPOKE_HEROINE_SENTENCES) {
  BESPOKE_LOOKUP.set(`${item.characterId}:${item.word}`, item);
}

export function findBespokeSentence(
  characterId: StarterCharacterId,
  word: string
): BespokeSentenceEntry | null {
  return BESPOKE_LOOKUP.get(`${characterId}:${word}`) ?? null;
}

export function materializeBespokeTokens(
  specs: BespokeBuiltTokens,
  wordTokens: (chunkId: number) => BetaSentenceToken[]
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
  return {
    tokens,
    fullNative: tokens.map((t) => t.kanjiForm).join(''),
    fullHiragana: tokens.map((t) => t.hiragana).join(''),
  };
}

export function buildBespokeVariantPair(
  entry: BespokeSentenceEntry,
  wordTokens: (chunkId: number) => BetaSentenceToken[]
): { casual: BetaSentenceVariant; polite: BetaSentenceVariant } {
  const cas = materializeBespokeTokens(entry.casual.tokens, wordTokens);
  const pol = materializeBespokeTokens(entry.polite.tokens, wordTokens);
  return {
    casual: {
      tokens: cas.tokens,
      fullNative: cas.fullNative,
      fullHiragana: cas.fullHiragana,
      english: entry.casual.english,
      nuanceNote: entry.casual.nuance,
    },
    polite: {
      tokens: pol.tokens,
      fullNative: pol.fullNative,
      fullHiragana: pol.fullHiragana,
      english: entry.polite.english,
      nuanceNote: entry.polite.nuance,
    },
  };
}
