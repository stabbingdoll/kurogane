/**
 * KUROGANE · Mode 1 Hiragana & Katakana Complete Curriculum (Point 07)
 *
 * Pure TypeScript data module (zero CSS/DOM imports).
 * Covers:
 *  - Hiragana: Basic Gojuon (46) -> Dakuten & Handakuten (25) -> Yoon Combinations (33) = 104
 *  - Katakana: Basic Gojuon (46) -> Dakuten & Handakuten (25) -> Yoon Combinations (33)
 *              -> Long-vowel & Extended Loanword Combinations (14) = 118
 *  - Curated visual-twin confuser clusters so distractor boards sharpen real discrimination
 *  - 24 Level-Appropriate Kana Sentence-Making Challenges with natural English translations
 *    and accepted Japanese alternatives.
 */

import type { KanaScriptKind } from '../types/kanji';

export type KanaTierKey = 'basic' | 'voiced' | 'yoon' | 'extended';

export interface KanaCurriculumEntry {
  symbol: string;
  script: KanaScriptKind;
  romaji: string;
  acceptedRomaji: string[];
  row: string;
  vowel: string;
  tier: KanaTierKey;
  orderIndex: number;
  confusers: string[];
  mnemonic: string;
  exampleWord: {
    jp: string;
    reading: string;
    en: string;
  };
}

export interface KanaSentenceChallenge {
  id: string;
  script: KanaScriptKind;
  tier: 'beginner' | 'developing';
  promptEn: string;
  contextEn: string;
  targetJp: string;
  acceptedAnswers: string[];
  tiles: string[];
  distractorTiles: string[];
  grammarNoteEn: string;
  requiredKana: string[];
}

type RawKanaTuple = [
  symbol: string,
  romaji: string,
  accepted: string[],
  row: string,
  vowel: string,
  tier: KanaTierKey,
  mnemonic: string,
  exJp: string,
  exEn: string,
];

const HIRAGANA_CONFUSERS: Record<string, string[]> = {
  あ: ['お', 'ぬ', 'め'],
  い: ['こ', 'り'],
  う: ['つ', 'ら'],
  え: ['ん', 'そ'],
  お: ['あ', 'す', 'む'],
  き: ['さ', 'ち'],
  さ: ['き', 'ち'],
  ち: ['さ', 'き', 'ら'],
  ぬ: ['め', 'ね', 'わ', 'れ'],
  め: ['ぬ', 'の', 'あ'],
  ね: ['れ', 'わ', 'ぬ'],
  れ: ['ね', 'わ', 'る'],
  わ: ['れ', 'ね', 'ぬ'],
  は: ['ほ', 'ま', 'よ'],
  ほ: ['は', 'ま', 'な'],
  ま: ['ほ', 'は', 'も'],
  る: ['ろ', 'そ'],
  ろ: ['る', 'そ'],
  つ: ['う', 'て'],
  す: ['む', 'お'],
  む: ['す', 'お'],
  な: ['た', 'ほ'],
  た: ['な', 'に'],
  に: ['こ', 'た'],
  せ: ['サ', 'や'],
  そ: ['る', 'ろ', 'ん'],
  ん: ['え', 'そ'],
  ゆ: ['中', 'の'],
};

const KATAKANA_CONFUSERS: Record<string, string[]> = {
  シ: ['ツ', 'ン', 'ソ', 'ノ'],
  ツ: ['シ', 'ソ', 'ン'],
  ソ: ['ン', 'ツ', 'シ', 'ノ'],
  ン: ['ソ', 'シ', 'ツ', 'ノ'],
  ノ: ['メ', 'ナ', 'ソ'],
  メ: ['ナ', 'ノ', 'ヌ'],
  ヌ: ['ス', 'フ', 'メ'],
  ス: ['ヌ', 'フ', 'マ'],
  ク: ['ケ', 'タ', 'ワ', 'ウ'],
  ケ: ['ク', 'タ', 'テ'],
  タ: ['ク', 'ケ', 'ヌ'],
  ワ: ['ウ', 'フ', 'ラ', 'ク'],
  ウ: ['ワ', 'フ', 'ラ'],
  フ: ['ワ', 'ウ', 'ラ', 'ス'],
  ラ: ['ヲ', 'フ', 'ウ'],
  コ: ['ユ', 'ヨ', 'ロ'],
  ユ: ['コ', 'ヨ', 'エ'],
  ヨ: ['コ', 'ユ', 'ミ'],
  ロ: ['コ', 'ヨ'],
  ア: ['マ', 'ヤ', 'ム'],
  マ: ['ア', 'ム', 'ス'],
  テ: ['チ', 'ラ', 'ケ'],
  チ: ['テ', 'ナ', '千'],
  リ: ['ル', 'レ', 'ン'],
  ル: ['レ', 'リ'],
  レ: ['ル', 'リ'],
  モ: ['ニ', 'ミ', 'ヨ'],
  ニ: ['ミ', 'コ', 'エ'],
  ミ: ['ニ', 'ヨ', 'モ'],
};

