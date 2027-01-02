/**
 * KUROGANE · Main Hub 12-Arena Intelligence & Semantic Notification Engine
 *
 * Pure TypeScript module (zero CSS/DOM imports; Node ESM testable).
 * Computes authoritative, ledger-grounded progress visualizations and semantic
 * notification badges for all 12 interactive arenas on the main Hub:
 *  - Exact 12 distinct neon accent identities (never normalized or muted).
 *  - Separate semantic notification layer independent of each arena's hue.
 *  - Real denominators, exposure vs mastery separation, zero fake data or
 *    hardcoded counts, graceful zero-progress states.
 */

import { ALL_KANJI, KANJI_BY_STAGE, STAGE_METADATA } from '../data/kanjiCatalog';
import { SENTENCE_FORGE_CHALLENGES } from '../data/livingConjugationCurriculum';
import { PARTICLE_LESSONS, PARTICLE_VERB_CONTRASTS } from '../data/livingGrammarData';
import { ALL_IMMERSION_ENCOUNTERS } from '../data/livingImmersionAcademy';
import { allRoutes as LIVING_ROUTES } from '../data/livingPlans';
import { LIVING_SENSE_LEXICON } from '../data/livingSenseLexicon';
import type { PlayerSaveData, StageNumber } from '../types/kanji';
import type { LedgerEventV2 } from '../types/lifelongProfile';
import { AIRI_CHAT_GOALS } from './airiChatEngine';
import { getFieldArchiveStats } from './fieldArchiveEngine';
import { fsrsRetrievability } from './fsrs45';
import { resolveActiveKanjiStability } from './learningLedger';
import { summarizeConjugationProgress } from './livingConjugationForge';
import { getTopGrammarWeaknesses, skill as livingSkill } from './livingJapanese';
import { getEligibleKanaSentences, summarizeKanaScriptMastery } from './mode1KanaEngine';
import { isKanjiAcquainted, SPECIALIZED_UNLOCK_THRESHOLD } from './scoring';
import { getRescueWorkshopAvailability } from './specializedSmartEngine';

const DAY_MS = 86_400_000;

export type HubArenaCardId =
  | 'kanji_forge'
  | 'hiragana_flow'
  | 'katakana_edge'
  | 'conjugation_forge'
  | 'sentence_forge'
  | 'particle_grammar'
  | 'sense_nuance'
  | 'talking_airi'
  | 'living_japanese'
  | 'fude_dojo'
  | 'airi_rescue'
  | 'field_archive';

export type HubNotificationTone =
  | 'due'
  | 'struggling'
  | 'new'
  | 'report'
  | 'archive_due';

export interface HubSemanticBadge {
  tone: HubNotificationTone;
  label: string;
  count?: number;
  title: string;
}

export type HubProgressKind = 'bar' | 'segments' | 'dots';

export interface HubArenaCardModel {
  id: HubArenaCardId;
  testId: string;
  targetId: string;
  title: string;
  jpLabel: string;
  subtitle: string;
  accentHex: string;
  glyph: string;
  glyphKind: 'kanji' | 'speech_bubble';
  progressKind: HubProgressKind;
  /** Primary mastery percentage [0..100] */
  progressPct: number;
  /** Optional exposure ratio [0..100] when exposure exceeds mastery */
  exposurePct?: number;
  segmentCount?: number;
  filledSegments?: number;
  metricText: string;
  detailTooltip: string;
  badge?: HubSemanticBadge;
  locked?: boolean;
  lockedReason?: string;
}

/**
 * Authoritative 12-Arena Neon Identity Palette (exact final-reference hex codes).
 * Never normalize or desaturate these into similar hues.
 */
export const ARENA_IDENTITY_PALETTE: Record<HubArenaCardId, string> = {
  kanji_forge: '#FF3648',
  hiragana_flow: '#14EAF2',
  katakana_edge: '#ED26DF',
  conjugation_forge: '#6554FF',
  sentence_forge: '#39EB65',
  particle_grammar: '#B3F241',
  sense_nuance: '#A34FFF',
  talking_airi: '#FF5AA0',
  living_japanese: '#248BFF',
  fude_dojo: '#FF8529',
  airi_rescue: '#FCE13A',
  field_archive: '#00C69B',
} as const;

const TOTAL_PARTICLE_QUIZ_ITEMS =
  PARTICLE_LESSONS.filter((l) => Boolean(l.quiz)).length +
  PARTICLE_VERB_CONTRASTS.reduce((sum, g) => sum + g.pairs.length, 0);

