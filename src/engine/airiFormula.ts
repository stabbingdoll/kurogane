import { getKanjiByChar } from '../data/kanjiCatalog';
import {
  detectLiveBoardVisualTrap,
  findSessionCrossLink,
  getKanjiCompoundLinks,
  getKanjiShapeIntuition,
  identifyConfusedTwinForChoice,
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
  Mode2WordMemory,
  RoundResultItem,
} from '../types/kanji';
import { kanaToRomaji } from '../utils/japanese';
import { evaluateLiveKanjiAura2 } from './aura2Engine';
import { evaluateMode1KanjiPsychometrics } from './mode1SmartEngine';

// =============================================================================
// 1. MULTI-OUTFIT & 12-EXPRESSION SPRITE REGISTRY (54 HIGH-RES MODE-2.0 CHIBIS)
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
    tagline: '2 AM obsidian-cyan hoodie & warm telemetry mug',
    accentHex: '#67e8f9',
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
  'thinking_scan',
  'explain_holo',
  'deadpan_tease',
  'flustered_sweat',
  'tactical_alert',
  'quiet_approve',
  'reluctant_praise',
  'sparkle_surge',
  'gentle_care',
  'midnight_coffee',
  'curious_tilt',
];

export const AIRI_MOOD_META: Record<AiriMoodId, AiriMoodMeta> = {
  idle_deadpan: {
    id: 'idle_deadpan',
    jpLabel: '待機',
    shortLabel: '待機',
    emoteJp: '……観測中',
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
    emoteJp: 'ヒント展開✦',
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
    emoteJp: '……っ！？',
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
    emoteJp: '視覚的トラップ!',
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
    emoteJp: '見抜いたね✦',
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
    shortLabel: '形、見て',
    emoteJp: '……こっち',
    archetypeAffinity: 'mashiro',
    animClass: 'airi-anim-curious',
    accentHex: '#bae6fd',
    auraColor: 'rgba(186, 230, 253, 0.22)',
    borderClass: 'border-[#bae6fd]/45',
  },
};

/**
 * Midnight Lounge currently ships 6 Sheet-B poses; map Sheet-A moods cleanly onto
 * those 6 sprites so zero broken images ever happen when browsing Midnight Lounge.
 */
const MIDNIGHT_LOUNGE_FALLBACK: Partial<Record<AiriMoodId, AiriMoodId>> = {
  idle_deadpan: 'midnight_coffee',
  thinking_scan: 'curious_tilt',
  explain_holo: 'curious_tilt',
  deadpan_tease: 'reluctant_praise',
  flustered_sweat: 'gentle_care',
  tactical_alert: 'curious_tilt',
};

export function getAiriSpriteUrl(outfit: AiriOutfitId, mood: AiriMoodId): string {
  const effectiveMood =
    outfit === 'midnight_lounge' ? MIDNIGHT_LOUNGE_FALLBACK[mood] ?? mood : mood;
  return `./chibis/airi/airi_${outfit}_${effectiveMood}.png`;
}

// =============================================================================
// 2. 5-ARCHETYPE MOTHER-BASELINE JP/EN PHRASE BANKS & ANTI-REPETITION ENGINE
// =============================================================================

export const AIRI_ARCHETYPE_LABELS: Record<AiriArchetypeId, { name: string; color: string }> = {
  origami: { name: 'Tactical Telemetry', color: '#38bdf8' },
  tsukiko: { name: 'Deadpan Tease', color: '#c4b5fd' },
  kanade: { name: 'Quiet Care', color: '#93c5fd' },
  rei: { name: 'Serene Resolve', color: '#bae6fd' },
  mashiro: { name: 'Shape Intuition', color: '#67e8f9' },
};

const JP_BANKS = {
  firstContact: [
    '「初観測。」',
    '……新しい漢字。',
    '初観測を確認。',
    '……形、よく見て。',
  ],
  decayReturn: [
    '「再検証。」',
    '……ちゃんと覚えてた？',
    '記憶の定着を再確認。',
    '……久しぶりだね。',
  ],
  leechAlert: [
    '「焦点修正。」',
    '……無理しないで。',
    '記録は私が守る。',
    '……次、落ち着いて。',
  ],
  mode2Bridge: [
    '「記録照合済み。」',
    '……さっきと同じ形。',
    'データ通り。',
    '……覚えてた？',
  ],
  lateNight: [
    '……まだ起きてるの？',
    '休んでもいいのに。',
    '……無理しないで。',
  ],
  fastSlip: [
    '……指が滑っただけですよね？',
    '……今の、わざとですか？',
    '急ぎすぎですよ。',
    '油断しすぎです。',
  ],
  trapWrong: [
    '「視覚的トラップを確認。」',
    '「視線誘導。」',
    '……似てるけど、違う。',
    '変なところで迷いますね。',
  ],
  lastAttempt: [
    '「焦点修正。」',
    '「回避して。」',
    '……深呼吸して。',
    '焦らなくていい。',
  ],
  wrongCalm: [
    '「誤差の範囲。」',
    '……そう。次。',
    '……変なの。そこじゃない。',
    '効率が悪い。落ち着いて。',
  ],
  hesitation: [
    '……こっち、見て。',
    '……ヒント、出そうか？',
    '……迷わなくていい。',
    '変なところで迷いますね。',
  ],
  perfectClean: [
    '「計算通り。」',
    '「確認済み。」',
    '「予測通り。」',
    '……悪くない。',
  ],
  reluctantPraise: [
    '……ちょっとだけ、見直しました。',
    '予想外ですね。……いい意味で。',
    '……悪くない。',
    'まあ、いいですけど。……すごい。',
  ],
  streakSurge: [
    '「見抜いたね。」',
    '……すごい。',
    '異常なし。……見事。',
    '記録完了。……きれい。',
  ],
  partialCredit: [
    '「誤差の範囲。」',
    '……それで十分。',
    '半分以上は確認済み。',
  ],
  lossCare: [
    '大丈夫。記録は私が守る。',
    '……わかった。次で取り返そう。',
    '……無理しないで。消えないよ。',
    '……それでいい。今のうちに覚えよう。',
  ],
  comeback: [
    '……よかった。戻ってきた。',
    '「再検証、完了。」',
    '……ちゃんと見てるよ。',
  ],
  hintLead1: [
    '「記録照合。」',
    '……こっち。',
    '「視線誘導。」',
    '……形、よく見て。',
  ],
  hintLead2: [
    '「詳細解析。」',
    '……左だけ違う、とか見て。',
    '「焦点修正。」',
    '……できるよ。',
  ],
};

