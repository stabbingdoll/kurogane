import {
  ActiveAura,
  AuraFusion,
  AuraTier,
  AuraType,
  KanjiAuraProfile,
  KanjiProgress,
} from '../types/kanji';
import { getMode1Average, getMode2Average, isKanjiStruggling } from './scoring';

export const TIER_NAMES: Record<AuraTier, string> = {
  1: 'Flicker',
  2: 'Kindled',
  3: 'Resonant',
  4: 'Radiant',
  5: 'Apex',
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
  shortLabel: string;
  symbol: string;
  accentHex: string;
  secondaryHex: string;
  tagline: string;
}

export const AURA_META: Record<AuraType, AuraVisualMeta> = {
  sparkle: {
    type: 'sparkle',
    label: 'Starlight Sparkle',
    shortLabel: 'Sparkle',
    symbol: '✦',
    accentHex: '#9ad8ff',
    secondaryHex: '#e0f2fe',
    tagline: 'Effortless palm-of-hand mastery',
  },
  crystal: {
    type: 'crystal',
    label: 'Crystalline Growth',
    shortLabel: 'Crystal',
    symbol: '◆',
    accentHex: '#b794f4',
    secondaryHex: '#d8b4fe',
    tagline: 'Slow, steady crystallization through practice',
  },
  flame: {
    type: 'flame',
    label: 'Ascendant Flame',
    shortLabel: 'Ascendant',
    symbol: '炎',
    accentHex: '#f97316',
    secondaryHex: '#fbbf24',
    tagline: 'Past struggle forged into enduring strength',
  },
  tempered: {
    type: 'tempered',
    label: 'Tempered Gold',
    shortLabel: 'Tempered',
    symbol: '鍛',
    accentHex: '#eab308',
    secondaryHex: '#fde047',
    tagline: 'Redeemed in the Specialized Lesson',
  },
  reflex: {
    type: 'reflex',
    label: 'Arc Reflex',
    shortLabel: 'Reflex',
    symbol: '⚡',
    accentHex: '#2dd4bf',
    secondaryHex: '#99f6e4',
    tagline: 'Split-second recognition instinct',
  },
  blossom: {
    type: 'blossom',
    label: 'Ink Blossom',
    shortLabel: 'Blossom',
    symbol: '桜',
    accentHex: '#f472b6',
    secondaryHex: '#fbcfe8',
    tagline: 'Natural fluency in full Japanese sentences',
  },
  eclipse: {
    type: 'eclipse',
    label: 'Obsidian Eclipse',
    shortLabel: 'Eclipse',
    symbol: '月',
    accentHex: '#818cf8',
    secondaryHex: '#c7d2fe',
    tagline: 'Pure zero-hint, zero-romaji clarity',
  },
  kiwami: {
    type: 'kiwami',
    label: 'Kiwami Crown',
    shortLabel: 'Kiwami',
    symbol: '極',
    accentHex: '#d9a441',
    secondaryHex: '#fef08a',
    tagline: 'Sealed via Mode 3 Kiwami Mastery',
  },
};

function clampTier(raw: number): AuraTier {
  if (raw >= 5) return 5;
  if (raw <= 1) return 1;
  return raw as AuraTier;
}

