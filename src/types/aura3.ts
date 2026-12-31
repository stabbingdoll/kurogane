// =============================================================================
// KUROGANE — AURA 3.0 EVIDENCE & READINESS TYPES (PURE TYPESCRIPT)
// Zero CSS/DOM imports so Node ESM tests and scripts load cleanly.
// =============================================================================

import type { EssenceId, EvolutionTier } from '../engine/auraEssencePrototype';

export type HibikiListeningLevel =
  | 'isolated_vocab'
  | 'short_line'
  | 'unfamiliar_sentence'
  | 'rich_speech';

export type AuraSkillChannel =
  | 'meaning'
  | 'reading'
  | 'context'
  | 'listening'
  | 'typed_production'
  | 'handwriting'
  | 'japanese_only';

export type AuraPaceCategory =
  | 'meaning_mcq'
  | 'reading_mcq'
  | 'context_cloze'
  | 'typed_production'
  | 'listening';

export type Aura3ChallengeKind =
  | 'confuser_trap'
  | 'hard_crucible'
  | 'dense_grid'
  | 'hard_reading'
  | 'advanced_context'
  | 'kiwami'
  | 'blind_flawless';

export type Aura3ReadinessState = 'unearned' | 'sharp' | 'fading' | 'rusty';

export const AURA3_SET_CAP = 64 as const;

export interface Aura3PaceBucket {
  cleanCount: number;
  fastCount: number;
  ewmaPaceRatio: number;
  firstFastAt: number;
  lastFastAt: number;
  maxFastGapDays: number;
}

export interface Aura3MeaningEvidence {
  cleanCount: number;
  distinctDayCount: number;
  lastDay: string;
  firstCleanAt: number;
  lastCleanAt: number;
  maxGapDays: number;
  masteredKeys: string[];
  /** Optional stakes-weighted effective clean score (defaults to cleanCount for legacy saves). */
  weightedScore?: number;
}

export interface Aura3ContextEvidence {
  cleanCount: number;
  weightedScore?: number;
  contextIds: string[];
  wordKeys: string[];
  senseKeys: string[];
  distinctDayCount: number;
  lastDay: string;
  firstCleanAt: number;
  lastCleanAt: number;
  maxGapDays: number;
}

export interface Aura3PaceEvidence {
  buckets: Partial<Record<AuraPaceCategory, Aura3PaceBucket>>;
  fastDistinctDayCount: number;
  lastFastDay: string;
}

export interface Aura3SolarisEvidence {
  independentCleanCount: number;
  independentAttemptCount: number;
  weightedScore?: number;
  distinctDayCount: number;
  lastDay: string;
  firstCleanAt: number;
  lastCleanAt: number;
  maxGapDays: number;
  currentCleanStreak: number;
  bestCleanStreak: number;
}

export interface Aura3ChallengeEvidence {
  clearCount: number;
  scoreSum: number;
  attemptCount: number;
  kinds: Aura3ChallengeKind[];
  distinctDayCount: number;
  lastDay: string;
  firstCleanAt: number;
  lastCleanAt: number;
  maxGapDays: number;
}

export interface Aura3ReadingEvidence {
  cleanCount: number;
  weightedScore?: number;
  canonicalKeys: string[];
  vocabWordKeys: string[];
  unfamiliarCleanCount: number;
  distinctDayCount: number;
  lastDay: string;
  firstCleanAt: number;
  lastCleanAt: number;
  maxGapDays: number;
}

export interface Aura3HibikiEvidence {
  cleanCount: number;
  weightedScore?: number;
  isolatedCleanCount: number;
  shortLineCleanCount: number;
  unfamiliarSentenceCleanCount: number;
  richSpeechCleanCount: number;
  contextIds: string[];
  distinctDayCount: number;
  lastDay: string;
  firstCleanAt: number;
  lastCleanAt: number;
  maxGapDays: number;
}