const RAW_HIRAGANA: RawKanaTuple[] = [
  // Basic Gojuon (46)
  ['あ', 'a', ['a'], 'a-row', 'a', 'basic', 'Crossed strokes looping like an apple core.', 'あさ', 'morning'],
  ['い', 'i', ['i'], 'a-row', 'i', 'basic', 'Two parallel eels swimming side by side.', 'いぬ', 'dog'],
  ['う', 'u', ['u'], 'a-row', 'u', 'basic', 'Curved ear leaning forward with a small tick above.', 'うみ', 'sea'],
  ['え', 'e', ['e'], 'a-row', 'e', 'basic', 'Energetic runner sprinting right.', 'えき', 'station'],
  ['お', 'o', ['o'], 'a-row', 'o', 'basic', 'Looping stroke with a floating dot at the upper right.', 'おちゃ', 'tea'],

  ['か', 'ka', ['ka'], 'k-row', 'a', 'basic', 'Blade cutting down with a side spark.', 'かさ', 'umbrella'],
  ['き', 'ki', ['ki'], 'k-row', 'i', 'basic', 'Two horizontal notches like an antique key.', 'きた', 'north'],
  ['く', 'ku', ['ku'], 'k-row', 'u', 'basic', 'Cuckoo beak pointing left.', 'くも', 'cloud'],
  ['け', 'ke', ['ke'], 'k-row', 'e', 'basic', 'Vertical staff beside a curved keg.', 'けさ', 'this morning'],
  ['こ', 'ko', ['ko'], 'k-row', 'o', 'basic', 'Two short curved koi fish facing each other.', 'こえ', 'voice'],

  ['さ', 'sa', ['sa'], 's-row', 'a', 'basic', 'One bar across the top, lighter than ki (き).', 'さかな', 'fish'],
  ['し', 'shi', ['shi', 'si'], 's-row', 'i', 'basic', 'Single curving hook like a sheep crook.', 'しろ', 'white'],
  ['す', 'su', ['su'], 's-row', 'u', 'basic', 'Swirl looping down from a crossbar.', 'すし', 'sushi'],
  ['せ', 'se', ['se'], 's-row', 'e', 'basic', 'Open mouth saying "say".', 'せかい', 'world'],
  ['そ', 'so', ['so'], 's-row', 'o', 'basic', 'Zigzag stitch sewing down into a curve.', 'そら', 'sky'],

  ['た', 'ta', ['ta'], 't-row', 'a', 'basic', 'Looks directly like the letters "ta".', 'たべる', 'to eat'],
  ['ち', 'chi', ['chi', 'ti'], 't-row', 'i', 'basic', 'Mirrors a stylized number 5 cheering right.', 'ちず', 'map'],
  ['つ', 'tsu', ['tsu', 'tu'], 't-row', 'u', 'basic', 'Curving crest of a tsunami wave.', 'つき', 'moon'],
  ['て', 'te', ['te'], 't-row', 'e', 'basic', 'Outstretched palm bending downward.', 'てがみ', 'letter'],
  ['と', 'to', ['to'], 't-row', 'o', 'basic', 'A thorn poking into a curved toe.', 'とけい', 'clock'],

  ['な', 'na', ['na'], 'n-row', 'a', 'basic', 'Cross on the left with a knot tied below.', 'なつ', 'summer'],
  ['に', 'ni', ['ni'], 'n-row', 'i', 'basic', 'Tall needle beside two short lines (ni = two).', 'にく', 'meat'],
  ['ぬ', 'nu', ['nu'], 'n-row', 'u', 'basic', 'Tangled noodles ending in a tail loop (unlike め).', 'ぬの', 'cloth'],
  ['ね', 'ne', ['ne'], 'n-row', 'e', 'basic', 'Cat tail curled neatly into a loop on the right.', 'ねこ', 'cat'],
  ['の', 'no', ['no'], 'n-row', 'o', 'basic', 'Round "no entry" spiral in one stroke.', 'のむ', 'to drink'],

  ['は', 'ha', ['ha'], 'h-row', 'a', 'basic', 'One crossbar and a knot loop on the right (unlike ほ).', 'はな', 'flower'],
  ['ひ', 'hi', ['hi'], 'h-row', 'i', 'basic', 'Wide smiling mouth laughing "hee".', 'ひと', 'person'],
  ['ふ', 'fu', ['fu', 'hu'], 'h-row', 'u', 'basic', 'Mount Fuji flanked by drifting clouds.', 'ふゆ', 'winter'],
  ['へ', 'he', ['he'], 'h-row', 'e', 'basic', 'Gentle mountain ridge rising toward heaven.', 'へや', 'room'],
  ['ほ', 'ho', ['ho'], 'h-row', 'o', 'basic', 'Like は with a second horizontal roof bar.', 'ほし', 'star'],

  ['ま', 'ma', ['ma'], 'm-row', 'a', 'basic', 'Twin crossbars with a mast piercing straight down.', 'まど', 'window'],
  ['み', 'mi', ['mi'], 'm-row', 'i', 'basic', 'Curly "21" swirl crossed at the right.', 'みず', 'water'],
  ['む', 'mu', ['mu'], 'm-row', 'u', 'basic', 'Cow face curving out with a floating drop.', 'むし', 'insect'],
  ['め', 'me', ['me'], 'm-row', 'e', 'basic', 'Open eye outline with NO tail loop (unlike ぬ).', 'めがね', 'glasses'],
  ['も', 'mo', ['mo'], 'm-row', 'o', 'basic', 'Fishing hook holding two more worms.', 'もり', 'forest'],

  ['や', 'ya', ['ya'], 'y-row', 'a', 'basic', 'Yak horns sweeping over a single pillar.', 'やま', 'mountain'],
  ['ゆ', 'yu', ['yu'], 'y-row', 'u', 'basic', 'Unique fish swimming inside a hot spring.', 'ゆき', 'snow'],
  ['よ', 'yo', ['yo'], 'y-row', 'o', 'basic', 'Yo-yo hanging down from a short bar.', 'よる', 'night'],

  ['ら', 'ra', ['ra'], 'r-row', 'a', 'basic', 'Rabbit sitting upright with ears tilted.', 'らく', 'comfortable'],
  ['り', 'ri', ['ri'], 'r-row', 'i', 'basic', 'Two reeds swaying beside a river.', 'りんご', 'apple'],
  ['る', 'ru', ['ru'], 'r-row', 'u', 'basic', 'Curved 3 holding a ruby loop at the end (unlike ろ).', 'るす', 'away from home'],
  ['れ', 're', ['re'], 'r-row', 'e', 'basic', 'Kicks cleanly out to the right with NO loop (unlike ね).', 'れきし', 'history'],
  ['ろ', 'ro', ['ro'], 'r-row', 'o', 'basic', 'Open road curving like 3 with no end loop.', 'ろく', 'six'],

  ['わ', 'wa', ['wa'], 'w-row', 'a', 'basic', 'Curved back sweeping smoothly inward (unlike れ/ね).', 'わたし', 'I / me'],
  ['を', 'wo', ['wo', 'o'], 'w-row', 'o', 'basic', 'Object particle o; balanced acrobat over a bowl.', 'みずをのむ', 'drink water'],
  ['ん', 'n', ['n', 'nn'], 'n-final', 'n', 'basic', 'Flowing cursive "n" closing a syllable.', 'ほん', 'book'],

  // Dakuten & Handakuten (25)
  ['が', 'ga', ['ga'], 'g-row', 'a', 'voiced', 'Voiced か (ka -> ga) with dakuten marks.', 'がっこう', 'school'],
  ['ぎ', 'gi', ['gi'], 'g-row', 'i', 'voiced', 'Voiced き (ki -> gi).', 'ぎんこう', 'bank'],
  ['ぐ', 'gu', ['gu'], 'g-row', 'u', 'voiced', 'Voiced く (ku -> gu).', 'ぐあい', 'condition'],
  ['げ', 'ge', ['ge'], 'g-row', 'e', 'voiced', 'Voiced け (ke -> ge).', 'げんき', 'energetic'],
  ['ご', 'go', ['go'], 'g-row', 'o', 'voiced', 'Voiced こ (ko -> go).', 'ごはん', 'cooked rice / meal'],

  ['ざ', 'za', ['za'], 'z-row', 'a', 'voiced', 'Voiced さ (sa -> za).', 'ざっし', 'magazine'],
  ['じ', 'ji', ['ji', 'zi'], 'z-row', 'i', 'voiced', 'Voiced し (shi -> ji).', 'じかん', 'time'],
  ['ず', 'zu', ['zu'], 'z-row', 'u', 'voiced', 'Voiced す (su -> zu).', 'ずっと', 'the whole time'],
  ['ぜ', 'ze', ['ze'], 'z-row', 'e', 'voiced', 'Voiced せ (se -> ze).', 'ぜんぶ', 'all / everything'],
  ['ぞ', 'zo', ['zo'], 'z-row', 'o', 'voiced', 'Voiced そ (so -> zo).', 'ぞう', 'elephant'],

  ['だ', 'da', ['da'], 'd-row', 'a', 'voiced', 'Voiced た (ta -> da).', 'だいじ', 'important'],
  ['ぢ', 'di', ['di', 'ji'], 'd-row', 'i', 'voiced', 'Voiced ち (chi -> ji/di), used in compounds like はなぢ.', 'はなぢ', 'nosebleed'],
  ['づ', 'du', ['du', 'zu', 'dzu'], 'd-row', 'u', 'voiced', 'Voiced つ (tsu -> zu/du), used in compounds like つづく.', 'つづく', 'to continue'],
  ['で', 'de', ['de'], 'd-row', 'e', 'voiced', 'Voiced て (te -> de), location-of-action particle.', 'でんしゃ', 'train'],
  ['ど', 'do', ['do'], 'd-row', 'o', 'voiced', 'Voiced と (to -> do).', 'どこ', 'where'],

  ['ば', 'ba', ['ba'], 'b-row', 'a', 'voiced', 'Voiced は (ha -> ba) with two marks.', 'ばしょ', 'place'],
  ['び', 'bi', ['bi'], 'b-row', 'i', 'voiced', 'Voiced ひ (hi -> bi).', 'びじゅつ', 'art'],
  ['ぶ', 'bu', ['bu'], 'b-row', 'u', 'voiced', 'Voiced ふ (fu -> bu).', 'ぶた', 'pig'],
  ['べ', 'be', ['be'], 'b-row', 'e', 'voiced', 'Voiced へ (he -> be).', 'べんきょう', 'study'],
  ['ぼ', 'bo', ['bo'], 'b-row', 'o', 'voiced', 'Voiced ほ (ho -> bo).', 'ぼうし', 'hat'],

  ['ぱ', 'pa', ['pa'], 'p-row', 'a', 'voiced', 'Handakuten circle turns は (ha) into crisp pa.', 'ぱっと', 'in a flash'],
  ['ぴ', 'pi', ['pi'], 'p-row', 'i', 'voiced', 'Handakuten circle turns ひ (hi) into pi.', 'ぴかぴか', 'sparkling'],
  ['ぷ', 'pu', ['pu'], 'p-row', 'u', 'voiced', 'Handakuten circle turns ふ (fu) into pu.', 'ぷんぷん', 'fuming'],
  ['ぺ', 'pe', ['pe'], 'p-row', 'e', 'voiced', 'Handakuten circle turns へ (he) into pe.', 'ぺこぺこ', 'starving'],
  ['ぽ', 'po', ['po'], 'p-row', 'o', 'voiced', 'Handakuten circle turns ほ (ho) into po.', 'ぽかぽか', 'warm and cozy'],

  // Yoon Combinations (33)
  ['きゃ', 'kya', ['kya'], 'ky-yoon', 'a', 'yoon', 'き + small ゃ blends into one beat: kya.', 'きゃく', 'guest'],
  ['きゅ', 'kyu', ['kyu'], 'ky-yoon', 'u', 'yoon', 'き + small ゅ blends into kyu.', 'きゅう', 'nine / urgent'],
  ['きょ', 'kyo', ['kyo'], 'ky-yoon', 'o', 'yoon', 'き + small ょ blends into kyo.', 'きょう', 'today'],
  ['しゃ', 'sha', ['sha', 'sya'], 'sh-yoon', 'a', 'yoon', 'し + small ゃ blends into sha.', 'しゃしん', 'photo'],
  ['しゅ', 'shu', ['shu', 'syu'], 'sh-yoon', 'u', 'yoon', 'し + small ゅ blends into shu.', 'しゅみ', 'hobby'],
  ['しょ', 'sho', ['sho', 'syo'], 'sh-yoon', 'o', 'yoon', 'し + small ょ blends into sho.', 'しょうゆ', 'soy sauce'],
  ['ちゃ', 'cha', ['cha', 'tya'], 'ch-yoon', 'a', 'yoon', 'ち + small ゃ blends into cha.', 'おちゃ', 'tea'],
  ['ちゅ', 'chu', ['chu', 'tyu'], 'ch-yoon', 'u', 'yoon', 'ち + small ゅ blends into chu.', 'ちゅうい', 'caution'],
  ['ちょ', 'cho', ['cho', 'tyo'], 'ch-yoon', 'o', 'yoon', 'ち + small ょ blends into cho.', 'ちょっと', 'a little'],
  ['にゃ', 'nya', ['nya'], 'ny-yoon', 'a', 'yoon', 'に + small ゃ blends into nya.', 'にゃんこ', 'kitty'],
  ['にゅ', 'nyu', ['nyu'], 'ny-yoon', 'u', 'yoon', 'に + small ゅ blends into nyu.', 'ぎゅうにゅう', 'milk'],
  ['にょ', 'nyo', ['nyo'], 'ny-yoon', 'o', 'yoon', 'に + small ょ blends into nyo.', 'にょうぼう', 'wife'],
  ['ひゃ', 'hya', ['hya'], 'hy-yoon', 'a', 'yoon', 'ひ + small ゃ blends into hya.', 'ひゃく', 'hundred'],
  ['ひゅ', 'hyu', ['hyu'], 'hy-yoon', 'u', 'yoon', 'ひ + small ゅ blends into hyu.', 'ひゅうが', 'sunny spot'],
  ['ひょ', 'hyo', ['hyo'], 'hy-yoon', 'o', 'yoon', 'ひ + small ょ blends into hyo.', 'ひょうか', 'evaluation'],
  ['みゃ', 'mya', ['mya'], 'my-yoon', 'a', 'yoon', 'み + small ゃ blends into mya.', 'みゃく', 'pulse'],
  ['みゅ', 'myu', ['myu'], 'my-yoon', 'u', 'yoon', 'み + small ゅ blends into myu.', 'みゅーじっく', 'music'],
  ['みょ', 'myo', ['myo'], 'my-yoon', 'o', 'yoon', 'み + small ょ blends into myo.', 'みょうじ', 'surname'],
  ['りゃ', 'rya', ['rya'], 'ry-yoon', 'a', 'yoon', 'り + small ゃ blends into rya.', 'りゃく', 'abbreviation'],
  ['りゅ', 'ryu', ['ryu'], 'ry-yoon', 'u', 'yoon', 'り + small ゅ blends into ryu.', 'りゅう', 'dragon'],
  ['りょ', 'ryo', ['ryo'], 'ry-yoon', 'o', 'yoon', 'り + small ょ blends into ryo.', 'りょこう', 'travel'],
  ['ぎゃ', 'gya', ['gya'], 'gy-yoon', 'a', 'yoon', 'ぎ + small ゃ blends into gya.', 'ぎゃく', 'reverse'],
  ['ぎゅ', 'gyu', ['gyu'], 'gy-yoon', 'u', 'yoon', 'ぎ + small ゅ blends into gyu.', 'ぎゅうにく', 'beef'],
  ['ぎょ', 'gyo', ['gyo'], 'gy-yoon', 'o', 'yoon', 'ぎ + small ょ blends into gyo.', 'きんぎょ', 'goldfish'],
  ['じゃ', 'ja', ['ja', 'jya', 'zya'], 'j-yoon', 'a', 'yoon', 'じ + small ゃ blends into ja.', 'じゃあね', 'see you'],
  ['じゅ', 'ju', ['ju', 'jyu', 'zyu'], 'j-yoon', 'u', 'yoon', 'じ + small ゅ blends into ju.', 'じゅぎょう', 'class'],
  ['じょ', 'jo', ['jo', 'jyo', 'zyo'], 'j-yoon', 'o', 'yoon', 'じ + small ょ blends into jo.', 'じょうず', 'skillful'],
  ['びゃ', 'bya', ['bya'], 'by-yoon', 'a', 'yoon', 'び + small ゃ blends into bya.', 'さんびゃく', 'three hundred'],
  ['びゅ', 'byu', ['byu'], 'by-yoon', 'u', 'yoon', 'び + small ゅ blends into byu.', 'びゅう', 'view'],
  ['びょ', 'byo', ['byo'], 'by-yoon', 'o', 'yoon', 'び + small ょ blends into byo.', 'びょういん', 'hospital'],
  ['ぴゃ', 'pya', ['pya'], 'py-yoon', 'a', 'yoon', 'ぴ + small ゃ blends into pya.', 'ろっぴゃく', 'six hundred'],
  ['ぴゅ', 'pyu', ['pyu'], 'py-yoon', 'u', 'yoon', 'ぴ + small ゅ blends into pyu.', 'ぴゅーっと', 'whooshing'],
  ['ぴょ', 'pyo', ['pyo'], 'py-yoon', 'o', 'yoon', 'ぴ + small ょ blends into pyo.', 'はっぴょう', 'presentation'],
];

