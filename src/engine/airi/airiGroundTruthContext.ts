import { ALL_KANJI } from '../../data/kanjiCatalog';
import {
  detectLiveBoardVisualTrap,
  findSessionCrossLink,
  getKanjiCompoundLinks,
  getVisualTwins,
  type KanjiCompoundLink,
} from '../../data/kanjiStructureGraph';
import { getUnifiedReadings } from '../../data/sentenceEngine';
import {
  AiriMemoryProfile,
  AiriUserBehaviorProfile,
  KanjiEntry,
  KanjiProgress,
  Mode1HiraganaTarget,
  Mode1QuestionPromptType,
  Mode2WordMemory,
  SessionRecord,
} from '../../types/kanji';
import { kanaToRomaji } from '../../utils/japanese';
import {
  evaluateKanjiFacetProfile,
  type KanjiFacetProfile,
} from '../kanjiFacetTracker';
import {
  type KanjiEncounterMemory,
  type KanjiReadinessPrediction,
  normalizeBehaviorProfile,
  predictKanjiReadiness,
  resolveKanjiEncounterMemory,
} from './airiMemoryProfile';
import {
  classifySemanticRelationship,
  type TargetRelationKind,
} from './airiSemantics';
import { buildActiveSpoilerFilter, type SpoilerFilter } from './airiVoiceValidator';

export type { TargetRelationKind };

export interface BoardDistractorAnalysis {
  choice: string;
  ownerKanji: KanjiEntry | null;
  isVisualTwinTrap: boolean;
  sameCategory: boolean;
  /** Verified domain-grounded reason why this distractor does not belong to current kanji */
  whyNotReason: string;
}

export interface VerifiedTargetDescriptor {
  targetMeaning: string;
  partOfSpeechHint: 'action' | 'person_role' | 'place_object' | 'quality_state' | 'concept';
  concreteClue: string;
  matchedWordLink: KanjiCompoundLink | null;
}

export interface AiriGroundTruthContext {
  kanji: KanjiEntry;
  progress: KanjiProgress | undefined;
  /** Whether this board tests English meanings or Japanese Hiragana readings/words */
  promptType: Mode1QuestionPromptType;
  /** Rich per-tile metadata when promptType === 'hiragana' */
  hiraganaChoiceMeta?: Record<string, Mode1HiraganaTarget>;
  /** Granular Reading-vs-Meaning & Single-Version Blindspot profile */
  facetProfile: KanjiFacetProfile;
  choices: string[];
  /** Exact verified correct answers present on THIS board */
  activeTargets: string[];
  /** Correct answers the user has already clicked and locked */
  lockedTargets: string[];
  /** Exact correct answers STILL unchosen on THIS board */
  remainingTargets: string[];
  /** Whether multiple remaining/active targets are close nuances or completely distinct senses */
  targetRelation: TargetRelationKind;
  /** Wrong choices already clicked by user */
  wrongChoicesClicked: string[];
  /** Wrong choices selectively removed by Ai.ri */
  eliminatedChoices: string[];
  /** Live wrong choices still clickable on THIS board */
  activeWrongPool: string[];
  /** Ground-truth metadata for every wrong choice on the board */
  distractorLookup: Record<string, BoardDistractorAnalysis>;
  /** Verified visual twin currently sitting as a bait choice on THIS board */
  liveBoardTrap: { twinChar: string; distractorChoice: string } | null;
  /** Session cross-link with an earlier kanji in the same run */
  sessionCrossLink: { earlierChar: string; relation: 'twin' | 'compound'; sharedWord?: string } | null;
  /** Verified compound word links for this kanji */
  compoundLinks: KanjiCompoundLink[];
  /** Clean spoken reading (hiragana + romaji) */
  spokenKana: string;
  spokenRomaji: string;
  /** Active spoiler guard for unchosen targets */
  spoilerFilter: SpoilerFilter;
  /** Cross-session & shared-cast memory */
  encounter: KanjiEncounterMemory;
  /** Evolving user behavioral profile */
  behavior: AiriUserBehaviorProfile;
  /** Predicted readiness & difficulty */
  readiness: KanjiReadinessPrediction;
  /** Session turn telemetry */
  isMultiMeaning: boolean;
  hintsRevealed: number;
  attemptsLeft: number;
  maxAttempts: number;
  liveCombo: number;
  lossStreak: number;
  cardIndex: number;
  totalCards: number;
  isLateNight: boolean;
}

// =============================================================================
// 1. REVERSE MEANING -> OWNER KANJI INDEX (100% VERIFIED FROM ALL_KANJI)
// =============================================================================

let meaningOwnerCache: Map<string, KanjiEntry[]> | null = null;

function getMeaningOwnerIndex(): Map<string, KanjiEntry[]> {
  if (meaningOwnerCache) return meaningOwnerCache;
  const map = new Map<string, KanjiEntry[]>();
  for (const k of ALL_KANJI) {
    const senses = new Set([k.meaning, ...k.allMeanings]);
    for (const s of senses) {
      const key = s.toLowerCase().trim();
      if (!key) continue;
      const arr = map.get(key) ?? [];
      arr.push(k);
      map.set(key, arr);
    }
  }
  meaningOwnerCache = map;
  return map;
}

