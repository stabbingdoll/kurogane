/**
 * Core Japanese Sentence-Making Blueprint & Grammar Lab Data.
 *
 * Teaches Japanese from first principles with intuitive spatial/functional sense
 * (NOT dry textbook jargon):
 * - SOV word order & verb-final rhythm
 * - Particles attached behind the word they label
 * - Nouns, い-Adjectives, な-Adjectives, Verbs, & Polite vs Casual register
 * - Subject omission ("context carries I/you")
 * - Interactive sentence-slot builder puzzles with playable `Ui` audio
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
    hint: 'Describers ALWAYS go right BEFORE the noun they paint (冷たい紅茶).',
  },
  verb: {
    label: 'Action / State',
    jp: '動詞',
    color: '#fb923c',
    hint: 'The engine ALWAYS lands at the end of the clause, carrying tense and politeness.',
  },
  end: {
    label: 'Ending',
    jp: '語尾',
    color: '#c084fc',
    hint: 'Politeness (です/ます), questions (か), or warmth (ね / よ).',
  },
};

export interface OrderExample {
  id: string;
  en: string;
  literal: string;
  jpFull: string;
  tokens: Array<{ text: string; reading: string; role: GrammarSlotRole; note: string }>;
}

export const ORDER_BLUEPRINT_EXAMPLES: OrderExample[] = [
  {
    id: 'ord_exist',
    en: 'I’m at the station now.',
    literal: 'Now · station-[at] · exist.',
    jpFull: '今、駅にいる。',
    tokens: [
      { text: '今', reading: 'いま', role: 'time', note: 'Relative time; no に needed.' },
      { text: '駅に', reading: 'えきに', role: 'place', note: 'に attaches BEHIND 駅 to pin location.' },
      { text: 'いる', reading: 'いる', role: 'verb', note: 'Action/existence lands last. “I” is omitted because context already knows.' },
    ],
  },
  {
    id: 'ord_wait',
    en: 'I’ll wait in front of the station at three.',
    literal: '3:00-[at] · station-front-[at action] · wait.',
    jpFull: '三時に駅前で待つ。',
    tokens: [
      { text: '三時に', reading: 'さんじに', role: 'time', note: 'Exact hour takes に behind it.' },
      { text: '駅前で', reading: 'えきまえで', role: 'place', note: 'Waiting is an action → で (not に!).' },
      { text: '待つ', reading: 'まつ', role: 'verb', note: 'Verb closes the sentence.' },
    ],
  },
  {
    id: 'ord_tea',
    en: 'I’ll drink cold black tea at the café.',
    literal: 'Café-[at] · cold · tea-[obj] · drink.',
    jpFull: 'カフェで冷たい紅茶を飲む。',
    tokens: [
      { text: 'カフェで', reading: 'かふぇで', role: 'place', note: 'Place where drinking happens → で.' },
      { text: '冷たい', reading: 'つめたい', role: 'adj', note: 'い-adjective snaps straight before the noun.' },
      { text: '紅茶を', reading: 'こうちゃを', role: 'object', note: 'を labels the thing being drunk.' },
      { text: '飲む', reading: 'のむ', role: 'verb', note: 'Polite version simply swaps 飲む → 飲みます.' },
    ],
  },
  {
    id: 'ord_ask',
    en: 'Where is the ticket gate?',
    literal: 'Gate-[topic] · where · is · [?].',
    jpFull: '改札はどこですか。',
    tokens: [
      { text: '改札は', reading: 'かいさつは', role: 'topic', note: 'は sets the spotlight: “As for the gate…”' },
      { text: 'どこ', reading: 'どこ', role: 'question', note: 'Question word fills the exact blank slot!' },
      { text: 'です', reading: 'です', role: 'verb', note: 'Polite “is” keeps the question respectful.' },
      { text: 'か', reading: 'か', role: 'end', note: 'か turns a polite statement into a question.' },
    ],
  },
];

export interface ParticleLesson {
  particle: string;
  spoken: string;
  coreSense: string;
  visualAnalogy: string;
  contrastTitle?: string;
  contrastRight?: { jp: string; reading: string; en: string };
  contrastWrong?: { jp: string; reading: string; en: string; why: string };
  examples: Array<{ jp: string; reading: string; en: string }>;
  quiz: {
    promptEn: string;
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
    examples: [
      { jp: '改札はどこですか。', reading: 'かいさつはどこですか', en: 'As for the ticket gate, where is it?' },
      { jp: '今日は難しいです。', reading: 'きょうはむずかしいです', en: 'As for today, it’s difficult.' },
    ],
    quiz: {
      promptEn: 'Set “the entrance” as the topic you are asking about:',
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
      before: '黒いペン',
      after: '欲しい。',
      options: ['が', 'を', 'で'],
      answer: 'が',
      explain: 'Wants and needs (欲しい / 必要) always mark the desired thing with が.',
    },
  },
  {
    particle: 'に vs で',
    spoken: 'Pin vs Stage',
    coreSense: 'に = resting point / destination · で = stage where an action happens',
    visualAnalogy: 'に is a map pin you stand on or walk toward. で is the stage floor where you DO something.',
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
    examples: [
      { jp: '雨が止むまで待つ。', reading: 'あめがやむまでまつ', en: 'Wait until the rain stops. (ongoing)' },
      { jp: '金曜日までに返す。', reading: 'きんようびまでにかえす', en: 'Return it by Friday. (single deadline)' },
      { jp: '東口から西口に変更。', reading: 'ひがしぐちからにしぐちにへんこう', en: 'Changed from east exit to west exit.' },
    ],
    quiz: {
      promptEn: 'Promise to return a book BY Wednesday (single deadline):',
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
    examples: [
      { jp: '南口はどこですか。', reading: 'みなみぐちはどこですか', en: 'Where is the south exit? (polite question)' },
      { jp: '着いたら連絡してね。', reading: 'ついたられんらくしてね', en: 'Message me when you arrive, okay?' },
      { jp: '今、学校にいるよ。', reading: 'いま、がっこうにいるよ', en: 'I’m at school right now, just so you know.' },
    ],
    quiz: {
      promptEn: 'Finish a polite question asking where the café is:',
      before: 'カフェはどこです',
      after: '。',
      options: ['か', 'よ', 'を'],
      answer: 'か',
      explain: 'In polite speech (です/ます), か marks the question cleanly.',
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
    rule: 'Always go LAST. Swap only the tail to shift casual ↔ polite ↔ request ↔ “let’s”:',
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
    explanation: 'Mark the bag with topic particle は (never を!) and end cleanly with polite negative いりません.',
  },
];
