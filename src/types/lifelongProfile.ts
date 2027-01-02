/**
 * KUROGANE · Lifelong Progression, Transactional Ledger & Intelligence Observatory Schemas (v2.2)
 *
 * Pure TypeScript contract module (zero CSS/DOM imports so Node ESM tests load cleanly).
 * Serves Phase 0 persistence, Stage 2 expansion adapters (New Sekai), and Stage 3 Observatory/Portfolio layers.
 */

import type { KanjiProgress, PlayerSaveData, SavedAiriNote } from './kanji';

export const CURRENT_SAVE_VERSION = 6 as const;
export const MIN_COMPATIBLE_READER_VERSION = 6 as const;
export const LIFELONG_ARCHIVE_FORMAT = 'kurogane.lifelong.profile.v1' as const;
export const CURRENT_ENGINE_VERSION = 'kurogane-cog@2.2' as const;
export const CURRENT_HYPOTHESIS_VERSION = 'hyp-hyperbolic-w1-bounded@1' as const;

export type EpistemicTier =
  | 'E0_EXPOSURE'
  | 'E1_SCAFFOLDED'
  | 'E2_RECOGNITION'
  | 'E3_PRODUCTION'
  | 'E4_DELAYED_RECALL'
  | 'E5_FAR_TRANSFER';

export type PortfolioFacetId =
  | 'orthography'
  | 'reading'
  | 'vocabulary'
  | 'grammar'
  | 'comprehension'
  | 'transfer'
  | 'retention';

export const PORTFOLIO_FACET_IDS: readonly PortfolioFacetId[] = [
  'orthography',
  'reading',
  'vocabulary',
  'grammar',
  'comprehension',
  'transfer',
  'retention',
] as const;

export type KuroganeArenaId =
  | 'mode1_forge'
  | 'mode1_golden_recall'
  | 'mode1_kana'
  | 'mode2_story'
  | 'mode3_kiwami'
  | 'mode4_fude'
  | 'specialized_rescue'
  | 'living_route'
  | 'living_vocab'
  | 'living_grammar'
  | 'living_immersion'
  | 'field_archive'
  | 'talking_airi'
  | 'new_sekai'
  | `ext:${string}`;

export type ResponseModality =
  | 'passive_inspect'
  | 'mcq_binary'
  | 'mcq_3'
  | 'mcq_k'
  | 'select_all_k_m'
  | 'kumi_tiles'
  | 'slot_sandbox'
  | 'typed_kana'
  | 'typed_kanji_jp'
  | 'handwriting_svg'
  | 'self_graded_fsrs'
  | 'free_response';

export type TimingProvenance =
  | 'measured_fg'
  | 'focus_interrupted'
  | 'clamped_cap'
  | 'clock_skew_adjusted'
  | 'legacy_backfill';

export type DurabilityLevel =
  | 'DURABLE_EXTERNAL_PORTABLE'
  | 'DURABLE_LOCAL_TRANSACTIONAL'
  | 'DEGRADED_LOCAL_WAL_COMPLETE'
  | 'PROTECTED_VOLATILE_HALT';

export type ProfileProtectionReason =
  | 'corrupt'
  | 'newer_version'
  | 'storage_halt'
  | null;

export interface SyncVectorRange {
  /** Highest contiguous sequence number where 1..contiguousSeq have all been observed. */
  contiguousSeq: number;
  /** Maximum sequence number ever seen from this deviceId. */
  maxSeenSeq: number;
  /** Inclusive missing sequence intervals [startSeq, endSeq] whenever maxSeenSeq > contiguousSeq. */
  gaps?: Array<[number, number]>;
}

export type SyncVector = Record<string, SyncVectorRange>;

export interface DeviceInstallationRecord {
  schema: 1;
  deviceId: string;
  nextSeq: number;
  createdAt: number;
}

export interface CommitReceipt {
  level: DurabilityLevel;
  saveRevision: number;
  hlc: string;
  unarchivedEventCount: number;
  errorDetail?: string;
}

export interface HeritageRankSnapshot {
  highestLegacyRank: number;
  highestCareerRank: number;
  capturedAt: number;
}

