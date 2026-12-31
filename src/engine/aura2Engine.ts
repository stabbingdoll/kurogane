// =============================================================================
// KUROGANE KANJI — AURA 3.0 EVOLUTION ENGINE (14 AURAS · 5 RANKS · READINESS)
// =============================================================================
//
// Evaluates all 14 Auras across 5 Vertical Ranks using active Aura 3.0 evidence,
// Viterbi HMM latent state decoding, and FSRS per-facet recall readiness.
//
// Key Aura 3.0 guarantees:
//   1. Zero legacy Mode 2 stats drive live progression (historical earned tiers
//      are preserved losslessly in `legacyPreservedTiers` / `peakTiers`).
//   2. Redshift strictly requires genuine challenge kinds (zero legacy proxy).
//   3. Eclipse strictly requires `verifiedStruggleOrigin === true` before recovery.
//   4. Singularity strictly measures observed delayed recall gaps (18h..365d).
//      All other Auras track elapsed year-long span + distributed study days
//      without punishing frequent review with forced 60-day inactivity gaps.
//   5. Catalog-aware attainable targets adapt cleanly to narrow-reading or
//      single-word kanji using `getKanjiByChar` and `getLexiconForKanji`.
//   6. Permanent earned tiers stay visible while live recall readiness tracks
//      freshness (`sharp` / `fading` / `rusty`).
//   7. Hibiki 「響」 joins Rank II as the listening-first auditory Aura.
//
// Backward-compatible `Aura2*` exports remain aliased to Aura 3.0 implementations.
// Pure TypeScript: zero CSS/DOM imports.
// =============================================================================

import { getKanjiByChar } from '../data/kanjiCatalog';
import { getLexiconForKanji } from '../data/lexiconIndex';
import type { Aura3ReadinessState, KanjiAura3EvidenceV1 } from '../types/aura3';
import type { KanjiProgress } from '../types/kanji';
import { cleanReading, katakanaToHiragana, readingStem } from '../utils/japanese';
import {
  type AuraPrestigeRank,
  CONDENSED_ESSENCE_ORDER,
  CONDENSED_ESSENCES,
  createEmptyTierMap,
  DEFAULT_PROTOTYPE_TUNING,
  type EssenceId,
  type EssenceTierMap,
  type EvolutionTier,
  type PrototypeCardTuning,
  resolveDominantStackColors,
} from './auraEssencePrototype';
import {
  ensureBootstrappedAura3,
  hasPreAura3Activity,
  normalizeAura3Evidence,
} from './aura3Evidence';
import {
  BAKED_AURA2_CARD_TUNING,
  UI_STYLE_DEFAULTS_REVISION,
} from '../config/uiStyleDefaults';
import { MODE2_PSYCHOMETRIC_CONFIG } from './mode2Psychometrics';
import {
  type CognitiveObservation,
  type CognitiveStateId,
  decodeKanjiViterbi,
  type ViterbiDecodeResult,
} from './viterbiCognitiveEngine';

const DAY_MS = 86_400_000;

export interface Aura3PracticeSource {
  label: string;
  kind: 'mode1' | 'rescue' | 'living' | 'fude' | 'kiwami' | 'field_archive';
  modeHint?: string;
  detail: string;
}

export interface Aura3ClassSpec {
  id: EssenceId;
  rank: AuraPrestigeRank;
  layerChannel: string;
  centralQuestion: string;
  plainIdentity: string;
  practiceSources: Aura3PracticeSource[];
  mathematicalDriver: string;
  antiCheatGuard: string;
  tierMilestones: [string, string, string, string, string];
  prestigeWeightPerTier: number;
}

export type Aura2ClassSpec = Aura3ClassSpec;

