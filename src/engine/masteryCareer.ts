import { CONDENSED_ESSENCE_ORDER } from './auraEssencePrototype';
import { ALL_KANJI, KANJI_BY_CHAR } from '../data/kanjiCatalog';
import type { MasteryRankInfo, PlayerSaveData } from '../types/kanji';
import { getMasteryRank, MASTERY_RANKS } from './masteryXp';

export const REVIEW_GAP = 18 * 3600_000;
export const WEEK = 7 * 86400_000;
export const MONTH = 30 * 86400_000;
export const LEVEL_XP = 2000;
export const accountLevel = (xp: number) => 1 + Math.floor(Math.max(0, xp) / LEVEL_XP);

export interface Evidence {
  last: number;
  meaning?: true;
  reading?: true;
  production?: true;
  context?: true;
  verified?: number;
  week?: true;
  month?: true;
  misses?: number;
  recovered?: true;
}

export interface Milestone {
  rank: number;
  at: number;
  char?: string;
  line: string;
  aura?: string;
  tiers?: import('./aura2Engine').Aura2KanjiEvaluation['tiers'];
}

export interface Career {
  schema: 1;
  rank: number;
  legacy: number;
  evidence: Record<string, Evidence>;
  history: Milestone[];
  session?: true;
  first?: string;
  firstSeal?: string;
  latest?: string;
  frame?: number;
  vintage?: boolean;
  signature?: string;
  trialPassed?: number;
  retry?: string[];
  badge?: string;
}

export function newCareer(legacy = 1): Career {
  return { schema: 1, rank: 1, legacy, evidence: {}, history: [] };
}

function validRank(n?: number) {
  return n && Number.isInteger(n) && n >= 1 && n <= 12 ? n : 1;
}

const known = (char?: string) => char && Object.hasOwn(KANJI_BY_CHAR, char) ? char : undefined;

export function restoreCareer(raw: Career | undefined, xp: number): Career {
  // Only pre-career saves may convert XP into a commemorative title, once.
  if (!raw) return newCareer(getMasteryRank(xp).rankIndex + 1);
  const c = newCareer(validRank(raw.legacy));
  c.rank = validRank(raw.rank);
  c.session = raw.session === true ? true : undefined;
  c.first = known(raw.first);
  c.firstSeal = known(raw.firstSeal);
  c.latest = known(raw.latest);
  if (raw.frame) c.frame = Math.min(validRank(raw.frame), c.rank);
  if (c.legacy > 1 && raw.vintage === true) c.vintage = true;
  if (raw.trialPassed === c.rank + 1 && trialSize(raw.trialPassed)) c.trialPassed = raw.trialPassed;
  if (Array.isArray(raw.retry)) c.retry = raw.retry.filter(known).slice(0, 12);
  if (typeof raw.badge === 'string') c.badge = raw.badge;
  if (typeof raw.signature === 'string') c.signature = raw.signature;
  for (const [char, p] of Object.entries(raw.evidence ?? {})) {
    if (!known(char) || !p || !Number.isFinite(p.last) || p.last < 0) continue;
    const e: Evidence = { last: p.last };
    for (const key of ['meaning', 'reading', 'context', 'production', 'recovered'] as const) {
      if (p[key] === true) e[key] = true;
    }
    if (p.misses && Number.isSafeInteger(p.misses) && p.misses > 0) e.misses = p.misses;
    if (e.meaning && e.reading && p.verified && Number.isFinite(p.verified) &&
        p.verified >= REVIEW_GAP && p.verified <= p.last) {
      e.verified = p.verified;
      if (p.week === true && e.last - p.verified >= WEEK) e.week = true;
      if (e.week && p.month === true && e.last - p.verified >= MONTH) e.month = true;
    }
    c.evidence[char] = e;
  }
  // Uncapped career milestone history (Phase 0 v2.2: never slice away earlier Waymark/Rank memories!)
  if (Array.isArray(raw.history)) c.history = raw.history.filter(h =>
    h && h.rank === validRank(h.rank) && h.rank <= c.rank && Number.isFinite(h.at) &&
    typeof h.line === 'string' && (!h.char || known(h.char)) &&
    (!h.aura || typeof h.aura === 'string')).map(h => {
      if (!h.tiers || typeof h.tiers !== 'object') return { ...h, tiers: undefined };
      const normalized = {} as NonNullable<Milestone['tiers']>;
      for (const key of CONDENSED_ESSENCE_ORDER) {
        const val = (h.tiers as Partial<Record<string, unknown>>)[key];
        if (val === undefined || val === null) {
          normalized[key] = 0;
        } else if (typeof val === 'number' && Number.isInteger(val) && val >= 0 && val <= 5) {
          normalized[key] = val as NonNullable<Milestone['tiers']>[typeof key];
        } else {
          return { ...h, tiers: undefined };
        }
      }
      return { ...h, tiers: normalized };
    });
  return c;
}

type Outcome = {
  meaning?: boolean;
  reading?: boolean;
  context?: boolean;
  production?: boolean;
  miss?: boolean;
  seal?: boolean;
};

