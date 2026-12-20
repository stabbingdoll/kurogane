import { MainframeAuraConfig } from '../types/kanji';

/**
 * =============================================================================
 * KUROGANE KANJI — CENTRALIZED MODE 2.0 / 2.5 BALANCE & ECONOMY CONFIG
 * =============================================================================
 *
 * Single source of truth for tuning progression pacing, XP gains, adaptive
 * difficulty thresholds, promotion stage gates, and Mode-2-exclusive aura grind
 * scaling. Edit numbers here directly — all live screens, XP formulas, and
 * aura evaluators read from this file.
 */
export const MODE2_BALANCE_CONFIG = {
  /** Global XP point scaling for Mode 2.0 & Mode 2.5 (lower = tighter grind). */
  globalMode2PointModifier: 0.65,

  /** Base XP awarded before modifiers on a brand-new Mode 2 sentence vs. review. */
  baseNewWordXp: 14,
  baseReviewWordXp: 6,

  /** Dampeners applied when learners rely on aids or miss choices. */
  wrongAttemptPenaltyPerMiss: 0.25, // -25% per wrong tap (floor 0.25)
  wrongAttemptFloorMultiplier: 0.25,
  romajiAidMultiplier: 0.8,
  hintAidMultiplier: 0.65,

  /** Same-day repeat decay multipliers (1st repeat, 2nd+ repeat). */
  sameDayRepeat1Multiplier: 0.5,
  sameDayRepeat2PlusMultiplier: 0.25,

  /** Bonus multiplier for clearing an Enhanced Difficulty zero-aid challenge cleanly. */
  enhancedChallengeBonusMultiplier: 1.5,

  /** Bonus XP burst granted immediately upon passing a Type-Bar Promotion Trial. */
  promotionTrialBurstXp: 25,

  /**
   * Grind scaling applied to Mode-2-exclusive aura tier thresholds (Glass,
   * Black Hole, Mirror Register, Phantom Sight, Phoenix Context, Velvet Cadence,
   * Resonance Echo, Worldweaver).
   */
  auraGrindMultiplier: 1.35,

  /**
   * When true, Mode-2-exclusive auras cap at Tier I until the kanji passes its
   * Mode 2.0 Type-Bar Promotion Trials (Stage 1 -> Tier II, ..., Stage 4+ -> Tier V).
   */
  requireTypeBarForAuraTiers: true,

  /**
   * Exact stage XP caps for Mode 2 Mastery Stages 0->1, 1->2, 2->3, 3->4, 4->5.
   * Kanji NEVER auto-level from XP alone; hitting the cap unlocks the Type-Bar Trial.
   */
  promotionXpCaps: [75, 165, 290, 460, 680] as [number, number, number, number, number],

  /**
   * Minimum total clean Mode 2 solves required alongside the XP cap to unlock
   * each Promotion Trial (Stages 1..5).
   */
  promotionMinCleanReps: [3, 7, 12, 18, 25] as [number, number, number, number, number],

  /**
   * Target distinct heroine words practiced before each Promotion Trial (Stages 1..5).
   * Automatically clamped to the actual number of available heroine words containing
   * a given kanji (min 1) so rare kanji can never be soft-locked.
   */
  promotionRequiredWords: [1, 2, 3, 4, 5] as [number, number, number, number, number],

  /** Silent Adaptive Smart Indexing thresholds (Mode 2.0 & Mode 2.5). */
  adaptiveThresholds: {
    fastResponseMs: 3500,
    enhancedMaxAvgMs: 4200,
    moderateResponseMs: 7000,
    slowResponseMs: 9500,
    verySlowResponseMs: 12000,
    enhancedMinAttempts: 3,
    enhancedMinMastery: 82,
    enhancedMinAccuracy: 88,
    enhancedMinStreak: 3,
    enhancedMaxHintRate: 15,
    steadyMinAttempts: 2,
    steadyMinAccuracy: 80,
    struggleScoreThreshold: 50,
    struggleConsecutiveFails: 2,
    strugglePostHintFails: 2,
  },
} as const;

/**
 * Mainframe aura & progression config derived directly from MODE2_BALANCE_CONFIG.
 * Kept read-only and centralized until the future Aura revamp.
 */
export const MAINFRAME_AURA_CONFIG: MainframeAuraConfig = {
  version: 1,
  globalMode2PointModifier: MODE2_BALANCE_CONFIG.globalMode2PointModifier,
  auraGrindMultiplier: MODE2_BALANCE_CONFIG.auraGrindMultiplier,
  requireTypeBarForAuraTiers: MODE2_BALANCE_CONFIG.requireTypeBarForAuraTiers,
  promotionXpCaps: [...MODE2_BALANCE_CONFIG.promotionXpCaps],
  promotionMinCleanReps: [...MODE2_BALANCE_CONFIG.promotionMinCleanReps],
  promotionRequiredWords: [...MODE2_BALANCE_CONFIG.promotionRequiredWords],
  overrides: {},
  customAuras: [],
  updatedAt: 0,
};