export interface ProfileMetaV1 {
  schema: 1;
  /** Immutable learner lineage UUID ('prf_<uuid>'), minted once and never regenerated. */
  profileId: string;
  createdAt: number;
  migratedFromVersion?: number;
  /** Strictly monotonic revision incremented atomically inside authoritative commits. */
  saveRevision: number;
  /** Fixed-width lexicographic HLC: '<15-digit ms>:<5-digit counter>:<deviceId>' */
  lastHlc: string;
  /** Gap-aware causal sequence cursor per participating deviceId. */
  syncVector: SyncVector;
  /** Configurable local study-day rollover hour (integer 0..6, default 4 = 04:00 AM). */
  rolloverHour: number;
  /** UTC ms of last verified portable .kurogane-profile.json external export. */
  lastExternalBackupAt?: number;
  /** Non-destructive snapshot of Rank I-XII progress prepared for Stage 3 Heritage Crest freeze. */
  heritageSnapshot?: HeritageRankSnapshot;
}

export interface KanjiItemAnchor {
  s: number;
  d: number;
  reps: number;
  lapses: number;
  lastSeenAt: number;
  mastered: boolean;
  fudeBlindGraduated: boolean;
  /** True when the anchor captures active non-deprecated evidence (Mode 1/Fude/Living/FieldArchive/Kiwami). */
  hasActiveEvidence?: boolean;
  retrievalV1?: KanjiProgress['retrievalV1'];
  /** Archival snapshot of deprecated Legacy Mode 2 metrics (preserved losslessly, never mixed into active readiness). */
  legacyMode2?: {
    s: number;
    d: number;
    attempts: number;
  };
}

export interface LivingItemAnchor {
  attempts: number;
  lastSeen: number;
  lastIndependent: number;
  outcome: 'independent' | 'recovered' | 'assisted' | 'failed' | 'uncertain' | 'studied';
  complete: boolean;
}

export interface FieldArchiveItemAnchor {
  stabilityDays: number;
  difficulty: number;
  reps: number;
  lapses: number;
  dueAt: number;
  lastReviewedAt: number;
  state: 'new' | 'learning' | 'review' | 'mastered';
}

/**
 * Immutable common-anchor baseline captured at v5 -> v6 migration (or compacted LCA).
 * Guarantees mathematically commutative, total-order replay across concurrent offline devices.
 */
export interface MigrationItemAnchorV1 {
  schema: 1;
  capturedAt: number;
  anchorSyncVector: SyncVector;
  kanji: Record<string, KanjiItemAnchor>;
  living: Record<string, LivingItemAnchor>;
  fieldArchive: Record<string, FieldArchiveItemAnchor>;
}

export interface FacetClaimV2 {
  facet: PortfolioFacetId;
  uri: string;
  weight?: number;
  elapsedDaysSinceAnyExposure?: number;
  elapsedDaysSinceLastTest?: number;
  priorPredictedR?: number;
  stabilityBefore?: number;
  stabilityAfter?: number;
}

export interface LedgerErrorDiagnostics {
  chosenDistractorUri?: string;
  confusionKind?:
    | 'visual_twin'
    | 'homophone'
    | 'synonym_register'
    | 'particle_role'
    | 'conjugation'
    | 'other';
  trapTag?: string;
}

export interface LedgerStrokeDiagnostics {
  strictness: 'guided' | 'ghost' | 'start_dot' | 'blind';
  totalStrokes: number;
  failedStrokeIndices: number[];
  backwardsCount: number;
  wrongOrderCount: number;
  wrongShapeCount: number;
  meanGeometricAccuracy: number;
}

export interface LedgerGrammarDiagnostics {
  wordClass?: 'godan' | 'ichidan' | 'irregular' | 'i_adj' | 'na_adj' | 'copula' | 'particle';
  targetForm?: string;
  register?: 'casual' | 'polite' | 'formal' | 'media';
  productionConstraint?: 'walkthrough' | 'shuffled_tiles' | 'cued_typed' | 'open_freeform';
  tokenCount?: number;
  clauseConnectorCount?: number;
}

