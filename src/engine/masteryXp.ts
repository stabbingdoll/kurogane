import {
  KanjiProgress,
  MasteryRankInfo,
  MasteryXpBreakdown,
  Mode1QuestionVariant,
} from '../types/kanji';
import { getKanjiByChar } from '../data/kanjiCatalog';
import { MODE2_BALANCE_CONFIG } from './balanceConfig';

export interface RankTierDef {
  title: string;
  japaneseTitle: string;
  floorXp: number;
  accentHex: string;
}

/** Archived ladder. Used only to preserve titles on old saves. */
export const LEGACY_RANKS: RankTierDef[] = [
  { title: 'Unforged Initiate', japaneseTitle: '見習い', floorXp: 0, accentHex: '#94a3b8' },
  { title: 'Iron Apprentice', japaneseTitle: '鉄弟子', floorXp: 450, accentHex: '#cbd5e1' },
  { title: 'Kana Wayfarer', japaneseTitle: '仮名旅人', floorXp: 1200, accentHex: '#7dd3fc' },
  { title: 'Shrine Scribe', japaneseTitle: '社書生', floorXp: 2400, accentHex: '#34d399' },
  { title: 'Bladesmith Adept', japaneseTitle: '鍛冶師', floorXp: 4200, accentHex: '#a78bfa' },
  { title: 'Lexicon Keeper', japaneseTitle: '語彙守', floorXp: 6800, accentHex: '#f472b6' },
  { title: 'Crimson Scholar', japaneseTitle: '紅学者', floorXp: 10500, accentHex: '#fb7185' },
  { title: 'Gilded Chronicler', japaneseTitle: '金箔録', floorXp: 15500, accentHex: '#f59e0b' },
  { title: 'Shinto Archivist', japaneseTitle: '神道典', floorXp: 22000, accentHex: '#eab308' },
  { title: 'Kiwami Virtuoso', japaneseTitle: '極達人', floorXp: 31000, accentHex: '#fb923c' },
  { title: 'Obsidian Sovereign', japaneseTitle: '黒鉄王', floorXp: 43000, accentHex: '#38bdf8' },
  { title: 'Grand Manuscript Master', japaneseTitle: '大典極', floorXp: 60000, accentHex: '#fef08a' },
];

// The crest grows from a spark in the forge to the sky over Kurogane.
export const MASTERY_RANKS = [
  ['First Spark', '火花', '火'], ['Blue Flame', '青い炎', '炎'], ['Crimson Lotus', '紅蓮', '蓮'],
  ['Tempered Steel', '鍛鋼', '鋼'], ['Silver Blade', '銀の刃', '刃'], ['Peerless Sword', '天下無双の刀', '刀'],
  ['Crescent Moon', '三日月', '月'], ['Midnight Sun', '白夜', '夜'], ['Starfall', '流星', '星'],
  ['Daybreak', '暁', '暁'], ['Solar Crown', '日輪', '輪'], ['Eternal Kurogane', '久遠の黒鉄', '極'],
].map(([title, japaneseTitle, glyph], i) => ({ ...LEGACY_RANKS[i], title, japaneseTitle, glyph }));

