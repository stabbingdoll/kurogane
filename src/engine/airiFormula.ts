import {
  getKanjiCompoundLinks,
  type KanjiCompoundLink,
} from '../data/kanjiStructureGraph';
import { getUnifiedReadings } from '../data/sentenceEngine';
import {
  AiriArchetypeId,
  AiriDebriefSnapshot,
  AiriMemoryProfile,
  AiriMoodId,
  AiriOutfitId,
  GameMode,
  KanjiEntry,
  KanjiProgress,
  Mode1ActiveRecallTarget,
  Mode1HiraganaTarget,
  Mode1QuestionPromptType,
  Mode1QuestionVariant,
  Mode2WordMemory,
  SessionResultItem,
  SessionRecord,
  StageNumber,
} from '../types/kanji';
import { evaluateLiveKanjiAura2 } from './aura2Engine';
import { evaluateMode1KanjiPsychometrics } from './mode1SmartEngine';
import {
  AIRI_MAX_COACHING_STEPS,
  buildAiriGroundTruthContext,
  composeAiriCoachingStep,
  composeAiriHesitationNudge,
  composeAuraEvolutionSpeech,
  composeCardOpeningSpeech,
  composeCardResolvedSpeech,
  composeForgeReaction,
  composeSelectiveElimination,
  composeSessionEndDebrief,
  composeSessionStartSpeech,
  composeSingleChoicePartialCorrect,
  composeSingleChoiceWrongReaction,
  getNextCoachingPromptLabel,
  type AiriCoachingStepNumber,
  type AiriCoachingStepResult,
  type AiriContextClass,
  type AiriEliminationResult,
  type AiriGroundTruthContext,
  type AiriSpeechPacket,
} from './airi/airiAgentEngine';
import {
  DEADPAN_SAFE_MOODS,
  isSmilingAiriMood,
  RARE_EARNED_SMILE_MOODS,
  resolveAiriSpritePath,
  selectAiriExpression,
} from './airi/airiChibiController';
import {
  createDefaultBehaviorProfile,
  normalizeBehaviorProfile,
  predictKanjiReadiness,
  resolveKanjiEncounterMemory,
  resolveSharedCastEncounters,
  SHARED_CAST_COMPANIONS,
  updateBehaviorProfileFromCard,
} from './airi/airiMemoryProfile';
import {
  buildActiveSpoilerFilter,
  enforceAiriVoice,
  hasBannedCliche,
  hasEmDash,
  stripEmDashes,
} from './airi/airiVoiceValidator';

// =============================================================================
// 1. MULTI-OUTFIT & 12-EXPRESSION SPRITE REGISTRY (STRICT DEADPAN DEFAULTS)
// =============================================================================

export interface AiriOutfitMeta {
  id: AiriOutfitId;
  name: string;
  shortName: string;
  jpName: string;
  tagline: string;
  accentHex: string;
}

export const AIRI_OUTFIT_ORDER: AiriOutfitId[] = [
  'tactical_operator',
  'casual_tech',
  'white_dress',
  'cyber_academy',
  'midnight_lounge',
  'shrine_cyber',
  'stargazer_coat',
];

export const AIRI_OUTFITS: Record<AiriOutfitId, AiriOutfitMeta> = {
  tactical_operator: {
    id: 'tactical_operator',
    name: 'Tactical Operator',
    shortName: 'Tactical',
    jpName: 'タクティカル',
    tagline: 'Signature double-breasted white coat & holo-tablet',
    accentHex: '#38bdf8',
  },
  casual_tech: {
    id: 'casual_tech',
    name: 'Casual Tech-Blazer',
    shortName: 'Tech',
    jpName: 'カジュアル',
    tagline: 'Twin-tails, cropped tech blazer & field datapad',
    accentHex: '#7dd3fc',
  },
  white_dress: {
    id: 'white_dress',
    name: 'Casual White Dress',
    shortName: 'Dress',
    jpName: 'ドレス',
    tagline: 'Off-duty sleeveless white sundress & sheer shawl',
    accentHex: '#e0f2fe',
  },
  cyber_academy: {
    id: 'cyber_academy',
    name: 'Cyber Academy',
    shortName: 'Academy',
    jpName: 'アカデミー',
    tagline: 'Short silver bob-cut, obsidian blazer & cyan ribbon',
    accentHex: '#a5b4fc',
  },
  midnight_lounge: {
    id: 'midnight_lounge',
    name: 'Midnight Lounge',
    shortName: 'Midnight',
    jpName: '深夜',
    tagline: '2 AM obsidian-cyan hoodie & calm quiet watch',
    accentHex: '#67e8f9',
  },
  shrine_cyber: {
    id: 'shrine_cyber',
    name: 'Neo-Shrine Hakama',
    shortName: 'Shrine',
    jpName: '電脳巫女',
    tagline: 'Cyber-Shinto white haori, sapphire hakama & mizuhiki ribbon',
    accentHex: '#7dd3fc',
  },
  stargazer_coat: {
    id: 'stargazer_coat',
    name: 'Celestial Astral',
    shortName: 'Astral',
    jpName: '星詠み',
    tagline: 'High side-ponytail, midnight starry capelet & starlight trim',
    accentHex: '#c4b5fd',
  },
};