/**
 * Counts seen kanji whose active FSRS retrievability has decayed below 90%
 * (canonical `resolveActiveKanjiStability` + `fsrsRetrievability` formula).
 * Never counts unseen kanji as due.
 */
export function countDueActiveKanji(
  save: PlayerSaveData,
  nowMs: number = Date.now()
): number {
  let dueCount = 0;
  for (const p of Object.values(save.progress)) {
    if (!p || p.seenCount <= 0) continue;
    const active = resolveActiveKanjiStability(p);
    if (!active.hasActiveEvidence || active.primaryStabilityDays === null) continue;
    const lastTs = active.lastActiveTestedAt || p.lastSeenAt || 0;
    if (lastTs <= 0) continue;
    const elapsedDays = Math.max(0, (nowMs - lastTs) / DAY_MS);
    if (elapsedDays < 0.05) continue;
    const r = fsrsRetrievability(elapsedDays, active.primaryStabilityDays);
    if (r < 0.9) {
      dueCount += 1;
    }
  }
  return dueCount;
}

export interface BuildHubArenaCardsInput {
  save: PlayerSaveData;
  ledgerEvents?: readonly LedgerEventV2[];
  selectedStage: StageNumber;
  nowMs?: number;
}

export function buildHubArenaCardsModel({
  save,
  selectedStage,
  nowMs = Date.now(),
}: BuildHubArenaCardsInput): HubArenaCardModel[] {
  const stageMeta = STAGE_METADATA[selectedStage];
  const stageList = KANJI_BY_STAGE[selectedStage];

  // 1. Kanji Forge (selected stage progress + real FSRS due count across seen kanji)
  let stageAcquainted = 0;
  let stageSeen = 0;
  for (const k of stageList) {
    const p = save.progress[k.char];
    if (!p) continue;
    if (p.seenCount > 0) stageSeen += 1;
    if (isKanjiAcquainted(p)) stageAcquainted += 1;
  }
  const dueKanjiCount = countDueActiveKanji(save, nowMs);
  const kanjiBadge: HubSemanticBadge | undefined =
    dueKanjiCount > 0
      ? {
          tone: 'due',
          label: `${dueKanjiCount} due`,
          count: dueKanjiCount,
          title: `${dueKanjiCount} studied kanji due for FSRS retention review`,
        }
      : undefined;

  // 2. Hiragana Flow & 3. Katakana Edge (solid mastery vs seen exposure + newly unlocked sentences)
  const hiraMastery = summarizeKanaScriptMastery('hiragana', save.kanaProgress);
  const kataMastery = summarizeKanaScriptMastery('katakana', save.kanaProgress);
  const solvedKanaSentences = new Set(save.kanaProgress?.solvedSentenceIds ?? []);

  const hiraNewSentences = getEligibleKanaSentences('hiragana', save.kanaProgress, 'all').filter(
    (s) => !solvedKanaSentences.has(s.id)
  ).length;
  const hiraBadge: HubSemanticBadge | undefined =
    hiraMastery.weakSymbols.length > 0
      ? {
          tone: 'struggling',
          label: `${hiraMastery.weakSymbols.length} weak`,
          count: hiraMastery.weakSymbols.length,
          title: `${hiraMastery.weakSymbols.length} hiragana symbols need extra drill`,
        }
      : hiraNewSentences > 0
        ? {
            tone: 'new',
            label: `${hiraNewSentences} new`,
            count: hiraNewSentences,
            title: `${hiraNewSentences} unlocked hiragana sentences ready to build`,
          }
        : undefined;

  const kataNewSentences = getEligibleKanaSentences('katakana', save.kanaProgress, 'all').filter(
    (s) => !solvedKanaSentences.has(s.id)
  ).length;
  const kataBadge: HubSemanticBadge | undefined =
    kataMastery.weakSymbols.length > 0
      ? {
          tone: 'struggling',
          label: `${kataMastery.weakSymbols.length} weak`,
          count: kataMastery.weakSymbols.length,
          title: `${kataMastery.weakSymbols.length} katakana symbols need extra drill`,
        }
      : kataNewSentences > 0
        ? {
            tone: 'new',
            label: `${kataNewSentences} new`,
            count: kataNewSentences,
            title: `${kataNewSentences} unlocked katakana loanword sentences ready`,
          }
        : undefined;

  // 4. Conjugation Forge & 5. Sentence Forge
  const conjSummary = summarizeConjugationProgress(save);
  const conjSegments = Math.max(1, conjSummary.moduleTotal);
  const conjFilled = Math.min(conjSegments, conjSummary.modulesChecked);
  const conjBadge: HubSemanticBadge | undefined =
    conjSummary.totalAttempts >= 5 && conjSummary.accuracyPct < 70
      ? {
          tone: 'struggling',
          label: `${conjSummary.accuracyPct}% acc`,
          title: `Recent conjugation accuracy is ${conjSummary.accuracyPct}% - focus drill recommended`,
        }
      : undefined;

  const totalSentences = Math.max(1, SENTENCE_FORGE_CHALLENGES.length);
  const sentencePct = Math.min(100, (conjSummary.sentencesSolved / totalSentences) * 100);
  const sentenceSegments = 8;
  const sentenceFilled =
    conjSummary.sentencesSolved > 0
      ? Math.max(1, Math.min(sentenceSegments, Math.round((conjSummary.sentencesSolved / totalSentences) * sentenceSegments)))
      : 0;

  // 6. Particle & Grammar
  const quizMap = save.living?.grammar?.quizzes ?? {};
  const clearedParticles = Math.min(TOTAL_PARTICLE_QUIZ_ITEMS, Object.keys(quizMap).length);
  const grammarWeaknesses = getTopGrammarWeaknesses(save, 6).filter((w) => w.misses > 0);
  const particleBadge: HubSemanticBadge | undefined =
    grammarWeaknesses.length > 0
      ? {
          tone: 'due',
          label: `${grammarWeaknesses.length} due`,
          count: grammarWeaknesses.length,
          title: `${grammarWeaknesses.length} grammar trap${grammarWeaknesses.length === 1 ? '' : 's'} queued for targeted review`,
        }
      : undefined;

  // 7. Sense & Nuance Drill
  const learnedSenseEntries = Object.values(save.living?.learnedSenses ?? {});
  const verifiedSenses = learnedSenseEntries.filter((v) => v.cleanPasses > 0).length;
  const exposedSenses = learnedSenseEntries.length;
  const shakySenses = learnedSenseEntries.filter((v) => v.cleanPasses === 0 && v.attempts > 0).length;
  const totalSenses = Math.max(1, LIVING_SENSE_LEXICON.length);
  const senseDots = 10;
  const senseFilled =
    verifiedSenses > 0
      ? Math.max(1, Math.min(senseDots, Math.round((verifiedSenses / totalSenses) * senseDots)))
      : 0;
  const senseBadge: HubSemanticBadge | undefined =
    shakySenses > 0
      ? {
          tone: 'due',
          label: `${shakySenses} due`,
          count: shakySenses,
          title: `${shakySenses} exposed lexical senses awaiting clean verification`,
        }
      : undefined;

  // 8. Talking with AI.RI
  const airiChats = save.airiConversations ?? [];
  const completedReports = airiChats.filter(
    (c) => c.analysisStatus !== 'unavailable' && c.analysisStatus !== 'empty'
  );
  const achievedGoalTitles = new Set(
    completedReports
      .filter((c) => c.goalStatus === 'achieved' && c.goalTitle)
      .map((c) => c.goalTitle as string)
  );
  const totalGoals = Math.max(1, AIRI_CHAT_GOALS.length);
  const airiGoalPct = Math.round((achievedGoalTitles.size / totalGoals) * 100);
  const airiBadge: HubSemanticBadge | undefined =
    completedReports.length > 0
      ? {
          tone: 'report',
          label: 'Report ready',
          count: completedReports.length,
          title: `${completedReports.length} saved AI.RI conversation report${completedReports.length === 1 ? '' : 's'} available`,
        }
      : undefined;

  // 9. Living Japanese
  const completedRoutes = LIVING_ROUTES.filter((r) => livingSkill(save, r, 'transfer')?.complete).length;
  const inProgressRoutes = LIVING_ROUTES.filter((r) => {
    const s = livingSkill(save, r, 'transfer');
    return Boolean(s && s.attempts > 0 && !s.complete);
  }).length;
  const immersionRead = ALL_IMMERSION_ENCOUNTERS.filter((s) =>
    Boolean(save.living?.items[`${s.id}/immersion`]?.complete)
  ).length;
  const totalLivingUnits = Math.max(1, LIVING_ROUTES.length + ALL_IMMERSION_ENCOUNTERS.length);
  const livingPct = Math.round(((completedRoutes + immersionRead) / totalLivingUnits) * 100);
  const livingBadge: HubSemanticBadge | undefined =
    inProgressRoutes > 0
      ? {
          tone: 'due',
          label: `${inProgressRoutes} active`,
          count: inProgressRoutes,
          title: `${inProgressRoutes} in-progress Living Japanese route${inProgressRoutes === 1 ? '' : 's'}`,
        }
      : undefined;

  // 10. Fude Calligraphy Dojo
  const allProgress = Object.values(save.progress);
  const fudeGraduated = allProgress.filter((p) => (p.writingBlindExamPasses ?? 0) > 0).length;
  const totalAcquainted = allProgress.filter((p) => isKanjiAcquainted(p)).length;
  const fudeDenom = totalAcquainted > 0 ? Math.max(totalAcquainted, fudeGraduated) : 0;
  const fudePct = fudeDenom > 0 ? Math.min(100, (fudeGraduated / fudeDenom) * 100) : 0;
  const fudeMetricText = fudeDenom > 0 ? `${fudeGraduated} / ${fudeDenom}` : '0 Sumi';
  const fudeUnfinished = allProgress.filter(
    (p) =>
      ((p.writingDrillReps ?? 0) > 0 || (p.writingBlindExamAttempts ?? 0) > 0) &&
      (p.writingBlindExamPasses ?? 0) === 0
  ).length;
  const fudeBadge: HubSemanticBadge | undefined =
    fudeUnfinished > 0
      ? {
          tone: 'due',
          label: `${fudeUnfinished} due`,
          count: fudeUnfinished,
          title: `${fudeUnfinished} practiced kanji ready for Blind Exam graduation`,
        }
      : undefined;

  // 11. AI.RI Rescue Workshop
  const rescue = getRescueWorkshopAvailability(ALL_KANJI, save);
  const rescueDenom = rescue.savedCount + rescue.active.length;
  const rescuePct =
    rescue.savedCount > 0 && rescueDenom > 0
      ? Math.min(100, Math.round((rescue.savedCount / rescueDenom) * 100))
      : 0;
  const rescueBadge: HubSemanticBadge | undefined =
    rescue.active.length > 0
      ? {
          tone: 'struggling',
          label: `${rescue.active.length} struggling`,
          count: rescue.active.length,
          title: `${rescue.active.length} struggling kanji flagged for AI.RI Rescue`,
        }
      : undefined;

  // 12. Field Archive
  const fieldStats = getFieldArchiveStats(save, nowMs);
  const fieldPct =
    fieldStats.total > 0 ? Math.min(100, (fieldStats.mastered / fieldStats.total) * 100) : 0;
  const fieldMetricText =
    fieldStats.total > 0 ? `${fieldStats.mastered} / ${fieldStats.total}` : '0 saved';
  const fieldBadge: HubSemanticBadge | undefined =
    fieldStats.due > 0
      ? {
          tone: 'archive_due',
          label: `${fieldStats.due} due`,
          count: fieldStats.due,
          title: `${fieldStats.due} Field Archive specimen${fieldStats.due === 1 ? '' : 's'} due for FSRS review`,
        }
      : undefined;

  return [
    {
      id: 'kanji_forge',
      testId: 'hub-open-kanji-forge',
      targetId: 'mode-1',
      title: 'Kanji Forge',
      jpLabel: '漢字鍛錬',
      subtitle: 'Build & master kanji',
      accentHex: ARENA_IDENTITY_PALETTE.kanji_forge,
      glyph: '漢',
      glyphKind: 'kanji',
      progressKind: 'bar',
      progressPct: Math.min(100, (stageAcquainted / Math.max(1, stageList.length)) * 100),
      exposurePct: Math.min(100, (stageSeen / Math.max(1, stageList.length)) * 100),
      metricText: `${stageAcquainted} / ${stageList.length}`,
      detailTooltip: `${stageMeta.title}: ${stageAcquainted} acquainted, ${stageSeen} seen of ${stageList.length} kanji`,
      badge: kanjiBadge,
    },
    {
      id: 'hiragana_flow',
      testId: 'hub-launch-hiragana',
      targetId: 'card-hiragana-forge',
      title: 'Hiragana Flow',
      jpLabel: 'ひらがな鍛錬',
      subtitle: 'Learn & review hiragana',
      accentHex: ARENA_IDENTITY_PALETTE.hiragana_flow,
      glyph: 'あ',
      glyphKind: 'kanji',
      progressKind: 'bar',
      progressPct: Math.min(100, (hiraMastery.solid / Math.max(1, hiraMastery.total)) * 100),
      exposurePct: Math.min(100, (hiraMastery.seen / Math.max(1, hiraMastery.total)) * 100),
      metricText: `${hiraMastery.solid} / ${hiraMastery.total}`,
      detailTooltip: `${hiraMastery.solid} solid, ${hiraMastery.seen} seen of ${hiraMastery.total} hiragana`,
      badge: hiraBadge,
    },
    {
      id: 'katakana_edge',
      testId: 'hub-launch-katakana',
      targetId: 'card-katakana-forge',
      title: 'Katakana Edge',
      jpLabel: 'カタカナ鍛錬',
      subtitle: 'Learn & drill katakana',
      accentHex: ARENA_IDENTITY_PALETTE.katakana_edge,
      glyph: 'ア',
      glyphKind: 'kanji',
      progressKind: 'bar',
      progressPct: Math.min(100, (kataMastery.solid / Math.max(1, kataMastery.total)) * 100),
      exposurePct: Math.min(100, (kataMastery.seen / Math.max(1, kataMastery.total)) * 100),
      metricText: `${kataMastery.solid} / ${kataMastery.total}`,
      detailTooltip: `${kataMastery.solid} solid, ${kataMastery.seen} seen of ${kataMastery.total} katakana`,
      badge: kataBadge,
    },
    {
      id: 'conjugation_forge',
      testId: 'hub-open-conjugation-arena',
      targetId: 'card-conjugation-forge',
      title: 'Conjugation Forge',
      jpLabel: '活用鍛錬',
      subtitle: 'Train verb & adjective forms',
      accentHex: ARENA_IDENTITY_PALETTE.conjugation_forge,
      glyph: '活',
      glyphKind: 'kanji',
      progressKind: 'segments',
      progressPct: Math.min(100, (conjFilled / conjSegments) * 100),
      segmentCount: conjSegments,
      filledSegments: conjFilled,
      metricText: `${conjFilled} / ${conjSegments}`,
      detailTooltip: `${conjFilled} of ${conjSegments} modules cleared (${conjSummary.cleanPasses} clean inflections)`,
      badge: conjBadge,
    },
    {
      id: 'sentence_forge',
      testId: 'hub-open-sentence-forge',
      targetId: 'card-sentence-forge',
      title: 'Sentence Forge',
      jpLabel: '文構築道場',
      subtitle: 'Build natural Japanese sentences',
      accentHex: ARENA_IDENTITY_PALETTE.sentence_forge,
      glyph: '文',
      glyphKind: 'kanji',
      progressKind: 'segments',
      progressPct: sentencePct,
      segmentCount: sentenceSegments,
      filledSegments: sentenceFilled,
      metricText: `${conjSummary.sentencesSolved} / ${totalSentences}`,
      detailTooltip: `${conjSummary.sentencesSolved} of ${totalSentences} natural sentences forged`,
    },
    {
      id: 'particle_grammar',
      testId: 'hub-open-particle-arena',
      targetId: 'card-particle-arena',
      title: 'Particle & Grammar',
      jpLabel: '助詞道場',
      subtitle: 'Master particles & core grammar',
      accentHex: ARENA_IDENTITY_PALETTE.particle_grammar,
      glyph: '助',
      glyphKind: 'kanji',
      progressKind: 'bar',
      progressPct: Math.min(100, (clearedParticles / Math.max(1, TOTAL_PARTICLE_QUIZ_ITEMS)) * 100),
      metricText: `${clearedParticles} / ${TOTAL_PARTICLE_QUIZ_ITEMS}`,
      detailTooltip: `${clearedParticles} of ${TOTAL_PARTICLE_QUIZ_ITEMS} particle & contrast checks cleared`,
      badge: particleBadge,
    },
    {
      id: 'sense_nuance',
      testId: 'hub-open-sense-arena',
      targetId: 'card-sense-arena',
      title: 'Sense & Nuance Drill',
      jpLabel: '語感道場',
      subtitle: 'Sharpen meaning & usage',
      accentHex: ARENA_IDENTITY_PALETTE.sense_nuance,
      glyph: '語',
      glyphKind: 'kanji',
      progressKind: 'dots',
      progressPct: Math.min(100, (verifiedSenses / totalSenses) * 100),
      exposurePct: Math.min(100, (exposedSenses / totalSenses) * 100),
      segmentCount: senseDots,
      filledSegments: senseFilled,
      metricText: `${verifiedSenses} / ${totalSenses}`,
      detailTooltip: `${verifiedSenses} verified, ${exposedSenses} exposed of ${totalSenses} lexical senses`,
      badge: senseBadge,
    },
    {
      id: 'talking_airi',
      testId: 'hub-open-talking-airi',
      targetId: 'talking-with-airi-card',
      title: 'Talking with AI.RI',
      jpLabel: 'AI.RI会話',
      subtitle: 'Chat, get feedback & improve',
      accentHex: ARENA_IDENTITY_PALETTE.talking_airi,
      glyph: '話',
      glyphKind: 'speech_bubble',
      progressKind: 'bar',
      progressPct: airiGoalPct,
      metricText: `${airiGoalPct}%`,
      detailTooltip: `${achievedGoalTitles.size}/${totalGoals} conversation goals achieved (${completedReports.length} saved reports)`,
      badge: airiBadge,
    },
    {
      id: 'living_japanese',
      testId: 'living-open',
      targetId: 'living-japanese-card',
      title: 'Living Japanese',
      jpLabel: '生きた日本語',
      subtitle: 'Use Japanese in real situations',
      accentHex: ARENA_IDENTITY_PALETTE.living_japanese,
      glyph: '生',
      glyphKind: 'kanji',
      progressKind: 'bar',
      progressPct: livingPct,
      metricText: `${livingPct}%`,
      detailTooltip: `${completedRoutes}/${LIVING_ROUTES.length} routes completed, ${immersionRead}/${ALL_IMMERSION_ENCOUNTERS.length} immersion encounters read`,
      badge: livingBadge,
    },
    {
      id: 'fude_dojo',
      testId: 'enter-fude-dojo-btn',
      targetId: 'mode-4-fude-dojo',
      title: 'Fude Calligraphy Dojo',
      jpLabel: '筆道場',
      subtitle: 'Practice Japanese calligraphy',
      accentHex: ARENA_IDENTITY_PALETTE.fude_dojo,
      glyph: '筆',
      glyphKind: 'kanji',
      progressKind: 'bar',
      progressPct: fudePct,
      metricText: fudeMetricText,
      detailTooltip:
        fudeDenom > 0
          ? `${fudeGraduated} Sumi blind-exam graduations out of ${fudeDenom} acquainted kanji`
          : 'No blind-exam Sumi graduations yet',
      badge: fudeBadge,
    },
    {
      id: 'airi_rescue',
      testId: 'start-specialized-btn',
      targetId: 'card-rescue-workshop',
      title: 'AI.RI Rescue Workshop',
      jpLabel: '金継ぎ修復',
      subtitle: rescue.unlocked
        ? 'Target weak points with AI.RI'
        : `Flag ${SPECIALIZED_UNLOCK_THRESHOLD} kanji to unlock (${rescue.active.length}/${SPECIALIZED_UNLOCK_THRESHOLD})`,
      accentHex: ARENA_IDENTITY_PALETTE.airi_rescue,
      glyph: '修',
      glyphKind: 'kanji',
      progressKind: 'bar',
      progressPct: rescuePct,
      metricText: `${rescue.savedCount} saved`,
      detailTooltip: rescue.unlocked
        ? `${rescue.savedCount} saved rescue sentences, ${rescue.active.length} flagged struggling kanji`
        : `Unlocks once ${SPECIALIZED_UNLOCK_THRESHOLD} struggling kanji are flagged`,
      badge: rescueBadge,
      locked: !rescue.unlocked,
      lockedReason: rescue.unlocked
        ? undefined
        : `Flag ${SPECIALIZED_UNLOCK_THRESHOLD} kanji to unlock (${rescue.active.length}/${SPECIALIZED_UNLOCK_THRESHOLD})`,
    },
    {
      id: 'field_archive',
      testId: 'field-archive-open',
      targetId: 'card-field-archive',
      title: 'Field Archive',
      jpLabel: '言葉の採集',
      subtitle: 'Review saved notes & materials',
      accentHex: ARENA_IDENTITY_PALETTE.field_archive,
      glyph: '紙',
      glyphKind: 'kanji',
      progressKind: 'bar',
      progressPct: fieldPct,
      metricText: fieldMetricText,
      detailTooltip:
        fieldStats.total > 0
          ? `${fieldStats.mastered} mastered of ${fieldStats.total} saved specimens (${fieldStats.due} due)`
          : 'No Field Archive specimens collected yet',
      badge: fieldBadge,
    },
  ];
}
