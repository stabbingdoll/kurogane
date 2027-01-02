/**
 * Core Japanese Sentence-Making Blueprint & Grammar Lab Data.
 *
 * Teaches Japanese from first principles with intuitive spatial/functional sense
 * (NOT dry textbook jargon):
 * - SOV word order & verb-final rhythm
 * - Particles attached behind the word they label
 * - Nouns, い-Adjectives, な-Adjectives, Verbs, & Polite vs Casual register
 * - Subject omission ("context carries I/you")
 * - Interactive sentence-slot builder puzzles with playable `AI.RI` audio
 */

export type GrammarSlotRole =
  | 'greeting'
  | 'name'
  | 'noun'
  | 'question'
  | 'time'
  | 'topic'
  | 'subject'
  | 'particle'
  | 'place'
  | 'object'
  | 'adj'
  | 'verb'
  | 'end';

export const SLOT_ROLE_META: Record<
  GrammarSlotRole,
  { label: string; jp: string; color: string; hint: string }
> = {
  greeting: {
    label: 'Greeting',
    jp: '挨拶',
    color: '#34d399',
    hint: 'Social openers and closers like はじめまして or よろしくお願いします.',
  },
  name: {
    label: 'Name',
    jp: '名前',
    color: '#38bdf8',
    hint: 'A person’s name or role placed directly before です (no は needed after はじめまして).',
  },
  noun: {
    label: 'Item / Noun',
    jp: '名詞',
    color: '#67e8f9',
    hint: 'A thing, item, or pointer word (これ, それ, 袋, 紅茶) before its particle tag.',
  },
  question: {
    label: 'Question',
    jp: '疑問',
    color: '#f59e0b',
    hint: 'Question words like いくら (how much), どこ (where), or 何 (what) sit right inside the blank slot.',
  },
  time: {
    label: 'Time',
    jp: 'いつ',
    color: '#fbbf24',
    hint: 'Usually sits early. Specific hours take に; words like 今日/明日 stand alone.',
  },
  topic: {
    label: 'Topic',
    jp: 'は',
    color: '#38bdf8',
    hint: 'Sets the spotlight: "As for [X]…". Pronounced WA when used as a particle.',
  },
  subject: {
    label: 'Subject',
    jp: 'が',
    color: '#34d399',
    hint: 'Points specifically to the doer, thing wanted (欲しい), or new detail.',
  },
  particle: {
    label: 'Particle',
    jp: '助詞',
    color: '#38bdf8',
    hint: 'Glues directly behind the word before it to mark time, destination, location, or means (に, で, から, まで).',
  },
  place: {
    label: 'Place',
    jp: '場所',
    color: '#60a5fa',
    hint: 'A location or destination (駅, 公園, 駅前, カフェ) placed before its particle tag.',
  },
  object: {
    label: 'Object',
    jp: 'を',
    color: '#f472b6',
    hint: 'Marks the thing the verb directly acts on (pronounced O).',
  },
  adj: {
    label: 'Describe',
    jp: '形',
    color: '#a78bfa',
    hint: 'Modifiers normally go right BEFORE the noun they describe (冷たい紅茶), or act as the predicate at the end.',
  },
  verb: {
    label: 'Action / State',
    jp: '動詞',
    color: '#fb923c',
    hint: 'In standard clauses, the verb or predicate lands at the end, carrying tense and politeness.',
  },
  end: {
    label: 'Ending',
    jp: '語尾',
    color: '#c084fc',
    hint: 'Politeness (です/ます), questions (か), or warmth (ね / よ).',
  },
};

export interface OrderExampleToken {
  text: string;
  reading: string;
  role: GrammarSlotRole;
  note: string;
  /** Core lexical word stripped of its trailing particle glue, when applicable */
  coreWord?: string;
  /** Trailing particle tag glued behind the core word (e.g. に, で, を, は, が) */
  particleTag?: string;
  /** Concise explanation of what that trailing particle glue does */
  particleNote?: string;
}

export interface OrderExample {
  id: string;
  en: string;
  literal: string;
  jpFull: string;
  register?: 'casual' | 'polite' | 'keigo';
  /** Matching Living Japanese conversation route for 1-click practice */
  routeId?: string;
  routeLabel?: string;
  /** Optional natural alternate clause order showing Japanese flexibility while locking the verb at the end */
  altOrder?: {
    indices: number[];
    jpFull: string;
    literal: string;
    note: string;
  };
  /** Optional Casual vs Polite / Keigo contrast pair for the same sentence */
  registerPair?: {
    label: string;
    jp: string;
    reading: string;
    note: string;
  };
  tokens: OrderExampleToken[];
}

export const ORDER_BLUEPRINT_EXAMPLES: OrderExample[] = [
  {
    id: 'ord_exist',
    en: 'I’m at the station now.',
    literal: 'Now · station-[at] · exist.',
    jpFull: '今、駅にいる。',
    register: 'casual',
    routeId: 'locate',
    routeLabel: 'Say where you are',
    altOrder: {
      indices: [1, 0, 2],
      jpFull: '駅に今いる。',
      literal: 'Station-[at] · now · exist.',
      note: 'Because に travels glued to 駅, you can front the place to emphasize where you are while いる stays locked at the end.',
    },
    registerPair: {
      label: 'Polite version',
      jp: '今、駅にいます。',
      reading: 'いま、えきにいます',
      note: 'Swap only the final verb いる -> います to make the entire sentence polite.',
    },
    tokens: [
      { text: '今', reading: 'いま', role: 'time', note: 'Relative time; no に needed.', coreWord: '今' },
      {
        text: '駅に',
        reading: 'えきに',
        role: 'place',
        note: 'に attaches BEHIND 駅 to pin location.',
        coreWord: '駅',
        particleTag: 'に',
        particleNote: 'Location pin for existence verbs like いる / ある.',
      },
      { text: 'いる', reading: 'いる', role: 'verb', note: 'Action/existence lands last. “I” is omitted because context already knows.', coreWord: 'いる' },
    ],
  },
  {
    id: 'ord_wait',
    en: 'I’ll wait in front of the station at three.',
    literal: '3:00-[at] · station-front-[at action] · wait.',
    jpFull: '三時に駅前で待つ。',
    register: 'casual',
    routeId: 'wait',
    routeLabel: 'Meet at the gate',
    altOrder: {
      indices: [1, 0, 2],
      jpFull: '駅前で三時に待つ。',
      literal: 'Station-front-[at action] · 3:00-[at] · wait.',
      note: 'Time (三時に) and Place (駅前で) swap cleanly with zero ambiguity because their particles carry their roles.',
    },
    registerPair: {
      label: 'Polite version',
      jp: '三時に駅前で待ちます。',
      reading: 'さんじにえきまえでまちます',
      note: 'Only the final verb shifts (待つ -> 待ちます); all earlier slots stay identical.',
    },
    tokens: [
      {
        text: '三時に',
        reading: 'さんじに',
        role: 'time',
        note: 'Exact hour takes に behind it.',
        coreWord: '三時',
        particleTag: 'に',
        particleNote: 'Pins a specific point on the clock.',
      },
      {
        text: '駅前で',
        reading: 'えきまえで',
        role: 'place',
        note: 'Waiting is an action → で (not に!).',
        coreWord: '駅前',
        particleTag: 'で',
        particleNote: 'Action stage marker for doing something at a place.',
      },
      { text: '待つ', reading: 'まつ', role: 'verb', note: 'Verb closes the sentence.', coreWord: '待つ' },
    ],
  },
  {
    id: 'ord_tea',
    en: 'I’ll drink cold black tea at the café.',
    literal: 'Café-[at] · cold · tea-[obj] · drink.',
    jpFull: 'カフェで冷たい紅茶を飲む。',
    register: 'casual',
    routeId: 'drinks',
    routeLabel: 'Order at the café',
    altOrder: {
      indices: [1, 2, 0, 3],
      jpFull: '冷たい紅茶をカフェで飲む。',
      literal: 'Cold · tea-[obj] · café-[at] · drink.',
      note: 'The modifier 冷たい stays glued ahead of 紅茶を as one unit, while that whole object unit can move before カフェで.',
    },
    registerPair: {
      label: 'Polite version',
      jp: 'カフェで冷たい紅茶を飲みます。',
      reading: 'かふぇでつめたいこうちゃをのみます',
      note: 'Shift 飲む -> 飲みます at the tail for polite café speech.',
    },
    tokens: [
      {
        text: 'カフェで',
        reading: 'かふぇで',
        role: 'place',
        note: 'Place where drinking happens → で.',
        coreWord: 'カフェ',
        particleTag: 'で',
        particleNote: 'Marks the venue where the activity takes place.',
      },
      { text: '冷たい', reading: 'つめたい', role: 'adj', note: 'い-adjective snaps straight before the noun.', coreWord: '冷たい' },
      {
        text: '紅茶を',
        reading: 'こうちゃを',
        role: 'object',
        note: 'を labels the thing being drunk.',
        coreWord: '紅茶',
        particleTag: 'を',
        particleNote: 'Direct object arrow pointing straight into 飲む.',
      },
      { text: '飲む', reading: 'のむ', role: 'verb', note: 'Polite version simply swaps 飲む → 飲みます.', coreWord: '飲む' },
    ],
  },
  {
    id: 'ord_ask',
    en: 'Where is the ticket gate?',
    literal: 'Gate-[topic] · where · is · [?].',
    jpFull: '改札はどこですか。',
    register: 'polite',
    routeId: 'ask',
    routeLabel: 'Ask for directions',
    registerPair: {
      label: 'Casual version',
      jp: '改札、どこ？',
      reading: 'かいさつ、どこ',
      note: 'With friends, drop ですか and raise your intonation on どこ？',
    },
    tokens: [
      {
        text: '改札は',
        reading: 'かいさつは',
        role: 'topic',
        note: 'は sets the spotlight: “As for the gate…”',
        coreWord: '改札',
        particleTag: 'は',
        particleNote: 'Pronounced wa; sets the topic you are asking about.',
      },
      { text: 'どこ', reading: 'どこ', role: 'question', note: 'Question word fills the exact blank slot!', coreWord: 'どこ' },
      { text: 'です', reading: 'です', role: 'verb', note: 'Polite “is” keeps the question respectful.', coreWord: 'です' },
      { text: 'か', reading: 'か', role: 'end', note: 'か turns a polite statement into a question.', particleTag: 'か', particleNote: 'Polite spoken question mark.' },
    ],
  },
  {
    id: 'ord_reason',
    en: 'Because it is raining, let’s wait inside the café.',
    literal: 'Rain-[subj] · falling · because · café-[at] · let’s-wait.',
    jpFull: '雨が降っているので、カフェで待ちましょう。',
    register: 'polite',
    routeId: 'rain',
    routeLabel: 'Wait out the rain',
    registerPair: {
      label: 'Casual version',
      jp: '雨が降ってるから、カフェで待とう。',
      reading: 'あめがふってるから、かふぇでまとう',
      note: 'Casual speech compresses ている -> てる, swaps ので -> から, and shifts 待ちましょう -> 待とう.',
    },
    tokens: [
      {
        text: '雨が',
        reading: 'あめが',
        role: 'subject',
        note: 'Weather phenomena take が.',
        coreWord: '雨',
        particleTag: 'が',
        particleNote: 'Marks natural events and subjects happening on their own.',
      },
      {
        text: '降っているので',
        reading: 'ふっているので',
        role: 'verb',
        note: 'ので links a gentle, objective reason before the main clause.',
        coreWord: '降っている',
        particleTag: 'ので',
        particleNote: 'Soft reason bridge (“because / since”) before the result clause.',
      },
      {
        text: 'カフェで',
        reading: 'かふぇで',
        role: 'place',
        note: 'Waiting is an activity -> stage marker で.',
        coreWord: 'カフェ',
        particleTag: 'で',
        particleNote: 'Action stage where waiting takes place.',
      },
      { text: '待ちましょう', reading: 'まちましょう', role: 'verb', note: 'ましょう is polite “let’s” and closes the whole sentence.', coreWord: '待ちましょう' },
    ],
  },
  {
    id: 'ord_chain',
    en: 'I’ll stop by the library and then go home.',
    literal: 'Library-[to] · stop-by-and · home-[to] · return.',
    jpFull: '図書館に寄ってから、家に帰る。',
    register: 'casual',
    routeId: 'books',
    routeLabel: 'Stop by the library',
    registerPair: {
      label: 'Polite version',
      jp: '図書館に寄ってから、家に帰ります。',
      reading: 'としょかんによってから、いえにかえります',
      note: 'The てから link stays plain; only the final verb 帰る -> 帰ります sets politeness for the whole chain.',
    },
    tokens: [
      {
        text: '図書館に',
        reading: 'としょかんに',
        role: 'place',
        note: '寄る (drop by) takes destination に.',
        coreWord: '図書館',
        particleTag: 'に',
        particleNote: 'Destination pin for stopping by a location.',
      },
      {
        text: '寄ってから',
        reading: 'よってから',
        role: 'verb',
        note: 'て-form + から chains actions in strict chronological order (“after doing A…”).',
        coreWord: '寄って',
        particleTag: 'から',
        particleNote: 'Locks chronological sequence: finish A first, then do B.',
      },
      {
        text: '家に',
        reading: 'いえに',
        role: 'place',
        note: 'Destination home -> に.',
        coreWord: '家',
        particleTag: 'に',
        particleNote: 'Destination pin paired with 帰る.',
      },
      { text: '帰る', reading: 'かえる', role: 'verb', note: 'The final verb sets tense and politeness for the whole chain.', coreWord: '帰る' },
    ],
  },
  {
    id: 'ord_modifier',
    en: 'The book I bought yesterday was really interesting.',
    literal: '[Yesterday · bought] · book-[topic] · very · was-interesting.',
    jpFull: '昨日買った本はとても面白かった。',
    register: 'casual',
    routeId: 'small_talk',
    routeLabel: 'Chat about favorites',
    registerPair: {
      label: 'Polite version',
      jp: '昨日買った本はとても面白かったです。',
      reading: 'きのうかったほんはとてもおもしろかったです',
      note: 'Relative clauses before a noun stay plain (昨日買った); add です at the very end for politeness.',
    },
    tokens: [
      { text: '昨日買った', reading: 'きのうかった', role: 'adj', note: 'Whole clauses sit directly BEFORE the noun they modify with no “that/which” word!', coreWord: '昨日買った' },
      {
        text: '本は',
        reading: 'ほんは',
        role: 'topic',
        note: 'The modified noun phrase becomes the topic with は.',
        coreWord: '本',
        particleTag: 'は',
        particleNote: 'Frames the entire phrase “the book I bought yesterday” as the topic.',
      },
      { text: 'とても', reading: 'とても', role: 'adj', note: 'Degree adverb sits right before the adjective.', coreWord: 'とても' },
      { text: '面白かった', reading: 'おもしろかった', role: 'verb', note: 'い-adjective past tense (い -> かった) closes the sentence.', coreWord: '面白かった' },
    ],
  },
  {
    id: 'ord_think',
    en: 'I think this plan is the most natural.',
    literal: 'This · plan-[subj] · most · natural · [quote] · think.',
    jpFull: 'この案が一番自然だと思います。',
    register: 'polite',
    routeId: 'share_opinion',
    routeLabel: 'Share an opinion',
    registerPair: {
      label: 'Casual version',
      jp: 'この案が一番自然だと思う。',
      reading: 'このあんがいちばんしぜんだとおもう',
      note: 'Only 思います -> 思う shifts; the inner quote already uses plain 自然だ.',
    },
    tokens: [
      {
        text: 'この案が',
        reading: 'このあんが',
        role: 'subject',
        note: 'Inside a quoted thought, が spotlights the specific candidate.',
        coreWord: 'この案',
        particleTag: 'が',
        particleNote: 'Highlights this specific option among alternatives.',
      },
      { text: '一番自然だ', reading: 'いちばんしぜんだ', role: 'adj', note: 'Plain form (だ) is required right before the quoting particle と.', coreWord: '自然' },
      { text: 'と', reading: 'と', role: 'particle', note: 'と acts like closing quotation marks before 思う or 言う.', particleTag: 'と', particleNote: 'Wraps the preceding thought cleanly before 思う.' },
      { text: '思います', reading: 'おもいます', role: 'verb', note: 'Politeness lives cleanly on the final verb 思います.', coreWord: '思います' },
    ],
  },
  {
    id: 'ord_want',
    en: 'This weekend I want to read a short novel slowly.',
    literal: 'Weekend-[at] · slowly · novel-[obj] · want-to-read.',
    jpFull: '週末にゆっくり小説を読みたい。',
    register: 'casual',
    routeId: 'anime_review',
    routeLabel: 'Talk about stories',
    altOrder: {
      indices: [0, 2, 1, 3],
      jpFull: '週末に小説をゆっくり読みたい。',
      literal: 'Weekend-[at] · novel-[obj] · slowly · want-to-read.',
      note: 'Because を tags 小説 clearly as the object, ゆっくり can sit before 小説を or right before 読みたい.',
    },
    registerPair: {
      label: 'Polite version',
      jp: '週末にゆっくり小説を読みたいです。',
      reading: 'しゅうまつにゆっくりしょうせつをよみたいです',
      note: '〜たい behaves like an い-adjective: simply add です at the end for polite speech.',
    },
    tokens: [
      {
        text: '週末に',
        reading: 'しゅうまつに',
        role: 'time',
        note: 'Time anchor leads the sentence.',
        coreWord: '週末',
        particleTag: 'に',
        particleNote: 'Time anchor pointing to this weekend.',
      },
      { text: 'ゆっくり', reading: 'ゆっくり', role: 'adj', note: 'Manner adverb paints how you want to do the action.', coreWord: 'ゆっくり' },
      {
        text: '小説を',
        reading: 'しょうせつを',
        role: 'object',
        note: 'Direct object takes を (or が for strong focus with 〜たい).',
        coreWord: '小説',
        particleTag: 'を',
        particleNote: 'Direct object being read.',
      },
      { text: '読みたい', reading: 'よみたい', role: 'verb', note: 'ます-stem + たい turns any verb into “want to [verb]”.', coreWord: '読みたい' },
    ],
  },
  {
    id: 'ord_keigo',
    en: 'I have reviewed the document you sent.',
    literal: 'Received · document-[obj] · humbly-viewed.',
    jpFull: 'お送りいただいた資料を拝見しました。',
    register: 'keigo',
    routeId: 'keigo_workplace',
    routeLabel: 'Client correspondence',
    registerPair: {
      label: 'Everyday polite version',
      jp: '送ってくれた資料を見ました。',
      reading: 'おくってくれたしりょうをみました',
      note: 'Same SOV blueprint! Only the lexical verbs upgrade: 送ってくれた -> お送りいただいた, 見ました -> 拝見しました.',
    },
    tokens: [
      { text: 'お送りいただいた', reading: 'おおくりいただいた', role: 'adj', note: 'Polite modifier clause (“that you kindly sent”) sits before 資料.', coreWord: 'お送りいただいた' },
      {
        text: '資料を',
        reading: 'しりょうを',
        role: 'object',
        note: 'Direct object of viewing -> を.',
        coreWord: '資料',
        particleTag: 'を',
        particleNote: 'Object marker stays identical even in formal keigo!',
      },
      { text: '拝見しました', reading: 'はいけんしました', role: 'verb', note: 'Humble verb 拝見する lowers your own action to show respect for the sender.', coreWord: '拝見しました' },
    ],
  },
];