export interface AiriMoodMeta {
  id: AiriMoodId;
  jpLabel: string;
  shortLabel: string;
  emoteJp: string;
  archetypeAffinity: AiriArchetypeId;
  animClass: string;
  accentHex: string;
  auraColor: string;
  borderClass: string;
}

export const AIRI_MOOD_ORDER: AiriMoodId[] = [
  'idle_deadpan',
  'neural_sync',
  'thinking_scan',
  'aura_focus',
  'explain_holo',
  'shared_memory',
  'noise_dismiss',
  'crucible_stance',
  'deadpan_tease',
  'quiet_sigh',
  'flustered_sweat',
  'tactical_alert',
  'solemn_vow',
  'curious_tilt',
  'quiet_approve',
  'reluctant_praise',
  'sparkle_surge',
  'gentle_care',
  'midnight_coffee',
];

export const AIRI_MOOD_META: Record<AiriMoodId, AiriMoodMeta> = {
  idle_deadpan: {
    id: 'idle_deadpan',
    jpLabel: '待機',
    shortLabel: '待機',
    emoteJp: '……見てる',
    archetypeAffinity: 'origami',
    animClass: 'airi-anim-idle',
    accentHex: '#7dd3fc',
    auraColor: 'rgba(56, 189, 248, 0.16)',
    borderClass: 'border-[#38bdf8]/30',
  },
  thinking_scan: {
    id: 'thinking_scan',
    jpLabel: '解析中',
    shortLabel: '解析',
    emoteJp: '解析中…',
    archetypeAffinity: 'origami',
    animClass: 'airi-anim-scan',
    accentHex: '#38bdf8',
    auraColor: 'rgba(56, 189, 248, 0.24)',
    borderClass: 'border-[#38bdf8]/45',
  },
  explain_holo: {
    id: 'explain_holo',
    jpLabel: '解説',
    shortLabel: '解説',
    emoteJp: 'ヒント展開',
    archetypeAffinity: 'mashiro',
    animClass: 'airi-anim-explain',
    accentHex: '#67e8f9',
    auraColor: 'rgba(103, 232, 249, 0.28)',
    borderClass: 'border-[#67e8f9]/55',
  },
  deadpan_tease: {
    id: 'deadpan_tease',
    jpLabel: 'ジト目',
    shortLabel: 'ジト目',
    emoteJp: '……じーっ',
    archetypeAffinity: 'tsukiko',
    animClass: 'airi-anim-tease',
    accentHex: '#c4b5fd',
    auraColor: 'rgba(167, 139, 250, 0.22)',
    borderClass: 'border-[#a78bfa]/45',
  },
  flustered_sweat: {
    id: 'flustered_sweat',
    jpLabel: '焦り',
    shortLabel: '汗っ',
    emoteJp: '……っ',
    archetypeAffinity: 'tsukiko',
    animClass: 'airi-anim-sweat',
    accentHex: '#fda4af',
    auraColor: 'rgba(251, 113, 133, 0.22)',
    borderClass: 'border-[#fb7185]/45',
  },
  tactical_alert: {
    id: 'tactical_alert',
    jpLabel: '警戒',
    shortLabel: '警戒',
    emoteJp: '焦点修正',
    archetypeAffinity: 'origami',
    animClass: 'airi-anim-alert',
    accentHex: '#fbbf24',
    auraColor: 'rgba(245, 158, 11, 0.26)',
    borderClass: 'border-[#f59e0b]/55',
  },
  quiet_approve: {
    id: 'quiet_approve',
    jpLabel: '確認済み',
    shortLabel: '承認',
    emoteJp: '計算通り。',
    archetypeAffinity: 'origami',
    animClass: 'airi-anim-approve',
    accentHex: '#68e6b0',
    auraColor: 'rgba(46, 196, 134, 0.22)',
    borderClass: 'border-[#2ec486]/45',
  },
  reluctant_praise: {
    id: 'reluctant_praise',
    jpLabel: '見直し',
    shortLabel: '照れ',
    emoteJp: '……悪くない',
    archetypeAffinity: 'tsukiko',
    animClass: 'airi-anim-praise',
    accentHex: '#f5d076',
    auraColor: 'rgba(245, 208, 118, 0.24)',
    borderClass: 'border-[#f5d076]/50',
  },
  sparkle_surge: {
    id: 'sparkle_surge',
    jpLabel: '共鳴★',
    shortLabel: '共鳴',
    emoteJp: '見抜いたね',
    archetypeAffinity: 'mashiro',
    animClass: 'airi-anim-sparkle',
    accentHex: '#f5d076',
    auraColor: 'rgba(56, 189, 248, 0.34)',
    borderClass: 'border-[#f5d076]/65',
  },
  gentle_care: {
    id: 'gentle_care',
    jpLabel: '寄り添い',
    shortLabel: '安心',
    emoteJp: '大丈夫……',
    archetypeAffinity: 'kanade',
    animClass: 'airi-anim-care',
    accentHex: '#93c5fd',
    auraColor: 'rgba(147, 197, 253, 0.22)',
    borderClass: 'border-[#93c5fd]/45',
  },
  midnight_coffee: {
    id: 'midnight_coffee',
    jpLabel: '深夜',
    shortLabel: '珈琲',
    emoteJp: '……まだ起きてるの？',
    archetypeAffinity: 'kanade',
    animClass: 'airi-anim-coffee',
    accentHex: '#a5f3fc',
    auraColor: 'rgba(103, 232, 249, 0.22)',
    borderClass: 'border-[#67e8f9]/45',
  },
  curious_tilt: {
    id: 'curious_tilt',
    jpLabel: '注目',
    shortLabel: 'こっち',
    emoteJp: '……こっち',
    archetypeAffinity: 'mashiro',
    animClass: 'airi-anim-curious',
    accentHex: '#bae6fd',
    auraColor: 'rgba(186, 230, 253, 0.22)',
    borderClass: 'border-[#bae6fd]/45',
  },
  neural_sync: {
    id: 'neural_sync',
    jpLabel: '思考同期',
    shortLabel: '同期',
    emoteJp: '……解析中',
    archetypeAffinity: 'origami',
    animClass: 'airi-anim-neural',
    accentHex: '#38bdf8',
    auraColor: 'rgba(56, 189, 248, 0.28)',
    borderClass: 'border-[#38bdf8]/50',
  },
  aura_focus: {
    id: 'aura_focus',
    jpLabel: '共鳴集中',
    shortLabel: '結晶',
    emoteJp: '本質、見て。',
    archetypeAffinity: 'mashiro',
    animClass: 'airi-anim-sketch',
    accentHex: '#67e8f9',
    auraColor: 'rgba(103, 232, 249, 0.28)',
    borderClass: 'border-[#67e8f9]/55',
  },
  crucible_stance: {
    id: 'crucible_stance',
    jpLabel: '試練態勢',
    shortLabel: '試練',
    emoteJp: '本気で行くよ',
    archetypeAffinity: 'origami',
    animClass: 'airi-anim-alert',
    accentHex: '#fb7185',
    auraColor: 'rgba(251, 113, 133, 0.24)',
    borderClass: 'border-[#fb7185]/50',
  },
  shared_memory: {
    id: 'shared_memory',
    jpLabel: '記憶照合',
    shortLabel: '記憶',
    emoteJp: '……覚えてる',
    archetypeAffinity: 'tsukiko',
    animClass: 'airi-anim-memory',
    accentHex: '#c4b5fd',
    auraColor: 'rgba(196, 181, 253, 0.22)',
    borderClass: 'border-[#c4b5fd]/45',
  },
  noise_dismiss: {
    id: 'noise_dismiss',
    jpLabel: 'ノイズ除外',
    shortLabel: '除外',
    emoteJp: 'ノイズ除外。',
    archetypeAffinity: 'origami',
    animClass: 'airi-anim-dismiss',
    accentHex: '#38bdf8',
    auraColor: 'rgba(56, 189, 248, 0.26)',
    borderClass: 'border-[#38bdf8]/50',
  },
  quiet_sigh: {
    id: 'quiet_sigh',
    jpLabel: 'ため息',
    shortLabel: 'はぁ…',
    emoteJp: '……はぁ',
    archetypeAffinity: 'kanade',
    animClass: 'airi-anim-sigh',
    accentHex: '#94a3b8',
    auraColor: 'rgba(148, 163, 184, 0.20)',
    borderClass: 'border-[#94a3b8]/40',
  },
  solemn_vow: {
    id: 'solemn_vow',
    jpLabel: '記録守護',
    shortLabel: '守護',
    emoteJp: '記録は守る',
    archetypeAffinity: 'rei',
    animClass: 'airi-anim-vow',
    accentHex: '#7dd3fc',
    auraColor: 'rgba(125, 211, 252, 0.26)',
    borderClass: 'border-[#7dd3fc]/50',
  },
};

