// =============================================================================
// KUROGANE — AURA 3.0 EVIDENCE TRACKER, NORMALIZER & COMMUTATIVE MERGER
// Pure TypeScript (zero CSS/DOM dependencies).
// =============================================================================

import {
  AURA3_SET_CAP,
  type Aura3ChallengeKind,
  type Aura3PaceBucket,
  type AuraPaceCategory,
  type AuraSkillChannel,
  type HibikiListeningLevel,
  type KanjiAura3EvidenceV1,
} from '../types/aura3';
import type { KanjiProgress } from '../types/kanji';
import {
  CONDENSED_ESSENCE_ORDER,
  type EssenceId,
  type EssenceTierMap,
  type EvolutionTier,
} from './auraEssencePrototype';
import { computeStudyDayKey, getLocalTzOffsetMin } from './hlcClock';

const DAY_MS = 86_400_000;
const MIN_DELAYED_DAYS = 0.75; // 18 hours
const VALID_ESSENCE_SET = new Set<string>(CONDENSED_ESSENCE_ORDER);
const VALID_TIER_KEYS: readonly (1 | 2 | 3 | 4 | 5)[] = [1, 2, 3, 4, 5];
const VALID_CHALLENGE_KINDS = new Set<Aura3ChallengeKind>([
  'confuser_trap',
  'hard_crucible',
  'dense_grid',
  'hard_reading',
  'advanced_context',
  'kiwami',
  'blind_flawless',
]);
const VALID_SKILL_CHANNELS = new Set<AuraSkillChannel>([
  'meaning',
  'reading',
  'context',
  'listening',
  'typed_production',
  'handwriting',
  'japanese_only',
]);
const VALID_PACE_CATEGORIES: readonly AuraPaceCategory[] = [
  'meaning_mcq',
  'reading_mcq',
  'context_cloze',
  'typed_production',
  'listening',
];

export type Aura3TierHistoryMap = Partial<
  Record<EssenceId, Partial<Record<1 | 2 | 3 | 4 | 5, number>>>
>;

function clampTier(v: unknown): EvolutionTier {
  const n = typeof v === 'number' && Number.isFinite(v) ? Math.floor(v) : 0;
  return Math.max(0, Math.min(5, n)) as EvolutionTier;
}

function posInt(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
}

function posNum(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0;
}

function cleanStr(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

function toStudyDay(ts: number, tzMin?: number, rolloverHour?: number): string {
  const safe = Number.isFinite(ts) && ts > 0 ? ts : Date.now();
  return computeStudyDayKey(safe, tzMin ?? getLocalTzOffsetMin(safe), rolloverHour ?? 4);
}

function minNonZero(a: number, b: number): number {
  if (a > 0 && b > 0) return Math.min(a, b);
  return a > 0 ? a : b > 0 ? b : 0;
}

function addCappedUnique(list: readonly string[], item: string | undefined, cap: number = AURA3_SET_CAP): string[] {
  const cleaned = item ? item.trim() : '';
  if (!cleaned) return [...list];
  if (list.includes(cleaned)) return [...list];
  if (list.length >= cap) return [...list];
  return [...list, cleaned].sort();
}

function unionCappedStrings(a: readonly string[], b: readonly string[], cap: number = AURA3_SET_CAP): string[] {
  const set = new Set<string>();
  for (const s of a) {
    const c = cleanStr(s);
    if (c) set.add(c);
  }
  for (const s of b) {
    const c = cleanStr(s);
    if (c) set.add(c);
  }
  return Array.from(set).sort().slice(0, cap);
}

function unionEnum<T extends string>(a: readonly T[], b: readonly T[], allowed: Set<T>): T[] {
  const set = new Set<T>();
  for (const v of a) if (allowed.has(v)) set.add(v);
  for (const v of b) if (allowed.has(v)) set.add(v);
  return Array.from(set).sort() as T[];
}

function sanitizeStringArray(raw: unknown, cap: number = AURA3_SET_CAP): string[] {
  if (!Array.isArray(raw)) return [];
  const set = new Set<string>();
  for (const item of raw) {
    if (typeof item === 'string') {
      const c = item.trim();
      if (c) set.add(c);
    }
  }
  return Array.from(set).sort().slice(0, cap);
}

function sanitizeTierRecord(raw: unknown): Partial<Record<EssenceId, EvolutionTier>> {
  const out: Partial<Record<EssenceId, EvolutionTier>> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!VALID_ESSENCE_SET.has(k)) continue;
    const t = clampTier(v);
    if (t > 0) out[k as EssenceId] = t;
  }
  return out;
}

function sanitizeTimeRecord(raw: unknown): Partial<Record<EssenceId, number>> {
  const out: Partial<Record<EssenceId, number>> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!VALID_ESSENCE_SET.has(k)) continue;
    const t = posInt(v);
    if (t > 0) out[k as EssenceId] = t;
  }
  return out;
}

function sanitizeTierHistory(raw: unknown): Aura3TierHistoryMap {
  const out: Aura3TierHistoryMap = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!VALID_ESSENCE_SET.has(k) || !v || typeof v !== 'object') continue;
    const entry: Partial<Record<1 | 2 | 3 | 4 | 5, number>> = {};
    let hasAny = false;
    for (const tierKey of VALID_TIER_KEYS) {
      const ts = posInt((v as Record<string, unknown>)[String(tierKey)]);
      if (ts > 0) {
        entry[tierKey] = ts;
        hasAny = true;
      }
    }
    if (hasAny) out[k as EssenceId] = entry;
  }
  return out;
}

function mergeTierHistory(
  a?: Aura3TierHistoryMap,
  b?: Aura3TierHistoryMap
): Aura3TierHistoryMap {
  const out: Aura3TierHistoryMap = {};
  for (const id of CONDENSED_ESSENCE_ORDER) {
    const ha = a?.[id];
    const hb = b?.[id];
    if (!ha && !hb) continue;
    const entry: Partial<Record<1 | 2 | 3 | 4 | 5, number>> = {};
    let hasAny = false;
    for (const tierKey of VALID_TIER_KEYS) {
      const ts = minNonZero(posInt(ha?.[tierKey]), posInt(hb?.[tierKey]));
      if (ts > 0) {
        entry[tierKey] = ts;
        hasAny = true;
      }
    }
    if (hasAny) out[id] = entry;
  }
  return out;
}

export function createEmptyAura3Evidence(): KanjiAura3EvidenceV1 {
  return {
    schema: 1,
    peakTiers: {},
    peakEarnedAt: {},
    tierHistory: {},
    legacyPreservedTiers: {},
    bootstrappedFromLegacy: false,
    firstVerifiedCleanAt: 0,
    lastVerifiedCleanAt: 0,
    meaning: {
      cleanCount: 0,
      distinctDayCount: 0,
      lastDay: '',
      firstCleanAt: 0,
      lastCleanAt: 0,
      maxGapDays: 0,
      masteredKeys: [],
    },
    context: {
      cleanCount: 0,
      contextIds: [],
      wordKeys: [],
      senseKeys: [],
      distinctDayCount: 0,
      lastDay: '',
      firstCleanAt: 0,
      lastCleanAt: 0,
      maxGapDays: 0,
    },
    pace: {
      buckets: {},
      fastDistinctDayCount: 0,
      lastFastDay: '',
    },
    solaris: {
      independentCleanCount: 0,
      independentAttemptCount: 0,
      distinctDayCount: 0,
      lastDay: '',
      firstCleanAt: 0,
      lastCleanAt: 0,
      maxGapDays: 0,
      currentCleanStreak: 0,
      bestCleanStreak: 0,
    },
    challenge: {
      clearCount: 0,
      scoreSum: 0,
      attemptCount: 0,
      kinds: [],
      distinctDayCount: 0,
      lastDay: '',
      firstCleanAt: 0,
      lastCleanAt: 0,
      maxGapDays: 0,
    },
    reading: {
      cleanCount: 0,
      canonicalKeys: [],
      vocabWordKeys: [],
      unfamiliarCleanCount: 0,
      distinctDayCount: 0,
      lastDay: '',
      firstCleanAt: 0,
      lastCleanAt: 0,
      maxGapDays: 0,
    },
    hibiki: {
      cleanCount: 0,
      isolatedCleanCount: 0,
      shortLineCleanCount: 0,
      unfamiliarSentenceCleanCount: 0,
      richSpeechCleanCount: 0,
      contextIds: [],
      distinctDayCount: 0,
      lastDay: '',
      firstCleanAt: 0,
      lastCleanAt: 0,
      maxGapDays: 0,
    },
    mercury: {
      cleanCount: 0,
      targetKeys: [],
      distinctDayCount: 0,
      lastDay: '',
      firstCleanAt: 0,
      lastCleanAt: 0,
      maxGapDays: 0,
    },
    eclipse: {
      verifiedStruggleOrigin: false,
      struggleMissPeak: 0,
      struggleFirstAt: 0,
      activeFailStreak: 0,
      relapseCount: 0,
      postStruggleCleanCount: 0,
      postStruggleDistinctDayCount: 0,
      postStruggleLastDay: '',
      postStruggleFirstRecoveryAt: 0,
      postStruggleLastRecoveryAt: 0,
      postStruggleMaxGapDays: 0,
    },
    sumi: {
      blindPassCount: 0,
      blindAttemptCount: 0,
      flawlessPassCount: 0,
      meaningPassCount: 0,
      kanaPassCount: 0,
      bestAccuracy: 0,
      distinctDayCount: 0,
      lastDay: '',
      firstPassAt: 0,
      lastPassAt: 0,
      maxGapDays: 0,
    },
    quasar: {
      channels: [],
      unfamiliarTransferCount: 0,
      distinctDayCount: 0,
      lastDay: '',
      firstCleanAt: 0,
      lastCleanAt: 0,
      maxGapDays: 0,
      kiwamiCleared: false,
    },
    singularity: {
      d1Count: 0,
      d7Count: 0,
      d30Count: 0,
      d90Count: 0,
      d180Count: 0,
      d365Count: 0,
      maxObservedGapDays: 0,
      firstDelayedAt: 0,
      lastDelayedAt: 0,
      lastTestedAt: 0,
    },
    kotodama: {
      jpOnlyCleanCount: 0,
      clueCleanCount: 0,
      sentenceCleanCount: 0,
      nuanceCleanCount: 0,
      contextIds: [],
      canonicalReadingsProved: false,
      distinctDayCount: 0,
      lastDay: '',
      firstCleanAt: 0,
      lastCleanAt: 0,
      maxGapDays: 0,
    },
    kiwami: {
      bestScore: 0,
      attemptCount: 0,
      passCount: 0,
      mastered: false,
      firstPassAt: 0,
      lastPassAt: 0,
    },
  };
}

function normalizePaceBucket(raw: unknown): Aura3PaceBucket | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const b = raw as Record<string, unknown>;
  const cleanCount = posInt(b.cleanCount);
  const fastCount = posInt(b.fastCount);
  const ewma = posNum(b.ewmaPaceRatio);
  const firstFastAt = posInt(b.firstFastAt);
  const lastFastAt = posInt(b.lastFastAt);
  const maxFastGapDays = posNum(b.maxFastGapDays);
  if (cleanCount === 0 && fastCount === 0) return undefined;
  return {
    cleanCount,
    fastCount,
    ewmaPaceRatio: ewma > 0 ? Math.max(0.2, Math.min(3.5, ewma)) : 1.0,
    firstFastAt,
    lastFastAt,
    maxFastGapDays,
  };
}

