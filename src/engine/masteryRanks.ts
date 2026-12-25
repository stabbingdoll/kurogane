import { ALL_KANJI, KANJI_BY_STAGE, STAGE_METADATA, STAGE_ORDER } from '../data/kanjiCatalog';
import { ALL_LEXICON_ENTRIES, LEXICON_TOTAL_COUNT } from '../data/lexiconIndex';
import {
  ActiveAura,
  KanjiEntry,
  KanjiProgress,
  LexiconDomain,
  MasteryRankInfo,
  PlayerSaveData,
  SessionRecord,
  StageNumber,
} from '../types/kanji';
import { evaluateLiveKanjiAura2 } from './aura2Engine';
import {
  CONDENSED_ESSENCE_ORDER,
  CONDENSED_ESSENCES,
  type EssenceId,
} from './auraEssencePrototype';
import { LEGACY_RANKS, MASTERY_RANKS } from './masteryXp';
import { careerStatus } from './masteryCareer';
import { getEligibleMode25Memories } from './mode2SmartEngine';
import { evaluateKanjiPsychometrics } from './mode2Psychometrics';
import {
  computeStruggleIndex,
  getMode1Average,
  getMode2Average,
  getMode3ReadinessPercent,
  isKanjiAcquainted,
  isKanjiMode3Eligible,
  isKanjiStruggling,
} from './scoring';

export type RankTierBand = 'Raw Steel' | 'Cyber Circuit' | 'Prismatic Overdrive' | 'Celestial Apex';

export type RankBonusContext =
  | 'mode1'
  | 'forge'
  | 'fude'
  | 'mode2'
  | 'mode25'
  | 'specialized'
  | 'mode3';

export interface MasteryRankProfile {
  rankIndex: number; // 0..11
  rankNumber: number; // 1..12
  title: string;
  japaneseTitle: string;
  floorXp: number;
  accentHex: string;
  secondaryHex: string;
  lightAccentHex: string;
  tierBand: RankTierBand;
  crestGlyph: string;
  crestSides: number;
  ringCount: 1 | 2 | 3;
  xpBonusPct: number;
  perkTitle: string;
  perkSummary: string;
  specialBonusContext?: RankBonusContext;
  specialBonusExtraPct?: number;
  loreNote: string;
}

