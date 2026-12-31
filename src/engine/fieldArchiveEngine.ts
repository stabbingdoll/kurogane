/**
 * Kurogane Field Archive (言葉の採集 / Kotoba no Saishū): Personal Immersion & FSRS Engine.
 *
 * Designed for serious Japanese learners who collect real words, compounds, and kanji
 * directly from NHK news, X / social feeds, novels, LINE chats, and anime:
 *  - 0ms offline extraction backed by Kurogane's 2,227 Joyo/Frontier kanji, 13,651-word lexicon,
 *    and a curated modern news / social / literary reference layer.
 *  - Optional 1-tap AI.RI Deep Analysis (Gemini) for breaking news terms, slang, or custom nuance.
 *  - True FSRS spaced repetition (`new -> learning -> review -> mastered`) synced two-way with
 *    Mode 1 focus priority, Viterbi HMM cognitive memory, and Aura 2.0 evolution.
 */

import { ALL_KANJI, KANJI_BY_CHAR } from '../data/kanjiCatalog';
import { ALL_LEXICON_ENTRIES } from '../data/lexiconIndex';
import { inspectJapaneseWord, type InspectedKanjiDetail } from './lexiconInspector';
import { tokenizeWithFurigana } from './livingBuildDrills';
import { computeNextDailyStreak } from './masteryXp';
import { getRankXpMultiplier } from './masteryRanks';
import {
  clampRetentionTarget,
  computeRetentionForecast,
  formatFsrsIntervalLabel,
  fsrsRetrievability,
  stepFsrs45,
  type FsrsForecastDay,
  type RetentionTarget,
} from './fsrs45';
import { boundedStability, recordClock, skillClock } from './retrieval';
import { decodeKanjiViterbi, type CognitiveObservation } from './viterbiCognitiveEngine';
import { kanaToRomaji, katakanaToHiragana } from '../utils/japanese';
import type { KanjiProgress, PlayerSaveData } from '../types/kanji';
import { attachLedgerDrafts } from './learningLedger';
import { computeEngagedActiveMs } from './hlcClock';
import { fieldArchiveUri, kanjiUri } from './skillUriRegistry';
import {
  ensureBootstrappedAura3,
  normalizeAura3Evidence,
  recordAura3FieldArchiveEvidence,
  syncAura3PeakTiers,
} from './aura3Evidence';
import { evaluateLiveKanjiAura3 } from './aura2Engine';
import { resolveEvidenceQualityWeight } from './lumenStakesEngine';

export type FieldArchiveRegister =
  | 'news'
  | 'social'
  | 'daily'
  | 'literary'
  | 'formal'
  | 'casual'
  | 'general';

export type FieldArchiveSourceTag =
  | 'NHK / News'
  | 'X / Social'
  | 'Article / Book'
  | 'Anime / Drama'
  | 'Conversation'
  | 'Custom';

export const FIELD_ARCHIVE_SOURCES: readonly FieldArchiveSourceTag[] = [
  'NHK / News',
  'X / Social',
  'Article / Book',
  'Anime / Drama',
  'Conversation',
  'Custom',
] as const;

export type FieldArchiveSrsState = 'new' | 'learning' | 'review' | 'mastered';
export type FieldArchiveRating = 'again' | 'hard' | 'good' | 'easy';

export interface FieldArchiveSrs {
  state: FieldArchiveSrsState;
  stabilityDays: number;
  difficulty: number; // 1..10
  reps: number;
  lapses: number;
  dueAt: number;
  lastReviewedAt: number;
}

export interface FieldArchiveEntry {
  id: string;
  surface: string;
  reading: string;
  romaji: string;
  meaning: string;
  register: FieldArchiveRegister;
  sourceTag: FieldArchiveSourceTag;
  sourceSentence?: string;
  usageNote: string;
  kanjiInsight: string;
  exampleSentenceJp: string;
  exampleSentenceEn: string;
  kanjiChars: string[];
  personalNote?: string;
  geminiEnriched: boolean;
  addedAt: number;
  /** Phase 0 v2.2: Multi-device LWW timestamp & soft-delete tombstone */
  updatedAt?: number;
  deletedAt?: number;
  srs: FieldArchiveSrs;
}

export interface FieldArchiveRecord {
  version: 1;
  entries: FieldArchiveEntry[];
  totalReviews: number;
  /** User-selectable FSRS-4.5 desired retention target (0.85 | 0.90 | 0.95) */
  desiredRetention?: RetentionTarget;
}

export interface ExtractedFieldCandidate {
  id: string;
  surface: string;
  reading: string;
  romaji: string;
  meaning: string;
  register: FieldArchiveRegister;
  usageNote: string;
  kanjiInsight: string;
  exampleSentenceJp: string;
  exampleSentenceEn: string;
  kanjiChars: string[];
  kanjiDetails: InspectedKanjiDetail[];
  sourceSentence?: string;
  alreadySaved: boolean;
  inOfflineDatabase: boolean;
}

export interface FieldArchiveGeminiEnrichment {
  reading: string;
  meaning: string;
  register: FieldArchiveRegister;
  nuanceNote: string;
  kanjiInsight: string;
  exampleSentenceJp: string;
  exampleSentenceEn: string;
}

export interface FieldArchiveSamplePreset {
  id: string;
  label: string;
  sourceTag: FieldArchiveSourceTag;
  text: string;
}

export const FIELD_ARCHIVE_SAMPLE_PRESETS: readonly FieldArchiveSamplePreset[] = [
  {
    id: 'nhk_economy',
    label: 'NHK News · Economy',
    sourceTag: 'NHK / News',
    text: '円安と物価高が続き、家計への影響が懸念されている。',
  },
  {
    id: 'x_social',
    label: 'X Post · Culture',
    sourceTag: 'X / Social',
    text: '最近の推し活、圧倒的な余韻が残る神回だった。',
  },
  {
    id: 'literary_essay',
    label: 'Essay · Reflection',
    sourceTag: 'Article / Book',
    text: '言葉の曖昧さと向き合い、本質を慎重に見極める。',
  },
];

// Curated high-frequency modern Japanese news, social, and literary lexicon layer
// so serious real-world immersion terms resolve instantaneously at 0ms offline!
export interface CuratedModernEntry {
  reading: string;
  meaning: string;
  register: FieldArchiveRegister;
  usageNote: string;
  exampleJp: string;
  exampleEn: string;
}

