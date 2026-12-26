import {
  ActiveAura,
  AuraFusion,
  AuraTier,
  AuraType,
  CustomAuraDefinition,
  KanjiAuraProfile,
  KanjiProgress,
  MainframeAuraConfig,
} from '../types/kanji';
import { getActiveAuraConfig } from './auraConfig';
import { getMode1Average, getMode2Average, isKanjiStruggling } from './scoring';

export const TIER_NAMES: Record<AuraTier, string> = {
  1: 'Flicker',
  2: 'Kindled',
  3: 'Resonant',
  4: 'Radiant',
  5: 'Apex',
};

export const GLASS_STAGE_NAMES: Record<AuraTier, string> = {
  1: 'Frosted Pane',
  2: 'Cut Crystal',
  3: 'Stained Vitrail',
  4: 'Dichroic Prism',
  5: 'Cathedral Kaleidoscope',
};

export const BLACK_HOLE_STAGE_NAMES: Record<AuraTier, string> = {
  1: 'Gravity Well',
  2: 'Accretion Arc',
  3: 'Singularity Core',
  4: 'Twin-Jet Quasar',
  5: 'Sovereign Singularity',
};

export const TIER_ROMAN: Record<AuraTier, string> = {
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
  5: 'V',
};

export interface AuraVisualMeta {
  type: AuraType;
  label: string;
  jpLabel: string;
  shortLabel: string;
  symbol: string;
  accentHex: string;
  secondaryHex: string;
  tagline: string;
  requirementSummary: string;
  mode2Exclusive: boolean;
  customTierNames?: Record<AuraTier, string>;
}

export const AURA_META: Record<AuraType, AuraVisualMeta> = {
  sparkle: {
    type: 'sparkle',
    label: 'Starlight Sparkle',
    jpLabel: '星屑光',
    shortLabel: 'Sparkle',
    symbol: '✦',
    accentHex: '#9ad8ff',
    secondaryHex: '#e0f2fe',
    tagline: 'Effortless palm-of-hand mastery',
    requirementSummary: 'High Mode 1 accuracy (≥86%) with clean streaks and minimal misses.',
    mode2Exclusive: false,
  },
  crystal: {
    type: 'crystal',
    label: 'Crystalline Growth',
    jpLabel: '結晶育',
    shortLabel: 'Crystal',
    symbol: '◆',
    accentHex: '#b794f4',
    secondaryHex: '#d8b4fe',
    tagline: 'Slow, steady crystallization through practice',
    requirementSummary: 'Consistent steady improvement across repeated sessions.',
    mode2Exclusive: false,
  },
  flame: {
    type: 'flame',
    label: 'Ascendant Flame',
    jpLabel: '昇華炎',
    shortLabel: 'Ascendant',
    symbol: '炎',
    accentHex: '#f97316',
    secondaryHex: '#fbbf24',
    tagline: 'Past struggle forged into enduring strength',
    requirementSummary: 'Overcome repeated past misses and rebuild a clean winning streak.',
    mode2Exclusive: false,
  },
  tempered: {
    type: 'tempered',
    label: 'Tempered Gold',
    jpLabel: '金継鍛',
    shortLabel: 'Tempered',
    symbol: '鍛',
    accentHex: '#eab308',
    secondaryHex: '#fde047',
    tagline: 'Redeemed in the Specialized Lesson',
    requirementSummary: 'Rescue a struggling kanji in the timed Specialized Lesson sprint.',
    mode2Exclusive: false,
  },
  reflex: {
    type: 'reflex',
    label: 'Arc Reflex',
    jpLabel: '電光反射',
    shortLabel: 'Reflex',
    symbol: '⚡',
    accentHex: '#2dd4bf',
    secondaryHex: '#99f6e4',
    tagline: 'Split-second recognition instinct',
    requirementSummary: 'Nail rapid zero-hint snap answers under 2.6 seconds.',
    mode2Exclusive: false,
  },
  blossom: {
    type: 'blossom',
    label: 'Ink Blossom',
    jpLabel: '墨桜',
    shortLabel: 'Blossom',
    symbol: '桜',
    accentHex: '#f472b6',
    secondaryHex: '#fbcfe8',
    tagline: 'Natural fluency in full Japanese sentences',
    requirementSummary: 'Solve full Japanese sentences featuring this kanji.',
    mode2Exclusive: false,
  },
  eclipse: {
    type: 'eclipse',
    label: 'Obsidian Eclipse',
    jpLabel: '黒曜蝕',
    shortLabel: 'Eclipse',
    symbol: '月',
    accentHex: '#818cf8',
    secondaryHex: '#c7d2fe',
    tagline: 'Pure zero-hint, zero-romaji clarity',
    requirementSummary: 'Stack clean solves without hints or romaji assistance.',
    mode2Exclusive: false,
  },
  kiwami: {
    type: 'kiwami',
    label: 'Kiwami Crown',
    jpLabel: '極冠',
    shortLabel: 'Kiwami',
    symbol: '極',
    accentHex: '#d9a441',
    secondaryHex: '#fef08a',
    tagline: 'Sealed via Mode 3 Kiwami Mastery',
    requirementSummary: 'Pass the 3-phase Mode 3 Kiwami Mastery Trial.',
    mode2Exclusive: false,
  },
  scribe: {
    type: 'scribe',
    label: "Scribe's Gilt",
    jpLabel: '金筆録',
    shortLabel: 'Scribe',
    symbol: '筆',
    accentHex: '#f5d076',
    secondaryHex: '#fef3c7',
    tagline: 'Active Japanese recall forged in gold ink',
    requirementSummary: 'Type readings and vocabulary words in the Golden Active Recall Forge.',
    mode2Exclusive: false,
  },

  // =========================================================================
  // 8 MODE 2 & MODE 2.5 EXCLUSIVE LIVING KANJI AURAS
  // =========================================================================
  glass: {
    type: 'glass',
    label: 'Glass Aura',
    jpLabel: '硝子光',
    shortLabel: 'Glass',
    symbol: '❖',
    accentHex: '#7dd3fc',
    secondaryHex: '#f5d0fe',
    tagline: 'Refractive glasscraft evolving with distinct words mastered',
    requirementSummary:
      'Mode 2 Exclusive · Acquaint and master distinct vocabulary words containing this kanji (5 unique glasscraft evolutions).',
    mode2Exclusive: true,
    customTierNames: GLASS_STAGE_NAMES,
  },
  black_hole: {
    type: 'black_hole',
    label: 'Black Hole Aura',
    jpLabel: '事象地平',
    shortLabel: 'Singularity',
    symbol: '◉',
    accentHex: '#c084fc',
    secondaryHex: '#fbbf24',
    tagline: 'Gravitational singularity forged across multiple bishoujo',
    requirementSummary:
      'Mode 2 Exclusive · Practice and improve this kanji across 2 or all 3 bishoujo worlds (Shiori, Kuroha, Hina).',
    mode2Exclusive: true,
    customTierNames: BLACK_HOLE_STAGE_NAMES,
  },
  mirror_register: {
    type: 'mirror_register',
    label: 'Mirror Register',
    jpLabel: '二面鏡',
    shortLabel: 'Mirror',
    symbol: '◑',
    accentHex: '#93c5fd',
    secondaryHex: '#e2e8f0',
    tagline: 'Effortless command of Casual slang and Polite Keigo',
    requirementSummary:
      'Mode 2 Exclusive · Solve this kanji cleanly in both Casual/Social and Polite registers.',
    mode2Exclusive: true,
  },
  phantom_sight: {
    type: 'phantom_sight',
    label: 'Phantom Sight',
    jpLabel: '心眼',
    shortLabel: 'Phantom',
    symbol: '◎',
    accentHex: '#34d399',
    secondaryHex: '#a7f3d0',
    tagline: 'Unassisted intuition on brand-new Mode 2 words',
    requirementSummary:
      'Mode 2 Exclusive · Solve brand-new vocabulary words with zero hints and zero wrong taps on first encounter.',
    mode2Exclusive: true,
  },
  phoenix_context: {
    type: 'phoenix_context',
    label: 'Phoenix Context',
    jpLabel: '蘇生文',
    shortLabel: 'Phoenix',
    symbol: '朱',
    accentHex: '#fb7185',
    secondaryHex: '#fed7aa',
    tagline: 'Sentence redemption rising cleanly after a past miss',
    requirementSummary:
      'Mode 2 Exclusive · Fail a Mode 2 word, study it, then return to solve it cleanly without hints.',
    mode2Exclusive: true,
  },
  velvet_cadence: {
    type: 'velvet_cadence',
    label: 'Velvet Cadence',
    jpLabel: '韻律',
    shortLabel: 'Cadence',
    symbol: '♪',
    accentHex: '#e879f9',
    secondaryHex: '#f5d0fe',
    tagline: 'Fluid natural reading pace inside full sentences',
    requirementSummary:
      'Mode 2 Exclusive · Solve Mode 2 sentence cards for this kanji swiftly (≤ 4.5s) with zero errors.',
    mode2Exclusive: true,
  },
  resonance_echo: {
    type: 'resonance_echo',
    label: 'Resonance Echo',
    jpLabel: '反響',
    shortLabel: 'Echo',
    symbol: '◌',
    accentHex: '#22d3ee',
    secondaryHex: '#fef08a',
    tagline: 'Mode 2.5 reverse-sentence synthesis mastery',
    requirementSummary:
      'Mode 2.5 Exclusive · Pair this standalone kanji back to its earned sentence with zero misses in Mode 2.5.',
    mode2Exclusive: true,
  },
  worldweaver: {
    type: 'worldweaver',
    label: 'Worldweaver',
    jpLabel: '万華語',
    shortLabel: 'Weaver',
    symbol: '網',
    accentHex: '#fbbf24',
    secondaryHex: '#fde68a',
    tagline: 'Kanji woven across diverse everyday life pillars',
    requirementSummary:
      'Mode 2 Exclusive · Master words with this kanji across 2+ distinct thematic pillars (Tea, Shrines, Transit, STEM, etc.).',
    mode2Exclusive: true,
  },
};

