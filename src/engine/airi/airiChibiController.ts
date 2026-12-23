import { AiriArchetypeId, AiriMoodId, AiriOutfitId } from '../../types/kanji';

/**
 * Strict Kuudere Chibi Expression Controller for Ai.ri Shirokami.
 *
 * Visual Audit Policy (verified directly against all 102 rendered sprites across 7 outfits):
 * - DEFAULT / ROUTINE POSES (Deadpan, Calm, Observing, Analytical — 12 core + 6 Pure-Honne architecture poses):
 *     idle_deadpan, thinking_scan, explain_holo, curious_tilt, deadpan_tease, tactical_alert,
 *     neural_sync, kanji_sketch, shared_memory, noise_dismiss, quiet_sigh, solemn_vow
 * - RARE / EARNED SMILING & SOFT POSES (Strictly Gated, NEVER Upfront or Routine):
 *     sparkle_surge   -> Big open smile: ONLY S+ session, 8+ clean streak milestone, Kiwami, or T4-T5 Celestial Aura
 *     quiet_approve   -> Warm smile + thumbs up: ONLY 5+ clean streak, leech comeback, or zero-miss Hard Crucible
 *     reluctant_praise -> Blushing praise: ONLY breaking a 2+ loss slump or overcoming fast-slip pattern on 4+ streak
 *     gentle_care     -> Soft smile: ONLY genuine multi-loss exhaustion (lossStreak >= 2) or heavy session setback
 *     midnight_coffee -> Soft smile w/ mug: ONLY genuine late-night hours (23:00-04:59) after cardIndex >= 2
 *     flustered_sweat -> Caught off guard: ONLY sudden edge reactions (not routine misses)
 *
 * All 5 flagship outfits (tactical_operator, casual_tech, white_dress, cyber_academy, midnight_lounge)
 * now ship with 18/18 native sprites. The 2 new bonus outfits (shrine_cyber, stargazer_coat) ship with
 * full native Sheet A (6 core deadpan poses) and clean deadpan fallback mapping for Sheets B & C.
 */

export const DEADPAN_SAFE_MOODS: ReadonlySet<AiriMoodId> = new Set([
  'idle_deadpan',
  'thinking_scan',
  'explain_holo',
  'curious_tilt',
  'deadpan_tease',
  'tactical_alert',
  'neural_sync',
  'kanji_sketch',
  'shared_memory',
  'noise_dismiss',
  'quiet_sigh',
  'solemn_vow',
]);

export const RARE_EARNED_SMILE_MOODS: ReadonlySet<AiriMoodId> = new Set([
  'sparkle_surge',
  'quiet_approve',
  'reluctant_praise',
  'gentle_care',
  'midnight_coffee',
]);

export function isSmilingAiriMood(mood: AiriMoodId): boolean {
  return RARE_EARNED_SMILE_MOODS.has(mood);
}

/**
 * Clean deadpan fallback mapping for bonus Sheet-A-only outfits (shrine_cyber, stargazer_coat)
 * until their optional Sheets B & C are added. Guarantees 0 broken image URLs across all 7x18 pairs.
 */
export const BONUS_OUTFIT_SHEET_A_FALLBACK: Partial<Record<AiriMoodId, AiriMoodId>> = {
  neural_sync: 'thinking_scan',
  kanji_sketch: 'explain_holo',
  shared_memory: 'idle_deadpan',
  noise_dismiss: 'tactical_alert',
  quiet_sigh: 'deadpan_tease',
  solemn_vow: 'idle_deadpan',
  quiet_approve: 'idle_deadpan',
  reluctant_praise: 'flustered_sweat',
  sparkle_surge: 'explain_holo',
  gentle_care: 'idle_deadpan',
  midnight_coffee: 'thinking_scan',
  curious_tilt: 'thinking_scan',
};

const SHEET_A_ONLY_OUTFITS: ReadonlySet<AiriOutfitId> = new Set([
  'shrine_cyber',
  'stargazer_coat',
]);

export function resolveAiriSpritePath(outfit: AiriOutfitId, mood: AiriMoodId): string {
  const effectiveMood = SHEET_A_ONLY_OUTFITS.has(outfit)
    ? BONUS_OUTFIT_SHEET_A_FALLBACK[mood] ?? mood
    : mood;
  return `./chibis/airi/airi_${outfit}_${effectiveMood}.png`;
}

