/**
 * Project Ai.ri — Mood-Synced Voice Director & Same-Character VOICEVOX Emotion Router.
 *
 * Maps every one of Ai.ri's 19 expressions (`AiriMoodId`), shop hint purchases,
 * and English/Hiragana choice selections onto semantic voice emotions:
 *   - 'normal'  -> e.g. ナースロボ＿タイプＴ (ノーマル) — DEFAULT for natural speech, hints & calm misses
 *   - 'happy'   -> e.g. ナースロボ＿タイプＴ (楽々) — correct answers, locks, praise, sparkle surges
 *   - 'alert'   -> e.g. ナースロボ＿タイプＴ (恐怖) — high-stakes alerts, final losses, Crucible warnings
 *   - 'whisper' -> e.g. ナースロボ＿タイプＴ (内緒話) — ONLY rare quiet/late-night/intimate moments (NEVER default!)
 *
 * Strictly stays inside the user's currently chosen VOICEVOX character bank so Ai.ri
 * shifts emotional delivery naturally without ever changing into another character!
 */

import { ALL_KANJI } from '../data/kanjiCatalog';
import { getUnifiedReadings } from '../data/sentenceEngine';
import type { AiriMoodId, KanjiEntry } from '../types/kanji';
import { cleanReading, katakanaToHiragana } from '../utils/japanese';
import type { AiriShopActionId } from './airi/airiTacticalEconomy';
import type { VoicevoxSpeakerOption } from './jpVoiceCatalog';

export type AiriVoiceEmotion = 'normal' | 'happy' | 'alert' | 'whisper';

export interface AiriMoodVoiceProfile {
  emotion: AiriVoiceEmotion;
  styleLabelJp: string;
  poseLines: readonly string[];
}

export const AIRI_AUTO_VOICE_STORAGE_KEY = 'kurogane_airi_auto_voice_v1';
export const AIRI_AUTO_VOICE_CHANGE_EVENT = 'kurogane-airi-auto-voice-change';

export function loadAiriAutoVoiceEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(AIRI_AUTO_VOICE_STORAGE_KEY);
    if (raw === '0' || raw === 'false') return false;
  } catch {
    // Ignore storage errors
  }
  return true;
}

export function saveAiriAutoVoiceEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AIRI_AUTO_VOICE_STORAGE_KEY, enabled ? '1' : '0');
    window.dispatchEvent(
      new CustomEvent<boolean>(AIRI_AUTO_VOICE_CHANGE_EVENT, { detail: enabled })
    );
  } catch {
    // Ignore storage errors
  }
}

/**
 * Style matching priority patterns within the SAME VOICEVOX character bank.
 * Tuned for ナースロボ＿タイプＴ (ノーマル / 楽々 / 恐怖 / 内緒話),
 * 猫使ビィ (ノーマル / おちつき / 人見知り / つよつよ), 四国めたん, ずんだもん, 中国うさぎ, etc.
 */
const EMOTION_STYLE_PATTERNS: Record<AiriVoiceEmotion, RegExp[]> = {
  normal: [/ノーマル|普通|ふつう/i, /おちつき|落ち着き/i],
  happy: [
    /楽々|らくらく/i,
    /あまあま|よろこび|喜び|たのしい|楽しい|にっこり|ルンルン|うれし/i,
    /ノーマル|普通|ふつう/i,
  ],
  alert: [
    /恐怖|きょうふ/i,
    /焦り|あせり|怒り|いかり|つんつん|つよつよ/i,
    /悲しみ|かなしみ|ヘロヘロ|人見知り/i,
    /ノーマル|普通|ふつう/i,
  ],
  whisper: [
    /内緒話|ないしょばなし/i,
    /ささやき|ヒソヒソ|ひそひそ|ボソボソ/i,
    /やさしい|おちつき|落ち着き|人見知り/i,
    /ノーマル|普通|ふつう/i,
  ],
};

/**
 * Given all installed VOICEVOX speakers and the user's selected base speaker ID,
 * resolves the exact style ID belonging to the SAME character that best matches `emotion`.
 */