const KATAKANA_MNEMONIC_OVERRIDES: Record<string, { mnemonic: string; exJp: string; exEn: string }> = {
  ア: { mnemonic: 'Angular axe head pointing left.', exJp: 'アイス', exEn: 'ice cream' },
  イ: { mnemonic: 'Slanted easel standing tall.', exJp: 'イベント', exEn: 'event' },
  ウ: { mnemonic: 'Like ワ with a sharp crest stroke on top.', exJp: 'ウイルス', exEn: 'virus' },
  エ: { mnemonic: 'Elevator girder shaped like capital I.', exJp: 'エネルギー', exEn: 'energy' },
  オ: { mnemonic: 'Opera singer bowing with one arm out.', exJp: 'オレンジ', exEn: 'orange' },
  カ: { mnemonic: 'Sharp angular twin of hiragana か without the dot.', exJp: 'カメラ', exEn: 'camera' },
  キ: { mnemonic: 'Double-notched skeleton key.', exJp: 'キーボード', exEn: 'keyboard' },
  ク: { mnemonic: 'Corner wing without a crossing middle bar (unlike ケ/タ).', exJp: 'クラス', exEn: 'class' },
  ケ: { mnemonic: 'Slanted K frame open at the left.', exJp: 'ケーキ', exEn: 'cake' },
  コ: { mnemonic: 'Open corner bracket facing left (unlike ユ/ヨ).', exJp: 'コーヒー', exEn: 'coffee' },
  サ: { mnemonic: 'Two fence posts under a crossbar.', exJp: 'サラダ', exEn: 'salad' },
  シ: { mnemonic: 'Smiley シ: two dots stack vertically, sweeping UP-right (unlike ツ).', exJp: 'シャツ', exEn: 'shirt' },
  ス: { mnemonic: 'Skier bending swiftly down a slope.', exJp: 'スポーツ', exEn: 'sports' },
  セ: { mnemonic: 'Crisp angular twin of hiragana せ.', exJp: 'セーター', exEn: 'sweater' },
  ソ: { mnemonic: 'Single top-down dot with steep DOWN-left stroke (unlike ン).', exJp: 'ソファー', exEn: 'sofa' },
  タ: { mnemonic: 'Like ク with a tiny inner dash crossing it.', exJp: 'タクシー', exEn: 'taxi' },
  チ: { mnemonic: 'Cheerleader balancing under a roof bar.', exJp: 'チーズ', exEn: 'cheese' },
  ツ: { mnemonic: 'Two top dots side-by-side sweeping DOWN-left (unlike シ).', exJp: 'ツアー', exEn: 'tour' },
  テ: { mnemonic: 'Telephone pole under twin wires.', exJp: 'テスト', exEn: 'test' },
  ト: { mnemonic: 'Totem pole with one short side branch.', exJp: 'トマト', exEn: 'tomato' },
  ナ: { mnemonic: 'Simple cross with a curved lower sweep.', exJp: 'ナイフ', exEn: 'knife' },
  ニ: { mnemonic: 'Two clean horizontal bars (ni = two).', exJp: 'ニュース', exEn: 'news' },
  ヌ: { mnemonic: 'Like ス crossed through the leg.', exJp: 'ヌードル', exEn: 'noodles' },
  ネ: { mnemonic: 'Nest perched on a tripod.', exJp: 'ネット', exEn: 'internet' },
  ノ: { mnemonic: 'Single clean diagonal slash downward.', exJp: 'ノート', exEn: 'notebook' },
  ハ: { mnemonic: 'Two roof slopes parting outward.', exJp: 'ハンバーガー', exEn: 'hamburger' },
  ヒ: { mnemonic: 'Heel turning sharply upward.', exJp: 'ヒント', exEn: 'hint' },
  フ: { mnemonic: 'Single sweeping hood with no left vertical bar (unlike ワ/ウ).', exJp: 'フルーツ', exEn: 'fruit' },
  ヘ: { mnemonic: 'Identical mountain ridge to hiragana へ.', exJp: 'ヘルメット', exEn: 'helmet' },
  ホ: { mnemonic: 'Cross flanked by two small strokes below.', exJp: 'ホテル', exEn: 'hotel' },
  マ: { mnemonic: 'Sharp angle swooping down to a short base tick.', exJp: 'マスク', exEn: 'mask' },
  ミ: { mnemonic: 'Three slanted whisker lines.', exJp: 'ミルク', exEn: 'milk' },
  ム: { mnemonic: 'Triangular tent corner.', exJp: 'ムード', exEn: 'mood' },
  メ: { mnemonic: 'Slanted X cutting across a single curve.', exJp: 'メモ', exEn: 'memo' },
  モ: { mnemonic: 'Angular twin of hiragana も.', exJp: 'モデル', exEn: 'model' },
  ヤ: { mnemonic: 'Sharp angular version of hiragana や.', exJp: 'ヤング', exEn: 'young' },
  ユ: { mnemonic: 'Corner hook extending past the bottom line (unlike コ).', exJp: 'ユニーク', exEn: 'unique' },
  ヨ: { mnemonic: 'Backward E with three horizontal rungs (unlike コ).', exJp: 'ヨーロッパ', exEn: 'Europe' },
  ラ: { mnemonic: 'Flat roof floating above a フ curve.', exJp: 'ラーメン', exEn: 'ramen' },
  リ: { mnemonic: 'Vertical twins matching hiragana り.', exJp: 'リズム', exEn: 'rhythm' },
  ル: { mnemonic: 'Two roots, right leg kicks sharply up.', exJp: 'ルール', exEn: 'rule' },
  レ: { mnemonic: 'Single sharp razor hook kicking up-right.', exJp: 'レモン', exEn: 'lemon' },
  ロ: { mnemonic: 'Closed square box like a mouth.', exJp: 'ロボット', exEn: 'robot' },
  ワ: { mnemonic: 'Open top hook with a short left wall (no crown stroke unlike ウ).', exJp: 'ワイン', exEn: 'wine' },
  ヲ: { mnemonic: 'Two horizontal bars over a sweeping tail.', exJp: 'ヲタク', exEn: 'otaku (stylized)' },
  ン: { mnemonic: 'Single dot low on the left, sweeping UP-right (unlike ソ).', exJp: 'パン', exEn: 'bread' },
};

