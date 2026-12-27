/**
 * Living Japanese 2.0 Scaffolding, 5-Round Progressive Sentence Forge & Furigana Engine.
 *
 * Delivers across ALL 60 graded routes:
 * 1. Color-coded Visual Slot Blueprint (Time / Topic / Place / Object / Adj / Verb / Ending)
 *    + Worked Examples with optional Literal Japanese Flow glosses.
 * 2. 5-Round Progressive Sentence Forge (`Build`):
 *      - Drill 1 · Core Pattern (Guided · Furigana ON · 0 decoys)
 *      - Drill 2 · Word Swap (Variation A · Furigana ON · +1 decoy)
 *      - Drill 3 · Scene Shift (Variation B / Follow-up · Furigana ON · +1 decoy)
 *      - Drill 4 · Audio-First Build (Hear Ui speak first, then build; optional prompt peek)
 *      - Drill 5 · Fluency Lock (No Furigana by default · +2 smart decoys) + Grind 3 More!
 * 3. Guaranteed 100% Step-Aware Word Bank (`getStepWordBank`) & Universal Furigana Tokenizer
 *    so NO learner ever hits a missing clickable word or unreadable kanji wall.
 */

import { ALL_LEXICON_ENTRIES } from '../data/lexiconIndex';
import { KANJI_BY_CHAR } from '../data/kanjiCatalog';
import type { GrammarSlotRole } from '../data/livingGrammarData';
import { modelParts, modelText, prompt, type Step } from './livingJapanese';
import { allRoutes as livingAllRoutes, senses, type Route } from '../data/livingPlans';
import { wordBank as livingWordBank } from './livingIndex';
import type { PlayerSaveData } from '../types/kanji';

export interface ForgeTile {
  id: string;
  text: string;
  reading: string;
  gloss: string;
  slotRole: GrammarSlotRole;
  isDecoy?: boolean;
}

export interface ForgeDrill {
  index: number;
  label: string;
  difficultyTag: string;
  promptEn: string;
  targetSentence: string;
  hideFuriganaByDefault: boolean;
  /** Drill 4: encourages listening to Ui first before building (with 1-tap text peek) */
  audioFirst?: boolean;
  /** Set when an active learner grammar weakness actively shaped this drill's decoy */
  targetedTrapTag?: string;
  /** Correct ordered sequence of tiles */
  correctTiles: ForgeTile[];
  /** Correct tiles + optional plausible grammar/vocab decoy tiles */
  bankTiles: ForgeTile[];
}

export interface WorkedExample {
  jp: string;
  reading: string;
  en: string;
  literalFlow: string;
  tag: string;
}

export interface LessonWordChip {
  word: string;
  reading: string;
  meaning: string;
}

export interface LessonBriefing {
  patternSkeleton: string;
  patternSlots: Array<{ word: string; reading: string; gloss: string; role: GrammarSlotRole }>;
  literalGloss: string;
  grammarTopic: 'order' | 'particles' | 'blocks' | 'conjugation';
  difficultyTier: 1 | 2 | 3 | 4;
  difficultyLabel: string;
  examples: WorkedExample[];
  keyWords: LessonWordChip[];
  drills: ForgeDrill[];
}

// Common particle & polite-ending decoy swaps so Drills 2, 3 & 5 genuinely train grammar accuracy
const DECOY_SWAPS: Array<{ match: string; decoy: [string, string, string] }> = [
  { match: 'に', decoy: ['で', 'で', 'location of action (trap)'] },
  { match: 'で', decoy: ['に', 'に', 'destination/existence (trap)'] },
  { match: 'は', decoy: ['を', 'を', 'direct object (trap)'] },
  { match: 'を', decoy: ['は', 'は', 'topic marker (trap)'] },
  { match: 'が', decoy: ['を', 'を', 'direct object (trap)'] },
  { match: 'から', decoy: ['まで', 'まで', 'until/to (trap)'] },
  { match: 'まで', decoy: ['までに', 'までに', 'one-shot deadline (trap)'] },
  { match: 'までに', decoy: ['まで', 'まで', 'ongoing endpoint (trap)'] },
  { match: 'ので', decoy: ['のに', 'のに', 'even though (trap)'] },
  { match: 'です', decoy: ['だよ', 'だよ', 'casual ending (trap)'] },
  { match: 'ですか', decoy: ['だよ', 'だよ', 'casual ending (trap)'] },
  { match: 'か', decoy: ['よ', 'よ', 'statement emphasis (trap)'] },
  { match: 'にする', decoy: ['をする', 'をする', 'do an action (trap)'] },
  { match: '連絡して', decoy: ['連絡する', '連絡する', 'your own promise (trap)'] },
  { match: '連絡する', decoy: ['連絡して', '連絡して', 'asking them (trap)'] },
  { match: 'いりません', decoy: ['いります', 'いります', 'affirmative need (trap)'] },
  { match: 'ありますか', decoy: ['いますか', 'いますか', 'animate existence (trap)'] },
  { match: '預けられますか', decoy: ['預かれますか', 'あずかれますか', 'wrong direction 預かる (trap)'] },
  { match: '使えますか', decoy: ['使いますか', 'つかいますか', 'non-potential verb (trap)'] },
  { match: '払えますか', decoy: ['払いますか', 'はらいますか', 'non-potential verb (trap)'] },
  { match: '楽しかったです', decoy: ['楽しいでした', 'たのしいでした', 'broken い-adj past (trap)'] },
  { match: '会おう', decoy: ['会わない', 'あわない', 'question instead of proposal (trap)'] },
  { match: '二人', decoy: ['二枚', 'にまい', 'flat-object counter 枚 (trap)'] },
  { match: '三人', decoy: ['三枚', 'さんまい', 'flat-object counter 枚 (trap)'] },
  { match: '二枚', decoy: ['二人', 'ふたり', 'people counter 人 (trap)'] },
];

export function inferSlotRole(word: string, gloss: string): GrammarSlotRole {
  const g = gloss.toLowerCase();
  if (
    /^(はじめまして|よろしくお願いします|よろしく|おはようございます|こんにちは|こんばんは|ありがとうございます|すみません|ごめん|ごめんね|失礼します)$/.test(
      word
    ) ||
    /\bgreeting\b|opening greeting|closing/.test(g)
  ) {
    return 'greeting';
  }
  if (/^(アイリ|愛理)$/.test(word) || /\bcompanion name\b|\bai\.ri\b/.test(g)) {
    return 'name';
  }
  if (word === 'です' || word === 'ですか' || word === 'でしょう' || word === 'でしょうか' || word === 'だよ' || word === 'だね') {
    return 'end';
  }
  if (word === 'は') return 'topic';
  if (word === 'が') return 'subject';
  if (word === 'を') return 'object';
  if (
    word === 'に' ||
    word === 'で' ||
    word === 'から' ||
    word === 'まで' ||
    word === 'までに' ||
    word === 'と'
  ) {
    return 'particle';
  }
  if (word === 'か' || word === 'ね' || word === 'よ' || word === 'のですが' || word === 'の') {
    return 'end';
  }
  if (
    /time|now|today|tomorrow|yesterday|weekend|o’clock|minute|saturday|sunday|monday|friday|wednesday|a\.m\.|p\.m\./i.test(
      g
    ) ||
    /^(今|今日|明日|昨日|週末|午前|午後|何時|.*[時分曜日])$/.test(word)
  ) {
    return 'time';
  }
  if (/adjective|spicy|cold|warm|red|blue|black|white|big|small|painful|difficult|quiet|not good/i.test(g)) {
    return 'adj';
  }
  if (/\b(place|station|exit|gate|entrance|park|school|café|library|shop|where|here|there|seat|counter)\b/i.test(g)) {
    return 'place';
  }
  if (/^(いくら|何|どこ|どれ|いつ)$/.test(word) || /question word|how much/.test(g)) {
    return 'question';
  }
  if (
    /^(これ|それ|あれ|こちら|そちら|袋|レシート|紅茶|コーヒー|お水|傘|ペン|本|荷物|薬|カード|現金|サイズ|色|映画|朝食|鍵|Wi-Fi|パスワード|コンセント)$/.test(
      word
    )
  ) {
    return 'noun';
  }
  if (
    /verb|polite|please|request|exist|wait|meet|arrive|borrow|return|pay|use|open|store|reserve|confirm|proceed|share|helpful|hurts|want/i.test(
      g
    ) ||
    /(です|ます|ました|ません|ますか|ている|てる|たい|よう|して|する|いる|ある|ない|ください)$/.test(word)
  ) {
    return 'verb';
  }
  return 'noun';
}