export function resolveVoicevoxStyleForEmotion(
  speakers: readonly VoicevoxSpeakerOption[],
  baseSpeakerId: number | null,
  emotion: AiriVoiceEmotion = 'normal'
): VoicevoxSpeakerOption | null {
  if (!speakers || speakers.length === 0) return null;
  const base =
    (baseSpeakerId !== null ? speakers.find((s) => s.id === baseSpeakerId) : null) ??
    speakers[0];
  if (!base) return null;

  const sameCharacterStyles = speakers.filter(
    (s) => s.characterName === base.characterName
  );
  if (sameCharacterStyles.length <= 1) {
    return base;
  }

  const patterns = EMOTION_STYLE_PATTERNS[emotion] ?? EMOTION_STYLE_PATTERNS.normal;
  for (const re of patterns) {
    const found = sameCharacterStyles.find((s) => re.test(s.styleName));
    if (found) return found;
  }
  return base;
}

/**
 * Complete 19-expression voice mood & signature dialogue matrix for Ai.ri Shirokami.
 * Defaults cleanly to `normal` (ノーマル) for calm observations/hints, `happy` (楽々) for wins/praise,
 * `alert` (恐怖) for high-stakes warnings, and reserves `whisper` (内緒話) strictly for rare quiet moments!
 */
export const AIRI_MOOD_VOICE_MAP: Record<AiriMoodId, AiriMoodVoiceProfile> = {
  idle_deadpan: {
    emotion: 'normal',
    styleLabelJp: 'ノーマル',
    poseLines: ['見てるよ。準備ができたら、どうぞ。', '異常なし。静かに待機してる。'],
  },
  neural_sync: {
    emotion: 'normal',
    styleLabelJp: 'ノーマル',
    poseLines: ['少し待って。深く解析してるよ。', '思考同期中。すぐに整理するね。'],
  },
  thinking_scan: {
    emotion: 'normal',
    styleLabelJp: 'ノーマル',
    poseLines: ['構造を確認中。焦らなくていいよ。', '盤面をスキャンしてる。落ち着いて。'],
  },
  aura_focus: {
    emotion: 'normal',
    styleLabelJp: 'ノーマル',
    poseLines: ['本質、よく見て。形が浮かんでくる。', '静かに集中して。光が定まるよ。'],
  },
  explain_holo: {
    emotion: 'normal',
    styleLabelJp: 'ノーマル',
    poseLines: ['ここを辿れば見えるはずだよ。', 'ヒントを展開するね。よく見て。'],
  },
  shared_memory: {
    emotion: 'whisper',
    styleLabelJp: '内緒話',
    poseLines: ['覚えてる？前の記録と繋がってるよ。', 'あの時の記憶、ちゃんと残ってる。'],
  },
  noise_dismiss: {
    emotion: 'normal',
    styleLabelJp: 'ノーマル',
    poseLines: ['ノイズは片付けたよ。残りに集中して。', '不要な選択肢は排除済みです。'],
  },
  crucible_stance: {
    emotion: 'alert',
    styleLabelJp: '警戒・緊張',
    poseLines: ['本気で行くよ。油断しないで。', '試練態勢。一打ずつ確実に。'],
  },
  deadpan_tease: {
    emotion: 'normal',
    styleLabelJp: 'ノーマル',
    poseLines: ['今の、わざとですか？急ぎすぎですよ。', '指が滑っただけですよね？'],
  },
  quiet_sigh: {
    emotion: 'normal',
    styleLabelJp: 'ノーマル',
    poseLines: ['はぁ。仕方ないですね、もう一度確認します。', '少し落ち着いて。次は外さないで。'],
  },
  flustered_sweat: {
    emotion: 'alert',
    styleLabelJp: '恐怖・焦り',
    poseLines: ['っ、予想外ですね。すぐ立て直します。', '待って、そこは危ないです。'],
  },
  tactical_alert: {
    emotion: 'alert',
    styleLabelJp: '恐怖・警告',
    poseLines: ['視覚的トラップを確認。気をつけて。', '焦点を修正して。引っかからないで。'],
  },
  solemn_vow: {
    emotion: 'whisper',
    styleLabelJp: '内緒話',
    poseLines: ['大丈夫。記録は、私が守るから。', '迷わなくていい。ここにあるよ。'],
  },
  curious_tilt: {
    emotion: 'normal',
    styleLabelJp: 'ノーマル',
    poseLines: ['こっち。よく見ると、少し違うよ。', 'ねえ、この形、見覚えない？'],
  },
  quiet_approve: {
    emotion: 'happy',
    styleLabelJp: '楽々',
    poseLines: ['計算通り。悪くないね。', '確認済み。ちゃんと覚えてたんだね。'],
  },
  reluctant_praise: {
    emotion: 'happy',
    styleLabelJp: '楽々',
    poseLines: ['ちょっとだけ、見直しました。', '悪くないですよ。素直に認めます。'],
  },
  sparkle_surge: {
    emotion: 'happy',
    styleLabelJp: '楽々',
    poseLines: ['きれい。ちゃんと見抜いたね。', 'すごいよ。今の記憶、消えないね。'],
  },
  gentle_care: {
    emotion: 'normal',
    styleLabelJp: 'ノーマル',
    poseLines: ['無理しないで。深呼吸して、次いこう。', '焦らなくていいよ。ちゃんと見てるから。'],
  },
  midnight_coffee: {
    emotion: 'whisper',
    styleLabelJp: '内緒話',
    poseLines: ['まだ起きてるの？少し休んでもいいのに。', '深夜だね。お水飲んで、無理しないで。'],
  },
};