const EXTENDED_KATAKANA_RAW: RawKanaTuple[] = [
  ['ー', '-', ['-', 'chouon', 'long'], 'extended', 'long', 'extended', 'Long-vowel bar (chōonpu): holds the preceding vowel for one extra beat.', 'コーヒー', 'coffee'],
  ['ティ', 'ti', ['ti', 'thi'], 't-ext', 'i', 'extended', 'テ + small ィ produces crisp loanword "ti" (distinct from チ chi).', 'パーティー', 'party'],
  ['ディ', 'di', ['di', 'dhi'], 'd-ext', 'i', 'extended', 'デ + small ィ produces crisp loanword "di".', 'ディスク', 'disc'],
  ['ファ', 'fa', ['fa'], 'f-ext', 'a', 'extended', 'フ + small ァ produces loanword "fa".', 'ファン', 'fan'],
  ['フィ', 'fi', ['fi'], 'f-ext', 'i', 'extended', 'フ + small ィ produces loanword "fi".', 'フィルム', 'film'],
  ['フェ', 'fe', ['fe'], 'f-ext', 'e', 'extended', 'フ + small ェ produces loanword "fe".', 'カフェ', 'cafe'],
  ['フォ', 'fo', ['fo'], 'f-ext', 'o', 'extended', 'フ + small ォ produces loanword "fo".', 'フォーク', 'fork'],
  ['ヴァ', 'va', ['va', 'ba'], 'v-ext', 'a', 'extended', 'ヴ + small ァ marks foreign "va".', 'ヴァイオリン', 'violin'],
  ['ヴィ', 'vi', ['vi', 'bi'], 'v-ext', 'i', 'extended', 'ヴ + small ィ marks foreign "vi".', 'ヴィラ', 'villa'],
  ['ヴェ', 've', ['ve', 'be'], 'v-ext', 'e', 'extended', 'ヴ + small ェ marks foreign "ve".', 'ヴェール', 'veil'],
  ['ヴォ', 'vo', ['vo', 'bo'], 'v-ext', 'o', 'extended', 'ヴ + small ォ marks foreign "vo".', 'ヴォーカル', 'vocal'],
  ['シェ', 'she', ['she'], 'sh-ext', 'e', 'extended', 'シ + small ェ produces "she".', 'シェフ', 'chef'],
  ['ジェ', 'je', ['je'], 'j-ext', 'e', 'extended', 'ジ + small ェ produces "je".', 'ジェット', 'jet'],
  ['チェ', 'che', ['che'], 'ch-ext', 'e', 'extended', 'チ + small ェ produces "che".', 'チェック', 'check'],
];

