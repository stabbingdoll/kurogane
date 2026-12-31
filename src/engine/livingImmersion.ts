/**
 * Phase 4 + Living Japanese 2.0 - "i+1" Real-World Immersion Calibration,
 * Multi-Question JP-First Comprehension & Conversation Transfer Engine.
 *
 * Pure TypeScript: zero CSS/DOM imports.
 */

import { KANJI_BY_CHAR } from '../data/kanjiCatalog';
import { ALL_IMMERSION_ENCOUNTERS } from '../data/livingImmersionAcademy';
import {
  type ImmersionChannel,
  type ImmersionSnippet,
} from '../data/livingImmersionData';
import type { PlayerSaveData } from '../types/kanji';
import type {
  ImmersionEncounter,
  ImmersionGenre,
  ImmersionLearningBand,
  ImmersionModalityFocus,
  ImmersionQuestion,
  ImmersionQuestionKind,
  ImmersionTransferTask,
} from '../types/livingImmersion';
import { katakanaToHiragana } from '../utils/japanese';
import { indexChars, wordBank, type Word } from './livingIndex';

export type ImmersionFitBand = 'sweet_spot' | 'comfort' | 'stretch';

export const IMMERSION_LEARNING_BANDS: readonly ImmersionLearningBand[] = [
  'Foundation',
  'Daily independence',
  'Social fluency',
  'Media independence',
  'Advanced nuance',
] as const;

export const IMMERSION_QUESTION_KIND_META: Record<
  ImmersionQuestionKind,
  { label: string; jpLabel: string }
> = {
  main_idea: { label: 'Main Idea', jpLabel: '主旨' },
  detail: { label: 'Detail', jpLabel: '詳細' },
  inference: { label: 'Inference', jpLabel: '推論' },
  speaker_intent: { label: 'Speaker Intent', jpLabel: '意図' },
  referent: { label: 'Referent', jpLabel: '指示語' },
  register: { label: 'Register', jpLabel: '文体' },
  implication: { label: 'Implication', jpLabel: '含意' },
  reason_result: { label: 'Cause & Result', jpLabel: '理由' },
  paraphrase: { label: 'Paraphrase', jpLabel: '言い換え' },
  response: { label: 'Response', jpLabel: '返答' },
};

export interface ImmersionCalibration {
  snippet: ImmersionSnippet;
  encounter?: ImmersionEncounter;
  allKanji: string[];
  knownKanji: string[];
  newTargetKanji: string[];
  focusMatches: string[];
  knownPct: number;
  fitBand: ImmersionFitBand;
  fitLabel: string;
  /** Higher score = closer to ideal Krashen i+1 comprehensible input (65-92% known + 1-4 new targets) */
  iPlusOneScore: number;
  completed: boolean;
  independent: boolean;
  questionsCleared?: number;
  questionsTotal?: number;
  transferCleared?: boolean;
}

export interface ImmersionToken {
  text: string;
  word?: Word;
  isHighlight?: boolean;
  hasNewKanji?: boolean;
}

// Fast lookup by surface spelling -> best Word entry (prefers curated usage, then shortest reading)
const wordBySurface = new Map<string, Word>();
for (const w of wordBank.values()) {
  const prev = wordBySurface.get(w.word);
  if (!prev || (w.usage && !prev.usage)) {
    wordBySurface.set(w.word, w);
  }
}

export function lookupImmersionWord(surface: string): Word | undefined {
  return wordBySurface.get(surface.trim());
}

export function isKanjiFamiliarToLearner(save: PlayerSaveData, ch: string): boolean {
  const p = save.progress[ch];
  if (!p) return false;
  // Strictly active recall evidence only (zero passive seenCount / legacy Mode 2!)
  return Boolean(
    p.mastered ||
      (p.correctCount ?? 0) >= 1 ||
      (p.readingCorrectCount ?? 0) >= 1 ||
      (p.writingCleanSolves ?? 0) >= 1 ||
      (p.masteredMeanings?.length ?? 0) > 0 ||
      (p.masteredReadings?.length ?? 0) > 0
  );
}

export interface LearnerImmersionReadiness {
  readyForImmersion: boolean;
  activeKanjiCount: number;
  learnedWordCount: number;
  grammarMasteredCount: number;
  completedRoutesCount: number;
  recommendedBand: ImmersionLearningBand;
  recommendedEncounterId?: string;
  recommendedEncounterTitle?: string;
  reason: string;
}

/**
 * Evaluates whether the learner is genuinely ready for i+1 Immersion daily commissions
 * using active kanji recall, learned vocabulary, mastered grammar, and route history
 * across all 122 encounters (never passive exposure or deprecated Mode 2).
 */