export const CORE_AURA_TYPES: AuraType[] = [
  'sparkle',
  'crystal',
  'flame',
  'tempered',
  'reflex',
  'blossom',
  'eclipse',
  'kiwami',
  'scribe',
];

export const MODE2_EXCLUSIVE_AURA_TYPES: AuraType[] = [
  'glass',
  'black_hole',
  'mirror_register',
  'phantom_sight',
  'phoenix_context',
  'velvet_cadence',
  'resonance_echo',
  'worldweaver',
];

export const ALL_AURA_TYPES: AuraType[] = [...CORE_AURA_TYPES, ...MODE2_EXCLUSIVE_AURA_TYPES];

function clampTier(raw: number): AuraTier {
  if (raw >= 5) return 5;
  if (raw <= 1) return 1;
  return raw as AuraTier;
}

/** Returns live visual & descriptive metadata for any built-in aura merged with Aura Creator overrides. */
export function getEffectiveAuraMeta(
  type: AuraType,
  config?: MainframeAuraConfig
): AuraVisualMeta {
  const base = AURA_META[type];
  const cfg = config ?? getActiveAuraConfig();
  const ov = cfg.overrides[type];
  if (!ov) return base;
  return {
    ...base,
    label: ov.label || base.label,
    jpLabel: ov.jpLabel || base.jpLabel,
    shortLabel: ov.shortLabel || base.shortLabel,
    symbol: ov.symbol || base.symbol,
    accentHex: ov.accentHex || base.accentHex,
    secondaryHex: ov.secondaryHex || base.secondaryHex,
    tagline: ov.tagline || base.tagline,
    requirementSummary: ov.requirementSummary || base.requirementSummary,
  };
}

function getTierDisplayName(type: AuraType, tier: AuraTier, config?: MainframeAuraConfig): string {
  return getEffectiveAuraMeta(type, config).customTierNames?.[tier] ?? TIER_NAMES[tier];
}

function makeAura(
  type: AuraType,
  tier: AuraTier,
  reason: string,
  nextTierHint: string | null,
  progressPct: number,
  config?: MainframeAuraConfig
): ActiveAura {
  const meta = getEffectiveAuraMeta(type, config);
  return {
    type,
    tier,
    tierName: getTierDisplayName(type, tier, config),
    romanTier: TIER_ROMAN[tier],
    label: meta.label,
    shortLabel: meta.shortLabel,
    accentHex: meta.accentHex,
    secondaryHex: meta.secondaryHex,
    reason,
    nextTierHint,
    progressPct: Math.max(0, Math.min(100, Math.round(progressPct))),
  };
}

function resolveThresholdTier(
  value: number,
  baseThresholds: [number, number, number, number, number],
  scale: number,
  overrideThresholds?: [number, number, number, number, number]
): { tier: AuraTier | 0; scaled: [number, number, number, number, number] } {
  const scaled: [number, number, number, number, number] = overrideThresholds
    ? [...overrideThresholds]
    : [
        Math.max(1, Math.round(baseThresholds[0] * scale)),
        Math.max(2, Math.round(baseThresholds[1] * scale)),
        Math.max(3, Math.round(baseThresholds[2] * scale)),
        Math.max(4, Math.round(baseThresholds[3] * scale)),
        Math.max(5, Math.round(baseThresholds[4] * scale)),
      ];
  let tier: AuraTier | 0 = 0;
  for (let i = 4; i >= 0; i--) {
    if (value >= scaled[i]) {
      tier = (i + 1) as AuraTier;
      break;
    }
  }
  return { tier, scaled };
}