function toKatakanaChar(s: string): string {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    out += code >= 0x3041 && code <= 0x3096 ? String.fromCharCode(code + 0x60) : s[i];
  }
  return out;
}

export const HIRAGANA_ENTRIES: KanaCurriculumEntry[] = RAW_HIRAGANA.map((row, idx) => ({
  symbol: row[0],
  script: 'hiragana',
  romaji: row[1],
  acceptedRomaji: row[2],
  row: row[3],
  vowel: row[4],
  tier: row[5],
  orderIndex: idx,
  confusers: HIRAGANA_CONFUSERS[row[0]] ?? [],
  mnemonic: row[6],
  exampleWord: {
    jp: row[7],
    reading: row[7],
    en: row[8],
  },
}));

export const KATAKANA_ENTRIES: KanaCurriculumEntry[] = [
  ...RAW_HIRAGANA.map((row, idx): KanaCurriculumEntry => {
    const kata = toKatakanaChar(row[0]);
    const ov = KATAKANA_MNEMONIC_OVERRIDES[kata];
    return {
      symbol: kata,
      script: 'katakana',
      romaji: row[1],
      acceptedRomaji: row[2],
      row: row[3],
      vowel: row[4],
      tier: row[5],
      orderIndex: idx,
      confusers: KATAKANA_CONFUSERS[kata] ?? [],
      mnemonic: ov?.mnemonic ?? `Katakana counterpart of ${row[0]} (${row[1]}). ${row[6]}`,
      exampleWord: {
        jp: ov?.exJp ?? toKatakanaChar(row[7]),
        reading: ov?.exJp ?? toKatakanaChar(row[7]),
        en: ov?.exEn ?? row[8],
      },
    };
  }),
  ...EXTENDED_KATAKANA_RAW.map((row, idx): KanaCurriculumEntry => ({
    symbol: row[0],
    script: 'katakana',
    romaji: row[1],
    acceptedRomaji: row[2],
    row: row[3],
    vowel: row[4],
    tier: row[5],
    orderIndex: RAW_HIRAGANA.length + idx,
    confusers: KATAKANA_CONFUSERS[row[0]] ?? [],
    mnemonic: row[6],
    exampleWord: {
      jp: row[7],
      reading: row[7],
      en: row[8],
    },
  })),
];