export const AIRI_ARCHETYPE_LABELS: Record<AiriArchetypeId, { name: string; color: string }> = {
  origami: { name: 'Tactical Precision', color: '#38bdf8' },
  tsukiko: { name: 'Deadpan Honne', color: '#c4b5fd' },
  kanade: { name: 'Quiet Care', color: '#93c5fd' },
  rei: { name: 'Calm Stillness', color: '#bae6fd' },
  mashiro: { name: 'Sensory Sight', color: '#67e8f9' },
};

export function getAiriSpriteUrl(outfit: AiriOutfitId, mood: AiriMoodId): string {
  return resolveAiriSpritePath(outfit, mood);
}

// =============================================================================
// 2. USER KANJI KNOWLEDGE VERIFIER (BADGE & READINESS DISPLAY)
// =============================================================================

export type AiriFamiliarityBand =
  | 'brand_new'
  | 'partial_meaning'
  | 'struggling'
  | 'familiar';

export interface UserKanjiKnowledgeProfile {
  familiarityBand: AiriFamiliarityBand;
  isHardKanji: boolean;
  knownMeanings: string[];
  totalMeanings: number;
  unmasteredActiveTargets: string[];
  knownReadingsCount: number;
  totalReadingsCount: number;
  knownMode2Words: KanjiCompoundLink[];
  sharedHeroines: string[];
  knowledgeBadge: string;
}

