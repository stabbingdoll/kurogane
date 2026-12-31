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
 *      - Drill 4 · Audio-First Build (Hear AI.RI speak first, then build; optional prompt peek)
 *      - Drill 5 · Fluency Lock (No Furigana by default · +2 smart decoys) + Grind 3 More!
 * 3. Guaranteed 100% Step-Aware Word Bank (`getStepWordBank`) & Universal Furigana Tokenizer
 *    so NO learner ever hits a missing clickable word or unreadable kanji wall.
 */

import { ALL_LEXICON_ENTRIES } from '../data/lexiconIndex';
import { KANJI_BY_CHAR } from '../data/kanjiCatalog';
import type { GrammarSlotRole } from '../data/livingGrammarData';
import { classifyKumiToken, type KumiCategory } from './kumiClassifier';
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
  /** Drill 4: encourages listening to AI.RI first before building (with 1-tap text peek) */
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

// Common particle, verb-register & polite-ending decoy swaps so Drills 2, 3, 4 & 5 genuinely train grammar accuracy
// while sharing plausible grammatical classes so category grouping never trivially leaks the solution.
const DECOY_SWAPS: Array<{ match: string; decoy: [string, string, string] }> = [
  { match: 'に', decoy: ['で', 'で', 'location of action (trap)'] },
  { match: 'で', decoy: ['に', 'に', 'destination/existence (trap)'] },
  { match: 'は', decoy: ['を', 'を', 'direct object (trap)'] },
  { match: 'を', decoy: ['は', 'は', 'topic marker (trap)'] },
  { match: 'が', decoy: ['を', 'を', 'direct object (trap)'] },
  { match: 'から', decoy: ['まで', 'まで', 'until/to (trap)'] },
  { match: 'まで', decoy: ['までに', 'までに', 'one-shot deadline (trap)'] },
  { match: 'までに', decoy: ['まで', 'まで', 'ongoing endpoint (trap)'] },
  { match: 'だけ', decoy: ['しか', 'しか', 'requires negative verb (trap)'] },
  { match: 'ので', decoy: ['のに', 'のに', 'even though (trap)'] },
  { match: 'です', decoy: ['だよ', 'だよ', 'casual ending (trap)'] },
  { match: 'ですか', decoy: ['だよ', 'だよ', 'casual ending (trap)'] },
  { match: 'でしょうか', decoy: ['だよ', 'だよ', 'casual ending (trap)'] },
  { match: 'か', decoy: ['よ', 'よ', 'statement emphasis (trap)'] },
  { match: 'にする', decoy: ['をする', 'をする', 'do an action (trap)'] },
  { match: 'にしよう', decoy: ['にする', 'にする', 'solo statement instead of proposal (trap)'] },
  { match: 'になっている', decoy: ['にしている', 'にしている', 'intentional habit instead of state (trap)'] },
  { match: 'になった', decoy: ['にした', 'にした', 'intentional choice instead of event (trap)'] },
  { match: 'らしい', decoy: ['そうだ', 'そうだ', 'visual impression instead of hearsay (trap)'] },
  { match: 'くれて', decoy: ['あげて', 'あげて', 'wrong favor direction (trap)'] },
  { match: 'いたします', decoy: ['します', 'します', 'standard polite instead of humble (trap)'] },
  { match: 'いただき', decoy: ['あげて', 'あげて', 'wrong keigo direction (trap)'] },
  { match: 'お願いいたします', decoy: ['お願いします', 'おねがいします', 'standard instead of extra-humble closing (trap)'] },
  { match: 'お願いします', decoy: ['すみません', 'すみません', 'excuse me instead of request (trap)'] },
  { match: 'はい', decoy: ['いいえ', 'いいえ', 'negative response (trap)'] },
  { match: '連絡して', decoy: ['連絡する', 'れんらくする', 'your own promise (trap)'] },
  { match: '連絡する', decoy: ['連絡して', 'れんらくして', 'asking them (trap)'] },
  { match: 'ご連絡します', decoy: ['連絡して', 'れんらくして', 'casual request instead of humble promise (trap)'] },
  { match: '教えて', decoy: ['教える', 'おしえる', 'telling instead of asking them (trap)'] },
  { match: '遅れる', decoy: ['遅れた', 'おくれた', 'past tense instead of upcoming delay (trap)'] },
  { match: '買おう', decoy: ['買った', 'かった', 'past tense instead of proposal (trap)'] },
  { match: '食べよう', decoy: ['食べた', 'たべた', 'past tense instead of proposal (trap)'] },
  { match: '返す', decoy: ['借りる', 'かりる', 'borrow instead of return (trap)'] },
  { match: '乗り換えます', decoy: ['降ります', 'おります', 'get off instead of transfer (trap)'] },
  { match: '伺います', decoy: ['いらっしゃいます', 'いらっしゃいます', 'respectful verb instead of humble (trap)'] },
  { match: '確認しました', decoy: ['確認します', 'かくにんします', 'future instead of completed confirmation (trap)'] },
  { match: '共有します', decoy: ['共有しました', 'きょうゆうしました', 'past instead of upcoming promise (trap)'] },
  { match: '助かります', decoy: ['助けます', 'たすけます', 'helping someone else instead of being helped (trap)'] },
  { match: '思います', decoy: ['思いました', 'おもいました', 'past thought instead of current opinion (trap)'] },
  { match: '思ったほど', decoy: ['思ったより', 'おもったより', 'pairs with affirmative instead of negative (trap)'] },
  { match: 'いりません', decoy: ['いります', 'いります', 'affirmative need (trap)'] },
  { match: 'あります', decoy: ['います', 'います', 'animate existence (trap)'] },
  { match: 'ありますか', decoy: ['いますか', 'いますか', 'animate existence (trap)'] },
  { match: '預けられます', decoy: ['預かれます', 'あずかれます', 'wrong direction 預かる (trap)'] },
  { match: '預けられますか', decoy: ['預かれますか', 'あずかれますか', 'wrong direction 預かる (trap)'] },
  { match: '使えます', decoy: ['使います', 'つかいます', 'non-potential verb (trap)'] },
  { match: '使えますか', decoy: ['使いますか', 'つかいますか', 'non-potential verb (trap)'] },
  { match: '払えます', decoy: ['払います', 'はらいます', 'non-potential verb (trap)'] },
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
    /^(はじめまして|よろしくお願いします|よろしく|おはようございます|こんにちは|こんばんは|ありがとうございます|ありがとう|すみません|ごめん|ごめんね|失礼します)$/.test(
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
    word === 'へ' ||
    word === 'から' ||
    word === 'まで' ||
    word === 'までに' ||
    word === 'と' ||
    word === 'より' ||
    word === 'も'
  ) {
    return 'particle';
  }
  if (word === 'か' || word === 'ね' || word === 'よ' || word === 'のですが' || word === 'の') {
    return 'end';
  }
  if (/^(いくら|何|どこ|どれ|いつ|何時|どちら|どう)$/.test(word) || /\bquestion word\b|\bhow much\b/.test(g)) {
    return 'question';
  }
  if (
    /^(これ|それ|あれ|こちら|そちら|袋|レシート|紅茶|抹茶|コーヒー|珈琲|お水|傘|ペン|本|荷物|薬|カード|現金|サイズ|色|映画|朝食|鍵|Wi-Fi|パスワード|コンセント|半分|一枚|二枚|三枚|一つ|二つ|一人|二人|三人|二名)$/.test(
      word
    )
  ) {
    return 'noun';
  }
  if (
    /\b(time|now|today|tomorrow|yesterday|weekend|o’clock|minute|saturday|sunday|monday|tuesday|wednesday|thursday|friday|a\.m\.|p\.m\.)\b/i.test(
      g
    ) ||
    /^(今|今日|明日|昨日|週末|来週|午前|午後|午後二時|午後三時|四時半|五時半|.*[時曜日])$/.test(word) ||
    /^[一二三四五六七八九十]+分$/.test(word)
  ) {
    return 'time';
  }
  if (
    /\b(adjective|spicy|cold|warm|red|blue|black|white|big|small|painful|difficult|quiet|not good|sweet|delicious)\b/i.test(g) &&
    !/\b(tea|card|coffee)\b/i.test(g)
  ) {
    return 'adj';
  }
  if (
    /\b(place|station|exit|gate|entrance|park|school|café|library|shop|here|there|seat|counter)\b/i.test(g) &&
    !/\b(flat|item|ticket)\b/i.test(g)
  ) {
    return 'place';
  }
  if (
    /\b(verb|polite|please|request|exist|wait|meet|arrive|borrow|return|pay|use|open|store|reserve|confirm|proceed|share|helpful|hurts|want|buy|send|take|late)\b/i.test(
      g
    ) ||
    /(です|ます|ました|ません|ますか|ている|てる|たい|おう|よう|して|する|いる|ある|ない|ください|遅れる|送る|撮る|返す|待つ|着く|防ぐ|残る|残す|走る|止む|教えて)$/.test(
      word
    )
  ) {
    return 'verb';
  }
  return 'noun';
}

// Monolithic multi-word / particle-glued phrases from `senses` that MUST decompose
// into clean morphological components during sentence segmentation & Forge drills!
const DECOMPOSABLE_PHRASES = new Set([
  'よろしいでしょうか',
  '間違えてしまった',
  '忘れてしまった',
  'よろしくお願いします',
  'よろしくお願いいたします',
  'ありがとうございます',
  'いくらですか',
  'どこですか',
  '少しお時間よろしいでしょうか',
  '確認していただけますか',
  '預かってもらえますか',
  '日程を再調整できますか',
  '日程を延期します',
  'イベントを中止します',
  '表現を修正しました',
  '候補をご提案します',
  '別の観点も必要です',
  '優先度で判断する',
  '小さな違和感を',
  '言語化してみよう',
  '駅裏の穴場が',
  '記事の要点を',
  '簡潔に要約する',
  'バスより',
  '電車の方が',
  '演出と構成が',
  '余韻を残す',
  '強風のため',
  '急な事情により',
  '運転見合わせです',
  'に変更になりました',
  'これまでの経緯を',
  '丁寧に共有します',
  '結論は明確です',
  '物価高が',
  '家計に',
  '地図を',
  '資料を',
  '確認事項を',
  '葛藤を',
  '傘を',
  '電車に',
  'に伺います',
  '午後から',
  'そこで',
  'そちらへ',
  '氷抜きで',
  '連絡してね',
  '連絡するね',
  '難しいのですが',
  '遅れているので',
  '大丈夫です',
  '痛いです',
  '苦手です',
  '必要です',
  '確実です',
  '予約したいです',
  'お願いしたいです',
  '温めてください',
  '開いていますか',
  '空いていますか',
  '払えますか',
  '使えますか',
  'ありますか',
  '預けられますか',
  '会いませんか',
  'しましたか',
  '乗り越えて手応えがある',
  '一長一短あるので',
  '別の観点も',
  '教えてくれて',
  'この案',
  '一番自然だ',
  '説得力が高い',
  'でもいいですか',
]);