export const KANA_ENTRIES_BY_SCRIPT: Record<KanaScriptKind, KanaCurriculumEntry[]> = {
  hiragana: HIRAGANA_ENTRIES,
  katakana: KATAKANA_ENTRIES,
};

/**
 * 24 Level-Appropriate Kana Sentence-Making Challenges (Point 07).
 * Allows learners practicing Hiragana or Katakana in Mode 1 to apply scripts in
 * natural, meaningful beginner Japanese sentences (reusing tile assembly & flexible grading).
 */
export const KANA_SENTENCE_CHALLENGES: KanaSentenceChallenge[] = [
  // --- HIRAGANA SENTENCES (14) ---
  {
    id: 'ks_hira_01',
    script: 'hiragana',
    tier: 'beginner',
    promptEn: 'I drink water.',
    contextEn: 'Simple everyday action using the direct-object particle を.',
    targetJp: 'わたしはみずをのみます',
    acceptedAnswers: ['わたしはみずをのみます', 'みずをのみます', 'わたしはみずをのむ', 'みずをのむ'],
    tiles: ['わたしは', 'みずを', 'のみます'],
    distractorTiles: ['たべます', 'が'],
    grammarNoteEn: 'Topic (わたしは) + object (みずを) + polite verb (のみます).',
    requiredKana: ['わ', 'た', 'し', 'は', 'み', 'ず', 'を', 'の', 'ま', 'す'],
  },
  {
    id: 'ks_hira_02',
    script: 'hiragana',
    tier: 'beginner',
    promptEn: 'That cat is cute.',
    contextEn: 'Pointing out a cat nearby with an i-adjective.',
    targetJp: 'そのねこはかわいいです',
    acceptedAnswers: ['そのねこはかわいいです', 'あのねこはかわいいです', 'ねこはかわいいです', 'そのねこはかわいい'],
    tiles: ['そのねこは', 'かわいい', 'です'],
    distractorTiles: ['いぬは', 'でした'],
    grammarNoteEn: 'その (that) + ねこは (cat, topic) + かわいいです (is cute).',
    requiredKana: ['そ', 'の', 'ね', 'こ', 'は', 'か', 'わ', 'い', 'で', 'す'],
  },
  {
    id: 'ks_hira_03',
    script: 'hiragana',
    tier: 'beginner',
    promptEn: 'I eat sushi today.',
    contextEn: 'Time word first, then object + verb.',
    targetJp: 'きょうすしをたべます',
    acceptedAnswers: ['きょうすしをたべます', 'きょうはすしをたべます', 'わたしはきょうすしをたべます', 'きょうすしをたべる'],
    tiles: ['きょう', 'すしを', 'たべます'],
    distractorTiles: ['きのう', 'のみます'],
    grammarNoteEn: 'Time word きょう (today) needs no particle before object すしを.',
    requiredKana: ['きょ', 'う', 'す', 'し', 'を', 'た', 'べ', 'ま'],
  },
  {
    id: 'ks_hira_04',
    script: 'hiragana',
    tier: 'beginner',
    promptEn: 'The sky is blue.',
    contextEn: 'Describing nature clearly in pure hiragana.',
    targetJp: 'そらはあおいです',
    acceptedAnswers: ['そらはあおいです', 'そらがあおいです', 'そらはあおい'],
    tiles: ['そらは', 'あおい', 'です'],
    distractorTiles: ['しろい', 'うみは'],
    grammarNoteEn: 'そらは (as for the sky) + あおいです (is blue).',
    requiredKana: ['そ', 'ら', 'は', 'あ', 'お', 'い', 'で', 'す'],
  },
  {
    id: 'ks_hira_05',
    script: 'hiragana',
    tier: 'beginner',
    promptEn: 'I go to the station.',
    contextEn: 'Using destination particle に or へ with いきます.',
    targetJp: 'えきにいきます',
    acceptedAnswers: ['えきにいきます', 'えきへいきます', 'わたしはえきにいきます', 'えきにいく'],
    tiles: ['えきに', 'いきます'],
    distractorTiles: ['えきで', 'きます'],
    grammarNoteEn: 'に or へ marks the destination of motion verbs like いきます (go).',
    requiredKana: ['え', 'き', 'に', 'い', 'ま', 'す'],
  },
  {
    id: 'ks_hira_06',
    script: 'hiragana',
    tier: 'beginner',
    promptEn: 'I read a book in my room.',
    contextEn: 'Location of an action takes the particle で.',
    targetJp: 'へやでほんをよみます',
    acceptedAnswers: ['へやでほんをよみます', 'わたしはへやでほんをよみます', 'へやでほんをよむ'],
    tiles: ['へやで', 'ほんを', 'よみます'],
    distractorTiles: ['へやに', 'かきます'],
    grammarNoteEn: 'へやで marks where the reading takes place; ほんを is the object read.',
    requiredKana: ['へ', 'や', 'で', 'ほ', 'ん', 'を', 'よ', 'み', 'ま', 'す'],
  },
  {
    id: 'ks_hira_07',
    script: 'hiragana',
    tier: 'beginner',
    promptEn: 'I like tea.',
    contextEn: 'In Japanese, the liked thing takes が before すきです.',
    targetJp: 'おちゃがすきです',
    acceptedAnswers: ['おちゃがすきです', 'わたしはおちゃがすきです', 'おちゃはすきです', 'おちゃがすき'],
    tiles: ['おちゃが', 'すき', 'です'],
    distractorTiles: ['おちゃを', 'きらい'],
    grammarNoteEn: 'すき (liked) pairs naturally with が: おちゃがすきです.',
    requiredKana: ['お', 'ちゃ', 'が', 'す', 'き', 'で'],
  },
  {
    id: 'ks_hira_08',
    script: 'hiragana',
    tier: 'beginner',
    promptEn: 'Where is the umbrella?',
    contextEn: 'Asking a polite location question with どこ.',
    targetJp: 'かさはどこですか',
    acceptedAnswers: ['かさはどこですか', 'かさどこですか', 'かさはどこ'],
    tiles: ['かさは', 'どこ', 'ですか'],
    distractorTiles: ['だれ', 'いつ'],
    grammarNoteEn: 'かさ (umbrella) + は + どこですか (where is it?).',
    requiredKana: ['か', 'さ', 'は', 'ど', 'こ', 'で', 'す'],
  },
  {
    id: 'ks_hira_09',
    script: 'hiragana',
    tier: 'developing',
    promptEn: 'I take the train to school.',
    contextEn: 'Means of transport uses で, destination uses に.',
    targetJp: 'でんしゃでがっこうにいきます',
    acceptedAnswers: ['でんしゃでがっこうにいきます', 'でんしゃでがっこうへいきます', 'でんしゃでがっこうにいく'],
    tiles: ['でんしゃで', 'がっこうに', 'いきます'],
    distractorTiles: ['がっこうで', 'かえります'],
    grammarNoteEn: 'でんしゃで (by train) + がっこうに (to school) + いきます (go).',
    requiredKana: ['で', 'ん', 'しゃ', 'が', 'つ', 'こ', 'う', 'に', 'い', 'き', 'ま', 'す'],
  },
  {
    id: 'ks_hira_10',
    script: 'hiragana',
    tier: 'developing',
    promptEn: 'I study Japanese every morning.',
    contextEn: 'Habitual routine with まいあさ and べんきょうします.',
    targetJp: 'まいあさにほんごをべんきょうします',
    acceptedAnswers: ['まいあさにほんごをべんきょうします', 'わたしはまいあさにほんごをべんきょうします', 'まいあさにほんごをべんきょうする'],
    tiles: ['まいあさ', 'にほんごを', 'べんきょうします'],
    distractorTiles: ['まいばん', 'はなします'],
    grammarNoteEn: 'まいあさ (every morning) + にほんごを (Japanese) + べんきょうします (study).',
    requiredKana: ['ま', 'い', 'あ', 'さ', 'に', 'ほ', 'ん', 'ご', 'を', 'べ', 'きょ', 'う', 'し', 'す'],
  },
  {
    id: 'ks_hira_11',
    script: 'hiragana',
    tier: 'developing',
    promptEn: 'Please wait a little.',
    contextEn: 'Polite everyday request using ちょっと and ください.',
    targetJp: 'ちょっとまってください',
    acceptedAnswers: ['ちょっとまってください', 'すこしまってください', 'ちょっとまって'],
    tiles: ['ちょっと', 'まって', 'ください'],
    distractorTiles: ['みて', 'たべて'],
    grammarNoteEn: 'ちょっと (a little) + て-form まって + ください (please).',
    requiredKana: ['ちょ', 'つ', 'と', 'ま', 'て', 'く', 'だ', 'さ', 'い'],
  },
  {
    id: 'ks_hira_12',
    script: 'hiragana',
    tier: 'developing',
    promptEn: 'There is a quiet forest near the mountain.',
    contextEn: 'Existence of inanimate places uses があります.',
    targetJp: 'やまのちかくにしずかなもりがあります',
    acceptedAnswers: ['やまのちかくにしずかなもりがあります', 'やまのちかくにもりがあります'],
    tiles: ['やまのちかくに', 'しずかな', 'もりが', 'あります'],
    distractorTiles: ['います', 'うみが'],
    grammarNoteEn: 'しずかな (quiet, na-adj) modifies もり (forest); places take あります.',
    requiredKana: ['や', 'ま', 'の', 'ち', 'か', 'く', 'に', 'し', 'ず', 'な', 'も', 'り', 'が', 'あ', 'す'],
  },
  {
    id: 'ks_hira_13',
    script: 'hiragana',
    tier: 'developing',
    promptEn: 'I took photos with my friend.',
    contextEn: 'Past tense action with companion particle と.',
    targetJp: 'ともだちとしゃしんをとりました',
    acceptedAnswers: ['ともだちとしゃしんをとりました', 'わたしはともだちとしゃしんをとりました', 'ともだちとしゃしんをとった'],
    tiles: ['ともだちと', 'しゃしんを', 'とりました'],
    distractorTiles: ['ともだちに', 'とります'],
    grammarNoteEn: 'ともだちと (with a friend) + しゃしんを (photos) + とりました (took).',
    requiredKana: ['と', 'も', 'だ', 'ち', 'しゃ', 'し', 'ん', 'を', 'り', 'ま', 'た'],
  },
  {
    id: 'ks_hira_14',
    script: 'hiragana',
    tier: 'developing',
    promptEn: 'Is it snowing tonight?',
    contextEn: 'Checking weather naturally in hiragana.',
    targetJp: 'こんばんゆきがふりますか',
    acceptedAnswers: ['こんばんゆきがふりますか', 'こんやゆきがふりますか', 'よるゆきがふりますか'],
    tiles: ['こんばん', 'ゆきが', 'ふりますか'],
    distractorTiles: ['あめが', 'ふりました'],
    grammarNoteEn: 'Weather phenomena (ゆき snow, あめ rain) pair with が + ふります.',
    requiredKana: ['こ', 'ん', 'ば', 'ゆ', 'き', 'が', 'ふ', 'り', 'ま', 'す', 'か'],
  },

  // --- KATAKANA LOANWORD SENTENCES (10) ---
  {
    id: 'ks_kata_01',
    script: 'katakana',
    tier: 'beginner',
    promptEn: 'One coffee, please.',
    contextEn: 'Classic cafe order featuring long-vowel bars (ー).',
    targetJp: 'コーヒーをください',
    acceptedAnswers: ['コーヒーをください', 'コーヒーをひとつください', 'コーヒーください'],
    tiles: ['コーヒーを', 'ください'],
    distractorTiles: ['ミルクを', 'です'],
    grammarNoteEn: 'Notice BOTH long-vowel bars in コーヒー (kōhī).',
    requiredKana: ['コ', 'ー', 'ヒ'],
  },
  {
    id: 'ks_kata_02',
    script: 'katakana',
    tier: 'beginner',
    promptEn: 'I eat bread and salad.',
    contextEn: 'Connecting two katakana nouns with と (and).',
    targetJp: 'パンとサラダをたべます',
    acceptedAnswers: ['パンとサラダをたべます', 'サラダとパンをたべます', 'パンとサラダをたべる'],
    tiles: ['パンと', 'サラダを', 'たべます'],
    distractorTiles: ['ケーキと', 'のみます'],
    grammarNoteEn: 'パン (bread) + と (and) + サラダ (salad) + をたべます.',
    requiredKana: ['パ', 'ン', 'サ', 'ラ', 'ダ'],
  },
  {
    id: 'ks_kata_03',
    script: 'katakana',
    tier: 'beginner',
    promptEn: 'This cake is delicious.',
    contextEn: 'Complimenting dessert at a cafe.',
    targetJp: 'このケーキはおいしいです',
    acceptedAnswers: ['このケーキはおいしいです', 'ケーキはおいしいです', 'このケーキはおいしい'],
    tiles: ['このケーキは', 'おいしい', 'です'],
    distractorTiles: ['アイスは', 'たかい'],
    grammarNoteEn: 'ケーキ uses a long vowel ー on ケ (kēki).',
    requiredKana: ['ケ', 'ー', 'キ'],
  },
  {
    id: 'ks_kata_04',
    script: 'katakana',
    tier: 'beginner',
    promptEn: 'I ride a taxi to the hotel.',
    contextEn: 'Everyday travel sentence with two core loanwords.',
    targetJp: 'タクシーでホテルにいきます',
    acceptedAnswers: ['タクシーでホテルにいきます', 'タクシーでホテルへいきます', 'タクシーでホテルにいく'],
    tiles: ['タクシーで', 'ホテルに', 'いきます'],
    distractorTiles: ['バスで', 'ホテルで'],
    grammarNoteEn: 'タクシー (taxi) with で (by means of) + ホテル (hotel) with に (to).',
    requiredKana: ['タ', 'ク', 'シ', 'ー', 'ホ', 'テ', 'ル'],
  },
  {
    id: 'ks_kata_05',
    script: 'katakana',
    tier: 'beginner',
    promptEn: 'I write a memo in my notebook.',
    contextEn: 'Studying katakana twins メ and ノ in real usage.',
    targetJp: 'ノートにメモをかきます',
    acceptedAnswers: ['ノートにメモをかきます', 'ノートにメモをかく'],
    tiles: ['ノートに', 'メモを', 'かきます'],
    distractorTiles: ['ノートで', 'よみます'],
    grammarNoteEn: 'Compare ノ (no, one slash) and メ (me, crossed slash) side by side.',
    requiredKana: ['ノ', 'ー', 'ト', 'メ', 'モ'],
  },
  {
    id: 'ks_kata_06',
    script: 'katakana',
    tier: 'developing',
    promptEn: 'Let us drink milk at the cafe.',
    contextEn: 'Using extended loanword katakana フェ in カフェ.',
    targetJp: 'カフェでミルクをのみましょう',
    acceptedAnswers: ['カフェでミルクをのみましょう', 'カフェでミルクをのみます'],
    tiles: ['カフェで', 'ミルクを', 'のみましょう'],
    distractorTiles: ['カフェに', 'たべましょう'],
    grammarNoteEn: 'カフェ uses フ + small ェ (fe); ミルク (milk) contrasts ミ and ル.',
    requiredKana: ['カ', 'フェ', 'ミ', 'ル', 'ク'],
  },
  {
    id: 'ks_kata_07',
    script: 'katakana',
    tier: 'developing',
    promptEn: 'There is a party tonight.',
    contextEn: 'Practicing extended katakana ティ in パーティー.',
    targetJp: 'こんばんパーティーがあります',
    acceptedAnswers: ['こんばんパーティーがあります', 'こんやパーティーがあります', 'きょうパーティーがあります'],
    tiles: ['こんばん', 'パーティーが', 'あります'],
    distractorTiles: ['テストが', 'います'],
    grammarNoteEn: 'パーティー uses テ + small ィ (ti) + long vowel ー.',
    requiredKana: ['パ', 'ー', 'ティ'],
  },
  {
    id: 'ks_kata_08',
    script: 'katakana',
    tier: 'developing',
    promptEn: 'I bought a new shirt.',
    contextEn: 'Discriminating シ (shi) vs ツ (tsu) inside the same word シャツ!',
    targetJp: 'あたらしいシャツをかいました',
    acceptedAnswers: ['あたらしいシャツをかいました', 'シャツをかいました', 'あたらしいシャツをかった'],
    tiles: ['あたらしい', 'シャツを', 'かいました'],
    distractorTiles: ['ふるい', 'かいます'],
    grammarNoteEn: 'シャツ puts シ (up-sweeping dots) and ツ (down-sweeping dots) right next to each other.',
    requiredKana: ['シャ', 'ツ'],
  },
  {
    id: 'ks_kata_09',
    script: 'katakana',
    tier: 'developing',
    promptEn: 'I watch sports news on the internet.',
    contextEn: 'Combines スポーツ, ニュース, and ネット naturally.',
    targetJp: 'ネットでスポーツニュースをみます',
    acceptedAnswers: ['ネットでスポーツニュースをみます', 'ネットでニュースをみます'],
    tiles: ['ネットで', 'スポーツニュースを', 'みます'],
    distractorTiles: ['テレビで', 'ききます'],
    grammarNoteEn: 'Notice small ッ in ネット (netto) doubling the t sound.',
    requiredKana: ['ネ', 'ツ', 'ト', 'ス', 'ポ', 'ー', 'ニュ'],
  },
  {
    id: 'ks_kata_10',
    script: 'katakana',
    tier: 'developing',
    promptEn: 'Please check the ramen menu.',
    contextEn: 'Uses extended チェ (チェック) and long-vowel ラーメン.',
    targetJp: 'ラーメンのメニューをチェックしてください',
    acceptedAnswers: ['ラーメンのメニューをチェックしてください', 'メニューをチェックしてください'],
    tiles: ['ラーメンの', 'メニューを', 'チェックしてください'],
    distractorTiles: ['コーヒーの', 'たべてください'],
    grammarNoteEn: 'チェック uses チ + small ェ (che) + ッ (double k).',
    requiredKana: ['ラ', 'ー', 'メ', 'ン', 'ニュ', 'チェ', 'ツ', 'ク'],
  },
];