export interface ParticleLesson {
  particle: string;
  spoken: string;
  coreSense: string;
  visualAnalogy: string;
  /** Optional Living grammarWeaknesses trap tag cooled when quiz is solved */
  trapTag?: string;
  contrastTitle?: string;
  contrastRight?: { jp: string; reading: string; en: string };
  contrastWrong?: { jp: string; reading: string; en: string; why: string };
  examples: Array<{ jp: string; reading: string; en: string }>;
  quiz: {
    promptEn: string;
    /** Natural English translation of the complete target Japanese sentence (distinct from instructional promptEn) */
    translationEn?: string;
    before: string;
    after: string;
    options: string[];
    answer: string;
    explain: string;
  };
}

export const PARTICLE_LESSONS: ParticleLesson[] = [
  {
    particle: 'は',
    spoken: 'Pronounced 「わ」',
    coreSense: 'Topic Spotlight: “As for [X]…”',
    visualAnalogy: 'Like tapping a label on the whiteboard before saying something about it.',
    trapTag: 'particle_wa_ga',
    examples: [
      { jp: '改札はどこですか。', reading: 'かいさつはどこですか', en: 'As for the ticket gate, where is it?' },
      { jp: '今日は難しいです。', reading: 'きょうはむずかしいです', en: 'As for today, it’s difficult.' },
    ],
    quiz: {
      promptEn: 'Set “the entrance” as the topic you are asking about:',
      translationEn: 'Where is the entrance?',
      before: '入口',
      after: 'どこですか。',
      options: ['は', 'を', 'で'],
      answer: 'は',
      explain: 'は puts the spotlight on 入口 (“As for the entrance, where is it?”).',
    },
  },
  {
    particle: 'が',
    spoken: 'Subject Pointer',
    coreSense: 'Points directly at the thing that EXISTS, happens, or is wanted',
    visualAnalogy: 'Like shining a laser pointer right on the exact item in front of you.',
    trapTag: 'particle_wa_ga',
    contrastTitle: 'Use が (NOT を) with 欲しい & 必要',
    contrastRight: { jp: '赤いペンが欲しい。', reading: 'あかいぺんがほしい', en: 'I want a red pen.' },
    contrastWrong: {
      jp: '赤いペンを欲しい。',
      reading: 'あかいぺんをほしい',
      en: 'Unnatural',
      why: '欲しい describes a feeling/state, not an action hitting an object, so it pairs with が.',
    },
    examples: [
      { jp: '電車が遅れている。', reading: 'でんしゃがおくれている', en: 'The train (specifically) is delayed.' },
      { jp: '電池が切れそう。', reading: 'でんちがきれそう', en: 'My battery is about to run out.' },
    ],
    quiz: {
      promptEn: 'Say you want a black pen:',
      translationEn: 'I want a black pen.',
      before: '黒いペン',
      after: '欲しい。',
      options: ['が', 'を', 'で'],
      answer: 'が',
      explain: 'Wants and needs (欲しい / 必要) typically mark the desired thing with が (or は when contrasting).',
    },
  },
  {
    particle: 'に vs で',
    spoken: 'Pin vs Stage',
    coreSense: 'に = resting point / destination · で = stage where an action happens',
    visualAnalogy: 'に is a map pin you stand on or walk toward. で is the stage floor where you DO something.',
    trapTag: 'ni_vs_de',
    contrastTitle: 'The #1 Beginner Trap',
    contrastRight: { jp: '駅にいる。 / 駅で待つ。', reading: 'えきにいる / えきでまつ', en: 'At the station (exist) / Wait at the station (action).' },
    contrastWrong: {
      jp: '駅でいる。 / 駅に待つ。',
      reading: 'えきでいる / えきにまつ',
      en: 'Reversed particles',
      why: 'Being alive at a place (いる) takes に. Doing an activity there (待つ, 食べる, 買う) takes で.',
    },
    examples: [
      { jp: '今、公園にいる。', reading: 'いま、こうえんにいる', en: 'I’m at the park right now. (location → に)' },
      { jp: '三時に着く。', reading: 'さんじにつく', en: 'I arrive at 3:00. (exact time / destination → に)' },
      { jp: 'カフェで会おう。', reading: 'かふぇであおう', en: 'Let’s meet at the café. (activity → で)' },
    ],
    quiz: {
      promptEn: 'Say “I’m waiting at the ticket gate”:',
      translationEn: 'I’m waiting at the ticket gate.',
      before: '改札',
      after: '待ってるよ。',
      options: ['で', 'に', 'を'],
      answer: 'で',
      explain: 'Waiting (待つ) is an action you perform there, so the stage marker is で.',
    },
  },
  {
    particle: 'を',
    spoken: 'Pronounced 「お」',
    coreSense: 'Direct Object: the thing receiving the action',
    visualAnalogy: 'An arrow shooting from the verb straight onto the item.',
    examples: [
      { jp: '写真を撮ってもいい？', reading: 'しゃしんをとってもいい', en: 'May I take a photo?' },
      { jp: '傘を借りてもいい？', reading: 'かさをかりてもいい', en: 'May I borrow an umbrella?' },
    ],
    quiz: {
      promptEn: 'Ask to borrow an umbrella:',
      translationEn: 'May I borrow an umbrella?',
      before: '傘',
      after: '借りてもいい？',
      options: ['を', 'に', 'が'],
      answer: 'を',
      explain: '借りる acts directly on the umbrella, so を attaches behind 傘.',
    },
  },
  {
    particle: 'に (choose)',
    spoken: 'Decide on X',
    coreSense: '「X にする」 = “I’ll settle on X”',
    visualAnalogy: 'Choosing points your decision onto X, so it uses the target marker に.',
    trapTag: 'ni_vs_de',
    contrastTitle: 'Choose vs Action',
    contrastRight: { jp: '紅茶にする。', reading: 'こうちゃにする', en: 'I’ll go with tea.' },
    contrastWrong: {
      jp: '紅茶をにする。',
      reading: 'こうちゃをにする',
      en: 'Doubled particle',
      why: 'Never stack を and に. Use にする to choose; use を注文する for the action “order”.',
    },
    examples: [
      { jp: '冷たい紅茶にする。', reading: 'つめたいこうちゃにする', en: 'I’ll have cold tea.' },
      { jp: '四時にしよう。', reading: 'よじにしよう', en: 'Let’s make it four o’clock.' },
    ],
    quiz: {
      promptEn: 'Decide on coffee at a café:',
      translationEn: 'I’ll go with coffee.',
      before: 'コーヒー',
      after: 'する。',
      options: ['に', 'を', 'は'],
      answer: 'に',
      explain: '「Xにする」 is the natural Japanese way to settle on an order or plan.',
    },
  },
  {
    particle: 'から / まで / までに',
    spoken: 'Time & Range',
    coreSense: 'から = starting point · まで = ongoing until · までに = one-shot deadline',
    visualAnalogy: 'まで holds a line open (“wait until 5”). までに stamps one checkmark before it (“return BY Friday”).',
    trapTag: 'made_vs_madeni',
    examples: [
      { jp: '雨が止むまで待つ。', reading: 'あめがやむまでまつ', en: 'Wait until the rain stops. (ongoing)' },
      { jp: '金曜日までに返す。', reading: 'きんようびまでにかえす', en: 'Return it by Friday. (single deadline)' },
      { jp: '東口から西口に変更。', reading: 'ひがしぐちからにしぐちにへんこう', en: 'Changed from east exit to west exit.' },
    ],
    quiz: {
      promptEn: 'Promise to return a book BY Wednesday (single deadline):',
      translationEn: 'I’ll return it by Wednesday, okay?',
      before: '水曜日',
      after: '返すね。',
      options: ['までに', 'まで', 'から'],
      answer: 'までに',
      explain: 'Returning a book happens once before the deadline, so add に → までに.',
    },
  },
  {
    particle: 'か / ね / よ',
    spoken: 'Tone Endings',
    coreSense: 'か = polite question · ね = shared warmth (“right?”) · よ = sharing new info',
    visualAnalogy: 'Sentence endings act like facial expressions at the end of a Japanese sentence.',
    trapTag: 'desu_register',
    examples: [
      { jp: '南口はどこですか。', reading: 'みなみぐちはどこですか', en: 'Where is the south exit? (polite question)' },
      { jp: '着いたら連絡してね。', reading: 'ついたられんらくしてね', en: 'Message me when you arrive, okay?' },
      { jp: '今、学校にいるよ。', reading: 'いま、がっこうにいるよ', en: 'I’m at school right now, just so you know.' },
    ],
    quiz: {
      promptEn: 'Finish a polite question asking where the café is:',
      translationEn: 'Where is the café?',
      before: 'カフェはどこです',
      after: '。',
      options: ['か', 'よ', 'を'],
      answer: 'か',
      explain: 'In polite speech (です/ます), か marks the question cleanly.',
    },
  },
  {
    particle: 'の / んだ',
    spoken: 'Link & Explanation',
    coreSense: 'の glues Noun A to Noun B (“A’s B”) · 〜んです / んだ adds warm explanation or asks “what’s going on?”',
    visualAnalogy: 'の is a brass connector bolt between two nouns, or a lens saying “here is the backstory.”',
    trapTag: 'no_nominalizer',
    contrastTitle: 'Plain Fact vs. Explanatory んです',
    contrastRight: { jp: '電車が遅れているんです。', reading: 'でんしゃがおくれているんです', en: 'It’s because the train is delayed (giving context).' },
    contrastWrong: {
      jp: '静かのカフェ。',
      reading: 'しずかのかふぇ',
      en: 'Wrong connector',
      why: 'の links Noun + Noun (駅のカフェ). な-adjectives like 静か take な (静かなカフェ), not の.',
    },
    examples: [
      { jp: '駅前のカフェが静かだよ。', reading: 'えきまえのかふぇがしずかだよ', en: 'The café in front of the station is quiet.' },
      { jp: '冷たいのにする。', reading: 'つめたいのにする', en: 'I’ll go with the cold one. (の = “one”)' },
      { jp: '少し疲れているんです。', reading: 'すこしつかれているんです', en: 'I’m actually a little tired (explaining why).' },
    ],
    quiz: {
      promptEn: 'Say “a seat by the window” (window-side’s seat):',
      translationEn: 'A window seat, please.',
      before: '窓側',
      after: '席をお願いします。',
      options: ['の', 'を', 'で'],
      answer: 'の',
      explain: '窓側 (noun) + の + 席 (noun) links two nouns cleanly.',
    },
  },
  {
    particle: 'も',
    spoken: 'Also / Even',
    coreSense: 'Replaces は, が, or を to mean “also / too”; pairs with question words for “nobody / nothing”',
    visualAnalogy: 'A magnet that says “include this one in the same bucket too.”',
    trapTag: 'particle_mo',
    contrastTitle: 'Never Stack は + も or を + も',
    contrastRight: { jp: '紅茶も好きです。', reading: 'こうちゃもすきです', en: 'I like black tea too.' },
    contrastWrong: {
      jp: '紅茶はも好きです。',
      reading: 'こうちゃはもすきです',
      en: 'Doubled particle',
      why: 'も swallows は, が, and を completely. (With に or で, keep them: 駅にも, カフェでも.)',
    },
    examples: [
      { jp: 'こちらも人気ですよ。', reading: 'こちらもにんきですよ', en: 'This one is popular too.' },
      { jp: '土曜日も大丈夫です。', reading: 'どようびもだいじょうぶです', en: 'Saturday works as well.' },
      { jp: '何も問題ありません。', reading: 'なにももんだいありません', en: 'There is no problem at all.' },
    ],
    quiz: {
      promptEn: 'Say “I’m free on Sunday too” (replacing は cleanly):',
      translationEn: 'I’m free on Sunday too.',
      before: '日曜日',
      after: '空いているよ。',
      options: ['も', 'はも', 'をも'],
      answer: 'も',
      explain: 'も replaces は directly without stacking.',
    },
  },
  {
    particle: 'だけ / しか〜ない',
    spoken: 'Neutral Only vs. “Nothing But”',
    coreSense: 'だけ = neutral “just/only” · しか + negative verb = “only (feels scarce / nothing else)”',
    visualAnalogy: 'だけ calmly circles one item. しか〜ない sighs “there is nothing except this one.”',
    trapTag: 'dake_vs_shika',
    contrastTitle: 'しか MUST End in Negative',
    contrastRight: { jp: 'あと五分しかない。', reading: 'あとごふんしかない', en: 'There are only five minutes left!' },
    contrastWrong: {
      jp: 'あと五分しかある。',
      reading: 'あとごふんしかある',
      en: 'Missing negative',
      why: 'しか always pairs with a negative ending (ない / ません). Use だけ with affirmative verbs.',
    },
    examples: [
      { jp: '少しだけ休もう。', reading: 'すこしだけやすもう', en: 'Let’s rest just a little.' },
      { jp: '現金しか使えません。', reading: 'げんきんしかつかえません', en: 'Only cash is accepted here.' },
    ],
    quiz: {
      promptEn: 'Emphasize “Only cash can be used here” (note the negative verb 使えません):',
      translationEn: 'Only cash is accepted here.',
      before: '現金',
      after: '使えません。',
      options: ['しか', 'だけ', 'まで'],
      answer: 'しか',
      explain: 'しか pairs with negative 使えません to express “nothing except cash.”',
    },
  },
  {
    particle: 'へ vs に',
    spoken: 'Heading Toward vs. Pinpoint Arrival',
    coreSense: 'へ (pronounced え) feels directional (“toward”) · に pins the exact destination',
    visualAnalogy: 'へ is a compass arrow pointing toward Kyoto. に is the GPS pin dropped on Kyoto Station.',
    trapTag: 'ni_vs_de',
    examples: [
      { jp: '明日から大阪へ出張します。', reading: 'あしたからおおさかへしゅっちょうします', en: 'I’m heading to Osaka on a business trip tomorrow.' },
      { jp: 'こちらへどうぞ。', reading: 'こちらへどうぞ', en: 'Right this way, please.' },
      { jp: '三時に駅に着く。', reading: 'さんじにえきにつく', en: 'I’ll arrive at the station at three. (exact pin -> に)' },
    ],
    quiz: {
      promptEn: 'Welcome a guest politely with “Right this way, please”:',
      translationEn: 'Right this way, please.',
      before: 'こちら',
      after: 'どうぞ。',
      options: ['へ', 'を', 'で'],
      answer: 'へ',
      explain: 'へ (pronounced え) smoothly points direction in polite phrases like こちらへどうぞ.',
    },
  },
  {
    particle: 'と / や / とか',
    spoken: 'Complete vs. Open Lists',
    coreSense: 'と = complete list (“A and B”) or “with someone” · や = open sample (“A, B, etc.”) · とか = casual sampling',
    visualAnalogy: 'と seals the box around every item named. や leaves the box lid open for more.',
    trapTag: 'list_particles',
    examples: [
      { jp: '友達とカフェで話す。', reading: 'ともだちとかふぇではなす', en: 'Talk at a café with a friend.' },
      { jp: 'ニュースや小説を読む。', reading: 'にゅーすやしょうせつをよむ', en: 'Read news, novels, and things like that.' },
      { jp: 'お茶とかコーヒーとかあるよ。', reading: 'おちゃとかこーひーとかあるよ', en: 'We have tea, coffee, stuff like that.' },
    ],
    quiz: {
      promptEn: 'Give an open sample list: “I read news, articles, and such”:',
      translationEn: 'I often read news, articles, and things like that.',
      before: 'ニュース',
      after: '記事をよく読みます。',
      options: ['や', 'を', 'に'],
      answer: 'や',
      explain: 'や implies an open sampling (“news, articles, and the like”), softer than exhaustive と.',
    },
  },
  {
    particle: 'より / ほど',
    spoken: 'Comparisons',
    coreSense: 'A より B のほうが = “B is more … than A” · A ほど〜ない = “not as … as A”',
    visualAnalogy: 'より sets the baseline you beat; ほど sets the ceiling you do not quite reach.',
    trapTag: 'comparison_yori',
    examples: [
      { jp: 'バスより電車の方が速い。', reading: 'ばすよりでんしゃのほうがはやい', en: 'The train is faster than the bus.' },
      { jp: '思ったほど難しくない。', reading: 'おもったほどむずかしくない', en: 'It’s not as hard as I thought.' },
    ],
    quiz: {
      promptEn: 'Say “The east exit is closer than the west exit”:',
      translationEn: 'The east exit is closer than the west exit.',
      before: '西口',
      after: '東口の方が近いよ。',
      options: ['より', 'ほど', 'まで'],
      answer: 'より',
      explain: 'Place より right behind the baseline being compared against (西口より).',
    },
  },
  {
    particle: '〜ている',
    spoken: 'Ongoing Action & Resultant State',
    coreSense: 'Action verbs -> “doing right now” · Instant change verbs (結婚する, 住む, 知る, 開く) -> “is in that resulting state”',
    visualAnalogy: 'A camera holding the shutter open: either capturing motion in progress or the state left behind.',
    trapTag: 'teiru_state',
    contrastTitle: 'Know = 知っている (Not 知る)',
    contrastRight: { jp: 'このお店を知っています。', reading: 'このおみせをしっています', en: 'I know this shop.' },
    contrastWrong: {
      jp: 'このお店を知ります。',
      reading: 'このおみせをしります',
      en: 'Sounds like “I will find out”',
      why: '知る means the moment of coming to know; being in the state of knowing is 知っている (negative: 知らない).',
    },
    examples: [
      { jp: '今、駅前で待っている。', reading: 'いま、えきまえでまっている', en: 'I’m waiting in front of the station right now.' },
      { jp: 'お店は九時まで開いています。', reading: 'おみせはくじまであいています', en: 'The shop stays open until nine.' },
    ],
    quiz: {
      promptEn: 'Say politely “I know that cafe” (state of knowing):',
      translationEn: 'I know that café.',
      before: 'そのカフェを',
      after: '。',
      options: ['知っています', '知ります', '知りました'],
      answer: '知っています',
      explain: 'Holding knowledge right now uses the resultant state 〜ている -> 知っています.',
    },
  },
  {
    particle: '〜てみる / ておく / てしまう',
    spoken: 'Try · Prep · Oops/Finish',
    coreSense: 'てみる = try doing · ておく = do in advance · てしまう (ちゃう) = accidentally or completely finish',
    visualAnalogy: 'Three power attachments you snap onto any て-form verb to add rich everyday nuance.',
    trapTag: 'te_auxiliaries',
    examples: [
      { jp: '新しい表現を使ってみる。', reading: 'あたらしいひょうげんをつかってみる', en: 'Try using a new expression.' },
      { jp: '事前に地図を調べておく。', reading: 'じぜんにちずをしらべておく', en: 'Look up the map ahead of time.' },
      { jp: '傘を電車に忘れてしまった。', reading: 'かさをでんしゃにわすれてしまった', en: 'I accidentally left my umbrella on the train.' },
    ],
    quiz: {
      promptEn: 'Say “I’ll check the train time in advance” (preparation):',
      translationEn: 'I’ll check the time while I have a moment.',
      before: '今のうちに時間を調べ',
      after: '。',
      options: ['ておく', 'てしまう', 'てみる'],
      answer: 'ておく',
      explain: '〜ておく expresses doing something ahead of time so you are ready later.',
    },
  },
  {
    particle: 'あげる / くれる / もらう',
    spoken: 'Direction of Favors',
    coreSense: 'あげる = I give outward · くれる = someone kindly does for ME · もらう = I receive a favor from someone',
    visualAnalogy: 'Think of arrows around YOU: outward = あげる, inward to you = くれる, pulling in = もらう.',
    trapTag: 'giving_receiving',
    contrastTitle: 'Never Use あげる Toward Yourself',
    contrastRight: { jp: '友達が駅まで来てくれた。', reading: 'ともだちがえきまできてくれた', en: 'My friend kindly came to the station for me.' },
    contrastWrong: {
      jp: '友達が駅まで来てあげた。',
      reading: 'ともだちがえきまできてあげた',
      en: 'Reversed perspective',
      why: 'When someone does something nice for YOU, always use くれる (never あげる).',
    },
    examples: [
      { jp: '教えてくれてありがとう。', reading: 'おしえてくれてありがとう', en: 'Thanks for telling me.' },
      { jp: '先輩に資料を見てもらった。', reading: 'せんぱいにしりょうをみてもらった', en: 'I had my senior look over the document.' },
    ],
    quiz: {
      promptEn: 'Thank a friend warmly: “Thanks for waiting for me!”',
      translationEn: 'Thanks for waiting for me.',
      before: '待って',
      after: 'ありがとう。',
      options: ['くれて', 'あげて', 'もらって'],
      answer: 'くれて',
      explain: 'Your friend performed the favor toward you, so 〜てくれてありがとう is the exact natural phrase.',
    },
  },
  {
    particle: 'たら / ば / なら / と',
    spoken: '4 Japanese “If / When” Tools',
    coreSense: 'たら = all-purpose “if/when (once A happens)” · ば = general condition · なら = “if it’s A (picking up their topic)” · と = automatic result',
    visualAnalogy: 'When in doubt in daily speech, たら is your reliable Swiss Army knife; なら responds to what someone just said.',
    trapTag: 'conditionals',
    examples: [
      { jp: '駅に着いたら連絡してね。', reading: 'えきについたられんらくしてね', en: 'Message me once you reach the station.' },
      { jp: 'このボタンを押すと開きます。', reading: 'このぼたんをおすとあきます', en: 'Press this button and it opens automatically.' },
      { jp: '静かなカフェなら駅裏がいいよ。', reading: 'しずかなかふぇならえきうらがいいよ', en: 'If it’s a quiet café you want, behind the station is great.' },
    ],
    quiz: {
      promptEn: 'Pick up your friend’s topic: “If it’s black tea you like, this shop is great”:',
      translationEn: 'If it’s black tea you’re looking for, I recommend this shop.',
      before: '紅茶',
      after: '、このお店がおすすめだよ。',
      options: ['なら', 'と', 'のに'],
      answer: 'なら',
      explain: 'なら responds directly to a topic/preference (“if it’s X we’re talking about…”).',
    },
  },
  {
    particle: 'そう / らしい / みたい',
    spoken: 'Looks Like · Heard · Seems',
    coreSense: 'stem + そう = looks about to / looks tasty (visual) · plain + そう = I heard · らしい = typical / hearsay · みたい = seems like (casual)',
    visualAnalogy: 'Visual hunch (雨が降りそう) vs. secondhand news (雨が降るそうだ) vs. casual guess (雨みたい).',
    trapTag: 'evidentials',
    examples: [
      { jp: '午後から雨が降りそう。', reading: 'ごごからあめがふりそう', en: 'It looks like it’s going to rain this afternoon.' },
      { jp: 'あのお店はすごく美味しいらしい。', reading: 'あのおみせはすごくおいしいらしい', en: 'I hear that shop is really delicious.' },
      { jp: '少し疲れているみたい。', reading: 'すこしつかれているみたい', en: 'You seem a little tired.' },
    ],
    quiz: {
      promptEn: 'Look at the dark clouds and say “It looks like rain is about to fall”:',
      translationEn: 'It looks like it’s going to rain, doesn’t it?',
      before: '雨が降り',
      after: 'だね。',
      options: ['そう', 'らしい', 'ので'],
      answer: 'そう',
      explain: 'Verb ます-stem (降り) + そう expresses a direct visual impression that something is about to happen.',
    },
  },
];