export interface Aura3MercuryEvidence {
  cleanCount: number;
  weightedScore?: number;
  targetKeys: string[];
  distinctDayCount: number;
  lastDay: string;
  firstCleanAt: number;
  lastCleanAt: number;
  maxGapDays: number;
}

export interface Aura3EclipseEvidence {
  verifiedStruggleOrigin: boolean;
  struggleModeOrigin?: string;
  struggleMissPeak: number;
  struggleFirstAt: number;
  activeFailStreak: number;
  relapseCount: number;
  postStruggleCleanCount: number;
  weightedScore?: number;
  postStruggleDistinctDayCount: number;
  postStruggleLastDay: string;
  postStruggleFirstRecoveryAt: number;
  postStruggleLastRecoveryAt: number;
  postStruggleMaxGapDays: number;
}

export interface Aura3SumiEvidence {
  blindPassCount: number;
  weightedScore?: number;
  blindAttemptCount: number;
  flawlessPassCount: number;
  meaningPassCount: number;
  kanaPassCount: number;
  bestAccuracy: number;
  distinctDayCount: number;
  lastDay: string;
  firstPassAt: number;
  lastPassAt: number;
  maxGapDays: number;
}

export interface Aura3QuasarEvidence {
  channels: AuraSkillChannel[];
  unfamiliarTransferCount: number;
  weightedScore?: number;
  distinctDayCount: number;
  lastDay: string;
  firstCleanAt: number;
  lastCleanAt: number;
  maxGapDays: number;
  kiwamiCleared: boolean;
}

export interface Aura3SingularityEvidence {
  /** Exclusive bucket counters; each delayed clean recall increments the highest bucket reached. */
  d1Count: number;
  d7Count: number;
  d30Count: number;
  d90Count: number;
  d180Count: number;
  d365Count: number;
  maxObservedGapDays: number;
  firstDelayedAt: number;
  lastDelayedAt: number;
  lastTestedAt: number;
}

export interface Aura3KotodamaEvidence {
  jpOnlyCleanCount: number;
  weightedScore?: number;
  clueCleanCount: number;
  sentenceCleanCount: number;
  nuanceCleanCount: number;
  contextIds: string[];
  canonicalReadingsProved: boolean;
  distinctDayCount: number;
  lastDay: string;
  firstCleanAt: number;
  lastCleanAt: number;
  maxGapDays: number;
}

export interface Aura3KiwamiEvidence {
  bestScore: number;
  attemptCount: number;
  passCount: number;
  mastered: boolean;
  firstPassAt: number;
  lastPassAt: number;
}

export interface KanjiAura3EvidenceV1 {
  schema: 1;
  peakTiers: Partial<Record<EssenceId, EvolutionTier>>;
  peakEarnedAt?: Partial<Record<EssenceId, number>>;
  tierHistory?: Partial<Record<EssenceId, Partial<Record<1 | 2 | 3 | 4 | 5, number>>>>;
  legacyPreservedTiers?: Partial<Record<EssenceId, EvolutionTier>>;
  bootstrappedFromLegacy?: boolean;
  firstVerifiedCleanAt: number;
  lastVerifiedCleanAt: number;
  /** Capped ring of processed attemptIds preventing duplicate Solaris/recovery/Singularity counts. */
  recentAttemptIds?: string[];
  meaning: Aura3MeaningEvidence;
  context: Aura3ContextEvidence;
  pace: Aura3PaceEvidence;
  solaris: Aura3SolarisEvidence;
  challenge: Aura3ChallengeEvidence;
  reading: Aura3ReadingEvidence;
  hibiki: Aura3HibikiEvidence;
  mercury: Aura3MercuryEvidence;
  eclipse: Aura3EclipseEvidence;
  sumi: Aura3SumiEvidence;
  quasar: Aura3QuasarEvidence;
  singularity: Aura3SingularityEvidence;
  kotodama: Aura3KotodamaEvidence;
  kiwami: Aura3KiwamiEvidence;
}