export const CURATED_MODERN_ARCHIVE_DB: Record<string, CuratedModernEntry> = {
  物価高: {
    reading: 'ぶっかだか',
    meaning: 'high prices / surging cost of living',
    register: 'news',
    usageNote: 'Heard constantly on NHK and daily news to describe rising prices of food, energy, and essentials.',
    exampleJp: '物価高が家計を圧迫している。',
    exampleEn: 'Rising prices are putting pressure on household budgets.',
  },
  円安: {
    reading: 'えんやす',
    meaning: 'weak yen / yen depreciation',
    register: 'news',
    usageNote: 'Standard Japanese economic news term paired with 円高 (strong yen) when discussing exchange rates.',
    exampleJp: '円安の影響で輸入品が高くなった。',
    exampleEn: 'Imported goods became more expensive due to the weak yen.',
  },
  円高: {
    reading: 'えんだか',
    meaning: 'strong yen / yen appreciation',
    register: 'news',
    usageNote: 'Economic news counterpart to 円安; signals a stronger Japanese yen against foreign currencies.',
    exampleJp: '急激な円高が進んでいる。',
    exampleEn: 'A rapid strengthening of the yen is underway.',
  },
  家計: {
    reading: 'かけい',
    meaning: 'household finances / family budget',
    register: 'news',
    usageNote: 'Common in news and everyday adult conversation when talking about monthly expenses and savings.',
    exampleJp: '毎月の家計を見直すことにした。',
    exampleEn: 'I decided to review our monthly household budget.',
  },
  圧迫: {
    reading: 'あっぱく',
    meaning: 'pressure / squeeze / strain',
    register: 'formal',
    usageNote: 'Used for physical pressure as well as financial or psychological strain in news and essays.',
    exampleJp: '固定費が家計を圧迫している。',
    exampleEn: 'Fixed costs are squeezing the household budget.',
  },
  懸念: {
    reading: 'けねん',
    meaning: 'concern / apprehension / worry',
    register: 'news',
    usageNote: 'More measured and formal than 心配; standard in journalism, policy statements, and workplace briefings.',
    exampleJp: '今後の影響が懸念されている。',
    exampleEn: 'Future impact is a matter of concern.',
  },
  影響: {
    reading: 'えいきょう',
    meaning: 'influence / impact / effect',
    register: 'general',
    usageNote: 'One of the most useful all-purpose nouns across news, conversation, and essays; pairs naturally with を与える or を受ける.',
    exampleJp: '台風の影響で電車が遅れている。',
    exampleEn: 'Trains are delayed due to the impact of the typhoon.',
  },
  推し活: {
    reading: 'おしかつ',
    meaning: 'supporting one’s favorite idol, character, or creator',
    register: 'social',
    usageNote: 'Ubiquitous modern Japanese term across X, LINE, and mainstream media for actively cheering on a favorite figure.',
    exampleJp: '週末は友達と推し活に行く予定だ。',
    exampleEn: 'I plan to go do fan-support activities with a friend this weekend.',
  },
  神回: {
    reading: 'かみかい',
    meaning: 'legendary episode / unforgettable installment',
    register: 'social',
    usageNote: 'Everyday Japanese social media praise for an unusually brilliant anime episode, stream, or broadcast.',
    exampleJp: '今週の放送は間違いなく神回だった。',
    exampleEn: 'This week’s broadcast was undeniably a legendary episode.',
  },
  圧倒的: {
    reading: 'あっとうてき',
    meaning: 'overwhelming / decisive / towering',
    register: 'general',
    usageNote: 'A な-adjective used in news, reviews, and lively commentary to express an unmistakable gap in scale or quality.',
    exampleJp: '圧倒的な完成度に驚いた。',
    exampleEn: 'I was struck by the overwhelming level of polish.',
  },
  余韻: {
    reading: 'よいん',
    meaning: 'lingering resonance / afterglow / reverberation',
    register: 'literary',
    usageNote: 'Originally the lingering ring of a bell; used richly for the emotional afterglow left by music, films, or books.',
    exampleJp: '映画の余韻がまだ残っている。',
    exampleEn: 'The lingering afterglow of the film still remains.',
  },
  曖昧: {
    reading: 'あいまい',
    meaning: 'ambiguous / vague / unclear',
    register: 'general',
    usageNote: 'High-frequency な-adjective in conversation, workplace discussions, and essays when something lacks crisp boundaries.',
    exampleJp: '曖昧な返事は誤解を生みやすい。',
    exampleEn: 'A vague reply easily creates misunderstanding.',
  },
  本質: {
    reading: 'ほんしつ',
    meaning: 'essence / true nature / core truth',
    register: 'literary',
    usageNote: 'Used in thoughtful writing, interviews, and serious discussions to look past surface appearances.',
    exampleJp: '問題の本質を静かに見極める。',
    exampleEn: 'Calmly discern the true essence of the issue.',
  },
  慎重: {
    reading: 'しんちょう',
    meaning: 'careful / cautious / deliberate',
    register: 'formal',
    usageNote: 'Positive, composed な-adjective for careful judgment in journalism, business, and reflective writing.',
    exampleJp: '結論を出す前に慎重に検討する。',
    exampleEn: 'Examine it carefully before reaching a conclusion.',
  },
  見極める: {
    reading: 'みきわめる',
    meaning: 'to ascertain / judge thoroughly / see through to the truth',
    register: 'literary',
    usageNote: 'A crisp compound verb (見る + 極める) meaning to observe closely until you are certain of the reality.',
    exampleJp: '状況をよく見極めてから動く。',
    exampleEn: 'Assess the situation thoroughly before acting.',
  },
  違和感: {
    reading: 'いわかん',
    meaning: 'sense of unease / feeling something is off',
    register: 'daily',
    usageNote: 'Extremely natural Japanese noun for noticing subtle incongruity in wording, design, or physical health.',
    exampleJp: 'その表現には少し違和感がある。',
    exampleEn: 'Something feels slightly off about that phrasing.',
  },
  葛藤: {
    reading: 'かっとう',
    meaning: 'inner conflict / emotional struggle / friction',
    register: 'literary',
    usageNote: 'Originally tangled vines (葛 + 藤); widely used in novels, anime criticism, and journalism for inner dilemmas.',
    exampleJp: '主人公の静かな葛藤が丁寧に描かれている。',
    exampleEn: 'The protagonist’s quiet inner conflict is portrayed with care.',
  },
  対策: {
    reading: 'たいさく',
    meaning: 'countermeasure / concrete steps / preparation',
    register: 'news',
    usageNote: 'Standard noun across weather alerts, exams, cybersecurity, and government news.',
    exampleJp: '早めの対策が重要になる。',
    exampleEn: 'Early countermeasures become essential.',
  },
  検討: {
    reading: 'けんとう',
    meaning: 'consideration / review / careful study',
    register: 'formal',
    usageNote: 'Standard polite/business noun-verb (検討する) for evaluating an option seriously.',
    exampleJp: '新しい方針を前向きに検討している。',
    exampleEn: 'We are reviewing the new policy constructively.',
  },
  把握: {
    reading: 'はあく',
    meaning: 'grasp / full understanding / keeping track of',
    register: 'formal',
    usageNote: 'Stronger and more exact than 理解; implies having full visibility over facts or moving parts.',
    exampleJp: '全体の状況を正確に把握する。',
    exampleEn: 'Maintain an accurate grasp of the entire situation.',
  },
  共感: {
    reading: 'きょうかん',
    meaning: 'empathy / resonance / relating to',
    register: 'daily',
    usageNote: 'Heard everywhere from book reviews to X replies when someone deeply relates to a feeling or viewpoint.',
    exampleJp: 'その一言に思わず共感した。',
    exampleEn: 'I found myself immediately relating to that single line.',
  },
  背景: {
    reading: 'はいけい',
    meaning: 'background / underlying context',
    register: 'general',
    usageNote: 'Means both visual background and the historical or social reasons behind an event.',
    exampleJp: '出来事の背景を丁寧に調べる。',
    exampleEn: 'Research the background behind the event carefully.',
  },
  矛盾: {
    reading: 'むじゅん',
    meaning: 'contradiction / inconsistency',
    register: 'literary',
    usageNote: 'From the classic spear (矛) and shield (盾) parable; common in analysis, debate, and essays.',
    exampleJp: '説明の中に小さな矛盾がある。',
    exampleEn: 'There is a small contradiction inside the explanation.',
  },
  象徴: {
    reading: 'しょうちょう',
    meaning: 'symbol / emblem',
    register: 'literary',
    usageNote: 'Used in journalism, art, and literature for something representing a larger era or idea.',
    exampleJp: 'その建築は街の象徴になっている。',
    exampleEn: 'That building has become a symbol of the city.',
  },
  妥協: {
    reading: 'だきょう',
    meaning: 'compromise / settling for less',
    register: 'general',
    usageNote: 'Used both for diplomatic compromise and artistic refusal to compromise (妥協しない).',
    exampleJp: '細部まで妥協せずに仕上げた。',
    exampleEn: 'Finished down to the finest detail without compromise.',
  },
  迅速: {
    reading: 'じんそく',
    meaning: 'swift / prompt / rapid',
    register: 'formal',
    usageNote: 'Formal な-adjective common in emergency response, journalism, and professional communication.',
    exampleJp: '迅速な対応に感謝します。',
    exampleEn: 'Thank you for the prompt response.',
  },
  脆弱: {
    reading: 'ぜいじゃく',
    meaning: 'fragile / vulnerable',
    register: 'formal',
    usageNote: 'Used in infrastructure news, cybersecurity (脆弱性), and analytical prose.',
    exampleJp: '供給網の脆弱さが浮き彫りになった。',
    exampleEn: 'The fragility of the supply chain came into sharp relief.',
  },
  斬新: {
    reading: 'ざんしん',
    meaning: 'fresh / original / striking and novel',
    register: 'literary',
    usageNote: 'Refined compliment for design, art, writing, or architecture that feels genuinely new.',
    exampleJp: '斬新な視点から物語を組み立てている。',
    exampleEn: 'Constructs the story from a refreshingly original angle.',
  },
  向き合う: {
    reading: 'むきあう',
    meaning: 'to face squarely / confront thoughtfully',
    register: 'daily',
    usageNote: 'Warm, grounded verb used for facing a challenge, emotion, or craft honestly.',
    exampleJp: '自分の弱点と静かに向き合う。',
    exampleEn: 'Quietly face one’s own weak points.',
  },
  生成AI: {
    reading: 'せいせいえーあい',
    meaning: 'generative AI',
    register: 'news',
    usageNote: 'Ubiquitous across modern Japanese tech news, business briefings, and X threads.',
    exampleJp: '生成AIを活用して業務を効率化する。',
    exampleEn: 'Use generative AI to streamline workflows.',
  },
  少子高齢化: {
    reading: 'しょうしこうれいか',
    meaning: 'declining birthrate and aging population',
    register: 'news',
    usageNote: 'One of the most frequent policy and economic compounds in Japanese journalism.',
    exampleJp: '少子高齢化が進み、社会保障の見直しが議論されている。',
    exampleEn: 'As the population shrinks and ages, social security reform is being debated.',
  },
  確定申告: {
    reading: 'かくていしんこく',
    meaning: 'final tax return filing',
    register: 'daily',
    usageNote: 'Essential adult-life Japanese term every February and March for freelancers and side incomes.',
    exampleJp: '来週までに確定申告の書類をまとめる。',
    exampleEn: 'Organize the tax return documents by next week.',
  },
  テレワーク: {
    reading: 'てれわーく',
    meaning: 'telework / remote work',
    register: 'news',
    usageNote: 'Standard modern Japanese loanword widely used alongside 在宅勤務 (working from home).',
    exampleJp: '週に二日はテレワークで働いている。',
    exampleEn: 'I work remotely two days a week.',
  },
  コスパ: {
    reading: 'こすぱ',
    meaning: 'cost-performance / bang for the buck',
    register: 'social',
    usageNote: 'Abbreviation of コストパフォーマンス; heard constantly in everyday reviews, shopping, and X posts.',
    exampleJp: 'この店は味も量もよくてコスパが最高だ。',
    exampleEn: 'This shop has great taste and portions, offering unbeatable value.',
  },
  タイパ: {
    reading: 'たいぱ',
    meaning: 'time-performance / efficiency per minute',
    register: 'social',
    usageNote: 'Modern abbreviation of タイムパフォーマンス, often paired with コスパ when discussing habits or media.',
    exampleJp: '最近はタイパを重視して倍速で見る人も多い。',
    exampleEn: 'Lately many people prioritize time efficiency and watch at double speed.',
  },
  インフレ: {
    reading: 'いんふれ',
    meaning: 'inflation',
    register: 'news',
    usageNote: 'Short for インフレーション; used in economic headlines alongside 円安 and 物価高.',
    exampleJp: 'インフレが長期化し、節約志向が強まっている。',
    exampleEn: 'Inflation has persisted, strengthening cost-saving habits.',
  },
  デフレ: {
    reading: 'でふれ',
    meaning: 'deflation',
    register: 'news',
    usageNote: 'Counterpart to インフレ; frequently referenced in Japanese economic history and policy.',
    exampleJp: '長年のデフレからの脱却が課題とされてきた。',
    exampleEn: 'Breaking out of long-standing deflation has been viewed as a major challenge.',
  },
  サブスク: {
    reading: 'さぶすく',
    meaning: 'subscription service',
    register: 'daily',
    usageNote: 'Everyday clip of サブスクリプション for music, streaming, cloud, or café passes.',
    exampleJp: '使っていないサブスクを整理して固定費を下げた。',
    exampleEn: 'I trimmed unused subscriptions to lower my fixed costs.',
  },
  インバウンド: {
    reading: 'いんばうんど',
    meaning: 'inbound tourism (foreign visitors to Japan)',
    register: 'news',
    usageNote: 'Standard modern Japanese business and news term for international tourist demand.',
    exampleJp: '観光地はインバウンド需要でにぎわっている。',
    exampleEn: 'Tourist areas are bustling with inbound visitor demand.',
  },
  賃上げ: {
    reading: 'ちんあげ',
    meaning: 'wage increase / pay hike',
    register: 'news',
    usageNote: 'Heard every spring in Japanese news when companies negotiate annual salaries.',
    exampleJp: '物価の上昇に合わせて賃上げが求められている。',
    exampleEn: 'Wage increases are being called for to match rising prices.',
  },
  人手不足: {
    reading: 'ひとでぶそく',
    meaning: 'labor shortage / understaffing',
    register: 'news',
    usageNote: 'Very common phrase across retail, logistics, transit, and hospitality news in Japan.',
    exampleJp: '深刻な人手不足がサービス業に広がっている。',
    exampleEn: 'A severe labor shortage is spreading across service industries.',
  },
  多様性: {
    reading: 'たようせい',
    meaning: 'diversity',
    register: 'formal',
    usageNote: 'Widely used in journalism, workplaces, and education for variety and inclusivity.',
    exampleJp: '表現の多様性を尊重する姿勢が大切だ。',
    exampleEn: 'Respecting diversity of expression is essential.',
  },
  持続可能: {
    reading: 'じぞくかのう',
    meaning: 'sustainable',
    register: 'formal',
    usageNote: 'Standard translation of "sustainable" used in environmental, social, and policy articles.',
    exampleJp: '持続可能な仕組みづくりが求められている。',
    exampleEn: 'Building sustainable systems is increasingly required.',
  },
  エモい: {
    reading: 'えもい',
    meaning: 'evocative / nostalgically moving / full of feeling',
    register: 'social',
    usageNote: 'Ubiquitous modern Japanese adjective for photos, music, sunsets, or scenes that stir quiet emotion.',
    exampleJp: '夕暮れの駅ホームがやけにエモい。',
    exampleEn: 'The train platform at dusk feels strangely evocative.',
  },
  炎上: {
    reading: 'えんじょう',
    meaning: 'going up in flames / online backlash storm',
    register: 'social',
    usageNote: 'Literally catching fire; on Japanese X and media, standard term for a viral controversy.',
    exampleJp: '不用意な投稿がSNSで炎上した。',
    exampleEn: 'A careless post sparked a backlash storm on social media.',
  },
  バズる: {
    reading: 'ばずる',
    meaning: 'to go viral online',
    register: 'social',
    usageNote: 'Everyday Japanese internet verb from English "buzz", conjugated like a godan verb (バズった).',
    exampleJp: '短い動画が一晩でバズった。',
    exampleEn: 'The short video went viral overnight.',
  },
  沼る: {
    reading: 'ぬまる',
    meaning: 'to fall deeply into a hobby or fandom obsession',
    register: 'social',
    usageNote: 'From 沼 (swamp); playful modern slang for getting completely absorbed in a craft, series, or interest.',
    exampleJp: '気づいたらこの作品にすっかり沼っていた。',
    exampleEn: 'Before I knew it, I had fallen completely into this work.',
  },
};