function pickFresh(options: string[], seed: number, recentPhrases?: string[]): string {
  if (options.length === 0) return '';
  const recentSet = new Set(recentPhrases ?? []);
  const fresh = options.filter((o) => !recentSet.has(o));
  const pool = fresh.length > 0 ? fresh : options;
  const idx = Math.abs(seed) % pool.length;
  return pool[idx];
}

// =============================================================================
// 3. STRICT ANTI-SPOILER ENGINE (ZERO ANSWER LEAK GUARANTEED!)
// =============================================================================

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'into', 'onto', 'over', 'under',
  'about', 'this', 'that', 'one', 'two', 'three', 'some', 'all', 'not',
  'out', 'off', 'too', 'very', 'just', 'can', 'has', 'have', 'are', 'was',
  'its', 'your', 'you', 'word', 'kanji', 'meaning', 'thing', 'like', 'more',
  'used', 'part', 'side', 'left', 'right', 'top', 'bottom', 'inside',
]);

function extractTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t));
}

function tokenMatches(candidate: string, forbidden: string): boolean {
  if (candidate === forbidden) return true;
  if (candidate.length >= 4 && forbidden.length >= 4) {
    // Stem-aware overlap: "electric" vs "electricity", "train" vs "trains", "gate" vs "gates"
    const minLen = Math.min(candidate.length, forbidden.length);
    const stemLen = Math.max(4, minLen - 2);
    if (
      candidate.startsWith(forbidden.slice(0, stemLen)) ||
      forbidden.startsWith(candidate.slice(0, stemLen))
    ) {
      return true;
    }
  }
  return false;
}

export function buildSpoilerFilter(kanji: KanjiEntry, targetMeanings: string[]) {
  const activeTargets = (targetMeanings.length > 0 ? targetMeanings : [kanji.meaning])
    .map((m) => m.trim())
    .filter(Boolean);

  const forbiddenFull = Array.from(
    new Set([kanji.meaning, ...activeTargets].map((s) => s.toLowerCase().trim()).filter(Boolean))
  );
  const forbiddenTokens = new Set<string>();
  for (const phrase of forbiddenFull) {
    for (const tok of extractTokens(phrase)) {
      forbiddenTokens.add(tok);
    }
  }

  const hasLeak = (text: string): boolean => {
    const lower = text.toLowerCase();
    for (const phrase of forbiddenFull) {
      if (phrase.length < 3 || STOPWORDS.has(phrase)) continue;
      const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp(`\\b${escaped}\\b`, 'i').test(lower)) return true;
    }
    const tokens = extractTokens(text);
    for (const tok of tokens) {
      for (const ft of forbiddenTokens) {
        if (tokenMatches(tok, ft)) return true;
      }
    }
    return false;
  };

  const maskText = (text: string): string => {
    let out = text;
    // Mask whole forbidden phrases first
    for (const phrase of [...forbiddenFull].sort((a, b) => b.length - a.length)) {
      if (phrase.length < 3 || STOPWORDS.has(phrase)) continue;
      const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      out = out.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), '「…」');
    }
    // Mask individual stem-matching tokens
    out = out.replace(/[A-Za-z][A-Za-z'-]{2,}/g, (word) => {
      const low = word.toLowerCase();
      if (STOPWORDS.has(low)) return word;
      for (const ft of forbiddenTokens) {
        if (tokenMatches(low, ft)) return '「…」';
      }
      return word;
    });
    return out.replace(/(「…」\s*){2,}/g, '「…」 ').trim();
  };

  return { forbiddenFull, forbiddenTokens, hasLeak, maskText };
}

function cleanReading(raw: string): string {
  return raw.replace(/\(.*?\)/g, '').replace(/[.-]/g, '').trim();
}

// =============================================================================
// 4. AWARE CONTEXT CLASSIFICATION & SPEECH OUTPUT CONTRACT
// =============================================================================

export type AiriContextClass =
  | 'late_night_ops'
  | 'mode2_word_seen'
  | 'recurring_leech'
  | 'fsrs_decay_return'
  | 'fast_slip_repeat'
  | 'select_all_remaining'
  | 'unseen_first_contact'
  | 'steady_climb';

export interface AiriSpeechPacket {
  mood: AiriMoodId;
  archetype: AiriArchetypeId;
  jpLead: string;
  enBody: string;
  tag: string;
  contextClass: AiriContextClass;
  /** True when Ai.ri is proactively inviting the user to open a hint */
  suggestHint?: boolean;
  /** Optional highlighted compound badge */
  compoundChip?: { word: string; reading: string };
}

export interface AiriCardContext {
  kanji: KanjiEntry;
  progress?: KanjiProgress;
  choices: string[];
  targetMeanings: string[];
  wrongChoices: string[];
  lockedCorrectMulti: string[];
  isSelectAll: boolean;
  hintsRevealed: number;
  attemptsLeft: number;
  maxAttempts: number;
  liveCombo: number;
  lossStreak: number;
  sessionEarlierChars: string[];
  mode2WordMemory?: Record<string, Mode2WordMemory>;
  airiMemory?: AiriMemoryProfile;
  cardIndex: number;
  nowMs?: number;
}