export function getAiriMoodVoiceEmotion(mood: AiriMoodId | undefined): AiriVoiceEmotion {
  if (!mood) return 'normal';
  return AIRI_MOOD_VOICE_MAP[mood]?.emotion ?? 'normal';
}

export function pickAiriPoseVoiceLine(
  mood: AiriMoodId,
  seed = 0
): { text: string; emotion: AiriVoiceEmotion } {
  const profile = AIRI_MOOD_VOICE_MAP[mood] ?? AIRI_MOOD_VOICE_MAP.idle_deadpan;
  const idx = Math.abs(seed) % profile.poseLines.length;
  return {
    text: profile.poseLines[idx],
    emotion: profile.emotion,
  };
}

/**
 * Short, living anime kuudere one-liners spoken in Ai.ri's crisp NORMAL voice when buying hints.
 * Never defaults to ASMR whisper and never reads out the long English hint paragraph!
 */
const SHOP_BUY_VOICE_LINES: Record<
  AiriShopActionId,
  { emotion: AiriVoiceEmotion; lines: readonly string[] }
> = {
  sense_map: {
    emotion: 'normal',
    lines: [
      '構造を確認するね。よく見て。',
      '意味の輪郭、整理しておいたよ。',
      'ここから絞れるはず。落ち着いて見て。',
    ],
  },
  scene_clue: {
    emotion: 'normal',
    lines: [
      '映像を思い浮かべてみて。',
      'ヒント、渡すね。よく見て。',
      '形と場面、繋げてみて。',
    ],
  },
  word_sound: {
    emotion: 'normal',
    lines: [
      '言葉の記憶で繋ぐよ。',
      '聞いたことある音、思い出して。',
      '言葉の中なら、きっと分かるよ。',
    ],
  },
  rule_out: {
    emotion: 'normal',
    lines: [
      '邪魔なノイズは消しておくね。',
      '外れは片付けたよ。残りに集中して。',
      'トラップは排除済みです。',
    ],
  },
  deep_gemini: {
    emotion: 'normal',
    lines: [
      '少し待って。深く読んでみるね。',
      'とっておきのヒント、整理するよ。',
      '深く解析するね。すぐ戻るから。',
    ],
  },
};

export function pickAiriShopBuyVoiceLine(
  actionId: AiriShopActionId,
  seed = 0
): { text: string; emotion: AiriVoiceEmotion } {
  const bucket = SHOP_BUY_VOICE_LINES[actionId] ?? SHOP_BUY_VOICE_LINES.sense_map;
  return {
    text: bucket.lines[Math.abs(seed) % bucket.lines.length],
    emotion: bucket.emotion,
  };
}

// Lazy reverse lookup index from lowercase English meaning -> owner KanjiEntry
// so clicking ANY English choice tile ("five", "sea", "friend") speaks its REAL Japanese reading (ご, うみ, とも)!
let englishMeaningToKanjiIndex: Map<string, KanjiEntry> | null = null;

