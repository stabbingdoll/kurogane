/**
 * Project AI.RI — Mood-Synced Voice Director & Same-Character VOICEVOX Emotion Router.
 *
 * Maps every one of AI.RI's 19 expressions (`AiriMoodId`), shop hint purchases,
 * and English/Hiragana choice selections onto semantic voice emotions:
 *   - 'normal'  -> e.g. ナースロボ＿タイプＴ (ノーマル) — DEFAULT for natural speech, hints & calm misses
 *   - 'happy'   -> e.g. ナースロボ＿タイプＴ (楽々) — correct answers, locks, praise, sparkle surges
 *   - 'alert'   -> e.g. ナースロボ＿タイプＴ (恐怖) — high-stakes alerts, final losses, Crucible warnings
 *   - 'whisper' -> e.g. ナースロボ＿タイプＴ (内緒話) — ONLY rare quiet/late-night/intimate moments (NEVER default!)
 *
 * Strictly stays inside the user's currently chosen VOICEVOX character bank so AI.RI
 * shifts emotional delivery naturally without ever changing into another character!
 */

import { ALL_KANJI } from '../data/kanjiCatalog';
import { getUnifiedReadings } from '../data/sentenceEngine';
import type { AiriMoodId, KanjiEntry } from '../types/kanji';
import { cleanReading, katakanaToHiragana } from '../utils/japanese';
import type { AiriShopActionId } from './airi/airiTacticalEconomy';
import type { VoicevoxSpeakerOption } from './jpVoiceCatalog';
import {
  type BuiltinVoiSonaPresetId,
  DEFAULT_VOISONA_MOOD_ROUTING,
  sanitizeTextForVoiSonaTalk,
} from './voisonaPresets';
import {
  AIRI_HINT_DEEP_LOADING_LINES,
  AIRI_HINT_RULE_OUT_LINES,
  AIRI_HINT_SCENE_LINES,
  AIRI_HINT_SENSE_LINES,
  AIRI_HINT_WORD_LINES,
  pickFreshAiriVoiceLine,
} from './airiLivingVoices';

export type AiriVoiceEmotion = 'normal' | 'happy' | 'alert' | 'whisper';

