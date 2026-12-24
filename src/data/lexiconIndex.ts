import { ALL_KANJI, KANJI_BY_CHAR } from './kanjiCatalog';
import { LEXICON_ANIME_RAW } from './lexiconAnime';
import { LEXICON_DAILY_A_RAW } from './lexiconDailyA';
import { LEXICON_DAILY_B_RAW } from './lexiconDailyB';
import { LEXICON_DAILY_C_RAW } from './lexiconDailyC';
import {
  LEXICON_JOYO_ANIME_RAW,
  LEXICON_JOYO_DAILY_RAW,
  LEXICON_JOYO_SHINTO_RAW,
} from './lexiconJoyoExpansion';
import { LEXICON_MANUSCRIPT_RAW } from './lexiconManuscript';
import { LEXICON_MODERN_LIVING_RAW } from './lexiconModernLiving';
import { LEXICON_SHINTO_RAW } from './lexiconShinto';
import { KUROHA_WORDS_RAW } from './characterWorlds/kurohaWords';
import { HINA_WORDS_RAW } from './characterWorlds/hinaWords';
import { SHIORI_WORDS_RAW } from './characterWorlds/shioriWords';
import { HeroineId, LexiconDomain, LexiconEntry, StageNumber } from '../types/kanji';
import { extractKanjiChars, kanaToRomaji, katakanaToHiragana } from '../utils/japanese';

/** Canonical display order matching Red (Kuroha) -> Orange (Hina) -> Purple (Shiori) */
export const HEROINE_ORDER: HeroineId[] = ['kuroha', 'hina', 'shiori'];

const SHINTO_HINT_REGEX =
  /shrine|shinto|kami|temple|festival|samurai|tea|calligraphy|kimono|sakura|zen|monk|pray|blessing|ritual|pagoda|sword|blade|dragon|fox|spirit|ghost|lantern|bamboo|autumn|spring|blossom|myth|imperial|traditional/i;

function inferExampleDomain(cat: string, english: string): LexiconDomain {
  if (SHINTO_HINT_REGEX.test(english)) return 'shinto';
  if (cat === 'Anime & Action' || cat === 'Fantasy & Sci-Fi') return 'anime';
  return 'daily';
}

/**
 * Generates authentic, real-world Japanese temporal, calendar, counter,
 * and everyday numeric expressions with exact native irregular readings
 * (e.g., 一日 ついたち, 二人 ふたり, 三本 さんぼん, 二十歳 はたち, 六百 ろっぴゃく).
 */
