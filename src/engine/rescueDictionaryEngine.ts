/**
 * Rescue Mode 2.0 Embedded Real-World & Netizen Word Dictionary Engine.
 *
 * Curates top real-world and netizen words per struggling kanji by merging:
 *   1. Words already saved in the learner's Field Archive
 *   2. Words appearing in Living Japanese routes and Immersion snippets
 *   3. High-frequency modern Japanese compounds from the 13,651-word Lexicon Index
 *   4. Canonical kanji examples
 *
 * Supplies register tags, standalone vs compound reading splits, AI.RI usage notes,
 * VoiSona Ui kana fallbackText, and 1-tap conversion into Field Archive entries.
 * Zero Mode 2 coupling, zero em-dashes.
 */

import { KANJI_BY_CHAR } from '../data/kanjiCatalog';
import { getLexiconForKanji } from '../data/lexiconIndex';
import type {
  KanjiEntry,
  LexiconDomain,
  PlayerSaveData,
  RescueGenre,
  RescueItemHistoryV1,
} from '../types/kanji';
import {
  cleanReading,
  containsKanji,
  extractKanjiChars,
  kanaToRomaji,
  katakanaToHiragana,
} from '../utils/japanese';
import { tokenizeWordWithBlank } from '../data/sentenceEngine';
import type { FieldArchiveRegister, FieldArchiveSourceTag } from './fieldArchiveEngine';
import { getLivingMatchesForWord } from './livingBridge';
import type { ConstituentKanjiReading, KanjiReadingKind } from '../types/rescueWorkshop';

export type RescueWordPos =
  | 'noun'
  | 'suru_verb'
  | 'verb'
  | 'i_adj'
  | 'na_adj'
  | 'adverb'
  | 'expression';

export type RescueSemanticClass =
  | 'body_health'
  | 'food_drink'
  | 'place_location'
  | 'person_role'
  | 'physical_item'
  | 'media_work'
  | 'weather_nature'
  | 'animal_creature'
  | 'time_period'
  | 'generic_noun'
  | 'volitional_action'
  | 'event_stative'
  | 'weather_temp_adj'
  | 'positive_adj'
  | 'negative_adj'
  | 'neutral_adj'
  | 'adverb'
  | 'expression';

export type RescueRegisterTag = 'ネット' | '会話' | '報道' | '丁寧' | '物語' | '記事' | '定番';

export interface RescueGenreMetadata {
  id: RescueGenre;
  label: string;
  jpTag: RescueRegisterTag;
  accentHex: string;
  fieldSourceTag: FieldArchiveSourceTag;
  fieldRegister: FieldArchiveRegister;
  description: string;
}

export const RESCUE_GENRE_ORDER: readonly RescueGenre[] = [
  'x_social',
  'line_casual',
  'news_brief',
  'work_polite',
  'anime_drama',
  'essay_note',
] as const;

export const RESCUE_GENRE_META: Record<RescueGenre, RescueGenreMetadata> = {
  x_social: {
    id: 'x_social',
    label: 'X / Netizen',
    jpTag: 'ネット',
    accentHex: '#38bdf8',
    fieldSourceTag: 'X / Social',
    fieldRegister: 'social',
    description: 'Short punchy posts, modern reactions, and casual timeline phrasing',
  },
  line_casual: {
    id: 'line_casual',
    label: 'LINE / Friends',
    jpTag: '会話',
    accentHex: '#34d399',
    fieldSourceTag: 'Conversation',
    fieldRegister: 'casual',
    description: 'Natural everyday texting and spoken chats with soft endings',
  },
  news_brief: {
    id: 'news_brief',
    label: 'News / NHK',
    jpTag: '報道',
    accentHex: '#fbbf24',
    fieldSourceTag: 'NHK / News',
    fieldRegister: 'news',
    description: 'Crisp informational headlines and Sino-Japanese compounds',
  },
  work_polite: {
    id: 'work_polite',
    label: 'Work / Polite',
    jpTag: '丁寧',
    accentHex: '#a78bfa',
    fieldSourceTag: 'Article / Book',
    fieldRegister: 'formal',
    description: 'Workplace emails, confirmations, and polite requests',
  },
  anime_drama: {
    id: 'anime_drama',
    label: 'Anime / Fiction',
    jpTag: '物語',
    accentHex: '#fb7185',
    fieldSourceTag: 'Anime / Drama',
    fieldRegister: 'literary',
    description: 'Expressive dialogue rhythm and dramatic narrative phrasing',
  },
  essay_note: {
    id: 'essay_note',
    label: 'Everyday / Note',
    jpTag: '記事',
    accentHex: '#2dd4bf',
    fieldSourceTag: 'Article / Book',
    fieldRegister: 'daily',
    description: 'Clear modern prose, practical advice, and nuance notes',
  },
};

export interface RescueDictionaryWord {
  word: string;
  reading: string;
  romaji: string;
  meaning: string;
  pos: RescueWordPos;
  semanticClass: RescueSemanticClass;
  genre: RescueGenre;
  registerTag: RescueRegisterTag;
  usageNote: string;
  readingRole: 'standalone' | 'compound';
  targetReading: string;
  inFieldArchive: boolean;
  prioritySource: 'field_archive' | 'living' | 'lexicon' | 'example';
  livingRouteId?: string;
  livingRouteTitle?: string;
  livingSnippetId?: string;
  livingSnippetTitle?: string;
  kanjiChars: string[];
}

export interface KanjiReadingSplitItem {
  reading: string;
  romaji: string;
  sampleWords: Array<{ word: string; reading: string; meaning: string }>;
}

export interface KanjiReadingSplit {
  standalone: KanjiReadingSplitItem[];
  compounds: KanjiReadingSplitItem[];
}

export type RescueDictionaryStatus = 'due' | 'recurring' | 'repaired';

export interface RescueDictionaryKanjiRecord {
  kanji: KanjiEntry;
  status: RescueDictionaryStatus;
  history?: RescueItemHistoryV1;
  words: RescueDictionaryWord[];
  readingSplit: KanjiReadingSplit;
}

const NEWS_HINT_RE =
  /policy|economy|government|election|report|market|rate|budget|tax|law|court|crisis|minister|agency|system|society|industry|survey|forecast|disaster|alert|incident|treaty|reform|announce|measure|impact/i;
const WORK_HINT_RE =
  /confirm|schedule|meeting|document|report|submit|apply|request|reply|contact|client|office|project|deadline|estimate|invoice|manage|approve|plan|review|prepare|check/i;
const SOCIAL_HINT_RE =
  /trend|post|share|viral|chat|comment|recommend|favorite|vibe|mood|tired|sleepy|hungry|money|budget|commute|weekend|coffee|ramen|rain|train|music|game|stream|photo|buy|shop|sale|food/i;
const ANIME_HINT_RE =
  /sword|blade|magic|spirit|soul|destiny|fate|shadow|light|flame|storm|battle|fight|rival|vow|oath|dream|night|moon|star|dragon|shrine|myth|secret|curse|power|awaken|world|memory|truth/i;

const GODAN_ICHIDAN_ENDINGS = /[うくぐすつぬぶむる]$/;

const FIXED_EXPRESSIONS = new Set([
  'お疲れ様',
  'お世話様',
  'ご苦労様',
  'ご馳走様',
  'お大事に',
  'お先に',
  'お邪魔します',
  'よろしくお願いします',
  'よろしくお願いいたします',
  '失礼します',
  '申し訳ありません',
  '承知しました',
  '承知いたしました',
  'ただいま',
  'おかえり',
  'いってきます',
  'いってらっしゃい',
  'おはようございます',
  'こんにちは',
  'こんばんは',
  'ありがとう',
  'すみません',
  'ごめんなさい',
]);