function getEnglishMeaningIndex(): Map<string, KanjiEntry> {
  if (englishMeaningToKanjiIndex) return englishMeaningToKanjiIndex;
  const map = new Map<string, KanjiEntry>();
  // Pass 1: exact primary meaning wins priority (e.g. "five" -> 五, "sea" -> 海, "water" -> 水)
  for (const k of ALL_KANJI) {
    const primary = k.meaning.toLowerCase().trim();
    if (primary && !map.has(primary)) {
      map.set(primary, k);
    }
  }
  // Pass 2: secondary meanings / slash parts fill remaining slots
  for (const k of ALL_KANJI) {
    for (const m of k.allMeanings) {
      const full = m.toLowerCase().trim();
      if (full && !map.has(full)) {
        map.set(full, k);
      }
      for (const seg of full.split(/\s*\/\s*/)) {
        const s = seg.trim();
        if (s && !map.has(s)) {
          map.set(s, k);
        }
      }
    }
  }
  englishMeaningToKanjiIndex = map;
  return map;
}

/**
 * Picks the clearest everyday spoken Japanese reading for a kanji (e.g. 五 -> ご, 海 -> うみ, 先 -> さき).
 * Prefers natural standalone readings without awkward trailing punctuation.
 */
export function getPrimarySpokenJapaneseReading(kanji: KanjiEntry): string {
  // Numbers & ultra-common on'yomi counters sound most natural in their iconic everyday reading
  const ICONIC_READING_OVERRIDES: Record<string, string> = {
    一: 'いち',
    二: 'に',
    三: 'さん',
    四: 'よん',
    五: 'ご',
    六: 'ろく',
    七: 'なな',
    八: 'はち',
    九: 'きゅう',
    十: 'じゅう',
    百: 'ひゃく',
    千: 'せん',
    万: 'まん',
    円: 'えん',
    先: 'さき',
    世: 'せかい',
    友: 'とも',
    海: 'うみ',
    水: 'みず',
    火: 'ひ',
    木: 'き',
    金: 'きん',
    土: 'つち',
    日: 'ひ',
    月: 'つき',
    山: 'やま',
    川: 'かわ',
  };
  if (ICONIC_READING_OVERRIDES[kanji.char]) {
    return ICONIC_READING_OVERRIDES[kanji.char];
  }

  const unified = getUnifiedReadings(kanji, 2);
  if (unified[0]) {
    return katakanaToHiragana(cleanReading(unified[0]));
  }
  const fallbackRaw = kanji.kun[0] || kanji.on[0] || kanji.examples[0]?.reading || kanji.char;
  return katakanaToHiragana(cleanReading(fallbackRaw));
}

/**
 * Resolves the authentic Japanese spoken word/reading for ANY clicked board choice!
 * - Hiragana/Japanese choice -> returns the exact Japanese choice (e.g. "うみ", "じ").
 * - Correct English choice -> returns the target kanji's real Japanese reading (e.g. 五/"five" -> "ご").
 * - Wrong English choice -> looks up the distractor's owner kanji & returns ITS Japanese reading (e.g. "sea" -> "うみ").
 * Never falls back to awkward English katakana ("five" -> ファイブ)!
 */
export function resolveSpokenJapaneseForChoice(params: {
  choice: string;
  currentKanji: KanjiEntry;
  isCorrect: boolean;
}): string | null {
  const raw = params.choice.trim();
  if (!raw) return null;

  // Already Japanese (Hiragana / Katakana / Kanji) -> speak it directly!
  if (/[\u3040-\u30ff\u4e00-\u9faf]/.test(raw)) {
    return raw;
  }

  // Correct English choice -> speak the target kanji's natural Japanese reading!
  if (params.isCorrect) {
    return getPrimarySpokenJapaneseReading(params.currentKanji);
  }

  // Wrong English choice -> find the owner kanji of that distractor and speak ITS Japanese reading!
  const idx = getEnglishMeaningIndex();
  const lower = raw.toLowerCase();
  const primaryPart = lower.split(/\s*\/\s*/)[0]?.trim() || lower;
  const owner = idx.get(lower) ?? idx.get(primaryPart);
  if (owner && owner.char !== params.currentKanji.char) {
    return getPrimarySpokenJapaneseReading(owner);
  }

  // No Japanese owner match -> omit English rather than reading English awkwardly in Japanese TTS
  return null;
}

/**
 * Builds a living, authentic Japanese anime voice line in Ai.ri's deadpan kuudere personality
 * whenever the user clicks a choice tile (English or Hiragana, right, partial, or wrong!).
 * Always speaks the REAL Japanese reading (e.g. ご, うみ, さき, せかい) — never clunky English!
 */
