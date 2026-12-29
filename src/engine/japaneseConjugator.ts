// =============================================================================
// KUROGANE - PRODUCTIVE JAPANESE MORPHOLOGY & OPEN LEXICON CONJUGATION ENGINE
// Pure TypeScript (zero CSS/DOM imports) so Node ESM tests load cleanly.
//
// Covers:
// - Godan verbs (all 9 endings: う, く, ぐ, す, つ, ぬ, ぶ, む, る) + exceptions
//   (行く, ある, おっしゃる, くださる, いらっしゃる, なさる, ござる, 問う/乞う)
// - Ichidan verbs (る-drop + explicit context notes for られる ambiguity)
// - Irregular verbs (する + productive する compounds, 来る + compounds)
// - い-adjectives (incl. いい/よい/かっこいい; NEVER attaches verb potential!)
// - な-adjectives (だ/です, じゃない/ではない, だった/でした, で, な, に, なら)
// - Nouns / copula (だ/です, の attributive, negative, past, past neg, で, なら)
// - Open searchable vocabulary index across CONJUGATION_DRILLS, LIVING_SENSE_LEXICON,
//   ALL_LEXICON_ENTRIES, and save.fieldArchive entries (zero arbitrary caps).
// =============================================================================

import { CONJUGATION_DRILLS, type ConjugationEntry } from '../data/livingGrammarData';
import { ALL_LEXICON_ENTRIES } from '../data/lexiconIndex';
import { LIVING_SENSE_LEXICON, type LivingInflectionClass } from '../data/livingSenseLexicon';
import type { PlayerSaveData } from '../types/kanji';
import { kanaToRomaji, katakanaToHiragana } from '../utils/japanese';

export type ConjugationWordClass =
  | 'godan'
  | 'ichidan'
  | 'suru'
  | 'kuru'
  | 'i_adj'
  | 'na_adj'
  | 'noun_copula';

export type GodanEnding = 'う' | 'く' | 'ぐ' | 'す' | 'つ' | 'ぬ' | 'ぶ' | 'む' | 'る';

export type ConjugationException =
  | 'none'
  | 'iku'
  | 'aru'
  | 'ii_yoi'
  | 'kudasaru'
  | 'nasaru'
  | 'ossharu'
  | 'irassharu'
  | 'gozaru'
  | 'tou_kou'
  | 'suru_irr'
  | 'kuru_irr';

export type ConjugationFormFamily =
  | 'inflection'
  | 'aspect'
  | 'construction'
  | 'mood_voice'
  | 'conditional'
  | 'modifier';

export type ConjugationBand = 'Foundation' | 'Everyday' | 'Social' | 'Media/Advanced';

export type ConjugationFormKey =
  | 'dict'
  | 'masu_stem'
  | 'plain_nonpast'
  | 'plain_neg'
  | 'plain_past'
  | 'plain_past_neg'
  | 'polite_nonpast'
  | 'polite_neg'
  | 'polite_past'
  | 'polite_past_neg'
  | 'te'
  | 'te_iru'
  | 'te_ita'
  | 'te_inai'
  | 'te_inakatta'
  | 'te_imasu'
  | 'te_imasen'
  | 'te_imashita'
  | 'te_imasendeshita'
  | 'te_iru_casual'
  | 'te_ita_casual'
  | 'tai'
  | 'tai_neg'
  | 'tai_past'
  | 'te_kudasai'
  | 'naide_kudasai'
  | 'te_mo_ii'
  | 'te_wa_ikenai'
  | 'nakereba_naranai'
  | 'nakute_mo_ii'
  | 'te_oku'
  | 'te_miru'
  | 'te_shimau'
  | 'te_shimau_casual'
  | 'potential'
  | 'potential_polite'
  | 'volitional'
  | 'volitional_polite'
  | 'cond_to'
  | 'cond_ba'
  | 'cond_tara'
  | 'cond_nara'
  | 'passive'
  | 'causative'
  | 'causative_passive'
  | 'imperative'
  | 'attributive'
  | 'adverbial'
  | 'sugiru'
  | 'sou_visual'
  | 'nominal_no'
  | 'nominal_koto';

export interface ConjugationFormResult {
  key: ConjugationFormKey;
  label: string;
  jpLabel: string;
  family: ConjugationFormFamily;
  band: ConjugationBand;
  isConstruction: boolean;
  register: 'plain' | 'polite' | 'casual' | 'neutral';
  applicable: boolean;
  stem: string;
  changedKana: string;
  tail: string;
  surface: string;
  reading: string;
  readingStem: string;
  readingChanged: string;
  readingTail: string;
  grammaticalClass: ConjugationWordClass;
  meaningHint: string;
  notes: string;
  contractionNote?: string;
  altSurfaces?: string[];
  altReadings?: string[];
}

export interface ConjugationLexeme {
  id: string;
  surface: string;
  reading: string;
  meaning: string;
  wordClass: ConjugationWordClass;
  godanEnding?: GodanEnding;
  exception: ConjugationException;
  source: 'drill_curated' | 'sense_lexicon' | 'field_archive' | 'lexicon_auto' | 'custom';
  confidence: 'verified' | 'heuristic';
  legacyDrillId?: string;
  senseId?: string;
  disambiguationNote?: string;
  transitivityNote?: string;
}

export interface AmbiguousCandidate {
  surface: string;
  reading: string;
  meaning: string;
  wordClass: ConjugationWordClass;
  godanEnding?: GodanEnding;
  exception: ConjugationException;
  note: string;
}

export interface PolarityAspectMatrixRow {
  rowId: 'plain' | 'polite' | 'plain_prog' | 'polite_prog';
  label: string;
  jpLabel: string;
  nonpastAff: ConjugationFormResult | null;
  nonpastNeg: ConjugationFormResult | null;
  pastAff: ConjugationFormResult | null;
  pastNeg: ConjugationFormResult | null;
  note?: string;
}

export interface SubjectParadigmRow {
  personLabel: string;
  pronounNote: string;
  topicSurface: string;
  affNonpast: string;
  negNonpast: string;
  politeQuestion: string;
  invitationNegQ: string;
  casualNegQ: string;
}

export const WORD_CLASS_META: Record<
  ConjugationWordClass,
  { label: string; shortLabel: string; jp: string; accent: string; summary: string }
> = {
  godan: {
    label: 'Godan Verb (五段)',
    shortLabel: 'Godan',
    jp: '五段動詞',
    accent: '#38bdf8',
    summary: 'Shifts final consonant row across a / i / u / e / o vowels plus て/た sound changes.',
  },
  ichidan: {
    label: 'Ichidan Verb (一段)',
    shortLabel: 'Ichidan',
    jp: '一段動詞',
    accent: '#34d399',
    summary: 'Drops final る cleanly before attaching endings. Watch られる meaning in context.',
  },
  suru: {
    label: 'Irregular する Verb',
    shortLabel: 'する Irreg.',
    jp: 'サ変動詞',
    accent: '#f59e0b',
    summary: 'Uses irregular stems し / さ / せ and potential できる. Powers productive compounds.',
  },
  kuru: {
    label: 'Irregular 来る Verb',
    shortLabel: '来る Irreg.',
    jp: 'カ変動詞',
    accent: '#fb7185',
    summary: 'Kanji 来 shifts reading between く, き, and こ across inflections.',
  },
  i_adj: {
    label: 'い-Adjective',
    shortLabel: 'い-Adj',
    jp: 'い形容詞',
    accent: '#a78bfa',
    summary: 'Inflects directly (くない / かった / くて / く). Never takes verb potential endings.',
  },
  na_adj: {
    label: 'な-Adjective',
    shortLabel: 'な-Adj',
    jp: 'な形容詞',
    accent: '#f472b6',
    summary: 'Uses copular endings (だ/です, じゃない, だった), な before nouns, に as adverb.',
  },
  noun_copula: {
    label: 'Noun / Copula',
    shortLabel: 'Noun + だ',
    jp: '名詞・コピュラ',
    accent: '#67e8f9',
    summary: 'Attaches copula だ/です, の before nouns, じゃない, だった, なら. No verb potential.',
  },
};

export const GODAN_ENDINGS: readonly GodanEnding[] = [
  'う',
  'く',
  'ぐ',
  'す',
  'つ',
  'ぬ',
  'ぶ',
  'む',
  'る',
] as const;

interface GodanRowTable {
  a: string;
  i: string;
  u: string;
  e: string;
  o: string;
  te: string;
  ta: string;
  teNote: string;
}

const GODAN_TABLE: Record<GodanEnding, GodanRowTable> = {
  う: { a: 'わ', i: 'い', u: 'う', e: 'え', o: 'お', te: 'って', ta: 'った', teNote: 'う/つ/る verbs assimilate to small っ + て/た. Negative uses わ (never あ).' },
  つ: { a: 'た', i: 'ち', u: 'つ', e: 'て', o: 'と', te: 'って', ta: 'った', teNote: 'つ shifts to ち before ます and small っ + て/た.' },
  る: { a: 'ら', i: 'り', u: 'る', e: 'れ', o: 'ろ', te: 'って', ta: 'った', teNote: 'Godan る verbs use small っ + て/た (unlike ichidan る-drop).' },
  く: { a: 'か', i: 'き', u: 'く', e: 'け', o: 'こ', te: 'いて', ta: 'いた', teNote: 'Regular く softens to いて/いた (exception: 行く -> 行って/行った).' },
  ぐ: { a: 'が', i: 'ぎ', u: 'ぐ', e: 'げ', o: 'ご', te: 'いで', ta: 'いだ', teNote: 'Voiced ぐ keeps voicing in いで/いだ.' },
  す: { a: 'さ', i: 'し', u: 'す', e: 'せ', o: 'そ', te: 'して', ta: 'した', teNote: 'す shifts cleanly to し + て/た without small っ.' },
  ぬ: { a: 'な', i: 'に', u: 'ぬ', e: 'ね', o: 'の', te: 'んで', ta: 'んだ', teNote: 'ぬ/ぶ/む nasalize to んで/んだ.' },
  ぶ: { a: 'ば', i: 'び', u: 'ぶ', e: 'べ', o: 'ぼ', te: 'んで', ta: 'んだ', teNote: 'ぶ shares the nasal んで/んだ group with む and ぬ.' },
  む: { a: 'ま', i: 'み', u: 'む', e: 'め', o: 'も', te: 'んで', ta: 'んだ', teNote: 'む shares the nasal んで/んだ group with ぶ and ぬ.' },
};

// Known godan verbs ending in -iru / -eru that learners often mistake for ichidan
const GODAN_IRU_ERU_READINGS = new Set<string>([
  'はいる', 'はしる', 'しる', 'すべる', 'ける', 'しゃべる', 'あせる',
  'かぎる', 'にぎる', 'まいる', 'ちる', 'てる', 'のる', 'ふる', 'なる',
  'とる', 'やる', 'つくる', 'おわる', 'かわる', 'しまる', 'わかる',
  'あつまる', 'はじまる', 'みつかる', 'かぶる', 'くばる', 'さわる',
  'すわる', 'のぼる', 'はかる', 'ひかる', 'ひろがる', 'まがる', 'もどる',
  'よる', 'わたる', 'ふとる', 'こまる', 'とまる', 'まもる', 'のこる',
  'おくる', 'おこる', 'かざる', 'うらがえる', 'あざける', 'さえぎる',
  'くつがえる', 'よみがえる', 'ひるがえる', 'ののしる', 'いじる', 'ちぎる',
  'まじる', 'みなぎる', 'ねじる', 'ほじる', 'かじる', 'くびる', 'そしる',
  'はびこる', 'うらぎる', 'ふける', 'へりくだる', 'あやつる', 'つまずく',
  'おちいる', 'よこぎる', 'ふりかえる', 'わきかえる', 'しげる', 'おいしげる',
  'みいる', 'うねる', 'しずまる',
]);

// Explicit kanji-verified godan -iru/-eru verbs (safe even when sharing hiragana with ichidan verbs!)
const STRICT_GODAN_KANJI = new Set<string>([
  '帰る', '入る', '走る', '知る', '切る', '要る', '減る', '練る',
  '滑る', '蹴る', '喋る', '焦る', '限る', '握る', '参る', '散る',
  '照る', '覆る', '蘇る', '翻る', '遮る', '罵る', '嘲る',
  '裏切る', '横切る', '混じる', '齧る', '捻る', '陥る',
  '振り返る', '沸き返る', '茂る', '生い茂る', '滋る', '魅入る',
  '翔る', '畝る', '湿る', '鎮まる', '籠もる', '弄る', '煎る', '鋳る',
]);

// Explicit kanji-verified ichidan -iru/-eru verbs (prevents homophone collisions like 占める/締める/絞める vs 湿る!)
const STRICT_ICHIDAN_KANJI = new Set<string>([
  'いる', '居る', '変える', '換える', '替える', '代える', '買える',
  '着る', '経る', '寝る', '見る', '診る', '観る', '似る', '煮る',
  '占める', '締める', '絞める', '信じる', '閉じる', '通り過ぎる',
  '浴びる', '恥じる', '羞じる', '尽きる', '垣間見る', '顧みる',
  '飽きる', '懲りる', '綻びる', '焙じる', '鎮める', '満ちる',
  '伸びる', '延びる', '起きる', '落ちる', '降りる', '借りる',
  '感じる', '演じる', '命じる', '禁じる', '応じる', '生じる',
  '報いる', '悔いる', '率いる', '用いる', '老いる', '強いる',
]);

// Verified everyday & literary na-adjectives (prevents falling through to noun_copula!)
const KNOWN_NA_ADJ_SET = new Set<string>([
  '上手', '下手', '得意', '苦手', '大丈夫', '便利', '不便', '静か', '賑やか',
  '穏やか', '伸びやか', '華やか', '鮮やか', '爽やか', '滑らか', '柔らか', '細やか',
  '好き', '大好き', '嫌い', '大嫌い', '元気', '有名', '綺麗', 'きれい',
  '親切', '丁寧', '自由', '安全', '危険', '健康', '自然', '必要', '無理',
  '平和', '清潔', '不潔', '上品', '下品', '真剣', '真面目', '誠実', '正直',
  '素直', '器用', '不器用', '可能', '不可能', '簡単', '複雑', '重要', '大事',
  '特別', '普通', '当然', '正確', '明確', '適切', '曖昧', '残念', '安心',
  '心配', '不安', '不満', '満足', '退屈', '迷惑', '豪華', '質素', '派手',
  '地味', '頑丈', '優秀', '勇敢', '冷静', '必死', '暇', '楽', '素敵',
  '気軽', '可憐', '拙劣', '稚拙', '旺盛', '緻密', '摯実', '貞淑', '不穏',
  '穏便', '凄艶', '須要', '周到', '慎重', '巧み', '色々', '本気', '失礼',
  '雅', '頑固', '繊細', '大胆', '単純', '素朴', '純朴', '閑静', '懇切',
  '簡易', '丁重', '簡素', '著名', '肝要', '緩徐', '健やか', '丈夫', '贅沢',
  '幸い', '豊か', '確か', '明らか', '稀', 'まれ', '変', '妙', '嫌',
]);

// Verified い-adjectives that might otherwise miss keyword matching
const KNOWN_I_ADJ_SET = new Set<string>([
  'いい', 'よい', '良い', 'かっこいい', '格好良い', '黄色い', '暖かい', '温かい',
  '麗しい', '心地よい', '細かい', '旨い', 'うまい', '恭しい', '生々しい',
  '愛らしい', '心細い', '可愛い', 'かわいい', '美しい', '優しい', '嬉しい',
  '悲しい', '楽しい', '美味しい', 'おいしい', '切ない', '愛おしい', '眩しい',
  '気まずい', '潔い', '慌ただしい', '宜しい', '卑しい', '堆い', '心温かい',
  '手広い', '浅黒い', '堅い', '硬い', '迅い', '昏い', '眩い', '耳聡い', '目聡い',
]);

const HONORIFIC_EXCEPTIONS: Record<string, ConjugationException> = {
  くださる: 'kudasaru',
  下さる: 'kudasaru',
  なさる: 'nasaru',
  為さる: 'nasaru',
  おっしゃる: 'ossharu',
  仰る: 'ossharu',
  いらっしゃる: 'irassharu',
  ござる: 'gozaru',
};

const KANA_ICHIDAN_ENDINGS = /[いきぎしじちぢにひびぴみりえけげせぜてでねへべぺめれ]る$/;
const GODAN_ENDINGS_SET = new Set<string>(GODAN_ENDINGS);

