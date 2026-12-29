// =============================================================================
// KUROGANE - JAPANESE CONJUGATION & SENTENCE-MAKING CURRICULUM (PURE TS)
// Zero CSS/DOM imports so Node ESM tests and scripts load cleanly.
//
// Delivers Section 9, 9.1, and 9.2 of LIVING_JAPANESE_ADVANCED_IMMERSION_HANDOFF.md:
// - 10 complete sentence-making syllabus modules (with check-yourself prompts)
// - 13-row English-to-Japanese Tense & Aspect comparison matrix
// - 10-row English "-ing" Counterparts cluster + 9-row て-form family
// - Question formation & agreement-contrast guide
// - 54 contextual Sentence Forge challenges (mixed word classes + natural variants)
// - 38 Sentence Surgery transformation drills
// - Curated Form Forge practice sets across all classes & exceptions
// =============================================================================

import type {
  ConjugationBand,
  ConjugationFormKey,
  ConjugationWordClass,
} from '../engine/japaneseConjugator';

export interface CurriculumModule {
  id: string;
  number: number;
  titleEn: string;
  titleJp: string;
  band: ConjugationBand;
  summary: string;
  keyTakeaways: string[];
  examples: Array<{ jp: string; reading: string; en: string; note: string }>;
  contrastTrap?: {
    wrongJp: string;
    rightJp: string;
    why: string;
  };
  linkedFormKeys: ConjugationFormKey[];
  check: {
    id: string;
    promptJp: string;
    promptEn: string;
    optionsJp: string[];
    optionsReading: string[];
    correctIndex: number;
    explanationJp: string;
    explanationEn: string;
    wordSurface: string;
    wordClass: ConjugationWordClass;
    formKey: ConjugationFormKey;
  };
}

export interface TenseAspectRow {
  id: string;
  englishConcept: string;
  group: 'present' | 'past' | 'future';
  jpExample: string;
  reading: string;
  enTranslation: string;
  japaneseStructure: string;
  explanation: string;
  nearbyAlternative?: { jp: string; reading: string; nuance: string };
  targetWord: string;
  wordClass: ConjugationWordClass;
  formKey: ConjugationFormKey;
}

export interface IngCounterpartRow {
  id: string;
  englishFunction: string;
  englishExample: string;
  jpExample: string;
  reading: string;
  enTranslation: string;
  structureLabel: string;
  discoveryNote: string;
  contrastPair?: { jp: string; reading: string; nuance: string };
}

export interface TeFormFamilyItem {
  id: string;
  pattern: string;
  label: string;
  jpExample: string;
  reading: string;
  en: string;
  nuance: string;
  contractionNote?: string;
}

export interface QuestionPatternGuide {
  id: string;
  label: string;
  jpMarker: string;
  register: 'polite' | 'casual' | 'neutral';
  jpExample: string;
  reading: string;
  en: string;
  naturalShortAnswer: string;
  note: string;
}

export interface SentenceForgeChallenge {
  id: string;
  moduleId: string;
  band: ConjugationBand;
  wordSurface: string;
  wordClass: ConjugationWordClass;
  formKey: ConjugationFormKey;
  register: 'casual' | 'polite' | 'formal';
  situationJp: string;
  situationEn: string;
  promptJp: string;
  promptEn: string;
  targetSurface: string;
  acceptedJp: string[];
  sampleJp: string;
  sampleReading: string;
  sampleEn: string;
  tokens: string[];
  hint: string;
  airiNoteJp: string;
  airiNoteEn: string;
  contrastNote?: string;
}

export type SurgeryTransformKind =
  | 'tense'
  | 'polarity'
  | 'politeness'
  | 'aspect'
  | 'plan_intent'
  | 'request_prohibition'
  | 'obligation'
  | 'voice'
  | 'conditional'
  | 'adjective_noun';

export interface SentenceSurgeryDrill {
  id: string;
  moduleId: string;
  band: ConjugationBand;
  kind: SurgeryTransformKind;
  goalLabel: string;
  instructionJp: string;
  instructionEn: string;
  wordSurface: string;
  wordClass: ConjugationWordClass;
  formKey: ConjugationFormKey;
  sourceJp: string;
  sourceReading: string;
  sourceEn: string;
  targetJp: string;
  targetReading: string;
  targetEn: string;
  acceptedJp: string[];
  changedFocus: string;
  explanationJp: string;
  explanationEn: string;
}

export interface FormForgePreset {
  id: string;
  label: string;
  description: string;
  band: ConjugationBand;
  items: Array<{ wordSurface: string; reading: string; wordClass: ConjugationWordClass; formKey: ConjugationFormKey; clueEn: string }>;
}

// =============================================================================
// 1. 10-MODULE JAPANESE SENTENCE-MAKING SYLLABUS
// =============================================================================

export const CONJUGATION_CURRICULUM_MODULES: CurriculumModule[] = [
  {
    id: 'mod_syntax',
    number: 1,
    titleEn: 'Sentence Skeleton & Syntax',
    titleJp: '文の骨格と助詞',
    band: 'Foundation',
    summary: 'Predicate-final clause rhythm, flexible phrase scrambling, and postpositional particles that label every word role.',
    keyTakeaways: [
      'Particles attach behind the word they label (駅に, カフェで, 紅茶を), so earlier phrases can reorder freely for focus.',
      'に pins existence, exact clock times, and destinations; で marks the stage where an action happens.',
      'だけ is neutral "only"; しか MUST pair with a negative verb ("nothing except...").',
    ],
    examples: [
      { jp: '駅にいる。', reading: 'えきにいる。', en: 'I am at the station.', note: 'Existence verb いる takes location pin に.' },
      { jp: '駅で待つ。', reading: 'えきでまつ。', en: 'I wait at the station.', note: 'Action verb 待つ takes stage marker で.' },
      { jp: '現金しか使えません。', reading: 'げんきんしかつかえません。', en: 'Only cash is accepted.', note: 'しか pairs with negative 使えません.' },
    ],
    contrastTrap: {
      wrongJp: '駅に待つ。',
      rightJp: '駅で待つ。',
      why: 'Waiting is an activity performed at a venue, so mark the place with で rather than に.',
    },
    linkedFormKeys: ['plain_nonpast', 'polite_nonpast'],
    check: {
      id: 'chk_mod_syntax',
      promptJp: '「図書館で勉強している」と「図書館に着いた」。助詞の使い分けが正しい説明はどれですか。',
      promptEn: 'Which explanation correctly distinguishes で and に here?',
      optionsJp: [
        'で＝動作の場所、に＝到達点・存在場所',
        'で＝到達点、に＝動作の場所',
        'で＝主語、に＝目的語',
      ],
      optionsReading: [
        'で＝どうさのばしょ、に＝とうたつてん・そんざいばしょ',
        'で＝とうたつてん、に＝どうさのばしょ',
        'で＝しゅご、に＝もくてきご',
      ],
      correctIndex: 0,
      explanationJp: '「勉強する」は動作なので「で」、「着く」は到着点なので「に」を使います。',
      explanationEn: 'Studying is an action stage (で), while arriving pins a destination (に).',
      wordSurface: '着く',
      wordClass: 'godan',
      formKey: 'plain_past',
    },
  },
  {
    id: 'mod_classes',
    number: 2,
    titleEn: 'Word Classes & Predicate Structure',
    titleJp: '品詞と述語の構造',
    band: 'Foundation',
    summary: 'How godan, ichidan, irregular verbs, い-adjectives, な-adjectives, copular nouns, and ある/いる each build predicates differently.',
    keyTakeaways: [
      'い-adjectives inflect directly (寒い / 寒くない / 寒かった) with NO obligatory だ.',
      'な-adjectives and nouns share copular endings (だ/です, じゃない, だった), but take な vs の before nouns.',
      'ある expresses inanimate existence/possession; いる expresses animate existence. Neither swaps with だ/です.',
    ],
    examples: [
      { jp: '静かなカフェが好きなんだ。', reading: 'しずかなかふぇがすきなんだ。', en: 'I really like quiet cafés.', note: 'な bridges 静か before カフェ.' },
      { jp: '冷たいお茶がある。', reading: 'つめたいおちゃがある。', en: 'There is cold tea.', note: 'い-adjective modifies お茶 directly; ある for inanimate.' },
      { jp: '彼は学生です。', reading: 'かれはがくせいです。', en: 'He is a student.', note: 'Noun + copula です.' },
    ],
    contrastTrap: {
      wrongJp: '静かのカフェで休んだ。',
      rightJp: '静かなカフェで休んだ。',
      why: '静か is a な-adjective, so it takes な (not の) before a noun.',
    },
    linkedFormKeys: ['dict', 'attributive', 'adverbial', 'plain_neg', 'plain_past'],
    check: {
      id: 'chk_mod_classes',
      promptJp: '次のうち、名詞の前で「な」を必要とする語はどれですか。',
      promptEn: 'Which word requires な directly before a noun?',
      optionsJp: ['静か', '冷たい', '高い'],
      optionsReading: ['しずか', 'つめたい', 'たかい'],
      correctIndex: 0,
      explanationJp: '「静か」はな形容詞なので「静かな場所」のように「な」を挟みます。「冷たい」「高い」はい形容詞なのでそのまま繋ぎます。',
      explanationEn: '静か is a な-adjective (静かな場所). い-adjectives connect directly.',
      wordSurface: '静か',
      wordClass: 'na_adj',
      formKey: 'attributive',
    },
  },
  {
    id: 'mod_tense_aspect',
    number: 3,
    titleEn: 'Verb Conjugation, Tense & Aspect',
    titleJp: '活用・時制・アスペクト',
    band: 'Everyday',
    summary: 'Japanese inflects for past vs nonpast (not 12 English tenses). Aspect (ている), completion (てしまう), and time phrases carry continuous and perfect meanings.',
    keyTakeaways: [
      'Godan sound changes follow consonant rows (う/つ/る→って, く→いて, ぐ→いで, す→して, む/ぶ/ぬ→んで). Exceptions: 行く→行って, ある→ない.',
      'Ichidan verbs simply drop る. Irregular する and 来る shift stems (し/さ/せ and く/き/こ).',
      'ている covers ongoing action, habitual activity, AND resultant state (e.g. ドアが開いている).',
    ],
    examples: [
      { jp: '昨日、駅まで走った。', reading: 'きのう、えきまではしった。', en: 'Yesterday I ran to the station.', note: '走る is a tricky godan -iru verb (走った).' },
      { jp: '窓が開いている。', reading: 'まどがあいている。', en: 'The window is open.', note: 'Intransitive change-of-state + ている = resultant state.' },
      { jp: 'もうレポートを書いてしまった。', reading: 'もうれぽーとをかいてしまった。', en: 'I have already finished writing the report.', note: 'てしまう expresses completion with finality.' },
    ],
    contrastTrap: {
      wrongJp: '昨日、学校に行いた。',
      rightJp: '昨日、学校に行った。',
      why: '行く is the famous godan exception: always 行って / 行った.',
    },
    linkedFormKeys: ['te', 'te_iru', 'te_ita', 'te_imasu', 'te_shimau', 'plain_past'],
    check: {
      id: 'chk_mod_tense_aspect',
      promptJp: '「ドアが開いている」が一番表しやすい意味はどれですか。',
      promptEn: 'What does ドアが開いている most naturally mean?',
      optionsJp: [
        '開いた状態が続いている（結果の状態）',
        '誰かが今から開けようとしている',
        'ドアは一度も開いたことがない',
      ],
      optionsReading: [
        'あいたじょうたいがつづいている（けっかのじょうたい）',
        'だれかがいまからあけようとしている',
        'どあはいちどもあいたことがない',
      ],
      correctIndex: 0,
      explanationJp: '「開く」は瞬間的な変化を表す自動詞なので、「開いている」は「今も開いた状態だ」という結果を表します。',
      explanationEn: 'Because 開く is an intransitive change-of-state verb, 開いている expresses the continuing open state.',
      wordSurface: '開く',
      wordClass: 'godan',
      formKey: 'te_iru',
    },
  },
  {
    id: 'mod_future_modal',
    number: 4,
    titleEn: 'Future & Modal Meanings',
    titleJp: '未来・意志・モダリティ',
    band: 'Everyday',
    summary: 'Express plans, personal intent, predictions, possibility, permission, prohibition, obligation, desire, and ability without inventing English-style auxiliary tenses.',
    keyTakeaways: [
      'Nonpast + time phrase handles ordinary future (明日行く). Use 予定 for schedules, つもり for settled intent, and ようと思う for emerging decisions.',
      'Possibility/prediction: かもしれない (might), だろう/でしょう (probably), はずだ (expected).',
      'Rules: てもいい (may), てはいけない (must not), なければならない (have to), なくてもいい (don’t have to).',
    ],
    examples: [
      { jp: '来週、京都へ行く予定です。', reading: 'らいしゅう、きょうとへいくよていです。', en: 'I am scheduled to go to Kyoto next week.', note: '予定 signals an objective schedule.' },
      { jp: 'そろそろ寝ようと思う。', reading: 'そろそろねようとおもう。', en: 'I think I will head to bed soon.', note: 'Volitional + と思う = personal intention.' },
      { jp: '明日は急がなくてもいいよ。', reading: 'あしたはいそがなくてもいいよ。', en: 'You don’t need to rush tomorrow.', note: 'なくてもいい = not required (contrast てはいけない).' },
    ],
    linkedFormKeys: ['volitional', 'tai', 'te_mo_ii', 'te_wa_ikenai', 'nakereba_naranai', 'nakute_mo_ii', 'potential'],
    check: {
      id: 'chk_mod_future_modal',
      promptJp: '「しなくてもいい」の意味として正しいのはどれですか。',
      promptEn: 'What does しなくてもいい mean?',
      optionsJp: [
        'する必要はない（義務なし）',
        'してはいけない（禁止）',
        'しなければならない（義務）',
      ],
      optionsReading: [
        'するひつようはない（ぎむなし）',
        'してはいけない（きんし）',
        'しなければならない（ぎむ）',
      ],
      correctIndex: 0,
      explanationJp: '「なくてもいい」は「必要がない」という免除です。禁止は「てはいけない」、義務は「なければならない」です。',
      explanationEn: 'なくてもいい removes obligation ("don’t have to"), whereas てはいけない prohibits.',
      wordSurface: 'する',
      wordClass: 'suru',
      formKey: 'nakute_mo_ii',
    },
  },
  {
    id: 'mod_agreement',
    number: 5,
    titleEn: 'Subject, Reference & Agreement Contrast',
    titleJp: '主語・省略・人称の扱い',
    band: 'Everyday',
    summary: 'Japanese predicates NEVER conjugate for I/you/he/we/they or singular/plural. Context, omission, and speaker-perspective verbs carry reference instead.',
    keyTakeaways: [
      '行く stays 行く whether the subject is 私, 君, 彼, 私たち, or 彼ら.',
      'Drop 私は / あなたは when context already makes the actor obvious.',
      'Use たい for your own direct desire (or asking "you"), and たがっている for reporting a third person’s visible desire.',
    ],
    examples: [
      { jp: '今、駅に着いたよ。', reading: 'いま、えきについたよ。', en: 'I just arrived at the station.', note: 'Natural omission of 私は.' },
      { jp: '妹も映画を見たがっている。', reading: 'いもうともえいがをみたがっている。', en: 'My little sister wants to see the movie too.', note: 'Third-person desire uses たがっている.' },
      { jp: '週末、一緒に見に行きませんか。', reading: 'しゅうまつ、いっしょにみにいきませんか。', en: 'Would you like to go see it together this weekend?', note: 'Polite negative question often works as an invitation.' },
    ],
    linkedFormKeys: ['tai', 'plain_neg', 'polite_neg'],
    check: {
      id: 'chk_mod_agreement',
      promptJp: '「彼は京都に行き＿＿。」のように主語が三人称でも、動詞の形はどうなりますか。',
      promptEn: 'How does the Japanese verb change when the subject is third person ("he")?',
      optionsJp: [
        '人称による活用変化はない（私は行く／彼は行く）',
        '三人称単数なので語尾が変わる',
        '複数なら必ず別の語尾を付ける',
      ],
      optionsReading: [
        'にんしょうによるかつようへんかはない（わたしはいく／かれはいく）',
        'さんにんしょうたんすうなのでごびがかわる',
        'ふくすうならかならずべつのごびをつける',
      ],
      correctIndex: 0,
      explanationJp: '日本語の動詞は人称や単数・複数で活用しません。代わりに丁寧さ・時制・視点動詞（あげる／くれる）が変わります。',
      explanationEn: 'Japanese verbs never conjugate for person or number.',
      wordSurface: '行く',
      wordClass: 'godan',
      formKey: 'plain_nonpast',
    },
  },
  {
    id: 'mod_voice',
    number: 6,
    titleEn: 'Active, Passive & Causation',
    titleJp: '能動・受身・使役',
    band: 'Social',
    summary: 'Master who acts on whom in passive (れる/られる), indirect adversity passive, causative (せる/させる), and causative-passive (させられる).',
    keyTakeaways: [
      'Direct passive marks the doer with に (先生にほめられた); formal writing also uses によって.',
      'Ichidan られる has THREE readings: potential, passive, and honorific. Particles (に + を) and context disambiguate them.',
      'Causative (させる) means "make" OR "let" depending on whether the action benefits the listener.',
    ],
    examples: [
      { jp: '電車の中で雨に降られた。', reading: 'でんしゃのなかであめにふられた。', en: 'I got caught in the rain.', note: 'Indirect/adversity passive expresses inconvenience.' },
      { jp: '部長に資料を直させられた。', reading: 'ぶちょうにしりょうをなおさせられた。', en: 'My manager made me revise the document.', note: 'Causative-passive (させられる) conveys reluctant obligation.' },
      { jp: 'ここで少し休ませてください。', reading: 'ここですこしやすませてください。', en: 'Please let me rest here for a bit.', note: 'Causative + てください = polite permission request.' },
    ],
    linkedFormKeys: ['passive', 'causative', 'causative_passive', 'potential'],
    check: {
      id: 'chk_mod_voice',
      promptJp: '「昨日、先輩に注意された」の「に」は何を表していますか。',
      promptEn: 'In 昨日、先輩に注意された, what does に mark?',
      optionsJp: [
        '動作を行った人（行為者）',
        '動作が起こった時間',
        '話のテーマ',
      ],
      optionsReading: [
        'どうさをおこなったひと（こういしゃ）',
        'どうさがおこったじかん',
        'はなしのてーま',
      ],
      correctIndex: 0,
      explanationJp: '受身文では、実際に行動をした人（ここでは先輩）を「に」で示します。',
      explanationEn: 'In a passive clause, に marks the agent who performed the action.',
      wordSurface: '注意する',
      wordClass: 'suru',
      formKey: 'passive',
    },
  },
  {
    id: 'mod_conditionals',
    number: 7,
    titleEn: 'Conditionals: と / ば / たら / なら',
    titleJp: '条件表現の使い分け',
    band: 'Social',
    summary: 'Japanese has four distinct "if / when" tools. Pick based on whether the result is automatic, hypothetical, sequential, or responding to someone’s topic.',
    keyTakeaways: [
      'と: automatic, natural, or habitual result (NO requests/commands/wishes in clause B).',
      'ば: general condition or advice (〜ばいい). Focuses on what must hold true.',
      'たら: all-purpose sequential/hypothetical "once/if A happens." Safely precedes requests!',
      'なら: picks up a topic or premise ("if it is X you mean...").',
    ],
    examples: [
      { jp: 'このボタンを押すと電源が入ります。', reading: 'このぼたんをおすとでんげんがはいります。', en: 'Press this button and the power turns on.', note: 'Automatic mechanical result -> と.' },
      { jp: '駅に着いたら連絡してね。', reading: 'えきについたられんらくしてね。', en: 'Message me once you arrive at the station.', note: 'Sequential action + request -> たら.' },
      { jp: '静かな店なら駅前より裏通りがいいよ。', reading: 'しずかなみせならえきまえよりうらどおりがいいよ。', en: 'If it’s a quiet shop you want, the back street is better.', note: 'Picking up a topic/preference -> なら.' },
    ],
    contrastTrap: {
      wrongJp: '駅に着くと連絡してください。',
      rightJp: '駅に着いたら連絡してください。',
      why: 'Never follow と with a request (てください), command, or wish. Use たら instead.',
    },
    linkedFormKeys: ['cond_to', 'cond_ba', 'cond_tara', 'cond_nara'],
    check: {
      id: 'chk_mod_conditionals',
      promptJp: '「着いたら連絡してね」のように、後ろに依頼（〜てね）を自然に続けられる条件形はどれですか。',
      promptEn: 'Which conditional naturally allows a request like 連絡してね in the second clause?',
      optionsJp: ['たら', 'と', 'のに'],
      optionsReading: ['たら', 'と', 'のに'],
      correctIndex: 0,
      explanationJp: '「と」の後ろには依頼・命令・意志は置けません。依頼を続けるなら「たら」が最も自然です。',
      explanationEn: 'たら naturally connects a trigger event to a request or intention; と cannot.',
      wordSurface: '着く',
      wordClass: 'godan',
      formKey: 'cond_tara',
    },
  },
  {
    id: 'mod_nominalization',
    number: 8,
    titleEn: 'Gerunds, Infinitives & Nominalization',
    titleJp: '名詞化（こと・の）と目的',
    band: 'Social',
    summary: 'Japanese has no English "-ing" gerund or "to do" infinitive ending. Use の, こと, stem + に, ために, and ように according to communicative role.',
    keyTakeaways: [
      'の nominalizes concrete/immediate actions (読むのが好き, 待つのは大変); こと packages abstract rules, concepts, and ことができる.',
      'Purpose of movement: ます-stem + に + 行く/来る (本を買いに行く).',
      'ために expresses controllable goal/benefit ("in order to"); ように expresses state/outcome ("so that you can...").',
    ],
    examples: [
      { jp: '音楽を聴くのが好きです。', reading: 'おんがくをきくのがすきです。', en: 'I like listening to music.', note: 'Preference verbs pair naturally with の.' },
      { jp: '日本語を話すことは面白い。', reading: 'にほんごをはなすことはおもしろい。', en: 'Speaking Japanese is interesting.', note: 'こと frames the action as a concept/topic.' },
      { jp: '駅へ友達を迎えに行く。', reading: 'えきへともだちをむかえにいく。', en: 'I am going to the station to pick up a friend.', note: 'ます-stem + に + motion verb.' },
    ],
    linkedFormKeys: ['nominal_no', 'nominal_koto', 'masu_stem', 'attributive'],
    check: {
      id: 'chk_mod_nominalization',
      promptJp: '「日本語を読む＿ことができる」。空欄に入る形式名詞はどれですか。',
      promptEn: 'Which nominalizer is required inside ことができる?',
      optionsJp: ['こと', 'の', 'もの'],
      optionsReading: ['こと', 'の', 'もの'],
      correctIndex: 0,
      explanationJp: '可能表現「ことができる」や経験「ことがある」では必ず「こと」を使います。',
      explanationEn: 'ことができる and ことがある always require こと (never の).',
      wordSurface: '読む',
      wordClass: 'godan',
      formKey: 'nominal_koto',
    },
  },
  {
    id: 'mod_discourse',
    number: 9,
    titleEn: 'Clause Construction & Discourse',
    titleJp: '複文・理由・逆接・引用',
    band: 'Media/Advanced',
    summary: 'Combine full sentences into tight relative noun modifiers, indirect quotes (と), soft/direct reasons (ので/から), contrasts (けど/のに), and explanatory のだ/んです.',
    keyTakeaways: [
      'Whole plain clauses sit directly before nouns with zero "that/which" word: 昨日買った本.',
      'から states a personal/direct reason; ので gives an objective, softer explanation.',
      'のに conveys surprise/disappointment ("even though..."); けど/が softens transitions or contrasts.',
    ],
    examples: [
      { jp: '昨日買った本はとても面白かった。', reading: 'きのうかったほんはとてもおもしろかった。', en: 'The book I bought yesterday was really interesting.', note: 'Relative clause stays plain directly before 本.' },
      { jp: '電車が遅れているので、少し遅れます。', reading: 'でんしゃがおくれているので、すこしおくれます。', en: 'Because the train is delayed, I will be slightly late.', note: 'ので keeps polite apology gentle.' },
      { jp: '約束したのに、来なかった。', reading: 'やくそくしたのに、こなかった。', en: 'Even though we promised, they did not come.', note: 'のに carries genuine disappointment.' },
    ],
    linkedFormKeys: ['plain_past', 'plain_nonpast', 'te', 'nominal_no'],
    check: {
      id: 'chk_mod_discourse',
      promptJp: '「急いでいた＿、終電に間に合わなかった」。残念な気持ちを表す接続はどれですか。',
      promptEn: 'Which connector expresses regretful contrast ("even though I hurried")?',
      optionsJp: ['のに', 'ので', 'から'],
      optionsReading: ['のに', 'ので', 'から'],
      correctIndex: 0,
      explanationJp: '「のに」は予想に反する結果への驚きや残念さを表します。「ので／から」は理由です。',
      explanationEn: 'のに expresses unexpected or disappointing contrast ("even though").',
      wordSurface: '急ぐ',
      wordClass: 'godan',
      formKey: 'te_ita',
    },
  },
  {
    id: 'mod_pragmatics',
    number: 10,
    titleEn: 'Register, Pragmatics & Nuance',
    titleJp: '待遇表現・縮約・自然な配慮',
    band: 'Media/Advanced',
    summary: 'Shift seamlessly between casual contractions, polite requests, indirect refusals, hedging, and honorific/humble verbs without sounding robotic.',
    keyTakeaways: [
      'Spoken contractions: ている→てる, てしまう→ちゃう, ておく→とく, なければ→なきゃ. Keep them out of formal writing.',
      'Indirect refusal: 今日はちょっと難しいです / また別の機会に (softer and more natural than 無理です).',
      'Honorific/humble pairs keep the same SOV skeleton: 言う→おっしゃる, する→なさる, くれる→くださる, 見る→拝見する.',
    ],
    examples: [
      { jp: '今すぐ確認しとくね。', reading: 'いますぐかくにんしとくね。', en: 'I will check it right away ahead of time.', note: 'Casual contraction: 確認しておく -> 確認しとく.' },
      { jp: '本日は少し都合がつきかねます。', reading: 'ほんじつはすこしつごうがつきかねます。', en: 'Unfortunately I cannot make it today.', note: 'Polite formal refusal.' },
      { jp: '資料をお送りいただきありがとうございます。', reading: 'しりょうをおおくりいただきありがとうございます。', en: 'Thank you kindly for sending the document.', note: 'Humble/respectful frame on the exact same SOV slots.' },
    ],
    linkedFormKeys: ['te_iru_casual', 'te_shimau_casual', 'polite_nonpast', 'volitional_polite'],
    check: {
      id: 'chk_mod_pragmatics',
      promptJp: '目上の人の誘いをやわらかく断るとき、最も自然な言い方はどれですか。',
      promptEn: 'Which is the most natural gentle refusal to a superior or client?',
      optionsJp: [
        '申し訳ありませんが、今日は少し難しいです。',
        '今日は無理だ。',
        '行かない。',
      ],
      optionsReading: [
        'もうしわけありませんが、きょうはすこしむずかしいです。',
        'きょうはむりだ。',
        'いかない。',
      ],
      correctIndex: 0,
      explanationJp: '日本語では直接「無理／行かない」と言う代わりに「少し難しいです」とクッションを置くのが自然です。',
      explanationEn: 'Softening with 申し訳ありませんが and 少し難しいです sounds respectful and natural.',
      wordSurface: '難しい',
      wordClass: 'i_adj',
      formKey: 'polite_nonpast',
    },
  },
];