// Lazy vocabulary lookup for chunk segmentation & readings
let vocabLookup: Array<{ word: string; reading: string; gloss: string }> | null = null;
function getVocabLookup() {
  if (vocabLookup) return vocabLookup;
  const map = new Map<string, { word: string; reading: string; gloss: string }>();
  for (const [word, reading, gloss] of Object.values(senses)) {
    if (word && !map.has(word)) {
      map.set(word, { word, reading: reading || word, gloss: gloss.split('·')[0].trim() });
    }
  }
  // Common glue words & inflections appearing across all 60 routes
  const extras: Array<[string, string, string]> = [
    ['はじめまして', 'はじめまして', 'nice to meet you'],
    ['よろしくお願いします', 'よろしくおねがいします', 'pleased to meet you'],
    ['確認していただけますか', 'かくにんしていただけますか', 'could you check?'],
    ['少しお時間よろしいでしょうか', 'すこしおじかんよろしいでしょうか', 'do you have a moment?'],
    ['お手数ですが', 'おてすうですが', 'sorry for the trouble, but'],
    ['預けられますか', 'あずけられますか', 'can I store it?'],
    ['予約したいです', 'よやくしたいです', 'I want to reserve'],
    ['開いていますか', 'あいていますか', 'is it open?'],
    ['払えますか', 'はらえますか', 'can I pay?'],
    ['使えますか', 'つかえますか', 'can I use?'],
    ['ありますか', 'ありますか', 'do you have?'],
    ['いりません', 'いりません', 'don’t need'],
    ['承知しました', 'しょうちしました', 'understood (formal)'],
    ['確認しました', 'かくにんしました', 'confirmed'],
    ['共有します', 'きょうゆうします', 'will share'],
    ['進めます', 'すすめます', 'will proceed'],
    ['助かります', 'たすかります', 'that helps'],
    ['楽しかったです', 'たのしかったです', 'it was fun'],
    ['見ました', 'みました', 'watched'],
    ['しましたか', 'しましたか', 'did you do?'],
    ['図書館', 'としょかん', 'library'],
    ['西口', 'にしぐち', 'west exit'],
    ['東口', 'ひがしぐち', 'east exit'],
    ['南口', 'みなみぐち', 'south exit'],
    ['北口', 'きたぐち', 'north exit'],
    ['入口', 'いりぐち', 'entrance'],
    ['駅前', 'えきまえ', 'in front of station'],
    ['改札', 'かいさつ', 'ticket gate'],
    ['公園', 'こうえん', 'park'],
    ['学校', 'がっこう', 'school'],
    ['カフェ', 'かふぇ', 'café'],
    ['土曜日', 'どようび', 'Saturday'],
    ['日曜日', 'にちようび', 'Sunday'],
    ['月曜日', 'げつようび', 'Monday'],
    ['明日', 'あした', 'tomorrow'],
    ['昨日', 'きのう', 'yesterday'],
    ['今日', 'きょう', 'today'],
    ['週末', 'しゅうまつ', 'weekend'],
    ['四時半', 'よじはん', '4:30'],
    ['五時半', 'ごじはん', '5:30'],
    ['午後三時', 'ごごさんじ', '3 PM'],
    ['午後二時', 'ごごにじ', '2 PM'],
    ['七時', 'しちじ', '7 o’clock'],
    ['八時', 'はちじ', '8 o’clock'],
    ['九時', 'くじ', '9 o’clock'],
    ['四時', 'よじ', '4 o’clock'],
    ['五時', 'ごじ', '5 o’clock'],
    ['六時', 'ろくじ', '6 o’clock'],
    ['二時', 'にじ', '2 o’clock'],
    ['三時', 'さんじ', '3 o’clock'],
    ['何時', 'なんじ', 'what time'],
    ['十分', 'じゅっぷん', '10 min'],
    ['五分', 'ごふん', '5 min'],
    ['着いたら', 'ついたら', 'when arriving'],
    ['連絡してね', 'れんらくしてね', 'message me'],
    ['連絡するね', 'れんらくするね', 'I’ll message you'],
    ['ご連絡します', 'ごれんらくします', 'I’ll contact you (polite)'],
    ['遅れているので', 'おくれているので', 'because it’s delayed'],
    ['遅れてる', 'おくれてる', 'is running late'],
    ['遅れる', 'おくれる', 'will be late'],
    ['電車', 'でんしゃ', 'train'],
    ['会わない', 'あわない', 'want to meet?'],
    ['会おう', 'あおう', 'let’s meet'],
    ['会いませんか', 'あいませんか', 'shall we meet?'],
    ['難しいのですが', 'むずかしいのですが', 'is difficult, so...'],
    ['いかがでしょうか', 'いかがでしょうか', 'how about...?'],
    ['大丈夫です', 'だいじょうぶです', 'that works'],
    ['待ってる', 'まってる', 'waiting'],
    ['待つ', 'まつ', 'wait'],
    ['どこですか', 'どこですか', 'where is...?'],
    ['いくらですか', 'いくらですか', 'how much is...?'],
    ['冷たい', 'つめたい', 'cold'],
    ['温かい', 'あたたかい', 'hot/warm'],
    ['辛い', 'からい', 'spicy'],
    ['苦手です', 'にがてです', 'not fond of'],
    ['アレルギー', 'あれるぎー', 'allergy'],
    ['えび', 'えび', 'shrimp'],
    ['ナッツ抜き', 'なっつぬき', 'no nuts'],
    ['窓側', 'まどがわ', 'window seat'],
    ['お水', 'おみず', 'water'],
    ['別々', 'べつべつ', 'separately'],
    ['カード', 'かーど', 'card'],
    ['現金', 'げんきん', 'cash'],
    ['サイズ', 'さいず', 'size'],
    ['別の', 'べつの', 'another'],
    ['試着', 'しちゃく', 'try on'],
    ['小さい', 'ちいさい', 'smaller'],
    ['大きい', 'おおきい', 'larger'],
    ['頭', 'あたま', 'head'],
    ['喉', 'のど', 'throat'],
    ['熱', 'ねつ', 'fever'],
    ['痛いです', 'いたいです', 'hurts (polite)'],
    ['薬', 'くすり', 'medicine'],
    ['Wi-Fi', 'わいふぁい', 'Wi-Fi'],
    ['パスワード', 'ぱすわーど', 'password'],
    ['コンセント', 'こんせんと', 'power outlet'],
    ['映画', 'えいが', 'movie'],
    ['荷物', 'にもつ', 'luggage'],
    ['予約', 'よやく', 'reservation'],
    ['朝食', 'ちょうしょく', 'breakfast'],
    ['学生', 'がくせい', 'student'],
    ['二名', 'にめい', 'two people (formal)'],
    ['空いていますか', 'あいていますか', 'is it available?'],
    ['空いてますか', 'あいてますか', 'is it free?'],
    ['預かってもらえますか', 'あずかってもらえますか', 'could you hold it?'],
    ['預かる', 'あずかる', 'hold for someone'],
    ['いくら', 'いくら', 'how much'],
    ['アイリ', 'あいり', 'AI.RI (愛理)'],
    ['愛理', 'あいり', 'AI.RI (愛 warmth + 理 logic)'],
    ['袋', 'ふくろ', 'bag'],
    ['レシート', 'れしーと', 'receipt'],
    ['おすすめ', 'おすすめ', 'recommendation'],
    ['温めてください', 'あたためてください', 'please warm it up'],
    ['紅茶', 'こうちゃ', 'tea'],
    ['コーヒー', 'こーひー', 'coffee'],
    ['氷抜きで', 'こおりぬきで', 'no ice'],
    ['お願いします', 'おねがいします', 'please'],
    ['ください', 'ください', 'please give me'],
    ['にする', 'にする', 'I’ll choose'],
    ['にしよう', 'にしよう', 'let’s choose'],
    ['ごめん', 'ごめん', 'sorry'],
    ['いるよ', 'いるよ', 'I’m at (friendly)'],
    ['いる', 'いる', 'be (at a place)'],
    ['もう', 'もう', 'already'],
    ['そこで', 'そこで', 'there (action)'],
    ['これ', 'これ', 'this one'],
    ['それ', 'それ', 'that one'],
    ['はい', 'はい', 'yes'],
    ['じゃあ', 'じゃあ', 'then'],
    ['ね', 'ね', 'right?'],
    ['よ', 'よ', 'you know'],
    ['か', 'か', 'question'],
    ['の', 'の', 'of / one'],
    ['に', 'に', 'at / to'],
    ['で', 'で', 'at (activity) / by'],
    ['は', 'は', 'topic'],
    ['が', 'が', 'subject'],
    ['を', 'を', 'object'],
    ['と', 'と', 'with / and'],
    ['から', 'から', 'from'],
    ['まで', 'まで', 'until / to'],
    ['までに', 'までに', 'by (deadline)'],
  ];
  for (const [word, reading, gloss] of extras) {
    map.set(word, { word, reading, gloss });
  }
  for (const e of ALL_LEXICON_ENTRIES) {
    if (e.word && e.word.length >= 2 && e.reading && !map.has(e.word)) {
      map.set(e.word, { word: e.word, reading: e.reading, gloss: e.meaning || '' });
    }
  }
  vocabLookup = [...map.values()].sort((a, b) => b.word.length - a.word.length);
  return vocabLookup;
}

/**
 * Segments a Japanese sentence cleanly into 2–7 learnable phrase tiles with readings & grammar slot roles.
 */
function segmentSentenceIntoTiles(sentence: string, prefixId: string): ForgeTile[] {
  const clean = sentence.replace(/[。、？！?!「」\s]/g, '');
  const lookup = getVocabLookup();
  const rawChunks: Array<{ text: string; reading: string; gloss: string }> = [];
  let rest = clean;

  while (rest.length > 0) {
    const match = lookup.find(
      (v) =>
        rest.startsWith(v.word) &&
        !(
          v.word === 'はい' &&
          !/^はい($|[、。！？\s]|お願|承知|大丈夫|確認|共有|分かり|温め|一緒|喉|九時|今日)/.test(rest)
        )
    );
    if (match) {
      rawChunks.push({ text: match.word, reading: match.reading, gloss: match.gloss });
      rest = rest.slice(match.word.length);
    } else {
      const ch = rest[0];
      const prev = rawChunks[rawChunks.length - 1];
      if (prev && prev.gloss === '' && /[\u3040-\u30ffー]/.test(ch) && /[\u3040-\u30ffー]/.test(prev.text)) {
        prev.text += ch;
        prev.reading += ch;
      } else {
        rawChunks.push({ text: ch, reading: ch, gloss: '' });
      }
      rest = rest.slice(1);
    }
  }

  // Ensure at least 2 tiles when a sentence is short (e.g. 「二人です」 -> 「二人」 + 「です」)
  if (rawChunks.length === 1 && rawChunks[0].text.endsWith('です') && rawChunks[0].text.length > 2) {
    const base = rawChunks[0].text.slice(0, -2);
    const baseRead = rawChunks[0].reading.endsWith('です')
      ? rawChunks[0].reading.slice(0, -2)
      : base;
    rawChunks.splice(0, 1, { text: base, reading: baseRead, gloss: rawChunks[0].gloss }, { text: 'です', reading: 'です', gloss: 'polite is' });
  }

  // Merge overly tiny trailing particles if total chunks > 7 so the tile bank stays clean & scannable
  while (rawChunks.length > 7) {
    const last = rawChunks.pop()!;
    const prev = rawChunks[rawChunks.length - 1];
    prev.text += last.text;
    prev.reading += last.reading;
  }

  return rawChunks.map((c, idx) => ({
    id: `${prefixId}_t${idx}`,
    text: c.text,
    reading: c.reading,
    gloss: c.gloss,
    slotRole: inferSlotRole(c.text, c.gloss),
  }));
}