/** Explicit transparent disambiguation pairs for homographs/near-homographs. */
export const AMBIGUOUS_VERB_PAIRS: Record<string, AmbiguousCandidate[]> = {
  かえる: [
    {
      surface: '帰る',
      reading: 'かえる',
      meaning: 'return home',
      wordClass: 'godan',
      godanEnding: 'る',
      exception: 'none',
      note: 'Godan る-verb: 帰ります / 帰らない / 帰った (NEVER 帰ます!).',
    },
    {
      surface: '変える',
      reading: 'かえる',
      meaning: 'change something (transitive)',
      wordClass: 'ichidan',
      exception: 'none',
      note: 'Ichidan verb: 変えます / 変えない / 変えた.',
    },
    {
      surface: '買える',
      reading: 'かえる',
      meaning: 'can buy (potential of 買う)',
      wordClass: 'ichidan',
      exception: 'none',
      note: 'Potential verbs conjugate like ichidan: 買えます / 買えない.',
    },
  ],
  帰る: [
    {
      surface: '帰る',
      reading: 'かえる',
      meaning: 'return home',
      wordClass: 'godan',
      godanEnding: 'る',
      exception: 'none',
      note: 'Looks like ichidan (-eru) but is godan: 帰ります / 帰った.',
    },
    {
      surface: '変える',
      reading: 'かえる',
      meaning: 'change something',
      wordClass: 'ichidan',
      exception: 'none',
      note: 'Contrast with homophone 変える (ichidan): 変えます / 変えた.',
    },
  ],
  変える: [
    {
      surface: '変える',
      reading: 'かえる',
      meaning: 'change something',
      wordClass: 'ichidan',
      exception: 'none',
      note: 'Ichidan verb: 変えます / 変えない / 変えた.',
    },
    {
      surface: '帰る',
      reading: 'かえる',
      meaning: 'return home',
      wordClass: 'godan',
      godanEnding: 'る',
      exception: 'none',
      note: 'Contrast with homophone 帰る (godan): 帰ります / 帰った.',
    },
  ],
  いる: [
    {
      surface: '居る',
      reading: 'いる',
      meaning: 'exist / be present (animate)',
      wordClass: 'ichidan',
      exception: 'none',
      note: 'Ichidan verb: います / いない / いた.',
    },
    {
      surface: '要る',
      reading: 'いる',
      meaning: 'need / require',
      wordClass: 'godan',
      godanEnding: 'る',
      exception: 'none',
      note: 'Godan る-verb: いります / いらない / いった (e.g. 袋はいりません).',
    },
  ],
  要る: [
    {
      surface: '要る',
      reading: 'いる',
      meaning: 'need / require',
      wordClass: 'godan',
      godanEnding: 'る',
      exception: 'none',
      note: 'Godan: いります / いらない / いった.',
    },
    {
      surface: 'いる',
      reading: 'いる',
      meaning: 'exist / be present (animate)',
      wordClass: 'ichidan',
      exception: 'none',
      note: 'Ichidan: います / いない / いた.',
    },
  ],
  きる: [
    {
      surface: '切る',
      reading: 'きる',
      meaning: 'cut',
      wordClass: 'godan',
      godanEnding: 'る',
      exception: 'none',
      note: 'Godan る-verb: 切ります / 切らない / 切った.',
    },
    {
      surface: '着る',
      reading: 'きる',
      meaning: 'wear (upper body clothes)',
      wordClass: 'ichidan',
      exception: 'none',
      note: 'Ichidan verb: 着ます / 着ない / 着た.',
    },
  ],
  切る: [
    {
      surface: '切る',
      reading: 'きる',
      meaning: 'cut',
      wordClass: 'godan',
      godanEnding: 'る',
      exception: 'none',
      note: 'Godan: 切ります / 切らない / 切った.',
    },
    {
      surface: '着る',
      reading: 'きる',
      meaning: 'wear (upper body)',
      wordClass: 'ichidan',
      exception: 'none',
      note: 'Ichidan: 着ます / 着ない / 着た.',
    },
  ],
  着る: [
    {
      surface: '着る',
      reading: 'きる',
      meaning: 'wear (upper body)',
      wordClass: 'ichidan',
      exception: 'none',
      note: 'Ichidan: 着ます / 着ない / 着た.',
    },
    {
      surface: '切る',
      reading: 'きる',
      meaning: 'cut',
      wordClass: 'godan',
      godanEnding: 'る',
      exception: 'none',
      note: 'Godan: 切ります / 切らない / 切った.',
    },
  ],
  へる: [
    {
      surface: '減る',
      reading: 'へる',
      meaning: 'decrease',
      wordClass: 'godan',
      godanEnding: 'る',
      exception: 'none',
      note: 'Godan: 減ります / 減らない / 減った.',
    },
    {
      surface: '経る',
      reading: 'へる',
      meaning: 'pass through / undergo',
      wordClass: 'ichidan',
      exception: 'none',
      note: 'Ichidan: 経ます / 経ない / 経た.',
    },
  ],
  ねる: [
    {
      surface: '寝る',
      reading: 'ねる',
      meaning: 'sleep / go to bed',
      wordClass: 'ichidan',
      exception: 'none',
      note: 'Ichidan: 寝ます / 寝ない / 寝た.',
    },
    {
      surface: '練る',
      reading: 'ねる',
      meaning: 'knead / refine a plan',
      wordClass: 'godan',
      godanEnding: 'る',
      exception: 'none',
      note: 'Godan: 練ります / 練らない / 練った.',
    },
  ],
  しめる: [
    {
      surface: '締める',
      reading: 'しめる',
      meaning: 'fasten / tighten (ichidan)',
      wordClass: 'ichidan',
      exception: 'none',
      note: 'Ichidan verb: 締めます / 締めない / 締めた.',
    },
    {
      surface: '占める',
      reading: 'しめる',
      meaning: 'occupy / account for (ichidan)',
      wordClass: 'ichidan',
      exception: 'none',
      note: 'Ichidan verb: 占めます / 占めない / 占めた.',
    },
    {
      surface: '湿る',
      reading: 'しめる',
      meaning: 'become damp (godan)',
      wordClass: 'godan',
      godanEnding: 'る',
      exception: 'none',
      note: 'Godan る-verb: 湿ります / 湿らない / 湿った.',
    },
  ],
  // Dual-class na-adjective / noun senses (default to na-adjective usage, switchable!)
  自由: [
    {
      surface: '自由',
      reading: 'じゆう',
      meaning: 'free / unrestricted (な-adj)',
      wordClass: 'na_adj',
      exception: 'none',
      note: 'な-adjective sense: 自由な時間 / 自由に / 自由じゃない.',
    },
    {
      surface: '自由',
      reading: 'じゆう',
      meaning: 'freedom / liberty (noun)',
      wordClass: 'noun_copula',
      exception: 'none',
      note: 'Noun sense: 自由の女神 / 自由を守る.',
    },
  ],
  安全: [
    {
      surface: '安全',
      reading: 'あんぜん',
      meaning: 'safe / secure (な-adj)',
      wordClass: 'na_adj',
      exception: 'none',
      note: 'な-adjective sense: 安全な場所 / 安全に / 安全じゃない.',
    },
    {
      surface: '安全',
      reading: 'あんぜん',
      meaning: 'safety (noun)',
      wordClass: 'noun_copula',
      exception: 'none',
      note: 'Noun sense: 安全の確認 / 安全第一.',
    },
  ],
  健康: [
    {
      surface: '健康',
      reading: 'けんこう',
      meaning: 'healthy (な-adj)',
      wordClass: 'na_adj',
      exception: 'none',
      note: 'な-adjective sense: 健康な体 / 健康じゃない.',
    },
    {
      surface: '健康',
      reading: 'けんこう',
      meaning: 'health (noun)',
      wordClass: 'noun_copula',
      exception: 'none',
      note: 'Noun sense: 健康の維持 / 健康を守る.',
    },
  ],
  自然: [
    {
      surface: '自然',
      reading: 'しぜん',
      meaning: 'natural (な-adj)',
      wordClass: 'na_adj',
      exception: 'none',
      note: 'な-adjective sense: 自然な日本語 / 自然に.',
    },
    {
      surface: '自然',
      reading: 'しぜん',
      meaning: 'nature (noun)',
      wordClass: 'noun_copula',
      exception: 'none',
      note: 'Noun sense: 自然の美しさ / 自然の中.',
    },
  ],
  必要: [
    {
      surface: '必要',
      reading: 'ひつよう',
      meaning: 'necessary / essential (な-adj)',
      wordClass: 'na_adj',
      exception: 'none',
      note: 'な-adjective sense: 必要な書類 / 必要じゃない.',
    },
    {
      surface: '必要',
      reading: 'ひつよう',
      meaning: 'necessity / need (noun)',
      wordClass: 'noun_copula',
      exception: 'none',
      note: 'Noun sense: 必要がない / 必要に応じる.',
    },
  ],
  無理: [
    {
      surface: '無理',
      reading: 'むり',
      meaning: 'impossible / unreasonable (な-adj)',
      wordClass: 'na_adj',
      exception: 'none',
      note: 'な-adjective sense: 無理な予定 / 無理に / 無理じゃない.',
    },
    {
      surface: '無理',
      reading: 'むり',
      meaning: 'overexertion / excess (noun)',
      wordClass: 'noun_copula',
      exception: 'none',
      note: 'Noun sense: 無理をしないで.',
    },
  ],
  平和: [
    {
      surface: '平和',
      reading: 'へいわ',
      meaning: 'peaceful (な-adj)',
      wordClass: 'na_adj',
      exception: 'none',
      note: 'な-adjective sense: 平和な毎日 / 平和に暮らす.',
    },
    {
      surface: '平和',
      reading: 'へいわ',
      meaning: 'peace (noun)',
      wordClass: 'noun_copula',
      exception: 'none',
      note: 'Noun sense: 平和を願う.',
    },
  ],
  失礼: [
    {
      surface: '失礼',
      reading: 'しつれい',
      meaning: 'rude / impolite (な-adj)',
      wordClass: 'na_adj',
      exception: 'none',
      note: 'な-adjective sense: 失礼な言い方 / 失礼でした.',
    },
    {
      surface: '失礼',
      reading: 'しつれい',
      meaning: 'impoliteness / discourtesy (noun)',
      wordClass: 'noun_copula',
      exception: 'none',
      note: 'Noun/expression sense: 失礼します / 失礼しました.',
    },
  ],
  本気: [
    {
      surface: '本気',
      reading: 'ほんき',
      meaning: 'serious / in earnest (な-adj)',
      wordClass: 'na_adj',
      exception: 'none',
      note: 'な-adjective sense: 本気な態度 / 本気で / 本気じゃない.',
    },
    {
      surface: '本気',
      reading: 'ほんき',
      meaning: 'seriousness / true intent (noun)',
      wordClass: 'noun_copula',
      exception: 'none',
      note: 'Noun sense: 本気を見せる / 本気の勝負.',
    },
  ],
  はいる: [
    {
      surface: '入る',
      reading: 'はいる',
      meaning: 'enter (godan)',
      wordClass: 'godan',
      godanEnding: 'る',
      exception: 'none',
      note: 'Classic godan -iru verb: 入ります / 入らない / 入った.',
    },
  ],
  しる: [
    {
      surface: '知る',
      reading: 'しる',
      meaning: 'come to know (godan)',
      wordClass: 'godan',
      godanEnding: 'る',
      exception: 'none',
      note: 'Godan -iru verb: 知ります / 知らない (NOT 知ない) / 知った.',
    },
  ],
  はしる: [
    {
      surface: '走る',
      reading: 'はしる',
      meaning: 'run (godan)',
      wordClass: 'godan',
      godanEnding: 'る',
      exception: 'none',
      note: 'Godan -iru verb: 走ります / 走らない / 走った.',
    },
  ],
};

function detectException(surface: string, reading: string, wordClass: ConjugationWordClass): ConjugationException {
  const s = surface.trim();
  const r = katakanaToHiragana(reading.trim());
  if (wordClass === 'suru') return 'suru_irr';
  if (wordClass === 'kuru') return 'kuru_irr';
  if (wordClass === 'godan') {
    if (s === '行く' || s === 'ゆく' || r === 'いく' || s.endsWith('行く')) return 'iku';
    if (s === 'ある' || s === '有る' || s === '在る') return 'aru';
    if (s === '問う' || s === '乞う' || r === 'とう' || r === 'こう') return 'tou_kou';
    if (HONORIFIC_EXCEPTIONS[s]) return HONORIFIC_EXCEPTIONS[s];
    if (HONORIFIC_EXCEPTIONS[r]) return HONORIFIC_EXCEPTIONS[r];
  }
  if (wordClass === 'i_adj') {
    if (
      s === 'いい' ||
      s === 'よい' ||
      s === '良い' ||
      s === '善い' ||
      s.endsWith('いい') && (s === 'かっこいい' || s === '格好いい' || s === '頭いい' || s === '仲いい' || s === '気分いい')
    ) {
      return 'ii_yoi';
    }
  }
  return 'none';
}

function makeForm(
  partial: Omit<
    ConjugationFormResult,
    'surface' | 'reading' | 'grammaticalClass'
  > & { surface?: string; reading?: string },
  wordClass: ConjugationWordClass
): ConjugationFormResult {
  const surface = partial.surface ?? `${partial.stem}${partial.changedKana}${partial.tail}`;
  const reading =
    partial.reading ?? `${partial.readingStem}${partial.readingChanged}${partial.readingTail}`;
  return {
    ...partial,
    surface,
    reading,
    grammaticalClass: wordClass,
  };
}

function makeNotApplicable(
  key: ConjugationFormKey,
  label: string,
  jpLabel: string,
  family: ConjugationFormFamily,
  band: ConjugationBand,
  wordClass: ConjugationWordClass,
  notes: string
): ConjugationFormResult {
  return {
    key,
    label,
    jpLabel,
    family,
    band,
    isConstruction: false,
    register: 'neutral',
    applicable: false,
    stem: '',
    changedKana: '',
    tail: '',
    surface: 'N/A',
    reading: '',
    readingStem: '',
    readingChanged: '',
    readingTail: '',
    grammaticalClass: wordClass,
    meaningHint: 'Not applicable to this word class',
    notes,
  };
}

function conjugateTeStemParts(lexeme: ConjugationLexeme): {
  stem: string;
  changed: string;
  rStem: string;
  rChanged: string;
  teNote: string;
} {
  const s = lexeme.surface;
  const r = lexeme.reading;

  if (lexeme.wordClass === 'godan') {
    const end = (lexeme.godanEnding ?? s.slice(-1)) as GodanEnding;
    const stem = s.slice(0, -1);
    const rStem = r.slice(0, -1);
    if (lexeme.exception === 'iku') {
      return {
        stem,
        changed: 'って',
        rStem,
        rChanged: 'って',
        teNote: 'Famous exception: 行く uses 行って / 行った instead of 行いて / 行いた.',
      };
    }
    if (lexeme.exception === 'tou_kou') {
      return {
        stem,
        changed: 'うて',
        rStem,
        rChanged: 'うて',
        teNote: 'Classical う-stem exception: 問う -> 問うて / 問うた (no small っ).',
      };
    }
    const tbl = GODAN_TABLE[end] ?? GODAN_TABLE['る'];
    return { stem, changed: tbl.te, rStem, rChanged: tbl.te, teNote: tbl.teNote };
  }
  if (lexeme.wordClass === 'ichidan') {
    return {
      stem: s.slice(0, -1),
      changed: 'て',
      rStem: r.slice(0, -1),
      rChanged: 'て',
      teNote: 'Ichidan drops final る and attaches て cleanly.',
    };
  }
  if (lexeme.wordClass === 'suru') {
    const prefix = s.endsWith('する') ? s.slice(0, -2) : '';
    const rPrefix = r.endsWith('する') ? r.slice(0, -2) : '';
    return {
      stem: prefix,
      changed: 'して',
      rStem: rPrefix,
      rChanged: 'して',
      teNote: 'Irregular する shifts to して.',
    };
  }
  if (lexeme.wordClass === 'kuru') {
    const prefix = s.endsWith('来る') ? s.slice(0, -2) : s.endsWith('くる') ? s.slice(0, -2) : '';
    const rPrefix = r.endsWith('くる') ? r.slice(0, -2) : '';
    const isKanji = s.endsWith('来る');
    return {
      stem: prefix + (isKanji ? '来' : ''),
      changed: 'て',
      rStem: rPrefix,
      rChanged: 'きて',
      teNote: 'Irregular 来る reads 来て (きて).',
    };
  }
  return { stem: s, changed: 'で', rStem: r, rChanged: 'で', teNote: '' };
}

function getVerbBaseParts(lexeme: ConjugationLexeme): {
  stem: string;
  rStem: string;
  masuStem: string;
  rMasuStem: string;
  naiStem: string;
  rNaiStem: string;
  potStem: string;
  rPotStem: string;
  volBase: string;
  rVolBase: string;
  baBase: string;
  rBaBase: string;
  impBase: string;
  rImpBase: string;
  passiveBase: string;
  rPassiveBase: string;
  causativeBase: string;
  rCausativeBase: string;
  taSurface: string;
  taReading: string;
  taStem: string;
  taChanged: string;
  rTaStem: string;
  rTaChanged: string;
  teNote: string;
} {
  const s = lexeme.surface;
  const r = lexeme.reading;

  if (lexeme.wordClass === 'godan') {
    const end = (lexeme.godanEnding ?? s.slice(-1)) as GodanEnding;
    const stem = s.slice(0, -1);
    const rStem = r.slice(0, -1);
    const tbl = GODAN_TABLE[end] ?? GODAN_TABLE['る'];
    const isHonorificI =
      lexeme.exception === 'kudasaru' ||
      lexeme.exception === 'nasaru' ||
      lexeme.exception === 'ossharu' ||
      lexeme.exception === 'irassharu' ||
      lexeme.exception === 'gozaru';
    const masuChanged = isHonorificI ? 'い' : tbl.i;
    const taChanged =
      lexeme.exception === 'iku'
        ? 'った'
        : lexeme.exception === 'tou_kou'
          ? 'うた'
          : tbl.ta;
    const teNote =
      lexeme.exception === 'iku'
        ? 'Exception: 行く uses 行った / 行って (never 行いた / 行いて).'
        : lexeme.exception === 'tou_kou'
          ? 'Classical exception: 問う -> 問うた / 問うて.'
          : tbl.teNote;
    const naiStem = lexeme.exception === 'aru' ? '' : stem + tbl.a;
    const rNaiStem = lexeme.exception === 'aru' ? '' : rStem + tbl.a;
    return {
      stem,
      rStem,
      masuStem: stem + masuChanged,
      rMasuStem: rStem + masuChanged,
      naiStem,
      rNaiStem,
      potStem: stem + tbl.e,
      rPotStem: rStem + tbl.e,
      volBase: stem + tbl.o + 'う',
      rVolBase: rStem + tbl.o + 'う',
      baBase: stem + tbl.e + 'ば',
      rBaBase: rStem + tbl.e + 'ば',
      impBase: isHonorificI ? stem + 'い' : stem + tbl.e,
      rImpBase: isHonorificI ? rStem + 'い' : rStem + tbl.e,
      passiveBase: stem + tbl.a + 'れる',
      rPassiveBase: rStem + tbl.a + 'れる',
      causativeBase: stem + tbl.a + 'せる',
      rCausativeBase: rStem + tbl.a + 'せる',
      taSurface: stem + taChanged,
      taReading: rStem + taChanged,
      taStem: stem,
      taChanged,
      rTaStem: rStem,
      rTaChanged: taChanged,
      teNote,
    };
  }

  if (lexeme.wordClass === 'ichidan') {
    const stem = s.slice(0, -1);
    const rStem = r.slice(0, -1);
    return {
      stem,
      rStem,
      masuStem: stem,
      rMasuStem: rStem,
      naiStem: stem,
      rNaiStem: rStem,
      potStem: stem + 'られ',
      rPotStem: rStem + 'られ',
      volBase: stem + 'よう',
      rVolBase: rStem + 'よう',
      baBase: stem + 'れば',
      rBaBase: rStem + 'れば',
      impBase: stem + 'ろ',
      rImpBase: rStem + 'ろ',
      passiveBase: stem + 'られる',
      rPassiveBase: rStem + 'られる',
      causativeBase: stem + 'させる',
      rCausativeBase: rStem + 'させる',
      taSurface: stem + 'た',
      taReading: rStem + 'た',
      taStem: stem,
      taChanged: '',
      rTaStem: rStem,
      rTaChanged: '',
      teNote: 'Ichidan drops final る before attaching た / て.',
    };
  }

  if (lexeme.wordClass === 'suru') {
    const prefix = s.endsWith('する') ? s.slice(0, -2) : '';
    const rPrefix = r.endsWith('する') ? r.slice(0, -2) : '';
    return {
      stem: prefix,
      rStem: rPrefix,
      masuStem: prefix + 'し',
      rMasuStem: rPrefix + 'し',
      naiStem: prefix + 'し',
      rNaiStem: rPrefix + 'し',
      potStem: prefix + 'でき',
      rPotStem: rPrefix + 'でき',
      volBase: prefix + 'しよう',
      rVolBase: rPrefix + 'しよう',
      baBase: prefix + 'すれば',
      rBaBase: rPrefix + 'すれば',
      impBase: prefix + 'しろ',
      rImpBase: rPrefix + 'しろ',
      passiveBase: prefix + 'される',
      rPassiveBase: rPrefix + 'される',
      causativeBase: prefix + 'させる',
      rCausativeBase: rPrefix + 'させる',
      taSurface: prefix + 'した',
      taReading: rPrefix + 'した',
      taStem: prefix,
      taChanged: 'し',
      rTaStem: rPrefix,
      rTaChanged: 'し',
      teNote: 'Irregular する shifts to した / して.',
    };
  }

  // kuru
  const isKanji = s.endsWith('来る');
  const prefix = s.endsWith('来る') || s.endsWith('くる') ? s.slice(0, -2) : '';
  const rPrefix = r.endsWith('くる') ? r.slice(0, -2) : '';
  const k = isKanji ? '来' : '';
  return {
    stem: prefix + k,
    rStem: rPrefix,
    masuStem: prefix + (isKanji ? '来' : 'き'),
    rMasuStem: rPrefix + 'き',
    naiStem: prefix + (isKanji ? '来' : 'こ'),
    rNaiStem: rPrefix + 'こ',
    potStem: prefix + (isKanji ? '来られ' : 'こられ'),
    rPotStem: rPrefix + 'こられ',
    volBase: prefix + (isKanji ? '来よう' : 'こよう'),
    rVolBase: rPrefix + 'こよう',
    baBase: prefix + (isKanji ? '来れば' : 'くれば'),
    rBaBase: rPrefix + 'くれば',
    impBase: prefix + (isKanji ? '来い' : 'こい'),
    rImpBase: rPrefix + 'こい',
    passiveBase: prefix + (isKanji ? '来られる' : 'こられる'),
    rPassiveBase: rPrefix + 'こられる',
    causativeBase: prefix + (isKanji ? '来させる' : 'こさせる'),
    rCausativeBase: rPrefix + 'こさせる',
    taSurface: prefix + (isKanji ? '来た' : 'きた'),
    taReading: rPrefix + 'きた',
    taStem: prefix + (isKanji ? '来' : ''),
    taChanged: isKanji ? '' : 'き',
    rTaStem: rPrefix,
    rTaChanged: 'き',
    teNote: 'Irregular 来る reads 来た (きた) / 来ない (こない) / 来られる (こられる).',
  };
}