export function assessUserKanjiKnowledge(
  kanji: KanjiEntry,
  progress: KanjiProgress | undefined,
  targetMeanings: string[],
  lockedCorrectMulti: string[],
  mode2WordMemory?: Record<string, Mode2WordMemory>,
  nowMs = Date.now()
): UserKanjiKnowledgeProfile {
  const isHardKanji = kanji.jlpt === 'N1' || kanji.jlpt === 'N2' || kanji.stage >= 3;
  const knownMeanings = progress?.masteredMeanings ?? [];
  const knownLower = new Set(knownMeanings.map((m) => m.toLowerCase().trim()));
  const lockedLower = new Set(lockedCorrectMulti.map((m) => m.toLowerCase().trim()));

  const unmasteredActiveTargets = targetMeanings.filter(
    (t) => !knownLower.has(t.toLowerCase().trim()) && !lockedLower.has(t.toLowerCase().trim())
  );

  const knownReadingsCount = progress?.typedReadings?.length ?? 0;
  const totalReadingsCount = Math.max(1, getUnifiedReadings(kanji, 4).length);
  const knownMode2Words = getKanjiCompoundLinks(kanji, mode2WordMemory).filter(
    (l) => l.source === 'mode2_seen'
  );
  const sharedEncounters = resolveSharedCastEncounters(kanji, progress, mode2WordMemory);
  const sharedHeroines = sharedEncounters.map((s) => s.heroineName);

  const seenCount = progress?.seenCount ?? 0;
  const correctCount = progress?.correctCount ?? 0;

  let familiarityBand: AiriFamiliarityBand = 'familiar';
  if (seenCount === 0 && sharedEncounters.length === 0) {
    familiarityBand = 'brand_new';
  } else if (correctCount === 0 && sharedEncounters.length === 0) {
    familiarityBand = 'brand_new';
  } else {
    const diag = evaluateMode1KanjiPsychometrics(progress, nowMs);
    const viterbi = evaluateLiveKanjiAura2(kanji.char, progress, nowMs).viterbi;
    if (
      diag.status === 'failing' ||
      viterbi.currentState === 1 ||
      (progress?.mode1ConsecutiveLosses ?? 0) >= 2 ||
      (progress?.consecutiveFailures ?? 0) >= 2
    ) {
      familiarityBand = 'struggling';
    } else if (
      (knownMeanings.length > 0 && unmasteredActiveTargets.length > 0) ||
      (targetMeanings.length > 1 && lockedCorrectMulti.length < targetMeanings.length)
    ) {
      familiarityBand = 'partial_meaning';
    }
  }

  let knowledgeBadge = `${knownMeanings.length}/${kanji.allMeanings.length} meanings`;
  if (sharedHeroines.length > 0) {
    knowledgeBadge = `Seen w/ ${sharedHeroines[0]} · ${knownMeanings.length}/${kanji.allMeanings.length}`;
  } else if (familiarityBand === 'brand_new') {
    knowledgeBadge = isHardKanji ? `New ${kanji.jlpt}` : 'First Contact';
  } else if (familiarityBand === 'struggling') {
    knowledgeBadge = `Fragile · ${knownMeanings.length}/${kanji.allMeanings.length}`;
  } else if (knownReadingsCount > 0) {
    knowledgeBadge = `${knownMeanings.length}/${kanji.allMeanings.length} meanings · ${knownReadingsCount} read`;
  }

  return {
    familiarityBand,
    isHardKanji,
    knownMeanings,
    totalMeanings: kanji.allMeanings.length,
    unmasteredActiveTargets,
    knownReadingsCount,
    totalReadingsCount,
    knownMode2Words,
    sharedHeroines,
    knowledgeBadge,
  };
}