export function observe(save: PlayerSaveData, char: string, now: number, event: Outcome): Career {
  const c = save.career ?? newCareer();
  if (!known(char)) return c;
  const prev = c.evidence[char];
  const e: Evidence = { ...prev, last: Math.max(now, prev?.last ?? 0) };
  // Only the first completed retrieval after the interval counts. A hint,
  // failed attempt or guided exposure restarts the gap, never revokes a win.
  const recall = event.meaning || event.reading;
  if (prev?.meaning && prev.reading && recall && now - prev.last >= REVIEW_GAP) {
    e.verified ??= now;
    if (now - e.verified >= WEEK) e.week = true;
    if (now - e.verified >= MONTH) e.month = true;
  }
  for (const key of ['meaning', 'reading', 'production', 'context'] as const) {
    if (event[key]) e[key] = true;
  }
  if (event.miss) e.misses = (e.misses ?? 0) + 1;
  if (recall && prev?.misses && !event.miss) e.recovered = true;
  return {
    ...c, first: c.first ?? char, firstSeal: c.firstSeal ?? (event.seal ? char : undefined),
    latest: char, evidence: { ...c.evidence, [char]: e },
  };
}

const labels = {
  session: 'Completed session with a score',
  verified: 'Verified kanji',
  production: 'Kanji used in independent production',
  context: 'Kanji recalled in context',
  week: 'Recalled after 7 days',
  month: 'Recalled after 30 days',
  seals: 'Kiwami seals',
};
export type Metric = keyof typeof labels;
export const REQUIREMENTS: Partial<Record<Metric, number>>[] = [
  {}, {}, { session: 1 }, { verified: 10 }, { verified: 30 },
  { verified: 60, production: 10 },
  { verified: 89, production: 15, context: 20 },
  { verified: 178, production: 20, context: 50, week: 25 },
  { verified: 267, production: 45, context: 80, week: 80 },
  { verified: 356, production: 75, context: 125, week: 150 },
  { verified: 534, production: 125, context: 200, week: 225, seals: 10 },
  { verified: 890, production: 225, context: 320, week: 400, month: 100, seals: 35 },
  { verified: 1424, production: 400, context: 600, week: 800, month: 356, seals: 100 },
];

export const trialSize = (rank: number) => ({ 4: 5, 7: 7, 10: 9, 12: 12 } as Record<number, number>)[rank] ?? 0;
export const passMark = (rank: number) => Math.ceil(trialSize(rank) * 0.8);

export function requirements(rank: number) {
  return (Object.entries(REQUIREMENTS[rank] ?? {}) as [Metric, number][]).map(([key, goal]) => ({
    key, goal, label: labels[key],
  }));
}

export function careerStatus(save: PlayerSaveData) {
  const c = save.career ?? newCareer();
  const counts = { session: Number(!!c.session), verified: 0, production: 0, context: 0, week: 0,
    month: 0, seals: 0, joyo: 0, frontier: 0, recovered: 0, foundations: 0 };
  let recovery: string | undefined;
  for (const [char, p] of Object.entries(c.evidence)) {
    if (p.meaning && p.reading) counts.foundations++;
    if (p.verified) {
      counts.verified++;
      if (KANJI_BY_CHAR[char]?.stage === 7) counts.frontier++;
      else counts.joyo++;
    }
    if (p.recovered) {
      counts.recovered++;
      if (!recovery || (p.misses ?? 0) > (c.evidence[recovery].misses ?? 0)) recovery = char;
    }
    for (const key of ['production', 'context', 'week', 'month'] as const) if (p[key]) counts[key]++;
  }
  for (const [char, p] of Object.entries(save.progress)) if (p.mastered && known(char)) counts.seals++;
  const next = c.rank + 1;
  const goals = requirements(next).map(g => ({ ...g, current: counts[g.key] }));
  const trial = c.trialPassed === next ? 0 : trialSize(next);
  const ready = goals.length > 0 && goals.every(g => g.current >= g.goal);
  const fraction = goals.reduce((total, g) => total + Math.min(1, g.current / g.goal), 0);
  const rankInfo: MasteryRankInfo = {
    ...MASTERY_RANKS[c.rank - 1], rankIndex: c.rank - 1, currentXp: save.totalXp,
    rankFloorXp: (accountLevel(save.totalXp) - 1) * LEVEL_XP,
    nextRankXp: accountLevel(save.totalXp) * LEVEL_XP,
    progressPct: !goals.length || ready ? 100 : Math.min(99, Math.floor(100 * fraction / goals.length)),
  };
  return { c, counts, recovery, next, goals, trial, ready, rankInfo, level: accountLevel(save.totalXp) };
}

export const JOYO_COUNT = ALL_KANJI.filter(k => k.stage !== 7).length;
export const FRONTIER_COUNT = ALL_KANJI.length - JOYO_COUNT;

/** Save a successful exam before showing the ceremony, even if the tab closes. */
export function recordTrial(save: PlayerSaveData, rank: number, marks: { char: string; correct: boolean }[]) {
  const { c, ready, next, trial } = careerStatus(save);
  if (!ready || !trial || next !== rank || marks.length !== trial ||
      new Set(marks.map(m => m.char)).size !== trial ||
      !marks.every(m => c.evidence[m.char]?.verified)) return save;
  const missed = marks.filter(m => !m.correct).map(m => m.char);
  const passed = trial - missed.length >= passMark(next);
  return { ...save, career: { ...c, trialPassed: passed ? next : undefined, retry: passed ? [] : missed } };
}

export function awardPromotion(save: PlayerSaveData, moment: Milestone): PlayerSaveData {
  const { c, ready, next, trial } = careerStatus(save);
  if (!ready || moment.rank !== next || trial) return save;
  return { ...save, career: { ...c, rank: next, trialPassed: undefined, retry: undefined,
    vintage: false, frame: next, history: [...c.history, moment] } };
}