export function buildAiriChoiceSpokenLine(params: {
  choice: string;
  currentKanji?: KanjiEntry;
  outcome: 'correct' | 'partial' | 'wrong';
  wasFastSlip?: boolean;
  isFinalLoss?: boolean;
  nextCombo?: number;
  isComeback?: boolean;
  seed?: number;
}): { text: string; emotion: AiriVoiceEmotion } {
  const seed = Math.abs(params.seed ?? 0);
  const isCorrect = params.outcome === 'correct' || params.outcome === 'partial';
  const jpWord = params.currentKanji
    ? resolveSpokenJapaneseForChoice({
        choice: params.choice,
        currentKanji: params.currentKanji,
        isCorrect,
      })
    : /[\u3040-\u30ff\u4e00-\u9faf]/.test(params.choice)
      ? params.choice.trim()
      : null;

  if (params.outcome === 'correct') {
    const combo = params.nextCombo ?? 0;
    const prefix = jpWord ? `${jpWord}。` : '';

    // Milestone streaks get dedicated celebratory kuudere lines in 楽々 (happy)!
    if (combo >= 8 && combo % 2 === 0) {
      return {
        text: `${prefix}${combo}連続。すごいよ、止まらないね。`,
        emotion: 'happy',
      };
    }
    if (combo === 5) {
      return {
        text: `${prefix}5連続。ちょっとだけ、見直しました。`,
        emotion: 'happy',
      };
    }
    if (combo === 3) {
      return {
        text: `${prefix}3連続だね。悪くないよ。`,
        emotion: 'happy',
      };
    }
    if (params.isComeback) {
      return {
        text: `${prefix}よし、綺麗に立て直したね。`,
        emotion: 'happy',
      };
    }

    const templates = jpWord
      ? [
          `${jpWord}。そう、確認済み。`,
          `${jpWord}。いいね、ちゃんと覚えてたね。`,
          `${jpWord}。見抜いたね、計算通り。`,
          `${jpWord}。うん、悪くないよ。`,
          `${jpWord}。そう、ちょっとだけ見直しました。`,
        ]
      : ['そう、確認済み。', 'いいね、見抜いたね。', '計算通り。悪くないよ。'];
    return {
      text: templates[seed % templates.length],
      emotion: 'happy',
    };
  }

  if (params.outcome === 'partial') {
    const templates = jpWord
      ? [
          `${jpWord}。そう、合ってるよ。あと少し。`,
          `${jpWord}。確認済み。次も落ち着いて。`,
          `${jpWord}。いいね、残りも見て。`,
        ]
      : ['そう、合ってるよ。あと少し。', '確認済み。次も落ち着いて。'];
    return {
      text: templates[seed % templates.length],
      emotion: 'happy',
    };
  }

  if (params.wasFastSlip) {
    const slipLines = jpWord
      ? [
          `${jpWord}？ん、急ぎすぎですよ。もう一回。`,
          `${jpWord}？指が滑っただけですよね？落ち着いて。`,
        ]
      : ['ん、急ぎすぎですよ。もう一回。', '指が滑っただけですよね？落ち着いて。'];
    return {
      text: slipLines[seed % slipLines.length],
      emotion: 'normal',
    };
  }

  if (params.isFinalLoss) {
    const lossLines = jpWord
      ? [
          `${jpWord}？ん、そっちじゃない。ここで覚え直そう。`,
          `${jpWord}？違うよ。次は逃さないからね。`,
        ]
      : ['ん、違うよ。ここで覚え直そう。', '残念。次は逃さないからね。'];
    return {
      text: lossLines[seed % lossLines.length],
      emotion: 'alert',
    };
  }

  // Normal miss: calm deadpan kuudere correction in NORMAL voice (never ASMR whisper, never panicked!)
  const wrongLines = jpWord
    ? [
        `${jpWord}？ん、違うよ。もう一回見て。`,
        `${jpWord}？そっちじゃないよ。落ち着いて。`,
        `${jpWord}？ううん、外れ。焦らなくていいよ。`,
        `${jpWord}？じゃないよ。よく見て、もう一度。`,
      ]
    : [
        'ん、そっちじゃないよ。もう一回見て。',
        'ううん、違うよ。落ち着いて。',
        '外れだね。焦らなくていいよ。',
      ];
  return {
    text: wrongLines[seed % wrongLines.length],
    emotion: 'normal',
  };
}

/**
 * Cleans any short Japanese lead (`jpLead`) by stripping decorative brackets/ellipses
 * so VOICEVOX and Neural TTS read it smoothly with natural anime pauses.
 */
