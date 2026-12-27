/**
 * KUROGANE · Stage 3 Seven-Facet Mastery Portfolio, Capability Waymarks & Frozen Heritage Crests
 *
 * Pure TypeScript module (zero CSS/DOM imports; Node ESM testable).
 * Replaces artificial XP grinding with multidimensional capability evidence while preserving
 * 100% of earned Heritage Crests (Ranks I-XII), Auras, ceremonies, and AI.RI memories.
 */

import { ALL_KANJI } from '../data/kanjiCatalog';
import { IMMERSION_SNIPPETS } from '../data/livingImmersionData';
import { PARTICLE_LESSONS, SANDBOX_PUZZLES } from '../data/livingGrammarData';
import { allRoutes } from '../data/livingPlans';
import type { PlayerSaveData } from '../types/kanji';
import type {
  ActiveLaunchTarget,
  BreakthroughMemoryV1,
  ClaimedWaymarkRecord,
  LedgerEventV2,
  PortfolioFacetId,
  RadarFacetSummary,
  WaymarkStateV1,
} from '../types/lifelongProfile';
import { clampRolloverHour, computeStudyDayKey, DEFAULT_ROLLOVER_HOUR, getLocalTzOffsetMin } from './hlcClock';
import { isDeprecatedLegacyArena, resolveActiveKanjiStability } from './learningLedger';
import { LEGACY_CRESTS, MASTERY_RANK_PROFILES, type MasteryRankProfile } from './masteryRanks';
import { computeDelayedSurvivalBuckets, computeSevenFacetRadar } from './observatoryQueries';

export interface FacetMeta {
  id: PortfolioFacetId;
  kanji: string;
  label: string;
  jpLabel: string;
  accentHex: string;
  description: string;
  tierThresholds: readonly [number, number, number, number, number, number];
}

export const PORTFOLIO_FACET_META: Record<PortfolioFacetId, FacetMeta> = {
  orthography: {
    id: 'orthography',
    kanji: '字',
    label: 'Orthography & Writing',
    jpLabel: '書字・筆順',
    accentHex: '#f43f5e',
    description: 'KanjiVG stroke geometry, blind Kanken recall, and orthographic precision.',
    tierThresholds: [1, 10, 35, 100, 300, 750],
  },
  reading: {
    id: 'reading',
    kanji: '音',
    label: 'Readings & Prosody',
    jpLabel: '音訓・読解音',
    accentHex: '#a78bfa',
    description: 'Independent kun/on hiragana readings, compound shifts, and spoken listening.',
    tierThresholds: [3, 25, 80, 220, 600, 1400],
  },
  vocabulary: {
    id: 'vocabulary',
    kanji: '詞',
    label: 'Vocabulary & Lexicon',
    jpLabel: '語彙・運用',
    accentHex: '#38bdf8',
    description: 'Active compounds, Field Archive specimens, and living contemporary expressions.',
    tierThresholds: [5, 30, 100, 300, 800, 2000],
  },
  grammar: {
    id: 'grammar',
    kanji: '構',
    label: 'Grammar & Structure',
    jpLabel: '構文・助詞',
    accentHex: '#34d399',
    description: 'SOV architecture, particle contrasts, conjugation accuracy, and independent clause building.',
    tierThresholds: [2, 10, 25, 50, 85, 130],
  },
  comprehension: {
    id: 'comprehension',
    kanji: '読',
    label: 'Reading Comprehension',
    jpLabel: '読解・没入',
    accentHex: '#f59e0b',
    description: 'Unaided Japanese-only comprehension across real-world channels and i+1 media.',
    tierThresholds: [1, 8, 20, 40, 60, 100],
  },
  transfer: {
    id: 'transfer',
    kanji: '話',
    label: 'Contextual Transfer',
    jpLabel: '応用・転換',
    accentHex: '#fb7185',
    description: 'Unseen scenario adaptation, register shifting, and Kiwami zero-aid synthesis.',
    tierThresholds: [1, 6, 18, 35, 60, 100],
  },
  retention: {
    id: 'retention',
    kanji: '憶',
    label: 'Long-Term Retention',
    jpLabel: '長期記憶',
    accentHex: '#22d3ee',
    description: 'Delayed recall survival beyond 18h, 7d, 30d, and 90d+ without cramming.',
    tierThresholds: [3, 20, 75, 200, 500, 1200],
  },
};