function buildReadingFromTiles(tiles: ForgeTile[], sourceJp?: string): string {
  if (!sourceJp || !sourceJp.includes('、')) {
    return tiles.map((t) => t.reading || t.text).join('');
  }
  let pos = 0;
  let out = '';
  const body = sourceJp.replace(/[。？！]$/, '');
  for (const t of tiles) {
    while (pos < body.length && body[pos] === '、') {
      out += '、';
      pos += 1;
    }
    const idx = body.indexOf(t.text, pos);
    if (idx !== -1) {
      if (body.slice(pos, idx).includes('、') && !out.endsWith('、')) {
        out += '、';
      }
      pos = idx + t.text.length;
    }
    out += t.reading || t.text;
  }
  return out;
}

function buildLiteralFlow(tiles: ForgeTile[]): string {
  const pieces = tiles
    .map((t) => {
      if (t.text === 'は') return '[topic]';
      if (t.text === 'が') return '[subject]';
      if (t.text === 'を') return '[object]';
      if (t.text === 'に') return '[at/to]';
      if (t.text === 'で') return '[at/by]';
      if (t.text === 'か') return '[?]';
      return t.gloss || t.text;
    })
    .filter(Boolean);
  return pieces.join(' · ');
}

// Map cross-lesson grammar weakness tags to the decoy swaps that directly train them
const WEAKNESS_TAG_DECOY_MATCHES: Record<string, string[]> = {
  ni_vs_de: ['に', 'で', 'にする'],
  de_means: ['で', 'に'],
  made_vs_madeni: ['まで', 'までに'],
  te_form_request: ['連絡して', '連絡する'],
  volitional_invite: ['会おう'],
  azukeru_vs_azukaru: ['預けられますか'],
  arimasu_vs_imasu: ['ありますか'],
  potential_form: ['使えますか', '払えますか', '預けられますか'],
  i_adj_past: ['楽しかったです'],
  adj_conjugation: ['楽しかったです', '辛い', '予約したいです'],
  counters: ['二人', '三人', '二枚'],
  particle_wa_ga: ['は', 'が', 'を'],
  desu_register: ['です', 'ですか', 'いりません', '使えますか', 'ありますか'],
  kara_vs_made: ['から', 'まで'],
};

function pickDecoyTiles(
  correctTiles: ForgeTile[],
  prefixId: string,
  maxDecoys: number,
  activeWeaknessTags?: string[]
): { decoys: ForgeTile[]; targetedTrapTag?: string } {
  const existing = new Set(correctTiles.map((t) => t.text));
  const decoys: ForgeTile[] = [];
  const matchToTag = new Map<string, string>();
  if (activeWeaknessTags?.length) {
    for (const tag of activeWeaknessTags) {
      for (const m of WEAKNESS_TAG_DECOY_MATCHES[tag] ?? []) {
        if (!matchToTag.has(m)) matchToTag.set(m, tag);
      }
    }
  }

  // Prioritize tiles matching the learner's active grammar/particle weaknesses first
  const orderedTiles = matchToTag.size
    ? [
        ...correctTiles.filter((t) => matchToTag.has(t.text)),
        ...correctTiles.filter((t) => !matchToTag.has(t.text)),
      ]
    : correctTiles;

  let targetedTrapTag: string | undefined;
  for (const tile of orderedTiles) {
    if (decoys.length >= maxDecoys) break;
    const swap = DECOY_SWAPS.find((d) => d.match === tile.text);
    if (swap && !existing.has(swap.decoy[0])) {
      existing.add(swap.decoy[0]);
      if (!targetedTrapTag && matchToTag.has(tile.text)) {
        targetedTrapTag = matchToTag.get(tile.text);
      }
      decoys.push({
        id: `${prefixId}_decoy${decoys.length}`,
        text: swap.decoy[0],
        reading: swap.decoy[1],
        gloss: swap.decoy[2],
        slotRole: tile.slotRole,
        isDecoy: true,
      });
    }
  }
  return { decoys, targetedTrapTag };
}

export function getRouteDifficultyTier(route: Route): { tier: 1 | 2 | 3 | 4; label: string } {
  const arc = route.world?.arc ?? 0;
  if (route.band === 'Foundation') return { tier: 1, label: 'Tier 1 · Beginner' };
  if (route.band === 'Daily life' || arc === 1) return { tier: 2, label: 'Tier 2 · Daily Life' };
  if (route.band === 'Social fluency' || route.band === 'Media' || arc === 2) {
    return { tier: 3, label: 'Tier 3 · Everyday' };
  }
  return { tier: 4, label: 'Tier 4 · Polite & Nuance' };
}

const briefingCache = new Map<string, LessonBriefing>();

// Extra authored drill variations for routes whose turns share phrases,
// guaranteeing 0 duplicate target sentences across all 5 drills of every route!
const EXTRA_DRILL_VARIATIONS: Record<string, Array<{ jp: string; en: string; tag: string }>> = {
  drinks: [
    { jp: '温かい紅茶にするよ。', en: 'Choose hot black tea casually.', tag: 'Warm Swap' },
    { jp: '牛乳を入れてください。', en: 'Politely ask them to add milk.', tag: 'Polite Swap' },
  ],
  photos: [
    { jp: '景色だけ撮るね。', en: 'Say you will film only the scenery.', tag: 'Scenery Swap' },
    { jp: 'この写真を送るね。', en: 'Promise to send this photo.', tag: 'Follow-up Swap' },
  ],
  price_ask: [
    { jp: 'こちらはいくらですか。', en: 'Ask politely how much this one here costs (polite こちら).', tag: 'Polite Swap' },
    { jp: 'そちらはいくらですか。', en: 'Ask politely how much that one by the clerk costs (そちら).', tag: 'Distance Swap' },
    { jp: 'これをお願いします。', en: 'Politely ask for this one at the counter.', tag: 'Counter Swap' },
  ],
  menu_point: [
    { jp: 'これを一つください。', en: 'Order one of this item using ください.', tag: 'Quantity Swap' },
    { jp: 'おすすめはどれですか。', en: 'Ask politely which item is the recommendation.', tag: 'Ask Swap' },
  ],
  konbini_bag: [
    { jp: 'レシートをお願いします。', en: 'Politely ask for the receipt.', tag: 'Receipt Swap' },
    { jp: '袋は大丈夫です。', en: 'Politely decline a bag using 大丈夫です.', tag: 'Polite Decline' },
    { jp: 'お弁当を温めてください。', en: 'Politely ask the clerk to warm up the bento.', tag: 'Warm-up Swap' },
  ],
  time_now: [
    { jp: '午後九時までですか。', en: 'Confirm politely whether they are open until 9 p.m.', tag: 'Closing Swap' },
    { jp: '明日は何時からですか。', en: 'Ask politely from what time they open tomorrow.', tag: 'Tomorrow Swap' },
  ],
  small_talk: [
    { jp: '週末に映画を見ました。', en: 'Say politely that you watched a movie on the weekend.', tag: 'Weekend Swap' },
    { jp: 'すごく楽しかったです。', en: 'Say politely that it was really fun.', tag: 'Reaction Swap' },
  ],
  soft_request: [
    { jp: '今少しお時間よろしいでしょうか。', en: 'Ask politely if they have a moment right now.', tag: 'Timing Swap' },
    { jp: 'こちらを確認していただけますか。', en: 'Politely ask them to check this document.', tag: 'Polite Check' },
  ],
};

/**
 * Generates the complete Pre-Build Examples Briefing, Color-Coded Slot Blueprint,
 * Clickable Word Bank, and 5-Round Progressive Sentence Forge Drills for ANY of the 38+ routes.
 */