export function normalizeAura3Evidence(raw: unknown): KanjiAura3EvidenceV1 {
  const e = createEmptyAura3Evidence();
  if (!raw || typeof raw !== 'object') return e;
  const r = raw as Record<string, unknown>;

  e.peakTiers = sanitizeTierRecord(r.peakTiers);
  e.peakEarnedAt = sanitizeTimeRecord(r.peakEarnedAt);
  e.tierHistory = sanitizeTierHistory(r.tierHistory);
  e.legacyPreservedTiers = sanitizeTierRecord(r.legacyPreservedTiers);
  // P.S. #6: Strip old grandfathered peakTiers that lack genuine Aura 3.0 tierHistory backing.
  for (const id of CONDENSED_ESSENCE_ORDER) {
    const peak = e.peakTiers[id] ?? 0;
    const legacy = e.legacyPreservedTiers[id] ?? 0;
    if (peak > 0 && legacy >= peak && !e.tierHistory?.[id]?.[peak as 1 | 2 | 3 | 4 | 5]) {
      delete e.peakTiers[id];
      if (e.peakEarnedAt) delete e.peakEarnedAt[id];
    }
  }
  e.bootstrappedFromLegacy = r.bootstrappedFromLegacy === true;
  e.firstVerifiedCleanAt = posInt(r.firstVerifiedCleanAt);
  e.lastVerifiedCleanAt = posInt(r.lastVerifiedCleanAt);
  e.recentAttemptIds = sanitizeStringArray(r.recentAttemptIds, 48);

  const m = (r.meaning ?? {}) as Record<string, unknown>;
  const mWeighted = posNum(m.weightedScore);
  e.meaning = {
    cleanCount: posInt(m.cleanCount),
    ...(mWeighted > 0 ? { weightedScore: mWeighted } : {}),
    distinctDayCount: posInt(m.distinctDayCount),
    lastDay: cleanStr(m.lastDay),
    firstCleanAt: posInt(m.firstCleanAt),
    lastCleanAt: posInt(m.lastCleanAt),
    maxGapDays: posNum(m.maxGapDays),
    masteredKeys: sanitizeStringArray(m.masteredKeys),
  };

  const ctx = (r.context ?? {}) as Record<string, unknown>;
  const ctxWeighted = posNum(ctx.weightedScore);
  e.context = {
    cleanCount: posInt(ctx.cleanCount),
    ...(ctxWeighted > 0 ? { weightedScore: ctxWeighted } : {}),
    contextIds: sanitizeStringArray(ctx.contextIds),
    wordKeys: sanitizeStringArray(ctx.wordKeys),
    senseKeys: sanitizeStringArray(ctx.senseKeys),
    distinctDayCount: posInt(ctx.distinctDayCount),
    lastDay: cleanStr(ctx.lastDay),
    firstCleanAt: posInt(ctx.firstCleanAt),
    lastCleanAt: posInt(ctx.lastCleanAt),
    maxGapDays: posNum(ctx.maxGapDays),
  };

  const pace = (r.pace ?? {}) as Record<string, unknown>;
  const rawBuckets = (pace.buckets ?? {}) as Record<string, unknown>;
  const buckets: Partial<Record<AuraPaceCategory, Aura3PaceBucket>> = {};
  for (const cat of VALID_PACE_CATEGORIES) {
    const nb = normalizePaceBucket(rawBuckets[cat]);
    if (nb) buckets[cat] = nb;
  }
  e.pace = {
    buckets,
    fastDistinctDayCount: posInt(pace.fastDistinctDayCount),
    lastFastDay: cleanStr(pace.lastFastDay),
  };

  const sol = (r.solaris ?? {}) as Record<string, unknown>;
  const solWeighted = posNum(sol.weightedScore);
  e.solaris = {
    independentCleanCount: posInt(sol.independentCleanCount),
    independentAttemptCount: posInt(sol.independentAttemptCount),
    ...(solWeighted > 0 ? { weightedScore: solWeighted } : {}),
    distinctDayCount: posInt(sol.distinctDayCount),
    lastDay: cleanStr(sol.lastDay),
    firstCleanAt: posInt(sol.firstCleanAt),
    lastCleanAt: posInt(sol.lastCleanAt),
    maxGapDays: posNum(sol.maxGapDays),
    currentCleanStreak: posInt(sol.currentCleanStreak),
    bestCleanStreak: posInt(sol.bestCleanStreak),
  };

  const ch = (r.challenge ?? {}) as Record<string, unknown>;
  const kinds = Array.isArray(ch.kinds)
    ? unionEnum(ch.kinds as Aura3ChallengeKind[], [], VALID_CHALLENGE_KINDS)
    : [];
  e.challenge = {
    clearCount: posInt(ch.clearCount),
    scoreSum: posNum(ch.scoreSum),
    attemptCount: posInt(ch.attemptCount),
    kinds,
    distinctDayCount: posInt(ch.distinctDayCount),
    lastDay: cleanStr(ch.lastDay),
    firstCleanAt: posInt(ch.firstCleanAt),
    lastCleanAt: posInt(ch.lastCleanAt),
    maxGapDays: posNum(ch.maxGapDays),
  };

  const rd = (r.reading ?? {}) as Record<string, unknown>;
  const rdWeighted = posNum(rd.weightedScore);
  e.reading = {
    cleanCount: posInt(rd.cleanCount),
    ...(rdWeighted > 0 ? { weightedScore: rdWeighted } : {}),
    canonicalKeys: sanitizeStringArray(rd.canonicalKeys),
    vocabWordKeys: sanitizeStringArray(rd.vocabWordKeys),
    unfamiliarCleanCount: posInt(rd.unfamiliarCleanCount),
    distinctDayCount: posInt(rd.distinctDayCount),
    lastDay: cleanStr(rd.lastDay),
    firstCleanAt: posInt(rd.firstCleanAt),
    lastCleanAt: posInt(rd.lastCleanAt),
    maxGapDays: posNum(rd.maxGapDays),
  };

  const hb = (r.hibiki ?? {}) as Record<string, unknown>;
  const hbWeighted = posNum(hb.weightedScore);
  e.hibiki = {
    cleanCount: posInt(hb.cleanCount),
    ...(hbWeighted > 0 ? { weightedScore: hbWeighted } : {}),
    isolatedCleanCount: posInt(hb.isolatedCleanCount),
    shortLineCleanCount: posInt(hb.shortLineCleanCount),
    unfamiliarSentenceCleanCount: posInt(hb.unfamiliarSentenceCleanCount),
    richSpeechCleanCount: posInt(hb.richSpeechCleanCount),
    contextIds: sanitizeStringArray(hb.contextIds),
    distinctDayCount: posInt(hb.distinctDayCount),
    lastDay: cleanStr(hb.lastDay),
    firstCleanAt: posInt(hb.firstCleanAt),
    lastCleanAt: posInt(hb.lastCleanAt),
    maxGapDays: posNum(hb.maxGapDays),
  };

  const mc = (r.mercury ?? {}) as Record<string, unknown>;
  const mcWeighted = posNum(mc.weightedScore);
  e.mercury = {
    cleanCount: posInt(mc.cleanCount),
    ...(mcWeighted > 0 ? { weightedScore: mcWeighted } : {}),
    targetKeys: sanitizeStringArray(mc.targetKeys),
    distinctDayCount: posInt(mc.distinctDayCount),
    lastDay: cleanStr(mc.lastDay),
    firstCleanAt: posInt(mc.firstCleanAt),
    lastCleanAt: posInt(mc.lastCleanAt),
    maxGapDays: posNum(mc.maxGapDays),
  };

  const ec = (r.eclipse ?? {}) as Record<string, unknown>;
  const ecWeighted = posNum(ec.weightedScore);
  const origin = cleanStr(ec.struggleModeOrigin);
  e.eclipse = {
    verifiedStruggleOrigin: ec.verifiedStruggleOrigin === true,
    struggleModeOrigin: origin || undefined,
    struggleMissPeak: posInt(ec.struggleMissPeak),
    struggleFirstAt: posInt(ec.struggleFirstAt),
    activeFailStreak: posInt(ec.activeFailStreak),
    relapseCount: posInt(ec.relapseCount),
    postStruggleCleanCount: posInt(ec.postStruggleCleanCount),
    ...(ecWeighted > 0 ? { weightedScore: ecWeighted } : {}),
    postStruggleDistinctDayCount: posInt(ec.postStruggleDistinctDayCount),
    postStruggleLastDay: cleanStr(ec.postStruggleLastDay),
    postStruggleFirstRecoveryAt: posInt(ec.postStruggleFirstRecoveryAt),
    postStruggleLastRecoveryAt: posInt(ec.postStruggleLastRecoveryAt),
    postStruggleMaxGapDays: posNum(ec.postStruggleMaxGapDays),
  };

  const sm = (r.sumi ?? {}) as Record<string, unknown>;
  const smWeighted = posNum(sm.weightedScore);
  e.sumi = {
    blindPassCount: posInt(sm.blindPassCount),
    ...(smWeighted > 0 ? { weightedScore: smWeighted } : {}),
    blindAttemptCount: posInt(sm.blindAttemptCount),
    flawlessPassCount: posInt(sm.flawlessPassCount),
    meaningPassCount: posInt(sm.meaningPassCount),
    kanaPassCount: posInt(sm.kanaPassCount),
    bestAccuracy: Math.min(100, posNum(sm.bestAccuracy)),
    distinctDayCount: posInt(sm.distinctDayCount),
    lastDay: cleanStr(sm.lastDay),
    firstPassAt: posInt(sm.firstPassAt),
    lastPassAt: posInt(sm.lastPassAt),
    maxGapDays: posNum(sm.maxGapDays),
  };

  const q = (r.quasar ?? {}) as Record<string, unknown>;
  const qWeighted = posNum(q.weightedScore);
  const channels = Array.isArray(q.channels)
    ? unionEnum(q.channels as AuraSkillChannel[], [], VALID_SKILL_CHANNELS)
    : [];
  e.quasar = {
    channels,
    unfamiliarTransferCount: posInt(q.unfamiliarTransferCount),
    ...(qWeighted > 0 ? { weightedScore: qWeighted } : {}),
    distinctDayCount: posInt(q.distinctDayCount),
    lastDay: cleanStr(q.lastDay),
    firstCleanAt: posInt(q.firstCleanAt),
    lastCleanAt: posInt(q.lastCleanAt),
    maxGapDays: posNum(q.maxGapDays),
    kiwamiCleared: q.kiwamiCleared === true,
  };

  const sg = (r.singularity ?? {}) as Record<string, unknown>;
  e.singularity = {
    d1Count: posInt(sg.d1Count),
    d7Count: posInt(sg.d7Count),
    d30Count: posInt(sg.d30Count),
    d90Count: posInt(sg.d90Count),
    d180Count: posInt(sg.d180Count),
    d365Count: posInt(sg.d365Count),
    maxObservedGapDays: posNum(sg.maxObservedGapDays),
    firstDelayedAt: posInt(sg.firstDelayedAt),
    lastDelayedAt: posInt(sg.lastDelayedAt),
    lastTestedAt: posInt(sg.lastTestedAt),
  };

  const kt = (r.kotodama ?? {}) as Record<string, unknown>;
  const ktWeighted = posNum(kt.weightedScore);
  e.kotodama = {
    jpOnlyCleanCount: posInt(kt.jpOnlyCleanCount),
    ...(ktWeighted > 0 ? { weightedScore: ktWeighted } : {}),
    clueCleanCount: posInt(kt.clueCleanCount),
    sentenceCleanCount: posInt(kt.sentenceCleanCount),
    nuanceCleanCount: posInt(kt.nuanceCleanCount),
    contextIds: sanitizeStringArray(kt.contextIds),
    canonicalReadingsProved: kt.canonicalReadingsProved === true,
    distinctDayCount: posInt(kt.distinctDayCount),
    lastDay: cleanStr(kt.lastDay),
    firstCleanAt: posInt(kt.firstCleanAt),
    lastCleanAt: posInt(kt.lastCleanAt),
    maxGapDays: posNum(kt.maxGapDays),
  };

  const kw = (r.kiwami ?? {}) as Record<string, unknown>;
  e.kiwami = {
    bestScore: Math.min(100, posNum(kw.bestScore)),
    attemptCount: posInt(kw.attemptCount),
    passCount: posInt(kw.passCount),
    mastered: kw.mastered === true,
    firstPassAt: posInt(kw.firstPassAt),
    lastPassAt: posInt(kw.lastPassAt),
  };

  return e;
}

function mergePaceBucket(a?: Aura3PaceBucket, b?: Aura3PaceBucket): Aura3PaceBucket | undefined {
  if (!a && !b) return undefined;
  if (!a) return { ...b! };
  if (!b) return { ...a };
  const newer =
    a.lastFastAt !== b.lastFastAt
      ? a.lastFastAt > b.lastFastAt
        ? a
        : b
      : a.ewmaPaceRatio <= b.ewmaPaceRatio
        ? a
        : b;
  return {
    cleanCount: Math.max(a.cleanCount, b.cleanCount),
    fastCount: Math.max(a.fastCount, b.fastCount),
    ewmaPaceRatio: newer.ewmaPaceRatio,
    firstFastAt: minNonZero(a.firstFastAt, b.firstFastAt),
    lastFastAt: Math.max(a.lastFastAt, b.lastFastAt),
    maxFastGapDays: Math.max(a.maxFastGapDays, b.maxFastGapDays),
  };
}

/**
 * Commutative, idempotent, monotonic merge for multi-device Aura 3.0 sync.
 * mergeAura3Evidence(a, b) is deeply equal to mergeAura3Evidence(b, a).
 */