export function evaluateLearnerImmersionReadiness(
  save: PlayerSaveData
): LearnerImmersionReadiness {
  let activeKanjiCount = 0;
  for (const ch of Object.keys(save.progress ?? {})) {
    if (isKanjiFamiliarToLearner(save, ch)) activeKanjiCount += 1;
  }
  const learnedWordCount = Object.values(save.living?.learnedWords ?? {}).filter(Boolean).length;
  const completedRoutesCount = Object.entries(save.living?.items ?? {}).filter(
    ([id, item]) => id.endsWith('/transfer') && item.lastIndependent > 0
  ).length;
  const grammarMasteredCount =
    Object.keys(save.living?.grammar?.quizzes ?? {}).length +
    Object.keys(save.living?.grammar?.puzzles ?? {}).length +
    (save.living?.grammar?.conjugation?.cleanItemIds?.length ?? 0);

  const readyForImmersion =
    (activeKanjiCount >= 12 && (learnedWordCount >= 6 || completedRoutesCount >= 2 || grammarMasteredCount >= 2)) ||
    completedRoutesCount >= 3 ||
    learnedWordCount >= 15;

  const recommendedBand: ImmersionLearningBand =
    activeKanjiCount >= 150 && completedRoutesCount >= 12
      ? 'Media independence'
      : activeKanjiCount >= 60 && completedRoutesCount >= 6
        ? 'Social fluency'
        : activeKanjiCount >= 25 && completedRoutesCount >= 3
          ? 'Daily independence'
          : 'Foundation';

  const candidates = getCalibratedImmersionFeed(save, {
    band: recommendedBand,
    sort: 'unread',
  });
  const pick =
    candidates.find((c) => !c.completed && c.knownPct >= 45) ??
    candidates.find((c) => !c.completed) ??
    getCalibratedImmersionFeed(save, { sort: 'i_plus_one' })[0];

  const reason = readyForImmersion
    ? `${activeKanjiCount} active kanji · ${learnedWordCount} learned words · ${completedRoutesCount} routes`
    : `Early foundation (${activeKanjiCount}/12 active kanji, ${learnedWordCount}/6 words): build Contextual Vocabulary before daily i+1 immersion`;

  return {
    readyForImmersion,
    activeKanjiCount,
    learnedWordCount,
    grammarMasteredCount,
    completedRoutesCount,
    recommendedBand,
    recommendedEncounterId: pick?.snippet.id,
    recommendedEncounterTitle: pick?.snippet.title,
    reason,
  };
}

function defaultBandForSnippet(snippet: ImmersionSnippet): ImmersionLearningBand {
  if (snippet.tier === 'Foundation') return 'Foundation';
  if (snippet.tier === 'Everyday') {
    return snippet.lines.length >= 3 ? 'Social fluency' : 'Daily independence';
  }
  return snippet.lines.length >= 4 ? 'Advanced nuance' : 'Media independence';
}

function defaultGenreForChannel(channel: ImmersionChannel): ImmersionGenre {
  if (channel === 'x') return 'social';
  if (channel === 'line') return 'chat';
  if (channel === 'news') return 'article';
  return 'game_scene';
}

function isImmersionEncounter(item: ImmersionSnippet | ImmersionEncounter): item is ImmersionEncounter {
  return Array.isArray((item as ImmersionEncounter).questions) && typeof (item as ImmersionEncounter).band === 'string';
}

export function toImmersionEncounter(snippet: ImmersionSnippet | ImmersionEncounter): ImmersionEncounter {
  if (isImmersionEncounter(snippet)) return snippet;
  const fallbackQuestion: ImmersionQuestion = {
    id: `${snippet.id}_q1`,
    kind: 'main_idea',
    promptJp: snippet.question.prompt,
    promptEn: snippet.question.prompt,
    format: 'mcq_jp',
    optionsJp: snippet.question.options,
    optionsEn: snippet.question.options,
    correctIndex: snippet.question.correctIndex,
    explanationJp: snippet.question.explanation,
    explanationEn: snippet.question.explanation,
    evidenceQuoteJp: snippet.lines[0]?.jp,
    assessedWords: snippet.highlights.slice(0, 4),
  };
  return {
    ...snippet,
    band: defaultBandForSnippet(snippet),
    modalityFocus: 'reading',
    genre: defaultGenreForChannel(snippet.channel),
    questions: [fallbackQuestion],
    isLongForm: snippet.lines.map((l) => l.jp).join('').length >= 180,
  };
}

function getOptionalQuestionStats(
  save: PlayerSaveData,
  encounter: ImmersionEncounter
): { cleared: number; total: number; transferCleared: boolean } {
  const livingAny = save.living as {
    immersionQuestions?: Record<string, { cleanPasses?: number }>;
    immersionTransfers?: Record<string, { cleanPasses?: number }>;
  } | undefined;
  const qMap = livingAny?.immersionQuestions;
  const tMap = livingAny?.immersionTransfers;

  const total = encounter.questions.length;
  let cleared = 0;
  if (qMap) {
    for (const q of encounter.questions) {
      const k1 = `${encounter.id}/${q.id}`;
      const k2 = q.id;
      if ((qMap[k1]?.cleanPasses ?? 0) > 0 || (qMap[k2]?.cleanPasses ?? 0) > 0) {
        cleared += 1;
      }
    }
  }
  const transferCleared = Boolean(
    encounter.conversationTransfer &&
      tMap &&
      ((tMap[`${encounter.id}/${encounter.conversationTransfer.id}`]?.cleanPasses ?? 0) > 0 ||
        (tMap[encounter.conversationTransfer.id]?.cleanPasses ?? 0) > 0)
  );
  return { cleared, total, transferCleared };
}

/**
 * Evaluates a single immersion snippet or upgraded encounter against the learner's live kanji inventory.
 */