export function classifyAiriContext(ctx: AiriCardContext): AiriContextClass {
  const now = ctx.nowMs ?? Date.now();
  const hour = new Date(now).getHours();
  const prog = ctx.progress;

  if (ctx.isSelectAll && ctx.lockedCorrectMulti.length > 0 && ctx.lockedCorrectMulti.length < ctx.targetMeanings.length) {
    return 'select_all_remaining';
  }

  const mode2Links = getKanjiCompoundLinks(ctx.kanji, ctx.mode2WordMemory).filter(
    (l) => l.source === 'mode2_seen'
  );
  if (mode2Links.length > 0 && (!prog || prog.seenCount < 4)) {
    return 'mode2_word_seen';
  }

  if (!prog || prog.seenCount === 0) {
    if ((hour >= 23 || hour < 5) && ctx.cardIndex % 4 === 0) {
      return 'late_night_ops';
    }
    return 'unseen_first_contact';
  }

  const diag = evaluateMode1KanjiPsychometrics(prog, now);
  const viterbi = evaluateLiveKanjiAura2(ctx.kanji.char, prog, now).viterbi;
  if (
    diag.status === 'failing' ||
    viterbi.currentState === 1 ||
    (prog.mode1ConsecutiveLosses ?? 0) >= 2 ||
    prog.consecutiveFailures >= 2
  ) {
    return 'recurring_leech';
  }

  if (diag.retrievability < 0.72 || (prog.lastSeenAt > 0 && now - prog.lastSeenAt > 3 * 86400_000)) {
    return 'fsrs_decay_return';
  }

  if ((ctx.airiMemory?.totalFastSlips ?? 0) >= 3 && ctx.cardIndex % 3 === 1) {
    return 'fast_slip_repeat';
  }

  if ((hour >= 23 || hour < 5) && ctx.cardIndex % 5 === 0) {
    return 'late_night_ops';
  }

  if (mode2Links.length > 0) {
    return 'mode2_word_seen';
  }

  return 'steady_climb';
}

// =============================================================================
// 5. CARD ENTRY GREETING (LIVE-BOARD + MEMORY AWARE, ZERO SPOILERS)
// =============================================================================

export function synthesizeAiriCardGreeting(ctx: AiriCardContext): AiriSpeechPacket {
  const now = ctx.nowMs ?? Date.now();
  const contextClass = classifyAiriContext(ctx);
  const seed = ctx.kanji.char.charCodeAt(0) + ctx.cardIndex * 7;
  const recent = ctx.airiMemory?.recentPhrases;
  const trap = detectLiveBoardVisualTrap(
    ctx.kanji.char,
    ctx.choices,
    ctx.targetMeanings,
    ctx.wrongChoices
  );
  const sessionLink = findSessionCrossLink(ctx.kanji, ctx.sessionEarlierChars);
  const mode2Links = getKanjiCompoundLinks(ctx.kanji, ctx.mode2WordMemory).filter(
    (l) => l.source === 'mode2_seen'
  );

  // Live-board visual twin trap takes high tactical priority!
  if (trap) {
    return {
      mood: 'tactical_alert',
      archetype: 'origami',
      jpLead: '「視覚的トラップを確認。」',
      enBody: `One tile on this board belongs to look-alike 「${trap.twinChar}」. Check the silhouette carefully before clicking.`,
      tag: 'Board Trap Alert',
      contextClass,
    };
  }

  // Session cross-link (twin or compound seen earlier in this exact run!)
  if (sessionLink && ctx.cardIndex > 0) {
    if (sessionLink.relation === 'twin') {
      return {
        mood: 'curious_tilt',
        archetype: 'mashiro',
        jpLead: '……さっきと同じ形。',
        enBody: `Compare this carefully against 「${sessionLink.earlierChar}」 from earlier in this session—spot the one piece that changed.`,
        tag: 'Session Echo',
        contextClass,
      };
    }
    if (sessionLink.sharedWord) {
      return {
        mood: 'thinking_scan',
        archetype: 'origami',
        jpLead: '「記録照合。」',
        enBody: `This pairs directly with 「${sessionLink.earlierChar}」 from earlier in your set inside 「${sessionLink.sharedWord}」.`,
        tag: 'Session Link',
        contextClass,
        compoundChip: { word: sessionLink.sharedWord, reading: '' },
      };
    }
  }

  if (contextClass === 'late_night_ops') {
    const hour = new Date(now).getHours();
    const timeLabel = hour >= 23 ? 'Past 11 PM' : `Past ${hour === 0 ? 12 : hour} AM`;
    return {
      mood: 'midnight_coffee',
      archetype: 'kanade',
      jpLead: pickFresh(JP_BANKS.lateNight, seed, recent),
      enBody: `${timeLabel}. Drink water between rounds—I'm holding your telemetry steady.`,
      tag: 'Midnight Ops',
      contextClass,
    };
  }

  if (contextClass === 'mode2_word_seen' && mode2Links[0]) {
    const m2 = mode2Links[0];
    const spoiler = buildSpoilerFilter(ctx.kanji, ctx.targetMeanings);
    const safeMeaning = spoiler.hasLeak(m2.meaning) ? '' : ` ("${m2.meaning}")`;
    return {
      mood: 'curious_tilt',
      archetype: 'mashiro',
      jpLead: pickFresh(JP_BANKS.mode2Bridge, seed, recent),
      enBody: `You already solved 「${m2.word}」 (${m2.reading})${safeMeaning} in Story Mode. Pull the meaning from that word.`,
      tag: 'Mode 2 Bridge',
      contextClass,
      compoundChip: { word: m2.word, reading: m2.reading },
    };
  }

  if (contextClass === 'recurring_leech') {
    const misses = ctx.progress?.mode1LossCount ?? ctx.progress?.wrongCount ?? 0;
    return {
      mood: 'gentle_care',
      archetype: 'kanade',
      jpLead: pickFresh(JP_BANKS.leechAlert, seed, recent),
      enBody:
        misses >= 2
          ? `This kanji tripped you up before (${misses} logged misses). Take two seconds to read its silhouette—tap Hint if you want a compound bridge.`
          : `Fragile trace detected. Slow your thumb and check the radical first.`,
      tag: 'Fragile Trace',
      contextClass,
      suggestHint: true,
    };
  }

  if (contextClass === 'fsrs_decay_return') {
    const days = ctx.progress?.lastSeenAt
      ? Math.max(1, Math.round((now - ctx.progress.lastSeenAt) / 86400_000))
      : 1;
    return {
      mood: 'thinking_scan',
      archetype: 'origami',
      jpLead: pickFresh(JP_BANKS.decayReturn, seed, recent),
      enBody: `Returning after ${days}d decay window. Verify whether the memory curve still holds cleanly.`,
      tag: 'FSRS Re-Verify',
      contextClass,
    };
  }

  if (contextClass === 'unseen_first_contact') {
    return {
      mood: 'idle_deadpan',
      archetype: 'origami',
      jpLead: pickFresh(JP_BANKS.firstContact, seed, recent),
      enBody: ctx.isSelectAll
        ? `New hollow vessel—${ctx.targetMeanings.length} valid meanings hide on this board. Scan the shape first.`
        : `New vessel logged (${ctx.kanji.strokes} strokes · ${ctx.kanji.jlpt}). Read the shape before guessing—I haven't started judging your curve yet.`,
      tag: 'First Contact',
      contextClass,
    };
  }

  if (contextClass === 'fast_slip_repeat') {
    return {
      mood: 'deadpan_tease',
      archetype: 'tsukiko',
      jpLead: '急ぎすぎですよ。',
      enBody: `Your thumb has been outrunning your eyes today. The UI isn't running away—verify before tapping.`,
      tag: 'Pace Check',
      contextClass,
    };
  }

  // Steady climb / Select-All brief
  if (ctx.isSelectAll) {
    return {
      mood: 'thinking_scan',
      archetype: 'origami',
      jpLead: '「複数対象を確認。」',
      enBody: `${ctx.targetMeanings.length} valid meanings are active on this board. Lock the sure ones first.`,
      tag: `Select-All · ${ctx.targetMeanings.length}`,
      contextClass,
    };
  }

  return {
    mood: 'idle_deadpan',
    archetype: 'rei',
    jpLead: ctx.liveCombo >= 3 ? `……悪くない。${ctx.liveCombo}連続。` : '「異常なし。」',
    enBody:
      ctx.liveCombo >= 3
        ? `Clean rhythm (${ctx.liveCombo}× streak). Keep your cadence steady on this ${ctx.kanji.jlpt} vessel.`
        : `Telemetry steady. Confirm the meaning of 「${ctx.kanji.char}」 from the live board.`,
    tag: `${ctx.kanji.jlpt} · #${ctx.kanji.freqRank}`,
    contextClass,
  };
}

