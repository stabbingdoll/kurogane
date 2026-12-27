/**
 * Kurogane Tokyo Standard Pitch-Accent Engine (高低アクセント).
 *
 * Splits Japanese readings into exact phonological morae (handling digraphs ゃゅょぁぃぅぇぉ,
 * geminate っ/ッ, long vowel ー, and nasal ん/ン) and resolves curated Tokyo standard
 * downstep patterns:
 *   0       -> 平板 (Heiban: L H H... + H)
 *   1       -> 頭高 (Atamadaka: H L L... + L)
 *   2..n-1  -> 中高 (Nakadaka: L H...H↓L + L)
 *   n       -> 尾高 (Odaka: L H...H↓ + L)
 */

import { katakanaToHiragana } from '../utils/japanese';

export type PitchPatternType = 'heiban' | 'atamadaka' | 'nakadaka' | 'odaka';

export interface PitchAccentInfo {
  word: string;
  reading: string;
  morae: string[];
  downstep: number;
  pattern: PitchPatternType;
  patternJp: string;
  patternEn: string;
  /** True = High (H), False = Low (L) for each mora */
  levels: boolean[];
  /** Pitch level of a following neutral particle (が / は) */
  particleHigh: boolean;
}

const SMALL_COMBINE = new Set([
  'ゃ', 'ゅ', 'ょ', 'ぁ', 'ぃ', 'ぅ', 'ぇ', 'ぉ',
  'ャ', 'ュ', 'ョ', 'ァ', 'ィ', 'ゥ', 'ェ', 'ォ',
]);

/**
 * Splits a kana reading into Japanese phonological morae.
 * Example: 'しゃしん' -> ['しゃ', 'し', 'ん'] (3 morae)
 *          'きっさてん' -> ['き', 'っ', 'さ', 'て', 'ん'] (5 morae)
 */
export function splitJapaneseMorae(rawReading: string): string[] {
  const clean = katakanaToHiragana(rawReading.trim()).replace(/[^\u3041-\u3096ー]/g, '');
  const out: string[] = [];
  for (const ch of clean) {
    if (SMALL_COMBINE.has(ch) && out.length > 0) {
      out[out.length - 1] += ch;
    } else {
      out.push(ch);
    }
  }
  return out;
}

/**
 * Curated Tokyo standard pitch-accent downstep table (`word|reading` or `word`).
 * Covers high-frequency Living Japanese, Field Archive, JLPT/daily, minimal pairs,
 * and Stages III-VI modern Japanese vocabulary.
 */