function conjugateVerb(lexeme: ConjugationLexeme): Record<ConjugationFormKey, ConjugationFormResult> {
  const wc = lexeme.wordClass;
  const p = getVerbBaseParts(lexeme);
  const te = conjugateTeStemParts(lexeme);
  const teSurf = `${te.stem}${te.changed}`;
  const teRead = `${te.rStem}${te.rChanged}`;
  const teDropE = teSurf.slice(0, -1); // 待っ / 食べ / し / 来
  const teReadDropE = teRead.slice(0, -1);
  const teFinal = teSurf.slice(-1); // て or で
  const isAru = lexeme.exception === 'aru';
  const isGodan = wc === 'godan';
  const isIchidan = wc === 'ichidan';
  const isSuru = wc === 'suru';
  const isKuru = wc === 'kuru';
  const prefixSuru = isSuru && lexeme.surface.endsWith('する') ? lexeme.surface.slice(0, -2) : '';
  const rPrefixSuru = isSuru && lexeme.reading.endsWith('する') ? lexeme.reading.slice(0, -2) : '';
  const prefixKuru =
    isKuru && (lexeme.surface.endsWith('来る') || lexeme.surface.endsWith('くる'))
      ? lexeme.surface.slice(0, -2)
      : '';
  const rPrefixKuru = isKuru && lexeme.reading.endsWith('くる') ? lexeme.reading.slice(0, -2) : '';
  const isKuruKanji = isKuru && lexeme.surface.endsWith('来る');

  const forms = {} as Record<ConjugationFormKey, ConjugationFormResult>;
  const dictTail = isGodan ? lexeme.surface.slice(-1) : isIchidan ? 'る' : isSuru ? 'する' : isKuruKanji ? '来る' : 'くる';
  const rDictTail = isGodan ? lexeme.reading.slice(-1) : isIchidan ? 'る' : isSuru ? 'する' : 'くる';

  forms.dict = makeForm(
    {
      key: 'dict',
      label: 'Dictionary',
      jpLabel: '辞書形',
      family: 'inflection',
      band: 'Foundation',
      isConstruction: false,
      register: 'plain',
      applicable: true,
      stem: isGodan ? p.stem : isIchidan ? p.stem : isSuru ? prefixSuru : prefixKuru,
      changedKana: '',
      tail: dictTail,
      readingStem: isGodan ? p.rStem : isIchidan ? p.rStem : isSuru ? rPrefixSuru : rPrefixKuru,
      readingChanged: '',
      readingTail: rDictTail,
      meaningHint: lexeme.meaning,
      notes: isGodan
        ? `Godan ending -${lexeme.godanEnding}: shifts consonant row when inflecting.`
        : isIchidan
          ? 'Ichidan verb: drop final る to attach most endings.'
          : isSuru
            ? 'Irregular する verb: powers hundreds of noun + する compounds.'
            : 'Irregular 来る verb: reading shifts between く, き, and こ.',
    },
    wc
  );

  forms.plain_nonpast = makeForm(
    {
      ...forms.dict,
      key: 'plain_nonpast',
      label: 'Plain Nonpast',
      jpLabel: '普通形・非過去',
      meaningHint: `do / will ${lexeme.meaning}`,
      notes: 'Used for habits, general truths, and future actions with context.',
    },
    wc
  );

  const masuChanged = isGodan
    ? lexeme.exception === 'kudasaru' || lexeme.exception === 'nasaru' || lexeme.exception === 'ossharu' || lexeme.exception === 'irassharu' || lexeme.exception === 'gozaru'
      ? 'い'
      : GODAN_TABLE[lexeme.godanEnding ?? 'る'].i
    : isSuru
      ? 'し'
      : '';
  const rMasuChanged = isKuru ? 'き' : masuChanged;

  forms.masu_stem = makeForm(
    {
      key: 'masu_stem',
      label: 'ます-Stem (Ren’yōkei)',
      jpLabel: '連用形（ます語幹）',
      family: 'inflection',
      band: 'Foundation',
      isConstruction: false,
      register: 'neutral',
      applicable: true,
      stem: isGodan ? p.stem : isIchidan ? p.stem : isSuru ? prefixSuru : prefixKuru + (isKuruKanji ? '来' : ''),
      changedKana: masuChanged,
      tail: '',
      readingStem: isGodan ? p.rStem : isIchidan ? p.rStem : isSuru ? rPrefixSuru : rPrefixKuru,
      readingChanged: rMasuChanged,
      readingTail: '',
      meaningHint: `base stem for ます, たい, ながら, 始める`,
      notes: 'Remove ます to attach たい, ながら, やすい, にくい, すぎる, and compound verbs.',
    },
    wc
  );

  const naiChanged = isAru ? 'ない' : isGodan ? GODAN_TABLE[lexeme.godanEnding ?? 'る'].a : isSuru ? 'し' : '';
  const rNaiChanged = isAru ? 'ない' : isKuru ? 'こ' : naiChanged;
  forms.plain_neg = makeForm(
    {
      key: 'plain_neg',
      label: 'Plain Negative',
      jpLabel: 'ない形',
      family: 'inflection',
      band: 'Foundation',
      isConstruction: false,
      register: 'plain',
      applicable: true,
      stem: isAru ? '' : isGodan ? p.stem : isIchidan ? p.stem : isSuru ? prefixSuru : prefixKuru + (isKuruKanji ? '来' : ''),
      changedKana: isAru ? 'ない' : naiChanged,
      tail: isAru ? '' : 'ない',
      readingStem: isAru ? '' : isGodan ? p.rStem : isIchidan ? p.rStem : isSuru ? rPrefixSuru : rPrefixKuru,
      readingChanged: isAru ? 'ない' : rNaiChanged,
      readingTail: isAru ? '' : 'ない',
      meaningHint: `don't / won't ${lexeme.meaning}`,
      notes: isAru
        ? 'Exception: ある becomes ない (never あらない!).'
        : isKuru
          ? 'Irregular reading: 来ない is read こない (not きない).'
          : isGodan && lexeme.godanEnding === 'う'
            ? 'う-ending verbs shift to わ before ない (never あ!).'
            : 'Conjugates like an い-adjective after adding ない.',
    },
    wc
  );

  forms.plain_past = makeForm(
    {
      key: 'plain_past',
      label: 'Plain Past',
      jpLabel: 'た形',
      family: 'inflection',
      band: 'Foundation',
      isConstruction: false,
      register: 'plain',
      applicable: true,
      stem: p.taStem,
      changedKana: isIchidan ? '' : p.taChanged,
      tail: isIchidan ? 'た' : isKuru && isKuruKanji ? 'た' : '',
      readingStem: p.rTaStem,
      readingChanged: p.rTaChanged,
      readingTail: isIchidan || isKuru ? 'た' : '',
      meaningHint: `${lexeme.meaning} (past / completed)`,
      notes: p.teNote,
    },
    wc
  );

  forms.plain_past_neg = makeForm(
    {
      key: 'plain_past_neg',
      label: 'Plain Past Negative',
      jpLabel: 'なかった形',
      family: 'inflection',
      band: 'Foundation',
      isConstruction: false,
      register: 'plain',
      applicable: true,
      stem: isAru ? '' : forms.plain_neg.stem,
      changedKana: isAru ? 'なかった' : naiChanged,
      tail: isAru ? '' : 'なかった',
      readingStem: isAru ? '' : forms.plain_neg.readingStem,
      readingChanged: isAru ? 'なかった' : rNaiChanged,
      readingTail: isAru ? '' : 'なかった',
      meaningHint: `didn't ${lexeme.meaning}`,
      notes: 'Replace final い of ない with かった.',
    },
    wc
  );

  forms.polite_nonpast = makeForm(
    {
      key: 'polite_nonpast',
      label: 'Polite Nonpast',
      jpLabel: 'ます形',
      family: 'inflection',
      band: 'Foundation',
      isConstruction: false,
      register: 'polite',
      applicable: true,
      stem: forms.masu_stem.stem,
      changedKana: masuChanged,
      tail: 'ます',
      readingStem: forms.masu_stem.readingStem,
      readingChanged: rMasuChanged,
      readingTail: 'ます',
      meaningHint: `${lexeme.meaning} (polite)`,
      notes:
        lexeme.exception === 'kudasaru' || lexeme.exception === 'nasaru' || lexeme.exception === 'ossharu' || lexeme.exception === 'irassharu' || lexeme.exception === 'gozaru'
          ? 'Honorific る-godan exception: shifts to い before ます.'
          : isKuru
            ? 'Irregular reading: 来ます reads きます.'
            : 'Polite everyday statement ending.',
    },
    wc
  );

  forms.polite_neg = makeForm(
    {
      key: 'polite_neg',
      label: 'Polite Negative',
      jpLabel: 'ません形',
      family: 'inflection',
      band: 'Foundation',
      isConstruction: false,
      register: 'polite',
      applicable: true,
      stem: forms.masu_stem.stem,
      changedKana: masuChanged,
      tail: 'ません',
      readingStem: forms.masu_stem.readingStem,
      readingChanged: rMasuChanged,
      readingTail: 'ません',
      meaningHint: `don't / won't ${lexeme.meaning} (polite)`,
      notes: 'Also used in ませんか for polite invitations/suggestions.',
    },
    wc
  );

  forms.polite_past = makeForm(
    {
      key: 'polite_past',
      label: 'Polite Past',
      jpLabel: 'ました形',
      family: 'inflection',
      band: 'Foundation',
      isConstruction: false,
      register: 'polite',
      applicable: true,
      stem: forms.masu_stem.stem,
      changedKana: masuChanged,
      tail: 'ました',
      readingStem: forms.masu_stem.readingStem,
      readingChanged: rMasuChanged,
      readingTail: 'ました',
      meaningHint: `${lexeme.meaning} (past, polite)`,
      notes: 'Polite completed past.',
    },
    wc
  );

  forms.polite_past_neg = makeForm(
    {
      key: 'polite_past_neg',
      label: 'Polite Past Negative',
      jpLabel: 'ませんでした形',
      family: 'inflection',
      band: 'Foundation',
      isConstruction: false,
      register: 'polite',
      applicable: true,
      stem: forms.masu_stem.stem,
      changedKana: masuChanged,
      tail: 'ませんでした',
      readingStem: forms.masu_stem.readingStem,
      readingChanged: rMasuChanged,
      readingTail: 'ませんでした',
      meaningHint: `didn't ${lexeme.meaning} (polite)`,
      notes: 'Polite past negative; casual alternative is 〜なかったです.',
      altSurfaces: [`${forms.plain_past_neg.surface}です`],
      altReadings: [`${forms.plain_past_neg.reading}です`],
    },
    wc
  );

  forms.te = makeForm(
    {
      key: 'te',
      label: 'て-Form',
      jpLabel: 'て形',
      family: 'inflection',
      band: 'Everyday',
      isConstruction: false,
      register: 'plain',
      applicable: true,
      stem: te.stem,
      changedKana: isIchidan || isKuruKanji ? '' : te.changed,
      tail: isIchidan || isKuruKanji ? 'て' : '',
      readingStem: te.rStem,
      readingChanged: te.rChanged,
      readingTail: '',
      meaningHint: `${lexeme.meaning} and... / request stem`,
      notes: `${te.teNote} Gateway for ている, てください, てもいい, ておく, てみる, てしまう.`,
    },
    wc
  );

  forms.te_iru = makeForm(
    {
      key: 'te_iru',
      label: 'ている (Ongoing / State)',
      jpLabel: 'ている形',
      family: 'aspect',
      band: 'Everyday',
      isConstruction: true,
      register: 'plain',
      applicable: true,
      stem: teSurf,
      changedKana: '',
      tail: 'いる',
      readingStem: teRead,
      readingChanged: '',
      readingTail: 'いる',
      meaningHint: 'ongoing action, habitual activity, or resultant state',
      notes: 'Action verbs read as ongoing ("is doing"); change-of-state verbs read as resultant state (e.g. ドアが開いている).',
      contractionNote: `Casual speech often drops い -> ${teSurf}る.`,
      altSurfaces: [`${teSurf}る`],
      altReadings: [`${teRead}る`],
    },
    wc
  );

  forms.te_iru_casual = makeForm(
    {
      key: 'te_iru_casual',
      label: 'てる (Casual Contraction)',
      jpLabel: 'てる縮約',
      family: 'aspect',
      band: 'Everyday',
      isConstruction: true,
      register: 'casual',
      applicable: true,
      stem: teSurf,
      changedKana: '',
      tail: 'る',
      readingStem: teRead,
      readingChanged: '',
      readingTail: 'る',
      meaningHint: 'casual spoken ている (drops い)',
      notes: 'Everyday spoken reduction of ている. Avoid in formal emails or essays.',
      contractionNote: `${teSurf}いる -> ${teSurf}る`,
    },
    wc
  );

  forms.te_ita = makeForm(
    {
      key: 'te_ita',
      label: 'ていた (Past Ongoing / State)',
      jpLabel: 'ていた形',
      family: 'aspect',
      band: 'Everyday',
      isConstruction: true,
      register: 'plain',
      applicable: true,
      stem: teSurf,
      changedKana: '',
      tail: 'いた',
      readingStem: teRead,
      readingChanged: '',
      readingTail: 'いた',
      meaningHint: 'was doing / had been in that state',
      notes: 'Describes an action underway at a past moment or a prior continuing state.',
      altSurfaces: [`${teSurf}た`],
      altReadings: [`${teRead}た`],
    },
    wc
  );

  forms.te_ita_casual = makeForm(
    {
      key: 'te_ita_casual',
      label: 'てた (Casual Contraction)',
      jpLabel: 'てた縮約',
      family: 'aspect',
      band: 'Everyday',
      isConstruction: true,
      register: 'casual',
      applicable: true,
      stem: teSurf,
      changedKana: '',
      tail: 'た',
      readingStem: teRead,
      readingChanged: '',
      readingTail: 'た',
      meaningHint: 'casual spoken ていた',
      notes: 'Common spoken contraction in friend chats and anime.',
      contractionNote: `${teSurf}いた -> ${teSurf}た`,
    },
    wc
  );

  forms.te_inai = makeForm(
    {
      key: 'te_inai',
      label: 'ていない (Neg. Progressive)',
      jpLabel: 'ていない',
      family: 'aspect',
      band: 'Everyday',
      isConstruction: true,
      register: 'plain',
      applicable: true,
      stem: teSurf,
      changedKana: '',
      tail: 'いない',
      readingStem: teRead,
      readingChanged: '',
      readingTail: 'いない',
      meaningHint: 'is not doing / has not done yet',
      notes: 'Casual reduction: てない.',
      altSurfaces: [`${teSurf}ない`],
      altReadings: [`${teRead}ない`],
    },
    wc
  );

  forms.te_inakatta = makeForm(
    {
      key: 'te_inakatta',
      label: 'ていなかった (Past Neg. Prog.)',
      jpLabel: 'ていなかった',
      family: 'aspect',
      band: 'Everyday',
      isConstruction: true,
      register: 'plain',
      applicable: true,
      stem: teSurf,
      changedKana: '',
      tail: 'いなかった',
      readingStem: teRead,
      readingChanged: '',
      readingTail: 'いなかった',
      meaningHint: 'was not doing / had not yet',
      notes: 'Casual reduction: てなかった.',
      altSurfaces: [`${teSurf}なかった`],
      altReadings: [`${teRead}なかった`],
    },
    wc
  );

  forms.te_imasu = makeForm(
    {
      key: 'te_imasu',
      label: 'ています (Polite Progressive)',
      jpLabel: 'ています',
      family: 'aspect',
      band: 'Everyday',
      isConstruction: true,
      register: 'polite',
      applicable: true,
      stem: teSurf,
      changedKana: '',
      tail: 'います',
      readingStem: teRead,
      readingChanged: '',
      readingTail: 'います',
      meaningHint: 'is doing / is in state (polite)',
      notes: 'Polite ongoing, habitual, or resultant state.',
    },
    wc
  );

  forms.te_imasen = makeForm(
    {
      key: 'te_imasen',
      label: 'ていません (Polite Neg. Prog.)',
      jpLabel: 'ていません',
      family: 'aspect',
      band: 'Everyday',
      isConstruction: true,
      register: 'polite',
      applicable: true,
      stem: teSurf,
      changedKana: '',
      tail: 'いません',
      readingStem: teRead,
      readingChanged: '',
      readingTail: 'いません',
      meaningHint: 'is not doing / not yet (polite)',
      notes: 'Also used for "haven’t done yet" with まだ.',
    },
    wc
  );

  forms.te_imashita = makeForm(
    {
      key: 'te_imashita',
      label: 'ていました (Polite Past Prog.)',
      jpLabel: 'ていました',
      family: 'aspect',
      band: 'Everyday',
      isConstruction: true,
      register: 'polite',
      applicable: true,
      stem: teSurf,
      changedKana: '',
      tail: 'いました',
      readingStem: teRead,
      readingChanged: '',
      readingTail: 'いました',
      meaningHint: 'was doing (polite)',
      notes: 'Polite past ongoing or past resultant state.',
    },
    wc
  );

  forms.te_imasendeshita = makeForm(
    {
      key: 'te_imasendeshita',
      label: 'ていませんでした (Polite Past Neg.)',
      jpLabel: 'ていませんでした',
      family: 'aspect',
      band: 'Everyday',
      isConstruction: true,
      register: 'polite',
      applicable: true,
      stem: teSurf,
      changedKana: '',
      tail: 'いませんでした',
      readingStem: teRead,
      readingChanged: '',
      readingTail: 'いませんでした',
      meaningHint: 'was not doing (polite)',
      notes: 'Polite past negative progressive.',
    },
    wc
  );

  // Connected constructions (distinct from core inflections!)
  forms.tai = makeForm(
    {
      key: 'tai',
      label: 'たい (Want to)',
      jpLabel: 'たい形',
      family: 'construction',
      band: 'Everyday',
      isConstruction: true,
      register: 'plain',
      applicable: !isAru,
      stem: forms.masu_stem.stem,
      changedKana: masuChanged,
      tail: 'たい',
      readingStem: forms.masu_stem.readingStem,
      readingChanged: rMasuChanged,
      readingTail: 'たい',
      meaningHint: `want to ${lexeme.meaning} (1st person)`,
      notes: 'Built on ます-stem + たい; inflects like an い-adjective. For 3rd person use たがっている.',
    },
    wc
  );

  forms.tai_neg = makeForm(
    {
      key: 'tai_neg',
      label: 'たくない (Don’t want to)',
      jpLabel: 'たくない',
      family: 'construction',
      band: 'Everyday',
      isConstruction: true,
      register: 'plain',
      applicable: !isAru,
      stem: forms.masu_stem.stem,
      changedKana: masuChanged,
      tail: 'たくない',
      readingStem: forms.masu_stem.readingStem,
      readingChanged: rMasuChanged,
      readingTail: 'たくない',
      meaningHint: `don't want to ${lexeme.meaning}`,
      notes: '〜たい inflects like an い-adjective: い -> くない.',
    },
    wc
  );

  forms.tai_past = makeForm(
    {
      key: 'tai_past',
      label: 'たかった (Wanted to)',
      jpLabel: 'たかった',
      family: 'construction',
      band: 'Everyday',
      isConstruction: true,
      register: 'plain',
      applicable: !isAru,
      stem: forms.masu_stem.stem,
      changedKana: masuChanged,
      tail: 'たかった',
      readingStem: forms.masu_stem.readingStem,
      readingChanged: rMasuChanged,
      readingTail: 'たかった',
      meaningHint: `wanted to ${lexeme.meaning}`,
      notes: '〜たい past tense: い -> かった.',
    },
    wc
  );

  forms.te_kudasai = makeForm(
    {
      key: 'te_kudasai',
      label: 'てください (Please do)',
      jpLabel: 'てください',
      family: 'construction',
      band: 'Everyday',
      isConstruction: true,
      register: 'polite',
      applicable: true,
      stem: teSurf,
      changedKana: '',
      tail: 'ください',
      readingStem: teRead,
      readingChanged: '',
      readingTail: 'ください',
      meaningHint: `please ${lexeme.meaning}`,
      notes: 'Polite everyday request. With friends, simply use the て-form (with optional ね).',
    },
    wc
  );

  forms.naide_kudasai = makeForm(
    {
      key: 'naide_kudasai',
      label: 'ないでください (Please don’t)',
      jpLabel: 'ないでください',
      family: 'construction',
      band: 'Everyday',
      isConstruction: true,
      register: 'polite',
      applicable: true,
      stem: forms.plain_neg.surface,
      changedKana: '',
      tail: 'でください',
      readingStem: forms.plain_neg.reading,
      readingChanged: '',
      readingTail: 'でください',
      meaningHint: `please don't ${lexeme.meaning}`,
      notes: 'Polite negative request built on ない + でください.',
    },
    wc
  );

  forms.te_mo_ii = makeForm(
    {
      key: 'te_mo_ii',
      label: 'てもいい (Permission)',
      jpLabel: 'てもいい',
      family: 'construction',
      band: 'Everyday',
      isConstruction: true,
      register: 'plain',
      applicable: true,
      stem: teSurf,
      changedKana: '',
      tail: 'もいい',
      readingStem: teRead,
      readingChanged: '',
      readingTail: 'もいい',
      meaningHint: `may / it's okay to ${lexeme.meaning}`,
      notes: 'Add です / ですか for polite permission requests.',
      altSurfaces: [`${teSurf}もいいです`, `${teSurf}もいいですか`],
      altReadings: [`${teRead}もいいです`, `${teRead}もいいですか`],
    },
    wc
  );

  forms.te_wa_ikenai = makeForm(
    {
      key: 'te_wa_ikenai',
      label: 'てはいけない (Prohibition)',
      jpLabel: 'てはいけない',
      family: 'construction',
      band: 'Everyday',
      isConstruction: true,
      register: 'plain',
      applicable: true,
      stem: teSurf,
      changedKana: '',
      tail: 'はいけない',
      readingStem: teRead,
      readingChanged: '',
      readingTail: 'はいけない',
      meaningHint: `must not ${lexeme.meaning}`,
      notes: 'Casual speech contracts ては -> ちゃ and では -> じゃ (例: 食べちゃいけない / ダメ).',
      contractionNote: `${teDropE}${teFinal === 'で' ? 'じゃ' : 'ちゃ'}いけない`,
      altSurfaces: [`${teDropE}${teFinal === 'で' ? 'じゃ' : 'ちゃ'}いけない`, `${teSurf}はいけません`],
      altReadings: [`${teReadDropE}${teFinal === 'で' ? 'じゃ' : 'ちゃ'}いけない`, `${teRead}はいけません`],
    },
    wc
  );

  const nakStem = isAru ? '' : forms.plain_neg.surface.slice(0, -1);
  const rNakStem = isAru ? '' : forms.plain_neg.reading.slice(0, -1);
  forms.nakereba_naranai = makeForm(
    {
      key: 'nakereba_naranai',
      label: 'なければならない (Obligation)',
      jpLabel: 'なければならない',
      family: 'construction',
      band: 'Social',
      isConstruction: true,
      register: 'plain',
      applicable: true,
      stem: isAru ? 'な' : nakStem,
      changedKana: 'ければ',
      tail: 'ならない',
      readingStem: isAru ? 'な' : rNakStem,
      readingChanged: 'ければ',
      readingTail: 'ならない',
      meaningHint: `have to / must ${lexeme.meaning}`,
      notes: 'Casual spoken reduction: 〜なきゃ / 〜ないと. Polite: 〜なければなりません.',
      contractionNote: `${isAru ? 'な' : nakStem}きゃ`,
      altSurfaces: [`${isAru ? 'な' : nakStem}ければなりません`, `${isAru ? 'な' : nakStem}きゃ`],
      altReadings: [`${isAru ? 'な' : rNakStem}ければなりません`, `${isAru ? 'な' : rNakStem}きゃ`],
    },
    wc
  );

  forms.nakute_mo_ii = makeForm(
    {
      key: 'nakute_mo_ii',
      label: 'なくてもいい (Not required)',
      jpLabel: 'なくてもいい',
      family: 'construction',
      band: 'Everyday',
      isConstruction: true,
      register: 'plain',
      applicable: true,
      stem: isAru ? 'な' : nakStem,
      changedKana: 'くて',
      tail: 'もいい',
      readingStem: isAru ? 'な' : rNakStem,
      readingChanged: 'くて',
      readingTail: 'もいい',
      meaningHint: `don't have to ${lexeme.meaning}`,
      notes: 'Contrast with てはいけない (must not) vs なくてもいい (optional).',
      altSurfaces: [`${isAru ? 'な' : nakStem}くてもいいです`],
      altReadings: [`${isAru ? 'な' : rNakStem}くてもいいです`],
    },
    wc
  );

  forms.te_oku = makeForm(
    {
      key: 'te_oku',
      label: 'ておく (In advance)',
      jpLabel: 'ておく',
      family: 'construction',
      band: 'Everyday',
      isConstruction: true,
      register: 'plain',
      applicable: true,
      stem: teSurf,
      changedKana: '',
      tail: 'おく',
      readingStem: teRead,
      readingChanged: '',
      readingTail: 'おく',
      meaningHint: `do ahead of time / leave as is`,
      notes: 'Casual spoken speech contracts ておく -> とく / でおく -> どく.',
      contractionNote: `${teDropE}${teFinal === 'で' ? 'どく' : 'とく'}`,
      altSurfaces: [`${teDropE}${teFinal === 'で' ? 'どく' : 'とく'}`],
      altReadings: [`${teReadDropE}${teFinal === 'で' ? 'どく' : 'とく'}`],
    },
    wc
  );

  forms.te_miru = makeForm(
    {
      key: 'te_miru',
      label: 'てみる (Try doing)',
      jpLabel: 'てみる',
      family: 'construction',
      band: 'Everyday',
      isConstruction: true,
      register: 'plain',
      applicable: true,
      stem: teSurf,
      changedKana: '',
      tail: 'みる',
      readingStem: teRead,
      readingChanged: '',
      readingTail: 'みる',
      meaningHint: `try ${lexeme.meaning} (and see how it goes)`,
      notes: 'Always combines て-form + みる.',
    },
    wc
  );

  const chauTail = teFinal === 'で' ? 'じゃう' : 'ちゃう';
  forms.te_shimau = makeForm(
    {
      key: 'te_shimau',
      label: 'てしまう (Complete / Regret)',
      jpLabel: 'てしまう',
      family: 'construction',
      band: 'Everyday',
      isConstruction: true,
      register: 'plain',
      applicable: true,
      stem: teSurf,
      changedKana: '',
      tail: 'しまう',
      readingStem: teRead,
      readingChanged: '',
      readingTail: 'しまう',
      meaningHint: 'finish completely or do accidentally/regrettably',
      notes: `Depending on context means finality or "oops." Casual contraction: ${teDropE}${chauTail}.`,
      contractionNote: `${teDropE}${chauTail}`,
      altSurfaces: [`${teDropE}${chauTail}`],
      altReadings: [`${teReadDropE}${chauTail}`],
    },
    wc
  );

  forms.te_shimau_casual = makeForm(
    {
      key: 'te_shimau_casual',
      label: `${chauTail} (Casual Contraction)`,
      jpLabel: 'ちゃう縮約',
      family: 'construction',
      band: 'Social',
      isConstruction: true,
      register: 'casual',
      applicable: true,
      stem: teDropE,
      changedKana: chauTail,
      tail: '',
      readingStem: teReadDropE,
      readingChanged: chauTail,
      readingTail: '',
      meaningHint: 'casual てしまう (finished / oops)',
      notes: `Spoken reduction: ${teSurf}しまう -> ${teDropE}${chauTail}. Past: ${chauTail.slice(0, -1)}った.`,
      contractionNote: `${teSurf}しまう -> ${teDropE}${chauTail}`,
    },
    wc
  );

  // Mood / Voice
  const potChanged = isGodan
    ? GODAN_TABLE[lexeme.godanEnding ?? 'る'].e
    : isIchidan
      ? 'られ'
      : isSuru
        ? 'でき'
        : isKuruKanji
          ? ''
          : 'こられ';
  const rPotChanged = isKuru ? 'こられ' : potChanged;
  const potAlt =
    isIchidan
      ? {
          altSurfaces: [`${p.stem}れる`],
          altReadings: [`${p.rStem}れる`],
        }
      : {};
  forms.potential = makeForm(
    {
      key: 'potential',
      label: 'Potential (Can)',
      jpLabel: '可能形',
      family: 'mood_voice',
      band: 'Social',
      isConstruction: false,
      register: 'plain',
      applicable: !isAru,
      stem: isGodan ? p.stem : isIchidan ? p.stem : isSuru ? prefixSuru : prefixKuru + (isKuruKanji ? '来' : ''),
      changedKana: potChanged,
      tail: isKuruKanji ? 'られる' : 'る',
      readingStem: isGodan ? p.rStem : isIchidan ? p.rStem : isSuru ? rPrefixSuru : rPrefixKuru,
      readingChanged: rPotChanged,
      readingTail: 'る',
      meaningHint: `can ${lexeme.meaning}`,
      notes: isIchidan
        ? 'Note: ichidan られる shares its exact shape with passive and honorific! Context decides meaning. Spoken Japanese also uses ら-dropped れる.'
        : isSuru
          ? 'Irregular potential: する -> できる.'
          : isKuru
            ? 'Irregular potential: 来る -> 来られる (こられる). Shares shape with passive/honorific.'
            : 'All potential verbs conjugate like ichidan verbs (e.g. 待てる -> 待てます / 待てない).',
      ...potAlt,
    },
    wc
  );

  forms.potential_polite = makeForm(
    {
      key: 'potential_polite',
      label: 'Potential (Polite)',
      jpLabel: '可能・ます形',
      family: 'mood_voice',
      band: 'Social',
      isConstruction: false,
      register: 'polite',
      applicable: !isAru,
      stem: forms.potential.stem,
      changedKana: potChanged,
      tail: isKuruKanji ? 'られます' : 'ます',
      readingStem: forms.potential.readingStem,
      readingChanged: rPotChanged,
      readingTail: 'ます',
      meaningHint: `can ${lexeme.meaning} (polite)`,
      notes: 'Often pairs with が (or は) instead of を: 日本語が話せます.',
    },
    wc
  );

  const volChanged = isGodan
    ? GODAN_TABLE[lexeme.godanEnding ?? 'る'].o
    : isIchidan
      ? 'よ'
      : isSuru
        ? 'しよ'
        : isKuruKanji
          ? ''
          : 'こよ';
  const rVolChanged = isKuru ? 'こよ' : volChanged;
  forms.volitional = makeForm(
    {
      key: 'volitional',
      label: 'Volitional (Let’s / Intent)',
      jpLabel: '意向形',
      family: 'mood_voice',
      band: 'Social',
      isConstruction: false,
      register: 'plain',
      applicable: true,
      stem: isGodan ? p.stem : isIchidan ? p.stem : isSuru ? prefixSuru : prefixKuru + (isKuruKanji ? '来' : ''),
      changedKana: volChanged,
      tail: isKuruKanji ? 'よう' : 'う',
      readingStem: isGodan ? p.rStem : isIchidan ? p.rStem : isSuru ? rPrefixSuru : rPrefixKuru,
      readingChanged: rVolChanged,
      readingTail: 'う',
      meaningHint: `let's ${lexeme.meaning} / thinking of doing`,
      notes: 'Pair with と思う (〜ようと思う) to express personal intention or decision.',
    },
    wc
  );

  forms.volitional_polite = makeForm(
    {
      key: 'volitional_polite',
      label: 'Volitional (Polite)',
      jpLabel: 'ましょう形',
      family: 'mood_voice',
      band: 'Social',
      isConstruction: false,
      register: 'polite',
      applicable: true,
      stem: forms.masu_stem.stem,
      changedKana: masuChanged,
      tail: 'ましょう',
      readingStem: forms.masu_stem.readingStem,
      readingChanged: rMasuChanged,
      readingTail: 'ましょう',
      meaningHint: `let's ${lexeme.meaning} (polite)`,
      notes: 'Add か (〜ましょうか) to offer help ("shall I...?").',
    },
    wc
  );

  forms.cond_to = makeForm(
    {
      key: 'cond_to',
      label: 'Conditional と',
      jpLabel: 'と条件',
      family: 'conditional',
      band: 'Social',
      isConstruction: true,
      register: 'neutral',
      applicable: true,
      stem: forms.dict.surface,
      changedKana: '',
      tail: 'と',
      readingStem: forms.dict.reading,
      readingChanged: '',
      readingTail: 'と',
      meaningHint: 'whenever / automatic result',
      notes: 'Expresses natural or automatic consequences. Do NOT follow と with requests, commands, or wishes.',
    },
    wc
  );

  const baChanged = isGodan
    ? GODAN_TABLE[lexeme.godanEnding ?? 'る'].e
    : isIchidan
      ? 'れ'
      : isSuru
        ? 'すれ'
        : isKuruKanji
          ? ''
          : 'くれ';
  const rBaChanged = isKuru ? 'くれ' : baChanged;
  forms.cond_ba = makeForm(
    {
      key: 'cond_ba',
      label: 'Conditional ば',
      jpLabel: 'ば形',
      family: 'conditional',
      band: 'Social',
      isConstruction: false,
      register: 'neutral',
      applicable: true,
      stem: isGodan ? p.stem : isIchidan ? p.stem : isSuru ? prefixSuru : prefixKuru + (isKuruKanji ? '来' : ''),
      changedKana: baChanged,
      tail: isKuruKanji ? 'れば' : 'ば',
      readingStem: isGodan ? p.rStem : isIchidan ? p.rStem : isSuru ? rPrefixSuru : rPrefixKuru,
      readingChanged: rBaChanged,
      readingTail: 'ば',
      meaningHint: 'if (general / hypothetical condition)',
      notes: 'Focuses on the condition itself ("provided that..."). Great for proverbs and advice (〜ばいい).',
    },
    wc
  );

  forms.cond_tara = makeForm(
    {
      key: 'cond_tara',
      label: 'Conditional たら',
      jpLabel: 'たら形',
      family: 'conditional',
      band: 'Social',
      isConstruction: false,
      register: 'neutral',
      applicable: true,
      stem: p.taSurface,
      changedKana: '',
      tail: 'ら',
      readingStem: p.taReading,
      readingChanged: '',
      readingTail: 'ら',
      meaningHint: 'if / once / when (all-purpose)',
      notes: 'Built directly on た-form + ら. Works smoothly with requests, plans, and sequential events.',
    },
    wc
  );

  forms.cond_nara = makeForm(
    {
      key: 'cond_nara',
      label: 'Conditional なら',
      jpLabel: 'なら条件',
      family: 'conditional',
      band: 'Social',
      isConstruction: true,
      register: 'neutral',
      applicable: true,
      stem: forms.dict.surface,
      changedKana: '',
      tail: 'なら',
      readingStem: forms.dict.reading,
      readingChanged: '',
      readingTail: 'なら',
      meaningHint: 'if it is the case that... (topic response)',
      notes: 'Picks up a premise or what someone just mentioned, often followed by advice or recommendation.',
    },
    wc
  );

  const passChanged = isGodan
    ? GODAN_TABLE[lexeme.godanEnding ?? 'る'].a
    : isIchidan
      ? 'られ'
      : isSuru
        ? 'さ'
        : isKuruKanji
          ? ''
          : 'こられ';
  const rPassChanged = isKuru ? 'こられ' : passChanged;
  forms.passive = makeForm(
    {
      key: 'passive',
      label: 'Passive',
      jpLabel: '受身形',
      family: 'mood_voice',
      band: 'Media/Advanced',
      isConstruction: false,
      register: 'plain',
      applicable: !isAru,
      stem: isGodan ? p.stem : isIchidan ? p.stem : isSuru ? prefixSuru : prefixKuru + (isKuruKanji ? '来' : ''),
      changedKana: passChanged,
      tail: isKuruKanji ? 'られる' : 'れる',
      readingStem: isGodan ? p.rStem : isIchidan ? p.rStem : isSuru ? rPrefixSuru : rPrefixKuru,
      readingChanged: rPassChanged,
      readingTail: isKuruKanji || isIchidan ? 'る' : 'れる',
      meaningHint: `be ${lexeme.meaning}d (also indirect/suffering passive)`,
      notes: isIchidan || isKuru
        ? 'Shares the exact same shape (られる) with potential and honorific! Particles (に + を) and context clarify who acted.'
        : 'Mark the doer with に (or によって in formal writing).',
    },
    wc
  );

  const causChanged = isGodan
    ? GODAN_TABLE[lexeme.godanEnding ?? 'る'].a
    : isIchidan
      ? 'させ'
      : isSuru
        ? 'さ'
        : isKuruKanji
          ? ''
          : 'こさせ';
  const rCausChanged = isKuru ? 'こさせ' : causChanged;
  forms.causative = makeForm(
    {
      key: 'causative',
      label: 'Causative (Make / Let)',
      jpLabel: '使役形',
      family: 'mood_voice',
      band: 'Media/Advanced',
      isConstruction: false,
      register: 'plain',
      applicable: !isAru,
      stem: isGodan ? p.stem : isIchidan ? p.stem : isSuru ? prefixSuru : prefixKuru + (isKuruKanji ? '来' : ''),
      changedKana: causChanged,
      tail: isKuruKanji ? 'させる' : isIchidan ? 'る' : 'せる',
      readingStem: isGodan ? p.rStem : isIchidan ? p.rStem : isSuru ? rPrefixSuru : rPrefixKuru,
      readingChanged: rCausChanged,
      readingTail: isIchidan || isKuru ? 'る' : 'せる',
      meaningHint: `make / let someone ${lexeme.meaning}`,
      notes: 'Context distinguishes "make" vs "allow." Pair with てくれる/てもらう for polite permission ("let me...").',
    },
    wc
  );

  const causPassSurf = isGodan
    ? lexeme.godanEnding === 'す'
      ? `${p.stem}させられる`
      : `${p.stem}${GODAN_TABLE[lexeme.godanEnding ?? 'る'].a}せられる`
    : isIchidan
      ? `${p.stem}させられる`
      : isSuru
        ? `${prefixSuru}させられる`
        : `${prefixKuru}${isKuruKanji ? '来させられる' : 'こさせられる'}`;
  const causPassRead = isGodan
    ? lexeme.godanEnding === 'す'
      ? `${p.rStem}させられる`
      : `${p.rStem}${GODAN_TABLE[lexeme.godanEnding ?? 'る'].a}せられる`
    : isIchidan
      ? `${p.rStem}させられる`
      : isSuru
        ? `${rPrefixSuru}させられる`
        : `${rPrefixKuru}こさせられる`;
  const shortCausPass =
    isGodan && lexeme.godanEnding !== 'す'
      ? `${p.stem}${GODAN_TABLE[lexeme.godanEnding ?? 'る'].a}される`
      : undefined;
  const shortCausPassRead =
    isGodan && lexeme.godanEnding !== 'す'
      ? `${p.rStem}${GODAN_TABLE[lexeme.godanEnding ?? 'る'].a}される`
      : undefined;

  forms.causative_passive = makeForm(
    {
      key: 'causative_passive',
      label: 'Causative-Passive',
      jpLabel: '使役受身',
      family: 'mood_voice',
      band: 'Media/Advanced',
      isConstruction: false,
      register: 'plain',
      applicable: !isAru,
      stem: forms.causative.surface.slice(0, -1),
      changedKana: '',
      tail: 'られる',
      readingStem: forms.causative.reading.slice(0, -1),
      readingChanged: '',
      readingTail: 'られる',
      surface: causPassSurf,
      reading: causPassRead,
      meaningHint: `be forced / made to ${lexeme.meaning}`,
      notes: shortCausPass
        ? `Common spoken contraction (non-す godan): ${shortCausPass}.`
        : 'Expresses reluctantly having to do something because someone else made you.',
      ...(shortCausPass ? { altSurfaces: [shortCausPass], altReadings: [shortCausPassRead!] } : {}),
    },
    wc
  );

  forms.imperative = makeForm(
    {
      key: 'imperative',
      label: 'Imperative (Command)',
      jpLabel: '命令形',
      family: 'mood_voice',
      band: 'Media/Advanced',
      isConstruction: false,
      register: 'plain',
      applicable: !isAru,
      stem: isGodan ? p.stem : isIchidan ? p.stem : isSuru ? prefixSuru : prefixKuru + (isKuruKanji ? '来' : ''),
      changedKana: isGodan
        ? GODAN_TABLE[lexeme.godanEnding ?? 'る'].e
        : isIchidan
          ? 'ろ'
          : isSuru
            ? 'しろ'
            : isKuruKanji
              ? ''
              : 'こい',
      tail: isKuruKanji ? 'い' : '',
      readingStem: isGodan ? p.rStem : isIchidan ? p.rStem : isSuru ? rPrefixSuru : rPrefixKuru,
      readingChanged: isGodan
        ? GODAN_TABLE[lexeme.godanEnding ?? 'る'].e
        : isIchidan
          ? 'ろ'
          : isSuru
            ? 'しろ'
            : 'こい',
      readingTail: '',
      meaningHint: `${lexeme.meaning}! (strong command)`,
      notes: 'Blunt command seen in signs, cheering, quoting, or urgent anime dialogue. Use てください for polite requests.',
      ...(isIchidan ? { altSurfaces: [`${p.stem}よ`], altReadings: [`${p.rStem}よ`] } : {}),
    },
    wc
  );

  forms.attributive = makeForm(
    {
      key: 'attributive',
      label: 'Modifier (before Noun)',
      jpLabel: '連体修飾',
      family: 'modifier',
      band: 'Everyday',
      isConstruction: false,
      register: 'plain',
      applicable: true,
      stem: forms.dict.stem,
      changedKana: '',
      tail: `${dictTail} + 名詞`,
      surface: `${forms.dict.surface}こと`,
      reading: `${forms.dict.reading}こと`,
      readingStem: forms.dict.reading,
      readingChanged: '',
      readingTail: 'こと',
      meaningHint: `a thing/person that ${lexeme.meaning}s`,
      notes: 'Verbs sit directly before the noun they modify with no "that/which" word (e.g. 読む本).',
    },
    wc
  );

  forms.adverbial = makeNotApplicable(
    'adverbial',
    'Adverbial',
    '連用修飾',
    'modifier',
    'Everyday',
    wc,
    'Verbs use て-form or ながら to modify another verb rather than adjective く/に adverbs.'
  );

  forms.sugiru = makeForm(
    {
      key: 'sugiru',
      label: 'すぎる (Too much)',
      jpLabel: 'すぎる',
      family: 'construction',
      band: 'Social',
      isConstruction: true,
      register: 'plain',
      applicable: !isAru,
      stem: forms.masu_stem.surface,
      changedKana: '',
      tail: 'すぎる',
      readingStem: forms.masu_stem.reading,
      readingChanged: '',
      readingTail: 'すぎる',
      meaningHint: `${lexeme.meaning} too much`,
      notes: 'Attach すぎる directly to the ます-stem (e.g. 食べすぎる).',
    },
    wc
  );

  forms.sou_visual = makeForm(
    {
      key: 'sou_visual',
      label: 'そう (Looks about to)',
      jpLabel: '様態そう',
      family: 'construction',
      band: 'Social',
      isConstruction: true,
      register: 'plain',
      applicable: true,
      stem: forms.masu_stem.surface,
      changedKana: '',
      tail: 'そう',
      readingStem: forms.masu_stem.reading,
      readingChanged: '',
      readingTail: 'そう',
      meaningHint: `looks about to ${lexeme.meaning}`,
      notes: 'Direct visual hunch on ます-stem (contrast: plain form + そうだ = hearsay "I heard").',
    },
    wc
  );

  forms.nominal_no = makeForm(
    {
      key: 'nominal_no',
      label: 'Nominal の (Doing)',
      jpLabel: '準体助詞の',
      family: 'modifier',
      band: 'Social',
      isConstruction: true,
      register: 'neutral',
      applicable: true,
      stem: forms.dict.surface,
      changedKana: '',
      tail: 'の',
      readingStem: forms.dict.reading,
      readingChanged: '',
      readingTail: 'の',
      meaningHint: `doing ${lexeme.meaning} (gerund equivalent)`,
      notes: 'Preferred with sensory/preference verbs (読むのが好き, 待つのは大変).',
    },
    wc
  );

  forms.nominal_koto = makeForm(
    {
      key: 'nominal_koto',
      label: 'Nominal こと (Concept)',
      jpLabel: '形式名詞こと',
      family: 'modifier',
      band: 'Social',
      isConstruction: true,
      register: 'neutral',
      applicable: true,
      stem: forms.dict.surface,
      changedKana: '',
      tail: 'こと',
      readingStem: forms.dict.reading,
      readingChanged: '',
      readingTail: 'こと',
      meaningHint: `the act/concept of ${lexeme.meaning}`,
      notes: 'Required for ことができる, ことがある, and formal/written topics.',
    },
    wc
  );

  return forms;
}