// =============================================================================
// 6. ZERO-BOILERPLATE, COMPOUND-BRIDGING, LIVE-BOARD AWARE HINT SYNTHESIZER
// =============================================================================

function formatCompoundBridge(
  link: KanjiCompoundLink,
  spoiler: ReturnType<typeof buildSpoilerFilter>,
  includePartnerNote: boolean
): string {
  const safeMeaning = spoiler.hasLeak(link.meaning)
    ? spoiler.maskText(link.meaning)
    : link.meaning;
  const readingNote = link.reading ? ` (${link.reading})` : '';

  if (includePartnerNote && link.partnerChars.length > 0) {
    const partner = link.partnerChars[0];
    const safePartnerMeaning = spoiler.hasLeak(partner.meaning)
      ? ''
      : ` (${partner.meaning.toLowerCase()})`;
    if (safeMeaning && safeMeaning !== '「…」') {
      return `Pairs with 「${partner.char}」${safePartnerMeaning} in 「${link.word}」${readingNote} — "${safeMeaning}".`;
    }
    return `Pairs with 「${partner.char}」${safePartnerMeaning} to build 「${link.word}」${readingNote}.`;
  }

  if (safeMeaning && safeMeaning !== '「…」') {
    return `Forms the real word 「${link.word}」${readingNote} — "${safeMeaning}".`;
  }
  return `Appears directly inside the everyday word 「${link.word}」${readingNote}.`;
}

export interface AiriLiveHintResult {
  level: 1 | 2;
  speech: AiriSpeechPacket;
  hintText: string;
  compoundChip?: { word: string; reading: string };
}

/**
 * Generates zero-boilerplate, live-board-aware, strictly non-spoiler Hints 1 & 2
 * for EVERY single kanji in the catalog.
 *
 * Hint 1: Compound-word bridge (Mode 2 seen word first -> non-leaking partner compound like 電 + 車 = 電車)
 *         + live-board visual-twin trap warning or Select-All remaining-target focus!
 * Hint 2: Mashiro visual silhouette / radical geometry + second distinct real compound + safe spoken kana cue!
 */