const RAW_TOKYO_PITCH: Record<string, number> = {
  // Classic minimal pairs (surface + reading disambiguated!)
  '橋|はし': 2,
  '箸|はし': 1,
  '端|はし': 0,
  '雨|あめ': 1,
  '飴|あめ': 0,
  '神|かみ': 1,
  '紙|かみ': 2,
  '髪|かみ': 2,
  '花|はな': 2,
  '鼻|はな': 0,
  '雲|くも': 1,
  '蜘蛛|くも': 1,
  '熱い|あつい': 2,
  '暑い|あつい': 2,
  '厚い|あつい': 0,
  '帰る|かえる': 1,
  '変える|かえる': 0,
  '買う|かう': 0,
  '飼う|かう': 1,
  '切る|きる': 1,
  '着る|きる': 0,
  '今|いま': 1,
  '居間|いま': 2,
  '鮭|さけ': 1,
  '酒|さけ': 0,
  '日本|にほん': 2,
  '二本|にほん': 1,

  // Core Living Foundation & Daily Life
  '駅': 1,
  '駅前': 0,
  '改札': 0,
  '入口': 0,
  '出口': 1,
  '東口': 0,
  '西口': 0,
  '南口': 0,
  '北口': 0,
  '公園': 0,
  '学校': 0,
  '図書館': 2,
  '喫茶店': 0,
  'カフェ': 1,
  '店': 2,
  'お店': 0,
  '電車': 0,
  '新幹線': 3,
  '切符': 0,
  '運賃': 1,
  '指定席': 2,
  '自由席': 2,
  '快速': 0,
  '終点': 0,
  '終電': 0,
  '続き': 0,
  '駅員': 0,
  '今日': 1,
  '明日': 3,
  '昨日': 2,
  '毎日': 1,
  '週末': 0,
  '平日': 0,
  '祝日': 0,
  '時間': 0,
  '午前': 1,
  '午後': 1,
  '三時': 1,
  '四時': 1,
  '五時': 1,
  '六時': 2,
  '十分': 1,
  '五分': 1,
  '私': 0,
  '友達': 0,
  '同級生': 3,
  '先輩': 0,
  '後輩': 0,
  '先生': 3,
  '店員': 0,
  '紅茶': 0,
  'コーヒー': 3,
  '抹茶': 0,
  'お水': 0,
  'ケーキ': 1,
  'お菓子': 2,
  'ラーメン': 1,
  'お弁当': 0,
  '袋': 3,
  'レシート': 2,
  '会計': 0,
  '現金': 3,
  'カード': 1,
  '財布': 0,
  '傘': 1,
  '天気': 1,
  '天気予報': 4,
  '大雨': 3,
  '風': 0,
  '強風': 0,
  '写真': 0,
  '動画': 0,
  '映画': 1,
  '小説': 0,
  '漫画': 0,
  '音楽': 1,
  '言葉': 3,
  '日本語': 0,
  '漢字': 0,
  '発音': 0,
  'アクセント': 1,
  '意味': 1,
  '例文': 0,
  '文脈': 0,
  '語彙': 1,
  '語順': 0,
  '敬語': 0,
  '助詞': 1,
  '動詞': 0,
  '名詞': 0,
  '表現': 3,
  '質問': 0,
  '返事': 3,
  '挨拶': 1,
  '連絡': 0,
  '確認': 0,
  '予約': 0,
  '変更': 0,
  '延期': 0,
  '中止': 0,
  '準備': 1,
  '予定': 0,
  '計画': 0,
  '日程': 0,
  '期限': 1,
  '締切': 0,
  '資料': 1,
  '書類': 0,
  '受付': 0,
  '窓口': 2,
  '荷物': 1,
  '忘れ物': 0,
  '病院': 0,
  '薬局': 0,
  '症状': 3,
  '体調': 0,
  '睡眠': 0,
  '休憩': 0,
  '散歩': 0,
  '旅行': 0,
  '宿泊': 0,
  '温泉': 0,
  'お土産': 0,
  '仕事': 0,
  '会社': 0,
  '会議': 1,
  '残業': 0,
  '出張': 0,
  '打ち合わせ': 0,
  '在宅勤務': 5,
  '有給休暇': 5,
  '引き継ぎ': 0,
  '議事録': 2,
  '進捗': 0,
  '見積もり': 0,
  '納期': 1,
  '取引先': 0,
  '担当者': 3,

  // Core Verbs & Adjectives
  '行く': 0,
  '来る': 1,
  'いる': 0,
  'ある': 1,
  'する': 0,
  '待つ': 1,
  '会う': 1,
  '着く': 1,
  '食べる': 2,
  '飲む': 1,
  '読む': 1,
  '書く': 1,
  '話す': 2,
  '聞く': 0,
  '見る': 1,
  '使う': 0,
  '作る': 2,
  '払う': 2,
  '借りる': 0,
  '貸す': 0,
  '返す': 1,
  '送る': 0,
  '届く': 2,
  '渡す': 0,
  '受け取る': 0,
  '調べる': 3,
  '覚える': 3,
  '忘れる': 0,
  '思い出す': 4,
  '考える': 4,
  '思う': 2,
  '感じる': 0,
  '気づく': 2,
  '分かる': 2,
  '知る': 0,
  '教える': 0,
  '学ぶ': 0,
  '続ける': 0,
  '続く': 0,
  '休む': 2,
  '働く': 0,
  '決める': 0,
  '決まる': 0,
  '開く': 0,
  '開ける': 0,
  '閉まる': 2,
  '閉める': 2,
  '変わる': 0,
  '遅れる': 0,
  '間に合う': 3,
  '落ち着く': 0,
  '見極める': 4,
  '向き合う': 3,
  '乗り越える': 4,
  '言い換える': 4,
  '見直す': 0,
  '振り返る': 3,
  '拝見する': 0,
  '伺う': 0,
  'いらっしゃる': 4,
  'あげる': 0,
  'くれる': 0,
  'もらう': 0,
  'いい': 1,
  '新しい': 4,
  '古い': 2,
  '大きい': 3,
  '小さい': 3,
  '高い': 2,
  '安い': 2,
  '長い': 2,
  '短い': 3,
  '広い': 2,
  '狭い': 2,
  '速い': 2,
  '早い': 2,
  '遅い': 0,
  '近い': 2,
  '遠い': 0,
  '冷たい': 0,
  '温かい': 4,
  '暖かい': 4,
  '甘い': 0,
  '辛い': 2,
  '美味しい': 0,
  '楽しい': 3,
  '嬉しい': 3,
  '悲しい': 0,
  '悔しい': 3,
  '懐かしい': 4,
  '優しい': 0,
  '難しい': 0,
  '忙しい': 4,
  '面白い': 4,
  '静か': 1,
  '便利': 1,
  '不便': 1,
  '大切': 0,
  '大事': 3,
  '必要': 0,
  '簡単': 0,
  '複雑': 0,
  '安全': 0,
  '危険': 0,
  '有名': 0,
  '親切': 1,
  '元気': 1,
  '大丈夫': 3,
  '無理': 1,
  '自然': 0,
  '丁寧': 1,
  '真剣': 0,
  '曖昧': 0,
  '明確': 0,
  '正確': 0,
  '慎重': 0,
  '率直': 0,
  '柔軟': 0,
  '斬新': 0,
  '圧倒的': 0,
  '印象的': 0,
  '具体的': 0,
  '客観的': 0,
  '現実的': 0,
  '効率的': 0,
  '誠実': 0,
  '穏やか': 2,
  '鮮やか': 2,
  '爽やか': 2,
  '微妙': 0,
  '的確': 0,
  '適切': 0,
  '素直': 1,
  '冷静': 0,
  '簡潔': 0,
  '見事': 1,

  // Modern News, Social, Culture & Field Archive Highlights (Stages III-VI)
  '物価高': 3,
  '円安': 0,
  '円高': 0,
  '家計': 0,
  '懸念': 1,
  '影響': 0,
  '少子高齢化': 5,
  '確定申告': 5,
  '防災': 0,
  '避難': 1,
  '警報': 0,
  '遅延': 0,
  '混雑': 1,
  '運転見合わせ': 5,
  '振替輸送': 5,
  '推し活': 0,
  'コスパ': 0,
  'タイパ': 0,
  'テレワーク': 3,
  '生成AI': 0,
  'ネタバレ': 0,
  '華金': 0,
  '飯テロ': 0,
  '深夜': 1,
  '余韻': 0,
  '演出': 0,
  '構成': 0,
  '伏線': 0,
  '作画': 0,
  '台詞': 0,
  '世界観': 2,
  '没入感': 3,
  '共感': 0,
  '話題': 0,
  '流行': 0,
  '定番': 0,
  '穴場': 0,
  '居心地': 0,
  'こだわり': 0,
  '違和感': 2,
  '本質': 0,
  '葛藤': 0,
  '妥協': 0,
  '事情': 0,
  '経緯': 1,
  '根拠': 1,
  '観点': 1,
  '前提': 0,
  '傾向': 0,
  '兆し': 0,
  '配慮': 1,
  '手応え': 2,
  '達成感': 3,
  '安心感': 3,
  '責任感': 3,
  '説得力': 3,
  '集中力': 3,
  '判断力': 3,
  '影響力': 3,
  '雰囲気': 3,
  '印象': 0,
  '距離感': 2,
  '温度差': 3,
  '言い回し': 0,
  'ニュアンス': 1,
  '言語化': 0,
  '要約': 0,
  '感想': 0,
  '意見': 1,
  '提案': 0,
  '結論': 0,
  '理由': 0,
  '原因': 0,
  '結果': 0,
  '変化': 1,
  '課題': 0,
  '対策': 0,
  '方針': 0,
  '目標': 0,
  '継続': 0,
  '習慣': 0,
  '定着': 0,
  '定着率': 3,
  '記憶': 0,
  '復習': 0,
  '反復': 0,
  '成長': 0,
  '挑戦': 0,
  '実感': 0,
  '自信': 0,
  '余裕': 0,
  '納得': 0,
  '誤解': 0,
  '勘違い': 3,
  '見落とし': 0,
  '手違い': 2,
  '優先度': 3,
  '一長一短': 5,
  '恐縮': 0,
  '承知': 0,
  '拝見': 0,
  '覚悟': 1,
  '熟達': 0,
  '洗練': 0,
  '余白': 0,
  '輪郭': 0,
  '土台': 0,
  '近道': 2,
  '遠回り': 3,
  '振り返り': 0,
  '見直し': 0,
  '確認事項': 5,
  '人気': 0,
  '五百円': 3,
  'ありがとう': 2,
  'すみません': 4,
  'お願いします': 5,
  'ください': 3,
  'お疲れ様': 0,
};