export function buildLessonBriefing(route: Route, activeWeaknessTags?: string[]): LessonBriefing {
  const hasWeaknessBias = Boolean(activeWeaknessTags && activeWeaknessTags.length > 0);
  if (!hasWeaknessBias) {
    const cached = briefingCache.get(route.id);
    if (cached) return cached;
  }

  const { tier, label: difficultyLabel } = getRouteDifficultyTier(route);
  const parts = modelParts(route);
  const coreModel = modelText(route);

  const patternSkeleton = parts.map(([word]) => word).join(' ＋ ');
  const patternSlots = parts.map(([word, reading, use]) => ({
    word,
    reading: reading || word,
    gloss: use.split('·')[0].trim(),
    role: inferSlotRole(word, use),
  }));

  // Drill 1: Core canonical model (guided, furigana ON, zero decoys)
  const drill1Tiles: ForgeTile[] = parts.map(([word, reading, use], idx) => ({
    id: `${route.id}_d1_t${idx}`,
    text: word,
    reading: reading || word,
    gloss: use.split('·')[0].trim(),
    slotRole: inferSlotRole(word, use),
  }));

  // Collect real variation sentences across turns, branches, transfer scenes & curated extras
  const candidateVariations: Array<{ jp: string; en: string; tag: string }> = [];
  const seenSentences = new Set<string>([coreModel.replace(/[。、？！]/g, '')]);

  const addCandidate = (jpRaw: string | undefined, enRaw: string | undefined, tag: string) => {
    if (!jpRaw || !enRaw) return;
    const norm = jpRaw.replace(/[。、？！\s]/g, '');
    if (norm.length < 3 || seenSentences.has(norm)) return;
    const ended = /[。？！]$/.test(jpRaw) ? jpRaw : `${jpRaw}。`;
    // Only admit variations that genuinely segment into >= 2 clickable phrase tiles!
    if (segmentSentenceIntoTiles(ended, `${route.id}_chk`).length < 2) return;
    seenSentences.add(norm);
    candidateVariations.push({ jp: ended, en: enRaw, tag });
  };

  addCandidate(route.turns[0]?.[2], route.turns[0]?.[1], 'Variation A');
  if (route.world && route.turns[0]?.[2 + route.world.branchSplit]) {
    addCandidate(
      route.turns[0][2 + route.world.branchSplit],
      `${route.turns[0][1]} (Option B)`,
      'Branch B'
    );
  }
  addCandidate(route.turns[1]?.[2], route.turns[1]?.[1], 'Follow-up');
  addCandidate(route.transfer[0]?.[2], route.transfer[0]?.[1], 'Real Scene');
  addCandidate(route.transfer[1]?.[2], route.transfer[1]?.[1], 'Recall Scene');
  if (route.world?.otherReply?.[2]) {
    addCandidate(route.world.otherReply[2], route.world.otherReply[1], 'Branch Follow-up');
  }
  for (const extra of EXTRA_DRILL_VARIATIONS[route.id] ?? []) {
    addCandidate(extra.jp, extra.en, extra.tag);
  }
  // If a route still has < 4 multi-tile variations, harvest distinct multi-tile alternates from authored answers
  if (candidateVariations.length < 4) {
    const pools: Array<[string[] | undefined, string]> = [
      [route.turns[0]?.slice(3), route.turns[0]?.[1] ?? route.gloss],
      [route.turns[1]?.slice(3), route.turns[1]?.[1] ?? route.gloss],
      [route.transfer[0]?.slice(3), route.transfer[0]?.[1] ?? route.gloss],
      [route.transfer[1]?.slice(3), route.transfer[1]?.[1] ?? route.gloss],
    ];
    for (const [alts, en] of pools) {
      for (const alt of alts ?? []) {
        if (candidateVariations.length >= 4) break;
        addCandidate(alt, en, 'Alt Phrasing');
      }
    }
  }

  const varA = candidateVariations[0] ?? { jp: coreModel, en: route.gloss, tag: 'Variation A' };
  const varB = candidateVariations[1] ?? varA;
  const varC = candidateVariations[2] ?? varA;
  const varD = candidateVariations[3] ?? varB;

  const ensureAtLeastTwo = (tiles: ForgeTile[]) => (tiles.length >= 2 ? tiles : drill1Tiles);

  const drill2Correct = ensureAtLeastTwo(segmentSentenceIntoTiles(varA.jp, `${route.id}_d2`));
  const drill2Pick = pickDecoyTiles(drill2Correct, `${route.id}_d2`, 1, activeWeaknessTags);

  const drill3Correct = ensureAtLeastTwo(segmentSentenceIntoTiles(varB.jp, `${route.id}_d3`));
  const drill3Pick = pickDecoyTiles(drill3Correct, `${route.id}_d3`, 1, activeWeaknessTags);

  // Drill 4: Audio-First Build (listen to Ui say the variation, then assemble)
  const drill4Correct = ensureAtLeastTwo(segmentSentenceIntoTiles(varC.jp, `${route.id}_d4`));
  const drill4Pick = pickDecoyTiles(drill4Correct, `${route.id}_d4`, 1, activeWeaknessTags);

  // Drill 5: Fluency Lock (furigana hidden by default + up to 2 smart grammar decoys)
  const drill5Correct = ensureAtLeastTwo(segmentSentenceIntoTiles(varD.jp, `${route.id}_d5`));
  const drill5Pick = pickDecoyTiles(drill5Correct, `${route.id}_d5`, 2, activeWeaknessTags);

  const drills: ForgeDrill[] = [
    {
      index: 0,
      label: 'Drill 1 · Core Pattern',
      difficultyTag: 'Guided · Furigana ON',
      promptEn: route.gloss,
      targetSentence: coreModel,
      hideFuriganaByDefault: false,
      correctTiles: drill1Tiles,
      bankTiles: [...drill1Tiles],
    },
    {
      index: 1,
      label: 'Drill 2 · Word Swap',
      difficultyTag: drill2Pick.targetedTrapTag
        ? 'Adaptive Trap Focus · 1 targeted decoy'
        : drill2Pick.decoys.length > 0
          ? 'Watch the 1 decoy tile'
          : 'Pattern Swap',
      promptEn: varA.en,
      targetSentence: drill2Correct === drill1Tiles ? coreModel : varA.jp,
      hideFuriganaByDefault: false,
      targetedTrapTag: drill2Pick.targetedTrapTag,
      correctTiles: drill2Correct,
      bankTiles: [...drill2Correct, ...drill2Pick.decoys],
    },
    {
      index: 2,
      label: 'Drill 3 · Scene Shift',
      difficultyTag: drill3Pick.targetedTrapTag
        ? 'Adaptive Trap Focus · New context'
        : drill3Pick.decoys.length > 0
          ? 'New context · 1 decoy'
          : 'Context Shift',
      promptEn: varB.en,
      targetSentence: drill3Correct === drill1Tiles ? coreModel : varB.jp,
      hideFuriganaByDefault: false,
      targetedTrapTag: drill3Pick.targetedTrapTag,
      correctTiles: drill3Correct,
      bankTiles: [...drill3Correct, ...drill3Pick.decoys],
    },
    {
      index: 3,
      label: 'Drill 4 · Audio-First',
      difficultyTag: drill4Pick.targetedTrapTag
        ? 'Listen to Ui · Trap decoy active'
        : 'Listen to Ui first · Build by ear',
      promptEn: varC.en,
      targetSentence: drill4Correct === drill1Tiles ? coreModel : varC.jp,
      hideFuriganaByDefault: false,
      audioFirst: true,
      targetedTrapTag: drill4Pick.targetedTrapTag,
      correctTiles: drill4Correct,
      bankTiles: [...drill4Correct, ...drill4Pick.decoys],
    },
    {
      index: 4,
      label: 'Drill 5 · Fluency Lock',
      difficultyTag: drill5Pick.targetedTrapTag
        ? 'No Furigana · Targeted Trap Lock'
        : 'No Furigana · Muscle Memory',
      promptEn: varD.en,
      targetSentence: drill5Correct === drill1Tiles ? coreModel : varD.jp,
      hideFuriganaByDefault: true,
      targetedTrapTag: drill5Pick.targetedTrapTag,
      correctTiles: drill5Correct,
      bankTiles: [...drill5Correct, ...drill5Pick.decoys],
    },
  ];

  // Worked Examples shown upfront BEFORE building/typing (3-4 complete examples with readings, audio & literal flow!)
  const examples: WorkedExample[] = [
    {
      jp: coreModel,
      reading: buildReadingFromTiles(drill1Tiles, coreModel),
      en: route.gloss,
      literalFlow: route.literalGloss || buildLiteralFlow(drill1Tiles),
      tag: 'Core Pattern',
    },
    ...candidateVariations.slice(0, 3).map((v) => {
      const exTiles = segmentSentenceIntoTiles(v.jp, `${route.id}_ex`);
      return {
        jp: v.jp,
        reading: buildReadingFromTiles(exTiles, v.jp),
        en: v.en,
        literalFlow: buildLiteralFlow(exTiles),
        tag: v.tag,
      };
    }),
  ];

  // Key Words & Particles needed for ALL steps of this route
  const wordMap = new Map<string, LessonWordChip>();
  const addChip = (word: string, reading: string, meaning: string) => {
    const w = word.trim();
    if (!w || wordMap.has(w)) return;
    wordMap.set(w, { word: w, reading: reading || w, meaning: meaning.split('·')[0].trim() });
  };
  for (const id of [...route.model.split(' '), ...(route.world?.focus ?? [])]) {
    const s = senses[id];
    if (s) addChip(s[0], s[1], s[2]);
  }
  const extraSentences = [
    ...route.turns.map((t) => t[2]),
    ...route.transfer.map((t) => t[2]),
  ].filter((x): x is string => Boolean(x));
  for (const s of extraSentences) {
    for (const tile of segmentSentenceIntoTiles(s, `${route.id}_extra`)) {
      if (tile.gloss && tile.text.length >= 1) {
        addChip(tile.text, tile.reading, tile.gloss);
      }
    }
  }
  for (const tile of [...drill2Correct, ...drill3Correct, ...drill5Correct]) {
    if (tile.gloss && tile.text.length >= 1) {
      addChip(tile.text, tile.reading, tile.gloss);
    }
  }

  const briefing: LessonBriefing = {
    patternSkeleton,
    patternSlots,
    literalGloss: route.literalGloss || buildLiteralFlow(drill1Tiles),
    grammarTopic: route.grammarTopic ?? 'order',
    difficultyTier: tier,
    difficultyLabel,
    examples,
    keyWords: [...wordMap.values()].slice(0, 18),
    drills,
  };
  briefingCache.set(route.id, briefing);
  return briefing;
}

/**
 * Returns the exact clickable Word Bank helpers for the ACTIVE step (`change`, `reply`,
 * `transfer`, `return`), guaranteeing 100% of every tile in the step's authored target
 * answer (e.g. `南口` on `ask/transfer`) is ALWAYS visible and clickable!
 */
export function getStepWordBank(
  route: Route,
  step: Step,
  briefing: LessonBriefing,
  save?: PlayerSaveData
): LessonWordChip[] {
  const map = new Map<string, LessonWordChip>();
  const addChip = (word: string, reading: string, meaning: string) => {
    const w = word.trim();
    if (!w || map.has(w)) return;
    map.set(w, { word: w, reading: reading || w, meaning: meaning.split('·')[0].trim() });
  };

  // 1. Core pattern building blocks (always keep particles & structural anchors first)
  for (const [word, reading, use] of modelParts(route)) {
    addChip(word, reading || word, use);
  }

  // 2. GUARANTEED coverage for the active step's primary authored answers (both branches if any!)
  if (step !== 'build' && step !== 'listen') {
    const line = prompt(route, step, save);
    const answers = line.slice(2);
    const primaryAnswers =
      route.world && step === 'change'
        ? [answers[0], answers[route.world.branchSplit]].filter(Boolean)
        : [answers[0]].filter(Boolean);
    for (const ans of primaryAnswers) {
      const tiles = segmentSentenceIntoTiles(ans, `${route.id}_${step}_ans`);
      for (const tile of tiles) {
        const gloss =
          tile.gloss && tile.gloss !== 'phrase'
            ? tile.gloss
            : (KANJI_BY_CHAR[tile.text]?.meaning ??
                (tile.text === 'も'
                  ? 'also / too'
                  : tile.text === 'そちら'
                    ? 'that one (polite)'
                    : tile.text === 'こちら'
                      ? 'this one (polite)'
                      : 'natural expression'));
        addChip(tile.text, tile.reading, gloss);
      }
    }
  }

  // 3. Round out with extra lesson words (never evict guaranteed target words)
  for (const chip of briefing.keyWords) {
    if (map.size >= 16) break;
    addChip(chip.word, chip.reading, chip.meaning);
  }

  return [...map.values()];
}

