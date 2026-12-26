/**
 * Phase 4 — "i+1" Real-World Immersion Calibration & Word-Inspection Engine.
 *
 * Calibrates each real-world Japanese snippet against the learner's actual known kanji
 * (`save.progress`) and selected recall focus (`save.living.focus`), highlighting
 * exact "+1" target kanji and indexing every tapped vocabulary word against the
 * 13,644-word Living Modern Japanese word bank.
 */

import { KANJI_BY_CHAR } from '../data/kanjiCatalog';
import {
  IMMERSION_SNIPPETS,
  type ImmersionChannel,
  type ImmersionSnippet,
} from '../data/livingImmersionData';
import type { PlayerSaveData } from '../types/kanji';
import { indexChars, wordBank, type Word } from './livingIndex';

export type ImmersionFitBand = 'sweet_spot' | 'comfort' | 'stretch';

export interface ImmersionCalibration {
  snippet: ImmersionSnippet;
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

/**
 * Evaluates a single immersion snippet against the learner's live kanji inventory.
 */
export function calibrateSnippetForPlayer(
  snippet: ImmersionSnippet,
  save: PlayerSaveData
): ImmersionCalibration {
  const fullJp = snippet.lines.map((l) => l.jp).join('');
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

  // Ideal i+1 peaks around ~80% familiarity with 2–4 fresh kanji + bonus for learner's focus selection
  const itemState = save.living?.items[`${snippet.id}/immersion`];
  const completed = Boolean(itemState?.complete);
  const independent = Boolean(itemState?.lastIndependent);

  const distFromIdeal = Math.abs(knownPct - 78);
  const sweetBonus = fitBand === 'sweet_spot' ? 35 : fitBand === 'comfort' ? 14 : 0;
  const focusBonus = Math.min(20, focusMatches.length * 8);
  const unreadBonus = completed ? -18 : 12;
  const tierNudge =
    knownPct < 35 && snippet.tier === 'Foundation'
      ? 18
      : knownPct >= 75 && snippet.tier === 'Native'
        ? 10
        : 0;
  const iPlusOneScore = Math.round(100 - distFromIdeal * 0.7 + sweetBonus + focusBonus + unreadBonus + tierNudge);

  return {
    snippet,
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
  };
}

export type ImmersionSortMode = 'i_plus_one' | 'unread' | 'tier';

const TIER_ORDER = { Foundation: 0, Everyday: 1, Native: 2 } as const;

export function getCalibratedImmersionFeed(
  save: PlayerSaveData,
  opts?: { channel?: ImmersionChannel | 'all'; sort?: ImmersionSortMode; query?: string }
): ImmersionCalibration[] {
  const channel = opts?.channel ?? 'all';
  const sort = opts?.sort ?? 'i_plus_one';
  const q = (opts?.query ?? '').trim().toLowerCase();

  let list = IMMERSION_SNIPPETS.filter((s) => {
    if (channel !== 'all' && s.channel !== channel) return false;
    if (!q) return true;
    const haystack = [
      s.title,
      s.author,
      s.metaTag,
      ...(s.hashtags ?? []),
      ...s.highlights,
      ...s.lines.flatMap((l) => [l.jp, l.reading, l.en]),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  }).map((s) => calibrateSnippetForPlayer(s, save));

  if (sort === 'i_plus_one') {
    list = list.sort((a, b) => b.iPlusOneScore - a.iPlusOneScore || b.knownPct - a.knownPct);
  } else if (sort === 'unread') {
    list = list.sort(
      (a, b) => Number(a.completed) - Number(b.completed) || b.iPlusOneScore - a.iPlusOneScore
    );
  } else {
    list = list.sort(
      (a, b) =>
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

    // Collect plain text up to the next highlight occurrence
    let nextIdx = jp.length;
    for (const h of ordered) {
      const found = jp.indexOf(h, cursor + 1);
      if (found !== -1 && found < nextIdx) nextIdx = found;
    }
    const plain = jp.slice(cursor, nextIdx);
    // Also detect any single indexed kanji inside plain text that is a new "+1" target
    tokens.push({
      text: plain,
      hasNewKanji: [...plain].some((c) => Boolean(KANJI_BY_CHAR[c]) && newTargetSet.has(c)),
    });
    cursor = nextIdx;
  }

  return tokens;
}