const baseProfiles: MasteryRankProfile[] = [
  {
    rankIndex: 0,
    rankNumber: 1,
    title: MASTERY_RANKS[0].title,
    japaneseTitle: MASTERY_RANKS[0].japaneseTitle,
    floorXp: MASTERY_RANKS[0].floorXp,
    accentHex: '#94a3b8',
    secondaryHex: '#cbd5e1',
    lightAccentHex: '#475569',
    tierBand: 'Raw Steel',
    crestGlyph: '見',
    crestSides: 4,
    ringCount: 1,
    xpBonusPct: 0,
    perkTitle: 'Forge Ignition',
    perkSummary: 'All 6 Jōyō stages and Frontier, Golden Recall Forge & Bishoujo Story Worlds online.',
    loreNote: 'Cold iron enters the furnace. Every first kanji strike sparks the circuit.',
  },
  {
    rankIndex: 1,
    rankNumber: 2,
    title: MASTERY_RANKS[1].title,
    japaneseTitle: MASTERY_RANKS[1].japaneseTitle,
    floorXp: MASTERY_RANKS[1].floorXp,
    accentHex: '#38bdf8',
    secondaryHex: '#e2e8f0',
    lightAccentHex: '#0284c7',
    tierBand: 'Raw Steel',
    crestGlyph: '鉄',
    crestSides: 4,
    ringCount: 1,
    xpBonusPct: 4,
    perkTitle: '+4% Rank XP Resonance',
    perkSummary: 'Every clean solve across Mode 1, Mode 2 & Mode 2.5 gains +4% Mastery XP.',
    loreNote: 'Steel remembers the shape of the hammer — recognition begins locking into muscle memory.',
  },
  {
    rankIndex: 2,
    rankNumber: 3,
    title: MASTERY_RANKS[2].title,
    japaneseTitle: MASTERY_RANKS[2].japaneseTitle,
    floorXp: MASTERY_RANKS[2].floorXp,
    accentHex: '#22d3ee',
    secondaryHex: '#38bdf8',
    lightAccentHex: '#0891b2',
    tierBand: 'Raw Steel',
    crestGlyph: '旅',
    crestSides: 6,
    ringCount: 2,
    xpBonusPct: 8,
    perkTitle: '+8% XP · Reverse Flow (+10%)',
    perkSummary: '+8% global Mastery XP plus +10% extra XP on Mode 2.5 Reverse Match cards.',
    specialBonusContext: 'mode25',
    specialBonusExtraPct: 10,
    loreNote: 'You read both directions now — standalone kanji echo straight back into living sentences.',
  },
  {
    rankIndex: 3,
    rankNumber: 4,
    title: MASTERY_RANKS[3].title,
    japaneseTitle: MASTERY_RANKS[3].japaneseTitle,
    floorXp: MASTERY_RANKS[3].floorXp,
    accentHex: '#34d399',
    secondaryHex: '#2dd4bf',
    lightAccentHex: '#059669',
    tierBand: 'Cyber Circuit',
    crestGlyph: '社',
    crestSides: 6,
    ringCount: 2,
    xpBonusPct: 12,
    perkTitle: '+12% XP · Golden Forge (+15%)',
    perkSummary: '+12% global Mastery XP plus +15% bonus XP when typing words/readings in Golden Forge.',
    specialBonusContext: 'forge',
    specialBonusExtraPct: 15,
    loreNote: 'Active production beats passive recognition — each typed word etches gold into the codex.',
  },
  {
    rankIndex: 4,
    rankNumber: 5,
    title: MASTERY_RANKS[4].title,
    japaneseTitle: MASTERY_RANKS[4].japaneseTitle,
    floorXp: MASTERY_RANKS[4].floorXp,
    accentHex: '#a78bfa',
    secondaryHex: '#c084fc',
    lightAccentHex: '#7c3aed',
    tierBand: 'Cyber Circuit',
    crestGlyph: '鍛',
    crestSides: 6,
    ringCount: 2,
    xpBonusPct: 16,
    perkTitle: '+16% XP · Mode 1 Tempo (+10%)',
    perkSummary: '+16% global Mastery XP plus +10% Mode 1 Meaning Challenge precision boost.',
    specialBonusContext: 'mode1',
    specialBonusExtraPct: 10,
    loreNote: 'Your eyes parse radicals before conscious thought finishes catching up.',
  },
  {
    rankIndex: 5,
    rankNumber: 6,
    title: MASTERY_RANKS[5].title,
    japaneseTitle: MASTERY_RANKS[5].japaneseTitle,
    floorXp: MASTERY_RANKS[5].floorXp,
    accentHex: '#f472b6',
    secondaryHex: '#fb7185',
    lightAccentHex: '#db2777',
    tierBand: 'Cyber Circuit',
    crestGlyph: '語',
    crestSides: 8,
    ringCount: 2,
    xpBonusPct: 20,
    perkTitle: '+20% XP · Lexicon Synergy (+15%)',
    perkSummary: '+20% global Mastery XP plus +15% bonus XP on Mode 2 Bishoujo story vocabulary.',
    specialBonusContext: 'mode2',
    specialBonusExtraPct: 15,
    loreNote: 'Kanji stop living in isolation; whole compounds illuminate on sight.',
  },
  {
    rankIndex: 6,
    rankNumber: 7,
    title: MASTERY_RANKS[6].title,
    japaneseTitle: MASTERY_RANKS[6].japaneseTitle,
    floorXp: MASTERY_RANKS[6].floorXp,
    accentHex: '#fb7185',
    secondaryHex: '#f43f5e',
    lightAccentHex: '#e11d48',
    tierBand: 'Prismatic Overdrive',
    crestGlyph: '紅',
    crestSides: 8,
    ringCount: 2,
    xpBonusPct: 24,
    perkTitle: '+24% XP · Rescue Overclock (+20%)',
    perkSummary: '+24% global Mastery XP plus +20% bonus XP on Specialized Rescue Sprints.',
    specialBonusContext: 'specialized',
    specialBonusExtraPct: 20,
    loreNote: 'Missed kanji are no longer setbacks — they are raw ore waiting to ignite Ascendant Flame.',
  },
  {
    rankIndex: 7,
    rankNumber: 8,
    title: MASTERY_RANKS[7].title,
    japaneseTitle: MASTERY_RANKS[7].japaneseTitle,
    floorXp: MASTERY_RANKS[7].floorXp,
    accentHex: '#f59e0b',
    secondaryHex: '#fde047',
    lightAccentHex: '#d97706',
    tierBand: 'Prismatic Overdrive',
    crestGlyph: '金',
    crestSides: 8,
    ringCount: 3,
    xpBonusPct: 28,
    perkTitle: '+28% XP · Chronicler Forge (+20%)',
    perkSummary: '+28% global Mastery XP plus +20% Golden Forge active recall amplification.',
    specialBonusContext: 'forge',
    specialBonusExtraPct: 20,
    loreNote: 'Spaced recall turns fragile short-term traces into gilded, multi-day FSRS stability.',
  },
  {
    rankIndex: 8,
    rankNumber: 9,
    title: MASTERY_RANKS[8].title,
    japaneseTitle: MASTERY_RANKS[8].japaneseTitle,
    floorXp: MASTERY_RANKS[8].floorXp,
    accentHex: '#eab308',
    secondaryHex: '#fbbf24',
    lightAccentHex: '#ca8a04',
    tierBand: 'Prismatic Overdrive',
    crestGlyph: '神',
    crestSides: 10,
    ringCount: 3,
    xpBonusPct: 32,
    perkTitle: '+32% XP · Story Resonance (+18%)',
    perkSummary: '+32% global Mastery XP plus +18% bonus XP across Mode 2 & 2.5 narratives.',
    specialBonusContext: 'mode2',
    specialBonusExtraPct: 18,
    loreNote: 'Casual banter and formal keigo flow effortlessly across every bishoujo world.',
  },
  {
    rankIndex: 9,
    rankNumber: 10,
    title: MASTERY_RANKS[9].title,
    japaneseTitle: MASTERY_RANKS[9].japaneseTitle,
    floorXp: MASTERY_RANKS[9].floorXp,
    accentHex: '#fb923c',
    secondaryHex: '#f97316',
    lightAccentHex: '#ea580c',
    tierBand: 'Celestial Apex',
    crestGlyph: '極',
    crestSides: 12,
    ringCount: 3,
    xpBonusPct: 36,
    perkTitle: '+36% XP · Kiwami Crucible (+25%)',
    perkSummary: '+36% global Mastery XP plus +25% bonus XP on Mode 3 Kiwami Mastery Trials.',
    specialBonusContext: 'mode3',
    specialBonusExtraPct: 25,
    loreNote: 'Reading shifts, stroke order, and zero-aid synthesis fuse into a single instinct.',
  },
  {
    rankIndex: 10,
    rankNumber: 11,
    title: MASTERY_RANKS[10].title,
    japaneseTitle: MASTERY_RANKS[10].japaneseTitle,
    floorXp: MASTERY_RANKS[10].floorXp,
    accentHex: '#38bdf8',
    secondaryHex: '#c084fc',
    lightAccentHex: '#2563eb',
    tierBand: 'Celestial Apex',
    crestGlyph: '王',
    crestSides: 12,
    ringCount: 3,
    xpBonusPct: 42,
    perkTitle: '+42% XP · Sovereign Singularity',
    perkSummary: '+42% global Mastery XP across every training arena + chromatic singularity crest.',
    loreNote: 'Your lexicon exerts gravity — living auras overlap and fuse across hundreds of glyphs.',
  },
  {
    rankIndex: 11,
    rankNumber: 12,
    title: MASTERY_RANKS[11].title,
    japaneseTitle: MASTERY_RANKS[11].japaneseTitle,
    floorXp: MASTERY_RANKS[11].floorXp,
    accentHex: '#fef08a',
    secondaryHex: '#38bdf8',
    lightAccentHex: '#b45309',
    tierBand: 'Celestial Apex',
    crestGlyph: '璽',
    crestSides: 16,
    ringCount: 3,
    xpBonusPct: 50,
    perkTitle: '+50% Grand Master Resonance',
    perkSummary: 'Maximum +50% Mastery XP across Kurogane + Celestial Apex Sovereign Crown.',
    loreNote: 'A thousand readings and the patience to return. Your manuscript carries a mark from every discipline.',
  },
];