const MASU_STEM_NOUN_SUFFIX_RE =
  /(買い|売り|使い|払い|扱い|笑い|祝い|願い|思い|戦い|違い|間違い|手伝い|出会い|付き合い|話し合い|行き合い|見合い|気遣い|心遣い|無駄遣い|食い|酔い|迷い|問い|装い|匂い|勢い|境い|憩い|救い|報い|呪い|誓い|雇い|賄い|担い|狙い|繕い|償い|占い|商い|行い|振る舞い|住まい|飼い|洗い|縫い|習い|狙い|拾い|奪い|払い|吸い|吸い合い)$/;

const NA_ADJ_KA_RE = /^[\u4e00-\u9faf]+(?:か|やか|らか)$/;

const KNOWN_NA_ADJ_WORDS = new Set([
  '静か', '豊か', '穏やか', '明らか', '確か', '滑らか', '鮮やか', '華やか', '緩やか',
  '細やか', '軽やか', '朗らか', '健やか', '賑やか', '爽やか', '柔らか', '遥か', '密か',
  '微か', '僅か', '必死', '真摯', '臆病', '容易', '安易', '勇敢', '頑固', '豊富',
  '純粋', '貧弱', '潤沢', '濃厚', '激甚', '誠実', '簡単', '多忙', '拙劣', '軽妙',
  '新鮮', '柔和', '慧敏', '怠惰', '穏和', '有名', '元気', '綺麗', '丁寧', '親切',
  '便利', '不便', '大切', '大事', '必要', '不要', '安全', '危険', '自由', '自然',
  '特別', '普通', '複雑', '単純', '明確', '曖昧', '正確', '適切', '快適', '健康',
  '清潔', '立派', '素敵', '奇妙', '不思議', '真面目', '正直', '素直', '謙虚', '慎重',
  '迅速', '柔軟', '冷静', '率直', '斬新', '脆弱', '顕著', '深刻', '重要', '貴重',
  '希少', '膨大', '巨大', '微細', '絶妙', '過酷', '残酷', '悲惨', '愉快', '不快',
  '得意', '苦手', '大好き', '嫌い', '幸せ', '不安', '不満', '賢明', '的確', '緻密',
  '簡潔', '確実', '地道', '些細', '爽快', '豪快', '愉快', '強固', '頑丈', '優雅',
]);

const KNOWN_ADVERB_WORDS = new Set([
  '特に', '努めて', 'あえて', 'すぐ', 'すぐに', 'ずっと', 'もっと', 'ちょっと', 'かなり',
  'とても', 'すごく', '少し', '少しずつ', 'たまに', 'いつも', 'よく', 'まだ', 'もう',
  'やっと', 'ようやく', 'いよいよ', 'ますます', 'だんだん', '徐々に', '急に', '突然',
  '思わず', 'うっかり', 'わざわざ', 'わざと', 'せっかく', 'なるべく', 'できるだけ',
  '必ず', '絶対', '絶対に', '決して', 'たぶん', 'おそらく', 'もちろん', 'やはり', 'やっぱり',
  '意外と', '案外', 'さすがに', 'とりあえず', 'とにかく', '直接', '自然に', '事前に',
  '普段', '日常的に', '一般的に', '基本的に', '個人的に', '基本的に', '引き続き',
]);

const CONCRETE_NON_SURU_SUFFIX_RE =
  /(報|書|誌|紙|館|室|場|所|店|駅|機|器|具|品|物|料|剤|薬|服|靴|傘|本|図|表|票|券|証|状|届|案|説|論|史|学|法|税|費|代|金|円|人|者|員|家|師|官|長|主|客|王|民|軍|隊|社|会|団|省|庁|局|課|部|県|市|区|町|村|国|界|圏|帯|層|面|線|点|角|度|率|量|数|値|額|期|時|日|週|月|年)$/;

const PURE_ADJECTIVAL_GLOSS_RE =
  /^(?:very\s+|extremely\s+|rather\s+|quite\s+)?(?:important|necessary|convenient|inconvenient|famous|quiet|peaceful|safe|dangerous|strange|wonderful|gentle|kind|polite|simple|complex|special|natural|free|clear|vague|ambiguous|careful|serious|calm|honest|accurate|perfect|possible|impossible|useful|comfortable|healthy|neat|clean|pretty|beautiful|splendid|desperate|sincere|cowardly|easy|brave|courageous|stubborn|abundant|pure|poor|rich|intense|busy|clumsy|fresh|mild|clever|lazy|tranquil|fragile|swift|novel|prompt|severe|cruel|delicate|concise|reliable|wise|modest|humble|diligent|flexible|explicit|obvious|subtle|vivid|refined|steady|mild-mannered|easy-peasy|fast and easy|light and easy)(?:\s*[/,;]\s*[a-z\s-]+)?!?$/i;

/**
 * Classifies a Japanese vocabulary word's grammatical slot cleanly for both
 * Dictionary display and grammatical offline sentence-frame generation.
 */
export function inferRescueWordPos(word: string, reading: string, meaning: string): RescueWordPos {
  const cleanWord = word.trim();
  const cleanRead = katakanaToHiragana(reading.trim());
  const lowerEn = meaning.toLowerCase().trim();

  if (
    FIXED_EXPRESSIONS.has(cleanWord) ||
    /[。？！?!]$/.test(cleanWord) ||
    cleanWord.endsWith('ます') ||
    cleanWord.endsWith('です') ||
    cleanWord.endsWith('ください')
  ) {
    return 'expression';
  }

  if (KNOWN_ADVERB_WORDS.has(cleanWord)) {
    return 'adverb';
  }

  if (KNOWN_NA_ADJ_WORDS.has(cleanWord) || NA_ADJ_KA_RE.test(cleanWord)) {
    return 'na_adj';
  }

  // Verbs with okurigana ending in u-row kana
  if (
    /[\u4e00-\u9faf]/.test(cleanWord) &&
    /[\u3040-\u309f]$/.test(cleanWord) &&
    GODAN_ICHIDAN_ENDINGS.test(cleanWord) &&
    (lowerEn.startsWith('to ') ||
      /\b(go|come|see|eat|drink|make|take|read|write|speak|wait|know|think|feel|move|open|close|start|end|run|walk|hold|give|get|find|turn|keep|live|die|win|lose|protect|break|change|return|remember|forget|understand|learn|study|work|play|sleep|wake|meet|call|send|use|wear|buy|sell|pay|hear|ask|answer|help|try|choose|decide|reach|arrive|leave|enter|exit|rise|fall|grow|shine|burn|flow|fly|cut|pull|push|throw|carry|build|draw|sing|laugh|cry|love|hate|wish|hope|believe|trust|heal|cure|recover|bloom|wither|blow|shine|ring|echo|pile|cross|climb|swim|wash|boil|cook|bake|fry|pour|brew|sprinkle)\b/.test(
        lowerEn
      ))
  ) {
    return 'verb';
  }

  // i-adjectives (kanji + trailing い, excluding masu-stem nouns like 思い/爆買い/気遣い)
  if (
    /[\u4e00-\u9faf]/.test(cleanWord) &&
    cleanWord.endsWith('い') &&
    !MASU_STEM_NOUN_SUFFIX_RE.test(cleanWord) &&
    !lowerEn.startsWith('to ') &&
    !lowerEn.startsWith('a ') &&
    !lowerEn.startsWith('the ') &&
    !/\b(day|person|place|time|thing|way|shop|room|story|feeling|thought|mistake|wish|spree|buying|selling|shopping|meal|smell|scent|momentum|border|salvation|oath|fortune|residence|behavior|conduct|battle|fight|difference|celebration|help)\b/.test(
      lowerEn
    )
  ) {
    if (
      cleanRead.length >= 2 &&
      !/^(おもい|ねがい|いわい|たたかい|ちがい|まちがい|てつだい|ばくがい|かいもの|きづかい|であい|つきあい|ふるまい|すまい|おこない|うらない|におい|いきおい)$/.test(
        cleanRead
      )
    ) {
      return 'i_adj';
    }
  }

  // na-adjectives (2+ kanji compounds whose ENTIRE English gloss is adjectival, never noun phrases like "easy landmark" or "angry roar")
  const kanjiCount = extractKanjiChars(cleanWord).length;
  if (kanjiCount >= 2 && PURE_ADJECTIVAL_GLOSS_RE.test(lowerEn)) {
    return 'na_adj';
  }

  // Suru-verb Sino-Japanese action nouns (exclude concrete objects/publications like 旬報)
  if (
    kanjiCount >= 2 &&
    cleanWord.length === kanjiCount &&
    !CONCRETE_NON_SURU_SUFFIX_RE.test(cleanWord) &&
    (lowerEn.startsWith('to ') ||
      /^(?:study|practice|confirm|confirmation|concentrate|concentration|prepare|preparation|explain|explanation|decide|decision|change|movement|start|finish|contact|reply|search|check|arrival|departure|register|registration|apply|application|improve|improvement|repair|recover|recovery|protect|protection|attack|defend|defense|promise|review|share|observe|observation|compare|comparison|connect|connection|respond|response|support|participate|participation|cooperate|cooperation|announce|announcement|consult|consultation|reserve|reservation|save|saving|travel|commute|exercise|treat|treatment|investigate|investigation|research|verify|verification|adjust|adjustment|postpone|postponement|summarize|summary|organize|organization|avoid|avoidance|ventilate|ventilation)(?:\s*[/,;].*)?$/i.test(
        lowerEn
      ))
  ) {
    return 'suru_verb';
  }

  // Adverbs
  if (
    /^(?:always|often|sometimes|suddenly|gradually|really|truly|already|still|soon|finally|almost|exactly|probably|maybe|quietly|slowly|quickly|carefully|especially|directly|naturally|as much as possible|deliberately|intentionally|unintentionally|accidentally)(?:\s*[/,;].*)?$/i.test(
      lowerEn
    )
  ) {
    return 'adverb';
  }

  return 'noun';
}