const STOP_PARTICLES = new Set([
  'は', 'が', 'を', 'に', 'で', 'と', 'の', 'も', 'へ', 'や', 'か', 'よ', 'ね', 'な', 'さ',
  'だ', 'です', 'ます', 'した', 'して', 'する', 'いる', 'ある', 'ない', 'れる', 'られる',
  'こと', 'もの', 'これ', 'それ', 'あれ', 'この', 'その', 'あの', 'から', 'まで', 'ので',
  'けど', 'でも', 'また', 'など', 'ただ', 'もう', 'まだ', 'とても', 'て', 'た', 'し', 'り',
  'つつ', 'よう', 'そう', 'らしい', 'みたい', 'ながら', 'という', 'ている', 'ていた',
  'されて', 'されている', 'なった', 'だった', 'であった', 'への', 'との', 'での', 'には',
  'では', 'とは', 'とはい', 'い', 'く', 'き', 'げ', 'ず', 'ぬ', 'ん',
]);

const MAX_ARCHIVE_ENTRIES = 300;
const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const MINUTE_MS = 60_000;
const MIN_XP_COOLDOWN_MS = 10 * MINUTE_MS;
const MAX_VITERBI_HISTORY = 32;

export function createEmptyFieldArchive(): FieldArchiveRecord {
  return { version: 1, entries: [], totalReviews: 0, desiredRetention: 0.9 };
}

export function normalizeFieldArchiveId(surface: string): string {
  return surface.replace(/[\s「」『』()（）・、。？！?!]/g, '').trim();
}