function applyMode2GateCap(
  type: AuraType,
  rawTier: AuraTier,
  rawHint: string | null,
  progress: KanjiProgress,
  cfg: MainframeAuraConfig
): { tier: AuraTier; nextHint: string | null; gated: boolean } {
  const ov = cfg.overrides[type];
  const gateEnabled =
    ov?.requireTypeBarGate !== undefined ? ov.requireTypeBarGate : cfg.requireTypeBarForAuraTiers;
  if (!gateEnabled) {
    return { tier: rawTier, nextHint: rawHint, gated: false };
  }
  const masteryStage = Math.max(0, Math.min(5, Math.floor(progress.mode2MasteryStage ?? 0)));
  // Stage 0 allows Tier I; passing Promotion Trial 1..4 unlocks Tiers II..V
  const maxAllowedTier = clampTier(Math.min(5, masteryStage + 1));
  if (rawTier > maxAllowedTier) {
    const nextTier = clampTier(maxAllowedTier + 1);
    return {
      tier: maxAllowedTier,
      nextHint: `Pass Mode 2 Type-Bar Promotion Trial (Stage ${masteryStage + 1}) to unlock ${getTierDisplayName(type, nextTier, cfg)} (${TIER_ROMAN[nextTier]})`,
      gated: true,
    };
  }
  return { tier: rawTier, nextHint: rawHint, gated: false };
}

export interface ActiveCustomAura {
  definition: CustomAuraDefinition;
  tier: AuraTier;
  romanTier: string;
  tierName: string;
  metricValue: number;
  nextThreshold: number | null;
  progressPct: number;
  gatedByPromotion: boolean;
}

/** Evaluates creator-authored Custom Auras from MainframeAuraConfig against a kanji's live progress. */
export function evaluateCustomAuras(
  p?: KanjiProgress,
  config?: MainframeAuraConfig
): ActiveCustomAura[] {
  if (!p) return [];
  const cfg = config ?? getActiveAuraConfig();
  if (!cfg.customAuras.length) return [];

  const stage = Math.max(0, Math.min(5, Math.floor(p.mode2MasteryStage ?? 0)));
  const results: ActiveCustomAura[] = [];

  for (const def of cfg.customAuras) {
    if (!def.enabled) continue;
    if (stage < def.minPromotionStage) continue;

    let value = 0;
    switch (def.metric) {
      case 'mode2_words':
        value = p.mode2MasteredWords?.length ?? 0;
        break;
      case 'mode2_clean':
        value = p.mode2Correct ?? 0;
        break;
      case 'mode2_heroines':
        value = p.mode2HeroinesImproved?.length ?? 0;
        break;
      case 'mode25_clean':
        value = p.mode25CleanSolves ?? 0;
        break;
      case 'no_aid_clean':
        value = p.noAidCleanCount ?? 0;
        break;
      case 'kanji_xp':
        value = p.kanjiXp ?? 0;
        break;
      case 'typed_words':
        value = p.typedWordIds?.length ?? 0;
        break;
    }

    const { tier: rawTier, scaled } = resolveThresholdTier(
      value,
      def.tierThresholds,
      1,
      def.tierThresholds
    );
    if (rawTier === 0) continue;

    let finalTier = rawTier;
    let gatedByPromotion = false;
    if (def.requireTypeBarGate && cfg.requireTypeBarForAuraTiers) {
      const maxAllowed = clampTier(Math.min(5, stage + 1));
      if (finalTier > maxAllowed) {
        finalTier = maxAllowed;
        gatedByPromotion = true;
      }
    }

    const nextThreshold: number | null = finalTier < 5 ? (scaled[finalTier as 1 | 2 | 3 | 4] ?? null) : null;
    const progressPct =
      finalTier >= 5 || nextThreshold === null
        ? 100
        : Math.min(100, Math.round((value / Math.max(1, nextThreshold)) * 100));

    results.push({
      definition: def,
      tier: finalTier,
      romanTier: TIER_ROMAN[finalTier],
      tierName: TIER_NAMES[finalTier],
      metricValue: value,
      nextThreshold,
      progressPct,
      gatedByPromotion,
    });
  }

  return results;
}

/**
 * Pure, deterministic evaluator computing all active overlapping auras (9 Core + 8 Mode-2-Exclusive = up to 17),
 * their individual intensity tiers (I..V), human-readable evolution stories,
 * and named Fusion States from a kanji's KanjiProgress record + live MainframeAuraConfig.
 */