export function synthesizeAiriLiveHint(
  ctx: AiriCardContext,
  level: 1 | 2
): AiriLiveHintResult {
  const contextClass = classifyAiriContext(ctx);
  const seed = ctx.kanji.char.charCodeAt(0) + level * 19 + ctx.wrongChoices.length * 3;
  const recent = ctx.airiMemory?.recentPhrases;
  const spoiler = buildSpoilerFilter(ctx.kanji, ctx.targetMeanings);
  const allLinks = getKanjiCompoundLinks(ctx.kanji, ctx.mode2WordMemory);

  // Partition links: strictly clean (non-leaking English) FIRST, then masked fallback
  const cleanLinks = allLinks.filter((l) => !spoiler.hasLeak(l.meaning));
  const primaryLink =
    cleanLinks.find((l) => l.source === 'mode2_seen') ??
    cleanLinks.find((l) => l.partnerChars.length > 0) ??
    cleanLinks[0] ??
    allLinks[0] ??
    null;

  const secondaryLink =
    cleanLinks.find((l) => l.word !== primaryLink?.word && l.partnerChars.length > 0) ??
    cleanLinks.find((l) => l.word !== primaryLink?.word) ??
    allLinks.find((l) => l.word !== primaryLink?.word) ??
    null;

  const readings = getUnifiedReadings(ctx.kanji, 3);
  const safeReadingRaw =
    readings.find((r) => !spoiler.hasLeak(kanaToRomaji(cleanReading(r)))) ??
    readings[0] ??
    ctx.kanji.examples[0]?.targetPronunciation ??
    '';
  const spokenKana = cleanReading(safeReadingRaw);
  const spokenRomaji = spokenKana ? kanaToRomaji(spokenKana) : '';
  const readingCue =
    spokenKana && !spoiler.hasLeak(spokenRomaji)
      ? `「${spokenKana}」 (${spokenRomaji})`
      : spokenKana
        ? `「${spokenKana}」`
        : '';

  const trap = detectLiveBoardVisualTrap(
    ctx.kanji.char,
    ctx.choices,
    ctx.targetMeanings,
    ctx.wrongChoices
  );

  // Safe secondary nuance that does NOT overlap any tested answer
  const remainingTargets = ctx.isSelectAll
    ? ctx.targetMeanings.filter((m) => !ctx.lockedCorrectMulti.includes(m))
    : ctx.targetMeanings;

  const safeAltNuance = ctx.kanji.allMeanings.find(
    (m) =>
      !spoiler.hasLeak(m) &&
      !ctx.targetMeanings.some((t) => t.toLowerCase() === m.toLowerCase())
  );

  if (level === 1) {
    const parts: string[] = [];

    // 1A. Select-All remaining-target focus
    if (ctx.isSelectAll && ctx.lockedCorrectMulti.length > 0 && remainingTargets.length > 0) {
      parts.push(
        `You already locked ${ctx.lockedCorrectMulti.length}/${ctx.targetMeanings.length} (${ctx.lockedCorrectMulti.join(', ')}). Focus on the remaining ${remainingTargets.length} nuance${remainingTargets.length === 1 ? '' : 's'}.`
      );
    }

    // 1B. Primary Compound Word Bridge (the exact 電 -> 電車 logic!)
    if (primaryLink) {
      const mode2Prefix =
        primaryLink.source === 'mode2_seen' ? 'From your Mode 2 memory: ' : '';
      parts.push(`${mode2Prefix}${formatCompoundBridge(primaryLink, spoiler, true)}`);
    } else if (readingCue) {
      parts.push(`Spoken reading ${readingCue} — ${getKanjiShapeIntuition(ctx.kanji)}`);
    }

    // 1C. Live-Board Trap or Elimination steering
    if (trap && !spoiler.hasLeak(trap.distractorChoice)) {
      parts.push(
        `Board warning: "${trap.distractorChoice}" is bait from look-alike 「${trap.twinChar}」.`
      );
    } else if (ctx.wrongChoices.length > 0) {
      const remainingChoices = ctx.choices.length - ctx.wrongChoices.length - ctx.lockedCorrectMulti.length;
      parts.push(
        `${ctx.wrongChoices.length} wrong tile${ctx.wrongChoices.length === 1 ? '' : 's'} already crossed off—${Math.max(1, remainingChoices)} live options left.`
      );
    } else if (safeAltNuance) {
      parts.push(`Related shade of meaning: "${safeAltNuance}".`);
    }

    let hintText = parts.join(' ').trim();
    if (spoiler.hasLeak(hintText)) {
      hintText = spoiler.maskText(hintText);
    }

    const jpLead =
      primaryLink?.source === 'mode2_seen'
        ? '「記憶照合済み。」'
        : trap
          ? '「視覚的トラップを確認。」'
          : pickFresh(JP_BANKS.hintLead1, seed, recent);

    return {
      level: 1,
      hintText,
      compoundChip: primaryLink
        ? { word: primaryLink.word, reading: primaryLink.reading }
        : undefined,
      speech: {
        mood: trap ? 'tactical_alert' : 'explain_holo',
        archetype: trap ? 'origami' : 'mashiro',
        jpLead,
        enBody: hintText,
        tag: primaryLink?.source === 'mode2_seen' ? 'Hint 1 · Mode 2 Link' : 'Hint 1 · Compound Bridge',
        contextClass,
        compoundChip: primaryLink
          ? { word: primaryLink.word, reading: primaryLink.reading }
          : undefined,
      },
    };
  }

  // LEVEL 2: Mashiro Shape/Radical Silhouette + Second Distinct Compound + Spoken Kana
  const parts2: string[] = [];
  let shapeCue = getKanjiShapeIntuition(ctx.kanji);
  if (spoiler.hasLeak(shapeCue)) {
    shapeCue = spoiler.maskText(shapeCue);
  }
  parts2.push(shapeCue);

  if (readingCue) {
    parts2.push(`Pronounced ${readingCue}.`);
  }

  if (secondaryLink) {
    parts2.push(formatCompoundBridge(secondaryLink, spoiler, true));
  } else if (safeAltNuance) {
    parts2.push(`Also carries the nuance "${safeAltNuance}".`);
  }

  let hint2Text = parts2.join(' ').trim();
  if (spoiler.hasLeak(hint2Text)) {
    hint2Text = spoiler.maskText(hint2Text);
  }

  return {
    level: 2,
    hintText: hint2Text,
    compoundChip: secondaryLink
      ? { word: secondaryLink.word, reading: secondaryLink.reading }
      : primaryLink
        ? { word: primaryLink.word, reading: primaryLink.reading }
        : undefined,
    speech: {
      mood: 'explain_holo',
      archetype: 'mashiro',
      jpLead: pickFresh(JP_BANKS.hintLead2, seed, recent),
      enBody: hint2Text,
      tag: 'Hint 2 · Silhouette & Kana',
      contextClass,
      compoundChip: secondaryLink
        ? { word: secondaryLink.word, reading: secondaryLink.reading }
        : undefined,
    },
  };
}