function conjugateIAdj(lexeme: ConjugationLexeme): Record<ConjugationFormKey, ConjugationFormResult> {
  const s = lexeme.surface;
  const r = lexeme.reading;
  const isIi = lexeme.exception === 'ii_yoi';
  const prefixS = isIi ? s.slice(0, -2) : s.slice(0, -1);
  const prefixR = isIi ? r.slice(0, -2) : r.slice(0, -1);
  const inflectStemS = isIi ? `${prefixS}よ` : prefixS;
  const inflectStemR = isIi ? `${prefixR}よ` : prefixR;
  const changedYo = isIi ? 'よ' : '';
  const isNaiAdj = s === 'ない' || s === '無い';

  const forms = {} as Record<ConjugationFormKey, ConjugationFormResult>;
  const na = (key: ConjugationFormKey, label: string, jp: string, fam: ConjugationFormFamily, band: ConjugationBand, note: string) => {
    forms[key] = makeNotApplicable(key, label, jp, fam, band, 'i_adj', note);
  };

  forms.dict = makeForm(
    {
      key: 'dict',
      label: 'Dictionary / Plain',
      jpLabel: '終止形',
      family: 'inflection',
      band: 'Foundation',
      isConstruction: false,
      register: 'plain',
      applicable: true,
      stem: prefixS,
      changedKana: isIi ? s.slice(-2) : '',
      tail: isIi ? '' : 'い',
      readingStem: prefixR,
      readingChanged: isIi ? r.slice(-2) : '',
      readingTail: isIi ? '' : 'い',
      meaningHint: `is ${lexeme.meaning}`,
      notes: isIi
        ? 'Irregular い-adjective: every inflected form uses historic stem よ (よくない / よかった / よくて).'
        : 'い-adjectives inflect directly with no obligatory copula だ (NEVER 高いだ!).',
    },
    'i_adj'
  );
  forms.plain_nonpast = { ...forms.dict, key: 'plain_nonpast', label: 'Plain Nonpast', jpLabel: '普通形・非過去' };

  forms.plain_neg = makeForm(
    {
      key: 'plain_neg',
      label: 'Plain Negative',
      jpLabel: 'くない形',
      family: 'inflection',
      band: 'Foundation',
      isConstruction: false,
      register: 'plain',
      applicable: true,
      stem: isIi ? prefixS : inflectStemS,
      changedKana: changedYo,
      tail: 'くない',
      readingStem: isIi ? prefixR : inflectStemR,
      readingChanged: changedYo,
      readingTail: 'くない',
      meaningHint: `is not ${lexeme.meaning}`,
      notes: isIi ? 'Exception: ALWAYS よくない (never いくない!).' : 'Replace final い with くない.',
    },
    'i_adj'
  );

  forms.plain_past = makeForm(
    {
      key: 'plain_past',
      label: 'Plain Past',
      jpLabel: 'かった形',
      family: 'inflection',
      band: 'Foundation',
      isConstruction: false,
      register: 'plain',
      applicable: true,
      stem: isIi ? prefixS : inflectStemS,
      changedKana: changedYo,
      tail: 'かった',
      readingStem: isIi ? prefixR : inflectStemR,
      readingChanged: changedYo,
      readingTail: 'かった',
      meaningHint: `was ${lexeme.meaning}`,
      notes: isIi ? 'Exception: ALWAYS よかった (never いかった!).' : 'Replace final い with かった.',
    },
    'i_adj'
  );

  forms.plain_past_neg = makeForm(
    {
      key: 'plain_past_neg',
      label: 'Plain Past Negative',
      jpLabel: 'くなかった形',
      family: 'inflection',
      band: 'Foundation',
      isConstruction: false,
      register: 'plain',
      applicable: true,
      stem: isIi ? prefixS : inflectStemS,
      changedKana: changedYo,
      tail: 'くなかった',
      readingStem: isIi ? prefixR : inflectStemR,
      readingChanged: changedYo,
      readingTail: 'くなかった',
      meaningHint: `was not ${lexeme.meaning}`,
      notes: 'Replace final い with くなかった.',
    },
    'i_adj'
  );

  forms.polite_nonpast = makeForm(
    {
      key: 'polite_nonpast',
      label: 'Polite Nonpast',
      jpLabel: 'いです',
      family: 'inflection',
      band: 'Foundation',
      isConstruction: false,
      register: 'polite',
      applicable: true,
      stem: s,
      changedKana: '',
      tail: 'です',
      readingStem: r,
      readingChanged: '',
      readingTail: 'です',
      meaningHint: `is ${lexeme.meaning} (polite)`,
      notes: 'Simply add です after the plain い-adjective.',
    },
    'i_adj'
  );

  forms.polite_neg = makeForm(
    {
      key: 'polite_neg',
      label: 'Polite Negative',
      jpLabel: 'くないです / くありません',
      family: 'inflection',
      band: 'Foundation',
      isConstruction: false,
      register: 'polite',
      applicable: true,
      stem: isIi ? prefixS : inflectStemS,
      changedKana: changedYo,
      tail: 'くないです',
      readingStem: isIi ? prefixR : inflectStemR,
      readingChanged: changedYo,
      readingTail: 'くないです',
      meaningHint: `is not ${lexeme.meaning} (polite)`,
      notes: 'Both 〜くないです (everyday polite) and 〜くありません (formal polite) are correct.',
      altSurfaces: [`${inflectStemS}くありません`],
      altReadings: [`${inflectStemR}くありません`],
    },
    'i_adj'
  );

  forms.polite_past = makeForm(
    {
      key: 'polite_past',
      label: 'Polite Past',
      jpLabel: 'かったです',
      family: 'inflection',
      band: 'Foundation',
      isConstruction: false,
      register: 'polite',
      applicable: true,
      stem: isIi ? prefixS : inflectStemS,
      changedKana: changedYo,
      tail: 'かったです',
      readingStem: isIi ? prefixR : inflectStemR,
      readingChanged: changedYo,
      readingTail: 'かったです',
      meaningHint: `was ${lexeme.meaning} (polite)`,
      notes: 'Always conjugate first to かった, then add です (NEVER いでした!).',
    },
    'i_adj'
  );

  forms.polite_past_neg = makeForm(
    {
      key: 'polite_past_neg',
      label: 'Polite Past Negative',
      jpLabel: 'くなかったです',
      family: 'inflection',
      band: 'Foundation',
      isConstruction: false,
      register: 'polite',
      applicable: true,
      stem: isIi ? prefixS : inflectStemS,
      changedKana: changedYo,
      tail: 'くなかったです',
      readingStem: isIi ? prefixR : inflectStemR,
      readingChanged: changedYo,
      readingTail: 'くなかったです',
      meaningHint: `was not ${lexeme.meaning} (polite)`,
      notes: 'Formal alternative: 〜くありませんでした.',
      altSurfaces: [`${inflectStemS}くありませんでした`],
      altReadings: [`${inflectStemR}くありませんでした`],
    },
    'i_adj'
  );

  forms.te = makeForm(
    {
      key: 'te',
      label: 'くて-Link',
      jpLabel: 'くて形',
      family: 'inflection',
      band: 'Everyday',
      isConstruction: false,
      register: 'neutral',
      applicable: true,
      stem: isIi ? prefixS : inflectStemS,
      changedKana: changedYo,
      tail: 'くて',
      readingStem: isIi ? prefixR : inflectStemR,
      readingChanged: changedYo,
      readingTail: 'くて',
      meaningHint: `${lexeme.meaning} and...`,
      notes: isIi ? 'Exception: よくて (never いくて!).' : 'Chains multiple adjectives or gives a soft reason.',
    },
    'i_adj'
  );

  forms.adverbial = makeForm(
    {
      key: 'adverbial',
      label: 'Adverbial (〜く)',
      jpLabel: '副詞・く形',
      family: 'modifier',
      band: 'Everyday',
      isConstruction: false,
      register: 'neutral',
      applicable: true,
      stem: isIi ? prefixS : inflectStemS,
      changedKana: changedYo,
      tail: 'く',
      readingStem: isIi ? prefixR : inflectStemR,
      readingChanged: changedYo,
      readingTail: 'く',
      meaningHint: `${lexeme.meaning}ly (modifies a verb)`,
      notes: 'Example: よく眠る / 安く買う / 早く起きる.',
    },
    'i_adj'
  );

  forms.attributive = makeForm(
    {
      key: 'attributive',
      label: 'Modifier (before Noun)',
      jpLabel: '連体形',
      family: 'modifier',
      band: 'Foundation',
      isConstruction: false,
      register: 'neutral',
      applicable: true,
      stem: prefixS,
      changedKana: isIi ? s.slice(-2) : '',
      tail: isIi ? ' + 名詞' : 'い + 名詞',
      surface: `${s}場所`,
      reading: `${r}ばしょ`,
      readingStem: r,
      readingChanged: '',
      readingTail: 'ばしょ',
      meaningHint: `a ${lexeme.meaning} [noun]`,
      notes: 'い-adjectives attach directly before a noun with zero connecting particle.',
    },
    'i_adj'
  );

  forms.cond_ba = makeForm(
    {
      key: 'cond_ba',
      label: 'Conditional ければ',
      jpLabel: 'ければ形',
      family: 'conditional',
      band: 'Social',
      isConstruction: false,
      register: 'neutral',
      applicable: true,
      stem: isIi ? prefixS : inflectStemS,
      changedKana: changedYo,
      tail: 'ければ',
      readingStem: isIi ? prefixR : inflectStemR,
      readingChanged: changedYo,
      readingTail: 'ければ',
      meaningHint: `if it is ${lexeme.meaning}`,
      notes: isIi ? 'Exception: よければ ("if you don’t mind").' : 'Replace final い with ければ.',
    },
    'i_adj'
  );

  forms.cond_tara = makeForm(
    {
      key: 'cond_tara',
      label: 'Conditional かったら',
      jpLabel: 'かったら形',
      family: 'conditional',
      band: 'Social',
      isConstruction: false,
      register: 'neutral',
      applicable: true,
      stem: forms.plain_past.surface,
      changedKana: '',
      tail: 'ら',
      readingStem: forms.plain_past.reading,
      readingChanged: '',
      readingTail: 'ら',
      meaningHint: `if it is/was ${lexeme.meaning}`,
      notes: isIi ? 'よかったら is a natural friendly invitation opener.' : 'All-purpose conditional on い-adjective past.',
    },
    'i_adj'
  );

  forms.cond_nara = makeForm(
    {
      key: 'cond_nara',
      label: 'Conditional なら',
      jpLabel: 'なら条件',
      family: 'conditional',
      band: 'Social',
      isConstruction: true,
      register: 'neutral',
      applicable: true,
      stem: s,
      changedKana: '',
      tail: 'なら',
      readingStem: r,
      readingChanged: '',
      readingTail: 'なら',
      meaningHint: `if it's ${lexeme.meaning}`,
      notes: 'Picks up a topic/premise ("if it’s the cold one...").',
    },
    'i_adj'
  );

  forms.cond_to = makeForm(
    {
      key: 'cond_to',
      label: 'Conditional と',
      jpLabel: 'と条件',
      family: 'conditional',
      band: 'Social',
      isConstruction: true,
      register: 'neutral',
      applicable: true,
      stem: s,
      changedKana: '',
      tail: 'と',
      readingStem: r,
      readingChanged: '',
      readingTail: 'と',
      meaningHint: `when/if it is ${lexeme.meaning} (automatic result)`,
      notes: 'Natural cause-effect (e.g. 高すぎると買えない).',
    },
    'i_adj'
  );

  forms.sugiru = makeForm(
    {
      key: 'sugiru',
      label: 'すぎる (Too ...)',
      jpLabel: 'すぎる',
      family: 'construction',
      band: 'Everyday',
      isConstruction: true,
      register: 'plain',
      applicable: !isNaiAdj,
      stem: isIi ? prefixS : inflectStemS,
      changedKana: changedYo,
      tail: 'すぎる',
      readingStem: isIi ? prefixR : inflectStemR,
      readingChanged: changedYo,
      readingTail: 'すぎる',
      meaningHint: `too ${lexeme.meaning}`,
      notes: 'Drop final い and attach すぎる (e.g. 高すぎる, 難しすぎる).',
    },
    'i_adj'
  );

  forms.sou_visual = makeForm(
    {
      key: 'sou_visual',
      label: 'そう (Looks ...)',
      jpLabel: '様態そう',
      family: 'construction',
      band: 'Social',
      isConstruction: true,
      register: 'plain',
      applicable: true,
      stem: isIi ? prefixS : inflectStemS,
      changedKana: isIi ? 'よさ' : isNaiAdj ? 'なさ' : '',
      tail: 'そう',
      readingStem: isIi ? prefixR : inflectStemR,
      readingChanged: isIi ? 'よさ' : isNaiAdj ? 'なさ' : '',
      readingTail: 'そう',
      meaningHint: `looks ${lexeme.meaning}`,
      notes: isIi || isNaiAdj
        ? 'Famous さ insertion: いい -> よさそう, ない -> なさそう!'
        : 'Drop final い + そう for visual impression (keep い + そうだ for hearsay).',
    },
    'i_adj'
  );

  forms.nominal_no = makeForm(
    {
      key: 'nominal_no',
      label: 'Nominal の (The ... one)',
      jpLabel: '準体助詞の',
      family: 'modifier',
      band: 'Everyday',
      isConstruction: true,
      register: 'neutral',
      applicable: true,
      stem: s,
      changedKana: '',
      tail: 'の',
      readingStem: r,
      readingChanged: '',
      readingTail: 'の',
      meaningHint: `the ${lexeme.meaning} one`,
      notes: 'Adjectives do NOT have a verb potential form; の nominalizes them ("the cold one").',
    },
    'i_adj'
  );

  forms.nominal_koto = makeForm(
    {
      key: 'nominal_koto',
      label: 'Nominal こと',
      jpLabel: 'こと',
      family: 'modifier',
      band: 'Social',
      isConstruction: true,
      register: 'neutral',
      applicable: true,
      stem: s,
      changedKana: '',
      tail: 'こと',
      readingStem: r,
      readingChanged: '',
      readingTail: 'こと',
      meaningHint: `being ${lexeme.meaning} (abstract fact)`,
      notes: 'Packages an adjective predicate as an abstract topic or fact.',
    },
    'i_adj'
  );

  // Explicitly mark verb-only inflections as NOT applicable (never fabricate verb potential on adjectives!)
  const adjNote = 'い-adjectives do NOT have verb potential/passive/causative/progressive conjugations. Use すぎる, そう, く, くて, or nominal の instead.';
  na('masu_stem', 'ます-Stem', '連用形', 'inflection', 'Foundation', 'Only verbs have a ます-stem.');
  na('te_iru', 'ている', 'ている', 'aspect', 'Everyday', adjNote);
  na('te_ita', 'ていた', 'ていた', 'aspect', 'Everyday', adjNote);
  na('te_inai', 'ていない', 'ていない', 'aspect', 'Everyday', adjNote);
  na('te_inakatta', 'ていなかった', 'ていなかった', 'aspect', 'Everyday', adjNote);
  na('te_imasu', 'ています', 'ています', 'aspect', 'Everyday', adjNote);
  na('te_imasen', 'ていません', 'ていません', 'aspect', 'Everyday', adjNote);
  na('te_imashita', 'ていました', 'ていました', 'aspect', 'Everyday', adjNote);
  na('te_imasendeshita', 'ていませんでした', 'ていませんでした', 'aspect', 'Everyday', adjNote);
  na('te_iru_casual', 'てる', 'てる', 'aspect', 'Everyday', adjNote);
  na('te_ita_casual', 'てた', 'てた', 'aspect', 'Everyday', adjNote);
  na('tai', 'たい', 'たい', 'construction', 'Everyday', 'Only verbs take 〜たい; use 欲しい for wanting nouns.');
  na('tai_neg', 'たくない', 'たくない', 'construction', 'Everyday', 'Only verbs take 〜たい.');
  na('tai_past', 'たかった', 'たかった', 'construction', 'Everyday', 'Only verbs take 〜たい.');
  na('te_kudasai', 'てください', 'てください', 'construction', 'Everyday', 'Use verb requests or くて + verb.');
  na('naide_kudasai', 'ないでください', 'ないでください', 'construction', 'Everyday', adjNote);
  na('te_mo_ii', 'てもいい', 'てもいい', 'construction', 'Everyday', 'Use なくてもいい / くてもいい contextually.');
  na('te_wa_ikenai', 'てはいけない', 'てはいけない', 'construction', 'Everyday', adjNote);
  na('nakereba_naranai', 'なければならない', 'なければならない', 'construction', 'Social', adjNote);
  na('nakute_mo_ii', 'なくてもいい', 'なくてもいい', 'construction', 'Everyday', 'Use 〜くてもいい ("even if it is...") directly.');
  na('te_oku', 'ておく', 'ておく', 'construction', 'Everyday', adjNote);
  na('te_miru', 'てみる', 'てみる', 'construction', 'Everyday', adjNote);
  na('te_shimau', 'てしまう', 'てしまう', 'construction', 'Everyday', adjNote);
  na('te_shimau_casual', 'ちゃう', 'ちゃう', 'construction', 'Social', adjNote);
  na('potential', 'Potential', '可能形', 'mood_voice', 'Social', 'い-adjectives do NOT have a verb potential form! Use の ("the X one") or くなれる ("can become X").');
  na('potential_polite', 'Potential (Polite)', '可能形・丁寧', 'mood_voice', 'Social', adjNote);
  na('volitional', 'Volitional', '意向形', 'mood_voice', 'Social', 'Adjectives express conjecture with だろう / でしょう instead.');
  na('volitional_polite', 'Volitional (Polite)', 'ましょう', 'mood_voice', 'Social', adjNote);
  na('passive', 'Passive', '受身形', 'mood_voice', 'Media/Advanced', adjNote);
  na('causative', 'Causative', '使役形', 'mood_voice', 'Media/Advanced', adjNote);
  na('causative_passive', 'Causative-Passive', '使役受身', 'mood_voice', 'Media/Advanced', adjNote);
  na('imperative', 'Imperative', '命令形', 'mood_voice', 'Media/Advanced', adjNote);

  return forms;
}

