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
  return Boolean(
    p.mastered ||
      p.seenCount > 0 ||
      p.mode2Attempts > 0 ||
      (p.readingSeenCount ?? 0) > 0 ||
      (p.writingSeenCount ?? 0) > 0
  );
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

export function normalizeJapaneseForMatch(raw: string): string {
  const nfkc = raw.normalize('NFKC');
  const hira = katakanaToHiragana(nfkc);
  return hira
    .replace(/[\s　。、，．.,!?！？「」『』（）()・:：;；"'’”〜～ー\-_]/g, '')
    .toLowerCase();
}

export function evaluateTypedImmersionAnswer(
  question: ImmersionQuestion,
  userInput: string
): { verdict: 'match' | 'partial' | 'miss'; feedbackJp: string; feedbackEn: string } {
  const norm = normalizeJapaneseForMatch(userInput);
  if (!norm) {
    return {
      verdict: 'miss',
      feedbackJp: 'まず日本語で短く書いてみよう。',
      feedbackEn: 'Enter a short Japanese answer first.',
    };
  }

  const accepted = (question.acceptedJp ?? []).map(normalizeJapaneseForMatch).filter(Boolean);
  if (accepted.some((acc) => acc === norm || (norm.length >= 2 && (norm.includes(acc) || acc.includes(norm))))) {
    return {
      verdict: 'match',
      feedbackJp: '要点を正確に掴めている。根拠の文とも一致している。',
      feedbackEn: 'Accurate Japanese answer aligned with the evidence quote.',
    };
  }

  const concepts = (question.requiredConceptsJp ?? []).map(normalizeJapaneseForMatch).filter(Boolean);
  if (concepts.length > 0) {
    const matched = concepts.filter((c) => norm.includes(c));
    if (matched.length === concepts.length || matched.length >= Math.ceil(concepts.length * 0.7)) {
      return {
        verdict: 'match',
        feedbackJp: '必要な内容をすべて押さえられている。自然な答え方だ。',
        feedbackEn: 'All key concepts covered cleanly in Japanese.',
      };
    }
    if (matched.length > 0) {
      return {
        verdict: 'partial',
        feedbackJp: `一部は合っている。あと「${question.requiredConceptsJp?.filter((c) => !norm.includes(normalizeJapaneseForMatch(c))).slice(0, 2).join('・')}」の要素も足してみよう。`,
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

export function evaluateTransferAttempt(
  task: ImmersionTransferTask,
  userInput: string
): { passed: boolean; matchedKeywords: string[]; feedbackJp: string; feedbackEn: string } {
  const norm = normalizeJapaneseForMatch(userInput);
  if (!norm) {
    return {
      passed: false,
      matchedKeywords: [],
      feedbackJp: '相手に返す一言を日本語で入力してみよう。',
      feedbackEn: 'Type a Japanese reply for this situation first.',
    };
  }

  const accepted = task.acceptedJp.map(normalizeJapaneseForMatch).filter(Boolean);
  if (accepted.some((a) => norm === a || (a.length >= 3 && norm.includes(a)))) {
    return {
      passed: true,
      matchedKeywords: task.requiredKeywordsJp ?? [],
      feedbackJp: `この場面にふさわしい${task.register === 'Polite' ? '丁寧な' : '自然な'}返答になっている。`,
      feedbackEn: `Natural ${task.register.toLowerCase()} response for the scenario.`,
    };
  }

  const keywords = task.requiredKeywordsJp ?? [];
  if (keywords.length > 0) {
    const matchedKeywords = keywords.filter((kw) => norm.includes(normalizeJapaneseForMatch(kw)));
    const needed = keywords.length === 1 ? 1 : Math.ceil(keywords.length * 0.6);
    if (matchedKeywords.length >= needed) {
      return {
        passed: true,
        matchedKeywords,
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

  // Fallback length-based check when task has no strict keyword list
  const looksJapanese = /[\u3040-\u30ff\u4e00-\u9faf]/.test(userInput);
  if (looksJapanese && norm.length >= 6) {
    return {
      passed: true,
      matchedKeywords: [],
      feedbackJp: '日本語で自分の返答を組み立てられた。表現例も参考にしてみよう。',
      feedbackEn: 'Valid Japanese response recorded. Compare against the sample reply below.',
    };
  }

  return {
    passed: false,
    matchedKeywords: [],
    feedbackJp: 'もう少し具体的に日本語で書いてみよう。',
    feedbackEn: 'Write a slightly fuller Japanese response addressing the goal.',
  };
}
