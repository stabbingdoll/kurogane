/**
 * KUROGANE · Session-Only Lumen Hint Economy Engine (Section A)
 *
 * Pure TypeScript module (zero CSS/DOM imports).
 * Lumen is strictly a temporary IN-SESSION tactical hint currency across
 * applicable learning games (Mode 1 Kanji / Discovery / Hiragana / Katakana,
 * Conjugation Forge, Sentence Forge, Particle & Grammar Arena, Sense & Nuance
 * Drill, Living Japanese, and Talking with AI.RI).
 *
 * Owner-enforced contracts:
 *  - NO persistent shared wallet, NO hub balance, NO cross-session carryover.
 *  - Every launched session initializes its own fresh independent temporary bank
 *    calibrated to session settings & learner readiness, and discards it on exit.
 *  - Strictly idempotent per-session `txId` tracking (unbounded for session lifetime).
 *  - Refunds ONLY match an actual outstanding spend transaction (zero minting).
 */

import type { AuraTierKey } from './globalAuraConfigStore';

export type UniversalLumenModeId =
  | 'mode1_kanji'
  | 'mode1_discovery'
  | 'mode1_kana'
  | 'conjugation_forge'
  | 'sentence_forge'
  | 'particle_arena'
  | 'sense_arena'
  | 'living_japanese'
  | 'talking_airi'
  | 'fude_dojo';

/**
 * @deprecated Legacy passive type kept solely for non-destructive loading of older saves.
 * Active gameplay NEVER reads, writes, or merges a persistent Lumen wallet.
 */
export interface UniversalLumenWallet {
  schema: 1;
  balance: number;
  maxCap: number;
  lifetimeEarned: number;
  lifetimeSpent: number;
  processedTxIds: string[];
  lastUpdatedAt: number;
}

/** Temporary in-session Lumen bank. Created at session start, discarded on exit. */
export interface SessionLumenBank {
  sessionId: string;
  modeId: UniversalLumenModeId;
  startingBalance: number;
  balance: number;
  maxCap: number;
  locked: boolean;
  earnedThisSession: number;
  spentThisSession: number;
  /** Maps spend txId -> remaining refundable amount (prevents unmatched refund minting). */
  outstandingSpends: Record<string, number>;
  /** Exact processed txIds within this session (never evicts during a session). */
  processedTxIds: string[];
}

export interface UniversalLumenHintSpec {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
  cost: number;
  sealTier: AuraTierKey;
  isPremium?: boolean;
}

export interface UniversalLumenModeSchedule {
  modeId: UniversalLumenModeId;
  cleanReward: number;
  streakBonusEvery: number;
  streakBonusAmount: number;
  recoveredReward: number;
  wrongPenalty: number;
  /** Hint offerings calibrated to this activity's cognitive structure. */
  hints: UniversalLumenHintSpec[];
}

/**
 * Calibrated Universal Lumen Economy across Kurogane's playable games.
 * Costs map monotonically to cognitive power & Proto-Aether seal tiers:
 *   1-2 Lumen -> T1/T2 light directional clue
 *   3 Lumen   -> T2/T3 structural / context cue
 *   4 Lumen   -> T3/T4 strong narrowing / partial reveal
 *   6 Lumen   -> T5 deep AI / full breakdown
 */