/**
 * Inspects a wrong board choice against ALL_KANJI so Ai.ri can accurately explain
 * why that specific option does NOT belong to the current kanji.
 */
export function inspectBoardDistractor(
  choice: string,
  currentKanji: KanjiEntry
): BoardDistractorAnalysis {
  const key = choice.toLowerCase().trim();
  const twinSet = new Set(getVisualTwins(currentKanji.char));
  const owners = (getMeaningOwnerIndex().get(key) ?? []).filter(
    (k) => k.char !== currentKanji.char
  );

  // Prefer a visual twin owner if one exists, otherwise highest-frequency owner
  const twinOwner = owners.find((k) => twinSet.has(k.char)) ?? null;
  const primaryOwner =
    twinOwner ??
    owners.slice().sort((a, b) => a.freqRank - b.freqRank)[0] ??
    null;

  if (twinOwner) {
    const example = twinOwner.examples[0];
    const exPart = example ? ` as in 「${example.word}」 (${example.reading})` : '';
    return {
      choice,
      ownerKanji: twinOwner,
      isVisualTwinTrap: true,
      sameCategory: twinOwner.category === currentKanji.category,
      whyNotReason: `"${choice}" belongs to its look-alike 「${twinOwner.char}」${exPart}, not 「${currentKanji.char}」.`,
    };
  }

  if (primaryOwner) {
    const sameCategory = primaryOwner.category === currentKanji.category;
    const ownerReading = primaryOwner.kun[0] || primaryOwner.on[0] || '';
    const cleanRead = ownerReading.replace(/\(.*?\)/g, '').replace(/[.-]/g, '').trim();
    const readTag = cleanRead ? ` (${cleanRead})` : '';
    if (!sameCategory) {
      return {
        choice,
        ownerKanji: primaryOwner,
        isVisualTwinTrap: false,
        sameCategory: false,
        whyNotReason: `"${choice}" belongs to 「${primaryOwner.char}」${readTag} in ${primaryOwner.category.toLowerCase()}, outside what 「${currentKanji.char}」 expresses.`,
      };
    }
    return {
      choice,
      ownerKanji: primaryOwner,
      isVisualTwinTrap: false,
      sameCategory: true,
      whyNotReason: `"${choice}" is the meaning of 「${primaryOwner.char}」${readTag}, which sits in a nearby theme but carries a different role than 「${currentKanji.char}」.`,
    };
  }

  return {
    choice,
    ownerKanji: null,
    isVisualTwinTrap: false,
    sameCategory: false,
    whyNotReason: `"${choice}" sits outside the real usage of 「${currentKanji.char}」.`,
  };
}

// =============================================================================
// 2. SEMANTIC RELATIONSHIP ANALYZER FOR MULTI-MEANING BOARDS
//    Delegates to strict word-boundary concept family analyzer (`airiSemantics.ts`)
//    so synonyms like 内 (inside / within) and 友 (friend / ally) are NEVER called "distinct"!
// =============================================================================

export function analyzeTargetRelationship(targets: string[]): TargetRelationKind {
  return classifySemanticRelationship(targets);
}

/**
 * Finds the best verified compound word link that aligns with a specific target meaning,
 * avoiding spoiler leaks when `requireNoLeak` is true.
 */
export function pickWordLinkForTarget(
  links: KanjiCompoundLink[],
  targetMeaning: string,
  spoilerFilter?: SpoilerFilter,
  requireNoLeak = true
): KanjiCompoundLink | null {
  if (links.length === 0) return null;
  const targetTokens = targetMeaning
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length >= 3);

  const safeLinks =
    requireNoLeak && spoilerFilter
      ? links.filter((l) => !spoilerFilter.hasLeak(l.meaning))
      : links;

  const pool = safeLinks.length > 0 ? safeLinks : links;

  // Prefer Mode 2 seen links first if safe, then gloss-aligned links, then daily examples
  const mode2 = pool.find((l) => l.source === 'mode2_seen');
  if (mode2 && (!requireNoLeak || !spoilerFilter?.hasLeak(mode2.meaning))) {
    return mode2;
  }

  if (targetTokens.length > 0 && !requireNoLeak) {
    const aligned = pool.find((l) => {
      const lower = l.meaning.toLowerCase();
      return targetTokens.some((tok) => lower.includes(tok));
    });
    if (aligned) return aligned;
  }

  return pool[0] ?? null;
}

export interface BuildGroundTruthParams {
  kanji: KanjiEntry;
  progress: KanjiProgress | undefined;
  promptType?: Mode1QuestionPromptType;
  hiraganaChoiceMeta?: Record<string, Mode1HiraganaTarget>;
  choices: string[];
  targetMeanings: string[];
  lockedCorrectMulti: string[];
  wrongChoices: string[];
  eliminatedChoices: string[];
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
  totalCards: number;
  nowMs?: number;
}