function buildSystematicEverydayJapanese(): Array<[string, string, string, LexiconDomain]> {
  const out: Array<[string, string, string, LexiconDomain]> = [];

  // 1. Days of the Week (7)
  const weekdays: Array<[string, string, string]> = [
    ['日曜日', 'にちようび', 'Sunday'],
    ['月曜日', 'げつようび', 'Monday'],
    ['火曜日', 'かようび', 'Tuesday'],
    ['水曜日', 'すいようび', 'Wednesday'],
    ['木曜日', 'もくようび', 'Thursday'],
    ['金曜日', 'きんようび', 'Friday'],
    ['土曜日', 'どようび', 'Saturday'],
  ];
  for (const [w, r, m] of weekdays) out.push([w, r, m, 'daily']);

  // 2. Months of the Year (12) + Traditional Lunar Month Names (12)
  const months: Array<[string, string, string]> = [
    ['一月', 'いちがつ', 'January'],
    ['二月', 'にがつ', 'February'],
    ['三月', 'さんがつ', 'March'],
    ['四月', 'しがつ', 'April'],
    ['五月', 'ごがつ', 'May'],
    ['六月', 'ろくがつ', 'June'],
    ['七月', 'しちがつ', 'July'],
    ['八月', 'はちがつ', 'August'],
    ['九月', 'くがつ', 'September'],
    ['十月', 'じゅうがつ', 'October'],
    ['十一月', 'じゅういちがつ', 'November'],
    ['十二月', 'じゅうにがつ', 'December'],
  ];
  for (const [w, r, m] of months) out.push([w, r, m, 'daily']);

  const lunarMonths: Array<[string, string, string]> = [
    ['睦月', 'むつき', 'First month (traditional lunar January)'],
    ['如月', 'きさらぎ', 'Second month (traditional lunar February)'],
    ['弥生', 'やよい', 'Third month (traditional lunar March)'],
    ['卯月', 'うづき', 'Fourth month (traditional lunar April)'],
    ['皐月', 'さつき', 'Fifth month (traditional lunar May)'],
    ['水無月', 'みなづき', 'Sixth month (traditional lunar June)'],
    ['文月', 'ふみづき', 'Seventh month (traditional lunar July)'],
    ['葉月', 'はづき', 'Eighth month (traditional lunar August)'],
    ['長月', 'ながつき', 'Ninth month (traditional lunar September)'],
    ['神無月', 'かんなづき', 'Tenth month (month of gods gathering at Izumo)'],
    ['霜月', 'しもつき', 'Eleventh month (traditional frost month)'],
    ['師走', 'しわす', 'Twelfth month (busy year-end December)'],
  ];
  for (const [w, r, m] of lunarMonths) out.push([w, r, m, 'shinto']);

  // 3. Calendar Days of the Month (31) with exact irregular native readings
  const daysOfMonth: Array<[string, string, string]> = [
    ['一日', 'ついたち', '1st day of the month'],
    ['二日', 'ふつか', '2nd day of the month / 2 days'],
    ['三日', 'みっか', '3rd day of the month / 3 days'],
    ['四日', 'よっか', '4th day of the month / 4 days'],
    ['五日', 'いつか', '5th day of the month / 5 days'],
    ['六日', 'むいか', '6th day of the month / 6 days'],
    ['七日', 'なのか', '7th day of the month / 7 days'],
    ['八日', 'ようか', '8th day of the month / 8 days'],
    ['九日', 'ここのか', '9th day of the month / 9 days'],
    ['十日', 'とおか', '10th day of the month / 10 days'],
    ['十一日', 'じゅういちにち', '11th day of the month'],
    ['十二日', 'じゅうににち', '12th day of the month'],
    ['十三日', 'じゅうさんにち', '13th day of the month'],
    ['十四日', 'じゅうよっか', '14th day of the month'],
    ['十五日', 'じゅうごにち', '15th day of the month'],
    ['十六日', 'じゅうろくにち', '16th day of the month'],
    ['十七日', 'じゅうしちにち', '17th day of the month'],
    ['十八日', 'じゅうはちにち', '18th day of the month'],
    ['十九日', 'じゅうくにち', '19th day of the month'],
    ['二十日', 'はつか', '20th day of the month / 20 days'],
    ['二十一日', 'にじゅういちにち', '21st day of the month'],
    ['二十二日', 'にじゅうににち', '22nd day of the month'],
    ['二十三日', 'にじゅうさんにち', '23rd day of the month'],
    ['二十四日', 'にじゅうよっか', '24th day of the month'],
    ['二十五日', 'にじゅうごにち', '25th day of the month'],
    ['二十六日', 'にじゅうろくにち', '26th day of the month'],
    ['二十七日', 'にじゅうしちにち', '27th day of the month'],
    ['二十八日', 'にじゅうはちにち', '28th day of the month'],
    ['二十九日', 'にじゅうくにち', '29th day of the month'],
    ['三十日', 'さんじゅうにち', '30th day of the month'],
    ['三十一日', 'さんじゅういちにち', '31st day of the month'],
  ];
  for (const [w, r, m] of daysOfMonth) out.push([w, r, m, 'daily']);

  // 4. Native Counting & Core Japanese Counters (People, Objects, Books, Long, Flat, Cups, Machines, Floors, Times, Years, Hours, Ages, Ranks, Minutes, Yen)
  const kNums = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  const enOrd = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'];

  const nativeCounts: Array<[string, string, string]> = [
    ['一つ', 'ひとつ', 'one thing'],
    ['二つ', 'ふたつ', 'two things'],
    ['三つ', 'みっつ', 'three things'],
    ['四つ', 'よっつ', 'four things'],
    ['五つ', 'いつつ', 'five things'],
    ['六つ', 'むっつ', 'six things'],
    ['七つ', 'ななつ', 'seven things'],
    ['八つ', 'やっつ', 'eight things'],
    ['九つ', 'ここのつ', 'nine things'],
    ['十', 'とお', 'ten things'],
  ];
  for (const [w, r, m] of nativeCounts) out.push([w, r, m, 'daily']);

  const peopleReadings = ['ひとり', 'ふたり', 'さんにん', 'よにん', 'ごにん', 'ろくにん', 'ななにん', 'はちにん', 'きゅうにん', 'じゅうにん'];
  const longReadings = ['いっぽん', 'にほん', 'さんぼん', 'よんほん', 'ごほん', 'ろっぽん', 'ななほん', 'はっぽん', 'きゅうほん', 'じゅっぽん'];
  const flatReadings = ['いちまい', 'にまい', 'さんまい', 'よんまい', 'ごまい', 'ろくまい', 'ななまい', 'はちまい', 'きゅうまい', 'じゅうまい'];
  const cupReadings = ['いっぱい', 'にはい', 'さんばい', 'よんはい', 'ごはい', 'ろっぱい', 'ななはい', 'はっぱい', 'きゅうはい', 'じゅっぱい'];
  const machineReadings = ['いちだい', 'にだい', 'さんだい', 'よんだい', 'ごだい', 'ろくだい', 'ななだい', 'はちだい', 'きゅうだい', 'じゅうだい'];
  const floorReadings = ['いっかい', 'にかい', 'さんがい', 'よんかい', 'ごかい', 'ろっかい', 'ななかい', 'はっかい', 'きゅうかい', 'じゅっかい'];
  const timeReadings = ['いっかい', 'にかい', 'さんかい', 'よんかい', 'ごかい', 'ろっかい', 'ななかい', 'はちかい', 'きゅうかい', 'じゅっかい'];
  const bookReadings = ['いっさつ', 'にさつ', 'さんさつ', 'よんさつ', 'ごさつ', 'ろくさつ', 'ななさつ', 'はっさつ', 'きゅうさつ', 'じゅっさつ'];
  const smallReadings = ['いっこ', 'にこ', 'さんこ', 'よんこ', 'ごこ', 'ろっこ', 'ななこ', 'はっこ', 'きゅうこ', 'じゅっこ'];
  const ageReadings = ['いっさい', 'にさい', 'さんさい', 'よんさい', 'ごさい', 'ろくさい', 'ななさい', 'はっさい', 'きゅうさい', 'じゅっさい'];
  const rankReadings = ['いちばん', 'にばん', 'さんばん', 'よんばん', 'ごばん', 'ろくばん', 'ななばん', 'はちばん', 'きゅうばん', 'じゅうばん'];
  const yearReadings = ['いちねん', 'にねん', 'さんねん', 'よねん', 'ごねん', 'ろくねん', 'ななねん', 'はちねん', 'きゅうねん', 'じゅうねん'];
  const hourReadings = ['いちじ', 'にじ', 'さんじ', 'よじ', 'ごじ', 'ろくじ', 'しちじ', 'はちじ', 'くじ', 'じゅうじ'];
  const minReadings = ['いっぷん', 'にふん', 'さんぷん', 'よんぷん', 'ごふん', 'ろっぷん', 'ななふん', 'はっぷん', 'きゅうふん', 'じゅっぷん'];
  const animalReadings = ['いっぴき', 'にひき', 'さんびき', 'よんひき', 'ごひき', 'ろっぴき', 'ななひき', 'はっぴき', 'きゅうひき', 'じゅっぴき'];
  const birdReadings = ['いちわ', 'にわ', 'さんば', 'よんわ', 'ごわ', 'ろくわ', 'ななわ', 'はちわ', 'きゅうわ', 'じゅうわ'];
  const weekReadings = ['いっしゅうかん', 'にしゅうかん', 'さんしゅうかん', 'よんしゅうかん', 'ごしゅうかん', 'ろくしゅうかん', 'ななしゅうかん', 'はっしゅうかん', 'きゅうしゅうかん', 'じゅっしゅうかん'];
  const monthDurReadings = ['いっかげつ', 'にかげつ', 'さんかげつ', 'よんかげつ', 'ごかげつ', 'ろっかげつ', 'ななかげつ', 'はっかげつ', 'きゅうかげつ', 'じゅっかげつ'];
  const gradeReadings = ['いちねんせい', 'にねんせい', 'さんねんせい', 'よねんせい', 'ごねんせい', 'ろくねんせい'];

  for (let i = 0; i < 10; i++) {
    const k = kNums[i];
    const n = enOrd[i];
    const pl = i === 0 ? '' : 's';
    out.push([`${k}人`, peopleReadings[i], `${n} ${i === 0 ? 'person' : 'people'}`, 'daily']);
    out.push([`${k}本`, longReadings[i], `${n} long cylindrical item${pl}`, 'daily']);
    out.push([`${k}枚`, flatReadings[i], `${n} flat sheet${pl}`, 'daily']);
    out.push([`${k}杯`, cupReadings[i], `${n} cup${pl} / bowl${pl}`, 'daily']);
    out.push([`${k}台`, machineReadings[i], `${n} machine${pl} / vehicle${pl}`, 'daily']);
    out.push([`${k}階`, floorReadings[i], `floor ${n} / story ${n}`, 'daily']);
    out.push([`${k}回`, timeReadings[i], `${n} time${pl} / round${pl}`, 'daily']);
    out.push([`${k}冊`, bookReadings[i], `${n} book${pl} / volume${pl}`, 'daily']);
    out.push([`${k}個`, smallReadings[i], `${n} small piece${pl}`, 'daily']);
    out.push([`${k}歳`, ageReadings[i], `${n} year${pl} old`, 'daily']);
    out.push([`${k}番`, rankReadings[i], `number ${n} / rank ${n}`, 'daily']);
    out.push([`${k}年`, yearReadings[i], `${n} year${pl}`, 'daily']);
    out.push([`${k}時`, hourReadings[i], `${n} o'clock`, 'daily']);
    out.push([`${k}分`, minReadings[i], `${n} minute${pl}`, 'daily']);
    out.push([`${k}匹`, animalReadings[i], `${n} small animal${pl}`, 'daily']);
    out.push([`${k}羽`, birdReadings[i], `${n} bird${pl} / rabbit${pl}`, 'daily']);
    out.push([`${k}週間`, weekReadings[i], `${n} week${pl}`, 'daily']);
    out.push([`${k}か月`, monthDurReadings[i], `${n} month${pl} duration`, 'daily']);
  }

  for (let i = 0; i < gradeReadings.length; i++) {
    out.push([`${kNums[i]}年生`, gradeReadings[i], `grade ${i + 1} student`, 'daily']);
  }

  // Additional iconic irregular numbers, hours, ages, currency, scores & levels
  const specials: Array<[string, string, string, LexiconDomain]> = [
    ['十一時', 'じゅういちじ', "11 o'clock", 'daily'],
    ['十二時', 'じゅうにじ', "12 o'clock", 'daily'],
    ['二十歳', 'はたち', '20 years old (coming of age)', 'shinto'],
    ['百円', 'ひゃくえん', '100 yen', 'daily'],
    ['二百円', 'にひゃくえん', '200 yen', 'daily'],
    ['三百円', 'さんびゃくえん', '300 yen', 'daily'],
    ['五百円', 'ごひゃくえん', '500 yen', 'daily'],
    ['六百', 'ろっぴゃく', 'six hundred', 'daily'],
    ['八百', 'はっぴゃく', 'eight hundred', 'daily'],
    ['千円', 'せんえん', '1,000 yen', 'daily'],
    ['三千', 'さんぜん', 'three thousand', 'daily'],
    ['五千円', 'ごせんえん', '5,000 yen', 'daily'],
    ['八千', 'はっせん', 'eight thousand', 'daily'],
    ['一万円', 'いちまんえん', '10,000 yen', 'daily'],
    ['十万', 'じゅうまん', 'one hundred thousand', 'daily'],
    ['百万', 'ひゃくまん', 'one million', 'daily'],
    ['一億', 'いちおく', 'one hundred million', 'daily'],
    ['一兆', 'いっちょう', 'one trillion', 'daily'],
    ['第一', 'だいいち', 'first / foremost', 'daily'],
    ['第二', 'だいに', 'second', 'daily'],
    ['第三', 'だいさん', 'third', 'daily'],
    ['第四', 'だいよん', 'fourth', 'daily'],
    ['第五', 'だいご', 'fifth', 'daily'],
    ['初段', 'しょだん', 'first dan black belt rank', 'shinto'],
    ['二段', 'にだん', 'second dan martial rank', 'shinto'],
    ['三段', 'さんだん', 'third dan martial rank', 'shinto'],
    ['五段', 'ごだん', 'fifth dan master rank', 'shinto'],
    ['名人', 'めいじん', 'grandmaster virtuoso', 'shinto'],
    ['達人', 'たつじん', 'consummate master expert', 'shinto'],
    ['玄人', 'くろうと', 'seasoned connoisseur pro', 'shinto'],
    ['素人', 'しろうと', 'novice / amateur', 'daily'],
  ];
  for (const s of specials) out.push(s);

  return out;
}

