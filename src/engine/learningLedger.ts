/**
 * KUROGANE · Persistent Learning Ledger, Epistemic Gate & Expansion Evidence Adapter (v2.2)
 *
 * Pure TypeScript module (zero CSS/DOM imports). Handles:
 *  - Idempotent `LedgerEventV2` ingestion (deduplicated by `eventUid` and `dedupNonce`)
 *  - 18-hour per-facet exposure-to-recall gate (`E0_EXPOSURE` resets spacing clock)
 *  - Compact `DailyLedgerRollupV2` aggregation (5-year hot save footprint < 380 KB)
 *  - `MonthlyObservatorySnapshotV1` checkpoints for instant Time-Capsule radar scrubbing
 *  - Immutable `MigrationItemAnchorV1` capture & honest `v5 -> v6` backfill (`provenance: 'backfilled_estimate'`)
 *  - Versioned `emitExpansionEvidence` adapter contract for Stage 2 expansions (New Sekai)
 *  - Transient `WeakMap` draft attachment so pure arena reducers stay 100% synchronous while
 *    `LifelongVault.commitProfileCommand` allocates atomic `deviceSeq` + `HLC` inside ACID IDB txns.
 */

import type { KanjiProgress, PlayerSaveData, SavedAiriNote } from '../types/kanji';
import {
  CURRENT_ENGINE_VERSION,
  CURRENT_HYPOTHESIS_VERSION,
  PORTFOLIO_FACET_IDS,
  type DailyCommissionSlotCounts,
  type DailyLedgerRollupV2,
  type DailyRollupActivityEntryV1,
  type EpistemicTier,
  type ExpansionEvidencePayloadV1,
  type FacetClaimV2,
  type FieldArchiveItemAnchor,
  type KanjiItemAnchor,
  type KuroganeArenaId,
  type LearningLedgerStateV1,
  type LedgerEventDraft,
  type LedgerEventV2,
  type LivingItemAnchor,
  type MigrationItemAnchorV1,
  type MonthlyObservatorySnapshotV1,
  type PortfolioFacetId,
  type ProfileMetaV1,
  type StabilityCohortCounts,
} from '../types/lifelongProfile';
import { fsrsRetrievability } from './fsrs45';
import {
  advanceHlc,
  clampRolloverHour,
  computeEngagedActiveMs,
  computeStudyDayKey,
  DEFAULT_ROLLOVER_HOUR,
  getLocalTzOffsetMin,
  studyDayToMonthKey,
} from './hlcClock';
import {
  generateRandomId,
  isSeqPresentInSyncVector,
  recordSeqInSyncVector,
  type CommitCommandContext,
} from './lifelongIdb';
import { resolveCanonicalSkillUri } from './skillUriRegistry';

const DAY_MS = 86_400_000;
export const DELAYED_RECALL_MIN_DAYS = 0.75; // 18 hours overnight consolidation gate
const MAX_RECENT_DEDUP_IDS = 600;
const MAX_HOT_AIRI_NOTES = 200;

export const TIER_INDEX: Record<EpistemicTier, 0 | 1 | 2 | 3 | 4 | 5> = {
  E0_EXPOSURE: 0,
  E1_SCAFFOLDED: 1,
  E2_RECOGNITION: 2,
  E3_PRODUCTION: 3,
  E4_DELAYED_RECALL: 4,
  E5_FAR_TRANSFER: 5,
};

const ARENA_BIT: Record<string, number> = {
  mode1_forge: 1 << 0,
  mode1_golden_recall: 1 << 1,
  mode2_story: 1 << 2,
  mode3_kiwami: 1 << 3,
  mode4_fude: 1 << 4,
  specialized_rescue: 1 << 5,
  living_route: 1 << 6,
  living_vocab: 1 << 7,
  living_grammar: 1 << 8,
  living_immersion: 1 << 9,
  field_archive: 1 << 10,
  new_sekai: 1 << 11,
  mode1_kana: 1 << 12,
  talking_airi: 1 << 13,
};

function getArenaBit(arena: KuroganeArenaId): number {
  return ARENA_BIT[arena] ?? (1 << 14);
}

/**
 * Legacy Mode 2 (`mode2_story`) is deprecated: historical events and saves remain preserved
 * losslessly for archival continuity, while active proficiency estimates exclude them unless
 * corroborated by active AI.RI-led learning systems.
 */
export function isDeprecatedLegacyArena(arena: KuroganeArenaId | string): boolean {
  return arena === 'mode2_story';
}

export interface ActiveKanjiStabilityProfile {
  hasActiveEvidence: boolean;
  /** Primary active S_90 stability (null when only deprecated Mode 2 or untouched defaults exist). */
  primaryStabilityDays: number | null;
  difficulty: number;
  lastActiveTestedAt: number;
  meaningStability: number | null;
  meaningTestedAt: number;
  readingStability: number | null;
  readingTestedAt: number;
  orthographyStability: number | null;
  orthographyTestedAt: number;
  contextStability: number | null;
  contextTestedAt: number;
}

/**
 * Resolves modality- and facet-specific stability strictly from active learning systems
 * (Mode 1 Kanji/Hiragana Forge, Mode 4 Fude, Mode 3 Kiwami, Living Japanese, Field Archive, New Sekai).
 * Explicitly ignores `mode2FsrsStabilityDays` (both its `1.0` default on untouched kanji and legacy Mode 2 scores).
 */
export function resolveActiveKanjiStability(p: KanjiProgress | undefined): ActiveKanjiStabilityProfile {
  if (!p) {
    return {
      hasActiveEvidence: false,
      primaryStabilityDays: null,
      difficulty: 5.0,
      lastActiveTestedAt: 0,
      meaningStability: null,
      meaningTestedAt: 0,
      readingStability: null,
      readingTestedAt: 0,
      orthographyStability: null,
      orthographyTestedAt: 0,
      contextStability: null,
      contextTestedAt: 0,
    };
  }

  const mClock = p.retrievalV1?.meaning;
  const rClock = p.retrievalV1?.reading;
  const cClock = p.retrievalV1?.context;

  const hasActiveMode1 =
    p.seenCount > 0 ||
    p.correctCount > 0 ||
    p.wrongCount > 0 ||
    (p.masteredMeanings?.length ?? 0) > 0 ||
    (p.forgeTriggerCount ?? 0) > 0;
  const hasActiveReading =
    (p.readingSeenCount ?? 0) > 0 ||
    (p.readingCorrectCount ?? 0) > 0 ||
    (p.masteredReadings?.length ?? 0) > 0 ||
    (p.typedReadings?.length ?? 0) > 0;
  const hasActiveWriting =
    (p.writingSeenCount ?? 0) > 0 ||
    (p.writingCleanSolves ?? 0) > 0 ||
    (p.writingBlindExamPasses ?? 0) > 0;
  const hasActiveLivingContext =
    (p.livingRoutesCompleted ?? 0) > 0 ||
    (p.livingImmersionReads ?? 0) > 0 ||
    (p.livingVocabIndependent ?? 0) > 0 ||
    (p.typedWordIds?.length ?? 0) > 0 ||
    (p.masteredHiraganaWords?.length ?? 0) > 0;

  const meaningStability =
    mClock && (mClock.tested > 0 || (mClock.seen > 0 && hasActiveMode1))
      ? Math.max(0.25, mClock.stability)
      : hasActiveMode1
        ? Math.max(0.25, p.mode1FsrsStabilityDays ?? 1.0)
        : null;
  const meaningTestedAt =
    mClock && mClock.tested > 0
      ? mClock.tested
      : hasActiveMode1
        ? p.lastSeenAt || mClock?.seen || 0
        : 0;

  const readingStability =
    rClock && (rClock.tested > 0 || (rClock.seen > 0 && hasActiveReading))
      ? Math.max(0.25, rClock.stability)
      : hasActiveReading
        ? Math.max(0.25, p.mode1FsrsStabilityDays ?? 1.0)
        : null;
  const readingTestedAt =
    rClock && rClock.tested > 0
      ? rClock.tested
      : hasActiveReading
        ? p.lastSeenAt || rClock?.seen || 0
        : 0;

  // Orthography stability derives strictly from Mode 4 Fude blind/clean work — never Mode 1 MCQ or Mode 2!
  const orthographyStability =
    (p.writingBlindExamPasses ?? 0) > 0
      ? Math.min(90, 7 + (p.writingBlindExamPasses ?? 0) * 7 + (p.writingBlindFlawlessPasses ?? 0) * 5)
      : (p.writingCleanSolves ?? 0) > 0
        ? Math.min(14, 1 + (p.writingCleanSolves ?? 0) * 1.5)
        : null;
  const orthographyTestedAt = hasActiveWriting ? p.writingLastAt || 0 : 0;

  // Context stability accepts `retrievalV1.context` ONLY when corroborated by active Living/FieldArchive/typed-word evidence!
  const contextStability =
    hasActiveLivingContext && cClock && cClock.tested > 0
      ? Math.max(0.25, cClock.stability)
      : hasActiveLivingContext
        ? Math.min(30, 1 + (p.livingRoutesCompleted ?? 0) * 1.5 + (p.livingVocabIndependent ?? 0) * 2)
        : null;
  const contextTestedAt = hasActiveLivingContext ? cClock?.tested || p.lastSeenAt || 0 : 0;

  const activeStabilities = [
    meaningStability,
    readingStability,
    orthographyStability,
    contextStability,
  ].filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0);

  const hasActiveEvidence =
    activeStabilities.length > 0 || Boolean(p.mastered) || (p.mode3Attempts ?? 0) > 0;

  const primaryStabilityDays =
    activeStabilities.length > 0
      ? Number(
          (
            meaningStability ??
            readingStability ??
            contextStability ??
            orthographyStability ??
            activeStabilities[0]
          ).toFixed(2)
        )
      : p.mastered
        ? Math.max(0.25, p.mode1FsrsStabilityDays ?? 7.0)
        : null;

  const lastActiveTestedAt = Math.max(
    meaningTestedAt,
    readingTestedAt,
    orthographyTestedAt,
    contextTestedAt,
    p.masteredAt ?? 0
  );

  return {
    hasActiveEvidence,
    primaryStabilityDays,
    difficulty: hasActiveMode1 || hasActiveReading ? p.mode1FsrsDifficulty ?? 5.0 : 5.0,
    lastActiveTestedAt,
    meaningStability,
    meaningTestedAt,
    readingStability,
    readingTestedAt,
    orthographyStability,
    orthographyTestedAt,
    contextStability,
    contextTestedAt,
  };
}