// Lazy vocabulary lookup for chunk segmentation & readings
let vocabLookup: Array<{ word: string; reading: string; gloss: string }> | null = null;
function getVocabLookup() {
  if (vocabLookup) return vocabLookup;
  const map = new Map<string, { word: string; reading: string; gloss: string }>();
  for (const [word, reading, gloss] of Object.values(senses)) {
    if (word && !DECOMPOSABLE_PHRASES.has(word) && !map.has(word)) {
      map.set(word, { word, reading: reading || word, gloss: gloss.split('·')[0].trim() });
    }
  }
  // Authoritative morphological words, stems, compounds, particles & auxiliaries across all 60 routes
  const extras: Array<[string, string, string]> = [
    // Greetings & polite expressions (clean morphological units)
    ['はじめまして', 'はじめまして', 'nice to meet you'],
    ['よろしく', 'よろしく', 'best regards (goodwill stem)'],
    ['お願いします', 'おねがいします', 'please (polite)'],
    ['お願いいたします', 'おねがいいたします', 'please (humble formal)'],
    ['ありがとう', 'ありがとう', 'thank you'],
    ['ございます', 'ございます', 'polite auxiliary'],
    ['すみません', 'すみません', 'excuse me / sorry'],
    ['ごめんなさい', 'ごめんなさい', 'sorry (polite)'],
    ['ごめんね', 'ごめんね', 'sorry (warm casual)'],
    ['ごめん', 'ごめん', 'sorry'],
    ['お手数ですが', 'おてすうですが', 'sorry for the trouble, but'],
    ['恐縮ですが', 'きょうしゅくですが', 'I am sorry to trouble you, but'],
    ['いかがでしょうか', 'いかがでしょうか', 'how would this suit you?'],
    ['承知しました', 'しょうちしました', 'understood (formal)'],
    ['一理ありますが', 'いちりありますが', 'there is a valid point, however'],
    ['一長一短', 'いっちょういったん', 'pros and cons'],
    ['言い換えると', 'いいかえると', 'in other words'],
    ['要するに', 'ようするに', 'in short / basically'],
    ['念のため', 'ねんのため', 'just to be certain'],
    ['引き続き', 'ひきつづき', 'continuing onward'],
    ['今後とも', 'こんごとも', 'from now on (formal)'],
    ['今後', 'こんご', 'from now on'],
    ['とても', 'とても', 'very / really'],
    ['冷静に', 'れいせいに', 'calmly'],
    ['豆', 'まめ', 'coffee beans'],
    ['ため', 'ため', 'in order to / for'],
    ['遅れて', 'おくれて', 'being late (te-form)'],
    ['している', 'している', 'is doing / have done'],
    ['して', 'して', 'doing (te-form)'],
    ['になった', 'になった', 'became / changed to'],
    ['なった', 'なった', 'became'],
    // Cleanly split polite/aux/verb stems (no monolithic spoilers!)
    ['確認して', 'かくにんして', 'confirm / check (te-form)'],
    ['いただけます', 'いただけます', 'could you kindly (humble)'],
    ['もらえます', 'もらえます', 'could you (polite favor)'],
    ['よろしい', 'よろしい', 'acceptable / fine (polite)'],
    ['でしょうか', 'でしょうか', 'might it be...? (polite)'],
    ['預けられます', 'あずけられます', 'can leave / store'],
    ['預かれます', 'あずかれます', 'can hold (for someone)'],
    ['預かって', 'あずかって', 'hold / look after (te-form)'],
    ['預かる', 'あずかる', 'hold for someone'],
    ['予約したい', 'よやくしたい', 'want to reserve'],
    ['お願いしたい', 'おねがいしたい', 'would like to request'],
    ['開いています', 'あいています', 'is open'],
    ['空いています', 'あいています', 'is available / free'],
    ['空いてます', 'あいてます', 'is free (spoken)'],
    ['払えます', 'はらえます', 'can pay'],
    ['払います', 'はらいます', 'will pay'],
    ['使えます', 'つかえます', 'can use'],
    ['使います', 'つかいます', 'will use'],
    ['できます', 'できます', 'can do / is possible'],
    ['あります', 'あります', 'there is / have'],
    ['います', 'います', 'there is (animate)'],
    ['いりません', 'いりません', 'don’t need'],
    ['いります', 'いります', 'need'],
    ['確認しました', 'かくにんしました', 'have confirmed'],
    ['共有します', 'きょうゆうします', 'will share'],
    ['共有いたします', 'きょうゆういたします', 'will share (humble)'],
    ['進めます', 'すすめます', 'will proceed'],
    ['助かります', 'たすかります', 'that helps'],
    ['楽しかったです', 'たのしかったです', 'it was fun'],
    ['楽しかった', 'たのしかった', 'was fun'],
    ['見ました', 'みました', 'watched'],
    ['しました', 'しました', 'did (polite)'],
    ['しています', 'しています', 'am doing / have done'],
    ['しましょう', 'しましょう', 'let’s do'],
    ['温めて', 'あたためて', 'warm up (te-form)'],
    ['入れて', 'いれて', 'put in / add'],
    ['教えて', 'おしえて', 'tell / let me know'],
    ['貸して', 'かして', 'lend it to me'],
    ['買って', 'かって', 'buy (te-form)'],
    ['撮って', 'とって', 'take a photo (te-form)'],
    ['送って', 'おくって', 'send (te-form)'],
    ['載せないで', 'のせないで', 'please don’t post'],
    ['映さないで', 'うつさないで', 'please keep out of frame'],
    ['借りてもいい', 'かりてもいい', 'may I borrow it?'],
    ['撮ってもいい', 'とってもいい', 'may I take a photo?'],
    ['載せてもいい', 'のせてもいい', 'may I post it?'],
    ['使ってもいい', 'つかってもいい', 'may I use it?'],
    ['してもいい', 'してもいい', 'may I do?'],
    ['でもいい', 'でもいい', 'would also work'],
    ['見て', 'みて', 'look / check'],
    ['使って', 'つかって', 'use (te-form)'],
    ['使って', 'つかって', 'use (te-form)'],
    ['使ってみる', 'つかってみる', 'try using'],
    ['調べておく', 'しらべておく', 'look up ahead of time'],
    ['忘れて', 'わすれて', 'forgetting (te-form)'],
    ['忘れちゃった', 'わすれちゃった', 'accidentally forgot (casual)'],
    ['間違えて', 'まちがえて', 'mistaking (te-form)'],
    ['んです', 'んです', 'explanatory polite ending'],
    ['新店', 'しんてん', 'new shop'],
    ['時間通り', 'じかんどおり', 'on schedule / punctual'],
    ['お忙しい', 'おいそがしい', 'busy (respectful)'],
    ['利点', 'りてん', 'advantage / merit'],
    ['一方で', 'いっぽうで', 'on the other hand'],
    ['言語化', 'げんごか', 'putting into words'],
    ['振り返り', 'ふりかえり', 'reflection / review'],
    ['間違えて', 'まちがえて', 'mistaking (te-form)'],
    ['忘れて', 'わすれて', 'forgetting (te-form)'],
    ['しまった', 'しまった', 'accidentally did (auxiliary)'],
    ['てしまった', 'てしまった', 'accidentally did'],
    ['ておく', 'ておく', 'do in advance'],
    ['てみる', 'てみる', 'try doing'],
    ['みる', 'みる', 'try doing'],
    ['くれて', 'くれて', 'kindly for me'],
    ['覚えた', 'おぼえた', 'learned / memorized'],
    ['降りそうだ', 'ふりそうだ', 'looks about to fall'],
    ['思います', 'おもいます', 'I think (polite)'],
    ['思う', 'おもう', 'think / feel'],
    ['影響している', 'えいきょうしている', 'is affecting'],
    ['残ります', 'のこります', 'remains (polite)'],
    ['残った', 'のこった', 'remained'],
    ['残る', 'のこる', 'remains'],
    ['残す', 'のこす', 'leaves behind'],
    ['利用して', 'りようして', 'using / utilizing'],
    ['向かいます', 'むかいます', 'will head toward'],
    ['迂回します', 'うかいします', 'will detour around'],
    ['要約します', 'ようやくします', 'will summarize'],
    ['要約する', 'ようやくする', 'summarize'],
    ['始められる', 'はじめられる', 'can begin'],
    ['延期します', 'えんきします', 'will postpone'],
    ['中止します', 'ちゅうしします', 'will cancel'],
    ['ご提案します', 'ごていあんします', 'will propose (humble)'],
    ['見直しましょう', 'みなおしましょう', 'let’s review together'],
    ['防ぐ', 'ふせぐ', 'prevent'],
    ['修正しました', 'しゅうせいしました', 'revised / corrected'],
    ['拝見しました', 'はいけんしました', 'humbly viewed / read'],
    ['お送りいただいた', 'おおくりいただいた', 'that you kindly sent'],
    ['いただき', 'いただき', 'humbly receiving'],
    ['見極めよう', 'みきわめよう', 'let’s discern'],
    ['言語化しよう', 'げんごかしよう', 'let’s put into words'],
    ['してみよう', 'してみよう', 'let’s try doing'],
    ['判断しよう', 'はんだんしよう', 'let’s judge'],
    ['判断する', 'はんだんする', 'judge / decide'],
    ['妥協せず', 'だきょうせず', 'without compromising'],
    ['立てよう', 'たてよう', 'let’s formulate'],
    ['立てます', 'たてます', 'will formulate'],
    ['振り返って', 'ふりかえって', 'looking back'],
    ['乗り越えて', 'のりこえて', 'overcoming'],
    ['続けて', 'つづけて', 'continuing'],
    ['感じている', 'かんじている', 'am feeling'],
    ['実感しています', 'じっかんしています', 'genuinely realize (polite)'],
    ['実感している', 'じっかんしている', 'genuinely realize'],
    ['配慮して', 'はいりょして', 'being considerate'],
    ['保ちながら', 'たもちながら', 'while maintaining'],
    ['説明します', 'せつめいします', 'will explain'],
    ['なって', 'なって', 'becoming'],
    ['になっている', 'になっている', 'is currently set to'],
    ['になりました', 'になりました', 'has changed to'],
    ['になりそう', 'になりそう', 'looks likely to become'],
    ['されて', 'されて', 'is done (passive)'],
    ['あって', 'あって', 'there is, and'],
    ['しよう', 'しよう', 'let’s do'],
    ['したい', 'したい', 'want to do'],
    ['せず', 'せず', 'without doing'],
    ['ままにせず', 'ままにせず', 'without leaving as-is'],
    ['いたします', 'いたします', 'will humbly do'],
    // Upper-tier & everyday compounds that must stay intact (never shred kanji!)
    ['分かりやすい', 'わかりやすい', 'easy to understand'],
    ['素晴らしくて', 'すばらしくて', 'wonderful, and'],
    ['振替輸送', 'ふりかえゆそう', 'alternative rail transport'],
    ['他社線', 'たしゃせん', 'other rail lines'],
    ['運転見合わせ', 'うんてんみあわせ', 'service suspension'],
    ['悪天候', 'あくてんこう', 'bad weather'],
    ['屋外', 'おくがい', 'outdoors'],
    ['イベント', 'いべんと', 'event'],
    ['企画書', 'きかくしょ', 'project proposal'],
    ['ご多忙', 'ごたぼう', 'being very busy (formal)'],
    ['ところ', 'ところ', 'moment / while'],
    ['ご返信', 'ごへんしん', 'your reply (polite)'],
    ['確認事項', 'かくにんじこう', 'items to verify'],
    ['再調整', 'さいちょうせい', 'rescheduling'],
    ['調整', 'ちょうせい', 'adjustment'],
    ['第一話', 'だいいちわ', 'Episode 1'],
    ['没入感', 'ぼつにゅうかん', 'sense of immersion'],
    ['説得力', 'せっとくりょく', 'persuasive power'],
    ['居心地がいい', 'いごこちがいい', 'feels genuinely comfortable'],
    ['駅裏', 'えきうら', 'behind the station'],
    ['穴場', 'あなば', 'hidden gem'],
    ['焙煎', 'ばいせん', 'roasting'],
    ['こだわり', 'こだわり', 'craftsmanship / dedication'],
    ['定番', 'ていばん', 'classic staple'],
    ['距離感', 'きょりかん', 'healthy distance'],
    ['手応え', 'てごたえ', 'tangible progress'],
    ['違和感', 'いわかん', 'sense something is off'],
    ['優先度', 'ゆうせんど', 'priority level'],
    ['長期的', 'ちょうきてき', 'long-term'],
    ['長期的な', 'ちょうきてきな', 'long-term'],
    ['現実的', 'げんじつてき', 'realistic'],
    ['現実的な', 'げんじつてきな', 'realistic'],
    ['確かな', 'たしかな', 'solid / unmistakable'],
    ['小さな', 'ちいさな', 'small / subtle'],
    ['急な', 'きゅうな', 'sudden'],
    ['事情', 'じじょう', 'circumstances'],
    ['大変', 'たいへん', 'very / greatly'],
    ['一度', 'いちど', 'once'],
    ['三行', 'さんぎょう', 'three lines'],
    ['思ったほど', 'おもったほど', 'as much as I thought'],
    ['難しくない', 'むずかしくない', 'not difficult'],
    ['難しくなく', 'むずかしくなく', 'not difficult, and'],
    ['手頃', 'てごろ', 'reasonable / approachable'],
    ['直訳', 'ちょくやく', 'literal translation'],
    ['細部', 'さいぶ', 'fine details'],
    ['迷い', 'まよい', 'hesitation / doubt'],
    ['成長', 'せいちょう', 'growth'],
    ['経緯', 'けいい', 'background / course of events'],
    ['これまで', 'これまで', 'up to now / so far'],
    ['結論', 'けつろん', 'conclusion'],
    ['明確', 'めいかく', 'clear'],
    ['近道', 'ちかみち', 'shortcut'],
    ['一番', 'いちばん', 'most / number one'],
    ['基礎', 'きそ', 'foundation'],
    ['継続', 'けいぞく', 'continuation'],
    ['葛藤', 'かっとう', 'inner conflict'],
    ['本質', 'ほんしつ', 'true essence'],
    ['曖昧', 'あいまい', 'vague'],
    ['観点', 'かんてん', 'perspective'],
    ['課題', 'かだい', 'challenge / issue'],
    ['記事', 'きじ', 'article'],
    ['要点', 'ようてん', 'main points'],
    ['簡潔に', 'かんけつに', 'concisely'],
    ['丁寧に', 'ていねいに', 'carefully / politely'],
    ['事前に', 'じぜんに', 'in advance'],
    ['一緒に', 'いっしょに', 'together'],
    ['うっかり', 'うっかり', 'carelessly / inadvertently'],
    ['もっと', 'もっと', 'more'],
    ['新しい', 'あたらしい', 'new'],
    ['助詞', 'じょし', 'particle'],
    ['家計', 'かけい', 'household budget'],
    ['物価高', 'ぶっかだか', 'rising prices'],
    ['強風', 'きょうふう', 'strong winds'],
    ['演出', 'えんしゅつ', 'direction'],
    ['構成', 'こうせい', 'composition'],
    ['余韻', 'よいん', 'lingering afterglow'],
    ['伏線', 'ふくせん', 'foreshadowing'],
    ['回収', 'かいしゅう', 'payoff / resolution'],
    ['データ', 'でーた', 'data'],
    ['ケーブル', 'けーぶる', 'cable'],
    ['バス', 'ばす', 'bus'],
    ['地図', 'ちず', 'map'],
    ['資料', 'しりょう', 'materials / documents'],
    ['雨宿り', 'あまやどり', 'shelter from rain'],
    ['お時間', 'おじかん', 'your time'],
    ['相談', 'そうだん', 'consultation'],
    ['こと', 'こと', 'thing / matter'],
    ['案', 'あん', 'proposal / plan'],
    ['方', 'ほう', 'option / side'],
    ['点', 'てん', 'point'],
    ['計画', 'けいかく', 'plan'],
    ['表現', 'ひょうげん', 'expression'],
    ['日程', 'にってい', 'schedule / date'],
    ['候補', 'こうほ', 'candidate / option'],
    ['変更', 'へんこう', 'change'],
    ['意見', 'いけん', 'opinion'],
    ['品質', 'ひんしつ', 'quality'],
    ['相手', 'あいて', 'the other person'],
    ['前提', 'ぜんてい', 'premise'],
    ['根拠', 'こんきょ', 'basis / grounds'],
    ['自然', 'しぜん', 'natural'],
    ['確実', 'かくじつ', 'reliable / certain'],
    ['必要', 'ひつよう', 'necessary'],
    ['大丈夫', 'だいじょうぶ', 'okay / fine'],
    ['苦手', 'にがて', 'not good with'],
    ['高い', 'たかい', 'high'],
    ['高かった', 'たかかった', 'was high'],
    ['すごかった', 'すごかった', 'was amazing'],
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
    ['火曜日', 'かようび', 'Tuesday'],
    ['水曜日', 'すいようび', 'Wednesday'],
    ['木曜日', 'もくようび', 'Thursday'],
    ['金曜日', 'きんようび', 'Friday'],
    ['明日', 'あした', 'tomorrow'],
    ['昨日', 'きのう', 'yesterday'],
    ['今日', 'きょう', 'today'],
    ['週末', 'しゅうまつ', 'weekend'],
    ['来週', 'らいしゅう', 'next week'],
    ['一週間', 'いっしゅうかん', 'one week'],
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
    ['連絡して', 'れんらくして', 'message me'],
    ['連絡する', 'れんらくする', 'will message'],
    ['ご連絡します', 'ごれんらくします', 'will contact (polite)'],
    ['遅れている', 'おくれている', 'is delayed'],
    ['遅れてる', 'おくれてる', 'is running late'],
    ['遅れる', 'おくれる', 'will be late'],
    ['電車', 'でんしゃ', 'train'],
    ['会わない', 'あわない', 'want to meet?'],
    ['会おう', 'あおう', 'let’s meet'],
    ['会いません', 'あいません', 'shall we meet?'],
    ['待ってる', 'まってる', 'waiting'],
    ['待つ', 'まつ', 'wait'],
    ['冷たい', 'つめたい', 'cold'],
    ['温かい', 'あたたかい', 'hot/warm'],
    ['辛い', 'からい', 'spicy'],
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
    ['痛い', 'いたい', 'hurts / painful'],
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
    ['いくら', 'いくら', 'how much'],
    ['どこ', 'どこ', 'where'],
    ['どれ', 'どれ', 'which one'],
    ['どう', 'どう', 'how'],
    ['アイリ', 'あいり', 'AI.RI (愛理)'],
    ['愛理', 'あいり', 'AI.RI (愛 warmth + 理 logic)'],
    ['袋', 'ふくろ', 'bag'],
    ['レシート', 'れしーと', 'receipt'],
    ['おすすめ', 'おすすめ', 'recommendation'],
    ['紅茶', 'こうちゃ', 'tea'],
    ['コーヒー', 'こーひー', 'coffee'],
    ['氷抜き', 'こおりぬき', 'no ice'],
    ['ください', 'ください', 'please'],
    ['にする', 'にする', 'choose / decide on'],
    ['にしよう', 'にしよう', 'let’s choose'],
    ['いるよ', 'いるよ', 'I’m at (friendly)'],
    ['いる', 'いる', 'be (at a place)'],
    ['ある', 'ある', 'exist / have'],
    ['もう', 'もう', 'already'],
    ['すぐ', 'すぐ', 'right away'],
    ['少し', 'すこし', 'a little / a moment'],
    ['これ', 'これ', 'this one'],
    ['それ', 'それ', 'that one'],
    ['あれ', 'あれ', 'that one over there'],
    ['こちら', 'こちら', 'this way / this one (polite)'],
    ['そちら', 'そちら', 'that way / that one (polite)'],
    ['ここ', 'ここ', 'here'],
    ['そこ', 'そこ', 'there'],
    ['この', 'この', 'this'],
    ['その', 'その', 'that'],
    ['はい', 'はい', 'yes'],
    ['じゃあ', 'じゃあ', 'then'],
    ['のですが', 'のですが', 'softening lead-in'],
    ['のため', 'のため', 'due to (formal)'],
    ['により', 'により', 'due to (formal)'],
    ['という', 'という', 'called / that'],
    ['らしい', 'らしい', 'I heard / seems like'],
    ['ので', 'ので', 'because'],
    ['のに', 'のに', 'even though'],
    ['けど', 'けど', 'but / though'],
    ['ても', 'ても', 'even if'],
    ['より', 'より', 'than'],
    ['ほど', 'ほど', 'as much as'],
    ['だけ', 'だけ', 'only'],
    ['まで', 'まで', 'until / to'],
    ['までに', 'までに', 'by (deadline)'],
    ['から', 'から', 'from / because'],
    ['です', 'です', 'polite copula'],
    ['でした', 'でした', 'was (polite)'],
    ['んだ', 'んだ', 'explanatory'],
    ['だ', 'だ', 'plain copula'],
    ['ね', 'ね', 'right?'],
    ['よ', 'よ', 'you know'],
    ['か', 'か', 'question'],
    ['の', 'の', 'of / one'],
    ['に', 'に', 'at / to'],
    ['で', 'で', 'at (activity) / by'],
    ['は', 'は', 'topic'],
    ['が', 'が', 'subject'],
    ['を', 'を', 'object'],
    ['へ', 'へ', 'toward'],
    ['と', 'と', 'with / and'],
    ['や', 'や', 'and (etc.)'],
    ['も', 'も', 'also / too'],
    ['な', 'な', 'adnominal / soft'],
  ];
  for (const [word, reading, gloss] of extras) {
    map.set(word, { word, reading, gloss });
  }
  for (const e of ALL_LEXICON_ENTRIES) {
    if (e.word && e.word.length >= 2 && e.word.length <= 6 && e.reading && !DECOMPOSABLE_PHRASES.has(e.word) && !map.has(e.word)) {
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

  // Note: NEVER blindly concatenate chunks past #7 into monolithic Frankentokens!
  // Every chunk stays on authentic Japanese morphological boundaries, with context-aware
  // gloss disambiguation for polyfunctional markers (から, か).
  return rawChunks.map((c, idx) => {
    let gloss = c.gloss;
    const prevText = idx > 0 ? rawChunks[idx - 1].text : '';
    const nextText = idx + 1 < rawChunks.length ? rawChunks[idx + 1].text : '';
    if (c.text === 'から') {
      const prevIsPred =
        /(ある|いる|です|ます|ない|たい|高い|いい|だ|た|る)$/.test(prevText) &&
        !/[時分円枚人名曜日口駅店館園]$/.test(prevText);
      gloss = prevIsPred ? 'because / since' : 'from';
    } else if (c.text === 'か' && nextText) {
      gloss = 'or';
    }
    return {
      id: `${prefixId}_t${idx}`,
      text: c.text,
      reading: c.reading,
      gloss,
      slotRole: inferSlotRole(c.text, gloss),
    };
  });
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
  azukeru_vs_azukaru: ['預けられます', '預けられますか'],
  arimasu_vs_imasu: ['あります', 'ありますか'],
  potential_form: ['使えます', '払えます', '預けられます', '使えますか', '払えますか', '預けられますか'],
  i_adj_past: ['楽しかったです'],
  adj_conjugation: ['楽しかったです', '辛い', '予約したい', '予約したいです'],
  counters: ['二人', '三人', '二枚'],
  particle_wa_ga: ['は', 'が', 'を'],
  desu_register: ['です', 'ですか', 'いりません', '使えます', 'あります'],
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
        slotRole: inferSlotRole(swap.decoy[0], swap.decoy[2]),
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

  // Drill 1: Core canonical model (guided, furigana ON, zero decoys).
  // Decompose any overly monolithic / particle-glued chunk so learners truly construct Japanese!
  const drill1Tiles: ForgeTile[] = [];
  for (const [word, reading, use] of parts) {
    if (DECOMPOSABLE_PHRASES.has(word)) {
      const sub = segmentSentenceIntoTiles(word, `${route.id}_d1_s${drill1Tiles.length}`);
      if (sub.length >= 2) {
        for (const sTile of sub) {
          drill1Tiles.push({
            ...sTile,
            id: `${route.id}_d1_t${drill1Tiles.length}`,
          });
        }
        continue;
      }
    }
    drill1Tiles.push({
      id: `${route.id}_d1_t${drill1Tiles.length}`,
      text: word,
      reading: reading || word,
      gloss: use.split('·')[0].trim(),
      slotRole: inferSlotRole(word, use),
    });
  }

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

  // Drill 4: Audio-First Build (listen to AI.RI say the variation, then assemble)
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
        ? 'Listen to AI.RI · Trap decoy active'
        : 'Listen to AI.RI first · Build by ear',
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

  // Key Words & Particles needed for ALL steps of this route (never emit monolithic spoilers!)
  const wordMap = new Map<string, LessonWordChip>();
  const addChip = (word: string, reading: string, meaning: string) => {
    const w = word.trim();
    if (!w || wordMap.has(w)) return;
    if (DECOMPOSABLE_PHRASES.has(w)) {
      const splitTiles = segmentSentenceIntoTiles(w, `${route.id}_kw_split`);
      if (splitTiles.length >= 2) {
        for (const st of splitTiles) {
          addChip(st.text, st.reading, st.gloss || meaning);
        }
        return;
      }
    }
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

  // 1. Core pattern building blocks (always split monolithic phrases so we never spoil a full answer!)
  const stepCleanAnswers = new Set<string>();
  if (step !== 'build' && step !== 'listen') {
    const line = prompt(route, step, save);
    for (const ans of line.slice(2)) {
      stepCleanAnswers.add(ans.replace(/[。、？！?!「」\s]/g, ''));
    }
  }
  const addCleanOrSplit = (word: string, reading: string, meaning: string) => {
    const clean = word.replace(/[。、？！?!「」\s]/g, '');
    if (DECOMPOSABLE_PHRASES.has(word) || (stepCleanAnswers.has(clean) && Array.from(clean).length >= 5)) {
      const partsSplit = segmentSentenceIntoTiles(word, `${route.id}_wb_split`);
      if (partsSplit.length >= 2) {
        for (const t of partsSplit) {
          addChip(t.text, t.reading, t.gloss || meaning);
        }
        return;
      }
    }
    addChip(word, reading, meaning);
  };

  for (const [word, reading, use] of modelParts(route)) {
    addCleanOrSplit(word, reading || word, use);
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
        addCleanOrSplit(tile.text, tile.reading, gloss);
      }
    }
  }

  // 3. Round out with extra lesson words (never evict guaranteed target words)
  for (const chip of briefing.keyWords) {
    if (map.size >= 16) break;
    addCleanOrSplit(chip.word, chip.reading, chip.meaning);
  }

  return [...map.values()];
}

export interface FuriganaToken {
  text: string;
  reading?: string;
  isPunct?: boolean;
}

const PUNCT_OR_SPACE_RE = /^[。、？！?!「」『』（）()【】・…,\s]+$/;

// Compound/multi-character context-verified kanji readings (sorted descending so longest matches first)
const CONTEXT_COMPOUND_FURIGANA_PAIRS: ReadonlyArray<[string, string]> = (
  [
    ['入り口', 'いりぐち'],
    ['入口', 'いりぐち'],
    ['突入', 'とつにゅう'],
    ['出口', 'でぐち'],
    ['東口', 'ひがしぐち'],
    ['西口', 'にしぐち'],
    ['南口', 'みなみぐち'],
    ['北口', 'きたぐち'],
    ['改札口', 'かいさつぐち'],
    ['改札', 'かいさつ'],
    ['駅前', 'えきまえ'],
    ['交差点', 'こうさてん'],
    ['図書館', 'としょかん'],
    ['郵便局', 'ゆうびんきょく'],
    ['銀行', 'ぎんこう'],
    ['公園', 'こうえん'],
    ['病院', 'びょういん'],
    ['階段', 'かいだん'],
    ['乗り場', 'のりば'],
    ['一番線', 'いちばんせん'],
    ['二番線', 'にばんせん'],
    ['電車', 'でんしゃ'],
    ['お釣り', 'おつり'],
    ['日付', 'ひづけ'],
    ['用意', 'ようい'],
    ['方向け', 'かたむけ'],
    ['今日', 'きょう'],
    ['明日', 'あした'],
    ['昨日', 'きのう'],
    ['今朝', 'けさ'],
    ['今夜', 'こんや'],
    ['今年', 'ことし'],
    ['一人', 'ひとり'],
    ['二人', 'ふたり'],
    ['大人', 'おとな'],
    ['子供', 'こども'],
    ['五百円', 'ごひゃくえん'],
    ['三百円', 'さんびゃくえん'],
    ['千円', 'せんえん'],
    ['人気', 'にんき'],
    ['行き方', 'いきかた'],
    ['分かりません', 'わかりません'],
    ['分かる', 'わかる'],
    ['食べて', 'たべて'],
    ['食べ', 'たべ'],
    ['飲もう', 'のもう'],
    ['飲んで', 'のんで'],
    ['飲んだ', 'のんだ'],
    ['買って', 'かって'],
    ['買った', 'かった'],
    ['買おう', 'かおう'],
    ['治った', 'なおった'],
    ['読んで', 'よんで'],
    ['読んだ', 'よんだ'],
    ['書いて', 'かいて'],
    ['書いた', 'かいた'],
    ['行って', 'いって'],
    ['行った', 'いった'],
    ['待って', 'まって'],
    ['持って', 'もって'],
    ['思って', 'おもって'],
    ['思った', 'おもった'],
    ['知って', 'しって'],
    ['歩いて', 'あるいて'],
    ['歩いた', 'あるいた'],
    ['休んで', 'やすんで'],
    ['忘れて', 'わすれて'],
    ['覚えて', 'おぼえて'],
    ['決めて', 'きめて'],
    ['開けて', 'あけて'],
    ['閉めて', 'しめて'],
    ['作って', 'つくって'],
    ['使って', 'つかって'],
    ['笑った', 'わらった'],
    ['泣いて', 'ないて'],
    ['怒らない', 'おこらない'],
    ['お探し', 'おさがし'],
    ['探し', 'さがし'],
    ['聞い', 'きい'],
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
  ] as ReadonlyArray<[string, string]>
)
  .slice()
  .sort((a, b) => b[0].length - a[0].length);

// Single-kanji contextual fallbacks ONLY run in Step 5 AFTER multi-character compound & lexicon lookup,
// with optional okurigana guards so compounds like 入口 never get split into `はい` + `くち`.
const CONTEXT_SINGLE_KANJI_FALLBACKS: Record<string, { reading: string; guard?: RegExp }> = {
  探: { reading: 'さが', guard: /^[すしせそっ]/ },
  聞: { reading: 'き', guard: /^[くきけこいっ]/ },
  何: { reading: 'なに' },
  私: { reading: 'わたし' },
  今: { reading: 'いま' },
  行: { reading: 'い', guard: /^[くきけこっま]/ },
  分: { reading: 'わ', guard: /^[かけくっりる]/ },
  待: { reading: 'ま', guard: /^[ちつてったま]/ },
  会: { reading: 'あ', guard: /^[いうえっわおま]/ },
  着: { reading: 'つ', guard: /^[くきけこいっ]/ },
  読: { reading: 'よ', guard: /^[むみめもんでだ]/ },
  書: { reading: 'か', guard: /^[くきけこいっ]/ },
  買: { reading: 'か', guard: /^[ういえっわおま]/ },
  見: { reading: 'み', guard: /^[るてたなまよう]|^$/ },
  言: { reading: 'い', guard: /^[ういえっわおま]/ },
  話: { reading: 'はな', guard: /^[すしせそ]/ },
  出: { reading: 'で', guard: /^[るてたなまよう]|^$/ },
  入: { reading: 'はい', guard: /^[っりるれらな]/ },
};

// Clean kana word/particle boundaries so `です。そちらも` splits cleanly into `です` | `。` | `そちら` | `も`!
const KANA_LEXICAL_CHUNKS: readonly string[] = [
  'いらっしゃいませ',
  'ありがとうございます',
  'よろしいでしょうか',
  '間違えてしまった',
  '忘れてしまった',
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

    // 2. Multi-character context-verified kanji/compound readings (never splits compounds like 入口!)
    const ctxMatch = CONTEXT_COMPOUND_FURIGANA_PAIRS.find(([w]) => rest.startsWith(w));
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

    // 5. Fallback single kanji with okurigana-guarded context reading or verified Kurogane reading
    const ch = rest[0];
    if (/[\u4e00-\u9faf]/.test(ch)) {
      const kEntry = KANJI_BY_CHAR[ch];
      const trailing = rest.slice(1);
      const singleCtx = CONTEXT_SINGLE_KANJI_FALLBACKS[ch];
      const guardedMatch =
        singleCtx && (!singleCtx.guard || singleCtx.guard.test(trailing))
          ? singleCtx.reading
          : '';
      const preferredSingle = ch === '本' ? 'ほん' : '';
      const bestReading =
        guardedMatch ||
        preferredSingle ||
        (kEntry?.kun?.[0] ?? kEntry?.on?.[0] ?? '')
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
  category: KumiCategory;
  wordClass: string;
  meaningLabel: string;
  whyInSentence: string;
  spokenCueJp: string;
}

export interface DrillWalkthroughStep {
  index: number;
  total: number;
  tile: ForgeTile;
  /** Centralized 12-class grammatical category aligned with kumiClassifier */
  category: KumiCategory;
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
  total: number,
  sentenceTokens?: string[],
  targetSentence?: string
): {
  category: KumiCategory;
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
  const cls = classifyKumiToken(tile.text, tile.gloss, tile.slotRole, {
    prevWord: prevTile?.text,
    nextWord: nextTile?.text,
    sentenceTokens,
    targetSentence,
  });
  const category = cls.category;

  // 1. Context-aware particle explanations (the heart of Japanese sentence building!)
  if (tile.text === 'に' && category === 'particle') {
    const prevCls = prevTile ? classifyKumiToken(prevTile.text, prevTile.gloss, prevTile.slotRole) : null;
    if (prevTile?.slotRole === 'time' || prevCls?.category === 'time') {
      return {
        category,
        wordClass: 'Time Particle',
        meaningLabel: 'at (exact time)',
        whyBubbleText: `Glues after ${prevTile!.text} to pin the exact hour`,
        roleReason: `It glues directly behind ${prevChip} to pin that exact clock time or schedule.`,
        nextBridge: nextTile
          ? `After locking the time with 「に」, the next piece ${nextChip} adds the next detail.`
          : 'This closes the phrase cleanly.',
        spokenRoleJp: '正確な時間を留める助詞だよ。',
      };
    }
    if (prevTile?.slotRole === 'place' || prevCls?.subcategory === 'Place noun') {
      return {
        category,
        wordClass: 'Destination Particle',
        meaningLabel: 'to / at (target spot)',
        whyBubbleText: `Marks ${prevTile!.text} as where you arrive or stay`,
        roleReason: `It attaches directly behind ${prevChip} to mark the exact spot you arrive at or stay at.`,
        nextBridge: nextTile
          ? `With the destination marked by 「に」, ${nextChip} comes next to complete the action.`
          : 'This finishes the phrase.',
        spokenRoleJp: '目的地を指す助詞だよ。',
      };
    }
    return {
      category,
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

  if (tile.text === 'で' && category === 'particle') {
    if (cls.subcategory === 'Cause particle') {
      return {
        category,
        wordClass: 'Cause Particle',
        meaningLabel: 'due to / because of',
        whyBubbleText: `Marks ${prevTile?.text ?? 'this'} as the direct cause`,
        roleReason: prevTile
          ? `It attaches directly behind ${prevChip} to mark the direct natural cause or trigger ("due to...").`
          : 'It marks a direct cause or trigger.',
        nextBridge: nextTile ? `Next, ${nextChip} states the resulting situation.` : 'That states the cause.',
        spokenRoleJp: '原因を表す助詞だよ。',
      };
    }
    if (cls.subcategory === 'Action-location particle' || prevTile?.slotRole === 'place') {
      return {
        category,
        wordClass: 'Action-Place Particle',
        meaningLabel: 'at (action stage)',
        whyBubbleText: `Marks ${prevTile?.text ?? 'this'} as where the action happens`,
        roleReason: `It attaches right behind ${prevChip} to mark the stage where an activity happens (unlike 「に」 for resting or arriving).`,
        nextBridge: nextTile
          ? `Next, ${nextChip} tells what happens at that spot.`
          : 'That finishes the phrase.',
        spokenRoleJp: '行動する場所を表す助詞だよ。',
      };
    }
    return {
      category,
      wordClass: 'Means Particle',
      meaningLabel: 'by / with / in',
      whyBubbleText: prevTile ? `Marks ${prevTile.text} as the method or criterion` : 'Marks method or tool',
      roleReason: prevTile
        ? `It glues right behind ${prevChip} to mark the method, criterion, or way you do it.`
        : 'It marks the method or tool used for the action.',
      nextBridge: nextTile
        ? `Next, ${nextChip} states the action done with that method.`
        : 'That completes the line.',
      spokenRoleJp: '手段や方法を表す助詞だよ。',
    };
  }

  if (tile.text === 'は') {
    return {
      category,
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
      category,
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
      category,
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
    const isCausalKara = tile.text === 'から' && category === 'conjunction';
    const labelMap: Record<string, { cls: string; mean: string; bubble: string; desc: string; jp: string }> = {
      から: isCausalKara
        ? {
            cls: 'Causal Conjunction',
            mean: 'because / since',
            bubble: `Connects ${prevTile?.text ?? 'this clause'} as the reason`,
            desc: `It attaches after ${prevChip || 'the reason clause'} to connect cause to result ("because / since...").`,
            jp: '理由をつなぐ接続の言葉だよ。',
          }
        : {
            cls: 'Start-Point Particle',
            mean: 'from',
            bubble: `Marks ${prevTile?.text ?? 'this'} as the starting point`,
            desc: `It attaches behind ${prevChip || 'the starting word'} to mark where time or movement begins ("from...").`,
            jp: '起点を表す助詞だよ。',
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
      category,
      wordClass: info.cls,
      meaningLabel: info.mean,
      whyBubbleText: info.bubble,
      roleReason: info.desc,
      nextBridge: nextTile ? `Next, ${nextChip} continues the sentence.` : 'That completes the limit.',
      spokenRoleJp: info.jp,
    };
  }

  if (tile.text === 'と') {
    const isQuote = cls.subcategory === 'Quotation particle';
    return {
      category,
      wordClass: isQuote ? 'Quotation Particle' : 'Connector Particle',
      meaningLabel: isQuote ? 'that (quote)' : 'with / and',
      whyBubbleText: isQuote
        ? `Wraps the opinion before 「${nextTile?.text ?? '思う'}」`
        : `Connects ${prevTile?.text ?? 'this'} ("with" or "and")`,
      roleReason: isQuote
        ? `It wraps the preceding plain clause as your thought or quote right before ${nextChip}.`
        : prevTile
          ? `It links ${prevChip} to what follows ("with" or "and").`
          : 'It links two nouns or marks who you do something with.',
      nextBridge: nextTile ? `Next, ${nextChip} follows it.` : 'That finishes the phrase.',
      spokenRoleJp: isQuote ? '思いや引用を包む助詞だよ。' : '言葉をつなぐ助詞だよ。',
    };
  }

  if (tile.text === 'か') {
    if (cls.subcategory.includes('Alternative')) {
      return {
        category,
        wordClass: 'Alternative Particle',
        meaningLabel: 'or',
        whyBubbleText: `Offers a choice between ${prevTile?.text ?? 'A'} and ${nextTile?.text ?? 'B'}`,
        roleReason: `Placed between two nouns, 「か」 means "or" (offering ${prevChip || 'option A'} or ${nextChip || 'option B'}).`,
        nextBridge: nextTile ? `Next, ${nextChip} gives the second option.` : 'That finishes the choice.',
        spokenRoleJp: '二つの選択肢をつなぐ「か」だよ。',
      };
    }
    return {
      category,
      wordClass: 'Question Particle',
      meaningLabel: 'question marker (?)',
      whyBubbleText: 'Turns a polite statement into a question',
      roleReason: 'Adding 「か」 at the very end turns a polite Japanese statement cleanly into a question.',
      nextBridge: 'That completes the question.',
      spokenRoleJp: '文の最後に付けて、質問にするよ。',
    };
  }

  if (tile.text === 'の') {
    const isNominalizer = cls.subcategory === 'Nominalizing particle';
    return {
      category,
      wordClass: isNominalizer ? 'Nominalizing Particle' : 'Link Particle',
      meaningLabel: isNominalizer ? 'one / thing' : 'of / possessive',
      whyBubbleText: isNominalizer
        ? `Turns ${prevTile?.text ?? 'the adjective'} into "the ... one"`
        : `Links ${prevTile?.text ?? 'this'} to the next noun`,
      roleReason: isNominalizer
        ? `It turns ${prevChip} into a noun phrase ("the ${cleanTileGloss(prevTile!)} one") so a particle can attach.`
        : prevTile
          ? `It connects ${prevChip} to the noun that comes right after it ("X's Y").`
          : 'It links two nouns together.',
      nextBridge: nextTile ? `Next, ${nextChip} continues directly after 「の」.` : 'That finishes the link.',
      spokenRoleJp: isNominalizer ? '前の言葉を名詞にする助詞だよ。' : '二つの名詞をつなぐ助詞だよ。',
    };
  }

  // Context-aware polite request closer (`ください` standalone verb vs `〜てください` auxiliary, and `お願いします`)
  if (tile.text === 'ください' || tile.text === 'お願いします' || tile.text === 'お願いいたします') {
    if (tile.text === 'ください' && category === 'copula_aux') {
      return {
        category,
        wordClass: 'Polite Request Auxiliary',
        meaningLabel: 'please do (〜てください)',
        whyBubbleText: `Attaches to 「${prevTile?.text ?? 'て-form'}」 to make a polite request`,
        roleReason: `After て-form ${prevChip}, 「ください」 acts as a polite request auxiliary ("please do..."), landing at the end.`,
        nextBridge: 'All pieces will be locked in once you tap it.',
        spokenRoleJp: 'て形に付けて、丁寧にお願いする助動詞だよ。',
      };
    }
    return {
      category,
      wordClass: tile.text === 'ください' ? 'Standalone Request Verb' : 'Polite Request Expression',
      meaningLabel: tile.text === 'ください' ? 'please give me' : 'please (polite)',
      whyBubbleText: `"${tile.text === 'ください' ? 'please give me' : 'please'}" · Request always lands last`,
      roleReason:
        tile.text === 'ください'
          ? '「ください」 politely asks the clerk or speaker for the item right before it, landing at the end of the sentence.'
          : `「${tile.text}」 politely closes a request or order at the end of the sentence.`,
      nextBridge: 'All pieces will be locked in once you tap it.',
      spokenRoleJp: '丁寧にお願いするときの結びだよ。',
    };
  }

  // 2. Centralized 12-class grammatical dispatch driven strictly by classifyKumiToken!
  switch (category) {
    case 'pronoun':
      return {
        category,
        wordClass: cls.subcategory.includes('Personal') ? 'Personal Pronoun' : 'Demonstrative Pronoun',
        meaningLabel: gloss,
        whyBubbleText: `"${gloss}" · Points out the reference cleanly`,
        roleReason: `${cls.contextualFunction}. Pronouns anchor the reference before their particle or linked noun.`,
        nextBridge:
          nextTile && classifyKumiToken(nextTile.text, nextTile.gloss, nextTile.slotRole).category === 'particle'
            ? `Next, the particle ${nextChip} glues directly behind it to mark its grammatical role.`
            : nextTile
              ? `Next, ${nextChip} connects directly after it.`
              : 'That anchors the reference.',
        spokenRoleJp: '指し示す代名詞を置こう。',
      };

    case 'interrogative':
      return {
        category,
        wordClass: 'Question Word',
        meaningLabel: gloss,
        whyBubbleText: `"${gloss}" · Sits right inside the blank slot`,
        roleReason: 'Unlike English, Japanese question words sit right inside the blank slot instead of jumping to the front.',
        nextBridge: nextTile ? `Next, ${nextChip} continues or closes the question politely.` : 'That asks the question.',
        spokenRoleJp: '疑問詞はそのままの位置に置くよ。',
      };

    case 'time':
      return {
        category,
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

    case 'counter':
      return {
        category,
        wordClass: 'Counter',
        meaningLabel: gloss,
        whyBubbleText: `"${gloss}" · ${cls.subcategory}`,
        roleReason: `${cls.contextualFunction}. Japanese counters specify exact count, duration, or portion before the closing verb.`,
        nextBridge: nextTile ? `Next, ${nextChip} completes the action or predicate.` : 'That locks the quantity.',
        spokenRoleJp: '数や量を表す助数詞だよ。',
      };

    case 'particle':
      return {
        category,
        wordClass: cls.subcategory.toLowerCase().includes('particle') ? cls.subcategory : `${cls.subcategory} Particle`,
        meaningLabel: gloss,
        whyBubbleText: prevTile ? `Attaches to ${prevTile.text} ("${gloss}")` : `"${gloss}" · Grammatical marker`,
        roleReason: `${cls.contextualFunction}. Particles glue directly behind the word or clause they mark.`,
        nextBridge: nextTile ? `Next, ${nextChip} follows directly after it.` : 'That finishes the sentence tone.',
        spokenRoleJp: '文のつながりを作る助詞だよ。',
      };

    case 'adjective': {
      const isPrenominal = Boolean(
        nextTile &&
          classifyKumiToken(nextTile.text, nextTile.gloss, nextTile.slotRole).category === 'noun'
      );
      return {
        category,
        wordClass: 'Adjective',
        meaningLabel: gloss,
        whyBubbleText: isPrenominal
          ? `"${gloss}" · Describer goes before its noun`
          : `"${gloss}" · Describes the state or quality`,
        roleReason: isPrenominal
          ? 'In Japanese, describing adjectives sit directly BEFORE the noun they modify.'
          : `${cls.contextualFunction}. Adjectives carry the descriptive core of the predicate.`,
        nextBridge: nextTile ? `Next, ${nextChip} is the word it modifies or pairs with.` : 'That finishes the description.',
        spokenRoleJp: '様子を表す形容詞だよ。',
      };
    }

    case 'adverb':
      return {
        category,
        wordClass: 'Adverb',
        meaningLabel: gloss,
        whyBubbleText: `"${gloss}" · Shapes degree, manner, or timing`,
        roleReason: `${cls.contextualFunction}. Adverbs sit before the verb or adjective they modify to fine-tune nuance.`,
        nextBridge: nextTile ? `Next, ${nextChip} carries the word or clause this adverb shapes.` : 'That sets the nuance.',
        spokenRoleJp: '程度や様子を添える副詞だよ。',
      };

    case 'verb':
      return {
        category,
        wordClass: isLast ? 'Action Verb (Closer)' : 'Action / Verb Phrase',
        meaningLabel: gloss,
        whyBubbleText: isLast ? `"${gloss}" · Verb always lands at the end` : `"${gloss}" · Sets up the action`,
        roleReason: isLast
          ? 'Japanese is verb-final: the action always lands at the very end to lock the entire sentence together.'
          : `${cls.contextualFunction}. This verb form sets up the action, condition, or link before the next piece.`,
        nextBridge: nextTile ? `Next, ${nextChip} adds the final nuance or next clause.` : 'All pieces will be locked in once you tap it.',
        spokenRoleJp: isLast ? '動詞は文の一番最後に置くよ。' : '動きを表す動詞だよ。',
      };

    case 'copula_aux':
      return {
        category,
        wordClass: cls.subcategory.toLowerCase().includes('copula')
          ? 'Polite Copula'
          : 'Copula / Auxiliary',
        meaningLabel: gloss,
        whyBubbleText: isLast
          ? `"${gloss}" · Seals the predicate ending`
          : `"${gloss}" · ${cls.subcategory}`,
        roleReason: `${cls.contextualFunction}. Copulas and auxiliaries attach after stems, nouns, or て-forms to set politeness, tense, or nuance.`,
        nextBridge: nextTile ? `Next, ${nextChip} continues or closes the clause.` : 'That seals the sentence cleanly.',
        spokenRoleJp: '丁寧さやニュアンスを決める助動詞だよ。',
      };

    case 'conjunction':
      return {
        category,
        wordClass: 'Conjunction',
        meaningLabel: gloss,
        whyBubbleText: `"${gloss}" · ${cls.subcategory}`,
        roleReason: `${cls.contextualFunction}. Conjunctions bridge cause, contrast, or logical flow between clauses.`,
        nextBridge: nextTile ? `Next, ${nextChip} opens the linked clause that follows.` : 'That bridges the clause.',
        spokenRoleJp: '文と文をつなぐ接続の言葉だよ。',
      };

    case 'expression':
      return {
        category,
        wordClass: isLast ? 'Closing Expression' : index === 0 ? 'Opening Expression' : 'Expression',
        meaningLabel: gloss,
        whyBubbleText: isLast ? `"${gloss}" · Polite closing expression` : `"${gloss}" · Set social phrase`,
        roleReason: `${cls.contextualFunction}. Fixed Japanese expressions frame courtesy, tone, and social smoothness.`,
        nextBridge: nextTile ? `Next, ${nextChip} introduces the main detail.` : 'That finishes the expression.',
        spokenRoleJp: isLast ? '丁寧な表現で締めよう。' : '決まり文句から始めよう。',
      };

    case 'noun':
    default: {
      if (/^(アイリ|愛理)$/.test(tile.text) || tile.slotRole === 'name') {
        return {
          category,
          wordClass: 'Name Noun',
          meaningLabel: gloss,
          whyBubbleText: `"${gloss}" · Name goes right before ending`,
          roleReason: 'Names sit directly before the polite ending in self-introductions.',
          nextBridge: nextTile ? `Next, ${nextChip} closes it politely.` : 'That sets the name.',
          spokenRoleJp: '名前をここに置くよ。',
        };
      }
      if (cls.subcategory === 'Place noun' || tile.slotRole === 'place') {
        return {
          category,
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
      }
      const isVerbalNoun = cls.subcategory.includes('Verbal');
      return {
        category,
        wordClass: isVerbalNoun ? 'Verbal Noun' : 'Noun',
        meaningLabel: gloss,
        whyBubbleText:
          index === 0
            ? `"${gloss}" · Anchors the main topic first`
            : `"${gloss}" · Core noun before its particle`,
        roleReason: isVerbalNoun
          ? 'This verbal noun names an action or concept and pairs cleanly with particles or する.'
          : index === 0
            ? 'Opening with the core noun or subject lets the listener anchor the topic right away.'
            : 'This noun introduces the key item or detail before its particle or closing verb.',
        nextBridge:
          nextTile && classifyKumiToken(nextTile.text, nextTile.gloss, nextTile.slotRole).category === 'particle'
            ? `Next, the particle ${nextChip} glues directly behind it to mark its role.`
            : nextTile
              ? `Next, ${nextChip} connects directly after this noun.`
              : 'That finishes the sentence.',
        spokenRoleJp: index === 0 ? 'まず中心の名詞から置こう。' : '大事な名詞をここに置くよ。',
      };
    }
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
  const sentenceTokens = tiles.map((t) => t.text);

  for (let i = 0; i < tiles.length; i++) {
    const tile = tiles[i];
    if (seen.has(tile.text) || isComposedOfKnownParts(tile.text, knownWords)) continue;
    seen.add(tile.text);

    const prevTile = i > 0 ? tiles[i - 1] : undefined;
    const nextTile = i + 1 < tiles.length ? tiles[i + 1] : undefined;
    const info = describeContextualTileRole(
      tile,
      prevTile,
      nextTile,
      i,
      tiles.length,
      sentenceTokens,
      drill.targetSentence
    );
    const speakWord = tile.reading || tile.text;
    out.push({
      tile,
      category: info.category,
      wordClass: info.wordClass,
      meaningLabel: info.meaningLabel,
      whyInSentence: info.roleReason.replaceAll('\u2014', ','),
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
  const sentenceTokens = tiles.map((t) => t.text);
  const total = tiles.length;
  const goalEn = drill.promptEn.replaceAll('\u2014', ',');

  const steps: DrillWalkthroughStep[] = tiles.map((tile, index) => {
    const prevTile = index > 0 ? tiles[index - 1] : undefined;
    const nextTile = index + 1 < total ? tiles[index + 1] : undefined;
    const info = describeContextualTileRole(
      tile,
      prevTile,
      nextTile,
      index,
      total,
      sentenceTokens,
      drill.targetSentence
    );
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
      category: info.category,
      wordClass: info.wordClass,
      meaningLabel: info.meaningLabel,
      pointerLabel: `Step ${index + 1}/${total} · ${info.wordClass}`,
      whyBubbleText: info.whyBubbleText.replaceAll('\u2014', ','),
      explanationEn: explanationEn.replaceAll('\u2014', ','),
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
    readyToCheckEn: `All ${total} pieces are in place for "${goalEn}". Tap Check Drill ${drill.index + 1} to verify the order and hear AI.RI speak the full natural sentence.`,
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
  const sentenceTokens = tiles.map((t) => t.text);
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
          tiles.length,
          sentenceTokens,
          drill.targetSentence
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
      '\u2014',
      ','
    );
  }

  // Check if any sentences of route.tip strictly match ONLY words in THIS drill's correctTiles
  // (checks hiragana + katakana + kanji so stale `それ`/`は`/`いくらですか` NEVER leak onto `これをください`!)
  const rawTip = route.tip.replaceAll('\u2014', ',').trim();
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
        tiles.length,
        sentenceTokens,
        drill.targetSentence
      );
      return `${formatTileChipText(tile)} (${info.wordClass}: "${info.meaningLabel}")`;
    });
    const focusSummary = drill.audioFirst
      ? `Listen to AI.RI first, then assemble the ${tiles.length} matching tiles for this scene in Japanese order (setting first, action/ending last).`
      : `Build "${drill.promptEn}" using ${tileSummaries.join(' ＋ ')}.`;
    lines.push(`1. Drill ${drillIdx + 1} of ${totalDrills}: ${focusSummary}`);
  }

  if (decoyTiles.length > 0) {
    lines.push(
      `2. Watch out for ${decoyTiles.length} extra decoy tile${decoyTiles.length === 1 ? '' : 's'} mixed into the tray. Tap any tile to hear AI.RI pronounce it aloud.`
    );
  } else {
    lines.push('2. Tap any Japanese tile to hear AI.RI pronounce it aloud, or use the walkthrough toggle for step-by-step guidance.');
  }

  return lines.join('\n').replaceAll('\u2014', ',');
}

// =============================================================================
// MULTI-VALID JAPANESE WORD-ORDER EVALUATION FOR BUILD FORGE
// =============================================================================

export interface BuildForgeEvalResult {
  ok: boolean;
  matchKind: 'exact' | 'alternate_order' | 'authored_alternate' | 'decoy' | 'length' | 'order';
  assembledSentence: string;
  feedbackEn?: string;
}

const BUNSETSU_CASE_PARTICLES = new Set([
  'は', 'が', 'を', 'に', 'で', 'へ', 'も', 'から', 'まで', 'までに', 'より', 'だけ', 'しか',
]);

const SENTENCE_OPENERS = new Set([
  'はじめまして', 'ごめん', 'ごめんね', 'すみません', 'はい', 'いいえ',
  'じゃあ', 'お手数ですが', '恐縮ですが', '大変恐縮ですが', '言い換えると', '要するに',
  '引き続き', '今後とも', '一理ありますが',
]);

const ADNOMINAL_MODIFIERS = new Set([
  '冷たい', '温かい', '熱い', '辛い', '甘い', '赤い', '黒い', '青い', '白い', '茶色い',
  '大きい', '小さい', '長い', '短い', '新しい', '小さな', '大きな', '急な', '別の',
  '確かな', '現実的な', '長期的な', 'この', 'その', 'あの', 'どの', '第一',
  '覚えた', 'お送りいただいた', 'お忙しい',
]);

const FLOATING_QUANTIFIERS = new Set([
  '一つ', '二つ', '三つ', '一枚', '二枚', '三枚', '五分', '十分', '一度',
]);

const CLAUSE_END_CONJUNCTIONS = new Set([
  'のですが', 'ので', 'のに', '一方で', '一理ありますが', 'により', 'のため', 'ても', 'けど', 'けれど',
]);

const CLAUSE_END_NONFINAL_PREDICATES = new Set([
  '着いたら', '終わったら', '空いたら', 'されて', 'あって', '素晴らしくて', '難しくなく',
  '妥協せず', 'ままにせず', '乗り越えて', '続けて', '配慮して', '保ちながら',
  '確認しました', '承知しました', 'いただき', '利用して',
]);

const PREDICATE_TAIL_TOKENS = /^(です|でした|だ|だよ|だね|か|ね|よ|ください|お願いします|お願いいたします|ございます|いただけます|もらえます|でしょうか|ので|のに|けど|のですが|らしい|そうだ|しまった|てしまった|くれて|と|思います|思う|しています|している|しましょう|いたします|助かります)$/;

function isCausalKaraAt(tiles: ForgeTile[], idx: number): boolean {
  if (tiles[idx]?.text !== 'から' || idx === 0) return false;
  const prev = tiles[idx - 1].text;
  return (
    /(ある|いる|です|ます|ない|たい|高い|いい|だ|た|る)$/.test(prev) &&
    !/[時分円枚人名曜日口駅店館園]$/.test(prev)
  );
}

/**
 * Splits a sentence into ordered clauses at authentic Japanese clause-linking boundaries
 * (conjunctions like ので/のですが/一方で/ため(に)/により/のため/causal から, conditional/te-form
 * linking verbs like 着いたら/配慮して/保ちながら/妥協せず/されて/あって, and non-final copulas).
 * Scrambling is strictly permitted WITHIN a clause, never across clause boundaries!
 */
function splitIntoClauses(tiles: ForgeTile[]): ForgeTile[][] {
  const clauses: ForgeTile[][] = [];
  let cur: ForgeTile[] = [];

  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[i].text;
    const prev = i > 0 ? tiles[i - 1].text : '';
    const next = i + 1 < tiles.length ? tiles[i + 1].text : '';
    const isLast = i === tiles.length - 1;
    cur.push(tiles[i]);

    if (isLast) break;

    // 1. Explicit clause-linking conjunctions
    if (CLAUSE_END_CONJUNCTIONS.has(t) || isCausalKaraAt(tiles, i)) {
      clauses.push(cur);
      cur = [];
      continue;
    }

    // 2. Purpose clause ending in ため / ために
    if (t === 'ため' && next !== 'に') {
      clauses.push(cur);
      cur = [];
      continue;
    }
    if (t === 'に' && prev === 'ため') {
      clauses.push(cur);
      cur = [];
      continue;
    }

    // 3. Non-final linking verb / negative / passive / conditional predicates
    if (CLAUSE_END_NONFINAL_PREDICATES.has(t)) {
      clauses.push(cur);
      cur = [];
      continue;
    }

    // 4. Copula te-form (見事で / 時間通りで) linking two clauses
    if (t === 'で' && (prev === '見事' || prev === '時間通り')) {
      clauses.push(cur);
      cur = [];
      continue;
    }

    // 5. Epistolary framing clause (ご多忙のところ / お忙しいところ)
    if (t === 'ところ') {
      clauses.push(cur);
      cur = [];
      continue;
    }

    // 6. Non-final です separating two statements (e.g. アイリですよろしくお願いします, アイリです予約しています)
    if (t === 'です' && !/^(か|よ|ね)$/.test(next)) {
      clauses.push(cur);
      cur = [];
      continue;
    }

    // 7. Non-final ございます before a separate closing verb/request (ありがとうございます助かります / お願いします)
    if (t === 'ございます') {
      clauses.push(cur);
      cur = [];
      continue;
    }
  }

  if (cur.length > 0) clauses.push(cur);
  return clauses;
}

/**
 * Groups an ordered single-clause sequence of Japanese tiles into intact grammatical bunsetsu phrases:
 * - Keeps `A の B`, `N1 と/や/か N2`, `Adj + Noun`, `もう + 一度`, `大変 + 恐縮ですが`,
 *   `コンセントのある + 席`, `予約している + アイリ`, and multi-particle clusters (`には`, `にも`, `への`) bound.
 * - Keeps the clause-final predicate cluster intact at the end.
 */
function partitionIntoBunsetsu(tiles: ForgeTile[]): string[] {
  const chunks: string[] = [];
  let buf = '';

  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[i].text;
    const prev = i > 0 ? tiles[i - 1].text : '';
    const next = i + 1 < tiles.length ? tiles[i + 1].text : '';

    // Combine 大変 + 恐縮ですが into one fixed opening cushion
    if (i === 0 && t === '大変' && next === '恐縮ですが') {
      buf = t;
      continue;
    }
    if (i === 1 && prev === '大変' && t === '恐縮ですが') {
      chunks.push(buf + t);
      buf = '';
      continue;
    }

    // Opening cushion stands alone at index 0
    if (i === 0 && SENTENCE_OPENERS.has(t)) {
      chunks.push(t);
      continue;
    }

    // Bind もう + 一度 into one adverbial phrase
    if (t === 'もう' && next === '一度') {
      if (buf) {
        chunks.push(buf);
        buf = '';
      }
      buf = t;
      continue;
    }
    if (prev === 'もう' && t === '一度') {
      chunks.push(buf + t);
      buf = '';
      continue;
    }

    // Bind relative-clause `の + ある + 席` (`コンセントのある席`) and `予約 + している + アイリ`
    if (prev === 'ある' && t === '席') {
      buf += t;
    } else if (prev === 'している' && t === 'アイリ') {
      buf += t;
    } else if (t === '予約' && next === 'している') {
      if (buf) {
        chunks.push(buf);
        buf = '';
      }
      buf = t;
      continue;
    } else if (prev === '予約' && t === 'している') {
      buf += t;
      if (next === 'アイリ') continue;
    } else if (
      prev === 'の' ||
      prev === 'な' ||
      prev === 'と' ||
      prev === 'や' ||
      prev === 'という' ||
      (prev === 'か' && i < tiles.length - 1) ||
      ADNOMINAL_MODIFIERS.has(prev) ||
      (prev === 'もっと' && /^(大きい|小さい|多い|長い|短い)$/.test(t))
    ) {
      buf += t;
    } else if (BUNSETSU_CASE_PARTICLES.has(t)) {
      buf += t;
      // Close bunsetsu after a case particle unless followed by another particle (`には`, `にも`, `への`)
      // or a coordinating linker (`と`/`や`/`の`)
      if (!BUNSETSU_CASE_PARTICLES.has(next) && next !== 'の') {
        chunks.push(buf);
        buf = '';
      }
      continue;
    } else if (
      t === 'の' ||
      t === 'な' ||
      t === 'という' ||
      t === 'や' ||
      (t === 'と' && !/^(思う|思います|思いました|言う|言います)$/.test(next)) ||
      (t === 'か' && i < tiles.length - 1)
    ) {
      buf += t;
      continue;
    } else {
      if (buf) {
        chunks.push(buf);
        buf = '';
      }
      buf = t;
    }

    if (
      buf &&
      !BUNSETSU_CASE_PARTICLES.has(next) &&
      next !== 'の' &&
      next !== 'な' &&
      next !== 'と' &&
      next !== 'や' &&
      next !== 'という' &&
      !(next === 'か' && i + 1 < tiles.length - 1) &&
      !ADNOMINAL_MODIFIERS.has(t) &&
      !(t === 'もっと' && /^(大きい|小さい|多い|長い|短い)$/.test(next)) &&
      !(t === 'ある' && next === '席')
    ) {
      if (
        PREDICATE_TAIL_TOKENS.test(next) ||
        (t === 'よろしく' && (next === 'お願いします' || next === 'お願いいたします')) ||
        (t === 'ありがとう' && next === 'ございます') ||
        (t === '確認' && next === 'しましょう') ||
        (t === '判断' && next === 'しましょう') ||
        (t === '予約' && next === 'しています') ||
        (t === '影響' && next === 'しています') ||
        (t === '再調整' && next === 'できます') ||
        (t === '調整' && next === 'いただけます') ||
        (t === '変更' && next === 'できます') ||
        (t === '延期' && next === 'いたします') ||
        (t === '中止' && next === 'いたします') ||
        (t === '相談' && next === 'したい') ||
        (t === '言語化' && next === 'してみよう') ||
        (t === '確認して' && (next === 'いただけます' || next === 'もらえます')) ||
        (t === '預かって' && next === 'もらえます') ||
        (t === '見て' && next === 'もらえます') ||
        (t === '教えて' && next === 'くれて') ||
        (t === '送って' && next === 'くれて') ||
        (t === '忘れて' && next === 'しまった') ||
        (t === '間違えて' && next === 'しまった') ||
        (t === '遅れて' && next === 'しまった') ||
        (t === '温めて' && next === 'ください') ||
        (t === '入れて' && next === 'ください')
      ) {
        continue;
      }
      chunks.push(buf);
      buf = '';
    }
  }
  if (buf) chunks.push(buf);
  return chunks;
}

/**
 * Normalizes a single bunsetsu for symmetric noun coordination checks (`AとBを` === `BとAを`).
 */
function canonicalizeCoordinatedBunsetsu(b: string): string {
  const m = b.match(/^([^のとやがをはにで]+)([とや])([^のとやがをはにで]+)([がをはにで]?)$/);
  if (!m) return b;
  const [, left, sep, right, tail] = m;
  const sorted = [left, right].sort().join(sep);
  return `${sorted}${tail}`;
}

function isClauseValidScramble(expClause: ForgeTile[], usrClause: ForgeTile[]): boolean {
  const expText = expClause.map((t) => t.text).join('');
  const usrText = usrClause.map((t) => t.text).join('');
  if (expText === usrText) return true;

  // Same exact token multiset inside this clause
  const expSorted = expClause.map((t) => t.text).sort().join('|');
  const usrSorted = usrClause.map((t) => t.text).sort().join('|');
  if (expSorted !== usrSorted) return false;

  const expB = partitionIntoBunsetsu(expClause);
  const usrB = partitionIntoBunsetsu(usrClause);

  if (expB.length < 2 || expB.length !== usrB.length) return false;

  // SOV invariant: the final predicate cluster must stay at the end of the clause!
  if (expB[expB.length - 1] !== usrB[usrB.length - 1]) return false;

  // Opener invariant: fixed greetings/cushions stay first!
  const hasFixedOpener = SENTENCE_OPENERS.has(expB[0]);
  if (hasFixedOpener && expB[0] !== usrB[0]) return false;

  const startIdx = hasFixedOpener ? 1 : 0;
  const expMid = expB.slice(startIdx, -1);
  const usrMid = usrB.slice(startIdx, -1);
  if (expMid.length === 0) return false;

  // Middle bunsetsu must match intact (allowing symmetric bare `AとB` / `AやB` swap)
  const expMidKey = expMid.map(canonicalizeCoordinatedBunsetsu).sort().join('|');
  const usrMidKey = usrMid.map(canonicalizeCoordinatedBunsetsu).sort().join('|');
  if (expMidKey !== usrMidKey) return false;

  // Guard 1: Topic + interrogative copula equations (`これ + は + いくら + です + か`) cannot invert
  const hasInterrogative = expClause.some((t) =>
    /^(いくら|どこ|どれ|何|何時|どう)$/.test(t.text)
  );
  if (hasInterrogative && expMid.some((b) => b.endsWith('は')) && usrMid[0] !== expMid[0]) {
    return false;
  }

  // Guard 2: Floating quantifiers (`一つ`, `二つ`, `一枚`, `二枚`) must follow the item/destination they quantify
  for (let i = 0; i < expMid.length; i++) {
    const b = expMid[i];
    if (FLOATING_QUANTIFIERS.has(b) && i > 0) {
      const targetRef = expMid[i - 1];
      const usrQuantIdx = usrMid.indexOf(b);
      const usrRefIdx = usrMid.indexOf(targetRef);
      if (usrQuantIdx !== -1 && usrRefIdx !== -1 && usrQuantIdx < usrRefIdx) {
        return false;
      }
    }
  }

  // Guard 3: Directional `Aから ... Bに / Bまで` preserves origin before destination
  const expKaraIdx = expMid.findIndex((b) => b.endsWith('から'));
  const expDestIdx = expMid.findIndex((b) => b.endsWith('に') || b.endsWith('まで'));
  if (expKaraIdx !== -1 && expDestIdx !== -1 && expKaraIdx < expDestIdx) {
    const usrKaraIdx = usrMid.findIndex((b) => b.endsWith('から'));
    const usrDestIdx = usrMid.findIndex((b) => b.endsWith('に') || b.endsWith('まで'));
    if (usrKaraIdx > usrDestIdx) return false;
  }

  return true;
}

/**
 * Evaluates a learner's snapped Build Forge sentence rail while honoring natural Japanese
 * flexibility (multiple valid bunsetsu orders within each clause, e.g. `東口で五時に会おう` === `五時に東口で会おう`,
 * topic/adverb fronting, symmetric noun lists, and authored route alternates), while strictly enforcing
 * clause boundaries, particle binding, floating-quantifier placement, and SOV predicate finality.
 */
export function evaluateBuildForgeAssembly(
  route: Route,
  drill: ForgeDrill,
  placedTiles: ForgeTile[]
): BuildForgeEvalResult {
  const expectedText = drill.correctTiles.map((t) => t.text).join('');
  const userText = placedTiles.map((t) => t.text).join('');
  const ended = /[。？！]$/.test(userText) ? userText : `${userText}。`;

  if (userText === expectedText) {
    return { ok: true, matchKind: 'exact', assembledSentence: drill.targetSentence };
  }

  // Check if the user assembled an authored valid alternate for this route (same prompt/meaning)
  const authoredAlts = new Set<string>();
  for (const t of [...route.turns, ...route.transfer]) {
    const primary = (t[2] ?? '').replace(/[。、？！?!「」\s]/g, '');
    if (primary === expectedText) {
      for (const alt of t.slice(2)) {
        authoredAlts.add(alt.replace(/[。、？！?!「」\s]/g, ''));
      }
    }
  }
  if (authoredAlts.has(userText)) {
    return {
      ok: true,
      matchKind: 'authored_alternate',
      assembledSentence: ended,
      feedbackEn: 'Natural phrasing! That alternative works just as cleanly in Japanese.',
    };
  }

  const pickedDecoy = placedTiles.find((t) => t.isDecoy);
  if (pickedDecoy) {
    const cleanGloss = pickedDecoy.gloss.replace(/\s*\(trap\)\s*/gi, '').trim();
    return {
      ok: false,
      matchKind: 'decoy',
      assembledSentence: ended,
      feedbackEn: `Watch out for 「${pickedDecoy.text}」 (${cleanGloss}). Swap it out for the marker or ending that fits this sentence.`,
    };
  }

  if (placedTiles.length !== drill.correctTiles.length) {
    return {
      ok: false,
      matchKind: 'length',
      assembledSentence: ended,
      feedbackEn: `This sentence needs ${drill.correctTiles.length} blocks (you placed ${placedTiles.length}).`,
    };
  }

  // Check valid Japanese clause-preserving, bunsetsu-preserving reordering (same exact token multiset!)
  const expectedSorted = drill.correctTiles.map((t) => t.text).sort().join('|');
  const placedSorted = placedTiles.map((t) => t.text).sort().join('|');
  if (expectedSorted === placedSorted) {
    const expClauses = splitIntoClauses(drill.correctTiles);
    const usrClauses = splitIntoClauses(placedTiles);

    if (
      expClauses.length === usrClauses.length &&
      expClauses.every((ec, idx) => isClauseValidScramble(ec, usrClauses[idx]))
    ) {
      return {
        ok: true,
        matchKind: 'alternate_order',
        assembledSentence: ended,
        feedbackEn:
          'Natural Japanese word order! Reordering time, place, adverb, or topic phrases within a clause works cleanly as long as each particle stays with its word and the verb finishes the sentence.',
      };
    }
  }

  // Sharp, helpful syntactic diagnostic
  const expectedLast = drill.correctTiles[drill.correctTiles.length - 1]?.text;
  const userLast = placedTiles[placedTiles.length - 1]?.text;
  if (expectedLast && userLast !== expectedLast) {
    return {
      ok: false,
      matchKind: 'order',
      assembledSentence: ended,
      feedbackEn: `In Japanese, the predicate or ending (「${expectedLast}」) finishes the sentence. Check the order of your blocks.`,
    };
  }
  return {
    ok: false,
    matchKind: 'order',
    assembledSentence: ended,
    feedbackEn:
      'Almost there, keep each particle directly after the word it marks and preserve clause order (for example, time + に, action place + で, and cause before result).',
  };
}