export type AiriExpressionEvent =
  | 'session_start'
  | 'card_open'
  | 'hesitation'
  | 'hint_scene'
  | 'hint_word'
  | 'hint_contrast'
  | 'hint_last_stand'
  | 'selective_eliminate'
  | 'choice_partial_correct'
  | 'choice_wrong_fast_slip'
  | 'choice_wrong_trap'
  | 'choice_wrong_last_attempt'
  | 'choice_wrong_calm'
  | 'resolve_clean'
  | 'resolve_partial'
  | 'resolve_lost'
  | 'resolve_skipped'
  | 'aura_evolution'
  | 'forge_open'
  | 'forge_accept'
  | 'session_end';

export interface AiriExpressionSignals {
  cardIndex?: number;
  liveCombo?: number;
  lossStreak?: number;
  wasSlumping?: boolean;
  isHardKanji?: boolean;
  isHardDifficulty?: boolean;
  isLeech?: boolean;
  isLateNight?: boolean;
  hasVisualTrap?: boolean;
  hasSharedCastHistory?: boolean;
  repeatedFastSlips?: boolean;
  auraNewTier?: number;
  auraIsRare?: boolean;
  sessionGrade?: string;
  sessionRounds?: number;
  sessionLostCount?: number;
  sessionAvgScore?: number;
  usedHints?: number;
  wrongAttempts?: number;
}

export interface AiriExpressionDecision {
  mood: AiriMoodId;
  archetype: AiriArchetypeId;
  earnedSmile: boolean;
}

/**
 * Decides Ai.ri's exact chibi pose and dominant psychological register.
 * Enforces strict deadpan defaults and rare-earned smile gating across all events.
 */