function makeAura(
  type: AuraType,
  tier: AuraTier,
  reason: string,
  nextTierHint: string | null,
  progressPct: number
): ActiveAura {
  const meta = AURA_META[type];
  return {
    type,
    tier,
    tierName: TIER_NAMES[tier],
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

/**
 * Pure, deterministic evaluator computing all active overlapping auras (up to 8),
 * their individual intensity tiers (I..V), human-readable evolution stories,
 * and named Fusion States from a kanji's KanjiProgress record.
 */
export function evaluateKanjiAuras(p?: KanjiProgress): KanjiAuraProfile {
  if (!p || (p.seenCount === 0 && p.specializedCompletions === 0 && !p.mastered)) {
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

  // 1. STARLIGHT SPARKLE — Effortless Mastery (almost never fails, high accuracy & streak)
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

  // 2. CRYSTALLINE GROWTH — Steady Cultivation (mixed history / average performance steadily solidifying)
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

  // 3. ASCENDANT FLAME — Struggle Turned to Strength (overcame repeated past failures!)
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

  // 5. ARC REFLEX — Lightning Instinct (fast timed solves & instant recall)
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

  // 6. INK BLOSSOM — Contextual Fluency (Mode 2 & 2.5 Japanese sentences)
  if (p.mode2Correct >= 1) {
    const sentenceScore = p.mode2Correct + p.solvedSentenceIds.length * 1.2 + (m2Avg >= 90 ? 1.5 : 0);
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
        ? `Master more full Japanese sentences in Mode 2 / 2.5 for ${TIER_NAMES[clampTier(tier + 1)]} (${TIER_ROMAN[clampTier(tier + 1)]})`
        : null;
    auras.push(
      makeAura(
        'blossom',
        tier,
        `Solved ${p.mode2Correct} Japanese sentence${p.mode2Correct > 1 ? 's' : ''} (${m2Avg}% avg)`,
        nextHint,
        tier * 20
      )
    );
  }

  // 7. OBSIDIAN ECLIPSE — Zero-Aid Purist (solved cleanly with 0 hints, 0 romaji, 0 misses)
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

  // 8. KIWAMI CROWN — True Mastery (Mode 3 Seal)
  if (p.mastered) {
    const tier: AuraTier =
      p.mode3BestScore >= 98 || (p.mode3BestScore >= 92 && m1Avg >= 90)
        ? 5
        : p.mode3BestScore >= 92 || p.mode3Attempts >= 2
          ? 4
          : 3;
    const nextHint =
      tier < 5
        ? 'Score 98+ in Mode 3 Kiwami Trial to crown Apex (V)'
        : null;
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

  // Sort auras by highest tier first, then priority order
  const PRIORITY_ORDER: AuraType[] = [
    'kiwami',
    'flame',
    'sparkle',
    'tempered',
    'reflex',
    'blossom',
    'eclipse',
    'crystal',
  ];
  auras.sort((a, b) => {
    if (b.tier !== a.tier) return b.tier - a.tier;
    return PRIORITY_ORDER.indexOf(a.type) - PRIORITY_ORDER.indexOf(b.type);
  });

  const fusion = detectAuraFusion(auras);
  const primaryAura = auras[0] ?? null;
  const highestTier = primaryAura ? primaryAura.tier : 0;

  const badgeTitle = fusion
    ? fusion.title
    : primaryAura
      ? `${primaryAura.shortLabel} ${primaryAura.romanTier}`
      : '';
  const badgeSymbol = fusion
    ? fusion.symbol
    : primaryAura
      ? AURA_META[primaryAura.type].symbol
      : '';

  return {
    auras,
    highestTier,
    primaryAura,
    fusion,
    badgeTitle,
    badgeSymbol,
    isEvolved: auras.length > 0,
  };
}

function detectAuraFusion(auras: ActiveAura[]): AuraFusion | null {
  if (auras.length < 2) return null;

  const byType = new Map<AuraType, ActiveAura>();
  for (const a of auras) byType.set(a.type, a);

  const hasTier = (type: AuraType, minTier = 2) => (byType.get(type)?.tier ?? 0) >= minTier;

  // 1. Celestial Convergence (4+ overlapping auras, at least 3 at Tier II+)
  const strongCount = auras.filter((a) => a.tier >= 2).length;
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

  // 2. Solar Phoenix (Flame + Sparkle)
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

  // 3. Kintsugi Sovereign (Tempered Gold + Kiwami Crown)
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

  // 4. Prism Tempest (Crystal + Reflex)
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

  // 5. Moonlit Sakura (Eclipse + Blossom)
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

  // 6. Wildfire Flash (Flame + Reflex)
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