export interface AiriMoodVoiceProfile {
  emotion: AiriVoiceEmotion;
  voisonaPresetId: BuiltinVoiSonaPresetId;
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
 * Complete 19-expression voice mood & signature dialogue matrix for AI.RI Shirokami.
 * Defaults cleanly to `normal` / `default_deadpan` for calm observations/hints,
 * splits `calm_correct` vs `rare_praise`, `calm_miss` vs `deadpan_tease` vs `crucible_alert`,
 * `gentle_care`, and reserves `late_night_whisper` strictly for rare quiet/late-night moments!
 * Every line uses clean VoiSona Talk Japanese prosody (`、` pauses, `。`/`？` endings, zero spaces).
 */
export const AIRI_MOOD_VOICE_MAP: Record<AiriMoodId, AiriMoodVoiceProfile> = {
  idle_deadpan: {
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
    styleLabelJp: 'ノーマル',
    poseLines: [
      '準備はできた。次へ。',
      '見てるよ。どうぞ。',
      '異常なし。待機中。',
      '観測窓、開いてる。',
      '……退屈じゃない。',
      'ノイズゼロ。始めろ。',
      'いつでもいいよ。',
    ],
  },
  neural_sync: {
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
    styleLabelJp: 'ノーマル',
    poseLines: [
      '待って。解析中。',
      '思考同期中。',
      '記憶、辿ってる。',
      '照合中。少し待て。',
      '接続安定。拾うよ。',
      '深く読んでる。',
    ],
  },
  thinking_scan: {
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
    styleLabelJp: 'ノーマル',
    poseLines: [
      '構造確認中。',
      '盤面スキャン中。',
      '似た字があるな。',
      '視線、見てるよ。',
      '癖、見抜くよ。',
      '落ち着いて見ろ。',
    ],
  },
  aura_focus: {
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
    styleLabelJp: 'ノーマル',
    poseLines: [
      '本質を見ろ。',
      '集中しろ。',
      '光が定まるよ。',
      '雑音、消せ。',
      '一点に集めろ。',
      '形が浮くよ。',
    ],
  },
  explain_holo: {
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
    styleLabelJp: 'ノーマル',
    poseLines: [
      'ここを辿れ。',
      'ヒント展開。',
      '分解すれば見える。',
      '絵で捉えろ。',
      '筋道、置いたよ。',
      'よく見て。',
    ],
  },
  shared_memory: {
    emotion: 'whisper',
    voisonaPresetId: 'late_night_whisper',
    styleLabelJp: '内緒話',
    poseLines: [
      '覚えてる？',
      '前の記録だ。',
      'ちゃんと残ってる。',
      '繋がってるよ。',
      '違う顔してるね。',
      '底に残ってるよ。',
    ],
  },
  noise_dismiss: {
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
    styleLabelJp: 'ノーマル',
    poseLines: [
      'ノイズ排除済み。',
      '邪魔は消した。',
      '残りだけ見ろ。',
      '雑音カット完了。',
      '見やすくなった？',
      '純粋な整理だ。',
    ],
  },
  crucible_stance: {
    emotion: 'alert',
    voisonaPresetId: 'crucible_alert',
    styleLabelJp: '警戒・緊張',
    poseLines: [
      '警告！容赦しない。',
      '本気で行く。',
      '油断するな。',
      '言い訳禁止。',
      '迷うな。斬れ。',
      '手は抜かない。',
      '警告！証明しろ。',
    ],
  },
  deadpan_tease: {
    emotion: 'normal',
    voisonaPresetId: 'deadpan_tease',
    styleLabelJp: '真顔からかい',
    poseLines: [
      '今の、わざと？',
      '指が滑った？',
      '面白いね、記録する。',
      '自信満々だったのに？',
      '急ぎすぎですよ。',
      '画面は逃げないよ。',
      '……へえ、そう来る？',
    ],
  },
  quiet_sigh: {
    emotion: 'normal',
    voisonaPresetId: 'calm_miss',
    styleLabelJp: '静かな修正',
    poseLines: [
      '不正解。次。',
      'ん、違う。',
      '惜しい。戻せ。',
      'ズレたな。直せ。',
      '問題ない、もう一回。',
      '切り替えて。',
      '見直せ。',
    ],
  },
  flustered_sweat: {
    emotion: 'alert',
    voisonaPresetId: 'crucible_alert',
    styleLabelJp: '恐怖・焦り',
    poseLines: [
      'っ、予想外。',
      '警告！危ない。',
      '流れが荒れた。戻せ。',
      '計算外だ。立て直す。',
      '止まれ。深呼吸。',
      '警告！視界、整えろ。',
    ],
  },
  tactical_alert: {
    emotion: 'alert',
    voisonaPresetId: 'crucible_alert',
    styleLabelJp: '恐怖・警告',
    poseLines: [
      '警告！罠あり。',
      '焦点修正。',
      '引っかかるな。',
      '似た形だ。見ろ。',
      '警告！勢いで押すな。',
      '油断検出。読み直せ。',
    ],
  },
  solemn_vow: {
    emotion: 'whisper',
    voisonaPresetId: 'late_night_whisper',
    styleLabelJp: '内緒話',
    poseLines: [
      '記録は私が守る。',
      '大丈夫。ここにある。',
      '消えないよ。',
      '迷わなくていい。',
      '一緒に直そう。',
      '……安心して。',
    ],
  },
  curious_tilt: {
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
    styleLabelJp: 'ノーマル',
    poseLines: [
      'こっち、違うよ。',
      '見覚えない？',
      '……不思議だね。',
      'どうしてそっち？',
      '共通点、見えた？',
      'よく見てごらん。',
    ],
  },
  quiet_approve: {
    emotion: 'happy',
    voisonaPresetId: 'calm_correct',
    styleLabelJp: '確認・正解',
    poseLines: [
      '正解。次。',
      '計算通り。',
      '確認済み。',
      '迷いなし。',
      '誤差ゼロ。',
      '悪くないね。',
      '鋭い。次。',
    ],
  },
  reluctant_praise: {
    emotion: 'happy',
    voisonaPresetId: 'rare_praise',
    styleLabelJp: '希少な称賛',
    poseLines: [
      '見事。少し嬉しい。',
      '……見直した。',
      '素直に認める。',
      'お世辞じゃない。',
      '特等席に残すよ。',
      '……悔しいほど完璧。',
      'よくやったな。',
    ],
  },
  sparkle_surge: {
    emotion: 'happy',
    voisonaPresetId: 'rare_praise',
    styleLabelJp: '希少な称賛',
    poseLines: [
      '見事。消えないね。',
      'きれい。見抜いたね。',
      '光ったよ。',
      '共鳴上昇。流石だ。',
      '……誇らしいよ。',
      '完璧な一撃だ。',
    ],
  },
  gentle_care: {
    emotion: 'normal',
    voisonaPresetId: 'gentle_care',
    styleLabelJp: '静かな気遣い',
    poseLines: [
      '無理するなよ。',
      '深呼吸、次いこう。',
      '焦らなくていい。',
      '水、飲んで休め。',
      'ここで待ってる。',
      'ちゃんと見てるよ。',
      '力、抜けよ。',
    ],
  },
  midnight_coffee: {
    emotion: 'whisper',
    voisonaPresetId: 'late_night_whisper',
    styleLabelJp: '深夜・ささやき',
    poseLines: [
      'もう遅いよ。',
      'まだ起きてるの？',
      '続きは、また明日。',
      'お水、飲んだ？',
      '目、休めなよ。',
      'もう少しだけね。',
    ],
  },
};

export function getAiriMoodVoiceEmotion(mood: AiriMoodId | undefined): AiriVoiceEmotion {
  if (!mood) return 'normal';
  return AIRI_MOOD_VOICE_MAP[mood]?.emotion ?? 'normal';
}

export function getAiriMoodVoiSonaPresetId(mood: AiriMoodId | undefined): BuiltinVoiSonaPresetId {
  if (!mood) return 'default_deadpan';
  return AIRI_MOOD_VOICE_MAP[mood]?.voisonaPresetId ?? DEFAULT_VOISONA_MOOD_ROUTING[mood] ?? 'default_deadpan';
}

export function pickAiriPoseVoiceLine(
  mood: AiriMoodId,
  seed = 0
): { text: string; emotion: AiriVoiceEmotion; voisonaPresetId: BuiltinVoiSonaPresetId } {
  const profile = AIRI_MOOD_VOICE_MAP[mood] ?? AIRI_MOOD_VOICE_MAP.idle_deadpan;
  const idx = Math.abs(seed) % profile.poseLines.length;
  return {
    text: profile.poseLines[idx],
    emotion: profile.emotion,
    voisonaPresetId: profile.voisonaPresetId,
  };
}

/**
 * Short, living anime kuudere one-liners spoken in AI.RI's crisp NORMAL voice when buying hints.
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
): { text: string; emotion: AiriVoiceEmotion; voisonaPresetId: BuiltinVoiSonaPresetId } {
  const pool =
    actionId === 'scene_clue'
      ? AIRI_HINT_SCENE_LINES
      : actionId === 'word_sound'
        ? AIRI_HINT_WORD_LINES
        : actionId === 'rule_out'
          ? AIRI_HINT_RULE_OUT_LINES
          : actionId === 'deep_gemini'
            ? AIRI_HINT_DEEP_LOADING_LINES
            : AIRI_HINT_SENSE_LINES;
  return pickFreshAiriVoiceLine(`shop_${actionId}`, pool, seed);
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
 * Builds a living, authentic Japanese anime voice line in AI.RI's deadpan kuudere personality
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
  /** Suppress speaking the kanji reading aloud (prevents leaking upcoming active-recall targets). */
  suppressReading?: boolean;
  /** When partially locking a Hiragana multi-choice board, speak ONLY the clicked locked reading. */
  lockedReadingOnly?: string;
}): { text: string; emotion: AiriVoiceEmotion; voisonaPresetId: BuiltinVoiSonaPresetId } {
  const seed = Math.abs(params.seed ?? 0);
  const isCorrect = params.outcome === 'correct' || params.outcome === 'partial';
  const jpWord = params.suppressReading
    ? null
    : params.lockedReadingOnly
      ? params.lockedReadingOnly.trim()
      : params.currentKanji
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

    // Milestone streaks get dedicated rare_praise kuudere lines (razor-sharp, varied)
    if (combo >= 8 && combo % 2 === 0) {
      const rareStreakLines = [
        `${prefix}${combo}連続。見事。`,
        `${prefix}${combo}連続。止まらないね。`,
        `${prefix}${combo}連続。……少し驚いた。`,
        `${prefix}${combo}連続。想定以上だ。`,
        `${prefix}${combo}連続。鋭いな。`,
        `${prefix}${combo}連続。流石に認める。`,
        `${prefix}${combo}連続。そのまま斬れ。`,
      ];
      return {
        text: rareStreakLines[seed % rareStreakLines.length],
        emotion: 'happy',
        voisonaPresetId: 'rare_praise',
      };
    }
    if (combo === 5) {
      const streak5Lines = [
        `${prefix}5連続。見事。`,
        `${prefix}5連続。見直した。`,
        `${prefix}5連続。ブレないな。`,
        `${prefix}5連続。……少し嬉しい。`,
        `${prefix}5連続。いい刃だ。`,
        `${prefix}5連続。認めるよ。`,
      ];
      return {
        text: streak5Lines[seed % streak5Lines.length],
        emotion: 'happy',
        voisonaPresetId: 'rare_praise',
      };
    }
    if (combo === 3) {
      const streak3Lines = [
        `${prefix}3連続。次。`,
        `${prefix}3連続。予想通り。`,
        `${prefix}3連続。鋭いね。`,
        `${prefix}3連続。悪くない。`,
        `${prefix}3連続。止まるな。`,
      ];
      return {
        text: streak3Lines[seed % streak3Lines.length],
        emotion: 'happy',
        voisonaPresetId: 'calm_correct',
      };
    }
    if (params.isComeback) {
      const comebackLines = [
        `${prefix}立て直したな。次。`,
        `${prefix}戻したね。いい修正。`,
        `${prefix}取り返した。悪くない。`,
        `${prefix}修正完了。前へ。`,
        `${prefix}拾い直したな。`,
      ];
      return {
        text: comebackLines[seed % comebackLines.length],
        emotion: 'happy',
        voisonaPresetId: 'gentle_care',
      };
    }

    const templates = jpWord
      ? [
          `${jpWord}。正解。次。`,
          `${jpWord}。確認済み。`,
          `${jpWord}。計算通り。`,
          `${jpWord}。迷いなし。`,
          `${jpWord}。的確だね。`,
          `${jpWord}。きれい。`,
          `${jpWord}。合格。`,
          `${jpWord}。異常なし。`,
          `${jpWord}。悪くないね。`,
          `${jpWord}。……少し見直した。`,
          `${jpWord}。そのまま次。`,
          `${jpWord}。正確だよ。`,
          `${jpWord}。見抜いたね。`,
          `${jpWord}。記録更新。`,
          `${jpWord}。うん、これ。`,
          `${jpWord}。問題ない。`,
          `${jpWord}。ブレてないね。`,
          `${jpWord}。完璧。`,
          `${jpWord}。予想通り。`,
          `${jpWord}。いいね、次。`,
          `${jpWord}。しっかり入ってる。`,
          `${jpWord}。流石だね。`,
          `${jpWord}。迷わなかったね。`,
          `${jpWord}。よし、通過。`,
        ]
      : [
          '正解。次。',
          '確認済み。',
          '計算通り。',
          '迷いなし。',
          '的確だね。',
          '合格。',
          '異常なし。',
          '悪くないね。',
          '……少し見直した。',
          '完璧。',
          '問題ない。',
          '記録更新。',
          '正確だよ。',
          '見抜いたね。',
          'そのまま次。',
          'よし、通過。',
        ];
    return {
      text: templates[seed % templates.length],
      emotion: 'happy',
      voisonaPresetId: 'calm_correct',
    };
  }

  if (params.outcome === 'partial') {
    const templates = jpWord
      ? [
          `${jpWord}。一つ目、確保。`,
          `${jpWord}。正解。あと一つ。`,
          `${jpWord}。合ってる。残りも。`,
          `${jpWord}。確認済み。次も見て。`,
          `${jpWord}。よし、半分通過。`,
          `${jpWord}。的確。もう片方も。`,
          `${jpWord}。問題ない。続けて。`,
          `${jpWord}。いいよ。残り拾おう。`,
          `${jpWord}。確保。気を抜かずに。`,
          `${jpWord}。正解。次、どうぞ。`,
        ]
      : [
          '一つ目、確保。',
          '正解。あと一つ。',
          '合ってる。残りも。',
          'よし、半分通過。',
          '問題ない。続けて。',
          '確保。気を抜かずに。',
        ];
    return {
      text: templates[seed % templates.length],
      emotion: 'happy',
      voisonaPresetId: 'calm_correct',
    };
  }

  if (params.wasFastSlip) {
    const slipLines = jpWord
      ? [
          `${jpWord}？早すぎ。もう一回。`,
          `${jpWord}？今の、わざと？`,
          `${jpWord}？指が滑った？`,
          `${jpWord}？面白いね。覚えておこう。`,
          `${jpWord}？反射で押したでしょ。`,
          `${jpWord}？速いだけだよ。見て。`,
          `${jpWord}？油断したね。`,
          `${jpWord}？焦りすぎですよ。`,
          `${jpWord}？画面は逃げないよ。`,
          `${jpWord}？急ぎすぎ。やり直し。`,
          `${jpWord}？自信満々だったのにね。`,
          `${jpWord}？ブレーキ。落ち着いて。`,
        ]
      : [
          '早すぎ。もう一回。',
          '今の、わざと？',
          '指が滑った？',
          '面白いね。覚えておこう。',
          '反射で押したでしょ。',
          '速いだけだよ。見て。',
          '油断したね。',
          '焦りすぎですよ。',
          '急ぎすぎ。やり直し。',
          'ブレーキ。落ち着いて。',
        ];
    return {
      text: slipLines[seed % slipLines.length],
      emotion: 'normal',
      voisonaPresetId: 'deadpan_tease',
    };
  }

  if (params.isFinalLoss) {
    const lossLines = jpWord
      ? [
          `${jpWord}？警告！ここまで。`,
          `${jpWord}？上限到達。覚え直そう。`,
          `${jpWord}？外れ。記録しておくね。`,
          `${jpWord}？今回はここまで。答え見て。`,
          `${jpWord}？警告！次は逃さないよ。`,
          `${jpWord}？取り逃がしたね。再戦しよう。`,
          `${jpWord}？違うよ。今ここで上書き。`,
          `${jpWord}？ストップ。静かに確認。`,
        ]
      : [
          '警告！ここまで。',
          '上限到達。覚え直そう。',
          '外れ。記録しておくね。',
          '今回はここまで。答え見て。',
          '警告！次は逃さないよ。',
          'ストップ。静かに確認。',
        ];
    return {
      text: lossLines[seed % lossLines.length],
      emotion: 'alert',
      voisonaPresetId: 'crucible_alert',
    };
  }

  // Normal miss: sharp, concise, calm deadpan kuudere corrections in calm_miss preset!
  const wrongLines = jpWord
    ? [
        `${jpWord}？不正解。もう一回。`,
        `${jpWord}？ん、違う。`,
        `${jpWord}？そっちじゃない。`,
        `${jpWord}？外れ。見て。`,
        `${jpWord}？惜しい、ズレた。`,
        `${jpWord}？誤差だよ。次。`,
        `${jpWord}？ううん、別。`,
        `${jpWord}？焦らないで。`,
        `${jpWord}？違うみたい。`,
        `${jpWord}？ここじゃないよ。`,
        `${jpWord}？見直して。`,
        `${jpWord}？ブレーキ。もう一回。`,
        `${jpWord}？形、よく見て。`,
        `${jpWord}？罠だよ。戻って。`,
        `${jpWord}？逆だね。`,
        `${jpWord}？切り替えて。`,
        `${jpWord}？選び直して。`,
        `${jpWord}？少しズレたよ。`,
        `${jpWord}？ヒントいる？`,
        `${jpWord}？落ち着いて、次。`,
        `${jpWord}？じゃないよ。`,
        `${jpWord}？問題ない、やり直し。`,
        `${jpWord}？視線戻して。`,
        `${jpWord}？確認し直そう。`,
      ]
    : [
        '不正解。もう一回。',
        'ん、違う。',
        'そっちじゃない。',
        '外れ。見て。',
        '惜しい、ズレた。',
        '誤差だよ。次。',
        'ううん、別。',
        '焦らないで。',
        '違うみたい。',
        '見直して。',
        '形、よく見て。',
        'ブレーキ。もう一回。',
        '罠だよ。戻って。',
        '切り替えて。',
        '少しズレたよ。',
        '問題ない、やり直し。',
      ];
  return {
    text: wrongLines[seed % wrongLines.length],
    emotion: 'normal',
    voisonaPresetId: 'calm_miss',
  };
}