const NON_VOLITIONAL_VERB_RE =
  /(死ぬ|降る|晴れる|曇る|吹く|咲く|枯れる|治る|壊れる|割れる|破れる|汚れる|乾く|濡れる|冷える|温まる|増える|減る|変わる|残る|落ちる|倒れる|滑る|転ぶ|迷う|忘れる|遅れる|困る|疲れる|泣く|驚く|似る|違う|足りる|余る|過ぎる|経つ|続く|終わる|始まる|開く|閉まる|止まる|光る|輝く|響く|香る|匂う|映る|見える|聞こえる|分かる|できる|要る|ある|いる|なる|荒れる|積もる|切れる|効く|沸く|凍る|溶ける|沈む|浮かぶ|震える|痛む|腫れる|老いる|生まれる|育つ|滅びる)$/;

const NON_VOLITIONAL_SURU_RE =
  /(発生|変化|増加|減少|故障|延期|中止|終了|開始|成功|失敗|回復|悪化|到着|通過|流行|誕生|消滅|死亡|倒産|渋滞|遅延|運休|停電|断水|炎上|劣化|低下|上昇|下降|拡大|縮小|浸透|普及|定着|乾燥|老化|進化|発展|成長|破裂|崩壊|爆発|衝突|墜落|沈没|蒸発|凝固|融解|感染|発症|悪化|改善|進展|継続|持続|完了|実現|判明|発覚)$/;

const WEATHER_TEMP_ADJ_RE =
  /(暑い|寒い|暖かい|温かい|涼しい|蒸し暑い|冷たい|熱い|ぬるい|涼やか|爽やか|穏やか)$/;

const POSITIVE_ADJ_RE =
  /(美味しい|おいしい|楽しい|嬉しい|素晴らしい|美しい|可愛い|かわいい|面白い|優しい|明るい|良い|いい|すごい|立派|素敵|親切|快適|便利|安全|丁寧|迅速|適切|誠実|健康|元気|綺麗|きれい|賢明|的確|爽やか|朗らか|健やか|優雅|豊か|幸せ|大好き|得意|愉快|柔軟|頼もしい|心強い|心地よい|居心地)$/;

const NEGATIVE_ADJ_RE =
  /(痛い|辛い|苦い|怖い|悲しい|寂しい|うるさい|眠い|だるい|厳しい|難しい|危ない|危険|不便|複雑|曖昧|深刻|不安|不満|脆弱|怠惰|臆病|貧弱|過酷|残酷|悲惨|不快|苦手|嫌い|醜い|汚い|狭い|暗い|重い|遅い|弱い|まずい|悔しい|恥ずかしい|面倒|厄介|拙劣|頑固|安易|退屈|不審|怪しい|激しい|急激|莫大|膨大)$/;

const BODY_HEALTH_EXACT = new Set([
  '肌', '皮膚', '素肌', '顔', '目', '瞳', '耳', '口', '唇', '鼻', '歯',
  '喉', '首', '肩', '腕', '手', '指', '爪', '胸', '腹', '腰', '背中', '足', '脚', '頭',
  '髪', '髪の毛', '骨', '血', '血液', '心臓', '胃', '体', '身体', '体調', '健康', '体温',
  '筋肉', '関節', '眉',
]);

const FOOD_DRINK_EXACT = new Set([
  'ご飯', 'ごはん', '朝ご飯', '昼ご飯', '晩ご飯', 'パン', '麺', 'ラーメン', 'うどん', 'そば',
  '寿司', '刺身', '肉', '牛肉', '豚肉', '鶏肉', '魚', '焼き魚', '野菜', '果物', '菓子', 'お菓子',
  'ケーキ', 'プリン', 'アイス', '抹茶', 'お茶', '紅茶', '緑茶', '珈琲', 'コーヒー', '牛乳',
  '酒', 'お酒', 'ビール', 'ワイン', '水', 'お湯', 'スープ', '味噌汁', '弁当', 'お弁当', '料理',
  '定食', '焼肉', '鍋', 'カレー', '卵', '米', '塩', '砂糖', '醤油', '豆', '苺', '枝豆',
]);

const PERSON_ROLE_EXACT = new Set([
  '母', '母親', 'お母さん', '父', '父親', 'お父さん', '親', '両親', '祖父', '祖母', '兄', '姉',
  '弟', '妹', '家族', '子供', '子ども', '友達', '友人', '親友', '仲間', '恋人', '先生', '教師',
  '講師', '学生', '生徒', '同級生', '先輩', '後輩', '上司', '部下', '同僚', '社員', '店員',
  '駅員', '係員', '医者', '医師', '看護師', '弁護士', '警察官', '作家', '歌手', '俳優', '声優',
  '選手', '監督', '職人', '店主', '客', 'お客さん', '大人', '男性', '女性', '若者', '高齢者',
  '住民', '市民', '国民', '王', '女王', '姫', '王子', '主人公', '英雄', '師匠', '弟子', '哲人',
  '努力家', '配信者',
]);

const PLACE_LOCATION_EXACT = new Set([
  '駅', '駅前', '改札', '出口', '入口', '東口', '西口', '南口', '北口', '学校', '大学', '教室',
  '図書館', '公園', '広場', '病院', '薬局', '喫茶店', 'カフェ', '店', 'お店', '書店', '本屋',
  'コンビニ', 'スーパー', '商店街', '会社', '事務所', '工場', '空港', '港', '橋', '道', '道路',
  '通り', '路地', '街', '町', '村', '島', '山', '川', '海', '湖', '湖畔', '森', '林', '庭',
  '畑', '部屋', '家', '自宅', '職場', '受付', '窓口', '会場', '劇場', '神社', 'お寺', '寺',
  'お城', '城', '宿', 'ホテル', '避難所', '牧場', '温泉', '海岸', '山頂', '川沿い', '駅裏',
  '駅ナカ', '定食屋', '文房具屋', '最寄り駅',
]);

const WEATHER_NATURE_EXACT = new Set([
  '雨', '大雨', '豪雨', '小雨', '雪', '大雪', '風', '強風', '向かい風', '台風', '雷', '霧',
  '雲', '空', '青空', '夕焼け', '星', '月', '太陽', '虹', '春', '夏', '秋', '冬', '桜', '紅葉',
  '猛暑', '酷暑', '寒波', '天気', '天候', '気温', '湿度', '季節', '気候', '地震', '洪水', '津波',
]);