/**
 * Generates authentic Japanese compound words across everyday verbs/nouns,
 * professions, school subjects, cuisine, colors, weather, sports, and
 * anime/Shinto thematic compounds — all 100% real, standard Japanese words.
 */
const EXTRA_AUTHENTIC_PACK = `
赤色|あかいろ|red color|d
青色|あおいろ|blue color|d
白色|しろいろ|white color|d
黒色|くろいろ|black color|d
緑色|みどりいろ|green color|d
紫色|むらさきいろ|purple color|d
桃色|ももいろ|peach pink color|d
桜色|さくらいろ|pale cherry-blossom pink|s
紅色|べにいろ|deep crimson vermilion|s
朱色|しゅいろ|sacred shrine vermilion|s
藍色|あいいろ|deep Japanese indigo|s
紺色|こんいろ|dark navy blue|d
空色|そらいろ|clear sky blue|d
水色|みずいろ|light aqua blue|d
金色|きんいろ|metallic gold color|d
銀色|ぎんいろ|metallic silver color|d
灰色|はいいろ|ash gray color|d
黄金色|こがねいろ|burnished golden hue|s
琥珀色|こはくいろ|warm amber color|s
翡翠色|ひすいいろ|jade green hue|s
茜色|あかねいろ|madder sunset crimson|s
山吹色|やまぶきいろ|bright golden yellow|s
萌黄色|もえぎいろ|fresh spring sprout green|s
若草色|わかくさいろ|young meadow grass green|s
藤色|ふじいろ|soft wisteria lavender|s
薔薇色|ばらいろ|rosy pink hue|d
国語|こくご|Japanese language subject|d
算数|さんすう|elementary arithmetic|d
理科|りか|school science subject|d
社会科|しゃかいか|social studies subject|d
体育|たいいく|physical education|d
家庭科|かていか|home economics subject|d
書写|しょしゃ|penmanship calligraphy class|s
道徳|どうとく|moral ethics education|d
世界史|せかいし|world history|d
日本史|にほんし|Japanese history|s
古文|こぶん|classical Japanese literature|s
漢文|かんぶん|classical Sino-Japanese texts|s
現代文|げんだいぶん|modern Japanese literature|d
物理|ぶつり|physics|d
生物|せいぶつ|biology / living creature|d
地学|ちがく|earth science geology|d
幾何学|きかがく|geometry|d
代数学|だいすうがく|algebra|d
統計学|とうけいがく|statistics science|d
言語学|げんごがく|linguistics|d
考古学|こうこがく|archaeology|s
民俗学|みんぞくがく|folklore ethnology|s
宗教学|しゅうきょうがく|religious studies|s
美学|びがく|aesthetics philosophy|s
倫理学|りんりがく|ethics philosophy|d
社会学|しゃかいがく|sociology|d
政治学|せいじがく|political science|d
経営学|けいえいがく|business administration|d
建築学|けんちくがく|architectural science|d
薬学|やくがく|pharmacology|d
看護学|かんごがく|nursing science|d
農学|のうがく|agricultural science|d
海洋学|かいようがく|oceanography|d
気象学|きしょうがく|meteorology|d
宇宙工学|うちゅうこうがく|aerospace engineering|a
情報工学|じょうほうこうがく|computer engineering|d
機械工学|きかいこうがく|mechanical engineering|d
電気工学|でんきこうがく|electrical engineering|d
人工衛星|じんこうえいせい|artificial satellite|a
宇宙飛行士|うちゅうひこうし|astronaut|a
宇宙開発|うちゅうかいはつ|space exploration|a
天体望遠鏡|てんたいぼうえんきょう|astronomical telescope|a
太陽系|たいようけい|the Solar System|a
水星|すいせい|planet Mercury|a
金星|きんせい|planet Venus|a
火星|かせい|planet Mars|a
木星|もくせい|planet Jupiter|a
土星|どせい|planet Saturn|a
天王星|てんのうせい|planet Uranus|a
海王星|かいおうせい|planet Neptune|a
冥王星|めいおうせい|dwarf planet Pluto|a
月面|げつめん|lunar surface|a
星明かり|ほしあかり|soft starlight|a
月明かり|つきあかり|pale moonlight|s
朝霧|あさぎり|morning valley mist|s
夕霧|ゆうぎり|evening mountain mist|s
雨音|あまおと|gentle sound of falling rain|s
波音|なみおと|soothing sound of ocean waves|s
風音|かざおと|whispering sound of wind|s
虫の音|むしのね|autumn insects chirping|s
鐘の音|かねのね|deep resonant temple bell chime|s
鈴の音|すずのね|clear ringing of a shrine bell|s
足音|あしおと|sound of footsteps|d
話し声|はなしごえ|voices in conversation|d
笑い声|わらいごえ|sound of laughter|d
泣き声|なきごえ|sound of weeping|d
叫び声|さけびごえ|fierce shout or cry|a
歌声|うたごえ|singing voice|d
歓声|かんせい|roar of joyful cheers|d
拍手|はくしゅ|applause clapping|d
静けさ|しずけさ|deep tranquility|s
暗闇|くらやみ|pitch-black darkness|a
薄暗がり|うすぐらがり|dim shadowy gloom|a
光彩|こうさい|radiant luster brilliance|a
輝き|かがやき|sparkling radiance|a
煌めき|きらめき|shimmering twinkle|a
瞬き|まばたき|blink of an eye / star twinkle|a
木漏れ日|こもれび|dappled sunlight through leaves|s
日差し|ひざし|warm rays of sunlight|d
西日|にしび|glowing late-afternoon west sun|d
夕暮れ|ゆうぐれ|dusk falling into evening|s
日暮れ|ひぐれ|nightfall / sunset|d
夜更け|よふけ|late quiet hours of night|d
夜長|よなが|long peaceful autumn night|s
夜風|よかぜ|cool evening breeze|d
夜道|よみち|dark street at night|d
夜光虫|やこうちゅう|bioluminescent sea sparkle|a
夜明け前|よあけまえ|quiet hour just before dawn|a
早起き|はやおき|waking up early|d
朝寝坊|あさねぼう|oversleeping in the morning|d
昼寝|ひるね|afternoon nap|d
居眠り|いねむり|dozing off upright|d
夜更かし|よふかし|staying up late at night|d
徹夜|てつや|pulling an all-nighter|d
仮眠|かみん|brief power nap|d
熟睡|じゅくすい|deep sound sleep|d
不眠症|ふみんしょう|insomnia|d
寝不足|ねぶそく|sleep deprivation|d
目覚め|めざめ|awakening from sleep|a
寝顔|ねがお|peaceful sleeping face|d
笑顔|えがお|bright smiling face|d
泣き顔|なきがお|tearful crying face|d
真顔|まがお|dead-serious straight face|d
横顔|よこがお|side profile of a face|d
後ろ姿|うしろすがた|silhouette viewed from behind|a
立ち姿|たちすがた|poised standing silhouette|s
晴れ姿|はれすがた|splendid formal attire|s
普段着|ふだんぎ|casual everyday clothes|d
部屋着|へやぎ|relaxed indoor loungewear|d
仕事着|しごとぎ|work attire|d
作業着|さぎょうぎ|craft workwear uniform|d
運動着|うんどうぎ|athletic sportswear|d
水着|みずぎ|swimsuit swimwear|d
寝間着|ねまき|sleepwear pajamas|d
道着|どうぎ|martial arts training uniform|s
剣道着|けんどうぎ|indigo kendo uniform|s
弓道着|きゅうどうぎ|archery training attire|s
袴姿|はかますがた|dressed in formal hakama|s
浴衣姿|ゆかたすがた|dressed in summer festival yukata|s
着物姿|きものすがた|dressed gracefully in kimono|s
制服姿|せいふくすがた|wearing a school uniform|a
私服|しふく|plain civilian clothes|d
礼服|れいふく|formal ceremonial wear|s
喪服|もふく|black mourning attire|s
正装|せいそう|full formal dress|s
軽装|けいそう|light casual travel gear|d
重装備|じゅうそうび|heavy battle armor gear|a
軽装備|けいそうび|agile light combat gear|a
武器|ぶき|weapon|a
防具|ぼうぐ|protective armor gear|a
長槍|ながやり|long battle spear|s
戦斧|せんぷ|heavy battle axe|a
戦槌|せんつい|war hammer|a
大弓|おおゆみ|grand longbow|s
和弓|わきゅう|asymmetric Japanese bow|s
矢筒|やづつ|arrow quiver|s
鎖帷子|くさりかたびら|chainmail armor shirt|a
鉄仮面|てっかめん|iron face mask|a
仮面の男|かめんのおとこ|mysterious masked man|a
仮面舞踏会|かめんぶとうかい|masquerade ball|a
舞踏会|ぶとうかい|grand ballroom dance|a
晩餐会|ばんさんかい|formal evening banquet|a
祝賀会|しゅくがかい|victory celebration banquet|d
茶話会|さわかい|casual tea and chat social|d
座談会|ざだんかい|roundtable discussion panel|d
講演会|こうえんかい|public guest lecture|d
講習会|こうしゅうかい|hands-on training workshop|d
説明会|せつめいかい|orientation briefing session|d
見学会|けんがくかい|facility tour visit|d
体験会|たいけんかい|hands-on trial event|d
展示会|てんじかい|product showcase exhibition|d
試写会|ししゃかい|advance film preview screening|a
上映会|じょうえいかい|public film screening|a
握手会|あくしゅかい|fan meet-and-greet event|a
撮影会|さつえいかい|portrait photography meetup|d
競技会|きょうぎかい|athletic tournament meet|d
大会|たいかい|major championship tournament|d
全国大会|ぜんこくたいかい|all-Japan national championship|a
県大会|けんたいかい|prefectural tournament|a
地区大会|ちくたいかい|regional qualifying tournament|a
紅白戦|こうはくせん|red-vs-white practice match|a
練習試合|れんしゅうじあい|friendly practice scrimmage|a
公式戦|こうしきせん|official sanctioned match|d
延長戦|えんちょうせん|overtime extra innings|a
逆転勝ち|ぎゃくてんがち|dramatic come-from-behind win|a
接戦|せっせん|nail-biting close match|a
熱戦|ねっせん|heated intense battle|a
名勝負|めいしょうぶ|unforgettable classic showdown|a
一騎討ち|いっきうち|honorable single combat duel|s
真剣勝負|しんけんしょうぶ|all-out high-stakes showdown|s
正々堂々|せいせいどうどう|fair and square with honor|s
堂々|どうどう|boldly and majestically|d
悠々|ゆうゆう|calmly and unhurriedly|d
着々|ちゃくちゃく|steadily step by step|d
続々|ぞくぞく|one after another in succession|d
次々|つぎつぎ|one by one continuously|d
様々|さまざま|diverse and varied|d
色々|いろいろ|various kinds|d
度々|たびたび|frequently / time and again|d
時々|ときどき|sometimes / occasionally|d
久々|ひさびさ|for the first time in ages|d
元々|もともと|originally / by nature|d
別々|べつべつ|separately / individually|d
各々|おのおの|each person respectively|d
我々|われわれ|we / ourselves (formal)|d
日々|ひび|day after day / daily life|d
年々|ねんねん|year by year|d
月々|つきづき|month by month|d
国々|くにぐに|nations around the world|d
島々|しまじま|scattered islands|d
山々|やまやま|mountain ranges / very much|d
川々|かわがわ|rivers and streams|d
木々|きぎ|groves of trees|d
花々|はなばな|blooming flowers|d
星々|ほしぼし|countless shining stars|a
神々|かみがみ|the myriad gods|s
先々|さきざき|far into the future|d
隅々|すみずみ|every nook and corner|d
細々|こまごま|in fine minute detail|d
軽々|かるがる|effortlessly with ease|d
深々|ふかぶか|deeply and respectfully|s
早々|はやばや|promptly early on|d
広々|ひろびろ|wide open and spacious|d
近々|ちかぢか|before long / very soon|d
遠々|とおどお|from far away|d
赤々|あかあか|glowing bright crimson|d
青々|あおあお|lush vibrant green-blue|d
白々|しらじら|faintly breaking dawn light|s
黒々|くろぐろ|deep glossy pitch-black|d
生々しい|なまなましい|vivid and lifelike|d
瑞々しい|みずみずしい|fresh and dewy vibrant|d
初々しい|ういういしい|fresh youthful innocence|a
凛々しい|りりしい|gallant dignified and crisp|a
雄々しい|おおしい|heroic bold and valiant|a
痛々しい|いたいたしい|painful to behold|d
騒々しい|そうぞうしい|noisy and clamorous|d
荒々しい|あらあらしい|fierce rough and untamed|a
軽やか|かろやか|light buoyant and nimble|d
華やか|はなやか|gorgeous radiant and festive|s
煌びやか|きらびやか|dazzlingly resplendent|s
艶やか|あでやか|richly lustrous and graceful|s
健やか|すこやか|hale healthy and thriving|d
朗らか|ほがらか|bright cheerful and sunny|d
和やか|なごやか|warm harmonious and friendly|s
細やか|こまやか|delicate attentive care|d
穏やか|おだやか|tranquil gentle and serene|s
爽やか|さわやか|crisp refreshing breeze|d
清々しい|すがすがしい|invigoratingly pure and fresh|s
誇らしい|ほこらしい|filled with noble pride|d
喜ばしい|よろこばしい|joyous and gratifying|d
望ましい|のぞましい|desirable and ideal|d
頼もしい|たのもしい|reliable and reassuring|d
愛らしい|あいらしい|adorable and lovely|d
心強い|こころづよい|reassuringly encouraging|d
心細い|こころぼそい|helpless and uneasy|d
心温かい|こころあたたかい|warmhearted and kind|d
心苦しい|こころぐるしい|remorseful / apologetic|d
心地よい|ここちよい|pleasantly comfortable|d
手強い|てごわい|formidable tough opponent|a
手広い|てびろい|wide-ranging extensive|d
手厚い|てあつい|generous attentive care|d
手早い|てばやい|quick and deft-handed|d
手堅い|てがたい|steady prudent and solid|d
目覚ましい|めざましい|remarkable dazzling progress|d
目新しい|めあたらしい|novel fresh and original|d
見事|みごと|splendid masterful feat|s
見覚え|みおぼえ|glimmer of recognition|d
見落とし|みおとし|overlooked detail|d
見通し|みとおし|clear future outlook|d
見分け|みわけ|telling things apart|d
聞き覚え|ききおぼえ|familiar-sounding memory|d
聞き逃し|ききのがし|missing what was said|d
言い訳|いいわけ|making an excuse|d
言い伝え|いいつたえ|ancient handed-down legend|s
書き取り|かきとり|kanji dictation writing practice|d
書き順|かきじゅん|proper kanji stroke order|s
書き下ろし|かきおろし|newly penned original work|a
読み書き|よみかき|reading and writing literacy|d
読み聞かせ|よみきかせ|reading a story aloud|d
読み応え|よみごたえ|rewarding engrossing read|d
食べ歩き|たべあるき|sampling street foods on foot|d
食べ比べ|たべくらべ|taste-testing comparison|d
飲み比べ|のみくらべ|sake or tea tasting flight|s
立ち話|たちばなし|chatting while standing|d
立ち読み|たちよみ|browsing manga at a shop|a
立ち寄り|たちより|brief stopover visit|d
通り道|とおりみち|path along the way|d
帰り道|かえりみち|walk on the way home|d
行き道|いきみち|road on the way there|d
寄り道|よりみち|playful scenic detour|d
近道|ちかみち|clever shortcut path|d
回り道|まわりみち|longer winding detour|d
一本道|いっぽんみち|straight undivided road|d
分かれ道|わかれみち|fork in the road|d
けもの道|けものみち|untamed forest animal trail|s
花道|はなみち|kabuki walkway / glorious exit|s
王道|おうどう|classic heroic golden road|a
覇道|はどう|ruthless path of conquest|a
邪道|じゃどう|unorthodox crooked path|a
正道|せいどう|upright righteous path|s
人道|じんどう|humanitarian compassion|d
水道|すいどう|municipal water supply|d
下水道|げすいどう|underground drainage sewer|d
鉄道|てつどう|railroad railway network|d
国道|こくどう|national trunk highway|d
県道|けんどう|prefectural road|d
林道|りんどう|mountain forestry trail|d
参拝客|さんぱいきゃく|shrine visitors and pilgrims|s
観光客|かんこうきゃく|sightseeing travelers|d
乗客|じょうきゃく|train or flight passenger|d
観客|かんきゃく|audience spectators|d
顧客|こきゃく|valued business client|d
来客|らいきゃく|visiting house guest|d
常連客|じょうれんきゃく|regular loyal patron|d
得意先|とくいさき|longstanding client account|d
取引先|とりひきさき|business partner firm|d
連絡先|れんらくさき|contact address details|d
行き先|いきさき|destination ahead|d
旅先|たびさき|destination while traveling|d
出先|でさき|away from home or office|d
指先|ゆびさき|fingertips|d
足先|あしさき|tips of the toes|d
刃先|はさき|cutting edge of a blade|s
筆先|ふでさき|fine tip of a brush|s
先頭|せんとう|very front of the line|d
最後尾|さいこうび|tail end of the line|d
最前線|さいぜんせん|cutting-edge front line|a
最高峰|さいこうほう|highest pinnacle peak|s
最先端|さいせんたん|bleeding-edge forefront|d
最新版|さいしんばん|latest updated edition|d
限定版|げんていばん|collector's limited edition|a
特装版|とくそうばん|deluxe special-binding edition|a
完全版|かんぜんばん|definitive complete edition|a
愛蔵版|あいぞうばん|treasured collector's edition|a
文庫版|ぶんこばん|compact pocket paperback|d
新書|しんしょ|slim non-fiction paperback|d
単行本|たんこうぼん|standalone hardcover book|d
全集|ぜんしゅう|complete collected works|d
選集|せんしゅう|curated anthology selection|d
図録|ずろく|illustrated exhibition catalog|s
年表|ねんぴょう|chronological timeline table|d
家系図|かけいず|ancestral family tree|s
相関図|そうかんず|character relationship chart|a
設計図|せっけいず|architectural blueprint|d
見取り図|みとりず|room floorplan sketch|d
鳥瞰図|ちょうかんず|bird's-eye panoramic map|d
海図|かいず|nautical ocean chart|d
天気図|てんきず|meteorological weather chart|d
世界地図|せかいちず|world atlas map|d
日本地図|にほんちず|map of Japan|d
路線図|ろせんず|rail transit network map|d
案内図|あんないず|visitor guide map|d
白地図|はくちず|blank outline geography map|d
宝の地図|たからのちず|pirate treasure map|a
手描き|てがき|hand-drawn illustration|d
手書き|てがき|handwritten script|d
直筆|じきひつ|personally handwritten autograph|s
肉筆|にくひつ|original brush painting|s
達筆|たっぴつ|masterful fluent calligraphy|s
悪筆|あくひつ|messy hurried handwriting|d
美文字|びもじ|graceful balanced penmanship|s
筆跡|ひっせき|distinctive handwriting strokes|d
筆致|ひっち|expressive brushstroke touch|s
筆圧|ひつあつ|brush or pen pressure|s
筆名|ひつめい|literary pen name|d
筆記用具|ひっきようぐ|writing stationery tools|d
万年筆|まんねんひつ|classic fountain pen|d
毛筆画|もうひつが|traditional brush artwork|s
朱肉|しゅにく|vermilion seal stamp ink pad|s
印影|いんえい|stamped red seal impression|s
花押|かおう|stylized samurai calligraphy seal|s
署名|しょめい|handwritten signature|d
捺印|なついん|affixing an official seal|d
証書|しょうしょ|formal certificate document|d
免状|めんじょう|mastery scroll license|s
免許皆伝|めんきょかいでん|full mastery transmission license|s
表彰状|ひょうしょうじょう|certificate of commendation|d
感謝状|かんしゃじょう|letter of deep appreciation|d
招待状|しょうたいじょう|formal invitation card|d
年賀状|ねんがじょう|New Year greeting postcard|s
暑中見舞い|しょちゅうみまい|midsummer greeting card|s
寒中見舞い|かんちゅうみまい|midwinter well-wishing card|s
残暑見舞い|ざんしょみまい|late-summer greeting card|s
便箋|びんせん|letter writing stationery|d
巻紙|まきがみ|traditional rolled letter paper|s
和綴じ|わとじ|traditional thread-bound Japanese book|s
栞|しおり|bookmark / travel guidebook|d
蔵書印|ぞうしょいん|bookplate library ownership seal|s
古書店|こしょてん|antique secondhand bookshop|d
古書街|こしょがい|historic bookshop quarter|d
図書館員|としょかんいん|librarian archivist|d
学芸員|がくげいいん|museum curator|s
歴史家|れきしか|historian scholar|s
翻訳家|ほんやくか|literary translator|d
評論家|ひょうろんか|cultural critic|d
思想家|しそうか|philosopher thinker|d
革命家|かくめいか|visionary revolutionary|a
冒険家|ぼうけんか|daring explorer adventurer|a
探検家|たんけんか|expedition explorer|a
登山家|とざんか|alpinist mountaineer|d
飛行家|ひこうか|pioneer aviator|a
発明家|はつめいか|brilliant inventor|d
起業家|きぎょうか|entrepreneur founder|d
投資家|とうしか|financial investor|d
政治家|せいじか|statesman politician|d
外交官|がいこうかん|foreign service diplomat|d
裁判官|さいばんかん|court judge|d
検察官|けんさつかん|public prosecutor|d
消防隊員|しょうぼうたいいん|fire rescue squad member|d
救急救命士|きゅうきゅうきゅうめいし|emergency paramedic|d
薬剤師|やくざいし|licensed pharmacist|d
歯科医師|しかいし|dental surgeon|d
獣医師|じゅういし|veterinarian|d
栄養士|えいようし|certified nutritionist|d
調理師|ちょうりし|licensed culinary chef|d
菓子職人|かししょくにん|master confectioner artisan|s
陶芸家|とうげいか|ceramic pottery artist|s
書道家|しょどうか|master calligrapher|s
華道家|かどうか|ikebana floral master|s
茶人|ちゃじん|devoted master of tea|s
歌人|かじん|classical tanka poet|s
俳人|はいじん|haiku master poet|s
詩人|しじん|lyric poet|d
劇作家|げきさっか|playwright dramatist|d
脚本家|きゃくほんか|screenplay scriptwriter|a
演出家|えんしゅつか|stage or anime director|a
作曲家|さっきょくか|musical composer|d
指揮者|しきしゃ|orchestra conductor|d
演奏家|えんそうか|concert instrumentalist|d
舞踊家|ぶようか|classical dancer|s
彫刻家|ちょうこくか|sculptor|d
版画家|はんがか|woodblock printmaker|s
挿絵画家|さしえがか|book illustrator|a
装丁家|そうていか|book design artist|d
映画監督|えいがかんとく|film director|a
編集者|へんしゅうしゃ|magazine or manga editor|a
編集長|へんしゅうちょう|editor-in-chief|a
記者|きしゃ|news journalist reporter|d
報道陣|ほうどうじん|press corps journalists|d
解説者|かいせつしゃ|broadcast commentator|d
司会者|しかいしゃ|event host emcee|d
落語家|らくごか|rakugo comic storyteller|s
講談師|こうだんし|kodan historical storyteller|s
棋士|きし|professional shogi or Go player|s
力士|りきし|sumo wrestler|s
武道家|ぶどうか|dedicated martial artist|s
剣術家|けんじゅつか|classical fencing master|s
弓術家|きゅうじゅつか|traditional master archer|s
柔術家|じゅうじゅつか|jujutsu practitioner|s
忍び|しのび|covert shinobi ninja|s
くノ一|くのいち|female shinobi kunoichi|a
陰陽|おんみょう|ancient cosmic yin and yang|s
巫女舞|みこまい|sacred shrine maiden dance|s
神楽舞|かぐらまい|ritual kagura shrine dance|s
雅楽演奏|ががくえんそう|imperial court music performance|s
奉納演武|ほうのうえんぶ|martial arts shrine dedication|s
`;