export const AURA3_CLASS_SPECS: Record<EssenceId, Aura3ClassSpec> = {
  // RANK I - FOUNDATIONS
  starlight: {
    id: 'starlight',
    rank: 1,
    layerChannel: 'BASE COLOR CANVAS',
    centralQuestion: 'Do I know what this kanji means on its own?',
    plainIdentity: 'Character-level meaning mastery independent of pronunciation or sentence clues.',
    practiceSources: [
      { label: 'Mode 1 · English Track', kind: 'mode1', modeHint: 'english', detail: 'Clean meaning recognition builds core semantic coverage.' },
      { label: 'Rescue · Meaning Check', kind: 'rescue', detail: 'Contextual meaning verification strengthens core senses.' },
    ],
    mathematicalDriver: 'Common Meaning Coverage x Distinct Days x Individual Pace Span x Recall Readiness',
    antiCheatGuard: 'Requires real clean meaning solves and attainable common meaning coverage; T5 needs 45d distributed span, 88% recall and Viterbi S4+ (higher stakes accelerate evidence).',
    tierMilestones: [
      'Recognize the main meaning cleanly at least once',
      '3+ weighted cleans across 2+ days, 50%+ common meanings, recall >= 65%',
      'All common meanings covered, 5+ weighted cleans, 3+ days, span >= 7d or 4+ days, recall >= 75%',
      'All common meanings, 8+ weighted cleans, 5+ days, span >= 21d, recall >= 82%',
      'All common meanings, 12+ weighted cleans, 8+ days, span >= 45d, recall >= 88%, Viterbi S4+',
    ],
    prestigeWeightPerTier: 10,
  },
  sakura: {
    id: 'sakura',
    rank: 1,
    layerChannel: 'BASE COLOR CANVAS',
    centralQuestion: 'Do I understand the real words and senses built with this kanji?',
    plainIdentity: 'Contextual vocabulary comprehension across distinct real words, senses, and sentences.',
    practiceSources: [
      { label: 'Rescue Practice & Blitz', kind: 'rescue', detail: 'Cloze and Format 2 transfer prove real sentence understanding.' },
      { label: 'Living Japanese Routes', kind: 'living', modeHint: 'routes', detail: 'Dialogue steps and sense checks build authentic word usage.' },
      { label: 'Field Archive Reviews', kind: 'field_archive', detail: 'Reviewed collected words count once recall is independent.' },
    ],
    mathematicalDriver: 'Active Contextual Vocabulary Breadth (Contexts x Attainable Words x Senses x Span)',
    antiCheatGuard: 'Driven strictly by active modes (Rescue, Living, Field Archive). Legacy Mode 2 stats never drive new progression.',
    tierMilestones: [
      'Understand this kanji in 1 active Japanese context (score >= 1.0)',
      '3+ contexts (score >= 2.5) with distinct words or senses',
      'Attainable core words across 5+ contexts (score >= 4.5, span >= 7d or 3+ days)',
      'Expanded vocabulary across 8+ contexts (score >= 7.5) and 5+ days over 21d+',
      'Sustained contextual fluency across 12+ contexts (score >= 11.0) and 8+ days over 45d+',
    ],
    prestigeWeightPerTier: 10,
  },
  aurora: {
    id: 'aurora',
    rank: 1,
    layerChannel: 'BASE COLOR CANVAS',
    centralQuestion: 'Does the answer come to me naturally and effortlessly?',
    plainIdentity: 'Automatic recall fluency measured by your typical speed inside comparable tasks.',
    practiceSources: [
      { label: 'Mode 1 Timed Recall', kind: 'mode1', detail: 'Accurate fast answers compare against matching task par times.' },
      { label: 'Rescue Blitz & Listening', kind: 'rescue', detail: 'Comparable cloze and listening tasks track real fluency.' },
    ],
    mathematicalDriver: 'Clean-Count-Weighted Typical EWMA Pace Ratio Across Comparable Categories',
    antiCheatGuard: 'Uses weighted typical pace rather than outlier lucky clicks; fast wrong taps never count.',
    tierMilestones: [
      '2+ fast clean solves at or under task par (<= 1.00x)',
      '5+ fast cleans across 2+ days with typical pace <= 0.95x',
      '9+ fast cleans across 4+ days, typical pace <= 0.85x, span >= 7d',
      '14+ fast cleans across 6+ days, typical pace <= 0.75x, span >= 28d',
      '20+ fast cleans across 10+ days, typical pace <= 0.68x, span >= 60d',
    ],
    prestigeWeightPerTier: 10,
  },

  // RANK II - FLUENCY & PRECISION
  solaris: {
    id: 'solaris',
    rank: 2,
    layerChannel: 'LIGHT & FLARE LAYER',
    centralQuestion: 'Can I recall this kanji reliably across days, even when taking my time?',
    plainIdentity: 'Consistent independent accuracy regardless of answer speed.',
    practiceSources: [
      { label: 'Any Active Independent Practice', kind: 'mode1', detail: 'Slow, accurate first-try solves build Solaris just as well as fast ones.' },
      { label: 'Rescue & Living Checks', kind: 'rescue', detail: 'Clean independent answers across separate days raise consistency.' },
    ],
    mathematicalDriver: 'Independent Multi-Day Accuracy & Reliability (Speed Irrelevant)',
    antiCheatGuard: 'Same-day repeats cannot advance tiers; requires independent clean ratio across distinct study days.',
    tierMilestones: [
      '3+ weighted independent cleans across 2+ days with >= 75% accuracy',
      '6+ weighted cleans across 4+ days, >= 82% accuracy, span >= 7d',
      '10+ weighted cleans across 7+ days, >= 86% accuracy, span >= 21d',
      '16+ weighted cleans across 12+ days, >= 90% accuracy, span >= 45d',
      '24+ weighted cleans across 18+ days, >= 92% accuracy, span >= 90d',
    ],
    prestigeWeightPerTier: 18,
  },
  redshift: {
    id: 'redshift',
    rank: 2,
    layerChannel: 'LIGHT & FLARE LAYER',
    centralQuestion: 'Do I still get it right when the task is genuinely difficult?',
    plainIdentity: 'Mastery under real challenge such as look-alike confusers, dense grids, hard readings, or Crucible runs.',
    practiceSources: [
      { label: 'Mode 1 · Confuser / Dense Grid', kind: 'mode1', modeHint: 'hardCrucible', detail: 'Visual twins, 12+ choice grids, and Hard Crucible earn Redshift.' },
      { label: 'Rescue · Hard Reading & Traps', kind: 'rescue', detail: 'Confuser traps and tough contextual readings count cleanly.' },
      { label: 'Mode 3 Kiwami & Blind Flawless', kind: 'kiwami', detail: 'High-pressure synthesis and flawless blind runs earn top score.' },
    ],
    mathematicalDriver: 'Genuine High-Difficulty Challenge Clears (Confuser, Crucible, Dense Grid, Kiwami, Blind Flawless)',
    antiCheatGuard: 'Zero legacy proxy. Ordinary easy recognition never awards Redshift.',
    tierMilestones: [
      'Clear 1+ genuine challenge (score >= 1.2)',
      '3+ challenge clears (score >= 4.2) across 2+ days',
      '6+ clears (score >= 9.0), 2+ challenge kinds, span >= 7d or 3+ days',
      '10+ clears (score >= 15.5), 5+ days, span >= 21d, acc >= 80%',
      '16+ clears (score >= 25.0), 8+ days, span >= 45d, acc >= 85%',
    ],
    prestigeWeightPerTier: 18,
  },
  tsukiyomi: {
    id: 'tsukiyomi',
    rank: 2,
    layerChannel: 'LIGHT & FLARE LAYER',
    centralQuestion: 'Can I read how this kanji is pronounced in real Japanese words?',
    plainIdentity: 'Pronunciation mastery covering common on/kun readings and real vocabulary transfer.',
    practiceSources: [
      { label: 'Mode 1 · Hiragana Track', kind: 'mode1', modeHint: 'hiragana', detail: 'Pure kana reading recall builds core kun/on coverage.' },
      { label: 'Rescue Reading Challenge', kind: 'rescue', detail: 'Verifies target kanji pronunciation inside natural words.' },
      { label: 'Living Vocab & Field Archive', kind: 'living', modeHint: 'senses', detail: 'Unfamiliar word readings transfer Tsukiyomi to higher tiers.' },
    ],
    mathematicalDriver: 'Common Reading Coverage x Attainable Vocab Words x Unfamiliar Reading Transfer',
    antiCheatGuard: 'English-only recognition never awakens Tsukiyomi; T3+ requires unfamiliar reading transfer.',
    tierMilestones: [
      'Prove 1+ common reading or real vocab reading (score >= 0.95)',
      '50%+ common readings (or 2+), attainable vocab word proof, score >= 2.0',
      'All common readings, core vocab words, 1+ unfamiliar pass (span >= 7d or 3+ days)',
      'All common readings, deeper vocab, 3+ unfamiliar passes, span >= 21d',
      'All common readings, full vocab breadth, 5+ unfamiliar passes, span >= 45d',
    ],
    prestigeWeightPerTier: 20,
  },
  hibiki: {
    id: 'hibiki',
    rank: 2,
    layerChannel: 'LIGHT & FLARE LAYER',
    centralQuestion: 'Can I recognize and understand this kanji when I hear it spoken?',
    plainIdentity: 'Audio-first listening comprehension without relying on visible Japanese text.',
    practiceSources: [
      { label: 'Living Index · Listen First', kind: 'living', modeHint: 'index_listen', detail: 'Level 1 isolated spoken vocabulary builds Hibiki T1.' },
      { label: 'Living Routes · Listen Step', kind: 'living', modeHint: 'listen', detail: 'Short spoken lines with transcript veiled grow Hibiki T2.' },
      { label: 'Living Immersion · Audio First', kind: 'living', modeHint: 'immersion', detail: 'Unfamiliar and multi-line speech at natural pace unlocks T3 to T5.' },
    ],
    mathematicalDriver: 'Listening-First Auditory Recognition (Isolated -> Short Line -> Unfamiliar -> Rich Speech)',
    antiCheatGuard: 'Requires real audio playback with transcript hidden before answering.',
    tierMilestones: [
      '1+ clean audio-first solve on isolated spoken vocabulary or higher',
      '2+ short spoken lines across 2+ distinct contexts',
      '2+ unfamiliar spoken sentences, 4+ contexts (span >= 7d or 3+ days)',
      '3+ rich speech clears across 6+ contexts and 5+ days over 28d+',
      '5+ rich speech clears across 8+ contexts and 8+ days over 60d+',
    ],
    prestigeWeightPerTier: 20,
  },

  // RANK III - ACTIVE SKILLS & RECOVERY
  mercury: {
    id: 'mercury',
    rank: 3,
    layerChannel: 'PHYSICAL SUBSTRATE',
    centralQuestion: 'Can I type the right Japanese word or reading from memory?',
    plainIdentity: 'Active digital written production without selecting from visible answer choices.',
    practiceSources: [
      { label: 'Golden Typing Forge', kind: 'mode1', detail: 'Typing readings and compounds directly develops Mercury.' },
      { label: 'Rescue Typed Blitz', kind: 'rescue', detail: 'Context-driven typed recall pushes higher Mercury tiers.' },
      { label: 'Living Typed Replies', kind: 'living', modeHint: 'routes', detail: 'Independent Japanese typed responses build active output.' },
    ],
    mathematicalDriver: 'Digital Written Production (Typed Kana/Word Output, Zero MCQ)',
    antiCheatGuard: 'Multiple-choice recognition alone never unlocks Mercury; requires typed production.',
    tierMilestones: [
      'Type 1+ target word or reading cleanly from memory',
      '3+ weighted typed cleans with distinct targets (or 2+ days)',
      '6+ weighted typed cleans across attainable targets (span >= 7d or 3+ days)',
      '10+ weighted typed cleans across core targets and 5+ days over 21d+',
      '15+ weighted typed cleans across full target range and 8+ days over 45d+',
    ],
    prestigeWeightPerTier: 30,
  },
  eclipse: {
    id: 'eclipse',
    rank: 3,
    layerChannel: 'PHYSICAL SUBSTRATE',
    centralQuestion: 'Have I turned a real personal struggle into lasting strength?',
    plainIdentity: 'Kintsugi recovery celebrating genuine mistakes repaired into durable mastery.',
    practiceSources: [
      { label: 'Specialized Rescue Sprint', kind: 'rescue', detail: 'Only unlocks after a real recorded mistake or lapse on this kanji.' },
      { label: 'Spaced Follow-Up Reviews', kind: 'mode1', detail: 'Clean follow-up recall proves the old weakness stayed mended.' },
    ],
    mathematicalDriver: 'Verified Struggle Origin -> Sustained Post-Struggle Kintsugi Recovery',
    antiCheatGuard: 'Clean Rescue without prior verified struggle NEVER awards Eclipse.',
    tierMilestones: [
      'Recover cleanly once after a real recorded struggle (fail streak 0)',
      '3+ weighted post-struggle recalls across 2+ days (fail streak 0)',
      '5+ weighted post-struggle cleans across 4+ days (span/gap >= 14d, fail streak 0)',
      '8+ weighted post-struggle cleans across 5+ days (span >= 30d, gap >= 7d, fail streak 0)',
      '12+ weighted post-struggle cleans across 8+ days (span >= 60d, gap >= 14d, fail streak 0)',
    ],
    prestigeWeightPerTier: 30,
  },
  sumi: {
    id: 'sumi',
    rank: 3,
    layerChannel: 'PHYSICAL SUBSTRATE',
    centralQuestion: 'Can I physically write this kanji from memory without tracing?',
    plainIdentity: 'Blind handwriting reconstruction from meaning and reading prompts.',
    practiceSources: [
      { label: 'Fude Dojo · Blind Kanken Exam', kind: 'fude', detail: 'Guided stroke drills prepare you; blind exams earn Sumi.' },
    ],
    mathematicalDriver: 'Blind Kanken Handwriting Exam Graduation (Meaning & Hiragana Prompts)',
    antiCheatGuard: 'Guided practice drills never awaken Sumi; strictly requires passing blind exams.',
    tierMilestones: [
      'Pass 1+ blind handwriting exam with zero guides',
      '2+ passes (>= 80% best) or 1+ flawless blind pass (>= 86%)',
      'Both meaning and kana blind prompts, 3+ passes (>= 84%, span >= 7d or 3+ days)',
      'Dual-prompt, 5+ passes, 2+ flawless (>= 88%), span >= 21d',
      'Dual-prompt, 7+ passes, 3+ flawless (>= 92%), span >= 45d',
    ],
    prestigeWeightPerTier: 32,
  },

  // RANK IV - ADVANCED MASTERY
  quasar: {
    id: 'quasar',
    rank: 4,
    layerChannel: 'OPTICAL DISTORTION',
    centralQuestion: 'Can I transfer this kanji across different skills and new situations?',
    plainIdentity: 'Cross-skill transfer connecting meaning, reading, context, listening, typing, writing, and Japanese-only tasks.',
    practiceSources: [
      { label: 'Rescue Format 2 Transfer', kind: 'rescue', detail: 'Applies known kanji inside unfamiliar target words.' },
      { label: 'Cross-Mode Practice', kind: 'living', modeHint: 'routes', detail: 'Mix Mode 1, Listening, Typing, Writing, and Living Japanese.' },
    ],
    mathematicalDriver: 'Cross-Skill Channel Convergence x Unfamiliar Transfer x Low Entropy',
    antiCheatGuard: 'Requires distinct real skill channels and unfamiliar transfer proof; T4+ bounds entropy H.',
    tierMilestones: [
      'Prove 2+ distinct skill channels cleanly',
      '3+ skill channels and 1+ unfamiliar transfer',
      '4+ skill channels and 3+ unfamiliar transfers (span >= 7d or 3+ days)',
      '5+ skill channels, 6+ unfamiliar transfers, span >= 28d, H <= 1.35b',
      '6+ channels (or 5+ with Kiwami), 10+ unfamiliar, span >= 60d, H <= 1.15b',
    ],
    prestigeWeightPerTier: 46,
  },
  singularity: {
    id: 'singularity',
    rank: 4,
    layerChannel: 'OPTICAL DISTORTION',
    centralQuestion: 'Do I still remember this kanji after real time has passed without review?',
    plainIdentity: 'Observed long-interval retention proved by actual delayed recalls, never predicted estimates.',
    practiceSources: [
      { label: 'Spaced Reviews Over Time', kind: 'mode1', detail: 'Return cleanly after 18h, 7d, 30d, 90d, 180d, and 365d gaps.' },
      { label: 'Field Archive & Rescue Reviews', kind: 'field_archive', detail: 'Any clean independent recall after a real gap counts.' },
    ],
    mathematicalDriver: 'Observed Multi-Horizon Delayed Recall (18h -> 7d -> 30d -> 90d -> 180d -> 365d)',
    antiCheatGuard: 'FSRS stability alone never triggers Singularity; strictly requires real delayed recalls.',
    tierMilestones: [
      '1+ delayed clean recall after >= 18 hours',
      '1+ recall after >= 7 days (2+ total delayed recalls)',
      '1+ recall after >= 30 days (3+ total delayed recalls)',
      '1+ recall after >= 90 days (5+ total delayed recalls)',
      'Span >= 365d with 365d recall (or 180d + two 90d+ recalls) and no active lapse',
    ],
    prestigeWeightPerTier: 46,
  },
  kotodama: {
    id: 'kotodama',
    rank: 4,
    layerChannel: 'OPTICAL DISTORTION',
    centralQuestion: 'Can I understand this kanji directly through Japanese without English?',
    plainIdentity: 'Japanese-first comprehension using Japanese clues, sentences, and nuance with English hidden.',
    practiceSources: [
      { label: 'Living Routes · No Translation', kind: 'living', modeHint: 'routes', detail: 'Complete dialogue steps with English hidden to grow Aether.' },
      { label: 'Living Immersion · Raw JP', kind: 'living', modeHint: 'immersion', detail: 'Read and answer comprehension checks with furigana/English off.' },
      { label: 'Rescue Japanese-Only Clue', kind: 'rescue', detail: 'Clean Japanese-only clue solves count toward Aether.' },
    ],
    mathematicalDriver: 'Japanese-First Comprehension Without English Crutches',
    antiCheatGuard: 'Bare kana reading alone never unlocks Aether; requires genuine JP-only clue/sentence/nuance comprehension.',
    tierMilestones: [
      '1+ clean Japanese-only clue or sentence comprehension check',
      '2+ JP-only checks (sentence or 2+ clues) across 2+ contexts',
      '2+ JP-only sentences across 3+ contexts with common readings proved (span >= 7d or 3+ days)',
      '2+ nuance checks across 5+ JP-only contexts and 5+ days over 28d+',
      '4+ nuance checks across 8+ JP-only contexts and 8+ days over 60d+',
    ],
    prestigeWeightPerTier: 48,
  },

  // RANK V - THE PINNACLE
  celestial: {
    id: 'celestial',
    rank: 5,
    layerChannel: 'SECRET-RARE HOLO FOIL',
    centralQuestion: 'Have I built balanced, enduring mastery across all pillars of Japanese?',
    plainIdentity: 'Whole-kanji pinnacle uniting meaning, reading, context, production, comprehension, transfer, retention, and Kiwami.',
    practiceSources: [
      { label: 'Mode 3 · Kiwami Trial', kind: 'kiwami', detail: 'Integrated mastery exam combining recognition, reading, and recall.' },
      { label: 'Balanced 6-Pillar Portfolio', kind: 'living', modeHint: 'routes', detail: 'Grow all six pillars steadily; Eclipse failure history is never required.' },
    ],
    mathematicalDriver: '6-Pillar Synthesis + Kiwami Trial + Year-Long Span (Eclipse NEVER Mandatory)',
    antiCheatGuard: 'Pillars: meaning, reading, context, production (Mercury/Sumi), comprehension (Aether/Hibiki), transfer/retention.',
    tierMilestones: [
      'Kiwami >= 75 (or mastered) and 3+ of 6 pillars at T1+',
      'Kiwami >= 84, meaning/reading/context T2+, 4+ pillars T2+, transfer T2+',
      'Kiwami >= 88, 5+ pillars T2+, 3+ pillars T3+, retention T2+',
      'Kiwami >= 92, all 6 pillars T3+, retention T3+, span >= 45d, Viterbi S4+',
      'Kiwami >= 95, all 6 pillars T4+ (3+ at T5), retention T4+, span >= 120d, Viterbi S5, H <= 1.20b',
    ],
    prestigeWeightPerTier: 75,
  },
};