export interface LedgerReadingDiagnostics {
  channel?:
    | 'x'
    | 'line'
    | 'news'
    | 'anime'
    | 'field_archive'
    | 'sekai_essay'
    | 'sekai_editorial'
    | 'sekai_fiction'
    | 'sekai_imported'
    | 'sekai_story';
  difficultyTier?: string;
  jpCharCount: number;
  readingActiveMs: number;
  questionActiveMs?: number;
  knownKanjiRatioAtRead?: number;
  tapLookupCount?: number;
  comprehensionSubskill?:
    | 'literal_detail'
    | 'pragmatic_inference'
    | 'discourse_cohesion'
    | 'speaker_intent_tone'
    | 'implicit_stance'
    | 'irony_nuance'
    | 'argument_structure';
}

export interface LedgerListeningDiagnostics {
  level: import('./aura3').HibikiListeningLevel;
  heardAudio: boolean;
  transcriptRevealedBeforeAnswer: boolean;
  playbackSpeed?: number;
  contextId?: string;
  isUnfamiliar?: boolean;
}

export interface LedgerRescueDiagnostics {
  /** Optional link to the exact personal recipe, including same-spelling senses. */
  sentenceId?: string;
  vocabReading?: string;
  genre?: import('./kanji').RescueGenre;
  clueType: import('./kanji').RescueClueType;
  sameSessionBrief?: boolean;
  meaningKey?: string;
  featuredWord?: string;
}

export interface LedgerEventV2 {
  v: 2;
  eventUid: string;
  deviceId: string;
  deviceSeq: number;
  sessionId: string;
  attemptIndexInSession: number;
  attemptNumberOnItem: number;
  ts: number;
  hlc: string;
  tzMin: number;
  studyDay: string;
  arena: KuroganeArenaId;
  contentRevision: number;
  engineVersion: string;
  hypothesisVersion: string;
  modality: ResponseModality;
  choiceSpace?: { k: number; m?: number; tileBankSize?: number };
  tier: EpistemicTier;
  outcome: 'clean' | 'assisted' | 'failed' | 'recovered' | 'exposed';
  fsrsRating?: 'again' | 'hard' | 'good' | 'easy';
  wrongAttempts: number;
  aidsUsed: string[];
  primaryUri: string;
  /** Flat deduplicated canonical URIs indexed by IDB multiEntry index `by_skill_uri`. */
  skillUris: string[];
  facets: FacetClaimV2[];
  activeMs: number;
  elapsedMs: number;
  parMs?: number;
  timingProvenance: TimingProvenance;
  clockSkewMs?: number;
  dedupNonce?: string;
  errorDiagnostics?: LedgerErrorDiagnostics;
  strokeDiagnostics?: LedgerStrokeDiagnostics;
  grammarDiagnostics?: LedgerGrammarDiagnostics;
  readingDiagnostics?: LedgerReadingDiagnostics;
  rescueDiagnostics?: LedgerRescueDiagnostics;
  listeningDiagnostics?: LedgerListeningDiagnostics;
}

export type LedgerEventDraft = Omit<
  LedgerEventV2,
  'v' | 'eventUid' | 'deviceId' | 'deviceSeq' | 'hlc' | 'studyDay' | 'tzMin' | 'engineVersion' | 'hypothesisVersion' | 'skillUris'
> & {
  tzMin?: number;
  studyDay?: string;
  engineVersion?: string;
  hypothesisVersion?: string;
  skillUris?: string[];
};

export interface DailyCommissionSlotCounts {
  due: number;
  remedy: number;
  output: number;
  immersion: number;
}

export interface DailyRollupActivityEntryV1 {
  count: number;
  cleanCount: number;
  /** Exact lossless integer hundredths of Daily EXP (100 subunits = 1.00 EXP). */
  expSubunits: number;
}