/**
 * Single authoritative builder for the live per-turn ground-truth state.
 * Guarantees Ai.ri sees ONLY verified kanji facts, exact active board options,
 * exact remaining targets, and real player history.
 */
export function buildAiriGroundTruthContext(
  params: BuildGroundTruthParams
): AiriGroundTruthContext {
  const now = params.nowMs ?? Date.now();
  const hour = new Date(now).getHours();
  const isLateNight = hour >= 23 || hour < 5;
  const promptType: Mode1QuestionPromptType = params.promptType ?? 'english';
  const facetProfile = evaluateKanjiFacetProfile(params.kanji, params.progress);

  const activeTargets = (
    params.targetMeanings.length > 0 ? params.targetMeanings : [params.kanji.meaning]
  ).filter((t) => params.choices.includes(t) || params.choices.length === 0);

  const lockedSet = new Set(params.lockedCorrectMulti);
  const lockedTargets = activeTargets.filter((t) => lockedSet.has(t));
  const remainingTargets = activeTargets.filter((t) => !lockedSet.has(t));

  const targetSet = new Set(activeTargets);
  const wrongClickedSet = new Set(params.wrongChoices);
  const elimSet = new Set(params.eliminatedChoices);

  const allWrongChoices = params.choices.filter((c) => !targetSet.has(c));
  const activeWrongPool = allWrongChoices.filter(
    (c) => !wrongClickedSet.has(c) && !elimSet.has(c)
  );

  const distractorLookup: Record<string, BoardDistractorAnalysis> = {};
  for (const w of allWrongChoices) {
    if (promptType === 'hiragana') {
      const meta = params.hiraganaChoiceMeta?.[w];
      // Clean, focused wrong-choice note — NEVER dump clunky dictionary parentheticals of unrelated kanji!
      const whyNotReason =
        meta?.kind === 'word'
          ? `「${w}」 is a different Japanese word that does not use 「${params.kanji.char}」.`
          : `「${w}」 is not a reading of 「${params.kanji.char}」.`;
      distractorLookup[w] = {
        choice: w,
        ownerKanji: null,
        isVisualTwinTrap: false,
        sameCategory: false,
        whyNotReason,
      };
    } else {
      distractorLookup[w] = inspectBoardDistractor(w, params.kanji);
    }
  }

  const liveBoardTrap =
    promptType === 'hiragana'
      ? null
      : detectLiveBoardVisualTrap(
          params.kanji.char,
          params.choices,
          activeTargets,
          [...params.wrongChoices, ...params.eliminatedChoices]
        );

  const sessionCrossLink = findSessionCrossLink(params.kanji, params.sessionEarlierChars);
  const compoundLinks = getKanjiCompoundLinks(params.kanji, params.mode2WordMemory);

  const unified = getUnifiedReadings(params.kanji, 3);
  const spokenKana = (unified[0] ?? params.kanji.kun[0] ?? params.kanji.on[0] ?? '')
    .replace(/\(.*?\)/g, '')
    .replace(/[.-]/g, '')
    .trim();
  const spokenRomaji = spokenKana ? kanaToRomaji(spokenKana) : '';

  const spoilerFilter = buildActiveSpoilerFilter(
    params.kanji,
    remainingTargets.length > 0 ? remainingTargets : activeTargets,
    lockedTargets,
    promptType
  );

  const encounter = resolveKanjiEncounterMemory(
    params.kanji,
    params.progress,
    params.airiMemory,
    params.mode2WordMemory,
    params.recentSessions,
    now
  );

  const behavior = normalizeBehaviorProfile(params.airiMemory?.behaviorProfile);
  const readiness = predictKanjiReadiness({
    kanji: params.kanji,
    progress: params.progress,
    encounter,
    behavior,
    targetCount: activeTargets.length,
    nowMs: now,
  });

  const relationSource = remainingTargets.length >= 2 ? remainingTargets : activeTargets;
  const targetRelation = analyzeTargetRelationship(relationSource);

  return {
    kanji: params.kanji,
    progress: params.progress,
    promptType,
    hiraganaChoiceMeta: params.hiraganaChoiceMeta,
    facetProfile,
    choices: params.choices,
    activeTargets,
    lockedTargets,
    remainingTargets,
    targetRelation,
    wrongChoicesClicked: params.wrongChoices,
    eliminatedChoices: params.eliminatedChoices,
    activeWrongPool,
    distractorLookup,
    liveBoardTrap,
    sessionCrossLink,
    compoundLinks,
    spokenKana,
    spokenRomaji,
    spoilerFilter,
    encounter,
    behavior,
    readiness,
    isMultiMeaning: activeTargets.length > 1,
    hintsRevealed: params.hintsRevealed,
    attemptsLeft: params.attemptsLeft,
    maxAttempts: params.maxAttempts,
    liveCombo: params.liveCombo,
    lossStreak: params.lossStreak,
    cardIndex: params.cardIndex,
    totalCards: params.totalCards,
    isLateNight,
  };
}