function conjugateCopular(lexeme: ConjugationLexeme): Record<ConjugationFormKey, ConjugationFormResult> {
  const wc = lexeme.wordClass; // 'na_adj' | 'noun_copula'
  const isNa = wc === 'na_adj';
  const s = lexeme.surface;
  const r = lexeme.reading;

  const forms = {} as Record<ConjugationFormKey, ConjugationFormResult>;
  const na = (key: ConjugationFormKey, label: string, jp: string, fam: ConjugationFormFamily, band: ConjugationBand, note: string) => {
    forms[key] = makeNotApplicable(key, label, jp, fam, band, wc, note);
  };

  forms.dict = makeForm(
    {
      key: 'dict',
      label: 'Dictionary / Plain',
      jpLabel: 'だ (普通形)',
      family: 'inflection',
      band: 'Foundation',
      isConstruction: false,
      register: 'plain',
      applicable: true,
      stem: s,
      changedKana: '',
      tail: 'だ',
      readingStem: r,
      readingChanged: '',
      readingTail: 'だ',
      meaningHint: `is ${lexeme.meaning}`,
      notes: isNa
        ? 'な-adjectives attach だ in plain statements, です when polite, and な before nouns.'
        : 'Nouns attach copula だ/です at predicate position, and の before another noun.',
      altSurfaces: [s],
      altReadings: [r],
    },
    wc
  );
  forms.plain_nonpast = { ...forms.dict, key: 'plain_nonpast', label: 'Plain Nonpast', jpLabel: '普通形・非過去' };

  forms.polite_nonpast = makeForm(
    {
      key: 'polite_nonpast',
      label: 'Polite Nonpast',
      jpLabel: 'です',
      family: 'inflection',
      band: 'Foundation',
      isConstruction: false,
      register: 'polite',
      applicable: true,
      stem: s,
      changedKana: '',
      tail: 'です',
      readingStem: r,
      readingChanged: '',
      readingTail: 'です',
      meaningHint: `is ${lexeme.meaning} (polite)`,
      notes: 'Standard polite copular ending.',
    },
    wc
  );

  forms.plain_neg = makeForm(
    {
      key: 'plain_neg',
      label: 'Plain Negative',
      jpLabel: 'じゃない / ではない',
      family: 'inflection',
      band: 'Foundation',
      isConstruction: false,
      register: 'plain',
      applicable: true,
      stem: s,
      changedKana: '',
      tail: 'じゃない',
      readingStem: r,
      readingChanged: '',
      readingTail: 'じゃない',
      meaningHint: `is not ${lexeme.meaning}`,
      notes: 'Spoken everyday: じゃない. Formal/written: ではない.',
      altSurfaces: [`${s}ではない`],
      altReadings: [`${r}ではない`],
    },
    wc
  );

  forms.polite_neg = makeForm(
    {
      key: 'polite_neg',
      label: 'Polite Negative',
      jpLabel: 'じゃありません / ではありません',
      family: 'inflection',
      band: 'Foundation',
      isConstruction: false,
      register: 'polite',
      applicable: true,
      stem: s,
      changedKana: '',
      tail: 'じゃないです',
      readingStem: r,
      readingChanged: '',
      readingTail: 'じゃないです',
      meaningHint: `is not ${lexeme.meaning} (polite)`,
      notes: 'Casual polite: じゃないです. Standard polite: ではありません / じゃありません.',
      altSurfaces: [`${s}ではありません`, `${s}じゃありません`],
      altReadings: [`${r}ではありません`, `${r}じゃありません`],
    },
    wc
  );

  forms.plain_past = makeForm(
    {
      key: 'plain_past',
      label: 'Plain Past',
      jpLabel: 'だった',
      family: 'inflection',
      band: 'Foundation',
      isConstruction: false,
      register: 'plain',
      applicable: true,
      stem: s,
      changedKana: '',
      tail: 'だった',
      readingStem: r,
      readingChanged: '',
      readingTail: 'だった',
      meaningHint: `was ${lexeme.meaning}`,
      notes: 'Plain copular past.',
    },
    wc
  );

  forms.polite_past = makeForm(
    {
      key: 'polite_past',
      label: 'Polite Past',
      jpLabel: 'でした',
      family: 'inflection',
      band: 'Foundation',
      isConstruction: false,
      register: 'polite',
      applicable: true,
      stem: s,
      changedKana: '',
      tail: 'でした',
      readingStem: r,
      readingChanged: '',
      readingTail: 'でした',
      meaningHint: `was ${lexeme.meaning} (polite)`,
      notes: 'Polite copular past.',
    },
    wc
  );

  forms.plain_past_neg = makeForm(
    {
      key: 'plain_past_neg',
      label: 'Plain Past Negative',
      jpLabel: 'じゃなかった',
      family: 'inflection',
      band: 'Foundation',
      isConstruction: false,
      register: 'plain',
      applicable: true,
      stem: s,
      changedKana: '',
      tail: 'じゃなかった',
      readingStem: r,
      readingChanged: '',
      readingTail: 'じゃなかった',
      meaningHint: `was not ${lexeme.meaning}`,
      notes: 'Formal written: ではなかった.',
      altSurfaces: [`${s}ではなかった`],
      altReadings: [`${r}ではなかった`],
    },
    wc
  );

  forms.polite_past_neg = makeForm(
    {
      key: 'polite_past_neg',
      label: 'Polite Past Negative',
      jpLabel: 'じゃなかったです / ではありませんでした',
      family: 'inflection',
      band: 'Foundation',
      isConstruction: false,
      register: 'polite',
      applicable: true,
      stem: s,
      changedKana: '',
      tail: 'じゃなかったです',
      readingStem: r,
      readingChanged: '',
      readingTail: 'じゃなかったです',
      meaningHint: `was not ${lexeme.meaning} (polite)`,
      notes: 'Formal polite: ではありませんでした.',
      altSurfaces: [`${s}ではありませんでした`, `${s}じゃありませんでした`],
      altReadings: [`${r}ではありませんでした`, `${r}じゃありませんでした`],
    },
    wc
  );

  forms.te = makeForm(
    {
      key: 'te',
      label: 'で-Link',
      jpLabel: 'で形',
      family: 'inflection',
      band: 'Everyday',
      isConstruction: false,
      register: 'neutral',
      applicable: true,
      stem: s,
      changedKana: '',
      tail: 'で',
      readingStem: r,
      readingChanged: '',
      readingTail: 'で',
      meaningHint: `${lexeme.meaning} and...`,
      notes: 'Chains clauses or traits cleanly (e.g. 静かで便利です).',
    },
    wc
  );

  forms.attributive = makeForm(
    {
      key: 'attributive',
      label: isNa ? 'Modifier (〜な + Noun)' : 'Modifier (〜の + Noun)',
      jpLabel: isNa ? '連体・な' : '連体・の',
      family: 'modifier',
      band: 'Foundation',
      isConstruction: false,
      register: 'neutral',
      applicable: true,
      stem: s,
      changedKana: '',
      tail: isNa ? 'な' : 'の',
      readingStem: r,
      readingChanged: '',
      readingTail: isNa ? 'な' : 'の',
      meaningHint: isNa ? `a ${lexeme.meaning} [noun]` : `[noun] of ${lexeme.meaning}`,
      notes: isNa
        ? 'な-adjectives MUST bridge with な before a noun (NEVER 静かの場所!).'
        : 'Nouns link to other nouns with の (e.g. 学生の本, 駅前のカフェ).',
    },
    wc
  );

  forms.adverbial = isNa
    ? makeForm(
        {
          key: 'adverbial',
          label: 'Adverbial (〜に)',
          jpLabel: '副詞・に',
          family: 'modifier',
          band: 'Everyday',
          isConstruction: false,
          register: 'neutral',
          applicable: true,
          stem: s,
          changedKana: '',
          tail: 'に',
          readingStem: r,
          readingChanged: '',
          readingTail: 'に',
          meaningHint: `${lexeme.meaning}ly (modifies a verb)`,
          notes: 'Example: 静かに話す / 大切にする.',
        },
        wc
      )
    : makeNotApplicable(
        'adverbial',
        'Adverbial',
        '副詞・に',
        'modifier',
        'Everyday',
        wc,
        'Nouns typically link with の or function with particles rather than な-adjective adverbial に.'
      );

  forms.cond_nara = makeForm(
    {
      key: 'cond_nara',
      label: 'Conditional なら',
      jpLabel: 'なら条件',
      family: 'conditional',
      band: 'Social',
      isConstruction: true,
      register: 'neutral',
      applicable: true,
      stem: s,
      changedKana: '',
      tail: 'なら',
      readingStem: r,
      readingChanged: '',
      readingTail: 'なら',
      meaningHint: `if it is ${lexeme.meaning}`,
      notes: 'Picks up a topic directly (never inserts だ before なら!).',
    },
    wc
  );

  forms.cond_tara = makeForm(
    {
      key: 'cond_tara',
      label: 'Conditional だったら',
      jpLabel: 'だったら',
      family: 'conditional',
      band: 'Social',
      isConstruction: false,
      register: 'neutral',
      applicable: true,
      stem: s,
      changedKana: '',
      tail: 'だったら',
      readingStem: r,
      readingChanged: '',
      readingTail: 'だったら',
      meaningHint: `if it is/were ${lexeme.meaning}`,
      notes: 'Everyday flexible conditional for nouns and な-adjectives.',
    },
    wc
  );

  forms.cond_ba = makeForm(
    {
      key: 'cond_ba',
      label: 'Conditional であれば',
      jpLabel: 'であれば',
      family: 'conditional',
      band: 'Media/Advanced',
      isConstruction: true,
      register: 'neutral',
      applicable: true,
      stem: s,
      changedKana: '',
      tail: 'であれば',
      readingStem: r,
      readingChanged: '',
      readingTail: 'であれば',
      meaningHint: `if it should be ${lexeme.meaning} (formal)`,
      notes: 'Formal written conditional; everyday speech uses なら or だったら.',
    },
    wc
  );

  forms.cond_to = makeForm(
    {
      key: 'cond_to',
      label: 'Conditional だと',
      jpLabel: 'だと',
      family: 'conditional',
      band: 'Social',
      isConstruction: true,
      register: 'neutral',
      applicable: true,
      stem: s,
      changedKana: '',
      tail: 'だと',
      readingStem: r,
      readingChanged: '',
      readingTail: 'だと',
      meaningHint: `if it is ${lexeme.meaning} (consequence)`,
      notes: 'Example: 雨だと中止になります.',
    },
    wc
  );

  forms.sugiru = isNa
    ? makeForm(
        {
          key: 'sugiru',
          label: 'すぎる (Too ...)',
          jpLabel: 'すぎる',
          family: 'construction',
          band: 'Everyday',
          isConstruction: true,
          register: 'plain',
          applicable: true,
          stem: s,
          changedKana: '',
          tail: 'すぎる',
          readingStem: r,
          readingChanged: '',
          readingTail: 'すぎる',
          meaningHint: `too ${lexeme.meaning}`,
          notes: 'Attach すぎる directly to the な-adjective stem (no な!).',
        },
        wc
      )
    : makeNotApplicable('sugiru', 'すぎる', 'すぎる', 'construction', 'Everyday', wc, 'すぎる attaches to verbs and adjectives, not ordinary nouns.');

  forms.sou_visual = isNa
    ? makeForm(
        {
          key: 'sou_visual',
          label: 'そう (Looks ...)',
          jpLabel: '様態そう',
          family: 'construction',
          band: 'Social',
          isConstruction: true,
          register: 'plain',
          applicable: true,
          stem: s,
          changedKana: '',
          tail: 'そう',
          readingStem: r,
          readingChanged: '',
          readingTail: 'そう',
          meaningHint: `looks ${lexeme.meaning}`,
          notes: 'Drop な and attach そう directly (e.g. 便利そう, 静かそう).',
        },
        wc
      )
    : makeNotApplicable('sou_visual', 'そう', '様態そう', 'construction', 'Social', wc, 'Nouns use みたい / らしい rather than visual そう.');

  forms.nominal_no = isNa
    ? makeForm(
        {
          key: 'nominal_no',
          label: 'Nominal なの (The ... one)',
          jpLabel: 'なの',
          family: 'modifier',
          band: 'Everyday',
          isConstruction: true,
          register: 'neutral',
          applicable: true,
          stem: s,
          changedKana: '',
          tail: 'なの',
          readingStem: r,
          readingChanged: '',
          readingTail: 'なの',
          meaningHint: `the ${lexeme.meaning} one / explanatory`,
          notes: 'な-adjectives MUST keep な before の (静かなの, NEVER 静かの!).',
        },
        wc
      )
    : makeForm(
        {
          key: 'nominal_no',
          label: 'Explanatory なの / なんだ',
          jpLabel: 'なの・なんだ',
          family: 'modifier',
          band: 'Everyday',
          isConstruction: true,
          register: 'neutral',
          applicable: true,
          stem: s,
          changedKana: '',
          tail: 'なんだ',
          readingStem: r,
          readingChanged: '',
          readingTail: 'なんだ',
          meaningHint: `it's that it is ${lexeme.meaning}`,
          notes: 'Nouns take な before explanatory の/んだ/んです.',
        },
        wc
      );

  forms.nominal_koto = makeForm(
    {
      key: 'nominal_koto',
      label: isNa ? 'Nominal なこと' : 'Nominal であること',
      jpLabel: 'こと',
      family: 'modifier',
      band: 'Social',
      isConstruction: true,
      register: 'neutral',
      applicable: true,
      stem: s,
      changedKana: '',
      tail: isNa ? 'なこと' : 'であること',
      readingStem: r,
      readingChanged: '',
      readingTail: isNa ? 'なこと' : 'であること',
      meaningHint: `being ${lexeme.meaning}`,
      notes: 'Abstract nominalization using こと.',
    },
    wc
  );

  const copNote = `${isNa ? 'な-adjectives' : 'Nouns'} do NOT have verb potential, progressive, passive, or causative conjugations. Use copular endings (だ/です, じゃない, だった, で, なら).`;
  na('masu_stem', 'ます-Stem', '連用形', 'inflection', 'Foundation', 'Only verbs have a ます-stem.');
  na('te_iru', 'ている', 'ている', 'aspect', 'Everyday', copNote);
  na('te_ita', 'ていた', 'ていた', 'aspect', 'Everyday', copNote);
  na('te_inai', 'ていない', 'ていない', 'aspect', 'Everyday', copNote);
  na('te_inakatta', 'ていなかった', 'ていなかった', 'aspect', 'Everyday', copNote);
  na('te_imasu', 'ています', 'ています', 'aspect', 'Everyday', copNote);
  na('te_imasen', 'ていません', 'ていません', 'aspect', 'Everyday', copNote);
  na('te_imashita', 'ていました', 'ていました', 'aspect', 'Everyday', copNote);
  na('te_imasendeshita', 'ていませんでした', 'ていませんでした', 'aspect', 'Everyday', copNote);
  na('te_iru_casual', 'てる', 'てる', 'aspect', 'Everyday', copNote);
  na('te_ita_casual', 'てた', 'てた', 'aspect', 'Everyday', copNote);
  na('tai', 'たい', 'たい', 'construction', 'Everyday', copNote);
  na('tai_neg', 'たくない', 'たくない', 'construction', 'Everyday', copNote);
  na('tai_past', 'たかった', 'たかった', 'construction', 'Everyday', copNote);
  na('te_kudasai', 'てください', 'てください', 'construction', 'Everyday', copNote);
  na('naide_kudasai', 'ないでください', 'ないでください', 'construction', 'Everyday', copNote);
  na('te_mo_ii', 'てもいい', 'てもいい', 'construction', 'Everyday', 'Use 〜でもいい directly for nouns and な-adjectives.');
  na('te_wa_ikenai', 'てはいけない', 'てはいけない', 'construction', 'Everyday', 'Use 〜ではいけない / 〜じゃだめ.');
  na('nakereba_naranai', 'なければならない', 'なければならない', 'construction', 'Social', copNote);
  na('nakute_mo_ii', 'なくてもいい', 'なくてもいい', 'construction', 'Everyday', 'Use 〜じゃなくてもいい.');
  na('te_oku', 'ておく', 'ておく', 'construction', 'Everyday', copNote);
  na('te_miru', 'てみる', 'てみる', 'construction', 'Everyday', copNote);
  na('te_shimau', 'てしまう', 'てしまう', 'construction', 'Everyday', copNote);
  na('te_shimau_casual', 'ちゃう', 'ちゃう', 'construction', 'Social', copNote);
  na('potential', 'Potential', '可能形', 'mood_voice', 'Social', `${isNa ? 'な-adjectives' : 'Nouns'} do NOT have a verb potential form! Use なれる ("can become") or の/な modifier instead.`);
  na('potential_polite', 'Potential (Polite)', '可能形・丁寧', 'mood_voice', 'Social', copNote);
  na('volitional', 'Volitional', '意向形', 'mood_voice', 'Social', 'Use だろう / でしょう for conjecture instead.');
  na('volitional_polite', 'Volitional (Polite)', 'ましょう', 'mood_voice', 'Social', copNote);
  na('passive', 'Passive', '受身形', 'mood_voice', 'Media/Advanced', copNote);
  na('causative', 'Causative', '使役形', 'mood_voice', 'Media/Advanced', copNote);
  na('causative_passive', 'Causative-Passive', '使役受身', 'mood_voice', 'Media/Advanced', copNote);
  na('imperative', 'Imperative', '命令形', 'mood_voice', 'Media/Advanced', copNote);

  return forms;
}