export interface DailyLedgerRollupV2 {
  day: string;
  provenance: 'recorded' | 'backfilled_estimate' | 'mixed';
  activeSec: number;
  activeSecByArena?: Record<string, number>;
  sessionsCount: number;
  promptsTotal: number;
  /** [E0, E1, E2, E3, E4, E5] */
  byTier: [number, number, number, number, number, number];
  /** [clean, assisted, failed, recovered] */
  outcomes: [number, number, number, number];
  arenasMask: number;
  facetCleanCounts: Record<PortfolioFacetId, number>;
  /** Authoritative per-slot daily commission credits maintained identically by ingestLedgerEvent & ritualEngine. */
  commissionCounts?: DailyCommissionSlotCounts;
  /** Version marker for exact lossless integer-subunit Daily EXP accounting (1 = hundredths of EXP). */
  dailyExpVersion?: 1;
  /** Exact lossless integer hundredths of Daily EXP accumulated via idempotent ingestLedgerEvent. */
  dailyExpSubunits?: number;
  /** Exact lossless per-activity-bucket breakdown maintained identically to raw event aggregation. */
  dailyExpByActivity?: Record<string, DailyRollupActivityEntryV1>;
  /** Passed delayed recalls in buckets: [>=18h, >=7d, >=30d, >=90d] */
  delayedRecalls: [number, number, number, number];
  /** Total delayed recall attempts (pass + fail) in buckets: [>=18h, >=7d, >=30d, >=90d] */
  delayedAttempts: [number, number, number, number];
  brierSumSq?: number;
  brierBiasSum?: number;
  brierCount?: number;
  kintsugiRecoveries?: number;
  fudeBlindGraduations?: number;
  topTraps?: string[];
  /** Sum of residual (y - r_hat) for this day, used to estimate intra-day cluster correlation rho_day. */
  dayResidualSum?: number;
}

export interface StabilityCohortCounts {
  fragileUnder3d: number;
  developing3To14d: number;
  consolidated14To30d: number;
  durable30To90d: number;
  deepArchive90dPlus: number;
}

export interface MonthlyObservatorySnapshotV1 {
  month: string; // 'YYYY-MM'
  capturedAt: number;
  facetReach: Record<PortfolioFacetId, number>;
  facetReadiness: Record<PortfolioFacetId, number>;
  stabilityCohorts: StabilityCohortCounts;
  activeDays: number;
  totalActiveSec: number;
  verifiedKanji: number;
  consolidatedWords: number;
  transferRoutes: number;
}

export interface LearningLedgerStateV1 {
  schema: 1;
  rollups: Record<string, DailyLedgerRollupV2>;
  monthlySnapshots: MonthlyObservatorySnapshotV1[];
  /** Bounded set of recently seen eventUids / dedupNonces for O(1) idempotency in pure reducers. */
  recentEventUids: string[];
  recentDedupNonces: string[];
  /** Per-facet exposure timestamps (`<uri>::<facet>` -> last exposure/test UTC ms) enforcing 18h E4 gate. */
  facetExposureClocks: Record<string, number>;
  /** Immutable common baseline captured at v5 -> v6 migration for deterministic multi-device replay. */
  migrationAnchors?: MigrationItemAnchorV1;
  lastBackfilledAt?: number;
  lastSnapshotMonth?: string;
}

/** Versioned expansion evidence contract for New Sekai and future Kurogane modes. */
export interface ExpansionEvidencePayloadV1 {
  contractVersion: 1;
  namespace: 'new_sekai' | `ext:${string}`;
  sessionId: string;
  attemptIndexInSession?: number;
  attemptNumberOnItem?: number;
  dedupNonce: string;
  contentRevision?: number;
  modality: ResponseModality;
  choiceSpace?: { k: number; m?: number; tileBankSize?: number };
  tier: EpistemicTier;
  outcome: LedgerEventV2['outcome'];
  fsrsRating?: LedgerEventV2['fsrsRating'];
  wrongAttempts?: number;
  primaryUri: string;
  facets: FacetClaimV2[];
  activeMs: number;
  elapsedMs: number;
  parMs?: number;
  timingProvenance?: TimingProvenance;
  aidsUsed?: string[];
  errorDiagnostics?: LedgerErrorDiagnostics;
  grammarDiagnostics?: LedgerGrammarDiagnostics;
  readingDiagnostics?: LedgerReadingDiagnostics;
  nowMs?: number;
}

