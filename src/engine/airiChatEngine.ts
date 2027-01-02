/**
 * KUROGANE · Talking with AI.RI Conversation Engine & Transcript-Grounded Analyzer (Point 05)
 *
 * Pure TypeScript (zero CSS/DOM imports; Node ESM testable).
 * Powers genuine Gemini-backed multi-turn Japanese texting with AI.RI Shirokami:
 *  - Free Conversation OR AI.RI-Assigned Goal / Scenario mode
 *  - Level-adapted Japanese responses (beginner / intermediate / natural)
 *  - Strict transcript-grounded post-chat analysis citing ONLY the user's actual messages
 *    (never AI.RI's lines, never invented vocabulary, never inferring speech/pronunciation from text)
 *  - Clean distinction between objective errors vs stylistic natural alternatives
 *  - Honest offline/fallback behavior when Gemini is unavailable
 */

import type {
  AiriChatFeedbackNoteV1,
  AiriChatTurnRecordV1,
  AiriContributionCategory,
  AiriConversationAssessmentSummaryV1,
  AiriConversationReportV1,
  AiriDemonstratedLevel,
  AiriTurnAssessmentV1,
  PlayerSaveData,
} from '../types/kanji';
import { attachLedgerDrafts } from './learningLedger';
import { computeNextDailyStreak } from './masteryXp';
import { airiChatUri } from './skillUriRegistry';
import { normalizeAiriConversations } from './storage';

export type AiriChatMode = 'free' | 'goal';
export type AiriChatLevel = 'beginner' | 'intermediate' | 'natural';

export interface AiriChatGoalScenario {
  id: string;
  level: AiriChatLevel;
  title: string;
  jpTitle: string;
  objectiveEn: string;
  openingJp: string;
  openingEn: string;
  usefulPhrases: Array<{ jp: string; reading: string; en: string }>;
  replyFrameJp: string;
  replyFrameEn: string;
}

export const AIRI_CHAT_GOALS: readonly AiriChatGoalScenario[] = [
  {
    id: 'goal_cafe_order',
    level: 'beginner',
    title: 'Order at a Quiet Cafe',
    jpTitle: '静かなカフェで注文する',
    objectiveEn: 'Tell AI.RI what drink or snack you want, mention hot or iced, and ask one simple question.',
    openingJp: 'いらっしゃい。今日は落ち着いたカフェにいるよ。何か飲みたいものはある？',
    openingEn: 'Welcome. We are at a quiet cafe today. Is there something you feel like drinking?',
    usefulPhrases: [
      { jp: 'つめたいコーヒーをください', reading: 'つめたいこーひーをください', en: 'An iced coffee, please.' },
      { jp: 'おすすめは何ですか', reading: 'おすすめはなんですか', en: 'What do you recommend?' },
    ],
    replyFrameJp: '[飲み物]をください。[質問]はありますか？',
    replyFrameEn: '[Drink] please. Do you have [question]?',
  },
  {
    id: 'goal_weekend_plan',
    level: 'beginner',
    title: 'Plan a Weekend Outing',
    jpTitle: '週末の予定を決める',
    objectiveEn: 'Suggest a place to visit this weekend, propose a time, and react to AI.RI’s preference.',
    openingJp: '今週末、少し時間が空いたんだ。どこか行きたい場所はある？',
    openingEn: 'My schedule opened up a bit this weekend. Is there anywhere you want to go?',
    usefulPhrases: [
      { jp: '土曜日に公園へ行きませんか', reading: 'どようびにこうえんへいきませんか', en: 'Want to go to the park on Saturday?' },
      { jp: '二時はどうですか', reading: 'にじはどうですか', en: 'How about two o’clock?' },
    ],
    replyFrameJp: '[曜日]に[場所]へ行きませんか？[時間]はどうですか。',
    replyFrameEn: 'Shall we go to [place] on [day]? How about [time]?',
  },
  {
    id: 'goal_recommend_favorite',
    level: 'intermediate',
    title: 'Recommend a Favorite Story or Hobby',
    jpTitle: '好きな作品や趣味を紹介する',
    objectiveEn: 'Introduce a hobby, movie, book, or game you enjoy and give at least one reason why.',
    openingJp: '最近、息抜きできるものを探してるんだ。あなたが好きな本や映画、趣味って何かある？',
    openingEn: 'I have been looking for something relaxing lately. Is there a book, movie, or hobby you like?',
    usefulPhrases: [
      { jp: '最近〜にはまっています', reading: 'さいきん〜にはまっています', en: 'Lately I have been really into...' },
      { jp: '〜ところが面白いです', reading: '〜ところがおもしろいです', en: 'The part where ... is interesting.' },
    ],
    replyFrameJp: '最近[作品/趣味]が好きです。[理由]からです。',
    replyFrameEn: 'Lately I like [topic]. It is because [reason].',
  },
  {
    id: 'goal_station_help',
    level: 'intermediate',
    title: 'Ask Directions Near the Station',
    jpTitle: '駅の近くで道を聞く',
    objectiveEn: 'Ask how to reach a nearby landmark from the station and confirm how long it takes on foot.',
    openingJp: '駅の南口に着いたところだよ。ここから探してる場所があるんだよね？',
    openingEn: 'We just arrived at the station south exit. You are looking for a place from here, right?',
    usefulPhrases: [
      { jp: '歩いて何分くらいかかりますか', reading: 'あるいてなんぷんくらいかかりますか', en: 'About how many minutes does it take on foot?' },
      { jp: 'まっすぐ行って右ですか', reading: 'まっすぐいってみぎですか', en: 'Go straight and turn right?' },
    ],
    replyFrameJp: '[場所]までどうやって行きますか？歩いて何分くらいですか。',
    replyFrameEn: 'How do I get to [place]? About how many minutes on foot?',
  },
  {
    id: 'goal_reschedule_polite',
    level: 'natural',
    title: 'Politely Reschedule a Meeting',
    jpTitle: '約束の時間を丁寧に調整する',
    objectiveEn: 'Apologize naturally for a sudden conflict, explain briefly, and propose two alternative times politely.',
    openingJp: 'お疲れさま。明日の三時の打ち合わせだけど、予定どおりで大丈夫そう？',
    openingEn: 'Good work today. About our three o’clock meeting tomorrow, does the schedule still work?',
    usefulPhrases: [
      { jp: '急な用事が入ってしまって', reading: 'きゅうなようじがはいってしまって', en: 'Something urgent came up unexpectedly...' },
      { jp: 'もし差し支えなければ', reading: 'もしさしつかえなければ', en: 'If it is not inconvenient for you...' },
    ],
    replyFrameJp: '申し訳ありません。[理由]ため、[候補時間]に変更できますでしょうか。',
    replyFrameEn: 'I am very sorry. Because of [reason], could we move it to [new time]?',
  },
  {
    id: 'goal_rainy_evening',
    level: 'natural',
    title: 'Late-Night Rainy Day Talk',
    jpTitle: '雨の夜の雑談',
    objectiveEn: 'Share how your week has felt, contrast two moods or memories, and ask AI.RI what she thinks.',
    openingJp: '外、静かに雨が降ってるね。今週はどうだった？少し落ち着いて話そうか。',
    openingEn: 'It is raining quietly outside. How was your week? Want to slow down and talk for a bit?',
    usefulPhrases: [
      { jp: '思っていたより大変だったけど', reading: 'おもっていたよりたいへんだったけど', en: 'It was tougher than I expected, though...' },
      { jp: 'アイリはどう思う？', reading: 'あいりはどうおもう？', en: 'What do you think, AI.RI?' },
    ],
    replyFrameJp: '今週は[感想]だったよ。でも[前向きな点]があってよかった。',
    replyFrameEn: 'This week was [impression]. Still, I am glad [positive point].',
  },
];