export const UNIVERSAL_LUMEN_SCHEDULES: Record<UniversalLumenModeId, UniversalLumenModeSchedule> = {
  mode1_kanji: {
    modeId: 'mode1_kanji',
    cleanReward: 2,
    streakBonusEvery: 3,
    streakBonusAmount: 1,
    recoveredReward: 1,
    wrongPenalty: 1,
    hints: [
      {
        id: 'sense_map',
        label: 'Sense Map',
        shortLabel: 'Sense Map',
        description: 'Maps the core conceptual image behind the kanji.',
        cost: 2,
        sealTier: 1,
      },
      {
        id: 'scene_clue',
        label: 'Scene Clue',
        shortLabel: 'Scene Clue',
        description: 'Places the kanji inside an everyday Japanese scene.',
        cost: 3,
        sealTier: 2,
      },
      {
        id: 'word_sound',
        label: 'Word Link',
        shortLabel: 'Word Link',
        description: 'Reveals a real compound anchor without giving away the answer.',
        cost: 4,
        sealTier: 3,
      },
      {
        id: 'rule_out',
        label: 'Cut 2',
        shortLabel: 'Cut 2',
        description: 'Eliminates two decoy choices on the board.',
        cost: 4,
        sealTier: 4,
      },
      {
        id: 'deep_gemini',
        label: 'Gemini Hint',
        shortLabel: 'Gemini Hint',
        description: 'Context-aware deep explanation from AI.RI.',
        cost: 6,
        sealTier: 5,
        isPremium: true,
      },
    ],
  },
  mode1_discovery: {
    modeId: 'mode1_discovery',
    cleanReward: 1,
    streakBonusEvery: 4,
    streakBonusAmount: 1,
    recoveredReward: 0,
    wrongPenalty: 0,
    hints: [
      {
        id: 'sense_map',
        label: 'Sense Map',
        shortLabel: 'Sense Map',
        description: 'Gentle starter clue on unfamiliar kanji.',
        cost: 1,
        sealTier: 1,
      },
      {
        id: 'scene_clue',
        label: 'Scene Clue',
        shortLabel: 'Scene Clue',
        description: 'Everyday context anchor.',
        cost: 2,
        sealTier: 2,
      },
      {
        id: 'rule_out',
        label: 'Cut 2',
        shortLabel: 'Cut 2',
        description: 'Clears two decoys while learning.',
        cost: 3,
        sealTier: 3,
      },
    ],
  },
  mode1_kana: {
    modeId: 'mode1_kana',
    cleanReward: 1,
    streakBonusEvery: 3,
    streakBonusAmount: 1,
    recoveredReward: 0,
    wrongPenalty: 0,
    hints: [
      {
        id: 'kana_row',
        label: 'Row & Vowel',
        shortLabel: 'Row Clue',
        description: 'Shows the consonant row and vowel family (a/i/u/e/o).',
        cost: 1,
        sealTier: 1,
      },
      {
        id: 'kana_mnemonic',
        label: 'Shape Hook',
        shortLabel: 'Shape Hook',
        description: 'Visual memory cue and twin-character distinction.',
        cost: 2,
        sealTier: 2,
      },
      {
        id: 'kana_word',
        label: 'Word Anchor',
        shortLabel: 'Word Anchor',
        description: 'Reveals an everyday Japanese word using this kana.',
        cost: 3,
        sealTier: 3,
      },
      {
        id: 'kana_cut2',
        label: 'Cut 2',
        shortLabel: 'Cut 2',
        description: 'Eliminates two decoy choices.',
        cost: 4,
        sealTier: 4,
      },
    ],
  },
  conjugation_forge: {
    modeId: 'conjugation_forge',
    cleanReward: 2,
    streakBonusEvery: 3,
    streakBonusAmount: 1,
    recoveredReward: 1,
    wrongPenalty: 0,
    hints: [
      {
        id: 'conj_class',
        label: 'Verb / Adj Class',
        shortLabel: 'Word Class',
        description: 'Identifies ichidan, godan, irregular, or adjective inflection class.',
        cost: 2,
        sealTier: 1,
      },
      {
        id: 'conj_rule',
        label: 'Ending Rule',
        shortLabel: 'Rule Clue',
        description: 'Shows the exact transformation pattern for the target form.',
        cost: 3,
        sealTier: 2,
      },
      {
        id: 'conj_stem',
        label: 'Stem & Start',
        shortLabel: 'Stem Reveal',
        description: 'Reveals the conjugated stem prefix before the final inflection.',
        cost: 4,
        sealTier: 4,
      },
    ],
  },
  sentence_forge: {
    modeId: 'sentence_forge',
    cleanReward: 2,
    streakBonusEvery: 3,
    streakBonusAmount: 2,
    recoveredReward: 1,
    wrongPenalty: 0,
    hints: [
      {
        id: 'sent_frame',
        label: 'Pattern Frame',
        shortLabel: 'Frame Clue',
        description: 'Highlights the target grammar frame and register.',
        cost: 2,
        sealTier: 1,
      },
      {
        id: 'sent_opener',
        label: 'First Chunk',
        shortLabel: 'First Chunk',
        description: 'Reveals the opening chunk or particle anchor.',
        cost: 3,
        sealTier: 3,
      },
      {
        id: 'sent_blueprint',
        label: 'Full Skeleton',
        shortLabel: 'Skeleton',
        description: 'Shows the clause order blueprint with particles marked.',
        cost: 4,
        sealTier: 4,
      },
    ],
  },
  particle_arena: {
    modeId: 'particle_arena',
    cleanReward: 2,
    streakBonusEvery: 3,
    streakBonusAmount: 1,
    recoveredReward: 1,
    wrongPenalty: 0,
    hints: [
      {
        id: 'part_role',
        label: 'Role Cue',
        shortLabel: 'Role Cue',
        description: 'Explains the grammatical relationship the blank marks.',
        cost: 2,
        sealTier: 1,
      },
      {
        id: 'part_contrast',
        label: 'Trap Contrast',
        shortLabel: 'Trap Guard',
        description: 'Rules out the most common confuser particle with a quick contrast.',
        cost: 3,
        sealTier: 3,
      },
      {
        id: 'part_cut',
        label: 'Cut Decoy',
        shortLabel: 'Cut Decoy',
        description: 'Eliminates distractor particles on the board.',
        cost: 4,
        sealTier: 4,
      },
    ],
  },
  sense_arena: {
    modeId: 'sense_arena',
    cleanReward: 2,
    streakBonusEvery: 3,
    streakBonusAmount: 1,
    recoveredReward: 1,
    wrongPenalty: 0,
    hints: [
      {
        id: 'sense_register',
        label: 'Register Clue',
        shortLabel: 'Register',
        description: 'Reveals the formality level and social domain of the target sense.',
        cost: 2,
        sealTier: 1,
      },
      {
        id: 'sense_collocation',
        label: 'Collocation',
        shortLabel: 'Collocation',
        description: 'Shows a natural Japanese partner phrase for this sense.',
        cost: 3,
        sealTier: 3,
      },
      {
        id: 'sense_cut',
        label: 'Cut 1 Decoy',
        shortLabel: 'Cut Decoy',
        description: 'Clears an incorrect nuance choice.',
        cost: 4,
        sealTier: 4,
      },
    ],
  },
  living_japanese: {
    modeId: 'living_japanese',
    cleanReward: 2,
    streakBonusEvery: 3,
    streakBonusAmount: 1,
    recoveredReward: 1,
    wrongPenalty: 0,
    hints: [
      {
        id: 'living_cue',
        label: 'Context Cue',
        shortLabel: 'Context Cue',
        description: 'Highlights the key phrase and social register in the scene.',
        cost: 2,
        sealTier: 1,
      },
      {
        id: 'living_nudge',
        label: 'Phrase Starter',
        shortLabel: 'Phrase Hint',
        description: 'Reveals the natural opening chunk for the reply.',
        cost: 3,
        sealTier: 3,
      },
    ],
  },
  talking_airi: {
    modeId: 'talking_airi',
    cleanReward: 2,
    streakBonusEvery: 3,
    streakBonusAmount: 1,
    recoveredReward: 1,
    wrongPenalty: 0,
    hints: [
      {
        id: 'chat_vocab_nudge',
        label: 'Phrase Nudge',
        shortLabel: 'Phrase Nudge',
        description: 'Suggests 2 natural Japanese vocabulary phrases you can weave into your reply.',
        cost: 2,
        sealTier: 2,
      },
      {
        id: 'chat_starter',
        label: 'Reply Frame',
        shortLabel: 'Reply Frame',
        description: 'Gives a skeleton sentence pattern adapted to your level without writing your answer.',
        cost: 3,
        sealTier: 3,
      },
    ],
  },
  fude_dojo: {
    modeId: 'fude_dojo',
    cleanReward: 2,
    streakBonusEvery: 3,
    streakBonusAmount: 1,
    recoveredReward: 1,
    wrongPenalty: 0,
    hints: [],
  },
};