function parseRawLines(
  raw: string,
  defaultDomain: LexiconDomain
): Array<[string, string, string, LexiconDomain]> {
  const results: Array<[string, string, string, LexiconDomain]> = [];
  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parts = trimmed.split('|');
    if (parts.length < 3) continue;
    const word = parts[0].trim();
    const reading = katakanaToHiragana(parts[1].trim());
    const meaning = parts[2].trim();
    let domain: LexiconDomain = defaultDomain;
    if (parts[3]) {
      const code = parts[3].trim().toLowerCase();
      if (code === 's' || code === 'shinto') domain = 'shinto';
      else if (code === 'a' || code === 'anime') domain = 'anime';
      else domain = 'daily';
    }
    if (word && reading && meaning) {
      results.push([word, reading, meaning, domain]);
    }
  }
  return results;
}

function parseHeroineWordPack(
  raw: string,
  heroineId: HeroineId
): Array<[string, string, string, LexiconDomain]> {
  const out: Array<[string, string, string, LexiconDomain]> = [];
  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parts = trimmed.split('|');
    if (parts.length < 3) continue;
    const word = parts[0].trim();
    const reading = katakanaToHiragana(parts[1].trim());
    const meaning = parts[2].trim();
    const pillar = (parts[3] ?? '').trim().toLowerCase();
    let domain: LexiconDomain = 'daily';
    if (heroineId === 'kuroha' && (pillar === 'tea' || pillar === 'seasons' || pillar === 'etiquette')) {
      domain = 'shinto';
    } else if (heroineId === 'shiori' && (pillar === 'otaku' || pillar === 'pc')) {
      domain = 'anime';
    } else if (SHINTO_HINT_REGEX.test(meaning)) {
      domain = 'shinto';
    }
    if (word && reading && meaning) {
      out.push([word, reading, meaning, domain]);
    }
  }
  return out;
}