export function evaluateKanjiAuras(
  p?: KanjiProgress,
  config?: MainframeAuraConfig
): KanjiAuraProfile {
  const cfg = config ?? getActiveAuraConfig();
  const hasForgeActivity =
    (p?.typedReadings?.length ?? 0) > 0 || (p?.typedWordIds?.length ?? 0) > 0;
  const hasMode2Activity =
    (p?.mode2Attempts ?? 0) > 0 ||
    (p?.mode2AcquaintedWords?.length ?? 0) > 0 ||
    (p?.mode2HeroinesPracticed?.length ?? 0) > 0 ||
    (p?.mode25CleanSolves ?? 0) > 0;

  if (
    !p ||
    (p.seenCount === 0 &&
      p.specializedCompletions === 0 &&
      !p.mastered &&
      !hasForgeActivity &&
      !hasMode2Activity)
  ) {
    return {
      auras: [],
      highestTier: 0,
      primaryAura: null,
      fusion: null,
      badgeTitle: '',
      badgeSymbol: '',
      isEvolved: false,
    };
  }

  const auras: ActiveAura[] = [];
  const m1Avg = getMode1Average(p);
  const m2Avg = getMode2Average(p);
  const totalExposures = p.seenCount + p.mode2Attempts + p.specializedCompletions;
  const missRate = p.seenCount > 0 ? (p.wrongCount + p.skipCount) / p.seenCount : 0;
  const recentAvg =
    p.recentScores.length > 0
      ? Math.round(p.recentScores.reduce((s, v) => s + v, 0) / p.recentScores.length)
      : m1Avg;

  // 1. STARLIGHT SPARKLE — Effortless Mastery
  if (p.correctCount >= 2 && m1Avg >= 86 && missRate <= 0.35 && p.streak >= 2) {
    let tier: AuraTier = 1;
    let nextHint: string | null = 'Reach a 3× clean streak with ≥90% avg for Kindled (II)';
    let pct = 35;

    if (p.correctCount >= 6 && p.streak >= 5 && m1Avg >= 95 && p.wrongCount <= 1) {
      tier = 5;
      nextHint = null;
      pct = 100;
    } else if (p.correctCount >= 5 && p.streak >= 4 && m1Avg >= 92) {
      tier = 4;
      nextHint = 'Reach 6 clean recalls & 5× streak at ≥95% avg for Apex (V)';
      pct = 82;
    } else if (p.correctCount >= 4 && p.streak >= 3 && m1Avg >= 90) {
      tier = 3;
      nextHint = 'Keep a 4× streak across 5 recalls for Radiant (IV)';
      pct = 66;
    } else if (p.correctCount >= 3 && p.streak >= 3 && m1Avg >= 88) {
      tier = 2;
      nextHint = 'Build to 4 flawless recalls for Resonant (III)';
      pct = 50;
    }

    auras.push(
      makeAura(
        'sparkle',
        tier,
        `Effortless recall: ${m1Avg}% avg accuracy with a ${p.streak}× clean streak`,
        nextHint,
        pct
      )
    );
  }

  // 2. CRYSTALLINE GROWTH — Steady Cultivation
  const hasMixedHistory =
    p.seenCount >= 2 &&
    p.correctCount >= 1 &&
    (p.wrongCount >= 1 || p.hintUsedCount >= 1 || (m1Avg >= 45 && m1Avg < 92));
  if (hasMixedHistory && !isKanjiStruggling(p)) {
    const cultivationPoints =
      p.correctCount * 1.4 +
      p.mode2Correct * 1.2 +
      p.specializedCompletions * 1.5 +
      (recentAvg >= m1Avg ? 1.5 : 0);

    let tier: AuraTier = 1;
    let nextHint: string | null = 'Log 3 steady recalls to crystallize into Kindled (II)';
    let pct = 28;

    if (cultivationPoints >= 14 && recentAvg >= 82) {
      tier = 5;
      nextHint = null;
      pct = 100;
    } else if (cultivationPoints >= 10 && recentAvg >= 74) {
      tier = 4;
      nextHint = 'Keep practicing steadily until recent avg hits ≥82% for Apex (V)';
      pct = 80;
    } else if (cultivationPoints >= 7) {
      tier = 3;
      nextHint = 'Add more clean recalls & sentence reviews for Radiant (IV)';
      pct = 62;
    } else if (cultivationPoints >= 4.2) {
      tier = 2;
      nextHint = 'Continue consistent practice to reach Resonant (III)';
      pct = 45;
    }

    auras.push(
      makeAura(
        'crystal',
        tier,
        `Steady crystallization across ${totalExposures} sessions (recent avg ${recentAvg}%)`,
        nextHint,
        pct
      )
    );
  }

  // 3. ASCENDANT FLAME — Struggle Turned to Strength
  const overcameStruggle =
    (p.historicalStrugglePeak >= 2 || p.wrongCount >= 2 || p.skipCount >= 2) &&
    (p.streak >= 1 || p.specializedCompletions >= 1 || (p.correctCount >= 2 && recentAvg >= 72));
  if (overcameStruggle) {
    const triumphScore =
      p.historicalStrugglePeak * 1.2 +
      p.streak * 1.6 +
      p.specializedCompletions * 2.0 +
      p.mode2Correct * 1.3 +
      (p.mastered ? 3.5 : 0) +
      (recentAvg >= 85 ? 2 : 0);

    let tier: AuraTier = 1;
    let nextHint: string | null = 'Chain 2 clean wins after past misses for Kindled (II)';
    let pct = 30;

    if (triumphScore >= 13 && (p.streak >= 3 || p.mastered)) {
      tier = 5;
      nextHint = null;
      pct = 100;
    } else if (triumphScore >= 9.5) {
      tier = 4;
      nextHint = 'Achieve a 3× comeback streak or Mode 3 mastery for Apex (V)';
      pct = 80;
    } else if (triumphScore >= 6.8) {
      tier = 3;
      nextHint = 'Keep conquering this kanji in sentences or sprints for Radiant (IV)';
      pct = 62;
    } else if (triumphScore >= 4.2) {
      tier = 2;
      nextHint = 'Build momentum with another clean recall for Resonant (III)';
      pct = 45;
    }

    const struggleCount = Math.max(p.historicalStrugglePeak, p.wrongCount + p.skipCount);
    auras.push(
      makeAura(
        'flame',
        tier,
        `Turned ${struggleCount} past struggles into strength (${p.streak}× active streak)`,
        nextHint,
        pct
      )
    );
  }

  // 4. TEMPERED GOLD — Forge-Redeemed via Specialized Lesson
  if (p.specializedCompletions >= 1) {
    const forgePower = p.specializedCompletions * 2 + (p.streak >= 2 ? 2 : 0) + (p.mastered ? 3 : 0);
    const tier = clampTier(
      forgePower >= 9 ? 5 : forgePower >= 7 ? 4 : forgePower >= 5 ? 3 : forgePower >= 3 ? 2 : 1
    );
    const nextHint =
      tier < 5
        ? `Complete more clean recalls or Specialized sprints to reach ${TIER_NAMES[clampTier(tier + 1)]} (${TIER_ROMAN[clampTier(tier + 1)]})`
        : null;
    auras.push(
      makeAura(
        'tempered',
        tier,
        `Forged in ${p.specializedCompletions} Specialized Lesson${p.specializedCompletions > 1 ? 's' : ''}`,
        nextHint,
        tier * 20
      )
    );
  }

  // 5. ARC REFLEX — Lightning Instinct
  if (p.fastSolveCount >= 1) {
    const tier = clampTier(
      p.fastSolveCount >= 8
        ? 5
        : p.fastSolveCount >= 5
          ? 4
          : p.fastSolveCount >= 3
            ? 3
            : p.fastSolveCount >= 2
              ? 2
              : 1
    );
    const nextHint =
      tier < 5
        ? `Earn faster snap-answers to evolve into ${TIER_NAMES[clampTier(tier + 1)]} (${TIER_ROMAN[clampTier(tier + 1)]})`
        : null;
    auras.push(
      makeAura(
        'reflex',
        tier,
        `Lightning instinct unlocked via ${p.fastSolveCount} rapid snap-solve${p.fastSolveCount > 1 ? 's' : ''}`,
        nextHint,
        tier * 20
      )
    );
  }

  // 6. INK BLOSSOM — Contextual Fluency (Mode 2 + Living Production & Immersion)
  const livingRoutes = p.livingRoutesCompleted ?? 0;
  const livingImmersion = p.livingImmersionReads ?? 0;
  const totalContextSolves = p.mode2Correct + livingRoutes + livingImmersion;
  if (totalContextSolves >= 1) {
    const sentenceScore =
      p.mode2Correct +
      p.solvedSentenceIds.length * 1.2 +
      livingRoutes * 1.15 +
      livingImmersion * 0.85 +
      (m2Avg >= 90 ? 1.5 : 0);
    const tier = clampTier(
      sentenceScore >= 9
        ? 5
        : sentenceScore >= 6.5
          ? 4
          : sentenceScore >= 4.5
            ? 3
            : sentenceScore >= 2.8
              ? 2
              : 1
    );
    const nextHint =
      tier < 5
        ? `Solve more Japanese sentences in Mode 2 or Living Studio for ${TIER_NAMES[clampTier(tier + 1)]} (${TIER_ROMAN[clampTier(tier + 1)]})`
        : null;
    const reasonParts: string[] = [];
    if (p.mode2Correct > 0) reasonParts.push(`${p.mode2Correct} Mode 2 (${m2Avg}% avg)`);
    if (livingRoutes > 0) reasonParts.push(`${livingRoutes} Living route${livingRoutes > 1 ? 's' : ''}`);
    if (livingImmersion > 0) reasonParts.push(`${livingImmersion} i+1 read${livingImmersion > 1 ? 's' : ''}`);
    auras.push(
      makeAura(
        'blossom',
        tier,
        `Solved ${reasonParts.join(' · ')}`,
        nextHint,
        tier * 20
      )
    );
  }

  // 7. OBSIDIAN ECLIPSE — Zero-Aid Purist
  if (p.noAidCleanCount >= 2) {
    const tier = clampTier(
      p.noAidCleanCount >= 10
        ? 5
        : p.noAidCleanCount >= 7
          ? 4
          : p.noAidCleanCount >= 5
            ? 3
            : p.noAidCleanCount >= 3
              ? 2
              : 1
    );
    const nextHint =
      tier < 5
        ? `Stack clean zero-hint, zero-romaji solves for ${TIER_NAMES[clampTier(tier + 1)]} (${TIER_ROMAN[clampTier(tier + 1)]})`
        : null;
    auras.push(
      makeAura(
        'eclipse',
        tier,
        `Pure intuition: ${p.noAidCleanCount} zero-hint, zero-romaji recalls`,
        nextHint,
        tier * 20
      )
    );
  }

  // 8. KIWAMI CROWN — True Mastery
  if (p.mastered) {
    const tier: AuraTier =
      p.mode3BestScore >= 98 || (p.mode3BestScore >= 92 && m1Avg >= 90)
        ? 5
        : p.mode3BestScore >= 92 || p.mode3Attempts >= 2
          ? 4
          : 3;
    const nextHint =
      tier < 5 ? 'Score 98+ in Mode 3 Kiwami Trial to crown Apex (V)' : null;
    auras.push(
      makeAura(
        'kiwami',
        tier,
        `Kiwami Seal 「極」 earned (best trial score ${p.mode3BestScore}/100)`,
        nextHint,
        tier * 20
      )
    );
  }

  // 9. SCRIBE'S GILT — Active Recall Forge Mastery
  const typedReadingCount = p.typedReadings?.length ?? 0;
  const typedWordCount = p.typedWordIds?.length ?? 0;
  const perfectForgeCount = p.forgePerfectEntries ?? 0;
  const forgeTriggerCount = p.forgeTriggerCount ?? 0;
  if (typedReadingCount + typedWordCount >= 1) {
    const scribeScore =
      typedReadingCount * 1.5 +
      typedWordCount * 2.3 +
      Math.min(8, perfectForgeCount) * 0.9 +
      Math.min(4, forgeTriggerCount) * 0.5;

    let tier: AuraTier = 1;
    let nextHint: string | null =
      'Type both a reading and a vocabulary word in the Golden Forge for Kindled (II)';
    let pct = 28;

    if ((typedReadingCount >= 2 && typedWordCount >= 3 && perfectForgeCount >= 4) || scribeScore >= 13.5) {
      tier = 5;
      nextHint = null;
      pct = 100;
    } else if ((typedReadingCount >= 2 && typedWordCount >= 2 && perfectForgeCount >= 2) || scribeScore >= 9.5) {
      tier = 4;
      nextHint = 'Log 3+ vocabulary words & 4+ native/exact entries for Apex (V)';
      pct = 82;
    } else if ((typedReadingCount >= 1 && typedWordCount >= 2) || scribeScore >= 6.4) {
      tier = 3;
      nextHint = 'Type 2 readings & 2 words with exact Japanese spelling for Radiant (IV)';
      pct = 62;
    } else if (
      (typedReadingCount >= 1 && typedWordCount >= 1) ||
      typedReadingCount >= 2 ||
      typedWordCount >= 2 ||
      scribeScore >= 3.8
    ) {
      tier = 2;
      nextHint = 'Discover more vocabulary compounds containing this kanji for Resonant (III)';
      pct = 44;
    }

    const parts: string[] = [];
    if (typedReadingCount > 0) parts.push(`${typedReadingCount} reading${typedReadingCount > 1 ? 's' : ''}`);
    if (typedWordCount > 0) parts.push(`${typedWordCount} word${typedWordCount > 1 ? 's' : ''}`);
    auras.push(
      makeAura(
        'scribe',
        tier,
        `Active Recall Forge: typed ${parts.join(' & ')} (${perfectForgeCount} exact/native)`,
        nextHint,
        pct
      )
    );
  }

  // =========================================================================
  // MODE 2 & MODE 2.5 EXCLUSIVE AURAS (10..17) — Grind-Rebalanced & Promotion-Gated
  // =========================================================================
  const globalGrind = Math.max(0.5, cfg.auraGrindMultiplier);
  const stageNow = Math.max(0, Math.min(5, Math.floor(p.mode2MasteryStage ?? 0)));

  const isMode2AuraAllowed = (type: AuraType): boolean => {
    const ov = cfg.overrides[type];
    if (ov?.enabled === false) return false;
    if (ov?.minPromotionStage && stageNow < ov.minPromotionStage) return false;
    return true;
  };

  // 10. GLASS AURA (硝子光) — Evolves uniquely across 5 glasscraft stages by distinct Mode 2 words acquainted & mastered
  const m2AcqWords = p.mode2AcquaintedWords?.length ?? 0;
  const m2MasteredWords = p.mode2MasteredWords?.length ?? 0;
  if (isMode2AuraAllowed('glass') && m2AcqWords >= 1) {
    const ov = cfg.overrides.glass;
    const scale = globalGrind * (ov?.grindScale ?? 1);
    const glassScore = m2MasteredWords * 2 + m2AcqWords;
    const { tier: rawTier, scaled } = resolveThresholdTier(
      glassScore,
      [1, 3, 6, 9, 13],
      scale,
      ov?.tierThresholds
    );
    const baseTier: AuraTier = rawTier === 0 ? 1 : rawTier;
    const nextTargetRaw = baseTier < 5 ? scaled[baseTier as 1 | 2 | 3 | 4] : scaled[4];
    const rawHint =
      baseTier < 5
        ? `Master more distinct words (score ${glassScore}/${nextTargetRaw}) for ${GLASS_STAGE_NAMES[clampTier(baseTier + 1)]} (${TIER_ROMAN[clampTier(baseTier + 1)]})`
        : null;
    const gated = applyMode2GateCap('glass', baseTier, rawHint, p, cfg);
    const nextTargetGated = gated.tier < 5 ? scaled[gated.tier as 1 | 2 | 3 | 4] : scaled[4];
    const pct = gated.tier >= 5 ? 100 : Math.min(99, Math.round((glassScore / Math.max(1, nextTargetGated)) * 100));

    auras.push(
      makeAura(
        'glass',
        gated.tier,
        `Mode 2 Glasscraft · ${GLASS_STAGE_NAMES[gated.tier]}: ${m2AcqWords} word${m2AcqWords > 1 ? 's' : ''} acquainted, ${m2MasteredWords} mastered`,
        gated.nextHint,
        pct,
        cfg
      )
    );
  }

  // 11. BLACK HOLE AURA (事象地平) — Cross-character practice & improvement across Shiori, Kuroha, Hina
  const heroinesPracticed = p.mode2HeroinesPracticed?.length ?? 0;
  const heroinesImproved = p.mode2HeroinesImproved?.length ?? 0;
  if (isMode2AuraAllowed('black_hole') && heroinesPracticed >= 2) {
    const ov = cfg.overrides.black_hole;
    const scale = globalGrind * (ov?.grindScale ?? 1);
    const m5WordsReq = Math.max(3, Math.round(3 * scale));
    let rawTier: AuraTier = 1;
    let rawHint: string | null = 'Improve cleanly across 2 bishoujo worlds for Accretion Arc (II)';
    let pct = 25;

    if (heroinesImproved >= 3 && m2MasteredWords >= m5WordsReq) {
      rawTier = 5;
      rawHint = null;
      pct = 100;
    } else if (
      heroinesImproved >= 3 ||
      (heroinesPracticed >= 3 && heroinesImproved >= 2 && m2MasteredWords >= Math.max(2, Math.round(2 * scale)))
    ) {
      rawTier = 4;
      rawHint = `Master ${m5WordsReq}+ words across all 3 bishoujo worlds for Sovereign Singularity (V)`;
      pct = 80;
    } else if (heroinesPracticed >= 3) {
      rawTier = 3;
      rawHint = 'Log clean improvements across all 3 bishoujo for Twin-Jet Quasar (IV)';
      pct = 62;
    } else if (heroinesImproved >= 2) {
      rawTier = 2;
      rawHint = 'Practice this kanji in the 3rd bishoujo’s world for Singularity Core (III)';
      pct = 44;
    }

    const gated = applyMode2GateCap('black_hole', rawTier, rawHint, p, cfg);
    auras.push(
      makeAura(
        'black_hole',
        gated.tier,
        `Cross-Bishoujo ${BLACK_HOLE_STAGE_NAMES[gated.tier]}: practiced across ${heroinesPracticed}/3 bishoujo (${heroinesImproved} improved)`,
        gated.nextHint,
        gated.gated ? Math.min(95, pct) : pct,
        cfg
      )
    );
  }

  // 12. MIRROR REGISTER (二面鏡) — Casual/Social + Polite register mastery in Mode 2
  const regs = p.mode2RegistersSolved ?? [];
  const hasCasual = regs.includes('casual');
  const hasPolite = regs.includes('polite');
  if (isMode2AuraAllowed('mirror_register') && hasCasual && hasPolite) {
    const ov = cfg.overrides.mirror_register;
    const scale = globalGrind * (ov?.grindScale ?? 1);
    const depth = m2AcqWords + m2MasteredWords;
    const { tier: rawTier } = resolveThresholdTier(depth, [1, 2, 4, 6, 8], scale, ov?.tierThresholds);
    const baseTier: AuraTier = rawTier === 0 ? 1 : rawTier;
    const rawHint =
      baseTier < 5
        ? `Solve more Casual & Polite sentences for ${TIER_NAMES[clampTier(baseTier + 1)]} (${TIER_ROMAN[clampTier(baseTier + 1)]})`
        : null;
    const gated = applyMode2GateCap('mirror_register', baseTier, rawHint, p, cfg);
    auras.push(
      makeAura(
        'mirror_register',
        gated.tier,
        `Bilingual register fluency: solved cleanly in both Casual slang & Polite Japanese`,
        gated.nextHint,
        gated.tier * 20,
        cfg
      )
    );
  }

  // 13. PHANTOM SIGHT (心眼) — Zero-hint blind discovery on brand-new Mode 2 words
  const hintlessFirst = p.mode2HintlessFirstSolves ?? 0;
  if (isMode2AuraAllowed('phantom_sight') && hintlessFirst >= 1) {
    const ov = cfg.overrides.phantom_sight;
    const scale = globalGrind * (ov?.grindScale ?? 1);
    const { tier: rawTier } = resolveThresholdTier(
      hintlessFirst,
      [1, 2, 3, 4, 6],
      scale,
      ov?.tierThresholds
    );
    const baseTier: AuraTier = rawTier === 0 ? 1 : rawTier;
    const rawHint =
      baseTier < 5
        ? `Solve more brand-new words hint-free for ${TIER_NAMES[clampTier(baseTier + 1)]} (${TIER_ROMAN[clampTier(baseTier + 1)]})`
        : null;
    const gated = applyMode2GateCap('phantom_sight', baseTier, rawHint, p, cfg);
    auras.push(
      makeAura(
        'phantom_sight',
        gated.tier,
        `Unassisted discovery: nailed ${hintlessFirst} new Mode 2 word${hintlessFirst > 1 ? 's' : ''} without a hint`,
        gated.nextHint,
        gated.tier * 20,
        cfg
      )
    );
  }

  // 14. PHOENIX CONTEXT (蘇生文) — Comeback redemption on missed Mode 2 words
  const redemptions = p.mode2RedemptionSolves ?? 0;
  if (isMode2AuraAllowed('phoenix_context') && redemptions >= 1) {
    const ov = cfg.overrides.phoenix_context;
    const scale = globalGrind * (ov?.grindScale ?? 1);
    const { tier: rawTier } = resolveThresholdTier(
      redemptions,
      [1, 2, 3, 4, 5],
      scale,
      ov?.tierThresholds
    );
    const baseTier: AuraTier = rawTier === 0 ? 1 : rawTier;
    const rawHint =
      baseTier < 5
        ? `Redeem more missed Mode 2 words cleanly for ${TIER_NAMES[clampTier(baseTier + 1)]} (${TIER_ROMAN[clampTier(baseTier + 1)]})`
        : null;
    const gated = applyMode2GateCap('phoenix_context', baseTier, rawHint, p, cfg);
    auras.push(
      makeAura(
        'phoenix_context',
        gated.tier,
        `Sentence comeback: redeemed ${redemptions} previously missed Mode 2 word${redemptions > 1 ? 's' : ''} cleanly`,
        gated.nextHint,
        gated.tier * 20,
        cfg
      )
    );
  }

  // 15. VELVET CADENCE (韻律) — Rapid natural sentence reading flow (≤ 4.5s clean)
  const fastFlow = p.mode2FastFlowSolves ?? 0;
  if (isMode2AuraAllowed('velvet_cadence') && fastFlow >= 1) {
    const ov = cfg.overrides.velvet_cadence;
    const scale = globalGrind * (ov?.grindScale ?? 1);
    const { tier: rawTier } = resolveThresholdTier(
      fastFlow,
      [1, 2, 3, 5, 8],
      scale,
      ov?.tierThresholds
    );
    const baseTier: AuraTier = rawTier === 0 ? 1 : rawTier;
    const rawHint =
      baseTier < 5
        ? `Keep snapping sentences swiftly for ${TIER_NAMES[clampTier(baseTier + 1)]} (${TIER_ROMAN[clampTier(baseTier + 1)]})`
        : null;
    const gated = applyMode2GateCap('velvet_cadence', baseTier, rawHint, p, cfg);
    auras.push(
      makeAura(
        'velvet_cadence',
        gated.tier,
        `Natural reading cadence: ${fastFlow} clean sentence solve${fastFlow > 1 ? 's' : ''} under 4.5s`,
        gated.nextHint,
        gated.tier * 20,
        cfg
      )
    );
  }

  // 16. RESONANCE ECHO (反響) — Mode 2.5 Reverse Match synthesis
  const m25Clean = p.mode25CleanSolves ?? 0;
  if (isMode2AuraAllowed('resonance_echo') && m25Clean >= 1) {
    const ov = cfg.overrides.resonance_echo;
    const scale = globalGrind * (ov?.grindScale ?? 1);
    const { tier: rawTier } = resolveThresholdTier(
      m25Clean,
      [1, 2, 3, 5, 7],
      scale,
      ov?.tierThresholds
    );
    const baseTier: AuraTier = rawTier === 0 ? 1 : rawTier;
    const rawHint =
      baseTier < 5
        ? `Ace more Mode 2.5 reverse rounds for ${TIER_NAMES[clampTier(baseTier + 1)]} (${TIER_ROMAN[clampTier(baseTier + 1)]})`
        : null;
    const gated = applyMode2GateCap('resonance_echo', baseTier, rawHint, p, cfg);
    auras.push(
      makeAura(
        'resonance_echo',
        gated.tier,
        `Mode 2.5 Reverse Match: ${m25Clean} clean kanji-to-sentence synthesis solve${m25Clean > 1 ? 's' : ''}`,
        gated.nextHint,
        gated.tier * 20,
        cfg
      )
    );
  }

  // 17. WORLDWEAVER (万華語) — Multi-pillar immersion across 2+ distinct life pillars
  const pillars = p.mode2PillarsMastered?.length ?? 0;
  if (isMode2AuraAllowed('worldweaver') && pillars >= 2) {
    const ov = cfg.overrides.worldweaver;
    const scale = globalGrind * (ov?.grindScale ?? 1);
    const { tier: rawTier } = resolveThresholdTier(
      pillars,
      [2, 3, 4, 5, 6],
      scale,
      ov?.tierThresholds
    );
    const baseTier: AuraTier = rawTier === 0 ? 1 : rawTier;
    const rawHint =
      baseTier < 5
        ? `Master words in more thematic pillars for ${TIER_NAMES[clampTier(baseTier + 1)]} (${TIER_ROMAN[clampTier(baseTier + 1)]})`
        : null;
    const gated = applyMode2GateCap('worldweaver', baseTier, rawHint, p, cfg);
    auras.push(
      makeAura(
        'worldweaver',
        gated.tier,
        `Woven across ${pillars} life pillars in bishoujo stories`,
        gated.nextHint,
        gated.tier * 20,
        cfg
      )
    );
  }

  // Filter out any Core auras explicitly disabled by the Creator in Aura Studio
  const enabledAuras = auras.filter((a) => cfg.overrides[a.type]?.enabled !== false);

  // Sort auras by highest tier first, then priority order (Mode-2 flagship exclusives elevated alongside Kiwami/Scribe!)
  const PRIORITY_ORDER: AuraType[] = [
    'black_hole',
    'glass',
    'kiwami',
    'scribe',
    'resonance_echo',
    'worldweaver',
    'mirror_register',
    'phantom_sight',
    'phoenix_context',
    'velvet_cadence',
    'flame',
    'sparkle',
    'tempered',
    'reflex',
    'blossom',
    'eclipse',
    'crystal',
  ];
  enabledAuras.sort((a, b) => {
    if (b.tier !== a.tier) return b.tier - a.tier;
    return PRIORITY_ORDER.indexOf(a.type) - PRIORITY_ORDER.indexOf(b.type);
  });

  const fusion = detectAuraFusion(enabledAuras);
  const primaryAura = enabledAuras[0] ?? null;
  const highestTier = primaryAura ? primaryAura.tier : 0;

  const badgeTitle = fusion
    ? fusion.title
    : primaryAura
      ? `${primaryAura.shortLabel} ${primaryAura.romanTier}`
      : '';
  const badgeSymbol = fusion
    ? fusion.symbol
    : primaryAura
      ? getEffectiveAuraMeta(primaryAura.type, cfg).symbol
      : '';

  return {
    auras: enabledAuras,
    highestTier,
    primaryAura,
    fusion,
    badgeTitle,
    badgeSymbol,
    isEvolved: enabledAuras.length > 0,
  };
}