export function getLocalDateKey(nowMs: number = Date.now()): string {
  const d = new Date(nowMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function computeNextDailyStreak(
  prevDate: string,
  prevStreak: number,
  nowMs: number = Date.now()
): { dailyStreak: number; activeDate: string } {
  const today = getLocalDateKey(nowMs);
  if (!prevDate) {
    return { dailyStreak: 1, activeDate: today };
  }
  if (prevDate === today) {
    return { dailyStreak: Math.max(1, prevStreak), activeDate: today };
  }
  const yesterday = getLocalDateKey(nowMs - 86_400_000);
  if (prevDate === yesterday) {
    return { dailyStreak: Math.max(1, prevStreak) + 1, activeDate: today };
  }
  return { dailyStreak: 1, activeDate: today };
}

/** Legacy XP ladder for archive skins and one-time save migration only. */
export function getMasteryRank(totalXp: number): MasteryRankInfo {
  const safeXp = Math.max(0, Math.floor(totalXp));
  let idx = 0;
  for (let i = LEGACY_RANKS.length - 1; i >= 0; i--) {
    if (safeXp >= LEGACY_RANKS[i].floorXp) {
      idx = i;
      break;
    }
  }
  const current = LEGACY_RANKS[idx];
  const next = LEGACY_RANKS[idx + 1];
  const rankFloorXp = current.floorXp;
  const nextRankXp = next ? next.floorXp : current.floorXp;
  const span = Math.max(1, nextRankXp - rankFloorXp);
  const progressPct = next
    ? Math.min(100, Math.max(0, Math.round(((safeXp - rankFloorXp) / span) * 100)))
    : 100;

  return {
    rankIndex: idx,
    title: current.title,
    japaneseTitle: current.japaneseTitle,
    currentXp: safeXp,
    rankFloorXp,
    nextRankXp,
    progressPct,
    accentHex: current.accentHex,
  };
}

export interface Mode1XpInput {
  score: number; // 0..100 accuracy quality score
  wrongAttempts: number;
  hintsUsed: number;
  skipped: boolean;
  variant: Mode1QuestionVariant;
  promptType?: 'english' | 'hiragana';
  kanjiChar?: string;
  testedMeanings: string[];
  prevProgress?: KanjiProgress;
  dailyStreak: number;
  /** True when the learner studied this kanji via Learn First & Re-Queue earlier in the session. */
  studied?: boolean;
  difficulty?: 'discovery' | 'guided' | 'adaptive' | 'hard';
  nowMs?: number;
}

/**
 * Grindy, novelty-first Mastery XP calculator for Mode 1.
 * - Base recognition XP is intentionally modest (max 24 XP) and decays steeply on same-day repeats.
 * - Genuine learning milestones pay heavily: first-time kanji discovery, new meaning nuances,
 *   Select-All multi-sense sweeps, spaced recall after hours/days away, and daily streak consistency.
 */
export function computeMode1MasteryXp(input: Mode1XpInput): MasteryXpBreakdown {
  const now = input.nowMs ?? Date.now();
  const today = getLocalDateKey(now);
  const notes: string[] = [];

  if (input.skipped || input.score <= 0) {
    return {
      totalXp: 0,
      recognitionXp: 0,
      noveltyXp: 0,
      selectAllXp: 0,
      forgeXp: 0,
      spacedBonusXp: 0,
      streakBonusXp: 0,
      repeatDecayApplied: false,
      notes: ['Moved on'],
    };
  }

  const prev = input.prevProgress;
  const isClean = input.wrongAttempts === 0 && input.hintsUsed === 0;
  const qualityRatio = Math.max(0.2, Math.min(1, input.score / 100));

  // Base recognition XP is deliberately modest (24 XP max) to prevent mindless score inflation
  let baseRec = Math.round(24 * qualityRatio);

  // Diminishing returns on raw repetition within the same day or already-mastered single gloss/reading
  const isHiragana = input.promptType === 'hiragana';
  const sameDayRepeats =
    prev && prev.lastRepeatDate === today ? prev.sameDayRepeatCount : 0;
  const masteredSet = isHiragana
    ? new Set([
        ...(prev?.masteredReadings ?? []).map((r) => r.trim()),
        ...(prev?.typedReadings ?? []).map((r) => r.trim()),
      ])
    : new Set((prev?.masteredMeanings ?? []).map((m) => m.toLowerCase()));
  const newlyMasteredMeanings = input.testedMeanings.filter((m) =>
    isHiragana ? !masteredSet.has(m.trim()) : !masteredSet.has(m.toLowerCase())
  );

  // Anti-English-Crutch Balance:
  // If the learner already mastered ALL English meanings of this kanji yet has 0 Japanese hiragana readings,
  // gently dampen repeated pure-English XP while rewarding Hiragana blindspot closures generously!
  const kanjiEntry = input.kanjiChar ? getKanjiByChar(input.kanjiChar) : undefined;
  const totalMeaningCount = kanjiEntry?.allMeanings.length ?? 0;
  const alreadyHasReadings =
    (prev?.masteredReadings?.length ?? 0) > 0 || (prev?.typedReadings?.length ?? 0) > 0;
  const englishCrutchMaxed =
    !isHiragana &&
    totalMeaningCount > 0 &&
    (prev?.masteredMeanings?.length ?? 0) >= totalMeaningCount &&
    !alreadyHasReadings &&
    newlyMasteredMeanings.length === 0;

  let repeatDecayApplied = false;
  if (englishCrutchMaxed) {
    repeatDecayApplied = true;
    baseRec = Math.max(5, Math.round(baseRec * 0.35));
    notes.push('Meanings covered. Try Hiragana for reading practice and Tsukiyomi Aura.');
  } else if (sameDayRepeats >= 1 && newlyMasteredMeanings.length === 0) {
    repeatDecayApplied = true;
    const decayFactor = sameDayRepeats === 1 ? 0.55 : sameDayRepeats === 2 ? 0.32 : 0.2;
    baseRec = Math.max(5, Math.round(baseRec * decayFactor));
    notes.push('Recent repeat. Try new kanji or Golden Forge.');
  } else if (prev && prev.correctCount >= 4 && newlyMasteredMeanings.length === 0) {
    const elapsedHours = (now - prev.lastSeenAt) / 3_600_000;
    if (elapsedHours < 4) {
      repeatDecayApplied = true;
      baseRec = Math.max(6, Math.round(baseRec * 0.45));
      notes.push('Short-interval repeat decay');
    }
  }

  const isStudied = Boolean(input.studied);
  const isDiscovery = input.difficulty === 'discovery';

  // Supported re-queued Learn First answers log honest study progress, NEVER "First-time Kanji mastery"
  if (isStudied) {
    const studyRecXp = Math.max(4, Math.round(baseRec * 0.55));
    const studyNotes = [
      'Supported study recall (re-queued from Learn First)',
      ...(!prev || prev.correctCount === 0
        ? ['Study exposure logged (recall independently later for mastery)']
        : ['Study reinforcement logged']),
    ];
    return {
      totalXp: studyRecXp,
      recognitionXp: studyRecXp,
      noveltyXp: 0,
      selectAllXp: 0,
      forgeXp: 0,
      spacedBonusXp: 0,
      streakBonusXp: 0,
      repeatDecayApplied: false,
      notes: studyNotes,
    };
  }

  // Novelty bonuses: first time ever conquering this kanji OR unlocking a brand-new meaning / Japanese reading!
  let noveltyXp = 0;
  if (!prev || prev.correctCount === 0) {
    noveltyXp += isDiscovery ? (isClean ? 12 : 6) : isClean ? 28 : 14;
    notes.push(isDiscovery ? 'First Discovery recognition' : 'First-time Kanji mastery');
  }
  if (newlyMasteredMeanings.length > 0) {
    const perSense = isDiscovery
      ? isClean
        ? 10
        : 5
      : isHiragana
        ? isClean
          ? 28
          : 14
        : isClean
          ? 22
          : 10;
    noveltyXp += newlyMasteredMeanings.length * perSense;
    notes.push(
      isHiragana
        ? newlyMasteredMeanings.length > 1
          ? `${newlyMasteredMeanings.length} new Japanese versions unlocked (Blindspot Bonus)`
          : 'New Japanese reading unlocked (Blindspot Bonus)'
        : isDiscovery
          ? newlyMasteredMeanings.length > 1
            ? `${newlyMasteredMeanings.length} new Discovery meanings practiced`
            : 'New Discovery meaning practiced'
          : newlyMasteredMeanings.length > 1
            ? `${newlyMasteredMeanings.length} new meaning nuances unlocked`
            : 'New meaning nuance unlocked'
    );
  }

  // Select-All Multi-Sense Bonus
  let selectAllXp = 0;
  if (input.variant === 'select-all') {
    selectAllXp = isClean ? 48 : Math.round(24 * qualityRatio);
    notes.push(isClean ? 'Select-All flawless sweep' : 'Select-All multi-sense bonus');
  }

  // Spaced-Recall Bonus (returning cleanly after 6h+ or 24h+)
  let spacedBonusXp = 0;
  if (prev && prev.lastSeenAt > 0 && prev.correctCount >= 1 && input.wrongAttempts === 0) {
    const elapsedHours = (now - prev.lastSeenAt) / 3_600_000;
    if (elapsedHours >= 24) {
      spacedBonusXp = 38;
      notes.push('24h+ deep spaced recall');
    } else if (elapsedHours >= 6) {
      spacedBonusXp = 20;
      notes.push('6h+ spaced recall');
    }
  }

  // Daily Consistency Streak Multiplier (+5% per day starting Day 2, up to +35%)
  const streakMultiplier =
    input.dailyStreak >= 2 ? Math.min(0.35, (input.dailyStreak - 1) * 0.05) : 0;
  const subtotal = baseRec + noveltyXp + selectAllXp + spacedBonusXp;
  const streakBonusXp =
    streakMultiplier > 0 && !repeatDecayApplied
      ? Math.round(subtotal * streakMultiplier)
      : 0;
  if (streakBonusXp > 0) {
    notes.push(`${input.dailyStreak}-day consistency streak (+${Math.round(streakMultiplier * 100)}%)`);
  }

  const totalXp = subtotal + streakBonusXp;

  return {
    totalXp,
    recognitionXp: baseRec,
    noveltyXp,
    selectAllXp,
    forgeXp: 0,
    spacedBonusXp,
    streakBonusXp,
    repeatDecayApplied,
    notes,
  };
}

/** Unified Mastery XP for Mode 2 / 2.5 sentence mastery (legacy helper kept for Mode 2 Stage Hub). */
export function computeMode2MasteryXp(params: {
  score: number;
  skipped: boolean;
  isNewSentence: boolean;
  usedRomaji: boolean;
  dailyStreak: number;
}): number {
  if (params.skipped || params.score <= 0) return 0;
  const base = Math.round((params.score / 100) * (params.isNewSentence ? 52 : 18));
  const purist = !params.usedRomaji && params.score >= 95 ? 16 : 0;
  const streakMult = params.dailyStreak >= 2 ? 1 + Math.min(0.35, (params.dailyStreak - 1) * 0.05) : 1;
  return Math.round((base + purist) * streakMult);
}

export interface RebalancedMode2XpResult {
  totalXp: number;
  baseXp: number;
  challengeBonusApplied: boolean;
  repeatDecayApplied: boolean;
  effectiveMultiplier: number;
  notes: string[];
}

/**
 * Rebalanced Mode 2.0 / 2.5 Mainframe XP economy:
 * - Heavily nerfed base gains (14 XP new / 5 XP repeat vs legacy 52 / 18)
 * - Scaled by creator-configurable globalMode2PointModifier (default 0.65)
 * - Dampened by romaji (×0.80), hint use (×0.65), wrong taps (-25% each, floor ×0.25),
 *   and same-day repeats (×0.50 / ×0.25)
 * - Enhanced Difficulty zero-aid clean clear awards ×1.50 Mastery Challenge Bonus
 */
export function computeRebalancedMode2Xp(params: {
  isNewSentence: boolean;
  wrongAttempts: number;
  usedHint: boolean;
  usedRomaji: boolean;
  sameDayRepeats: number;
  isEnhancedNoAidClean: boolean;
  globalPointModifier?: number;
  auraPointModifier?: number;
  choiceDifficultyMultiplier?: number;
  lost?: boolean;
  skipped?: boolean;
}): RebalancedMode2XpResult {
  if (params.skipped || params.lost) {
    return {
      totalXp: 0,
      baseXp: 0,
      challengeBonusApplied: false,
      repeatDecayApplied: false,
      effectiveMultiplier: 0,
      notes: [params.lost ? 'Round lost' : 'Skipped'],
    };
  }

  const notes: string[] = [];
  const baseXp = params.isNewSentence
    ? MODE2_BALANCE_CONFIG.baseNewWordXp
    : MODE2_BALANCE_CONFIG.baseReviewWordXp;
  const qualityRatio = Math.max(
    MODE2_BALANCE_CONFIG.wrongAttemptFloorMultiplier,
    Math.min(1, 1 - params.wrongAttempts * MODE2_BALANCE_CONFIG.wrongAttemptPenaltyPerMiss)
  );
  const romajiFactor = params.usedRomaji ? MODE2_BALANCE_CONFIG.romajiAidMultiplier : 1.0;
  const hintFactor = params.usedHint ? MODE2_BALANCE_CONFIG.hintAidMultiplier : 1.0;
  const aidFactor = romajiFactor * hintFactor;

  const repeatDecay =
    params.sameDayRepeats <= 0
      ? 1.0
      : params.sameDayRepeats === 1
        ? MODE2_BALANCE_CONFIG.sameDayRepeat1Multiplier
        : MODE2_BALANCE_CONFIG.sameDayRepeat2PlusMultiplier;
  const repeatDecayApplied = repeatDecay < 1.0;
  if (repeatDecayApplied) {
    notes.push(`Same-day repeat decay (×${repeatDecay.toFixed(2)})`);
  }

  const challengeBonusApplied = Boolean(params.isEnhancedNoAidClean && params.wrongAttempts === 0);
  const challengeMult = challengeBonusApplied
    ? MODE2_BALANCE_CONFIG.enhancedChallengeBonusMultiplier
    : 1.0;
  if (challengeBonusApplied) {
    notes.push('Enhanced Difficulty Zero-Aid Bonus (+50%)');
  }

  const choiceMult = Math.max(1.0, Math.min(1.65, params.choiceDifficultyMultiplier ?? 1.0));
  if (choiceMult > 1.0) {
    notes.push(`Grid difficulty scaling (×${choiceMult.toFixed(2)})`);
  }

  const globalMod = Math.max(
    0.15,
    Math.min(2.0, params.globalPointModifier ?? MODE2_BALANCE_CONFIG.globalMode2PointModifier)
  );
  const auraMod = Math.max(0.25, Math.min(2.5, params.auraPointModifier ?? 1.0));
  const effectiveMultiplier = Number(
    (qualityRatio * aidFactor * repeatDecay * challengeMult * choiceMult * globalMod * auraMod).toFixed(3)
  );

  const totalXp = Math.max(1, Math.round(baseXp * effectiveMultiplier));
  if (params.usedHint) notes.push(`Hint clarity dampener (×${MODE2_BALANCE_CONFIG.hintAidMultiplier.toFixed(2)})`);
  if (params.usedRomaji && !challengeBonusApplied) {
    notes.push(`Romaji aid dampener (×${MODE2_BALANCE_CONFIG.romajiAidMultiplier.toFixed(2)})`);
  }
  notes.push(`Economy modifier ×${globalMod.toFixed(2)}`);

  return {
    totalXp,
    baseXp,
    challengeBonusApplied,
    repeatDecayApplied,
    effectiveMultiplier,
    notes,
  };
}

/** Unified Mastery XP for Specialized Lesson redemption. */
export function computeSpecializedMasteryXp(params: {
  score: number;
  timedOut: boolean;
  isFastSolve: boolean;
  dailyStreak: number;
}): number {
  if (params.timedOut) return 15;
  const base = Math.round((params.score / 160) * 58) + (params.isFastSolve ? 18 : 0);
  const streakMult = params.dailyStreak >= 2 ? 1 + Math.min(0.35, (params.dailyStreak - 1) * 0.05) : 1;
  return Math.round(base * streakMult);
}

/** Unified Mastery XP for Mode 3 Kiwami Mastery Trial. */
export function computeMode3MasteryXp(params: {
  score: number;
  masteryEarned: boolean;
  firstTimeMastered: boolean;
  dailyStreak: number;
}): number {
  const base = Math.round((params.score / 100) * 75);
  const sealBonus = params.firstTimeMastered ? 140 : params.masteryEarned ? 35 : 0;
  const streakMult = params.dailyStreak >= 2 ? 1 + Math.min(0.35, (params.dailyStreak - 1) * 0.05) : 1;
  return Math.round((base + sealBonus) * streakMult);
}