// =============================================================================
// 3. COMPATIBILITY FACADE OVER NEW DECOUPLED `src/engine/airi/*` ARCHITECTURE
// =============================================================================

export interface AiriCardContext {
  kanji: KanjiEntry;
  progress: KanjiProgress | undefined;
  promptType?: Mode1QuestionPromptType;
  questionVariant?: Mode1QuestionVariant;
  activeRecallTarget?: Mode1ActiveRecallTarget;
  shopLocked?: boolean;
  hiraganaChoiceMeta?: Record<string, Mode1HiraganaTarget>;
  choices: string[];
  targetMeanings: string[];
  wrongChoices: string[];
  lockedCorrectMulti: string[];
  airiEliminatedChoices?: string[];
  isSelectAll: boolean;
  hintsRevealed: number;
  attemptsLeft: number;
  maxAttempts: number;
  liveCombo: number;
  lossStreak: number;
  sessionEarlierChars: string[];
  mode2WordMemory?: Record<string, Mode2WordMemory>;
  airiMemory?: AiriMemoryProfile;
  recentSessions?: SessionRecord[];
  cardIndex: number;
  totalCards?: number;
  nowMs?: number;
}

function toGroundTruth(ctx: AiriCardContext): AiriGroundTruthContext {
  return buildAiriGroundTruthContext({
    kanji: ctx.kanji,
    progress: ctx.progress,
    promptType: ctx.promptType,
    questionVariant: ctx.questionVariant,
    activeRecallTarget: ctx.activeRecallTarget,
    shopLocked: ctx.shopLocked,
    hiraganaChoiceMeta: ctx.hiraganaChoiceMeta,
    choices: ctx.choices,
    targetMeanings: ctx.targetMeanings,
    lockedCorrectMulti: ctx.lockedCorrectMulti,
    wrongChoices: ctx.wrongChoices,
    eliminatedChoices: ctx.airiEliminatedChoices ?? [],
    hintsRevealed: ctx.hintsRevealed,
    attemptsLeft: ctx.attemptsLeft,
    maxAttempts: ctx.maxAttempts,
    liveCombo: ctx.liveCombo,
    lossStreak: ctx.lossStreak,
    sessionEarlierChars: ctx.sessionEarlierChars,
    mode2WordMemory: ctx.mode2WordMemory,
    airiMemory: ctx.airiMemory,
    recentSessions: ctx.recentSessions,
    cardIndex: ctx.cardIndex,
    totalCards: ctx.totalCards ?? 10,
    nowMs: ctx.nowMs,
  });
}

export function buildSpoilerFilter(
  kanji: KanjiEntry,
  targetMeanings: string[],
  lockedTargets: string[] = [],
  promptType: Mode1QuestionPromptType = 'english'
) {
  return buildActiveSpoilerFilter(kanji, targetMeanings, lockedTargets, promptType);
}

export function synthesizeAiriSessionStart(params: {
  ctx: AiriCardContext;
  stage: StageNumber;
  difficulty: 'discovery' | 'guided' | 'adaptive' | 'hard';
  roundCount: number;
  recentSessions?: SessionRecord[];
}): AiriSpeechPacket {
  return composeSessionStartSpeech({
    ctx: toGroundTruth(params.ctx),
    stage: params.stage,
    difficulty: params.difficulty,
    roundCount: params.roundCount,
    recentSessions: params.recentSessions ?? params.ctx.recentSessions,
    airiMemory: params.ctx.airiMemory,
  });
}