function detectAuraFusion(auras: ActiveAura[]): AuraFusion | null {
  if (auras.length < 2) return null;

  const byType = new Map<AuraType, ActiveAura>();
  for (const a of auras) byType.set(a.type, a);

  const hasTier = (type: AuraType, minTier = 2) => (byType.get(type)?.tier ?? 0) >= minTier;

  // MODE 2 EXCLUSIVE FUSION 1: Prismatic Singularity (Glass + Black Hole)
  if (hasTier('glass', 2) && hasTier('black_hole', 2)) {
    return {
      id: 'prismatic_singularity',
      title: 'Prismatic Singularity',
      subtitle: 'Mode 2 Apex Fusion: refracted Glasscraft bending around a cross-bishoujo Black Hole',
      symbol: '❂',
      primaryHex: '#c084fc',
      secondaryHex: '#7dd3fc',
      components: ['glass', 'black_hole'],
    };
  }

  // MODE 2 EXCLUSIVE FUSION 2: Astral Polyglot (Mirror Register + Resonance Echo)
  if (hasTier('mirror_register', 2) && hasTier('resonance_echo', 2)) {
    return {
      id: 'astral_polyglot',
      title: 'Astral Polyglot',
      subtitle: 'Mode 2.5 Apex Fusion: dual-register fluency echoing through reverse synthesis',
      symbol: '✵',
      primaryHex: '#22d3ee',
      secondaryHex: '#93c5fd',
      components: ['mirror_register', 'resonance_echo'],
    };
  }

  // 0. Gilded Sovereign
  const strongCount = auras.filter((a) => a.tier >= 2).length;
  const otherTier3Count = auras.filter((a) => a.type !== 'scribe' && a.tier >= 3).length;
  if (
    hasTier('scribe', 2) &&
    ((auras.length >= 4 && strongCount >= 4) || (hasTier('scribe', 3) && otherTier3Count >= 2))
  ) {
    return {
      id: 'gilded_sovereign',
      title: 'Gilded Sovereign',
      subtitle: `Apex prism-gold synergy: Active Recall Forge crowning ${auras.length} overlapping auras`,
      symbol: '璽',
      primaryHex: '#f5d076',
      secondaryHex: '#a78bfa',
      components: auras.slice(0, 4).map((a) => a.type),
    };
  }

  // 1. Celestial Convergence
  if (auras.length >= 4 && strongCount >= 3) {
    return {
      id: 'celestial_convergence',
      title: 'Celestial Convergence',
      subtitle: `${auras.length} overlapping auras harmonizing together`,
      symbol: '❖',
      primaryHex: auras[0].accentHex,
      secondaryHex: auras[1].accentHex,
      components: auras.slice(0, 4).map((a) => a.type),
    };
  }

  // 2. Grand Manuscript
  if (
    hasTier('scribe', 2) &&
    (hasTier('blossom', 2) || hasTier('kiwami', 3) || hasTier('eclipse', 2))
  ) {
    const partner = byType.get('blossom') ?? byType.get('kiwami') ?? byType.get('eclipse');
    return {
      id: 'grand_manuscript',
      title: 'Grand Manuscript',
      subtitle: 'Active reading & vocabulary recall woven with deep Japanese fluency',
      symbol: '典',
      primaryHex: '#f5d076',
      secondaryHex: partner?.accentHex ?? '#f472b6',
      components: partner ? ['scribe', partner.type] : ['scribe'],
    };
  }

  // 3. Solar Phoenix
  if (hasTier('flame', 1) && hasTier('sparkle', 1) && (hasTier('flame', 2) || hasTier('sparkle', 2))) {
    return {
      id: 'solar_phoenix',
      title: 'Solar Phoenix',
      subtitle: 'Once a fierce struggle, now effortless starlight mastery',
      symbol: '鳳',
      primaryHex: '#f97316',
      secondaryHex: '#9ad8ff',
      components: ['flame', 'sparkle'],
    };
  }

  // 4. Kintsugi Sovereign
  if (hasTier('tempered', 1) && hasTier('kiwami', 3)) {
    return {
      id: 'kintsugi_sovereign',
      title: 'Kintsugi Sovereign',
      subtitle: 'Rescued in the Specialized Lesson and crowned in Mode 3',
      symbol: '王',
      primaryHex: '#eab308',
      secondaryHex: '#fef08a',
      components: ['tempered', 'kiwami'],
    };
  }

  // 5. Prism Tempest
  if (hasTier('crystal', 1) && hasTier('reflex', 1) && (hasTier('crystal', 2) || hasTier('reflex', 2))) {
    return {
      id: 'prism_tempest',
      title: 'Prism Tempest',
      subtitle: 'Steady cultivation crystallized into lightning instinct',
      symbol: '✧',
      primaryHex: '#b794f4',
      secondaryHex: '#2dd4bf',
      components: ['crystal', 'reflex'],
    };
  }

  // 6. Moonlit Sakura
  if (hasTier('eclipse', 1) && hasTier('blossom', 1) && (hasTier('eclipse', 2) || hasTier('blossom', 2))) {
    return {
      id: 'moonlit_sakura',
      title: 'Moonlit Sakura',
      subtitle: 'Zero-aid purist fluency blooming in real Japanese sentences',
      symbol: '花',
      primaryHex: '#f472b6',
      secondaryHex: '#818cf8',
      components: ['blossom', 'eclipse'],
    };
  }

  // 7. Wildfire Flash
  if (hasTier('flame', 1) && hasTier('reflex', 1)) {
    return {
      id: 'wildfire_flash',
      title: 'Wildfire Flash',
      subtitle: 'Past struggle ignited into blazing snap reflexes',
      symbol: '閃',
      primaryHex: '#f97316',
      secondaryHex: '#2dd4bf',
      components: ['flame', 'reflex'],
    };
  }

  // Generic harmonic dual resonance when any 2 auras reach Tier II+
  if (auras[0].tier >= 2 && auras[1].tier >= 2) {
    return {
      id: 'dual_resonance',
      title: `${auras[0].shortLabel} × ${auras[1].shortLabel}`,
      subtitle: 'Dual overlapping mastery resonance',
      symbol: '◈',
      primaryHex: auras[0].accentHex,
      secondaryHex: auras[1].accentHex,
      components: [auras[0].type, auras[1].type],
    };
  }

  return null;
}