// =============================================================================
// 1. TRANSIENT DRAFT QUEUE BRIDGE (ZERO JSON BLOAT ON PURE REDUCERS)
// =============================================================================

const DRAFT_EVENTS_BY_SAVE = new WeakMap<PlayerSaveData, LedgerEventDraft[]>();
const OVERFLOW_NOTES_BY_SAVE = new WeakMap<PlayerSaveData, SavedAiriNote[]>();

export function attachLedgerDrafts(
  save: PlayerSaveData,
  drafts: LedgerEventDraft | LedgerEventDraft[]
): PlayerSaveData {
  const list = Array.isArray(drafts) ? drafts : [drafts];
  if (list.length === 0) return save;
  const existing = DRAFT_EVENTS_BY_SAVE.get(save);
  if (existing) {
    existing.push(...list);
  } else {
    DRAFT_EVENTS_BY_SAVE.set(save, [...list]);
  }
  return save;
}

export function getAttachedLedgerDrafts(save: PlayerSaveData): LedgerEventDraft[] {
  return [...(DRAFT_EVENTS_BY_SAVE.get(save) ?? [])];
}

export function consumeAttachedLedgerDrafts(save: PlayerSaveData): LedgerEventDraft[] {
  const drafts = DRAFT_EVENTS_BY_SAVE.get(save);
  if (!drafts || drafts.length === 0) return [];
  DRAFT_EVENTS_BY_SAVE.delete(save);
  return drafts;
}

export function attachOverflowAiriNotes(
  save: PlayerSaveData,
  notes: SavedAiriNote[]
): PlayerSaveData {
  if (notes.length === 0) return save;
  const existing = OVERFLOW_NOTES_BY_SAVE.get(save);
  if (existing) {
    existing.push(...notes);
  } else {
    OVERFLOW_NOTES_BY_SAVE.set(save, [...notes]);
  }
  return save;
}

export function getAttachedOverflowAiriNotes(save: PlayerSaveData): SavedAiriNote[] {
  return [...(OVERFLOW_NOTES_BY_SAVE.get(save) ?? [])];
}

export function consumeOverflowAiriNotes(save: PlayerSaveData): SavedAiriNote[] {
  const notes = OVERFLOW_NOTES_BY_SAVE.get(save);
  if (!notes || notes.length === 0) return [];
  OVERFLOW_NOTES_BY_SAVE.delete(save);
  return notes;
}

// =============================================================================
// 2. INITIALIZATION, NORMALIZATION & MIGRATION ANCHORS
// =============================================================================

export function createEmptyFacetCounts(): Record<PortfolioFacetId, number> {
  return {
    orthography: 0,
    reading: 0,
    vocabulary: 0,
    grammar: 0,
    comprehension: 0,
    transfer: 0,
    retention: 0,
  };
}

export function createEmptyDailyRollup(
  day: string,
  provenance: DailyLedgerRollupV2['provenance'] = 'recorded'
): DailyLedgerRollupV2 {
  return {
    day,
    provenance,
    activeSec: 0,
    sessionsCount: 0,
    promptsTotal: 0,
    byTier: [0, 0, 0, 0, 0, 0],
    outcomes: [0, 0, 0, 0],
    arenasMask: 0,
    facetCleanCounts: createEmptyFacetCounts(),
    delayedRecalls: [0, 0, 0, 0],
    delayedAttempts: [0, 0, 0, 0],
  };
}

export function createEmptyLedgerState(): LearningLedgerStateV1 {
  return {
    schema: 1,
    rollups: {},
    monthlySnapshots: [],
    recentEventUids: [],
    recentDedupNonces: [],
    facetExposureClocks: {},
  };
}

export function createInitialProfileMeta(params?: {
  nowMs?: number;
  migratedFromVersion?: number;
  rolloverHour?: number;
  heritageSnapshot?: ProfileMetaV1['heritageSnapshot'];
  deviceId?: string;
}): ProfileMetaV1 {
  const now = params?.nowMs ?? Date.now();
  const hlcRes = advanceHlc(now, null, params?.deviceId ?? 'dev_init');
  return {
    schema: 1,
    profileId: generateRandomId('prf'),
    createdAt: now,
    ...(typeof params?.migratedFromVersion === 'number'
      ? { migratedFromVersion: params.migratedFromVersion }
      : {}),
    saveRevision: 1,
    lastHlc: hlcRes.hlc,
    syncVector: {},
    rolloverHour: clampRolloverHour(params?.rolloverHour ?? DEFAULT_ROLLOVER_HOUR),
    ...(params?.heritageSnapshot ? { heritageSnapshot: params.heritageSnapshot } : {}),
  };
}