export function mergeAura3Evidence(
  rawA: KanjiAura3EvidenceV1 | undefined,
  rawB: KanjiAura3EvidenceV1 | undefined
): KanjiAura3EvidenceV1 {
  const a = normalizeAura3Evidence(rawA);
  const b = normalizeAura3Evidence(rawB);
  const out = createEmptyAura3Evidence();

  out.tierHistory = mergeTierHistory(a.tierHistory, b.tierHistory);
  for (const id of CONDENSED_ESSENCE_ORDER) {
    const tA = a.peakTiers[id] ?? 0;
    const tB = b.peakTiers[id] ?? 0;
    const peak = Math.max(tA, tB) as EvolutionTier;
    if (peak > 0) {
      out.peakTiers[id] = peak;
      const fromHistory = out.tierHistory[id]?.[peak as 1 | 2 | 3 | 4 | 5] ?? 0;
      const earned =
        fromHistory > 0
          ? fromHistory
          : tA !== tB
            ? tA > tB
              ? posInt(a.peakEarnedAt?.[id])
              : posInt(b.peakEarnedAt?.[id])
            : minNonZero(posInt(a.peakEarnedAt?.[id]), posInt(b.peakEarnedAt?.[id]));
      if (earned > 0) out.peakEarnedAt![id] = earned;
    }
    const legacy = Math.max(
      a.legacyPreservedTiers?.[id] ?? 0,
      b.legacyPreservedTiers?.[id] ?? 0
    ) as EvolutionTier;
    if (legacy > 0) out.legacyPreservedTiers![id] = legacy;
  }

  const mergeDistinctDays = (
    countA: number,
    dayA: string,
    countB: number,
    dayB: string
  ): number => {
    const base = Math.max(countA, countB);
    return dayA && dayB && dayA !== dayB ? Math.max(base, 2) : base;
  };

  out.bootstrappedFromLegacy = Boolean(a.bootstrappedFromLegacy || b.bootstrappedFromLegacy);
  out.firstVerifiedCleanAt = minNonZero(a.firstVerifiedCleanAt, b.firstVerifiedCleanAt);
  out.lastVerifiedCleanAt = Math.max(a.lastVerifiedCleanAt, b.lastVerifiedCleanAt);
  const mergedAttemptIds = unionCappedStrings(a.recentAttemptIds ?? [], b.recentAttemptIds ?? [], 48);
  if (mergedAttemptIds.length > 0) out.recentAttemptIds = mergedAttemptIds;

  const mergeW = (countA: number, countB: number, wa?: number, wb?: number) => {
    const effA = typeof wa === 'number' && wa > 0 ? wa : countA;
    const effB = typeof wb === 'number' && wb > 0 ? wb : countB;
    const mx = Math.max(effA, effB);
    return mx > 0 && (wa !== undefined || wb !== undefined) ? { weightedScore: Number(mx.toFixed(3)) } : {};
  };

  out.meaning = {
    cleanCount: Math.max(a.meaning.cleanCount, b.meaning.cleanCount),
    ...mergeW(a.meaning.cleanCount, b.meaning.cleanCount, a.meaning.weightedScore, b.meaning.weightedScore),
    distinctDayCount: mergeDistinctDays(
      a.meaning.distinctDayCount,
      a.meaning.lastDay,
      b.meaning.distinctDayCount,
      b.meaning.lastDay
    ),
    lastDay: a.meaning.lastDay >= b.meaning.lastDay ? a.meaning.lastDay : b.meaning.lastDay,
    firstCleanAt: minNonZero(a.meaning.firstCleanAt, b.meaning.firstCleanAt),
    lastCleanAt: Math.max(a.meaning.lastCleanAt, b.meaning.lastCleanAt),
    maxGapDays: Math.max(a.meaning.maxGapDays, b.meaning.maxGapDays),
    masteredKeys: unionCappedStrings(a.meaning.masteredKeys, b.meaning.masteredKeys),
  };

  out.context = {
    cleanCount: Math.max(a.context.cleanCount, b.context.cleanCount),
    ...mergeW(a.context.cleanCount, b.context.cleanCount, a.context.weightedScore, b.context.weightedScore),
    contextIds: unionCappedStrings(a.context.contextIds, b.context.contextIds),
    wordKeys: unionCappedStrings(a.context.wordKeys, b.context.wordKeys),
    senseKeys: unionCappedStrings(a.context.senseKeys, b.context.senseKeys),
    distinctDayCount: mergeDistinctDays(
      a.context.distinctDayCount,
      a.context.lastDay,
      b.context.distinctDayCount,
      b.context.lastDay
    ),
    lastDay: a.context.lastDay >= b.context.lastDay ? a.context.lastDay : b.context.lastDay,
    firstCleanAt: minNonZero(a.context.firstCleanAt, b.context.firstCleanAt),
    lastCleanAt: Math.max(a.context.lastCleanAt, b.context.lastCleanAt),
    maxGapDays: Math.max(a.context.maxGapDays, b.context.maxGapDays),
  };

  const mergedBuckets: Partial<Record<AuraPaceCategory, Aura3PaceBucket>> = {};
  for (const cat of VALID_PACE_CATEGORIES) {
    const mb = mergePaceBucket(a.pace.buckets[cat], b.pace.buckets[cat]);
    if (mb) mergedBuckets[cat] = mb;
  }
  out.pace = {
    buckets: mergedBuckets,
    fastDistinctDayCount: mergeDistinctDays(
      a.pace.fastDistinctDayCount,
      a.pace.lastFastDay,
      b.pace.fastDistinctDayCount,
      b.pace.lastFastDay
    ),
    lastFastDay: a.pace.lastFastDay >= b.pace.lastFastDay ? a.pace.lastFastDay : b.pace.lastFastDay,
  };

  const solNewer =
    a.solaris.lastCleanAt !== b.solaris.lastCleanAt
      ? a.solaris.lastCleanAt > b.solaris.lastCleanAt
        ? a.solaris
        : b.solaris
      : a.solaris.currentCleanStreak >= b.solaris.currentCleanStreak
        ? a.solaris
        : b.solaris;
  out.solaris = {
    independentCleanCount: Math.max(a.solaris.independentCleanCount, b.solaris.independentCleanCount),
    independentAttemptCount: Math.max(
      a.solaris.independentAttemptCount,
      b.solaris.independentAttemptCount
    ),
    ...mergeW(a.solaris.independentCleanCount, b.solaris.independentCleanCount, a.solaris.weightedScore, b.solaris.weightedScore),
    distinctDayCount: mergeDistinctDays(
      a.solaris.distinctDayCount,
      a.solaris.lastDay,
      b.solaris.distinctDayCount,
      b.solaris.lastDay
    ),
    lastDay: a.solaris.lastDay >= b.solaris.lastDay ? a.solaris.lastDay : b.solaris.lastDay,
    firstCleanAt: minNonZero(a.solaris.firstCleanAt, b.solaris.firstCleanAt),
    lastCleanAt: Math.max(a.solaris.lastCleanAt, b.solaris.lastCleanAt),
    maxGapDays: Math.max(a.solaris.maxGapDays, b.solaris.maxGapDays),
    currentCleanStreak: solNewer.currentCleanStreak,
    bestCleanStreak: Math.max(a.solaris.bestCleanStreak, b.solaris.bestCleanStreak),
  };

  out.challenge = {
    clearCount: Math.max(a.challenge.clearCount, b.challenge.clearCount),
    scoreSum: Math.max(a.challenge.scoreSum, b.challenge.scoreSum),
    attemptCount: Math.max(a.challenge.attemptCount, b.challenge.attemptCount),
    kinds: unionEnum(a.challenge.kinds, b.challenge.kinds, VALID_CHALLENGE_KINDS),
    distinctDayCount: mergeDistinctDays(
      a.challenge.distinctDayCount,
      a.challenge.lastDay,
      b.challenge.distinctDayCount,
      b.challenge.lastDay
    ),
    lastDay: a.challenge.lastDay >= b.challenge.lastDay ? a.challenge.lastDay : b.challenge.lastDay,
    firstCleanAt: minNonZero(a.challenge.firstCleanAt, b.challenge.firstCleanAt),
    lastCleanAt: Math.max(a.challenge.lastCleanAt, b.challenge.lastCleanAt),
    maxGapDays: Math.max(a.challenge.maxGapDays, b.challenge.maxGapDays),
  };

  out.reading = {
    cleanCount: Math.max(a.reading.cleanCount, b.reading.cleanCount),
    ...mergeW(a.reading.cleanCount, b.reading.cleanCount, a.reading.weightedScore, b.reading.weightedScore),
    canonicalKeys: unionCappedStrings(a.reading.canonicalKeys, b.reading.canonicalKeys),
    vocabWordKeys: unionCappedStrings(a.reading.vocabWordKeys, b.reading.vocabWordKeys),
    unfamiliarCleanCount: Math.max(a.reading.unfamiliarCleanCount, b.reading.unfamiliarCleanCount),
    distinctDayCount: mergeDistinctDays(
      a.reading.distinctDayCount,
      a.reading.lastDay,
      b.reading.distinctDayCount,
      b.reading.lastDay
    ),
    lastDay: a.reading.lastDay >= b.reading.lastDay ? a.reading.lastDay : b.reading.lastDay,
    firstCleanAt: minNonZero(a.reading.firstCleanAt, b.reading.firstCleanAt),
    lastCleanAt: Math.max(a.reading.lastCleanAt, b.reading.lastCleanAt),
    maxGapDays: Math.max(a.reading.maxGapDays, b.reading.maxGapDays),
  };

  out.hibiki = {
    cleanCount: Math.max(a.hibiki.cleanCount, b.hibiki.cleanCount),
    ...mergeW(a.hibiki.cleanCount, b.hibiki.cleanCount, a.hibiki.weightedScore, b.hibiki.weightedScore),
    isolatedCleanCount: Math.max(a.hibiki.isolatedCleanCount, b.hibiki.isolatedCleanCount),
    shortLineCleanCount: Math.max(a.hibiki.shortLineCleanCount, b.hibiki.shortLineCleanCount),
    unfamiliarSentenceCleanCount: Math.max(
      a.hibiki.unfamiliarSentenceCleanCount,
      b.hibiki.unfamiliarSentenceCleanCount
    ),
    richSpeechCleanCount: Math.max(a.hibiki.richSpeechCleanCount, b.hibiki.richSpeechCleanCount),
    contextIds: unionCappedStrings(a.hibiki.contextIds, b.hibiki.contextIds),
    distinctDayCount: mergeDistinctDays(
      a.hibiki.distinctDayCount,
      a.hibiki.lastDay,
      b.hibiki.distinctDayCount,
      b.hibiki.lastDay
    ),
    lastDay: a.hibiki.lastDay >= b.hibiki.lastDay ? a.hibiki.lastDay : b.hibiki.lastDay,
    firstCleanAt: minNonZero(a.hibiki.firstCleanAt, b.hibiki.firstCleanAt),
    lastCleanAt: Math.max(a.hibiki.lastCleanAt, b.hibiki.lastCleanAt),
    maxGapDays: Math.max(a.hibiki.maxGapDays, b.hibiki.maxGapDays),
  };

  out.mercury = {
    cleanCount: Math.max(a.mercury.cleanCount, b.mercury.cleanCount),
    ...mergeW(a.mercury.cleanCount, b.mercury.cleanCount, a.mercury.weightedScore, b.mercury.weightedScore),
    targetKeys: unionCappedStrings(a.mercury.targetKeys, b.mercury.targetKeys),
    distinctDayCount: mergeDistinctDays(
      a.mercury.distinctDayCount,
      a.mercury.lastDay,
      b.mercury.distinctDayCount,
      b.mercury.lastDay
    ),
    lastDay: a.mercury.lastDay >= b.mercury.lastDay ? a.mercury.lastDay : b.mercury.lastDay,
    firstCleanAt: minNonZero(a.mercury.firstCleanAt, b.mercury.firstCleanAt),
    lastCleanAt: Math.max(a.mercury.lastCleanAt, b.mercury.lastCleanAt),
    maxGapDays: Math.max(a.mercury.maxGapDays, b.mercury.maxGapDays),
  };

  const aOrig = a.eclipse.struggleModeOrigin ?? '';
  const bOrig = b.eclipse.struggleModeOrigin ?? '';
  const pickOrigin =
    a.eclipse.struggleFirstAt !== b.eclipse.struggleFirstAt &&
    a.eclipse.struggleFirstAt > 0 &&
    b.eclipse.struggleFirstAt > 0
      ? a.eclipse.struggleFirstAt < b.eclipse.struggleFirstAt
        ? aOrig || bOrig
        : bOrig || aOrig
      : aOrig && bOrig
        ? aOrig <= bOrig
          ? aOrig
          : bOrig
        : aOrig || bOrig;
  const ecNewerTsA = Math.max(a.eclipse.struggleFirstAt, a.eclipse.postStruggleLastRecoveryAt);
  const ecNewerTsB = Math.max(b.eclipse.struggleFirstAt, b.eclipse.postStruggleLastRecoveryAt);
  out.eclipse = {
    verifiedStruggleOrigin: Boolean(
      a.eclipse.verifiedStruggleOrigin || b.eclipse.verifiedStruggleOrigin
    ),
    struggleModeOrigin: pickOrigin || undefined,
    struggleMissPeak: Math.max(a.eclipse.struggleMissPeak, b.eclipse.struggleMissPeak),
    struggleFirstAt: minNonZero(a.eclipse.struggleFirstAt, b.eclipse.struggleFirstAt),
    activeFailStreak:
      ecNewerTsA !== ecNewerTsB
        ? ecNewerTsA > ecNewerTsB
          ? a.eclipse.activeFailStreak
          : b.eclipse.activeFailStreak
        : Math.max(a.eclipse.activeFailStreak, b.eclipse.activeFailStreak),
    relapseCount: Math.max(a.eclipse.relapseCount, b.eclipse.relapseCount),
    postStruggleCleanCount: Math.max(
      a.eclipse.postStruggleCleanCount,
      b.eclipse.postStruggleCleanCount
    ),
    ...mergeW(a.eclipse.postStruggleCleanCount, b.eclipse.postStruggleCleanCount, a.eclipse.weightedScore, b.eclipse.weightedScore),
    postStruggleDistinctDayCount: mergeDistinctDays(
      a.eclipse.postStruggleDistinctDayCount,
      a.eclipse.postStruggleLastDay,
      b.eclipse.postStruggleDistinctDayCount,
      b.eclipse.postStruggleLastDay
    ),
    postStruggleLastDay:
      a.eclipse.postStruggleLastDay >= b.eclipse.postStruggleLastDay
        ? a.eclipse.postStruggleLastDay
        : b.eclipse.postStruggleLastDay,
    postStruggleFirstRecoveryAt: minNonZero(
      a.eclipse.postStruggleFirstRecoveryAt,
      b.eclipse.postStruggleFirstRecoveryAt
    ),
    postStruggleLastRecoveryAt: Math.max(
      a.eclipse.postStruggleLastRecoveryAt,
      b.eclipse.postStruggleLastRecoveryAt
    ),
    postStruggleMaxGapDays: Math.max(
      a.eclipse.postStruggleMaxGapDays,
      b.eclipse.postStruggleMaxGapDays
    ),
  };

  out.sumi = {
    blindPassCount: Math.max(a.sumi.blindPassCount, b.sumi.blindPassCount),
    ...mergeW(a.sumi.blindPassCount, b.sumi.blindPassCount, a.sumi.weightedScore, b.sumi.weightedScore),
    blindAttemptCount: Math.max(a.sumi.blindAttemptCount, b.sumi.blindAttemptCount),
    flawlessPassCount: Math.max(a.sumi.flawlessPassCount, b.sumi.flawlessPassCount),
    meaningPassCount: Math.max(a.sumi.meaningPassCount, b.sumi.meaningPassCount),
    kanaPassCount: Math.max(a.sumi.kanaPassCount, b.sumi.kanaPassCount),
    bestAccuracy: Math.max(a.sumi.bestAccuracy, b.sumi.bestAccuracy),
    distinctDayCount: mergeDistinctDays(
      a.sumi.distinctDayCount,
      a.sumi.lastDay,
      b.sumi.distinctDayCount,
      b.sumi.lastDay
    ),
    lastDay: a.sumi.lastDay >= b.sumi.lastDay ? a.sumi.lastDay : b.sumi.lastDay,
    firstPassAt: minNonZero(a.sumi.firstPassAt, b.sumi.firstPassAt),
    lastPassAt: Math.max(a.sumi.lastPassAt, b.sumi.lastPassAt),
    maxGapDays: Math.max(a.sumi.maxGapDays, b.sumi.maxGapDays),
  };

  out.quasar = {
    channels: unionEnum(a.quasar.channels, b.quasar.channels, VALID_SKILL_CHANNELS),
    unfamiliarTransferCount: Math.max(
      a.quasar.unfamiliarTransferCount,
      b.quasar.unfamiliarTransferCount
    ),
    ...mergeW(a.quasar.unfamiliarTransferCount, b.quasar.unfamiliarTransferCount, a.quasar.weightedScore, b.quasar.weightedScore),
    distinctDayCount: mergeDistinctDays(
      a.quasar.distinctDayCount,
      a.quasar.lastDay,
      b.quasar.distinctDayCount,
      b.quasar.lastDay
    ),
    lastDay: a.quasar.lastDay >= b.quasar.lastDay ? a.quasar.lastDay : b.quasar.lastDay,
    firstCleanAt: minNonZero(a.quasar.firstCleanAt, b.quasar.firstCleanAt),
    lastCleanAt: Math.max(a.quasar.lastCleanAt, b.quasar.lastCleanAt),
    maxGapDays: Math.max(a.quasar.maxGapDays, b.quasar.maxGapDays),
    kiwamiCleared: Boolean(a.quasar.kiwamiCleared || b.quasar.kiwamiCleared),
  };

  out.singularity = {
    d1Count: Math.max(a.singularity.d1Count, b.singularity.d1Count),
    d7Count: Math.max(a.singularity.d7Count, b.singularity.d7Count),
    d30Count: Math.max(a.singularity.d30Count, b.singularity.d30Count),
    d90Count: Math.max(a.singularity.d90Count, b.singularity.d90Count),
    d180Count: Math.max(a.singularity.d180Count, b.singularity.d180Count),
    d365Count: Math.max(a.singularity.d365Count, b.singularity.d365Count),
    maxObservedGapDays: Math.max(a.singularity.maxObservedGapDays, b.singularity.maxObservedGapDays),
    firstDelayedAt: minNonZero(a.singularity.firstDelayedAt, b.singularity.firstDelayedAt),
    lastDelayedAt: Math.max(a.singularity.lastDelayedAt, b.singularity.lastDelayedAt),
    lastTestedAt: Math.max(a.singularity.lastTestedAt, b.singularity.lastTestedAt),
  };

  out.kotodama = {
    jpOnlyCleanCount: Math.max(a.kotodama.jpOnlyCleanCount, b.kotodama.jpOnlyCleanCount),
    ...mergeW(a.kotodama.jpOnlyCleanCount, b.kotodama.jpOnlyCleanCount, a.kotodama.weightedScore, b.kotodama.weightedScore),
    clueCleanCount: Math.max(a.kotodama.clueCleanCount, b.kotodama.clueCleanCount),
    sentenceCleanCount: Math.max(a.kotodama.sentenceCleanCount, b.kotodama.sentenceCleanCount),
    nuanceCleanCount: Math.max(a.kotodama.nuanceCleanCount, b.kotodama.nuanceCleanCount),
    contextIds: unionCappedStrings(a.kotodama.contextIds, b.kotodama.contextIds),
    canonicalReadingsProved: Boolean(
      a.kotodama.canonicalReadingsProved || b.kotodama.canonicalReadingsProved
    ),
    distinctDayCount: mergeDistinctDays(
      a.kotodama.distinctDayCount,
      a.kotodama.lastDay,
      b.kotodama.distinctDayCount,
      b.kotodama.lastDay
    ),
    lastDay: a.kotodama.lastDay >= b.kotodama.lastDay ? a.kotodama.lastDay : b.kotodama.lastDay,
    firstCleanAt: minNonZero(a.kotodama.firstCleanAt, b.kotodama.firstCleanAt),
    lastCleanAt: Math.max(a.kotodama.lastCleanAt, b.kotodama.lastCleanAt),
    maxGapDays: Math.max(a.kotodama.maxGapDays, b.kotodama.maxGapDays),
  };

  out.kiwami = {
    bestScore: Math.max(a.kiwami.bestScore, b.kiwami.bestScore),
    attemptCount: Math.max(a.kiwami.attemptCount, b.kiwami.attemptCount),
    passCount: Math.max(a.kiwami.passCount, b.kiwami.passCount),
    mastered: Boolean(a.kiwami.mastered || b.kiwami.mastered),
    firstPassAt: minNonZero(a.kiwami.firstPassAt, b.kiwami.firstPassAt),
    lastPassAt: Math.max(a.kiwami.lastPassAt, b.kiwami.lastPassAt),
  };

  return out;
}