export interface BuildingBlockGuide {
  id: string;
  name: string;
  jp: string;
  color: string;
  rule: string;
  examples: Array<{ jp: string; reading: string; en: string }>;
}

export const WORD_CLASS_BLOCKS: BuildingBlockGuide[] = [
  {
    id: 'noun',
    name: 'Nouns',
    jp: '名詞',
    color: '#38bdf8',
    rule: 'Things, places, people, and times. No gender, no plural “-s”. Glue a particle behind them to give them a job in the sentence.',
    examples: [
      { jp: '駅', reading: 'えき', en: 'station / stations' },
      { jp: '改札', reading: 'かいさつ', en: 'ticket gate' },
      { jp: '図書館', reading: 'としょかん', en: 'library' },
    ],
  },
  {
    id: 'i_adj',
    name: 'い-Adjectives',
    jp: 'い形容詞',
    color: '#a78bfa',
    rule: 'Usually end in い. They snap DIRECTLY before a noun with no extra particle needed! Change い → かった for past tense.',
    examples: [
      { jp: '冷たい紅茶', reading: 'つめたいこうちゃ', en: 'cold tea (no particle between!)' },
      { jp: '赤いペン', reading: 'あかいぺん', en: 'red pen' },
      { jp: '難しいです', reading: 'むずかしいです', en: 'it is difficult (polite)' },
    ],
  },
  {
    id: 'na_adj',
    name: 'な-Adjectives',
    jp: 'な形容詞',
    color: '#f472b6',
    rule: 'Act more like nouns. When placed BEFORE a noun, they need a little bridge 「な」. At the end, just add です/だよ.',
    examples: [
      { jp: '静かなカフェ', reading: 'しずかなかふぇ', en: 'a quiet café (needs な!)' },
      { jp: '便利な駅', reading: 'べんりなえき', en: 'a convenient station' },
      { jp: '大丈夫です', reading: 'だいじょうぶです', en: 'it’s fine / that works' },
    ],
  },
  {
    id: 'verb',
    name: 'Verbs & Endings',
    jp: '動詞',
    color: '#fb923c',
    rule: 'Typically land at the end of a standard clause. Swap the ending to shift casual ↔ polite ↔ request ↔ “let’s”:',
    examples: [
      { jp: '待つ → 待ちます', reading: 'まつ → まちます', en: 'casual → polite “wait”' },
      { jp: '連絡して / 連絡する', reading: 'れんらくして / れんらくする', en: 'ask them / promise yourself' },
      { jp: '会う → 会おう', reading: 'あう → あおう', en: '“meet” → “let’s meet”' },
    ],
  },
  {
    id: 'omit',
    name: 'Smart Omission',
    jp: '省略',
    color: '#34d399',
    rule: 'Natural Japanese drops 私は (“I”) and あなたは (“you”) whenever the situation makes it obvious. Saying 私は every sentence sounds stiff!',
    examples: [
      { jp: '今、公園にいる。', reading: 'いま、こうえんにいる', en: 'Natural: “(I’m) at the park now.”' },
      { jp: '四時に着くよ。', reading: 'よじにつくよ', en: 'Natural: “(I’ll) arrive at 4.”' },
    ],
  },
];