/** Computes the complete structured conjugation map for any lexeme. */
export function conjugateLexeme(lexeme: ConjugationLexeme): Record<ConjugationFormKey, ConjugationFormResult> {
  if (lexeme.wordClass === 'i_adj') return conjugateIAdj(lexeme);
  if (lexeme.wordClass === 'na_adj' || lexeme.wordClass === 'noun_copula') return conjugateCopular(lexeme);
  return conjugateVerb(lexeme);
}

/** Builds the 4x4 Plain / Polite / Progressive / Polarity matrix accurately per word class. */
export function buildPolarityAspectMatrix(lexeme: ConjugationLexeme): PolarityAspectMatrixRow[] {
  const f = conjugateLexeme(lexeme);
  if (lexeme.wordClass === 'i_adj' || lexeme.wordClass === 'na_adj' || lexeme.wordClass === 'noun_copula') {
    return [
      {
        rowId: 'plain',
        label: 'Plain',
        jpLabel: '普通形',
        nonpastAff: f.plain_nonpast,
        nonpastNeg: f.plain_neg,
        pastAff: f.plain_past,
        pastNeg: f.plain_past_neg,
      },
      {
        rowId: 'polite',
        label: 'Polite',
        jpLabel: '丁寧形',
        nonpastAff: f.polite_nonpast,
        nonpastNeg: f.polite_neg,
        pastAff: f.polite_past,
        pastNeg: f.polite_past_neg,
      },
    ];
  }
  return [
    {
      rowId: 'plain',
      label: 'Plain',
      jpLabel: '普通形',
      nonpastAff: f.plain_nonpast,
      nonpastNeg: f.plain_neg,
      pastAff: f.plain_past,
      pastNeg: f.plain_past_neg,
    },
    {
      rowId: 'polite',
      label: 'Polite',
      jpLabel: '丁寧形',
      nonpastAff: f.polite_nonpast,
      nonpastNeg: f.polite_neg,
      pastAff: f.polite_past,
      pastNeg: f.polite_past_neg,
    },
    {
      rowId: 'plain_prog',
      label: 'Plain ている',
      jpLabel: 'ている形',
      nonpastAff: f.te_iru,
      nonpastNeg: f.te_inai,
      pastAff: f.te_ita,
      pastNeg: f.te_inakatta,
      note: 'Casual spoken drops い (てる / てた / てない / てなかった).',
    },
    {
      rowId: 'polite_prog',
      label: 'Polite ています',
      jpLabel: 'ています形',
      nonpastAff: f.te_imasu,
      nonpastNeg: f.te_imasen,
      pastAff: f.te_imashita,
      pastNeg: f.te_imasendeshita,
    },
  ];
}