/**
 * Monotonically raises `peakTiers` to at least `tiers` without ever lowering a high-water mark.
 * Always updates `peakEarnedAt[id] = nowMs` when `incoming > current` and records
 * `tierHistory[id][tier] = nowMs` for every newly reached tier `(current + 1)..incoming`.
 */
export function syncAura3PeakTiers(
  prev: KanjiAura3EvidenceV1 | undefined,
  tiers: Partial<EssenceTierMap>,
  nowMs: number = Date.now()
): KanjiAura3EvidenceV1 {
  const next = normalizeAura3Evidence(prev);
  const safeNow = Number.isFinite(nowMs) && nowMs > 0 ? Math.floor(nowMs) : Date.now();
  const peakEarnedAt: Partial<Record<EssenceId, number>> = { ...(next.peakEarnedAt ?? {}) };
  const tierHistory: Aura3TierHistoryMap = sanitizeTierHistory(next.tierHistory);

  for (const id of CONDENSED_ESSENCE_ORDER) {
    const incoming = clampTier(tiers[id] ?? 0);
    const current = next.peakTiers[id] ?? 0;
    if (incoming > current) {
      next.peakTiers[id] = incoming;
      peakEarnedAt[id] = safeNow;
      const entry: Partial<Record<1 | 2 | 3 | 4 | 5, number>> = { ...(tierHistory[id] ?? {}) };
      for (let t = current + 1; t <= incoming; t += 1) {
        const tierKey = t as 1 | 2 | 3 | 4 | 5;
        if (!entry[tierKey]) {
          entry[tierKey] = safeNow;
        }
      }
      tierHistory[id] = entry;
    }
  }

  next.peakEarnedAt = peakEarnedAt;
  next.tierHistory = tierHistory;
  return next;
}

/** Returns true when a progress record contains pre-Aura-3.0 activity worth honest backfill. */
export function hasPreAura3Activity(progress: KanjiProgress | undefined): boolean {
  if (!progress) return false;
  return Boolean(
    (progress.seenCount ?? 0) > 0 ||
      (progress.correctCount ?? 0) > 0 ||
      (progress.masteredMeanings?.length ?? 0) > 0 ||
      (progress.masteredReadings?.length ?? 0) > 0 ||
      (progress.masteredHiraganaWords?.length ?? 0) > 0 ||
      (progress.forgePerfectEntries ?? 0) > 0 ||
      (progress.typedReadings?.length ?? 0) > 0 ||
      (progress.typedWordIds?.length ?? 0) > 0 ||
      (progress.writingBlindExamPasses ?? 0) > 0 ||
      (progress.livingRoutesCompleted ?? 0) > 0 ||
      (progress.livingImmersionReads ?? 0) > 0 ||
      (progress.livingVocabIndependent ?? 0) > 0 ||
      (progress.mode3BestScore ?? 0) > 0 ||
      progress.mastered ||
      (progress.mode2Attempts ?? 0) > 0 ||
      (progress.mode25Attempts ?? 0) > 0
  );
}

/** Returns true when a record already carries live Aura 3.0 evidence written after migration. */
function hasLiveAura3Evidence(ev: KanjiAura3EvidenceV1): boolean {
  return Boolean(
    ev.firstVerifiedCleanAt > 0 ||
      ev.lastVerifiedCleanAt > 0 ||
      ev.meaning.cleanCount > 0 ||
      ev.context.cleanCount > 0 ||
      ev.solaris.independentAttemptCount > 0 ||
      ev.challenge.attemptCount > 0 ||
      ev.reading.cleanCount > 0 ||
      ev.hibiki.cleanCount > 0 ||
      ev.mercury.cleanCount > 0 ||
      ev.eclipse.verifiedStruggleOrigin ||
      ev.sumi.blindAttemptCount > 0 ||
      ev.quasar.channels.length > 0 ||
      ev.singularity.lastTestedAt > 0 ||
      ev.kotodama.jpOnlyCleanCount > 0 ||
      ev.kiwami.attemptCount > 0
  );
}

/**
 * Honest one-time legacy bootstrapper used both on write paths and read-only evaluation fallback.
 * - NEVER double-backfills a record that already carries live Aura 3.0 evidence.
 * - NEVER counts legacy `mode2*` fields toward active live Aura 3.0 counters.
 * - NEVER awards Redshift from easy Mode 1 solves.
 * - NEVER sets `eclipse.verifiedStruggleOrigin` when no real failure/loss occurred.
 * - Snapshots conservative `legacyPreservedTiers` + `peakTiers` once when Mode 2 history exists.
 */
export function ensureBootstrappedAura3(
  char: string,
  progress: KanjiProgress | undefined,
  nowMs: number = Date.now()
): KanjiAura3EvidenceV1 {
  const existing = normalizeAura3Evidence(progress?.aura3);
  if (
    existing.bootstrappedFromLegacy ||
    hasLiveAura3Evidence(existing) ||
    !progress ||
    !hasPreAura3Activity(progress)
  ) {
    return existing;
  }

  const ts = posInt(progress.lastSeenAt) || posInt(nowMs) || Date.now();
  const dayKey = toStudyDay(ts);
  const ev = normalizeAura3Evidence(existing);

  // Active Mode 1 Meaning (honest backfill, no invented multi-month span)
  const m1MeaningCleans = Math.max(0, (progress.correctCount ?? 0) - (progress.readingCorrectCount ?? 0));
  const m1Meanings = progress.masteredMeanings ?? [];
  if (m1MeaningCleans > 0 || m1Meanings.length > 0) {
    ev.meaning.cleanCount = Math.max(ev.meaning.cleanCount, Math.max(m1MeaningCleans, m1Meanings.length > 0 ? 1 : 0));
    ev.meaning.masteredKeys = unionCappedStrings(ev.meaning.masteredKeys, m1Meanings);
    ev.meaning.firstCleanAt = minNonZero(ev.meaning.firstCleanAt, ts);
    ev.meaning.lastCleanAt = Math.max(ev.meaning.lastCleanAt, ts);
    if (!ev.meaning.lastDay) {
      ev.meaning.distinctDayCount = Math.max(ev.meaning.distinctDayCount, 1);
      ev.meaning.lastDay = dayKey;
    }
    ev.quasar.channels = unionEnum(ev.quasar.channels, ['meaning'], VALID_SKILL_CHANNELS);
    touchGlobalClean(ev, ts);
  }

  // Active Reading (Mode 1 reading + Forge readings + mastered hiragana words)
  const rdCleans = Math.max(0, progress.readingCorrectCount ?? 0);
  const rdKeys = [...(progress.masteredReadings ?? []), ...(progress.typedReadings ?? [])];
  const rdWords = [...(progress.masteredHiraganaWords ?? []), ...(progress.typedWordIds ?? [])];
  if (rdCleans > 0 || rdKeys.length > 0 || rdWords.length > 0) {
    ev.reading.cleanCount = Math.max(ev.reading.cleanCount, rdCleans, rdKeys.length > 0 ? 1 : 0);
    ev.reading.canonicalKeys = unionCappedStrings(ev.reading.canonicalKeys, rdKeys);
    ev.reading.vocabWordKeys = unionCappedStrings(ev.reading.vocabWordKeys, rdWords);
    ev.reading.firstCleanAt = minNonZero(ev.reading.firstCleanAt, ts);
    ev.reading.lastCleanAt = Math.max(ev.reading.lastCleanAt, ts);
    if (!ev.reading.lastDay) {
      ev.reading.distinctDayCount = Math.max(ev.reading.distinctDayCount, 1);
      ev.reading.lastDay = dayKey;
    }
    ev.quasar.channels = unionEnum(ev.quasar.channels, ['reading'], VALID_SKILL_CHANNELS);
    touchGlobalClean(ev, ts);
  }

  // Active Golden Forge / Typed Production (NO MCQ, strictly typed fields)
  const typedTargets = [...(progress.typedReadings ?? []), ...(progress.typedWordIds ?? [])];
  const typedCount = Math.max(progress.forgePerfectEntries ?? 0, typedTargets.length);
  if (typedCount > 0) {
    ev.mercury.cleanCount = Math.max(ev.mercury.cleanCount, typedCount);
    ev.mercury.targetKeys = unionCappedStrings(ev.mercury.targetKeys, typedTargets);
    ev.mercury.firstCleanAt = minNonZero(ev.mercury.firstCleanAt, posInt(progress.lastForgeAt) || ts);
    ev.mercury.lastCleanAt = Math.max(ev.mercury.lastCleanAt, posInt(progress.lastForgeAt) || ts);
    if (!ev.mercury.lastDay) {
      ev.mercury.distinctDayCount = Math.max(ev.mercury.distinctDayCount, 1);
      ev.mercury.lastDay = dayKey;
    }
    ev.quasar.channels = unionEnum(ev.quasar.channels, ['typed_production'], VALID_SKILL_CHANNELS);
    touchGlobalClean(ev, ts);
  }

  // Active Blind Handwriting (strictly Blind Kanken Exam passes, never guided drills)
  const blindPasses = Math.max(0, progress.writingBlindExamPasses ?? 0);
  if (blindPasses > 0) {
    const wTs = posInt(progress.writingLastAt) || ts;
    ev.sumi.blindPassCount = Math.max(ev.sumi.blindPassCount, blindPasses);
    ev.sumi.blindAttemptCount = Math.max(ev.sumi.blindAttemptCount, progress.writingBlindExamAttempts ?? blindPasses);
    ev.sumi.flawlessPassCount = Math.max(ev.sumi.flawlessPassCount, progress.writingBlindFlawlessPasses ?? 0);
    ev.sumi.meaningPassCount = Math.max(ev.sumi.meaningPassCount, progress.writingBlindMeaningPasses ?? 0);
    ev.sumi.kanaPassCount = Math.max(ev.sumi.kanaPassCount, progress.writingBlindKanaPasses ?? 0);
    ev.sumi.bestAccuracy = Math.max(ev.sumi.bestAccuracy, Math.min(100, posNum(progress.writingBlindBestAccuracy)));
    ev.sumi.firstPassAt = minNonZero(ev.sumi.firstPassAt, wTs);
    ev.sumi.lastPassAt = Math.max(ev.sumi.lastPassAt, wTs);
    if (!ev.sumi.lastDay) {
      ev.sumi.distinctDayCount = Math.max(ev.sumi.distinctDayCount, 1);
      ev.sumi.lastDay = toStudyDay(wTs);
    }
    ev.quasar.channels = unionEnum(ev.quasar.channels, ['handwriting'], VALID_SKILL_CHANNELS);
    touchGlobalClean(ev, wTs);
  }

  // Active Living Japanese (NEVER Mode 2!)
  const livingRoutes = Math.max(0, progress.livingRoutesCompleted ?? 0);
  const livingImmersion = Math.max(0, progress.livingImmersionReads ?? 0);
  const livingVocab = Math.max(0, progress.livingVocabIndependent ?? 0);
  const livingTotal = livingRoutes + livingImmersion + livingVocab;
  if (livingTotal > 0) {
    const ctxKeys: string[] = [];
    for (let i = 0; i < Math.min(8, livingRoutes); i += 1) ctxKeys.push(`legacy_living_route_${char}_${i}`);
    for (let i = 0; i < Math.min(8, livingImmersion); i += 1) ctxKeys.push(`legacy_living_imm_${char}_${i}`);
    for (let i = 0; i < Math.min(8, livingVocab); i += 1) ctxKeys.push(`legacy_living_vocab_${char}_${i}`);
    ev.context.cleanCount = Math.max(ev.context.cleanCount, livingTotal);
    ev.context.contextIds = unionCappedStrings(ev.context.contextIds, ctxKeys);
    ev.context.firstCleanAt = minNonZero(ev.context.firstCleanAt, ts);
    ev.context.lastCleanAt = Math.max(ev.context.lastCleanAt, ts);
    if (!ev.context.lastDay) {
      ev.context.distinctDayCount = Math.max(ev.context.distinctDayCount, 1);
      ev.context.lastDay = dayKey;
    }
    ev.quasar.channels = unionEnum(ev.quasar.channels, ['context'], VALID_SKILL_CHANNELS);
    touchGlobalClean(ev, ts);
  }

  // Active Solaris (strictly non-Mode-2 Mode 1 reliability)
  const nonM2Cleans = Math.max(0, progress.correctCount ?? 0);
  const nonM2Wrongs = Math.max(0, progress.wrongCount ?? 0);
  if (nonM2Cleans + nonM2Wrongs > 0) {
    ev.solaris.independentCleanCount = Math.max(ev.solaris.independentCleanCount, nonM2Cleans);
    ev.solaris.independentAttemptCount = Math.max(ev.solaris.independentAttemptCount, nonM2Cleans + nonM2Wrongs);
    ev.solaris.bestCleanStreak = Math.max(ev.solaris.bestCleanStreak, progress.streak ?? 0);
    ev.solaris.currentCleanStreak = Math.max(ev.solaris.currentCleanStreak, progress.streak ?? 0);
    if (nonM2Cleans > 0) {
      ev.solaris.firstCleanAt = minNonZero(ev.solaris.firstCleanAt, ts);
      ev.solaris.lastCleanAt = Math.max(ev.solaris.lastCleanAt, ts);
      if (!ev.solaris.lastDay) {
        ev.solaris.distinctDayCount = Math.max(ev.solaris.distinctDayCount, 1);
        ev.solaris.lastDay = dayKey;
      }
    }
  }

  // Active Kiwami (Mode 3)
  const m3Best = Math.min(100, posNum(progress.mode3BestScore));
  if (m3Best > 0 || progress.mastered) {
    const kTs = posInt(progress.masteredAt) || ts;
    ev.kiwami.bestScore = Math.max(ev.kiwami.bestScore, m3Best, progress.mastered ? 85 : 0);
    ev.kiwami.attemptCount = Math.max(ev.kiwami.attemptCount, progress.mode3Attempts ?? 1);
    if (m3Best >= 75 || progress.mastered) {
      ev.kiwami.passCount = Math.max(ev.kiwami.passCount, 1);
      ev.kiwami.mastered = Boolean(ev.kiwami.mastered || progress.mastered);
      ev.kiwami.firstPassAt = minNonZero(ev.kiwami.firstPassAt, kTs);
      ev.kiwami.lastPassAt = Math.max(ev.kiwami.lastPassAt, kTs);
      ev.quasar.kiwamiCleared = true;
      touchGlobalClean(ev, kTs);
    }
  }

  // Genuine non-Mode-2 struggle origin for Eclipse ONLY when real repeated failure or loss occurred (P.S. #3).
  const hasRealFailure =
    (progress.mode1LossCount ?? 0) >= 1 ||
    (progress.wrongCount ?? 0) >= 2 ||
    (progress.consecutiveFailures ?? 0) >= 2 ||
    (progress.historicalStrugglePeak ?? 0) >= 2;
  if (hasRealFailure && !ev.eclipse.verifiedStruggleOrigin) {
    ev.eclipse.verifiedStruggleOrigin = true;
    ev.eclipse.struggleModeOrigin = ev.eclipse.struggleModeOrigin || 'legacy_mode1';
    ev.eclipse.struggleMissPeak = Math.max(
      ev.eclipse.struggleMissPeak,
      progress.historicalStrugglePeak ?? 0,
      progress.mode1LossCount ?? 0,
      progress.wrongCount ?? 0
    );
    ev.eclipse.struggleFirstAt =
      ev.eclipse.struggleFirstAt || posInt(progress.mode1LastLossAt) || ts;
  }

  // P.S. #6: Never grandfather inflated old Aura 2.0 / Mode 2 tiers into peakTiers or peakEarnedAt.
  ev.bootstrappedFromLegacy = true;
  return ev;
}