// =============================================================================
// 2. 13-ROW ENGLISH-TO-JAPANESE TENSE & ASPECT COMPARISON MATRIX
// =============================================================================

export const ENGLISH_JAPANESE_TENSE_MATRIX: TenseAspectRow[] = [
  {
    id: 'ta_pres_simple',
    englishConcept: 'Present simple',
    group: 'present',
    jpExample: '毎日、日本語を勉強する。',
    reading: 'まいにち、にほんごをべんきょうする。',
    enTranslation: 'I study Japanese every day.',
    japaneseStructure: 'Plain/Polite Nonpast + habit phrase',
    explanation: 'Nonpast covers habits, routines, and timeless facts.',
    nearbyAlternative: { jp: '毎日勉強している。', reading: 'まいにちべんきょうしている。', nuance: 'ている emphasizes an ongoing phase/routine.' },
    targetWord: '勉強する',
    wordClass: 'suru',
    formKey: 'plain_nonpast',
  },
  {
    id: 'ta_pres_cont',
    englishConcept: 'Present continuous',
    group: 'present',
    jpExample: '今、日本語を勉強している。',
    reading: 'いま、にほんごをべんきょうしている。',
    enTranslation: 'I am studying Japanese right now.',
    japaneseStructure: 'て-form + いる / います',
    explanation: 'With action verbs, ている captures motion happening right now.',
    nearbyAlternative: { jp: '今、勉強してる。', reading: 'いま、べんきょうしてる。', nuance: 'Casual spoken contraction drops い.' },
    targetWord: '勉強する',
    wordClass: 'suru',
    formKey: 'te_iru',
  },
  {
    id: 'ta_pres_perf_comp',
    englishConcept: 'Present perfect (completed)',
    group: 'present',
    jpExample: 'もう宿題を終えた。',
    reading: 'もうしゅくだいをおえた。',
    enTranslation: 'I have already finished my homework.',
    japaneseStructure: 'もう + Past (た) [or てしまった]',
    explanation: 'Past form plus もう signals current completion; Japanese has no universal have + participle verb.',
    nearbyAlternative: { jp: 'もう終えてしまった。', reading: 'もうおえてしまった。', nuance: 'てしまった highlights complete finality.' },
    targetWord: '終える',
    wordClass: 'ichidan',
    formKey: 'plain_past',
  },
  {
    id: 'ta_pres_perf_exp',
    englishConcept: 'Present perfect (experience)',
    group: 'present',
    jpExample: '日本に行ったことがある。',
    reading: 'にほんにいったことがある。',
    enTranslation: 'I have been to Japan (before).',
    japaneseStructure: 'た-form + ことがある',
    explanation: 'Packages a past event as life experience using nominalizer こと.',
    targetWord: '行く',
    wordClass: 'godan',
    formKey: 'plain_past',
  },
  {
    id: 'ta_pres_perf_cont',
    englishConcept: 'Present perfect continuous',
    group: 'present',
    jpExample: '二時間前から勉強している。',
    reading: 'にじかんまえからべんきょうしている。',
    enTranslation: 'I have been studying for two hours.',
    japaneseStructure: 'Duration/since phrase + ている',
    explanation: 'Pairs a starting-time phrase with ongoing ている rather than a separate tense inflection.',
    targetWord: '勉強する',
    wordClass: 'suru',
    formKey: 'te_iru',
  },
  {
    id: 'ta_past_simple',
    englishConcept: 'Past simple',
    group: 'past',
    jpExample: '昨日、勉強した。',
    reading: 'きのう、べんきょうした。',
    enTranslation: 'I studied yesterday.',
    japaneseStructure: 'Plain/Polite Past (た / ました)',
    explanation: 'Simple completed event anchored in the past.',
    targetWord: '勉強する',
    wordClass: 'suru',
    formKey: 'plain_past',
  },
  {
    id: 'ta_past_cont',
    englishConcept: 'Past continuous',
    group: 'past',
    jpExample: '彼が来たとき、勉強していた。',
    reading: 'かれがきたとき、べんきょうしていた。',
    enTranslation: 'When he arrived, I was studying.',
    japaneseStructure: 'て-form + いた / いました',
    explanation: 'Shows an action already underway at a specific past reference point.',
    targetWord: '勉強する',
    wordClass: 'suru',
    formKey: 'te_ita',
  },
  {
    id: 'ta_past_perf',
    englishConcept: 'Past perfect',
    group: 'past',
    jpExample: '彼が着く前に、もう宿題を終えていた。',
    reading: 'かれがつくまえに、もうしゅくだいをおえていた。',
    enTranslation: 'Before he arrived, I had already finished my homework.',
    japaneseStructure: '前に + もう + ていた',
    explanation: 'Expresses prior completion relative to a later past moment through clause framing.',
    targetWord: '終える',
    wordClass: 'ichidan',
    formKey: 'te_ita',
  },
  {
    id: 'ta_past_perf_cont',
    englishConcept: 'Past perfect continuous',
    group: 'past',
    jpExample: 'その時まで二時間勉強していた。',
    reading: 'そのときまでにじかんべんきょうしていた。',
    enTranslation: 'By that time, I had been studying for two hours.',
    japaneseStructure: 'Duration + まで + ていた',
    explanation: 'Duration up to a past boundary combines time phrase + ていた.',
    targetWord: '勉強する',
    wordClass: 'suru',
    formKey: 'te_ita',
  },
  {
    id: 'ta_fut_simple',
    englishConcept: 'Future simple',
    group: 'future',
    jpExample: '明日、勉強する。',
    reading: 'あした、べんきょうする。',
    enTranslation: 'I will study tomorrow.',
    japaneseStructure: 'Nonpast + future time context',
    explanation: 'Japanese uses the exact same nonpast form for future; context or つもり/予定 clarifies nuance.',
    nearbyAlternative: { jp: '明日、勉強する予定です。', reading: 'あした、べんきょうするよていです。', nuance: '予定 highlights a scheduled plan.' },
    targetWord: '勉強する',
    wordClass: 'suru',
    formKey: 'plain_nonpast',
  },
  {
    id: 'ta_fut_cont',
    englishConcept: 'Future continuous',
    group: 'future',
    jpExample: '明日の今ごろは勉強していると思う。',
    reading: 'あしたのいまごろはべんきょうしているとおもう。',
    enTranslation: 'Around this time tomorrow, I will be studying.',
    japaneseStructure: 'Future anchor + ている + と思う / だろう',
    explanation: 'Combines future time framing with progressive aspect and speaker expectation.',
    targetWord: '勉強する',
    wordClass: 'suru',
    formKey: 'te_iru',
  },
  {
    id: 'ta_fut_perf',
    englishConcept: 'Future perfect',
    group: 'future',
    jpExample: '明日までに読み終えているはずだ。',
    reading: 'あしたまでによみおえているはずだ。',
    enTranslation: 'I should have finished reading it by tomorrow.',
    japaneseStructure: 'までに + V-終えている + はずだ',
    explanation: 'Deadline までに + resultant ている + expectation はず expresses expected completion.',
    targetWord: '終える',
    wordClass: 'ichidan',
    formKey: 'te_iru',
  },
  {
    id: 'ta_fut_perf_cont',
    englishConcept: 'Future perfect continuous',
    group: 'future',
    jpExample: '来月で日本語を勉強し始めて三年になる。',
    reading: 'らいげつでにほんごをべんきょうしはじめてさんねんになる。',
    enTranslation: 'Next month I will have been studying Japanese for three years.',
    japaneseStructure: '〜し始めて + Duration + になる',
    explanation: 'Expresses duration reaching a future milestone naturally instead of forcing a verb suffix.',
    targetWord: '始める',
    wordClass: 'ichidan',
    formKey: 'te',
  },
];

// =============================================================================
// 3. 10-ROW ENGLISH "-ING" COUNTERPARTS CLUSTER & て-FORM FAMILY
// =============================================================================