export function sanitizeJpLeadForSpeech(jpLead: string): string {
  return jpLead
    .replace(/[「」『』]/g, '')
    .replace(/…+/g, '、')
    .replace(/\.{2,}/g, '、')
    .replace(/^、+/, '')
    .trim();
}

/**
 * End-of-Round / Session Summary voice debrief spoken by Ai.ri when a run finishes!
 */
export function buildAiriRoundCompleteSpokenLine(params: {
  grade: string;
  lostCount: number;
  totalCards: number;
  survivalMode?: boolean;
  survivalCleared?: boolean;
  isLateNight?: boolean;
}): { text: string; emotion: AiriVoiceEmotion } {
  if (params.survivalMode) {
    if (params.survivalCleared) {
      return {
        text: '試練突破、おめでとう。ちゃんと最後まで見届けたよ。',
        emotion: 'happy',
      };
    }
    return {
      text: '試練はここまで。悔しいけど、記録は残したよ。次で取り返そう。',
      emotion: 'alert',
    };
  }

  if (params.isLateNight) {
    return {
      text: 'お疲れ様。遅くまで頑張ったね。記録は私が守るから、少し休んで。',
      emotion: 'whisper',
    };
  }

  const g = params.grade.toUpperCase();
  if (g === 'S' || (params.lostCount === 0 && params.totalCards >= 5 && g === 'A')) {
    return {
      text: 'お疲れ様。記録完了、完璧だったね。ちょっと見直しました。',
      emotion: 'happy',
    };
  }
  if (g === 'A') {
    return {
      text: 'お疲れ様。悪くない結果だよ。次もこの調子でいこう。',
      emotion: 'happy',
    };
  }
  if (g === 'B') {
    return {
      text: 'お疲れ様。記録は保存したよ。少しずつ定着してるね。',
      emotion: 'normal',
    };
  }
  return {
    text: 'お疲れ様。外した漢字は記録しておいたよ。次で取り返そうね。',
    emotion: 'normal',
  };
}

/**
 * Spoken reveal when the user clicks Give Up / I Don't Know (teaches the real JP reading gently!).
 */
export function buildAiriGiveUpSpokenLine(
  kanji: KanjiEntry,
  seed = 0
): { text: string; emotion: AiriVoiceEmotion } {
  const jpWord = getPrimarySpokenJapaneseReading(kanji);
  const lines = [
    `${jpWord}、だよ。ここで覚えていこう。`,
    `答えは、${jpWord}。記録したから、次は大丈夫。`,
    `${jpWord}、だね。ゆっくり定着させよう。`,
  ];
  return {
    text: lines[Math.abs(seed) % lines.length],
    emotion: 'normal',
  };
}

/**
 * Spoken celebration when the user locks a reading/word in the Golden Active Recall Forge!
 */
export function buildAiriForgeSpokenLine(
  spokenKanaOrWord: string,
  seed = 0
): { text: string; emotion: AiriVoiceEmotion } {
  const clean = spokenKanaOrWord.trim();
  const hasJp = /[\u3040-\u30ff\u4e00-\u9faf]/.test(clean);
  const prefix = hasJp ? `${clean}。` : '';
  const lines = [
    `${prefix}よく覚えてたね。`,
    `${prefix}完璧。ちゃんと定着してるよ。`,
    `${prefix}いいね、そのまま記憶に刻んで。`,
  ];
  return {
    text: lines[Math.abs(seed) % lines.length],
    emotion: 'happy',
  };
}

/**
 * Spoken check-in for notable new-card moments (final card, leech rematch, or shared-cast memory).
 * Returns null on ordinary cards so card flips stay crisp and never spammy.
 */
export function buildAiriSpecialCardOpenVoiceLine(params: {
  isFinalCard: boolean;
  isLeech: boolean;
  hasSharedCast: boolean;
}): { text: string; emotion: AiriVoiceEmotion } | null {
  if (params.isFinalCard) {
    return {
      text: '最後の問題だよ。落ち着いていこう。',
      emotion: 'normal',
    };
  }
  if (params.isLeech) {
    return {
      text: 'また会ったね。今度は逃さないよ。',
      emotion: 'normal',
    };
  }
  if (params.hasSharedCast) {
    return {
      text: 'これ、前の記憶と繋がってるよ。',
      emotion: 'normal',
    };
  }
  return null;
}
