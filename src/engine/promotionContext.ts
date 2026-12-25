import type { BetaMode2Card, BetaSentenceVariant } from '../data/betaMode2Mock';
import type { CharacterWorldProfile } from '../data/characterWorlds/characterWorlds';
import type { ContextSentence, KanjiEntry, Mode2WordMemory } from '../types/kanji';
import { kanaToRomaji } from '../utils/japanese';

// Use complete authored examples where available. In the rest of the catalog
// quote the *whole word* in a dictionary lookup, never splice it into a noun slot.
const examples: Record<string, [string, string, string]> = {
  駅前: ['駅前で会おう。', 'えきまえであおう。', 'Let’s meet in front of the station.'],
  終着駅: ['ここが終着駅です。', 'ここがしゅうちゃくえきです。', 'This is the last stop.'],
  毎日: ['毎日、本を読みます。', 'まいにち、ほんをよみます。', 'I read every day.'],
  朝日: ['朝日がまぶしい。', 'あさひがまぶしい。', 'The morning sun is dazzling.'],
  早朝: ['早朝に出発した。', 'そうちょうにしゅっぱつした。', 'I left early in the morning.'],
  早速: ['早速、予約した。', 'さっそく、よやくした。', 'I made a reservation right away.'],
  美しい: ['美しい景色ですね。', 'うつくしいけしきですね。', 'What beautiful scenery.'],
  美術館: ['美術館は月曜が休みです。', 'びじゅつかんはげつようがやすみです。', 'The art museum is closed on Mondays.'],
  行列: ['店の前に行列ができた。', 'みせのまえにぎょうれつができた。', 'A line formed outside the shop.'],
  陳列: ['商品を棚に陳列する。', 'しょうひんをたなにちんれつする。', 'Display the products on a shelf.'],
  頭痛: ['頭痛がするので休みます。', 'ずつうがするのでやすみます。', 'I’ll rest because I have a headache.'],
};

export function contextCard(k: KanjiEntry, variant: 0 | 1): ContextSentence {
  const ex = k.examples[variant];
  const gloss = ex.word === '行列' ? 'queue' : ex.word === '陳列' ? 'display' : ex.english;
  const line = examples[ex.word];
  const [fullJapanese, fullHiragana, english] = line && line[1].includes(ex.reading) && line[0].split(k.char).length === 2 ? line :
    ['「' + ex.word + '」のいみをしらべた。', '「' + ex.reading + '」のいみをしらべた。',
      'I looked up the word for “' + gloss + '” (' + ex.reading + ').'];
  const [before, after] = fullJapanese.split(k.char);
  return {
    id: 'lookup-v1:' + k.char + ':' + ex.word, kanjiChar: k.char,
    tokens: [{ text: before, reading: '' }, { text: '', reading: '', isBlank: true }, { text: after, reading: '' }],
    fullJapanese, fullHiragana, fullRomaji: kanaToRomaji(fullHiragana), english,
    targetReading: ex.targetPronunciation, hint: ex.reading,
    featuredWord: ex.word, featuredWordEnglish: gloss,
  };
}

// Resolve only a memory earned on this path. Passing it through the general
// scene generator would put words such as 早速 back in an arbitrary noun slot.
export function reversePromotionCard(k: KanjiEntry, memory: Mode2WordMemory, who: CharacterWorldProfile): BetaMode2Card | undefined {
  const index = k.examples.findIndex(ex => ex.word === memory.word && ex.reading === memory.reading);
  if (index !== 0 && index !== 1) return;
  const source = contextCard(k, index);
  if (source.id !== memory.sourceCardId) return;
  // In reverse practice the English clue is hidden. Give a whole-word reading
  // for a lookup instead of asking learners to guess an ambiguous blank.
  const lookup = source.fullJapanese.startsWith('「');
  const { word, reading } = memory;
  const fullNative = lookup ? '「' + word + '」は「' + reading + '」とよみます。' : source.fullJapanese;
  const fullHiragana = lookup ? '「' + reading + '」は「' + reading + '」とよみます。' : source.fullHiragana;
  const [left,right] = fullNative.split(k.char);
  const line: BetaSentenceVariant = {
    fullNative, fullHiragana,
    english: lookup ? '“' + word + '” is read as ' + reading + '.' : source.english,
    nuanceNote: source.featuredWordEnglish,
    // Avoid fabricating a per-character pronunciation for irregular compounds.
    tokens: [left, '', right].flatMap((kanjiForm, chunk) => !kanjiForm && chunk !== 1 ? [] : [{
      kanjiForm, chunk, isBlank: chunk === 1, hiragana: '', romaji: '', gloss: '',
    }]),
  };
  return {
    id: source.id, targetChar: k.char, targetMeaning:k.meaning, targetReading:source.targetReading,
    sceneKey:null, sceneLabel:'Ai.ri · Context practice', artStyle:'Text-Only Context',
    speakerName:who.name, speakerJp:who.jpName, speakerAccent:who.accentHex, atmosphere:'lantern',
    featuredWord:word, featuredWordReading:reading, featuredWordMeaning:source.featuredWordEnglish,
    forgedHookDemo:false, hookBannerText:'', hint:source.featuredWordEnglish, choices:[],
    variants:{casual:line,polite:line},
  };
}