export const ENGLISH_ING_COUNTERPARTS: IngCounterpartRow[] = [
  {
    id: 'ing_ongoing',
    englishFunction: 'Ongoing action right now',
    englishExample: 'I am eating.',
    jpExample: '今、食べている。',
    reading: 'いま、たべている。',
    enTranslation: 'I am eating right now.',
    structureLabel: 'て-form + いる / てる / ています',
    discoveryNote: 'Action verbs + ている capture motion in progress. Casual speech contracts てる.',
    contrastPair: { jp: '今、食べてるよ。', reading: 'いま、たべてるよ。', nuance: 'Casual spoken reduction drops い.' },
  },
  {
    id: 'ing_past_ongoing',
    englishFunction: 'Ongoing action in the past',
    englishExample: 'I was eating.',
    jpExample: '電話が来たとき、食べていた。',
    reading: 'でんわがきたとき、たべていた。',
    enTranslation: 'When the call came, I was eating.',
    structureLabel: 'て-form + いた / てた / ていました',
    discoveryNote: 'Compare plain past 食べた (finished eating) vs 食べていた (mid-meal at that moment).',
    contrastPair: { jp: 'もう食べた。', reading: 'もうたべた。', nuance: 'Finished action, not ongoing.' },
  },
  {
    id: 'ing_resultant',
    englishFunction: 'Resultant state',
    englishExample: 'The door is open.',
    jpExample: 'ドアが開いている。',
    reading: 'どあがあいている。',
    enTranslation: 'The door is open.',
    structureLabel: 'Intransitive change verb + ている',
    discoveryNote: 'Instant change-of-state verbs (開く, 閉まる, 知る, 住む, 結婚する) express a continuing result.',
    contrastPair: { jp: 'ドアを開けている。', reading: 'どあをあけている。', nuance: 'Transitive 開ける = someone is keeping/propping it open.' },
  },
  {
    id: 'ing_habit',
    englishFunction: 'Habit / ongoing phase',
    englishExample: 'I run every day (these days).',
    jpExample: '毎日走っている。',
    reading: 'まいにちはしっている。',
    enTranslation: 'I have been running every day.',
    structureLabel: 'Frequency adverb + ている',
    discoveryNote: 'Does not mean you are mid-jog at this exact second; it signals a repeated ongoing routine.',
  },
  {
    id: 'ing_gerund_no',
    englishFunction: 'Gerund as noun (preference/direct)',
    englishExample: 'I like reading books.',
    jpExample: '本を読むのが好きだ。',
    reading: 'ほんをよむのがすきだ。',
    enTranslation: 'I like reading books.',
    structureLabel: 'Plain verb + の',
    discoveryNote: 'の turns a verb clause into a concrete noun-like phrase. Preferred with 好き, 上手, 見える, 聞こえる.',
  },
  {
    id: 'ing_gerund_koto',
    englishFunction: 'Action as abstract topic / concept',
    englishExample: 'Learning Japanese is fun.',
    jpExample: '日本語を学ぶことは楽しい。',
    reading: 'にほんごをまなぶことはたのしい。',
    enTranslation: 'Learning Japanese is fun.',
    structureLabel: 'Plain verb + こと',
    discoveryNote: 'こと frames an action as an abstract concept; required for ことができる / ことがある.',
  },
  {
    id: 'ing_attributive',
    englishFunction: 'Attributive "-ing" describing a noun',
    englishExample: 'a person who is running',
    jpExample: '走っている人',
    reading: 'はしっているひと',
    enTranslation: 'the person who is running',
    structureLabel: 'Relative clause + Noun',
    discoveryNote: 'Place the entire verb phrase right BEFORE the noun with zero "who/that" word.',
  },
  {
    id: 'ing_simultaneous',
    englishFunction: 'Simultaneous "-ing" ("while doing")',
    englishExample: 'I study while listening to music.',
    jpExample: '音楽を聴きながら勉強する。',
    reading: 'おんがくをききながらべんきょうする。',
    enTranslation: 'I study while listening to music.',
    structureLabel: 'ます-stem + ながら',
    discoveryNote: 'The main action lands last (勉強する). Formal written Japanese sometimes uses つつ.',
    contrastPair: { jp: '音楽を聴いてから勉強する。', reading: 'おんがくをきいてからべんきょうする。', nuance: 'てから means one after another, NOT simultaneously.' },
  },
  {
    id: 'ing_phase',
    englishFunction: 'Starting / continuing / finishing',
    englishExample: 'start reading / keep reading / finish reading',
    jpExample: '読み始める／読み続ける／読み終える',
    reading: 'よみはじめる／よみつづける／よみおえる',
    enTranslation: 'start / continue / finish reading',
    structureLabel: 'ます-stem + 始める / 続ける / 終える',
    discoveryNote: 'Productive compound verbs attach directly onto the ます-stem (no particle needed).',
  },
  {
    id: 'ing_lexical_adj',
    englishFunction: 'Lexical "-ing" adjectives',
    englishExample: 'interesting, boring',
    jpExample: '面白い／退屈だ／つまらない',
    reading: 'おもしろい／たいくつだ／つまらない',
    enTranslation: 'interesting / boring',
    structureLabel: 'Standalone い-adj or な-adj',
    discoveryNote: 'Japanese uses dedicated adjectives rather than attaching a universal "-ing" ending to verbs.',
  },
];

export const TE_FORM_FAMILY: TeFormFamilyItem[] = [
  { id: 'te_seq', pattern: 'Aて、B', label: 'Sequential Link', jpExample: '駅に着いて、すぐ連絡した。', reading: 'えきについて、すぐれんらくした。', en: 'I arrived at the station and contacted them right away.', nuance: 'Only the final verb carries tense and politeness.' },
  { id: 'te_req', pattern: '〜てください', label: 'Polite Request', jpExample: 'もう少しゆっくり話してください。', reading: 'もうすこしゆっくりはなしてください。', en: 'Please speak a little more slowly.', nuance: 'With friends, drop ください and add ね.' },
  { id: 'te_perm', pattern: '〜てもいい', label: 'Permission', jpExample: 'ここで写真を撮ってもいいですか。', reading: 'ここでしゃしんをとってもいいですか。', en: 'May I take a photo here?', nuance: 'Casual question: 撮ってもいい？' },
  { id: 'te_prohib', pattern: '〜てはいけない', label: 'Prohibition', jpExample: 'ここで走ってはいけません。', reading: 'ここではしってはいけません。', en: 'You must not run here.', nuance: 'Spoken contraction: 走っちゃダメ。', contractionNote: 'ては → ちゃ / では → じゃ' },
  { id: 'te_oku', pattern: '〜ておく', label: 'Do in Advance', jpExample: '事前に地図を調べておく。', reading: 'じぜんにちずをしらべておく。', en: 'Look up the map ahead of time.', nuance: 'Prepares a state for later.', contractionNote: 'ておく → とく / でおく → どく' },
  { id: 'te_miru', pattern: '〜てみる', label: 'Try Doing', jpExample: '新しい表現を使ってみよう。', reading: 'あたらしいひょうげんをつかってみよう。', en: 'Let’s try using the new expression.', nuance: 'Means "give it a try and see."' },
  { id: 'te_shimau', pattern: '〜てしまう', label: 'Complete / Oops', jpExample: '傘を電車に忘れてしまった。', reading: 'かさをでんしゃにわすれてしまった。', en: 'I accidentally left my umbrella on the train.', nuance: 'Signals finality or regret.', contractionNote: 'てしまう → ちゃう / でしまう → じゃう' },
  { id: 'te_kureru', pattern: '〜てくれる', label: 'Favor Toward Me', jpExample: '教えてくれてありがとう。', reading: 'おしえてくれてありがとう。', en: 'Thank you for telling me.', nuance: 'Use くれる when someone acts kindly toward you.' },
  { id: 'te_morau', pattern: '〜てもらう', label: 'Receive a Favor', jpExample: '先輩に資料を見てもらった。', reading: 'せんぱいにしりょうをみてもらった。', en: 'I had my senior check the document.', nuance: 'Subject is the receiver; mark the helper with に.' },
];

export const SUBJECT_QUESTION_GUIDE: QuestionPatternGuide[] = [
  { id: 'q_ka', label: 'Polite Yes/No', jpMarker: '〜か', register: 'polite', jpExample: '今、駅にいますか。', reading: 'いま、えきにいますか。', en: 'Are you at the station now?', naturalShortAnswer: 'はい、います。／いいえ、まだです。', note: 'Attach か directly after です / ます. No word-order inversion!' },
  { id: 'q_intonation', label: 'Casual Rising Tone', jpMarker: '？', register: 'casual', jpExample: '明日も行く？', reading: 'あしたもいく？', en: 'Are you going tomorrow too?', naturalShortAnswer: 'うん、行くよ。／ううん、行かない。', note: 'In casual speech, simply raise pitch at the end without か.' },
  { id: 'q_masenka', label: 'Invitation Neg. Question', jpMarker: '〜ませんか', register: 'polite', jpExample: '一緒に昼ごはんを食べませんか。', reading: 'いっしょにひるごはんをたべませんか。', en: 'Would you like to eat lunch together?', naturalShortAnswer: 'ぜひ、行きましょう！', note: 'Polite negative questions often invite rather than check a negative fact.' },
  { id: 'q_naino', label: 'Contextual Neg. Question', jpMarker: '〜ないの？', register: 'casual', jpExample: '朝ごはん、食べないの？', reading: 'あさごはん、たべないの？', en: 'Aren’t you eating breakfast?', naturalShortAnswer: 'うん、今日は時間がないんだ。', note: 'の seeks explanation or expresses mild surprise about what the speaker sees.' },
  { id: 'q_wh', label: 'WH / Info Questions', jpMarker: '何・誰・どこ・いつ・どう・なぜ・どれ', register: 'neutral', jpExample: '何時に改札で会いますか。', reading: 'なんじにかいさつであいますか。', en: 'What time shall we meet at the gate?', naturalShortAnswer: '三時に会おう。', note: 'Keep the question word inside the exact slot where the answer belongs!' },
  { id: 'q_indirect', label: 'Embedded Question', jpMarker: '〜かどうか / 疑問詞＋か', register: 'neutral', jpExample: '明日雨が降るかどうか分からない。', reading: 'あしたあめがふるかどうかわからない。', en: 'I don’t know whether it will rain tomorrow.', note: 'Use plain form right before か / かどうか.', naturalShortAnswer: '天気予報を見てみよう。' },
];

// =============================================================================
// 4. 54 CONTEXTUAL SENTENCE FORGE CHALLENGES (Mixed classes, natural variants)
// =============================================================================