export const AURA2_CLASS_SPECS = AURA3_CLASS_SPECS;

export interface Aura3MetricEvaluation {
  id: EssenceId;
  rank: AuraPrestigeRank;
  /** Permanent high-water mark displayed for the badge (equals earnedTier). */
  tier: EvolutionTier;
  /** Permanent high-water mark: max(liveTier, peakTiers[id], legacyPreservedTiers[id]). */
  earnedTier: EvolutionTier;
  /** Current tier derived strictly from live Aura 3.0 evidence. */
  liveTier: EvolutionTier;
  /** Effective readiness-adjusted tier for present-day recall display. */
  liveReadinessTier: EvolutionTier;
  readinessState: Aura3ReadinessState;
  readinessPct: number;
  isHistoricalPreserved: boolean;
  retentionSpanDays: number;
  /** Normalized progress score 0..100 across the Aura's full 5-tier ladder. */
  overallPct: number;
  /** Progress percentage 0..100 toward the NEXT tier (100 if already T5). */
  nextTierProgressPct: number;
  /** Concise mathematical diagnostic summary. */
  formulaSummary: string;
  /** Exact requirement for the next tier (or Sovereign status at T5). */
  nextRequirement: string;
  /** Player-friendly explanation of what to do next for this Aura. */
  plainNextMilestone: string;
  /** Concise human-readable bullets describing real recorded evidence. */
  evidenceBullets: string[];
  /** Timestamp when the current peak tier was earned, if known. */
  tierEarnedAt?: number;
  /** Per-tier first-achieved timestamps (T1..T5). */
  tierHistory?: Partial<Record<1 | 2 | 3 | 4 | 5, number>>;
}

export type Aura2MetricEvaluation = Aura3MetricEvaluation;

export interface Aura3KanjiEvaluation {
  char: string;
  tiers: EssenceTierMap;
  details: Record<EssenceId, Aura3MetricEvaluation>;
  viterbi: ViterbiDecodeResult;
  prestigeScore: number;
  highestRank: AuraPrestigeRank | 0;
  activeAuraCount: number;
  activeRankCount: number;
  dominantAuraId: EssenceId | null;
  overallReadinessPct: number;
  overallReadinessState: Aura3ReadinessState;
  rustyAuraIds: EssenceId[];
  recommendedAction: string;
}

export type Aura2KanjiEvaluation = Aura3KanjiEvaluation;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function ratioPct(value: number, floor: number, ceil: number): number {
  if (ceil <= floor) return value >= ceil ? 100 : 0;
  return Math.round(clamp01((value - floor) / (ceil - floor)) * 100);
}

function spanDaysBetween(firstAt: number, lastAt: number, maxGapDays = 0): number {
  const raw = firstAt > 0 && lastAt > firstAt ? (lastAt - firstAt) / DAY_MS : 0;
  return Math.max(raw, maxGapDays);
}

function effectiveScore(rawCount: number, weighted?: number): number {
  return typeof weighted === 'number' && weighted > 0 ? weighted : rawCount;
}

function shortDate(ts: number): string {
  if (!ts || !Number.isFinite(ts) || ts <= 0) return '';
  return new Date(ts).toISOString().slice(0, 10);
}

function nextMilestoneText(id: EssenceId, tier: EvolutionTier, apexText: string): string {
  if (tier >= 5) return apexText;
  const milestones: readonly string[] = AURA3_CLASS_SPECS[id].tierMilestones;
  return milestones[tier] ?? apexText;
}

function readinessStateFor(earnedTier: EvolutionTier, readinessPct: number): Aura3ReadinessState {
  if (earnedTier === 0) return 'unearned';
  if (readinessPct >= 80) return 'sharp';
  if (readinessPct >= 55) return 'fading';
  return 'rusty';
}

function liveReadinessTierFor(earnedTier: EvolutionTier, readinessPct: number): EvolutionTier {
  if (earnedTier === 0) return 0;
  if (readinessPct >= 80) return earnedTier;
  if (readinessPct >= 55) return Math.max(1, earnedTier - 1) as EvolutionTier;
  return Math.max(1, earnedTier - 2) as EvolutionTier;
}

function facetRetrievabilityFromClock(
  p: KanjiProgress | undefined,
  facet: 'meaning' | 'reading' | 'context' | 'listening',
  nowMs: number
): number | null {
  const clock = p?.retrievalV1?.[facet];
  if (!clock || !clock.tested || !clock.stability || clock.stability <= 0) return null;
  const dtDays = Math.max(0, (nowMs - clock.tested) / DAY_MS);
  return clamp01(1 / (1 + dtDays / (9 * clock.stability)));
}

function resolveAuraReadinessPct(
  id: EssenceId,
  p: KanjiProgress | undefined,
  nowMs: number,
  fallbackR: number
): number {
  const pick = (facets: readonly ('meaning' | 'reading' | 'context' | 'listening')[]): number => {
    let best: number | null = null;
    for (const f of facets) {
      const r = facetRetrievabilityFromClock(p, f, nowMs);
      if (r !== null && (best === null || r > best)) best = r;
    }
    if (best !== null) return Math.round(best * 100);
    return Math.round(clamp01(fallbackR) * 100);
  };

  switch (id) {
    case 'starlight':
      return pick(['meaning']);
    case 'sakura':
      return pick(['context']);
    case 'tsukiyomi':
      return pick(['reading']);
    case 'hibiki':
      return pick(['listening']);
    case 'mercury':
    case 'sumi':
      return pick(['reading', 'meaning']);
    case 'kotodama':
      return pick(['reading', 'context']);
    default:
      return pick(['meaning', 'reading', 'context', 'listening']);
  }
}

/**
 * Legacy Migration Bridge (Aura 3.0):
 * Synthesizes an unbiased chronological `CognitiveObservation[]` stream from active
 * non-Mode-2 fields in a `KanjiProgress` record. Strictly EXCLUDES all legacy Mode 2 / 2.5
 * telemetry (`mode2*`, `mode25*`, `mode2RecentHistory`, etc.).
 */
export function synthesizeObservationsFromLegacyProgress(
  p: KanjiProgress,
  nowMs: number = Date.now()
): CognitiveObservation[] {
  const obs: CognitiveObservation[] = [];
  const totalSeen = Math.max(
    0,
    (p.seenCount || 0) +
      (p.mode3Attempts || 0) +
      (p.writingSeenCount || 0) +
      (p.livingRoutesCompleted || 0) +
      (p.livingImmersionReads || 0) +
      (p.livingVocabIndependent || 0)
  );
  if (totalSeen === 0) return obs;

  const endTs = p.lastSeenAt && p.lastSeenAt > 0 ? Math.min(nowMs, p.lastSeenAt) : nowMs;
  const m1Stab = p.mode1FsrsStabilityDays || MODE2_PSYCHOMETRIC_CONFIG.initialStabilityDays;

  const m1Total = Math.min(10, Math.max(0, p.seenCount || 0));
  const m1Wrong = Math.min(m1Total, Math.max(0, p.mode1LossCount || Math.floor((p.wrongCount || 0) / 2)));
  const m1Clean = Math.max(0, m1Total - m1Wrong);
  const m1Pace = p.mode1EwmaPaceRatio && p.mode1EwmaPaceRatio > 0 ? p.mode1EwmaPaceRatio : 1.0;

  const livingEvents = Math.min(
    4,
    (p.livingRoutesCompleted || 0) + (p.livingImmersionReads || 0) + (p.livingVocabIndependent || 0)
  );
  const forgeEvents = Math.min(3, p.forgePerfectEntries || 0);
  const writingEvents = Math.min(3, p.writingBlindExamPasses || 0);
  const rescueCount = Math.min(2, p.specializedCompletions || 0);
  const kiwamiEvent = p.mastered || (p.mode3BestScore || 0) >= 75 ? 1 : 0;

  const totalEvents = m1Wrong + rescueCount + m1Clean + livingEvents + forgeEvents + writingEvents + kiwamiEvent;
  const spanDays = Math.min(60, Math.max(0.2, m1Stab * 0.85));
  const startTs = endTs - spanDays * DAY_MS;
  let cursor = 0;
  const nextTs = () => {
    const frac = totalEvents <= 1 ? 1 : cursor / Math.max(1, totalEvents - 1);
    cursor += 1;
    return Math.round(startTs + frac * (endTs - startTs));
  };

  for (let i = 0; i < m1Wrong; i += 1) {
    obs.push({
      timestamp: nextTs(),
      mode: 'mode1',
      correct: false,
      wrongAttempts: 3,
      lost: true,
      usedHint: false,
      paceRatio: Math.max(1.35, m1Pace * 1.3),
      choiceCount: 8,
    });
  }

  for (let i = 0; i < rescueCount; i += 1) {
    obs.push({
      timestamp: nextTs(),
      mode: 'rescue',
      correct: true,
      wrongAttempts: 0,
      lost: false,
      usedHint: false,
      paceRatio: 0.95,
      choiceCount: 6,
    });
  }

  for (let i = 0; i < m1Clean; i += 1) {
    obs.push({
      timestamp: nextTs(),
      mode: 'mode1',
      correct: true,
      wrongAttempts: 0,
      lost: false,
      usedHint: i === 0 && (p.hintUsedCount || 0) > 0,
      paceRatio: m1Pace,
      choiceCount: 8,
    });
  }

  for (let i = 0; i < livingEvents; i += 1) {
    obs.push({
      timestamp: nextTs(),
      mode: 'living',
      correct: true,
      wrongAttempts: 0,
      lost: false,
      usedHint: false,
      paceRatio: 0.92,
      choiceCount: 12,
    });
  }

  for (let i = 0; i < forgeEvents; i += 1) {
    obs.push({
      timestamp: nextTs(),
      mode: 'typebar',
      correct: true,
      wrongAttempts: 0,
      lost: false,
      usedHint: false,
      paceRatio: 0.85,
      choiceCount: 64,
    });
  }

  for (let i = 0; i < writingEvents; i += 1) {
    obs.push({
      timestamp: p.writingLastAt || nextTs(),
      mode: 'writing',
      correct: true,
      wrongAttempts: 0,
      lost: false,
      usedHint: false,
      paceRatio: 0.82,
      choiceCount: 64,
      isHardCrucible: (p.writingBlindFlawlessPasses || 0) > 0,
    });
  }

  if (kiwamiEvent) {
    obs.push({
      timestamp: p.masteredAt || nextTs(),
      mode: 'kiwami',
      correct: true,
      wrongAttempts: 0,
      lost: false,
      usedHint: false,
      paceRatio: 0.72,
      choiceCount: 64,
      isHardCrucible: true,
    });
  }

  return obs.sort((a, b) => a.timestamp - b.timestamp);
}