export function restoreFieldArchive(raw?: FieldArchiveRecord): FieldArchiveRecord | undefined {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.entries)) return undefined;
  const seen = new Set<string>();
  const entries: FieldArchiveEntry[] = [];
  for (const item of raw.entries.slice(0, MAX_ARCHIVE_ENTRIES)) {
    if (!item || typeof item !== 'object') continue;
    const surface = typeof item.surface === 'string' ? normalizeFieldArchiveId(item.surface) : '';
    if (!surface || seen.has(surface)) continue;
    seen.add(surface);
    const srs = item.srs && typeof item.srs === 'object' ? item.srs : undefined;
    const state: FieldArchiveSrsState =
      srs?.state === 'learning' || srs?.state === 'review' || srs?.state === 'mastered'
        ? srs.state
        : 'new';
    const register: FieldArchiveRegister =
      item.register === 'news' ||
      item.register === 'social' ||
      item.register === 'daily' ||
      item.register === 'literary' ||
      item.register === 'formal' ||
      item.register === 'casual'
        ? item.register
        : 'general';
    const sourceTag: FieldArchiveSourceTag = FIELD_ARCHIVE_SOURCES.includes(item.sourceTag)
      ? item.sourceTag
      : 'Custom';
    const reading = typeof item.reading === 'string' && item.reading.trim() ? item.reading.trim() : surface;
    const kanjiChars = [
      ...new Set(Array.from(surface).filter((ch) => /[\u4e00-\u9faf\u3400-\u4dbf]/.test(ch))),
    ];
    entries.push({
      id: surface,
      surface,
      reading,
      romaji: typeof item.romaji === 'string' ? item.romaji : kanaToRomaji(reading).trim(),
      meaning: typeof item.meaning === 'string' && item.meaning.trim() ? item.meaning.trim() : surface,
      register,
      sourceTag,
      sourceSentence:
        typeof item.sourceSentence === 'string' && item.sourceSentence.trim()
          ? item.sourceSentence.trim().slice(0, 220)
          : undefined,
      usageNote: typeof item.usageNote === 'string' ? item.usageNote.trim().slice(0, 320) : '',
      kanjiInsight: typeof item.kanjiInsight === 'string' ? item.kanjiInsight.trim().slice(0, 280) : '',
      exampleSentenceJp:
        typeof item.exampleSentenceJp === 'string' ? item.exampleSentenceJp.trim().slice(0, 220) : '',
      exampleSentenceEn:
        typeof item.exampleSentenceEn === 'string' ? item.exampleSentenceEn.trim().slice(0, 220) : '',
      kanjiChars,
      personalNote:
        typeof item.personalNote === 'string' && item.personalNote.trim()
          ? item.personalNote.trim().slice(0, 240)
          : undefined,
      geminiEnriched: Boolean(item.geminiEnriched),
      addedAt: typeof item.addedAt === 'number' && item.addedAt > 0 ? item.addedAt : Date.now(),
      srs: {
        state,
        stabilityDays:
          typeof srs?.stabilityDays === 'number' && srs.stabilityDays > 0
            ? Math.min(365, srs.stabilityDays)
            : 0.5,
        difficulty:
          typeof srs?.difficulty === 'number' && srs.difficulty >= 1 && srs.difficulty <= 10
            ? srs.difficulty
            : 5,
        reps: typeof srs?.reps === 'number' && srs.reps >= 0 ? Math.floor(srs.reps) : 0,
        lapses: typeof srs?.lapses === 'number' && srs.lapses >= 0 ? Math.floor(srs.lapses) : 0,
        dueAt: typeof srs?.dueAt === 'number' && srs.dueAt > 0 ? srs.dueAt : 0,
        lastReviewedAt:
          typeof srs?.lastReviewedAt === 'number' && srs.lastReviewedAt >= 0 ? srs.lastReviewedAt : 0,
      },
    });
  }
  return {
    version: 1,
    entries,
    totalReviews: typeof raw.totalReviews === 'number' && raw.totalReviews >= 0 ? Math.floor(raw.totalReviews) : 0,
    desiredRetention: clampRetentionTarget(raw.desiredRetention),
  };
}

function buildKanjiBridgeInsight(
  surface: string,
  meaning: string,
  kanjiDetails: InspectedKanjiDetail[]
): string {
  if (kanjiDetails.length === 0) {
    return `Pure kana expression (${surface}) used naturally in spoken and written Japanese.`;
  }
  if (kanjiDetails.length === 1) {
    const k = kanjiDetails[0];
    const mode1Part = k.masteredInMode1
      ? 'already mastered in Mode 1'
      : k.seenInMode1
        ? `practiced in Mode 1 (${k.mode1AccuracyPct}% acc)`
        : `${k.jlpt} · Stage ${k.stage}`;
    return `Built on 「${k.char}」 ("${k.meaning}", ${mode1Part}), anchoring the sense "${meaning}".`;
  }
  const pieces = kanjiDetails.map((k) => `「${k.char}」 (${k.meaning})`).join(' ＋ ');
  const knownCount = kanjiDetails.filter((k) => k.seenInMode1).length;
  const syncNote =
    knownCount === kanjiDetails.length
      ? 'You have already met every kanji in this compound inside Mode 1.'
      : knownCount > 0
        ? `You already know ${knownCount}/${kanjiDetails.length} of these kanji from Mode 1.`
        : 'All component kanji will be prioritized inside Mode 1 automatically.';
  return `${pieces} combine to express "${meaning}". ${syncNote}`;
}

function findOfflineExampleSentence(
  surface: string,
  meaning: string,
  sourceSentence?: string
): { jp: string; en: string } {
  const curated = CURATED_MODERN_ARCHIVE_DB[surface];
  if (curated) {
    // Keep the real curated English translation whenever available!
    if (sourceSentence && sourceSentence.includes(surface) && sourceSentence.length >= surface.length + 2) {
      return { jp: sourceSentence, en: curated.exampleEn };
    }
    return { jp: curated.exampleJp, en: curated.exampleEn };
  }
  if (sourceSentence && sourceSentence.includes(surface) && sourceSentence.length >= surface.length + 2) {
    return {
      jp: sourceSentence,
      en: `Collected context featuring 「${surface}」 ("${meaning}").`,
    };
  }
  // Check if any KanjiEntry has this exact example word
  for (const ch of surface) {
    const k = KANJI_BY_CHAR[ch];
    if (!k) continue;
    const match = k.examples.find((ex) => ex.word === surface);
    if (match) {
      return {
        jp: `この文脈では「${surface}」を使う。`,
        en: `In this context, use 「${surface}」 ("${match.english}").`,
      };
    }
  }
  return {
    jp: `記事の中で「${surface}」という言葉を見つけた。`,
    en: `I came across the word 「${surface}」 ("${meaning}") in an article.`,
  };
}

/**
 * Extracts study-ready Japanese words & kanji from ANY user-pasted text:
 *  - Single kanji (`曖`)
 *  - Word lists (`物価高, 推し活, 曖昧`)
 *  - Full Japanese news headlines, X posts, or literary paragraphs!
 */