const ANIMAL_CREATURE_EXACT = new Set([
  '犬', '番犬', '子犬', '猫', '子猫', '鳥', '小鳥', '金魚', '馬', '牛', '豚', '羊', '猿', '熊',
  '鹿', '兎', '狐', '狼', '虎', '獅子', '龍', '竜', '蛇', '亀', '虫', '蝶', '蜂', '蛙', '蛍',
  'ペット', '動物', '生き物',
]);

const MEDIA_WORK_EXACT = new Set([
  '映画', 'アニメ', 'ドラマ', '番組', '曲', '歌', '音楽', '記事', 'ニュース', '新聞', '速報',
  '作品', '物語', '小説', '短編小説', '漫画', '雑誌', '本', '書籍', '辞書', '写真', '動画',
  '映像', '絵', '絵画', '資料', '書類', '報告書', '手紙', 'メール', '返信', '投稿', '口コミ',
  'レビュー', '広告', '看板', '時刻表', '原稿', '新刊', '冊子', '論文', '日記', 'メモ', 'ブログ',
  '配信', '生配信', '旬報',
]);

const PHYSICAL_ITEM_EXACT = new Set([
  'ノート', 'ペン', '鉛筆', '消しゴム', '定規', '付箋', '紙', '封筒', '切手', '傘', '折りたたみ傘',
  '鞄', 'かばん', '財布', '鍵', '服', 'シャツ', '靴', '帽子', '眼鏡', '時計', 'スマホ', '携帯',
  'パソコン', '充電器', 'ケーブル', '電池', '机', '椅子', '布団', '枕', '皿', '箸', '鍋', '包丁',
  '鏡', '薬', '切符', '乗車券', 'カメラ', '自転車', '車', '自動車', '電車', 'バス', '船', '飛行機',
  '家具', '家電', '道具', '文房具', '化粧水', 'クリーム', '洗剤', '装備', 'お土産', '炊飯器',
]);

const TIME_PERIOD_EXACT = new Set([
  '朝', '昼', '夕方', '夜', '深夜', '今朝', '今夜', '今日', '昨日', '明日', '毎日', '毎週',
  '毎月', '毎年', '今週', '来週', '先週', '今月', '来月', '先月', '今年', '来年', '去年',
  '週末', '休日', '平日', '連休', '三連休', '午前', '午後', '正月', '昔', '将来', '未来',
  '現在', '過去', '最近', '近年',
]);

/**
 * Classifies a word's semantic domain conservatively so Tier 2 sentence frames
 * ONLY pair words with linguistically natural Japanese collocations.
 * Ambiguous/rare nouns safely fall back to `'generic_noun'` (universally valid frames).
 */
export function inferRescueSemanticClass(
  word: string,
  _reading: string,
  meaning: string,
  pos: RescueWordPos
): RescueSemanticClass {
  const cleanWord = word.trim();
  const lower = meaning.toLowerCase().trim();

  if (pos === 'expression') return 'expression';
  if (pos === 'adverb') return 'adverb';

  if (pos === 'verb') {
    if (
      NON_VOLITIONAL_VERB_RE.test(cleanWord) ||
      /\b(die|rain|snow|fall|drop|break|crack|tear|rot|wither|bloom|heal|recover|freeze|melt|dry|wet|forget|late|tired|cry|surprise|resemble|differ|suffice|remain|pass|continue|end|begin|shine|glow|echo|smell|be visible|be audible|understand|fail|collapse|fade|grow old|be born)\b/.test(
        lower
      )
    ) {
      return 'event_stative';
    }
    return 'volitional_action';
  }

  if (pos === 'suru_verb') {
    if (
      NON_VOLITIONAL_SURU_RE.test(cleanWord) ||
      /\b(occur|happen|increase|decrease|break down|fail|failure|death|delay|outage|recover|recovery|worsen|spread|grow|growth|evolve|collapse|explode|crash|infect|deteriorate|decline|rise|fall|finish|complete)\b/.test(
        lower
      )
    ) {
      return 'event_stative';
    }
    return 'volitional_action';
  }

  if (pos === 'i_adj' || pos === 'na_adj') {
    if (
      WEATHER_TEMP_ADJ_RE.test(cleanWord) ||
      /^(?:hot|cold|warm|cool|chilly|humid|muggy|lukewarm)(?:\s*[/,;].*)?$/i.test(lower)
    ) {
      return 'weather_temp_adj';
    }
    if (
      NEGATIVE_ADJ_RE.test(cleanWord) ||
      /\b(painful|sore|spicy|bitter|scary|fearful|sad|lonely|noisy|sleepy|strict|harsh|difficult|hard|dangerous|risky|inconvenient|complex|vague|ambiguous|serious|severe|anxious|fragile|lazy|cowardly|cruel|unpleasant|ugly|dirty|cramped|weak|bad-tasting|frustrating|embarrassing|troublesome|clumsy|stubborn|boring|suspicious)\b/.test(
        lower
      )
    ) {
      return 'negative_adj';
    }
    if (
      POSITIVE_ADJ_RE.test(cleanWord) ||
      /\b(delicious|tasty|fun|enjoyable|happy|glad|wonderful|beautiful|cute|interesting|kind|gentle|bright|good|great|splendid|polite|comfortable|convenient|safe|prompt|swift|sincere|healthy|energetic|clean|neat|wise|accurate|refreshing|cheerful|graceful|abundant|reliable|reassuring)\b/.test(
        lower
      )
    ) {
      return 'positive_adj';
    }
    return 'neutral_adj';
  }

  // Exact Japanese word lookup first (zero compound false positives like 断水, 入口, 注目!)
  if (BODY_HEALTH_EXACT.has(cleanWord)) return 'body_health';
  if (FOOD_DRINK_EXACT.has(cleanWord)) return 'food_drink';
  if (PERSON_ROLE_EXACT.has(cleanWord)) return 'person_role';
  if (PLACE_LOCATION_EXACT.has(cleanWord)) return 'place_location';
  if (WEATHER_NATURE_EXACT.has(cleanWord)) return 'weather_nature';
  if (ANIMAL_CREATURE_EXACT.has(cleanWord)) return 'animal_creature';
  if (MEDIA_WORK_EXACT.has(cleanWord)) return 'media_work';
  if (PHYSICAL_ITEM_EXACT.has(cleanWord)) return 'physical_item';
  if (TIME_PERIOD_EXACT.has(cleanWord)) return 'time_period';

  // Conservative head-noun English fallback (only when gloss is clearly a member of the class)
  if (/^(?:a |the )?(?:mother|father|parent|friend|teacher|student|doctor|nurse|clerk|worker|artisan|craftsman|person|child|king|queen|hero|rival|guest|customer|resident|citizen|elder|youth)$/i.test(lower)) {
    return 'person_role';
  }
  if (/^(?:a |the )?(?:station|school|library|park|hospital|clinic|cafe|coffee shop|bookstore|supermarket|office|airport|harbor|bridge|island|mountain|river|lake|lakeside|forest|garden|shrine|temple|castle|hotel|inn|shelter|hot spring)$/i.test(lower)) {
    return 'place_location';
  }
  if (/^(?:a |the )?(?:heavy rain|rain|snow|typhoon|storm|thunder|fog|cloud|sunset|earthquake|heatwave|cold wave|weather|season)$/i.test(lower)) {
    return 'weather_nature';
  }
  if (/^(?:a |the )?(?:dog|watchdog|puppy|cat|kitten|bird|horse|cow|pig|sheep|monkey|bear|deer|rabbit|fox|wolf|tiger|lion|dragon|snake|turtle|insect|butterfly|frog|pet|animal)$/i.test(lower)) {
    return 'animal_creature';
  }
  if (/^(?:a |the )?(?:movie|film|anime|drama|song|music|article|newspaper|novel|manga|magazine|book|dictionary|photo|video|document|report|letter|email|manuscript|diary|essay)$/i.test(lower)) {
    return 'media_work';
  }
  if (/^(?:a |the )?(?:notebook|pen|pencil|eraser|ruler|umbrella|bag|wallet|key|shirt|shoes|hat|glasses|watch|clock|smartphone|computer|charger|battery|desk|chair|pillow|plate|mirror|camera|bicycle|car|furniture|stationery)$/i.test(lower)) {
    return 'physical_item';
  }

  return 'generic_noun';
}