// =============================================================================
// 7. REAL-TIME EVENT REACTIONS (WRONG CLICK, HESITATION, SELECT-ALL, RESOLVE)
// =============================================================================

export function synthesizeAiriWrongReaction(
  ctx: AiriCardContext,
  params: {
    clickedChoice: string;
    elapsedSinceCardMs: number;
    wasFastSlip: boolean;
    lockedNewSelectAllCount?: number;
  }
): AiriSpeechPacket {
  const contextClass = classifyAiriContext(ctx);
  const seed = ctx.kanji.char.charCodeAt(0) + ctx.wrongChoices.length * 11 + params.clickedChoice.length;
  const recent = ctx.airiMemory?.recentPhrases;
  const secStr = (params.elapsedSinceCardMs / 1000).toFixed(1);

  // Select-All partial progress (locked at least one right tile, missed another or incomplete)
  if (ctx.isSelectAll && (params.lockedNewSelectAllCount ?? 0) > 0) {
    const remaining = Math.max(1, ctx.targetMeanings.length - ctx.lockedCorrectMulti.length);
    return {
      mood: 'thinking_scan',
      archetype: 'origami',
      jpLead: '「部分一致を確認。」',
      enBody: `${ctx.lockedCorrectMulti.length}/${ctx.targetMeanings.length} locked cleanly—${remaining} more meaning${remaining === 1 ? '' : 's'} still hiding on this board. Want a focused hint?`,
      tag: `${ctx.attemptsLeft} Left · Select-All`,
      contextClass: 'select_all_remaining',
      suggestHint: ctx.hintsRevealed < 2,
    };
  }

  // Fast misclick (< 1.3s) — Tsukiko deadpan tease!
  if (params.wasFastSlip) {
    const repeatedFast = (ctx.airiMemory?.totalFastSlips ?? 0) >= 2;
    return {
      mood: repeatedFast ? 'flustered_sweat' : 'deadpan_tease',
      archetype: 'tsukiko',
      jpLead: pickFresh(JP_BANKS.fastSlip, seed, recent),
      enBody: `${secStr}s. Your thumb outran your brain—"${params.clickedChoice}" isn't it. Slow down for one breath.`,
      tag: `Fast Slip · ${secStr}s`,
      contextClass: 'fast_slip_repeat',
      suggestHint: ctx.hintsRevealed < 2,
    };
  }

  // Clicked a look-alike visual twin's meaning!
  const twinHit = identifyConfusedTwinForChoice(ctx.kanji.char, params.clickedChoice);
  if (twinHit) {
    return {
      mood: 'tactical_alert',
      archetype: 'origami',
      jpLead: pickFresh(JP_BANKS.trapWrong, seed, recent),
      enBody: `"${params.clickedChoice}" belongs to look-alike 「${twinHit.twinChar}」—not 「${ctx.kanji.char}」. Compare the left/outer radical before retrying.`,
      tag: `Twin Trap · 「${twinHit.twinChar}」`,
      contextClass,
      suggestHint: ctx.hintsRevealed < 2,
    };
  }

  // Final attempt remaining!
  if (ctx.attemptsLeft === 1) {
    return {
      mood: 'tactical_alert',
      archetype: 'origami',
      jpLead: pickFresh(JP_BANKS.lastAttempt, seed, recent),
      enBody: `One attempt left. Pause—${ctx.hintsRevealed < 2 ? 'let me project a hint before you commit.' : 'weigh the remaining tiles calmly.'}`,
      tag: 'Final Attempt',
      contextClass,
      suggestHint: ctx.hintsRevealed < 2,
    };
  }

  return {
    mood: 'deadpan_tease',
    archetype: 'kanade',
    jpLead: pickFresh(JP_BANKS.wrongCalm, seed, recent),
    enBody: `"${params.clickedChoice}" crossed off. ${ctx.attemptsLeft} attempts left—${ctx.hintsRevealed < 2 ? 'ask for a compound hint if the silhouette feels blurry.' : 'narrow down what remains.'}`,
    tag: `${ctx.attemptsLeft} Attempts Left`,
    contextClass,
    suggestHint: ctx.hintsRevealed < 2,
  };
}