export const MASTERY_RANK_PROFILES = baseProfiles.map((p, i) => ({
  ...p, crestGlyph: MASTERY_RANKS[i].glyph,
}));

export const LEGACY_CRESTS = baseProfiles.map((p, i) => ({
  ...p, title: LEGACY_RANKS[i].title, japaneseTitle: LEGACY_RANKS[i].japaneseTitle,
}));

export function getMasteryRankProfileByIndex(rankIndex: number): MasteryRankProfile {
  const clamped = Math.max(0, Math.min(MASTERY_RANK_PROFILES.length - 1, Math.floor(rankIndex)));
  return MASTERY_RANK_PROFILES[clamped];
}

export function getMasteryRankProfile(save: PlayerSaveData): MasteryRankProfile {
  return getMasteryRankProfileByIndex((save.career?.rank ?? 1) - 1);
}

// Previously earned specialties persist. Only the strongest matching boost applies.
export function getRankXpMultiplier(save: PlayerSaveData, context?: RankBonusContext): number {
  const rank = Math.max(save.career?.legacy ?? 1, save.career?.rank ?? 1);
  const base = getMasteryRankProfileByIndex(rank - 1).xpBonusPct;
  const extra = context ? Math.max(0, ...MASTERY_RANK_PROFILES.slice(0, rank)
    .filter(p => p.specialBonusContext === context || (p.rankNumber === 9 && context === 'mode25'))
    .map(p => p.specialBonusExtraPct ?? 0)) : 0;
  return (100 + base + extra) / 100;
}