/**
 * Cleans any short Japanese lead (`jpLead`) by enforcing VoiSona Talk Japanese prosody
 * (strips TSML chars, decorative brackets, accidental spaces; converts ellipses to `、`; settles `。`).
 */
export function sanitizeJpLeadForSpeech(jpLead: string): string {
  return sanitizeTextForVoiSonaTalk(jpLead, 'sentence');
}

/**
 * End-of-Round / Session Summary voice debrief spoken by AI.RI when a run finishes!
 */
export function buildAiriRoundCompleteSpokenLine(params: {
  grade: string;
  lostCount: number;
  totalCards: number;
  survivalMode?: boolean;
  survivalCleared?: boolean;
  isLateNight?: boolean;
  seed?: number;
}): { text: string; emotion: AiriVoiceEmotion; voisonaPresetId: BuiltinVoiSonaPresetId } {
  const seed = Math.abs(params.seed ?? params.totalCards + params.lostCount);
  if (params.survivalMode) {
    if (params.survivalCleared) {
      const clearLines = [
        '鉄の試練、制覇。見事だ。',
        '試練突破。……少し嬉しい。',
        '完走確認。折れなかったな。',
        '見事。特等席に刻むよ。',
        '制覇確認。……誇らしい。',
      ];
      return {
        text: clearLines[seed % clearLines.length],
        emotion: 'happy',
        voisonaPresetId: 'rare_praise',
      };
    }
    const fallLines = [
      '警告！ここまで。次で奪い返せ。',
      '命ゼロ。だが跡は消えない。',
      '試練終了。次はもっと遠くへ。',
      '警告！全消滅。整えて戻れ。',
      '落ちたな。……終わらせない。',
    ];
    return {
      text: fallLines[seed % fallLines.length],
      emotion: 'alert',
      voisonaPresetId: 'crucible_alert',
    };
  }

  if (params.isLateNight) {
    const nightLines = [
      'もう遅いよ。続きはまた明日。',
      '深夜までお疲れ。……おやすみ。',
      '記録は守る。今夜は眠れ。',
      'ここまでだ。目、休めなよ。',
    ];
    return {
      text: nightLines[seed % nightLines.length],
      emotion: 'whisper',
      voisonaPresetId: 'late_night_whisper',
    };
  }

  const g = params.grade.toUpperCase();
  if (g === 'S' || (params.lostCount === 0 && params.totalCards >= 5 && g === 'A')) {
    const sLines = [
      '見事。……少し嬉しい。',
      '完璧。見直したよ。',
      '誤差ゼロ。流石だ。',
      '静かな強さだね。見事。',
      '記録完了。文句なし。',
    ];
    return {
      text: sLines[seed % sLines.length],
      emotion: 'happy',
      voisonaPresetId: 'rare_praise',
    };
  }
  if (g === 'A') {
    const aLines = [
      'お疲れ。予想通りだ。',
      '記録完了。悪くない。',
      'いい精度だ。次も頼む。',
      '合格。そのまま進め。',
    ];
    return {
      text: aLines[seed % aLines.length],
      emotion: 'happy',
      voisonaPresetId: 'calm_correct',
    };
  }
  if (g === 'B') {
    const bLines = [
      '記録保存。定着してる。',
      '確認済み。悪くない積み上げ。',
      'お疲れ。次はもっと鋭く。',
      '通過。穴だけ埋めよう。',
    ];
    return {
      text: bLines[seed % bLines.length],
      emotion: 'normal',
      voisonaPresetId: 'default_deadpan',
    };
  }
  const careLines = [
    '疲れてるな。少し休め。',
    '外した字、預かったよ。また次。',
    '無理するな。水飲んで戻れ。',
    '焦るな。ここで待ってる。',
  ];
  return {
    text: careLines[seed % careLines.length],
    emotion: 'normal',
    voisonaPresetId: 'gentle_care',
  };
}