export const FACET_TIER_NAMES = [
  'Uncharted',
  'Initiate',
  'Apprentice',
  'Practitioner',
  'Adept',
  'Specialist',
  'Sovereign',
] as const;

export interface FacetPortfolioEntry extends RadarFacetSummary {
  meta: FacetMeta;
  tierIndex: number; // 0..6
  tierLabel: (typeof FACET_TIER_NAMES)[number];
  nextTierGoal: number | null;
  progressToNextPct: number;
}

export interface WaymarkStatus {
  id: string;
  title: string;
  jpTitle: string;
  facet: PortfolioFacetId | 'synthesis';
  requirementText: string;
  current: number;
  goal: number;
  unlocked: boolean;
  claimed: boolean;
  claimedRecord?: ClaimedWaymarkRecord;
  airiMemoryJp: string;
  airiMemoryEn: string;
  accentHex: string;
  launchTarget: ActiveLaunchTarget;
}

export interface HeritageCrestArchive {
  frozenAtRank: number;
  highestLegacyRank: number;
  highestCareerRank: number;
  equippedCrestRank: number;
  earnedProfiles: MasteryRankProfile[];
  legacyProfiles: MasteryRankProfile[];
  preservedMilestones: NonNullable<PlayerSaveData['career']>['history'];
  preservedTitles: Array<{ id: string; label: string; earned: boolean; detail: string }>;
  preservedLegacyXp: number;
}

export interface MasteryPortfolioReport {
  facets: FacetPortfolioEntry[];
  waymarks: WaymarkStatus[];
  unclaimedWaymarksCount: number;
  claimedWaymarksCount: number;
  heritage: HeritageCrestArchive;
  breakthroughMemories: BreakthroughMemoryV1[];
  activeVerifiedKanji: number;
  kiwamiSealsCount: number;
  totalCatalogKanji: number;
}

export function createInitialWaymarkState(): WaymarkStateV1 {
  return {
    schema: 1,
    claimed: {},
    breakthroughMemories: [],
  };
}

export function getWaymarkState(save: PlayerSaveData): WaymarkStateV1 {
  return save.waymarks?.schema === 1 ? save.waymarks : createInitialWaymarkState();
}