export function applyRankXpBonus(baseXp: number, save: PlayerSaveData, context: RankBonusContext) {
  if (baseXp <= 0) return 0;
  return Math.max(1, Math.round(baseXp * getRankXpMultiplier(save, context)));
}

export interface StageTelemetryRow {
  stage: StageNumber;
  title: string;
  japaneseTitle: string;
  accentHex: string;
  total: number;
  seen: number;
  acquainted: number;
  mode3Ready: number;
  mastered: number;
  seenPct: number;
  acqPct: number;
}

export interface KanjiTelemetryItem {
  entry: KanjiEntry;
  progress: KanjiProgress;
  mode1Avg: number;
  mode2Avg: number;
  readinessPct: number;
  struggleIndex: number;
  primaryAura: ActiveAura | null;
  auraCount: number;
  bayesianRecallPct: number;
}

export interface AuraSummaryRow {
  type: string;
  label: string;
  jpLabel: string;
  symbol: string;
  accentHex: string;
  secondaryHex: string;
  mode2Exclusive: boolean;
  count: number;
  topChars: string[];
}

export interface MasteryTelemetrySnapshot {
  rankInfo: MasteryRankInfo;
  rankProfile: MasteryRankProfile;
  nextRankProfile: MasteryRankProfile | null;
  career: ReturnType<typeof careerStatus>;
  rankMultiplier: number;
  streakBonusPct: number;

  // Kanji Atlas Telemetry
  totalCatalog: number;
  seenCount: number;
  acquaintedCount: number;
  masteredCount: number;
  strugglingCount: number;
  seenPct: number;
  acqPct: number;
  stageRows: StageTelemetryRow[];
  strugglingKanji: KanjiTelemetryItem[];
  recentKanji: KanjiTelemetryItem[];

  // Lexicon & Living Auras Telemetry
  lexiconTotal: number;
  forgedLexiconCount: number;
  mode2SolvedWordCount: number;
  unifiedWordsLearned: number;
  earnedMode25Count: number;
  lexiconByDomain: Record<LexiconDomain, number>;
  mode2ByHeroine: Record<'kuroha' | 'hina' | 'shiori', number>;
  /** Reuse the existing Aura pass for recall scheduling and the promotion showcase. */
  recallPriority: Record<string, number>;
  strongestChar?: string;
  evolvedKanjiCount: number;
  unlockedAuraCount: number;
  totalAuraTypes: number;
  activeAuraRows: AuraSummaryRow[];
  lockedAuraRows: AuraSummaryRow[];
  fusionKanjiCount: number;