/**
 * Classifies a word into the most authentic real-world RescueGenre and register badge.
 */
export function classifyRescueWordGenre(params: {
  word: string;
  meaning: string;
  domain?: LexiconDomain;
  fieldRegister?: FieldArchiveRegister;
  hasLivingMatch?: boolean;
}): { genre: RescueGenre; registerTag: RescueRegisterTag } {
  const { word, meaning, domain, fieldRegister, hasLivingMatch } = params;

  if (fieldRegister === 'social') return { genre: 'x_social', registerTag: 'ネット' };
  if (fieldRegister === 'news') return { genre: 'news_brief', registerTag: '報道' };
  if (fieldRegister === 'formal') return { genre: 'work_polite', registerTag: '丁寧' };
  if (fieldRegister === 'literary') return { genre: 'anime_drama', registerTag: '物語' };
  if (fieldRegister === 'casual') return { genre: 'line_casual', registerTag: '会話' };

  if (NEWS_HINT_RE.test(meaning)) return { genre: 'news_brief', registerTag: '報道' };
  if (WORK_HINT_RE.test(meaning)) return { genre: 'work_polite', registerTag: '丁寧' };
  if (domain === 'anime' || domain === 'shinto' || ANIME_HINT_RE.test(meaning)) {
    return { genre: 'anime_drama', registerTag: '物語' };
  }
  if (SOCIAL_HINT_RE.test(meaning)) {
    return { genre: 'x_social', registerTag: 'ネット' };
  }
  if (hasLivingMatch || /[\u3040-\u309f]$/.test(word)) {
    return { genre: 'line_casual', registerTag: '会話' };
  }
  if (extractKanjiChars(word).length >= 2) {
    return { genre: 'essay_note', registerTag: '定番' };
  }
  return { genre: 'line_casual', registerTag: '定番' };
}

/**
 * Generates a concise, grounded 1-line AI.RI netizen usage note explaining
 * where real Japanese speakers encounter and use this word.
 */
export function buildAiriNetizenUsageNote(params: {
  word: string;
  reading: string;
  meaning: string;
  genre: RescueGenre;
  pos: RescueWordPos;
  readingRole: 'standalone' | 'compound';
  inFieldArchive: boolean;
  livingRouteTitle?: string;
  livingSnippetTitle?: string;
}): string {
  const {
    genre,
    pos,
    readingRole,
    inFieldArchive,
    livingRouteTitle,
    livingSnippetTitle,
  } = params;

  if (inFieldArchive) {
    return 'Saved in your Field Archive. Real usage from your own reading trail.';
  }
  if (livingSnippetTitle) {
    return `Appears in Living Immersion (${livingSnippetTitle}). High-value live context.`;
  }
  if (livingRouteTitle) {
    return `Used directly inside Living route "${livingRouteTitle}". Practice speaking it aloud.`;
  }

  switch (genre) {
    case 'x_social':
      return pos === 'i_adj' || pos === 'na_adj'
        ? 'Common reaction word on Japanese X timelines and short comments.'
        : 'Frequently spotted in Japanese X posts, daily updates, and casual threads.';
    case 'line_casual':
      return readingRole === 'standalone'
        ? 'Everyday spoken core word. Natural in LINE chats and face-to-face talk.'
        : 'Common conversational compound in LINE messages and daily plans.';
    case 'news_brief':
      return 'Standard headline and article vocabulary on NHK news and Japanese briefings.';
    case 'work_polite':
      return pos === 'suru_verb'
        ? 'Polite workplace action compound. Often paired with 「します」 or 「いたします」.'
        : 'Frequent in Japanese emails, notices, and polite day-to-day coordination.';
    case 'anime_drama':
      return 'Vivid expressive word common in anime dialogue, games, and Japanese fiction.';
    case 'essay_note':
    default:
      return readingRole === 'compound'
        ? 'Core modern Japanese compound used across articles, notes, and reviews.'
        : 'Reliable everyday word across spoken Japanese and modern writing.';
  }
}

function resolveWordTargetReading(
  kanji: KanjiEntry,
  word: string,
  reading: string
): { targetReading: string; readingRole: 'standalone' | 'compound' } {
  const cleanRead = katakanaToHiragana(reading.trim());
  const kanjiCount = extractKanjiChars(word).length;
  const readingRole: 'standalone' | 'compound' = kanjiCount >= 2 ? 'compound' : 'standalone';

  // Exact match against canonical kanji.examples first
  const exactEx = kanji.examples.find((ex) => ex.word === word);
  if (exactEx?.targetPronunciation) {
    return {
      targetReading: katakanaToHiragana(cleanReading(exactEx.targetPronunciation)),
      readingRole,
    };
  }

  // Otherwise match against known kun/on readings via tokenizeWordWithBlank
  const knownReadings = [...kanji.kun, ...kanji.on]
    .map((r) => katakanaToHiragana(cleanReading(r)))
    .filter(Boolean);
  const matchingReading = knownReadings.find((r) => cleanRead.includes(r)) ?? knownReadings[0] ?? cleanRead;

  const { targetReading } = tokenizeWordWithBlank(kanji.char, {
    word,
    reading: cleanRead,
    english: kanji.meaning,
    readingType: readingRole === 'standalone' ? 'kun' : 'on',
    targetPronunciation: matchingReading,
  });

  return {
    targetReading: katakanaToHiragana(cleanReading(targetReading || matchingReading || cleanRead)),
    readingRole,
  };
}

/**
 * Curates the top 4 to 8 real-world and netizen words for a target kanji.
 * Prioritizes Field Archive words -> Living Japanese matches -> modern Lexicon -> kanji.examples.
 */