/**
 * Resolves the effective read-only Aura 3.0 evidence for evaluation.
 * Automatically runs honest active-mode backfill when `progress` predates Aura 3.0.
 */
export function resolveEffectiveAura3Evidence(
  char: string,
  progress: KanjiProgress | undefined,
  nowMs: number = Date.now()
): KanjiAura3EvidenceV1 {
  if (!progress) return normalizeAura3Evidence(undefined);
  if (!progress.aura3?.bootstrappedFromLegacy && hasPreAura3Activity(progress)) {
    return ensureBootstrappedAura3(char, progress, nowMs);
  }
  return normalizeAura3Evidence(progress.aura3);
}

/**
 * Primary Aura 3.0 evaluation engine across all 14 Auras and 5 Vertical Ranks.
 * Side-effect free and pure.
 */
export function evaluateKanjiAura3(params: {
  char: string;
  progress?: KanjiProgress;
  observations?: readonly CognitiveObservation[];
  nowMs?: number;
  includeTrace?: boolean;
}): Aura3KanjiEvaluation {
  const nowMs = params.nowMs ?? Date.now();
  const p = params.progress;
  const ev: KanjiAura3EvidenceV1 = resolveEffectiveAura3Evidence(params.char, p, nowMs);

  // Exclude legacy Mode 2 / 2.5 observations when deriving active Aura 3.0 Viterbi state.
  const rawObs: readonly CognitiveObservation[] =
    params.observations && params.observations.length > 0
      ? params.observations
      : p
        ? synthesizeObservationsFromLegacyProgress(p, nowMs)
        : [];
  const obsList = rawObs.filter((o) => o.mode !== 'mode2' && o.mode !== 'mode25');

  const viterbi = decodeKanjiViterbi(obsList, {
    nowMs,
    initialStabilityDays:
      p && !params.observations?.length
        ? Math.max(
            MODE2_PSYCHOMETRIC_CONFIG.initialStabilityDays,
            p.mode1FsrsStabilityDays || MODE2_PSYCHOMETRIC_CONFIG.initialStabilityDays
          )
        : MODE2_PSYCHOMETRIC_CONFIG.initialStabilityDays,
    includeTrace: params.includeTrace,
  });

  const qStar: CognitiveStateId = viterbi.currentState;
  const entropyH = viterbi.stateEntropyBits;

  // Fallback global retrievability if no specific facet clock is recorded (never uses mode2FsrsStabilityDays).
  let fallbackR = viterbi.currentRetrievability;
  if (obsList.length === 0 && p?.lastSeenAt && (p.mode1FsrsStabilityDays ?? 0) > 0) {
    const dtDays = Math.max(0, (nowMs - p.lastSeenAt) / DAY_MS);
    fallbackR = clamp01(1 / (1 + dtDays / (9 * (p.mode1FsrsStabilityDays ?? 1))));
  }

  // Catalog-aware attainable targets
  const catalogEntry = getKanjiByChar(params.char);
  const availableLexiconWords = Math.max(1, getLexiconForKanji(params.char).length);
  const totalMeanings = Math.max(1, catalogEntry?.allMeanings.length ?? 1);
  const commonMeaningTarget =
    totalMeanings <= 3 ? totalMeanings : Math.max(3, Math.ceil(totalMeanings * 0.7));

  const canonicalKanaSet = new Set<string>();
  const canonicalKanaStems = new Map<string, string>();
  if (catalogEntry) {
    for (const raw of catalogEntry.kun) {
      const full = katakanaToHiragana(cleanReading(raw)).replace(/[\s・.,/()（）「」]/g, '').trim();
      const stem = katakanaToHiragana(cleanReading(readingStem(raw))).replace(/[\s・.,/()（）「」]/g, '').trim();
      if (full) {
        canonicalKanaSet.add(full);
        if (stem) canonicalKanaStems.set(full, stem);
      }
    }
    for (const raw of catalogEntry.on) {
      const full = katakanaToHiragana(cleanReading(raw)).replace(/[\s・.,/()（）「」]/g, '').trim();
      if (full) canonicalKanaSet.add(full);
    }
  }
  const canonicalTotal = Math.max(1, canonicalKanaSet.size);
  const commonReadingTarget =
    canonicalTotal <= 3 ? canonicalTotal : Math.max(3, Math.ceil(canonicalTotal * 0.75));

  const knownKanaSet = new Set<string>();
  for (const r of [
    ...ev.reading.canonicalKeys,
    ...(p?.masteredReadings ?? []),
    ...(p?.typedReadings ?? []),
  ]) {
    const clean = katakanaToHiragana(cleanReading(r)).replace(/[\s・.,/()（）「」]/g, '').trim();
    if (clean) knownKanaSet.add(clean);
  }
  let canonicalProved = 0;
  for (const r of canonicalKanaSet) {
    const stem = canonicalKanaStems.get(r);
    if (knownKanaSet.has(r) || (stem && knownKanaSet.has(stem))) {
      canonicalProved += 1;
    }
  }
  const readingCoverageRatio = canonicalProved / Math.max(1, commonReadingTarget);

  const knownMeaningsSet = new Set<string>([
    ...ev.meaning.masteredKeys,
    ...(p?.masteredMeanings ?? []),
  ]);
  const meaningCoverageRatio = knownMeaningsSet.size / Math.max(1, commonMeaningTarget);

  const liveTiers = createEmptyTierMap();
  const rawMeta = {} as Record<
    EssenceId,
    {
      overallPct: number;
      nextTierProgressPct: number;
      formulaSummary: string;
      retentionSpanDays: number;
      evidenceBullets: string[];
    }
  >;

  // =========================================================================
  // 1. RANK I · STARLIGHT (Meaning, individually paced, weighted evidence)
  // =========================================================================
  {
    const cleans = ev.meaning.cleanCount;
    const eff = effectiveScore(cleans, ev.meaning.weightedScore);
    const days = ev.meaning.distinctDayCount;
    const span = spanDaysBetween(ev.meaning.firstCleanAt, ev.meaning.lastCleanAt, ev.meaning.maxGapDays);
    const rPct = resolveAuraReadinessPct('starlight', p, nowMs, fallbackR);
    const coreCov = knownMeaningsSet.size >= commonMeaningTarget && knownMeaningsSet.size > 0;

    let t: EvolutionTier = 0;
    if (eff >= 1 && knownMeaningsSet.size >= 1) t = 1;
    if (t >= 1 && eff >= 3 && days >= 2 && meaningCoverageRatio >= 0.5 && rPct >= 65) t = 2;
    if (t >= 2 && coreCov && eff >= 5 && days >= 3 && (span >= 7 || days >= 4) && rPct >= 75) t = 3;
    if (t >= 3 && coreCov && eff >= 8 && days >= 5 && span >= 21 && rPct >= 82) t = 4;
    if (t >= 4 && coreCov && eff >= 12 && days >= 8 && span >= 45 && rPct >= 88 && qStar >= 4) t = 5;

    const cleanGoals = [1, 3, 5, 8, 12];
    const nextPct =
      t === 5 ? 100 : ratioPct(eff, t === 0 ? 0 : cleanGoals[t - 1], cleanGoals[t]);

    liveTiers.starlight = t;
    rawMeta.starlight = {
      overallPct: Math.min(100, t * 20 + Math.round(nextPct * 0.2)),
      nextTierProgressPct: nextPct,
      retentionSpanDays: span,
      formulaSummary: `Meanings ${knownMeaningsSet.size}/${commonMeaningTarget} core (${totalMeanings} total) · Score=${eff.toFixed(1)} (${cleans}x, ${days}d) · Span=${span.toFixed(1)}d · Recall=${rPct}%`,
      evidenceBullets: [
        `Meanings recalled: ${knownMeaningsSet.size} of ${commonMeaningTarget} core target`,
        `Weighted meaning score: ${eff.toFixed(1)} (${cleans} clean solves across ${days} day(s))`,
        `Elapsed span: ${Math.round(span)} day(s) · Recall readiness: ${rPct}%`,
      ],
    };
  }

  // =========================================================================
  // 2. RANK I · SAKURA (Contextual Vocab, active modes ONLY, weighted)
  // =========================================================================
  {
    const contexts = ev.context.contextIds.length;
    const eff = effectiveScore(ev.context.cleanCount, ev.context.weightedScore);
    const words = ev.context.wordKeys.length;
    const senses = ev.context.senseKeys.length;
    const days = ev.context.distinctDayCount;
    const span = spanDaysBetween(ev.context.firstCleanAt, ev.context.lastCleanAt, ev.context.maxGapDays);

    const wT2 = Math.min(2, availableLexiconWords);
    const wT3 = Math.min(3, availableLexiconWords);
    const wT4 = Math.min(4, availableLexiconWords);
    const wT5 = Math.min(5, availableLexiconWords);

    let t: EvolutionTier = 0;
    if (contexts >= 1 && eff >= 1) t = 1;
    if (t >= 1 && contexts >= 3 && eff >= 2.5 && (words >= wT2 || senses >= 2)) t = 2;
    if (t >= 2 && words >= wT3 && contexts >= 5 && eff >= 4.5 && (span >= 7 || days >= 3)) t = 3;
    if (t >= 3 && words >= wT4 && contexts >= 8 && eff >= 7.5 && days >= 5 && span >= 21) t = 4;
    if (t >= 4 && words >= wT5 && contexts >= 12 && eff >= 11 && days >= 8 && span >= 45) t = 5;

    const ctxGoals = [1, 3, 5, 8, 12];
    const nextPct =
      t === 5 ? 100 : ratioPct(Math.min(contexts, eff), t === 0 ? 0 : ctxGoals[t - 1], ctxGoals[t]);

    liveTiers.sakura = t;
    rawMeta.sakura = {
      overallPct: Math.min(100, t * 20 + Math.round(nextPct * 0.2)),
      nextTierProgressPct: nextPct,
      retentionSpanDays: span,
      formulaSummary: `Active Contexts=${contexts} · Score=${eff.toFixed(1)} · Words=${words}/${availableLexiconWords} · Senses=${senses} · Days=${days} · Span=${span.toFixed(1)}d`,
      evidenceBullets: [
        `Active contexts solved: ${contexts} (weighted ${eff.toFixed(1)}; Rescue, Living, Field Archive)`,
        `Distinct words: ${words} · Distinct senses: ${senses}`,
        `Observed span: ${Math.round(span)} day(s) across ${days} day(s)`,
      ],
    };
  }

  // =========================================================================
  // 3. RANK I · AURORA (Typical weighted pace across comparable categories)
  // =========================================================================
  {
    const bucketList = Object.values(ev.pace.buckets).filter((b): b is NonNullable<typeof b> => Boolean(b));
    let fastCleans = 0;
    let firstFastAt = 0;
    let lastFastAt = 0;
    let maxFastGap = 0;

    let weightedSumMature = 0;
    let weightTotalMature = 0;
    let weightedSumAll = 0;
    let weightTotalAll = 0;

    for (const b of bucketList) {
      fastCleans += b.fastCount;
      if (b.firstFastAt > 0 && (firstFastAt === 0 || b.firstFastAt < firstFastAt)) {
        firstFastAt = b.firstFastAt;
      }
      if (b.lastFastAt > lastFastAt) lastFastAt = b.lastFastAt;
      if (b.maxFastGapDays > maxFastGap) maxFastGap = b.maxFastGapDays;

      const w = Math.max(0, b.cleanCount);
      if (w >= 2) {
        weightedSumMature += b.ewmaPaceRatio * w;
        weightTotalMature += w;
      }
      if (w >= 1) {
        weightedSumAll += b.ewmaPaceRatio * w;
        weightTotalAll += w;
      }
    }

    const typicalPace =
      weightTotalMature > 0
        ? weightedSumMature / weightTotalMature
        : weightTotalAll > 0
          ? weightedSumAll / weightTotalAll
          : 99;
    const fastDays = ev.pace.fastDistinctDayCount;
    const span = spanDaysBetween(firstFastAt, lastFastAt, maxFastGap);

    let t: EvolutionTier = 0;
    if (fastCleans >= 2 && typicalPace <= 1.0) t = 1;
    if (t >= 1 && fastCleans >= 5 && typicalPace <= 0.95 && fastDays >= 2) t = 2;
    if (t >= 2 && fastCleans >= 9 && typicalPace <= 0.85 && fastDays >= 4 && span >= 7) t = 3;
    if (t >= 3 && fastCleans >= 14 && typicalPace <= 0.75 && fastDays >= 6 && span >= 28) t = 4;
    if (t >= 4 && fastCleans >= 20 && typicalPace <= 0.68 && fastDays >= 10 && span >= 60) t = 5;

    const fastGoals = [2, 5, 9, 14, 20];
    const nextPct =
      t === 5 ? 100 : ratioPct(fastCleans, t === 0 ? 0 : fastGoals[t - 1], fastGoals[t]);

    liveTiers.aurora = t;
    rawMeta.aurora = {
      overallPct: Math.min(100, t * 20 + Math.round(nextPct * 0.2)),
      nextTierProgressPct: nextPct,
      retentionSpanDays: span,
      formulaSummary:
        typicalPace < 99
          ? `Fast Cleans=${fastCleans} (${fastDays}d) · Typical Pace=${typicalPace.toFixed(2)}x · Span=${span.toFixed(1)}d`
          : 'No fast clean solves logged yet (<= 1.00x category par)',
      evidenceBullets:
        typicalPace < 99
          ? [
              `Fast accurate solves: ${fastCleans} across ${fastDays} day(s)`,
              `Weighted typical pace: ${typicalPace.toFixed(2)}x category par`,
              `Elapsed fluency span: ${Math.round(span)} day(s)`,
            ]
          : ['Answer accurately at or under task par time to awaken Aurora'],
    };
  }

  // =========================================================================
  // 4. RANK II · SOLARIS (Reliable Accuracy, speed irrelevant, weighted)
  // =========================================================================
  {
    const cleans = ev.solaris.independentCleanCount;
    const eff = effectiveScore(cleans, ev.solaris.weightedScore);
    const attempts = ev.solaris.independentAttemptCount;
    const acc = attempts > 0 ? cleans / attempts : 0;
    const days = ev.solaris.distinctDayCount;
    const span = spanDaysBetween(ev.solaris.firstCleanAt, ev.solaris.lastCleanAt, ev.solaris.maxGapDays);

    let t: EvolutionTier = 0;
    if (eff >= 3 && days >= 2 && acc >= 0.75) t = 1;
    if (t >= 1 && eff >= 6 && days >= 4 && acc >= 0.82 && span >= 7) t = 2;
    if (t >= 2 && eff >= 10 && days >= 7 && acc >= 0.86 && span >= 21) t = 3;
    if (t >= 3 && eff >= 16 && days >= 12 && acc >= 0.9 && span >= 45) t = 4;
    if (t >= 4 && eff >= 24 && days >= 18 && acc >= 0.92 && span >= 90) t = 5;

    const goals = [3, 6, 10, 16, 24];
    const nextPct = t === 5 ? 100 : ratioPct(eff, t === 0 ? 0 : goals[t - 1], goals[t]);

    liveTiers.solaris = t;
    rawMeta.solaris = {
      overallPct: Math.min(100, t * 20 + Math.round(nextPct * 0.2)),
      nextTierProgressPct: nextPct,
      retentionSpanDays: span,
      formulaSummary: `Independent=${cleans}/${attempts} (${Math.round(acc * 100)}%, score ${eff.toFixed(1)}) · Days=${days} · Span=${span.toFixed(1)}d`,
      evidenceBullets: [
        `Independent accuracy: ${Math.round(acc * 100)}% (${cleans} of ${attempts}, weighted ${eff.toFixed(1)})`,
        `Consistent across ${days} distinct study day(s)`,
        `Elapsed reliability span: ${Math.round(span)} day(s)`,
      ],
    };
  }

  // =========================================================================
  // 5. RANK II · REDSHIFT (Genuine Challenge ONLY - ZERO legacy proxy)
  // =========================================================================
  {
    const clears = ev.challenge.clearCount;
    const score = ev.challenge.scoreSum;
    const attempts = ev.challenge.attemptCount;
    const acc = attempts > 0 ? clears / attempts : 0;
    const kinds = ev.challenge.kinds.length;
    const days = ev.challenge.distinctDayCount;
    const span = spanDaysBetween(ev.challenge.firstCleanAt, ev.challenge.lastCleanAt, ev.challenge.maxGapDays);

    let t: EvolutionTier = 0;
    if (clears >= 1 && score >= 1.2) t = 1;
    if (t >= 1 && clears >= 3 && score >= 4.2 && days >= 2) t = 2;
    if (t >= 2 && clears >= 6 && score >= 9.0 && kinds >= 2 && (span >= 7 || days >= 3)) t = 3;
    if (t >= 3 && clears >= 10 && score >= 15.5 && days >= 5 && span >= 21 && acc >= 0.8) t = 4;
    if (t >= 4 && clears >= 16 && score >= 25.0 && days >= 8 && span >= 45 && acc >= 0.85) t = 5;

    const scoreGoals = [1.2, 4.2, 9.0, 15.5, 25.0];
    const nextPct =
      t === 5 ? 100 : ratioPct(score, t === 0 ? 0 : scoreGoals[t - 1], scoreGoals[t]);

    liveTiers.redshift = t;
    rawMeta.redshift = {
      overallPct: Math.min(100, t * 20 + Math.round(nextPct * 0.2)),
      nextTierProgressPct: nextPct,
      retentionSpanDays: span,
      formulaSummary: `Challenge Clears=${clears} · Score=${score.toFixed(1)} · Kinds=${kinds} · Acc=${Math.round(acc * 100)}% · Span=${span.toFixed(1)}d`,
      evidenceBullets:
        clears > 0
          ? [
              `Challenge clears: ${clears} (${Math.round(acc * 100)}% accuracy)`,
              `Challenge types conquered: ${ev.challenge.kinds.join(', ')}`,
              `Challenge span: ${Math.round(span)} day(s) across ${days} day(s)`,
            ]
          : ['Only confuser traps, dense grids, Crucible, hard readings, Kiwami, or flawless blind runs count'],
    };
  }

  // =========================================================================
  // 6. RANK II · TSUKIYOMI (Reading Mastery, catalog-aware common targets)
  // =========================================================================
  {
    const vocabWords = new Set<string>([
      ...ev.reading.vocabWordKeys,
      ...(p?.masteredHiraganaWords ?? []),
      ...(p?.typedWordIds ?? []),
    ]).size;
    const unfamiliar = ev.reading.unfamiliarCleanCount;
    const days = ev.reading.distinctDayCount;
    const span = spanDaysBetween(ev.reading.firstCleanAt, ev.reading.lastCleanAt, ev.reading.maxGapDays);
    const coreReadingsProved = canonicalProved >= commonReadingTarget && knownKanaSet.size > 0;

    const eff = effectiveScore(ev.reading.cleanCount, ev.reading.weightedScore);
    const hasSeedReading =
      (p?.masteredReadings?.length ?? 0) > 0 || (p?.typedReadings?.length ?? 0) > 0;
    const vT2 = Math.min(1, availableLexiconWords);
    const vT3 = Math.min(2, availableLexiconWords);
    const vT4 = Math.min(3, availableLexiconWords);
    const vT5 = Math.min(4, availableLexiconWords);

    let t: EvolutionTier = 0;
    if ((canonicalProved >= 1 || vocabWords >= 1) && (eff >= 0.95 || hasSeedReading)) t = 1;
    if (t >= 1 && (readingCoverageRatio >= 0.5 || canonicalProved >= 2) && vocabWords >= vT2 && (eff >= 2.0 || hasSeedReading)) t = 2;
    if (t >= 2 && coreReadingsProved && vocabWords >= vT3 && unfamiliar >= 1 && (span >= 7 || days >= 3)) t = 3;
    if (t >= 3 && coreReadingsProved && vocabWords >= vT4 && unfamiliar >= 3 && days >= 5 && span >= 21) t = 4;
    if (t >= 4 && coreReadingsProved && vocabWords >= vT5 && unfamiliar >= 5 && days >= 8 && span >= 45) t = 5;

    const nextPct =
      t === 5
        ? 100
        : t === 0
          ? 0
          : t === 1
            ? Math.round(Math.min(1, readingCoverageRatio / 0.5) * 60 + Math.min(1, vocabWords / Math.max(1, vT2)) * 40)
            : t === 2
              ? Math.round(Math.min(1, readingCoverageRatio) * 55 + Math.min(1, unfamiliar) * 45)
              : t === 3
                ? Math.round(Math.min(1, vocabWords / Math.max(1, vT4)) * 50 + Math.min(1, unfamiliar / 3) * 50)
                : Math.round(Math.min(1, vocabWords / Math.max(1, vT5)) * 50 + Math.min(1, unfamiliar / 5) * 50);

    liveTiers.tsukiyomi = t;
    rawMeta.tsukiyomi = {
      overallPct: Math.min(100, t * 20 + Math.round(nextPct * 0.2)),
      nextTierProgressPct: nextPct,
      retentionSpanDays: span,
      formulaSummary: `Readings ${canonicalProved}/${commonReadingTarget} core (${canonicalTotal} total) · Vocab=${vocabWords}/${availableLexiconWords} · Unfamiliar=${unfamiliar} · Span=${span.toFixed(1)}d`,
      evidenceBullets: [
        `Common readings proved: ${canonicalProved} of ${commonReadingTarget} core target`,
        `Word readings proved: ${vocabWords} · Unfamiliar transfers: ${unfamiliar}`,
        `Elapsed reading span: ${Math.round(span)} day(s) across ${days} day(s)`,
      ],
    };
  }

  // =========================================================================
  // 7. RANK II · HIBIKI 「響」 (Listening-First, no forced gap)
  // =========================================================================
  {
    const hb = ev.hibiki;
    const isolatedPlus = hb.isolatedCleanCount + hb.shortLineCleanCount + hb.unfamiliarSentenceCleanCount + hb.richSpeechCleanCount;
    const shortLinePlus = hb.shortLineCleanCount + hb.unfamiliarSentenceCleanCount + hb.richSpeechCleanCount;
    const unfamiliarPlus = hb.unfamiliarSentenceCleanCount + hb.richSpeechCleanCount;
    const richSpeech = hb.richSpeechCleanCount;
    const contexts = hb.contextIds.length;
    const days = hb.distinctDayCount;
    const span = spanDaysBetween(hb.firstCleanAt, hb.lastCleanAt, hb.maxGapDays);

    const eff = effectiveScore(isolatedPlus, hb.weightedScore);
    let t: EvolutionTier = 0;
    if (isolatedPlus >= 1 && eff >= 1) t = 1;
    if (t >= 1 && shortLinePlus >= 2 && contexts >= 2 && eff >= 2) t = 2;
    if (t >= 2 && unfamiliarPlus >= 2 && contexts >= 4 && (span >= 7 || days >= 3)) t = 3;
    if (t >= 3 && richSpeech >= 3 && contexts >= 6 && days >= 5 && span >= 28) t = 4;
    if (t >= 4 && richSpeech >= 5 && contexts >= 8 && days >= 8 && span >= 60) t = 5;

    const ctxGoals = [1, 2, 4, 6, 8];
    const nextPct =
      t === 5 ? 100 : ratioPct(contexts, t === 0 ? 0 : ctxGoals[t - 1], ctxGoals[t]);

    liveTiers.hibiki = t;
    rawMeta.hibiki = {
      overallPct: Math.min(100, t * 20 + Math.round(nextPct * 0.2)),
      nextTierProgressPct: nextPct,
      retentionSpanDays: span,
      formulaSummary: `Listening=${isolatedPlus} (short+=${shortLinePlus}, unfamiliar+=${unfamiliarPlus}, rich=${richSpeech}) · Contexts=${contexts} · Days=${days} · Span=${span.toFixed(1)}d`,
      evidenceBullets:
        isolatedPlus > 0
          ? [
              `Audio-first clears: ${isolatedPlus} (short+: ${shortLinePlus}, unfamiliar+: ${unfamiliarPlus}, rich: ${richSpeech})`,
              `Distinct spoken contexts: ${contexts}`,
              `Listening span: ${Math.round(span)} day(s) across ${days} day(s)`,
            ]
          : ['Listen with text hidden and answer cleanly to awaken Hibiki'],
    };
  }

  // =========================================================================
  // 8. RANK III · MERCURY (Digital Typed Production, catalog-aware, no forced gap)
  // =========================================================================
  {
    const typed = ev.mercury.cleanCount;
    const eff = effectiveScore(typed, ev.mercury.weightedScore);
    const targets = ev.mercury.targetKeys.length;
    const days = ev.mercury.distinctDayCount;
    const span = spanDaysBetween(ev.mercury.firstCleanAt, ev.mercury.lastCleanAt, ev.mercury.maxGapDays);

    const tgtT2 = Math.min(2, availableLexiconWords);
    const tgtT3 = Math.min(3, availableLexiconWords);
    const tgtT4 = Math.min(4, availableLexiconWords);
    const tgtT5 = Math.min(5, availableLexiconWords);

    let t: EvolutionTier = 0;
    if (eff >= 1) t = 1;
    if (t >= 1 && eff >= 3 && (targets >= tgtT2 || days >= 2)) t = 2;
    if (t >= 2 && eff >= 6 && targets >= tgtT3 && (span >= 7 || days >= 3)) t = 3;
    if (t >= 3 && eff >= 10 && targets >= tgtT4 && days >= 5 && span >= 21) t = 4;
    if (t >= 4 && eff >= 15 && targets >= tgtT5 && days >= 8 && span >= 45) t = 5;

    const goals = [1, 3, 6, 10, 15];
    const nextPct = t === 5 ? 100 : ratioPct(eff, t === 0 ? 0 : goals[t - 1], goals[t]);

    liveTiers.mercury = t;
    rawMeta.mercury = {
      overallPct: Math.min(100, t * 20 + Math.round(nextPct * 0.2)),
      nextTierProgressPct: nextPct,
      retentionSpanDays: span,
      formulaSummary: `Typed=${typed} · Targets=${targets}/${availableLexiconWords} · Days=${days} · Span=${span.toFixed(1)}d`,
      evidenceBullets:
        typed > 0
          ? [
              `Independent typed outputs: ${typed}`,
              `Distinct targets typed: ${targets}`,
              `Production span: ${Math.round(span)} day(s) across ${days} day(s)`,
            ]
          : ['Type words or readings directly from memory (choices never count)'],
    };
  }

  // =========================================================================
  // 9. RANK III · ECLIPSE (Kintsugi Recovery, STRICT verifiedStruggleOrigin)
  // =========================================================================
  {
    const ec = ev.eclipse;
    const verified = ec.verifiedStruggleOrigin === true;
    const cleans = ec.postStruggleCleanCount;
    const eff = effectiveScore(cleans, ec.weightedScore);
    const days = ec.postStruggleDistinctDayCount;
    const failStreak = ec.activeFailStreak;
    const span = spanDaysBetween(
      ec.postStruggleFirstRecoveryAt,
      ec.postStruggleLastRecoveryAt,
      ec.postStruggleMaxGapDays
    );
    const gap = ec.postStruggleMaxGapDays;

    let t: EvolutionTier = 0;
    if (verified && eff >= 1 && failStreak === 0) t = 1;
    if (t >= 1 && eff >= 3 && days >= 2 && failStreak === 0) t = 2;
    if (t >= 2 && eff >= 5 && days >= 4 && (span >= 14 || gap >= 14) && failStreak === 0) t = 3;
    if (t >= 3 && eff >= 8 && days >= 5 && span >= 30 && gap >= 7 && failStreak === 0) t = 4;
    if (t >= 4 && eff >= 12 && days >= 8 && span >= 60 && gap >= 14 && failStreak === 0) t = 5;

    const goals = [1, 3, 5, 8, 12];
    const nextPct = !verified
      ? 0
      : t === 5
        ? 100
        : ratioPct(eff, t === 0 ? 0 : goals[t - 1], goals[t]);

    const originLabel = ec.struggleModeOrigin || 'unknown';
    const struggleDate = shortDate(ec.struggleFirstAt);
    const firstRecDate = shortDate(ec.postStruggleFirstRecoveryAt);
    const kintsugiStory = verified
      ? `Kintsugi origin: ${originLabel} (peak ${ec.struggleMissPeak} misses${struggleDate ? `, ${struggleDate}` : ''}) · Recovery=${cleans} cleans (${days}d, span ${span.toFixed(1)}d${firstRecDate ? `, first ${firstRecDate}` : ''}) · Relapses=${ec.relapseCount} · FailStreak=${failStreak}`
      : 'No verified crack to gild yet: unlocks strictly after real struggle followed by clean recovery.';

    liveTiers.eclipse = t;
    rawMeta.eclipse = {
      overallPct: Math.min(100, t * 20 + Math.round(nextPct * 0.2)),
      nextTierProgressPct: nextPct,
      retentionSpanDays: span,
      formulaSummary: kintsugiStory,
      evidenceBullets: verified
        ? [
            `Recorded origin: ${originLabel} (peak ${ec.struggleMissPeak} miss${ec.struggleMissPeak === 1 ? '' : 'es'})`,
            `Post-struggle clean recalls: ${cleans} across ${days} day(s)`,
            `Active fail streak: ${failStreak} · Relapses: ${ec.relapseCount}`,
          ]
        : ['Not triggered by clean Rescue alone; requires a real prior mistake or lapse'],
    };
  }

  // =========================================================================
  // 10. RANK III · SUMI 「墨流」 (Blind Handwriting Exam ONLY, no forced gap)
  // =========================================================================
  {
    const sm = ev.sumi;
    const passes = sm.blindPassCount;
    const flawless = sm.flawlessPassCount;
    const dualPrompt = sm.meaningPassCount >= 1 && sm.kanaPassCount >= 1;
    const bestAcc = sm.bestAccuracy;
    const days = sm.distinctDayCount;
    const span = spanDaysBetween(sm.firstPassAt, sm.lastPassAt, sm.maxGapDays);

    const eff = effectiveScore(passes, sm.weightedScore);
    let t: EvolutionTier = 0;
    if (passes >= 1 && eff >= 1) t = 1;
    if (t >= 1 && ((passes >= 2 && bestAcc >= 80) || (flawless >= 1 && bestAcc >= 86))) t = 2;
    if (t >= 2 && dualPrompt && passes >= 3 && bestAcc >= 84 && (span >= 7 || days >= 3)) t = 3;
    if (t >= 3 && dualPrompt && passes >= 5 && flawless >= 2 && bestAcc >= 88 && days >= 5 && span >= 21) t = 4;
    if (t >= 4 && dualPrompt && passes >= 7 && flawless >= 3 && bestAcc >= 92 && days >= 8 && span >= 45) t = 5;

    const goals = [1, 2, 3, 5, 7];
    const nextPct = t === 5 ? 100 : ratioPct(passes, t === 0 ? 0 : goals[t - 1], goals[t]);

    liveTiers.sumi = t;
    rawMeta.sumi = {
      overallPct: Math.min(100, t * 20 + Math.round(nextPct * 0.2)),
      nextTierProgressPct: nextPct,
      retentionSpanDays: span,
      formulaSummary:
        passes > 0
          ? `Blind Passes=${passes} (M:${sm.meaningPassCount} K:${sm.kanaPassCount}) · Flawless=${flawless} · Best=${Math.round(bestAcc)}% · Span=${span.toFixed(1)}d`
          : 'Practice drills never awaken Sumi: pass Blind Kanken Exam to earn.',
      evidenceBullets:
        passes > 0
          ? [
              `Blind exam passes: ${passes} (Meaning: ${sm.meaningPassCount}, Kana: ${sm.kanaPassCount})`,
              `Flawless passes: ${flawless} · Best accuracy: ${Math.round(bestAcc)}%`,
              `Handwriting span: ${Math.round(span)} day(s) across ${days} day(s)`,
            ]
          : ['Pass Fude Dojo Blind Exam with zero stroke guides to awaken Sumi'],
    };
  }

  // =========================================================================
  // 11. RANK IV · QUASAR (Cross-Skill Transfer, no forced gap)
  // =========================================================================
  {
    const q = ev.quasar;
    const skills = q.channels.length;
    const unfamiliar = q.unfamiliarTransferCount;
    const days = q.distinctDayCount;
    const span = spanDaysBetween(q.firstCleanAt, q.lastCleanAt, q.maxGapDays);
    const kiwamiCleared = q.kiwamiCleared || ev.kiwami.passCount >= 1;

    let t: EvolutionTier = 0;
    if (skills >= 2) t = 1;
    if (t >= 1 && skills >= 3 && unfamiliar >= 1) t = 2;
    if (t >= 2 && skills >= 4 && unfamiliar >= 3 && (span >= 7 || days >= 3)) t = 3;
    if (t >= 3 && skills >= 5 && unfamiliar >= 6 && days >= 5 && span >= 28 && entropyH <= 1.35) t = 4;
    if (
      t >= 4 &&
      (skills >= 6 || (skills >= 5 && kiwamiCleared)) &&
      unfamiliar >= 10 &&
      days >= 8 &&
      span >= 60 &&
      entropyH <= 1.15
    ) {
      t = 5;
    }

    const skillGoals = [2, 3, 4, 5, 6];
    const nextPct =
      t === 5 ? 100 : ratioPct(skills, t === 0 ? 0 : skillGoals[t - 1], skillGoals[t]);

    liveTiers.quasar = t;
    rawMeta.quasar = {
      overallPct: Math.min(100, t * 20 + Math.round(nextPct * 0.2)),
      nextTierProgressPct: nextPct,
      retentionSpanDays: span,
      formulaSummary: `Skills=${skills}/7 · Unfamiliar Transfers=${unfamiliar} · H=${entropyH.toFixed(2)}b · Span=${span.toFixed(1)}d`,
      evidenceBullets: [
        `Active skill channels: ${skills}/7 (${q.channels.length > 0 ? q.channels.join(', ') : 'none yet'})`,
        `Unfamiliar transfer clears: ${unfamiliar}`,
        `Transfer span: ${Math.round(span)} day(s) across ${days} day(s)`,
      ],
    };
  }

  // =========================================================================
  // 12. RANK IV · SINGULARITY (Observed Spaced Retention Gaps ONLY)
  // =========================================================================
  {
    const sg = ev.singularity;
    const totalDelayed = sg.d1Count + sg.d7Count + sg.d30Count + sg.d90Count + sg.d180Count + sg.d365Count;
    const d7Reached = sg.d7Count + sg.d30Count + sg.d90Count + sg.d180Count + sg.d365Count;
    const d30Reached = sg.d30Count + sg.d90Count + sg.d180Count + sg.d365Count;
    const d90Reached = sg.d90Count + sg.d180Count + sg.d365Count;
    const d180Reached = sg.d180Count + sg.d365Count;
    const span = spanDaysBetween(sg.firstDelayedAt, sg.lastDelayedAt, sg.maxObservedGapDays);

    let t: EvolutionTier = 0;
    if (totalDelayed >= 1) t = 1;
    if (t >= 1 && d7Reached >= 1 && totalDelayed >= 2) t = 2;
    if (t >= 2 && d30Reached >= 1 && totalDelayed >= 3) t = 3;
    if (t >= 3 && d90Reached >= 1 && totalDelayed >= 5) t = 4;
    if (
      t >= 4 &&
      span >= 365 &&
      (sg.d365Count >= 1 || (d180Reached >= 1 && d90Reached >= 2)) &&
      !viterbi.lapseDetected
    ) {
      t = 5;
    }

    const totalGoals = [1, 2, 3, 5, 6];
    const nextPct =
      t === 5 ? 100 : ratioPct(totalDelayed, t === 0 ? 0 : totalGoals[t - 1], totalGoals[t]);

    liveTiers.singularity = t;
    rawMeta.singularity = {
      overallPct: Math.min(100, t * 20 + Math.round(nextPct * 0.2)),
      nextTierProgressPct: nextPct,
      retentionSpanDays: span,
      formulaSummary: `Delayed=${totalDelayed} (7d+:${d7Reached} 30d+:${d30Reached} 90d+:${d90Reached} 180d+:${d180Reached} 365d:${sg.d365Count}) · MaxGap=${sg.maxObservedGapDays.toFixed(1)}d`,
      evidenceBullets:
        totalDelayed > 0
          ? [
              `Observed delayed recalls: ${totalDelayed} total`,
              `Longest verified gap: ${sg.maxObservedGapDays.toFixed(1)} day(s)`,
              `7d+: ${d7Reached} · 30d+: ${d30Reached} · 90d+: ${d90Reached} · 180d+: ${d180Reached}`,
            ]
          : ['Requires an actual clean recall at least 18 hours after a prior test'],
    };
  }

  // =========================================================================
  // 13. RANK IV · KOTODAMA 「言霊」 (Genuine JP-Only Comprehension ONLY)
  // =========================================================================
  {
    const kt = ev.kotodama;
    const clueCleans = kt.clueCleanCount;
    const sentenceCleans = kt.sentenceCleanCount;
    const nuanceCleans = kt.nuanceCleanCount;
    const contexts = kt.contextIds.length;
    const days = kt.distinctDayCount;
    const allReadingsProved =
      kt.canonicalReadingsProved || (canonicalProved >= commonReadingTarget && knownKanaSet.size > 0);
    const span = spanDaysBetween(kt.firstCleanAt, kt.lastCleanAt, kt.maxGapDays);

    const eff = effectiveScore(kt.jpOnlyCleanCount, kt.weightedScore);
    let t: EvolutionTier = 0;
    if ((clueCleans >= 1 || sentenceCleans >= 1) && eff >= 1) t = 1;
    if (t >= 1 && (sentenceCleans >= 1 || clueCleans >= 2) && contexts >= 2 && eff >= 2) t = 2;
    if (t >= 2 && sentenceCleans >= 2 && contexts >= 3 && allReadingsProved && (span >= 7 || days >= 3)) t = 3;
    if (t >= 3 && nuanceCleans >= 2 && contexts >= 5 && days >= 5 && span >= 28) t = 4;
    if (t >= 4 && nuanceCleans >= 4 && contexts >= 8 && days >= 8 && span >= 60) t = 5;

    const goals = [1, 2, 3, 5, 8];
    const nextPct =
      t === 5 ? 100 : ratioPct(contexts, t === 0 ? 0 : goals[t - 1], goals[t]);

    liveTiers.kotodama = t;
    rawMeta.kotodama = {
      overallPct: Math.min(100, t * 20 + Math.round(nextPct * 0.2)),
      nextTierProgressPct: nextPct,
      retentionSpanDays: span,
      formulaSummary: `Clues=${clueCleans} · Sentences=${sentenceCleans} · Nuance=${nuanceCleans} · Contexts=${contexts} · ReadingsProved=${allReadingsProved ? 'YES' : 'NO'} · Span=${span.toFixed(1)}d`,
      evidenceBullets:
        clueCleans + sentenceCleans > 0
          ? [
              `Japanese-only solves: ${clueCleans} clue(s), ${sentenceCleans} sentence(s), ${nuanceCleans} nuance check(s)`,
              `Distinct JP-only contexts: ${contexts}`,
              `Common readings proved: ${allReadingsProved ? 'Yes' : 'Not yet'}`,
            ]
          : ['Bare kana reading alone does not count; answer Japanese-only clues or sentences'],
    };
  }

  // =========================================================================
  // 14. RANK V · CELESTIAL · 極 (6-Pillar Synthesis; Eclipse NEVER mandatory)
  // =========================================================================
  {
    const meaning = liveTiers.starlight;
    const reading = liveTiers.tsukiyomi;
    const context = liveTiers.sakura;
    const production = Math.max(liveTiers.mercury, liveTiers.sumi);
    const comprehension = Math.max(liveTiers.kotodama, liveTiers.hibiki);
    const transfer = liveTiers.quasar;
    const retention = liveTiers.singularity;
    const overallSpan = spanDaysBetween(ev.firstVerifiedCleanAt, ev.lastVerifiedCleanAt);

    const areasT1 = [meaning, reading, context, production, comprehension, Math.max(transfer, retention)];
    const areasT4 = [meaning, reading, context, production, comprehension, Math.min(transfer, retention)];

    const kiwamiScore = Math.max(
      ev.kiwami.bestScore,
      p?.mode3BestScore ?? 0,
      ev.kiwami.mastered || p?.mastered ? 85 : 0
    );
    const kiwamiCleared75 = kiwamiScore >= 75 || ev.kiwami.mastered || Boolean(p?.mastered);

    const countAtLeast = (arr: number[], min: number) => arr.filter((v) => v >= min).length;
    const allAtLeast = (arr: number[], min: number) => arr.every((v) => v >= min);

    let t: EvolutionTier = 0;
    if (kiwamiCleared75 && countAtLeast(areasT1, 1) >= 3) t = 1;
    if (
      t >= 1 &&
      kiwamiScore >= 84 &&
      meaning >= 2 &&
      reading >= 2 &&
      context >= 2 &&
      countAtLeast(areasT1, 2) >= 4 &&
      transfer >= 2
    ) {
      t = 2;
    }
    if (
      t >= 2 &&
      kiwamiScore >= 88 &&
      countAtLeast(areasT1, 2) >= 5 &&
      countAtLeast(areasT1, 3) >= 3 &&
      retention >= 2
    ) {
      t = 3;
    }
    if (
      t >= 3 &&
      kiwamiScore >= 92 &&
      allAtLeast(areasT4, 3) &&
      retention >= 3 &&
      overallSpan >= 45 &&
      qStar >= 4
    ) {
      t = 4;
    }
    if (
      t >= 4 &&
      kiwamiScore >= 95 &&
      allAtLeast(areasT4, 4) &&
      countAtLeast(areasT4, 5) >= 3 &&
      retention >= 4 &&
      overallSpan >= 120 &&
      qStar >= 5 &&
      entropyH <= 1.2
    ) {
      t = 5;
    }

    const nextPct =
      t === 5
        ? 100
        : t === 0
          ? Math.round((countAtLeast(areasT1, 1) / 3) * 60 + (kiwamiCleared75 ? 40 : 0))
          : t === 1
            ? Math.round((countAtLeast(areasT1, 2) / 4) * 70 + ratioPct(kiwamiScore, 75, 84) * 0.3)
            : t === 2
              ? Math.round((countAtLeast(areasT1, 3) / 3) * 70 + ratioPct(kiwamiScore, 84, 88) * 0.3)
              : t === 3
                ? Math.round((countAtLeast(areasT4, 3) / 6) * 70 + ratioPct(kiwamiScore, 88, 92) * 0.3)
                : Math.round((countAtLeast(areasT4, 5) / 3) * 70 + ratioPct(kiwamiScore, 92, 95) * 0.3);

    liveTiers.celestial = t;
    rawMeta.celestial = {
      overallPct: Math.min(100, t * 20 + Math.round(nextPct * 0.2)),
      nextTierProgressPct: nextPct,
      retentionSpanDays: overallSpan,
      formulaSummary: `Kiwami=${Math.round(kiwamiScore)} · Span=${overallSpan.toFixed(1)}d · Pillars M:${meaning} R:${reading} C:${context} P:${production} Comp:${comprehension} T:${transfer} Ret:${retention}`,
      evidenceBullets: [
        `Kiwami best score: ${Math.round(kiwamiScore)}%`,
        `Pillars: Meaning T${meaning}, Reading T${reading}, Context T${context}, Production T${production}, Comprehension T${comprehension}`,
        `Transfer T${transfer} · Retention T${retention} · Overall span ${Math.round(overallSpan)}d (Eclipse not required)`,
      ],
    };
  }

  // Merge liveTier with monotonic peakTiers & legacyPreservedTiers, compute readiness.
  const tiers = createEmptyTierMap();
  const details = {} as Record<EssenceId, Aura3MetricEvaluation>;
  const rustyAuraIds: EssenceId[] = [];
  let readinessSum = 0;
  let earnedCount = 0;

  for (const id of CONDENSED_ESSENCE_ORDER) {
    const liveTier = liveTiers[id];
    const peakTier = ev.peakTiers[id] ?? 0;
    // P.S. #6: Never grandfather old inflated Aura 2.0 / Mode 2 tiers into earnedTier.
    const earnedTier = Math.max(liveTier, peakTier) as EvolutionTier;
    const isHistoricalPreserved = false;

    const readinessPct = resolveAuraReadinessPct(id, p, nowMs, fallbackR);
    const readinessState = readinessStateFor(earnedTier, readinessPct);
    const liveReadinessTier = liveReadinessTierFor(earnedTier, readinessPct);

    tiers[id] = earnedTier;
    if (earnedTier > 0) {
      earnedCount += 1;
      readinessSum += readinessPct;
      if (readinessState === 'rusty') rustyAuraIds.push(id);
    }

    const meta = rawMeta[id];
    const nextReq = nextMilestoneText(
      id,
      earnedTier,
      `Sovereign ${CONDENSED_ESSENCES[id].name} Apex Reached`
    );
    const tierEarnedAt = ev.peakEarnedAt?.[id] || undefined;
    const tierHistory = ev.tierHistory?.[id];

    details[id] = {
      id,
      rank: CONDENSED_ESSENCES[id].rank,
      tier: earnedTier,
      earnedTier,
      liveTier,
      liveReadinessTier,
      readinessState,
      readinessPct,
      isHistoricalPreserved,
      retentionSpanDays: Number(meta.retentionSpanDays.toFixed(1)),
      overallPct: Math.max(meta.overallPct, earnedTier * 20),
      nextTierProgressPct: earnedTier >= 5 ? 100 : meta.nextTierProgressPct,
      formulaSummary: meta.formulaSummary,
      nextRequirement: nextReq,
      plainNextMilestone:
        earnedTier >= 5
          ? `One-year pinnacle reached for ${CONDENSED_ESSENCES[id].name}. Periodic reviews keep recall sharp.`
          : `To reach T${earnedTier + 1}: ${nextReq}.`,
      evidenceBullets: meta.evidenceBullets,
      tierEarnedAt,
      tierHistory,
    };
  }

  const overallReadinessPct = earnedCount > 0 ? Math.round(readinessSum / earnedCount) : 0;
  const overallReadinessState: Aura3ReadinessState =
    earnedCount === 0
      ? 'unearned'
      : overallReadinessPct >= 80
        ? 'sharp'
        : overallReadinessPct >= 55
          ? 'fading'
          : 'rusty';

  // Compute prestige score, rank coverage, dominant aura & coaching action.
  let prestigeScore = 0;
  let highestRank: AuraPrestigeRank | 0 = 0;
  let activeAuraCount = 0;
  const activeRankSet = new Set<AuraPrestigeRank>();

  for (const id of CONDENSED_ESSENCE_ORDER) {
    const lvl = tiers[id];
    if (lvl > 0) {
      activeAuraCount += 1;
      const r = CONDENSED_ESSENCES[id].rank;
      activeRankSet.add(r);
      if (r > highestRank) highestRank = r;
      prestigeScore += lvl * AURA3_CLASS_SPECS[id].prestigeWeightPerTier;
    }
  }

  const dom = resolveDominantStackColors(tiers);

  let recommendedAction = 'Begin with Mode 1 Meaning Challenge to ignite Rank I Starlight.';
  if (rustyAuraIds.length > 0) {
    const first = CONDENSED_ESSENCES[rustyAuraIds[0]].name;
    recommendedAction = `${first} recall readiness has grown rusty (${overallReadinessPct}% overall). One clean spaced review restores sharpness.`;
  } else if (viterbi.lapseDetected) {
    recommendedAction =
      'Viterbi detected a memory lapse. Run Specialized Rescue to repair it and advance Rank III Eclipse.';
  } else if (ev.eclipse.verifiedStruggleOrigin && ev.eclipse.activeFailStreak > 0) {
    recommendedAction =
      'Active fail streak detected on a struggling kanji. Clear a clean review to restart Kintsugi recovery.';
  } else if (qStar === 0 && activeAuraCount === 0) {
    recommendedAction = 'Empty Vessel (S0). Complete your first clean Mode 1, Listening, or Rescue encounter.';
  } else if (tiers.hibiki === 0 && tiers.tsukiyomi >= 1) {
    recommendedAction =
      'Readings are underway. Complete a listening-first Hibiki session with audio on to awaken Rank II Hibiki.';
  } else if (tiers.tsukiyomi === 0 && tiers.starlight >= 1) {
    recommendedAction =
      'English meaning proved. Switch to Hiragana Track to awaken Rank II Tsukiyomi.';
  } else if (tiers.mercury === 0 && tiers.starlight >= 2) {
    recommendedAction =
      'Solid recognition. Enter the Golden Active Recall Forge to unlock Rank III Mercury.';
  } else if (tiers.celestial === 0 && tiers.singularity >= 2 && tiers.quasar >= 2) {
    recommendedAction =
      'Cross-skill retention confirmed. Challenge Mode 3 Kiwami to unlock Rank V Celestial.';
  } else if (tiers.celestial >= 5) {
    recommendedAction =
      'Celestial Apex achieved. Periodic spaced reviews keep all 14 Auras sharp.';
  }

  return {
    char: params.char,
    tiers,
    details,
    viterbi,
    prestigeScore,
    highestRank,
    activeAuraCount,
    activeRankCount: activeRankSet.size,
    dominantAuraId: dom.dominantId,
    overallReadinessPct,
    overallReadinessState,
    rustyAuraIds,
    recommendedAction,
  };
}