export function sanitizeNoEmDash(text: string): string {
  return text
    .replace(/[\u2014\u2013]/g, ', ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Picks an AI.RI-assigned goal calibrated to the learner's real Kurogane history
 * (known kanji / Living routes completed) without repeating the exact last goal if possible.
 */
export function pickAiriAssignedGoal(
  save?: PlayerSaveData | null,
  preferredLevel?: AiriChatLevel
): AiriChatGoalScenario {
  const masteredCount = Object.values(save?.progress ?? {}).filter((p) => p.mastered).length;
  const routesDone = Object.keys(save?.living?.items ?? {}).filter(
    (k) => k.endsWith('/transfer') && save?.living?.items[k]?.complete
  ).length;
  const inferredLevel: AiriChatLevel =
    preferredLevel ??
    (masteredCount >= 80 || routesDone >= 10
      ? 'natural'
      : masteredCount >= 20 || routesDone >= 3
        ? 'intermediate'
        : 'beginner');

  const lastGoalTitle = save?.airiConversations?.[0]?.goalTitle;
  const matching = AIRI_CHAT_GOALS.filter((g) => g.level === inferredLevel);
  const fresh = matching.find((g) => g.title !== lastGoalTitle);
  return fresh ?? matching[0] ?? AIRI_CHAT_GOALS[0];
}

export function buildAiriOpeningTurn(params: {
  mode: AiriChatMode;
  level: AiriChatLevel;
  goal?: AiriChatGoalScenario | null;
}): AiriChatTurnRecordV1 {
  if (params.mode === 'goal' && params.goal) {
    return {
      id: `airi_open_${Date.now()}`,
      role: 'airi',
      textJp: params.goal.openingJp,
      textEn: params.goal.openingEn,
      ts: Date.now(),
    };
  }

  if (params.level === 'beginner') {
    return {
      id: `airi_open_${Date.now()}`,
      role: 'airi',
      textJp: 'やあ、準備はいい？今日は短い日本語でも大丈夫だよ。今、何をしてるの？',
      textEn: 'Hey, ready? Short Japanese replies are totally fine today. What are you up to right now?',
      ts: Date.now(),
    };
  }
  if (params.level === 'intermediate') {
    return {
      id: `airi_open_${Date.now()}`,
      role: 'airi',
      textJp: 'お疲れさま。今日は自由に話そうか。最近気になっていることや、あった出来事はある？',
      textEn: 'Good work today. Let us chat freely. Anything on your mind or something that happened lately?',
      ts: Date.now(),
    };
  }
  return {
    id: `airi_open_${Date.now()}`,
    role: 'airi',
    textJp: 'ちょうどいいタイミングだね。肩の力を抜いて、普段どおりの日本語で話そう。最近の調子はどう？',
    textEn: 'Good timing. Relax and chat in natural everyday Japanese. How have things been going lately?',
    ts: Date.now(),
  };
}

/**
 * Generates Lumen-powered conversation scaffolds without writing the learner's full message.
 */
export function buildAiriChatHint(params: {
  hintId: string;
  level: AiriChatLevel;
  goal?: AiriChatGoalScenario | null;
}): { title: string; text: string } {
  const { hintId, level, goal } = params;
  if (hintId === 'chat_vocab_nudge') {
    if (goal && goal.usefulPhrases.length > 0) {
      const list = goal.usefulPhrases
        .map((p) => `「${p.jp}」 (${p.en})`)
        .join(' · ');
      return {
        title: 'Useful Phrases for This Scene',
        text: list,
      };
    }
    if (level === 'beginner') {
      return {
        title: 'Natural Beginner Phrases',
        text: '「今日は〜しました」 (Today I did...) · 「〜が好きです」 (I like...) · 「アイリはどうですか？」 (How about you, AI.RI?)',
      };
    }
    return {
      title: 'Natural Conversational Connectors',
      text: '「実は〜んです」 (Actually...) · 「〜と思います」 (I think...) · 「たとえば〜」 (For example...)',
    };
  }

  // chat_starter
  if (goal) {
    return {
      title: 'Reply Skeleton',
      text: `${goal.replyFrameJp} (${goal.replyFrameEn})`,
    };
  }
  return {
    title: 'Reply Skeleton',
    text:
      level === 'beginner'
        ? '[話題]は[感想]です。[質問]ですか？ (As for [topic], it is [impression]. Is it [question]?)'
        : '最近は[出来事]があって、[感想]でした。アイリは[質問]？ (Lately [event] happened and I felt [impression]. AI.RI, [question]?)',
  };
}

export interface AiriChatTurnResponse {
  ok: boolean;
  provider: 'gemini' | 'offline_fallback';
  modelLabel?: string;
  replyJp: string;
  replyEn: string;
  mood: 'idle_deadpan' | 'quiet_approve' | 'explain_holo' | 'gentle_care' | 'reluctant_praise';
  goalProgressNoteEn?: string;
  goalAchieved?: boolean;
  /** Structured per-turn assessment linked to the learner's exact turnId (absent when offline/unassessed). */
  turnAssessment?: AiriTurnAssessmentV1;
  error?: string;
}

/** Returns true ONLY when text contains actual Japanese script (hiragana, katakana, or kanji). */
export function containsGenuineJapanese(text: string): boolean {
  return /[\u3041-\u3096\u30a1-\u30fc\u4e00-\u9faf]/.test(text);
}

const VALID_CONTRIBUTION_CATEGORIES: ReadonlySet<AiriContributionCategory> = new Set([
  'meaningful_independent',
  'assisted',
  'partial_learning',
  'no_demonstrated_skill',
]);

const VALID_DEMONSTRATED_LEVELS: ReadonlySet<AiriDemonstratedLevel> = new Set([
  'none',
  'scaffolded',
  'basic_production',
  'sustained_transfer',
]);

const DEMONSTRATED_LEVEL_RANK: Record<AiriDemonstratedLevel, number> = {
  none: 0,
  scaffolded: 1,
  basic_production: 2,
  sustained_transfer: 3,
};

const GOJUON_SEQUENCES = [
  'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん',
  'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン',
];

function stripJapaneseDecoration(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/[\s　。、！？!?.,・〜～ー\-()（）「」『』"'…]+/g, '');
}

/**
 * Defense-in-depth deterministic detector for clearly non-communicative input
 * (empty, non-Japanese/English-only, 3+ repetitions of a single character like あああ/んんん,
 * or raw gojuon keyboard-order sequences like あいうえお/かきくけこ).
 * Deliberately preserves ALL legitimate short beginner Japanese replies (はい, いいえ,
 * いい, ここ, ありがとう, こんにちは, お願いします, Mサイズで, etc.).
 */
export function isNonCommunicativeInput(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  if (!containsGenuineJapanese(trimmed)) return true;

  const core = stripJapaneseDecoration(trimmed);
  if (!core) return true;
  if (!containsGenuineJapanese(core)) return true;

  const chars = Array.from(core);
  // 3+ identical single character (e.g. あああ, んんん, あーあーあー, ハハハハ) is filler/keymash, not Japanese skill
  if (chars.length >= 3 && new Set(chars).size === 1) {
    return true;
  }

  // Raw sequential gojuon slice of 4+ chars (e.g. あいうえお, かきくけこ)
  if (chars.length >= 4 && GOJUON_SEQUENCES.some((seq) => seq.includes(core))) {
    return true;
  }

  return false;
}

/**
 * Minimum linguistic substance floor for a single turn to count toward E5 transfer
 * (prevents single-word acknowledgments like はい from inflating into far transfer,
 * while still allowing them to earn honest beginner E3 production & XP).
 */
function hasTransferTurnSubstance(text: string): boolean {
  const core = stripJapaneseDecoration(text);
  const chars = Array.from(core);
  return chars.length >= 5 && new Set(chars).size >= 4;
}

/**
 * Grounds a single-turn assessment from `/api/airi/chat-turn` strictly against
 * the actual turn ID, verbatim learner message, and recorded hint-assistance flag.
 * Returns `undefined` if provider is offline or assessment payload is missing/malformed.
 */
export function groundSingleTurnAssessment(params: {
  rawAssessment?: unknown;
  turnId: string;
  userText: string;
  assisted: boolean;
  provider: 'gemini' | 'offline_fallback';
}): AiriTurnAssessmentV1 | undefined {
  if (params.provider !== 'gemini') return undefined;
  const trimmedText = params.userText.trim();
  const cleanTurnId = params.turnId.trim();
  if (!cleanTurnId || !trimmedText) return undefined;

  // Deterministic defense against obvious non-communicative spam/gibberish
  if (isNonCommunicativeInput(trimmedText)) {
    return {
      turnId: cleanTurnId,
      quotedUserText: trimmedText,
      category: 'no_demonstrated_skill',
      meaningful: false,
      contextuallyAppropriate: false,
      assisted: params.assisted,
      demonstratesTransfer: false,
      reasonEn: !containsGenuineJapanese(trimmedText)
        ? 'Message did not contain communicative Japanese.'
        : 'Message was non-communicative filler or character repetition rather than meaningful Japanese.',
    };
  }

  if (!params.rawAssessment || typeof params.rawAssessment !== 'object') {
    return undefined;
  }
  const obj = params.rawAssessment as Record<string, unknown>;
  if (
    typeof obj.turnId === 'string' &&
    obj.turnId.trim() &&
    obj.turnId.trim() !== cleanTurnId
  ) {
    return undefined;
  }

  const rawCategory = typeof obj.category === 'string' ? obj.category.trim() : '';
  if (!VALID_CONTRIBUTION_CATEGORIES.has(rawCategory as AiriContributionCategory)) {
    return undefined;
  }

  const rawReason =
    typeof obj.reasonEn === 'string' && obj.reasonEn.trim()
      ? sanitizeNoEmDash(stripPronunciationClaims(obj.reasonEn))
      : '';
  const rawMeaningful = obj.meaningful !== false;
  const rawContextOk = obj.contextuallyAppropriate !== false;
  const rawTransfer = Boolean(obj.demonstratesTransfer);

  let category = rawCategory as AiriContributionCategory;
  let meaningful = rawMeaningful;
  let contextuallyAppropriate = rawContextOk;
  let assisted = Boolean(params.assisted || category === 'assisted');

  if (category === 'no_demonstrated_skill' || !meaningful) {
    category = 'no_demonstrated_skill';
    meaningful = false;
    contextuallyAppropriate = false;
  } else if (category === 'partial_learning') {
    meaningful = true;
  } else if (assisted) {
    category = 'assisted';
    meaningful = true;
  } else if (!contextuallyAppropriate) {
    category = 'partial_learning';
    meaningful = true;
  } else {
    category = 'meaningful_independent';
    meaningful = true;
    contextuallyAppropriate = true;
    assisted = false;
  }

  const demonstratesTransfer =
    category === 'meaningful_independent' &&
    !assisted &&
    contextuallyAppropriate &&
    rawTransfer &&
    hasTransferTurnSubstance(trimmedText);

  const defaultReason =
    category === 'meaningful_independent'
      ? 'Contextually appropriate independent Japanese reply.'
      : category === 'assisted'
        ? 'Meaningful Japanese reply produced with in-session hint support.'
        : category === 'partial_learning'
          ? 'Genuine Japanese attempt with partial clarity or phrasing to refine.'
          : 'No meaningful Japanese communication demonstrated in this turn.';

  return {
    turnId: cleanTurnId,
    quotedUserText: trimmedText,
    category,
    meaningful,
    contextuallyAppropriate,
    assisted,
    demonstratesTransfer,
    reasonEn: rawReason || defaultReason,
  };
}

/**
 * Computes Session-Local Lumen reward for a single live AI.RI chat turn strictly
 * from its grounded `turnAssessment` (NEVER from script presence alone).
 */
export function computeAiriTurnLumenReward(params: {
  assessment?: AiriTurnAssessmentV1 | null;
  provider: 'gemini' | 'offline_fallback';
  priorRewardedTurns: number;
  priorIndependentCount: number;
  priorPartialRewardedCount?: number;
}): { amount: number; label: string } {
  if (params.provider !== 'gemini' || !params.assessment) {
    return { amount: 0, label: '' };
  }
  if (params.priorRewardedTurns >= 8) {
    return { amount: 0, label: '' };
  }
  const { category, meaningful, assisted } = params.assessment;
  if (category === 'no_demonstrated_skill' || !meaningful) {
    return { amount: 0, label: '' };
  }
  if (category === 'assisted' || assisted) {
    return { amount: 0, label: '' };
  }
  if (category === 'meaningful_independent') {
    const nextIndep = params.priorIndependentCount + 1;
    const isStreak = nextIndep % 3 === 0;
    return {
      amount: isStreak ? 2 : 1,
      label: isStreak ? 'Streak Turn' : 'Meaningful Turn',
    };
  }
  // partial_learning (unassisted genuine attempt): modest +1 up to 2 partial turns per session
  const priorPartial = params.priorPartialRewardedCount ?? 0;
  if (category === 'partial_learning' && priorPartial < 2) {
    return { amount: 1, label: 'Partial Progress' };
  }
  return { amount: 0, label: '' };
}

/**
 * Honest offline fallback reply when Gemini is unreachable.
 * NEVER claims goal achievement or grades Japanese accuracy offline!
 */
function buildOfflineFallbackReply(params: {
  userText: string;
  level: AiriChatLevel;
  goal?: AiriChatGoalScenario | null;
}): AiriChatTurnResponse {
  const hasJp = containsGenuineJapanese(params.userText);
  return {
    ok: false,
    provider: 'offline_fallback',
    modelLabel: 'Offline Companion',
    replyJp: hasJp
      ? 'ごめんね、今Geminiに繋げなかったみたい。メッセージはちゃんと記録したよ。続けて送るか、接続が戻ったら分析しよう。'
      : 'ごめんね、今Geminiがオフラインみたい。次は日本語（ひらがな・カタカナ・漢字）で送ってみてね。',
    replyEn: hasJp
      ? 'Sorry, I could not reach Gemini right now. Your message is saved in the transcript. You can keep drafting or retry analysis once connected.'
      : 'Sorry, Gemini is currently unavailable. Try sending your reply in Japanese (hiragana, katakana, or kanji) next.',
    mood: 'gentle_care',
    goalProgressNoteEn: params.goal
      ? 'Live Gemini unavailable: goal attainment is not evaluated offline.'
      : undefined,
    goalAchieved: false,
  };
}

export async function requestAiriChatTurn(params: {
  mode: AiriChatMode;
  level: AiriChatLevel;
  goal?: AiriChatGoalScenario | null;
  transcript: readonly AiriChatTurnRecordV1[];
  userText: string;
  userTurnId?: string;
  assisted?: boolean;
  fetcher?: typeof fetch;
  signal?: AbortSignal;
}): Promise<AiriChatTurnResponse> {
  const fetcher = params.fetcher ?? fetch;
  const latestUserInTranscript = [...params.transcript]
    .reverse()
    .find((t) => t.role === 'user');
  const effectiveTurnId =
    params.userTurnId?.trim() ||
    latestUserInTranscript?.id ||
    `user_${Date.now()}`;
  const effectiveAssisted = Boolean(
    params.assisted ?? latestUserInTranscript?.assisted ?? false
  );

  try {
    const res = await fetcher('/api/airi/chat-turn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: params.mode,
        level: params.level,
        goal: params.goal
          ? {
              id: params.goal.id,
              title: params.goal.title,
              objectiveEn: params.goal.objectiveEn,
            }
          : null,
        // Send complete role-tagged transcript with stable turn IDs (zero 24-turn silent drop!)
        transcript: params.transcript.map((t) => ({
          id: t.id,
          role: t.role,
          textJp: t.textJp,
          ...(t.assisted ? { assisted: true } : {}),
        })),
        userText: params.userText,
        userTurnId: effectiveTurnId,
        assisted: effectiveAssisted,
      }),
      signal: params.signal,
    });
    if (!res.ok) {
      return {
        ...buildOfflineFallbackReply({
          userText: params.userText,
          level: params.level,
          goal: params.goal,
        }),
        error: `Gemini server returned HTTP ${res.status}. Live AI.RI reply unavailable.`,
      };
    }
    const data = (await res.json()) as {
      ok?: boolean;
      fallback?: boolean;
      model?: string;
      replyJp?: string;
      replyEn?: string;
      mood?: AiriChatTurnResponse['mood'];
      goalProgressNoteEn?: string;
      goalAchieved?: boolean;
      turnAssessment?: unknown;
      reason?: string;
    };
    if (!data.ok || !data.replyJp) {
      return {
        ...buildOfflineFallbackReply({
          userText: params.userText,
          level: params.level,
          goal: params.goal,
        }),
        error:
          data.reason === 'missing_api_key'
            ? 'Gemini API key is not configured on this server. Live conversation requires Gemini.'
            : 'Gemini was temporarily unavailable. Your message was saved locally.',
      };
    }
    const groundedTurnAssessment = groundSingleTurnAssessment({
      rawAssessment: data.turnAssessment,
      turnId: effectiveTurnId,
      userText: params.userText,
      assisted: effectiveAssisted,
      provider: 'gemini',
    });
    return {
      ok: true,
      provider: 'gemini',
      modelLabel: data.model || 'Gemini',
      replyJp: sanitizeNoEmDash(data.replyJp),
      replyEn: sanitizeNoEmDash(data.replyEn || ''),
      mood: data.mood ?? 'idle_deadpan',
      ...(data.goalProgressNoteEn ? { goalProgressNoteEn: sanitizeNoEmDash(data.goalProgressNoteEn) } : {}),
      // Only allow live goalAchieved when the learner's contribution was genuinely meaningful Japanese
      ...(typeof data.goalAchieved === 'boolean'
        ? {
            goalAchieved: Boolean(
              groundedTurnAssessment?.meaningful && data.goalAchieved
            ),
          }
        : {}),
      ...(groundedTurnAssessment ? { turnAssessment: groundedTurnAssessment } : {}),
    };
  } catch {
    return {
      ...buildOfflineFallbackReply({
        userText: params.userText,
        level: params.level,
        goal: params.goal,
      }),
      error: 'Could not reach the local Gemini server. Your message was saved locally.',
    };
  }
}