export interface PreferenceArchiveEntry {
  rawValue: string;
  updatedAtHlc?: string;
}

export interface KuroganeProfileArchiveV1 {
  format: typeof LIFELONG_ARCHIVE_FORMAT;
  archiveVersion: 1;
  manifest: {
    exportedAt: number;
    profileId: string;
    sourceDeviceId: string;
    schemaVersion: number;
    minCompatibleReaderVersion: number;
    syncVector: SyncVector;
    ledgerEventCount: number;
    airiNoteCount: number;
    monthlySnapshotCount: number;
    earliestStudyDay: string | null;
    latestStudyDay: string | null;
    integrity: {
      algorithm: 'sha256+fnv1a32' | 'fnv1a32';
      fnv1a32: string;
      sha256?: string;
    };
  };
  playerSave: PlayerSaveData;
  preferences: Record<string, PreferenceArchiveEntry>;
  archives: {
    ledgerEvents: LedgerEventV2[];
    airiMemoriesOverflow: SavedAiriNote[];
    monthlySnapshots: MonthlyObservatorySnapshotV1[];
  };
}

export type RecoverySnapshotKind =
  | 'shadow_slot_a'
  | 'shadow_slot_b'
  | 'pre_migration'
  | 'pre_destructive'
  | 'daily_verified';

export interface RecoverySnapshotMeta {
  id: string;
  kind: RecoverySnapshotKind;
  createdAt: number;
  studyDay: string;
  profileId: string;
  saveRevision: number;
  fnv1a32: string;
  byteLength: number;
  label: string;
  pinned?: boolean;
}

export interface RecoverySnapshotRecord extends RecoverySnapshotMeta {
  payloadJson: string;
  preferences?: Record<string, PreferenceArchiveEntry>;
}

export interface ImportStagingRecord {
  id: 'active_import';
  status: 'prepared' | 'applying' | 'committed' | 'aborted';
  startedAt: number;
  preImportSnapshotId: string;
  targetArchiveJson: string;
}

// =============================================================================
// OBSERVATORY QUERY & FORECAST VALIDATION CONTRACTS (ObservatoryQueryContractV1)
// =============================================================================

export interface WilsonInterval {
  passed: number;
  total: number;
  rate: number;
  low90: number;
  high90: number;
  sufficientSample: boolean;
}

export interface DualForecastPoint {
  dayOffset: number;
  /** Items crossing retention threshold rStar (projected review workload). */
  dueCount: number;
  dueCountLow90: number;
  dueCountHigh90: number;
  /** Expected number of items recalled if tested unreviewed at +dayOffset. */
  expectedRecalled: number;
  expectedRecalledLow90: number;
  expectedRecalledHigh90: number;
  /** Expected number of items forgotten if left unreviewed (= trackedCount - expectedRecalled). */
  expectedForgotten: number;
}

export interface CalibrationBin {
  binIndex: number;
  rangeMin: number;
  rangeMax: number;
  meanPredicted: number;
  observedRate: number;
  count: number;
}

export interface ForecastValidationReportV1 {
  hypothesisVersion: string;
  forgettingCurveFormula: 'R(t,S) = (1 + t / (9*S))^-1 [hyperbolic w=-1.0]';
  sampleSize: number;
  status: 'unvalidated_prior' | 'validated_calibrated';
  statusReason: string;
  brierScore: number | null;
  climatologyBrier: number | null;
  brierSkillScore: number | null;
  logLoss: number | null;
  expectedCalibrationError: number | null;
  ewmaBias: number;
  estimatedClusterRho: number;
  /** Candidate FSRS-4.5 w=-0.5 comparison Brier score over identical delayed observations. */
  candidateW05BrierScore: number | null;
  reliabilityBins: CalibrationBin[];
}

export interface RadarFacetSummary {
  facet: PortfolioFacetId;
  demonstratedReach: number;
  estimatedReadiness: number;
  readinessLow90: number;
  readinessHigh90: number;
  sampleCount: number;
}