export function selectAiriExpression(
  event: AiriExpressionEvent,
  signals: AiriExpressionSignals = {}
): AiriExpressionDecision {
  const cardIndex = signals.cardIndex ?? 0;
  const combo = signals.liveCombo ?? 0;
  const lossStreak = signals.lossStreak ?? 0;

  switch (event) {
    case 'session_start': {
      // NEVER smile upfront on session start. Always calm deadpan or analytical scan.
      if (signals.hasVisualTrap) {
        return { mood: 'tactical_alert', archetype: 'origami', earnedSmile: false };
      }
      return { mood: 'idle_deadpan', archetype: 'origami', earnedSmile: false };
    }

    case 'card_open': {
      // Strictly deadpan/observing on card entry. Only midnight_coffee after cardIndex >= 2 late at night!
      if (signals.isLateNight && cardIndex >= 2 && cardIndex % 3 === 2) {
        return { mood: 'midnight_coffee', archetype: 'kanade', earnedSmile: true };
      }
      if (signals.hasVisualTrap) {
        return { mood: 'tactical_alert', archetype: 'origami', earnedSmile: false };
      }
      if (signals.isLeech) {
        return { mood: 'tactical_alert', archetype: 'kanade', earnedSmile: false };
      }
      if (signals.hasSharedCastHistory) {
        return { mood: 'shared_memory', archetype: 'tsukiko', earnedSmile: false };
      }
      if (signals.repeatedFastSlips) {
        return { mood: 'quiet_sigh', archetype: 'tsukiko', earnedSmile: false };
      }
      if (signals.isHardKanji) {
        return { mood: 'thinking_scan', archetype: 'rei', earnedSmile: false };
      }
      return {
        mood: cardIndex % 2 === 0 ? 'idle_deadpan' : 'thinking_scan',
        archetype: cardIndex % 2 === 0 ? 'origami' : 'mashiro',
        earnedSmile: false,
      };
    }

    case 'hesitation': {
      // Calm, zero-pressure stillness (NOT smiling gentle_care!).
      return { mood: 'curious_tilt', archetype: 'kanade', earnedSmile: false };
    }

    case 'hint_scene': {
      return { mood: 'kanji_sketch', archetype: 'mashiro', earnedSmile: false };
    }

    case 'hint_word': {
      return {
        mood: signals.hasSharedCastHistory ? 'shared_memory' : 'explain_holo',
        archetype: signals.hasSharedCastHistory ? 'tsukiko' : 'origami',
        earnedSmile: false,
      };
    }

    case 'hint_contrast': {
      return { mood: 'thinking_scan', archetype: 'origami', earnedSmile: false };
    }

    case 'hint_last_stand': {
      return { mood: 'solemn_vow', archetype: 'rei', earnedSmile: false };
    }

    case 'selective_eliminate': {
      return { mood: 'noise_dismiss', archetype: 'origami', earnedSmile: false };
    }

    case 'choice_partial_correct': {
      // Calm confirmation, focused on remaining unchosen meaning(s). Never beaming smile mid-card!
      return { mood: 'curious_tilt', archetype: 'origami', earnedSmile: false };
    }

    case 'choice_wrong_fast_slip': {
      return {
        mood: (signals.wrongAttempts ?? 0) >= 2 ? 'quiet_sigh' : 'deadpan_tease',
        archetype: 'tsukiko',
        earnedSmile: false,
      };
    }

    case 'choice_wrong_trap': {
      return { mood: 'noise_dismiss', archetype: 'origami', earnedSmile: false };
    }

    case 'choice_wrong_last_attempt': {
      return { mood: 'solemn_vow', archetype: 'rei', earnedSmile: false };
    }

    case 'choice_wrong_calm': {
      return { mood: 'thinking_scan', archetype: 'kanade', earnedSmile: false };
    }

    case 'resolve_clean': {
      const cleanZero = (signals.wrongAttempts ?? 0) === 0 && (signals.usedHints ?? 0) === 0;
      // Ultra-rare beaming smile: ONLY exact major streak milestones (8, 12, 16...)
      if (cleanZero && combo >= 8 && combo % 4 === 0) {
        return { mood: 'sparkle_surge', archetype: 'mashiro', earnedSmile: true };
      }
      // Rare reluctant blush: breaking a 2+ loss slump cleanly or recovering from fast-slip habit on a 4+ run
      if (signals.wasSlumping || (signals.repeatedFastSlips && cleanZero && combo >= 4)) {
        return { mood: 'reluctant_praise', archetype: 'tsukiko', earnedSmile: true };
      }
      // Rare warm quiet approve: 5+ clean streak, clean leech redemption, or zero-miss Hard Crucible
      if (
        (cleanZero && combo >= 5) ||
        (cleanZero && signals.isLeech) ||
        (cleanZero && signals.isHardDifficulty && signals.isHardKanji)
      ) {
        return { mood: 'quiet_approve', archetype: 'origami', earnedSmile: true };
      }
      // Routine solves stay strictly deadpan / composed!
      return {
        mood: combo >= 3 ? 'curious_tilt' : 'idle_deadpan',
        archetype: combo >= 3 ? 'origami' : 'rei',
        earnedSmile: false,
      };
    }

    case 'resolve_partial': {
      return { mood: 'thinking_scan', archetype: 'kanade', earnedSmile: false };
    }

    case 'resolve_lost': {
      // Soft care ONLY when the user has hit a genuine multi-loss streak (>= 2)
      if (lossStreak >= 2) {
        return { mood: 'gentle_care', archetype: 'kanade', earnedSmile: true };
      }
      return { mood: 'solemn_vow', archetype: 'rei', earnedSmile: false };
    }

    case 'resolve_skipped': {
      return { mood: 'explain_holo', archetype: 'rei', earnedSmile: false };
    }

    case 'aura_evolution': {
      // ONLY rare T4-T5 Celestial evolutions earn sparkle_surge! Routine T1-T3 stay deadpan/observant!
      if ((signals.auraNewTier ?? 1) >= 4 || signals.auraIsRare) {
        return { mood: 'sparkle_surge', archetype: 'mashiro', earnedSmile: true };
      }
      return { mood: 'curious_tilt', archetype: 'mashiro', earnedSmile: false };
    }

    case 'forge_open': {
      return { mood: 'kanji_sketch', archetype: 'origami', earnedSmile: false };
    }

    case 'forge_accept': {
      return { mood: 'kanji_sketch', archetype: 'mashiro', earnedSmile: false };
    }

    case 'session_end': {
      const rounds = signals.sessionRounds ?? 0;
      const lost = signals.sessionLostCount ?? 0;
      const grade = signals.sessionGrade ?? 'B';
      if (grade === 'S+' && rounds >= 5 && lost === 0) {
        return { mood: 'sparkle_surge', archetype: 'mashiro', earnedSmile: true };
      }
      if ((grade === 'S' || grade === 'S+') && lost === 0 && rounds >= 4) {
        return { mood: 'reluctant_praise', archetype: 'tsukiko', earnedSmile: true };
      }
      if (lost >= 3 || (signals.sessionAvgScore ?? 100) < 55) {
        return { mood: 'gentle_care', archetype: 'kanade', earnedSmile: true };
      }
      if (signals.isLateNight) {
        return { mood: 'midnight_coffee', archetype: 'kanade', earnedSmile: true };
      }
      return { mood: 'idle_deadpan', archetype: 'origami', earnedSmile: false };
    }
  }
}