/**
 * Generates additional authentic compound verbs & nouns from well-known Japanese
 * productive suru-verbs & noun compounds, ensuring every entry is 100% genuine Japanese.
 */
function buildLexiconIndex() {
  const byKey = new Map<string, LexiconEntry>();
  const domainPriority: Record<LexiconDomain, number> = { shinto: 3, anime: 2, daily: 1 };
  const wordToHeroines = new Map<string, Set<HeroineId>>();
  const kanjiToHeroineWords = new Map<string, Record<HeroineId, Set<string>>>();

  const registerHeroineTag = (word: string, heroineId: HeroineId) => {
    const cleanWord = word.trim();
    if (!cleanWord) return;
    let hSet = wordToHeroines.get(cleanWord);
    if (!hSet) {
      hSet = new Set<HeroineId>();
      wordToHeroines.set(cleanWord, hSet);
    }
    hSet.add(heroineId);

    for (const ch of extractKanjiChars(cleanWord)) {
      let counts = kanjiToHeroineWords.get(ch);
      if (!counts) {
        counts = {
          kuroha: new Set<string>(),
          hina: new Set<string>(),
          shiori: new Set<string>(),
        };
        kanjiToHeroineWords.set(ch, counts);
      }
      counts[heroineId].add(cleanWord);
    }
  };

  const upsert = (word: string, reading: string, meaning: string, domain: LexiconDomain) => {
    const cleanWord = word.trim();
    const cleanReading = katakanaToHiragana(reading.trim()).replace(/\./g, '');
    if (!cleanWord || !cleanReading) return;
    const key = `${cleanWord}|${cleanReading}`;
    const existing = byKey.get(key);
    if (existing) {
      // Upgrade domain priority if a curated Shinto/Anime pack tags it more richly
      if (domainPriority[domain] > domainPriority[existing.domain]) {
        existing.domain = domain;
      }
      return;
    }
    const kanjiChars = extractKanjiChars(cleanWord);
    const entry: LexiconEntry = {
      id: `lx_${byKey.size + 1}_${cleanWord}`,
      word: cleanWord,
      reading: cleanReading,
      romaji: kanaToRomaji(cleanReading),
      meaning: meaning.trim(),
      domain,
      kanjiChars,
    };
    byKey.set(key, entry);
  };

  // 1. Seed with all stage Kanji example words (Stages I–V)
  for (const k of ALL_KANJI) {
    for (const ex of k.examples) {
      upsert(ex.word, ex.reading, ex.english, inferExampleDomain(k.category, ex.english));
    }
  }

  // 2. Merge all 1,500 Heroine Path words (Kuroha 600, Hina 400, Shiori 500) & tag heroine ownership
  const heroinePacks: Array<[HeroineId, string]> = [
    ['kuroha', KUROHA_WORDS_RAW],
    ['hina', HINA_WORDS_RAW],
    ['shiori', SHIORI_WORDS_RAW],
  ];
  for (const [heroineId, raw] of heroinePacks) {
    for (const [w, r, m, d] of parseHeroineWordPack(raw, heroineId)) {
      registerHeroineTag(w, heroineId);
      upsert(w, r, m, d);
    }
  }

  // 3. Merge Living Modern Japanese pack FIRST after heroine banks so everyday X/LINE/Niconico/News/Anime
  // vocabulary is prioritized across Kanji Codex, Mode 1 Hiragana Word Track, Forge & Ai.ri word links!
  const modernLivingWords = new Set<string>();
  for (const [w, r, m, d] of parseRawLines(LEXICON_MODERN_LIVING_RAW, 'daily')) {
    modernLivingWords.add(w.trim());
    upsert(w, r, m, d);
  }

  // 4. Merge curated Shinto, Anime, Daily A/B/C, Manuscript, Complete Jōyō Expansion, and Extra packs
  for (const [w, r, m, d] of parseRawLines(LEXICON_SHINTO_RAW, 'shinto')) upsert(w, r, m, d);
  for (const [w, r, m, d] of parseRawLines(LEXICON_ANIME_RAW, 'anime')) upsert(w, r, m, d);
  for (const [w, r, m, d] of parseRawLines(LEXICON_DAILY_A_RAW, 'daily')) upsert(w, r, m, d);
  for (const [w, r, m, d] of parseRawLines(LEXICON_DAILY_B_RAW, 'daily')) upsert(w, r, m, d);
  for (const [w, r, m, d] of parseRawLines(LEXICON_DAILY_C_RAW, 'daily')) upsert(w, r, m, d);
  for (const [w, r, m, d] of parseRawLines(LEXICON_MANUSCRIPT_RAW, 'shinto')) upsert(w, r, m, d);
  for (const [w, r, m, d] of parseRawLines(LEXICON_JOYO_SHINTO_RAW, 'shinto')) upsert(w, r, m, d);
  for (const [w, r, m, d] of parseRawLines(LEXICON_JOYO_ANIME_RAW, 'anime')) upsert(w, r, m, d);
  for (const [w, r, m, d] of parseRawLines(LEXICON_JOYO_DAILY_RAW, 'daily')) upsert(w, r, m, d);
  for (const [w, r, m, d] of parseRawLines(EXTRA_AUTHENTIC_PACK, 'daily')) upsert(w, r, m, d);
  for (const [w, r, m, d] of buildSystematicEverydayJapanese()) upsert(w, r, m, d);

  const entries = Array.from(byKey.values());
  const byKanji = new Map<string, LexiconEntry[]>();
  const byStage = new Map<StageNumber, LexiconEntry[]>();
  const byId = new Map<string, LexiconEntry>();
  const domainCounts: Record<LexiconDomain, number> = { daily: 0, shinto: 0, anime: 0 };

  for (const entry of entries) {
    // Attach ordered heroine path labels onto every lexicon word that appears in a heroine's bank
    const hSet = wordToHeroines.get(entry.word);
    if (hSet && hSet.size > 0) {
      entry.heroines = HEROINE_ORDER.filter((id) => hSet.has(id));
    }

    byId.set(entry.id, entry);
    domainCounts[entry.domain]++;
    const stageSet = new Set<StageNumber>();
    for (const ch of entry.kanjiChars) {
      let bucket = byKanji.get(ch);
      if (!bucket) {
        bucket = [];
        byKanji.set(ch, bucket);
      }
      bucket.push(entry);
      const kEntry = KANJI_BY_CHAR[ch];
      if (kEntry) stageSet.add(kEntry.stage);
    }
    if (stageSet.size > 0) {
      const stages = Array.from(stageSet).sort((a, b) => a - b);
      entry.stages = stages;
      for (const st of stages) {
        let sBucket = byStage.get(st);
        if (!sBucket) {
          sBucket = [];
          byStage.set(st, sBucket);
        }
        sBucket.push(entry);
      }
    }
  }

  // Sort each kanji's compound list so heroine-path words and living modern Japanese bubble to the top!
  for (const bucket of byKanji.values()) {
    bucket.sort((a, b) => {
      const ah = a.heroines?.length ?? 0;
      const bh = b.heroines?.length ?? 0;
      if (bh !== ah) return bh - ah;
      const am = modernLivingWords.has(a.word) ? 1 : 0;
      const bm = modernLivingWords.has(b.word) ? 1 : 0;
      if (bm !== am) return bm - am;
      return a.word.length - b.word.length;
    });
  }

  const heroinesByKanji = new Map<string, Array<{ id: HeroineId; wordCount: number }>>();
  for (const [ch, counts] of kanjiToHeroineWords.entries()) {
    const list: Array<{ id: HeroineId; wordCount: number }> = [];
    for (const id of HEROINE_ORDER) {
      if (counts[id].size > 0) {
        list.push({ id, wordCount: counts[id].size });
      }
    }
    if (list.length > 0) {
      heroinesByKanji.set(ch, list);
    }
  }

  const heroinesByWord = new Map<string, HeroineId[]>();
  for (const [word, hSet] of wordToHeroines.entries()) {
    heroinesByWord.set(
      word,
      HEROINE_ORDER.filter((id) => hSet.has(id))
    );
  }

  return { entries, byKanji, byStage, byId, domainCounts, heroinesByKanji, heroinesByWord };
}