export function computeHeritageCrestArchive(save: PlayerSaveData): HeritageCrestArchive {
  const highestLegacyRank = Math.max(
    1,
    save.profileMeta?.heritageSnapshot?.highestLegacyRank ?? 1,
    save.career?.legacy ?? 1
  );
  const highestCareerRank = Math.max(
    1,
    save.profileMeta?.heritageSnapshot?.highestCareerRank ?? 1,
    save.career?.rank ?? 1
  );
  const frozenAtRank = Math.min(12, Math.max(highestLegacyRank, highestCareerRank));
  const wm = getWaymarkState(save);
  const equippedCrestRank = Math.max(
    1,
    Math.min(frozenAtRank, wm.equippedHeritageCrestRank ?? frozenAtRank)
  );

  const kiwamiSeals = Object.values(save.progress ?? {}).filter((p) => p.mastered).length;
  const blindGraduated = Object.values(save.progress ?? {}).filter(
    (p) => (p.writingBlindExamPasses ?? 0) > 0
  ).length;
  const activeVerified = Object.values(save.progress ?? {}).filter((p) => {
    const a = resolveActiveKanjiStability(p);
    return a.hasActiveEvidence && (p.mastered || (p.correctCount >= 2 && (a.primaryStabilityDays ?? 0) >= 7));
  }).length;
  const joyoMastered = ALL_KANJI.filter((k) => k.stage !== 7 && save.progress[k.char]?.mastered).length;
  const frontierMastered = ALL_KANJI.filter((k) => k.stage === 7 && save.progress[k.char]?.mastered).length;
  const activeProduction = Object.values(save.progress ?? {}).filter(
    (p) => (p.typedReadings?.length ?? 0) > 0 || (p.typedWordIds?.length ?? 0) > 0 || (p.writingBlindFlawlessPasses ?? 0) > 0
  ).length;

  const preservedTitles = [
    { id: 'kiwami_adept', label: 'Kiwami Adept', earned: kiwamiSeals >= 10, detail: `${kiwamiSeals}/10 Kiwami seals` },
    { id: 'ink_master', label: 'Ink Master', earned: blindGraduated >= 10, detail: `${blindGraduated}/10 blind Kanken graduations` },
    { id: 'wordsmith', label: 'Wordsmith', earned: activeProduction >= 50, detail: `${activeProduction}/50 active productions` },
    { id: 'crucible_survivor', label: 'Crucible Survivor', earned: (save.survivalClears ?? 0) >= 1, detail: `${save.survivalClears ?? 0} Iron Crucible clears` },
    { id: 'verified_scholar', label: 'Enduring Archivist', earned: activeVerified >= 100, detail: `${activeVerified}/100 active verified kanji` },
    { id: 'joyo_archivist', label: 'Jōyō Archivist', earned: joyoMastered >= 2136, detail: `${joyoMastered}/2,136 Jōyō sealed` },
    { id: 'frontier_explorer', label: 'Frontier Explorer', earned: frontierMastered >= 91, detail: `${frontierMastered}/91 Frontier sealed` },
  ];

  return {
    frozenAtRank,
    highestLegacyRank,
    highestCareerRank,
    equippedCrestRank,
    earnedProfiles: MASTERY_RANK_PROFILES.slice(0, frozenAtRank),
    legacyProfiles: LEGACY_CRESTS.slice(0, highestLegacyRank),
    preservedMilestones: save.career?.history ?? [],
    preservedTitles,
    preservedLegacyXp: save.totalXp,
  };
}