export const SENTENCE_FORGE_CHALLENGES: SentenceForgeChallenge[] = [
  // Module 1: Syntax & Particles
  {
    id: 'sf_01', moduleId: 'mod_syntax', band: 'Foundation', wordSurface: 'いる', wordClass: 'ichidan', formKey: 'plain_nonpast', register: 'casual',
    situationJp: '友達から「今どこ？」とLINEが来ました。', situationEn: 'A friend texted "Where are you right now?"',
    promptJp: '「今、駅にいるよ」と答えてください。', promptEn: 'Tell them you are at the station right now (casual).',
    targetSurface: 'いる', acceptedJp: ['今、駅にいるよ。', '今駅にいるよ', '駅にいるよ', '今、駅にいる。', '今駅にいる', 'いま、えきにいるよ'],
    sampleJp: '今、駅にいるよ。', sampleReading: 'いま、えきにいるよ。', sampleEn: 'I am at the station right now.',
    tokens: ['今', '駅に', 'いる', 'よ'], hint: 'Existence of a person uses location pin に + いる.',
    airiNoteJp: '存在の「いる」は「に」と組むよ。「駅でいる」にならないように気をつけて。', airiNoteEn: 'Animate existence (いる) pairs with に, never で.',
  },
  {
    id: 'sf_02', moduleId: 'mod_syntax', band: 'Foundation', wordSurface: '待つ', wordClass: 'godan', formKey: 'te_iru', register: 'casual',
    situationJp: '約束の時間に、改札の前で友達を待っています。', situationEn: 'You are waiting for a friend in front of the ticket gate.',
    promptJp: '「改札の前で待っているよ」と伝えてください。', promptEn: 'Say you are waiting in front of the ticket gate (casual).',
    targetSurface: '待っている', acceptedJp: ['改札の前で待っているよ。', '改札の前で待ってるよ。', '改札の前で待ってるよ', '改札の前で待っている', '改札で待ってるよ', '改札で待っているよ', 'かいさつのまえでまっているよ'],
    sampleJp: '改札の前で待っているよ。', sampleReading: 'かいさつのまえでまっているよ。', sampleEn: 'I am waiting in front of the ticket gate.',
    tokens: ['改札の前で', '待っている', 'よ'], hint: 'Waiting is an action -> use で + 待っている (or casual 待ってる).',
    airiNoteJp: '「待つ」は動作だから「で」を使うよ。会話なら「待ってるよ」もすごく自然。', airiNoteEn: 'Action stage takes で; casual 待ってる is completely natural.',
  },
  {
    id: 'sf_03', moduleId: 'mod_syntax', band: 'Foundation', wordSurface: '使う', wordClass: 'godan', formKey: 'potential_polite', register: 'polite',
    situationJp: '小さなお店が現金のみ対応だと案内します。', situationEn: 'You explain that a small shop accepts cash only.',
    promptJp: '「しか」を使って「現金しか使えません」と書いてください。', promptEn: 'Write "Only cash can be used here" using しか.',
    targetSurface: '使えません', acceptedJp: ['現金しか使えません。', '現金しか使えません', 'げんきんしかつかえません'],
    sampleJp: '現金しか使えません。', sampleReading: 'げんきんしかつかえません。', sampleEn: 'Only cash can be used.',
    tokens: ['現金', 'しか', '使えません'], hint: 'しか always pairs with a negative ending.',
    airiNoteJp: '「しか」の後には必ず否定形（使えません）を置くのが鉄則だよ。', airiNoteEn: 'しか requires a negative predicate to mean "nothing except."',
  },
  {
    id: 'sf_04', moduleId: 'mod_syntax', band: 'Everyday', wordSurface: '着く', wordClass: 'godan', formKey: 'plain_nonpast', register: 'casual',
    situationJp: '電車が順調に進んでいて、三時に到着する見込みです。', situationEn: 'Your train is on time and arrives at 3:00.',
    promptJp: '「三時に駅に着くよ」と送ってください。', promptEn: 'Say "I will arrive at the station at three."',
    targetSurface: '着く', acceptedJp: ['三時に駅に着くよ。', '三時に駅に着く', '3時に駅に着くよ', 'さんじにえきにつくよ', '三時に駅につくよ'],
    sampleJp: '三時に駅に着くよ。', sampleReading: 'さんじにえきにつくよ。', sampleEn: 'I will arrive at the station at three.',
    tokens: ['三時に', '駅に', '着く', 'よ'], hint: 'Exact hour takes に; destination of 着く also takes に.',
    airiNoteJp: '時刻の「に」と到着先の「に」は両方自然だよ。', airiNoteEn: 'Both exact time and arrival destination take に.',
  },
  {
    id: 'sf_05', moduleId: 'mod_syntax', band: 'Everyday', wordSurface: '帰る', wordClass: 'godan', formKey: 'plain_past', register: 'casual',
    situationJp: '用事が終わって、もう家に戻りました。', situationEn: 'You finished your errands and already got back home.',
    promptJp: '「帰る」を使って「もう家に帰ったよ」と言ってください。', promptEn: 'Say "I already returned home." (Watch 帰る = godan!)',
    targetSurface: '帰った', acceptedJp: ['もう家に帰ったよ。', 'もう家に帰ったよ', 'もう家に帰った', '家に帰ったよ', 'もういえにかえったよ'],
    sampleJp: 'もう家に帰ったよ。', sampleReading: 'もういえにかえったよ。', sampleEn: 'I already returned home.',
    tokens: ['もう', '家に', '帰った', 'よ'], hint: '帰る looks like ichidan (-eru) but is godan -> 帰った.',
    airiNoteJp: '「帰る」は五段動詞だから「帰た」じゃなく「帰った」だよ。', airiNoteEn: 'Remember 帰る is godan: 帰った (contrast 変える -> 変えた).',
  },
  // Module 2: Word Classes
  {
    id: 'sf_06', moduleId: 'mod_classes', band: 'Foundation', wordSurface: '高い', wordClass: 'i_adj', formKey: 'plain_past', register: 'casual',
    situationJp: '去年の店の値段と今の値段を比べています。', situationEn: 'Comparing a shop’s prices last year to now.',
    promptJp: '「去年はもう少し高かった」と表現してください。', promptEn: 'Say "Last year it was a little more expensive."',
    targetSurface: '高かった', acceptedJp: ['去年はもう少し高かった。', '去年はもう少し高かった', '去年は高かった', 'きょねんはもうすこしたかかった'],
    sampleJp: '去年はもう少し高かった。', sampleReading: 'きょねんはもうすこしたかかった。', sampleEn: 'Last year it was a little more expensive.',
    tokens: ['去年は', 'もう少し', '高かった'], hint: 'い-adjective past replaces い with かった.',
    airiNoteJp: 'い形容詞は「だった」を付けず「高かった」に直接活用するよ。', airiNoteEn: 'Never add だ/だった to an い-adjective: just い -> かった.',
  },
  {
    id: 'sf_07', moduleId: 'mod_classes', band: 'Foundation', wordSurface: '高い', wordClass: 'i_adj', formKey: 'plain_neg', register: 'casual',
    situationJp: '今の店は思ったより安いです。', situationEn: 'The shop now is not that expensive.',
    promptJp: '「ここはそんなに高くない」と言ってください。', promptEn: 'Say "It is not that expensive here."',
    targetSurface: '高くない', acceptedJp: ['ここはそんなに高くない。', 'ここはそんなに高くない', 'そんなに高くないよ', 'ここはそんなにたかくない'],
    sampleJp: 'ここはそんなに高くない。', sampleReading: 'ここはそんなにたかくない。', sampleEn: 'It is not that expensive here.',
    tokens: ['ここは', 'そんなに', '高くない'], hint: 'Replace final い with くない.',
    airiNoteJp: '「そんなに〜ない」はすごくよく使う自然な組み合わせだよ。', airiNoteEn: 'そんなに + negative smoothly means "not that..."',
  },
  {
    id: 'sf_08', moduleId: 'mod_classes', band: 'Foundation', wordSurface: '静か', wordClass: 'na_adj', formKey: 'attributive', register: 'casual',
    situationJp: '集中できる場所を探しています。', situationEn: 'You want a calm spot to study.',
    promptJp: '「静かなカフェで勉強したい」と組み立ててください。', promptEn: 'Say "I want to study at a quiet café."',
    targetSurface: '静かな', acceptedJp: ['静かなカフェで勉強したい。', '静かなカフェで勉強したい', 'しずかなかふぇでべんきょうしたい'],
    sampleJp: '静かなカフェで勉強したい。', sampleReading: 'しずかなかふぇでべんきょうしたい。', sampleEn: 'I want to study at a quiet café.',
    tokens: ['静かな', 'カフェで', '勉強したい'], hint: 'な-adjective needs な before カフェ.',
    airiNoteJp: '「静か」はな形容詞だから名詞の前は「静かな」だよ。', airiNoteEn: 'Bridge な-adjectives with な before nouns.',
  },
  {
    id: 'sf_09', moduleId: 'mod_classes', band: 'Everyday', wordSurface: '静か', wordClass: 'na_adj', formKey: 'te', register: 'casual',
    situationJp: 'お気に入りのカフェの良さを二つ挙げます。', situationEn: 'You share two good points about your favorite café.',
    promptJp: '「このカフェは静かで、居心地がいい」と繋いでください。', promptEn: 'Say "This café is quiet and cozy."',
    targetSurface: '静かで', acceptedJp: ['このカフェは静かで、居心地がいい。', 'このカフェは静かで居心地がいい。', 'このカフェは静かで居心地がいい', '静かで居心地がいい', 'このかふぇはしずかで、いごこちがいい'],
    sampleJp: 'このカフェは静かで、居心地がいい。', sampleReading: 'このかふぇはしずかで、いごこちがいい。', sampleEn: 'This café is quiet and comfortable.',
    tokens: ['このカフェは', '静かで', '居心地がいい'], hint: 'Chain a な-adjective with で (静かで).',
    airiNoteJp: 'な形容詞を繋ぐときは「で」。い形容詞の「くて」とペアで覚えよう。', airiNoteEn: 'Chain な-adjectives with で and い-adjectives with くて.',
  },
  {
    id: 'sf_10', moduleId: 'mod_classes', band: 'Foundation', wordSurface: 'いい', wordClass: 'i_adj', formKey: 'plain_past', register: 'casual',
    situationJp: 'ぎりぎりで電車に間に合いました。', situationEn: 'You barely made your train in time.',
    promptJp: '「いい」の過去形を使って「間に合ってよかった」と言ってください。', promptEn: 'Say "I am glad I made it in time!" using いい.',
    targetSurface: 'よかった', acceptedJp: ['間に合ってよかった。', '間に合ってよかった！', '間に合ってよかった', 'まにあってよかった'],
    sampleJp: '間に合ってよかった。', sampleReading: 'まにあってよかった。', sampleEn: 'Thank goodness I made it in time.',
    tokens: ['間に合って', 'よかった'], hint: 'いい ALWAYS uses historic stem よ when inflecting.',
    airiNoteJp: '「いかった」はNGだよ。いいの活用はぜんぶ「よ」から始まるの。', airiNoteEn: 'いい always switches to stem よ (よかった, よくない, よくて).',
  },
  {
    id: 'sf_11', moduleId: 'mod_classes', band: 'Foundation', wordSurface: 'いい', wordClass: 'i_adj', formKey: 'plain_neg', register: 'casual',
    situationJp: '今日は体調が少し悪いです。', situationEn: 'You are not feeling well today.',
    promptJp: '「今日は気分がよくない」と言ってください。', promptEn: 'Say "I don’t feel good today." using いい negative.',
    targetSurface: 'よくない', acceptedJp: ['今日は気分がよくない。', '今日は気分がよくない', '今日は気分が良くない', 'きょうはきぶんがよくない'],
    sampleJp: '今日は気分がよくない。', sampleReading: 'きょうはきぶんがよくない。', sampleEn: 'I am not feeling well today.',
    tokens: ['今日は', '気分が', 'よくない'], hint: 'Negative of いい is よくない (never いくない).',
    airiNoteJp: '無理しないでね。「よくない」も「よ」から活用する例外だよ。', airiNoteEn: 'Remember よくない uses the historic よ stem.',
  },
  {
    id: 'sf_12', moduleId: 'mod_classes', band: 'Foundation', wordSurface: '学生', wordClass: 'noun_copula', formKey: 'plain_neg', register: 'casual',
    situationJp: '今はもう卒業して働いています。', situationEn: 'You already graduated and are working now.',
    promptJp: '「私はもう学生じゃない」と伝えてください。', promptEn: 'Say "I am not a student anymore."',
    targetSurface: '学生じゃない', acceptedJp: ['私はもう学生じゃない。', 'もう学生じゃない。', 'もう学生じゃない', 'もう学生ではない', '私はもう学生ではない', 'もうがくせいじゃない'],
    sampleJp: 'もう学生じゃない。', sampleReading: 'もうがくせいじゃない。', sampleEn: 'I am not a student anymore.',
    tokens: ['もう', '学生じゃない'], hint: 'Noun negative: じゃない (formal: ではない).',
    airiNoteJp: '会話なら「じゃない」、書き言葉なら「ではない」がぴったりだよ。', airiNoteEn: 'Both じゃない (spoken) and ではない (formal) are valid.',
  },
  {
    id: 'sf_13', moduleId: 'mod_classes', band: 'Foundation', wordSurface: 'ある', wordClass: 'godan', formKey: 'plain_neg', register: 'casual',
    situationJp: '今日は時間に余裕がありません。', situationEn: 'You have no spare time today.',
    promptJp: '「ある」の否定形を使って「今日は時間がない」と言ってください。', promptEn: 'Say "I don’t have time today." using negative of ある.',
    targetSurface: 'ない', acceptedJp: ['今日は時間がない。', '今日は時間がない', '時間がないよ', 'きょうはじかんがない'],
    sampleJp: '今日は時間がない。', sampleReading: 'きょうはじかんがない。', sampleEn: 'I do not have time today.',
    tokens: ['今日は', '時間が', 'ない'], hint: 'Negative of ある is simply ない (never あらない).',
    airiNoteJp: '「ある」の否定は「あらない」じゃなくて「ない」になる大事な例外だよ。', airiNoteEn: 'ある turns into standalone ない in the negative.',
  },
  {
    id: 'sf_14', moduleId: 'mod_classes', band: 'Everyday', wordSurface: '便利', wordClass: 'na_adj', formKey: 'polite_past', register: 'polite',
    situationJp: '泊まったホテルの立地を丁寧に評価します。', situationEn: 'Politely review a hotel location you stayed at.',
    promptJp: '「駅に近くて、とても便利でした」と書いてください。', promptEn: 'Say "It was close to the station and very convenient" (polite).',
    targetSurface: '便利でした', acceptedJp: ['駅に近くて、とても便利でした。', '駅に近くてとても便利でした', 'とても便利でした', 'えきにちかくて、とてもべんりでした'],
    sampleJp: '駅に近くて、とても便利でした。', sampleReading: 'えきにちかくて、とてもべんりでした。', sampleEn: 'It was close to the station and very convenient.',
    tokens: ['駅に', '近くて', 'とても', '便利でした'], hint: 'い-adj link くて + な-adj polite past でした.',
    airiNoteJp: '「近くて（い形容詞）」と「便利でした（な形容詞）」を自然に繋げたね。', airiNoteEn: 'Cleanly combines い-adj くて with な-adj polite past でした.',
  },
  // Module 3: Conjugation, Tense & Aspect
  {
    id: 'sf_15', moduleId: 'mod_tense_aspect', band: 'Foundation', wordSurface: '食べる', wordClass: 'ichidan', formKey: 'plain_past_neg', register: 'casual',
    situationJp: '朝は寝坊して食事を抜きました。', situationEn: 'You overslept and skipped breakfast.',
    promptJp: '「朝ごはんを食べなかった」と言ってください。', promptEn: 'Say "I did not eat breakfast."',
    targetSurface: '食べなかった', acceptedJp: ['朝ごはんを食べなかった。', '朝ごはんを食べなかった', '朝ご飯を食べなかった', 'あさごはんをたべなかった'],
    sampleJp: '朝ごはんを食べなかった。', sampleReading: 'あさごはんをたべなかった。', sampleEn: 'I did not eat breakfast.',
    tokens: ['朝ごはんを', '食べなかった'], hint: 'Ichidan past negative: drop る + なかった.',
    airiNoteJp: '一段動詞は「る」を取って「なかった」を付けるだけ。すっきりしてるね。', airiNoteEn: 'Ichidan simply drops る and adds なかった.',
  },
  {
    id: 'sf_16', moduleId: 'mod_tense_aspect', band: 'Everyday', wordSurface: '読む', wordClass: 'godan', formKey: 'te_ita', register: 'casual',
    situationJp: '友達から電話が来た時、ちょうど本を読んでいる最中でした。', situationEn: 'When your friend called, you were in the middle of reading.',
    promptJp: '「電話が来たとき、本を読んでいた」と言ってください。', promptEn: 'Say "When the call came, I was reading a book."',
    targetSurface: '読んでいた', acceptedJp: ['電話が来たとき、本を読んでいた。', '電話が来たとき、本を読んでた。', '電話が来たとき本を読んでいた', '本を読んでいた', '本を読んでた', 'でんわがきたとき、ほんをよんでいた'],
    sampleJp: '電話が来たとき、本を読んでいた。', sampleReading: 'でんわがきたとき、ほんをよんでいた。', sampleEn: 'When the call came, I was reading a book.',
    tokens: ['電話が来たとき', '本を', '読んでいた'], hint: 'む godan nasalizes to んで + いた.',
    airiNoteJp: '「読む」は「読んでいた」になるよ。会話なら「読んでた」でもOK。', airiNoteEn: 'む verbs take んで; casual 読んでた is also accepted.',
  },
  {
    id: 'sf_17', moduleId: 'mod_tense_aspect', band: 'Everyday', wordSurface: '開く', wordClass: 'godan', formKey: 'te_iru', register: 'casual',
    situationJp: '部屋に入るとドアがすでに開いた状態でした。', situationEn: 'You see the door standing open.',
    promptJp: '「ドアが開いている」と描写してください。', promptEn: 'Say "The door is open" (resultant state).',
    targetSurface: '開いている', acceptedJp: ['ドアが開いている。', 'ドアが開いている', 'ドアが開いてる', 'どあがあいている'],
    sampleJp: 'ドアが開いている。', sampleReading: 'どあがあいている。', sampleEn: 'The door is open.',
    tokens: ['ドアが', '開いている'], hint: 'Intransitive 開く + ている = continuing open state.',
    airiNoteJp: '「開いている」は「今も開いたまま」っていう結果の状態を表すよ。', airiNoteEn: 'Intransitive 開く takes が and expresses a resulting state with ている.',
  },
  {
    id: 'sf_18', moduleId: 'mod_tense_aspect', band: 'Everyday', wordSurface: '開ける', wordClass: 'ichidan', formKey: 'te_kudasai', register: 'polite',
    situationJp: '部屋が少し暑いので、窓を開けてほしいと丁寧に頼みます。', situationEn: 'Ask someone politely to open the window.',
    promptJp: '「窓を開けてください」と頼んでください。', promptEn: 'Ask politely: "Please open the window."',
    targetSurface: '開けてください', acceptedJp: ['窓を開けてください。', '窓を開けてください', 'まどをあけてください'],
    sampleJp: '窓を開けてください。', sampleReading: 'まどをあけてください。', sampleEn: 'Please open the window.',
    tokens: ['窓を', '開けてください'], hint: 'Transitive 開ける pairs with を.',
    airiNoteJp: '誰かが動作する他動詞の「開ける」は「を」と組むよ。', airiNoteEn: 'Transitive 開ける takes direct object particle を.',
  },
  {
    id: 'sf_19', moduleId: 'mod_tense_aspect', band: 'Everyday', wordSurface: '急ぐ', wordClass: 'godan', formKey: 'te', register: 'casual',
    situationJp: '発車まであと三分しかありません。', situationEn: 'The train leaves in three minutes.',
    promptJp: '「急ぐ」のて形で「急いで行こう」と言ってください。', promptEn: 'Say "Let’s hurry and go!" (Watch voiced ぐ!)',
    targetSurface: '急いで', acceptedJp: ['急いで行こう。', '急いで行こう！', '急いで行こう', 'いそいでいこう'],
    sampleJp: '急いで行こう。', sampleReading: 'いそいでいこう。', sampleEn: 'Let’s hurry and go.',
    tokens: ['急いで', '行こう'], hint: 'Voiced ぐ keeps its voicing -> いで.',
    airiNoteJp: '「急ぐ」は濁点があるから「急いて」じゃなく「急いで」だよ。', airiNoteEn: 'Voiced ぐ shifts to いで (never いて).',
  },
  {
    id: 'sf_20', moduleId: 'mod_tense_aspect', band: 'Everyday', wordSurface: '話す', wordClass: 'godan', formKey: 'te_kudasai', register: 'polite',
    situationJp: '相手の話す速さが少し速く感じました。', situationEn: 'Someone is speaking a little too fast for you.',
    promptJp: '「もう少しゆっくり話してください」と伝えてください。', promptEn: 'Politely ask them to speak a little more slowly.',
    targetSurface: '話してください', acceptedJp: ['もう少しゆっくり話してください。', 'もう少しゆっくり話してください', 'ゆっくり話してください', 'もうすこしゆっくりはなしてください'],
    sampleJp: 'もう少しゆっくり話してください。', sampleReading: 'もうすこしゆっくりはなしてください。', sampleEn: 'Please speak a little more slowly.',
    tokens: ['もう少し', 'ゆっくり', '話してください'], hint: 'す godan shifts cleanly to して.',
    airiNoteJp: 'す語尾の五段動詞は促音「っ」にならないよ。「話して」だね。', airiNoteEn: 'す verbs shift smoothly to して without small っ.',
  },
  {
    id: 'sf_21', moduleId: 'mod_tense_aspect', band: 'Everyday', wordSurface: '呼ぶ', wordClass: 'godan', formKey: 'plain_past', register: 'casual',
    situationJp: 'さっきタクシーを手配しました。', situationEn: 'You just called a taxi.',
    promptJp: '「タクシーを呼んだ」と言ってください。', promptEn: 'Say "I called a taxi." (ぶ godan!)',
    targetSurface: '呼んだ', acceptedJp: ['タクシーを呼んだ。', 'タクシーを呼んだ', 'たくしーをよんだ'],
    sampleJp: 'タクシーを呼んだ。', sampleReading: 'たくしーをよんだ。', sampleEn: 'I called a taxi.',
    tokens: ['タクシーを', '呼んだ'], hint: 'ぶ/む/ぬ nasalize to んだ.',
    airiNoteJp: 'む・ぶ・ぬはぜんぶ「んだ／んで」仲間だよ。', airiNoteEn: 'ぶ joins む and ぬ with nasal んだ.',
  },
  {
    id: 'sf_22', moduleId: 'mod_tense_aspect', band: 'Everyday', wordSurface: '書く', wordClass: 'godan', formKey: 'te_oku', register: 'casual',
    situationJp: '忘れないように、先にメモを残しておきます。', situationEn: 'You write a note in advance so you won’t forget.',
    promptJp: '「メモを書いておく」と言ってください。', promptEn: 'Say "I will write a note ahead of time."',
    targetSurface: '書いておく', acceptedJp: ['メモを書いておく。', 'メモを書いておく', 'メモを書いとく', 'メモを書いておくよ', 'めもをかいておく'],
    sampleJp: 'メモを書いておく。', sampleReading: 'めもをかいておく。', sampleEn: 'I will write a note ahead of time.',
    tokens: ['メモを', '書いておく'], hint: 'く shifts to いて + おく (casual: 書いとく).',
    airiNoteJp: '準備の「〜ておく」は会話だと「書いとく」みたいに短くなるよ。', airiNoteEn: 'ておく denotes preparation; casual contraction 書いとく also passes.',
  },
  {
    id: 'sf_23', moduleId: 'mod_tense_aspect', band: 'Everyday', wordSurface: '忘れる', wordClass: 'ichidan', formKey: 'te_shimau', register: 'casual',
    situationJp: '電車の中に傘を置いて降りてしまいました。', situationEn: 'You accidentally left your umbrella on the train.',
    promptJp: '「傘を忘れてしまった」と後悔を込めて言ってください。', promptEn: 'Say "I accidentally forgot my umbrella."',
    targetSurface: '忘れてしまった', acceptedJp: ['傘を忘れてしまった。', '傘を忘れてしまった', '傘を忘れちゃった', 'かさをわすれてしまった', 'かさをわすれちゃった'],
    sampleJp: '傘を忘れてしまった。', sampleReading: 'かさをわすれてしまった。', sampleEn: 'I accidentally forgot my umbrella.',
    tokens: ['傘を', '忘れてしまった'], hint: 'てしまう expresses regret; casual 忘れちゃった works too.',
    airiNoteJp: '「しまった／ちゃった」には「あ、やっちゃった」っていう悔しさが入るよ。', airiNoteEn: 'てしまう (casual ちゃう) conveys accidental regret or completion.',
  },
  {
    id: 'sf_24', moduleId: 'mod_tense_aspect', band: 'Everyday', wordSurface: '食べる', wordClass: 'ichidan', formKey: 'te_miru', register: 'casual',
    situationJp: '新しく見つけたラーメン屋を試してみたいです。', situationEn: 'You want to try eating at a new ramen shop.',
    promptJp: '「一度食べてみる」と言ってください。', promptEn: 'Say "I will try eating it once."',
    targetSurface: '食べてみる', acceptedJp: ['一度食べてみる。', '一度食べてみる', '食べてみる', '食べてみるよ', 'いちどたべてみる'],
    sampleJp: '一度食べてみる。', sampleReading: 'いちどたべてみる。', sampleEn: 'I will try eating it once.',
    tokens: ['一度', '食べてみる'], hint: 'て-form + みる means "try doing."',
    airiNoteJp: '「〜てみる」は気軽に試す感じが出せて便利だよ。', airiNoteEn: 'てみる expresses trying something to see how it turns out.',
  },
  {
    id: 'sf_25', moduleId: 'mod_tense_aspect', band: 'Everyday', wordSurface: '来る', wordClass: 'kuru', formKey: 'plain_neg', register: 'casual',
    situationJp: '電車が止まっているので、彼は今日は来なさそうです。', situationEn: 'He will not come today because trains stopped.',
    promptJp: '「来る」の否定形を使って「今日は来ない」と言ってください。', promptEn: 'Say "He is not coming today." (Watch reading こない!)',
    targetSurface: '来ない', acceptedJp: ['今日は来ない。', '今日は来ない', '今日はこない', 'きょうはこない'],
    sampleJp: '今日は来ない。', sampleReading: 'きょうはこない。', sampleEn: 'He is not coming today.',
    tokens: ['今日は', '来ない'], hint: 'Irregular reading: 来ない is read こない.',
    airiNoteJp: '読み方に注意。「きない」じゃなくて「こない」だよ。', airiNoteEn: 'Irregular 来る reads こない in the negative.',
  },
  {
    id: 'sf_26', moduleId: 'mod_tense_aspect', band: 'Everyday', wordSurface: '来る', wordClass: 'kuru', formKey: 'plain_past', register: 'casual',
    situationJp: '先ほど荷物が届き、友達も到着しました。', situationEn: 'Your friend arrived just now.',
    promptJp: '「友達が来た」と言ってください。', promptEn: 'Say "My friend came." (Watch reading きた!)',
    targetSurface: '来た', acceptedJp: ['友達が来た。', '友達が来た', '友達がきた', 'ともだちがきた'],
    sampleJp: '友達が来た。', sampleReading: 'ともだちがきた。', sampleEn: 'My friend came.',
    tokens: ['友達が', '来た'], hint: 'Irregular past reading: 来た (きた).',
    airiNoteJp: '「来た」は「きた」。「来る（くる）→来ます（きます）→来ない（こない）」の三変化を覚えてね。', airiNoteEn: 'Remember the 3 readings of 来: く / き / こ.',
  },
  {
    id: 'sf_27', moduleId: 'mod_tense_aspect', band: 'Everyday', wordSurface: '行く', wordClass: 'godan', formKey: 'plain_past', register: 'casual',
    situationJp: '週末に京都を旅行した話をします。', situationEn: 'Tell someone you went to Kyoto on the weekend.',
    promptJp: '「週末に京都に行った」と言ってください。', promptEn: 'Say "I went to Kyoto on the weekend." (Exception!)',
    targetSurface: '行った', acceptedJp: ['週末に京都に行った。', '週末に京都に行った', '京都に行った', 'しゅうまつにきょうとにいった'],
    sampleJp: '週末に京都に行った。', sampleReading: 'しゅうまつにきょうとにいった。', sampleEn: 'I went to Kyoto on the weekend.',
    tokens: ['週末に', '京都に', '行った'], hint: '行く uses small っ: 行った (never 行いた!).',
    airiNoteJp: '「行った」は例外の促音だよ。毎日使うからすぐ馴染むね。', airiNoteEn: '行く takes 行った / 行って instead of regular く -> い.',
  },
  // Module 4: Future & Modals
  {
    id: 'sf_28', moduleId: 'mod_future_modal', band: 'Everyday', wordSurface: '食べる', wordClass: 'ichidan', formKey: 'tai', register: 'casual',
    situationJp: '食後に友達にデザートを誘います。', situationEn: 'Ask your friend if they want dessert.',
    promptJp: '「デザート、食べたい？」と聞いてください。', promptEn: 'Ask casually: "Do you want to eat dessert?"',
    targetSurface: '食べたい', acceptedJp: ['デザート、食べたい？', 'デザート食べたい？', 'デザート食べたい', 'でざーと、たべたい？'],
    sampleJp: 'デザート、食べたい？', sampleReading: 'でざーと、たべたい？', sampleEn: 'Do you want dessert?',
    tokens: ['デザート', '食べたい？'], hint: 'ます-stem + たい with rising tone.',
    airiNoteJp: '「食べたい？」みたいに助詞「を」を自然に抜くのも会話らしさだよ。', airiNoteEn: 'Natural casual speech often drops を before 食べたい？',
  },
  {
    id: 'sf_29', moduleId: 'mod_future_modal', band: 'Everyday', wordSurface: '読む', wordClass: 'godan', formKey: 'volitional', register: 'casual',
    situationJp: '明日は新しい小説を読み始めようと決めています。', situationEn: 'You have made up your mind to read a book tomorrow.',
    promptJp: '「ようと思う」を使って「明日は本を読もうと思う」と言ってください。', promptEn: 'Express personal intent: "I think I will read a book tomorrow."',
    targetSurface: '読もう', acceptedJp: ['明日は本を読もうと思う。', '明日は本を読もうと思う', '本を読もうと思う', 'あしたはほんをよもうとおもう'],
    sampleJp: '明日は本を読もうと思う。', sampleReading: 'あしたはほんをよもうとおもう。', sampleEn: 'I think I will read a book tomorrow.',
    tokens: ['明日は', '本を', '読もうと思う'], hint: 'Volitional of 読む is 読もう + と思う.',
    airiNoteJp: '自分の意志を柔らかく言うときは「意向形＋と思う」がぴったりだよ。', airiNoteEn: 'Volitional + と思う expresses personal intention naturally.',
  },
  {
    id: 'sf_30', moduleId: 'mod_future_modal', band: 'Everyday', wordSurface: '行く', wordClass: 'godan', formKey: 'plain_nonpast', register: 'polite',
    situationJp: '来月のスケジュールが決まっています。', situationEn: 'Your trip next month is already scheduled.',
    promptJp: '「予定」を使って「来月、大阪へ行く予定です」と伝えてください。', promptEn: 'State a scheduled plan: "I plan/am scheduled to go to Osaka next month."',
    targetSurface: '行く予定', acceptedJp: ['来月、大阪へ行く予定です。', '来月大阪へ行く予定です', '来月、大阪に行く予定です。', '来月大阪に行く予定です', 'らいげつ、おおさかへいくよていです'],
    sampleJp: '来月、大阪へ行く予定です。', sampleReading: 'らいげつ、おおさかへいくよていです。', sampleEn: 'I am scheduled to go to Osaka next month.',
    tokens: ['来月', '大阪へ', '行く予定です'], hint: 'Dictionary form + 予定です signals an official/scheduled plan.',
    airiNoteJp: '「予定」は客観的なスケジュール、「つもり」は自分の固い決心だよ。', airiNoteEn: '予定 signals a scheduled plan; つもり stresses personal intent.',
  },
  {
    id: 'sf_31', moduleId: 'mod_future_modal', band: 'Everyday', wordSurface: '撮る', wordClass: 'godan', formKey: 'te_mo_ii', register: 'polite',
    situationJp: '美術館の係員に写真撮影の確認をします。', situationEn: 'Ask a museum attendant for permission to take a photo.',
    promptJp: '「写真を撮ってもいいですか」と尋ねてください。', promptEn: 'Ask politely: "May I take a photo?"',
    targetSurface: '撮ってもいいですか', acceptedJp: ['写真を撮ってもいいですか。', '写真を撮ってもいいですか', '写真を撮ってもいいですか？', 'しゃしんをとってもいいですか'],
    sampleJp: '写真を撮ってもいいですか。', sampleReading: 'しゃしんをとってもいいですか。', sampleEn: 'May I take a photo?',
    tokens: ['写真を', '撮ってもいいですか'], hint: '撮る is godan る -> 撮って + もいいですか.',
    airiNoteJp: '許可を求めるときは「〜てもいいですか」で丁寧に聞けるよ。', airiNoteEn: 'てもいいですか is the standard polite permission frame.',
  },
  {
    id: 'sf_32', moduleId: 'mod_future_modal', band: 'Everyday', wordSurface: '走る', wordClass: 'godan', formKey: 'te_wa_ikenai', register: 'polite',
    situationJp: '廊下の注意書きを丁寧に読み上げます。', situationEn: 'State a rule prohibiting running in the hallway.',
    promptJp: '「廊下で走ってはいけません」と書いてください。', promptEn: 'Say politely: "You must not run in the hallway."',
    targetSurface: '走ってはいけません', acceptedJp: ['廊下で走ってはいけません。', '廊下で走ってはいけません', 'ろうかではしってはいけません', 'ここで走ってはいけません'],
    sampleJp: '廊下で走ってはいけません。', sampleReading: 'ろうかではしってはいけません。', sampleEn: 'You must not run in the hallway.',
    tokens: ['廊下で', '走ってはいけません'], hint: '走る is godan る -> 走って + はいけません.',
    airiNoteJp: '「走る」も五段動詞だから「走って」だよ。', airiNoteEn: 'Remember 走る is godan -iru -> 走ってはいけません.',
  },
  {
    id: 'sf_33', moduleId: 'mod_future_modal', band: 'Social', wordSurface: '提出する', wordClass: 'suru', formKey: 'nakereba_naranai', register: 'polite',
    situationJp: '課題の締切が明日までです。', situationEn: 'The assignment deadline is tomorrow.',
    promptJp: '「明日までに提出しなければなりません」と伝えてください。', promptEn: 'Say "I must submit it by tomorrow" (polite).',
    targetSurface: '提出しなければなりません', acceptedJp: ['明日までに提出しなければなりません。', '明日までに提出しなければなりません', '明日までに提出しなければならない', '明日までに提出しなきゃ', 'あしたまでにていしゅつしなければなりません'],
    sampleJp: '明日までに提出しなければなりません。', sampleReading: 'あしたまでにていしゅつしなければなりません。', sampleEn: 'I must submit it by tomorrow.',
    tokens: ['明日までに', '提出しなければなりません'], hint: 'Deadline takes までに + する negative conditional + なりません.',
    airiNoteJp: '会話なら「提出しなきゃ」だけど、報告やメールは「なければなりません」だね。', airiNoteEn: 'Formal obligation: なければなりません; casual: なきゃ.',
  },
  {
    id: 'sf_34', moduleId: 'mod_future_modal', band: 'Social', wordSurface: '降る', wordClass: 'godan', formKey: 'plain_nonpast', register: 'casual',
    situationJp: '空に雲が増えてきました。', situationEn: 'Clouds are gathering in the sky.',
    promptJp: '「かもしれない」を使って「明日は雨が降るかもしれない」と言ってください。', promptEn: 'Express possibility: "It might rain tomorrow."',
    targetSurface: '降るかもしれない', acceptedJp: ['明日は雨が降るかもしれない。', '明日は雨が降るかもしれない', '明日雨が降るかもしれない', 'あしたはあめがふるかもしれない'],
    sampleJp: '明日は雨が降るかもしれない。', sampleReading: 'あしたはあめがふるかもしれない。', sampleEn: 'It might rain tomorrow.',
    tokens: ['明日は', '雨が', '降るかもしれない'], hint: 'Plain dictionary form + かもしれない.',
    airiNoteJp: '「だろう」より確信度が低くて、可能性があるときに使うよ。', airiNoteEn: 'かもしれない expresses possibility rather than strong prediction.',
  },
  {
    id: 'sf_35', moduleId: 'mod_future_modal', band: 'Social', wordSurface: '来る', wordClass: 'kuru', formKey: 'potential_polite', register: 'polite',
    situationJp: '土曜日の集まりに参加できるか丁寧に確認します。', situationEn: 'Politely ask someone if they can come on Saturday.',
    promptJp: '「土曜日、来られますか」と尋ねてください。', promptEn: 'Ask politely: "Can you come on Saturday?"',
    targetSurface: '来られますか', acceptedJp: ['土曜日、来られますか。', '土曜日、来られますか？', '土曜日来られますか', 'どようび、こられますか', '土曜日来れますか'],
    sampleJp: '土曜日、来られますか。', sampleReading: 'どようび、こられますか。', sampleEn: 'Can you come on Saturday?',
    tokens: ['土曜日', '来られますか'], hint: 'Standard potential of 来る is 来られる (こられる).',
    airiNoteJp: '標準形は「来られますか（こられますか）」。話し言葉では「来れますか」もよく聞くよ。', airiNoteEn: 'Standard 来られます (こられます); spoken 来れます is also noted.',
  },
  // Module 5: Subject, Agreement & Questions
  {
    id: 'sf_36', moduleId: 'mod_agreement', band: 'Foundation', wordSurface: '行く', wordClass: 'godan', formKey: 'polite_neg', register: 'polite',
    situationJp: '同僚を一緒にランチへ誘います。', situationEn: 'Invite a coworker to have lunch together.',
    promptJp: '「一緒にカフェへ行きませんか」と誘ってください。', promptEn: 'Invite politely: "Won’t you go to the café together?"',
    targetSurface: '行きませんか', acceptedJp: ['一緒にカフェへ行きませんか。', '一緒にカフェへ行きませんか？', '一緒にカフェに行きませんか', 'いっしょにかふぇへいきませんか'],
    sampleJp: '一緒にカフェへ行きませんか。', sampleReading: 'いっしょにかふぇへいきませんか。', sampleEn: 'Would you like to go to the café together?',
    tokens: ['一緒に', 'カフェへ', '行きませんか'], hint: 'Polite negative question 〜ませんか works as a warm invitation.',
    airiNoteJp: '「〜ませんか」は否定じゃなくて「一緒にどうですか」という優しいお誘いだよ。', airiNoteEn: 'Polite negative questions commonly extend an invitation.',
  },
  {
    id: 'sf_37', moduleId: 'mod_agreement', band: 'Everyday', wordSurface: '食べる', wordClass: 'ichidan', formKey: 'plain_neg', register: 'casual',
    situationJp: '友達が朝ごはんに手をつけていないので気になります。', situationEn: 'Notice your friend is not eating breakfast.',
    promptJp: '「朝ごはん、食べないの？」と聞いてください。', promptEn: 'Ask casually with nuance: "Aren’t you eating breakfast?"',
    targetSurface: '食べないの', acceptedJp: ['朝ごはん、食べないの？', '朝ごはん食べないの？', '朝ごはん食べないの', 'あさごはん、たべないの？'],
    sampleJp: '朝ごはん、食べないの？', sampleReading: 'あさごはん、たべないの？', sampleEn: 'Aren’t you eating breakfast?',
    tokens: ['朝ごはん', '食べないの？'], hint: 'Plain negative + の？ asks for context/reason.',
    airiNoteJp: '「〜ないの？」には少し気になる・意外だな、っていうニュアンスがあるよ。', airiNoteEn: 'ないの？ asks for the backstory behind something unexpected.',
  },
  {
    id: 'sf_38', moduleId: 'mod_agreement', band: 'Social', wordSurface: '買う', wordClass: 'godan', formKey: 'te_iru', register: 'casual',
    situationJp: '妹が新しいカメラを欲しがっている様子を話します。', situationEn: 'Report that your sister wants to buy a new camera.',
    promptJp: '三人称の希望として「妹も新しいカメラを買いたがっている」と言ってください。', promptEn: 'Report third-person desire using たがっている.',
    targetSurface: '買いたがっている', acceptedJp: ['妹も新しいカメラを買いたがっている。', '妹も新しいカメラを買いたがっている', 'いもうともあたらしいかめらをかいたがっている'],
    sampleJp: '妹も新しいカメラを買いたがっている。', sampleReading: 'いもうともあたらしいかめらをかいたがっている。', sampleEn: 'My sister wants to buy a new camera too.',
    tokens: ['妹も', '新しいカメラを', '買いたがっている'], hint: 'Third-person outward desire uses ます-stem + たがっている.',
    airiNoteJp: '自分以外の人の希望は「買いたい」じゃなくて「買いたがっている」にすると自然だよ。', airiNoteEn: 'Use たがっている when describing a third party’s visible desire.',
  },
  // Module 6: Voice (Passive / Causative)
  {
    id: 'sf_39', moduleId: 'mod_voice', band: 'Media/Advanced', wordSurface: '降る', wordClass: 'godan', formKey: 'passive', register: 'casual',
    situationJp: '帰り道で突然の雨に濡れてしまいました。', situationEn: 'You got caught in sudden rain on your way home.',
    promptJp: '迷惑受身で「帰り道に雨に降られた」と言ってください。', promptEn: 'Use indirect passive: "I got rained on on the way home."',
    targetSurface: '降られた', acceptedJp: ['帰り道に雨に降られた。', '帰り道に雨に降られた', '雨に降られた', 'かえりみちにあめにふられた'],
    sampleJp: '帰り道に雨に降られた。', sampleReading: 'かえりみちにあめにふられた。', sampleEn: 'I got caught in the rain on the way home.',
    tokens: ['帰り道に', '雨に', '降られた'], hint: 'Passive of 降る is 降られる -> past 降られた.',
    airiNoteJp: '「雨に降られた」は困った気持ちを伝える日本語らしい受身だよ。', airiNoteEn: 'Indirect (adversity) passive conveys feeling inconvenienced.',
  },
  {
    id: 'sf_40', moduleId: 'mod_voice', band: 'Media/Advanced', wordSurface: '待つ', wordClass: 'godan', formKey: 'causative_passive', register: 'casual',
    situationJp: '病院の受付で二時間も待たなければなりませんでした。', situationEn: 'You were forced to wait two hours at the clinic.',
    promptJp: '「病院で二時間待たされた」と表現してください。', promptEn: 'Say "I was made to wait two hours at the hospital."',
    targetSurface: '待たされた', acceptedJp: ['病院で二時間待たされた。', '病院で二時間待たされた', '病院で二時間待たせられた。', '病院で二時間待たせられた', 'びょういんでにじかんまたされた'],
    sampleJp: '病院で二時間待たされた。', sampleReading: 'びょういんでにじかんまたされた。', sampleEn: 'I was made to wait two hours at the hospital.',
    tokens: ['病院で', '二時間', '待たされた'], hint: 'Both 待たせられた and contracted 待たされた are valid!',
    airiNoteJp: '「待たせられた」の縮約「待たされた」は会話でとってもよく使うよ。', airiNoteEn: 'Both full 待たせられた and natural contracted 待たされた pass.',
  },
  {
    id: 'sf_41', moduleId: 'mod_voice', band: 'Media/Advanced', wordSurface: '休む', wordClass: 'godan', formKey: 'causative', register: 'polite',
    situationJp: '少し疲れたので、休憩の許可をもらいます。', situationEn: 'Politely ask permission to rest for a moment.',
    promptJp: '使役形＋てくださいで「少し休ませてください」と言ってください。', promptEn: 'Ask politely: "Please let me rest a little."',
    targetSurface: '休ませてください', acceptedJp: ['少し休ませてください。', '少し休ませてください', 'すこしやすませてください'],
    sampleJp: '少し休ませてください。', sampleReading: 'すこしやすませてください。', sampleEn: 'Please let me rest a little.',
    tokens: ['少し', '休ませてください'], hint: 'Causative of 休む is 休ませる -> 休ませて + ください.',
    airiNoteJp: '使役「〜させてください」は丁寧な許可のお願いになるよ。', airiNoteEn: 'Causative + てください is the classic polite "please let me..." form.',
  },
  {
    id: 'sf_42', moduleId: 'mod_voice', band: 'Media/Advanced', wordSurface: '褒める', wordClass: 'ichidan', formKey: 'passive', register: 'casual',
    situationJp: 'プレゼンがうまくいって先生に評価されました。', situationEn: 'Your teacher praised your presentation.',
    promptJp: '受身形で「先生に褒められた」と言ってください。', promptEn: 'Say "I was praised by the teacher."',
    targetSurface: '褒められた', acceptedJp: ['先生に褒められた。', '先生に褒められた', '先生にほめられた', 'せんせいにほめられた'],
    sampleJp: '先生に褒められた。', sampleReading: 'せんせいにほめられた。', sampleEn: 'I was praised by my teacher.',
    tokens: ['先生に', '褒められた'], hint: 'Ichidan passive adds られる; mark the doer with に.',
    airiNoteJp: '同じ「褒められた」でも「先生に」があるから受身だってすぐ分かるね。', airiNoteEn: 'The agent marker に immediately disambiguates られる as passive.',
  },
  // Module 7: Conditionals
  {
    id: 'sf_43', moduleId: 'mod_conditionals', band: 'Social', wordSurface: '押す', wordClass: 'godan', formKey: 'cond_to', register: 'polite',
    situationJp: '自動販売機やエレベーターの仕組みを説明します。', situationEn: 'Explain how a button works automatically.',
    promptJp: '「このボタンを押すと開きます」と言ってください。', promptEn: 'Use automatic と: "If you press this button, it opens."',
    targetSurface: '押すと', acceptedJp: ['このボタンを押すと開きます。', 'このボタンを押すと開きます', 'このぼたんをおすとあきます'],
    sampleJp: 'このボタンを押すと開きます。', sampleReading: 'このぼたんをおすとあきます。', sampleEn: 'When you press this button, it opens.',
    tokens: ['このボタンを', '押すと', '開きます'], hint: 'Automatic cause-and-effect uses dictionary form + と.',
    airiNoteJp: '機械や自然の自動的な結果には「と」がぴったりだよ。', airiNoteEn: 'と fits automatic/mechanical results cleanly.',
  },
  {
    id: 'sf_44', moduleId: 'mod_conditionals', band: 'Social', wordSurface: '着く', wordClass: 'godan', formKey: 'cond_tara', register: 'casual',
    situationJp: '先に家を出た友達に、到着後の連絡をお願いします。', situationEn: 'Ask your friend to text you once they arrive.',
    promptJp: '「駅に着いたら連絡してね」と言ってください。', promptEn: 'Say "Message me when you reach the station."',
    targetSurface: '着いたら', acceptedJp: ['駅に着いたら連絡してね。', '駅に着いたら連絡してね', '駅に着いたら連絡して', 'えきについたられんらくしてね'],
    sampleJp: '駅に着いたら連絡してね。', sampleReading: 'えきについたられんらくしてね。', sampleEn: 'Message me once you reach the station.',
    tokens: ['駅に', '着いたら', '連絡してね'], hint: 'たら allows requests/commands in the second clause.',
    airiNoteJp: '依頼（連絡してね）を続けるから「着くと」じゃなく「着いたら」を使うよ。', airiNoteEn: 'たら pairs naturally with follow-up requests.',
  },
  {
    id: 'sf_45', moduleId: 'mod_conditionals', band: 'Social', wordSurface: '練習する', wordClass: 'suru', formKey: 'cond_ba', register: 'casual',
    situationJp: '毎日少しずつ続ける良さを伝えます。', situationEn: 'Give general advice about practicing daily.',
    promptJp: 'ば形を使って「毎日練習すれば上手になる」と言ってください。', promptEn: 'Say "If you practice every day, you will get better."',
    targetSurface: '練習すれば', acceptedJp: ['毎日練習すれば上手になる。', '毎日練習すれば上手になる', 'まいにちれんしゅうすればじょうずになる'],
    sampleJp: '毎日練習すれば上手になる。', sampleReading: 'まいにちれんしゅうすればじょうずになる。', sampleEn: 'If you practice every day, you will get better.',
    tokens: ['毎日', '練習すれば', '上手になる'], hint: 'Conditional ば of する is すれば.',
    airiNoteJp: '一般的なアドバイスや法則には「ば形」がとても引き締まるよ。', airiNoteEn: 'ば focuses cleanly on general conditions and advice.',
  },
  {
    id: 'sf_46', moduleId: 'mod_conditionals', band: 'Social', wordSurface: '紅茶', wordClass: 'noun_copula', formKey: 'cond_nara', register: 'casual',
    situationJp: '友達が「紅茶が好き」と言った直後におすすめの店を紹介します。', situationEn: 'Your friend just said they love black tea; recommend a shop.',
    promptJp: '「なら」を使って「紅茶なら、この店がいいよ」と言ってください。', promptEn: 'Pick up the topic with なら: "If it’s tea, this shop is great."',
    targetSurface: '紅茶なら', acceptedJp: ['紅茶なら、この店がいいよ。', '紅茶ならこの店がいいよ', '紅茶なら、このお店がいいよ', 'こうちゃなら、このみせがいいよ'],
    sampleJp: '紅茶なら、この店がいいよ。', sampleReading: 'こうちゃなら、このみせがいいよ。', sampleEn: 'If it is black tea you want, this shop is great.',
    tokens: ['紅茶なら', 'この店が', 'いいよ'], hint: 'Attach なら directly to nouns (never 紅茶だなら!).',
    airiNoteJp: '相手の言葉を受けて「それなら」と提案するときに「なら」が光るよ。', airiNoteEn: 'なら picks up a topic directly from conversation context.',
  },
  // Module 8: Nominalization & Gerunds
  {
    id: 'sf_47', moduleId: 'mod_nominalization', band: 'Social', wordSurface: '読む', wordClass: 'godan', formKey: 'nominal_no', register: 'casual',
    situationJp: '趣味として読書が好きなことを伝えます。', situationEn: 'Say you enjoy reading books.',
    promptJp: '「本を読むのが好き」と表現してください。', promptEn: 'Say "I like reading books." using の.',
    targetSurface: '読むの', acceptedJp: ['本を読むのが好き。', '本を読むのが好きだ。', '本を読むのが好きです。', '本を読むのが好き', 'ほんをよむのがすき'],
    sampleJp: '本を読むのが好き。', sampleReading: 'ほんをよむのがすき。', sampleEn: 'I like reading books.',
    tokens: ['本を', '読むのが', '好き'], hint: 'Plain verb + の works like English gerund "-ing."',
    airiNoteJp: '「好き・苦手」と一緒に使うときは「の」がすごく自然だよ。', airiNoteEn: 'Use の to turn an action into the object of 好き / 上手.',
  },
  {
    id: 'sf_48', moduleId: 'mod_nominalization', band: 'Social', wordSurface: '聴く', wordClass: 'godan', formKey: 'masu_stem', register: 'casual',
    situationJp: '勉強しながら音楽をかけています。', situationEn: 'You listen to music at the same time as studying.',
    promptJp: '「音楽を聴きながら勉強する」と言ってください。', promptEn: 'Say "I study while listening to music." using ながら.',
    targetSurface: '聴きながら', acceptedJp: ['音楽を聴きながら勉強する。', '音楽を聞きながら勉強する。', '音楽を聴きながら勉強する', '音楽を聞きながら勉強する', 'おんがくをききながらべんきょうする'],
    sampleJp: '音楽を聴きながら勉強する。', sampleReading: 'おんがくをききながらべんきょうする。', sampleEn: 'I study while listening to music.',
    tokens: ['音楽を', '聴きながら', '勉強する'], hint: 'ます-stem (聴き) + ながら + main verb.',
    airiNoteJp: '英語の while doing は日本語では「ます語幹＋ながら」だね。', airiNoteEn: 'ながら expresses simultaneous actions cleanly.',
  },
  {
    id: 'sf_49', moduleId: 'mod_nominalization', band: 'Social', wordSurface: '読む', wordClass: 'godan', formKey: 'nominal_koto', register: 'polite',
    situationJp: '日本語の本がだんだん読めるようになってきました。', situationEn: 'Share that you can read Japanese books now.',
    promptJp: '「ことができる」を使って「日本語の本を読むことができます」と言ってください。', promptEn: 'Say politely: "I can read Japanese books." using ことができる.',
    targetSurface: '読むこと', acceptedJp: ['日本語の本を読むことができます。', '日本語の本を読むことができます', 'にほんごのほんをよむことができます'],
    sampleJp: '日本語の本を読むことができます。', sampleReading: 'にほんごのほんをよむことができます。', sampleEn: 'I can read Japanese books.',
    tokens: ['日本語の本を', '読むこと', 'ができます'], hint: 'Always use こと (not の) in ことができる.',
    airiNoteJp: '「ことができる」は少し改まった可能表現で、書き言葉にもぴったりだよ。', airiNoteEn: 'Dictionary form + ことができる always uses こと.',
  },
  // Module 9: Discourse & Clauses
  {
    id: 'sf_50', moduleId: 'mod_discourse', band: 'Media/Advanced', wordSurface: '買う', wordClass: 'godan', formKey: 'plain_past', register: 'casual',
    situationJp: '昨日手に入れた本の感想を述べます。', situationEn: 'Talk about the book you bought yesterday.',
    promptJp: '「昨日買った本は面白かった」と言ってください。', promptEn: 'Say "The book I bought yesterday was interesting."',
    targetSurface: '買った本', acceptedJp: ['昨日買った本は面白かった。', '昨日買った本は面白かった', '昨日買った本はとても面白かった', 'きのうかったほんはおもしろかった'],
    sampleJp: '昨日買った本は面白かった。', sampleReading: 'きのうかったほんはおもしろかった。', sampleEn: 'The book I bought yesterday was interesting.',
    tokens: ['昨日買った', '本は', '面白かった'], hint: 'Place the plain past clause directly before 本.',
    airiNoteJp: '英語の関係代名詞 that / which は不要だよ。そのまま名詞の前に置こう。', airiNoteEn: 'Relative clauses sit straight before nouns with zero relative pronoun.',
  },
  {
    id: 'sf_51', moduleId: 'mod_discourse', band: 'Media/Advanced', wordSurface: '遅れる', wordClass: 'ichidan', formKey: 'te_iru', register: 'polite',
    situationJp: '電車の遅延が原因で到着が遅くなりそうです。', situationEn: 'Politely explain you will be late because of train delay.',
    promptJp: '「ので」を使って「電車が遅れているので、遅れます」と言ってください。', promptEn: 'Give a soft reason with ので.',
    targetSurface: '遅れているので', acceptedJp: ['電車が遅れているので、遅れます。', '電車が遅れているので遅れます', '電車が遅れているので、少し遅れます。', 'でんしゃがおくれているので、おくれます'],
    sampleJp: '電車が遅れているので、遅れます。', sampleReading: 'でんしゃがおくれているので、おくれます。', sampleEn: 'Because the train is delayed, I will be late.',
    tokens: ['電車が', '遅れているので', '遅れます'], hint: 'Plain ongoing clause + ので + polite result.',
    airiNoteJp: '「から」より「ので」のほうが客観的でやわらかい響きになるよ。', airiNoteEn: 'ので sounds softer and more objective than から in apologies.',
  },
  {
    id: 'sf_52', moduleId: 'mod_discourse', band: 'Media/Advanced', wordSurface: '約束する', wordClass: 'suru', formKey: 'plain_past', register: 'casual',
    situationJp: '会う約束をしていたのに相手が現れませんでした。', situationEn: 'Express disappointment that they didn’t come despite promising.',
    promptJp: '「のに」を使って「約束したのに、来なかった」と言ってください。', promptEn: 'Say "Even though we promised, they did not come."',
    targetSurface: '約束したのに', acceptedJp: ['約束したのに、来なかった。', '約束したのに来なかった', 'やくそくしたのに、こなかった'],
    sampleJp: '約束したのに、来なかった。', sampleReading: 'やくそくしたのに、こなかった。', sampleEn: 'Even though we promised, they did not come.',
    tokens: ['約束したのに', '来なかった'], hint: 'Plain past + のに conveys regret/surprise.',
    airiNoteJp: '「のに」は「期待していたのに残念」という気持ちをはっきり伝えるよ。', airiNoteEn: 'のに highlights unexpected or disappointing contrast.',
  },
  // Module 10: Register & Pragmatics
  {
    id: 'sf_53', moduleId: 'mod_pragmatics', band: 'Media/Advanced', wordSurface: '確認する', wordClass: 'suru', formKey: 'te_oku', register: 'casual',
    situationJp: '友達に「すぐ調べて準備しておくね」と軽く返信します。', situationEn: 'Casual reply promising to check ahead of time.',
    promptJp: '縮約形「〜とく」を使って「すぐ確認しとくね」と言ってください。', promptEn: 'Use natural casual contraction: "I will check it ahead of time."',
    targetSurface: '確認しとく', acceptedJp: ['すぐ確認しとくね。', 'すぐ確認しとくね', 'すぐ確認しておくね。', 'すぐ確認しておくね', 'すぐかくにんしとくね'],
    sampleJp: 'すぐ確認しとくね。', sampleReading: 'すぐかくにんしとくね。', sampleEn: 'I will check it in advance right away.',
    tokens: ['すぐ', '確認しとく', 'ね'], hint: '確認しておく contracts naturally to 確認しとく in speech.',
    airiNoteJp: '「〜ておく → 〜とく」は友達同士の会話ですごくよく使う縮約だよ。', airiNoteEn: 'Both full 確認しておく and natural spoken 確認しとく are accepted.',
  },
  {
    id: 'sf_54', moduleId: 'mod_pragmatics', band: 'Media/Advanced', wordSurface: 'おっしゃる', wordClass: 'godan', formKey: 'polite_nonpast', register: 'formal',
    situationJp: '先生の言葉を丁寧に振り返ります。', situationEn: 'Respectfully refer to what your teacher said.',
    promptJp: '尊敬語「おっしゃる」を使って「先生のおっしゃる通りです」と言ってください。', promptEn: 'Say respectfully: "It is just as you say." (Watch honorific -る!)',
    targetSurface: 'おっしゃる', acceptedJp: ['先生のおっしゃる通りです。', 'おっしゃる通りです。', 'おっしゃる通りです', 'せんせいのおっしゃるとおりです'],
    sampleJp: '先生のおっしゃる通りです。', sampleReading: 'せんせいのおっしゃるとおりです。', sampleEn: 'It is just as the teacher says.',
    tokens: ['先生の', 'おっしゃる', '通りです'], hint: 'おっしゃる keeps dictionary form directly before 通り.',
    airiNoteJp: 'ちなみに「ます形」にするときは「おっしゃいます」になるよ（ら抜き系例外）。', airiNoteEn: 'Honorific おっしゃる becomes おっしゃいます in polite ます form.',
  },
];