export function extractFieldArchiveCandidates(
  rawInput: string,
  save?: PlayerSaveData
): ExtractedFieldCandidate[] {
  const trimmed = rawInput.trim();
  if (!trimmed) return [];

  const existingIds = new Set((save?.fieldArchive?.entries ?? []).map((e) => e.id));
  const curatedKeys = Object.keys(CURATED_MODERN_ARCHIVE_DB).sort((a, b) => b.length - a.length);
  const lexWordSet = new Set(ALL_LEXICON_ENTRIES.map((e) => e.word));

  // Detect whether input is a list of separate items (comma/newline/slash separated) vs. a natural sentence
  const lines = trimmed
    .split(/[\r\n,、，/／;；]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const isShortExplicitList =
    lines.length >= 1 &&
    lines.every((l) => l.length <= 10 && !/[。？！?!]/.test(l) && /[\u3040-\u30ff\u4e00-\u9faf]/.test(l));

  const rawTargets: Array<{ surface: string; sourceSentence?: string }> = [];
  const seen = new Set<string>();
  const pushTarget = (surface: string, sourceSentence?: string) => {
    const clean = normalizeFieldArchiveId(surface);
    if (!clean || seen.has(clean)) return;
    if (!/[\u3040-\u30ff\u4e00-\u9faf]/.test(clean)) return;
    seen.add(clean);
    rawTargets.push({ surface: clean, sourceSentence });
  };

  if (isShortExplicitList && lines.length <= 16) {
    for (const item of lines) {
      pushTarget(item);
    }
  } else {
    // Natural Japanese text / headline / X post: extract curated modern words first, then lexicon & kanji compounds!
    const sentences = trimmed
      .split(/(?<=[。？！?!\r\n])/)
      .map((s) => s.trim())
      .filter(Boolean);

    for (const sentence of sentences) {
      const coveredKanji = new Set<string>();
      const markCovered = (w: string) => {
        if (Array.from(w).length >= 2) {
          for (const ch of Array.from(w)) {
            if (/[\u4e00-\u9faf\u3400-\u4dbf]/.test(ch)) coveredKanji.add(ch);
          }
        }
      };

      // 1. Scan curated modern news/X/literary compounds directly (including verb stem matches like 向き合い -> 向き合う!)
      for (const kw of curatedKeys) {
        const stem =
          kw.length >= 3 && /[うくぐすつぬぶむる]$/.test(kw)
            ? kw.slice(0, -1)
            : '';
        if (sentence.includes(kw) || (stem && stem.length >= 2 && sentence.includes(stem))) {
          pushTarget(kw, sentence);
          markCovered(kw);
        }
      }

      // 2. Scan mixed kanji+ASCII modern terms like 生成AI, 5G通信
      const mixedRuns = sentence.match(/[\u4e00-\u9faf\u3400-\u4dbf]{2,6}[A-Za-z0-9]{1,4}/g) ?? [];
      for (const m of mixedRuns) {
        pushTarget(m, sentence);
        markCovered(m);
      }

      // 3. Tokenize cleanly with Kurogane's furigana tokenizer (uses 13,651 lexicon + living vocab!)
      const tokens = tokenizeWithFurigana(sentence);
      for (const tok of tokens) {
        if (tok.isPunct) continue;
        const t = normalizeFieldArchiveId(tok.text);
        if (!t || STOP_PARTICLES.has(t)) continue;
        const chars = Array.from(t);
        const hasKanji = /[\u4e00-\u9faf\u3400-\u4dbf]/.test(t);
        const isKatakanaWord = /^[\u30a0-\u30ffー]{2,}$/.test(t);
        if (chars.length === 1 && coveredKanji.has(chars[0])) continue;
        if (hasKanji || isKatakanaWord || lexWordSet.has(t)) {
          pushTarget(t, sentence);
          markCovered(t);
        }
      }

      // 4. Also extract contiguous 2-6 kanji compounds if tokenizer split a real news compound
      const kanjiRuns = sentence.match(/[\u4e00-\u9faf\u3400-\u4dbf]{2,6}/g) ?? [];
      for (const run of kanjiRuns) {
        if (!seen.has(run) && (CURATED_MODERN_ARCHIVE_DB[run] || lexWordSet.has(run))) {
          pushTarget(run, sentence);
          markCovered(run);
        }
      }
    }

    // Final sweep: drop any single-kanji item already covered by ANY extracted multi-char compound!
    const allCoveredKanji = new Set<string>();
    for (const item of rawTargets) {
      if (Array.from(item.surface).length >= 2) {
        for (const ch of Array.from(item.surface)) {
          if (/[\u4e00-\u9faf\u3400-\u4dbf]/.test(ch)) allCoveredKanji.add(ch);
        }
      }
    }
    const filteredTargets = rawTargets.filter((item) => {
      const chars = Array.from(item.surface);
      if (chars.length === 1 && allCoveredKanji.has(chars[0])) return false;
      return true;
    });
    rawTargets.length = 0;
    rawTargets.push(...filteredTargets);
  }

  return rawTargets.slice(0, 24).map(({ surface, sourceSentence }) => {
    const curated = CURATED_MODERN_ARCHIVE_DB[surface];
    const inspected = inspectJapaneseWord(surface, curated?.reading, save);
    const isKatakanaOnly = /^[\u30a0-\u30ffー]{2,}$/.test(surface);
    const reading = curated?.reading ?? (isKatakanaOnly ? katakanaToHiragana(surface) : inspected.reading ?? surface);
    const rawMeaning = curated?.meaning ?? inspected.meaning;
    const meaning =
      !curated && !inspected.inLexicon && isKatakanaOnly && rawMeaning.startsWith('Natural Japanese expression')
        ? 'Katakana loanword (edit or run AI.RI Deep Analysis)'
        : rawMeaning;
    const register: FieldArchiveRegister =
      curated?.register ??
      (isKatakanaOnly
        ? 'social'
        : inspected.domain === 'daily'
          ? 'daily'
          : inspected.domain === 'anime'
            ? 'social'
            : inspected.domain === 'shinto'
              ? 'literary'
              : 'general');

    const usageNote =
      curated?.usageNote ??
      (inspected.inLexicon
        ? `Verified in Kurogane's ${inspected.roleLabel}. ${inspected.airiNote}`
        : isKatakanaOnly
          ? `Modern katakana loanword captured from your reading. Edit its gloss or run optional AI.RI Deep Analysis (Gemini).`
          : `Captured directly from your reading. Run optional AI.RI Deep Analysis (Gemini) for full register and nuance notes.`);
    const kanjiInsight = buildKanjiBridgeInsight(surface, meaning, inspected.kanjiDetails);
    const example = findOfflineExampleSentence(surface, meaning, sourceSentence);

    return {
      id: surface,
      surface,
      reading,
      romaji: kanaToRomaji(reading).trim(),
      meaning,
      register,
      usageNote,
      kanjiInsight,
      exampleSentenceJp: example.jp,
      exampleSentenceEn: example.en,
      kanjiChars: inspected.kanjiDetails.map((k) => k.char),
      kanjiDetails: inspected.kanjiDetails,
      sourceSentence,
      alreadySaved: existingIds.has(surface),
      inOfflineDatabase: Boolean(curated || inspected.inLexicon),
    };
  });
}

export function addFieldArchiveEntries(
  save: PlayerSaveData,
  candidates: Array<{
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
    personalNote?: string;
    geminiEnriched?: boolean;
  }>,
  now = Date.now()
): PlayerSaveData {
  const existingRecord = save.fieldArchive ?? createEmptyFieldArchive();
  const byId = new Map(existingRecord.entries.map((e) => [e.id, e]));

  for (const c of candidates) {
    const id = normalizeFieldArchiveId(c.surface);
    if (!id) continue;
    const prev = byId.get(id);
    const kanjiChars = [
      ...new Set(Array.from(id).filter((ch) => /[\u4e00-\u9faf\u3400-\u4dbf]/.test(ch))),
    ];
    const cleanReading = katakanaToHiragana(c.reading.trim() || id);

    if (prev) {
      byId.set(id, {
        ...prev,
        reading: cleanReading || prev.reading,
        romaji: kanaToRomaji(cleanReading || prev.reading).trim(),
        meaning: c.meaning.trim() || prev.meaning,
        register: c.register ?? prev.register,
        sourceTag: c.sourceTag ?? prev.sourceTag,
        sourceSentence: c.sourceSentence?.trim() || prev.sourceSentence,
        usageNote: c.usageNote.trim() || prev.usageNote,
        kanjiInsight: c.kanjiInsight.trim() || prev.kanjiInsight,
        exampleSentenceJp: c.exampleSentenceJp.trim() || prev.exampleSentenceJp,
        exampleSentenceEn: c.exampleSentenceEn.trim() || prev.exampleSentenceEn,
        personalNote: c.personalNote !== undefined ? c.personalNote.trim() || undefined : prev.personalNote,
        geminiEnriched: Boolean(prev.geminiEnriched || c.geminiEnriched),
      });
    } else {
      byId.set(id, {
        id,
        surface: id,
        reading: cleanReading,
        romaji: kanaToRomaji(cleanReading).trim(),
        meaning: c.meaning.trim() || id,
        register: c.register,
        sourceTag: c.sourceTag,
        sourceSentence: c.sourceSentence?.trim() || undefined,
        usageNote: c.usageNote.trim(),
        kanjiInsight: c.kanjiInsight.trim(),
        exampleSentenceJp: c.exampleSentenceJp.trim(),
        exampleSentenceEn: c.exampleSentenceEn.trim(),
        kanjiChars,
        personalNote: c.personalNote?.trim() || undefined,
        geminiEnriched: Boolean(c.geminiEnriched),
        addedAt: now,
        srs: {
          state: 'new',
          stabilityDays: 0.5,
          difficulty: 5,
          reps: 0,
          lapses: 0,
          dueAt: now,
          lastReviewedAt: 0,
        },
      });
    }
  }

  const nextEntries = [...byId.values()]
    .sort((a, b) => b.addedAt - a.addedAt)
    .slice(0, MAX_ARCHIVE_ENTRIES);

  return {
    ...save,
    fieldArchive: {
      ...existingRecord,
      version: 1,
      entries: nextEntries,
      totalReviews: existingRecord.totalReviews,
    },
  };
}

export function removeFieldArchiveEntry(save: PlayerSaveData, entryId: string): PlayerSaveData {
  const existingRecord = save.fieldArchive;
  if (!existingRecord) return save;
  return {
    ...save,
    fieldArchive: {
      ...existingRecord,
      entries: existingRecord.entries.filter((e) => e.id !== entryId),
    },
  };
}

export function restoreRemovedFieldArchiveEntry(
  save: PlayerSaveData,
  entry: FieldArchiveEntry
): PlayerSaveData {
  const existingRecord = save.fieldArchive ?? createEmptyFieldArchive();
  if (existingRecord.entries.some((e) => e.id === entry.id)) return save;
  const nextEntries = [...existingRecord.entries, entry]
    .sort((a, b) => b.addedAt - a.addedAt)
    .slice(0, MAX_ARCHIVE_ENTRIES);
  return {
    ...save,
    fieldArchive: {
      ...existingRecord,
      entries: nextEntries,
    },
  };
}

export function updateFieldArchivePersonalNote(
  save: PlayerSaveData,
  entryId: string,
  personalNote: string
): PlayerSaveData {
  const existingRecord = save.fieldArchive;
  if (!existingRecord) return save;
  const clean = personalNote.trim().slice(0, 240);
  return {
    ...save,
    fieldArchive: {
      ...existingRecord,
      entries: existingRecord.entries.map((e) =>
        e.id === entryId ? { ...e, personalNote: clean || undefined } : e
      ),
    },
  };
}

export function applyFieldArchiveEnrichment(
  save: PlayerSaveData,
  entryId: string,
  enrichment: FieldArchiveGeminiEnrichment
): PlayerSaveData {
  const existingRecord = save.fieldArchive;
  if (!existingRecord) return save;
  return {
    ...save,
    fieldArchive: {
      ...existingRecord,
      entries: existingRecord.entries.map((e) => {
        if (e.id !== entryId) return e;
        const cleanReading = katakanaToHiragana(enrichment.reading.trim() || e.reading);
        return {
          ...e,
          reading: cleanReading,
          romaji: kanaToRomaji(cleanReading).trim(),
          meaning: enrichment.meaning.trim() || e.meaning,
          register: enrichment.register ?? e.register,
          usageNote: enrichment.nuanceNote.trim() || e.usageNote,
          kanjiInsight: enrichment.kanjiInsight.trim() || e.kanjiInsight,
          exampleSentenceJp: enrichment.exampleSentenceJp.trim() || e.exampleSentenceJp,
          exampleSentenceEn: enrichment.exampleSentenceEn.trim() || e.exampleSentenceEn,
          geminiEnriched: true,
        };
      }),
    },
  };
}

export function setFieldArchiveRetentionTarget(
  save: PlayerSaveData,
  target: RetentionTarget
): PlayerSaveData {
  const existing = save.fieldArchive ?? createEmptyFieldArchive();
  return {
    ...save,
    fieldArchive: {
      ...existing,
      desiredRetention: clampRetentionTarget(target),
    },
  };
}

/**
 * 1-Tap Harvest helper: saves a real-world word tapped inside Living Japanese Immersion Feed
 * directly into Field Archive with verified offline reading, meaning, context & source provenance.
 */
export function harvestWordIntoFieldArchive(
  save: PlayerSaveData,
  params: {
    surface: string;
    reading?: string;
    meaning?: string;
    sourceSentence?: string;
    sourceSentenceEn?: string;
    channel?: 'x' | 'line' | 'news' | 'anime';
    personalNote?: string;
  },
  now = Date.now()
): PlayerSaveData {
  const cleanSurface = normalizeFieldArchiveId(params.surface);
  if (!cleanSurface) return save;
  const sourceTag: FieldArchiveSourceTag =
    params.channel === 'x'
      ? 'X / Social'
      : params.channel === 'news'
        ? 'NHK / News'
        : params.channel === 'anime'
          ? 'Anime / Drama'
          : params.channel === 'line'
            ? 'Conversation'
            : 'Custom';

  const candidates = extractFieldArchiveCandidates(cleanSurface, save);
  const base = candidates[0];
  const inspected = inspectJapaneseWord(cleanSurface, params.reading || base?.reading, save);
  const reading = katakanaToHiragana((params.reading || base?.reading || inspected.reading || cleanSurface).trim());
  const meaning = (params.meaning || base?.meaning || inspected.meaning || cleanSurface).trim();

  return addFieldArchiveEntries(
    save,
    [
      {
        surface: cleanSurface,
        reading,
        meaning,
        register:
          base?.register ??
          (params.channel === 'news'
            ? 'news'
            : params.channel === 'x' || params.channel === 'anime'
              ? 'social'
              : 'daily'),
        sourceTag,
        sourceSentence: params.sourceSentence?.trim() || base?.sourceSentence,
        usageNote:
          base?.usageNote ??
          `Harvested from Living Japanese ${sourceTag}. ${inspected.airiNote}`,
        kanjiInsight:
          base?.kanjiInsight ?? buildKanjiBridgeInsight(cleanSurface, meaning, inspected.kanjiDetails),
        exampleSentenceJp: params.sourceSentence?.trim() || base?.exampleSentenceJp || `「${cleanSurface}」を実際の文で使う。`,
        exampleSentenceEn:
          params.sourceSentenceEn?.trim() ||
          base?.exampleSentenceEn ||
          `Collected from Living Immersion featuring 「${cleanSurface}」 ("${meaning}").`,
        personalNote: params.personalNote,
      },
    ],
    now
  );
}

/**
 * Single source of truth for Field Archive FSRS-4.5 interval computation.
 * Uses true power-law retrievability R(t,S) = 1/(1 + t/(9S)) and anti-cramming short-term bounds.
 */
export function computeFieldNextSrs(
  prevSrs: FieldArchiveSrs,
  rating: FieldArchiveRating,
  now = Date.now(),
  desiredRetention: number = 0.9
): FieldArchiveSrs {
  return stepFsrs45(prevSrs, rating, now, desiredRetention).next;
}

export function previewFieldArchiveIntervals(
  srs: FieldArchiveSrs,
  now = Date.now(),
  desiredRetention: number = 0.9
): Record<FieldArchiveRating, string> {
  return {
    again: '10m',
    hard: formatFsrsIntervalLabel(stepFsrs45(srs, 'hard', now, desiredRetention).intervalDays),
    good: formatFsrsIntervalLabel(stepFsrs45(srs, 'good', now, desiredRetention).intervalDays),
    easy: formatFsrsIntervalLabel(stepFsrs45(srs, 'easy', now, desiredRetention).intervalDays),
  };
}

export function getFieldArchiveRetentionForecast(
  save: PlayerSaveData,
  now = Date.now()
): FsrsForecastDay[] {
  return computeRetentionForecast(save.fieldArchive?.entries ?? [], now, 7);
}

export function getFieldEntryRetrievabilityPct(
  entry: FieldArchiveEntry,
  now = Date.now()
): number {
  if (entry.srs.state === 'new' || entry.srs.lastReviewedAt <= 0) return 100;
  const elapsedDays = Math.max(0, (now - entry.srs.lastReviewedAt) / DAY_MS);
  return Math.round(fsrsRetrievability(elapsedDays, entry.srs.stabilityDays) * 100);
}

export function formatFieldDueLabel(entry: FieldArchiveEntry, now = Date.now()): string {
  if (entry.srs.state === 'new') return 'New · Ready';
  const diff = entry.srs.dueAt - now;
  if (diff <= 0) return 'Due Now';
  if (diff < HOUR_MS) return `In ${Math.max(1, Math.round(diff / MINUTE_MS))}m`;
  if (diff < DAY_MS) return `In ${Math.max(1, Math.round(diff / HOUR_MS))}h`;
  return `In ${Math.max(1, Math.round(diff / DAY_MS))}d`;
}

function appendFieldViterbiObs(
  prev: KanjiProgress,
  obs: CognitiveObservation
): NonNullable<KanjiProgress['viterbiHistory']> {
  const existing = Array.isArray(prev.viterbiHistory) ? prev.viterbiHistory : [];
  if (existing.length < MAX_VITERBI_HISTORY) return [...existing, obs];
  const { checkpoint } = decodeKanjiViterbi([existing[0]], { nowMs: existing[0].timestamp });
  return [{ ...existing[1], boundary: checkpoint }, ...existing.slice(2), obs];
}

export interface FieldArchiveObjectiveAttempt {
  /** True only when learner answered correctly on first attempt without revealing/hints. */
  readingPassedFirstTry?: boolean;
  contextPassedFirstTry?: boolean;
  /** True when learner clicked Peek / Reveal before submitting an objective answer. */
  revealedBeforeAnswer?: boolean;
  /** True when learner saw an incorrect attempt or hint during this card. */
  hadMistakeBeforeRating?: boolean;
  /** True when learner skipped testing and only picked a subjective FSRS rating. */
  selfRatedOnly?: boolean;
  typedInput?: boolean;
}

function canonicalFieldArchiveContextId(target: FieldArchiveEntry): string {
  const normSentence = (target.exampleSentenceJp || target.sourceSentence || '')
    .replace(/\s+/g, '')
    .trim()
    .slice(0, 48);
  const normSurface = (target.surface || '').replace(/\s+/g, '').trim();
  const normReading = katakanaToHiragana((target.reading || '').replace(/\s+/g, '').trim());
  return `fa:${normSurface}|${normReading}|${normSentence}`;
}

/**
 * Records an FSRS-4.5 review for a Field Archive word AND syncs two-way with:
 *  - Kurogane Mastery XP + daily streak (anti-farming gated: XP only when due or after 10m cooldown!)
 *  - Per-kanji Viterbi HMM + FSRS context clock + Aura 3.0 ONLY for kanji already in `save.progress`
 *    (strictly separates subjective FSRS ratings from objective mastery evidence: self-rated /
 *     revealed reviews schedule FSRS honestly without inflating independent Auras!)
 */
export function recordFieldArchiveReview(
  save: PlayerSaveData,
  entryId: string,
  rating: FieldArchiveRating,
  elapsedMs = 4500,
  now = Date.now(),
  objective?: FieldArchiveObjectiveAttempt
): PlayerSaveData {
  const existingRecord = save.fieldArchive;
  if (!existingRecord) return save;
  const target = existingRecord.entries.find((e) => e.id === entryId);
  if (!target) return save;

  const prevSrs = target.srs;
  const desiredRetention = clampRetentionTarget(existingRecord.desiredRetention);
  const isPass = rating !== 'again';
  const isDueForCredit =
    prevSrs.state === 'new' ||
    prevSrs.dueAt <= now ||
    (prevSrs.lastReviewedAt > 0 && now - prevSrs.lastReviewedAt >= DAY_MS);
  const outsideSpamWindow =
    prevSrs.lastReviewedAt === 0 || now - prevSrs.lastReviewedAt >= MIN_XP_COOLDOWN_MS;
  const grantCredit = isDueForCredit || (rating === 'again' && outsideSpamWindow);

  // Separate objective test evidence from subjective FSRS self-rating (§H)
  const revealed = Boolean(objective?.revealedBeforeAnswer);
  const hadMistake = Boolean(objective?.hadMistakeBeforeRating);
  const passedObjectiveReading = Boolean(
    objective && objective.readingPassedFirstTry && !revealed && !hadMistake
  );
  const passedObjectiveContext = Boolean(
    objective && objective.contextPassedFirstTry && !revealed && !hadMistake
  );
  const hasObjectivePass = Boolean(
    isPass && !objective?.selfRatedOnly && (passedObjectiveReading || passedObjectiveContext)
  );
  const isAssistedOrSelfOnly = !hasObjectivePass;
  const canonicalCtxId = canonicalFieldArchiveContextId(target);

  const nextSrs = computeFieldNextSrs(prevSrs, rating, now, desiredRetention);

  const updatedEntries = existingRecord.entries.map((e) =>
    e.id === entryId ? { ...e, srs: nextSrs } : e
  );

  // Award Mastery XP & update daily streak ONLY when genuinely due (prevents infinite XP farming!)
  const baseXp = hasObjectivePass
    ? rating === 'easy' ? 12 : rating === 'good' ? 10 : 6
    : rating === 'again' ? 2 : 4;
  const rankMult = getRankXpMultiplier(save);
  const gainedXp = grantCredit ? Math.max(2, Math.round(baseXp * rankMult)) : 0;
  const streak = grantCredit
    ? computeNextDailyStreak(save.lastActiveDate, save.dailyStreak, now)
    : { dailyStreak: save.dailyStreak, activeDate: save.lastActiveDate };

  // Two-way sync ONLY for kanji already introduced in `save.progress` (zero phantom Mode 1 entries!)
  const nextProgress: Record<string, KanjiProgress> = { ...save.progress };
  const clampedElapsed = Math.max(1000, Math.min(35_000, elapsedMs));
  const paceRatio = Number((clampedElapsed / 5200).toFixed(2));
  const isSingleKanjiWord = target.kanjiChars.length === 1;

  if (grantCredit) {
    for (const ch of target.kanjiChars) {
      if (!KANJI_BY_CHAR[ch] || !Object.hasOwn(save.progress, ch)) continue;
      const prevP = nextProgress[ch];
      if (!prevP) continue;

      const prevCtxClock = skillClock(prevP, 'context');
      const baseStab = prevCtxClock?.stability ?? prevP.mode2FsrsStabilityDays ?? 1.0;
      const elapsedDays = prevCtxClock?.tested
        ? Math.max(0, (now - prevCtxClock.tested) / DAY_MS)
        : prevP.lastSeenAt
          ? Math.max(0, (now - prevP.lastSeenAt) / DAY_MS)
          : 0;
      const proposedStab = isPass && hasObjectivePass
        ? Math.min(365, baseStab * (rating === 'easy' ? 1.5 : rating === 'good' ? 1.3 : 1.1) + 0.35)
        : isPass
          ? baseStab
          : Math.max(0.5, baseStab * 0.62);
      const nextCtxStability = Number(
        boundedStability(baseStab, proposedStab, elapsedDays, isPass).toFixed(2)
      );
      const updatedV1 = hasObjectivePass || !isPass
        ? recordClock(prevP, 'context', now, nextCtxStability, isPass)
        : prevP.retrievalV1;

      const obs: CognitiveObservation = {
        timestamp: now,
        mode: 'living',
        responseModality: hasObjectivePass ? 'typed_kana' : 'self_graded_fsrs',
        correct: isPass,
        wrongAttempts: isPass && !hadMistake ? 0 : 1,
        lost: !isPass,
        usedHint: isAssistedOrSelfOnly || rating === 'hard',
        paceRatio,
        choiceCount: 0,
        stabilityDaysSnapshot: nextCtxStability,
      };
      const nextHistory = appendFieldViterbiObs(prevP, obs);

      const baseEv = prevP.aura3
        ? normalizeAura3Evidence(prevP.aura3)
        : ensureBootstrappedAura3(ch, prevP, now);
      const isRepeatCtx = baseEv.context.contextIds.includes(canonicalCtxId);
      const resolvedW = resolveEvidenceQualityWeight({
        mode: 'field_archive',
        isIndependent: hasObjectivePass,
        isAssisted: isAssistedOrSelfOnly,
        isSelfRatedOnly: isAssistedOrSelfOnly,
        isRepeatSameContext: isRepeatCtx,
        isUnfamiliar: target.srs.reps === 0 && !isRepeatCtx,
      });

      const faEv = recordAura3FieldArchiveEvidence(baseEv, {
        timestamp: now,
        clean: hasObjectivePass,
        creditContext: passedObjectiveContext,
        creditReading: passedObjectiveReading && isSingleKanjiWord,
        contextId: canonicalCtxId,
        wordKey: target.surface,
        senseKey: target.meaning,
        readingKey: isSingleKanjiWord ? target.reading : undefined,
        isSentence: Boolean(target.sourceSentence) && passedObjectiveContext,
        isUnfamiliar: target.srs.reps === 0 && !isRepeatCtx && hasObjectivePass,
        elapsedDays,
        evidenceWeight: hasObjectivePass ? resolvedW.weight : 0,
        attemptId: `fa:${entryId}:${now}`,
      });
      const updatedP: KanjiProgress = {
        ...prevP,
        livingVocabIndependent: (prevP.livingVocabIndependent ?? 0) + (hasObjectivePass ? 1 : 0),
        ...(hasObjectivePass && nextCtxStability > (prevP.mode2FsrsStabilityDays ?? 0)
          ? { mode2FsrsStabilityDays: nextCtxStability }
          : {}),
        retrievalV1: updatedV1,
        viterbiHistory: nextHistory,
        aura3: faEv,
      };
      const evaled = evaluateLiveKanjiAura3(ch, updatedP, now);
      updatedP.aura3 = syncAura3PeakTiers(faEv, evaled.tiers, now);
      nextProgress[ch] = updatedP;
    }
  }

  const nextSave: PlayerSaveData = {
    ...save,
    progress: nextProgress,
    totalXp: save.totalXp + gainedXp,
    dailyStreak: streak.dailyStreak,
    lastActiveDate: streak.activeDate,
    fieldArchive: {
      version: 1,
      entries: updatedEntries,
      totalReviews: existingRecord.totalReviews + 1,
      desiredRetention,
    },
  };

  const elapsedDaysPrior =
    prevSrs.lastReviewedAt > 0 ? Math.max(0, (now - prevSrs.lastReviewedAt) / DAY_MS) : undefined;
  const priorR =
    typeof elapsedDaysPrior === 'number'
      ? Number(fsrsRetrievability(elapsedDaysPrior, prevSrs.stabilityDays).toFixed(4))
      : undefined;
  const engaged = computeEngagedActiveMs({
    rawElapsedMs: clampedElapsed,
    modality: 'self_graded_fsrs',
  });
  const isDelayed = typeof elapsedDaysPrior === 'number' && elapsedDaysPrior >= 0.75;

  return attachLedgerDrafts(nextSave, {
    sessionId: `fa_${Math.floor(now / 1_800_000)}`,
    attemptIndexInSession: 1,
    attemptNumberOnItem: prevSrs.reps + prevSrs.lapses + 1,
    ts: now,
    arena: 'field_archive',
    contentRevision: 1,
    modality: hasObjectivePass ? 'typed_kana' : 'self_graded_fsrs',
    tier: !isPass
      ? 'E2_RECOGNITION'
      : isAssistedOrSelfOnly
        ? revealed
          ? 'E0_EXPOSURE'
          : 'E1_SCAFFOLDED'
        : isDelayed
          ? 'E4_DELAYED_RECALL'
          : 'E2_RECOGNITION',
    outcome: !isPass
      ? 'failed'
      : isAssistedOrSelfOnly
        ? revealed
          ? 'exposed'
          : 'assisted'
        : hadMistake || prevSrs.lapses > 0
          ? 'recovered'
          : 'clean',
    fsrsRating: rating,
    wrongAttempts: isPass && !hadMistake ? 0 : 1,
    aidsUsed: [
      ...(rating === 'hard' ? ['hesitation_hard'] : []),
      ...(revealed ? ['revealed_before_answer'] : []),
      ...(isAssistedOrSelfOnly && !revealed ? ['self_rated_only'] : []),
    ],
    primaryUri: fieldArchiveUri(target.id),
    skillUris: [fieldArchiveUri(target.id), ...target.kanjiChars.map((ch) => kanjiUri(ch))],
    facets: [
      {
        facet: 'vocabulary',
        uri: fieldArchiveUri(target.id),
        elapsedDaysSinceLastTest: elapsedDaysPrior,
        priorPredictedR: priorR,
        stabilityBefore: prevSrs.stabilityDays,
        stabilityAfter: nextSrs.stabilityDays,
      },
      ...(isDelayed
        ? [
            {
              facet: 'retention' as const,
              uri: fieldArchiveUri(target.id),
              elapsedDaysSinceLastTest: elapsedDaysPrior,
              priorPredictedR: priorR,
              stabilityBefore: prevSrs.stabilityDays,
              stabilityAfter: nextSrs.stabilityDays,
            },
          ]
        : []),
    ],
    activeMs: engaged.activeMs,
    elapsedMs: clampedElapsed,
    parMs: 5200,
    timingProvenance: engaged.timingProvenance,
  });
}

/**
 * Exports Field Archive entries as clean Anki/Yomitan-compatible TSV (`Surface\tReading\tMeaning\tExampleJP\tExampleEN\tNote\tSource`).
 */
export function exportFieldArchiveAsTsv(save: PlayerSaveData): string {
  const entries = save.fieldArchive?.entries ?? [];
  const cleanCell = (s?: string) => (s ?? '').replace(/[\t\r\n]+/g, ' ').trim();
  const header = 'Word\tReading\tMeaning\tExampleJP\tExampleEN\tUsageNote\tMarginNote\tSource';
  const rows = entries.map((e) =>
    [
      cleanCell(e.surface),
      cleanCell(e.reading),
      cleanCell(e.meaning),
      cleanCell(e.exampleSentenceJp),
      cleanCell(e.exampleSentenceEn),
      cleanCell(e.usageNote),
      cleanCell(e.personalNote),
      cleanCell(e.sourceTag),
    ].join('\t')
  );
  return [header, ...rows].join('\n');
}

/**
 * Returns component kanji from active (non-mastered) Field Archive entries so Mode 1's
 * smart scheduler automatically prioritizes the kanji behind the user's real-world reading!
 */
export function getFieldArchiveFocusKanji(save: PlayerSaveData): string[] {
  const entries = save.fieldArchive?.entries ?? [];
  const out = new Set<string>();
  for (const e of entries) {
    if (e.srs.state === 'mastered') continue;
    for (const ch of e.kanjiChars) {
      if (KANJI_BY_CHAR[ch]) out.add(ch);
    }
  }
  return [...out];
}

export function getFieldArchiveStats(save: PlayerSaveData, now = Date.now()): {
  total: number;
  due: number;
  learning: number;
  mastered: number;
  totalReviews: number;
  kanjiBridged: number;
} {
  const entries = save.fieldArchive?.entries ?? [];
  const due = entries.filter((e) => e.srs.state === 'new' || e.srs.dueAt <= now).length;
  const mastered = entries.filter((e) => e.srs.state === 'mastered').length;
  const learning = entries.length - mastered;
  const kanjiSet = new Set<string>();
  for (const e of entries) {
    for (const ch of e.kanjiChars) kanjiSet.add(ch);
  }
  return {
    total: entries.length,
    due,
    learning,
    mastered,
    totalReviews: save.fieldArchive?.totalReviews ?? 0,
    kanjiBridged: kanjiSet.size,
  };
}

/**
 * Builds 3 collision-free meaning distractors for Phase 2 Recall inside Guided Study.
 */
export function buildFieldMeaningChoices(entry: FieldArchiveEntry): string[] {
  const correct = entry.meaning;
  const lowerCorrect = correct.toLowerCase();
  const distractors: string[] = [];
  const used = new Set<string>([lowerCorrect]);

  const curatedPool = Object.values(CURATED_MODERN_ARCHIVE_DB).map((c) => c.meaning);
  const lexPool = ALL_LEXICON_ENTRIES.slice(0, 400).map((l) => l.meaning);
  const kanjiPool = ALL_KANJI.slice(0, 200).map((k) => k.meaning);
  const seed = Array.from(entry.surface).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

  const combined = [...curatedPool, ...lexPool, ...kanjiPool];
  for (let i = 0; i < combined.length && distractors.length < 3; i++) {
    const pick = combined[(seed * 7 + i * 19) % combined.length]?.trim();
    if (!pick) continue;
    const norm = pick.toLowerCase();
    if (used.has(norm) || norm.includes(lowerCorrect) || lowerCorrect.includes(norm)) continue;
    used.add(norm);
    distractors.push(pick);
  }

  const all = [correct, ...distractors];
  // Deterministic shuffle based on surface so options don't jump on re-render
  for (let i = all.length - 1; i > 0; i--) {
    const j = (seed + i * 13) % (i + 1);
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all;
}

/**
 * Returns every curated Field Archive word, reading announcement, and sample sentence
 * so `scripts/bakeVoiSonaUi.ts` pre-bakes them into lossless VoiSona Ui WAV cache.
 */
export function getFieldArchiveCuratedBakeItems(): Array<{
  text: string;
  fallbackText?: string;
  speechKind: 'isolated_vocab' | 'sentence';
}> {
  const out: Array<{
    text: string;
    fallbackText?: string;
    speechKind: 'isolated_vocab' | 'sentence';
  }> = [];
  for (const [surface, entry] of Object.entries(CURATED_MODERN_ARCHIVE_DB)) {
    const reading = entry.reading.trim();
    if (reading) {
      out.push({ text: reading, speechKind: 'isolated_vocab' });
      if (surface !== reading) {
        out.push({
          text: `${surface}。読み方は、${reading}。`,
          fallbackText: `${reading}。読み方は、${reading}。`,
          speechKind: 'sentence',
        });
      }
    }
    if (entry.exampleJp?.trim()) {
      out.push({
        text: entry.exampleJp.trim(),
        fallbackText:
          reading && surface !== reading && entry.exampleJp.includes(surface)
            ? entry.exampleJp.split(surface).join(reading)
            : undefined,
        speechKind: 'sentence',
      });
    }
  }
  for (const preset of FIELD_ARCHIVE_SAMPLE_PRESETS) {
    if (preset.text?.trim()) {
      out.push({ text: preset.text.trim(), speechKind: 'sentence' });
    }
  }
  return out;
}