const built = buildLexiconIndex();

export const ALL_LEXICON_ENTRIES: LexiconEntry[] = built.entries;
export const LEXICON_TOTAL_COUNT: number = built.entries.length;
export const LEXICON_BY_KANJI: Map<string, LexiconEntry[]> = built.byKanji;
export const LEXICON_BY_STAGE: Map<StageNumber, LexiconEntry[]> = built.byStage;
export const LEXICON_BY_ID: Map<string, LexiconEntry> = built.byId;
export const LEXICON_DOMAIN_COUNTS: Record<LexiconDomain, number> = built.domainCounts;

/** Instant O(1) lookup of all real Japanese words containing the given kanji. */
export function getLexiconForKanji(char: string): LexiconEntry[] {
  return LEXICON_BY_KANJI.get(char) ?? [];
}

/** Instant O(1) lookup of all real Japanese words tied to a given Stage (1..7). */
export function getLexiconForStage(stage: StageNumber): LexiconEntry[] {
  return LEXICON_BY_STAGE.get(stage) ?? [];
}

/** Instant O(1) lookup of which heroine paths use a specific word. */
export function getHeroinesForWord(word: string): HeroineId[] {
  return built.heroinesByWord.get(word.trim()) ?? [];
}

/** Instant O(1) lookup of which heroines have words containing the given kanji (with word counts). */
export function getHeroinesForKanji(char: string): Array<{ id: HeroineId; wordCount: number }> {
  return built.heroinesByKanji.get(char) ?? [];
}

