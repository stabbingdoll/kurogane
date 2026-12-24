import { evaluateLiveKanjiAura2 } from '../aura2Engine';
import { evaluateMode1KanjiPsychometrics } from '../mode1SmartEngine';
import { KanjiEntry, KanjiProgress } from '../../types/kanji';

/**
 * Dynamic Tactical Insight Economy, Part-of-Speech Clarity & Iron Crucible Survival Mode Engine.
 *
 * Replaces rigid linear 1-4 hints with a spendable session point currency dynamically balanced
 * against FSRS/Viterbi mastery (generous points for fresh/unseen kanji, tighter points for
 * mastered kanji) plus a high-stakes Survival Lives Mode with exclusive badges.
 */

export type MeaningPosTag = 'Verb' | 'Noun' | 'Adjective' | 'Concept';

export interface MeaningPosMeta {
  tag: MeaningPosTag;
  shortLabel: string;
  colorHex: string;
  bgClass: string;
  borderClass: string;
}

export const POS_TAG_META: Record<MeaningPosTag, MeaningPosMeta> = {
  Verb: {
    tag: 'Verb',
    shortLabel: 'Verb (Action)',
    colorHex: '#fbbf24',
    bgClass: 'bg-amber-500/15',
    borderClass: 'border-amber-400/40',
  },
  Noun: {
    tag: 'Noun',
    shortLabel: 'Noun (Thing / Person)',
    colorHex: '#7dd3fc',
    bgClass: 'bg-sky-500/15',
    borderClass: 'border-sky-400/40',
  },
  Adjective: {
    tag: 'Adjective',
    shortLabel: 'Adjective (Quality)',
    colorHex: '#c4b5fd',
    bgClass: 'bg-violet-500/15',
    borderClass: 'border-violet-400/40',
  },
  Concept: {
    tag: 'Concept',
    shortLabel: 'Concept / State',
    colorHex: '#6ee7b7',
    bgClass: 'bg-emerald-500/15',
    borderClass: 'border-emerald-400/40',
  },
};

const EXPLICIT_VERBS = new Set([
  'eat', 'drink', 'see', 'look', 'watch', 'hear', 'listen', 'speak', 'say', 'talk', 'tell',
  'read', 'write', 'draw', 'paint', 'cut', 'slice', 'carve', 'break', 'fix', 'repair', 'build',
  'make', 'create', 'forge', 'cook', 'boil', 'roast', 'steep', 'steam', 'pour', 'wash', 'clean',
  'sweep', 'open', 'close', 'shut', 'lock', 'push', 'pull', 'lift', 'carry', 'hold', 'grip',
  'catch', 'throw', 'hit', 'strike', 'attack', 'defend', 'fight', 'battle', 'kill', 'shoot',
  'run', 'walk', 'move', 'go', 'come', 'return', 'arrive', 'leave', 'depart', 'enter', 'exit',
  'climb', 'fall', 'drop', 'rise', 'fly', 'swim', 'sail', 'ride', 'drive', 'turn', 'twist',
  'bend', 'fold', 'wrap', 'tie', 'bind', 'untie', 'wear', 'put on', 'take', 'give', 'receive',
  'send', 'deliver', 'buy', 'sell', 'pay', 'spend', 'save', 'borrow', 'lend', 'exchange',
  'trade', 'compare', 'measure', 'count', 'add', 'divide', 'split', 'join', 'connect', 'mix',
  'change', 'become', 'begin', 'start', 'end', 'finish', 'continue', 'stop', 'wait', 'rest',
  'sleep', 'wake', 'live', 'die', 'grow', 'bloom', 'wither', 'burn', 'melt', 'freeze', 'shine',
  'glow', 'flow', 'blow', 'rain', 'snow', 'think', 'know', 'learn', 'study', 'teach', 'train',
  'remember', 'forget', 'understand', 'believe', 'trust', 'doubt', 'choose', 'decide', 'ask',
  'answer', 'reply', 'call', 'invite', 'meet', 'part', 'gather', 'scatter', 'hide', 'show',
  'reveal', 'find', 'search', 'seek', 'protect', 'guard', 'help', 'assist', 'serve', 'obey',
  'lead', 'follow', 'win', 'lose', 'succeed', 'fail', 'try', 'test', 'check', 'inspect',
  'proofread', 'verify', 'record', 'log', 'copy', 'use', 'work', 'play', 'laugh', 'smile',
  'cry', 'weep', 'fear', 'worry', 'hope', 'wish', 'desire', 'love', 'like', 'hate', 'forgive',
  'praise', 'scold', 'punish', 'judge', 'rule', 'govern', 'manage', 'control', 'plan', 'aim',
  'reach', 'pass', 'cross', 'stand', 'sit', 'lie', 'kneel', 'bow', 'breathe', 'heal', 'cure',
  'dig', 'plant', 'harvest', 'weave', 'sew', 'spin', 'knit', 'dye', 'grind', 'polish', 'cast',
  'rub', 'press', 'touch', 'feel', 'smell', 'taste', 'sing', 'dance', 'ring', 'sound', 'echo',
  'exist', 'remain', 'stay', 'dwell', 'belong', 'depend', 'rely', 'endure', 'bear', 'suffer',
  'avoid', 'escape', 'flee', 'chase', 'pursue', 'hunt', 'capture', 'seize', 'steal', 'rob',
  'cheat', 'deceive', 'warn', 'advise', 'explain', 'describe', 'express', 'declare', 'swear',
  'promise', 'agree', 'refuse', 'deny', 'accept', 'allow', 'permit', 'forbid', 'ban', 'prevent',
]);