export interface SandboxPuzzle {
  id: string;
  en: string;
  goalHint: string;
  fullJp: string;
  correctOrder: string[];
  tiles: Array<{ text: string; reading: string; role: GrammarSlotRole; sense: string }>;
  explanation: string;
  trapTag?: string;
}

export interface ConjugationEntry {
  id: string;
  base: string;
  reading: string;
  meaning: string;
  kind: 'Godan Verb' | 'Ichidan Verb' | 'Irregular Verb' | 'い-Adjective' | 'な-Adjective';
  forms: {
    plain: { stem: string; tail: string; reading: string; en: string; tip: string };
    polite: { stem: string; tail: string; reading: string; en: string; tip: string };
    negative: { stem: string; tail: string; reading: string; en: string; tip: string };
    past: { stem: string; tail: string; reading: string; en: string; tip: string };
    request: { stem: string; tail: string; reading: string; en: string; tip: string };
    potential: { stem: string; tail: string; reading: string; en: string; tip: string };
  };
}

export const CONJUGATION_DRILLS: ConjugationEntry[] = [
  {
    id: 'matsu',
    base: '待つ',
    reading: 'まつ',
    meaning: 'wait',
    kind: 'Godan Verb',
    forms: {
      plain: { stem: '待', tail: 'つ', reading: 'まつ', en: 'wait / will wait', tip: 'Dictionary form used with close friends.' },
      polite: { stem: '待', tail: 'ちます', reading: 'まちます', en: 'wait (polite)', tip: 'Shift つ → ち and attach ます.' },
      negative: { stem: '待', tail: 'たない', reading: 'またない', en: 'don’t wait', tip: 'Shift つ → た and attach ない.' },
      past: { stem: '待', tail: 'った', reading: 'まった', en: 'waited', tip: 'つ verbs double the stop → った (small っ).' },
      request: { stem: '待', tail: 'って', reading: 'まって', en: 'please wait (casual)', tip: 'Same small っ pattern → 待って / 待ってください.' },
      potential: { stem: '待', tail: 'てる', reading: 'まてる', en: 'can wait', tip: 'Shift つ → て and add る (polite: 待てます).' },
    },
  },
  {
    id: 'taberu',
    base: '食べる',
    reading: 'たべる',
    meaning: 'eat',
    kind: 'Ichidan Verb',
    forms: {
      plain: { stem: '食べ', tail: 'る', reading: 'たべる', en: 'eat / will eat', tip: 'Ichidan verbs are super regular: simply drop る!' },
      polite: { stem: '食べ', tail: 'ます', reading: 'たべます', en: 'eat (polite)', tip: 'Drop る → attach ます.' },
      negative: { stem: '食べ', tail: 'ない', reading: 'たべない', en: 'don’t eat', tip: 'Drop る → attach ない.' },
      past: { stem: '食べ', tail: 'た', reading: 'たべた', en: 'ate', tip: 'Drop る → attach た.' },
      request: { stem: '食べ', tail: 'て', reading: 'たべて', en: 'please eat', tip: 'Drop る → attach て (or てください).' },
      potential: { stem: '食べ', tail: 'られる', reading: 'たべられる', en: 'can eat', tip: 'Drop る → attach られる (polite: 食べられます).' },
    },
  },
  {
    id: 'tsukau',
    base: '使う',
    reading: 'つかう',
    meaning: 'use',
    kind: 'Godan Verb',
    forms: {
      plain: { stem: '使', tail: 'う', reading: 'つかう', en: 'use / will use', tip: 'Godan う-ending verb.' },
      polite: { stem: '使', tail: 'います', reading: 'つかいます', en: 'use (polite)', tip: 'Shift う → い + ます.' },
      negative: { stem: '使', tail: 'わない', reading: 'つかわない', en: 'don’t use', tip: 'う verbs take わ (not あ!) before ない.' },
      past: { stem: '使', tail: 'った', reading: 'つかった', en: 'used', tip: 'う shifts to small っ + た.' },
      request: { stem: '使', tail: 'って', reading: 'つかって', en: 'please use / may I use', tip: '使ってもいいですか = “May I use it?”' },
      potential: { stem: '使', tail: 'えます', reading: 'つかえます', en: 'can use (polite)', tip: 'Wi-Fiは使えますか = “Can I use Wi-Fi?”' },
    },
  },
  {
    id: 'tsumetai',
    base: '冷たい',
    reading: 'つめたい',
    meaning: 'cold (to touch / drinks)',
    kind: 'い-Adjective',
    forms: {
      plain: { stem: '冷た', tail: 'い', reading: 'つめたい', en: 'is cold', tip: 'Snaps straight before nouns: 冷たい紅茶.' },
      polite: { stem: '冷た', tail: 'いです', reading: 'つめたいです', en: 'is cold (polite)', tip: 'Simply add です at the end.' },
      negative: { stem: '冷た', tail: 'くない', reading: 'つめたくない', en: 'not cold', tip: 'Replace final い with くない.' },
      past: { stem: '冷た', tail: 'かった', reading: 'つめたかった', en: 'was cold', tip: 'Replace final い with かった (never いでした!).' },
      request: { stem: '冷た', tail: 'くて', reading: 'つめたくて', en: 'cold and…', tip: 'Replace い with くて to chain two descriptions.' },
      potential: { stem: '冷た', tail: 'いの', reading: 'つめたいの', en: 'the cold one', tip: 'Add の to mean “the cold one” (冷たいのにする).' },
    },
  },
  {
    id: 'shizuka',
    base: '静か',
    reading: 'しずか',
    meaning: 'quiet',
    kind: 'な-Adjective',
    forms: {
      plain: { stem: '静か', tail: 'だ', reading: 'しずかだ', en: 'is quiet', tip: 'Before a noun, bridge with な: 静かなカフェ.' },
      polite: { stem: '静か', tail: 'です', reading: 'しずかです', en: 'is quiet (polite)', tip: 'Behaves just like a noun with です.' },
      negative: { stem: '静か', tail: 'じゃない', reading: 'しずかじゃない', en: 'not quiet', tip: 'Attach じゃない (polite: じゃないです / ではありません).' },
      past: { stem: '静か', tail: 'でした', reading: 'しずかでした', en: 'was quiet (polite)', tip: 'Use でした (plain: だった).' },
      request: { stem: '静か', tail: 'で', reading: 'しずかで', en: 'quiet and…', tip: 'Link two traits with で: 静かで便利です.' },
      potential: { stem: '静か', tail: 'な席', reading: 'しずかなせき', en: 'a quiet seat', tip: 'Always insert な between a な-adjective and a noun.' },
    },
  },
  {
    id: 'suru',
    base: 'する',
    reading: 'する',
    meaning: 'do (irregular #1)',
    kind: 'Irregular Verb',
    forms: {
      plain: { stem: '', tail: 'する', reading: 'する', en: 'do / decide on', tip: 'Powers hundreds of する-verbs (確認する, 予約する, 連絡する).' },
      polite: { stem: '', tail: 'します', reading: 'します', en: 'do (polite)', tip: 'Irregular stem shifts to し + ます.' },
      negative: { stem: '', tail: 'しない', reading: 'しない', en: 'don’t do', tip: 'Stem し + ない (polite: しません).' },
      past: { stem: '', tail: 'した', reading: 'した', en: 'did', tip: 'Stem し + た (polite: しました).' },
      request: { stem: '', tail: 'して', reading: 'して', en: 'please do', tip: '確認して / 連絡してください.' },
      potential: { stem: '', tail: 'できる', reading: 'できる', en: 'can do', tip: 'Completely irregular potential: できる (polite: できます).' },
    },
  },
  {
    id: 'kuru',
    base: '来る',
    reading: 'くる',
    meaning: 'come (irregular #2)',
    kind: 'Irregular Verb',
    forms: {
      plain: { stem: '来', tail: 'る', reading: 'くる', en: 'come / will come', tip: 'Only 2 fully irregular verbs exist in Japanese: する and 来る!' },
      polite: { stem: '来', tail: 'ます', reading: 'きます', en: 'come (polite)', tip: 'Kanji reading shifts from く -> き: きます.' },
      negative: { stem: '来', tail: 'ない', reading: 'こない', en: 'don’t come', tip: 'Reading shifts to こ: こない (not きない!).' },
      past: { stem: '来', tail: 'た', reading: 'きた', en: 'came', tip: 'Reading shifts to き: きた (polite: きました).' },
      request: { stem: '来', tail: 'て', reading: 'きて', en: 'please come', tip: '駅まで来て / 来てください.' },
      potential: { stem: '来', tail: 'られる', reading: 'こられる', en: 'can come', tip: 'Reading uses こ: こられる (polite: こられます).' },
    },
  },
  {
    id: 'iku',
    base: '行く',
    reading: 'いく',
    meaning: 'go (te-form exception)',
    kind: 'Irregular Verb',
    forms: {
      plain: { stem: '行', tail: 'く', reading: 'いく', en: 'go / will go', tip: 'Behaves like a normal く godan verb EXCEPT past and て-form!' },
      polite: { stem: '行', tail: 'きます', reading: 'いきます', en: 'go (polite)', tip: 'Regular く -> き + ます.' },
      negative: { stem: '行', tail: 'かない', reading: 'いかない', en: 'don’t go', tip: 'Regular く -> か + ない.' },
      past: { stem: '行', tail: 'った', reading: 'いった', en: 'went', tip: 'Famous exception: 行った (NEVER 行いた!).' },
      request: { stem: '行', tail: 'って', reading: 'いって', en: 'go and…', tip: 'Famous exception: 行って (NEVER 行いて!).' },
      potential: { stem: '行', tail: 'ける', reading: 'いける', en: 'can go', tip: 'Regular く -> け + る (polite: 行けます).' },
    },
  },
  {
    id: 'kau',
    base: '買う',
    reading: 'かう',
    meaning: 'buy (う-godan)',
    kind: 'Godan Verb',
    forms: {
      plain: { stem: '買', tail: 'う', reading: 'かう', en: 'buy', tip: 'う-ending godan verb.' },
      polite: { stem: '買', tail: 'います', reading: 'かいます', en: 'buy (polite)', tip: 'う -> い + ます.' },
      negative: { stem: '買', tail: 'わない', reading: 'かわない', en: 'don’t buy', tip: 'All う-verbs take わ before ない.' },
      past: { stem: '買', tail: 'った', reading: 'かった', en: 'bought', tip: 'う -> った (small っ).' },
      request: { stem: '買', tail: 'って', reading: 'かって', en: 'buy and…', tip: 'コーヒーを買って帰る.' },
      potential: { stem: '買', tail: 'える', reading: 'かえる', en: 'can buy', tip: 'ここで切符が買えます.' },
    },
  },
  {
    id: 'kaku',
    base: '書く',
    reading: 'かく',
    meaning: 'write (く-godan)',
    kind: 'Godan Verb',
    forms: {
      plain: { stem: '書', tail: 'く', reading: 'かく', en: 'write', tip: 'Standard く-ending godan verb.' },
      polite: { stem: '書', tail: 'きます', reading: 'かきます', en: 'write (polite)', tip: 'く -> き + ます.' },
      negative: { stem: '書', tail: 'かない', reading: 'かかない', en: 'don’t write', tip: 'く -> か + ない.' },
      past: { stem: '書', tail: 'いた', reading: 'かいた', en: 'wrote', tip: 'く softens smoothly into いた.' },
      request: { stem: '書', tail: 'いて', reading: 'かいて', en: 'please write', tip: 'ここにお名前を書いてください.' },
      potential: { stem: '書', tail: 'ける', reading: 'かける', en: 'can write', tip: '見ずに漢字が書けるようになる.' },
    },
  },
  {
    id: 'oyogu',
    base: '泳ぐ',
    reading: 'およぐ',
    meaning: 'swim (ぐ-godan)',
    kind: 'Godan Verb',
    forms: {
      plain: { stem: '泳', tail: 'ぐ', reading: 'およぐ', en: 'swim', tip: 'Voiced ぐ-ending godan verb (same rule for 急ぐ).' },
      polite: { stem: '泳', tail: 'ぎます', reading: 'およぎます', en: 'swim (polite)', tip: 'ぐ -> ぎ + ます.' },
      negative: { stem: '泳', tail: 'がない', reading: 'およがない', en: 'don’t swim', tip: 'ぐ -> が + ない.' },
      past: { stem: '泳', tail: 'いだ', reading: 'およいだ', en: 'swam', tip: 'Voiced ぐ keeps its voice -> いだ (not いた!).' },
      request: { stem: '泳', tail: 'いで', reading: 'およいで', en: 'swim and…', tip: 'ぐ -> いで (急いで = hurry up!).' },
      potential: { stem: '泳', tail: 'げる', reading: 'およげる', en: 'can swim', tip: 'ぐ -> げ + る.' },
    },
  },
  {
    id: 'hanasu',
    base: '話す',
    reading: 'はなす',
    meaning: 'speak (す-godan)',
    kind: 'Godan Verb',
    forms: {
      plain: { stem: '話', tail: 'す', reading: 'はなす', en: 'speak', tip: 'す-ending godan verb (never uses small っ).' },
      polite: { stem: '話', tail: 'します', reading: 'はなします', en: 'speak (polite)', tip: 'す -> し + ます.' },
      negative: { stem: '話', tail: 'さない', reading: 'はなさない', en: 'don’t speak', tip: 'す -> さ + ない.' },
      past: { stem: '話', tail: 'した', reading: 'はなした', en: 'spoke', tip: 'す -> した cleanly.' },
      request: { stem: '話', tail: 'して', reading: 'はなして', en: 'please speak', tip: 'ゆっくり話してください.' },
      potential: { stem: '話', tail: 'せる', reading: 'はなせる', en: 'can speak', tip: '日本語が少しずつ話せる.' },
    },
  },
  {
    id: 'yomu',
    base: '読む',
    reading: 'よむ',
    meaning: 'read (む-godan)',
    kind: 'Godan Verb',
    forms: {
      plain: { stem: '読', tail: 'む', reading: 'よむ', en: 'read', tip: 'む-ending godan verb (same rule for 飲む, 休む, 頼む).' },
      polite: { stem: '読', tail: 'みます', reading: 'よみます', en: 'read (polite)', tip: 'む -> み + ます.' },
      negative: { stem: '読', tail: 'まない', reading: 'よまない', en: 'don’t read', tip: 'む -> ま + ない.' },
      past: { stem: '読', tail: 'んだ', reading: 'よんだ', en: 'read (past)', tip: 'む/ぶ/ぬ verbs nasalize to んだ.' },
      request: { stem: '読', tail: 'んで', reading: 'よんで', en: 'please read', tip: '例文を声に出して読んで.' },
      potential: { stem: '読', tail: 'める', reading: 'よめる', en: 'can read', tip: 'ふりがななしで読める.' },
    },
  },
  {
    id: 'yobu',
    base: '呼ぶ',
    reading: 'よぶ',
    meaning: 'call (ぶ-godan)',
    kind: 'Godan Verb',
    forms: {
      plain: { stem: '呼', tail: 'ぶ', reading: 'よぶ', en: 'call', tip: 'ぶ-ending godan verb (same rule for 遊ぶ, 選ぶ, 運ぶ).' },
      polite: { stem: '呼', tail: 'びます', reading: 'よびます', en: 'call (polite)', tip: 'ぶ -> び + ます.' },
      negative: { stem: '呼', tail: 'ばない', reading: 'よばない', en: 'don’t call', tip: 'ぶ -> ば + ない.' },
      past: { stem: '呼', tail: 'んだ', reading: 'よんだ', en: 'called', tip: 'ぶ shares the んだ group with む and ぬ.' },
      request: { stem: '呼', tail: 'んで', reading: 'よんで', en: 'please call', tip: 'タクシーを呼んでください.' },
      potential: { stem: '呼', tail: 'べる', reading: 'よべる', en: 'can call', tip: 'ぶ -> べ + る.' },
    },
  },
  {
    id: 'shinu',
    base: '死ぬ',
    reading: 'しぬ',
    meaning: 'die (sole ぬ-godan)',
    kind: 'Godan Verb',
    forms: {
      plain: { stem: '死', tail: 'ぬ', reading: 'しぬ', en: 'die', tip: 'The ONLY modern Japanese verb ending in ぬ!' },
      polite: { stem: '死', tail: 'にます', reading: 'しにます', en: 'die (polite)', tip: 'ぬ -> に + ます.' },
      negative: { stem: '死', tail: 'なない', reading: 'しなない', en: 'not die', tip: 'ぬ -> な + ない.' },
      past: { stem: '死', tail: 'んだ', reading: 'しんだ', en: 'died', tip: 'ぬ -> んだ (completing the む/ぶ/ぬ trio).' },
      request: { stem: '死', tail: 'んで', reading: 'しんで', en: 'die and…', tip: 'ぬ -> んで.' },
      potential: { stem: '死', tail: 'ねる', reading: 'しねる', en: 'can die', tip: 'ぬ -> ね + る.' },
    },
  },
  {
    id: 'kaeru_home',
    base: '帰る',
    reading: 'かえる',
    meaning: 'return home (tricky る-godan)',
    kind: 'Godan Verb',
    forms: {
      plain: { stem: '帰', tail: 'る', reading: 'かえる', en: 'return home', tip: 'Looks like ichidan (-eru) but is actually GODAN! (Same for 知る, 入る, 走る, 切る.)' },
      polite: { stem: '帰', tail: 'ります', reading: 'かえります', en: 'return home (polite)', tip: 'Godan る -> り + ます (NEVER 帰ます!).' },
      negative: { stem: '帰', tail: 'らない', reading: 'かえらない', en: 'don’t go home', tip: 'Godan る -> ら + ない.' },
      past: { stem: '帰', tail: 'った', reading: 'かえった', en: 'went home', tip: 'Godan る -> った (small っ).' },
      request: { stem: '帰', tail: 'って', reading: 'かえって', en: 'go home and…', tip: '気をつけて帰ってね.' },
      potential: { stem: '帰', tail: 'れる', reading: 'かえれる', en: 'can go home', tip: '今日は早めに帰れる.' },
    },
  },
  {
    id: 'wakaru',
    base: '分かる',
    reading: 'わかる',
    meaning: 'understand (る-godan)',
    kind: 'Godan Verb',
    forms: {
      plain: { stem: '分か', tail: 'る', reading: 'わかる', en: 'understand', tip: 'Typically pairs with subject particle が (意味が分かる), or は for contrast.' },
      polite: { stem: '分か', tail: 'ります', reading: 'わかります', en: 'understand (polite)', tip: 'る -> り + ます.' },
      negative: { stem: '分か', tail: 'らない', reading: 'わからない', en: 'don’t understand', tip: '分からなければ聞いてね.' },
      past: { stem: '分か', tail: 'った', reading: 'わかった', en: 'got it / understood', tip: '分かった! = “Got it!” (polite: 分かりました).' },
      request: { stem: '分か', tail: 'って', reading: 'わかって', en: 'understand and…', tip: '理由が分かってすっきりした.' },
      potential: { stem: '分か', tail: 'りやすい', reading: 'わかりやすい', en: 'easy to understand', tip: 'ます-stem + やすい builds “easy to [verb]”.' },
    },
  },
  {
    id: 'noru',
    base: '乗る',
    reading: 'のる',
    meaning: 'board / ride (る-godan)',
    kind: 'Godan Verb',
    forms: {
      plain: { stem: '乗', tail: 'る', reading: 'のる', en: 'ride / board', tip: 'Takes particle に (電車に乗る), opposite of 降りる (電車を降りる).' },
      polite: { stem: '乗', tail: 'ります', reading: 'のります', en: 'ride (polite)', tip: 'る -> り + ます.' },
      negative: { stem: '乗', tail: 'らない', reading: 'のらない', en: 'don’t ride', tip: 'る -> ら + ない.' },
      past: { stem: '乗', tail: 'った', reading: 'のった', en: 'boarded', tip: '今、電車に乗ったよ.' },
      request: { stem: '乗', tail: 'って', reading: 'のって', en: 'ride and…', tip: '快速に乗って三つ目です.' },
      potential: { stem: '乗', tail: 'れる', reading: 'のれる', en: 'can catch/ride', tip: '次の電車に乗れそう.' },
    },
  },
  {
    id: 'miru',
    base: '見る',
    reading: 'みる',
    meaning: 'look / watch (ichidan)',
    kind: 'Ichidan Verb',
    forms: {
      plain: { stem: '見', tail: 'る', reading: 'みる', en: 'see / watch', tip: 'Core 1-kanji ichidan verb: drop る for every form.' },
      polite: { stem: '見', tail: 'ます', reading: 'みます', en: 'watch (polite)', tip: 'Drop る + ます.' },
      negative: { stem: '見', tail: 'ない', reading: 'みない', en: 'don’t look', tip: '答えを見ないで挑戦する.' },
      past: { stem: '見', tail: 'た', reading: 'みた', en: 'watched', tip: '昨日ニュースを見た.' },
      request: { stem: '見', tail: 'て', reading: 'みて', en: 'please look', tip: 'よく見て / 見てください.' },
      potential: { stem: '見', tail: 'られる', reading: 'みられる', en: 'can watch', tip: 'Spoken Japanese also uses 見れる; formal keeps 見られる.' },
    },
  },
  {
    id: 'kimeru',
    base: '決める',
    reading: 'きめる',
    meaning: 'decide (transitive ichidan)',
    kind: 'Ichidan Verb',
    forms: {
      plain: { stem: '決め', tail: 'る', reading: 'きめる', en: 'decide something', tip: 'Transitive pair of 決まる (be decided). Takes を.' },
      polite: { stem: '決め', tail: 'ます', reading: 'きめます', en: 'decide (polite)', tip: 'Drop る + ます.' },
      negative: { stem: '決め', tail: 'ない', reading: 'きめない', en: 'don’t decide', tip: 'Drop る + ない.' },
      past: { stem: '決め', tail: 'た', reading: 'きめた', en: 'decided', tip: 'もう決めた! = “I’ve already decided.”' },
      request: { stem: '決め', tail: 'て', reading: 'きめて', en: 'decide and…', tip: '日程を決めて連絡しよう.' },
      potential: { stem: '決め', tail: 'られる', reading: 'きめられる', en: 'can decide', tip: '自分でペースを決められる.' },
    },
  },
  {
    id: 'oboeru',
    base: '覚える',
    reading: 'おぼえる',
    meaning: 'memorize / learn (ichidan)',
    kind: 'Ichidan Verb',
    forms: {
      plain: { stem: '覚え', tail: 'る', reading: 'おぼえる', en: 'memorize', tip: 'Use 覚えている for “still remember right now.”' },
      polite: { stem: '覚え', tail: 'ます', reading: 'おぼえます', en: 'memorize (polite)', tip: 'Drop る + ます.' },
      negative: { stem: '覚え', tail: 'ない', reading: 'おぼえない', en: 'don’t memorize', tip: 'Drop る + ない.' },
      past: { stem: '覚え', tail: 'た', reading: 'おぼえた', en: 'learned / memorized', tip: '今日覚えた言葉を使ってみる.' },
      request: { stem: '覚え', tail: 'て', reading: 'おぼえて', en: 'remember and…', tip: '覚えておく = “keep in mind.”' },
      potential: { stem: '覚え', tail: 'られる', reading: 'おぼえられる', en: 'can memorize', tip: '例文があるとすぐ覚えられる.' },
    },
  },
  {
    id: 'oshieru',
    base: '教える',
    reading: 'おしえる',
    meaning: 'teach / tell (ichidan)',
    kind: 'Ichidan Verb',
    forms: {
      plain: { stem: '教え', tail: 'る', reading: 'おしえる', en: 'teach / tell', tip: 'Also means “tell someone info” (道を教える).' },
      polite: { stem: '教え', tail: 'ます', reading: 'おしえます', en: 'teach (polite)', tip: 'Drop る + ます.' },
      negative: { stem: '教え', tail: 'ない', reading: 'おしえない', en: 'won’t tell', tip: 'Drop る + ない.' },
      past: { stem: '教え', tail: 'た', reading: 'おしえた', en: 'told / taught', tip: 'Drop る + た.' },
      request: { stem: '教え', tail: 'て', reading: 'おしえて', en: 'please tell me', tip: '教えてくれてありがとう = “Thanks for telling me.”' },
      potential: { stem: '教え', tail: 'られる', reading: 'おしえられる', en: 'can teach', tip: 'Drop る + られる.' },
    },
  },
  {
    id: 'aku_intrans',
    base: '開く',
    reading: 'あく',
    meaning: 'open by itself (intransitive pair)',
    kind: 'Godan Verb',
    forms: {
      plain: { stem: '開', tail: 'く', reading: 'あく', en: 'opens (on its own)', tip: 'Intransitive pair of 開ける. Pairs with が: お店が開く.' },
      polite: { stem: '開', tail: 'きます', reading: 'あきます', en: 'opens (polite)', tip: '九時に開きます.' },
      negative: { stem: '開', tail: 'かない', reading: 'あかない', en: 'won’t open', tip: 'ドアが開かない.' },
      past: { stem: '開', tail: 'いた', reading: 'あいた', en: 'opened', tip: 'く -> いた.' },
      request: { stem: '開', tail: 'いている', reading: 'あいている', en: 'is open (state)', tip: '何時まで開いていますか = “Until what time are you open?”' },
      potential: { stem: '開', tail: 'きそう', reading: 'あきそう', en: 'looks like opening', tip: 'もうすぐ開きそう.' },
    },
  },
  {
    id: 'akeru_trans',
    base: '開ける',
    reading: 'あける',
    meaning: 'open something (transitive pair)',
    kind: 'Ichidan Verb',
    forms: {
      plain: { stem: '開け', tail: 'る', reading: 'あける', en: 'open [something]', tip: 'Transitive pair of 開く. Pairs with を: 窓を開ける.' },
      polite: { stem: '開け', tail: 'ます', reading: 'あけます', en: 'open (polite)', tip: 'Drop る + ます.' },
      negative: { stem: '開け', tail: 'ない', reading: 'あけない', en: 'don’t open', tip: 'Drop る + ない.' },
      past: { stem: '開け', tail: 'た', reading: 'あけた', en: 'opened [it]', tip: '新しいノートを開けた.' },
      request: { stem: '開け', tail: 'て', reading: 'あけて', en: 'please open [it]', tip: '窓を開けてもいい？' },
      potential: { stem: '開け', tail: 'られる', reading: 'あけられる', en: 'can open [it]', tip: 'Drop る + られる.' },
    },
  },
  {
    id: 'shimaru_intrans',
    base: '閉まる',
    reading: 'しまる',
    meaning: 'close by itself (intransitive pair)',
    kind: 'Godan Verb',
    forms: {
      plain: { stem: '閉ま', tail: 'る', reading: 'しまる', en: 'closes (on its own)', tip: 'Intransitive pair of 閉める. Pairs with が: ドアが閉まる.' },
      polite: { stem: '閉ま', tail: 'ります', reading: 'しまります', en: 'closes (polite)', tip: '電車アナウンス: ドアが閉まります.' },
      negative: { stem: '閉ま', tail: 'らない', reading: 'しまらない', en: 'doesn’t close', tip: 'Godan る -> ら + ない.' },
      past: { stem: '閉ま', tail: 'った', reading: 'しまった', en: 'closed', tip: 'もうお店が閉まった.' },
      request: { stem: '閉ま', tail: 'っている', reading: 'しまっている', en: 'is closed (state)', tip: '今日は閉まっているみたい.' },
      potential: { stem: '閉ま', tail: 'りそう', reading: 'しまりそう', en: 'about to close', tip: 'もうすぐ閉まりそう.' },
    },
  },
  {
    id: 'shimeru_trans',
    base: '閉める',
    reading: 'しめる',
    meaning: 'close something (transitive pair)',
    kind: 'Ichidan Verb',
    forms: {
      plain: { stem: '閉め', tail: 'る', reading: 'しめる', en: 'close [something]', tip: 'Transitive pair of 閉まる. Pairs with を: 鍵を閉める.' },
      polite: { stem: '閉め', tail: 'ます', reading: 'しめます', en: 'close (polite)', tip: 'Drop る + ます.' },
      negative: { stem: '閉め', tail: 'ない', reading: 'しめない', en: 'don’t close', tip: 'Drop る + ない.' },
      past: { stem: '閉め', tail: 'た', reading: 'しめた', en: 'closed [it]', tip: '窓を閉めた.' },
      request: { stem: '閉め', tail: 'て', reading: 'しめて', en: 'please close [it]', tip: 'ドアを閉めてください.' },
      potential: { stem: '閉め', tail: 'られる', reading: 'しめられる', en: 'can close [it]', tip: 'Drop る + られる.' },
    },
  },
  {
    id: 'kawaru_intrans',
    base: '変わる',
    reading: 'かわる',
    meaning: 'change by itself (intransitive pair)',
    kind: 'Godan Verb',
    forms: {
      plain: { stem: '変わ', tail: 'る', reading: 'かわる', en: 'changes (naturally)', tip: 'Intransitive pair of 変える. Pairs with が: 予定が変わる.' },
      polite: { stem: '変わ', tail: 'ります', reading: 'かわります', en: 'changes (polite)', tip: '季節が変わります.' },
      negative: { stem: '変わ', tail: 'らない', reading: 'かわらない', en: 'doesn’t change', tip: '大切な基礎は変わらない.' },
      past: { stem: '変わ', tail: 'った', reading: 'かわった', en: 'changed', tip: '集合場所が変わった.' },
      request: { stem: '変わ', tail: 'って', reading: 'かわって', en: 'change and…', tip: '予定が変わって行けなくなった.' },
      potential: { stem: '変わ', tail: 'りそう', reading: 'かわりそう', en: 'looks like changing', tip: '天気が変わりそう.' },
    },
  },
  {
    id: 'kaeru_trans',
    base: '変える',
    reading: 'かえる',
    meaning: 'change something (transitive pair)',
    kind: 'Ichidan Verb',
    forms: {
      plain: { stem: '変え', tail: 'る', reading: 'かえる', en: 'change [something]', tip: 'Transitive pair of 変わる. Pairs with を: 時間を変える.' },
      polite: { stem: '変え', tail: 'ます', reading: 'かえます', en: 'change (polite)', tip: 'Drop る + ます.' },
      negative: { stem: '変え', tail: 'ない', reading: 'かえない', en: 'don’t change', tip: '形を変えないで使う.' },
      past: { stem: '変え', tail: 'た', reading: 'かえた', en: 'changed [it]', tip: '言い方を少し変えた.' },
      request: { stem: '変え', tail: 'て', reading: 'かえて', en: 'please change [it]', tip: '時間を変えてもいい？' },
      potential: { stem: '変え', tail: 'られる', reading: 'かえられる', en: 'can change [it]', tip: '設定はいつでも変えられる.' },
    },
  },
  {
    id: 'ageru_give',
    base: 'あげる',
    reading: 'あげる',
    meaning: 'give outward (perspective verb)',
    kind: 'Ichidan Verb',
    forms: {
      plain: { stem: 'あげ', tail: 'る', reading: 'あげる', en: 'give (outward)', tip: 'Use when YOU (or an insider) give outward to someone else.' },
      polite: { stem: 'あげ', tail: 'ます', reading: 'あげます', en: 'give (polite)', tip: 'Drop る + ます.' },
      negative: { stem: 'あげ', tail: 'ない', reading: 'あげない', en: 'don’t give', tip: 'Drop る + ない.' },
      past: { stem: 'あげ', tail: 'た', reading: 'あげた', en: 'gave', tip: '友達にお土産をあげた.' },
      request: { stem: 'あげ', tail: 'て', reading: 'あげて', en: 'give and…', tip: '困っている人に貸してあげて.' },
      potential: { stem: 'あげ', tail: 'られる', reading: 'あげられる', en: 'can give', tip: 'Drop る + られる.' },
    },
  },
  {
    id: 'kureru_give',
    base: 'くれる',
    reading: 'くれる',
    meaning: 'give to me (perspective verb)',
    kind: 'Ichidan Verb',
    forms: {
      plain: { stem: 'くれ', tail: 'る', reading: 'くれる', en: 'gives to me/us', tip: 'Use when someone else kindly does something toward YOU.' },
      polite: { stem: 'くれ', tail: 'ます', reading: 'くれます', en: 'gives to me (polite)', tip: 'Respectful equivalent is くださいます.' },
      negative: { stem: 'くれ', tail: 'ない', reading: 'くれない', en: 'doesn’t give to me', tip: 'Drop る + ない.' },
      past: { stem: 'くれ', tail: 'た', reading: 'くれた', en: 'gave to me', tip: '駅まで迎えに来てくれた.' },
      request: { stem: 'くれ', tail: 'て', reading: 'くれて', en: 'for doing (thank you)', tip: '教えてくれてありがとう!' },
      potential: { stem: 'くれ', tail: 'る？', reading: 'くれる', en: 'could you… for me?', tip: '手伝ってくれる？ = “Could you help me?”' },
    },
  },
  {
    id: 'morau_recv',
    base: 'もらう',
    reading: 'もらう',
    meaning: 'receive (perspective verb)',
    kind: 'Godan Verb',
    forms: {
      plain: { stem: 'もら', tail: 'う', reading: 'もらう', en: 'receive / have someone do', tip: 'Subject is the receiver (I); mark the giver with に or から.' },
      polite: { stem: 'もら', tail: 'います', reading: 'もらいます', en: 'receive (polite)', tip: 'Humble equivalent is いただきます.' },
      negative: { stem: 'もら', tail: 'わない', reading: 'もらわない', en: 'don’t receive', tip: 'う -> わ + ない.' },
      past: { stem: 'もら', tail: 'った', reading: 'もらった', en: 'received', tip: '先輩に教えてもらった.' },
      request: { stem: 'もら', tail: 'って', reading: 'もらって', en: 'receive and…', tip: '確認してもらってから送る.' },
      potential: { stem: 'もら', tail: 'えますか', reading: 'もらえますか', en: 'could you please…?', tip: '見てもらえますか = polite request!' },
    },
  },
  {
    id: 'ii_adj',
    base: 'いい',
    reading: 'いい',
    meaning: 'good / fine (irregular い-adj)',
    kind: 'い-Adjective',
    forms: {
      plain: { stem: '', tail: 'いい', reading: 'いい', en: 'is good', tip: 'Every inflected form uses the historic stem よ (NEVER いくない or いかった!).' },
      polite: { stem: '', tail: 'いいです', reading: 'いいです', en: 'is fine (polite)', tip: 'それでもいいです.' },
      negative: { stem: 'よ', tail: 'くない', reading: 'よくない', en: 'not good', tip: 'Irregular stem よ + くない.' },
      past: { stem: 'よ', tail: 'かった', reading: 'よかった', en: 'was good / thank goodness', tip: '間に合ってよかった!' },
      request: { stem: 'よ', tail: 'くて', reading: 'よくて', en: 'good and…', tip: '居心地がよくて落ち着く.' },
      potential: { stem: 'よ', tail: 'ければ', reading: 'よければ', en: 'if you don’t mind', tip: 'よければ一緒に確認しよう.' },
    },
  },
  {
    id: 'muzukashii',
    base: '難しい',
    reading: 'むずかしい',
    meaning: 'difficult (い-adj)',
    kind: 'い-Adjective',
    forms: {
      plain: { stem: '難し', tail: 'い', reading: 'むずかしい', en: 'is difficult', tip: 'Also used politely to decline: 今日は少し難しいです.' },
      polite: { stem: '難し', tail: 'いです', reading: 'むずかしいです', en: 'is difficult (polite)', tip: 'Add です cleanly.' },
      negative: { stem: '難し', tail: 'くない', reading: 'むずかしくない', en: 'not difficult', tip: '思ったほど難しくない.' },
      past: { stem: '難し', tail: 'かった', reading: 'むずかしかった', en: 'was difficult', tip: 'い -> かった.' },
      request: { stem: '難し', tail: 'くて', reading: 'むずかしくて', en: 'difficult and…', tip: '少し難しくてやりがいがある.' },
      potential: { stem: '難し', tail: 'そう', reading: 'むずかしそう', en: 'looks difficult', tip: 'Drop い + そう = “looks hard.”' },
    },
  },
  {
    id: 'atarashii',
    base: '新しい',
    reading: 'あたらしい',
    meaning: 'new (い-adj)',
    kind: 'い-Adjective',
    forms: {
      plain: { stem: '新し', tail: 'い', reading: 'あたらしい', en: 'is new', tip: 'Snaps straight before nouns: 新しい言葉.' },
      polite: { stem: '新し', tail: 'いです', reading: 'あたらしいです', en: 'is new (polite)', tip: 'Add です.' },
      negative: { stem: '新し', tail: 'くない', reading: 'あたらしくない', en: 'not new', tip: 'い -> くない.' },
      past: { stem: '新し', tail: 'かった', reading: 'あたらしかった', en: 'was new', tip: 'い -> かった.' },
      request: { stem: '新し', tail: 'くて', reading: 'あたらしくて', en: 'new and…', tip: '新しくて綺麗な駅.' },
      potential: { stem: '新し', tail: 'く', reading: 'あたらしく', en: 'newly (adverb)', tip: 'い -> く turns any い-adjective into an adverb.' },
    },
  },
  {
    id: 'tanoshii',
    base: '楽しい',
    reading: 'たのしい',
    meaning: 'fun / enjoyable (い-adj)',
    kind: 'い-Adjective',
    forms: {
      plain: { stem: '楽し', tail: 'い', reading: 'たのしい', en: 'is fun', tip: 'Describes enjoyable experiences and moments.' },
      polite: { stem: '楽し', tail: 'いです', reading: 'たのしいです', en: 'is fun (polite)', tip: '会話が通じると楽しいです.' },
      negative: { stem: '楽し', tail: 'くない', reading: 'たのしくない', en: 'not fun', tip: 'い -> くない.' },
      past: { stem: '楽し', tail: 'かった', reading: 'たのしかった', en: 'was fun', tip: '今日は楽しかったね!' },
      request: { stem: '楽し', tail: 'くて', reading: 'たのしくて', en: 'fun and…', tip: '楽しくて時間を忘れた.' },
      potential: { stem: '楽し', tail: 'そう', reading: 'たのしそう', en: 'looks fun', tip: 'Drop い + そう.' },
    },
  },
  {
    id: 'benri',
    base: '便利',
    reading: 'べんり',
    meaning: 'convenient (な-adj)',
    kind: 'な-Adjective',
    forms: {
      plain: { stem: '便利', tail: 'だ', reading: 'べんりだ', en: 'is convenient', tip: 'Core な-adjective used everywhere in daily life.' },
      polite: { stem: '便利', tail: 'です', reading: 'べんりです', en: 'is convenient (polite)', tip: 'Add です directly.' },
      negative: { stem: '便利', tail: 'じゃない', reading: 'べんりじゃない', en: 'not convenient', tip: 'Polite: 便利ではありません.' },
      past: { stem: '便利', tail: 'でした', reading: 'べんりでした', en: 'was convenient', tip: 'Plain: 便利だった.' },
      request: { stem: '便利', tail: 'で', reading: 'べんりで', en: 'convenient and…', tip: '駅から近くて便利です.' },
      potential: { stem: '便利', tail: 'な駅', reading: 'べんりなえき', en: 'a convenient station', tip: 'Bridge with な before nouns.' },
    },
  },
  {
    id: 'taisetsu',
    base: '大切',
    reading: 'たいせつ',
    meaning: 'important / precious (な-adj)',
    kind: 'な-Adjective',
    forms: {
      plain: { stem: '大切', tail: 'だ', reading: 'たいせつだ', en: 'is important', tip: '大切な + noun; 大切にする = “cherish / treat carefully.”' },
      polite: { stem: '大切', tail: 'です', reading: 'たいせつです', en: 'is important (polite)', tip: '毎日の積み重ねが大切です.' },
      negative: { stem: '大切', tail: 'じゃない', reading: 'たいせつじゃない', en: 'not important', tip: 'Add じゃない.' },
      past: { stem: '大切', tail: 'でした', reading: 'たいせつでした', en: 'was important', tip: 'Plain: 大切だった.' },
      request: { stem: '大切', tail: 'に', reading: 'たいせつに', en: 'with care (adverb)', tip: 'な-adj + に creates an adverb: 大切にする.' },
      potential: { stem: '大切', tail: 'な人', reading: 'たいせつなひと', en: 'someone precious', tip: 'Insert な before a noun.' },
    },
  },
  {
    id: 'muri',
    base: '無理',
    reading: 'むり',
    meaning: 'impossible / overdoing it (な-adj)',
    kind: 'な-Adjective',
    forms: {
      plain: { stem: '無理', tail: 'だ', reading: 'むりだ', en: 'is impossible', tip: '無理しないで = “Don’t push yourself too hard.”' },
      polite: { stem: '無理', tail: 'です', reading: 'むりです', en: 'not possible (polite)', tip: 'Softer workplace decline: 少し難しいです.' },
      negative: { stem: '無理', tail: 'じゃない', reading: 'むりじゃない', en: 'not impossible', tip: '今からでも無理じゃない.' },
      past: { stem: '無理', tail: 'でした', reading: 'むりでした', en: 'was impossible', tip: 'Plain: 無理だった.' },
      request: { stem: '無理', tail: 'しないで', reading: 'むりしないで', en: 'don’t overdo it', tip: 'Warm care phrase used with friends and family.' },
      potential: { stem: '無理', tail: 'のない計画', reading: 'むりのないけいかく', en: 'a sustainable plan', tip: '無理のない = “realistic / sustainable.”' },
    },
  },
];