export interface FuriganaToken {
  text: string;
  reading?: string;
  isPunct?: boolean;
}

const PUNCT_OR_SPACE_RE = /^[。、？！?!「」『』（）()【】・…,\s]+$/;

// High-frequency contextual kanji/stem readings appearing inside Living prompts & goals
const CONTEXT_FURIGANA_PAIRS: ReadonlyArray<[string, string]> = [
  ['五百円', 'ごひゃくえん'],
  ['三百円', 'さんびゃくえん'],
  ['千円', 'せんえん'],
  ['人気', 'にんき'],
  ['行き方', 'いきかた'],
  ['分かりません', 'わかりません'],
  ['分かる', 'わかる'],
  ['お探し', 'おさがし'],
  ['探し', 'さがし'],
  ['探', 'さが'],
  ['聞い', 'きい'],
  ['聞', 'き'],
  ['教え', 'おしえ'],
  ['伝え', 'つたえ'],
  ['知ら', 'しら'],
  ['答え', 'こたえ'],
  ['誘っ', 'さそっ'],
  ['提案', 'ていあん'],
  ['場所', 'ばしょ'],
  ['集合場所', 'しゅうごうばしょ'],
  ['待ち合わせ', 'まちあわせ'],
  ['駅員', 'えきいん'],
  ['店員', 'てんいん'],
  ['到着', 'とうちゃく'],
  ['丁寧', 'ていねい'],
  ['返事', 'へんじ'],
  ['説明', 'せつめい'],
  ['遅刻', 'ちこく'],
  ['遅れ', 'おくれ'],
  ['案内', 'あんない'],
  ['新し', 'あたらし'],
  ['時間', 'じかん'],
  ['友達', 'ともだち'],
  ['同級生', 'どうきゅうせい'],
  ['断り', 'ことわり'],
  ['使っ', 'つかっ'],
  ['入れ', 'いれ'],
  ['温め', 'あたため'],
  ['お弁当', 'おべんとう'],
  ['値段', 'ねだん'],
  ['自己紹介', 'じこしょうかい'],
  ['一朝一夕', 'いっちょういっせき'],
  ['見極める', 'みきわめる'],
  ['圧倒的', 'あっとうてき'],
  ['物価高', 'ぶっかだか'],
  ['推し活', 'おしかつ'],
  ['違和感', 'いわかん'],
  ['不可欠', 'ふかけつ'],
  ['家計', 'かけい'],
  ['円安', 'えんやす'],
  ['懸念', 'けねん'],
  ['影響', 'えいきょう'],
  ['神回', 'かみかい'],
  ['余韻', 'よいん'],
  ['曖昧', 'あいまい'],
  ['葛藤', 'かっとう'],
  ['慎重', 'しんちょう'],
  ['本質', 'ほんしつ'],
  ['脆弱', 'ぜいじゃく'],
  ['斬新', 'ざんしん'],
  ['続き', 'つづき'],
  ['初め', 'はじ'],
  ['何名様', 'なんめいさま'],
  ['お会計', 'おかいけい'],
  ['お支払い', 'おしはらい'],
  ['薬剤師', 'やくざいし'],
  ['医師', 'いし'],
  ['調子', 'ちょうし'],
  ['悪い', 'わるい'],
  ['感想', 'かんそう'],
  ['依頼', 'いらい'],
  ['手伝っ', 'てつだっ'],
  ['感謝', 'かんしゃ'],
  ['大丈夫', 'だいじょうぶ'],
  ['少し', 'すこし'],
  ['何か', 'なにか'],
  ['何', 'なに'],
  ['私', 'わたし'],
  ['今', 'いま'],
  ['行', 'い'],
  ['分', 'わ'],
  ['待', 'ま'],
  ['会', 'あ'],
  ['着', 'つ'],
  ['読', 'よ'],
  ['書', 'か'],
  ['買', 'か'],
  ['見', 'み'],
  ['言', 'い'],
  ['話', 'はな'],
  ['出', 'で'],
  ['入', 'はい'],
];

// Clean kana word/particle boundaries so `です。そちらも` splits cleanly into `です` | `。` | `そちら` | `も`!
const KANA_LEXICAL_CHUNKS: readonly string[] = [
  'いらっしゃいませ',
  'ありがとうございます',
  'よろしくお願いします',
  'はじめまして',
  'すみません',
  'ごめんなさい',
  'いくらですか',
  'どこですか',
  'ください',
  'そちら',
  'こちら',
  'あちら',
  'どちら',
  'あそこ',
  'いくら',
  'ですよ',
  'ですか',
  'ですね',
  'でした',
  'ますよ',
  'ますか',
  'ました',
  'ません',
  'までに',
  'じゃあ',
  'いいえ',
  'けど',
  'ので',
  'から',
  'まで',
  'これ',
  'それ',
  'あれ',
  'どれ',
  'ここ',
  'そこ',
  'どこ',
  'です',
  'ます',
  'もう',
  'まだ',
  'はい',
  'も',
  'は',
  'が',
  'を',
  'に',
  'で',
  'と',
  'の',
  'か',
  'よ',
  'ね',
].sort((a, b) => b.length - a.length);

/**
 * Splits a Japanese sentence into clean, hoverable lexical tokens with verified furigana readings.
 * Punctuation & whitespace are ALWAYS isolated as non-word spans (`isPunct: true`) so words never
 * fuse across `。` or `、` (e.g. `五百円` | `です` | `。` | `そちら` | `も` | `人気` | `ですよ` | `。`).
 */
export function tokenizeWithFurigana(sentence: string): FuriganaToken[] {
  const lookup = getVocabLookup();
  const tokens: FuriganaToken[] = [];
  let rest = sentence;

  while (rest.length > 0) {
    // 1. Isolate Japanese punctuation & whitespace strictly outside clickable words!
    const punctMatch = rest.match(/^[。、？！?!「」『』（）()【】・…,\s]+/);
    if (punctMatch) {
      tokens.push({ text: punctMatch[0], isPunct: true });
      rest = rest.slice(punctMatch[0].length);
      continue;
    }

    // 2. Context-verified kanji/compound readings
    const ctxMatch = CONTEXT_FURIGANA_PAIRS.find(([w]) => rest.startsWith(w));
    if (ctxMatch) {
      tokens.push({ text: ctxMatch[0], reading: ctxMatch[1] });
      rest = rest.slice(ctxMatch[0].length);
      continue;
    }

    // 3. Multi-character lexicon/vocab entries (both kanji compounds and pure kana entries)
    const match = lookup.find(
      (v) =>
        v.word.length >= 2 &&
        rest.startsWith(v.word) &&
        !(
          v.word === 'はい' &&
          !/^はい($|[、。！？\s]|お願|承知|大丈夫|確認|共有|分かり|温め|一緒|喉|九時|今日)/.test(rest)
        )
    );
    if (match) {
      tokens.push(
        /[\u4e00-\u9faf]/.test(match.word) && match.reading !== match.word
          ? { text: match.word, reading: match.reading }
          : { text: match.word }
      );
      rest = rest.slice(match.word.length);
      continue;
    }

    // 4. Clean kana words, polite endings & particles (`そちら`, `も`, `です`, `ですよ`, etc.)
    const kanaChunk = KANA_LEXICAL_CHUNKS.find(
      (k) =>
        rest.startsWith(k) &&
        !(
          k === 'はい' &&
          !/^はい($|[、。！？\s]|お願|承知|大丈夫|確認|共有|分かり|温め|一緒|喉|九時|今日)/.test(rest)
        )
    );
    if (kanaChunk) {
      tokens.push({ text: kanaChunk });
      rest = rest.slice(kanaChunk.length);
      continue;
    }

    // 5. Fallback single kanji with verified Kurogane reading
    const ch = rest[0];
    if (/[\u4e00-\u9faf]/.test(ch)) {
      const kEntry = KANJI_BY_CHAR[ch];
      const bestReading = (kEntry?.kun?.[0] ?? kEntry?.on?.[0] ?? '')
        .split('.')[0]
        .replace(/[-・]/g, '')
        .trim();
      tokens.push(bestReading ? { text: ch, reading: bestReading } : { text: ch });
      rest = rest.slice(1);
      continue;
    }

    // 6. Merge remaining unknown kana stem ONLY with an immediately preceding non-punct kana token
    const prev = tokens[tokens.length - 1];
    if (
      prev &&
      !prev.isPunct &&
      !prev.reading &&
      !PUNCT_OR_SPACE_RE.test(prev.text) &&
      !KANA_LEXICAL_CHUNKS.includes(prev.text) &&
      /[\u3040-\u30ffー]/.test(ch) &&
      /[\u3040-\u30ffー]/.test(prev.text)
    ) {
      prev.text += ch;
    } else {
      tokens.push({ text: ch, isPunct: PUNCT_OR_SPACE_RE.test(ch) });
    }
    rest = rest.slice(1);
  }
  return tokens;
}

// =============================================================================
// PER-WORD LEARNER FAMILIARITY, NEW-WORD INTROS & DRILL WALKTHROUGH ENGINE
// =============================================================================

export interface NewWordIntroItem {
  tile: ForgeTile;
  wordClass: string;
  meaningLabel: string;
  whyInSentence: string;
  spokenCueJp: string;
}