const EXPLICIT_ADJECTIVES = new Set([
  'new', 'old', 'ancient', 'modern', 'young', 'big', 'large', 'huge', 'great', 'small', 'little',
  'tiny', 'high', 'tall', 'low', 'short', 'long', 'wide', 'broad', 'narrow', 'deep', 'shallow',
  'thick', 'thin', 'heavy', 'light', 'strong', 'powerful', 'weak', 'fragile', 'fast', 'quick',
  'rapid', 'slow', 'early', 'late', 'near', 'close', 'far', 'distant', 'hot', 'warm', 'cool',
  'cold', 'bright', 'brilliant', 'dark', 'dim', 'white', 'black', 'red', 'crimson', 'blue',
  'azure', 'green', 'yellow', 'golden', 'silver', 'pale', 'vivid', 'clear', 'pure', 'clean',
  'dirty', 'fresh', 'raw', 'ripe', 'sweet', 'bitter', 'sour', 'salty', 'spicy', 'astringent',
  'good', 'fine', 'excellent', 'bad', 'evil', 'wicked', 'right', 'correct', 'proper', 'wrong',
  'false', 'true', 'real', 'genuine', 'fake', 'empty', 'void', 'full', 'rich', 'wealthy', 'poor',
  'expensive', 'cheap', 'rare', 'common', 'ordinary', 'special', 'strange', 'weird', 'unusual',
  'easy', 'simple', 'hard', 'difficult', 'tough', 'soft', 'gentle', 'mild', 'fierce', 'rough',
  'smooth', 'sharp', 'keen', 'dull', 'blunt', 'round', 'flat', 'straight', 'crooked', 'bent',
  'safe', 'dangerous', 'calm', 'quiet', 'silent', 'still', 'peaceful', 'loud', 'noisy', 'busy',
  'free', 'loose', 'tight', 'strict', 'severe', 'stern', 'kind', 'warm', 'cruel', 'brave',
  'bold', 'shy', 'timid', 'proud', 'humble', 'wise', 'clever', 'smart', 'foolish', 'honest',
  'sincere', 'loyal', 'noble', 'sacred', 'holy', 'divine', 'same', 'equal', 'similar',
  'different', 'other', 'another', 'single', 'sole', 'double', 'both', 'all', 'whole', 'entire',
  'half', 'many', 'much', 'few', 'scarce', 'ready', 'suitable', 'ideal', 'essential', 'necessary',
  'inside', 'within', 'outside', 'above', 'below', 'under', 'over', 'upper', 'lower', 'inner',
  'outer', 'front', 'back', 'left', 'right', 'east', 'eastern', 'west', 'western', 'north',
  'northern', 'south', 'southern', 'central', 'middle', 'public', 'private', 'official',
  'personal', 'mutual', 'happy', 'glad', 'joyful', 'sad', 'lonely', 'angry', 'tired', 'sluggish',
  'sick', 'ill', 'healthy', 'alive', 'dead', 'wet', 'dry', 'steep', 'dense', 'sparse', 'vast',
]);

const EXPLICIT_CONCEPTS = new Set([
  'truth', 'reality', 'justice', 'freedom', 'liberty', 'peace', 'harmony', 'order', 'chaos',
  'destiny', 'fate', 'luck', 'fortune', 'karma', 'duty', 'honor', 'pride', 'shame', 'guilt',
  'mercy', 'pity', 'envy', 'jealousy', 'trust', 'faith', 'belief', 'doubt', 'reason', 'logic',
  'wisdom', 'knowledge', 'memory', 'thought', 'idea', 'concept', 'meaning', 'sense', 'spirit',
  'soul', 'mind', 'emotion', 'feeling', 'passion', 'desire', 'hope', 'dream', 'fear', 'anger',
  'sorrow', 'grief', 'joy', 'love', 'hate', 'power', 'strength', 'force', 'energy', 'value',
  'worth', 'wealth', 'profit', 'loss', 'debt', 'economy', 'society', 'culture', 'history',
  'tradition', 'law', 'rule', 'right', 'crime', 'sin', 'virtue', 'beauty', 'art', 'skill',
  'craft', 'method', 'way', 'path', 'system', 'structure', 'relation', 'bond', 'limit', 'degree',
  'level', 'rank', 'grade', 'status', 'state', 'condition', 'situation', 'origin', 'cause',
  'effect', 'result', 'purpose', 'goal', 'target', 'progress', 'growth', 'change', 'cycle',
  'time', 'eternity', 'silence', 'emptiness', 'balance', 'scale', 'distance', 'speed', 'direction',
]);