export const SANDBOX_PUZZLES: SandboxPuzzle[] = [
  {
    id: 'sb_1',
    en: 'I’m at the library right now.',
    goalHint: 'Slot order: [Time] → [Place + に] → [Verb]',
    fullJp: '今図書館にいる。',
    correctOrder: ['今', '図書館', 'に', 'いる'],
    tiles: [
      { text: 'いる', reading: 'いる', role: 'verb', sense: 'exist (animate)' },
      { text: '図書館', reading: 'としょかん', role: 'place', sense: 'library' },
      { text: '今', reading: 'いま', role: 'time', sense: 'now' },
      { text: 'に', reading: 'に', role: 'particle', sense: 'pin location' },
    ],
    explanation: 'Time (今) leads, location (図書館) gets に behind it, and existence (いる) closes the sentence.',
  },
  {
    id: 'sb_2',
    en: 'Where is the south exit? (Polite)',
    goalHint: 'Slot order: [Topic + は] → [Where] → [です] → [か]',
    fullJp: '南口はどこですか。',
    correctOrder: ['南口', 'は', 'どこ', 'です', 'か'],
    tiles: [
      { text: 'どこ', reading: 'どこ', role: 'question', sense: 'where' },
      { text: 'か', reading: 'か', role: 'end', sense: 'question marker' },
      { text: '南口', reading: 'みなみぐち', role: 'place', sense: 'south exit' },
      { text: 'です', reading: 'です', role: 'verb', sense: 'polite “is”' },
      { text: 'は', reading: 'は', role: 'particle', sense: 'topic spotlight' },
    ],
    explanation: 'Start with what you want (南口 + は), drop in どこ, and close politely with ですか.',
  },
  {
    id: 'sb_3',
    en: 'Let’s wait at the quiet café.',
    goalHint: 'Slot order: [な-Adj + な + Place] → [で (action)] → [Verb]',
    fullJp: '静かなカフェで待とう。',
    correctOrder: ['静か', 'な', 'カフェ', 'で', '待とう'],
    tiles: [
      { text: '待とう', reading: 'まとう', role: 'verb', sense: 'let’s wait' },
      { text: 'カフェ', reading: 'かふぇ', role: 'place', sense: 'café' },
      { text: 'な', reading: 'な', role: 'adj', sense: 'な-adj bridge' },
      { text: 'で', reading: 'で', role: 'particle', sense: 'action stage' },
      { text: '静か', reading: 'しずか', role: 'adj', sense: 'quiet' },
    ],
    explanation: '静か is a な-adjective, so な bridges it to カフェ. Waiting is an action, so で marks カフェ.',
  },
  {
    id: 'sb_4',
    en: 'Can I pay by card? (Polite)',
    goalHint: 'Slot order: [Method + で] → [Potential Verb + か]',
    fullJp: 'カードで払えますか。',
    correctOrder: ['カード', 'で', '払えますか'],
    tiles: [
      { text: '払えますか', reading: 'はらえますか', role: 'verb', sense: 'can I pay?' },
      { text: 'カード', reading: 'かーど', role: 'noun', sense: 'card' },
      { text: 'で', reading: 'で', role: 'particle', sense: 'by means of' },
    ],
    explanation: 'Payment method takes で (“by means of card”), followed by the potential verb 払えますか.',
  },
  {
    id: 'sb_5',
    en: 'Let me know when you arrive at the station.',
    goalHint: 'Slot order: [Place + に] → [When-arrive] → [Request] → [ね]',
    fullJp: '駅に着いたら連絡してね。',
    correctOrder: ['駅', 'に', '着いたら', '連絡して', 'ね'],
    tiles: [
      { text: '連絡して', reading: 'れんらくして', role: 'verb', sense: 'message me' },
      { text: '駅', reading: 'えき', role: 'place', sense: 'station' },
      { text: 'ね', reading: 'ね', role: 'end', sense: 'warm softener' },
      { text: '着いたら', reading: 'ついたら', role: 'verb', sense: 'when arriving' },
      { text: 'に', reading: 'に', role: 'particle', sense: 'destination' },
    ],
    explanation: 'Destination 駅 takes に before 着いたら (“once you arrive”), closing with the request 連絡してね.',
  },
  {
    id: 'sb_6',
    en: 'I don’t need a bag. (Polite)',
    goalHint: 'Slot order: [Item + は] → [Polite Negative Verb]',
    fullJp: '袋はいりません。',
    correctOrder: ['袋', 'は', 'いりません'],
    tiles: [
      { text: 'いりません', reading: 'いりません', role: 'verb', sense: 'don’t need' },
      { text: 'は', reading: 'は', role: 'particle', sense: 'topic spotlight' },
      { text: '袋', reading: 'ふくろ', role: 'noun', sense: 'bag' },
    ],
    explanation: 'Mark the bag with topic particle は (いる/いりません is intransitive here, so avoid を) and end cleanly with polite negative いりません.',
    trapTag: 'particle_wa_ga',
  },
  {
    id: 'sb_7',
    en: 'Please give me a seat by the window.',
    goalHint: 'Slot order: [Window-side] → [の] → [Seat + を] → [Please]',
    fullJp: '窓側の席をお願いします。',
    correctOrder: ['窓側', 'の', '席', 'を', 'お願いします'],
    tiles: [
      { text: 'お願いします', reading: 'おねがいします', role: 'verb', sense: 'please (polite)' },
      { text: '席', reading: 'せき', role: 'noun', sense: 'seat' },
      { text: 'の', reading: 'の', role: 'particle', sense: 'noun connector' },
      { text: '窓側', reading: 'まどがわ', role: 'place', sense: 'window side' },
      { text: 'を', reading: 'を', role: 'particle', sense: 'object marker' },
    ],
    explanation: 'の links two nouns (窓側の席), and を marks the requested seat before お願いします.',
    trapTag: 'no_nominalizer',
  },
  {
    id: 'sb_8',
    en: 'Saturday works for me too.',
    goalHint: 'Slot order: [Day] → [も (also)] → [Okay (polite)]',
    fullJp: '土曜日も大丈夫です。',
    correctOrder: ['土曜日', 'も', '大丈夫です'],
    tiles: [
      { text: '大丈夫です', reading: 'だいじょうぶです', role: 'verb', sense: 'is fine (polite)' },
      { text: 'も', reading: 'も', role: 'particle', sense: 'also / too' },
      { text: '土曜日', reading: 'どようび', role: 'time', sense: 'Saturday' },
    ],
    explanation: 'も directly replaces は to mean “Saturday too,” closing politely with 大丈夫です.',
    trapTag: 'particle_mo',
  },
  {
    id: 'sb_9',
    en: 'Only cash can be used here.',
    goalHint: 'Slot order: [Cash] → [しか] → [Negative Potential Verb]',
    fullJp: '現金しか使えません。',
    correctOrder: ['現金', 'しか', '使えません'],
    tiles: [
      { text: '使えません', reading: 'つかえません', role: 'verb', sense: 'cannot use' },
      { text: '現金', reading: 'げんきん', role: 'noun', sense: 'cash' },
      { text: 'しか', reading: 'しか', role: 'particle', sense: 'nothing except' },
    ],
    explanation: 'しか pairs with a negative ending (使えません) to express “nothing except cash / only cash.”',
    trapTag: 'dake_vs_shika',
  },
  {
    id: 'sb_10',
    en: 'The train is faster than the bus.',
    goalHint: 'Slot order: [Baseline + より] → [Winner + のほうが] → [い-Adj]',
    fullJp: 'バスより電車の方が速い。',
    correctOrder: ['バス', 'より', '電車', 'の方が', '速い'],
    tiles: [
      { text: '速い', reading: 'はやい', role: 'adj', sense: 'fast' },
      { text: '電車', reading: 'でんしゃ', role: 'noun', sense: 'train' },
      { text: 'より', reading: 'より', role: 'particle', sense: 'than' },
      { text: 'の方が', reading: 'のほうが', role: 'particle', sense: 'more (winner)' },
      { text: 'バス', reading: 'ばす', role: 'noun', sense: 'bus' },
    ],
    explanation: 'Put より right behind the baseline (バスより), mark the winner with の方が, and close with 速い.',
    trapTag: 'comparison_yori',
  },
  {
    id: 'sb_11',
    en: 'I’ll look up the map in advance.',
    goalHint: 'Slot order: [Beforehand] → [Map + を] → [Look-up-in-advance]',
    fullJp: '事前に地図を調べておく。',
    correctOrder: ['事前に', '地図', 'を', '調べておく'],
    tiles: [
      { text: '調べておく', reading: 'しらべておく', role: 'verb', sense: 'look up ahead of time' },
      { text: '地図', reading: 'ちず', role: 'noun', sense: 'map' },
      { text: '事前に', reading: 'じぜんに', role: 'time', sense: 'in advance' },
      { text: 'を', reading: 'を', role: 'particle', sense: 'object marker' },
    ],
    explanation: '〜ておく attaches to the て-form (調べて) to mean preparing something ahead of time.',
    trapTag: 'te_auxiliaries',
  },
  {
    id: 'sb_12',
    en: 'I accidentally forgot my umbrella on the train.',
    goalHint: 'Slot order: [Place + に] → [Object + を] → [Forgot-accidentally]',
    fullJp: '電車に傘を忘れてしまった。',
    correctOrder: ['電車', 'に', '傘', 'を', '忘れてしまった'],
    tiles: [
      { text: '忘れてしまった', reading: 'わすれてしまった', role: 'verb', sense: 'accidentally forgot' },
      { text: '傘', reading: 'かさ', role: 'noun', sense: 'umbrella' },
      { text: '電車', reading: 'でんしゃ', role: 'place', sense: 'train' },
      { text: 'に', reading: 'に', role: 'particle', sense: 'left-at location' },
      { text: 'を', reading: 'を', role: 'particle', sense: 'object marker' },
    ],
    explanation: 'Leaving an item behind takes に (電車に), and 〜てしまった conveys genuine regret.',
    trapTag: 'te_auxiliaries',
  },
  {
    id: 'sb_13',
    en: 'Thank you for teaching me.',
    goalHint: 'Slot order: [Teach-for-me] → [Thank you]',
    fullJp: '教えてくれてありがとう。',
    correctOrder: ['教えて', 'くれて', 'ありがとう'],
    tiles: [
      { text: 'ありがとう', reading: 'ありがとう', role: 'greeting', sense: 'thank you' },
      { text: 'くれて', reading: 'くれて', role: 'verb', sense: 'kindly doing for me' },
      { text: '教えて', reading: 'おしえて', role: 'verb', sense: 'teach / tell' },
    ],
    explanation: 'Because the favor comes toward YOU, pair て-form with くれて before ありがとう.',
    trapTag: 'giving_receiving',
  },
  {
    id: 'sb_14',
    en: 'I think this plan is the most natural.',
    goalHint: 'Slot order: [Subject] → [Plain Adj + だ] → [と] → [Think]',
    fullJp: 'この案が一番自然だと思います。',
    correctOrder: ['この案が', '一番自然だ', 'と', '思います'],
    tiles: [
      { text: '思います', reading: 'おもいます', role: 'verb', sense: 'think (polite)' },
      { text: 'と', reading: 'と', role: 'particle', sense: 'quote marker' },
      { text: 'この案が', reading: 'このあんが', role: 'subject', sense: 'this plan' },
      { text: '一番自然だ', reading: 'いちばんしぜんだ', role: 'adj', sense: 'most natural (plain)' },
    ],
    explanation: 'Keep the quoted clause in plain form (自然だ) right before と, and put politeness on 思います.',
    trapTag: 'desu_register',
  },
  {
    id: 'sb_15',
    en: 'It looks like it will rain from this afternoon.',
    goalHint: 'Slot order: [Time + から] → [Rain + が] → [Looks-like-falling]',
    fullJp: '午後から雨が降りそう。',
    correctOrder: ['午後から', '雨', 'が', '降りそう'],
    tiles: [
      { text: '降りそう', reading: 'ふりそう', role: 'verb', sense: 'looks about to fall' },
      { text: 'が', reading: 'が', role: 'particle', sense: 'subject marker' },
      { text: '午後から', reading: 'ごごから', role: 'time', sense: 'from afternoon' },
      { text: '雨', reading: 'あめ', role: 'noun', sense: 'rain' },
    ],
    explanation: 'Time (午後から) opens, weather takes が (雨が), and ます-stem + そう (降りそう) expresses visual prediction.',
    trapTag: 'evidentials',
  },
  {
    id: 'sb_16',
    en: 'I have reviewed the document. (Humble business)',
    goalHint: 'Slot order: [Document] → [を] → [Humble Viewed]',
    fullJp: '資料を拝見しました。',
    correctOrder: ['資料', 'を', '拝見しました'],
    tiles: [
      { text: '拝見しました', reading: 'はいけんしました', role: 'verb', sense: 'humbly viewed' },
      { text: 'を', reading: 'を', role: 'particle', sense: 'object marker' },
      { text: '資料', reading: 'しりょう', role: 'noun', sense: 'document' },
    ],
    explanation: '拝見する is the crisp humble verb for reading/viewing someone else’s document.',
    trapTag: 'keigo_register',
  },
];

