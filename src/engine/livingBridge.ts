/**
 * Unified Living Japanese ↔ Mode 1 ↔ Codex ↔ Hub bridge helpers.
 * Zero Mode 2 heroine coupling, zero em-dashes, zero romaji notes.
 */

import { IMMERSION_SNIPPETS, type ImmersionSnippet } from '../data/livingImmersionData';
import { allRoutes as routes, type Route } from '../data/livingPlans';
import type { PlayerSaveData } from '../types/kanji';
import { indexChars, kanjiRoutes, routeKanji } from './livingIndex';
import {
  formatRecallInterval,
  getTopGrammarWeaknesses,
  progressFor,
  type GrammarWeaknessEntry,
} from './livingJapanese';
import { isKanjiAcquainted } from './scoring';

export interface LivingRouteBridgeItem {
  route: Route;
  done: number;
  next: string | undefined;
  ready: boolean;
  due: number;
  independent: number;
  readyToSpeak: boolean;
  scheduledIntervalLabel: string;
}

export interface LivingImmersionBridgeItem {
  snippet: ImmersionSnippet;
  completed: boolean;
  independent: boolean;
}

export interface LivingKanjiBridgeSummary {
  char: string;
  routes: LivingRouteBridgeItem[];
  immersionSnippets: LivingImmersionBridgeItem[];
  readyToSpeakCount: number;
  isAcquainted: boolean;
  isFocused: boolean;
}

// Precompute reverse index: kanji -> ImmersionSnippet[] once at module load
const kanjiImmersionMap = new Map<string, ImmersionSnippet[]>();
for (const snippet of IMMERSION_SNIPPETS) {
  const chars = indexChars(snippet.lines.map((l) => l.jp).join(''));
  for (const ch of chars) {
    const list = kanjiImmersionMap.get(ch) ?? [];
    list.push(snippet);
    kanjiImmersionMap.set(ch, list);
  }
}

export function getLivingRoutesForKanji(char: string): Route[] {
  return kanjiRoutes.get(char) ?? [];
}

export function getLivingImmersionSnippetsForKanji(char: string): ImmersionSnippet[] {
  return kanjiImmersionMap.get(char) ?? [];
}

/**
 * Returns Living routes & immersion snippets using `char`, plus honest "Ready to speak"
 * readiness derived from real Mode 1/2/3/4 progress (`isKanjiAcquainted` / `seenCount`).
 */
export function getLivingReadinessForKanji(
  save: PlayerSaveData,
  char: string,
  now: number = Date.now()
): LivingKanjiBridgeSummary {
  const p = save.progress[char];
  const acquainted = isKanjiAcquainted(p) || Boolean(p && p.seenCount >= 2 && p.correctCount >= 1);
  const isFocused = Boolean(save.living?.focus?.includes(char));

  const matchedRoutes = getLivingRoutesForKanji(char);
  const routesOut: LivingRouteBridgeItem[] = matchedRoutes.map((route) => {
    const st = progressFor(save, route, now);
    return {
      route,
      done: st.done,
      next: st.next,
      ready: st.ready,
      due: st.due,
      independent: st.independent,
      readyToSpeak: acquainted && !st.missing.length && st.done < 6,
      scheduledIntervalLabel: formatRecallInterval(st.scheduledInterval),
    };
  });

  const matchedSnippets = getLivingImmersionSnippetsForKanji(char);
  const immersionSnippets: LivingImmersionBridgeItem[] = matchedSnippets.map((snippet) => {
    const item = save.living?.items[`${snippet.id}/immersion`];
    return {
      snippet,
      completed: Boolean(item?.complete),
      independent: Boolean(item?.lastIndependent),
    };
  });

  return {
    char,
    routes: routesOut,
    immersionSnippets,
    readyToSpeakCount: routesOut.filter((r) => r.readyToSpeak).length,
    isAcquainted: acquainted,
    isFocused,
  };
}

export interface RouteKanjiReadiness {
  totalKanji: number;
  knownChars: string[];
  newChars: string[];
  readinessPct: number;
  readyToSpeak: boolean;
  summaryLabel: string;
}

/**
 * Evaluates how many kanji inside a Living Japanese route the learner already knows
 * from Mode 1 / Mode 2 / Mode 3 / Mode 4 (`save.progress`), powering "Ready to speak"
 * badges and 1-tap "Queue new kanji in Mode 1 Focus" bridges.
 */