export interface ItemForensicDossierV1 {
  canonicalUri: string;
  events: LedgerEventV2[];
  hasKnownSequenceGaps: boolean;
  totalAttempts: number;
  cleanCount: number;
  assistedCount: number;
  failedCount: number;
  stability90Days: number | null;
  halfLife50Days: number | null;
  threshold85Days: number | null;
  currentRetrievability: number | null;
  confusionCounts: Record<string, number>;
  strokeErrorTotals?: {
    backwards: number;
    wrongOrder: number;
    wrongShape: number;
    blindPasses: number;
  };
  /** Read-only transparency summary of preserved deprecated Legacy Mode 2 records (excluded from active readiness). */
  legacyArchiveSummary?: {
    mode2Attempts: number;
    mode2Correct: number;
    legacyEventsCount: number;
    legacyStabilityDays: number | null;
  };
  lastReviewedAt: number | null;
}

export interface MeasurabilityFlagEntry {
  metricId: string;
  tier: 'M1' | 'M2' | 'M3';
  honestStatus: string;
  requiredFutureEvidence?: string;
}

// =============================================================================
// STAGE 3: DAILY/WEEKLY RITUALS, CAPABILITY WAYMARKS & AI.RI ANALYST SCHEMAS
// =============================================================================

export type RitualWorkloadTier = 'light' | 'standard' | 'deep';

export type DailyCommissionSlotId =
  | 'due_consolidation'
  | 'weakness_remediation'
  | 'constructive_output'
  | 'immersion_harvest';

export type ActiveLaunchTarget =
  | { kind: 'mode1'; stage?: number; focusChars?: string[]; script?: 'kanji' | 'hiragana' | 'katakana'; difficulty?: 'discovery' | 'guided' | 'adaptive' | 'hard' }
  | { kind: 'fude_dojo'; stage?: number; focusChar?: string; customChars?: string[] }
  | { kind: 'mode3'; stage?: number; focusChar?: string }
  | { kind: 'specialized'; focusChars?: string[] }
  | { kind: 'conjugation_arena'; focusClass?: string }
  | { kind: 'sentence_forge'; patternId?: string }
  | { kind: 'particle_arena'; trapKey?: string }
  | { kind: 'sense_arena'; senseId?: string }
  | { kind: 'talking_airi'; mode?: 'free' | 'goal'; goalId?: string }
  | {
      kind: 'living';
      routeId?: string;
      snippetId?: string;
      tab?: 'stories' | 'grammar' | 'immersion' | 'index' | 'senses' | 'graph' | 'journal';
      grammarTab?: 'particles' | 'conjugation' | 'verbs' | 'build' | 'senses';
      indexMode?: 'kanji' | 'words' | 'senses';
      listenFirst?: boolean;
    }
  | { kind: 'field_archive'; tab?: 'collection' | 'intake' | 'study' };

export interface DailyCommissionRecord {
  day: string;
  tier: RitualWorkloadTier;
  completedIds: DailyCommissionSlotId[];
  sealed: boolean;
  sealedAt?: number;
  /** Locked Daily EXP target (whole EXP) active when this study day reached 100% Daily EXP. */
  dailyExpTarget?: number;
  /** Exact integer hundredths of Daily EXP recorded for this study day. */
  dailyExpSubunits?: number;
  /** Authoritative flag: true ONLY when genuine Daily EXP reached dailyExpTarget (never legacy 3-of-4 checklist). */
  dailyGoalCompleted?: boolean;
  /** Timestamp when genuine Daily EXP completion was first locked for this study day. */
  dailyGoalCompletedAt?: number;
  /** Historical flag preserving legacy 3-of-4 commission seals without counting toward 5-day weekly completion. */
  legacyCommissionSealed?: boolean;
}

export interface WeeklyGoalBonusRecord {
  weekKey: string;
  profileId: string;
  /** First 5 distinct qualifying study-day keys that completed this ISO study week. */
  qualifyingDays: string[];
  awardedAt: number;
  xpBonus: number;
}