/**
 * Builds a synthetic single-aura KanjiAuraProfile for live visual previews
 * inside the Main Menu Aura Showcase Gallery (supports previewing Tiers I..V!).
 */
export function buildShowcaseAuraProfile(type: AuraType, tier: AuraTier = 4): KanjiAuraProfile {
  const meta = AURA_META[type];
  const aura = makeAura(
    type,
    tier,
    meta.requirementSummary,
    null,
    tier * 20
  );
  return {
    auras: [aura],
    highestTier: tier,
    primaryAura: aura,
    fusion: null,
    badgeTitle: `${meta.shortLabel} ${TIER_ROMAN[tier]}`,
    badgeSymbol: meta.symbol,
    isEvolved: true,
  };
}

export interface KanjiGlyphFxSpec {
  tier: 0 | AuraTier;
  archetypeKey: string;
  className: string;
  primaryHex: string;
  secondaryHex: string;
  isFusion: boolean;
}

/**
 * Maps a KanjiAuraProfile into CSS classes and CSS custom property colors
 * for Living Kanji Glyph Typography FX applied directly to the kanji font itself.
 */
export function getKanjiGlyphFxSpec(profile: KanjiAuraProfile): KanjiGlyphFxSpec {
  if (!profile.isEvolved || !profile.primaryAura) {
    return {
      tier: 0,
      archetypeKey: 'base',
      className: 'living-kanji-glyph text-white',
      primaryHex: '#ffffff',
      secondaryHex: '#cbd5e1',
      isFusion: false,
    };
  }

  const primary = profile.primaryAura;
  const tier = profile.highestTier as AuraTier;
  const primaryHex = profile.fusion?.primaryHex ?? primary.accentHex;
  const secondaryHex =
    profile.fusion?.secondaryHex ?? profile.auras[1]?.accentHex ?? primary.secondaryHex;

  if (profile.fusion) {
    const fusionClass = `glyph-fx-fusion-${profile.fusion.id}`;
    return {
      tier,
      archetypeKey: `fusion:${profile.fusion.id}`,
      className: `living-kanji-glyph glyph-tier-${tier} glyph-fx-fusion ${fusionClass}`,
      primaryHex,
      secondaryHex,
      isFusion: true,
    };
  }

  return {
    tier,
    archetypeKey: primary.type,
    className: `living-kanji-glyph glyph-tier-${tier} glyph-fx-${primary.type}`,
    primaryHex,
    secondaryHex,
    isFusion: false,
  };
}