export function synthesizeAiriHesitationNudge(
  ctx: AiriCardContext,
  elapsedSec: number
): AiriSpeechPacket {
  const contextClass = classifyAiriContext(ctx);
  const seed = ctx.kanji.char.charCodeAt(0) + Math.round(elapsedSec);
  const recent = ctx.airiMemory?.recentPhrases;

  if (ctx.isSelectAll && ctx.lockedCorrectMulti.length > 0) {
    const rem = Math.max(1, ctx.targetMeanings.length - ctx.lockedCorrectMulti.length);
    return {
      mood: 'curious_tilt',
      archetype: 'mashiro',
      jpLead: '……あと少し。',
      enBody: `${Math.round(elapsedSec)}s watching the last ${rem} target${rem === 1 ? '' : 's'}. Want me to narrow down the remaining nuance?`,
      tag: 'Hesitation Nudge',
      contextClass: 'select_all_remaining',
      suggestHint: ctx.hintsRevealed < 2,
    };
  }

  return {
    mood: ctx.hintsRevealed === 0 ? 'curious_tilt' : 'gentle_care',
    archetype: 'kanade',
    jpLead: pickFresh(JP_BANKS.hesitation, seed, recent),
    enBody:
      ctx.hintsRevealed === 0
        ? `${Math.round(elapsedSec)}s without a tap. I can show a real compound word using 「${ctx.kanji.char}」 if you want a thread to pull.`
        : ctx.hintsRevealed === 1
          ? `${Math.round(elapsedSec)}s with Hint 1 open. Want me to project Hint 2 (silhouette & kana reading) as well?`
          : `${Math.round(elapsedSec)}s on this board. Trust your first visual instinct—or cross off one suspect tile.`,
    tag: `Paused · ${Math.round(elapsedSec)}s`,
    contextClass,
    suggestHint: ctx.hintsRevealed < 2,
  };
}

export function synthesizeAiriResolveReaction(
  ctx: AiriCardContext,
  params: {
    lost: boolean;
    gaveUp: boolean;
    partialCredit: boolean;
    matchedCount?: number;
    wrongAttempts: number;
    hintsUsed: number;
    speedBonus: number;
    nextCombo: number;
    wasSlumping: boolean;
    evolvedAuraHeadline?: string | null;
  }
): AiriSpeechPacket {
  const contextClass = classifyAiriContext(ctx);
  const seed = ctx.kanji.char.charCodeAt(0) + ctx.cardIndex * 13 + params.nextCombo;
  const recent = ctx.airiMemory?.recentPhrases;
  const firstExample = ctx.kanji.examples[0];
  const takeaway = firstExample
    ? `Anchor it via 「${firstExample.word}」 (${firstExample.reading} — ${firstExample.english}).`
    : `Meaning logged: ${ctx.kanji.meaning}.`;

  if (params.lost) {
    return {
      mood: 'gentle_care',
      archetype: 'rei',
      jpLead: pickFresh(JP_BANKS.lossCare, seed, recent),
      enBody: `「${ctx.kanji.char}」 means "${ctx.kanji.meaning}". ${takeaway} FSRS lapse logged—we'll re-verify soon.`,
      tag: params.gaveUp ? 'Logged · Re-Queue' : 'Lapse · Guarded',
      contextClass,
      compoundChip: firstExample ? { word: firstExample.word, reading: firstExample.reading } : undefined,
    };
  }

  if (params.partialCredit) {
    return {
      mood: 'quiet_approve',
      archetype: 'origami',
      jpLead: pickFresh(JP_BANKS.partialCredit, seed, recent),
      enBody: `Locked ${params.matchedCount ?? ctx.lockedCorrectMulti.length}/${ctx.targetMeanings.length} meanings—partial credit secured. Full set: ${ctx.targetMeanings.join(', ')}.`,
      tag: 'Partial Credit',
      contextClass,
    };
  }

  if (params.evolvedAuraHeadline) {
    return {
      mood: 'sparkle_surge',
      archetype: 'mashiro',
      jpLead: '……きれい。共鳴を確認。',
      enBody: `${params.evolvedAuraHeadline}. 「${ctx.kanji.char}」 (${ctx.kanji.meaning}) just evolved on your watch.`,
      tag: 'Aura Evolution',
      contextClass,
    };
  }

  if (params.wasSlumping) {
    return {
      mood: 'quiet_approve',
      archetype: 'rei',
      jpLead: pickFresh(JP_BANKS.comeback, seed, recent),
      enBody: `Slump broken cleanly on 「${ctx.kanji.char}」 (${ctx.kanji.meaning}). ${takeaway}`,
      tag: 'Comeback',
      contextClass,
    };
  }

  if (params.nextCombo >= 5 && params.wrongAttempts === 0) {
    return {
      mood: 'sparkle_surge',
      archetype: 'tsukiko',
      jpLead: pickFresh(JP_BANKS.streakSurge, seed, recent),
      enBody: `${params.nextCombo} clean in a row. I'd clap, but my hands are holding your telemetry.`,
      tag: `${params.nextCombo}× Streak`,
      contextClass,
    };
  }

  if ((params.nextCombo >= 3 || params.speedBonus >= 10) && params.wrongAttempts === 0) {
    return {
      mood: 'reluctant_praise',
      archetype: 'tsukiko',
      jpLead: pickFresh(JP_BANKS.reluctantPraise, seed, recent),
      enBody:
        params.speedBonus >= 10
          ? `Clean snap (+${params.speedBonus} speed pts). ${takeaway}`
          : `${params.nextCombo} straight without flinching. ${takeaway}`,
      tag: params.speedBonus >= 10 ? `Speed +${params.speedBonus}` : `${params.nextCombo}× Clean`,
      contextClass,
    };
  }

  if (params.wrongAttempts === 0 && params.hintsUsed === 0) {
    return {
      mood: 'quiet_approve',
      archetype: 'origami',
      jpLead: pickFresh(JP_BANKS.perfectClean, seed, recent),
      enBody: `First-try lock on 「${ctx.kanji.char}」 (${ctx.kanji.meaning}). ${takeaway}`,
      tag: 'Clean Recall',
      contextClass,
      compoundChip: firstExample ? { word: firstExample.word, reading: firstExample.reading } : undefined,
    };
  }

  return {
    mood: 'quiet_approve',
    archetype: 'kanade',
    jpLead: '……ちゃんと掴めた。',
    enBody: `Recovered 「${ctx.kanji.char}」 (${ctx.kanji.meaning}). ${takeaway}`,
    tag: params.hintsUsed > 0 ? 'Guided Lock' : 'Recovered',
    contextClass,
    compoundChip: firstExample ? { word: firstExample.word, reading: firstExample.reading } : undefined,
  };
}