export function calibrateSnippetForPlayer(
  snippetOrEncounter: ImmersionSnippet | ImmersionEncounter,
  save: PlayerSaveData
): ImmersionCalibration {
  const encounter = toImmersionEncounter(snippetOrEncounter);
  const fullJp = encounter.lines.map((l) => l.jp).join('');
  const allKanji = indexChars(fullJp);
  const focusSet = new Set(save.living?.focus ?? []);
  const knownKanji: string[] = [];
  const newTargetKanji: string[] = [];
  const focusMatches: string[] = [];

  for (const ch of allKanji) {
    if (focusSet.has(ch)) focusMatches.push(ch);
    if (isKanjiFamiliarToLearner(save, ch)) knownKanji.push(ch);
    else newTargetKanji.push(ch);
  }

  const total = allKanji.length;
  const knownPct = total > 0 ? Math.round((knownKanji.length / total) * 100) : 100;
  const newCount = newTargetKanji.length;

  let fitBand: ImmersionFitBand = 'stretch';
  let fitLabel = 'Challenge Read';
  if (newCount === 0) {
    fitBand = 'comfort';
    fitLabel = 'Fluency Review · 100% Known';
  } else if ((knownPct >= 55 && newCount <= 6) || newCount <= 3) {
    fitBand = 'sweet_spot';
    fitLabel = `i+1 Sweet Spot · +${newCount} new`;
  } else {
    fitBand = 'stretch';
    fitLabel = `Stretch Read · +${newCount} new`;
  }

  const itemState = save.living?.items[`${encounter.id}/immersion`];
  const { cleared: questionsCleared, total: questionsTotal, transferCleared } =
    getOptionalQuestionStats(save, encounter);
  const completed = Boolean(itemState?.complete || (questionsTotal > 0 && questionsCleared >= questionsTotal));
  const independent = Boolean(itemState?.lastIndependent);

  const distFromIdeal = Math.abs(knownPct - 78);
  const sweetBonus = fitBand === 'sweet_spot' ? 35 : fitBand === 'comfort' ? 14 : 0;
  const focusBonus = Math.min(20, focusMatches.length * 8);
  const unreadBonus = completed ? -18 : 12;
  const tierNudge =
    knownPct < 35 && encounter.tier === 'Foundation'
      ? 18
      : knownPct >= 75 && encounter.tier === 'Native'
        ? 10
        : 0;
  const iPlusOneScore = Math.round(
    100 - distFromIdeal * 0.7 + sweetBonus + focusBonus + unreadBonus + tierNudge
  );

  return {
    snippet: snippetOrEncounter,
    encounter,
    allKanji,
    knownKanji,
    newTargetKanji,
    focusMatches,
    knownPct,
    fitBand,
    fitLabel,
    iPlusOneScore,
    completed,
    independent,
    questionsCleared,
    questionsTotal,
    transferCleared,
  };
}

export type ImmersionSortMode = 'i_plus_one' | 'unread' | 'tier';
export type ImmersionFocusFilter = ImmersionModalityFocus | 'all' | 'long_form' | 'transfer';

const TIER_ORDER = { Foundation: 0, Everyday: 1, Native: 2 } as const;
const BAND_ORDER: Record<ImmersionLearningBand, number> = {
  Foundation: 0,
  'Daily independence': 1,
  'Social fluency': 2,
  'Media independence': 3,
  'Advanced nuance': 4,
};