// =============================================================================
// 5. 38 SENTENCE SURGERY TRANSFORMATION DRILLS
// =============================================================================

export const SENTENCE_SURGERY_DRILLS: SentenceSurgeryDrill[] = [
  // Politeness shifts (5)
  {
    id: 'sg_01', moduleId: 'mod_tense_aspect', band: 'Foundation', kind: 'politeness',
    goalLabel: 'Casual -> Polite', instructionJp: '丁寧語（ます形）に変えてください。', instructionEn: 'Shift the sentence from casual to polite.',
    wordSurface: '待つ', wordClass: 'godan', formKey: 'te_imasu',
    sourceJp: '駅で待っている。', sourceReading: 'えきでまっている。', sourceEn: 'I am waiting at the station.',
    targetJp: '駅で待っています。', targetReading: 'えきでまっています。', targetEn: 'I am waiting at the station (polite).',
    acceptedJp: ['駅で待っています。', '駅で待っています', 'えきでまっています'],
    changedFocus: 'いる -> います', explanationJp: '文末の「いる」だけ「います」に変えれば全体が丁寧になります。', explanationEn: 'Only the final auxiliary shifts from いる to います.',
  },
  {
    id: 'sg_02', moduleId: 'mod_tense_aspect', band: 'Foundation', kind: 'politeness',
    goalLabel: 'Casual -> Polite', instructionJp: '丁寧な言い方に変えてください。', instructionEn: 'Make this statement polite.',
    wordSurface: '飲む', wordClass: 'godan', formKey: 'polite_nonpast',
    sourceJp: 'カフェで紅茶を飲む。', sourceReading: 'かふぇでこうちゃをのむ。', sourceEn: 'I drink tea at the café.',
    targetJp: 'カフェで紅茶を飲みます。', targetReading: 'かふぇでこうちゃをのみます。', targetEn: 'I drink tea at the café (polite).',
    acceptedJp: ['カフェで紅茶を飲みます。', 'カフェで紅茶を飲みます', 'かふぇでこうちゃをのみます'],
    changedFocus: '飲む -> 飲みます', explanationJp: '五段動詞の「む」を「み」に変えて「ます」を付けます。', explanationEn: 'Shift godan む to み and attach ます.',
  },
  {
    id: 'sg_03', moduleId: 'mod_pragmatics', band: 'Everyday', kind: 'politeness',
    goalLabel: 'Polite -> Casual Contraction', instructionJp: '友達向けの自然な縮約形にしてください。', instructionEn: 'Shift to natural casual spoken Japanese (contraction).',
    wordSurface: '食べる', wordClass: 'ichidan', formKey: 'te_iru_casual',
    sourceJp: '今、パンを食べています。', sourceReading: 'いま、ぱんをたべています。', sourceEn: 'I am eating bread now (polite).',
    targetJp: '今、パンを食べてる。', targetReading: 'いま、ぱんをたべてる。', targetEn: 'I am eating bread now (casual).',
    acceptedJp: ['今、パンを食べてる。', '今パンを食べてる', '今、パンを食べている。', '今パンを食べている', 'いま、ぱんをたべてる'],
    changedFocus: 'ています -> てる', explanationJp: '会話では「ている」の「い」が落ちて「てる」になりやすいよ。', explanationEn: 'Polite ています reduces to casual ている or spoken てる.',
  },
  {
    id: 'sg_04', moduleId: 'mod_classes', band: 'Foundation', kind: 'politeness',
    goalLabel: 'Casual -> Polite', instructionJp: '丁寧な表現に変えてください。', instructionEn: 'Change to polite speech.',
    wordSurface: '静か', wordClass: 'na_adj', formKey: 'polite_past',
    sourceJp: '昨日の店は静かだった。', sourceReading: 'きのうのみせはしずかだった。', sourceEn: 'Yesterday’s shop was quiet.',
    targetJp: '昨日の店は静かでした。', targetReading: 'きのうのみせはしずかでした。', targetEn: 'Yesterday’s shop was quiet (polite).',
    acceptedJp: ['昨日の店は静かでした。', '昨日の店は静かでした', 'きのうのみせはしずかでした'],
    changedFocus: 'だった -> でした', explanationJp: 'な形容詞の過去は「だった → でした」に変えます。', explanationEn: 'Swap plain copula past だった to polite でした.',
  },
  {
    id: 'sg_05', moduleId: 'mod_pragmatics', band: 'Media/Advanced', kind: 'politeness',
    goalLabel: 'Polite -> Respectful', instructionJp: '動詞を尊敬語に変えてください。', instructionEn: 'Upgrade the verb to honorific language.',
    wordSurface: 'おっしゃる', wordClass: 'godan', formKey: 'polite_nonpast',
    sourceJp: '先生がそう言います。', sourceReading: 'せんせいがそういいます。', sourceEn: 'The teacher says so.',
    targetJp: '先生がそうおっしゃいます。', targetReading: 'せんせいがそうおっしゃいます。', targetEn: 'The teacher says so (honorific).',
    acceptedJp: ['先生がそうおっしゃいます。', '先生がそうおっしゃいます', 'せんせいがそうおっしゃいます'],
    changedFocus: '言います -> おっしゃいます', explanationJp: '「言う」の尊敬語は「おっしゃる」、ます形は「おっしゃいます」です。', explanationEn: 'Honorific おっしゃる uses い before ます.',
  },
  // Tense shifts (5)
  {
    id: 'sg_06', moduleId: 'mod_tense_aspect', band: 'Foundation', kind: 'tense',
    goalLabel: 'Nonpast -> Past', instructionJp: '過去形に変えてください。', instructionEn: 'Change this sentence to the past.',
    wordSurface: '行く', wordClass: 'godan', formKey: 'plain_past',
    sourceJp: '今日、図書館に行く。', sourceReading: 'きょう、としょかんにいく。', sourceEn: 'Today I go to the library.',
    targetJp: '昨日、図書館に行った。', targetReading: 'きのう、としょかんにいった。', targetEn: 'Yesterday I went to the library.',
    acceptedJp: ['昨日、図書館に行った。', '昨日図書館に行った', '今日、図書館に行った。', '図書館に行った', 'きのう、としょかんにいった'],
    changedFocus: '行く -> 行った', explanationJp: '「行く」は例外で「行った」になります（今日を昨日に変えても自然）。', explanationEn: '行く shifts to exception past 行った.',
  },
  {
    id: 'sg_07', moduleId: 'mod_tense_aspect', band: 'Foundation', kind: 'tense',
    goalLabel: 'Nonpast -> Past', instructionJp: '丁寧な過去形に変えてください。', instructionEn: 'Shift to polite past.',
    wordSurface: '買う', wordClass: 'godan', formKey: 'polite_past',
    sourceJp: '駅で切符を買います。', sourceReading: 'えきできっぷをかいます。', sourceEn: 'I buy a ticket at the station.',
    targetJp: '駅で切符を買いました。', targetReading: 'えきできっぷをかいました。', targetEn: 'I bought a ticket at the station.',
    acceptedJp: ['駅で切符を買いました。', '駅で切符を買いました', 'えきできっぷをかいました'],
    changedFocus: '買います -> 買いました', explanationJp: 'ます → ました の一番シンプルな時制チェンジです。', explanationEn: 'Simply swap ます to ました.',
  },
  {
    id: 'sg_08', moduleId: 'mod_tense_aspect', band: 'Everyday', kind: 'tense',
    goalLabel: 'Ongoing -> Past Ongoing', instructionJp: '「そのとき読んでいた」という過去進行にしてください。', instructionEn: 'Shift ongoing present to ongoing past.',
    wordSurface: '読む', wordClass: 'godan', formKey: 'te_ita',
    sourceJp: '今、小説を読んでいる。', sourceReading: 'いま、しょうせつをよんでいる。', sourceEn: 'I am reading a novel now.',
    targetJp: 'そのとき、小説を読んでいた。', targetReading: 'そのとき、しょうせつをよんでいた。', targetEn: 'At that time, I was reading a novel.',
    acceptedJp: ['そのとき、小説を読んでいた。', '小説を読んでいた。', '小説を読んでいた', '小説を読んでた', '今、小説を読んでいた。', 'そのとき小説を読んでいた'],
    changedFocus: 'ている -> ていた', explanationJp: '「いる」を「いた」に変えるだけで過去進行形になります。', explanationEn: 'Swap いる to いた to anchor the ongoing action in the past.',
  },
  {
    id: 'sg_09', moduleId: 'mod_classes', band: 'Foundation', kind: 'tense',
    goalLabel: 'Present -> Past', instructionJp: 'い形容詞を過去形にしてください。', instructionEn: 'Shift this い-adjective to the past.',
    wordSurface: '冷たい', wordClass: 'i_adj', formKey: 'polite_past',
    sourceJp: 'このお茶は冷たいです。', sourceReading: 'このおちゃはつめたいです。', sourceEn: 'This tea is cold.',
    targetJp: 'このお茶は冷たかったです。', targetReading: 'このおちゃはつめたかったです。', targetEn: 'This tea was cold.',
    acceptedJp: ['このお茶は冷たかったです。', 'このお茶は冷たかったです', 'このおちゃはつめたかったです'],
    changedFocus: 'いです -> かったです', explanationJp: '「冷たいでした」は間違い。必ず「かった＋です」にします。', explanationEn: 'Always change い -> かった before adding です.',
  },
  {
    id: 'sg_10', moduleId: 'mod_classes', band: 'Foundation', kind: 'tense',
    goalLabel: 'Present -> Past (Irreg.)', instructionJp: '「いい」を過去形に変えてください。', instructionEn: 'Change いい to past tense.',
    wordSurface: 'いい', wordClass: 'i_adj', formKey: 'plain_past',
    sourceJp: '今日は天気がいい。', sourceReading: 'きょうはてんきがいい。', sourceEn: 'The weather is good today.',
    targetJp: '昨日は天気がよかった。', targetReading: 'きのうはてんきがよかった。', targetEn: 'The weather was good yesterday.',
    acceptedJp: ['昨日は天気がよかった。', '昨日は天気が良かった。', '今日は天気がよかった。', '天気がよかった', 'きのうはてんきがよかった'],
    changedFocus: 'いい -> よかった', explanationJp: '「いい」の過去は必ず「よかった」です。', explanationEn: 'Irregular いい shifts to historic stem よ + かった.',
  },
  // Polarity shifts (5)
  {
    id: 'sg_11', moduleId: 'mod_tense_aspect', band: 'Foundation', kind: 'polarity',
    goalLabel: 'Affirmative -> Negative', instructionJp: '否定形に変えてください。', instructionEn: 'Turn this sentence negative.',
    wordSurface: '使う', wordClass: 'godan', formKey: 'plain_neg',
    sourceJp: 'カードを使う。', sourceReading: 'かーどをつかう。', sourceEn: 'I use a card.',
    targetJp: 'カードを使わない。', targetReading: 'かーどをつかわない。', targetEn: 'I do not use a card.',
    acceptedJp: ['カードを使わない。', 'カードを使わない', 'かーどをつかわない'],
    changedFocus: 'う -> わない', explanationJp: 'う語尾の五段動詞は「あ」ではなく「わ」＋ないになります。', explanationEn: 'う-godan verbs take わ (never あ) before ない.',
  },
  {
    id: 'sg_12', moduleId: 'mod_tense_aspect', band: 'Foundation', kind: 'polarity',
    goalLabel: 'Past -> Past Negative', instructionJp: '過去の否定形にしてください。', instructionEn: 'Turn this past sentence negative.',
    wordSurface: '来る', wordClass: 'kuru', formKey: 'plain_past_neg',
    sourceJp: '彼は会議に来た。', sourceReading: 'かれはかいぎにきた。', sourceEn: 'He came to the meeting.',
    targetJp: '彼は会議に来なかった。', targetReading: 'かれはかいぎにこなかった。', targetEn: 'He did not come to the meeting.',
    acceptedJp: ['彼は会議に来なかった。', '彼は会議に来なかった', '彼は会議にこなかった', 'かれはかいぎにこなかった'],
    changedFocus: '来た(きた) -> 来なかった(こなかった)', explanationJp: '読み方が「き」から「こ」へ変わる点に注意しよう。', explanationEn: 'Reading shifts from き (きた) to こ (こなかった).',
  },
  {
    id: 'sg_13', moduleId: 'mod_classes', band: 'Foundation', kind: 'polarity',
    goalLabel: 'Affirmative -> Negative', instructionJp: '「ある」の否定形にしてください。', instructionEn: 'Make this existence sentence negative.',
    wordSurface: 'ある', wordClass: 'godan', formKey: 'plain_neg',
    sourceJp: '机に本がある。', sourceReading: 'つくえにほんがある。', sourceEn: 'There is a book on the desk.',
    targetJp: '机に本がない。', targetReading: 'つくえにほんがない。', targetEn: 'There is no book on the desk.',
    acceptedJp: ['机に本がない。', '机に本がない', 'つくえにほんがない'],
    changedFocus: 'ある -> ない', explanationJp: '存在の「ある」の否定は「ない」一語になります。', explanationEn: 'ある turns directly into ない.',
  },
  {
    id: 'sg_14', moduleId: 'mod_classes', band: 'Foundation', kind: 'polarity',
    goalLabel: 'Affirmative -> Negative', instructionJp: 'い形容詞を否定にしてください。', instructionEn: 'Negate this い-adjective sentence.',
    wordSurface: '難しい', wordClass: 'i_adj', formKey: 'polite_neg',
    sourceJp: 'この問題は難しいです。', sourceReading: 'このもんだいはむずかしいです。', sourceEn: 'This problem is difficult.',
    targetJp: 'この問題は難しくないです。', targetReading: 'このもんだいはむずかしくないです。', targetEn: 'This problem is not difficult.',
    acceptedJp: ['この問題は難しくないです。', 'この問題は難しくないです', 'この問題は難しくありません。', 'この問題は難しくありません', 'このもんだいはむずかしくないです'],
    changedFocus: 'いです -> くないです / くありません', explanationJp: '「くないです」と「くありません」の両方が自然です。', explanationEn: 'Both くないです and formal くありません are accepted.',
  },
  {
    id: 'sg_15', moduleId: 'mod_classes', band: 'Foundation', kind: 'polarity',
    goalLabel: 'Affirmative -> Negative', instructionJp: '名詞述語を否定にしてください。', instructionEn: 'Negate this noun copula sentence.',
    wordSurface: '雨', wordClass: 'noun_copula', formKey: 'plain_neg',
    sourceJp: '今日は雨だ。', sourceReading: 'きょうはあめだ。', sourceEn: 'It is rainy today.',
    targetJp: '今日は雨じゃない。', targetReading: 'きょうはあめじゃない。', targetEn: 'It is not rainy today.',
    acceptedJp: ['今日は雨じゃない。', '今日は雨じゃない', '今日は雨ではない。', '今日は雨ではない', 'きょうはあめじゃない'],
    changedFocus: 'だ -> じゃない / ではない', explanationJp: '会話は「じゃない」、文章は「ではない」が自然だよ。', explanationEn: 'Both spoken じゃない and written ではない work.',
  },
  // Aspect shifts (5)
  {
    id: 'sg_16', moduleId: 'mod_tense_aspect', band: 'Everyday', kind: 'aspect',
    goalLabel: 'Simple -> Ongoing', instructionJp: '「今まさに食べている」進行形にしてください。', instructionEn: 'Change habitual/simple present to ongoing action.',
    wordSurface: '食べる', wordClass: 'ichidan', formKey: 'te_iru',
    sourceJp: 'パンを食べる。', sourceReading: 'ぱんをたべる。', sourceEn: 'I eat bread.',
    targetJp: '今、パンを食べている。', targetReading: 'いま、ぱんをたべている。', targetEn: 'I am eating bread right now.',
    acceptedJp: ['今、パンを食べている。', 'パンを食べている。', 'パンを食べている', 'パンを食べてる', '今パンを食べてる', 'いま、ぱんをたべている'],
    changedFocus: '食べる -> 食べている', explanationJp: '進行中の動作は「て形＋いる」で切り取ります。', explanationEn: 'ている frames the action as currently underway.',
  },
  {
    id: 'sg_17', moduleId: 'mod_tense_aspect', band: 'Everyday', kind: 'aspect',
    goalLabel: 'Simple -> Completed (てしまう)', instructionJp: '「もう食べ終えた」完了ニュアンスにしてください。', instructionEn: 'Add finality/completion using てしまう.',
    wordSurface: '食べる', wordClass: 'ichidan', formKey: 'te_shimau',
    sourceJp: 'ケーキを食べた。', sourceReading: 'けーきをたべた。', sourceEn: 'I ate the cake.',
    targetJp: 'もうケーキを食べてしまった。', targetReading: 'もうけーきをたべてしまった。', targetEn: 'I have already eaten up the cake.',
    acceptedJp: ['もうケーキを食べてしまった。', 'ケーキを食べてしまった。', 'ケーキを食べてしまった', 'ケーキを食べちゃった', 'もうけーきをたべてしまった'],
    changedFocus: '食べた -> 食べてしまった / 食べちゃった', explanationJp: '「てしまった」は完了しきった感じや「しまった」という感情を加えます。', explanationEn: 'てしまう (casual ちゃう) marks finality beyond simple past.',
  },
  {
    id: 'sg_18', moduleId: 'mod_tense_aspect', band: 'Everyday', kind: 'aspect',
    goalLabel: 'Simple -> Preparatory (ておく)', instructionJp: '「前もって準備する」形にしてください。', instructionEn: 'Express doing it in advance with ておく.',
    wordSurface: '調べる', wordClass: 'ichidan', formKey: 'te_oku',
    sourceJp: '地図を調べる。', sourceReading: 'ちずをしらべる。', sourceEn: 'I check the map.',
    targetJp: '地図を調べておく。', targetReading: 'ちずをしらべておく。', targetEn: 'I will check the map in advance.',
    acceptedJp: ['地図を調べておく。', '地図を調べておく', '地図を調べとく', 'ちずをしらべておく'],
    changedFocus: '調べる -> 調べておく / 調べとく', explanationJp: '「ておく」は後のために先に済ませておく意味です。', explanationEn: 'ておく (casual とく) prepares ahead of time.',
  },
  {
    id: 'sg_19', moduleId: 'mod_tense_aspect', band: 'Everyday', kind: 'aspect',
    goalLabel: 'Simple -> Try (てみる)', instructionJp: '「試してみる」ニュアンスに変えてください。', instructionEn: 'Change to "try doing it."',
    wordSurface: '使う', wordClass: 'godan', formKey: 'te_miru',
    sourceJp: 'この表現を使う。', sourceReading: 'このひょうげんをつかう。', sourceEn: 'I use this expression.',
    targetJp: 'この表現を使ってみる。', targetReading: 'このひょうげんをつかってみる。', targetEn: 'I will try using this expression.',
    acceptedJp: ['この表現を使ってみる。', 'この表現を使ってみる', 'このひょうげんをつかってみる'],
    changedFocus: '使う -> 使ってみる', explanationJp: 'て形に「みる」を足すだけでお試し表現になります。', explanationEn: 'Attach みる to the て-form to mean "try it out."',
  },
  {
    id: 'sg_20', moduleId: 'mod_tense_aspect', band: 'Everyday', kind: 'aspect',
    goalLabel: 'Transitive -> Resultant State', instructionJp: '「ドアが開いた状態だ」という自動詞＋ているに変えてください。', instructionEn: 'Shift from opening the door to the door being open.',
    wordSurface: '開く', wordClass: 'godan', formKey: 'te_iru',
    sourceJp: 'ドアを開けた。', sourceReading: 'どあをあけた。', sourceEn: 'I opened the door.',
    targetJp: 'ドアが開いている。', targetReading: 'どあがあいている。', targetEn: 'The door is open.',
    acceptedJp: ['ドアが開いている。', 'ドアが開いている', 'ドアが開いてる', 'どあがあいている'],
    changedFocus: 'を + 開けた -> が + 開いている', explanationJp: '他動詞「開ける」から自動詞「開く」に変えて、助詞も「を → が」にします。', explanationEn: 'Switch transitive 開ける (を) to intransitive 開く (が) + ている.',
  },
  // Plan / Intent shifts (4)
  {
    id: 'sg_21', moduleId: 'mod_future_modal', band: 'Everyday', kind: 'plan_intent',
    goalLabel: 'Future -> Scheduled Plan', instructionJp: '「予定」を使って計画的に言ってください。', instructionEn: 'Turn simple future into an explicit scheduled plan.',
    wordSurface: '行く', wordClass: 'godan', formKey: 'polite_nonpast',
    sourceJp: '明日、京都へ行きます。', sourceReading: 'あした、きょうとへいきます。', sourceEn: 'I will go to Kyoto tomorrow.',
    targetJp: '明日、京都へ行く予定です。', targetReading: 'あした、きょうとへいくよていです。', targetEn: 'I am scheduled to go to Kyoto tomorrow.',
    acceptedJp: ['明日、京都へ行く予定です。', '明日京都へ行く予定です', '明日、京都に行く予定です', 'あした、きょうとへいくよていです'],
    changedFocus: '行きます -> 行く予定です', explanationJp: '「予定です」は決まっているスケジュールを表します。', explanationEn: 'Dictionary form + 予定です expresses a scheduled plan.',
  },
  {
    id: 'sg_22', moduleId: 'mod_future_modal', band: 'Everyday', kind: 'plan_intent',
    goalLabel: 'Plan -> Personal Intent', instructionJp: '「ようと思う」に変えて自分の意志を出してください。', instructionEn: 'Shift from scheduled plan to personal intention.',
    wordSurface: '勉強する', wordClass: 'suru', formKey: 'volitional',
    sourceJp: '今日は勉強する予定だ。', sourceReading: 'きょうはべんきょうするよていだ。', sourceEn: 'I am scheduled to study today.',
    targetJp: '今日は勉強しようと思う。', targetReading: 'きょうはべんきょうしようとおもう。', targetEn: 'I think I will study today.',
    acceptedJp: ['今日は勉強しようと思う。', '今日は勉強しようと思う', 'きょうはべんきょうしようとおもう'],
    changedFocus: 'する予定だ -> しようと思う', explanationJp: '意向形（しよう）＋と思う で「そうするつもり」という決意を柔らかく表します。', explanationEn: 'Volitional しよう + と思う shifts to personal intent.',
  },
  {
    id: 'sg_23', moduleId: 'mod_future_modal', band: 'Everyday', kind: 'plan_intent',
    goalLabel: 'Action -> Desire (たい)', instructionJp: '「したい」という希望形にしてください。', instructionEn: 'Change statement to expressing desire.',
    wordSurface: '読む', wordClass: 'godan', formKey: 'tai',
    sourceJp: 'この本を読む。', sourceReading: 'このほんをよむ。', sourceEn: 'I read this book.',
    targetJp: 'この本を読みたい。', targetReading: 'このほんをよみたい。', targetEn: 'I want to read this book.',
    acceptedJp: ['この本を読みたい。', 'この本を読みたい', 'この本が読みたい', 'このほんをよみたい'],
    changedFocus: '読む -> 読みたい', explanationJp: 'ます語幹「読み」＋たい で希望を表します（助詞は「を／が」どちらも可）。', explanationEn: 'Attach たい to the ます-stem (読み).',
  },
  {
    id: 'sg_24', moduleId: 'mod_future_modal', band: 'Social', kind: 'plan_intent',
    goalLabel: 'Fact -> Possibility', instructionJp: '「かもしれない」で推測に変えてください。', instructionEn: 'Soften certainty into possibility.',
    wordSurface: '降る', wordClass: 'godan', formKey: 'plain_nonpast',
    sourceJp: '午後は雨が降る。', sourceReading: 'ごごはあめがふる。', sourceEn: 'It will rain this afternoon.',
    targetJp: '午後は雨が降るかもしれない。', targetReading: 'ごごはあめがふるかもしれない。', targetEn: 'It might rain this afternoon.',
    acceptedJp: ['午後は雨が降るかもしれない。', '午後は雨が降るかもしれない', 'ごごはあめがふるかもしれない'],
    changedFocus: '降る -> 降るかもしれない', explanationJp: '「かもしれない」は確証のない可能性を表します。', explanationEn: 'Append かもしれない to plain form for possibility.',
  },
  // Request / Prohibition / Obligation (6)
  {
    id: 'sg_25', moduleId: 'mod_future_modal', band: 'Everyday', kind: 'request_prohibition',
    goalLabel: 'Statement -> Request', instructionJp: '丁寧な依頼（てください）にしてください。', instructionEn: 'Turn the statement into a polite request.',
    wordSurface: '待つ', wordClass: 'godan', formKey: 'te_kudasai',
    sourceJp: '少し待つ。', sourceReading: 'すこしまつ。', sourceEn: 'Wait a little.',
    targetJp: '少し待ってください。', targetReading: 'すこしまってください。', targetEn: 'Please wait a little.',
    acceptedJp: ['少し待ってください。', '少し待ってください', 'ちょっと待ってください。', 'すこしまってください'],
    changedFocus: '待つ -> 待ってください', explanationJp: 'て形「待って」＋ください で丁寧なお願いになります。', explanationEn: 'Use て-form + ください for a polite request.',
  },
  {
    id: 'sg_26', moduleId: 'mod_future_modal', band: 'Everyday', kind: 'request_prohibition',
    goalLabel: 'Request -> Neg. Request', instructionJp: '「しないでください」という丁寧なお願いにしてください。', instructionEn: 'Convert to a polite negative request.',
    wordSurface: '忘れる', wordClass: 'ichidan', formKey: 'naide_kudasai',
    sourceJp: '鍵を忘れない。', sourceReading: 'かぎをわすれない。', sourceEn: 'Do not forget the key.',
    targetJp: '鍵を忘れないでください。', targetReading: 'かぎをわすれないでください。', targetEn: 'Please do not forget the key.',
    acceptedJp: ['鍵を忘れないでください。', '鍵を忘れないでください', 'かぎをわすれないでください'],
    changedFocus: 'ない -> ないでください', explanationJp: '否定形「ない」に「でください」を付けます。', explanationEn: 'Attach でください directly after plain ない.',
  },
  {
    id: 'sg_27', moduleId: 'mod_future_modal', band: 'Everyday', kind: 'request_prohibition',
    goalLabel: 'Request -> Permission', instructionJp: '「してもいいですか」の許可の質問に変えてください。', instructionEn: 'Turn this request into asking for permission.',
    wordSurface: '使う', wordClass: 'godan', formKey: 'te_mo_ii',
    sourceJp: 'このペンを使ってください。', sourceReading: 'このぺんをつかってください。', sourceEn: 'Please use this pen.',
    targetJp: 'このペンを使ってもいいですか。', targetReading: 'このぺんをつかってもいいですか。', targetEn: 'May I use this pen?',
    acceptedJp: ['このペンを使ってもいいですか。', 'このペンを使ってもいいですか？', 'このペンを使ってもいいですか', 'このぺんをつかってもいいですか'],
    changedFocus: 'てください -> てもいいですか', explanationJp: 'て形を活かしたまま後ろを「もいいですか」に入れ替えます。', explanationEn: 'Keep て-form and swap ください -> もいいですか.',
  },
  {
    id: 'sg_28', moduleId: 'mod_future_modal', band: 'Everyday', kind: 'request_prohibition',
    goalLabel: 'Permission -> Prohibition', instructionJp: '「てはいけない」の禁止文に変えてください。', instructionEn: 'Flip permission into prohibition.',
    wordSurface: '入る', wordClass: 'godan', formKey: 'te_wa_ikenai',
    sourceJp: 'ここに入ってもいい。', sourceReading: 'ここにはいってもいい。', sourceEn: 'You may enter here.',
    targetJp: 'ここに入ってはいけない。', targetReading: 'ここにはいってはいけない。', targetEn: 'You must not enter here.',
    acceptedJp: ['ここに入ってはいけない。', 'ここに入ってはいけない', 'ここに入ってはいけません', 'ここにはいってはいけない'],
    changedFocus: 'もいい -> はいけない', explanationJp: '「も」を「は」に変えて「いけない」にすると禁止になります。', explanationEn: 'Swap もいい to はいけない (polite: はいけません).',
  },
  {
    id: 'sg_29', moduleId: 'mod_future_modal', band: 'Social', kind: 'obligation',
    goalLabel: 'Optional -> Required', instructionJp: '「なければならない」の義務に変えてください。', instructionEn: 'Change from optional to mandatory.',
    wordSurface: '行く', wordClass: 'godan', formKey: 'nakereba_naranai',
    sourceJp: '今日は行かなくてもいい。', sourceReading: 'きょうはいかなくてもいい。', sourceEn: 'You do not have to go today.',
    targetJp: '今日は行かなければならない。', targetReading: 'きょうはいかなければならない。', targetEn: 'You must go today.',
    acceptedJp: ['今日は行かなければならない。', '今日は行かなければならない', '今日は行かなければなりません', 'きょうはいかなければならない'],
    changedFocus: 'なくてもいい -> なければならない', explanationJp: '「なくて」を「なければ」に変えて「ならない」を繋ぎます。', explanationEn: 'Flip なくてもいい to なければならない.',
  },
  {
    id: 'sg_30', moduleId: 'mod_future_modal', band: 'Social', kind: 'obligation',
    goalLabel: 'Required -> Optional', instructionJp: '「しなくてもいい」に変えて義務を解いてください。', instructionEn: 'Remove obligation using なくてもいい.',
    wordSurface: '払う', wordClass: 'godan', formKey: 'nakute_mo_ii',
    sourceJp: '今日中に払わなければならない。', sourceReading: 'きょうじゅうにはらわなければならない。', sourceEn: 'You must pay by the end of today.',
    targetJp: '今日中に払わなくてもいい。', targetReading: 'きょうじゅうにはらわなくてもいい。', targetEn: 'You do not have to pay today.',
    acceptedJp: ['今日中に払わなくてもいい。', '今日中に払わなくてもいい', '今日中に払わなくてもいいです', 'きょうじゅうにはらわなくてもいい'],
    changedFocus: 'なければならない -> なくてもいい', explanationJp: '義務を外すときは「なくてもいい」です。', explanationEn: 'Replace なければならない with なくてもいい.',
  },
  // Voice shifts (3)
  {
    id: 'sg_31', moduleId: 'mod_voice', band: 'Media/Advanced', kind: 'voice',
    goalLabel: 'Active -> Passive', instructionJp: '「私」視点の受身文に変えてください。', instructionEn: 'Convert active to passive perspective.',
    wordSurface: '褒める', wordClass: 'ichidan', formKey: 'passive',
    sourceJp: '先生が私を褒めた。', sourceReading: 'せんせいがわたしをほめた。', sourceEn: 'The teacher praised me.',
    targetJp: '私は先生に褒められた。', targetReading: 'わたしはせんせいにほめられた。', targetEn: 'I was praised by the teacher.',
    acceptedJp: ['私は先生に褒められた。', '先生に褒められた。', '先生に褒められた', 'わたしはせんせいにほめられた'],
    changedFocus: '先生が / 褒めた -> 先生に / 褒められた', explanationJp: '行為者（先生）に「に」を付け、動詞を受身形「褒められた」に変えます。', explanationEn: 'Mark the doer with に and shift verb to passive 褒められた.',
  },
  {
    id: 'sg_32', moduleId: 'mod_voice', band: 'Media/Advanced', kind: 'voice',
    goalLabel: 'Active -> Causative', instructionJp: '「弟を買いに行かせる」使役文に変えてください。', instructionEn: 'Convert to causative ("made/let go").',
    wordSurface: '行く', wordClass: 'godan', formKey: 'causative',
    sourceJp: '弟がコンビニへ行く。', sourceReading: 'おとうとがこんびにへいく。', sourceEn: 'My little brother goes to the convenience store.',
    targetJp: '弟をコンビニへ行かせる。', targetReading: 'おとうとをこんびにへいかせる。', targetEn: 'I have my little brother go to the convenience store.',
    acceptedJp: ['弟をコンビニへ行かせる。', '弟にコンビニへ行かせる。', '弟をコンビニへ行かせる', 'おとうとをこんびにへいかせる'],
    changedFocus: '弟が / 行く -> 弟を / 行かせる', explanationJp: '五段動詞の使役形は「あ段＋せる」（行かせる）です。', explanationEn: 'Shift godan く to か + せる for causative.',
  },
  {
    id: 'sg_33', moduleId: 'mod_voice', band: 'Media/Advanced', kind: 'voice',
    goalLabel: 'Causative -> Causative-Passive', instructionJp: '「自分が無理やり待たされた」視点にしてください。', instructionEn: 'Shift causative to causative-passive.',
    wordSurface: '待つ', wordClass: 'godan', formKey: 'causative_passive',
    sourceJp: '店長が私を待たせた。', sourceReading: 'てんちょうがわたしをまたせた。', sourceEn: 'The store manager made me wait.',
    targetJp: '私は店長に待たされた。', targetReading: 'わたしはてんちょうにまたされた。', targetEn: 'I was made to wait by the store manager.',
    acceptedJp: ['私は店長に待たされた。', '店長に待たされた。', '店長に待たせられた。', '店長に待たされた', 'わたしはてんちょうにまたされた'],
    changedFocus: '待たせた -> 待たされた / 待たせられた', explanationJp: '「待たせられた」の短縮形「待たされた」は会話の定番です。', explanationEn: 'Both full 待たせられた and contracted 待たされた are accepted.',
  },
  // Conditionals (3)
  {
    id: 'sg_34', moduleId: 'mod_conditionals', band: 'Social', kind: 'conditional',
    goalLabel: 'Statement -> たら Conditional', instructionJp: '「雨が止んだら出発する」に変えてください。', instructionEn: 'Link the two clauses using たら.',
    wordSurface: '止む', wordClass: 'godan', formKey: 'cond_tara',
    sourceJp: '雨が止む。出発しよう。', sourceReading: 'あめがやむ。しゅっぱつしよう。', sourceEn: 'The rain stops. Let’s depart.',
    targetJp: '雨が止んだら出発しよう。', targetReading: 'あめがやんだらしゅっぱつしよう。', targetEn: 'Once the rain stops, let’s head out.',
    acceptedJp: ['雨が止んだら出発しよう。', '雨が止んだら出発しよう', 'あめがやんだらしゅっぱつしよう'],
    changedFocus: '止む。 -> 止んだら', explanationJp: 'む語尾のた形「止んだ」に「ら」を付けます。', explanationEn: 'Take た-form 止んだ and add ら.',
  },
  {
    id: 'sg_35', moduleId: 'mod_conditionals', band: 'Social', kind: 'conditional',
    goalLabel: 'と -> たら (with request)', instructionJp: '後ろが依頼なので正しい条件形に直してください。', instructionEn: 'Fix と to たら so the request sounds natural.',
    wordSurface: '着く', wordClass: 'godan', formKey: 'cond_tara',
    sourceJp: '駅に着くと教えてください。', sourceReading: 'えきにつくとおしえてください。', sourceEn: '(Unnatural) Please tell me when you arrive.',
    targetJp: '駅に着いたら教えてください。', targetReading: 'えきについたらおしえてください。', targetEn: 'Please tell me when you arrive at the station.',
    acceptedJp: ['駅に着いたら教えてください。', '駅に着いたら教えてください', 'えきについたらおしえてください'],
    changedFocus: '着くと -> 着いたら', explanationJp: '「と」の後ろには依頼を置けないため「たら」に直します。', explanationEn: 'と cannot precede a request (てください); switch to たら.',
  },
  {
    id: 'sg_36', moduleId: 'mod_conditionals', band: 'Social', kind: 'conditional',
    goalLabel: 'たら -> なら (topic)', instructionJp: '「それなら」の話題応答「なら」に変えてください。', instructionEn: 'Switch to topic-responding なら.',
    wordSurface: '便利', wordClass: 'na_adj', formKey: 'cond_nara',
    sourceJp: '便利だったら買います。', sourceReading: 'べんりだったらかいます。', sourceEn: 'If it turns out convenient, I will buy it.',
    targetJp: '便利なら買います。', targetReading: 'べんりならかいます。', targetEn: 'If it is convenient (as you say), I will buy it.',
    acceptedJp: ['便利なら買います。', '便利なら買います', 'べんりならかいます'],
    changedFocus: 'だったら -> なら', explanationJp: '相手の提示した前提を受けるときは「なら」がすっきり決まります。', explanationEn: 'なら picks up a stated premise directly without だ.',
  },
  // Adjective / Noun transformations (2)
  {
    id: 'sg_37', moduleId: 'mod_classes', band: 'Everyday', kind: 'adjective_noun',
    goalLabel: 'Predicate -> Modifier (な)', instructionJp: '名詞の前に置く形に組み替えてください。', instructionEn: 'Turn the predicate into a noun modifier.',
    wordSurface: '静か', wordClass: 'na_adj', formKey: 'attributive',
    sourceJp: 'その部屋は静かだ。', sourceReading: 'そのへやはしずかだ。', sourceEn: 'That room is quiet.',
    targetJp: '静かな部屋だ。', targetReading: 'しずかなへやだ。', targetEn: 'It is a quiet room.',
    acceptedJp: ['静かな部屋だ。', '静かな部屋です。', '静かな部屋だ', '静かな部屋', 'しずかなへやだ'],
    changedFocus: '静かだ -> 静かな部屋', explanationJp: 'な形容詞を名詞の前に出すときは必ず「な」を挟みます。', explanationEn: 'Insert な when placing a な-adjective before a noun.',
  },
  {
    id: 'sg_38', moduleId: 'mod_classes', band: 'Everyday', kind: 'adjective_noun',
    goalLabel: 'Predicate -> Adverbial (く)', instructionJp: '動詞を修飾する副詞形（〜く）に変えてください。', instructionEn: 'Convert the い-adjective into an adverbial form.',
    wordSurface: '早い', wordClass: 'i_adj', formKey: 'adverbial',
    sourceJp: '朝が早い。', sourceReading: 'あさがはやい。', sourceEn: 'The morning is early.',
    targetJp: '朝早く起きる。', targetReading: 'あさはやくおきる。', targetEn: 'I wake up early in the morning.',
    acceptedJp: ['朝早く起きる。', '朝早く起きる', '早く起きる', 'あさはやくおきる'],
    changedFocus: '早い -> 早く', explanationJp: 'い形容詞の「い」を「く」に変えると動詞を修飾できます。', explanationEn: 'Replace final い with く to modify a verb.',
  },
];