export function computeMasteryPortfolio(
  save: PlayerSaveData,
  allEvents: readonly LedgerEventV2[] = [],
  nowMs: number = Date.now()
): MasteryPortfolioReport {
  const radar = computeSevenFacetRadar(save, allEvents, nowMs);
  const wmState = getWaymarkState(save);
  const delayed = computeDelayedSurvivalBuckets(allEvents);

  const facets: FacetPortfolioEntry[] = radar.map((r) => {
    const meta = PORTFOLIO_FACET_META[r.facet];
    let tierIndex = 0;
    for (let i = 0; i < meta.tierThresholds.length; i++) {
      if (r.demonstratedReach >= meta.tierThresholds[i]) tierIndex = i + 1;
    }
    const prevFloor = tierIndex === 0 ? 0 : meta.tierThresholds[tierIndex - 1];
    const nextTierGoal = tierIndex < meta.tierThresholds.length ? meta.tierThresholds[tierIndex] : null;
    const progressToNextPct =
      nextTierGoal === null
        ? 100
        : Math.max(
            0,
            Math.min(100, Math.round(((r.demonstratedReach - prevFloor) / Math.max(1, nextTierGoal - prevFloor)) * 100))
          );
    return {
      ...r,
      meta,
      tierIndex,
      tierLabel: FACET_TIER_NAMES[tierIndex],
      nextTierGoal,
      progressToNextPct,
    };
  });

  // Compute exact non-compensatory active evidence counts for all 14 Capability Waymarks
  let blindGraduations = 0;
  let activeVerifiedKanji = 0;
  let kiwamiSealsCount = 0;
  let kintsugiRecoveredCount = 0;
  let readingsZeroBlindspot = 0;

  for (const p of Object.values(save.progress ?? {})) {
    const active = resolveActiveKanjiStability(p);
    if ((p.writingBlindExamPasses ?? 0) > 0) blindGraduations += 1;
    if (p.mastered) kiwamiSealsCount += 1;
    if (active.hasActiveEvidence && (p.mastered || (p.correctCount >= 2 && (active.primaryStabilityDays ?? 0) >= 7))) {
      activeVerifiedKanji += 1;
    }
    if (
      active.hasActiveEvidence &&
      (p.wrongCount >= 2 || p.historicalStrugglePeak >= 2) &&
      (active.primaryStabilityDays ?? 0) >= 14
    ) {
      kintsugiRecoveredCount += 1;
    }
    if ((p.masteredReadings?.length ?? 0) >= 2 && (p.missedReadings?.length ?? 0) === 0) {
      readingsZeroBlindspot += 1;
    }
  }

  const livingTransferUnaided = allRoutes.filter(
    (r) => (save.living?.items[`${r.id}/transfer`]?.lastIndependent ?? 0) > 0
  ).length;
  const immersionUnaided = IMMERSION_SNIPPETS.filter(
    (s) => (save.living?.items[`${s.id}/immersion`]?.lastIndependent ?? 0) > 0
  ).length;
  const grammarMastered =
    Object.keys(save.living?.grammar?.quizzes ?? {}).length +
    Object.keys(save.living?.grammar?.puzzles ?? {}).length;
  const faConsolidated = (save.fieldArchive?.entries ?? []).filter(
    (e) => !e.deletedAt && e.srs.stabilityDays >= 14
  ).length;
  const faTotal = (save.fieldArchive?.entries ?? []).filter((e) => !e.deletedAt).length;

  const rollupDelayed18 = Object.values(save.ledger?.rollups ?? {}).reduce((s, r) => s + r.delayedRecalls[0], 0);
  const rollupDelayed7d = Object.values(save.ledger?.rollups ?? {}).reduce((s, r) => s + r.delayedRecalls[1], 0);
  const rollupDelayed30d = Object.values(save.ledger?.rollups ?? {}).reduce((s, r) => s + r.delayedRecalls[2], 0);
  const delayed18Total = Math.max(delayed.h18To7d.passed, rollupDelayed18);
  const delayed7dTotal = Math.max(delayed.d7To30d.passed, rollupDelayed7d);
  const delayed30dTotal = Math.max(delayed.d30To90d.passed, rollupDelayed30d);

  const activeDaysTotal = Object.values(save.ledger?.rollups ?? {}).filter(
    (r) => r.promptsTotal > 0 || r.activeSec > 0
  ).length;
  const activeRecordedEvents = allEvents.filter((e) => !isDeprecatedLegacyArena(e.arena)).length;
  const weeklySynthCount = Object.keys(save.rituals?.weeklySynthesis ?? {}).length;

  const defs: Array<Omit<WaymarkStatus, 'unlocked' | 'claimed' | 'claimedRecord'>> = [
    {
      id: 'wm_first_blind_ink',
      title: 'First Blind Ink',
      jpTitle: '初墨・無補助',
      facet: 'orthography',
      requirementText: 'Graduate 1 kanji in the Mode 4 Fude Blind Kanken Exam with zero guides.',
      current: blindGraduations,
      goal: 1,
      airiMemoryJp: '手本なしで一字を書き切った。視覚ではなく、手が形を覚えている証拠。',
      airiMemoryEn: 'You wrote a kanji cleanly from memory with zero visual guides. Your hand owns the geometry now.',
      accentHex: '#f43f5e',
      launchTarget: { kind: 'fude_dojo', stage: save.lastPlayedStage },
    },
    {
      id: 'wm_calligraphy_adept',
      title: 'Twenty-Stroke Discipline',
      jpTitle: '筆致二十字',
      facet: 'orthography',
      requirementText: 'Graduate 20 distinct kanji in Blind Kanken Exams.',
      current: blindGraduations,
      goal: 20,
      airiMemoryJp: '二十字の無補助合格。線の迷いが消え、筆順が構造として定着している。',
      airiMemoryEn: 'Twenty kanji graduated blind. Stroke order has moved from effortful tracing into structural recall.',
      accentHex: '#f43f5e',
      launchTarget: { kind: 'fude_dojo', stage: save.lastPlayedStage },
    },
    {
      id: 'wm_kana_voice',
      title: 'Zero Reading Blindspot',
      jpTitle: '音訓両立',
      facet: 'reading',
      requirementText: 'Prove multiple clean readings with zero open reading misses across 15 kanji.',
      current: readingsZeroBlindspot,
      goal: 15,
      airiMemoryJp: '意味だけでなく、日本語の響きそのもので十五字を掴んだ。良い基礎。',
      airiMemoryEn: 'Fifteen kanji anchored across multiple Japanese readings with zero open blindspots.',
      accentHex: '#a78bfa',
      launchTarget: { kind: 'mode1', stage: save.lastPlayedStage },
    },
    {
      id: 'wm_field_harvester',
      title: 'Living Field Collector',
      jpTitle: '言葉の採集者',
      facet: 'vocabulary',
      requirementText: 'Collect 10 real-world specimens in Field Archive.',
      current: faTotal,
      goal: 10,
      airiMemoryJp: '外の日本語から十語を採集した。教材の枠を越えて学び始めている。',
      airiMemoryEn: 'Ten real-world specimens harvested into your Field Archive. Your study now mirrors the Japanese you actually encounter.',
      accentHex: '#38bdf8',
      launchTarget: { kind: 'field_archive', tab: 'intake' },
    },
    {
      id: 'wm_field_consolidated',
      title: 'Consolidated Lexicon',
      jpTitle: '語彙定着',
      facet: 'vocabulary',
      requirementText: 'Consolidate 10 Field Archive words to S90 >= 14 days.',
      current: faConsolidated,
      goal: 10,
      airiMemoryJp: '採集した十語が二週間以上の記憶安定度に達した。もう借り物の語彙ではない。',
      airiMemoryEn: 'Ten harvested specimens have surpassed 14-day stability. They belong to your active vocabulary now.',
      accentHex: '#38bdf8',
      launchTarget: { kind: 'field_archive', tab: 'study' },
    },
    {
      id: 'wm_sentence_architect',
      title: 'Sentence Architect',
      jpTitle: '構文設計',
      facet: 'grammar',
      requirementText: `Master 10 Grammar Lab particle checks or sandbox puzzles (of ${PARTICLE_LESSONS.length + SANDBOX_PUZZLES.length}).`,
      current: grammarMastered,
      goal: 10,
      airiMemoryJp: '助詞と語順の仕組みを十項目突破した。文を部品ではなく構造で見られている。',
      airiMemoryEn: 'Ten Grammar Studio diagnostics mastered. You are reading Japanese sentence order as architecture instead of guesswork.',
      accentHex: '#34d399',
      launchTarget: { kind: 'living', tab: 'grammar' },
    },
    {
      id: 'wm_unaided_reader',
      title: 'Japanese-Only Reader',
      jpTitle: '日本語直読',
      facet: 'comprehension',
      requirementText: 'Complete 5 Immersion Feed readings cleanly without English assistance.',
      current: immersionUnaided,
      goal: 5,
      airiMemoryJp: '英語訳に頼らず五本の日本語を読み切った。文脈から意味を掴む力が育っている。',
      airiMemoryEn: 'Five real-world immersion reads solved unaided in Japanese. Translation crutches are steadily disappearing.',
      accentHex: '#f59e0b',
      launchTarget: { kind: 'living', tab: 'immersion' },
    },
    {
      id: 'wm_first_transfer',
      title: 'First Unseen Transfer',
      jpTitle: '初転移・自立',
      facet: 'transfer',
      requirementText: 'Pass 1 Living Japanese New Scene transfer unaided on first try.',
      current: livingTransferUnaided,
      goal: 1,
      airiMemoryJp: '初見の場面で自力の日本語を通した。暗記から運用へ、確かに一段上がった。',
      airiMemoryEn: 'You handled an unseen Japanese situation independently. That is the exact boundary between memorization and transfer.',
      accentHex: '#fb7185',
      launchTarget: { kind: 'living' },
    },
    {
      id: 'wm_ten_transfers',
      title: 'Situational Fluency Core',
      jpTitle: '場面転換十選',
      facet: 'transfer',
      requirementText: 'Complete 10 distinct Living Japanese unseen transfers independently.',
      current: livingTransferUnaided,
      goal: 10,
      airiMemoryJp: '十の異なる場面を自力で突破した。丁寧さも距離感も、状況に合わせて選べるようになっている。',
      airiMemoryEn: 'Ten distinct unseen scenes completed unaided. Register and phrasing are generalizing across real contexts.',
      accentHex: '#fb7185',
      launchTarget: { kind: 'living' },
    },
    {
      id: 'wm_overnight_anchor',
      title: 'Overnight Anchor',
      jpTitle: '翌朝定着',
      facet: 'retention',
      requirementText: 'Pass 10 genuinely delayed recalls after >= 18 hours away from the item.',
      current: delayed18Total,
      goal: 10,
      airiMemoryJp: '十八時間以上の間隔を空けて十回再現できた。短期記憶ではない、本物の記憶曲線。',
      airiMemoryEn: 'Ten clean recalls surviving overnight decay (>= 18h). This is real spacing consolidation, not same-day repetition.',
      accentHex: '#22d3ee',
      launchTarget: { kind: 'mode1', stage: save.lastPlayedStage },
    },
    {
      id: 'wm_week_survivor',
      title: 'Seven-Day Survivor',
      jpTitle: '七日記憶',
      facet: 'retention',
      requirementText: 'Pass 5 clean delayed recalls after >= 7 full days.',
      current: delayed7dTotal,
      goal: 5,
      airiMemoryJp: '一週間後の再確認を五回突破した。忘却の谷を越えた知識は、簡単には崩れない。',
      airiMemoryEn: 'Five clean recalls surviving a full week or longer. Memories crossing the seven-day ridge become genuinely durable.',
      accentHex: '#22d3ee',
      launchTarget: { kind: 'mode1', stage: save.lastPlayedStage },
    },
    {
      id: 'wm_month_keeper',
      title: 'Keeper of Thirty Days',
      jpTitle: '一月記憶守',
      facet: 'retention',
      requirementText: 'Pass 5 clean delayed recalls after >= 30 full days.',
      current: delayed30dTotal,
      goal: 5,
      airiMemoryJp: '三十日を越えてなお正確に引き出せた。これはもう、あなたの長期記憶に刻まれている。',
      airiMemoryEn: 'Five clean recalls after thirty days or more. That durability cannot be faked.',
      accentHex: '#22d3ee',
      launchTarget: { kind: 'mode1', stage: save.lastPlayedStage },
    },
    {
      id: 'wm_kintsugi_gold',
      title: 'Kintsugi Repair',
      jpTitle: '金継ぎ修復',
      facet: 'synthesis',
      requirementText: 'Recover 3 previously struggling kanji to active stability >= 14 days.',
      current: kintsugiRecoveredCount,
      goal: 3,
      airiMemoryJp: '何度も躓いた三字を、十四日以上の安定記憶へと修復した。傷の跡ほど強くなる。',
      airiMemoryEn: 'Three kanji that once caused repeated misses now hold 14+ days of stability. Repaired memories often outlast effortless ones.',
      accentHex: '#f5d076',
      launchTarget: { kind: 'mode1', stage: save.lastPlayedStage },
    },
    {
      id: 'wm_kiwami_bearer',
      title: 'Kiwami Seal Bearer',
      jpTitle: '極印継承',
      facet: 'synthesis',
      requirementText: 'Earn 1 Mode 3 Kiwami Seal through active contextual & blind mastery.',
      current: kiwamiSealsCount,
      goal: 1,
      airiMemoryJp: '極印を一つ刻んだ。読み、書き、文脈が一点で噛み合った結果。',
      airiMemoryEn: 'A Kiwami seal earned across reading shifts, blind strokes, and zero-aid synthesis.',
      accentHex: '#f5d076',
      launchTarget: { kind: 'mode3', stage: save.lastPlayedStage },
    },
    {
      id: 'wm_weekly_synthesis',
      title: 'Weekly Synthesis Circle',
      jpTitle: '週次統合達成',
      facet: 'synthesis',
      requirementText: 'Complete your first 4-active-day Weekly Synthesis Vignette with AI.RI.',
      current: weeklySynthCount,
      goal: 1,
      airiMemoryJp: '四日以上の積み重ねを経て、最初の週次統合を完了した。継続の質が上がっている。',
      airiMemoryEn: `First Weekly Synthesis completed across ${activeDaysTotal} recorded days and ${activeRecordedEvents} events.`,
      accentHex: '#38bdf8',
      launchTarget: { kind: 'mode1', stage: save.lastPlayedStage },
    },
  ];

  const waymarks: WaymarkStatus[] = defs.map((d) => {
    const claimedRecord = wmState.claimed[d.id];
    const unlocked = d.current >= d.goal || Boolean(claimedRecord);
    return {
      ...d,
      unlocked,
      claimed: Boolean(claimedRecord),
      ...(claimedRecord ? { claimedRecord } : {}),
    };
  });

  return {
    facets,
    waymarks,
    unclaimedWaymarksCount: waymarks.filter((w) => w.unlocked && !w.claimed).length,
    claimedWaymarksCount: waymarks.filter((w) => w.claimed).length,
    heritage: computeHeritageCrestArchive(save),
    breakthroughMemories: wmState.breakthroughMemories,
    activeVerifiedKanji,
    kiwamiSealsCount,
    totalCatalogKanji: ALL_KANJI.length,
  };
}