  // Psychometrics & Training Depth
  avgMode1Accuracy: number;
  fastSnapSolves: number;
  zeroAidCleanSolves: number;
  forgeEntriesTotal: number;
  avgFsrsStabilityDays: number;
  avgBayesianRecallPct: number;
  totalMode2Losses: number;

  // Kiwami & Sessions Telemetry
  kiwamiReadyCount: number;
  kiwamiReadyKanji: KanjiTelemetryItem[];
  closestToKiwami: KanjiTelemetryItem[];
  topReadinessPct: number;
  totalSessions: number;
  recentSessions: SessionRecord[];
  recentGrades: string[];
}

const LEXICON_DOMAIN_LOOKUP: Map<string, LexiconDomain> = new Map(
  ALL_LEXICON_ENTRIES.map((e) => [e.id, e.domain])
);

export function computeMasteryTelemetrySnapshot(save: PlayerSaveData): MasteryTelemetrySnapshot {
  const career = careerStatus(save);
  const { rankInfo } = career;
  const rankProfile = getMasteryRankProfileByIndex(rankInfo.rankIndex);
  const nextRankProfile =
    rankInfo.rankIndex + 1 < MASTERY_RANK_PROFILES.length
      ? MASTERY_RANK_PROFILES[rankInfo.rankIndex + 1]
      : null;
  const rankMultiplier = getRankXpMultiplier(save);
  const streakBonusPct =
    save.dailyStreak >= 2 ? Math.min(35, (save.dailyStreak - 1) * 5) : 0;

  let seenCount = 0;
  let acquaintedCount = 0;
  let masteredCount = 0;
  let strugglingCount = 0;
  let evolvedKanjiCount = 0;
  const recallPriority: Record<string, number> = {};
  let strongestChar: string | undefined;
  let bestPrestige = 0;
  let fusionKanjiCount = 0;
  let mode1ScoreSum = 0;
  let mode1SeenUnits = 0;
  let fastSnapSolves = 0;
  let zeroAidCleanSolves = 0;
  let forgeEntriesTotal = 0;
  let fsrsStabilitySum = 0;
  let fsrsTrackedCount = 0;
  let bayesianRecallSum = 0;
  let bayesianTrackedCount = 0;
  let totalMode2Losses = 0;

  const auraHolders = new Map<EssenceId, string[]>();
  for (const id of CONDENSED_ESSENCE_ORDER) auraHolders.set(id, []);

  const allItems: KanjiTelemetryItem[] = [];

  for (const entry of ALL_KANJI) {
    const p = save.progress[entry.char];
    if (!p) continue;
    const hasAnyActivity =
      p.seenCount > 0 ||
      p.mode2Attempts > 0 ||
      p.mastered ||
      (p.writingSeenCount ?? 0) > 0 ||
      (p.typedWordIds?.length ?? 0) > 0 ||
      (p.typedReadings?.length ?? 0) > 0;
    if (!hasAnyActivity) continue;

    if (p.seenCount > 0) {
      seenCount++;
      mode1ScoreSum += p.totalScore;
      mode1SeenUnits += p.seenCount;
    }
    if (isKanjiAcquainted(p)) acquaintedCount++;
    if (p.mastered) masteredCount++;
    if (isKanjiStruggling(p)) strugglingCount++;

    fastSnapSolves += p.fastSolveCount ?? 0;
    zeroAidCleanSolves += p.noAidCleanCount ?? 0;
    forgeEntriesTotal += (p.typedWordIds?.length ?? 0) + (p.typedReadings?.length ?? 0);
    totalMode2Losses += p.mode2LossCount ?? 0;

    const psycho = evaluateKanjiPsychometrics(p);
    if ((p.mode2Attempts ?? 0) > 0) {
      bayesianRecallSum += psycho.posteriorRecall;
      bayesianTrackedCount++;
      if (psycho.stabilityDays > 0) {
        fsrsStabilitySum += psycho.stabilityDays;
        fsrsTrackedCount++;
      }
    }

    const aura2 = evaluateLiveKanjiAura2(entry.char, p);
    const { currentRetrievability, lapseDetected } = aura2.viterbi;
    recallPriority[entry.char] = (lapseDetected ? 4 : 0) + (1 - currentRetrievability) * 2;
    if (aura2.prestigeScore > bestPrestige) {
      strongestChar = entry.char;
      bestPrestige = aura2.prestigeScore;
    }
    if (aura2.activeAuraCount > 0) {
      evolvedKanjiCount++;
      if (aura2.activeRankCount >= 2) fusionKanjiCount++;
      for (const id of CONDENSED_ESSENCE_ORDER) {
        if (aura2.tiers[id] > 0) {
          auraHolders.get(id)?.push(entry.char);
        }
      }
    }

    allItems.push({
      entry,
      progress: p,
      mode1Avg: getMode1Average(p),
      mode2Avg: getMode2Average(p),
      readinessPct: getMode3ReadinessPercent(p),
      struggleIndex: computeStruggleIndex(p),
      primaryAura: null,
      auraCount: aura2.activeAuraCount,
      bayesianRecallPct: psycho.recallPct,
    });
  }

  const stageRows: StageTelemetryRow[] = STAGE_ORDER.map((st) => {
    const meta = STAGE_METADATA[st];
    const list = KANJI_BY_STAGE[st];
    let seen = 0;
    let acq = 0;
    let m3Ready = 0;
    let mast = 0;
    for (const k of list) {
      const p = save.progress[k.char];
      if (!p) continue;
      if (p.seenCount > 0) seen++;
      if (isKanjiAcquainted(p)) acq++;
      if (isKanjiMode3Eligible(p)) m3Ready++;
      if (p.mastered) mast++;
    }
    return {
      stage: st,
      title: meta.title,
      japaneseTitle: meta.japaneseTitle,
      accentHex: meta.accentHex,
      total: list.length,
      seen,
      acquainted: acq,
      mode3Ready: m3Ready,
      mastered: mast,
      seenPct: Math.round((seen / Math.max(1, list.length)) * 100),
      acqPct: Math.round((acq / Math.max(1, list.length)) * 100),
    };
  });

  const strugglingKanji = allItems
    .filter((item) => item.struggleIndex >= 20 || (item.progress.mode2LossCount ?? 0) > 0)
    .sort(
      (a, b) =>
        b.struggleIndex +
        (b.progress.mode2LossCount ?? 0) * 18 -
        (a.struggleIndex + (a.progress.mode2LossCount ?? 0) * 18)
    )
    .slice(0, 12);

  const recentKanji = [...allItems]
    .sort((a, b) => (b.progress.lastSeenAt ?? 0) - (a.progress.lastSeenAt ?? 0))
    .slice(0, 18);

  const kiwamiReadyKanji = allItems
    .filter((item) => isKanjiMode3Eligible(item.progress) && !item.progress.mastered)
    .sort((a, b) => b.readinessPct - a.readinessPct);

  const closestToKiwami = allItems
    .filter((item) => !item.progress.mastered && item.readinessPct > 0)
    .sort((a, b) => b.readinessPct - a.readinessPct)
    .slice(0, 8);

  // Lexicon & Mode 2 unified words
  const lexiconByDomain: Record<LexiconDomain, number> = { daily: 0, shinto: 0, anime: 0 };
  for (const wid of save.discoveredWordIds ?? []) {
    const dom = LEXICON_DOMAIN_LOOKUP.get(wid);
    if (dom) lexiconByDomain[dom]++;
  }

  const mode2ByHeroine: Record<'kuroha' | 'hina' | 'shiori', number> = {
    kuroha: 0,
    hina: 0,
    shiori: 0,
  };
  let mode2SolvedWordCount = 0;
  for (const mem of Object.values(save.mode2WordMemory ?? {})) {
    if (mem.correctCount > 0) {
      mode2SolvedWordCount++;
      mode2ByHeroine[mem.characterId] = (mode2ByHeroine[mem.characterId] ?? 0) + 1;
    }
  }
  const forgedLexiconCount = save.discoveredWordIds?.length ?? 0;
  const unifiedWordsLearned = forgedLexiconCount + mode2SolvedWordCount;
  const earnedMode25Count = getEligibleMode25Memories(save).length;

  const AURA2_SYMBOLS: Record<EssenceId, string> = {
    starlight: '✦',
    sakura: '桜',
    aurora: '◈',
    solaris: '☀',
    redshift: '✧',
    tsukiyomi: '☽',
    mercury: '⬡',
    eclipse: '◉',
    sumi: '墨',
    quasar: '❖',
    singularity: '◎',
    kotodama: '言',
    celestial: '極',
  };

  const auraRows: AuraSummaryRow[] = CONDENSED_ESSENCE_ORDER.map((id) => {
    const def = CONDENSED_ESSENCES[id];
    const chars = auraHolders.get(id) ?? [];
    return {
      type: id,
      label: `${def.name} (R${['', 'I', 'II', 'III', 'IV', 'V'][def.rank]})`,
      jpLabel: def.jpName,
      symbol: AURA2_SYMBOLS[id],
      accentHex: def.primaryHex,
      secondaryHex: def.secondaryHex,
      mode2Exclusive: id === 'sakura' || id === 'singularity',
      count: chars.length,
      topChars: chars.slice(0, 8),
    };
  });

  const activeAuraRows = auraRows
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count);
  const lockedAuraRows = auraRows.filter((r) => r.count === 0);

  const recentSessions = (save.sessions ?? []).slice(0, 15);
  const recentGrades = recentSessions
    .map((s) => s.grade || deriveSessionGrade(s.averageScore))
    .slice(0, 5);

  return {
    rankInfo,
    rankProfile,
    nextRankProfile,
    career,
    rankMultiplier,
    streakBonusPct,

    totalCatalog: ALL_KANJI.length,
    seenCount,
    acquaintedCount,
    masteredCount,
    strugglingCount,
    seenPct: Math.round((seenCount / Math.max(1, ALL_KANJI.length)) * 1000) / 10,
    acqPct: Math.round((acquaintedCount / Math.max(1, ALL_KANJI.length)) * 1000) / 10,
    stageRows,
    strugglingKanji,
    recentKanji,

    lexiconTotal: LEXICON_TOTAL_COUNT,
    forgedLexiconCount,
    mode2SolvedWordCount,
    unifiedWordsLearned,
    earnedMode25Count,
    lexiconByDomain,
    mode2ByHeroine,
    recallPriority,
    strongestChar,
    evolvedKanjiCount,
    unlockedAuraCount: activeAuraRows.length,
    totalAuraTypes: CONDENSED_ESSENCE_ORDER.length,
    activeAuraRows,
    lockedAuraRows,
    fusionKanjiCount,

    avgMode1Accuracy: mode1SeenUnits > 0 ? Math.round(mode1ScoreSum / mode1SeenUnits) : 0,
    fastSnapSolves,
    zeroAidCleanSolves,
    forgeEntriesTotal,
    avgFsrsStabilityDays:
      fsrsTrackedCount > 0 ? Math.round((fsrsStabilitySum / fsrsTrackedCount) * 10) / 10 : 0,
    avgBayesianRecallPct:
      bayesianTrackedCount > 0 ? Math.round((bayesianRecallSum / bayesianTrackedCount) * 100) : 0,
    totalMode2Losses,

    kiwamiReadyCount: kiwamiReadyKanji.length,
    kiwamiReadyKanji,
    closestToKiwami,
    topReadinessPct: closestToKiwami[0]?.readinessPct ?? (kiwamiReadyKanji.length > 0 ? 100 : 0),
    totalSessions: save.totalSessionsCompleted,
    recentSessions,
    recentGrades,
  };
}

export function deriveSessionGrade(averageScore: number): string {
  if (averageScore >= 96) return 'S';
  if (averageScore >= 88) return 'A';
  if (averageScore >= 76) return 'B';
  if (averageScore >= 62) return 'C';
  if (averageScore >= 45) return 'D';
  return 'F';
}