/**
 * Generates the Subject / Topic / Question comparative paradigm proving
 * Japanese predicates DO NOT conjugate by person or number.
 */
export function buildSubjectQuestionParadigm(lexeme: ConjugationLexeme): SubjectParadigmRow[] {
  const f = conjugateLexeme(lexeme);
  const subjects: Array<{ personLabel: string; topic: string; pronounNote: string }> = [
    { personLabel: '(Omitted · Natural)', topic: '', pronounNote: 'Most natural in live conversation when context is clear.' },
    { personLabel: 'I (私)', topic: '私は', pronounNote: 'Used only for contrast or explicit self-introduction.' },
    { personLabel: 'You (君)', topic: '君は', pronounNote: 'Often replaced with the listener’s name + さん.' },
    { personLabel: 'He / She (彼)', topic: '彼は', pronounNote: 'Same exact predicate shape as "I" and "We"!' },
    { personLabel: 'We (私たち)', topic: '私たちは', pronounNote: 'No plural verb agreement in Japanese.' },
    { personLabel: 'They (彼ら)', topic: '彼らは', pronounNote: 'Predicate stays identical across every person/number.' },
  ];

  const isVerb = lexeme.wordClass === 'godan' || lexeme.wordClass === 'ichidan' || lexeme.wordClass === 'suru' || lexeme.wordClass === 'kuru';
  const qBase = lexeme.wordClass === 'na_adj' || lexeme.wordClass === 'noun_copula' ? lexeme.surface : f.plain_nonpast.surface;
  const politeQ = `${f.polite_nonpast.surface}か。`;
  const invNegQ = isVerb
    ? `${f.polite_neg.surface}か。`
    : `${f.polite_neg.surface}か。`;
  const casNegQ = `${f.plain_neg.surface}の？`;

  return subjects.map((subj) => {
    const t = subj.topic;
    return {
      personLabel: subj.personLabel,
      pronounNote: subj.pronounNote,
      topicSurface: t || '(省略)',
      affNonpast: `${t}${f.plain_nonpast.surface}。`,
      negNonpast: `${t}${f.plain_neg.surface}。`,
      politeQuestion: `${t}${politeQ}`,
      invitationNegQ: `${t}${invNegQ}`,
      casualNegQ: `${t}${casNegQ}`,
    };
  }).map((r, i) =>
    i === 0
      ? {
          ...r,
          casualNegQ: `${f.plain_neg.surface}の？`,
          affNonpast: `${qBase}${lexeme.wordClass === 'na_adj' || lexeme.wordClass === 'noun_copula' ? 'だ' : ''}。`,
        }
      : r
  );
}

// =============================================================================
// OPEN VOCABULARY INDEXER & CUSTOM PARSER (zero arbitrary caps!)
// =============================================================================

function mapLegacyKind(kind: ConjugationEntry['kind']): ConjugationWordClass {
  if (kind === 'Godan Verb') return 'godan';
  if (kind === 'Ichidan Verb') return 'ichidan';
  if (kind === 'い-Adjective') return 'i_adj';
  if (kind === 'な-Adjective') return 'na_adj';
  return 'suru';
}

function mapSenseInflectionClass(cls: LivingInflectionClass): ConjugationWordClass | null {
  if (cls === 'godan') return 'godan';
  if (cls === 'ichidan') return 'ichidan';
  if (cls === 'suru') return 'suru';
  if (cls === 'kuru') return 'kuru';
  if (cls === 'i_adj') return 'i_adj';
  if (cls === 'na_adj') return 'na_adj';
  return null;
}

const NOUN_ONLY_SUFFIX_RX = /(?:街|語|感|類|所|品|名|著|書|券|権|代|料|前|後|道|車|機|庫|器|法|式|化|園|祭|宿|靴|服|儀|顔|雨|風|水|火|塚|句|木|景|眉|唄|仲|毛|魚|巾|髪|鳥|罪|年|人|員|戦|言|音|さ|気?分)$/;
const PARTICLE_PHRASE_RX = /^.{2,}[をのにもが]/;

function inferClassFromSurface(
  surface: string,
  reading: string,
  meaning?: string
): { wordClass: ConjugationWordClass; godanEnding?: GodanEnding; confidence: 'verified' | 'heuristic' } {
  const s = surface.trim();
  const r = katakanaToHiragana(reading.trim());
  const m = (meaning ?? '').toLowerCase();

  // 1. Explicit verified exceptions & lookup tables first
  if (s === 'する' || s.endsWith('する')) {
    return { wordClass: 'suru', confidence: s === 'する' ? 'verified' : 'heuristic' };
  }
  if (s === '来る' || s === 'くる' || s.endsWith('来る')) {
    return { wordClass: 'kuru', confidence: 'verified' };
  }
  if (HONORIFIC_EXCEPTIONS[s] || HONORIFIC_EXCEPTIONS[r]) {
    return { wordClass: 'godan', godanEnding: 'る', confidence: 'verified' };
  }
  if (s === '行く' || s === 'ある' || s === '有る' || s === '在る') {
    return { wordClass: 'godan', godanEnding: s.slice(-1) as GodanEnding, confidence: 'verified' };
  }
  if (STRICT_GODAN_KANJI.has(s)) {
    return { wordClass: 'godan', godanEnding: 'る', confidence: 'verified' };
  }
  if (STRICT_ICHIDAN_KANJI.has(s)) {
    return { wordClass: 'ichidan', confidence: 'verified' };
  }
  if (KNOWN_I_ADJ_SET.has(s)) {
    return { wordClass: 'i_adj', confidence: 'verified' };
  }
  if (KNOWN_NA_ADJ_SET.has(s)) {
    return { wordClass: 'na_adj', confidence: 'verified' };
  }

  // 2. Productive na-adjective suffixes (〜的, 〜やか, 〜らか)
  if (/^[\u4e00-\u9faf]{1,4}的$/.test(s) || /^[\u4e00-\u9faf]+(?:やか|らか)$/.test(s)) {
    return { wordClass: 'na_adj', confidence: 'verified' };
  }

  // 3. Verb checks BEFORE na-adj gloss heuristics (prevents 鎮める "to quiet" -> na_adj!)
  const lastChar = s.slice(-1);
  if (lastChar === 'る' && r.endsWith('る')) {
    if (GODAN_IRU_ERU_READINGS.has(r)) {
      return { wordClass: 'godan', godanEnding: 'る', confidence: 'heuristic' };
    }
    if (KANA_ICHIDAN_ENDINGS.test(r)) {
      return { wordClass: 'ichidan', confidence: 'heuristic' };
    }
    return { wordClass: 'godan', godanEnding: 'る', confidence: 'heuristic' };
  }

  if (GODAN_ENDINGS_SET.has(lastChar) && lastChar !== 'る') {
    // Guard against nouns ending in hiragana kana (rare, e.g. 居心地 doesn't match; 微笑み doesn't match)
    return { wordClass: 'godan', godanEnding: lastChar as GodanEnding, confidence: 'heuristic' };
  }

  // 4. い-adjective check (avoid na-adj like 綺麗/嫌い/幸い already handled above & nouns like 違い/願い/見舞い)
  if (s.endsWith('い') && r.endsWith('い') && s.length >= 2) {
    if (s.endsWith('しい') && r.endsWith('しい')) {
      return { wordClass: 'i_adj', confidence: 'heuristic' };
    }
    if (/(?:\(n\)|noun|day|holiday|smell|feeling|thought|wish|mistake|fight|promise|game|card|escape)/.test(m) && !/\b(to be|adj|very)\b/.test(m)) {
      return { wordClass: 'noun_copula', confidence: 'heuristic' };
    }
    if (/(?:^|\b)(cold|hot|high|low|big|small|new|old|good|bad|fast|slow|hard|easy|fun|sad|happy|bright|dark|near|far|long|short|wide|narrow|heavy|light|sweet|bitter|spicy|sour|salty|strong|weak|young|warm|cool|painful|scary|cute|beautiful|ugly|tasty|delicious|expensive|cheap|busy|noisy|boring|interesting|difficult|early|late|deep|shallow|thick|thin|soft|round|clean|dirty|strict|gentle|lonely|sleepy|tired|dangerous|safe|sharp|detailed|yellow|fine|uneasy|adorable|vivid|helpless|polite|skillful)/.test(m)) {
      return { wordClass: 'i_adj', confidence: 'heuristic' };
    }
  }

  // 5. Narrowed na-adjective gloss check (never captures nouns like 住宅街, 丁寧語, 無料配布, 達成感!)
  if (
    !s.endsWith('い') &&
    !NOUN_ONLY_SUFFIX_RX.test(s) &&
    !/^(お|ご|最)/.test(s) &&
    s.length <= 4 &&
    !m.startsWith('to ') &&
    /(?:^|\b)(na-adj|quiet|convenient|important|famous|healthy|simple|polite|kind|free|safe|dangerous|skillful|clumsy|serious|clean|unclean|possible|impossible|necessary|unnecessary|careful|gentle|refined|lively|earnest|dainty)\b/.test(m) &&
    !/(?:\b(noun|district|alley|neighborhood|bow|speech|language|quote|temple|spot|book|shipping|giveaway|admission|fee|ticket|pride|complex|battle|fan|facade|tea|rest|charm|backstreet|route|type|class|winery|manner|restraint|injury|face|weapon|powder|water|sweep|investigation|observation|expense|disposition|view|literature|tree|work|rain|drizzle|breeze|smile|look|blessing|festival|center|traffic|maintenance|cut|embroidery|wrinkle|sweetness|art|cloth|napkin)\b)/.test(m)
  ) {
    return { wordClass: 'na_adj', confidence: 'heuristic' };
  }

  return { wordClass: 'noun_copula', confidence: 'heuristic' };
}

/** Checks if a lexicon entry is plausibly eligible as a verb, adjective, or copular noun. */
function isLexiconEntryEligibleForOpenIndex(word: string, reading: string, meaning: string): boolean {
  if (!word || !reading) return false;
  if (word.includes(' ') || word.includes('・') || word.length > 10) return false;
  // Always keep verified lookup entries
  if (
    STRICT_GODAN_KANJI.has(word) ||
    STRICT_ICHIDAN_KANJI.has(word) ||
    KNOWN_NA_ADJ_SET.has(word) ||
    KNOWN_I_ADJ_SET.has(word)
  ) {
    return true;
  }
  // Exclude proverbs, idioms, particle-joined phrases, and pre-noun adjectivals
  if (/^(?:誰にも|に伴い|飽くまで|地味に|努めて|凡ゆる|汎ゆる|犬猿の仲|猿も木から落ちる|罠を張る|噂に上る|月を眺める|虜になる|殴る蹴る|草生える|元気出る|暇がない|残暑見舞い|福笑い|命拾い)$/.test(word)) {
    return false;
  }
  if (word.length >= 4 && PARTICLE_PHRASE_RX.test(word) && !word.endsWith('する') && !word.endsWith('いる') && !word.endsWith('ある')) {
    return false;
  }
  // Keep productive 〜的 / 〜やか / 〜らか na-adjectives
  if (/^[\u4e00-\u9faf]{1,4}的$/.test(word) || /^[\u4e00-\u9faf]+(?:やか|らか)$/.test(word)) {
    return true;
  }
  const m = meaning.toLowerCase();
  if ((m.startsWith('to ') || /\bverb\b/.test(m)) && /^[\u3040-\u30ff\u4e00-\u9faf]+$/.test(word)) {
    const last = word.slice(-1);
    if (GODAN_ENDINGS_SET.has(last) || word.endsWith('する') || word.endsWith('くる') || word.endsWith('来る')) {
      return true;
    }
  }
  if (word.endsWith('する') || word.endsWith('いる') || word.endsWith('ある')) return true;
  const last = word.slice(-1);
  if (GODAN_ENDINGS_SET.has(last) && /^[\u3040-\u30ff\u4e00-\u9faf]+$/.test(word)) {
    if (word.length >= 2 && /[\u4e00-\u9faf][\u3040-\u309f]+$/.test(word) && !/(?:ない|ず|て|で|に|まで|ばかり)$/.test(word)) {
      return true;
    }
  }
  if (
    word.endsWith('い') &&
    /[\u4e00-\u9faf][\u3040-\u309f]*い$/.test(word) &&
    !/(?:笑い|見舞い|拾い|思い|想い|違い|願い|匂い|祝い|戦い|戦い|沿い|遣い|払い|使い|占い|誓い|誘い|集い|憩い|装い|戸惑い|飼い)$/.test(word) &&
    (word.endsWith('しい') ||
      /(cold|hot|high|low|big|small|new|old|good|bad|fast|slow|fun|hard|easy|tasty|delicious|sad|happy|warm|cool|near|far|long|short|strong|weak|bright|dark|expensive|cheap|busy|deep|heavy|light|sweet|spicy|scary|cute|interesting|boring|difficult|early|late|wide|narrow|painful|clean|dirty|sharp|gentle|kind|sleepy|yellow|fine|uneasy|adorable|vivid|helpless|polite|skillful)/.test(m))
  ) {
    return true;
  }
  // Include clear core na-adjectives / copular words (never random noun compounds!)
  if (
    !NOUN_ONLY_SUFFIX_RX.test(word) &&
    /(?:^|\b)(quiet|convenient|important|famous|healthy|simple|polite|wonderful|safe|dangerous|possible|impossible|necessary|favorite|skillful|clumsy|serious|lively|clean|pretty|comfortable|free|fine|okay)\b/.test(m) &&
    !/(?:noun|district|alley|neighborhood|bow|speech|language|quote|temple|spot|book|shipping|giveaway|admission|fee|ticket|pride|complex|battle|fan|facade|tea|rest|charm|backstreet|route|type|class|winery|manner|restraint|injury|face|weapon|powder|water|sweep|investigation|observation|expense|disposition|view|literature|tree|work|rain|drizzle|breeze|smile|look|blessing|festival|center|traffic|maintenance|cut|embroidery|wrinkle|sweetness|art|cloth|napkin)/.test(m) &&
    word.length <= 4
  ) {
    return true;
  }
  return false;
}