export function normalizeProfileMeta(
  raw: Partial<ProfileMetaV1> | undefined,
  fallback?: { nowMs?: number; migratedFromVersion?: number; heritageSnapshot?: ProfileMetaV1['heritageSnapshot'] }
): ProfileMetaV1 {
  if (!raw || typeof raw !== 'object' || typeof raw.profileId !== 'string' || !raw.profileId) {
    return createInitialProfileMeta(fallback);
  }
  const syncVector: ProfileMetaV1['syncVector'] = {};
  if (raw.syncVector && typeof raw.syncVector === 'object') {
    for (const [devId, range] of Object.entries(raw.syncVector)) {
      if (
        range &&
        typeof range === 'object' &&
        typeof range.contiguousSeq === 'number' &&
        typeof range.maxSeenSeq === 'number'
      ) {
        syncVector[devId] = {
          contiguousSeq: Math.max(0, Math.floor(range.contiguousSeq)),
          maxSeenSeq: Math.max(0, Math.floor(range.maxSeenSeq)),
          ...(Array.isArray(range.gaps) && range.gaps.length > 0
            ? {
                gaps: range.gaps.filter(
                  (g): g is [number, number] =>
                    Array.isArray(g) && g.length === 2 && Number.isInteger(g[0]) && Number.isInteger(g[1]) && g[0] <= g[1]
                ),
              }
            : {}),
        };
      }
    }
  }
  return {
    schema: 1,
    profileId: raw.profileId,
    createdAt: typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt) ? raw.createdAt : fallback?.nowMs ?? Date.now(),
    ...(typeof raw.migratedFromVersion === 'number' ? { migratedFromVersion: raw.migratedFromVersion } : {}),
    saveRevision: typeof raw.saveRevision === 'number' && Number.isInteger(raw.saveRevision) && raw.saveRevision >= 0 ? raw.saveRevision : 1,
    lastHlc: typeof raw.lastHlc === 'string' && raw.lastHlc.length > 0 ? raw.lastHlc : advanceHlc(fallback?.nowMs ?? Date.now(), null, 'dev_init').hlc,
    syncVector,
    rolloverHour: clampRolloverHour(raw.rolloverHour),
    ...(typeof raw.lastExternalBackupAt === 'number' && Number.isFinite(raw.lastExternalBackupAt)
      ? { lastExternalBackupAt: raw.lastExternalBackupAt }
      : {}),
    ...(raw.heritageSnapshot && typeof raw.heritageSnapshot === 'object'
      ? { heritageSnapshot: raw.heritageSnapshot }
      : fallback?.heritageSnapshot
        ? { heritageSnapshot: fallback.heritageSnapshot }
        : {}),
  };
}

/**
 * Canonical single-source-of-truth classifier mapping one LedgerEventV2 to its
 * earned daily commission slot increments. Shared by `ingestLedgerEvent` (rollup storage)
 * and `evaluateDailyRituals` (live event evaluation) so Hub and Observatory never diverge.
 * Excludes deprecated Mode 2 arenas, passive `E0_EXPOSURE` forfeits, and failed guesses.
 */
export function classifyLedgerEventCommissionSlots(ev: LedgerEventV2): DailyCommissionSlotCounts {
  if (
    isDeprecatedLegacyArena(ev.arena) ||
    ev.tier === 'E0_EXPOSURE' ||
    ev.outcome === 'failed' ||
    ev.outcome === 'exposed'
  ) {
    return { due: 0, remedy: 0, output: 0, immersion: 0 };
  }
  return {
    due:
      ev.arena === 'mode1_forge' ||
      ev.arena === 'mode1_golden_recall' ||
      ev.arena === 'mode1_kana' ||
      ev.arena === 'field_archive' ||
      ev.tier === 'E4_DELAYED_RECALL'
        ? 1
        : 0,
    remedy:
      ev.arena === 'mode4_fude' ||
      (ev.arena === 'specialized_rescue' && ev.outcome === 'clean') ||
      ev.arena === 'living_grammar' ||
      (ev.arena !== 'specialized_rescue' && ev.outcome === 'recovered')
        ? 1
        : 0,
    output:
      ev.arena === 'living_route' ||
      ev.arena === 'living_vocab' ||
      ev.arena === 'mode1_golden_recall' ||
      ev.arena === 'mode3_kiwami' ||
      ev.arena === 'talking_airi' ||
      ev.arena === 'new_sekai' ||
      ev.modality === 'kumi_tiles' ||
      ev.modality === 'typed_kana' ||
      ev.modality === 'typed_kanji_jp' ||
      ev.modality === 'free_response'
        ? 1
        : 0,
    immersion:
      ev.arena === 'living_immersion' ||
      ev.arena === 'living_vocab' ||
      ev.arena === 'talking_airi' ||
      ev.arena === 'field_archive'
        ? 1
        : 0,
  };
}

/**
 * Single authoritative arena -> activity feed bucket ID classifier shared by
 * `ingestLedgerEvent` (rollup persistence) and `evaluateDailyRituals` (display).
 */
export function classifyLedgerEventActivityBucketId(arena: LedgerEventV2['arena']): string {
  switch (arena) {
    case 'mode1_forge':
      return 'mode1';
    case 'mode1_kana':
      return 'mode1_kana';
    case 'mode1_golden_recall':
      return 'typing_recall';
    case 'mode4_fude':
      return 'fude';
    case 'specialized_rescue':
      return 'rescue';
    case 'mode3_kiwami':
      return 'kiwami';
    case 'field_archive':
      return 'archive';
    case 'living_immersion':
      return 'living_adv';
    case 'living_grammar':
      return 'living_grammar';
    case 'talking_airi':
      return 'talking_airi';
    default:
      return 'living';
  }
}

/**
 * Single pure lossless Daily EXP classifier returning integer hundredths of EXP
 * (100 subunits = 1.00 EXP). Shared identically across raw event evaluation,
 * compacted DailyLedgerRollupV2 persistence, archive restore, and multi-device merge.
 *
 * - Strictly returns 0 for deprecated Mode 2 arenas and passive E0_EXPOSURE events.
 * - Aggregates losslessly first; UI rounds to whole EXP only at final display.
 */
export function computeLedgerEventDailyExpSubunits(ev: LedgerEventV2): number {
  if (isDeprecatedLegacyArena(ev.arena)) return 0;
  if (ev.tier === 'E0_EXPOSURE') return 0;

  const isClean = ev.outcome === 'clean';
  const isAssistedOrRecovered = ev.outcome === 'assisted' || ev.outcome === 'recovered';
  const isFailedAttempt = ev.outcome === 'failed';

  const outcomeFactor = isClean ? 1.0 : isAssistedOrRecovered ? 0.5 : isFailedAttempt ? 0.2 : 0;
  if (outcomeFactor <= 0) return 0;

  const tierBoost =
    ev.tier === 'E5_FAR_TRANSFER'
      ? 1.35
      : ev.tier === 'E4_DELAYED_RECALL'
        ? 1.25
        : ev.tier === 'E3_PRODUCTION'
          ? 1.15
          : ev.tier === 'E2_RECOGNITION'
            ? 1.0
            : 0.72;

  let base = 4.5;
  switch (ev.arena) {
    case 'mode1_forge':
      base = ev.tier === 'E3_PRODUCTION' || ev.tier === 'E4_DELAYED_RECALL' ? 5.2 : 4.2;
      break;
    case 'mode1_kana':
      base = ev.tier === 'E3_PRODUCTION' ? 4.8 : 3.4;
      break;
    case 'mode1_golden_recall':
      base = 7.5;
      break;
    case 'talking_airi':
      base = 10.5;
      break;
    case 'mode4_fude':
      base = ev.tier === 'E3_PRODUCTION' || ev.tier === 'E4_DELAYED_RECALL' ? 13.0 : 8.0;
      break;
    case 'mode3_kiwami':
      base = 12.0;
      break;
    case 'specialized_rescue':
      base = 9.0;
      break;
    case 'field_archive':
      base = 5.0;
      break;
    case 'living_route':
    case 'living_vocab':
      base = 8.0;
      break;
    case 'living_grammar':
      base = 9.5;
      break;
    case 'living_immersion':
      base = 11.0;
      break;
    default:
      base = 4.0;
      break;
  }

  return Math.round(base * outcomeFactor * tierBoost * 100);
}