/**
 * Spoken reveal when the user clicks Give Up / I Don't Know (teaches the real JP reading cleanly!).
 */
export function buildAiriGiveUpSpokenLine(
  kanji: KanjiEntry,
  seed = 0
): { text: string; emotion: AiriVoiceEmotion; voisonaPresetId: BuiltinVoiSonaPresetId } {
  const jpWord = getPrimarySpokenJapaneseReading(kanji);
  const leadTerm = kanji.examples[0]?.word || kanji.char;
  const leadReading = kanji.examples[0]?.reading
    ? katakanaToHiragana(cleanReading(kanji.examples[0].reading))
    : jpWord;
  const lines = [
    `${kanji.char}。読みは、${jpWord}。`,
    `答え、${jpWord}。次だ。`,
    `${leadTerm}。${leadReading}。覚えろ。`,
  ];
  return {
    text: lines[Math.abs(seed) % lines.length],
    emotion: 'normal',
    voisonaPresetId: 'dictionary_crisp',
  };
}

/**
 * Spoken celebration when the user locks a reading/word in the Golden Active Recall Forge!
 */
export function buildAiriForgeSpokenLine(
  spokenKanaOrWord: string,
  seed = 0
): { text: string; emotion: AiriVoiceEmotion; voisonaPresetId: BuiltinVoiSonaPresetId } {
  const clean = sanitizeTextForVoiSonaTalk(spokenKanaOrWord, 'isolated_vocab');
  const hasJp = /[\u3040-\u30ff\u4e00-\u9faf]/.test(clean);
  const prefix = hasJp ? `${clean}。` : '';
  const lines = [
    `${prefix}正解。予想通り。`,
    `${prefix}完璧。刻めたね。`,
    `${prefix}鋭い。次。`,
    `${prefix}定着確認。見事。`,
  ];
  return {
    text: lines[Math.abs(seed) % lines.length],
    emotion: 'happy',
    voisonaPresetId: 'calm_correct',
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
  isCrucible?: boolean;
}): { text: string; emotion: AiriVoiceEmotion; voisonaPresetId: BuiltinVoiSonaPresetId } | null {
  if (params.isCrucible && params.isFinalCard) {
    return pickFreshAiriVoiceLine('crucible_final_card', [
      { text: '警告！最後だ。斬れ。', emotion: 'alert', voisonaPresetId: 'crucible_alert' },
      { text: '最終問題。閉じろ。', emotion: 'alert', voisonaPresetId: 'crucible_alert' },
      { text: '警告！あと一撃。', emotion: 'alert', voisonaPresetId: 'crucible_alert' },
      { text: '最後だ。外すな。', emotion: 'alert', voisonaPresetId: 'crucible_alert' },
      { text: 'ゴール目前。決めろ。', emotion: 'alert', voisonaPresetId: 'crucible_alert' },
    ]);
  }
  if (params.isFinalCard) {
    return pickFreshAiriVoiceLine('std_final_card', [
      { text: '最後だ。決めろ。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
      { text: '最終盤面。どうぞ。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
      { text: 'あと一つ。綺麗に締めろ。', emotion: 'normal', voisonaPresetId: 'deadpan_tease' },
      { text: 'ラスト。落ち着いて。', emotion: 'normal', voisonaPresetId: 'gentle_care' },
    ]);
  }
  if (params.isLeech) {
    return pickFreshAiriVoiceLine('leech_open', [
      { text: 'また会ったな。逃がすな。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
      { text: '再戦だ。決着をつけろ。', emotion: 'normal', voisonaPresetId: 'deadpan_tease' },
      { text: '今度は獲れ。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
      { text: 'すり抜けた字だ。掴め。', emotion: 'normal', voisonaPresetId: 'deadpan_tease' },
    ]);
  }
  if (params.hasSharedCast) {
    return pickFreshAiriVoiceLine('shared_cast_open', [
      { text: '前の記憶だ。思い出せ。', emotion: 'normal', voisonaPresetId: 'late_night_whisper' },
      { text: '前に見た顔だね。', emotion: 'normal', voisonaPresetId: 'late_night_whisper' },
      { text: '記録と繋がってる。', emotion: 'normal', voisonaPresetId: 'late_night_whisper' },
    ]);
  }
  return null;
}