export interface ParticleCheatItem {
  particle: string;
  pronounced?: string;
  english: string;
  role: GrammarSlotRole;
  triggerVerbs: string;
  exampleJp: string;
  exampleReading: string;
  exampleEn: string;
}

/**
 * Compact at-a-glance Particle Cheat Sheet mapping core Japanese particles
 * to practical English equivalents + the verbs that typically trigger them.
 */
export const PARTICLE_CHEAT_SHEET: readonly ParticleCheatItem[] = [
  {
    particle: 'は',
    pronounced: 'wa',
    english: 'as for… / topic',
    role: 'topic',
    triggerVerbs: 'です, はじまる, 好き',
    exampleJp: '改札はどこですか。',
    exampleReading: 'かいさつはどこですか',
    exampleEn: 'As for the gate, where is it?',
  },
  {
    particle: 'が',
    english: 'specific subject / wanted',
    role: 'subject',
    triggerVerbs: 'ある, いる, 欲しい, 分かる',
    exampleJp: '紅茶が欲しい。',
    exampleReading: 'こうちゃがほしい',
    exampleEn: 'I want black tea.',
  },
  {
    particle: 'を',
    pronounced: 'o',
    english: 'direct object / leave through',
    role: 'object',
    triggerVerbs: '飲む, 食べる, 買う, 出る',
    exampleJp: '紅茶を飲む。',
    exampleReading: 'こうちゃをのむ',
    exampleEn: 'Drink black tea.',
  },
  {
    particle: 'に',
    english: 'at (pin/time) / to (goal)',
    role: 'particle',
    triggerVerbs: 'いる, 着く, 行く, する (choose)',
    exampleJp: '三時に駅に着く。',
    exampleReading: 'さんじにえきにつく',
    exampleEn: 'Arrive at the station at 3.',
  },
  {
    particle: 'で',
    english: 'at (action stage) / by (means)',
    role: 'place',
    triggerVerbs: '待つ, 食べる, 撮る, 払う',
    exampleJp: '駅で待つ。カードで払う。',
    exampleReading: 'えきでまつ。かーどではらう',
    exampleEn: 'Wait at the station. Pay by card.',
  },
  {
    particle: 'へ',
    pronounced: 'e',
    english: 'toward (direction)',
    role: 'particle',
    triggerVerbs: '行く, 向かう, 帰る',
    exampleJp: 'こちらへどうぞ。',
    exampleReading: 'こちらへどうぞ',
    exampleEn: 'Right this way, please.',
  },
  {
    particle: 'と',
    english: 'with / complete “and” / quote',
    role: 'particle',
    triggerVerbs: '会う, 話す, 思う, 言う',
    exampleJp: '友達と駅で会う。',
    exampleReading: 'ともだちとえきであう',
    exampleEn: 'Meet with a friend at the station.',
  },
  {
    particle: 'から',
    english: 'from / since / because',
    role: 'time',
    triggerVerbs: '始まる, 開く, 出発する',
    exampleJp: '九時から開いている。',
    exampleReading: 'くじからあいている',
    exampleEn: 'Open from nine o’clock.',
  },
  {
    particle: 'まで',
    english: 'until (ongoing span)',
    role: 'time',
    triggerVerbs: '待つ, 開いている, 続く',
    exampleJp: '五時まで待つ。',
    exampleReading: 'ごじまでまつ',
    exampleEn: 'Wait until five.',
  },
  {
    particle: 'までに',
    english: 'by (single deadline)',
    role: 'time',
    triggerVerbs: '返す, 送る, 終わる',
    exampleJp: '金曜日までに返す。',
    exampleReading: 'きんようびまでにかえす',
    exampleEn: 'Return it by Friday.',
  },
  {
    particle: 'も',
    english: 'also / too (replaces は/が/を)',
    role: 'topic',
    triggerVerbs: 'です, いる, 好き, 行く',
    exampleJp: '土曜日も大丈夫です。',
    exampleReading: 'どようびもだいじょうぶです',
    exampleEn: 'Saturday works too.',
  },
  {
    particle: 'の',
    english: '’s / of / “one”',
    role: 'noun',
    triggerVerbs: 'noun + noun, 冷たいのにする',
    exampleJp: '窓側の席をお願いします。',
    exampleReading: 'まどがわのせきをおねがいします',
    exampleEn: 'A window-side seat, please.',
  },
];