export function getCalibratedImmersionFeed(
  save: PlayerSaveData,
  opts?: {
    channel?: ImmersionChannel | 'all';
    band?: ImmersionLearningBand | 'all';
    focus?: ImmersionFocusFilter;
    genre?: ImmersionGenre | 'all';
    sort?: ImmersionSortMode;
    query?: string;
    encounters?: readonly (ImmersionSnippet | ImmersionEncounter)[];
  }
): ImmersionCalibration[] {
  const channel = opts?.channel ?? 'all';
  const band = opts?.band ?? 'all';
  const focus = opts?.focus ?? 'all';
  const genre = opts?.genre ?? 'all';
  const sort = opts?.sort ?? 'i_plus_one';
  const q = (opts?.query ?? '').trim().toLowerCase();
  const source: readonly (ImmersionSnippet | ImmersionEncounter)[] =
    opts?.encounters && opts.encounters.length > 0 ? opts.encounters : ALL_IMMERSION_ENCOUNTERS;

  let list = source
    .map((item) => calibrateSnippetForPlayer(item, save))
    .filter((cal) => {
      const enc = cal.encounter!;
      if (channel !== 'all' && enc.channel !== channel) return false;
      if (band !== 'all' && enc.band !== band) return false;
      if (genre !== 'all' && enc.genre !== genre) return false;
      if (focus === 'long_form' && !enc.isLongForm) return false;
      if (focus === 'transfer' && !enc.conversationTransfer) return false;
      if (
        (focus === 'reading' || focus === 'listening' || focus === 'dialogue_transfer') &&
        enc.modalityFocus !== focus
      ) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        enc.title,
        enc.titleJp ?? '',
        enc.author,
        enc.metaTag,
        enc.band,
        enc.genre,
        ...(enc.hashtags ?? []),
        ...enc.highlights,
        ...enc.lines.flatMap((l) => [l.jp, l.reading, l.en]),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

  if (sort === 'i_plus_one') {
    list = list.sort((a, b) => b.iPlusOneScore - a.iPlusOneScore || b.knownPct - a.knownPct);
  } else if (sort === 'unread') {
    list = list.sort(
      (a, b) => Number(a.completed) - Number(b.completed) || b.iPlusOneScore - a.iPlusOneScore
    );
  } else {
    list = list.sort(
      (a, b) =>
        BAND_ORDER[a.encounter!.band] - BAND_ORDER[b.encounter!.band] ||
        TIER_ORDER[a.snippet.tier] - TIER_ORDER[b.snippet.tier] ||
        b.iPlusOneScore - a.iPlusOneScore
    );
  }
  return list;
}

/**
 * Splits a Japanese sentence into interactive highlight word chips and plain text spans.
 * Prefers longest highlight match first so compounds like 外国人観光客 stay atomic.
 */
export function tokenizeImmersionLine(
  jp: string,
  highlights: string[],
  newTargetSet: Set<string>
): ImmersionToken[] {
  const ordered = [...new Set(highlights.filter(Boolean))].sort((a, b) => b.length - a.length);
  const tokens: ImmersionToken[] = [];
  let cursor = 0;

  while (cursor < jp.length) {
    const slice = jp.slice(cursor);
    const matchedHighlight = ordered.find((h) => slice.startsWith(h));
    if (matchedHighlight) {
      const w = lookupImmersionWord(matchedHighlight);
      const chars = indexChars(matchedHighlight);
      tokens.push({
        text: matchedHighlight,
        word: w,
        isHighlight: true,
        hasNewKanji: chars.some((c) => newTargetSet.has(c)),
      });
      cursor += matchedHighlight.length;
      continue;
    }

    let nextIdx = jp.length;
    for (const h of ordered) {
      const found = jp.indexOf(h, cursor + 1);
      if (found !== -1 && found < nextIdx) nextIdx = found;
    }
    const plain = jp.slice(cursor, nextIdx);
    tokens.push({
      text: plain,
      hasNewKanji: [...plain].some((c) => Boolean(KANJI_BY_CHAR[c]) && newTargetSet.has(c)),
    });
    cursor = nextIdx;
  }

  return tokens;
}

// =============================================================================
// OFFLINE JAPANESE NORMALIZATION & TYPED COMPREHENSION / TRANSFER GRADERS
// Zero Gemini calls required.
// =============================================================================

const KANJI_DIGIT_MAP: Record<string, number> = {
  零: 0,
  〇: 0,
  一: 1,
  二: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
};

function kanjiNumberToInt(raw: string): number | null {
  if (/^\d+$/.test(raw)) return Number(raw);
  let total = 0;
  let current = 0;
  for (const ch of raw) {
    if (ch in KANJI_DIGIT_MAP) {
      current = KANJI_DIGIT_MAP[ch];
    } else if (ch === '十') {
      total += (current || 1) * 10;
      current = 0;
    } else if (ch === '百') {
      total += (current || 1) * 100;
      current = 0;
    } else if (ch === '千') {
      total += (current || 1) * 1000;
      current = 0;
    } else {
      return null;
    }
  }
  return total + current;
}

function normalizeKanjiNumeralsWithUnits(s: string): string {
  // Convert kanji numbers only when attached to time/counter/date units
  return s
    .replace(/([〇零一二三四五六七八九十百千]+)(時|分|冊|階|人|枚|個|回|番|円|年)/g, (_, num: string, unit: string) => {
      const n = kanjiNumberToInt(num);
      return n !== null ? `${n}${unit}` : `${num}${unit}`;
    })
    .replace(/([一二三四五六七八九十]+)(日)(前|後|間|まで|に|で|です|$)/g, (_, num: string, d: string, tail: string) => {
      const n = kanjiNumberToInt(num);
      return n !== null ? `${n}${d}${tail}` : `${num}${d}${tail}`;
    });
}

export function normalizeJapaneseForMatch(raw: string): string {
  const nfkc = raw.normalize('NFKC');
  const hira = katakanaToHiragana(nfkc);
  const numNorm = normalizeKanjiNumeralsWithUnits(hira);
  return numNorm
    .replace(/[\s　。、，．.,!?！？「」『』（）()・:：;；"'’”〜～ー\-_]/g, '')
    .toLowerCase();
}

interface ParsedClauses {
  fullNorm: string;
  assertedNorm: string;
  negatedTerms: string[];
  hasContrastCorrection: boolean;
}

const CONTRAST_SPLIT_RX =
  /(.+?)(ではなくて|ではなく|じゃなくって|じゃなくて|じゃなく|ではない|じゃない|じゃありません|ではありません|とは違って|とはちがって|とは異なり|とはことなり|の代わりに|のかわりに)(.*)/;

function parseAssertedClauses(raw: string): ParsedClauses {
  const nfkc = raw.normalize('NFKC');
  const hira = katakanaToHiragana(nfkc);
  const numNorm = normalizeKanjiNumeralsWithUnits(hira);
  const clauses = numNorm
    .split(/[。！？!?\n]+/)
    .map((c) => c.trim())
    .filter(Boolean);

  const assertedParts: string[] = [];
  const negatedTerms: string[] = [];
  let hasContrastCorrection = false;

  for (const clause of clauses) {
    const cleanClause = clause.replace(/[\s　、，．.,「」『』（）()・:：;；"'’”〜～ー\-_]/g, '');
    if (!cleanClause) continue;
    const m = cleanClause.match(CONTRAST_SPLIT_RX);
    if (m) {
      hasContrastCorrection = true;
      const rejected = m[1].trim();
      const tail = m[3].replace(/^(です|だ|ですけど|だけど|けど|が|から)/, '').trim();
      if (rejected) negatedTerms.push(rejected);
      // Handle nested contrast inside tail (rare, e.g. XではなくYでもなくZ)
      const m2 = tail.match(CONTRAST_SPLIT_RX);
      if (m2) {
        if (m2[1]) negatedTerms.push(m2[1].trim());
        const t2 = m2[3].trim();
        if (t2) assertedParts.push(t2);
      } else if (tail && !/^(です|だ|よ|ね|か|ます|でした|だった)$/.test(tail)) {
        assertedParts.push(tail);
      }
    } else {
      assertedParts.push(cleanClause);
    }
  }

  const fullNorm = normalizeJapaneseForMatch(raw);
  const assertedNorm = assertedParts.join('').toLowerCase();
  return {
    fullNorm,
    assertedNorm,
    negatedTerms: negatedTerms.map((t) => t.toLowerCase()),
    hasContrastCorrection,
  };
}

/** Mutually exclusive concept clusters used to catch factual/temporal/directional contradictions. */
const SEMANTIC_CONFLICT_GROUPS: readonly (readonly (readonly string[])[])[] = [
  // Relative days
  [
    ['今日', 'きょう', '本日', 'ほんじつ', '今日中'],
    ['明日', 'あした', 'あす', 'みょうにち'],
    ['昨日', 'きのう', 'さくじつ'],
    ['明後日', 'あさって'],
    ['一昨日', 'おととい'],
  ],
  // Relative weeks
  [
    ['今週', 'こんしゅう'],
    ['来週', 'らいしゅう'],
    ['先週', 'せんしゅう'],
    ['再来週', 'さらいしゅう'],
  ],
  // Relative months
  [
    ['今月', 'こんげつ'],
    ['来月', 'らいげつ'],
    ['先月', 'せんげつ'],
    ['再来月', 'さらいげつ'],
  ],
  // Relative years
  [
    ['今年', 'ことし'],
    ['来年', 'らいねん'],
    ['去年', 'きょねん', '昨年', 'さくねん'],
  ],
  // Days of week
  [
    ['月曜', 'げつよう'],
    ['火曜', 'かよう'],
    ['水曜', 'すいよう'],
    ['木曜', 'もくよう'],
    ['金曜', 'きんよう'],
    ['土曜', 'どよう'],
    ['日曜', 'にちよう'],
  ],
  // AM / PM
  [
    ['午前', 'ごぜん'],
    ['午後', 'ごご'],
  ],
  // Time of day
  [
    ['朝', 'あさ', '明朝', 'みょうちょう', '朝方'],
    ['昼', 'ひる', '正午', 'しょうご'],
    ['夕方', 'ゆうがた'],
    ['夜', 'よる', '今夜', 'こんや'],
    ['明け方', 'あけがた'],
  ],
  // Station exits / compass exits
  [
    ['東口', 'ひがしぐち'],
    ['西口', 'にしぐち'],
    ['南口', 'みなみぐち'],
    ['北口', 'きたぐち'],
  ],
];

const UNIT_CONFLICT_RX = /(\d+)(時|冊|階|日前|日後|円)/g;

const BENIGN_NEGATIVE_IDIOMS_RX =
  /問題ない|問題ありません|大丈夫|気にしないで|気にしすぎない|気にしすぎず|油断しない|油断せず|無理しないで|無理せず|心配ない|心配しないで|遠慮なく|開かないで|開かず|構いません|かまいません|遅れない|忘れない|焦らない|慌てない|無駄にしない|悪くない|嫌じゃない|行かないと|しないと|買わないと/g;

function neutralizeBenignNegatives(s: string): string {
  return s.replace(BENIGN_NEGATIVE_IDIOMS_RX, '【ok】');
}

function findMatchedClusters(text: string, group: readonly (readonly string[])[]): Set<number> {
  const hits = new Set<number>();
  for (let i = 0; i < group.length; i++) {
    if (group[i].some((term) => text.includes(term.toLowerCase()))) {
      hits.add(i);
    }
  }
  return hits;
}

function detectSemanticContradiction(
  expectedTexts: string[],
  parsed: ParsedClauses
): { contradicted: boolean; reasonJp?: string; reasonEn?: string } {
  const expNorm = expectedTexts.map(normalizeJapaneseForMatch).filter(Boolean).join(' ');
  const asserted = parsed.assertedNorm;

  // 1. Mutually exclusive temporal/weekday/exit groups
  for (const group of SEMANTIC_CONFLICT_GROUPS) {
    const expClusters = findMatchedClusters(expNorm, group);
    if (expClusters.size === 0) continue;

    // If user explicitly negated an expected cluster term (e.g. 明日ではなく今日)
    for (const negSpan of parsed.negatedTerms) {
      const negClusters = findMatchedClusters(negSpan, group);
      for (const ci of negClusters) {
        if (expClusters.has(ci)) {
          // Check that the user did NOT re-assert the expected cluster in the positive part
          const userExpHit = group[ci].some((t) => asserted.includes(t.toLowerCase()));
          if (!userExpHit) {
            return {
              contradicted: true,
              reasonJp: '本文の時期・場所と反対の答えになっています。根拠の文をもう一度確認しよう。',
              reasonEn: 'Your answer negates or swaps the key time, day, or location from the passage.',
            };
          }
        }
      }
    }

    const userClusters = findMatchedClusters(asserted, group);
    if (userClusters.size === 0) continue;

    const hasExpected = [...expClusters].some((ci) => userClusters.has(ci));
    const hasUnexpected = [...userClusters].some((ci) => !expClusters.has(ci));
    if (hasUnexpected && (!hasExpected || parsed.hasContrastCorrection)) {
      return {
        contradicted: true,
        reasonJp: '時期・曜日・方角などが本文の事実と食い違っています。根拠の表現を見直してみよう。',
        reasonEn: 'Your answer introduces a conflicting time, day, or direction that contradicts the passage.',
      };
    }
  }

  // 2. Unit-tagged numeric conflicts (18時 vs 17時, 3冊 vs 2冊, 3日前 vs 5日前)
  const expByUnit = new Map<string, Set<string>>();
  for (const m of expNorm.matchAll(UNIT_CONFLICT_RX)) {
    const set = expByUnit.get(m[2]) ?? new Set<string>();
    set.add(m[1]);
    expByUnit.set(m[2], set);
  }
  if (expByUnit.size > 0) {
    for (const m of asserted.matchAll(UNIT_CONFLICT_RX)) {
      const unit = m[2];
      const num = m[1];
      const allowed = expByUnit.get(unit);
      if (allowed && !allowed.has(num)) {
        // Guard against 10分 (juppun) vs 十分 (enough): UNIT_CONFLICT_RX excludes 分 deliberately
        return {
          contradicted: true,
          reasonJp: `数値（${num}${unit}）が本文の条件と一致していません。もう一度本文を確かめよう。`,
          reasonEn: `The value (${num}${unit}) conflicts with the passage detail.`,
        };
      }
    }
  }

  // 3. Explicit negation of expected affirmative predicate (e.g. 明日渡しません vs 明日渡す)
  const cleanExp = neutralizeBenignNegatives(expNorm);
  const expLooksNegative = /ない|ません|不要|できな|できかね|無理|断|行かな|来な|渡さな|払わな|やめ|遠慮/.test(cleanExp);
  const cleanUser = neutralizeBenignNegatives(asserted);
  if (!expLooksNegative && cleanUser) {
    const userNegEnd = /(渡さない|渡しません|わたさない|わたしません|払わない|払いません|はらわない|はらいません|行かない|行きません|いかない|いきません|行けない|行けません|来ない|来ません|こない|きません|できない|できません|いらない|要らない|いりません|不要だ|不要です|必要ない|必要ありません|しない|しません|ちがう|違う|違います|ではない|じゃない|ありません|ないです)$/.test(
      cleanUser
    );
    if (userNegEnd) {
      return {
        contradicted: true,
        reasonJp: '本文では肯定している内容が、否定表現になっています。',
        reasonEn: 'Your answer negates an affirmative statement from the passage.',
      };
    }
  }

  return { contradicted: false };
}

function conceptMatchesText(
  concept: string,
  text: string,
  acceptedList: string[]
): boolean {
  const nc = normalizeJapaneseForMatch(concept);
  if (!nc) return true;
  if (text.includes(nc)) return true;
  // Match standalone kanji numerals (e.g. requiredConceptsJp: ['三']) against unit-normalized digits (e.g. '3冊')
  const asInt = kanjiNumberToInt(nc);
  if (asInt !== null && text.includes(String(asInt))) return true;
  // Match explicit synonym clusters (e.g. 明日 <-> あした <-> あす)
  for (const group of SEMANTIC_CONFLICT_GROUPS) {
    const cluster = group.find((c) => c.some((term) => normalizeJapaneseForMatch(term) === nc));
    if (cluster && cluster.some((term) => text.includes(normalizeJapaneseForMatch(term)))) {
      return true;
    }
  }
  return acceptedList.some((a) => a === nc && text.includes(a));
}

export function evaluateTypedImmersionAnswer(
  question: ImmersionQuestion,
  userInput: string
): { verdict: 'match' | 'partial' | 'miss'; feedbackJp: string; feedbackEn: string } {
  const parsed = parseAssertedClauses(userInput);
  if (!parsed.fullNorm) {
    return {
      verdict: 'miss',
      feedbackJp: 'まず日本語で短く書いてみよう。',
      feedbackEn: 'Enter a short Japanese answer first.',
    };
  }

  const expectedTexts = [
    ...(question.acceptedJp ?? []),
    ...(question.requiredConceptsJp ?? []),
    ...(question.sampleAnswerJp ? [question.sampleAnswerJp] : []),
  ];

  const conflict = detectSemanticContradiction(expectedTexts, parsed);
  if (conflict.contradicted) {
    return {
      verdict: 'miss',
      feedbackJp: conflict.reasonJp ?? '本文の内容と矛盾する表現が含まれています。',
      feedbackEn: conflict.reasonEn ?? 'Your answer contradicts a key detail in the passage.',
    };
  }

  const accepted = (question.acceptedJp ?? []).map(normalizeJapaneseForMatch).filter(Boolean);
  const sampleNorm = question.sampleAnswerJp ? normalizeJapaneseForMatch(question.sampleAnswerJp) : '';
  const conceptsRaw = question.requiredConceptsJp ?? [];

  // Guard against bare 1-2 char fragments unless they exactly equal a short accepted answer
  if (
    accepted.some((acc) => acc === parsed.assertedNorm || acc === parsed.fullNorm) ||
    (sampleNorm && parsed.assertedNorm === sampleNorm)
  ) {
    return {
      verdict: 'match',
      feedbackJp: '要点を正確に掴めている。根拠の文とも一致している。',
      feedbackEn: 'Accurate Japanese answer aligned with the evidence quote.',
    };
  }

  // Positive inclusion check (NEVER acc.includes(norm), and check assertedNorm so negated terms cannot pass!)
  const requiredAllPresent =
    conceptsRaw.length === 0 ||
    conceptsRaw.every((c) => conceptMatchesText(c, parsed.assertedNorm, accepted));

  if (
    requiredAllPresent &&
    accepted.some((acc) => acc.length >= 2 && parsed.assertedNorm.includes(acc))
  ) {
    return {
      verdict: 'match',
      feedbackJp: '要点を正確に掴めている。根拠の文とも一致している。',
      feedbackEn: 'Accurate Japanese answer aligned with the evidence quote.',
    };
  }

  if (conceptsRaw.length > 0) {
    const matched = conceptsRaw.filter((c) => conceptMatchesText(c, parsed.assertedNorm, accepted));
    const needed = conceptsRaw.length === 1 ? 1 : conceptsRaw.length <= 2 ? conceptsRaw.length : Math.ceil(conceptsRaw.length * 0.7);
    if (matched.length >= needed) {
      return {
        verdict: 'match',
        feedbackJp: '必要な内容をすべて押さえられている。自然な答え方だ。',
        feedbackEn: 'All key concepts covered cleanly in Japanese.',
      };
    }
    if (matched.length > 0) {
      const missing = conceptsRaw.filter((c) => !conceptMatchesText(c, parsed.assertedNorm, accepted));
      return {
        verdict: 'partial',
        feedbackJp: `一部は合っている。あと「${missing.slice(0, 2).join('・')}」の要素も足してみよう。`,
        feedbackEn: 'Partially right. Try adding the missing core concept shown above.',
      };
    }
  }

  const sample = question.sampleAnswerJp ? `例: ${question.sampleAnswerJp}` : '';
  return {
    verdict: 'miss',
    feedbackJp: sample
      ? `もう少し本文の表現を確かめよう。${sample}`
      : '本文のキーワードと照らし合わせて、もう一度考えてみよう。',
    feedbackEn: question.sampleAnswerJp
      ? `Compare your answer against the passage and sample: ${question.sampleAnswerJp}`
      : 'Check the highlighted evidence line and try phrasing the core idea again.',
  };
}

const REFUSAL_MARKER_RX =
  /行けない|行けません|行きません|行かない|行きたくない|いけない|いきません|いかない|来れない|来られません|こられない|参加できない|参加できません|参加しない|買わない|買えない|買いません|飲まない|飲めない|食べない|食べられない|無理|むり|厳しい|厳しくて|きびしい|できかね|辞退|お断り|断ります|断る|やめてお|やめと|やめる|やめよう|いらない|要らない|いりません|不要|必要ない|また今度|今回は見送|見送り|都合がつか|都合が悪|予定があ|用事があ|難しいです|難しいかな|行かなくていい|だめです|ダメです|駄目|だめだ|ごめん.*無理|すみません.*無理|遠慮します|遠慮したい/;

const SOFT_REFUSAL_ACCEPT_RX =
  /また今度|別の機会|予定があ|用事があ|都合がつか|都合が悪|難しい|むずかしい|厳し|きびし|行けない|行けません|できかね|今夜は少し|今回は少し|申し訳|すみません|ごめん|ありがたい|行きたいけど|行きたいんです/;

const PROPOSAL_OR_INVITE_MARKER_RX =
  /行こう|いこう|買おう|かおう|しよう|しましょう|食べよう|たべよう|飲もう|のもう|頼もう|たのもう|作ろう|つくろう|見よう|みよう|確認しよう|確認しよ|ましょう|ませんか|ない\?|ないか|どう\?|どうかな|どうでしょう|いかが|よかったら|よければ|一緒|いっしょ|持ち帰|もちかえ|買って帰|買ってい|申し出|持っていき|持っていく|ご提案|提案|どう？|どうですか|ない？|ね？/;

const UNCONDITIONAL_ACCEPT_RX =
  /行きます|行くよ|行けるよ|参加します|もちろん行く|ぜひ行く|ok|オッケー|了解しました.*行/;

export function evaluateTransferAttempt(
  task: ImmersionTransferTask,
  userInput: string
): { passed: boolean; matchedKeywords: string[]; feedbackJp: string; feedbackEn: string } {
  const parsed = parseAssertedClauses(userInput);
  if (!parsed.fullNorm) {
    return {
      passed: false,
      matchedKeywords: [],
      feedbackJp: '相手に返す一言を日本語で入力してみよう。',
      feedbackEn: 'Type a Japanese reply for this situation first.',
    };
  }

  // Strip negative-framing advice inside the goal prompt (e.g. 批判ではなく改善 / 油断せず)
  const cleanedGoal = `${task.goalJp} ${task.goalEn}`
    .replace(/批判ではなく|気にしすぎず|油断せず|無理せず/g, '')
    .trim();
  const isRefusalGoal =
    /断っ|断り|断る|見送り|soft refusal|politely refuse|decline|cannot make/i.test(cleanedGoal);
  const isInviteOrProposalGoal =
    !isRefusalGoal && /誘|提案|invite|suggest|proposal/i.test(`${cleanedGoal} ${task.scenarioEn}`);
  const isAcceptOrAgreeGoal =
    !isRefusalGoal &&
    /合意|了解|承諾|賛成|okと|大丈夫|安心させ|accept|agree|confirm you will|reassure/i.test(cleanedGoal);
  const isRequestGoal =
    !isRefusalGoal && /お願い|頼んで|尋ね|依頼|申し出|request|ask politely/i.test(cleanedGoal);

  const sanitizedUser = neutralizeBenignNegatives(parsed.assertedNorm);
  const userHasRefusal = REFUSAL_MARKER_RX.test(sanitizedUser);

  // 1. Speech-act alignment checks
  if (isRefusalGoal) {
    const hasSoftRefusal = SOFT_REFUSAL_ACCEPT_RX.test(sanitizedUser) || userHasRefusal;
    if (!hasSoftRefusal && UNCONDITIONAL_ACCEPT_RX.test(sanitizedUser)) {
      return {
        passed: false,
        matchedKeywords: [],
        feedbackJp: 'この場面では感謝を伝えつつ、柔らかく断る表現を使ってみよう。',
        feedbackEn: 'This task asks for a polite refusal rather than accepting the invitation.',
      };
    }
    if (!hasSoftRefusal) {
      return {
        passed: false,
        matchedKeywords: [],
        feedbackJp: '予定がある・難しい・また今度など、柔らかく断るひと言を入れてみよう。',
        feedbackEn: 'Include a polite way to decline or suggest another time.',
      };
    }
  } else if (isInviteOrProposalGoal || isAcceptOrAgreeGoal || isRequestGoal) {
    // Reject replies containing refusal/decline markers when the goal is positive/proposing/accepting
    if (userHasRefusal && !/別の|今度じゃなく/.test(sanitizedUser)) {
      return {
        passed: false,
        matchedKeywords: [],
        feedbackJp: isInviteOrProposalGoal
          ? '断りや否定の表現が入っています。この場面では誘う・提案する形で返答しよう。'
          : '断りや否定の表現が入っています。場面の目的に沿った前向きな返答にしてみよう。',
        feedbackEn: isInviteOrProposalGoal
          ? 'Your reply reads like a refusal instead of an invitation or suggestion.'
          : 'Your reply contains a refusal or negation that conflicts with the task goal.',
      };
    }
    if (isInviteOrProposalGoal) {
      const hasProposalTone =
        PROPOSAL_OR_INVITE_MARKER_RX.test(userInput.normalize('NFKC')) ||
        PROPOSAL_OR_INVITE_MARKER_RX.test(parsed.assertedNorm);
      if (!hasProposalTone) {
        return {
          passed: false,
          matchedKeywords: [],
          feedbackJp: 'キーワードだけでなく、「〜しよう」「〜ませんか」「〜どう？」など提案・お誘いの形にしよう。',
          feedbackEn: 'Phrase it as an actual invitation or suggestion (e.g. 〜しよう, 〜ませんか, 〜どう？).',
        };
      }
    }
  }

  // 2. Semantic conflict check (temporal/weekday/exit/numeric contradictions)
  const expectedForConflict = [
    task.sampleReplyJp,
    ...(task.requiredKeywordsJp ?? []),
    ...task.acceptedJp.filter((a) => a.length >= 2),
  ];
  // Only flag negation-of-affirmative inside detectSemanticContradiction when task is not a refusal goal
  if (!isRefusalGoal) {
    const conflict = detectSemanticContradiction(expectedForConflict, parsed);
    if (conflict.contradicted) {
      return {
        passed: false,
        matchedKeywords: [],
        feedbackJp: conflict.reasonJp ?? '返答の内容が場面の前提と食い違っています。',
        feedbackEn: conflict.reasonEn ?? 'Your reply conflicts with the scenario details.',
      };
    }
  }

  const accepted = task.acceptedJp.map(normalizeJapaneseForMatch).filter(Boolean);
  const sampleNorm = normalizeJapaneseForMatch(task.sampleReplyJp);
  const keywords = task.requiredKeywordsJp ?? [];
  const matchedKeywords = keywords.filter((kw) =>
    conceptMatchesText(kw, parsed.assertedNorm, accepted)
  );
  const matchedAccepted = accepted.filter((a) => a.length >= 2 && parsed.assertedNorm.includes(a));

  // Extract explicitly quoted goal keywords in 「...」 (e.g. 「再入荷」または「持ち帰り」)
  const goalQuotedTerms = [...task.goalJp.matchAll(/「([^」]+)」/g)]
    .flatMap((m) => m[1].split(/[／/]/))
    .map(normalizeJapaneseForMatch)
    .filter((t) => t.length >= 2);
  const matchedGoalQuoted = goalQuotedTerms.filter((t) => parsed.assertedNorm.includes(t));

  // 3. Exact full reply match (after speech-act & conflict checks!)
  if (sampleNorm && parsed.assertedNorm === sampleNorm) {
    return {
      passed: true,
      matchedKeywords: keywords.length > 0 ? keywords : matchedAccepted,
      feedbackJp: `この場面にふさわしい${task.register === 'Polite' ? '丁寧な' : '自然な'}返答になっている。`,
      feedbackEn: `Natural ${task.register.toLowerCase()} response for the scenario.`,
    };
  }

  // 4. Keyword + semantic fulfillment check (no single-word substring bypass!)
  if (keywords.length > 0) {
    const needed = keywords.length === 1 ? 1 : Math.ceil(keywords.length * 0.6);
    const hasAltGoalFulfillment =
      isInviteOrProposalGoal &&
      matchedGoalQuoted.length >= 1 &&
      matchedAccepted.length >= 1 &&
      parsed.assertedNorm.length >= 5;

    if (matchedKeywords.length >= needed || hasAltGoalFulfillment) {
      // Require minimally formed reply (>= 4 chars) unless user exactly matched a concise accepted phrase
      if (parsed.assertedNorm.length < 4 && !accepted.includes(parsed.assertedNorm)) {
        return {
          passed: false,
          matchedKeywords,
          feedbackJp: '単語だけでなく、相手にそのまま送れる短い文にしてみよう。',
          feedbackEn: 'Turn the keyword into a short, natural reply sentence.',
        };
      }
      return {
        passed: true,
        matchedKeywords: matchedKeywords.length > 0 ? matchedKeywords : matchedGoalQuoted,
        feedbackJp: '目的の伝わる自然な返答になっている。表現例とも比べてみよう。',
        feedbackEn: 'Your reply communicates the goal cleanly. Compare with the sample reply to refine tone.',
      };
    }
    return {
      passed: false,
      matchedKeywords,
      feedbackJp: `方向性は見えてきた。${matchedKeywords.length === 0 ? '場面に合うキーワード' : '残りの要素'}を意識してもう一度書いてみよう。`,
      feedbackEn:
        matchedKeywords.length > 0
          ? `Good start (${matchedKeywords.join(', ')} matched). Include the remaining goal detail.`
          : 'Try including the key Japanese phrase needed to accomplish this goal.',
    };
  }

  // 5. Fallback when no requiredKeywordsJp is set: require actual semantic overlap with accepted/sample (never bare length >= 6!)
  const sampleBigrams: string[] = [];
  for (let i = 0; i + 2 <= sampleNorm.length; i++) {
    const bg = sampleNorm.slice(i, i + 2);
    if (/[\u4e00-\u9faf]/.test(bg) || bg.length === 2) sampleBigrams.push(bg);
  }
  const uniqueSampleBigrams = [...new Set(sampleBigrams)];
  const overlap = uniqueSampleBigrams.filter((bg) => parsed.assertedNorm.includes(bg));
  if (matchedAccepted.length >= 1 || overlap.length >= 3) {
    return {
      passed: true,
      matchedKeywords: matchedAccepted,
      feedbackJp: '日本語で自分の返答を組み立てられた。表現例も参考にしてみよう。',
      feedbackEn: 'Valid Japanese response recorded. Compare against the sample reply below.',
    };
  }

  return {
    passed: false,
    matchedKeywords: [],
    feedbackJp: '場面の目的に沿って、もう少し具体的に日本語で書いてみよう。',
    feedbackEn: 'Write a slightly fuller Japanese response addressing the goal.',
  };
}