export const evaluateKanjiAura2 = evaluateKanjiAura3;

export interface Aura2UpgradeEvent {
  headline: string;
  detail: string;
  accentHex: string;
  secondaryHex: string;
  auraId?: EssenceId;
  newTier?: EvolutionTier;
  isRare: boolean;
}

export type Aura3UpgradeEvent = Aura2UpgradeEvent;

const AURA2_TUNING_KEY = 'kurogane_aura_prototype_v4';
const AURA2_TUNING_REV_KEY = 'kurogane_aura_prototype_rev_v1';

/** Loads persisted Aura visual tuning (auto-adopting newly baked default revisions). */
export function loadAura2CardTuning(): PrototypeCardTuning {
  const base: PrototypeCardTuning = {
    ...DEFAULT_PROTOTYPE_TUNING,
    ...(BAKED_AURA2_CARD_TUNING ?? {}),
  };
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return base;
    }
    const savedRev = Number(window.localStorage.getItem(AURA2_TUNING_REV_KEY) ?? '0') || 0;
    if (BAKED_AURA2_CARD_TUNING && UI_STYLE_DEFAULTS_REVISION > savedRev) {
      window.localStorage.setItem(AURA2_TUNING_REV_KEY, String(UI_STYLE_DEFAULTS_REVISION));
      window.localStorage.setItem(AURA2_TUNING_KEY, JSON.stringify(base));
      return base;
    }
    const raw = window.localStorage.getItem(AURA2_TUNING_KEY);
    if (!raw) return base;
    return { ...base, ...(JSON.parse(raw) as Partial<PrototypeCardTuning>) };
  } catch {
    return base;
  }
}