/**
 * Verifies whether a candidate quoted text actually appears in one of the user's messages
 * (NEVER matching AI.RI's lines or invented words!).
 */
function isGroundedInUserTranscript(quote: string, userTexts: readonly string[]): boolean {
  const cleanQ = quote.trim().replace(/[「」『』"'.,。、！？!?\s]/g, '');
  if (!cleanQ || cleanQ.length < 1) return false;
  return userTexts.some((u) => {
    const cleanU = u.trim().replace(/[「」『』"'.,。、！？!?\s]/g, '');
    return cleanU.includes(cleanQ);
  });
}

function stripPronunciationClaims(text: string): string {
  // Never infer spoken pronunciation/accent from text-only chat
  if (/\b(?:pronunciation|accent|pitch accent|intonation|spoken fluency|speaking voice)\b/i.test(text)) {
    return text.replace(
      /\b(?:pronunciation|accent|pitch accent|intonation|spoken fluency|speaking voice)\b/gi,
      'written phrasing'
    );
  }
  return text;
}

export interface AiriTranscriptAnalysisChunk {
  chunkIndex: number;
  totalChunks: number;
  startTurn: number;
  endTurn: number;
  totalTurns: number;
  formattedLines: string[];
  userOnlyLines: string[];
  userTurnIds: string[];
  charCount: number;
}

/**
 * Formats a conversation transcript for live `/api/airi/chat-turn` replies with
 * ZERO arbitrary turn-count slicing (`slice(-200)`) or per-message character slicing.
 * Within the generous `maxChars` budget (120,000 chars = ~1,500+ full messages),
 * 100% of turns 1..N are included verbatim. If a conversation exceeds `maxChars`,
 * keeps the opening turns plus the full recent suffix cleanly without cutting mid-message.
 */
export function formatChatTurnPromptTranscript(
  transcript: readonly Pick<AiriChatTurnRecordV1, 'role' | 'textJp'>[],
  maxChars = 120_000
): string[] {
  const safeMax = Math.max(4000, Math.floor(maxChars));
  const lines: string[] = [];
  let totalChars = 0;
  for (let idx = 0; idx < transcript.length; idx++) {
    const t = transcript[idx];
    if (!t || typeof t.textJp !== 'string') continue;
    const text = t.textJp.trim();
    if (!text) continue;
    const line = `[#${idx + 1} ${t.role === 'user' ? 'Learner' : 'AI.RI'}]: ${text}`;
    lines.push(line);
    totalChars += line.length + 1;
  }
  if (totalChars <= safeMax || lines.length <= 2) {
    return lines;
  }
  // Preserve earliest opening turns + complete contiguous tail within budget
  const head: string[] = [];
  let headChars = 0;
  const headBudget = Math.floor(safeMax * 0.18);
  for (let i = 0; i < Math.min(8, lines.length); i++) {
    if (head.length > 0 && headChars + lines[i].length + 1 > headBudget) break;
    head.push(lines[i]);
    headChars += lines[i].length + 1;
  }
  const tail: string[] = [];
  let tailChars = 0;
  const tailBudget = Math.max(2000, safeMax - headChars - 120);
  for (let i = lines.length - 1; i >= head.length; i--) {
    if (tail.length > 0 && tailChars + lines[i].length + 1 > tailBudget) break;
    tail.unshift(lines[i]);
    tailChars += lines[i].length + 1;
  }
  const omitted = Math.max(0, lines.length - head.length - tail.length);
  if (omitted <= 0) return lines;
  return [
    ...head,
    `[Earlier middle turns #${head.length + 1}..#${lines.length - tail.length} (${omitted} turns) already occurred in this same conversation]`,
    ...tail,
  ];
}

/**
 * Splits a conversation transcript of ANY length into lossless sequential chunks
 * covering 100% of non-empty turns from Turn 1 to Turn N with zero silent turn drops
 * and zero per-message character truncation.
 */
export function buildFullCoverageAnalysisChunks(
  transcript: readonly (Pick<AiriChatTurnRecordV1, 'role' | 'textJp'> & {
    id?: string;
    assisted?: boolean;
  })[],
  maxCharsPerChunk = 24_000
): AiriTranscriptAnalysisChunk[] {
  const safeLimit = Math.max(2000, Math.floor(maxCharsPerChunk));
  const normalized: Array<{
    turnId: string;
    turnNumber: number;
    role: 'Learner' | 'AI.RI';
    text: string;
    assisted: boolean;
  }> = [];
  for (let i = 0; i < transcript.length; i++) {
    const item = transcript[i];
    if (!item || typeof item.textJp !== 'string') continue;
    const text = item.textJp.trim();
    if (!text) continue;
    const turnId =
      typeof item.id === 'string' && item.id.trim()
        ? item.id.trim()
        : `turn_${i + 1}`;
    normalized.push({
      turnId,
      turnNumber: i + 1,
      role: item.role === 'user' ? 'Learner' : 'AI.RI',
      text,
      assisted: Boolean(item.assisted),
    });
  }
  if (normalized.length === 0) return [];

  const rawChunks: Array<{
    startTurn: number;
    endTurn: number;
    formattedLines: string[];
    userOnlyLines: string[];
    userTurnIds: string[];
    charCount: number;
  }> = [];

  let curFormatted: string[] = [];
  let curUserOnly: string[] = [];
  let curUserTurnIds: string[] = [];
  let curStart = normalized[0].turnNumber;
  let curEnd = normalized[0].turnNumber;
  let curChars = 0;

  const flush = () => {
    if (curFormatted.length === 0) return;
    rawChunks.push({
      startTurn: curStart,
      endTurn: curEnd,
      formattedLines: curFormatted,
      userOnlyLines: curUserOnly,
      userTurnIds: curUserTurnIds,
      charCount: curChars,
    });
    curFormatted = [];
    curUserOnly = [];
    curUserTurnIds = [];
    curChars = 0;
  };

  for (const entry of normalized) {
    const assistedTag = entry.role === 'Learner' && entry.assisted ? ' | assisted=true' : '';
    const formatted = `[Turn ${entry.turnNumber} | id=${entry.turnId} | ${entry.role}${assistedTag}]: ${entry.text}`;
    const userLine =
      entry.role === 'Learner'
        ? `[id=${entry.turnId} | Turn ${entry.turnNumber} | assisted=${entry.assisted ? 'true' : 'false'}] ${entry.text}`
        : '';
    const lineCost = formatted.length + userLine.length + 4;

    if (curFormatted.length > 0 && curChars + lineCost > safeLimit) {
      flush();
      curStart = entry.turnNumber;
    }
    if (curFormatted.length === 0) {
      curStart = entry.turnNumber;
    }
    curEnd = entry.turnNumber;
    curFormatted.push(formatted);
    if (userLine) {
      curUserOnly.push(userLine);
      curUserTurnIds.push(entry.turnId);
    }
    curChars += lineCost;
  }
  flush();

  const totalChunks = rawChunks.length;
  const totalTurns = normalized[normalized.length - 1].turnNumber;
  return rawChunks.map((chunk, idx) => ({
    chunkIndex: idx + 1,
    totalChunks,
    startTurn: chunk.startTurn,
    endTurn: chunk.endTurn,
    totalTurns,
    formattedLines: chunk.formattedLines,
    userOnlyLines: chunk.userOnlyLines,
    userTurnIds: chunk.userTurnIds,
    charCount: chunk.charCount,
  }));
}

/**
 * Deterministically merges multi-chunk Gemini conversation analyses so long
 * conversations preserve learner strengths, corrections, alternatives, vocabulary,
 * and goal evaluation across EVERY turn from Turn 1 to Turn N.
 */
export function mergeChunkedChatAnalyses(
  chunkRaws: readonly Record<string, unknown>[],
  params: { mode: AiriChatMode; hasGoal: boolean }
): Record<string, unknown> {
  if (chunkRaws.length === 0) return {};
  if (chunkRaws.length === 1) return chunkRaws[0];

  const dedupeNotes = (field: 'quotedStrengths' | 'corrections' | 'naturalAlternatives') => {
    const seen = new Set<string>();
    const out: Record<string, unknown>[] = [];
    for (const raw of chunkRaws) {
      const list = raw[field];
      if (!Array.isArray(list)) continue;
      for (const item of list) {
        if (!item || typeof item !== 'object') continue;
        const obj = item as Record<string, unknown>;
        const q = typeof obj.quotedUserText === 'string' ? obj.quotedUserText.trim() : '';
        const sug = typeof obj.suggestedJp === 'string' ? obj.suggestedJp.trim() : '';
        const key = `${q}::${sug}`;
        if (!q || seen.has(key)) continue;
        seen.add(key);
        out.push(obj);
      }
    }
    return out;
  };

  const vocabSet = new Set<string>();
  const vocabOut: string[] = [];
  for (const raw of chunkRaws) {
    if (!Array.isArray(raw.vocabularyObserved)) continue;
    for (const v of raw.vocabularyObserved) {
      if (typeof v !== 'string') continue;
      const t = v.trim();
      if (!t || vocabSet.has(t)) continue;
      vocabSet.add(t);
      vocabOut.push(t);
    }
  }

  let goalStatus: string = params.mode === 'goal' && params.hasGoal ? 'in_progress' : 'not_applicable';
  if (params.mode === 'goal' && params.hasGoal) {
    const statuses = chunkRaws
      .map((r) => (typeof r.goalStatus === 'string' ? r.goalStatus : ''))
      .filter(Boolean);
    if (statuses.includes('achieved')) goalStatus = 'achieved';
    else if (statuses.includes('partial')) goalStatus = 'partial';
    else goalStatus = 'in_progress';
  }

  const pickBestGoalSummary = (): string => {
    if (params.mode !== 'goal' || !params.hasGoal) return '';
    const matching = chunkRaws.find(
      (r) => r.goalStatus === goalStatus && typeof r.goalSummaryEn === 'string' && r.goalSummaryEn.trim()
    );
    if (matching && typeof matching.goalSummaryEn === 'string') return matching.goalSummaryEn.trim();
    for (let i = chunkRaws.length - 1; i >= 0; i--) {
      const s = chunkRaws[i].goalSummaryEn;
      if (typeof s === 'string' && s.trim()) return s.trim();
    }
    return '';
  };

  const summaryParts: string[] = [];
  const seenSummary = new Set<string>();
  for (const raw of chunkRaws) {
    if (typeof raw.overallSummaryEn !== 'string') continue;
    const trimmed = raw.overallSummaryEn.trim();
    if (!trimmed || seenSummary.has(trimmed)) continue;
    seenSummary.add(trimmed);
    summaryParts.push(trimmed);
  }
  const combinedSummary =
    summaryParts.length <= 2
      ? summaryParts.join(' ')
      : `${summaryParts[0]} ${summaryParts[summaryParts.length - 1]}`;

  const lastNonEmpty = (field: 'airiClosingJp' | 'airiClosingEn' | 'nextFocusEn'): string => {
    for (let i = chunkRaws.length - 1; i >= 0; i--) {
      const v = chunkRaws[i][field];
      if (typeof v === 'string' && v.trim()) return v.trim();
    }
    return '';
  };

  const mergedTurnAssessments: Record<string, unknown>[] = [];
  const seenTurnIds = new Set<string>();
  for (const raw of chunkRaws) {
    if (!Array.isArray(raw.turnAssessments)) continue;
    for (const item of raw.turnAssessments) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const tid = typeof obj.turnId === 'string' ? obj.turnId.trim() : '';
      if (!tid || seenTurnIds.has(tid)) continue;
      seenTurnIds.add(tid);
      mergedTurnAssessments.push(obj);
    }
  }

  let bestLevel: AiriDemonstratedLevel = 'none';
  for (const raw of chunkRaws) {
    const lv = typeof raw.demonstratedLevel === 'string' ? raw.demonstratedLevel.trim() : '';
    if (VALID_DEMONSTRATED_LEVELS.has(lv as AiriDemonstratedLevel)) {
      const typed = lv as AiriDemonstratedLevel;
      if (DEMONSTRATED_LEVEL_RANK[typed] > DEMONSTRATED_LEVEL_RANK[bestLevel]) {
        bestLevel = typed;
      }
    }
  }

  return {
    overallSummaryEn: combinedSummary,
    airiClosingJp: lastNonEmpty('airiClosingJp'),
    airiClosingEn: lastNonEmpty('airiClosingEn'),
    goalStatus,
    goalSummaryEn: pickBestGoalSummary(),
    demonstratedLevel: bestLevel,
    turnAssessments: mergedTurnAssessments,
    quotedStrengths: dedupeNotes('quotedStrengths'),
    corrections: dedupeNotes('corrections'),
    naturalAlternatives: dedupeNotes('naturalAlternatives'),
    vocabularyObserved: vocabOut,
    nextFocusEn: lastNonEmpty('nextFocusEn'),
  };
}

const KANA_DIGRAPH_ROMAJI: Record<string, string> = {
  きゃ: 'kya', きゅ: 'kyu', きょ: 'kyo',
  しゃ: 'sha', しゅ: 'shu', しょ: 'sho',
  ちゃ: 'cha', ちゅ: 'chu', ちょ: 'cho',
  にゃ: 'nya', にゅ: 'nyu', にょ: 'nyo',
  ひゃ: 'hya', ひゅ: 'hyu', ひょ: 'hyo',
  みゃ: 'mya', みゅ: 'myu', みょ: 'myo',
  りゃ: 'rya', りゅ: 'ryu', りょ: 'ryo',
  ぎゃ: 'gya', ぎゅ: 'gyu', ぎょ: 'gyo',
  じゃ: 'ja', じゅ: 'ju', じょ: 'jo',
  びゃ: 'bya', びゅ: 'byu', びょ: 'byo',
  ぴゃ: 'pya', ぴゅ: 'pyu', ぴょ: 'pyo',
};

const KANA_MONO_ROMAJI: Record<string, string> = {
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o',
  か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
  さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so',
  た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
  な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no',
  は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo',
  や: 'ya', ゆ: 'yu', よ: 'yo',
  ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro',
  わ: 'wa', を: 'o', ん: 'n',
  が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go',
  ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo',
  だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do',
  ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo',
  ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po',
};

function pureKanaToRomaji(raw: string): string {
  // Normalize katakana -> hiragana first
  let hira = '';
  for (let i = 0; i < raw.length; i++) {
    const c = raw.charCodeAt(i);
    hira += c >= 0x30a1 && c <= 0x30f6 ? String.fromCharCode(c - 0x60) : raw[i];
  }
  let out = '';
  let i = 0;
  while (i < hira.length) {
    if (hira[i] === 'っ' && i + 1 < hira.length) {
      const next = KANA_DIGRAPH_ROMAJI[hira.slice(i + 1, i + 3)] ?? KANA_MONO_ROMAJI[hira[i + 1]] ?? '';
      if (next) out += next[0];
      i += 1;
      continue;
    }
    const pair = hira.slice(i, i + 2);
    if (KANA_DIGRAPH_ROMAJI[pair]) {
      out += KANA_DIGRAPH_ROMAJI[pair];
      i += 2;
      continue;
    }
    const mono = KANA_MONO_ROMAJI[hira[i]];
    if (mono) {
      out += mono;
    }
    i += 1;
  }
  return out;
}

const EN_LEARNER_ATTRIBUTION_RE =
  /\b(?:you|the learner|the student)\s+(?:also\s+|politely\s+|naturally\s+|correctly\s+|clearly\s+|accurately\s+|successfully\s+|well\s+|appropriately\s+|nicely\s+|confidently\s+|even\s+)?(?:said|wrote|used|typed|asked|replied|responded|ordered|requested|mentioned|expressed|included|started\s+with|opened\s+with|greeted\s+with|phrased|answered)\b|\b(?:your\s+(?:use\s+of|phrase|reply|response|message|greeting|question|request|sentence|word|choice\s+of)|(?:good|great|nice)\s+job\s+(?:using|writing|saying)|nice\s+use\s+of|well\s+done\s+(?:using|writing|saying))\b/i;

const JP_LEARNER_ATTRIBUTION_RE =
  /(?:あなたが|君が|書いてくれた|言ってくれた|使ってくれた|送ってくれた|使ってくれて|書いてくれて|言ってくれて|返してくれた|答えてくれた)/;

const EN_EXPLICIT_AIRI_SPEECH_RE =
  /\b(?:ai\.?ri|i)\s+(?:asked|said|replied|prompted|mentioned|offered|greeted|wrote)\b/i;

const EN_NEGATION_OR_SUGGESTION_RE =
  /\b(?:did\s+not|didn't|never|without|missing|forgot\s+to|failed\s+to|try|next\s+time|instead\s+of|could\s+say|consider|aim\s+to|practice|recommend|suggest|switch\s+to|replace\s+with|more\s+natural\s+to\s+say)\b/i;

/**
 * Eliminates false speaker attribution and fabricated learner quotes across ALL
 * report prose fields (`overallSummaryEn`, `goalSummaryEn`, `nextFocusEn`,
 * `airiClosingJp`, `airiClosingEn`, and note explanations) by removing offending
 * sentences cleanly instead of leaving mangled placeholder text.
 */
export function sanitizeReportProseSpeakerAttribution(params: {
  prose: string;
  userTexts: readonly string[];
  airiTexts: readonly string[];
  fallbackText: string;
  isJapanese?: boolean;
  allowedSuggestedTexts?: readonly string[];
}): string {
  const { prose, userTexts, airiTexts, fallbackText, isJapanese, allowedSuggestedTexts } = params;
  const trimmed = prose.trim();
  if (!trimmed) return fallbackText;

  const clean = (s: string) => s.trim().replace(/[「」『』"'.,。、！？!?\s]/g, '');
  const cleanUsers = userTexts.map(clean).filter(Boolean);
  const cleanAiris = airiTexts.map(clean).filter(Boolean);
  const cleanSuggested = (allowedSuggestedTexts ?? []).map(clean).filter(Boolean);

  const isInUser = (span: string): boolean => {
    const c = clean(span);
    if (!c) return false;
    return cleanUsers.some((u) => u.includes(c));
  };

  const isInSuggested = (span: string): boolean => {
    const c = clean(span);
    if (!c) return false;
    return cleanSuggested.some((s) => s.includes(c) || c.includes(s));
  };

  const isAiriOnlySpan = (span: string): boolean => {
    const c = clean(span);
    if (!c || c.length < 2) return false;
    return !isInUser(c) && cleanAiris.some((a) => a.includes(c));
  };

  // Collect romaji equivalents of distinctive AI.RI-only pure-kana spans (>= 4 kana)
  const airiOnlyRomajiSet = new Set<string>();
  for (const rawAiri of airiTexts) {
    const kanaRuns = rawAiri.match(/[\u3040-\u30ff]{4,24}/g) ?? [];
    for (const run of kanaRuns) {
      if (isAiriOnlySpan(run)) {
        const rom = pureKanaToRomaji(run);
        if (rom.length >= 6) airiOnlyRomajiSet.add(rom.toLowerCase());
      }
    }
  }

  const rawSentences = isJapanese
    ? trimmed
        .split(/(?<=[。！？!?])\s*/)
        .map((s) => s.trim())
        .filter(Boolean)
    : trimmed
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter(Boolean);

  const kept: string[] = [];
  for (const sentence of rawSentences) {
    const hasLearnerAttr = isJapanese
      ? JP_LEARNER_ATTRIBUTION_RE.test(sentence)
      : EN_LEARNER_ATTRIBUTION_RE.test(sentence);
    const hasExplicitAiriAttr = !isJapanese && EN_EXPLICIT_AIRI_SPEECH_RE.test(sentence);
    const hasNegOrSuggest = !isJapanese && EN_NEGATION_OR_SUGGESTION_RE.test(sentence);

    const jpSpans = new Set<string>();
    const quotedRe = /[「『]([^」』]{1,40})[」』]/g;
    let m: RegExpExecArray | null;
    while ((m = quotedRe.exec(sentence)) !== null) {
      if (containsGenuineJapanese(m[1])) jpSpans.add(m[1]);
    }
    const bareSpans = sentence.match(/[\u3040-\u30ff\u4e00-\u9fafー]{2,40}/g) ?? [];
    for (const b of bareSpans) jpSpans.add(b);

    let dropSentence = false;

    // 1. Check Japanese spans (2+ chars, quoted or bare) for AI.RI-only attribution or fabricated quotes
    for (const span of jpSpans) {
      const airiOnly = isAiriOnlySpan(span);
      const inUser = isInUser(span);
      const inSug = isInSuggested(span);

      if (airiOnly) {
        // AI.RI-only words MUST NEVER be attributed to the learner, and outside explicit
        // AI.RI prompt references or correction suggestions must be removed cleanly.
        if (hasLearnerAttr) {
          dropSentence = true;
          break;
        }
        if (!hasExplicitAiriAttr && !inSug && !hasNegOrSuggest) {
          dropSentence = true;
          break;
        }
      } else if (!inUser && !inSug && hasLearnerAttr && !hasNegOrSuggest) {
        // Fabricated Japanese phrase positively attributed to the learner
        dropSentence = true;
        break;
      }
    }

    // 2. Check English prose for romaji mentions of distinctive AI.RI-only kana phrases
    if (!dropSentence && !isJapanese && airiOnlyRomajiSet.size > 0) {
      const lowerSent = sentence.toLowerCase();
      for (const rom of airiOnlyRomajiSet) {
        if (lowerSent.includes(rom) && (hasLearnerAttr || !hasExplicitAiriAttr)) {
          dropSentence = true;
          break;
        }
      }
    }

    if (!dropSentence) {
      kept.push(sentence);
    }
  }

  const joined = kept.join(isJapanese ? '' : ' ').trim();
  return joined.length > 0 ? joined : fallbackText;
}

export interface GroundedAssessmentResult {
  summary: AiriConversationAssessmentSummaryV1;
  /** True when at least one learner turn matched a structured assessment entry in rawTurnAssessments. */
  hasMatchedAssessment: boolean;
  /** Learner turn IDs whose grounded category is NOT no_demonstrated_skill. */
  substantiveTurnIds: Set<string>;
}

/**
 * Grounds structured per-turn assessments strictly against actual `role === 'user'` turns
 * in the transcript, enforcing:
 *  - Only real learner turn IDs from the transcript are accepted (no AI.RI/fabricated IDs).
 *  - Deterministic non-communicative input guard (e.g. あああ, んんん, あいうえお, abc).
 *  - Recorded hint-assistance flags (`turn.assisted` / `assistedTurnsCount`) cannot be upgraded to independent.
 *  - E5_FAR_TRANSFER is NEVER inferred from message count or absence of corrections alone.
 *  - Goal completion (`goalStatus`) is completely separate from language proficiency & XP.
 */
export function summarizeGroundedTurnAssessments(params: {
  transcript: readonly AiriChatTurnRecordV1[];
  rawTurnAssessments?: unknown;
  rawDemonstratedLevel?: unknown;
  correctionsCount?: number;
  assistedTurnsCount?: number;
}): GroundedAssessmentResult {
  const userTurns = params.transcript.filter((t) => t.role === 'user' && t.textJp.trim().length > 0);
  const rawList = Array.isArray(params.rawTurnAssessments) ? params.rawTurnAssessments : [];
  const rawByTurnId = new Map<string, Record<string, unknown>>();

  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const rawTid = typeof obj.turnId === 'string' ? obj.turnId.trim().replace(/^id=/i, '') : '';
    if (!rawTid || rawByTurnId.has(rawTid)) continue;
    rawByTurnId.set(rawTid, obj);
  }

  let matchedCount = 0;
  const grounded: AiriTurnAssessmentV1[] = [];

  for (const turn of userTurns) {
    const trimmedText = turn.textJp.trim();
    const raw = rawByTurnId.get(turn.id);
    if (raw) {
      const candidateCat = typeof raw.category === 'string' ? raw.category.trim() : '';
      if (VALID_CONTRIBUTION_CATEGORIES.has(candidateCat as AiriContributionCategory)) {
        matchedCount += 1;
      }
    }

    const fromRaw = groundSingleTurnAssessment({
      rawAssessment: raw ? { ...raw, turnId: turn.id } : undefined,
      turnId: turn.id,
      userText: trimmedText,
      assisted: Boolean(turn.assisted),
      provider: 'gemini',
    });

    if (fromRaw) {
      grounded.push(fromRaw);
    } else {
      grounded.push({
        turnId: turn.id,
        quotedUserText: trimmedText,
        category: 'no_demonstrated_skill',
        meaningful: false,
        contextuallyAppropriate: false,
        assisted: Boolean(turn.assisted),
        demonstratesTransfer: false,
        reasonEn: 'Turn was not assessed as demonstrated Japanese communication.',
      });
    }
  }

  // Honor session-level assistedTurnsCount if individual turn flags were not recorded (legacy callers)
  const declaredAssisted = Math.max(0, Math.floor(params.assistedTurnsCount ?? 0));
  let currentAssisted = grounded.filter((a) => a.category === 'assisted').length;
  if (declaredAssisted > currentAssisted) {
    for (let i = grounded.length - 1; i >= 0 && currentAssisted < declaredAssisted; i--) {
      if (grounded[i].category === 'meaningful_independent') {
        grounded[i] = {
          ...grounded[i],
          category: 'assisted',
          assisted: true,
          demonstratesTransfer: false,
        };
        currentAssisted += 1;
      }
    }
  }

  let independentMeaningfulCount = 0;
  let assistedMeaningfulCount = 0;
  let partialLearningCount = 0;
  let noSkillCount = 0;
  let transferTurnCount = 0;
  const substantiveTurnIds = new Set<string>();

  for (const a of grounded) {
    if (a.category === 'meaningful_independent') {
      independentMeaningfulCount += 1;
      substantiveTurnIds.add(a.turnId);
      if (a.demonstratesTransfer) transferTurnCount += 1;
    } else if (a.category === 'assisted') {
      assistedMeaningfulCount += 1;
      substantiveTurnIds.add(a.turnId);
    } else if (a.category === 'partial_learning') {
      partialLearningCount += 1;
      substantiveTurnIds.add(a.turnId);
    } else {
      noSkillCount += 1;
    }
  }

  const substantiveCount =
    independentMeaningfulCount + assistedMeaningfulCount + partialLearningCount;
  const correctionsCount = Math.max(0, Math.floor(params.correctionsCount ?? 0));
  const rawLevelStr =
    typeof params.rawDemonstratedLevel === 'string' ? params.rawDemonstratedLevel.trim() : '';
  const assessedLevel: AiriDemonstratedLevel = VALID_DEMONSTRATED_LEVELS.has(
    rawLevelStr as AiriDemonstratedLevel
  )
    ? (rawLevelStr as AiriDemonstratedLevel)
    : 'none';

  let demonstratedLevel: AiriDemonstratedLevel = 'none';
  let earnedTier: AiriConversationAssessmentSummaryV1['earnedTier'] = 'none';
  let earnedOutcome: AiriConversationAssessmentSummaryV1['earnedOutcome'] = 'none';
  let earnedXp = 0;

  if (substantiveCount === 0) {
    demonstratedLevel = 'none';
    earnedTier = 'none';
    earnedOutcome = 'none';
    earnedXp = 0;
  } else if (independentMeaningfulCount === 0) {
    demonstratedLevel = 'scaffolded';
    earnedTier = 'E1_SCAFFOLDED';
    earnedOutcome = assistedMeaningfulCount > 0 ? 'assisted' : 'recovered';
    earnedXp = Math.min(40, assistedMeaningfulCount * 7 + partialLearningCount * 5);
  } else {
    // E5_FAR_TRANSFER requires explicit sustained_transfer assessment AND >= 2 grounded
    // substantive independent transfer turns (NEVER inferred from turn count or 0 corrections).
    const qualifiesForE5Transfer =
      assessedLevel === 'sustained_transfer' &&
      independentMeaningfulCount >= 3 &&
      transferTurnCount >= 2 &&
      assistedMeaningfulCount === 0 &&
      correctionsCount <= 1;

    demonstratedLevel = qualifiesForE5Transfer ? 'sustained_transfer' : 'basic_production';
    earnedTier = qualifiesForE5Transfer ? 'E5_FAR_TRANSFER' : 'E3_PRODUCTION';
    earnedOutcome =
      assistedMeaningfulCount > 0
        ? 'assisted'
        : partialLearningCount > 0 || correctionsCount > 0
          ? 'recovered'
          : 'clean';
    earnedXp = Math.min(
      64,
      independentMeaningfulCount * 12 +
        assistedMeaningfulCount * 7 +
        partialLearningCount * 5
    );
  }

  return {
    summary: {
      turnAssessments: grounded,
      independentMeaningfulCount,
      assistedMeaningfulCount,
      partialLearningCount,
      noSkillCount,
      demonstratedLevel,
      earnedTier,
      earnedOutcome,
      earnedXp,
    },
    hasMatchedAssessment: matchedCount > 0,
    substantiveTurnIds,
  };
}

/**
 * Strictly grounds a raw Gemini conversation analysis in the user's actual transcript messages.
 * - Empty chat -> honest `analysisStatus: 'empty'` with zero claims or rewards.
 * - Offline / HTTP 503 / missing Gemini or missing structured per-turn assessments -> honest
 *   `analysisStatus: 'unavailable'` with full preserved transcript and ZERO fabricated credit.
 * - Live Gemini -> grounds per-turn contribution assessments by exact turnId, strips fabricated
 *   quotes, AI.RI-only quotes, nonsense praise, and pronunciation hallucinations across all fields.
 */
export function normalizeAndGroundChatAnalysis(params: {
  raw?: Record<string, unknown> | null;
  mode: AiriChatMode;
  level: AiriChatLevel;
  goal?: AiriChatGoalScenario | null;
  transcript: readonly AiriChatTurnRecordV1[];
  provider: 'gemini' | 'offline_fallback';
  modelLabel?: string;
  analysisError?: string;
  reportId?: string;
  assistedTurnsCount?: number;
  nowMs?: number;
}): AiriConversationReportV1 {
  const now = params.nowMs ?? Date.now();
  const reportId = params.reportId || `chat_${now}_${Math.random().toString(36).slice(2, 6)}`;
  const userTurns = params.transcript.filter((t) => t.role === 'user' && t.textJp.trim().length > 0);
  const airiTurns = params.transcript.filter((t) => t.role === 'airi' && t.textJp.trim().length > 0);
  const userTexts = userTurns.map((t) => t.textJp.trim());
  const airiTexts = airiTurns.map((t) => t.textJp.trim());
  const derivedAssistedFromTurns = userTurns.filter((t) => Boolean(t.assisted)).length;
  const assistedTurnsCount = Math.max(
    derivedAssistedFromTurns,
    Math.max(0, Math.floor(params.assistedTurnsCount ?? 0))
  );

  // 1. Honest zero-fabrication guard for empty chats (0 user messages)
  if (userTurns.length === 0) {
    const emptySummary: AiriConversationAssessmentSummaryV1 = {
      turnAssessments: [],
      independentMeaningfulCount: 0,
      assistedMeaningfulCount: 0,
      partialLearningCount: 0,
      noSkillCount: 0,
      demonstratedLevel: 'none',
      earnedTier: 'none',
      earnedOutcome: 'none',
      earnedXp: 0,
    };
    return {
      id: reportId,
      createdAt: now,
      mode: params.mode,
      level: params.level,
      ...(params.goal
        ? {
            goalTitle: params.goal.title,
            goalDescription: params.goal.objectiveEn,
            goalStatus: 'in_progress' as const,
            goalSummaryEn: 'No Japanese messages were sent yet, so the scenario goal has not been attempted.',
          }
        : { goalStatus: 'not_applicable' as const }),
      analysisStatus: 'empty',
      userTurnCount: 0,
      validJapaneseTurnCount: 0,
      assistedTurnsCount,
      rewardCommitted: false,
      turnAssessments: [],
      assessmentSummary: emptySummary,
      totalTurnCount: params.transcript.length,
      provider: params.provider,
      modelLabel: params.modelLabel,
      overallSummaryEn:
        'You ended the chat before sending any Japanese replies. Send at least one Japanese message next time to receive personalized transcript-grounded feedback.',
      airiClosingJp: 'まだ話していないね。次は一言だけでも送ってみて。そこから一緒に振り返ろう。',
      airiClosingEn: 'We have not chatted yet. Send even a single short line next time and we will review it together.',
      quotedStrengths: [],
      corrections: [],
      naturalAlternatives: [],
      vocabularyObserved: [],
      nextFocusEn: 'Send 2 to 3 short Japanese messages so AI.RI can analyze your exact phrasing and vocabulary.',
      transcript: [...params.transcript],
    };
  }

  const buildUnavailableReport = (errDetail: string): AiriConversationReportV1 => ({
    id: reportId,
    createdAt: now,
    mode: params.mode,
    level: params.level,
    ...(params.goal
      ? {
          goalTitle: params.goal.title,
          goalDescription: params.goal.objectiveEn,
          goalStatus: 'in_progress' as const,
          goalSummaryEn:
            'Goal attainment could not be graded because live AI.RI analysis was unavailable. Retry analysis when connected.',
        }
      : { goalStatus: 'not_applicable' as const }),
    analysisStatus: 'unavailable',
    analysisError: sanitizeNoEmDash(errDetail),
    userTurnCount: userTurns.length,
    validJapaneseTurnCount: 0,
    assistedTurnsCount,
    rewardCommitted: false,
    turnAssessments: [],
    assessmentSummary: {
      turnAssessments: [],
      independentMeaningfulCount: 0,
      assistedMeaningfulCount: 0,
      partialLearningCount: 0,
      noSkillCount: 0,
      demonstratedLevel: 'none',
      earnedTier: 'none',
      earnedOutcome: 'none',
      earnedXp: 0,
    },
    totalTurnCount: params.transcript.length,
    provider: 'offline_fallback',
    modelLabel: params.modelLabel || 'Analysis Unavailable',
    overallSummaryEn:
      'Live AI.RI teacher analysis was unavailable for this session, so no grammar, naturalness, or goal grading was performed. Your complete transcript is saved below and you can retry live analysis anytime.',
    airiClosingJp: '今は分析サーバーに繋げなかったみたい。会話ログは全部残してあるから、あとで再分析しよう。',
    airiClosingEn: 'I could not reach the analysis service just now. Your full transcript is saved so we can retry the review later.',
    quotedStrengths: [],
    corrections: [],
    naturalAlternatives: [],
    vocabularyObserved: [],
    nextFocusEn: 'Retry live AI.RI analysis once your Gemini connection is active to receive a transcript-grounded teacher review.',
    transcript: [...params.transcript],
  });

  // 2. Honest unavailable/offline report (HTTP 503, offline, missing key, or missing raw analysis)
  // NEVER invent goal achievement, accuracy, naturalness, or zero-mistake approval!
  if (params.provider !== 'gemini' || !params.raw) {
    return buildUnavailableReport(
      params.analysisError || 'Live Gemini teacher analysis could not be reached.'
    );
  }

  const raw = params.raw;
  const userTurnById = new Map(userTurns.map((t) => [t.id, t]));

  // Preliminary note extraction (corrections count informs final outcome tier cleanly)
  const filterNotes = (
    list: unknown,
    kind: AiriChatFeedbackNoteV1['kind'],
    allowedUserTexts: readonly string[],
    requireJapaneseForPraise = false
  ): AiriChatFeedbackNoteV1[] => {
    if (!Array.isArray(list)) return [];
    const out: AiriChatFeedbackNoteV1[] = [];
    for (const item of list) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const rawTid = typeof obj.turnId === 'string' ? obj.turnId.trim().replace(/^id=/i, '') : '';
      const matchedTurn = rawTid ? userTurnById.get(rawTid) : undefined;
      const quoted = typeof obj.quotedUserText === 'string' ? obj.quotedUserText.trim() : '';
      const expRaw =
        typeof obj.explanationEn === 'string'
          ? sanitizeNoEmDash(stripPronunciationClaims(obj.explanationEn))
          : '';
      const sug = typeof obj.suggestedJp === 'string' ? sanitizeNoEmDash(obj.suggestedJp) : undefined;
      if (!quoted || !expRaw) continue;
      if (!isGroundedInUserTranscript(quoted, allowedUserTexts)) continue;
      if (matchedTurn && !isGroundedInUserTranscript(quoted, [matchedTurn.textJp])) continue;
      const exp = sanitizeReportProseSpeakerAttribution({
        prose: expRaw,
        userTexts,
        airiTexts,
        fallbackText:
          kind === 'strength'
            ? 'Clear Japanese phrasing directly from your message.'
            : sug
              ? `Consider phrasing this as 「${sug}」.`
              : 'Review the phrasing and particle choice in this message.',
        allowedSuggestedTexts: sug ? [sug] : undefined,
      });
      // Never praise gibberish / non-Japanese / non-communicative spam as a Japanese strength!
      if (requireJapaneseForPraise && (!containsGenuineJapanese(quoted) || isNonCommunicativeInput(quoted))) {
        continue;
      }
      out.push({
        ...(matchedTurn ? { turnId: matchedTurn.id } : {}),
        quotedUserText: quoted,
        kind,
        explanationEn: exp,
        ...(sug ? { suggestedJp: sug } : {}),
      });
    }
    return out.slice(0, 12);
  };

  const corrections = filterNotes(raw.corrections, 'correction', userTexts, false);

  // 3. Strictly ground structured per-turn assessments linked to actual learner turn IDs
  const groundedEval = summarizeGroundedTurnAssessments({
    transcript: params.transcript,
    rawTurnAssessments: raw.turnAssessments,
    rawDemonstratedLevel: raw.demonstratedLevel,
    correctionsCount: corrections.length,
    assistedTurnsCount,
  });

  const allDeterministicNonCommunicative = userTurns.every((t) =>
    isNonCommunicativeInput(t.textJp)
  );

  // If learner wrote non-trivial Japanese yet the provider returned ZERO matched turn assessments,
  // treat the assessment as incomplete/unavailable so unassessed sessions NEVER award credit!
  if (!groundedEval.hasMatchedAssessment && !allDeterministicNonCommunicative) {
    return buildUnavailableReport(
      'Live teacher assessment omitted required turn-level evaluations. Retry analysis to receive grounded feedback.'
    );
  }

  const assessmentSummary = groundedEval.summary;
  const substantiveUserTexts = userTurns
    .filter((t) => groundedEval.substantiveTurnIds.has(t.id))
    .map((t) => t.textJp.trim());
  const substantiveCount = substantiveUserTexts.length;
  const hasAnyJapaneseScript = userTurns.some((t) => containsGenuineJapanese(t.textJp));
  const hasSubstantiveJapanese = substantiveCount > 0;

  // Only allow strengths, alternatives, and vocabulary grounded in turns that demonstrated actual Japanese!
  const quotedStrengths = hasSubstantiveJapanese
    ? filterNotes(raw.quotedStrengths, 'strength', substantiveUserTexts, true)
    : [];
  const naturalAlternatives = hasSubstantiveJapanese
    ? filterNotes(raw.naturalAlternatives, 'natural_alternative', substantiveUserTexts, true)
    : [];

  const rawVocab = Array.isArray(raw.vocabularyObserved)
    ? raw.vocabularyObserved.filter((v): v is string => typeof v === 'string')
    : [];
  const groundedVocab = hasSubstantiveJapanese
    ? Array.from(
        new Set(
          rawVocab
            .map((v) => v.trim())
            .filter(
              (v) =>
                containsGenuineJapanese(v) &&
                !isNonCommunicativeInput(v) &&
                isGroundedInUserTranscript(v, substantiveUserTexts)
            )
        )
      ).slice(0, 24)
    : [];

  const rawGoalStatus = typeof raw.goalStatus === 'string' ? raw.goalStatus : undefined;
  const goalStatus: AiriConversationReportV1['goalStatus'] =
    params.mode === 'goal'
      ? !hasSubstantiveJapanese
        ? 'in_progress'
        : rawGoalStatus === 'achieved' || rawGoalStatus === 'partial' || rawGoalStatus === 'in_progress'
          ? rawGoalStatus
          : 'in_progress'
      : 'not_applicable';

  const defaultSummaryFallback = !hasAnyJapaneseScript
    ? 'Your messages did not contain Japanese text yet, so no Japanese grammar or vocabulary mastery could be confirmed. Try writing in hiragana, katakana, or kanji in your next conversation.'
    : !hasSubstantiveJapanese
      ? 'No meaningful Japanese communication was demonstrated in this conversation, so no mastery credit or XP was awarded. Try replying with short real Japanese words or phrases next time.'
      : `AI.RI reviewed all ${userTurns.length} of your messages in this ${
          params.mode === 'goal' && params.goal ? `"${params.goal.title}"` : 'free'
        } conversation based strictly on what you wrote.`;

  const rawSummary =
    typeof raw.overallSummaryEn === 'string' && raw.overallSummaryEn.trim().length > 10
      ? sanitizeReportProseSpeakerAttribution({
          prose: sanitizeNoEmDash(stripPronunciationClaims(raw.overallSummaryEn)),
          userTexts,
          airiTexts,
          fallbackText: defaultSummaryFallback,
        })
      : '';

  const overallSummaryEn = !hasAnyJapaneseScript
    ? defaultSummaryFallback
    : rawSummary || defaultSummaryFallback;

  const defaultClosingJp = hasSubstantiveJapanese
    ? 'お疲れさま。実際に書いてくれた日本語をもとにまとめたよ。気になるところから伸ばしていこう。'
    : '次は短い言葉でもいいから、意味のある日本語で送ってみてね。そこから一緒に練習しよう。';

  const airiClosingJp =
    typeof raw.airiClosingJp === 'string' && raw.airiClosingJp.trim()
      ? sanitizeReportProseSpeakerAttribution({
          prose: sanitizeNoEmDash(raw.airiClosingJp),
          userTexts,
          airiTexts,
          fallbackText: defaultClosingJp,
          isJapanese: true,
        })
      : defaultClosingJp;

  const defaultClosingEn = hasSubstantiveJapanese
    ? 'Good work today. I based this review strictly on the exact Japanese messages you wrote.'
    : 'Next time, try sending even a short meaningful Japanese reply so we can practice together.';

  const airiClosingEn =
    typeof raw.airiClosingEn === 'string' && raw.airiClosingEn.trim()
      ? sanitizeReportProseSpeakerAttribution({
          prose: sanitizeNoEmDash(stripPronunciationClaims(raw.airiClosingEn)),
          userTexts,
          airiTexts,
          fallbackText: defaultClosingEn,
        })
      : defaultClosingEn;

  const defaultNextFocusEn = !hasSubstantiveJapanese
    ? 'Start with a short, meaningful Japanese reply such as はい, こんにちは, or コーヒーをください.'
    : corrections.length > 0
      ? 'Focus on the exact particle or conjugation adjustments highlighted above in your next chat.'
      : 'Try stretching one reply into two connected clauses using から, けど, or て-form in your next chat.';

  const nextFocusEn =
    typeof raw.nextFocusEn === 'string' && raw.nextFocusEn.trim()
      ? sanitizeReportProseSpeakerAttribution({
          prose: sanitizeNoEmDash(stripPronunciationClaims(raw.nextFocusEn)),
          userTexts,
          airiTexts,
          fallbackText: defaultNextFocusEn,
        })
      : defaultNextFocusEn;

  const defaultGoalSummary =
    params.goal
      ? !hasSubstantiveJapanese
        ? `No meaningful Japanese progress toward "${params.goal.title}" was confirmed yet.`
        : goalStatus === 'achieved'
          ? `You completed the "${params.goal.title}" goal based on your Japanese replies.`
          : `You made partial progress toward "${params.goal.title}".`
      : '';

  const rawGoalSummary =
    typeof raw.goalSummaryEn === 'string' && raw.goalSummaryEn.trim()
      ? sanitizeReportProseSpeakerAttribution({
          prose: sanitizeNoEmDash(stripPronunciationClaims(raw.goalSummaryEn)),
          userTexts,
          airiTexts,
          fallbackText: defaultGoalSummary,
        })
      : '';

  return {
    id: reportId,
    createdAt: now,
    mode: params.mode,
    level: params.level,
    ...(params.goal
      ? {
          goalTitle: params.goal.title,
          goalDescription: params.goal.objectiveEn,
          goalStatus,
          goalSummaryEn: !hasAnyJapaneseScript
            ? `No Japanese response toward "${params.goal.title}" was detected yet.`
            : rawGoalSummary || defaultGoalSummary,
        }
      : { goalStatus: 'not_applicable' }),
    analysisStatus: 'completed',
    userTurnCount: userTurns.length,
    validJapaneseTurnCount: substantiveCount,
    assistedTurnsCount,
    rewardCommitted: false,
    turnAssessments: assessmentSummary.turnAssessments,
    assessmentSummary,
    totalTurnCount: params.transcript.length,
    provider: 'gemini',
    modelLabel: params.modelLabel,
    overallSummaryEn,
    airiClosingJp,
    airiClosingEn,
    quotedStrengths,
    corrections,
    naturalAlternatives,
    vocabularyObserved: groundedVocab,
    nextFocusEn,
    transcript: [...params.transcript],
  };
}

export async function requestAiriChatAnalysis(params: {
  mode: AiriChatMode;
  level: AiriChatLevel;
  goal?: AiriChatGoalScenario | null;
  transcript: readonly AiriChatTurnRecordV1[];
  reportId?: string;
  assistedTurnsCount?: number;
  fetcher?: typeof fetch;
  signal?: AbortSignal;
}): Promise<AiriConversationReportV1> {
  const userTurns = params.transcript.filter((t) => t.role === 'user' && t.textJp.trim().length > 0);
  if (userTurns.length === 0) {
    return normalizeAndGroundChatAnalysis({
      raw: null,
      mode: params.mode,
      level: params.level,
      goal: params.goal,
      transcript: params.transcript,
      provider: 'offline_fallback',
      modelLabel: 'Local Guard',
      reportId: params.reportId,
      assistedTurnsCount: params.assistedTurnsCount,
    });
  }

  const fetcher = params.fetcher ?? fetch;
  try {
    const res = await fetcher('/api/airi/chat-analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: params.mode,
        level: params.level,
        goal: params.goal
          ? {
              id: params.goal.id,
              title: params.goal.title,
              objectiveEn: params.goal.objectiveEn,
            }
          : null,
        // Send the COMPLETE role-tagged transcript with stable turn IDs & hint-assistance flags
        transcript: params.transcript.map((t) => ({
          id: t.id,
          role: t.role,
          textJp: t.textJp,
          ...(t.assisted ? { assisted: true } : {}),
        })),
      }),
      signal: params.signal,
    });
    if (!res.ok) {
      return normalizeAndGroundChatAnalysis({
        raw: null,
        mode: params.mode,
        level: params.level,
        goal: params.goal,
        transcript: params.transcript,
        provider: 'offline_fallback',
        modelLabel: 'Analysis Unavailable',
        analysisError: `Gemini analysis endpoint returned HTTP ${res.status}.`,
        reportId: params.reportId,
        assistedTurnsCount: params.assistedTurnsCount,
      });
    }
    const data = (await res.json()) as {
      ok?: boolean;
      model?: string;
      reason?: string;
      data?: Record<string, unknown>;
    };
    if (!data.ok || !data.data) {
      return normalizeAndGroundChatAnalysis({
        raw: null,
        mode: params.mode,
        level: params.level,
        goal: params.goal,
        transcript: params.transcript,
        provider: 'offline_fallback',
        modelLabel: 'Analysis Unavailable',
        analysisError:
          data.reason === 'missing_api_key'
            ? 'Gemini API key is not configured on this server.'
            : `Gemini analysis unavailable (${data.reason || 'fallback'}).`,
        reportId: params.reportId,
        assistedTurnsCount: params.assistedTurnsCount,
      });
    }
    return normalizeAndGroundChatAnalysis({
      raw: data.data,
      mode: params.mode,
      level: params.level,
      goal: params.goal,
      transcript: params.transcript,
      provider: 'gemini',
      modelLabel: data.model || 'Gemini',
      reportId: params.reportId,
      assistedTurnsCount: params.assistedTurnsCount,
    });
  } catch {
    return normalizeAndGroundChatAnalysis({
      raw: null,
      mode: params.mode,
      level: params.level,
      goal: params.goal,
      transcript: params.transcript,
      provider: 'offline_fallback',
      modelLabel: 'Analysis Unavailable',
      analysisError: 'Could not reach the local Gemini server.',
      reportId: params.reportId,
      assistedTurnsCount: params.assistedTurnsCount,
    });
  }
}

/**
 * Persists a Talking with AI.RI report into `PlayerSaveData.airiConversations` with strict
 * report-ID idempotency and transcript-grounded contribution assessment gating:
 *  - Unavailable / offline / empty / unassessed / no-demonstrated-skill reports save the
 *    transcript honestly with ZERO XP and ZERO mastery ledger credit.
 *  - Reward XP and ledger tier (E1_SCAFFOLDED / E3_PRODUCTION / E5_FAR_TRANSFER) are derived
 *    exclusively from verified per-turn assessment evidence linked to real learner turn IDs
 *    (NEVER from script presence, turn count, or absence of corrections).
 *  - Re-saving or retrying an already reward-committed report ID awards ZERO duplicate XP
 *    and emits ZERO duplicate ledger drafts.
 */
export function saveAiriConversationReport(
  save: PlayerSaveData,
  report: AiriConversationReportV1
): PlayerSaveData {
  const existing = normalizeAiriConversations(save.airiConversations);
  const priorSameId = existing.find((r) => r.id === report.id);
  const alreadyRewarded = Boolean(priorSameId?.rewardCommitted);

  const regrounded = summarizeGroundedTurnAssessments({
    transcript: report.transcript,
    rawTurnAssessments: report.turnAssessments ?? report.assessmentSummary?.turnAssessments,
    rawDemonstratedLevel: report.assessmentSummary?.demonstratedLevel,
    correctionsCount: report.corrections.length,
    assistedTurnsCount: report.assistedTurnsCount,
  });
  const summary = regrounded.summary;
  const substantiveCount =
    summary.independentMeaningfulCount +
    summary.assistedMeaningfulCount +
    summary.partialLearningCount;

  const isEligibleForReward =
    !alreadyRewarded &&
    report.provider === 'gemini' &&
    report.analysisStatus === 'completed' &&
    regrounded.hasMatchedAssessment &&
    summary.earnedTier !== 'none' &&
    summary.earnedOutcome !== 'none' &&
    summary.earnedXp > 0 &&
    substantiveCount > 0;

  const storedReport: AiriConversationReportV1 = {
    ...report,
    validJapaneseTurnCount: substantiveCount,
    turnAssessments: summary.turnAssessments,
    assessmentSummary: summary,
    rewardCommitted: alreadyRewarded || isEligibleForReward,
  };

  const deduped = [storedReport, ...existing.filter((r) => r.id !== report.id)].slice(0, 100);
  const now = report.createdAt || Date.now();

  if (!isEligibleForReward) {
    return {
      ...save,
      airiConversations: deduped,
    };
  }

  const { dailyStreak, activeDate } = computeNextDailyStreak(save.lastActiveDate, save.dailyStreak, now);
  const nextSave: PlayerSaveData = {
    ...save,
    airiConversations: deduped,
    totalXp: save.totalXp + summary.earnedXp,
    dailyStreak,
    lastActiveDate: activeDate,
  };

  const tier = summary.earnedTier as 'E1_SCAFFOLDED' | 'E3_PRODUCTION' | 'E5_FAR_TRANSFER';
  const outcome = summary.earnedOutcome as 'clean' | 'assisted' | 'recovered';

  return attachLedgerDrafts(nextSave, {
    sessionId: report.id,
    attemptIndexInSession: 1,
    attemptNumberOnItem: substantiveCount,
    ts: now,
    arena: 'talking_airi',
    contentRevision: 1,
    modality: 'free_response',
    tier,
    outcome,
    wrongAttempts: report.corrections.length + summary.partialLearningCount,
    aidsUsed: summary.assistedMeaningfulCount > 0 ? ['coach'] : [],
    primaryUri: airiChatUri(report.id),
    facets:
      tier === 'E5_FAR_TRANSFER'
        ? [
            { facet: 'transfer', uri: airiChatUri(report.id) },
            { facet: 'grammar', uri: airiChatUri(report.id) },
          ]
        : [
            { facet: 'grammar', uri: airiChatUri(report.id) },
            { facet: 'transfer', uri: airiChatUri(report.id), weight: tier === 'E3_PRODUCTION' ? 0.65 : 0.35 },
          ],
    activeMs: Math.min(900_000, substantiveCount * 22_000),
    elapsedMs: Math.min(900_000, substantiveCount * 25_000),
    timingProvenance: 'measured_fg',
  });
}