function classifyPitch(
  word: string,
  reading: string,
  downstep: number
): PitchAccentInfo | null {
  const morae = splitJapaneseMorae(reading);
  if (morae.length === 0) return null;
  const clampedDrop = Math.max(0, Math.min(morae.length, downstep));

  let pattern: PitchPatternType;
  let patternJp: string;
  let patternEn: string;
  if (clampedDrop === 0) {
    pattern = 'heiban';
    patternJp = '平板';
    patternEn = 'Flat';
  } else if (clampedDrop === 1) {
    pattern = 'atamadaka';
    patternJp = '頭高';
    patternEn = 'Head-high';
  } else if (clampedDrop === morae.length) {
    pattern = 'odaka';
    patternJp = '尾高';
    patternEn = 'Tail-high';
  } else {
    pattern = 'nakadaka';
    patternJp = '中高';
    patternEn = 'Mid-high';
  }

  const levels: boolean[] = morae.map((_, idx) => {
    const pos = idx + 1; // 1-indexed mora
    if (clampedDrop === 0) return pos >= 2;
    if (clampedDrop === 1) return pos === 1;
    return pos >= 2 && pos <= clampedDrop;
  });

  // Neutral particle (が / は) stays High ONLY on Heiban (0)
  const particleHigh = clampedDrop === 0;

  return {
    word,
    reading: katakanaToHiragana(reading),
    morae,
    downstep: clampedDrop,
    pattern,
    patternJp,
    patternEn,
    levels,
    particleHigh,
  };
}

/**
 * Looks up verified Tokyo standard pitch accent for a Japanese word & reading.
 * Returns null when the word is not in the verified dictionary (never guesses blindly!).
 */
export function lookupTokyoPitchAccent(
  rawWord: string,
  rawReading?: string
): PitchAccentInfo | null {
  const word = rawWord.replace(/[「」『』\s。、？！?!]/g, '').trim();
  if (!word) return null;
  const reading = rawReading ? katakanaToHiragana(rawReading.trim()) : '';

  if (reading) {
    const exactKey = `${word}|${reading}`;
    if (Object.hasOwn(RAW_TOKYO_PITCH, exactKey)) {
      return classifyPitch(word, reading, RAW_TOKYO_PITCH[exactKey]);
    }
  }
  if (Object.hasOwn(RAW_TOKYO_PITCH, word)) {
    const resolvedReading = reading || (/[一-龯]/.test(word) ? '' : word);
    if (!resolvedReading) return null;
    return classifyPitch(word, resolvedReading, RAW_TOKYO_PITCH[word]);
  }
  return null;
}

export const TOKYO_PITCH_ACCENT_COUNT = Object.keys(RAW_TOKYO_PITCH).length;