export const SESSION_LUMEN_SCHEDULES = UNIVERSAL_LUMEN_SCHEDULES;

export interface CreateSessionLumenBankParams {
  modeId: UniversalLumenModeId;
  /** Number of configured rounds in this session (scales starting bank smoothly). */
  roundCount?: number;
  /** Optional difficulty tier ('discovery' | 'beginner' | 'guided' | 'standard' | 'adaptive' | 'hard'). */
  difficulty?: string;
  /** Fraction of queued items that are unfamiliar or weak (0..1); higher unfamiliarity gives slightly more starting buffer. */
  unfamiliarRatio?: number;
  /** Explicit override for starting balance (e.g. Mode 1 calibrated budget). */
  startingBalance?: number;
  /** Explicit override for session cap. */
  maxCap?: number;
  /** True when hints/shop are locked for this session (e.g. Hard Crucible). */
  locked?: boolean;
  sessionId?: string;
}

/**
 * Initializes a brand-new, independent temporary session-only Lumen bank.
 * Starting balance and cap are calibrated from session settings & learner readiness.
 * Never reads from or writes to persistent player save storage.
 */
export function createSessionLumenBank(params: CreateSessionLumenBankParams): SessionLumenBank {
  const locked = Boolean(params.locked || params.difficulty === 'hard');
  const sessionId =
    params.sessionId || `sess_lumen_${params.modeId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  if (locked) {
    return {
      sessionId,
      modeId: params.modeId,
      startingBalance: 0,
      balance: 0,
      maxCap: 0,
      locked: true,
      earnedThisSession: 0,
      spentThisSession: 0,
      outstandingSpends: {},
      processedTxIds: [],
    };
  }

  let baseStart: number;
  if (typeof params.startingBalance === 'number' && Number.isFinite(params.startingBalance)) {
    baseStart = Math.max(0, Math.round(params.startingBalance));
  } else {
    const rounds = Math.max(1, Math.round(params.roundCount ?? 8));
    const unfam = Math.max(0, Math.min(1, params.unfamiliarRatio ?? 0.5));
    const diffKey = String(params.difficulty ?? 'standard').toLowerCase();
    const diffMult =
      diffKey === 'discovery' ||
      diffKey === 'beginner' ||
      diffKey === 'guided' ||
      diffKey === 'foundation' ||
      diffKey === 'basic' ||
      diffKey === 'lessons'
        ? 1.18
        : diffKey === 'intermediate' || diffKey === 'social' || diffKey === 'yoon'
          ? 0.92
          : diffKey === 'natural' ||
              diffKey === 'advanced' ||
              diffKey === 'challenge' ||
              diffKey === 'extended' ||
              diffKey === 'surgery' ||
              diffKey === 'contrasts' ||
              diffKey === 'multi_sense' ||
              diffKey === 'contrast_trap' ||
              diffKey === 'sandbox' ||
              diffKey === 'media/advanced'
            ? 0.82
            : 1.0;

    if (params.modeId === 'talking_airi') {
      baseStart = Math.max(4, Math.min(14, Math.round((6 + unfam * 4) * diffMult)));
    } else if (params.modeId === 'mode1_kana') {
      baseStart = Math.max(5, Math.min(20, Math.round((4 + rounds * 0.55 + unfam * 4) * diffMult)));
    } else {
      baseStart = Math.max(5, Math.min(24, Math.round((4 + rounds * 0.65 + unfam * 4.5) * diffMult)));
    }
  }

  const maxCap =
    typeof params.maxCap === 'number' && Number.isFinite(params.maxCap)
      ? Math.max(baseStart, Math.round(params.maxCap))
      : Math.max(baseStart + 12, Math.min(48, Math.round(baseStart * 2.0 + 6)));

  return {
    sessionId,
    modeId: params.modeId,
    startingBalance: baseStart,
    balance: baseStart,
    maxCap,
    locked: false,
    earnedThisSession: 0,
    spentThisSession: 0,
    outstandingSpends: {},
    processedTxIds: [],
  };
}

export interface SessionLumenTxResult {
  bank: SessionLumenBank;
  ok: boolean;
  duplicate: boolean;
  delta: number;
  reason: 'ok' | 'locked' | 'invalid_amount' | 'duplicate_tx' | 'insufficient_balance' | 'capped' | 'no_matching_spend';
}

export function spendSessionLumen(
  bank: SessionLumenBank,
  params: { txId: string; amount: number }
): SessionLumenTxResult {
  if (bank.locked) {
    return { bank, ok: false, duplicate: false, delta: 0, reason: 'locked' };
  }
  const amount = Math.round(params.amount);
  const txId = params.txId.trim();
  if (!txId || !Number.isFinite(amount) || amount <= 0) {
    return { bank, ok: false, duplicate: false, delta: 0, reason: 'invalid_amount' };
  }
  if (bank.processedTxIds.includes(txId)) {
    return { bank, ok: true, duplicate: true, delta: 0, reason: 'duplicate_tx' };
  }
  if (bank.balance < amount) {
    return { bank, ok: false, duplicate: false, delta: 0, reason: 'insufficient_balance' };
  }
  return {
    bank: {
      ...bank,
      balance: bank.balance - amount,
      spentThisSession: bank.spentThisSession + amount,
      outstandingSpends: {
        ...bank.outstandingSpends,
        [txId]: amount,
      },
      processedTxIds: [...bank.processedTxIds, txId],
    },
    ok: true,
    duplicate: false,
    delta: -amount,
    reason: 'ok',
  };
}

export function earnSessionLumen(
  bank: SessionLumenBank,
  params: { txId: string; amount: number }
): SessionLumenTxResult {
  if (bank.locked) {
    return { bank, ok: false, duplicate: false, delta: 0, reason: 'locked' };
  }
  const amount = Math.round(params.amount);
  const txId = params.txId.trim();
  if (!txId || !Number.isFinite(amount) || amount <= 0) {
    return { bank, ok: false, duplicate: false, delta: 0, reason: 'invalid_amount' };
  }
  if (bank.processedTxIds.includes(txId)) {
    return { bank, ok: true, duplicate: true, delta: 0, reason: 'duplicate_tx' };
  }
  const nextBalance = Math.min(bank.maxCap, bank.balance + amount);
  const actualDelta = nextBalance - bank.balance;
  return {
    bank: {
      ...bank,
      balance: nextBalance,
      earnedThisSession: bank.earnedThisSession + Math.max(0, actualDelta),
      processedTxIds: [...bank.processedTxIds, txId],
    },
    ok: true,
    duplicate: false,
    delta: actualDelta,
    reason: actualDelta < amount ? 'capped' : 'ok',
  };
}

/**
 * Strictly refunds up to the remaining refundable balance of a matching prior spend txId.
 * NEVER mints currency from unmatched or already-refunded transactions.
 */
export function refundSessionLumen(
  bank: SessionLumenBank,
  params: { txId: string; originalSpendTxId: string; amount: number }
): SessionLumenTxResult {
  if (bank.locked) {
    return { bank, ok: false, duplicate: false, delta: 0, reason: 'locked' };
  }
  const txId = params.txId.trim();
  const origId = params.originalSpendTxId.trim();
  const reqAmount = Math.round(params.amount);
  if (!txId || !origId || !Number.isFinite(reqAmount) || reqAmount <= 0) {
    return { bank, ok: false, duplicate: false, delta: 0, reason: 'invalid_amount' };
  }
  if (bank.processedTxIds.includes(txId)) {
    return { bank, ok: true, duplicate: true, delta: 0, reason: 'duplicate_tx' };
  }
  const refundable = bank.outstandingSpends[origId] ?? 0;
  if (refundable <= 0) {
    return { bank, ok: false, duplicate: false, delta: 0, reason: 'no_matching_spend' };
  }
  const refundAmt = Math.min(refundable, reqAmount);
  const nextBalance = Math.min(bank.maxCap, bank.balance + refundAmt);
  const actualDelta = nextBalance - bank.balance;
  const nextOutstanding = { ...bank.outstandingSpends };
  const remaining = refundable - refundAmt;
  if (remaining <= 0) {
    delete nextOutstanding[origId];
  } else {
    nextOutstanding[origId] = remaining;
  }
  return {
    bank: {
      ...bank,
      balance: nextBalance,
      spentThisSession: Math.max(0, bank.spentThisSession - refundAmt),
      outstandingSpends: nextOutstanding,
      processedTxIds: [...bank.processedTxIds, txId],
    },
    ok: true,
    duplicate: false,
    delta: actualDelta,
    reason: 'ok',
  };
}

export function penalizeSessionLumen(
  bank: SessionLumenBank,
  params: { txId: string; amount: number }
): SessionLumenTxResult {
  if (bank.locked) {
    return { bank, ok: false, duplicate: false, delta: 0, reason: 'locked' };
  }
  const txId = params.txId.trim();
  const amount = Math.round(params.amount);
  if (!txId || !Number.isFinite(amount) || amount <= 0) {
    return { bank, ok: true, duplicate: false, delta: 0, reason: 'ok' };
  }
  if (bank.processedTxIds.includes(txId)) {
    return { bank, ok: true, duplicate: true, delta: 0, reason: 'duplicate_tx' };
  }
  const deducted = Math.min(bank.balance, amount);
  return {
    bank: {
      ...bank,
      balance: bank.balance - deducted,
      processedTxIds: [...bank.processedTxIds, txId],
    },
    ok: true,
    duplicate: false,
    delta: -deducted,
    reason: 'ok',
  };
}