export function synthesizeAiriCardGreeting(ctx: AiriCardContext): AiriSpeechPacket {
  return composeCardOpeningSpeech(toGroundTruth(ctx), ctx.airiMemory);
}

export function synthesizeAiriPartialChoiceReaction(
  ctx: AiriCardContext,
  clickedChoice: string
): AiriSpeechPacket {
  return composeSingleChoicePartialCorrect(toGroundTruth(ctx), clickedChoice, ctx.airiMemory);
}

export function synthesizeAiriWrongReaction(
  ctx: AiriCardContext,
  params: {
    clickedChoice: string;
    elapsedSinceCardMs: number;
    wasFastSlip: boolean;
  }
): AiriSpeechPacket {
  return composeSingleChoiceWrongReaction(toGroundTruth(ctx), params, ctx.airiMemory);
}

export function synthesizeAiriCoachingStep(
  ctx: AiriCardContext,
  step: AiriCoachingStepNumber
): AiriCoachingStepResult {
  return composeAiriCoachingStep(toGroundTruth(ctx), step, ctx.airiMemory);
}

export function synthesizeAiriSelectiveElimination(
  ctx: AiriCardContext,
  maxRemove = 2
): AiriEliminationResult | null {
  return composeSelectiveElimination(toGroundTruth(ctx), maxRemove, ctx.airiMemory);
}

export function synthesizeAiriHesitationNudge(ctx: AiriCardContext): AiriSpeechPacket {
  return composeAiriHesitationNudge(toGroundTruth(ctx), ctx.airiMemory);
}

export function synthesizeAiriResolveReaction(
  ctx: AiriCardContext,
  outcome: {
    lost: boolean;
    gaveUp: boolean;
    partialCredit: boolean;
    matchedCount?: number;
    matchedMeanings?: string[];
    wrongAttempts: number;
    wrongClickedList?: string[];
    hintsUsed: number;
    speedBonus: number;
    elapsedMs?: number;
    nextCombo: number;
    wasSlumping: boolean;
    isHardDifficulty?: boolean;
    auraMilestone?: { headline: string; newTier: number; isRare: boolean } | null;
    forgeOpened?: boolean;
  }
): AiriSpeechPacket {
  return composeCardResolvedSpeech(toGroundTruth(ctx), outcome, ctx.airiMemory);
}

export function synthesizeAiriAuraEvolution(params: {
  kanji: KanjiEntry;
  headline: string;
  newTier: number;
  isRare: boolean;
  contextClass?: AiriContextClass;
}): AiriSpeechPacket {
  return composeAuraEvolutionSpeech(params);
}

export function synthesizeAiriForgeReaction(
  kanji: KanjiEntry,
  acceptedWord?: string
): AiriSpeechPacket {
  return composeForgeReaction(kanji, acceptedWord);
}

export function synthesizeAiriSessionDebrief(params: {
  mode: GameMode;
  results: SessionResultItem[];
  grade: string;
  averageScore: number;
  perfectCount: number;
  lostCount: number;
  hintsUsed: number;
  fastSlips: number;
  outfitId: AiriOutfitId;
  prevSessionAvg?: number | null;
  airiMemory?: AiriMemoryProfile;
  nowMs?: number;
}): AiriDebriefSnapshot {
  return composeSessionEndDebrief(params);
}

export {
  AIRI_MAX_COACHING_STEPS,
  buildAiriGroundTruthContext,
  createDefaultBehaviorProfile,
  DEADPAN_SAFE_MOODS,
  enforceAiriVoice,
  getNextCoachingPromptLabel,
  hasBannedCliche,
  hasEmDash,
  isSmilingAiriMood,
  normalizeBehaviorProfile,
  predictKanjiReadiness,
  RARE_EARNED_SMILE_MOODS,
  resolveKanjiEncounterMemory,
  resolveSharedCastEncounters,
  selectAiriExpression,
  SHARED_CAST_COMPANIONS,
  stripEmDashes,
  updateBehaviorProfileFromCard,
  type AiriCoachingStepNumber,
  type AiriCoachingStepResult,
  type AiriContextClass,
  type AiriEliminationResult,
  type AiriGroundTruthContext,
  type AiriSpeechPacket,
};