export function claimCapabilityWaymark(
  save: PlayerSaveData,
  waymarkId: string,
  allEvents: readonly LedgerEventV2[] = [],
  nowMs: number = Date.now()
): { save: PlayerSaveData; claimed: ClaimedWaymarkRecord | null; memory: BreakthroughMemoryV1 | null } {
  const report = computeMasteryPortfolio(save, allEvents, nowMs);
  const target = report.waymarks.find((w) => w.id === waymarkId);
  if (!target || !target.unlocked || target.claimed) {
    return { save, claimed: null, memory: null };
  }

  const rolloverHour = clampRolloverHour(save.profileMeta?.rolloverHour ?? DEFAULT_ROLLOVER_HOUR);
  const studyDay = computeStudyDayKey(nowMs, getLocalTzOffsetMin(nowMs), rolloverHour);

  const record: ClaimedWaymarkRecord = {
    id: target.id,
    claimedAt: nowMs,
    facet: target.facet,
    evidenceCount: target.current,
    airiMemoryJp: target.airiMemoryJp,
    airiMemoryEn: target.airiMemoryEn,
  };

  const memory: BreakthroughMemoryV1 = {
    id: `mem_waymark_${target.id}`,
    createdAt: nowMs,
    studyDay,
    kind: 'waymark',
    title: target.title,
    jpTitle: target.jpTitle,
    airiJp: target.airiMemoryJp,
    airiEn: target.airiMemoryEn,
    evidenceSummary: `${target.current}/${target.goal} verified · ${target.requirementText}`,
    relatedUris: [],
  };

  const prev = getWaymarkState(save);
  return {
    claimed: record,
    memory,
    save: {
      ...save,
      waymarks: {
        ...prev,
        claimed: {
          ...prev.claimed,
          [target.id]: record,
        },
        breakthroughMemories: [memory, ...prev.breakthroughMemories.filter((m) => m.id !== memory.id)],
      },
    },
  };
}

export function setEquippedHeritageCrestRank(
  save: PlayerSaveData,
  rankNumber: number
): PlayerSaveData {
  const archive = computeHeritageCrestArchive(save);
  const clamped = Math.max(1, Math.min(archive.frozenAtRank, Math.floor(rankNumber)));
  const prev = getWaymarkState(save);
  if (prev.equippedHeritageCrestRank === clamped) return save;
  return {
    ...save,
    waymarks: {
      ...prev,
      equippedHeritageCrestRank: clamped,
    },
  };
}