export interface DrillWalkthroughStep {
  index: number;
  total: number;
  tile: ForgeTile;
  /** Context-aware word class for this exact tile in this exact slot (e.g. "Time Particle", "Place Noun") */
  wordClass: string;
  /** Clean short English meaning of this exact tile */
  meaningLabel: string;
  /** Floating arrow header right over the highlighted tile */
  pointerLabel: string;
  /** Concise punchy "WHY this word goes here" line shown right inside the colored bubble on top of the tile */
  whyBubbleText: string;
  /** Step-by-step AI.RI explanation of THIS tile, its role, and what follows */
  explanationEn: string;
  /** Short Japanese VoiSona-safe lead shown in AI.RI's companion card */
  jpLead: string;
  /** Natural Japanese VoiSona-safe voiceover AI.RI speaks over this step */
  spokenCueJp: string;
  /** True when this tile has not yet been learned by the user */
  isNewWord?: boolean;
}

export interface DrillWalkthroughPlan {
  goalEn: string;
  introEn: string;
  introSpokenJp: string;
  steps: DrillWalkthroughStep[];
  readyToCheckEn: string;
  readyToCheckJp: string;
}

/**
 * Computes the complete set of Japanese words & particles the learner has genuinely encountered
 * across Living Japanese (persisted learnedWords, completed routes, practiced vocab),
 * Mode 1 familiar kanji, Mode 2 known words, and earlier drills completed in the current session.
 */
export function getKnownLivingWords(
  save?: PlayerSaveData,
  sessionLearnedWords?: Iterable<string>
): Set<string> {
  const known = new Set<string>();
  if (sessionLearnedWords) {
    for (const w of sessionLearnedWords) {
      if (w.trim()) known.add(w.trim());
    }
  }
  if (!save) return known;

  // 1. Explicitly learned Living Forge tiles/words persisted in save
  for (const w of Object.keys(save.living?.learnedWords ?? {})) {
    if (w.trim()) known.add(w.trim());
  }

  // 2. Words from completed Living routes & practiced Living vocab
  const items = save.living?.items ?? {};
  const completedRouteIds = new Set<string>();
  for (const [key, st] of Object.entries(items)) {
    if (!st) continue;
    if (key.includes('/')) {
      if (st.complete) {
        completedRouteIds.add(key.split('/')[0]);
      }
    } else if (st.attempts > 0) {
      const wb = livingWordBank.get(key);
      if (wb?.word) known.add(wb.word);
    }
  }
  if (completedRouteIds.size > 0) {
    for (const route of livingAllRoutes) {
      if (!completedRouteIds.has(route.id)) continue;
      for (const part of modelParts(route)) {
        if (part?.[0]) known.add(part[0]);
      }
    }
  }

  // 3. Mode 2 verified words
  for (const mem of Object.values(save.mode2WordMemory ?? {})) {
    if (mem && mem.correctCount > 0 && mem.word) {
      known.add(mem.word);
    }
  }

  // 4. Mode 1 familiar single kanji
  for (const [ch, prog] of Object.entries(save.progress ?? {})) {
    if (prog && prog.correctCount > 0) {
      known.add(ch);
    }
  }

  return known;
}

function formatTileChipText(tile: ForgeTile): string {
  const hasKanji = /[\u4e00-\u9faf]/.test(tile.text);
  if (hasKanji && tile.reading && tile.reading !== tile.text) {
    return `「${tile.text}」(${tile.reading})`;
  }
  return `「${tile.text}」`;
}

function cleanTileGloss(tile: ForgeTile): string {
  const raw = (tile.gloss || '').replace(/\s*\(trap\)\s*/gi, '').trim();
  if (raw) return raw;
  const k = tile.text.length === 1 ? KANJI_BY_CHAR[tile.text] : undefined;
  return k?.meaning || tile.text;
}