export function getRouteKanjiReadiness(
  save: PlayerSaveData,
  route: Route
): RouteKanjiReadiness {
  const chars = routeKanji.get(route.id) ?? [];
  if (chars.length === 0) {
    return {
      totalKanji: 0,
      knownChars: [],
      newChars: [],
      readinessPct: 100,
      readyToSpeak: true,
      summaryLabel: 'Kana-only starter · Ready to speak',
    };
  }
  const knownChars: string[] = [];
  const newChars: string[] = [];
  for (const ch of chars) {
    const p = save.progress[ch];
    const familiar =
      isKanjiAcquainted(p) ||
      Boolean(
        p &&
          (p.seenCount >= 2 ||
            (p.readingSeenCount ?? 0) >= 1 ||
            (p.livingRoutesCompleted ?? 0) >= 1 ||
            (p.livingVocabIndependent ?? 0) >= 1)
      );
    if (familiar) knownChars.push(ch);
    else newChars.push(ch);
  }
  const readinessPct = Math.round((knownChars.length / chars.length) * 100);
  const readyToSpeak = knownChars.length >= Math.ceil(chars.length * 0.6) && knownChars.length > 0;
  const summaryLabel =
    newChars.length === 0
      ? `${knownChars.length}/${chars.length} kanji known · Ready to speak`
      : knownChars.length === 0
        ? `${newChars.length} fresh kanji in this scene`
        : `${knownChars.length}/${chars.length} kanji known · ${newChars.length} new`;
  return {
    totalKanji: chars.length,
    knownChars,
    newChars,
    readinessPct,
    readyToSpeak,
    summaryLabel,
  };
}

export interface LivingOverviewStats {
  totalRoutes: number;
  routesStarted: number;
  routesCompleted: number;
  dueReturns: number;
  independentSteps: number;
  immersionRead: number;
  immersionTotal: number;
  immersionIndependent: number;
  vocabAttempted: number;
  vocabIndependent: number;
  focusCount: number;
  totalLivingXp: number;
  topWeaknesses: GrammarWeaknessEntry[];
  recentEvents: NonNullable<PlayerSaveData['living']>['history'];
}

export function getLivingOverviewStats(
  save: PlayerSaveData,
  now: number = Date.now()
): LivingOverviewStats {
  const living = save.living;
  const items = living?.items ?? {};
  let routesStarted = 0;
  let routesCompleted = 0;
  let dueReturns = 0;
  let independentSteps = 0;

  for (const r of routes) {
    const st = progressFor(save, r, now);
    if (st.started) routesStarted++;
    if (items[`${r.id}/transfer`]?.complete) routesCompleted++;
    if (st.next === 'return' && st.ready) dueReturns++;
    independentSteps += st.independent;
  }

  let immersionRead = 0;
  let immersionIndependent = 0;
  let vocabAttempted = 0;
  let vocabIndependent = 0;
  let totalLivingXp = 0;

  for (const [key, val] of Object.entries(items)) {
    totalLivingXp += val.xp ?? 0;
    if (key.endsWith('/immersion')) {
      if (val.complete) immersionRead++;
      if (val.lastIndependent) immersionIndependent++;
    } else if (key.endsWith('/vocab')) {
      vocabAttempted++;
      if (val.lastIndependent) vocabIndependent++;
    }
  }

  return {
    totalRoutes: routes.length,
    routesStarted,
    routesCompleted,
    dueReturns,
    independentSteps,
    immersionRead,
    immersionTotal: IMMERSION_SNIPPETS.length,
    immersionIndependent,
    vocabAttempted,
    vocabIndependent,
    focusCount: living?.focus?.length ?? 0,
    totalLivingXp,
    topWeaknesses: getTopGrammarWeaknesses(save, 3),
    recentEvents: [...(living?.history ?? [])].slice(-20).reverse(),
  };
}

/**
 * Bidirectional Field Archive -> Living Japanese bridge:
 * Finds Living routes and Immersion snippets containing an exact Field Archive word or its component kanji.
 */
export function getLivingMatchesForWord(
  surface: string,
  kanjiChars: string[]
): { routes: Route[]; snippets: ImmersionSnippet[] } {
  const exactSnippets = IMMERSION_SNIPPETS.filter(
    (s) =>
      s.highlights.includes(surface) ||
      s.lines.some((l) => l.jp.includes(surface))
  );
  const matchedSnippets = new Map<string, ImmersionSnippet>();
  for (const s of exactSnippets) matchedSnippets.set(s.id, s);
  for (const ch of kanjiChars) {
    for (const s of getLivingImmersionSnippetsForKanji(ch)) {
      if (!matchedSnippets.has(s.id)) matchedSnippets.set(s.id, s);
    }
  }

  const matchedRoutes = new Map<string, Route>();
  for (const r of routes) {
    const joined = [r.listen[0], ...r.turns.flat(), ...r.transfer.flat()].join('');
    if (joined.includes(surface)) matchedRoutes.set(r.id, r);
  }
  for (const ch of kanjiChars) {
    for (const r of getLivingRoutesForKanji(ch)) {
      if (!matchedRoutes.has(r.id)) matchedRoutes.set(r.id, r);
    }
  }

  return {
    routes: [...matchedRoutes.values()].slice(0, 3),
    snippets: [...matchedSnippets.values()].slice(0, 3),
  };
}