export interface AuraEvolutionEvent {
  headline: string;
  detail: string;
  symbol: string;
  accentHex: string;
  isFusion: boolean;
}

/**
 * Compares a kanji's aura profile before and after an action
 * and returns an Evolution Event whenever an aura activates, upgrades a tier, or unlocks a fusion.
 */
export function detectAuraEvolution(
  before: KanjiAuraProfile,
  after: KanjiAuraProfile
): AuraEvolutionEvent | null {
  if (!after.isEvolved) return null;

  if (after.fusion && (!before.fusion || before.fusion.id !== after.fusion.id)) {
    return {
      headline: `Fusion Unlocked · ${after.fusion.title}`,
      detail: after.fusion.subtitle,
      symbol: after.fusion.symbol,
      accentHex: after.fusion.primaryHex,
      isFusion: true,
    };
  }

  const beforeMap = new Map<AuraType, number>();
  for (const a of before.auras) beforeMap.set(a.type, a.tier);

  let bestUpgrade: ActiveAura | null = null;
  for (const a of after.auras) {
    const prevTier = beforeMap.get(a.type) ?? 0;
    if (a.tier > prevTier) {
      if (!bestUpgrade || a.tier > bestUpgrade.tier) {
        bestUpgrade = a;
      }
    }
  }

  if (bestUpgrade) {
    const isBrandNew = (beforeMap.get(bestUpgrade.type) ?? 0) === 0;
    return {
      headline: isBrandNew
        ? `Aura Awakened · ${bestUpgrade.label} ${bestUpgrade.romanTier}`
        : `Evolved · ${bestUpgrade.label} ${bestUpgrade.romanTier} (${bestUpgrade.tierName})`,
      detail: bestUpgrade.reason,
      symbol: AURA_META[bestUpgrade.type].symbol,
      accentHex: bestUpgrade.accentHex,
      isFusion: false,
    };
  }

  return null;
}