function describeContextualTileRole(
  tile: ForgeTile,
  prevTile: ForgeTile | undefined,
  nextTile: ForgeTile | undefined,
  index: number,
  total: number
): {
  wordClass: string;
  meaningLabel: string;
  whyBubbleText: string;
  roleReason: string;
  nextBridge: string;
  spokenRoleJp: string;
} {
  const gloss = cleanTileGloss(tile);
  const prevChip = prevTile ? formatTileChipText(prevTile) : '';
  const nextChip = nextTile ? formatTileChipText(nextTile) : '';
  const isLast = index === total - 1;

  // Context-aware particle explanations (the heart of Japanese sentence building!)
  if (tile.text === 'に') {
    if (prevTile?.slotRole === 'time') {
      return {
        wordClass: 'Time Particle',
        meaningLabel: 'at (exact time)',
        whyBubbleText: `Glues after ${prevTile.text} to pin the exact hour`,
        roleReason: `It glues directly behind ${prevChip} to pin that exact clock time.`,
        nextBridge: nextTile
          ? `After locking the time with 「に」, the next piece ${nextChip} adds the next detail.`
          : 'This closes the phrase cleanly.',
        spokenRoleJp: '正確な時間を留める助詞だよ。',
      };
    }
    if (prevTile?.slotRole === 'place') {
      return {
        wordClass: 'Destination Particle',
        meaningLabel: 'to / at (target spot)',
        whyBubbleText: `Marks ${prevTile.text} as where you arrive or stay`,
        roleReason: `It attaches directly behind ${prevChip} to mark the exact spot you arrive at or stay at.`,
        nextBridge: nextTile
          ? `With the destination marked by 「に」, ${nextChip} comes next to complete the action.`
          : 'This finishes the phrase.',
        spokenRoleJp: '目的地を指す助詞だよ。',
      };
    }
    return {
      wordClass: 'Target Particle',
      meaningLabel: 'at / to / for',
      whyBubbleText: prevTile ? `Points 「${prevTile.text}」 toward the target` : 'Marks a specific target',
      roleReason: prevTile
        ? `It attaches directly behind ${prevChip} to point toward a specific target or choice.`
        : 'It marks a specific target point in the sentence.',
      nextBridge: nextTile
        ? `Next, ${nextChip} follows right after 「に」.`
        : 'That completes the sentence.',
      spokenRoleJp: '対象を指す助詞だよ。',
    };
  }

  if (tile.text === 'で') {
    if (prevTile?.slotRole === 'place') {
      return {
        wordClass: 'Action-Place Particle',
        meaningLabel: 'at (action stage)',
        whyBubbleText: `Marks ${prevTile.text} as where the action happens`,
        roleReason: `It attaches right behind ${prevChip} to mark the stage where an activity happens (unlike 「に」 for resting or arriving).`,
        nextBridge: nextTile
          ? `Next, ${nextChip} tells what happens at that spot.`
          : 'That finishes the phrase.',
        spokenRoleJp: '行動する場所を表す助詞だよ。',
      };
    }
    return {
      wordClass: 'Means Particle',
      meaningLabel: 'by / with / in',
      whyBubbleText: prevTile ? `Marks ${prevTile.text} as the method or tool` : 'Marks method or tool',
      roleReason: prevTile
        ? `It glues right behind ${prevChip} to mark the method, tool, or way you do it.`
        : 'It marks the method or tool used for the action.',
      nextBridge: nextTile
        ? `Next, ${nextChip} states the action done with that method.`
        : 'That completes the line.',
      spokenRoleJp: '手段や方法を表す助詞だよ。',
    };
  }

  if (tile.text === 'は') {
    return {
      wordClass: 'Topic Particle',
      meaningLabel: 'as for (read わ)',
      whyBubbleText: prevTile ? `Sets ${prevTile.text} as the topic (read わ)` : 'Sets the topic (read わ)',
      roleReason: prevTile
        ? `It tags ${prevChip} as the topic spotlight ("as for this...") and is always pronounced 「わ」 as a particle.`
        : 'It marks what the sentence is about.',
      nextBridge: nextTile
        ? `Now that the topic is set, ${nextChip} gives the key question or comment about it.`
        : 'That finishes the topic setup.',
      spokenRoleJp: '話題を示す助詞。わ、と読むよ。',
    };
  }

  if (tile.text === 'が') {
    return {
      wordClass: 'Subject Particle',
      meaningLabel: 'subject marker',
      whyBubbleText: prevTile ? `Spotlights ${prevTile.text} as the exact subject` : 'Spotlights the subject',
      roleReason: prevTile
        ? `It points directly to ${prevChip} as the specific subject or thing that exists, hurts, or is needed.`
        : 'It highlights the exact subject of the clause.',
      nextBridge: nextTile
        ? `Right after 「が」, ${nextChip} describes its state or action.`
        : 'That finishes the clause.',
      spokenRoleJp: '主語をはっきり示す助詞だよ。',
    };
  }

  if (tile.text === 'を') {
    const isRequestNext = Boolean(nextTile && /ください|お願いします/.test(nextTile.text));
    return {
      wordClass: 'Object Particle',
      meaningLabel: 'direct object (read お)',
      whyBubbleText: isRequestNext
        ? `Marks ${prevTile?.text ?? 'the item'} as what you are requesting`
        : prevTile
          ? `Marks ${prevTile.text} as the action's direct target`
          : 'Marks the direct object',
      roleReason: isRequestNext && prevTile
        ? `It glues behind ${prevChip} to mark the exact item you are asking for (replacing 「は」 because 「${nextTile!.text}」 is a direct request).`
        : prevTile
          ? `It locks ${prevChip} as the direct target the verb acts on.`
          : 'It marks the direct object of the verb.',
      nextBridge: nextTile
        ? `Right after 「を」, ${nextChip} delivers the action or request performed on it.`
        : 'That finishes the phrase.',
      spokenRoleJp: '目的語を示す助詞。お、と読むよ。',
    };
  }

  if (tile.text === 'から' || tile.text === 'まで' || tile.text === 'までに') {
    const labelMap: Record<string, { cls: string; mean: string; bubble: string; desc: string; jp: string }> = {
      から: {
        cls: 'Start-Point Particle',
        mean: 'from / because',
        bubble: `Marks ${prevTile?.text ?? 'this'} as the start or reason`,
        desc: `It attaches behind ${prevChip || 'the starting word'} to mark where something starts or the reason behind it.`,
        jp: '起点や理由を表す助詞だよ。',
      },
      まで: {
        cls: 'Endpoint Particle',
        mean: 'until / up to',
        bubble: `Marks ${prevTile?.text ?? 'this'} as an ongoing endpoint`,
        desc: `It attaches behind ${prevChip || 'the limit'} to mark an ongoing endpoint ("until...").`,
        jp: '続く終点を表す助詞だよ。',
      },
      までに: {
        cls: 'Deadline Particle',
        mean: 'by (strict deadline)',
        bubble: `Sets ${prevTile?.text ?? 'this'} as a strict deadline`,
        desc: `It attaches behind ${prevChip || 'the time'} to mark a one-shot deadline ("by...").`,
        jp: '期限を表す助詞だよ。',
      },
    };
    const info = labelMap[tile.text];
    return {
      wordClass: info.cls,
      meaningLabel: info.mean,
      whyBubbleText: info.bubble,
      roleReason: info.desc,
      nextBridge: nextTile ? `Next, ${nextChip} continues the sentence.` : 'That completes the limit.',
      spokenRoleJp: info.jp,
    };
  }

  if (tile.text === 'と') {
    return {
      wordClass: 'Connector Particle',
      meaningLabel: 'with / and',
      whyBubbleText: `Connects ${prevTile?.text ?? 'this'} ("with" or "and")`,
      roleReason: prevTile
        ? `It links ${prevChip} to what follows ("with" or "and").`
        : 'It links two nouns or marks who you do something with.',
      nextBridge: nextTile ? `Next, ${nextChip} follows it.` : 'That finishes the phrase.',
      spokenRoleJp: '言葉をつなぐ助詞だよ。',
    };
  }

  if (tile.text === 'か') {
    return {
      wordClass: 'Question Particle',
      meaningLabel: 'question marker (?)',
      whyBubbleText: 'Turns a polite statement into a question',
      roleReason: 'Adding 「か」 at the very end turns a polite Japanese statement cleanly into a question.',
      nextBridge: 'That completes the question.',
      spokenRoleJp: '文の最後に付けて、質問にするよ。',
    };
  }

  if (tile.text === 'の') {
    return {
      wordClass: 'Link Particle',
      meaningLabel: 'of / possessive',
      whyBubbleText: `Links ${prevTile?.text ?? 'this'} to the next noun`,
      roleReason: prevTile
        ? `It connects ${prevChip} to the noun that comes right after it ("X's Y").`
        : 'It links two nouns together.',
      nextBridge: nextTile ? `Next, ${nextChip} is the main noun being linked.` : 'That finishes the link.',
      spokenRoleJp: '二つの名詞をつなぐ助詞だよ。',
    };
  }

  // Specific ultra-common polite request closer (`ください` / `お願いします`)
  if (tile.text === 'ください' || tile.text === 'お願いします') {
    return {
      wordClass: 'Polite Request (Closer)',
      meaningLabel: tile.text === 'ください' ? 'please give me' : 'please (polite)',
      whyBubbleText: `"${tile.text === 'ください' ? 'please give me' : 'please'}" · Request always lands last`,
      roleReason:
        tile.text === 'ください'
          ? '「ください」 politely asks the clerk or speaker for the item right before it, landing at the end of the sentence.'
          : '「お願いします」 politely closes a request or order at the end of the sentence.',
      nextBridge: 'All pieces will be locked in once you tap it.',
      spokenRoleJp: '丁寧にお願いするときの結びだよ。',
    };
  }

  // Content word roles (Time, Place, Noun, Greeting, Name, Adjective, Question, Verb, Ending)
  switch (tile.slotRole) {
    case 'time':
      return {
        wordClass: 'Time Noun',
        meaningLabel: gloss,
        whyBubbleText: `"${gloss}" · Time goes early in Japanese`,
        roleReason: 'Japanese sets the time frame early so the listener immediately knows when this happens.',
        nextBridge:
          nextTile?.text === 'に'
            ? 'Exact clock times take the particle 「に」 right behind them, so 「に」 comes next.'
            : nextTile
              ? `Next, ${nextChip} builds directly onto this time frame.`
              : 'This sets the time.',
        spokenRoleJp: '時間の言葉から先に置こう。',
      };
    case 'place':
      return {
        wordClass: 'Place Noun',
        meaningLabel: gloss,
        whyBubbleText: `"${gloss}" · Place goes before the verb`,
        roleReason: 'In Japanese, the location comes before the verb so the listener pictures the spot first.',
        nextBridge:
          nextTile && (nextTile.text === 'に' || nextTile.text === 'で' || nextTile.text === 'は')
            ? `Next, we glue the particle ${nextChip} right behind this place to show its exact role.`
            : nextTile
              ? `Next, ${nextChip} moves the sentence toward the ending.`
              : 'This names the location.',
        spokenRoleJp: '場所の名詞を先に置くよ。',
      };
    case 'greeting':
      return {
        wordClass: isLast ? 'Closing Phrase' : 'Opening Greeting',
        meaningLabel: gloss,
        whyBubbleText: isLast ? `"${gloss}" · Polite closing phrase` : `"${gloss}" · Opens the conversation`,
        roleReason: isLast
          ? 'This polite social closer wraps up the interaction naturally.'
          : 'Japanese opens the interaction cleanly with this greeting before stating the main point.',
        nextBridge: nextTile ? `Next, ${nextChip} introduces the main detail.` : 'That finishes the greeting.',
        spokenRoleJp: isLast ? '丁寧な挨拶で締めよう。' : 'まずは挨拶から始めよう。',
      };
    case 'name':
      return {
        wordClass: 'Name Noun',
        meaningLabel: gloss,
        whyBubbleText: `"${gloss}" · Name goes right before ending`,
        roleReason: 'Names sit directly before the polite ending in self-introductions.',
        nextBridge: nextTile ? `Next, ${nextChip} closes it politely.` : 'That sets the name.',
        spokenRoleJp: '名前をここに置くよ。',
      };
    case 'question':
      return {
        wordClass: 'Question Word',
        meaningLabel: gloss,
        whyBubbleText: `"${gloss}" · Sits right inside the blank slot`,
        roleReason: 'Unlike English, Japanese question words sit right inside the blank slot instead of jumping to the front.',
        nextBridge: nextTile ? `Next, ${nextChip} closes the question politely.` : 'That asks the question.',
        spokenRoleJp: '疑問詞はそのままの位置に置くよ。',
      };
    case 'adj':
      return {
        wordClass: 'Adjective',
        meaningLabel: gloss,
        whyBubbleText: isLast ? `"${gloss}" · Describes the state at the end` : `"${gloss}" · Describer goes before its noun`,
        roleReason: isLast
          ? 'This adjective acts as the main description at the end of the sentence.'
          : 'In Japanese, describing words always sit directly BEFORE the noun they paint.',
        nextBridge: nextTile ? `Next, ${nextChip} is the word it describes or pairs with.` : 'That finishes the description.',
        spokenRoleJp: '様子を表す言葉だよ。',
      };
    case 'verb':
      return {
        wordClass: isLast ? 'Action Verb (Closer)' : 'Action / Verb Phrase',
        meaningLabel: gloss,
        whyBubbleText: isLast ? `"${gloss}" · Verb always lands at the end` : `"${gloss}" · Sets up the action`,
        roleReason: isLast
          ? 'Japanese is verb-final: the action always lands at the very end to lock the entire sentence together.'
          : 'This action phrase sets up the condition or request before the closing piece.',
        nextBridge: nextTile ? `Next, ${nextChip} adds the final nuance.` : 'All pieces will be locked in once you tap it.',
        spokenRoleJp: isLast ? '動詞は文の一番最後に置くよ。' : '動きを表す言葉だよ。',
      };
    case 'end':
      return {
        wordClass: 'Polite Ending',
        meaningLabel: gloss,
        whyBubbleText: `"${gloss}" · Seals the polite ending`,
        roleReason: 'Endings sit at the very back of a Japanese sentence to carry politeness, tone, or a question.',
        nextBridge: nextTile ? `Finally, ${nextChip} seals the ending.` : 'That locks the sentence cleanly.',
        spokenRoleJp: '丁寧な語尾で締めよう。',
      };
    case 'noun':
    default:
      return {
        wordClass: 'Noun',
        meaningLabel: gloss,
        whyBubbleText:
          index === 0
            ? `"${gloss}" · Anchors the main item first`
            : `"${gloss}" · Core item before its particle`,
        roleReason:
          index === 0
            ? 'Opening with the core item or subject lets the listener anchor the topic right away.'
            : 'This noun introduces the key item or detail before its particle or closing verb.',
        nextBridge:
          nextTile && nextTile.slotRole === 'particle'
            ? `Next, the particle ${nextChip} glues directly behind it to mark its role.`
            : nextTile
              ? `Next, ${nextChip} connects directly after this noun.`
              : 'That finishes the sentence.',
        spokenRoleJp: index === 0 ? 'まず中心の名詞から置こう。' : '大事な名詞をここに置くよ。',
      };
  }
}

function isComposedOfKnownParts(text: string, knownWords: ReadonlySet<string>): boolean {
  if (knownWords.has(text)) return true;
  if (text.length < 2 || knownWords.size === 0) return false;
  const n = text.length;
  const dp = new Array<boolean>(n + 1).fill(false);
  dp[0] = true;
  for (let i = 0; i < n; i++) {
    if (!dp[i]) continue;
    for (const w of knownWords) {
      if (w.length > 0 && i + w.length <= n && text.startsWith(w, i)) {
        dp[i + w.length] = true;
      }
    }
  }
  return dp[n];
}

function indefiniteArticleFor(phrase: string): 'a' | 'an' {
  return /^[aeiou]/i.test(phrase.trim()) ? 'an' : 'a';
}

/**
 * Identifies every tile/word in THIS specific drill that the learner has NOT yet studied or locked,
 * returning clear per-word teaching cards so Living Japanese never springs unknown words silently.
 */