/**
 * One-time legacy bootstrapper. Per P.S. #6, does NOT grandfather old inflated Aura 2.0
 * tiers into `peakTiers` / `peakEarnedAt`; records only honest active-mode evidence.
 */
export function bootstrapLegacyAura3Evidence(
  progress: KanjiProgress | undefined,
  _legacyTiers: Partial<EssenceTierMap>,
  nowMs: number = Date.now()
): KanjiAura3EvidenceV1 {
  const existing = normalizeAura3Evidence(progress?.aura3);
  if (existing.bootstrappedFromLegacy) return existing;

  const ev = ensureBootstrappedAura3(progress?.char ?? '', progress, nowMs);
  ev.bootstrappedFromLegacy = true;
  return ev;
}

// =============================================================================
// INTERNAL EVIDENCE HELPERS
// =============================================================================

function touchGlobalClean(ev: KanjiAura3EvidenceV1, ts: number): void {
  ev.firstVerifiedCleanAt = minNonZero(ev.firstVerifiedCleanAt, ts);
  ev.lastVerifiedCleanAt = Math.max(ev.lastVerifiedCleanAt, ts);
}

function advanceDay(
  distinctDayCount: number,
  lastDay: string,
  dayKey: string
): { distinctDayCount: number; lastDay: string } {
  if (!lastDay || dayKey > lastDay) {
    return { distinctDayCount: distinctDayCount + 1, lastDay: dayKey };
  }
  return { distinctDayCount, lastDay };
}

function updateGap(
  prevLast: number,
  prevMaxGap: number,
  ts: number
): number {
  if (prevLast > 0 && ts > prevLast) {
    const gap = (ts - prevLast) / DAY_MS;
    if (gap > prevMaxGap) return gap;
  }
  return prevMaxGap;
}

function recordPace(
  ev: KanjiAura3EvidenceV1,
  category: AuraPaceCategory,
  paceRatio: number | undefined,
  clean: boolean,
  ts: number,
  dayKey: string
): void {
  if (!clean) return;
  const ratio =
    typeof paceRatio === 'number' && Number.isFinite(paceRatio) && paceRatio > 0
      ? Math.max(0.2, Math.min(3.5, paceRatio))
      : undefined;
  if (ratio === undefined) return;

  const prev = ev.pace.buckets[category];
  const alpha = 0.35;
  const nextBucket: Aura3PaceBucket = prev
    ? {
        ...prev,
        cleanCount: prev.cleanCount + 1,
        ewmaPaceRatio: prev.ewmaPaceRatio * (1 - alpha) + ratio * alpha,
      }
    : {
        cleanCount: 1,
        fastCount: 0,
        ewmaPaceRatio: ratio,
        firstFastAt: 0,
        lastFastAt: 0,
        maxFastGapDays: 0,
      };

  if (ratio <= 1.0) {
    nextBucket.fastCount += 1;
    nextBucket.maxFastGapDays = updateGap(nextBucket.lastFastAt, nextBucket.maxFastGapDays, ts);
    nextBucket.firstFastAt = minNonZero(nextBucket.firstFastAt, ts);
    nextBucket.lastFastAt = Math.max(nextBucket.lastFastAt, ts);
    const day = advanceDay(ev.pace.fastDistinctDayCount, ev.pace.lastFastDay, dayKey);
    ev.pace.fastDistinctDayCount = day.distinctDayCount;
    ev.pace.lastFastDay = day.lastDay;
  }

  ev.pace.buckets[category] = nextBucket;
}

function clampEvidenceWeight(raw?: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 1.0;
  return Math.max(0, Math.min(1.85, raw));
}

function addWeighted(prev: number | undefined, cleanCountBefore: number, weight: number): number {
  const base = typeof prev === 'number' && prev > 0 ? prev : cleanCountBefore;
  return Number((base + weight).toFixed(3));
}

function isAttemptSeen(ev: KanjiAura3EvidenceV1, attemptId?: string): boolean {
  if (!attemptId) return false;
  return Boolean(ev.recentAttemptIds?.includes(attemptId));
}

function markAttemptSeen(ev: KanjiAura3EvidenceV1, attemptId?: string): void {
  if (!attemptId) return;
  const list = ev.recentAttemptIds ?? [];
  if (!list.includes(attemptId)) {
    ev.recentAttemptIds = [...list, attemptId].slice(-48);
  }
}

function recordSolaris(
  ev: KanjiAura3EvidenceV1,
  clean: boolean,
  independent: boolean,
  ts: number,
  dayKey: string,
  evidenceWeight = 1.0,
  attemptId?: string
): void {
  if (!independent) return;
  if (attemptId && isAttemptSeen(ev, attemptId)) return;
  ev.solaris.independentAttemptCount += 1;
  if (clean) {
    const prevClean = ev.solaris.independentCleanCount;
    ev.solaris.independentCleanCount += 1;
    ev.solaris.weightedScore = addWeighted(ev.solaris.weightedScore, prevClean, evidenceWeight);
    ev.solaris.maxGapDays = updateGap(ev.solaris.lastCleanAt, ev.solaris.maxGapDays, ts);
    ev.solaris.firstCleanAt = minNonZero(ev.solaris.firstCleanAt, ts);
    ev.solaris.lastCleanAt = Math.max(ev.solaris.lastCleanAt, ts);
    const day = advanceDay(ev.solaris.distinctDayCount, ev.solaris.lastDay, dayKey);
    ev.solaris.distinctDayCount = day.distinctDayCount;
    ev.solaris.lastDay = day.lastDay;
    ev.solaris.currentCleanStreak += 1;
    if (ev.solaris.currentCleanStreak > ev.solaris.bestCleanStreak) {
      ev.solaris.bestCleanStreak = ev.solaris.currentCleanStreak;
    }
  } else {
    ev.solaris.currentCleanStreak = 0;
  }
}

function recordChallenge(
  ev: KanjiAura3EvidenceV1,
  kind: Aura3ChallengeKind | undefined,
  scoreWeight: number,
  clean: boolean,
  ts: number,
  dayKey: string
): void {
  if (!kind) return;
  ev.challenge.attemptCount += 1;
  if (!clean) return;
  ev.challenge.clearCount += 1;
  ev.challenge.scoreSum += Math.max(1.2, scoreWeight);
  if (!ev.challenge.kinds.includes(kind)) {
    ev.challenge.kinds = [...ev.challenge.kinds, kind].sort();
  }
  ev.challenge.maxGapDays = updateGap(ev.challenge.lastCleanAt, ev.challenge.maxGapDays, ts);
  ev.challenge.firstCleanAt = minNonZero(ev.challenge.firstCleanAt, ts);
  ev.challenge.lastCleanAt = Math.max(ev.challenge.lastCleanAt, ts);
  const day = advanceDay(ev.challenge.distinctDayCount, ev.challenge.lastDay, dayKey);
  ev.challenge.distinctDayCount = day.distinctDayCount;
  ev.challenge.lastDay = day.lastDay;
}

function recordChannel(
  ev: KanjiAura3EvidenceV1,
  channel: AuraSkillChannel,
  isUnfamiliar: boolean,
  ts: number,
  dayKey: string,
  evidenceWeight = 1.0
): void {
  if (!ev.quasar.channels.includes(channel)) {
    ev.quasar.channels = [...ev.quasar.channels, channel].sort();
  }
  if (isUnfamiliar) {
    const prev = ev.quasar.unfamiliarTransferCount;
    ev.quasar.unfamiliarTransferCount += 1;
    ev.quasar.weightedScore = addWeighted(ev.quasar.weightedScore, prev, evidenceWeight);
  }
  ev.quasar.maxGapDays = updateGap(ev.quasar.lastCleanAt, ev.quasar.maxGapDays, ts);
  ev.quasar.firstCleanAt = minNonZero(ev.quasar.firstCleanAt, ts);
  ev.quasar.lastCleanAt = Math.max(ev.quasar.lastCleanAt, ts);
  const day = advanceDay(ev.quasar.distinctDayCount, ev.quasar.lastDay, dayKey);
  ev.quasar.distinctDayCount = day.distinctDayCount;
  ev.quasar.lastDay = day.lastDay;
}