export interface ContrastSentencePair {
  id: string;
  anchor: string;
  anchorReading: string;
  particle: string;
  particleReading: string;
  particleRole: GrammarSlotRole;
  particleEn: string;
  verb: string;
  verbReading: string;
  verbEn: string;
  fullJp: string;
  fullReading: string;
  fullEn: string;
  /** Valid kana/kanji answers for typing just the particle (Step 3) */
  whyShort: string;
  /** Valid full-sentence answers accepted in Step 4 typing */
  acceptedFull: string[];
}

export interface ParticleVerbContrastGroup {
  id: string;
  title: string;
  anchorLabel: string;
  summary: string;
  trapTag?: string;
  pairs: ContrastSentencePair[];
}

/**
 * Direct side-by-side Particle x Verb differentiators:
 * Same anchor word, different particles + trigger verbs, color-coded for fast intuition,
 * ramping smoothly from See & Hear -> Pick -> Type Particle/Verb -> Type Full Sentence.
 */
export const PARTICLE_VERB_CONTRASTS: readonly ParticleVerbContrastGroup[] = [
  {
    id: 'station_space',
    title: 'Station (駅): Pin vs. Stage vs. Exit vs. Direction',
    anchorLabel: '駅 (えき · station)',
    summary: 'Watch how the VERB chooses the particle behind the exact same place noun 「駅」.',
    trapTag: 'ni_vs_de',
    pairs: [
      {
        id: 'st_ni_iru',
        anchor: '駅',
        anchorReading: 'えき',
        particle: 'に',
        particleReading: 'に',
        particleRole: 'particle',
        particleEn: 'at (pin)',
        verb: 'いる',
        verbReading: 'いる',
        verbEn: 'be / exist',
        fullJp: '駅にいる',
        fullReading: 'えきにいる',
        fullEn: 'I am at the station.',
        whyShort: 'Being/existing is not an action, so pin the spot with に.',
        acceptedFull: ['駅にいる', 'えきにいる', '駅にいるよ', 'えきにいるよ'],
      },
      {
        id: 'st_de_matsu',
        anchor: '駅',
        anchorReading: 'えき',
        particle: 'で',
        particleReading: 'で',
        particleRole: 'place',
        particleEn: 'at (action stage)',
        verb: '待つ',
        verbReading: 'まつ',
        verbEn: 'wait',
        fullJp: '駅で待つ',
        fullReading: 'えきでまつ',
        fullEn: 'I’ll wait at the station.',
        whyShort: 'Waiting is an action you DO on a stage, so use で.',
        acceptedFull: ['駅で待つ', 'えきでまつ', '駅で待つよ', 'えきでまつよ'],
      },
      {
        id: 'st_wo_deru',
        anchor: '駅',
        anchorReading: 'えき',
        particle: 'を',
        particleReading: 'を',
        particleRole: 'object',
        particleEn: 'out of / leave',
        verb: '出る',
        verbReading: 'でる',
        verbEn: 'exit / leave',
        fullJp: '駅を出る',
        fullReading: 'えきをでる',
        fullEn: 'Leave the station.',
        whyShort: '出る (exit/leave) moves away through a boundary, so it pairs with を.',
        acceptedFull: ['駅を出る', 'えきをでる', '駅をでる'],
      },
      {
        id: 'st_ni_tsuku',
        anchor: '駅',
        anchorReading: 'えき',
        particle: 'に',
        particleReading: 'に',
        particleRole: 'particle',
        particleEn: 'at / to (arrival)',
        verb: '着く',
        verbReading: 'つく',
        verbEn: 'arrive',
        fullJp: '駅に着く',
        fullReading: 'えきにつく',
        fullEn: 'Arrive at the station.',
        whyShort: '着く lands on a destination pin, so standard phrasing pairs it with に.',
        acceptedFull: ['駅に着く', 'えきにつく', '駅につく'],
      },
    ],
  },
  {
    id: 'tea_focus',
    title: 'Black Tea (紅茶): Want vs. Drink vs. Choose vs. Also',
    anchorLabel: '紅茶 (こうちゃ · black tea)',
    summary: 'Same drink noun 「紅茶」 swaps meaning completely depending on the particle + ending.',
    trapTag: 'particle_wa_ga',
    pairs: [
      {
        id: 'tea_ga_hoshii',
        anchor: '紅茶',
        anchorReading: 'こうちゃ',
        particle: 'が',
        particleReading: 'が',
        particleRole: 'subject',
        particleEn: 'subject of want',
        verb: '欲しい',
        verbReading: 'ほしい',
        verbEn: 'want',
        fullJp: '紅茶が欲しい',
        fullReading: 'こうちゃがほしい',
        fullEn: 'I want black tea.',
        whyShort: '欲しい is a feeling/desire (not an action hitting an object), so use が.',
        acceptedFull: ['紅茶が欲しい', 'こうちゃがほしい', '紅茶がほしい'],
      },
      {
        id: 'tea_wo_nomu',
        anchor: '紅茶',
        anchorReading: 'こうちゃ',
        particle: 'を',
        particleReading: 'を',
        particleRole: 'object',
        particleEn: 'object',
        verb: '飲む',
        verbReading: 'のむ',
        verbEn: 'drink',
        fullJp: '紅茶を飲む',
        fullReading: 'こうちゃをのむ',
        fullEn: 'Drink black tea.',
        whyShort: 'Drinking acts directly on the tea, so attach を.',
        acceptedFull: ['紅茶を飲む', 'こうちゃをのむ', '紅茶をのむ'],
      },
      {
        id: 'tea_ni_suru',
        anchor: '紅茶',
        anchorReading: 'こうちゃ',
        particle: 'に',
        particleReading: 'に',
        particleRole: 'particle',
        particleEn: 'decide on',
        verb: 'する',
        verbReading: 'する',
        verbEn: 'choose / settle',
        fullJp: '紅茶にする',
        fullReading: 'こうちゃにする',
        fullEn: 'I’ll go with black tea.',
        whyShort: '「Xにする」 points your choice onto X for ordering or deciding.',
        acceptedFull: ['紅茶にする', 'こうちゃにする'],
      },
      {
        id: 'tea_mo_suki',
        anchor: '紅茶',
        anchorReading: 'こうちゃ',
        particle: 'も',
        particleReading: 'も',
        particleRole: 'topic',
        particleEn: 'also / too',
        verb: '好き',
        verbReading: 'すき',
        verbEn: 'like',
        fullJp: '紅茶も好き',
        fullReading: 'こうちゃもすき',
        fullEn: 'I like black tea too.',
        whyShort: 'も replaces が/は directly to include tea alongside other favorites.',
        acceptedFull: ['紅茶も好き', 'こうちゃもすき', '紅茶も好きです', 'こうちゃもすきです'],
      },
    ],
  },
  {
    id: 'means_and_time',
    title: 'Means & Deadlines: で (by) vs. まで (until) vs. までに (by)',
    anchorLabel: 'カード / 金曜日 (tool & time)',
    summary: 'Spot the difference between payment method, an ongoing span, and a single deadline.',
    trapTag: 'made_vs_madeni',
    pairs: [
      {
        id: 'card_de_harau',
        anchor: 'カード',
        anchorReading: 'かーど',
        particle: 'で',
        particleReading: 'で',
        particleRole: 'place',
        particleEn: 'by means of',
        verb: '払う',
        verbReading: 'はらう',
        verbEn: 'pay',
        fullJp: 'カードで払う',
        fullReading: 'かーどではらう',
        fullEn: 'Pay by card.',
        whyShort: 'Tools, languages, and payment methods typically take で (“by means of”).',
        acceptedFull: ['カードで払う', 'かーどではらう', 'カードではらう'],
      },
      {
        id: 'five_made_matsu',
        anchor: '五時',
        anchorReading: 'ごじ',
        particle: 'まで',
        particleReading: 'まで',
        particleRole: 'time',
        particleEn: 'until (span)',
        verb: '待つ',
        verbReading: 'まつ',
        verbEn: 'wait',
        fullJp: '五時まで待つ',
        fullReading: 'ごじまでまつ',
        fullEn: 'Wait until five o’clock.',
        whyShort: 'Waiting holds a line open continuously until 5:00, so use まで.',
        acceptedFull: ['五時まで待つ', 'ごじまでまつ', '5時まで待つ', '五時までまつ'],
      },
      {
        id: 'fri_madeni_kaesu',
        anchor: '金曜日',
        anchorReading: 'きんようび',
        particle: 'までに',
        particleReading: 'までに',
        particleRole: 'time',
        particleEn: 'by (deadline)',
        verb: '返す',
        verbReading: 'かえす',
        verbEn: 'return',
        fullJp: '金曜日までに返す',
        fullReading: 'きんようびまでにかえす',
        fullEn: 'Return it by Friday.',
        whyShort: 'Returning happens ONCE before the deadline, so add に -> までに.',
        acceptedFull: ['金曜日までに返す', 'きんようびまでにかえす', '金曜までに返す'],
      },
    ],
  },
  {
    id: 'trans_intrans',
    title: 'Action vs. State: が (happens by itself) vs. を (you do it)',
    anchorLabel: 'ドア / 予定 (pair verbs)',
    summary: 'Pairs of Japanese verbs flip between 「が」 (it changes itself) and 「を」 (someone changes it).',
    trapTag: 'particle_wa_ga',
    pairs: [
      {
        id: 'door_ga_aku',
        anchor: 'ドア',
        anchorReading: 'どあ',
        particle: 'が',
        particleReading: 'が',
        particleRole: 'subject',
        particleEn: 'subject (auto)',
        verb: '開く',
        verbReading: 'あく',
        verbEn: 'opens itself',
        fullJp: 'ドアが開く',
        fullReading: 'どあがあく',
        fullEn: 'The door opens (by itself).',
        whyShort: 'Intransitive 開く has no actor doing it, so pair the door with が.',
        acceptedFull: ['ドアが開く', 'どあがあく', 'ドアがあく'],
      },
      {
        id: 'door_wo_akeru',
        anchor: 'ドア',
        anchorReading: 'どあ',
        particle: 'を',
        particleReading: 'を',
        particleRole: 'object',
        particleEn: 'object (you act)',
        verb: '開ける',
        verbReading: 'あける',
        verbEn: 'open [it]',
        fullJp: 'ドアを開ける',
        fullReading: 'どあをあける',
        fullEn: 'Open the door.',
        whyShort: 'Transitive 開ける acts directly on the door, so mark it with を.',
        acceptedFull: ['ドアを開ける', 'どあをあける', 'ドアをあける'],
      },
      {
        id: 'plan_ga_kawaru',
        anchor: '予定',
        anchorReading: 'よてい',
        particle: 'が',
        particleReading: 'が',
        particleRole: 'subject',
        particleEn: 'subject (auto)',
        verb: '変わる',
        verbReading: 'かわる',
        verbEn: 'changes itself',
        fullJp: '予定が変わる',
        fullReading: 'よていがかわる',
        fullEn: 'The plan changes.',
        whyShort: '変わる describes the plan shifting on its own -> が.',
        acceptedFull: ['予定が変わる', 'よていがかわる', '予定がかわる'],
      },
      {
        id: 'plan_wo_kaeru',
        anchor: '予定',
        anchorReading: 'よてい',
        particle: 'を',
        particleReading: 'を',
        particleRole: 'object',
        particleEn: 'object (you act)',
        verb: '変える',
        verbReading: 'かえる',
        verbEn: 'change [it]',
        fullJp: '予定を変える',
        fullReading: 'よていをかえる',
        fullEn: 'Change the plan.',
        whyShort: '変える means YOU alter the plan directly -> を.',
        acceptedFull: ['予定を変える', 'よていをかえる', '予定をかえる'],
      },
    ],
  },
];