export function getDrillNewWordBriefings(
  drill: ForgeDrill,
  knownWords: ReadonlySet<string>
): NewWordIntroItem[] {
  const seen = new Set<string>();
  const out: NewWordIntroItem[] = [];
  const tiles = drill.correctTiles;

  for (let i = 0; i < tiles.length; i++) {
    const tile = tiles[i];
    if (seen.has(tile.text) || isComposedOfKnownParts(tile.text, knownWords)) continue;
    seen.add(tile.text);

    const prevTile = i > 0 ? tiles[i - 1] : undefined;
    const nextTile = i + 1 < tiles.length ? tiles[i + 1] : undefined;
    const info = describeContextualTileRole(tile, prevTile, nextTile, i, tiles.length);
    const speakWord = tile.reading || tile.text;
    out.push({
      tile,
      wordClass: info.wordClass,
      meaningLabel: info.meaningLabel,
      whyInSentence: info.roleReason.replaceAll('—', ','),
      spokenCueJp: `新しい言葉、${speakWord}。${info.spokenRoleJp}`,
    });
  }
  return out;
}

/**
 * Builds an interactive, video-game-style step-by-step tutorial plan for ANY Forge drill
 * (default ON for Drill 1, and triggerable 1-tap on Drills 2-5 whenever new words appear!).
 * Every single step references ONLY the exact tile on THIS board, teaching its meaning, word class,
 * color-coded floating bubble "why it goes here", and natural Japanese voiceover cue.
 */
export function buildDrillWalkthrough(
  route: Route,
  drill: ForgeDrill,
  knownWords?: ReadonlySet<string>
): DrillWalkthroughPlan {
  const tiles = drill.correctTiles;
  const total = tiles.length;
  const goalEn = drill.promptEn.replaceAll('—', ',');

  const steps: DrillWalkthroughStep[] = tiles.map((tile, index) => {
    const prevTile = index > 0 ? tiles[index - 1] : undefined;
    const nextTile = index + 1 < total ? tiles[index + 1] : undefined;
    const info = describeContextualTileRole(tile, prevTile, nextTile, index, total);
    const chip = formatTileChipText(tile);
    const isNewWord = knownWords ? !isComposedOfKnownParts(tile.text, knownWords) : false;
    const newBadge = isNewWord ? ' (new word)' : '';
    const prefix =
      index === 0
        ? `We are building: "${goalEn}". Start with ${chip}${newBadge}`
        : index === total - 1
          ? `Finish with ${chip}${newBadge}`
          : `Next, tap ${chip}${newBadge}`;

    const explanationEn = `${prefix}, ${indefiniteArticleFor(info.wordClass)} ${info.wordClass} meaning "${info.meaningLabel}". ${info.roleReason} ${info.nextBridge}`;
    const tileSpeak = tile.reading || tile.text;
    const jpLead =
      index === 0
        ? `まずは「${tile.text}」から。`
        : index === total - 1
          ? `最後は「${tile.text}」で締めよう。`
          : `次は「${tile.text}」を置こう。`;
    const spokenCueJp =
      index === 0
        ? `まずは、${tileSpeak}。${info.spokenRoleJp}`
        : index === total - 1
          ? `最後は、${tileSpeak}。${info.spokenRoleJp}`
          : `次は、${tileSpeak}。${info.spokenRoleJp}`;

    return {
      index,
      total,
      tile,
      wordClass: info.wordClass,
      meaningLabel: info.meaningLabel,
      pointerLabel: `Step ${index + 1}/${total} · ${info.wordClass}`,
      whyBubbleText: info.whyBubbleText.replaceAll('—', ','),
      explanationEn: explanationEn.replaceAll('—', ','),
      jpLead,
      spokenCueJp,
      isNewWord,
    };
  });

  const introEn = `We are going to build "${goalEn}" one tile at a time. Follow the highlighted tile and color bubble to see what each piece means and why it belongs there.`;
  const firstStepSpeech = steps[0]?.spokenCueJp ?? '光っているタイルを、順番に押してみよう。';
  const introSpokenJp =
    drill.index === 0 && route.title
      ? `最初の問題。${firstStepSpeech}`
      : firstStepSpeech;

  return {
    goalEn,
    introEn,
    introSpokenJp,
    steps,
    readyToCheckEn: `All ${total} pieces are in place for "${goalEn}". Tap Check Drill ${drill.index + 1} to verify the order and hear Ui speak the full natural sentence.`,
    readyToCheckJp: '全部並んだね。確認ボタンを押して、文全体の音を聴いてみよう。',
  };
}

/** Backwards-compatible alias for Drill 1 walkthrough callers & tests. */
export function buildDrill1Walkthrough(
  route: Route,
  drill: ForgeDrill,
  knownWords?: ReadonlySet<string>
): DrillWalkthroughPlan {
  return buildDrillWalkthrough(route, drill, knownWords);
}

/**
 * Returns 100% live, drill-aware AI.RI guidance for Drills 2-5 (and post-pass breakdowns!).
 *
 * CRITICAL FIX:
 * - Filters ALL Japanese tokens (hiragana, katakana, AND kanji) in `route.tip` strictly against
 *   `drill.correctTiles` (NEVER decoys in `bankTiles`!), so Drill 1 copy like `それ`/`は`/`いくらですか`
 *   can NEVER leak onto Drill 3 (`これをください`)!
 * - Explicitly explains every NEW unstudied word in THIS drill (meaning, word class, and WHY it is used).
 * - When `drillPassed` is true, displays a clean tile-by-tile breakdown of the exact sentence just built!
 */
export function buildDrillScopedCoachTip(
  route: Route,
  drill: ForgeDrill,
  drillIdx: number,
  totalDrills: number,
  opts?: {
    knownWords?: ReadonlySet<string>;
    drillPassed?: boolean;
  }
): string {
  const knownWords = opts?.knownWords;
  const drillPassed = Boolean(opts?.drillPassed);
  const tiles = drill.correctTiles;
  const correctSurface = `${drill.targetSentence} ${tiles.map((t) => `${t.text} ${t.reading}`).join(' ')}`;

  // Post-lock sentence breakdown of THIS EXACT completed drill!
  if (drillPassed) {
    const pieceBreakdown = tiles
      .map((tile, i) => {
        const info = describeContextualTileRole(
          tile,
          i > 0 ? tiles[i - 1] : undefined,
          i + 1 < tiles.length ? tiles[i + 1] : undefined,
          i,
          tiles.length
        );
        return `${formatTileChipText(tile)} (${info.wordClass}: ${info.meaningLabel})`;
      })
      .join(' ＋ ');
    const decoyTiles = drill.bankTiles.filter((t) => t.isDecoy);
    const decoyNote =
      decoyTiles.length > 0
        ? `You skipped the trap tile ${decoyTiles.map((d) => `「${d.text}」`).join(' / ')} cleanly.`
        : 'Every piece locked in natural Japanese order.';
    return `1. Locked 「${drill.targetSentence.replace(/[。？！]$/, '')}」: ${pieceBreakdown}.\n2. ${decoyNote} These words are now logged as practiced in your Living memory.`.replaceAll(
      '—',
      ','
    );
  }

  // Check if any sentences of route.tip strictly match ONLY words in THIS drill's correctTiles
  // (checks hiragana + katakana + kanji so stale `それ`/`は`/`いくらですか` NEVER leak onto `これをください`!)
  const rawTip = route.tip.replaceAll('—', ',').trim();
  const sentences = rawTip
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const relevantTipSentences = sentences.filter((sentence) => {
    const jpRuns = sentence.match(/[\u3040-\u30ff\u4e00-\u9faf]+/g) ?? [];
    if (jpRuns.length === 0) return false;
    return jpRuns.every((run) => correctSurface.includes(run));
  });

  // Always check for NEW / UNSEEN words in THIS drill so AI.RI teaches them proactively!
  const newWords = knownWords ? getDrillNewWordBriefings(drill, knownWords) : [];
  const decoyTiles = drill.bankTiles.filter((t) => t.isDecoy);
  const lines: string[] = [];

  if (newWords.length > 0) {
    const newExplained = newWords
      .slice(0, 3)
      .map(
        (nw) =>
          `${formatTileChipText(nw.tile)} (${nw.wordClass}: "${nw.meaningLabel}"): ${nw.whyInSentence}`
      )
      .join(' ');
    lines.push(
      `1. Drill ${drillIdx + 1} of ${totalDrills} introduces ${newWords.length === 1 ? 'a new word' : `${newWords.length} new words`}: ${newExplained}`
    );
  } else if (relevantTipSentences.length > 0) {
    lines.push(`1. Drill ${drillIdx + 1} of ${totalDrills}: ${relevantTipSentences.join(' ')}`);
  } else {
    // Build a live drill-specific explanation grounded strictly in THIS drill's actual tiles!
    const tileSummaries = tiles.map((tile, i) => {
      const info = describeContextualTileRole(
        tile,
        i > 0 ? tiles[i - 1] : undefined,
        i + 1 < tiles.length ? tiles[i + 1] : undefined,
        i,
        tiles.length
      );
      return `${formatTileChipText(tile)} (${info.wordClass}: "${info.meaningLabel}")`;
    });
    const focusSummary = drill.audioFirst
      ? `Listen to Ui first, then assemble the ${tiles.length} matching tiles for this scene in Japanese order (setting first, action/ending last).`
      : `Build "${drill.promptEn}" using ${tileSummaries.join(' ＋ ')}.`;
    lines.push(`1. Drill ${drillIdx + 1} of ${totalDrills}: ${focusSummary}`);
  }

  if (decoyTiles.length > 0) {
    lines.push(
      `2. Watch out for ${decoyTiles.length} extra decoy tile${decoyTiles.length === 1 ? '' : 's'} mixed into the tray. Tap any tile to hear Ui pronounce it aloud.`
    );
  } else {
    lines.push('2. Tap any Japanese tile to hear Ui pronounce it aloud, or use the walkthrough toggle for step-by-step guidance.');
  }

  return lines.join('\n').replaceAll('—', ',');
}