function recordDelayedRecall(
  ev: KanjiAura3EvidenceV1,
  clean: boolean,
  ts: number,
  explicitElapsedDays?: number,
  attemptId?: string
): void {
  if (attemptId && isAttemptSeen(ev, attemptId)) return;
  const prevLast = ev.singularity.lastTestedAt;
  const gapDays =
    typeof explicitElapsedDays === 'number' && Number.isFinite(explicitElapsedDays) && explicitElapsedDays >= 0
      ? explicitElapsedDays
      : prevLast > 0 && ts > prevLast
        ? (ts - prevLast) / DAY_MS
        : 0;

  if (clean && gapDays >= MIN_DELAYED_DAYS) {
    ev.singularity.firstDelayedAt = minNonZero(ev.singularity.firstDelayedAt, ts);
    ev.singularity.lastDelayedAt = Math.max(ev.singularity.lastDelayedAt, ts);
    if (gapDays > ev.singularity.maxObservedGapDays) {
      ev.singularity.maxObservedGapDays = gapDays;
    }
    if (gapDays >= 365) ev.singularity.d365Count += 1;
    else if (gapDays >= 180) ev.singularity.d180Count += 1;
    else if (gapDays >= 90) ev.singularity.d90Count += 1;
    else if (gapDays >= 30) ev.singularity.d30Count += 1;
    else if (gapDays >= 7) ev.singularity.d7Count += 1;
    else ev.singularity.d1Count += 1;
  }

  ev.singularity.lastTestedAt = Math.max(prevLast, ts);
}

function recordEclipseStruggle(
  ev: KanjiAura3EvidenceV1,
  modeOrigin: string,
  missPeak: number,
  ts: number,
  opts?: { isSevereLoss?: boolean }
): void {
  ev.eclipse.activeFailStreak += 1;
  ev.eclipse.struggleMissPeak = Math.max(
    ev.eclipse.struggleMissPeak,
    ev.eclipse.activeFailStreak,
    Math.max(1, missPeak)
  );
  const qualifies =
    opts?.isSevereLoss === true || ev.eclipse.activeFailStreak >= 2 || missPeak >= 2;
  if (!qualifies) return;
  if (ev.eclipse.verifiedStruggleOrigin && ev.eclipse.postStruggleCleanCount > 0) {
    ev.eclipse.relapseCount += 1;
  }
  ev.eclipse.verifiedStruggleOrigin = true;
  if (!ev.eclipse.struggleModeOrigin) ev.eclipse.struggleModeOrigin = modeOrigin;
  ev.eclipse.struggleFirstAt = minNonZero(ev.eclipse.struggleFirstAt, ts);
}

function recordEclipseRecovery(
  ev: KanjiAura3EvidenceV1,
  ts: number,
  dayKey: string,
  evidenceWeight = 1.0,
  attemptId?: string
): void {
  if (attemptId && isAttemptSeen(ev, attemptId)) return;
  ev.eclipse.activeFailStreak = 0;
  if (!ev.eclipse.verifiedStruggleOrigin) return;
  const prevClean = ev.eclipse.postStruggleCleanCount;
  ev.eclipse.postStruggleCleanCount += 1;
  ev.eclipse.weightedScore = addWeighted(ev.eclipse.weightedScore, prevClean, evidenceWeight);
  ev.eclipse.postStruggleMaxGapDays = updateGap(
    ev.eclipse.postStruggleLastRecoveryAt,
    ev.eclipse.postStruggleMaxGapDays,
    ts
  );
  ev.eclipse.postStruggleFirstRecoveryAt = minNonZero(ev.eclipse.postStruggleFirstRecoveryAt, ts);
  ev.eclipse.postStruggleLastRecoveryAt = Math.max(ev.eclipse.postStruggleLastRecoveryAt, ts);
  const day = advanceDay(
    ev.eclipse.postStruggleDistinctDayCount,
    ev.eclipse.postStruggleLastDay,
    dayKey
  );
  ev.eclipse.postStruggleDistinctDayCount = day.distinctDayCount;
  ev.eclipse.postStruggleLastDay = day.lastDay;
}

function recordMeaningClean(
  ev: KanjiAura3EvidenceV1,
  keys: readonly string[],
  ts: number,
  dayKey: string,
  evidenceWeight = 1.0
): void {
  const prevClean = ev.meaning.cleanCount;
  ev.meaning.cleanCount += 1;
  ev.meaning.weightedScore = addWeighted(ev.meaning.weightedScore, prevClean, evidenceWeight);
  ev.meaning.maxGapDays = updateGap(ev.meaning.lastCleanAt, ev.meaning.maxGapDays, ts);
  ev.meaning.firstCleanAt = minNonZero(ev.meaning.firstCleanAt, ts);
  ev.meaning.lastCleanAt = Math.max(ev.meaning.lastCleanAt, ts);
  const day = advanceDay(ev.meaning.distinctDayCount, ev.meaning.lastDay, dayKey);
  ev.meaning.distinctDayCount = day.distinctDayCount;
  ev.meaning.lastDay = day.lastDay;
  for (const k of keys) {
    ev.meaning.masteredKeys = addCappedUnique(ev.meaning.masteredKeys, k);
  }
}

function recordReadingClean(
  ev: KanjiAura3EvidenceV1,
  canonicalKeys: readonly string[],
  vocabWordKey: string | undefined,
  isUnfamiliar: boolean,
  ts: number,
  dayKey: string,
  evidenceWeight = 1.0
): void {
  const prevClean = ev.reading.cleanCount;
  ev.reading.cleanCount += 1;
  ev.reading.weightedScore = addWeighted(ev.reading.weightedScore, prevClean, evidenceWeight);
  if (isUnfamiliar) ev.reading.unfamiliarCleanCount += 1;
  ev.reading.maxGapDays = updateGap(ev.reading.lastCleanAt, ev.reading.maxGapDays, ts);
  ev.reading.firstCleanAt = minNonZero(ev.reading.firstCleanAt, ts);
  ev.reading.lastCleanAt = Math.max(ev.reading.lastCleanAt, ts);
  const day = advanceDay(ev.reading.distinctDayCount, ev.reading.lastDay, dayKey);
  ev.reading.distinctDayCount = day.distinctDayCount;
  ev.reading.lastDay = day.lastDay;
  for (const k of canonicalKeys) {
    ev.reading.canonicalKeys = addCappedUnique(ev.reading.canonicalKeys, k);
  }
  if (vocabWordKey) {
    ev.reading.vocabWordKeys = addCappedUnique(ev.reading.vocabWordKeys, vocabWordKey);
  }
}

function recordHibikiClean(
  ev: KanjiAura3EvidenceV1,
  level: HibikiListeningLevel,
  contextId: string | undefined,
  ts: number,
  dayKey: string,
  evidenceWeight = 1.0
): void {
  const prevClean = ev.hibiki.cleanCount;
  ev.hibiki.cleanCount += 1;
  ev.hibiki.weightedScore = addWeighted(ev.hibiki.weightedScore, prevClean, evidenceWeight);
  if (level === 'isolated_vocab') ev.hibiki.isolatedCleanCount += 1;
  else if (level === 'short_line') ev.hibiki.shortLineCleanCount += 1;
  else if (level === 'unfamiliar_sentence') ev.hibiki.unfamiliarSentenceCleanCount += 1;
  else if (level === 'rich_speech') ev.hibiki.richSpeechCleanCount += 1;
  if (contextId) {
    ev.hibiki.contextIds = addCappedUnique(ev.hibiki.contextIds, contextId);
  }
  ev.hibiki.maxGapDays = updateGap(ev.hibiki.lastCleanAt, ev.hibiki.maxGapDays, ts);
  ev.hibiki.firstCleanAt = minNonZero(ev.hibiki.firstCleanAt, ts);
  ev.hibiki.lastCleanAt = Math.max(ev.hibiki.lastCleanAt, ts);
  const day = advanceDay(ev.hibiki.distinctDayCount, ev.hibiki.lastDay, dayKey);
  ev.hibiki.distinctDayCount = day.distinctDayCount;
  ev.hibiki.lastDay = day.lastDay;
}

function recordMercuryClean(
  ev: KanjiAura3EvidenceV1,
  targetKeys: readonly string[],
  ts: number,
  dayKey: string,
  evidenceWeight = 1.0
): void {
  const prevClean = ev.mercury.cleanCount;
  ev.mercury.cleanCount += 1;
  ev.mercury.weightedScore = addWeighted(ev.mercury.weightedScore, prevClean, evidenceWeight);
  for (const k of targetKeys) {
    ev.mercury.targetKeys = addCappedUnique(ev.mercury.targetKeys, k);
  }
  ev.mercury.maxGapDays = updateGap(ev.mercury.lastCleanAt, ev.mercury.maxGapDays, ts);
  ev.mercury.firstCleanAt = minNonZero(ev.mercury.firstCleanAt, ts);
  ev.mercury.lastCleanAt = Math.max(ev.mercury.lastCleanAt, ts);
  const day = advanceDay(ev.mercury.distinctDayCount, ev.mercury.lastDay, dayKey);
  ev.mercury.distinctDayCount = day.distinctDayCount;
  ev.mercury.lastDay = day.lastDay;
}

// =============================================================================
// EXPORTED MODE EVIDENCE UPDATERS
// =============================================================================

export interface RecordAura3Mode1Params {
  timestamp?: number;
  tzMin?: number;
  rolloverHour?: number;
  promptType: 'english' | 'hiragana';
  clean: boolean;
  usedHint?: boolean;
  lost?: boolean;
  wrongAttempts?: number;
  choiceCount?: number;
  isHardCrucible?: boolean;
  isConfuserTrap?: boolean;
  isUnfamiliar?: boolean;
  paceRatio?: number;
  testedKeys?: string[];
  vocabWordKey?: string;
  elapsedDays?: number;
  challengeScore?: number;
  /** Optional stakes/difficulty quality weight [0..1.85] (default 1.0). */
  evidenceWeight?: number;
  /** Optional shared attemptId preventing duplicate Solaris/recovery/Singularity counts. */
  attemptId?: string;
}

export function recordAura3Mode1Evidence(
  prev: KanjiAura3EvidenceV1 | undefined,
  params: RecordAura3Mode1Params
): KanjiAura3EvidenceV1 {
  const ev = normalizeAura3Evidence(prev);
  if (params.attemptId && isAttemptSeen(ev, params.attemptId)) {
    return ev;
  }
  const ts = params.timestamp ?? Date.now();
  const dayKey = toStudyDay(ts, params.tzMin, params.rolloverHour);
  const usedHint = Boolean(params.usedHint);
  const wrongAttempts = params.wrongAttempts ?? 0;
  const isClean = params.clean && !usedHint && !params.lost && wrongAttempts === 0;
  const independent = !usedHint;
  const w = clampEvidenceWeight(params.evidenceWeight);

  recordSolaris(ev, isClean, independent, ts, dayKey, w, params.attemptId);
  recordDelayedRecall(ev, isClean, ts, params.elapsedDays, params.attemptId);

  if (!isClean) {
    if (params.lost || wrongAttempts >= 2) {
      recordEclipseStruggle(ev, 'mode1', Math.max(1, wrongAttempts), ts, {
        isSevereLoss: Boolean(params.lost),
      });
    }
    if (params.isHardCrucible || params.isConfuserTrap || (params.choiceCount ?? 0) >= 12) {
      const kind: Aura3ChallengeKind = params.isHardCrucible
        ? 'hard_crucible'
        : params.isConfuserTrap
          ? 'confuser_trap'
          : 'dense_grid';
      recordChallenge(ev, kind, 0, false, ts, dayKey);
    }
    markAttemptSeen(ev, params.attemptId);
    return ev;
  }

  touchGlobalClean(ev, ts);
  recordEclipseRecovery(ev, ts, dayKey, w, params.attemptId);

  if (params.promptType === 'english') {
    recordMeaningClean(ev, params.testedKeys ?? [], ts, dayKey, w);
    recordPace(ev, 'meaning_mcq', params.paceRatio, true, ts, dayKey);
    recordChannel(ev, 'meaning', Boolean(params.isUnfamiliar), ts, dayKey, w);
  } else {
    recordReadingClean(
      ev,
      params.testedKeys ?? [],
      params.vocabWordKey,
      Boolean(params.isUnfamiliar),
      ts,
      dayKey,
      w
    );
    recordPace(ev, 'reading_mcq', params.paceRatio, true, ts, dayKey);
    recordChannel(ev, 'reading', Boolean(params.isUnfamiliar), ts, dayKey, w);
  }

  const isDense = (params.choiceCount ?? 0) >= 12;
  if (params.isHardCrucible) {
    recordChallenge(ev, 'hard_crucible', params.challengeScore ?? 1.8, true, ts, dayKey);
  } else if (params.isConfuserTrap) {
    recordChallenge(ev, 'confuser_trap', params.challengeScore ?? 1.5, true, ts, dayKey);
  } else if (isDense) {
    const k = Math.min(24, params.choiceCount ?? 12);
    const shannonScore = Math.max(1.2, Math.log2(k) / Math.log2(8));
    recordChallenge(ev, 'dense_grid', params.challengeScore ?? shannonScore, true, ts, dayKey);
  }

  markAttemptSeen(ev, params.attemptId);
  return ev;
}

export interface RecordAura3ForgeParams {
  timestamp?: number;
  tzMin?: number;
  rolloverHour?: number;
  clean: boolean;
  targetKey?: string;
  readingKey?: string;
  wordKey?: string;
  paceRatio?: number;
  isUnfamiliar?: boolean;
  elapsedDays?: number;
  evidenceWeight?: number;
  attemptId?: string;
}

export function recordAura3ForgeEvidence(
  prev: KanjiAura3EvidenceV1 | undefined,
  params: RecordAura3ForgeParams
): KanjiAura3EvidenceV1 {
  const ev = normalizeAura3Evidence(prev);
  if (params.attemptId && isAttemptSeen(ev, params.attemptId)) {
    return ev;
  }
  const ts = params.timestamp ?? Date.now();
  const dayKey = toStudyDay(ts, params.tzMin, params.rolloverHour);
  const w = clampEvidenceWeight(params.evidenceWeight);

  recordSolaris(ev, params.clean, true, ts, dayKey, w, params.attemptId);
  recordDelayedRecall(ev, params.clean, ts, params.elapsedDays, params.attemptId);
  if (!params.clean) {
    markAttemptSeen(ev, params.attemptId);
    return ev;
  }

  touchGlobalClean(ev, ts);
  recordEclipseRecovery(ev, ts, dayKey, w, params.attemptId);

  // Use ONE canonical logical target key per recall (never both logical ID and bare alias!)
  const canonicalMercuryKey = params.targetKey ?? params.wordKey ?? params.readingKey;
  const keys = canonicalMercuryKey ? [canonicalMercuryKey] : [];
  recordMercuryClean(ev, keys, ts, dayKey, w);
  if (params.readingKey || params.wordKey) {
    if (params.readingKey) {
      ev.reading.canonicalKeys = addCappedUnique(ev.reading.canonicalKeys, params.readingKey);
    }
    if (params.wordKey) {
      ev.reading.vocabWordKeys = addCappedUnique(ev.reading.vocabWordKeys, params.wordKey);
    }
  }

  recordPace(ev, 'typed_production', params.paceRatio, true, ts, dayKey);
  recordChannel(ev, 'typed_production', Boolean(params.isUnfamiliar), ts, dayKey, w);
  markAttemptSeen(ev, params.attemptId);
  return ev;
}