export function buildRescueDictionaryForKanji(
  kanji: KanjiEntry,
  save?: PlayerSaveData,
  limit: number = 8
): RescueDictionaryWord[] {
  const results: RescueDictionaryWord[] = [];
  const seenWords = new Set<string>();

  const fieldEntries = (save?.fieldArchive?.entries ?? []).filter(
    (e) => !e.deletedAt && (e.kanjiChars.includes(kanji.char) || e.surface.includes(kanji.char))
  );
  const fieldBySurface = new Map(fieldEntries.map((e) => [e.surface, e]));

  const pushCandidate = (cand: {
    word: string;
    reading: string;
    meaning: string;
    domain?: LexiconDomain;
    prioritySource: RescueDictionaryWord['prioritySource'];
  }) => {
    const cleanWord = cand.word.trim();
    if (!cleanWord || !cleanWord.includes(kanji.char) || seenWords.has(cleanWord)) return;
    const cleanRead = katakanaToHiragana(cand.reading.trim());
    if (!cleanRead || containsKanji(cleanRead)) return;
    // Skip super-long encyclopedic phrases in the compact dictionary
    if (Array.from(cleanWord).length > 8) return;

    seenWords.add(cleanWord);
    const kanjiChars = extractKanjiChars(cleanWord);
    const fieldEntry = fieldBySurface.get(cleanWord);
    const livingMatches = getLivingMatchesForWord(cleanWord, [kanji.char]);
    const exactRoute = livingMatches.routes.find((r) =>
      [r.listen[0], ...r.turns.flat(), ...r.transfer.flat()].join('').includes(cleanWord)
    );
    const exactSnippet = livingMatches.snippets.find(
      (s) => s.highlights.includes(cleanWord) || s.lines.some((l) => l.jp.includes(cleanWord))
    );

    const pos = inferRescueWordPos(cleanWord, cleanRead, cand.meaning);
    const semanticClass = inferRescueSemanticClass(cleanWord, cleanRead, cand.meaning, pos);
    const { targetReading, readingRole } = resolveWordTargetReading(kanji, cleanWord, cleanRead);
    const { genre, registerTag } = classifyRescueWordGenre({
      word: cleanWord,
      meaning: cand.meaning,
      domain: cand.domain,
      fieldRegister: fieldEntry?.register,
      hasLivingMatch: Boolean(exactRoute || exactSnippet),
    });

    const usageNote =
      fieldEntry?.usageNote?.trim() ||
      buildAiriNetizenUsageNote({
        word: cleanWord,
        reading: cleanRead,
        meaning: cand.meaning,
        genre,
        pos,
        readingRole,
        inFieldArchive: Boolean(fieldEntry),
        livingRouteTitle: exactRoute?.title,
        livingSnippetTitle: exactSnippet?.title,
      });

    results.push({
      word: cleanWord,
      reading: cleanRead,
      romaji: kanaToRomaji(cleanRead).trim(),
      meaning: cand.meaning.replaceAll('\u2014', ',').trim(),
      pos,
      semanticClass,
      genre,
      registerTag,
      usageNote: usageNote.replaceAll('\u2014', ',').trim(),
      readingRole,
      targetReading,
      inFieldArchive: Boolean(fieldEntry),
      prioritySource: fieldEntry
        ? 'field_archive'
        : exactRoute || exactSnippet
          ? 'living'
          : cand.prioritySource,
      ...(exactRoute ? { livingRouteId: exactRoute.id, livingRouteTitle: exactRoute.title } : {}),
      ...(exactSnippet
        ? { livingSnippetId: exactSnippet.id, livingSnippetTitle: exactSnippet.title }
        : {}),
      kanjiChars,
    });
  };

  // 1. User's own Field Archive words containing this kanji
  for (const fa of fieldEntries) {
    pushCandidate({
      word: fa.surface,
      reading: fa.reading,
      meaning: fa.meaning,
      prioritySource: 'field_archive',
    });
  }

  // 2. Canonical kanji examples (guarantees core everyday standalone + compound readings)
  for (const ex of kanji.examples) {
    pushCandidate({
      word: ex.word,
      reading: ex.reading,
      meaning: ex.english,
      prioritySource: 'example',
    });
  }

  // 3. Modern 13,651-word Lexicon Index for this kanji (prefer concise, high-utility words)
  const lexiconWords = getLexiconForKanji(kanji.char);
  const rankedLex = [...lexiconWords].sort((a, b) => {
    const aDaily = a.domain === 'daily' ? 0 : a.domain === 'anime' ? 1 : 2;
    const bDaily = b.domain === 'daily' ? 0 : b.domain === 'anime' ? 1 : 2;
    if (aDaily !== bDaily) return aDaily - bDaily;
    return Array.from(a.word).length - Array.from(b.word).length;
  });

  for (const lex of rankedLex) {
    if (results.length >= Math.max(limit + 4, 12)) break;
    pushCandidate({
      word: lex.word,
      reading: lex.reading,
      meaning: lex.meaning,
      domain: lex.domain,
      prioritySource: 'lexicon',
    });
  }

  // Sort final curated list so Field Archive -> Living match -> diverse genres/reading roles rise cleanly
  const priorityScore = (w: RescueDictionaryWord): number => {
    let score = 0;
    if (w.prioritySource === 'field_archive') score += 100;
    else if (w.prioritySource === 'living') score += 60;
    else if (w.prioritySource === 'example') score += 35;
    else score += 20;
    if (Array.from(w.word).length <= 3) score += 8;
    return score;
  };

  results.sort((a, b) => priorityScore(b) - priorityScore(a));
  return results.slice(0, Math.max(1, limit));
}

/**
 * Separates a kanji's readings cleanly into Everyday Standalone words vs Compounds
 * without dry textbook Kun/On labels. Only attaches a word to a reading bucket when
 * morphological verification confirms that kanji actually takes that reading in the word.
 */
export function buildKanjiReadingSplit(
  kanji: KanjiEntry,
  words: RescueDictionaryWord[]
): KanjiReadingSplit {
  const standaloneMap = new Map<string, KanjiReadingSplitItem>();
  const compoundMap = new Map<string, KanjiReadingSplitItem>();

  for (const w of words) {
    const check = classifyKanjiReadingInWord(kanji, w.word, w.reading);
    if (!check.verified || !check.reading) continue;
    const key = check.reading;
    const map = w.readingRole === 'standalone' ? standaloneMap : compoundMap;
    const existing = map.get(key);
    const sample = { word: w.word, reading: w.reading, meaning: w.meaning };
    if (existing) {
      if (existing.sampleWords.length < 3 && !existing.sampleWords.some((s) => s.word === w.word)) {
        existing.sampleWords.push(sample);
      }
    } else {
      map.set(key, {
        reading: key,
        romaji: kanaToRomaji(key).trim(),
        sampleWords: [sample],
      });
    }
  }

  // Ensure canonical readings appear even if a kanji has few lexicon entries
  for (const kun of kanji.kun) {
    const k = katakanaToHiragana(cleanReading(kun));
    if (k && !standaloneMap.has(k) && standaloneMap.size < 4) {
      standaloneMap.set(k, { reading: k, romaji: kanaToRomaji(k).trim(), sampleWords: [] });
    }
  }
  for (const on of kanji.on) {
    const o = katakanaToHiragana(cleanReading(on));
    if (o && !compoundMap.has(o) && compoundMap.size < 4) {
      compoundMap.set(o, { reading: o, romaji: kanaToRomaji(o).trim(), sampleWords: [] });
    }
  }

  return {
    standalone: [...standaloneMap.values()].slice(0, 4),
    compounds: [...compoundMap.values()].slice(0, 4),
  };
}

// =============================================================================
// ACCURATE ON'YOMI / KUN'YOMI / IRREGULAR READING CLASSIFIER
// =============================================================================

export interface ClassifiedKanjiReadingItem {
  reading: string;
  romaji: string;
  readingType: KanjiReadingKind;
  sampleWords: Array<{ word: string; reading: string; meaning: string }>;
}

export interface AccurateKanjiReadingBreakdown {
  on: ClassifiedKanjiReadingItem[];
  kun: ClassifiedKanjiReadingItem[];
  irregular: ClassifiedKanjiReadingItem[];
}

/** Well-known jukujikun / irregular words whose reading belongs to the whole compound. */
const KNOWN_IRREGULAR_WORDS: Record<string, string> = {
  今日: 'きょう',
  明日: 'あした',
  昨日: 'きのう',
  大人: 'おとな',
  一人: 'ひとり',
  二人: 'ふたり',
  二十歳: 'はたち',
  下手: 'へた',
  上手: 'じょうず',
  お土産: 'おみやげ',
  土産: 'みやげ',
  時計: 'とけい',
  景色: 'けしき',
  田舎: 'いなか',
  風邪: 'かぜ',
  眼鏡: 'めがね',
  紅葉: 'もみじ',
  桜: 'さくら',
  部屋: 'へや',
  果物: 'くだもの',
  五月雨: 'さみだれ',
  梅雨: 'つゆ',
  海苔: 'のり',
  相撲: 'すもう',
  素直: 'すなお',
  真面目: 'まじめ',
  今朝: 'けさ',
  今年: 'ことし',
  一昨日: 'おととい',
  明後日: 'あさって',
  お母さん: 'おかあさん',
  お父さん: 'おとうさん',
  お兄さん: 'おにいさん',
  お姉さん: 'おねえさん',
  弟: 'おとうと',
  妹: 'いもうと',
  友達: 'ともだち',
};