/**
 * Classifies an English meaning string into Verb / Noun / Adjective / Concept
 * so learners immediately know the grammatical role of the answer(s).
 */
export function classifyMeaningPos(meaning: string, kanji?: KanjiEntry): MeaningPosTag {
  const raw = meaning.trim().toLowerCase();
  if (!raw) return 'Concept';
  if (raw.startsWith('to ')) return 'Verb';

  const primary = raw.split(/[\/,(]/)[0].trim();
  const words = primary.split(/\s+/).filter(Boolean);
  const firstWord = words[0] ?? primary;

  const isKanjiAdjOnly =
    Boolean(kanji) &&
    kanji!.kun.some((k) => /\.(?:い|しい)$/.test(k)) &&
    !kanji!.kun.some((k) => /\.[うくすつぬふむゆるぐずぶ]$/.test(k));

  // Disambiguate words that can be either Adjective or Verb (e.g. "close" for 近 ちか.い vs 閉 と.じる)
  if (isKanjiAdjOnly && (EXPLICIT_ADJECTIVES.has(primary) || EXPLICIT_ADJECTIVES.has(firstWord))) {
    return 'Adjective';
  }
  if (EXPLICIT_VERBS.has(primary) || EXPLICIT_VERBS.has(firstWord)) return 'Verb';
  if (EXPLICIT_ADJECTIVES.has(primary) || EXPLICIT_ADJECTIVES.has(firstWord)) return 'Adjective';
  if (EXPLICIT_CONCEPTS.has(primary)) return 'Concept';

  // Suffix heuristics
  if (/(?:ate|ify|ize|ise)$/.test(primary) && words.length === 1) return 'Verb';
  if (/(?:ful|less|ous|ive|able|ible|ish|ic|al|ary|ory)$/.test(primary) && words.length === 1) {
    return 'Adjective';
  }
  if (/(?:tion|sion|ment|ness|ity|ism|ship|hood|ance|ence)$/.test(primary)) {
    return 'Concept';
  }

  // Japanese kun-reading okurigana check when single-word meaning is ambiguous
  if (kanji && words.length === 1) {
    const hasVerbOkurigana = kanji.kun.some((k) => /\.[うくすつぬふむゆるぐずぶ]$/.test(k));
    const hasAdjOkurigana = kanji.kun.some((k) => /\.(?:い|しい)$/.test(k));
    if (hasAdjOkurigana && !hasVerbOkurigana) return 'Adjective';
    if (hasVerbOkurigana && /ing$/.test(primary)) return 'Verb';
  }

  return 'Noun';
}

export function summarizeTargetPosTags(
  targets: string[],
  kanji?: KanjiEntry
): { tags: MeaningPosTag[]; summaryLine: string } {
  const unique: MeaningPosTag[] = [];
  for (const t of targets) {
    const tag = classifyMeaningPos(t, kanji);
    if (!unique.includes(tag)) unique.push(tag);
  }
  if (unique.length === 0) unique.push('Concept');

  const summaryLine =
    unique.length === 1
      ? `Grammatical role: ${POS_TAG_META[unique[0]].shortLabel}.`
      : `Grammatical roles: ${unique.map((t) => POS_TAG_META[t].shortLabel).join(' + ')}.`;

  return { tags: unique, summaryLine };
}

// =============================================================================
// 2. DYNAMIC ADAPTIVE SESSION POINT ECONOMY (TIED TO FSRS / VITERBI MASTERY)
// =============================================================================

export const LUMEN_CURRENCY_NAME = 'Lumen';
export const LUMEN_CURRENCY_SYMBOL = '◆';

export type AiriShopActionId =
  | 'sense_map'
  | 'scene_clue'
  | 'word_sound'
  | 'rule_out'
  | 'deep_gemini';

export interface AiriShopActionSpec {
  id: AiriShopActionId;
  label: string;
  shortLabel: string;
  cost: number;
  description: string;
  isPremiumGemini?: boolean;
}

export const AIRI_SHOP_ACTIONS: Record<AiriShopActionId, AiriShopActionSpec> = {
  sense_map: {
    id: 'sense_map',
    label: 'Sense Map & POS',
    shortLabel: 'Sense Map',
    cost: 2,
    description: 'Reusable. Maps remaining meanings, similarity, and Noun/Verb/Adjective roles.',
  },
  scene_clue: {
    id: 'scene_clue',
    label: 'Scene Deduction',
    shortLabel: 'Scene Clue',
    cost: 3,
    description: 'Reusable. Cycles vivid offline scenes across each remaining meaning or deeper angles.',
  },
  word_sound: {
    id: 'word_sound',
    label: 'Word & Sound',
    shortLabel: 'Word Link',
    cost: 4,
    description: 'Reusable. Cycles distinct everyday Japanese words, readings, and shared-cast memories.',
  },
  rule_out: {
    id: 'rule_out',
    label: 'Cut 2 Decoys',
    shortLabel: 'Cut 2',
    cost: 4,
    description: 'Reusable while decoys remain. Removes up to 2 wrong choices and explains what they belong to.',
  },
  deep_gemini: {
    id: 'deep_gemini',
    label: 'Upgraded Gemini Hint',
    shortLabel: 'Upgraded Gemini Hint',
    cost: 6,
    description: 'Reusable. Deep-thinking Gemini clue crafted for your remaining meaning(s) and live Lumen reserve.',
    isPremiumGemini: true,
  },
};

export interface AdaptiveSessionBudget {
  startingPoints: number;
  maxBankCap: number;
  freshCount: number;
  shakyCount: number;
  steadyCount: number;
  masteredCount: number;
  calibrationLabel: string;
  calibrationNote: string;
  factorSummary: string;
}

const STAGE_LUMEN_WEIGHTS: Record<number, number> = {
  1: 0.94,
  2: 1.0,
  3: 1.06,
  4: 1.12,
  5: 1.18,
  6: 1.24,
  7: 1.22,
};

/**
 * Computes starting Lumen (◆) smoothly and monotonically from EVERY pre-game choice
 * AND real FSRS / Bayesian / Viterbi mastery of the exact session queue:
 * - Session Length (5 -> 8 -> 10 -> 12 -> 15 -> 20 rounds): sublinear power curve W^0.86 (never flat-caps!)
 * - Queue Mastery (FSRS/Viterbi): unseen (1.65) > failing (1.45) > shaky (1.25) > developing (0.85) > mastered (0.40)
 * - Stage Complexity (Stage I 0.94x -> Stage V Jōyō/N1 1.22x)
 * - Choice Density (Shannon entropy log2(n)/log2(6): 6=1.00x, 10=1.10x, 12=1.14x, 16=1.19x)
 * - Difficulty (Guided 1.22x, Adaptive 1.00x, Hard 0.72x)
 * - Select-All Multi-Meaning (+12% when enabled)
 * - Iron Crucible Survival (0.82x tighter reserve for higher Push-Your-Luck tension)
 */
export function computeAdaptiveSessionBudget(
  queue: KanjiEntry[],
  progressMap: Record<string, KanjiProgress>,
  isSurvivalMode = false,
  opts?: {
    difficulty?: 'guided' | 'adaptive' | 'hard';
    choiceCount?: number;
    stage?: number;
    selectAllEnabled?: boolean;
    answerTrack?: 'english' | 'hiragana' | 'dual';
  }
): AdaptiveSessionBudget {
  let freshCount = 0;
  let shakyCount = 0;
  let steadyCount = 0;
  let masteredCount = 0;

  const difficulty = opts?.difficulty ?? 'adaptive';
  const choiceCount = Math.max(4, opts?.choiceCount ?? 6);
  const stage = opts?.stage ?? queue[0]?.stage ?? 1;
  const selectAllEnabled = opts?.selectAllEnabled ?? true;
  const answerTrack = opts?.answerTrack ?? 'dual';

  let masteryWeightSum = 0;

  for (const k of queue) {
    const p = progressMap[k.char];
    const isUnseenOnTrack =
      !p ||
      p.seenCount === 0 ||
      (answerTrack === 'hiragana' && (p.readingSeenCount ?? 0) === 0);
    if (isUnseenOnTrack) {
      freshCount++;
      masteryWeightSum += 1.85;
      continue;
    }
    const diag = evaluateMode1KanjiPsychometrics(p);
    const aura = evaluateLiveKanjiAura2(k.char, p);
    const vitIdx = aura.viterbi.currentState;
    if (diag.status === 'failing' || vitIdx <= 0) {
      shakyCount++;
      masteryWeightSum += 1.55;
    } else if (diag.status === 'shaky' || vitIdx === 1) {
      shakyCount++;
      masteryWeightSum += 1.3;
    } else if (vitIdx >= 4 && diag.posteriorRecall >= 0.85 && p.seenCount >= 4) {
      masteredCount++;
      masteryWeightSum += 0.55;
    } else {
      steadyCount++;
      masteryWeightSum += 0.95;
    }
  }

  // Learning-First Generous Reserve Curve:
  // Ensures fresh/unseen & Hiragana immersion sessions start with ample Lumen (~24-38 ◆ for 10 rounds)
  // so learners can actively use hints and Study Sparks instead of hitting 0 ◆ and blind-guessing!
  const baseReserve = 8.0 + Math.pow(Math.max(1, masteryWeightSum), 0.84) * 1.48;

  // Shannon Choice Density factor (6 opts -> 1.00, 10 -> 1.12, 12 -> 1.17, 16 -> 1.24)
  const shannonRatio = Math.log2(choiceCount) / Math.log2(6);
  const densityMult = 1 + 0.44 * Math.max(0, shannonRatio - 1);

  const stageMult = STAGE_LUMEN_WEIGHTS[stage] ?? 1.0;
  const diffMult = difficulty === 'guided' ? 1.25 : difficulty === 'hard' ? 0.72 : 1.0;
  const selectAllMult = selectAllEnabled ? 1.12 : 1.0;
  const trackMult = answerTrack === 'hiragana' ? 1.22 : answerTrack === 'dual' ? 1.14 : 1.0;
  const survivalMult = isSurvivalMode ? 0.86 : 1.0;

  const rawStarting =
    baseReserve * stageMult * densityMult * diffMult * selectAllMult * trackMult * survivalMult;

  const minFloor = isSurvivalMode ? 12 : 14;
  const dynamicCeiling = Math.round(28 + queue.length * 2.4);
  const startingPoints = Math.max(minFloor, Math.min(dynamicCeiling, Math.round(rawStarting)));
  const maxBankCap = Math.max(40, Math.round(startingPoints * 2.1 + queue.length * 1.2));

  const total = Math.max(1, queue.length);
  const freshRatio = (freshCount + shakyCount) / total;
  const masteredRatio = masteredCount / total;

  let calibrationLabel = 'Balanced Reserve';
  let calibrationNote =
    'Mixed familiarity queue. Push hintless to build Momentum up to 2.0x, or spend Lumen as insurance.';
  if (freshRatio >= 0.65) {
    calibrationLabel = 'Early-Learning Support';
    calibrationNote = `${freshCount} unseen and ${shakyCount} shaky kanji across ${queue.length} rounds. Generous reserve, FREE first-contact clues, 0 ◆ miss risk on new kanji, and Study-First re-queueing.`;
  } else if (masteredRatio >= 0.5) {
    calibrationLabel = 'Retention Pressure';
    calibrationNote = `${masteredCount} proven kanji across ${queue.length} rounds. Lean Lumen reserve with sharper stakes; hintless streaks climb to 2.0x.`;
  }

  if (isSurvivalMode) {
    calibrationLabel = `Crucible · ${calibrationLabel}`;
  }

  const stageLabels = ['Stage I', 'Stage II', 'Stage III', 'Stage IV', 'Stage V', 'Stage VI', '★ Frontier'];
  const factorSummary = `${queue.length}r · ${stageLabels[Math.max(0, Math.min(6, stage - 1))]} · ${choiceCount} opts${
    selectAllEnabled ? ' · Multi-Sense' : ''
  }${isSurvivalMode ? ' · Crucible' : ''}`;

  return {
    startingPoints,
    maxBankCap,
    freshCount,
    shakyCount,
    steadyCount,
    masteredCount,
    calibrationLabel,
    calibrationNote,
    factorSummary,
  };
}

/**
 * Push-Your-Luck Risk Momentum Multiplier:
 * Consecutive hintless clean solves escalate payouts (1.0x -> 1.25x -> 1.5x -> 1.75x -> 2.0x).
 * Buying a hint locks/preserves your current multiplier (buying insurance) without advancing it;
 * missing resets momentum back to 1.0x.
 */
export function computePushYourLuckMultiplier(hintlessStreak: number): number {
  const s = Math.max(0, Math.floor(hintlessStreak));
  return Number(Math.min(2.0, 1 + s * 0.25).toFixed(2));
}

/**
 * Smart Adaptive Wrong-Choice Deduction (meaningful risk without discouraging active learning):
 * - Scales by FSRS/Bayesian mastery, Viterbi state, choice density, difficulty, and Survival stakes.
 * - Unseen/shaky kanji stay gentle (-1 pt) so learners never fear guessing.
 * - Mastered kanji carry sharper precision accountability (-2 to -3 pts, -4 in Survival).
 * - High-density 12/16-choice grids soften developing-kanji miss cost by 1 pt to reward exploration.
 */
export function computeWrongChoicePointPenalty(
  progress: KanjiProgress | undefined,
  isSurvivalMode = false,
  opts?: {
    choiceCount?: number;
    difficulty?: 'guided' | 'adaptive' | 'hard';
    wrongAttemptIndex?: number;
    currentPoints?: number;
    isFirstHiraganaEncounter?: boolean;
  }
): { penalty: number; reason: string } {
  const choiceCount = opts?.choiceCount ?? 6;
  const difficulty = opts?.difficulty ?? 'adaptive';
  const attemptIdx = opts?.wrongAttemptIndex ?? 0;
  const currentPts = opts?.currentPoints ?? 20;
  const isDenseGrid = choiceCount >= 12;

  // Never punish unseen kanji, first-time Hiragana encounters, or low-Lumen learners (<= 6 ◆)!
  if (!progress || progress.seenCount <= 1 || opts?.isFirstHiraganaEncounter) {
    return {
      penalty: isSurvivalMode && attemptIdx === 0 && currentPts > 6 ? 1 : 0,
      reason: 'Learning-safe first encounter (0 ◆ penalty)',
    };
  }

  if (currentPts <= 6 && !isSurvivalMode) {
    return {
      penalty: 0,
      reason: 'Low-Lumen protection active (0 ◆ penalty)',
    };
  }

  const diag = evaluateMode1KanjiPsychometrics(progress);
  if (diag.status === 'failing' || diag.status === 'shaky') {
    return {
      penalty: isSurvivalMode && attemptIdx === 0 ? 1 : 0,
      reason: 'Shaky-kanji learning protection',
    };
  }

  if (diag.posteriorRecall >= 0.85 && progress.seenCount >= 4) {
    const base = isSurvivalMode ? 3 : difficulty === 'guided' ? 1 : 2;
    const adjusted = attemptIdx >= 1 ? Math.max(1, base - 1) : base;
    return {
      penalty: adjusted,
      reason: 'Proven-kanji precision stake',
    };
  }

  const developingBase = isSurvivalMode ? 2 : isDenseGrid || difficulty === 'guided' ? 1 : 1;
  return {
    penalty: developingBase,
    reason: isDenseGrid ? 'High-density adaptive stake' : 'Standard adaptive stake',
  };
}

/**
 * Escalating multi-meaning / multi-reading lock rewards (+2 -> +2) so working through
 * multi-target boards feels energizing and actively refills your Lumen reserve!
 */
export function computePartialLockPointReward(
  lockedCount: number,
  totalTargets: number
): number {
  if (totalTargets <= 1) return 0;
  return lockedCount >= 2 ? 2 : 2;
}

/**
 * Push-Your-Luck Adaptive Solve Payout:
 * - Clean hintless solves scale with Risk Momentum (1.0x -> 2.0x), density, speed par, and Hiragana bonus.
 * - Coached solves STILL return +2 ◆ so learning unknown kanji stays self-sustaining!
 * - Prevents soft-locks with a +3 ◆ Grit Floor when running low.
 */
export function computeCardSolvePointReward(params: {
  wrongAttempts: number;
  hintsUsed?: number;
  isMultiMeaning: boolean;
  lockedCount: number;
  totalTargets: number;
  lost: boolean;
  partialCredit: boolean;
  nextCombo: number;
  hintlessStreak?: number;
  choiceCount?: number;
  paceRatio?: number;
  isEarlyOrShaky?: boolean;
  isHiraganaPrompt?: boolean;
  currentPoints?: number;
}): {
  earned: number;
  label: string;
  momentumMult: number;
  wasBoldRecall: boolean;
  wasGritRecovery: boolean;
} {
  const hintsUsed = params.hintsUsed ?? 0;
  const choiceCount = params.choiceCount ?? 6;
  const currentPts = params.currentPoints ?? 10;
  const momentumMult = computePushYourLuckMultiplier(params.hintlessStreak ?? 0);

  if (params.lost) {
    if (currentPts <= 6) {
      return {
        earned: 3,
        label: '+3 ◆ Recovery Spark',
        momentumMult: 1.0,
        wasBoldRecall: false,
        wasGritRecovery: false,
      };
    }
    return {
      earned: 0,
      label: '',
      momentumMult: 1.0,
      wasBoldRecall: false,
      wasGritRecovery: false,
    };
  }

  if (params.partialCredit) {
    const partialEarned = currentPts <= 6 ? 3 : 2;
    return {
      earned: partialEarned,
      label: `+${partialEarned} ◆ Partial`,
      momentumMult: 1.0,
      wasBoldRecall: false,
      wasGritRecovery: false,
    };
  }

  // Grit Recovery Rebate: recovered cleanly after 1 miss!
  if (params.wrongAttempts === 1) {
    const gritBase = params.isEarlyOrShaky || params.isMultiMeaning || params.isHiraganaPrompt ? 3 : 2;
    return {
      earned: gritBase,
      label: `+${gritBase} ◆ Grit`,
      momentumMult: 1.0,
      wasBoldRecall: false,
      wasGritRecovery: true,
    };
  }

  // 3rd-try salvage
  if (params.wrongAttempts >= 2) {
    const salvage = currentPts <= 6 ? 3 : 2;
    return {
      earned: salvage,
      label: `+${salvage} ◆ Salvage`,
      momentumMult: 1.0,
      wasBoldRecall: false,
      wasGritRecovery: true,
    };
  }

  // Clean 0-miss solve!
  let base = hintsUsed === 0 ? 2.5 : 2.0;
  if (params.isMultiMeaning) base += 0.75;
  if (params.isHiraganaPrompt) base += 0.75;
  if (choiceCount >= 12) base += 0.4;
  if (typeof params.paceRatio === 'number' && params.paceRatio <= 1.0) base += 0.4;

  const wasBoldRecall = hintsUsed === 0 && Boolean(params.isEarlyOrShaky);
  if (wasBoldRecall) base += 0.75;

  const effectiveMult = hintsUsed === 0 ? momentumMult : Math.max(1.0, momentumMult - 0.25);
  const earned = Math.max(2, Math.min(8, Math.round(base * effectiveMult)));

  const tag = wasBoldRecall
    ? `+${earned} ◆ Bold (${effectiveMult.toFixed(2).replace(/\.00$/, '')}x)`
    : params.isHiraganaPrompt
      ? `+${earned} ◆ かな (${effectiveMult.toFixed(2).replace(/\.00$/, '')}x)`
      : effectiveMult > 1.0
        ? `+${earned} ◆ (${effectiveMult.toFixed(2).replace(/\.00$/, '')}x)`
        : `+${earned} ◆ Solve`;

  return {
    earned,
    label: tag,
    momentumMult: effectiveMult,
    wasBoldRecall,
    wasGritRecovery: false,
  };
}

// =============================================================================
// 2B. AI.RI LIVE POINT AWARENESS (CONNECTS POINT ECONOMY TO AI.RI'S PERSONA)
// =============================================================================

export type AiriPointPlaystyle =
  | 'bold_gambler'
  | 'hoarder'
  | 'running_low'
  | 'tactical_spender'
  | 'steady';

export interface AiriPointContext {
  currentPoints: number;
  startingPoints: number;
  spentOnCard: number;
  spentThisSession: number;
  momentumMult: number;
  hintlessStreak: number;
  cardsPlayed: number;
  playstyle: AiriPointPlaystyle;
}

export function classifyAiriPointPlaystyle(params: {
  currentPoints: number;
  startingPoints: number;
  spentThisSession: number;
  hintlessStreak: number;
  cardsPlayed: number;
}): AiriPointPlaystyle {
  if (params.currentPoints <= 3) return 'running_low';
  if (params.hintlessStreak >= 3 && params.spentThisSession <= 4) return 'bold_gambler';
  if (
    params.cardsPlayed >= 3 &&
    params.spentThisSession === 0 &&
    params.currentPoints >= Math.max(18, params.startingPoints)
  ) {
    return 'hoarder';
  }
  if (params.spentThisSession >= 10) return 'tactical_spender';
  return 'steady';
}

/**
 * Returns a brief, deadpan, non-spammy kuudere observation tying the player's
 * live Insight Point reserve, Momentum multiplier, and risk habits into Ai.ri's voice.
 * Returns null on routine turns so point commentary always feels perceptive, never noisy.
 */
export function buildAiriPointAwarenessRemark(
  ctx: AiriPointContext,
  moment: 'card_open' | 'wrong_choice' | 'card_resolved' | 'buy_deep' | 'buy_hint',
  opts?: { wasBoldRecall?: boolean; wasGritRecovery?: boolean; lost?: boolean }
): string | null {
  if (moment === 'buy_deep') {
    if (ctx.currentPoints <= 2) {
      return `That took almost all of your remaining Lumen (${ctx.currentPoints} ◆ left). I will make it count.`;
    }
    return `Six Lumen is a deliberate investment. Holding ${ctx.currentPoints} ◆ after this.`;
  }

  if (moment === 'card_open') {
    if (ctx.playstyle === 'running_low' && ctx.cardsPlayed >= 1) {
      return `Only ${ctx.currentPoints} Lumen left in reserve. No spare margin for careless taps here.`;
    }
    if (ctx.playstyle === 'hoarder' && ctx.cardsPlayed % 3 === 0) {
      return `You are sitting on ${ctx.currentPoints} Lumen without spending a single shard. Testing your nerve, or saving up for a hard kanji.`;
    }
    if (ctx.hintlessStreak >= 3 && ctx.cardsPlayed % 2 === 1) {
      return `Momentum is sitting at ${ctx.momentumMult.toFixed(2).replace(/\.00$/, '')}x with ${ctx.currentPoints} Lumen banked. Press hintless for the bigger payout, or spend a little as insurance.`;
    }
    return null;
  }

  if (moment === 'wrong_choice') {
    if (ctx.currentPoints <= 2) {
      return `Down to ${ctx.currentPoints} Lumen. Slow down and lock the next pick cleanly to earn back breathing room.`;
    }
    if (ctx.playstyle === 'hoarder') {
      return `You had ${ctx.currentPoints} Lumen sitting untouched. Spending 2 ◆ on a sense map is cheaper than guessing blind.`;
    }
    return null;
  }

  if (moment === 'card_resolved') {
    if (opts?.wasBoldRecall && ctx.momentumMult >= 1.25) {
      return `Pressed your luck hintless on an uncertain kanji and held at ${ctx.momentumMult.toFixed(2).replace(/\.00$/, '')}x (${ctx.currentPoints} Lumen banked).`;
    }
    if (opts?.wasGritRecovery && !opts?.lost) {
      return `Clean correction earned your recovery Lumen back (${ctx.currentPoints} ◆).`;
    }
    if (ctx.hintlessStreak >= 4 && !opts?.lost) {
      return `Max 2x Push-Your-Luck momentum active. ${ctx.currentPoints} Lumen in reserve now.`;
    }
    return null;
  }

  return null;
}

// =============================================================================
// 3. IRON CRUCIBLE SURVIVAL LIVES MODE — RULES & EXCLUSIVE BADGES
// =============================================================================

export const SURVIVAL_STARTING_LIVES = 5;
export const SURVIVAL_MAX_LIVES = 5;
export const SURVIVAL_STREAK_FOR_HEART_RECOVERY = 4;

export type CrucibleBadgeId =
  | 'iron_survivor'
  | 'flawless_crucible'
  | 'last_heart_clutch'
  | 'heart_mender'
  | 'ascetic_clear'
  | 'high_density_victor';

export interface CrucibleBadgeMeta {
  id: CrucibleBadgeId;
  name: string;
  jpTitle: string;
  description: string;
  accentHex: string;
}

export const CRUCIBLE_BADGES: Record<CrucibleBadgeId, CrucibleBadgeMeta> = {
  iron_survivor: {
    id: 'iron_survivor',
    name: 'Iron Survivor',
    jpTitle: '鉄心生還',
    description: 'Cleared a full Iron Crucible Survival session without losing all lives.',
    accentHex: '#38bdf8',
  },
  flawless_crucible: {
    id: 'flawless_crucible',
    name: 'Untouched Blade',
    jpTitle: '無傷踏破',
    description: 'Cleared Iron Crucible Survival with zero lives lost.',
    accentHex: '#f5d076',
  },
  last_heart_clutch: {
    id: 'last_heart_clutch',
    name: 'Edge of Ruin',
    jpTitle: '背水突破',
    description: 'Cleared the final kanji of Iron Crucible with only 1 life remaining.',
    accentHex: '#fb7185',
  },
  heart_mender: {
    id: 'heart_mender',
    name: 'Phoenix Cadence',
    jpTitle: '心拍再生',
    description: 'Recovered a cracked heart mid-Crucible with a 4-clean streak.',
    accentHex: '#34d399',
  },
  ascetic_clear: {
    id: 'ascetic_clear',
    name: 'Zero-Aid Ascetic',
    jpTitle: '無援制覇',
    description: 'Survived an entire Iron Crucible session without buying a single hint.',
    accentHex: '#c084fc',
  },
  high_density_victor: {
    id: 'high_density_victor',
    name: 'Noise Breaker',
    jpTitle: '極密度突破',
    description: 'Cleared Iron Crucible Survival at 12+ choice density.',
    accentHex: '#67e8f9',
  },
};

export function evaluateCrucibleBadges(params: {
  survived: boolean;
  livesRemaining: number;
  livesLostTotal: number;
  heartsRecovered: number;
  totalHintsBought: number;
  choiceCount: number;
  cardsCompleted: number;
}): CrucibleBadgeId[] {
  if (!params.survived || params.cardsCompleted < 5) return [];
  const earned: CrucibleBadgeId[] = ['iron_survivor'];
  if (params.livesLostTotal === 0) earned.push('flawless_crucible');
  if (params.livesRemaining === 1) earned.push('last_heart_clutch');
  if (params.heartsRecovered > 0) earned.push('heart_mender');
  if (params.totalHintsBought === 0) earned.push('ascetic_clear');
  if (params.choiceCount >= 12) earned.push('high_density_victor');
  return earned;
}