export interface RecordAura3RescueParams {
  timestamp?: number;
  tzMin?: number;
  rolloverHour?: number;
  clean: boolean;
  usedHint?: boolean;
  lost?: boolean;
  wrongAttempts?: number;
  contextId?: string;
  wordKey?: string;
  senseKey?: string;
  isHardReading?: boolean;
  isConfuserTrap?: boolean;
  isUnfamiliar?: boolean;
  isJpOnly?: boolean;
  paceRatio?: number;
  elapsedDays?: number;
  /** Optional explicit struggle origin (only sets struggle when the learner genuinely struggled). */
  hadPriorStruggle?: boolean;
  struggleModeOrigin?: string;
  /** Additive Wave 2 Rescue channel wiring */
  typedTargetKey?: string;
  meaningTestedKeys?: string[];
  readingTestedKeys?: string[];
  audioFirstLevel?: HibikiListeningLevel;
  audioFirstHeard?: boolean;
  audioFirstTranscriptHidden?: boolean;
  evidenceWeight?: number;
  attemptId?: string;
}

export function recordAura3RescueEvidence(
  prev: KanjiAura3EvidenceV1 | undefined,
  params: RecordAura3RescueParams
): KanjiAura3EvidenceV1 {
  const ev = normalizeAura3Evidence(prev);
  const ts = params.timestamp ?? Date.now();
  const dayKey = toStudyDay(ts, params.tzMin, params.rolloverHour);
  const usedHint = Boolean(params.usedHint);
  const wrongAttempts = params.wrongAttempts ?? 0;
  const isClean = params.clean && !usedHint && !params.lost && wrongAttempts === 0;
  const w = clampEvidenceWeight(params.evidenceWeight);

  if (params.hadPriorStruggle) {
    ev.eclipse.verifiedStruggleOrigin = true;
    if (!ev.eclipse.struggleModeOrigin) {
      ev.eclipse.struggleModeOrigin = params.struggleModeOrigin || 'rescue';
    }
    ev.eclipse.struggleFirstAt = minNonZero(ev.eclipse.struggleFirstAt, ts);
    ev.eclipse.struggleMissPeak = Math.max(ev.eclipse.struggleMissPeak, 1);
  }

  recordSolaris(ev, isClean, !usedHint, ts, dayKey, w, params.attemptId);
  recordDelayedRecall(ev, isClean, ts, params.elapsedDays, params.attemptId);

  if (!isClean) {
    // Only record Eclipse struggle on genuine failure (lost, >= 2 wrong attempts, or failed with 0 recovered taps).
    // A single recovered wrong tap (wrongAttempts === 1 && !params.lost) must NOT unlock Eclipse origin.
    const isGenuineFailure =
      Boolean(params.lost) || wrongAttempts >= 2 || (!params.clean && wrongAttempts !== 1);
    if (isGenuineFailure) {
      recordEclipseStruggle(
        ev,
        params.struggleModeOrigin || 'rescue',
        Math.max(1, wrongAttempts),
        ts,
        { isSevereLoss: Boolean(params.lost) }
      );
    }
    if (params.isHardReading || params.isConfuserTrap) {
      recordChallenge(
        ev,
        params.isHardReading ? 'hard_reading' : 'confuser_trap',
        0,
        false,
        ts,
        dayKey
      );
    }
    markAttemptSeen(ev, params.attemptId);
    return ev;
  }

  touchGlobalClean(ev, ts);
  // STRICT: Clean Rescue with NO prior struggle does NOT unlock Eclipse!
  recordEclipseRecovery(ev, ts, dayKey, w, params.attemptId);

  // P.S. #2: Capture novelty BEFORE mutating context/reading sets; increment unfamiliarTransferCount at most once.
  const isNovelContext = Boolean(params.contextId && !ev.context.contextIds.includes(params.contextId));
  const isNovelWord = Boolean(params.wordKey && !ev.context.wordKeys.includes(params.wordKey));
  const isNovelReadingWord = Boolean(
    params.wordKey && !ev.reading.vocabWordKeys.includes(params.wordKey)
  );
  const canCountUnfamiliar = Boolean(
    params.isUnfamiliar && (isNovelContext || isNovelWord || isNovelReadingWord)
  );
  let unfamiliarCountedThisSolve = false;
  const takeUnfamiliar = (): boolean => {
    if (!canCountUnfamiliar || unfamiliarCountedThisSolve) return false;
    unfamiliarCountedThisSolve = true;
    return true;
  };

  const prevCtxClean = ev.context.cleanCount;
  ev.context.cleanCount += 1;
  ev.context.weightedScore = addWeighted(ev.context.weightedScore, prevCtxClean, w);
  if (params.contextId) ev.context.contextIds = addCappedUnique(ev.context.contextIds, params.contextId);
  if (params.wordKey) ev.context.wordKeys = addCappedUnique(ev.context.wordKeys, params.wordKey);
  if (params.senseKey) ev.context.senseKeys = addCappedUnique(ev.context.senseKeys, params.senseKey);
  ev.context.maxGapDays = updateGap(ev.context.lastCleanAt, ev.context.maxGapDays, ts);
  ev.context.firstCleanAt = minNonZero(ev.context.firstCleanAt, ts);
  ev.context.lastCleanAt = Math.max(ev.context.lastCleanAt, ts);
  const day = advanceDay(ev.context.distinctDayCount, ev.context.lastDay, dayKey);
  ev.context.distinctDayCount = day.distinctDayCount;
  ev.context.lastDay = day.lastDay;

  recordPace(ev, 'context_cloze', params.paceRatio, true, ts, dayKey);
  recordChannel(ev, 'context', takeUnfamiliar(), ts, dayKey, w);

  if (params.typedTargetKey) {
    recordMercuryClean(ev, [params.typedTargetKey], ts, dayKey, w);
    recordChannel(ev, 'typed_production', takeUnfamiliar(), ts, dayKey, w);
  }

  if (params.meaningTestedKeys && params.meaningTestedKeys.length > 0) {
    recordMeaningClean(ev, params.meaningTestedKeys, ts, dayKey, w);
    recordChannel(ev, 'meaning', takeUnfamiliar(), ts, dayKey, w);
  }

  if (params.readingTestedKeys && params.readingTestedKeys.length > 0) {
    recordReadingClean(
      ev,
      params.readingTestedKeys,
      params.wordKey,
      Boolean(canCountUnfamiliar || params.isHardReading),
      ts,
      dayKey,
      w
    );
    recordChannel(ev, 'reading', takeUnfamiliar(), ts, dayKey, w);
  } else if (params.isHardReading) {
    recordReadingClean(ev, [], params.wordKey, true, ts, dayKey, w);
    recordChannel(ev, 'reading', takeUnfamiliar(), ts, dayKey, w);
  }

  if (
    params.audioFirstLevel &&
    params.audioFirstHeard === true &&
    params.audioFirstTranscriptHidden === true
  ) {
    recordHibikiClean(ev, params.audioFirstLevel, params.contextId, ts, dayKey, w);
    recordChannel(ev, 'listening', takeUnfamiliar(), ts, dayKey, w);
  }

  if (params.isHardReading) {
    recordChallenge(ev, 'hard_reading', 1.6, true, ts, dayKey);
  } else if (params.isConfuserTrap) {
    recordChallenge(ev, 'confuser_trap', 1.5, true, ts, dayKey);
  }

  if (params.isJpOnly) {
    const prevKt = ev.kotodama.jpOnlyCleanCount;
    ev.kotodama.jpOnlyCleanCount += 1;
    ev.kotodama.weightedScore = addWeighted(ev.kotodama.weightedScore, prevKt, w);
    ev.kotodama.clueCleanCount += 1;
    if (params.contextId) {
      ev.kotodama.contextIds = addCappedUnique(ev.kotodama.contextIds, params.contextId);
    }
    ev.kotodama.maxGapDays = updateGap(ev.kotodama.lastCleanAt, ev.kotodama.maxGapDays, ts);
    ev.kotodama.firstCleanAt = minNonZero(ev.kotodama.firstCleanAt, ts);
    ev.kotodama.lastCleanAt = Math.max(ev.kotodama.lastCleanAt, ts);
    const kday = advanceDay(ev.kotodama.distinctDayCount, ev.kotodama.lastDay, dayKey);
    ev.kotodama.distinctDayCount = kday.distinctDayCount;
    ev.kotodama.lastDay = kday.lastDay;
    recordChannel(ev, 'japanese_only', takeUnfamiliar(), ts, dayKey, w);
  }

  markAttemptSeen(ev, params.attemptId);
  return ev;
}

export interface RecordAura3LivingParams {
  timestamp?: number;
  tzMin?: number;
  rolloverHour?: number;
  clean: boolean;
  usedHint?: boolean;
  contextId?: string;
  wordKey?: string;
  senseKey?: string;
  readingKey?: string;
  vocabWordKey?: string;
  isJpOnly?: boolean;
  isSentence?: boolean;
  isNuance?: boolean;
  isAdvancedContext?: boolean;
  isUnfamiliar?: boolean;
  typedTargetKey?: string;
  paceRatio?: number;
  elapsedDays?: number;
  evidenceWeight?: number;
  attemptId?: string;
}

export function recordAura3LivingEvidence(
  prev: KanjiAura3EvidenceV1 | undefined,
  params: RecordAura3LivingParams
): KanjiAura3EvidenceV1 {
  const ev = normalizeAura3Evidence(prev);
  const ts = params.timestamp ?? Date.now();
  const dayKey = toStudyDay(ts, params.tzMin, params.rolloverHour);
  const isClean = params.clean && !params.usedHint;
  const w = clampEvidenceWeight(params.evidenceWeight);

  recordSolaris(ev, isClean, !params.usedHint, ts, dayKey, w, params.attemptId);
  recordDelayedRecall(ev, isClean, ts, params.elapsedDays, params.attemptId);

  if (!isClean) {
    if (!params.clean) recordEclipseStruggle(ev, 'living', 1, ts);
    if (params.isAdvancedContext) recordChallenge(ev, 'advanced_context', 0, false, ts, dayKey);
    markAttemptSeen(ev, params.attemptId);
    return ev;
  }

  touchGlobalClean(ev, ts);
  recordEclipseRecovery(ev, ts, dayKey, w, params.attemptId);

  // P.S. #2: Capture novelty BEFORE mutating context/word sets; increment unfamiliarTransferCount at most once.
  const isNovelContext = Boolean(params.contextId && !ev.context.contextIds.includes(params.contextId));
  const livingWord = params.vocabWordKey ?? params.wordKey;
  const isNovelWord = Boolean(livingWord && !ev.context.wordKeys.includes(livingWord));
  const canCountUnfamiliar = Boolean(params.isUnfamiliar && (isNovelContext || isNovelWord));
  let unfamiliarCountedThisSolve = false;
  const takeUnfamiliar = (): boolean => {
    if (!canCountUnfamiliar || unfamiliarCountedThisSolve) return false;
    unfamiliarCountedThisSolve = true;
    return true;
  };

  const prevCtxClean = ev.context.cleanCount;
  ev.context.cleanCount += 1;
  ev.context.weightedScore = addWeighted(ev.context.weightedScore, prevCtxClean, w);
  if (params.contextId) ev.context.contextIds = addCappedUnique(ev.context.contextIds, params.contextId);
  if (params.wordKey) ev.context.wordKeys = addCappedUnique(ev.context.wordKeys, params.wordKey);
  if (params.senseKey) ev.context.senseKeys = addCappedUnique(ev.context.senseKeys, params.senseKey);
  ev.context.maxGapDays = updateGap(ev.context.lastCleanAt, ev.context.maxGapDays, ts);
  ev.context.firstCleanAt = minNonZero(ev.context.firstCleanAt, ts);
  ev.context.lastCleanAt = Math.max(ev.context.lastCleanAt, ts);
  const cday = advanceDay(ev.context.distinctDayCount, ev.context.lastDay, dayKey);
  ev.context.distinctDayCount = cday.distinctDayCount;
  ev.context.lastDay = cday.lastDay;

  recordPace(ev, 'context_cloze', params.paceRatio, true, ts, dayKey);
  recordChannel(ev, 'context', takeUnfamiliar(), ts, dayKey, w);

  if (params.readingKey || params.vocabWordKey) {
    recordReadingClean(
      ev,
      params.readingKey ? [params.readingKey] : [],
      params.vocabWordKey ?? params.wordKey,
      canCountUnfamiliar,
      ts,
      dayKey,
      w
    );
    recordChannel(ev, 'reading', takeUnfamiliar(), ts, dayKey, w);
  }

  if (params.typedTargetKey) {
    recordMercuryClean(ev, [params.typedTargetKey], ts, dayKey, w);
    recordChannel(ev, 'typed_production', takeUnfamiliar(), ts, dayKey, w);
  }

  if (params.isAdvancedContext) {
    recordChallenge(ev, 'advanced_context', 1.6, true, ts, dayKey);
  }

  if (params.isJpOnly) {
    const prevKt = ev.kotodama.jpOnlyCleanCount;
    ev.kotodama.jpOnlyCleanCount += 1;
    ev.kotodama.weightedScore = addWeighted(ev.kotodama.weightedScore, prevKt, w);
    if (params.isSentence) ev.kotodama.sentenceCleanCount += 1;
    else ev.kotodama.clueCleanCount += 1;
    if (params.isNuance) ev.kotodama.nuanceCleanCount += 1;
    if (params.contextId) {
      ev.kotodama.contextIds = addCappedUnique(ev.kotodama.contextIds, params.contextId);
    }
    ev.kotodama.maxGapDays = updateGap(ev.kotodama.lastCleanAt, ev.kotodama.maxGapDays, ts);
    ev.kotodama.firstCleanAt = minNonZero(ev.kotodama.firstCleanAt, ts);
    ev.kotodama.lastCleanAt = Math.max(ev.kotodama.lastCleanAt, ts);
    const kday = advanceDay(ev.kotodama.distinctDayCount, ev.kotodama.lastDay, dayKey);
    ev.kotodama.distinctDayCount = kday.distinctDayCount;
    ev.kotodama.lastDay = kday.lastDay;
    recordChannel(ev, 'japanese_only', takeUnfamiliar(), ts, dayKey, w);
  }

  markAttemptSeen(ev, params.attemptId);
  return ev;
}