const RENDAKU_MAP: Record<string, string[]> = {
  か: ['が'], き: ['ぎ'], く: ['ぐ'], け: ['げ'], こ: ['ご'],
  さ: ['ざ'], し: ['じ'], す: ['ず'], せ: ['ぜ'], そ: ['ぞ'],
  た: ['だ'], ち: ['ぢ', 'じ'], つ: ['づ', 'ず'], て: ['で'], と: ['ど'],
  は: ['ば', 'ぱ'], ひ: ['び', 'ぴ'], ふ: ['ぶ', 'ぷ'], へ: ['べ', 'ぺ'], ほ: ['ぼ', 'ぽ'],
};

function expandReadingVariants(base: string): string[] {
  const clean = katakanaToHiragana(cleanReading(base));
  if (!clean) return [];
  const variants = new Set<string>([clean]);
  const first = clean[0];
  const rest = clean.slice(1);
  if (RENDAKU_MAP[first]) {
    for (const r of RENDAKU_MAP[first]) variants.add(r + rest);
  }
  const last = clean[clean.length - 1];
  const head = clean.slice(0, -1);
  if (['つ', 'ち', 'く', 'き'].includes(last) && head.length >= 1) {
    variants.add(head + 'っ');
    if (RENDAKU_MAP[first]) {
      for (const r of RENDAKU_MAP[first]) variants.add(r + head.slice(1) + 'っ');
    }
  }
  return Array.from(variants);
}

/**
 * Authoritative on'yomi / kun'yomi overrides for catalog kanji whose Sino-Japanese
 * readings were misfiled into `kun` (e.g. `期` has on'yomi キ・ゴ, NOT kun'yomi).
 */
const KANJI_READING_TYPE_OVERRIDES: Record<string, { on: string[]; kun: string[] }> = {
  期: { on: ['き', 'ご'], kun: [] },
  駅: { on: ['えき'], kun: [] },
  気: { on: ['き', 'け'], kun: [] },
  本: { on: ['ほん'], kun: ['もと'] },
  日: { on: ['にち', 'じつ'], kun: ['ひ', 'び', 'か'] },
  時: { on: ['じ'], kun: ['とき'] },
  間: { on: ['かん', 'けん'], kun: ['あいだ', 'ま'] },
};

export function getAuthoritativeReadingLists(kanji: KanjiEntry): { on: string[]; kun: string[] } {
  const override = KANJI_READING_TYPE_OVERRIDES[kanji.char];
  if (override) {
    return override;
  }
  return {
    on: kanji.on.map((r) => katakanaToHiragana(cleanReading(r))).filter(Boolean),
    kun: kanji.kun.map((r) => katakanaToHiragana(cleanReading(r.split('.')[0]))).filter(Boolean),
  };
}

/**
 * Classifies how `kanji` is actually read inside `word` (`wordReading`).
 * Never claims a reading applies to a compound unless morphologically matched.
 */
export function classifyKanjiReadingInWord(
  kanji: KanjiEntry,
  word: string,
  wordReading: string
): { reading: string; readingType: KanjiReadingKind; verified: boolean; isWholeWordIrregular?: boolean } {
  const cleanWord = word.trim();
  const cleanRead = katakanaToHiragana(cleanReading(wordReading));
  if (!cleanWord || !cleanWord.includes(kanji.char) || !cleanRead) {
    return { reading: '', readingType: 'irregular', verified: false };
  }

  // Known jukujikun / irregular whole-word reading
  const irregularRead = KNOWN_IRREGULAR_WORDS[cleanWord];
  if (irregularRead && irregularRead === cleanRead) {
    return {
      reading: cleanRead,
      readingType: 'irregular',
      verified: true,
      isWholeWordIrregular: extractKanjiChars(cleanWord).length > 1,
    };
  }

  const { on: onStems, kun: kunStems } = getAuthoritativeReadingLists(kanji);

  // Single-kanji word (with optional okurigana prefix/suffix)
  const kChars = extractKanjiChars(cleanWord);
  if (kChars.length === 1 && kChars[0] === kanji.char) {
    const idx = cleanWord.indexOf(kanji.char);
    const prefix = katakanaToHiragana(cleanWord.slice(0, idx));
    const suffix = katakanaToHiragana(cleanWord.slice(idx + 1));
    if (
      cleanRead.startsWith(prefix) &&
      cleanRead.endsWith(suffix) &&
      cleanRead.length >= prefix.length + suffix.length
    ) {
      const stem = cleanRead.slice(prefix.length, cleanRead.length - suffix.length);
      if (stem) {
        if (kunStems.some((k) => expandReadingVariants(k).includes(stem))) {
          return { reading: stem, readingType: 'kun', verified: true };
        }
        if (onStems.some((o) => expandReadingVariants(o).includes(stem))) {
          return { reading: stem, readingType: 'on', verified: true };
        }
        return { reading: stem, readingType: 'irregular', verified: true };
      }
    }
  }

  // Multi-kanji compound: match exact aligned segment using constituent decomposition
  const decomposed = analyzeCompoundConstituentReadings(cleanWord, cleanRead);
  const wholeHit = decomposed.find((d) => d.isWholeWordIrregular);
  if (wholeHit) {
    return {
      reading: wholeHit.reading,
      readingType: 'irregular',
      verified: true,
      isWholeWordIrregular: true,
    };
  }
  const hit = decomposed.find((d) => d.char === kanji.char);
  if (hit && hit.verifiedInWord) {
    return { reading: hit.reading, readingType: hit.readingType, verified: true };
  }

  // Conservative fallback: do not fabricate a match if alignment is uncertain
  const fallbackOn = onStems.find((o) => expandReadingVariants(o).some((v) => cleanRead.includes(v)));
  if (fallbackOn) {
    return { reading: fallbackOn, readingType: 'on', verified: false };
  }
  const fallbackKun = kunStems.find((k) => expandReadingVariants(k).some((v) => cleanRead.includes(v)));
  if (fallbackKun) {
    return { reading: fallbackKun, readingType: 'kun', verified: false };
  }
  return { reading: cleanRead, readingType: 'irregular', verified: false };
}

/**
 * Decomposes a Japanese word into every constituent kanji's exact contextual reading
 * and accurate `on` / `kun` / `irregular` classification via backtracking alignment.
 * Whole-word jukujikun (e.g. `大人` = `おとな`, `今日` = `きょう`) emit ONE single
 * `isWholeWordIrregular: true` entry rather than falsely duplicating the whole reading
 * onto each individual constituent kanji!
 */