// =============================================================================
// 6. CURATED FORM FORGE STARTER PRESETS (Open Index Still Always Available!)
// =============================================================================

export const FORM_FORGE_PRESETS: FormForgePreset[] = [
  {
    id: 'preset_foundation',
    label: 'Foundation Core',
    description: 'Godan, Ichidan, Irregulars & Adjectives basics (polite, negative, past).',
    band: 'Foundation',
    items: [
      { wordSurface: '待つ', reading: 'まつ', wordClass: 'godan', formKey: 'polite_nonpast', clueEn: 'polite present of wait' },
      { wordSurface: '食べる', reading: 'たべる', wordClass: 'ichidan', formKey: 'plain_past_neg', clueEn: 'did not eat (plain)' },
      { wordSurface: '行く', reading: 'いく', wordClass: 'godan', formKey: 'plain_past', clueEn: 'went (famous exception!)' },
      { wordSurface: '来る', reading: 'くる', wordClass: 'kuru', formKey: 'plain_neg', clueEn: 'not come (watch reading!)' },
      { wordSurface: 'する', reading: 'する', wordClass: 'suru', formKey: 'potential', clueEn: 'can do (irregular!)' },
      { wordSurface: 'ある', reading: 'ある', wordClass: 'godan', formKey: 'plain_neg', clueEn: 'does not exist (exception!)' },
      { wordSurface: 'いい', reading: 'いい', wordClass: 'i_adj', formKey: 'plain_past', clueEn: 'was good (historic stem よ!)' },
      { wordSurface: '冷たい', reading: 'つめたい', wordClass: 'i_adj', formKey: 'plain_neg', clueEn: 'not cold (plain)' },
      { wordSurface: '静か', reading: 'しずか', wordClass: 'na_adj', formKey: 'attributive', clueEn: 'quiet [modifier link]' },
      { wordSurface: '学生', reading: 'がくせい', wordClass: 'noun_copula', formKey: 'plain_neg', clueEn: 'not a student (plain)' },
    ],
  },
  {
    id: 'preset_te_sound',
    label: 'All 9 Godan Sound Changes',
    description: 'Every godan consonant ending (う/く/ぐ/す/つ/ぬ/ぶ/む/る) plus 行く.',
    band: 'Everyday',
    items: [
      { wordSurface: '買う', reading: 'かう', wordClass: 'godan', formKey: 'te', clueEn: 'う -> small っ' },
      { wordSurface: '書く', reading: 'かく', wordClass: 'godan', formKey: 'te', clueEn: 'く -> いて' },
      { wordSurface: '泳ぐ', reading: 'およぐ', wordClass: 'godan', formKey: 'te', clueEn: 'ぐ -> いで (voiced)' },
      { wordSurface: '話す', reading: 'はなす', wordClass: 'godan', formKey: 'te', clueEn: 'す -> して' },
      { wordSurface: '待つ', reading: 'まつ', wordClass: 'godan', formKey: 'te', clueEn: 'つ -> って' },
      { wordSurface: '死ぬ', reading: 'しぬ', wordClass: 'godan', formKey: 'te', clueEn: 'ぬ -> んで' },
      { wordSurface: '呼ぶ', reading: 'よぶ', wordClass: 'godan', formKey: 'te', clueEn: 'ぶ -> んで' },
      { wordSurface: '読む', reading: 'よむ', wordClass: 'godan', formKey: 'te', clueEn: 'む -> んで' },
      { wordSurface: '帰る', reading: 'かえる', wordClass: 'godan', formKey: 'te', clueEn: 'godan る -> って' },
      { wordSurface: '行く', reading: 'いく', wordClass: 'godan', formKey: 'te', clueEn: 'exception -> って!' },
    ],
  },
  {
    id: 'preset_social_voice',
    label: 'Conditionals, Modals & Voice',
    description: 'Potential, volitional, たら/ば/と/なら, passive, causative, and causative-passive.',
    band: 'Social',
    items: [
      { wordSurface: '待つ', reading: 'まつ', wordClass: 'godan', formKey: 'potential', clueEn: 'can wait' },
      { wordSurface: '食べる', reading: 'たべる', wordClass: 'ichidan', formKey: 'potential', clueEn: 'can eat (shared られる)' },
      { wordSurface: '来る', reading: 'くる', wordClass: 'kuru', formKey: 'potential', clueEn: 'can come (reading こられる)' },
      { wordSurface: '読む', reading: 'よむ', wordClass: 'godan', formKey: 'volitional', clueEn: 'let’s read / intend to read' },
      { wordSurface: '着く', reading: 'つく', wordClass: 'godan', formKey: 'cond_tara', clueEn: 'once/when arrive' },
      { wordSurface: '勉強する', reading: 'べんきょうする', wordClass: 'suru', formKey: 'cond_ba', clueEn: 'if you study' },
      { wordSurface: '褒める', reading: 'ほめる', wordClass: 'ichidan', formKey: 'passive', clueEn: 'be praised' },
      { wordSurface: '休む', reading: 'やすむ', wordClass: 'godan', formKey: 'causative', clueEn: 'let/make rest' },
      { wordSurface: '待つ', reading: 'まつ', wordClass: 'godan', formKey: 'causative_passive', clueEn: 'be made to wait' },
      { wordSurface: 'いい', reading: 'いい', wordClass: 'i_adj', formKey: 'cond_ba', clueEn: 'if it is good' },
    ],
  },
  {
    id: 'preset_exceptions',
    label: 'Tricky Homophones & Exceptions',
    description: '帰る vs 変える, 要る vs いる, 切る vs 着る, いい, ある, おっしゃる, 来る.',
    band: 'Media/Advanced',
    items: [
      { wordSurface: '帰る', reading: 'かえる', wordClass: 'godan', formKey: 'polite_nonpast', clueEn: 'return home (godan!)' },
      { wordSurface: '変える', reading: 'かえる', wordClass: 'ichidan', formKey: 'polite_nonpast', clueEn: 'change something (ichidan!)' },
      { wordSurface: '要る', reading: 'いる', wordClass: 'godan', formKey: 'plain_neg', clueEn: 'need (godan!)' },
      { wordSurface: '切る', reading: 'きる', wordClass: 'godan', formKey: 'plain_past', clueEn: 'cut (godan!)' },
      { wordSurface: '着る', reading: 'きる', wordClass: 'ichidan', formKey: 'plain_past', clueEn: 'wear (ichidan!)' },
      { wordSurface: 'おっしゃる', reading: 'おっしゃる', wordClass: 'godan', formKey: 'polite_nonpast', clueEn: 'say (honorific -る!)' },
      { wordSurface: 'くださる', reading: 'くださる', wordClass: 'godan', formKey: 'polite_nonpast', clueEn: 'give to me (honorific -る!)' },
      { wordSurface: 'いい', reading: 'いい', wordClass: 'i_adj', formKey: 'sou_visual', clueEn: 'looks good (insert さ!)' },
      { wordSurface: '綺麗', reading: 'きれい', wordClass: 'na_adj', formKey: 'attributive', clueEn: 'pretty (looks like い-adj, is な-adj!)' },
      { wordSurface: '嫌い', reading: 'きらい', wordClass: 'na_adj', formKey: 'plain_neg', clueEn: 'dislike (な-adj!)' },
    ],
  },
];