export interface RecordAura3FieldArchiveParams {
  timestamp?: number;
  tzMin?: number;
  rolloverHour?: number;
  clean: boolean;
  /** Strictly true ONLY when learner passed an objective test (never subjective self-rating alone). */
  creditContext?: boolean;
  creditReading?: boolean;
  contextId?: string;
  wordKey?: string;
  senseKey?: string;
  readingKey?: string;
  isJpOnly?: boolean;
  isSentence?: boolean;
  isNuance?: boolean;
  isUnfamiliar?: boolean;
  elapsedDays?: number;
  evidenceWeight?: number;
  attemptId?: string;
}

export function recordAura3FieldArchiveEvidence(
  prev: KanjiAura3EvidenceV1 | undefined,
  params: RecordAura3FieldArchiveParams
): KanjiAura3EvidenceV1 {
  const ev = normalizeAura3Evidence(prev);
  const ts = params.timestamp ?? Date.now();
  const dayKey = toStudyDay(ts, params.tzMin, params.rolloverHour);
  const w = params.evidenceWeight !== undefined ? clampEvidenceWeight(params.evidenceWeight) : 0.42;

  if (!params.clean) {
    recordSolaris(ev, false, true, ts, dayKey, 0, params.attemptId);
    recordDelayedRecall(ev, false, ts, params.elapsedDays, params.attemptId);
    recordEclipseStruggle(ev, 'field_archive', 1, ts);
    markAttemptSeen(ev, params.attemptId);
    return ev;
  }

  // Zero-weight (e.g., revealed / self-rated-only / repeated identical context): never inflate independent mastery!
  if (w <= 0) {
    recordDelayedRecall(ev, true, ts, params.elapsedDays, params.attemptId);
    markAttemptSeen(ev, params.attemptId);
    return ev;
  }

  const doContext = params.creditContext !== false;
  const doReading = params.creditReading !== false && Boolean(params.readingKey);

  // Diminishing/zero credit on identical already-logged contextId (still tracks Singularity genuine delayed gap).
  const isRepeatContext = Boolean(params.contextId && ev.context.contextIds.includes(params.contextId));
  if (isRepeatContext) {
    recordDelayedRecall(ev, true, ts, params.elapsedDays, params.attemptId);
    markAttemptSeen(ev, params.attemptId);
    return ev;
  }

  recordSolaris(ev, true, true, ts, dayKey, w, params.attemptId);
  recordDelayedRecall(ev, true, ts, params.elapsedDays, params.attemptId);
  touchGlobalClean(ev, ts);
  recordEclipseRecovery(ev, ts, dayKey, w, params.attemptId);

  if (doContext) {
    const prevCtxClean = ev.context.cleanCount;
    ev.context.cleanCount += 1;
    ev.context.weightedScore = addWeighted(ev.context.weightedScore, prevCtxClean, w);
    if (params.contextId) ev.context.contextIds = addCappedUnique(ev.context.contextIds, params.contextId);
    if (params.wordKey) ev.context.wordKeys = addCappedUnique(ev.context.wordKeys, params.wordKey);
    if (params.senseKey) ev.context.senseKeys = addCappedUnique(ev.context.senseKeys, params.senseKey);
    ev.context.maxGapDays = updateGap(ev.context.lastCleanAt, ev.context.maxGapDays, ts);
    ev.context.firstCleanAt = minNonZero(ev.context.firstCleanAt, ts);
    ev.context.lastCleanAt = Math.max(ev.context.lastCleanAt, ts);
    const cday = advanceDay(ev.context.distinctDayCount, ev.context.lastDay, dayKey);
    ev.context.distinctDayCount = cday.distinctDayCount;
    ev.context.lastDay = cday.lastDay;
    recordChannel(ev, 'context', Boolean(params.isUnfamiliar), ts, dayKey, w);
  }

  if (doReading && params.readingKey) {
    recordReadingClean(
      ev,
      [params.readingKey],
      params.wordKey,
      Boolean(params.isUnfamiliar),
      ts,
      dayKey,
      w
    );
    if (!doContext) {
      recordChannel(ev, 'reading', Boolean(params.isUnfamiliar), ts, dayKey, w);
    }
  }

  if (params.isJpOnly && doContext) {
    const prevKt = ev.kotodama.jpOnlyCleanCount;
    ev.kotodama.jpOnlyCleanCount += 1;
    ev.kotodama.weightedScore = addWeighted(ev.kotodama.weightedScore, prevKt, w);
    if (params.isSentence) ev.kotodama.sentenceCleanCount += 1;
    else ev.kotodama.clueCleanCount += 1;
    if (params.isNuance) ev.kotodama.nuanceCleanCount += 1;
    if (params.contextId) {
      ev.kotodama.contextIds = addCappedUnique(ev.kotodama.contextIds, params.contextId);
    }
    ev.kotodama.maxGapDays = updateGap(ev.kotodama.lastCleanAt, ev.kotodama.maxGapDays, ts);
    ev.kotodama.firstCleanAt = minNonZero(ev.kotodama.firstCleanAt, ts);
    ev.kotodama.lastCleanAt = Math.max(ev.kotodama.lastCleanAt, ts);
    const kday = advanceDay(ev.kotodama.distinctDayCount, ev.kotodama.lastDay, dayKey);
    ev.kotodama.distinctDayCount = kday.distinctDayCount;
    ev.kotodama.lastDay = kday.lastDay;
    recordChannel(ev, 'japanese_only', Boolean(params.isUnfamiliar), ts, dayKey, w);
  }

  markAttemptSeen(ev, params.attemptId);
  return ev;
}

export interface RecordAura3FudeParams {
  timestamp?: number;
  tzMin?: number;
  rolloverHour?: number;
  /** Strictly true ONLY for Blind Kanken Exam runs (practice drills never earn Sumi). */
  isBlindExam: boolean;
  passed: boolean;
  flawless?: boolean;
  promptKind?: 'meaning' | 'kana';
  accuracyPct?: number;
  elapsedDays?: number;
  evidenceWeight?: number;
  attemptId?: string;
}

export function recordAura3FudeEvidence(
  prev: KanjiAura3EvidenceV1 | undefined,
  params: RecordAura3FudeParams
): KanjiAura3EvidenceV1 {
  const ev = normalizeAura3Evidence(prev);
  if (!params.isBlindExam) return ev;

  const ts = params.timestamp ?? Date.now();
  const dayKey = toStudyDay(ts, params.tzMin, params.rolloverHour);
  const w = clampEvidenceWeight(params.evidenceWeight ?? (params.flawless ? 1.5 : 1.15));
  ev.sumi.blindAttemptCount += 1;

  recordSolaris(ev, params.passed, true, ts, dayKey, w, params.attemptId);
  recordDelayedRecall(ev, params.passed, ts, params.elapsedDays, params.attemptId);

  if (!params.passed) {
    recordEclipseStruggle(ev, 'fude_blind', 1, ts);
    if (params.flawless) {
      recordChallenge(ev, 'blind_flawless', 0, false, ts, dayKey);
    }
    markAttemptSeen(ev, params.attemptId);
    return ev;
  }

  touchGlobalClean(ev, ts);
  recordEclipseRecovery(ev, ts, dayKey, w, params.attemptId);

  const prevPass = ev.sumi.blindPassCount;
  ev.sumi.blindPassCount += 1;
  ev.sumi.weightedScore = addWeighted(ev.sumi.weightedScore, prevPass, w);
  if (params.flawless) {
    ev.sumi.flawlessPassCount += 1;
    recordChallenge(ev, 'blind_flawless', 1.8, true, ts, dayKey);
  }
  if (params.promptKind === 'meaning') ev.sumi.meaningPassCount += 1;
  if (params.promptKind === 'kana') ev.sumi.kanaPassCount += 1;
  if (typeof params.accuracyPct === 'number' && Number.isFinite(params.accuracyPct)) {
    ev.sumi.bestAccuracy = Math.max(ev.sumi.bestAccuracy, Math.min(100, params.accuracyPct));
  }
  ev.sumi.maxGapDays = updateGap(ev.sumi.lastPassAt, ev.sumi.maxGapDays, ts);
  ev.sumi.firstPassAt = minNonZero(ev.sumi.firstPassAt, ts);
  ev.sumi.lastPassAt = Math.max(ev.sumi.lastPassAt, ts);
  const sday = advanceDay(ev.sumi.distinctDayCount, ev.sumi.lastDay, dayKey);
  ev.sumi.distinctDayCount = sday.distinctDayCount;
  ev.sumi.lastDay = sday.lastDay;

  recordChannel(ev, 'handwriting', true, ts, dayKey, w);
  markAttemptSeen(ev, params.attemptId);
  return ev;
}

export interface RecordAura3KiwamiParams {
  timestamp?: number;
  tzMin?: number;
  rolloverHour?: number;
  score: number;
  passed: boolean;
  mastered?: boolean;
  elapsedDays?: number;
  evidenceWeight?: number;
  attemptId?: string;
}

export function recordAura3KiwamiEvidence(
  prev: KanjiAura3EvidenceV1 | undefined,
  params: RecordAura3KiwamiParams
): KanjiAura3EvidenceV1 {
  const ev = normalizeAura3Evidence(prev);
  const ts = params.timestamp ?? Date.now();
  const dayKey = toStudyDay(ts, params.tzMin, params.rolloverHour);
  const safeScore = Math.max(0, Math.min(100, Number.isFinite(params.score) ? params.score : 0));
  const w = clampEvidenceWeight(params.evidenceWeight ?? (safeScore >= 90 ? 1.7 : 1.4));

  ev.kiwami.attemptCount += 1;
  ev.kiwami.bestScore = Math.max(ev.kiwami.bestScore, safeScore);
  recordSolaris(ev, params.passed, true, ts, dayKey, w, params.attemptId);
  recordDelayedRecall(ev, params.passed, ts, params.elapsedDays, params.attemptId);

  if (!params.passed) {
    recordEclipseStruggle(ev, 'kiwami', 1, ts, { isSevereLoss: true });
    recordChallenge(ev, 'kiwami', 0, false, ts, dayKey);
    markAttemptSeen(ev, params.attemptId);
    return ev;
  }

  touchGlobalClean(ev, ts);
  recordEclipseRecovery(ev, ts, dayKey, w, params.attemptId);

  ev.kiwami.passCount += 1;
  ev.kiwami.firstPassAt = minNonZero(ev.kiwami.firstPassAt, ts);
  ev.kiwami.lastPassAt = Math.max(ev.kiwami.lastPassAt, ts);
  if (params.mastered || safeScore >= 85) {
    ev.kiwami.mastered = true;
  }

  ev.quasar.kiwamiCleared = true;
  recordChallenge(ev, 'kiwami', 2.4, true, ts, dayKey);
  recordChannel(ev, 'meaning', false, ts, dayKey, w);
  recordChannel(ev, 'reading', false, ts, dayKey, w);
  markAttemptSeen(ev, params.attemptId);
  return ev;
}

export interface RecordAura3ListeningParams {
  timestamp?: number;
  tzMin?: number;
  rolloverHour?: number;
  level: HibikiListeningLevel;
  clean: boolean;
  heardAudio: boolean;
  transcriptRevealedBeforeAnswer: boolean;
  usedHint?: boolean;
  contextId?: string;
  isUnfamiliar?: boolean;
  paceRatio?: number;
  elapsedDays?: number;
  evidenceWeight?: number;
  attemptId?: string;
}

export function recordAura3ListeningEvidence(
  prev: KanjiAura3EvidenceV1 | undefined,
  params: RecordAura3ListeningParams
): KanjiAura3EvidenceV1 {
  const ev = normalizeAura3Evidence(prev);
  // Anti-cheat: strictly listening-first (must have heard audio with transcript hidden).
  if (!params.heardAudio || params.transcriptRevealedBeforeAnswer) {
    return ev;
  }

  const ts = params.timestamp ?? Date.now();
  const dayKey = toStudyDay(ts, params.tzMin, params.rolloverHour);
  const isClean = params.clean && !params.usedHint;
  const w = clampEvidenceWeight(params.evidenceWeight);

  recordSolaris(ev, isClean, !params.usedHint, ts, dayKey, w, params.attemptId);
  recordDelayedRecall(ev, isClean, ts, params.elapsedDays, params.attemptId);

  if (!isClean) {
    if (!params.clean) recordEclipseStruggle(ev, 'listening', 1, ts);
    markAttemptSeen(ev, params.attemptId);
    return ev;
  }

  touchGlobalClean(ev, ts);
  recordEclipseRecovery(ev, ts, dayKey, w, params.attemptId);

  recordHibikiClean(ev, params.level, params.contextId, ts, dayKey, w);
  recordPace(ev, 'listening', params.paceRatio, true, ts, dayKey);
  recordChannel(
    ev,
    'listening',
    Boolean(params.isUnfamiliar || params.level === 'unfamiliar_sentence' || params.level === 'rich_speech'),
    ts,
    dayKey,
    w
  );

  markAttemptSeen(ev, params.attemptId);
  return ev;
}