export interface WeeklySynthesisRecord {
  weekKey: string;
  completedAt: number;
  passedCount: number;
  totalCount: number;
  scorePct: number;
  airiLineJp: string;
  airiLineEn: string;
}

export interface RitualStateV1 {
  schema: 1;
  workloadTier: RitualWorkloadTier;
  /** Forgiving cadence seals earned on 4-active-day weeks (max 3 held). */
  restSeals: number;
  /** Study-day keys protected by a spent Rest Seal (never fabricates study activity). */
  restSealDays: string[];
  /** Week keys ('YYYY-Www') that have already granted their 4-active-day Rest Seal. */
  restSealAwardedWeeks: string[];
  /** Legacy study-day keys where >= 3 of 4 Daily Commissions were completed (preserved for history). */
  sealedDays: string[];
  /** Per-day ritual & locked Daily EXP completion archive. */
  dailyHistory: Record<string, DailyCommissionRecord>;
  /** Completed AI.RI Weekly Synthesis vignettes keyed by ISO study-week. */
  weeklySynthesis: Record<string, WeeklySynthesisRecord>;
  /** ISO study-week keys ('YYYY-Www') that have already granted the idempotent 5-daily completion bonus. */
  weeklyBonusAwardedWeeks?: string[];
  /** Durable per-week 5-daily completion bonus records keyed by ISO study-week. */
  weeklyBonusRecords?: Record<string, WeeklyGoalBonusRecord>;
}

export interface ClaimedWaymarkRecord {
  id: string;
  claimedAt: number;
  facet: PortfolioFacetId | 'synthesis';
  evidenceCount: number;
  airiMemoryJp: string;
  airiMemoryEn: string;
}

export interface BreakthroughMemoryV1 {
  id: string;
  createdAt: number;
  studyDay: string;
  kind: 'waymark' | 'kintsugi' | 'weekly_synthesis' | 'blind_graduation' | 'transfer_milestone';
  title: string;
  jpTitle: string;
  airiJp: string;
  airiEn: string;
  evidenceSummary: string;
  relatedUris: string[];
}

export interface WaymarkStateV1 {
  schema: 1;
  claimed: Record<string, ClaimedWaymarkRecord>;
  breakthroughMemories: BreakthroughMemoryV1[];
  /** Optional frozen Heritage Crest (I..XII) chosen for display in Portfolio/Vault. */
  equippedHeritageCrestRank?: number;
}

export interface ObservatoryPrefsV1 {
  schema: 1;
  pinnedMetrics: string[];
  defaultHorizon: '7D' | '30D' | '90D' | '1Y' | 'ALL';
  stabilityAxisMode: 's90' | 'half_life_50';
}

export type ObservatoryStudioId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H';

export interface AnalystFocusPacket {
  focusId: string;
  studio: ObservatoryStudioId | 'pulse' | 'calendar' | 'portfolio' | 'dossier';
  vizId?: string;
  title: string;
  jpTitle?: string;
  summaryMetrics: Record<string, string | number>;
  sampleSize: number;
  confidenceNote?: string;
  provenance: 'recorded' | 'mixed' | 'backfilled_estimate' | 'unvalidated_prior' | 'm3_locked';
  evidenceUids?: string[];
  skillUris?: string[];
  recommendedAction?: {
    label: string;
    reason: string;
    target: ActiveLaunchTarget;
  };
}

export interface AiriAnalystBriefing {
  focusId: string;
  mood:
    | 'explain_holo'
    | 'thinking_scan'
    | 'quiet_approve'
    | 'reluctant_praise'
    | 'gentle_care'
    | 'idle_deadpan';
  voisonaPresetId:
    | 'dictionary_crisp'
    | 'default_deadpan'
    | 'calm_correct'
    | 'rare_praise'
    | 'gentle_care';
  jpLead: string;
  enMeaning: string;
  enUncertainty: string;
  evidenceChips: string[];
  recommendedAction?: {
    label: string;
    reason: string;
    target: ActiveLaunchTarget;
  };
  source: 'offline_deterministic' | 'gemini_deep';
}