export function syncAura2TuningRevisionAfterBake(revision: number): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(AURA2_TUNING_REV_KEY, String(revision));
    }
  } catch {
    // ignore
  }
}

/** Primary Live App Entrypoint (Aura 3.0). */
export function evaluateLiveKanjiAura3(
  char: string,
  progress?: KanjiProgress,
  nowMs: number = Date.now()
): Aura3KanjiEvaluation {
  const hasRealLog = Boolean(progress?.viterbiHistory && progress.viterbiHistory.length > 0);
  return evaluateKanjiAura3({
    char,
    progress,
    observations: hasRealLog ? progress!.viterbiHistory : undefined,
    nowMs,
  });
}

export const evaluateLiveKanjiAura2 = evaluateLiveKanjiAura3;

/** Detects newly unlocked Auras, tier-ups, or Viterbi state promotions between rounds. */
export function detectAura2Upgrade(
  prev: Aura3KanjiEvaluation,
  next: Aura3KanjiEvaluation
): Aura2UpgradeEvent | null {
  let bestAura: EssenceId | null = null;
  let bestRank = 0;
  let bestTier: EvolutionTier = 0;

  for (const id of CONDENSED_ESSENCE_ORDER) {
    const oldT = prev.tiers[id];
    const newT = next.tiers[id];
    if (newT > oldT) {
      const rank = CONDENSED_ESSENCES[id].rank;
      if (rank > bestRank || (rank === bestRank && newT > bestTier)) {
        bestAura = id;
        bestRank = rank;
        bestTier = newT;
      }
    }
  }

  if (bestAura) {
    const def = CONDENSED_ESSENCES[bestAura];
    const wasNew = prev.tiers[bestAura] === 0;
    return {
      headline: wasNew
        ? `${def.name} Awakened · T${bestTier}`
        : `${def.name} Evolved to T${bestTier}`,
      detail: `${def.signatureFxName} · Viterbi S${next.viterbi.currentState} · Prestige ${next.prestigeScore}`,
      accentHex: def.primaryHex,
      secondaryHex: def.secondaryHex,
      auraId: bestAura,
      newTier: bestTier,
      isRare: bestRank >= 3 || bestTier >= 4,
    };
  }

  if (
    next.viterbi.currentState > prev.viterbi.currentState &&
    next.viterbi.currentState >= 2 &&
    !next.viterbi.lapseDetected &&
    next.activeAuraCount > 0
  ) {
    const s = next.viterbi.currentState;
    return {
      headline: `Viterbi Cognitive Ascension to S${s}`,
      detail: `Posterior E[S]=${next.viterbi.expectedMastery.toFixed(2)} · FSRS Stability ${next.viterbi.coupledFsrsStabilityDays.toFixed(1)}d`,
      accentHex: s >= 5 ? '#fbbf24' : s >= 4 ? '#a855f7' : '#38bdf8',
      secondaryHex: '#ffffff',
      isRare: s >= 4,
    };
  }

  return null;
}