export function synthesizeAiriForgeReaction(kanji: KanjiEntry, acceptedWord?: string): AiriSpeechPacket {
  if (acceptedWord) {
    return {
      mood: 'sparkle_surge',
      archetype: 'mashiro',
      jpLead: '「記録完了。」',
      enBody: `Active recall logged: 「${acceptedWord}」. Writing it from memory anchors 「${kanji.char}」 twice as deep.`,
      tag: 'Forge Accepted',
      contextClass: 'steady_climb',
    };
  }
  return {
    mood: 'curious_tilt',
    archetype: 'origami',
    jpLead: '「黄金鍛造を起動。」',
    enBody: `Golden Recall Forge is open for 「${kanji.char}」—type any reading or compound word you remember for bonus XP.`,
    tag: 'Golden Forge',
    contextClass: 'steady_climb',
  };
}

// =============================================================================
// 8. POST-SESSION DEBRIEF SYNTHESIZER (PERSISTED INTO SessionRecord.airiDebrief)
// =============================================================================

export function synthesizeAiriSessionDebrief(params: {
  mode: GameMode;
  results: RoundResultItem[];
  grade: string;
  averageScore: number;
  perfectCount: number;
  lostCount: number;
  hintsUsed: number;
  fastSlips: number;
  outfitId: AiriOutfitId;
  prevSessionAvg?: number | null;
  nowMs?: number;
}): AiriDebriefSnapshot {
  const now = params.nowMs ?? Date.now();
  const hour = new Date(now).getHours();
  const isLateNight = hour >= 23 || hour < 5;
  const total = Math.max(1, params.results.length);
  const accuracyPct = Math.round(((total - params.lostCount) / total) * 100);
  const struggledChars = params.results
    .filter((r) => r.lost || r.wrongAttempts >= 2)
    .map((r) => `「${r.kanji.char}」`)
    .slice(0, 3);
  const improved =
    typeof params.prevSessionAvg === 'number' && params.averageScore >= params.prevSessionAvg + 8;

  if (params.grade === 'S+' || params.grade === 'S') {
    return {
      mood: isLateNight ? 'midnight_coffee' : 'sparkle_surge',
      archetype: 'tsukiko',
      jpLead: isLateNight ? '……まだ起きてるの？ でも、見事です。' : '……ちょっとだけ、見直しました。',
      enBody: `Grade ${params.grade} across ${total} rounds (${params.perfectCount}/${total} flawless${params.hintsUsed === 0 ? ', zero hints' : ''}).${improved ? ` Up +${params.averageScore - (params.prevSessionAvg ?? 0)} avg pts from your last set.` : ''} Telemetry archived cleanly.`,
      tag: `Grade ${params.grade} · Flawless Ops`,
      outfitId: params.outfitId,
    };
  }

  if (params.fastSlips >= 2) {
    return {
      mood: 'deadpan_tease',
      archetype: 'tsukiko',
      jpLead: '指が滑っただけですよね？',
      enBody: `${params.fastSlips} rushed misclicks under 1.3s cost you clean points (${accuracyPct}% survival). Slow your thumb by half a second next set—${struggledChars.length > 0 ? `watch ${struggledChars.join(' ')}.` : 'your actual recall is stronger than your clicks.'}`,
      tag: `${params.fastSlips} Fast Slips Logged`,
      outfitId: params.outfitId,
    };
  }

  if (params.lostCount >= Math.ceil(total * 0.4) || params.grade === 'D' || params.grade === 'F') {
    return {
      mood: 'gentle_care',
      archetype: 'rei',
      jpLead: '大丈夫。記録は私が守る。',
      enBody: `Tough set (${params.lostCount} lapses${struggledChars.length > 0 ? ` on ${struggledChars.join(' ')}` : ''}). Stability dipped, not your potential—those kanji are queued for targeted review.`,
      tag: 'Stabilizing Curve',
      outfitId: params.outfitId,
    };
  }

  if (params.mode === 'specialized') {
    return {
      mood: 'quiet_approve',
      archetype: 'origami',
      jpLead: '「再検証、完了。」',
      enBody: `Redemption Crucible cleared (${total - params.lostCount}/${total} rescued). Flagged traces stabilized back into active recall.`,
      tag: 'Rescue Logged',
      outfitId: params.outfitId,
    };
  }

  if (isLateNight) {
    return {
      mood: 'midnight_coffee',
      archetype: 'kanade',
      jpLead: '……無理しないで。記録は保存済み。',
      enBody: `Grade ${params.grade} (${params.averageScore} avg pts, ${params.hintsUsed} hints). Good late-night work—rest your eyes when you're ready.`,
      tag: 'Late-Night Archive',
      outfitId: params.outfitId,
    };
  }

  return {
    mood: improved ? 'reluctant_praise' : 'quiet_approve',
    archetype: improved ? 'tsukiko' : 'origami',
    jpLead: improved ? '……悪くない。伸びてる。' : '「記録完了。」',
    enBody: `Grade ${params.grade} · ${params.averageScore} avg pts (${params.perfectCount}/${total} flawless).${struggledChars.length > 0 ? ` Keep an eye on ${struggledChars.join(' ')} next round.` : ' Solid, disciplined retention curve.'}`,
    tag: `Grade ${params.grade} · Logged`,
    outfitId: params.outfitId,
  };
}

/**
 * Helper to resolve a kanji's partner display label cleanly for UI badges.
 */
export function describeAiriKanjiLink(char: string): string {
  const entry = getKanjiByChar(char);
  return entry ? `「${entry.char}」 (${entry.meaning})` : `「${char}」`;
}