export function normalizeLedgerState(raw?: Partial<LearningLedgerStateV1>): LearningLedgerStateV1 {
  const base = createEmptyLedgerState();
  if (!raw || typeof raw !== 'object') return base;

  const rollups: Record<string, DailyLedgerRollupV2> = {};
  if (raw.rollups && typeof raw.rollups === 'object') {
    for (const [day, entry] of Object.entries(raw.rollups)) {
      if (!entry || typeof entry !== 'object' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
      const facetCounts = createEmptyFacetCounts();
      if (entry.facetCleanCounts && typeof entry.facetCleanCounts === 'object') {
        for (const f of PORTFOLIO_FACET_IDS) {
          const v = entry.facetCleanCounts[f];
          if (typeof v === 'number' && Number.isFinite(v) && v >= 0) facetCounts[f] = Math.floor(v);
        }
      }
      rollups[day] = {
        day,
        provenance:
          entry.provenance === 'backfilled_estimate' || entry.provenance === 'mixed'
            ? entry.provenance
            : 'recorded',
        activeSec: typeof entry.activeSec === 'number' && entry.activeSec >= 0 ? Math.round(entry.activeSec) : 0,
        ...(entry.activeSecByArena && typeof entry.activeSecByArena === 'object'
          ? { activeSecByArena: { ...entry.activeSecByArena } }
          : {}),
        sessionsCount: typeof entry.sessionsCount === 'number' ? Math.max(0, Math.floor(entry.sessionsCount)) : 0,
        promptsTotal: typeof entry.promptsTotal === 'number' ? Math.max(0, Math.floor(entry.promptsTotal)) : 0,
        byTier:
          Array.isArray(entry.byTier) && entry.byTier.length === 6
            ? [
                Number(entry.byTier[0]) || 0,
                Number(entry.byTier[1]) || 0,
                Number(entry.byTier[2]) || 0,
                Number(entry.byTier[3]) || 0,
                Number(entry.byTier[4]) || 0,
                Number(entry.byTier[5]) || 0,
              ]
            : [0, 0, 0, 0, 0, 0],
        outcomes:
          Array.isArray(entry.outcomes) && entry.outcomes.length === 4
            ? [
                Number(entry.outcomes[0]) || 0,
                Number(entry.outcomes[1]) || 0,
                Number(entry.outcomes[2]) || 0,
                Number(entry.outcomes[3]) || 0,
              ]
            : [0, 0, 0, 0],
        arenasMask: typeof entry.arenasMask === 'number' ? entry.arenasMask : 0,
        facetCleanCounts: facetCounts,
        ...(entry.commissionCounts && typeof entry.commissionCounts === 'object'
          ? {
              commissionCounts: {
                due: Math.max(0, Math.floor(Number(entry.commissionCounts.due) || 0)),
                remedy: Math.max(0, Math.floor(Number(entry.commissionCounts.remedy) || 0)),
                output: Math.max(0, Math.floor(Number(entry.commissionCounts.output) || 0)),
                immersion: Math.max(0, Math.floor(Number(entry.commissionCounts.immersion) || 0)),
              },
            }
          : {}),
        ...(entry.dailyExpVersion === 1 && typeof entry.dailyExpSubunits === 'number' && Number.isFinite(entry.dailyExpSubunits)
          ? {
              dailyExpVersion: 1 as const,
              dailyExpSubunits: Math.max(0, Math.round(entry.dailyExpSubunits)),
              ...(entry.dailyExpByActivity && typeof entry.dailyExpByActivity === 'object'
                ? {
                    dailyExpByActivity: Object.fromEntries(
                      Object.entries(entry.dailyExpByActivity)
                        .filter(([, v]) => v && typeof v === 'object')
                        .map(([k, v]) => [
                          k,
                          {
                            count: Math.max(0, Math.floor(Number(v.count) || 0)),
                            cleanCount: Math.max(0, Math.floor(Number(v.cleanCount) || 0)),
                            expSubunits: Math.max(0, Math.round(Number(v.expSubunits) || 0)),
                          },
                        ])
                    ) as Record<string, DailyRollupActivityEntryV1>,
                  }
                : {}),
            }
          : {}),
        delayedRecalls:
          Array.isArray(entry.delayedRecalls) && entry.delayedRecalls.length === 4
            ? [
                Number(entry.delayedRecalls[0]) || 0,
                Number(entry.delayedRecalls[1]) || 0,
                Number(entry.delayedRecalls[2]) || 0,
                Number(entry.delayedRecalls[3]) || 0,
              ]
            : [0, 0, 0, 0],
        delayedAttempts:
          Array.isArray(entry.delayedAttempts) && entry.delayedAttempts.length === 4
            ? [
                Number(entry.delayedAttempts[0]) || 0,
                Number(entry.delayedAttempts[1]) || 0,
                Number(entry.delayedAttempts[2]) || 0,
                Number(entry.delayedAttempts[3]) || 0,
              ]
            : [0, 0, 0, 0],
        ...(typeof entry.brierSumSq === 'number' ? { brierSumSq: entry.brierSumSq } : {}),
        ...(typeof entry.brierBiasSum === 'number' ? { brierBiasSum: entry.brierBiasSum } : {}),
        ...(typeof entry.brierCount === 'number' ? { brierCount: entry.brierCount } : {}),
        ...(typeof entry.kintsugiRecoveries === 'number' ? { kintsugiRecoveries: entry.kintsugiRecoveries } : {}),
        ...(typeof entry.fudeBlindGraduations === 'number' ? { fudeBlindGraduations: entry.fudeBlindGraduations } : {}),
        ...(Array.isArray(entry.topTraps) ? { topTraps: entry.topTraps.filter((t): t is string => typeof t === 'string').slice(0, 5) } : {}),
        ...(typeof entry.dayResidualSum === 'number' ? { dayResidualSum: entry.dayResidualSum } : {}),
      };
    }
  }

  return {
    schema: 1,
    rollups,
    monthlySnapshots: Array.isArray(raw.monthlySnapshots) ? raw.monthlySnapshots : [],
    recentEventUids: Array.isArray(raw.recentEventUids)
      ? raw.recentEventUids.filter((u): u is string => typeof u === 'string').slice(-MAX_RECENT_DEDUP_IDS)
      : [],
    recentDedupNonces: Array.isArray(raw.recentDedupNonces)
      ? raw.recentDedupNonces.filter((u): u is string => typeof u === 'string').slice(-MAX_RECENT_DEDUP_IDS)
      : [],
    facetExposureClocks:
      raw.facetExposureClocks && typeof raw.facetExposureClocks === 'object'
        ? { ...raw.facetExposureClocks }
        : {},
    ...(raw.migrationAnchors && raw.migrationAnchors.schema === 1
      ? { migrationAnchors: raw.migrationAnchors }
      : {}),
    ...(typeof raw.lastBackfilledAt === 'number' ? { lastBackfilledAt: raw.lastBackfilledAt } : {}),
    ...(typeof raw.lastSnapshotMonth === 'string' ? { lastSnapshotMonth: raw.lastSnapshotMonth } : {}),
  };
}

/**
 * Captures an immutable pre-divergence baseline for every pre-existing kanji, Living skill,
 * and Field Archive card at v5 -> v6 migration so concurrent multi-device replay starts
 * from one mathematically shared common anchor.
 */
export function captureMigrationAnchors(
  save: PlayerSaveData,
  nowMs: number = Date.now()
): MigrationItemAnchorV1 {
  const kanji: Record<string, KanjiItemAnchor> = {};
  for (const [char, p] of Object.entries(save.progress ?? {})) {
    const active = resolveActiveKanjiStability(p);
    const hasLegacyMode2 = (p.mode2Attempts ?? 0) > 0 || (p.mode25Attempts ?? 0) > 0;
    const sanitizedActiveClocks: KanjiProgress['retrievalV1'] = {};
    if (p.retrievalV1?.meaning) sanitizedActiveClocks.meaning = { ...p.retrievalV1.meaning };
    if (p.retrievalV1?.reading) sanitizedActiveClocks.reading = { ...p.retrievalV1.reading };
    if (
      p.retrievalV1?.context &&
      ((p.livingRoutesCompleted ?? 0) > 0 ||
        (p.livingImmersionReads ?? 0) > 0 ||
        (p.livingVocabIndependent ?? 0) > 0)
    ) {
      sanitizedActiveClocks.context = { ...p.retrievalV1.context };
    }
    kanji[char] = {
      s: active.primaryStabilityDays ?? 1.0,
      d: active.difficulty,
      reps: p.correctCount ?? 0,
      lapses: p.wrongCount ?? 0,
      lastSeenAt: active.lastActiveTestedAt || (active.hasActiveEvidence ? p.lastSeenAt ?? 0 : 0),
      mastered: Boolean(p.mastered),
      fudeBlindGraduated: (p.writingBlindExamPasses ?? 0) > 0,
      hasActiveEvidence: active.hasActiveEvidence,
      ...(Object.keys(sanitizedActiveClocks).length > 0 ? { retrievalV1: sanitizedActiveClocks } : {}),
      ...(hasLegacyMode2
        ? {
            legacyMode2: {
              s: p.mode2FsrsStabilityDays ?? 1.0,
              d: p.mode2FsrsDifficulty ?? 5.0,
              attempts: (p.mode2Attempts ?? 0) + (p.mode25Attempts ?? 0),
            },
          }
        : {}),
    };
  }

  const living: Record<string, LivingItemAnchor> = {};
  for (const [itemId, item] of Object.entries(save.living?.items ?? {})) {
    living[itemId] = {
      attempts: item.attempts,
      lastSeen: item.lastSeen,
      lastIndependent: item.lastIndependent,
      outcome: item.outcome,
      complete: item.complete,
    };
  }

  const fieldArchive: Record<string, FieldArchiveItemAnchor> = {};
  for (const entry of save.fieldArchive?.entries ?? []) {
    fieldArchive[entry.id] = {
      stabilityDays: entry.srs.stabilityDays,
      difficulty: entry.srs.difficulty,
      reps: entry.srs.reps,
      lapses: entry.srs.lapses,
      dueAt: entry.srs.dueAt,
      lastReviewedAt: entry.srs.lastReviewedAt,
      state: entry.srs.state,
    };
  }

  return {
    schema: 1,
    capturedAt: nowMs,
    anchorSyncVector: JSON.parse(JSON.stringify(save.profileMeta?.syncVector ?? {})),
    kanji,
    living,
    fieldArchive,
  };
}

/**
 * Conservatively reconstructs historical calendar rollups from a pre-v6 save (`sessions`,
 * `living.history`, `progress[*].masteredAt`, `fieldArchive.entries[*].addedAt`).
 * Every reconstructed day is strictly stamped `provenance: 'backfilled_estimate'` and
 * NEVER fabricates response latencies or Brier calibration residuals.
 */
export function backfillLedgerFromLegacySaveV5(
  save: PlayerSaveData,
  rolloverHour: number = DEFAULT_ROLLOVER_HOUR,
  nowMs: number = Date.now()
): LearningLedgerStateV1 {
  const ledger = createEmptyLedgerState();
  const roll = clampRolloverHour(rolloverHour);
  const tzMin = getLocalTzOffsetMin(nowMs);

  const ensureDay = (ts: number): DailyLedgerRollupV2 | null => {
    if (!Number.isFinite(ts) || ts <= 0) return null;
    const day = computeStudyDayKey(ts, tzMin, roll);
    if (!ledger.rollups[day]) {
      ledger.rollups[day] = createEmptyDailyRollup(day, 'backfilled_estimate');
    }
    return ledger.rollups[day];
  };

  for (const sess of save.sessions ?? []) {
    const r = ensureDay(sess.timestamp);
    if (!r) continue;
    r.sessionsCount += 1;
    r.promptsTotal += Math.max(0, sess.rounds || 0);
    if (typeof sess.durationSec === 'number' && sess.durationSec > 0) {
      // Clamp legacy raw session durations conservatively to max 45m
      r.activeSec += Math.min(2700, Math.round(sess.durationSec));
    }
    const arenaBit =
      sess.mode === 'mode1'
        ? getArenaBit('mode1_forge')
        : sess.mode === 'mode3'
          ? getArenaBit('mode3_kiwami')
          : sess.mode === 'fude_dojo'
            ? getArenaBit('mode4_fude')
            : sess.mode === 'specialized'
              ? getArenaBit('specialized_rescue')
              : getArenaBit('mode2_story');
    r.arenasMask |= arenaBit;
    r.outcomes[0] += Math.max(0, sess.perfectCount || 0);
    r.outcomes[2] += Math.max(0, sess.lostCount || 0);
  }

  for (const ev of save.living?.history ?? []) {
    const r = ensureDay(ev.timestamp);
    if (!r) continue;
    r.promptsTotal += 1;
    const arena: KuroganeArenaId =
      ev.activity === 'vocab'
        ? 'living_vocab'
        : ev.activity === 'immersion'
          ? 'living_immersion'
          : 'living_route';
    r.arenasMask |= getArenaBit(arena);
    if (ev.outcome === 'studied') r.byTier[0] += 1;
    else if (ev.outcome === 'assisted') {
      r.byTier[1] += 1;
      r.outcomes[1] += 1;
    } else if (ev.outcome === 'failed' || ev.outcome === 'uncertain') {
      r.outcomes[2] += 1;
    } else if (ev.outcome === 'recovered') {
      r.byTier[3] += 1;
      r.outcomes[3] += 1;
    } else {
      const idx = ev.activity === 'transfer' ? 5 : ev.activity === 'return' ? 4 : 3;
      r.byTier[idx] += 1;
      r.outcomes[0] += 1;
    }
  }

  for (const p of Object.values(save.progress ?? {})) {
    if (p.masteredAt && p.masteredAt > 0) {
      const r = ensureDay(p.masteredAt);
      if (r) r.arenasMask |= getArenaBit('mode3_kiwami');
    }
  }

  for (const entry of save.fieldArchive?.entries ?? []) {
    if (entry.addedAt > 0) {
      const r = ensureDay(entry.addedAt);
      if (r) r.arenasMask |= getArenaBit('field_archive');
    }
  }

  ledger.migrationAnchors = captureMigrationAnchors(save, nowMs);
  ledger.lastBackfilledAt = nowMs;
  return ledger;
}

// =============================================================================
// 3. EXPOSURE GATE, EVENT FINALIZATION & IDEMPOTENT ROLLUP INGESTION
// =============================================================================

export function facetClockKey(uri: string, facet: PortfolioFacetId): string {
  return `${resolveCanonicalSkillUri(uri)}::${facet}`;
}

export function getElapsedDaysSinceAnyExposure(
  ledger: LearningLedgerStateV1 | undefined,
  uri: string,
  facet: PortfolioFacetId,
  nowMs: number
): number | undefined {
  const last = ledger?.facetExposureClocks?.[facetClockKey(uri, facet)];
  if (typeof last !== 'number' || last <= 0 || nowMs < last) return undefined;
  return Number(((nowMs - last) / DAY_MS).toFixed(4));
}

/**
 * Enforces the 18-hour per-facet exposure-to-recall gate:
 * If ANY exposure (E0..E5) on the tested facet occurred < 18 hours ago, the prompt
 * CANNOT be classified as `E4_DELAYED_RECALL` and downgrades honestly to immediate recall.
 */
export function enforceExposureSpacingGate(
  proposedTier: EpistemicTier,
  facets: FacetClaimV2[],
  ledger: LearningLedgerStateV1 | undefined,
  nowMs: number,
  fallbackTier: 'E2_RECOGNITION' | 'E3_PRODUCTION' = 'E2_RECOGNITION'
): { tier: EpistemicTier; enrichedFacets: FacetClaimV2[] } {
  let minObservedGap: number | undefined;
  const enrichedFacets = facets.map((claim) => {
    const canonicalUri = resolveCanonicalSkillUri(claim.uri);
    const trackedGap = getElapsedDaysSinceAnyExposure(ledger, canonicalUri, claim.facet, nowMs);
    const effectiveGap =
      typeof trackedGap === 'number' && typeof claim.elapsedDaysSinceAnyExposure === 'number'
        ? Math.min(trackedGap, claim.elapsedDaysSinceAnyExposure)
        : trackedGap ?? claim.elapsedDaysSinceAnyExposure;
    if (typeof effectiveGap === 'number') {
      minObservedGap =
        minObservedGap === undefined ? effectiveGap : Math.min(minObservedGap, effectiveGap);
    }
    return {
      ...claim,
      uri: canonicalUri,
      ...(typeof effectiveGap === 'number' ? { elapsedDaysSinceAnyExposure: effectiveGap } : {}),
    };
  });

  if (
    proposedTier === 'E4_DELAYED_RECALL' &&
    (minObservedGap === undefined || minObservedGap < DELAYED_RECALL_MIN_DAYS)
  ) {
    return { tier: fallbackTier, enrichedFacets };
  }

  return { tier: proposedTier, enrichedFacets };
}

/**
 * Materializes a `LedgerEventDraft` into a finalized `LedgerEventV2` using the transactional
 * `CommitCommandContext` (atomic `deviceSeq` + monotonic `HLC` + rollover `studyDay`).
 */
export function materializeLedgerEvent(
  save: PlayerSaveData,
  draft: LedgerEventDraft,
  ctx: CommitCommandContext
): LedgerEventV2 {
  const rolloverHour = clampRolloverHour(save.profileMeta?.rolloverHour ?? DEFAULT_ROLLOVER_HOUR);
  const seq = ctx.allocateSeq();
  const adv = ctx.advanceHlc(draft.ts);
  const tzMin = draft.tzMin ?? getLocalTzOffsetMin(draft.ts);
  const studyDay = draft.studyDay ?? computeStudyDayKey(draft.ts, tzMin, rolloverHour);

  const canonicalPrimary = resolveCanonicalSkillUri(draft.primaryUri);
  const fallbackTier: 'E2_RECOGNITION' | 'E3_PRODUCTION' =
    draft.modality === 'typed_kana' ||
    draft.modality === 'typed_kanji_jp' ||
    draft.modality === 'kumi_tiles' ||
    draft.modality === 'slot_sandbox' ||
    draft.modality === 'handwriting_svg' ||
    draft.modality === 'free_response'
      ? 'E3_PRODUCTION'
      : 'E2_RECOGNITION';

  const { tier, enrichedFacets } = enforceExposureSpacingGate(
    draft.tier,
    draft.facets,
    save.ledger,
    draft.ts,
    fallbackTier
  );

  const skillUriSet = new Set<string>([canonicalPrimary]);
  for (const f of enrichedFacets) skillUriSet.add(f.uri);
  for (const extra of draft.skillUris ?? []) skillUriSet.add(resolveCanonicalSkillUri(extra));

  const timingProvenance =
    adv.clockSkewMs > 0 ? 'clock_skew_adjusted' : draft.timingProvenance;

  return {
    v: 2,
    eventUid: `${ctx.deviceId}:${seq}`,
    deviceId: ctx.deviceId,
    deviceSeq: seq,
    sessionId: draft.sessionId,
    attemptIndexInSession: draft.attemptIndexInSession,
    attemptNumberOnItem: draft.attemptNumberOnItem,
    ts: draft.ts,
    hlc: adv.hlc,
    tzMin,
    studyDay,
    arena: draft.arena,
    contentRevision: draft.contentRevision,
    engineVersion: draft.engineVersion ?? CURRENT_ENGINE_VERSION,
    hypothesisVersion: draft.hypothesisVersion ?? CURRENT_HYPOTHESIS_VERSION,
    modality: draft.modality,
    ...(draft.choiceSpace ? { choiceSpace: draft.choiceSpace } : {}),
    tier,
    outcome: draft.outcome,
    ...(draft.fsrsRating ? { fsrsRating: draft.fsrsRating } : {}),
    wrongAttempts: Math.max(0, Math.floor(draft.wrongAttempts)),
    aidsUsed: [...draft.aidsUsed],
    primaryUri: canonicalPrimary,
    skillUris: Array.from(skillUriSet),
    facets: enrichedFacets,
    activeMs: Math.max(0, Math.round(draft.activeMs)),
    elapsedMs: Math.max(0, Math.round(draft.elapsedMs)),
    ...(typeof draft.parMs === 'number' ? { parMs: Math.round(draft.parMs) } : {}),
    timingProvenance,
    ...(adv.clockSkewMs > 0 ? { clockSkewMs: adv.clockSkewMs } : {}),
    ...(draft.dedupNonce ? { dedupNonce: draft.dedupNonce } : {}),
    ...(draft.errorDiagnostics ? { errorDiagnostics: draft.errorDiagnostics } : {}),
    ...(draft.strokeDiagnostics ? { strokeDiagnostics: draft.strokeDiagnostics } : {}),
    ...(draft.grammarDiagnostics ? { grammarDiagnostics: draft.grammarDiagnostics } : {}),
    ...(draft.readingDiagnostics ? { readingDiagnostics: draft.readingDiagnostics } : {}),
  };
}

/**
 * Pure, strictly idempotent `LedgerEventV2` ingestion reducer.
 * - Rejects duplicate `eventUid` or duplicate `dedupNonce` without double-counting.
 * - Updates `DailyLedgerRollupV2`, `facetExposureClocks`, Brier calibration accumulators,
 *   and `profileMeta.syncVector`.
 */
export function ingestLedgerEvent(
  save: PlayerSaveData,
  event: LedgerEventV2
): { save: PlayerSaveData; accepted: boolean } {
  const prevLedger = save.ledger ? normalizeLedgerState(save.ledger) : createEmptyLedgerState();
  const prevMeta = normalizeProfileMeta(save.profileMeta, { nowMs: event.ts });

  // Strict idempotency check (both gap-aware syncVector AND recent UID/nonce rings)
  if (
    isSeqPresentInSyncVector(prevMeta.syncVector, event.deviceId, event.deviceSeq) ||
    prevLedger.recentEventUids.includes(event.eventUid) ||
    (event.dedupNonce && prevLedger.recentDedupNonces.includes(event.dedupNonce))
  ) {
    return { save, accepted: false };
  }

  const prevRollup = prevLedger.rollups[event.studyDay];
  const rollup: DailyLedgerRollupV2 = prevRollup
    ? {
        ...prevRollup,
        provenance: prevRollup.provenance === 'backfilled_estimate' ? 'mixed' : prevRollup.provenance,
        byTier: [...prevRollup.byTier] as DailyLedgerRollupV2['byTier'],
        outcomes: [...prevRollup.outcomes] as DailyLedgerRollupV2['outcomes'],
        facetCleanCounts: { ...prevRollup.facetCleanCounts },
        ...(prevRollup.commissionCounts
          ? { commissionCounts: { ...prevRollup.commissionCounts } }
          : {}),
        ...(prevRollup.dailyExpVersion === 1
          ? {
              dailyExpVersion: 1 as const,
              dailyExpSubunits: prevRollup.dailyExpSubunits ?? 0,
              dailyExpByActivity: prevRollup.dailyExpByActivity
                ? Object.fromEntries(
                    Object.entries(prevRollup.dailyExpByActivity).map(([k, v]) => [k, { ...v }])
                  )
                : {},
            }
          : {}),
        delayedRecalls: [...prevRollup.delayedRecalls] as DailyLedgerRollupV2['delayedRecalls'],
        delayedAttempts: [...prevRollup.delayedAttempts] as DailyLedgerRollupV2['delayedAttempts'],
        activeSecByArena: { ...(prevRollup.activeSecByArena ?? {}) },
        topTraps: [...(prevRollup.topTraps ?? [])],
      }
    : createEmptyDailyRollup(event.studyDay, 'recorded');

  // 1. Volume, active study seconds & arena bitmask
  const deltaSec = Math.max(0, Math.round(event.activeMs / 1000));
  rollup.promptsTotal += 1;
  rollup.activeSec += deltaSec;
  rollup.activeSecByArena = rollup.activeSecByArena ?? {};
  rollup.activeSecByArena[event.arena] = (rollup.activeSecByArena[event.arena] ?? 0) + deltaSec;
  rollup.arenasMask |= getArenaBit(event.arena);
  if (event.attemptIndexInSession === 1) {
    rollup.sessionsCount += 1;
  }

  // 2. Epistemic tier, outcome & authoritative daily commission counters
  rollup.byTier[TIER_INDEX[event.tier]] += 1;
  if (event.outcome === 'clean') rollup.outcomes[0] += 1;
  else if (event.outcome === 'assisted') rollup.outcomes[1] += 1;
  else if (event.outcome === 'failed') rollup.outcomes[2] += 1;
  else if (event.outcome === 'recovered') rollup.outcomes[3] += 1;

  const commDelta = classifyLedgerEventCommissionSlots(event);
  const prevComm = rollup.commissionCounts ?? { due: 0, remedy: 0, output: 0, immersion: 0 };
  rollup.commissionCounts = {
    due: prevComm.due + commDelta.due,
    remedy: prevComm.remedy + commDelta.remedy,
    output: prevComm.output + commDelta.output,
    immersion: prevComm.immersion + commDelta.immersion,
  };

  // Lossless integer-subunit Daily EXP & per-activity rollup accounting (exact parity with raw events!)
  const expSubunitsDelta = computeLedgerEventDailyExpSubunits(event);
  if (rollup.dailyExpVersion !== 1 && rollup.provenance !== 'backfilled_estimate') {
    rollup.dailyExpVersion = 1;
    rollup.dailyExpSubunits = rollup.dailyExpSubunits ?? 0;
    rollup.dailyExpByActivity = rollup.dailyExpByActivity ?? {};
  }
  if (rollup.dailyExpVersion === 1) {
    rollup.dailyExpSubunits = (rollup.dailyExpSubunits ?? 0) + expSubunitsDelta;
    if (expSubunitsDelta > 0) {
      const bucketId = classifyLedgerEventActivityBucketId(event.arena);
      rollup.dailyExpByActivity = rollup.dailyExpByActivity ?? {};
      const prevAct = rollup.dailyExpByActivity[bucketId] ?? { count: 0, cleanCount: 0, expSubunits: 0 };
      rollup.dailyExpByActivity[bucketId] = {
        count: prevAct.count + 1,
        cleanCount: prevAct.cleanCount + (event.outcome === 'clean' ? 1 : 0),
        expSubunits: prevAct.expSubunits + expSubunitsDelta,
      };
    }
  }

  // 3. Per-facet clean competence counts (STRICTLY active arenas & E2..E5 clean/recovered — NEVER E0/E1 or deprecated mode2_story!)
  const nextExposureClocks = { ...prevLedger.facetExposureClocks };
  const isDeprecatedMode = isDeprecatedLegacyArena(event.arena);
  const isCompetentWin =
    !isDeprecatedMode &&
    event.tier !== 'E0_EXPOSURE' &&
    event.tier !== 'E1_SCAFFOLDED' &&
    (event.outcome === 'clean' || event.outcome === 'recovered');

  const countedFacets = new Set<PortfolioFacetId>();
  let maxDelayedGap: number | undefined;
  let brierPriorR: number | undefined;

  if (!isDeprecatedMode) {
    for (const claim of event.facets) {
      const key = facetClockKey(claim.uri, claim.facet);
      nextExposureClocks[key] = Math.max(nextExposureClocks[key] ?? 0, event.ts);

      if (isCompetentWin && !countedFacets.has(claim.facet)) {
        rollup.facetCleanCounts[claim.facet] = (rollup.facetCleanCounts[claim.facet] ?? 0) + 1;
        countedFacets.add(claim.facet);
      }

      const gap = claim.elapsedDaysSinceAnyExposure ?? claim.elapsedDaysSinceLastTest;
      if (typeof gap === 'number' && gap >= DELAYED_RECALL_MIN_DAYS) {
        maxDelayedGap = maxDelayedGap === undefined ? gap : Math.max(maxDelayedGap, gap);
        if (typeof claim.priorPredictedR === 'number' && Number.isFinite(claim.priorPredictedR)) {
          brierPriorR = claim.priorPredictedR;
        }
      }
    }
  }

  // 4. Delayed retrieval survival buckets [>=18h, >=7d, >=30d, >=90d] (active arenas only; both passes AND failures!)
  if (
    !isDeprecatedMode &&
    typeof maxDelayedGap === 'number' &&
    maxDelayedGap >= DELAYED_RECALL_MIN_DAYS &&
    event.tier !== 'E0_EXPOSURE' &&
    event.tier !== 'E1_SCAFFOLDED'
  ) {
    const bucketIdx =
      maxDelayedGap >= 90 ? 3 : maxDelayedGap >= 30 ? 2 : maxDelayedGap >= 7 ? 1 : 0;
    const passed = event.outcome === 'clean';
    rollup.delayedAttempts[bucketIdx] += 1;
    if (passed) rollup.delayedRecalls[bucketIdx] += 1;

    // 5. Empirical Brier & calibration bias accumulators
    if (typeof brierPriorR === 'number') {
      const rClip = Math.max(0.01, Math.min(0.995, brierPriorR));
      const y = passed ? 1 : 0;
      const err = y - rClip;
      rollup.brierSumSq = Number(((rollup.brierSumSq ?? 0) + err * err).toFixed(6));
      rollup.brierBiasSum = Number(((rollup.brierBiasSum ?? 0) + err).toFixed(6));
      rollup.brierCount = (rollup.brierCount ?? 0) + 1;
      rollup.dayResidualSum = Number(((rollup.dayResidualSum ?? 0) + err).toFixed(6));
    }
  }

  // 6. Semantic day glyph signals (Blind Fude, Kintsugi, Traps)
  if (event.strokeDiagnostics?.strictness === 'blind' && event.outcome === 'clean') {
    rollup.fudeBlindGraduations = (rollup.fudeBlindGraduations ?? 0) + 1;
  }
  if (event.outcome === 'recovered' && event.tier !== 'E0_EXPOSURE' && event.tier !== 'E1_SCAFFOLDED') {
    rollup.kintsugiRecoveries = (rollup.kintsugiRecoveries ?? 0) + 1;
  }
  if (event.errorDiagnostics?.trapTag) {
    const tag = event.errorDiagnostics.trapTag;
    const traps = rollup.topTraps ?? [];
    if (!traps.includes(tag) && traps.length < 5) {
      traps.push(tag);
      rollup.topTraps = traps;
    }
  }

  const nextRecentUids = [...prevLedger.recentEventUids, event.eventUid].slice(-MAX_RECENT_DEDUP_IDS);
  const nextRecentNonces = event.dedupNonce
    ? [...prevLedger.recentDedupNonces, event.dedupNonce].slice(-MAX_RECENT_DEDUP_IDS)
    : prevLedger.recentDedupNonces;

  const nextSyncVector = recordSeqInSyncVector(prevMeta.syncVector, event.deviceId, event.deviceSeq);
  const nextHlc = event.hlc > prevMeta.lastHlc ? event.hlc : prevMeta.lastHlc;

  const nextLedger: LearningLedgerStateV1 = {
    ...prevLedger,
    rollups: {
      ...prevLedger.rollups,
      [event.studyDay]: rollup,
    },
    recentEventUids: nextRecentUids,
    recentDedupNonces: nextRecentNonces,
    facetExposureClocks: nextExposureClocks,
  };

  return {
    accepted: true,
    save: {
      ...save,
      profileMeta: {
        ...prevMeta,
        lastHlc: nextHlc,
        syncVector: nextSyncVector,
      },
      ledger: nextLedger,
    },
  };
}

/**
 * Builds an end-of-month immutable Observatory snapshot for Time-Capsule scrubbing.
 */
export function buildMonthlyObservatorySnapshot(
  save: PlayerSaveData,
  monthKey?: string,
  nowMs: number = Date.now()
): MonthlyObservatorySnapshotV1 {
  const rolloverHour = clampRolloverHour(save.profileMeta?.rolloverHour ?? DEFAULT_ROLLOVER_HOUR);
  const targetMonth =
    monthKey ?? studyDayToMonthKey(computeStudyDayKey(nowMs, getLocalTzOffsetMin(nowMs), rolloverHour));

  const facetReach = createEmptyFacetCounts();
  const facetReadiness = createEmptyFacetCounts();
  const stabilityCohorts: StabilityCohortCounts = {
    fragileUnder3d: 0,
    developing3To14d: 0,
    consolidated14To30d: 0,
    durable30To90d: 0,
    deepArchive90dPlus: 0,
  };

  const classifyCohort = (s: number) => {
    if (s < 3) stabilityCohorts.fragileUnder3d += 1;
    else if (s < 14) stabilityCohorts.developing3To14d += 1;
    else if (s < 30) stabilityCohorts.consolidated14To30d += 1;
    else if (s < 90) stabilityCohorts.durable30To90d += 1;
    else stabilityCohorts.deepArchive90dPlus += 1;
  };

  let verifiedKanji = 0;
  for (const p of Object.values(save.progress ?? {})) {
    const active = resolveActiveKanjiStability(p);
    if (!active.hasActiveEvidence || active.primaryStabilityDays === null) continue;
    classifyCohort(active.primaryStabilityDays);

    // Orthography: strictly Mode 4 Fude blind/clean strokes
    if (active.orthographyStability !== null) {
      const elapsed = active.orthographyTestedAt > 0 ? Math.max(0, (nowMs - active.orthographyTestedAt) / DAY_MS) : 0;
      facetReach.orthography += 1;
      facetReadiness.orthography += fsrsRetrievability(elapsed, active.orthographyStability);
    }

    // Reading: strictly active reading clock / mastered Hiragana / typed readings
    if (active.readingStability !== null && ((p.masteredReadings?.length ?? 0) > 0 || (p.typedReadings?.length ?? 0) > 0 || (p.retrievalV1?.reading?.tested ?? 0) > 0)) {
      const elapsed = active.readingTestedAt > 0 ? Math.max(0, (nowMs - active.readingTestedAt) / DAY_MS) : 0;
      facetReach.reading += 1;
      facetReadiness.reading += fsrsRetrievability(elapsed, active.readingStability);
    }

    // Vocabulary: strictly active typed/hiragana/Living words (never uncorroborated Mode 2 blanks)
    if (
      (p.typedWordIds?.length ?? 0) > 0 ||
      (p.masteredHiraganaWords?.length ?? 0) > 0 ||
      (p.livingVocabIndependent ?? 0) > 0
    ) {
      const vS = active.contextStability ?? active.meaningStability ?? active.primaryStabilityDays;
      const vAt = active.contextTestedAt || active.meaningTestedAt || active.lastActiveTestedAt;
      const elapsed = vAt > 0 ? Math.max(0, (nowMs - vAt) / DAY_MS) : 0;
      facetReach.vocabulary += 1;
      facetReadiness.vocabulary += fsrsRetrievability(elapsed, vS);
    }

    // Retention: verified active kanji with real active stability >= 7d or Kiwami seal
    if (p.mastered || (p.correctCount >= 2 && active.primaryStabilityDays >= 7)) {
      const elapsed = active.lastActiveTestedAt > 0 ? Math.max(0, (nowMs - active.lastActiveTestedAt) / DAY_MS) : 0;
      verifiedKanji += 1;
      facetReach.retention += 1;
      facetReadiness.retention += fsrsRetrievability(elapsed, active.primaryStabilityDays);
    }
  }

  let transferRoutes = 0;
  for (const [itemId, item] of Object.entries(save.living?.items ?? {})) {
    if (item.lastIndependent > 0) {
      const elapsed = Math.max(0, (nowMs - item.lastIndependent) / DAY_MS);
      const r = fsrsRetrievability(elapsed, Math.max(3, (item.independentReturns ?? 0) * 10 + 7));
      if (itemId.endsWith('/transfer')) {
        transferRoutes += 1;
        facetReach.transfer += 1;
        facetReadiness.transfer += r;
      } else if (itemId.endsWith('/immersion')) {
        facetReach.comprehension += 1;
        facetReadiness.comprehension += r;
      } else if (itemId.endsWith('/adapt') || itemId.endsWith('/respond')) {
        facetReach.grammar += 1;
        facetReadiness.grammar += r;
      }
    }
  }

  let consolidatedWords = 0;
  for (const entry of save.fieldArchive?.entries ?? []) {
    if (entry.deletedAt) continue;
    classifyCohort(entry.srs.stabilityDays);
    if (entry.srs.reps > 0) {
      const elapsed = entry.srs.lastReviewedAt > 0 ? Math.max(0, (nowMs - entry.srs.lastReviewedAt) / DAY_MS) : 0;
      const r = fsrsRetrievability(elapsed, entry.srs.stabilityDays);
      facetReach.vocabulary += 1;
      facetReadiness.vocabulary += r;
      if (entry.srs.stabilityDays >= 14) {
        consolidatedWords += 1;
        facetReach.retention += 1;
        facetReadiness.retention += r;
      }
    }
  }

  for (const f of PORTFOLIO_FACET_IDS) {
    facetReadiness[f] = Number(facetReadiness[f].toFixed(2));
  }

  let activeDays = 0;
  let totalActiveSec = 0;
  for (const [day, rollup] of Object.entries(save.ledger?.rollups ?? {})) {
    if (day.startsWith(targetMonth) && rollup.promptsTotal > 0) {
      activeDays += 1;
      totalActiveSec += rollup.activeSec;
    }
  }

  return {
    month: targetMonth,
    capturedAt: nowMs,
    facetReach,
    facetReadiness,
    stabilityCohorts,
    activeDays,
    totalActiveSec,
    verifiedKanji,
    consolidatedWords,
    transferRoutes,
  };
}

/**
 * Splits `savedAiriNotes` into hot notes (newest 200 inside `PlayerSaveData`) and overflow
 * notes persisted uncapped inside IndexedDB `airi_memories_archive`.
 */
export function partitionHotAndOverflowAiriNotes(notes: SavedAiriNote[]): {
  hot: SavedAiriNote[];
  overflow: SavedAiriNote[];
} {
  if (notes.length <= MAX_HOT_AIRI_NOTES) {
    return { hot: notes, overflow: [] };
  }
  const sorted = [...notes].sort((a, b) => b.savedAt - a.savedAt);
  return {
    hot: sorted.slice(0, MAX_HOT_AIRI_NOTES),
    overflow: sorted.slice(MAX_HOT_AIRI_NOTES),
  };
}

// =============================================================================
// 4. VERSIONED EXPANSION ADAPTER CONTRACT (NEW SEKAI & FUTURE MODES)
// =============================================================================

export function buildDraftFromExpansionPayload(
  payload: ExpansionEvidencePayloadV1
): LedgerEventDraft {
  if (payload.contractVersion !== 1) {
    throw new Error(`Unsupported ExpansionEvidencePayload contractVersion: ${String(payload.contractVersion)}`);
  }
  const now = payload.nowMs ?? Date.now();
  const engaged = computeEngagedActiveMs({
    rawElapsedMs: payload.activeMs > 0 ? payload.activeMs : payload.elapsedMs,
    modality: payload.modality,
  });

  return {
    sessionId: payload.sessionId,
    attemptIndexInSession: Math.max(1, Math.floor(payload.attemptIndexInSession ?? 1)),
    attemptNumberOnItem: Math.max(1, Math.floor(payload.attemptNumberOnItem ?? 1)),
    ts: now,
    arena: payload.namespace,
    contentRevision: payload.contentRevision ?? 1,
    modality: payload.modality,
    ...(payload.choiceSpace ? { choiceSpace: payload.choiceSpace } : {}),
    tier: payload.tier,
    outcome: payload.outcome,
    ...(payload.fsrsRating ? { fsrsRating: payload.fsrsRating } : {}),
    wrongAttempts: Math.max(0, Math.floor(payload.wrongAttempts ?? 0)),
    aidsUsed: [...(payload.aidsUsed ?? [])],
    primaryUri: resolveCanonicalSkillUri(payload.primaryUri),
    facets: payload.facets.map((f) => ({ ...f, uri: resolveCanonicalSkillUri(f.uri) })),
    activeMs: engaged.activeMs,
    elapsedMs: Math.max(0, Math.round(payload.elapsedMs)),
    ...(typeof payload.parMs === 'number' ? { parMs: payload.parMs } : {}),
    timingProvenance: payload.timingProvenance ?? engaged.timingProvenance,
    dedupNonce: payload.dedupNonce,
    ...(payload.errorDiagnostics ? { errorDiagnostics: payload.errorDiagnostics } : {}),
    ...(payload.grammarDiagnostics ? { grammarDiagnostics: payload.grammarDiagnostics } : {}),
    ...(payload.readingDiagnostics ? { readingDiagnostics: payload.readingDiagnostics } : {}),
  };
}

/**
 * Pure versioned expansion adapter for Stage 2 expansions (New Sekai & future modules).
 * Validates payload, allocates sequence + HLC via transactional context, enforces 18h spacing
 * gate, and ingests idempotently into `PlayerSaveData.ledger`.
 */
export function emitExpansionEvidence(
  save: PlayerSaveData,
  payload: ExpansionEvidencePayloadV1,
  ctx: CommitCommandContext
): { save: PlayerSaveData; event: LedgerEventV2 | null; accepted: boolean } {
  const prevLedger = save.ledger;
  if (payload.dedupNonce && prevLedger?.recentDedupNonces?.includes(payload.dedupNonce)) {
    return { save, event: null, accepted: false };
  }
  const draft = buildDraftFromExpansionPayload(payload);
  const event = materializeLedgerEvent(save, draft, ctx);
  const ingested = ingestLedgerEvent(save, event);
  return {
    save: ingested.save,
    event: ingested.accepted ? event : null,
    accepted: ingested.accepted,
  };
}