export const detectAura3Upgrade = detectAura2Upgrade;

export interface BatchAura2BenchmarkSummary {
  totalKanjiEvaluated: number;
  elapsedMs: number;
  avgMicrosPerKanji: number;
  stateDistribution: [number, number, number, number, number, number];
  totalPrestigeScore: number;
  celestialCount: number;
  mercuryCount: number;
  eclipseCount: number;
  hibikiCount: number;
}

export function computeBatchAura2Summary(
  progressMap: Record<string, KanjiProgress>,
  nowMs: number = Date.now()
): BatchAura2BenchmarkSummary {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const dist: [number, number, number, number, number, number] = [0, 0, 0, 0, 0, 0];
  let totalPrestigeScore = 0;
  let celestialCount = 0;
  let mercuryCount = 0;
  let eclipseCount = 0;
  let hibikiCount = 0;

  const keys = Object.keys(progressMap);
  for (let i = 0; i < keys.length; i += 1) {
    const ch = keys[i];
    const evalRes = evaluateKanjiAura3({ char: ch, progress: progressMap[ch], nowMs });
    dist[evalRes.viterbi.currentState] += 1;
    totalPrestigeScore += evalRes.prestigeScore;
    if (evalRes.tiers.celestial > 0) celestialCount += 1;
    if (evalRes.tiers.mercury > 0) mercuryCount += 1;
    if (evalRes.tiers.eclipse > 0) eclipseCount += 1;
    if (evalRes.tiers.hibiki > 0) hibikiCount += 1;
  }

  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const elapsedMs = Number(Math.max(0.01, t1 - t0).toFixed(2));
  const avgMicrosPerKanji =
    keys.length > 0 ? Number(((elapsedMs * 1000) / keys.length).toFixed(2)) : 0;

  return {
    totalKanjiEvaluated: keys.length,
    elapsedMs,
    avgMicrosPerKanji,
    stateDistribution: dist,
    totalPrestigeScore,
    celestialCount,
    mercuryCount,
    eclipseCount,
    hibikiCount,
  };
}