export function analyzeCompoundConstituentReadings(
  word: string,
  wordReading: string
): ConstituentKanjiReading[] {
  const cleanWord = word.trim();
  const cleanRead = katakanaToHiragana(cleanReading(wordReading));
  const chars = Array.from(cleanWord);
  const kanjiPositions = chars
    .map((ch, idx) => ({ ch, idx }))
    .filter(({ ch }) => containsKanji(ch));
  if (kanjiPositions.length === 0 || !cleanRead) return [];

  // Whole-word jukujikun check: emit ONE unified entry, never duplicate across both kanji!
  const knownIrreg = KNOWN_IRREGULAR_WORDS[cleanWord];
  if (knownIrreg && knownIrreg === cleanRead && kanjiPositions.length > 1) {
    return [
      {
        char: cleanWord,
        reading: cleanRead,
        readingType: 'irregular',
        verifiedInWord: true,
        isWholeWordIrregular: true,
      },
    ];
  }

  const isMultiKanjiPureJukugo =
    kanjiPositions.length >= 2 && chars.every((ch) => containsKanji(ch));

  type Cand = { surface: string; base: string; type: KanjiReadingKind };
  const charCandidates = (idx: number): Cand[] => {
    const ch = chars[idx];
    if (!containsKanji(ch)) {
      const k = katakanaToHiragana(ch);
      return [{ surface: k, base: k, type: 'kun' }];
    }
    const entry = KANJI_BY_CHAR[ch];
    if (!entry) return [];
    const { on: onList, kun: kunList } = getAuthoritativeReadingLists(entry);
    const list: Cand[] = [];
    const seen = new Set<string>();
    const add = (base: string, type: KanjiReadingKind) => {
      const cleanBase = katakanaToHiragana(cleanReading(base.split('.')[0]));
      if (!cleanBase) return;
      for (const variant of expandReadingVariants(cleanBase)) {
        const key = `${variant}:${type}`;
        if (seen.has(key)) continue;
        seen.add(key);
        list.push({ surface: variant, base: cleanBase, type });
      }
    };
    for (const o of onList) add(o, 'on');
    for (const k of kunList) add(k, 'kun');
    // For multi-kanji jukugo, prefer on'yomi over kun'yomi; otherwise prefer longest exact match
    return list.sort((a, b) => {
      if (isMultiKanjiPureJukugo && a.type !== b.type) {
        return a.type === 'on' ? -1 : 1;
      }
      return b.surface.length - a.surface.length;
    });
  };

  const candsPerChar = chars.map((_, idx) => charCandidates(idx));
  const path: Cand[] = [];

  const solve = (i: number, pos: number): boolean => {
    if (i === chars.length) return pos === cleanRead.length;
    const cands = candsPerChar[i];
    for (const c of cands) {
      if (cleanRead.startsWith(c.surface, pos)) {
        path.push(c);
        if (solve(i + 1, pos + c.surface.length)) return true;
        path.pop();
      }
    }
    return false;
  };

  if (solve(0, 0)) {
    return kanjiPositions.map(({ ch, idx }) => {
      const matched = path[idx];
      return {
        char: ch,
        reading: matched.surface,
        readingType: matched.type,
        verifiedInWord: true,
      };
    });
  }

  // Fallback when alignment fails for a multi-kanji word: report whole-word irregular
  if (kanjiPositions.length > 1) {
    return [
      {
        char: cleanWord,
        reading: cleanRead,
        readingType: 'irregular',
        verifiedInWord: false,
        isWholeWordIrregular: true,
      },
    ];
  }
  return kanjiPositions.map(({ ch }) => ({
    char: ch,
    reading: cleanRead,
    readingType: 'irregular',
    verifiedInWord: false,
  }));
}

/**
 * Builds an accurate, color-codeable reading map for a kanji.
 * STRICT RULE: A word is attached to a reading bucket ONLY when morphological
 * classification confirms that kanji actually takes that exact reading inside that word.
 * Whole-word jukujikun are placed in `irregular` with the whole word intact (never claiming
 * `おとな` is a standalone reading of `大` or `人`).
 */
export function buildAccurateKanjiReadingMap(
  kanji: KanjiEntry,
  words: RescueDictionaryWord[]
): AccurateKanjiReadingBreakdown {
  const buckets: Record<KanjiReadingKind, Map<string, ClassifiedKanjiReadingItem>> = {
    on: new Map(),
    kun: new Map(),
    irregular: new Map(),
  };

  const ensureBucket = (type: KanjiReadingKind, reading: string) => {
    const key = katakanaToHiragana(cleanReading(reading));
    if (!key) return null;
    const map = buckets[type];
    let item = map.get(key);
    if (!item) {
      item = {
        reading: key,
        romaji: kanaToRomaji(key).trim(),
        readingType: type,
        sampleWords: [],
      };
      map.set(key, item);
    }
    return item;
  };

  // Seed canonical readings using authoritative overrides (fixes misfiled entries like 期)
  const { on: onList, kun: kunList } = getAuthoritativeReadingLists(kanji);
  for (const on of onList) ensureBucket('on', on);
  for (const kun of kunList) ensureBucket('kun', kun);

  for (const w of words) {
    const res = classifyKanjiReadingInWord(kanji, w.word, w.reading);
    if (!res.verified || !res.reading) continue;
    if (res.isWholeWordIrregular) {
      const bucketKey = `${w.word} (${res.reading})`;
      const map = buckets.irregular;
      if (!map.has(bucketKey)) {
        map.set(bucketKey, {
          reading: res.reading,
          romaji: `${kanaToRomaji(res.reading).trim()} · whole word`,
          readingType: 'irregular',
          sampleWords: [{ word: w.word, reading: w.reading, meaning: w.meaning }],
        });
      }
      continue;
    }
    const targetBucket = ensureBucket(res.readingType, res.reading);
    if (!targetBucket) continue;
    if (
      targetBucket.sampleWords.length < 4 &&
      !targetBucket.sampleWords.some((s) => s.word === w.word)
    ) {
      targetBucket.sampleWords.push({
        word: w.word,
        reading: w.reading,
        meaning: w.meaning,
      });
    }
  }

  return {
    on: Array.from(buckets.on.values()),
    kun: Array.from(buckets.kun.values()),
    irregular: Array.from(buckets.irregular.values()),
  };
}

/**
 * Builds the searchable full Rescue Dictionary across all flagged leech kanji.
 */
export function buildFullRescueDictionary(
  flaggedKanji: KanjiEntry[],
  save?: PlayerSaveData
): RescueDictionaryKanjiRecord[] {
  return flaggedKanji.map((kanji) => {
    const prog = save?.progress[kanji.char];
    const history = save?.rescueHistory?.[kanji.char];
    const words = buildRescueDictionaryForKanji(kanji, save, 6);
    const readingSplit = buildKanjiReadingSplit(kanji, words);

    let status: RescueDictionaryStatus = 'due';
    if ((history?.lapsesAfterRescue ?? 0) >= 1 || (prog?.consecutiveFailures ?? 0) >= 2) {
      status = 'recurring';
    } else if ((history?.independentRescues ?? 0) >= 1 && (prog?.consecutiveFailures ?? 0) === 0) {
      status = 'repaired';
    }

    return {
      kanji,
      status,
      history,
      words,
      readingSplit,
    };
  });
}

/**
 * Converts a Rescue Dictionary word + active sentence into a Field Archive candidate
 * ready for 1-tap `addFieldArchiveEntries(save, [...])`.
 */
export function buildFieldArchiveCandidateFromRescue(params: {
  kanji: KanjiEntry;
  word: RescueDictionaryWord;
  activeSentenceJp?: string;
  activeSentenceEn?: string;
  genre?: RescueGenre;
}): {
  surface: string;
  reading: string;
  meaning: string;
  register: FieldArchiveRegister;
  sourceTag: FieldArchiveSourceTag;
  sourceSentence?: string;
  usageNote: string;
  kanjiInsight: string;
  exampleSentenceJp: string;
  exampleSentenceEn: string;
} {
  const { kanji, word, activeSentenceJp, activeSentenceEn, genre } = params;
  const meta = RESCUE_GENRE_META[genre ?? word.genre] ?? RESCUE_GENRE_META.essay_note;
  const compBreakdown = word.kanjiChars
    .map((ch) => {
      const k = KANJI_BY_CHAR[ch];
      return k ? `「${ch}」(${k.meaning})` : `「${ch}」`;
    })
    .join(' + ');

  const kanjiInsight =
    word.kanjiChars.length >= 2
      ? `Combines ${compBreakdown} into 「${word.word}」 (${word.reading}).`
      : `Built around 「${kanji.char}」 (${kanji.meaning}), read 「${word.targetReading || word.reading}」 here.`;

  const fallbackJp = activeSentenceJp?.includes(word.word)
    ? activeSentenceJp
    : `記事の中で「${word.word}」という言葉を見かけた。`;
  const fallbackEn = activeSentenceJp?.includes(word.word) && activeSentenceEn
    ? activeSentenceEn
    : `I came across the word "${word.word}" (${word.meaning}) in an article.`;

  return {
    surface: word.word,
    reading: word.reading,
    meaning: word.meaning,
    register: meta.fieldRegister,
    sourceTag: meta.fieldSourceTag,
    ...(activeSentenceJp ? { sourceSentence: activeSentenceJp } : {}),
    usageNote: word.usageNote,
    kanjiInsight,
    exampleSentenceJp: fallbackJp,
    exampleSentenceEn: fallbackEn,
  };
}