/** Builds the open, searchable conjugation vocabulary index with zero arbitrary caps. */
export function buildConjugationVocabularyIndex(save?: PlayerSaveData): ConjugationLexeme[] {
  const byKey = new Map<string, ConjugationLexeme>();

  const add = (lex: ConjugationLexeme) => {
    const key = `${lex.surface}|${lex.reading}|${lex.wordClass}`;
    const existing = byKey.get(key);
    if (existing && existing.confidence === 'verified' && lex.confidence !== 'verified') return;
    byKey.set(key, lex);
  };

  // 1. All 38 curated CONJUGATION_DRILLS (preserving exact legacy IDs!)
  for (const d of CONJUGATION_DRILLS) {
    let wc: ConjugationWordClass = mapLegacyKind(d.kind);
    if (d.id === 'kuru') wc = 'kuru';
    else if (d.id === 'iku') wc = 'godan';
    else if (d.id === 'suru') wc = 'suru';
    const reading = katakanaToHiragana(d.reading);
    const exception = detectException(d.base, reading, wc);
    const godanEnding = wc === 'godan' ? (d.base.slice(-1) as GodanEnding) : undefined;
    add({
      id: `drill:${d.id}`,
      surface: d.base,
      reading,
      meaning: d.meaning,
      wordClass: wc,
      godanEnding,
      exception,
      source: 'drill_curated',
      confidence: 'verified',
      legacyDrillId: d.id,
      disambiguationNote: AMBIGUOUS_VERB_PAIRS[d.base]?.[0]?.note,
    });
  }

  // Ensure canonical exceptions exist explicitly
  const coreExtras: Array<[string, string, string, ConjugationWordClass, GodanEnding | undefined]> = [
    ['ある', 'ある', 'exist (inanimate) / have', 'godan', 'る'],
    ['いる', 'いる', 'exist (animate) / be at', 'ichidan', undefined],
    ['おっしゃる', 'おっしゃる', 'say (honorific)', 'godan', 'る'],
    ['くださる', 'くださる', 'give to me (honorific)', 'godan', 'る'],
    ['いらっしゃる', 'いらっしゃる', 'be / come / go (honorific)', 'godan', 'る'],
    ['なさる', 'なさる', 'do (honorific)', 'godan', 'る'],
    ['ござる', 'ござる', 'exist (humble/polite)', 'godan', 'る'],
    ['勉強する', 'べんきょうする', 'study', 'suru', undefined],
    ['予約する', 'よやくする', 'reserve / book', 'suru', undefined],
    ['連絡する', 'れんらくする', 'contact / message', 'suru', undefined],
    ['確認する', 'かくにんする', 'confirm / check', 'suru', undefined],
    ['準備する', 'じゅんびする', 'prepare', 'suru', undefined],
    ['持ってくる', 'もってくる', 'bring along', 'kuru', undefined],
    ['学生', 'がくせい', 'student (noun)', 'noun_copula', undefined],
    ['雨', 'あめ', 'rain (noun)', 'noun_copula', undefined],
    ['駅', 'えき', 'station (noun)', 'noun_copula', undefined],
    ['先生', 'せんせい', 'teacher (noun)', 'noun_copula', undefined],
    ['会社員', 'かいしゃいん', 'office worker (noun)', 'noun_copula', undefined],
    ['好き', 'すき', 'liked / fond of', 'na_adj', undefined],
    ['大好き', 'だいすき', 'loved / adore', 'na_adj', undefined],
    ['上手', 'じょうず', 'skillful / good at', 'na_adj', undefined],
    ['下手', 'へた', 'unskilled / bad at', 'na_adj', undefined],
    ['得意', 'とくい', 'strong point / skilled at', 'na_adj', undefined],
    ['苦手', 'にがて', 'weak at / dislike', 'na_adj', undefined],
    ['大丈夫', 'だいじょうぶ', 'all right / okay', 'na_adj', undefined],
    ['親切', 'しんせつ', 'kind / helpful', 'na_adj', undefined],
    ['丁寧', 'ていねい', 'polite / careful', 'na_adj', undefined],
    ['清潔', 'せいけつ', 'clean / hygienic', 'na_adj', undefined],
    ['真剣', 'しんけん', 'serious / earnest', 'na_adj', undefined],
    ['真面目', 'まじめ', 'serious / diligent', 'na_adj', undefined],
    ['不便', 'ふべん', 'inconvenient', 'na_adj', undefined],
    ['可能', 'かのう', 'possible', 'na_adj', undefined],
    ['不可能', 'ふかのう', 'impossible', 'na_adj', undefined],
    ['素敵', 'すてき', 'lovely / wonderful', 'na_adj', undefined],
    ['穏やか', 'おだやか', 'calm / gentle', 'na_adj', undefined],
    ['自由', 'じゆう', 'free / unrestricted (also noun: freedom)', 'na_adj', undefined],
    ['安全', 'あんぜん', 'safe (also noun: safety)', 'na_adj', undefined],
    ['健康', 'けんこう', 'healthy (also noun: health)', 'na_adj', undefined],
    ['自然', 'しぜん', 'natural (also noun: nature)', 'na_adj', undefined],
    ['必要', 'ひつよう', 'necessary (also noun: necessity)', 'na_adj', undefined],
    ['無理', 'むり', 'unreasonable / impossible (also noun)', 'na_adj', undefined],
    ['平和', 'へいわ', 'peaceful (also noun: peace)', 'na_adj', undefined],
    ['元気', 'げんき', 'energetic / well', 'na_adj', undefined],
    ['有名', 'ゆうめい', 'famous', 'na_adj', undefined],
    ['綺麗', 'きれい', 'clean / pretty (looks like い-adj!)', 'na_adj', undefined],
    ['嫌い', 'きらい', 'disliked (looks like い-adj!)', 'na_adj', undefined],
    ['高い', 'たかい', 'expensive / tall', 'i_adj', undefined],
    ['安い', 'やすい', 'inexpensive / cheap', 'i_adj', undefined],
    ['寒い', 'さむい', 'cold (weather)', 'i_adj', undefined],
    ['暑い', 'あつい', 'hot (weather)', 'i_adj', undefined],
    ['面白い', 'おもしろい', 'interesting / funny', 'i_adj', undefined],
    ['つまらない', 'つまらない', 'boring / dull', 'i_adj', undefined],
    ['退屈', 'たいくつ', 'bored / boring', 'na_adj', undefined],
    ['走る', 'はしる', 'run (godan -iru)', 'godan', 'る'],
    ['入る', 'はいる', 'enter (godan -iru)', 'godan', 'る'],
    ['切る', 'きる', 'cut (godan -iru)', 'godan', 'る'],
    ['着る', 'きる', 'wear upper clothes (ichidan)', 'ichidan', undefined],
    ['要る', 'いる', 'need (godan -iru)', 'godan', 'る'],
    ['寝る', 'ねる', 'sleep (ichidan)', 'ichidan', undefined],
    ['起きる', 'おきる', 'wake up (ichidan)', 'ichidan', undefined],
    ['急ぐ', 'いそぐ', 'hurry (ぐ-godan)', 'godan', 'ぐ'],
    ['飲む', 'のむ', 'drink (む-godan)', 'godan', 'む'],
    ['遊ぶ', 'あそぶ', 'play / hang out (ぶ-godan)', 'godan', 'ぶ'],
    ['立つ', 'たつ', 'stand up (つ-godan)', 'godan', 'つ'],
    ['出す', 'だす', 'take out / submit (す-godan)', 'godan', 'す'],
    ['聴く', 'きく', 'listen to (く-godan)', 'godan', 'く'],
    ['会う', 'あう', 'meet (う-godan)', 'godan', 'う'],
    ['作る', 'つくる', 'make (る-godan)', 'godan', 'る'],
    ['終える', 'おえる', 'finish something (ichidan)', 'ichidan', undefined],
    ['始める', 'はじめる', 'start something (ichidan)', 'ichidan', undefined],
    ['続ける', 'つづける', 'continue something (ichidan)', 'ichidan', undefined],
    ['忘れる', 'わすれる', 'forget (ichidan)', 'ichidan', undefined],
    ['借りる', 'かりる', 'borrow (ichidan)', 'ichidan', undefined],
    ['降りる', 'おりる', 'get off a train (ichidan)', 'ichidan', undefined],
    ['届ける', 'とどける', 'deliver (ichidan)', 'ichidan', undefined],
    ['手伝う', 'てつだう', 'help (う-godan)', 'godan', 'う'],
    ['頼む', 'たのむ', 'ask / order (む-godan)', 'godan', 'む'],
    ['選ぶ', 'えらぶ', 'choose (ぶ-godan)', 'godan', 'ぶ'],
    ['直す', 'なおす', 'fix (す-godan)', 'godan', 'す'],
    ['調べる', 'しらべる', 'check / look up (ichidan)', 'ichidan', undefined],
    ['払う', 'はらう', 'pay (う-godan)', 'godan', 'う'],
    ['届く', 'とどく', 'arrive / be delivered (く-godan)', 'godan', 'く'],
    ['働く', 'はたらく', 'work (く-godan)', 'godan', 'く'],
    ['休む', 'やすむ', 'rest (む-godan)', 'godan', 'む'],
    ['座る', 'すわる', 'sit down (る-godan)', 'godan', 'る'],
    ['送る', 'おくる', 'send (る-godan)', 'godan', 'る'],
    ['返す', 'かえす', 'return something (す-godan)', 'godan', 'す'],
    ['置く', 'おく', 'put / place (く-godan)', 'godan', 'く'],
    ['脱ぐ', 'ぬぐ', 'take off clothes (ぐ-godan)', 'godan', 'ぐ'],
  ];
  for (const [surface, reading, meaning, wc, gEnd] of coreExtras) {
    add({
      id: `core:${surface}:${wc}`,
      surface,
      reading,
      meaning,
      wordClass: wc,
      godanEnding: gEnd,
      exception: detectException(surface, reading, wc),
      source: 'drill_curated',
      confidence: 'verified',
      disambiguationNote: AMBIGUOUS_VERB_PAIRS[surface]?.[0]?.note,
    });
  }

  // 2. Eligible LIVING_SENSE_LEXICON entries (deduplicated per lemma+class)
  for (const sn of LIVING_SENSE_LEXICON) {
    const wc = mapSenseInflectionClass(sn.inflectionClass);
    if (!wc) continue;
    const reading = katakanaToHiragana(sn.reading);
    const gEnd = wc === 'godan' ? (sn.lemma.slice(-1) as GodanEnding) : undefined;
    if (wc === 'godan' && gEnd && !GODAN_ENDINGS_SET.has(gEnd)) continue;
    add({
      id: `sense:${sn.senseId}`,
      surface: sn.lemma,
      reading,
      meaning: sn.coreMeaning,
      wordClass: wc,
      godanEnding: gEnd,
      exception: detectException(sn.lemma, reading, wc),
      source: 'sense_lexicon',
      confidence: 'verified',
      senseId: sn.senseId,
      disambiguationNote: AMBIGUOUS_VERB_PAIRS[sn.lemma]?.[0]?.note,
    });
  }

  // 3. Field Archive user-saved entries (excluding deleted tombstones!)
  if (save?.fieldArchive?.entries) {
    for (const fa of save.fieldArchive.entries) {
      if (fa.deletedAt) continue;
      const surface = fa.surface.trim();
      const reading = katakanaToHiragana((fa.reading || surface).trim());
      if (!surface) continue;
      const inferred = inferClassFromSurface(surface, reading, fa.meaning);
      add({
        id: `fa:${fa.id}`,
        surface,
        reading,
        meaning: fa.meaning || 'Field Archive word',
        wordClass: inferred.wordClass,
        godanEnding: inferred.godanEnding,
        exception: detectException(surface, reading, inferred.wordClass),
        source: 'field_archive',
        confidence: inferred.confidence,
        disambiguationNote: AMBIGUOUS_VERB_PAIRS[surface]?.[0]?.note,
      });
    }
  }

  // 4. Eligible ALL_LEXICON_ENTRIES (NO arbitrary cap!)
  for (const entry of ALL_LEXICON_ENTRIES) {
    if (!isLexiconEntryEligibleForOpenIndex(entry.word, entry.reading, entry.meaning)) continue;
    const reading = katakanaToHiragana(entry.reading);
    const inferred = inferClassFromSurface(entry.word, reading, entry.meaning);
    // Avoid overwriting verified drill/sense entries of the same surface+reading
    const alreadySameReading = Array.from(byKey.keys()).some(
      (k) => k.startsWith(`${entry.word}|${reading}|`)
    );
    if (alreadySameReading) continue;
    add({
      id: `lex:${entry.id}`,
      surface: entry.word,
      reading,
      meaning: entry.meaning,
      wordClass: inferred.wordClass,
      godanEnding: inferred.godanEnding,
      exception: detectException(entry.word, reading, inferred.wordClass),
      source: 'lexicon_auto',
      confidence: inferred.confidence,
    });
  }

  return Array.from(byKey.values());
}

/**
 * Searches the open conjugation vocabulary index by surface, reading, romaji,
 * meaning, word class, or even inflected substring. Zero arbitrary hard caps.
 */
export function searchConjugationLexicon(
  index: ConjugationLexeme[],
  query: string,
  opts?: {
    wordClass?: ConjugationWordClass | 'all';
    source?: ConjugationLexeme['source'] | 'all';
    limit?: number;
  }
): ConjugationLexeme[] {
  const q = query.trim().toLowerCase();
  const qHira = katakanaToHiragana(q);
  const wcFilter = opts?.wordClass ?? 'all';
  const srcFilter = opts?.source ?? 'all';

  const matches: Array<{ item: ConjugationLexeme; score: number }> = [];
  for (const item of index) {
    if (wcFilter !== 'all' && item.wordClass !== wcFilter) continue;
    if (srcFilter !== 'all' && item.source !== srcFilter) continue;
    if (!q) {
      const basePriority =
        item.source === 'drill_curated'
          ? 4
          : item.source === 'field_archive'
            ? 3
            : item.source === 'sense_lexicon'
              ? 2
              : 1;
      matches.push({ item, score: basePriority });
      continue;
    }

    const romaji = kanaToRomaji(item.reading).toLowerCase();
    const meaningLower = item.meaning.toLowerCase();
    let score = 0;
    if (item.surface === query.trim() || item.reading === qHira) score = 100;
    else if (item.surface.startsWith(query.trim()) || item.reading.startsWith(qHira)) score = 80;
    else if (romaji.startsWith(q)) score = 70;
    else if (meaningLower === q) score = 68;
    else if (item.surface.includes(query.trim()) || item.reading.includes(qHira)) score = 55;
    else if (romaji.includes(q)) score = 45;
    else if (meaningLower.includes(q)) score = 40;
    else if (WORD_CLASS_META[item.wordClass].label.toLowerCase().includes(q)) score = 20;

    if (score > 0) matches.push({ item, score });
  }

  matches.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const srcRank = (s: ConjugationLexeme['source']) =>
      s === 'drill_curated' ? 4 : s === 'field_archive' ? 3 : s === 'sense_lexicon' ? 2 : 1;
    const sr = srcRank(b.item.source) - srcRank(a.item.source);
    if (sr !== 0) return sr;
    return a.item.surface.length - b.item.surface.length;
  });

  const out = matches.map((m) => m.item);
  return typeof opts?.limit === 'number' ? out.slice(0, opts.limit) : out;
}

/**
 * Parses a custom user-entered Japanese word into a ConjugationLexeme,
 * transparently exposing ambiguous candidates (e.g. 帰る godan vs 変える ichidan).
 */
export function parseCustomConjugationWord(
  surfaceInput: string,
  readingInput?: string,
  overrideClass?: ConjugationWordClass,
  meaningInput?: string
): { lexeme: ConjugationLexeme; ambiguousCandidates: AmbiguousCandidate[] } {
  const surface = surfaceInput.trim();
  const matchedLex = ALL_LEXICON_ENTRIES.find(
    (e) => e.word === surface || katakanaToHiragana(e.reading) === katakanaToHiragana(surface)
  );
  const reading = katakanaToHiragana(
    (readingInput?.trim() || matchedLex?.reading || surface).trim()
  );
  const meaning = meaningInput?.trim() || matchedLex?.meaning || 'custom word';

  const ambig =
    AMBIGUOUS_VERB_PAIRS[surface] ?? AMBIGUOUS_VERB_PAIRS[reading] ?? [];

  const inferred = inferClassFromSurface(surface, reading, meaning);
  const wordClass = overrideClass ?? ambig[0]?.wordClass ?? inferred.wordClass;
  const godanEnding =
    wordClass === 'godan'
      ? (GODAN_ENDINGS_SET.has(surface.slice(-1))
          ? (surface.slice(-1) as GodanEnding)
          : GODAN_ENDINGS_SET.has(reading.slice(-1))
            ? (reading.slice(-1) as GodanEnding)
            : 'る')
      : undefined;

  const exception = detectException(surface, reading, wordClass);
  const lexeme: ConjugationLexeme = {
    id: `custom:${surface}:${reading}:${wordClass}`,
    surface,
    reading,
    meaning,
    wordClass,
    godanEnding,
    exception,
    source: 'custom',
    confidence: overrideClass ? 'verified' : ambig.length > 0 ? 'heuristic' : inferred.confidence,
    disambiguationNote:
      ambig.length > 0
        ? `Class ambiguity detected (${ambig.map((c) => `${c.surface}: ${c.wordClass}`).join(' vs ')}). Switch class below if needed.`
        : undefined,
  };

  return { lexeme, ambiguousCandidates: ambig };
}

/** Returns quick summary stats for the open conjugation index. */
export function getConjugationIndexStats(index: ConjugationLexeme[]): {
  total: number;
  byClass: Record<ConjugationWordClass, number>;
  bySource: Record<ConjugationLexeme['source'], number>;
} {
  const byClass: Record<ConjugationWordClass, number> = {
    godan: 0,
    ichidan: 0,
    suru: 0,
    kuru: 0,
    i_adj: 0,
    na_adj: 0,
    noun_copula: 0,
  };
  const bySource: Record<ConjugationLexeme['source'], number> = {
    drill_curated: 0,
    sense_lexicon: 0,
    field_archive: 0,
    lexicon_auto: 0,
    custom: 0,
  };
  for (const item of index) {
    byClass[item.wordClass]++;
    bySource[item.source]++;
  }
  return { total: index.length, byClass, bySource };
}
